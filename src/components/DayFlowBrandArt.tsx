interface DayFlowLogoMarkProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Custom DAYFLOW emblem matching the brand identity:
 * Warm rising golden sun with short rounded rays behind a broad, rounded white checkmark.
 */
export function DayFlowLogoMark({ className = '', size = 'md' }: DayFlowLogoMarkProps) {
  const dims =
    size === 'sm' ? 'h-9 w-9' : size === 'lg' ? 'h-28 w-28 sm:h-32 sm:w-32' : 'h-20 w-20';

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 120 120"
      className={`${dims} ${className}`}
      fill="none"
    >
      <defs>
        <linearGradient id="dfSunGrad" x1="60" y1="22" x2="60" y2="74" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFE169" />
          <stop offset="55%" stopColor="#FDB813" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
        <linearGradient id="dfWaveGrad" x1="25" y1="54" x2="96" y2="92" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#0F2C59" stopOpacity="0.95" />
        </linearGradient>
        <filter id="dfCheckShadow" x="14" y="24" width="96" height="84" filterUnits="userSpaceOnUse">
          <feDropShadow dx="0" dy="4" stdDeviation="3.5" floodColor="#0F2C59" floodOpacity="0.32" />
        </filter>
      </defs>

      {/* Short rounded sun rays arching above the sun */}
      {[
        -75, -52, -30, -10, 10, 30, 52, 75,
      ].map((deg) => (
        <line
          key={deg}
          x1="60"
          y1="14"
          x2="60"
          y2="24"
          stroke="#FDB813"
          strokeWidth="5.2"
          strokeLinecap="round"
          transform={`rotate(${deg} 60 58)`}
        />
      ))}

      {/* Rising golden sun disc */}
      <circle cx="60" cy="56" r="24" fill="url(#dfSunGrad)" />

      {/* Subtle horizon crest behind the checkmark */}
      <path
        d="M27 65C41 55 56 54 71 63C80 68 88 67 96 62C93 80 78 92 60 92C42 92 29 80 27 65Z"
        fill="url(#dfWaveGrad)"
      />

      {/* Broad white rounded checkmark in foreground */}
      <path
        d="M36 62L52.5 78.5L88 43"
        stroke="#FFFFFF"
        strokeWidth="12.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        filter="url(#dfCheckShadow)"
      />
    </svg>
  );
}

interface MosquePalmSilhouetteProps {
  className?: string;
  fillColor?: string;
  windowColor?: string;
}

/**
 * Serene mosque with domes, twin minarets, and flanking palm trees silhouette.
 * Used vividly on the Splash Screen dawn horizon and subtly inside Light UI cards.
 */
