import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AudioLines,
  BellRing,
  BookOpenCheck,
  ChevronLeft,
  CloudRain,
  Home,
  MoonStar,
  Pause,
  Plus,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AddTaskModal } from './components/AddTaskModal';
import { DayFlowLogoMark } from './components/DayFlowBrandArt';
import { FutureImpactBar } from './components/FutureImpactBar';
import { GlowingOrb } from './components/GlowingOrb';
import { PrayerTimesCard } from './components/PrayerTimesCard';
import { SmartRecommendationCard } from './components/SmartRecommendationCard';
import {
  ActiveSpiritualMedia,
  SpiritualAudioView,
  TrackTimingState,
} from './components/SpiritualAudioView';
import { SplashScreen } from './components/SplashScreen';
import { TaskListSection } from './components/TaskListSection';
import { WorshipAzkarView } from './components/WorshipAzkarView';
import { ZadAlYawmView } from './components/ZadAlYawmView';
import { getDailyIndexForDateKey } from './utils/dailyContentDb';
import {
  calculateFutureImpact,
  DailyTask,
  INITIAL_COMPLETED_PRAYERS,
  INITIAL_TASKS,
  TaskCategory,
  TaskPriority,
} from './utils/dayFlowLogic';
import {
  calculateEgyptPrayerTimes,
  EGYPT_CITIES,
  EgyptCityId,
  getEgyptUtcOffsetHours,
  getEgyptWallClockNow,
  getGreetingAndZikr,
  getNextPrayerInfo,
  PrayerId,
} from './utils/prayerTimes';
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
  unlockAudioImmediately,
} from './utils/soundEngine';
import {
  AsmaVoiceTrack,
  getAdjacentNaqshbandiTrack,
  NaqshbandiTrack,
} from './utils/spiritualAudioDb';
import { getFastingReminderInfo } from './utils/worshipData';

const STORAGE_KEYS = {
  city: 'dayflow_city_v1',
  reciter: 'dayflow_reciter_v1',
  tasks: 'dayflow_tasks_v1',
  prayersPrefix: 'dayflow_prayers_v1_',
  tasbih: 'dayflow_tasbih_v1',
  rawatibPrefix: 'dayflow_rawatib_v1_',
  memorizedAsma: 'dayflow_memorized_asma_v1',
};

type AppTab = 'home' | 'worship' | 'spiritual' | 'zad';

function loadStoredReciter(): string {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.reciter);
    if (saved && QURAN_RECITERS.some((r) => r.id === saved)) {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_RECITER_ID;
}

function loadStoredCity(): EgyptCityId {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.city);
    if (saved === 'cairo' || saved === 'suez') return saved;
  } catch {
    // Ignore storage errors
  }
  return 'cairo';
}

function loadStoredTasks(): DailyTask[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.tasks);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Ignore storage errors
  }
  return INITIAL_TASKS;
}

function loadStoredPrayers(dateKey: string): Record<PrayerId, boolean> {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.prayersPrefix + dateKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return { ...INITIAL_COMPLETED_PRAYERS, ...parsed };
      }
    }
  } catch {
    // Ignore storage errors
  }
  return INITIAL_COMPLETED_PRAYERS;
}

function loadStoredTasbih(): Record<string, number> {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.tasbih);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // Ignore storage errors
  }
  return {};
}

function loadStoredRawatib(dateKey: string): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.rawatibPrefix + dateKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // Ignore storage errors
  }
  return {};
}

function loadStoredMemorizedAsma(): number[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.memorizedAsma);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return Array.from(
          new Set(
            parsed.filter(
              (n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 99
            )
          )
        );
      }
    }
  } catch {
    // Ignore storage errors
  }
  return [];
}

