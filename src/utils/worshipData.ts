import { DAILY_DUAS } from './dailyContentDb';
import { PrayerId } from './prayerTimes';

export interface TasbihPhrase {
  id: string;
  text: string;
  target: number;
  reference: string;
  virtueAr: string;
}

export type AzkarCategoryId =
  | 'morning'
  | 'evening'
  | 'after_prayer'
  | 'sleep'
  | 'waking'
  | 'general_dua';

export interface ZikrItem {
  id: string;
  category: AzkarCategoryId;
  text: string;
  reference: string;
  targetCount: number;
  virtueAr?: string;
  metadataVerified: boolean;
}

export interface AzkarCategoryMeta {
  id: AzkarCategoryId;
  labelAr: string;
  shortLabelAr: string;
  descriptionAr: string;
}

export interface RawatibItem {
  id: string;
  title: string;
  rakaat: number;
  timing: string;
  prayerId: PrayerId;
  position: 'before' | 'after';
}

export interface FastingReminderInfo {
  hijriDateFormatted: string;
  hijriDay: number;
  isMondayOrThursday: boolean;
  isWhiteDay: boolean;
  todayStatusLabel: string;
  upcomingTip: string;
}

export interface ZadCardSet {
  id: string;
  dua: string;
  duaSource: string;
  religiousTitle: string;
  religiousFact: string;
  generalTitle: string;
  generalFact: string;
}

export const TASBIH_PHRASES: TasbihPhrase[] = [
  {
    id: 'subhanallah',
    text: 'سُبْحَانَ اللَّهِ',
    target: 33,
    reference: 'صحيح مسلم',
    virtueAr: 'تنزيه الله تعالى عن كل نقص، وهي من الباقيات الصالحات.',
  },
  {
    id: 'alhamdulillah',
    text: 'الْحَمْدُ لِلَّهِ',
    target: 33,
    reference: 'صحيح مسلم',
    virtueAr: 'تملأ الميزان وتجمع شكر الله على نعمه الظاهرة والباطنة.',
  },
  {
    id: 'allahuakbar',
    text: 'اللَّهُ أَكْبَرُ',
    target: 33,
    reference: 'صحيح مسلم',
    virtueAr: 'تعظيم الله فوق كل شيء، وتُختم بها أذكار دبر الصلوات.',
  },
  {
    id: 'lailahaillallah',
    text: 'لَا إِلَهَ إِلَّا اللَّهُ',
    target: 33,
    reference: 'صحيح البخاري ومسلم',
    virtueAr: 'كلمة التوحيد وأفضل الذكر.',
  },
  {
    id: 'istighfar',
    text: 'أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ',
    target: 100,
    reference: 'صحيح مسلم (سيد الذكر والاستغفار)',
    virtueAr: 'تجلب المغفرة وانشراح الصدر وتفريج الكروب.',
  },
  {
    id: 'subhanallah_wabihamdih',
    text: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ',
    target: 100,
    reference: 'صحيح البخاري ومسلم',
    virtueAr: 'من قالها في يوم مائة مرة حُطّت خطاياه وإن كانت مثل زبد البحر.',
  },
  {
    id: 'salawat',
    text: 'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ',
    target: 100,
    reference: 'صحيح مسلم',
    virtueAr: 'من صلى على النبي ﷺ صلاة صلى الله عليه بها عشراً.',
  },
];

export const AZKAR_CATEGORIES: AzkarCategoryMeta[] = [
  {
    id: 'morning',
    labelAr: 'أذكار الصباح',
    shortLabelAr: 'الصباح',
    descriptionAr: 'تُقال بعد صلاة الفجر حتى طلوع الشمس أو ارتفاعها.',
  },
  {
    id: 'evening',
    labelAr: 'أذكار المساء',
    shortLabelAr: 'المساء',
    descriptionAr: 'تُقال بعد صلاة العصر أو بعد المغرب.',
  },
  {
    id: 'after_prayer',
    labelAr: 'أذكار بعد الصلاة',
    shortLabelAr: 'بعد الصلاة',
    descriptionAr: 'الأذكار المأثورة دبر كل صلاة مكتوبة.',
  },
  {
    id: 'sleep',
    labelAr: 'أذكار النوم',
    shortLabelAr: 'النوم',
    descriptionAr: 'ما يُقال عند أخذ المضجع للنوم على طهارة وذكر.',
  },
  {
    id: 'waking',
    labelAr: 'أذكار الاستيقاظ',
    shortLabelAr: 'الاستيقاظ',
    descriptionAr: 'ما يُحمد الله به عند الاستيقاظ من النوم.',
  },
  {
    id: 'general_dua',
    labelAr: 'أدعية مأثورة وجامعة',
    shortLabelAr: 'الأدعية',
    descriptionAr: 'مختارات من جوامع الدعاء القرآني والنبوي.',
  },
];

