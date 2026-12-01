import {
  CompanionLearnedMemory,
  CompanionProfile,
  CompanionTone,
  createDefaultCompanionMemory,
  createDefaultCompanionProfile,
  PlanCircumstance,
  ProposalDecisionRecord,
} from './companionProfile';
import { CompanionDailyPlan } from './companionPlanner';
import {
  DailyWorshipProgress,
  createDefaultDailyWorshipProgress,
} from './dailyWorshipProgress';
import {
  DailyTask,
  TaskCategory,
  TaskPriority,
  createEmptyCompletedPrayers,
} from './dayFlowLogic';
import {
  PrayerNotificationSettings,
  createDefaultPrayerNotificationSettings,
} from './prayerNotifications';
import {
  AsrJuristicMethod,
  CalculationMethodId,
  PrayerId,
  PrayerLocationConfig,
} from './prayerTimes';
import { DEFAULT_RECITER_ID } from './quranVersesDb';

export const STORE_V2_KEY = 'dayflow_store_v2';
export const MIGRATION_META_KEY = 'dayflow_migration_meta_v2';
export const V1_BACKUP_PREFIX = 'dayflow_v1_backup_';
export const SYNC_CHANNEL_NAME = 'dayflow_sync_v2';
export const WRITE_LOCK_KEY = 'dayflow_store_lock_v2';

export const ALL_V1_STATIC_KEYS = [
  'dayflow_city_v1',
  'dayflow_location_v1',
  'dayflow_calc_method_v1',
  'dayflow_asr_method_v1',
  'dayflow_reciter_v1',
  'dayflow_tasks_v1',
  'dayflow_tasbih_v1',
  'dayflow_memorized_asma_v1',
  'dayflow_companion_profile_v1',
  'dayflow_companion_memory_v1',
  'dayflow_prayer_notif_settings_v1',
] as const;

export const ALL_V1_PREFIXES = [
  'dayflow_prayers_v1_',
  'dayflow_rawatib_v1_',
  'dayflow_daily_worship_v1_',
  'dayflow_companion_plan_v1_',
  'dayflow_companion_dismissed_v1_',
  'dayflow_companion_proposal_decisions_v1_',
  'dayflow_alerted_keys_v1_',
] as const;

/**
 * Verified AI architecture policy constants (Phase 4 execution contract; disabled in Phase 1).
 * Pricing benchmarks verified against official Gemini Developer API documentation.
 */
export const AI_ARCHITECTURE_POLICY = {
  aiEnabledInCurrentPhase: false,
  anonymousSessionIsNotUserIdentity: true,
  requireExplicitUserConsent: true,
  freeTierSuitableForCommercial: false,
  models: {
    primary: {
      id: 'gemini-4-hydrogen',
      tier: 'standard-flash',
      inputUsdPer1M: 1.5,
      outputUsdPer1MIncludingThinking: 7.5,
      implicitCachingUsdPer1M: 0.075,
      enabledByDefault: true,
    },
    economyFallback: {
      id: 'gemini-3.5-flash-lite',
      tier: 'flash-lite',
      inputUsdPer1M: 0.3,
      outputUsdPer1MIncludingThinking: 2.5,
      cachingUsdPer1M: 0.03,
      enabledByDefault: true,
    },
    complexReasoningDisabled: {
      id: 'gemini-4-neon',
      tier: 'paid-pro',
      enabledByDefault: false,
      disabledReason: 'Keep disabled unless explicitly enabled later with dedicated paid billing gate.',
    },
  },
  budgetGuardrails: {
    projectMonthlyHardCapUsd: 25,
    autoShutdownOnBudgetReached: true,
    maxRequestsPerMinutePerIp: 10,
    maxRequestsPerDayPerSession: 20,
    maxPayloadBytes: 32 * 1024,
  },
} as const;

export type TaskOrigin = 'original_plan' | 'recovery_plan' | 'standalone';

export interface UnifiedTask extends DailyTask {
  origin: TaskOrigin;
  goalId?: string;
  milestoneId?: string;
  recoveryPlanId?: string;
  sourceMissedTaskId?: string;
  postponeCount: number;
  originalDueDate?: string;
  deleted?: boolean;
}

export type GoalEscalationLevel = 'normal' | 'repeated' | 'high';
export type GoalStatus = 'draft' | 'active' | 'paused' | 'completed' | 'archived';

export interface GoalMilestone {
  id: string;
  title: string;
  order: number;
  targetDate?: string;
  dependencyIds: string[];
  completed: boolean;
}

export interface GoalPhase {
  id: string;
  title: string;
  order: number;
  milestones: GoalMilestone[];
}

export interface GoalReferenceItem {
  id: string;
  title: string;
  sourceKind: 'user_document' | 'verified_fact' | 'planning_estimate';
  excerpt: string;
}

