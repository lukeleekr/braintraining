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
    try { worker.postMessage({type: 'mind-arcade-build'}, [channel.port2]); }
    catch { finish(null); }
  });
}

export function watchUpdates() {
  const status = document.querySelector('#offline');
  const banner = document.querySelector('#new-build');
  const currentBuild = document.querySelector('meta[name="app-build"]').content;
  if (!('serviceWorker' in navigator)) return;
  const workers = navigator.serviceWorker;
  let pending = false;
  let reloading = false;
  let lastCheck = 0;
  let checking;
  const reload = () => {
    if (!reloading) { reloading = true; location.reload(); }
  };
  const applyOnHome = () => {
    if (pending && !document.hidden && ['', '#home', '#history', '#research'].includes(location.hash)) reload();
  };
  async function inspect() {
    const controller = workers.controller;
    const build = await workerBuild(controller);
    if (controller !== workers.controller || !build) return;
    status.textContent = '오프라인 실행 준비됨';
    if (build === currentBuild) return;
    pending = true;
    banner.hidden = false;
    applyOnHome();
  }
  const registration = workers.register('./sw.js', {updateViaCache: 'none'}).catch(() => {
    status.textContent = '온라인으로 실행 중';
    return null;
  });
  async function check() {
    void inspect();
    if (!navigator.onLine || checking || Date.now() - lastCheck < 15000) return;
    lastCheck = Date.now();
    checking = (async () => {
      const reg = await registration;
      if (reg) await reg.update();
    })();
    try { await checking; } catch { /* The installed release stays available offline. */ }
    finally { checking = null; }
    void inspect();
  }
  banner.querySelector('button').addEventListener('click', reload);
  workers.addEventListener('controllerchange', inspect);
  window.addEventListener('pageshow', check);
  window.addEventListener('online', () => { lastCheck = 0; void check(); });
  window.addEventListener('hashchange', applyOnHome);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) { applyOnHome(); void check(); }
  });
  void check();
}
