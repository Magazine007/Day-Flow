export interface ReciterMoshaf {
  id: number;
  labelAr: string;
  riwayahAr: string;
  serverBaseUrl: string;
  directFallbackBaseUrl?: string;
  quranComRecitationId?: number;
}

export interface EgyptianReciter {
  id: string;
  nameAr: string;
  titleAr: string;
  legacyEveryAyahId?: string;
  moshafs: ReciterMoshaf[];
}

export interface QuranSurahMeta {
  number: number;
  nameAr: string;
  ayahCount: number;
  revelationType: 'makki' | 'madani';
}

export const QURAN_AUDIO_ATTRIBUTION = {
  primaryName: 'MP3Quran.net',
  fallbackName: 'Quran.com',
  noticeAr: 'تلاوات مجانية كاملة برواية حفص عن عاصم · المصدر: MP3Quran.net و Quran.com',
};

export const EGYPTIAN_RECITERS: EgyptianReciter[] = [
  {
    id: 'mahmoud-husary',
    nameAr: 'محمود خليل الحصري',
    titleAr: 'شيخ عموم المقارئ المصرية',
    legacyEveryAyahId: 'Husary_128kbps',
    moshafs: [
      {
        id: 1,
        labelAr: 'المصحف المرتل',
        riwayahAr: 'حفص عن عاصم',
        serverBaseUrl: 'https://cdn.mp3quran.net/audio/mahmoud-husary/r1/',
        directFallbackBaseUrl: 'https://download.quranicaudio.com/quran/mahmood_khaleel_al-husaree/',
        quranComRecitationId: 6,
      },
      {
        id: 2,
        labelAr: 'المصحف المجود',
        riwayahAr: 'حفص عن عاصم',
        serverBaseUrl: 'https://cdn.mp3quran.net/audio/mahmoud-husary/r2/',
        directFallbackBaseUrl: 'https://cdn.mp3quran.net/audio/mahmoud-husary/r1/',
        quranComRecitationId: 12,
      },
    ],
  },
  {
    id: 'muhammad-minshawi',
    nameAr: 'محمد صديق المنشاوي',
    titleAr: 'الصوت الخاشع الخالد',
    legacyEveryAyahId: 'Minshawy_Mujawwad_192kbps',
    moshafs: [
      {
        id: 1,
        labelAr: 'المصحف المرتل',
        riwayahAr: 'حفص عن عاصم',
        serverBaseUrl: 'https://cdn.mp3quran.net/audio/muhammad-minshawi/r1/',
        directFallbackBaseUrl: 'https://download.quranicaudio.com/quran/muhammad_siddeeq_al-minshaawee/',
        quranComRecitationId: 9,
      },
      {
        id: 2,
        labelAr: 'المصحف المجود',
        riwayahAr: 'حفص عن عاصم',
        serverBaseUrl: 'https://cdn.mp3quran.net/audio/muhammad-minshawi/r2/',
        directFallbackBaseUrl: 'https://download.quranicaudio.com/quran/minshawi_mujawwad/',
        quranComRecitationId: 8,
      },
      {
        id: 3,
        labelAr: 'المصحف المعلم',
        riwayahAr: 'ترديد للحفظ والتدبر',
        serverBaseUrl: 'https://cdn.mp3quran.net/audio/muhammad-minshawi/r3/',
        directFallbackBaseUrl: 'https://cdn.mp3quran.net/audio/muhammad-minshawi/r1/',
      },
    ],
  },
  {
    id: 'abdulbasit-abdulsamad',
    nameAr: 'عبد الباسط عبد الصمد',
    titleAr: 'صوت مكة والحنجرة الذهبية',
    legacyEveryAyahId: 'Abdul_Basit_Murattal_192kbps',
    moshafs: [
      {
        id: 3,
        labelAr: 'المصحف المرتل',
        riwayahAr: 'حفص عن عاصم',
        serverBaseUrl: 'https://cdn.mp3quran.net/audio/abdulbasit-abdulsamad/r3/',
        directFallbackBaseUrl: 'https://download.quranicaudio.com/quran/abdul_basit_murattal/',
        quranComRecitationId: 2,
      },
      {
        id: 1,
        labelAr: 'المصحف المجود',
        riwayahAr: 'حفص عن عاصم',
        serverBaseUrl: 'https://cdn.mp3quran.net/audio/abdulbasit-abdulsamad/r1/',
        directFallbackBaseUrl: 'https://download.quranicaudio.com/quran/abdulbaset_mujawwad/',
        quranComRecitationId: 1,
      },
    ],
  },
  {
    id: 'muhammad-tablawi',
    nameAr: 'محمد الطبلاوي',
    titleAr: 'نقيب القراء المصريين',
    moshafs: [
      {
        id: 1,
        labelAr: 'المصحف المرتل',
        riwayahAr: 'حفص عن عاصم',
        serverBaseUrl: 'https://cdn.mp3quran.net/audio/muhammad-tablawi/r1/',
        directFallbackBaseUrl: 'https://cdn.mp3quran.net/audio/muhammad-tablawi/r2/',
      },
      {
        id: 2,
        labelAr: 'المصحف المجود',
        riwayahAr: 'حفص عن عاصم',
        serverBaseUrl: 'https://cdn.mp3quran.net/audio/muhammad-tablawi/r2/',
        directFallbackBaseUrl: 'https://cdn.mp3quran.net/audio/muhammad-tablawi/r1/',
      },
    ],
  },
  {
    id: 'mahmoud-banna',
    nameAr: 'محمود علي البنا',
    titleAr: 'سفير القرآن في العالم الإسلامي',
    moshafs: [
      {
        id: 1,
        labelAr: 'المصحف المرتل',
        riwayahAr: 'حفص عن عاصم',
        serverBaseUrl: 'https://cdn.mp3quran.net/audio/mahmoud-banna/r1/',
        directFallbackBaseUrl: 'https://cdn.mp3quran.net/audio/mahmoud-banna/r2/',
      },
      {
        id: 2,
        labelAr: 'المصحف المجود',
        riwayahAr: 'حفص عن عاصم',
        serverBaseUrl: 'https://cdn.mp3quran.net/audio/mahmoud-banna/r2/',
        directFallbackBaseUrl: 'https://cdn.mp3quran.net/audio/mahmoud-banna/r1/',
      },
    ],
  },
  {
    id: 'mustafa-ismail',
    nameAr: 'مصطفى إسماعيل',
    titleAr: 'قارئ الملوك وأستاذ المقامات',
    moshafs: [
      {
        id: 1,
        labelAr: 'المصحف المرتل',
        riwayahAr: 'حفص عن عاصم',
        serverBaseUrl: 'https://cdn.mp3quran.net/audio/mustafa-ismail/r1/',
        directFallbackBaseUrl: 'https://download.quranicaudio.com/quran/mostafa_ismaeel/',
      },
      {
        id: 2,
        labelAr: 'المصحف المجود',
        riwayahAr: 'حفص عن عاصم',
        serverBaseUrl: 'https://cdn.mp3quran.net/audio/mustafa-ismail/r2/',
        directFallbackBaseUrl: 'https://cdn.mp3quran.net/audio/mustafa-ismail/r1/',
      },
    ],
  },
  {
    id: 'muhammad-jibreel',
    nameAr: 'محمد جبريل',
    titleAr: 'إمام مسجد عمرو بن العاص السابق',
    moshafs: [
      {
        id: 1,
        labelAr: 'المصحف المرتل',
        riwayahAr: 'حفص عن عاصم',
        serverBaseUrl: 'https://cdn.mp3quran.net/audio/muhammad-jibreel/r1/',
        directFallbackBaseUrl: 'https://download.quranicaudio.com/quran/muhammad_jibreel/',
      },
    ],
  },
];

