import test from 'node:test';
import assert from 'node:assert/strict';
import {createStore, decode, storageKey} from '../storage.js';
import {games, startGame} from '../arcade.js';

const record = id => ({type:'creative', id, day:'2026-12-07', object:'연필', ideas:['표시'], pick:0, detail:'초안'});
const memory = {
  ids:['es:ventana'], fresh:['es:ventana'], queue:['es:ventana', 'es:ventana'], i:1,
  phase:'recall', first:{'es:ventana':false}, draft:'창', feedback:null,
};
const creative = {object:'연필', phase:'choose', ideas:['표시', '심'], draft:'', pick:0, detail:'초안'};
const custom = {id:'my:card', cue:'은행', answers:['bank']};

function fixture(raw) {
  const entries = new Map(raw === null ? [] : [[storageKey, raw]]);
  const device = {
    getItem: key => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value),
  };
  return {store:createStore(() => device), device, entries};
}

test('original two-game save keeps cards, schedules, history, active games and the selected note', () => {
  const legacy = {custom:[custom], schedule:{'my:card':{due:'2026-12-08',level:2}}, memory, creative, history:[record('old')]};
  const {store} = fixture(JSON.stringify(legacy));
  const {state, damaged} = store.read();
  assert.equal(damaged, false);
  assert.deepEqual(state, {...legacy, creative:{...creative, notes:['초안','']}, rounds:{}, pairDraft:''});
  store.write(state);
  assert.deepEqual(store.read().state, state);
});

test('each live arcade round survives loading at each supported difficulty', () => {
  for (const [id, game] of Object.entries(games)) {
    const levels = game.levels ?? [''];
    for (const level of levels.keys()) {
      const round = startGame(id, level);
      const {state, damaged} = decode(JSON.stringify({rounds:{[id]:round}}));
      assert.equal(damaged, false, id);
      assert.deepEqual(state.rounds[id], round);
    }
  }
});

test('malformed sections and nested items do not erase other valid siblings', () => {
  const vault = startGame('vault', 1);
  const raw = JSON.stringify({
    custom:[null, custom, custom], pairDraft:17, schedule:{'es:nube':{}, 'my:card':{due:'2026-12-07', level:0}},
    history:[null, {type:'memory',id:'bad',day:'2026-12-07',results:[null]}, {type:'vault',id:'bad2',day:'2026-12-07',round:{}}, record('ok')],
    rounds:{vault, scene:{id:'scene',qs:null}}, memory:{...memory, first:null}, creative:{...creative, removed:true},
  });
  const {store, entries} = fixture(raw);
  const loaded = store.read();
  assert.equal(entries.size, 1);
  assert.equal(loaded.damaged, true);
  assert.deepEqual(loaded.state, {custom:[custom], pairDraft:'', rounds:{vault}, schedule:{'my:card':{due:'2026-12-07',level:0}},
    history:[record('ok')], memory:null, creative:null});
  store.write(loaded.state);
  assert.deepEqual([...entries.values()].filter(v => v === raw), [raw]);
  assert.equal(store.read().damaged, false);
});

test('invalid root, collection and identity types cannot abort decoding', () => {
  for (const raw of ['', '{', 'null', '[]', '42', '{"custom":{},"rounds":[],"schedule":"x","history":{},"memory":[],"creative":false}',
    '{"history":[{"id":"x","type":{"toString":null},"day":"2026-12-07"}]}']) {
    const {state, damaged} = decode(raw);
    assert.equal(damaged, true);
    assert.deepEqual(state, decode(null).state);
  }
});

test('repeated failed backup or primary writes preserve the raw original and retry writes the pending result once', () => {
  const raw = '{incomplete';
  const {store, device, entries} = fixture(raw);
  const {state} = store.read();
  state.history.unshift(record('pending'));
  const write = device.setItem;
  device.setItem = () => { throw new Error('quota'); };
  assert.throws(() => store.write(state), /quota/);
  assert.deepEqual([...entries.values()], [raw]);
  device.setItem = (key, value) => { if (key === storageKey) throw new Error('quota'); write(key, value); };
  assert.throws(() => store.write(state), /quota/);
  assert.throws(() => store.write(state), /quota/);
  assert.deepEqual([...entries.values()], [raw, raw]);
  device.setItem = write;
  store.write(state);
  assert.deepEqual(store.read().state.history, [record('pending')]);
  assert.equal(entries.size, 2);
});

test('a dirty tab that retries after another tab saves keeps both histories and independent rounds', () => {
  const raw = JSON.stringify({history:[record('before')]});
  const {store, entries, device} = fixture(raw);
  const {state} = store.read();
  const write = device.setItem;
  device.setItem = () => { throw new Error('write blocked'); };
  state.history.unshift(record('this-tab'));
  state.rounds.digits = startGame('digits', 0);
  assert.throws(() => store.write(state));
  device.setItem = write;
  const concurrent = JSON.stringify({history:[record('other-tab'), record('before')], rounds:{vault:startGame('vault', 1)}});
  entries.set(storageKey, concurrent);
  const next = store.write(state);
  assert.deepEqual(next.history.map(r => r.id), ['this-tab','other-tab','before']);
  assert.deepEqual(Object.keys(next.rounds).sort(), ['digits','vault']);
  assert.ok([...entries.values()].includes(concurrent));
  assert.deepEqual(store.read().state, next);
});

test('startup read denied then recovered cannot replace a previously unknown history with defaults', () => {
  const raw = JSON.stringify({history:[record('already saved')]});
  const {store, device} = fixture(raw);
  const read = device.getItem;
  device.getItem = () => { throw new Error('read denied'); };
  assert.throws(() => store.read());
  const {state} = decode(null);
  state.pairDraft = '단어 = word';
  assert.throws(() => store.write(state));
  device.getItem = read;
  store.write(state);
  assert.deepEqual(store.read().state.history, [record('already saved')]);
  assert.equal(store.read().state.pairDraft, state.pairDraft);
});
