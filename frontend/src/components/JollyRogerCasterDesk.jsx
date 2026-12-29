import React, { useState } from 'react';
import { JrSkullEmblem } from './JollyRogerFinalPoster';
import {
  formatDayWeekTitle,
  resolveTournamentBrand
} from '../utils/tournamentMeta';

const CAM_SLOTS = [
  {
    idx: 0,
    cx: 260,
    outerPath: 'M40 100H480L470 187.6L480 260.6L474.0 333.6L480 392H40L47.0 304.4L40 231.4L50 158.4Z',
    innerPath: 'M50 110H470L460 191.6L470 259.6L464.0 327.6L470 382H50L57.0 300.4L50 232.4L60 164.4Z',
    plaquePath: 'M110 366H410L404.48 379.8L410 391.3L406.688 402.8L410 412H110L113.864 398.2L110 386.7L115.52 375.2Z',
    scratch1: 'M134.0 379.8h66.0',
    scratch2: 'M275.0 397.28h66.0',
    scratch3: 'M200.0 405.56h66.0',
    rivetLeft: 126,
    rivetRight: 394,
    photoBox: { x: 48, y: 108, w: 424, h: 276 },
    clipId: 'jr-cd-cam-clip-0',
    fallbackName: 'CASTER A // NAME',
    label: 'CASTER CAM 1'
  },
  {
    idx: 1,
    cx: 785,
    outerPath: 'M565 100H1005L995 187.6L1005 260.6L999.0 333.6L1005 392H565L572.0 304.4L565 231.4L575 158.4Z',
    innerPath: 'M575 110H995L985 191.6L995 259.6L989.0 327.6L995 382H575L582.0 300.4L575 232.4L585 164.4Z',
    plaquePath: 'M635 366H935L929.48 379.8L935 391.3L931.688 402.8L935 412H635L638.864 398.2L635 386.7L640.52 375.2Z',
    scratch1: 'M659.0 379.8h66.0',
    scratch2: 'M800.0 397.28h66.0',
    scratch3: 'M725.0 405.56h66.0',
    rivetLeft: 651,
    rivetRight: 919,
    photoBox: { x: 573, y: 108, w: 424, h: 276 },
    clipId: 'jr-cd-cam-clip-1',
    fallbackName: 'CASTER B // NAME',
    label: 'CASTER CAM 2'
  }
];

function buildHandlePath(cx, handleText) {
  const halfW = Math.max(60, Math.min(130, Math.round(handleText.length * 6.5 + 16)));
  const x0 = cx - halfW;
  const x1 = cx + halfW;
  return `M${x0} 418H${x1}L${x1 - 3.6} 427.0L${x1} 434.5L${x1 - 2.16} 442.0L${x1} 448H${x0}L${x0 + 2.52} 439.0L${x0} 431.5L${x0 + 3.6} 424.0Z`;
}

/**
 * Jolly Roger Black Flag Caster Desk (1920x1080) built verbatim from
 * caster_desk_pirate.svg (1045x596), keeping cam frame interiors transparent
 * when transparentCams is enabled for live OBS webcam layers underneath.
 */
