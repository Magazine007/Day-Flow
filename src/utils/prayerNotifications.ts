import { parseTime24ToMinutes } from './companionProfile';
import { PrayerId, PrayerTimeEntry } from './prayerTimes';

export const PRAYER_NOTIF_STORAGE_KEYS = {
  settings: 'dayflow_prayer_notif_settings_v1',
  alertedPrefix: 'dayflow_alerted_keys_v1_',
} as const;

export type PreReminderMinutes = 0 | 5 | 10 | 15 | 20 | 30;

export interface PrayerNotificationSettings {
  perPrayerEnabled: Record<PrayerId, boolean>;
  soundEnabled: boolean;
  vibrationEnabled: boolean;
  visualBannerEnabled: boolean;
  browserNotificationsEnabled: boolean;
  preReminderMinutes: PreReminderMinutes;
  postPrayerFollowUpEnabled: boolean;
  postPrayerDelayMinutes: number;
  respectQuietHours: boolean;
  quietStart: string;
  quietEnd: string;
}

export type PrayerAlertKind = 'pre_prayer' | 'prayer_entry' | 'post_prayer_checkin';

export interface PrayerAlertEvent {
  key: string;
  kind: PrayerAlertKind;
  prayerId: PrayerId;
  prayerNameAr: string;
  time12Ar: string;
  titleAr: string;
  subtitleAr: string;
}

export interface NotificationEnvironmentCapabilities {
  browserSupported: boolean;
  browserPermission: 'granted' | 'denied' | 'default' | 'unsupported';
  serviceWorkerSupported: boolean;
  serviceWorkerActive: boolean;
  vibrationSupported: boolean;
  openAppSummaryAr: string;
  backgroundTabSummaryAr: string;
  closedAppHonestNoticeAr: string;
}

export function createDefaultPrayerNotificationSettings(): PrayerNotificationSettings {
  return {
    perPrayerEnabled: {
      fajr: true,
      dhuhr: true,
      asr: true,
      maghrib: true,
      isha: true,
    },
    soundEnabled: true,
    vibrationEnabled: true,
    visualBannerEnabled: true,
    browserNotificationsEnabled: true,
    preReminderMinutes: 10,
    postPrayerFollowUpEnabled: true,
    postPrayerDelayMinutes: 15,
    respectQuietHours: false,
    quietStart: '23:30',
    quietEnd: '04:00',
  };
}

export function sanitizePrayerNotificationSettings(raw: unknown): PrayerNotificationSettings {
  const defaults = createDefaultPrayerNotificationSettings();
  if (!raw || typeof raw !== 'object') return defaults;
  const obj = raw as Record<string, unknown>;

  const rawPerPrayer =
    obj.perPrayerEnabled && typeof obj.perPrayerEnabled === 'object'
      ? (obj.perPrayerEnabled as Record<string, unknown>)
      : {};

  const allowedPre: PreReminderMinutes[] = [0, 5, 10, 15, 20, 30];
  const preVal =
    typeof obj.preReminderMinutes === 'number' &&
    allowedPre.includes(obj.preReminderMinutes as PreReminderMinutes)
      ? (obj.preReminderMinutes as PreReminderMinutes)
      : defaults.preReminderMinutes;

  const postDelay =
    typeof obj.postPrayerDelayMinutes === 'number' &&
    Number.isFinite(obj.postPrayerDelayMinutes)
      ? Math.max(5, Math.min(45, Math.round(obj.postPrayerDelayMinutes)))
      : defaults.postPrayerDelayMinutes;

  const quietStart =
    typeof obj.quietStart === 'string' && parseTime24ToMinutes(obj.quietStart) !== null
      ? obj.quietStart
      : defaults.quietStart;
  const quietEnd =
    typeof obj.quietEnd === 'string' && parseTime24ToMinutes(obj.quietEnd) !== null
      ? obj.quietEnd
      : defaults.quietEnd;

  return {
    perPrayerEnabled: {
      fajr: typeof rawPerPrayer.fajr === 'boolean' ? rawPerPrayer.fajr : defaults.perPrayerEnabled.fajr,
      dhuhr:
        typeof rawPerPrayer.dhuhr === 'boolean' ? rawPerPrayer.dhuhr : defaults.perPrayerEnabled.dhuhr,
      asr: typeof rawPerPrayer.asr === 'boolean' ? rawPerPrayer.asr : defaults.perPrayerEnabled.asr,
      maghrib:
        typeof rawPerPrayer.maghrib === 'boolean'
          ? rawPerPrayer.maghrib
          : defaults.perPrayerEnabled.maghrib,
      isha: typeof rawPerPrayer.isha === 'boolean' ? rawPerPrayer.isha : defaults.perPrayerEnabled.isha,
    },
    soundEnabled: typeof obj.soundEnabled === 'boolean' ? obj.soundEnabled : defaults.soundEnabled,
    vibrationEnabled:
      typeof obj.vibrationEnabled === 'boolean' ? obj.vibrationEnabled : defaults.vibrationEnabled,
    visualBannerEnabled:
      typeof obj.visualBannerEnabled === 'boolean'
        ? obj.visualBannerEnabled
        : defaults.visualBannerEnabled,
    browserNotificationsEnabled:
      typeof obj.browserNotificationsEnabled === 'boolean'
        ? obj.browserNotificationsEnabled
        : defaults.browserNotificationsEnabled,
    preReminderMinutes: preVal,
    postPrayerFollowUpEnabled:
      typeof obj.postPrayerFollowUpEnabled === 'boolean'
        ? obj.postPrayerFollowUpEnabled
        : defaults.postPrayerFollowUpEnabled,
    postPrayerDelayMinutes: postDelay,
    respectQuietHours:
      typeof obj.respectQuietHours === 'boolean' ? obj.respectQuietHours : defaults.respectQuietHours,
    quietStart,
    quietEnd,
  };
}

