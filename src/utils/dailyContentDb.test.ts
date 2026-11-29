import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DAILY_DUAS,
  DAILY_GENERAL_FACTS,
  DAILY_RELIGIOUS_FACTS,
  getDailyIndexForDateKey,
} from './dailyContentDb';

test('dailyContentDb contains 30 Duas, 30 Religious Facts, and 30 General Facts', () => {
  assert.equal(DAILY_DUAS.length, 30);
  assert.equal(DAILY_RELIGIOUS_FACTS.length, 30);
  assert.equal(DAILY_GENERAL_FACTS.length, 30);

  for (const d of DAILY_DUAS) {
    assert.ok(d.text.trim().length > 10);
    assert.ok(d.source.trim().length > 0);
  }
  for (const f of DAILY_RELIGIOUS_FACTS) {
    assert.ok(f.title.trim().length > 2);
    assert.ok(f.body.trim().length > 15);
  }
  for (const g of DAILY_GENERAL_FACTS) {
    assert.ok(g.title.trim().length > 2);
    assert.ok(g.body.trim().length > 15);
  }
});

test('getDailyIndexForDateKey rotates sequentially across consecutive days', () => {
  const idx1 = getDailyIndexForDateKey('2026-11-29', 30);
  const idx2 = getDailyIndexForDateKey('2026-11-30', 30);
  assert.ok(idx1 >= 0 && idx1 < 30);
  assert.equal(idx2, (idx1 + 1) % 30);
});
