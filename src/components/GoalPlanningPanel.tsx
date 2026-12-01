import { FormEvent, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  FileCheck2,
  GitBranch,
  Lock,
  Plus,
  ShieldCheck,
  Target,
  Trash2,
} from 'lucide-react';
import { addDaysToDateKey, TaskCategory, TaskPriority } from '../utils/dayFlowLogic';
import {
  GoalPhase,
  GoalPlan,
  GoalReferenceItem,
  OriginalPlanSnapshot,
  UnifiedTask,
} from '../utils/dayFlowStoreTypes';
import { AppLanguage } from '../utils/i18n';
import { playNavSound, playPopSound } from '../utils/soundEngine';

interface DraftMilestone {
  id: string;
  title: string;
  phaseTitle: string;
  targetDate: string;
  dependencyIds: string[];
  taskTargetTime: string;
  taskDurationMinutes: number;
}

interface GoalPlanningPanelProps {
  todayDateKey: string;
  lang?: AppLanguage;
  goals: Record<string, GoalPlan>;
  originalPlanSnapshots: Record<string, OriginalPlanSnapshot>;
  tasksById: Record<string, UnifiedTask>;
  onApproveGoalPlan: (goal: GoalPlan, tasks: UnifiedTask[]) => void;
  onToggleTask: (taskId: string) => void;
}

const DOMAIN_OPTIONS: Array<{ id: string; ar: string; en: string; category: TaskCategory }> = [
  { id: 'personal', ar: 'التطوير الشخصي', en: 'Personal Growth', category: 'goal' },
  { id: 'work', ar: 'العمل والمشاريع', en: 'Work & Projects', category: 'goal' },
  { id: 'study', ar: 'الدراسة والتعلم', en: 'Study & Learning', category: 'goal' },
  { id: 'quran', ar: 'القرآن والعلم الشرعي', en: 'Quran & Sacred Study', category: 'prayer' },
  { id: 'health', ar: 'الصحة واللياقة', en: 'Health & Fitness', category: 'general' },
];