export interface GoalPlan {
  id: string;
  title: string;
  description: string;
  domainId: string;
  deadline?: string;
  priority: TaskPriority;
  escalationLevel: GoalEscalationLevel;
  status: GoalStatus;
  createdAt: number;
  approvedAt?: number;
  phases: GoalPhase[];
  risks: string[];
  assumptions: string[];
  references: GoalReferenceItem[];
}

export interface OriginalSnapshotTask {
  readonly id: string;
  readonly title: string;
  readonly category: TaskCategory;
  readonly priority: TaskPriority;
  readonly dueDate: string;
  readonly targetTime: string;
  readonly durationMinutes?: number;
  readonly milestoneId?: string;
}

export interface OriginalPlanSnapshot {
  readonly goalId: string;
  readonly title: string;
  readonly deadline?: string;
  readonly approvedAt: number;
  readonly phases: readonly GoalPhase[];
  readonly originalTasks: readonly OriginalSnapshotTask[];
  /**
   * Canonical deterministic structural checksum protecting against accidental
   * mutation, hydration bugs, and storage corruption. Not cryptographic tamper-resistance
   * against client DevTools edits without a server-side private signature.
   */
  readonly integrityDigest: string;
  readonly integrityKind: 'structural_checksum';
}

export type RecoveryPlanStatus =
  | 'proposed'
  | 'approved'
  | 'applied'
  | 'apply_failed'
  | 'rejected';

export interface ProposedRecoveryTask {
  id: string;
  title: string;
  category: TaskCategory;
  priority: TaskPriority;
  dueDate: string;
  targetTime: string;
  durationMinutes: number;
  notes: string;
  sourceMissedTaskId?: string;
}

export interface ProposedTaskReschedule {
  taskId: string;
  newDueDate: string;
  newTargetTime: string;
  reason: string;
}

export interface RecoveryPlan {
  id: string;
  goalId: string;
  status: RecoveryPlanStatus;
  createdAt: number;
  approvedAt?: number;
  appliedAt?: number;
  rejectedAt?: number;
  failedAt?: number;
  errorDetail?: string;
  triggerReason: string;
  proposedTasks: ProposedRecoveryTask[];
  proposedReschedules: ProposedTaskReschedule[];
}

export type ExecutionEventType =
  | 'task_created'
  | 'task_completed'
  | 'task_uncompleted'
  | 'task_in_progress'
  | 'task_postponed'
  | 'task_missed'
  | 'task_deleted'
  | 'goal_approved'
  | 'recovery_proposed'
  | 'recovery_approved'
  | 'recovery_applied'
  | 'recovery_apply_failed'
  | 'recovery_rejected'
  | 'prayer_confirmed'
  | 'prayer_unconfirmed';

export interface ExecutionEvent {
  readonly id: string;
  readonly seq: number;
  readonly timestamp: number;
  readonly dateKey: string;
  readonly entityType: 'task' | 'goal' | 'recovery' | 'prayer';
  readonly entityId: string;
  readonly eventType: ExecutionEventType;
  readonly note?: string;
}

// ============================================================================
// Phase 3 — Unified Worship & Spirituality Center Types
// ============================================================================

export type CustomNafilKind = 'duha' | 'witr' | 'general' | 'custom';

