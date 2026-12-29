import React from 'react';

export const PIRATE_STEEL_PLANK_BG = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='24' viewBox='0 0 120 24'%3E%3Crect width='120' height='24' fill='%23181514'/%3E%3Cline x1='0' y1='6' x2='120' y2='6' stroke='%230b0908' stroke-width='0.7' opacity='0.6'/%3E%3Cline x1='0' y1='17' x2='120' y2='17' stroke='%232f2a27' stroke-width='0.6' opacity='0.45'/%3E%3Cpath d='M12,11 L38,10.5 M68,4 L96,4.5 M42,20 L84,19.5' stroke='%233b3430' stroke-width='0.7' opacity='0.35'/%3E%3C/svg%3E")`;

export const PIRATE_CRIMSON_WOOD_BG = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='96' height='24' viewBox='0 0 96 24'%3E%3Crect width='96' height='24' fill='%23781717'/%3E%3Cline x1='0' y1='8' x2='96' y2='8' stroke='%23450909' stroke-width='0.9' opacity='0.55'/%3E%3Cline x1='0' y1='18' x2='96' y2='18' stroke='%23a82c2c' stroke-width='0.6' opacity='0.4'/%3E%3Cpath d='M8,4 L34,4.5 M52,14 L82,13.5' stroke='%23380707' stroke-width='0.8' opacity='0.45'/%3E%3C/svg%3E")`;

export function PirateCrownIcon({ className = 'w-3.5 h-3.5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M5 16L3 5l5.5 5L12 4l3.5 6L21 5l-2 11H5zm14 3c0 .6-.4 1-1 1H6c-.6 0-1-.4-1-1v-1h14v1z" />
    </svg>
  );
}

/**
 * Four metallic 3D iron screw rivets placed cleanly in corners of steel-framed cards.
 */
export function PirateCornerRivets({ size = 5, inset = 4 }) {
  const styleBase = {
    width: `${size}px`,
    height: `${size}px`,
    background: 'radial-gradient(circle at 35% 35%, #d6d0c8 0%, #7d756d 55%, #2a2623 100%)',
    boxShadow: '0 1px 2px rgba(0,0,0,0.85)'
  };
  return (
    <>
      <span className="pointer-events-none absolute rounded-full z-20" style={{ ...styleBase, top: `${inset}px`, left: `${inset}px` }} />
      <span className="pointer-events-none absolute rounded-full z-20" style={{ ...styleBase, top: `${inset}px`, right: `${inset}px` }} />
      <span className="pointer-events-none absolute rounded-full z-20" style={{ ...styleBase, bottom: `${inset}px`, left: `${inset}px` }} />
      <span className="pointer-events-none absolute rounded-full z-20" style={{ ...styleBase, bottom: `${inset}px`, right: `${inset}px` }} />
    </>
  );
}

/**
 * Iron hexagonal pirate shield crest with tiny crossed cutlasses & skull beneath.
 */
