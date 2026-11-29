import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateFutureImpact,
  DailyTask,
  filterTasks,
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
