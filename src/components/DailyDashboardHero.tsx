import { useMemo, useState } from 'react';
import {
  BellRing,
  BookOpen,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Coffee,
  Compass,
  MoonStar,
  Play,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  CompanionReaction,
  FollowUpAnalysis,
} from '../utils/companionPlanner';
import {
  COMPANION_TONE_LABELS_AR,
  CompanionProfile,
  CompanionTone,
} from '../utils/companionProfile';
import { DailyWorshipProgress } from '../utils/dailyWorshipProgress';
import {
  DailyTask,
  formatTime24To12Ar,
  getTaskLifecycleStatus,
  partitionTasksByDate,
  PRIORITY_LABELS_AR,
  TASK_STATUS_LABELS_AR,
} from '../utils/dayFlowLogic';
import { PrayerAlertEvent } from '../utils/prayerNotifications';
import {
  GreetingAndZikr,
  NextPrayerInfo,
  PrayerId,
  PrayerTimeEntry,
} from '../utils/prayerTimes';
import { playNavSound, playPopSound } from '../utils/soundEngine';

export type DashboardGoalTab = 'all' | 'tasks' | 'worship' | 'quran' | 'habits' | 'rest';

interface DailyDashboardHeroProps {
  dateKey: string;
  arabicDateLabel: string;
  locationNameAr: string;
  clockFormatted: string;
  greetingInfo: GreetingAndZikr;
  nextPrayer: NextPrayerInfo;
  prayers: PrayerTimeEntry[];
  completedPrayers: Record<PrayerId, boolean>;
  completedRawatib: Record<string, boolean>;
  tasks: DailyTask[];
  worshipProgress: DailyWorshipProgress;
  profile: CompanionProfile;
  followUp: FollowUpAnalysis;
  latestReaction: CompanionReaction | null;
  activePrayerCheckIn: PrayerAlertEvent | PrayerTimeEntry | null;
  onConfirmPrayerCheckIn: (prayerId: PrayerId) => void;
  onDelayPrayerCheckInSoon: (prayerId: PrayerId) => void;
  onSnoozePrayerCheckIn: (prayerId: PrayerId) => void;
  onSkipPrayerCheckIn: (prayerId: PrayerId) => void;
  onTogglePrayer: (prayerId: PrayerId) => void;
  onToggleTask: (taskId: string) => void;
  onStartTaskNow: (taskId: string) => void;
  onDeferTaskLaterToday: (taskId: string) => void;
  onMoveTaskToTomorrow: (taskId: string) => void;
  onCancelTask: (taskId: string) => void;
  onToggleWorshipFlag: (
    field: 'quranWirdDone' | 'quranHifzDone' | 'quranReviewDone' | 'morningAzkarDone' | 'eveningAzkarDone' | 'restBreakTaken',
    labelAr: string
  ) => void;
  onChangeTone: (tone: CompanionTone) => void;
  onOpenCompanion: () => void;
}

const GOAL_TABS: Array<{ id: DashboardGoalTab; label: string }> = [
  { id: 'all', label: 'الكل' },
  { id: 'tasks', label: 'المهام' },
  { id: 'worship', label: 'الصلوات' },
  { id: 'quran', label: 'القرآن' },
  { id: 'habits', label: 'العادات' },
  { id: 'rest', label: 'الراحة' },
];

