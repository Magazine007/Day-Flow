export type EgyptCityId = 'cairo' | 'suez';

export type PrayerId = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export interface CityConfig {
  id: EgyptCityId;
  nameAr: string;
  regionAr: string;
  latitude: number;
  longitude: number;
}

export interface PrayerTimeEntry {
  id: PrayerId;
  nameAr: string;
  time24: string;
  time12Ar: string;
  minutesFromMidnight: number;
}

export interface NextPrayerInfo {
  prayer: PrayerTimeEntry;
  isTomorrow: boolean;
  secondsRemaining: number;
  formattedCountdown: string;
}

export interface GreetingAndZikr {
  periodId: 'fajr' | 'morning' | 'afternoon' | 'evening' | 'night';
  greeting: string;
  subtitle: string;
  orbAccent: 'cyan' | 'gold';
  azkar: Array<{
    text: string;
    reference: string;
  }>;
}

export const EGYPT_CITIES: Record<EgyptCityId, CityConfig> = {
  cairo: {
    id: 'cairo',
    nameAr: 'القاهرة',
    regionAr: 'توقيت مصر الرسمي',
    latitude: 30.0444,
    longitude: 31.2357,
  },
  suez: {
    id: 'suez',
    nameAr: 'السويس',
    regionAr: 'توقيت مصر الرسمي',
    latitude: 29.9668,
    longitude: 32.5498,
  },
};

const PRAYER_NAMES_AR: Record<PrayerId, string> = {
  fajr: 'الفجر',
  dhuhr: 'الظهر',
  asr: 'العصر',
  maghrib: 'المغرب',
  isha: 'العشاء',
};

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

function sinDeg(deg: number): number {
  return Math.sin(deg * DEG_TO_RAD);
}

function cosDeg(deg: number): number {
  return Math.cos(deg * DEG_TO_RAD);
}

function tanDeg(deg: number): number {
  return Math.tan(deg * DEG_TO_RAD);
}

function arcsinDeg(val: number): number {
  return Math.asin(Math.max(-1, Math.min(1, val))) * RAD_TO_DEG;
}

function arccosDeg(val: number): number {
  return Math.acos(Math.max(-1, Math.min(1, val))) * RAD_TO_DEG;
}

function arccotDeg(val: number): number {
  return Math.atan(1 / val) * RAD_TO_DEG;
}

function fixAngle(angle: number): number {
  let a = angle - 360 * Math.floor(angle / 360);
  if (a < 0) a += 360;
  return a;
}

function fixHour(hour: number): number {
  let h = hour - 24 * Math.floor(hour / 24);
  if (h < 0) h += 24;
  return h;
}

function toJulianDate(year: number, month: number, day: number): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + B - 1524.5;
}

/**
 * Determine Egypt standard or daylight saving UTC offset (+2 standard, +3 from last Friday of April to last Thursday of October).
 */
export function getEgyptUtcOffsetHours(date: Date): number {
  const year = date.getFullYear();
  const month = date.getMonth(); // 0-indexed: April = 3, October = 9
  const day = date.getDate();

  // Find last Friday of April
  const aprilLast = new Date(year, 3, 30);
  const lastFridayApril = 30 - ((aprilLast.getDay() + 2) % 7);

  // Find last Thursday of October
  const octLast = new Date(year, 9, 31);
  const lastThursdayOct = 31 - ((octLast.getDay() + 3) % 7);

  const afterStart = month > 3 || (month === 3 && day >= lastFridayApril);
  const beforeEnd = month < 9 || (month === 9 && day <= lastThursdayOct);

  return afterStart && beforeEnd ? 3 : 2;
}

/**
 * Get current wall-clock Date in Africa/Cairo timezone regardless of user device timezone.
 */
export function getEgyptWallClockNow(referenceDate: Date = new Date()): {
  year: number;
  month: number;
  day: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalSeconds: number;
  dateKey: string;
} {
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Cairo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    const parts = formatter.formatToParts(referenceDate);
    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
    const year = get('year');
    const month = get('month');
    const day = get('day');
    const rawHour = get('hour');
    const hours = rawHour === 24 ? 0 : rawHour;
    const minutes = get('minute');
    const seconds = get('second');
    const dateKey = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return {
      year,
      month,
      day,
      hours,
      minutes,
      seconds,
      totalSeconds: hours * 3600 + minutes * 60 + seconds,
      dateKey,
    };
  } catch {
    const hours = referenceDate.getHours();
    const minutes = referenceDate.getMinutes();
    const seconds = referenceDate.getSeconds();
    const year = referenceDate.getFullYear();
    const month = referenceDate.getMonth() + 1;
    const day = referenceDate.getDate();
    return {
      year,
      month,
      day,
      hours,
      minutes,
      seconds,
      totalSeconds: hours * 3600 + minutes * 60 + seconds,
      dateKey: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    };
  }
}

