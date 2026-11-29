import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildEveryAyahAlafasyUrl,
  buildEveryAyahUrl,
  getRandomVerseOffset,
  getReciterById,
  QURAN_RECITERS,
  QURAN_VERSES,
} from './quranVersesDb';

test('QURAN_VERSES contains 15 complete verses and 7 EveryAyah reciters with dynamic URL builder', () => {
  assert.equal(QURAN_VERSES.length, 15);
  assert.equal(QURAN_RECITERS.length, 7);

  const expectedFolders = [
    'Alafasy_128kbps',
    'MaherAlMuaiqly128kbps',
    'Minshawy_Mujawwad_192kbps',
    'Husary_128kbps',
    'Abdul_Basit_Murattal_192kbps',
    'Abdurrahmaan_As-Sudais_192kbps',
    'Yasser_Ad-Dussary_128kbps',
  ];
  assert.deepEqual(
    QURAN_RECITERS.map((r) => r.folder),
    expectedFolders
  );

  for (const folder of expectedFolders) {
    assert.equal(
      buildEveryAyahUrl(folder, 13, 28),
      `https://everyayah.com/data/${folder}/013028.mp3`
    );
  }

  assert.equal(
    buildEveryAyahAlafasyUrl(2, 255),
    'https://everyayah.com/data/Alafasy_128kbps/002255.mp3'
  );
  assert.equal(getReciterById('Husary_128kbps').nameAr, 'محمود خليل الحصري');
  assert.equal(getReciterById('unknown').id, 'Alafasy_128kbps');

  // Random offset never picks the exact same index when totalCount > 1
  assert.notEqual(getRandomVerseOffset(0, 15, 0), 0);
  assert.equal(getRandomVerseOffset(0, 15, 0.5), 7);
});
