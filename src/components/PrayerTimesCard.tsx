import { useState } from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  Check,
  Clock,
  LocateFixed,
  MapPin,
  Settings2,
  Square,
  Sun,
  Volume2,
} from 'lucide-react';
import {
  NotificationEnvironmentCapabilities,
  PrayerNotificationSettings,
  PreReminderMinutes,
} from '../utils/prayerNotifications';
import {
  AsrJuristicMethod,
  CALCULATION_METHODS,
  CalculationMethodId,
  CURATED_CITIES,
  NextPrayerInfo,
  PrayerId,
  PrayerLocationConfig,
  PrayerTimeEntry,
  resolveLocationMeta,
} from '../utils/prayerTimes';
import { MosquePalmSilhouette } from './DayFlowBrandArt';

interface PrayerTimesCardProps {
  location: PrayerLocationConfig;
  methodId: CalculationMethodId;
  asrMethod: AsrJuristicMethod;
  onSelectCity: (cityId: string) => void;
  onRequestGpsLocation: () => void;
  gpsLoading: boolean;
  gpsError: string | null;
  onChangeMethod: (methodId: CalculationMethodId) => void;
  onChangeAsrMethod: (asrMethod: AsrJuristicMethod) => void;
  prayers: PrayerTimeEntry[];
  nextPrayer: NextPrayerInfo;
  completedPrayers: Record<PrayerId, boolean>;
  onTogglePrayer: (prayerId: PrayerId) => void;
  playingAdhanPrayerId: PrayerId | null;
  onToggleAdhan: (prayerId: PrayerId) => void;
  notifSettings: PrayerNotificationSettings;
  onUpdateNotifSettings: (
    updater: (prev: PrayerNotificationSettings) => PrayerNotificationSettings
  ) => void;
  notifCapabilities: NotificationEnvironmentCapabilities;
  onRequestBrowserPermission: () => void;
  onTestAlert?: () => void;
}

const PRE_REMINDER_OPTIONS: PreReminderMinutes[] = [0, 5, 10, 15, 20, 30];

