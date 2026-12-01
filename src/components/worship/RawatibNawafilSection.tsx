import { useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Calendar,
  Check,
  Edit3,
  Plus,
  Sparkles,
} from 'lucide-react';
import {
  CustomNafilDefinition,
  CustomNafilKind,
  DayFlowStoreV2,
} from '../../utils/dayFlowStoreTypes';
import {
  calculateRawatibStats,
  getDailyLogSafe,
  getMergedCustomNawafil,
  getNafilDayRecord,
} from '../../utils/worshipCenterLogic';
import { RAWATIB_LIST } from '../../utils/worshipData';
import { CUSTOM_NAFIL_KIND_LABELS, formatArabicDateKey } from './worshipUiHelpers';

interface RawatibNawafilSectionProps {
  storeState: DayFlowStoreV2;
  todayDateKey: string;
  timeZone: string;
  onToggleRawatib: (dateKey: string, rawatibId: string, completed: boolean) => void;
  onSetNafilDayRecord: (params: {
    dateKey: string;
    nafilId: string;
    completed: boolean;
    count?: number;
    note?: string;
  }) => void;
  onUpsertCustomNafil: (nafil: CustomNafilDefinition) => void;
  onSetCustomNafilArchived: (nafilId: string, archived: boolean) => void;
}

