import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { WorshipCenterView, WorshipSectionId } from '../components/WorshipCenterView';
import {
  applyStoreMutation,
  validateDayFlowStoreV2,
} from './dayFlowStore';
import {
  CustomNafilDefinition,
  DayFlowStoreV2,
  QiyamSessionRecord,
  QuranLearningSession,
  QuranMemorizationPlan,
  QuranRevisionPlan,
  createEmptyStoreV2,
} from './dayFlowStoreTypes';
import {
  calculateLocationPrayerTimes,
  getNextPrayerInfo,
  getTimeZoneUtcOffsetHours,
  getWallClockNow,
} from './prayerTimes';
import {
  buildWorshipDashboardSummary,
  calculateObligatoryPrayerStats,
  calculateRawatibStats,
  countUniqueMemorizedAyahsInPlan,
  getNafilDayRecord,
  getPersistentAzkarFavorites,
  getQiyamSessionsForNight,
  parseLocalDateTimeInTimeZoneMs,
  resolveReferenceNightKey,
  summarizeFastingRecords,
  validateAyahRange,
} from './worshipCenterLogic';
import { getFastingReminderInfo } from './worshipData';

const TODAY = '2026-11-30';
const YESTERDAY = '2026-11-29';

function createBaseTestStore(nowMs = 1796032800000): DayFlowStoreV2 {
  return createEmptyStoreV2(TODAY, { tabId: 'test-tab', nowMs });
}

test('Obligatory prayers calculation uses strictly the 5 obligatory prayers and is isolated from Rawatib, Nawafil, Azkar, Fasting, Qiyam, and Quran', () => {
  let store = createBaseTestStore();

  // Complete Rawatib, Duha, Witr, Fasting, Azkar, Qiyam, Quran without completing any obligatory prayer
  store = applyStoreMutation(store, {
    type: 'SET_RAWATIB',
    dateKey: TODAY,
    rawatibId: 'r-fajr-pre',
    completed: true,
    nowMs: 1001,
  });
  store = applyStoreMutation(store, {
    type: 'SET_NAFIL_DAY_RECORD',
    dateKey: TODAY,
    nafilId: 'nafil-duha',
    completed: true,
    count: 4,
    nowMs: 1002,
  });
  store = applyStoreMutation(store, {
    type: 'SET_FASTING_RECORD',
    dateKey: TODAY,
    record: { category: 'voluntary', status: 'completed' },
    nowMs: 1003,
  });
  store = applyStoreMutation(store, {
    type: 'SET_AZKAR_COUNT',
    dateKey: TODAY,
    zikrId: 'm1',
    delta: 1,
    nowMs: 1004,
  });
  store = applyStoreMutation(store, {
    type: 'UPDATE_WORSHIP_PROGRESS',
    dateKey: TODAY,
    patch: { quranWirdDone: true, quranPagesRead: 4 },
    nowMs: 1005,
  });

  const before = calculateObligatoryPrayerStats(store.dailyLogs[TODAY].prayersCompleted);
  assert.equal(before.completedCount, 0);
  assert.equal(before.percentage, 0);

  // Mark 3 obligatory prayers
  for (const [idx, prayerId] of (['fajr', 'dhuhr', 'asr'] as const).entries()) {
    store = applyStoreMutation(store, {
      type: 'SET_PRAYER_COMPLETED',
      dateKey: TODAY,
      prayerId,
      completed: true,
      nowMs: 1010 + idx,
    });
  }
  const mid = calculateObligatoryPrayerStats(store.dailyLogs[TODAY].prayersCompleted);
  assert.equal(mid.completedCount, 3);
  assert.equal(mid.percentage, 60);

  // Correct/uncheck one prayer
  store = applyStoreMutation(store, {
    type: 'SET_PRAYER_COMPLETED',
    dateKey: TODAY,
    prayerId: 'asr',
    completed: false,
    nowMs: 1020,
  });
  const afterCorrection = calculateObligatoryPrayerStats(store.dailyLogs[TODAY].prayersCompleted);
  assert.equal(afterCorrection.completedCount, 2);
  assert.equal(afterCorrection.percentage, 40);
});