export const MORNING_AZKAR: ZikrItem[] = [
  {
    id: 'm1',
    category: 'morning',
    text: 'أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ',
    reference: 'صحيح مسلم',
    targetCount: 1,
    virtueAr: 'استفتاح الصباح بالتوحيد وتفويض الأمر لله.',
    metadataVerified: true,
  },
  {
    id: 'm2',
    category: 'morning',
    text: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ: عَدَدَ خَلْقِهِ، وَرِضَا نَفْسِهِ، وَزِنَةَ عَرْشِهِ، وَمِدَادَ كَلِمَاتِهِ',
    reference: 'صحيح مسلم',
    targetCount: 3,
    virtueAr: 'كلمات قليلات عظيمات الأجر في الميزان.',
    metadataVerified: true,
  },
  {
    id: 'm3',
    category: 'morning',
    text: 'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ',
    reference: 'سنن أبي داود والترمذي',
    targetCount: 3,
    virtueAr: 'حفظ من الفجأة والضر بإذن الله.',
    metadataVerified: true,
  },
  {
    id: 'm4',
    category: 'morning',
    text: 'رَضِيتُ بِاللَّهِ رَبًّا، وَبِالْإِسْلَامِ دِينًا، وَبِمُحَمَّدٍ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ نَبِيًّا',
    reference: 'سنن أبي داود',
    targetCount: 3,
    virtueAr: 'إقرار يومي بالإيمان والرضا بالله رباً.',
    metadataVerified: true,
  },
  {
    id: 'm5',
    category: 'morning',
    text: 'اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ',
    reference: 'صحيح البخاري (سيد الاستغفار)',
    targetCount: 1,
    virtueAr: 'من قالها من النهار موقناً بها فمات من يومه فهو من أهل الجنة.',
    metadataVerified: true,
  },
];

export const EVENING_AZKAR: ZikrItem[] = [
  {
    id: 'e1',
    category: 'evening',
    text: 'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ',
    reference: 'صحيح مسلم',
    targetCount: 1,
    virtueAr: 'استفتاح المساء بتوحيد الله وحمده.',
    metadataVerified: true,
  },
  {
    id: 'e2',
    category: 'evening',
    text: 'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ',
    reference: 'صحيح مسلم',
    targetCount: 3,
    virtueAr: 'تحصين المسلم في المساء من كل أذى.',
    metadataVerified: true,
  },
  {
    id: 'e3',
    category: 'evening',
    text: 'حَسْبِيَ اللَّهُ لَا إِلَهَ إِلَّا هُوَ عَلَيْهِ تَوَكَّلْتُ وَهُوَ رَبُّ الْعَرْشِ الْعَظِيمِ',
    reference: 'سنن أبي داود (من القرآن: التوبة ١٢٩)',
    targetCount: 7,
    virtueAr: 'تفويض الكفاية والهموم إلى الله تعالى.',
    metadataVerified: true,
  },
  {
    id: 'e4',
    category: 'evening',
    text: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ',
    reference: 'سنن ابن ماجه وأبي داود',
    targetCount: 1,
    virtueAr: 'سؤال الله العفو في الدين والعافية في الدنيا والآخرة.',
    metadataVerified: true,
  },
  {
    id: 'e5',
    category: 'evening',
    text: 'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ',
    reference: 'سنن أبي داود والترمذي',
    targetCount: 3,
    virtueAr: 'حصن مسائي بإذن الله.',
    metadataVerified: true,
  },
];

