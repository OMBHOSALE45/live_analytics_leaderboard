import React, { useEffect, useId, useRef } from 'react';

const STAGE_BANDS = [
  { left: 68, width: 96, useA: true },
  { left: 260, width: 124, useA: false },
  { left: 486, width: 114, useA: true },
  { left: 700, width: 118, useA: false },
  { left: 915, width: 108, useA: true }
];

/**
 * Shared Caster-Desk animated atmosphere backdrop (diagonal arena bands, drifting grid,
 * sweeping light beams, 60fps glowing canvas particles, vignette) using each theme's
 * casterDesk palette tokens.
 */
export function BroadcastBackdropCanvas({
  theme,
  width = 1085,
  height = 610,
  clipPath,
  particleCount = 52,
  showBands = true,
  className = ''
}) {
  const cd = theme?.casterDesk || {};
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const palette = Array.isArray(cd.particlesRgb) && cd.particlesRgb.length > 0
      ? cd.particlesRgb
      : [[245, 190, 103], [192, 132, 252], [255, 245, 255]];

    const particles = Array.from({ length: particleCount }, (_, i) => {
      const col = palette[i % palette.length];
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        r: 1 + Math.random() * 2,
        vy: -(0.22 + Math.random() * 0.52),
        vx: (Math.random() - 0.5) * 0.2,
        phase: Math.random() * Math.PI * 2,
        twinkleSpeed: 0.015 + Math.random() * 0.03,
        baseAlpha: 0.3 + Math.random() * 0.52,
        rgb: col
      };
    });

    let rafId = 0;
    const tick = () => {
      ctx.clearRect(0, 0, width, height);
      for (const p of particles) {
        p.y += p.vy;
        p.x += p.vx;
        p.phase += p.twinkleSpeed;
        if (p.y < -10) {
          p.y = height + 10;
          p.x = Math.random() * width;
        }
        if (p.x < -10) p.x = width + 10;
        if (p.x > width + 10) p.x = -10;

        const twinkle = 0.5 + 0.5 * Math.sin(p.phase);
        const alpha = Math.min(1, p.baseAlpha * (0.45 + 0.65 * twinkle));
        const [r, g, b] = p.rgb;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
        ctx.shadowColor = `rgba(${r}, ${g}, ${b}, ${(alpha * 0.85).toFixed(3)})`;
        ctx.shadowBlur = p.r * 4.2;
        ctx.fill();
      }
      ctx.shadowBlur = 0;
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [cd.particlesRgb, width, height, particleCount]);

  return (
    <>
      <style>{`
        @keyframes cdTitleShimmer {
          0% { background-position: 200% 0; }
          100% { background-position: -40% 0; }
        }
        @keyframes cdStageBeamSweep {
          0% { transform: translateX(-440px) rotate(-20deg); opacity: 0; }
          18% { opacity: 0.9; }
          82% { opacity: 0.9; }
          100% { transform: translateX(1540px) rotate(-20deg); opacity: 0; }
        }
        @keyframes cdGridDrift {
          0% { transform: translate3d(0, 0, 0); }
          100% { transform: translate3d(64px, 64px, 0); }
        }
        @keyframes cdAuraPulse {
          0% { opacity: 0.42; transform: scale(0.96); }
          100% { opacity: 0.84; transform: scale(1.03); }
        }
        @keyframes cdFrameSheen {
          0% { transform: translateX(-140%) skewX(-20deg); opacity: 0; }
          25% { opacity: 0.5; }
          55% { transform: translateX(240%) skewX(-20deg); opacity: 0; }
          100% { transform: translateX(240%) skewX(-20deg); opacity: 0; }
        }
        @keyframes cdReticlePulse {
          0%, 100% { opacity: 0.55; transform: scale(1); }
          50% { opacity: 1; transform: scale(1.08); }
        }
      `}</style>

      <div
        className={`absolute inset-0 pointer-events-none ${className}`}
        style={{
          background: showBands ? (cd.stageBg || theme.bgGrad) : 'transparent',
          clipPath
        }}
      >
        {showBands && theme.bgPhoto && (
          <div
            className="absolute inset-0 bg-cover bg-center"
            style={{
              backgroundImage: `url('${theme.bgPhoto}')`,
              opacity: (theme.bgPhotoOpacity || 0.2) * 0.72,
              mixBlendMode: 'luminosity'
            }}
          />
        )}

        {showBands && (
          <div className="absolute inset-0 overflow-hidden">
            {STAGE_BANDS.map((b, idx) => (
              <div
                key={idx}
                className="absolute -top-16 -bottom-16"
                style={{
                  left: `${b.left}px`,
                  width: `${b.width}px`,
                  background: b.useA ? (cd.bandA || theme.slashColor) : (cd.bandB || theme.slashDeep),
                  transform: 'skewX(-18deg)'
                }}
              />
            ))}
          </div>
        )}

        {/* Drifting Digital Grid */}
        <div
          className="absolute -inset-16"
          style={{
            opacity: showBands ? 0.085 : 0.055,
            backgroundImage: `linear-gradient(${cd.grid || theme.gridLine} 1px, transparent 1px), linear-gradient(90deg, ${cd.grid || theme.gridLine} 1px, transparent 1px)`,
            backgroundSize: '64px 64px',
            animation: 'cdGridDrift 22s linear infinite'
          }}
        />

        {/* Dual Sweeping Light Beams */}
        <div
          className="absolute -top-48 -bottom-48 left-0 w-[230px]"
          style={{
            background: cd.beam || 'linear-gradient(90deg, transparent, rgba(245, 190, 103, 0.16), transparent)',
            animation: 'cdStageBeamSweep 10.5s ease-in-out infinite'
          }}
        />
        <div
          className="absolute -top-48 -bottom-48 left-0 w-[180px]"
          style={{
            background: cd.beam || 'linear-gradient(90deg, transparent, rgba(245, 190, 103, 0.14), transparent)',
            animation: 'cdStageBeamSweep 10.5s ease-in-out -5.25s infinite'
          }}
        />

        {/* 60fps Canvas Particle System */}
        <canvas
          ref={canvasRef}
          width={width}
          height={height}
          className="absolute inset-0 pointer-events-none"
          style={{ width: `${width}px`, height: `${height}px` }}
        />

        {showBands && (
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background: cd.vignette || 'radial-gradient(circle at 50% 45%, transparent 45%, rgba(4, 1, 12, 0.78) 100%)'
            }}
          />
        )}
      </div>
    </>
  );
}

