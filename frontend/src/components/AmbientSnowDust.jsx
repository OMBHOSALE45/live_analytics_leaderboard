import React, { useMemo } from 'react';

/**
 * Lightweight GPU-composited drifting snow/dust motes placed strictly behind
 * foreground cards (pointer-events: none). Negative delays populate frame 1.
 */
export default function AmbientSnowDust({
  count = 42,
  fallDistance = 660,
  colors = ['rgba(255,255,255,0.85)', 'rgba(255,229,0,0.65)'],
  className = 'z-[1]'
}) {
  const motes = useMemo(() => (
    Array.from({ length: count }, (_, i) => {
      const seed = (i * 9301 + 49297) % 233280;
      const r1 = seed / 233280;
      const r2 = ((seed * 7 + 131) % 233280) / 233280;
      const r3 = ((seed * 13 + 733) % 233280) / 233280;
      const r4 = ((seed * 19 + 1901) % 233280) / 233280;
      const size = (1.8 + r2 * 3.4).toFixed(1);
      const duration = (8 + r3 * 10).toFixed(2);
      const delay = (-(r4 * Number(duration))).toFixed(2);
      const driftX = Math.round((r1 - 0.5) * 90);
      const opacity = (0.18 + r2 * 0.42).toFixed(2);
      const color = colors[i % colors.length];
      return {
        key: i,
        style: {
          left: `${(r1 * 100).toFixed(2)}%`,
          top: 0,
          width: `${size}px`,
          height: `${size}px`,
          backgroundColor: color,
          boxShadow: `0 0 ${Math.round(Number(size) * 2)}px ${color}`,
          animation: `evAmbientDrift ${duration}s linear ${delay}s infinite`,
          '--p-dx': `${driftX}px`,
          '--p-dy': `${fallDistance}px`,
          '--p-op': opacity
        }
      };
    })
  ), [count, fallDistance, colors]);

  return (
    <div
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
      aria-hidden="true"
    >
      {motes.map((m) => (
        <span
          key={m.key}
          className="absolute rounded-full opacity-0"
          style={m.style}
        />
      ))}
    </div>
  );
}