test('Rawatib remain independent from obligatory prayers and Configurable Nawafil archiving preserves historical logs', () => {
  let store = createBaseTestStore();

  // Completing Fajr must NOT auto-check r-fajr-pre
  store = applyStoreMutation(store, {
    type: 'SET_PRAYER_COMPLETED',
    dateKey: TODAY,
    prayerId: 'fajr',
    completed: true,
    nowMs: 2000,
  });
  assert.equal(Boolean(store.dailyLogs[TODAY].optionalWorship.rawatibCompleted['r-fajr-pre']), false);

  store = applyStoreMutation(store, {
    type: 'SET_RAWATIB',
    dateKey: TODAY,
    rawatibId: 'r-dhuhr-pre',
    completed: true,
    nowMs: 2001,
  });
  const rawStats = calculateRawatibStats(store.dailyLogs[TODAY].optionalWorship.rawatibCompleted);
  assert.equal(rawStats.completedRakaat, 4);
  assert.equal(rawStats.totalRakaat, 12);

  // Add custom nafil, log completion on YESTERDAY, edit it, and archive it
  const customNafil: CustomNafilDefinition = {
    id: 'nafil-custom-tahiyyat',
    title: 'ركعتا الوضوء',
    kind: 'custom',
    targetCount: 2,
    unitLabel: 'ركعة',
    archived: false,
    createdAt: 2002,
    updatedAt: 2002,
  };
  store = applyStoreMutation(store, {
    type: 'UPSERT_CUSTOM_NAFIL',
    nafil: customNafil,
    nowMs: 2002,
  });
  store = applyStoreMutation(store, {
    type: 'SET_NAFIL_DAY_RECORD',
    dateKey: YESTERDAY,
    nafilId: customNafil.id,
    completed: true,
    count: 2,
    note: 'بعد الفجر',
    nowMs: 2003,
  });
  store = applyStoreMutation(store, {
    type: 'SET_CUSTOM_NAFIL_ARCHIVED',
    nafilId: customNafil.id,
    archived: true,
    nowMs: 2004,
  });

  const archivedDef = store.worshipCenter!.customNawafil.find((n) => n.id === customNafil.id);
  assert.equal(archivedDef?.archived, true);
  const historicalLog = getNafilDayRecord(store.dailyLogs[YESTERDAY], customNafil.id);
  assert.equal(historicalLog?.completed, true);
  assert.equal(historicalLog?.count, 2);
  assert.equal(historicalLog?.note, 'بعد الفجر');
});

test('Fasting Center separates Ramadan vs Voluntary vs Custom records, supports edit/delete, and rejects empty custom labels', () => {
  let store = createBaseTestStore();

  assert.throws(() =>
    applyStoreMutation(store, {
      type: 'SET_FASTING_RECORD',
      dateKey: TODAY,
      record: { category: 'custom', status: 'completed', customCategoryLabel: '   ' },
      nowMs: 3000,
    })
  );

  store = applyStoreMutation(store, {
    type: 'SET_FASTING_RECORD',
    dateKey: '2026-11-05',
    record: { category: 'ramadan', status: 'completed' },
    nowMs: 3001,
  });
  store = applyStoreMutation(store, {
    type: 'SET_FASTING_RECORD',
    dateKey: '2026-11-09',
    record: { category: 'voluntary', status: 'planned', note: 'الاثنين القادم' },
    nowMs: 3002,
  });
  store = applyStoreMutation(store, {
    type: 'SET_FASTING_RECORD',
    dateKey: '2026-11-12',
    record: { category: 'voluntary', status: 'completed' },
    nowMs: 3003,
  });
  store = applyStoreMutation(store, {
    type: 'SET_FASTING_RECORD',
    dateKey: '2026-11-16',
    record: { category: 'custom', customCategoryLabel: 'قضاء', status: 'completed' },
    nowMs: 3004,
  });

  const summary = summarizeFastingRecords(store, '2026-11');
  assert.equal(summary.ramadanCompleted, 1);
  assert.equal(summary.voluntaryCompleted, 1);
  assert.equal(summary.voluntaryPlanned, 1); // planned never auto-converts to completed
  assert.equal(summary.customCompleted, 1);
  assert.equal(summary.totalCompleted, 3);

  store = applyStoreMutation(store, {
    type: 'DELETE_FASTING_RECORD',
    dateKey: '2026-11-09',
    nowMs: 3005,
  });
  assert.equal(store.dailyLogs['2026-11-09'].fasting, undefined);
});

