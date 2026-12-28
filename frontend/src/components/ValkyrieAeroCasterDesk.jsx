import React, { useState } from 'react';
import AmbientSnowDust from './AmbientSnowDust';
import {
  formatDayWeekTitle,
  resolveTournamentBrand
} from '../utils/tournamentMeta';

function ValkyrieCamSlot({ leftPct, accent, label, casterName, handle, photo, transparentCams }) {
  return (
    <div
      className="absolute"
      style={{
        left: leftPct,
        top: '16.78%',
        width: '42.11%',
        height: '48.66%'
      }}
    >
      {/* Camera interior cutout clipped to exact caster_desk_ui.svg rounded corners */}
      <div
        className="absolute inset-0 overflow-hidden flex items-center justify-center z-10"
        style={{
          borderRadius: '0 92px 0 92px',
          backgroundColor: transparentCams ? 'transparent' : 'rgba(8, 10, 15, 0.78)'
        }}
      >
        {!transparentCams && photo ? (
          <img src={photo} alt={casterName || label} className="w-full h-full object-cover" />
        ) : !transparentCams ? (
          <div className="text-center pointer-events-none select-none">
            <div className="text-2xl font-bold uppercase tracking-[0.22em]" style={{ color: accent }}>
              {label}
            </div>
            <div className="text-sm font-bold uppercase tracking-[0.18em] text-[#94a3b8] mt-1">
              16:9 Transparent Cutout
            </div>
          </div>
        ) : null}
      </div>

      {/* Exact SVG bezel matching caster_desk_ui.svg */}
      <svg
        viewBox="34 94 452 302"
        className="absolute -left-[1.36%] -right-[1.36%] -top-[2.07%] -bottom-[2.07%] w-[102.72%] h-[104.14%] pointer-events-none z-20"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M40 100H430Q480 100 480 150V390H90Q40 390 40 340Z"
          fill="none"
          stroke="#181d29"
          strokeWidth="12"
        />
        <path
          d="M40 190V140L80 100H190M370 390H440Q480 390 480 350V300"
          fill="none"
          stroke={accent}
          strokeWidth="5"
        />
      </svg>

      {/* Overlapping pill nameplate + handle pill */}
      <div className="absolute -bottom-[17.5%] left-1/2 -translate-x-1/2 z-30 flex flex-col items-center pointer-events-none">
        <div
          className="min-w-[460px] h-[72px] px-10 rounded-full flex items-center justify-center"
          style={{ background: accent }}
        >
          <span className="font-bold uppercase text-[40px] leading-none text-[#080a0f] whitespace-nowrap">
            {casterName || 'NAME'}
          </span>
        </div>

        {handle && (
          <div className="min-w-[202px] h-[44px] px-7 mt-[7px] rounded-full bg-[#080a0f] flex items-center justify-center">
            <span className="font-bold text-[27px] leading-none text-[#f8fafc] whitespace-nowrap">
              {handle}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Valkyrie Aero Caster Desk (1920x1080) built from caster_desk_ui.svg geometry
 * matched to #080a0f / #181d29 / #ff2a4b / #e2e8f0 / #f8fafc.
 */
export default function ValkyrieAeroCasterDesk({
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
      data-design="valkyrie-aero"
      className="relative w-[1920px] h-[1080px] overflow-hidden select-none box-border"
      style={{
        backgroundColor: transparentCams ? 'transparent' : 'rgba(8, 10, 15, 0.28)',
        fontFamily: "'Barlow Condensed', sans-serif"
      }}
    >
      <AmbientSnowDust count={56} fallDistance={1140} className="z-0" />

      {/* Top Bar & Bottom Bar chrome from caster_desk_ui.svg */}
      <svg
        viewBox="0 0 1045 596"
        className="absolute inset-0 w-full h-full pointer-events-none z-10"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d="M0 0H1045V50H0Z" fill="#080a0f" />
        <path d="M300 0H745V30Q745 66 700 66H345Q300 66 300 30Z" fill="#181d29" stroke="#e2e8f0" strokeWidth="3" />
        <path d="M0 500H390A132 50 0 0 1 655 500H1045V596H0Z" fill="#080a0f" stroke="#181d29" strokeWidth="5" />
        <circle cx="80" cy="548" r="32" fill="none" stroke="#e2e8f0" strokeWidth="5" strokeDasharray="60 20" />
        <circle cx="965" cy="548" r="32" fill="none" stroke="#ff2a4b" strokeWidth="5" strokeDasharray="30 12" />
      </svg>

      {/* Top Bar Text */}
      <header className="absolute top-0 inset-x-0 h-[120px] z-20 pointer-events-none">
        <div className="absolute top-[36px] left-[26px] max-w-[500px] truncate text-[22px] font-bold uppercase text-[#e2e8f0]">
          {topLabel}
        </div>
        <div className="absolute top-[36px] right-[26px] max-w-[500px] truncate text-right text-[22px] font-bold uppercase text-[#e2e8f0]">
          {topLabel}
        </div>
        <h1 className="absolute top-[22px] inset-x-0 text-center text-[66px] font-bold uppercase leading-none text-[#f8fafc]">
          CASTER DESK
        </h1>
      </header>

      {/* Dual Cam Frames */}
      <ValkyrieCamSlot
        leftPct="3.83%"
        accent="#ff2a4b"
        label="CASTER CAM 1"
        casterName={caster1}
        handle={handle1}
        photo={overrides.cam1Photo}
        transparentCams={transparentCams}
      />
      <ValkyrieCamSlot
        leftPct="54.07%"
        accent="#e2e8f0"
        label="CASTER CAM 2"
        casterName={caster2}
        handle={handle2}
        photo={overrides.cam2Photo}
        transparentCams={transparentCams}
      />

      {/* Bottom Ticker */}
      <footer className="absolute bottom-0 inset-x-0 h-[174px] z-20 pointer-events-none flex flex-col items-center justify-center pt-[24px]">
        <div className="text-[62px] font-bold uppercase leading-none text-[#f8fafc] tabular-nums">
          {matchTicker}
        </div>
        <div className="mt-3 text-[29px] font-bold uppercase leading-none text-[#ff2a4b] tracking-[0.06em]">
          UPCOMING: MATCH
        </div>
      </footer>
    </div>
  );

  const controls = !uiHidden ? (
    <div
      className={obsMode
        ? 'fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex flex-wrap items-center gap-2 px-3 py-2 rounded bg-[#080a0f]/95 border border-[#ff2a4b]/60 text-xs text-white shadow-2xl'
        : 'mt-2 flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded bg-[#080a0f] border border-[#e2e8f0]/30 text-xs text-white'}
    >
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setTransparentCams((t) => !t)}
          className={`px-2.5 py-1 rounded font-bold uppercase border ${
            transparentCams
              ? 'bg-[#ff2a4b] border-[#e2e8f0] text-white'
              : 'bg-[#181d29] border-white/20 text-slate-200'
          }`}
        >
          Transparent Cams {transparentCams ? 'ON' : 'OFF'}
        </button>
        <button
          type="button"
          onClick={() => setDrawerOpen((d) => !d)}
          className="px-2.5 py-1 rounded font-bold uppercase bg-[#e2e8f0] text-[#080a0f]"
        >
          {drawerOpen ? 'Close Edit' : 'Quick Edit'}
        </button>
        {obsMode && (
          <button
            type="button"
            onClick={() => { setUiHidden(true); setDrawerOpen(false); }}
            className="px-2.5 py-1 rounded font-bold uppercase bg-[#181d29] border border-[#ff2a4b]/60 text-[#fda4af]"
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
            className="px-2 py-1 rounded bg-[#181d29] border border-white/20 text-white"
          />
          <input
            type="text"
            value={handle1}
            placeholder="Caster 1 @handle"
            onChange={(e) => setOverrides((p) => ({ ...p, handle1: e.target.value }))}
            className="px-2 py-1 rounded bg-[#181d29] border border-white/20 text-white"
          />
          <input
            type="text"
            value={caster2}
            placeholder="Caster 2 Name"
            onChange={(e) => setOverrides((p) => ({ ...p, caster2: e.target.value }))}
            className="px-2 py-1 rounded bg-[#181d29] border border-white/20 text-white"
          />
          <input
            type="text"
            value={handle2}
            placeholder="Caster 2 @handle"
            onChange={(e) => setOverrides((p) => ({ ...p, handle2: e.target.value }))}
            className="px-2 py-1 rounded bg-[#181d29] border border-white/20 text-white"
          />
          <label className="cursor-pointer px-2 py-1 rounded bg-[#181d29] border border-[#e2e8f0]/40 text-center font-bold text-[#e2e8f0]">
            Cam 1 Photo
            <input type="file" accept="image/*" className="hidden" onChange={(e) => handlePhotoUpload('cam1Photo', e)} />
          </label>
          <label className="cursor-pointer px-2 py-1 rounded bg-[#181d29] border border-[#e2e8f0]/40 text-center font-bold text-[#e2e8f0]">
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
              className="col-span-2 px-3 py-1 rounded font-bold uppercase bg-[#ff2a4b] border border-[#e2e8f0]/70 text-white hover:brightness-110 transition disabled:opacity-60"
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
        className="relative w-full overflow-hidden rounded-md border border-[#ff2a4b]/50 bg-black/50 shadow-2xl"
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
