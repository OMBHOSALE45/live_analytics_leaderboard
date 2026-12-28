import React, { useState } from 'react';
import AmbientSnowDust from './AmbientSnowDust';
import {
  formatDayWeekTitle,
  resolveTournamentBrand
} from '../utils/tournamentMeta';

function OctagonalCamFrame({ idx, label, casterName, handle, photo, transparentCams }) {
  return (
    <div className="relative w-[800px] h-[492px] flex-shrink-0">
      {/* Vector Triple-Layer Octagonal Frame (Outer #FFE500 / Mid #141418 / Inner #1D52FF) */}
      <svg
        viewBox="0 0 800 492"
        className="absolute inset-0 w-full h-full pointer-events-none z-20"
        fill="none"
        aria-hidden="true"
      >
        {/* Outer Yellow Corner Bevels & Side Tabs (matching Image 3) */}
        <path
          d="M 4 166 L 4 64 L 64 4 L 244 4 L 254 14 L 546 14 L 556 4 L 736 4 L 796 64 L 796 166"
          stroke="#ffe500"
          strokeWidth="6"
        />
        <path
          d="M 4 326 L 4 428 L 64 488 L 736 488 L 796 428 L 796 326"
          stroke="#ffe500"
          strokeWidth="6"
        />
        {/* Matte Charcoal #141418 Structural Octagon Frame */}
        <polygon
          points="14,68 68,14 238,14 254,28 546,28 562,14 732,14 786,68 786,162 778,176 778,316 786,330 786,424 732,478 68,478 14,424 14,330 22,316 22,176 14,162"
          stroke="#141418"
          strokeWidth="12"
          fill="none"
        />
        {/* Inner Crisp Royal Cobalt Blue #1D52FF Frame */}
        <polygon
          points="20,71 71,20 236,20 252,34 548,34 564,20 729,20 780,71 780,160 772,174 772,318 780,332 780,421 729,472 71,472 20,421 20,332 28,318 28,174 20,160"
          stroke="#1d52ff"
          strokeWidth="5"
          fill="none"
        />
      </svg>

      {/* Camera Interior (transparent cutout when OBS mode / transparentCams is ON) */}
      <div
        className="absolute inset-[22px] overflow-hidden flex items-center justify-center z-10"
        style={{
          clipPath:
            'polygon(49px 0, 214px 0, 230px 14px, 526px 14px, 542px 0, 707px 0, 756px 49px, 756px 138px, 748px 152px, 748px 296px, 756px 310px, 756px 399px, 707px 448px, 49px 448px, 0 399px, 0 310px, 8px 296px, 8px 152px, 0 138px, 0 49px)',
          backgroundColor: transparentCams ? 'transparent' : 'rgba(20, 20, 24, 0.85)'
        }}
      >
        {!transparentCams && photo ? (
          <img src={photo} alt={casterName || label} className="w-full h-full object-cover" />
        ) : !transparentCams ? (
          <div className="text-center pointer-events-none select-none">
            <div className="text-2xl font-black italic uppercase tracking-[0.22em] text-[#ffe500]">
              {label}
            </div>
            <div className="text-sm font-bold uppercase tracking-[0.18em] text-[#a0a0b0] mt-1">
              16:9 TRANSPARENT CUTOUT
            </div>
          </div>
        ) : null}
      </div>

      {/* Overlapping Lower Third Nameplate + Yellow Handle Pill */}
      <div className="absolute -bottom-[28px] left-1/2 -translate-x-1/2 z-30 flex flex-col items-center pointer-events-none">
        <div
          className="relative px-12 py-3 bg-[#141418] flex items-center justify-center"
          style={{
            clipPath: 'polygon(18px 0, 100% 0, calc(100% - 18px) 100%, 0 100%)',
            borderLeft: '6px solid #ffe500',
            borderRight: '6px solid #ffe500'
          }}
        >
          <span className="font-esports font-black italic uppercase text-[42px] leading-none tracking-[0.04em] whitespace-nowrap">
            <span className="text-white">{casterName || 'NAME'}</span>
          </span>
        </div>

        {handle && (
          <div
            className="px-10 py-1.5 -mt-0.5 bg-[#ffe500] text-[#141418] flex items-center gap-2 font-bold text-[19px] leading-none"
            style={{ clipPath: 'polygon(0 0, 100% 0, calc(100% - 18px) 100%, 18px 100%)' }}
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 fill-[#141418] flex-shrink-0" aria-hidden="true">
              <path d="M22.46 6c-.77.35-1.6.58-2.46.69.88-.53 1.56-1.37 1.88-2.38-.83.5-1.75.85-2.72 1.05C18.37 4.5 17.26 4 16 4c-2.35 0-4.27 1.92-4.27 4.29 0 .34.04.67.11.98C8.28 9.09 5.11 7.38 3 4.79c-.37.63-.58 1.37-.58 2.15 0 1.49.75 2.81 1.91 3.56-.71 0-1.37-.2-1.95-.5v.03c0 2.08 1.48 3.82 3.44 4.21a4.22 4.22 0 0 1-1.93.07 4.28 4.28 0 0 0 4 2.98 8.521 8.521 0 0 1-5.33 1.84c-.34 0-.68-.02-1.02-.06C3.44 20.29 5.7 21 8.12 21 16 21 20.33 14.46 20.33 8.79c0-.19 0-.37-.01-.56.84-.6 1.56-1.36 2.14-2.23z" />
            </svg>
            <span>{handle}</span>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Electric Volt Caster Desk (1920x1080) matching Image 3 & spec section 2.12 verbatim:
 * Transparent outside components, double #FFE500/#1D52FF octagonal cutouts,
 * CASTER A/B // NAME lower thirds, top branding bars & bottom match ticker.
 */
export default function ElectricVoltCasterDesk({
  tournament = null,
  obsMode = false,
  stageScale = 1,
  previewWrapRef = null,
  overrides = {},
  setOverrides,
  transparentCams = false,
  setTransparentCams,
  uiHidden = false,
  setUiHidden,
  handlePhotoUpload,
  onSaveCasters = null,
  savingCasters = false
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const details = tournament?.tournamentDetails || {};
  const sched = tournament?.schedule || {};
  const fixtures = Array.isArray(sched.fixtures) ? sched.fixtures : [];
  const activeFixture = fixtures.find((f) => f?.status === 'Live')
    || fixtures.find((f) => f?.status === 'Next Up')
    || fixtures[0]
    || null;
  const badgeCfg = sched.gameBadge || {};

  const brandName = resolveTournamentBrand(sched.header || tournament?.leaderboard?.header || {}, details) || 'TOURNAMENT';
  const stageLabel = String(details.stageTitle || formatDayWeekTitle(details.totalDays, details.currentDay) || '').trim().toUpperCase();
  const gameRaw = String(badgeCfg.mode === 'manual' ? badgeCfg.gameLabel : (activeFixture?.label || badgeCfg.gameLabel || 'MATCH 01')).toUpperCase();
  const mapRaw = String(badgeCfg.mode === 'manual' ? badgeCfg.mapName : (activeFixture?.mapName || badgeCfg.mapName || 'BERMUDA')).toUpperCase();
  const matchNum = (gameRaw.match(/\d+/)?.[0] || '1').padStart(2, '0');
  const matchTicker = `MATCH ${matchNum} • ${mapRaw}`;

  const caster1 = overrides.caster1 !== null && overrides.caster1 !== undefined
    ? overrides.caster1
    : String(details.caster1Name || '').trim();
  const caster2 = overrides.caster2 !== null && overrides.caster2 !== undefined
    ? overrides.caster2
    : String(details.caster2Name || '').trim();
  const handle1 = overrides.handle1 !== null && overrides.handle1 !== undefined
    ? overrides.handle1
    : String(details.caster1Handle || '').trim();
  const handle2 = overrides.handle2 !== null && overrides.handle2 !== undefined
    ? overrides.handle2
    : String(details.caster2Handle || '').trim();

  const stage = (
    <div
      data-design="electric-volt"
      className="relative w-[1920px] h-[1080px] overflow-hidden select-none box-border"
      style={{
        backgroundColor: transparentCams ? 'transparent' : 'rgba(10, 10, 14, 0.25)',
        fontFamily: "'Barlow Condensed', 'Inter', sans-serif"
      }}
    >
      <AmbientSnowDust count={56} fallDistance={1140} className="z-0" />
      {/* TOP HEADER BAR (Left/Right Branding Wings + Center CASTER DESK Trapezoid) */}
      <header className="absolute top-0 inset-x-0 h-[126px] z-20 pointer-events-none">
        <svg viewBox="0 0 1920 126" className="w-full h-full" preserveAspectRatio="none" aria-hidden="true">
          {/* Left & Right Charcoal Wings */}
          <rect x="0" y="0" width="1920" height="82" fill="#141418" />
          <line x1="0" y1="82" x2="1920" y2="82" stroke="#2d2d38" strokeWidth="1.5" />
          {/* Left & Right Yellow/Blue Micro Dots */}
          <g fill="#ffe500">
            <rect x="52" y="14" width="4" height="4" /><rect x="64" y="14" width="4" height="4" /><rect x="76" y="14" width="4" height="4" />
            <rect x="1840" y="14" width="4" height="4" /><rect x="1852" y="14" width="4" height="4" /><rect x="1864" y="14" width="4" height="4" />
          </g>
          <polygon points="16,12 28,12 28,24 16,24" fill="#1d52ff" />
          <polygon points="1892,12 1904,12 1904,24 1892,24" fill="#1d52ff" />
          {/* Center Trapezoid Matte Charcoal + Cobalt Slashes + Yellow Bottom Chevrons */}
          <polygon points="502,0 1418,0 1326,124 594,124" fill="#141418" />
          <polygon points="468,0 502,0 594,124 560,124" fill="#1d52ff" />
          <polygon points="1418,0 1452,0 1360,124 1326,124" fill="#1d52ff" />
          <polygon points="512,82 544,82 586,126 688,126 678,116 592,116" fill="#ffe500" />
          <polygon points="1408,82 1376,82 1334,126 1232,126 1242,116 1328,116" fill="#ffe500" />
        </svg>

        {/* Left & Right Tournament Branding Labels */}
        <div className="absolute top-[28px] left-[28px] max-w-[440px] truncate text-[22px] font-bold uppercase tracking-[0.06em]" style={{ fontFamily: "'Inter', sans-serif" }}>
          <span className="text-white">{brandName}</span>
          {stageLabel && <span className="text-[#ffe500]"> • {stageLabel}</span>}
        </div>
        <div className="absolute top-[28px] right-[28px] max-w-[440px] truncate text-right text-[22px] font-bold uppercase tracking-[0.06em]" style={{ fontFamily: "'Inter', sans-serif" }}>
          <span className="text-white">{brandName}</span>
          {stageLabel && <span className="text-[#ffe500]"> • {stageLabel}</span>}
        </div>

        {/* Center CASTER DESK Headline */}
        <h1 className="absolute top-[18px] inset-x-0 text-center text-[82px] font-black italic uppercase tracking-[0.04em] leading-none text-white">
          CASTER DESK
        </h1>
      </header>

      {/* CENTER STAGE: Two Symmetrical Octagonal Camera Cutouts */}
      <main className="absolute top-[244px] inset-x-0 flex items-center justify-center gap-[84px] z-20">
        <OctagonalCamFrame
          idx={0}
          label="CASTER CAM 1"
          casterName={caster1}
          handle={handle1}
          photo={overrides.cam1Photo}
          transparentCams={transparentCams}
        />
        <OctagonalCamFrame
          idx={1}
          label="CASTER CAM 2"
          casterName={caster2}
          handle={handle2}
          photo={overrides.cam2Photo}
          transparentCams={transparentCams}
        />
      </main>

      {/* BOTTOM TICKER BAR (MATCH 01 • BERMUDA / UPCOMING: MATCH) */}
      <footer className="absolute bottom-0 inset-x-0 h-[160px] z-20 pointer-events-none">
        <svg viewBox="0 0 1920 160" className="w-full h-full" preserveAspectRatio="none" aria-hidden="true">
          <rect x="0" y="0" width="1920" height="160" fill="#141418" />
          {/* Top-Left & Top-Right Blue Wing Extensions */}
          <polygon points="0,0 118,0 102,16 0,16" fill="#1d52ff" />
          <polygon points="1802,0 1920,0 1920,16 1818,16" fill="#1d52ff" />
          {/* Converging Yellow & Blue Diagonal Divider Beams */}
          <polygon points="222,0 282,0 412,160 352,160" fill="#ffe500" />
          <polygon points="282,0 322,0 452,160 412,160" fill="#1d52ff" />
          <polygon points="1638,0 1698,0 1568,160 1508,160" fill="#ffe500" />
          <polygon points="1598,0 1638,0 1508,160 1468,160" fill="#1d52ff" />
          {/* Subtle Center Horizontal Rule */}
          <line x1="406" y1="106" x2="1514" y2="106" stroke="#2d2d38" strokeWidth="1.5" />
          {/* Corner Radar Circles + Yellow Crosshair Marks */}
          <g stroke="#ffffff" strokeOpacity="0.14" strokeWidth="1.2" fill="none">
            <circle cx="80" cy="86" r="56" />
            <circle cx="1840" cy="86" r="56" />
          </g>
          <g stroke="#ffe500" strokeWidth="1.2" strokeOpacity="0.78">
            <line x1="274" y1="36" x2="292" y2="36" /><line x1="283" y1="27" x2="283" y2="45" />
            <line x1="1628" y1="36" x2="1646" y2="36" /><line x1="1637" y1="27" x2="1637" y2="45" />
          </g>
        </svg>

        <div className="absolute top-[22px] inset-x-0 flex flex-col items-center justify-center text-center">
          <div className="text-[64px] font-black italic uppercase tracking-[0.04em] leading-none text-white tabular-nums">
            {matchTicker}
          </div>
          <div className="mt-5 text-[24px] font-bold uppercase tracking-[0.16em]" style={{ fontFamily: "'Inter', sans-serif" }}>
            <span className="text-[#ffe500]">UPCOMING:</span>{' '}
            <span className="text-white">MATCH</span>
          </div>
        </div>
      </footer>
    </div>
  );

  const controls = !uiHidden ? (
    <div
      className={obsMode
        ? 'fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex flex-wrap items-center gap-2 px-3 py-2 rounded bg-[#141418]/95 border border-[#ffe500]/50 text-xs text-white shadow-2xl'
        : 'mt-2 flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded bg-[#141418] border border-[#ffe500]/40 text-xs text-white'}
    >
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setTransparentCams((t) => !t)}
          className={`px-2.5 py-1 rounded font-bold uppercase border ${
            transparentCams
              ? 'bg-[#1d52ff] border-[#ffe500] text-white'
              : 'bg-[#1e1e24] border-white/20 text-slate-200'
          }`}
        >
          Transparent Cams {transparentCams ? 'ON' : 'OFF'}
        </button>
        <button
          type="button"
          onClick={() => setDrawerOpen((d) => !d)}
          className="px-2.5 py-1 rounded font-bold uppercase bg-[#ffe500] text-[#141418]"
        >
          {drawerOpen ? 'Close Edit' : 'Quick Edit'}
        </button>
        {obsMode && (
          <button
            type="button"
            onClick={() => { setUiHidden(true); setDrawerOpen(false); }}
            className="px-2.5 py-1 rounded font-bold uppercase bg-[#1e1e24] border border-red-500/60 text-red-300"
          >
            Hide UI (H)
          </button>
        )}
      </div>

      {drawerOpen && (
        <div className="w-full grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-white/10">
          <input
            type="text"
            value={caster1}
            placeholder="Caster 1 Name"
            onChange={(e) => setOverrides((p) => ({ ...p, caster1: e.target.value }))}
            className="px-2 py-1 rounded bg-[#1e1e24] border border-white/20 text-white"
          />
          <input
            type="text"
            value={handle1}
            placeholder="Caster 1 @handle"
            onChange={(e) => setOverrides((p) => ({ ...p, handle1: e.target.value }))}
            className="px-2 py-1 rounded bg-[#1e1e24] border border-white/20 text-white"
          />
          <input
            type="text"
            value={caster2}
            placeholder="Caster 2 Name"
            onChange={(e) => setOverrides((p) => ({ ...p, caster2: e.target.value }))}
            className="px-2 py-1 rounded bg-[#1e1e24] border border-white/20 text-white"
          />
          <input
            type="text"
            value={handle2}
            placeholder="Caster 2 @handle"
            onChange={(e) => setOverrides((p) => ({ ...p, handle2: e.target.value }))}
            className="px-2 py-1 rounded bg-[#1e1e24] border border-white/20 text-white"
          />
          <label className="cursor-pointer px-2 py-1 rounded bg-[#1e1e24] border border-[#ffe500]/40 text-center font-bold text-[#ffe500]">
            Cam 1 Photo
            <input type="file" accept="image/*" className="hidden" onChange={(e) => handlePhotoUpload('cam1Photo', e)} />
          </label>
          <label className="cursor-pointer px-2 py-1 rounded bg-[#1e1e24] border border-[#ffe500]/40 text-center font-bold text-[#ffe500]">
            Cam 2 Photo
            <input type="file" accept="image/*" className="hidden" onChange={(e) => handlePhotoUpload('cam2Photo', e)} />
          </label>
          {typeof onSaveCasters === 'function' && (
            <button
              type="button"
              disabled={savingCasters}
              onClick={() => onSaveCasters({
                caster1Name: caster1,
                caster1Handle: handle1,
                caster2Name: caster2,
                caster2Handle: handle2
              })}
              className="col-span-2 px-3 py-1 rounded font-bold uppercase bg-[#1d52ff] border border-[#ffe500]/70 text-white hover:brightness-110 transition disabled:opacity-60"
            >
              {savingCasters ? 'Saving...' : 'Save to Live UI'}
            </button>
          )}
        </div>
      )}
    </div>
  ) : obsMode ? (
    <button
      type="button"
      aria-label="Restore Caster Desk Controls"
      onClick={() => setUiHidden(false)}
      className="fixed bottom-0 right-0 w-[72px] h-[72px] z-50 bg-transparent border-0 cursor-pointer opacity-0"
    />
  ) : null;

  if (obsMode) {
    return (
      <div className="fixed inset-0 w-screen h-screen overflow-hidden flex items-center justify-center bg-transparent">
        <div
          className="relative flex-shrink-0"
          style={{ width: `${1920 * stageScale}px`, height: `${1080 * stageScale}px` }}
        >
          <div className="origin-top-left" style={{ width: '1920px', height: '1080px', transform: `scale(${stageScale})` }}>
            {stage}
          </div>
        </div>
        {controls}
      </div>
    );
  }

  return (
    <div>
      <div
        ref={previewWrapRef}
        className="relative w-full overflow-hidden rounded-md border border-[#ffe500]/50 bg-black/50 shadow-2xl"
        style={{ aspectRatio: '16 / 9' }}
      >
        <div className="absolute top-0 left-0 origin-top-left" style={{ width: '1920px', height: '1080px', transform: `scale(${stageScale})` }}>
          {stage}
        </div>
      </div>
      {controls}
    </div>
  );
}
