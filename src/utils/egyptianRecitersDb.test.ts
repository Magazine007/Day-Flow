import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSurahAudioUrl,
  EGYPTIAN_RECITERS,
  filterSurahsByQuery,
  getAdjacentSurahNumber,
  getEgyptianReciterById,
  getMoshafForReciter,
  getSurahByNumber,
  QURAN_AUDIO_ATTRIBUTION,
  QURAN_SURAHS,
  resolveQuranComFallbackUrl,
} from './egyptianRecitersDb';
import { applyStoreMutation, validateDayFlowStoreV2 } from './dayFlowStore';
import { createEmptyStoreV2 } from './dayFlowStoreTypes';

test('EGYPTIAN_RECITERS includes all 7 verified Egyptian reciters with valid MP3Quran servers', () => {
  assert.equal(EGYPTIAN_RECITERS.length, 7);
  const expectedIds = [
    'mahmoud-husary',
    'muhammad-minshawi',
    'abdulbasit-abdulsamad',
    'muhammad-tablawi',
    'mahmoud-banna',
    'mustafa-ismail',
    'muhammad-jibreel',
  ];
  for (const id of expectedIds) {
    const found = EGYPTIAN_RECITERS.find((r) => r.id === id);
    assert.ok(found, `Missing reciter ${id}`);
    assert.ok(found.moshafs.length >= 1);
    for (const m of found.moshafs) {
      assert.ok(m.serverBaseUrl.startsWith('https://cdn.mp3quran.net/audio/'));
      assert.ok(m.serverBaseUrl.endsWith('/'));
    }
  }
  assert.ok(QURAN_AUDIO_ATTRIBUTION.noticeAr.includes('MP3Quran.net'));
  assert.ok(QURAN_AUDIO_ATTRIBUTION.noticeAr.includes('Quran.com'));
});

test('QURAN_SURAHS contains all 114 surahs in order with authentic 6236 total ayahs', () => {
  assert.equal(QURAN_SURAHS.length, 114);
  let totalAyahs = 0;
  for (let i = 0; i < 114; i++) {
    assert.equal(QURAN_SURAHS[i].number, i + 1);
    assert.ok(QURAN_SURAHS[i].nameAr.length > 0);
    assert.ok(QURAN_SURAHS[i].ayahCount >= 3);
    totalAyahs += QURAN_SURAHS[i].ayahCount;
  }
  assert.equal(totalAyahs, 6236);
  assert.equal(getSurahByNumber(18).nameAr, 'الكهف');
  assert.equal(getSurahByNumber(114).nameAr, 'الناس');
});

test('buildSurahAudioUrl formats padded MP3 filenames cleanly', () => {
  const husary = getEgyptianReciterById('mahmoud-husary');
  const moshaf = getMoshafForReciter(husary, 1);
  assert.equal(
    buildSurahAudioUrl(moshaf.serverBaseUrl, 1),
    'https://cdn.mp3quran.net/audio/mahmoud-husary/r1/001.mp3'
  );
  assert.equal(
    buildSurahAudioUrl(moshaf.serverBaseUrl, 18),
    'https://cdn.mp3quran.net/audio/mahmoud-husary/r1/018.mp3'
  );
  assert.equal(
    buildSurahAudioUrl(moshaf.serverBaseUrl, 114),
    'https://cdn.mp3quran.net/audio/mahmoud-husary/r1/114.mp3'
  );
});

test('filterSurahsByQuery matches Arabic surah names ignoring hamza forms and numeric queries', () => {
  const byNumber = filterSurahsByQuery('18');
  assert.equal(byNumber.length, 1);
  assert.equal(byNumber[0].nameAr, 'الكهف');

  const byNormalizedArabic = filterSurahsByQuery('الاعراف');
  assert.ok(byNormalizedArabic.some((s) => s.number === 7));

  const byName = filterSurahsByQuery('الرحمن');
  assert.equal(byName[0]?.number, 55);
});