function isInQuietWindow(currentMinutes: number, startStr: string, endStr: string): boolean {
  const s = parseTime24ToMinutes(startStr);
  const e = parseTime24ToMinutes(endStr);
  if (s === null || e === null || s === e) return false;
  if (s < e) return currentMinutes >= s && currentMinutes < e;
  return currentMinutes >= s || currentMinutes < e;
}

export function evaluatePrayerAlertEvents(params: {
  dateKey: string;
  currentTotalSeconds: number;
  prayers: PrayerTimeEntry[];
  completedPrayers: Record<PrayerId, boolean>;
  settings: PrayerNotificationSettings;
  alertedKeys: Set<string>;
}): PrayerAlertEvent[] {
  const { dateKey, currentTotalSeconds, prayers, completedPrayers, settings, alertedKeys } = params;
  const currentMinutes = Math.floor(currentTotalSeconds / 60);

  if (settings.respectQuietHours && isInQuietWindow(currentMinutes, settings.quietStart, settings.quietEnd)) {
    return [];
  }

  const events: PrayerAlertEvent[] = [];

  for (const prayer of prayers) {
    if (!prayer.isObligatoryPrayer) continue;
    const prayerId = prayer.id as PrayerId;
    if (!settings.perPrayerEnabled[prayerId]) continue;

    const prayerSeconds = prayer.minutesFromMidnight * 60;
    const diff = currentTotalSeconds - prayerSeconds;

    // 1. Pre-prayer reminder (e.g., 10 min before)
    if (settings.preReminderMinutes > 0 && !completedPrayers[prayerId]) {
      const preSeconds = settings.preReminderMinutes * 60;
      const secondsBefore = prayerSeconds - currentTotalSeconds;
      const preKey = `pre:${dateKey}:${prayerId}:${settings.preReminderMinutes}`;
      if (secondsBefore > 0 && secondsBefore <= preSeconds && secondsBefore >= preSeconds - 60 && !alertedKeys.has(preKey)) {
        events.push({
          key: preKey,
          kind: 'pre_prayer',
          prayerId,
          prayerNameAr: prayer.nameAr,
          time12Ar: prayer.time12Ar,
          titleAr: `اقترب وقت صلاة ${prayer.nameAr}`,
          subtitleAr: `تبقّى أقل من ${settings.preReminderMinutes} دقائق على الأذان (${prayer.time12Ar}) · تهيّأ بالوضوء.`,
        });
      }
    }

    // 2. Exact prayer entry notification (within 60s window, deduplicated per day)
    const entryKey = `prayer:${dateKey}:${prayerId}`;
    if (diff >= 0 && diff <= 60 && !alertedKeys.has(entryKey)) {
      events.push({
        key: entryKey,
        kind: 'prayer_entry',
        prayerId,
        prayerNameAr: prayer.nameAr,
        time12Ar: prayer.time12Ar,
        titleAr: `حان الآن موعد صلاة ${prayer.nameAr}`,
        subtitleAr: `التوقيت ${prayer.time12Ar} · أقم صلاتك يبارك الله لك في يومك.`,
      });
    }

    // 3. Post-prayer check-in (strictly asks user, NEVER marks completed automatically)
    if (settings.postPrayerFollowUpEnabled && !completedPrayers[prayerId]) {
      const postSeconds = settings.postPrayerDelayMinutes * 60;
      const checkInKey = `post:${dateKey}:${prayerId}`;
      if (diff >= postSeconds && diff <= postSeconds + 3600 && !alertedKeys.has(checkInKey)) {
        events.push({
          key: checkInKey,
          kind: 'post_prayer_checkin',
          prayerId,
          prayerNameAr: prayer.nameAr,
          time12Ar: prayer.time12Ar,
          titleAr: `دخل وقت صلاة ${prayer.nameAr}، هل أديت الصلاة؟`,
          subtitleAr: `دخل وقتها في ${prayer.time12Ar} — اختر تأكيد الإنجاز أو التذكير لاحقاً.`,
        });
      }
    }
  }

  return events;
}

