import { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Info,
  Pause,
  Play,
  Search,
  Sparkles,
  Star,
  Volume2,
  X,
} from 'lucide-react';
import {
  ASMA_AL_HUSNA_HADITH,
  ASMA_ALLAH_AL_HUSNA,
  AsmaMemorizationFilter,
  calculateAsmaMemorizationProgress,
  filterAsmaAlHusna,
} from '../utils/asmaAlHusnaDb';
import { formatAudioTime, playNavSound } from '../utils/soundEngine';
import {
  ASMA_AL_HUSNA_VOICES,
  AsmaVoiceTrack,
  getAdjacentNaqshbandiTrack,
  NAQSHBANDI_IBTIHALAT,
  NaqshbandiTrack,
} from '../utils/spiritualAudioDb';
import { MosquePalmSilhouette } from './DayFlowBrandArt';

export interface ActiveSpiritualMedia {
  kind: 'quran' | 'ibtihal' | 'asma';
  id: string;
  titleAr: string;
  subtitleAr: string;
}

export interface TrackTimingState {
  currentTime: number;
  duration: number;
  isBuffering: boolean;
}

interface SpiritualAudioViewProps {
  playingMedia: ActiveSpiritualMedia | null;
  trackTiming: TrackTimingState;
  onSeekTrack: (seconds: number) => void;
  onToggleIbtihal: (track: NaqshbandiTrack) => void;
  onToggleAsmaVoice: (voice: AsmaVoiceTrack) => void;
  memorizedAsmaIds: number[];
  onToggleMemorizedAsma: (asmaNumber: number) => void;
  favoriteAsmaIds?: number[];
  onToggleFavoriteAsma?: (asmaNumber: number) => void;
  audioError?: string | null;
  onClearAudioError?: () => void;
}

function WaveIndicator({ colorClass = 'bg-[#B45309]' }: { colorClass?: string }) {
  return (
    <span aria-hidden="true" className="inline-flex h-3.5 items-end gap-0.5">
      <span
        className={`animate-ayah-wave h-3 w-0.5 rounded-full ${colorClass}`}
        style={{ animationDelay: '0ms' }}
      />
      <span
        className={`animate-ayah-wave h-3.5 w-0.5 rounded-full ${colorClass}`}
        style={{ animationDelay: '180ms' }}
      />
      <span
        className={`animate-ayah-wave h-2.5 w-0.5 rounded-full ${colorClass}`}
        style={{ animationDelay: '340ms' }}
      />
      <span
        className={`animate-ayah-wave h-3 w-0.5 rounded-full ${colorClass}`}
        style={{ animationDelay: '520ms' }}
      />
    </span>
  );
}

type ExtendedAsmaFilter = AsmaMemorizationFilter | 'favorites';

