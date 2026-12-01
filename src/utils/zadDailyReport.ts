import {
  PRIORITY_LABELS_AR,
  TaskPriority,
  addDaysToDateKey,
} from './dayFlowLogic';
import {
  DayFlowStoreV2,
  ExecutionEvent,
  FastingCategory,
  FastingStatus,
  QiyamSessionRecord,
  QuranLearningSession,
  TasbihSessionRecord,
  UnifiedTask,
} from './dayFlowStoreTypes';
import { getSurahByNumber } from './egyptianRecitersDb';
import {
  PrayerId,
  getWallClockNow,
  resolveLocationMeta,
} from './prayerTimes';
import {
  OBLIGATORY_PRAYER_IDS,
  getMergedCustomNawafil,
  getNafilDayRecord,
  getQiyamSessionsForNight,
  getTasbihTargetForPhrase,
  getWorshipCenterState,
} from './worshipCenterLogic';
import {
  AZKAR_CATEGORIES,
  AzkarCategoryId,
  RAWATIB_LIST,
  TASBIH_PHRASES,
  getAzkarItemsByCategory,
} from './worshipData';

export type ActivityStatus = 'completed' | 'partial' | 'not_completed' | 'not_recorded';

export type DailyGradeId =
  | 'excellent'
  | 'very_good'
  | 'good'
  | 'acceptable'
  | 'needs_improvement'
  | 'unrecorded';

export type ScoredCategoryId =
  | 'tasks'
  | 'obligatory_prayers'
  | 'azkar'
  | 'quran_recitation'
  | 'quran_memorization';

export type ReportCategoryId =
  | ScoredCategoryId
  | 'rawatib_nawafil'
  | 'fasting'
  | 'tasbih'
  | 'qiyam';

export type ReportWorshipSection =
  | 'prayers'
  | 'nawafil'
  | 'fasting'
  | 'azkar'
  | 'tasbih'
  | 'qiyam'
  | 'quran';

export type ReportEditTarget =
  | { kind: 'tasks' }
  | { kind: 'worship'; section: ReportWorshipSection };

export interface DailyGradeInfo {
  id: DailyGradeId;
  labelAr: string;
  encouragementAr: string;
}

export interface ScoredCategoryBreakdown {
  id: ScoredCategoryId;
  titleAr: string;
  baseWeight: number;
  applicable: boolean;
  excludedReasonAr?: string;
  earnedPoints: number;
  maxPoints: number;
  normalizedWeight: number;
  normalizedEarnedPoints: number;
  percent: number;
  status: ActivityStatus;
  summaryAr: string;
}

export interface TaskReportRow {
  id: string;
  title: string;
  priority: TaskPriority;
  priorityLabelAr: string;
  priorityWeight: number;
  status: ActivityStatus;
  completed: boolean;
  inProgress: boolean;
  completionTimeAr: string;
  targetTime: string;
  dueDate?: string;
}

export interface PrayerReportRow {
  id: PrayerId;
  nameAr: string;
  completed: boolean;
  status: ActivityStatus;
  detailAr: string;
}

export interface RawatibNafilReportRow {
  id: string;
  kind: 'rawatib' | 'nafil';
  title: string;
  rakaatOrTargetLabel: string;
  completed: boolean;
  status: ActivityStatus;
  rakaat: number;
  count?: number;
}

export interface FastingReportRow {
  recorded: boolean;
  category?: FastingCategory;
  categoryLabelAr: string;
  customLabel?: string;
  fastingStatus?: FastingStatus;
  status: ActivityStatus;
  detailAr: string;
}

export interface AzkarReportRow {
  categoryId: AzkarCategoryId;
  labelAr: string;
  achievedItems: number;
  targetItems: number;
  achievedCount: number;
  targetCount: number;
  percent: number;
  status: ActivityStatus;
}

export interface TasbihReportRow {
  dhikrId: string;
  phraseText: string;
  achievedCount: number;
  targetCount: number;
  savedSessionsCount: number;
  percent: number;
  status: ActivityStatus;
}

export interface QuranRecitationReportData {
  pagesRead: number;
  dailyPagesTarget: number;
  wirdDone: boolean;
  durationMinutes?: number;
  surahHintAr?: string;
  percent: number;
  status: ActivityStatus;
}

export interface QuranMemorizationSessionRow {
  id: string;
  planKind: 'memorization' | 'revision';
  surahNumber: number;
  surahNameAr: string;
  startAyah: number;
  endAyah: number;
  ayahCount: number;
  durationMinutes: number;
  qualityScore: number;
}

export interface QuranMemorizationRangeRow {
  planId: string;
  surahNumber: number;
  surahNameAr: string;
  startAyah: number;
  endAyah: number;
  ayahCount: number;
}

export interface QuranMemorizationReportData {
  sessions: QuranMemorizationSessionRow[];
  markedRanges: QuranMemorizationRangeRow[];
  hifzDoneFlag: boolean;
  reviewDoneFlag: boolean;
  totalAyahsRecorded: number;
  targetAyahsForDay: number;
  averageQuality: number | null;
  status: ActivityStatus;
}

export interface QiyamReportSessionRow {
  id: string;
  typeLabelAr: string;
  rakaat: number;
  durationMinutes: number;
  linkedQuranLabelAr?: string;
}

export interface QiyamReportData {
  sessions: QiyamReportSessionRow[];
  qiyamDoneFlag: boolean;
  totalSessions: number;
  totalRakaat: number;
  totalMinutes: number;
  status: ActivityStatus;
}

export interface CategoryTableGroup {
  id: ReportCategoryId;
  titleAr: string;
  isObligatoryOrCore: boolean;
  isScored: boolean;
  scoreSummaryAr: string;
  overallStatus: ActivityStatus;
  editTarget: ReportEditTarget;
}

export interface OptionalAchievementSummary {
  rawatibCompletedCount: number;
  rawatibTotalCount: number;
  rawatibCompletedRakaat: number;
  nawafilCompletedCount: number;
  nawafilTotalCount: number;
  fastingCompleted: boolean;
  fastingStatusLabelAr: string;
  tasbihTotalCount: number;
  tasbihSavedSessionsCount: number;
  qiyamSessionsCount: number;
  qiyamTotalRakaat: number;
  qiyamTotalMinutes: number;
  totalPositiveActions: number;
}

