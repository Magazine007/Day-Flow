import {
  CompanionLearnedMemory,
  CompanionProfile,
  EnergyPeakPeriod,
  PlanCircumstance,
  ProposalDecisionRecord,
  ReminderPreferences,
  WorshipGoalPrefs,
  sanitizeCompanionMemory,
  sanitizeCompanionProfile,
} from './companionProfile';
import { CompanionDailyPlan } from './companionPlanner';
import {
  DailyWorshipProgress,
  sanitizeDailyWorshipProgress,
} from './dailyWorshipProgress';
import {
  DailyTask,
  createEmptyCompletedPrayers,
  migrateStoredTasks,
} from './dayFlowLogic';
import {
  PrayerNotificationSettings,
  createDefaultPrayerNotificationSettings,
  sanitizePrayerNotificationSettings,
} from './prayerNotifications';
import { CITIES_BY_ID, PrayerId } from './prayerTimes';
import {
  EGYPTIAN_RECITERS,
  clampSurahNumber,
  isValidEgyptianReciterId,
} from './egyptianRecitersDb';
import { DEFAULT_RECITER_ID, QURAN_RECITERS } from './quranVersesDb';
import {
  BUILTIN_NAWAFIL_DEFAULTS,
  CustomNafilDefinition,
  DailyLogEntry,
  DayFlowStoreV2,
  ExecutionEvent,
  FastingRecord,
  GoalPlan,
  NafilDayRecord,
  OriginalPlanSnapshot,
  PreferencesStateV2,
  QiyamSessionRecord,
  QuranAudioStateV2,
  QuranLearningSession,
  QuranMemorizationPlan,
  QuranRevisionPlan,
  RecoveryPlan,
  TasbihSessionRecord,
  TaskOrigin,
  UnifiedTask,
  WorshipCenterStoreState,
  createDefaultDailyLogEntry,
  createDefaultWorshipCenterState,
  createEmptyStoreV2,
} from './dayFlowStoreTypes';
import {
  mergeMemorizedRanges,
  validateAyahRange,
} from './worshipCenterLogic';
import {
  createApprovedOriginalSnapshot,
  deepClonePlain,
  deepFreeze,
  validateAndHydrateOriginalSnapshot,
  verifyStoreSnapshotsIntegrity,
} from './snapshotIntegrity';

export class OriginalSnapshotImmutableError extends Error {
  readonly code = 'ORIGINAL_SNAPSHOT_IMMUTABLE';
  constructor(goalId: string) {
    super(`Approved original plan snapshot for goal "${goalId}" is immutable and cannot be modified.`);
    this.name = 'OriginalSnapshotImmutableError';
  }
}

export class StoreValidationError extends Error {
  readonly code = 'STORE_VALIDATION_FAILED';
  constructor(message: string) {
    super(message);
    this.name = 'StoreValidationError';
  }
}

export class ConflictingStateTransitionError extends Error {
  readonly code = 'CONFLICTING_STATE_TRANSITION';
  constructor(message: string) {
    super(message);
    this.name = 'ConflictingStateTransitionError';
  }
}

export type CompanionProfilePatch = Partial<
  Omit<CompanionProfile, 'worshipGoals' | 'reminderPrefs'>
> & {
  worshipGoals?: Partial<WorshipGoalPrefs>;
  reminderPrefs?: Partial<ReminderPreferences>;
};

export interface CompanionMemoryPatch {
  slotScoreDeltas?: Partial<Record<EnergyPeakPeriod, number>>;
  deferCountDelta?: number;
  acceptedPlansCountDelta?: number;
  editedSlotsCountDelta?: number;
  lastCircumstance?: PlanCircumstance;
  taskDurationOverridesPatch?: Record<string, number>;
}

export type PreferencesPatchV2 = Partial<Omit<PreferencesStateV2, 'notifications'>> & {
  notifications?: Partial<Omit<PrayerNotificationSettings, 'perPrayerEnabled'>> & {
    perPrayerEnabled?: Partial<Record<PrayerId, boolean>>;
  };
};

export interface DailyPlanTaskPatch {
  id: string;
  dueDate?: string;
  targetTime?: string;
}

export type StoreMutation =
  | { type: 'ADD_TASK'; task: UnifiedTask; dateKey: string; nowMs: number }
  | {
      type: 'TOGGLE_TASK_COMPLETED';
      taskId: string;
      dateKey: string;
      completed?: boolean;
      nowMs: number;
    }
  | { type: 'TOGGLE_TASK_IN_PROGRESS'; taskId: string; inProgress?: boolean; nowMs: number }
  | {
      type: 'DEFER_TASK_TO_DATE';
      taskId: string;
      nextDateKey: string;
      originalDueDateKey: string;
      nextTargetTime?: string;
      nowMs: number;
    }
  | {
      type: 'RESCHEDULE_TASK_TODAY';
      taskId: string;
      newTargetTime: string;
      dateKey: string;
      nowMs: number;
    }
  | { type: 'DELETE_TASK'; taskId: string; dateKey: string; nowMs: number }
  | {
      type: 'SET_PRAYER_COMPLETED';
      dateKey: string;
      prayerId: PrayerId;
      completed: boolean;
      nowMs: number;
    }
  | { type: 'INCREMENT_TASBIH'; dateKey: string; dhikrId: string; delta: number; nowMs: number }
  | { type: 'DECREMENT_TASBIH'; dateKey: string; dhikrId: string; delta?: number; nowMs: number }
  | {
      type: 'RESET_TASBIH';
      dateKey: string;
      dhikrId: string;
      scope?: 'session' | 'day' | 'all';
      nowMs: number;
    }
  | { type: 'SET_TASBIH_TARGET'; dhikrId: string; target: number; nowMs: number }
  | {
      type: 'LOG_TASBIH_SESSION';
      session: TasbihSessionRecord;
      resetActiveSession?: boolean;
      nowMs: number;
    }
  | {
      type: 'SET_RAWATIB';
      dateKey: string;
      rawatibId: string;
      completed: boolean;
      nowMs: number;
    }
  | { type: 'UPSERT_CUSTOM_NAFIL'; nafil: CustomNafilDefinition; nowMs: number }
  | { type: 'SET_CUSTOM_NAFIL_ARCHIVED'; nafilId: string; archived: boolean; nowMs: number }
  | {
      type: 'SET_NAFIL_DAY_RECORD';
      dateKey: string;
      nafilId: string;
      completed: boolean;
      count?: number;
      note?: string;
      nowMs: number;
    }
  | {
      type: 'SET_FASTING_RECORD';
      dateKey: string;
      record: Omit<FastingRecord, 'dateKey' | 'updatedAt'>;
      nowMs: number;
    }
  | { type: 'DELETE_FASTING_RECORD'; dateKey: string; nowMs: number }
  | {
      type: 'UPDATE_WORSHIP_PROGRESS';
      dateKey: string;
      patch: Partial<DailyWorshipProgress>;
      nowMs: number;
    }
  | {
      type: 'SET_AZKAR_COUNT';
      dateKey: string;
      zikrId: string;
      delta?: number;
      count?: number;
      nowMs: number;
    }
  | {
      type: 'TOGGLE_AZKAR_FAVORITE';
      dateKey?: string;
      zikrId: string;
      favorite?: boolean;
      nowMs: number;
    }
  | { type: 'UPSERT_QIYAM_SESSION'; session: QiyamSessionRecord; nowMs: number }
  | { type: 'DELETE_QIYAM_SESSION'; sessionId: string; nowMs: number }
  | { type: 'UPSERT_QURAN_MEMORIZATION_PLAN'; plan: QuranMemorizationPlan; nowMs: number }
  | { type: 'DELETE_QURAN_MEMORIZATION_PLAN'; planId: string; nowMs: number }
  | {
      type: 'MARK_QURAN_MEMORIZED_RANGE';
      planId: string;
      startAyah: number;
      endAyah: number;
      nowMs: number;
    }
  | { type: 'UPSERT_QURAN_REVISION_PLAN'; plan: QuranRevisionPlan; nowMs: number }
  | { type: 'DELETE_QURAN_REVISION_PLAN'; planId: string; nowMs: number }
  | { type: 'UPSERT_QURAN_LEARNING_SESSION'; session: QuranLearningSession; nowMs: number }
  | { type: 'DELETE_QURAN_LEARNING_SESSION'; sessionId: string; nowMs: number }
  | { type: 'TOGGLE_MEMORIZED_ASMA'; asmaId: number; memorized?: boolean; nowMs: number }
  | { type: 'TOGGLE_FAVORITE_ASMA'; asmaId: number; favorite?: boolean; nowMs: number }
  | { type: 'SET_DAILY_PLAN'; dateKey: string; plan: CompanionDailyPlan; nowMs: number }
  | { type: 'DISMISS_CHECKIN'; dateKey: string; checkInId: string; nowMs: number }
  | {
      type: 'SET_PROPOSAL_DECISION';
      dateKey: string;
      proposalId: string;
      decision: ProposalDecisionRecord;
      nowMs: number;
    }
  | { type: 'MERGE_ALERTED_KEYS'; dateKey: string; keys: string[]; nowMs: number }
  | {
      type: 'UPDATE_PROFILE';
      patch?: CompanionProfilePatch;
      profile?: CompanionProfile;
      nowMs: number;
    }
  | {
      type: 'UPDATE_MEMORY';
      patch?: CompanionMemoryPatch;
      memory?: CompanionLearnedMemory;
      nowMs: number;
    }
  | { type: 'UPDATE_PREFERENCES'; patch: PreferencesPatchV2; nowMs: number }
  | { type: 'UPDATE_QURAN_AUDIO'; patch: Partial<QuranAudioStateV2>; nowMs: number }
  | {
      type: 'APPROVE_GOAL_PLAN';
      goal: GoalPlan;
      tasks: UnifiedTask[];
      dateKey: string;
      nowMs: number;
    }
  | { type: 'ATTEMPT_MUTATE_ORIGINAL_SNAPSHOT'; goalId: string; nowMs: number }
  | { type: 'PROPOSE_RECOVERY_PLAN'; recoveryPlan: RecoveryPlan; dateKey: string; nowMs: number }
  | { type: 'APPROVE_RECOVERY_PLAN'; recoveryPlanId: string; dateKey: string; nowMs: number }
  | { type: 'APPLY_RECOVERY_PLAN'; recoveryPlanId: string; dateKey: string; nowMs: number }
  | { type: 'REJECT_RECOVERY_PLAN'; recoveryPlanId: string; dateKey: string; nowMs: number }
  | {
      type: 'APPLY_APPROVED_DAILY_PLAN';
      dateKey: string;
      plan: CompanionDailyPlan;
      taskPatches?: DailyPlanTaskPatch[];
      newTasks?: UnifiedTask[];
      updatedTasks?: DailyTask[];
      memoryPatch?: CompanionMemoryPatch;
      memory?: CompanionLearnedMemory;
      nowMs: number;
    };

