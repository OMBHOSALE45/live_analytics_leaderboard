import React, { useEffect, useMemo, useRef, useState } from 'react';
import { resolveBroadcastSlateTheme } from '../utils/broadcastThemes';
import { adminApiFetch } from '../utils/authApi';
import ElectricVoltCasterDesk from './ElectricVoltCasterDesk';
import ValkyrieAeroCasterDesk from './ValkyrieAeroCasterDesk';
import FrostIceCasterDesk from './FrostIceCasterDesk';
import JollyRogerCasterDesk from './JollyRogerCasterDesk';
import {
  formatDayWeekTitle,
  resolveTournamentBrand,
  resolveTournamentSubtitle
} from '../utils/tournamentMeta';

const SPEED_OPTIONS = [
  { id: 'calm', label: 'Calm', value: 1.8 },
  { id: 'normal', label: 'Normal', value: 1 },
  { id: 'hype', label: 'Hype', value: 0.52 }
];

const GLOW_OPTIONS = [
  { id: 'subtle', label: 'Subtle', value: 0.5 },
  { id: 'normal', label: 'Normal', value: 1 },
  { id: 'high', label: 'High', value: 1.55 }
];

const BAND_CONFIGS = [
  { left: 120, width: 170, useA: true },
  { left: 460, width: 220, useA: false },
  { left: 860, width: 200, useA: true },
  { left: 1240, width: 210, useA: false },
  { left: 1620, width: 190, useA: true }
];

/**
 * 1920x1080 (16:9) Animated Esports Caster Desk supporting all 10 global themes,
 * synced opposite-direction boundary comets, 60fps dust particles, sweeping beams,
 * audio equalizers, transparent OBS cam cutouts, and interactive controls.
 */