export function DailyDashboardHero({
  dateKey,
  arabicDateLabel,
  locationNameAr,
  clockFormatted,
  greetingInfo,
  nextPrayer,
  prayers,
  completedPrayers,
  completedRawatib,
  tasks,
  worshipProgress,
  profile,
  followUp,
  latestReaction,
  activePrayerCheckIn,
  onConfirmPrayerCheckIn,
  onDelayPrayerCheckInSoon,
  onSnoozePrayerCheckIn,
  onSkipPrayerCheckIn,
  onTogglePrayer,
  onToggleTask,
  onStartTaskNow,
  onDeferTaskLaterToday,
  onMoveTaskToTomorrow,
  onCancelTask,
  onToggleWorshipFlag,
  onChangeTone,
  onOpenCompanion,
}: DailyDashboardHeroProps) {
  const [goalTab, setGoalTab] = useState<DashboardGoalTab>('all');

  const { todayTasks, previousOverdueTasks, tomorrowTasks } = useMemo(
    () => partitionTasksByDate(tasks, dateKey),
    [tasks, dateKey]
  );

  const obligatoryPrayers = useMemo(
    () => prayers.filter((p) => p.isObligatoryPrayer !== false),
    [prayers]
  );

  const completedTodayTasks = todayTasks.filter((t) => t.completed).length;
  const remainingTodayTasks = todayTasks.filter((t) => !t.completed);
  const completedPrayersCount = obligatoryPrayers.filter(
    (p) => completedPrayers[p.id as PrayerId]
  ).length;
  const completedRawatibCount = Object.values(completedRawatib).filter(Boolean).length;

  // Real Today Goals Score: tasks + 5 prayers + Quran Wird + Hifz/Review (if enabled) + Morning/Evening Azkar (if enabled)
  const quranGoalTotal = profile.worshipGoals.quranHifzEnabled ? 3 : 1;
  const quranGoalDone =
    (worshipProgress.quranWirdDone ? 1 : 0) +
    (profile.worshipGoals.quranHifzEnabled
      ? (worshipProgress.quranHifzDone ? 1 : 0) + (worshipProgress.quranReviewDone ? 1 : 0)
      : 0);

  const habitsTotal = profile.worshipGoals.morningEveningAzkar ? 2 : 0;
  const habitsDone = profile.worshipGoals.morningEveningAzkar
    ? (worshipProgress.morningAzkarDone ? 1 : 0) + (worshipProgress.eveningAzkarDone ? 1 : 0)
    : 0;

  const totalGoalsCount = todayTasks.length + 5 + quranGoalTotal + habitsTotal;
  const completedGoalsCount =
    completedTodayTasks + completedPrayersCount + quranGoalDone + habitsDone;
  const goalsPercentage =
    totalGoalsCount > 0 ? Math.round((completedGoalsCount / totalGoalsCount) * 100) : 0;

  // Check if a post-prayer confirmation banner is active
  const checkInPrayerId: PrayerId | null = activePrayerCheckIn
    ? 'prayerId' in activePrayerCheckIn
      ? activePrayerCheckIn.prayerId
      : (activePrayerCheckIn.id as PrayerId)
    : null;
  const checkInPrayerName: string | null = activePrayerCheckIn
    ? 'prayerNameAr' in activePrayerCheckIn
      ? activePrayerCheckIn.prayerNameAr
      : activePrayerCheckIn.nameAr
    : null;
  const checkInPrayerTime: string | null = activePrayerCheckIn
    ? activePrayerCheckIn.time12Ar
    : null;

  const showTasks = goalTab === 'all' || goalTab === 'tasks';
  const showWorship = goalTab === 'all' || goalTab === 'worship';
  const showQuran = goalTab === 'all' || goalTab === 'quran';
  const showHabits = goalTab === 'all' || goalTab === 'habits';
  const showRest = goalTab === 'all' || goalTab === 'rest';

  return (
    <section
      aria-label="لوحة التحكم اليومية"
      data-testid="daily-dashboard"
      className="dayflow-card-warm mb-6 overflow-hidden rounded-3xl p-5 sm:p-6"
    >
      {/* 1. Interactive Post-Prayer Check-in Bar (strictly confirms with user — never auto-completes) */}
      {checkInPrayerId && checkInPrayerName && (
        <div
          data-testid="post-prayer-checkin-banner"
          role="region"
          aria-label="تأكيد أداء الصلاة"
          className="mb-5 rounded-2xl border border-amber-300/80 bg-amber-50/90 p-4 shadow-2xs"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F2C59] text-[#FDB813]">
                <BellRing className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-extrabold text-[#0F2C59] sm:text-base">
                  دخل وقت صلاة {checkInPrayerName}، هل أديت الصلاة؟
                </p>
                <p className="mt-0.5 text-xs text-slate-600">
                  التوقيت {checkInPrayerTime} · لا تُحتسب الصلاة مكتملة إلا بتأكيدك الشخصي.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              data-testid="prayer-checkin-yes"
              onClick={() => {
                playPopSound();
                onConfirmPrayerCheckIn(checkInPrayerId);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#10B981] px-4 text-xs font-bold text-white transition-colors hover:bg-[#059669]"
            >
              <Check className="h-4 w-4 stroke-[2.75]" aria-hidden="true" />
              <span>نعم، أديت الصلاة</span>
            </button>
            <button
              type="button"
              data-testid="prayer-checkin-soon"
              onClick={() => {
                playNavSound();
                onDelayPrayerCheckInSoon(checkInPrayerId);
              }}
              className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-[#0F2C59] hover:bg-sky-50"
            >
              سأصلي بعد قليل
            </button>
            <button
              type="button"
              data-testid="prayer-checkin-snooze"
              onClick={() => {
                playNavSound();
                onSnoozePrayerCheckIn(checkInPrayerId);
              }}
              className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              ذكّرني بعد مدة
            </button>
            <button
              type="button"
              data-testid="prayer-checkin-skip"
              onClick={() => {
                playNavSound();
                onSkipPrayerCheckIn(checkInPrayerId);
              }}
              className="min-h-[40px] rounded-xl px-3 text-xs font-semibold text-slate-500 hover:text-[#0F2C59]"
            >
              تخطي هذا التذكير
            </button>
          </div>
        </div>
      )}

      {/* 2. Top Dashboard Header: Greeting + Date + Next Prayer + Companion Status */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200/80 pb-4">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold text-slate-500">
            <span>{arabicDateLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{locationNameAr}</span>
            <span aria-hidden="true">·</span>
            <span className="font-bold text-[#0F2C59] tabular-nums">{clockFormatted}</span>
          </div>
          <h1 className="text-xl font-extrabold text-[#0F2C59] sm:text-2xl">
            {greetingInfo.greeting}
          </h1>
          <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
            {remainingTodayTasks.length > 0
              ? `لديك ${remainingTodayTasks.length} مهام متبقية لليوم، وأقربها: «${remainingTodayTasks[0].title}».`
              : todayTasks.length > 0
                ? 'أنهيت جميع مهامك المدرجة لليوم بتوازن طيّب.'
                : 'يومك مفتوح لإضافة ما يهمك من المهام والعبادات.'}{' '}
            {previousOverdueTasks.length > 0 && (
              <span className="font-bold text-[#B45309]">
                ({previousOverdueTasks.length} مهام متأخرة من أيام سابقة بانتظار قرارك).
              </span>
            )}
          </p>
        </div>

        {/* Next Prayer & Companion Tone Quick Box */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-2xl border border-sky-200/90 bg-white/95 px-4 py-2.5">
            <p className="text-[11px] font-semibold text-slate-500">
              {nextPrayer.isTomorrow ? 'الفجر غداً' : `الصلاة القادمة · ${nextPrayer.prayer.nameAr}`}
            </p>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span
                dir="ltr"
                data-testid="dashboard-next-prayer-countdown"
                className="text-lg font-extrabold text-[#0F2C59] tabular-nums"
              >
                {nextPrayer.formattedCountdown}
              </span>
              <span className="text-xs font-bold text-[#B45309] tabular-nums">
                ({nextPrayer.prayer.time12Ar})
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              playNavSound();
              onOpenCompanion();
            }}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-2xl bg-[#0F2C59] px-4 text-xs font-bold text-white transition-colors hover:bg-[#173E7A]"
          >
            <Compass className="h-4 w-4 text-[#FDB813]" aria-hidden="true" />
            <span>خطة المساعد</span>
          </button>
        </div>
      </div>

      {/* Contextual Companion Reaction Banner (updates immediately on task/prayer/deferral action) */}
      <div
        data-testid="companion-live-reaction"
        className="mt-4 flex flex-col gap-3 rounded-2xl border border-sky-200/80 bg-white/95 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex min-w-0 flex-1 items-start gap-2.5">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-[#0F2C59]">
              {latestReaction ? latestReaction.headlineAr : 'حالة المساعد الشخصي اليوم'}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
              {latestReaction ? latestReaction.detailAr : followUp.summary.balanceNoteAr}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-slate-100 pt-2 sm:justify-end sm:border-t-0 sm:pt-0">
          <label htmlFor="dashboard-companion-tone" className="text-[11px] font-semibold text-slate-500">
            أسلوب المساعد:
          </label>
          <select
            id="dashboard-companion-tone"
            data-testid="dashboard-tone-select"
            value={profile.companionTone}
            onChange={(e) => {
              playNavSound();
              onChangeTone(e.target.value as CompanionTone);
            }}
            className="min-h-[36px] rounded-xl border border-slate-200 bg-[#F4F7FA] px-2.5 text-xs font-bold text-[#0F2C59]"
          >
            {(Object.keys(COMPANION_TONE_LABELS_AR) as CompanionTone[]).map((toneKey) => (
              <option key={toneKey} value={toneKey}>
                {COMPANION_TONE_LABELS_AR[toneKey]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 3. Real Daily Results Strip (Never inflates or pre-marks unconfirmed items) */}
      <div
        data-testid="dashboard-results-strip"
        className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4"
      >
        <div className="rounded-2xl border border-slate-200/90 bg-white p-3.5">
          <p className="text-[11px] font-semibold text-slate-500">إنجاز المهام</p>
          <p
            data-testid="dashboard-tasks-stat"
            dir="ltr"
            className="mt-1 inline-block text-xl font-extrabold text-[#0F2C59] tabular-nums"
          >
            {completedTodayTasks} / {todayTasks.length}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
            متبقية {remainingTodayTasks.length} · للغد {tomorrowTasks.length}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-3.5">
          <p className="text-[11px] font-semibold text-slate-500">أهداف اليوم المكتملة</p>
          <p
            data-testid="dashboard-goals-percent"
            dir="ltr"
            className="mt-1 inline-block text-xl font-extrabold text-[#10B981] tabular-nums"
          >
            {goalsPercentage}%
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
            {completedGoalsCount} من {totalGoalsCount} هدفاً مؤكداً
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-3.5">
          <p className="text-[11px] font-semibold text-slate-500">الصلوات المؤكدة</p>
          <p
            data-testid="dashboard-prayers-stat"
            dir="ltr"
            className="mt-1 inline-block text-xl font-extrabold text-[#0F2C59] tabular-nums"
          >
            {completedPrayersCount} / 5
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
            السنن الرواتب <span dir="ltr">{completedRawatibCount}/5</span>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-3.5">
          <p className="text-[11px] font-semibold text-slate-500">القرآن والعادات</p>
          <p
            data-testid="dashboard-quran-stat"
            className="mt-1 text-xl font-extrabold text-[#0F2C59] tabular-nums"
          >
            <span dir="ltr">{quranGoalDone}/{quranGoalTotal}</span> قرآن
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
            العادات <span dir="ltr">{habitsDone}/{habitsTotal}</span> · متأخر قديم {previousOverdueTasks.length}
          </p>
        </div>
      </div>

      {/* 4. Interactive Today's Goals Matrix (أهداف اليوم) */}
      <div className="mt-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-[#0F2C59] sm:text-lg">أهداف اليوم</h2>
          <div
            role="tablist"
            aria-label="أقسام أهداف اليوم"
            className="flex flex-wrap gap-1.5"
          >
            {GOAL_TABS.map((tab) => {
              const active = goalTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`dashboard-goal-tab-${tab.id}`}
                  onClick={() => {
                    playNavSound();
                    setGoalTab(tab.id);
                  }}
                  className={`min-h-[36px] rounded-xl border px-3 text-xs font-bold transition-colors ${
                    active
                      ? 'border-[#0F2C59] bg-[#0F2C59] text-white'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-[#0F2C59]/35 hover:text-[#0F2C59]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-3 space-y-2.5" data-testid="dashboard-goals-list">
          {/* Previous-Days Overdue Items with calm non-nagging controls */}
          {showTasks &&
            previousOverdueTasks.map((task) => (
              <div
                key={task.id}
                data-testid={`dashboard-overdue-prev-${task.id}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50/70 px-3.5 py-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-[#B45309]">
                    <span>متبقية من {task.dueDate}</span>
                    <span aria-hidden="true">·</span>
                    <span>أولوية {PRIORITY_LABELS_AR[task.priority]}</span>
                  </div>
                  <p className="mt-0.5 text-sm font-bold text-[#0F2C59]">{task.title}</p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    data-testid={`overdue-do-now-${task.id}`}
                    onClick={() => {
                      playPopSound();
                      onStartTaskNow(task.id);
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-[#0F2C59] px-2.5 text-[11px] font-bold text-white"
                  >
                    <Play className="h-3 w-3" aria-hidden="true" />
                    <span>تنفيذها الآن</span>
                  </button>
                  <button
                    type="button"
                    data-testid={`overdue-defer-later-${task.id}`}
                    onClick={() => {
                      playNavSound();
                      onDeferTaskLaterToday(task.id);
                    }}
                    className="min-h-[36px] rounded-xl border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-[#0F2C59]"
                  >
                    تأجيلها لوقت آخر
                  </button>
                  <button
                    type="button"
                    data-testid={`overdue-move-tomorrow-${task.id}`}
                    onClick={() => {
                      playNavSound();
                      onMoveTaskToTomorrow(task.id);
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-[#0F2C59]"
                  >
                    <CalendarClock className="h-3 w-3" aria-hidden="true" />
                    <span>نقلها إلى الغد</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`إلغاء المهمة ${task.title}`}
                    onClick={() => onCancelTask(task.id)}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-rose-200 bg-white px-2.5 text-[11px] font-semibold text-rose-600"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                    <span>إلغاء</span>
                  </button>
                </div>
              </div>
            ))}

          {/* Personal & Work Tasks for Today */}
          {showTasks &&
            todayTasks.map((task) => {
              const status = getTaskLifecycleStatus(task, dateKey);
              return (
                <div
                  key={task.id}
                  data-testid={`dashboard-task-goal-${task.id}`}
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 transition-colors ${
                    task.completed
                      ? 'border-emerald-200/70 bg-emerald-50/40 opacity-80'
                      : 'border-slate-200/90 bg-white'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500">
                      <span className="font-bold text-[#0F2C59]">مهمة</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {task.targetTime ? formatTime24To12Ar(task.targetTime) : 'وقت مرن'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>أولوية {PRIORITY_LABELS_AR[task.priority]}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-bold ${
                          status === 'completed'
                            ? 'text-[#10B981]'
                            : status === 'in_progress'
                              ? 'text-[#B45309]'
                              : 'text-slate-600'
                        }`}
                      >
                        {TASK_STATUS_LABELS_AR[status]}
                      </span>
                    </div>
                    <p
                      className={`mt-0.5 text-sm font-bold ${
                        task.completed ? 'line-through text-slate-400' : 'text-[#0F2C59]'
                      }`}
                    >
                      {task.title}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {!task.completed && (
                      <button
                        type="button"
                        onClick={() => {
                          playNavSound();
                          onMoveTaskToTomorrow(task.id);
                        }}
                        className="min-h-[36px] rounded-xl border border-slate-200 bg-[#F4F7FA] px-2.5 text-[11px] font-semibold text-slate-600 hover:text-[#0F2C59]"
                      >
                        للغد
                      </button>
                    )}
                    <button
                      type="button"
                      data-testid={`dashboard-complete-task-${task.id}`}
                      onClick={() => onToggleTask(task.id)}
                      aria-pressed={task.completed}
                      className={`inline-flex min-h-[36px] items-center gap-1 rounded-xl border px-3 text-xs font-bold transition-colors ${
                        task.completed
                          ? 'border-[#10B981] bg-[#10B981] text-white'
                          : 'border-emerald-200 bg-emerald-50/70 text-[#0F2C59] hover:bg-emerald-100'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{task.completed ? 'مكتمل' : 'تم'}</span>
                    </button>
                  </div>
                </div>
              );
            })}

          {/* Prayers & Worship Goals */}
          {showWorship &&
            obligatoryPrayers.map((prayer) => {
              const pId = prayer.id as PrayerId;
              const done = Boolean(completedPrayers[pId]);
              return (
                <div
                  key={`goal-prayer-${prayer.id}`}
                  data-testid={`dashboard-prayer-goal-${prayer.id}`}
                  className={`flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 ${
                    done ? 'border-emerald-200/70 bg-emerald-50/40' : 'border-slate-200/90 bg-white'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-[11px] text-slate-500">
                      <span className="font-bold text-[#0F2C59]">عبادة</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{prayer.time12Ar}</span>
                      <span aria-hidden="true">·</span>
                      <span className={`font-bold ${done ? 'text-[#10B981]' : 'text-slate-600'}`}>
                        {done ? 'مكتمل' : 'لم يبدأ'}
                      </span>
                    </div>
                    <p className="mt-0.5 text-sm font-bold text-[#0F2C59]">
                      صلاة {prayer.nameAr}
                    </p>
                  </div>

                  <button
                    type="button"
                    data-testid={`dashboard-complete-prayer-${prayer.id}`}
                    onClick={() => onTogglePrayer(pId)}
                    aria-pressed={done}
                    className={`inline-flex min-h-[36px] items-center gap-1 rounded-xl border px-3 text-xs font-bold ${
                      done
                        ? 'border-[#10B981] bg-[#10B981] text-white'
                        : 'border-sky-200 bg-sky-50/80 text-[#0F2C59] hover:bg-sky-100'
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{done ? 'تمّت' : 'تم'}</span>
                  </button>
                </div>
              );
            })}

          {/* Quran Goals: Wird + Hifz + Review */}
          {showQuran && (
            <>
              <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/90 bg-white px-3.5 py-2.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[11px] text-slate-500">
                    <BookOpen className="h-3.5 w-3.5 text-[#B45309]" aria-hidden="true" />
                    <span className="font-bold text-[#0F2C59]">القرآن الكريم</span>
                    <span aria-hidden="true">·</span>
                    <span>الهدف {profile.worshipGoals.dailyQuranPages} صفحات</span>
                    <span aria-hidden="true">·</span>
                    <span className={`font-bold ${worshipProgress.quranWirdDone ? 'text-[#10B981]' : 'text-slate-600'}`}>
                      {worshipProgress.quranWirdDone ? 'مكتمل' : 'لم يبدأ'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-sm font-bold text-[#0F2C59]">ورد التلاوة اليومي</p>
                </div>
                <button
                  type="button"
                  data-testid="dashboard-toggle-quran-wird"
                  onClick={() => onToggleWorshipFlag('quranWirdDone', 'ورد القرآن اليومي')}
                  className={`inline-flex min-h-[36px] items-center gap-1 rounded-xl border px-3 text-xs font-bold ${
                    worshipProgress.quranWirdDone
                      ? 'border-[#10B981] bg-[#10B981] text-white'
                      : 'border-amber-200 bg-amber-50/70 text-[#0F2C59]'
                  }`}
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{worshipProgress.quranWirdDone ? 'مكتمل' : 'تم'}</span>
                </button>
              </div>

              {profile.worshipGoals.quranHifzEnabled && (
                <>
                  <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/90 bg-white px-3.5 py-2.5">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-[11px] text-slate-500">
                        <span className="font-bold text-[#0F2C59]">حفظ</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {formatTime24To12Ar(profile.worshipGoals.quranHifzTime)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className={`font-bold ${worshipProgress.quranHifzDone ? 'text-[#10B981]' : 'text-slate-600'}`}>
                          {worshipProgress.quranHifzDone ? 'مكتمل' : 'لم يبدأ'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-sm font-bold text-[#0F2C59]">
                        ورد الحفظ الجديد ({profile.worshipGoals.quranHifzDurationMinutes} د)
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleWorshipFlag('quranHifzDone', 'حفظ القرآن الجديد')}
                      className={`inline-flex min-h-[36px] items-center gap-1 rounded-xl border px-3 text-xs font-bold ${
                        worshipProgress.quranHifzDone
                          ? 'border-[#10B981] bg-[#10B981] text-white'
                          : 'border-amber-200 bg-amber-50/70 text-[#0F2C59]'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{worshipProgress.quranHifzDone ? 'مكتمل' : 'تم'}</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/90 bg-white px-3.5 py-2.5">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-[11px] text-slate-500">
                        <span className="font-bold text-[#0F2C59]">مراجعة</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {formatTime24To12Ar(profile.worshipGoals.quranReviewTime)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className={`font-bold ${worshipProgress.quranReviewDone ? 'text-[#10B981]' : 'text-slate-600'}`}>
                          {worshipProgress.quranReviewDone ? 'مكتمل' : 'لم يبدأ'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-sm font-bold text-[#0F2C59]">
                        مراجعة المحفوظ ({profile.worshipGoals.quranReviewDurationMinutes} د)
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleWorshipFlag('quranReviewDone', 'مراجعة المحفوظ')}
                      className={`inline-flex min-h-[36px] items-center gap-1 rounded-xl border px-3 text-xs font-bold ${
                        worshipProgress.quranReviewDone
                          ? 'border-[#10B981] bg-[#10B981] text-white'
                          : 'border-amber-200 bg-amber-50/70 text-[#0F2C59]'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{worshipProgress.quranReviewDone ? 'مكتمل' : 'تم'}</span>
                    </button>
                  </div>
                </>
              )}
            </>
          )}

          {/* Daily Habits */}
          {showHabits && profile.worshipGoals.morningEveningAzkar && (
            <>
              <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/90 bg-white px-3.5 py-2.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[11px] text-slate-500">
                    <MoonStar className="h-3.5 w-3.5 text-[#B45309]" aria-hidden="true" />
                    <span className="font-bold text-[#0F2C59]">عادة يومية</span>
                    <span aria-hidden="true">·</span>
                    <span className={`font-bold ${worshipProgress.morningAzkarDone ? 'text-[#10B981]' : 'text-slate-600'}`}>
                      {worshipProgress.morningAzkarDone ? 'مكتمل' : 'لم يبدأ'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-sm font-bold text-[#0F2C59]">أذكار الصباح</p>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleWorshipFlag('morningAzkarDone', 'أذكار الصباح')}
                  className={`inline-flex min-h-[36px] items-center gap-1 rounded-xl border px-3 text-xs font-bold ${
                    worshipProgress.morningAzkarDone
                      ? 'border-[#10B981] bg-[#10B981] text-white'
                      : 'border-slate-200 bg-[#F4F7FA] text-[#0F2C59]'
                  }`}
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{worshipProgress.morningAzkarDone ? 'مكتمل' : 'تم'}</span>
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/90 bg-white px-3.5 py-2.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[11px] text-slate-500">
                    <Clock className="h-3.5 w-3.5 text-[#0F2C59]" aria-hidden="true" />
                    <span className="font-bold text-[#0F2C59]">عادة يومية</span>
                    <span aria-hidden="true">·</span>
                    <span className={`font-bold ${worshipProgress.eveningAzkarDone ? 'text-[#10B981]' : 'text-slate-600'}`}>
                      {worshipProgress.eveningAzkarDone ? 'مكتمل' : 'لم يبدأ'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-sm font-bold text-[#0F2C59]">أذكار المساء</p>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleWorshipFlag('eveningAzkarDone', 'أذكار المساء')}
                  className={`inline-flex min-h-[36px] items-center gap-1 rounded-xl border px-3 text-xs font-bold ${
                    worshipProgress.eveningAzkarDone
                      ? 'border-[#10B981] bg-[#10B981] text-white'
                      : 'border-slate-200 bg-[#F4F7FA] text-[#0F2C59]'
                  }`}
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{worshipProgress.eveningAzkarDone ? 'مكتمل' : 'تم'}</span>
                </button>
              </div>
            </>
          )}

          {/* Rest & Balance Goal */}
          {showRest && (
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/90 bg-white px-3.5 py-2.5">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[11px] text-slate-500">
                  <Coffee className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                  <span className="font-bold text-[#0F2C59]">الراحة والتوازن</span>
                  <span aria-hidden="true">·</span>
                  <span>{profile.restMinutesPerBlock} د بين المهام</span>
                </div>
                <p className="mt-0.5 text-sm font-bold text-[#0F2C59]">
                  فاصل استراحة وتجديد النشاط
                </p>
              </div>
              <button
                type="button"
                onClick={() => onToggleWorshipFlag('restBreakTaken', 'فاصل الراحة وتجديد النشاط')}
                className={`inline-flex min-h-[36px] items-center gap-1 rounded-xl border px-3 text-xs font-bold ${
                  worshipProgress.restBreakTaken
                    ? 'border-[#10B981] bg-[#10B981] text-white'
                    : 'border-emerald-200 bg-emerald-50/70 text-[#0F2C59]'
                }`}
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{worshipProgress.restBreakTaken ? 'تمت الراحة' : 'تم'}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
