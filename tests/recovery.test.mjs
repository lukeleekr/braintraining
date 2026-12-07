import assert from 'node:assert/strict';
import {setImmediate as flush} from 'node:timers/promises';
import test from 'node:test';

const build = '0123456789abcdef';
const href = 'https://example.test/braintraining/';
let instance = 0;

function fixture(t) {
  t.mock.timers.enable({apis: ['Date', 'setTimeout']});
  const progress = {};
  const retry = new EventTarget();
  const navigations = [];
  const worker = {
    postMessage(_message, [port]) { port.postMessage({build}); }
  };
  const reg = {active: worker, installing: null, update: t.mock.fn(async () => {})};
  const workers = {controller: worker, register: t.mock.fn(async () => reg)};
  const response = {ok: true, json: async () => ({build})};
  const fetchVersion = t.mock.fn(async () => response);
  const globals = {
    document: {
      body: {},
      querySelector: selector => selector === '#progress' ? progress : retry
    },
    navigator: {onLine: true, serviceWorker: workers},
    location: {href: href + 'update/', replace: url => navigations.push(url)},
    fetch: fetchVersion,
    MessageChannel: class {
      port1 = {close() {}};
      port2 = {postMessage: data => queueMicrotask(() => this.port1.onmessage({data}))};
    }
  };
  for (const [name, value] of Object.entries(globals)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, {configurable: true, value});
    t.after(() => {
      if (original) Object.defineProperty(globalThis, name, original);
      else delete globalThis[name];
    });
  }
  async function start() {
    await import('../update/app.js?test=' + ++instance);
    await flush();
  }
  return {progress, retry, navigations, reg, workers, response, fetchVersion, start};
}

for (const stage of ['fetch', 'json', 'register', 'update', 'worker']) {
  test('whole repair deadline covers ' + stage + ' and ignores a late result', async t => {
    const page = fixture(t);
    let finish;
    const blocked = new Promise(resolve => { finish = resolve; });
    let reply;
    switch (stage) {
      case 'fetch': page.fetchVersion.mock.mockImplementationOnce(() => blocked); break;
      case 'json': page.response.json = () => blocked; break;
      case 'register': page.workers.register.mock.mockImplementationOnce(() => blocked); break;
      case 'update': page.reg.update.mock.mockImplementationOnce(() => blocked); break;
      case 'worker':
        // Spend 44.8 seconds in activation, then receive the worker reply past 45.
        page.reg.update.mock.mockImplementationOnce(() => blocked);
        page.workers.controller.postMessage = (_message, [port]) => { reply = () => port.postMessage({build}); };
        break;
    }
    await page.start();
    if (stage === 'worker') {
      t.mock.timers.tick(44800);
      finish();
      await flush();
      assert.equal(typeof reply, 'function');
      t.mock.timers.tick(199);
    } else {
      t.mock.timers.tick(44999);
    }
    await flush();
    assert.equal(page.retry.hidden, true);
    t.mock.timers.tick(1);
    await flush();
    assert.equal(page.retry.hidden, false);
    assert.match(page.progress.textContent, /다시 확인/);
    if (stage === 'worker') reply();
    else if (stage === 'fetch') finish(page.response);
    else if (stage === 'json') finish({build});
    else if (stage === 'register') finish(page.reg);
    else finish();
    await flush();
    assert.equal(page.retry.hidden, false);
    assert.match(page.progress.textContent, /다시 확인/);
    assert.deepEqual(page.navigations, []);
    if (stage === 'fetch' || stage === 'json') assert.equal(page.workers.register.mock.callCount(), 0);
    if (stage === 'register') assert.equal(page.reg.update.mock.callCount(), 0);
  });
}

test('retry can finish while an expired registration is still pending', async t => {
  const page = fixture(t);
  let release;
  page.workers.register.mock.mockImplementationOnce(() => new Promise(resolve => { release = resolve; }));
  await page.start();
  t.mock.timers.tick(45000);
  await flush();
  page.retry.dispatchEvent(new Event('click'));
  await flush();
  assert.deepEqual(page.navigations, [href + '#home']);
  release(page.reg);
  await flush();
  assert.equal(page.reg.update.mock.callCount(), 1);
  assert.deepEqual(page.navigations, [href + '#home']);
});

test('a force-reloaded recovery page checks its active worker when uncontrolled', async t => {
  const page = fixture(t);
  page.workers.controller = null;
  await page.start();
  assert.deepEqual(page.navigations, [href + '#home']);
});

test('a mismatched controller takes precedence over the active worker', async t => {
  const page = fixture(t);
  page.workers.controller = {postMessage(_message, [port]) { port.postMessage({build: 'older'}); }};
  await page.start();
  assert.deepEqual(page.navigations, []);
  t.mock.timers.tick(45000);
  await flush();
  assert.equal(page.retry.hidden, false);
  assert.deepEqual(page.navigations, []);
});

test('version request aborts after 15s without static AbortSignal.timeout', async t => {
  const page = fixture(t);
  page.fetchVersion.mock.mockImplementationOnce((_url, {signal}) => new Promise((_, reject) => {
    signal.addEventListener('abort', () => reject(Error('aborted')), {once: true});
  }));
  t.mock.method(AbortSignal, 'timeout', () => { throw Error('unsupported'); });
  await page.start();
  assert.equal(page.retry.hidden, true);
  t.mock.timers.tick(15000);
  await flush();
  assert.equal(page.retry.hidden, false);
  assert.deepEqual(page.navigations, []);
});
