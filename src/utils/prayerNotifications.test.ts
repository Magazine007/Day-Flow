import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createDefaultPrayerNotificationSettings,
  evaluatePrayerAlertEvents,
  sanitizePrayerNotificationSettings,
} from './prayerNotifications';
import { calculateLocationPrayerTimes, PrayerId } from './prayerTimes';

const sampleSchedule = calculateLocationPrayerTimes({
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

const emptyPrayers: Record<PrayerId, boolean> = {
  fajr: false,
  dhuhr: false,
  asr: false,
  maghrib: false,
  isha: false,
};

test('evaluatePrayerAlertEvents fires pre-prayer, exact entry, and post-prayer check-in with deduplication', () => {
  const settings = createDefaultPrayerNotificationSettings();
  const dhuhr = sampleSchedule.find((p) => p.id === 'dhuhr')!;
  const alertedKeys = new Set<string>();

  // 9 minutes 50 seconds before Dhuhr -> triggers pre_prayer
  const preSeconds = dhuhr.minutesFromMidnight * 60 - 590;
  const preEvents = evaluatePrayerAlertEvents({
    dateKey: '2026-11-29',
    currentTotalSeconds: preSeconds,
    prayers: sampleSchedule,
    completedPrayers: { ...emptyPrayers },
    settings,
    alertedKeys,
  });
  assert.equal(preEvents.length, 1);
  assert.equal(preEvents[0].kind, 'pre_prayer');
  assert.equal(preEvents[0].prayerId, 'dhuhr');
  alertedKeys.add(preEvents[0].key);

  // Calling again at same time must NOT duplicate
  const dupPre = evaluatePrayerAlertEvents({
    dateKey: '2026-11-29',
    currentTotalSeconds: preSeconds + 5,
    prayers: sampleSchedule,
    completedPrayers: { ...emptyPrayers },
    settings,
    alertedKeys,
  });
  assert.equal(dupPre.length, 0);

  // Exact Dhuhr entry (+15s)
  const entryEvents = evaluatePrayerAlertEvents({
    dateKey: '2026-11-29',
    currentTotalSeconds: dhuhr.minutesFromMidnight * 60 + 15,
    prayers: sampleSchedule,
    completedPrayers: { ...emptyPrayers },
    settings,
    alertedKeys,
  });
  assert.equal(entryEvents.length, 1);
  assert.equal(entryEvents[0].kind, 'prayer_entry');
  alertedKeys.add(entryEvents[0].key);

  // 15 minutes after Dhuhr when still unconfirmed -> triggers interactive post_prayer_checkin
  const postEvents = evaluatePrayerAlertEvents({
    dateKey: '2026-11-29',
    currentTotalSeconds: (dhuhr.minutesFromMidnight + 15) * 60 + 5,
    prayers: sampleSchedule,
    completedPrayers: { ...emptyPrayers },
    settings,
    alertedKeys,
  });
  assert.equal(postEvents.length, 1);
  assert.equal(postEvents[0].kind, 'post_prayer_checkin');
  assert.ok(postEvents[0].titleAr.includes('هل أديت الصلاة؟'));

  // If user already confirmed Dhuhr, post-prayer check-in is suppressed
  const confirmedCheck = evaluatePrayerAlertEvents({
    dateKey: '2026-11-29',
    currentTotalSeconds: (dhuhr.minutesFromMidnight + 15) * 60 + 5,
    prayers: sampleSchedule,
    completedPrayers: { ...emptyPrayers, dhuhr: true },
    settings,
    alertedKeys,
  });
  assert.equal(confirmedCheck.length, 0);
});

test('evaluatePrayerAlertEvents respects per-prayer mute toggle and quiet hours across midnight', () => {
  const settings = sanitizePrayerNotificationSettings({
    perPrayerEnabled: {
      fajr: true,
      dhuhr: false,
      asr: true,
      maghrib: true,
      isha: true,
    },
    respectQuietHours: true,
    quietStart: '23:30',
    quietEnd: '04:00',
  });

  const dhuhr = sampleSchedule.find((p) => p.id === 'dhuhr')!;
  const mutedDhuhr = evaluatePrayerAlertEvents({
    dateKey: '2026-11-29',
    currentTotalSeconds: dhuhr.minutesFromMidnight * 60 + 5,
    prayers: sampleSchedule,
    completedPrayers: { ...emptyPrayers },
    settings,
    alertedKeys: new Set(),
  });
  assert.equal(mutedDhuhr.length, 0);

  // Quiet window at 02:00 AM suppresses everything
  const quietEvents = evaluatePrayerAlertEvents({
    dateKey: '2026-11-29',
    currentTotalSeconds: 2 * 3600,
    prayers: sampleSchedule,
    completedPrayers: { ...emptyPrayers },
    settings,
    alertedKeys: new Set(),
  });
  assert.equal(quietEvents.length, 0);
});