export function PrayerTimesCard({
  location,
  methodId,
  asrMethod,
  onSelectCity,
  onRequestGpsLocation,
  gpsLoading,
  gpsError,
  onChangeMethod,
  onChangeAsrMethod,
  prayers,
  nextPrayer,
  completedPrayers,
  onTogglePrayer,
  playingAdhanPrayerId,
  onToggleAdhan,
  notifSettings,
  onUpdateNotifSettings,
  notifCapabilities,
  onRequestBrowserPermission,
  onTestAlert,
}: PrayerTimesCardProps) {
  const [showLocationPanel, setShowLocationPanel] = useState(false);
  const [showNotifPanel, setShowNotifPanel] = useState(false);

  const locationMeta = resolveLocationMeta(location);
  const methodInfo = CALCULATION_METHODS[methodId] ?? CALCULATION_METHODS.egypt;
  const obligatoryPrayers = prayers.filter((p) => p.isObligatoryPrayer);
  const completedCount = obligatoryPrayers.filter((p) => completedPrayers[p.id as PrayerId]).length;

  return (
    <section
      id="prayers-section"
      aria-label="مواقيت الصلاة"
      className="dayflow-card relative overflow-hidden rounded-3xl p-5 sm:p-6"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-[linear-gradient(135deg,rgba(224,242,254,0.6)_0%,rgba(254,243,199,0.28)_55%,transparent_100%)]"
      />
      <MosquePalmSilhouette
        className="pointer-events-none absolute inset-x-0 bottom-0 h-28 w-full opacity-[0.06]"
        fillColor="#0F2C59"
        windowColor="#FDB813"
      />

      <div className="relative z-10">
        {/* Header Row with Location + Notification Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#0F2C59] sm:text-xl">مواقيت الصلاة</h2>
            <p className="mt-0.5 text-xs font-medium text-slate-600" data-testid="prayer-location-summary">
              {locationMeta.displayNameAr} · {completedCount} من 5 صلوات · {methodInfo.nameAr}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="toggle-location-panel-btn"
              onClick={() => {
                setShowLocationPanel((v) => !v);
                setShowNotifPanel(false);
              }}
              aria-expanded={showLocationPanel}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors ${
                showLocationPanel
                  ? 'border-[#0F2C59] bg-[#0F2C59] text-white'
                  : 'border-slate-200 bg-white text-[#0F2C59] hover:border-[#0F2C59]/40 hover:bg-sky-50'
              }`}
            >
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{locationMeta.displayNameAr}</span>
            </button>

            <button
              type="button"
              data-testid="toggle-prayer-notif-panel-btn"
              onClick={() => {
                setShowNotifPanel((v) => !v);
                setShowLocationPanel(false);
              }}
              aria-expanded={showNotifPanel}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors ${
                showNotifPanel
                  ? 'border-[#0F2C59] bg-[#0F2C59] text-white'
                  : 'border-slate-200 bg-white text-[#0F2C59] hover:border-[#0F2C59]/40 hover:bg-sky-50'
              }`}
            >
              <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>التنبيهات</span>
            </button>
          </div>
        </div>

        {/* Location & Calculation Method Drawer */}
        {showLocationPanel && (
          <div
            data-testid="prayer-location-panel"
            className="mt-4 space-y-3 rounded-2xl border border-sky-200 bg-white/95 p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-extrabold text-[#0F2C59]">تحديد الموقع وطريقة الحساب الفلكية</p>
              <button
                type="button"
                data-testid="use-gps-location-btn"
                disabled={gpsLoading}
                onClick={onRequestGpsLocation}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#0F2C59] px-3 text-xs font-bold text-white hover:bg-[#173E7A] disabled:opacity-60"
              >
                <LocateFixed className="h-3.5 w-3.5 text-[#FDB813]" aria-hidden="true" />
                <span>{gpsLoading ? 'جاري تحديد الموقع...' : 'تحديد موقعي (GPS)'}</span>
              </button>
            </div>

            {gpsError && (
              <p role="alert" data-testid="gps-location-error" className="text-xs font-semibold text-rose-600">
                {gpsError}
              </p>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="prayer-city-select" className="block text-[11px] font-bold text-slate-600">
                  الاختيار اليدوي للمدينة
                </label>
                <select
                  id="prayer-city-select"
                  data-testid="prayer-city-select"
                  value={location.mode === 'city' ? location.cityId : ''}
                  onChange={(e) => {
                    if (e.target.value) onSelectCity(e.target.value);
                  }}
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 bg-[#F4F7FA] px-3 text-xs font-bold text-[#0F2C59]"
                >
                  {location.mode === 'gps' && (
                    <option value="">{locationMeta.displayNameAr} (GPS حالي)</option>
                  )}
                  {CURATED_CITIES.map((city) => (
                    <option key={city.id} value={city.id}>
                      {city.nameAr} — {city.countryAr} ({city.timeZone})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="prayer-method-select" className="block text-[11px] font-bold text-slate-600">
                  طريقة الحساب الفلكي
                </label>
                <select
                  id="prayer-method-select"
                  data-testid="prayer-method-select"
                  value={methodId}
                  onChange={(e) => onChangeMethod(e.target.value as CalculationMethodId)}
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 bg-[#F4F7FA] px-3 text-xs font-bold text-[#0F2C59]"
                >
                  {(Object.keys(CALCULATION_METHODS) as CalculationMethodId[]).map((mId) => (
                    <option key={mId} value={mId}>
                      {CALCULATION_METHODS[mId].authorityAr}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold text-slate-600">مذهب العصر:</span>
                {(['shafi', 'hanafi'] as AsrJuristicMethod[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    data-testid={`asr-method-${m}`}
                    onClick={() => onChangeAsrMethod(m)}
                    aria-pressed={asrMethod === m}
                    className={`min-h-[34px] rounded-xl border px-3 text-[11px] font-bold ${
                      asrMethod === m
                        ? 'border-[#0F2C59] bg-[#0F2C59] text-white'
                        : 'border-slate-200 bg-[#F4F7FA] text-[#0F2C59]'
                    }`}
                  >
                    {m === 'shafi' ? 'الجمهور (الشافعي)' : 'الحنفي'}
                  </button>
                ))}
              </div>
            </div>

            <p className="rounded-xl bg-[#F4F7FA] px-3 py-2 text-[11px] leading-relaxed text-slate-600">
              المصدر: حساب فلكي محلي وفق <span className="font-bold text-[#0F2C59]">{methodInfo.nameAr}</span> ·{' '}
              {methodInfo.notesAr} قد يختلف التوقيت ±١-٢ دقيقة عن تقويم بعض المساجد المحلية.
            </p>
          </div>
        )}

        {/* Notification Settings & Honest Capability Notice */}
        {showNotifPanel && (
          <div
            data-testid="prayer-notif-panel"
            className="mt-4 space-y-3 rounded-2xl border border-sky-200 bg-white/95 p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-extrabold text-[#0F2C59]">إعدادات تنبيهات الصلاة والمتابعة</p>
              {notifCapabilities.browserSupported && notifCapabilities.browserPermission !== 'granted' && (
                <button
                  type="button"
                  data-testid="request-browser-notif-btn"
                  onClick={onRequestBrowserPermission}
                  className="min-h-[36px] rounded-xl bg-[#0F2C59] px-3 text-[11px] font-bold text-white"
                >
                  تفعيل إشعارات المتصفح
                </button>
              )}
              {notifCapabilities.browserPermission === 'granted' && (
                <span className="text-[11px] font-bold text-[#10B981]">إذن المتصفح ممنوح</span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label htmlFor="pre-reminder-select" className="block text-[11px] font-bold text-slate-600">
                  التنبيه المسبق قبل الأذان
                </label>
                <select
                  id="pre-reminder-select"
                  value={notifSettings.preReminderMinutes}
                  onChange={(e) =>
                    onUpdateNotifSettings((prev) => ({
                      ...prev,
                      preReminderMinutes: Number(e.target.value) as PreReminderMinutes,
                    }))
                  }
                  className="mt-1 min-h-[38px] w-full rounded-xl border border-slate-200 bg-[#F4F7FA] px-2.5 text-xs font-bold text-[#0F2C59]"
                >
                  {PRE_REMINDER_OPTIONS.map((mins) => (
                    <option key={mins} value={mins}>
                      {mins === 0 ? 'بدون تنبيه مسبق' : `قبل الأذان بـ ${mins} دقائق`}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="post-followup-delay" className="block text-[11px] font-bold text-slate-600">
                  متابعة المساعد بعد الأذان (إن لم تُؤكد)
                </label>
                <select
                  id="post-followup-delay"
                  value={notifSettings.postPrayerFollowUpEnabled ? notifSettings.postPrayerDelayMinutes : 0}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    onUpdateNotifSettings((prev) => ({
                      ...prev,
                      postPrayerFollowUpEnabled: val > 0,
                      postPrayerDelayMinutes: val > 0 ? val : prev.postPrayerDelayMinutes,
                    }));
                  }}
                  className="mt-1 min-h-[38px] w-full rounded-xl border border-slate-200 bg-[#F4F7FA] px-2.5 text-xs font-bold text-[#0F2C59]"
                >
                  <option value={0}>إيقاف سؤال المتابعة</option>
                  <option value={10}>بعد 10 دقائق</option>
                  <option value={15}>بعد 15 دقيقة</option>
                  <option value={25}>بعد 25 دقيقة</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 text-xs font-semibold text-[#0F2C59]">
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={notifSettings.soundEnabled}
                  onChange={(e) =>
                    onUpdateNotifSettings((prev) => ({ ...prev, soundEnabled: e.target.checked }))
                  }
                  className="h-4 w-4 accent-[#0F2C59]"
                />
                <span>صوت / أذان</span>
              </label>
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={notifSettings.vibrationEnabled}
                  onChange={(e) =>
                    onUpdateNotifSettings((prev) => ({ ...prev, vibrationEnabled: e.target.checked }))
                  }
                  className="h-4 w-4 accent-[#0F2C59]"
                />
                <span>اهتزاز</span>
              </label>
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={notifSettings.visualBannerEnabled}
                  onChange={(e) =>
                    onUpdateNotifSettings((prev) => ({
                      ...prev,
                      visualBannerEnabled: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-[#0F2C59]"
                />
                <span>بانر مرئي</span>
              </label>
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={notifSettings.respectQuietHours}
                  onChange={(e) =>
                    onUpdateNotifSettings((prev) => ({
                      ...prev,
                      respectQuietHours: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-[#0F2C59]"
                />
                <span>تطبيق ساعات الهدوء</span>
              </label>
            </div>

            {/* Honest Capability Distinction Box */}
            <div className="space-y-1 rounded-xl border border-slate-200 bg-[#F4F7FA] p-3 text-[11px] leading-relaxed text-slate-600">
              <p>• {notifCapabilities.openAppSummaryAr}</p>
              <p>• {notifCapabilities.backgroundTabSummaryAr}</p>
              <p className="font-semibold text-[#B45309]">• {notifCapabilities.closedAppHonestNoticeAr}</p>
            </div>
          </div>
        )}

        {/* Live Countdown Banner to Next Prayer */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-sky-200/80 bg-gradient-to-l from-sky-50/90 via-white to-amber-50/70 px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0F2C59] text-[#FDB813] shadow-sm">
              <Clock className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-600">
                {nextPrayer.isTomorrow ? 'الصلاة القادمة غداً' : 'الوقت المتبقي لصلاة'}
              </p>
              <p className="text-base font-bold text-[#0F2C59]">
                صلاة {nextPrayer.prayer.nameAr}{' '}
                <span className="text-xs font-semibold text-[#B45309] tabular-nums">
                  ({nextPrayer.prayer.time12Ar})
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-col items-end gap-1">
            <div
              data-testid="next-prayer-countdown"
              dir="ltr"
              className="tabular-nums text-2xl font-extrabold tracking-wider text-[#0F2C59] sm:text-3xl"
              aria-live="off"
            >
              {nextPrayer.formattedCountdown}
            </div>
            {onTestAlert && (
              <button
                type="button"
                data-testid="test-prayer-alert-btn"
                onClick={onTestAlert}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-600 transition-colors hover:bg-amber-100/70 hover:text-[#0F2C59] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59]"
              >
                <BellRing className="h-3 w-3 text-[#FDB813]" aria-hidden="true" />
                <span>تجربة تنبيه الصلاة</span>
              </button>
            )}
          </div>
        </div>

        {/* Full 6-Time Schedule (Fajr, Sunrise, Dhuhr, Asr, Maghrib, Isha) */}
        <div className="mt-4 divide-y divide-slate-100" data-testid="prayer-times-rows">
          {prayers.map((entry) => {
            if (!entry.isObligatoryPrayer) {
              // Sunrise row (informational, never counted as /5 prayer)
              return (
                <div
                  key={entry.id}
                  data-testid="prayer-row-sunrise"
                  className="flex min-h-[44px] items-center justify-between gap-2 bg-amber-50/35 px-3 py-1.5"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-100 text-[#B45309]">
                      <Sun className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                      <span className="text-sm font-bold text-[#0F2C59]">{entry.nameAr}</span>
                      <span className="mr-2 text-[11px] text-slate-500">
                        · وقت الشروق (انتهاء الفجر)
                      </span>
                    </div>
                  </div>
                  <span className="tabular-nums text-xs font-bold text-[#B45309] sm:text-sm">
                    {entry.time12Ar}
                  </span>
                </div>
              );
            }

            const pId = entry.id as PrayerId;
            const isCompleted = completedPrayers[pId];
            const isNext = !nextPrayer.isTomorrow && nextPrayer.prayer.id === entry.id;
            const isAdhanPlaying = playingAdhanPrayerId === pId;
            const isAlertEnabled = notifSettings.perPrayerEnabled[pId];

            return (
              <div
                key={entry.id}
                data-testid={`prayer-row-${entry.id}`}
                className={`flex min-h-[54px] items-center justify-between gap-2 px-1.5 py-1.5 transition-colors first:rounded-t-xl last:rounded-b-xl hover:bg-slate-50/90 md:min-h-[50px] ${
                  isNext ? 'bg-sky-50/70' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => onTogglePrayer(pId)}
                  aria-pressed={isCompleted}
                  aria-label={`تحديد صلاة ${entry.nameAr} (${entry.time12Ar}) ${
                    isCompleted ? 'كمكتملة' : 'كغير مكتملة'
                  }`}
                  className="group flex min-h-[44px] flex-1 items-center gap-3 rounded-xl px-1.5 text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59]"
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-all duration-200 ${
                      isCompleted
                        ? 'border-[#10B981] bg-[#10B981] text-white shadow-[0_4px_12px_rgba(16,185,129,0.3)]'
                        : isNext
                          ? 'border-[#0F2C59]/60 bg-sky-100/60 text-transparent'
                          : 'border-slate-300 bg-white text-transparent group-hover:border-[#10B981]'
                    }`}
                  >
                    <Check className="h-4 w-4 stroke-[2.75]" aria-hidden="true" />
                  </span>

                  <div>
                    <span
                      className={`text-sm font-bold transition-colors sm:text-base ${
                        isCompleted
                          ? 'text-slate-500'
                          : isNext
                            ? 'text-[#0F2C59]'
                            : 'text-slate-800'
                      }`}
                    >
                      صلاة {entry.nameAr}
                    </span>
                    {isNext && !isCompleted && (
                      <span className="mr-2 text-xs font-semibold text-[#0F2C59]">· القادمة</span>
                    )}
                    {isCompleted && (
                      <span className="mr-2 text-xs font-semibold text-[#10B981]">· تمّت</span>
                    )}
                  </div>
                </button>

                <div className="flex shrink-0 items-center gap-1.5">
                  <span
                    className={`tabular-nums text-xs font-semibold sm:text-sm ${
                      isNext ? 'text-[#0F2C59]' : isCompleted ? 'text-slate-400' : 'text-slate-600'
                    }`}
                  >
                    {entry.time12Ar}
                  </span>

                  <button
                    type="button"
                    data-testid={`prayer-notif-toggle-${entry.id}`}
                    aria-pressed={isAlertEnabled}
                    aria-label={`${isAlertEnabled ? 'كتم' : 'تفعيل'} تنبيه صلاة ${entry.nameAr}`}
                    onClick={() =>
                      onUpdateNotifSettings((prev) => ({
                        ...prev,
                        perPrayerEnabled: {
                          ...prev.perPrayerEnabled,
                          [pId]: !prev.perPrayerEnabled[pId],
                        },
                      }))
                    }
                    className={`flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl border transition-colors ${
                      isAlertEnabled
                        ? 'border-sky-200 bg-sky-50/70 text-[#0F2C59]'
                        : 'border-slate-200 bg-white text-slate-400'
                    }`}
                  >
                    {isAlertEnabled ? (
                      <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <BellOff className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>

                  <button
                    type="button"
                    data-testid={`adhan-toggle-${entry.id}`}
                    onClick={() => onToggleAdhan(pId)}
                    aria-pressed={isAdhanPlaying}
                    aria-label={
                      isAdhanPlaying
                        ? `إيقاف الأذان لصلاة ${entry.nameAr}`
                        : `تشغيل الأذان لصلاة ${entry.nameAr}`
                    }
                    className={`inline-flex min-h-[38px] items-center gap-1 rounded-xl border px-2.5 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59] ${
                      isAdhanPlaying
                        ? 'border-[#FDB813] bg-[#FDB813]/25 text-[#0F2C59]'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-[#0F2C59]/40 hover:text-[#0F2C59]'
                    }`}
                  >
                    {isAdhanPlaying ? (
                      <>
                        <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                        <span>إيقاف</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-3.5 w-3.5 text-[#0F2C59]" aria-hidden="true" />
                        <span>الأذان</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
