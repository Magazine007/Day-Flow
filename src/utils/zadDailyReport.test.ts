import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ZadAlYawmView } from '../components/ZadAlYawmView';
import { ZadDailyReportSection } from '../components/ZadDailyReportSection';
import { applyStoreMutation } from './dayFlowStore';
import { createEmptyStoreV2, DayFlowStoreV2 } from './dayFlowStoreTypes';
import { QURAN_VERSES } from './quranVersesDb';
import { calculateDailyAchievementReport, getAvailableReportDateKeys } from './zadDailyReport';

const TODAY = '2026-12-01';
const YESTERDAY = '2026-11-30';
const EMPTY_PAST_DAY = '2026-11-20';

function makeStoreWithTasks(): DayFlowStoreV2 {
  let store = createEmptyStoreV2(TODAY, { nowMs: 1_700_000_000_000 });
  store = applyStoreMutation(store, {
    type: 'ADD_TASK',
    dateKey: TODAY,
    nowMs: 1_700_000_001_000,
    task: {
      id: 't-high',
      title: 'إنهاء التقرير الرئيسي',
      category: 'general',
      targetTime: '09:00',
      priority: 'high',
      notes: '',
      completed: false,
      createdAt: 1_700_000_001_000,
      dueDate: TODAY,
      origin: 'standalone',
      postponeCount: 0,
    },
  });
  for (let i = 1; i <= 3; i += 1) {
    store = applyStoreMutation(store, {
      type: 'ADD_TASK',
      dateKey: TODAY,
      nowMs: 1_700_000_001_000 + i,
      task: {
        id: `t-norm-${i}`,
        title: `مهمة بسيطة ${i}`,
        category: 'general',
        targetTime: '11:00',
        priority: 'normal',
        notes: '',
        completed: false,
        createdAt: 1_700_000_001_000 + i,
        dueDate: TODAY,
        origin: 'standalone',
        postponeCount: 0,
      },
    });
  }
  return store;
}

test('Priority-based weighting prevents trivial normal tasks from outweighing a high-priority task', () => {
  const base = makeStoreWithTasks();

  // Case A: Complete all 3 normal tasks, leave 1 high task incomplete
  let storeOnlyNormal = base;
  for (let i = 1; i <= 3; i += 1) {
    storeOnlyNormal = applyStoreMutation(storeOnlyNormal, {
      type: 'TOGGLE_TASK_COMPLETED',
      taskId: `t-norm-${i}`,
      dateKey: TODAY,
      completed: true,
      nowMs: 1_700_000_010_000 + i,
    });
  }
  const reportOnlyNormal = calculateDailyAchievementReport(storeOnlyNormal, TODAY, TODAY);
  const tasksCatNormal = reportOnlyNormal.scoredCategories.find((c) => c.id === 'tasks')!;

  // Case B: Complete only the 1 high task, leave 3 normal tasks incomplete
  const storeOnlyHigh = applyStoreMutation(base, {
    type: 'TOGGLE_TASK_COMPLETED',
    taskId: 't-high',
    dateKey: TODAY,
    completed: true,
    nowMs: 1_700_000_020_000,
  });
  const reportOnlyHigh = calculateDailyAchievementReport(storeOnlyHigh, TODAY, TODAY);
  const tasksCatHigh = reportOnlyHigh.scoredCategories.find((c) => c.id === 'tasks')!;

  assert.equal(tasksCatNormal.percent, 43); // 3 / (4 + 3) = 42.85% -> 43%
  assert.equal(tasksCatHigh.percent, 57); // 4 / (4 + 3) = 57.14% -> 57%
  assert.ok(tasksCatHigh.earnedPoints > tasksCatNormal.earnedPoints);
});

