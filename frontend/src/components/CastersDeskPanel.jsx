import React, { useEffect, useRef, useState } from 'react';
import {
  SLASH_PARTICLES,
  resolveBroadcastSlateTheme
} from '../utils/broadcastThemes';

/**
 * Casters Desk / "TALENT DESK" (Image 2 layout) across ALL 10 designs.
 * Two side-by-side 16:9 transparent OBS camera cutouts with corner brackets
 * and flanking vertical audio equalizer accents.
 */
export default function CastersDeskPanel({
  obsMode = false,
  designPresetId = '',
  titleFirst = 'TALENT',
  titleSecond = 'DESK'
}) {
  const theme = resolveBroadcastSlateTheme(designPresetId);
  const previewWrapRef = useRef(null);
  const [previewScale, setPreviewScale] = useState(0.65);

  useEffect(() => {
    if (obsMode || !previewWrapRef.current) return undefined;
    const el = previewWrapRef.current;
    const update = () => {
      const w = el.clientWidth;
      if (w > 0) setPreviewScale(Math.min(1, w / 1085));
    };
    update();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(update);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [obsMode]);

  // Two pixel-exact 16:9 camera cutouts centered on 1085x610
  const CAM_W = 448;
  const CAM_H = 252;
  const CAM1_X = 76;
  const CAM2_X = 561; // 76 + 448 + 37 = 561 (right margin = 76)
  const CAM_Y = 196;

  const waveBars = [18, 36, 24, 42, 20];

  const CornerBrackets = () => (
    <>
      <span className="absolute top-2.5 left-2.5 w-3.5 h-3.5 border-t-2 border-l-2 pointer-events-none" style={{ borderColor: theme.titlePrimary }} />
      <span className="absolute top-2.5 right-2.5 w-3.5 h-3.5 border-t-2 border-r-2 pointer-events-none" style={{ borderColor: theme.titlePrimary }} />
      <span className="absolute bottom-2.5 left-2.5 w-3.5 h-3.5 border-b-2 border-l-2 pointer-events-none" style={{ borderColor: theme.titlePrimary }} />
      <span className="absolute bottom-2.5 right-2.5 w-3.5 h-3.5 border-b-2 border-r-2 pointer-events-none" style={{ borderColor: theme.titlePrimary }} />
    </>
  );

  const dualHoleMask = `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1085" height="610" viewBox="0 0 1085 610"><rect width="1085" height="610" fill="white"/><rect x="${CAM1_X}" y="${CAM_Y}" width="${CAM_W}" height="${CAM_H}" fill="black"/><rect x="${CAM2_X}" y="${CAM_Y}" width="${CAM_W}" height="${CAM_H}" fill="black"/></svg>`
  )}")`;

  const stage = (
    <div
      data-design={theme.id}
      className="relative w-[1085px] h-[610px] overflow-hidden select-none box-border"
      style={{
        backgroundColor: obsMode ? 'transparent' : '#09090b',
        fontFamily: theme.fontBody
      }}
    >
      <style>{`
        @keyframes cdWave {
          0%, 100% { transform: scaleY(0.35); opacity: 0.45; }
          50% { transform: scaleY(1); opacity: 0.9; }
        }
      `}</style>

      {/* Data-URI SVG Dual-Hole Cutout Mask (100% transparent OBS cam holes with zero seams) */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          maskImage: obsMode ? dualHoleMask : undefined,
          WebkitMaskImage: obsMode ? dualHoleMask : undefined,
          maskSize: obsMode ? '1085px 610px' : undefined,
          WebkitMaskSize: obsMode ? '1085px 610px' : undefined,
          maskRepeat: obsMode ? 'no-repeat' : undefined,
          WebkitMaskRepeat: obsMode ? 'no-repeat' : undefined,
          backgroundImage: theme.bgGrad
        }}
      >
        {/* Optional subtle theme photo texture */}
        {theme.bgPhoto && (
          <div
            className="absolute inset-0 bg-cover bg-center"
            style={{
              backgroundImage: `url('${theme.bgPhoto}')`,
              opacity: theme.bgPhotoOpacity,
              mixBlendMode: 'luminosity'
            }}
          />
        )}

        {/* Sweeping Diagonal Graphic Slashes */}
        <svg viewBox="0 0 1085 610" className="absolute inset-0 w-full h-full" preserveAspectRatio="none" aria-hidden="true">
          <polygon points="150,0 320,0 140,610 -30,610" fill={theme.slashDeep} />
          <polygon points="460,0 710,0 500,610 250,610" fill={theme.slashColor} />
          <polygon points="840,0 1085,0 910,610 660,610" fill={theme.slashDeep} />
        </svg>

        {/* Subtle Tactical Micro Grid */}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `linear-gradient(${theme.gridLine} 1px, transparent 1px), linear-gradient(90deg, ${theme.gridLine} 1px, transparent 1px)`,
            backgroundSize: '36px 36px',
            opacity: 0.4
          }}
        />

        {/* Floating Subtle Spark Particles */}
        {SLASH_PARTICLES.map((p, idx) => (
          <span
            key={idx}
            className="absolute rounded-full"
            style={{
              left: `${p.x}%`,
              top: `${p.y}%`,
              width: `${p.s}px`,
              height: `${p.s}px`,
              backgroundColor: theme.particle,
              opacity: 0.48
            }}
          />
        ))}
      </div>

      {/* Centered "TALENT DESK" Header flanked by hairline bars */}
      <header className="absolute top-[118px] inset-x-0 flex items-center justify-center gap-4 z-20 pointer-events-none">
        <span className="h-[1.5px] w-14 opacity-45" style={{ backgroundColor: theme.titlePrimary }} />
        <h1
          className="text-[36px] font-black italic uppercase tracking-[0.06em] leading-none"
          style={{
            fontFamily: theme.fontDisplay,
            textShadow: '0 3px 12px rgba(0,0,0,0.28)'
          }}
        >
          <span style={{ color: theme.titlePrimary }}>{titleFirst}</span>{' '}
          <span style={{ color: theme.titleSecondary }}>{titleSecond}</span>
        </h1>
        <span className="h-[1.5px] w-14 opacity-45" style={{ backgroundColor: theme.titlePrimary }} />
      </header>

      {/* Outer Left Minimal Audio Equalizer Bars */}
      <div className="absolute left-[34px] top-[301px] flex items-center gap-[3px] h-10 z-20 pointer-events-none">
        {waveBars.map((h, i) => (
          <span
            key={`l-${i}`}
            className="w-[2.5px] rounded-full origin-center"
            style={{
              height: `${h}px`,
              backgroundColor: theme.titlePrimary,
              animation: `cdWave ${0.7 + (i % 3) * 0.22}s ease-in-out ${i * 0.1}s infinite`
            }}
          />
        ))}
      </div>

      {/* Outer Right Minimal Audio Equalizer Bars */}
      <div className="absolute right-[34px] top-[301px] flex items-center gap-[3px] h-10 z-20 pointer-events-none">
        {waveBars.map((h, i) => (
          <span
            key={`r-${i}`}
            className="w-[2.5px] rounded-full origin-center"
            style={{
              height: `${h}px`,
              backgroundColor: theme.titlePrimary,
              animation: `cdWave ${0.75 + ((i + 1) % 3) * 0.2}s ease-in-out ${i * 0.12}s infinite`
            }}
          />
        ))}
      </div>

      {/* Left Caster Camera Cutout Frame */}
      <div
        className="absolute z-20 box-border flex items-center justify-center"
        style={{
          left: `${CAM1_X}px`,
          top: `${CAM_Y}px`,
          width: `${CAM_W}px`,
          height: `${CAM_H}px`,
          border: `2px solid ${theme.frameBorder}`,
          boxShadow: `0 0 28px ${theme.frameGlow}, inset 0 0 0 1px rgba(255,255,255,0.12)`,
          backgroundColor: obsMode ? 'transparent' : theme.frameTint
        }}
      >
        <CornerBrackets />
        {!obsMode && (
          <div className="text-center pointer-events-none opacity-80">
            <div className="text-xs font-bold uppercase tracking-[0.22em]" style={{ fontFamily: theme.fontMono, color: theme.accent }}>
              CASTER CAM 1
            </div>
            <div className="text-[10px] mt-1 uppercase tracking-wider" style={{ fontFamily: theme.fontMono, color: theme.titlePrimary }}>
              Transparent OBS Cutout
            </div>
          </div>
        )}
      </div>

      {/* Right Caster Camera Cutout Frame */}
      <div
        className="absolute z-20 box-border flex items-center justify-center"
        style={{
          left: `${CAM2_X}px`,
          top: `${CAM_Y}px`,
          width: `${CAM_W}px`,
          height: `${CAM_H}px`,
          border: `2px solid ${theme.frameBorder}`,
          boxShadow: `0 0 28px ${theme.frameGlow}, inset 0 0 0 1px rgba(255,255,255,0.12)`,
          backgroundColor: obsMode ? 'transparent' : theme.frameTint
        }}
      >
        <CornerBrackets />
        {!obsMode && (
          <div className="text-center pointer-events-none opacity-80">
            <div className="text-xs font-bold uppercase tracking-[0.22em]" style={{ fontFamily: theme.fontMono, color: theme.accent }}>
              CASTER CAM 2
            </div>
            <div className="text-[10px] mt-1 uppercase tracking-wider" style={{ fontFamily: theme.fontMono, color: theme.titlePrimary }}>
              Transparent OBS Cutout
            </div>
          </div>
        )}
      </div>

      {/* Bottom Right Subtle Theme Tag */}
      <div
        className="absolute bottom-[28px] right-[76px] text-[10px] font-bold uppercase tracking-[0.22em] opacity-60 pointer-events-none z-20"
        style={{ color: theme.titlePrimary, fontFamily: theme.fontMono }}
      >
        {theme.label}
      </div>
    </div>
  );

  if (obsMode) return stage;

  return (
    <div
      ref={previewWrapRef}
      className="relative w-full overflow-hidden rounded-md border border-purple-700/60 bg-black/50 shadow-2xl"
      style={{ aspectRatio: '1085 / 610' }}
    >
      <div
        className="absolute top-0 left-0 origin-top-left"
        style={{ width: '1085px', height: '610px', transform: `scale(${previewScale})` }}
      >
        {stage}
      </div>
    </div>
  );
}
