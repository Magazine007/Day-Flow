import {
  ArrowLeft,
  Bell,
  BookOpen,
  CalendarHeart,
  CheckCircle2,
  Compass,
  Headphones,
  Moon,
  Sparkles,
  Sun,
} from 'lucide-react';
import { DayFlowStoreV2 } from '../../utils/dayFlowStoreTypes';
import { NextPrayerInfo } from '../../utils/prayerTimes';
import { buildWorshipDashboardSummary } from '../../utils/worshipCenterLogic';
import { FastingReminderInfo } from '../../utils/worshipData';
import { QuranStreamStatus } from '../GlobalQuranPlayer';
import {
  FASTING_CATEGORY_LABELS,
  FASTING_STATUS_LABELS,
  WorshipSectionId,
  formatArabicDateKey,
} from './worshipUiHelpers';

interface WorshipDashboardSectionProps {
  storeState: DayFlowStoreV2;
  todayDateKey: string;
  activeQiyamNightKey: string;
  timeZone: string;
  localHours: number;
  nextPrayer: NextPrayerInfo;
  fastingInfo: FastingReminderInfo;
  globalQuranStatus: QuranStreamStatus;
  globalQuranSurahName: string;
  onNavigateSection: (section: WorshipSectionId) => void;
  onOpenGlobalQuran: () => void;
}