export const AFTER_PRAYER_AZKAR: ZikrItem[] = [
  {
    id: 'ap1',
    category: 'after_prayer',
    text: 'أَسْتَغْفِرُ اللَّهَ (ثلاثاً)، اللَّهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ، تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ',
    reference: 'صحيح مسلم',
    targetCount: 1,
    virtueAr: 'كان النبي ﷺ يبدأ بها إذا انصرف من صلاته.',
    metadataVerified: true,
  },
  {
    id: 'ap2',
    category: 'after_prayer',
    text: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، اللَّهُمَّ لَا مَانِعَ لِمَا أَعْطَيْتَ، وَلَا مُعْطِيَ لِمَا مَنَعْتَ، وَلَا يَنْفَعُ ذَا الْجَدِّ مِنْكَ الْجَدُّ',
    reference: 'صحيح البخاري ومسلم',
    targetCount: 1,
    virtueAr: 'تُقال دبر كل صلاة مكتوبة.',
    metadataVerified: true,
  },
  {
    id: 'ap3',
    category: 'after_prayer',
    text: 'سُبْحَانَ اللَّهِ',
    reference: 'صحيح مسلم',
    targetCount: 33,
    virtueAr: 'تسبيح الله ٣٣ مرة دبر كل صلاة مكتوبة.',
    metadataVerified: true,
  },
  {
    id: 'ap4',
    category: 'after_prayer',
    text: 'الْحَمْدُ لِلَّهِ',
    reference: 'صحيح مسلم',
    targetCount: 33,
    virtueAr: 'تحميد الله ٣٣ مرة دبر كل صلاة مكتوبة.',
    metadataVerified: true,
  },
  {
    id: 'ap5',
    category: 'after_prayer',
    text: 'اللَّهُ أَكْبَرُ',
    reference: 'صحيح مسلم',
    targetCount: 33,
    virtueAr: 'تكبير الله ٣٣ مرة دبر كل صلاة مكتوبة.',
    metadataVerified: true,
  },
  {
    id: 'ap6',
    category: 'after_prayer',
    text: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ',
    reference: 'صحيح مسلم (تمام المائة)',
    targetCount: 1,
    virtueAr: 'من سبّح وحمد وكبّر ٣٣ وختم المائة بهذه الكلمة غُفرت خطاياه وإن كانت مثل زبد البحر.',
    metadataVerified: true,
  },
  {
    id: 'ap7',
    category: 'after_prayer',
    text: 'اللَّهُ لَا إِلَهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ لَهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ مَنْ ذَا الَّذِي يَشْفَعُ عِنْدَهُ إِلَّا بِإِذْنِهِ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ وَلَا يُحِيطُونَ بِشَيْءٍ مِنْ عِلْمِهِ إِلَّا بِمَا شَاءَ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ وَلَا يَئُودُهُ حِفْظُهُمَا وَهُوَ الْعَلِيُّ الْعَظِيمُ',
    reference: 'سورة البقرة · ٢٥٥ (السنن الكبرى للنسائي)',
    targetCount: 1,
    virtueAr: 'من قرأ آية الكرسي دبر كل صلاة مكتوبة لم يمنعه من دخول الجنة إلا أن يموت.',
    metadataVerified: true,
  },
];

export const SLEEP_AZKAR: ZikrItem[] = [
  {
    id: 'sl1',
    category: 'sleep',
    text: 'بِاسْمِكَ رَبِّي وَضَعْتُ جَنْبِي، وَبِكَ أَرْفَعُهُ، فَإِنْ أَمْسَكْتَ نَفْسِي فَارْحَمْهَا، وَإِنْ أَرْسَلْتَهَا فَاحْفَظْهَا بِمَا تَحْفَظُ بِهِ عِبَادَكَ الصَّالِحِينَ',
    reference: 'صحيح البخاري ومسلم',
    targetCount: 1,
    virtueAr: 'يُقال عند الاضطجاع على الشق الأيمن.',
    metadataVerified: true,
  },
  {
    id: 'sl2',
    category: 'sleep',
    text: 'اللَّهُمَّ بِاسْمِكَ أَمُوتُ وَأَحْيَا',
    reference: 'صحيح البخاري',
    targetCount: 1,
    virtueAr: 'ذكر جامع يُقال عند أخذ المضجع.',
    metadataVerified: true,
  },
  {
    id: 'sl3',
    category: 'sleep',
    text: 'سُبْحَانَ اللَّهِ (٣٣) وَالْحَمْدُ لِلَّهِ (٣٣) وَاللَّهُ أَكْبَرُ (٣٤)',
    reference: 'صحيح البخاري ومسلم',
    targetCount: 1,
    virtueAr: 'تسبيح النوم الذي علّمه النبي ﷺ لفاطمة وعلي رضي الله عنهما.',
    metadataVerified: true,
  },
  {
    id: 'sl4',
    category: 'sleep',
    text: 'اللَّهُمَّ أَسْلَمْتُ نَفْسِي إِلَيْكَ، وَفَوَّضْتُ أَمْرِي إِلَيْكَ، وَوَجَّهْتُ وَجْهِي إِلَيْكَ، وَأَلْجَأْتُ ظَهْرِي إِلَيْكَ، رَغْبَةً وَرَهْبَةً إِلَيْكَ، لَا مَلْجَأَ وَلَا مَنْجَا مِنْكَ إِلَّا إِلَيْكَ، آمَنْتُ بِكِتَابِكَ الَّذِي أَنْزَلْتَ، وَبِنَبِيِّكَ الَّذِي أَرْسَلْتَ',
    reference: 'صحيح البخاري ومسلم',
    targetCount: 1,
    virtueAr: 'تُقال على طهارة عند النوم لتكون آخر ما يُنطق به.',
    metadataVerified: true,
  },
];

