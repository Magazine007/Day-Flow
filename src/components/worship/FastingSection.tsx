import { useState } from 'react';
import { Calendar, CalendarHeart, Edit3, Trash2 } from 'lucide-react';
import {
  DayFlowStoreV2,
  FastingCategory,
  FastingRecord,
  FastingStatus,
} from '../../utils/dayFlowStoreTypes';
import { getDailyLogSafe, summarizeFastingRecords } from '../../utils/worshipCenterLogic';
import { FastingReminderInfo } from '../../utils/worshipData';
import {
  FASTING_CATEGORY_LABELS,
  FASTING_STATUS_LABELS,
  formatArabicDateKey,
} from './worshipUiHelpers';

interface FastingSectionProps {
  storeState: DayFlowStoreV2;
  todayDateKey: string;
  timeZone: string;
  fastingInfo: FastingReminderInfo;
  onSaveFastingRecord: (
    dateKey: string,
    record: Omit<FastingRecord, 'dateKey' | 'updatedAt'>
  ) => void;
  onDeleteFastingRecord: (dateKey: string) => void;
}

export function FastingSection({
  storeState,
  todayDateKey,
  timeZone,
  fastingInfo,
  onSaveFastingRecord,
  onDeleteFastingRecord,
}: FastingSectionProps) {
  const [selectedDateKey, setSelectedDateKey] = useState(todayDateKey);
  const [monthFilter, setMonthFilter] = useState(todayDateKey.slice(0, 7));

  const existingRecord = getDailyLogSafe(storeState, selectedDateKey).fasting;

  const [category, setCategory] = useState<FastingCategory>(
    existingRecord?.category ?? 'voluntary'
  );
  const [customCategoryLabel, setCustomCategoryLabel] = useState<string>(
    existingRecord?.customCategoryLabel ?? ''
  );
  const [status, setStatus] = useState<FastingStatus>(existingRecord?.status ?? 'completed');
  const [note, setNote] = useState<string>(existingRecord?.note ?? '');
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  const loadDateIntoForm = (nextDateKey: string) => {
    setSelectedDateKey(nextDateKey);
    const found = getDailyLogSafe(storeState, nextDateKey).fasting;
    setCategory(found?.category ?? 'voluntary');
    setCustomCategoryLabel(found?.customCategoryLabel ?? '');
    setStatus(found?.status ?? 'completed');
    setNote(found?.note ?? '');
    setFormError(null);
    setConfirmDeleteKey(null);
  };

  const monthSummary = summarizeFastingRecords(storeState, monthFilter || undefined);
  const allTimeSummary = summarizeFastingRecords(storeState);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (category === 'custom' && !customCategoryLabel.trim()) {
      setFormError('يرجى إدخال اسم الفئة المخصصة للصيام (مثل: قضاء، نذر، ست من شوال).');
      return;
    }
    setFormError(null);
    onSaveFastingRecord(selectedDateKey, {
      category,
      customCategoryLabel: category === 'custom' ? customCategoryLabel.trim() : undefined,
      status,
      note: note.trim() || undefined,
    });
  };

  return (
    <div className="space-y-6">
      {/* Hijri & Sunnah Fasting Reminder */}
      <section className="dayflow-card-warm rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <CalendarHeart className="h-5 w-5 text-[#B45309]" aria-hidden="true" />
              <h1 className="text-xl font-extrabold text-[#0F2C59]">مركز الصيام</h1>
            </div>
            <p className="mt-1 text-xs font-bold text-[#B45309]">{fastingInfo.hijriDateFormatted}</p>
            <p className="mt-1.5 text-sm font-bold text-[#0F2C59]">{fastingInfo.todayStatusLabel}</p>
            <p className="mt-1 text-xs text-slate-600">{fastingInfo.upcomingTip}</p>
          </div>
          {(fastingInfo.isMondayOrThursday || fastingInfo.isWhiteDay) && (
            <span className="rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-extrabold text-[#059669]">
              يوم صيام سنة مستحب
            </span>
          )}
        </div>
      </section>

      {/* Separated Monthly & Overall Totals */}
      <section aria-label="إحصائيات الصيام المفصلة" className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="dayflow-card rounded-3xl p-4">
          <p className="text-xs font-bold text-[#B45309]">صيام رمضان (الشهر المعروض)</p>
          <p
            data-testid="fasting-ramadan-count"
            className="mt-1 tabular-nums text-2xl font-extrabold text-[#0F2C59]"
          >
            {monthSummary.ramadanCompleted} يوم
          </p>
          <p className="mt-1 text-xs text-slate-500">
            منوي: {monthSummary.ramadanPlanned} · بعذر/غير مصام: {monthSummary.ramadanExcused}
          </p>
        </div>

        <div className="dayflow-card rounded-3xl p-4">
          <p className="text-xs font-bold text-[#059669]">صيام التطوع والسنة (الشهر المعروض)</p>
          <p
            data-testid="fasting-voluntary-count"
            className="mt-1 tabular-nums text-2xl font-extrabold text-[#0F2C59]"
          >
            {monthSummary.voluntaryCompleted} يوم
          </p>
          <p className="mt-1 text-xs text-slate-500">
            منوي: {monthSummary.voluntaryPlanned} · لم يُصم: {monthSummary.voluntaryExcused}
          </p>
        </div>

        <div className="dayflow-card rounded-3xl p-4">
          <p className="text-xs font-bold text-[#0F2C59]">المخصص والإجمالي العام</p>
          <p className="mt-1 tabular-nums text-2xl font-extrabold text-[#0F2C59]">
            {allTimeSummary.totalCompleted} يوم
          </p>
          <p className="mt-1 text-xs text-slate-500">
            مخصص هذا الشهر: {monthSummary.customCompleted} (منوي {monthSummary.customPlanned})
          </p>
        </div>
      </section>

      {/* Add / Edit Fasting Record Form */}
      <section aria-label="تسجيل أو تعديل يوم صيام" className="dayflow-card rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg font-extrabold text-[#0F2C59]">
              {existingRecord ? 'تعديل سجل الصيام للتاريخ المختار' : 'تسجيل صيام يوم محدد'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              {formatArabicDateKey(selectedDateKey, timeZone)} · لا يتم التحويل التلقائي من منوي إلى متم أو تعليم رمضان آلياً.
            </p>
          </div>
          <label className="flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-[#F4F7FA] px-3 text-xs font-bold text-[#0F2C59]">
            <Calendar className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
            <input
              type="date"
              data-testid="fasting-date-input"
              aria-label="تاريخ الصيام"
              value={selectedDateKey}
              onChange={(e) => {
                if (e.target.value) loadDateIntoForm(e.target.value);
              }}
              className="bg-transparent text-xs font-bold text-[#0F2C59] focus:outline-none"
            />
          </label>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {formError && (
            <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
              {formError}
            </p>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <p className="mb-2 text-xs font-bold text-slate-700">فئة الصيام</p>
              <div className="flex flex-wrap gap-2">
                {(['ramadan', 'voluntary', 'custom'] as FastingCategory[]).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    data-testid={`fasting-cat-${cat}`}
                    onClick={() => setCategory(cat)}
                    aria-pressed={category === cat}
                    className={`min-h-[44px] rounded-xl border px-3.5 text-xs font-bold transition-colors ${
                      category === cat
                        ? 'border-[#0F2C59] bg-[#0F2C59] text-white'
                        : 'border-slate-200 bg-[#F4F7FA] text-slate-700 hover:border-[#0F2C59]/35'
                    }`}
                  >
                    {FASTING_CATEGORY_LABELS[cat]}
                  </button>
                ))}
              </div>
              {category === 'custom' && (
                <input
                  type="text"
                  data-testid="fasting-custom-label"
                  value={customCategoryLabel}
                  onChange={(e) => setCustomCategoryLabel(e.target.value)}
                  placeholder="مثال: قضاء يوم، ست من شوال، عاشوراء..."
                  className="mt-2.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-[#0F2C59]"
                />
              )}
            </div>

            <div>
              <p className="mb-2 text-xs font-bold text-slate-700">الحالة</p>
              <div className="flex flex-wrap gap-2">
                {(['completed', 'planned', 'excused_or_not_observed'] as FastingStatus[]).map(
                  (st) => (
                    <button
                      key={st}
                      type="button"
                      data-testid={`fasting-status-${st}`}
                      onClick={() => setStatus(st)}
                      aria-pressed={status === st}
                      className={`min-h-[44px] rounded-xl border px-3.5 text-xs font-bold transition-colors ${
                        status === st
                          ? st === 'completed'
                            ? 'border-[#10B981] bg-[#10B981] text-white'
                            : st === 'planned'
                              ? 'border-[#FDB813] bg-[#FDB813] text-[#0F2C59]'
                              : 'border-slate-700 bg-slate-700 text-white'
                          : 'border-slate-200 bg-[#F4F7FA] text-slate-700'
                      }`}
                    >
                      {FASTING_STATUS_LABELS[st]}
                    </button>
                  )
                )}
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">ملاحظة اختيارية</label>
            <input
              type="text"
              data-testid="fasting-note-input"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="مثال: صيام الاثنين بنية السنة أو عذر سفر..."
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-[#0F2C59]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              data-testid="fasting-save-btn"
              className="min-h-[44px] rounded-xl bg-[#0F2C59] px-5 text-xs font-bold text-white hover:bg-[#173D7A]"
            >
              {existingRecord ? 'تحديث سجل الصيام' : 'حفظ سجل الصيام'}
            </button>

            {existingRecord && (
              confirmDeleteKey === selectedDateKey ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-testid="fasting-confirm-delete-btn"
                    onClick={() => {
                      onDeleteFastingRecord(selectedDateKey);
                      setConfirmDeleteKey(null);
                      setNote('');
                    }}
                    className="min-h-[44px] rounded-xl bg-rose-600 px-4 text-xs font-bold text-white"
                  >
                    تأكيد الحذف
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteKey(null)}
                    className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-700"
                  >
                    إلغاء
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  data-testid="fasting-delete-btn"
                  onClick={() => setConfirmDeleteKey(selectedDateKey)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 text-xs font-bold text-rose-700 hover:bg-rose-100"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  <span>حذف سجل هذا اليوم</span>
                </button>
              )
            )}
          </div>
        </form>
      </section>

      {/* Monthly / Historical Fasting Log */}
      <section aria-label="السجل التاريخي للصيام" className="dayflow-card rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold text-[#0F2C59]">سجل الصيام الشهري والتاريخي</h2>
          <div className="flex items-center gap-2">
            <input
              type="month"
              aria-label="تصفية سجل الصيام حسب الشهر"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="min-h-[40px] rounded-xl border border-slate-200 bg-[#F4F7FA] px-3 text-xs font-bold text-[#0F2C59]"
            />
            {monthFilter && (
              <button
                type="button"
                onClick={() => setMonthFilter('')}
                className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700"
              >
                عرض الكل
              </button>
            )}
          </div>
        </div>

        {monthSummary.records.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-slate-100 bg-[#F4F7FA] p-4 text-center text-xs text-slate-600">
            لا توجد سجلات صيام في هذه الفترة بعد.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100">
            {monthSummary.records.map((rec) => (
              <div
                key={rec.dateKey}
                data-testid={`fasting-row-${rec.dateKey}`}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div>
                  <p className="text-sm font-extrabold text-[#0F2C59]">
                    {formatArabicDateKey(rec.dateKey, timeZone)}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {rec.category === 'custom' && rec.customCategoryLabel
                      ? rec.customCategoryLabel
                      : FASTING_CATEGORY_LABELS[rec.category]}{' '}
                    · <span className="font-bold">{FASTING_STATUS_LABELS[rec.status]}</span>
                    {rec.note ? ` · ${rec.note}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => loadDateIntoForm(rec.dateKey)}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-[#0F2C59] hover:bg-sky-50"
                  >
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>تعديل</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteFastingRecord(rec.dateKey)}
                    aria-label={`حذف سجل ${rec.dateKey}`}
                    className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