export interface DailyAchievementReport {
  dateKey: string;
  todayDateKey: string;
  timeZone: string;
  hasAnyRecordedActivity: boolean;
  hasDayLogEntry: boolean;
  score: number;
  hasScore: boolean;
  rawEarnedPoints: number;
  rawApplicableMaxPoints: number;
  grade: DailyGradeInfo;
  ethicsNoteAr: string;
  summaryMetrics: {
    completedTasksCount: number;
    plannedTasksCount: number;
    completedPrayersCount: number;
    totalPrayersCount: 5;
    azkarPercent: number;
    azkarCompletedCategories: number;
    azkarTotalCategories: number;
    quranRecitationPages: number;
    quranRecitationTargetPages: number;
    quranRecitationPercent: number;
    quranMemorizationAyahs: number;
    quranMemorizationSessionsCount: number;
    quranMemorizationPercent: number;
  };
  scoredCategories: ScoredCategoryBreakdown[];
  excludedCategories: ScoredCategoryBreakdown[];
  optionalSummary: OptionalAchievementSummary;
  categoryGroups: CategoryTableGroup[];
  tasks: TaskReportRow[];
  prayers: PrayerReportRow[];
  rawatibAndNawafil: RawatibNafilReportRow[];
  fasting: FastingReportRow;
  azkar: AzkarReportRow[];
  tasbih: TasbihReportRow[];
  quranRecitation: QuranRecitationReportData;
  quranMemorization: QuranMemorizationReportData;
  qiyam: QiyamReportData;
}

export const ACTIVITY_STATUS_LABELS_AR: Record<ActivityStatus, string> = {
  completed: 'مكتمل',
  partial: 'منجز جزئياً',
  not_completed: 'غير مكتمل',
  not_recorded: 'غير مسجل',
};

export const TASK_PRIORITY_WEIGHTS: Record<TaskPriority, number> = {
  high: 4,
  medium: 2,
  normal: 1,
};

const PRAYER_NAMES_AR: Record<PrayerId, string> = {
  fajr: 'الفجر',
  dhuhr: 'الظهر',
  asr: 'العصر',
  maghrib: 'المغرب',
  isha: 'العشاء',
};

const QIYAM_TYPE_LABELS_AR: Record<QiyamSessionRecord['type'], string> = {
  qiyam: 'قيام الليل',
  tahajjud: 'تهجد',
  shafa: 'الشفع',
  witr: 'الوتر',
  general: 'صلاة ليل عامة',
};

const FASTING_CATEGORY_LABELS_AR: Record<FastingCategory, string> = {
  ramadan: 'صيام رمضان',
  voluntary: 'صيام تطوع وسنة',
  custom: 'صيام بنية مخصصة',
};

export const REPORT_ETHICS_NOTE_AR =
  'يقيس هذا التقييم الالتزام المسجّل بالأنشطة والأهداف اليومية في التطبيق فقط، ولا يقيس الإيمان أو قبول الأعمال عند الله.';

export function getGradeForScore(score: number, hasScore: boolean): DailyGradeInfo {
  if (!hasScore) {
    return {
      id: 'unrecorded',
      labelAr: 'لا توجد سجلات بعد',
      encouragementAr:
        'لا توجد أنشطة مسجّلة في هذا اليوم حتى الآن. يمكنك البدء بتسجيل صلواتك أو مهامك في أي وقت.',
    };
  }
  if (score >= 90) {
    return {
      id: 'excellent',
      labelAr: 'ممتاز',
      encouragementAr:
        'أنجزت غالبية خطتك والتزاماتك اليومية بانضباط واضح. حافظ على هذا التوازن الهادئ.',
    };
  }
  if (score >= 80) {
    return {
      id: 'very_good',
      labelAr: 'جيد جدًا',
      encouragementAr:
        'أنجزت جزءًا كبيرًا من أهدافك اليوم. استمر وابنِ على ما حققته.',
    };
  }
  if (score >= 70) {
    return {
      id: 'good',
      labelAr: 'جيد',
      encouragementAr:
        'تقدم طيب ومتماسك في يومك. خطوات صغيرة مستمرة تصنع أثراً كبيراً مع الوقت.',
    };
  }
  if (score >= 60) {
    return {
      id: 'acceptable',
      labelAr: 'مقبول',
      encouragementAr:
        'بذلت جهداً مقبولاً رغم انشغالات اليوم. راجع الأولويات المتبقية وخفف ما لا يلزم.',
    };
  }
  return {
    id: 'needs_improvement',
    labelAr: 'يحتاج إلى تحسين',
    encouragementAr:
      'كل يوم فرصة جديدة لإعادة التوازن. ابدأ بأهم أولوية وصلواتك الواجبة، وتقدّم خطوة بخطوة.',
  };
}

function formatTime12ArInZone(timestampMs: number, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(timestampMs));
  } catch {
    return '';
  }
}

function getDateKeyFromMsInZone(timestampMs: number, timeZone: string): string {
  try {
    return getWallClockNow(timeZone, new Date(timestampMs)).dateKey;
  } catch {
    return new Date(timestampMs).toISOString().slice(0, 10);
  }
}

function getWeekdayFromDateKey(dateKey: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!m) return 0;
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0));
  return dt.getUTCDay();
}

function getLatestTaskCompletionEvents(
  executionHistory: readonly ExecutionEvent[]
): Map<string, ExecutionEvent> {
  const map = new Map<string, ExecutionEvent>();
  for (const ev of executionHistory) {
    if (ev.entityType !== 'task') continue;
    if (ev.eventType === 'task_completed') {
      const prev = map.get(ev.entityId);
      if (!prev || ev.timestamp >= prev.timestamp) {
        map.set(ev.entityId, ev);
      }
    } else if (ev.eventType === 'task_uncompleted') {
      const prev = map.get(ev.entityId);
      if (!prev || ev.timestamp >= prev.timestamp) {
        map.delete(ev.entityId);
      }
    }
  }
  return map;
}

