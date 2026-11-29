import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSmartPeriodBundle, getSmartTimePeriod } from './smartRecommendations';

test('getSmartTimePeriod maps Egypt hours accurately to morning, afternoon, and evening', () => {
  assert.equal(getSmartTimePeriod(4), 'morning');
  assert.equal(getSmartTimePeriod(9), 'morning');
  assert.equal(getSmartTimePeriod(12), 'afternoon');
  assert.equal(getSmartTimePeriod(16), 'afternoon');
  assert.equal(getSmartTimePeriod(17), 'evening');
  assert.equal(getSmartTimePeriod(23), 'evening');
  assert.equal(getSmartTimePeriod(1), 'evening');
});

test('buildSmartPeriodBundle supplies distinct contextual recommendations, azkar, duas, and facts', () => {
  const morning = buildSmartPeriodBundle(7);
  assert.equal(morning.period, 'morning');
  assert.ok(morning.summaryHintAr.includes('أذكار الصباح'));
  assert.ok(morning.zikrList.length >= 2);
  assert.ok(morning.duaList.length >= 2);
  assert.ok(morning.factList.length >= 2);

  const afternoon = buildSmartPeriodBundle(14);
  assert.equal(afternoon.period, 'afternoon');
  assert.ok(afternoon.recommendation.bodyAr.includes('نية'));

  const evening = buildSmartPeriodBundle(21, {
    completedPrayersCount: 4,
    totalPrayersCount: 5,
    completedTasksCount: 2,
    totalTasksCount: 3,
    percentage: 75,
    energyPoints: 180,
    maxEnergyPoints: 240,
    levelLabelAr: 'همّة متوازنة',
    reflectionAr: 'يوم مبارك',
  });
  assert.equal(evening.period, 'evening');
  assert.ok(evening.recommendation.bodyAr.includes('75%'));
  assert.ok(evening.duaList[0].titleAr.includes('النوم'));
});
