import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  CalendarClock,
  Check,
  CheckCircle2,
  History,
  Lock,
  RefreshCw,
  ShieldAlert,
  X,
} from 'lucide-react';
import { addDaysToDateKey } from '../utils/dayFlowLogic';
import {
  ExecutionEvent,
  GoalPlan,
  OriginalPlanSnapshot,
  ProposedRecoveryTask,
  ProposedTaskReschedule,
  RecoveryPlan,
  UnifiedTask,
} from '../utils/dayFlowStoreTypes';
import { AppLanguage } from '../utils/i18n';
import { playNavSound, playPopSound } from '../utils/soundEngine';

interface ExecutionRecoveryPanelProps {
  todayDateKey: string;
  lang?: AppLanguage;
  tasksById: Record<string, UnifiedTask>;
  goals: Record<string, GoalPlan>;
  originalPlanSnapshots: Record<string, OriginalPlanSnapshot>;
  recoveryPlans: Record<string, RecoveryPlan>;
  executionHistory: readonly ExecutionEvent[];
  onProposeRecoveryPlan: (plan: RecoveryPlan) => void;
  onApproveRecoveryPlan: (recoveryPlanId: string) => void;
  onApplyRecoveryPlan: (recoveryPlanId: string) => void;
  onRejectRecoveryPlan: (recoveryPlanId: string) => void;
  onRescheduleTaskToday: (taskId: string) => void;
}

const EVENT_LABELS_AR: Record<ExecutionEvent['eventType'], string> = {
  task_created: 'إنشاء مهمة',
  task_completed: 'إتمام مهمة',
  task_uncompleted: 'التراجع عن إتمام مهمة',
  task_in_progress: 'بدء تنفيذ مهمة',
  task_postponed: 'تأجيل / إعادة جدولة',
  task_missed: 'مهمة فائتة',
  task_deleted: 'حذف مهمة',
  goal_approved: 'اعتماد هدف وتجميد النسخة الأصلية',
  recovery_proposed: 'اقتراح خطة استرداد',
  recovery_approved: 'اعتماد خطة استرداد',
  recovery_applied: 'تطبيق خطة الاسترداد',
  recovery_apply_failed: 'تعذر تطبيق خطة الاسترداد',
  recovery_rejected: 'رفض خطة الاسترداد',
  prayer_confirmed: 'تأكيد صلاة',
  prayer_unconfirmed: 'إلغاء تأكيد صلاة',
};

const EVENT_LABELS_EN: Record<ExecutionEvent['eventType'], string> = {
  task_created: 'Task created',
  task_completed: 'Task completed',
  task_uncompleted: 'Task reopened',
  task_in_progress: 'Task in progress',
  task_postponed: 'Task postponed/rescheduled',
  task_missed: 'Task missed',
  task_deleted: 'Task deleted',
  goal_approved: 'Goal approved & Original Snapshot locked',
  recovery_proposed: 'Recovery plan proposed',
  recovery_approved: 'Recovery plan approved',
  recovery_applied: 'Recovery plan applied',
  recovery_apply_failed: 'Recovery apply failed',
  recovery_rejected: 'Recovery plan rejected',
  prayer_confirmed: 'Prayer confirmed',
  prayer_unconfirmed: 'Prayer unchecked',
};

