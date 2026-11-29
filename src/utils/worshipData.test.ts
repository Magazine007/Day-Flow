import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EVENING_AZKAR,
  getFastingReminderInfo,
  getNextZadIndex,
  MORNING_AZKAR,
  RAWATIB_LIST,
  TASBIH_PHRASES,
  ZAD_ITEMS,
} from './worshipData';

test('getFastingReminderInfo detects Monday, Thursday, and White Days accurately', () => {
  const fixedDate = new Date('2026-11-29T10:00:00Z');

  const mondayWhite = getFastingReminderInfo(fixedDate, 13, 1);
  assert.equal(mondayWhite.isMondayOrThursday, true);
  assert.equal(mondayWhite.isWhiteDay, true);
  assert.ok(mondayWhite.todayStatusLabel.includes('الاثنين'));
  assert.ok(mondayWhite.todayStatusLabel.includes('الأيام البيض'));

  const thursdayRegular = getFastingReminderInfo(fixedDate, 5, 4);
  assert.equal(thursdayRegular.isMondayOrThursday, true);
  assert.equal(thursdayRegular.isWhiteDay, false);
  assert.ok(thursdayRegular.todayStatusLabel.includes('الخميس'));

  const sundayPreWhite = getFastingReminderInfo(fixedDate, 11, 0);
  assert.equal(sundayPreWhite.isMondayOrThursday, false);
  assert.equal(sundayPreWhite.isWhiteDay, false);
  assert.ok(sundayPreWhite.upcomingTip.includes('الأيام البيض'));
});

test('getNextZadIndex wraps around ZAD_ITEMS smoothly', () => {
  assert.equal(getNextZadIndex(0, ZAD_ITEMS.length), 1);
  assert.equal(getNextZadIndex(ZAD_ITEMS.length - 1, ZAD_ITEMS.length), 0);
});

test('Rawatib Sunnah total equals 12 rakaat and datasets are non-empty', () => {
  const totalRakaat = RAWATIB_LIST.reduce((sum, item) => sum + item.rakaat, 0);
  assert.equal(totalRakaat, 12);
  assert.ok(TASBIH_PHRASES.length >= 4);
  assert.ok(MORNING_AZKAR.length >= 3);
  assert.ok(EVENING_AZKAR.length >= 3);
  assert.ok(ZAD_ITEMS.length >= 4);
});
