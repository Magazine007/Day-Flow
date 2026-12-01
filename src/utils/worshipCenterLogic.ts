import { addDaysToDateKey } from './dayFlowLogic';
import {
  BUILTIN_NAWAFIL_DEFAULTS,
  CustomNafilDefinition,
  DailyLogEntry,
  DayFlowStoreV2,
  FastingRecord,
  NafilDayRecord,
  QiyamSessionRecord,
  QuranLearningSession,
  QuranMemorizationPlan,
  QuranMemorizedRange,
  QuranRevisionPlan,
  WorshipCenterStoreState,
  createDefaultDailyLogEntry,
  createDefaultWorshipCenterState,
} from './dayFlowStoreTypes';
import { getSurahByNumber } from './egyptianRecitersDb';
import {
  AsrJuristicMethod,
  CalculationMethodId,
  PrayerId,
  PrayerLocationConfig,
  calculateLocationPrayerTimes,
  getTimeZoneUtcOffsetHours,
  getWallClockNow,
  resolveLocationMeta,
} from './prayerTimes';
import {
  ALL_AZKAR_ITEMS,
  AzkarCategoryId,
  RAWATIB_LIST,
  TASBIH_PHRASES,
  getAzkarItemsByCategory,
} from './worshipData';

export const OBLIGATORY_PRAYER_IDS: readonly PrayerId[] = [
  'fajr',
  'dhuhr',
  'asr',
  'maghrib',
  'isha',
] as const;

export interface ObligatoryPrayerStats {
  completedCount: number;
  totalCount: 5;
  percentage: number;
}

/**
 * Computes obligatory prayer completion strictly from the 5 obligatory prayers.
 * Rawatib, Duha, Witr, Qiyam, Azkar, Fasting, and Quran goals NEVER affect this percentage.
 */
export function calculateObligatoryPrayerStats(
  prayersCompleted: Record<PrayerId, boolean>
): ObligatoryPrayerStats {
  const completedCount = OBLIGATORY_PRAYER_IDS.filter((id) =>
    Boolean(prayersCompleted[id])
  ).length;
  const percentage = Math.round((completedCount / 5) * 100);
  return {
    completedCount,
    totalCount: 5,
    percentage,
  };
}

export function getWorshipCenterState(store: DayFlowStoreV2): WorshipCenterStoreState {
  if (store.worshipCenter) return store.worshipCenter;
  return createDefaultWorshipCenterState();
}

export function getDailyLogSafe(store: DayFlowStoreV2, dateKey: string): DailyLogEntry {
  return store.dailyLogs[dateKey] ?? createDefaultDailyLogEntry(dateKey);
}

/**
 * Returns persistent cross-date Azkar favorites from worshipCenter (merged compatibly with any legacy dailyLogs).
 */
export function getPersistentAzkarFavorites(store: DayFlowStoreV2): string[] {
  const set = new Set<string>(store.worshipCenter?.azkarFavorites ?? []);
  for (const day of Object.values(store.dailyLogs)) {
    for (const fav of day.azkarFavorites ?? []) {
      set.add(fav);
    }
  }
  return Array.from(set);
}

export function calculateRawatibStats(rawatibCompleted: Record<string, boolean>) {
  const completedItems = RAWATIB_LIST.filter((item) => Boolean(rawatibCompleted[item.id]));
  const completedRakaat = completedItems.reduce((sum, item) => sum + item.rakaat, 0);
  const totalRakaat = RAWATIB_LIST.reduce((sum, item) => sum + item.rakaat, 0);
  return {
    completedCount: completedItems.length,
    totalItems: RAWATIB_LIST.length,
    completedRakaat,
    totalRakaat,
  };
}

export function getMergedCustomNawafil(store: DayFlowStoreV2): CustomNafilDefinition[] {
  const list = getWorshipCenterState(store).customNawafil;
  if (list.length === 0) return BUILTIN_NAWAFIL_DEFAULTS.map((d) => ({ ...d }));
  return list;
}

export function getNafilDayRecord(
  day: DailyLogEntry,
  nafilId: string
): NafilDayRecord | undefined {
  const direct = day.optionalWorship.nawafilLogs?.[nafilId];
  if (direct) return direct;
  if (nafilId === 'nafil-duha' && day.optionalWorship.duhaDone) {
    return { completed: true, updatedAt: 0 };
  }
  if (nafilId === 'nafil-witr' && day.optionalWorship.witrDone) {
    return { completed: true, updatedAt: 0 };
  }
  return undefined;
}