export function GoalPlanningPanel({
  todayDateKey,
  lang = 'ar',
  goals,
  originalPlanSnapshots,
  tasksById,
  onApproveGoalPlan,
  onToggleTask,
}: GoalPlanningPanelProps) {
  const isEn = lang === 'en';
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [domainId, setDomainId] = useState('personal');
  const [priority, setPriority] = useState<TaskPriority>('high');
  const [deadline, setDeadline] = useState(() => addDaysToDateKey(todayDateKey, 14));
  const [riskInput, setRiskInput] = useState('');
  const [risks, setRisks] = useState<string[]>([]);
  const [assumptionInput, setAssumptionInput] = useState('');
  const [assumptions, setAssumptions] = useState<string[]>([]);
  const [referenceTitle, setReferenceTitle] = useState('');
  const [referenceKind, setReferenceKind] =
    useState<GoalReferenceItem['sourceKind']>('planning_estimate');
  const [references, setReferences] = useState<GoalReferenceItem[]>([]);

  const [milestoneTitle, setMilestoneTitle] = useState('');
  const [phaseTitle, setPhaseTitle] = useState(isEn ? 'Phase 1: Foundation' : 'المرحلة ١: التأسيس');
  const [milestoneDate, setMilestoneDate] = useState(() => addDaysToDateKey(todayDateKey, 3));
  const [milestoneTime, setMilestoneTime] = useState('10:00');
  const [milestoneDuration, setMilestoneDuration] = useState(45);
  const [selectedDependencyId, setSelectedDependencyId] = useState('');
  const [draftMilestones, setDraftMilestones] = useState<DraftMilestone[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [justApprovedId, setJustApprovedId] = useState<string | null>(null);

  const approvedGoalsList = useMemo(
    () =>
      Object.values(goals).sort(
        (a, b) => (b.approvedAt ?? b.createdAt) - (a.approvedAt ?? a.createdAt)
      ),
    [goals]
  );

  const activeTasks = useMemo(
    () => Object.values(tasksById).filter((t) => !t.deleted),
    [tasksById]
  );

  const handleAddMilestone = () => {
    const clean = milestoneTitle.trim();
    if (!clean) {
      setFormError(isEn ? 'Enter a milestone title first.' : 'اكتب عنوان المعلم أو الخطوة أولاً.');
      return;
    }
    playPopSound();
    setFormError(null);
    const id = `ms-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setDraftMilestones((prev) => [
      ...prev,
      {
        id,
        title: clean,
        phaseTitle: phaseTitle.trim() || (isEn ? 'Phase 1' : 'المرحلة ١'),
        targetDate: milestoneDate || todayDateKey,
        dependencyIds: selectedDependencyId ? [selectedDependencyId] : [],
        taskTargetTime: milestoneTime || '10:00',
        taskDurationMinutes: Math.max(10, Math.min(180, milestoneDuration || 45)),
      },
    ]);
    setMilestoneTitle('');
    setSelectedDependencyId('');
  };

  const handleAddRisk = () => {
    const clean = riskInput.trim();
    if (!clean) return;
    playNavSound();
    setRisks((prev) => [...prev, clean].slice(0, 8));
    setRiskInput('');
  };

  const handleAddAssumption = () => {
    const clean = assumptionInput.trim();
    if (!clean) return;
    playNavSound();
    setAssumptions((prev) => [...prev, clean].slice(0, 8));
    setAssumptionInput('');
  };

  const handleAddReference = () => {
    const clean = referenceTitle.trim();
    if (!clean) return;
    playNavSound();
    setReferences((prev) => [
      ...prev,
      {
        id: `ref-${Date.now()}`,
        title: clean,
        sourceKind: referenceKind,
        excerpt: clean,
      },
    ]);
    setReferenceTitle('');
  };

  const handleApproveGoalSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setFormError(
        isEn ? 'Please provide a goal title before approving.' : 'يرجى كتابة عنوان الهدف قبل اعتماده.'
      );
      return;
    }

    const nowMs = Date.now();
    const goalId = `goal-${nowMs}-${Math.random().toString(36).slice(2, 6)}`;
    const effectiveMilestones: DraftMilestone[] =
      draftMilestones.length > 0
        ? draftMilestones
        : [
            {
              id: `ms-${nowMs}-1`,
              title: isEn ? `First action step: ${cleanTitle}` : `الخطوة الأولى: ${cleanTitle}`,
              phaseTitle: isEn ? 'Phase 1: Launch' : 'المرحلة ١: الانطلاق',
              targetDate: todayDateKey,
              dependencyIds: [],
              taskTargetTime: '10:00',
              taskDurationMinutes: 45,
            },
          ];

    const phaseMap = new Map<string, GoalPhase>();
    effectiveMilestones.forEach((ms, idx) => {
      const existingPhase = phaseMap.get(ms.phaseTitle);
      const goalMilestone = {
        id: ms.id,
        title: ms.title,
        order: idx + 1,
        targetDate: ms.targetDate,
        dependencyIds: ms.dependencyIds,
        completed: false,
      };
      if (existingPhase) {
        existingPhase.milestones.push(goalMilestone);
      } else {
        phaseMap.set(ms.phaseTitle, {
          id: `phase-${phaseMap.size + 1}-${nowMs}`,
          title: ms.phaseTitle,
          order: phaseMap.size + 1,
          milestones: [goalMilestone],
        });
      }
    });

    const domainMeta = DOMAIN_OPTIONS.find((d) => d.id === domainId) ?? DOMAIN_OPTIONS[0];

    const goalPlan: GoalPlan = {
      id: goalId,
      title: cleanTitle,
      description: description.trim() || cleanTitle,
      domainId: domainMeta.id,
      deadline: deadline || undefined,
      priority,
      escalationLevel: 'normal',
      status: 'active',
      createdAt: nowMs,
      approvedAt: nowMs,
      phases: Array.from(phaseMap.values()),
      risks,
      assumptions,
      references,
    };

    const generatedTasks: UnifiedTask[] = effectiveMilestones.map((ms, idx) => ({
      id: `gtask-${nowMs}-${idx + 1}`,
      title: `${ms.title} — (${cleanTitle})`,
      category: domainMeta.category,
      priority,
      dueDate: ms.targetDate || todayDateKey,
      targetTime: ms.taskTargetTime || '10:00',
      durationMinutes: ms.taskDurationMinutes,
      notes: ms.phaseTitle,
      completed: false,
      createdAt: nowMs,
      updatedAt: nowMs,
      origin: 'original_plan',
      goalId,
      milestoneId: ms.id,
      postponeCount: 0,
      originalDueDate: ms.targetDate || todayDateKey,
    }));

    playPopSound();
    onApproveGoalPlan(goalPlan, generatedTasks);
    setJustApprovedId(goalId);
    setFormError(null);
    setTitle('');
    setDescription('');
    setDraftMilestones([]);
    setRisks([]);
    setAssumptions([]);
    setReferences([]);
  };

  return (
    <div className="space-y-6" data-testid="goal-planning-panel">
      {/* Create & Freeze Goal Plan Card */}
      <section className="dayflow-card-warm rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#0F2C59] text-[#FDB813]">
              <Target className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-lg font-extrabold text-[#0F2C59]">
                {isEn ? 'Structured Goal & Original Plan Snapshot' : 'بناء هدف استراتيجي وحفظ النسخة الأصلية'}
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                {isEn
                  ? 'Define phases, milestones, dependencies, risks, and assumptions — once approved, the Original Plan is permanently frozen.'
                  : 'حدّد المراحل والمعالم والاعتماديات والمخاطر — وبمجرد الاعتماد تُحفظ نسخة أصلية مجمدة غير قابلة للتعديل للمقارنة والاسترداد.'}
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleApproveGoalSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2">
              <label htmlFor="goal-title-input" className="block text-xs font-bold text-[#0F2C59]">
                {isEn ? 'Goal Title' : 'عنوان الهدف'}
              </label>
              <input
                id="goal-title-input"
                data-testid="goal-title-input"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  isEn
                    ? 'e.g., Launch Portfolio & Complete Surah Al-Baqarah'
                    : 'مثال: إتمام حفظ سورة البقرة أو إطلاق مشروع العمل'
                }
                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-[#0F2C59] focus:border-[#0F2C59] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="goal-domain-select" className="block text-xs font-bold text-[#0F2C59]">
                {isEn ? 'Domain' : 'المجال'}
              </label>
              <select
                id="goal-domain-select"
                value={domainId}
                onChange={(e) => setDomainId(e.target.value)}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-[#0F2C59]"
              >
                {DOMAIN_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {isEn ? opt.en : opt.ar}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="goal-deadline-input" className="block text-xs font-bold text-[#0F2C59]">
                {isEn ? 'Target Deadline' : 'الموعد المستهدف'}
              </label>
              <input
                id="goal-deadline-input"
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-[#0F2C59] tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label htmlFor="goal-desc-input" className="block text-xs font-bold text-[#0F2C59]">
                {isEn ? 'Scope & Outcome Description' : 'وصف النطاق والنتيجة المتوقعة'}
              </label>
              <input
                id="goal-desc-input"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={
                  isEn
                    ? 'Clear definition of done and measurable success target...'
                    : 'تعريف واضح للنجاح عند إتمام الهدف...'
                }
                className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-[#0F2C59]"
              />
            </div>
            <div>
              <label htmlFor="goal-priority-select" className="block text-xs font-bold text-[#0F2C59]">
                {isEn ? 'Priority' : 'الأولوية'}
              </label>
              <select
                id="goal-priority-select"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-[#0F2C59]"
              >
                <option value="high">{isEn ? 'High Priority' : 'أولوية عالية'}</option>
                <option value="medium">{isEn ? 'Medium Priority' : 'أولوية متوسطة'}</option>
                <option value="normal">{isEn ? 'Normal Priority' : 'أولوية عادية'}</option>
              </select>
            </div>
          </div>

          {/* Milestones Builder */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#0F2C59]">
                <GitBranch className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
                <span>{isEn ? 'Phases, Milestones & Scheduled Tasks' : 'المراحل والمعالم والمهام التنفيذية'}</span>
              </h3>
              <span className="text-xs font-semibold text-slate-500 tabular-nums">
                {draftMilestones.length} {isEn ? 'milestones' : 'معالم'}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-6">
              <input
                type="text"
                value={phaseTitle}
                onChange={(e) => setPhaseTitle(e.target.value)}
                placeholder={isEn ? 'Phase name' : 'اسم المرحلة'}
                aria-label={isEn ? 'Phase name' : 'اسم المرحلة'}
                className="min-h-[38px] rounded-xl border border-slate-200 bg-[#F4F7FA] px-2.5 text-xs font-semibold text-[#0F2C59]"
              />
              <input
                type="text"
                data-testid="milestone-title-input"
                value={milestoneTitle}
                onChange={(e) => setMilestoneTitle(e.target.value)}
                placeholder={isEn ? 'Milestone / deliverable' : 'عنوان المعلم أو الخطوة'}
                aria-label={isEn ? 'Milestone title' : 'عنوان المعلم'}
                className="min-h-[38px] rounded-xl border border-slate-200 bg-[#F4F7FA] px-2.5 text-xs text-[#0F2C59] lg:col-span-2"
              />
              <input
                type="date"
                value={milestoneDate}
                onChange={(e) => setMilestoneDate(e.target.value)}
                aria-label={isEn ? 'Milestone due date' : 'تاريخ المعلم'}
                className="min-h-[38px] rounded-xl border border-slate-200 bg-[#F4F7FA] px-2 text-xs font-bold text-[#0F2C59] tabular-nums"
              />
              <div className="flex gap-1.5">
                <input
                  type="time"
                  value={milestoneTime}
                  onChange={(e) => setMilestoneTime(e.target.value)}
                  aria-label={isEn ? 'Milestone target time' : 'الوقت'}
                  className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-[#F4F7FA] px-2 text-xs font-bold text-[#0F2C59] tabular-nums"
                />
                <input
                  type="number"
                  min={10}
                  max={180}
                  step={5}
                  value={milestoneDuration}
                  onChange={(e) => setMilestoneDuration(Number(e.target.value))}
                  aria-label={isEn ? 'Duration minutes' : 'المدة بالدقائق'}
                  className="min-h-[38px] w-16 rounded-xl border border-slate-200 bg-[#F4F7FA] px-2 text-xs font-bold text-[#0F2C59] tabular-nums"
                />
              </div>
              <button
                type="button"
                data-testid="add-milestone-btn"
                onClick={handleAddMilestone}
                className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl border border-[#0F2C59] bg-sky-50 px-3 text-xs font-bold text-[#0F2C59] hover:bg-sky-100"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isEn ? 'Add Step' : 'إضافة خطوة'}</span>
              </button>
            </div>

            {draftMilestones.length > 0 && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <label className="text-[11px] font-semibold text-slate-600">
                  {isEn ? 'Next step depends on (optional):' : 'تعتمد الخطوة القادمة على:'}
                </label>
                <select
                  value={selectedDependencyId}
                  onChange={(e) => setSelectedDependencyId(e.target.value)}
                  className="min-h-[32px] rounded-lg border border-slate-200 bg-[#F4F7FA] px-2 text-[11px] font-semibold text-[#0F2C59]"
                >
                  <option value="">{isEn ? 'No dependency' : 'بدون اعتمادية مسبقة'}</option>
                  {draftMilestones.map((ms) => (
                    <option key={ms.id} value={ms.id}>
                      {ms.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {draftMilestones.length > 0 && (
              <ul className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-100 bg-[#F4F7FA]/60">
                {draftMilestones.map((ms, idx) => (
                  <li key={ms.id} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                    <div className="min-w-0">
                      <span className="font-bold text-[#0F2C59]">
                        {idx + 1}. {ms.title}
                      </span>
                      <span className="mx-1.5 text-slate-400">·</span>
                      <span className="text-slate-600">{ms.phaseTitle}</span>
                      <span className="mx-1.5 text-slate-400">·</span>
                      <span className="font-semibold text-[#B45309] tabular-nums">
                        {ms.targetDate} ({ms.taskTargetTime} · {ms.taskDurationMinutes}m)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setDraftMilestones((prev) => prev.filter((item) => item.id !== ms.id))
                      }
                      aria-label={isEn ? 'Remove milestone' : 'حذف الخطوة'}
                      className="flex min-h-[30px] min-w-[30px] items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Risks, Assumptions & Honest References */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
              <p className="text-xs font-bold text-[#0F2C59]">
                {isEn ? 'Risks & Obstacles' : 'المخاطر والعوائق المحتملة'}
              </p>
              <div className="mt-2 flex gap-1.5">
                <input
                  type="text"
                  value={riskInput}
                  onChange={(e) => setRiskInput(e.target.value)}
                  placeholder={isEn ? 'Add a risk...' : 'أضف عائقاً محتملاً...'}
                  className="min-h-[34px] flex-1 rounded-lg border border-slate-200 bg-[#F4F7FA] px-2.5 text-xs text-[#0F2C59]"
                />
                <button
                  type="button"
                  onClick={handleAddRisk}
                  className="min-h-[34px] rounded-lg bg-slate-100 px-2.5 text-xs font-bold text-[#0F2C59] hover:bg-slate-200"
                >
                  +
                </button>
              </div>
              {risks.length > 0 && (
                <ul className="mt-2 space-y-1 text-[11px] text-slate-600">
                  {risks.map((r, i) => (
                    <li key={i}>• {r}</li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
              <p className="text-xs font-bold text-[#0F2C59]">
                {isEn ? 'Key Assumptions' : 'الافتراضات الواقعية'}
              </p>
              <div className="mt-2 flex gap-1.5">
                <input
                  type="text"
                  value={assumptionInput}
                  onChange={(e) => setAssumptionInput(e.target.value)}
                  placeholder={isEn ? 'Add an assumption...' : 'مثال: ساعتان صباحاً يومياً...'}
                  className="min-h-[34px] flex-1 rounded-lg border border-slate-200 bg-[#F4F7FA] px-2.5 text-xs text-[#0F2C59]"
                />
                <button
                  type="button"
                  onClick={handleAddAssumption}
                  className="min-h-[34px] rounded-lg bg-slate-100 px-2.5 text-xs font-bold text-[#0F2C59] hover:bg-slate-200"
                >
                  +
                </button>
              </div>
              {assumptions.length > 0 && (
                <ul className="mt-2 space-y-1 text-[11px] text-slate-600">
                  {assumptions.map((a, i) => (
                    <li key={i}>• {a}</li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
              <p className="text-xs font-bold text-[#0F2C59]">
                {isEn ? 'Sources & Basis' : 'المراجع وتصنيف الأساس'}
              </p>
              <div className="mt-2 flex gap-1.5">
                <input
                  type="text"
                  value={referenceTitle}
                  onChange={(e) => setReferenceTitle(e.target.value)}
                  placeholder={isEn ? 'Source note...' : 'مرجع أو تقدير...'}
                  className="min-h-[34px] flex-1 rounded-lg border border-slate-200 bg-[#F4F7FA] px-2.5 text-xs text-[#0F2C59]"
                />
                <select
                  value={referenceKind}
                  onChange={(e) =>
                    setReferenceKind(e.target.value as GoalReferenceItem['sourceKind'])
                  }
                  className="min-h-[34px] rounded-lg border border-slate-200 bg-[#F4F7FA] px-1.5 text-[11px] font-semibold text-[#0F2C59]"
                >
                  <option value="planning_estimate">{isEn ? 'Estimate' : 'تقدير'}</option>
                  <option value="user_document">{isEn ? 'User Doc' : 'مستند'}</option>
                  <option value="verified_fact">{isEn ? 'Verified' : 'حقيقة موثقة'}</option>
                </select>
                <button
                  type="button"
                  onClick={handleAddReference}
                  className="min-h-[34px] rounded-lg bg-slate-100 px-2.5 text-xs font-bold text-[#0F2C59] hover:bg-slate-200"
                >
                  +
                </button>
              </div>
              {references.length > 0 && (
                <ul className="mt-2 space-y-1 text-[11px] text-slate-600">
                  {references.map((ref) => (
                    <li key={ref.id}>
                      • {ref.title} ({ref.sourceKind})
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {formError && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          )}

          {justApprovedId && (
            <div
              data-testid="goal-approved-banner"
              className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-900"
            >
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#10B981]" aria-hidden="true" />
              <span>
                {isEn
                  ? 'Goal approved! Immutable Original Plan Snapshot has been frozen and tasks scheduled.'
                  : 'تم اعتماد الهدف وتثبيت النسخة الأصلية غير القابلة للتعديل وإضافة المهام إلى جدولك.'}
              </span>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              data-testid="approve-goal-plan-btn"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0F2C59] px-5 text-xs font-bold text-white transition-transform hover:bg-[#173E7A] active:scale-[0.98]"
            >
              <Lock className="h-4 w-4 text-[#FDB813]" aria-hidden="true" />
              <span>
                {isEn
                  ? 'Approve Goal & Freeze Original Snapshot'
                  : 'اعتماد الهدف وتثبيت النسخة الأصلية'}
              </span>
            </button>
          </div>
        </form>
      </section>

      {/* Approved Goals & Immutable Original Snapshot Comparison */}
      <section className="dayflow-card rounded-3xl p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileCheck2 className="h-5 w-5 text-[#10B981]" aria-hidden="true" />
            <h3 className="text-base font-bold text-[#0F2C59]">
              {isEn
                ? `Approved Goals & Frozen Baselines (${approvedGoalsList.length})`
                : `الأهداف المعتمدة والنسخ الأصلية المحفوظة (${approvedGoalsList.length})`}
            </h3>
          </div>
        </div>

        {approvedGoalsList.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-slate-200 bg-[#F4F7FA]/70 p-6 text-center text-xs text-slate-500">
            {isEn
              ? 'No approved goals yet. Build your first structured goal above to lock its Original Plan Snapshot.'
              : 'لم تُعتمد أهداف استراتيجية بعد. أنشئ هدفك الأول أعلاه لتثبيت نسخته الأصلية ومراقبة التقدم.'}
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {approvedGoalsList.map((goal) => {
              const snapshot = originalPlanSnapshots[goal.id];
              const goalTasks = activeTasks.filter((t) => t.goalId === goal.id);
              const originalTasks = goalTasks.filter((t) => t.origin === 'original_plan');
              const recoveryTasks = goalTasks.filter((t) => t.origin === 'recovery_plan');
              const completedCount = goalTasks.filter((t) => t.completed).length;

              return (
                <article
                  key={goal.id}
                  data-testid={`goal-card-${goal.id}`}
                  className="rounded-2xl border border-slate-200 bg-white p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-base font-extrabold text-[#0F2C59]">{goal.title}</h4>
                        {snapshot && (
                          <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                            <Lock className="h-3 w-3" aria-hidden="true" />
                            <span>{isEn ? 'Immutable Original Snapshot' : 'نسخة أصلية مجمدة'}</span>
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-slate-600">{goal.description}</p>
                    </div>

                    <div className="text-end text-xs tabular-nums">
                      <p className="font-bold text-[#0F2C59]">
                        {completedCount}/{goalTasks.length} {isEn ? 'tasks done' : 'مهام منجزة'}
                      </p>
                      {goal.deadline && (
                        <p className="text-[11px] text-slate-500">
                          {isEn ? 'Deadline:' : 'الموعد:'} {goal.deadline}
                        </p>
                      )}
                      {snapshot && (
                        <p dir="ltr" className="mt-0.5 font-mono text-[10px] text-slate-400">
                          checksum: {snapshot.integrityDigest.slice(0, 12)}…
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Side-by-side Baseline vs Current Tasks */}
                  <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="rounded-xl border border-slate-200 bg-[#F4F7FA]/80 p-3">
                      <p className="text-xs font-bold text-[#0F2C59]">
                        {isEn
                          ? `Original Snapshot Baseline (${snapshot?.originalTasks.length ?? 0})`
                          : `الخطة الأصلية المرجعية (${snapshot?.originalTasks.length ?? 0})`}
                      </p>
                      <ul className="mt-2 space-y-1.5 text-xs text-slate-600">
                        {(snapshot?.originalTasks ?? []).map((st) => (
                          <li key={st.id} className="flex items-center justify-between gap-2">
                            <span className="truncate">{st.title}</span>
                            <span className="shrink-0 text-[11px] font-semibold tabular-nums text-slate-500">
                              {st.dueDate}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-3">
                      <p className="text-xs font-bold text-[#0F2C59]">
                        {isEn
                          ? `Live Execution (${originalTasks.length} original · ${recoveryTasks.length} recovery)`
                          : `التنفيذ الفعلي (${originalTasks.length} أصلية · ${recoveryTasks.length} استرداد)`}
                      </p>
                      <ul className="mt-2 space-y-1.5 text-xs">
                        {goalTasks.map((task) => (
                          <li key={task.id} className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => onToggleTask(task.id)}
                              className="flex min-w-0 flex-1 items-center gap-2 text-start"
                            >
                              <span
                                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                  task.completed
                                    ? 'border-[#10B981] bg-[#10B981] text-white'
                                    : 'border-slate-300 bg-white'
                                }`}
                              >
                                {task.completed && <Check className="h-3 w-3" aria-hidden="true" />}
                              </span>
                              <span
                                className={`truncate ${
                                  task.completed
                                    ? 'line-through text-slate-400'
                                    : 'font-semibold text-[#0F2C59]'
                                }`}
                              >
                                {task.title}
                              </span>
                            </button>
                            <span className="shrink-0 text-[11px] tabular-nums text-slate-500">
                              {task.dueDate}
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
        )}
      </section>
    </div>
  );
}
