import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Info,
  MinusCircle,
  MoonStar,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { addDaysToDateKey } from '../utils/dayFlowLogic';
import { StoreMutation } from '../utils/dayFlowStore';
import {
  DayFlowStoreV2,
  FastingCategory,
  FastingStatus,
} from '../utils/dayFlowStoreTypes';
import { PrayerId } from '../utils/prayerTimes';
import { playNavSound, playPopSound } from '../utils/soundEngine';
import {
  ACTIVITY_STATUS_LABELS_AR,
  ActivityStatus,
  DailyGradeId,
  ReportCategoryId,
  ReportEditTarget,
  ReportWorshipSection,
  calculateDailyAchievementReport,
  getAvailableReportDateKeys,
} from '../utils/zadDailyReport';
import {
  formatArabicDateKey,
  formatShortArabicDateKey,
} from './worship/worshipUiHelpers';

interface ZadDailyReportSectionProps {
  storeState: DayFlowStoreV2;
  todayDateKey: string;
  onDispatchMutation: (mutation: StoreMutation) => void;
  onOpenTasks?: () => void;
  onOpenWorshipSection?: (section: ReportWorshipSection) => void;
}

type CategoryFilterMode = 'all' | 'scored' | 'optional';

function StatusIndicator({ status }: { status: ActivityStatus }) {
  const label = ACTIVITY_STATUS_LABELS_AR[status];
  if (status === 'completed') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#10B981]" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }
  if (status === 'partial') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B45309]">
        <Clock className="h-4 w-4 shrink-0 text-[#FDB813]" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }
  if (status === 'not_completed') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-700">
        <XCircle className="h-4 w-4 shrink-0 text-rose-500" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
      <MinusCircle className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

function getGradeColorClass(gradeId: DailyGradeId): string {
  switch (gradeId) {
    case 'excellent':
      return 'text-emerald-700';
    case 'very_good':
      return 'text-[#0F2C59]';
    case 'good':
      return 'text-sky-700';
    case 'acceptable':
      return 'text-[#B45309]';
    case 'needs_improvement':
      return 'text-amber-800';
    case 'unrecorded':
      return 'text-slate-600';
  }
}

