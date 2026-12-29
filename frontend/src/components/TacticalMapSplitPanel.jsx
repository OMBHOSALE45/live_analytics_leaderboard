import React, { useEffect, useId, useState } from 'react';
import { resolveBroadcastMediaUrl } from '../utils/broadcastThemes';
import JollyRogerTacticalMap from './JollyRogerTacticalMap';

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
  const uid = useId().replace(/:/g, '');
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
  if (activeDesign === 'jolly-roger') {
    return (
      <JollyRogerTacticalMap
        mapPhoto={mapPhoto}
        mapName={activeFixture?.mapName || 'Tactical Map'}
        aliveTeams={aliveTeams}
        deployCoords={deployCoords}
        zoneStatusText={zoneStatusText}
        zoneTimeText={zoneTimeText}
        obsMode={obsMode}
      />
    );
  }
  const isCelestial = activeDesign === 'theme-8-celestial-amethyst';
  if (activeDesign === 'theme-4-frost') {
    const FONT = "'Saira Condensed', 'Barlow Condensed', sans-serif";
    const feedPath = 'M760 190H1382Q1390 190 1390 198V504Q1390 624 1270 624H648Q640 624 640 616V310Q640 190 760 190Z';
    const zoneLabel = `${zoneStatusText} ${zoneTimeText}`;
    const zonePillW = Math.min(540, Math.max(360, Math.round(zoneLabel.length * 13.5 + 72)));
    const zonePillX = 310 - zonePillW / 2;

    return (
      <div
        data-design="theme-4-frost"
        className="relative w-[1085px] h-[610px] overflow-hidden select-none box-border"
        style={{ backgroundColor: obsMode ? 'transparent' : '#EBF8FF', fontFamily: FONT }}
      >
        {/* Left circular tactical map + live safe zone deployment pins */}
        <div
          className="absolute z-10 rounded-full overflow-hidden"
          style={{
            left: '2.8011%',
            top: '16.1893%',
            width: '37.8151%',
            height: '67.2478%',
            backgroundColor: '#0A2540'
          }}
        >
          {mapPhoto ? (
            <img src={mapPhoto} alt={activeFixture?.mapName || 'Tactical Map'} className="w-full h-full object-cover opacity-90" />
          ) : (
            <div
              className="w-full h-full"
              style={{ background: 'radial-gradient(circle at 50% 48%, #0077B6 0%, #023E8A 55%, #0A2540 100%)' }}
            />
          )}
          <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true">
            <circle cx="50" cy="50" r="34" fill="none" stroke="#FFFFFF" strokeWidth="0.9" strokeOpacity="0.85" />
            <circle cx="50" cy="50" r="21" fill="none" stroke="#48CAE4" strokeWidth="1" strokeDasharray="3 2" />
            <circle cx="50" cy="50" r="10" fill="#48CAE4" fillOpacity="0.16" stroke="#48CAE4" strokeWidth="0.8" />
            <line x1="30" y1="22" x2="50" y2="50" stroke="#48CAE4" strokeWidth="1" strokeDasharray="2 1.5" />
          </svg>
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
                  style={{ borderColor: t.color || '#48CAE4', backgroundColor: '#0A2540' }}
                >
                  {tag.slice(0, 2)}
                </span>
                <span
                  className="px-1 text-[8px] font-bold uppercase text-white leading-tight mt-0.5 rounded-xs"
                  style={{ backgroundColor: '#0A2540' }}
                >
                  {tag}
                </span>
              </div>
            );
          })}
        </div>

        {/* Preview hint inside right rounded feed cutout (hidden in OBS cutout mode) */}
        {!obsMode && (
          <div
            className="absolute z-10 flex flex-col items-center justify-center text-center px-6"
            style={{
              left: '44.8179%',
              top: '23.6613%',
              width: '52.5210%',
              height: '54.0473%',
              backgroundColor: 'rgba(10,37,64,0.82)',
              borderRadius: '16% 1.07% 16% 1.07% / 27.65% 1.84% 27.65% 1.84%'
            }}
          >
            <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: '26px', color: '#FFFFFF', letterSpacing: '0.08em' }}>
              LIVE GAMEPLAY FEED
            </div>
            <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: '13px', color: '#48CAE4', letterSpacing: '0.08em', marginTop: '4px' }}>
              TRANSPARENT OBS CUTOUT — PLACE GAME CAPTURE BEHIND THIS SOURCE
            </div>
          </div>
        )}

        {/* Frost Ice Crystal 1428x803 SVG frame with masked circular map + rounded feed cutouts */}
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 1428 803"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full block pointer-events-none z-20"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`fr-mf-bg-${uid}`} x1="0" y1="0" x2="1428" y2="803" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#EBF8FF" />
              <stop offset="100%" stopColor="#BEE2F8" />
            </linearGradient>
            <linearGradient id={`fr-mf-bl-${uid}`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#023E8A" />
              <stop offset="100%" stopColor="#0096C7" />
            </linearGradient>
            <mask id={`fr-mf-hole-${uid}`}>
              <rect width="1428" height="803" fill="#FFFFFF" />
              <circle cx="310" cy="400" r="270" fill="#000000" />
              <path d={feedPath} fill="#000000" />
            </mask>
          </defs>
          <g mask={`url(#fr-mf-hole-${uid})`}>
            <rect width="1428" height="803" fill={`url(#fr-mf-bg-${uid})`} />
            <path d="M0 40C357 10 571.2 70 928.2 40S1285.2 25 1428 40" fill="none" stroke="#0096C7" strokeWidth="3" opacity="1.0" />
            <path d="M0 49C357 19 571.2 79 928.2 49S1285.2 34 1428 49" fill="none" stroke="#0096C7" strokeWidth="3" opacity="0.7" />
            <path d="M0 58C357 28 571.2 88 928.2 58S1285.2 43 1428 58" fill="none" stroke="#0096C7" strokeWidth="3" opacity="0.4" />
            <path d="M0 740C357 710 571.2 770 928.2 740S1285.2 725 1428 740" fill="none" stroke="#0096C7" strokeWidth="3" opacity="1.0" />
            <path d="M0 749C357 719 571.2 779 928.2 749S1285.2 734 1428 749" fill="none" stroke="#0096C7" strokeWidth="3" opacity="0.7" />
            <path d="M0 758C357 728 571.2 788 928.2 758S1285.2 743 1428 758" fill="none" stroke="#0096C7" strokeWidth="3" opacity="0.4" />
          </g>
          <circle cx="310" cy="400" r="278" fill="none" stroke="#48CAE4" strokeWidth="5" />
          <circle cx="310" cy="400" r="296" fill="none" stroke="#0096C7" strokeWidth="10" strokeDasharray="200 90" strokeLinecap="round" />
          <path d="M62 66H465.6Q470 66 470 70.4V90Q470 112 448 112H44.4Q40 112 40 107.6V88Q40 66 62 66Z" fill={`url(#fr-mf-bl-${uid})`} />
          <text x="255" y="96" fontFamily={FONT} fontWeight="800" fontSize="19" fill="#FFFFFF" textAnchor="middle">
            TACTICAL MAP // TEAM DEPLOYMENT
          </text>
          <path d={`M${zonePillX + 22} 702H${zonePillX + zonePillW - 4.4}Q${zonePillX + zonePillW} 702 ${zonePillX + zonePillW} 706.4V726Q${zonePillX + zonePillW} 748 ${zonePillX + zonePillW - 22} 748H${zonePillX + 4.4}Q${zonePillX} 748 ${zonePillX} 743.6V724Q${zonePillX} 702 ${zonePillX + 22} 702Z`} fill="#FFFFFF" stroke="#0096C7" strokeWidth="2.5" />
          <text x="310" y="734" fontFamily={FONT} fontWeight="800" fontSize="24" fill="#0A2540" textAnchor="middle">
            {zoneLabel}
          </text>
          <path d={feedPath} fill="none" stroke="#0096C7" strokeWidth="5" />
          <text x="660" y="170" fontFamily={FONT} fontWeight="800" fontSize="28" fill="#0A2540" textAnchor="start">
            LIVE GAME FEED // SPECTATOR POV
          </text>
          <circle cx="1310" cy="159" r="9" fill="#0096C7" />
          <text x="1330" y="170" fontFamily={FONT} fontWeight="800" fontSize="30" fill="#023E8A" textAnchor="start">
            LIVE
          </text>
        </svg>
      </div>
    );
  }
  if (activeDesign === 'valkyrie-aero') {
    const VA = { bg: '#080a0f', panel: '#181d29', slate: '#475569', accent: '#ff2a4b', silver: '#e2e8f0', text: '#f8fafc' };
    const FONT = "'Barlow Condensed', sans-serif";
    const feedPath = 'M660 205H1390V390L1370 415L1390 440V625H660Z';
    const mapPath = 'M40 130H615V610L555 670H40Z';
    const zoneLabel = `${zoneStatusText} ${zoneTimeText}`;
    const zonePillW = Math.min(540, Math.max(395, Math.round(zoneLabel.length * 11 + 88)));
    const zonePillX = 327.5 - zonePillW / 2;

    return (
      <div
        data-design="valkyrie-aero"
        className="relative w-[1085px] h-[610px] overflow-hidden select-none box-border"
        style={{ backgroundColor: obsMode ? 'transparent' : VA.bg }}
      >
        {/* Left chamfered tactical map + live safe zone pins */}
        <div
          className="absolute z-10 overflow-hidden"
          style={{
            left: '2.8011%',
            top: '16.1893%',
            width: '40.2661%',
            height: '67.2478%',
            backgroundColor: VA.panel,
            clipPath: 'polygon(0 0, 100% 0, 100% 88.8889%, 89.5652% 100%, 0 100%)'
          }}
        >
          {mapPhoto ? (
            <img src={mapPhoto} alt={activeFixture?.mapName || 'Tactical Map'} className="w-full h-full object-cover opacity-85" />
          ) : (
            <div
              className="w-full h-full"
              style={{ background: 'radial-gradient(circle at 50% 48%, #242b3c 0%, #141925 58%, #080a0f 100%)' }}
            />
          )}
          <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true">
            <circle cx="50" cy="48" r="34" fill="none" stroke={VA.accent} strokeWidth="0.9" strokeOpacity="0.9" />
            <circle cx="50" cy="48" r="21" fill="none" stroke={VA.silver} strokeWidth="1" strokeDasharray="3 2" />
            <circle cx="50" cy="48" r="10" fill={VA.accent} fillOpacity="0.14" stroke={VA.accent} strokeWidth="0.8" />
            <line x1="30" y1="22" x2="48" y2="46" stroke={VA.silver} strokeWidth="1" strokeDasharray="2 1.5" />
          </svg>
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
                  style={{ borderColor: t.color || VA.accent, backgroundColor: VA.bg }}
                >
                  {tag.slice(0, 2)}
                </span>
                <span
                  className="px-1 text-[8px] font-bold uppercase text-white leading-tight mt-0.5 rounded-xs"
                  style={{ backgroundColor: VA.bg }}
                >
                  {tag}
                </span>
              </div>
            );
          })}
        </div>

        {/* Preview hint inside right game feed (hidden in OBS cutout mode) */}
        {!obsMode && (
          <div
            className="absolute z-10 flex flex-col items-center justify-center text-center px-6"
            style={{ left: '46.2185%', top: '25.5293%', width: '51.1204%', height: '52.3039%', backgroundColor: 'rgba(24,29,41,0.72)' }}
          >
            <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: '26px', color: VA.silver, letterSpacing: '0.08em' }}>
              LIVE GAMEPLAY FEED
            </div>
            <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: '13px', color: VA.accent, letterSpacing: '0.08em', marginTop: '4px' }}>
              TRANSPARENT OBS CUTOUT — PLACE GAME CAPTURE BEHIND THIS SOURCE
            </div>
          </div>
        )}

        {/* Valkyrie Aero 1428x803 SVG frame with right notched transparent cutout */}
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 1428 803"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full block pointer-events-none z-20"
          aria-hidden="true"
        >
          <defs>
            <mask id={`va-mf-hole-${uid}`}>
              <rect width="1428" height="803" fill="white" />
              <path d={feedPath} fill="black" />
              <path d={mapPath} fill="black" />
            </mask>
          </defs>
          <g mask={`url(#va-mf-hole-${uid})`}>
            <rect width="1428" height="803" fill={VA.bg} />
            {Array.from({ length: 21 }, (_, i) => (
              <path key={i} d={`M${i * 70} 0V803`} fill="none" stroke={VA.panel} strokeWidth="1" />
            ))}
          </g>
          <path d="M20 20H1408V783H20Z" fill="none" stroke={VA.slate} strokeWidth="2" />
          <circle cx="714" cy="0" r="120" fill="none" stroke={VA.accent} strokeWidth="6" strokeDasharray="40 12" />
          <path d={mapPath} fill="none" stroke={VA.accent} strokeWidth="4" />
          <rect x="40" y="70" width="460" height="44" rx="22" fill={VA.silver} />
          <text x="270" y="100" fontFamily={FONT} fontWeight="700" fontSize="21" fill={VA.bg} textAnchor="middle">
            TACTICAL MAP // TEAM DEPLOYMENT
          </text>
          <rect x={zonePillX} y="700" width={zonePillW} height="46" rx="23" fill={VA.panel} />
          <text x="327.5" y="730" fontFamily={FONT} fontWeight="700" fontSize="20" fill={VA.text} textAnchor="middle">
            {zoneLabel}
          </text>
          <path d={feedPath} fill="none" stroke={VA.accent} strokeWidth="4" />
          <path d="M660 150H1070L1105 193H660Z" fill={VA.panel} />
          <text x="675" y="180" fontFamily={FONT} fontWeight="700" fontSize="19" fill={VA.text}>
            LIVE GAME FEED // SPECTATOR POV
          </text>
          <circle cx="1315" cy="172" r="9" fill={VA.silver} />
          <text x="1335" y="181" fontFamily={FONT} fontWeight="700" fontSize="26" fill={VA.silver}>
            LIVE
          </text>
        </svg>
      </div>
    );
  }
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