export default function CastersDeskPanel({
  tournament = null,
  obsMode = false,
  designPresetId = '',
  onUnauthorized = null,
  onTournamentUpdated = null,
  notify = null
}) {
  const theme = resolveBroadcastSlateTheme(designPresetId);
  const cd = theme.casterDesk || {};

  const details = tournament?.tournamentDetails || {};
  const defaultSubtitle = resolveTournamentBrand(
    tournament?.schedule?.header || tournament?.leaderboard?.header || {},
    details
  );
  const defaultDayBadge = details && Number(details.totalDays) > 0
    ? formatDayWeekTitle(details.totalDays, details.currentDay)
    : (resolveTournamentSubtitle(tournament?.schedule?.header || {}, details) || 'DAY 01');
  const defaultCaster1 = String(details.caster1Name || '').trim();
  const defaultCaster2 = String(details.caster2Name || '').trim();
  const defaultHandle1 = String(details.caster1Handle || '').trim();
  const defaultHandle2 = String(details.caster2Handle || '').trim();

  const [speedMode, setSpeedMode] = useState('normal');
  const [glowMode, setGlowMode] = useState('normal');
  const [particlesEnabled, setParticlesEnabled] = useState(true);
  const [transparentCams, setTransparentCams] = useState(obsMode);
  const [uiHidden, setUiHidden] = useState(obsMode);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [savingCasters, setSavingCasters] = useState(false);

  const [overrides, setOverrides] = useState({
    dayBadge: null,
    subtitle: null,
    titleLeft: 'CASTER',
    titleRight: 'DESK',
    watermark: null,
    caster1: null,
    caster2: null,
    handle1: null,
    handle2: null,
    cam1Photo: '',
    cam2Photo: ''
  });

  const dayBadge = overrides.dayBadge !== null ? overrides.dayBadge : defaultDayBadge;
  const subtitle = overrides.subtitle !== null ? overrides.subtitle : defaultSubtitle;
  const titleLeft = overrides.titleLeft;
  const titleRight = overrides.titleRight;
  const watermark = overrides.watermark !== null ? overrides.watermark : theme.label;
  const caster1 = overrides.caster1 !== null ? overrides.caster1 : defaultCaster1;
  const caster2 = overrides.caster2 !== null ? overrides.caster2 : defaultCaster2;
  const handle1 = overrides.handle1 !== null ? overrides.handle1 : defaultHandle1;
  const handle2 = overrides.handle2 !== null ? overrides.handle2 : defaultHandle2;

  const handleSaveCasters = async (payload) => {
    if (typeof onTournamentUpdated !== 'function') return;
    setSavingCasters(true);
    try {
      const res = await adminApiFetch(
        '/api/admin/tournament/details',
        { method: 'POST', body: JSON.stringify(payload) },
        onUnauthorized
      );
      setOverrides((prev) => ({
        ...prev,
        caster1: null,
        caster2: null,
        handle1: null,
        handle2: null
      }));
      onTournamentUpdated(res);
      if (typeof notify === 'function') notify('ok', 'Caster names & handles saved & pushed live');
    } catch (err) {
      if (typeof notify === 'function') notify('err', err?.message || 'Failed to save caster details');
    } finally {
      setSavingCasters(false);
    }
  };

  const previewWrapRef = useRef(null);
  const canvasRef = useRef(null);
  const cometRefs = useRef([]);
  const [stageScale, setStageScale] = useState(obsMode ? 1 : 0.45);

  const speedVal = useMemo(
    () => (SPEED_OPTIONS.find((s) => s.id === speedMode)?.value ?? 1),
    [speedMode]
  );
  const glowVal = useMemo(
    () => (GLOW_OPTIONS.find((g) => g.id === glowMode)?.value ?? 1),
    [glowMode]
  );

  // Strict 1920x1080 scaling for both full-viewport OBS mode and Admin preview
  useEffect(() => {
    if (obsMode) {
      const updateWindowScale = () => {
        const s = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
        if (s > 0) setStageScale(s);
      };
      updateWindowScale();
      window.addEventListener('resize', updateWindowScale);
      return () => window.removeEventListener('resize', updateWindowScale);
    }
    const el = previewWrapRef.current;
    if (!el) return undefined;
    const updateBoxScale = () => {
      const w = el.clientWidth;
      if (w > 0) setStageScale(w / 1920);
    };
    updateBoxScale();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateBoxScale);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', updateBoxScale);
    return () => window.removeEventListener('resize', updateBoxScale);
  }, [obsMode]);

  // Press 'H' to hide/show control UI (when not typing in an input)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== 'h' && e.key !== 'H') return;
      const tag = String(e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      setUiHidden((prev) => {
        const next = !prev;
        if (next) setDrawerOpen(false);
        return next;
      });
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Force synchronous comet animation restart on speed change so both stay locked in phase
  useEffect(() => {
    const els = cometRefs.current.filter(Boolean);
    for (const el of els) {
      el.style.animation = 'none';
    }
    if (els[0]) {
      void els[0].getBoundingClientRect();
    }
    for (const el of els) {
      el.style.animation = '';
    }
  }, [speedVal, theme.id]);

  // 60fps Canvas Particle System (~68 upward-drifting glowing dust particles)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    if (!particlesEnabled) {
      ctx.clearRect(0, 0, 1920, 1080);
      return undefined;
    }

    const palette = Array.isArray(cd.particlesRgb) && cd.particlesRgb.length > 0
      ? cd.particlesRgb
      : [[245, 190, 103], [192, 132, 252], [255, 245, 255]];

    const particles = Array.from({ length: 68 }, (_, i) => {
      const col = palette[i % palette.length];
      return {
        x: Math.random() * 1920,
        y: Math.random() * 1080,
        r: 1.1 + Math.random() * 2.5,
        vy: -(0.28 + Math.random() * 0.72),
        vx: (Math.random() - 0.5) * 0.25,
        phase: Math.random() * Math.PI * 2,
        twinkleSpeed: 0.015 + Math.random() * 0.03,
        baseAlpha: 0.28 + Math.random() * 0.55,
        rgb: col
      };
    });

    let rafId = 0;
    const tick = () => {
      ctx.clearRect(0, 0, 1920, 1080);
      const speedMult = 1 / Math.max(0.25, speedVal);
      for (const p of particles) {
        p.y += p.vy * speedMult;
        p.x += p.vx * speedMult;
        p.phase += p.twinkleSpeed;
        if (p.y < -12) {
          p.y = 1092;
          p.x = Math.random() * 1920;
        }
        if (p.x < -12) p.x = 1932;
        if (p.x > 1932) p.x = -12;

        const twinkle = 0.5 + 0.5 * Math.sin(p.phase);
        const alpha = Math.min(1, p.baseAlpha * (0.45 + 0.65 * twinkle) * (0.7 + 0.3 * glowVal));
        const [r, g, b] = p.rgb;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
        ctx.shadowColor = `rgba(${r}, ${g}, ${b}, ${(alpha * 0.85).toFixed(3)})`;
        ctx.shadowBlur = p.r * 4.5 * glowVal;
        ctx.fill();
      }
      ctx.shadowBlur = 0;
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [particlesEnabled, cd.particlesRgb, speedVal, glowVal]);

  const handlePhotoUpload = (camKey, e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setOverrides((prev) => ({ ...prev, [camKey]: reader.result }));
        setTransparentCams(false);
      }
    };
    reader.readAsDataURL(file);
  };

  // Strict 1920x1080 Geometry: two symmetrical 780x448 frames with 56px center gap
  const CAM_W = 780;
  const CAM_H = 448;
  const CAM_GAP = 56;
  const CAM1_X = 152; // (1920 - (780 * 2 + 56)) / 2
  const CAM2_X = CAM1_X + CAM_W + CAM_GAP; // 988
  const CAM_Y = 336;

  const dualHoleMask = `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080"><rect width="1920" height="1080" fill="white"/><rect x="${CAM1_X}" y="${CAM_Y}" width="${CAM_W}" height="${CAM_H}" fill="black"/><rect x="${CAM2_X}" y="${CAM_Y}" width="${CAM_W}" height="${CAM_H}" fill="black"/></svg>`
  )}")`;

  const waveHeights = [28, 56, 38, 66, 32];
  const cometGradStart = cd.cometStops?.[0] || '#b87b22';
  const cometGradMid = cd.cometStops?.[1] || '#f5be67';
  const cometGradEnd = cd.cometStops?.[2] || '#ffe8ad';
  const cometGlow = cd.cometGlow || 'rgba(245, 190, 103, 0.78)';
  const cometPath = 'M 794 238 L 794 462 L 14 462 L 14 14 L 794 14 Z';

  if (theme.id === 'electric-volt') {
    return (
      <ElectricVoltCasterDesk
        tournament={tournament}
        obsMode={obsMode}
        stageScale={stageScale}
        previewWrapRef={previewWrapRef}
        overrides={overrides}
        setOverrides={setOverrides}
        transparentCams={transparentCams}
        setTransparentCams={setTransparentCams}
        uiHidden={uiHidden}
        setUiHidden={setUiHidden}
        handlePhotoUpload={handlePhotoUpload}
        onSaveCasters={typeof onTournamentUpdated === 'function' ? handleSaveCasters : null}
        savingCasters={savingCasters}
      />
    );
  }

  if (theme.id === 'valkyrie-aero') {
    return (
      <ValkyrieAeroCasterDesk
        tournament={tournament}
        obsMode={obsMode}
        stageScale={stageScale}
        previewWrapRef={previewWrapRef}
        overrides={overrides}
        setOverrides={setOverrides}
        transparentCams={transparentCams}
        setTransparentCams={setTransparentCams}
        uiHidden={uiHidden}
        setUiHidden={setUiHidden}
        handlePhotoUpload={handlePhotoUpload}
        onSaveCasters={typeof onTournamentUpdated === 'function' ? handleSaveCasters : null}
        savingCasters={savingCasters}
      />
    );
  }

  if (theme.id === 'theme-4-frost') {
    return (
      <FrostIceCasterDesk
        tournament={tournament}
        obsMode={obsMode}
        stageScale={stageScale}
        previewWrapRef={previewWrapRef}
        overrides={overrides}
        setOverrides={setOverrides}
        transparentCams={transparentCams}
        setTransparentCams={setTransparentCams}
        uiHidden={uiHidden}
        setUiHidden={setUiHidden}
        handlePhotoUpload={handlePhotoUpload}
        onSaveCasters={typeof onTournamentUpdated === 'function' ? handleSaveCasters : null}
        savingCasters={savingCasters}
      />
    );
  }

  if (theme.id === 'jolly-roger') {
    return (
      <JollyRogerCasterDesk
        tournament={tournament}
        obsMode={obsMode}
        stageScale={stageScale}
        previewWrapRef={previewWrapRef}
        overrides={overrides}
        setOverrides={setOverrides}
        transparentCams={transparentCams}
        setTransparentCams={setTransparentCams}
        uiHidden={uiHidden}
        setUiHidden={setUiHidden}
        handlePhotoUpload={handlePhotoUpload}
        onSaveCasters={typeof onTournamentUpdated === 'function' ? handleSaveCasters : null}
        savingCasters={savingCasters}
      />
    );
  }

  const stage = (
    <div
      data-design={theme.id}
      className="relative w-[1920px] h-[1080px] overflow-hidden select-none box-border"
      style={{
        backgroundColor: transparentCams ? 'transparent' : (cd.bgVoid || '#07020f'),
        fontFamily: "'Chakra Petch', 'Barlow Condensed', sans-serif",
        '--speed': speedVal,
        '--comet-duration': `calc(5.2s * ${speedVal})`,
        '--glow-mult': glowVal
      }}
    >
      <style>{`
        @keyframes cdTitleShimmer {
          0% { background-position: 200% 0; }
          100% { background-position: -40% 0; }
        }
        @keyframes cdBeamSweep {
          0% { transform: translateX(-600px) rotate(-20deg); opacity: 0; }
          18% { opacity: 0.9; }
          82% { opacity: 0.9; }
          100% { transform: translateX(2500px) rotate(-20deg); opacity: 0; }
        }
        @keyframes cdGridDrift {
          0% { transform: translate3d(0, 0, 0); }
          100% { transform: translate3d(64px, 64px, 0); }
        }
        @keyframes cdAuraPulse {
          0% { opacity: calc(0.42 * var(--glow-mult, 1)); transform: scale(0.96); }
          100% { opacity: calc(0.86 * var(--glow-mult, 1)); transform: scale(1.03); }
        }
        @keyframes cdFrameSheen {
          0% { transform: translateX(-140%) skewX(-20deg); opacity: 0; }
          25% { opacity: 0.55; }
          55% { transform: translateX(220%) skewX(-20deg); opacity: 0; }
          100% { transform: translateX(220%) skewX(-20deg); opacity: 0; }
        }
        @keyframes cdReticlePulse {
          0%, 100% { opacity: 0.55; transform: scale(1); }
          50% { opacity: 1; transform: scale(1.08); }
        }
        @keyframes cdEqWave {
          0%, 100% { transform: scaleY(0.32); opacity: 0.48; }
          50% { transform: scaleY(1); opacity: 0.95; }
        }
        @keyframes raceCW {
          from { stroke-dashoffset: 0; }
          to { stroke-dashoffset: -2456; }
        }
        .cd-comet-stroke {
          animation: raceCW var(--comet-duration, 5.2s) linear 0s infinite;
        }
      `}</style>

      {/* BACKDROP LAYER (Dual-Hole Cutout Mask applied when Transparent Cams is ON) */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          maskImage: transparentCams ? dualHoleMask : undefined,
          WebkitMaskImage: transparentCams ? dualHoleMask : undefined,
          maskSize: transparentCams ? '1920px 1080px' : undefined,
          WebkitMaskSize: transparentCams ? '1920px 1080px' : undefined,
          maskRepeat: transparentCams ? 'no-repeat' : undefined,
          WebkitMaskRepeat: transparentCams ? 'no-repeat' : undefined,
          background: cd.stageBg || theme.bgGrad
        }}
      >
        {/* 1. Diagonal Arena Bands (5 skewed -18deg vertical bands) */}
        <div className="absolute inset-0 overflow-hidden">
          {BAND_CONFIGS.map((b, idx) => (
            <div
              key={idx}
              className="absolute -top-24 -bottom-24"
              style={{
                left: `${b.left}px`,
                width: `${b.width}px`,
                background: b.useA ? (cd.bandA || theme.slashColor) : (cd.bandB || theme.slashDeep),
                transform: 'skewX(-18deg)'
              }}
            />
          ))}
        </div>

        {/* 3. Drifting Digital Grid (64px x 64px over 22s linear infinite) */}
        <div
          className="absolute -inset-16"
          style={{
            opacity: 0.08,
            backgroundImage: `linear-gradient(${cd.grid || theme.gridLine} 1px, transparent 1px), linear-gradient(90deg, ${cd.grid || theme.gridLine} 1px, transparent 1px)`,
            backgroundSize: '64px 64px',
            animation: 'cdGridDrift 22s linear infinite'
          }}
        />

        {/* 2. Sweeping Light Beams (2 diagonal -20deg beams, 12s infinite, -6s offset) */}
        <div
          className="absolute -top-64 -bottom-64 left-0 w-[340px]"
          style={{
            background: cd.beam || 'linear-gradient(90deg, transparent, rgba(245, 190, 103, 0.16), transparent)',
            animation: 'cdBeamSweep 12s ease-in-out infinite'
          }}
        />
        <div
          className="absolute -top-64 -bottom-64 left-0 w-[260px]"
          style={{
            background: cd.beam || 'linear-gradient(90deg, transparent, rgba(245, 190, 103, 0.14), transparent)',
            animation: 'cdBeamSweep 12s ease-in-out -6s infinite'
          }}
        />

        {/* 4. 60fps Canvas Particle System */}
        <canvas
          ref={canvasRef}
          width={1920}
          height={1080}
          className="absolute inset-0 w-[1920px] h-[1080px] pointer-events-none"
        />

        {/* Vignette Overlay */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: cd.vignette || 'radial-gradient(circle at 50% 45%, transparent 45%, rgba(4, 1, 12, 0.78) 100%)'
          }}
        />
      </div>

      {/* HUD Top & Bottom Framing Lines (no corner text labels) */}
      <div
        className="absolute top-[28px] left-[48px] right-[48px] h-0 pointer-events-none z-20"
        style={{ borderTop: `1px solid ${cd.topRuleColor || 'rgba(245, 190, 103, 0.32)'}` }}
      />
      <div
        className="absolute bottom-[28px] left-[48px] right-[48px] h-0 pointer-events-none z-20"
        style={{ borderBottom: `1px solid ${cd.bottomRuleColor || 'rgba(168, 85, 247, 0.35)'}` }}
      />

      {/* HEADER (top: 46px) */}
      <header className="absolute top-[46px] inset-x-0 flex flex-col items-center justify-center z-20 pointer-events-none">
        {/* Centered Skewed Day Badge */}
        {dayBadge && (
          <div
            className="px-6 py-1.5 mb-2.5"
            style={{
              transform: 'skewX(-14deg)',
              border: `1.5px solid ${cd.frameBorderColor || theme.frameBorder}`,
              background: `linear-gradient(135deg, ${theme.badgeBg}, rgba(10, 4, 24, 0.92))`,
              boxShadow: `0 0 18px ${theme.frameGlow}`
            }}
          >
            <span
              className="block font-bold uppercase tracking-[0.22em] text-[18px] leading-none"
              style={{
                transform: 'skewX(14deg)',
                color: theme.badgeText,
                fontFamily: "'Teko', 'Chakra Petch', sans-serif"
              }}
            >
              {dayBadge}
            </span>
          </div>
        )}

        {/* Centered Tournament Name Subtitle */}
        {subtitle && (
          <div
            className="font-bold uppercase tracking-[0.42em] text-[22px] leading-none mb-2.5 text-center"
            style={{
              color: cd.subtitleColor || theme.accent,
              fontFamily: "'Chakra Petch', sans-serif",
              textShadow: `0 0 14px ${theme.frameGlow}`
            }}
          >
            {subtitle}
          </div>
        )}

        {/* Main 84px Shimmer Heading flanked by gradient rules */}
        <div className="flex items-center justify-center gap-8 w-full px-20">
          <div
            className="h-[2px] w-[220px] flex-shrink-0"
            style={{ background: `linear-gradient(90deg, transparent, ${theme.accent})` }}
          />
          <h1
            className="text-[84px] font-extrabold italic uppercase tracking-[0.06em] leading-none whitespace-nowrap"
            style={{
              fontFamily: "'Barlow Condensed', sans-serif",
              filter: `drop-shadow(0 6px 18px rgba(0, 0, 0, 0.65))`
            }}
          >
            <span
              style={{
                backgroundImage: cd.shimmerLeft || 'linear-gradient(110deg, #ffffff 30%, #ffe9b8 50%, #ffffff 70%)',
                backgroundSize: '240% 100%',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                animation: 'cdTitleShimmer 6s linear infinite'
              }}
            >
              {titleLeft}
            </span>{' '}
            <span
              style={{
                backgroundImage: cd.shimmerRight || 'linear-gradient(110deg, #d89632 25%, #fff5d1 50%, #e5a846 75%)',
                backgroundSize: '240% 100%',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                animation: 'cdTitleShimmer 6s linear infinite'
              }}
            >
              {titleRight}
            </span>
          </h1>
          <div
            className="h-[2px] w-[220px] flex-shrink-0"
            style={{ background: `linear-gradient(90deg, ${theme.accent}, transparent)` }}
          />
        </div>
      </header>

      {/* OUTER LEFT & RIGHT ANIMATED AUDIO EQUALIZER WAVEFORMS (58px from edges) */}
      <div className="absolute left-[58px] top-[520px] h-[80px] flex items-center gap-[6px] z-20 pointer-events-none">
        {waveHeights.map((h, i) => (
          <span
            key={`eql-${i}`}
            className="w-[5px] rounded-full origin-center"
            style={{
              height: `${h}px`,
              background: cd.eqGrad || theme.accent,
              boxShadow: `0 0 10px ${theme.frameGlow}`,
              animation: `cdEqWave ${0.65 + (i % 3) * 0.2}s ease-in-out ${i * 0.1}s infinite`
            }}
          />
        ))}
      </div>

      <div className="absolute right-[58px] top-[520px] h-[80px] flex items-center gap-[6px] z-20 pointer-events-none">
        {waveHeights.map((h, i) => (
          <span
            key={`eqr-${i}`}
            className="w-[5px] rounded-full origin-center"
            style={{
              height: `${h}px`,
              background: cd.eqGrad || theme.accent,
              boxShadow: `0 0 10px ${theme.frameGlow}`,
              animation: `cdEqWave ${0.7 + ((i + 1) % 3) * 0.2}s ease-in-out ${i * 0.12}s infinite`
            }}
          />
        ))}
      </div>

      {/* MAIN TWO SYMMETRICAL 780x448 CASTER FRAMES (top: 336px, 56px gap) */}
      {[
        { x: CAM1_X, idx: 0, casterName: caster1, photo: overrides.cam1Photo, mirrored: false, label: 'CASTER CAM 1' },
        { x: CAM2_X, idx: 1, casterName: caster2, photo: overrides.cam2Photo, mirrored: true, label: 'CASTER CAM 2' }
      ].map((frame) => {
        const gradId = `cdCometGrad-${theme.id}-${frame.idx}`;
        const coreIdx = frame.idx * 2;
        const glowIdx = frame.idx * 2 + 1;
        return (
          <div
            key={frame.idx}
            className="absolute z-20"
            style={{ left: `${frame.x}px`, top: `${CAM_Y}px`, width: `${CAM_W}px`, height: `${CAM_H}px` }}
          >
            {/* 5a. Pulsing Backlight Aura Halo */}
            <div
              className="absolute -inset-6 rounded-xl pointer-events-none"
              style={{
                background: `radial-gradient(ellipse at 50% 50%, ${cd.auraA || theme.frameGlow} 0%, ${cd.auraB || 'transparent'} 55%, transparent 78%)`,
                filter: 'blur(26px)',
                animation: 'cdAuraPulse 4.8s ease-in-out infinite alternate',
                zIndex: 0
              }}
            />

            {/* Main Frame Box (3px border, optional photo/transparent interior) */}
            <div
              className="relative w-full h-full box-border overflow-hidden flex items-center justify-center z-10"
              style={{
                border: `3px solid ${cd.frameBorderColor || theme.frameBorder}`,
                boxShadow: `0 0 calc(28px * var(--glow-mult, 1)) ${theme.frameGlow}, inset 0 0 0 1px rgba(255, 255, 255, 0.14)`,
                backgroundColor: transparentCams ? 'transparent' : (theme.frameTint || 'rgba(12, 5, 28, 0.72)')
              }}
            >
              {/* Optional uploaded caster preview photo */}
              {!transparentCams && frame.photo && (
                <img
                  src={frame.photo}
                  alt={frame.casterName || frame.label}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              )}

              {/* 5b. Interior Diagonal Light Sheen Sweep (disabled in Transparent Cams) */}
              {!transparentCams && (
                <div
                  className="absolute inset-y-0 left-0 w-[45%] pointer-events-none"
                  style={{
                    background: 'linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.12), transparent)',
                    animation: 'cdFrameSheen 7.5s ease-in-out infinite'
                  }}
                />
              )}

              {/* Placeholder label when not transparent and no photo uploaded */}
              {!transparentCams && !frame.photo && (
                <div className="relative z-10 text-center pointer-events-none opacity-80">
                  <div
                    className="text-lg font-bold uppercase tracking-[0.26em]"
                    style={{ color: theme.accent, fontFamily: "'Chakra Petch', sans-serif" }}
                  >
                    {frame.label}
                  </div>
                  <div
                    className="text-xs mt-1 uppercase tracking-[0.18em]"
                    style={{ color: theme.titlePrimary, fontFamily: "'Chakra Petch', sans-serif" }}
                  >
                    16:9 Broadcast Cutout
                  </div>
                </div>
              )}

              {/* Animated 26px x 26px Inner Corner Reticles */}
              {[
                'top-3 left-3 border-t-[2.5px] border-l-[2.5px]',
                'top-3 right-3 border-t-[2.5px] border-r-[2.5px]',
                'bottom-3 left-3 border-b-[2.5px] border-l-[2.5px]',
                'bottom-3 right-3 border-b-[2.5px] border-r-[2.5px]'
              ].map((cls, rIdx) => (
                <span
                  key={rIdx}
                  className={`absolute w-[26px] h-[26px] pointer-events-none z-20 ${cls}`}
                  style={{
                    borderColor: cometGradEnd,
                    animation: 'cdReticlePulse 3.2s ease-in-out infinite'
                  }}
                />
              ))}
            </div>

            {/* 6. Synced Opposite-Direction Single Boundary Comet (808x476, perimeter 2456) */}
            <svg
              viewBox="0 0 808 476"
              className="absolute -inset-[14px] w-[808px] h-[476px] pointer-events-none z-30"
              style={{
                transform: frame.mirrored ? 'scaleX(-1)' : undefined,
                overflow: 'visible'
              }}
              aria-hidden="true"
            >
              <defs>
                <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor={cometGradStart} />
                  <stop offset="50%" stopColor={cometGradMid} />
                  <stop offset="100%" stopColor={cometGradEnd} />
                </linearGradient>
              </defs>

              {/* Soft Glow Comet Stroke */}
              <path
                ref={(el) => { cometRefs.current[glowIdx] = el; }}
                className="cd-comet-stroke"
                d={cometPath}
                fill="none"
                stroke={cometGlow}
                strokeWidth="14"
                strokeLinecap="round"
                strokeDasharray="310 2146"
                style={{
                  filter: 'blur(10px)',
                  opacity: 'calc(0.85 * var(--glow-mult, 1))'
                }}
              />

              {/* Crisp Core Comet Stroke */}
              <path
                ref={(el) => { cometRefs.current[coreIdx] = el; }}
                className="cd-comet-stroke"
                d={cometPath}
                fill="none"
                stroke={`url(#${gradId})`}
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray="270 2186"
              />
            </svg>

            {/* Optional Skewed Caster Nameplate (bottom: -26px, left: 32px; auto-hidden when empty) */}
            {frame.casterName && (
              <div
                className="absolute -bottom-[26px] left-[32px] z-40 pointer-events-none"
                style={{
                  transform: 'skewX(-14deg)',
                  background: `linear-gradient(135deg, ${theme.badgeBg}, rgba(8, 3, 18, 0.96))`,
                  border: `2px solid ${cd.frameBorderColor || theme.frameBorder}`,
                  borderLeft: `6px solid ${theme.accent}`,
                  boxShadow: `0 10px 26px rgba(0, 0, 0, 0.78), 0 0 18px ${theme.frameGlow}`
                }}
              >
                <div className="px-7 py-2 flex items-center gap-3.5" style={{ transform: 'skewX(14deg)' }}>
                  <span
                    className="text-[13px] font-bold uppercase tracking-[0.26em] opacity-80"
                    style={{ color: cd.subtitleColor || theme.accent, fontFamily: "'Chakra Petch', sans-serif" }}
                  >
                    CASTER
                  </span>
                  <span
                    className="text-[32px] font-extrabold italic uppercase tracking-[0.06em] leading-none"
                    style={{ color: theme.titlePrimary, fontFamily: "'Barlow Condensed', sans-serif" }}
                  >
                    {frame.casterName}
                  </span>
                </div>
              </div>
            )}
          </div>
        );
      })}

      {/* FOOTER (bottom: 58px): Bottom-Right Watermark Only */}
      <footer
        className="absolute bottom-[58px] right-[52px] z-20 pointer-events-none text-[18px] font-bold uppercase tracking-[0.32em]"
        style={{
          color: cd.watermarkColor || 'rgba(255, 232, 173, 0.7)',
          fontFamily: "'Chakra Petch', sans-serif"
        }}
      >
        {watermark}
      </footer>
    </div>
  );

  // Interactive Controls Bar & Quick Edit Drawer
  const controlsOverlay = (
    <>
      {!uiHidden && (
        <div
          className={obsMode
            ? 'fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex flex-wrap items-center gap-2 px-3 py-2 rounded-lg bg-[#0d051c]/90 border border-purple-500/40 backdrop-blur-md text-xs text-white shadow-2xl'
            : 'mt-2 flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-md bg-[#110624]/95 border border-purple-700/60 text-xs text-white'}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] uppercase font-bold text-purple-300 mr-1">Speed:</span>
            {SPEED_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSpeedMode(opt.id)}
                className={`px-2 py-1 rounded font-bold uppercase transition ${
                  speedMode === opt.id
                    ? 'bg-amber-400 text-black'
                    : 'bg-purple-950/80 text-purple-200 hover:bg-purple-900'
                }`}
              >
                {opt.label}
              </button>
            ))}

            <span className="text-[10px] uppercase font-bold text-purple-300 ml-2 mr-1">Glow:</span>
            {GLOW_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setGlowMode(opt.id)}
                className={`px-2 py-1 rounded font-bold uppercase transition ${
                  glowMode === opt.id
                    ? 'bg-cyan-400 text-black'
                    : 'bg-purple-950/80 text-purple-200 hover:bg-purple-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setParticlesEnabled((p) => !p)}
              className={`px-2.5 py-1 rounded font-bold uppercase border transition ${
                particlesEnabled
                  ? 'bg-emerald-950/80 border-emerald-500/60 text-emerald-200'
                  : 'bg-black/50 border-purple-800 text-purple-400'
              }`}
            >
              Particles {particlesEnabled ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => setTransparentCams((t) => !t)}
              className={`px-2.5 py-1 rounded font-bold uppercase border transition ${
                transparentCams
                  ? 'bg-cyan-950/80 border-cyan-400 text-cyan-200'
                  : 'bg-black/50 border-purple-800 text-purple-300'
              }`}
            >
              Transparent Cams {transparentCams ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => setDrawerOpen((d) => !d)}
              className="px-2.5 py-1 rounded font-bold uppercase bg-purple-800/80 hover:bg-purple-700 text-amber-200 transition"
            >
              {drawerOpen ? 'Close Edit' : 'Quick Edit'}
            </button>
            {obsMode && (
              <button
                type="button"
                onClick={() => { setUiHidden(true); setDrawerOpen(false); }}
                className="px-2.5 py-1 rounded font-bold uppercase bg-red-950/80 border border-red-600/50 text-red-200"
                title="Press H to toggle"
              >
                Hide UI (H)
              </button>
            )}
          </div>
        </div>
      )}

      {drawerOpen && !uiHidden && (
        <div
          className={obsMode
            ? 'fixed bottom-16 left-1/2 -translate-x-1/2 z-50 w-[min(92vw,720px)] p-4 rounded-lg bg-[#0d051c]/95 border border-amber-400/50 backdrop-blur-md text-xs text-white shadow-2xl space-y-3'
            : 'mt-2 p-3 rounded-md bg-[#0e0520]/95 border border-amber-400/40 text-xs text-white space-y-2.5'}
        >
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div>
              <label className="block text-[10px] uppercase text-purple-300 mb-0.5">Day Badge</label>
              <input
                type="text"
                value={dayBadge}
                onChange={(e) => setOverrides((p) => ({ ...p, dayBadge: e.target.value }))}
                className="w-full px-2 py-1 rounded bg-black/60 border border-purple-700 text-white"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase text-purple-300 mb-0.5">Tournament Subtitle</label>
              <input
                type="text"
                value={subtitle}
                onChange={(e) => setOverrides((p) => ({ ...p, subtitle: e.target.value }))}
                className="w-full px-2 py-1 rounded bg-black/60 border border-purple-700 text-white"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase text-purple-300 mb-0.5">Title Left</label>
              <input
                type="text"
                value={titleLeft}
                onChange={(e) => setOverrides((p) => ({ ...p, titleLeft: e.target.value }))}
                className="w-full px-2 py-1 rounded bg-black/60 border border-purple-700 text-white"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase text-purple-300 mb-0.5">Title Right</label>
              <input
                type="text"
                value={titleRight}
                onChange={(e) => setOverrides((p) => ({ ...p, titleRight: e.target.value }))}
                className="w-full px-2 py-1 rounded bg-black/60 border border-purple-700 text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div>
              <label className="block text-[10px] uppercase text-purple-300 mb-0.5">Caster 1 Name</label>
              <input
                type="text"
                value={caster1}
                placeholder="Empty = hidden"
                onChange={(e) => setOverrides((p) => ({ ...p, caster1: e.target.value }))}
                className="w-full px-2 py-1 rounded bg-black/60 border border-purple-700 text-white"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase text-purple-300 mb-0.5">Caster 2 Name</label>
              <input
                type="text"
                value={caster2}
                placeholder="Empty = hidden"
                onChange={(e) => setOverrides((p) => ({ ...p, caster2: e.target.value }))}
                className="w-full px-2 py-1 rounded bg-black/60 border border-purple-700 text-white"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase text-purple-300 mb-0.5">Footer Watermark</label>
              <input
                type="text"
                value={watermark}
                onChange={(e) => setOverrides((p) => ({ ...p, watermark: e.target.value }))}
                className="w-full px-2 py-1 rounded bg-black/60 border border-purple-700 text-white"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <label className="cursor-pointer px-2.5 py-1 rounded bg-purple-900 border border-purple-600 text-purple-100 font-bold">
                Upload Cam 1 Photo
                <input type="file" accept="image/*" className="hidden" onChange={(e) => handlePhotoUpload('cam1Photo', e)} />
              </label>
              <label className="cursor-pointer px-2.5 py-1 rounded bg-purple-900 border border-purple-600 text-purple-100 font-bold">
                Upload Cam 2 Photo
                <input type="file" accept="image/*" className="hidden" onChange={(e) => handlePhotoUpload('cam2Photo', e)} />
              </label>
              {typeof onTournamentUpdated === 'function' && (
                <button
                  type="button"
                  disabled={savingCasters}
                  onClick={() => handleSaveCasters({
                    caster1Name: caster1,
                    caster1Handle: handle1,
                    caster2Name: caster2,
                    caster2Handle: handle2
                  })}
                  className="px-3 py-1 rounded bg-cyan-500 text-[#091c2e] font-bold uppercase hover:brightness-110 transition disabled:opacity-60"
                >
                  {savingCasters ? 'Saving...' : 'Save to Live UI'}
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setOverrides({
                dayBadge: null,
                subtitle: null,
                titleLeft: 'CASTER',
                titleRight: 'DESK',
                watermark: null,
                caster1: null,
                caster2: null,
                handle1: null,
                handle2: null,
                cam1Photo: '',
                cam2Photo: ''
              })}
              className="px-2.5 py-1 rounded bg-red-950/70 border border-red-600/50 text-red-200 font-bold"
            >
              Reset Local Overrides
            </button>
          </div>
        </div>
      )}

      {/* Discreet bottom-right 72x72px tap hitbox to restore UI on mobile / OBS interact */}
      {obsMode && uiHidden && (
        <button
          type="button"
          aria-label="Restore Caster Desk Controls"
          onClick={() => setUiHidden(false)}
          className="fixed bottom-0 right-0 w-[72px] h-[72px] z-50 bg-transparent border-0 cursor-pointer opacity-0"
        />
      )}
    </>
  );

  if (obsMode) {
    return (
      <div className="fixed inset-0 w-screen h-screen overflow-hidden flex items-center justify-center bg-transparent">
        <div
          className="relative flex-shrink-0"
          style={{
            width: `${1920 * stageScale}px`,
            height: `${1080 * stageScale}px`
          }}
        >
          <div
            className="origin-top-left"
            style={{
              width: '1920px',
              height: '1080px',
              transform: `scale(${stageScale})`
            }}
          >
            {stage}
          </div>
        </div>
        {controlsOverlay}
      </div>
    );
  }

  return (
    <div>
      <div
        ref={previewWrapRef}
        className="relative w-full overflow-hidden rounded-md border border-purple-700/60 bg-black/50 shadow-2xl"
        style={{ aspectRatio: '16 / 9' }}
      >
        <div
          className="absolute top-0 left-0 origin-top-left"
          style={{ width: '1920px', height: '1080px', transform: `scale(${stageScale})` }}
        >
          {stage}
        </div>
      </div>
      {controlsOverlay}
    </div>
  );
}
