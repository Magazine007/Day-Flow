import { Pause, RefreshCw, Shuffle, Volume2 } from 'lucide-react';
import { GreetingAndZikr } from '../utils/prayerTimes';
import { getReciterById, QURAN_RECITERS, QuranVerse } from '../utils/quranVersesDb';
import { playNavSound } from '../utils/soundEngine';
import { DayFlowLogoMark, MosquePalmSilhouette } from './DayFlowBrandArt';

interface GlowingOrbProps {
  greetingInfo: GreetingAndZikr;
  currentVerse: QuranVerse;
  selectedReciterId: string;
  onChangeReciter: (reciterId: string) => void;
  isPlayingVerse: boolean;
  onTogglePlayVerse: (verse: QuranVerse) => void;
  onNextVerse: () => void;
  onRandomVerse: () => void;
  arabicDateLabel: string;
  egyptTimeFormatted: string;
  cityNameAr: string;
}

export function GlowingOrb({
  greetingInfo,
  currentVerse,
  selectedReciterId,
  onChangeReciter,
  isPlayingVerse,
  onTogglePlayVerse,
  onNextVerse,
  onRandomVerse,
  arabicDateLabel,
  egyptTimeFormatted,
  cityNameAr,
}: GlowingOrbProps) {
  const activeReciter = getReciterById(selectedReciterId);

  return (
    <section
      aria-label="الترحيب والشريك الافتراضي"
      className="dayflow-card-warm relative overflow-hidden rounded-3xl p-5 sm:p-6"
    >
      {/* Bright Sky-Blue & Warm Sun Light-Mode Backdrop + Subtle Mosque & Palms Silhouette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_18%,rgba(253,184,19,0.2)_0%,rgba(224,242,254,0.48)_48%,transparent_80%)]"
      />
      <MosquePalmSilhouette
        className="pointer-events-none absolute inset-x-0 bottom-0 h-32 w-full opacity-[0.07]"
        fillColor="#0F2C59"
        windowColor="#FDB813"
      />

      {/* Relative content layer above pastel backdrop */}
      <div className="relative z-10">
        {/* Quiet unboxed date/time metadata */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-slate-600">
          <span>{arabicDateLabel}</span>
          <div className="flex items-center gap-2 tabular-nums">
            <span>{cityNameAr}</span>
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-[#0F2C59]">{egyptTimeFormatted}</span>
          </div>
        </div>

        {/* New DAYFLOW Rising Sun + Rounded White Checkmark Emblem */}
        <div className="mt-4 flex flex-col items-center text-center sm:mt-5">
          <button
            type="button"
            onClick={() => {
              playNavSound();
              onNextVerse();
            }}
            aria-label="عرض آية قرآنية أخرى"
            className="group relative flex h-24 w-24 cursor-pointer items-center justify-center rounded-full bg-[radial-gradient(circle,#0E54B5_0%,#1D70D4_70%,rgba(224,242,254,0.2)_100%)] p-2 shadow-[0_10px_26px_rgba(14,84,181,0.22)] transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59] focus-visible:ring-offset-4 active:scale-95"
          >
            <DayFlowLogoMark size="md" className="animate-sun-pulse" />
          </button>

          <p
            dir="ltr"
            className="mt-2 text-lg font-extrabold tracking-[0.18em] text-[#0F2C59]"
          >
            DAYFLOW
          </p>
          <p className="text-[11px] font-bold text-[#B45309]">حياة منظمة .. بتوازن أروع</p>

          <h1 className="mt-2.5 text-balance text-2xl font-bold tracking-tight text-[#0F2C59] sm:text-[26px]">
            {greetingInfo.greeting}
          </h1>
          <p className="mt-1 max-w-md text-sm leading-relaxed text-slate-600">
            {greetingInfo.subtitle}
          </p>

          {/* Multi-Reciter Quran Ayah Player */}
          <div className="mt-5 w-full border-t border-slate-200/80 pt-4 text-right">
            {/* Reciter Selector Row above Ayah */}
            <div className="mb-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="orb-reciter-select"
                  className="text-xs font-bold text-slate-600"
                >
                  اختر القارئ المفضل:
                </label>
                <select
                  id="orb-reciter-select"
                  data-testid="orb-reciter-select"
                  aria-label="اختيار القارئ"
                  value={activeReciter.id}
                  onChange={(e) => onChangeReciter(e.target.value)}
                  className="min-h-[40px] max-w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-[#0F2C59] shadow-2xs focus:border-[#0F2C59] focus:outline-none focus:ring-2 focus:ring-[#0F2C59]/20"
                >
                  {QURAN_RECITERS.map((reciter) => (
                    <option key={reciter.id} value={reciter.id}>
                      {reciter.nameAr} ({reciter.styleAr})
                    </option>
                  ))}
                </select>
              </div>

              {/* Quick selection reciter buttons */}
              <div
                className="flex flex-wrap gap-1.5"
                role="group"
                aria-label="أزرار اختيار القارئ السريعة"
              >
                {QURAN_RECITERS.map((reciter) => {
                  const selected = reciter.id === activeReciter.id;
                  return (
                    <button
                      key={reciter.id}
                      type="button"
                      data-testid={`orb-reciter-btn-${reciter.id}`}
                      onClick={() => onChangeReciter(reciter.id)}
                      aria-pressed={selected}
                      className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-lg border px-2.5 text-[11px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59] ${
                        selected
                          ? 'border-[#0F2C59] bg-[#0F2C59] text-white'
                          : 'border-slate-200 bg-white/85 text-slate-600 hover:border-slate-300 hover:text-[#0F2C59]'
                      }`}
                    >
                      {reciter.nameAr}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-[#B45309]">
                  {currentVerse.surahNameAr} · الآية {currentVerse.ayahNumber}
                </p>
                <p data-testid="orb-active-reciter-label" className="text-[11px] font-medium text-slate-500">
                  الشيخ {activeReciter.nameAr} · {currentVerse.themeAr}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  data-testid="orb-listen-ayah"
                  onClick={() => onTogglePlayVerse(currentVerse)}
                  aria-pressed={isPlayingVerse}
                  aria-label={
                    isPlayingVerse
                      ? `إيقاف تلاوة ${currentVerse.surahNameAr}`
                      : `استماع للآية من ${currentVerse.surahNameAr}`
                  }
                  className={`inline-flex min-h-[42px] shrink-0 whitespace-nowrap items-center gap-2 rounded-xl border px-3 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59] ${
                    isPlayingVerse
                      ? 'border-[#10B981] bg-[#10B981]/15 text-[#0F2C59]'
                      : 'border-[#FDB813]/55 bg-amber-50/75 text-[#0F2C59] hover:border-[#FDB813] hover:bg-amber-100/75'
                  }`}
                >
                  {isPlayingVerse ? (
                    <>
                      <Pause className="h-3.5 w-3.5 fill-current text-[#10B981]" aria-hidden="true" />
                      <span>إيقاف</span>
                      {/* Calm animated audio waves while reciting */}
                      <span
                        aria-hidden="true"
                        data-testid="ayah-audio-waves"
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
                  data-testid="orb-next-ayah"
                  onClick={() => {
                    playNavSound();
                    onNextVerse();
                  }}
                  className="inline-flex min-h-[42px] shrink-0 whitespace-nowrap items-center gap-1 rounded-xl px-2.5 text-xs font-semibold text-[#0F2C59] transition-colors hover:bg-sky-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59]"
                  aria-label="الآية التالية"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>آية أخرى</span>
                </button>

                <button
                  type="button"
                  data-testid="orb-random-ayah"
                  onClick={() => {
                    playNavSound();
                    onRandomVerse();
                  }}
                  className="inline-flex min-h-[42px] shrink-0 whitespace-nowrap items-center gap-1 rounded-xl px-2.5 text-xs font-semibold text-[#0F2C59] transition-colors hover:bg-sky-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59]"
                  aria-label="اختيار آية عشوائية"
                >
                  <Shuffle className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                  <span>عشوائي</span>
                </button>
              </div>
            </div>

            <p
              data-testid="daily-ayah-text"
              className="font-amiri mt-2.5 text-xl leading-loose text-[#0F2C59] sm:text-[22px]"
            >
              ﴿{currentVerse.text}﴾
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
