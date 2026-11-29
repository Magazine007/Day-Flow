import { BellRing, Check, Clock, Square, Volume2 } from 'lucide-react';
import {
  EGYPT_CITIES,
  EgyptCityId,
  NextPrayerInfo,
  PrayerId,
  PrayerTimeEntry,
} from '../utils/prayerTimes';
import { MosquePalmSilhouette } from './DayFlowBrandArt';

interface PrayerTimesCardProps {
  cityId: EgyptCityId;
  onChangeCity: (cityId: EgyptCityId) => void;
  prayers: PrayerTimeEntry[];
  nextPrayer: NextPrayerInfo;
  completedPrayers: Record<PrayerId, boolean>;
  onTogglePrayer: (prayerId: PrayerId) => void;
  playingAdhanPrayerId: PrayerId | null;
  onToggleAdhan: (prayerId: PrayerId) => void;
  onTestAlert?: () => void;
}

export function PrayerTimesCard({
  cityId,
  onChangeCity,
  prayers,
  nextPrayer,
  completedPrayers,
  onTogglePrayer,
  playingAdhanPrayerId,
  onToggleAdhan,
  onTestAlert,
}: PrayerTimesCardProps) {
  const completedCount = Object.values(completedPrayers).filter(Boolean).length;

  return (
    <section
      id="prayers-section"
      aria-label="مواقيت الصلاة"
      className="dayflow-card relative overflow-hidden rounded-3xl p-5 sm:p-6"
    >
      {/* Bright Sky & Subtle Mosque/Palm Silhouette Backdrop */}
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
        {/* Header row with City Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#0F2C59] sm:text-xl">مواقيت الصلاة</h2>
            <p className="mt-0.5 text-xs font-medium text-slate-600">
              {EGYPT_CITIES[cityId].regionAr} · {completedCount} من 5 صلوات
            </p>
          </div>

          {/* City Segmented Switcher: Cairo / Suez */}
          <div
            role="group"
            aria-label="اختيار المدينة"
            className="inline-flex rounded-xl border border-slate-200 bg-[#F4F7FA] p-1"
          >
            {(['cairo', 'suez'] as EgyptCityId[]).map((id) => {
              const active = cityId === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onChangeCity(id)}
                  aria-pressed={active}
                  className={`min-h-[38px] whitespace-nowrap rounded-lg px-3.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59] ${
                    active
                      ? 'bg-[#0F2C59] text-white shadow-sm'
                      : 'text-slate-600 hover:text-[#0F2C59]'
                  }`}
                >
                  {EGYPT_CITIES[id].nameAr}
                </button>
              );
            })}
          </div>
        </div>

        {/* Live Countdown Banner to Next Prayer */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-sky-200/80 bg-gradient-to-l from-sky-50/90 via-white to-amber-50/70 px-4 py-4">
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
                <span className="text-xs font-semibold text-[#B45309]">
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
                onClick={onTestAlert}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-600 transition-colors hover:bg-amber-100/70 hover:text-[#0F2C59] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59]"
              >
                <BellRing className="h-3 w-3 text-[#FDB813]" aria-hidden="true" />
                <span>تجربة نغمة التنبيه</span>
              </button>
            )}
          </div>
        </div>

        {/* 5 Daily Prayers List */}
        <div className="mt-4 divide-y divide-slate-100">
          {prayers.map((prayer) => {
            const isCompleted = completedPrayers[prayer.id];
            const isNext = !nextPrayer.isTomorrow && nextPrayer.prayer.id === prayer.id;
            const isAdhanPlaying = playingAdhanPrayerId === prayer.id;

            return (
              <div
                key={prayer.id}
                className={`flex min-h-[54px] items-center justify-between gap-2 px-1.5 py-1.5 transition-colors first:rounded-t-xl last:rounded-b-xl hover:bg-slate-50/90 md:min-h-[50px] ${
                  isNext ? 'bg-sky-50/70' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => onTogglePrayer(prayer.id)}
                  aria-pressed={isCompleted}
                  aria-label={`تحديد صلاة ${prayer.nameAr} (${prayer.time12Ar}) ${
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
                      صلاة {prayer.nameAr}
                    </span>
                    {isNext && !isCompleted && (
                      <span className="mr-2 text-xs font-semibold text-[#0F2C59]">· القادمة</span>
                    )}
                    {isCompleted && (
                      <span className="mr-2 text-xs font-semibold text-[#10B981]">· تمّت</span>
                    )}
                  </div>
                </button>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`tabular-nums text-xs font-semibold sm:text-sm ${
                      isNext ? 'text-[#0F2C59]' : isCompleted ? 'text-slate-400' : 'text-slate-600'
                    }`}
                  >
                    {prayer.time12Ar}
                  </span>

                  <button
                    type="button"
                    data-testid={`adhan-toggle-${prayer.id}`}
                    onClick={() => onToggleAdhan(prayer.id)}
                    aria-pressed={isAdhanPlaying}
                    aria-label={
                      isAdhanPlaying
                        ? `إيقاف الأذان لصلاة ${prayer.nameAr}`
                        : `تشغيل الأذان لصلاة ${prayer.nameAr}`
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
                        <span>إيقاف الأذان</span>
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
