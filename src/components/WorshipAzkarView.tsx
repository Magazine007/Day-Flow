import { useState } from 'react';
import { CalendarHeart, Check, Moon, RotateCcw, Sun } from 'lucide-react';
import { playAlertSound, playNavSound, playPopSound } from '../utils/soundEngine';
import {
  EVENING_AZKAR,
  FastingReminderInfo,
  MORNING_AZKAR,
  RAWATIB_LIST,
  TASBIH_PHRASES,
} from '../utils/worshipData';

interface WorshipAzkarViewProps {
  tasbihCounts: Record<string, number>;
  totalTasbihCount: number;
  onIncrementTasbih: (phraseId: string) => void;
  onResetTasbih: (phraseId: string) => void;
  completedRawatib: Record<string, boolean>;
  onToggleRawatib: (rawatibId: string) => void;
  fastingInfo: FastingReminderInfo;
  isEveningDefault: boolean;
}

interface RippleWave {
  id: number;
}

export function WorshipAzkarView({
  tasbihCounts,
  totalTasbihCount,
  onIncrementTasbih,
  onResetTasbih,
  completedRawatib,
  onToggleRawatib,
  fastingInfo,
  isEveningDefault,
}: WorshipAzkarViewProps) {
  const [selectedPhraseId, setSelectedPhraseId] = useState(TASBIH_PHRASES[0].id);
  const [ripples, setRipples] = useState<RippleWave[]>([]);
  const [azkarPeriod, setAzkarPeriod] = useState<'morning' | 'evening'>(
    isEveningDefault ? 'evening' : 'morning'
  );
  const [azkarProgress, setAzkarProgress] = useState<Record<string, number>>({});

  const activePhrase =
    TASBIH_PHRASES.find((p) => p.id === selectedPhraseId) ?? TASBIH_PHRASES[0];
  const currentPhraseCount = tasbihCounts[activePhrase.id] ?? 0;
  const cycleCount = currentPhraseCount % activePhrase.target;
  const completedCycles = Math.floor(currentPhraseCount / activePhrase.target);
  const ringProgress =
    currentPhraseCount > 0 && cycleCount === 0
      ? 100
      : Math.round((cycleCount / activePhrase.target) * 100);

  const activeAzkarList = azkarPeriod === 'morning' ? MORNING_AZKAR : EVENING_AZKAR;
  const completedRakaat = RAWATIB_LIST.reduce(
    (sum, item) => sum + (completedRawatib[item.id] ? item.rakaat : 0),
    0
  );

  const handleTasbihTap = () => {
    const waveId = Date.now() + Math.random();
    setRipples((prev) => [...prev.slice(-4), { id: waveId }]);
    const willCompleteCycle = (currentPhraseCount + 1) % activePhrase.target === 0;
    playPopSound();
    if (willCompleteCycle) {
      window.setTimeout(() => playAlertSound(), 110);
    }
    onIncrementTasbih(activePhrase.id);
    window.setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== waveId));
    }, 780);
  };

  const handleZikrTap = (id: string, target: number) => {
    const current = azkarProgress[id] ?? 0;
    const next = current >= target ? 0 : current + 1;
    if (next === 0) {
      playNavSound();
    } else {
      playPopSound();
    }
    setAzkarProgress((prev) => ({
      ...prev,
      [id]: next,
    }));
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      {/* Right Column in RTL: Interactive Electronic Tasbih */}
      <div className="space-y-6 lg:col-span-5">
        <section
          aria-label="السبحة الإلكترونية"
          className="dayflow-card-warm relative overflow-hidden rounded-3xl p-5 sm:p-6"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold text-[#0F2C59]">السبحة الإلكترونية</h1>
              <p className="mt-0.5 text-xs font-medium text-slate-600">
                المجموع الكلي ·{' '}
                <span className="tabular-nums font-bold text-[#10B981]">
                  {totalTasbihCount}
                </span>{' '}
                تسبيحة
              </p>
            </div>

            <button
              type="button"
              onClick={() => onResetTasbih(activePhrase.id)}
              aria-label={`تصفير عداد ${activePhrase.text}`}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:border-[#0F2C59]/35 hover:text-[#0F2C59] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>تصفير</span>
            </button>
          </div>

          {/* Phrase selector */}
          <div
            role="tablist"
            aria-label="اختيار الذكر للتسبيح"
            className="mt-4 flex flex-wrap gap-1.5"
          >
            {TASBIH_PHRASES.map((phrase) => {
              const active = phrase.id === activePhrase.id;
              return (
                <button
                  key={phrase.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    playNavSound();
                    setSelectedPhraseId(phrase.id);
                  }}
                  className={`min-h-[38px] rounded-xl border px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59] ${
                    active
                      ? 'border-[#0F2C59] bg-[#0F2C59] text-white'
                      : 'border-slate-200 bg-[#F4F7FA] text-slate-700 hover:border-[#0F2C59]/30 hover:text-[#0F2C59]'
                  }`}
                >
                  {phrase.text}
                </button>
              );
            })}
          </div>

          {/* Interactive Tasbih Orb with Luminous Ripple Effect */}
          <div className="mt-6 flex flex-col items-center py-2">
            <div className="relative flex h-52 w-52 items-center justify-center">
              {/* Ripple waves emitted on click */}
              {ripples.map((wave) => (
                <span
                  key={wave.id}
                  aria-hidden="true"
                  className="animate-tasbih-ripple pointer-events-none absolute inset-6 rounded-full border-2 border-[#10B981]/80 shadow-[0_0_24px_rgba(16,185,129,0.35)]"
                />
              ))}

              {/* Subtle SVG progress ring */}
              <svg
                aria-hidden="true"
                viewBox="0 0 120 120"
                className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
              >
                <circle
                  cx="60"
                  cy="60"
                  r="52"
                  fill="none"
                  stroke="#E2E8F0"
                  strokeWidth="4"
                />
                <circle
                  cx="60"
                  cy="60"
                  r="52"
                  fill="none"
                  stroke="url(#tasbihLightGradient)"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 52}
                  strokeDashoffset={2 * Math.PI * 52 * (1 - ringProgress / 100)}
                  className="transition-all duration-200 ease-out"
                />
                <defs>
                  <linearGradient id="tasbihLightGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#10B981" />
                    <stop offset="100%" stopColor="#FDB813" />
                  </linearGradient>
                </defs>
              </svg>

              <button
                type="button"
                data-testid="tasbih-tap-button"
                onClick={handleTasbihTap}
                aria-label={`تسبيح ${activePhrase.text} — العدد الحالي ${currentPhraseCount}`}
                className="relative flex h-36 w-36 cursor-pointer flex-col items-center justify-center rounded-full border-2 border-[#FDB813]/55 bg-[radial-gradient(circle_at_35%_25%,#FFFFFF_0%,#EBF8FF_60%,#E0F2FE_100%)] shadow-[0_12px_32px_rgba(15,44,89,0.12),inset_0_2px_6px_rgba(255,255,255,0.9)] transition-transform duration-100 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59] focus-visible:ring-offset-4"
              >
                <span
                  data-testid="tasbih-count"
                  className="tabular-nums text-4xl font-extrabold text-[#0F2C59]"
                >
                  {currentPhraseCount}
                </span>
                <span className="mt-1 tabular-nums text-xs font-bold text-[#10B981]">
                  الهدف {activePhrase.target}
                </span>
              </button>
            </div>

            <p className="font-amiri mt-3 text-center text-2xl font-bold text-[#B45309]">
              {activePhrase.text}
            </p>
            <p className="mt-1 tabular-nums text-xs font-medium text-slate-600">
              اضغط للتسبيح · الدورات المكتملة: {completedCycles}
            </p>
          </div>
        </section>

        {/* Fasting Reminder Card (Monday / Thursday / White Days) */}
        <section
          aria-label="تذكير أيام الصيام"
          className="dayflow-card-warm rounded-3xl p-5 sm:p-6"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <CalendarHeart className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
                <h2 className="text-lg font-bold text-[#0F2C59]">تذكير أيام الصيام</h2>
              </div>
              <p className="mt-1 text-xs font-medium text-slate-600">
                {fastingInfo.hijriDateFormatted}
              </p>
            </div>
            {(fastingInfo.isMondayOrThursday || fastingInfo.isWhiteDay) && (
              <span className="text-xs font-bold text-[#10B981]">يوم صيام مستحب</span>
            )}
          </div>

          <p className="mt-3 text-sm font-bold text-[#0F2C59]">{fastingInfo.todayStatusLabel}</p>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
            {fastingInfo.upcomingTip}
          </p>

          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 text-xs">
            <div>
              <p className="font-bold text-[#0F2C59]">صيام الاثنين والخميس</p>
              <p className="mt-0.5 text-slate-600">تُعرض فيهما الأعمال على الله</p>
            </div>
            <div>
              <p className="font-bold text-[#B45309]">الأيام البيض</p>
              <p className="mt-0.5 text-slate-600">١٣ و١٤ و١٥ من كل شهر هجري</p>
            </div>
          </div>
        </section>
      </div>

      {/* Left Column in RTL: Morning/Evening Azkar + Rawatib Sunnah */}
      <div className="space-y-6 lg:col-span-7">
        {/* Morning & Evening Azkar */}
        <section
          aria-label="أذكار الصباح والمساء"
          className="dayflow-card rounded-3xl p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#0F2C59] sm:text-xl">أذكار الصباح والمساء</h2>
              <p className="mt-0.5 text-xs text-slate-600">
                اضغط على الذكر لإحصاء عدد المرات مع صوت الفقاعة المائية
              </p>
            </div>

            <div
              role="group"
              aria-label="اختيار أذكار الصباح أو المساء"
              className="inline-flex rounded-xl border border-slate-200 bg-[#F4F7FA] p-1"
            >
              <button
                type="button"
                onClick={() => {
                  playNavSound();
                  setAzkarPeriod('morning');
                }}
                aria-pressed={azkarPeriod === 'morning'}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59] ${
                  azkarPeriod === 'morning'
                    ? 'bg-[#FDB813] text-[#0F2C59] shadow-xs'
                    : 'text-slate-600 hover:text-[#0F2C59]'
                }`}
              >
                <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                <span>الصباح</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  playNavSound();
                  setAzkarPeriod('evening');
                }}
                aria-pressed={azkarPeriod === 'evening'}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59] ${
                  azkarPeriod === 'evening'
                    ? 'bg-[#0F2C59] text-white shadow-xs'
                    : 'text-slate-600 hover:text-[#0F2C59]'
                }`}
              >
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>المساء</span>
              </button>
            </div>
          </div>

          <div className="mt-4 divide-y divide-slate-100">
            {activeAzkarList.map((zikr) => {
              const count = azkarProgress[zikr.id] ?? 0;
              const done = count >= zikr.targetCount;

              return (
                <div
                  key={zikr.id}
                  className={`flex items-start justify-between gap-3 py-4 transition-opacity first:pt-2 last:pb-1 ${
                    done ? 'opacity-65' : 'opacity-100'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleZikrTap(zikr.id, zikr.targetCount)}
                    aria-pressed={done}
                    className="flex-1 rounded-xl text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59]"
                  >
                    <p className="font-amiri text-lg leading-loose text-[#0F2C59] sm:text-xl">
                      {zikr.text}
                    </p>
                    <p className="mt-1 text-xs font-medium text-slate-500">{zikr.reference}</p>
                  </button>

                  <div className="mt-1 flex shrink-0 items-center">
                    <button
                      type="button"
                      dir="ltr"
                      onClick={() => handleZikrTap(zikr.id, zikr.targetCount)}
                      aria-label={`عداد ${zikr.reference}: ${count} من ${zikr.targetCount}`}
                      className={`flex min-h-[44px] min-w-[56px] items-center justify-center rounded-xl border px-2.5 tabular-nums text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59] ${
                        done
                          ? 'border-[#10B981] bg-[#10B981] text-white'
                          : 'border-sky-200 bg-sky-50 text-[#0F2C59] hover:border-[#0F2C59]/35'
                      }`}
                    >
                      {done ? 'تمّ' : `${count} / ${zikr.targetCount}`}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Rawatib Sunnah Prayers Checklist */}
        <section
          aria-label="السنن الرواتب"
          className="dayflow-card rounded-3xl p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#0F2C59] sm:text-xl">السنن الرواتب</h2>
              <p className="mt-0.5 text-xs font-medium text-slate-600">
                اثنتا عشرة ركعة في اليوم والليلة · منجز{' '}
                <span className="tabular-nums font-bold text-[#10B981]">
                  {completedRakaat} من 12
                </span>{' '}
                ركعة
              </p>
            </div>
          </div>

          <div className="mt-4 divide-y divide-slate-100">
            {RAWATIB_LIST.map((item) => {
              const checked = Boolean(completedRawatib[item.id]);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onToggleRawatib(item.id)}
                  aria-pressed={checked}
                  className="group flex min-h-[52px] w-full items-center justify-between gap-3 rounded-xl px-2 py-2.5 text-right transition-colors hover:bg-sky-50/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59]"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-all duration-200 ${
                        checked
                          ? 'border-[#10B981] bg-[#10B981] text-white'
                          : 'border-slate-300 bg-white text-transparent group-hover:border-[#0F2C59]/50'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
                    </span>
                    <div>
                      <p
                        className={`text-sm font-semibold ${
                          checked ? 'text-slate-400 line-through' : 'text-[#0F2C59]'
                        }`}
                      >
                        {item.title}
                      </p>
                      <p className="text-xs text-slate-500">{item.timing}</p>
                    </div>
                  </div>

                  <span className="tabular-nums text-xs font-bold text-[#B45309]">
                    {item.rakaat} ركعات
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
