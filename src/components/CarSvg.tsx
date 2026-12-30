import React from 'react';
import type { CarModelId } from '../types';

interface CarSvgProps {
  modelId: CarModelId;
  bodyColor: string;
  accentColor: string;
  className?: string;
  speedRatio?: number; // 0..1 for exhaust/headlight glow
  isGhost?: boolean;
  showShadow?: boolean;
}

const CarSvgComponent: React.FC<CarSvgProps> = ({
  modelId,
  bodyColor,
  accentColor,
  className = 'w-20 h-10',
  speedRatio = 0,
  isGhost = false,
  showShadow = true,
}) => {
  const glowIntensity = Math.max(0, Math.min(1, speedRatio));
  const flameLength = 6 + glowIntensity * 22;

  const renderExhaust = (ys: number[], startX = 11) => {
    if (glowIntensity <= 0.14 || isGhost) return null;
    return (
      <g className="exhaust-flame">
        {ys.map((y, idx) => (
          <g key={idx}>
            <path
              d={`M ${startX} ${y - 2.6} L ${startX - flameLength} ${y} L ${startX} ${y + 2.6} Z`}
              fill={glowIntensity > 0.72 ? '#00e5ff' : '#f59e0b'}
              opacity={0.45 + glowIntensity * 0.45}
            />
            <path
              d={`M ${startX} ${y - 1.3} L ${startX - flameLength * 0.65} ${y} L ${startX} ${y + 1.3} Z`}
              fill="#fef9c3"
              opacity={0.85}
            />
          </g>
        ))}
      </g>
    );
  };

  const renderHeadlights = (x: number, y1: number, y2: number) => {
    if (isGhost) return null;
    return (
      <g opacity={0.35 + glowIntensity * 0.45}>
        <polygon points={`${x},${y1 - 2.2} ${x + 14 + glowIntensity * 10},${y1 - 6} ${x + 14 + glowIntensity * 10},${y1 + 2} ${x},${y1 + 2.2}`} fill="url(#beamGrad)" />
        <polygon points={`${x},${y2 - 2.2} ${x + 14 + glowIntensity * 10},${y2 - 2} ${x + 14 + glowIntensity * 10},${y2 + 6} ${x},${y2 + 2.2}`} fill="url(#beamGrad)" />
      </g>
    );
  };

  const wheels = (positions: Array<[number, number, number, number]>) => (
    <g>
      {positions.map(([x, y, w, h], i) => (
        <rect
          key={i}
          x={x}
          y={y}
          width={w}
          height={h}
          rx={2}
          fill="#0b0d12"
          stroke="#272c38"
          strokeWidth={0.8}
        />
      ))}
    </g>
  );

  const shadowEl = showShadow && !isGhost ? (
    <ellipse cx="60" cy="31.5" rx="46" ry="20" fill="rgba(0,0,0,0.45)" />
  ) : null;

  const renderChassis = () => {
    switch (modelId) {
      case 'apex-f1':
        return (
          <g>
            {renderExhaust([30], 13)}
            {renderHeadlights(108, 28, 32)}
            {wheels([
              [22, 6, 17, 9],
              [22, 45, 17, 9],
              [78, 8, 16, 8],
              [78, 44, 16, 8],
            ])}
            {/* Rear wing */}
            <rect x="8" y="10" width="9" height="40" rx="2" fill="#181c24" stroke={accentColor} strokeWidth="1" />
            <rect x="10" y="12" width="5" height="36" rx="1" fill={accentColor} opacity="0.85" />
            {/* Sidepods & tapered nose */}
            <path
              d="M 16 24 L 32 14 L 58 14 L 74 22 L 109 27 C 113 28 113 32 109 33 L 74 38 L 58 46 L 32 46 L 16 36 Z"
              fill={bodyColor}
              stroke="rgba(255,255,255,0.28)"
              strokeWidth="0.9"
            />
            {/* Front wing */}
            <path d="M 101 11 L 111 13 L 114 30 L 111 47 L 101 49 L 104 30 Z" fill="#161922" stroke={accentColor} strokeWidth="0.9" />
            {/* Sidepod air intakes */}
            <rect x="44" y="16" width="16" height="4" rx="1.5" fill={accentColor} opacity="0.9" />
            <rect x="44" y="40" width="16" height="4" rx="1.5" fill={accentColor} opacity="0.9" />
            {/* Cockpit + Halo */}
            <ellipse cx="52" cy="30" rx="12" ry="5.5" fill="#0d1117" />
            <circle cx="50" cy="30" r="3.8" fill={accentColor} />
            <path d="M 46 30 L 62 30" stroke="#1f2937" strokeWidth="1.8" strokeLinecap="round" />
            {/* Center stripe */}
            <rect x="64" y="28.3" width="38" height="3.4" rx="1" fill={accentColor} opacity="0.9" />
          </g>
        );

      case 'phantom':
        return (
          <g>
            {renderExhaust([22, 38], 13)}
            {renderHeadlights(105, 19, 41)}
            {wheels([
              [22, 8, 17, 6.5],
              [22, 45.5, 17, 6.5],
              [76, 8, 17, 6.5],
              [76, 45.5, 17, 6.5],
            ])}
            {/* Widebody coupe silhouette */}
            <path
              d="M 14 15 C 14 11 22 10 38 10 L 82 10 C 98 10 108 14 109 22 L 109 38 C 108 46 98 50 82 50 L 38 50 C 22 50 14 49 14 45 Z"
              fill={bodyColor}
              stroke="rgba(255,255,255,0.24)"
              strokeWidth="0.9"
            />
            {/* Accent side skirts & hood vents */}
            <rect x="34" y="10.5" width="44" height="2.4" rx="1" fill={accentColor} />
            <rect x="34" y="47.1" width="44" height="2.4" rx="1" fill={accentColor} />
            {/* Carbon hood */}
            <path d="M 74 16 L 101 18 L 102 42 L 74 44 Z" fill="#11151d" opacity="0.72" />
            <path d="M 80 22 L 94 23 M 80 38 L 94 37" stroke={accentColor} strokeWidth="1.5" strokeLinecap="round" />
            {/* Greenhouse */}
            <path d="M 32 18 L 68 17 L 78 21 L 78 39 L 68 43 L 32 42 Z" fill="#0f172a" stroke="rgba(255,255,255,0.2)" strokeWidth="0.7" />
            {/* Roof */}
            <rect x="39" y="21" width="24" height="18" rx="3" fill={bodyColor} />
            {/* Ducktail + GT Wing */}
            <rect x="11" y="12" width="7" height="36" rx="1.8" fill="#111827" stroke={accentColor} strokeWidth="1" />
            {/* Headlights / Taillights */}
            <rect x="104" y="15" width="3.5" height="8" rx="1" fill="#e0f2fe" />
            <rect x="104" y="37" width="3.5" height="8" rx="1" fill="#e0f2fe" />
            <rect x="13" y="15" width="2.2" height="8" rx="1" fill="#ef4444" />
            <rect x="13" y="37" width="2.2" height="8" rx="1" fill="#ef4444" />
          </g>
        );

      case 'volt-lmp':
        return (
          <g>
            {renderExhaust([30], 11)}
            {renderHeadlights(108, 20, 40)}
            {wheels([
              [21, 9, 16, 6],
              [21, 45, 16, 6],
              [78, 9, 16, 6],
              [78, 45, 16, 6],
            ])}
            {/* Sculpted LMP endurance shell */}
            <path
              d="M 12 16 Q 24 9 50 9 L 86 11 Q 108 13 111 24 L 111 36 Q 108 47 86 49 L 50 51 Q 24 51 12 44 Z"
              fill={bodyColor}
              stroke="rgba(255,255,255,0.28)"
              strokeWidth="0.9"
            />
            {/* Glowing side energy strips */}
            <path d="M 28 14 Q 60 12 96 16" stroke={accentColor} strokeWidth="2.2" fill="none" strokeLinecap="round" />
            <path d="M 28 46 Q 60 48 96 44" stroke={accentColor} strokeWidth="2.2" fill="none" strokeLinecap="round" />
            {/* Bubble canopy */}
            <path d="M 38 22 C 46 16 74 17 82 25 C 84 28 84 32 82 35 C 74 43 46 44 38 38 C 34 33 34 27 38 22 Z" fill="#090d16" stroke={accentColor} strokeWidth="0.9" />
            {/* Central dorsal fin */}
            <rect x="14" y="28.5" width="30" height="3" rx="1.2" fill="#0f172a" stroke={accentColor} strokeWidth="0.6" />
            {/* Wing */}
            <rect x="10" y="13" width="6" height="34" rx="1.5" fill="#111827" stroke={accentColor} strokeWidth="0.8" />
            {/* LED light bar front */}
            <path d="M 108 19 Q 112 30 108 41" stroke="#dcfce7" strokeWidth="2" fill="none" strokeLinecap="round" />
          </g>
        );

      case 'cobalt-muscle':
        return (
          <g>
            {renderExhaust([21, 39], 12)}
            {renderHeadlights(105, 19, 41)}
            {wheels([
              [22, 8.5, 18, 6],
              [22, 45.5, 18, 6],
              [78, 9, 16, 5.5],
              [78, 45.5, 16, 5.5],
            ])}
            {/* Boxy muscular body */}
            <rect x="13" y="11" width="95" height="38" rx="6" fill={bodyColor} stroke="rgba(255,255,255,0.22)" strokeWidth="0.9" />
            {/* Twin racing stripes */}
            <rect x="13" y="23.5" width="95" height="4.2" fill={accentColor} opacity="0.95" />
            <rect x="13" y="32.3" width="95" height="4.2" fill={accentColor} opacity="0.95" />
            {/* Cabin */}
            <path d="M 32 17 L 66 17 L 74 20 L 74 40 L 66 43 L 32 43 Z" fill="#0d121d" opacity="0.92" />
            <rect x="38" y="20" width="23" height="20" rx="2" fill={bodyColor} />
            <rect x="38" y="23.5" width="23" height="4.2" fill={accentColor} opacity="0.95" />
            <rect x="38" y="32.3" width="23" height="4.2" fill={accentColor} opacity="0.95" />
            {/* Supercharger hood blower */}
            <rect x="81" y="24" width="15" height="12" rx="2" fill="#1f2937" stroke="#9ca3af" strokeWidth="0.9" />
            <line x1="85" y1="24" x2="85" y2="36" stroke="#64748b" strokeWidth="1" />
            <line x1="92" y1="24" x2="92" y2="36" stroke="#64748b" strokeWidth="1" />
            {/* Tail lights */}
            <rect x="12.5" y="15" width="2.2" height="7" rx="0.8" fill="#ef4444" />
            <rect x="12.5" y="38" width="2.2" height="7" rx="0.8" fill="#ef4444" />
            {/* Headlights */}
            <rect x="106" y="15" width="2.6" height="7" rx="0.8" fill="#fef08a" />
            <rect x="106" y="38" width="2.6" height="7" rx="0.8" fill="#fef08a" />
          </g>
        );

      case 'stratos':
        return (
          <g>
            {renderExhaust([24, 36], 15)}
            {renderHeadlights(105, 19, 41)}
            {wheels([
              [22, 8, 17, 6.5],
              [22, 45.5, 17, 6.5],
              [75, 8.5, 16, 6],
              [75, 45.5, 16, 6],
            ])}
            {/* Wedge rally silhouette */}
            <path
              d="M 16 14 L 40 10 L 82 12 L 106 18 L 108 30 L 106 42 L 82 48 L 40 50 L 16 46 Z"
              fill={bodyColor}
              stroke="rgba(255,255,255,0.25)"
              strokeWidth="0.9"
            />
            {/* Bold rally chevron stripes */}
            <polygon points="48,11 64,11 52,30 64,49 48,49 36,30" fill={accentColor} opacity="0.88" />
            {/* Wraparound visor windshield */}
            <path d="M 48 16 C 64 14 78 19 81 30 C 78 41 64 46 48 44 L 54 30 Z" fill="#0d1321" />
            {/* Roof intake */}
            <rect x="33" y="25" width="14" height="10" rx="2" fill="#1f2937" stroke="rgba(255,255,255,0.25)" strokeWidth="0.7" />
            {/* Rally light pod */}
            <g>
              <circle cx="101" cy="22" r="2.6" fill="#fef9c3" />
              <circle cx="103" cy="27.2" r="2.6" fill="#fef9c3" />
              <circle cx="103" cy="32.8" r="2.6" fill="#fef9c3" />
              <circle cx="101" cy="38" r="2.6" fill="#fef9c3" />
            </g>
            {/* Rear louvres */}
            <path d="M 22 18 L 31 18 M 22 24 L 31 24 M 22 36 L 31 36 M 22 42 L 31 42" stroke="#111827" strokeWidth="2" strokeLinecap="round" />
          </g>
        );

      case 'nebula':
        return (
          <g>
            {renderExhaust([22, 38], 12)}
            {renderHeadlights(109, 24, 36)}
            {wheels([
              [22, 8.5, 18, 5.5],
              [22, 46, 18, 5.5],
              [78, 9, 17, 5.5],
              [78, 45.5, 17, 5.5],
            ])}
            {/* Angular cyberpunk stealth wedge */}
            <polygon
              points="12,18 28,10 86,10 112,24 112,36 86,50 28,50 12,42"
              fill={bodyColor}
              stroke={accentColor}
              strokeWidth="1.2"
            />
            {/* Faceted stealth armor lines */}
            <polygon points="18,22 46,16 74,16 98,25 98,35 74,44 46,44 18,38" fill="#111827" opacity="0.55" />
            <line x1="46" y1="16" x2="62" y2="30" stroke={accentColor} strokeWidth="0.8" opacity="0.7" />
            <line x1="46" y1="44" x2="62" y2="30" stroke={accentColor} strokeWidth="0.8" opacity="0.7" />
            {/* Razor canopy */}
            <polygon points="44,21 76,22 86,30 76,38 44,39 38,30" fill="#06080f" stroke={accentColor} strokeWidth="1" />
            {/* Cyber light bar front & rear */}
            <line x1="110" y1="22" x2="110" y2="38" stroke={accentColor} strokeWidth="2.4" strokeLinecap="round" />
            <line x1="13" y1="20" x2="13" y2="40" stroke="#ef4444" strokeWidth="2.2" strokeLinecap="round" />
          </g>
        );

      case 'titan-v12':
        return (
          <g>
            {renderExhaust([25, 35], 10)}
            {renderHeadlights(110, 20, 40)}
            {wheels([
              [24, 9, 17, 6],
              [24, 45, 17, 6],
              [80, 9.5, 16, 5.5],
              [80, 45, 16, 5.5],
            ])}
            {/* Long-tail Le Mans body */}
            <path
              d="M 8 20 L 24 11 L 84 11 Q 108 13 113 26 L 113 34 Q 108 47 84 49 L 24 49 L 8 40 Z"
              fill={bodyColor}
              stroke="rgba(255,255,255,0.26)"
              strokeWidth="0.9"
            />
            {/* Long sculpted center ridge */}
            <path d="M 10 27 L 106 27 L 106 33 L 10 33 Z" fill={accentColor} opacity="0.9" />
            {/* Open-top dual headrest speedster cockpit */}
            <path d="M 42 18 L 72 18 Q 84 22 84 30 Q 84 38 72 42 L 42 42 Z" fill="#0d111a" stroke="rgba(255,255,255,0.18)" strokeWidth="0.8" />
            <rect x="46" y="21" width="16" height="7" rx="2.5" fill={bodyColor} opacity="0.9" />
            <rect x="46" y="32" width="16" height="7" rx="2.5" fill={bodyColor} opacity="0.9" />
            {/* Twin aero vents */}
            <rect x="20" y="16" width="15" height="4" rx="1" fill="#111827" />
            <rect x="20" y="40" width="15" height="4" rx="1" fill="#111827" />
            {/* Headlights */}
            <rect x="107" y="17" width="4" height="6" rx="1" fill="#fef3c7" />
            <rect x="107" y="37" width="4" height="6" rx="1" fill="#fef3c7" />
          </g>
        );

      case 'valkyrie':
      default:
        return (
          <g>
            {renderExhaust([26, 34], 12)}
            {renderHeadlights(108, 20, 40)}
            {wheels([
              [22, 8.5, 17, 6],
              [22, 45.5, 17, 6],
              [78, 9, 16, 5.5],
              [78, 45.5, 16, 5.5],
            ])}
            {/* Sculpted teardrop hypercar */}
            <path
              d="M 12 17 C 18 10 34 9 54 10 L 84 11 C 102 12 110 18 111 26 L 111 34 C 110 42 102 48 84 49 L 54 50 C 34 51 18 50 12 43 Z"
              fill={bodyColor}
              stroke="rgba(255,255,255,0.3)"
              strokeWidth="0.9"
            />
            {/* Aero hood scoop */}
            <path d="M 76 20 L 103 24 L 103 36 L 76 40 Z" fill="#0d111a" opacity="0.65" />
            {/* Signature accent racing curve */}
            <path d="M 22 14 C 48 16 74 16 100 20" stroke={accentColor} strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.92" />
            <path d="M 22 46 C 48 44 74 44 100 40" stroke={accentColor} strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.92" />
            {/* Teardrop cockpit glass */}
            <path d="M 34 22 C 44 16 72 17 82 25 C 85 28 85 32 82 35 C 72 43 44 44 34 38 C 30 33 30 27 34 22 Z" fill="#090d14" stroke="rgba(255,255,255,0.22)" strokeWidth="0.8" />
            <path d="M 52 20 C 62 20 74 23 79 27" stroke="rgba(255,255,255,0.35)" strokeWidth="1.2" fill="none" strokeLinecap="round" />
            {/* Rear GT wing */}
            <rect x="9.5" y="13" width="6.5" height="34" rx="1.6" fill="#111827" stroke={accentColor} strokeWidth="0.9" />
            {/* Front & rear light blades */}
            <rect x="107" y="16" width="3" height="7" rx="1" fill="#e0f2fe" />
            <rect x="107" y="37" width="3" height="7" rx="1" fill="#e0f2fe" />
            <rect x="11" y="17" width="2" height="7" rx="1" fill="#ef4444" />
            <rect x="11" y="36" width="2" height="7" rx="1" fill="#ef4444" />
          </g>
        );
    }
  };

  return (
    <svg
      viewBox="0 0 132 60"
      className={`${className} overflow-visible select-none ${isGhost ? 'opacity-45' : ''}`}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={
        glowIntensity > 0.35 && !isGhost
          ? { filter: `drop-shadow(0 0 ${Math.round(glowIntensity * 10)}px ${bodyColor}55)` }
          : undefined
      }
    >
      <defs>
        <linearGradient id="beamGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#e0f2fe" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#e0f2fe" stopOpacity="0" />
        </linearGradient>
      </defs>
      {shadowEl}
      {renderChassis()}
    </svg>
  );
};

export const CarSvg = React.memo(CarSvgComponent);
