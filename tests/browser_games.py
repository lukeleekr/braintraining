"""Run with Python Playwright and Chromium. Set CHROMIUM_PATH for a system browser."""
import json
import os
import threading
import unittest
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[1]
KEY = "mind-arcade-v1"


class StaticSite(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


class GameFlow(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        pw = sync_playwright().start()
        cls.addClassCleanup(pw.stop)
        engine = os.environ.get("MIND_ARCADE_BROWSER", "chromium")
        browser_type = getattr(pw, engine)
        executable = os.environ.get("CHROMIUM_PATH") if engine == "chromium" else None
        cls.browser = browser_type.launch(executable_path=executable)
        cls.addClassCleanup(cls.browser.close)

    def setUp(self):
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(StaticSite, directory=str(ROOT)))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)
        self.root = f"http://127.0.0.1:{server.server_port}/"
        self.server = server
        self.context = self.browser.new_context()
        self.addCleanup(self.context.close)
        self.page = self.context.new_page()
        self.errors = []
        self.page.on("pageerror", lambda error: self.errors.append(str(error)))
        self.page.goto(self.root)
        expect(self.page.locator("#offline")).to_have_text("오프라인 실행 준비됨")

    def state(self):
        return json.loads(self.page.evaluate("key => localStorage.getItem(key)", KEY))

    def game(self, route):
        self.page.locator("nav a[href='#home']").click()
        self.page.locator(f".gamecard[href='#{route}']").click()
        self.page.locator("[data-game-action='start']").first.click()

    def action(self, action, index=None):
        selector = f"[data-game-action='{action}']"
        if index is not None:
            selector += f"[data-index='{index}']"
        self.page.locator(selector).click()

    def focused(self, selector):
        expect(self.page.locator(selector).first).to_be_focused()

    def finished(self, kind):
        expect(self.page.locator("h1")).to_have_text("이번 게임 기록")
        record = self.state()["history"][0]
        self.assertEqual(record["type"], kind)
        return record

    def test_eight_games_focus_persistence_and_offline_history(self):
        page = self.page
        self.game("cards")
        self.focused("[data-game-action='cover']")
        self.action("cover")
        self.focused("[data-game-action='pick']:enabled")
        cards = self.state()["rounds"]["cards"]
        for i, value in enumerate(cards["target"]):
            self.action("pick", cards["pool"].index(value))
            if i + 1 < len(cards["target"]):
                self.focused("[data-game-action='pick']:enabled")
        self.focused("[data-game-action='finish']")
        self.action("finish")
        self.finished("cards")

        for game in ("scene", "rotate"):
            self.game(game)
            if game == "scene":
                self.focused("[data-game-action='cover']")
                self.action("cover")
            for question in self.state()["rounds"][game]["qs"]:
                self.focused("[data-game-action='answer']")
                self.action("answer", question["opts"].index(question["answer"]))
                self.focused("[data-game-action='advance']")
                self.action("advance")
            result = self.finished(game)
            self.assertTrue(all(result["round"]["hits"]))

        self.game("digits")
        digits = self.state()["rounds"]["digits"]["target"]
        for _ in digits:
            self.focused("[data-game-action='step']")
            self.action("step")
        self.focused("#gameEntry")
        page.locator("#gameEntry").fill("".join(reversed(digits)))
        page.locator("#gameEntry").press("Enter")
        self.finished("digits")

        self.game("vault")
        self.focused("#gameEntry")
        secret = self.state()["rounds"]["vault"]["secret"]
        guess = "012" if secret != "012" else "021"
        page.locator("#gameEntry").fill(guess)
        page.locator("#gameEntry").press("Enter")
        self.focused("#gameEntry")
        page.locator("#gameEntry").fill(secret[:2])
        page.reload()
        expect(page.locator("#gameEntry")).to_have_value(secret[:2])
        page.locator("#gameEntry").fill(secret)
        page.locator("#gameEntry").press("Enter")
        self.assertEqual(len(self.finished("vault")["round"]["guesses"]), 2)

        self.game("fusion")
        self.focused("#trait0")
        for field, answer in (("trait0", "손잡이"), ("trait1", "접히는 부분"),
                              ("concept", "접이식 표시판"), ("use", "여행자가 방향을 표시한다")):
            page.locator("#" + field).fill(answer)
        page.locator("#arcade-form button").click()
        self.finished("fusion")

        page.locator("nav a[href='#home']").click()
        page.locator(".gamecard[href='#memory']").click()
        page.locator("[data-action='startMemory']").click()
        self.focused("[data-action='cover']")
        pairs = dict(zip(page.locator(".pairs b").all_text_contents(),
                         page.locator(".pairs span").all_text_contents()))
        page.locator("[data-action='cover']").click()
        for _ in pairs:
            self.focused("#answer")
            page.locator("#answer").fill(pairs[page.locator(".word").inner_text()])
            page.locator("#answer").press("Enter")
            self.focused("[data-action='nextMemory']")
            page.locator("[data-action='nextMemory']").click()
        self.assertTrue(all(row["ok"] for row in self.finished("memory")["results"]))

        page.locator("nav a[href='#home']").click()
        page.locator(".gamecard[href='#creative']").click()
        page.locator("[data-action='startCreative']").click()
        self.focused("#ideaText")
        page.locator("#ideaText").fill("작은 안내판")
        page.locator("#ideaText").press("Enter")
        page.locator("[data-action='choose']").click()
        page.locator("[data-pick='0']").click()
        page.locator("#detail").fill("책상 위에 둔다")
        page.locator("[data-action='finishCreative']").click()
        self.finished("creative")

        before = self.state()
        self.assertEqual(len(before["history"]), 8)
        # Stop the origin altogether. Cached documents and modules must work without HTTP.
        self.server.shutdown()
        self.server.server_close()
        page.reload()
        page.locator("nav a[href='#history']").click()
        expect(page.locator("details.session")).to_have_count(8)
        expect(page.locator("#storage-warning")).to_be_hidden()
        self.assertEqual(self.state(), before)
        self.assertEqual(self.errors, [])

    def test_malformed_section_preserves_valid_record_and_raw_original(self):
        record = {"type": "creative", "id": "earlier", "day": "2026-12-06",
                  "object": "수건", "ideas": ["갈피"], "pick": 0, "detail": "표시하기"}
        raw = json.dumps({"history": [record, None], "creative": {"phase": "write"}})
        self.page.evaluate("([key, raw]) => localStorage.setItem(key, raw)", [KEY, raw])
        self.page.reload()
        self.page.locator("nav a[href='#history']").click()
        expect(self.page.locator("details.session")).to_have_count(1)
        expect(self.page.locator("#storage-warning")).to_be_visible()
        self.assertEqual(self.page.evaluate("key => localStorage.getItem(key)", KEY), raw)
        self.game("vault")
        self.assertEqual(self.state()["history"], [record])
        backups = self.page.evaluate("""key => Object.keys(localStorage)
            .filter(k => k.startsWith(key + '-recovery-')).map(k => localStorage.getItem(k))""", KEY)
        self.assertEqual(backups, [raw])
        self.assertEqual(self.errors, [])


if __name__ == "__main__":
    unittest.main(verbosity=2)
