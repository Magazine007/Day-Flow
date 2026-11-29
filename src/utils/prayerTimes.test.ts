import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateEgyptPrayerTimes,
  formatCountdownSeconds,
  getGreetingAndZikr,
  getNextPrayerInfo,
} from './prayerTimes';

test('calculateEgyptPrayerTimes returns 5 ordered prayers for Cairo and Suez', () => {
  const cairo = calculateEgyptPrayerTimes('cairo', 2026, 11, 29, 2);
  const suez = calculateEgyptPrayerTimes('suez', 2026, 11, 29, 2);

  assert.equal(cairo.length, 5);
  assert.equal(suez.length, 5);
  assert.deepEqual(
    cairo.map((p) => p.id),
    ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']
  );

  // Strictly increasing minutes across the day
  for (let i = 1; i < cairo.length; i++) {
    assert.ok(cairo[i].minutesFromMidnight > cairo[i - 1].minutesFromMidnight);
  }

  // Suez is east of Cairo (~1.31 deg), so its prayer times occur ~4-6 minutes earlier
  const dhuhrDiff = cairo[1].minutesFromMidnight - suez[1].minutesFromMidnight;
  assert.ok(dhuhrDiff >= 4 && dhuhrDiff <= 7, `Expected ~5 min diff, got ${dhuhrDiff}`);
});

test('getNextPrayerInfo selects next prayer during day and wraps to tomorrow Fajr after Isha', () => {
  const cairo = calculateEgyptPrayerTimes('cairo', 2026, 11, 29, 2);

  // Just before Dhuhr (10 minutes before)
  const beforeDhuhrSeconds = (cairo[1].minutesFromMidnight - 10) * 60;
  const nextDhuhr = getNextPrayerInfo(cairo, beforeDhuhrSeconds);
  assert.equal(nextDhuhr.prayer.id, 'dhuhr');
  assert.equal(nextDhuhr.isTomorrow, false);
  assert.equal(nextDhuhr.secondsRemaining, 600);
  assert.equal(nextDhuhr.formattedCountdown, '00:10:00');

  // After Isha (e.g., 23:30 = 84600s)
  const lateNight = getNextPrayerInfo(cairo, 23 * 3600 + 30 * 60);
  assert.equal(lateNight.prayer.id, 'fajr');
  assert.equal(lateNight.isTomorrow, true);
  assert.ok(lateNight.secondsRemaining > 0);
});

test('formatCountdownSeconds formats HH:MM:SS cleanly', () => {
  assert.equal(formatCountdownSeconds(3661), '01:01:01');
  assert.equal(formatCountdownSeconds(0), '00:00:00');
});

test('getGreetingAndZikr returns distinct greetings and non-empty Azkar for all periods', () => {
  const hoursToCheck = [4, 9, 14, 18, 22];
  const periods = new Set<string>();
  for (const h of hoursToCheck) {
    const info = getGreetingAndZikr(h);
    periods.add(info.periodId);
    assert.ok(info.greeting.length > 0);
    assert.ok(info.azkar.length >= 2);
  }
  assert.equal(periods.size, 5);
});
