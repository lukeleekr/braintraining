import {games, isValidRound} from './arcade.js';
import {cards} from './deck.js';

export const storageKey = 'mind-arcade-v1';
const defaults = () => ({custom: [], pairDraft: '', rounds: {}, schedule: {}, memory: null, creative: null, history: []});
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = value => typeof value === 'string';
const strings = values => Array.isArray(values) && values.every(text);
const index = (i, size) => Number.isInteger(i) && i >= 0 && i < size;
const bool = value => typeof value === 'boolean';
const date = value => text(value) && /^\d{4}-\d\d-\d\d$/.test(value);

function validMemory(m, ids) {
  if (!object(m) || !['study', 'recall'].includes(m.phase) || !text(m.draft) ||
      !strings(m.ids) || !m.ids.length || !m.ids.every(id => ids.has(id)) ||
      !strings(m.fresh) || !m.fresh.every(id => m.ids.includes(id)) ||
      !strings(m.queue) || !index(m.i, m.queue.length) || !m.queue.every(id => m.ids.includes(id)) ||
      !m.ids.every((id, i) => m.queue[i] === id) || !object(m.first) ||
      !Object.values(m.first).every(bool)) return false;
  const answered = Math.min(m.i + (m.feedback ? 1 : 0), m.ids.length);
  return m.ids.slice(0, answered).every(id => Object.hasOwn(m.first, id)) &&
    (m.feedback === null || (object(m.feedback) && bool(m.feedback.ok) && text(m.feedback.text)));
}

function validCreative(c) {
  if (!object(c) || !['write', 'choose'].includes(c.phase) || !text(c.object) || !text(c.draft) ||
      !text(c.detail) || !strings(c.ideas) || !(c.pick === null || index(c.pick, c.ideas.length))) return false;
  // The first release stored the note for the selected idea in detail only.
  if (c.notes === undefined) c.notes = c.ideas.map((_, i) => i === c.pick ? c.detail : '');
  const u = c.removed;
  return strings(c.notes) && c.notes.length === c.ideas.length &&
    (u == null || (object(u) && index(u.index, c.ideas.length + 1) && text(u.idea) && text(u.note) && bool(u.selected)));
}

function validRecord(r) {
  if (!object(r) || !text(r.id) || !text(r.type) || !date(r.day)) return false;
  if (r.type === 'memory') return Array.isArray(r.results) && r.results.length > 0 && r.results.every(v =>
    object(v) && text(v.cue) && text(v.answer) && bool(v.ok) && bool(v.review) && date(v.due));
  if (r.type === 'creative') return text(r.object) && strings(r.ideas) && index(r.pick, r.ideas.length) && text(r.detail);
  return Object.hasOwn(games, r.type) && isValidRound(r.type, r.round, true);
}

// Read each collection independently so one broken item cannot hide other games or history.
export function decode(raw) {
  const empty = defaults();
  if (raw === null) return {state: empty, damaged: false};
  let input;
  try { input = JSON.parse(raw); } catch { return {state: empty, damaged: true}; }
  if (!object(input)) return {state: empty, damaged: true};
  const state = {...empty, ...input};
  let damaged = false;
  function keep(valid) {
    if (!valid) damaged = true;
    return valid;
  }
  function list(value, valid) {
    return keep(Array.isArray(value)) ? value.filter(v => keep(valid(v))) : [];
  }
  function map(value, valid) {
    return keep(object(value)) ? Object.fromEntries(Object.entries(value).filter(([k, v]) => keep(valid(k, v)))) : {};
  }
  const ids = new Set(cards.map(c => c.id));
  state.custom = list(state.custom, c => {
    if (!object(c) || !text(c.id) || !c.id.startsWith('my:') || ids.has(c.id) ||
        !text(c.cue) || !strings(c.answers) || !c.answers.length) return false;
    ids.add(c.id);
    return true;
  });
  if (!keep(text(state.pairDraft))) state.pairDraft = '';
  state.rounds = map(state.rounds, (id, r) => Object.hasOwn(games, id) && isValidRound(id, r));
  state.schedule = map(state.schedule, (id, s) => ids.has(id) && object(s) && date(s.due) && index(s.level, 5));
  state.history = list(state.history, validRecord);
  if (!keep(state.memory === null || validMemory(state.memory, ids))) state.memory = null;
  if (!keep(state.creative === null || validCreative(state.creative))) state.creative = null;
  return {state, damaged};
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// If another tab saves while ours is dirty, keep its independent edits. Prefer the
// current tab for conflicting edits to one active game; archive the other snapshot first.
function reconcile(base, local, disk) {
  const result = {...disk, ...local};
  for (const k of ['pairDraft', 'memory', 'creative']) {
    if (same(local[k], base[k])) result[k] = disk[k];
  }
  const customIds = new Set(local.custom.map(card => card.id));
  result.custom = [...local.custom, ...disk.custom.filter(card => !customIds.has(card.id))];
  const previousIds = new Set(base.history.map(record => record.id));
  const localIds = new Set(local.history.map(record => record.id));
  const otherRecords = disk.history.filter(record => !localIds.has(record.id));
  result.history = [
    ...local.history.filter(record => !previousIds.has(record.id)),
    ...otherRecords.filter(record => !previousIds.has(record.id)),
    ...local.history.filter(record => previousIds.has(record.id)),
    ...otherRecords.filter(record => previousIds.has(record.id)),
  ];
  for (const k of ['schedule', 'rounds']) {
    const merged = {...disk[k]};
    for (const id of new Set([...Object.keys(base[k]), ...Object.keys(local[k])])) {
      if (!same(local[k][id], base[k][id])) {
        if (Object.hasOwn(local[k], id)) merged[id] = local[k][id];
        else delete merged[id];
      }
    }
    result[k] = merged;
  }
  return result;
}

export function createStore(getStorage) {
  let lastRaw;
  let damaged = false;
  let backedUp;
  return {
    read() {
      const raw = getStorage().getItem(storageKey);
      const loaded = decode(raw);
      lastRaw = raw;
      damaged = loaded.damaged;
      return loaded;
    },
    write(state) {
      const storage = getStorage();
      // Also covers startup when a blocked read made the original contents unknown.
      const raw = storage.getItem(storageKey);
      const changed = raw !== lastRaw;
      const next = changed ? reconcile(decode(lastRaw ?? null).state, state, decode(raw).state) : state;
      // No destructive replacement if backing up the original fails (e.g. quota).
      if (raw !== null && (damaged || changed) && raw !== backedUp) {
        storage.setItem(storageKey + '-recovery-' + crypto.randomUUID(), raw);
        backedUp = raw;
      }
      const serialized = JSON.stringify(next);
      storage.setItem(storageKey, serialized);
      lastRaw = serialized;
      backedUp = undefined;
      damaged = false;
      return next;
    }
  };
}
