import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ListMusic,
  Loader2,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Search,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { QuranAudioStateV2 } from '../utils/dayFlowStoreTypes';
import {
  buildSurahAudioUrl,
  clampSurahNumber,
  DEFAULT_SURAH_NUMBER,
  EGYPTIAN_RECITERS,
  filterSurahsByQuery,
  getAdjacentSurahNumber,
  getEgyptianReciterById,
  getMoshafForReciter,
  getSurahByNumber,
  QURAN_AUDIO_ATTRIBUTION,
  resolveQuranComFallbackUrl,
} from '../utils/egyptianRecitersDb';
import { formatAudioTime, playNavSound, playPopSound, soundEngine } from '../utils/soundEngine';

export type QuranStreamStatus = 'idle' | 'buffering' | 'playing' | 'paused' | 'error';

export interface GlobalQuranController {
  isDrawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  toggleDrawer: () => void;
  isMiniBarDismissed: boolean;
  dismissMiniBar: () => void;
  showMiniBar: () => void;
  status: QuranStreamStatus;
  errorMessage: string | null;
  statusNote: string | null;
  currentTime: number;
  duration: number;
  selectedReciter: ReturnType<typeof getEgyptianReciterById>;
  selectedMoshaf: ReturnType<typeof getMoshafForReciter>;
  selectedSurah: ReturnType<typeof getSurahByNumber>;
  playbackMode: 'ayah' | 'surah' | 'playlist';
  continuousSurahFlow: boolean;
  playlistSurahs: number[];
  volume: number;
  savedPositionSeconds: number;
  handleSelectReciter: (reciterId: string) => void;
  handleSelectMoshaf: (moshafId: number) => void;
  handlePlaySurah: (surahNumber: number, startAtSeconds?: number) => void;
  handleTogglePlayPause: () => void;
  handleStop: () => void;
  handlePrevSurah: () => void;
  handleNextSurah: () => void;
  handleSeek: (seconds: number) => void;
  handleVolumeChange: (nextVolume: number) => void;
  handleToggleMute: () => void;
  handleSetPlaybackMode: (mode: 'ayah' | 'surah' | 'playlist') => void;
  handleToggleContinuousFlow: () => void;
  handleToggleSurahInPlaylist: (surahNumber: number) => void;
  handleClearPlaylist: () => void;
  handleRetryCurrent: () => void;
}