export default function JollyRogerCasterDesk({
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

  const brandName = resolveTournamentBrand(sched.header || tournament?.leaderboard?.header || {}, details)
    || 'FREE FIRE WORLD SERIES';
  const stageLabel = String(
    details.stageTitle
    || formatDayWeekTitle(details.totalDays, details.currentDay)
    || ''
  ).trim().toUpperCase();
  const topLabel = (stageLabel ? `${brandName} • ${stageLabel}` : brandName).toUpperCase();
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

  const camData = [
    {
      name: caster1 || (obsMode ? 'CASTER A' : 'CASTER A // NAME'),
      handle: handle1 || (obsMode ? '' : '@handle'),
      photo: overrides.cam1Photo || ''
    },
    {
      name: caster2 || (obsMode ? 'CASTER B' : 'CASTER B // NAME'),
      handle: handle2 || (obsMode ? '' : '@handle'),
      photo: overrides.cam2Photo || ''
    }
  ];

  const topEyebrowSize = topLabel.length > 48 ? 10 : topLabel.length > 38 ? 11.5 : 13;

  const stage = (
    <div
      data-design="jolly-roger"
      className="jolly-caster-desk-stage relative w-[1920px] h-[1080px] overflow-hidden select-none box-border"
      style={{
        backgroundColor: 'transparent',
        fontFamily: "'Barlow Condensed', sans-serif"
      }}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 1045 596"
        preserveAspectRatio="none"
        className="w-full h-full block"
        aria-label="Caster Desk"
      >
        <defs>
          {CAM_SLOTS.map((slot) => (
            <clipPath key={slot.clipId} id={slot.clipId}>
              <path d={slot.innerPath} />
            </clipPath>
          ))}
        </defs>

        {/* Top wavy banner */}
        <g className="jr-cd-top">
          <path d="M0 0H1045V66Q780 30 522 66T0 66Z" fill="#181412" />
          <text x="522" y="39" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="36" letterSpacing="3" fill="#F5F2EC" textAnchor="middle">
            CASTER DESK
          </text>
          <text x="14" y="28" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize={topEyebrowSize} letterSpacing="0" fill="#7C756D" textAnchor="start">
            {topLabel}
          </text>
          <text x="1031" y="28" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize={topEyebrowSize} letterSpacing="0" fill="#7C756D" textAnchor="end">
            {topLabel}
          </text>
          <g className="jr-skull-anim" style={{ '--jr-d': '0s' }}>
            <JrSkullEmblem x={360} y={26} scale={0.24} />
          </g>
          <g className="jr-skull-anim" style={{ '--jr-d': '-1.8s' }}>
            <JrSkullEmblem x={685} y={26} scale={0.24} />
          </g>
        </g>

        {/* Left & Right transparent torn-edge camera frames + riveted plaques */}
        {CAM_SLOTS.map((slot) => {
          const data = camData[slot.idx];
          const displayName = data.name.toUpperCase();
          const nameFontSize = displayName.length > 24 ? 20 : displayName.length > 18 ? 24 : 28;
          return (
            <g key={slot.idx}>
              {!transparentCams && (
                <g clipPath={`url(#${slot.clipId})`}>
                  <rect
                    x={slot.photoBox.x}
                    y={slot.photoBox.y}
                    width={slot.photoBox.w}
                    height={slot.photoBox.h}
                    fill="#181412"
                    fillOpacity="0.82"
                  />
                  {data.photo ? (
                    <image
                      x={slot.photoBox.x}
                      y={slot.photoBox.y}
                      width={slot.photoBox.w}
                      height={slot.photoBox.h}
                      preserveAspectRatio="xMidYMid slice"
                      href={data.photo}
                    />
                  ) : (
                    <>
                      <text
                        x={slot.cx}
                        y="242"
                        fontFamily="Barlow Condensed, sans-serif"
                        fontWeight="700"
                        fontSize="26"
                        letterSpacing="3"
                        fill="#F5F2EC"
                        fillOpacity="0.72"
                        textAnchor="middle"
                      >
                        {slot.label}
                      </text>
                      <text
                        x={slot.cx}
                        y="266"
                        fontFamily="Barlow Condensed, sans-serif"
                        fontWeight="700"
                        fontSize="13"
                        letterSpacing="2"
                        fill="#7C756D"
                        textAnchor="middle"
                      >
                        16:9 TRANSPARENT CUTOUT
                      </text>
                    </>
                  )}
                </g>
              )}

              {/* Torn-edge crimson outer frame + steel inner frame (interior transparent) */}
              <g className="jr-cd-frame" style={{ '--jr-d': `${slot.idx * 0.14}s` }}>
                <path className="jr-cd-frame-outer" d={slot.outerPath} fill="none" stroke="#9E1B1B" strokeWidth="10" style={{ '--jr-d': `${-slot.idx * 1.6}s` }} />
                <path d={slot.innerPath} fill="none" stroke="#7C756D" strokeWidth="2" />
              </g>

              {/* Riveted cream caster name plaque */}
              <g className="jr-cd-plaque" style={{ '--jr-d': `${0.2 + slot.idx * 0.14}s` }}>
                <path d={slot.plaquePath} fill="#F5F2EC" stroke="#7C756D" strokeWidth="2" />
                <path d={slot.scratch1} fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
                <path d={slot.scratch2} fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
                <path d={slot.scratch3} fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
                <circle cx={slot.rivetLeft} cy="377" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
                <circle cx={slot.rivetRight} cy="377" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
                <circle cx={slot.rivetLeft} cy="401" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
                <circle cx={slot.rivetRight} cy="401" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
                <text
                  x={slot.cx}
                  y="399"
                  fontFamily="Barlow Condensed, sans-serif"
                  fontWeight="700"
                  fontSize={nameFontSize}
                  letterSpacing="0"
                  fill="#181412"
                  textAnchor="middle"
                >
                  {displayName}
                </text>

                {/* Crimson torn-edge @handle plaque */}
                {data.handle && (
                  <g>
                    <path d={buildHandlePath(slot.cx, data.handle)} fill="#9E1B1B" stroke="#7C756D" strokeWidth="2" />
                    <text
                      x={slot.cx}
                      y="440"
                      fontFamily="Barlow Condensed, sans-serif"
                      fontWeight="700"
                      fontSize={data.handle.length > 18 ? 16 : 20}
                      letterSpacing="0"
                      fill="#F5F2EC"
                      textAnchor="middle"
                    >
                      {data.handle}
                    </text>
                  </g>
                )}
              </g>
            </g>
          );
        })}

        {/* Bottom wavy bar + rope + match ticker */}
        <g className="jr-cd-bottom">
          <path d="M0 505Q260 462 522 500T1045 495V596H0Z" fill="#181412" />
          <path d="M0 490Q522.5 514 1045 490" fill="none" stroke="#7C756D" strokeWidth="7" />
          <path className="jr-rope-dash" d="M0 490Q522.5 514 1045 490" fill="none" stroke="#181412" strokeWidth="7" strokeDasharray="3 9" />
          <text x="522" y="544" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="40" letterSpacing="2" fill="#F5F2EC" textAnchor="middle">
            {matchTicker}
          </text>
          <text x="522" y="578" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="20" letterSpacing="3" fill="#7C756D" textAnchor="middle">
            UPCOMING: MATCH
          </text>
          <g className="jr-skull-anim" style={{ '--jr-d': '-0.9s' }}>
            <JrSkullEmblem x={522} y={455} scale={0.55} />
          </g>
          <g className="jr-skull-anim" style={{ '--jr-d': '-2.4s' }}>
            <JrSkullEmblem x={75} y={550} scale={0.42} />
          </g>
          <g className="jr-skull-anim" style={{ '--jr-d': '-1.2s' }}>
            <JrSkullEmblem x={970} y={550} scale={0.42} />
          </g>
        </g>
      </svg>
    </div>
  );

  const controls = !uiHidden ? (
    <div
      className={obsMode
        ? 'fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex flex-wrap items-center gap-2 px-3 py-2 rounded bg-[#181412]/95 border border-[#9E1B1B] text-xs text-[#F5F2EC] shadow-2xl'
        : 'mt-2 flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded bg-[#181412] border border-[#7C756D]/60 text-xs text-[#F5F2EC]'}
    >
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setTransparentCams((t) => !t)}
          className={`px-2.5 py-1 rounded font-bold uppercase border ${
            transparentCams
              ? 'bg-[#9E1B1B] border-[#F5F2EC] text-[#F5F2EC]'
              : 'bg-[#2a2320] border-[#7C756D] text-[#F5F2EC]'
          }`}
        >
          Transparent Cams {transparentCams ? 'ON' : 'OFF'}
        </button>
        <button
          type="button"
          onClick={() => setDrawerOpen((d) => !d)}
          className="px-2.5 py-1 rounded font-bold uppercase bg-[#F5F2EC] text-[#181412]"
        >
          {drawerOpen ? 'Close Edit' : 'Quick Edit'}
        </button>
        {obsMode && (
          <button
            type="button"
            onClick={() => { setUiHidden(true); setDrawerOpen(false); }}
            className="px-2.5 py-1 rounded font-bold uppercase bg-[#2a2320] border border-[#9E1B1B] text-[#F5F2EC]"
          >
            Hide UI (H)
          </button>
        )}
      </div>

      {drawerOpen && (
        <div className="w-full grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-[#7C756D]/40">
          <input
            type="text"
            value={caster1}
            placeholder="Caster 1 Name"
            onChange={(e) => setOverrides((p) => ({ ...p, caster1: e.target.value }))}
            className="px-2 py-1 rounded bg-[#2a2320] border border-[#7C756D]/60 text-[#F5F2EC]"
          />
          <input
            type="text"
            value={handle1}
            placeholder="Caster 1 @handle"
            onChange={(e) => setOverrides((p) => ({ ...p, handle1: e.target.value }))}
            className="px-2 py-1 rounded bg-[#2a2320] border border-[#7C756D]/60 text-[#F5F2EC]"
          />
          <input
            type="text"
            value={caster2}
            placeholder="Caster 2 Name"
            onChange={(e) => setOverrides((p) => ({ ...p, caster2: e.target.value }))}
            className="px-2 py-1 rounded bg-[#2a2320] border border-[#7C756D]/60 text-[#F5F2EC]"
          />
          <input
            type="text"
            value={handle2}
            placeholder="Caster 2 @handle"
            onChange={(e) => setOverrides((p) => ({ ...p, handle2: e.target.value }))}
            className="px-2 py-1 rounded bg-[#2a2320] border border-[#7C756D]/60 text-[#F5F2EC]"
          />
          <label className="cursor-pointer px-2 py-1 rounded bg-[#2a2320] border border-[#7C756D]/60 text-center font-bold text-[#F5F2EC]">
            Cam 1 Photo
            <input type="file" accept="image/*" className="hidden" onChange={(e) => handlePhotoUpload('cam1Photo', e)} />
          </label>
          <label className="cursor-pointer px-2 py-1 rounded bg-[#2a2320] border border-[#7C756D]/60 text-center font-bold text-[#F5F2EC]">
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
              className="col-span-2 px-3 py-1 rounded font-bold uppercase bg-[#9E1B1B] border border-[#F5F2EC]/70 text-[#F5F2EC] hover:brightness-110 transition disabled:opacity-60"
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
        className="relative w-full overflow-hidden rounded-md border border-[#7C756D]/60 bg-[#7C756D]/25 shadow-2xl"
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