function getLatestPrayerEventsForDate(
  executionHistory: readonly ExecutionEvent[],
  dateKey: string
): Map<PrayerId, ExecutionEvent> {
  const map = new Map<PrayerId, ExecutionEvent>();
  for (const ev of executionHistory) {
    if (ev.entityType !== 'prayer' || ev.dateKey !== dateKey) continue;
    const pId = ev.entityId as PrayerId;
    const prev = map.get(pId);
    if (!prev || ev.timestamp >= prev.timestamp) {
      map.set(pId, ev);
    }
  }
  return map;
}

function getOrderedTasks(store: DayFlowStoreV2): UnifiedTask[] {
  const seen = new Set<string>();
  const ordered: UnifiedTask[] = [];
  for (const id of store.taskOrder) {
    const task = store.tasksById[id];
    if (task && !task.deleted) {
      seen.add(id);
      ordered.push(task);
    }
  }
  for (const task of Object.values(store.tasksById)) {
    if (!task.deleted && !seen.has(task.id)) {
      ordered.push(task);
    }
  }
  return ordered;
}

function summarizeTasbihRows(
  store: DayFlowStoreV2,
  dateKey: string,
  dayTasbihByDhikr: Record<string, number>,
  sessionsForDate: TasbihSessionRecord[]
): TasbihReportRow[] {
  return TASBIH_PHRASES.map((phrase) => {
    const targetCount = getTasbihTargetForPhrase(store, phrase.id);
    const phraseSessions = sessionsForDate.filter((s) => s.dhikrId === phrase.id);
    const sessionsTotal = phraseSessions.reduce((sum, s) => sum + s.count, 0);
    const dayCount = dayTasbihByDhikr[phrase.id] ?? 0;
    const achievedCount = Math.max(dayCount, sessionsTotal);
    const percent =
      targetCount > 0 ? Math.min(100, Math.round((achievedCount / targetCount) * 100)) : 0;

    let status: ActivityStatus = 'not_recorded';
    if (achievedCount >= targetCount) {
      status = 'completed';
    } else if (achievedCount > 0 || phraseSessions.length > 0) {
      status = 'partial';
    }

    return {
      dhikrId: phrase.id,
      phraseText: phrase.text,
      achievedCount,
      targetCount,
      savedSessionsCount: phraseSessions.length,
      percent,
      status,
    };
  });
}

function summarizeAzkarRows(
  azkarProgress: Record<string, number>,
  morningDoneFlag: boolean,
  eveningDoneFlag: boolean,
  hasDayLog: boolean,
  morningEveningEnabled: boolean
): AzkarReportRow[] {
  return AZKAR_CATEGORIES.map((cat) => {
    const items = getAzkarItemsByCategory(cat.id);
    let achievedItems = 0;
    let achievedCount = 0;
    let targetCount = 0;

    for (const item of items) {
      const current = Math.max(0, azkarProgress[item.id] ?? 0);
      if (current >= item.targetCount) {
        achievedItems += 1;
      }
      achievedCount += Math.min(current, item.targetCount);
      targetCount += item.targetCount;
    }

    const flagComplete =
      (cat.id === 'morning' && morningDoneFlag) || (cat.id === 'evening' && eveningDoneFlag);
    if (flagComplete && achievedItems < items.length) {
      achievedItems = items.length;
      achievedCount = targetCount;
    }

    const percent = targetCount > 0 ? Math.round((achievedCount / targetCount) * 100) : 0;
    let status: ActivityStatus = 'not_recorded';
    if (flagComplete || (items.length > 0 && achievedItems === items.length)) {
      status = 'completed';
    } else if (achievedCount > 0) {
      status = 'partial';
    } else if (!hasDayLog) {
      status = 'not_recorded';
    } else if ((cat.id === 'morning' || cat.id === 'evening') && morningEveningEnabled) {
      status = 'not_recorded';
    } else {
      status = 'not_recorded';
    }

    return {
      categoryId: cat.id,
      labelAr: cat.labelAr,
      achievedItems,
      targetItems: items.length,
      achievedCount,
      targetCount,
      percent,
      status,
    };
  });
}

/**
 * Pure, reproducible daily report & transparent 100-point achievement scoring calculator.
 * Reads strictly from canonical DayFlowStoreV2 records and never credits GlobalQuranPlayer audio playback as recitation.
 */
