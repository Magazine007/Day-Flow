import { TaskCategory } from './dayFlowLogic';

export type EnergyPeakPeriod = 'morning' | 'afternoon' | 'evening';
export type PlanCircumstance = 'normal' | 'busy' | 'low_energy' | 'late_start';
export type CompanionTone = 'calm' | 'serious' | 'firm' | 'witty';
export type ProposalDecisionStatus = 'pending' | 'accepted' | 'rejected';

export interface ProposalDecisionRecord {
  decision: ProposalDecisionStatus;
  editedTime?: string;
}

export interface WorkWindow {
  id: string;
  label: string;
  startTime: string;
  endTime: string;
  active: boolean;
}

export interface RecurringCommitment {
  id: string;
  title: string;
  preferredTime: string;
  durationMinutes: number;
  category: TaskCategory;
  enabled: boolean;
}

export interface WorshipGoalPrefs {
  dailyQuranPages: number;
  dailyRawatibTarget: number;
  morningEveningAzkar: boolean;
  quranHifzEnabled: boolean;
  quranHifzTime: string;
  quranHifzDurationMinutes: number;
  quranReviewTime: string;
  quranReviewDurationMinutes: number;
}

export interface ReminderPreferences {
  enabled: boolean;
  quietStart: string;
  quietEnd: string;
  checkInGapMinutes: number;
  snoozedUntilMs: number | null;
}

export interface CompanionProfile {
  wakeTime: string;
  sleepTime: string;
  energyPeak: EnergyPeakPeriod;
  companionTone: CompanionTone;
  maxDeepTasksPerDay: number;
  restMinutesPerBlock: number;
  workWindows: WorkWindow[];
  recurringCommitments: RecurringCommitment[];
  dailyGoals: string[];
  weeklyGoals: string[];
  worshipGoals: WorshipGoalPrefs;
  reminderPrefs: ReminderPreferences;
  setupStepCompleted: number;
}

export interface CompanionLearnedMemory {
  slotScores: Record<EnergyPeakPeriod, number>;
  deferCount: number;
  acceptedPlansCount: number;
  editedSlotsCount: number;
  lastCircumstance: PlanCircumstance;
  taskDurationOverrides: Record<string, number>;
}

export const COMPANION_STORAGE_KEYS = {
  profile: 'dayflow_companion_profile_v1',
  memory: 'dayflow_companion_memory_v1',
  planPrefix: 'dayflow_companion_plan_v1_',
  dismissedPrefix: 'dayflow_companion_dismissed_v1_',
  proposalDecisionsPrefix: 'dayflow_companion_proposal_decisions_v1_',
} as const;

export const CIRCUMSTANCE_LABELS_AR: Record<PlanCircumstance, string> = {
  normal: 'يوم متوازن',
  busy: 'يوم مزدحم',
  low_energy: 'طاقة منخفضة',
  late_start: 'بداية متأخرة',
};

export const ENERGY_PEAK_LABELS_AR: Record<EnergyPeakPeriod, string> = {
  morning: 'الصباح (بعد الفجر والضحى)',
  afternoon: 'الظهيرة والعصر',
  evening: 'المساء والليل',
};

export const COMPANION_TONE_LABELS_AR: Record<CompanionTone, string> = {
  calm: 'هادئ ومتفهّم',
  serious: 'جاد وعملي',
  firm: 'حازم ومنظّم',
  witty: 'خفيف ولطيف',
};

export function parseTime24ToMinutes(hhmm: string): number | null {
  if (typeof hhmm !== 'string') return null;
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return null;
  }
  return h * 60 + m;
}