function ensureDailyLog(store: DayFlowStoreV2, dateKey: string): DailyLogEntry {
  return store.dailyLogs[dateKey] ?? createDefaultDailyLogEntry(dateKey);
}

function ensureWorshipCenter(store: DayFlowStoreV2): WorshipCenterStoreState {
  if (store.worshipCenter) {
    return store.worshipCenter;
  }
  return createDefaultWorshipCenterState();
}

function appendExecutionEvent(
  history: ExecutionEvent[],
  params: Omit<ExecutionEvent, 'id' | 'seq'>
): ExecutionEvent[] {
  const lastSeq = history.length > 0 ? history[history.length - 1].seq : 0;
  const seq = lastSeq + 1;
  const event: ExecutionEvent = deepFreeze({
    ...params,
    seq,
    id: `evt-${seq}-${params.timestamp}-${params.entityId}`,
  });
  return [...history, event];
}

export function getActiveTasksFromStore(store: DayFlowStoreV2): UnifiedTask[] {
  const ordered: UnifiedTask[] = [];
  const seen = new Set<string>();
  for (const id of store.taskOrder) {
    const task = store.tasksById[id];
    if (task && !task.deleted) {
      ordered.push(task);
      seen.add(id);
    }
  }
  for (const [id, task] of Object.entries(store.tasksById)) {
    if (!seen.has(id) && task && !task.deleted) {
      ordered.push(task);
    }
  }
  return ordered;
}

function applyMemoryPatch(
  base: CompanionLearnedMemory,
  patch: CompanionMemoryPatch
): CompanionLearnedMemory {
  const merged: CompanionLearnedMemory = {
    slotScores: {
      morning: base.slotScores.morning + (patch.slotScoreDeltas?.morning ?? 0),
      afternoon: base.slotScores.afternoon + (patch.slotScoreDeltas?.afternoon ?? 0),
      evening: base.slotScores.evening + (patch.slotScoreDeltas?.evening ?? 0),
    },
    deferCount: base.deferCount + (patch.deferCountDelta ?? 0),
    acceptedPlansCount: base.acceptedPlansCount + (patch.acceptedPlansCountDelta ?? 0),
    editedSlotsCount: base.editedSlotsCount + (patch.editedSlotsCountDelta ?? 0),
    lastCircumstance: patch.lastCircumstance ?? base.lastCircumstance,
    taskDurationOverrides: patch.taskDurationOverridesPatch
      ? { ...base.taskDurationOverrides, ...patch.taskDurationOverridesPatch }
      : base.taskDurationOverrides,
  };
  return sanitizeCompanionMemory(merged);
}

