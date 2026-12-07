// Both earlier releases load ./app.js relative to the navigation URL, even when
// their workers return an old index.html at /update/. Keep this entry point stable.
import {workerBuild} from '../updates.js';

const root = new URL('../', location.href);
document.title = 'Mind Arcade 업데이트';
document.body.innerHTML = '<main class="page update-page"><h1>Mind Arcade 업데이트</h1><p class="lead" id="progress" role="status"></p><div class="actions"><button id="retry" class="btn" hidden>다시 확인</button><a class="secondary" href="../">게임으로 돌아가기</a></div></main>';
const progress = document.querySelector('#progress');
const retry = document.querySelector('#retry');
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const repairTimeout = 45000;

async function latestBuild() {
  const url = new URL('version.json', root);
  url.searchParams.set('check', Date.now());
  const request = new AbortController();
  const timer = setTimeout(() => request.abort(), 15000);
  try {
    const response = await fetch(url, {cache: 'no-store', signal: request.signal});
    if (!response.ok) throw Error('version unavailable');
    const {build} = await response.json();
    if (typeof build !== 'string' || !/^[a-f0-9]{16}$/.test(build)) throw Error('invalid release');
    return build;
  } finally {
    clearTimeout(timer);
  }
}

async function repair() {
  if (retry.disabled) return;
  retry.disabled = true;
  retry.hidden = true;
  progress.textContent = '최신 버전을 확인하고 있어요.';
  const deadline = Date.now() + repairTimeout;
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(Error('repair timed out')), repairTimeout);
  });
  // Registration and update cannot be cancelled. Once this attempt expires,
  // their eventual completion cannot resume its UI updates or navigation.
  async function withinDeadline(operation) {
    const result = await Promise.race([operation, timeout]);
    if (Date.now() >= deadline) throw Error('repair timed out');
    return result;
  }
  try {
    if (!('serviceWorker' in navigator)) {
      progress.textContent = '이 브라우저에서는 온라인으로 게임을 열 수 있어요.';
      return;
    }
    const expected = await withinDeadline(latestBuild());
    const workers = navigator.serviceWorker;
    const reg = await withinDeadline(workers.register(new URL('sw.js', root), {
      scope: root.href, updateViaCache: 'none'
    }));
    progress.textContent = '게임 파일을 준비하고 있어요. 저장한 기록은 그대로 유지돼요.';
    // register() may already be installing the same release.
    if (!reg.installing) await withinDeadline(reg.update());
    // A force-reloaded document can be uncontrolled despite an active worker.
    const servingWorker = () => workers.controller ?? reg.active;
    while (true) {
      const worker = servingWorker();
      const build = await withinDeadline(workerBuild(worker));
      if (worker === servingWorker() && build === expected) {
        location.replace(root.href + '#home');
        return;
      }
      await withinDeadline(sleep(250));
    }
  } catch {
    progress.textContent = navigator.onLine
      ? '새 버전을 아직 받지 못했어요. 잠시 뒤 다시 확인해 주세요.'
      : '업데이트하려면 인터넷 연결이 필요해요. 저장된 게임은 계속 이용할 수 있어요.';
    retry.hidden = false;
  } finally {
    clearTimeout(timer);
    retry.disabled = false;
  }
}
retry.addEventListener('click', repair);
void repair();
