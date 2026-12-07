// Ask the worker itself which complete, offline-ready release it is serving.
export function workerBuild(worker, timeout = 900) {
  if (!worker) return Promise.resolve(null);
  return new Promise(resolve => {
    const channel = new MessageChannel();
    const finish = value => {
      clearTimeout(timer);
      channel.port1.close();
      resolve(value);
    };
    const timer = setTimeout(() => finish(null), timeout);
    channel.port1.onmessage = event => finish(event.data?.build ?? null);
    try { worker.postMessage({type: 'mind-arcade-build', protocol: 2}, [channel.port2]); }
    catch { finish(null); }
  });
}

export function watchUpdates(hasUnsavedChanges = () => !document.querySelector('#storage-warning')?.hidden) {
  const recovery = document.querySelector('footer a[href="./update/"]');
  function guardRecovery() {
    if (hasUnsavedChanges()) recovery.setAttribute('aria-disabled', 'true');
    else recovery.removeAttribute('aria-disabled');
  }
  recovery.addEventListener('click', event => {
    if (hasUnsavedChanges()) {
      event.preventDefault();
      document.querySelector('#storage-warning button')?.focus();
    }
  });
  window.addEventListener('mind-arcade-savechange', guardRecovery);
  guardRecovery();
  if (!('serviceWorker' in navigator)) return;

  const status = document.querySelector('#offline');
  const banner = document.querySelector('#new-build');
  const notice = banner.querySelector('[role="status"]');
  const apply = banner.querySelector('button');
  const currentBuild = document.querySelector('meta[name="app-build"]').content;
  const workers = navigator.serviceWorker;
  let pending;
  let reloading = false;
  let lastCheck = 0;
  let checking;
  let registration;

  function reload() {
    if (reloading || !pending || pending.controller !== workers.controller || hasUnsavedChanges()) return;
    reloading = true;
    location.reload();
  }
  function showUpdate() {
    banner.hidden = !pending;
    if (!pending || pending.controller !== workers.controller || reloading) return;
    const unsaved = hasUnsavedChanges();
    apply.disabled = unsaved;
    let message = '새 버전을 받았어요. 게임 목록으로 돌아가면 적용돼요.';
    if (unsaved) {
      message = '저장하지 못한 기록이 있어요. 기록을 다시 저장하면 업데이트할 수 있어요.';
    } else {
      const key = 'mind-arcade:auto-reload:' + pending.build;
      try {
        if (sessionStorage.getItem(key) !== null) {
          message = '새 버전이 아직 적용되지 않았어요. 다시 적용하려면 ‘지금 적용’을 눌러 주세요.';
        } else if (!document.hidden && ['', '#home'].includes(location.hash)) {
          // Reserve the attempt before navigating so stale HTML cannot reload in a loop.
          sessionStorage.setItem(key, '1');
          reload();
        }
      } catch {
        // Without a durable tab-local marker, only an explicit click may reload.
        message = '새 버전을 받았어요. 적용하려면 ‘지금 적용’을 눌러 주세요.';
      }
    }
    if (notice.textContent !== message) notice.textContent = message;
  }
  async function inspect() {
    const controller = workers.controller;
    if (pending && pending.controller !== controller) {
      pending = null;
      showUpdate();
    }
    const build = await workerBuild(controller);
    if (controller !== workers.controller || !build) return;
    status.textContent = '오프라인 실행 준비됨';
    pending = build === currentBuild ? null : {build, controller};
    showUpdate();
  }
  async function check() {
    void inspect();
    if (!navigator.onLine || checking || Date.now() - lastCheck < 15000) return;
    lastCheck = Date.now();
    checking = (async () => {
      let reg = registration;
      if (!reg) {
        try {
          registration = reg = await workers.register('./sw.js', {updateViaCache: 'none'});
        } catch {
          if (!workers.controller) status.textContent = '온라인으로 실행 중';
          // An existing registration can still update. Retry register() on the next check.
          reg = await workers.getRegistration();
        }
      }
      if (reg) await reg.update();
    })();
    try { await checking; } catch { /* The installed release stays available offline. */ }
    finally { checking = null; }
    void inspect();
  }
  apply.addEventListener('click', reload);
  workers.addEventListener('controllerchange', inspect);
  window.addEventListener('pageshow', check);
  window.addEventListener('online', () => { lastCheck = 0; void check(); });
  window.addEventListener('hashchange', showUpdate);
  window.addEventListener('mind-arcade-savechange', showUpdate);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) { showUpdate(); void check(); }
  });
  void check();
}