export function applyStoreMutation(
  baseStore: DayFlowStoreV2,
  mutation: StoreMutation,
  options?: { writerTabId?: string }
): DayFlowStoreV2 {
  const next: DayFlowStoreV2 = {
    ...baseStore,
    updatedAt: mutation.nowMs,
    lastWriterTabId: options?.writerTabId ?? baseStore.lastWriterTabId,
  };

  switch (mutation.type) {
    case 'ATTEMPT_MUTATE_ORIGINAL_SNAPSHOT': {
      throw new OriginalSnapshotImmutableError(mutation.goalId);
    }

    case 'APPROVE_GOAL_PLAN': {
      if (baseStore.originalPlanSnapshots[mutation.goal.id]) {
        throw new OriginalSnapshotImmutableError(mutation.goal.id);
      }
      const approvedGoal: GoalPlan = {
        ...deepClonePlain(mutation.goal),
        status: 'active',
        approvedAt: mutation.nowMs,
      };
      const originalTasks = mutation.tasks.map((t) => ({
        ...deepClonePlain(t),
        origin: 'original_plan' as TaskOrigin,
        goalId: approvedGoal.id,
      }));
      const snapshot = createApprovedOriginalSnapshot(approvedGoal, originalTasks, mutation.nowMs);

      const nextTasksById = { ...baseStore.tasksById };
      const nextTaskOrder = [...baseStore.taskOrder];
      for (const task of originalTasks) {
        nextTasksById[task.id] = task;
        if (!nextTaskOrder.includes(task.id)) {
          nextTaskOrder.push(task.id);
        }
      }

      return {
        ...next,
        goals: { ...baseStore.goals, [approvedGoal.id]: approvedGoal },
        originalPlanSnapshots: {
          ...baseStore.originalPlanSnapshots,
          [approvedGoal.id]: snapshot,
        },
        tasksById: nextTasksById,
        taskOrder: nextTaskOrder,
        executionHistory: appendExecutionEvent(baseStore.executionHistory, {
          timestamp: mutation.nowMs,
          dateKey: mutation.dateKey,
          entityType: 'goal',
          entityId: approvedGoal.id,
          eventType: 'goal_approved',
          note: approvedGoal.title,
        }),
      };
    }

    case 'ADD_TASK': {
      const task: UnifiedTask = {
        ...deepClonePlain(mutation.task),
        deleted: false,
      };
      const nextOrder = baseStore.taskOrder.includes(task.id)
        ? baseStore.taskOrder
        : [...baseStore.taskOrder, task.id];
      return {
        ...next,
        tasksById: { ...baseStore.tasksById, [task.id]: task },
        taskOrder: nextOrder,
        executionHistory: appendExecutionEvent(baseStore.executionHistory, {
          timestamp: mutation.nowMs,
          dateKey: mutation.dateKey,
          entityType: 'task',
          entityId: task.id,
          eventType: 'task_created',
          note: task.title,
        }),
      };
    }

    case 'TOGGLE_TASK_COMPLETED': {
      const existing = baseStore.tasksById[mutation.taskId];
      if (!existing || existing.deleted) {
        throw new ConflictingStateTransitionError(
          `Cannot update completion for missing or deleted task "${mutation.taskId}".`
        );
      }
      const completed =
        typeof mutation.completed === 'boolean' ? mutation.completed : !existing.completed;
      if (existing.completed === completed) {
        return {
          ...next,
          tasksById: {
            ...baseStore.tasksById,
            [existing.id]: {
              ...existing,
              inProgress: completed ? false : existing.inProgress,
            },
          },
        };
      }
      const updated: UnifiedTask = {
        ...existing,
        completed,
        inProgress: completed ? false : existing.inProgress,
        updatedAt: mutation.nowMs,
      };
      return {
        ...next,
        tasksById: { ...baseStore.tasksById, [existing.id]: updated },
        executionHistory: appendExecutionEvent(baseStore.executionHistory, {
          timestamp: mutation.nowMs,
          dateKey: mutation.dateKey,
          entityType: 'task',
          entityId: existing.id,
          eventType: completed ? 'task_completed' : 'task_uncompleted',
          note: existing.title,
        }),
      };
    }

    case 'TOGGLE_TASK_IN_PROGRESS': {
      const existing = baseStore.tasksById[mutation.taskId];
      if (!existing || existing.deleted) {
        throw new ConflictingStateTransitionError(
          `Cannot toggle active state for missing or deleted task "${mutation.taskId}".`
        );
      }
      if (existing.completed) {
        throw new ConflictingStateTransitionError(
          `Cannot change in-progress state on already completed task "${mutation.taskId}".`
        );
      }
      const targetInProgress =
        typeof mutation.inProgress === 'boolean' ? mutation.inProgress : !existing.inProgress;
      if (existing.inProgress === targetInProgress) {
        return next;
      }
      const updated: UnifiedTask = {
        ...existing,
        inProgress: targetInProgress,
        updatedAt: mutation.nowMs,
      };
      return {
        ...next,
        tasksById: { ...baseStore.tasksById, [existing.id]: updated },
      };
    }

    case 'DEFER_TASK_TO_DATE': {
      const existing = baseStore.tasksById[mutation.taskId];
      if (!existing || existing.deleted) {
        throw new ConflictingStateTransitionError(
          `Cannot defer missing or deleted task "${mutation.taskId}".`
        );
      }
      if (existing.completed) {
        throw new ConflictingStateTransitionError(
          `Cannot defer already completed task "${mutation.taskId}".`
        );
      }
      const updated: UnifiedTask = {
        ...existing,
        dueDate: mutation.nextDateKey,
        targetTime: mutation.nextTargetTime ?? existing.targetTime,
        deferredFromDate: existing.dueDate ?? mutation.originalDueDateKey,
        originalDueDate: existing.originalDueDate ?? existing.dueDate ?? mutation.originalDueDateKey,
        inProgress: false,
        postponeCount: (existing.postponeCount ?? 0) + 1,
        updatedAt: mutation.nowMs,
      };
      return {
        ...next,
        tasksById: { ...baseStore.tasksById, [existing.id]: updated },
        executionHistory: appendExecutionEvent(baseStore.executionHistory, {
          timestamp: mutation.nowMs,
          dateKey: mutation.originalDueDateKey,
          entityType: 'task',
          entityId: existing.id,
          eventType: 'task_postponed',
          note: `${existing.title} -> ${mutation.nextDateKey}`,
        }),
      };
    }

    case 'RESCHEDULE_TASK_TODAY': {
      const existing = baseStore.tasksById[mutation.taskId];
      if (!existing || existing.deleted) {
        throw new ConflictingStateTransitionError(
          `Cannot reschedule missing or deleted task "${mutation.taskId}".`
        );
      }
      if (existing.completed) {
        throw new ConflictingStateTransitionError(
          `Cannot reschedule already completed task "${mutation.taskId}".`
        );
      }
      const updated: UnifiedTask = {
        ...existing,
        targetTime: mutation.newTargetTime,
        dueDate: mutation.dateKey,
        postponeCount: (existing.postponeCount ?? 0) + 1,
        updatedAt: mutation.nowMs,
      };
      return {
        ...next,
        tasksById: { ...baseStore.tasksById, [existing.id]: updated },
        executionHistory: appendExecutionEvent(baseStore.executionHistory, {
          timestamp: mutation.nowMs,
          dateKey: mutation.dateKey,
          entityType: 'task',
          entityId: existing.id,
          eventType: 'task_postponed',
          note: `${existing.title} -> ${mutation.newTargetTime}`,
        }),
      };
    }

    case 'DELETE_TASK': {
      const existing = baseStore.tasksById[mutation.taskId];
      if (!existing || existing.deleted) {
        throw new ConflictingStateTransitionError(
          `Task "${mutation.taskId}" is missing or already deleted.`
        );
      }
      const updated: UnifiedTask = {
        ...existing,
        deleted: true,
        updatedAt: mutation.nowMs,
      };
      return {
        ...next,
        tasksById: { ...baseStore.tasksById, [existing.id]: updated },
        executionHistory: appendExecutionEvent(baseStore.executionHistory, {
          timestamp: mutation.nowMs,
          dateKey: mutation.dateKey,
          entityType: 'task',
          entityId: existing.id,
          eventType: 'task_deleted',
          note: existing.title,
        }),
      };
    }

    case 'SET_PRAYER_COMPLETED': {
      const day = ensureDailyLog(baseStore, mutation.dateKey);
      const updatedDay: DailyLogEntry = {
        ...day,
        prayersCompleted: {
          ...day.prayersCompleted,
          [mutation.prayerId]: mutation.completed,
        },
      };
      return {
        ...next,
        dailyLogs: { ...baseStore.dailyLogs, [mutation.dateKey]: updatedDay },
        executionHistory: appendExecutionEvent(baseStore.executionHistory, {
          timestamp: mutation.nowMs,
          dateKey: mutation.dateKey,
          entityType: 'prayer',
          entityId: mutation.prayerId,
          eventType: mutation.completed ? 'prayer_confirmed' : 'prayer_unconfirmed',
        }),
      };
    }

    case 'INCREMENT_TASBIH': {
      const safeDelta = Math.max(0, Math.round(mutation.delta));
      if (safeDelta === 0) return next;
      const day = ensureDailyLog(baseStore, mutation.dateKey);
      const wc = ensureWorshipCenter(baseStore);
      const nextGlobalCount = (baseStore.globalTasbihTotals[mutation.dhikrId] ?? 0) + safeDelta;
      const nextDayCount = (day.optionalWorship.tasbihByDhikr[mutation.dhikrId] ?? 0) + safeDelta;
      const nextSessionCount = (wc.activeTasbihSessionCounts[mutation.dhikrId] ?? 0) + safeDelta;
      return {
        ...next,
        globalTasbihTotals: {
          ...baseStore.globalTasbihTotals,
          [mutation.dhikrId]: nextGlobalCount,
        },
        worshipCenter: {
          ...wc,
          activeTasbihSessionCounts: {
            ...wc.activeTasbihSessionCounts,
            [mutation.dhikrId]: nextSessionCount,
          },
        },
        dailyLogs: {
          ...baseStore.dailyLogs,
          [mutation.dateKey]: {
            ...day,
            optionalWorship: {
              ...day.optionalWorship,
              tasbihByDhikr: {
                ...day.optionalWorship.tasbihByDhikr,
                [mutation.dhikrId]: nextDayCount,
              },
            },
          },
        },
      };
    }

    case 'DECREMENT_TASBIH': {
      const safeDelta = Math.max(1, Math.round(mutation.delta ?? 1));
      const day = ensureDailyLog(baseStore, mutation.dateKey);
      const wc = ensureWorshipCenter(baseStore);
      const prevSession = wc.activeTasbihSessionCounts[mutation.dhikrId] ?? 0;
      const prevDay = day.optionalWorship.tasbihByDhikr[mutation.dhikrId] ?? 0;
      const prevGlobal = baseStore.globalTasbihTotals[mutation.dhikrId] ?? 0;
      if (prevSession === 0 && prevDay === 0 && prevGlobal === 0) {
        return next;
      }
      return {
        ...next,
        globalTasbihTotals: {
          ...baseStore.globalTasbihTotals,
          [mutation.dhikrId]: Math.max(0, prevGlobal - safeDelta),
        },
        worshipCenter: {
          ...wc,
          activeTasbihSessionCounts: {
            ...wc.activeTasbihSessionCounts,
            [mutation.dhikrId]: Math.max(0, prevSession - safeDelta),
          },
        },
        dailyLogs: {
          ...baseStore.dailyLogs,
          [mutation.dateKey]: {
            ...day,
            optionalWorship: {
              ...day.optionalWorship,
              tasbihByDhikr: {
                ...day.optionalWorship.tasbihByDhikr,
                [mutation.dhikrId]: Math.max(0, prevDay - safeDelta),
              },
            },
          },
        },
      };
    }

    case 'RESET_TASBIH': {
      const scope = mutation.scope ?? 'session';
      const day = ensureDailyLog(baseStore, mutation.dateKey);
      const wc = ensureWorshipCenter(baseStore);
      const nextWc: WorshipCenterStoreState = {
        ...wc,
        activeTasbihSessionCounts: {
          ...wc.activeTasbihSessionCounts,
          [mutation.dhikrId]: 0,
        },
      };
      if (scope === 'session') {
        return {
          ...next,
          worshipCenter: nextWc,
        };
      }
      if (scope === 'day') {
        return {
          ...next,
          worshipCenter: nextWc,
          dailyLogs: {
            ...baseStore.dailyLogs,
            [mutation.dateKey]: {
              ...day,
              optionalWorship: {
                ...day.optionalWorship,
                tasbihByDhikr: {
                  ...day.optionalWorship.tasbihByDhikr,
                  [mutation.dhikrId]: 0,
                },
              },
            },
          },
        };
      }
      return {
        ...next,
        globalTasbihTotals: {
          ...baseStore.globalTasbihTotals,
          [mutation.dhikrId]: 0,
        },
        worshipCenter: nextWc,
        dailyLogs: {
          ...baseStore.dailyLogs,
          [mutation.dateKey]: {
            ...day,
            optionalWorship: {
              ...day.optionalWorship,
              tasbihByDhikr: {
                ...day.optionalWorship.tasbihByDhikr,
                [mutation.dhikrId]: 0,
              },
            },
          },
        },
      };
    }

    case 'SET_TASBIH_TARGET': {
      const target = Math.round(mutation.target);
      if (!Number.isFinite(target) || target < 1 || target > 100000) {
        throw new ConflictingStateTransitionError(
          `Invalid tasbih target "${String(mutation.target)}".`
        );
      }
      const wc = ensureWorshipCenter(baseStore);
      return {
        ...next,
        worshipCenter: {
          ...wc,
          tasbihCustomTargets: {
            ...wc.tasbihCustomTargets,
            [mutation.dhikrId]: target,
          },
        },
      };
    }

    case 'LOG_TASBIH_SESSION': {
      if (!mutation.session.id.trim() || mutation.session.count <= 0) {
        throw new ConflictingStateTransitionError(
          'Tasbih session requires a valid id and positive count.'
        );
      }
      const wc = ensureWorshipCenter(baseStore);
      const existsIdx = wc.tasbihSessions.findIndex((s) => s.id === mutation.session.id);
      const nextSessions =
        existsIdx >= 0
          ? wc.tasbihSessions.map((s, idx) =>
              idx === existsIdx ? deepClonePlain(mutation.session) : s
            )
          : [deepClonePlain(mutation.session), ...wc.tasbihSessions].slice(0, 200);
      const shouldReset = mutation.resetActiveSession !== false;
      return {
        ...next,
        worshipCenter: {
          ...wc,
          tasbihSessions: nextSessions,
          activeTasbihSessionCounts: shouldReset
            ? { ...wc.activeTasbihSessionCounts, [mutation.session.dhikrId]: 0 }
            : wc.activeTasbihSessionCounts,
        },
      };
    }

    case 'SET_RAWATIB': {
      const day = ensureDailyLog(baseStore, mutation.dateKey);
      return {
        ...next,
        dailyLogs: {
          ...baseStore.dailyLogs,
          [mutation.dateKey]: {
            ...day,
            optionalWorship: {
              ...day.optionalWorship,
              rawatibCompleted: {
                ...day.optionalWorship.rawatibCompleted,
                [mutation.rawatibId]: mutation.completed,
              },
            },
          },
        },
      };
    }

    case 'UPSERT_CUSTOM_NAFIL': {
      const title = mutation.nafil.title.trim();
      if (!title) {
        throw new ConflictingStateTransitionError('Optional worship routine title cannot be empty.');
      }
      const wc = ensureWorshipCenter(baseStore);
      const cleanNafil: CustomNafilDefinition = {
        ...deepClonePlain(mutation.nafil),
        title,
        description: mutation.nafil.description?.trim() || undefined,
        unitLabel: mutation.nafil.unitLabel?.trim() || undefined,
        targetCount:
          typeof mutation.nafil.targetCount === 'number' &&
          Number.isFinite(mutation.nafil.targetCount) &&
          mutation.nafil.targetCount >= 1
            ? Math.round(mutation.nafil.targetCount)
            : undefined,
        updatedAt: mutation.nowMs,
      };
      const existingIdx = wc.customNawafil.findIndex((n) => n.id === cleanNafil.id);
      const nextNawafil =
        existingIdx >= 0
          ? wc.customNawafil.map((n, idx) => (idx === existingIdx ? cleanNafil : n))
          : [...wc.customNawafil, cleanNafil];
      return {
        ...next,
        worshipCenter: {
          ...wc,
          customNawafil: nextNawafil,
        },
      };
    }

    case 'SET_CUSTOM_NAFIL_ARCHIVED': {
      const wc = ensureWorshipCenter(baseStore);
      const target = wc.customNawafil.find((n) => n.id === mutation.nafilId);
      if (!target) {
        throw new ConflictingStateTransitionError(
          `Custom nafil "${mutation.nafilId}" not found.`
        );
      }
      return {
        ...next,
        worshipCenter: {
          ...wc,
          customNawafil: wc.customNawafil.map((n) =>
            n.id === mutation.nafilId
              ? { ...n, archived: mutation.archived, updatedAt: mutation.nowMs }
              : n
          ),
        },
      };
    }

    case 'SET_NAFIL_DAY_RECORD': {
      const day = ensureDailyLog(baseStore, mutation.dateKey);
      const prevLogs = day.optionalWorship.nawafilLogs ?? {};
      const record: NafilDayRecord = {
        completed: mutation.completed,
        ...(typeof mutation.count === 'number' && Number.isFinite(mutation.count)
          ? { count: Math.max(0, Math.round(mutation.count)) }
          : {}),
        ...(mutation.note?.trim() ? { note: mutation.note.trim() } : {}),
        updatedAt: mutation.nowMs,
      };
      return {
        ...next,
        dailyLogs: {
          ...baseStore.dailyLogs,
          [mutation.dateKey]: {
            ...day,
            optionalWorship: {
              ...day.optionalWorship,
              duhaDone:
                mutation.nafilId === 'nafil-duha'
                  ? mutation.completed
                  : day.optionalWorship.duhaDone,
              witrDone:
                mutation.nafilId === 'nafil-witr'
                  ? mutation.completed
                  : day.optionalWorship.witrDone,
              nawafilLogs: {
                ...prevLogs,
                [mutation.nafilId]: record,
              },
            },
          },
        },
      };
    }

    case 'SET_FASTING_RECORD': {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(mutation.dateKey)) {
        throw new ConflictingStateTransitionError(`Invalid fasting dateKey "${mutation.dateKey}".`);
      }
      if (
        mutation.record.category === 'custom' &&
        !mutation.record.customCategoryLabel?.trim()
      ) {
        throw new ConflictingStateTransitionError(
          'Custom fasting category requires a category label.'
        );
      }
      const day = ensureDailyLog(baseStore, mutation.dateKey);
      const cleanRecord: FastingRecord = {
        dateKey: mutation.dateKey,
        category: mutation.record.category,
        customCategoryLabel:
          mutation.record.category === 'custom'
            ? mutation.record.customCategoryLabel?.trim()
            : undefined,
        status: mutation.record.status,
        note: mutation.record.note?.trim() || undefined,
        updatedAt: mutation.nowMs,
      };
      return {
        ...next,
        dailyLogs: {
          ...baseStore.dailyLogs,
          [mutation.dateKey]: {
            ...day,
            fasting: cleanRecord,
          },
        },
      };
    }

    case 'DELETE_FASTING_RECORD': {
      const day = ensureDailyLog(baseStore, mutation.dateKey);
      if (!day.fasting) return next;
      const updatedDay: DailyLogEntry = { ...day };
      delete updatedDay.fasting;
      return {
        ...next,
        dailyLogs: {
          ...baseStore.dailyLogs,
          [mutation.dateKey]: updatedDay,
        },
      };
    }

    case 'UPDATE_WORSHIP_PROGRESS': {
      const day = ensureDailyLog(baseStore, mutation.dateKey);
      const sanitized = sanitizeDailyWorshipProgress({
        ...day.optionalWorship,
        ...mutation.patch,
      });
      return {
        ...next,
        dailyLogs: {
          ...baseStore.dailyLogs,
          [mutation.dateKey]: {
            ...day,
            optionalWorship: {
              ...day.optionalWorship,
              ...sanitized,
            },
          },
        },
      };
    }

    case 'SET_AZKAR_COUNT': {
      const day = ensureDailyLog(baseStore, mutation.dateKey);
      const current = day.azkarProgress[mutation.zikrId] ?? 0;
      const nextVal =
        typeof mutation.delta === 'number'
          ? Math.max(0, current + Math.round(mutation.delta))
          : Math.max(0, Math.round(mutation.count ?? 0));
      return {
        ...next,
        dailyLogs: {
          ...baseStore.dailyLogs,
          [mutation.dateKey]: {
            ...day,
            azkarProgress: {
              ...day.azkarProgress,
              [mutation.zikrId]: nextVal,
            },
          },
        },
      };
    }

    case 'TOGGLE_AZKAR_FAVORITE': {
      const wc = ensureWorshipCenter(baseStore);
      const exists = wc.azkarFavorites.includes(mutation.zikrId);
      const targetFavorite =
        typeof mutation.favorite === 'boolean' ? mutation.favorite : !exists;
      if (targetFavorite === exists) return next;
      const nextFavs = targetFavorite
        ? [...wc.azkarFavorites, mutation.zikrId]
        : wc.azkarFavorites.filter((id) => id !== mutation.zikrId);
      return {
        ...next,
        worshipCenter: {
          ...wc,
          azkarFavorites: nextFavs,
        },
      };
    }

    case 'UPSERT_QIYAM_SESSION': {
      const s = mutation.session;
      if (!s.id.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(s.referenceNightKey)) {
        throw new ConflictingStateTransitionError('Qiyam session requires valid id and referenceNightKey.');
      }
      if (!Number.isFinite(s.startedAtMs) || !Number.isFinite(s.endedAtMs) || s.endedAtMs <= s.startedAtMs) {
        throw new ConflictingStateTransitionError('Qiyam session end time must be after start time.');
      }
      if (!Number.isFinite(s.rakaat) || s.rakaat < 0) {
        throw new ConflictingStateTransitionError('Qiyam rakaat cannot be negative.');
      }
      if (s.linkedQuranRef) {
        const startA = s.linkedQuranRef.startAyah ?? 1;
        const endA = s.linkedQuranRef.endAyah ?? startA;
        const rangeCheck = validateAyahRange(s.linkedQuranRef.surahNumber, startA, endA);
        if (!rangeCheck.valid) {
          throw new ConflictingStateTransitionError(rangeCheck.errorAr ?? 'Invalid linked Quran reference.');
        }
      }

      const wc = ensureWorshipCenter(baseStore);
      const cleanSession: QiyamSessionRecord = {
        ...deepClonePlain(s),
        rakaat: Math.round(s.rakaat),
        durationMinutes: Math.max(1, Math.round((s.endedAtMs - s.startedAtMs) / 60000)),
        notes: s.notes?.trim() || undefined,
        updatedAt: mutation.nowMs,
      };
      const idx = wc.qiyamSessions.findIndex((item) => item.id === cleanSession.id);
      const nextSessions =
        idx >= 0
          ? wc.qiyamSessions.map((item, i) => (i === idx ? cleanSession : item))
          : [...wc.qiyamSessions, cleanSession];

      const nightDay = ensureDailyLog(baseStore, cleanSession.referenceNightKey);
      return {
        ...next,
        worshipCenter: {
          ...wc,
          qiyamSessions: nextSessions,
        },
        dailyLogs: {
          ...baseStore.dailyLogs,
          [cleanSession.referenceNightKey]: {
            ...nightDay,
            optionalWorship: {
              ...nightDay.optionalWorship,
              qiyamDone: true,
            },
          },
        },
      };
    }

    case 'DELETE_QIYAM_SESSION': {
      const wc = ensureWorshipCenter(baseStore);
      const target = wc.qiyamSessions.find((s) => s.id === mutation.sessionId);
      if (!target) {
        throw new ConflictingStateTransitionError(`Qiyam session "${mutation.sessionId}" not found.`);
      }
      const nextSessions = wc.qiyamSessions.filter((s) => s.id !== mutation.sessionId);
      const stillHasNightSessions = nextSessions.some(
        (s) => s.referenceNightKey === target.referenceNightKey
      );
      const nightDay = ensureDailyLog(baseStore, target.referenceNightKey);
      return {
        ...next,
        worshipCenter: {
          ...wc,
          qiyamSessions: nextSessions,
        },
        dailyLogs: {
          ...baseStore.dailyLogs,
          [target.referenceNightKey]: {
            ...nightDay,
            optionalWorship: {
              ...nightDay.optionalWorship,
              qiyamDone: stillHasNightSessions,
            },
          },
        },
      };
    }

    case 'UPSERT_QURAN_MEMORIZATION_PLAN': {
      const p = mutation.plan;
      const rangeCheck = validateAyahRange(p.surahNumber, p.startAyah, p.endAyah);
      if (!rangeCheck.valid) {
        throw new ConflictingStateTransitionError(rangeCheck.errorAr ?? 'Invalid memorization plan range.');
      }
      if (!Number.isFinite(p.dailyAyahTarget) || p.dailyAyahTarget < 1) {
        throw new ConflictingStateTransitionError('Daily ayah target must be at least 1.');
      }
      const wc = ensureWorshipCenter(baseStore);
      const cleanPlan: QuranMemorizationPlan = {
        ...deepClonePlain(p),
        dailyAyahTarget: Math.round(p.dailyAyahTarget),
        preferredDays: Array.from(
          new Set(p.preferredDays.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))
        ).sort((a, b) => a - b),
        memorizedRanges: (p.memorizedRanges ?? []).filter(
          (r) => r.startAyah >= p.startAyah && r.endAyah <= p.endAyah && r.startAyah <= r.endAyah
        ),
        notes: p.notes?.trim() || undefined,
        updatedAt: mutation.nowMs,
      };
      const idx = wc.quranMemorizationPlans.findIndex((item) => item.id === cleanPlan.id);
      const nextPlans =
        idx >= 0
          ? wc.quranMemorizationPlans.map((item, i) => (i === idx ? cleanPlan : item))
          : [...wc.quranMemorizationPlans, cleanPlan];
      return {
        ...next,
        worshipCenter: {
          ...wc,
          quranMemorizationPlans: nextPlans,
        },
      };
    }

    case 'DELETE_QURAN_MEMORIZATION_PLAN': {
      const wc = ensureWorshipCenter(baseStore);
      return {
        ...next,
        worshipCenter: {
          ...wc,
          quranMemorizationPlans: wc.quranMemorizationPlans.filter((p) => p.id !== mutation.planId),
          quranLearningSessions: wc.quranLearningSessions.filter(
            (s) => !(s.planKind === 'memorization' && s.planId === mutation.planId)
          ),
        },
      };
    }

    case 'MARK_QURAN_MEMORIZED_RANGE': {
      const wc = ensureWorshipCenter(baseStore);
      const plan = wc.quranMemorizationPlans.find((p) => p.id === mutation.planId);
      if (!plan) {
        throw new ConflictingStateTransitionError(
          `Memorization plan "${mutation.planId}" not found.`
        );
      }
      const rangeCheck = validateAyahRange(plan.surahNumber, mutation.startAyah, mutation.endAyah);
      if (!rangeCheck.valid) {
        throw new ConflictingStateTransitionError(rangeCheck.errorAr ?? 'Invalid memorized range.');
      }
      if (mutation.startAyah < plan.startAyah || mutation.endAyah > plan.endAyah) {
        throw new ConflictingStateTransitionError(
          'Marked memorized range must stay within the plan ayah bounds.'
        );
      }
      const merged = mergeMemorizedRanges(plan.memorizedRanges, {
        startAyah: mutation.startAyah,
        endAyah: mutation.endAyah,
        markedAt: mutation.nowMs,
      });
      return {
        ...next,
        worshipCenter: {
          ...wc,
          quranMemorizationPlans: wc.quranMemorizationPlans.map((p) =>
            p.id === plan.id ? { ...p, memorizedRanges: merged, updatedAt: mutation.nowMs } : p
          ),
        },
      };
    }

    case 'UPSERT_QURAN_REVISION_PLAN': {
      const p = mutation.plan;
      const rangeCheck = validateAyahRange(p.surahNumber, p.startAyah, p.endAyah);
      if (!rangeCheck.valid) {
        throw new ConflictingStateTransitionError(rangeCheck.errorAr ?? 'Invalid revision plan range.');
      }
      if (!p.recurringTargetLabel.trim()) {
        throw new ConflictingStateTransitionError('Revision plan requires a target label.');
      }
      const wc = ensureWorshipCenter(baseStore);
      const cleanPlan: QuranRevisionPlan = {
        ...deepClonePlain(p),
        recurringTargetLabel: p.recurringTargetLabel.trim(),
        frequencyDays: Math.max(1, Math.round(p.frequencyDays || 1)),
        notes: p.notes?.trim() || undefined,
        updatedAt: mutation.nowMs,
      };
      const idx = wc.quranRevisionPlans.findIndex((item) => item.id === cleanPlan.id);
      const nextPlans =
        idx >= 0
          ? wc.quranRevisionPlans.map((item, i) => (i === idx ? cleanPlan : item))
          : [...wc.quranRevisionPlans, cleanPlan];
      return {
        ...next,
        worshipCenter: {
          ...wc,
          quranRevisionPlans: nextPlans,
        },
      };
    }

    case 'DELETE_QURAN_REVISION_PLAN': {
      const wc = ensureWorshipCenter(baseStore);
      return {
        ...next,
        worshipCenter: {
          ...wc,
          quranRevisionPlans: wc.quranRevisionPlans.filter((p) => p.id !== mutation.planId),
          quranLearningSessions: wc.quranLearningSessions.filter(
            (s) => !(s.planKind === 'revision' && s.planId === mutation.planId)
          ),
        },
      };
    }

    case 'UPSERT_QURAN_LEARNING_SESSION': {
      const s = mutation.session;
      const rangeCheck = validateAyahRange(s.surahNumber, s.startAyah, s.endAyah);
      if (!rangeCheck.valid) {
        throw new ConflictingStateTransitionError(rangeCheck.errorAr ?? 'Invalid session ayah range.');
      }
      if (!Number.isFinite(s.durationMinutes) || s.durationMinutes < 1) {
        throw new ConflictingStateTransitionError('Quran learning session duration must be at least 1 minute.');
      }
      const wc = ensureWorshipCenter(baseStore);
      const quality = Math.max(1, Math.min(5, Math.round(s.qualityScore))) as 1 | 2 | 3 | 4 | 5;
      const cleanSession: QuranLearningSession = {
        ...deepClonePlain(s),
        durationMinutes: Math.round(s.durationMinutes),
        qualityScore: quality,
        notes: s.notes?.trim() || undefined,
        updatedAt: mutation.nowMs,
      };
      const idx = wc.quranLearningSessions.findIndex((item) => item.id === cleanSession.id);
      const nextSessions =
        idx >= 0
          ? wc.quranLearningSessions.map((item, i) => (i === idx ? cleanSession : item))
          : [cleanSession, ...wc.quranLearningSessions];
      return {
        ...next,
        worshipCenter: {
          ...wc,
          quranLearningSessions: nextSessions,
        },
      };
    }

    case 'DELETE_QURAN_LEARNING_SESSION': {
      const wc = ensureWorshipCenter(baseStore);
      return {
        ...next,
        worshipCenter: {
          ...wc,
          quranLearningSessions: wc.quranLearningSessions.filter(
            (s) => s.id !== mutation.sessionId
          ),
        },
      };
    }

    case 'TOGGLE_MEMORIZED_ASMA': {
      if (!Number.isInteger(mutation.asmaId) || mutation.asmaId < 1 || mutation.asmaId > 99) {
        throw new ConflictingStateTransitionError(
          `Invalid Asma Al-Husna number "${String(mutation.asmaId)}".`
        );
      }
      const exists = baseStore.companionState.memorizedAsmaIds.includes(mutation.asmaId);
      const targetMemorized =
        typeof mutation.memorized === 'boolean' ? mutation.memorized : !exists;
      if (targetMemorized === exists) return next;
      const nextIds = targetMemorized
        ? [...baseStore.companionState.memorizedAsmaIds, mutation.asmaId].sort((a, b) => a - b)
        : baseStore.companionState.memorizedAsmaIds.filter((x) => x !== mutation.asmaId);
      return {
        ...next,
        companionState: {
          ...baseStore.companionState,
          memorizedAsmaIds: nextIds,
        },
      };
    }

    case 'TOGGLE_FAVORITE_ASMA': {
      if (!Number.isInteger(mutation.asmaId) || mutation.asmaId < 1 || mutation.asmaId > 99) {
        throw new ConflictingStateTransitionError(
          `Invalid Asma Al-Husna number "${String(mutation.asmaId)}".`
        );
      }
      const wc = ensureWorshipCenter(baseStore);
      const exists = wc.favoriteAsmaIds.includes(mutation.asmaId);
      const targetFavorite =
        typeof mutation.favorite === 'boolean' ? mutation.favorite : !exists;
      if (targetFavorite === exists) return next;
      const nextFavs = targetFavorite
        ? [...wc.favoriteAsmaIds, mutation.asmaId].sort((a, b) => a - b)
        : wc.favoriteAsmaIds.filter((x) => x !== mutation.asmaId);
      return {
        ...next,
        worshipCenter: {
          ...wc,
          favoriteAsmaIds: nextFavs,
        },
      };
    }

    case 'SET_DAILY_PLAN': {
      if (mutation.plan.dateKey !== mutation.dateKey) {
        throw new ConflictingStateTransitionError(
          `Daily plan dateKey "${mutation.plan.dateKey}" does not match target "${mutation.dateKey}".`
        );
      }
      const day = ensureDailyLog(baseStore, mutation.dateKey);
      return {
        ...next,
        dailyLogs: {
          ...baseStore.dailyLogs,
          [mutation.dateKey]: {
            ...day,
            dailyPlan: deepClonePlain(mutation.plan),
          },
        },
      };
    }

    case 'DISMISS_CHECKIN': {
      const day = ensureDailyLog(baseStore, mutation.dateKey);
      const merged = Array.from(new Set([...day.dismissedCheckIns, mutation.checkInId])).slice(-64);
      return {
        ...next,
        dailyLogs: {
          ...baseStore.dailyLogs,
          [mutation.dateKey]: {
            ...day,
            dismissedCheckIns: merged,
          },
        },
      };
    }

    case 'SET_PROPOSAL_DECISION': {
      const day = ensureDailyLog(baseStore, mutation.dateKey);
      return {
        ...next,
        dailyLogs: {
          ...baseStore.dailyLogs,
          [mutation.dateKey]: {
            ...day,
            proposalDecisions: {
              ...day.proposalDecisions,
              [mutation.proposalId]: mutation.decision,
            },
          },
        },
      };
    }

    case 'MERGE_ALERTED_KEYS': {
      const day = ensureDailyLog(baseStore, mutation.dateKey);
      const merged = Array.from(new Set([...day.alertedKeys, ...mutation.keys])).slice(-200);
      return {
        ...next,
        dailyLogs: {
          ...baseStore.dailyLogs,
          [mutation.dateKey]: {
            ...day,
            alertedKeys: merged,
          },
        },
      };
    }

    case 'UPDATE_PROFILE': {
      const current = baseStore.companionState.profile;
      const mergedRaw: CompanionProfile = mutation.patch
        ? {
            ...current,
            ...mutation.patch,
            worshipGoals: mutation.patch.worshipGoals
              ? { ...current.worshipGoals, ...mutation.patch.worshipGoals }
              : current.worshipGoals,
            reminderPrefs: mutation.patch.reminderPrefs
              ? { ...current.reminderPrefs, ...mutation.patch.reminderPrefs }
              : current.reminderPrefs,
          }
        : mutation.profile ?? current;
      const nextProfile = sanitizeCompanionProfile(mergedRaw);
      const shouldSyncTone = mutation.patch
        ? mutation.patch.companionTone !== undefined
        : true;
      return {
        ...next,
        companionState: {
          ...baseStore.companionState,
          profile: nextProfile,
        },
        preferences: shouldSyncTone
          ? {
              ...baseStore.preferences,
              tone: nextProfile.companionTone,
            }
          : baseStore.preferences,
      };
    }

    case 'UPDATE_MEMORY': {
      const nextMemory = mutation.patch
        ? applyMemoryPatch(baseStore.companionState.memory, mutation.patch)
        : sanitizeCompanionMemory(mutation.memory ?? baseStore.companionState.memory);
      return {
        ...next,
        companionState: {
          ...baseStore.companionState,
          memory: nextMemory,
        },
      };
    }

    case 'UPDATE_PREFERENCES': {
      const currentNotif = baseStore.preferences.notifications;
      const patchNotif = mutation.patch.notifications;
      const nextNotif = patchNotif
        ? sanitizePrayerNotificationSettings({
            ...currentNotif,
            ...patchNotif,
            perPrayerEnabled: patchNotif.perPrayerEnabled
              ? { ...currentNotif.perPrayerEnabled, ...patchNotif.perPrayerEnabled }
              : currentNotif.perPrayerEnabled,
          })
        : currentNotif;
      return {
        ...next,
        preferences: {
          ...baseStore.preferences,
          ...mutation.patch,
          notifications: nextNotif,
        },
      };
    }

    case 'UPDATE_QURAN_AUDIO': {
      const prev = baseStore.quranAudio;
      const patch = mutation.patch;
      const nextReciterId =
        typeof patch.reciterId === 'string' &&
        (QURAN_RECITERS.some((r) => r.id === patch.reciterId) ||
          isValidEgyptianReciterId(patch.reciterId))
          ? patch.reciterId
          : prev.reciterId;
      const nextMoshafId =
        patch.moshafId === undefined
          ? prev.moshafId
          : typeof patch.moshafId === 'number' &&
              Number.isInteger(patch.moshafId) &&
              patch.moshafId > 0
            ? patch.moshafId
            : prev.moshafId;
      const nextSurahNumber =
        patch.surahNumber === undefined
          ? prev.surahNumber
          : typeof patch.surahNumber === 'number' && Number.isFinite(patch.surahNumber)
            ? clampSurahNumber(patch.surahNumber)
            : prev.surahNumber;
      const nextPositionSeconds =
        patch.positionSeconds === undefined
          ? prev.positionSeconds
          : typeof patch.positionSeconds === 'number' && Number.isFinite(patch.positionSeconds)
            ? Math.max(0, patch.positionSeconds)
            : prev.positionSeconds;
      const nextVolume =
        patch.volume === undefined
          ? prev.volume
          : typeof patch.volume === 'number' && Number.isFinite(patch.volume)
            ? Math.max(0, Math.min(1, patch.volume))
            : prev.volume;
      const nextPlaybackMode =
        patch.playbackMode === 'ayah' ||
        patch.playbackMode === 'surah' ||
        patch.playbackMode === 'playlist'
          ? patch.playbackMode
          : prev.playbackMode;
      const nextPlaylistSurahs = Array.isArray(patch.playlistSurahs)
        ? Array.from(
            new Set(
              patch.playlistSurahs
                .filter((n): n is number => typeof n === 'number' && Number.isFinite(n))
                .map((n) => clampSurahNumber(n))
            )
          )
        : prev.playlistSurahs;

      return {
        ...next,
        quranAudio: {
          reciterId: nextReciterId,
          moshafId: nextMoshafId,
          surahNumber: nextSurahNumber,
          positionSeconds: nextPositionSeconds,
          volume: nextVolume,
          playbackMode: nextPlaybackMode,
          playlistSurahs: nextPlaylistSurahs,
        },
      };
    }

    case 'PROPOSE_RECOVERY_PLAN': {
      if (baseStore.recoveryPlans[mutation.recoveryPlan.id]) {
        throw new ConflictingStateTransitionError(
          `Recovery plan "${mutation.recoveryPlan.id}" already exists.`
        );
      }
      const rec: RecoveryPlan = {
        ...deepClonePlain(mutation.recoveryPlan),
        status: 'proposed',
        createdAt: mutation.nowMs,
      };
      return {
        ...next,
        recoveryPlans: { ...baseStore.recoveryPlans, [rec.id]: rec },
        executionHistory: appendExecutionEvent(baseStore.executionHistory, {
          timestamp: mutation.nowMs,
          dateKey: mutation.dateKey,
          entityType: 'recovery',
          entityId: rec.id,
          eventType: 'recovery_proposed',
          note: rec.triggerReason,
        }),
      };
    }

    case 'APPROVE_RECOVERY_PLAN': {
      const existing = baseStore.recoveryPlans[mutation.recoveryPlanId];
      if (!existing || existing.status !== 'proposed') {
        throw new ConflictingStateTransitionError(
          `Cannot approve recovery plan "${mutation.recoveryPlanId}" from status "${existing?.status ?? 'missing'}".`
        );
      }
      const updated: RecoveryPlan = {
        ...existing,
        status: 'approved',
        approvedAt: mutation.nowMs,
      };
      return {
        ...next,
        recoveryPlans: { ...baseStore.recoveryPlans, [existing.id]: updated },
        executionHistory: appendExecutionEvent(baseStore.executionHistory, {
          timestamp: mutation.nowMs,
          dateKey: mutation.dateKey,
          entityType: 'recovery',
          entityId: existing.id,
          eventType: 'recovery_approved',
          note: existing.triggerReason,
        }),
      };
    }

    case 'APPLY_RECOVERY_PLAN': {
      const existing = baseStore.recoveryPlans[mutation.recoveryPlanId];
      if (!existing || existing.status !== 'approved') {
        throw new ConflictingStateTransitionError(
          `Cannot apply recovery plan "${mutation.recoveryPlanId}" from status "${existing?.status ?? 'missing'}".`
        );
      }
      const nextTasksById = { ...baseStore.tasksById };
      const nextTaskOrder = [...baseStore.taskOrder];
      for (const pTask of existing.proposedTasks) {
        const task: UnifiedTask = {
          id: pTask.id,
          title: pTask.title,
          category: pTask.category,
          priority: pTask.priority,
          dueDate: pTask.dueDate,
          targetTime: pTask.targetTime,
          durationMinutes: pTask.durationMinutes,
          notes: pTask.notes,
          completed: false,
          createdAt: mutation.nowMs,
          updatedAt: mutation.nowMs,
          origin: 'recovery_plan',
          goalId: existing.goalId,
          recoveryPlanId: existing.id,
          sourceMissedTaskId: pTask.sourceMissedTaskId,
          postponeCount: 0,
        };
        nextTasksById[task.id] = task;
        if (!nextTaskOrder.includes(task.id)) nextTaskOrder.push(task.id);
      }
      for (const resch of existing.proposedReschedules) {
        const target = nextTasksById[resch.taskId];
        if (!target || target.deleted || target.completed) continue;
        nextTasksById[resch.taskId] = {
          ...target,
          originalDueDate: target.originalDueDate ?? target.dueDate,
          deferredFromDate: target.dueDate,
          dueDate: resch.newDueDate,
          targetTime: resch.newTargetTime,
          recoveryPlanId: existing.id,
          postponeCount: (target.postponeCount ?? 0) + 1,
          updatedAt: mutation.nowMs,
        };
      }
      const updatedRec: RecoveryPlan = {
        ...existing,
        status: 'applied',
        appliedAt: mutation.nowMs,
      };
      return {
        ...next,
        tasksById: nextTasksById,
        taskOrder: nextTaskOrder,
        recoveryPlans: { ...baseStore.recoveryPlans, [existing.id]: updatedRec },
        executionHistory: appendExecutionEvent(baseStore.executionHistory, {
          timestamp: mutation.nowMs,
          dateKey: mutation.dateKey,
          entityType: 'recovery',
          entityId: existing.id,
          eventType: 'recovery_applied',
        }),
      };
    }

    case 'REJECT_RECOVERY_PLAN': {
      const existing = baseStore.recoveryPlans[mutation.recoveryPlanId];
      if (!existing || existing.status !== 'proposed') {
        throw new ConflictingStateTransitionError(
          `Cannot reject recovery plan "${mutation.recoveryPlanId}" from status "${existing?.status ?? 'missing'}".`
        );
      }
      const updated: RecoveryPlan = {
        ...existing,
        status: 'rejected',
        rejectedAt: mutation.nowMs,
      };
      return {
        ...next,
        recoveryPlans: { ...baseStore.recoveryPlans, [existing.id]: updated },
        executionHistory: appendExecutionEvent(baseStore.executionHistory, {
          timestamp: mutation.nowMs,
          dateKey: mutation.dateKey,
          entityType: 'recovery',
          entityId: existing.id,
          eventType: 'recovery_rejected',
        }),
      };
    }

    case 'APPLY_APPROVED_DAILY_PLAN': {
      const day = ensureDailyLog(baseStore, mutation.dateKey);
      const nextTasksById = { ...baseStore.tasksById };
      const nextTaskOrder = [...baseStore.taskOrder];

      if (mutation.taskPatches) {
        for (const tp of mutation.taskPatches) {
          const existing = nextTasksById[tp.id];
          if (!existing || existing.deleted) continue;
          nextTasksById[tp.id] = {
            ...existing,
            ...(tp.dueDate !== undefined ? { dueDate: tp.dueDate } : {}),
            ...(tp.targetTime !== undefined ? { targetTime: tp.targetTime } : {}),
            updatedAt: mutation.nowMs,
          };
        }
      }

      if (mutation.newTasks) {
        for (const nt of mutation.newTasks) {
          if (!nextTasksById[nt.id]) {
            nextTasksById[nt.id] = { ...deepClonePlain(nt), deleted: false };
            if (!nextTaskOrder.includes(nt.id)) {
              nextTaskOrder.unshift(nt.id);
            }
          }
        }
      }

      if (!mutation.taskPatches && !mutation.newTasks && mutation.updatedTasks) {
        for (const dt of mutation.updatedTasks) {
          const existing = nextTasksById[dt.id];
          if (existing?.deleted) continue;
          nextTasksById[dt.id] = existing
            ? {
                ...existing,
                dueDate: dt.dueDate,
                targetTime: dt.targetTime,
                updatedAt: mutation.nowMs,
              }
            : {
                origin: 'standalone' as TaskOrigin,
                postponeCount: 0,
                ...deepClonePlain(dt),
                deleted: false,
              };
          if (!nextTaskOrder.includes(dt.id)) {
            nextTaskOrder.unshift(dt.id);
          }
        }
      }

      const nextMemory = mutation.memoryPatch
        ? applyMemoryPatch(baseStore.companionState.memory, mutation.memoryPatch)
        : sanitizeCompanionMemory(mutation.memory ?? baseStore.companionState.memory);

      return {
        ...next,
        tasksById: nextTasksById,
        taskOrder: nextTaskOrder,
        companionState: {
          ...baseStore.companionState,
          memory: nextMemory,
        },
        dailyLogs: {
          ...baseStore.dailyLogs,
          [mutation.dateKey]: {
            ...day,
            dailyPlan: deepClonePlain(mutation.plan),
          },
        },
      };
    }
  }
}

