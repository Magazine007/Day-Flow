import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGpsLocationFromCoords,
  calculateEgyptPrayerTimes,
  calculateLocationPrayerTimes,
  formatCountdownSeconds,
  getGreetingAndZikr,
  getNextPrayerInfo,
  getTimeZoneUtcOffsetHours,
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

test('calculateLocationPrayerTimes includes non-obligatory Sunrise and getNextPrayerInfo skips it', () => {
  const schedule = calculateLocationPrayerTimes({
    latitude: 30.0444,
    longitude: 31.2357,
    timeZone: 'Africa/Cairo',
    year: 2026,
    month: 11,
    day: 29,
    utcOffsetHours: 2,
    methodId: 'egypt',
    asrMethod: 'shafi',
  });

  assert.equal(schedule.length, 6);
  assert.deepEqual(
    schedule.map((s) => s.id),
    ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']
  );
  const sunrise = schedule.find((s) => s.id === 'sunrise')!;
  assert.equal(sunrise.isObligatoryPrayer, false);

  // Just after Fajr (before Sunrise): next obligatory prayer must be Dhuhr, not Sunrise
  const fajr = schedule.find((s) => s.id === 'fajr')!;
  const next = getNextPrayerInfo(schedule, (fajr.minutesFromMidnight + 5) * 60);
  assert.equal(next.prayer.id, 'dhuhr');
});

test('Umm Al-Qura sets Isha 90 min after Maghrib and Hanafi Asr is later than Shafi Asr', () => {
  const shafi = calculateLocationPrayerTimes({
    latitude: 21.3891,
    longitude: 39.8579,
    timeZone: 'Asia/Riyadh',
    year: 2026,
    month: 6,
    day: 15,
    methodId: 'umm_al_qura',
    asrMethod: 'shafi',
  });
  const hanafi = calculateLocationPrayerTimes({
    latitude: 21.3891,
    longitude: 39.8579,
    timeZone: 'Asia/Riyadh',
    year: 2026,
    month: 6,
    day: 15,
    methodId: 'umm_al_qura',
    asrMethod: 'hanafi',
  });

  const maghrib = shafi.find((p) => p.id === 'maghrib')!;
  const isha = shafi.find((p) => p.id === 'isha')!;
  assert.equal(isha.minutesFromMidnight - maghrib.minutesFromMidnight, 90);

  const asrShafi = shafi.find((p) => p.id === 'asr')!;
  const asrHanafi = hanafi.find((p) => p.id === 'asr')!;
  assert.ok(asrHanafi.minutesFromMidnight > asrShafi.minutesFromMidnight + 30);
});

test('getTimeZoneUtcOffsetHours handles standard vs DST automatically across regions', () => {
  const winterLondon = getTimeZoneUtcOffsetHours('Europe/London', new Date(Date.UTC(2026, 0, 15, 12, 0)));
  const summerLondon = getTimeZoneUtcOffsetHours('Europe/London', new Date(Date.UTC(2026, 6, 15, 12, 0)));
  assert.equal(winterLondon, 0);
  assert.equal(summerLondon, 1);

  const winterCairo = getTimeZoneUtcOffsetHours('Africa/Cairo', new Date(Date.UTC(2026, 0, 15, 12, 0)));
  const summerCairo = getTimeZoneUtcOffsetHours('Africa/Cairo', new Date(Date.UTC(2026, 6, 15, 12, 0)));
  assert.equal(winterCairo, 2);
  assert.equal(summerCairo, 3);
});

test('buildGpsLocationFromCoords detects nearest city or distant coordinates accurately', () => {
  const nearMakkah = buildGpsLocationFromCoords(21.4225, 39.8262, 'Asia/Riyadh');
  assert.equal(nearMakkah.mode, 'gps');
  if (nearMakkah.mode === 'gps') {
    assert.equal(nearMakkah.nearestCityId, 'makkah');
    assert.ok(nearMakkah.labelAr.includes('مكة المكرمة'));
  }

  const distant = buildGpsLocationFromCoords(35.6762, 139.6503, 'Asia/Tokyo');
  assert.equal(distant.mode, 'gps');
  if (distant.mode === 'gps') {
    assert.equal(distant.timeZone, 'Asia/Tokyo');
  }
});