export function minutesToTime24(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function getTimeSlotForMinutes(totalMinutes: number): EnergyPeakPeriod {
  if (totalMinutes < 12 * 60) return 'morning';
  if (totalMinutes < 17 * 60) return 'afternoon';
  return 'evening';
}

export function createDefaultCompanionProfile(): CompanionProfile {
  return {
    wakeTime: '05:00',
    sleepTime: '23:00',
    energyPeak: 'morning',
    companionTone: 'calm',
    maxDeepTasksPerDay: 4,
    restMinutesPerBlock: 15,
    workWindows: [
      {
        id: 'work-main',
        label: 'فترة العمل أو الدراسة الأساسية',
        startTime: '09:00',
        endTime: '15:00',
        active: true,
      },
    ],
    recurringCommitments: [
      {
        id: 'rec-quran',
        title: 'ورد القرآن اليومي',
        preferredTime: '06:15',
        durationMinutes: 20,
        category: 'prayer',
        enabled: true,
      },
      {
        id: 'rec-walk',
        title: 'حركة ومشي خفيف لتنشيط الجسم',
        preferredTime: '17:00',
        durationMinutes: 25,
        category: 'general',
        enabled: false,
      },
    ],
    dailyGoals: ['إنجاز أهم مهمتين بتركيز هادئ'],
    weeklyGoals: ['الثبات على ورد القرآن والرواتب'],
    worshipGoals: {
      dailyQuranPages: 2,
      dailyRawatibTarget: 5,
      morningEveningAzkar: true,
      quranHifzEnabled: true,
      quranHifzTime: '07:00',
      quranHifzDurationMinutes: 20,
      quranReviewTime: '19:45',
      quranReviewDurationMinutes: 15,
    },
    reminderPrefs: {
      enabled: true,
      quietStart: '23:00',
      quietEnd: '04:30',
      checkInGapMinutes: 60,
      snoozedUntilMs: null,
    },
    setupStepCompleted: 0,
  };
}

export function createDefaultCompanionMemory(): CompanionLearnedMemory {
  return {
    slotScores: {
      morning: 2,
      afternoon: 1,
      evening: 1,
    },
    deferCount: 0,
    acceptedPlansCount: 0,
    editedSlotsCount: 0,
    lastCircumstance: 'normal',
    taskDurationOverrides: {},
  };
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, Math.round(value)));
}

function sanitizeTimeString(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  return parseTime24ToMinutes(value) !== null ? minutesToTime24(parseTime24ToMinutes(value)!) : fallback;
}

function sanitizeStringList(value: unknown, fallback: string[], maxItems = 8): string[] {
  if (!Array.isArray(value)) return fallback;
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter((item) => item.length > 0 && item.length <= 120)
    .slice(0, maxItems);
}

