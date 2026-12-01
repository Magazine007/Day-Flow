import { useMemo, useState } from 'react';
import {
  BookOpen,
  BookOpenCheck,
  HeartHandshake,
  Lightbulb,
  Pause,
  RefreshCw,
  ShieldAlert,
  Shuffle,
  Volume2,
} from 'lucide-react';
import {
  DAILY_DUAS,
  DAILY_GENERAL_FACTS,
  DAILY_RELIGIOUS_FACTS,
  getDailyIndexForDateKey,
} from '../utils/dailyContentDb';
import { StoreMutation } from '../utils/dayFlowStore';
import {
  DayFlowStoreV2,
  ExecutionEvent,
  GoalPlan,
  OriginalPlanSnapshot,
  RecoveryPlan,
  UnifiedTask,
} from '../utils/dayFlowStoreTypes';
import { AppLanguage } from '../utils/i18n';
import {
  getRandomVerseOffset,
  getReciterById,
  QURAN_RECITERS,
  QURAN_VERSES,
  QuranVerse,
} from '../utils/quranVersesDb';
import { playNavSound } from '../utils/soundEngine';
import { getNextZadIndex } from '../utils/worshipData';
import { ReportWorshipSection } from '../utils/zadDailyReport';
import { ExecutionRecoveryPanel } from './ExecutionRecoveryPanel';
import { ZadDailyReportSection } from './ZadDailyReportSection';

export type ZadSubTab = 'zad' | 'recovery';

interface ZadAlYawmViewProps {
  dateKey: string;
  selectedReciterId: string;
  onChangeReciter: (reciterId: string) => void;
  playingAyahId: string | null;
  onTogglePlayVerse: (verse: QuranVerse) => void;
  lang?: AppLanguage;
  activeSubTab?: ZadSubTab;
  onChangeSubTab?: (subTab: ZadSubTab) => void;
  tasksById?: Record<string, UnifiedTask>;
  goals?: Record<string, GoalPlan>;
  originalPlanSnapshots?: Record<string, OriginalPlanSnapshot>;
  recoveryPlans?: Record<string, RecoveryPlan>;
  executionHistory?: readonly ExecutionEvent[];
  onProposeRecoveryPlan?: (plan: RecoveryPlan) => void;
  onApproveRecoveryPlan?: (recoveryPlanId: string) => void;
  onApplyRecoveryPlan?: (recoveryPlanId: string) => void;
  onRejectRecoveryPlan?: (recoveryPlanId: string) => void;
  onRescheduleTaskToday?: (taskId: string) => void;
  storeState?: DayFlowStoreV2;
  onDispatchMutation?: (mutation: StoreMutation) => void;
  onOpenTasks?: () => void;
  onOpenWorshipSection?: (section: ReportWorshipSection) => void;
}

