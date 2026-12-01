import assert from 'node:assert/strict';
import test from 'node:test';
import {
  analyzeFollowUpState,
  applyApprovedPlanToTasks,
  generateDailyPlan,
  movePlanBlockToTime,
  recordBlockTimeAdjustment,
  recordPlanAcceptance,
} from './companionPlanner';
import {
  createDefaultCompanionMemory,
  createDefaultCompanionProfile,
  parseTime24ToMinutes,
} from './companionProfile';
import { DailyTask } from './dayFlowLogic';
import { calculateEgyptPrayerTimes, PrayerId } from './prayerTimes';

const samplePrayers = calculateEgyptPrayerTimes('cairo', 2026, 11, 29, 2);

const emptyPrayersDone: Record<PrayerId, boolean> = {
  fajr: true,
  dhuhr: false,
  asr: false,
  maghrib: false,
  isha: false,
};

test('generateDailyPlan avoids work/prayer overlaps and enforces capacity without overloading', () => {
  const profile = createDefaultCompanionProfile();
  profile.maxDeepTasksPerDay = 2;
  profile.recurringCommitments = [];

  const tasks: DailyTask[] = [
    {
      id: 't1',
      title: 'إنهاء التقرير الرئيسي',
      category: 'general',
      targetTime: '',
      priority: 'high',
      notes: '',
      completed: false,
      createdAt: 1,
    },
    {
      id: 't2',
      title: 'مراجعة الدرس اليومي',
      category: 'goal',
      targetTime: '',
      priority: 'medium',
      notes: '',
      completed: false,
      createdAt: 2,
    },
    {
      id: 't3',
      title: 'قراءة فصل إضافي',
      category: 'general',
      targetTime: '',
      priority: 'normal',
      notes: '',
      completed: false,
      createdAt: 3,
    },
  ];

  const plan = generateDailyPlan({
    dateKey: '2026-11-29',
    currentTotalSeconds: 6 * 3600,
    tasks,
    prayers: samplePrayers,
    completedPrayers: emptyPrayersDone,
    completedRawatib: {},
    profile,
    memory: createDefaultCompanionMemory(),
    circumstance: 'normal',
  });

  const taskBlocks = plan.blocks.filter((b) => b.kind === 'task' || b.kind === 'worship');
  assert.equal(taskBlocks.length, 2);
  assert.equal(plan.deferredRecommendations.length, 1);
  assert.equal(plan.deferredRecommendations[0].taskId, 't3');

  // Ensure rest buffers exist and no scheduled task overlaps active work window (09:00-15:00)
  const restBlocks = plan.blocks.filter((b) => b.kind === 'rest');
  assert.ok(restBlocks.length >= 1);
  for (const tb of taskBlocks) {
    assert.ok(tb.endMinutes <= 9 * 60 || tb.startMinutes >= 15 * 60);
  }
});

test('low_energy circumstance tightens capacity and increases rest intervals', () => {
  const profile = createDefaultCompanionProfile();
  profile.maxDeepTasksPerDay = 4;
  profile.restMinutesPerBlock = 15;
  profile.recurringCommitments = [];

  const tasks: DailyTask[] = [
    { id: '1', title: 'مهمة ١', category: 'general', targetTime: '', priority: 'high', notes: '', completed: false, createdAt: 1 },
    { id: '2', title: 'مهمة ٢', category: 'general', targetTime: '', priority: 'medium', notes: '', completed: false, createdAt: 2 },
    { id: '3', title: 'مهمة ٣', category: 'general', targetTime: '', priority: 'normal', notes: '', completed: false, createdAt: 3 },
  ];

  const plan = generateDailyPlan({
    dateKey: '2026-11-29',
    currentTotalSeconds: 7 * 3600,
    tasks,
    prayers: samplePrayers,
    completedPrayers: emptyPrayersDone,
    completedRawatib: {},
    profile,
    memory: createDefaultCompanionMemory(),
    circumstance: 'low_energy',
  });

  assert.equal(plan.capacityLimit, 2);
  const restBlock = plan.blocks.find((b) => b.kind === 'rest');
  assert.ok(restBlock && restBlock.durationMinutes === 25);
});