export const WAKING_AZKAR: ZikrItem[] = [
  {
    id: 'wk1',
    category: 'waking',
    text: 'الْحَمْدُ لِلَّهِ الَّذِي أَحْيَانَا بَعْدَ مَا أَمَاتَنَا وَإِلَيْهِ النُّشُورُ',
    reference: 'صحيح البخاري',
    targetCount: 1,
    virtueAr: 'الذكر الوارد عن النبي ﷺ عند الاستيقاظ من النوم.',
    metadataVerified: true,
  },
  {
    id: 'wk2',
    category: 'waking',
    text: 'الْحَمْدُ لِلَّهِ الَّذِي عَافَانِي فِي جَسَدِي، وَرَدَّ عَلَيَّ رُوحِي، وَأَذِنَ لِي بِذِكْرِهِ',
    reference: 'سنن الترمذي',
    targetCount: 1,
    virtueAr: 'شكر الله على العافية وعودة الروح والإعانة على الذكر.',
    metadataVerified: true,
  },
  {
    id: 'wk3',
    category: 'waking',
    text: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ، وَلَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ',
    reference: 'صحيح البخاري (من تعارّ من الليل)',
    targetCount: 1,
    virtueAr: 'يُقال لمن استيقظ من الليل ثم دعا أو قام فصلى.',
    metadataVerified: true,
  },
];

export const GENERAL_DUAS_AZKAR: ZikrItem[] = DAILY_DUAS.map((d) => {
  const isGeneralSource = d.source.includes('مأثور');
  return {
    id: `dua-${d.id}`,
    category: 'general_dua',
    text: d.text,
    reference: d.source,
    targetCount: 1,
    virtueAr: isGeneralSource
      ? 'دعاء عام مأثور المعنى (لم يُنسب إلى إسناد حديثي محدد).'
      : 'من الأدعية الثابتة في القرآن أو كتب السنة.',
    metadataVerified: !isGeneralSource,
  };
});

export const ALL_AZKAR_ITEMS: ZikrItem[] = [
  ...MORNING_AZKAR,
  ...EVENING_AZKAR,
  ...AFTER_PRAYER_AZKAR,
  ...SLEEP_AZKAR,
  ...WAKING_AZKAR,
  ...GENERAL_DUAS_AZKAR,
];

export function getAzkarItemsByCategory(category: AzkarCategoryId): ZikrItem[] {
  switch (category) {
    case 'morning':
      return MORNING_AZKAR;
    case 'evening':
      return EVENING_AZKAR;
    case 'after_prayer':
      return AFTER_PRAYER_AZKAR;
    case 'sleep':
      return SLEEP_AZKAR;
    case 'waking':
      return WAKING_AZKAR;
    case 'general_dua':
      return GENERAL_DUAS_AZKAR;
  }
}

export const RAWATIB_LIST: RawatibItem[] = [
  {
    id: 'r-fajr-pre',
    title: 'سنة الفجر القبلية',
    rakaat: 2,
    timing: 'قبل الفجر',
    prayerId: 'fajr',
    position: 'before',
  },
  {
    id: 'r-dhuhr-pre',
    title: 'سنة الظهر القبلية',
    rakaat: 4,
    timing: 'قبل الظهر (مثنى مثنى)',
    prayerId: 'dhuhr',
    position: 'before',
  },
  {
    id: 'r-dhuhr-post',
    title: 'سنة الظهر البعدية',
    rakaat: 2,
    timing: 'بعد الظهر',
    prayerId: 'dhuhr',
    position: 'after',
  },
  {
    id: 'r-maghrib-post',
    title: 'سنة المغرب البعدية',
    rakaat: 2,
    timing: 'بعد المغرب',
    prayerId: 'maghrib',
    position: 'after',
  },
  {
    id: 'r-isha-post',
    title: 'سنة العشاء البعدية',
    rakaat: 2,
    timing: 'بعد العشاء',
    prayerId: 'isha',
    position: 'after',
  },
];