export interface CustomNafilDefinition {
  id: string;
  title: string;
  description?: string;
  kind: CustomNafilKind;
  targetCount?: number;
  unitLabel?: string;
  archived: boolean;
  isBuiltIn?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface NafilDayRecord {
  completed: boolean;
  count?: number;
  note?: string;
  updatedAt: number;
}

export type FastingCategory = 'ramadan' | 'voluntary' | 'custom';
export type FastingStatus = 'completed' | 'excused_or_not_observed' | 'planned';

export interface FastingRecord {
  dateKey: string;
  category: FastingCategory;
  customCategoryLabel?: string;
  status: FastingStatus;
  note?: string;
  updatedAt: number;
}

export interface TasbihSessionRecord {
  id: string;
  dateKey: string;
  dhikrId: string;
  count: number;
  target: number;
  completedCycles: number;
  startedAt: number;
  endedAt: number;
}

export type QiyamWorshipType = 'qiyam' | 'tahajjud' | 'shafa' | 'witr' | 'general';

export interface LinkedQuranReference {
  surahNumber: number;
  startAyah?: number;
  endAyah?: number;
}

export interface QiyamSessionRecord {
  id: string;
  referenceNightKey: string;
  type: QiyamWorshipType;
  startedAtMs: number;
  endedAtMs: number;
  durationMinutes: number;
  rakaat: number;
  notes?: string;
  linkedQuranRef?: LinkedQuranReference;
  createdAt: number;
  updatedAt: number;
}

export interface QuranMemorizedRange {
  startAyah: number;
  endAyah: number;
  markedAt: number;
}

export interface QuranMemorizationPlan {
  id: string;
  surahNumber: number;
  startAyah: number;
  endAyah: number;
  dailyAyahTarget: number;
  /** Days of week 0 (Sun)..6 (Sat) */
  preferredDays: number[];
  memorizedRanges: QuranMemorizedRange[];
  notes?: string;
  archived: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface QuranRevisionPlan {
  id: string;
  surahNumber: number;
  startAyah: number;
  endAyah: number;
  recurringTargetLabel: string;
  frequencyDays: number;
  notes?: string;
  archived: boolean;
  createdAt: number;
  updatedAt: number;
}

export type QuranQualityScore = 1 | 2 | 3 | 4 | 5;

export interface QuranLearningSession {
  id: string;
  planId: string;
  planKind: 'memorization' | 'revision';
  dateKey: string;
  surahNumber: number;
  startAyah: number;
  endAyah: number;
  durationMinutes: number;
  qualityScore: QuranQualityScore;
  notes?: string;
  createdAt: number;
  updatedAt: number;
}

export interface WorshipCenterStoreState {
  customNawafil: CustomNafilDefinition[];
  /** Cross-date persistent Azkar & Dua favorites */
  azkarFavorites: string[];
  /** Custom target counts per Tasbih dhikrId */
  tasbihCustomTargets: Record<string, number>;
  /** Active Tasbih session counter per dhikrId */
  activeTasbihSessionCounts: Record<string, number>;
  /** Historical Tasbih sessions explicitly saved by the user */
  tasbihSessions: TasbihSessionRecord[];
  /** Qiyam and night worship sessions keyed/grouped by referenceNightKey */
  qiyamSessions: QiyamSessionRecord[];
  /** Quran memorization plans */
  quranMemorizationPlans: QuranMemorizationPlan[];
  /** Quran revision plans */
  quranRevisionPlans: QuranRevisionPlan[];
  /** Completed memorization/revision learning sessions */
  quranLearningSessions: QuranLearningSession[];
  /** Persistent favorite Asma Allah Al-Husna numbers (1..99) */
  favoriteAsmaIds: number[];
}

export const BUILTIN_NAWAFIL_DEFAULTS: CustomNafilDefinition[] = [
  {
    id: 'nafil-duha',
    title: 'صلاة الضحى',
    description: 'من بعد الشروق بربع ساعة حتى قبيل الظهر (ركعتان فأكثر)',
    kind: 'duha',
    targetCount: 2,
    unitLabel: 'ركعة',
    archived: false,
    isBuiltIn: true,
    createdAt: 0,
    updatedAt: 0,
  },
  {
    id: 'nafil-witr',
    title: 'صلاة الوتر',
    description: 'ختام صلاة الليل بركعة أو ثلاث ركعات فأكثر',
    kind: 'witr',
    targetCount: 1,
    unitLabel: 'ركعة',
    archived: false,
    isBuiltIn: true,
    createdAt: 0,
    updatedAt: 0,
  },
  {
    id: 'nafil-general',
    title: 'نافلة مطلقة',
    description: 'صلاة تطوع اختيارية في الأوقات المأذون فيها',
    kind: 'general',
    targetCount: 2,
    unitLabel: 'ركعة',
    archived: false,
    isBuiltIn: true,
    createdAt: 0,
    updatedAt: 0,
  },
];

export function createDefaultWorshipCenterState(): WorshipCenterStoreState {
  return {
    customNawafil: BUILTIN_NAWAFIL_DEFAULTS.map((item) => ({ ...item })),
    azkarFavorites: [],
    tasbihCustomTargets: {},
    activeTasbihSessionCounts: {},
    tasbihSessions: [],
    qiyamSessions: [],
    quranMemorizationPlans: [],
    quranRevisionPlans: [],
    quranLearningSessions: [],
    favoriteAsmaIds: [],
  };
}

export interface OptionalWorshipDayState extends DailyWorshipProgress {
  rawatibCompleted: Record<string, boolean>;
  duhaDone: boolean;
  witrDone: boolean;
  qiyamDone: boolean;
  tasbihByDhikr: Record<string, number>;
  nawafilLogs?: Record<string, NafilDayRecord>;
}

export interface DailyLogEntry {
  dateKey: string;
  prayersCompleted: Record<PrayerId, boolean>;
  optionalWorship: OptionalWorshipDayState;
  azkarProgress: Record<string, number>;
  azkarFavorites: string[];
  fasting?: FastingRecord;
  dailyPlan?: CompanionDailyPlan;
  dismissedCheckIns: string[];
  proposalDecisions: Record<string, ProposalDecisionRecord>;
  alertedKeys: string[];
}

export interface QuranAudioStateV2 {
  reciterId: string;
  moshafId?: number;
  surahNumber?: number;
  positionSeconds: number;
  volume: number;
  playbackMode: 'ayah' | 'surah' | 'playlist';
  playlistSurahs: number[];
}

export interface CompanionStoreStateV2 {
  profile: CompanionProfile;
  memory: CompanionLearnedMemory;
  memorizedAsmaIds: number[];
  aiConsentGranted: boolean;
  aiConsentUpdatedAt?: number;
}

export interface PreferencesStateV2 {
  location: PrayerLocationConfig;
  calcMethod: CalculationMethodId;
  asrMethod: AsrJuristicMethod;
  notifications: PrayerNotificationSettings;
  tone: CompanionTone;
}

export interface DayFlowStoreV2 {
  schemaVersion: 2;
  revision: number;
  updatedAt: number;
  lastWriterTabId: string;
  /** Cumulative totals preserved cleanly from v1 tasbih storage */
  globalTasbihTotals: Record<string, number>;
  goals: Record<string, GoalPlan>;
  originalPlanSnapshots: Record<string, OriginalPlanSnapshot>;
  tasksById: Record<string, UnifiedTask>;
  taskOrder: string[];
  recoveryPlans: Record<string, RecoveryPlan>;
  executionHistory: ExecutionEvent[];
  dailyLogs: Record<string, DailyLogEntry>;
  quranAudio: QuranAudioStateV2;
  companionState: CompanionStoreStateV2;
  preferences: PreferencesStateV2;
  worshipCenter?: WorshipCenterStoreState;
}

export type MigrationStatus = 'pending' | 'in_progress' | 'completed' | 'failed';

export interface MigrationMetaV2 {
  schemaVersion: 2;
  status: MigrationStatus;
  mode?: 'migrated_from_v1' | 'fresh_install' | 'already_migrated';
  startedAt: number;
  completedAt?: number;
  backupKey?: string;
  backupChecksum?: string;
  migratedV1Keys: string[];
  migratedTaskIdMap: Record<string, string>;
  lastError?: string;
}

export interface V1BackupPayload {
  schemaVersion: 1;
  createdAt: number;
  keyCount: number;
  checksum: string;
  entries: Record<string, string>;
}

export function createDefaultOptionalWorshipDayState(): OptionalWorshipDayState {
  return {
    ...createDefaultDailyWorshipProgress(),
    rawatibCompleted: {},
    duhaDone: false,
    witrDone: false,
    qiyamDone: false,
    tasbihByDhikr: {},
    nawafilLogs: {},
  };
}

export function createDefaultDailyLogEntry(dateKey: string): DailyLogEntry {
  return {
    dateKey,
    prayersCompleted: createEmptyCompletedPrayers(),
    optionalWorship: createDefaultOptionalWorshipDayState(),
    azkarProgress: {},
    azkarFavorites: [],
    dismissedCheckIns: [],
    proposalDecisions: {},
    alertedKeys: [],
  };
}

export function createEmptyStoreV2(
  todayDateKey: string,
  options?: {
    tabId?: string;
    nowMs?: number;
    seedInitialTasks?: boolean;
  }
): DayFlowStoreV2 {
  const nowMs = options?.nowMs ?? Date.now();
  const profile = createDefaultCompanionProfile();
  const memory = createDefaultCompanionMemory();

  return {
    schemaVersion: 2,
    revision: 1,
    updatedAt: nowMs,
    lastWriterTabId: options?.tabId ?? 'tab-init',
    globalTasbihTotals: {},
    goals: {},
    originalPlanSnapshots: {},
    tasksById: {},
    taskOrder: [],
    recoveryPlans: {},
    executionHistory: [],
    dailyLogs: {
      [todayDateKey]: createDefaultDailyLogEntry(todayDateKey),
    },
    quranAudio: {
      reciterId: DEFAULT_RECITER_ID,
      positionSeconds: 0,
      volume: 1,
      playbackMode: 'ayah',
      playlistSurahs: [],
    },
    companionState: {
      profile,
      memory,
      memorizedAsmaIds: [],
      aiConsentGranted: false,
    },
    preferences: {
      location: { mode: 'city', cityId: 'cairo' },
      calcMethod: 'egypt',
      asrMethod: 'shafi',
      notifications: createDefaultPrayerNotificationSettings(),
      tone: profile.companionTone,
    },
    worshipCenter: createDefaultWorshipCenterState(),
  };
}

export function getLastCircumstanceFromStore(store: DayFlowStoreV2): PlanCircumstance {
  return store.companionState.memory.lastCircumstance;
}