export function WorshipDashboardSection({
  storeState,
  todayDateKey,
  activeQiyamNightKey,
  timeZone,
  localHours,
  nextPrayer,
  fastingInfo,
  globalQuranStatus,
  globalQuranSurahName,
  onNavigateSection,
  onOpenGlobalQuran,
}: WorshipDashboardSectionProps) {
  const summary = buildWorshipDashboardSummary(storeState, todayDateKey, activeQiyamNightKey);
  const quranRatio =
    summary.quran.totalTargetAyahs > 0
      ? Math.round((summary.quran.totalMemorizedAyahs / summary.quran.totalTargetAyahs) * 100)
      : 0;

  const isMorningWindow = localHours >= 4 && localHours < 13;
  const isEveningWindow = localHours >= 15 && localHours < 22;

  return (
    <div className="space-y-6">
      {/* Top Overview Intro & Global Quran Player Quick Access */}
      <section
        aria-label="ملخص مركز العبادات اليومي"
        className="dayflow-card-warm relative overflow-hidden rounded-3xl p-5 sm:p-6"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-bold text-[#B45309]">
              مركز العبادات والروحانيات · {formatArabicDateKey(todayDateKey, timeZone)}
            </p>
            <h1 className="mt-1 text-xl font-extrabold text-[#0F2C59] sm:text-2xl">
              عباداتك اليومية في مسارات مستقلة واضحة
            </h1>
            <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-slate-600 sm:text-sm">
              تُحسب الصلوات المفروضة منفصلة تماماً عن السنن والنوافل والقرآن والأذكار، دون دمج مضلّل في نسبة واحدة.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              data-testid="dashboard-open-quran-player"
              onClick={onOpenGlobalQuran}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-[#0F2C59] px-4 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#173D7A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59] sm:text-sm"
            >
              <Headphones className="h-4 w-4 text-[#FDB813]" aria-hidden="true" />
              <span>
                {globalQuranStatus === 'playing'
                  ? `يعمل الآن: سورة ${globalQuranSurahName}`
                  : `مشغل القرآن (${globalQuranSurahName})`}
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Four Strictly Separated Pillar Cards */}
      <section aria-label="الأركان الأربعة المستقلة" className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Pillar 1: Obligatory Prayers */}
        <article
          data-testid="pillar-obligatory-card"
          className="dayflow-card flex flex-col justify-between rounded-3xl p-5"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-[#10B981]" aria-hidden="true" />
                <h2 className="text-base font-extrabold text-[#0F2C59]">١. الصلوات المفروضة</h2>
              </div>
              <span
                dir="ltr"
                data-testid="dashboard-obligatory-ratio"
                className="tabular-nums text-sm font-extrabold text-[#0F2C59]"
              >
                {summary.obligatory.completedCount} / {summary.obligatory.totalCount}
              </span>
            </div>

            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              تُحتسب النسبة من الفروض الخمسة اليومية فقط ({summary.obligatory.percentage}%).
            </p>

            <div
              role="progressbar"
              aria-label="إتمام الصلوات الخمس اليوم"
              aria-valuenow={summary.obligatory.completedCount}
              aria-valuemin={0}
              aria-valuemax={5}
              className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
            >
              <div
                className="h-full rounded-full bg-[#10B981] transition-all duration-300"
                style={{ width: `${summary.obligatory.percentage}%` }}
              />
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
            <span className="text-xs font-semibold text-slate-600">
              القادمة: {nextPrayer.prayer.nameAr} ({nextPrayer.prayer.time12Ar})
            </span>
            <button
              type="button"
              data-testid="dashboard-nav-prayers"
              onClick={() => onNavigateSection('prayers')}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-sky-50 px-3 text-xs font-bold text-[#0F2C59] hover:bg-sky-100"
            >
              <span>متابعة الفروض</span>
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </article>

        {/* Pillar 2: Optional Worship (Rawatib, Nawafil, Qiyam, Fasting) */}
        <article
          data-testid="pillar-optional-card"
          className="dayflow-card flex flex-col justify-between rounded-3xl p-5"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Moon className="h-5 w-5 text-[#B45309]" aria-hidden="true" />
                <h2 className="text-base font-extrabold text-[#0F2C59]">٢. الرواتب والنوافل والصيام</h2>
              </div>
              <span className="tabular-nums text-xs font-bold text-[#B45309]">
                عبادات تطوعية مستقلة
              </span>
            </div>

            <dl className="mt-3 grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-2xl border border-slate-100 bg-[#F4F7FA] p-2.5">
                <dt className="text-slate-500">السنن الرواتب</dt>
                <dd className="mt-0.5 tabular-nums font-extrabold text-[#0F2C59]">
                  {summary.optional.rawatibCompletedRakaat} / {summary.optional.rawatibTotalRakaat} ركعة
                </dd>
              </div>
              <div className="rounded-2xl border border-slate-100 bg-[#F4F7FA] p-2.5">
                <dt className="text-slate-500">النوافل المفعلة</dt>
                <dd className="mt-0.5 tabular-nums font-extrabold text-[#0F2C59]">
                  {summary.optional.activeNawafilCompletedCount} / {summary.optional.activeNawafilTotalCount}
                </dd>
              </div>
              <div className="rounded-2xl border border-slate-100 bg-[#F4F7FA] p-2.5">
                <dt className="text-slate-500">قيام الليلة ({summary.optional.qiyamNightKey})</dt>
                <dd className="mt-0.5 tabular-nums font-extrabold text-[#0F2C59]">
                  {summary.optional.qiyamSessionsCount} جلسات · {summary.optional.qiyamTotalRakaat} ركعة
                </dd>
              </div>
              <div className="rounded-2xl border border-slate-100 bg-[#F4F7FA] p-2.5">
                <dt className="text-slate-500">حالة الصيام اليوم</dt>
                <dd className="mt-0.5 font-extrabold text-[#0F2C59]">
                  {summary.optional.fastingToday
                    ? `${FASTING_CATEGORY_LABELS[summary.optional.fastingToday.category]} · ${FASTING_STATUS_LABELS[summary.optional.fastingToday.status]}`
                    : 'غير مسجل'}
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              data-testid="dashboard-nav-nawafil"
              onClick={() => onNavigateSection('nawafil')}
              className="min-h-[44px] rounded-xl bg-amber-50 px-3 text-xs font-bold text-[#B45309] hover:bg-amber-100"
            >
              الرواتب والنوافل
            </button>
            <button
              type="button"
              data-testid="dashboard-nav-fasting"
              onClick={() => onNavigateSection('fasting')}
              className="min-h-[44px] rounded-xl bg-sky-50 px-3 text-xs font-bold text-[#0F2C59] hover:bg-sky-100"
            >
              الصيام
            </button>
            <button
              type="button"
              data-testid="dashboard-nav-qiyam"
              onClick={() => onNavigateSection('qiyam')}
              className="min-h-[44px] rounded-xl bg-sky-50 px-3 text-xs font-bold text-[#0F2C59] hover:bg-sky-100"
            >
              القيام
            </button>
          </div>
        </article>

        {/* Pillar 3: Personal Quran Goals */}
        <article
          data-testid="pillar-quran-card"
          className="dayflow-card flex flex-col justify-between rounded-3xl p-5"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-[#0F2C59]" aria-hidden="true" />
                <h2 className="text-base font-extrabold text-[#0F2C59]">٣. أهداف القرآن والحفظ</h2>
              </div>
              <span className="tabular-nums text-xs font-bold text-[#059669]">
                {summary.quran.totalLearningSessionsCount} جلسة مسجلة
              </span>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-2xl border border-slate-100 bg-[#F4F7FA] p-2.5">
                <p className="text-slate-500">خطط الحفظ النشطة</p>
                <p className="mt-0.5 tabular-nums font-extrabold text-[#0F2C59]">
                  {summary.quran.activeMemorizationPlansCount} خطط
                </p>
              </div>
              <div className="rounded-2xl border border-slate-100 bg-[#F4F7FA] p-2.5">
                <p className="text-slate-500">خطط المراجعة النشطة</p>
                <p className="mt-0.5 tabular-nums font-extrabold text-[#0F2C59]">
                  {summary.quran.activeRevisionPlansCount} خطط
                </p>
              </div>
            </div>

            <div className="mt-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600">الآيات المحفوظة ضمن الخطط</span>
                <span dir="ltr" className="tabular-nums font-extrabold text-[#0F2C59]">
                  {summary.quran.totalMemorizedAyahs} / {summary.quran.totalTargetAyahs} ({quranRatio}%)
                </span>
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-[#0F2C59] transition-all duration-300"
                  style={{ width: `${quranRatio}%` }}
                />
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
            <span className="text-xs font-semibold text-slate-600">
              {summary.quran.todayWirdDone ? 'تم تسجيل ورد التلاوة اليوم' : 'خطط شخصية مرنة'}
            </span>
            <button
              type="button"
              data-testid="dashboard-nav-quran"
              onClick={() => onNavigateSection('quran')}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-sky-50 px-3 text-xs font-bold text-[#0F2C59] hover:bg-sky-100"
            >
              <span>خطط الحفظ والمراجعة</span>
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </article>

        {/* Pillar 4: Daily Spiritual Routines */}
        <article
          data-testid="pillar-spiritual-card"
          className="dayflow-card flex flex-col justify-between rounded-3xl p-5"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-[#FDB813]" aria-hidden="true" />
                <h2 className="text-base font-extrabold text-[#0F2C59]">٤. الذكر والروحانيات اليومية</h2>
              </div>
              <span className="tabular-nums text-xs font-bold text-[#B45309]">
                مفضلة الأذكار: {summary.dailySpiritual.azkarFavoritesCount}
              </span>
            </div>

            <dl className="mt-3 grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-2xl border border-slate-100 bg-[#F4F7FA] p-2.5">
                <dt className="text-slate-500">الأذكار المتمة اليوم</dt>
                <dd className="mt-0.5 tabular-nums font-extrabold text-[#0F2C59]">
                  {summary.dailySpiritual.azkarCompletedCount} / {summary.dailySpiritual.azkarTotalCount}
                </dd>
              </div>
              <div className="rounded-2xl border border-slate-100 bg-[#F4F7FA] p-2.5">
                <dt className="text-slate-500">التسبيح اليوم / الكلي</dt>
                <dd className="mt-0.5 tabular-nums font-extrabold text-[#0F2C59]">
                  {summary.dailySpiritual.tasbihTodayTotal} · ({summary.dailySpiritual.tasbihGlobalTotal})
                </dd>
              </div>
              <div className="col-span-2 rounded-2xl border border-slate-100 bg-[#F4F7FA] p-2.5">
                <dt className="text-slate-500">أسماء الله الحسنى المحفوظة</dt>
                <dd className="mt-0.5 tabular-nums font-extrabold text-[#0F2C59]">
                  {summary.dailySpiritual.memorizedAsmaCount} / 99 اسماً
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              data-testid="dashboard-nav-azkar"
              onClick={() => onNavigateSection('azkar')}
              className="min-h-[44px] rounded-xl bg-sky-50 px-3 text-xs font-bold text-[#0F2C59] hover:bg-sky-100"
            >
              الأذكار
            </button>
            <button
              type="button"
              data-testid="dashboard-nav-tasbih"
              onClick={() => onNavigateSection('tasbih')}
              className="min-h-[44px] rounded-xl bg-amber-50 px-3 text-xs font-bold text-[#B45309] hover:bg-amber-100"
            >
              السبحة
            </button>
            <button
              type="button"
              data-testid="dashboard-nav-spiritual"
              onClick={() => onNavigateSection('spiritual')}
              className="min-h-[44px] rounded-xl bg-emerald-50 px-3 text-xs font-bold text-[#059669] hover:bg-emerald-100"
            >
              الابتهالات والأسماء
            </button>
          </div>
        </article>
      </section>

      {/* Upcoming Worship Reminders */}
      <section aria-label="تذكيرات العبادات القادمة" className="dayflow-card rounded-3xl p-5">
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
          <h2 className="text-base font-extrabold text-[#0F2C59]">تذكيرات ولطائف العبادة القادمة</h2>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
          <button
            type="button"
            onClick={() => onNavigateSection('prayers')}
            className="flex min-h-[76px] items-start gap-3 rounded-2xl border border-slate-100 bg-[#F4F7FA] p-3.5 text-right transition-colors hover:border-[#0F2C59]/30"
          >
            <Compass className="mt-0.5 h-5 w-5 shrink-0 text-[#10B981]" aria-hidden="true" />
            <div>
              <p className="text-xs font-bold text-[#0F2C59]">
                الصلاة القادمة: {nextPrayer.prayer.nameAr}
              </p>
              <p className="mt-1 tabular-nums text-xs text-slate-600">
                {nextPrayer.prayer.time12Ar} · المتبقي {nextPrayer.formattedCountdown}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateSection('azkar')}
            className="flex min-h-[76px] items-start gap-3 rounded-2xl border border-slate-100 bg-[#F4F7FA] p-3.5 text-right transition-colors hover:border-[#0F2C59]/30"
          >
            {isEveningWindow ? (
              <Moon className="mt-0.5 h-5 w-5 shrink-0 text-[#0F2C59]" aria-hidden="true" />
            ) : (
              <Sun className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309]" aria-hidden="true" />
            )}
            <div>
              <p className="text-xs font-bold text-[#0F2C59]">
                {isMorningWindow
                  ? 'وقت أذكار الصباح'
                  : isEveningWindow
                    ? 'وقت أذكار المساء'
                    : 'أذكار النوم والاستيقاظ ودبر الصلوات'}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                متم اليوم {summary.dailySpiritual.azkarCompletedCount} من {summary.dailySpiritual.azkarTotalCount} ذكر
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateSection('fasting')}
            className="flex min-h-[76px] items-start gap-3 rounded-2xl border border-slate-100 bg-[#F4F7FA] p-3.5 text-right transition-colors hover:border-[#0F2C59]/30"
          >
            <CalendarHeart className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309]" aria-hidden="true" />
            <div>
              <p className="text-xs font-bold text-[#0F2C59]">{fastingInfo.hijriDateFormatted}</p>
              <p className="mt-1 text-xs text-slate-600">{fastingInfo.upcomingTip}</p>
            </div>
          </button>
        </div>
      </section>
    </div>
  );
}
