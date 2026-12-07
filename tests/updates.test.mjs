import assert from 'node:assert/strict';
import {afterEach, test} from 'node:test';
import {setImmediate as settle} from 'node:timers/promises';
import {watchUpdates} from '../updates.js';

const original = new Map();
function setGlobal(name, value) {
  if (!original.has(name)) original.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
  Object.defineProperty(globalThis, name, {configurable: true, value});
}
afterEach(() => {
  for (const [name, descriptor] of original) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else delete globalThis[name];
  }
  original.clear();
});

function tabStorage() {
  const data = new Map();
  return {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value)
  };
}
function controller(build) {
  return {postMessage: (message, [reply]) => {
    assert.equal(message.type, 'mind-arcade-build');
    reply.postMessage({build});
  }};
}

async function openPage({
  hash = '#home', build = 'new', dirty = false, hidden = false,
  storage = tabStorage(), supported = true, failRegistration = false
} = {}) {
  const page = {reloads: 0, registrations: 0, updates: 0, dirty};
  const apply = new EventTarget();
  const notice = {};
  const banner = {hidden: true, querySelector: s => ({button: apply, '[role="status"]': notice})[s]};
  const status = {};
  const recovery = Object.assign(new EventTarget(), {
    setAttribute(name, value) { this[name] = value; },
    removeAttribute(name) { delete this[name]; }
  });
  const retry = {focus() { page.retryFocused = true; }};
  const document = Object.assign(new EventTarget(), {hidden, querySelector: s => ({
    '#new-build': banner, '#offline': status, 'meta[name="app-build"]': {content: 'old'},
    'footer a[href="./update/"]': recovery, '#storage-warning button': retry
  })[s]});
  const reg = {async update() { page.updates++; }};
  const workers = Object.assign(new EventTarget(), {
    controller: controller(build),
    async register() {
      page.registrations++;
      if (failRegistration && page.registrations === 1) throw Error('temporarily unavailable');
      return reg;
    },
    async getRegistration() { return reg; }
  });
  const location = {hash, reload() { page.reloads++; }};
  const window = new EventTarget();
  class Channel {
    port1 = {close() {}};
    port2 = {postMessage: data => queueMicrotask(() => this.port1.onmessage({data}))};
  }
  setGlobal('navigator', supported ? {onLine: true, serviceWorker: workers} : {onLine: true});
  setGlobal('window', window);
  setGlobal('document', document);
  setGlobal('location', location);
  setGlobal('MessageChannel', Channel);
  setGlobal('sessionStorage', storage);
  watchUpdates(() => page.dirty);
  await settle();
  return Object.assign(page, {workers, apply, recovery, status, notice, banner, window, location, document});
}

test('a failed save blocks reload and recovery navigation until the app reports a successful save', async () => {
  const page = await openPage({dirty: true});
  assert.equal(page.banner.hidden, false);
  assert.match(page.notice.textContent, /다시 저장/);
  assert.equal(page.apply.disabled, true);
  page.window.dispatchEvent(new Event('pageshow'));
  page.document.dispatchEvent(new Event('visibilitychange'));
  page.window.dispatchEvent(new Event('hashchange'));
  page.apply.dispatchEvent(new Event('click'));
  assert.equal(page.recovery.dispatchEvent(new Event('click', {cancelable: true})), false);
  assert.equal(page.retryFocused, true);
  await settle();
  assert.equal(page.reloads, 0);
  page.dirty = false;
  page.window.dispatchEvent(new Event('mind-arcade-savechange'));
  assert.equal(page.recovery.dispatchEvent(new Event('click', {cancelable: true})), true);
  assert.equal(page.reloads, 1);
});

test('a tab reloads automatically at most once for each distinct worker build even after a rollback', async () => {
  const storage = tabStorage();
  for (const [build, expected] of [['A', 1], ['A', 0], ['B', 1], ['A', 0], ['B', 0]]) {
    const page = await openPage({build, storage});
    assert.equal(page.reloads, expected, build);
    page.window.dispatchEvent(new Event('hashchange'));
    assert.equal(page.reloads, expected);
    if (!expected) {
      assert.equal(page.banner.hidden, false);
      assert.equal(page.apply.disabled, false);
      page.apply.dispatchEvent(new Event('click'));
      assert.equal(page.reloads, 1);
    }
  }
});

for (const method of ['getItem', 'setItem']) {
  test('automatic updates fail closed if sessionStorage.' + method + ' throws', async () => {
    const storage = tabStorage();
    storage[method] = () => { throw Error('storage unavailable'); };
    const page = await openPage({storage});
    assert.equal(page.reloads, 0);
    assert.match(page.notice.textContent, /지금 적용/);
    page.apply.dispatchEvent(new Event('click'));
    assert.equal(page.reloads, 1);
  });
}

test('only a visible game list auto-applies the update; other screens stay in place', async () => {
  for (const hash of ['#vault', '#history', '#research', '#result']) {
    const page = await openPage({hash});
    assert.equal(page.reloads, 0, hash);
    assert.equal(page.banner.hidden, false);
    page.document.hidden = true;
    page.location.hash = '#home';
    page.window.dispatchEvent(new Event('hashchange'));
    assert.equal(page.reloads, 0);
    page.document.hidden = false;
    page.document.dispatchEvent(new Event('visibilitychange'));
    await settle();
    assert.equal(page.reloads, 1);
  }
});

test('manual apply checks the live save state and rejects an obsolete controller', async () => {
  const page = await openPage({hash: '#vault'});
  page.dirty = true;
  page.apply.dispatchEvent(new Event('click'));
  assert.equal(page.reloads, 0);
  page.dirty = false;
  page.workers.controller = controller('old');
  page.apply.dispatchEvent(new Event('click'));
  assert.equal(page.reloads, 0);
  page.workers.dispatchEvent(new Event('controllerchange'));
  await settle();
  assert.equal(page.banner.hidden, true);
});

test('a registration failure uses the existing worker and retries registration on reconnect', async () => {
  const page = await openPage({build: 'old', failRegistration: true});
  assert.equal(page.registrations, 1);
  assert.equal(page.updates, 1);
  assert.equal(page.status.textContent, '오프라인 실행 준비됨');
  page.window.dispatchEvent(new Event('online'));
  await settle();
  assert.equal(page.registrations, 2);
  assert.equal(page.updates, 2);
});

test('the recovery link protects unsaved records even without service-worker support', async () => {
  const page = await openPage({supported: false, dirty: true});
  assert.equal(page.recovery.dispatchEvent(new Event('click', {cancelable: true})), false);
  page.dirty = false;
  page.window.dispatchEvent(new Event('mind-arcade-savechange'));
  assert.equal(page.recovery.dispatchEvent(new Event('click', {cancelable: true})), true);
});
