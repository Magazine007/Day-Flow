export type AppLanguage = 'ar' | 'en';

export const APP_LANGUAGE_STORAGE_KEY = 'dayflow_lang_v1';

export function readStoredLanguage(): AppLanguage {
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(APP_LANGUAGE_STORAGE_KEY);
      if (saved === 'en' || saved === 'ar') return saved;
    }
  } catch {
    // Ignore storage read issues
  }
  return 'ar';
}

export function persistStoredLanguage(lang: AppLanguage): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(APP_LANGUAGE_STORAGE_KEY, lang);
    }
  } catch {
    // Ignore storage write issues
  }
}

export interface DayFlowTranslations {
  dir: 'rtl' | 'ltr';
  nav: {
    home: string;
    homeFull: string;
    planning: string;
    planningFull: string;
    worship: string;
    worshipFull: string;
    zad: string;
    zadFull: string;
  };
  header: {
    addTask: string;
    quranShort: string;
    quranFull: string;
    langToggleLabel: string;
  };
  hub: {
    worshipTitle: string;
    worshipDesc: string;
    openWorship: string;
    quranTitle: string;
    quranDesc: string;
    openQuranDrawer: string;
    playSurahNow: string;
    pauseSurah: string;
    resumeSurah: string;
    goalsTitle: string;
    goalsDesc: string;
    openGoals: string;
    openRecovery: string;
    quickShortcuts: {
      azkar: string;
      tasbih: string;
      qiyam: string;
      quranPlans: string;
      spiritual: string;
    };
  };
}

const AR_STRINGS: DayFlowTranslations = {
  dir: 'rtl',
  nav: {
    home: 'الرئيسية',
    homeFull: 'الرئيسية ولوحة اليوم',
    planning: 'التخطيط',
    planningFull: 'التخطيط والأهداف',
    worship: 'العبادات',
    worshipFull: 'العبادات والروحانيات',
    zad: 'زاد اليوم',
    zadFull: 'زاد اليوم ومركز الاسترداد',
  },
  header: {
    addTask: 'إضافة مهمة',
    quranShort: 'القرآن',
    quranFull: 'القرآن الكريم',
    langToggleLabel: 'EN',
  },
  hub: {
    worshipTitle: 'مركز العبادات والروحانيات',
    worshipDesc: 'وصول مباشر إلى الأذكار والتسبيح والقيام وخطط القرآن والصوتيات',
    openWorship: 'فتح المركز الكامل',
    quranTitle: 'المشغل القرآني العام',
    quranDesc: 'تلاوة متواصلة ب٧ قراء مصريين و١١٤ سورة في كل صفحات التطبيق',
    openQuranDrawer: 'السور والقراء',
    playSurahNow: 'تشغيل التلاوة',
    pauseSurah: 'إيقاف مؤقت',
    resumeSurah: 'استئناف',
    goalsTitle: 'الأهداف ومركز الاسترداد',
    goalsDesc: 'حفظ النسخة الأصلية الثابتة ومتابعة الخطط البديلة عند التأخير',
    openGoals: 'خطة الأهداف',
    openRecovery: 'مركز الاسترداد',
    quickShortcuts: {
      azkar: 'الأذكار',
      tasbih: 'التسبيح',
      qiyam: 'القيام',
      quranPlans: 'حفظ القرآن',
      spiritual: 'الابتهالات',
    },
  },
};

const EN_STRINGS: DayFlowTranslations = {
  dir: 'ltr',
  nav: {
    home: 'Home',
    homeFull: 'Daily Overview & Tasks',
    planning: 'Planning',
    planningFull: 'Planning & Goals',
    worship: 'Worship',
    worshipFull: 'Worship & Spirituality Center',
    zad: 'Zad & Recovery',
    zadFull: 'Daily Zad & Recovery Center',
  },
  header: {
    addTask: 'Add Task',
    quranShort: 'Quran',
    quranFull: 'Global Quran Player',
    langToggleLabel: 'عربي',
  },
  hub: {
    worshipTitle: 'Worship & Spirituality Center',
    worshipDesc: 'Direct jump to Azkar, Tasbih, Qiyam, Quran Plans, and Spiritual Audio',
    openWorship: 'Open Full Center',
    quranTitle: 'Global Quran Player',
    quranDesc: 'Continuous recitation across 7 Egyptian reciters & 114 surahs',
    openQuranDrawer: 'Surahs & Reciters',
    playSurahNow: 'Play Recitation',
    pauseSurah: 'Pause',
    resumeSurah: 'Resume',
    goalsTitle: 'Goals & Recovery Center',
    goalsDesc: 'Immutable Original Plan snapshots & realistic overdue recovery plans',
    openGoals: 'Goal Plans',
    openRecovery: 'Recovery Center',
    quickShortcuts: {
      azkar: 'Azkar',
      tasbih: 'Tasbih',
      qiyam: 'Qiyam',
      quranPlans: 'Quran Plans',
      spiritual: 'Spiritual Audio',
    },
  },
};

export function getTranslations(lang: AppLanguage): DayFlowTranslations {
  return lang === 'en' ? EN_STRINGS : AR_STRINGS;
}