export function RawatibNawafilSection({
  storeState,
  todayDateKey,
  timeZone,
  onToggleRawatib,
  onSetNafilDayRecord,
  onUpsertCustomNafil,
  onSetCustomNafilArchived,
}: RawatibNawafilSectionProps) {
  const [selectedDateKey, setSelectedDateKey] = useState(todayDateKey);
  const [showArchived, setShowArchived] = useState(false);
  const [confirmArchiveId, setConfirmArchiveId] = useState<string | null>(null);

  // Add / Edit custom nafil form state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingNafil, setEditingNafil] = useState<CustomNafilDefinition | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formKind, setFormKind] = useState<CustomNafilKind>('custom');
  const [formTargetCount, setFormTargetCount] = useState('2');
  const [formUnitLabel, setFormUnitLabel] = useState('ركعة');
  const [formDescription, setFormDescription] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const day = getDailyLogSafe(storeState, selectedDateKey);
  const rawatibStats = calculateRawatibStats(day.optionalWorship.rawatibCompleted);
  const allNawafil = getMergedCustomNawafil(storeState);
  const activeNawafil = allNawafil.filter((n) => !n.archived);
  const archivedNawafil = allNawafil.filter((n) => n.archived);

  const openCreateForm = () => {
    setEditingNafil(null);
    setFormTitle('');
    setFormKind('custom');
    setFormTargetCount('2');
    setFormUnitLabel('ركعة');
    setFormDescription('');
    setFormError(null);
    setIsFormOpen(true);
  };

  const openEditForm = (item: CustomNafilDefinition) => {
    setEditingNafil(item);
    setFormTitle(item.title);
    setFormKind(item.kind);
    setFormTargetCount(item.targetCount ? String(item.targetCount) : '');
    setFormUnitLabel(item.unitLabel ?? '');
    setFormDescription(item.description ?? '');
    setFormError(null);
    setIsFormOpen(true);
  };

  const handleSubmitNafilForm = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = formTitle.trim();
    if (!trimmed) {
      setFormError('يرجى كتابة اسم النافلة أو الورد الاختياري.');
      return;
    }
    const parsedTarget = Number(formTargetCount);
    const nowMs = Date.now();
    const record: CustomNafilDefinition = {
      id: editingNafil?.id ?? `nafil-${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
      title: trimmed,
      description: formDescription.trim() || undefined,
      kind: formKind,
      targetCount:
        formTargetCount.trim() && Number.isFinite(parsedTarget) && parsedTarget >= 1
          ? Math.round(parsedTarget)
          : undefined,
      unitLabel: formUnitLabel.trim() || undefined,
      archived: editingNafil?.archived ?? false,
      isBuiltIn: editingNafil?.isBuiltIn,
      createdAt: editingNafil?.createdAt ?? nowMs,
      updatedAt: nowMs,
    };
    onUpsertCustomNafil(record);
    setIsFormOpen(false);
    setEditingNafil(null);
  };

  return (
    <div className="space-y-6">
      {/* Header & Date Selector */}
      <section className="dayflow-card-warm rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-bold text-[#B45309]">عبادات تطوعية مستقلة عن الفروض</p>
            <h1 className="mt-1 text-xl font-extrabold text-[#0F2C59]">السنن الرواتب والنوافل</h1>
            <p className="mt-1 text-xs text-slate-600">
              {formatArabicDateKey(selectedDateKey, timeZone)} · الرواتب لا تُحتسب تلقائياً عند إتمام الفريضة ولا تؤثر على نسبة الصلوات الخمس.
            </p>
          </div>
          <label className="flex min-h-[44px] items-center gap-2 self-start rounded-xl border border-amber-200 bg-white px-3 text-xs font-bold text-[#0F2C59]">
            <Calendar className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
            <input
              type="date"
              aria-label="تاريخ تتبع الرواتب والنوافل"
              value={selectedDateKey}
              onChange={(e) => {
                if (e.target.value) setSelectedDateKey(e.target.value);
              }}
              className="bg-transparent text-xs font-bold text-[#0F2C59] focus:outline-none"
            />
          </label>
        </div>
      </section>

      {/* Rawatib Checklist */}
      <section aria-label="السنن الرواتب المستقلة" className="dayflow-card rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold text-[#0F2C59]">السنن الرواتب (١٢ ركعة)</h2>
            <p className="mt-0.5 text-xs text-slate-600">
              منجز في هذا اليوم:{' '}
              <span
                data-testid="rawatib-rakaat-count"
                className="tabular-nums font-extrabold text-[#10B981]"
              >
                {rawatibStats.completedRakaat} من {rawatibStats.totalRakaat}
              </span>{' '}
              ركعة ({rawatibStats.completedCount} / {rawatibStats.totalItems} سنن)
            </p>
          </div>
        </div>

        <div className="mt-4 divide-y divide-slate-100">
          {RAWATIB_LIST.map((item) => {
            const checked = Boolean(day.optionalWorship.rawatibCompleted[item.id]);
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`rawatib-toggle-${item.id}`}
                onClick={() => onToggleRawatib(selectedDateKey, item.id, !checked)}
                aria-pressed={checked}
                className="group flex min-h-[54px] w-full items-center justify-between gap-3 rounded-xl px-2 py-2.5 text-right transition-colors hover:bg-sky-50/60"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-all ${
                      checked
                        ? 'border-[#10B981] bg-[#10B981] text-white'
                        : 'border-slate-300 bg-white text-transparent group-hover:border-[#0F2C59]/50'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
                  </span>
                  <div>
                    <p
                      className={`text-sm font-bold ${
                        checked ? 'text-slate-400 line-through' : 'text-[#0F2C59]'
                      }`}
                    >
                      {item.title}
                    </p>
                    <p className="text-xs text-slate-500">{item.timing} · نافلة غير مفروضة</p>
                  </div>
                </div>
                <span className="tabular-nums text-xs font-extrabold text-[#B45309]">
                  {item.rakaat} ركعات
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Configurable Nawafil Section */}
      <section aria-label="النوافل القابلة للتخصيص" className="dayflow-card rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#FDB813]" aria-hidden="true" />
              <h2 className="text-lg font-extrabold text-[#0F2C59]">النوافل والأوراد الاختيارية</h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-600">
              أضف نوافلك المفضلة أو عدّلها؛ الأرشفة تحفظ السجل التاريخي دون حذف.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {archivedNawafil.length > 0 && (
              <button
                type="button"
                onClick={() => setShowArchived((v) => !v)}
                className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                {showArchived
                  ? 'إخفاء المؤرشفة'
                  : `عرض المؤرشفة (${archivedNawafil.length})`}
              </button>
            )}
            <button
              type="button"
              data-testid="add-custom-nafil-btn"
              onClick={openCreateForm}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#0F2C59] px-4 text-xs font-bold text-white hover:bg-[#173D7A]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>إضافة نافلة</span>
            </button>
          </div>
        </div>

        {/* Add / Edit Form */}
        {isFormOpen && (
          <form
            onSubmit={handleSubmitNafilForm}
            data-testid="custom-nafil-form"
            className="mt-4 space-y-3 rounded-2xl border border-sky-200 bg-sky-50/50 p-4"
          >
            <h3 className="text-sm font-extrabold text-[#0F2C59]">
              {editingNafil ? 'تعديل النافلة' : 'إضافة نافلة أو ورد اختياري جديد'}
            </h3>
            {formError && (
              <p role="alert" className="text-xs font-bold text-rose-700">
                {formError}
              </p>
            )}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">الاسم</label>
                <input
                  type="text"
                  data-testid="nafil-title-input"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="مثال: ركعتا الشكر أو صلاة الأوابين"
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-[#0F2C59]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">النوع</label>
                <select
                  value={formKind}
                  onChange={(e) => setFormKind(e.target.value as CustomNafilKind)}
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-[#0F2C59]"
                >
                  {Object.entries(CUSTOM_NAFIL_KIND_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  الهدف الاختياري (عدد)
                </label>
                <input
                  type="number"
                  min={1}
                  value={formTargetCount}
                  onChange={(e) => setFormTargetCount(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-[#0F2C59]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">الوحدة</label>
                <input
                  type="text"
                  value={formUnitLabel}
                  onChange={(e) => setFormUnitLabel(e.target.value)}
                  placeholder="ركعة / مرة / صفحة"
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-[#0F2C59]"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">وصف مختصر (اختياري)</label>
              <input
                type="text"
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                placeholder="ملاحظة أو وقت مفضل..."
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-[#0F2C59]"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                data-testid="nafil-save-btn"
                className="min-h-[44px] rounded-xl bg-[#10B981] px-4 text-xs font-bold text-white hover:bg-[#059669]"
              >
                حفظ
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsFormOpen(false);
                  setEditingNafil(null);
                }}
                className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-700"
              >
                إلغاء
              </button>
            </div>
          </form>
        )}

        {/* Active Nawafil List */}
        <div className="mt-4 space-y-3">
          {activeNawafil.map((nafil) => {
            const log = getNafilDayRecord(day, nafil.id);
            const completed = Boolean(log?.completed);
            return (
              <div
                key={nafil.id}
                data-testid={`nafil-card-${nafil.id}`}
                className={`rounded-2xl border p-4 transition-colors ${
                  completed
                    ? 'border-emerald-200 bg-emerald-50/45'
                    : 'border-slate-100 bg-[#F4F7FA]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      data-testid={`nafil-toggle-${nafil.id}`}
                      onClick={() =>
                        onSetNafilDayRecord({
                          dateKey: selectedDateKey,
                          nafilId: nafil.id,
                          completed: !completed,
                          count: log?.count ?? (!completed ? nafil.targetCount : undefined),
                          note: log?.note,
                        })
                      }
                      aria-pressed={completed}
                      aria-label={`تبديل حالة ${nafil.title}`}
                      className={`mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border transition-all ${
                        completed
                          ? 'border-[#10B981] bg-[#10B981] text-white'
                          : 'border-slate-300 bg-white text-slate-400 hover:border-[#0F2C59]'
                      }`}
                    >
                      <Check className="h-5 w-5 stroke-[2.5]" aria-hidden="true" />
                    </button>
                    <div>
                      <p className="text-sm font-extrabold text-[#0F2C59]">{nafil.title}</p>
                      <p className="text-xs text-slate-500">
                        {CUSTOM_NAFIL_KIND_LABELS[nafil.kind]}
                        {nafil.targetCount
                          ? ` · هدف اختياري: ${nafil.targetCount} ${nafil.unitLabel ?? ''}`
                          : ''}
                      </p>
                      {nafil.description && (
                        <p className="mt-1 text-xs text-slate-600">{nafil.description}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditForm(nafil)}
                      aria-label={`تعديل ${nafil.title}`}
                      className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-[#0F2C59]"
                    >
                      <Edit3 className="h-4 w-4" aria-hidden="true" />
                    </button>
                    {confirmArchiveId === nafil.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          data-testid={`nafil-confirm-archive-${nafil.id}`}
                          onClick={() => {
                            onSetCustomNafilArchived(nafil.id, true);
                            setConfirmArchiveId(null);
                          }}
                          className="min-h-[40px] rounded-xl bg-amber-600 px-2.5 text-xs font-bold text-white"
                        >
                          تأكيد الأرشفة
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmArchiveId(null)}
                          className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-600"
                        >
                          إلغاء
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        data-testid={`nafil-archive-${nafil.id}`}
                        onClick={() => setConfirmArchiveId(nafil.id)}
                        aria-label={`أرشفة ${nafil.title}`}
                        className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-amber-700"
                      >
                        <Archive className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Optional Daily Count & Note */}
                <div className="mt-3 grid grid-cols-1 gap-2 border-t border-slate-200/70 pt-3 sm:grid-cols-12">
                  <div className="sm:col-span-4">
                    <label className="mb-1 block text-[11px] font-bold text-slate-500">
                      العدد المسجل ({nafil.unitLabel ?? 'مرة'})
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={log?.count ?? ''}
                      placeholder={nafil.targetCount ? String(nafil.targetCount) : '0'}
                      onChange={(e) => {
                        const val = e.target.value;
                        const num = val === '' ? undefined : Math.max(0, Number(val));
                        onSetNafilDayRecord({
                          dateKey: selectedDateKey,
                          nafilId: nafil.id,
                          completed,
                          count: num,
                          note: log?.note,
                        });
                      }}
                      className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-[#0F2C59]"
                    />
                  </div>
                  <div className="sm:col-span-8">
                    <label className="mb-1 block text-[11px] font-bold text-slate-500">
                      ملاحظة اليوم (اختياري)
                    </label>
                    <input
                      type="text"
                      value={log?.note ?? ''}
                      placeholder="ملاحظة لطيفة أو تيسير..."
                      onChange={(e) =>
                        onSetNafilDayRecord({
                          dateKey: selectedDateKey,
                          nafilId: nafil.id,
                          completed,
                          count: log?.count,
                          note: e.target.value,
                        })
                      }
                      className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-[#0F2C59]"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Archived Nawafil View (Historical logs always preserved) */}
        {showArchived && archivedNawafil.length > 0 && (
          <div className="mt-5 border-t border-slate-100 pt-4">
            <h3 className="text-sm font-extrabold text-slate-700">
              النوافل المؤرشفة (محفوظة مع سجلاتها التاريخية)
            </h3>
            <div className="mt-2 space-y-2">
              {archivedNawafil.map((nafil) => {
                const log = getNafilDayRecord(day, nafil.id);
                return (
                  <div
                    key={nafil.id}
                    data-testid={`archived-nafil-${nafil.id}`}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3.5"
                  >
                    <div>
                      <p className="text-sm font-bold text-slate-700">{nafil.title}</p>
                      <p className="text-xs text-slate-500">
                        سجل هذا التاريخ: {log?.completed ? 'منجز' : 'غير مسجل'}
                        {typeof log?.count === 'number' ? ` (${log.count})` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      data-testid={`nafil-restore-${nafil.id}`}
                      onClick={() => onSetCustomNafilArchived(nafil.id, false)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-[#0F2C59] hover:bg-sky-50"
                    >
                      <ArchiveRestore className="h-4 w-4" aria-hidden="true" />
                      <span>استعادة للقائمة النشطة</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