export function MosquePalmSilhouette({
  className = '',
  fillColor = '#0B1F44',
  windowColor = '#FDE68A',
}: MosquePalmSilhouetteProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 800 220"
      preserveAspectRatio="xMidYMax slice"
      className={className}
      fill="none"
    >
      {/* Distant horizon hills */}
      <path
        d="M0 194 Q130 164 260 186 T540 180 T800 188 L800 220 L0 220 Z"
        fill={fillColor}
        opacity="0.45"
      />

      {/* Left Palm Trees */}
      <g fill={fillColor}>
        <path d="M56 218 Q62 175 72 142 L78 143 Q69 178 65 218 Z" />
        <path d="M75 144 C56 128 36 135 28 148 C43 144 59 144 75 144 Z" />
        <path d="M75 144 C58 118 42 114 34 122 C50 124 63 133 75 144 Z" />
        <path d="M75 144 C78 115 95 110 107 118 C92 122 82 132 75 144 Z" />
        <path d="M75 144 C94 128 112 134 120 147 C104 142 90 142 75 144 Z" />
        <path d="M75 144 C92 145 106 156 108 168 C96 157 86 150 75 144 Z" />

        {/* Secondary smaller left palm */}
        <path d="M126 218 Q128 190 132 168 L136 169 Q133 192 132 218 Z" />
        <path d="M134 169 C119 158 106 162 100 172 C112 169 123 169 134 169 Z" />
        <path d="M134 169 C125 151 116 149 110 154 C120 156 128 162 134 169 Z" />
        <path d="M134 169 C143 151 154 149 162 155 C151 157 142 163 134 169 Z" />
        <path d="M134 169 C149 158 161 163 167 173 C156 169 145 169 134 169 Z" />
      </g>

      {/* Right Palm Trees */}
      <g fill={fillColor}>
        <path d="M708 218 Q702 165 690 116 L697 115 Q710 165 717 218 Z" />
        <path d="M693 116 C668 96 644 104 634 122 C653 115 673 115 693 116 Z" />
        <path d="M693 116 C672 86 652 80 642 90 C662 93 678 104 693 116 Z" />
        <path d="M693 116 C697 82 718 76 734 86 C716 90 704 102 693 116 Z" />
        <path d="M693 116 C718 98 740 106 750 123 C731 116 712 115 693 116 Z" />
        <path d="M693 116 C714 120 730 134 734 148 C720 135 706 126 693 116 Z" />

        {/* Secondary right palm */}
        <path d="M640 218 Q638 186 634 160 L639 160 Q644 187 647 218 Z" />
        <path d="M636 160 C620 148 606 152 600 162 C612 159 624 159 636 160 Z" />
        <path d="M636 160 C627 141 616 139 610 145 C621 147 629 153 636 160 Z" />
        <path d="M636 160 C646 141 658 139 666 146 C654 148 645 154 636 160 Z" />
        <path d="M636 160 C652 148 665 153 672 163 C660 159 648 159 636 160 Z" />
      </g>

      {/* Mosque Complex Silhouette */}
      <g fill={fillColor}>
        {/* Left Minaret */}
        <rect x="218" y="96" width="13" height="110" />
        <rect x="214" y="122" width="21" height="4" rx="1" />
        <rect x="215" y="94" width="19" height="4" rx="1" />
        <path d="M219 94 C219 80 224.5 72 224.5 64 C224.5 72 230 80 230 94 Z" />
        <line x1="224.5" y1="58" x2="224.5" y2="65" stroke={fillColor} strokeWidth="2" />

        {/* Far Left Minaret */}
        <rect x="184" y="114" width="10" height="92" />
        <rect x="181" y="136" width="16" height="3.5" rx="1" />
        <path d="M185 114 C185 102 189 95 189 88 C189 95 193 102 193 114 Z" />

        {/* Right Minaret */}
        <rect x="536" y="88" width="14" height="118" />
        <rect x="532" y="118" width="22" height="4" rx="1" />
        <rect x="533" y="86" width="20" height="4" rx="1" />
        <path d="M537 86 C537 70 543 60 543 52 C543 60 549 70 549 86 Z" />
        <line x1="543" y1="45" x2="543" y2="53" stroke={fillColor} strokeWidth="2.2" />

        {/* Side Domes */}
        <path d="M276 166 C276 142 316 142 316 166 Z" />
        <path d="M454 166 C454 142 494 142 494 166 Z" />

        {/* Grand Central Dome */}
        <path d="M332 162 C332 114 438 114 438 162 Z" />
        <path d="M385 104 L385 118" stroke={fillColor} strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="385" cy="102" r="3" />

        {/* Mosque Facade & Base */}
        <rect x="258" y="164" width="254" height="42" rx="2" />
        <rect x="0" y="202" width="800" height="18" />
      </g>

      {/* Warm Glowing Arched Windows on Mosque Drum */}
      <g fill={windowColor} opacity="0.82">
        {[350, 366, 382, 398, 414].map((x) => (
          <path key={x} d={`M${x} 162 L${x} 154 Q${x + 4} 149 ${x + 8} 154 L${x + 8} 162 Z`} />
        ))}
      </g>
    </svg>
  );
}