test('getAdjacentSurahNumber handles sequential 1-114 flow and custom playlist order cleanly', () => {
  assert.equal(getAdjacentSurahNumber({ currentSurah: 18, direction: 1, mode: 'surah' }), 19);
  assert.equal(getAdjacentSurahNumber({ currentSurah: 1, direction: -1, mode: 'surah', wrap: false }), null);
  assert.equal(getAdjacentSurahNumber({ currentSurah: 114, direction: 1, mode: 'surah', wrap: true }), 1);

  const queue = [18, 36, 67];
  assert.equal(
    getAdjacentSurahNumber({ currentSurah: 18, direction: 1, mode: 'playlist', playlistSurahs: queue }),
    36
  );
  assert.equal(
    getAdjacentSurahNumber({ currentSurah: 67, direction: 1, mode: 'playlist', playlistSurahs: queue, wrap: true }),
    18
  );
  assert.equal(
    getAdjacentSurahNumber({ currentSurah: 18, direction: -1, mode: 'playlist', playlistSurahs: queue, wrap: true }),
    67
  );
});

test('resolveQuranComFallbackUrl parses official API audio URL and handles errors safely', async () => {
  const mockSuccessFetch = (async () =>
    ({
      ok: true,
      json: async () => ({
        audio_file: {
          audio_url: 'https://download.quranicaudio.com/quran/mahmoud_khaleel_al-husaree/018.mp3',
        },
      }),
    }) as unknown as Response) as typeof fetch;

  const resolved = await resolveQuranComFallbackUrl(6, 18, mockSuccessFetch);
  assert.equal(
    resolved,
    'https://download.quranicaudio.com/quran/mahmoud_khaleel_al-husaree/018.mp3'
  );

  const mockErrorFetch = (async () =>
    ({
      ok: false,
      status: 503,
    }) as unknown as Response) as typeof fetch;
  assert.equal(await resolveQuranComFallbackUrl(6, 18, mockErrorFetch), null);

  assert.equal(await resolveQuranComFallbackUrl(undefined, 18, mockSuccessFetch), null);
});

test('dayFlowStore persists and rehydrates Egyptian reciter, surah, timestamp, volume, and playlist', () => {
  const initial = createEmptyStoreV2('2026-11-30', { tabId: 'tab-q', nowMs: 1000 });
  const updated = applyStoreMutation(
    initial,
    {
      type: 'UPDATE_QURAN_AUDIO',
      patch: {
        reciterId: 'mustafa-ismail',
        moshafId: 2,
        surahNumber: 18,
        positionSeconds: 142,
        volume: 0.75,
        playbackMode: 'playlist',
        playlistSurahs: [18, 36, 67, 999], // 999 clamped safely
      },
      nowMs: 2000,
    },
    { writerTabId: 'tab-q' }
  );

  const roundtrip = JSON.parse(JSON.stringify(updated));
  const check = validateDayFlowStoreV2(roundtrip);
  assert.equal(check.valid, true);
  assert.ok(check.hydrated);
  assert.equal(check.hydrated.quranAudio.reciterId, 'mustafa-ismail');
  assert.equal(check.hydrated.quranAudio.moshafId, 2);
  assert.equal(check.hydrated.quranAudio.surahNumber, 18);
  assert.equal(check.hydrated.quranAudio.positionSeconds, 142);
  assert.equal(check.hydrated.quranAudio.volume, 0.75);
  assert.equal(check.hydrated.quranAudio.playbackMode, 'playlist');
  assert.deepEqual(check.hydrated.quranAudio.playlistSurahs, [18, 36, 67, 114]);

  // Legacy EveryAyah reciter mapping still works seamlessly
  const legacyMapped = getEgyptianReciterById('Husary_128kbps');
  assert.equal(legacyMapped.id, 'mahmoud-husary');
});

test('all Egyptian reciter moshafs provide valid HTTPS fallback base URLs formatting 3-digit MP3s', () => {
  for (const reciter of EGYPTIAN_RECITERS) {
    for (const moshaf of reciter.moshafs) {
      assert.ok(
        moshaf.directFallbackBaseUrl,
        `Expected directFallbackBaseUrl on ${reciter.id} moshaf ${moshaf.id}`
      );
      assert.ok(moshaf.directFallbackBaseUrl!.startsWith('https://'));
      assert.ok(moshaf.directFallbackBaseUrl!.endsWith('/'));
      const url = buildSurahAudioUrl(moshaf.directFallbackBaseUrl!, 18);
      assert.ok(url.endsWith('/018.mp3'));
    }
  }
});