test('Azkar counters are date-scoped with undo/reset while Favorites persist across dates without resetting daily progress', () => {
  let store = createBaseTestStore();

  store = applyStoreMutation(store, {
    type: 'SET_AZKAR_COUNT',
    dateKey: TODAY,
    zikrId: 'm2',
    delta: 2,
    nowMs: 4000,
  });
  assert.equal(store.dailyLogs[TODAY].azkarProgress['m2'], 2);

  // Undo -1
  store = applyStoreMutation(store, {
    type: 'SET_AZKAR_COUNT',
    dateKey: TODAY,
    zikrId: 'm2',
    delta: -1,
    nowMs: 4001,
  });
  assert.equal(store.dailyLogs[TODAY].azkarProgress['m2'], 1);

  // Favorite stays cross-date and does NOT reset today's count
  store = applyStoreMutation(store, {
    type: 'TOGGLE_AZKAR_FAVORITE',
    dateKey: TODAY,
    zikrId: 'm2',
    nowMs: 4002,
  });
  assert.equal(store.dailyLogs[TODAY].azkarProgress['m2'], 1);
  assert.ok(getPersistentAzkarFavorites(store).includes('m2'));

  // Different date keeps its own independent counter while sharing the favorite
  store = applyStoreMutation(store, {
    type: 'SET_AZKAR_COUNT',
    dateKey: YESTERDAY,
    zikrId: 'm2',
    delta: 3,
    nowMs: 4003,
  });
  assert.equal(store.dailyLogs[TODAY].azkarProgress['m2'], 1);
  assert.equal(store.dailyLogs[YESTERDAY].azkarProgress['m2'], 3);
  assert.ok(getPersistentAzkarFavorites(store).includes('m2'));

  // Reset today's counter only
  store = applyStoreMutation(store, {
    type: 'SET_AZKAR_COUNT',
    dateKey: TODAY,
    zikrId: 'm2',
    count: 0,
    nowMs: 4004,
  });
  assert.equal(store.dailyLogs[TODAY].azkarProgress['m2'], 0);
  assert.equal(store.dailyLogs[YESTERDAY].azkarProgress['m2'], 3);
});

test('Tasbih supports +1, Undo -1, custom target, session-scoped reset, and explicit session saving', () => {
  let store = createBaseTestStore();

  store = applyStoreMutation(store, {
    type: 'SET_TASBIH_TARGET',
    dhikrId: 'subhanallah',
    target: 50,
    nowMs: 5000,
  });
  assert.equal(store.worshipCenter!.tasbihCustomTargets['subhanallah'], 50);

  for (let i = 0; i < 4; i += 1) {
    store = applyStoreMutation(store, {
      type: 'INCREMENT_TASBIH',
      dateKey: TODAY,
      dhikrId: 'subhanallah',
      delta: 1,
      nowMs: 5001 + i,
    });
  }
  store = applyStoreMutation(store, {
    type: 'DECREMENT_TASBIH',
    dateKey: TODAY,
    dhikrId: 'subhanallah',
    delta: 1,
    nowMs: 5010,
  });

  assert.equal(store.worshipCenter!.activeTasbihSessionCounts['subhanallah'], 3);
  assert.equal(store.dailyLogs[TODAY].optionalWorship.tasbihByDhikr['subhanallah'], 3);
  assert.equal(store.globalTasbihTotals['subhanallah'], 3);

  store = applyStoreMutation(store, {
    type: 'LOG_TASBIH_SESSION',
    session: {
      id: 'ts-1',
      dateKey: TODAY,
      dhikrId: 'subhanallah',
      count: 3,
      target: 50,
      completedCycles: 0,
      startedAt: 5001,
      endedAt: 5011,
    },
    resetActiveSession: true,
    nowMs: 5011,
  });

  assert.equal(store.worshipCenter!.tasbihSessions.length, 1);
  assert.equal(store.worshipCenter!.activeTasbihSessionCounts['subhanallah'], 0);
  // Daily & global counts remain intact after saving/resetting session
  assert.equal(store.dailyLogs[TODAY].optionalWorship.tasbihByDhikr['subhanallah'], 3);
  assert.equal(store.globalTasbihTotals['subhanallah'], 3);
});

