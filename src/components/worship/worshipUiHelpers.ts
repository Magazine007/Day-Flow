import { addDaysToDateKey } from '../../utils/dayFlowLogic';
import {
  CustomNafilKind,
  FastingCategory,
  FastingStatus,
  QiyamWorshipType,
} from '../../utils/dayFlowStoreTypes';

export type WorshipSectionId =
  | 'dashboard'
  | 'prayers'
  | 'nawafil'
  | 'fasting'
  | 'azkar'
  | 'tasbih'
  | 'qiyam'
  | 'quran'
  | 'spiritual';

export const WORSHIP_SECTION_META: Array<{
  id: WorshipSectionId;
  labelAr: string;
  shortLabelAr: string;
}> = [
  { id: 'dashboard', labelAr: 'لوحة العبادات', shortLabelAr: 'الرئيسية' },
  { id: 'prayers', labelAr: 'الصلوات المفروضة', shortLabelAr: 'الصلوات' },
  { id: 'nawafil', labelAr: 'الرواتب والنوافل', shortLabelAr: 'النوافل' },
  { id: 'fasting', labelAr: 'الصيام', shortLabelAr: 'الصيام' },
  { id: 'azkar', labelAr: 'الأذكار والأدعية', shortLabelAr: 'الأذكار' },
  { id: 'tasbih', labelAr: 'السبحة الإلكترونية', shortLabelAr: 'السبحة' },
  { id: 'qiyam', labelAr: 'القيام والتهجد', shortLabelAr: 'القيام' },
  { id: 'quran', labelAr: 'القرآن والحفظ', shortLabelAr: 'القرآن' },
  { id: 'spiritual', labelAr: 'الابتهالات والأسماء الحسنى', shortLabelAr: 'الروحانيات' },
];

export const CUSTOM_NAFIL_KIND_LABELS: Record<CustomNafilKind, string> = {
  duha: 'صلاة الضحى',
  witr: 'صلاة الوتر',
  general: 'نافلة عامة',
  custom: 'ورد أو نافلة مخصصة',
};

export const FASTING_CATEGORY_LABELS: Record<FastingCategory, string> = {
  ramadan: 'صيام رمضان',
  voluntary: 'صيام تطوع وسنة',
  custom: 'صيام بنية مخصصة',
};

export const FASTING_STATUS_LABELS: Record<FastingStatus, string> = {
  completed: 'تم الصيام',
  planned: 'منوي / مخطط',
  excused_or_not_observed: 'بعذر أو لم يُصم',
};

export const QIYAM_TYPE_LABELS: Record<QiyamWorshipType, string> = {
  qiyam: 'قيام الليل',
  tahajjud: 'تهجد',
  shafa: 'الشفع',
  witr: 'الوتر',
  general: 'صلاة ليل عامة',
};

export function formatArabicDateKey(dateKey: string, timeZone: string = 'Africa/Cairo'): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!m) return dateKey;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  try {
    const dt = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
    return new Intl.DateTimeFormat('ar-EG', {
      timeZone,
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(dt);
  } catch {
    return dateKey;
  }
}

export function formatShortArabicDateKey(
  dateKey: string,
  timeZone: string = 'Africa/Cairo'
): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!m) return dateKey;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  try {
    const dt = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
    return new Intl.DateTimeFormat('ar-EG', {
      timeZone,
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    }).format(dt);
  } catch {
    return dateKey;
  }
}

export function formatTimeMsInZone(timestampMs: number, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(timestampMs));
  } catch {
    return '';
  }
}

export function formatTime24InZone(timestampMs: number, timeZone: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(new Date(timestampMs));
    const h = parts.find((p) => p.type === 'hour')?.value ?? '23';
    const m = parts.find((p) => p.type === 'minute')?.value ?? '00';
    return `${h === '24' ? '00' : h}:${m}`;
  } catch {
    return '23:00';
  }
}

export function formatDateKeyInZone(timestampMs: number, timeZone: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date(timestampMs));
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // fallback below
  }
  return new Date(timestampMs).toISOString().slice(0, 10);
}

export function shiftDateKey(dateKey: string, delta: number): string {
  return addDaysToDateKey(dateKey, delta);
}
