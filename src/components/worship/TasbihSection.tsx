import { useState } from 'react';
import { BookmarkCheck, RotateCcw, Undo2 } from 'lucide-react';
import { DayFlowStoreV2, TasbihSessionRecord } from '../../utils/dayFlowStoreTypes';
import { playAlertSound, playNavSound, playPopSound } from '../../utils/soundEngine';
import {
  getDailyLogSafe,
  getRecentDateKeys,
  getTasbihTargetForPhrase,
  getWorshipCenterState,
} from '../../utils/worshipCenterLogic';
import { TASBIH_PHRASES } from '../../utils/worshipData';
import { formatShortArabicDateKey, formatTimeMsInZone } from './worshipUiHelpers';

interface RippleWave {
  id: number;
}

interface TasbihSectionProps {
  storeState: DayFlowStoreV2;
  todayDateKey: string;
  timeZone: string;
  onIncrementTasbih: (dhikrId: string) => void;
  onDecrementTasbih: (dhikrId: string) => void;
  onResetTasbihSession: (dhikrId: string) => void;
  onSetTasbihTarget: (dhikrId: string, target: number) => void;
  onLogTasbihSession: (session: TasbihSessionRecord) => void;
}

export function TasbihSection({
  storeState,
  todayDateKey,
  timeZone,
  onIncrementTasbih,
  onDecrementTasbih,
  onResetTasbihSession,
  onSetTasbihTarget,
  onLogTasbihSession,
}: TasbihSectionProps) {
  const [selectedPhraseId, setSelectedPhraseId] = useState(TASBIH_PHRASES[0].id);
  const [ripples, setRipples] = useState<RippleWave[]>([]);
  const [confirmReset, setConfirmReset] = useState(false);
  const [customTargetInput, setCustomTargetInput] = useState('');
  const [sessionStartMs, setSessionStartMs] = useState<number>(() => Date.now());

  const activePhrase =
    TASBIH_PHRASES.find((p) => p.id === selectedPhraseId) ?? TASBIH_PHRASES[0];
  const wc = getWorshipCenterState(storeState);
  const todayLog = getDailyLogSafe(storeState, todayDateKey);

  const sessionCount = wc.activeTasbihSessionCounts[activePhrase.id] ?? 0;
  const todayCount = todayLog.optionalWorship.tasbihByDhikr[activePhrase.id] ?? 0;
  const globalCount = storeState.globalTasbihTotals[activePhrase.id] ?? 0;
  const activeTarget = getTasbihTargetForPhrase(storeState, activePhrase.id);

  const cycleCount = sessionCount % activeTarget;
  const completedCycles = Math.floor(sessionCount / activeTarget);
  const ringProgress =
    sessionCount > 0 && cycleCount === 0
      ? 100
      : Math.round((cycleCount / activeTarget) * 100);

  const totalAllTimeGlobal = Object.values(storeState.globalTasbihTotals).reduce(
    (sum, v) => sum + (Number.isFinite(v) ? v : 0),
    0
  );

  const handleTap = () => {
    setConfirmReset(false);
    const waveId = Date.now() + Math.random();
    setRipples((prev) => [...prev.slice(-4), { id: waveId }]);
    const willCompleteCycle = (sessionCount + 1) % activeTarget === 0;
    playPopSound();
    if (willCompleteCycle && typeof window !== 'undefined') {
      window.setTimeout(() => playAlertSound(), 100);
    }
    if (sessionCount === 0) {
      setSessionStartMs(Date.now());
    }
    onIncrementTasbih(activePhrase.id);
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        setRipples((prev) => prev.filter((r) => r.id !== waveId));
      }, 760);
    }
  };

  const handleApplyCustomTarget = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Math.round(Number(customTargetInput));
    if (!Number.isFinite(num) || num < 1 || num > 100000) return;
    playNavSound();
    onSetTasbihTarget(activePhrase.id, num);
    setCustomTargetInput('');
  };

  const handleSaveSession = () => {
    if (sessionCount <= 0) return;
    const nowMs = Date.now();
    playPopSound();
    onLogTasbihSession({
      id: `ts-${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
      dateKey: todayDateKey,
      dhikrId: activePhrase.id,
      count: sessionCount,
      target: activeTarget,
      completedCycles: Math.floor(sessionCount / activeTarget),
      startedAt: sessionStartMs,
      endedAt: nowMs,
    });
    setSessionStartMs(nowMs);
  };

  const recentDateKeys = getRecentDateKeys(todayDateKey, 7);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      {/* Main One-Handed Interactive Tasbih Pad */}
      <section
        aria-label="السبحة الإلكترونية التفاعلية"
        className="dayflow-card-warm relative overflow-hidden rounded-3xl p-5 sm:p-6 lg:col-span-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-extrabold text-[#0F2C59]">السبحة الإلكترونية</h1>
            <p className="mt-0.5 text-xs text-slate-600">
              الرصيد التراكمي الكلي:{' '}
              <span
                data-testid="tasbih-global-total"
                className="tabular-nums font-extrabold text-[#10B981]"
              >
                {totalAllTimeGlobal}
              </span>{' '}
              تسبيحة
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="tasbih-undo-btn"
              disabled={sessionCount === 0 && todayCount === 0}
              onClick={() => {
                playNavSound();
                onDecrementTasbih(activePhrase.id);
              }}
              aria-label="تراجع تسبيحة واحدة"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-[#0F2C59] hover:bg-slate-50 disabled:opacity-40"
            >
              <Undo2 className="h-4 w-4" aria-hidden="true" />
              <span>تراجع</span>
            </button>

            {confirmReset ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  data-testid="tasbih-confirm-reset-btn"
                  onClick={() => {
                    playNavSound();
                    onResetTasbihSession(activePhrase.id);
                    setConfirmReset(false);
                  }}
                  className="min-h-[44px] rounded-xl bg-rose-600 px-3 text-xs font-bold text-white"
                >
                  تأكيد التصفير
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-600"
                >
                  إلغاء
                </button>
              </div>
            ) : (
              <button
                type="button"
                data-testid="tasbih-reset-btn"
                disabled={sessionCount === 0}
                onClick={() => setConfirmReset(true)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>تصفير الجلسة</span>
              </button>
            )}
          </div>
        </div>

        {/* Dhikr Selector */}
        <div
          role="tablist"
          aria-label="اختيار صيغة الذكر"
          className="mt-4 flex flex-wrap gap-1.5"
        >
          {TASBIH_PHRASES.map((phrase) => {
            const active = phrase.id === activePhrase.id;
            return (
              <button
                key={phrase.id}
                type="button"
                role="tab"
                data-testid={`tasbih-phrase-${phrase.id}`}
                aria-selected={active}
                onClick={() => {
                  playNavSound();
                  setSelectedPhraseId(phrase.id);
                  setConfirmReset(false);
                }}
                className={`min-h-[40px] rounded-xl border px-3 text-xs font-bold transition-colors ${
                  active
                    ? 'border-[#0F2C59] bg-[#0F2C59] text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-[#0F2C59]/35'
                }`}
              >
                {phrase.text}
              </button>
            );
          })}
        </div>

        {/* Interactive Luminous Orb */}
        <div className="mt-6 flex flex-col items-center py-2">
          <div className="relative flex h-56 w-56 items-center justify-center">
            {ripples.map((wave) => (
              <span
                key={wave.id}
                aria-hidden="true"
                className="animate-tasbih-ripple pointer-events-none absolute inset-6 rounded-full border-2 border-[#10B981]/80 shadow-[0_0_24px_rgba(16,185,129,0.35)]"
              />
            ))}

            <svg
              aria-hidden="true"
              viewBox="0 0 120 120"
              className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
            >
              <circle cx="60" cy="60" r="52" fill="none" stroke="#E2E8F0" strokeWidth="4" />
              <circle
                cx="60"
                cy="60"
                r="52"
                fill="none"
                stroke="url(#tasbihPhase3Gradient)"
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 52}
                strokeDashoffset={2 * Math.PI * 52 * (1 - ringProgress / 100)}
                className="transition-all duration-200 ease-out"
              />
              <defs>
                <linearGradient id="tasbihPhase3Gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#10B981" />
                  <stop offset="100%" stopColor="#FDB813" />
                </linearGradient>
              </defs>
            </svg>

            <button
              type="button"
              data-testid="tasbih-orb-button"
              onClick={handleTap}
              aria-label={`تسبيح ${activePhrase.text} — عداد الجلسة ${sessionCount}`}
              className="relative flex h-40 w-40 cursor-pointer flex-col items-center justify-center rounded-full border-2 border-[#FDB813]/60 bg-[radial-gradient(circle_at_35%_25%,#FFFFFF_0%,#EBF8FF_60%,#E0F2FE_100%)] shadow-[0_12px_32px_rgba(15,44,89,0.12),inset_0_2px_6px_rgba(255,255,255,0.9)] transition-transform duration-100 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59] focus-visible:ring-offset-4"
            >
              <span
                data-testid="tasbih-session-count"
                className="tabular-nums text-4xl font-extrabold text-[#0F2C59]"
              >
                {sessionCount}
              </span>
              <span className="mt-1 tabular-nums text-xs font-bold text-[#10B981]">
                الهدف {activeTarget}
              </span>
            </button>
          </div>

          <p className="font-amiri mt-3 text-center text-2xl font-bold text-[#B45309]">
            {activePhrase.text}
          </p>
          <p className="mt-1 text-center text-xs text-slate-600">
            {activePhrase.reference} · {activePhrase.virtueAr}
          </p>
        </div>

        {/* 3 Counters Row: Session, Today, All-Time */}
        <div className="mt-4 grid grid-cols-3 gap-2.5 text-center text-xs">
          <div className="rounded-2xl border border-amber-200/70 bg-white/90 p-2.5">
            <p className="text-slate-500">الجلسة الحالية</p>
            <p className="mt-0.5 tabular-nums text-base font-extrabold text-[#0F2C59]">
              {sessionCount} ({completedCycles} دورة)
            </p>
          </div>
          <div className="rounded-2xl border border-amber-200/70 bg-white/90 p-2.5">
            <p className="text-slate-500">اليوم ({activePhrase.text.slice(0, 14)})</p>
            <p
              data-testid="tasbih-today-count"
              className="mt-0.5 tabular-nums text-base font-extrabold text-[#059669]"
            >
              {todayCount}
            </p>
          </div>
          <div className="rounded-2xl border border-amber-200/70 bg-white/90 p-2.5">
            <p className="text-slate-500">الإجمالي التراكمي</p>
            <p className="mt-0.5 tabular-nums text-base font-extrabold text-[#B45309]">
              {globalCount}
            </p>
          </div>
        </div>

        {/* Target Presets + Custom Target + Save Session */}
        <div className="mt-4 space-y-3 border-t border-amber-200/60 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-bold text-slate-600">الهدف:</span>
              {[33, 99, 100].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  data-testid={`tasbih-target-${preset}`}
                  onClick={() => {
                    playNavSound();
                    onSetTasbihTarget(activePhrase.id, preset);
                  }}
                  aria-pressed={activeTarget === preset}
                  className={`min-h-[40px] rounded-xl border px-3 tabular-nums text-xs font-bold ${
                    activeTarget === preset
                      ? 'border-[#0F2C59] bg-[#0F2C59] text-white'
                      : 'border-slate-200 bg-white text-[#0F2C59]'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>

            <form onSubmit={handleApplyCustomTarget} className="flex items-center gap-1.5">
              <input
                type="number"
                min={1}
                max={100000}
                data-testid="tasbih-custom-target-input"
                value={customTargetInput}
                onChange={(e) => setCustomTargetInput(e.target.value)}
                placeholder="هدف مخصص"
                className="min-h-[40px] w-24 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-[#0F2C59]"
              />
              <button
                type="submit"
                data-testid="tasbih-custom-target-btn"
                className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-[#0F2C59] hover:bg-sky-50"
              >
                ضبط
              </button>
            </form>
          </div>

          <button
            type="button"
            data-testid="tasbih-save-session-btn"
            disabled={sessionCount <= 0}
            onClick={handleSaveSession}
            className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-[#10B981] px-4 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#059669] disabled:opacity-45"
          >
            <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
            <span>حفظ هذه الجلسة في السجل ({sessionCount} تسبيحة)</span>
          </button>
        </div>
      </section>

      {/* Saved Sessions & Daily Activity History */}
      <div className="space-y-6 lg:col-span-6">
        <section aria-label="سجل جلسات التسبيح المحفوظة" className="dayflow-card rounded-3xl p-5 sm:p-6">
          <h2 className="text-lg font-extrabold text-[#0F2C59]">سجل الجلسات المحفوظة</h2>
          {wc.tasbihSessions.length === 0 ? (
            <p className="mt-3 rounded-2xl border border-slate-100 bg-[#F4F7FA] p-4 text-center text-xs text-slate-600">
              اضغط "حفظ هذه الجلسة في السجل" بعد الانتهاء لتوثيق جلساتك هنا.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-slate-100">
              {wc.tasbihSessions.slice(0, 12).map((session) => {
                const phrase = TASBIH_PHRASES.find((p) => p.id === session.dhikrId);
                return (
                  <div
                    key={session.id}
                    data-testid={`tasbih-session-row-${session.id}`}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div>
                      <p className="text-sm font-bold text-[#0F2C59]">
                        {phrase?.text ?? session.dhikrId}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {formatShortArabicDateKey(session.dateKey, timeZone)} ·{' '}
                        {formatTimeMsInZone(session.endedAt, timeZone)} · الهدف {session.target}
                      </p>
                    </div>
                    <span className="tabular-nums rounded-xl bg-emerald-50 px-3 py-1 text-xs font-extrabold text-[#059669]">
                      {session.count}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section aria-label="النشاط اليومي للتسبيح" className="dayflow-card rounded-3xl p-5 sm:p-6">
          <h2 className="text-base font-extrabold text-[#0F2C59]">نشاط آخر ٧ أيام</h2>
          <div className="mt-3 space-y-2">
            {recentDateKeys.map((dKey) => {
              const log = getDailyLogSafe(storeState, dKey);
              const dayTotal = Object.values(log.optionalWorship.tasbihByDhikr).reduce(
                (sum, n) => sum + (Number.isFinite(n) ? n : 0),
                0
              );
              return (
                <div
                  key={dKey}
                  className="flex items-center justify-between rounded-2xl border border-slate-100 bg-[#F4F7FA] px-3.5 py-2.5 text-xs"
                >
                  <span className="font-bold text-[#0F2C59]">
                    {dKey === todayDateKey ? 'اليوم' : formatShortArabicDateKey(dKey, timeZone)}
                  </span>
                  <span className="tabular-nums font-extrabold text-[#B45309]">
                    {dayTotal} تسبيحة
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
