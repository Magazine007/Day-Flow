import { FormEvent, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellOff,
  CalendarCheck2,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock3,
  Coffee,
  Compass,
  Plus,
  RefreshCw,
  RotateCcw,
  Sliders,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { CompanionAiStatus } from '../utils/companionAiAdapter';
import {
  CompanionDailyPlan,
  FollowUpAnalysis,
  FollowUpPrompt,
  PlanBlock,
} from '../utils/companionPlanner';
import {
  CIRCUMSTANCE_LABELS_AR,
  COMPANION_TONE_LABELS_AR,
  CompanionLearnedMemory,
  CompanionProfile,
  CompanionTone,
  ENERGY_PEAK_LABELS_AR,
  EnergyPeakPeriod,
  PlanCircumstance,
  ProposalDecisionRecord,
  ProposalDecisionStatus,
} from '../utils/companionProfile';
import { formatTime24To12Ar, TaskCategory } from '../utils/dayFlowLogic';
import { GoalPlan, OriginalPlanSnapshot, UnifiedTask } from '../utils/dayFlowStoreTypes';
import { AppLanguage } from '../utils/i18n';
import { playNavSound, playPopSound } from '../utils/soundEngine';
import { GoalPlanningPanel } from './GoalPlanningPanel';

export type PlanningSubTab = 'daily' | 'goals';

interface SmartCompanionViewProps {
  profile: CompanionProfile;
  memory: CompanionLearnedMemory;
  plan: CompanionDailyPlan;
  followUp: FollowUpAnalysis;
  providerStatus: CompanionAiStatus;
  circumstance: PlanCircumstance;
  proposalDecisions: Record<string, ProposalDecisionRecord>;
  todayDateKey?: string;
  lang?: AppLanguage;
  activeSubTab?: PlanningSubTab;
  onChangeSubTab?: (subTab: PlanningSubTab) => void;
  goals?: Record<string, GoalPlan>;
  originalPlanSnapshots?: Record<string, OriginalPlanSnapshot>;
  tasksById?: Record<string, UnifiedTask>;
  onApproveGoalPlan?: (goal: GoalPlan, tasks: UnifiedTask[]) => void;
  onChangeCircumstance: (next: PlanCircumstance) => void;
  onRegeneratePlan: () => void;
  onApprovePlan: (options: {
    applyProposedNewTasks: boolean;
    applyTimeSuggestions: boolean;
  }) => void;
  onSetProposalDecision: (
    proposalId: string,
    decision: ProposalDecisionStatus,
    editedTime?: string
  ) => void;
  onMoveBlockTime: (blockId: string, sourceTaskId: string | undefined, newStartTime: string) => void;
  onDeferTask: (taskId: string) => void;
  onMoveTaskToTomorrow: (taskId: string) => void;
  onMoveTaskToToday: (taskId: string) => void;
  onToggleTask: (taskId: string) => void;
  onHandlePromptAction: (prompt: FollowUpPrompt) => void;
  onSnoozePrompts: () => void;
  onDismissPrompt: (promptId: string) => void;
  onUpdateProfile: (updater: (prev: CompanionProfile) => CompanionProfile) => void;
  onResetOverrides: () => void;
}

const CIRCUMSTANCE_OPTIONS: PlanCircumstance[] = ['normal', 'busy', 'low_energy', 'late_start'];

const BLOCK_KIND_LABELS: Record<PlanBlock['kind'], string> = {
  prayer: 'صلاة',
  work: 'التزام',
  task: 'مهمة',
  worship: 'عبادة',
  rest: 'راحة',
};

const BLOCK_STATUS_LABELS: Record<PlanBlock['status'], string> = {
  completed: 'منجز',
  active: 'وقته الآن',
  upcoming: 'قادم',
  overdue: 'متأخر',
  conflict: 'تداخل وقت',
};

export function SmartCompanionView({
  profile,
  memory,
  plan,
  followUp,
  providerStatus,
  circumstance,
  proposalDecisions,
  todayDateKey = new Date().toISOString().slice(0, 10),
  lang = 'ar',
  activeSubTab,
  onChangeSubTab,
  goals = {},
  originalPlanSnapshots = {},
  tasksById = {},
  onApproveGoalPlan,
  onChangeCircumstance,
  onRegeneratePlan,
  onApprovePlan,
  onSetProposalDecision,
  onMoveBlockTime,
  onDeferTask,
  onMoveTaskToTomorrow,
  onMoveTaskToToday,
  onToggleTask,
  onHandlePromptAction,
  onSnoozePrompts,
  onDismissPrompt,
  onUpdateProfile,
  onResetOverrides,
}: SmartCompanionViewProps) {
  const [internalSubTab, setInternalSubTab] = useState<PlanningSubTab>('daily');
  const currentSubTab = activeSubTab ?? internalSubTab;
  const setSubTab = (next: PlanningSubTab) => {
    playNavSound();
    setInternalSubTab(next);
    onChangeSubTab?.(next);
  };
  const isEn = lang === 'en';
  const goalsCount = Object.keys(goals).length;
  const [routineStep, setRoutineStep] = useState<1 | 2 | 3>(1);
  const [includeProposedTasks, setIncludeProposedTasks] = useState(true);
  const [includeTimeUpdates, setIncludeTimeUpdates] = useState(true);
  const [newCommitmentTitle, setNewCommitmentTitle] = useState('');
  const [newCommitmentTime, setNewCommitmentTime] = useState('17:00');
  const [newCommitmentCategory, setNewCommitmentCategory] = useState<TaskCategory>('general');
  const [newGoalText, setNewGoalText] = useState('');

  const { summary, activePrompt, conflicts, previousOverdueTasks, tomorrowTasks } = followUp;
  const isSnoozed =
    profile.reminderPrefs.snoozedUntilMs !== null &&
    Date.now() < profile.reminderPrefs.snoozedUntilMs;

  const preferredLearnedSlot = (
    Object.entries(memory.slotScores) as Array<[EnergyPeakPeriod, number]>
  ).sort((a, b) => b[1] - a[1])[0]?.[0];

  const handleAddCommitment = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newCommitmentTitle.trim();
    if (!trimmed) return;
    playPopSound();
    onUpdateProfile((prev) => ({
      ...prev,
      setupStepCompleted: Math.max(prev.setupStepCompleted, 2),
      recurringCommitments: [
        ...prev.recurringCommitments,
        {
          id: `rec-${Date.now()}`,
          title: trimmed.slice(0, 80),
          preferredTime: newCommitmentTime || '17:00',
          durationMinutes: newCommitmentCategory === 'prayer' ? 20 : 30,
          category: newCommitmentCategory,
          enabled: true,
        },
      ],
    }));
    setNewCommitmentTitle('');
  };

  const handleAddDailyGoal = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newGoalText.trim();
    if (!trimmed) return;
    playPopSound();
    onUpdateProfile((prev) => ({
      ...prev,
      setupStepCompleted: 3,
      dailyGoals: [...prev.dailyGoals, trimmed.slice(0, 120)].slice(0, 8),
    }));
    setNewGoalText('');
  };

  return (
    <div className="space-y-6" data-testid="smart-companion-view">
      {/* Page 2 Mode Switcher: Daily Companion vs Goal Planning & Immutable Original Plan */}
      <div className="dayflow-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-2">
        <div className="grid w-full grid-cols-2 gap-1.5 sm:w-auto sm:min-w-[360px]">
          <button
            type="button"
            data-testid="planning-subtab-daily"
            onClick={() => setSubTab('daily')}
            className={`min-h-[42px] rounded-xl px-4 text-xs font-bold transition-colors ${
              currentSubTab === 'daily'
                ? 'bg-[#0F2C59] text-white'
                : 'bg-transparent text-slate-600 hover:bg-sky-50 hover:text-[#0F2C59]'
            }`}
          >
            {isEn ? 'Daily Plan & Routine' : 'خطة اليوم والروتين'}
          </button>
          <button
            type="button"
            data-testid="planning-subtab-goals"
            onClick={() => setSubTab('goals')}
            className={`min-h-[42px] rounded-xl px-4 text-xs font-bold transition-colors ${
              currentSubTab === 'goals'
                ? 'bg-[#0F2C59] text-white'
                : 'bg-transparent text-slate-600 hover:bg-sky-50 hover:text-[#0F2C59]'
            }`}
          >
            {isEn
              ? `Goals & Original Snapshot (${goalsCount})`
              : `الأهداف والخطة الأصلية (${goalsCount})`}
          </button>
        </div>
        <p className="hidden px-2 text-xs font-medium text-slate-500 lg:block">
          {isEn
            ? 'Switch between daily balancing and structured long-term Goal Snapshots.'
            : 'انتقل بين ترتيب يومك الحالي وبناء الأهداف مع حفظ النسخة الأصلية.'}
        </p>
      </div>

      {currentSubTab === 'goals' && onApproveGoalPlan ? (
        <GoalPlanningPanel
          todayDateKey={todayDateKey}
          lang={lang}
          goals={goals}
          originalPlanSnapshots={originalPlanSnapshots}
          tasksById={tasksById}
          onApproveGoalPlan={onApproveGoalPlan}
          onToggleTask={onToggleTask}
        />
      ) : (
        <>
      {/* Top Overview & Circumstance Switcher */}
      <section
        aria-label="ملخص المساعد الشخصي الذكي"
        className="dayflow-card-warm rounded-3xl p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FDB813] to-[#F59E0B] text-[#0F2C59]">
                <Compass className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h1 className="text-lg font-extrabold text-[#0F2C59] sm:text-xl">
                  المساعد الشخصي الذكي · DAYFLOW
                </h1>
                <p className="text-xs text-slate-600">
                  يقرأ مهامك وصلواتك وروتينك ليقترح خطة يومية واقعية قابلة للتعديل قبل اعتمادها
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            data-testid="companion-regenerate-btn"
            onClick={() => {
              playNavSound();
              onResetOverrides();
              onRegeneratePlan();
            }}
            className="inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-[#0F2C59] transition-colors hover:border-[#0F2C59]/35 hover:bg-sky-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59]"
          >
            <RefreshCw className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
            <span>إعادة ترتيب الخطة</span>
          </button>
        </div>

        {/* Clean Tabular Daily Summary Row */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-3.5">
            <p className="text-[11px] font-semibold text-slate-500">تقدم اليوم المتوازن</p>
            <p className="mt-1 text-2xl font-extrabold text-[#0F2C59] tabular-nums">
              {summary.completionRate}%
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
              {summary.completedTasks}/{summary.totalTasks} مهام · {summary.completedPrayersCount}/5 صلوات
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-3.5">
            <p className="text-[11px] font-semibold text-slate-500">وقت التركيز المخطط</p>
            <p className="mt-1 text-2xl font-extrabold text-[#0F2C59] tabular-nums">
              {summary.plannedFocusMinutes} <span className="text-xs font-bold">د</span>
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
              المجدول {plan.scheduledFocusCount} / الحد {plan.capacityLimit} مهام عميقة
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-3.5">
            <p className="text-[11px] font-semibold text-slate-500">مهام متأخرة / تعارضات</p>
            <p
              className={`mt-1 text-2xl font-extrabold tabular-nums ${
                summary.overdueCount + summary.conflictCount > 0
                  ? 'text-[#B45309]'
                  : 'text-[#10B981]'
              }`}
            >
              {summary.overdueCount + summary.conflictCount}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
              {summary.overdueCount} متأخرة · {summary.conflictCount} تداخل · {tomorrowTasks.length} للغد
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-3.5">
            <p className="text-[11px] font-semibold text-slate-500">السنن الرواتب</p>
            <p className="mt-1 text-2xl font-extrabold text-[#0F2C59] tabular-nums">
              {summary.completedRawatibCount}/5
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              الهدف: {profile.worshipGoals.dailyRawatibTarget}/يوم
            </p>
          </div>
        </div>

        <p className="mt-3 text-xs font-medium text-slate-700">{summary.balanceNoteAr}</p>

        {/* Circumstance Re-Balancer + Companion Tone */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-[#0F2C59]">وضع يومك الآن:</span>
            {CIRCUMSTANCE_OPTIONS.map((mode) => {
              const active = circumstance === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  data-testid={`circumstance-${mode}`}
                  aria-pressed={active}
                  onClick={() => {
                    playNavSound();
                    onChangeCircumstance(mode);
                  }}
                  className={`min-h-[38px] whitespace-nowrap rounded-xl border px-3 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59] ${
                    active
                      ? 'border-[#0F2C59] bg-[#0F2C59] text-white'
                      : 'border-slate-200 bg-white text-[#0F2C59] hover:border-[#0F2C59]/40 hover:bg-sky-50'
                  }`}
                >
                  {CIRCUMSTANCE_LABELS_AR[mode]}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="companion-tone-select" className="text-xs font-bold text-[#0F2C59]">
              الأسلوب:
            </label>
            <select
              id="companion-tone-select"
              data-testid="companion-tone-select"
              value={profile.companionTone}
              onChange={(e) =>
                onUpdateProfile((prev) => ({
                  ...prev,
                  companionTone: e.target.value as CompanionTone,
                }))
              }
              className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-[#0F2C59]"
            >
              {(Object.keys(COMPANION_TONE_LABELS_AR) as CompanionTone[]).map((toneKey) => (
                <option key={toneKey} value={toneKey}>
                  {COMPANION_TONE_LABELS_AR[toneKey]}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Active Follow-Up Prompt (Controllable & Snoozable) */}
      {activePrompt && (
        <section
          aria-label="متابعة ذكية لطيفة"
          data-testid="companion-followup-prompt"
          className="dayflow-card rounded-3xl border border-amber-200 bg-amber-50/50 p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-[#B45309]">
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-[#0F2C59] sm:text-base">
                  {activePrompt.titleAr}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-700">
                  {activePrompt.messageAr}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="followup-primary-action"
                onClick={() => {
                  playPopSound();
                  onHandlePromptAction(activePrompt);
                }}
                className="min-h-[40px] rounded-xl bg-[#0F2C59] px-3.5 text-xs font-bold text-white hover:bg-[#173E7A]"
              >
                {activePrompt.actionLabelAr}
              </button>

              {activePrompt.targetTaskId && (
                <>
                  <button
                    type="button"
                    data-testid="followup-defer-action"
                    onClick={() => {
                      playNavSound();
                      onDeferTask(activePrompt.targetTaskId!);
                    }}
                    className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-[#0F2C59] hover:bg-sky-50"
                  >
                    تأجيل لوقت لاحق
                  </button>
                  <button
                    type="button"
                    data-testid="followup-tomorrow-action"
                    onClick={() => {
                      playNavSound();
                      onMoveTaskToTomorrow(activePrompt.targetTaskId!);
                    }}
                    className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-[#0F2C59] hover:bg-sky-50"
                  >
                    نقلها للغد
                  </button>
                </>
              )}

              <button
                type="button"
                data-testid="followup-snooze-action"
                onClick={() => {
                  playNavSound();
                  onSnoozePrompts();
                }}
                className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:text-[#0F2C59]"
              >
                غفوة ساعة
              </button>

              <button
                type="button"
                data-testid="followup-dismiss-action"
                onClick={() => {
                  playNavSound();
                  onDismissPrompt(activePrompt.id);
                }}
                className="min-h-[40px] rounded-xl px-2.5 text-xs font-semibold text-slate-500 hover:text-[#0F2C59]"
              >
                تجاهل
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Main Two-Column Desktop Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left/Primary Plan Timeline Column */}
        <div className="space-y-6 lg:col-span-7">
          <section aria-label="الخطة اليومية المقترحة" className="dayflow-card rounded-3xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-[#0F2C59]">خطة اليوم المقترحة</h2>
                <p className="mt-0.5 text-xs text-slate-600">{plan.summaryNoteAr}</p>
              </div>
              <span
                data-testid="plan-approval-status"
                className={`text-xs font-bold ${
                  plan.approved ? 'text-[#10B981]' : 'text-[#B45309]'
                }`}
              >
                {plan.approved ? 'معتمدة ومطبّقة' : 'بانتظار مراجعتك واعتمادك'}
              </span>
            </div>

            {plan.capacityExceeded && plan.capacityWarningAr && (
              <div
                data-testid="plan-capacity-warning"
                className="mt-4 rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs font-semibold text-[#B45309]"
              >
                {plan.capacityWarningAr}
              </div>
            )}

            {conflicts.length > 0 && (
              <div
                data-testid="plan-conflicts-alert"
                className="mt-4 rounded-2xl border border-rose-200 bg-rose-50/60 p-3.5 text-xs text-rose-900"
              >
                <p className="font-bold">تم رصد {conflicts.length} تعارض زمني في المواعيد:</p>
                <ul className="mt-1.5 space-y-1">
                  {conflicts.map((c) => (
                    <li key={c.id}>
                      • «{c.primaryTitle}» تتداخل مع «{c.conflictingWithTitle}» ({c.overlapMinutes} د) — {c.suggestionAr}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Chronological Plan Blocks */}
            <ul className="mt-4 divide-y divide-slate-100" data-testid="companion-plan-blocks">
              {plan.blocks.map((block) => {
                const statusColor =
                  block.status === 'completed'
                    ? 'text-[#10B981]'
                    : block.status === 'conflict'
                      ? 'text-rose-600'
                      : block.status === 'overdue'
                        ? 'text-[#B45309]'
                        : block.status === 'active'
                          ? 'text-[#0F2C59]'
                          : 'text-slate-500';

                const isEditableTask =
                  (block.kind === 'task' || block.kind === 'worship') &&
                  Boolean(block.sourceTaskId) &&
                  !block.completed;

                return (
                  <li
                    key={block.id}
                    data-testid={`plan-block-${block.id}`}
                    className={`py-3.5 transition-opacity ${
                      block.completed ? 'opacity-70' : 'opacity-100'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                          <span className="font-bold text-[#0F2C59] tabular-nums">
                            {formatTime24To12Ar(block.startTime)} – {formatTime24To12Ar(block.endTime)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{BLOCK_KIND_LABELS[block.kind]}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{block.durationMinutes} د</span>
                          <span aria-hidden="true">·</span>
                          <span className={`font-bold ${statusColor}`}>
                            {BLOCK_STATUS_LABELS[block.status]}
                          </span>
                        </div>

                        <p
                          className={`mt-1 text-sm font-bold sm:text-base ${
                            block.completed ? 'line-through text-slate-400' : 'text-[#0F2C59]'
                          }`}
                        >
                          {block.kind === 'rest' && (
                            <Coffee
                              className="ml-1.5 inline h-4 w-4 text-[#10B981]"
                              aria-hidden="true"
                            />
                          )}
                          {block.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">{block.reasonAr}</p>
                      </div>

                      {isEditableTask && block.sourceTaskId && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <label className="sr-only" htmlFor={`time-${block.id}`}>
                            تعديل وقت {block.title}
                          </label>
                          <input
                            id={`time-${block.id}`}
                            type="time"
                            value={block.startTime}
                            onChange={(e) => {
                              if (e.target.value) {
                                playNavSound();
                                onMoveBlockTime(block.id, block.sourceTaskId, e.target.value);
                              }
                            }}
                            className="min-h-[38px] rounded-xl border border-slate-200 bg-[#F4F7FA] px-2.5 text-xs font-bold text-[#0F2C59] tabular-nums focus:border-[#0F2C59] focus:bg-white focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => onToggleTask(block.sourceTaskId!)}
                            aria-label={`إتمام ${block.title}`}
                            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 text-xs font-bold text-[#0F2C59] hover:bg-emerald-100"
                          >
                            <Check className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                            <span>تم</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              playNavSound();
                              onDeferTask(block.sourceTaskId!);
                            }}
                            className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-600 hover:text-[#0F2C59]"
                          >
                            ترحيل
                          </button>
                          <button
                            type="button"
                            data-testid={`plan-move-tomorrow-${block.sourceTaskId}`}
                            onClick={() => {
                              playNavSound();
                              onMoveTaskToTomorrow(block.sourceTaskId!);
                            }}
                            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-[#0F2C59] hover:bg-sky-50"
                          >
                            <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>للغد</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* Deferred recommendations to prevent overload */}
            {plan.deferredRecommendations.length > 0 && (
              <div className="mt-4 rounded-2xl border border-slate-200 bg-[#F4F7FA]/80 p-3.5">
                <p className="text-xs font-bold text-[#0F2C59]">
                  مهام يُنصح بترحيلها لعدم إرهاق يومك ({plan.deferredRecommendations.length}):
                </p>
                <ul className="mt-1.5 space-y-1 text-xs text-slate-600">
                  {plan.deferredRecommendations.map((item) => (
                    <li key={item.taskId} className="flex flex-wrap items-center justify-between gap-2">
                      <span>
                        • <span className="font-semibold text-[#0F2C59]">{item.title}</span> — {item.reasonAr}
                      </span>
                      <button
                        type="button"
                        onClick={() => onMoveTaskToTomorrow(item.taskId)}
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-[#0F2C59]"
                      >
                        نقلها للغد
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Per-Proposal Individual Accept / Reject / Edit Approval Box */}
            <div className="mt-5 rounded-2xl border border-sky-200 bg-sky-50/60 p-4">
              <div className="flex items-start gap-2.5">
                <CalendarCheck2 className="mt-0.5 h-5 w-5 shrink-0 text-[#0F2C59]" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-[#0F2C59]">
                    مراجعة واعتماد المقترحات ({plan.pendingProposals.length})
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    يمكنك قبول أو رفض أو تعديل وقت كل مقترح على حدة — المرفوض لا يُضاف أبداً.
                  </p>
                </div>
              </div>

              {plan.pendingProposals.length > 0 && (
                <div className="mt-3 space-y-2.5 border-t border-sky-200/70 pt-3">
                  <ul className="space-y-2 text-xs text-slate-700" data-testid="pending-proposals-list">
                    {plan.pendingProposals.map((prop) => {
                      const decisionState = proposalDecisions[prop.id]?.decision ?? prop.decision;
                      const currentTime = proposalDecisions[prop.id]?.editedTime ?? prop.suggestedTime;
                      return (
                        <li
                          key={prop.id}
                          data-testid={`proposal-row-${prop.id}`}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-200/70 bg-white p-2.5"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="font-bold text-[#0F2C59]">
                              {prop.action === 'create_task' ? 'إضافة مقترحة:' : 'تحديد موعد:'}{' '}
                              {prop.title}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              {prop.reasonAr} · الوقت المقترح:{' '}
                              <span className="font-bold text-[#0F2C59] tabular-nums">
                                {formatTime24To12Ar(currentTime)}
                              </span>
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <input
                              type="time"
                              aria-label={`تعديل وقت مقترح ${prop.title}`}
                              data-testid={`proposal-time-${prop.id}`}
                              value={currentTime}
                              onChange={(e) => {
                                if (e.target.value) {
                                  playNavSound();
                                  onSetProposalDecision(prop.id, 'accepted', e.target.value);
                                }
                              }}
                              className="min-h-[34px] rounded-lg border border-slate-200 bg-[#F4F7FA] px-2 text-[11px] font-bold text-[#0F2C59] tabular-nums"
                            />
                            <button
                              type="button"
                              data-testid={`proposal-accept-${prop.id}`}
                              aria-pressed={decisionState === 'accepted'}
                              onClick={() => {
                                playPopSound();
                                onSetProposalDecision(prop.id, 'accepted', currentTime);
                              }}
                              className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg border px-2.5 text-[11px] font-bold ${
                                decisionState === 'accepted'
                                  ? 'border-[#10B981] bg-[#10B981] text-white'
                                  : 'border-emerald-200 bg-emerald-50 text-[#0F2C59]'
                              }`}
                            >
                              <Check className="h-3 w-3" aria-hidden="true" />
                              <span>قبول</span>
                            </button>
                            <button
                              type="button"
                              data-testid={`proposal-reject-${prop.id}`}
                              aria-pressed={decisionState === 'rejected'}
                              onClick={() => {
                                playNavSound();
                                onSetProposalDecision(prop.id, 'rejected');
                              }}
                              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-rose-200 bg-rose-50/70 px-2.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                            >
                              <X className="h-3 w-3" aria-hidden="true" />
                              <span>رفض</span>
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>

                  <div className="flex flex-wrap gap-4 pt-1 text-xs font-semibold text-[#0F2C59]">
                    <label className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={includeTimeUpdates}
                        onChange={(e) => setIncludeTimeUpdates(e.target.checked)}
                        className="h-4 w-4 accent-[#0F2C59]"
                      />
                      <span>تطبيق الأوقات المقترحة للمهام الحالية</span>
                    </label>
                    <label className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={includeProposedTasks}
                        onChange={(e) => setIncludeProposedTasks(e.target.checked)}
                        className="h-4 w-4 accent-[#0F2C59]"
                      />
                      <span>إضافة الالتزامات والعبادات المقبولة</span>
                    </label>
                  </div>
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  data-testid="approve-companion-plan-btn"
                  onClick={() => {
                    playPopSound();
                    onApprovePlan({
                      applyProposedNewTasks: includeProposedTasks,
                      applyTimeSuggestions: includeTimeUpdates,
                    });
                  }}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0F2C59] px-5 text-xs font-bold text-white transition-transform hover:bg-[#173E7A] active:scale-[0.98]"
                >
                  <CheckCircle2 className="h-4 w-4 text-[#FDB813]" aria-hidden="true" />
                  <span>
                    {plan.approved ? 'تحديث اعتماد الخطة' : 'اعتماد الخطة وتطبيق التعديلات'}
                  </span>
                </button>
              </div>
            </div>
          </section>

          {/* Separate Section for Previous Overdue & Deferred-to-Tomorrow Tasks */}
          {(previousOverdueTasks.length > 0 || tomorrowTasks.length > 0) && (
            <section
              aria-label="المهام المؤجلة والمتأخرة"
              className="dayflow-card rounded-3xl p-5 sm:p-6 space-y-4"
            >
              {previousOverdueTasks.length > 0 && (
                <div>
                  <h3 className="text-sm font-bold text-[#B45309]">
                    مهام متبقية من أيام سابقة ({previousOverdueTasks.length})
                  </h3>
                  <ul className="mt-2 space-y-2">
                    {previousOverdueTasks.map((t) => (
                      <li
                        key={t.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/50 px-3 py-2 text-xs"
                      >
                        <span className="font-bold text-[#0F2C59]">
                          {t.title} <span className="text-slate-500">({t.dueDate})</span>
                        </span>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => onMoveTaskToToday(t.id)}
                            className="rounded-lg bg-[#0F2C59] px-2.5 py-1 text-[11px] font-bold text-white"
                          >
                            جعلها لليوم
                          </button>
                          <button
                            type="button"
                            onClick={() => onMoveTaskToTomorrow(t.id)}
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-[#0F2C59]"
                          >
                            للغد
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {tomorrowTasks.length > 0 && (
                <div data-testid="companion-tomorrow-list">
                  <h3 className="text-sm font-bold text-[#0F2C59]">
                    مهام مؤجلة للغد ({tomorrowTasks.length}) — خارج جدول اليوم
                  </h3>
                  <ul className="mt-2 space-y-2">
                    {tomorrowTasks.map((t) => (
                      <li
                        key={t.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-[#F4F7FA]/80 px-3 py-2 text-xs"
                      >
                        <span className="font-bold text-[#0F2C59]">{t.title}</span>
                        <button
                          type="button"
                          onClick={() => onMoveTaskToToday(t.id)}
                          className="rounded-lg border border-sky-200 bg-white px-2.5 py-1 text-[11px] font-bold text-[#0F2C59]"
                        >
                          إعادة لليوم
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}
        </div>

        {/* Right Column: Progressive Routine Profile + Reminder Control + Local Engine Transparency */}
        <div className="space-y-6 lg:col-span-5">
          {/* Gradual Routine Setup */}
          <section aria-label="ملف الروتين الشخصي التدريجي" className="dayflow-card rounded-3xl p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sliders className="h-5 w-5 text-[#0F2C59]" aria-hidden="true" />
                <h2 className="text-base font-bold text-[#0F2C59]">روتينك وتفضيلاتك (اختياري تدريجي)</h2>
              </div>
              <span className="text-xs font-bold text-[#B45309] tabular-nums">
                {routineStep}/3
              </span>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-xl border border-slate-200 bg-[#F4F7FA] p-1">
              {(
                [
                  { step: 1 as const, label: 'النوم والعمل' },
                  { step: 2 as const, label: 'الراحة والالتزامات' },
                  { step: 3 as const, label: 'القرآن والتنبيه' },
                ]
              ).map((item) => (
                <button
                  key={item.step}
                  type="button"
                  data-testid={`routine-step-${item.step}`}
                  onClick={() => {
                    playNavSound();
                    setRoutineStep(item.step);
                  }}
                  className={`min-h-[38px] rounded-lg px-2 text-xs font-bold transition-colors ${
                    routineStep === item.step
                      ? 'bg-white text-[#0F2C59] shadow-xs'
                      : 'text-slate-600 hover:text-[#0F2C59]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {routineStep === 1 && (
              <div className="mt-4 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="wake-time" className="block text-xs font-bold text-[#0F2C59]">
                      الاستيقاظ
                    </label>
                    <input
                      id="wake-time"
                      type="time"
                      value={profile.wakeTime}
                      onChange={(e) =>
                        onUpdateProfile((prev) => ({
                          ...prev,
                          wakeTime: e.target.value,
                          setupStepCompleted: Math.max(prev.setupStepCompleted, 1),
                        }))
                      }
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-[#F4F7FA] px-3 text-sm font-bold text-[#0F2C59] tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="sleep-time" className="block text-xs font-bold text-[#0F2C59]">
                      النوم المعتاد
                    </label>
                    <input
                      id="sleep-time"
                      type="time"
                      value={profile.sleepTime}
                      onChange={(e) =>
                        onUpdateProfile((prev) => ({
                          ...prev,
                          sleepTime: e.target.value,
                          setupStepCompleted: Math.max(prev.setupStepCompleted, 1),
                        }))
                      }
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-[#F4F7FA] px-3 text-sm font-bold text-[#0F2C59] tabular-nums"
                    />
                  </div>
                </div>

                {profile.workWindows.map((win) => (
                  <div
                    key={win.id}
                    className="space-y-2.5 rounded-2xl border border-slate-200 bg-[#F4F7FA]/60 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#0F2C59]">{win.label}</span>
                      <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                        <input
                          type="checkbox"
                          checked={win.active}
                          onChange={(e) =>
                            onUpdateProfile((prev) => ({
                              ...prev,
                              workWindows: prev.workWindows.map((w) =>
                                w.id === win.id ? { ...w, active: e.target.checked } : w
                              ),
                            }))
                          }
                          className="h-4 w-4 accent-[#0F2C59]"
                        />
                        <span>مفعّلة</span>
                      </label>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label htmlFor={`work-start-${win.id}`} className="text-[11px] text-slate-500">
                          من الساعة
                        </label>
                        <input
                          id={`work-start-${win.id}`}
                          type="time"
                          value={win.startTime}
                          onChange={(e) =>
                            onUpdateProfile((prev) => ({
                              ...prev,
                              workWindows: prev.workWindows.map((w) =>
                                w.id === win.id ? { ...w, startTime: e.target.value } : w
                              ),
                            }))
                          }
                          className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-[#0F2C59] tabular-nums"
                        />
                      </div>
                      <div>
                        <label htmlFor={`work-end-${win.id}`} className="text-[11px] text-slate-500">
                          إلى الساعة
                        </label>
                        <input
                          id={`work-end-${win.id}`}
                          type="time"
                          value={win.endTime}
                          onChange={(e) =>
                            onUpdateProfile((prev) => ({
                              ...prev,
                              workWindows: prev.workWindows.map((w) =>
                                w.id === win.id ? { ...w, endTime: e.target.value } : w
                              ),
                            }))
                          }
                          className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-[#0F2C59] tabular-nums"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {routineStep === 2 && (
              <div className="mt-4 space-y-4">
                <div>
                  <label htmlFor="energy-peak" className="block text-xs font-bold text-[#0F2C59]">
                    وقت ذروة تركيزك المعتاد
                  </label>
                  <select
                    id="energy-peak"
                    value={profile.energyPeak}
                    onChange={(e) =>
                      onUpdateProfile((prev) => ({
                        ...prev,
                        energyPeak: e.target.value as EnergyPeakPeriod,
                        setupStepCompleted: Math.max(prev.setupStepCompleted, 2),
                      }))
                    }
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-[#F4F7FA] px-3 text-xs font-bold text-[#0F2C59]"
                  >
                    {(['morning', 'afternoon', 'evening'] as EnergyPeakPeriod[]).map((p) => (
                      <option key={p} value={p}>
                        {ENERGY_PEAK_LABELS_AR[p]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="max-deep-tasks" className="block text-xs font-bold text-[#0F2C59]">
                      أقصى مهام عميقة/يوم
                    </label>
                    <input
                      id="max-deep-tasks"
                      type="number"
                      min={1}
                      max={10}
                      value={profile.maxDeepTasksPerDay}
                      onChange={(e) =>
                        onUpdateProfile((prev) => ({
                          ...prev,
                          maxDeepTasksPerDay: Math.max(1, Math.min(10, Number(e.target.value) || 4)),
                        }))
                      }
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-[#F4F7FA] px-3 text-sm font-bold text-[#0F2C59] tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="rest-minutes" className="block text-xs font-bold text-[#0F2C59]">
                      فاصل الراحة (دقائق)
                    </label>
                    <input
                      id="rest-minutes"
                      type="number"
                      min={5}
                      max={60}
                      step={5}
                      value={profile.restMinutesPerBlock}
                      onChange={(e) =>
                        onUpdateProfile((prev) => ({
                          ...prev,
                          restMinutesPerBlock: Math.max(5, Math.min(60, Number(e.target.value) || 15)),
                        }))
                      }
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-[#F4F7FA] px-3 text-sm font-bold text-[#0F2C59] tabular-nums"
                    />
                  </div>
                </div>

                {/* Recurring Commitments */}
                <div>
                  <p className="text-xs font-bold text-[#0F2C59]">الالتزامات المتكررة</p>
                  <ul className="mt-2 space-y-2">
                    {profile.recurringCommitments.map((rec) => (
                      <li
                        key={rec.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-[#F4F7FA]/70 px-3 py-2"
                      >
                        <label className="flex min-w-0 flex-1 items-center gap-2 text-xs font-bold text-[#0F2C59]">
                          <input
                            type="checkbox"
                            checked={rec.enabled}
                            onChange={(e) =>
                              onUpdateProfile((prev) => ({
                                ...prev,
                                recurringCommitments: prev.recurringCommitments.map((c) =>
                                  c.id === rec.id ? { ...c, enabled: e.target.checked } : c
                                ),
                              }))
                            }
                            className="h-4 w-4 accent-[#0F2C59]"
                          />
                          <span className="truncate">{rec.title}</span>
                          <span className="shrink-0 text-[11px] font-normal text-slate-500 tabular-nums">
                            ({formatTime24To12Ar(rec.preferredTime)})
                          </span>
                        </label>
                        <button
                          type="button"
                          aria-label={`حذف ${rec.title}`}
                          onClick={() =>
                            onUpdateProfile((prev) => ({
                              ...prev,
                              recurringCommitments: prev.recurringCommitments.filter(
                                (c) => c.id !== rec.id
                              ),
                            }))
                          }
                          className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>

                  <form onSubmit={handleAddCommitment} className="mt-2.5 flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={newCommitmentTitle}
                      onChange={(e) => setNewCommitmentTitle(e.target.value)}
                      placeholder="التزام متكرر جديد..."
                      className="min-h-[38px] flex-1 rounded-xl border border-slate-200 bg-white px-3 text-xs text-[#0F2C59]"
                    />
                    <input
                      type="time"
                      value={newCommitmentTime}
                      onChange={(e) => setNewCommitmentTime(e.target.value)}
                      className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-2 text-xs font-bold text-[#0F2C59] tabular-nums"
                    />
                    <select
                      value={newCommitmentCategory}
                      onChange={(e) => setNewCommitmentCategory(e.target.value as TaskCategory)}
                      className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-2 text-xs text-[#0F2C59]"
                    >
                      <option value="general">عامة</option>
                      <option value="prayer">عبادة</option>
                      <option value="goal">هدف</option>
                    </select>
                    <button
                      type="submit"
                      aria-label="إضافة التزام متكرر"
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-[#0F2C59] px-3 text-xs font-bold text-white"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>إضافة</span>
                    </button>
                  </form>
                </div>
              </div>
            )}

            {routineStep === 3 && (
              <div className="mt-4 space-y-4">
                <div>
                  <p className="text-xs font-bold text-[#0F2C59]">أهدافي الحالية</p>
                  <ul className="mt-1.5 space-y-1.5">
                    {profile.dailyGoals.map((goal, idx) => (
                      <li
                        key={`${goal}-${idx}`}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-[#F4F7FA]/70 px-3 py-2 text-xs font-semibold text-[#0F2C59]"
                      >
                        <span className="truncate">{goal}</span>
                        <button
                          type="button"
                          aria-label={`حذف هدف ${goal}`}
                          onClick={() =>
                            onUpdateProfile((prev) => ({
                              ...prev,
                              dailyGoals: prev.dailyGoals.filter((_, i) => i !== idx),
                            }))
                          }
                          className="text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                  <form onSubmit={handleAddDailyGoal} className="mt-2 flex gap-2">
                    <input
                      type="text"
                      value={newGoalText}
                      onChange={(e) => setNewGoalText(e.target.value)}
                      placeholder="أضف هدفاً يومياً أو أسبوعياً..."
                      className="min-h-[38px] flex-1 rounded-xl border border-slate-200 bg-white px-3 text-xs text-[#0F2C59]"
                    />
                    <button
                      type="submit"
                      className="min-h-[38px] rounded-xl bg-[#0F2C59] px-3 text-xs font-bold text-white"
                    >
                      حفظ
                    </button>
                  </form>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="quran-pages" className="block text-xs font-bold text-[#0F2C59]">
                      صفحات القرآن اليومية
                    </label>
                    <input
                      id="quran-pages"
                      type="number"
                      min={0}
                      max={40}
                      value={profile.worshipGoals.dailyQuranPages}
                      onChange={(e) =>
                        onUpdateProfile((prev) => ({
                          ...prev,
                          worshipGoals: {
                            ...prev.worshipGoals,
                            dailyQuranPages: Math.max(0, Math.min(40, Number(e.target.value) || 0)),
                          },
                        }))
                      }
                      className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 bg-[#F4F7FA] px-3 text-sm font-bold text-[#0F2C59] tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="rawatib-target" className="block text-xs font-bold text-[#0F2C59]">
                      هدف السنن الرواتب
                    </label>
                    <input
                      id="rawatib-target"
                      type="number"
                      min={0}
                      max={5}
                      value={profile.worshipGoals.dailyRawatibTarget}
                      onChange={(e) =>
                        onUpdateProfile((prev) => ({
                          ...prev,
                          worshipGoals: {
                            ...prev.worshipGoals,
                            dailyRawatibTarget: Math.max(0, Math.min(5, Number(e.target.value) || 0)),
                          },
                        }))
                      }
                      className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 bg-[#F4F7FA] px-3 text-sm font-bold text-[#0F2C59] tabular-nums"
                    />
                  </div>
                </div>

                {/* Quran Hifz & Review Protected Windows */}
                <div className="space-y-2.5 rounded-2xl border border-amber-200/80 bg-amber-50/40 p-3.5">
                  <label className="flex items-center justify-between gap-2 text-xs font-bold text-[#0F2C59]">
                    <span>حماية أوقات حفظ القرآن ومراجعته في الخطة</span>
                    <input
                      type="checkbox"
                      checked={profile.worshipGoals.quranHifzEnabled}
                      onChange={(e) =>
                        onUpdateProfile((prev) => ({
                          ...prev,
                          worshipGoals: {
                            ...prev.worshipGoals,
                            quranHifzEnabled: e.target.checked,
                          },
                        }))
                      }
                      className="h-4 w-4 accent-[#0F2C59]"
                    />
                  </label>
                  {profile.worshipGoals.quranHifzEnabled && (
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label htmlFor="hifz-time" className="text-[11px] text-slate-600">
                          وقت الحفظ الجديد
                        </label>
                        <input
                          id="hifz-time"
                          type="time"
                          value={profile.worshipGoals.quranHifzTime}
                          onChange={(e) =>
                            onUpdateProfile((prev) => ({
                              ...prev,
                              worshipGoals: { ...prev.worshipGoals, quranHifzTime: e.target.value },
                            }))
                          }
                          className="mt-1 min-h-[38px] w-full rounded-xl border border-slate-200 bg-white px-2 text-xs font-bold text-[#0F2C59] tabular-nums"
                        />
                      </div>
                      <div>
                        <label htmlFor="review-time" className="text-[11px] text-slate-600">
                          وقت مراجعة المحفوظ
                        </label>
                        <input
                          id="review-time"
                          type="time"
                          value={profile.worshipGoals.quranReviewTime}
                          onChange={(e) =>
                            onUpdateProfile((prev) => ({
                              ...prev,
                              worshipGoals: { ...prev.worshipGoals, quranReviewTime: e.target.value },
                            }))
                          }
                          className="mt-1 min-h-[38px] w-full rounded-xl border border-slate-200 bg-white px-2 text-xs font-bold text-[#0F2C59] tabular-nums"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Reminder & Quiet Hours Controls */}
                <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-[#F4F7FA]/70 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F2C59]">
                      {profile.reminderPrefs.enabled ? (
                        <Bell className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
                      ) : (
                        <BellOff className="h-4 w-4 text-slate-400" aria-hidden="true" />
                      )}
                      <span>أسئلة المتابعة والتذكيرات</span>
                    </span>
                    <button
                      type="button"
                      data-testid="toggle-companion-reminders"
                      aria-pressed={profile.reminderPrefs.enabled}
                      onClick={() =>
                        onUpdateProfile((prev) => ({
                          ...prev,
                          reminderPrefs: {
                            ...prev.reminderPrefs,
                            enabled: !prev.reminderPrefs.enabled,
                            snoozedUntilMs: null,
                          },
                        }))
                      }
                      className={`min-h-[34px] rounded-xl border px-3 text-xs font-bold ${
                        profile.reminderPrefs.enabled
                          ? 'border-[#10B981] bg-[#10B981]/15 text-[#0F2C59]'
                          : 'border-slate-300 bg-white text-slate-600'
                      }`}
                    >
                      {profile.reminderPrefs.enabled ? 'مفعّلة' : 'متوقفة'}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor="quiet-start" className="text-[11px] text-slate-500">
                        ساعات الهدوء من
                      </label>
                      <input
                        id="quiet-start"
                        type="time"
                        value={profile.reminderPrefs.quietStart}
                        onChange={(e) =>
                          onUpdateProfile((prev) => ({
                            ...prev,
                            reminderPrefs: { ...prev.reminderPrefs, quietStart: e.target.value },
                          }))
                        }
                        className="mt-1 min-h-[38px] w-full rounded-xl border border-slate-200 bg-white px-2 text-xs font-bold text-[#0F2C59] tabular-nums"
                      />
                    </div>
                    <div>
                      <label htmlFor="quiet-end" className="text-[11px] text-slate-500">
                        إلى الساعة
                      </label>
                      <input
                        id="quiet-end"
                        type="time"
                        value={profile.reminderPrefs.quietEnd}
                        onChange={(e) =>
                          onUpdateProfile((prev) => ({
                            ...prev,
                            reminderPrefs: { ...prev.reminderPrefs, quietEnd: e.target.value },
                          }))
                        }
                        className="mt-1 min-h-[38px] w-full rounded-xl border border-slate-200 bg-white px-2 text-xs font-bold text-[#0F2C59] tabular-nums"
                      />
                    </div>
                  </div>

                  {isSnoozed && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateProfile((prev) => ({
                          ...prev,
                          reminderPrefs: { ...prev.reminderPrefs, snoozedUntilMs: null },
                        }))
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B45309] underline"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>إلغاء الغفوة وإظهار المتابعة الآن</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Local Learning & Honest AI Boundary Transparency Card */}
          <section
            aria-label="التعلّم المحلي وحالة الذكاء الاصطناعي"
            className="dayflow-card rounded-3xl p-5"
          >
            <div className="flex items-start gap-2.5">
              <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309]" aria-hidden="true" />
              <div>
                <h2 className="text-sm font-bold text-[#0F2C59]">{providerStatus.statusLabelAr}</h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {providerStatus.detailAr}
                </p>
              </div>
            </div>

            <div className="mt-3.5 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-center">
              <div>
                <p className="text-[11px] text-slate-500">خطط معتمدة</p>
                <p className="text-sm font-extrabold text-[#0F2C59] tabular-nums">
                  {memory.acceptedPlansCount}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">تعديلاتك</p>
                <p className="text-sm font-extrabold text-[#0F2C59] tabular-nums">
                  {memory.editedSlotsCount}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">فترتك المفضلة</p>
                <p className="text-xs font-extrabold text-[#10B981]">
                  {preferredLearnedSlot === 'morning'
                    ? 'الصباح'
                    : preferredLearnedSlot === 'afternoon'
                      ? 'الظهيرة'
                      : 'المساء'}
                </p>
              </div>
            </div>
            <div className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-500">
              <Clock3 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>كل التفضيلات والبيانات محفوظة محلياً على جهازك فقط.</span>
            </div>
          </section>
        </div>
      </div>
        </>
      )}
    </div>
  );
}
