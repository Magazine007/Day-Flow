export type EgyptCityId = 'cairo' | 'suez';

export type PrayerId = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
export type PrayerScheduleId = PrayerId | 'sunrise';

export type CalculationMethodId = 'egypt' | 'mwl' | 'isna' | 'umm_al_qura' | 'karachi';
export type AsrJuristicMethod = 'shafi' | 'hanafi';

export interface CityConfig {
  id: string;
  nameAr: string;
  countryAr: string;
  regionAr: string;
  latitude: number;
  longitude: number;
  timeZone: string;
  defaultMethodId: CalculationMethodId;
}

export type PrayerLocationConfig =
  | {
      mode: 'city';
      cityId: string;
    }
  | {
      mode: 'gps';
      latitude: number;
      longitude: number;
      timeZone: string;
      labelAr: string;
      nearestCityId?: string;
    };

export interface CalculationMethodConfig {
  id: CalculationMethodId;
  nameAr: string;
  authorityAr: string;
  fajrAngle: number;
  ishaAngle?: number;
  ishaFixedMinutesAfterMaghrib?: number;
  notesAr: string;
}

export interface PrayerTimeEntry {
  id: PrayerScheduleId;
  nameAr: string;
  time24: string;
  time12Ar: string;
  minutesFromMidnight: number;
  isObligatoryPrayer: boolean;
}

export interface NextPrayerInfo {
  prayer: PrayerTimeEntry;
  isTomorrow: boolean;
  secondsRemaining: number;
  formattedCountdown: string;
}