test('companion never mutates tasks automatically; applies proposals only on explicit approval', () => {
  const profile = createDefaultCompanionProfile();
  const initialTasks: DailyTask[] = [
    {
      id: 'u1',
      title: 'مراجعة أسبوعية',
      category: 'goal',
      targetTime: '',
      priority: 'high',
      notes: '',
      completed: false,
      createdAt: 1,
    },
  ];

  const plan = generateDailyPlan({
    dateKey: '2026-11-29',
    currentTotalSeconds: 6 * 3600,
    tasks: initialTasks,
    prayers: samplePrayers,
    completedPrayers: emptyPrayersDone,
    completedRawatib: {},
    profile,
    memory: createDefaultCompanionMemory(),
  });

  // Initial array unchanged
  assert.equal(initialTasks[0].targetTime, '');
  assert.ok(plan.pendingProposals.some((p) => p.action === 'create_task'));

  const updated = applyApprovedPlanToTasks(initialTasks, plan, {
    applyProposedNewTasks: true,
    applyTimeSuggestions: true,
  });

  assert.ok(updated.length > initialTasks.length);
  const existingUpdated = updated.find((t) => t.id === 'u1');
  assert.ok(existingUpdated && existingUpdated.targetTime !== '');
});

test('analyzeFollowUpState detects overdue tasks, conflicts, and respects snooze & quiet hours', () => {
  const profile = createDefaultCompanionProfile();
  profile.recurringCommitments = [];

  const tasks: DailyTask[] = [
    {
      id: 'ov1',
      title: 'مهمة صباحية متأخرة',
      category: 'general',
      targetTime: '07:00',
      priority: 'high',
      notes: '',
      completed: false,
      createdAt: 1,
    },
    {
      id: 'cf1',
      title: 'مكالمة أثناء العمل',
      category: 'general',
      targetTime: '14:00',
      priority: 'medium',
      notes: '',
      completed: false,
      createdAt: 2,
    },
  ];

  const plan = generateDailyPlan({
    dateKey: '2026-11-29',
    currentTotalSeconds: 13 * 3600,
    tasks,
    prayers: samplePrayers,
    completedPrayers: emptyPrayersDone,
    completedRawatib: {},
    profile,
    memory: createDefaultCompanionMemory(),
  });

  const activeAnalysis = analyzeFollowUpState({
    dateKey: '2026-11-29',
    currentTotalSeconds: 13 * 3600,
    nowMs: 1_000_000,
    tasks,
    prayers: samplePrayers,
    completedPrayers: emptyPrayersDone,
    completedRawatib: {},
    plan,
    profile,
    dismissedIds: [],
  });

  assert.equal(activeAnalysis.overdueTasks.length, 1);
  assert.ok(activeAnalysis.conflicts.length >= 1);
  assert.equal(activeAnalysis.activePrompt?.kind, 'overdue_task');

  // Snoozing suppresses active prompt cleanly
  profile.reminderPrefs.snoozedUntilMs = 2_000_000;
  const snoozedAnalysis = analyzeFollowUpState({
    dateKey: '2026-11-29',
    currentTotalSeconds: 13 * 3600,
    nowMs: 1_500_000,
    tasks,
    prayers: samplePrayers,
    completedPrayers: emptyPrayersDone,
    completedRawatib: {},
    plan,
    profile,
    dismissedIds: [],
  });

  assert.equal(snoozedAnalysis.activePrompt, null);
});

