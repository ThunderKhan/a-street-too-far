import assert from 'node:assert/strict';
import test from 'node:test';
import { scoreBeat, SCORE_LENGTH, safeLevel } from '../src/game/streetScore.ts';

test('original score has four phrases, an answering variation, and space for street clues', () => {
  const beats = Array.from({ length: SCORE_LENGTH }, (_, i) => scoreBeat(i, 0, false));
  assert.equal(SCORE_LENGTH, 128);
  assert.ok(beats.filter(b => b.lead < 0).length > 55);
  assert.ok(beats.reduce((seconds, b) => seconds + b.seconds, 0) > 30);
  assert.notDeepEqual(beats.slice(0, 64), beats.slice(64));
  assert.deepEqual(scoreBeat(0, 0, false), scoreBeat(SCORE_LENGTH, 0, false));
});
test('night leaves more space; urgency changes the rhythm instead of sounding a siren', () => {
  const x = (rush, night) => Array.from({ length: SCORE_LENGTH }, (_, i) => scoreBeat(i, rush, night));
  const day = x(0, false), night = x(0, true), rush = x(1, false);
  assert.ok(night.filter(b => b.lead < 0).length > day.filter(b => b.lead < 0).length);
  assert.ok(rush.filter(b => b.drum).length > day.filter(b => b.drum).length);
  assert.ok(rush[0].seconds < day[0].seconds && day[0].seconds < night[0].seconds);
});
test('audio level controls never pass invalid gain to the browser', () => {
  assert.equal(safeLevel(NaN, 0.3), 0.3);
  assert.equal(safeLevel(Infinity, 0.3), 0.3);
  assert.equal(safeLevel(-2, 0.3), 0);
  assert.equal(safeLevel(3, 0.3), 1);
  assert.equal(safeLevel(0.2, 0.3), 0.2);
});