export function validateDayFlowStoreV2(
  raw: unknown
): { valid: boolean; errors: string[]; hydrated: DayFlowStoreV2 | null } {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return { valid: false, errors: ['Store root is not an object'], hydrated: null };
  }
  const obj = raw as Record<string, unknown>;
  if (obj.schemaVersion !== 2) {
    errors.push(`Invalid schemaVersion: ${String(obj.schemaVersion)}`);
  }
  if (typeof obj.revision !== 'number' || !Number.isInteger(obj.revision) || obj.revision < 1) {
    errors.push(`Invalid revision: ${String(obj.revision)}`);
  }
  if (!obj.tasksById || typeof obj.tasksById !== 'object' || !Array.isArray(obj.taskOrder)) {
    errors.push('Missing tasksById or taskOrder');
  }
  if (!obj.dailyLogs || typeof obj.dailyLogs !== 'object') {
    errors.push('Missing dailyLogs');
  }
  if (!obj.originalPlanSnapshots || typeof obj.originalPlanSnapshots !== 'object') {
    errors.push('Missing originalPlanSnapshots');
  }
  if (!Array.isArray(obj.executionHistory)) {
    errors.push('Missing executionHistory array');
  }
  if (!obj.companionState || typeof obj.companionState !== 'object') {
    errors.push('Missing companionState');
  }
  if (!obj.preferences || typeof obj.preferences !== 'object') {
    errors.push('Missing preferences');
  }
  if (!obj.quranAudio || typeof obj.quranAudio !== 'object') {
    errors.push('Missing quranAudio');
  }

  if (errors.length > 0) {
    return { valid: false, errors, hydrated: null };
  }

  // Deeply validate & freeze every OriginalPlanSnapshot on hydration
  const hydratedSnapshots: Record<string, OriginalPlanSnapshot> = {};
  for (const [goalId, snapRaw] of Object.entries(
    obj.originalPlanSnapshots as Record<string, unknown>
  )) {
    const check = validateAndHydrateOriginalSnapshot(snapRaw);
    if (!check.valid || !check.snapshot || check.snapshot.goalId !== goalId) {
      errors.push(`Corrupted original snapshot for goal "${goalId}": ${check.reason ?? 'key mismatch'}`);
    } else {
      hydratedSnapshots[goalId] = check.snapshot;
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors, hydrated: null };
  }

  const hydratedStore = obj as unknown as DayFlowStoreV2;
  const fallbackDateKey =
    Object.keys(hydratedStore.dailyLogs)[0] ?? new Date().toISOString().slice(0, 10);

  // Sanitize & normalize sub-structures defensively without losing valid data
  const normalizedTasksById: Record<string, UnifiedTask> = {};
  for (const [taskId, taskRaw] of Object.entries(
    obj.tasksById as Record<string, unknown>
  )) {
    if (!taskRaw || typeof taskRaw !== 'object') continue;
    const tr = taskRaw as Record<string, unknown>;
    const migratedArr = migrateStoredTasks([tr], fallbackDateKey);
    if (migratedArr.length === 0) continue;
    const baseTask = migratedArr[0];
    const origin: TaskOrigin =
      tr.origin === 'original_plan' || tr.origin === 'recovery_plan' || tr.origin === 'standalone'
        ? tr.origin
        : 'standalone';
    normalizedTasksById[taskId] = {
      ...baseTask,
      id: taskId,
      origin,
      goalId: typeof tr.goalId === 'string' ? tr.goalId : undefined,
      milestoneId: typeof tr.milestoneId === 'string' ? tr.milestoneId : undefined,
      recoveryPlanId: typeof tr.recoveryPlanId === 'string' ? tr.recoveryPlanId : undefined,
      sourceMissedTaskId:
        typeof tr.sourceMissedTaskId === 'string' ? tr.sourceMissedTaskId : undefined,
      postponeCount:
        typeof tr.postponeCount === 'number' && Number.isFinite(tr.postponeCount)
          ? Math.max(0, Math.round(tr.postponeCount))
          : 0,
      originalDueDate: typeof tr.originalDueDate === 'string' ? tr.originalDueDate : undefined,
      deleted: Boolean(tr.deleted),
    };
  }

  const baseDefaults = createEmptyStoreV2(fallbackDateKey);
  const prefRaw = obj.preferences as Record<string, unknown>;
  const locRaw = prefRaw.location as Record<string, unknown> | undefined;
  let validLoc = baseDefaults.preferences.location;
  if (locRaw && typeof locRaw === 'object') {
    if (locRaw.mode === 'city' && typeof locRaw.cityId === 'string' && CITIES_BY_ID[locRaw.cityId]) {
      validLoc = { mode: 'city', cityId: locRaw.cityId };
    } else if (
      locRaw.mode === 'gps' &&
      typeof locRaw.latitude === 'number' &&
      Number.isFinite(locRaw.latitude) &&
      typeof locRaw.longitude === 'number' &&
      Number.isFinite(locRaw.longitude) &&
      typeof locRaw.timeZone === 'string'
    ) {
      validLoc = {
        mode: 'gps',
        latitude: locRaw.latitude,
        longitude: locRaw.longitude,
        timeZone: locRaw.timeZone,
        labelAr:
          typeof locRaw.labelAr === 'string' && locRaw.labelAr.trim()
            ? locRaw.labelAr
            : 'موقعي الحالي (GPS)',
        nearestCityId:
          typeof locRaw.nearestCityId === 'string' ? locRaw.nearestCityId : undefined,
      };
    }
  }

  const qRaw = obj.quranAudio as Record<string, unknown>;
  const reciterId =
    typeof qRaw.reciterId === 'string' &&
    (QURAN_RECITERS.some((r) => r.id === qRaw.reciterId) ||
      EGYPTIAN_RECITERS.some((r) => r.id === qRaw.reciterId))
      ? qRaw.reciterId
      : DEFAULT_RECITER_ID;

  const compRaw = obj.companionState as Record<string, unknown>;
  const profile = sanitizeCompanionProfile(compRaw.profile);
  const memory = sanitizeCompanionMemory(compRaw.memory);

  const hydrated: DayFlowStoreV2 = {
    schemaVersion: 2,
    revision: hydratedStore.revision,
    updatedAt:
      typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt)
        ? obj.updatedAt
        : Date.now(),
    lastWriterTabId:
      typeof obj.lastWriterTabId === 'string' ? obj.lastWriterTabId : 'tab-hydrated',
    globalTasbihTotals:
      obj.globalTasbihTotals && typeof obj.globalTasbihTotals === 'object'
        ? (obj.globalTasbihTotals as Record<string, number>)
        : {},
    goals:
      obj.goals && typeof obj.goals === 'object'
        ? (obj.goals as Record<string, GoalPlan>)
        : {},
    originalPlanSnapshots: deepFreeze(hydratedSnapshots),
    tasksById: normalizedTasksById,
    taskOrder: (obj.taskOrder as unknown[]).filter(
      (id): id is string => typeof id === 'string' && Boolean(normalizedTasksById[id])
    ),
    recoveryPlans:
      obj.recoveryPlans && typeof obj.recoveryPlans === 'object'
        ? (obj.recoveryPlans as Record<string, RecoveryPlan>)
        : {},
    executionHistory: (obj.executionHistory as ExecutionEvent[]).map((ev) => deepFreeze(ev)),
    dailyLogs: hydrateDailyLogs(obj.dailyLogs as Record<string, unknown>),
    quranAudio: {
      reciterId,
      moshafId:
        typeof qRaw.moshafId === 'number' && Number.isInteger(qRaw.moshafId) && qRaw.moshafId > 0
          ? qRaw.moshafId
          : undefined,
      surahNumber:
        typeof qRaw.surahNumber === 'number' && Number.isFinite(qRaw.surahNumber)
          ? clampSurahNumber(qRaw.surahNumber)
          : undefined,
      positionSeconds:
        typeof qRaw.positionSeconds === 'number' && Number.isFinite(qRaw.positionSeconds)
          ? Math.max(0, qRaw.positionSeconds)
          : 0,
      volume:
        typeof qRaw.volume === 'number' && Number.isFinite(qRaw.volume)
          ? Math.max(0, Math.min(1, qRaw.volume))
          : 1,
      playbackMode:
        qRaw.playbackMode === 'surah' || qRaw.playbackMode === 'playlist'
          ? qRaw.playbackMode
          : 'ayah',
      playlistSurahs: Array.isArray(qRaw.playlistSurahs)
        ? Array.from(
            new Set(
              qRaw.playlistSurahs
                .filter((n): n is number => typeof n === 'number' && Number.isFinite(n))
                .map((n) => clampSurahNumber(n))
            )
          )
        : [],
    },
    companionState: {
      profile,
      memory,
      memorizedAsmaIds: Array.isArray(compRaw.memorizedAsmaIds)
        ? Array.from(
            new Set(
              compRaw.memorizedAsmaIds.filter(
                (n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 99
              )
            )
          )
        : [],
      aiConsentGranted: Boolean(compRaw.aiConsentGranted),
      aiConsentUpdatedAt:
        typeof compRaw.aiConsentUpdatedAt === 'number' ? compRaw.aiConsentUpdatedAt : undefined,
    },
    preferences: {
      location: validLoc,
      calcMethod:
        prefRaw.calcMethod === 'egypt' ||
        prefRaw.calcMethod === 'mwl' ||
        prefRaw.calcMethod === 'isna' ||
        prefRaw.calcMethod === 'umm_al_qura' ||
        prefRaw.calcMethod === 'karachi'
          ? prefRaw.calcMethod
          : 'egypt',
      asrMethod: prefRaw.asrMethod === 'hanafi' ? 'hanafi' : 'shafi',
      notifications: prefRaw.notifications
        ? sanitizePrayerNotificationSettings(prefRaw.notifications)
        : createDefaultPrayerNotificationSettings(),
      tone:
        prefRaw.tone === 'calm' ||
        prefRaw.tone === 'serious' ||
        prefRaw.tone === 'firm' ||
        prefRaw.tone === 'witty'
          ? prefRaw.tone
          : profile.companionTone,
    },
    worshipCenter: hydrateWorshipCenterState(
      obj.worshipCenter,
      obj.dailyLogs as Record<string, unknown>
    ),
  };

  // Final check of snapshot integrity after hydration
  const snapIntegrity = verifyStoreSnapshotsIntegrity(hydrated.originalPlanSnapshots);
  if (!snapIntegrity.valid) {
    return {
      valid: false,
      errors: Object.values(snapIntegrity.reasons),
      hydrated: null,
    };
  }

  return { valid: true, errors: [], hydrated };
}