/**
 * Top & bottom HUD framing hairline rules matching Caster Desk.
 */
export function BroadcastHudRules({ theme, insetX = 28, insetY = 16 }) {
  const cd = theme?.casterDesk || {};
  return (
    <>
      <div
        className="absolute h-0 pointer-events-none z-20"
        style={{
          top: `${insetY}px`,
          left: `${insetX}px`,
          right: `${insetX}px`,
          borderTop: `1px solid ${cd.topRuleColor || 'rgba(245, 190, 103, 0.32)'}`
        }}
      />
      <div
        className="absolute h-0 pointer-events-none z-20"
        style={{
          bottom: `${insetY}px`,
          left: `${insetX}px`,
          right: `${insetX}px`,
          borderBottom: `1px solid ${cd.bottomRuleColor || 'rgba(168, 85, 247, 0.35)'}`
        }}
      />
    </>
  );
}

/**
 * Animated pulsing inner corner reticles (matching Caster Desk frames).
 */
export function CornerReticles({ color = '#ffe8ad', size = 20, inset = 10 }) {
  const borderW = 2.5;
  const baseStyle = {
    width: `${size}px`,
    height: `${size}px`,
    borderColor: color,
    animation: 'cdReticlePulse 3.2s ease-in-out infinite'
  };
  return (
    <>
      <span
        className="absolute pointer-events-none z-20"
        style={{ ...baseStyle, top: `${inset}px`, left: `${inset}px`, borderTop: `${borderW}px solid ${color}`, borderLeft: `${borderW}px solid ${color}` }}
      />
      <span
        className="absolute pointer-events-none z-20"
        style={{ ...baseStyle, top: `${inset}px`, right: `${inset}px`, borderTop: `${borderW}px solid ${color}`, borderRight: `${borderW}px solid ${color}` }}
      />
      <span
        className="absolute pointer-events-none z-20"
        style={{ ...baseStyle, bottom: `${inset}px`, left: `${inset}px`, borderBottom: `${borderW}px solid ${color}`, borderLeft: `${borderW}px solid ${color}` }}
      />
      <span
        className="absolute pointer-events-none z-20"
        style={{ ...baseStyle, bottom: `${inset}px`, right: `${inset}px`, borderBottom: `${borderW}px solid ${color}`, borderRight: `${borderW}px solid ${color}` }}
      />
    </>
  );
}