export default function App() {
  const [now, setNow] = useState<Date>(() => new Date());
  const egyptClock = useMemo(() => getEgyptWallClockNow(now), [now]);

  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [cityId, setCityId] = useState<EgyptCityId>(loadStoredCity);
  const [selectedReciterId, setSelectedReciterId] = useState<string>(loadStoredReciter);
  const [tasks, setTasks] = useState<DailyTask[]>(loadStoredTasks);
  const [completedPrayers, setCompletedPrayers] = useState<Record<PrayerId, boolean>>(() =>
    loadStoredPrayers(getEgyptWallClockNow(new Date()).dateKey)
  );
  const [tasbihCounts, setTasbihCounts] = useState<Record<string, number>>(loadStoredTasbih);
  const [completedRawatib, setCompletedRawatib] = useState<Record<string, boolean>>(() =>
    loadStoredRawatib(getEgyptWallClockNow(new Date()).dateKey)
  );
  const [memorizedAsmaIds, setMemorizedAsmaIds] = useState<number[]>(loadStoredMemorizedAsma);
  const [verseOffset, setVerseOffset] = useState(0);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isAmbientPlaying, setIsAmbientPlaying] = useState(false);
  const [playingAdhanPrayerId, setPlayingAdhanPrayerId] = useState<PrayerId | null>(null);
  const [playingMedia, setPlayingMedia] = useState<ActiveSpiritualMedia | null>(null);
  const [trackTiming, setTrackTiming] = useState<TrackTimingState>({
    currentTime: 0,
    duration: 0,
    isBuffering: false,
  });
  const playingQuranVerseRef = useRef<QuranVerse | null>(null);
  const [activeAlert, setActiveAlert] = useState<AlertTriggerEvent | null>(null);
  const alertedKeysRef = useRef<Set<string>>(new Set());

  // Unlock AudioContext on first screen touch/click & tick every second
  useEffect(() => {
    const uninstallAudioUnlock = installGlobalAudioUnlock();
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

  // Persist city
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.city, cityId);
    } catch {
      // Ignore storage errors
    }
  }, [cityId]);

  // Persist selected Quran reciter
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.reciter, selectedReciterId);
    } catch {
      // Ignore storage errors
    }
  }, [selectedReciterId]);

  // Persist tasks
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.tasks, JSON.stringify(tasks));
    } catch {
      // Ignore storage errors
    }
  }, [tasks]);

  // Persist prayer completions per Egypt date
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEYS.prayersPrefix + egyptClock.dateKey,
        JSON.stringify(completedPrayers)
      );
    } catch {
      // Ignore storage errors
    }
  }, [completedPrayers, egyptClock.dateKey]);

  // Persist Tasbih counts
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.tasbih, JSON.stringify(tasbihCounts));
    } catch {
      // Ignore storage errors
    }
  }, [tasbihCounts]);

  // Persist Rawatib completions per Egypt date
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEYS.rawatibPrefix + egyptClock.dateKey,
        JSON.stringify(completedRawatib)
      );
    } catch {
      // Ignore storage errors
    }
  }, [completedRawatib, egyptClock.dateKey]);

  // Persist memorized Asma Al-Husna numbers
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.memorizedAsma, JSON.stringify(memorizedAsmaIds));
    } catch {
      // Ignore storage errors
    }
  }, [memorizedAsmaIds]);

  const prayers = useMemo(() => {
    const offset = getEgyptUtcOffsetHours(now);
    return calculateEgyptPrayerTimes(
      cityId,
      egyptClock.year,
      egyptClock.month,
      egyptClock.day,
      offset
    );
  }, [cityId, egyptClock.year, egyptClock.month, egyptClock.day, now]);

  const nextPrayer = useMemo(
    () => getNextPrayerInfo(prayers, egyptClock.totalSeconds),
    [prayers, egyptClock.totalSeconds]
  );

  const greetingInfo = useMemo(() => getGreetingAndZikr(egyptClock.hours), [egyptClock.hours]);

  const currentDailyVerse = useMemo(() => {
    const dailyStart = getDailyIndexForDateKey(egyptClock.dateKey, QURAN_VERSES.length);
    return QURAN_VERSES[(dailyStart + verseOffset) % QURAN_VERSES.length] ?? QURAN_VERSES[0];
  }, [egyptClock.dateKey, verseOffset]);

  const impactStats = useMemo(
    () => calculateFutureImpact(completedPrayers, tasks),
    [completedPrayers, tasks]
  );

  const fastingInfo = useMemo(
    () => getFastingReminderInfo(now),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [egyptClock.dateKey]
  );

  const totalTasbihCount = useMemo(
    () => Object.values(tasbihCounts).reduce((sum, n) => sum + n, 0),
    [tasbihCounts]
  );

  const arabicDateLabel = useMemo(() => {
    try {
      return new Intl.DateTimeFormat('ar-EG', {
        timeZone: 'Africa/Cairo',
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(now);
    } catch {
      return egyptClock.dateKey;
    }
  }, [now, egyptClock.dateKey]);

  const egyptTimeFormatted = useMemo(() => {
    const h24 = egyptClock.hours;
    const period = h24 >= 12 ? 'م' : 'ص';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${String(h12).padStart(2, '0')}:${String(egyptClock.minutes).padStart(2, '0')}:${String(
      egyptClock.seconds
    ).padStart(2, '0')} ${period}`;
  }, [egyptClock]);

  // Detect prayer or scheduled task countdown completion:
  // Prayer countdown end plays Adhan MP3; scheduled task plays bright notification chime.
  useEffect(() => {
    const due = detectDueAlerts({
      dateKey: egyptClock.dateKey,
      currentTotalSeconds: egyptClock.totalSeconds,
      prayers,
      tasks,
      alertedKeys: alertedKeysRef.current,
    });
    if (due.length > 0) {
      due.forEach((ev) => alertedKeysRef.current.add(ev.key));
      const first = due[0];
      setActiveAlert(first);
      if (first.type === 'prayer') {
        const prayerId = first.key.split(':')[2] as PrayerId | undefined;
        if (prayerId) {
          playingQuranVerseRef.current = null;
          setPlayingMedia(null);
          setPlayingAdhanPrayerId(prayerId);
          soundEngine.startAdhan(() => setPlayingAdhanPrayerId(null));
        } else {
          playAlertSound();
        }
      } else {
        playAlertSound();
      }
    }
  }, [egyptClock.dateKey, egyptClock.totalSeconds, prayers, tasks]);

  const startQuranPlayback = (verse: QuranVerse, reciterId: string) => {
    const reciter = getReciterById(reciterId);
    const dynamicUrl = buildEveryAyahUrl(reciter.folder, verse.surahNumber, verse.ayahNumber);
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
      onAmbientStopped: () => setIsAmbientPlaying(false),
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
      startQuranPlayback(verse, selectedReciterId);
    }
  };

  const handleChangeReciter = (nextReciterId: string) => {
    playNavSound();
    setSelectedReciterId(nextReciterId);
    if (playingMedia?.kind === 'quran' && playingQuranVerseRef.current) {
      startQuranPlayback(playingQuranVerseRef.current, nextReciterId);
    }
  };

  const playNaqshbandiTrack = (track: NaqshbandiTrack) => {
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
      onAmbientStopped: () => setIsAmbientPlaying(false),
      onCanPlay: () => setTrackTiming((prev) => ({ ...prev, isBuffering: false })),
      onTimeUpdate: (currentTime, duration) =>
        setTrackTiming({ currentTime, duration, isBuffering: false }),
      onEnded: () => {
        const nextTrack = getAdjacentNaqshbandiTrack(track.id, 1);
        playNaqshbandiTrack(nextTrack);
      },
      onError: () => {
        setPlayingMedia(null);
        setTrackTiming({ currentTime: 0, duration: 0, isBuffering: false });
      },
    });
  };

  const handleToggleIbtihal = (track: NaqshbandiTrack) => {
    if (playingMedia?.kind === 'ibtihal' && playingMedia.id === track.id) {
      soundEngine.stopTrack();
      setPlayingMedia(null);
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
      setTrackTiming({ currentTime: 0, duration: 0, isBuffering: false });
    } else {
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
        onAmbientStopped: () => setIsAmbientPlaying(false),
        onCanPlay: () => setTrackTiming((prev) => ({ ...prev, isBuffering: false })),
        onTimeUpdate: (currentTime, duration) =>
          setTrackTiming({ currentTime, duration, isBuffering: false }),
        onEnded: () => {
          setPlayingMedia(null);
          setTrackTiming({ currentTime: 0, duration: 0, isBuffering: false });
        },
        onError: () => {
          setPlayingMedia(null);
          setTrackTiming({ currentTime: 0, duration: 0, isBuffering: false });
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
    setTrackTiming({ currentTime: 0, duration: 0, isBuffering: false });
  };

  const handleToggleAdhan = (prayerId: PrayerId) => {
    if (playingAdhanPrayerId === prayerId) {
      soundEngine.stopAdhan();
      setPlayingAdhanPrayerId(null);
    } else {
      playNavSound();
      playingQuranVerseRef.current = null;
      setPlayingMedia(null);
      setPlayingAdhanPrayerId(prayerId);
      soundEngine.startAdhan(() => setPlayingAdhanPrayerId(null));
    }
  };

  const handleToggleAmbient = () => {
    playNavSound();
    if (isAmbientPlaying) {
      soundEngine.stopAmbient();
      setIsAmbientPlaying(false);
    } else {
      if (playingMedia) {
        soundEngine.stopTrack();
        playingQuranVerseRef.current = null;
        setPlayingMedia(null);
      }
      const started = soundEngine.startAmbient();
      setIsAmbientPlaying(started);
    }
  };

  const handleTestAlert = () => {
    playAlertSound();
    setActiveAlert({
      key: `preview-${Date.now()}`,
      type: 'prayer',
      titleAr: `تنبيه مشرق لموعد صلاة ${nextPrayer.prayer.nameAr}`,
      subtitleAr: 'هذه نغمة الإشعار المشرقة عند انتهاء العداد التنازلي.',
    });
  };

  const handleTestFullAudioSystem = () => {
    unlockAudioImmediately();
    playPopSound();
    window.setTimeout(() => playNavSound(), 190);
    window.setTimeout(() => playAlertSound(), 440);
  };

  const handleChangeCity = (nextCity: EgyptCityId) => {
    playNavSound();
    setCityId(nextCity);
  };

  const handleTogglePrayer = (prayerId: PrayerId) => {
    const willComplete = !completedPrayers[prayerId];
    if (willComplete) {
      playPopSound();
    } else {
      playNavSound();
    }
    setCompletedPrayers((prev) => ({
      ...prev,
      [prayerId]: willComplete,
    }));
  };

  const handleQuickAddTask = (title: string) => {
    playPopSound();
    const newTask: DailyTask = {
      id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      category: 'general',
      targetTime: '',
      priority: 'medium',
      notes: '',
      completed: false,
      createdAt: Date.now(),
    };
    setTasks((prev) => [newTask, ...prev]);
  };

  const handleDetailedSaveTask = (data: {
    title: string;
    category: TaskCategory;
    targetTime: string;
    priority: TaskPriority;
    notes: string;
  }) => {
    playPopSound();
    const newTask: DailyTask = {
      id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: data.title,
      category: data.category,
      targetTime: data.targetTime,
      priority: data.priority,
      notes: data.notes,
      completed: false,
      createdAt: Date.now(),
    };
    setTasks((prev) => [newTask, ...prev]);
    setActiveTab('home');
  };

  const handleToggleTask = (taskId: string) => {
    const target = tasks.find((t) => t.id === taskId);
    if (target && !target.completed) {
      playPopSound();
    } else {
      playNavSound();
    }
    setTasks((prev) =>
      prev.map((task) => (task.id === taskId ? { ...task, completed: !task.completed } : task))
    );
  };

  const handleDeleteTask = (taskId: string) => {
    playNavSound();
    setTasks((prev) => prev.filter((task) => task.id !== taskId));
  };

  const handleIncrementTasbih = (phraseId: string) => {
    setTasbihCounts((prev) => ({
      ...prev,
      [phraseId]: (prev[phraseId] ?? 0) + 1,
    }));
  };

  const handleResetTasbih = (phraseId: string) => {
    playNavSound();
    setTasbihCounts((prev) => ({
      ...prev,
      [phraseId]: 0,
    }));
  };

  const handleToggleRawatib = (rawatibId: string) => {
    const willComplete = !completedRawatib[rawatibId];
    if (willComplete) {
      playPopSound();
    } else {
      playNavSound();
    }
    setCompletedRawatib((prev) => ({
      ...prev,
      [rawatibId]: willComplete,
    }));
  };

  const handleToggleMemorizedAsma = (asmaNumber: number) => {
    setMemorizedAsmaIds((prev) => {
      const alreadySaved = prev.includes(asmaNumber);
      if (alreadySaved) {
        playNavSound();
        return prev.filter((id) => id !== asmaNumber);
      }
      playPopSound();
      return [...prev, asmaNumber];
    });
  };

  const handleSelectTab = (tab: AppTab) => {
    playNavSound();
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navItems: Array<{ id: AppTab; label: string; fullLabel: string; Icon: typeof Home }> = [
    { id: 'home', label: 'الرئيسية', fullLabel: 'الرئيسية', Icon: Home },
    { id: 'worship', label: 'العبادات', fullLabel: 'العبادات والأذكار', Icon: MoonStar },
    { id: 'spiritual', label: 'الروحانيات', fullLabel: 'روحانيات وأسماء الله', Icon: AudioLines },
    { id: 'zad', label: 'زاد اليوم', fullLabel: 'زاد اليوم', Icon: BookOpenCheck },
  ];

  const playingAyahId = playingMedia?.kind === 'quran' ? playingMedia.id : null;
  const isPlayingDailyVerse = playingAyahId === currentDailyVerse.id;
  const activeReciter = getReciterById(selectedReciterId);
  const showBackgroundMiniBar =
    playingMedia !== null &&
    ((playingMedia.kind === 'ibtihal' || playingMedia.kind === 'asma') && activeTab !== 'spiritual');

  return (
    <div className="min-h-dvh pb-24 md:pb-28">
      <SplashScreen />

      {/* Bright Sky-Navy Header with New DAYFLOW Sun + Checkmark Emblem */}
      <header className="sticky top-0 z-30 bg-[#0F2C59] text-white shadow-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:gap-6 sm:px-6">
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
            aria-label="التنقل الرئيسي"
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

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              data-testid="ambient-sound-toggle"
              onClick={handleToggleAmbient}
              aria-pressed={isAmbientPlaying}
              aria-label={isAmbientPlaying ? 'إيقاف صوت الخلفية للتركيز' : 'تشغيل صوت خلفية هادئ للتركيز'}
              className={`inline-flex min-h-[40px] shrink-0 whitespace-nowrap items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FDB813] ${
                isAmbientPlaying
                  ? 'border-[#10B981] bg-[#10B981]/20 text-white'
                  : 'border-white/20 bg-white/10 text-sky-100 hover:border-white/40 hover:bg-white/15 hover:text-white'
              }`}
            >
              {isAmbientPlaying ? (
                <CloudRain className="h-4 w-4 text-[#FDB813]" aria-hidden="true" />
              ) : (
                <VolumeX className="h-4 w-4 text-sky-200" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">
                {isAmbientPlaying ? 'إيقاف التركيز' : 'صوت التركيز'}
              </span>
              <span className="sm:hidden">{isAmbientPlaying ? 'يعمل' : 'تركيز'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playNavSound();
                setIsAddModalOpen(true);
              }}
              className="inline-flex min-h-[40px] shrink-0 whitespace-nowrap items-center gap-1.5 rounded-xl bg-[#FDB813] px-3.5 text-xs font-bold text-[#0F2C59] transition-transform duration-150 hover:bg-[#FDE047] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:px-4 sm:text-sm"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
              <span>إضافة مهمة</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Responsive Content */}
      <main id="top" className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 lg:pt-8">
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
                onClick={() => handleSelectTab('spiritual')}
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
            <SmartRecommendationCard
              egyptHours={egyptClock.hours}
              impactStats={impactStats}
            />

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
            {/* Right Column in RTL (Companion + Future Impact + Audio Test) */}
            <div className="space-y-6 lg:col-span-5">
              <div id="companion-section">
                <GlowingOrb
                  greetingInfo={greetingInfo}
                  currentVerse={currentDailyVerse}
                  selectedReciterId={selectedReciterId}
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
                  egyptTimeFormatted={egyptTimeFormatted}
                  cityNameAr={EGYPT_CITIES[cityId].nameAr}
                />
              </div>

              <FutureImpactBar stats={impactStats} />

              {/* Instant Audio System Test Card */}
              <section
                aria-label="تجربة الصوت"
                className="dayflow-card rounded-3xl p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-[#0F2C59]">اختبار نظام الصوتيات</h2>
                    <p className="mt-0.5 text-xs text-slate-600">
                      تجربة النقرات المائية والتنقل والتنبيه وتلاوة الآية بصوت {activeReciter.nameAr}
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="test-audio-button"
                    onClick={handleTestFullAudioSystem}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#0F2C59] px-4 text-xs font-bold text-white transition-transform duration-150 hover:bg-[#173E7A] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59]"
                  >
                    <Volume2 className="h-4 w-4 text-[#FDB813]" aria-hidden="true" />
                    <span>تجربة الصوت</span>
                  </button>
                </div>

                <div className="mt-3.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <button
                    type="button"
                    data-testid="test-pop-sound"
                    onClick={() => playPopSound()}
                    className="min-h-[40px] rounded-xl border border-slate-200 bg-[#F4F7FA] px-2.5 text-xs font-semibold text-[#0F2C59] transition-colors hover:border-[#10B981] hover:bg-emerald-50/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59]"
                  >
                    صوت الفقاعة
                  </button>
                  <button
                    type="button"
                    data-testid="test-nav-sound"
                    onClick={() => playNavSound()}
                    className="min-h-[40px] rounded-xl border border-slate-200 bg-[#F4F7FA] px-2.5 text-xs font-semibold text-[#0F2C59] transition-colors hover:border-[#0F2C59]/40 hover:bg-sky-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59]"
                  >
                    صوت التنقل
                  </button>
                  <button
                    type="button"
                    data-testid="test-alert-sound"
                    onClick={() => playAlertSound()}
                    className="min-h-[40px] rounded-xl border border-slate-200 bg-[#F4F7FA] px-2.5 text-xs font-semibold text-[#0F2C59] transition-colors hover:border-[#FDB813] hover:bg-amber-50/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59]"
                  >
                    صوت التنبيه
                  </button>
                  <button
                    type="button"
                    data-testid="test-ayah-audio"
                    onClick={() => handleToggleQuranAyah(currentDailyVerse)}
                    aria-pressed={isPlayingDailyVerse}
                    className={`inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl border px-2.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59] ${
                      isPlayingDailyVerse
                        ? 'border-[#10B981] bg-[#10B981]/15 text-[#0F2C59]'
                        : 'border-slate-200 bg-[#F4F7FA] text-[#0F2C59] hover:border-[#FDB813] hover:bg-amber-50/70'
                    }`}
                  >
                    {isPlayingDailyVerse ? (
                      <>
                        <Pause className="h-3 w-3 fill-current text-[#10B981]" aria-hidden="true" />
                        <span>إيقاف</span>
                      </>
                    ) : (
                      <span>تلاوة الآية</span>
                    )}
                  </button>
                </div>
              </section>
            </div>

            {/* Left Column in RTL (Prayer Times & Daily Tasks) */}
            <div className="space-y-6 lg:col-span-7">
              <PrayerTimesCard
                cityId={cityId}
                onChangeCity={handleChangeCity}
                prayers={prayers}
                nextPrayer={nextPrayer}
                completedPrayers={completedPrayers}
                onTogglePrayer={handleTogglePrayer}
                playingAdhanPrayerId={playingAdhanPrayerId}
                onToggleAdhan={handleToggleAdhan}
                onTestAlert={handleTestAlert}
              />

              <TaskListSection
                tasks={tasks}
                onQuickAddTask={handleQuickAddTask}
                onOpenDetailedModal={() => setIsAddModalOpen(true)}
                onToggleTask={handleToggleTask}
                onDeleteTask={handleDeleteTask}
              />
            </div>
            </div>
          </div>
        )}

        {activeTab === 'worship' && (
          <WorshipAzkarView
            tasbihCounts={tasbihCounts}
            totalTasbihCount={totalTasbihCount}
            onIncrementTasbih={handleIncrementTasbih}
            onResetTasbih={handleResetTasbih}
            completedRawatib={completedRawatib}
            onToggleRawatib={handleToggleRawatib}
            fastingInfo={fastingInfo}
            isEveningDefault={egyptClock.hours >= 15}
          />
        )}

        {activeTab === 'spiritual' && (
          <SpiritualAudioView
            playingMedia={playingMedia}
            trackTiming={trackTiming}
            onSeekTrack={handleSeekTrack}
            onToggleIbtihal={handleToggleIbtihal}
            onToggleAsmaVoice={handleToggleAsmaVoice}
            memorizedAsmaIds={memorizedAsmaIds}
            onToggleMemorizedAsma={handleToggleMemorizedAsma}
          />
        )}

        {activeTab === 'zad' && (
          <ZadAlYawmView
            dateKey={egyptClock.dateKey}
            selectedReciterId={selectedReciterId}
            onChangeReciter={handleChangeReciter}
            playingAyahId={playingAyahId}
            onTogglePlayVerse={handleToggleQuranAyah}
          />
        )}
      </main>

      {/* Sleek Light-Mode Bottom Navigation Bar */}
      <nav
        aria-label="شريط التنقل السفلي"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200/90 bg-white/95 backdrop-blur-xl md:bottom-5 md:left-1/2 md:right-auto md:-translate-x-1/2 md:rounded-2xl md:border md:border-slate-200 md:bg-white/95 md:px-2 md:shadow-[0_14px_36px_-10px_rgba(15,44,89,0.16)]"
      >
        <div className="grid h-16 grid-cols-4 items-center md:h-[60px] md:min-w-[540px] md:gap-1">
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

      {/* Detailed Add Task Modal */}
      <AddTaskModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSaveTask={handleDetailedSaveTask}
      />
    </div>
  );
}