export function ZadAlYawmView({
  dateKey,
  selectedReciterId,
  onChangeReciter,
  playingAyahId,
  onTogglePlayVerse,
  lang = 'ar',
  activeSubTab,
  onChangeSubTab,
  tasksById = {},
  goals = {},
  originalPlanSnapshots = {},
  recoveryPlans = {},
  executionHistory = [],
  onProposeRecoveryPlan,
  onApproveRecoveryPlan,
  onApplyRecoveryPlan,
  onRejectRecoveryPlan,
  onRescheduleTaskToday,
  storeState,
  onDispatchMutation,
  onOpenTasks,
  onOpenWorshipSection,
}: ZadAlYawmViewProps) {
  const dailyStart = getDailyIndexForDateKey(dateKey, DAILY_DUAS.length);
  const dailyVerseStart = getDailyIndexForDateKey(dateKey, QURAN_VERSES.length);
  const [internalSubTab, setInternalSubTab] = useState<ZadSubTab>('zad');
  const currentSubTab = activeSubTab ?? internalSubTab;
  const setSubTab = (next: ZadSubTab) => {
    playNavSound();
    setInternalSubTab(next);
    onChangeSubTab?.(next);
  };
  const isEn = lang === 'en';

  const delayedCount = useMemo(
    () =>
      Object.values(tasksById).filter(
        (t) =>
          !t.deleted &&
          !t.completed &&
          ((t.dueDate && t.dueDate < dateKey) || (t.postponeCount ?? 0) >= 2)
      ).length,
    [tasksById, dateKey]
  );

  const [offset, setOffset] = useState(0);
  const [verseOffset, setVerseOffset] = useState(0);
  const [flipKey, setFlipKey] = useState(0);

  const activeIndex = (dailyStart + offset) % DAILY_DUAS.length;
  const activeVerseIndex = (dailyVerseStart + verseOffset) % QURAN_VERSES.length;
  const currentVerse = QURAN_VERSES[activeVerseIndex] ?? QURAN_VERSES[0];
  const activeReciter = getReciterById(selectedReciterId);
  const currentDua = DAILY_DUAS[activeIndex] ?? DAILY_DUAS[0];
  const currentReligious = DAILY_RELIGIOUS_FACTS[activeIndex] ?? DAILY_RELIGIOUS_FACTS[0];
  const currentGeneral = DAILY_GENERAL_FACTS[activeIndex] ?? DAILY_GENERAL_FACTS[0];

  const isPlayingVerse = playingAyahId === currentVerse.id;

  const handleNextCard = () => {
    playNavSound();
    setOffset((prev) => getNextZadIndex(prev, DAILY_DUAS.length));
    setVerseOffset((prev) => getNextZadIndex(prev, QURAN_VERSES.length));
    setFlipKey((k) => k + 1);
  };

  const handleRandomVerse = () => {
    playNavSound();
    setVerseOffset((prev) => getRandomVerseOffset(prev, QURAN_VERSES.length));
  };

  return (
    <section aria-label={isEn ? 'Zad Al-Yawm & Execution Recovery' : 'زاد اليوم ومركز الاسترداد'} className="mx-auto max-w-5xl space-y-6">
      {/* Top Sub-View Switcher: Zad Al-Yawm vs Execution Recovery Center */}
      <div className="dayflow-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-2">
        <div className="grid w-full grid-cols-2 gap-1.5 sm:w-auto sm:min-w-[380px]">
          <button
            type="button"
            data-testid="zad-subtab-zad"
            onClick={() => setSubTab('zad')}
            className={`min-h-[42px] rounded-xl px-4 text-xs font-bold transition-colors ${
              currentSubTab === 'zad'
                ? 'bg-[#0F2C59] text-white'
                : 'bg-transparent text-slate-600 hover:bg-sky-50 hover:text-[#0F2C59]'
            }`}
          >
            {isEn ? 'Daily Zad & Reflections' : 'زاد اليوم والآية والدعاء'}
          </button>
          <button
            type="button"
            data-testid="zad-subtab-recovery"
            onClick={() => setSubTab('recovery')}
            className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-bold transition-colors ${
              currentSubTab === 'recovery'
                ? 'bg-[#0F2C59] text-white'
                : 'bg-transparent text-slate-600 hover:bg-sky-50 hover:text-[#0F2C59]'
            }`}
          >
            <ShieldAlert
              className={`h-3.5 w-3.5 ${
                currentSubTab === 'recovery' ? 'text-[#FDB813]' : 'text-[#B45309]'
              }`}
              aria-hidden="true"
            />
            <span>
              {isEn
                ? `Recovery Center (${delayedCount})`
                : `مركز الاسترداد (${delayedCount})`}
            </span>
          </button>
        </div>

        {currentSubTab === 'zad' && delayedCount > 0 && (
          <button
            type="button"
            onClick={() => setSubTab('recovery')}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 text-xs font-bold text-[#B45309] hover:bg-amber-100"
          >
            <span>
              {isEn
                ? `${delayedCount} delayed tasks — Review Recovery`
                : `يوجد ${delayedCount} مهام متأخرة — مراجعة الاسترداد`}
            </span>
          </button>
        )}
      </div>

      {currentSubTab === 'recovery' &&
      onProposeRecoveryPlan &&
      onApproveRecoveryPlan &&
      onApplyRecoveryPlan &&
      onRejectRecoveryPlan &&
      onRescheduleTaskToday ? (
        <ExecutionRecoveryPanel
          todayDateKey={dateKey}
          lang={lang}
          tasksById={tasksById}
          goals={goals}
          originalPlanSnapshots={originalPlanSnapshots}
          recoveryPlans={recoveryPlans}
          executionHistory={executionHistory}
          onProposeRecoveryPlan={onProposeRecoveryPlan}
          onApproveRecoveryPlan={onApproveRecoveryPlan}
          onApplyRecoveryPlan={onApplyRecoveryPlan}
          onRejectRecoveryPlan={onRejectRecoveryPlan}
          onRescheduleTaskToday={onRescheduleTaskToday}
        />
      ) : (
        <>
          {storeState && (
            <ZadDailyReportSection
              storeState={storeState}
              todayDateKey={dateKey}
              onDispatchMutation={onDispatchMutation ?? (() => {})}
              onOpenTasks={onOpenTasks}
              onOpenWorshipSection={onOpenWorshipSection}
            />
          )}

          {/* Top Intro & Action Bar */}
          <div className="dayflow-card flex flex-wrap items-center justify-between gap-4 rounded-3xl p-5 sm:p-6">
            <div>
              <h1 className="text-xl font-bold text-[#0F2C59] sm:text-2xl">
                {isEn ? 'Zad Al-Yawm (Daily Spiritual Provision)' : 'زاد اليوم'}
              </h1>
              <p className="mt-1 text-xs font-medium text-slate-600 sm:text-sm">
                آيات مختارة بتلاوة {activeReciter.nameAr} و٣٠ دعاءً ومعلومة تتجدد يومياً ·{' '}
                <span className="tabular-nums font-bold text-[#10B981]">
                  {activeIndex + 1} من {DAILY_DUAS.length}
                </span>
              </p>
            </div>

        <button
          type="button"
          data-testid="zad-flip-button"
          onClick={handleNextCard}
          className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#0F2C59] px-5 text-sm font-bold text-white transition-transform duration-150 hover:bg-[#173D7A] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59] focus-visible:ring-offset-2"
        >
          <RefreshCw className="h-4 w-4 text-[#FDB813]" aria-hidden="true" />
          <span>{isEn ? 'Refresh Daily Zad' : 'تحديث الزاد اليومي'}</span>
        </button>
      </div>

      {/* Animated Flip Grid */}
      <div
        key={flipKey}
        data-testid="zad-card-container"
        className="animate-zad-flip grid grid-cols-1 gap-6 md:grid-cols-2"
      >
        {/* Daily Quran Ayah Player Card (Full width on top) */}
        <article className="dayflow-card-warm relative overflow-hidden rounded-3xl p-6 md:col-span-2">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_90%_10%,rgba(253,184,19,0.12)_0%,transparent_48%),radial-gradient(circle_at_10%_90%,rgba(186,230,253,0.28)_0%,transparent_50%)]"
          />

          <div className="relative z-10">
            {/* Reciter Selector above Ayah */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-amber-100 pb-3">
              <label htmlFor="zad-reciter-select" className="text-xs font-bold text-slate-600">
                اختر القارئ المفضل:
              </label>
              <select
                id="zad-reciter-select"
                data-testid="zad-reciter-select"
                aria-label="اختيار القارئ"
                value={activeReciter.id}
                onChange={(e) => onChangeReciter(e.target.value)}
                className="min-h-[40px] max-w-full rounded-xl border border-amber-200 bg-white px-3 text-xs font-bold text-[#0F2C59] focus:border-[#0F2C59] focus:outline-none focus:ring-2 focus:ring-[#0F2C59]/20"
              >
                {QURAN_RECITERS.map((reciter) => (
                  <option key={reciter.id} value={reciter.id}>
                    {reciter.nameAr} ({reciter.styleAr})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <BookOpenCheck className="h-5 w-5 text-[#10B981]" aria-hidden="true" />
                <div>
                  <h2 className="text-base font-bold text-[#0F2C59] sm:text-lg">
                    الآية اليومية · {currentVerse.surahNameAr} ({currentVerse.ayahNumber})
                  </h2>
                  <p className="text-xs font-medium text-slate-500">
                    تلاوة الشيخ {activeReciter.nameAr} · {currentVerse.themeAr}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="zad-listen-ayah"
                  onClick={() => onTogglePlayVerse(currentVerse)}
                  aria-pressed={isPlayingVerse}
                  aria-label={
                    isPlayingVerse
                      ? `إيقاف تلاوة ${currentVerse.surahNameAr}`
                      : `استماع للآية من ${currentVerse.surahNameAr}`
                  }
                  className={`inline-flex min-h-[42px] shrink-0 whitespace-nowrap items-center gap-2 rounded-xl border px-3.5 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59] ${
                    isPlayingVerse
                      ? 'border-[#10B981] bg-[#10B981]/15 text-[#0F2C59]'
                      : 'border-[#FDB813]/60 bg-white text-[#0F2C59] hover:border-[#FDB813] hover:bg-amber-50/60'
                  }`}
                >
                  {isPlayingVerse ? (
                    <>
                      <Pause className="h-3.5 w-3.5 fill-current text-[#10B981]" aria-hidden="true" />
                      <span>إيقاف التلاوة</span>
                      <span
                        aria-hidden="true"
                        className="inline-flex h-3.5 items-end gap-0.5"
                      >
                        <span
                          className="animate-ayah-wave h-3 w-0.5 rounded-full bg-[#10B981]"
                          style={{ animationDelay: '0ms' }}
                        />
                        <span
                          className="animate-ayah-wave h-3.5 w-0.5 rounded-full bg-[#10B981]"
                          style={{ animationDelay: '180ms' }}
                        />
                        <span
                          className="animate-ayah-wave h-2.5 w-0.5 rounded-full bg-[#10B981]"
                          style={{ animationDelay: '340ms' }}
                        />
                        <span
                          className="animate-ayah-wave h-3 w-0.5 rounded-full bg-[#10B981]"
                          style={{ animationDelay: '520ms' }}
                        />
                      </span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
                      <span>استماع للآية</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  data-testid="zad-random-ayah"
                  onClick={handleRandomVerse}
                  className="inline-flex min-h-[42px] shrink-0 whitespace-nowrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-[#0F2C59] transition-colors hover:bg-sky-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59]"
                >
                  <Shuffle className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                  <span>آية عشوائية</span>
                </button>
              </div>
            </div>

            <p
              data-testid="zad-ayah-text"
              className="font-amiri mt-4 text-2xl leading-loose text-[#0F2C59] sm:text-[26px]"
            >
              ﴿{currentVerse.text}﴾
            </p>
          </div>
        </article>

        {/* Dua Card (Full width, clean text without SpeechSynthesis) */}
        <article className="dayflow-card rounded-3xl p-6 md:col-span-2">
          <div className="flex items-center gap-2.5 text-[#B45309]">
            <HeartHandshake className="h-5 w-5 text-[#FDB813]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#0F2C59] sm:text-lg">دعاء اليوم</h2>
          </div>

          <p
            data-testid="zad-dua-text"
            className="font-amiri mt-4 text-2xl leading-loose text-[#0F2C59] sm:text-[26px]"
          >
            {currentDua.text}
          </p>
          <p className="mt-3 text-xs font-bold text-[#B45309]">{currentDua.source}</p>
        </article>

        {/* Religious Insight Card */}
        <article className="dayflow-card rounded-3xl p-6">
          <div className="flex items-center gap-2.5 text-[#10B981]">
            <BookOpen className="h-5 w-5" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#0F2C59] sm:text-lg">معلومة دينية</h2>
          </div>

          <h3 className="mt-4 text-base font-bold text-[#0F2C59]">{currentReligious.title}</h3>
          <p
            data-testid="zad-religious-fact"
            className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base"
          >
            {currentReligious.body}
          </p>
        </article>

        {/* General Knowledge Card */}
        <article className="dayflow-card rounded-3xl p-6">
          <div className="flex items-center gap-2.5 text-[#FDB813]">
            <Lightbulb className="h-5 w-5 text-[#B45309]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#0F2C59] sm:text-lg">معلومة عامة</h2>
          </div>

          <h3 className="mt-4 text-base font-bold text-[#0F2C59]">{currentGeneral.title}</h3>
          <p
            data-testid="zad-general-fact"
            className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base"
          >
            {currentGeneral.body}
          </p>
        </article>
      </div>
        </>
      )}
    </section>
  );
}