export function ZadDailyReportSection({
  storeState,
  todayDateKey,
  onDispatchMutation,
  onOpenTasks,
  onOpenWorshipSection,
}: ZadDailyReportSectionProps) {
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayDateKey);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilterMode>('all');
  const [showFormulaDetails, setShowFormulaDetails] = useState<boolean>(false);
  const [fastingEditOpen, setFastingEditOpen] = useState<boolean>(false);
  const [fastingCategoryDraft, setFastingCategoryDraft] = useState<FastingCategory>('voluntary');
  const [fastingStatusDraft, setFastingStatusDraft] = useState<FastingStatus>('completed');
  const [fastingCustomLabelDraft, setFastingCustomLabelDraft] = useState<string>('');

  const availableDates = useMemo(
    () => getAvailableReportDateKeys(storeState, todayDateKey, 7),
    [storeState, todayDateKey]
  );

  const report = useMemo(
    () => calculateDailyAchievementReport(storeState, selectedDateKey, todayDateKey),
    [storeState, selectedDateKey, todayDateKey]
  );

  const isSelectedToday = selectedDateKey === todayDateKey;
  const prevDateKey = addDaysToDateKey(selectedDateKey, -1);
  const nextDateKey = addDaysToDateKey(selectedDateKey, 1);
  const canGoNext = selectedDateKey < todayDateKey;

  const handleOpenTarget = (target: ReportEditTarget) => {
    playNavSound();
    if (target.kind === 'tasks') {
      onOpenTasks?.();
    } else {
      onOpenWorshipSection?.(target.section);
    }
  };

  const handleTogglePrayerInline = (prayerId: PrayerId, currentCompleted: boolean) => {
    playPopSound();
    onDispatchMutation({
      type: 'SET_PRAYER_COMPLETED',
      dateKey: selectedDateKey,
      prayerId,
      completed: !currentCompleted,
      nowMs: Date.now(),
    });
  };

  const handleToggleTaskInline = (taskId: string, currentCompleted: boolean) => {
    playPopSound();
    onDispatchMutation({
      type: 'TOGGLE_TASK_COMPLETED',
      taskId,
      dateKey: selectedDateKey,
      completed: !currentCompleted,
      nowMs: Date.now(),
    });
  };

  const handleToggleRawatibInline = (rawatibId: string, currentCompleted: boolean) => {
    playPopSound();
    onDispatchMutation({
      type: 'SET_RAWATIB',
      dateKey: selectedDateKey,
      rawatibId,
      completed: !currentCompleted,
      nowMs: Date.now(),
    });
  };

  const handleToggleNafilInline = (nafilId: string, currentCompleted: boolean, count?: number) => {
    playPopSound();
    onDispatchMutation({
      type: 'SET_NAFIL_DAY_RECORD',
      dateKey: selectedDateKey,
      nafilId,
      completed: !currentCompleted,
      count,
      nowMs: Date.now(),
    });
  };

  const handleUpdateRecitationPages = (nextPages: number, markWird?: boolean) => {
    playPopSound();
    const clamped = Math.max(0, Math.min(100, Math.round(nextPages)));
    const targetPages = Math.max(1, report.quranRecitation.dailyPagesTarget);
    const nextWirdDone =
      typeof markWird === 'boolean'
        ? markWird
        : clamped >= targetPages && report.quranRecitation.dailyPagesTarget > 0;
    onDispatchMutation({
      type: 'UPDATE_WORSHIP_PROGRESS',
      dateKey: selectedDateKey,
      patch: {
        quranPagesRead: clamped,
        quranWirdDone: nextWirdDone,
      },
      nowMs: Date.now(),
    });
  };

  const handleToggleWorshipQuickFlag = (
    field: 'morningAzkarDone' | 'eveningAzkarDone' | 'quranHifzDone' | 'quranReviewDone',
    currentVal: boolean
  ) => {
    playPopSound();
    onDispatchMutation({
      type: 'UPDATE_WORSHIP_PROGRESS',
      dateKey: selectedDateKey,
      patch: { [field]: !currentVal },
      nowMs: Date.now(),
    });
  };

  const handleSaveFastingInline = () => {
    if (fastingCategoryDraft === 'custom' && !fastingCustomLabelDraft.trim()) return;
    playPopSound();
    onDispatchMutation({
      type: 'SET_FASTING_RECORD',
      dateKey: selectedDateKey,
      record: {
        category: fastingCategoryDraft,
        customCategoryLabel:
          fastingCategoryDraft === 'custom' ? fastingCustomLabelDraft.trim() : undefined,
        status: fastingStatusDraft,
      },
      nowMs: Date.now(),
    });
    setFastingEditOpen(false);
  };

  const handleClearFastingInline = () => {
    playNavSound();
    onDispatchMutation({
      type: 'DELETE_FASTING_RECORD',
      dateKey: selectedDateKey,
      nowMs: Date.now(),
    });
    setFastingEditOpen(false);
  };

  const visibleGroups = report.categoryGroups.filter((g) => {
    if (categoryFilter === 'scored') return g.isObligatoryOrCore;
    if (categoryFilter === 'optional') return !g.isObligatoryOrCore;
    return true;
  });

  const isCategoryVisible = (id: ReportCategoryId) => visibleGroups.some((g) => g.id === id);

  return (
    <section
      data-testid="zad-daily-report-section"
      aria-label="حصاد اليوم وتقييم الإنجاز"
      className="space-y-5"
    >
      {/* 1. Prominent Header + Date Selection + Score & Grade Card */}
      <div className="dayflow-card-warm rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col gap-4 border-b border-amber-100/80 pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-bold text-[#B45309]">
              التقرير اليومي الشامل ·{' '}
              <span data-testid="report-selected-date-label">
                {formatArabicDateKey(selectedDateKey, report.timeZone)}
              </span>{' '}
              · {isSelectedToday ? 'اليوم الحالي' : 'سجل يوم سابق'}
            </p>
            <h2 className="mt-1 text-xl font-extrabold text-[#0F2C59] sm:text-2xl">
              حصاد اليوم وتقييم الإنجاز
            </h2>
          </div>

          {/* Date Selector Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="report-prev-day-btn"
              onClick={() => {
                playNavSound();
                setSelectedDateKey(prevDateKey);
              }}
              aria-label="اليوم السابق"
              className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-amber-200 bg-white px-3 text-xs font-bold text-[#0F2C59] hover:bg-amber-50"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
              <span>السابق</span>
            </button>

            <label className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-amber-200 bg-white px-3 text-xs font-bold text-[#0F2C59]">
              <Calendar className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
              <input
                type="date"
                data-testid="report-date-input"
                aria-label="اختر تاريخ التقرير"
                max={todayDateKey}
                value={selectedDateKey}
                onChange={(e) => {
                  if (e.target.value && e.target.value <= todayDateKey) {
                    setSelectedDateKey(e.target.value);
                  }
                }}
                className="bg-transparent text-xs font-bold text-[#0F2C59] tabular-nums focus:outline-none"
              />
            </label>

            <button
              type="button"
              data-testid="report-next-day-btn"
              disabled={!canGoNext}
              onClick={() => {
                if (!canGoNext) return;
                playNavSound();
                setSelectedDateKey(nextDateKey);
              }}
              aria-label="اليوم التالي"
              className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-amber-200 bg-white px-3 text-xs font-bold text-[#0F2C59] hover:bg-amber-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <span>التالي</span>
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>

            {!isSelectedToday && (
              <button
                type="button"
                data-testid="report-today-btn"
                onClick={() => {
                  playNavSound();
                  setSelectedDateKey(todayDateKey);
                }}
                className="inline-flex min-h-[40px] items-center rounded-xl bg-[#0F2C59] px-3 text-xs font-bold text-white hover:bg-[#173D7A]"
              >
                العودة لليوم
              </button>
            )}
          </div>
        </div>

        {/* Quick Recent Dates Strip */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold text-slate-500">تواريخ سريعة:</span>
          {availableDates.slice(0, 7).map((dKey) => {
            const active = dKey === selectedDateKey;
            return (
              <button
                key={dKey}
                type="button"
                data-testid={`report-quick-date-${dKey}`}
                onClick={() => {
                  playNavSound();
                  setSelectedDateKey(dKey);
                }}
                className={`min-h-[32px] rounded-lg px-2.5 text-[11px] font-bold transition-colors ${
                  active
                    ? 'bg-[#0F2C59] text-white'
                    : 'bg-white/80 text-slate-600 hover:bg-white hover:text-[#0F2C59]'
                }`}
              >
                {dKey === todayDateKey ? 'اليوم' : formatShortArabicDateKey(dKey, report.timeZone)}
              </button>
            );
          })}
        </div>

        {/* Overall Achievement Score + Grade + Obligatory vs Optional Split */}
        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-center">
          <div className="rounded-2xl bg-white p-5 shadow-xs lg:col-span-7">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-slate-500">التقييم اليومي الشامل</p>
                <div className="mt-1 flex items-baseline gap-2">
                  <span
                    dir="ltr"
                    data-testid="report-total-score"
                    className="tabular-nums text-4xl font-extrabold text-[#0F2C59]"
                  >
                    {report.hasScore ? report.score : '—'}
                  </span>
                  <span dir="ltr" className="tabular-nums text-sm font-bold text-slate-400">
                    / 100
                  </span>
                  <span
                    data-testid="report-grade-label"
                    className={`mr-2 text-lg font-extrabold ${getGradeColorClass(report.grade.id)}`}
                  >
                    · {report.grade.labelAr}
                  </span>
                </div>
              </div>

              <button
                type="button"
                data-testid="report-toggle-formula-btn"
                onClick={() => setShowFormulaDetails((v) => !v)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-[#0F2C59] hover:bg-sky-50"
              >
                <Info className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                <span>{showFormulaDetails ? 'إخفاء تفاصيل الحساب' : 'شفافية الحساب والأوزان'}</span>
              </button>
            </div>

            {/* Progress Bar */}
            <div
              className="mt-3 h-3 w-full overflow-hidden rounded-full bg-slate-100"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={report.hasScore ? report.score : 0}
              aria-label="نسبة الإنجاز اليومي"
            >
              <div
                className="h-full rounded-full bg-gradient-to-l from-[#10B981] via-sky-600 to-[#0F2C59] transition-all duration-300"
                style={{ width: `${report.hasScore ? report.score : 0}%` }}
              />
            </div>

            <p data-testid="report-encouragement" className="mt-3 text-sm font-semibold text-[#0F2C59]">
              {report.grade.encouragementAr}
            </p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
              {report.ethicsNoteAr}
            </p>
          </div>

          {/* Obligatory vs Optional Separate Indicators */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
            <div className="rounded-2xl bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[#0F2C59]">
                  الواجبات والالتزامات الأساسية
                </span>
                <span dir="ltr" className="tabular-nums text-xs font-bold text-[#10B981]">
                  {report.rawEarnedPoints} / {report.rawApplicableMaxPoints} نقطة فعلية
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                الصلوات المفروضة ({report.summaryMetrics.completedPrayersCount}/5) · المهام المنجزة (
                {report.summaryMetrics.completedTasksCount}/{report.summaryMetrics.plannedTasksCount}) ·
                الأذكار والقرآن
              </p>
            </div>

            <div className="rounded-2xl border border-emerald-100 bg-emerald-50/60 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-900">
                  <Sparkles className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                  <span>التطوع والنوافل (إضافات موجبة لا تخصم)</span>
                </span>
                <span
                  data-testid="report-optional-positive-count"
                  className="tabular-nums text-xs font-extrabold text-emerald-700"
                >
                  {report.optionalSummary.totalPositiveActions} إنجاز تطوعي
                </span>
              </div>
              <p className="mt-1 text-xs text-emerald-900/80">
                الرواتب: {report.optionalSummary.rawatibCompletedCount}/
                {report.optionalSummary.rawatibTotalCount} ({report.optionalSummary.rawatibCompletedRakaat}{' '}
                ركعة) · النوافل: {report.optionalSummary.nawafilCompletedCount}/
                {report.optionalSummary.nawafilTotalCount} · الصيام:{' '}
                {report.optionalSummary.fastingStatusLabelAr} · التسبيح:{' '}
                {report.optionalSummary.tasbihTotalCount} · القيام:{' '}
                {report.optionalSummary.qiyamTotalRakaat} ركعة
              </p>
            </div>
          </div>
        </div>

        {/* Transparent Weight & Normalization Breakdown */}
        {showFormulaDetails && (
          <div
            data-testid="report-formula-breakdown"
            className="mt-4 rounded-2xl border border-slate-200 bg-white p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <h3 className="text-sm font-extrabold text-[#0F2C59]">
                تفصيل معادلة التقييم (من ١٠٠ نقطة مرجّحة)
              </h3>
              <span className="tabular-nums text-xs font-bold text-slate-600">
                المجموع المستحق: {report.rawEarnedPoints} من أصل {report.rawApplicableMaxPoints} نقطة مفعّلة
                {report.rawApplicableMaxPoints > 0 && report.rawApplicableMaxPoints < 100
                  ? ` ← مُطبّع إلى ${report.score}/100 دون خصم الفئات غير المخططة`
                  : ''}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
              {report.scoredCategories.map((cat) => (
                <div key={cat.id} className="rounded-xl bg-[#F4F7FA] p-3">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-extrabold text-[#0F2C59]">{cat.titleAr}</span>
                    <span dir="ltr" className="tabular-nums text-xs font-bold text-[#10B981]">
                      {cat.earnedPoints}/{cat.baseWeight}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-600">{cat.summaryAr}</p>
                  <p className="mt-1 tabular-nums text-[11px] font-semibold text-slate-500">
                    التحقق: {cat.percent}%
                  </p>
                </div>
              ))}
            </div>

            {report.excludedCategories.length > 0 && (
              <div
                data-testid="report-excluded-categories"
                className="mt-3 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs text-slate-600"
              >
                <span className="font-bold text-[#0F2C59]">فئات مستثناة دون خصم: </span>
                {report.excludedCategories
                  .map((c) => `${c.titleAr} (${c.excludedReasonAr})`)
                  .join(' · ')}
              </div>
            )}
          </div>
        )}

        {/* Top 5 KPI Summary Strip */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          <div className="rounded-2xl bg-white p-3.5 shadow-xs">
            <p className="text-[11px] font-bold text-slate-500">المهام المنجزة / المخططة</p>
            <p
              dir="ltr"
              data-testid="report-kpi-tasks"
              className="mt-1 tabular-nums text-lg font-extrabold text-[#0F2C59]"
            >
              {report.summaryMetrics.completedTasksCount} / {report.summaryMetrics.plannedTasksCount}
            </p>
          </div>

          <div className="rounded-2xl bg-white p-3.5 shadow-xs">
            <p className="text-[11px] font-bold text-slate-500">الصلوات المفروضة</p>
            <p
              dir="ltr"
              data-testid="report-kpi-prayers"
              className="mt-1 tabular-nums text-lg font-extrabold text-[#0F2C59]"
            >
              {report.summaryMetrics.completedPrayersCount} / 5
            </p>
          </div>

          <div className="rounded-2xl bg-white p-3.5 shadow-xs">
            <p className="text-[11px] font-bold text-slate-500">تقدم الأذكار</p>
            <p
              data-testid="report-kpi-azkar"
              className="mt-1 tabular-nums text-lg font-extrabold text-[#0F2C59]"
            >
              {report.summaryMetrics.azkarPercent}%{' '}
              <span className="text-xs font-semibold text-slate-500">
                ({report.summaryMetrics.azkarCompletedCategories}/{report.summaryMetrics.azkarTotalCategories} فئات)
              </span>
            </p>
          </div>

          <div className="rounded-2xl bg-white p-3.5 shadow-xs">
            <p className="text-[11px] font-bold text-slate-500">تلاوة القرآن</p>
            <p
              data-testid="report-kpi-recitation"
              className="mt-1 tabular-nums text-lg font-extrabold text-[#0F2C59]"
            >
              {report.summaryMetrics.quranRecitationPages}{' '}
              <span className="text-xs font-semibold text-slate-500">
                / {report.summaryMetrics.quranRecitationTargetPages} ص ({report.summaryMetrics.quranRecitationPercent}%)
              </span>
            </p>
          </div>

          <div className="col-span-2 rounded-2xl bg-white p-3.5 shadow-xs sm:col-span-1">
            <p className="text-[11px] font-bold text-slate-500">الحفظ والمراجعة</p>
            <p
              data-testid="report-kpi-memorization"
              className="mt-1 tabular-nums text-lg font-extrabold text-[#0F2C59]"
            >
              {report.summaryMetrics.quranMemorizationPercent}%{' '}
              <span className="text-xs font-semibold text-slate-500">
                ({report.summaryMetrics.quranMemorizationAyahs} آية · {report.summaryMetrics.quranMemorizationSessionsCount} جلسة)
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* 2. Daily Results Table (9 Categories — Responsive Desktop Table + Mobile Cards) */}
      <div className="dayflow-card rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-lg font-extrabold text-[#0F2C59]">
              جدول النتائج اليومية التفصيلي
            </h3>
            <p className="mt-0.5 text-xs text-slate-600">
              عرض واضح للمنجز، والمنجز جزئياً، وغير المكتمل، وغير المسجّل — مع إمكانية الفتح أو التصحيح الفوري.
            </p>
          </div>

          {/* Filter Tabs */}
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="تصفية فئات التقرير">
            {(
              [
                { id: 'all', label: 'كل الفئات (٩)' },
                { id: 'scored', label: 'الأساسية والمقيّمة (٥)' },
                { id: 'optional', label: 'النوافل والتطوع (٤)' },
              ] as Array<{ id: CategoryFilterMode; label: string }>
            ).map((tab) => {
              const active = categoryFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    playNavSound();
                    setCategoryFilter(tab.id);
                  }}
                  className={`min-h-[36px] rounded-xl px-3 text-xs font-bold transition-colors ${
                    active
                      ? 'bg-[#0F2C59] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-sky-50 hover:text-[#0F2C59]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Desktop Structured Table (md+) */}
        <div className="mt-4 hidden overflow-x-auto md:block">
          <table
            data-testid="zad-daily-results-table"
            className="w-full border-collapse text-right text-sm"
          >
            <thead>
              <tr className="border-b border-slate-200 text-xs font-extrabold text-slate-500">
                <th className="py-3 pl-3">الفئة والنشاط</th>
                <th className="py-3 px-3">التفاصيل والنوع</th>
                <th className="py-3 px-3">الهدف / المرجع</th>
                <th className="py-3 px-3">المحقق / الوقت</th>
                <th className="py-3 px-3">الحالة</th>
                <th className="py-3 pr-3 text-left">تصحيح / فتح</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {/* CATEGORY 1: Tasks & Work */}
              {isCategoryVisible('tasks') && (
                <>
                  <tr className="bg-[#F4F7FA]">
                    <td colSpan={4} className="px-3 py-2.5 text-xs font-extrabold text-[#0F2C59]">
                      ١. المهام والعمل ·{' '}
                      <span className="font-semibold text-slate-600">
                        {report.categoryGroups.find((g) => g.id === 'tasks')?.scoreSummaryAr}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <StatusIndicator
                        status={report.categoryGroups.find((g) => g.id === 'tasks')!.overallStatus}
                      />
                    </td>
                    <td className="px-3 py-2.5 text-left">
                      <button
                        type="button"
                        onClick={() => handleOpenTarget({ kind: 'tasks' })}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#0F2C59] hover:underline"
                      >
                        <span>إدارة المهام</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                  {report.tasks.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-3 py-3 text-xs text-slate-500">
                        لا توجد مهام مجدولة أو منفذة في هذا التاريخ (مستثناة من الخصم).
                      </td>
                    </tr>
                  ) : (
                    report.tasks.map((task) => (
                      <tr key={task.id} data-testid={`report-task-row-${task.id}`}>
                        <td className="py-2.5 pl-3 font-bold text-[#0F2C59]">{task.title}</td>
                        <td className="px-3 py-2.5 text-xs text-slate-600">
                          أولوية {task.priorityLabelAr}
                        </td>
                        <td className="px-3 py-2.5 tabular-nums text-xs text-slate-600">
                          الوقت المستهدف: {task.targetTime}
                        </td>
                        <td className="px-3 py-2.5 tabular-nums text-xs text-slate-700">
                          {task.completed ? `أُنجزت: ${task.completionTimeAr}` : '—'}
                        </td>
                        <td className="px-3 py-2.5">
                          <StatusIndicator status={task.status} />
                        </td>
                        <td className="py-2.5 pr-3 text-left">
                          <button
                            type="button"
                            data-testid={`report-toggle-task-${task.id}`}
                            onClick={() => handleToggleTaskInline(task.id, task.completed)}
                            className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-bold text-[#0F2C59] hover:bg-sky-50"
                          >
                            <Check className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                            <span>{task.completed ? 'تراجع' : 'إنجاز'}</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </>
              )}

              {/* CATEGORY 2: Obligatory Prayers */}
              {isCategoryVisible('obligatory_prayers') && (
                <>
                  <tr className="bg-[#F4F7FA]">
                    <td colSpan={4} className="px-3 py-2.5 text-xs font-extrabold text-[#0F2C59]">
                      ٢. الصلوات المفروضة ·{' '}
                      <span className="font-semibold text-slate-600">
                        {report.summaryMetrics.completedPrayersCount} من ٥ ·{' '}
                        {report.categoryGroups.find((g) => g.id === 'obligatory_prayers')?.scoreSummaryAr}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <StatusIndicator
                        status={
                          report.categoryGroups.find((g) => g.id === 'obligatory_prayers')!
                            .overallStatus
                        }
                      />
                    </td>
                    <td className="px-3 py-2.5 text-left">
                      <button
                        type="button"
                        onClick={() =>
                          handleOpenTarget({ kind: 'worship', section: 'prayers' })
                        }
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#0F2C59] hover:underline"
                      >
                        <span>سجل الصلوات</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                  {report.prayers.map((prayer) => (
                    <tr key={prayer.id} data-testid={`report-prayer-row-${prayer.id}`}>
                      <td className="py-2.5 pl-3 font-bold text-[#0F2C59]">صلاة {prayer.nameAr}</td>
                      <td className="px-3 py-2.5 text-xs text-slate-600">فرض مكتوب</td>
                      <td className="px-3 py-2.5 text-xs text-slate-600">أداء الصلاة</td>
                      <td className="px-3 py-2.5 tabular-nums text-xs text-slate-700">
                        {prayer.detailAr}
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusIndicator status={prayer.status} />
                      </td>
                      <td className="py-2.5 pr-3 text-left">
                        <button
                          type="button"
                          data-testid={`report-toggle-prayer-${prayer.id}`}
                          onClick={() => handleTogglePrayerInline(prayer.id, prayer.completed)}
                          className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-bold text-[#0F2C59] hover:bg-sky-50"
                        >
                          <Check className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                          <span>{prayer.completed ? 'إلغاء' : 'تأكيد'}</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </>
              )}

              {/* CATEGORY 3: Rawatib & Nawafil */}
              {isCategoryVisible('rawatib_nawafil') && (
                <>
                  <tr className="bg-[#F4F7FA]">
                    <td colSpan={4} className="px-3 py-2.5 text-xs font-extrabold text-[#0F2C59]">
                      ٣. الرواتب والنوافل ·{' '}
                      <span className="font-semibold text-emerald-700">
                        عبادة تطوعية لا تخصم من التقييم · {report.optionalSummary.rawatibCompletedRakaat} ركعة راتب
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <StatusIndicator
                        status={
                          report.categoryGroups.find((g) => g.id === 'rawatib_nawafil')!
                            .overallStatus
                        }
                      />
                    </td>
                    <td className="px-3 py-2.5 text-left">
                      <button
                        type="button"
                        onClick={() =>
                          handleOpenTarget({ kind: 'worship', section: 'nawafil' })
                        }
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#0F2C59] hover:underline"
                      >
                        <span>فتح النوافل</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                  {report.rawatibAndNawafil.map((item) => (
                    <tr key={item.id} data-testid={`report-nafil-row-${item.id}`}>
                      <td className="py-2.5 pl-3 font-bold text-[#0F2C59]">{item.title}</td>
                      <td className="px-3 py-2.5 text-xs text-slate-600">
                        {item.kind === 'rawatib' ? 'سنة راتبة' : 'نافلة اختيارية'}
                      </td>
                      <td className="px-3 py-2.5 tabular-nums text-xs text-slate-600">
                        {item.rakaatOrTargetLabel}
                      </td>
                      <td className="px-3 py-2.5 tabular-nums text-xs text-slate-700">
                        {item.completed ? `${item.rakaat} ركعة / منجزة` : '—'}
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusIndicator status={item.status} />
                      </td>
                      <td className="py-2.5 pr-3 text-left">
                        <button
                          type="button"
                          data-testid={`report-toggle-nafil-${item.id}`}
                          onClick={() =>
                            item.kind === 'rawatib'
                              ? handleToggleRawatibInline(item.id, item.completed)
                              : handleToggleNafilInline(item.id, item.completed, item.rakaat)
                          }
                          className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-bold text-[#0F2C59] hover:bg-sky-50"
                        >
                          <Check className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                          <span>{item.completed ? 'إلغاء' : 'تسجيل'}</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </>
              )}

              {/* CATEGORY 4: Fasting */}
              {isCategoryVisible('fasting') && (
                <>
                  <tr className="bg-[#F4F7FA]">
                    <td colSpan={4} className="px-3 py-2.5 text-xs font-extrabold text-[#0F2C59]">
                      ٤. الصيام ·{' '}
                      <span className="font-semibold text-emerald-700">تطوع أو رمضان المسجل</span>
                    </td>
                    <td className="px-3 py-2.5">
                      <StatusIndicator status={report.fasting.status} />
                    </td>
                    <td className="px-3 py-2.5 text-left">
                      <button
                        type="button"
                        onClick={() =>
                          handleOpenTarget({ kind: 'worship', section: 'fasting' })
                        }
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#0F2C59] hover:underline"
                      >
                        <span>سجل الصيام</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                  <tr data-testid="report-fasting-row">
                    <td className="py-2.5 pl-3 font-bold text-[#0F2C59]">
                      {report.fasting.categoryLabelAr}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-600">
                      {report.fasting.recorded ? 'سجل محفوظ' : 'اختياري'}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-600">صيام اليوم</td>
                    <td className="px-3 py-2.5 text-xs text-slate-700">
                      {report.fasting.detailAr}
                    </td>
                    <td className="px-3 py-2.5">
                      <StatusIndicator status={report.fasting.status} />
                    </td>
                    <td className="py-2.5 pr-3 text-left">
                      <button
                        type="button"
                        data-testid="report-edit-fasting-btn"
                        onClick={() => {
                          setFastingCategoryDraft(report.fasting.category ?? 'voluntary');
                          setFastingStatusDraft(report.fasting.fastingStatus ?? 'completed');
                          setFastingCustomLabelDraft(report.fasting.customLabel ?? '');
                          setFastingEditOpen((v) => !v);
                        }}
                        className="inline-flex min-h-[32px] items-center rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-bold text-[#0F2C59] hover:bg-sky-50"
                      >
                        {fastingEditOpen ? 'إغلاق' : 'تسجيل / تعديل'}
                      </button>
                    </td>
                  </tr>
                  {fastingEditOpen && (
                    <tr className="bg-amber-50/40">
                      <td colSpan={6} className="px-3 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            aria-label="نوع الصيام"
                            value={fastingCategoryDraft}
                            onChange={(e) =>
                              setFastingCategoryDraft(e.target.value as FastingCategory)
                            }
                            className="min-h-[36px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-bold text-[#0F2C59]"
                          >
                            <option value="voluntary">صيام تطوع وسنة</option>
                            <option value="ramadan">صيام رمضان</option>
                            <option value="custom">صيام بنية مخصصة</option>
                          </select>
                          {fastingCategoryDraft === 'custom' && (
                            <input
                              type="text"
                              placeholder="اسم النية (مثلاً: نذر)"
                              value={fastingCustomLabelDraft}
                              onChange={(e) => setFastingCustomLabelDraft(e.target.value)}
                              className="min-h-[36px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-[#0F2C59]"
                            />
                          )}
                          <select
                            aria-label="حالة الصيام"
                            value={fastingStatusDraft}
                            onChange={(e) =>
                              setFastingStatusDraft(e.target.value as FastingStatus)
                            }
                            className="min-h-[36px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-bold text-[#0F2C59]"
                          >
                            <option value="completed">تم الصيام</option>
                            <option value="planned">منوي / مخطط</option>
                            <option value="excused_or_not_observed">بعذر أو لم يُصم</option>
                          </select>
                          <button
                            type="button"
                            data-testid="report-save-fasting-btn"
                            onClick={handleSaveFastingInline}
                            className="min-h-[36px] rounded-lg bg-[#0F2C59] px-3 text-xs font-bold text-white hover:bg-[#173D7A]"
                          >
                            حفظ سجل الصيام
                          </button>
                          {report.fasting.recorded && (
                            <button
                              type="button"
                              onClick={handleClearFastingInline}
                              className="min-h-[36px] rounded-lg border border-rose-200 bg-white px-3 text-xs font-bold text-rose-700 hover:bg-rose-50"
                            >
                              حذف السجل
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </>
              )}

              {/* CATEGORY 5: Azkar & Dua */}
              {isCategoryVisible('azkar') && (
                <>
                  <tr className="bg-[#F4F7FA]">
                    <td colSpan={4} className="px-3 py-2.5 text-xs font-extrabold text-[#0F2C59]">
                      ٥. الأذكار والأدعية ·{' '}
                      <span className="font-semibold text-slate-600">
                        {report.categoryGroups.find((g) => g.id === 'azkar')?.scoreSummaryAr}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <StatusIndicator
                        status={report.categoryGroups.find((g) => g.id === 'azkar')!.overallStatus}
                      />
                    </td>
                    <td className="px-3 py-2.5 text-left">
                      <button
                        type="button"
                        onClick={() => handleOpenTarget({ kind: 'worship', section: 'azkar' })}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#0F2C59] hover:underline"
                      >
                        <span>فتح الأذكار</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                  {report.azkar.map((azkarRow) => (
                    <tr key={azkarRow.categoryId} data-testid={`report-azkar-row-${azkarRow.categoryId}`}>
                      <td className="py-2.5 pl-3 font-bold text-[#0F2C59]">{azkarRow.labelAr}</td>
                      <td className="px-3 py-2.5 text-xs text-slate-600">
                        {azkarRow.categoryId === 'morning' || azkarRow.categoryId === 'evening'
                          ? 'أذكار يومية رئيسية'
                          : 'أذكار وأدعية مساندة'}
                      </td>
                      <td className="px-3 py-2.5 tabular-nums text-xs text-slate-600">
                        {azkarRow.targetItems} أذكار ({azkarRow.targetCount} تكرار)
                      </td>
                      <td className="px-3 py-2.5 tabular-nums text-xs text-slate-700">
                        {azkarRow.achievedItems}/{azkarRow.targetItems} ({azkarRow.percent}%)
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusIndicator status={azkarRow.status} />
                      </td>
                      <td className="py-2.5 pr-3 text-left">
                        {azkarRow.categoryId === 'morning' || azkarRow.categoryId === 'evening' ? (
                          <button
                            type="button"
                            data-testid={`report-toggle-azkar-${azkarRow.categoryId}`}
                            onClick={() =>
                              handleToggleWorshipQuickFlag(
                                azkarRow.categoryId === 'morning'
                                  ? 'morningAzkarDone'
                                  : 'eveningAzkarDone',
                                azkarRow.status === 'completed'
                              )
                            }
                            className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-bold text-[#0F2C59] hover:bg-sky-50"
                          >
                            <Check className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                            <span>{azkarRow.status === 'completed' ? 'تراجع' : 'تأكيد'}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleOpenTarget({ kind: 'worship', section: 'azkar' })}
                            className="inline-flex min-h-[32px] items-center rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-bold text-[#0F2C59] hover:bg-sky-50"
                          >
                            فتح
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </>
              )}

              {/* CATEGORY 6: Tasbih */}
              {isCategoryVisible('tasbih') && (
                <>
                  <tr className="bg-[#F4F7FA]">
                    <td colSpan={4} className="px-3 py-2.5 text-xs font-extrabold text-[#0F2C59]">
                      ٦. التسبيح والسبحة ·{' '}
                      <span className="font-semibold text-emerald-700">
                        {report.optionalSummary.tasbihTotalCount} تسبيحة ·{' '}
                        {report.optionalSummary.tasbihSavedSessionsCount} جلسة محفوظة
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <StatusIndicator
                        status={report.categoryGroups.find((g) => g.id === 'tasbih')!.overallStatus}
                      />
                    </td>
                    <td className="px-3 py-2.5 text-left">
                      <button
                        type="button"
                        onClick={() => handleOpenTarget({ kind: 'worship', section: 'tasbih' })}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#0F2C59] hover:underline"
                      >
                        <span>فتح السبحة</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                  {report.tasbih.map((tRow) => (
                    <tr key={tRow.dhikrId} data-testid={`report-tasbih-row-${tRow.dhikrId}`}>
                      <td className="py-2.5 pl-3 font-bold text-[#0F2C59]">{tRow.phraseText}</td>
                      <td className="px-3 py-2.5 text-xs text-slate-600">ذكر وتسبيح</td>
                      <td className="px-3 py-2.5 tabular-nums text-xs text-slate-600">
                        الهدف: {tRow.targetCount}
                      </td>
                      <td className="px-3 py-2.5 tabular-nums text-xs text-slate-700">
                        {tRow.achievedCount} ({tRow.savedSessionsCount} جلسة محفوظة)
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusIndicator status={tRow.status} />
                      </td>
                      <td className="py-2.5 pr-3 text-left">
                        <button
                          type="button"
                          onClick={() => handleOpenTarget({ kind: 'worship', section: 'tasbih' })}
                          className="inline-flex min-h-[32px] items-center rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-bold text-[#0F2C59] hover:bg-sky-50"
                        >
                          تسبيح
                        </button>
                      </td>
                    </tr>
                  ))}
                </>
              )}

              {/* CATEGORY 7: Quran Recitation */}
              {isCategoryVisible('quran_recitation') && (
                <>
                  <tr className="bg-[#F4F7FA]">
                    <td colSpan={4} className="px-3 py-2.5 text-xs font-extrabold text-[#0F2C59]">
                      ٧. تلاوة القرآن الكريم ·{' '}
                      <span className="font-semibold text-slate-600">
                        {report.categoryGroups.find((g) => g.id === 'quran_recitation')?.scoreSummaryAr} · الاستماع لا يُحتسب تلاوة
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <StatusIndicator status={report.quranRecitation.status} />
                    </td>
                    <td className="px-3 py-2.5 text-left">
                      <button
                        type="button"
                        onClick={() => handleOpenTarget({ kind: 'worship', section: 'quran' })}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#0F2C59] hover:underline"
                      >
                        <span>صفحة القرآن</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                  <tr data-testid="report-recitation-row">
                    <td className="py-2.5 pl-3 font-bold text-[#0F2C59]">ورد التلاوة الفعلي</td>
                    <td className="px-3 py-2.5 text-xs text-slate-600">قراءة وتلاوة مسجلة</td>
                    <td className="px-3 py-2.5 tabular-nums text-xs text-slate-600">
                      {report.quranRecitation.dailyPagesTarget} صفحات يومياً
                    </td>
                    <td className="px-3 py-2.5 tabular-nums text-xs text-slate-700">
                      {report.quranRecitation.pagesRead} صفحة ({report.quranRecitation.percent}%)
                    </td>
                    <td className="px-3 py-2.5">
                      <StatusIndicator status={report.quranRecitation.status} />
                    </td>
                    <td className="py-2.5 pr-3 text-left">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          data-testid="report-recitation-dec-btn"
                          aria-label="إنقاص صفحات التلاوة"
                          onClick={() =>
                            handleUpdateRecitationPages(report.quranRecitation.pagesRead - 1)
                          }
                          className="min-h-[32px] min-w-[32px] rounded-lg border border-slate-200 bg-white px-2 text-xs font-bold text-[#0F2C59] hover:bg-slate-50"
                        >
                          -١
                        </button>
                        <button
                          type="button"
                          data-testid="report-recitation-inc-btn"
                          aria-label="زيادة صفحات التلاوة"
                          onClick={() =>
                            handleUpdateRecitationPages(report.quranRecitation.pagesRead + 1)
                          }
                          className="min-h-[32px] min-w-[32px] rounded-lg border border-slate-200 bg-white px-2 text-xs font-bold text-[#0F2C59] hover:bg-sky-50"
                        >
                          +١
                        </button>
                      </div>
                    </td>
                  </tr>
                </>
              )}

              {/* CATEGORY 8: Quran Memorization & Revision */}
              {isCategoryVisible('quran_memorization') && (
                <>
                  <tr className="bg-[#F4F7FA]">
                    <td colSpan={4} className="px-3 py-2.5 text-xs font-extrabold text-[#0F2C59]">
                      ٨. حفظ القرآن ومراجعته ·{' '}
                      <span className="font-semibold text-slate-600">
                        {report.categoryGroups.find((g) => g.id === 'quran_memorization')?.scoreSummaryAr}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <StatusIndicator status={report.quranMemorization.status} />
                    </td>
                    <td className="px-3 py-2.5 text-left">
                      <button
                        type="button"
                        onClick={() => handleOpenTarget({ kind: 'worship', section: 'quran' })}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#0F2C59] hover:underline"
                      >
                        <span>خطط الحفظ</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                  {report.quranMemorization.sessions.length === 0 &&
                  report.quranMemorization.markedRanges.length === 0 ? (
                    <tr data-testid="report-memorization-summary-row">
                      <td className="py-2.5 pl-3 font-bold text-[#0F2C59]">
                        الحفظ الجديد والمراجعة
                      </td>
                      <td className="px-3 py-2.5 text-xs text-slate-600">سجل الحفظ والمراجعة</td>
                      <td className="px-3 py-2.5 tabular-nums text-xs text-slate-600">
                        {report.quranMemorization.targetAyahsForDay > 0
                          ? `${report.quranMemorization.targetAyahsForDay} آية`
                          : 'حسب خطتك'}
                      </td>
                      <td className="px-3 py-2.5 text-xs text-slate-700">
                        {report.quranMemorization.hifzDoneFlag || report.quranMemorization.reviewDoneFlag
                          ? `${report.quranMemorization.hifzDoneFlag ? 'تم الحفظ' : ''}${
                              report.quranMemorization.hifzDoneFlag &&
                              report.quranMemorization.reviewDoneFlag
                                ? ' · '
                                : ''
                            }${report.quranMemorization.reviewDoneFlag ? 'تمت المراجعة' : ''}`
                          : 'لا توجد جلسات حفظ مسجلة'}
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusIndicator status={report.quranMemorization.status} />
                      </td>
                      <td className="py-2.5 pr-3 text-left">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            data-testid="report-toggle-hifz-btn"
                            onClick={() =>
                              handleToggleWorshipQuickFlag(
                                'quranHifzDone',
                                report.quranMemorization.hifzDoneFlag
                              )
                            }
                            className="min-h-[32px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-bold text-[#0F2C59] hover:bg-sky-50"
                          >
                            {report.quranMemorization.hifzDoneFlag ? 'إلغاء الحفظ' : 'تم الحفظ'}
                          </button>
                          <button
                            type="button"
                            data-testid="report-toggle-review-btn"
                            onClick={() =>
                              handleToggleWorshipQuickFlag(
                                'quranReviewDone',
                                report.quranMemorization.reviewDoneFlag
                              )
                            }
                            className="min-h-[32px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-bold text-[#0F2C59] hover:bg-sky-50"
                          >
                            {report.quranMemorization.reviewDoneFlag ? 'إلغاء المراجعة' : 'تمت المراجعة'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    <>
                      {report.quranMemorization.sessions.map((sess) => (
                        <tr key={sess.id} data-testid={`report-qsession-row-${sess.id}`}>
                          <td className="py-2.5 pl-3 font-bold text-[#0F2C59]">
                            سورة {sess.surahNameAr}
                          </td>
                          <td className="px-3 py-2.5 text-xs text-slate-600">
                            {sess.planKind === 'memorization' ? 'جلسة حفظ' : 'جلسة مراجعة'}
                          </td>
                          <td className="px-3 py-2.5 tabular-nums text-xs text-slate-600">
                            الآيات {sess.startAyah}–{sess.endAyah} ({sess.ayahCount} آية)
                          </td>
                          <td className="px-3 py-2.5 tabular-nums text-xs text-slate-700">
                            {sess.durationMinutes} د · جودة {sess.qualityScore}/5
                          </td>
                          <td className="px-3 py-2.5">
                            <StatusIndicator status="completed" />
                          </td>
                          <td className="py-2.5 pr-3 text-left">
                            <button
                              type="button"
                              onClick={() =>
                                handleOpenTarget({ kind: 'worship', section: 'quran' })
                              }
                              className="inline-flex min-h-[32px] items-center rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-bold text-[#0F2C59] hover:bg-sky-50"
                            >
                              تعديل
                            </button>
                          </td>
                        </tr>
                      ))}
                      {report.quranMemorization.markedRanges.map((rng, idx) => (
                        <tr key={`${rng.planId}-${idx}`}>
                          <td className="py-2.5 pl-3 font-bold text-[#0F2C59]">
                            سورة {rng.surahNameAr}
                          </td>
                          <td className="px-3 py-2.5 text-xs text-slate-600">نطاق محفوظ مسجل</td>
                          <td className="px-3 py-2.5 tabular-nums text-xs text-slate-600">
                            الآيات {rng.startAyah}–{rng.endAyah}
                          </td>
                          <td className="px-3 py-2.5 tabular-nums text-xs text-slate-700">
                            {rng.ayahCount} آية
                          </td>
                          <td className="px-3 py-2.5">
                            <StatusIndicator status="completed" />
                          </td>
                          <td className="py-2.5 pr-3 text-left">
                            <button
                              type="button"
                              onClick={() =>
                                handleOpenTarget({ kind: 'worship', section: 'quran' })
                              }
                              className="inline-flex min-h-[32px] items-center rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-bold text-[#0F2C59] hover:bg-sky-50"
                            >
                              تعديل
                            </button>
                          </td>
                        </tr>
                      ))}
                    </>
                  )}
                </>
              )}

              {/* CATEGORY 9: Qiyam & Night Worship */}
              {isCategoryVisible('qiyam') && (
                <>
                  <tr className="bg-[#F4F7FA]">
                    <td colSpan={4} className="px-3 py-2.5 text-xs font-extrabold text-[#0F2C59]">
                      ٩. القيام وصلاة الليل ·{' '}
                      <span className="font-semibold text-emerald-700">
                        ليلة {selectedDateKey} · {report.qiyam.totalRakaat} ركعة ·{' '}
                        {report.qiyam.totalMinutes} دقيقة
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <StatusIndicator status={report.qiyam.status} />
                    </td>
                    <td className="px-3 py-2.5 text-left">
                      <button
                        type="button"
                        onClick={() => handleOpenTarget({ kind: 'worship', section: 'qiyam' })}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#0F2C59] hover:underline"
                      >
                        <span>سجل القيام</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                  {report.qiyam.sessions.length === 0 ? (
                    <tr data-testid="report-qiyam-empty-row">
                      <td className="py-2.5 pl-3 font-bold text-[#0F2C59]">قيام الليل والتهجد</td>
                      <td className="px-3 py-2.5 text-xs text-slate-600">صلاة الليل</td>
                      <td className="px-3 py-2.5 text-xs text-slate-600">تطوع ليلي</td>
                      <td className="px-3 py-2.5 text-xs text-slate-700">
                        {report.qiyam.qiyamDoneFlag ? 'تم تسجيل قيام الليل' : 'لم تُسجّل جلسات بعد'}
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusIndicator status={report.qiyam.status} />
                      </td>
                      <td className="py-2.5 pr-3 text-left">
                        <button
                          type="button"
                          onClick={() => handleOpenTarget({ kind: 'worship', section: 'qiyam' })}
                          className="inline-flex min-h-[32px] items-center rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-bold text-[#0F2C59] hover:bg-sky-50"
                        >
                          إضافة جلسة
                        </button>
                      </td>
                    </tr>
                  ) : (
                    report.qiyam.sessions.map((qs) => (
                      <tr key={qs.id} data-testid={`report-qiyam-row-${qs.id}`}>
                        <td className="py-2.5 pl-3 font-bold text-[#0F2C59]">{qs.typeLabelAr}</td>
                        <td className="px-3 py-2.5 text-xs text-slate-600">
                          {qs.linkedQuranLabelAr ? `تلاوة: ${qs.linkedQuranLabelAr}` : 'جلسة قيام'}
                        </td>
                        <td className="px-3 py-2.5 tabular-nums text-xs text-slate-600">
                          {qs.rakaat} ركعات
                        </td>
                        <td className="px-3 py-2.5 tabular-nums text-xs text-slate-700">
                          {qs.durationMinutes} دقيقة
                        </td>
                        <td className="px-3 py-2.5">
                          <StatusIndicator status="completed" />
                        </td>
                        <td className="py-2.5 pr-3 text-left">
                          <button
                            type="button"
                            onClick={() => handleOpenTarget({ kind: 'worship', section: 'qiyam' })}
                            className="inline-flex min-h-[32px] items-center rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-bold text-[#0F2C59] hover:bg-sky-50"
                          >
                            تعديل
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </>
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Responsive Category Cards (< md) */}
        <div className="mt-4 space-y-3 md:hidden" data-testid="zad-daily-results-mobile">
          {visibleGroups.map((group) => (
            <div key={group.id} className="rounded-2xl border border-slate-200/80 bg-[#F4F7FA] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-extrabold text-[#0F2C59]">{group.titleAr}</h4>
                  <p className="text-[11px] font-semibold text-slate-600">{group.scoreSummaryAr}</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusIndicator status={group.overallStatus} />
                  <button
                    type="button"
                    onClick={() => handleOpenTarget(group.editTarget)}
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-white px-2.5 text-[11px] font-bold text-[#0F2C59]"
                  >
                    <span>فتح</span>
                    <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="mt-3 space-y-2 border-t border-slate-200/70 pt-2.5 text-xs">
                {group.id === 'tasks' &&
                  (report.tasks.length === 0 ? (
                    <p className="text-slate-500">لا توجد مهام مجدولة لهذا اليوم.</p>
                  ) : (
                    report.tasks.map((t) => (
                      <div
                        key={t.id}
                        className="flex items-center justify-between gap-2 rounded-xl bg-white p-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-bold text-[#0F2C59]">{t.title}</p>
                          <p className="tabular-nums text-[11px] text-slate-500">
                            {t.priorityLabelAr} · {t.completed ? t.completionTimeAr : t.targetTime}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleTaskInline(t.id, t.completed)}
                          className="shrink-0 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-[#0F2C59]"
                        >
                          {t.completed ? 'مكتمل ✓' : 'إنجاز'}
                        </button>
                      </div>
                    ))
                  ))}

                {group.id === 'obligatory_prayers' &&
                  report.prayers.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-2 rounded-xl bg-white p-2.5"
                    >
                      <div>
                        <p className="font-bold text-[#0F2C59]">صلاة {p.nameAr}</p>
                        <p className="text-[11px] text-slate-500">{p.detailAr}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleTogglePrayerInline(p.id, p.completed)}
                        className="shrink-0 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-[#0F2C59]"
                      >
                        {p.completed ? 'مؤكدة ✓' : 'تأكيد'}
                      </button>
                    </div>
                  ))}

                {group.id === 'rawatib_nawafil' &&
                  report.rawatibAndNawafil.map((n) => (
                    <div
                      key={n.id}
                      className="flex items-center justify-between gap-2 rounded-xl bg-white p-2.5"
                    >
                      <div>
                        <p className="font-bold text-[#0F2C59]">{n.title}</p>
                        <p className="text-[11px] text-slate-500">{n.rakaatOrTargetLabel}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          n.kind === 'rawatib'
                            ? handleToggleRawatibInline(n.id, n.completed)
                            : handleToggleNafilInline(n.id, n.completed, n.rakaat)
                        }
                        className="shrink-0 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-[#0F2C59]"
                      >
                        {n.completed ? 'تم ✓' : 'تسجيل'}
                      </button>
                    </div>
                  ))}

                {group.id === 'fasting' && (
                  <div className="rounded-xl bg-white p-2.5">
                    <p className="font-bold text-[#0F2C59]">{report.fasting.categoryLabelAr}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">{report.fasting.detailAr}</p>
                  </div>
                )}

                {group.id === 'azkar' &&
                  report.azkar.map((az) => (
                    <div
                      key={az.categoryId}
                      className="flex items-center justify-between gap-2 rounded-xl bg-white p-2.5"
                    >
                      <div>
                        <p className="font-bold text-[#0F2C59]">{az.labelAr}</p>
                        <p className="tabular-nums text-[11px] text-slate-500">
                          {az.achievedItems}/{az.targetItems} ({az.percent}%)
                        </p>
                      </div>
                      <StatusIndicator status={az.status} />
                    </div>
                  ))}

                {group.id === 'tasbih' &&
                  report.tasbih
                    .filter((t) => t.achievedCount > 0 || t.dhikrId === 'subhanallah')
                    .map((t) => (
                      <div
                        key={t.dhikrId}
                        className="flex items-center justify-between gap-2 rounded-xl bg-white p-2.5"
                      >
                        <div>
                          <p className="font-bold text-[#0F2C59]">{t.phraseText}</p>
                          <p className="tabular-nums text-[11px] text-slate-500">
                            {t.achievedCount} / {t.targetCount}
                          </p>
                        </div>
                        <StatusIndicator status={t.status} />
                      </div>
                    ))}

                {group.id === 'quran_recitation' && (
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-white p-2.5">
                    <div className="flex items-center gap-2">
                      <BookOpen className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
                      <div>
                        <p className="font-bold text-[#0F2C59]">
                          {report.quranRecitation.pagesRead} / {report.quranRecitation.dailyPagesTarget} صفحات
                        </p>
                        <p className="text-[11px] text-slate-500">التلاوة المسجلة فقط</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateRecitationPages(report.quranRecitation.pagesRead - 1)
                        }
                        className="rounded-lg border border-slate-200 px-2 py-1 font-bold text-[#0F2C59]"
                      >
                        -١
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateRecitationPages(report.quranRecitation.pagesRead + 1)
                        }
                        className="rounded-lg border border-slate-200 px-2 py-1 font-bold text-[#0F2C59]"
                      >
                        +١
                      </button>
                    </div>
                  </div>
                )}

                {group.id === 'quran_memorization' && (
                  <div className="rounded-xl bg-white p-2.5">
                    <p className="font-bold text-[#0F2C59]">
                      {report.quranMemorization.totalAyahsRecorded} آية ·{' '}
                      {report.quranMemorization.sessions.length} جلسة
                    </p>
                    {report.quranMemorization.averageQuality !== null && (
                      <p className="mt-0.5 tabular-nums text-[11px] text-slate-500">
                        متوسط الجودة: {report.quranMemorization.averageQuality} / 5
                      </p>
                    )}
                  </div>
                )}

                {group.id === 'qiyam' && (
                  <div className="flex items-center gap-2 rounded-xl bg-white p-2.5">
                    <MoonStar className="h-4 w-4 text-[#0F2C59]" aria-hidden="true" />
                    <div>
                      <p className="tabular-nums font-bold text-[#0F2C59]">
                        {report.qiyam.totalSessions} جلسة · {report.qiyam.totalRakaat} ركعة ·{' '}
                        {report.qiyam.totalMinutes} دقيقة
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