export function sanitizeCompanionProfile(raw: unknown): CompanionProfile {
  const defaults = createDefaultCompanionProfile();
  if (!raw || typeof raw !== 'object') return defaults;
  const obj = raw as Record<string, unknown>;

  const wakeTime = sanitizeTimeString(obj.wakeTime, defaults.wakeTime);
  const sleepTime = sanitizeTimeString(obj.sleepTime, defaults.sleepTime);

  const wakeMins = parseTime24ToMinutes(wakeTime) ?? 300;
  const sleepMins = parseTime24ToMinutes(sleepTime) ?? 1380;
  const normalizedSleep = sleepMins > wakeMins + 120 ? sleepTime : defaults.sleepTime;

  const energyPeak: EnergyPeakPeriod =
    obj.energyPeak === 'morning' || obj.energyPeak === 'afternoon' || obj.energyPeak === 'evening'
      ? obj.energyPeak
      : defaults.energyPeak;

  const companionTone: CompanionTone =
    obj.companionTone === 'calm' ||
    obj.companionTone === 'serious' ||
    obj.companionTone === 'firm' ||
    obj.companionTone === 'witty'
      ? obj.companionTone
      : defaults.companionTone;

  let workWindows = defaults.workWindows;
  if (Array.isArray(obj.workWindows)) {
    const validWindows: WorkWindow[] = [];
    for (const item of obj.workWindows.slice(0, 4)) {
      if (!item || typeof item !== 'object') continue;
      const w = item as Record<string, unknown>;
      const startTime = sanitizeTimeString(w.startTime, '09:00');
      const endTime = sanitizeTimeString(w.endTime, '15:00');
      const sMin = parseTime24ToMinutes(startTime) ?? 540;
      const eMin = parseTime24ToMinutes(endTime) ?? 900;
      if (eMin <= sMin) continue;
      validWindows.push({
        id: typeof w.id === 'string' && w.id.trim() ? w.id.trim() : `work-${validWindows.length + 1}`,
        label:
          typeof w.label === 'string' && w.label.trim()
            ? w.label.trim().slice(0, 60)
            : 'فترة التزام يومي',
        startTime,
        endTime,
        active: typeof w.active === 'boolean' ? w.active : true,
      });
    }
    workWindows = validWindows.length > 0 ? validWindows : defaults.workWindows;
  }

  let recurringCommitments = defaults.recurringCommitments;
  if (Array.isArray(obj.recurringCommitments)) {
    const validCommitments: RecurringCommitment[] = [];
    for (const item of obj.recurringCommitments.slice(0, 10)) {
      if (!item || typeof item !== 'object') continue;
      const c = item as Record<string, unknown>;
      if (typeof c.title !== 'string' || !c.title.trim()) continue;
      const category: TaskCategory =
        c.category === 'general' || c.category === 'prayer' || c.category === 'goal'
          ? c.category
          : 'general';
      validCommitments.push({
        id: typeof c.id === 'string' && c.id.trim() ? c.id.trim() : `rec-${validCommitments.length + 1}`,
        title: c.title.trim().slice(0, 80),
        preferredTime: sanitizeTimeString(c.preferredTime, '08:00'),
        durationMinutes: clampInt(c.durationMinutes, 10, 120, 25),
        category,
        enabled: typeof c.enabled === 'boolean' ? c.enabled : true,
      });
    }
    recurringCommitments = validCommitments;
  }

  const rawWorship =
    obj.worshipGoals && typeof obj.worshipGoals === 'object'
      ? (obj.worshipGoals as Record<string, unknown>)
      : {};
  const worshipGoals: WorshipGoalPrefs = {
    dailyQuranPages: clampInt(rawWorship.dailyQuranPages, 0, 40, defaults.worshipGoals.dailyQuranPages),
    dailyRawatibTarget: clampInt(
      rawWorship.dailyRawatibTarget,
      0,
      5,
      defaults.worshipGoals.dailyRawatibTarget
    ),
    morningEveningAzkar:
      typeof rawWorship.morningEveningAzkar === 'boolean'
        ? rawWorship.morningEveningAzkar
        : defaults.worshipGoals.morningEveningAzkar,
    quranHifzEnabled:
      typeof rawWorship.quranHifzEnabled === 'boolean'
        ? rawWorship.quranHifzEnabled
        : defaults.worshipGoals.quranHifzEnabled,
    quranHifzTime: sanitizeTimeString(rawWorship.quranHifzTime, defaults.worshipGoals.quranHifzTime),
    quranHifzDurationMinutes: clampInt(
      rawWorship.quranHifzDurationMinutes,
      10,
      90,
      defaults.worshipGoals.quranHifzDurationMinutes
    ),
    quranReviewTime: sanitizeTimeString(
      rawWorship.quranReviewTime,
      defaults.worshipGoals.quranReviewTime
    ),
    quranReviewDurationMinutes: clampInt(
      rawWorship.quranReviewDurationMinutes,
      10,
      90,
      defaults.worshipGoals.quranReviewDurationMinutes
    ),
  };

  const rawReminder =
    obj.reminderPrefs && typeof obj.reminderPrefs === 'object'
      ? (obj.reminderPrefs as Record<string, unknown>)
      : {};
  const reminderPrefs: ReminderPreferences = {
    enabled:
      typeof rawReminder.enabled === 'boolean'
        ? rawReminder.enabled
        : defaults.reminderPrefs.enabled,
    quietStart: sanitizeTimeString(rawReminder.quietStart, defaults.reminderPrefs.quietStart),
    quietEnd: sanitizeTimeString(rawReminder.quietEnd, defaults.reminderPrefs.quietEnd),
    checkInGapMinutes: clampInt(
      rawReminder.checkInGapMinutes,
      15,
      240,
      defaults.reminderPrefs.checkInGapMinutes
    ),
    snoozedUntilMs:
      typeof rawReminder.snoozedUntilMs === 'number' && Number.isFinite(rawReminder.snoozedUntilMs)
        ? rawReminder.snoozedUntilMs
        : null,
  };

  return {
    wakeTime: wakeMins < 1380 ? wakeTime : defaults.wakeTime,
    sleepTime: normalizedSleep,
    energyPeak,
    companionTone,
    maxDeepTasksPerDay: clampInt(obj.maxDeepTasksPerDay, 1, 10, defaults.maxDeepTasksPerDay),
    restMinutesPerBlock: clampInt(obj.restMinutesPerBlock, 5, 60, defaults.restMinutesPerBlock),
    workWindows,
    recurringCommitments,
    dailyGoals: sanitizeStringList(obj.dailyGoals, defaults.dailyGoals),
    weeklyGoals: sanitizeStringList(obj.weeklyGoals, defaults.weeklyGoals),
    worshipGoals,
    reminderPrefs,
    setupStepCompleted: clampInt(obj.setupStepCompleted, 0, 3, defaults.setupStepCompleted),
  };
}

export function sanitizeCompanionMemory(raw: unknown): CompanionLearnedMemory {
  const defaults = createDefaultCompanionMemory();
  if (!raw || typeof raw !== 'object') return defaults;
  const obj = raw as Record<string, unknown>;

  const rawSlots =
    obj.slotScores && typeof obj.slotScores === 'object'
      ? (obj.slotScores as Record<string, unknown>)
      : {};

  const lastCircumstance: PlanCircumstance =
    obj.lastCircumstance === 'normal' ||
    obj.lastCircumstance === 'busy' ||
    obj.lastCircumstance === 'low_energy' ||
    obj.lastCircumstance === 'late_start'
      ? obj.lastCircumstance
      : defaults.lastCircumstance;

  const taskDurationOverrides: Record<string, number> = {};
  if (obj.taskDurationOverrides && typeof obj.taskDurationOverrides === 'object') {
    for (const [key, val] of Object.entries(obj.taskDurationOverrides as Record<string, unknown>)) {
      if (typeof val === 'number' && Number.isFinite(val)) {
        taskDurationOverrides[key.slice(0, 80)] = clampInt(val, 10, 180, 30);
      }
    }
  }

  return {
    slotScores: {
      morning: clampInt(rawSlots.morning, 0, 50, defaults.slotScores.morning),
      afternoon: clampInt(rawSlots.afternoon, 0, 50, defaults.slotScores.afternoon),
      evening: clampInt(rawSlots.evening, 0, 50, defaults.slotScores.evening),
    },
    deferCount: clampInt(obj.deferCount, 0, 500, defaults.deferCount),
    acceptedPlansCount: clampInt(obj.acceptedPlansCount, 0, 500, defaults.acceptedPlansCount),
    editedSlotsCount: clampInt(obj.editedSlotsCount, 0, 500, defaults.editedSlotsCount),
    lastCircumstance,
    taskDurationOverrides,
  };
}