export interface WallClockNow {
  year: number;
  month: number;
  day: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalSeconds: number;
  dateKey: string;
  timeZone: string;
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

export const CALCULATION_METHODS: Record<CalculationMethodId, CalculationMethodConfig> = {
  egypt: {
    id: 'egypt',
    nameAr: 'الهيئة المصرية العامة للمساحة',
    authorityAr: 'الهيئة المصرية العامة للمساحة (19.5° / 17.5°)',
    fajrAngle: 19.5,
    ishaAngle: 17.5,
    notesAr: 'المعتمد رسمياً في مصر ومعظم بلدان شمال أفريقيا وبلاد الشام.',
  },
  umm_al_qura: {
    id: 'umm_al_qura',
    nameAr: 'تقويم أم القرى',
    authorityAr: 'أم القرى — مكة المكرمة (18.5° / 90د)',
    fajrAngle: 18.5,
    ishaFixedMinutesAfterMaghrib: 90,
    notesAr: 'المعتمد في المملكة العربية السعودية (العشاء بعد المغرب بـ 90 دقيقة).',
  },
  mwl: {
    id: 'mwl',
    nameAr: 'رابطة العالم الإسلامي',
    authorityAr: 'رابطة العالم الإسلامي (18° / 17°)',
    fajrAngle: 18.0,
    ishaAngle: 17.0,
    notesAr: 'شائع الاستخدام في الخليج والمشرق العربي وأوروبا.',
  },
  isna: {
    id: 'isna',
    nameAr: 'الجمعية الإسلامية بأمريكا الشمالية',
    authorityAr: 'ISNA — أمريكا وكندا (15° / 15°)',
    fajrAngle: 15.0,
    ishaAngle: 15.0,
    notesAr: 'معتمد في الولايات المتحدة الأمريكية وكندا.',
  },
  karachi: {
    id: 'karachi',
    nameAr: 'جامعة العلوم الإسلامية بكراتشي',
    authorityAr: 'كراتشي (18° / 18°)',
    fajrAngle: 18.0,
    ishaAngle: 18.0,
    notesAr: 'معتمد في شبه القارة الهندية وعدد من دول آسيا.',
  },
};

export const CURATED_CITIES: CityConfig[] = [
  {
    id: 'cairo',
    nameAr: 'القاهرة',
    countryAr: 'مصر',
    regionAr: 'مصر · التوقيت الرسمي',
    latitude: 30.0444,
    longitude: 31.2357,
    timeZone: 'Africa/Cairo',
    defaultMethodId: 'egypt',
  },
  {
    id: 'suez',
    nameAr: 'السويس',
    countryAr: 'مصر',
    regionAr: 'مصر · التوقيت الرسمي',
    latitude: 29.9668,
    longitude: 32.5498,
    timeZone: 'Africa/Cairo',
    defaultMethodId: 'egypt',
  },
  {
    id: 'alexandria',
    nameAr: 'الإسكندرية',
    countryAr: 'مصر',
    regionAr: 'مصر · التوقيت الرسمي',
    latitude: 31.2001,
    longitude: 29.9187,
    timeZone: 'Africa/Cairo',
    defaultMethodId: 'egypt',
  },
  {
    id: 'giza',
    nameAr: 'الجيزة',
    countryAr: 'مصر',
    regionAr: 'مصر · التوقيت الرسمي',
    latitude: 30.0131,
    longitude: 31.2089,
    timeZone: 'Africa/Cairo',
    defaultMethodId: 'egypt',
  },
  {
    id: 'mansoura',
    nameAr: 'المنصورة',
    countryAr: 'مصر',
    regionAr: 'مصر · التوقيت الرسمي',
    latitude: 31.0409,
    longitude: 31.3785,
    timeZone: 'Africa/Cairo',
    defaultMethodId: 'egypt',
  },
  {
    id: 'asyut',
    nameAr: 'أسيوط',
    countryAr: 'مصر',
    regionAr: 'مصر · التوقيت الرسمي',
    latitude: 27.181,
    longitude: 31.1837,
    timeZone: 'Africa/Cairo',
    defaultMethodId: 'egypt',
  },
  {
    id: 'aswan',
    nameAr: 'أسوان',
    countryAr: 'مصر',
    regionAr: 'مصر · التوقيت الرسمي',
    latitude: 24.0889,
    longitude: 32.8998,
    timeZone: 'Africa/Cairo',
    defaultMethodId: 'egypt',
  },
  {
    id: 'makkah',
    nameAr: 'مكة المكرمة',
    countryAr: 'السعودية',
    regionAr: 'السعودية · تقويم أم القرى',
    latitude: 21.3891,
    longitude: 39.8579,
    timeZone: 'Asia/Riyadh',
    defaultMethodId: 'umm_al_qura',
  },
  {
    id: 'madinah',
    nameAr: 'المدينة المنورة',
    countryAr: 'السعودية',
    regionAr: 'السعودية · تقويم أم القرى',
    latitude: 24.5247,
    longitude: 39.5692,
    timeZone: 'Asia/Riyadh',
    defaultMethodId: 'umm_al_qura',
  },
  {
    id: 'riyadh',
    nameAr: 'الرياض',
    countryAr: 'السعودية',
    regionAr: 'السعودية · تقويم أم القرى',
    latitude: 24.7136,
    longitude: 46.6753,
    timeZone: 'Asia/Riyadh',
    defaultMethodId: 'umm_al_qura',
  },
  {
    id: 'jeddah',
    nameAr: 'جدة',
    countryAr: 'السعودية',
    regionAr: 'السعودية · تقويم أم القرى',
    latitude: 21.4858,
    longitude: 39.1925,
    timeZone: 'Asia/Riyadh',
    defaultMethodId: 'umm_al_qura',
  },
  {
    id: 'dubai',
    nameAr: 'دبي',
    countryAr: 'الإمارات',
    regionAr: 'الإمارات · التوقيت الرسمي',
    latitude: 25.2048,
    longitude: 55.2708,
    timeZone: 'Asia/Dubai',
    defaultMethodId: 'mwl',
  },
  {
    id: 'abudhabi',
    nameAr: 'أبوظبي',
    countryAr: 'الإمارات',
    regionAr: 'الإمارات · التوقيت الرسمي',
    latitude: 24.4539,
    longitude: 54.3773,
    timeZone: 'Asia/Dubai',
    defaultMethodId: 'mwl',
  },
  {
    id: 'doha',
    nameAr: 'الدوحة',
    countryAr: 'قطر',
    regionAr: 'قطر · التوقيت الرسمي',
    latitude: 25.2854,
    longitude: 51.531,
    timeZone: 'Asia/Qatar',
    defaultMethodId: 'umm_al_qura',
  },
  {
    id: 'kuwait',
    nameAr: 'الكويت',
    countryAr: 'الكويت',
    regionAr: 'الكويت · التوقيت الرسمي',
    latitude: 29.3759,
    longitude: 47.9774,
    timeZone: 'Asia/Kuwait',
    defaultMethodId: 'mwl',
  },
  {
    id: 'amman',
    nameAr: 'عمّان',
    countryAr: 'الأردن',
    regionAr: 'الأردن · التوقيت الرسمي',
    latitude: 31.9454,
    longitude: 35.9284,
    timeZone: 'Asia/Amman',
    defaultMethodId: 'egypt',
  },
  {
    id: 'beirut',
    nameAr: 'بيروت',
    countryAr: 'لبنان',
    regionAr: 'لبنان · التوقيت الرسمي',
    latitude: 33.8938,
    longitude: 35.5018,
    timeZone: 'Asia/Beirut',
    defaultMethodId: 'egypt',
  },
  {
    id: 'baghdad',
    nameAr: 'بغداد',
    countryAr: 'العراق',
    regionAr: 'العراق · التوقيت الرسمي',
    latitude: 33.3152,
    longitude: 44.3661,
    timeZone: 'Asia/Baghdad',
    defaultMethodId: 'egypt',
  },
  {
    id: 'casablanca',
    nameAr: 'الدار البيضاء',
    countryAr: 'المغرب',
    regionAr: 'المغرب · التوقيت الرسمي',
    latitude: 33.5731,
    longitude: -7.5898,
    timeZone: 'Africa/Casablanca',
    defaultMethodId: 'mwl',
  },
  {
    id: 'tunis',
    nameAr: 'تونس',
    countryAr: 'تونس',
    regionAr: 'تونس · التوقيت الرسمي',
    latitude: 36.8065,
    longitude: 10.1815,
    timeZone: 'Africa/Tunis',
    defaultMethodId: 'mwl',
  },
  {
    id: 'istanbul',
    nameAr: 'إسطنبول',
    countryAr: 'تركيا',
    regionAr: 'تركيا · التوقيت الرسمي',
    latitude: 41.0082,
    longitude: 28.9784,
    timeZone: 'Europe/Istanbul',
    defaultMethodId: 'mwl',
  },
  {
    id: 'london',
    nameAr: 'لندن',
    countryAr: 'المملكة المتحدة',
    regionAr: 'توقيت غرينتش / الصيفي البريطاني',
    latitude: 51.5074,
    longitude: -0.1278,
    timeZone: 'Europe/London',
    defaultMethodId: 'mwl',
  },
];

export const CITIES_BY_ID: Record<string, CityConfig> = Object.fromEntries(
  CURATED_CITIES.map((city) => [city.id, city])
);

export const EGYPT_CITIES: Record<EgyptCityId, CityConfig> = {
  cairo: CITIES_BY_ID.cairo,
  suez: CITIES_BY_ID.suez,
};

export const PRAYER_SCHEDULE_NAMES_AR: Record<PrayerScheduleId, string> = {
  fajr: 'الفجر',
  sunrise: 'الشروق',
  dhuhr: 'الظهر',
  asr: 'العصر',
  maghrib: 'المغرب',
  isha: 'العشاء',
};

export const OBLIGATORY_PRAYER_IDS: PrayerId[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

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

function extractClockParts(referenceDate: Date, timeZone: string): {
  year: number;
  month: number;
  day: number;
  hours: number;
  minutes: number;
  seconds: number;
} | null {
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone,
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
    const rawHour = get('hour');
    return {
      year: get('year'),
      month: get('month'),
      day: get('day'),
      hours: rawHour === 24 ? 0 : rawHour,
      minutes: get('minute'),
      seconds: get('second'),
    };
  } catch {
    return null;
  }
}

/**
 * Computes the accurate UTC offset in hours (including automatic DST) for any valid IANA timezone
 * on the given reference instant using standard Intl timezone data.
 */
export function getTimeZoneUtcOffsetHours(timeZone: string, referenceDate: Date = new Date()): number {
  const localParts = extractClockParts(referenceDate, timeZone);
  const utcParts = extractClockParts(referenceDate, 'UTC');
  if (localParts && utcParts) {
    const localUtcMs = Date.UTC(
      localParts.year,
      localParts.month - 1,
      localParts.day,
      localParts.hours,
      localParts.minutes,
      0
    );
    const baseUtcMs = Date.UTC(
      utcParts.year,
      utcParts.month - 1,
      utcParts.day,
      utcParts.hours,
      utcParts.minutes,
      0
    );
    const diffMinutes = Math.round((localUtcMs - baseUtcMs) / 60000);
    return diffMinutes / 60;
  }
  return -referenceDate.getTimezoneOffset() / 60;
}

/**
 * Determine Egypt standard or daylight saving UTC offset (+2 standard, +3 from last Friday of April to last Thursday of October).
 */
export function getEgyptUtcOffsetHours(date: Date): number {
  const year = date.getFullYear();
  const month = date.getMonth();
  const day = date.getDate();

  const aprilLast = new Date(year, 3, 30);
  const lastFridayApril = 30 - ((aprilLast.getDay() + 2) % 7);

  const octLast = new Date(year, 9, 31);
  const lastThursdayOct = 31 - ((octLast.getDay() + 3) % 7);

  const afterStart = month > 3 || (month === 3 && day >= lastFridayApril);
  const beforeEnd = month < 9 || (month === 9 && day <= lastThursdayOct);

  return afterStart && beforeEnd ? 3 : 2;
}

/**
 * Get current wall-clock components in any IANA timezone (DST-aware).
 */
export function getWallClockNow(
  timeZone: string = 'Africa/Cairo',
  referenceDate: Date = new Date()
): WallClockNow {
  const parts = extractClockParts(referenceDate, timeZone);
  if (parts) {
    const dateKey = `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`;
    return {
      ...parts,
      totalSeconds: parts.hours * 3600 + parts.minutes * 60 + parts.seconds,
      dateKey,
      timeZone,
    };
  }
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
    timeZone,
  };
}

