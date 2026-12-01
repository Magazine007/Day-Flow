import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AudioLines,
  BellRing,
  BookOpen,
  BookOpenCheck,
  ChevronLeft,
  Compass,
  Globe,
  Home,
  MoonStar,
  Pause,
  Play,
  Plus,
  ShieldAlert,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import { App as CapacitorApp } from '@capacitor/app';
import { SplashScreen as CapacitorSplashScreen } from '@capacitor/splash-screen';
import { AddTaskModal } from './components/AddTaskModal';
import { DailyDashboardHero } from './components/DailyDashboardHero';
import { DayFlowLogoMark } from './components/DayFlowBrandArt';
import { FutureImpactBar } from './components/FutureImpactBar';
import {
  GlobalQuranDrawer,
  GlobalQuranHeaderTrigger,
  GlobalQuranMiniBar,
  useGlobalQuranPlayer,
} from './components/GlobalQuranPlayer';
import { GlowingOrb } from './components/GlowingOrb';
import { PrayerTimesCard } from './components/PrayerTimesCard';
import {
  PwaInstallHeaderButton,
  PwaIosInstallDialog,
  PwaOfflineBanner,
  PwaUpdateToast,
} from './components/PwaStatusControls';
import { PlanningSubTab, SmartCompanionView } from './components/SmartCompanionView';
import { SmartRecommendationCard } from './components/SmartRecommendationCard';
import { ActiveSpiritualMedia, TrackTimingState } from './components/SpiritualAudioView';
import { SplashScreen } from './components/SplashScreen';
import { TaskListSection } from './components/TaskListSection';
import { WorshipCenterView, WorshipSectionId } from './components/WorshipCenterView';
import { ZadAlYawmView, ZadSubTab } from './components/ZadAlYawmView';
import { defaultCompanionAiAdapter } from './utils/companionAiAdapter';
import {
  applyApprovedPlanToTasks,
  CompanionReaction,
  FollowUpPrompt,
  generateCompanionReaction,
} from './utils/companionPlanner';
import {
  CompanionProfile,
  CompanionTone,
  getTimeSlotForMinutes,
  parseTime24ToMinutes,
  PlanCircumstance,
  ProposalDecisionStatus,
} from './utils/companionProfile';
import { getDailyIndexForDateKey } from './utils/dailyContentDb';
import { DailyWorshipProgress } from './utils/dailyWorshipProgress';
import {
  addDaysToDateKey,
  calculateFutureImpact,
  DailyTask,
  partitionTasksByDate,
  TaskCategory,
  TaskPriority,
} from './utils/dayFlowLogic';
import {
  createStoreDispatchCoordinator,
  createCrossTabSyncChannel,
  PersistenceFailureEvent,
  readValidatedStoreFromStorage,
  StoreDispatchCoordinator,
  SyncBroadcastMessage,
} from './utils/dayFlowConcurrency';
import { runV1ToV2Migration } from './utils/dayFlowMigration';
import {
  CompanionProfilePatch,
  getActiveTasksFromStore,
  PreferencesPatchV2,
  StoreMutation,
} from './utils/dayFlowStore';
import {
  createDefaultDailyLogEntry,
  createEmptyStoreV2,
  DayFlowStoreV2,
  GoalPlan,
  RecoveryPlan,
  UnifiedTask,
} from './utils/dayFlowStoreTypes';
import {
  AppLanguage,
  getTranslations,
  persistStoredLanguage,
  readStoredLanguage,
} from './utils/i18n';
import {
  dispatchSystemNotification,
  evaluatePrayerAlertEvents,
  getNotificationCapabilities,
  PrayerAlertEvent,
  PrayerNotificationSettings,
  requestBrowserNotificationPermission,
  triggerDeviceVibration,
} from './utils/prayerNotifications';
import {
  AsrJuristicMethod,
  buildGpsLocationFromCoords,
  calculateLocationPrayerTimes,
  CalculationMethodId,
  CITIES_BY_ID,
  getGreetingAndZikr,
  getNextPrayerInfo,
  getTimeZoneUtcOffsetHours,
  getWallClockNow,
  PrayerId,
  PrayerLocationConfig,
  resolveLocationMeta,
} from './utils/prayerTimes';
import {
  isCapacitorNativePlatform,
  registerDayFlowServiceWorker,
  useOnlineStatus,
  usePWAInstall,
} from './utils/pwa';
import {
  buildEveryAyahUrl,
  DEFAULT_RECITER_ID,
  getRandomVerseOffset,
  getReciterById,
  QURAN_RECITERS,
  QURAN_VERSES,
  QuranVerse,
} from './utils/quranVersesDb';
import {
  AlertTriggerEvent,
  detectDueAlerts,
  formatAudioTime,
  installGlobalAudioUnlock,
  playAlertSound,
  playNavSound,
  playPopSound,
  soundEngine,
} from './utils/soundEngine';
import {
  AsmaVoiceTrack,
  getAdjacentNaqshbandiTrack,
  NaqshbandiTrack,
} from './utils/spiritualAudioDb';
import { getFastingReminderInfo } from './utils/worshipData';

type AppTab = 'home' | 'planning' | 'worship' | 'zad';

function detectInitialFallbackDateKey(): string {
  try {
    const rawLoc = typeof localStorage !== 'undefined' ? localStorage.getItem('dayflow_location_v1') : null;
    if (rawLoc) {
      const parsed = JSON.parse(rawLoc) as PrayerLocationConfig;
      if (parsed && typeof parsed === 'object') {
        if (parsed.mode === 'city' && typeof parsed.cityId === 'string' && CITIES_BY_ID[parsed.cityId]) {
          return getWallClockNow(resolveLocationMeta(parsed).timeZone).dateKey;
        }
        if (parsed.mode === 'gps' && typeof parsed.timeZone === 'string') {
          return getWallClockNow(parsed.timeZone).dateKey;
        }
      }
    }
  } catch {
    // Fallback to Cairo timezone
  }
  return getWallClockNow('Africa/Cairo').dateKey;
}