export interface FastingSummaryStats {
  ramadanCompleted: number;
  ramadanExcused: number;
  ramadanPlanned: number;
  voluntaryCompleted: number;
  voluntaryPlanned: number;
  voluntaryExcused: number;
  customCompleted: number;
  customPlanned: number;
  customExcused: number;
  totalCompleted: number;
  records: FastingRecord[];
}

export function summarizeFastingRecords(
  store: DayFlowStoreV2,
  monthPrefix?: string
): FastingSummaryStats {
  const records: FastingRecord[] = [];
  for (const day of Object.values(store.dailyLogs)) {
    if (!day.fasting) continue;
    if (monthPrefix && !day.dateKey.startsWith(monthPrefix)) continue;
    records.push(day.fasting);
  }
  records.sort((a, b) => b.dateKey.localeCompare(a.dateKey));

  const stats: FastingSummaryStats = {
    ramadanCompleted: 0,
    ramadanExcused: 0,
    ramadanPlanned: 0,
    voluntaryCompleted: 0,
    voluntaryPlanned: 0,
    voluntaryExcused: 0,
    customCompleted: 0,
    customPlanned: 0,
    customExcused: 0,
    totalCompleted: 0,
    records,
  };

  for (const r of records) {
    if (r.category === 'ramadan') {
      if (r.status === 'completed') stats.ramadanCompleted += 1;
      else if (r.status === 'planned') stats.ramadanPlanned += 1;
      else stats.ramadanExcused += 1;
    } else if (r.category === 'voluntary') {
      if (r.status === 'completed') stats.voluntaryCompleted += 1;
      else if (r.status === 'planned') stats.voluntaryPlanned += 1;
      else stats.voluntaryExcused += 1;
    } else {
      if (r.status === 'completed') stats.customCompleted += 1;
      else if (r.status === 'planned') stats.customPlanned += 1;
      else stats.customExcused += 1;
    }
    if (r.status === 'completed') {
      stats.totalCompleted += 1;
    }
  }

  return stats;
}

export function calculateAzkarCategoryStats(
  azkarProgress: Record<string, number>,
  category: AzkarCategoryId
) {
  const items = getAzkarItemsByCategory(category);
  const completedCount = items.filter(
    (item) => (azkarProgress[item.id] ?? 0) >= item.targetCount
  ).length;
  return {
    completedCount,
    totalCount: items.length,
  };
}

export function calculateAllAzkarDayStats(azkarProgress: Record<string, number>) {
  const completedCount = ALL_AZKAR_ITEMS.filter(
    (item) => (azkarProgress[item.id] ?? 0) >= item.targetCount
  ).length;
  return {
    completedCount,
    totalCount: ALL_AZKAR_ITEMS.length,
  };
}

export function getTasbihTargetForPhrase(
  store: DayFlowStoreV2,
  dhikrId: string
): number {
  const custom = getWorshipCenterState(store).tasbihCustomTargets[dhikrId];
  if (typeof custom === 'number' && Number.isFinite(custom) && custom >= 1) {
    return Math.round(custom);
  }
  const found = TASBIH_PHRASES.find((p) => p.id === dhikrId);
  return found?.target ?? 33;
}

// ============================================================================
// Reference Night Logic (Sunset/Maghrib to Fajr in Local Timezone)
// ============================================================================

export interface NightBoundariesResult {
  maghribMinutes: number;
  fajrMinutes: number;
  maghribLabel: string;
  fajrLabel: string;
  boundarySource: 'prayer_times' | 'fallback_estimate';
}

export function getNightBoundariesForDateKey(params: {
  dateKey: string;
  location: PrayerLocationConfig;
  calcMethod: CalculationMethodId;
  asrMethod: AsrJuristicMethod;
}): NightBoundariesResult {
  const fallback: NightBoundariesResult = {
    maghribMinutes: 18 * 60,
    fajrMinutes: 5 * 60,
    maghribLabel: '18:00 (تقدير احتياطي)',
    fajrLabel: '05:00 (تقدير احتياطي)',
    boundarySource: 'fallback_estimate',
  };

  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(params.dateKey);
  if (!m) return fallback;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  try {
    const meta = resolveLocationMeta(params.location);
    const refDate = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
    const offset = getTimeZoneUtcOffsetHours(meta.timeZone, refDate);
    const entries = calculateLocationPrayerTimes({
      latitude: meta.latitude,
      longitude: meta.longitude,
      timeZone: meta.timeZone,
      year,
      month,
      day,
      utcOffsetHours: offset,
      methodId: params.calcMethod,
      asrMethod: params.asrMethod,
    });
    const maghrib = entries.find((e) => e.id === 'maghrib');
    const fajr = entries.find((e) => e.id === 'fajr');
    if (!maghrib || !fajr) return fallback;
    return {
      maghribMinutes: maghrib.minutesFromMidnight,
      fajrMinutes: fajr.minutesFromMidnight,
      maghribLabel: maghrib.time12Ar,
      fajrLabel: fajr.time12Ar,
      boundarySource: 'prayer_times',
    };
  } catch {
    return fallback;
  }
}