export function getNotificationCapabilities(swRegistered = false): NotificationEnvironmentCapabilities {
  const hasWindow = typeof window !== 'undefined';
  const browserSupported = hasWindow && 'Notification' in window;
  const browserPermission: NotificationEnvironmentCapabilities['browserPermission'] = browserSupported
    ? Notification.permission
    : 'unsupported';
  const serviceWorkerSupported = typeof navigator !== 'undefined' && 'serviceWorker' in navigator;
  const vibrationSupported =
    typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';

  return {
    browserSupported,
    browserPermission,
    serviceWorkerSupported,
    serviceWorkerActive: swRegistered,
    vibrationSupported,
    openAppSummaryAr:
      'أثناء فتح التطبيق: يعمل التنبيه المرئي والاهتزاز وتشغيل الأذان أو النغمة وسؤال التأكيد بشكل كامل.',
    backgroundTabSummaryAr:
      browserPermission === 'granted'
        ? 'في الخلفية (التبويب مفتوح): تصلك إشعارات المتصفح/النظام، مع تقييد المتصفح لتشغيل الأذان التلقائي أحياناً.'
        : 'في الخلفية (التبويب مفتوح): امنح إذن إشعارات المتصفح ليصلك تنبيه نظامي عند دخول الوقت.',
    closedAppHonestNoticeAr:
      'تنبيه مهم: عند إغلاق التطبيق والمتصفح بالكامل لا يمكن إرسال إشعارات محلية موثوقة من داخل المتصفح فقط؛ يتطلب ذلك خادم Web Push مستقبلاً وصلاحيات نظام التشغيل.',
  };
}

export async function requestBrowserNotificationPermission(): Promise<
  'granted' | 'denied' | 'default' | 'unsupported'
> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export async function dispatchSystemNotification(
  title: string,
  body: string,
  tag: string
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          tag,
          dir: 'rtl',
          lang: 'ar',
          icon: '/icons/icon-192.png',
          badge: '/icons/icon-192.png',
        });
        return true;
      }
    }
    new Notification(title, {
      body,
      tag,
      dir: 'rtl',
      lang: 'ar',
    });
    return true;
  } catch {
    return false;
  }
}

export function triggerDeviceVibration(pattern: number[] = [180, 90, 180]): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore vibration errors
  }
}

function getSafeStorage(storage?: Storage): Storage | null {
  if (storage) return storage;
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function loadPrayerNotificationSettings(storage?: Storage): PrayerNotificationSettings {
  const store = getSafeStorage(storage);
  if (!store) return createDefaultPrayerNotificationSettings();
  try {
    const raw = store.getItem(PRAYER_NOTIF_STORAGE_KEYS.settings);
    if (!raw) return createDefaultPrayerNotificationSettings();
    return sanitizePrayerNotificationSettings(JSON.parse(raw));
  } catch {
    return createDefaultPrayerNotificationSettings();
  }
}

export function savePrayerNotificationSettings(
  settings: PrayerNotificationSettings,
  storage?: Storage
): void {
  const store = getSafeStorage(storage);
  if (!store) return;
  try {
    store.setItem(PRAYER_NOTIF_STORAGE_KEYS.settings, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

export function loadPersistedAlertedKeys(dateKey: string, storage?: Storage): Set<string> {
  const store = getSafeStorage(storage);
  if (!store) return new Set();
  try {
    const raw = store.getItem(PRAYER_NOTIF_STORAGE_KEYS.alertedPrefix + dateKey);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((x): x is string => typeof x === 'string').slice(-120));
  } catch {
    return new Set();
  }
}

export function savePersistedAlertedKeys(
  dateKey: string,
  keys: Set<string>,
  storage?: Storage
): void {
  const store = getSafeStorage(storage);
  if (!store) return;
  try {
    store.setItem(
      PRAYER_NOTIF_STORAGE_KEYS.alertedPrefix + dateKey,
      JSON.stringify(Array.from(keys).slice(-120))
    );
  } catch {
    // Ignore storage errors
  }
}