export default function App() {
  const tabIdRef = useRef<string>(`tab-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);

  const [storeState, setStoreState] = useState<DayFlowStoreV2>(() => {
    const fallbackDateKey = detectInitialFallbackDateKey();
    if (typeof localStorage === 'undefined') {
      return createEmptyStoreV2(fallbackDateKey, { tabId: tabIdRef.current });
    }
    const migration = runV1ToV2Migration(localStorage, {
      fallbackDateKey,
      tabId: tabIdRef.current,
    });
    return migration.store;
  });

  const storeRef = useRef<DayFlowStoreV2>(storeState);
  storeRef.current = storeState;
  const syncBroadcastRef = useRef<((msg: SyncBroadcastMessage) => void) | null>(null);
  const [persistenceError, setPersistenceError] = useState<PersistenceFailureEvent | null>(null);

  const coordinatorRef = useRef<StoreDispatchCoordinator | null>(null);
  if (!coordinatorRef.current) {
    coordinatorRef.current = createStoreDispatchCoordinator({
      storage: typeof localStorage !== 'undefined' ? localStorage : null,
      tabId: tabIdRef.current,
      getCurrentStore: () => storeRef.current,
      applyState: (nextStore) => {
        storeRef.current = nextStore;
        setStoreState(nextStore);
      },
      getBroadcast: () => syncBroadcastRef.current,
      onPersistenceFailure: (event) => {
        setPersistenceError(event);
      },
      onPersistenceSuccess: () => {
        setPersistenceError(null);
      },
    });
  }

  const dispatchStoreMutation = (mutation: StoreMutation) => {
    void coordinatorRef.current?.dispatch(mutation);
  };

  const handleReloadPersistedStore = () => {
    if (typeof localStorage === 'undefined') return;
    const latest = readValidatedStoreFromStorage(localStorage);
    if (latest) {
      storeRef.current = latest;
      setStoreState(latest);
      setPersistenceError(null);
    } else {
      setPersistenceError({
        code: 'CORRUPTED_PERSISTED_STORE',
        messageAr:
          'تعذر قراءة أو التحقق من الحالة المحفوظة في المتصفح. يمكنك المحاولة مجدداً أو تفريغ مساحة المتصفح دون حذف النسخ الاحتياطية.',
        restoredFromPersisted: false,
        persistedUnreadable: true,
      });
    }
  };

  useEffect(() => {
    if (typeof localStorage === 'undefined') return;
    const channel = createCrossTabSyncChannel({
      tabId: tabIdRef.current,
      onRemoteUpdate: () => {
        const latest = readValidatedStoreFromStorage(localStorage);
        if (latest && latest.revision > storeRef.current.revision) {
          storeRef.current = latest;
          setStoreState(latest);
        }
      },
    });
    syncBroadcastRef.current = channel.broadcast;
    return () => {
      channel.cleanup();
      syncBroadcastRef.current = null;
    };
  }, []);

  const [now, setNow] = useState<Date>(() => new Date());

  const locationConfig = storeState.preferences.location;
  const locationMeta = useMemo(() => resolveLocationMeta(locationConfig), [locationConfig]);
  const calcMethodId = storeState.preferences.calcMethod;
  const asrMethod = storeState.preferences.asrMethod;
  const notifSettings = storeState.preferences.notifications;

  const [lang, setLang] = useState<AppLanguage>(() => readStoredLanguage());
  const t = useMemo(() => getTranslations(lang), [lang]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
      document.documentElement.dir = t.dir;
    }
    persistStoredLanguage(lang);
  }, [lang, t.dir]);

  const [ayahReciterId, setAyahReciterId] = useState<string>(() => {
    try {
      const saved =
        typeof localStorage !== 'undefined'
          ? localStorage.getItem('dayflow_ayah_reciter_v1')
          : null;
      if (saved && QURAN_RECITERS.some((r) => r.id === saved)) {
        return saved;
      }
    } catch {
      // Ignore storage read error
    }
    const stored = storeState.quranAudio.reciterId;
    if (QURAN_RECITERS.some((r) => r.id === stored)) return stored;
    return DEFAULT_RECITER_ID;
  });

  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [swRegistered, setSwRegistered] = useState(false);
  const [pwaNeedRefresh, setPwaNeedRefresh] = useState(false);
  const pwaUpdateFnRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(null);
  const [notifPermVersion, setNotifPermVersion] = useState(0);
  const isOnline = useOnlineStatus();
  const pwaInstall = usePWAInstall();

  const locationClock = useMemo(
    () => getWallClockNow(locationMeta.timeZone, now),
    [locationMeta.timeZone, now]
  );

  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [worshipSection, setWorshipSection] = useState<WorshipSectionId>('dashboard');
  const [planningSubTab, setPlanningSubTab] = useState<PlanningSubTab>('daily');
  const [zadSubTab, setZadSubTab] = useState<ZadSubTab>('zad');

  const tasks = useMemo(() => getActiveTasksFromStore(storeState), [storeState]);
  const dayEntry = useMemo(
    () =>
      storeState.dailyLogs[locationClock.dateKey] ??
      createDefaultDailyLogEntry(locationClock.dateKey),
    [storeState.dailyLogs, locationClock.dateKey]
  );

  const completedPrayers = dayEntry.prayersCompleted;
  const completedRawatib = dayEntry.optionalWorship.rawatibCompleted;
  const worshipProgress: DailyWorshipProgress = dayEntry.optionalWorship;
  const companionProfile = storeState.companionState.profile;
  const companionMemory = storeState.companionState.memory;
  const dismissedCheckIns = dayEntry.dismissedCheckIns;
  const proposalDecisions = dayEntry.proposalDecisions;

  const [verseOffset, setVerseOffset] = useState(0);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [externalAudioSignal, setExternalAudioSignal] = useState(0);
  const [playingAdhanPrayerId, setPlayingAdhanPrayerId] = useState<PrayerId | null>(null);
  const [playingMedia, setPlayingMedia] = useState<ActiveSpiritualMedia | null>(null);
  const [spiritualAudioError, setSpiritualAudioError] = useState<string | null>(null);
  const [trackTiming, setTrackTiming] = useState<TrackTimingState>({
    currentTime: 0,
    duration: 0,
    isBuffering: false,
  });
  const playingQuranVerseRef = useRef<QuranVerse | null>(null);

  const handlePersistQuranAudio = useCallback(
    (patch: Partial<DayFlowStoreV2['quranAudio']>) => {
      void coordinatorRef.current?.dispatch({
        type: 'UPDATE_QURAN_AUDIO',
        patch,
        nowMs: Date.now(),
      });
    },
    []
  );

  const handleQuranStreamWillStart = useCallback(() => {
    playingQuranVerseRef.current = null;
    setPlayingAdhanPrayerId(null);
    setPlayingMedia(null);
    setTrackTiming({ currentTime: 0, duration: 0, isBuffering: false });
  }, []);

  const quranPlayer = useGlobalQuranPlayer({
    quranAudio: storeState.quranAudio,
    onPersistQuranAudio: handlePersistQuranAudio,
    onQuranStreamWillStart: handleQuranStreamWillStart,
    externalAudioSignal,
  });

  const [activeAlert, setActiveAlert] = useState<AlertTriggerEvent | PrayerAlertEvent | null>(null);
  const [activePrayerCheckIn, setActivePrayerCheckIn] = useState<PrayerAlertEvent | null>(null);
  const [prayerCheckInSnoozeUntilMs, setPrayerCheckInSnoozeUntilMs] = useState<
    Partial<Record<PrayerId, number>>
  >({});
  const alertedKeysRef = useRef<Set<string>>(new Set(dayEntry.alertedKeys));

  const [companionCircumstance, setCompanionCircumstance] = useState<PlanCircumstance>(
    () => companionMemory.lastCircumstance
  );
  const [taskTimeOverrides, setTaskTimeOverrides] = useState<Record<string, string>>({});
  const [planApprovedOverride, setPlanApprovedOverride] = useState<boolean | null>(null);
  const planApproved = planApprovedOverride ?? Boolean(dayEntry.dailyPlan?.approved);
  const [planVersion, setPlanVersion] = useState(0);
  const [latestReaction, setLatestReaction] = useState<CompanionReaction | null>(null);

  const activeDateKeyRef = useRef(locationClock.dateKey);

  // Midnight / timezone dateKey rollover reload so check-ins, plan status & alert keys sync cleanly
  useEffect(() => {
    if (activeDateKeyRef.current !== locationClock.dateKey) {
      activeDateKeyRef.current = locationClock.dateKey;
      setPlanApprovedOverride(null);
      setActivePrayerCheckIn(null);
      setPrayerCheckInSnoozeUntilMs({});
      alertedKeysRef.current = new Set(dayEntry.alertedKeys);
    }
  }, [locationClock.dateKey, dayEntry.alertedKeys]);

  const activeTabRef = useRef<AppTab>(activeTab);
  activeTabRef.current = activeTab;
  const isAddModalOpenRef = useRef<boolean>(isAddModalOpen);
  isAddModalOpenRef.current = isAddModalOpen;
  const quranDrawerOpenRef = useRef<boolean>(quranPlayer.isDrawerOpen);
  quranDrawerOpenRef.current = quranPlayer.isDrawerOpen;
  const iosGuideOpenRef = useRef<boolean>(pwaInstall.showIOSGuide);
  iosGuideOpenRef.current = pwaInstall.showIOSGuide;

  // Register Service Worker safely + unlock AudioContext + tick clock every second
  useEffect(() => {
    const uninstallAudioUnlock = installGlobalAudioUnlock();
    void registerDayFlowServiceWorker({
      onNeedRefresh: (applyUpdate) => {
        pwaUpdateFnRef.current = applyUpdate;
        setPwaNeedRefresh(true);
      },
    }).then((ok) => setSwRegistered(ok));
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => {
      uninstallAudioUnlock();
      window.clearInterval(timer);
      soundEngine.stopAmbient();
      soundEngine.stopAdhan();
      soundEngine.stopTrack();
    };
  }, []);

  // Native Android (Capacitor): hide native splash cleanly & wire hardware back button
  useEffect(() => {
    if (!isCapacitorNativePlatform()) return;
    void CapacitorSplashScreen.hide().catch(() => {});

    let handlePromise: ReturnType<typeof CapacitorApp.addListener> | null = null;
    try {
      handlePromise = CapacitorApp.addListener('backButton', ({ canGoBack }) => {
        if (isAddModalOpenRef.current) {
          setIsAddModalOpen(false);
          return;
        }
        if (quranDrawerOpenRef.current) {
          quranPlayer.closeDrawer();
          return;
        }
        if (iosGuideOpenRef.current) {
          pwaInstall.setShowIOSGuide(false);
          return;
        }
        if (activeTabRef.current !== 'home') {
          setActiveTab('home');
          return;
        }
        if (canGoBack) {
          window.history.back();
          return;
        }
        void CapacitorApp.minimizeApp();
      });
    } catch {
      // Ignore listener setup error outside native runtime
    }

    return () => {
      if (handlePromise) {
        void handlePromise.then((listener) => listener.remove()).catch(() => {});
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const prayers = useMemo(() => {
    const offset = getTimeZoneUtcOffsetHours(locationMeta.timeZone, now);
    return calculateLocationPrayerTimes({
      latitude: locationMeta.latitude,
      longitude: locationMeta.longitude,
      timeZone: locationMeta.timeZone,
      year: locationClock.year,
      month: locationClock.month,
      day: locationClock.day,
      utcOffsetHours: offset,
      methodId: calcMethodId,
      asrMethod,
    });
  }, [
    locationMeta.latitude,
    locationMeta.longitude,
    locationMeta.timeZone,
    locationClock.year,
    locationClock.month,
    locationClock.day,
    calcMethodId,
    asrMethod,
    now,
  ]);

  const nextPrayer = useMemo(
    () => getNextPrayerInfo(prayers, locationClock.totalSeconds),
    [prayers, locationClock.totalSeconds]
  );

  const greetingInfo = useMemo(
    () => getGreetingAndZikr(locationClock.hours),
    [locationClock.hours]
  );

  const currentDailyVerse = useMemo(() => {
    const dailyStart = getDailyIndexForDateKey(locationClock.dateKey, QURAN_VERSES.length);
    return QURAN_VERSES[(dailyStart + verseOffset) % QURAN_VERSES.length] ?? QURAN_VERSES[0];
  }, [locationClock.dateKey, verseOffset]);

  const { todayTasks } = useMemo(
    () => partitionTasksByDate(tasks, locationClock.dateKey),
    [tasks, locationClock.dateKey]
  );

  const impactStats = useMemo(
    () => calculateFutureImpact(completedPrayers, todayTasks),
    [completedPrayers, todayTasks]
  );

  const fastingInfo = useMemo(
    () => getFastingReminderInfo(now),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locationClock.dateKey]
  );

  const currentMinute = Math.floor(locationClock.totalSeconds / 60);
  const companionResult = useMemo(() => {
    const result = defaultCompanionAiAdapter.buildInteractivePlan({
      dateKey: locationClock.dateKey,
      currentTotalSeconds: currentMinute * 60,
      nowMs: now.getTime(),
      tasks,
      prayers,
      completedPrayers,
      completedRawatib,
      fastingInfo,
      profile: companionProfile,
      memory: companionMemory,
      circumstance: companionCircumstance,
      dismissedIds: dismissedCheckIns,
      taskTimeOverrides,
      proposalDecisions,
    });
    return {
      ...result,
      plan: {
        ...result.plan,
        approved: planApproved,
      },
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    locationClock.dateKey,
    currentMinute,
    tasks,
    prayers,
    completedPrayers,
    completedRawatib,
    fastingInfo,
    companionProfile,
    companionMemory,
    companionCircumstance,
    dismissedCheckIns,
    taskTimeOverrides,
    proposalDecisions,
    planApproved,
    planVersion,
  ]);

  const arabicDateLabel = useMemo(() => {
    try {
      return new Intl.DateTimeFormat('ar-EG', {
        timeZone: locationMeta.timeZone,
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(now);
    } catch {
      return locationClock.dateKey;
    }
  }, [now, locationMeta.timeZone, locationClock.dateKey]);

  const locationTimeFormatted = useMemo(() => {
    const h24 = locationClock.hours;
    const period = h24 >= 12 ? 'م' : 'ص';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${String(h12).padStart(2, '0')}:${String(locationClock.minutes).padStart(2, '0')}:${String(
      locationClock.seconds
    ).padStart(2, '0')} ${period}`;
  }, [locationClock]);

  const notifCapabilities = useMemo(
    () => getNotificationCapabilities(swRegistered),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [swRegistered, notifPermVersion]
  );

  // Prayer + Task Alert Evaluator (persistent deduplication + sound + vibration + browser/SW notification)
  useEffect(() => {
    const prayerEvents = evaluatePrayerAlertEvents({
      dateKey: locationClock.dateKey,
      currentTotalSeconds: locationClock.totalSeconds,
      prayers,
      completedPrayers,
      settings: notifSettings,
      alertedKeys: alertedKeysRef.current,
    });

    const taskDueEvents = detectDueAlerts({
      dateKey: locationClock.dateKey,
      currentTotalSeconds: locationClock.totalSeconds,
      prayers: [],
      tasks: todayTasks,
      alertedKeys: alertedKeysRef.current,
    });

    if (prayerEvents.length > 0 || taskDueEvents.length > 0) {
      const newlyAlertedKeys: string[] = [];
      prayerEvents.forEach((ev) => {
        alertedKeysRef.current.add(ev.key);
        newlyAlertedKeys.push(ev.key);
      });
      taskDueEvents.forEach((ev) => {
        alertedKeysRef.current.add(ev.key);
        newlyAlertedKeys.push(ev.key);
      });
      dispatchStoreMutation({
        type: 'MERGE_ALERTED_KEYS',
        dateKey: locationClock.dateKey,
        keys: newlyAlertedKeys,
        nowMs: Date.now(),
      });

      for (const pEv of prayerEvents) {
        if (pEv.kind === 'post_prayer_checkin') {
          const snoozedUntil = prayerCheckInSnoozeUntilMs[pEv.prayerId] ?? 0;
          if (Date.now() >= snoozedUntil) {
            setActivePrayerCheckIn(pEv);
          }
          continue;
        }

        if (notifSettings.visualBannerEnabled) {
          setActiveAlert(pEv);
        }
        if (notifSettings.vibrationEnabled) {
          triggerDeviceVibration();
        }
        if (notifSettings.browserNotificationsEnabled) {
          void dispatchSystemNotification(pEv.titleAr, pEv.subtitleAr, pEv.key);
        }
        if (pEv.kind === 'prayer_entry') {
          if (notifSettings.soundEnabled) {
            playingQuranVerseRef.current = null;
            setPlayingMedia(null);
            setPlayingAdhanPrayerId(pEv.prayerId);
            soundEngine.startAdhan(() => setPlayingAdhanPrayerId(null));
          }
          setActivePrayerCheckIn(pEv);
        } else if (pEv.kind === 'pre_prayer' && notifSettings.soundEnabled) {
          playAlertSound();
        }
      }

      if (taskDueEvents.length > 0) {
        const firstTaskEv = taskDueEvents[0];
        if (notifSettings.visualBannerEnabled) {
          setActiveAlert(firstTaskEv);
        }
        if (notifSettings.soundEnabled) {
          playAlertSound();
        }
        if (notifSettings.vibrationEnabled) {
          triggerDeviceVibration([140, 80, 140]);
        }
      }
    }
  }, [
    locationClock.dateKey,
    locationClock.totalSeconds,
    prayers,
    completedPrayers,
    todayTasks,
    notifSettings,
    prayerCheckInSnoozeUntilMs,
  ]);

  const triggerReaction = (
    event: CompanionReaction['id'] extends string
      ? 'task_completed' | 'prayer_confirmed' | 'deferred_tomorrow' | 'quran_done' | 'habit_done'
      : never,
    itemTitle: string,
    nextTasksSnapshot?: DailyTask[],
    nextPrayersSnapshot?: Record<PrayerId, boolean>
  ) => {
    const taskPool = partitionTasksByDate(nextTasksSnapshot ?? tasks, locationClock.dateKey).todayTasks;
    const remaining = taskPool.filter((t) => !t.completed);
    const prayerCount = Object.values(nextPrayersSnapshot ?? completedPrayers).filter(Boolean).length;
    setLatestReaction(
      generateCompanionReaction({
        event,
        itemTitle,
        tone: companionProfile.companionTone,
        remainingTodayTasks: remaining,
        completedPrayersCount: prayerCount,
        nextPrayer,
      })
    );
  };

  const handleRequestGpsLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsError('المتصفح الحالي لا يدعم خدمة تحديد الموقع الجغرافي؛ يمكنك اختيار المدينة يدوياً.');
      return;
    }
    setGpsLoading(true);
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGpsLoading(false);
        const deviceTz =
          typeof Intl !== 'undefined'
            ? Intl.DateTimeFormat().resolvedOptions().timeZone
            : undefined;
        const gpsLoc = buildGpsLocationFromCoords(
          position.coords.latitude,
          position.coords.longitude,
          deviceTz
        );
        const meta = resolveLocationMeta(gpsLoc);
        dispatchStoreMutation({
          type: 'UPDATE_PREFERENCES',
          patch: { location: gpsLoc, calcMethod: meta.defaultMethodId },
          nowMs: Date.now(),
        });
        playPopSound();
      },
      (err) => {
        setGpsLoading(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGpsError('تم رفض إذن الموقع الجغرافي؛ يمكنك اختيار مدينتك يدوياً من القائمة.');
        } else {
          setGpsError('تعذّر قراءة إحداثيات GPS حالياً؛ اختر مدينتك من القائمة.');
        }
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 }
    );
  };

  const handleSelectCity = (nextCityId: string) => {
    playNavSound();
    setGpsError(null);
    const nextLoc: PrayerLocationConfig = { mode: 'city', cityId: nextCityId };
    const cityMeta = resolveLocationMeta(nextLoc);
    dispatchStoreMutation({
      type: 'UPDATE_PREFERENCES',
      patch: { location: nextLoc, calcMethod: cityMeta.defaultMethodId },
      nowMs: Date.now(),
    });
  };

  const handleRequestBrowserPermission = async () => {
    await requestBrowserNotificationPermission();
    setNotifPermVersion((v) => v + 1);
  };

  const startQuranPlayback = (verse: QuranVerse, reciterId: string) => {
    const reciter = getReciterById(reciterId);
    const dynamicUrl = buildEveryAyahUrl(reciter.folder, verse.surahNumber, verse.ayahNumber);
    setExternalAudioSignal((s) => s + 1);
    playingQuranVerseRef.current = verse;
    setPlayingAdhanPrayerId(null);
    setTrackTiming({ currentTime: 0, duration: 0, isBuffering: true });
    setPlayingMedia({
      kind: 'quran',
      id: verse.id,
      titleAr: `${verse.surahNameAr} · الآية ${verse.ayahNumber}`,
      subtitleAr: `الشيخ ${reciter.nameAr}`,
    });
    soundEngine.startTrack(dynamicUrl, {
      onCanPlay: () => setTrackTiming((prev) => ({ ...prev, isBuffering: false })),
      onTimeUpdate: (currentTime, duration) =>
        setTrackTiming({ currentTime, duration, isBuffering: false }),
      onEnded: () => {
        playingQuranVerseRef.current = null;
        setPlayingMedia(null);
        setTrackTiming({ currentTime: 0, duration: 0, isBuffering: false });
      },
      onError: () => {
        playingQuranVerseRef.current = null;
        setPlayingMedia(null);
        setTrackTiming({ currentTime: 0, duration: 0, isBuffering: false });
      },
    });
  };

  const handleToggleQuranAyah = (verse: QuranVerse) => {
    if (playingMedia?.kind === 'quran' && playingMedia.id === verse.id) {
      soundEngine.stopTrack();
      playingQuranVerseRef.current = null;
      setPlayingMedia(null);
      setTrackTiming({ currentTime: 0, duration: 0, isBuffering: false });
    } else {
      startQuranPlayback(verse, ayahReciterId);
    }
  };

  const handleChangeReciter = (nextReciterId: string) => {
    playNavSound();
    setAyahReciterId(nextReciterId);
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('dayflow_ayah_reciter_v1', nextReciterId);
      }
    } catch {
      // Ignore storage write error
    }
    if (playingMedia?.kind === 'quran' && playingQuranVerseRef.current) {
      startQuranPlayback(playingQuranVerseRef.current, nextReciterId);
    }
  };

  const playNaqshbandiTrack = (track: NaqshbandiTrack) => {
    setExternalAudioSignal((s) => s + 1);
    setSpiritualAudioError(null);
    playingQuranVerseRef.current = null;
    setPlayingAdhanPrayerId(null);
    setTrackTiming({ currentTime: 0, duration: 0, isBuffering: true });
    setPlayingMedia({
      kind: 'ibtihal',
      id: track.id,
      titleAr: track.titleAr,
      subtitleAr: 'الشيخ سيد النقشبندي',
    });
    soundEngine.startTrack(track.audioUrl, {
      onCanPlay: () => {
        setSpiritualAudioError(null);
        setTrackTiming((prev) => ({ ...prev, isBuffering: false }));
      },
      onTimeUpdate: (currentTime, duration) =>
        setTrackTiming({ currentTime, duration, isBuffering: false }),
      onEnded: () => {
        const nextTrack = getAdjacentNaqshbandiTrack(track.id, 1);
        playNaqshbandiTrack(nextTrack);
      },
      onError: () => {
        setPlayingMedia(null);
        setTrackTiming({ currentTime: 0, duration: 0, isBuffering: false });
        setSpiritualAudioError(
          `تعذر تحميل ابتهال "${track.titleAr}" من المصدر الخارجي (${track.rights.originName}). تحقق من الاتصال بالإنترنت ثم أعد المحاولة.`
        );
      },
    });
  };

  const handleToggleIbtihal = (track: NaqshbandiTrack) => {
    if (playingMedia?.kind === 'ibtihal' && playingMedia.id === track.id) {
      soundEngine.stopTrack();
      setPlayingMedia(null);
      setSpiritualAudioError(null);
      setTrackTiming({ currentTime: 0, duration: 0, isBuffering: false });
    } else {
      playNaqshbandiTrack(track);
    }
  };

  const handleNextBackgroundIbtihal = () => {
    if (playingMedia?.kind !== 'ibtihal') return;
    playNavSound();
    const nextTrack = getAdjacentNaqshbandiTrack(playingMedia.id, 1);
    playNaqshbandiTrack(nextTrack);
  };

  const handleToggleAsmaVoice = (voice: AsmaVoiceTrack) => {
    if (playingMedia?.kind === 'asma' && playingMedia.id === voice.id) {
      soundEngine.stopTrack();
      setPlayingMedia(null);
      setSpiritualAudioError(null);
      setTrackTiming({ currentTime: 0, duration: 0, isBuffering: false });
    } else {
      setExternalAudioSignal((s) => s + 1);
      setSpiritualAudioError(null);
      playingQuranVerseRef.current = null;
      setPlayingAdhanPrayerId(null);
      setTrackTiming({ currentTime: 0, duration: 0, isBuffering: true });
      setPlayingMedia({
        kind: 'asma',
        id: voice.id,
        titleAr: 'أسماء الله الحسنى',
        subtitleAr: voice.reciterAr,
      });
      soundEngine.startTrack(voice.audioUrl, {
        onCanPlay: () => {
          setSpiritualAudioError(null);
          setTrackTiming((prev) => ({ ...prev, isBuffering: false }));
        },
        onTimeUpdate: (currentTime, duration) =>
          setTrackTiming({ currentTime, duration, isBuffering: false }),
        onEnded: () => {
          setPlayingMedia(null);
          setTrackTiming({ currentTime: 0, duration: 0, isBuffering: false });
        },
        onError: () => {
          setPlayingMedia(null);
          setTrackTiming({ currentTime: 0, duration: 0, isBuffering: false });
          setSpiritualAudioError(
            `تعذر تشغيل صوت أسماء الله الحسنى (${voice.reciterAr}) من المصدر الخارجي. يرجى المحاولة مجدداً لاحقاً.`
          );
        },
      });
    }
  };

  const handleSeekTrack = (seconds: number) => {
    soundEngine.seekTrack(seconds);
    setTrackTiming((prev) => ({ ...prev, currentTime: seconds }));
  };

  const handleStopBackgroundMedia = () => {
    playNavSound();
    soundEngine.stopTrack();
    playingQuranVerseRef.current = null;
    setPlayingMedia(null);
    setSpiritualAudioError(null);
    setTrackTiming({ currentTime: 0, duration: 0, isBuffering: false });
  };

  const handleToggleAdhan = (prayerId: PrayerId) => {
    if (playingAdhanPrayerId === prayerId) {
      soundEngine.stopAdhan();
      setPlayingAdhanPrayerId(null);
    } else {
      playNavSound();
      setExternalAudioSignal((s) => s + 1);
      playingQuranVerseRef.current = null;
      setPlayingMedia(null);
      setPlayingAdhanPrayerId(prayerId);
      soundEngine.startAdhan(() => setPlayingAdhanPrayerId(null));
    }
  };

  const handleTestPrayerAlert = () => {
    const pId = nextPrayer.prayer.id as PrayerId;
    if (notifSettings.soundEnabled) {
      playAlertSound();
    }
    if (notifSettings.vibrationEnabled) {
      triggerDeviceVibration();
    }
    const testEv: PrayerAlertEvent = {
      key: `preview-${Date.now()}`,
      kind: 'prayer_entry',
      prayerId: pId,
      prayerNameAr: nextPrayer.prayer.nameAr,
      time12Ar: nextPrayer.prayer.time12Ar,
      titleAr: `تجربة تنبيه صلاة ${nextPrayer.prayer.nameAr}`,
      subtitleAr: 'هذه نغمة وتنبيه دخول وقت الصلاة مع سؤال التأكيد التفاعلي.',
    };
    setActiveAlert(testEv);
    setActivePrayerCheckIn(testEv);
    if (notifSettings.browserNotificationsEnabled) {
      void dispatchSystemNotification(testEv.titleAr, testEv.subtitleAr, testEv.key);
    }
  };

  const handleTogglePrayer = (prayerId: PrayerId) => {
    const willComplete = !completedPrayers[prayerId];
    if (willComplete) {
      playPopSound();
    } else {
      playNavSound();
    }
    const nextState = {
      ...completedPrayers,
      [prayerId]: willComplete,
    };
    dispatchStoreMutation({
      type: 'SET_PRAYER_COMPLETED',
      dateKey: locationClock.dateKey,
      prayerId,
      completed: willComplete,
      nowMs: Date.now(),
    });
    if (activePrayerCheckIn?.prayerId === prayerId && willComplete) {
      setActivePrayerCheckIn(null);
    }
    if (willComplete) {
      const pName = prayers.find((p) => p.id === prayerId)?.nameAr ?? 'الصلاة';
      triggerReaction('prayer_confirmed', `صلاة ${pName}`, tasks, nextState);
    }
  };

  const handleConfirmPrayerCheckIn = (prayerId: PrayerId) => {
    const nextState = { ...completedPrayers, [prayerId]: true };
    dispatchStoreMutation({
      type: 'SET_PRAYER_COMPLETED',
      dateKey: locationClock.dateKey,
      prayerId,
      completed: true,
      nowMs: Date.now(),
    });
    setActivePrayerCheckIn(null);
    const pName = prayers.find((p) => p.id === prayerId)?.nameAr ?? 'الصلاة';
    triggerReaction('prayer_confirmed', `صلاة ${pName}`, tasks, nextState);
  };

  const handleDelayPrayerCheckInSoon = (prayerId: PrayerId) => {
    setPrayerCheckInSnoozeUntilMs((prev) => ({
      ...prev,
      [prayerId]: Date.now() + 10 * 60 * 1000,
    }));
    setActivePrayerCheckIn(null);
  };

  const handleSnoozePrayerCheckIn = (prayerId: PrayerId) => {
    setPrayerCheckInSnoozeUntilMs((prev) => ({
      ...prev,
      [prayerId]: Date.now() + 15 * 60 * 1000,
    }));
    setActivePrayerCheckIn(null);
  };

  const handleSkipPrayerCheckIn = (prayerId: PrayerId) => {
    const promptId = `prompt-prayer-${locationClock.dateKey}-${prayerId}`;
    dispatchStoreMutation({
      type: 'DISMISS_CHECKIN',
      dateKey: locationClock.dateKey,
      checkInId: promptId,
      nowMs: Date.now(),
    });
    setActivePrayerCheckIn(null);
  };

  const handleQuickAddTask = (title: string) => {
    playPopSound();
    const nowMs = Date.now();
    const newTask: UnifiedTask = {
      id: `task-${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      category: 'general',
      targetTime: '',
      priority: 'medium',
      notes: '',
      completed: false,
      createdAt: nowMs,
      dueDate: locationClock.dateKey,
      updatedAt: nowMs,
      origin: 'standalone',
      postponeCount: 0,
    };
    dispatchStoreMutation({
      type: 'ADD_TASK',
      task: newTask,
      dateKey: locationClock.dateKey,
      nowMs,
    });
  };

  const handleDetailedSaveTask = (data: {
    title: string;
    category: TaskCategory;
    targetTime: string;
    priority: TaskPriority;
    notes: string;
    dueDate: string;
    durationMinutes: number;
  }) => {
    playPopSound();
    const nowMs = Date.now();
    const newTask: UnifiedTask = {
      id: `task-${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
      title: data.title,
      category: data.category,
      targetTime: data.targetTime,
      priority: data.priority,
      notes: data.notes,
      completed: false,
      createdAt: nowMs,
      dueDate: data.dueDate || locationClock.dateKey,
      updatedAt: nowMs,
      durationMinutes: data.durationMinutes,
      origin: 'standalone',
      postponeCount: 0,
    };
    dispatchStoreMutation({
      type: 'ADD_TASK',
      task: newTask,
      dateKey: locationClock.dateKey,
      nowMs,
    });
    setActiveTab('home');
  };

  const handleToggleTask = (taskId: string) => {
    const target = tasks.find((t) => t.id === taskId);
    const willComplete = target ? !target.completed : false;
    if (willComplete) {
      playPopSound();
    } else {
      playNavSound();
    }
    const nowMs = Date.now();
    const nextTasks = tasks.map((task) =>
      task.id === taskId
        ? {
            ...task,
            completed: !task.completed,
            inProgress: false,
            updatedAt: nowMs,
          }
        : task
    );
    dispatchStoreMutation({
      type: 'TOGGLE_TASK_COMPLETED',
      taskId,
      dateKey: locationClock.dateKey,
      completed: willComplete,
      nowMs,
    });
    if (target && willComplete) {
      triggerReaction('task_completed', target.title, nextTasks, completedPrayers);
    }
  };

  const handleStartTaskNow = (taskId: string) => {
    const nowTime = `${String(locationClock.hours).padStart(2, '0')}:${String(
      locationClock.minutes
    ).padStart(2, '0')}`;
    const nowMs = Date.now();
    dispatchStoreMutation({
      type: 'RESCHEDULE_TASK_TODAY',
      taskId,
      newTargetTime: nowTime,
      dateKey: locationClock.dateKey,
      nowMs,
    });
    dispatchStoreMutation({
      type: 'TOGGLE_TASK_IN_PROGRESS',
      taskId,
      inProgress: true,
      nowMs: nowMs + 1,
    });
    setPlanApprovedOverride(false);
  };

  const handleToggleInProgress = (taskId: string) => {
    const target = tasks.find((t) => t.id === taskId);
    playNavSound();
    dispatchStoreMutation({
      type: 'TOGGLE_TASK_IN_PROGRESS',
      taskId,
      inProgress: target ? !target.inProgress : true,
      nowMs: Date.now(),
    });
  };

  const handleDeferTaskLaterToday = (taskId: string) => {
    const nowMs = Date.now();
    dispatchStoreMutation({
      type: 'RESCHEDULE_TASK_TODAY',
      taskId,
      newTargetTime: '',
      dateKey: locationClock.dateKey,
      nowMs,
    });
    dispatchStoreMutation({
      type: 'UPDATE_MEMORY',
      patch: { deferCountDelta: 1 },
      nowMs: nowMs + 1,
    });
    setTaskTimeOverrides((prev) => {
      const next = { ...prev };
      delete next[taskId];
      return next;
    });
    setPlanApprovedOverride(false);
  };

  const handleMoveTaskToTomorrow = (taskId: string) => {
    const target = tasks.find((t) => t.id === taskId);
    const tomorrowKey = addDaysToDateKey(locationClock.dateKey, 1);
    const nowMs = Date.now();
    const nextTasks = tasks.map((t) =>
      t.id === taskId
        ? {
            ...t,
            dueDate: tomorrowKey,
            deferredFromDate: t.dueDate ?? locationClock.dateKey,
            inProgress: false,
            updatedAt: nowMs,
          }
        : t
    );
    dispatchStoreMutation({
      type: 'DEFER_TASK_TO_DATE',
      taskId,
      nextDateKey: tomorrowKey,
      originalDueDateKey: target?.dueDate ?? locationClock.dateKey,
      nowMs,
    });
    dispatchStoreMutation({
      type: 'UPDATE_MEMORY',
      patch: { deferCountDelta: 1 },
      nowMs: nowMs + 1,
    });
    setTaskTimeOverrides((prev) => {
      const next = { ...prev };
      delete next[taskId];
      return next;
    });
    setPlanApprovedOverride(false);
    if (target) {
      triggerReaction('deferred_tomorrow', target.title, nextTasks, completedPrayers);
    }
  };

  const handleMoveTaskToToday = (taskId: string) => {
    playNavSound();
    dispatchStoreMutation({
      type: 'RESCHEDULE_TASK_TODAY',
      taskId,
      newTargetTime: tasks.find((t) => t.id === taskId)?.targetTime ?? '',
      dateKey: locationClock.dateKey,
      nowMs: Date.now(),
    });
    setPlanApprovedOverride(false);
  };

  const handleDeleteTask = (taskId: string) => {
    playNavSound();
    dispatchStoreMutation({
      type: 'DELETE_TASK',
      taskId,
      dateKey: locationClock.dateKey,
      nowMs: Date.now(),
    });
  };

  const handleToggleWorshipFlag = (
    field:
      | 'quranWirdDone'
      | 'quranHifzDone'
      | 'quranReviewDone'
      | 'morningAzkarDone'
      | 'eveningAzkarDone'
      | 'restBreakTaken',
    labelAr: string
  ) => {
    const nextVal = !worshipProgress[field];
    if (nextVal) {
      playPopSound();
    } else {
      playNavSound();
    }
    const nextPages =
      field === 'quranWirdDone'
        ? nextVal
          ? Math.max(worshipProgress.quranPagesRead, companionProfile.worshipGoals.dailyQuranPages)
          : 0
        : worshipProgress.quranPagesRead;
    dispatchStoreMutation({
      type: 'UPDATE_WORSHIP_PROGRESS',
      dateKey: locationClock.dateKey,
      patch: { [field]: nextVal, quranPagesRead: nextPages },
      nowMs: Date.now(),
    });
    if (nextVal) {
      const evType =
        field === 'quranWirdDone' || field === 'quranHifzDone' || field === 'quranReviewDone'
          ? 'quran_done'
          : 'habit_done';
      triggerReaction(evType, labelAr);
    }
  };

  // Phase 3 Worship & Spirituality Center handlers are dispatched directly inside WorshipCenterView.

  const handleSetProposalDecision = (
    proposalId: string,
    decision: ProposalDecisionStatus,
    editedTime?: string
  ) => {
    const nowMs = Date.now();
    dispatchStoreMutation({
      type: 'SET_PROPOSAL_DECISION',
      dateKey: locationClock.dateKey,
      proposalId,
      decision: {
        decision,
        editedTime: editedTime ?? proposalDecisions[proposalId]?.editedTime,
      },
      nowMs,
    });
    if (editedTime) {
      const mins = parseTime24ToMinutes(editedTime);
      if (mins !== null) {
        const slot = getTimeSlotForMinutes(mins);
        dispatchStoreMutation({
          type: 'UPDATE_MEMORY',
          patch: {
            editedSlotsCountDelta: 1,
            slotScoreDeltas: { [slot]: 1 },
          },
          nowMs: nowMs + 1,
        });
      }
    }
    setPlanApprovedOverride(false);
  };

  const handleApproveCompanionPlan = (options: {
    applyProposedNewTasks: boolean;
    applyTimeSuggestions: boolean;
  }) => {
    const updatedTasks = applyApprovedPlanToTasks(tasks, companionResult.plan, {
      ...options,
      todayDateKey: locationClock.dateKey,
    });
    const existingById = new Map(tasks.map((t) => [t.id, t]));
    const taskPatches = updatedTasks
      .filter((t) => {
        const prev = existingById.get(t.id);
        return prev && (prev.targetTime !== t.targetTime || prev.dueDate !== t.dueDate);
      })
      .map((t) => ({ id: t.id, dueDate: t.dueDate, targetTime: t.targetTime }));
    const newTasks: UnifiedTask[] = updatedTasks
      .filter((t) => !existingById.has(t.id))
      .map((t) => ({
        ...t,
        origin: 'standalone',
        postponeCount: 0,
      }));

    dispatchStoreMutation({
      type: 'APPLY_APPROVED_DAILY_PLAN',
      dateKey: locationClock.dateKey,
      plan: {
        ...companionResult.plan,
        approved: true,
      },
      taskPatches,
      newTasks,
      memoryPatch: {
        acceptedPlansCountDelta: 1,
        lastCircumstance: companionCircumstance,
      },
      nowMs: Date.now(),
    });
    setTaskTimeOverrides({});
    setPlanApprovedOverride(true);
  };

  const handleMovePlanBlockTime = (
    _blockId: string,
    sourceTaskId: string | undefined,
    newStartTime: string
  ) => {
    if (!sourceTaskId) return;
    setTaskTimeOverrides((prev) => ({ ...prev, [sourceTaskId]: newStartTime }));
    setPlanApprovedOverride(false);
    const mins = parseTime24ToMinutes(newStartTime);
    if (mins !== null) {
      const slot = getTimeSlotForMinutes(mins);
      dispatchStoreMutation({
        type: 'UPDATE_MEMORY',
        patch: {
          editedSlotsCountDelta: 1,
          slotScoreDeltas: { [slot]: 1 },
        },
        nowMs: Date.now(),
      });
    }
  };

  const handleCompanionPromptAction = (prompt: FollowUpPrompt) => {
    if (prompt.kind === 'overdue_task' && prompt.targetTaskId) {
      handleToggleTask(prompt.targetTaskId);
      dispatchStoreMutation({
        type: 'DISMISS_CHECKIN',
        dateKey: locationClock.dateKey,
        checkInId: prompt.id,
        nowMs: Date.now(),
      });
      return;
    }
    if (prompt.kind === 'pending_prayer' && prompt.targetPrayerId) {
      handleTogglePrayer(prompt.targetPrayerId);
      dispatchStoreMutation({
        type: 'DISMISS_CHECKIN',
        dateKey: locationClock.dateKey,
        checkInId: prompt.id,
        nowMs: Date.now(),
      });
      return;
    }
    if (prompt.kind === 'conflict') {
      setActiveTab('planning');
    }
  };

  const handleSnoozeCompanionPrompts = () => {
    const oneHourMs = 60 * 60 * 1000;
    dispatchStoreMutation({
      type: 'UPDATE_PROFILE',
      patch: {
        reminderPrefs: {
          snoozedUntilMs: Date.now() + oneHourMs,
        },
      },
      nowMs: Date.now(),
    });
  };

  const handleDismissCompanionPrompt = (promptId: string) => {
    dispatchStoreMutation({
      type: 'DISMISS_CHECKIN',
      dateKey: locationClock.dateKey,
      checkInId: promptId,
      nowMs: Date.now(),
    });
  };

  const handleChangeTone = (tone: CompanionTone) => {
    dispatchStoreMutation({
      type: 'UPDATE_PROFILE',
      patch: { companionTone: tone },
      nowMs: Date.now(),
    });
  };

  const handleApproveGoalPlan = (goal: GoalPlan, goalTasks: UnifiedTask[]) => {
    dispatchStoreMutation({
      type: 'APPROVE_GOAL_PLAN',
      goal,
      tasks: goalTasks,
      dateKey: locationClock.dateKey,
      nowMs: Date.now(),
    });
  };

  const handleProposeRecoveryPlan = (recoveryPlan: RecoveryPlan) => {
    dispatchStoreMutation({
      type: 'PROPOSE_RECOVERY_PLAN',
      recoveryPlan,
      dateKey: locationClock.dateKey,
      nowMs: Date.now(),
    });
  };

  const handleApproveRecoveryPlan = (recoveryPlanId: string) => {
    dispatchStoreMutation({
      type: 'APPROVE_RECOVERY_PLAN',
      recoveryPlanId,
      dateKey: locationClock.dateKey,
      nowMs: Date.now(),
    });
  };

  const handleApplyRecoveryPlan = (recoveryPlanId: string) => {
    dispatchStoreMutation({
      type: 'APPLY_RECOVERY_PLAN',
      recoveryPlanId,
      dateKey: locationClock.dateKey,
      nowMs: Date.now(),
    });
  };

  const handleRejectRecoveryPlan = (recoveryPlanId: string) => {
    dispatchStoreMutation({
      type: 'REJECT_RECOVERY_PLAN',
      recoveryPlanId,
      dateKey: locationClock.dateKey,
      nowMs: Date.now(),
    });
  };

  const handleSelectTab = (tab: AppTab) => {
    playNavSound();
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navItems: Array<{ id: AppTab; label: string; fullLabel: string; Icon: typeof Home }> = [
    { id: 'home', label: t.nav.home, fullLabel: t.nav.homeFull, Icon: Home },
    { id: 'planning', label: t.nav.planning, fullLabel: t.nav.planningFull, Icon: Compass },
    { id: 'worship', label: t.nav.worship, fullLabel: t.nav.worshipFull, Icon: MoonStar },
    { id: 'zad', label: t.nav.zad, fullLabel: t.nav.zadFull, Icon: BookOpenCheck },
  ];

  const completedPrayersCount = useMemo(
    () => Object.values(completedPrayers).filter(Boolean).length,
    [completedPrayers]
  );
  const completedRawatibCount = useMemo(
    () => Object.values(completedRawatib).filter(Boolean).length,
    [completedRawatib]
  );
  const activeGoalsCount = useMemo(() => Object.keys(storeState.goals).length, [storeState.goals]);
  const delayedTasksCount = useMemo(
    () =>
      tasks.filter(
        (task) =>
          !task.completed &&
          ((task.dueDate && task.dueDate < locationClock.dateKey) || (task.postponeCount ?? 0) >= 2)
      ).length,
    [tasks, locationClock.dateKey]
  );

  const playingAyahId = playingMedia?.kind === 'quran' ? playingMedia.id : null;
  const isPlayingDailyVerse = playingAyahId === currentDailyVerse.id;
  const showBackgroundMiniBar =
    playingMedia !== null &&
    (playingMedia.kind === 'ibtihal' || playingMedia.kind === 'asma') &&
    !(activeTab === 'worship' && worshipSection === 'spiritual');

  // Surface a pending prayer entry prompt in dashboard if notification triggered OR a prayer entered >=15m ago unconfirmed
  const dashboardCheckIn =
    activePrayerCheckIn ??
    (companionResult.followUp.pendingPrayers.length > 0 &&
    !dismissedCheckIns.includes(
      `prompt-prayer-${locationClock.dateKey}-${
        companionResult.followUp.pendingPrayers[
          companionResult.followUp.pendingPrayers.length - 1
        ].id
      }`
    ) &&
    Date.now() >=
      (prayerCheckInSnoozeUntilMs[
        companionResult.followUp.pendingPrayers[
          companionResult.followUp.pendingPrayers.length - 1
        ].id as PrayerId
      ] ?? 0)
      ? companionResult.followUp.pendingPrayers[
          companionResult.followUp.pendingPrayers.length - 1
        ]
      : null);

  return (
    <div dir={t.dir} className="min-h-dvh pb-36 md:pb-44">
      <SplashScreen />

      {/* Bright Sky-Navy Header with DAYFLOW Sun + Checkmark Emblem */}
      <header className="sticky top-0 z-30 bg-[#0F2C59] pt-[env(safe-area-inset-top)] text-white shadow-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-3 sm:gap-5 sm:px-6">
          <button
            type="button"
            onClick={() => handleSelectTab('home')}
            className="inline-flex shrink-0 items-center gap-2 rounded-lg whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FDB813]"
          >
            <DayFlowLogoMark size="sm" />
            <span dir="ltr" className="text-lg font-extrabold tracking-wider text-white">
              DAY<span className="text-[#FDB813]">FLOW</span>
            </span>
          </button>

          <nav
            aria-label={lang === 'en' ? 'Primary Navigation' : 'التنقل الرئيسي'}
            className="hidden items-center gap-6 text-sm font-semibold md:flex"
          >
            {navItems.map(({ id, label }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleSelectTab(id)}
                  className={`shrink-0 whitespace-nowrap rounded-md px-1.5 py-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FDB813] ${
                    active ? 'text-[#FDB813]' : 'text-sky-100/85 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <PwaInstallHeaderButton
              visible={pwaInstall.canPromptInstall}
              lang={lang}
              onClick={() => {
                playNavSound();
                void pwaInstall.promptInstall();
              }}
            />

            <button
              type="button"
              data-testid="language-toggle"
              onClick={() => {
                playNavSound();
                setLang((prev) => (prev === 'ar' ? 'en' : 'ar'));
              }}
              aria-label={lang === 'ar' ? 'Switch to English LTR' : 'التبديل إلى العربية RTL'}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl border border-white/20 bg-white/10 px-2.5 text-xs font-bold text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FDB813]"
            >
              <Globe className="h-3.5 w-3.5 text-[#FDB813]" aria-hidden="true" />
              <span>{t.header.langToggleLabel}</span>
            </button>

            <GlobalQuranHeaderTrigger controller={quranPlayer} />

            <button
              type="button"
              onClick={() => {
                playNavSound();
                setIsAddModalOpen(true);
              }}
              className="inline-flex min-h-[40px] shrink-0 whitespace-nowrap items-center gap-1.5 rounded-xl bg-[#FDB813] px-3 text-xs font-bold text-[#0F2C59] transition-transform duration-150 hover:bg-[#FDE047] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:px-4 sm:text-sm"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
              <span>{t.header.addTask}</span>
            </button>
          </div>
        </div>

      </header>

      {/* DAYFLOW Welcome Section */}
      <section
        dir={t.dir}
        className="mx-auto mt-5 max-w-6xl overflow-hidden rounded-3xl border border-sky-200/60 bg-gradient-to-br from-[#0F2C59] via-[#164477] to-[#0F2C59] px-5 py-9 text-center shadow-lg sm:px-8 sm:py-12"
      >
        <div className="flex flex-col items-center">
          <DayFlowLogoMark size="md" className="animate-sun-pulse" />

          <h1 className="mt-3 text-3xl font-extrabold tracking-wide text-white sm:text-4xl">
            DAYFLOW
          </h1>

          <p className="mt-2 text-sm font-bold text-[#FDB813] sm:text-base">
            {lang === 'en'
              ? 'An organized life, with a better balance'
              : 'حياة منظمة .. بتوازن أروع'}
          </p>

          <h2 className="mt-6 text-xl font-bold text-white sm:text-2xl">
            {greetingInfo.greeting}
          </h2>

          <p className="mt-2 max-w-xl text-sm leading-7 text-sky-100 sm:text-base">
            {greetingInfo.subtitle}
          </p>

         
          <div className="mt-6">
            <PwaInstallHeaderButton
              visible={pwaInstall.canPromptInstall}
              lang={lang}
              onClick={() => {
                playNavSound();
                void pwaInstall.promptInstall();
              }}
            />
          </div>

        </div>
      </section>

      {/* Main Responsive Content */}
      <main id="top" className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 lg:pt-8">

        <PwaOfflineBanner isOnline={isOnline} lang={lang} />
        {persistenceError && (
          <div
            role="alert"
            data-testid="persistence-error-banner"
            className="dayflow-card-warm mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-300/80 bg-rose-50/90 px-4 py-3.5"
          >
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-rose-900">
                {persistenceError.persistedUnreadable
                  ? 'تعذر التحقق من سلامة البيانات المحفوظة'
                  : 'لم يتم حفظ آخر تعديل'}
              </p>
              <p className="mt-0.5 text-xs text-rose-800">{persistenceError.messageAr}</p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={handleReloadPersistedStore}
                className="min-h-[38px] rounded-xl bg-[#0F2C59] px-3 text-xs font-bold text-white hover:bg-[#173D7A]"
              >
                إعادة قراءة المحفوظ
              </button>
              <button
                type="button"
                onClick={() => setPersistenceError(null)}
                aria-label="إغلاق تنبيه الحفظ"
                className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl text-rose-700 hover:bg-rose-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {activeAlert && (
          <div
            role="status"
            data-testid="countdown-alert-banner"
            className="dayflow-card-warm mb-6 flex items-center justify-between gap-4 rounded-2xl px-4 py-3.5"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#FDB813]/40 bg-amber-50 text-[#B45309]">
                <BellRing className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-bold text-[#0F2C59]">{activeAlert.titleAr}</p>
                <p className="text-xs text-slate-600">{activeAlert.subtitleAr}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                playNavSound();
                setActiveAlert(null);
              }}
              aria-label="إغلاق التنبيه"
              className="flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#0F2C59] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {showBackgroundMiniBar && playingMedia && (
          <div
            role="region"
            aria-label="مشغل الصوت في الخلفية"
            data-testid="background-audio-bar"
            className="dayflow-card-warm mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span
                aria-hidden="true"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-[#B45309]"
              >
                <AudioLines className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-[#0F2C59]">{playingMedia.titleAr}</p>
                <p className="truncate text-xs text-slate-600">
                  يعمل في الخلفية · {playingMedia.subtitleAr}
                  {trackTiming.duration > 0 && (
                    <span dir="ltr" className="mr-1.5 tabular-nums font-semibold text-[#B45309]">
                      {' '}
                      · {formatAudioTime(trackTiming.currentTime)} /{' '}
                      {formatAudioTime(trackTiming.duration)}
                    </span>
                  )}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {playingMedia.kind === 'ibtihal' && (
                <button
                  type="button"
                  data-testid="background-audio-next"
                  onClick={handleNextBackgroundIbtihal}
                  aria-label="الابتهال التالي"
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-amber-200 bg-white px-3 text-xs font-bold text-[#0F2C59] hover:bg-amber-50"
                >
                  <span>التالي</span>
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setWorshipSection('spiritual');
                  handleSelectTab('worship');
                }}
                className="min-h-[38px] rounded-xl border border-amber-200 bg-white px-3 text-xs font-bold text-[#0F2C59] hover:bg-amber-50"
              >
                فتح المشغل
              </button>
              <button
                type="button"
                data-testid="background-audio-stop"
                onClick={handleStopBackgroundMedia}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#0F2C59] px-3 text-xs font-bold text-white hover:bg-[#173D7A]"
              >
                <Pause className="h-3.5 w-3.5 fill-current text-[#FDB813]" aria-hidden="true" />
                <span>إيقاف</span>
              </button>
            </div>
          </div>
        )}

        {activeTab === 'home' && (
          <div>
            {/* Unified Home Quick-Integration Hub: Above-the-fold bridge to Worship Center, Global Quran & Goals/Recovery */}
            <section
              aria-label={t.hub.worshipTitle}
              data-testid="home-integration-hub"
              className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-3"
            >
              {/* Card 1: Worship & Spirituality Center Deep-Links */}
              <article className="dayflow-card flex flex-col justify-between rounded-3xl p-4 sm:p-5">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#10B981]">
                        <Sparkles className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div>
                        <h2 className="text-sm font-extrabold text-[#0F2C59]">
                          {t.hub.worshipTitle}
                        </h2>
                        <p className="text-[11px] font-semibold text-slate-500 tabular-nums">
                          {completedPrayersCount}/5 {lang === 'en' ? 'prayers' : 'فروض'} ·{' '}
                          {completedRawatibCount}/5 {lang === 'en' ? 'rawatib' : 'رواتب'}
                        </p>
                      </div>
                    </div>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">
                    {t.hub.worshipDesc}
                  </p>
                </div>

                <div className="mt-3.5 space-y-2">
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'azkar' as const, label: t.hub.quickShortcuts.azkar },
                        { id: 'tasbih' as const, label: t.hub.quickShortcuts.tasbih },
                        { id: 'qiyam' as const, label: t.hub.quickShortcuts.qiyam },
                        { id: 'quran' as const, label: t.hub.quickShortcuts.quranPlans },
                        { id: 'spiritual' as const, label: t.hub.quickShortcuts.spiritual },
                      ]
                    ).map((shortcut) => (
                      <button
                        key={shortcut.id}
                        type="button"
                        data-testid={`home-worship-shortcut-${shortcut.id}`}
                        onClick={() => {
                          setWorshipSection(shortcut.id);
                          handleSelectTab('worship');
                        }}
                        className="min-h-[34px] rounded-xl border border-slate-200 bg-[#F4F7FA] px-2.5 text-[11px] font-bold text-[#0F2C59] transition-colors hover:border-[#10B981]/50 hover:bg-emerald-50"
                      >
                        {shortcut.label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    data-testid="home-open-worship-btn"
                    onClick={() => {
                      setWorshipSection('dashboard');
                      handleSelectTab('worship');
                    }}
                    className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#0F2C59] px-3 text-xs font-bold text-white hover:bg-[#173D7A]"
                  >
                    <MoonStar className="h-3.5 w-3.5 text-[#FDB813]" aria-hidden="true" />
                    <span>{t.hub.openWorship}</span>
                  </button>
                </div>
              </article>

              {/* Card 2: Global Quran Player Instant Launch */}
              <article className="dayflow-card-warm flex flex-col justify-between rounded-3xl p-4 sm:p-5">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-[#B45309]">
                        <BookOpen className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <h2 className="text-sm font-extrabold text-[#0F2C59]">{t.hub.quranTitle}</h2>
                        <p className="truncate text-[11px] font-bold text-[#B45309]">
                          {lang === 'en'
                            ? `Surah ${quranPlayer.selectedSurah.nameAr} · ${quranPlayer.selectedReciter.nameAr}`
                            : `سورة ${quranPlayer.selectedSurah.nameAr} · ${quranPlayer.selectedReciter.nameAr}`}
                        </p>
                      </div>
                    </div>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">
                    {t.hub.quranDesc}
                  </p>
                </div>

                <div className="mt-3.5 flex flex-wrap gap-2">
                  <button
                    type="button"
                    data-testid="home-quran-play-btn"
                    onClick={quranPlayer.handleTogglePlayPause}
                    className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0F2C59] px-3 text-xs font-bold text-white hover:bg-[#173D7A]"
                  >
                    {quranPlayer.status === 'playing' || quranPlayer.status === 'buffering' ? (
                      <>
                        <Pause className="h-3.5 w-3.5 fill-current text-[#FDB813]" aria-hidden="true" />
                        <span>{t.hub.pauseSurah}</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5 fill-current text-[#FDB813]" aria-hidden="true" />
                        <span>
                          {quranPlayer.status === 'paused' ? t.hub.resumeSurah : t.hub.playSurahNow}
                        </span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    data-testid="home-quran-drawer-btn"
                    onClick={quranPlayer.openDrawer}
                    className="min-h-[38px] rounded-xl border border-amber-200 bg-white px-3 text-xs font-bold text-[#0F2C59] hover:bg-amber-50"
                  >
                    {t.hub.openQuranDrawer}
                  </button>
                </div>
              </article>

              {/* Card 3: Active Goals & Execution Recovery Bridge */}
              <article className="dayflow-card flex flex-col justify-between rounded-3xl p-4 sm:p-5">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-[#0F2C59]">
                        <Target className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div>
                        <h2 className="text-sm font-extrabold text-[#0F2C59]">{t.hub.goalsTitle}</h2>
                        <p className="text-[11px] font-semibold text-slate-500 tabular-nums">
                          {activeGoalsCount} {lang === 'en' ? 'goals' : 'أهداف'} ·{' '}
                          <span className={delayedTasksCount > 0 ? 'font-bold text-[#B45309]' : ''}>
                            {delayedTasksCount} {lang === 'en' ? 'delayed' : 'متأخرة'}
                          </span>
                        </p>
                      </div>
                    </div>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">
                    {t.hub.goalsDesc}
                  </p>
                </div>

                <div className="mt-3.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    data-testid="home-open-goals-btn"
                    onClick={() => {
                      setPlanningSubTab('goals');
                      handleSelectTab('planning');
                    }}
                    className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-[#F4F7FA] px-2.5 text-xs font-bold text-[#0F2C59] hover:bg-sky-50"
                  >
                    <Target className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                    <span>{t.hub.openGoals}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="home-open-recovery-btn"
                    onClick={() => {
                      setZadSubTab('recovery');
                      handleSelectTab('zad');
                    }}
                    className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-bold ${
                      delayedTasksCount > 0
                        ? 'border-amber-200 bg-amber-50 text-[#B45309] hover:bg-amber-100'
                        : 'border-slate-200 bg-[#F4F7FA] text-[#0F2C59] hover:bg-sky-50'
                    }`}
                  >
                    <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t.hub.openRecovery}</span>
                  </button>
                </div>
              </article>
            </section>

            {/* Unified Actionable Daily Dashboard */}
            <DailyDashboardHero
              dateKey={locationClock.dateKey}
              arabicDateLabel={arabicDateLabel}
              locationNameAr={locationMeta.displayNameAr}
              clockFormatted={locationTimeFormatted}
              greetingInfo={greetingInfo}
              nextPrayer={nextPrayer}
              prayers={prayers}
              completedPrayers={completedPrayers}
              completedRawatib={completedRawatib}
              tasks={tasks}
              worshipProgress={worshipProgress}
              profile={companionProfile}
              followUp={companionResult.followUp}
              latestReaction={latestReaction}
              activePrayerCheckIn={dashboardCheckIn}
              onConfirmPrayerCheckIn={handleConfirmPrayerCheckIn}
              onDelayPrayerCheckInSoon={handleDelayPrayerCheckInSoon}
              onSnoozePrayerCheckIn={handleSnoozePrayerCheckIn}
              onSkipPrayerCheckIn={handleSkipPrayerCheckIn}
              onTogglePrayer={handleTogglePrayer}
              onToggleTask={handleToggleTask}
              onStartTaskNow={handleStartTaskNow}
              onDeferTaskLaterToday={handleDeferTaskLaterToday}
              onMoveTaskToTomorrow={handleMoveTaskToTomorrow}
              onCancelTask={handleDeleteTask}
              onToggleWorshipFlag={handleToggleWorshipFlag}
              onChangeTone={handleChangeTone}
              onOpenCompanion={() => handleSelectTab('planning')}
            />

            <SmartRecommendationCard
              egyptHours={locationClock.hours}
              impactStats={impactStats}
              followUp={companionResult.followUp}
              planApproved={planApproved}
              onOpenCompanion={() => handleSelectTab('planning')}
              onHandlePromptAction={handleCompanionPromptAction}
              onSnoozePrompts={handleSnoozeCompanionPrompts}
            />

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
              {/* Right Column in RTL (GlowingOrb + Future Impact) */}
              <div className="space-y-6 lg:col-span-5">
                <div id="companion-section">
                  <GlowingOrb
                    greetingInfo={greetingInfo}
                    currentVerse={currentDailyVerse}
                    selectedReciterId={ayahReciterId}
                    onChangeReciter={handleChangeReciter}
                    isPlayingVerse={isPlayingDailyVerse}
                    onTogglePlayVerse={handleToggleQuranAyah}
                    onNextVerse={() => {
                      if (playingMedia?.kind === 'quran') {
                        soundEngine.stopTrack();
                        playingQuranVerseRef.current = null;
                        setPlayingMedia(null);
                      }
                      setVerseOffset((i) => i + 1);
                    }}
                    onRandomVerse={() => {
                      if (playingMedia?.kind === 'quran') {
                        soundEngine.stopTrack();
                        playingQuranVerseRef.current = null;
                        setPlayingMedia(null);
                      }
                      setVerseOffset((i) => getRandomVerseOffset(i, QURAN_VERSES.length));
                    }}
                    arabicDateLabel={arabicDateLabel}
                    egyptTimeFormatted={locationTimeFormatted}
                    cityNameAr={locationMeta.displayNameAr}
                  />
                </div>

                <FutureImpactBar stats={impactStats} />
              </div>

              {/* Left Column in RTL (Prayer Times & Daily Tasks) */}
              <div className="space-y-6 lg:col-span-7">
                <PrayerTimesCard
                  location={locationConfig}
                  methodId={calcMethodId}
                  asrMethod={asrMethod}
                  onSelectCity={handleSelectCity}
                  onRequestGpsLocation={handleRequestGpsLocation}
                  gpsLoading={gpsLoading}
                  gpsError={gpsError}
                  onChangeMethod={(m) => {
                    playNavSound();
                    dispatchStoreMutation({
                      type: 'UPDATE_PREFERENCES',
                      patch: { calcMethod: m },
                      nowMs: Date.now(),
                    });
                  }}
                  onChangeAsrMethod={(m) => {
                    playNavSound();
                    dispatchStoreMutation({
                      type: 'UPDATE_PREFERENCES',
                      patch: { asrMethod: m },
                      nowMs: Date.now(),
                    });
                  }}
                  prayers={prayers}
                  nextPrayer={nextPrayer}
                  completedPrayers={completedPrayers}
                  onTogglePrayer={handleTogglePrayer}
                  playingAdhanPrayerId={playingAdhanPrayerId}
                  onToggleAdhan={handleToggleAdhan}
                  notifSettings={notifSettings}
                  onUpdateNotifSettings={(updater) => {
                    const nextSettings =
                      typeof updater === 'function' ? updater(notifSettings) : updater;
                    const notifPatch: NonNullable<PreferencesPatchV2['notifications']> = {};
                    const simpleKeys = [
                      'soundEnabled',
                      'vibrationEnabled',
                      'visualBannerEnabled',
                      'browserNotificationsEnabled',
                      'preReminderMinutes',
                      'postPrayerFollowUpEnabled',
                      'postPrayerDelayMinutes',
                      'respectQuietHours',
                      'quietStart',
                      'quietEnd',
                    ] as const;
                    for (const key of simpleKeys) {
                      if (nextSettings[key] !== notifSettings[key]) {
                        (notifPatch as Record<string, unknown>)[key] = nextSettings[key];
                      }
                    }
                    const prayerChanges: Partial<Record<PrayerId, boolean>> = {};
                    let hasPrayerChange = false;
                    for (const pId of ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as PrayerId[]) {
                      if (nextSettings.perPrayerEnabled[pId] !== notifSettings.perPrayerEnabled[pId]) {
                        prayerChanges[pId] = nextSettings.perPrayerEnabled[pId];
                        hasPrayerChange = true;
                      }
                    }
                    if (hasPrayerChange) {
                      notifPatch.perPrayerEnabled = prayerChanges;
                    }
                    dispatchStoreMutation({
                      type: 'UPDATE_PREFERENCES',
                      patch: { notifications: notifPatch },
                      nowMs: Date.now(),
                    });
                  }}
                  notifCapabilities={notifCapabilities}
                  onRequestBrowserPermission={handleRequestBrowserPermission}
                  onTestAlert={handleTestPrayerAlert}
                />

                <TaskListSection
                  todayDateKey={locationClock.dateKey}
                  tasks={tasks}
                  onQuickAddTask={handleQuickAddTask}
                  onOpenDetailedModal={() => setIsAddModalOpen(true)}
                  onToggleTask={handleToggleTask}
                  onToggleInProgress={handleToggleInProgress}
                  onMoveTaskToTomorrow={handleMoveTaskToTomorrow}
                  onMoveTaskToToday={handleMoveTaskToToday}
                  onDeleteTask={handleDeleteTask}
                />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'planning' && (
          <SmartCompanionView
            profile={companionProfile}
            memory={companionMemory}
            plan={companionResult.plan}
            followUp={companionResult.followUp}
            providerStatus={companionResult.providerStatus}
            circumstance={companionCircumstance}
            proposalDecisions={proposalDecisions}
            todayDateKey={locationClock.dateKey}
            lang={lang}
            activeSubTab={planningSubTab}
            onChangeSubTab={setPlanningSubTab}
            goals={storeState.goals}
            originalPlanSnapshots={storeState.originalPlanSnapshots}
            tasksById={storeState.tasksById}
            onApproveGoalPlan={handleApproveGoalPlan}
            onChangeCircumstance={(next) => {
              setCompanionCircumstance(next);
              setPlanApprovedOverride(false);
            }}
            onRegeneratePlan={() => {
              setPlanApprovedOverride(false);
              setPlanVersion((v) => v + 1);
            }}
            onApprovePlan={handleApproveCompanionPlan}
            onSetProposalDecision={handleSetProposalDecision}
            onMoveBlockTime={handleMovePlanBlockTime}
            onDeferTask={handleDeferTaskLaterToday}
            onMoveTaskToTomorrow={handleMoveTaskToTomorrow}
            onMoveTaskToToday={handleMoveTaskToToday}
            onToggleTask={handleToggleTask}
            onHandlePromptAction={handleCompanionPromptAction}
            onSnoozePrompts={handleSnoozeCompanionPrompts}
            onDismissPrompt={handleDismissCompanionPrompt}
            onUpdateProfile={(updater) => {
              const nextProfile =
                typeof updater === 'function' ? updater(companionProfile) : updater;
              const patch: CompanionProfilePatch = {};
              const topKeys = [
                'wakeTime',
                'sleepTime',
                'energyPeak',
                'companionTone',
                'maxDeepTasksPerDay',
                'restMinutesPerBlock',
                'workWindows',
                'recurringCommitments',
                'dailyGoals',
                'weeklyGoals',
                'setupStepCompleted',
              ] as const;
              for (const k of topKeys) {
                if (JSON.stringify(nextProfile[k]) !== JSON.stringify(companionProfile[k])) {
                  (patch as Record<string, unknown>)[k] = nextProfile[k];
                }
              }
              const worshipPatch: Partial<CompanionProfile['worshipGoals']> = {};
              let hasWorshipDiff = false;
              for (const wk of Object.keys(nextProfile.worshipGoals) as Array<
                keyof CompanionProfile['worshipGoals']
              >) {
                if (nextProfile.worshipGoals[wk] !== companionProfile.worshipGoals[wk]) {
                  (worshipPatch as Record<string, unknown>)[wk] = nextProfile.worshipGoals[wk];
                  hasWorshipDiff = true;
                }
              }
              if (hasWorshipDiff) patch.worshipGoals = worshipPatch;

              const reminderPatch: Partial<CompanionProfile['reminderPrefs']> = {};
              let hasRemDiff = false;
              for (const rk of Object.keys(nextProfile.reminderPrefs) as Array<
                keyof CompanionProfile['reminderPrefs']
              >) {
                if (nextProfile.reminderPrefs[rk] !== companionProfile.reminderPrefs[rk]) {
                  (reminderPatch as Record<string, unknown>)[rk] = nextProfile.reminderPrefs[rk];
                  hasRemDiff = true;
                }
              }
              if (hasRemDiff) patch.reminderPrefs = reminderPatch;

              dispatchStoreMutation({
                type: 'UPDATE_PROFILE',
                patch,
                nowMs: Date.now(),
              });
              setPlanApprovedOverride(false);
            }}
            onResetOverrides={() => setTaskTimeOverrides({})}
          />
        )}

        {activeTab === 'worship' && (
          <WorshipCenterView
            storeState={storeState}
            locationClock={locationClock}
            todayPrayers={prayers}
            nextPrayer={nextPrayer}
            fastingInfo={fastingInfo}
            activeSection={worshipSection}
            onChangeSection={setWorshipSection}
            onDispatchMutation={dispatchStoreMutation}
            onPrayerChangedHook={(_dateKey, prayerId, completed) => {
              if (activePrayerCheckIn?.prayerId === prayerId && completed) {
                setActivePrayerCheckIn(null);
              }
              if (completed) {
                const pName = prayers.find((p) => p.id === prayerId)?.nameAr ?? 'الصلاة';
                const nextState = { ...completedPrayers, [prayerId]: true };
                triggerReaction('prayer_confirmed', `صلاة ${pName}`, tasks, nextState);
              }
            }}
            globalQuranStatus={quranPlayer.status}
            globalQuranSurahNumber={quranPlayer.selectedSurah.number}
            onOpenGlobalQuran={() => quranPlayer.openDrawer()}
            onPlaySurahInGlobalPlayer={(surahNum) => quranPlayer.handlePlaySurah(surahNum)}
            playingMedia={playingMedia}
            trackTiming={trackTiming}
            spiritualAudioError={spiritualAudioError}
            onClearSpiritualAudioError={() => setSpiritualAudioError(null)}
            onSeekTrack={handleSeekTrack}
            onToggleIbtihal={handleToggleIbtihal}
            onToggleAsmaVoice={handleToggleAsmaVoice}
          />
        )}

        {activeTab === 'zad' && (
          <ZadAlYawmView
            dateKey={locationClock.dateKey}
            selectedReciterId={ayahReciterId}
            onChangeReciter={handleChangeReciter}
            playingAyahId={playingAyahId}
            onTogglePlayVerse={handleToggleQuranAyah}
            lang={lang}
            activeSubTab={zadSubTab}
            onChangeSubTab={setZadSubTab}
            tasksById={storeState.tasksById}
            goals={storeState.goals}
            originalPlanSnapshots={storeState.originalPlanSnapshots}
            recoveryPlans={storeState.recoveryPlans}
            executionHistory={storeState.executionHistory}
            onProposeRecoveryPlan={handleProposeRecoveryPlan}
            onApproveRecoveryPlan={handleApproveRecoveryPlan}
            onApplyRecoveryPlan={handleApplyRecoveryPlan}
            onRejectRecoveryPlan={handleRejectRecoveryPlan}
            onRescheduleTaskToday={handleMoveTaskToToday}
            storeState={storeState}
            onDispatchMutation={dispatchStoreMutation}
            onOpenTasks={() => handleSelectTab('home')}
            onOpenWorshipSection={(section) => {
              setWorshipSection(section);
              handleSelectTab('worship');
            }}
          />
        )}
      </main>

      {/* Persistent Docked Global Quran Mini-Player across all 4 pages */}
      <GlobalQuranMiniBar controller={quranPlayer} lang={lang} />

      {/* Sleek Light-Mode Four-Page Bottom Navigation Bar */}
      <nav
        aria-label={lang === 'en' ? 'Bottom Navigation' : 'شريط التنقل السفلي'}
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200/90 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:bottom-5 md:left-1/2 md:right-auto md:-translate-x-1/2 md:rounded-2xl md:border md:border-slate-200 md:bg-white/95 md:px-2 md:pb-0 md:shadow-[0_14px_36px_-10px_rgba(15,44,89,0.16)]"
      >
        <div className="grid h-16 grid-cols-4 items-center md:h-[60px] md:min-w-[500px] md:gap-1">
          {navItems.map(({ id, label, fullLabel, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                data-testid={`bottom-nav-${id}`}
                onClick={() => handleSelectTab(id)}
                aria-label={fullLabel}
                aria-current={active ? 'page' : undefined}
                className={`relative flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl px-2 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59] md:flex-row md:gap-2 md:px-3 ${
                  active
                    ? 'text-[#0F2C59] md:bg-sky-50'
                    : 'text-slate-500 hover:text-[#0F2C59]'
                }`}
              >
                <Icon
                  className={`h-5 w-5 shrink-0 ${active ? 'text-[#10B981]' : ''}`}
                  aria-hidden="true"
                />
                <span className="whitespace-nowrap text-[11px] font-bold leading-none md:text-xs">
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Global Application-Wide Quran Player Drawer */}
      <GlobalQuranDrawer controller={quranPlayer} />

      {/* Safe Service Worker Update Toast (user-confirmed) */}
      <PwaUpdateToast
        needRefresh={pwaNeedRefresh}
        lang={lang}
        onConfirmUpdate={() => {
          setPwaNeedRefresh(false);
          void pwaUpdateFnRef.current?.(true);
        }}
        onDismiss={() => setPwaNeedRefresh(false)}
      />

      {/* iOS Safari Install Guide Dialog */}
      <PwaIosInstallDialog
        open={pwaInstall.showIOSGuide}
        lang={lang}
        onClose={() => pwaInstall.setShowIOSGuide(false)}
      />

      {/* Detailed Add Task Modal */}
      <AddTaskModal
        isOpen={isAddModalOpen}
        todayDateKey={locationClock.dateKey}
        onClose={() => setIsAddModalOpen(false)}
        onSaveTask={handleDetailedSaveTask}
      />
    </div>
  );
}
