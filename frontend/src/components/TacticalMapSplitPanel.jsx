import React, { useEffect, useState } from 'react';
import { resolveBroadcastMediaUrl } from '../utils/broadcastThemes';

function formatMMSS(sec) {
  const safe = Math.max(0, Math.ceil(Number(sec) || 0));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Tactical Map + Live Game Split UI (1920x1080 scaled to viewport):
 * - Left (~40%): MAP FEED + zone circles + shrinking ticker
 * - Right (~60%): LIVE GAME FEED 16:9 transparent cutout
 */
export default function TacticalMapSplitPanel({
  tournament = null,
  liveState = null,
  obsMode = false,
  designPresetId = ''
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [zoneSession, setZoneSession] = useState(null);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 500);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    let active = true;
    const key = typeof window !== 'undefined' ? (new URLSearchParams(window.location.search).get('key') || '').trim() : '';
    const qs = key ? `?key=${encodeURIComponent(key)}` : '';
    const fetchZone = async () => {
      try {
        const res = await fetch(`/api/zone/state${qs}`, { cache: 'no-store' });
        if (!res.ok) return;
        const json = await res.json();
        if (active && json) setZoneSession(json);
      } catch {}
    };
    fetchZone();
    const poll = setInterval(fetchZone, 2000);
    return () => {
      active = false;
      clearInterval(poll);
    };
  }, []);

  const sched = tournament?.schedule || {};
  const fixtures = Array.isArray(sched.fixtures) ? sched.fixtures : [];
  const activeFixture = fixtures.find((f) => f?.status === 'Live')
    || fixtures.find((f) => f?.status === 'Next Up')
    || fixtures[0]
    || null;
  const mapPhoto = resolveBroadcastMediaUrl(activeFixture?.mapPhoto);

  // Compute live zone countdown text
  let zoneStatusText = 'SAFE ZONE';
  let zoneTimeText = 'STANDBY';
  const phases = Array.isArray(zoneSession?.phases) && zoneSession.phases.length > 0
    ? zoneSession.phases
    : (Array.isArray(tournament?.zoneConfig?.phases) ? tournament.zoneConfig.phases : []);
  if (zoneSession?.active && zoneSession?.startedAtMs && phases.length > 0) {
    let elapsed = Math.max(0, (nowMs - Number(zoneSession.startedAtMs)) / 1000 + (Number(zoneSession.offsetSec) || 0));
    const firstAppear = Math.max(0, Number(zoneSession.firstZoneAppearSec ?? tournament?.zoneConfig?.firstZoneAppearSec) || 0);
    if (firstAppear > 0 && elapsed < firstAppear) {
      zoneStatusText = '1ST ZONE APPEARS IN';
      zoneTimeText = formatMMSS(firstAppear - elapsed);
    } else {
      elapsed = Math.max(0, elapsed - firstAppear);
      let found = false;
      for (const p of phases) {
        const delaySec = Math.max(1, Number(p.delaySec) || 90);
        const shrinkSec = Math.max(1, Number(p.shrinkSec) || 30);
        if (elapsed < delaySec) {
          zoneStatusText = 'SAFE ZONE SHRINKING IN';
          zoneTimeText = formatMMSS(delaySec - elapsed);
          found = true;
          break;
        }
        elapsed -= delaySec;
        if (elapsed < shrinkSec) {
          zoneStatusText = 'SAFE ZONE IS SHRINKING';
          zoneTimeText = formatMMSS(shrinkSec - elapsed);
          found = true;
          break;
        }
        elapsed -= shrinkSec;
      }
      if (!found) {
        zoneStatusText = 'FINAL ZONE';
        zoneTimeText = 'COMPLETE';
      }
    }
  }

  // Alive teams for deployment dots (placed deterministically around map safe zone)
  const teams = Array.isArray(liveState?.leaderboard) ? liveState.leaderboard : [];
  const aliveTeams = teams.filter((t) => Number(t?.alive) > 0).slice(0, 12);
  const deployCoords = [
    [34, 30], [58, 28], [46, 52], [28, 56], [68, 50], [42, 74],
    [76, 32], [22, 40], [60, 70], [82, 58], [30, 72], [50, 18]
  ];

  const docDesign = typeof document !== 'undefined' ? (document.documentElement?.getAttribute('data-design') || '') : '';
  const activeDesign = String(designPresetId || docDesign || 'electric-volt').trim();
  const isCelestial = activeDesign === 'theme-8-celestial-amethyst';
  const isVolt = !activeDesign || activeDesign === 'electric-volt';
  const accent = isCelestial ? '#F7B267' : (isVolt ? '#FFE500' : '#F6C33B');
  const secondary = isCelestial ? '#B366FF' : (isVolt ? '#1D52FF' : '#7E22CE');
  const bgSolid = isCelestial ? '#0B0618' : '#141418';
  const panelBg = isCelestial ? '#140826' : '#141418';
  const gridLine = isCelestial ? 'rgba(179,102,255,0.09)' : 'rgba(255,255,255,0.04)';
  const frameStroke = isCelestial ? 'rgba(247,178,103,0.55)' : '#5b6172';
  const panelBorder = isCelestial ? 'rgba(247,178,103,0.48)' : 'rgba(255,255,255,0.22)';
  const tabTextColor = isCelestial ? '#140826' : '#141418';
  const stageBgImage = isCelestial
    ? `linear-gradient(${gridLine} 1px, transparent 1px), linear-gradient(90deg, ${gridLine} 1px, transparent 1px), linear-gradient(155deg, #27134d 0%, #0b0618 100%)`
    : `linear-gradient(${gridLine} 1px, transparent 1px), linear-gradient(90deg, ${gridLine} 1px, transparent 1px)`;

  // Right 16:9 transparent cutout window inside 1085x610 canvas
  const FEED_X = 468;
  const FEED_Y = 148;
  const FEED_W = 584;
  const FEED_H = 328;

  const cutoutClipPath = obsMode
    ? `polygon(evenodd, 0 0, 1085px 0, 1085px 610px, 0 610px, 0 0, ${FEED_X}px ${FEED_Y}px, ${FEED_X}px ${FEED_Y + FEED_H}px, ${FEED_X + FEED_W}px ${FEED_Y + FEED_H}px, ${FEED_X + FEED_W}px ${FEED_Y}px, ${FEED_X}px ${FEED_Y}px)`
    : undefined;

  return (
    <div
      data-design={activeDesign}
      className="relative w-[1085px] h-[610px] overflow-hidden select-none box-border"
      style={{
        backgroundColor: obsMode ? 'transparent' : bgSolid,
        fontFamily: "'Barlow Condensed', 'Inter', sans-serif"
      }}
    >
      {/* Matte Dark Beveled Outer Frame (cutout hole leaves Right 16:9 game feed transparent in OBS) */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundColor: bgSolid,
          backgroundImage: stageBgImage,
          backgroundSize: isCelestial ? '42px 42px, 42px 42px, 100% 100%' : '42px 42px',
          clipPath: cutoutClipPath
        }}
      >
        <svg viewBox="0 0 1085 610" className="w-full h-full" preserveAspectRatio="none" aria-hidden="true">
          <polyline points="0,78 0,26 26,0 1059,0 1085,26 1085,78" fill="none" stroke={frameStroke} strokeWidth="3" />
          <polyline points="0,532 0,584 26,610 1059,610 1085,584 1085,532" fill="none" stroke={frameStroke} strokeWidth="3" />
          {/* Top & Bottom Accent Trim Bars */}
          <rect x="44" y="2" width="128" height="6" fill={accent} />
          <rect x="190" y="2" width="60" height="6" fill={secondary} />
          <rect x="835" y="2" width="60" height="6" fill={secondary} />
          <rect x="913" y="2" width="128" height="6" fill={accent} />
          <rect x="44" y="602" width="128" height="6" fill={accent} />
          <rect x="190" y="602" width="60" height="6" fill={secondary} />
          <rect x="835" y="602" width="60" height="6" fill={secondary} />
          <rect x="913" y="602" width="128" height="6" fill={accent} />
        </svg>
      </div>

      {/* LEFT PANEL (~40%): MAP FEED */}
      <section className="absolute left-[26px] top-[92px] w-[420px] h-[458px] z-20 flex flex-col">
        <div
          className="px-4 pr-7 py-1.5 w-fit font-esports font-black italic text-[17px] uppercase tracking-wider leading-none z-10"
          style={{
            backgroundColor: accent,
            color: tabTextColor,
            clipPath: 'polygon(0 0, 100% 0, calc(100% - 14px) 100%, 0 100%)'
          }}
        >
          MAP FEED
        </div>

        <div
          className="relative flex-1 overflow-hidden"
          style={{ backgroundColor: isCelestial ? '#1C0936' : '#1e1e24', border: `1px solid ${panelBorder}` }}
        >
          {mapPhoto ? (
            <img src={mapPhoto} alt={activeFixture?.mapName || 'Tactical Map'} className="w-full h-full object-cover opacity-80" />
          ) : (
            <div
              className="w-full h-full"
              style={{
                background: isCelestial
                  ? 'radial-gradient(circle at 50% 48%, #3B1366 0%, #1C0936 58%, #07030F 100%)'
                  : 'radial-gradient(circle at 50% 48%, #283548 0%, #192230 58%, #101520 100%)'
              }}
            />
          )}

          {/* Safe Zone Concentric Circles + Deployment Arrow */}
          <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true">
            <circle cx="50" cy="48" r="34" fill="none" stroke={secondary} strokeWidth="0.9" strokeOpacity="0.9" />
            <circle cx="50" cy="48" r="21" fill="none" stroke={accent} strokeWidth="1" strokeDasharray="3 2" />
            <circle cx="50" cy="48" r="10" fill={accent} fillOpacity="0.12" stroke={accent} strokeWidth="0.8" />
            <line x1="30" y1="22" x2="48" y2="46" stroke={accent} strokeWidth="1" strokeDasharray="2 1.5" />
          </svg>

          {/* Alive Team Deployment Pins */}
          {aliveTeams.map((t, i) => {
            const [x, y] = deployCoords[i % deployCoords.length];
            const tag = String(t.clanTag || t.name || `T${i + 1}`).slice(0, 4).toUpperCase();
            return (
              <div
                key={t.id || tag}
                className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center pointer-events-none"
                style={{ left: `${x}%`, top: `${y}%` }}
              >
                <span
                  className="w-5 h-5 rounded-full border-2 flex items-center justify-center text-[7px] font-black text-white shadow"
                  style={{ borderColor: t.color || accent, backgroundColor: panelBg }}
                >
                  {tag.slice(0, 2)}
                </span>
                <span
                  className="px-1 text-[8px] font-bold uppercase text-white leading-tight mt-0.5 rounded-xs"
                  style={{ backgroundColor: panelBg }}
                >
                  {tag}
                </span>
              </div>
            );
          })}
        </div>

        {/* Bottom Safe Zone Ticker */}
        <div
          className="h-[34px] flex items-center justify-center gap-2 text-[14px] font-bold uppercase tracking-wider tabular-nums"
          style={{
            backgroundColor: panelBg,
            borderLeft: `1px solid ${panelBorder}`,
            borderRight: `1px solid ${panelBorder}`,
            borderBottom: `1px solid ${panelBorder}`
          }}
        >
          <span style={{ color: accent }}>⌛</span>
          <span className="text-white">{zoneStatusText}</span>
          <span style={{ color: accent }}>{zoneTimeText}</span>
        </div>
      </section>

      {/* RIGHT PANEL (~60%): LIVE GAME FEED */}
      <section
        className="absolute z-20"
        style={{ left: `${FEED_X}px`, top: `${FEED_Y - 26}px`, width: `${FEED_W}px`, height: `${FEED_H + 26}px` }}
      >
        {/* Top Row: Skewed Accent Banner + LIVE Dot */}
        <div className="h-[26px] flex items-end justify-between">
          <div
            className="px-4 pr-7 py-1 font-esports font-black italic text-[15px] uppercase tracking-wider leading-none"
            style={{
              backgroundColor: accent,
              color: tabTextColor,
              clipPath: 'polygon(0 0, 100% 0, calc(100% - 14px) 100%, 0 100%)'
            }}
          >
            LIVE GAME FEED
          </div>
          <div
            className="px-3 py-0.5 border border-[#ff2a2a]/60 text-[13px] font-black uppercase tracking-widest text-white flex items-center gap-1.5 leading-none"
            style={{ backgroundColor: panelBg }}
          >
            <span className="w-2 h-2 rounded-full bg-[#ff2a2a]" />
            <span>LIVE</span>
          </div>
        </div>

        {/* 16:9 Transparent OBS Game Feed Cutout Frame */}
        <div
          className="relative w-full box-border"
          style={{
            height: `${FEED_H}px`,
            border: `2.5px solid ${secondary}`,
            backgroundColor: obsMode ? 'transparent' : (isCelestial ? 'rgba(20, 8, 38, 0.72)' : 'rgba(20, 20, 24, 0.72)')
          }}
        >
          {/* Yellow Corner L-Brackets */}
          <span className="absolute -top-1 -left-1 w-7 h-7 border-t-[4px] border-l-[4px] pointer-events-none" style={{ borderColor: accent }} />
          <span className="absolute -top-1 -right-1 w-7 h-7 border-t-[4px] border-r-[4px] pointer-events-none" style={{ borderColor: accent }} />
          <span className="absolute -bottom-1 -left-1 w-7 h-7 border-b-[4px] border-l-[4px] pointer-events-none" style={{ borderColor: accent }} />
          <span className="absolute -bottom-1 -right-1 w-7 h-7 border-b-[4px] border-r-[4px] pointer-events-none" style={{ borderColor: accent }} />

          {!obsMode && (
            <div className="w-full h-full flex flex-col items-center justify-center text-center px-6">
              <div className="text-2xl font-black italic uppercase tracking-widest" style={{ color: accent }}>
                LIVE GAMEPLAY FEED
              </div>
              <div className="text-xs font-mono uppercase text-[#a0a0b0] mt-1">
                Transparent OBS cutout — place game capture behind this source
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
