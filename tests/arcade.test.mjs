import assert from 'node:assert/strict';
import {test} from 'node:test';
import {gameRecord, isValidRound, play, roundView, startGame, writeField} from '../arcade.js';

const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const levels = [0, 1, 2];
const report = s => gameRecord({type: s.id, round: s}, escape);

function restored(s, completed = false) {
  const copy = JSON.parse(JSON.stringify(s));
  assert.equal(isValidRound(s.id, copy, completed), true, s.id + ' ' + s.phase);
  assert.doesNotThrow(() => completed ? report(copy) : roundView(copy, escape));
  return copy;
}

test('card recall keeps deck sizes, selection order, undo and position-based scoring', () => {
  for (const level of levels) {
    let s = restored(startGame('cards', level));
    const count = 4 + 2 * level;
    assert.equal(s.target.length, count);
    assert.equal(new Set(s.pool).size, count + 4);
    play(s, 'cover');
    const pick = card => play(s, 'pick', s.pool.indexOf(card));
    pick(s.target[0]);
    pick(s.target[0]);
    assert.deepEqual(s.picked, [s.target[0]]);
    play(s, 'undo');
    const recalled = [s.target[1], s.target[0], ...s.target.slice(2)];
    for (const card of recalled) {
      pick(card);
      s = restored(s);
    }
    assert.deepEqual(play(s, 'finish'), {done: true});
    assert.match(report(restored(s, true)), new RegExp(count + '장 중 ' + (count - 2) + '장 제자리'));
  }
});

test('digit recall restores each study step and scores the entire reversed sequence, including zeros', () => {
  for (const level of levels) {
    let s = startGame('digits', level);
    const count = 4 + 2 * level;
    assert.equal(s.target.length, count);
    s.target = '01234567'.slice(0, count).split('').reverse();
    for (let i = 0; i < count; i++) {
      s = restored(s);
      assert.equal(s.phase, 'study');
      assert.equal(s.i, i);
      play(s, 'step');
    }
    assert.equal(s.phase, 'play');
    writeField(s, 'draft', '0');
    assert.ok(play(s, 'submit').message);
    assert.equal(restored(s).draft, '0');
    writeField(s, 'draft', s.target.join(''));
    assert.deepEqual(play(s, 'submit'), {done: true});
    assert.match(report(restored(s, true)), /순서를 비교해 보세요/);
    writeField(s, 'draft', s.target.toReversed().join(''));
    assert.match(report(restored(s, true)), /거꾸로 기억했어요/);
  }
});

for (const id of ['scene', 'rotate']) {
  test(id + ' restores unanswered and answered questions, responses and scores at every level', () => {
    for (const level of levels) {
      let s = restored(startGame(id, level));
      if (id === 'scene') {
        assert.equal(s.board.length, 4 + 2 * level);
        assert.equal(new Set(s.board.map(c => c.pos)).size, s.board.length);
        play(s, 'cover');
      } else assert.equal(s.n, 3 + level);
      assert.equal(s.qs.length, id === 'scene' ? 3 : 4);
      for (let i = 0; i < s.qs.length; i++) {
        s = restored(s);
        const question = s.qs[i];
        assert.equal(new Set(question.opts).size, 4);
        const right = question.opts.indexOf(question.answer);
        assert.notEqual(right, -1);
        const answer = i % 2 ? right : (right + 1) % 4;
        play(s, 'answer', answer);
        play(s, 'answer', right);
        s = restored(s);
        assert.equal(s.responses[i], answer);
        assert.equal(s.hits[i], i % 2 === 1);
        if (i % 2 === 0) assert.ok(roundView(s, escape).includes('정답 · ' + (id === 'scene' ? question.answer : '보기 ' + (right + 1))));
        assert.deepEqual(play(s, 'advance'), i + 1 === s.qs.length ? {done: true} : undefined);
      }
      assert.ok(report(restored(s, true)).includes(s.qs.length + '문제 중 ' + Math.floor(s.qs.length / 2) + '문제 정답'));
    }
  });
}

test('vault preserves clues, rejects duplicate guesses and ends on the winning guess or the attempt limit', () => {
  for (const level of levels) {
    let s = restored(startGame('vault', level));
    const width = 3 + level, cap = 8 + level;
    assert.equal(new Set(s.secret).size, width);
    const rotated = s.secret.slice(1) + s.secret[0];
    writeField(s, 'draft', rotated);
    assert.equal(play(s, 'submit'), undefined);
    s = restored(s);
    assert.deepEqual(s.guesses, [{value: rotated, exact: 0, misplaced: width}]);
    writeField(s, 'draft', rotated);
    assert.ok(play(s, 'submit').message);
    writeField(s, 'draft', s.secret);
    assert.deepEqual(play(s, 'submit'), {done: true});
    assert.match(report(restored(s, true)), /2번 만에 금고를 열었어요/);

    s = restored(startGame('vault', level));
    const wheel = '01234567890123456789';
    const candidates = [wheel, [...wheel].reverse().join('')].flatMap(digits =>
      Array.from({length: 10}, (_, i) => digits.slice(i, i + width)));
    const guesses = candidates.filter(code => code !== s.secret).slice(0, cap);
    for (const [i, guess] of guesses.entries()) {
      writeField(s, 'draft', guess);
      const done = i + 1 === cap;
      assert.deepEqual(play(s, 'submit'), done ? {done: true} : undefined);
      s = restored(s, done);
    }
    assert.ok(report(s).includes('이번 금고의 번호는 ' + s.secret));
  }
});

