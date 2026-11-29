export interface QuranReciter {
  id: string;
  folder: string;
  nameAr: string;
  styleAr: string;
}

export interface QuranVerse {
  id: string;
  surahNumber: number;
  ayahNumber: number;
  surahNameAr: string;
  themeAr: string;
  text: string;
  audioUrl: string;
}

export const QURAN_RECITERS: QuranReciter[] = [
  {
    id: 'Alafasy_128kbps',
    folder: 'Alafasy_128kbps',
    nameAr: 'مشاري راشد العفاسي',
    styleAr: 'مرتل',
  },
  {
    id: 'MaherAlMuaiqly128kbps',
    folder: 'MaherAlMuaiqly128kbps',
    nameAr: 'ماهر المعيقلي',
    styleAr: 'مرتل',
  },
  {
    id: 'Minshawy_Mujawwad_192kbps',
    folder: 'Minshawy_Mujawwad_192kbps',
    nameAr: 'محمد صديق المنشاوي',
    styleAr: 'مجود',
  },
  {
    id: 'Husary_128kbps',
    folder: 'Husary_128kbps',
    nameAr: 'محمود خليل الحصري',
    styleAr: 'مرتل',
  },
  {
    id: 'Abdul_Basit_Murattal_192kbps',
    folder: 'Abdul_Basit_Murattal_192kbps',
    nameAr: 'عبد الباسط عبد الصمد',
    styleAr: 'مرتل',
  },
  {
    id: 'Abdurrahmaan_As-Sudais_192kbps',
    folder: 'Abdurrahmaan_As-Sudais_192kbps',
    nameAr: 'عبد الرحمن السديس',
    styleAr: 'مرتل',
  },
  {
    id: 'Yasser_Ad-Dussary_128kbps',
    folder: 'Yasser_Ad-Dussary_128kbps',
    nameAr: 'ياسر الدوسري',
    styleAr: 'مرتل',
  },
];

export const DEFAULT_RECITER_ID = QURAN_RECITERS[0].id;

export function buildEveryAyahUrl(
  reciterFolder: string,
  surahNumber: number,
  ayahNumber: number
): string {
  const sss = String(surahNumber).padStart(3, '0');
  const aaa = String(ayahNumber).padStart(3, '0');
  return `https://everyayah.com/data/${reciterFolder}/${sss}${aaa}.mp3`;
}

export function buildEveryAyahAlafasyUrl(surahNumber: number, ayahNumber: number): string {
  return buildEveryAyahUrl(DEFAULT_RECITER_ID, surahNumber, ayahNumber);
}

export function getReciterById(reciterId: string): QuranReciter {
  return QURAN_RECITERS.find((r) => r.id === reciterId) ?? QURAN_RECITERS[0];
}

export function getRandomVerseOffset(
  currentOffset: number,
  totalCount: number,
  randomValue: number = Math.random()
): number {
  if (totalCount <= 1) return 0;
  const normalizedCurrent = ((currentOffset % totalCount) + totalCount) % totalCount;
  const candidate = Math.floor(randomValue * totalCount) % totalCount;
  if (candidate === normalizedCurrent) {
    return (candidate + 1) % totalCount;
  }
  return candidate;
}