test('Qiyam reference night resolves sunset-to-Fajr across midnight in configured timezone, supports multi-session & midnight-crossing duration, and does not duplicate Quran records', () => {
  let store = createBaseTestStore();
  const cairoLoc = { mode: 'city', cityId: 'cairo' } as const;

  // 2026-11-30 23:40 Cairo (UTC+2 -> 21:40 UTC)
  const lateEveningMs = parseLocalDateTimeInTimeZoneMs('2026-11-30', '23:40', 'Africa/Cairo')!;
  // 2026-12-01 00:35 Cairo (after midnight, same night!)
  const afterMidnightMs = parseLocalDateTimeInTimeZoneMs('2026-12-01', '00:35', 'Africa/Cairo')!;
  // 2026-12-01 02:00 Cairo (second session same night, before Fajr!)
  const preFajrStartMs = parseLocalDateTimeInTimeZoneMs('2026-12-01', '02:00', 'Africa/Cairo')!;
  const preFajrEndMs = parseLocalDateTimeInTimeZoneMs('2026-12-01', '02:30', 'Africa/Cairo')!;

  const resEvening = resolveReferenceNightKey({
    timestampMs: lateEveningMs,
    location: cairoLoc,
    calcMethod: 'egypt',
    asrMethod: 'shafi',
  });
  const resPreFajr = resolveReferenceNightKey({
    timestampMs: preFajrStartMs,
    location: cairoLoc,
    calcMethod: 'egypt',
    asrMethod: 'shafi',
  });

  assert.equal(resEvening.referenceNightKey, '2026-11-30');
  assert.equal(resPreFajr.referenceNightKey, '2026-11-30');
  assert.equal(resPreFajr.phaseOfNight, 'after_midnight_pre_fajr');

  const s1: QiyamSessionRecord = {
    id: 'q-1',
    referenceNightKey: resEvening.referenceNightKey,
    type: 'qiyam',
    startedAtMs: lateEveningMs,
    endedAtMs: afterMidnightMs,
    durationMinutes: 55,
    rakaat: 4,
    linkedQuranRef: { surahNumber: 18, startAyah: 1, endAyah: 10 },
    createdAt: 6000,
    updatedAt: 6000,
  };
  const s2: QiyamSessionRecord = {
    id: 'q-2',
    referenceNightKey: resPreFajr.referenceNightKey,
    type: 'tahajjud',
    startedAtMs: preFajrStartMs,
    endedAtMs: preFajrEndMs,
    durationMinutes: 30,
    rakaat: 2,
    createdAt: 6001,
    updatedAt: 6001,
  };

  store = applyStoreMutation(store, { type: 'UPSERT_QIYAM_SESSION', session: s1, nowMs: 6000 });
  store = applyStoreMutation(store, { type: 'UPSERT_QIYAM_SESSION', session: s2, nowMs: 6001 });

  const sessions = getQiyamSessionsForNight(store.worshipCenter!.qiyamSessions, '2026-11-30');
  assert.equal(sessions.length, 2);
  assert.equal(sessions[0].durationMinutes, 55);
  assert.equal(sessions[1].durationMinutes, 30);
  // Linked Quran reference on Qiyam does NOT duplicate Quran plans or sessions
  assert.equal(store.worshipCenter!.quranLearningSessions.length, 0);
  assert.equal(store.worshipCenter!.quranMemorizationPlans.length, 0);
});