export const DEFAULT_EGYPTIAN_RECITER_ID = EGYPTIAN_RECITERS[0].id;
export const DEFAULT_SURAH_NUMBER = 18; // سورة الكهف

export const QURAN_SURAHS: QuranSurahMeta[] = [
  { number: 1, nameAr: 'الفاتحة', ayahCount: 7, revelationType: 'makki' },
  { number: 2, nameAr: 'البقرة', ayahCount: 286, revelationType: 'madani' },
  { number: 3, nameAr: 'آل عمران', ayahCount: 200, revelationType: 'madani' },
  { number: 4, nameAr: 'النساء', ayahCount: 176, revelationType: 'madani' },
  { number: 5, nameAr: 'المائدة', ayahCount: 120, revelationType: 'madani' },
  { number: 6, nameAr: 'الأنعام', ayahCount: 165, revelationType: 'makki' },
  { number: 7, nameAr: 'الأعراف', ayahCount: 206, revelationType: 'makki' },
  { number: 8, nameAr: 'الأنفال', ayahCount: 75, revelationType: 'madani' },
  { number: 9, nameAr: 'التوبة', ayahCount: 129, revelationType: 'madani' },
  { number: 10, nameAr: 'يونس', ayahCount: 109, revelationType: 'makki' },
  { number: 11, nameAr: 'هود', ayahCount: 123, revelationType: 'makki' },
  { number: 12, nameAr: 'يوسف', ayahCount: 111, revelationType: 'makki' },
  { number: 13, nameAr: 'الرعد', ayahCount: 43, revelationType: 'madani' },
  { number: 14, nameAr: 'إبراهيم', ayahCount: 52, revelationType: 'makki' },
  { number: 15, nameAr: 'الحجر', ayahCount: 99, revelationType: 'makki' },
  { number: 16, nameAr: 'النحل', ayahCount: 128, revelationType: 'makki' },
  { number: 17, nameAr: 'الإسراء', ayahCount: 111, revelationType: 'makki' },
  { number: 18, nameAr: 'الكهف', ayahCount: 110, revelationType: 'makki' },
  { number: 19, nameAr: 'مريم', ayahCount: 98, revelationType: 'makki' },
  { number: 20, nameAr: 'طه', ayahCount: 135, revelationType: 'makki' },
  { number: 21, nameAr: 'الأنبياء', ayahCount: 112, revelationType: 'makki' },
  { number: 22, nameAr: 'الحج', ayahCount: 78, revelationType: 'madani' },
  { number: 23, nameAr: 'المؤمنون', ayahCount: 118, revelationType: 'makki' },
  { number: 24, nameAr: 'النور', ayahCount: 64, revelationType: 'madani' },
  { number: 25, nameAr: 'الفرقان', ayahCount: 77, revelationType: 'makki' },
  { number: 26, nameAr: 'الشعراء', ayahCount: 227, revelationType: 'makki' },
  { number: 27, nameAr: 'النمل', ayahCount: 93, revelationType: 'makki' },
  { number: 28, nameAr: 'القصص', ayahCount: 88, revelationType: 'makki' },
  { number: 29, nameAr: 'العنكبوت', ayahCount: 69, revelationType: 'makki' },
  { number: 30, nameAr: 'الروم', ayahCount: 60, revelationType: 'makki' },
  { number: 31, nameAr: 'لقمان', ayahCount: 34, revelationType: 'makki' },
  { number: 32, nameAr: 'السجدة', ayahCount: 30, revelationType: 'makki' },
  { number: 33, nameAr: 'الأحزاب', ayahCount: 73, revelationType: 'madani' },
  { number: 34, nameAr: 'سبأ', ayahCount: 54, revelationType: 'makki' },
  { number: 35, nameAr: 'فاطر', ayahCount: 45, revelationType: 'makki' },
  { number: 36, nameAr: 'يس', ayahCount: 83, revelationType: 'makki' },
  { number: 37, nameAr: 'الصافات', ayahCount: 182, revelationType: 'makki' },
  { number: 38, nameAr: 'ص', ayahCount: 88, revelationType: 'makki' },
  { number: 39, nameAr: 'الزمر', ayahCount: 75, revelationType: 'makki' },
  { number: 40, nameAr: 'غافر', ayahCount: 85, revelationType: 'makki' },
  { number: 41, nameAr: 'فصلت', ayahCount: 54, revelationType: 'makki' },
  { number: 42, nameAr: 'الشورى', ayahCount: 53, revelationType: 'makki' },
  { number: 43, nameAr: 'الزخرف', ayahCount: 89, revelationType: 'makki' },
  { number: 44, nameAr: 'الدخان', ayahCount: 59, revelationType: 'makki' },
  { number: 45, nameAr: 'الجاثية', ayahCount: 37, revelationType: 'makki' },
  { number: 46, nameAr: 'الأحقاف', ayahCount: 35, revelationType: 'makki' },
  { number: 47, nameAr: 'محمد', ayahCount: 38, revelationType: 'madani' },
  { number: 48, nameAr: 'الفتح', ayahCount: 29, revelationType: 'madani' },
  { number: 49, nameAr: 'الحجرات', ayahCount: 18, revelationType: 'madani' },
  { number: 50, nameAr: 'ق', ayahCount: 45, revelationType: 'makki' },
  { number: 51, nameAr: 'الذاريات', ayahCount: 60, revelationType: 'makki' },
  { number: 52, nameAr: 'الطور', ayahCount: 49, revelationType: 'makki' },
  { number: 53, nameAr: 'النجم', ayahCount: 62, revelationType: 'makki' },
  { number: 54, nameAr: 'القمر', ayahCount: 55, revelationType: 'makki' },
  { number: 55, nameAr: 'الرحمن', ayahCount: 78, revelationType: 'madani' },
  { number: 56, nameAr: 'الواقعة', ayahCount: 96, revelationType: 'makki' },
  { number: 57, nameAr: 'الحديد', ayahCount: 29, revelationType: 'madani' },
  { number: 58, nameAr: 'المجادلة', ayahCount: 22, revelationType: 'madani' },
  { number: 59, nameAr: 'الحشر', ayahCount: 24, revelationType: 'madani' },
  { number: 60, nameAr: 'الممتحنة', ayahCount: 13, revelationType: 'madani' },
  { number: 61, nameAr: 'الصف', ayahCount: 14, revelationType: 'madani' },
  { number: 62, nameAr: 'الجمعة', ayahCount: 11, revelationType: 'madani' },
  { number: 63, nameAr: 'المنافقون', ayahCount: 11, revelationType: 'madani' },
  { number: 64, nameAr: 'التغابن', ayahCount: 18, revelationType: 'madani' },
  { number: 65, nameAr: 'الطلاق', ayahCount: 12, revelationType: 'madani' },
  { number: 66, nameAr: 'التحريم', ayahCount: 12, revelationType: 'madani' },
  { number: 67, nameAr: 'الملك', ayahCount: 30, revelationType: 'makki' },
  { number: 68, nameAr: 'القلم', ayahCount: 52, revelationType: 'makki' },
  { number: 69, nameAr: 'الحاقة', ayahCount: 52, revelationType: 'makki' },
  { number: 70, nameAr: 'المعارج', ayahCount: 44, revelationType: 'makki' },
  { number: 71, nameAr: 'نوح', ayahCount: 28, revelationType: 'makki' },
  { number: 72, nameAr: 'الجن', ayahCount: 28, revelationType: 'makki' },
  { number: 73, nameAr: 'المزمل', ayahCount: 20, revelationType: 'makki' },
  { number: 74, nameAr: 'المدثر', ayahCount: 56, revelationType: 'makki' },
  { number: 75, nameAr: 'القيامة', ayahCount: 40, revelationType: 'makki' },
  { number: 76, nameAr: 'الإنسان', ayahCount: 31, revelationType: 'madani' },
  { number: 77, nameAr: 'المرسلات', ayahCount: 50, revelationType: 'makki' },
  { number: 78, nameAr: 'النبأ', ayahCount: 40, revelationType: 'makki' },
  { number: 79, nameAr: 'النازعات', ayahCount: 46, revelationType: 'makki' },
  { number: 80, nameAr: 'عبس', ayahCount: 42, revelationType: 'makki' },
  { number: 81, nameAr: 'التكوير', ayahCount: 29, revelationType: 'makki' },
  { number: 82, nameAr: 'الانفطار', ayahCount: 19, revelationType: 'makki' },
  { number: 83, nameAr: 'المطففين', ayahCount: 36, revelationType: 'makki' },
  { number: 84, nameAr: 'الانشقاق', ayahCount: 25, revelationType: 'makki' },
  { number: 85, nameAr: 'البروج', ayahCount: 22, revelationType: 'makki' },
  { number: 86, nameAr: 'الطارق', ayahCount: 17, revelationType: 'makki' },
  { number: 87, nameAr: 'الأعلى', ayahCount: 19, revelationType: 'makki' },
  { number: 88, nameAr: 'الغاشية', ayahCount: 26, revelationType: 'makki' },
  { number: 89, nameAr: 'الفجر', ayahCount: 30, revelationType: 'makki' },
  { number: 90, nameAr: 'البلد', ayahCount: 20, revelationType: 'makki' },
  { number: 91, nameAr: 'الشمس', ayahCount: 15, revelationType: 'makki' },
  { number: 92, nameAr: 'الليل', ayahCount: 21, revelationType: 'makki' },
  { number: 93, nameAr: 'الضحى', ayahCount: 11, revelationType: 'makki' },
  { number: 94, nameAr: 'الشرح', ayahCount: 8, revelationType: 'makki' },
  { number: 95, nameAr: 'التين', ayahCount: 8, revelationType: 'makki' },
  { number: 96, nameAr: 'العلق', ayahCount: 19, revelationType: 'makki' },
  { number: 97, nameAr: 'القدر', ayahCount: 5, revelationType: 'makki' },
  { number: 98, nameAr: 'البينة', ayahCount: 8, revelationType: 'madani' },
  { number: 99, nameAr: 'الزلزلة', ayahCount: 8, revelationType: 'madani' },
  { number: 100, nameAr: 'العاديات', ayahCount: 11, revelationType: 'makki' },
  { number: 101, nameAr: 'القارعة', ayahCount: 11, revelationType: 'makki' },
  { number: 102, nameAr: 'التكاثر', ayahCount: 8, revelationType: 'makki' },
  { number: 103, nameAr: 'العصر', ayahCount: 3, revelationType: 'makki' },
  { number: 104, nameAr: 'الهمزة', ayahCount: 9, revelationType: 'makki' },
  { number: 105, nameAr: 'الفيل', ayahCount: 5, revelationType: 'makki' },
  { number: 106, nameAr: 'قريش', ayahCount: 4, revelationType: 'makki' },
  { number: 107, nameAr: 'الماعون', ayahCount: 7, revelationType: 'makki' },
  { number: 108, nameAr: 'الكوثر', ayahCount: 3, revelationType: 'makki' },
  { number: 109, nameAr: 'الكافرون', ayahCount: 6, revelationType: 'makki' },
  { number: 110, nameAr: 'النصر', ayahCount: 3, revelationType: 'madani' },
  { number: 111, nameAr: 'المسد', ayahCount: 5, revelationType: 'makki' },
  { number: 112, nameAr: 'الإخلاص', ayahCount: 4, revelationType: 'makki' },
  { number: 113, nameAr: 'الفلق', ayahCount: 5, revelationType: 'makki' },
  { number: 114, nameAr: 'الناس', ayahCount: 6, revelationType: 'makki' },
];

