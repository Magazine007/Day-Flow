import {
  DailyTask,
  formatTime24To12Ar,
  partitionTasksByDate,
  TaskCategory,
  TaskPriority,
} from './dayFlowLogic';
import { NextPrayerInfo, PrayerId, PrayerTimeEntry } from './prayerTimes';
import { FastingReminderInfo } from './worshipData';
import {
  CIRCUMSTANCE_LABELS_AR,
  COMPANION_STORAGE_KEYS,
  CompanionLearnedMemory,
  CompanionProfile,
  CompanionTone,
  EnergyPeakPeriod,
  getTimeSlotForMinutes,
  minutesToTime24,
  parseTime24ToMinutes,
  PlanCircumstance,
  ProposalDecisionRecord,
  ProposalDecisionStatus,
} from './companionProfile';

export type PlanBlockKind = 'prayer' | 'task' | 'worship' | 'work' | 'rest';
export type PlanBlockStatus = 'completed' | 'active' | 'upcoming' | 'overdue' | 'conflict';

export interface PlanBlock {
  id: string;
  kind: PlanBlockKind;
  title: string;
  startTime: string;
  endTime: string;
  startMinutes: number;
  endMinutes: number;
  durationMinutes: number;
  priority: TaskPriority;
  sourceTaskId?: string;
  sourcePrayerId?: PrayerId;
  category?: TaskCategory;
  completed: boolean;
  status: PlanBlockStatus;
  reasonAr: string;
}

export interface PendingPlanProposal {
  id: string;
  action: 'create_task' | 'set_task_time';
  title: string;
  category: TaskCategory;
  priority: TaskPriority;
  suggestedTime: string;
  durationMinutes: number;
  notes: string;
  targetTaskId?: string;
  reasonAr: string;
  decision: ProposalDecisionStatus;
}

export interface DeferredTaskSuggestion {
  taskId: string;
  title: string;
  reasonAr: string;
}

export interface ScheduleConflict {
  id: string;
  primaryTitle: string;
  conflictingWithTitle: string;
  overlapMinutes: number;
  timeLabelAr: string;
  suggestionAr: string;
}

export interface CompanionDailyPlan {
  dateKey: string;
  generatedAtMs: number;
  approved: boolean;
  circumstance: PlanCircumstance;
  capacityLimit: number;
  scheduledFocusCount: number;
  capacityExceeded: boolean;
  capacityWarningAr: string | null;
  blocks: PlanBlock[];
  pendingProposals: PendingPlanProposal[];
  rejectedProposalIds: string[];
  deferredRecommendations: DeferredTaskSuggestion[];
  summaryNoteAr: string;
}

export type FollowUpPromptKind = 'overdue_task' | 'conflict' | 'pending_prayer' | 'worship_nudge';

export interface FollowUpPrompt {
  id: string;
  kind: FollowUpPromptKind;
  titleAr: string;
  messageAr: string;
  actionLabelAr: string;
  targetTaskId?: string;
  targetPrayerId?: PrayerId;
}

export interface DailySummaryReport {
  completionRate: number;
  completedTasks: number;
  totalTasks: number;
  overdueCount: number;
  previousDaysOverdueCount: number;
  tomorrowDeferredCount: number;
  conflictCount: number;
  completedPrayersCount: number;
  completedRawatibCount: number;
  plannedFocusMinutes: number;
  balanceNoteAr: string;
}

export interface FollowUpAnalysis {
  overdueTasks: DailyTask[];
  previousOverdueTasks: DailyTask[];
  tomorrowTasks: DailyTask[];
  conflicts: ScheduleConflict[];
  pendingPrayers: PrayerTimeEntry[];
  activePrompt: FollowUpPrompt | null;
  summary: DailySummaryReport;
}

export interface CompanionReaction {
  id: string;
  tone: CompanionTone;
  headlineAr: string;
  detailAr: string;
  createdAtMs: number;
}

export interface GeneratePlanInput {
  dateKey: string;
  currentTotalSeconds: number;
  nowMs?: number;
  tasks: DailyTask[];
  prayers: PrayerTimeEntry[];
  completedPrayers: Record<PrayerId, boolean>;
  completedRawatib: Record<string, boolean>;
  fastingInfo?: FastingReminderInfo;
  profile: CompanionProfile;
  memory: CompanionLearnedMemory;
  circumstance?: PlanCircumstance;
  dismissedIds?: string[];
  /** Optional custom task time overrides made during interactive plan review */
  taskTimeOverrides?: Record<string, string>;
  /** Individual per-proposal decisions (pending / accepted / rejected / editedTime) */
  proposalDecisions?: Record<string, ProposalDecisionRecord>;
}

const PRIORITY_WEIGHT: Record<TaskPriority, number> = {
  high: 30,
  medium: 18,
  normal: 8,
};

function estimateTaskDuration(task: DailyTask, memory: CompanionLearnedMemory): number {
  if (task.durationMinutes && task.durationMinutes >= 10) {
    return task.durationMinutes;
  }
  const key = task.title.trim().toLowerCase();
  const override = memory.taskDurationOverrides[key];
  if (override) return override;
  if (task.category === 'prayer') return 20;
  if (task.category === 'goal') return 40;
  return task.priority === 'high' ? 40 : 30;
}

interface TimeInterval {
  start: number;
  end: number;
}

function intervalsOverlap(a: TimeInterval, b: TimeInterval): number {
  return Math.max(0, Math.min(a.end, b.end) - Math.max(a.start, b.start));
}

function hasAnyIntervalCollision(candidate: TimeInterval, intervals: TimeInterval[]): boolean {
  return intervals.some((item) => intervalsOverlap(candidate, item) > 0);
}

function isQuietHours(currentMinutes: number, quietStart: string, quietEnd: string): boolean {
  const s = parseTime24ToMinutes(quietStart);
  const e = parseTime24ToMinutes(quietEnd);
  if (s === null || e === null) return false;
  if (s === e) return false;
  if (s < e) {
    return currentMinutes >= s && currentMinutes < e;
  }
  return currentMinutes >= s || currentMinutes < e;
}