export function useGlobalQuranPlayer(params: {
  quranAudio: QuranAudioStateV2;
  onPersistQuranAudio: (patch: Partial<QuranAudioStateV2>) => void;
  onQuranStreamWillStart: () => void;
  externalAudioSignal: number;
}): GlobalQuranController {
  const { quranAudio, onPersistQuranAudio, onQuranStreamWillStart, externalAudioSignal } = params;

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isMiniBarDismissed, setIsMiniBarDismissed] = useState(false);
  const [status, setStatus] = useState<QuranStreamStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState<number>(() =>
    quranAudio.surahNumber ? quranAudio.positionSeconds : 0
  );
  const [duration, setDuration] = useState<number>(0);
  const [continuousSurahFlow, setContinuousSurahFlow] = useState<boolean>(true);
  const [lastNonZeroVolume, setLastNonZeroVolume] = useState<number>(
    quranAudio.volume > 0 ? quranAudio.volume : 0.9
  );

  const selectedReciter = useMemo(
    () => getEgyptianReciterById(quranAudio.reciterId),
    [quranAudio.reciterId]
  );
  const selectedMoshaf = useMemo(
    () => getMoshafForReciter(selectedReciter, quranAudio.moshafId),
    [selectedReciter, quranAudio.moshafId]
  );
  const activeSurahNumber = clampSurahNumber(quranAudio.surahNumber ?? DEFAULT_SURAH_NUMBER);
  const selectedSurah = useMemo(
    () => getSurahByNumber(activeSurahNumber),
    [activeSurahNumber]
  );

  const attemptTokenRef = useRef<number>(0);
  const hasActiveAudioOwnershipRef = useRef<boolean>(false);
  const lastSavedPositionRef = useRef<number>(quranAudio.positionSeconds ?? 0);
  const lastPositionSaveAtRef = useRef<number>(0);
  const latestStateRef = useRef({
    reciter: selectedReciter,
    moshaf: selectedMoshaf,
    surahNumber: activeSurahNumber,
    playbackMode: quranAudio.playbackMode,
    playlistSurahs: quranAudio.playlistSurahs,
    continuousSurahFlow,
    volume: quranAudio.volume,
    currentTime,
  });

  latestStateRef.current = {
    reciter: selectedReciter,
    moshaf: selectedMoshaf,
    surahNumber: activeSurahNumber,
    playbackMode: quranAudio.playbackMode,
    playlistSurahs: quranAudio.playlistSurahs,
    continuousSurahFlow,
    volume: quranAudio.volume,
    currentTime,
  };

  // Sync saved volume into soundEngine whenever store updates
  useEffect(() => {
    soundEngine.setTrackVolume(quranAudio.volume);
    if (quranAudio.volume > 0) {
      setLastNonZeroVolume(quranAudio.volume);
    }
  }, [quranAudio.volume]);

  // If external audio (Ibtihal, Asma, Adhan, Verse-of-the-day Ayah) took over, release active playback ownership cleanly
  const prevExternalSignalRef = useRef(externalAudioSignal);
  useEffect(() => {
    if (prevExternalSignalRef.current !== externalAudioSignal) {
      prevExternalSignalRef.current = externalAudioSignal;
      attemptTokenRef.current += 1;
      hasActiveAudioOwnershipRef.current = false;
      setStatus((prev) => (prev === 'playing' || prev === 'buffering' ? 'paused' : prev));
      setStatusNote(null);
    }
  }, [externalAudioSignal]);

  const persistPosition = useCallback(
    (seconds: number, force = false) => {
      const clean = Math.max(0, Math.floor(seconds));
      const now = Date.now();
      if (!force) {
        if (Math.abs(clean - lastSavedPositionRef.current) < 4) return;
        if (now - lastPositionSaveAtRef.current < 4500) return;
      }
      lastSavedPositionRef.current = clean;
      lastPositionSaveAtRef.current = now;
      onPersistQuranAudio({ positionSeconds: clean });
    },
    [onPersistQuranAudio]
  );

  const startSurahInternal = useCallback(
    (options: {
      reciterId: string;
      moshafId: number;
      surahNumber: number;
      startAtSeconds: number;
      modeOverride?: 'ayah' | 'surah' | 'playlist';
    }) => {
      const reciter = getEgyptianReciterById(options.reciterId);
      const moshaf = getMoshafForReciter(reciter, options.moshafId);
      const surahNum = clampSurahNumber(options.surahNumber);
      const targetMode =
        options.modeOverride ??
        (latestStateRef.current.playbackMode === 'playlist' ? 'playlist' : 'surah');

      attemptTokenRef.current += 1;
      const myToken = attemptTokenRef.current;

      onQuranStreamWillStart();
      hasActiveAudioOwnershipRef.current = true;
      setIsMiniBarDismissed(false);
      setErrorMessage(null);
      setStatusNote(null);
      setStatus('buffering');
      setCurrentTime(Math.max(0, options.startAtSeconds));
      setDuration(0);

      lastSavedPositionRef.current = Math.max(0, Math.floor(options.startAtSeconds));
      lastPositionSaveAtRef.current = Date.now();

      onPersistQuranAudio({
        reciterId: reciter.id,
        moshafId: moshaf.id,
        surahNumber: surahNum,
        positionSeconds: Math.max(0, Math.floor(options.startAtSeconds)),
        playbackMode: targetMode,
      });

      const primaryUrl = buildSurahAudioUrl(moshaf.serverBaseUrl, surahNum);
      const syncFallbackUrls = moshaf.directFallbackBaseUrl
        ? [buildSurahAudioUrl(moshaf.directFallbackBaseUrl, surahNum)]
        : [];

      const attachAndPlay = (url: string, fallbackList: string[], isQuranComFallback: boolean) => {
        soundEngine.startTrack(url, {
          fallbackUrls: fallbackList,
          initialTimeSeconds: options.startAtSeconds,
          volume: latestStateRef.current.volume,
          onBufferingChange: (buffering) => {
            if (attemptTokenRef.current !== myToken) return;
            setStatus((prev) => {
              if (prev === 'paused' || prev === 'idle' || prev === 'error') return prev;
              return buffering ? 'buffering' : 'playing';
            });
          },
          onFallbackActivated: () => {
            if (attemptTokenRef.current !== myToken) return;
            setStatusNote('يعمل عبر الخادم الاحتياطي تلقائياً');
          },
          onCanPlay: () => {
            if (attemptTokenRef.current !== myToken) return;
            setStatus('playing');
            if (isQuranComFallback) {
              setStatusNote('يعمل عبر المصدر الاحتياطي الموثق (Quran.com)');
            }
          },
          onTimeUpdate: (t, dur) => {
            if (attemptTokenRef.current !== myToken) return;
            setCurrentTime(t);
            if (dur > 0) setDuration(dur);
            setStatus((prev) => (prev === 'buffering' ? 'playing' : prev));
            persistPosition(t, false);
          },
          onEnded: () => {
            if (attemptTokenRef.current !== myToken) return;
            onPersistQuranAudio({ positionSeconds: 0 });
            const st = latestStateRef.current;
            const shouldAdvance =
              st.playbackMode === 'playlist' || (st.playbackMode === 'surah' && st.continuousSurahFlow);
            if (shouldAdvance) {
              const nextSurah = getAdjacentSurahNumber({
                currentSurah: surahNum,
                direction: 1,
                mode: st.playbackMode,
                playlistSurahs: st.playlistSurahs,
                wrap: st.playbackMode === 'playlist',
              });
              if (nextSurah !== null) {
                startSurahInternal({
                  reciterId: reciter.id,
                  moshafId: moshaf.id,
                  surahNumber: nextSurah,
                  startAtSeconds: 0,
                  modeOverride: st.playbackMode,
                });
                return;
              }
            }
            setStatus('idle');
            setCurrentTime(0);
            setStatusNote('انتهت تلاوة السورة');
          },
          onError: () => {
            if (attemptTokenRef.current !== myToken) return;
            if (!isQuranComFallback && moshaf.quranComRecitationId) {
              setStatus('buffering');
              setStatusNote('جاري تجربة المصدر الاحتياطي الموثق...');
              void resolveQuranComFallbackUrl(moshaf.quranComRecitationId, surahNum).then(
                (fallbackUrl) => {
                  if (attemptTokenRef.current !== myToken) return;
                  if (fallbackUrl) {
                    attachAndPlay(fallbackUrl, [], true);
                  } else {
                    hasActiveAudioOwnershipRef.current = false;
                    setStatus('error');
                    setStatusNote(null);
                    setErrorMessage(
                      'تعذّر تحميل التلاوة من الخادم الأساسي والاحتياطي. تحقق من اتصالك بالإنترنت أو اختر قارئاً آخر.'
                    );
                  }
                }
              );
              return;
            }
            hasActiveAudioOwnershipRef.current = false;
            setStatus('error');
            setStatusNote(null);
            setErrorMessage(
              'تعذّر تشغيل التلاوة حالياً. يرجى التحقق من الاتصال بالإنترنت أو تجربة قارئ آخر.'
            );
          },
        });
      };

      attachAndPlay(primaryUrl, syncFallbackUrls, false);
    },
    [onPersistQuranAudio, onQuranStreamWillStart, persistPosition]
  );

  const handleSelectReciter = useCallback(
    (reciterId: string) => {
      playNavSound();
      const nextReciter = getEgyptianReciterById(reciterId);
      const nextMoshaf = nextReciter.moshafs[0];
      if (status === 'playing' || status === 'buffering') {
        startSurahInternal({
          reciterId: nextReciter.id,
          moshafId: nextMoshaf.id,
          surahNumber: activeSurahNumber,
          startAtSeconds: currentTime,
        });
      } else {
        onPersistQuranAudio({
          reciterId: nextReciter.id,
          moshafId: nextMoshaf.id,
        });
      }
    },
    [activeSurahNumber, currentTime, onPersistQuranAudio, startSurahInternal, status]
  );

  const handleSelectMoshaf = useCallback(
    (moshafId: number) => {
      playNavSound();
      const nextMoshaf = getMoshafForReciter(selectedReciter, moshafId);
      if (status === 'playing' || status === 'buffering') {
        startSurahInternal({
          reciterId: selectedReciter.id,
          moshafId: nextMoshaf.id,
          surahNumber: activeSurahNumber,
          startAtSeconds: currentTime,
        });
      } else {
        onPersistQuranAudio({
          reciterId: selectedReciter.id,
          moshafId: nextMoshaf.id,
        });
      }
    },
    [activeSurahNumber, currentTime, onPersistQuranAudio, selectedReciter, startSurahInternal, status]
  );

  const handlePlaySurah = useCallback(
    (surahNumber: number, startAtSeconds = 0) => {
      playPopSound();
      startSurahInternal({
        reciterId: selectedReciter.id,
        moshafId: selectedMoshaf.id,
        surahNumber,
        startAtSeconds,
      });
    },
    [selectedMoshaf.id, selectedReciter.id, startSurahInternal]
  );

  const handleTogglePlayPause = useCallback(() => {
    if (status === 'playing' || status === 'buffering') {
      playNavSound();
      const t = soundEngine.getTrackCurrentTime() || currentTime;
      soundEngine.pauseTrack();
      setCurrentTime(t);
      persistPosition(t, true);
      setStatus('paused');
      return;
    }

    if (status === 'paused' && hasActiveAudioOwnershipRef.current) {
      playPopSound();
      onQuranStreamWillStart();
      const resumed = soundEngine.resumeTrack(() => {
        hasActiveAudioOwnershipRef.current = false;
        setStatus('error');
        setErrorMessage('تعذّر استئناف التلاوة من المتصفح. اضغط إعادة المحاولة.');
      });
      if (resumed) {
        setStatus('playing');
        setErrorMessage(null);
        return;
      }
    }

    // Idle, error, external takeover, or freshly hydrated session -> start from saved/current timestamp
    playPopSound();
    const resumeOffset =
      currentTime > 0
        ? currentTime
        : quranAudio.surahNumber === activeSurahNumber
          ? quranAudio.positionSeconds
          : 0;
    startSurahInternal({
      reciterId: selectedReciter.id,
      moshafId: selectedMoshaf.id,
      surahNumber: activeSurahNumber,
      startAtSeconds: resumeOffset,
    });
  }, [
    activeSurahNumber,
    currentTime,
    onQuranStreamWillStart,
    persistPosition,
    quranAudio.positionSeconds,
    quranAudio.surahNumber,
    selectedMoshaf.id,
    selectedReciter.id,
    startSurahInternal,
    status,
  ]);

  const handleStop = useCallback(() => {
    playNavSound();
    attemptTokenRef.current += 1;
    hasActiveAudioOwnershipRef.current = false;
    soundEngine.stopTrack();
    setStatus('idle');
    setErrorMessage(null);
    setStatusNote(null);
    setCurrentTime(0);
    setDuration(0);
    lastSavedPositionRef.current = 0;
    onPersistQuranAudio({ positionSeconds: 0 });
  }, [onPersistQuranAudio]);

  const handlePrevSurah = useCallback(() => {
    playNavSound();
    const prev = getAdjacentSurahNumber({
      currentSurah: activeSurahNumber,
      direction: -1,
      mode: quranAudio.playbackMode,
      playlistSurahs: quranAudio.playlistSurahs,
      wrap: true,
    });
    if (prev !== null) {
      startSurahInternal({
        reciterId: selectedReciter.id,
        moshafId: selectedMoshaf.id,
        surahNumber: prev,
        startAtSeconds: 0,
      });
    }
  }, [
    activeSurahNumber,
    quranAudio.playbackMode,
    quranAudio.playlistSurahs,
    selectedMoshaf.id,
    selectedReciter.id,
    startSurahInternal,
  ]);

  const handleNextSurah = useCallback(() => {
    playNavSound();
    const next = getAdjacentSurahNumber({
      currentSurah: activeSurahNumber,
      direction: 1,
      mode: quranAudio.playbackMode,
      playlistSurahs: quranAudio.playlistSurahs,
      wrap: true,
    });
    if (next !== null) {
      startSurahInternal({
        reciterId: selectedReciter.id,
        moshafId: selectedMoshaf.id,
        surahNumber: next,
        startAtSeconds: 0,
      });
    }
  }, [
    activeSurahNumber,
    quranAudio.playbackMode,
    quranAudio.playlistSurahs,
    selectedMoshaf.id,
    selectedReciter.id,
    startSurahInternal,
  ]);

  const handleSeek = useCallback(
    (seconds: number) => {
      const clamped = Math.max(0, duration > 0 ? Math.min(duration, seconds) : seconds);
      soundEngine.seekTrack(clamped);
      setCurrentTime(clamped);
      persistPosition(clamped, true);
    },
    [duration, persistPosition]
  );

  const handleVolumeChange = useCallback(
    (nextVol: number) => {
      const clamped = Math.max(0, Math.min(1, nextVol));
      soundEngine.setTrackVolume(clamped);
      if (clamped > 0) setLastNonZeroVolume(clamped);
      onPersistQuranAudio({ volume: clamped });
    },
    [onPersistQuranAudio]
  );

  const handleToggleMute = useCallback(() => {
    playNavSound();
    if (quranAudio.volume > 0) {
      setLastNonZeroVolume(quranAudio.volume);
      soundEngine.setTrackVolume(0);
      onPersistQuranAudio({ volume: 0 });
    } else {
      const restored = lastNonZeroVolume > 0 ? lastNonZeroVolume : 0.9;
      soundEngine.setTrackVolume(restored);
      onPersistQuranAudio({ volume: restored });
    }
  }, [lastNonZeroVolume, onPersistQuranAudio, quranAudio.volume]);

  const handleSetPlaybackMode = useCallback(
    (mode: 'ayah' | 'surah' | 'playlist') => {
      playNavSound();
      onPersistQuranAudio({ playbackMode: mode });
    },
    [onPersistQuranAudio]
  );

  const handleToggleContinuousFlow = useCallback(() => {
    playNavSound();
    setContinuousSurahFlow((prev) => !prev);
  }, []);

  const handleToggleSurahInPlaylist = useCallback(
    (surahNumber: number) => {
      playNavSound();
      const s = clampSurahNumber(surahNumber);
      const exists = quranAudio.playlistSurahs.includes(s);
      const nextQueue = exists
        ? quranAudio.playlistSurahs.filter((n) => n !== s)
        : [...quranAudio.playlistSurahs, s];
      onPersistQuranAudio({
        playlistSurahs: nextQueue,
        playbackMode: !exists && quranAudio.playlistSurahs.length === 0 ? 'playlist' : quranAudio.playbackMode,
      });
    },
    [onPersistQuranAudio, quranAudio.playbackMode, quranAudio.playlistSurahs]
  );

  const handleClearPlaylist = useCallback(() => {
    playNavSound();
    onPersistQuranAudio({
      playlistSurahs: [],
      playbackMode: 'surah',
    });
  }, [onPersistQuranAudio]);

  const handleRetryCurrent = useCallback(() => {
    playPopSound();
    startSurahInternal({
      reciterId: selectedReciter.id,
      moshafId: selectedMoshaf.id,
      surahNumber: activeSurahNumber,
      startAtSeconds: currentTime,
    });
  }, [activeSurahNumber, currentTime, selectedMoshaf.id, selectedReciter.id, startSurahInternal]);

  const openDrawer = useCallback(() => {
    playNavSound();
    setIsDrawerOpen(true);
  }, []);

  const closeDrawer = useCallback(() => {
    playNavSound();
    setIsDrawerOpen(false);
  }, []);

  const toggleDrawer = useCallback(() => {
    playNavSound();
    setIsDrawerOpen((o) => !o);
  }, []);

  const dismissMiniBar = useCallback(() => {
    playNavSound();
    setIsMiniBarDismissed(true);
  }, []);

  const showMiniBar = useCallback(() => {
    playNavSound();
    setIsMiniBarDismissed(false);
  }, []);

  return {
    isDrawerOpen,
    openDrawer,
    closeDrawer,
    toggleDrawer,
    isMiniBarDismissed,
    dismissMiniBar,
    showMiniBar,
    status,
    errorMessage,
    statusNote,
    currentTime,
    duration,
    selectedReciter,
    selectedMoshaf,
    selectedSurah,
    playbackMode: quranAudio.playbackMode,
    continuousSurahFlow,
    playlistSurahs: quranAudio.playlistSurahs,
    volume: quranAudio.volume,
    savedPositionSeconds:
      quranAudio.surahNumber === activeSurahNumber ? quranAudio.positionSeconds : 0,
    handleSelectReciter,
    handleSelectMoshaf,
    handlePlaySurah,
    handleTogglePlayPause,
    handleStop,
    handlePrevSurah,
    handleNextSurah,
    handleSeek,
    handleVolumeChange,
    handleToggleMute,
    handleSetPlaybackMode,
    handleToggleContinuousFlow,
    handleToggleSurahInPlaylist,
    handleClearPlaylist,
    handleRetryCurrent,
  };
}