test('fusion restores all four fields, checks required answers and escapes stored text in play and history', () => {
  let s = restored(startGame('fusion', 0));
  s.pair = ['<재료>', 'A & B'];
  s.place = '<도서관>';
  assert.ok(play(s, 'submit').message);
  for (const field of ['trait0', 'trait1', 'concept', 'use']) {
    writeField(s, field, '<' + field + '>');
    s = restored(s);
  }
  assert.deepEqual(play(s, 'submit'), {done: true});
  for (const html of [roundView(s, escape), report(restored(s, true))]) {
    for (const text of [...s.pair, s.place, ...s.traits, s.concept, s.use]) {
      assert.ok(html.includes(escape(text)));
      assert.ok(!html.includes(text));
    }
  }
});

test('scene escapes stored questions, options and answers throughout the round and record', () => {
  const s = startGame('scene', 0);
  const q = s.qs[0], right = q.opts.indexOf(q.answer);
  q.q = '질문 <번호>';
  q.opts[right] = q.answer = '보기 <설명>';
  play(s, 'cover');
  play(s, 'answer', (right + 1) % 4);
  const answered = roundView(restored(s), escape);
  while (!play(s, 'advance')?.done) play(s, 'answer', 0);
  for (const html of [answered, report(restored(s, true))]) {
    assert.ok(html.includes(escape(q.q)) && html.includes(escape(q.answer)));
    assert.ok(!html.includes(q.q) && !html.includes(q.answer));
  }
});

test('invalid nested saved rounds are rejected before resuming or rendering history', () => {
  const cases = [
    ['cards', s => s.pool.push(52)],
    ['cards', s => s.picked.push(s.target[0], s.target[0])],
    ['scene', s => s.board[0].color = 999],
    ['scene', s => s.board[0] = null],
    ['scene', s => s.qs[0].opts = {}],
    ['scene', s => s.qs[0].answer = 'missing answer'],
    ['scene', s => s.chosen = 9],
    ['digits', s => s.i = s.target.length],
    ['digits', s => s.target[0] = '<number>'],
    ['vault', s => s.guesses = [{value: s.secret, exact: 3, misplaced: 1}]],
    ['vault', s => s.secret = '011'],
    ['rotate', s => s.qs[0].ref = '101'],
    ['rotate', s => s.qs[0].opts[0] = '11111111x'],
    ['rotate', s => s.responses = [3]],
    ['fusion', s => s.traits = [null, '']],
    ['fusion', s => s.pair = ['single']],
    ['fusion', s => s.place = {}]
  ];
  for (const [id, corrupt] of cases) {
    const s = startGame(id, 0);
    corrupt(s);
    assert.equal(isValidRound(id, s), false, id);
    assert.equal(isValidRound(id, s, true), false, id + ' history');
  }
  for (const s of [null, {}, [], {id: 'cards', level: -1}]) assert.equal(isValidRound('cards', s), false);
  for (const id of ['cards', 'scene', 'digits', 'vault', 'rotate']) {
    assert.equal(isValidRound(id, startGame(id, 0), true), false, id + ' unfinished');
  }
});

test('stored results and resumable rounds must be in a state the game can actually save', () => {
  const s = startGame('vault', 0);
  s.secret = '042';
  writeField(s, 'draft', '024');
  play(s, 'submit');
  assert.equal(isValidRound('vault', s, true), false, 'incorrect first attempt cannot finish the vault');
  for (const guess of ['012', '013', '014', '015', '016', '017', '018']) {
    writeField(s, 'draft', guess);
    play(s, 'submit');
  }
  assert.equal(isValidRound('vault', s, true), true);
  assert.equal(isValidRound('vault', s), false, 'a vault at its cap cannot resume');

  const fusion = startGame('fusion', 0);
  assert.equal(isValidRound('fusion', fusion), true);
  assert.equal(isValidRound('fusion', fusion, true), false, 'blank form cannot be recorded');
  for (const id of ['scene', 'rotate']) {
    const round = startGame(id, 0);
    if (id === 'scene') play(round, 'cover');
    const q = round.qs[0], right = q.opts.indexOf(q.answer);
    play(round, 'answer', right);
    round.hits[0] = false;
    assert.equal(isValidRound(id, round), false, 'hit must agree with recorded answer');
    round.hits[0] = true;
    round.chosen = (right + 1) % 4;
    assert.equal(isValidRound(id, round), false, 'selection must match the recorded response');
  }
});