function hydrateWorshipCenterState(
  raw: unknown,
  rawDailyLogs: Record<string, unknown>
): WorshipCenterStoreState {
  const defaults = createDefaultWorshipCenterState();
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};

  // Merge legacy per-date azkarFavorites cleanly into cross-date worshipCenter.azkarFavorites
  const favSet = new Set<string>(
    Array.isArray(obj.azkarFavorites)
      ? obj.azkarFavorites.filter((x): x is string => typeof x === 'string')
      : []
  );
  for (const entryRaw of Object.values(rawDailyLogs)) {
    if (!entryRaw || typeof entryRaw !== 'object') continue;
    const legacyFavs = (entryRaw as Record<string, unknown>).azkarFavorites;
    if (Array.isArray(legacyFavs)) {
      for (const f of legacyFavs) {
        if (typeof f === 'string') favSet.add(f);
      }
    }
  }

  // Merge built-in Nawafil defaults with any saved/custom definitions
  let customNawafil = defaults.customNawafil;
  if (Array.isArray(obj.customNawafil) && obj.customNawafil.length > 0) {
    const validCustom: CustomNafilDefinition[] = [];
    const seenIds = new Set<string>();
    for (const item of obj.customNawafil) {
      if (!item || typeof item !== 'object') continue;
      const r = item as Record<string, unknown>;
      if (typeof r.id !== 'string' || !r.id.trim() || typeof r.title !== 'string' || !r.title.trim()) {
        continue;
      }
      if (seenIds.has(r.id)) continue;
      seenIds.add(r.id);
      const kind =
        r.kind === 'duha' || r.kind === 'witr' || r.kind === 'general' || r.kind === 'custom'
          ? r.kind
          : 'custom';
      validCustom.push({
        id: r.id,
        title: r.title,
        description: typeof r.description === 'string' ? r.description : undefined,
        kind,
        targetCount:
          typeof r.targetCount === 'number' && Number.isFinite(r.targetCount) && r.targetCount >= 1
            ? Math.round(r.targetCount)
            : undefined,
        unitLabel: typeof r.unitLabel === 'string' ? r.unitLabel : undefined,
        archived: Boolean(r.archived),
        isBuiltIn: Boolean(r.isBuiltIn),
        createdAt: typeof r.createdAt === 'number' ? r.createdAt : 0,
        updatedAt: typeof r.updatedAt === 'number' ? r.updatedAt : 0,
      });
    }
    for (const builtin of BUILTIN_NAWAFIL_DEFAULTS) {
      if (!seenIds.has(builtin.id)) {
        validCustom.unshift({ ...builtin });
      }
    }
    customNawafil = validCustom;
  }

  const tasbihCustomTargets: Record<string, number> = {};
  if (obj.tasbihCustomTargets && typeof obj.tasbihCustomTargets === 'object') {
    for (const [k, v] of Object.entries(obj.tasbihCustomTargets as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 1) {
        tasbihCustomTargets[k] = Math.round(v);
      }
    }
  }

  const activeTasbihSessionCounts: Record<string, number> = {};
  if (obj.activeTasbihSessionCounts && typeof obj.activeTasbihSessionCounts === 'object') {
    for (const [k, v] of Object.entries(
      obj.activeTasbihSessionCounts as Record<string, unknown>
    )) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        activeTasbihSessionCounts[k] = Math.round(v);
      }
    }
  }

  const tasbihSessions: TasbihSessionRecord[] = Array.isArray(obj.tasbihSessions)
    ? obj.tasbihSessions.filter(
        (s): s is TasbihSessionRecord =>
          Boolean(s && typeof s === 'object' && typeof (s as TasbihSessionRecord).id === 'string')
      )
    : [];

  const qiyamSessions: QiyamSessionRecord[] = Array.isArray(obj.qiyamSessions)
    ? obj.qiyamSessions.filter((s): s is QiyamSessionRecord => {
        if (!s || typeof s !== 'object') return false;
        const r = s as QiyamSessionRecord;
        return (
          typeof r.id === 'string' &&
          typeof r.referenceNightKey === 'string' &&
          typeof r.startedAtMs === 'number' &&
          typeof r.endedAtMs === 'number' &&
          r.endedAtMs > r.startedAtMs
        );
      })
    : [];

  const quranMemorizationPlans: QuranMemorizationPlan[] = Array.isArray(obj.quranMemorizationPlans)
    ? obj.quranMemorizationPlans.filter((p): p is QuranMemorizationPlan => {
        if (!p || typeof p !== 'object') return false;
        const r = p as QuranMemorizationPlan;
        return (
          typeof r.id === 'string' &&
          validateAyahRange(r.surahNumber, r.startAyah, r.endAyah).valid
        );
      })
    : [];

  const quranRevisionPlans: QuranRevisionPlan[] = Array.isArray(obj.quranRevisionPlans)
    ? obj.quranRevisionPlans.filter((p): p is QuranRevisionPlan => {
        if (!p || typeof p !== 'object') return false;
        const r = p as QuranRevisionPlan;
        return (
          typeof r.id === 'string' &&
          validateAyahRange(r.surahNumber, r.startAyah, r.endAyah).valid
        );
      })
    : [];

  const quranLearningSessions: QuranLearningSession[] = Array.isArray(obj.quranLearningSessions)
    ? obj.quranLearningSessions.filter((s): s is QuranLearningSession => {
        if (!s || typeof s !== 'object') return false;
        const r = s as QuranLearningSession;
        return (
          typeof r.id === 'string' &&
          validateAyahRange(r.surahNumber, r.startAyah, r.endAyah).valid
        );
      })
    : [];

  const favoriteAsmaIds: number[] = Array.isArray(obj.favoriteAsmaIds)
    ? Array.from(
        new Set(
          obj.favoriteAsmaIds.filter(
            (n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 99
          )
        )
      ).sort((a, b) => a - b)
    : [];

  return {
    customNawafil,
    azkarFavorites: Array.from(favSet),
    tasbihCustomTargets,
    activeTasbihSessionCounts,
    tasbihSessions,
    qiyamSessions,
    quranMemorizationPlans,
    quranRevisionPlans,
    quranLearningSessions,
    favoriteAsmaIds,
  };
}