export function isValidEgyptianReciterId(reciterId: string): boolean {
  return EGYPTIAN_RECITERS.some((r) => r.id === reciterId);
}

export function getEgyptianReciterById(reciterId: string): EgyptianReciter {
  const direct = EGYPTIAN_RECITERS.find((r) => r.id === reciterId);
  if (direct) return direct;
  const byLegacy = EGYPTIAN_RECITERS.find((r) => r.legacyEveryAyahId === reciterId);
  if (byLegacy) return byLegacy;
  return EGYPTIAN_RECITERS[0];
}

export function getMoshafForReciter(reciter: EgyptianReciter, moshafId?: number): ReciterMoshaf {
  if (typeof moshafId === 'number') {
    const found = reciter.moshafs.find((m) => m.id === moshafId);
    if (found) return found;
  }
  return reciter.moshafs[0];
}

export function clampSurahNumber(surahNumber: number): number {
  if (!Number.isFinite(surahNumber)) return 1;
  return Math.max(1, Math.min(114, Math.round(surahNumber)));
}

export function getSurahByNumber(surahNumber: number): QuranSurahMeta {
  const num = clampSurahNumber(surahNumber);
  return QURAN_SURAHS[num - 1] ?? QURAN_SURAHS[0];
}

export function normalizeArabicSearchText(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه');
}