export function calculateDailyAchievementReport(
  store: DayFlowStoreV2,
  dateKey: string,
  todayDateKey: string = dateKey
): DailyAchievementReport {
  const timeZone = resolveLocationMeta(store.preferences.location).timeZone;
  const wc = getWorshipCenterState(store);
  const rawDayLog = store.dailyLogs[dateKey];
  const hasDayLogEntry = Boolean(rawDayLog);
  const profile = store.companionState.profile;

  // 1. Tasks & Work (40 pts)
  const completionEventByTaskId = getLatestTaskCompletionEvents(store.executionHistory);
  const allTasks = getOrderedTasks(store);
  const dayTasks: TaskReportRow[] = [];

  for (const task of allTasks) {
    const completionEvent = completionEventByTaskId.get(task.id);
    const completionDateKey = completionEvent
      ? completionEvent.dateKey
      : task.completed && task.updatedAt
        ? getDateKeyFromMsInZone(task.updatedAt, timeZone)
        : undefined;

    const belongsToDate =
      task.dueDate === dateKey ||
      (!task.dueDate && dateKey === todayDateKey) ||
      (task.completed && completionDateKey === dateKey);

    if (!belongsToDate) continue;

    let status: ActivityStatus = 'not_completed';
    if (task.completed) {
      status = 'completed';
    } else if (task.inProgress) {
      status = 'partial';
    }

    const completionTs = completionEvent?.timestamp ?? (task.completed ? task.updatedAt : undefined);
    const completionTimeAr =
      task.completed && completionTs ? formatTime12ArInZone(completionTs, timeZone) : '—';

    dayTasks.push({
      id: task.id,
      title: task.title,
      priority: task.priority,
      priorityLabelAr: PRIORITY_LABELS_AR[task.priority],
      priorityWeight: TASK_PRIORITY_WEIGHTS[task.priority],
      status,
      completed: task.completed,
      inProgress: Boolean(task.inProgress),
      completionTimeAr: completionTimeAr || '—',
      targetTime: task.targetTime,
      dueDate: task.dueDate,
    });
  }

  const completedTasksCount = dayTasks.filter((t) => t.completed).length;
  const plannedTasksCount = dayTasks.length;

  // 2. Obligatory Prayers (30 pts)
  const prayerEvents = getLatestPrayerEventsForDate(store.executionHistory, dateKey);
  const anyPrayerConfirmedInDay = OBLIGATORY_PRAYER_IDS.some((id) =>
    Boolean(rawDayLog?.prayersCompleted[id])
  );
  const anyPrayerInteraction = anyPrayerConfirmedInDay || prayerEvents.size > 0;

  const prayerRows: PrayerReportRow[] = OBLIGATORY_PRAYER_IDS.map((id) => {
    const completed = Boolean(rawDayLog?.prayersCompleted[id]);
    const latestEv = prayerEvents.get(id);
    let status: ActivityStatus;
    let detailAr: string;

    if (completed) {
      status = 'completed';
      detailAr = latestEv
        ? `مؤكدة (${formatTime12ArInZone(latestEv.timestamp, timeZone)})`
        : 'مؤكدة';
    } else if (!rawDayLog) {
      status = 'not_recorded';
      detailAr = 'لا يوجد سجل صلوات لهذا التاريخ';
    } else if (latestEv?.eventType === 'prayer_unconfirmed') {
      status = 'not_completed';
      detailAr = 'تم إلغاء تأكيدها';
    } else if (!anyPrayerInteraction) {
      status = 'not_recorded';
      detailAr = 'لم تُسجّل بعد';
    } else if (dateKey < todayDateKey) {
      status = 'not_completed';
      detailAr = 'غير مؤكدة في سجل هذا اليوم';
    } else {
      status = 'not_recorded';
      detailAr = 'لم تُسجّل بعد';
    }

    return {
      id,
      nameAr: PRAYER_NAMES_AR[id],
      completed,
      status,
      detailAr,
    };
  });

  const completedPrayersCount = prayerRows.filter((p) => p.completed).length;

  // 3. Rawatib & Nawafil (Optional)
  const rawatibCompletedMap = rawDayLog?.optionalWorship.rawatibCompleted ?? {};
  const rawatibRows: RawatibNafilReportRow[] = RAWATIB_LIST.map((item) => {
    const completed = Boolean(rawatibCompletedMap[item.id]);
    return {
      id: item.id,
      kind: 'rawatib',
      title: item.title,
      rakaatOrTargetLabel: `${item.rakaat} ركعات · ${item.timing}`,
      completed,
      status: completed ? 'completed' : 'not_recorded',
      rakaat: item.rakaat,
    };
  });

  const activeNawafil = getMergedCustomNawafil(store).filter((n) => !n.archived);
  const nafilRows: RawatibNafilReportRow[] = activeNawafil.map((nafil) => {
    const rec = rawDayLog ? getNafilDayRecord(rawDayLog, nafil.id) : undefined;
    const completed = Boolean(rec?.completed);
    const rakaat = rec?.count ?? nafil.targetCount ?? 0;
    const targetLabel = nafil.targetCount
      ? `${nafil.targetCount} ${nafil.unitLabel ?? 'مرة'}`
      : 'عبادة تطوعية';
    return {
      id: nafil.id,
      kind: 'nafil',
      title: nafil.title,
      rakaatOrTargetLabel: targetLabel,
      completed,
      status: completed ? 'completed' : 'not_recorded',
      rakaat,
      count: rec?.count,
    };
  });

  const rawatibAndNawafilRows = [...rawatibRows, ...nafilRows];
  const rawatibCompletedCount = rawatibRows.filter((r) => r.completed).length;
  const rawatibCompletedRakaat = rawatibRows
    .filter((r) => r.completed)
    .reduce((sum, r) => sum + r.rakaat, 0);
  const nawafilCompletedCount = nafilRows.filter((r) => r.completed).length;

  // 4. Fasting (Optional)
  const fastingRec = rawDayLog?.fasting;
  const fastingRow: FastingReportRow = fastingRec
    ? {
        recorded: true,
        category: fastingRec.category,
        categoryLabelAr:
          fastingRec.category === 'custom' && fastingRec.customCategoryLabel
            ? fastingRec.customCategoryLabel
            : FASTING_CATEGORY_LABELS_AR[fastingRec.category],
        customLabel: fastingRec.customCategoryLabel,
        fastingStatus: fastingRec.status,
        status:
          fastingRec.status === 'completed'
            ? 'completed'
            : fastingRec.status === 'planned'
              ? 'partial'
              : 'not_completed',
        detailAr:
          fastingRec.status === 'completed'
            ? fastingRec.note || 'تم الصيام بحمد الله'
            : fastingRec.status === 'planned'
              ? fastingRec.note || 'صيام منوي / مخطط له'
              : fastingRec.note || 'بعذر أو لم يُصم',
      }
    : {
        recorded: false,
        categoryLabelAr: 'لا يوجد سجل صيام',
        status: 'not_recorded',
        detailAr: 'لم يُسجّل صيام في هذا اليوم',
      };

  // 5. Azkar & Dua (10 pts)
  const azkarProgress = rawDayLog?.azkarProgress ?? {};
  const morningDoneFlag = Boolean(rawDayLog?.optionalWorship.morningAzkarDone);
  const eveningDoneFlag = Boolean(rawDayLog?.optionalWorship.eveningAzkarDone);
  const azkarRows = summarizeAzkarRows(
    azkarProgress,
    morningDoneFlag,
    eveningDoneFlag,
    hasDayLogEntry,
    profile.worshipGoals.morningEveningAzkar
  );
  const anyAzkarRecorded = azkarRows.some((r) => r.achievedCount > 0) || morningDoneFlag || eveningDoneFlag;

  // 6. Tasbih (Optional)
  const tasbihSessionsForDate = wc.tasbihSessions.filter((s) => s.dateKey === dateKey);
  const dayTasbihByDhikr = rawDayLog?.optionalWorship.tasbihByDhikr ?? {};
  const tasbihRows = summarizeTasbihRows(store, dateKey, dayTasbihByDhikr, tasbihSessionsForDate);
  const tasbihTotalCount = tasbihRows.reduce((sum, r) => sum + r.achievedCount, 0);

  // 7. Quran Recitation (10 pts) — STRICTLY actual recorded recitation, NEVER GlobalQuranPlayer listening
  const dailyPagesTarget = Math.max(0, profile.worshipGoals.dailyQuranPages);
  const pagesRead = Math.max(0, rawDayLog?.optionalWorship.quranPagesRead ?? 0);
  const wirdDone = Boolean(rawDayLog?.optionalWorship.quranWirdDone);
  const effectivePages = wirdDone
    ? Math.max(pagesRead, Math.max(1, dailyPagesTarget))
    : pagesRead;
  const recitationTargetForCalc = Math.max(1, dailyPagesTarget);
  const recitationRatio =
    dailyPagesTarget > 0 || wirdDone || pagesRead > 0
      ? Math.min(1, effectivePages / recitationTargetForCalc)
      : 0;
  const recitationPercent = Math.round(recitationRatio * 100);
  const recitationStatus: ActivityStatus =
    wirdDone || (dailyPagesTarget > 0 && pagesRead >= dailyPagesTarget)
      ? 'completed'
      : effectivePages > 0
        ? 'partial'
        : 'not_recorded';

  const quranRecitation: QuranRecitationReportData = {
    pagesRead: effectivePages,
    dailyPagesTarget,
    wirdDone,
    percent: recitationPercent,
    status: recitationStatus,
  };

  // 8. Quran Memorization & Revision (10 pts)
  const learningSessionsForDate: QuranLearningSession[] = wc.quranLearningSessions.filter(
    (s) => s.dateKey === dateKey
  );
  const sessionRows: QuranMemorizationSessionRow[] = learningSessionsForDate.map((s) => ({
    id: s.id,
    planKind: s.planKind,
    surahNumber: s.surahNumber,
    surahNameAr: getSurahByNumber(s.surahNumber).nameAr,
    startAyah: s.startAyah,
    endAyah: s.endAyah,
    ayahCount: Math.max(1, s.endAyah - s.startAyah + 1),
    durationMinutes: s.durationMinutes,
    qualityScore: s.qualityScore,
  }));

  const markedRangesToday: QuranMemorizationRangeRow[] = [];
  for (const plan of wc.quranMemorizationPlans) {
    if (plan.archived) continue;
    for (const range of plan.memorizedRanges) {
      if (getDateKeyFromMsInZone(range.markedAt, timeZone) === dateKey) {
        markedRangesToday.push({
          planId: plan.id,
          surahNumber: plan.surahNumber,
          surahNameAr: getSurahByNumber(plan.surahNumber).nameAr,
          startAyah: range.startAyah,
          endAyah: range.endAyah,
          ayahCount: Math.max(1, range.endAyah - range.startAyah + 1),
        });
      }
    }
  }

  const hifzDoneFlag = Boolean(rawDayLog?.optionalWorship.quranHifzDone);
  const reviewDoneFlag = Boolean(rawDayLog?.optionalWorship.quranReviewDone);

  const activeMemPlans = wc.quranMemorizationPlans.filter((p) => !p.archived);
  const activeRevPlans = wc.quranRevisionPlans.filter((p) => !p.archived);
  const weekday = getWeekdayFromDateKey(dateKey);
  const scheduledMemPlans = activeMemPlans.filter(
    (p) => p.preferredDays.length === 0 || p.preferredDays.includes(weekday)
  );

  const memSessions = sessionRows.filter((s) => s.planKind === 'memorization');
  const revSessions = sessionRows.filter((s) => s.planKind === 'revision');
  const totalAyahsFromSessions = sessionRows.reduce((sum, s) => sum + s.ayahCount, 0);
  const totalAyahsFromRanges = markedRangesToday.reduce((sum, r) => sum + r.ayahCount, 0);
  const totalAyahsRecorded = Math.max(totalAyahsFromSessions, totalAyahsFromRanges);
  const targetAyahsForDay = scheduledMemPlans.reduce((sum, p) => sum + p.dailyAyahTarget, 0);

  const avgQuality =
    sessionRows.length > 0
      ? Number(
          (
            sessionRows.reduce((sum, s) => sum + s.qualityScore, 0) / sessionRows.length
          ).toFixed(1)
        )
      : null;

  const hasMemActivity =
    sessionRows.length > 0 || markedRangesToday.length > 0 || hifzDoneFlag || reviewDoneFlag;

  let memRatio = 0;
  const memApplicable =
    scheduledMemPlans.length > 0 ||
    activeRevPlans.length > 0 ||
    profile.worshipGoals.quranHifzEnabled ||
    hasMemActivity;

  if (memApplicable) {
    if (scheduledMemPlans.length > 0 && activeRevPlans.length > 0) {
      const memAchievedAyahs = Math.max(
        memSessions.reduce((s, r) => s + r.ayahCount, 0),
        totalAyahsFromRanges
      );
      const memPart = hifzDoneFlag
        ? 1
        : Math.min(1, memAchievedAyahs / Math.max(1, targetAyahsForDay));
      const revPart = reviewDoneFlag || revSessions.length > 0 ? 1 : 0;
      memRatio = memPart * 0.5 + revPart * 0.5;
    } else if (scheduledMemPlans.length > 0) {
      const memAchievedAyahs = Math.max(
        memSessions.reduce((s, r) => s + r.ayahCount, 0),
        totalAyahsFromRanges
      );
      memRatio = hifzDoneFlag
        ? 1
        : Math.min(1, memAchievedAyahs / Math.max(1, targetAyahsForDay));
    } else if (activeRevPlans.length > 0) {
      memRatio = reviewDoneFlag || revSessions.length > 0 ? 1 : 0;
    } else if (profile.worshipGoals.quranHifzEnabled) {
      if (sessionRows.length > 0 || markedRangesToday.length > 0) {
        memRatio = 1;
      } else {
        memRatio = (hifzDoneFlag ? 0.5 : 0) + (reviewDoneFlag ? 0.5 : 0);
      }
    } else if (hasMemActivity) {
      memRatio = 1;
    }
  }

  const memPercent = Math.round(memRatio * 100);
  const memStatus: ActivityStatus =
    memRatio >= 1 ? 'completed' : memRatio > 0 || hasMemActivity ? 'partial' : 'not_recorded';

  const quranMemorization: QuranMemorizationReportData = {
    sessions: sessionRows,
    markedRanges: markedRangesToday,
    hifzDoneFlag,
    reviewDoneFlag,
    totalAyahsRecorded,
    targetAyahsForDay,
    averageQuality: avgQuality,
    status: memStatus,
  };

  // 9. Qiyam & Night Worship (Optional)
  const nightSessions = getQiyamSessionsForNight(wc.qiyamSessions, dateKey);
  const qiyamDoneFlag = Boolean(rawDayLog?.optionalWorship.qiyamDone);
  const qiyamSessionRows: QiyamReportSessionRow[] = nightSessions.map((s) => ({
    id: s.id,
    typeLabelAr: QIYAM_TYPE_LABELS_AR[s.type],
    rakaat: s.rakaat,
    durationMinutes: s.durationMinutes,
    linkedQuranLabelAr: s.linkedQuranRef
      ? `${getSurahByNumber(s.linkedQuranRef.surahNumber).nameAr}${
          s.linkedQuranRef.startAyah
            ? ` (${s.linkedQuranRef.startAyah}–${s.linkedQuranRef.endAyah ?? s.linkedQuranRef.startAyah})`
            : ''
        }`
      : undefined,
  }));
  const qiyamTotalRakaat = qiyamSessionRows.reduce((sum, s) => sum + s.rakaat, 0);
  const qiyamTotalMinutes = qiyamSessionRows.reduce((sum, s) => sum + s.durationMinutes, 0);
  const qiyamData: QiyamReportData = {
    sessions: qiyamSessionRows,
    qiyamDoneFlag,
    totalSessions: qiyamSessionRows.length,
    totalRakaat: qiyamTotalRakaat,
    totalMinutes: qiyamTotalMinutes,
    status: qiyamSessionRows.length > 0 || qiyamDoneFlag ? 'completed' : 'not_recorded',
  };

  // Determine whether ANY activity or day record exists for dateKey
  const hasOptionalActivity =
    rawatibCompletedCount > 0 ||
    nawafilCompletedCount > 0 ||
    Boolean(fastingRec) ||
    tasbihTotalCount > 0 ||
    qiyamSessionRows.length > 0 ||
    qiyamDoneFlag;

  const hasAnyRecordedActivity =
    dateKey === todayDateKey ||
    hasDayLogEntry ||
    plannedTasksCount > 0 ||
    anyPrayerInteraction ||
    anyAzkarRecorded ||
    effectivePages > 0 ||
    hasMemActivity ||
    hasOptionalActivity;

  // =========================================================================
  // Score Calculation across the 5 Weighted Categories (40 + 30 + 10 + 10 + 10)
  // =========================================================================
  const totalTaskPriorityWeight = dayTasks.reduce((sum, t) => sum + t.priorityWeight, 0);
  const earnedTaskPriorityWeight = dayTasks
    .filter((t) => t.completed)
    .reduce((sum, t) => sum + t.priorityWeight, 0);
  const tasksApplicable = plannedTasksCount > 0;
  const tasksRatio = tasksApplicable ? earnedTaskPriorityWeight / totalTaskPriorityWeight : 0;
  const tasksPercent = Math.round(tasksRatio * 100);
  const tasksStatus: ActivityStatus = !tasksApplicable
    ? 'not_recorded'
    : completedTasksCount === plannedTasksCount
      ? 'completed'
      : completedTasksCount > 0 || dayTasks.some((t) => t.inProgress)
        ? 'partial'
        : 'not_completed';

  const prayersApplicable = hasAnyRecordedActivity;
  const prayersRatio = prayersApplicable ? completedPrayersCount / 5 : 0;
  const prayersPercent = Math.round(prayersRatio * 100);
  const prayersStatus: ActivityStatus = !hasAnyRecordedActivity
    ? 'not_recorded'
    : completedPrayersCount === 5
      ? 'completed'
      : completedPrayersCount > 0
        ? 'partial'
        : anyPrayerInteraction
          ? 'not_completed'
          : 'not_recorded';

  // Azkar score calculation
  const morningRow = azkarRows.find((r) => r.categoryId === 'morning')!;
  const eveningRow = azkarRows.find((r) => r.categoryId === 'evening')!;
  const otherAzkarRows = azkarRows.filter(
    (r) => r.categoryId !== 'morning' && r.categoryId !== 'evening' && r.achievedCount > 0
  );
  const azkarApplicable =
    hasAnyRecordedActivity &&
    (profile.worshipGoals.morningEveningAzkar || anyAzkarRecorded);

  let azkarRatio = 0;
  if (azkarApplicable) {
    if (profile.worshipGoals.morningEveningAzkar) {
      const baseMorningEvening = (morningRow.percent / 100 + eveningRow.percent / 100) / 2;
      const extraCredit =
        otherAzkarRows.length > 0
          ? Math.min(
              0.25,
              otherAzkarRows.reduce((s, r) => s + r.percent / 100, 0) * 0.25
            )
          : 0;
      azkarRatio = Math.min(1, baseMorningEvening + extraCredit);
    } else if (otherAzkarRows.length > 0 || morningRow.achievedCount > 0 || eveningRow.achievedCount > 0) {
      const activeCats = azkarRows.filter((r) => r.achievedCount > 0);
      azkarRatio =
        activeCats.length > 0
          ? activeCats.reduce((s, r) => s + r.percent / 100, 0) / activeCats.length
          : 0;
    }
  }
  const azkarPercent = Math.round(azkarRatio * 100);
  const azkarCompletedCategories = azkarRows.filter((r) => r.status === 'completed').length;
  const azkarStatus: ActivityStatus =
    azkarPercent >= 100
      ? 'completed'
      : anyAzkarRecorded
        ? 'partial'
        : 'not_recorded';

  // Quran Recitation score applicability
  const recitationApplicable =
    hasAnyRecordedActivity && (dailyPagesTarget > 0 || wirdDone || pagesRead > 0);

  // Quran Memorization applicability
  const memorizationApplicable = hasAnyRecordedActivity && memApplicable;

  const rawCategories: Array<
    Omit<ScoredCategoryBreakdown, 'normalizedWeight' | 'normalizedEarnedPoints'>
  > = [
    {
      id: 'tasks',
      titleAr: 'المهام والعمل',
      baseWeight: 40,
      applicable: tasksApplicable,
      excludedReasonAr: tasksApplicable ? undefined : 'لا توجد مهام مخططة في هذا اليوم',
      earnedPoints: tasksApplicable ? tasksRatio * 40 : 0,
      maxPoints: tasksApplicable ? 40 : 0,
      percent: tasksPercent,
      status: tasksStatus,
      summaryAr: tasksApplicable
        ? `${completedTasksCount} من ${plannedTasksCount} مهام (مرجّحة بالأولوية)`
        : 'غير مطبق (٠ مهام مخططة)',
    },
    {
      id: 'obligatory_prayers',
      titleAr: 'الصلوات المفروضة',
      baseWeight: 30,
      applicable: prayersApplicable,
      excludedReasonAr: prayersApplicable ? undefined : 'لا توجد سجلات محفوظة لهذا اليوم',
      earnedPoints: prayersApplicable ? prayersRatio * 30 : 0,
      maxPoints: prayersApplicable ? 30 : 0,
      percent: prayersPercent,
      status: prayersStatus,
      summaryAr: `${completedPrayersCount} من ٥ صلوات مكتوبة`,
    },
    {
      id: 'azkar',
      titleAr: 'الأذكار والأدعية',
      baseWeight: 10,
      applicable: azkarApplicable,
      excludedReasonAr: azkarApplicable
        ? undefined
        : 'الأذكار غير مفعّلة في الأهداف ولا يوجد سجل أذكار',
      earnedPoints: azkarApplicable ? azkarRatio * 10 : 0,
      maxPoints: azkarApplicable ? 10 : 0,
      percent: azkarPercent,
      status: azkarStatus,
      summaryAr: azkarApplicable
        ? `نسبة إنجاز الأذكار ${azkarPercent}٪`
        : 'غير مطبق في أهداف هذا اليوم',
    },
    {
      id: 'quran_recitation',
      titleAr: 'تلاوة القرآن الكريم',
      baseWeight: 10,
      applicable: recitationApplicable,
      excludedReasonAr: recitationApplicable
        ? undefined
        : 'لا يوجد هدف يومي محدد لتلاوة القرآن في هذا اليوم',
      earnedPoints: recitationApplicable ? recitationRatio * 10 : 0,
      maxPoints: recitationApplicable ? 10 : 0,
      percent: recitationPercent,
      status: recitationStatus,
      summaryAr: recitationApplicable
        ? `${effectivePages} من ${recitationTargetForCalc} صفحات`
        : 'غير مطبق (الهدف ٠ صفحات)',
    },
    {
      id: 'quran_memorization',
      titleAr: 'حفظ القرآن ومراجعته',
      baseWeight: 10,
      applicable: memorizationApplicable,
      excludedReasonAr: memorizationApplicable
        ? undefined
        : 'لا توجد خطط حفظ أو مراجعة مفعّلة لهذا اليوم',
      earnedPoints: memorizationApplicable ? memRatio * 10 : 0,
      maxPoints: memorizationApplicable ? 10 : 0,
      percent: memPercent,
      status: memStatus,
      summaryAr: memorizationApplicable
        ? totalAyahsRecorded > 0
          ? `${totalAyahsRecorded} آية · ${sessionRows.length} جلسة`
          : hifzDoneFlag || reviewDoneFlag
            ? 'تم تأكيد الحفظ أو المراجعة'
            : 'لم يُسجل حفظ أو مراجعة بعد'
        : 'غير مطبق لهذا اليوم',
    },
  ];

  const rawApplicableMaxPoints = rawCategories
    .filter((c) => c.applicable)
    .reduce((sum, c) => sum + c.baseWeight, 0);
  const rawEarnedPoints = rawCategories
    .filter((c) => c.applicable)
    .reduce((sum, c) => sum + c.earnedPoints, 0);

  const hasScore = hasAnyRecordedActivity && rawApplicableMaxPoints > 0;
  const score = hasScore
    ? Math.max(0, Math.min(100, Math.round((rawEarnedPoints / rawApplicableMaxPoints) * 100)))
    : 0;

  const allBreakdown: ScoredCategoryBreakdown[] = rawCategories.map((c) => {
    const normalizedWeight =
      c.applicable && rawApplicableMaxPoints > 0
        ? Math.round((c.baseWeight / rawApplicableMaxPoints) * 1000) / 10
        : 0;
    const normalizedEarnedPoints =
      c.applicable && rawApplicableMaxPoints > 0
        ? Math.round((c.earnedPoints / rawApplicableMaxPoints) * 1000) / 10
        : 0;
    return {
      ...c,
      earnedPoints: Math.round(c.earnedPoints * 10) / 10,
      normalizedWeight,
      normalizedEarnedPoints,
    };
  });

  const scoredCategories = allBreakdown.filter((c) => c.applicable);
  const excludedCategories = allBreakdown.filter((c) => !c.applicable);
  const grade = getGradeForScore(score, hasScore);

  const optionalPositiveActions =
    rawatibCompletedCount +
    nawafilCompletedCount +
    (fastingRow.status === 'completed' ? 1 : 0) +
    (tasbihTotalCount > 0 ? 1 : 0) +
    (qiyamData.status === 'completed' ? 1 : 0);

  const optionalSummary: OptionalAchievementSummary = {
    rawatibCompletedCount,
    rawatibTotalCount: RAWATIB_LIST.length,
    rawatibCompletedRakaat,
    nawafilCompletedCount,
    nawafilTotalCount: nafilRows.length,
    fastingCompleted: fastingRow.status === 'completed',
    fastingStatusLabelAr: fastingRow.recorded
      ? fastingRow.fastingStatus === 'completed'
        ? 'تم الصيام'
        : fastingRow.fastingStatus === 'planned'
          ? 'منوي'
          : 'بعذر / لم يُصم'
      : 'غير مسجل',
    tasbihTotalCount,
    tasbihSavedSessionsCount: tasbihSessionsForDate.length,
    qiyamSessionsCount: qiyamSessionRows.length,
    qiyamTotalRakaat,
    qiyamTotalMinutes,
    totalPositiveActions: optionalPositiveActions,
  };

  const rawatibNawafilStatus: ActivityStatus =
    rawatibCompletedCount === RAWATIB_LIST.length &&
    (nafilRows.length === 0 || nawafilCompletedCount === nafilRows.length)
      ? 'completed'
      : rawatibCompletedCount > 0 || nawafilCompletedCount > 0
        ? 'partial'
        : 'not_recorded';

  const tasbihStatus: ActivityStatus =
    tasbihRows.some((r) => r.status === 'completed')
      ? tasbihRows.every((r) => r.status === 'completed')
        ? 'completed'
        : 'partial'
      : tasbihTotalCount > 0
        ? 'partial'
        : 'not_recorded';

  const categoryGroups: CategoryTableGroup[] = [
    {
      id: 'tasks',
      titleAr: 'المهام والعمل',
      isObligatoryOrCore: true,
      isScored: tasksApplicable,
      scoreSummaryAr: tasksApplicable
        ? `${allBreakdown[0].earnedPoints} / 40`
        : 'مستثنى (٠ مهام)',
      overallStatus: tasksStatus,
      editTarget: { kind: 'tasks' },
    },
    {
      id: 'obligatory_prayers',
      titleAr: 'الصلوات المفروضة',
      isObligatoryOrCore: true,
      isScored: prayersApplicable,
      scoreSummaryAr: prayersApplicable
        ? `${allBreakdown[1].earnedPoints} / 30`
        : 'غير مسجل',
      overallStatus: prayersStatus,
      editTarget: { kind: 'worship', section: 'prayers' },
    },
    {
      id: 'rawatib_nawafil',
      titleAr: 'الرواتب والنوافل',
      isObligatoryOrCore: false,
      isScored: false,
      scoreSummaryAr: 'تطوع إضافي (لا يخصم)',
      overallStatus: rawatibNawafilStatus,
      editTarget: { kind: 'worship', section: 'nawafil' },
    },
    {
      id: 'fasting',
      titleAr: 'الصيام',
      isObligatoryOrCore: false,
      isScored: false,
      scoreSummaryAr: 'تطوع / نية (لا يخصم)',
      overallStatus: fastingRow.status,
      editTarget: { kind: 'worship', section: 'fasting' },
    },
    {
      id: 'azkar',
      titleAr: 'الأذكار والأدعية',
      isObligatoryOrCore: true,
      isScored: azkarApplicable,
      scoreSummaryAr: azkarApplicable
        ? `${allBreakdown[2].earnedPoints} / 10`
        : 'مستثنى (غير مفعّل)',
      overallStatus: azkarStatus,
      editTarget: { kind: 'worship', section: 'azkar' },
    },
    {
      id: 'tasbih',
      titleAr: 'التسبيح والسبحة',
      isObligatoryOrCore: false,
      isScored: false,
      scoreSummaryAr: 'ذكر إضافي (لا يخصم)',
      overallStatus: tasbihStatus,
      editTarget: { kind: 'worship', section: 'tasbih' },
    },
    {
      id: 'quran_recitation',
      titleAr: 'تلاوة القرآن الكريم',
      isObligatoryOrCore: true,
      isScored: recitationApplicable,
      scoreSummaryAr: recitationApplicable
        ? `${allBreakdown[3].earnedPoints} / 10`
        : 'مستثنى (لا يوجد هدف)',
      overallStatus: recitationStatus,
      editTarget: { kind: 'worship', section: 'quran' },
    },
    {
      id: 'quran_memorization',
      titleAr: 'حفظ القرآن ومراجعته',
      isObligatoryOrCore: true,
      isScored: memorizationApplicable,
      scoreSummaryAr: memorizationApplicable
        ? `${allBreakdown[4].earnedPoints} / 10`
        : 'مستثنى (لا توجد خطة)',
      overallStatus: memStatus,
      editTarget: { kind: 'worship', section: 'quran' },
    },
    {
      id: 'qiyam',
      titleAr: 'القيام وصلاة الليل',
      isObligatoryOrCore: false,
      isScored: false,
      scoreSummaryAr: 'قيام إضافي (لا يخصم)',
      overallStatus: qiyamData.status,
      editTarget: { kind: 'worship', section: 'qiyam' },
    },
  ];

  return {
    dateKey,
    todayDateKey,
    timeZone,
    hasAnyRecordedActivity,
    hasDayLogEntry,
    score,
    hasScore,
    rawEarnedPoints: Math.round(rawEarnedPoints * 10) / 10,
    rawApplicableMaxPoints,
    grade,
    ethicsNoteAr: REPORT_ETHICS_NOTE_AR,
    summaryMetrics: {
      completedTasksCount,
      plannedTasksCount,
      completedPrayersCount,
      totalPrayersCount: 5,
      azkarPercent,
      azkarCompletedCategories,
      azkarTotalCategories: AZKAR_CATEGORIES.length,
      quranRecitationPages: effectivePages,
      quranRecitationTargetPages: dailyPagesTarget,
      quranRecitationPercent: recitationPercent,
      quranMemorizationAyahs: totalAyahsRecorded,
      quranMemorizationSessionsCount: sessionRows.length,
      quranMemorizationPercent: memPercent,
    },
    scoredCategories,
    excludedCategories,
    optionalSummary,
    categoryGroups,
    tasks: dayTasks,
    prayers: prayerRows,
    rawatibAndNawafil: rawatibAndNawafilRows,
    fasting: fastingRow,
    azkar: azkarRows,
    tasbih: tasbihRows,
    quranRecitation,
    quranMemorization,
    qiyam: qiyamData,
  };
}

/**
 * Returns a deduplicated sorted list of recent dates + any historical dates present in store logs,
 * newest first, bounded reasonably for quick date navigation.
 */
export function getAvailableReportDateKeys(
  store: DayFlowStoreV2,
  todayDateKey: string,
  recentCount: number = 7
): string[] {
  const set = new Set<string>();
  for (let i = 0; i < recentCount; i += 1) {
    set.add(addDaysToDateKey(todayDateKey, -i));
  }
  for (const key of Object.keys(store.dailyLogs)) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(key) && key <= todayDateKey) {
      set.add(key);
    }
  }
  for (const s of getWorshipCenterState(store).quranLearningSessions) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(s.dateKey) && s.dateKey <= todayDateKey) {
      set.add(s.dateKey);
    }
  }
  for (const s of getWorshipCenterState(store).qiyamSessions) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(s.referenceNightKey) && s.referenceNightKey <= todayDateKey) {
      set.add(s.referenceNightKey);
    }
  }
  return Array.from(set).sort((a, b) => b.localeCompare(a)).slice(0, 21);
}
