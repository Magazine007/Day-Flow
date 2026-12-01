import { PrayerId } from './prayerTimes';

export type TaskCategory = 'general' | 'prayer' | 'goal';
export type TaskPriority = 'normal' | 'medium' | 'high';
export type TaskLifecycleStatus = 'not_started' | 'in_progress' | 'completed' | 'deferred';

export interface DailyTask {
  id: string;
  title: string;
  category: TaskCategory;
  targetTime: string;
  priority: TaskPriority;
  notes: string;
  completed: boolean;
  createdAt: number;
  /** Date key (YYYY-MM-DD) this task belongs to. Missing dates safely migrate to today. */
  dueDate?: string;
  updatedAt?: number;
  durationMinutes?: number;
  inProgress?: boolean;
  deferredFromDate?: string;
}

export interface FutureImpactStats {
  percentage: number;
  completedPrayersCount: number;
  totalPrayersCount: number;
  completedTasksCount: number;
  totalTasksCount: number;
  energyPoints: number;
  maxEnergyPoints: number;
  levelLabelAr: string;
  reflectionAr: string;
}

export const CATEGORY_LABELS_AR: Record<TaskCategory, string> = {
  general: 'عامة',
  prayer: 'عبادة',
  goal: 'هدف',
};

export const PRIORITY_LABELS_AR: Record<TaskPriority, string> = {
  normal: 'عادية',
  medium: 'متوسطة',
  high: 'عالية',
};

export const TASK_STATUS_LABELS_AR: Record<TaskLifecycleStatus, string> = {
  not_started: 'لم يبدأ',
  in_progress: 'جارٍ',
  completed: 'مكتمل',
  deferred: 'مؤجل',
};