function findNextFreeSlot(
  earliestStart: number,
  latestEnd: number,
  duration: number,
  occupied: TimeInterval[],
  preferredPeriod?: EnergyPeakPeriod
): number | null {
  const sortedOccupied = [...occupied].sort((a, b) => a.start - b.start);

  const trySearchRange = (rangeStart: number, rangeEnd: number): number | null => {
    let cursor = Math.max(earliestStart, rangeStart);
    const limit = Math.min(latestEnd, rangeEnd);
    if (cursor + duration > limit) return null;

    for (const busy of sortedOccupied) {
      if (busy.end <= cursor) continue;
      if (busy.start >= cursor + duration) {
        return cursor;
      }
      cursor = Math.max(cursor, busy.end + 5);
      if (cursor + duration > limit) return null;
    }
    return cursor + duration <= limit ? cursor : null;
  };

  if (preferredPeriod === 'morning') {
    const morningSlot = trySearchRange(earliestStart, 12 * 60);
    if (morningSlot !== null) return morningSlot;
  } else if (preferredPeriod === 'afternoon') {
    const afternoonSlot = trySearchRange(12 * 60, 17 * 60);
    if (afternoonSlot !== null) return afternoonSlot;
  } else if (preferredPeriod === 'evening') {
    const eveningSlot = trySearchRange(17 * 60, latestEnd);
    if (eveningSlot !== null) return eveningSlot;
  }

  return trySearchRange(earliestStart, latestEnd);
}

function resolveBlockStatus(
  startMin: number,
  endMin: number,
  currentMinutes: number,
  completed: boolean,
  hasConflict: boolean
): PlanBlockStatus {
  if (completed) return 'completed';
  if (hasConflict) return 'conflict';
  if (currentMinutes >= startMin && currentMinutes < endMin) return 'active';
  if (currentMinutes >= endMin + 10) return 'overdue';
  return 'upcoming';
}