export interface ReferenceNightResolution {
  referenceNightKey: string;
  localDateKey: string;
  localTime24: string;
  phaseOfNight: 'evening_before_midnight' | 'after_midnight_pre_fajr' | 'daytime_manual';
  boundaries: NightBoundariesResult;
}

/**
 * Resolves the worship reference night (`YYYY-MM-DD`, named after the evening date when sunset/Maghrib begins)
 * using the configured local timezone rather than browser UTC date.
 *
 * Example: 2026-11-30 23:30 (after Maghrib) -> night `2026-11-30`.
 * Example: 2026-12-01 01:45 (after midnight, before Fajr) -> same night `2026-11-30`.
 */
export function resolveReferenceNightKey(params: {
  timestampMs: number;
  location: PrayerLocationConfig;
  calcMethod: CalculationMethodId;
  asrMethod: AsrJuristicMethod;
}): ReferenceNightResolution {
  const meta = resolveLocationMeta(params.location);
  const wall = getWallClockNow(meta.timeZone, new Date(params.timestampMs));
  const localMinutes = wall.hours * 60 + wall.minutes;
  const localTime24 = `${String(wall.hours).padStart(2, '0')}:${String(wall.minutes).padStart(2, '0')}`;

  const boundaries = getNightBoundariesForDateKey({
    dateKey: wall.dateKey,
    location: params.location,
    calcMethod: params.calcMethod,
    asrMethod: params.asrMethod,
  });

  if (localMinutes >= boundaries.maghribMinutes) {
    return {
      referenceNightKey: wall.dateKey,
      localDateKey: wall.dateKey,
      localTime24,
      phaseOfNight: 'evening_before_midnight',
      boundaries,
    };
  }

  if (localMinutes < boundaries.fajrMinutes) {
    const prevNightKey = addDaysToDateKey(wall.dateKey, -1);
    const prevBoundaries = getNightBoundariesForDateKey({
      dateKey: prevNightKey,
      location: params.location,
      calcMethod: params.calcMethod,
      asrMethod: params.asrMethod,
    });
    return {
      referenceNightKey: prevNightKey,
      localDateKey: wall.dateKey,
      localTime24,
      phaseOfNight: 'after_midnight_pre_fajr',
      boundaries: {
        ...prevBoundaries,
        fajrMinutes: boundaries.fajrMinutes,
        fajrLabel: boundaries.fajrLabel,
      },
    };
  }

  return {
    referenceNightKey: wall.dateKey,
    localDateKey: wall.dateKey,
    localTime24,
    phaseOfNight: 'daytime_manual',
    boundaries,
  };
}

/**
 * Parses a local YYYY-MM-DD + HH:mm in the configured timezone into UTC epoch milliseconds,
 * cleanly handling midnight and DST offsets without assuming browser local timezone equals configured city timezone.
 */
