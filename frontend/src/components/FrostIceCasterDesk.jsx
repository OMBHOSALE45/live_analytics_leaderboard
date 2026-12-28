import React, { useState } from 'react';
import AmbientSnowDust from './AmbientSnowDust';
import {
  formatDayWeekTitle,
  resolveTournamentBrand
} from '../utils/tournamentMeta';

function FrostCamSlot({ leftPct, label, casterName, handle, photo, transparentCams }) {
  return (
    <div
      className="absolute"
      style={{
        left: leftPct,
        top: '16.78%',
        width: '42.11%',
        height: '48.99%'
      }}
    >
      {/* Camera interior cutout clipped to exact caster_desk.svg asymmetric corners */}
      <div
        className="absolute inset-0 overflow-hidden flex items-center justify-center z-10"
        style={{
          borderRadius: '165px 15px 165px 15px',
          backgroundColor: transparentCams ? 'transparent' : 'rgba(10, 37, 64, 0.72)'
        }}
      >
        {!transparentCams && photo ? (
          <img src={photo} alt={casterName || label} className="w-full h-full object-cover" />
        ) : !transparentCams ? (
          <div className="text-center pointer-events-none select-none">
            <div className="text-2xl font-extrabold uppercase tracking-[0.22em] text-[#48CAE4]">
              {label}
            </div>
            <div className="text-sm font-bold uppercase tracking-[0.18em] text-[#EBF8FF]/80 mt-1">
              16:9 Transparent Cutout
            </div>
          </div>
        ) : null}
      </div>

      {/* Exact dual-stroke SVG bezel matching caster_desk.svg */}
      <svg
        viewBox="34 94 452 304"
        className="absolute -left-[1.36%] -right-[1.36%] -top-[2.05%] -bottom-[2.05%] w-[102.72%] h-[104.10%] pointer-events-none z-20"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M130 100H472Q480 100 480 108V302Q480 392 390 392H48Q40 392 40 384V190Q40 100 130 100Z"
          fill="none"
          stroke="#0096C7"
          strokeWidth="10"
        />
        <path
          d="M130 110H462Q470 110 470 118V302Q470 382 390 382H58Q50 382 50 374V190Q50 110 130 110Z"
          fill="none"
          stroke="#48CAE4"
          strokeWidth="2.5"
        />
      </svg>

      {/* Overlapping asymmetric nameplate pill + handle pill */}
      <div className="absolute -bottom-[19.5%] left-1/2 -translate-x-1/2 z-30 flex flex-col items-center pointer-events-none">
        <div
          className="min-w-[460px] h-[74px] px-10 flex items-center justify-center shadow-[0_6px_18px_rgba(2,62,138,0.28)]"
          style={{
            background: '#FFFFFF',
            border: '2px solid #0096C7',
            borderRadius: '38px 8px 38px 8px'
          }}
        >
          <span className="font-extrabold uppercase text-[42px] leading-none text-[#0A2540] whitespace-nowrap">
            {casterName || 'NAME'}
          </span>
        </div>

        {handle && (
          <div
            className="min-w-[202px] h-[48px] px-7 mt-[8px] flex items-center justify-center shadow-[0_4px_12px_rgba(10,37,64,0.35)]"
            style={{
              background: 'linear-gradient(90deg, #023E8A 0%, #0096C7 100%)',
              borderRadius: '24px 6px 24px 6px'
            }}
          >
            <span className="font-extrabold text-[28px] leading-none text-[#FFFFFF] whitespace-nowrap">
              {handle}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Frost Ice Crystal Caster Desk (1920x1080) built directly from caster_desk.svg
 * in #EBF8FF/#BEE2F8, #023E8A, #0096C7, #48CAE4, #0A2540, #FFFFFF.
 */
export default function FrostIceCasterDesk({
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
  const topLabel = stageLabel ? `${brandName} • ${stageLabel}` : brandName;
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
      data-design="theme-4-frost"
      className="relative w-[1920px] h-[1080px] overflow-hidden select-none box-border"
      style={{
        backgroundColor: transparentCams ? 'transparent' : 'rgba(10, 37, 64, 0.24)',
        fontFamily: "'Saira Condensed', 'Barlow Condensed', sans-serif"
      }}
    >
      <AmbientSnowDust count={56} fallDistance={1140} className="z-0" />

      {/* Wave top & bottom banners matching caster_desk.svg */}
      <svg
        viewBox="0 0 1045 596"
        className="absolute inset-0 w-full h-full pointer-events-none z-10"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="frCdBar" x1="0" y1="0" x2="1045" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#023E8A" />
            <stop offset="50%" stopColor="#0077B6" />
            <stop offset="100%" stopColor="#0096C7" />
          </linearGradient>
        </defs>
        <path d="M0 0H1045V66Q780 30 522 66T0 66Z" fill="url(#frCdBar)" />
        <path d="M0 505Q260 462 522 500T1045 495V596H0Z" fill="url(#frCdBar)" />
        <path d="M0 490C261.25 464 418.0 516 679.25 490S940.5 477.0 1045 490" fill="none" stroke="#0096C7" strokeWidth="3" opacity="1.0" />
        <path d="M0 499C261.25 473 418.0 525 679.25 499S940.5 486.0 1045 499" fill="none" stroke="#48CAE4" strokeWidth="3" opacity="0.75" />
      </svg>

      {/* Top Bar Text */}
      <header className="absolute top-0 inset-x-0 h-[112px] z-20 pointer-events-none">
        <div className="absolute top-[30px] left-[28px] max-w-[520px] truncate text-[22px] font-extrabold uppercase text-[#BEE2F8]">
          {topLabel}
        </div>
        <div className="absolute top-[30px] right-[28px] max-w-[520px] truncate text-right text-[22px] font-extrabold uppercase text-[#BEE2F8]">
          {topLabel}
        </div>
        <h1 className="absolute top-[16px] inset-x-0 text-center text-[64px] font-extrabold uppercase leading-none tracking-[0.06em] text-[#FFFFFF]">
          CASTER DESK
        </h1>
      </header>

      {/* Dual Cam Frames */}
      <FrostCamSlot
        leftPct="3.83%"
        label="CASTER CAM 1"
        casterName={caster1}
        handle={handle1}
        photo={overrides.cam1Photo}
        transparentCams={transparentCams}
      />
      <FrostCamSlot
        leftPct="54.07%"
        label="CASTER CAM 2"
        casterName={caster2}
        handle={handle2}
        photo={overrides.cam2Photo}
        transparentCams={transparentCams}
      />

      {/* Bottom Wave Ticker */}
      <footer className="absolute bottom-0 inset-x-0 h-[176px] z-20 pointer-events-none flex flex-col items-center justify-center pt-[22px]">
        <div className="text-[68px] font-extrabold uppercase leading-none tracking-[0.04em] text-[#FFFFFF] tabular-nums">
          {matchTicker}
        </div>
        <div className="mt-2.5 text-[30px] font-extrabold uppercase leading-none tracking-[0.12em] text-[#BEE2F8]">
          UPCOMING: MATCH
        </div>
      </footer>
    </div>
  );

  const controls = !uiHidden ? (
    <div
      className={obsMode
        ? 'fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex flex-wrap items-center gap-2 px-3 py-2 rounded bg-[#0A2540]/95 border border-[#48CAE4]/70 text-xs text-white shadow-2xl'
        : 'mt-2 flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded bg-[#0A2540] border border-[#0096C7]/60 text-xs text-white'}
    >
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setTransparentCams((t) => !t)}
          className={`px-2.5 py-1 rounded font-bold uppercase border ${
            transparentCams
              ? 'bg-[#0096C7] border-[#FFFFFF] text-white'
              : 'bg-[#023E8A] border-white/25 text-[#EBF8FF]'
          }`}
        >
          Transparent Cams {transparentCams ? 'ON' : 'OFF'}
        </button>
        <button
          type="button"
          onClick={() => setDrawerOpen((d) => !d)}
          className="px-2.5 py-1 rounded font-bold uppercase bg-[#FFFFFF] text-[#0A2540]"
        >
          {drawerOpen ? 'Close Edit' : 'Quick Edit'}
        </button>
        {obsMode && (
          <button
            type="button"
            onClick={() => { setUiHidden(true); setDrawerOpen(false); }}
            className="px-2.5 py-1 rounded font-bold uppercase bg-[#023E8A] border border-[#48CAE4]/60 text-[#BEE2F8]"
          >
            Hide UI (H)
          </button>
        )}
      </div>

      {drawerOpen && (
        <div className="w-full grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-white/15">
          <input
            type="text"
            value={caster1}
            placeholder="Caster 1 Name"
            onChange={(e) => setOverrides((p) => ({ ...p, caster1: e.target.value }))}
            className="px-2 py-1 rounded bg-[#023E8A] border border-[#48CAE4]/40 text-white"
          />
          <input
            type="text"
            value={handle1}
            placeholder="Caster 1 @handle"
            onChange={(e) => setOverrides((p) => ({ ...p, handle1: e.target.value }))}
            className="px-2 py-1 rounded bg-[#023E8A] border border-[#48CAE4]/40 text-white"
          />
          <input
            type="text"
            value={caster2}
            placeholder="Caster 2 Name"
            onChange={(e) => setOverrides((p) => ({ ...p, caster2: e.target.value }))}
            className="px-2 py-1 rounded bg-[#023E8A] border border-[#48CAE4]/40 text-white"
          />
          <input
            type="text"
            value={handle2}
            placeholder="Caster 2 @handle"
            onChange={(e) => setOverrides((p) => ({ ...p, handle2: e.target.value }))}
            className="px-2 py-1 rounded bg-[#023E8A] border border-[#48CAE4]/40 text-white"
          />
          <label className="cursor-pointer px-2 py-1 rounded bg-[#023E8A] border border-[#48CAE4]/50 text-center font-bold text-[#EBF8FF]">
            Cam 1 Photo
            <input type="file" accept="image/*" className="hidden" onChange={(e) => handlePhotoUpload('cam1Photo', e)} />
          </label>
          <label className="cursor-pointer px-2 py-1 rounded bg-[#023E8A] border border-[#48CAE4]/50 text-center font-bold text-[#EBF8FF]">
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
              className="col-span-2 px-3 py-1 rounded font-bold uppercase bg-[#0096C7] border border-white/70 text-white hover:brightness-110 transition disabled:opacity-60"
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
        className="relative w-full overflow-hidden rounded-md border border-[#0096C7]/60 bg-[#EBF8FF]/10 shadow-2xl"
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
