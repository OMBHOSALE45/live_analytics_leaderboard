import React from 'react';

export const SAMURAI_SEIGAIHA_DARK_BG = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='36' height='18' viewBox='0 0 36 18'%3E%3Crect width='36' height='18' fill='%2316100f'/%3E%3Ccircle cx='18' cy='18' r='17' fill='none' stroke='%23d4ab4e' stroke-width='0.9' stroke-opacity='0.24'/%3E%3Ccircle cx='18' cy='18' r='12' fill='none' stroke='%23d4ab4e' stroke-width='0.8' stroke-opacity='0.18'/%3E%3Ccircle cx='18' cy='18' r='7' fill='none' stroke='%23d4ab4e' stroke-width='0.8' stroke-opacity='0.15'/%3E%3Ccircle cx='0' cy='9' r='17' fill='none' stroke='%23d4ab4e' stroke-width='0.9' stroke-opacity='0.22'/%3E%3Ccircle cx='0' cy='9' r='12' fill='none' stroke='%23d4ab4e' stroke-width='0.8' stroke-opacity='0.16'/%3E%3Ccircle cx='36' cy='9' r='17' fill='none' stroke='%23d4ab4e' stroke-width='0.9' stroke-opacity='0.22'/%3E%3Ccircle cx='36' cy='9' r='12' fill='none' stroke='%23d4ab4e' stroke-width='0.8' stroke-opacity='0.16'/%3E%3C/svg%3E")`;

export const SAMURAI_SEIGAIHA_CRIMSON_BG = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='16' viewBox='0 0 32 16'%3E%3Crect width='32' height='16' fill='%238c1717'/%3E%3Ccircle cx='16' cy='16' r='15' fill='none' stroke='%23f5d26b' stroke-width='0.9' stroke-opacity='0.26'/%3E%3Ccircle cx='16' cy='16' r='10' fill='none' stroke='%23400707' stroke-width='1' stroke-opacity='0.4'/%3E%3Ccircle cx='0' cy='8' r='15' fill='none' stroke='%23f5d26b' stroke-width='0.9' stroke-opacity='0.22'/%3E%3Ccircle cx='32' cy='8' r='15' fill='none' stroke='%23f5d26b' stroke-width='0.9' stroke-opacity='0.22'/%3E%3C/svg%3E")`;

export const SAMURAI_WASHI_GRAIN_BG = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Cpath d='M6,14 L24,13 M34,9 L56,10 M10,36 L28,37 M32,48 L58,47 M14,54 L26,53' stroke='%238c6d42' stroke-width='0.7' stroke-opacity='0.14'/%3E%3Ccircle cx='14' cy='24' r='0.9' fill='%235c4223' fill-opacity='0.12'/%3E%3Ccircle cx='46' cy='31' r='0.8' fill='%235c4223' fill-opacity='0.13'/%3E%3Ccircle cx='29' cy='8' r='0.7' fill='%235c4223' fill-opacity='0.1'/%3E%3C/svg%3E")`;

export function SamuraiCrownIcon({ className = 'w-3.5 h-3.5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M5 16L3 5l5.5 5L12 4l3.5 6L21 5l-2 11H5zm14 3c0 .6-.4 1-1 1H6c-.6 0-1-.4-1-1v-1h14v1z" />
    </svg>
  );
}

/**
 * Stepped antique gold L-corner filigree brackets giving cards a 3D carved frame feel.
 */