/**
 * Get current wall-clock Date in Africa/Cairo timezone regardless of user device timezone.
 */
export function getEgyptWallClockNow(referenceDate: Date = new Date()): WallClockNow {
  return getWallClockNow('Africa/Cairo', referenceDate);
}

export function getCityById(cityId: string): CityConfig {
  return CITIES_BY_ID[cityId] ?? CITIES_BY_ID.cairo;
}

export function findNearestCuratedCity(latitude: number, longitude: number): {
  city: CityConfig;
  distanceKm: number;
} {
  let bestCity = CITIES_BY_ID.cairo;
  let bestDist = Number.POSITIVE_INFINITY;

  const toRad = (d: number) => (d * Math.PI) / 180;
  for (const city of CURATED_CITIES) {
    const dLat = toRad(city.latitude - latitude);
    const dLon = toRad(city.longitude - longitude);
    const lat1 = toRad(latitude);
    const lat2 = toRad(city.latitude);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const distKm = 6371 * c;
    if (distKm < bestDist) {
      bestDist = distKm;
      bestCity = city;
    }
  }

  return { city: bestCity, distanceKm: bestDist };
}

export function resolveLocationMeta(location: PrayerLocationConfig): {
  mode: 'city' | 'gps';
  latitude: number;
  longitude: number;
  timeZone: string;
  displayNameAr: string;
  regionAr: string;
  defaultMethodId: CalculationMethodId;
} {
  if (location.mode === 'city') {
    const city = getCityById(location.cityId);
    return {
      mode: 'city',
      latitude: city.latitude,
      longitude: city.longitude,
      timeZone: city.timeZone,
      displayNameAr: city.nameAr,
      regionAr: city.regionAr,
      defaultMethodId: city.defaultMethodId,
    };
  }
  const nearest = findNearestCuratedCity(location.latitude, location.longitude);
  return {
    mode: 'gps',
    latitude: location.latitude,
    longitude: location.longitude,
    timeZone: location.timeZone || nearest.city.timeZone,
    displayNameAr: location.labelAr,
    regionAr:
      nearest.distanceKm <= 120
        ? `موقع GPS · بالقرب من ${nearest.city.nameAr} (${location.timeZone})`
        : `موقع GPS (${location.latitude.toFixed(2)}°، ${location.longitude.toFixed(2)}°) · ${location.timeZone}`,
    defaultMethodId: nearest.city.defaultMethodId,
  };
}

