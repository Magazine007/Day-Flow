import { PrayerId } from './prayerTimes';

export type TaskCategory = 'general' | 'prayer' | 'goal';
export type TaskPriority = 'normal' | 'medium' | 'high';

export interface DailyTask {
  id: string;
  title: string;
  category: TaskCategory;
  targetTime: string;
  priority: TaskPriority;
  notes: string;
  completed: boolean;
  createdAt: number;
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

export const INITIAL_TASKS: DailyTask[] = [
  {
    id: 'task-1',
    title: 'قراءة ورد القرآن الكريم',
    category: 'prayer',
    targetTime: '06:30',
    priority: 'high',
    notes: 'تلاوة صفحتين بتدبّر بعد الفجر',
    completed: true,
    createdAt: 1,
  },
  {
    id: 'task-2',
    title: 'مراجعة الخطة والأولويات',
    category: 'general',
    targetTime: '09:00',
    priority: 'medium',
    notes: 'ترتيب أهم ثلاث مهام قبل الظهيرة',
    completed: false,
    createdAt: 2,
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
  },
];

export const INITIAL_COMPLETED_PRAYERS: Record<PrayerId, boolean> = {
  fajr: true,
  dhuhr: false,
  asr: false,
  maghrib: false,
  isha: false,
};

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
 * Daily tasks contribute up to 40 points (40% practical productivity).
 * If there are no tasks, prayers alone can reach 100% proportionally.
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
