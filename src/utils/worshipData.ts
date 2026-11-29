export interface TasbihPhrase {
  id: string;
  text: string;
  target: number;
}

export interface ZikrItem {
  id: string;
  text: string;
  reference: string;
  targetCount: number;
}

export interface RawatibItem {
  id: string;
  title: string;
  rakaat: number;
  timing: string;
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
  { id: 'subhanallah', text: 'سُبْحَانَ اللَّهِ', target: 33 },
  { id: 'alhamdulillah', text: 'الْحَمْدُ لِلَّهِ', target: 33 },
  { id: 'allahuakbar', text: 'اللَّهُ أَكْبَرُ', target: 33 },
  { id: 'lailahaillallah', text: 'لَا إِلَهَ إِلَّا اللَّهُ', target: 33 },
  { id: 'istighfar', text: 'أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ', target: 100 },
];

export const MORNING_AZKAR: ZikrItem[] = [
  {
    id: 'm1',
    text: 'أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ',
    reference: 'أذكار الصباح',
    targetCount: 1,
  },
  {
    id: 'm2',
    text: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ: عَدَدَ خَلْقِهِ، وَرِضَا نَفْسِهِ، وَزِنَةَ عَرْشِهِ، وَمِدَادَ كَلِمَاتِهِ',
    reference: 'صحيح مسلم',
    targetCount: 3,
  },
  {
    id: 'm3',
    text: 'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ',
    reference: 'أبو داود والترمذي',
    targetCount: 3,
  },
  {
    id: 'm4',
    text: 'رَضِيتُ بِاللَّهِ رَبًّا، وَبِالْإِسْلَامِ دِينًا، وَبِمُحَمَّدٍ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ نَبِيًّا',
    reference: 'أبو داود',
    targetCount: 3,
  },
];

export const EVENING_AZKAR: ZikrItem[] = [
  {
    id: 'e1',
    text: 'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ',
    reference: 'أذكار المساء',
    targetCount: 1,
  },
  {
    id: 'e2',
    text: 'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ',
    reference: 'صحيح مسلم',
    targetCount: 3,
  },
  {
    id: 'e3',
    text: 'حَسْبِيَ اللَّهُ لَا إِلَهَ إِلَّا هُوَ عَلَيْهِ تَوَكَّلْتُ وَهُوَ رَبُّ الْعَرْشِ الْعَظِيمِ',
    reference: 'أبو داود',
    targetCount: 7,
  },
  {
    id: 'e4',
    text: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ',
    reference: 'ابن ماجه',
    targetCount: 1,
  },
];

export const RAWATIB_LIST: RawatibItem[] = [
  { id: 'r-fajr-pre', title: 'سنة الفجر القبلية', rakaat: 2, timing: 'قبل الفجر' },
  { id: 'r-dhuhr-pre', title: 'سنة الظهر القبلية', rakaat: 4, timing: 'قبل الظهر (مثنى مثنى)' },
  { id: 'r-dhuhr-post', title: 'سنة الظهر البعدية', rakaat: 2, timing: 'بعد الظهر' },
  { id: 'r-maghrib-post', title: 'سنة المغرب البعدية', rakaat: 2, timing: 'بعد المغرب' },
  { id: 'r-isha-post', title: 'سنة العشاء البعدية', rakaat: 2, timing: 'بعد العشاء' },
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