test('Full 100/100 score requires only core applicable categories and omits optional worship without penalty', () => {
  let store = createEmptyStoreV2(TODAY, { nowMs: 1_700_000_000_000 });
  store = applyStoreMutation(store, {
    type: 'ADD_TASK',
    dateKey: TODAY,
    nowMs: 1_700_000_001_000,
    task: {
      id: 't1',
      title: 'مهمة أساسية',
      category: 'general',
      targetTime: '10:00',
      priority: 'high',
      notes: '',
      completed: true,
      createdAt: 1_700_000_001_000,
      dueDate: TODAY,
      origin: 'standalone',
      postponeCount: 0,
    },
  });

  // All 5 obligatory prayers
  for (const p of ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const) {
    store = applyStoreMutation(store, {
      type: 'SET_PRAYER_COMPLETED',
      dateKey: TODAY,
      prayerId: p,
      completed: true,
      nowMs: 1_700_000_005_000,
    });
  }

  // Azkar morning & evening + Quran recitation + Memorization & revision
  store = applyStoreMutation(store, {
    type: 'UPDATE_WORSHIP_PROGRESS',
    dateKey: TODAY,
    patch: {
      morningAzkarDone: true,
      eveningAzkarDone: true,
      quranWirdDone: true,
      quranPagesRead: 2,
      quranHifzDone: true,
      quranReviewDone: true,
    },
    nowMs: 1_700_000_006_000,
  });

  // Zero optional worship recorded (no rawatib, no fasting, no qiyam, no tasbih)
  const report = calculateDailyAchievementReport(store, TODAY, TODAY);
  assert.equal(report.score, 100);
  assert.equal(report.grade.id, 'excellent');
  assert.equal(report.grade.labelAr, 'ممتاز');
  assert.equal(report.optionalSummary.totalPositiveActions, 0);
});

test('Categories with no planned activity or disabled targets are excluded and normalized cleanly without penalty', () => {
  let store = createEmptyStoreV2(TODAY, { nowMs: 1_700_000_000_000 });
  // Disable hifz goal, set dailyQuranPages to 0, disable morningEveningAzkar, add 0 tasks
  store = applyStoreMutation(store, {
    type: 'UPDATE_PROFILE',
    patch: {
      worshipGoals: {
        dailyQuranPages: 0,
        morningEveningAzkar: false,
        quranHifzEnabled: false,
      },
    },
    nowMs: 1_700_000_001_000,
  });

  // Complete 4 of 5 obligatory prayers -> 80% -> جيد جدًا
  for (const p of ['fajr', 'dhuhr', 'asr', 'maghrib'] as const) {
    store = applyStoreMutation(store, {
      type: 'SET_PRAYER_COMPLETED',
      dateKey: TODAY,
      prayerId: p,
      completed: true,
      nowMs: 1_700_000_002_000,
    });
  }

  const report = calculateDailyAchievementReport(store, TODAY, TODAY);
  assert.equal(report.rawApplicableMaxPoints, 30);
  assert.equal(report.scoredCategories.length, 1);
  assert.equal(report.excludedCategories.length, 4);
  assert.equal(report.score, 80);
  assert.equal(report.grade.id, 'very_good');
  assert.equal(report.grade.labelAr, 'جيد جدًا');
});

test('GlobalQuranPlayer audio playback NEVER grants Quran recitation or memorization credit', () => {
  const store: DayFlowStoreV2 = {
    ...createEmptyStoreV2(TODAY, { nowMs: 1_700_000_000_000 }),
    quranAudio: {
      reciterId: 'alhusary',
      surahNumber: 2,
      positionSeconds: 2400,
      volume: 1,
      playbackMode: 'surah',
      playlistSurahs: [2, 3],
    },
  };

  const report = calculateDailyAchievementReport(store, TODAY, TODAY);
  assert.equal(report.quranRecitation.pagesRead, 0);
  assert.equal(report.quranRecitation.percent, 0);
  assert.equal(report.quranRecitation.status, 'not_recorded');
  assert.equal(report.quranMemorization.totalAyahsRecorded, 0);
  assert.equal(report.quranMemorization.status, 'not_recorded');
});

