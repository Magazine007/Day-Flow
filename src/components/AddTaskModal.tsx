import { FormEvent, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import {
  addDaysToDateKey,
  CATEGORY_LABELS_AR,
  PRIORITY_LABELS_AR,
  TaskCategory,
  TaskPriority,
  validateTaskInput,
} from '../utils/dayFlowLogic';

interface AddTaskModalProps {
  isOpen: boolean;
  todayDateKey: string;
  onClose: () => void;
  onSaveTask: (data: {
    title: string;
    category: TaskCategory;
    targetTime: string;
    priority: TaskPriority;
    notes: string;
    dueDate: string;
    durationMinutes: number;
  }) => void;
}

export function AddTaskModal({ isOpen, todayDateKey, onClose, onSaveTask }: AddTaskModalProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<TaskCategory>('general');
  const [targetTime, setTargetTime] = useState('20:00');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [dueDayOption, setDueDayOption] = useState<'today' | 'tomorrow'>('today');
  const [durationMinutes, setDurationMinutes] = useState<number>(30);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setError(null);
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const validation = validateTaskInput(title);
    if (!validation.valid) {
      setError(validation.error ?? 'يرجى كتابة عنوان المهمة');
      return;
    }

    const dueDate =
      dueDayOption === 'tomorrow' ? addDaysToDateKey(todayDateKey, 1) : todayDateKey;

    onSaveTask({
      title: validation.trimmed,
      category,
      targetTime,
      priority,
      notes: notes.trim(),
      dueDate,
      durationMinutes,
    });

    setTitle('');
    setCategory('general');
    setTargetTime('20:00');
    setPriority('medium');
    setDueDayOption('today');
    setDurationMinutes(30);
    setNotes('');
    setError(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0F2C59]/45 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-task-modal-title"
    >
      <div className="dayflow-card w-full max-w-lg rounded-t-3xl bg-white p-6 sm:rounded-3xl">
        <div
          aria-hidden="true"
          className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-200 sm:hidden"
        />

        <div className="flex items-center justify-between gap-3">
          <h2 id="add-task-modal-title" className="text-lg font-bold text-[#0F2C59]">
            إضافة مهمة جديدة
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة إضافة مهمة"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#0F2C59] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4" noValidate>
          <div>
            <label htmlFor="modal-task-title" className="mb-1.5 block text-xs font-bold text-[#0F2C59]">
              عنوان المهمة
            </label>
            <input
              ref={inputRef}
              id="modal-task-title"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError(null);
              }}
              placeholder="مثال: مذاكرة درس البرمجة"
              className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-[#F4F7FA] px-4 text-sm text-[#0F2C59] placeholder:text-slate-400 focus:border-[#0F2C59] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0F2C59]"
            />
            {error && (
              <p role="alert" className="mt-1.5 text-xs font-medium text-rose-600">
                {error}
              </p>
            )}
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-bold text-[#0F2C59]">نوع المهمة</span>
            <div className="grid grid-cols-3 gap-2">
              {(['general', 'prayer', 'goal'] as TaskCategory[]).map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    aria-pressed={active}
                    className={`min-h-[44px] rounded-xl border text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59] ${
                      active
                        ? 'border-[#0F2C59] bg-[#0F2C59] text-white'
                        : 'border-slate-200 bg-[#F4F7FA] text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    {CATEGORY_LABELS_AR[cat]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="modal-task-time"
                className="mb-1.5 block text-xs font-bold text-[#0F2C59]"
              >
                الوقت المستهدف (اختياري)
              </label>
              <input
                id="modal-task-time"
                type="time"
                value={targetTime}
                onChange={(e) => setTargetTime(e.target.value)}
                className="tabular-nums min-h-[46px] w-full rounded-xl border border-slate-200 bg-[#F4F7FA] px-3 text-sm text-[#0F2C59] focus:border-[#0F2C59] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0F2C59]"
              />
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-bold text-[#0F2C59]">الأولوية</span>
              <div className="grid grid-cols-3 gap-1.5">
                {(['normal', 'medium', 'high'] as TaskPriority[]).map((prio) => {
                  const active = priority === prio;
                  return (
                    <button
                      key={prio}
                      type="button"
                      onClick={() => setPriority(prio)}
                      aria-pressed={active}
                      className={`min-h-[46px] rounded-xl border text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FDB813] ${
                        active
                          ? 'border-[#FDB813] bg-[#FDB813]/25 text-[#0F2C59]'
                          : 'border-slate-200 bg-[#F4F7FA] text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      {PRIORITY_LABELS_AR[prio]}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Due Day (Today / Tomorrow) & Estimated Duration */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <span className="mb-1.5 block text-xs font-bold text-[#0F2C59]">تاريخ المهمة</span>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setDueDayOption('today')}
                  aria-pressed={dueDayOption === 'today'}
                  className={`min-h-[42px] rounded-xl border text-xs font-bold ${
                    dueDayOption === 'today'
                      ? 'border-[#0F2C59] bg-[#0F2C59] text-white'
                      : 'border-slate-200 bg-[#F4F7FA] text-slate-700'
                  }`}
                >
                  اليوم
                </button>
                <button
                  type="button"
                  onClick={() => setDueDayOption('tomorrow')}
                  aria-pressed={dueDayOption === 'tomorrow'}
                  className={`min-h-[42px] rounded-xl border text-xs font-bold ${
                    dueDayOption === 'tomorrow'
                      ? 'border-[#0F2C59] bg-[#0F2C59] text-white'
                      : 'border-slate-200 bg-[#F4F7FA] text-slate-700'
                  }`}
                >
                  غداً
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="modal-task-duration"
                className="mb-1.5 block text-xs font-bold text-[#0F2C59]"
              >
                المدة المقدّرة
              </label>
              <select
                id="modal-task-duration"
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-[#F4F7FA] px-3 text-xs font-bold text-[#0F2C59]"
              >
                <option value={15}>15 دقيقة</option>
                <option value={30}>30 دقيقة</option>
                <option value={45}>45 دقيقة</option>
                <option value={60}>60 دقيقة</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="modal-task-notes"
              className="mb-1.5 block text-xs font-bold text-[#0F2C59]"
            >
              ملاحظات (اختياري)
            </label>
            <textarea
              id="modal-task-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="مراجعة الدروس وحل التمارين..."
              className="w-full rounded-xl border border-slate-200 bg-[#F4F7FA] px-4 py-2.5 text-sm text-[#0F2C59] placeholder:text-slate-400 focus:border-[#0F2C59] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0F2C59]"
            />
          </div>

          <div className="flex items-center gap-3 pt-1">
            <button
              type="submit"
              className="min-h-[48px] flex-1 rounded-xl bg-[#0F2C59] px-5 text-sm font-bold text-white transition-transform duration-150 hover:bg-[#173E7A] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59] focus-visible:ring-offset-2"
            >
              حفظ المهمة
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] rounded-xl border border-slate-200 px-5 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-50 hover:text-[#0F2C59] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
            >
              إلغاء
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
