import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ASMA_AL_HUSNA_HADITH,
  ASMA_ALLAH_AL_HUSNA,
  calculateAsmaMemorizationProgress,
  filterAsmaAlHusna,
} from './asmaAlHusnaDb';

test('ASMA_ALLAH_AL_HUSNA contains all 99 sequential names with Arabic meanings', () => {
  assert.equal(ASMA_ALLAH_AL_HUSNA.length, 99);
  ASMA_ALLAH_AL_HUSNA.forEach((entry, idx) => {
    assert.equal(entry.number, idx + 1);
    assert.ok(entry.name.trim().length >= 2);
    assert.ok(entry.meaningAr.trim().length >= 10);
  });
  assert.ok(ASMA_AL_HUSNA_HADITH.includes('تِسْعَةً وَتِسْعِينَ'));
});

test('calculateAsmaMemorizationProgress deduplicates and clamps valid name numbers out of 99', () => {
  assert.deepEqual(calculateAsmaMemorizationProgress([]), {
    count: 0,
    total: 99,
    percent: 0,
  });
  assert.deepEqual(calculateAsmaMemorizationProgress([1, 2, 2, 0, 100, 33]), {
    count: 3,
    total: 99,
    percent: 3,
  });
  const all99 = Array.from({ length: 99 }, (_, i) => i + 1);
  assert.deepEqual(calculateAsmaMemorizationProgress(all99), {
    count: 99,
    total: 99,
    percent: 100,
  });
});

test('filterAsmaAlHusna supports Arabic search without diacritics and memorization filters', () => {
  const memorizedSet = new Set([1, 2, 31]);

  const onlyMemorized = filterAsmaAlHusna(ASMA_ALLAH_AL_HUSNA, '', 'memorized', memorizedSet);
  assert.deepEqual(
    onlyMemorized.map((e) => e.number),
    [1, 2, 31]
  );

  const searchWithoutTashkeel = filterAsmaAlHusna(ASMA_ALLAH_AL_HUSNA, 'اللطيف', 'all', memorizedSet);
  assert.equal(searchWithoutTashkeel.length, 1);
  assert.equal(searchWithoutTashkeel[0].number, 31);

  const unmemorizedLatif = filterAsmaAlHusna(
    ASMA_ALLAH_AL_HUSNA,
    'اللطيف',
    'unmemorized',
    memorizedSet
  );
  assert.equal(unmemorizedLatif.length, 0);
});