test('Status distinction clearly separates completed, partial, not_completed, and not_recorded', () => {
  let store = makeStoreWithTasks();

  // Unrecorded completely empty historical day
  const emptyHistoryReport = calculateDailyAchievementReport(store, EMPTY_PAST_DAY, TODAY);
  assert.equal(emptyHistoryReport.hasAnyRecordedActivity, false);
  assert.equal(emptyHistoryReport.hasScore, false);
  assert.equal(emptyHistoryReport.grade.id, 'unrecorded');
  assert.ok(emptyHistoryReport.prayers.every((p) => p.status === 'not_recorded'));

  // On TODAY: mark 1 task completed, 1 task inProgress (partial), leave others not_completed
  store = applyStoreMutation(store, {
    type: 'TOGGLE_TASK_COMPLETED',
    taskId: 't-high',
    dateKey: TODAY,
    completed: true,
    nowMs: 1_700_000_010_000,
  });
  store = applyStoreMutation(store, {
    type: 'TOGGLE_TASK_IN_PROGRESS',
    taskId: 't-norm-1',
    inProgress: true,
    nowMs: 1_700_000_011_000,
  });

  // Confirm Fajr, explicitly unconfirm Dhuhr, leave Asr untouched
  store = applyStoreMutation(store, {
    type: 'SET_PRAYER_COMPLETED',
    dateKey: TODAY,
    prayerId: 'fajr',
    completed: true,
    nowMs: 1_700_000_012_000,
  });
  store = applyStoreMutation(store, {
    type: 'SET_PRAYER_COMPLETED',
    dateKey: TODAY,
    prayerId: 'dhuhr',
    completed: false,
    nowMs: 1_700_000_013_000,
  });

  // Partial recitation (1 of 2 pages)
  store = applyStoreMutation(store, {
    type: 'UPDATE_WORSHIP_PROGRESS',
    dateKey: TODAY,
    patch: { quranPagesRead: 1, quranWirdDone: false },
    nowMs: 1_700_000_014_000,
  });

  const report = calculateDailyAchievementReport(store, TODAY, TODAY);
  assert.equal(report.tasks.find((t) => t.id === 't-high')?.status, 'completed');
  assert.equal(report.tasks.find((t) => t.id === 't-norm-1')?.status, 'partial');
  assert.equal(report.tasks.find((t) => t.id === 't-norm-2')?.status, 'not_completed');

  assert.equal(report.prayers.find((p) => p.id === 'fajr')?.status, 'completed');
  assert.equal(report.prayers.find((p) => p.id === 'dhuhr')?.status, 'not_completed');
  assert.equal(report.prayers.find((p) => p.id === 'asr')?.status, 'not_recorded');

  assert.equal(report.quranRecitation.status, 'partial');
});