test('Quran Memorization & Revision plans validate Surah/Ayah bounds, merge memorized ranges accurately, and never auto-complete on audio state', () => {
  let store = createBaseTestStore();

  // Reject reversed or out-of-bounds ranges
  assert.equal(validateAyahRange(1, 5, 2).valid, false);
  assert.equal(validateAyahRange(1, 1, 8).valid, false); // Al-Fatihah has 7 ayahs
  assert.equal(validateAyahRange(115, 1, 1).valid, false);

  const memPlan: QuranMemorizationPlan = {
    id: 'mem-mulk',
    surahNumber: 67,
    startAyah: 1,
    endAyah: 30,
    dailyAyahTarget: 5,
    preferredDays: [1, 4],
    memorizedRanges: [],
    archived: false,
    createdAt: 7000,
    updatedAt: 7000,
  };
  store = applyStoreMutation(store, {
    type: 'UPSERT_QURAN_MEMORIZATION_PLAN',
    plan: memPlan,
    nowMs: 7000,
  });

  // Overlapping ranges 1..5 and 4..10 should uniquely yield 10 ayahs (not 12!)
  store = applyStoreMutation(store, {
    type: 'MARK_QURAN_MEMORIZED_RANGE',
    planId: 'mem-mulk',
    startAyah: 1,
    endAyah: 5,
    nowMs: 7001,
  });
  store = applyStoreMutation(store, {
    type: 'MARK_QURAN_MEMORIZED_RANGE',
    planId: 'mem-mulk',
    startAyah: 4,
    endAyah: 10,
    nowMs: 7002,
  });

  const savedPlan = store.worshipCenter!.quranMemorizationPlans[0];
  const memStats = countUniqueMemorizedAyahsInPlan(savedPlan);
  assert.equal(memStats.memorizedCount, 10);
  assert.equal(memStats.targetCount, 30);
  assert.equal(memStats.percent, 33);

  // Separate revision plan + quality session
  const revPlan: QuranRevisionPlan = {
    id: 'rev-kahf',
    surahNumber: 18,
    startAyah: 1,
    endAyah: 110,
    recurringTargetLabel: 'مراجعة يوم الجمعة',
    frequencyDays: 7,
    archived: false,
    createdAt: 7003,
    updatedAt: 7003,
  };
  store = applyStoreMutation(store, {
    type: 'UPSERT_QURAN_REVISION_PLAN',
    plan: revPlan,
    nowMs: 7003,
  });

  const revSession: QuranLearningSession = {
    id: 'qs-1',
    planId: 'rev-kahf',
    planKind: 'revision',
    dateKey: TODAY,
    surahNumber: 18,
    startAyah: 1,
    endAyah: 50,
    durationMinutes: 20,
    qualityScore: 5,
    createdAt: 7004,
    updatedAt: 7004,
  };
  store = applyStoreMutation(store, {
    type: 'UPSERT_QURAN_LEARNING_SESSION',
    session: revSession,
    nowMs: 7004,
  });
  assert.equal(store.worshipCenter!.quranLearningSessions.length, 1);

  // Updating global quranAudio state never alters memorization or revision plans
  store = applyStoreMutation(store, {
    type: 'UPDATE_QURAN_AUDIO',
    patch: { surahNumber: 67, positionSeconds: 120 },
    nowMs: 7005,
  });
  assert.equal(countUniqueMemorizedAyahsInPlan(store.worshipCenter!.quranMemorizationPlans[0]).memorizedCount, 10);
  assert.equal(store.quranAudio.surahNumber, 67);
  assert.equal(store.quranAudio.positionSeconds, 120);
});