export function generateDailyPlan(input: GeneratePlanInput): CompanionDailyPlan {
  const circumstance = input.circumstance ?? 'normal';
  const currentMinutes = Math.floor(input.currentTotalSeconds / 60);

  const wakeMinutes = parseTime24ToMinutes(input.profile.wakeTime) ?? 5 * 60;
  const sleepMinutes = parseTime24ToMinutes(input.profile.sleepTime) ?? 23 * 60;

  const scheduleFloor =
    circumstance === 'late_start'
      ? Math.max(wakeMinutes, Math.min(sleepMinutes - 60, currentMinutes + 10))
      : wakeMinutes;

  const baseCap = input.profile.maxDeepTasksPerDay;
  const capacityLimit =
    circumstance === 'low_energy'
      ? Math.max(1, Math.floor(baseCap / 2))
      : circumstance === 'busy'
        ? Math.max(2, baseCap - 1)
        : circumstance === 'late_start'
          ? Math.max(1, baseCap - 1)
          : baseCap;

  const restGap =
    circumstance === 'low_energy'
      ? Math.min(45, input.profile.restMinutesPerBlock + 10)
      : input.profile.restMinutesPerBlock;

  const blocks: PlanBlock[] = [];
  const occupiedForAutoPlacement: TimeInterval[] = [];

  // 0. Protect sleep boundaries (before wake & after sleep)
  if (wakeMinutes > 0) {
    occupiedForAutoPlacement.push({ start: 0, end: wakeMinutes });
  }
  if (sleepMinutes < 24 * 60) {
    occupiedForAutoPlacement.push({ start: sleepMinutes, end: 24 * 60 });
  }

  // 1. Anchor obligatory 5 daily prayers (15m + ±5m guard)
  const obligatoryPrayers = input.prayers.filter((p) => p.isObligatoryPrayer !== false);
  for (const prayer of obligatoryPrayers) {
    const startMin = prayer.minutesFromMidnight;
    const endMin = Math.min(23 * 60 + 55, startMin + 15);
    const prayerId = prayer.id as PrayerId;
    const done = Boolean(input.completedPrayers[prayerId]);
    occupiedForAutoPlacement.push({ start: Math.max(0, startMin - 5), end: endMin + 5 });
    blocks.push({
      id: `plan-prayer-${prayer.id}`,
      kind: 'prayer',
      title: `صلاة ${prayer.nameAr}`,
      startTime: prayer.time24,
      endTime: minutesToTime24(endMin),
      startMinutes: startMin,
      endMinutes: endMin,
      durationMinutes: 15,
      priority: 'high',
      sourcePrayerId: prayerId,
      completed: done,
      status: resolveBlockStatus(startMin, endMin, currentMinutes, done, false),
      reasonAr: 'محور ثابت في يومك لحفظ الصلاة في وقتها.',
    });
  }

  // 2. Anchor active work/study windows
  for (const win of input.profile.workWindows) {
    if (!win.active) continue;
    const s = parseTime24ToMinutes(win.startTime);
    const e = parseTime24ToMinutes(win.endTime);
    if (s === null || e === null || e <= s) continue;
    occupiedForAutoPlacement.push({ start: s, end: e });
    blocks.push({
      id: `plan-work-${win.id}`,
      kind: 'work',
      title: win.label,
      startTime: win.startTime,
      endTime: win.endTime,
      startMinutes: s,
      endMinutes: e,
      durationMinutes: e - s,
      priority: 'medium',
      completed: currentMinutes >= e,
      status: resolveBlockStatus(s, e, currentMinutes, currentMinutes >= e, false),
      reasonAr: 'فترة الالتزام الأساسية حسب جدولك اليومي.',
    });
  }

  // 3. Partition tasks by dueDate: strictly keep ONLY todayTasks in today's plan
  const { todayTasks } = partitionTasksByDate(input.tasks, input.dateKey);
  const completedTasks = todayTasks.filter((t) => t.completed);
  const incompleteTasks = todayTasks.filter((t) => !t.completed);

  for (const task of completedTasks) {
    const tTime = input.taskTimeOverrides?.[task.id] ?? task.targetTime;
    const parsed = parseTime24ToMinutes(tTime);
    const dur = estimateTaskDuration(task, input.memory);
    const s = parsed ?? wakeMinutes + 30;
    const e = Math.min(23 * 60 + 50, s + dur);
    blocks.push({
      id: `plan-task-${task.id}`,
      kind: task.category === 'prayer' ? 'worship' : 'task',
      title: task.title,
      startTime: minutesToTime24(s),
      endTime: minutesToTime24(e),
      startMinutes: s,
      endMinutes: e,
      durationMinutes: dur,
      priority: task.priority,
      sourceTaskId: task.id,
      category: task.category,
      completed: true,
      status: 'completed',
      reasonAr: 'تم إنجاز هذه المهمة بنجاح.',
    });
  }

  const bestLearnedSlot = (Object.entries(input.memory.slotScores) as Array<
    [EnergyPeakPeriod, number]
  >).sort((a, b) => b[1] - a[1])[0]?.[0];
  const preferredSlot: EnergyPeakPeriod = bestLearnedSlot ?? input.profile.energyPeak;

  // First reserve manually-timed tasks BEFORE placing auto-scheduled tasks so rest/auto slots never overlap them
  const explicitTasks: DailyTask[] = [];
  const unscheduledTasks: DailyTask[] = [];

  for (const task of incompleteTasks) {
    const explicitTimeStr = input.taskTimeOverrides?.[task.id] ?? task.targetTime;
    if (parseTime24ToMinutes(explicitTimeStr) !== null) {
      explicitTasks.push(task);
    } else {
      unscheduledTasks.push(task);
    }
  }

  const sortByScore = (list: DailyTask[]) =>
    [...list].sort((a, b) => {
      const scoreA =
        PRIORITY_WEIGHT[a.priority] +
        (a.targetTime ? 12 : 0) +
        (circumstance === 'low_energy' && a.category === 'prayer' ? 15 : 0);
      const scoreB =
        PRIORITY_WEIGHT[b.priority] +
        (b.targetTime ? 12 : 0) +
        (circumstance === 'low_energy' && b.category === 'prayer' ? 15 : 0);
      if (scoreB !== scoreA) return scoreB - scoreA;
      return a.createdAt - b.createdAt;
    });

  const orderedExplicit = sortByScore(explicitTasks);
  const orderedUnscheduled = sortByScore(unscheduledTasks);

  const deferredRecommendations: DeferredTaskSuggestion[] = [];
  const pendingProposals: PendingPlanProposal[] = [];
  const rejectedProposalIds: string[] = [];

  let scheduledFocusCount = 0;

  // Place manual tasks first (never override manual times unless late_start auto-rebalance)
  const placedTaskIntervals: Array<{ task: DailyTask; start: number; end: number; dur: number }> = [];

  for (const task of orderedExplicit) {
    const dur = estimateTaskDuration(task, input.memory);
    const explicitTimeStr = input.taskTimeOverrides?.[task.id] ?? task.targetTime;
    const explicitMinutes = parseTime24ToMinutes(explicitTimeStr)!;
    const proposalId = `prop-time-${task.id}`;
    const propDecision = input.proposalDecisions?.[proposalId];

    let placedStart = explicitMinutes;
    let placementReason = 'موضوعة في الوقت الذي حددته بنفسك.';

    if (
      circumstance === 'late_start' &&
      explicitMinutes < scheduleFloor - 15 &&
      !input.taskTimeOverrides?.[task.id] &&
      propDecision?.decision !== 'rejected'
    ) {
      const movedSlot = findNextFreeSlot(
        scheduleFloor,
        sleepMinutes,
        dur,
        occupiedForAutoPlacement,
        preferredSlot
      );
      if (movedSlot !== null) {
        const finalTime = propDecision?.editedTime
          ? parseTime24ToMinutes(propDecision.editedTime) ?? movedSlot
          : movedSlot;
        placedStart = finalTime;
        placementReason = 'أُعيد جدولتها لوقت لاحق مناسب بعد إعادة التوازن.';
        pendingProposals.push({
          id: proposalId,
          action: 'set_task_time',
          title: task.title,
          category: task.category,
          priority: task.priority,
          suggestedTime: minutesToTime24(finalTime),
          durationMinutes: dur,
          notes: task.notes,
          targetTaskId: task.id,
          reasonAr: `تحريك الموعد إلى ${formatTime24To12Ar(minutesToTime24(finalTime))} بسبب بداية اليوم المتأخرة.`,
          decision: propDecision?.decision ?? 'pending',
        });
      } else {
        deferredRecommendations.push({
          taskId: task.id,
          title: task.title,
          reasonAr: 'لا توجد مساحة متبقية كافية قبل وقت النوم — الأفضل ترحيلها للغد.',
        });
        continue;
      }
    }

    const placedEnd = Math.min(23 * 60 + 55, placedStart + dur);
    occupiedForAutoPlacement.push({ start: placedStart, end: placedEnd });
    scheduledFocusCount += 1;
    placedTaskIntervals.push({ task, start: placedStart, end: placedEnd, dur });

    const overlapsFixed = blocks.some(
      (b) =>
        (b.kind === 'prayer' || b.kind === 'work') &&
        intervalsOverlap({ start: placedStart, end: placedEnd }, { start: b.startMinutes, end: b.endMinutes }) > 0
    );
    const overlapsSleep = placedStart < wakeMinutes || placedEnd > sleepMinutes;

    blocks.push({
      id: `plan-task-${task.id}`,
      kind: task.category === 'prayer' ? 'worship' : 'task',
      title: task.title,
      startTime: minutesToTime24(placedStart),
      endTime: minutesToTime24(placedEnd),
      startMinutes: placedStart,
      endMinutes: placedEnd,
      durationMinutes: dur,
      priority: task.priority,
      sourceTaskId: task.id,
      category: task.category,
      completed: false,
      status: resolveBlockStatus(
        placedStart,
        placedEnd,
        currentMinutes,
        false,
        overlapsFixed || overlapsSleep
      ),
      reasonAr: overlapsSleep
        ? 'تنبيه: وقت المهمة خارج ساعات اليقظة والنوم المعتادة.'
        : overlapsFixed
          ? 'تنبيه: تتعارض زمنياً مع صلاة أو فترة عمل، يُستحسن تحريكها.'
          : placementReason,
    });
  }

  // Place unscheduled tasks while counting ALL focus tasks (manual + unscheduled) against capacityLimit
  let needsRestAfterPrevious = false;
  for (const task of orderedUnscheduled) {
    const dur = estimateTaskDuration(task, input.memory);
    const proposalId = `prop-time-${task.id}`;
    const propDecision = input.proposalDecisions?.[proposalId];

    if (propDecision?.decision === 'rejected') {
      rejectedProposalIds.push(proposalId);
      deferredRecommendations.push({
        taskId: task.id,
        title: task.title,
        reasonAr: 'تم رفض اقتراح وقتها في خطة اليوم — يمكنك جدولتها يدوياً متى شئت.',
      });
      continue;
    }

    if (scheduledFocusCount >= capacityLimit) {
      deferredRecommendations.push({
        taskId: task.id,
        title: task.title,
        reasonAr: `تجاوزت الحد الواقعي (${capacityLimit} مهام عميقة اليوم في وضع ${CIRCUMSTANCE_LABELS_AR[circumstance]}). يُنصح بترحيلها للغد.`,
      });
      continue;
    }

    const searchFrom = needsRestAfterPrevious
      ? Math.min(sleepMinutes - dur, scheduleFloor + restGap)
      : scheduleFloor;

    const slotPreference = task.priority === 'high' ? preferredSlot : undefined;
    const editedMins = propDecision?.editedTime ? parseTime24ToMinutes(propDecision.editedTime) : null;
    const freeSlot =
      editedMins ??
      findNextFreeSlot(
        searchFrom,
        sleepMinutes,
        dur,
        occupiedForAutoPlacement,
        slotPreference
      );

    if (freeSlot === null) {
      deferredRecommendations.push({
        taskId: task.id,
        title: task.title,
        reasonAr: 'الجدول ممتلئ بالفعل بصلواتك والتزاماتك؛ ترحيلها يحفظ توازنك.',
      });
      continue;
    }

    const placedEnd = Math.min(23 * 60 + 55, freeSlot + dur);
    occupiedForAutoPlacement.push({ start: freeSlot, end: placedEnd });
    scheduledFocusCount += 1;
    placedTaskIntervals.push({ task, start: freeSlot, end: placedEnd, dur });

    const placedPeriod = getTimeSlotForMinutes(freeSlot);
    const placementReason =
      placedPeriod === preferredSlot && task.priority === 'high'
        ? 'مجدولة في فترة نشاطك المفضلة لأن أولويتها عالية.'
        : 'موزعة في مساحة فارغة بعيداً عن أوقات الصلاة والعمل.';

    pendingProposals.push({
      id: proposalId,
      action: 'set_task_time',
      title: task.title,
      category: task.category,
      priority: task.priority,
      suggestedTime: minutesToTime24(freeSlot),
      durationMinutes: dur,
      notes: task.notes,
      targetTaskId: task.id,
      reasonAr: `تحديد موعد مقترح (${formatTime24To12Ar(minutesToTime24(freeSlot))}) لهذه المهمة.`,
      decision: propDecision?.decision ?? 'pending',
    });

    blocks.push({
      id: `plan-task-${task.id}`,
      kind: task.category === 'prayer' ? 'worship' : 'task',
      title: task.title,
      startTime: minutesToTime24(freeSlot),
      endTime: minutesToTime24(placedEnd),
      startMinutes: freeSlot,
      endMinutes: placedEnd,
      durationMinutes: dur,
      priority: task.priority,
      sourceTaskId: task.id,
      category: task.category,
      completed: false,
      status: resolveBlockStatus(freeSlot, placedEnd, currentMinutes, false, false),
      reasonAr: placementReason,
    });
    needsRestAfterPrevious = true;
  }

  // Insert restorative rest buffers ONLY when completely clear of ALL blocks & occupied slots
  const chronologicalPlaced = [...placedTaskIntervals].sort((a, b) => a.start - b.start);
  let restInserted = 0;
  for (const item of chronologicalPlaced) {
    if (restInserted >= Math.max(1, capacityLimit)) break;
    const restStart = item.end;
    const restEnd = item.end + restGap;
    if (restEnd > sleepMinutes) continue;

    const restWindow = { start: restStart, end: restEnd };
    const collidesWithBlocks = blocks.some(
      (b) => intervalsOverlap(restWindow, { start: b.startMinutes, end: b.endMinutes }) > 0
    );
    const collidesWithOccupied = hasAnyIntervalCollision(restWindow, occupiedForAutoPlacement);

    if (!collidesWithBlocks && !collidesWithOccupied) {
      occupiedForAutoPlacement.push(restWindow);
      blocks.push({
        id: `plan-rest-${item.task.id}`,
        kind: 'rest',
        title: `استراحة وتجديد طاقة (${restGap} د)`,
        startTime: minutesToTime24(restStart),
        endTime: minutesToTime24(restEnd),
        startMinutes: restStart,
        endMinutes: restEnd,
        durationMinutes: restGap,
        priority: 'normal',
        completed: currentMinutes >= restEnd,
        status: resolveBlockStatus(restStart, restEnd, currentMinutes, currentMinutes >= restEnd, false),
        reasonAr: 'فترة راحة مقصودة لمنع الإرهاق والحفاظ على التركيز.',
      });
      restInserted += 1;
    }
  }

  // 4. Recurring commitments, Quran Hifz/Revision & Fasting proposals — reserve each slot immediately so ZERO collisions occur!
  const normalizedExistingTitles = new Set(todayTasks.map((t) => t.title.trim().toLowerCase()));

  for (const commitment of input.profile.recurringCommitments) {
    if (!commitment.enabled) continue;
    const proposalId = `prop-rec-${commitment.id}`;
    const propDecision = input.proposalDecisions?.[proposalId];
    if (propDecision?.decision === 'rejected') {
      rejectedProposalIds.push(proposalId);
      continue;
    }

    const norm = commitment.title.trim().toLowerCase();
    const alreadyInTasks = Array.from(normalizedExistingTitles).some(
      (existing) => existing.includes(norm) || norm.includes(existing)
    );
    if (alreadyInTasks) continue;

    const editedMins = propDecision?.editedTime ? parseTime24ToMinutes(propDecision.editedTime) : null;
    const prefMin = editedMins ?? parseTime24ToMinutes(commitment.preferredTime) ?? scheduleFloor;
    const slot =
      editedMins ??
      findNextFreeSlot(
        Math.max(scheduleFloor, prefMin),
        sleepMinutes,
        commitment.durationMinutes,
        occupiedForAutoPlacement
      ) ??
      findNextFreeSlot(scheduleFloor, sleepMinutes, commitment.durationMinutes, occupiedForAutoPlacement);

    if (slot !== null) {
      const endSlot = Math.min(23 * 60 + 55, slot + commitment.durationMinutes);
      occupiedForAutoPlacement.push({ start: slot, end: endSlot });
      pendingProposals.push({
        id: proposalId,
        action: 'create_task',
        title: commitment.title,
        category: commitment.category,
        priority: commitment.category === 'prayer' ? 'high' : 'medium',
        suggestedTime: minutesToTime24(slot),
        durationMinutes: commitment.durationMinutes,
        notes: 'التزام متكرر في روتينك — لن يُضاف لقائمة مهامك إلا بعد موافقتك.',
        reasonAr: 'التزام متكرر في ملفك الشخصي بانتظار اعتمادك ضمن اليوم.',
        decision: propDecision?.decision ?? 'pending',
      });
    }
  }

  // Protect Quran Memorization (الحفظ) & Revision (المراجعة) windows if enabled
  if (input.profile.worshipGoals.quranHifzEnabled) {
    const quranItems: Array<{
      id: string;
      title: string;
      prefTime: string;
      dur: number;
      notes: string;
    }> = [
      {
        id: 'prop-quran-hifz',
        title: 'حفظ القرآن الكريم (الورد الجديد)',
        prefTime: input.profile.worshipGoals.quranHifzTime,
        dur: input.profile.worshipGoals.quranHifzDurationMinutes,
        notes: 'مقطع حفظ جديد مع التكرار الهادئ.',
      },
      {
        id: 'prop-quran-review',
        title: 'مراجعة المحفوظ من القرآن الكريم',
        prefTime: input.profile.worshipGoals.quranReviewTime,
        dur: input.profile.worshipGoals.quranReviewDurationMinutes,
        notes: 'تثبيت الحفظ السابق بمراجعة مركزة.',
      },
    ];

    for (const qItem of quranItems) {
      const propDecision = input.proposalDecisions?.[qItem.id];
      if (propDecision?.decision === 'rejected') {
        rejectedProposalIds.push(qItem.id);
        continue;
      }
      const alreadyExists = Array.from(normalizedExistingTitles).some(
        (existing) =>
          (qItem.id === 'prop-quran-hifz' && existing.includes('حفظ')) ||
          (qItem.id === 'prop-quran-review' && existing.includes('مراجعة المحفوظ'))
      );
      if (alreadyExists) continue;

      const editedMins = propDecision?.editedTime ? parseTime24ToMinutes(propDecision.editedTime) : null;
      const prefMin = editedMins ?? parseTime24ToMinutes(qItem.prefTime) ?? scheduleFloor;
      const slot =
        editedMins ??
        findNextFreeSlot(
          Math.max(scheduleFloor, prefMin),
          sleepMinutes,
          qItem.dur,
          occupiedForAutoPlacement
        ) ??
        findNextFreeSlot(scheduleFloor, sleepMinutes, qItem.dur, occupiedForAutoPlacement);

      if (slot !== null) {
        const endSlot = Math.min(23 * 60 + 55, slot + qItem.dur);
        occupiedForAutoPlacement.push({ start: slot, end: endSlot });
        pendingProposals.push({
          id: qItem.id,
          action: 'create_task',
          title: qItem.title,
          category: 'prayer',
          priority: 'high',
          suggestedTime: minutesToTime24(slot),
          durationMinutes: qItem.dur,
          notes: qItem.notes,
          reasonAr: 'حماية وقت الحفظ والمراجعة ضمن برنامج القرآن اليومي.',
          decision: propDecision?.decision ?? 'pending',
        });
      }
    }
  }

  // Fasting / Sunnah worship proposal if applicable
  if (
    input.fastingInfo &&
    (input.fastingInfo.isMondayOrThursday || input.fastingInfo.isWhiteDay) &&
    !Array.from(normalizedExistingTitles).some((t) => t.includes('صيام') || t.includes('سحور'))
  ) {
    const fastPropId = `prop-fast-${input.dateKey}`;
    const propDecision = input.proposalDecisions?.[fastPropId];
    if (propDecision?.decision === 'rejected') {
      rejectedProposalIds.push(fastPropId);
    } else {
      const dhuhrMin =
        obligatoryPrayers.find((p) => p.id === 'dhuhr')?.minutesFromMidnight ?? 12 * 60;
      if (currentMinutes < dhuhrMin) {
        const editedMins = propDecision?.editedTime
          ? parseTime24ToMinutes(propDecision.editedTime)
          : null;
        const freeFastSlot =
          editedMins ??
          findNextFreeSlot(scheduleFloor, dhuhrMin, 15, occupiedForAutoPlacement) ??
          findNextFreeSlot(scheduleFloor, sleepMinutes, 15, occupiedForAutoPlacement);
        if (freeFastSlot !== null) {
          occupiedForAutoPlacement.push({ start: freeFastSlot, end: freeFastSlot + 15 });
          pendingProposals.push({
            id: fastPropId,
            action: 'create_task',
            title: 'تذكير صيام السنة والدعاء قبل الإفطار',
            category: 'prayer',
            priority: 'medium',
            suggestedTime: minutesToTime24(freeFastSlot),
            durationMinutes: 15,
            notes: input.fastingInfo.todayStatusLabel,
            reasonAr: input.fastingInfo.todayStatusLabel,
            decision: propDecision?.decision ?? 'pending',
          });
        }
      }
    }
  }

  blocks.sort((a, b) => a.startMinutes - b.startMinutes || (a.kind === 'prayer' ? -1 : 1));

  const capacityExceeded = scheduledFocusCount > capacityLimit;
  const capacityWarningAr = capacityExceeded
    ? `ملاحظة: حددت ${scheduledFocusCount} مهام عميقة اليوم بينما الحد المريح لك (${capacityLimit} مهام). احترمت الخطة أوقاتك اليدوية ولن تنقلها تلقائياً؛ يُفضّل ترحيل إحداها للغد.`
    : null;

  const summaryNoteAr = capacityExceeded
    ? `تم إدراج ${scheduledFocusCount} مهام (تجاوز الحد المريح ${capacityLimit}) مع ${obligatoryPrayers.length} صلوات.`
    : deferredRecommendations.length > 0
      ? `تم ترتيب ${scheduledFocusCount} مهام متوازنة مع ${obligatoryPrayers.length} صلوات وفترات راحة، مع اقتراح ترحيل ${deferredRecommendations.length} مهام لتفادي الضغط.`
      : `خطة متوازنة تضم ${scheduledFocusCount} مهام نشطة و${obligatoryPrayers.length} صلوات مع فواصل راحة (${restGap} دقيقة).`;

  return {
    dateKey: input.dateKey,
    generatedAtMs: input.nowMs ?? Date.now(),
    approved: false,
    circumstance,
    capacityLimit,
    scheduledFocusCount,
    capacityExceeded,
    capacityWarningAr,
    blocks,
    pendingProposals,
    rejectedProposalIds,
    deferredRecommendations,
    summaryNoteAr,
  };
}