export function GlobalQuranHeaderTrigger({
  controller,
}: {
  controller: GlobalQuranController;
}) {
  const isActive = controller.status === 'playing' || controller.status === 'buffering';
  const isPausedWithTrack = controller.status === 'paused';

  return (
    <button
      type="button"
      data-testid="global-quran-toggle"
      onClick={controller.toggleDrawer}
      aria-expanded={controller.isDrawerOpen}
      aria-label="مشغل القرآن الكريم العام"
      className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FDB813] ${
        isActive
          ? 'border-[#10B981] bg-[#10B981]/20 text-white'
          : isPausedWithTrack
            ? 'border-[#FDB813]/70 bg-white/15 text-white'
            : 'border-white/20 bg-white/10 text-sky-100 hover:border-white/40 hover:bg-white/15 hover:text-white'
      }`}
    >
      {controller.status === 'buffering' ? (
        <Loader2 className="h-4 w-4 animate-spin text-[#FDB813]" aria-hidden="true" />
      ) : isActive ? (
        <Volume2 className="h-4 w-4 text-[#FDB813]" aria-hidden="true" />
      ) : (
        <BookOpen className="h-4 w-4 text-[#FDB813]" aria-hidden="true" />
      )}
      <span className="hidden max-w-[140px] truncate sm:inline">
        {isActive || isPausedWithTrack ? `سورة ${controller.selectedSurah.nameAr}` : 'القرآن الكريم'}
      </span>
      <span className="sm:hidden">القرآن</span>
    </button>
  );
}

export function GlobalQuranMiniBar({
  controller,
  lang = 'ar',
}: {
  controller: GlobalQuranController;
  lang?: 'ar' | 'en';
}) {
  const isActiveOrError = controller.status !== 'idle' || controller.errorMessage !== null;
  if (!isActiveOrError && controller.isMiniBarDismissed) return null;

  const isPlaying = controller.status === 'playing';
  const isBuffering = controller.status === 'buffering';
  const isError = controller.status === 'error';
  const isIdle = controller.status === 'idle' && !isError;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[66px] z-30 mx-auto max-w-3xl px-2.5 md:bottom-[86px]">
      <section
        aria-label={lang === 'en' ? 'Global Quran Player Bar' : 'شريط تشغيل القرآن الكريم'}
        data-testid="global-quran-minibar"
        className="pointer-events-auto rounded-2xl border border-[#FDB813]/45 bg-white/95 px-3 py-2 shadow-[0_12px_32px_-8px_rgba(15,44,89,0.22)] backdrop-blur-xl sm:px-4"
      >
        <div className="flex items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={controller.openDrawer}
            className="flex min-w-0 flex-1 items-center gap-2.5 text-start focus-visible:outline-none"
          >
            <span
              aria-hidden="true"
              className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                isError
                  ? 'bg-rose-100 text-rose-700'
                  : isPlaying
                    ? 'bg-[#0F2C59] text-[#FDB813]'
                    : 'bg-amber-50 text-[#B45309]'
              }`}
            >
              {isBuffering ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#0F2C59]" />
              ) : isError ? (
                <AlertCircle className="h-4 w-4" />
              ) : (
                <BookOpen className="h-4 w-4" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-1.5">
                <p className="truncate text-xs font-extrabold text-[#0F2C59] sm:text-sm">
                  {lang === 'en'
                    ? `Surah ${controller.selectedSurah.nameAr}`
                    : `سورة ${controller.selectedSurah.nameAr}`}
                </p>
                <span className="hidden text-xs text-slate-400 sm:inline">·</span>
                <p className="hidden truncate text-xs font-medium text-slate-600 sm:block">
                  {controller.selectedReciter.nameAr}
                </p>
              </div>

              {isError && controller.errorMessage ? (
                <p className="truncate text-[11px] font-semibold text-rose-700">
                  {controller.errorMessage}
                </p>
              ) : (
                <p className="flex items-center gap-1.5 text-[11px] text-slate-600">
                  <span className="truncate">
                    {isBuffering
                      ? lang === 'en'
                        ? 'Loading...'
                        : 'جاري التحميل...'
                      : isPlaying
                        ? lang === 'en'
                          ? 'Playing'
                          : 'يتلو الآن'
                        : isIdle
                          ? `${controller.selectedReciter.nameAr} · ${controller.selectedMoshaf.labelAr}`
                          : lang === 'en'
                            ? 'Paused'
                            : 'متوقف مؤقتاً'}
                  </span>
                  {!isIdle && (
                    <span dir="ltr" className="font-semibold tabular-nums text-[#0F2C59]">
                      · {formatAudioTime(controller.currentTime)}
                      {controller.duration > 0 ? ` / ${formatAudioTime(controller.duration)}` : ''}
                    </span>
                  )}
                </p>
              )}
            </div>
          </button>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={controller.handlePrevSurah}
              aria-label={lang === 'en' ? 'Previous Surah' : 'السورة السابقة'}
              className="hidden min-h-[36px] min-w-[36px] items-center justify-center rounded-xl border border-slate-200 bg-white text-[#0F2C59] transition-colors hover:bg-sky-50 sm:flex"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>

            {isError ? (
              <button
                type="button"
                onClick={controller.handleRetryCurrent}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-[#0F2C59] px-3 text-xs font-bold text-white hover:bg-[#173D7A]"
              >
                <RefreshCw className="h-3.5 w-3.5 text-[#FDB813]" aria-hidden="true" />
                <span>{lang === 'en' ? 'Retry' : 'إعادة'}</span>
              </button>
            ) : (
              <button
                type="button"
                data-testid="minibar-quran-play-pause"
                onClick={controller.handleTogglePlayPause}
                aria-label={
                  isPlaying || isBuffering
                    ? lang === 'en'
                      ? 'Pause Quran'
                      : 'إيقاف مؤقت'
                    : isIdle
                      ? lang === 'en'
                        ? 'Play Surah'
                        : 'تشغيل التلاوة'
                      : lang === 'en'
                        ? 'Resume Quran'
                        : 'استئناف التلاوة'
                }
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#0F2C59] px-3 text-xs font-bold text-white transition-colors hover:bg-[#173D7A]"
              >
                {isPlaying || isBuffering ? (
                  <>
                    <Pause className="h-3.5 w-3.5 fill-current text-[#FDB813]" aria-hidden="true" />
                    <span>{lang === 'en' ? 'Pause' : 'إيقاف'}</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5 fill-current text-[#FDB813]" aria-hidden="true" />
                    <span>
                      {isIdle
                        ? lang === 'en'
                          ? 'Play'
                          : 'تشغيل'
                        : lang === 'en'
                          ? 'Resume'
                          : 'استئناف'}
                    </span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={controller.handleNextSurah}
              aria-label={lang === 'en' ? 'Next Surah' : 'السورة التالية'}
              className="hidden min-h-[36px] min-w-[36px] items-center justify-center rounded-xl border border-slate-200 bg-white text-[#0F2C59] transition-colors hover:bg-sky-50 sm:flex"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={controller.openDrawer}
              className="min-h-[36px] whitespace-nowrap rounded-xl border border-amber-200 bg-amber-50/70 px-2.5 text-xs font-bold text-[#0F2C59] hover:bg-amber-100"
            >
              {lang === 'en' ? 'Surahs' : 'السور'}
            </button>

            <button
              type="button"
              onClick={isIdle ? controller.dismissMiniBar : controller.handleStop}
              aria-label={lang === 'en' ? 'Close Quran mini-player' : 'إغلاق مشغل القرآن'}
              className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#0F2C59]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

export function GlobalQuranDrawer({ controller }: { controller: GlobalQuranController }) {
  const [searchQuery, setSearchQuery] = useState('');
  const { isDrawerOpen, closeDrawer } = controller;

  useEffect(() => {
    if (!isDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeDrawer();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isDrawerOpen, closeDrawer]);

  const filteredSurahs = useMemo(() => filterSurahsByQuery(searchQuery), [searchQuery]);

  if (!controller.isDrawerOpen) return null;

  const isPlaying = controller.status === 'playing';
  const isBuffering = controller.status === 'buffering';
  const maxDuration = controller.duration > 0 ? controller.duration : Math.max(controller.currentTime, 1);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0F2C59]/45 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="global-quran-drawer-title"
      data-testid="global-quran-drawer"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          controller.closeDrawer();
        }
      }}
    >
      <div className="flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-[#F6FAFF] shadow-2xl sm:rounded-3xl">
        {/* Drawer Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-[#0F2C59] px-5 py-4 text-white">
          <div className="flex min-w-0 items-center gap-3">
            <span
              aria-hidden="true"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-[#FDB813]"
            >
              <BookOpen className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 id="global-quran-drawer-title" className="truncate text-base font-bold">
                المشغل القرآني الشامل
              </h2>
              <p className="truncate text-xs text-sky-100/85">
                نخبة قراء مصر · {controller.selectedSurah.nameAr} · {controller.selectedReciter.nameAr}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={controller.closeDrawer}
            aria-label="إغلاق المشغل القرآني"
            className="flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-xl bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FDB813]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Drawer Scrollable Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-5">
          {/* Active Surah Transport & Scrubber */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-500">
                  سورة رقم{' '}
                  <span className="tabular-nums">{controller.selectedSurah.number}</span> ·{' '}
                  {controller.selectedSurah.revelationType === 'makki' ? 'مكية' : 'مدنية'} ·{' '}
                  <span className="tabular-nums">{controller.selectedSurah.ayahCount}</span> آية
                </p>
                <h3 className="mt-0.5 text-xl font-extrabold text-[#0F2C59]">
                  سورة {controller.selectedSurah.nameAr}
                </h3>
                <p className="mt-0.5 text-xs font-medium text-slate-600">
                  الشيخ {controller.selectedReciter.nameAr} — {controller.selectedMoshaf.labelAr} (
                  {controller.selectedMoshaf.riwayahAr})
                </p>
              </div>

              {controller.status === 'idle' && controller.savedPositionSeconds > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    controller.handlePlaySurah(
                      controller.selectedSurah.number,
                      controller.savedPositionSeconds
                    )
                  }
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-bold text-[#0F2C59] hover:bg-emerald-100"
                >
                  <Play className="h-3.5 w-3.5 fill-current text-[#10B981]" aria-hidden="true" />
                  <span>
                    متابعة من{' '}
                    <span dir="ltr" className="tabular-nums">
                      {formatAudioTime(controller.savedPositionSeconds)}
                    </span>
                  </span>
                </button>
              )}
            </div>

            {controller.errorMessage && (
              <div
                role="alert"
                className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-900"
              >
                <span className="font-semibold">{controller.errorMessage}</span>
                <button
                  type="button"
                  onClick={controller.handleRetryCurrent}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#0F2C59] px-3 font-bold text-white hover:bg-[#173D7A]"
                >
                  <RefreshCw className="h-3.5 w-3.5 text-[#FDB813]" aria-hidden="true" />
                  <span>إعادة المحاولة</span>
                </button>
              </div>
            )}

            {controller.statusNote && !controller.errorMessage && (
              <p className="mt-2 text-xs font-semibold text-emerald-700">{controller.statusNote}</p>
            )}

            {/* Progress Scrubber */}
            <div className="mt-4">
              <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-600 tabular-nums">
                <span dir="ltr">{formatAudioTime(controller.currentTime)}</span>
                <span dir="ltr">
                  {controller.duration > 0 ? formatAudioTime(controller.duration) : '--:--'}
                </span>
              </div>
              <input
                type="range"
                dir="ltr"
                aria-label="تقديم أو تأخير تلاوة السورة"
                min={0}
                max={maxDuration}
                step={1}
                value={Math.min(controller.currentTime, maxDuration)}
                disabled={controller.status === 'idle' && controller.duration <= 0}
                onChange={(e) => controller.handleSeek(Number(e.target.value))}
                className="h-2 w-full cursor-pointer accent-[#0F2C59] disabled:cursor-not-allowed disabled:opacity-50"
              />
            </div>

            {/* Transport + Volume Row */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={controller.handlePrevSurah}
                  aria-label="السورة السابقة"
                  className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl border border-slate-200 bg-[#F4F7FA] text-[#0F2C59] hover:bg-sky-50"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  data-testid="drawer-quran-play-pause"
                  onClick={controller.handleTogglePlayPause}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#0F2C59] px-5 text-xs font-bold text-white transition-colors hover:bg-[#173D7A]"
                >
                  {isBuffering ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin text-[#FDB813]" aria-hidden="true" />
                      <span>جاري التشغيل</span>
                    </>
                  ) : isPlaying ? (
                    <>
                      <Pause className="h-4 w-4 fill-current text-[#FDB813]" aria-hidden="true" />
                      <span>إيقاف مؤقت</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4 fill-current text-[#FDB813]" aria-hidden="true" />
                      <span>
                        {controller.status === 'paused' ? 'استئناف التلاوة' : 'تشغيل السورة'}
                      </span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={controller.handleNextSurah}
                  aria-label="السورة التالية"
                  className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl border border-slate-200 bg-[#F4F7FA] text-[#0F2C59] hover:bg-sky-50"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>

                {controller.status !== 'idle' && (
                  <button
                    type="button"
                    onClick={controller.handleStop}
                    aria-label="إيقاف كامل وتصفير الموضع"
                    className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-rose-50 hover:text-rose-700"
                  >
                    <Square className="h-4 w-4 fill-current" aria-hidden="true" />
                  </button>
                )}
              </div>

              {/* Volume Control */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={controller.handleToggleMute}
                  aria-label={controller.volume === 0 ? 'إلغاء كتم الصوت' : 'كتم الصوت'}
                  className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl border border-slate-200 bg-[#F4F7FA] text-[#0F2C59] hover:bg-sky-50"
                >
                  {controller.volume === 0 ? (
                    <VolumeX className="h-4 w-4 text-slate-500" aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
                  )}
                </button>
                <input
                  type="range"
                  dir="ltr"
                  aria-label="مستوى صوت القرآن الكريم"
                  min={0}
                  max={1}
                  step={0.05}
                  value={controller.volume}
                  onChange={(e) => controller.handleVolumeChange(Number(e.target.value))}
                  className="h-1.5 w-24 cursor-pointer accent-[#10B981]"
                />
              </div>
            </div>

            {/* Playback Mode Bar */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => controller.handleSetPlaybackMode('surah')}
                  className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                    controller.playbackMode !== 'playlist'
                      ? 'bg-[#0F2C59] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  المصحف الكامل
                </button>
                <button
                  type="button"
                  onClick={() => controller.handleSetPlaybackMode('playlist')}
                  className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg px-3 text-xs font-semibold transition-colors ${
                    controller.playbackMode === 'playlist'
                      ? 'bg-[#0F2C59] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <ListMusic className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>قائمة مختارة ({controller.playlistSurahs.length})</span>
                </button>
              </div>

              {controller.playbackMode !== 'playlist' && (
                <button
                  type="button"
                  onClick={controller.handleToggleContinuousFlow}
                  aria-pressed={controller.continuousSurahFlow}
                  className={`min-h-[34px] rounded-lg border px-3 text-xs font-semibold transition-colors ${
                    controller.continuousSurahFlow
                      ? 'border-emerald-200 bg-emerald-50 text-[#0F2C59]'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  {controller.continuousSurahFlow ? 'تلاوة متتابعة: مفعّلة' : 'تلاوة متتابعة: متوقفة'}
                </button>
              )}
            </div>
          </section>

          {/* Egyptian Reciters Selector */}
          <section aria-label="اختيار القارئ المصري">
            <h3 className="mb-2 text-sm font-bold text-[#0F2C59]">القراء المصريون المعتمدون</h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {EGYPTIAN_RECITERS.map((reciter) => {
                const active = reciter.id === controller.selectedReciter.id;
                return (
                  <button
                    key={reciter.id}
                    type="button"
                    onClick={() => controller.handleSelectReciter(reciter.id)}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-right transition-colors ${
                      active
                        ? 'border-[#0F2C59] bg-sky-50/90 text-[#0F2C59]'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold">{reciter.nameAr}</p>
                      <p className="truncate text-xs text-slate-500">{reciter.titleAr}</p>
                    </div>
                    {active && (
                      <span className="shrink-0 text-xs font-bold text-[#10B981]">مختار</span>
                    )}
                  </button>
                );
              })}
            </div>

            {controller.selectedReciter.moshafs.length > 1 && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-slate-600">نوع التلاوة:</span>
                {controller.selectedReciter.moshafs.map((m) => {
                  const active = m.id === controller.selectedMoshaf.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => controller.handleSelectMoshaf(m.id)}
                      className={`min-h-[34px] rounded-lg border px-3 text-xs font-semibold transition-colors ${
                        active
                          ? 'border-[#0F2C59] bg-[#0F2C59] text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {m.labelAr}
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Playlist Queue Preview */}
          {controller.playlistSurahs.length > 0 && (
            <section className="rounded-2xl border border-slate-200 bg-white p-3.5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-[#0F2C59]">
                  قائمة التشغيل المختارة ({controller.playlistSurahs.length})
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      controller.handleSetPlaybackMode('playlist');
                      controller.handlePlaySurah(controller.playlistSurahs[0], 0);
                    }}
                    className="inline-flex min-h-[30px] items-center gap-1 rounded-lg bg-[#0F2C59] px-2.5 text-xs font-bold text-white hover:bg-[#173D7A]"
                  >
                    <Play className="h-3 w-3 fill-current text-[#FDB813]" aria-hidden="true" />
                    <span>تشغيل القائمة</span>
                  </button>
                  <button
                    type="button"
                    onClick={controller.handleClearPlaylist}
                    className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-slate-200 px-2 text-xs font-semibold text-slate-600 hover:bg-rose-50 hover:text-rose-700"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                    <span>مسح</span>
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {controller.playlistSurahs.map((sNum) => {
                  const sMeta = getSurahByNumber(sNum);
                  return (
                    <button
                      key={sNum}
                      type="button"
                      onClick={() => controller.handlePlaySurah(sNum, 0)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                        controller.selectedSurah.number === sNum
                          ? 'border-[#10B981] bg-emerald-50 text-[#0F2C59]'
                          : 'border-slate-200 bg-[#F4F7FA] text-slate-700 hover:bg-sky-50'
                      }`}
                    >
                      <span className="tabular-nums">{sMeta.number}.</span>
                      <span>{sMeta.nameAr}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* 114-Surah Search & Browser */}
          <section aria-label="قائمة سور القرآن الكريم">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#0F2C59]">سور القرآن الكريم (١١٤ سورة)</h3>
              <div className="relative w-full sm:w-64">
                <Search
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ابحث باسم السورة أو رقمها..."
                  aria-label="البحث في سور القرآن الكريم"
                  className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white pl-3 pr-9 text-xs text-[#0F2C59] placeholder:text-slate-400 focus:border-[#0F2C59] focus:outline-none"
                />
              </div>
            </div>

            {filteredSurahs.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
                لا توجد سورة مطابقة لبحثك "{searchQuery}".
              </div>
            ) : (
              <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-2xl border border-slate-200 bg-white">
                {filteredSurahs.map((surah) => {
                  const isCurrent = surah.number === controller.selectedSurah.number;
                  const inPlaylist = controller.playlistSurahs.includes(surah.number);
                  return (
                    <div
                      key={surah.number}
                      className={`flex items-center justify-between gap-2 px-3.5 py-2.5 ${
                        isCurrent ? 'bg-sky-50/75' : 'hover:bg-slate-50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => controller.handlePlaySurah(surah.number, 0)}
                        className="flex min-w-0 flex-1 items-center gap-3 text-right"
                      >
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold tabular-nums ${
                            isCurrent
                              ? 'bg-[#0F2C59] text-[#FDB813]'
                              : 'bg-slate-100 text-[#0F2C59]'
                          }`}
                        >
                          {surah.number}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-[#0F2C59]">
                            سورة {surah.nameAr}
                          </p>
                          <p className="text-xs text-slate-500">
                            {surah.revelationType === 'makki' ? 'مكية' : 'مدنية'} ·{' '}
                            <span className="tabular-nums">{surah.ayahCount}</span> آية
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => controller.handleToggleSurahInPlaylist(surah.number)}
                        aria-label={
                          inPlaylist
                            ? `إزالة سورة ${surah.nameAr} من القائمة`
                            : `إضافة سورة ${surah.nameAr} إلى القائمة`
                        }
                        className={`inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                          inPlaylist
                            ? 'border-emerald-200 bg-emerald-50 text-[#0F2C59]'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {inPlaylist ? (
                          <span>في القائمة</span>
                        ) : (
                          <>
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>قائمة</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Attribution Footer */}
        <div className="border-t border-slate-200 bg-white px-5 py-2.5 text-center text-[11px] font-medium text-slate-500">
          {QURAN_AUDIO_ATTRIBUTION.noticeAr}
        </div>
      </div>
    </div>
  );
}