export const ZAD_ITEMS: ZadCardSet[] = [
  {
    id: 'zad-1',
    dua: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ الْهُدَى وَالتُّقَى وَالْعَفَافَ وَالْغِنَى، وَبَارِكْ لِي فِي وَقْتِي وَعَمَلِي.',
    duaSource: 'دعاء جامع من صحيح مسلم',
    religiousTitle: 'فضل اثنتي عشرة ركعة',
    religiousFact:
      'من حافظ على اثنتي عشرة ركعة من السنن الرواتب في اليوم والليلة بنى الله له بيتاً في الجنة؛ وهي ركعتان قبل الفجر، وأربع قبل الظهر وركعتان بعدها، وركعتان بعد المغرب، وركعتان بعد العشاء.',
    generalTitle: 'قاعدة الدقيقتين للإنتاجية',
    generalFact:
      'تشير أبحاث إدارة الوقت إلى أن أي مهمة تستغرق أقل من دقيقتين يُفضل إنجازها فوراً بدلاً من تأجيلها، لأن عبء تذكّرها لاحقاً يستهلك طاقة ذهنية أكبر من تنفيذها.',
  },
  {
    id: 'zad-2',
    dua: 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ.',
    duaSource: 'سورة البقرة · الآية ٢٠١',
    religiousTitle: 'بركة البكور',
    religiousFact:
      'دعا النبي ﷺ لأمته بالبركة في البكور، فالأعمال والعبادات والمذاكرة التي تبدأ بعد صلاة الفجر تشهد صفاءً ذهنياً وتوفيقاً استثنائياً طوال اليوم.',
    generalTitle: 'لماذا ينظّم الضوء الأزرق ساعتنا البيولوجية؟',
    generalFact:
      'التعرض لضوء النهار الطبيعي في الصباح الباكر يضبط إفراز هرمون الكورتيزول للتركيز، ويهيئ الدماغ لإفراز الميلاتونين ليلاً في موعده لنومٍ أعمق وأكثر راحة.',
  },
  {
    id: 'zad-3',
    dua: 'اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ.',
    duaSource: 'وصية نبوية لمعاذ بن جبل',
    religiousTitle: 'صيام الأيام البيض',
    religiousFact:
      'صيام ثلاثة أيام من كل شهر هجري — وأفضلها الأيام البيض (١٣ و١٤ و١٥) — يعدل صيام الدهر كله، لأن الحسنة بعشر أمثالها.',
    generalTitle: 'تقنية التركيز العميق (25/5)',
    generalFact:
      'العمل المتواصل لمدة ٢٥ دقيقة متبوعاً باستراحة قصيرة لمدة ٥ دقائق يمنع الإرهاق المعرفي، ويرفع جودة الاستيعاب بنسبة ملحوظة مقارنة بالساعات الطويلة المتصلة.',
  },
  {
    id: 'zad-4',
    dua: 'يَا حَيُّ يَا قَيُّومُ بِرَحْمَتِكَ أَسْتَغِيثُ، أَصْلِحْ لِي شَأْنِي كُلَّهُ وَلَا تَكِلْنِي إِلَى نَفْسِي طَرْفَةَ عَيْنٍ.',
    duaSource: 'دعاء الكرب والتفويض',
    religiousTitle: 'الباقيات الصالحات',
    religiousFact:
      '«سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ» أحب الكلام إلى الله وأثقله في الميزان، وتغرس لصاحبها نخيلاً في الجنة مع كل تسبيحة.',
    generalTitle: 'تأثير التدوين الورقي والرقمي على الذاكرة',
    generalFact:
      'تدوين المهام والأهداف بوضوح يرفع احتمالية إنجازها بأكثر من ٤٠٪، لأنه يحوّل الفكرة الضبابية في الذهن إلى التزام بصري محدد قابل للتنفيذ.',
  },
  {
    id: 'zad-5',
    dua: 'اللَّهُمَّ اجْعَلْ خَيْرَ عُمُرِي آخِرَهُ، وَخَيْرَ عَمَلِي خَوَاتِيمَهُ، وَخَيْرَ أَيَّامِي يَوْمَ أَلْقَاكَ فِيهِ.',
    duaSource: 'من جوامع الدعاء المأثور',
    religiousTitle: 'الاثنين والخميس',
    religiousFact:
      'تُعرض أعمال العباد على الله تعالى يومي الاثنين والخميس، وكان النبي ﷺ يتحرى صيامهما ويحب أن يُعرض عمله وهو صائم.',
    generalTitle: 'أهمية شرب الماء لوظائف الدماغ',
    generalFact:
      'حتى الجفاف البسيط بنسبة ١٪ إلى ٢٪ من وزن الجسم قد يسبب تراجعاً في التركيز والمزاج؛ لذا يساعد شرب كوب ماء بانتظام بين المهام على حفظ النشاط الذهني.',
  },
];