export interface AnalyzeFollowUpInput {
  dateKey: string;
  currentTotalSeconds: number;
  nowMs: number;
  tasks: DailyTask[];
  prayers: PrayerTimeEntry[];
  completedPrayers: Record<PrayerId, boolean>;
  completedRawatib: Record<string, boolean>;
  plan: CompanionDailyPlan;
  profile: CompanionProfile;
  dismissedIds: string[];
}

export function analyzeFollowUpState(input: AnalyzeFollowUpInput): FollowUpAnalysis {
  const currentMinutes = Math.floor(input.currentTotalSeconds / 60);
  const { todayTasks, previousOverdueTasks, tomorrowTasks } = partitionTasksByDate(
    input.tasks,
    input.dateKey
  );

  // 1. Overdue tasks for today: incomplete with targetTime at least 15 minutes in the past
  const overdueToday = todayTasks.filter((t) => {
    if (t.completed || !t.targetTime) return false;
    const mins = parseTime24ToMinutes(t.targetTime);
    if (mins === null) return false;
    return currentMinutes >= mins + 15;
  });

  // Combined actionable overdue list: previous days' overdue first, then today's overdue
  const overdueTasks = [...previousOverdueTasks, ...overdueToday];

  // 2. Schedule conflicts between incomplete today's tasks, prayers, or active work windows
  const conflicts: ScheduleConflict[] = [];
  const taskBlocks = input.plan.blocks.filter(
    (b) => (b.kind === 'task' || b.kind === 'worship') && !b.completed
  );
  const anchorBlocks = input.plan.blocks.filter((b) => b.kind === 'prayer' || b.kind === 'work');

  for (let i = 0; i < taskBlocks.length; i++) {
    const a = taskBlocks[i];
    for (let j = i + 1; j < taskBlocks.length; j++) {
      const b = taskBlocks[j];
      const overlap = intervalsOverlap(
        { start: a.startMinutes, end: a.endMinutes },
        { start: b.startMinutes, end: b.endMinutes }
      );
      if (overlap > 0) {
        conflicts.push({
          id: `conflict-task-${a.id}-${b.id}`,
          primaryTitle: a.title,
          conflictingWithTitle: b.title,
          overlapMinutes: overlap,
          timeLabelAr: formatTime24To12Ar(a.startTime),
          suggestionAr: `نقل «${b.title}» إلى وقت فراغ لاحق لتجنب التداخل.`,
        });
      }
    }
    for (const anchor of anchorBlocks) {
      const overlap = intervalsOverlap(
        { start: a.startMinutes, end: a.endMinutes },
        { start: anchor.startMinutes, end: anchor.endMinutes }
      );
      if (overlap > 0) {
        conflicts.push({
          id: `conflict-anchor-${a.id}-${anchor.id}`,
          primaryTitle: a.title,
          conflictingWithTitle: anchor.title,
          overlapMinutes: overlap,
          timeLabelAr: formatTime24To12Ar(a.startTime),
          suggestionAr: `تعديل موعد «${a.title}» قبل أو بعد «${anchor.title}».`,
        });
      }
    }
  }

  // 3. Pending obligatory prayers that already entered at least 15 mins ago
  const obligatoryPrayers = input.prayers.filter((p) => p.isObligatoryPrayer !== false);
  const pendingPrayers = obligatoryPrayers.filter(
    (p) => !input.completedPrayers[p.id as PrayerId] && currentMinutes >= p.minutesFromMidnight + 15
  );

  // 4. Controllable, non-intrusive single active prompt
  const dismissedSet = new Set(input.dismissedIds);
  const { reminderPrefs } = input.profile;
  const isSnoozed =
    reminderPrefs.snoozedUntilMs !== null && input.nowMs < reminderPrefs.snoozedUntilMs;
  const inQuietHours = isQuietHours(
    currentMinutes,
    reminderPrefs.quietStart,
    reminderPrefs.quietEnd
  );

  let activePrompt: FollowUpPrompt | null = null;
  if (reminderPrefs.enabled && !isSnoozed && !inQuietHours) {
    if (overdueTasks.length > 0) {
      const task = overdueTasks[0];
      const isFromYesterday = (task.dueDate ?? input.dateKey) < input.dateKey;
      const promptId = `prompt-overdue-${input.dateKey}-${task.id}`;
      if (!dismissedSet.has(promptId)) {
        activePrompt = {
          id: promptId,
          kind: 'overdue_task',
          titleAr: isFromYesterday
            ? `مهمة مؤجلة من يوم سابق: ${task.title}`
            : `متابعة مهمة متأخرة: ${task.title}`,
          messageAr: isFromYesterday
            ? `متبقية من تاريخ ${task.dueDate}. هل تود تنفيذها الآن أم نقلها لليوم أو للغد؟`
            : `مر موعدها (${formatTime24To12Ar(task.targetTime)}). هل أنجزتها أم تفضّل إعادة جدولتها أو نقلها للغد؟`,
          actionLabelAr: 'تم إنجازها',
          targetTaskId: task.id,
        };
      }
    }

    if (!activePrompt && conflicts.length > 0) {
      const conflict = conflicts[0];
      const promptId = `prompt-conflict-${input.dateKey}-${conflict.id}`;
      if (!dismissedSet.has(promptId)) {
        activePrompt = {
          id: promptId,
          kind: 'conflict',
          titleAr: `تداخل وقت بين «${conflict.primaryTitle}» و«${conflict.conflictingWithTitle}»`,
          messageAr: conflict.suggestionAr,
          actionLabelAr: 'إعادة ترتيب الجدول',
        };
      }
    }

    if (!activePrompt && pendingPrayers.length > 0) {
      const prayer = pendingPrayers[pendingPrayers.length - 1];
      const promptId = `prompt-prayer-${input.dateKey}-${prayer.id}`;
      if (!dismissedSet.has(promptId)) {
        activePrompt = {
          id: promptId,
          kind: 'pending_prayer',
          titleAr: `دخل وقت صلاة ${prayer.nameAr}، هل أديت الصلاة؟`,
          messageAr: `دخل وقتها في ${prayer.time12Ar} — يمكنك تأكيدها الآن أو اختيار التذكير بعد قليل.`,
          actionLabelAr: 'نعم، أديت الصلاة',
          targetPrayerId: prayer.id as PrayerId,
        };
      }
    }
  }

  // 5. Honest Daily Summary Report based ONLY on today's tasks & confirmed prayers
  const completedTasks = todayTasks.filter((t) => t.completed).length;
  const totalTasks = todayTasks.length;
  const completedPrayersCount = Object.values(input.completedPrayers).filter(Boolean).length;
  const completedRawatibCount = Object.values(input.completedRawatib).filter(Boolean).length;
  const denominator = totalTasks + 5;
  const completionRate =
    denominator > 0 ? Math.round(((completedTasks + completedPrayersCount) / denominator) * 100) : 0;

  const plannedFocusMinutes = input.plan.blocks
    .filter((b) => b.kind === 'task' || b.kind === 'worship')
    .reduce((sum, b) => sum + b.durationMinutes, 0);

  let balanceNoteAr = 'توازن جيد بين عباداتك ومهامك اليومية.';
  if (input.plan.capacityExceeded) {
    balanceNoteAr = input.plan.capacityWarningAr ?? balanceNoteAr;
  } else if (overdueTasks.length >= 2) {
    balanceNoteAr = `لديك ${overdueTasks.length} مهام متأخرة؛ يمكنك إعادة جدولتها أو ترحيل بعضها للغد براحة.`;
  } else if (conflicts.length > 0) {
    balanceNoteAr = `يوجد ${conflicts.length} تعارض زمني بسيط يمكن حله بتعديل وقت المهمة.`;
  } else if (completedPrayersCount >= 3 && totalTasks > 0 && completedTasks >= Math.ceil(totalTasks / 2)) {
    balanceNoteAr = 'أداء متوازن ومبارك؛ استمر مع الحفاظ على فواصل الراحة.';
  }

  return {
    overdueTasks,
    previousOverdueTasks,
    tomorrowTasks,
    conflicts,
    pendingPrayers,
    activePrompt,
    summary: {
      completionRate,
      completedTasks,
      totalTasks,
      overdueCount: overdueTasks.length,
      previousDaysOverdueCount: previousOverdueTasks.length,
      tomorrowDeferredCount: tomorrowTasks.length,
      conflictCount: conflicts.length,
      completedPrayersCount,
      completedRawatibCount,
      plannedFocusMinutes,
      balanceNoteAr,
    },
  };
}