function getSafeStorage(storage?: Storage): Storage | null {
  if (storage) return storage;
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function loadCompanionProfile(storage?: Storage): CompanionProfile {
  const store = getSafeStorage(storage);
  if (!store) return createDefaultCompanionProfile();
  try {
    const raw = store.getItem(COMPANION_STORAGE_KEYS.profile);
    if (!raw) return createDefaultCompanionProfile();
    return sanitizeCompanionProfile(JSON.parse(raw));
  } catch {
    return createDefaultCompanionProfile();
  }
}

export function saveCompanionProfile(profile: CompanionProfile, storage?: Storage): void {
  const store = getSafeStorage(storage);
  if (!store) return;
  try {
    store.setItem(COMPANION_STORAGE_KEYS.profile, JSON.stringify(profile));
  } catch {
    // Ignore storage errors
  }
}

export function loadCompanionMemory(storage?: Storage): CompanionLearnedMemory {
  const store = getSafeStorage(storage);
  if (!store) return createDefaultCompanionMemory();
  try {
    const raw = store.getItem(COMPANION_STORAGE_KEYS.memory);
    if (!raw) return createDefaultCompanionMemory();
    return sanitizeCompanionMemory(JSON.parse(raw));
  } catch {
    return createDefaultCompanionMemory();
  }
}

export function saveCompanionMemory(memory: CompanionLearnedMemory, storage?: Storage): void {
  const store = getSafeStorage(storage);
  if (!store) return;
  try {
    store.setItem(COMPANION_STORAGE_KEYS.memory, JSON.stringify(memory));
  } catch {
    // Ignore storage errors
  }
}

export function loadDismissedCheckIns(dateKey: string, storage?: Storage): string[] {
  const store = getSafeStorage(storage);
  if (!store) return [];
  try {
    const raw = store.getItem(COMPANION_STORAGE_KEYS.dismissedPrefix + dateKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((x): x is string => typeof x === 'string').slice(0, 64);
  } catch {
    return [];
  }
}

export function saveDismissedCheckIns(
  dateKey: string,
  dismissedIds: string[],
  storage?: Storage
): void {
  const store = getSafeStorage(storage);
  if (!store) return;
  try {
    store.setItem(
      COMPANION_STORAGE_KEYS.dismissedPrefix + dateKey,
      JSON.stringify(Array.from(new Set(dismissedIds)).slice(-64))
    );
  } catch {
    // Ignore storage errors
  }
}

export function loadProposalDecisions(
  dateKey: string,
  storage?: Storage
): Record<string, ProposalDecisionRecord> {
  const store = getSafeStorage(storage);
  if (!store) return {};
  try {
    const raw = store.getItem(COMPANION_STORAGE_KEYS.proposalDecisionsPrefix + dateKey);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const clean: Record<string, ProposalDecisionRecord> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (!v || typeof v !== 'object') continue;
      const rec = v as Record<string, unknown>;
      const decision: ProposalDecisionStatus =
        rec.decision === 'accepted' || rec.decision === 'rejected' || rec.decision === 'pending'
          ? rec.decision
          : 'pending';
      const editedTime =
        typeof rec.editedTime === 'string' && parseTime24ToMinutes(rec.editedTime) !== null
          ? rec.editedTime
          : undefined;
      clean[k] = { decision, editedTime };
    }
    return clean;
  } catch {
    return {};
  }
}

export function saveProposalDecisions(
  dateKey: string,
  decisions: Record<string, ProposalDecisionRecord>,
  storage?: Storage
): void {
  const store = getSafeStorage(storage);
  if (!store) return;
  try {
    store.setItem(
      COMPANION_STORAGE_KEYS.proposalDecisionsPrefix + dateKey,
      JSON.stringify(decisions)
    );
  } catch {
    // Ignore storage errors
  }
}