export function ExecutionRecoveryPanel({
  todayDateKey,
  lang = 'ar',
  tasksById,
  goals,
  originalPlanSnapshots,
  recoveryPlans,
  executionHistory,
  onProposeRecoveryPlan,
  onApproveRecoveryPlan,
  onApplyRecoveryPlan,
  onRejectRecoveryPlan,
  onRescheduleTaskToday,
}: ExecutionRecoveryPanelProps) {
  const isEn = lang === 'en';
  const [selectedGoalFilter, setSelectedGoalFilter] = useState<string>('all');
  const [splitIntoMicroSteps, setSplitIntoMicroSteps] = useState<boolean>(true);
  const [reasonNote, setReasonNote] = useState('');

  const activeTasks = useMemo(
    () => Object.values(tasksById).filter((t) => !t.deleted),
    [tasksById]
  );

  const overdueOrRepeatedTasks = useMemo(() => {
    return activeTasks
      .filter((t) => {
        if (t.completed) return false;
        const isPastDue = Boolean(t.dueDate && t.dueDate < todayDateKey);
        const isRepeatedlyPostponed = (t.postponeCount ?? 0) >= 2;
        if (selectedGoalFilter !== 'all' && t.goalId !== selectedGoalFilter) return false;
        return isPastDue || isRepeatedlyPostponed;
      })
      .sort((a, b) => (b.postponeCount ?? 0) - (a.postponeCount ?? 0));
  }, [activeTasks, selectedGoalFilter, todayDateKey]);

  const sortedRecoveryPlans = useMemo(
    () =>
      Object.values(recoveryPlans).sort((a, b) => b.createdAt - a.createdAt),
    [recoveryPlans]
  );

  const recentEvents = useMemo(
    () => [...executionHistory].slice(-12).reverse(),
    [executionHistory]
  );

  const goalsList = useMemo(() => Object.values(goals), [goals]);
  const snapshotsList = useMemo(() => Object.values(originalPlanSnapshots), [originalPlanSnapshots]);

  const handleGenerateRecoveryPlan = () => {
    if (overdueOrRepeatedTasks.length === 0) return;
    playPopSound();
    const nowMs = Date.now();
    const recId = `rec-${nowMs}-${Math.random().toString(36).slice(2, 6)}`;
    const primaryGoalId =
      selectedGoalFilter !== 'all'
        ? selectedGoalFilter
        : overdueOrRepeatedTasks[0]?.goalId ?? goalsList[0]?.id ?? 'general-recovery';

    const proposedReschedules: ProposedTaskReschedule[] = [];
    const proposedTasks: ProposedRecoveryTask[] = [];

    overdueOrRepeatedTasks.slice(0, 4).forEach((task, idx) => {
      const dayOffset = Math.floor(idx / 2);
      const targetDay = addDaysToDateKey(todayDateKey, dayOffset);
      const targetHour = idx % 2 === 0 ? '11:00' : '16:30';

      if (splitIntoMicroSteps && (task.durationMinutes ?? 30) >= 35) {
        proposedTasks.push({
          id: `rtask-${nowMs}-${idx}-a`,
          title: isEn
            ? `Recovery Step (15m): ${task.title}`
            : `خطوة استرداد سريعة (١٥ د): ${task.title}`,
          category: task.category,
          priority: 'high',
          dueDate: targetDay,
          targetTime: targetHour,
          durationMinutes: 15,
          notes: isEn
            ? `Split recovery step for missed/postponed task (${task.dueDate})`
            : `تقسيم ذكي للمهمة المتأخرة (${task.dueDate}) لتخفيف العبء`,
          sourceMissedTaskId: task.id,
        });
      }

      proposedReschedules.push({
        taskId: task.id,
        newDueDate: addDaysToDateKey(todayDateKey, Math.min(3, dayOffset + 1)),
        newTargetTime: targetHour,
        reason: isEn
          ? 'Spaced evenly across upcoming days to avoid overload'
          : 'توزيع متوازن على الأيام القادمة دون تكديس',
      });
    });

    const triggerReason =
      reasonNote.trim() ||
      (isEn
        ? `Recovered ${overdueOrRepeatedTasks.length} delayed/postponed tasks while keeping Original Plan intact`
        : `معالجة ${overdueOrRepeatedTasks.length} مهام متأخرة أو مؤجلة مع الحفاظ على الخطة الأصلية`);

    const plan: RecoveryPlan = {
      id: recId,
      goalId: primaryGoalId,
      status: 'proposed',
      createdAt: nowMs,
      triggerReason,
      proposedTasks,
      proposedReschedules,
    };

    onProposeRecoveryPlan(plan);
    setReasonNote('');
  };

  return (
    <div className="space-y-6" data-testid="execution-recovery-panel">
      {/* Overdue & Postponement Monitor */}
      <section className="dayflow-card-warm rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#0F2C59] text-[#FDB813]">
              <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-lg font-extrabold text-[#0F2C59]">
                {isEn
                  ? 'Execution Recovery & Re-Alignment Center'
                  : 'مركز الاسترداد وتصحيح المسار'}
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                {isEn
                  ? 'Review delayed or repeatedly postponed tasks and propose a balanced recovery plan without overwriting your Original Plan Snapshot.'
                  : 'راقب المهام الفائتة أو المتكرر تأجيلها واقترح خطة استرداد واقعية موزعة على الأيام دون المساس بالنسخة الأصلية الثابتة.'}
              </p>
            </div>
          </div>

          {goalsList.length > 0 && (
            <select
              value={selectedGoalFilter}
              onChange={(e) => setSelectedGoalFilter(e.target.value)}
              aria-label={isEn ? 'Filter by goal' : 'تصفية حسب الهدف'}
              className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-[#0F2C59]"
            >
              <option value="all">{isEn ? 'All Goals & Tasks' : 'كل الأهداف والمهام'}</option>
              {goalsList.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Summary KPI Strip */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-3">
            <p className="text-[11px] font-semibold text-slate-500">
              {isEn ? 'Delayed / Postponed' : 'مهام متأخرة / مؤجلة'}
            </p>
            <p
              className={`mt-1 text-2xl font-extrabold tabular-nums ${
                overdueOrRepeatedTasks.length > 0 ? 'text-[#B45309]' : 'text-[#10B981]'
              }`}
            >
              {overdueOrRepeatedTasks.length}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-3">
            <p className="text-[11px] font-semibold text-slate-500">
              {isEn ? 'Frozen Snapshots' : 'النسخ الأصلية المجمدة'}
            </p>
            <p className="mt-1 text-2xl font-extrabold text-[#0F2C59] tabular-nums">
              {snapshotsList.length}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-3">
            <p className="text-[11px] font-semibold text-slate-500">
              {isEn ? 'Recovery Plans' : 'خطط الاسترداد'}
            </p>
            <p className="mt-1 text-2xl font-extrabold text-[#0F2C59] tabular-nums">
              {sortedRecoveryPlans.length}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-3">
            <p className="text-[11px] font-semibold text-slate-500">
              {isEn ? 'Execution Events' : 'أحداث السجل الزمني'}
            </p>
            <p className="mt-1 text-2xl font-extrabold text-[#10B981] tabular-nums">
              {executionHistory.length}
            </p>
          </div>
        </div>

        {/* Delayed / Escalated Tasks List */}
        {overdueOrRepeatedTasks.length === 0 ? (
          <div className="mt-4 flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs font-semibold text-emerald-900">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-[#10B981]" aria-hidden="true" />
            <span>
              {isEn
                ? 'Execution is on track! No missed or repeatedly postponed tasks detected.'
                : 'مسار التنفيذ منتظم حالياً! لا توجد مهام متأخرة أو متكررة التأجيل تستدعي خطة استرداد.'}
            </span>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <ul className="divide-y divide-slate-100 rounded-2xl border border-amber-200 bg-white">
              {overdueOrRepeatedTasks.map((task) => {
                const isHighEscalation = (task.postponeCount ?? 0) >= 3;
                return (
                  <li
                    key={task.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-[#0F2C59]">{task.title}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                        {isEn ? 'Due:' : 'الموعد:'} {task.dueDate || todayDateKey} ·{' '}
                        {isEn ? 'Postponed:' : 'مرات التأجيل:'}{' '}
                        <span
                          className={`font-bold ${
                            isHighEscalation ? 'text-rose-700' : 'text-[#B45309]'
                          }`}
                        >
                          {task.postponeCount ?? 0}
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        playNavSound();
                        onRescheduleTaskToday(task.id);
                      }}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-[#F4F7FA] px-2.5 text-[11px] font-bold text-[#0F2C59] hover:bg-sky-50"
                    >
                      <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isEn ? 'Move to Today' : 'تثبيت لليوم'}</span>
                    </button>
                  </li>
                );
              })}
            </ul>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5">
              <div className="flex flex-1 flex-wrap items-center gap-3">
                <input
                  type="text"
                  value={reasonNote}
                  onChange={(e) => setReasonNote(e.target.value)}
                  placeholder={
                    isEn
                      ? 'Optional recovery note (e.g., busy week — lighten load)...'
                      : 'ملاحظة اختيارية لسبب الاسترداد (مثال: تخفيف ضغط الأسبوع)...'
                  }
                  className="min-h-[38px] min-w-[200px] flex-1 rounded-xl border border-slate-200 bg-[#F4F7FA] px-3 text-xs text-[#0F2C59]"
                />
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F2C59]">
                  <input
                    type="checkbox"
                    checked={splitIntoMicroSteps}
                    onChange={(e) => setSplitIntoMicroSteps(e.target.checked)}
                    className="h-4 w-4 accent-[#0F2C59]"
                  />
                  <span>
                    {isEn ? 'Split heavy tasks into 15m recovery steps' : 'تقسيم المهام الثقيلة لخطوات ١٥ دقيقة'}
                  </span>
                </label>
              </div>
              <button
                type="button"
                data-testid="propose-recovery-btn"
                onClick={handleGenerateRecoveryPlan}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#0F2C59] px-4 text-xs font-bold text-white hover:bg-[#173D7A]"
              >
                <RefreshCw className="h-3.5 w-3.5 text-[#FDB813]" aria-hidden="true" />
                <span>
                  {isEn ? 'Propose Recovery Plan' : 'اقتراح خطة استرداد متوازنة'}
                </span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Recovery Plans Review & Approval Workflow */}
      {sortedRecoveryPlans.length > 0 && (
        <section className="dayflow-card rounded-3xl p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <ArrowRightLeft className="h-5 w-5 text-[#0F2C59]" aria-hidden="true" />
            <h3 className="text-base font-bold text-[#0F2C59]">
              {isEn
                ? `Recovery Proposals & Side-by-Side Comparison (${sortedRecoveryPlans.length})`
                : `خطط الاسترداد والمقارنة مع الأصل (${sortedRecoveryPlans.length})`}
            </h3>
          </div>

          <div className="mt-4 space-y-4">
            {sortedRecoveryPlans.map((rec) => {
              const linkedSnapshot = originalPlanSnapshots[rec.goalId];
              return (
                <article
                  key={rec.id}
                  data-testid={`recovery-plan-card-${rec.id}`}
                  className="rounded-2xl border border-slate-200 bg-white p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold text-[#0F2C59]">
                          {rec.triggerReason}
                        </span>
                        <span
                          className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                            rec.status === 'applied'
                              ? 'bg-emerald-50 text-emerald-800'
                              : rec.status === 'approved'
                                ? 'bg-sky-50 text-[#0F2C59]'
                                : rec.status === 'rejected'
                                  ? 'bg-rose-50 text-rose-700'
                                  : 'bg-amber-50 text-[#B45309]'
                          }`}
                        >
                          {rec.status}
                        </span>
                      </div>
                      {linkedSnapshot && (
                        <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-500">
                          <Lock className="h-3 w-3 text-[#10B981]" aria-hidden="true" />
                          <span>
                            {isEn ? 'Baseline preserved:' : 'النسخة الأصلية محفوظة:'}{' '}
                            {linkedSnapshot.title}
                          </span>
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {rec.status === 'proposed' && (
                        <>
                          <button
                            type="button"
                            data-testid={`approve-recovery-${rec.id}`}
                            onClick={() => {
                              playPopSound();
                              onApproveRecoveryPlan(rec.id);
                            }}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-[#0F2C59] px-3 text-xs font-bold text-white hover:bg-[#173D7A]"
                          >
                            <Check className="h-3.5 w-3.5 text-[#FDB813]" aria-hidden="true" />
                            <span>{isEn ? 'Approve' : 'اعتماد'}</span>
                          </button>
                          <button
                            type="button"
                            data-testid={`reject-recovery-${rec.id}`}
                            onClick={() => {
                              playNavSound();
                              onRejectRecoveryPlan(rec.id);
                            }}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-bold text-rose-700 hover:bg-rose-100"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{isEn ? 'Reject' : 'رفض'}</span>
                          </button>
                        </>
                      )}

                      {rec.status === 'approved' && (
                        <button
                          type="button"
                          data-testid={`apply-recovery-${rec.id}`}
                          onClick={() => {
                            playPopSound();
                            onApplyRecoveryPlan(rec.id);
                          }}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#10B981] px-3.5 text-xs font-bold text-white hover:bg-emerald-600"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{isEn ? 'Apply to Schedule' : 'تطبيق على الجدول'}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                    <div className="rounded-xl border border-slate-100 bg-[#F4F7FA]/70 p-3 text-xs">
                      <p className="font-bold text-[#0F2C59]">
                        {isEn
                          ? `Recovery Micro-Tasks (${rec.proposedTasks.length})`
                          : `خطوات الاسترداد المقترحة (${rec.proposedTasks.length})`}
                      </p>
                      {rec.proposedTasks.length === 0 ? (
                        <p className="mt-1 text-slate-500">
                          {isEn ? 'Reschedule-only plan' : 'خطة إعادة توزيع فقط'}
                        </p>
                      ) : (
                        <ul className="mt-1.5 space-y-1 text-slate-600">
                          {rec.proposedTasks.map((pt) => (
                            <li key={pt.id} className="flex justify-between gap-2">
                              <span className="truncate">{pt.title}</span>
                              <span className="shrink-0 tabular-nums text-[#0F2C59]">
                                {pt.dueDate}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="rounded-xl border border-slate-100 bg-[#F4F7FA]/70 p-3 text-xs">
                      <p className="font-bold text-[#0F2C59]">
                        {isEn
                          ? `Rescheduled Tasks (${rec.proposedReschedules.length})`
                          : `تعديلات المواعيد (${rec.proposedReschedules.length})`}
                      </p>
                      <ul className="mt-1.5 space-y-1 text-slate-600">
                        {rec.proposedReschedules.map((rs) => (
                          <li key={rs.taskId} className="flex justify-between gap-2">
                            <span className="truncate">
                              {tasksById[rs.taskId]?.title ?? rs.taskId}
                            </span>
                            <span className="shrink-0 font-semibold tabular-nums text-[#B45309]">
                              {rs.newDueDate} · {rs.newTargetTime}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Append-Only Execution Timeline */}
      <section className="dayflow-card rounded-3xl p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-[#10B981]" aria-hidden="true" />
            <h3 className="text-base font-bold text-[#0F2C59]">
              {isEn ? 'Execution Audit Timeline' : 'سجل التنفيذ الزمني الموثق'}
            </h3>
          </div>
          <span className="text-xs font-semibold text-slate-500 tabular-nums">
            {executionHistory.length}
          </span>
        </div>

        {recentEvents.length === 0 ? (
          <p className="mt-3 text-xs text-slate-500">
            {isEn
              ? 'Actions like completing tasks, approving goals, or applying recovery plans will appear here chronologically.'
              : 'ستظهر هنا كل أحداث إنجاز المهام واعتماد الأهداف وخطط الاسترداد بترتيبها الزمني.'}
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100">
            {recentEvents.map((ev) => (
              <li key={ev.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs">
                <div className="min-w-0">
                  <span className="font-bold text-[#0F2C59]">
                    {isEn ? EVENT_LABELS_EN[ev.eventType] : EVENT_LABELS_AR[ev.eventType]}
                  </span>
                  {ev.note && (
                    <span className="mx-1.5 text-slate-600">— {ev.note}</span>
                  )}
                </div>
                <span className="shrink-0 font-mono text-[11px] tabular-nums text-slate-400">
                  #{ev.seq} · {ev.dateKey}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