export function getFastingReminderInfo(
  date: Date = new Date(),
  overrideHijriDay?: number,
  overrideWeekday?: number
): FastingReminderInfo {
  let hijriDay = overrideHijriDay ?? 1;
  let hijriDateFormatted = '';

  try {
    const arFmt = new Intl.DateTimeFormat('ar-EG-u-ca-islamic-umalqura', {
      timeZone: 'Africa/Cairo',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    hijriDateFormatted = arFmt.format(date);

    if (overrideHijriDay === undefined) {
      const enParts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
        timeZone: 'Africa/Cairo',
        day: 'numeric',
      }).formatToParts(date);
      const parsedDay = Number(enParts.find((p) => p.type === 'day')?.value ?? 1);
      if (!Number.isNaN(parsedDay) && parsedDay >= 1 && parsedDay <= 30) {
        hijriDay = parsedDay;
      }
    }
  } catch {
    hijriDateFormatted = 'التقويم الهجري';
  }

  let weekday = overrideWeekday;
  if (weekday === undefined) {
    try {
      const wd = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Africa/Cairo',
        weekday: 'short',
      }).format(date);
      const map: Record<string, number> = {
        Sun: 0,
        Mon: 1,
        Tue: 2,
        Wed: 3,
        Thu: 4,
        Fri: 5,
        Sat: 6,
      };
      weekday = map[wd] ?? date.getDay();
    } catch {
      weekday = date.getDay();
    }
  }

  const isMonday = weekday === 1;
  const isThursday = weekday === 4;
  const isMondayOrThursday = isMonday || isThursday;
  const isWhiteDay = hijriDay === 13 || hijriDay === 14 || hijriDay === 15;

  let todayStatusLabel = 'يوم عادي — استعد لصيام السنن القادمة';
  if (isMonday && isWhiteDay) {
    todayStatusLabel = 'اليوم الاثنين ومن الأيام البيض — فضل مضاعف للصيام';
  } else if (isThursday && isWhiteDay) {
    todayStatusLabel = 'اليوم الخميس ومن الأيام البيض — فضل مضاعف للصيام';
  } else if (isMonday) {
    todayStatusLabel = 'اليوم الاثنين — من أيام عرض الأعمال وصيام السنة';
  } else if (isThursday) {
    todayStatusLabel = 'اليوم الخميس — من أيام عرض الأعمال وصيام السنة';
  } else if (isWhiteDay) {
    todayStatusLabel = `اليوم ${hijriDay} هجرياً — من الأيام البيض المباركة`;
  }

  let upcomingTip = 'تذكير: صيام الاثنين والخميس، والأيام البيض (١٣، ١٤، ١٥) من كل شهر هجري.';
  if (hijriDay >= 10 && hijriDay < 13) {
    const daysToWhite = 13 - hijriDay;
    upcomingTip = `الأيام البيض تبدأ بعد ${daysToWhite} ${daysToWhite === 1 ? 'يوم' : 'أيام'} (١٣، ١٤، ١٥ هـ).`;
  } else if (weekday === 0) {
    upcomingTip = 'غداً الاثنين — فرصة جميلة لصيام السنة وتجديد النية.';
  } else if (weekday === 3) {
    upcomingTip = 'غداً الخميس — فرصة جميلة لصيام السنة وتجديد النية.';
  }

  return {
    hijriDateFormatted,
    hijriDay,
    isMondayOrThursday,
    isWhiteDay,
    todayStatusLabel,
    upcomingTip,
  };
}

export function getNextZadIndex(currentIndex: number, total: number): number {
  if (total <= 1) return 0;
  return (currentIndex + 1) % total;
}