export const QURAN_VERSES: QuranVerse[] = [
  {
    id: 'verse-13-28',
    surahNumber: 13,
    ayahNumber: 28,
    surahNameAr: 'سورة الرعد',
    themeAr: 'الطمأنينة والذكر',
    text: 'الَّذِينَ آمَنُوا وَتَطْمَئِنُّ قُلُوبُهُم بِذِكْرِ اللَّهِ ۗ أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ',
    audioUrl: buildEveryAyahAlafasyUrl(13, 28),
  },
  {
    id: 'verse-2-152',
    surahNumber: 2,
    ayahNumber: 152,
    surahNameAr: 'سورة البقرة',
    themeAr: 'الذكر والشكر',
    text: 'فَاذْكُرُونِي أَذْكُرْكُمْ وَاشْكُرُوا لِي وَلَا تَكْفُرُونِ',
    audioUrl: buildEveryAyahAlafasyUrl(2, 152),
  },
  {
    id: 'verse-2-153',
    surahNumber: 2,
    ayahNumber: 153,
    surahNameAr: 'سورة البقرة',
    themeAr: 'الصبر والصلاة',
    text: 'يَا أَيُّهَا الَّذِينَ آمَنُوا اسْتَعِينُوا بِالصَّبْرِ وَالصَّلَاةِ ۚ إِنَّ اللَّهَ مَعَ الصَّابِرِينَ',
    audioUrl: buildEveryAyahAlafasyUrl(2, 153),
  },
  {
    id: 'verse-2-186',
    surahNumber: 2,
    ayahNumber: 186,
    surahNameAr: 'سورة البقرة',
    themeAr: 'القرب والدعاء',
    text: 'وَإِذَا سَأَلَكَ عِبَادِي عَنِّي فَإِنِّي قَرِيبٌ ۖ أُجِيبُ دَعْوَةَ الدَّاعِ إِذَا دَعَانِ ۖ فَلْيَسْتَجِيبُوا لِي وَلْيُؤْمِنُوا بِي لَعَلَّهُمْ يَرْشُدُونَ',
    audioUrl: buildEveryAyahAlafasyUrl(2, 186),
  },
  {
    id: 'verse-2-255',
    surahNumber: 2,
    ayahNumber: 255,
    surahNameAr: 'سورة البقرة',
    themeAr: 'آية الكرسي · الحفظ والسكينة',
    text: 'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ ۚ لَّهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ ۗ مَن ذَا الَّذِي يَشْفَعُ عِندَهُ إِلَّا بِإِذْنِهِ ۚ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ ۖ وَلَا يُحِيطُونَ بِشَيْءٍ مِّنْ عِلْمِهِ إِلَّا بِمَا شَاءَ ۚ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ ۖ وَلَا يَئُودُهُ حِفْظُهُمَا ۚ وَهُوَ الْعَلِيُّ الْعَظِيمُ',
    audioUrl: buildEveryAyahAlafasyUrl(2, 255),
  },
  {
    id: 'verse-14-7',
    surahNumber: 14,
    ayahNumber: 7,
    surahNameAr: 'سورة إبراهيم',
    themeAr: 'البركة بالشكر',
    text: 'وَإِذْ تَأَذَّنَ رَبُّكُمْ لَئِن شَكَرْتُمْ لَأَزِيدَنَّكُمْ ۖ وَلَئِن كَفَرْتُمْ إِنَّ عَذَابِي لَشَدِيدٌ',
    audioUrl: buildEveryAyahAlafasyUrl(14, 7),
  },
  {
    id: 'verse-16-97',
    surahNumber: 16,
    ayahNumber: 97,
    surahNameAr: 'سورة النحل',
    themeAr: 'العمل الصالح والحياة الطيبة',
    text: 'مَنْ عَمِلَ صَالِحًا مِّن ذَكَرٍ أَوْ أُنثَىٰ وَهُوَ مُؤْمِنٌ فَلَنُحْيِيَنَّهُ حَيَاةً طَيِّبَةً ۖ وَلَنَجْزِيَنَّهُمْ أَجْرَهُم بِأَحْسَنِ مَا كَانُوا يَعْمَلُونَ',
    audioUrl: buildEveryAyahAlafasyUrl(16, 97),
  },
  {
    id: 'verse-29-69',
    surahNumber: 29,
    ayahNumber: 69,
    surahNameAr: 'سورة العنكبوت',
    themeAr: 'السعي والهداية',
    text: 'وَالَّذِينَ جَاهَدُوا فِينَا لَنَهْدِيَنَّهُمْ سُبُلَنَا ۚ وَإِنَّ اللَّهَ لَمَعَ الْمُحْسِنِينَ',
    audioUrl: buildEveryAyahAlafasyUrl(29, 69),
  },
  {
    id: 'verse-33-41',
    surahNumber: 33,
    ayahNumber: 41,
    surahNameAr: 'سورة الأحزاب',
    themeAr: 'الذكر الدائم',
    text: 'يَا أَيُّهَا الَّذِينَ آمَنُوا اذْكُرُوا اللَّهَ ذِكْرًا كَثِيرًا',
    audioUrl: buildEveryAyahAlafasyUrl(33, 41),
  },
  {
    id: 'verse-39-10',
    surahNumber: 39,
    ayahNumber: 10,
    surahNameAr: 'سورة الزمر',
    themeAr: 'عظم أجر الصبر',
    text: 'قُلْ يَا عِبَادِ الَّذِينَ آمَنُوا اتَّقُوا رَبَّكُمْ ۚ لِلَّذِينَ أَحْسَنُوا فِي هَٰذِهِ الدُّنْيَا حَسَنَةٌ ۗ وَأَرْضُ اللَّهِ وَاسِعَةٌ ۗ إِنَّمَا يُوَفَّى الصَّابِرُونَ أَجْرَهُم بِغَيْرِ حِسَابٍ',
    audioUrl: buildEveryAyahAlafasyUrl(39, 10),
  },
  {
    id: 'verse-50-39',
    surahNumber: 50,
    ayahNumber: 39,
    surahNameAr: 'سورة ق',
    themeAr: 'البركة في أوقات اليوم',
    text: 'فَاصْبِرْ عَلَىٰ مَا يَقُولُونَ وَسَبِّحْ بِحَمْدِ رَبِّكَ قَبْلَ طُلُوعِ الشَّمْسِ وَقَبْلَ الْغُرُوبِ',
    audioUrl: buildEveryAyahAlafasyUrl(50, 39),
  },
  {
    id: 'verse-65-3',
    surahNumber: 65,
    ayahNumber: 3,
    surahNameAr: 'سورة الطلاق',
    themeAr: 'التوكل والبركة في الرزق',
    text: 'وَيَرْزُقْهُ مِنْ حَيْثُ لَا يَحْتَسِبُ ۚ وَمَن يَتَوَكَّلْ عَلَى اللَّهِ فَهُوَ حَسْبُهُ ۚ إِنَّ اللَّهَ بَالِغُ أَمْرِهِ ۚ قَدْ جَعَلَ اللَّهُ لِكُلِّ شَيْءٍ قَدْرًا',
    audioUrl: buildEveryAyahAlafasyUrl(65, 3),
  },
  {
    id: 'verse-73-8',
    surahNumber: 73,
    ayahNumber: 8,
    surahNameAr: 'سورة المزمل',
    themeAr: 'السكينة والذكر',
    text: 'وَاذْكُرِ اسْمَ رَبِّكَ وَتَبَتَّلْ إِلَيْهِ تَبْتِيلًا',
    audioUrl: buildEveryAyahAlafasyUrl(73, 8),
  },
  {
    id: 'verse-94-5',
    surahNumber: 94,
    ayahNumber: 5,
    surahNameAr: 'سورة الشرح',
    themeAr: 'اليُسر بعد العسر',
    text: 'فَإِنَّ مَعَ الْعُسْرِ يُسْرًا',
    audioUrl: buildEveryAyahAlafasyUrl(94, 5),
  },
  {
    id: 'verse-94-7',
    surahNumber: 94,
    ayahNumber: 7,
    surahNameAr: 'سورة الشرح',
    themeAr: 'البركة واستثمار الوقت',
    text: 'فَإِذَا فَرَغْتَ فَانصَبْ',
    audioUrl: buildEveryAyahAlafasyUrl(94, 7),
  },
];