export function movePlanBlockToTime(
  plan: CompanionDailyPlan,
  blockId: string,
  newStartTime: string
): CompanionDailyPlan {
  const newStartMin = parseTime24ToMinutes(newStartTime);
  if (newStartMin === null) return plan;

  const nextBlocks = plan.blocks
    .map((block) => {
      if (block.id !== blockId) return block;
      const newEndMin = Math.min(23 * 60 + 55, newStartMin + block.durationMinutes);
      return {
        ...block,
        startTime: minutesToTime24(newStartMin),
        endTime: minutesToTime24(newEndMin),
        startMinutes: newStartMin,
        endMinutes: newEndMin,
        reasonAr: 'تم تعديل موعدها يدوياً بواسطة المستخدم.',
      };
    })
    .sort((a, b) => a.startMinutes - b.startMinutes);

  return {
    ...plan,
    blocks: nextBlocks,
  };
}

/**
 * Applies user-approved plan changes to actual DAYFLOW tasks.
 * Honors per-proposal accept/reject decisions — rejected proposals are NEVER applied.
 */
export function applyApprovedPlanToTasks(
  existingTasks: DailyTask[],
  plan: CompanionDailyPlan,
  options: { applyProposedNewTasks: boolean; applyTimeSuggestions: boolean; todayDateKey?: string }
): DailyTask[] {
  let nextTasks = [...existingTasks];
  const dateKey = options.todayDateKey ?? plan.dateKey;

  if (options.applyTimeSuggestions) {
    const allowedTimeMap = new Map<string, string>();
    for (const prop of plan.pendingProposals) {
      if (prop.action === 'set_task_time' && prop.targetTaskId && prop.decision !== 'rejected') {
        allowedTimeMap.set(prop.targetTaskId, prop.suggestedTime);
      }
    }
    nextTasks = nextTasks.map((task) => {
      const suggested = allowedTimeMap.get(task.id);
      if (suggested && suggested !== task.targetTime) {
        return { ...task, targetTime: suggested, updatedAt: Date.now() };
      }
      return task;
    });
  }

  if (options.applyProposedNewTasks) {
    const existingNorms = new Set(
      partitionTasksByDate(nextTasks, dateKey).todayTasks.map((t) => t.title.trim().toLowerCase())
    );
    const newTasks: DailyTask[] = [];
    for (const prop of plan.pendingProposals) {
      if (prop.action !== 'create_task' || prop.decision === 'rejected') continue;
      const norm = prop.title.trim().toLowerCase();
      if (existingNorms.has(norm)) continue;
      existingNorms.add(norm);
      newTasks.push({
        id: `task-comp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: prop.title,
        category: prop.category,
        targetTime: prop.suggestedTime,
        priority: prop.priority,
        notes: prop.notes,
        completed: false,
        createdAt: Date.now() + newTasks.length,
        dueDate: dateKey,
        updatedAt: Date.now(),
        durationMinutes: prop.durationMinutes,
      });
    }
    if (newTasks.length > 0) {
      nextTasks = [...newTasks, ...nextTasks];
    }
  }

  return nextTasks;
}

/**
 * Generates contextual, non-blaming Companion reaction when user acts on tasks, prayers, or deferrals.
 */
export function generateCompanionReaction(params: {
  event: 'task_completed' | 'prayer_confirmed' | 'deferred_tomorrow' | 'quran_done' | 'habit_done';
  itemTitle: string;
  tone: CompanionTone;
  remainingTodayTasks: DailyTask[];
  completedPrayersCount: number;
  nextPrayer?: NextPrayerInfo;
}): CompanionReaction {
  const { event, itemTitle, tone, remainingTodayTasks, completedPrayersCount, nextPrayer } = params;
  const remainingCount = remainingTodayTasks.length;
  const topRemaining = remainingTodayTasks[0];
  const prayerHint = nextPrayer
    ? `الصلاة القادمة: ${nextPrayer.prayer.nameAr} (${nextPrayer.prayer.time12Ar}).`
    : '';

  if (event === 'task_completed') {
    const remainingText =
      remainingCount === 0
        ? 'أنهيت جميع مهامك المدرجة لليوم؛ خذ وقتاً للراحة أو العبادة الهادئة.'
        : `تبقّى لك ${remainingCount} مهام اليوم، وأقربها أولوية: «${topRemaining.title}». ${prayerHint}`;

    if (tone === 'serious' || tone === 'firm') {
      return {
        id: `react-${Date.now()}`,
        tone,
        headlineAr: `تم توثيق إنجاز «${itemTitle}»`,
        detailAr: remainingText,
        createdAtMs: Date.now(),
      };
    }
    if (tone === 'witty') {
      return {
        id: `react-${Date.now()}`,
        tone,
        headlineAr: `نقطة جميلة في رصيدك: أتممت «${itemTitle}»`,
        detailAr: remainingText,
        createdAtMs: Date.now(),
      };
    }
    return {
      id: `react-${Date.now()}`,
      tone,
      headlineAr: `مبارك إنجازك: «${itemTitle}»`,
      detailAr: remainingText,
      createdAtMs: Date.now(),
    };
  }

  if (event === 'prayer_confirmed') {
    const restMsg =
      completedPrayersCount >= 5
        ? 'تقبّل الله صلواتك الخمس اليوم وثبّت قلبك على الطاعة.'
        : `تأكّد إتمام ${completedPrayersCount} من 5 صلوات اليوم. ${
            topRemaining ? `المهمة التالية المقترحة: «${topRemaining.title}».` : ''
          }`;
    return {
      id: `react-${Date.now()}`,
      tone,
      headlineAr: `تقبّل الله منك ${itemTitle}`,
      detailAr: restMsg,
      createdAtMs: Date.now(),
    };
  }

  if (event === 'deferred_tomorrow') {
    return {
      id: `react-${Date.now()}`,
      tone,
      headlineAr: `تم نقل «${itemTitle}» إلى قائمة الغد`,
      detailAr: `خُفّف جدول اليوم تلقائياً — تبقّى لديك ${remainingCount} مهام مركزة لليوم دون ضغط.`,
      createdAtMs: Date.now(),
    };
  }

  if (event === 'quran_done') {
    return {
      id: `react-${Date.now()}`,
      tone,
      headlineAr: `بارك الله لك في وردك: «${itemTitle}»`,
      detailAr:
        remainingCount > 0
          ? `أولويتك العملية القادمة: «${topRemaining.title}».`
          : 'أنجزت أهدافك لليوم بتوازن طيّب.',
      createdAtMs: Date.now(),
    };
  }

  return {
    id: `react-${Date.now()}`,
    tone,
    headlineAr: `أحسنت المواظبة على «${itemTitle}»`,
    detailAr: prayerHint || 'استمر بخطوات ثابتة ومتزنة.',
    createdAtMs: Date.now(),
  };
}

export function recordPlanAcceptance(
  memory: CompanionLearnedMemory,
  circumstance: PlanCircumstance
): CompanionLearnedMemory {
  return {
    ...memory,
    acceptedPlansCount: memory.acceptedPlansCount + 1,
    lastCircumstance: circumstance,
  };
}

export function recordBlockTimeAdjustment(
  memory: CompanionLearnedMemory,
  newStartTime: string
): CompanionLearnedMemory {
  const mins = parseTime24ToMinutes(newStartTime);
  if (mins === null) return memory;
  const slot = getTimeSlotForMinutes(mins);
  return {
    ...memory,
    editedSlotsCount: memory.editedSlotsCount + 1,
    slotScores: {
      ...memory.slotScores,
      [slot]: Math.min(50, memory.slotScores[slot] + 1),
    },
  };
}

export function recordTaskDeferral(memory: CompanionLearnedMemory): CompanionLearnedMemory {
  return {
    ...memory,
    deferCount: memory.deferCount + 1,
  };
}

export function loadStoredDailyPlan(
  dateKey: string,
  storage?: Storage
): CompanionDailyPlan | null {
  let store: Storage | null = storage ?? null;
  if (!store) {
    try {
      store = typeof localStorage !== 'undefined' ? localStorage : null;
    } catch {
      return null;
    }
  }
  if (!store) return null;
  try {
    const raw = store.getItem(COMPANION_STORAGE_KEYS.planPrefix + dateKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CompanionDailyPlan;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      parsed.dateKey !== dateKey ||
      !Array.isArray(parsed.blocks)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveStoredDailyPlan(plan: CompanionDailyPlan, storage?: Storage): void {
  let store: Storage | null = storage ?? null;
  if (!store) {
    try {
      store = typeof localStorage !== 'undefined' ? localStorage : null;
    } catch {
      return;
    }
  }
  if (!store) return;
  try {
    store.setItem(COMPANION_STORAGE_KEYS.planPrefix + plan.dateKey, JSON.stringify(plan));
  } catch {
    // Ignore storage errors
  }
}