/**
 * Smooth glowing boundary comet racing along the perimeter of a frame/window.
 * Exact perimeter math: P = 2 * width + 2 * height.
 */
export function BoundaryCometBox({
  width,
  height,
  theme,
  pad = 12,
  dashLen = 250,
  durationSec = 5.2,
  mirrored = false
}) {
  const rawUid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const cd = theme?.casterDesk || {};
  const gradStart = cd.cometStops?.[0] || '#b87b22';
  const gradMid = cd.cometStops?.[1] || '#f5be67';
  const gradEnd = cd.cometStops?.[2] || '#ffe8ad';
  const cometGlow = cd.cometGlow || 'rgba(245, 190, 103, 0.78)';

  const svgW = width + pad * 2;
  const svgH = height + pad * 2;
  const perimeter = 2 * (width + height);
  const rightX = pad + width;
  const bottomY = pad + height;
  const midY = pad + Math.round(height / 2);
  const d = `M ${rightX} ${midY} L ${rightX} ${bottomY} L ${pad} ${bottomY} L ${pad} ${pad} L ${rightX} ${pad} Z`;
  const coreGap = Math.max(100, perimeter - dashLen);
  const glowDash = dashLen + 36;
  const glowGap = Math.max(100, perimeter - glowDash);
  const animName = `cdRace_${rawUid}`;
  const gradId = `cdCometGrad_${rawUid}`;

  return (
    <svg
      viewBox={`0 0 ${svgW} ${svgH}`}
      className="absolute pointer-events-none z-30"
      style={{
        left: `${-pad}px`,
        top: `${-pad}px`,
        width: `${svgW}px`,
        height: `${svgH}px`,
        transform: mirrored ? 'scaleX(-1)' : undefined,
        overflow: 'visible'
      }}
      aria-hidden="true"
    >
      <style>{`
        @keyframes ${animName} {
          from { stroke-dashoffset: 0; }
          to { stroke-dashoffset: -${perimeter}; }
        }
        .${animName}-stroke {
          animation: ${animName} ${durationSec}s linear 0s infinite;
        }
      `}</style>
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={gradStart} />
          <stop offset="50%" stopColor={gradMid} />
          <stop offset="100%" stopColor={gradEnd} />
        </linearGradient>
      </defs>

      <path
        className={`${animName}-stroke`}
        d={d}
        fill="none"
        stroke={cometGlow}
        strokeWidth="12"
        strokeLinecap="round"
        strokeDasharray={`${glowDash} ${glowGap}`}
        style={{ filter: 'blur(9px)', opacity: 0.85 }}
      />
      <path
        className={`${animName}-stroke`}
        d={d}
        fill="none"
        stroke={`url(#${gradId})`}
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeDasharray={`${dashLen} ${coreGap}`}
      />
    </svg>
  );
}
