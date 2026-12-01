import { FormEvent, useMemo, useState } from 'react';
import { CalendarClock, Check, Plus, RotateCcw, SlidersHorizontal, Trash2 } from 'lucide-react';
import { playNavSound } from '../utils/soundEngine';
import {
  CATEGORY_LABELS_AR,
  DailyTask,
  filterTasks,
  formatTime24To12Ar,
  getTaskLifecycleStatus,
  partitionTasksByDate,
  PRIORITY_LABELS_AR,
  TASK_STATUS_LABELS_AR,
  TaskCategory,
  validateTaskInput,
} from '../utils/dayFlowLogic';

interface TaskListSectionProps {
  todayDateKey: string;
  tasks: DailyTask[];
  onQuickAddTask: (title: string) => void;
  onOpenDetailedModal: () => void;
  onToggleTask: (taskId: string) => void;
  onToggleInProgress?: (taskId: string) => void;
  onMoveTaskToTomorrow?: (taskId: string) => void;
  onMoveTaskToToday?: (taskId: string) => void;
  onDeleteTask: (taskId: string) => void;
}

type ExtendedTaskFilter = 'all' | TaskCategory | 'tomorrow';

export function TaskListSection({
  todayDateKey,
  tasks,
  onQuickAddTask,
  onOpenDetailedModal,
  onToggleTask,
  onToggleInProgress,
  onMoveTaskToTomorrow,
  onMoveTaskToToday,
  onDeleteTask,
}: TaskListSectionProps) {
  const [quickTitle, setQuickTitle] = useState('');
  const [quickError, setQuickError] = useState<string | null>(null);
  const [filter, setFilter] = useState<ExtendedTaskFilter>('all');

  const { todayTasks, previousOverdueTasks, tomorrowTasks } = useMemo(
    () => partitionTasksByDate(tasks, todayDateKey),
    [tasks, todayDateKey]
  );

  const visibleTasks = useMemo(() => {
    if (filter === 'tomorrow') return tomorrowTasks;
    return filterTasks(todayTasks, filter);
  }, [filter, todayTasks, tomorrowTasks]);

  const completedCount = todayTasks.filter((t) => t.completed).length;

  const handleQuickSubmit = (e: FormEvent) => {
    e.preventDefault();
    const validation = validateTaskInput(quickTitle);
    if (!validation.valid) {
      setQuickError(validation.error ?? 'يرجى إدخال عنوان المهمة');
      return;
    }
    setQuickError(null);
    onQuickAddTask(validation.trimmed);
    setQuickTitle('');
  };

  return (
    <section
      id="tasks-section"
      aria-label="مهامي اليومية"
      className="dayflow-card rounded-3xl p-5 sm:p-6"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#0F2C59] sm:text-xl">مهامي اليوم</h2>
          <p className="mt-0.5 text-xs font-medium text-slate-500">
            منجز {completedCount} من {todayTasks.length} مهام
            {previousOverdueTasks.length > 0 && (
              <span className="mr-1.5 font-bold text-[#B45309]">
                · {previousOverdueTasks.length} متأخرة من أمس
              </span>
            )}
            {tomorrowTasks.length > 0 && (
              <span className="mr-1.5 text-slate-500">· {tomorrowTasks.length} مؤجلة للغد</span>
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            playNavSound();
            onOpenDetailedModal();
          }}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-[#F4F7FA] px-4 text-xs font-semibold text-[#0F2C59] transition-colors hover:border-[#0F2C59]/35 hover:bg-sky-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59]"
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          <span>مهمة بتفاصيل</span>
        </button>
      </div>

      {/* Quick Add Form */}
      <form onSubmit={handleQuickSubmit} className="mt-4" noValidate>
        <div className="flex items-stretch gap-2">
          <div className="flex-1">
            <label htmlFor="quick-task-input" className="sr-only">
              أضف مهمة جديدة
            </label>
            <input
              id="quick-task-input"
              type="text"
              value={quickTitle}
              onChange={(e) => {
                setQuickTitle(e.target.value);
                if (quickError) setQuickError(null);
              }}
              placeholder="أضف مهمة سريعة ليومك..."
              className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-[#F4F7FA] px-4 text-sm text-[#0F2C59] placeholder:text-slate-400 focus:border-[#0F2C59] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0F2C59]"
            />
          </div>
          <button
            type="submit"
            aria-label="إضافة المهمة"
            className="inline-flex min-h-[46px] min-w-[46px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#0F2C59] px-4 text-sm font-bold text-white transition-transform duration-150 hover:bg-[#173E7A] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59] focus-visible:ring-offset-2"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
            <span className="hidden sm:inline">إضافة</span>
          </button>
        </div>
        {quickError && (
          <p role="alert" className="mt-2 text-xs font-medium text-rose-600">
            {quickError}
          </p>
        )}
      </form>

      {/* Interactive Category + Deferred-to-Tomorrow Filter Bar */}
      <div
        role="tablist"
        aria-label="تصفية المهام حسب النوع"
        className="mt-4 flex items-center gap-1.5 overflow-x-auto rounded-xl border border-slate-200 bg-[#F4F7FA] p-1"
      >
        {(
          [
            { id: 'all', label: 'الكل' },
            { id: 'general', label: 'عامة' },
            { id: 'prayer', label: 'عبادة' },
            { id: 'goal', label: 'هدف' },
            { id: 'tomorrow', label: `للغد (${tomorrowTasks.length})` },
          ] as Array<{ id: ExtendedTaskFilter; label: string }>
        ).map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`task-filter-${tab.id}`}
              onClick={() => {
                playNavSound();
                setFilter(tab.id);
              }}
              className={`min-h-[38px] flex-1 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59] ${
                active
                  ? 'bg-white text-[#0F2C59] shadow-sm'
                  : 'text-slate-600 hover:text-[#0F2C59]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tasks List */}
      {visibleTasks.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-slate-200 bg-[#F4F7FA]/70 px-5 py-8 text-center">
          <p className="text-sm font-semibold text-[#0F2C59]">
            {filter === 'tomorrow'
              ? 'لا توجد مهام مؤجلة للغد حالياً'
              : 'لا توجد مهام في هذا القسم حالياً'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {filter === 'tomorrow'
              ? 'عند تأجيل أي مهمة للغد ستظهر هنا مع بقائها منفصلة عن خطة اليوم.'
              : 'أضف مهمة جديدة من الحقل أعلاه لتبدأ خطوتك التالية.'}
          </p>
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-slate-100" data-testid="task-list">
          {visibleTasks.map((task) => {
            const status = getTaskLifecycleStatus(task, todayDateKey);
            const priorityColor =
              task.priority === 'high'
                ? 'text-[#B45309] font-semibold'
                : task.priority === 'medium'
                  ? 'text-[#0F2C59] font-semibold'
                  : 'text-slate-500';

            return (
              <li
                key={task.id}
                data-testid={`task-item-${task.id}`}
                className={`group flex items-start justify-between gap-2 py-3 transition-opacity duration-300 ${
                  task.completed ? 'opacity-70' : 'opacity-100'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onToggleTask(task.id)}
                  aria-pressed={task.completed}
                  aria-label={`${task.completed ? 'إلغاء إتمام' : 'إتمام'} مهمة ${task.title}`}
                  className="flex min-h-[44px] flex-1 items-start gap-3 rounded-xl p-1 text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59]"
                >
                  <span
                    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-all duration-300 ${
                      task.completed
                        ? 'scale-105 border-[#10B981] bg-[#10B981] text-white shadow-[0_3px_10px_rgba(16,185,129,0.3)]'
                        : 'border-slate-300 bg-white text-transparent group-hover:border-[#10B981]'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5 stroke-[2.75]" aria-hidden="true" />
                  </span>

                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm font-bold leading-snug transition-all duration-300 sm:text-base ${
                        task.completed ? 'line-through text-slate-400' : 'text-[#0F2C59]'
                      }`}
                    >
                      {task.title}
                    </p>

                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                      <span>{CATEGORY_LABELS_AR[task.category]}</span>
                      {task.targetTime && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {formatTime24To12Ar(task.targetTime)}
                          </span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className={priorityColor}>
                        أولوية {PRIORITY_LABELS_AR[task.priority]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-slate-600">
                        {TASK_STATUS_LABELS_AR[status]}
                      </span>
                    </div>

                    {task.notes && (
                      <p className="mt-1 text-xs leading-relaxed text-slate-500">{task.notes}</p>
                    )}
                  </div>
                </button>

                <div className="flex shrink-0 items-center gap-1">
                  {filter === 'tomorrow' && onMoveTaskToToday ? (
                    <button
                      type="button"
                      onClick={() => onMoveTaskToToday(task.id)}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-sky-200 bg-sky-50 px-2.5 text-[11px] font-bold text-[#0F2C59]"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      <span>إعادة لليوم</span>
                    </button>
                  ) : (
                    !task.completed && (
                      <>
                        {onToggleInProgress && (
                          <button
                            type="button"
                            onClick={() => onToggleInProgress(task.id)}
                            className={`min-h-[38px] rounded-xl border px-2.5 text-[11px] font-semibold ${
                              task.inProgress
                                ? 'border-amber-300 bg-amber-50 text-[#B45309]'
                                : 'border-slate-200 bg-white text-slate-600 hover:text-[#0F2C59]'
                            }`}
                          >
                            {task.inProgress ? 'جارٍ الآن' : 'ابدأ'}
                          </button>
                        )}
                        {onMoveTaskToTomorrow && (
                          <button
                            type="button"
                            data-testid={`task-defer-tomorrow-${task.id}`}
                            aria-label={`نقل مهمة ${task.title} للغد`}
                            onClick={() => onMoveTaskToTomorrow(task.id)}
                            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-600 hover:text-[#0F2C59]"
                          >
                            <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>للغد</span>
                          </button>
                        )}
                      </>
                    )
                  )}

                  <button
                    type="button"
                    onClick={() => onDeleteTask(task.id)}
                    aria-label={`حذف مهمة ${task.title}`}
                    className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
