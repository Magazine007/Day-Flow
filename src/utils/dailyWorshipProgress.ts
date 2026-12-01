export interface DailyWorshipProgress {
  quranWirdDone: boolean;
  quranPagesRead: number;
  quranHifzDone: boolean;
  quranReviewDone: boolean;
  morningAzkarDone: boolean;
  eveningAzkarDone: boolean;
  restBreakTaken: boolean;
}

export const DAILY_WORSHIP_STORAGE_PREFIX = 'dayflow_daily_worship_v1_';

export function createDefaultDailyWorshipProgress(): DailyWorshipProgress {
  return {
    quranWirdDone: false,
    quranPagesRead: 0,
    quranHifzDone: false,
    quranReviewDone: false,
    morningAzkarDone: false,
    eveningAzkarDone: false,
    restBreakTaken: false,
  };
}

export function sanitizeDailyWorshipProgress(raw: unknown): DailyWorshipProgress {
  const defaults = createDefaultDailyWorshipProgress();
  if (!raw || typeof raw !== 'object') return defaults;
  const obj = raw as Record<string, unknown>;
  return {
    quranWirdDone: Boolean(obj.quranWirdDone),
    quranPagesRead:
      typeof obj.quranPagesRead === 'number' && Number.isFinite(obj.quranPagesRead)
        ? Math.max(0, Math.min(100, Math.round(obj.quranPagesRead)))
        : 0,
    quranHifzDone: Boolean(obj.quranHifzDone),
    quranReviewDone: Boolean(obj.quranReviewDone),
    morningAzkarDone: Boolean(obj.morningAzkarDone),
    eveningAzkarDone: Boolean(obj.eveningAzkarDone),
    restBreakTaken: Boolean(obj.restBreakTaken),
  };
}

function getSafeStorage(storage?: Storage): Storage | null {
  if (storage) return storage;
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function loadDailyWorshipProgress(
  dateKey: string,
  storage?: Storage
): DailyWorshipProgress {
  const store = getSafeStorage(storage);
  if (!store) return createDefaultDailyWorshipProgress();
  try {
    const raw = store.getItem(DAILY_WORSHIP_STORAGE_PREFIX + dateKey);
    if (!raw) return createDefaultDailyWorshipProgress();
    return sanitizeDailyWorshipProgress(JSON.parse(raw));
  } catch {
    return createDefaultDailyWorshipProgress();
  }
}

export function saveDailyWorshipProgress(
  dateKey: string,
  progress: DailyWorshipProgress,
  storage?: Storage
): void {
  const store = getSafeStorage(storage);
  if (!store) return;
  try {
    store.setItem(DAILY_WORSHIP_STORAGE_PREFIX + dateKey, JSON.stringify(progress));
  } catch {
    // Ignore storage errors
  }
}
