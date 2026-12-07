"""Run with python tests/browser_updates.py in a Git checkout with Playwright Chromium.

CHROMIUM_PATH can select an installed browser. Set BRAINTRAINING_B_DIR to a
pristine B snapshot if running the preview outside a clone with B's Git history.
"""
import io
import json
import os
from pathlib import Path
import shutil
import subprocess
import tarfile
import tempfile
import threading
import time
import unittest
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
B = "ee7c383204f48dfb6fed53d5778db049d1ccc4a5"


class Site:
    def __init__(self, directory):
        self.directory = directory
        self.switch_at_version_check = None
        self.worker_gate = None

        class Handler(SimpleHTTPRequestHandler):
            def do_GET(handler):
                path = urlparse(handler.path).path
                if path == "/sw.js" and self.worker_gate:
                    self.worker_gate.wait(timeout=65)
                if path == "/version.json" and self.switch_at_version_check:
                    self.directory = self.switch_at_version_check
                    self.switch_at_version_check = None
                handler.directory = str(self.directory)
                super().do_GET()

            def end_headers(handler):
                handler.send_header("Cache-Control", "no-store")
                super().end_headers()

            def log_message(self, *args):
                pass

        self.server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self.url = f"http://127.0.0.1:{self.server.server_port}/"
        threading.Thread(target=self.server.serve_forever, daemon=True).start()

    def close(self):
        self.server.shutdown()
        self.server.server_close()


def build(directory, suffix):
    with (directory / "style.css").open("a") as out:
        out.write(f"\n/* offline update fixture {suffix} */\n")
    subprocess.run(["node", "scripts/cache-version.mjs"], cwd=directory, check=True)


class UpdateBrowserTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(cls.temp.cleanup)
        parent = Path(cls.temp.name)
        cls.fixed = parent / "fixed"
        shutil.copytree(ROOT, cls.fixed, ignore=shutil.ignore_patterns(".git", "tests", "__pycache__"))
        build(cls.fixed, "first")
        cls.mismatches = []
        for suffix in ("second", "third"):
            candidate = parent / suffix
            shutil.copytree(cls.fixed, candidate)
            build(candidate, suffix)
            # Serve previous HTML beside the new worker to simulate a partial rollout.
            shutil.copy(cls.fixed / "index.html", candidate / "index.html")
            cls.mismatches.append(candidate)
        cls.pw = sync_playwright().start()
        cls.addClassCleanup(cls.pw.stop)
        engine = os.environ.get("MIND_ARCADE_BROWSER", "chromium")
        browser_type = getattr(cls.pw, engine)
        executable = os.environ.get("CHROMIUM_PATH") if engine == "chromium" else None
        cls.browser = browser_type.launch(executable_path=executable)
        cls.addClassCleanup(cls.browser.close)

    def legacy(self):
        supplied = os.getenv("BRAINTRAINING_B_DIR")
        if supplied:
            return Path(supplied)
        dest = Path(self.temp.name) / "legacy"
        if not dest.exists():
            archive = subprocess.check_output(["git", "archive", B], cwd=ROOT)
            with tarfile.open(fileobj=io.BytesIO(archive)) as release:
                release.extractall(dest, filter="data")
        return dest

    def setUp(self):
        self.site = Site(self.fixed)
        self.addCleanup(self.site.close)
        self.context = self.browser.new_context()
        self.addCleanup(self.context.close)
        self.context.add_init_script("""
            const boots = 'test:document-loads';
            sessionStorage.setItem(boots, Number(sessionStorage.getItem(boots)) + 1);
            const write = Storage.prototype.setItem;
            Storage.prototype.setItem = function(key, value) {
                if (this === localStorage && key === 'mind-arcade-v1' && window.rejectSave)
                    throw new DOMException('test quota', 'QuotaExceededError');
                return write.call(this, key, value);
            };
        """)
        self.page = self.context.new_page()
        self.page.set_default_timeout(10000)
        self.errors = []
        self.page.on("pageerror", lambda e: self.errors.append(str(e)))

    def tearDown(self):
        self.assertEqual(self.errors, [])

    def open_game(self):
        self.page.goto(self.site.url + "#vault")
        expect(self.page.locator("#offline")).to_have_text("오프라인 실행 준비됨")
        self.page.locator('[data-game-action="start"]').first.click()

    def finish_without_saving(self):
        secret = self.saved()["rounds"]["vault"]["secret"]
        self.page.locator("#gameEntry").fill(secret)
        self.page.evaluate("window.rejectSave = true")
        self.page.locator("#gameEntry").press("Enter")
        self.page.wait_for_url("**/#result/*")
        expect(self.page.locator("#storage-warning")).to_be_visible()
        self.assertEqual(self.saved()["history"], [])
        return self.page.url.split("#result/")[1]

    def saved(self):
        return self.page.evaluate("JSON.parse(localStorage.getItem('mind-arcade-v1'))")

    def report_count(self):
        return self.page.evaluate("Number(sessionStorage.getItem('test:document-loads'))")

    def change_worker(self, directory):
        self.site.directory = directory
        self.page.evaluate("""async () => {
          const reg = await navigator.serviceWorker.ready;
          await reg.update();
        }""")
        # Cache name changes only after the installing worker has populated the new cache.
        build_id = json.loads((directory / "version.json").read_text())["build"]
        self.page.wait_for_function("""async build => (await caches.keys()).some(k => k.endsWith(build))
            && (await caches.keys()).filter(k => k.startsWith('mind-arcade-shell-')).length === 1""",
            arg=build_id)
        return build_id

    def lifecycle_events(self):
        self.page.evaluate("""() => {
          window.dispatchEvent(new Event('online'));
          window.dispatchEvent(new Event('pageshow'));
          document.dispatchEvent(new Event('visibilitychange'));
        }""")

    def test_dirty_result_survives_worker_change_and_each_build_reloads_once(self):
        self.open_game()
        record = self.finish_without_saving()
        loads = self.report_count()
        self.change_worker(self.mismatches[0])
        banner = self.page.locator("#new-build")
        expect(banner).to_be_visible()
        expect(banner.get_by_role("button")).to_be_disabled()
        self.page.locator('nav a[href="#home"]').click()
        self.lifecycle_events()
        # Dispatch directly to exercise the JS guards in addition to disabled HTML.
        self.page.locator("#new-build button").dispatch_event("click")
        self.assertEqual(self.page.locator("footer a").evaluate("a => {a.click(); return document.activeElement.id}"), "retry-save")
        self.page.locator("#retry-save").click()
        expect(banner.get_by_role("button")).to_be_disabled()
        self.assertTrue(self.page.url.endswith("#home"))
        self.assertEqual(self.report_count(), loads)
        self.assertEqual(self.saved()["history"], [])
        self.page.evaluate("window.rejectSave = false")
        self.page.locator("#retry-save").click()
        for i, directory in enumerate(self.mismatches):
            if i:
                self.change_worker(directory)
            self.page.wait_for_function(
                "n => Number(sessionStorage.getItem('test:document-loads')) >= n", arg=loads+i+1)
            expect(banner).to_be_visible()
            expect(banner.get_by_role("button")).to_be_enabled()
            self.lifecycle_events()
            self.page.locator('nav a[href="#history"]').click()
            self.page.locator('nav a[href="#home"]').click()
            self.assertEqual(self.report_count(), loads+i+1)
            self.assertEqual([r["id"] for r in self.saved()["history"]], [record])
            self.assertNotIn("vault", self.saved()["rounds"])

    def test_recovery_deadline_with_delayed_worker_response(self):
        gate = self.site.worker_gate = threading.Event()
        self.addCleanup(gate.set)
        started = time.monotonic()
        self.page.goto(self.site.url + "update/")
        retry = self.page.locator("#retry")
        expect(retry).to_be_visible(timeout=50000)
        elapsed = time.monotonic() - started
        self.assertGreaterEqual(elapsed, 44)
        self.assertLess(elapsed, 50)
        gate.set()
        self.page.evaluate("async () => { await navigator.serviceWorker.ready; }")
        expect(retry).to_be_visible()
        self.assertTrue(self.page.url.endswith("/update/"))
        retry.click()
        self.page.wait_for_url(self.site.url + "#home")

    def test_b_html_still_supports_save_retry_with_current_scripts(self):
        with tempfile.TemporaryDirectory() as folder:
            mixed = Path(folder) / "mixed"
            shutil.copytree(self.fixed, mixed)
            shutil.copy(self.legacy() / "index.html", mixed / "index.html")
            self.site.directory = mixed
            self.open_game()
            record = self.finish_without_saving()
            expect(self.page.locator("#new-build button")).to_be_disabled()
            self.page.evaluate("window.rejectSave = false")
            self.page.locator("#retry-save").click()
            expect(self.page.locator("#storage-warning")).to_be_hidden()
            self.assertEqual([r["id"] for r in self.saved()["history"]], [record])

    def test_old_b_app_keeps_dirty_result_during_first_worker_change(self):
        self.site.directory = self.legacy()
        self.open_game()
        record = self.finish_without_saving()
        self.page.locator('nav a[href="#home"]').click()
        boots = self.report_count()
        self.change_worker(self.fixed)
        # A protocol-v2 reply from the controller proves this is the new worker.
        build = json.loads((self.fixed / "version.json").read_text())["build"]
        self.page.wait_for_function("""async expected => {
            const channel = new MessageChannel();
            const build = new Promise(ok => {
                channel.port1.onmessage = e => { channel.port1.close(); ok(e.data.build); };
            });
            navigator.serviceWorker.controller.postMessage({type:'mind-arcade-build', protocol:2}, [channel.port2]);
            return (await build) === expected;
        }""", arg=build)
        self.lifecycle_events()
        self.page.locator('nav a[href="#history"]').click()
        expect(self.page.locator("main details.session")).to_have_count(1)
        expect(self.page.locator("#new-build")).to_be_hidden()
        self.assertEqual(self.report_count(), boots)
        self.page.evaluate("window.rejectSave = false")
        self.page.locator('nav a[href="#home"]').click()
        self.page.locator('a[href="#vault"].gamecard').click()
        self.page.locator('[data-game-action="start"]').first.click()
        self.assertEqual([r["id"] for r in self.saved()["history"]], [record])

    def test_old_b_recovery_page_can_verify_the_new_worker_and_return_home(self):
        legacy = self.legacy()
        self.site.directory = legacy
        self.open_game()
        old_round = self.saved()["rounds"]["vault"]
        # B recovery JS loads before its version request switches the HTTP origin.
        self.site.switch_at_version_check = self.fixed
        with self.page.expect_response(lambda r: urlparse(r.url).path == "/update/app.js") as module:
            self.page.locator("footer a").click()
        self.assertEqual(module.value.body(), (legacy / "update/app.js").read_bytes())
        self.page.wait_for_url(self.site.url + "#home")
        stamp = json.loads((self.fixed / "version.json").read_text())["build"]
        expect(self.page.locator('meta[name="app-build"]')).to_have_attribute("content", stamp)
        self.assertEqual(self.saved()["rounds"]["vault"], old_round)


if __name__ == "__main__":
    unittest.main(verbosity=2)