export function SamuraiCornerFiligree({ color = '#e5bd5a', sizeClass = 'w-3 h-3' }) {
  const cornerPath = 'M1,11 L1,1 L11,1 M1,5 L5,5 L5,1';
  return (
    <>
      <svg viewBox="0 0 12 12" className={`pointer-events-none absolute top-[2px] left-[2px] ${sizeClass} z-20`} fill="none" stroke={color} strokeWidth="1.4" aria-hidden="true">
        <path d={cornerPath} />
      </svg>
      <svg viewBox="0 0 12 12" className={`pointer-events-none absolute top-[2px] right-[2px] ${sizeClass} z-20`} fill="none" stroke={color} strokeWidth="1.4" style={{ transform: 'scaleX(-1)' }} aria-hidden="true">
        <path d={cornerPath} />
      </svg>
      <svg viewBox="0 0 12 12" className={`pointer-events-none absolute bottom-[2px] left-[2px] ${sizeClass} z-20`} fill="none" stroke={color} strokeWidth="1.4" style={{ transform: 'scaleY(-1)' }} aria-hidden="true">
        <path d={cornerPath} />
      </svg>
      <svg viewBox="0 0 12 12" className={`pointer-events-none absolute bottom-[2px] right-[2px] ${sizeClass} z-20`} fill="none" stroke={color} strokeWidth="1.4" style={{ transform: 'scale(-1, -1)' }} aria-hidden="true">
        <path d={cornerPath} />
      </svg>
    </>
  );
}

/**
 * Hand-painted feathered sumi-e ink brush seam between Washi parchment and dark charcoal panel.
 */
export function SamuraiBrushEdgeSvg() {
  return (
    <div className="w-7 flex-shrink-0 relative overflow-hidden bg-[#16100f]">
      <svg viewBox="0 0 28 40" preserveAspectRatio="none" className="w-full h-full" aria-hidden="true">
        <path d="M0,0 L20,0 L12,6 L22,12 L10,18 L24,23 L11,29 L21,35 L13,40 L0,40 Z" fill="#e8d5ad" />
        <path d="M13,3 L26,2 L26,5 L10,5 Z" fill="#1b1412" />
        <path d="M17,11 L28,10 L28,14 L14,13 Z" fill="#16100f" />
        <path d="M12,21 L28,19 L28,25 L9,23 Z" fill="#16100f" />
        <path d="M16,32 L28,31 L28,36 L13,34 Z" fill="#16100f" />
        <circle cx="8" cy="14" r="1" fill="#231a17" opacity="0.7" />
        <circle cx="6" cy="27" r="0.9" fill="#231a17" opacity="0.65" />
        <circle cx="11" cy="37" r="0.8" fill="#231a17" opacity="0.7" />
      </svg>
    </div>
  );
}

/**
 * Carved hexagonal crimson & antique brass shield emblem (`FFWS 2026`).
 */
export function SamuraiHexShield({ sizeClass = 'w-12 h-12', label = 'LIVE', sub = '', logo = '' }) {
  return (
    <div className={`${sizeClass} relative flex items-center justify-center flex-shrink-0 drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)]`}>
      <svg viewBox="0 0 60 66" className="w-full h-full" aria-hidden="true">
        <defs>
          <linearGradient id="samuraiHexRim" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f5db86" />
            <stop offset="50%" stopColor="#c89a38" />
            <stop offset="100%" stopColor="#7a5612" />
          </linearGradient>
          <linearGradient id="samuraiHexInner" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#9e1c1c" />
            <stop offset="55%" stopColor="#681010" />
            <stop offset="100%" stopColor="#260c0c" />
          </linearGradient>
        </defs>
        <polygon points="30,2 56,16 56,50 30,64 4,50 4,16" fill="url(#samuraiHexRim)" />
        <polygon points="30,6 52,18 52,48 30,60 8,48 8,18" fill="url(#samuraiHexInner)" stroke="#1b100e" strokeWidth="1.2" />
        <polygon points="30,9.5 48.5,20 48.5,46 30,56.5 11.5,46 11.5,20" fill="none" stroke="#f3d778" strokeOpacity="0.45" strokeWidth="0.9" />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        {logo ? (
          <img src={logo} alt={label || 'Logo'} className="w-6 h-6 object-contain" />
        ) : (
          <>
            <span className="font-esports font-black italic text-[11px] tracking-wider text-[#FAF0D8] drop-shadow">
              {label}
            </span>
            {sub ? (
              <span className="font-mono font-bold text-[8.5px] text-[#F5D26B] mt-0.5">
                {sub}
              </span>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