export function buildGpsLocationFromCoords(
  latitude: number,
  longitude: number,
  deviceTimeZone?: string
): PrayerLocationConfig {
  const nearest = findNearestCuratedCity(latitude, longitude);
  let resolvedTz = nearest.city.timeZone;
  if (deviceTimeZone && deviceTimeZone.includes('/')) {
    const deviceOffset = getTimeZoneUtcOffsetHours(deviceTimeZone, new Date());
    const expectedSolarOffset = Math.round(longitude / 15);
    if (Math.abs(deviceOffset - expectedSolarOffset) <= 2.5 || nearest.distanceKm > 450) {
      resolvedTz = deviceTimeZone;
    }
  }
  const labelAr =
    nearest.distanceKm <= 45
      ? `موقعي (${nearest.city.nameAr})`
      : `موقعي (${latitude.toFixed(2)}°، ${longitude.toFixed(2)}°)`;
  return {
    mode: 'gps',
    latitude,
    longitude,
    timeZone: resolvedTz,
    labelAr,
    nearestCityId: nearest.city.id,
  };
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

function computeSolarPrayerTimesRaw(params: {
  latitude: number;
  longitude: number;
  year: number;
  month: number;
  day: number;
  utcOffsetHours: number;
  methodId: CalculationMethodId;
  asrMethod: AsrJuristicMethod;
}): Array<{ id: PrayerScheduleId; minutesFromMidnight: number; isObligatoryPrayer: boolean }> {
  const { latitude, longitude, year, month, day, utcOffsetHours, methodId, asrMethod } = params;
  const method = CALCULATION_METHODS[methodId] ?? CALCULATION_METHODS.egypt;
  const jd = toJulianDate(year, month, day) - longitude / (15 * 24);
  const asrShadowFactor = asrMethod === 'hanafi' ? 2 : 1;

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
    const numerator = -sinDeg(angle) - sinDeg(decl) * sinDeg(latitude);
    const denominator = cosDeg(decl) * cosDeg(latitude);
    const hourAngle = arccosDeg(numerator / denominator) / 15;
    return noon + (direction === 'ccw' ? -hourAngle : hourAngle);
  };

  const computeAsrTime = (t: number) => {
    const { decl } = sunPosition(jd + t);
    const noon = computeMidDay(t);
    const angle = -arccotDeg(asrShadowFactor + tanDeg(Math.abs(latitude - decl)));
    const numerator = -sinDeg(angle) - sinDeg(decl) * sinDeg(latitude);
    const denominator = cosDeg(decl) * cosDeg(latitude);
    const hourAngle = arccosDeg(numerator / denominator) / 15;
    return noon + hourAngle;
  };

  // Iterative precision pass (2 passes)
  let fajrH = computeSunAngleTime(method.fajrAngle, 5 / 24, 'ccw');
  let sunriseH = computeSunAngleTime(0.833, 6 / 24, 'ccw');
  let dhuhrH = computeMidDay(12 / 24);
  let asrH = computeAsrTime(15 / 24);
  let maghribH = computeSunAngleTime(0.833, 18 / 24, 'cw');
  let ishaH = method.ishaAngle
    ? computeSunAngleTime(method.ishaAngle, 19.5 / 24, 'cw')
    : maghribH + (method.ishaFixedMinutesAfterMaghrib ?? 90) / 60;

  fajrH = computeSunAngleTime(method.fajrAngle, fajrH / 24, 'ccw');
  sunriseH = computeSunAngleTime(0.833, sunriseH / 24, 'ccw');
  dhuhrH = computeMidDay(dhuhrH / 24);
  asrH = computeAsrTime(asrH / 24);
  maghribH = computeSunAngleTime(0.833, maghribH / 24, 'cw');
  ishaH = method.ishaAngle
    ? computeSunAngleTime(method.ishaAngle, ishaH / 24, 'cw')
    : maghribH + (method.ishaFixedMinutesAfterMaghrib ?? 90) / 60;

  const tzAdjust = utcOffsetHours - longitude / 15;
  const rawHours: Array<{ id: PrayerScheduleId; h: number; isObligatoryPrayer: boolean }> = [
    { id: 'fajr', h: fajrH + tzAdjust, isObligatoryPrayer: true },
    { id: 'sunrise', h: sunriseH + tzAdjust, isObligatoryPrayer: false },
    { id: 'dhuhr', h: dhuhrH + tzAdjust + 1 / 60, isObligatoryPrayer: true },
    { id: 'asr', h: asrH + tzAdjust, isObligatoryPrayer: true },
    { id: 'maghrib', h: maghribH + tzAdjust + 1 / 60, isObligatoryPrayer: true },
    {
      id: 'isha',
      h:
        (method.ishaFixedMinutesAfterMaghrib
          ? maghribH + tzAdjust + 1 / 60 + method.ishaFixedMinutesAfterMaghrib / 60
          : ishaH + tzAdjust),
      isObligatoryPrayer: true,
    },
  ];

  return rawHours.map(({ id, h, isObligatoryPrayer }) => ({
    id,
    minutesFromMidnight: Math.round(fixHour(h) * 60),
    isObligatoryPrayer,
  }));
}