test('Historical date selection, optional worship records, Quran sessions, Qiyam, Tasbih, and immediate score recalculation', () => {
  let store = createEmptyStoreV2(TODAY, { nowMs: 1_700_000_000_000 });

  // Log YESTERDAY activities
  for (const p of ['fajr', 'dhuhr', 'asr'] as const) {
    store = applyStoreMutation(store, {
      type: 'SET_PRAYER_COMPLETED',
      dateKey: YESTERDAY,
      prayerId: p,
      completed: true,
      nowMs: 1_700_000_001_000,
    });
  }
  store = applyStoreMutation(store, {
    type: 'SET_RAWATIB',
    dateKey: YESTERDAY,
    rawatibId: 'r-fajr-pre',
    completed: true,
    nowMs: 1_700_000_002_000,
  });
  store = applyStoreMutation(store, {
    type: 'SET_FASTING_RECORD',
    dateKey: YESTERDAY,
    record: { category: 'voluntary', status: 'completed', note: 'صيام الاثنين' },
    nowMs: 1_700_000_003_000,
  });
  store = applyStoreMutation(store, {
    type: 'INCREMENT_TASBIH',
    dateKey: YESTERDAY,
    dhikrId: 'subhanallah',
    delta: 33,
    nowMs: 1_700_000_004_000,
  });
  store = applyStoreMutation(store, {
    type: 'UPSERT_QIYAM_SESSION',
    session: {
      id: 'qiyam-yest',
      referenceNightKey: YESTERDAY,
      type: 'tahajjud',
      startedAtMs: 1_700_000_005_000,
      endedAtMs: 1_700_000_005_000 + 25 * 60_000,
      durationMinutes: 25,
      rakaat: 4,
      createdAt: 1_700_000_005_000,
      updatedAt: 1_700_000_005_000,
    },
    nowMs: 1_700_000_006_000,
  });
  store = applyStoreMutation(store, {
    type: 'UPSERT_QURAN_LEARNING_SESSION',
    session: {
      id: 'qls-yest',
      planId: 'plan-1',
      planKind: 'memorization',
      dateKey: YESTERDAY,
      surahNumber: 67,
      startAyah: 1,
      endAyah: 10,
      durationMinutes: 20,
      qualityScore: 5,
      createdAt: 1_700_000_007_000,
      updatedAt: 1_700_000_007_000,
    },
    nowMs: 1_700_000_007_000,
  });

  const beforeEdit = calculateDailyAchievementReport(store, YESTERDAY, TODAY);
  assert.equal(beforeEdit.summaryMetrics.completedPrayersCount, 3);
  assert.equal(beforeEdit.optionalSummary.rawatibCompletedRakaat, 2);
  assert.equal(beforeEdit.optionalSummary.fastingCompleted, true);
  assert.equal(beforeEdit.optionalSummary.tasbihTotalCount, 33);
  assert.equal(beforeEdit.qiyam.totalRakaat, 4);
  assert.equal(beforeEdit.quranMemorization.totalAyahsRecorded, 10);
  assert.equal(beforeEdit.quranMemorization.averageQuality, 5);
  assert.ok(getAvailableReportDateKeys(store, TODAY).includes(YESTERDAY));

  // Correct record: confirm remaining 2 prayers for YESTERDAY -> score jumps
  store = applyStoreMutation(store, {
    type: 'SET_PRAYER_COMPLETED',
    dateKey: YESTERDAY,
    prayerId: 'maghrib',
    completed: true,
    nowMs: 1_700_000_008_000,
  });
  store = applyStoreMutation(store, {
    type: 'SET_PRAYER_COMPLETED',
    dateKey: YESTERDAY,
    prayerId: 'isha',
    completed: true,
    nowMs: 1_700_000_009_000,
  });

  const afterEdit = calculateDailyAchievementReport(store, YESTERDAY, TODAY);
  assert.equal(afterEdit.summaryMetrics.completedPrayersCount, 5);
  assert.ok(afterEdit.score > beforeEdit.score);
});

test('ZadDailyReportSection and ZadAlYawmView render cleanly in SSR with all 9 categories', () => {
  const store = makeStoreWithTasks();
  const reportHtml = renderToStaticMarkup(
    React.createElement(ZadDailyReportSection, {
      storeState: store,
      todayDateKey: TODAY,
      onDispatchMutation: () => {},
    })
  );
  assert.ok(reportHtml.includes('حصاد اليوم وتقييم الإنجاز'));
  assert.ok(reportHtml.includes('المهام والعمل'));
  assert.ok(reportHtml.includes('الصلوات المفروضة'));
  assert.ok(reportHtml.includes('الرواتب والنوافل'));
  assert.ok(reportHtml.includes('الصيام'));
  assert.ok(reportHtml.includes('الأذكار والأدعية'));
  assert.ok(reportHtml.includes('التسبيح والسبحة'));
  assert.ok(reportHtml.includes('تلاوة القرآن الكريم'));
  assert.ok(reportHtml.includes('حفظ القرآن ومراجعته'));
  assert.ok(reportHtml.includes('القيام وصلاة الليل'));

  const zadViewHtml = renderToStaticMarkup(
    React.createElement(ZadAlYawmView, {
      dateKey: TODAY,
      selectedReciterId: 'alhusary',
      onChangeReciter: () => {},
      playingAyahId: null,
      onTogglePlayVerse: (_v = QURAN_VERSES[0]) => {},
      storeState: store,
      onDispatchMutation: () => {},
    })
  );
  assert.ok(zadViewHtml.includes('حصاد اليوم وتقييم الإنجاز'));
  assert.ok(zadViewHtml.includes('زاد اليوم'));
});