export function JollyRogerHexShield({ sizeClass = 'w-12 h-14', label = 'LIVE', sub = '', logo = '' }) {
  return (
    <div className={`${sizeClass} relative flex flex-col items-center justify-center flex-shrink-0 drop-shadow-[0_4px_10px_rgba(0,0,0,0.85)]`}>
      <svg viewBox="0 0 64 74" className="w-full h-full" aria-hidden="true">
        <defs>
          <linearGradient id="jrHexSteel" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#aca59d" />
            <stop offset="50%" stopColor="#5e5750" />
            <stop offset="100%" stopColor="#262320" />
          </linearGradient>
          <linearGradient id="jrHexCore" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#282320" />
            <stop offset="65%" stopColor="#141110" />
            <stop offset="100%" stopColor="#0a0808" />
          </linearGradient>
        </defs>
        <polygon points="32,2 60,15 60,44 32,59 4,44 4,15" fill="url(#jrHexSteel)" stroke="#0d0b0a" strokeWidth="1.5" />
        <polygon points="32,6 55,17 55,42 32,54 9,42 9,17" fill="url(#jrHexCore)" stroke="#7b1919" strokeWidth="1.3" />
        {/* Tiny crossed cutlasses & skull at bottom */}
        <line x1="18" y1="70" x2="46" y2="57" stroke="#c8c2ba" strokeWidth="2" />
        <line x1="46" y1="70" x2="18" y2="57" stroke="#c8c2ba" strokeWidth="2" />
        <circle cx="32" cy="61" r="5" fill="#e6e1d8" stroke="#181412" strokeWidth="1" />
        <circle cx="30" cy="60.5" r="1.1" fill="#181412" />
        <circle cx="34" cy="60.5" r="1.1" fill="#181412" />
      </svg>
      <div className="absolute top-[16%] inset-x-0 flex flex-col items-center justify-center leading-none">
        {logo ? (
          <img src={logo} alt={label || 'Logo'} className="w-6 h-6 object-contain" />
        ) : (
          <>
            <span className="font-esports font-black text-[10.5px] tracking-wider text-[#F5F2EC]">
              {label}
            </span>
            {sub ? (
              <span className="font-mono font-bold text-[8.5px] text-[#e8433a] mt-[1px]">
                {sub}
              </span>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}

/**
 * Header Pirate Captain Skull in Tricorne Hat with Red Bandana & Crossed Cutlasses.
 */
export function PirateHeaderSkullCrest({ className = 'w-14 h-14' }) {
  return (
    <div className={`${className} relative flex-shrink-0 drop-shadow-[0_4px_12px_rgba(0,0,0,0.9)]`}>
      <img
        src="/jolly-roger/header_skull.png"
        alt=""
        className="w-full h-full object-contain select-none"
        draggable={false}
        onError={(e) => { e.currentTarget.style.display = 'none'; }}
      />
    </div>
  );
}

/**
 * Tattered Crimson-Trimmed Black Pirate Flag waving on slanted wooden mast.
 */
export function PirateWavingFlagSvg({ className = 'w-14 h-12' }) {
  return (
    <div className={`${className} relative flex-shrink-0 drop-shadow-[0_3px_8px_rgba(0,0,0,0.85)]`}>
      <svg viewBox="0 0 80 68" className="w-full h-full" aria-hidden="true">
        <line x1="12" y1="66" x2="22" y2="8" stroke="#6b4426" strokeWidth="3.2" strokeLinecap="round" />
        <circle cx="22" cy="7" r="2.5" fill="#9c948b" />
        <path
          d="M22,12 Q44,8 70,15 L63,24 L74,31 L62,38 L69,46 Q45,42 18,45 Z"
          fill="#1b1817"
          stroke="#9e2020"
          strokeWidth="1.6"
        />
        {/* Skull & Crossbones */}
        <line x1="34" y1="36" x2="52" y2="23" stroke="#d9d4cb" strokeWidth="2.2" />
        <line x1="52" y1="36" x2="34" y2="23" stroke="#d9d4cb" strokeWidth="2.2" />
        <circle cx="43" cy="26.5" r="5" fill="#ece7de" />
        <circle cx="41.2" cy="26" r="1.2" fill="#181412" />
        <circle cx="44.8" cy="26" r="1.2" fill="#181412" />
      </svg>
    </div>
  );
}

export function PirateCutlassesSvg({ className = 'w-5 h-4' }) {
  return (
    <svg viewBox="0 0 28 22" className={className} fill="none" aria-hidden="true">
      <path d="M3,19 L22,3 L24,5 L5,21 Z" fill="#dcd7ce" stroke="#181412" strokeWidth="0.9" />
      <path d="M25,19 L6,3 L4,5 L23,21 Z" fill="#c7c1b7" stroke="#181412" strokeWidth="0.9" />
    </svg>
  );
}

/**
 * Deterministic rising pirate ember/ash motes rendered inside an SVG backdrop
 * so existing SVG masks/viewBoxes clip them cleanly.
 */
export function JrEmberField({ width = 1428, height = 803, count = 24 }) {
  const colors = ['#F5F2EC', '#9E1B1B', '#D97736'];
  return (
    <g className="jr-ember-layer" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => {
        const seed = (i * 9301 + 49297) % 233280;
        const r1 = seed / 233280;
        const r2 = ((seed * 7 + 131) % 233280) / 233280;
        const r3 = ((seed * 13 + 733) % 233280) / 233280;
        const r4 = ((seed * 19 + 1901) % 233280) / 233280;
        const dur = (7 + r3 * 8).toFixed(2);
        const delay = (-(r4 * Number(dur))).toFixed(2);
        return (
          <circle
            key={i}
            className="jr-ember"
            cx={Math.round(r1 * width)}
            cy={Math.round(height + 10)}
            r={(1.5 + r2 * 2.4).toFixed(1)}
            fill={colors[i % colors.length]}
            style={{
              '--jr-dx': `${Math.round((r2 - 0.5) * 90)}px`,
              '--jr-dy': `${-Math.round(height * (0.65 + r3 * 0.45))}px`,
              '--jr-op': (0.28 + r2 * 0.44).toFixed(2),
              animationDuration: `${dur}s`,
              animationDelay: `${delay}s`
            }}
          />
        );
      })}
    </g>
  );
}