test('Hydrating a pre-Phase-3 DayFlowStoreV2 without worshipCenter preserves legacy dailyLogs, azkarFavorites, and initializes defaults cleanly', () => {
  const prePhase3Store = createBaseTestStore();
  delete (prePhase3Store as Partial<DayFlowStoreV2>).worshipCenter;
  prePhase3Store.dailyLogs[TODAY].azkarFavorites = ['m1', 'e3'];
  prePhase3Store.dailyLogs[TODAY].prayersCompleted.fajr = true;
  prePhase3Store.quranAudio = {
    reciterId: 'mahmoud-husary',
    moshafId: 1,
    surahNumber: 36,
    positionSeconds: 85,
    volume: 0.8,
    playbackMode: 'surah',
    playlistSurahs: [18, 36],
  };

  const validation = validateDayFlowStoreV2(prePhase3Store);
  assert.equal(validation.valid, true);
  const hydrated = validation.hydrated!;
  assert.ok(hydrated);
  assert.equal(hydrated.dailyLogs[TODAY].prayersCompleted.fajr, true);
  assert.deepEqual(hydrated.worshipCenter?.azkarFavorites, ['m1', 'e3']);
  assert.equal(hydrated.worshipCenter?.customNawafil.length, 3);
  assert.equal(hydrated.quranAudio.surahNumber, 36);
  assert.equal(hydrated.quranAudio.positionSeconds, 85);

  const dashboard = buildWorshipDashboardSummary(hydrated, TODAY, TODAY);
  assert.equal(dashboard.obligatory.completedCount, 1);
  assert.equal(dashboard.dailySpiritual.azkarFavoritesCount, 2);
});

test('WorshipCenterView renders all 9 sections cleanly from store state via React SSR without unverified audio hosts or fake metrics', () => {
  let store = createBaseTestStore();
  store = applyStoreMutation(store, {
    type: 'SET_PRAYER_COMPLETED',
    dateKey: TODAY,
    prayerId: 'fajr',
    completed: true,
    nowMs: 8000,
  });
  store = applyStoreMutation(store, {
    type: 'INCREMENT_TASBIH',
    dateKey: TODAY,
    dhikrId: 'subhanallah',
    delta: 7,
    nowMs: 8001,
  });
  store = applyStoreMutation(store, {
    type: 'TOGGLE_FAVORITE_ASMA',
    asmaId: 1,
    favorite: true,
    nowMs: 8002,
  });

  const now = new Date('2026-11-30T10:00:00.000Z');
  const locationClock = getWallClockNow('Africa/Cairo', now);
  const offset = getTimeZoneUtcOffsetHours('Africa/Cairo', now);
  const prayers = calculateLocationPrayerTimes({
    latitude: 30.0444,
    longitude: 31.2357,
    timeZone: 'Africa/Cairo',
    year: locationClock.year,
    month: locationClock.month,
    day: locationClock.day,
    utcOffsetHours: offset,
    methodId: 'egypt',
    asrMethod: 'shafi',
  });
  const nextPrayer = getNextPrayerInfo(prayers, locationClock.totalSeconds);
  const fastingInfo = getFastingReminderInfo(now);

  const sections: WorshipSectionId[] = [
    'dashboard',
    'prayers',
    'nawafil',
    'fasting',
    'azkar',
    'tasbih',
    'qiyam',
    'quran',
    'spiritual',
  ];

  for (const section of sections) {
    const html = renderToStaticMarkup(
      React.createElement(WorshipCenterView, {
        storeState: store,
        locationClock,
        todayPrayers: prayers,
        nextPrayer,
        fastingInfo,
        activeSection: section,
        onChangeSection: () => {},
        onDispatchMutation: () => {},
        globalQuranStatus: 'idle',
        globalQuranSurahNumber: 18,
        onOpenGlobalQuran: () => {},
        onPlaySurahInGlobalPlayer: () => {},
        playingMedia: null,
        trackTiming: { currentTime: 0, duration: 0, isBuffering: false },
        spiritualAudioError: section === 'spiritual' ? 'تعذر التحميل من المصدر' : null,
        onClearSpiritualAudioError: () => {},
        onSeekTrack: () => {},
        onToggleIbtihal: () => {},
        onToggleAsmaVoice: () => {},
      })
    );
    assert.ok(html.includes('worship-center-root'));
    assert.ok(!html.includes('cdn1.esm3.com'));
    assert.ok(!html.includes('هشام عباس'));
    if (section === 'dashboard') {
      assert.ok(html.includes('1 / 5'));
    }
    if (section === 'tasbih') {
      assert.ok(html.includes('data-testid="tasbih-orb-button"'));
      assert.ok(html.includes('>7<'));
    }
    if (section === 'spiritual') {
      assert.ok(html.includes('spiritual-audio-error'));
      assert.ok(html.includes('archive.org'));
      assert.ok(html.includes('المفضلة (1)'));
    }
  }
});
