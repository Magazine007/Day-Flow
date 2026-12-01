import { StoreMutation } from '../utils/dayFlowStore';
import { DayFlowStoreV2 } from '../utils/dayFlowStoreTypes';
import { getSurahByNumber } from '../utils/egyptianRecitersDb';
import {
  NextPrayerInfo,
  PrayerTimeEntry,
  WallClockNow,
  resolveLocationMeta,
} from '../utils/prayerTimes';
import { playNavSound, playPopSound } from '../utils/soundEngine';
import { AsmaVoiceTrack, NaqshbandiTrack } from '../utils/spiritualAudioDb';
import {
  getWorshipCenterState,
  resolveReferenceNightKey,
} from '../utils/worshipCenterLogic';
import { FastingReminderInfo } from '../utils/worshipData';
import { QuranStreamStatus } from './GlobalQuranPlayer';
import {
  ActiveSpiritualMedia,
  SpiritualAudioView,
  TrackTimingState,
} from './SpiritualAudioView';
import { AzkarDuaSection } from './worship/AzkarDuaSection';
import { FastingSection } from './worship/FastingSection';
import { ObligatoryPrayersSection } from './worship/ObligatoryPrayersSection';
import { QiyamSection } from './worship/QiyamSection';
import { QuranPlansSection } from './worship/QuranPlansSection';
import { RawatibNawafilSection } from './worship/RawatibNawafilSection';
import { TasbihSection } from './worship/TasbihSection';
import { WorshipDashboardSection } from './worship/WorshipDashboardSection';
import { WORSHIP_SECTION_META, WorshipSectionId } from './worship/worshipUiHelpers';

export type { WorshipSectionId } from './worship/worshipUiHelpers';