/**
 * Calculates full daily schedule (Fajr, Sunrise, Dhuhr, Asr, Maghrib, Isha) for any location & method.
 */
export function calculateLocationPrayerTimes(params: {
  latitude: number;
  longitude: number;
  timeZone: string;
  year: number;
  month: number;
  day: number;
  utcOffsetHours?: number;
  methodId?: CalculationMethodId;
  asrMethod?: AsrJuristicMethod;
}): PrayerTimeEntry[] {
  const refDate = new Date(Date.UTC(params.year, params.month - 1, params.day, 12, 0, 0));
  const offset = params.utcOffsetHours ?? getTimeZoneUtcOffsetHours(params.timeZone, refDate);
  const raw = computeSolarPrayerTimesRaw({
    latitude: params.latitude,
    longitude: params.longitude,
    year: params.year,
    month: params.month,
    day: params.day,
    utcOffsetHours: offset,
    methodId: params.methodId ?? 'egypt',
    asrMethod: params.asrMethod ?? 'shafi',
  });

  return raw.map(({ id, minutesFromMidnight, isObligatoryPrayer }) => ({
    id,
    nameAr: PRAYER_SCHEDULE_NAMES_AR[id],
    time24: formatMinutesTo24(minutesFromMidnight),
    time12Ar: formatMinutesTo12Ar(minutesFromMidnight),
    minutesFromMidnight,
    isObligatoryPrayer,
  }));
}

/**
 * Legacy-compatible helper returning the 5 obligatory prayers for Cairo/Suez.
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
  return calculateLocationPrayerTimes({
    latitude: city.latitude,
    longitude: city.longitude,
    timeZone: city.timeZone,
    year,
    month,
    day,
    utcOffsetHours: offset,
    methodId: 'egypt',
    asrMethod: 'shafi',
  }).filter((p) => p.isObligatoryPrayer);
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
  const obligatory = prayers.filter((p) => p.isObligatoryPrayer !== false);
  const pool = obligatory.length > 0 ? obligatory : prayers;

  for (const prayer of pool) {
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

  const fajr = pool[0];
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
