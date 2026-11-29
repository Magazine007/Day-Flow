import { useEffect, useState } from 'react';
import { DayFlowLogoMark, MosquePalmSilhouette } from './DayFlowBrandArt';

interface SplashScreenProps {
  onComplete?: () => void;
}

export function SplashScreen({ onComplete }: SplashScreenProps) {
  const [phase, setPhase] = useState<'visible' | 'fading' | 'done'>('visible');

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => {
      setPhase('fading');
    }, 1150);

    const doneTimer = window.setTimeout(() => {
      setPhase('done');
      onComplete?.();
    }, 1550);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onComplete]);

  if (phase === 'done') return null;

  const handleDismiss = () => {
    setPhase('done');
    onComplete?.();
  };

  return (
    <div
      role="status"
      aria-label="شاشة بداية تطبيق DAYFLOW"
      data-testid="splash-screen"
      onClick={handleDismiss}
      className={`fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-between overflow-hidden bg-[linear-gradient(180deg,#08479E_0%,#1568C4_42%,#57A2E6_70%,#F9D276_90%,#F6B546_100%)] text-white transition-opacity duration-400 ${
        phase === 'fading' ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      {/* Radiant Dawn Glow Behind Mosque Horizon */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-12 h-80 bg-[radial-gradient(circle_at_50%_75%,rgba(255,243,196,0.92)_0%,rgba(253,184,19,0.45)_38%,transparent_72%)]"
      />

      {/* Top Spacer */}
      <div className="h-10 sm:h-16" aria-hidden="true" />

      {/* Center Logo & Brand Lockup */}
      <div className="relative z-10 flex flex-col items-center px-6 text-center">
        <div className="animate-sun-pulse">
          <DayFlowLogoMark size="lg" />
        </div>

        <h1
          dir="ltr"
          className="mt-3 text-4xl font-extrabold tracking-[0.14em] text-white drop-shadow-[0_4px_14px_rgba(11,31,68,0.3)] sm:text-5xl"
        >
          DAYFLOW
        </h1>

        <p className="mt-2 text-lg font-bold tracking-wide text-white/95 drop-shadow-xs sm:text-xl">
          حياة منظمة .. بتوازن أروع
        </p>
      </div>

      {/* Bottom Mosque + Palm Silhouette + Loading Indicator */}
      <div className="relative z-10 w-full">
        <MosquePalmSilhouette
          className="mx-auto block h-44 w-full max-w-4xl sm:h-56"
          fillColor="#0B224B"
          windowColor="#FDE68A"
        />

        <div className="bg-[#0B224B] pb-6 pt-1 text-center">
          <div
            aria-hidden="true"
            className="mx-auto mb-2 h-6 w-6 animate-spin rounded-full border-2 border-white/25 border-t-[#FDB813]"
          />
          <p className="text-xs font-semibold text-white/90">جاري التحميل...</p>
        </div>
      </div>
    </div>
  );
}
