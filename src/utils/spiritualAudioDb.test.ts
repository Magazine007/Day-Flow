import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ASMA_AL_HUSNA_VOICES,
  getAdjacentNaqshbandiTrack,
  NAQSHBANDI_IBTIHALAT,
  REMOVED_UNVERIFIED_AUDIO_HOSTS,
} from './spiritualAudioDb';

test('NAQSHBANDI_IBTIHALAT has valid direct MP3 URLs on Archive.org and honest rights metadata', () => {
  assert.ok(NAQSHBANDI_IBTIHALAT.length >= 4);
  for (const track of NAQSHBANDI_IBTIHALAT) {
    assert.ok(track.titleAr.length > 0);
    assert.ok(track.audioUrl.startsWith('https://archive.org/download/'));
    assert.ok(track.audioUrl.endsWith('.mp3'));
    assert.ok(track.rights.originName.length > 0);
    assert.notEqual(track.rights.rightsStatus, 'verified');
    assert.ok(track.rights.rightsNoteAr.length > 0);
  }
});

test('ASMA_AL_HUSNA_VOICES excludes unverified commercial hosts (cdn1.esm3.com) and documents rights honestly', () => {
  assert.equal(ASMA_AL_HUSNA_VOICES.length, 1);
  assert.deepEqual(
    ASMA_AL_HUSNA_VOICES.map((v) => v.id),
    ['asma-naqshbandi']
  );

  for (const voice of ASMA_AL_HUSNA_VOICES) {
    assert.ok(voice.reciterAr.length > 0);
    assert.ok(voice.audioUrl.startsWith('https://'));
    assert.ok(voice.audioUrl.endsWith('.mp3'));
    assert.notEqual(voice.rights.rightsStatus, 'verified');
    assert.ok(voice.rights.originName.includes('Archive'));
    const combined = `${voice.id} ${voice.reciterAr} ${voice.styleAr} ${voice.audioUrl}`.toLowerCase();
    assert.ok(!combined.includes('alafasy') && !combined.includes('العفاسي'));
    for (const removedHost of REMOVED_UNVERIFIED_AUDIO_HOSTS) {
      assert.ok(!combined.includes(removedHost));
    }
  }
});

test('getAdjacentNaqshbandiTrack cycles smoothly forward and backward', () => {
  const first = NAQSHBANDI_IBTIHALAT[0];
  const second = NAQSHBANDI_IBTIHALAT[1];
  const last = NAQSHBANDI_IBTIHALAT[NAQSHBANDI_IBTIHALAT.length - 1];

  assert.equal(getAdjacentNaqshbandiTrack(first.id, 1).id, second.id);
  assert.equal(getAdjacentNaqshbandiTrack(last.id, 1).id, first.id);
  assert.equal(getAdjacentNaqshbandiTrack(first.id, -1).id, last.id);
  assert.equal(getAdjacentNaqshbandiTrack('unknown-id', 1).id, first.id);
});
