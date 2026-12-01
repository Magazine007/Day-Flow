import assert from 'node:assert/strict';
import test from 'node:test';
import {
  COMPANION_STORAGE_KEYS,
  createDefaultCompanionMemory,
  createDefaultCompanionProfile,
  loadCompanionMemory,
  loadCompanionProfile,
  minutesToTime24,
  parseTime24ToMinutes,
  sanitizeCompanionMemory,
  sanitizeCompanionProfile,
  saveCompanionMemory,
  saveCompanionProfile,
} from './companionProfile';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

test('parseTime24ToMinutes and minutesToTime24 roundtrip cleanly', () => {
  assert.equal(parseTime24ToMinutes('05:30'), 330);
  assert.equal(parseTime24ToMinutes('25:99'), null);
  assert.equal(minutesToTime24(330), '05:30');
  assert.equal(minutesToTime24(1500), '23:59');
});

test('sanitizeCompanionProfile safely recovers from malformed payloads', () => {
  const sanitized = sanitizeCompanionProfile({
    wakeTime: '99:99',
    sleepTime: '02:00',
    maxDeepTasksPerDay: 500,
    restMinutesPerBlock: -20,
    workWindows: [{ startTime: '18:00', endTime: '09:00', label: 'bad' }],
    worshipGoals: { dailyQuranPages: -3, dailyRawatibTarget: 99 },
    reminderPrefs: { enabled: false, quietStart: 'invalid' },
  });

  const defaults = createDefaultCompanionProfile();
  assert.equal(sanitized.wakeTime, defaults.wakeTime);
  assert.equal(sanitized.sleepTime, defaults.sleepTime);
  assert.equal(sanitized.maxDeepTasksPerDay, 10);
  assert.equal(sanitized.restMinutesPerBlock, 5);
  assert.equal(sanitized.workWindows.length, 1);
  assert.equal(sanitized.worshipGoals.dailyQuranPages, 0);
  assert.equal(sanitized.worshipGoals.dailyRawatibTarget, 5);
  assert.equal(sanitized.reminderPrefs.enabled, false);
  assert.equal(sanitized.reminderPrefs.quietStart, defaults.reminderPrefs.quietStart);
});

test('profile and learned memory persist and reload safely from Storage', () => {
  const store = createMemoryStorage();
  const profile = createDefaultCompanionProfile();
  profile.wakeTime = '05:15';
  profile.dailyGoals = ['إنهاء مراجعة المشروع'];
  saveCompanionProfile(profile, store);

  const loadedProfile = loadCompanionProfile(store);
  assert.equal(loadedProfile.wakeTime, '05:15');
  assert.deepEqual(loadedProfile.dailyGoals, ['إنهاء مراجعة المشروع']);

  // Corrupt JSON falls back cleanly
  store.setItem(COMPANION_STORAGE_KEYS.memory, '{not-valid-json');
  const fallbackMem = loadCompanionMemory(store);
  assert.equal(fallbackMem.acceptedPlansCount, 0);

  const mem = createDefaultCompanionMemory();
  mem.acceptedPlansCount = 3;
  mem.slotScores.evening = 7;
  saveCompanionMemory(mem, store);
  assert.equal(loadCompanionMemory(store).slotScores.evening, 7);

  const clampedMem = sanitizeCompanionMemory({ slotScores: { morning: 999 }, deferCount: -5 });
  assert.equal(clampedMem.slotScores.morning, 50);
  assert.equal(clampedMem.deferCount, 0);
});
