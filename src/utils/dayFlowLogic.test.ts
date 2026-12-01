import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDaysToDateKey,
  calculateFutureImpact,
  createInitialTasks,
  DailyTask,
  filterTasks,
  INITIAL_COMPLETED_PRAYERS,
  migrateStoredTasks,
  partitionTasksByDate,
  validateTaskInput,
} from './dayFlowLogic';
import { PrayerId } from './prayerTimes';

const emptyPrayers: Record<PrayerId, boolean> = {
  fajr: false,
  dhuhr: false,
  asr: false,
  maghrib: false,
  isha: false,
};

const sampleTasks: DailyTask[] = [
  {
    id: '1',
    title: 'ورد القرآن',
    category: 'prayer',
    targetTime: '06:00',
    priority: 'high',
    notes: '',
    completed: false,
    createdAt: 1,
  },
  {
    id: '2',
    title: 'مراجعة العمل',
    category: 'general',
    targetTime: '10:00',
    priority: 'medium',
    notes: '',
    completed: true,
    createdAt: 2,
  },
];

test('validateTaskInput rejects blank titles and trims valid input', () => {
  const blank = validateTaskInput('   ');
  assert.equal(blank.valid, false);
  assert.ok(blank.error);

  const valid = validateTaskInput('  مذاكرة الدرس  ');
  assert.equal(valid.valid, true);
  assert.equal(valid.trimmed, 'مذاكرة الدرس');
});

test('calculateFutureImpact computes 0%, partial, and 100% accurately', () => {
  const zeroTasks = sampleTasks.map((t) => ({ ...t, completed: false }));
  const zeroStats = calculateFutureImpact(emptyPrayers, zeroTasks);
  assert.equal(zeroStats.percentage, 0);

  // Completing 1 prayer (12%) + 1 of 2 tasks (20%) = 32%
  const partialStats = calculateFutureImpact({ ...emptyPrayers, fajr: true }, sampleTasks);
  assert.equal(partialStats.percentage, 32);
  assert.equal(partialStats.completedPrayersCount, 1);
  assert.equal(partialStats.completedTasksCount, 1);

  // Completing all prayers and all tasks = 100%
  const allPrayers: Record<PrayerId, boolean> = {
    fajr: true,
    dhuhr: true,
    asr: true,
    maghrib: true,
    isha: true,
  };
  const allTasks = sampleTasks.map((t) => ({ ...t, completed: true }));
  const fullStats = calculateFutureImpact(allPrayers, allTasks);
  assert.equal(fullStats.percentage, 100);
});

test('filterTasks returns all or category-filtered tasks', () => {
  assert.equal(filterTasks(sampleTasks, 'all').length, 2);
  assert.equal(filterTasks(sampleTasks, 'prayer').length, 1);
  assert.equal(filterTasks(sampleTasks, 'goal').length, 0);
});

test('first-run defaults never pre-mark prayers or tasks as completed', () => {
  for (const val of Object.values(INITIAL_COMPLETED_PRAYERS)) {
    assert.equal(val, false);
  }
  const initTasks = createInitialTasks('2026-11-29');
  assert.ok(initTasks.length > 0);
  for (const task of initTasks) {
    assert.equal(task.completed, false);
    assert.equal(task.dueDate, '2026-11-29');
  }
});

test('migrateStoredTasks preserves legacy tasks and partitionTasksByDate separates yesterday, today, and tomorrow', () => {
  const legacyRaw = [
    {
      id: 'legacy-1',
      title: 'مهمة من أمس',
      category: 'general',
      targetTime: '08:00',
      priority: 'high',
      notes: '',
      completed: false,
      createdAt: 100,
      dueDate: '2026-11-28',
    },
    {
      id: 'legacy-2',
      title: 'مهمة قديمة بدون تاريخ',
      category: 'goal',
      targetTime: '',
      priority: 'medium',
      notes: '',
      completed: false,
      createdAt: 200,
    },
    {
      id: 'future-1',
      title: 'مهمة للغد',
      category: 'general',
      targetTime: '10:00',
      priority: 'normal',
      notes: '',
      completed: false,
      createdAt: 300,
      dueDate: addDaysToDateKey('2026-11-29', 1),
    },
  ];

  const migrated = migrateStoredTasks(legacyRaw, '2026-11-29');
  assert.equal(migrated.length, 3);
  assert.equal(migrated[1].dueDate, '2026-11-29');

  const partitioned = partitionTasksByDate(migrated, '2026-11-29');
  assert.equal(partitioned.previousOverdueTasks.length, 1);
  assert.equal(partitioned.previousOverdueTasks[0].id, 'legacy-1');
  assert.equal(partitioned.todayTasks.length, 1);
  assert.equal(partitioned.todayTasks[0].id, 'legacy-2');
  assert.equal(partitioned.tomorrowTasks.length, 1);
  assert.equal(partitioned.tomorrowTasks[0].id, 'future-1');
});
