import test from 'node:test';
import assert from 'node:assert/strict';
import { isKiosk, boardDay, needsReset, msUntilMidnight, attractIndex, KIOSK_IDLE_MS } from '../src/booth.js';

test('isKiosk reads ?kiosk=1 only', () => {
  assert.equal(isKiosk('?kiosk=1'), true);
  assert.equal(isKiosk('?a=2&kiosk=1'), true);
  assert.equal(isKiosk('?kiosk=0'), false);
  assert.equal(isKiosk(''), false);
  assert.equal(isKiosk(undefined), false);
});

test('boardDay and needsReset use local midnight', () => {
  const late = new Date(2026, 11, 23, 23, 59, 59), early = new Date(2026, 11, 24, 0, 0, 1);
  assert.equal(boardDay(late), '2026-12-23');
  assert.equal(needsReset('2026-12-23', late), false);
  assert.equal(needsReset('2026-12-23', early), true);
  assert.equal(needsReset(null, early), true);
});

test('msUntilMidnight counts to the next local midnight', () => {
  assert.equal(msUntilMidnight(new Date(2026, 11, 23, 23, 59, 59)), 1000);
  assert.equal(msUntilMidnight(new Date(2026, 11, 23, 0, 0, 0)), 24 * 3600 * 1000);
  assert.equal(KIOSK_IDLE_MS, 45000);
});

test('attractIndex cycles through all heroes', () => {
  assert.deepEqual([0, 1, 11, 12, 25, -1].map(t => attractIndex(t, 12)), [0, 1, 11, 0, 1, 11]);
});

import { addRound, tallySummary } from '../src/booth.js';
test('booth tally counts rounds, wins and the most drafted hero, with no names', () => {
  let t = null; assert.equal(tallySummary(t), null);
  t = addRound(t, ['brine', 'tallow'], true); t = addRound(t, ['brine', 'wren'], false); t = addRound(t, ['brine', 'wren'], false);
  assert.deepEqual(tallySummary(t), { rounds: 3, beatRate: 33, topHero: 'brine' });
  assert.deepEqual(Object.keys(t).sort(), ['picks', 'rounds', 'wins']);
});

import { cleanBoard, cleanTally } from '../src/booth.js';
test('board recovery preserves valid scores and rejects malformed persisted rows', () => {
  const good = {name:'Good',score:133,at:10};
  for(const bad of [null,{},'bad',42,{length:1}]) assert.deepEqual(cleanBoard(bad),[]);
  assert.deepEqual(cleanBoard([good,null,{...good,score:'<b>bad</b>'},{...good,score:NaN},{...good,at:-1},{...good,name:''}]),[good]);
  assert.deepEqual(cleanBoard([{...good,score:100},{...good,score:200},{...good,score:200,at:1}]).map(e=>[e.score,e.at]),[[200,1],[200,10],[100,10]]);
  assert.equal(cleanBoard(Array.from({length:20},(_,i)=>({...good,score:i}))).length,10);
});
test('booth tally recovery only accepts real heroes and valid counters', () => {
  const good={rounds:1,wins:1,picks:{brine:1,kestrel:1,quarry:1,wren:1,gale:1}};
  assert.deepEqual(cleanTally(good),good);
  for(const bad of [null,{}, {...good,wins:2},{...good,rounds:0},{...good,picks:null},{...good,picks:[]},{...good,picks:{unknown:1}},{...good,picks:{brine:2}},{...good,picks:{brine:'1'}}]) assert.equal(cleanTally(bad),null);
});