export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!m) return dateKey;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const dt = new Date(Date.UTC(year, month - 1, day + deltaDays, 12, 0, 0));
  const y = dt.getUTCFullYear();
  const mo = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const da = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${mo}-${da}`;
}

export function createInitialTasks(todayDateKey?: string): DailyTask[] {
  const due = todayDateKey;
  return [
    {
      id: 'task-1',
      title: 'قراءة ورد القرآن الكريم',
      category: 'prayer',
      targetTime: '06:30',
      priority: 'high',
      notes: 'تلاوة صفحتين بتدبّر بعد الفجر',
      completed: false,
      createdAt: 1,
      dueDate: due,
    },
    {
      id: 'task-2',
      title: 'مراجعة الخطة والأولويات',
      category: 'general',
      targetTime: '08:15',
      priority: 'medium',
      notes: 'ترتيب أهم ثلاث مهام قبل فترة العمل',
      completed: false,
      createdAt: 2,
      dueDate: due,
    },
    {
      id: 'task-3',
      title: 'جلسة تعلم وتطوير ذاتي',
      category: 'goal',
      targetTime: '17:30',
      priority: 'high',
      notes: '45 دقيقة تركيز عميق بدون مقاطعات',
      completed: false,
      createdAt: 3,
      dueDate: due,
    },
    {
      id: 'task-4',
      title: 'قراءة 20 صفحة من كتاب نافع',
      category: 'goal',
      targetTime: '20:30',
      priority: 'normal',
      notes: 'تدوين فائدة واحدة على الأقل',
      completed: false,
      createdAt: 4,
      dueDate: due,
    },
  ];
}

export const INITIAL_TASKS: DailyTask[] = createInitialTasks();

/**
 * Every prayer strictly starts unconfirmed (false) until user confirms.
 */
export const INITIAL_COMPLETED_PRAYERS: Record<PrayerId, boolean> = {
  fajr: false,
  dhuhr: false,
  asr: false,
  maghrib: false,
  isha: false,
};

export function createEmptyCompletedPrayers(): Record<PrayerId, boolean> {
  return {
    fajr: false,
    dhuhr: false,
    asr: false,
    maghrib: false,
    isha: false,
  };
}

/**
 * Safely migrates persisted tasks from earlier app versions without losing any user data.
 */
export function migrateStoredTasks(raw: unknown, fallbackDateKey: string): DailyTask[] {
  if (!Array.isArray(raw)) return createInitialTasks(fallbackDateKey);
  const validDateRe = /^\d{4}-\d{2}-\d{2}$/;
  const migrated: DailyTask[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    if (typeof obj.id !== 'string' || typeof obj.title !== 'string' || !obj.title.trim()) continue;
    const category: TaskCategory =
      obj.category === 'general' || obj.category === 'prayer' || obj.category === 'goal'
        ? obj.category
        : 'general';
    const priority: TaskPriority =
      obj.priority === 'normal' || obj.priority === 'medium' || obj.priority === 'high'
        ? obj.priority
        : 'medium';
    const dueDate =
      typeof obj.dueDate === 'string' && validDateRe.test(obj.dueDate)
        ? obj.dueDate
        : fallbackDateKey;
    const createdAt =
      typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt)
        ? obj.createdAt
        : Date.now();
    migrated.push({
      id: obj.id,
      title: obj.title.trim(),
      category,
      targetTime: typeof obj.targetTime === 'string' ? obj.targetTime : '',
      priority,
      notes: typeof obj.notes === 'string' ? obj.notes : '',
      completed: Boolean(obj.completed),
      createdAt,
      dueDate,
      updatedAt:
        typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt)
          ? obj.updatedAt
          : createdAt,
      durationMinutes:
        typeof obj.durationMinutes === 'number' && Number.isFinite(obj.durationMinutes)
          ? Math.max(10, Math.min(240, Math.round(obj.durationMinutes)))
          : undefined,
      inProgress: Boolean(obj.inProgress),
      deferredFromDate:
        typeof obj.deferredFromDate === 'string' && validDateRe.test(obj.deferredFromDate)
          ? obj.deferredFromDate
          : undefined,
    });
  }
  return migrated;
}

export interface PartitionedTasks {
  todayTasks: DailyTask[];
  previousOverdueTasks: DailyTask[];
  tomorrowTasks: DailyTask[];
}

export function partitionTasksByDate(tasks: DailyTask[], todayDateKey: string): PartitionedTasks {
  const todayTasks: DailyTask[] = [];
  const previousOverdueTasks: DailyTask[] = [];
  const tomorrowTasks: DailyTask[] = [];

  for (const task of tasks) {
    const due = task.dueDate ?? todayDateKey;
    if (due > todayDateKey) {
      if (!task.completed) {
        tomorrowTasks.push(task);
      }
    } else if (due < todayDateKey) {
      if (!task.completed) {
        previousOverdueTasks.push(task);
      }
    } else {
      todayTasks.push(task);
    }
  }

  return { todayTasks, previousOverdueTasks, tomorrowTasks };
}

export function getTaskLifecycleStatus(
  task: DailyTask,
  todayDateKey: string
): TaskLifecycleStatus {
  if (task.completed) return 'completed';
  if (task.dueDate && task.dueDate > todayDateKey) return 'deferred';
  if (task.inProgress) return 'in_progress';
  return 'not_started';
}

export function validateTaskInput(title: string): { valid: boolean; error?: string; trimmed: string } {
  const trimmed = title.trim();
  if (!trimmed) {
    return {
      valid: false,
      error: 'يرجى كتابة عنوان المهمة أولاً',
      trimmed: '',
    };
  }
  if (trimmed.length > 100) {
    return {
      valid: false,
      error: 'عنوان المهمة يجب أن لا يتجاوز 100 حرف',
      trimmed,
    };
  }
  return { valid: true, trimmed };
}

export function filterTasks(tasks: DailyTask[], filter: 'all' | TaskCategory): DailyTask[] {
  if (filter === 'all') {
    return tasks;
  }
  return tasks.filter((task) => task.category === filter);
}

/**
 * Calculates "تأثيرك المستقبلي" (Barakah & Energy score):
 * Each of the 5 daily prayers contributes 12 points (60 pts total = 60% spiritual foundation).
 * Today's daily tasks contribute up to 40 points (40% practical productivity).
 */
export function calculateFutureImpact(
  completedPrayers: Record<PrayerId, boolean>,
  tasks: DailyTask[]
): FutureImpactStats {
  const prayerValues = Object.values(completedPrayers);
  const totalPrayersCount = prayerValues.length;
  const completedPrayersCount = prayerValues.filter(Boolean).length;

  const totalTasksCount = tasks.length;
  const completedTasksCount = tasks.filter((t) => t.completed).length;

  const prayerWeight = totalTasksCount === 0 ? 100 : 60;
  const taskWeight = totalTasksCount === 0 ? 0 : 40;

  const prayerScore = (completedPrayersCount / totalPrayersCount) * prayerWeight;
  const taskScore = totalTasksCount > 0 ? (completedTasksCount / totalTasksCount) * taskWeight : 0;

  const percentage = Math.min(100, Math.round(prayerScore + taskScore));
  const maxEnergyPoints = totalPrayersCount * 20 + totalTasksCount * 15;
  const energyPoints = completedPrayersCount * 20 + completedTasksCount * 15;

  let levelLabelAr = 'بداية مباركة';
  let reflectionAr = 'خطوة صغيرة ثابتة اليوم تصنع أثراً عظيماً في مستقبلك.';

  if (percentage === 0) {
    levelLabelAr = 'بداية اليوم';
    reflectionAr = 'توكل على الله وابدأ بأول صلاة أو مهمة لتشعل نور يومك.';
  } else if (percentage < 35) {
    levelLabelAr = 'انطلاقة هادئة';
    reflectionAr = 'أحسنت البداية؛ كل ركعة وإنجاز يضيف بركة في وقتك وعملك.';
  } else if (percentage < 70) {
    levelLabelAr = 'تدفق متوازن';
    reflectionAr = 'تقدّم ملموس بين العبادة والإنجاز؛ استمر بنفس السكينة والتركيز.';
  } else if (percentage < 100) {
    levelLabelAr = 'بركة وهمّة عالية';
    reflectionAr = 'أنت قريب جداً من إتمام يومك بنورٍ مكتمل وإنتاجية راقية.';
  } else {
    levelLabelAr = 'إشراقة يوم مكتمل';
    reflectionAr = 'ما شاء الله! يوم عامر بالطاعة والإنجاز، بارك الله لك في وقتك وجهدك.';
  }

  return {
    percentage,
    completedPrayersCount,
    totalPrayersCount,
    completedTasksCount,
    totalTasksCount,
    energyPoints,
    maxEnergyPoints,
    levelLabelAr,
    reflectionAr,
  };
}

export function formatTime24To12Ar(time24: string): string {
  const parts = time24.split(':');
  if (parts.length !== 2) return time24;
  const h24 = Number(parts[0]);
  const m = Number(parts[1]);
  if (Number.isNaN(h24) || Number.isNaN(m)) return time24;
  const period = h24 >= 12 ? 'م' : 'ص';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`;
}