test('moving plan blocks and recording edits adapts learned slot preference', () => {
  const profile = createDefaultCompanionProfile();
  profile.recurringCommitments = [];
  const tasks: DailyTask[] = [
    {
      id: 'm1',
      title: 'تعلم لغة جديدة',
      category: 'goal',
      targetTime: '06:00',
      priority: 'medium',
      notes: '',
      completed: false,
      createdAt: 1,
    },
  ];

  const plan = generateDailyPlan({
    dateKey: '2026-11-29',
    currentTotalSeconds: 5 * 3600,
    tasks,
    prayers: samplePrayers,
    completedPrayers: emptyPrayersDone,
    completedRawatib: {},
    profile,
    memory: createDefaultCompanionMemory(),
  });

  const movedPlan = movePlanBlockToTime(plan, 'plan-task-m1', '19:30');
  const movedBlock = movedPlan.blocks.find((b) => b.id === 'plan-task-m1');
  assert.equal(movedBlock?.startTime, '19:30');

  let mem = createDefaultCompanionMemory();
  mem = recordBlockTimeAdjustment(mem, '19:30');
  mem = recordPlanAcceptance(mem, 'busy');
  assert.equal(mem.slotScores.evening, 2);
  assert.equal(mem.editedSlotsCount, 1);
  assert.equal(mem.acceptedPlansCount, 1);
  assert.equal(mem.lastCircumstance, 'busy');
});

test('tasks deferred to tomorrow are excluded from today plan and rest buffers never overlap manual tasks', () => {
  const profile = createDefaultCompanionProfile();
  profile.recurringCommitments = [];
  profile.restMinutesPerBlock = 20;

  const tasks: DailyTask[] = [
    {
      id: 't-now',
      title: 'مهمة الساعة 16:00',
      category: 'general',
      targetTime: '16:00',
      durationMinutes: 30,
      priority: 'high',
      notes: '',
      completed: false,
      createdAt: 1,
      dueDate: '2026-11-29',
    },
    {
      id: 't-next',
      title: 'مهمة يدوية 16:35',
      category: 'general',
      targetTime: '16:35',
      durationMinutes: 30,
      priority: 'medium',
      notes: '',
      completed: false,
      createdAt: 2,
      dueDate: '2026-11-29',
    },
    {
      id: 't-tmrw',
      title: 'مهمة منقولة للغد',
      category: 'goal',
      targetTime: '18:00',
      priority: 'high',
      notes: '',
      completed: false,
      createdAt: 3,
      dueDate: '2026-11-30',
    },
  ];

  const plan = generateDailyPlan({
    dateKey: '2026-11-29',
    currentTotalSeconds: 8 * 3600,
    tasks,
    prayers: samplePrayers,
    completedPrayers: emptyPrayersDone,
    completedRawatib: {},
    profile,
    memory: createDefaultCompanionMemory(),
  });

  // Tomorrow task is completely absent from today's plan blocks
  assert.equal(plan.blocks.some((b) => b.sourceTaskId === 't-tmrw'), false);

  // Rest buffer (16:30-16:50) would have collided with manual task at 16:35 — must not overlap!
  const restBlocks = plan.blocks.filter((b) => b.kind === 'rest');
  const taskBlocks = plan.blocks.filter((b) => b.kind === 'task' || b.kind === 'worship');
  for (const r of restBlocks) {
    for (const tb of taskBlocks) {
      const overlap = Math.min(r.endMinutes, tb.endMinutes) - Math.max(r.startMinutes, tb.startMinutes);
      assert.equal(overlap <= 0, true, `Rest ${r.id} overlapped task ${tb.id}`);
    }
  }
});