interface WorshipCenterViewProps {
  storeState: DayFlowStoreV2;
  locationClock: WallClockNow;
  todayPrayers: PrayerTimeEntry[];
  nextPrayer: NextPrayerInfo;
  fastingInfo: FastingReminderInfo;
  activeSection: WorshipSectionId;
  onChangeSection: (section: WorshipSectionId) => void;
  onDispatchMutation: (mutation: StoreMutation) => void;
  onPrayerChangedHook?: (dateKey: string, prayerId: 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha', completed: boolean) => void;
  // Shared Global Quran Player bridge
  globalQuranStatus: QuranStreamStatus;
  globalQuranSurahNumber: number;
  onOpenGlobalQuran: () => void;
  onPlaySurahInGlobalPlayer: (surahNumber: number) => void;
  // Spiritual Audio bridge
  playingMedia: ActiveSpiritualMedia | null;
  trackTiming: TrackTimingState;
  spiritualAudioError: string | null;
  onClearSpiritualAudioError: () => void;
  onSeekTrack: (seconds: number) => void;
  onToggleIbtihal: (track: NaqshbandiTrack) => void;
  onToggleAsmaVoice: (voice: AsmaVoiceTrack) => void;
}

export function WorshipCenterView({
  storeState,
  locationClock,
  todayPrayers,
  nextPrayer,
  fastingInfo,
  activeSection,
  onChangeSection,
  onDispatchMutation,
  onPrayerChangedHook,
  globalQuranStatus,
  globalQuranSurahNumber,
  onOpenGlobalQuran,
  onPlaySurahInGlobalPlayer,
  playingMedia,
  trackTiming,
  spiritualAudioError,
  onClearSpiritualAudioError,
  onSeekTrack,
  onToggleIbtihal,
  onToggleAsmaVoice,
}: WorshipCenterViewProps) {
  const location = storeState.preferences.location;
  const calcMethod = storeState.preferences.calcMethod;
  const asrMethod = storeState.preferences.asrMethod;
  const locationMeta = resolveLocationMeta(location);
  const wc = getWorshipCenterState(storeState);

  const activeQiyamNightKey = resolveReferenceNightKey({
    timestampMs: Date.now(),
    location,
    calcMethod,
    asrMethod,
  }).referenceNightKey;

  const globalQuranSurahName = getSurahByNumber(globalQuranSurahNumber).nameAr;

  const handleSelectSection = (nextSection: WorshipSectionId) => {
    playNavSound();
    onChangeSection(nextSection);
  };

  return (
    <div data-testid="worship-center-root" className="space-y-5">
      {/* Scrollable 9-Section Navigation Inside Worship & Spirituality Center */}
      <nav
        aria-label="أقسام مركز العبادات والروحانيات"
        className="no-scrollbar flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-slate-200/90 bg-white/95 p-1.5 shadow-xs"
      >
        {WORSHIP_SECTION_META.map((sec) => {
          const active = activeSection === sec.id;
          return (
            <button
              key={sec.id}
              type="button"
              data-testid={`worship-section-tab-${sec.id}`}
              aria-current={active ? 'page' : undefined}
              onClick={() => handleSelectSection(sec.id)}
              className={`min-h-[42px] shrink-0 whitespace-nowrap rounded-xl px-3.5 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59] ${
                active
                  ? 'bg-[#0F2C59] text-white shadow-xs'
                  : 'text-slate-600 hover:bg-sky-50 hover:text-[#0F2C59]'
              }`}
            >
              {sec.shortLabelAr}
            </button>
          );
        })}
      </nav>

      {/* Section 1: Overview — Worship Dashboard */}
      {activeSection === 'dashboard' && (
        <WorshipDashboardSection
          storeState={storeState}
          todayDateKey={locationClock.dateKey}
          activeQiyamNightKey={activeQiyamNightKey}
          timeZone={locationMeta.timeZone}
          localHours={locationClock.hours}
          nextPrayer={nextPrayer}
          fastingInfo={fastingInfo}
          globalQuranStatus={globalQuranStatus}
          globalQuranSurahName={globalQuranSurahName}
          onNavigateSection={handleSelectSection}
          onOpenGlobalQuran={onOpenGlobalQuran}
        />
      )}

      {/* Section 2: Obligatory Prayers */}
      {activeSection === 'prayers' && (
        <ObligatoryPrayersSection
          storeState={storeState}
          todayDateKey={locationClock.dateKey}
          timeZone={locationMeta.timeZone}
          todayPrayers={todayPrayers}
          onSetPrayerCompleted={(dateKey, prayerId, completed) => {
            if (completed) playPopSound();
            else playNavSound();
            onDispatchMutation({
              type: 'SET_PRAYER_COMPLETED',
              dateKey,
              prayerId,
              completed,
              nowMs: Date.now(),
            });
            if (dateKey === locationClock.dateKey) {
              onPrayerChangedHook?.(dateKey, prayerId, completed);
            }
          }}
        />
      )}

      {/* Section 3: Rawatib & Configurable Nawafil */}
      {activeSection === 'nawafil' && (
        <RawatibNawafilSection
          storeState={storeState}
          todayDateKey={locationClock.dateKey}
          timeZone={locationMeta.timeZone}
          onToggleRawatib={(dateKey, rawatibId, completed) => {
            if (completed) playPopSound();
            else playNavSound();
            onDispatchMutation({
              type: 'SET_RAWATIB',
              dateKey,
              rawatibId,
              completed,
              nowMs: Date.now(),
            });
          }}
          onSetNafilDayRecord={({ dateKey, nafilId, completed, count, note }) => {
            onDispatchMutation({
              type: 'SET_NAFIL_DAY_RECORD',
              dateKey,
              nafilId,
              completed,
              count,
              note,
              nowMs: Date.now(),
            });
          }}
          onUpsertCustomNafil={(nafil) => {
            playPopSound();
            onDispatchMutation({
              type: 'UPSERT_CUSTOM_NAFIL',
              nafil,
              nowMs: Date.now(),
            });
          }}
          onSetCustomNafilArchived={(nafilId, archived) => {
            playNavSound();
            onDispatchMutation({
              type: 'SET_CUSTOM_NAFIL_ARCHIVED',
              nafilId,
              archived,
              nowMs: Date.now(),
            });
          }}
        />
      )}

      {/* Section 4: Fasting Center */}
      {activeSection === 'fasting' && (
        <FastingSection
          storeState={storeState}
          todayDateKey={locationClock.dateKey}
          timeZone={locationMeta.timeZone}
          fastingInfo={fastingInfo}
          onSaveFastingRecord={(dateKey, record) => {
            playPopSound();
            onDispatchMutation({
              type: 'SET_FASTING_RECORD',
              dateKey,
              record,
              nowMs: Date.now(),
            });
          }}
          onDeleteFastingRecord={(dateKey) => {
            playNavSound();
            onDispatchMutation({
              type: 'DELETE_FASTING_RECORD',
              dateKey,
              nowMs: Date.now(),
            });
          }}
        />
      )}

      {/* Section 5: Azkar & Dua Center */}
      {activeSection === 'azkar' && (
        <AzkarDuaSection
          storeState={storeState}
          todayDateKey={locationClock.dateKey}
          timeZone={locationMeta.timeZone}
          isEveningDefault={locationClock.hours >= 15}
          onAdjustAzkarCount={(dateKey, zikrId, delta) => {
            onDispatchMutation({
              type: 'SET_AZKAR_COUNT',
              dateKey,
              zikrId,
              delta,
              nowMs: Date.now(),
            });
          }}
          onResetAzkarCount={(dateKey, zikrId) => {
            onDispatchMutation({
              type: 'SET_AZKAR_COUNT',
              dateKey,
              zikrId,
              count: 0,
              nowMs: Date.now(),
            });
          }}
          onToggleAzkarFavorite={(zikrId) => {
            onDispatchMutation({
              type: 'TOGGLE_AZKAR_FAVORITE',
              dateKey: locationClock.dateKey,
              zikrId,
              nowMs: Date.now(),
            });
          }}
        />
      )}

      {/* Section 6: Electronic Tasbih */}
      {activeSection === 'tasbih' && (
        <TasbihSection
          storeState={storeState}
          todayDateKey={locationClock.dateKey}
          timeZone={locationMeta.timeZone}
          onIncrementTasbih={(dhikrId) => {
            onDispatchMutation({
              type: 'INCREMENT_TASBIH',
              dateKey: locationClock.dateKey,
              dhikrId,
              delta: 1,
              nowMs: Date.now(),
            });
          }}
          onDecrementTasbih={(dhikrId) => {
            onDispatchMutation({
              type: 'DECREMENT_TASBIH',
              dateKey: locationClock.dateKey,
              dhikrId,
              delta: 1,
              nowMs: Date.now(),
            });
          }}
          onResetTasbihSession={(dhikrId) => {
            onDispatchMutation({
              type: 'RESET_TASBIH',
              dateKey: locationClock.dateKey,
              dhikrId,
              scope: 'session',
              nowMs: Date.now(),
            });
          }}
          onSetTasbihTarget={(dhikrId, target) => {
            onDispatchMutation({
              type: 'SET_TASBIH_TARGET',
              dhikrId,
              target,
              nowMs: Date.now(),
            });
          }}
          onLogTasbihSession={(session) => {
            onDispatchMutation({
              type: 'LOG_TASBIH_SESSION',
              session,
              resetActiveSession: true,
              nowMs: Date.now(),
            });
          }}
        />
      )}

      {/* Section 7: Qiyam & Night Worship */}
      {activeSection === 'qiyam' && (
        <QiyamSection
          storeState={storeState}
          location={location}
          calcMethod={calcMethod}
          asrMethod={asrMethod}
          onUpsertQiyamSession={(session) => {
            playPopSound();
            onDispatchMutation({
              type: 'UPSERT_QIYAM_SESSION',
              session,
              nowMs: Date.now(),
            });
          }}
          onDeleteQiyamSession={(sessionId) => {
            playNavSound();
            onDispatchMutation({
              type: 'DELETE_QIYAM_SESSION',
              sessionId,
              nowMs: Date.now(),
            });
          }}
        />
      )}

      {/* Section 8: Quran Memorization & Revision Plans */}
      {activeSection === 'quran' && (
        <QuranPlansSection
          storeState={storeState}
          todayDateKey={locationClock.dateKey}
          globalQuranStatus={globalQuranStatus}
          globalQuranSurahNumber={globalQuranSurahNumber}
          onPlaySurahInGlobalPlayer={onPlaySurahInGlobalPlayer}
          onOpenGlobalQuran={onOpenGlobalQuran}
          onUpsertMemorizationPlan={(plan) => {
            playPopSound();
            onDispatchMutation({
              type: 'UPSERT_QURAN_MEMORIZATION_PLAN',
              plan,
              nowMs: Date.now(),
            });
          }}
          onDeleteMemorizationPlan={(planId) => {
            playNavSound();
            onDispatchMutation({
              type: 'DELETE_QURAN_MEMORIZATION_PLAN',
              planId,
              nowMs: Date.now(),
            });
          }}
          onMarkMemorizedRange={(planId, startAyah, endAyah) => {
            playPopSound();
            onDispatchMutation({
              type: 'MARK_QURAN_MEMORIZED_RANGE',
              planId,
              startAyah,
              endAyah,
              nowMs: Date.now(),
            });
          }}
          onUpsertRevisionPlan={(plan) => {
            playPopSound();
            onDispatchMutation({
              type: 'UPSERT_QURAN_REVISION_PLAN',
              plan,
              nowMs: Date.now(),
            });
          }}
          onDeleteRevisionPlan={(planId) => {
            playNavSound();
            onDispatchMutation({
              type: 'DELETE_QURAN_REVISION_PLAN',
              planId,
              nowMs: Date.now(),
            });
          }}
          onUpsertLearningSession={(session) => {
            playPopSound();
            onDispatchMutation({
              type: 'UPSERT_QURAN_LEARNING_SESSION',
              session,
              nowMs: Date.now(),
            });
          }}
          onDeleteLearningSession={(sessionId) => {
            playNavSound();
            onDispatchMutation({
              type: 'DELETE_QURAN_LEARNING_SESSION',
              sessionId,
              nowMs: Date.now(),
            });
          }}
        />
      )}

      {/* Section 9: Spiritual Audio & Asma Allah Al-Husna */}
      {activeSection === 'spiritual' && (
        <SpiritualAudioView
          playingMedia={playingMedia}
          trackTiming={trackTiming}
          onSeekTrack={onSeekTrack}
          onToggleIbtihal={onToggleIbtihal}
          onToggleAsmaVoice={onToggleAsmaVoice}
          memorizedAsmaIds={storeState.companionState.memorizedAsmaIds}
          onToggleMemorizedAsma={(asmaId) => {
            const alreadySaved = storeState.companionState.memorizedAsmaIds.includes(asmaId);
            if (alreadySaved) playNavSound();
            else playPopSound();
            onDispatchMutation({
              type: 'TOGGLE_MEMORIZED_ASMA',
              asmaId,
              memorized: !alreadySaved,
              nowMs: Date.now(),
            });
          }}
          favoriteAsmaIds={wc.favoriteAsmaIds}
          onToggleFavoriteAsma={(asmaId) => {
            playNavSound();
            onDispatchMutation({
              type: 'TOGGLE_FAVORITE_ASMA',
              asmaId,
              nowMs: Date.now(),
            });
          }}
          audioError={spiritualAudioError}
          onClearAudioError={onClearSpiritualAudioError}
        />
      )}
    </div>
  );
}
