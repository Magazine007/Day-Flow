import test from 'node:test';
import assert from 'node:assert/strict';
import { DailyTask } from './dayFlowLogic';
import { calculateEgyptPrayerTimes } from './prayerTimes';
import { QURAN_VERSES } from './quranVersesDb';
import {
  ADHAN_MP3_URL,
  createPinkNoiseSamples,
  detectDueAlerts,
  formatAudioTime,
  playAlertSound,
  playNavSound,
  playPopSound,
  soundEngine,
} from './soundEngine';

test('ADHAN_MP3_URL and unified media track playback are safe in Node environment', () => {
  assert.ok(ADHAN_MP3_URL.startsWith('https://'));
  assert.ok(ADHAN_MP3_URL.endsWith('.mp3'));
  assert.doesNotThrow(() => {
    playPopSound();
    playNavSound();
    playAlertSound();
    const startedAyah = soundEngine.startQuranAyah(QURAN_VERSES[0].audioUrl);
    assert.equal(startedAyah, false);
    const startedTrack = soundEngine.startTrack(
      'https://archive.org/download/Sama3almelouk_yahoo_20160525/%D8%A3%D8%BA%D9%8A%D8%A8.mp3',
      { initialTimeSeconds: 25, volume: 0.6 }
    );
    assert.equal(startedTrack, false);
    soundEngine.setTrackVolume(0.7);
    assert.equal(soundEngine.getTrackVolume(), 0.7);
    assert.equal(soundEngine.pauseTrack(), false);
    assert.equal(soundEngine.resumeTrack(), false);
    assert.equal(soundEngine.isTrackPaused(), true);
    assert.equal(soundEngine.getTrackCurrentTime(), 0);
    soundEngine.seekTrack(12);
    soundEngine.stopTrack();
    soundEngine.stopQuranAyah();
    soundEngine.stopAdhan();
  });
});

test('formatAudioTime formats seconds cleanly into MM:SS', () => {
  assert.equal(formatAudioTime(0), '00:00');
  assert.equal(formatAudioTime(-5), '00:00');
  assert.equal(formatAudioTime(Number.NaN), '00:00');
  assert.equal(formatAudioTime(65), '01:05');
  assert.equal(formatAudioTime(245.9), '04:05');
});

test('createPinkNoiseSamples generates bounded finite samples of requested length', () => {
  const samples = createPinkNoiseSamples(1024);
  assert.equal(samples.length, 1024);
  for (let i = 0; i < samples.length; i++) {
    assert.ok(Number.isFinite(samples[i]));
    assert.ok(samples[i] >= -1 && samples[i] <= 1);
  }
});

test('detectDueAlerts fires once when prayer countdown reaches zero and deduplicates', () => {
  const prayers = calculateEgyptPrayerTimes('cairo', 2026, 11, 29, 2);
  const dhuhrSeconds = prayers[1].minutesFromMidnight * 60;
  const alerted = new Set<string>();

  const firstCheck = detectDueAlerts({
    dateKey: '2026-11-29',
    currentTotalSeconds: dhuhrSeconds,
    prayers,
    tasks: [],
    alertedKeys: alerted,
  });

  assert.equal(firstCheck.length, 1);
  assert.equal(firstCheck[0].type, 'prayer');
  assert.ok(firstCheck[0].titleAr.includes('الظهر'));

  alerted.add(firstCheck[0].key);

  const secondCheck = detectDueAlerts({
    dateKey: '2026-11-29',
    currentTotalSeconds: dhuhrSeconds + 1,
    prayers,
    tasks: [],
    alertedKeys: alerted,
  });
  assert.equal(secondCheck.length, 0);
});

test('detectDueAlerts fires for uncompleted scheduled tasks and ignores completed tasks', () => {
  const prayers = calculateEgyptPrayerTimes('cairo', 2026, 11, 29, 2);
  const tasks: DailyTask[] = [
    {
      id: 't1',
      title: 'مراجعة الدرس',
      category: 'goal',
      targetTime: '14:30',
      priority: 'high',
      notes: '',
      completed: false,
      createdAt: 1,
    },
    {
      id: 't2',
      title: 'مهمة منتهية',
      category: 'general',
      targetTime: '14:30',
      priority: 'normal',
      notes: '',
      completed: true,
      createdAt: 2,
    },
  ];

  const alerted = new Set<string>();
  const events = detectDueAlerts({
    dateKey: '2026-11-29',
    currentTotalSeconds: 14 * 3600 + 30 * 60,
    prayers,
    tasks,
    alertedKeys: alerted,
  });

  assert.equal(events.length, 1);
  assert.equal(events[0].type, 'task');
  assert.ok(events[0].titleAr.includes('مراجعة الدرس'));
});
