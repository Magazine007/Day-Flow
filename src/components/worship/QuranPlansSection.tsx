import { useState } from 'react';
import {
  BookOpen,
  Check,
  Edit3,
  Headphones,
  Info,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {
  DayFlowStoreV2,
  QuranLearningSession,
  QuranMemorizationPlan,
  QuranQualityScore,
  QuranRevisionPlan,
} from '../../utils/dayFlowStoreTypes';
import { QURAN_SURAHS, getSurahByNumber } from '../../utils/egyptianRecitersDb';
import {
  countUniqueMemorizedAyahsInPlan,
  getQuranSessionsForPlan,
  getWorshipCenterState,
  validateAyahRange,
} from '../../utils/worshipCenterLogic';
import { QuranStreamStatus } from '../GlobalQuranPlayer';

const WEEKDAY_LABELS_AR: Array<{ day: number; label: string }> = [
  { day: 6, label: 'السبت' },
  { day: 0, label: 'الأحد' },
  { day: 1, label: 'الاثنين' },
  { day: 2, label: 'الثلاثاء' },
  { day: 3, label: 'الأربعاء' },
  { day: 4, label: 'الخميس' },
  { day: 5, label: 'الجمعة' },
];

interface QuranPlansSectionProps {
  storeState: DayFlowStoreV2;
  todayDateKey: string;
  globalQuranStatus: QuranStreamStatus;
  globalQuranSurahNumber: number;
  onPlaySurahInGlobalPlayer: (surahNumber: number) => void;
  onOpenGlobalQuran: () => void;
  onUpsertMemorizationPlan: (plan: QuranMemorizationPlan) => void;
  onDeleteMemorizationPlan: (planId: string) => void;
  onMarkMemorizedRange: (planId: string, startAyah: number, endAyah: number) => void;
  onUpsertRevisionPlan: (plan: QuranRevisionPlan) => void;
  onDeleteRevisionPlan: (planId: string) => void;
  onUpsertLearningSession: (session: QuranLearningSession) => void;
  onDeleteLearningSession: (sessionId: string) => void;
}

export function QuranPlansSection({
  storeState,
  todayDateKey,
  globalQuranStatus,
  globalQuranSurahNumber,
  onPlaySurahInGlobalPlayer,
  onOpenGlobalQuran,
  onUpsertMemorizationPlan,
  onDeleteMemorizationPlan,
  onMarkMemorizedRange,
  onUpsertRevisionPlan,
  onDeleteRevisionPlan,
  onUpsertLearningSession,
  onDeleteLearningSession,
}: QuranPlansSectionProps) {
  const [workflowTab, setWorkflowTab] = useState<'memorization' | 'revision'>('memorization');
  const wc = getWorshipCenterState(storeState);

  // Memorization Plan Form State
  const [memFormOpen, setMemFormOpen] = useState(false);
  const [editingMemPlan, setEditingMemPlan] = useState<QuranMemorizationPlan | null>(null);
  const [memSurah, setMemSurah] = useState(67); // Al-Mulk
  const [memStart, setMemStart] = useState('1');
  const [memEnd, setMemEnd] = useState('30');
  const [memDailyTarget, setMemDailyTarget] = useState('5');
  const [memPreferredDays, setMemPreferredDays] = useState<number[]>([0, 1, 2, 3, 4]);
  const [memNotes, setMemNotes] = useState('');
  const [memError, setMemError] = useState<string | null>(null);

  // Revision Plan Form State
  const [revFormOpen, setRevFormOpen] = useState(false);
  const [editingRevPlan, setEditingRevPlan] = useState<QuranRevisionPlan | null>(null);
  const [revSurah, setRevSurah] = useState(18);
  const [revStart, setRevStart] = useState('1');
  const [revEnd, setRevEnd] = useState('110');
  const [revTargetLabel, setRevTargetLabel] = useState('مراجعة نصف السورة أسبوعياً');
  const [revFrequencyDays, setRevFrequencyDays] = useState('3');
  const [revNotes, setRevNotes] = useState('');
  const [revError, setRevError] = useState<string | null>(null);

  // Mark Memorized Range inline form per plan
  const [markRangePlanId, setMarkRangePlanId] = useState<string | null>(null);
  const [markStart, setMarkStart] = useState('1');
  const [markEnd, setMarkEnd] = useState('5');
  const [markError, setMarkError] = useState<string | null>(null);

  // Session Log / Edit inline form
  const [sessionPlanTarget, setSessionPlanTarget] = useState<{
    planId: string;
    planKind: 'memorization' | 'revision';
    surahNumber: number;
    defaultStart: number;
    defaultEnd: number;
  } | null>(null);
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [sessDateKey, setSessDateKey] = useState(todayDateKey);
  const [sessStartAyah, setSessStartAyah] = useState('1');
  const [sessEndAyah, setSessEndAyah] = useState('5');
  const [sessDuration, setSessDuration] = useState('15');
  const [sessQuality, setSessQuality] = useState<QuranQualityScore>(4);
  const [sessNotes, setSessNotes] = useState('');
  const [sessError, setSessError] = useState<string | null>(null);

  const openCreateMem = () => {
    setEditingMemPlan(null);
    setMemSurah(67);
    setMemStart('1');
    setMemEnd(String(getSurahByNumber(67).ayahCount));
    setMemDailyTarget('5');
    setMemPreferredDays([0, 1, 2, 3, 4]);
    setMemNotes('');
    setMemError(null);
    setMemFormOpen(true);
  };

  const openEditMem = (plan: QuranMemorizationPlan) => {
    setEditingMemPlan(plan);
    setMemSurah(plan.surahNumber);
    setMemStart(String(plan.startAyah));
    setMemEnd(String(plan.endAyah));
    setMemDailyTarget(String(plan.dailyAyahTarget));
    setMemPreferredDays(plan.preferredDays);
    setMemNotes(plan.notes ?? '');
    setMemError(null);
    setMemFormOpen(true);
  };

  const handleSaveMemPlan = (e: React.FormEvent) => {
    e.preventDefault();
    const sAyah = Number(memStart);
    const eAyah = Number(memEnd);
    const check = validateAyahRange(memSurah, sAyah, eAyah);
    if (!check.valid) {
      setMemError(check.errorAr ?? 'نطاق الآيات غير صالح.');
      return;
    }
    const target = Math.round(Number(memDailyTarget));
    if (!Number.isFinite(target) || target < 1) {
      setMemError('الهدف اليومي يجب أن يكون آية واحدة على الأقل.');
      return;
    }
    const nowMs = Date.now();
    onUpsertMemorizationPlan({
      id: editingMemPlan?.id ?? `qmem-${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
      surahNumber: memSurah,
      startAyah: sAyah,
      endAyah: eAyah,
      dailyAyahTarget: target,
      preferredDays: memPreferredDays,
      memorizedRanges: editingMemPlan?.memorizedRanges ?? [],
      notes: memNotes.trim() || undefined,
      archived: editingMemPlan?.archived ?? false,
      createdAt: editingMemPlan?.createdAt ?? nowMs,
      updatedAt: nowMs,
    });
    setMemFormOpen(false);
    setEditingMemPlan(null);
    setMemError(null);
  };

  const openCreateRev = () => {
    setEditingRevPlan(null);
    setRevSurah(18);
    setRevStart('1');
    setRevEnd(String(getSurahByNumber(18).ayahCount));
    setRevTargetLabel('مراجعة ورد من السورة كل ٣ أيام');
    setRevFrequencyDays('3');
    setRevNotes('');
    setRevError(null);
    setRevFormOpen(true);
  };

  const openEditRev = (plan: QuranRevisionPlan) => {
    setEditingRevPlan(plan);
    setRevSurah(plan.surahNumber);
    setRevStart(String(plan.startAyah));
    setRevEnd(String(plan.endAyah));
    setRevTargetLabel(plan.recurringTargetLabel);
    setRevFrequencyDays(String(plan.frequencyDays));
    setRevNotes(plan.notes ?? '');
    setRevError(null);
    setRevFormOpen(true);
  };

  const handleSaveRevPlan = (e: React.FormEvent) => {
    e.preventDefault();
    const sAyah = Number(revStart);
    const eAyah = Number(revEnd);
    const check = validateAyahRange(revSurah, sAyah, eAyah);
    if (!check.valid) {
      setRevError(check.errorAr ?? 'نطاق الآيات غير صالح.');
      return;
    }
    if (!revTargetLabel.trim()) {
      setRevError('يرجى إدخال وصف هدف المراجعة.');
      return;
    }
    const freq = Math.max(1, Math.round(Number(revFrequencyDays) || 1));
    const nowMs = Date.now();
    onUpsertRevisionPlan({
      id: editingRevPlan?.id ?? `qrev-${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
      surahNumber: revSurah,
      startAyah: sAyah,
      endAyah: eAyah,
      recurringTargetLabel: revTargetLabel.trim(),
      frequencyDays: freq,
      notes: revNotes.trim() || undefined,
      archived: editingRevPlan?.archived ?? false,
      createdAt: editingRevPlan?.createdAt ?? nowMs,
      updatedAt: nowMs,
    });
    setRevFormOpen(false);
    setEditingRevPlan(null);
    setRevError(null);
  };

  const openSessionLogger = (params: {
    planId: string;
    planKind: 'memorization' | 'revision';
    surahNumber: number;
    defaultStart: number;
    defaultEnd: number;
    existing?: QuranLearningSession;
  }) => {
    setSessionPlanTarget({
      planId: params.planId,
      planKind: params.planKind,
      surahNumber: params.surahNumber,
      defaultStart: params.defaultStart,
      defaultEnd: params.defaultEnd,
    });
    setEditingSessionId(params.existing?.id ?? null);
    setSessDateKey(params.existing?.dateKey ?? todayDateKey);
    setSessStartAyah(String(params.existing?.startAyah ?? params.defaultStart));
    setSessEndAyah(String(params.existing?.endAyah ?? params.defaultEnd));
    setSessDuration(String(params.existing?.durationMinutes ?? 15));
    setSessQuality(params.existing?.qualityScore ?? 4);
    setSessNotes(params.existing?.notes ?? '');
    setSessError(null);
  };

  const handleSaveSession = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionPlanTarget) return;
    const sAyah = Number(sessStartAyah);
    const eAyah = Number(sessEndAyah);
    const check = validateAyahRange(sessionPlanTarget.surahNumber, sAyah, eAyah);
    if (!check.valid) {
      setSessError(check.errorAr ?? 'نطاق الآيات غير صالح.');
      return;
    }
    if (sAyah < sessionPlanTarget.defaultStart || eAyah > sessionPlanTarget.defaultEnd) {
      setSessError(
        `يجب أن يظل النطاق ضمن آيات الخطة (${sessionPlanTarget.defaultStart}–${sessionPlanTarget.defaultEnd}).`
      );
      return;
    }
    const dur = Math.round(Number(sessDuration));
    if (!Number.isFinite(dur) || dur < 1) {
      setSessError('مدة الجلسة يجب أن تكون دقيقة واحدة على الأقل.');
      return;
    }
    const nowMs = Date.now();
    onUpsertLearningSession({
      id: editingSessionId ?? `qsess-${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
      planId: sessionPlanTarget.planId,
      planKind: sessionPlanTarget.planKind,
      dateKey: sessDateKey,
      surahNumber: sessionPlanTarget.surahNumber,
      startAyah: sAyah,
      endAyah: eAyah,
      durationMinutes: dur,
      qualityScore: sessQuality,
      notes: sessNotes.trim() || undefined,
      createdAt: nowMs,
      updatedAt: nowMs,
    });
    setSessionPlanTarget(null);
    setEditingSessionId(null);
  };

  return (
    <div className="space-y-6">
      {/* Header & Global Quran Player Integration Banner */}
      <section className="dayflow-card-warm rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-bold text-[#B45309]">مساران منفصلان · الحفظ والمراجعة</p>
            <h1 className="mt-1 text-xl font-extrabold text-[#0F2C59]">خطط حفظ القرآن ومراجعته</h1>
            <p className="mt-1 flex items-start gap-1.5 text-xs text-slate-600">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F2C59]" aria-hidden="true" />
              <span>
                الاعتماد هنا على أرقام السور والآيات الدقيقة (١١٤ سورة) دون أرقام صفحات افتراضية؛ والاستماع في مشغل القرآن لا يعلم الحفظ تلقائياً.
              </span>
            </p>
          </div>
          <button
            type="button"
            data-testid="quran-open-drawer-btn"
            onClick={onOpenGlobalQuran}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-2xl bg-[#0F2C59] px-4 text-xs font-bold text-white hover:bg-[#173D7A]"
          >
            <Headphones className="h-4 w-4 text-[#FDB813]" aria-hidden="true" />
            <span>
              فتح مشغل القرآن ({getSurahByNumber(globalQuranSurahNumber).nameAr})
            </span>
          </button>
        </div>

        {/* Separated Workflow Switcher */}
        <div role="tablist" aria-label="اختيار مسار القرآن" className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            role="tab"
            data-testid="quran-tab-memorization"
            aria-selected={workflowTab === 'memorization'}
            onClick={() => setWorkflowTab('memorization')}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-4 text-xs font-bold ${
              workflowTab === 'memorization'
                ? 'border-[#0F2C59] bg-[#0F2C59] text-white'
                : 'border-amber-200 bg-white text-[#0F2C59]'
            }`}
          >
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            <span>خطط الحفظ الجديد ({wc.quranMemorizationPlans.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            data-testid="quran-tab-revision"
            aria-selected={workflowTab === 'revision'}
            onClick={() => setWorkflowTab('revision')}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-4 text-xs font-bold ${
              workflowTab === 'revision'
                ? 'border-[#0F2C59] bg-[#0F2C59] text-white'
                : 'border-amber-200 bg-white text-[#0F2C59]'
            }`}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>خطط المراجعة والتثبيت ({wc.quranRevisionPlans.length})</span>
          </button>
        </div>
      </section>

      {/* Inline Session Logger / Editor Modal-less Card */}
      {sessionPlanTarget && (
        <section
          aria-label="تسجيل جلسة حفظ أو مراجعة"
          className="dayflow-card rounded-3xl border-2 border-[#10B981]/50 p-5"
        >
          <h2 className="text-base font-extrabold text-[#0F2C59]">
            {editingSessionId ? 'تعديل جلسة' : 'تسجيل جلسة'}{' '}
            {sessionPlanTarget.planKind === 'memorization' ? 'حفظ' : 'مراجعة'} · سورة{' '}
            {getSurahByNumber(sessionPlanTarget.surahNumber).nameAr}
          </h2>
          <form onSubmit={handleSaveSession} className="mt-3 space-y-3">
            {sessError && (
              <p role="alert" className="text-xs font-bold text-rose-700">
                {sessError}
              </p>
            )}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">التاريخ</label>
                <input
                  type="date"
                  value={sessDateKey}
                  onChange={(e) => setSessDateKey(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-[#0F2C59]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">من آية</label>
                <input
                  type="number"
                  min={1}
                  data-testid="quran-sess-start-ayah"
                  value={sessStartAyah}
                  onChange={(e) => setSessStartAyah(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-[#0F2C59]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">إلى آية</label>
                <input
                  type="number"
                  min={1}
                  data-testid="quran-sess-end-ayah"
                  value={sessEndAyah}
                  onChange={(e) => setSessEndAyah(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-[#0F2C59]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">المدة (دقيقة)</label>
                <input
                  type="number"
                  min={1}
                  data-testid="quran-sess-duration"
                  value={sessDuration}
                  onChange={(e) => setSessDuration(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-[#0F2C59]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">الإتقان (١–٥)</label>
                <select
                  data-testid="quran-sess-quality"
                  value={sessQuality}
                  onChange={(e) => setSessQuality(Number(e.target.value) as QuranQualityScore)}
                  className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-[#0F2C59]"
                >
                  <option value={5}>٥ - متقن جداً</option>
                  <option value={4}>٤ - جيد جداً</option>
                  <option value={3}>٣ - متوسط</option>
                  <option value={2}>٢ - يحتاج تكراراً</option>
                  <option value={1}>١ - بداية التثبيت</option>
                </select>
              </div>
            </div>
            <input
              type="text"
              value={sessNotes}
              onChange={(e) => setSessNotes(e.target.value)}
              placeholder="ملاحظة عن الآيات أو التثبيت (اختياري)..."
              className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-[#0F2C59]"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                data-testid="quran-sess-save-btn"
                className="min-h-[42px] rounded-xl bg-[#10B981] px-4 text-xs font-bold text-white hover:bg-[#059669]"
              >
                حفظ الجلسة
              </button>
              <button
                type="button"
                onClick={() => setSessionPlanTarget(null)}
                className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-700"
              >
                إلغاء
              </button>
            </div>
          </form>
        </section>
      )}

      {/* WORKFLOW 1: MEMORIZATION PLANS */}
      {workflowTab === 'memorization' && (
        <section aria-label="خطط الحفظ" className="dayflow-card rounded-3xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-[#0F2C59]">خطط الحفظ الجديد</h2>
              <p className="mt-0.5 text-xs text-slate-600">
                اختر السورة ونطاق الآيات الدقيق، ثم علّم الآيات المحفوظة أو سجّل جلساتك.
              </p>
            </div>
            <button
              type="button"
              data-testid="quran-add-mem-plan-btn"
              onClick={openCreateMem}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#0F2C59] px-4 text-xs font-bold text-white hover:bg-[#173D7A]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>إنشاء خطة حفظ</span>
            </button>
          </div>

          {memFormOpen && (
            <form
              onSubmit={handleSaveMemPlan}
              data-testid="quran-mem-form"
              className="mt-4 space-y-3 rounded-2xl border border-sky-200 bg-sky-50/55 p-4"
            >
              <h3 className="text-sm font-extrabold text-[#0F2C59]">
                {editingMemPlan ? 'تعديل خطة الحفظ' : 'خطة حفظ جديدة'}
              </h3>
              {memError && (
                <p role="alert" className="text-xs font-bold text-rose-700">
                  {memError}
                </p>
              )}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-bold text-slate-700">السورة</label>
                  <select
                    data-testid="mem-surah-select"
                    value={memSurah}
                    onChange={(e) => {
                      const num = Number(e.target.value);
                      setMemSurah(num);
                      setMemStart('1');
                      setMemEnd(String(getSurahByNumber(num).ayahCount));
                    }}
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-[#0F2C59]"
                  >
                    {QURAN_SURAHS.map((s) => (
                      <option key={s.number} value={s.number}>
                        {s.number}. سورة {s.nameAr} ({s.ayahCount} آية)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">من آية</label>
                  <input
                    type="number"
                    min={1}
                    data-testid="mem-start-input"
                    value={memStart}
                    onChange={(e) => setMemStart(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-[#0F2C59]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">إلى آية</label>
                  <input
                    type="number"
                    min={1}
                    data-testid="mem-end-input"
                    value={memEnd}
                    onChange={(e) => setMemEnd(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-[#0F2C59]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div className="sm:col-span-4">
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    الهدف اليومي (عدد الآيات)
                  </label>
                  <input
                    type="number"
                    min={1}
                    data-testid="mem-daily-target-input"
                    value={memDailyTarget}
                    onChange={(e) => setMemDailyTarget(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-[#0F2C59]"
                  />
                </div>
                <div className="sm:col-span-8">
                  <p className="mb-1 text-xs font-bold text-slate-700">الأيام المفضلة</p>
                  <div className="flex flex-wrap gap-1.5">
                    {WEEKDAY_LABELS_AR.map(({ day, label }) => {
                      const active = memPreferredDays.includes(day);
                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() =>
                            setMemPreferredDays((prev) =>
                              prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
                            )
                          }
                          aria-pressed={active}
                          className={`min-h-[38px] rounded-xl border px-2.5 text-xs font-bold ${
                            active
                              ? 'border-[#0F2C59] bg-[#0F2C59] text-white'
                              : 'border-slate-200 bg-white text-slate-700'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <input
                type="text"
                value={memNotes}
                onChange={(e) => setMemNotes(e.target.value)}
                placeholder="ملاحظة اختيارية (تفسير أو ترديد)..."
                className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-[#0F2C59]"
              />

              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  data-testid="mem-save-plan-btn"
                  className="min-h-[44px] rounded-xl bg-[#10B981] px-4 text-xs font-bold text-white hover:bg-[#059669]"
                >
                  حفظ الخطة
                </button>
                <button
                  type="button"
                  onClick={() => setMemFormOpen(false)}
                  className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-700"
                >
                  إلغاء
                </button>
              </div>
            </form>
          )}

          {wc.quranMemorizationPlans.length === 0 ? (
            <p className="mt-4 rounded-2xl border border-slate-100 bg-[#F4F7FA] p-5 text-center text-xs text-slate-600">
              لم تنشئ أي خطة حفظ بعد — ابدأ بسورة قصيرة أو نطاق آيات مريح.
            </p>
          ) : (
            <div className="mt-4 space-y-4">
              {wc.quranMemorizationPlans.map((plan) => {
                const surah = getSurahByNumber(plan.surahNumber);
                const progress = countUniqueMemorizedAyahsInPlan(plan);
                const sessions = getQuranSessionsForPlan(wc.quranLearningSessions, plan.id);
                const isPlayingThis =
                  globalQuranStatus === 'playing' && globalQuranSurahNumber === plan.surahNumber;

                return (
                  <article
                    key={plan.id}
                    data-testid={`mem-plan-card-${plan.id}`}
                    className="rounded-2xl border border-slate-200/80 bg-[#F4F7FA] p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="text-base font-extrabold text-[#0F2C59]">
                          سورة {surah.nameAr} · الآيات {plan.startAyah}–{plan.endAyah}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-600">
                          الهدف اليومي: {plan.dailyAyahTarget} آيات · المحفوظ الفريد:{' '}
                          <span
                            data-testid={`mem-plan-progress-${plan.id}`}
                            className="tabular-nums font-extrabold text-[#059669]"
                          >
                            {progress.memorizedCount} / {progress.targetCount} آية ({progress.percent}%)
                          </span>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          data-testid={`mem-play-surah-${plan.id}`}
                          onClick={() => onPlaySurahInGlobalPlayer(plan.surahNumber)}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 text-xs font-bold text-[#B45309] hover:bg-amber-100"
                        >
                          <Headphones className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{isPlayingThis ? 'تُتلى الآن' : 'استماع للسورة'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditMem(plan)}
                          aria-label="تعديل خطة الحفظ"
                          className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-slate-200 bg-white text-[#0F2C59]"
                        >
                          <Edit3 className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          data-testid={`mem-delete-${plan.id}`}
                          onClick={() => onDeleteMemorizationPlan(plan.id)}
                          aria-label="حذف خطة الحفظ"
                          className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-700"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white">
                      <div
                        className="h-full rounded-full bg-[#10B981] transition-all duration-300"
                        style={{ width: `${progress.percent}%` }}
                      />
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        data-testid={`mem-open-mark-${plan.id}`}
                        onClick={() => {
                          setMarkRangePlanId(markRangePlanId === plan.id ? null : plan.id);
                          setMarkStart(String(plan.startAyah));
                          setMarkEnd(
                            String(Math.min(plan.endAyah, plan.startAyah + plan.dailyAyahTarget - 1))
                          );
                          setMarkError(null);
                        }}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#10B981] px-3 text-xs font-bold text-white hover:bg-[#059669]"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>تعليم آيات محفوظة</span>
                      </button>

                      <button
                        type="button"
                        data-testid={`mem-open-session-${plan.id}`}
                        onClick={() =>
                          openSessionLogger({
                            planId: plan.id,
                            planKind: 'memorization',
                            surahNumber: plan.surahNumber,
                            defaultStart: plan.startAyah,
                            defaultEnd: plan.endAyah,
                          })
                        }
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-[#0F2C59] hover:bg-sky-50"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>تسجيل جلسة حفظ ({sessions.length})</span>
                      </button>
                    </div>

                    {/* Mark Memorized Range Inline Form */}
                    {markRangePlanId === plan.id && (
                      <div className="mt-3 flex flex-wrap items-end gap-2 rounded-xl border border-emerald-200 bg-white p-3">
                        {markError && (
                          <p role="alert" className="w-full text-xs font-bold text-rose-700">
                            {markError}
                          </p>
                        )}
                        <div>
                          <label className="mb-1 block text-[11px] font-bold text-slate-600">
                            من آية
                          </label>
                          <input
                            type="number"
                            min={plan.startAyah}
                            max={plan.endAyah}
                            data-testid={`mark-start-${plan.id}`}
                            value={markStart}
                            onChange={(e) => setMarkStart(e.target.value)}
                            className="min-h-[38px] w-24 rounded-lg border border-slate-200 px-2.5 text-xs font-bold text-[#0F2C59]"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-bold text-slate-600">
                            إلى آية
                          </label>
                          <input
                            type="number"
                            min={plan.startAyah}
                            max={plan.endAyah}
                            data-testid={`mark-end-${plan.id}`}
                            value={markEnd}
                            onChange={(e) => setMarkEnd(e.target.value)}
                            className="min-h-[38px] w-24 rounded-lg border border-slate-200 px-2.5 text-xs font-bold text-[#0F2C59]"
                          />
                        </div>
                        <button
                          type="button"
                          data-testid={`mark-submit-${plan.id}`}
                          onClick={() => {
                            const sA = Number(markStart);
                            const eA = Number(markEnd);
                            const check = validateAyahRange(plan.surahNumber, sA, eA);
                            if (!check.valid || sA < plan.startAyah || eA > plan.endAyah) {
                              setMarkError(
                                check.errorAr ??
                                  `النطاق يجب أن يكون بين ${plan.startAyah} و ${plan.endAyah}.`
                              );
                              return;
                            }
                            onMarkMemorizedRange(plan.id, sA, eA);
                            setMarkRangePlanId(null);
                            setMarkError(null);
                          }}
                          className="min-h-[38px] rounded-lg bg-[#0F2C59] px-3 text-xs font-bold text-white"
                        >
                          تثبيت الحفظ
                        </button>
                      </div>
                    )}

                    {/* Sessions List for Plan */}
                    {sessions.length > 0 && (
                      <div className="mt-3 space-y-1.5 border-t border-slate-200/80 pt-3">
                        {sessions.slice(0, 5).map((sess) => (
                          <div
                            key={sess.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-xs"
                          >
                            <span className="font-semibold text-[#0F2C59]">
                              {sess.dateKey} · آيات {sess.startAyah}–{sess.endAyah} ·{' '}
                              {sess.durationMinutes} د · إتقان {sess.qualityScore}/5
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  openSessionLogger({
                                    planId: plan.id,
                                    planKind: 'memorization',
                                    surahNumber: plan.surahNumber,
                                    defaultStart: plan.startAyah,
                                    defaultEnd: plan.endAyah,
                                    existing: sess,
                                  })
                                }
                                aria-label="تعديل الجلسة"
                                className="rounded-lg p-1.5 text-slate-600 hover:bg-sky-50"
                              >
                                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteLearningSession(sess.id)}
                                aria-label="حذف الجلسة"
                                className="rounded-lg p-1.5 text-rose-700 hover:bg-rose-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* WORKFLOW 2: REVISION PLANS */}
      {workflowTab === 'revision' && (
        <section aria-label="خطط المراجعة" className="dayflow-card rounded-3xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-[#0F2C59]">خطط المراجعة والتثبيت</h2>
              <p className="mt-0.5 text-xs text-slate-600">
                أدر جداول مراجعة السور المحفوظة وسجل جودة التثبيت بعد كل جلسة مراجعة.
              </p>
            </div>
            <button
              type="button"
              data-testid="quran-add-rev-plan-btn"
              onClick={openCreateRev}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#0F2C59] px-4 text-xs font-bold text-white hover:bg-[#173D7A]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>إنشاء خطة مراجعة</span>
            </button>
          </div>

          {revFormOpen && (
            <form
              onSubmit={handleSaveRevPlan}
              data-testid="quran-rev-form"
              className="mt-4 space-y-3 rounded-2xl border border-sky-200 bg-sky-50/55 p-4"
            >
              <h3 className="text-sm font-extrabold text-[#0F2C59]">
                {editingRevPlan ? 'تعديل خطة المراجعة' : 'خطة مراجعة جديدة'}
              </h3>
              {revError && (
                <p role="alert" className="text-xs font-bold text-rose-700">
                  {revError}
                </p>
              )}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-bold text-slate-700">السورة</label>
                  <select
                    data-testid="rev-surah-select"
                    value={revSurah}
                    onChange={(e) => {
                      const num = Number(e.target.value);
                      setRevSurah(num);
                      setRevStart('1');
                      setRevEnd(String(getSurahByNumber(num).ayahCount));
                    }}
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-[#0F2C59]"
                  >
                    {QURAN_SURAHS.map((s) => (
                      <option key={s.number} value={s.number}>
                        {s.number}. سورة {s.nameAr} ({s.ayahCount} آية)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">من آية</label>
                  <input
                    type="number"
                    min={1}
                    data-testid="rev-start-input"
                    value={revStart}
                    onChange={(e) => setRevStart(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-[#0F2C59]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">إلى آية</label>
                  <input
                    type="number"
                    min={1}
                    data-testid="rev-end-input"
                    value={revEnd}
                    onChange={(e) => setRevEnd(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-[#0F2C59]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div className="sm:col-span-8">
                  <label className="mb-1 block text-xs font-bold text-slate-700">وصف هدف المراجعة</label>
                  <input
                    type="text"
                    data-testid="rev-target-label-input"
                    value={revTargetLabel}
                    onChange={(e) => setRevTargetLabel(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-[#0F2C59]"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="mb-1 block text-xs font-bold text-slate-700">التكرار (كل كم يوم)</label>
                  <input
                    type="number"
                    min={1}
                    value={revFrequencyDays}
                    onChange={(e) => setRevFrequencyDays(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-[#0F2C59]"
                  />
                </div>
              </div>

              <input
                type="text"
                value={revNotes}
                onChange={(e) => setRevNotes(e.target.value)}
                placeholder="ملاحظة اختيارية..."
                className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-[#0F2C59]"
              />

              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  data-testid="rev-save-plan-btn"
                  className="min-h-[44px] rounded-xl bg-[#10B981] px-4 text-xs font-bold text-white hover:bg-[#059669]"
                >
                  حفظ خطة المراجعة
                </button>
                <button
                  type="button"
                  onClick={() => setRevFormOpen(false)}
                  className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-700"
                >
                  إلغاء
                </button>
              </div>
            </form>
          )}

          {wc.quranRevisionPlans.length === 0 ? (
            <p className="mt-4 rounded-2xl border border-slate-100 bg-[#F4F7FA] p-5 text-center text-xs text-slate-600">
              لا توجد خطط مراجعة بعد — أضف سوراً محفوظة لتتبع تثبيتها.
            </p>
          ) : (
            <div className="mt-4 space-y-4">
              {wc.quranRevisionPlans.map((plan) => {
                const surah = getSurahByNumber(plan.surahNumber);
                const sessions = getQuranSessionsForPlan(wc.quranLearningSessions, plan.id);
                const latestSession = sessions[0];
                return (
                  <article
                    key={plan.id}
                    data-testid={`rev-plan-card-${plan.id}`}
                    className="rounded-2xl border border-slate-200/80 bg-[#F4F7FA] p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="text-base font-extrabold text-[#0F2C59]">
                          مراجعة سورة {surah.nameAr} · الآيات {plan.startAyah}–{plan.endAyah}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-600">
                          {plan.recurringTargetLabel} · كل {plan.frequencyDays} أيام
                          {latestSession
                            ? ` · آخر جودة تثبيت: ${latestSession.qualityScore}/5 (${latestSession.dateKey})`
                            : ''}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onPlaySurahInGlobalPlayer(plan.surahNumber)}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 text-xs font-bold text-[#B45309] hover:bg-amber-100"
                        >
                          <Headphones className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>استماع</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditRev(plan)}
                          aria-label="تعديل خطة المراجعة"
                          className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-slate-200 bg-white text-[#0F2C59]"
                        >
                          <Edit3 className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          data-testid={`rev-delete-${plan.id}`}
                          onClick={() => onDeleteRevisionPlan(plan.id)}
                          aria-label="حذف خطة المراجعة"
                          className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-700"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-3">
                      <button
                        type="button"
                        data-testid={`rev-open-session-${plan.id}`}
                        onClick={() =>
                          openSessionLogger({
                            planId: plan.id,
                            planKind: 'revision',
                            surahNumber: plan.surahNumber,
                            defaultStart: plan.startAyah,
                            defaultEnd: plan.endAyah,
                          })
                        }
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#0F2C59] px-3 text-xs font-bold text-white hover:bg-[#173D7A]"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>تسجيل جلسة مراجعة ({sessions.length})</span>
                      </button>
                    </div>

                    {sessions.length > 0 && (
                      <div className="mt-3 space-y-1.5 border-t border-slate-200/80 pt-3">
                        {sessions.slice(0, 5).map((sess) => (
                          <div
                            key={sess.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-xs"
                          >
                            <span className="font-semibold text-[#0F2C59]">
                              {sess.dateKey} · آيات {sess.startAyah}–{sess.endAyah} ·{' '}
                              {sess.durationMinutes} د · إتقان {sess.qualityScore}/5
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  openSessionLogger({
                                    planId: plan.id,
                                    planKind: 'revision',
                                    surahNumber: plan.surahNumber,
                                    defaultStart: plan.startAyah,
                                    defaultEnd: plan.endAyah,
                                    existing: sess,
                                  })
                                }
                                aria-label="تعديل جلسة المراجعة"
                                className="rounded-lg p-1.5 text-slate-600 hover:bg-sky-50"
                              >
                                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteLearningSession(sess.id)}
                                aria-label="حذف جلسة المراجعة"
                                className="rounded-lg p-1.5 text-rose-700 hover:bg-rose-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