function hydrateDailyLogs(rawLogs: Record<string, unknown>): Record<string, DailyLogEntry> {
  const result: Record<string, DailyLogEntry> = {};
  for (const [dateKey, entryRaw] of Object.entries(rawLogs)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !entryRaw || typeof entryRaw !== 'object') {
      continue;
    }
    const obj = entryRaw as Record<string, unknown>;
    const defaults = createDefaultDailyLogEntry(dateKey);
    const prayersRaw =
      obj.prayersCompleted && typeof obj.prayersCompleted === 'object'
        ? (obj.prayersCompleted as Record<string, unknown>)
        : {};
    const prayersCompleted: Record<PrayerId, boolean> = {
      ...createEmptyCompletedPrayers(),
      fajr: Boolean(prayersRaw.fajr),
      dhuhr: Boolean(prayersRaw.dhuhr),
      asr: Boolean(prayersRaw.asr),
      maghrib: Boolean(prayersRaw.maghrib),
      isha: Boolean(prayersRaw.isha),
    };
    const optRaw =
      obj.optionalWorship && typeof obj.optionalWorship === 'object'
        ? (obj.optionalWorship as Record<string, unknown>)
        : {};
    const baseWorship = sanitizeDailyWorshipProgress(optRaw);

    const nawafilLogs: Record<string, NafilDayRecord> = {};
    if (optRaw.nawafilLogs && typeof optRaw.nawafilLogs === 'object') {
      for (const [nid, nrec] of Object.entries(optRaw.nawafilLogs as Record<string, unknown>)) {
        if (!nrec || typeof nrec !== 'object') continue;
        const nr = nrec as Record<string, unknown>;
        nawafilLogs[nid] = {
          completed: Boolean(nr.completed),
          ...(typeof nr.count === 'number' && Number.isFinite(nr.count)
            ? { count: Math.max(0, Math.round(nr.count)) }
            : {}),
          ...(typeof nr.note === 'string' && nr.note.trim() ? { note: nr.note.trim() } : {}),
          updatedAt: typeof nr.updatedAt === 'number' ? nr.updatedAt : 0,
        };
      }
    }

    let fasting: FastingRecord | undefined;
    if (obj.fasting && typeof obj.fasting === 'object') {
      const fr = obj.fasting as Record<string, unknown>;
      const cat =
        fr.category === 'ramadan' || fr.category === 'voluntary' || fr.category === 'custom'
          ? fr.category
          : 'voluntary';
      const st =
        fr.status === 'completed' ||
        fr.status === 'excused_or_not_observed' ||
        fr.status === 'planned'
          ? fr.status
          : 'planned';
      fasting = {
        dateKey,
        category: cat,
        ...(typeof fr.customCategoryLabel === 'string' && fr.customCategoryLabel.trim()
          ? { customCategoryLabel: fr.customCategoryLabel.trim() }
          : {}),
        status: st,
        ...(typeof fr.note === 'string' && fr.note.trim() ? { note: fr.note.trim() } : {}),
        updatedAt: typeof fr.updatedAt === 'number' ? fr.updatedAt : 0,
      };
    }

    result[dateKey] = {
      dateKey,
      prayersCompleted,
      optionalWorship: {
        ...baseWorship,
        rawatibCompleted:
          optRaw.rawatibCompleted && typeof optRaw.rawatibCompleted === 'object'
            ? (optRaw.rawatibCompleted as Record<string, boolean>)
            : {},
        duhaDone: Boolean(optRaw.duhaDone),
        witrDone: Boolean(optRaw.witrDone),
        qiyamDone: Boolean(optRaw.qiyamDone),
        tasbihByDhikr:
          optRaw.tasbihByDhikr && typeof optRaw.tasbihByDhikr === 'object'
            ? (optRaw.tasbihByDhikr as Record<string, number>)
            : {},
        nawafilLogs,
      },
      azkarProgress:
        obj.azkarProgress && typeof obj.azkarProgress === 'object'
          ? (obj.azkarProgress as Record<string, number>)
          : {},
      azkarFavorites: Array.isArray(obj.azkarFavorites)
        ? obj.azkarFavorites.filter((x): x is string => typeof x === 'string')
        : [],
      ...(fasting ? { fasting } : {}),
      dailyPlan:
        obj.dailyPlan && typeof obj.dailyPlan === 'object'
          ? (obj.dailyPlan as CompanionDailyPlan)
          : undefined,
      dismissedCheckIns: Array.isArray(obj.dismissedCheckIns)
        ? obj.dismissedCheckIns.filter((x): x is string => typeof x === 'string')
        : defaults.dismissedCheckIns,
      proposalDecisions:
        obj.proposalDecisions && typeof obj.proposalDecisions === 'object'
          ? (obj.proposalDecisions as Record<string, ProposalDecisionRecord>)
          : {},
      alertedKeys: Array.isArray(obj.alertedKeys)
        ? obj.alertedKeys.filter((x): x is string => typeof x === 'string')
        : [],
    };
  }
  return result;
}