export function filterSurahsByQuery(query: string): QuranSurahMeta[] {
  const trimmed = query.trim();
  if (!trimmed) return QURAN_SURAHS;
  const numericQuery = Number(trimmed);
  const norm = normalizeArabicSearchText(trimmed);
  return QURAN_SURAHS.filter((surah) => {
    if (Number.isInteger(numericQuery) && numericQuery > 0 && surah.number === numericQuery) {
      return true;
    }
    return (
      normalizeArabicSearchText(surah.nameAr).includes(norm) ||
      String(surah.number).includes(trimmed)
    );
  });
}

export function buildSurahAudioUrl(serverBaseUrl: string, surahNumber: number): string {
  const normalizedBase = serverBaseUrl.endsWith('/') ? serverBaseUrl : `${serverBaseUrl}/`;
  const surahStr = String(clampSurahNumber(surahNumber)).padStart(3, '0');
  return `${normalizedBase}${surahStr}.mp3`;
}

export function getAdjacentSurahNumber(params: {
  currentSurah: number;
  direction: 1 | -1;
  mode: 'ayah' | 'surah' | 'playlist';
  playlistSurahs?: number[];
  wrap?: boolean;
}): number | null {
  const current = clampSurahNumber(params.currentSurah);
  const wrap = params.wrap ?? true;

  if (params.mode === 'playlist' && params.playlistSurahs && params.playlistSurahs.length > 0) {
    const cleanQueue = params.playlistSurahs
      .map((s) => clampSurahNumber(s))
      .filter((s, idx, arr) => arr.indexOf(s) === idx);
    const idx = cleanQueue.indexOf(current);
    if (idx === -1) {
      return params.direction === 1 ? cleanQueue[0] : cleanQueue[cleanQueue.length - 1];
    }
    const nextIdx = idx + params.direction;
    if (nextIdx >= 0 && nextIdx < cleanQueue.length) {
      return cleanQueue[nextIdx];
    }
    if (!wrap) return null;
    return params.direction === 1 ? cleanQueue[0] : cleanQueue[cleanQueue.length - 1];
  }

  const next = current + params.direction;
  if (next >= 1 && next <= 114) return next;
  if (!wrap) return null;
  return params.direction === 1 ? 1 : 114;
}

export async function resolveQuranComFallbackUrl(
  quranComRecitationId: number | undefined,
  surahNumber: number,
  fetchFn: typeof fetch = fetch
): Promise<string | null> {
  if (!quranComRecitationId || !Number.isInteger(quranComRecitationId)) {
    return null;
  }
  const s = clampSurahNumber(surahNumber);
  try {
    const endpoint = `https://api.quran.com/api/v4/chapter_recitations/${quranComRecitationId}/${s}`;
    const res = await fetchFn(endpoint, { method: 'GET' });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      audio_file?: { audio_url?: unknown };
    };
    const url = data?.audio_file?.audio_url;
    if (typeof url === 'string' && url.startsWith('https://')) {
      return url;
    }
    return null;
  } catch {
    return null;
  }
}