test('pending proposals never overlap each other or fixed windows, and rejected proposals stay excluded', () => {
  const profile = createDefaultCompanionProfile();
  profile.worshipGoals.quranHifzEnabled = true;
  profile.worshipGoals.quranHifzTime = '06:15'; // Intentionally same preferred time as rec-quran
  profile.worshipGoals.quranHifzDurationMinutes = 20;
  profile.worshipGoals.quranReviewTime = '06:15';
  profile.worshipGoals.quranReviewDurationMinutes = 15;

  const plan = generateDailyPlan({
    dateKey: '2026-11-29',
    currentTotalSeconds: 5 * 3600,
    tasks: [],
    prayers: samplePrayers,
    completedPrayers: emptyPrayersDone,
    completedRawatib: {},
    fastingInfo: {
      hijriDateFormatted: '14 جمادى الآخرة 1448 هـ',
      hijriDay: 14,
      isMondayOrThursday: true,
      isWhiteDay: true,
      todayStatusLabel: 'يوم أبيض',
      upcomingTip: 'غداً',
    },
    profile,
    memory: createDefaultCompanionMemory(),
    proposalDecisions: {
      'prop-quran-review': { decision: 'rejected' },
    },
  });

  assert.ok(plan.rejectedProposalIds.includes('prop-quran-review'));
  assert.equal(
    plan.pendingProposals.some((p) => p.id === 'prop-quran-review'),
    false
  );

  // Check ZERO pairwise overlaps across all pending proposals
  const intervals = plan.pendingProposals.map((p) => {
    const start = parseTime24ToMinutes(p.suggestedTime)!;
    return { id: p.id, start, end: start + p.durationMinutes };
  });
  for (let i = 0; i < intervals.length; i++) {
    for (let j = i + 1; j < intervals.length; j++) {
      const overlap = Math.min(intervals[i].end, intervals[j].end) - Math.max(intervals[i].start, intervals[j].start);
      assert.ok(
        overlap <= 0,
        `Proposal collision between ${intervals[i].id} and ${intervals[j].id}`
      );
    }
  }

  // Applying plan must NOT create rejected proposal task
  const applied = applyApprovedPlanToTasks([], plan, {
    applyProposedNewTasks: true,
    applyTimeSuggestions: true,
    todayDateKey: '2026-11-29',
  });
  assert.equal(
    applied.some((t) => t.title.includes('مراجعة المحفوظ')),
    false
  );
});

test('manual tasks count toward capacityLimit, set capacityExceeded warning, and yesterday overdue triggers prompt', () => {
  const profile = createDefaultCompanionProfile();
  profile.maxDeepTasksPerDay = 2;
  profile.recurringCommitments = [];

  const tasks: DailyTask[] = [
    {
      id: 'm1',
      title: 'يدوية 1',
      category: 'general',
      targetTime: '06:30',
      priority: 'high',
      notes: '',
      completed: false,
      createdAt: 1,
      dueDate: '2026-11-29',
    },
    {
      id: 'm2',
      title: 'يدوية 2',
      category: 'general',
      targetTime: '07:30',
      priority: 'high',
      notes: '',
      completed: false,
      createdAt: 2,
      dueDate: '2026-11-29',
    },
    {
      id: 'm3',
      title: 'يدوية 3',
      category: 'general',
      targetTime: '17:30',
      priority: 'high',
      notes: '',
      completed: false,
      createdAt: 3,
      dueDate: '2026-11-29',
    },
    {
      id: 'yest-1',
      title: 'متأخرة من أمس',
      category: 'goal',
      targetTime: '',
      priority: 'medium',
      notes: '',
      completed: false,
      createdAt: 4,
      dueDate: '2026-11-28',
    },
  ];

  const plan = generateDailyPlan({
    dateKey: '2026-11-29',
    currentTotalSeconds: 6 * 3600,
    tasks,
    prayers: samplePrayers,
    completedPrayers: emptyPrayersDone,
    completedRawatib: {},
    profile,
    memory: createDefaultCompanionMemory(),
  });

  assert.equal(plan.capacityExceeded, true);
  assert.ok(plan.capacityWarningAr && plan.capacityWarningAr.length > 0);
  // Manual times preserved intact
  assert.equal(plan.blocks.find((b) => b.sourceTaskId === 'm3')?.startTime, '17:30');

  const analysis = analyzeFollowUpState({
    dateKey: '2026-11-29',
    currentTotalSeconds: 6 * 3600,
    nowMs: 1_000_000,
    tasks,
    prayers: samplePrayers,
    completedPrayers: emptyPrayersDone,
    completedRawatib: {},
    plan,
    profile,
    dismissedIds: [],
  });

  assert.equal(analysis.previousOverdueTasks.length, 1);
  assert.equal(analysis.activePrompt?.targetTaskId, 'yest-1');
});
