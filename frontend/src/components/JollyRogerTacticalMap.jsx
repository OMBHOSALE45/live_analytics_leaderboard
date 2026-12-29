import React, { useId } from 'react';
import { JrSkullEmblem } from './JollyRogerFinalPoster';

const PLANK_ROWS = Array.from({ length: 10 }, (_, i) => i);
const COMPASS_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

function buildRivetPlaquePath(x0, y0, w, h) {
  const x1 = x0 + w;
  const y1 = y0 + h;
  return `M${x0} ${y0}H${x1}L${x1 - 5.52} ${y0 + h * 0.3}L${x1} ${y0 + h * 0.55}L${x1 - 3.312} ${y0 + h * 0.8}L${x1} ${y1}H${x0}L${x0 + 3.864} ${y0 + h * 0.7}L${x0} ${y0 + h * 0.45}L${x0 + 5.52} ${y0 + h * 0.2}Z`;
}

/**
 * Exact Black Flag pirate SVG Tactical View (1428x803) for Jolly Roger.
 * Keeps the right live gameplay window (x=658..1372, y=280..696) transparent
 * when obsMode is true so OBS game capture renders cleanly behind the frame.
 */
export default function JollyRogerTacticalMap({
  mapPhoto = '',
  mapName = 'Tactical Map',
  aliveTeams = [],
  deployCoords = [],
  zoneStatusText = 'SAFE ZONE',
  zoneTimeText = 'STANDBY',
  obsMode = false
}) {
  const uid = useId().replace(/:/g, '');
  const zoneLabel = `${zoneStatusText} ${zoneTimeText}`.toUpperCase();
  const zoneW = Math.min(520, Math.max(380, Math.round(zoneLabel.length * 13.5 + 48)));
  const zoneX0 = 336 - zoneW / 2;

  return (
    <div
      data-design="jolly-roger"
      className="jolly-tactical-stage relative w-[1085px] h-[610px] overflow-hidden select-none box-border"
      style={{
        backgroundColor: obsMode ? 'transparent' : '#181412',
        fontFamily: "'Barlow Condensed', sans-serif"
      }}
    >
      {/* Left Circular Tactical Map + Safe Zone Rings + Live Deployment Pins */}
      <div
        className="absolute z-10 rounded-full overflow-hidden"
        style={{
          left: '6.4426%',
          top: '29.1407%',
          width: '34.1737%',
          height: '60.7721%',
          backgroundColor: '#181412'
        }}
      >
        {mapPhoto ? (
          <img src={mapPhoto} alt={mapName} className="w-full h-full object-cover opacity-90" />
        ) : (
          <div
            className="w-full h-full"
            style={{ background: 'radial-gradient(circle at 50% 48%, #471818 0%, #241614 58%, #181412 100%)' }}
          />
        )}
        <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true">
          <circle cx="50" cy="50" r="34" fill="none" stroke="#F5F2EC" strokeWidth="0.9" strokeOpacity="0.82" />
          <circle cx="50" cy="50" r="21" fill="none" stroke="#ffe14d" strokeWidth="1" strokeDasharray="3 2" />
          <circle cx="50" cy="50" r="10" fill="#ffe14d" fillOpacity="0.14" stroke="#ffe14d" strokeWidth="0.8" />
          <line x1="30" y1="22" x2="50" y2="50" stroke="#ffe14d" strokeWidth="1" strokeDasharray="2 1.5" />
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
                className="w-5 h-5 rounded-full border-2 flex items-center justify-center text-[7px] font-black text-[#F5F2EC] shadow"
                style={{ borderColor: t.color || '#9E1B1B', backgroundColor: '#181412' }}
              >
                {tag.slice(0, 2)}
              </span>
              <span className="px-1 text-[8px] font-bold uppercase text-[#F5F2EC] leading-tight mt-0.5 bg-[#181412]/90">
                {tag}
              </span>
            </div>
          );
        })}
      </div>

      {/* Preview hint inside right live feed frame (hidden in OBS cutout mode) */}
      {!obsMode && (
        <div
          className="absolute z-10 flex flex-col items-center justify-center text-center px-6"
          style={{
            left: '46.0784%',
            top: '34.8692%',
            width: '50%',
            height: '51.8057%',
            backgroundColor: '#181412'
          }}
        >
          <div
            className="font-bold uppercase tracking-widest text-[#F5F2EC]"
            style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: '26px' }}
          >
            LIVE GAMEPLAY FEED
          </div>
          <div
            className="font-bold uppercase tracking-wider text-[#7C756D] mt-1"
            style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: '13px' }}
          >
            TRANSPARENT OBS CUTOUT — PLACE GAME CAPTURE BEHIND THIS SOURCE
          </div>
        </div>
      )}

      {/* Exact map_game_feed_pirate.svg Overlay (masks out circular map + right game feed hole) */}
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 1428 803"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full block pointer-events-none z-20"
        aria-label="Tactical View"
      >
        <defs>
          <mask id={`jr-mf-hole-${uid}`}>
            <rect width="1428" height="803" fill="#FFFFFF" />
            <circle cx="336" cy="478" r="244" fill="#000000" />
            <path d="M658 280H1372V696H658Z" fill="#000000" />
          </mask>
        </defs>

        {/* Weathered plank backdrop + crimson compass/feed outer frames (cut open at map circle & game feed rect) */}
        <g mask={`url(#jr-mf-hole-${uid})`}>
          <path d="M0 0H1428V803H0Z" fill="#181412" />
          {PLANK_ROWS.map((i) => {
            const y = i * 86;
            const seams = i % 2 === 0 ? [120, 580, 1040] : [350, 810, 1270];
            return (
              <g key={`pl-${y}`}>
                <path d={`M0 ${y}H1428`} fill="none" stroke="#000" strokeWidth="4" opacity="0.5" />
                {seams.map((sx) => (
                  <React.Fragment key={`sm-${sx}`}>
                    <path d={`M${sx} ${y}v86`} fill="none" stroke="#000" strokeWidth="3" opacity="0.5" />
                    <circle cx={sx + 14} cy={y + 16} r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
                  </React.Fragment>
                ))}
                <path d={`M60 ${y + 34}h257.04M785.4 ${y + 60}h314.16`} fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.25" />
              </g>
            );
          })}

          {/* 8 compass spokes + outer crimson wheel behind left map hole */}
          {COMPASS_ANGLES.map((deg) => (
            <g key={`sp-${deg}`} transform={`rotate(${deg} 336 478)`}>
              <path d="M327 228V182Q336 166 345 182V228Z" fill="#7C756D" stroke="#181412" strokeWidth="2" />
            </g>
          ))}
          <circle cx="336" cy="478" r="262" fill="#9E1B1B" stroke="#7C756D" strokeWidth="6" />

          {/* Right torn-edge crimson feed frame behind inner cutout rect */}
          <path d="M640 262H1390L1380 397.6L1390 510.6L1384.0 623.6L1390 714H640L647.0 578.4L640 465.4L650 352.4Z" fill="#9E1B1B" stroke="#7C756D" strokeWidth="2" />
          <path d="M700.0 397.6h165.0" fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
          <path d="M1052.5 569.36h165.0" fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
          <path d="M865.0 650.72h165.0" fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
        </g>

        {/* Outer dashed rope border + 4 corner crimson rivets */}
        <path d="M18 18H1410V785H18Z" fill="none" stroke="#7C756D" strokeWidth="10" />
        <path d="M18 18H1410V785H18Z" fill="none" stroke="#181412" strokeWidth="10" strokeDasharray="4 11" />
        {[
          [18, 18],
          [18, 785],
          [1410, 18],
          [1410, 785]
        ].map(([cx, cy]) => (
          <React.Fragment key={`r-${cx}-${cy}`}>
            <circle cx={cx} cy={cy} r="16" fill="#9E1B1B" stroke="#7C756D" strokeWidth="4" />
            <circle cx={cx} cy={cy} r="5" fill="#F5F2EC" />
          </React.Fragment>
        ))}

        {/* Top hanging TACTICAL VIEW banner */}
        <path d="M324 26H1104V186L963.5999999999999 216L870.0 194L714.0 212L589.2 186L448.8 210L324 188Z" fill="#181412" stroke="#7C756D" strokeWidth="3" />
        <path d="M310 26H1118" fill="none" stroke="#7C756D" strokeWidth="12" />
        <circle cx="310" cy="26" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        <circle cx="1118" cy="26" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        <JrSkullEmblem x={414} y={100} scale={0.7} />
        <JrSkullEmblem x={1014} y={100} scale={0.7} />
        <text x="714" y="112" fontFamily="Cinzel, serif" fontWeight="900" fontSize="53" letterSpacing="0" fill="#F5F2EC" textAnchor="middle">
          TACTICAL VIEW
        </text>
        <path d="M484 136H944L928 158L944 180H484L500 158Z" fill="#9E1B1B" stroke="#7C756D" strokeWidth="2" />
        <text x="714" y="167" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="25" letterSpacing="2" fill="#F5F2EC" textAnchor="middle">
          MAP  •  LIVE FEED
        </text>

        {/* Left map inner dark bezel */}
        <circle cx="336" cy="478" r="244" fill="none" stroke="#181412" strokeWidth="6" />

        {/* Left map top crimson torn plaque */}
        <path d="M120 226H552L546.72 239.2L552 250.2L548.832 261.2L552 270H120L123.696 256.8L120 245.8L125.28 234.8Z" fill="#9E1B1B" stroke="#7C756D" strokeWidth="2" />
        <path d="M154.56 239.2h95.04" fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
        <path d="M357.6 255.92h95.04" fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
        <path d="M249.6 263.84h95.04" fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
        <circle cx="136" cy="237" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        <circle cx="536" cy="237" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        <circle cx="136" cy="259" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        <circle cx="536" cy="259" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        <text x="336" y="257" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="24" letterSpacing="0" fill="#F5F2EC" textAnchor="middle">
          TACTICAL MAP // TEAM DEPLOYMENT
        </text>

        {/* Left map bottom cream safe zone plaque */}
        <path d={buildRivetPlaquePath(zoneX0, 722, zoneW, 46)} fill="#F5F2EC" stroke="#7C756D" strokeWidth="2" />
        <path d={`M${zoneX0 + 30.4} 735.8h83.6`} fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
        <path d={`M${zoneX0 + zoneW * 0.55} 753.28h83.6`} fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
        <circle cx={zoneX0 + 16} cy="733" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        <circle cx={zoneX0 + zoneW - 16} cy="733" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        <circle cx={zoneX0 + 16} cy="757" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        <circle cx={zoneX0 + zoneW - 16} cy="757" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        <text x="336" y="754" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize={zoneLabel.length > 34 ? 21 : 25} letterSpacing="0" fill="#181412" textAnchor="middle">
          {zoneLabel}
        </text>

        {/* Right game feed suspension chains + frame rivets */}
        {[690, 1340].map((cx) => (
          <React.Fragment key={`ch-${cx}`}>
            <ellipse cx={cx} cy="190" rx="3" ry="12" fill="none" stroke="#7C756D" strokeWidth="3" />
            <ellipse cx={cx} cy="208" rx="6" ry="12" fill="none" stroke="#7C756D" strokeWidth="3" />
            <ellipse cx={cx} cy="226" rx="3" ry="12" fill="none" stroke="#7C756D" strokeWidth="3" />
            <ellipse cx={cx} cy="244" rx="6" ry="12" fill="none" stroke="#7C756D" strokeWidth="3" />
          </React.Fragment>
        ))}
        {[
          [656, 273],
          [1374, 273],
          [656, 703],
          [1374, 703]
        ].map(([cx, cy]) => (
          <circle key={`fr-${cx}-${cy}`} cx={cx} cy={cy} r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        ))}

        {/* Right game feed top title plaque */}
        <path d="M690 238H1160L1154.48 251.8L1160 263.3L1156.688 274.8L1160 284H690L693.864 270.2L690 258.7L695.52 247.2Z" fill="#181412" stroke="#9E1B1B" strokeWidth="3" />
        <path d="M727.6 251.8h103.4" fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
        <path d="M948.5 269.28h103.4" fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
        <path d="M831.0 277.56h103.4" fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
        <circle cx="706" cy="249" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        <circle cx="1144" cy="249" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        <circle cx="706" cy="273" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        <circle cx="1144" cy="273" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        <text x="925" y="270" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="24" letterSpacing="0" fill="#F5F2EC" textAnchor="middle">
          LIVE GAME FEED // SPECTATOR POV
        </text>

        {/* Right game feed cream LIVE badge */}
        <path d="M1250 238H1360L1354.48 251.8L1360 263.3L1356.688 274.8L1360 284H1250L1253.864 270.2L1250 258.7L1255.52 247.2Z" fill="#F5F2EC" stroke="#7C756D" strokeWidth="2" />
        <path d="M1258.8 251.8h24.2" fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
        <path d="M1310.5 269.28h24.2" fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
        <path d="M1283.0 277.56h24.2" fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
        <circle cx="1266" cy="249" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        <circle cx="1344" cy="249" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        <circle cx="1266" cy="273" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        <circle cx="1344" cy="273" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        <circle cx="1276" cy="261" r="8" fill="#9E1B1B" />
        <text x="1312" y="270" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="25" letterSpacing="0" fill="#181412" textAnchor="middle">
          LIVE
        </text>

        {/* Bottom center skull emblem */}
        <JrSkullEmblem x={1015} y={742} scale={0.46} />
      </svg>
    </div>
  );
}