export function SpiritualAudioView({
  playingMedia,
  trackTiming,
  onSeekTrack,
  onToggleIbtihal,
  onToggleAsmaVoice,
  memorizedAsmaIds,
  onToggleMemorizedAsma,
  favoriteAsmaIds = [],
  onToggleFavoriteAsma,
  audioError = null,
  onClearAudioError,
}: SpiritualAudioViewProps) {
  const [selectedIbtihalId, setSelectedIbtihalId] = useState<string>(NAQSHBANDI_IBTIHALAT[0].id);
  const [selectedAsmaVoiceId, setSelectedAsmaVoiceId] = useState<string>(ASMA_AL_HUSNA_VOICES[0].id);
  const [searchQuery, setSearchQuery] = useState('');
  const [memorizedFilter, setMemorizedFilter] = useState<ExtendedAsmaFilter>('all');
  const carouselRef = useRef<HTMLDivElement | null>(null);

  const activeIbtihal =
    NAQSHBANDI_IBTIHALAT.find((t) =>
      playingMedia?.kind === 'ibtihal' ? t.id === playingMedia.id : t.id === selectedIbtihalId
    ) ?? NAQSHBANDI_IBTIHALAT[0];

  const isPlayingActiveIbtihal =
    playingMedia?.kind === 'ibtihal' && playingMedia.id === activeIbtihal.id;

  const activeAsmaVoice =
    ASMA_AL_HUSNA_VOICES.find((v) =>
      playingMedia?.kind === 'asma' ? v.id === playingMedia.id : v.id === selectedAsmaVoiceId
    ) ?? ASMA_AL_HUSNA_VOICES[0];

  const isPlayingActiveAsma =
    playingMedia?.kind === 'asma' && playingMedia.id === activeAsmaVoice.id;

  const memorizedSet = useMemo(() => new Set(memorizedAsmaIds), [memorizedAsmaIds]);
  const favoriteSet = useMemo(() => new Set(favoriteAsmaIds), [favoriteAsmaIds]);
  const memorizationStats = useMemo(
    () => calculateAsmaMemorizationProgress(memorizedAsmaIds),
    [memorizedAsmaIds]
  );

  const filteredNames = useMemo(() => {
    const baseFilter: AsmaMemorizationFilter =
      memorizedFilter === 'favorites' ? 'all' : memorizedFilter;
    const base = filterAsmaAlHusna(ASMA_ALLAH_AL_HUSNA, searchQuery, baseFilter, memorizedSet);
    if (memorizedFilter === 'favorites') {
      return base.filter((entry) => favoriteSet.has(entry.number));
    }
    return base;
  }, [searchQuery, memorizedFilter, memorizedSet, favoriteSet]);

  const handleSelectIbtihal = (track: NaqshbandiTrack, autoPlay: boolean) => {
    setSelectedIbtihalId(track.id);
    if (autoPlay) {
      onToggleIbtihal(track);
    } else {
      playNavSound();
    }
  };

  const handleCycleIbtihal = (direction: 1 | -1) => {
    const nextTrack = getAdjacentNaqshbandiTrack(activeIbtihal.id, direction);
    setSelectedIbtihalId(nextTrack.id);
    if (playingMedia?.kind === 'ibtihal') {
      onToggleIbtihal(nextTrack);
    } else {
      playNavSound();
    }
  };

  const handleSelectAsmaVoice = (voice: AsmaVoiceTrack) => {
    setSelectedAsmaVoiceId(voice.id);
    if (playingMedia?.kind === 'asma') {
      if (playingMedia.id !== voice.id) {
        onToggleAsmaVoice(voice);
      }
    } else {
      playNavSound();
    }
  };

  const handleScrollCarousel = (direction: 'prev' | 'next') => {
    playNavSound();
    const el = carouselRef.current;
    if (!el) return;
    // In RTL containers, scrolling visually left ("next" item in reading flow) uses negative scrollBy
    const delta = direction === 'next' ? -300 : 300;
    el.scrollBy({ left: delta, behavior: 'smooth' });
  };

  const ibtihalCurrentTime = isPlayingActiveIbtihal ? trackTiming.currentTime : 0;
  const ibtihalDuration = isPlayingActiveIbtihal ? trackTiming.duration : 0;
  const asmaCurrentTime = isPlayingActiveAsma ? trackTiming.currentTime : 0;
  const asmaDuration = isPlayingActiveAsma ? trackTiming.duration : 0;

  const memorizationMotivationText =
    memorizationStats.count === 0
      ? 'ابدأ اليوم بحفظ اسم واحد وتدبّر معناه؛ خطوة صغيرة تملأ قلبك نوراً ويقيناً.'
      : memorizationStats.count >= memorizationStats.total
        ? 'ما شاء الله! أتممت حفظ جميع الأسماء الحسنى التسعة والتسعين، هنيئاً لك هذا الفضل العظيم.'
        : `أحسنت! قطعت ${memorizationStats.percent}% من رحلة الحفظ — حاول إضافة اسم جديد إلى وردك اليوم.`;

  return (
    <section
      aria-label="الروحانيات وابتهالات الشيخ سيد النقشبندي وأسماء الله الحسنى"
      className="mx-auto max-w-6xl space-y-6"
    >
      {audioError && (
        <div
          role="alert"
          data-testid="spiritual-audio-error"
          className="flex items-start justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
            <div>
              <p className="font-extrabold">تعذر تشغيل المقطع الصوتي</p>
              <p className="mt-0.5">{audioError}</p>
            </div>
          </div>
          {onClearAudioError && (
            <button
              type="button"
              onClick={onClearAudioError}
              aria-label="إغلاق تنبيه الصوت"
              className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xl text-rose-700 hover:bg-rose-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      )}
      {/* Section 1: Sheikh Sayed Naqshbandi Ibtihalat (Calm Golden Light-Mode Card) */}
      <article
        aria-label="ابتهالات الشيخ سيد النقشبندي"
        className="dayflow-card-warm relative overflow-hidden rounded-3xl p-5 sm:p-6"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_90%_10%,rgba(253,184,19,0.22)_0%,transparent_48%),radial-gradient(circle_at_12%_88%,rgba(254,243,199,0.7)_0%,transparent_52%)]"
        />

        <div className="relative z-10 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* Active Player Column */}
          <div className="lg:col-span-5">
            <p className="text-xs font-bold text-[#B45309]">
              روحانيات خاشعة · يستمر التشغيل أثناء التصفح
            </p>
            <h1 className="mt-1 text-xl font-bold text-[#0F2C59] sm:text-2xl">
              ابتهالات الشيخ سيد النقشبندي
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              مختارات من روائع الابتهالات بصوت الشيخ سيد النقشبندي، تبقى قيد التشغيل في الخلفية عند الانتقال بين التبويبات.
            </p>

            {/* Golden Focus Player Box */}
            <div className="mt-4 rounded-2xl border border-[#FDB813]/45 bg-gradient-to-br from-amber-50/90 via-white to-amber-50/40 p-4 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#B45309]">الابتهال المختار الآن</p>
                {isPlayingActiveIbtihal && (
                  <span className="text-[11px] font-bold text-[#10B981]">
                    {trackTiming.isBuffering ? 'جاري التحميل...' : 'يعمل في الخلفية'}
                  </span>
                )}
              </div>
              <h2
                data-testid="active-ibtihal-title"
                className="font-amiri mt-1 text-2xl font-bold leading-relaxed text-[#0F2C59]"
              >
                {activeIbtihal.titleAr}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                {activeIbtihal.subtitleAr}
              </p>

              {/* Progress / Seek Bar */}
              <div className="mt-3.5 space-y-1">
                <input
                  type="range"
                  dir="ltr"
                  data-testid="ibtihal-seek-slider"
                  aria-label="شريط التقدم الصوتي للابتهال"
                  min={0}
                  max={ibtihalDuration > 0 ? Math.floor(ibtihalDuration) : 100}
                  value={
                    ibtihalDuration > 0
                      ? Math.min(Math.floor(ibtihalCurrentTime), Math.floor(ibtihalDuration))
                      : 0
                  }
                  disabled={!isPlayingActiveIbtihal || ibtihalDuration <= 0}
                  onChange={(e) => onSeekTrack(Number(e.target.value))}
                  className="h-1.5 w-full cursor-pointer accent-[#B45309] disabled:cursor-default disabled:opacity-50"
                />
                <div
                  dir="ltr"
                  className="flex items-center justify-between tabular-nums text-[11px] font-semibold text-slate-500"
                >
                  <span>{formatAudioTime(ibtihalCurrentTime)}</span>
                  <span>{ibtihalDuration > 0 ? formatAudioTime(ibtihalDuration) : '--:--'}</span>
                </div>
              </div>

              <div className="mt-3.5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="ibtihal-play-toggle"
                  onClick={() => onToggleIbtihal(activeIbtihal)}
                  aria-pressed={isPlayingActiveIbtihal}
                  className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59] ${
                    isPlayingActiveIbtihal
                      ? 'bg-[#0F2C59] text-white hover:bg-[#173D7A]'
                      : 'bg-[#FDB813] text-[#0F2C59] hover:bg-[#F59E0B]'
                  }`}
                >
                  {isPlayingActiveIbtihal ? (
                    <>
                      <Pause className="h-4 w-4 fill-current text-[#FDB813]" aria-hidden="true" />
                      <span>إيقاف الابتهال</span>
                      <WaveIndicator colorClass="bg-[#FDB813]" />
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                      <span>تشغيل الابتهال</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  data-testid="ibtihal-prev-button"
                  onClick={() => handleCycleIbtihal(-1)}
                  aria-label="الابتهال السابق"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#FDB813]/45 bg-white text-[#0F2C59] transition-colors hover:bg-amber-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59]"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  data-testid="ibtihal-next-button"
                  onClick={() => handleCycleIbtihal(1)}
                  aria-label="الابتهال التالي"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#FDB813]/45 bg-white text-[#0F2C59] transition-colors hover:bg-amber-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59]"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <p
                data-testid="ibtihal-rights-notice"
                className="mt-3 flex items-start gap-1.5 rounded-xl border border-amber-200/70 bg-white/80 px-2.5 py-2 text-[11px] leading-relaxed text-slate-600"
              >
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B45309]" aria-hidden="true" />
                <span>
                  المصدر: {activeIbtihal.rights.originName} · {activeIbtihal.rights.rightsNoteAr}
                </span>
              </p>
            </div>
          </div>

          {/* Playlist Column */}
          <div className="space-y-2 lg:col-span-7">
            <p className="text-xs font-bold text-slate-500">
              قائمة الابتهالات المختارة · {NAQSHBANDI_IBTIHALAT.length} مقاطع
            </p>
            <div className="divide-y divide-amber-100/90 rounded-2xl border border-[#FDB813]/30 bg-white/85">
              {NAQSHBANDI_IBTIHALAT.map((track, idx) => {
                const isSelected = track.id === activeIbtihal.id;
                const isPlayingTrack =
                  playingMedia?.kind === 'ibtihal' && playingMedia.id === track.id;
                return (
                  <button
                    key={track.id}
                    type="button"
                    data-testid={`ibtihal-track-${track.id}`}
                    onClick={() => handleSelectIbtihal(track, true)}
                    aria-pressed={isPlayingTrack}
                    className={`flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-right transition-colors first:rounded-t-2xl last:rounded-b-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59] ${
                      isPlayingTrack
                        ? 'bg-amber-50/90'
                        : isSelected
                          ? 'bg-amber-50/40 hover:bg-amber-50/75'
                          : 'hover:bg-amber-50/45'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`tabular-nums text-xs font-extrabold ${
                          isPlayingTrack ? 'text-[#B45309]' : 'text-slate-400'
                        }`}
                      >
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[#0F2C59] sm:text-base">
                          {track.titleAr}
                        </p>
                        <p className="truncate text-xs text-slate-500">{track.subtitleAr}</p>
                      </div>
                    </div>

                    <span
                      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors ${
                        isPlayingTrack
                          ? 'bg-[#FDB813] text-[#0F2C59]'
                          : 'bg-amber-50 text-[#B45309]'
                      }`}
                    >
                      {isPlayingTrack ? (
                        <Pause className="h-4 w-4 fill-current" aria-hidden="true" />
                      ) : (
                        <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </article>

      {/* Section 2: 99 Names of Allah (Hadith Reminder + Purified Audio + Vertical Swipe Carousel) */}
      <article
        aria-label="أسماء الله الحسنى"
        className="relative overflow-hidden rounded-3xl border border-sky-200/80 bg-white/85 p-5 shadow-[0_14px_38px_-14px_rgba(15,44,89,0.12)] backdrop-blur-md sm:p-6"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_15%_10%,rgba(186,230,253,0.45)_0%,transparent_48%),radial-gradient(circle_at_88%_90%,rgba(16,185,129,0.1)_0%,transparent_48%)]"
        />
        <MosquePalmSilhouette
          className="pointer-events-none absolute inset-x-0 bottom-0 h-32 w-full opacity-[0.05]"
          fillColor="#0F2C59"
          windowColor="#FDB813"
        />

        <div className="relative z-10 space-y-5">
          {/* Calm Joyful Hadith & Memorization Motivation Card */}
          <div
            data-testid="asma-hadith-card"
            className="scroll-mt-24 rounded-2xl border border-emerald-200/85 bg-gradient-to-br from-emerald-50/90 via-white to-sky-50/80 p-4 sm:p-5"
          >
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-2 lg:max-w-3xl">
                <div className="flex items-center gap-2 text-xs font-bold text-[#059669]">
                  <Sparkles className="h-4 w-4 text-[#FDB813]" aria-hidden="true" />
                  <span>فضل إحصاء أسماء الله الحسنى وتدبّرها</span>
                </div>
                <p
                  data-testid="asma-hadith-text"
                  className="font-amiri text-xl font-bold leading-relaxed text-[#0F2C59] sm:text-2xl"
                >
                  {ASMA_AL_HUSNA_HADITH}
                </p>
                <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
                  {memorizationMotivationText}
                </p>
              </div>

              {/* Live Memorization Progress Counter out of 99 */}
              <div className="shrink-0 rounded-2xl border border-emerald-200/80 bg-white/90 px-4 py-3 lg:min-w-[230px]">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-xs font-bold text-slate-600">رصيد الحفظ</span>
                  <span
                    dir="ltr"
                    data-testid="asma-memorized-count"
                    className="tabular-nums text-base font-extrabold text-[#0F2C59]"
                  >
                    {memorizationStats.count} / {memorizationStats.total}
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label="تقدم حفظ أسماء الله الحسنى"
                  aria-valuenow={memorizationStats.count}
                  aria-valuemin={0}
                  aria-valuemax={memorizationStats.total}
                  className="mt-2 h-2 w-full overflow-hidden rounded-full bg-emerald-100"
                >
                  <div
                    className="h-full rounded-full bg-[#10B981] transition-all duration-300"
                    style={{ width: `${memorizationStats.percent}%` }}
                  />
                </div>
                <p className="mt-1.5 tabular-nums text-[11px] font-semibold text-[#059669]">
                  {memorizationStats.percent}% مكتمل
                </p>
              </div>
            </div>
          </div>

          {/* Purified Audio Header (Sheikh Sayed Naqshbandi Only; unverified commercial source removed) */}
          <div className="flex flex-col gap-4 border-b border-sky-100 pb-5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-xl font-bold text-[#0F2C59] sm:text-2xl">أسماء الله الحسنى</h2>
              <p className="mt-1 text-xs font-medium text-slate-600 sm:text-sm">
                ٩٩ بطاقة روحانية للحفظ والتدبر والتمييز في المفضلة بصوت الشيخ سيد النقشبندي
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="asma-play-toggle"
                onClick={() => onToggleAsmaVoice(activeAsmaVoice)}
                aria-pressed={isPlayingActiveAsma}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59] sm:text-sm ${
                  isPlayingActiveAsma
                    ? 'bg-[#10B981] text-white hover:bg-[#059669]'
                    : 'bg-[#0F2C59] text-white hover:bg-[#173D7A]'
                }`}
              >
                {isPlayingActiveAsma ? (
                  <>
                    <Pause className="h-4 w-4 fill-current" aria-hidden="true" />
                    <span>إيقاف ({activeAsmaVoice.reciterAr})</span>
                    <WaveIndicator colorClass="bg-white" />
                  </>
                ) : (
                  <>
                    <Volume2 className="h-4 w-4 text-[#FDB813]" aria-hidden="true" />
                    <span>استماع · {activeAsmaVoice.reciterAr}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Audio Voice Selector + Seek Slider when playing */}
          <div className="space-y-3">
            <p className="text-xs font-bold text-slate-600">اختر الصوت المناسب للاستماع:</p>
            <div
              className="flex flex-wrap gap-2"
              role="group"
              aria-label="اختيار صوت أسماء الله الحسنى"
            >
              {ASMA_AL_HUSNA_VOICES.map((voice) => {
                const isSelected = activeAsmaVoice.id === voice.id;
                const isPlayingVoice =
                  playingMedia?.kind === 'asma' && playingMedia.id === voice.id;
                return (
                  <button
                    key={voice.id}
                    type="button"
                    data-testid={`asma-voice-${voice.id}`}
                    onClick={() => handleSelectAsmaVoice(voice)}
                    aria-pressed={isSelected}
                    className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59] ${
                      isSelected
                        ? 'border-[#10B981] bg-[#10B981]/12 text-[#0F2C59]'
                        : 'border-sky-200/80 bg-white/90 text-slate-700 hover:border-[#0F2C59]/40 hover:bg-sky-50/70'
                    }`}
                  >
                    <span>{voice.reciterAr}</span>
                    <span className="text-[11px] font-medium text-slate-500">
                      · {voice.styleAr}
                    </span>
                    {isPlayingVoice && <WaveIndicator colorClass="bg-[#10B981]" />}
                  </button>
                );
              })}
            </div>

            <p
              data-testid="asma-rights-notice"
              className="flex items-start gap-1.5 rounded-xl border border-sky-100 bg-sky-50/60 px-3 py-2 text-[11px] leading-relaxed text-slate-600"
            >
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F2C59]" aria-hidden="true" />
              <span>
                المصدر: {activeAsmaVoice.rights.originName} · {activeAsmaVoice.rights.rightsNoteAr}
              </span>
            </p>

            {isPlayingActiveAsma && (
              <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/50 px-4 py-2.5">
                <div className="flex items-center justify-between text-xs font-bold text-[#0F2C59]">
                  <span>{activeAsmaVoice.reciterAr}</span>
                  <span className="text-[#10B981]">
                    {trackTiming.isBuffering ? 'جاري التحميل...' : 'قيد التشغيل'}
                  </span>
                </div>
                <input
                  type="range"
                  dir="ltr"
                  aria-label="شريط التقدم الصوتي لأسماء الله الحسنى"
                  min={0}
                  max={asmaDuration > 0 ? Math.floor(asmaDuration) : 100}
                  value={
                    asmaDuration > 0
                      ? Math.min(Math.floor(asmaCurrentTime), Math.floor(asmaDuration))
                      : 0
                  }
                  disabled={asmaDuration <= 0}
                  onChange={(e) => onSeekTrack(Number(e.target.value))}
                  className="mt-1.5 h-1.5 w-full cursor-pointer accent-[#10B981] disabled:cursor-default disabled:opacity-50"
                />
                <div
                  dir="ltr"
                  className="mt-1 flex items-center justify-between tabular-nums text-[11px] font-semibold text-slate-500"
                >
                  <span>{formatAudioTime(asmaCurrentTime)}</span>
                  <span>{asmaDuration > 0 ? formatAudioTime(asmaDuration) : '--:--'}</span>
                </div>
              </div>
            )}
          </div>

          {/* Search & Memorization Status Filter Bar */}
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-6">
              <label
                htmlFor="asma-search-input"
                className="mb-1.5 block text-xs font-bold text-slate-600"
              >
                ابحث في الأسماء الحسنى أو معانيها
              </label>
              <div className="relative flex items-center">
                <Search
                  className="pointer-events-none absolute right-3.5 h-4 w-4 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="asma-search-input"
                  data-testid="asma-search-input"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="مثال: الرحمن، اللطيف، الرزق..."
                  className="min-h-[44px] w-full rounded-xl border border-sky-200 bg-white/95 pr-10 pl-10 text-sm text-[#0F2C59] placeholder:text-slate-400 focus:border-[#0F2C59] focus:outline-none focus:ring-2 focus:ring-[#0F2C59]/20"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="مسح البحث"
                    className="absolute left-2 flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-[#0F2C59]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 lg:col-span-6">
              <div
                role="group"
                aria-label="تصفية الأسماء حسب الحفظ والمفضلة"
                className="inline-flex flex-wrap rounded-xl border border-sky-200/80 bg-[#F4F7FA] p-1"
              >
                {(
                  [
                    { id: 'all', label: `الكل (${ASMA_ALLAH_AL_HUSNA.length})` },
                    {
                      id: 'unmemorized',
                      label: `تحتاج حفظ (${ASMA_ALLAH_AL_HUSNA.length - memorizationStats.count})`,
                    },
                    { id: 'memorized', label: `المحفوظة (${memorizationStats.count})` },
                    { id: 'favorites', label: `المفضلة (${favoriteAsmaIds.length})` },
                  ] as const
                ).map((tab) => {
                  const active = memorizedFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      data-testid={`asma-filter-${tab.id}`}
                      onClick={() => {
                        playNavSound();
                        setMemorizedFilter(tab.id);
                      }}
                      aria-pressed={active}
                      className={`min-h-[38px] rounded-lg px-3 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59] ${
                        active
                          ? 'bg-white text-[#0F2C59] shadow-xs'
                          : 'text-slate-600 hover:text-[#0F2C59]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Carousel Navigation Arrows */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  data-testid="asma-carousel-prev"
                  onClick={() => handleScrollCarousel('prev')}
                  aria-label="البطاقة السابقة"
                  className="inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl border border-sky-200 bg-white text-[#0F2C59] transition-colors hover:bg-sky-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59]"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  data-testid="asma-carousel-next"
                  onClick={() => handleScrollCarousel('next')}
                  aria-label="البطاقة التالية"
                  className="inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl border border-sky-200 bg-white text-[#0F2C59] transition-colors hover:bg-sky-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59]"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {/* Vertical Cards Horizontal Swipe Carousel (RTL) */}
          {filteredNames.length === 0 ? (
            <div className="rounded-2xl border border-sky-100 bg-white/75 px-4 py-10 text-center">
              <p className="text-sm font-bold text-[#0F2C59]">
                {searchQuery
                  ? 'لا توجد نتائج مطابقة لبحثك'
                  : memorizedFilter === 'favorites'
                    ? 'لم تضف أي اسم إلى المفضلة بعد — اضغط أيقونة النجمة على أي بطاقة'
                    : memorizedFilter === 'memorized'
                      ? 'لم تحفظ أي اسم بعد — اضغط "تم الحفظ" على أي بطاقة لتبدأ رحلتك!'
                      : 'ما شاء الله! لقد أتممت حفظ جميع الأسماء في هذه القائمة'}
              </p>
              <button
                type="button"
                onClick={() => {
                  playNavSound();
                  setSearchQuery('');
                  setMemorizedFilter('all');
                }}
                className="mt-3 min-h-[42px] rounded-xl bg-sky-50 px-4 text-xs font-bold text-[#0F2C59] hover:bg-sky-100"
              >
                عرض جميع الأسماء (٩٩)
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span>اسحب البطاقات يميناً ويساراً للتصفح والتدبر</span>
                <span className="tabular-nums font-bold text-[#0F2C59]">
                  المعروض: {filteredNames.length} من ٩٩
                </span>
              </div>

              <div
                ref={carouselRef}
                data-testid="asma-carousel-track"
                tabIndex={0}
                aria-label="بطاقات أسماء الله الحسنى القابلة للسحب أفقياً"
                className="no-scrollbar flex touch-pan-x snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-1 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59]"
              >
                {filteredNames.map((entry) => {
                  const isMemorized = memorizedSet.has(entry.number);
                  const isFavorite = favoriteSet.has(entry.number);
                  return (
                    <div
                      key={entry.number}
                      data-testid={`asma-card-${entry.number}`}
                      className={`relative flex min-h-[340px] w-[260px] shrink-0 snap-center flex-col justify-between rounded-3xl border p-5 transition-all sm:w-[280px] ${
                        isMemorized
                          ? 'border-[#10B981]/65 bg-gradient-to-b from-emerald-50/75 via-white to-emerald-50/40 shadow-[0_12px_28px_-14px_rgba(16,185,129,0.35)]'
                          : 'border-sky-200/80 bg-gradient-to-b from-sky-50/55 via-white to-white shadow-[0_12px_28px_-16px_rgba(15,44,89,0.16)] hover:border-sky-300'
                      }`}
                    >
                      {/* Top Index + Favorite Star Row */}
                      <div className="flex items-center justify-between gap-2">
                        <span
                          dir="ltr"
                          className="tabular-nums text-xs font-extrabold text-slate-400"
                        >
                          {String(entry.number).padStart(2, '0')} / 99
                        </span>
                        <div className="flex items-center gap-1.5">
                          {isMemorized && (
                            <span
                              aria-hidden="true"
                              className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#10B981]/15 text-[#059669]"
                            >
                              <Check className="h-3.5 w-3.5 stroke-[2.75]" />
                            </span>
                          )}
                          {onToggleFavoriteAsma && (
                            <button
                              type="button"
                              data-testid={`asma-fav-${entry.number}`}
                              onClick={() => onToggleFavoriteAsma(entry.number)}
                              aria-pressed={isFavorite}
                              aria-label={
                                isFavorite
                                  ? `إزالة ${entry.name} من المفضلة`
                                  : `إضافة ${entry.name} إلى المفضلة`
                              }
                              className={`inline-flex h-8 w-8 items-center justify-center rounded-xl border transition-colors ${
                                isFavorite
                                  ? 'border-[#FDB813] bg-amber-50 text-[#B45309]'
                                  : 'border-sky-100 bg-white text-slate-400 hover:text-[#B45309]'
                              }`}
                            >
                              <Star
                                className={`h-3.5 w-3.5 ${isFavorite ? 'fill-current' : ''}`}
                                aria-hidden="true"
                              />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Middle: Bold Sacred Name + Deep Arabic Meaning */}
                      <div className="my-auto flex flex-col items-center py-4 text-center">
                        <h3 className="font-amiri text-4xl font-bold leading-snug text-[#0F2C59] sm:text-[2.6rem]">
                          {entry.name}
                        </h3>
                        <span
                          aria-hidden="true"
                          className="my-3.5 h-0.5 w-12 rounded-full bg-[#FDB813]/70"
                        />
                        <p className="text-sm leading-relaxed text-slate-600">
                          {entry.meaningAr}
                        </p>
                      </div>

                      {/* Bottom: Memorize Toggle Button */}
                      <button
                        type="button"
                        data-testid={`asma-memorize-${entry.number}`}
                        onClick={() => onToggleMemorizedAsma(entry.number)}
                        aria-pressed={isMemorized}
                        className={`inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl text-xs font-bold transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59] ${
                          isMemorized
                            ? 'bg-[#10B981] text-white shadow-xs hover:bg-[#059669]'
                            : 'border border-sky-200 bg-[#F4F7FA] text-[#0F2C59] hover:border-[#10B981] hover:bg-emerald-50/75'
                        }`}
                      >
                        <Check
                          className={`h-4 w-4 ${isMemorized ? 'stroke-[2.75]' : 'text-[#10B981]'}`}
                          aria-hidden="true"
                        />
                        <span>{isMemorized ? 'تم الحفظ' : 'حفظ الاسم'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </article>
    </section>
  );
}