export function parseLocalDateTimeInTimeZoneMs(
  dateKey: string,
  time24: string,
  timeZone: string
): number | null {
  const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  const tm = /^(\d{2}):(\d{2})$/.exec(time24);
  if (!dm || !tm) return null;
  const year = Number(dm[1]);
  const month = Number(dm[2]);
  const day = Number(dm[3]);
  const hour = Number(tm[1]);
  const minute = Number(tm[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;

  const approxUtc = new Date(Date.UTC(year, month - 1, day, hour, minute, 0));
  const offsetHours = getTimeZoneUtcOffsetHours(timeZone, approxUtc);
  return Date.UTC(year, month - 1, day, hour, minute, 0) - offsetHours * 3600_000;
}

export function computeSessionDurationMinutes(startedAtMs: number, endedAtMs: number): number {
  if (!Number.isFinite(startedAtMs) || !Number.isFinite(endedAtMs) || endedAtMs <= startedAtMs) {
    return 0;
  }
  return Math.max(1, Math.round((endedAtMs - startedAtMs) / 60000));
}

export function getQiyamSessionsForNight(
  sessions: QiyamSessionRecord[],
  referenceNightKey: string
): QiyamSessionRecord[] {
  return sessions
    .filter((s) => s.referenceNightKey === referenceNightKey)
    .sort((a, b) => a.startedAtMs - b.startedAtMs);
}

// ============================================================================
// Quran Memorization & Revision Validation & Progress
// ============================================================================

export interface AyahRangeValidationResult {
  valid: boolean;
  ayahCount: number;
  errorAr?: string;
}

export function validateAyahRange(
  surahNumber: number,
  startAyah: number,
  endAyah: number
): AyahRangeValidationResult {
  if (!Number.isInteger(surahNumber) || surahNumber < 1 || surahNumber > 114) {
    return {
      valid: false,
      ayahCount: 0,
      errorAr: 'رقم السورة يجب أن يكون بين ١ و ١١٤.',
    };
  }
  const surah = getSurahByNumber(surahNumber);
  if (!Number.isInteger(startAyah) || !Number.isInteger(endAyah)) {
    return {
      valid: false,
      ayahCount: surah.ayahCount,
      errorAr: 'أرقام الآيات يجب أن تكون أعداداً صحيحة.',
    };
  }
  if (startAyah < 1 || endAyah < 1) {
    return {
      valid: false,
      ayahCount: surah.ayahCount,
      errorAr: 'رقم الآية يبدأ من ١ فأكثر.',
    };
  }
  if (endAyah > surah.ayahCount) {
    return {
      valid: false,
      ayahCount: surah.ayahCount,
      errorAr: `سورة ${surah.nameAr} تحتوي على ${surah.ayahCount} آية فقط.`,
    };
  }
  if (startAyah > endAyah) {
    return {
      valid: false,
      ayahCount: surah.ayahCount,
      errorAr: 'آية البداية يجب أن تسبق آية النهاية أو تساويها.',
    };
  }
  return { valid: true, ayahCount: surah.ayahCount };
}

export function countUniqueMemorizedAyahsInPlan(plan: QuranMemorizationPlan): {
  memorizedCount: number;
  targetCount: number;
  percent: number;
} {
  const targetCount = Math.max(1, plan.endAyah - plan.startAyah + 1);
  const covered = new Set<number>();
  for (const r of plan.memorizedRanges) {
    const start = Math.max(plan.startAyah, r.startAyah);
    const end = Math.min(plan.endAyah, r.endAyah);
    for (let a = start; a <= end; a += 1) {
      covered.add(a);
    }
  }
  const memorizedCount = covered.size;
  return {
    memorizedCount,
    targetCount,
    percent: Math.round((memorizedCount / targetCount) * 100),
  };
}

export function mergeMemorizedRanges(
  existing: QuranMemorizedRange[],
  incoming: QuranMemorizedRange
): QuranMemorizedRange[] {
  const all = [...existing, incoming]
    .filter((r) => r.startAyah <= r.endAyah)
    .sort((a, b) => a.startAyah - b.startAyah);
  const merged: QuranMemorizedRange[] = [];
  for (const r of all) {
    const last = merged[merged.length - 1];
    if (!last || r.startAyah > last.endAyah + 1) {
      merged.push({ ...r });
    } else {
      last.endAyah = Math.max(last.endAyah, r.endAyah);
      last.markedAt = Math.max(last.markedAt, r.markedAt);
    }
  }
  return merged;
}

export function getQuranSessionsForPlan(
  sessions: QuranLearningSession[],
  planId: string
): QuranLearningSession[] {
  return sessions
    .filter((s) => s.planId === planId)
    .sort((a, b) => b.createdAt - a.createdAt);
}

// ============================================================================
// Dashboard Summary (4 Strictly Separated Pillars)
// ============================================================================

export interface WorshipDashboardSummary {
  dateKey: string;
  obligatory: ObligatoryPrayerStats;
  optional: {
    rawatibCompletedCount: number;
    rawatibTotalCount: number;
    rawatibCompletedRakaat: number;
    rawatibTotalRakaat: number;
    activeNawafilCompletedCount: number;
    activeNawafilTotalCount: number;
    qiyamNightKey: string;
    qiyamSessionsCount: number;
    qiyamTotalRakaat: number;
    qiyamTotalMinutes: number;
    fastingToday?: FastingRecord;
    fastingSummary: FastingSummaryStats;
  };
  quran: {
    activeMemorizationPlansCount: number;
    activeRevisionPlansCount: number;
    totalMemorizedAyahs: number;
    totalTargetAyahs: number;
    totalLearningSessionsCount: number;
    todayWirdDone: boolean;
  };
  dailySpiritual: {
    azkarCompletedCount: number;
    azkarTotalCount: number;
    azkarFavoritesCount: number;
    tasbihTodayTotal: number;
    tasbihGlobalTotal: number;
    memorizedAsmaCount: number;
  };
}

export function buildWorshipDashboardSummary(
  store: DayFlowStoreV2,
  dateKey: string,
  activeQiyamNightKey: string = dateKey
): WorshipDashboardSummary {
  const day = getDailyLogSafe(store, dateKey);
  const wc = getWorshipCenterState(store);

  const obligatory = calculateObligatoryPrayerStats(day.prayersCompleted);
  const rawatib = calculateRawatibStats(day.optionalWorship.rawatibCompleted);

  const activeNawafil = getMergedCustomNawafil(store).filter((n) => !n.archived);
  const activeNawafilCompletedCount = activeNawafil.filter((n) =>
    Boolean(getNafilDayRecord(day, n.id)?.completed)
  ).length;

  const nightQiyam = getQiyamSessionsForNight(wc.qiyamSessions, activeQiyamNightKey);
  const qiyamTotalRakaat = nightQiyam.reduce((sum, s) => sum + s.rakaat, 0);
  const qiyamTotalMinutes = nightQiyam.reduce((sum, s) => sum + s.durationMinutes, 0);

  const fastingSummary = summarizeFastingRecords(store, dateKey.slice(0, 7));

  const activeMemPlans = wc.quranMemorizationPlans.filter((p) => !p.archived);
  const activeRevPlans = wc.quranRevisionPlans.filter((p) => !p.archived);
  let totalMemorizedAyahs = 0;
  let totalTargetAyahs = 0;
  for (const plan of activeMemPlans) {
    const counts = countUniqueMemorizedAyahsInPlan(plan);
    totalMemorizedAyahs += counts.memorizedCount;
    totalTargetAyahs += counts.targetCount;
  }

  const azkarDay = calculateAllAzkarDayStats(day.azkarProgress);
  const tasbihTodayTotal = Object.values(day.optionalWorship.tasbihByDhikr).reduce(
    (s, n) => s + (Number.isFinite(n) ? n : 0),
    0
  );
  const tasbihGlobalTotal = Object.values(store.globalTasbihTotals).reduce(
    (s, n) => s + (Number.isFinite(n) ? n : 0),
    0
  );

  return {
    dateKey,
    obligatory,
    optional: {
      rawatibCompletedCount: rawatib.completedCount,
      rawatibTotalCount: rawatib.totalItems,
      rawatibCompletedRakaat: rawatib.completedRakaat,
      rawatibTotalRakaat: rawatib.totalRakaat,
      activeNawafilCompletedCount,
      activeNawafilTotalCount: activeNawafil.length,
      qiyamNightKey: activeQiyamNightKey,
      qiyamSessionsCount: nightQiyam.length,
      qiyamTotalRakaat,
      qiyamTotalMinutes,
      fastingToday: day.fasting,
      fastingSummary,
    },
    quran: {
      activeMemorizationPlansCount: activeMemPlans.length,
      activeRevisionPlansCount: activeRevPlans.length,
      totalMemorizedAyahs,
      totalTargetAyahs,
      totalLearningSessionsCount: wc.quranLearningSessions.length,
      todayWirdDone: day.optionalWorship.quranWirdDone,
    },
    dailySpiritual: {
      azkarCompletedCount: azkarDay.completedCount,
      azkarTotalCount: azkarDay.totalCount,
      azkarFavoritesCount: getPersistentAzkarFavorites(store).length,
      tasbihTodayTotal,
      tasbihGlobalTotal,
      memorizedAsmaCount: store.companionState.memorizedAsmaIds.length,
    },
  };
}

export function getRecentDateKeys(anchorDateKey: string, count: number = 7): string[] {
  const keys: string[] = [];
  for (let i = 0; i < count; i += 1) {
    keys.push(addDaysToDateKey(anchorDateKey, -i));
  }
  return keys;
}

export function getAllPlansSummaryMeta(
  memPlans: QuranMemorizationPlan[],
  revPlans: QuranRevisionPlan[]
) {
  return {
    activeMemCount: memPlans.filter((p) => !p.archived).length,
    archivedMemCount: memPlans.filter((p) => p.archived).length,
    activeRevCount: revPlans.filter((p) => !p.archived).length,
    archivedRevCount: revPlans.filter((p) => p.archived).length,
  };
}
