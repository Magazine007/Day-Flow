import { useState } from 'react';
import { Calendar, Check, ChevronLeft, ChevronRight, Clock, Info } from 'lucide-react';
import { DayFlowStoreV2 } from '../../utils/dayFlowStoreTypes';
import { PrayerId, PrayerTimeEntry } from '../../utils/prayerTimes';
import {
  OBLIGATORY_PRAYER_IDS,
  calculateObligatoryPrayerStats,
  getDailyLogSafe,
  getRecentDateKeys,
} from '../../utils/worshipCenterLogic';
import {
  formatArabicDateKey,
  formatShortArabicDateKey,
  shiftDateKey,
} from './worshipUiHelpers';

const PRAYER_NAMES_AR: Record<PrayerId, string> = {
  fajr: 'الفجر',
  dhuhr: 'الظهر',
  asr: 'العصر',
  maghrib: 'المغرب',
  isha: 'العشاء',
};

interface ObligatoryPrayersSectionProps {
  storeState: DayFlowStoreV2;
  todayDateKey: string;
  timeZone: string;
  todayPrayers: PrayerTimeEntry[];
  onSetPrayerCompleted: (dateKey: string, prayerId: PrayerId, completed: boolean) => void;
}

export function ObligatoryPrayersSection({
  storeState,
  todayDateKey,
  timeZone,
  todayPrayers,
  onSetPrayerCompleted,
}: ObligatoryPrayersSectionProps) {
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayDateKey);
  const selectedDay = getDailyLogSafe(storeState, selectedDateKey);
  const stats = calculateObligatoryPrayerStats(selectedDay.prayersCompleted);
  const recentDates = getRecentDateKeys(todayDateKey, 7);
  const isSelectedToday = selectedDateKey === todayDateKey;

  const todayTimesMap = new Map<PrayerId, PrayerTimeEntry>();
  for (const p of todayPrayers) {
    if (p.isObligatoryPrayer) {
      todayTimesMap.set(p.id as PrayerId, p);
    }
  }

  return (
    <div className="space-y-6">
      <section aria-label="سجل الصلوات المفروضة" className="dayflow-card rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col gap-4 border-b border-slate-100 pb-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-xl font-extrabold text-[#0F2C59]">الصلوات المفروضة الخمس</h1>
            <p className="mt-1 text-xs text-slate-600">
              {formatArabicDateKey(selectedDateKey, timeZone)}
              {isSelectedToday ? ' · اليوم' : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedDateKey((d) => shiftDateKey(d, -1))}
              aria-label="اليوم السابق"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white text-[#0F2C59] hover:bg-sky-50"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>

            <label className="relative flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-[#F4F7FA] px-3 text-xs font-bold text-[#0F2C59]">
              <Calendar className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
              <input
                type="date"
                data-testid="obligatory-date-input"
                aria-label="اختيار تاريخ سجل الصلوات"
                value={selectedDateKey}
                onChange={(e) => {
                  if (e.target.value) setSelectedDateKey(e.target.value);
                }}
                className="bg-transparent text-xs font-bold text-[#0F2C59] focus:outline-none"
              />
            </label>

            <button
              type="button"
              onClick={() => setSelectedDateKey((d) => shiftDateKey(d, 1))}
              aria-label="اليوم التالي"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white text-[#0F2C59] hover:bg-sky-50"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>

            {!isSelectedToday && (
              <button
                type="button"
                onClick={() => setSelectedDateKey(todayDateKey)}
                className="min-h-[44px] rounded-xl bg-[#0F2C59] px-3 text-xs font-bold text-white hover:bg-[#173D7A]"
              >
                اليوم
              </button>
            )}
          </div>
        </div>

        {/* Strict 5-Prayer Score Summary */}
        <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-emerald-200/80 bg-emerald-50/55 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-bold text-[#059669]">إتمام الفروض الخمسة لهذا اليوم</p>
            <p
              data-testid="obligatory-stats-text"
              className="mt-1 tabular-nums text-lg font-extrabold text-[#0F2C59]"
            >
              {stats.completedCount} من {stats.totalCount} صلوات ({stats.percentage}%)
            </p>
          </div>
          <div
            role="progressbar"
            aria-label="نسبة الصلوات المفروضة"
            aria-valuenow={stats.percentage}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-3 w-full overflow-hidden rounded-full bg-white sm:w-56"
          >
            <div
              className="h-full rounded-full bg-[#10B981] transition-all duration-300"
              style={{ width: `${stats.percentage}%` }}
            />
          </div>
        </div>

        {/* Honest Calculation Scope Note */}
        <p className="mt-3 flex items-start gap-2 rounded-2xl border border-sky-100 bg-sky-50/60 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#0F2C59]" aria-hidden="true" />
          <span>
            يُحتسب هذا السجل من الصلوات الخمس المفروضة فقط ويمكنك تعديله أو تصحيحه في أي وقت، ولا يَدّعي قياس الأداء في أول الوقت أو استنتاج الفوائت تلقائياً.
          </span>
        </p>

        {/* Five Obligatory Prayer Toggles */}
        <div className="mt-4 divide-y divide-slate-100">
          {OBLIGATORY_PRAYER_IDS.map((prayerId) => {
            const done = Boolean(selectedDay.prayersCompleted[prayerId]);
            const timeEntry = isSelectedToday ? todayTimesMap.get(prayerId) : undefined;
            return (
              <div
                key={prayerId}
                className="flex min-h-[60px] flex-wrap items-center justify-between gap-3 py-3"
              >
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    data-testid={`obligatory-toggle-${prayerId}`}
                    onClick={() => onSetPrayerCompleted(selectedDateKey, prayerId, !done)}
                    aria-pressed={done}
                    aria-label={`${PRAYER_NAMES_AR[prayerId]}: ${done ? 'متمة — اضغط للتصحيح' : 'تسجيل إتمام'}`}
                    className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-2xl border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59] ${
                      done
                        ? 'border-[#10B981] bg-[#10B981] text-white shadow-xs'
                        : 'border-slate-300 bg-white text-slate-400 hover:border-[#0F2C59]'
                    }`}
                  >
                    <Check className="h-5 w-5 stroke-[2.5]" aria-hidden="true" />
                  </button>
                  <div>
                    <p className="text-sm font-extrabold text-[#0F2C59]">
                      صلاة {PRAYER_NAMES_AR[prayerId]}
                    </p>
                    <p className="text-xs text-slate-500">
                      {done ? 'مسجلة كصلاة مؤداة (اضغط للتعديل إذا أخطأت)' : 'لم تُسجل بعد لهذا التاريخ'}
                    </p>
                  </div>
                </div>

                {timeEntry ? (
                  <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-[#F4F7FA] px-3 py-1.5 tabular-nums text-xs font-bold text-[#0F2C59]">
                    <Clock className="h-3.5 w-3.5 text-[#B45309]" aria-hidden="true" />
                    <span>{timeEntry.time12Ar}</span>
                  </span>
                ) : (
                  <span className="text-xs font-semibold text-slate-400">سجل تاريخي</span>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Recent 7-Day Obligatory Prayer History */}
      <section aria-label="ملخص الأيام السبعة الأخيرة للصلوات" className="dayflow-card rounded-3xl p-5">
        <h2 className="text-base font-extrabold text-[#0F2C59]">ملخص آخر ٧ أيام (للفروض الخمسة فقط)</h2>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {recentDates.map((dKey) => {
            const dLog = getDailyLogSafe(storeState, dKey);
            const dStats = calculateObligatoryPrayerStats(dLog.prayersCompleted);
            const active = dKey === selectedDateKey;
            return (
              <button
                key={dKey}
                type="button"
                data-testid={`obligatory-history-${dKey}`}
                onClick={() => setSelectedDateKey(dKey)}
                className={`flex min-h-[56px] items-center justify-between rounded-2xl border p-3 text-right transition-colors ${
                  active
                    ? 'border-[#0F2C59] bg-sky-50'
                    : 'border-slate-100 bg-[#F4F7FA] hover:border-[#0F2C59]/30'
                }`}
              >
                <div>
                  <p className="text-xs font-bold text-[#0F2C59]">
                    {dKey === todayDateKey ? 'اليوم' : formatShortArabicDateKey(dKey, timeZone)}
                  </p>
                  <p dir="ltr" className="mt-0.5 tabular-nums text-[11px] text-slate-500">
                    {dKey}
                  </p>
                </div>
                <span
                  dir="ltr"
                  className={`tabular-nums text-sm font-extrabold ${
                    dStats.completedCount === 5 ? 'text-[#059669]' : 'text-[#0F2C59]'
                  }`}
                >
                  {dStats.completedCount} / 5
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