export function formatMinutesTo24(totalMinutes: number): string {
  const normalized = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatMinutesTo12Ar(totalMinutes: number): string {
  const normalized = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h24 = Math.floor(normalized / 60);
  const m = normalized % 60;
  const period = h24 >= 12 ? 'م' : 'ص';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`;
}

/**
 * Calculates the 5 daily prayer times using the Egyptian General Authority of Survey parameters:
 * Fajr angle: 19.5°, Isha angle: 17.5°, Asr: Shafi/Standard (shadow = 1 + tan|lat - decl|).
 */
export function calculateEgyptPrayerTimes(
  cityId: EgyptCityId,
  year: number,
  month: number,
  day: number,
  utcOffsetHours?: number
): PrayerTimeEntry[] {
  const city = EGYPT_CITIES[cityId];
  const offset = utcOffsetHours ?? getEgyptUtcOffsetHours(new Date(year, month - 1, day));
  const jd = toJulianDate(year, month, day) - city.longitude / (15 * 24);

  const sunPosition = (julianDay: number) => {
    const D = julianDay - 2451545.0;
    const g = fixAngle(357.529 + 0.98560028 * D);
    const q = fixAngle(280.459 + 0.98564736 * D);
    const L = fixAngle(q + 1.915 * sinDeg(g) + 0.02 * sinDeg(2 * g));
    const e = 23.439 - 0.00000036 * D;
    const RA = (Math.atan2(cosDeg(e) * sinDeg(L), cosDeg(L)) * RAD_TO_DEG) / 15;
    const decl = arcsinDeg(sinDeg(e) * sinDeg(L));
    const eqt = q / 15 - fixHour(RA);
    return { decl, eqt };
  };

  const computeMidDay = (t: number) => {
    const { eqt } = sunPosition(jd + t);
    return fixHour(12 - eqt);
  };

  const computeSunAngleTime = (angle: number, t: number, direction: 'ccw' | 'cw') => {
    const { decl } = sunPosition(jd + t);
    const noon = computeMidDay(t);
    const numerator = -sinDeg(angle) - sinDeg(decl) * sinDeg(city.latitude);
    const denominator = cosDeg(decl) * cosDeg(city.latitude);
    const hourAngle = arccosDeg(numerator / denominator) / 15;
    return noon + (direction === 'ccw' ? -hourAngle : hourAngle);
  };

  const computeAsrTime = (t: number) => {
    const { decl } = sunPosition(jd + t);
    const noon = computeMidDay(t);
    const angle = -arccotDeg(1 + tanDeg(Math.abs(city.latitude - decl)));
    const numerator = -sinDeg(angle) - sinDeg(decl) * sinDeg(city.latitude);
    const denominator = cosDeg(decl) * cosDeg(city.latitude);
    const hourAngle = arccosDeg(numerator / denominator) / 15;
    return noon + hourAngle;
  };

  // Iterative precision pass (2 passes)
  let fajrH = computeSunAngleTime(19.5, 5 / 24, 'ccw');
  let dhuhrH = computeMidDay(12 / 24);
  let asrH = computeAsrTime(15 / 24);
  let maghribH = computeSunAngleTime(0.833, 18 / 24, 'cw');
  let ishaH = computeSunAngleTime(17.5, 19.5 / 24, 'cw');

  fajrH = computeSunAngleTime(19.5, fajrH / 24, 'ccw');
  dhuhrH = computeMidDay(dhuhrH / 24);
  asrH = computeAsrTime(asrH / 24);
  maghribH = computeSunAngleTime(0.833, maghribH / 24, 'cw');
  ishaH = computeSunAngleTime(17.5, ishaH / 24, 'cw');

  const tzAdjust = offset - city.longitude / 15;
  const rawHours: Array<{ id: PrayerId; h: number }> = [
    { id: 'fajr', h: fajrH + tzAdjust },
    { id: 'dhuhr', h: dhuhrH + tzAdjust + 1 / 60 }, // +1 min safety
    { id: 'asr', h: asrH + tzAdjust },
    { id: 'maghrib', h: maghribH + tzAdjust + 1 / 60 },
    { id: 'isha', h: ishaH + tzAdjust },
  ];

  return rawHours.map(({ id, h }) => {
    const minutesFromMidnight = Math.round(fixHour(h) * 60);
    return {
      id,
      nameAr: PRAYER_NAMES_AR[id],
      time24: formatMinutesTo24(minutesFromMidnight),
      time12Ar: formatMinutesTo12Ar(minutesFromMidnight),
      minutesFromMidnight,
    };
  });
}

export function formatCountdownSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function getNextPrayerInfo(
  prayers: PrayerTimeEntry[],
  currentSecondsFromMidnight: number
): NextPrayerInfo {
  for (const prayer of prayers) {
    const prayerSeconds = prayer.minutesFromMidnight * 60;
    if (prayerSeconds > currentSecondsFromMidnight) {
      const remaining = prayerSeconds - currentSecondsFromMidnight;
      return {
        prayer,
        isTomorrow: false,
        secondsRemaining: remaining,
        formattedCountdown: formatCountdownSeconds(remaining),
      };
    }
  }

  // After Isha -> countdown to tomorrow's Fajr
  const fajr = prayers[0];
  const remaining = 86400 - currentSecondsFromMidnight + fajr.minutesFromMidnight * 60;
  return {
    prayer: fajr,
    isTomorrow: true,
    secondsRemaining: remaining,
    formattedCountdown: formatCountdownSeconds(remaining),
  };
}

export function getGreetingAndZikr(hours: number): GreetingAndZikr {
  if (hours >= 3 && hours < 6) {
    return {
      periodId: 'fajr',
      greeting: 'تقبّل الله فجرك وطاعتك',
      subtitle: 'ساعات السَّحَر وبداية الفجر تفيض بالسكينة والبركة',
      orbAccent: 'cyan',
      azkar: [
        {
          text: 'أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ',
          reference: 'أذكار الصباح',
        },
        {
          text: 'اللَّهُمَّ بِكَ أَصْبَحْنَا، وَبِكَ أَمْسَيْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ النُّشُورُ',
          reference: 'دعاء الاستيقاظ',
        },
        {
          text: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْمًا نَافِعًا، وَرِزْقًا طَيِّبًا، وَعَمَلًا مُتَقَبَّلًا',
          reference: 'بعد الفجر',
        },
      ],
    };
  }
  if (hours >= 6 && hours < 12) {
    return {
      periodId: 'morning',
      greeting: 'صباح الخير والهمّة',
      subtitle: 'ابدأ يومك بنية صادقة وخطوات منظمة نحو أهدافك',
      orbAccent: 'gold',
      azkar: [
        {
          text: 'حَسْبِيَ اللَّهُ لَا إِلَهَ إِلَّا هُوَ عَلَيْهِ تَوَكَّلْتُ وَهُوَ رَبُّ الْعَرْشِ الْعَظِيمِ',
          reference: 'أذكار الصباح',
        },
        {
          text: 'يَا حَيُّ يَا قَيُّومُ بِرَحْمَتِكَ أَسْتَغِيثُ، أَصْلِحْ لِي شَأْنِي كُلَّهُ وَلَا تَكِلْنِي إِلَى نَفْسِي طَرْفَةَ عَيْنٍ',
          reference: 'دعاء التوكل',
        },
        {
          text: 'رَضِيتُ بِاللَّهِ رَبًّا، وَبِالْإِسْلَامِ دِينًا، وَبِمُحَمَّدٍ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ نَبِيًّا',
          reference: 'أذكار الصباح',
        },
      ],
    };
  }
  if (hours >= 12 && hours < 17) {
    return {
      periodId: 'afternoon',
      greeting: 'طاب ظهيرتك بالإنجاز',
      subtitle: 'جدّد نشاطك بذكر الله واستكمل مهامك بتوازن وهدوء',
      orbAccent: 'gold',
      azkar: [
        {
          text: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، عَدَدَ خَلْقِهِ، وَرِضَا نَفْسِهِ، وَزِنَةَ عَرْشِهِ، وَمِدَادَ كَلِمَاتِهِ',
          reference: 'تسبيح',
        },
        {
          text: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ الْعَلِيِّ الْعَظِيمِ',
          reference: 'كنز من كنوز الجنة',
        },
        {
          text: 'اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ',
          reference: 'دعاء مأثور',
        },
      ],
    };
  }
  if (hours >= 17 && hours < 20) {
    return {
      periodId: 'evening',
      greeting: 'مساء السكينة والرضا',
      subtitle: 'اختم أعمال نهارك بحمد الله واحتسب كل جهد بذلته',
      orbAccent: 'cyan',
      azkar: [
        {
          text: 'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ',
          reference: 'أذكار المساء',
        },
        {
          text: 'اللَّهُمَّ مَا أَمْسَى بِي مِنْ نِعْمَةٍ أَوْ بِأَحَدٍ مِنْ خَلْقِكَ فَمِنْكَ وَحْدَكَ لَا شَرِيكَ لَكَ، فَلَكَ الْحَمْدُ وَلَكَ الشُّكْرُ',
          reference: 'أذكار المساء',
        },
        {
          text: 'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ',
          reference: 'حصن المسلم',
        },
      ],
    };
  }
  return {
    periodId: 'night',
    greeting: 'ليلة هادئة ومباركة',
    subtitle: 'أرح قلبك بالذكر وراجع حصاد يومك قبل النوم',
    orbAccent: 'cyan',
    azkar: [
      {
        text: 'بِاسْمِكَ رَبِّي وَضَعْتُ جَنْبِي، وَبِكَ أَرْفَعُهُ، فَإِنْ أَمْسَكْتَ نَفْسِي فَارْحَمْهَا، وَإِنْ أَرْسَلْتَهَا فَاحْفَظْهَا',
        reference: 'أذكار النوم',
      },
      {
        text: 'اللَّهُمَّ قِنِي عَذَابَكَ يَوْمَ تَبْعَثُ عِبَادَكَ',
        reference: 'دعاء قبل النوم',
      },
      {
        text: 'سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ',
        reference: 'الباقيات الصالحات',
      },
    ],
  };
}
