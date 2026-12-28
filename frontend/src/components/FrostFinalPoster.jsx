import React, { useId } from 'react';
import { resolveStandingsLogo } from '../utils/authApi';
import { getTournamentInitials } from '../utils/tournamentMeta';

const FONT = "'Saira Condensed', 'Barlow Condensed', sans-serif";
const ORD = ['TH', 'ST', 'ND', 'RD'];
function ordinal(n) {
  const v = n % 100;
  return `${n}${ORD[(v - 20) % 10] || ORD[v] || ORD[0]}`;
}

function pillPath(x, y, w, h, rBig, rSmall = 6) {
  return `M${x + rBig} ${y}H${x + w - rSmall}Q${x + w} ${y} ${x + w} ${y + rSmall}V${y + h - rBig}Q${x + w} ${y + h} ${x + w - rBig} ${y + h}H${x + rSmall}Q${x} ${y + h} ${x} ${y + h - rSmall}V${y + rBig}Q${x} ${y} ${x + rBig} ${y}Z`;
}

/**
 * Frost Ice Crystal Game & Final Standings poster (2048x1151 native SVG) built directly from
 * final_standings.svg in #EBF8FF/#BEE2F8, #023E8A, #0096C7, #48CAE4, #0A2540, #FFFFFF.
 */
export default function FrostFinalPoster({
  header = {},
  rows = [],
  gamesBanked = 0,
  viewLabel = '',
  obsCompact = false,
  showBooyahsCol = true
}) {
  const uid = useId().replace(/:/g, '');
  const bgId = `fr-fs-bg-${uid}`;
  const blueId = `fr-fs-bl-${uid}`;
  const rowId = `fr-fs-rw-${uid}`;
  const heroClipId = `fr-fs-hc-${uid}`;

  const ordered = Array.isArray(rows) ? rows.slice(0, 12) : [];
  const first = ordered[0] || null;
  const rest = ordered.slice(1, 12);

  const titleText = String(header.title || (showBooyahsCol ? 'FINAL STANDINGS' : 'GAME STANDINGS')).toUpperCase();
  const brandText = String(header.brandTitle || 'TOURNAMENT').toUpperCase();
  const initials = getTournamentInitials(brandText).slice(0, 4);
  const yearMatch = brandText.match(/\b(20\d{2})\b/);
  const leftTopText = yearMatch ? initials.replace(/\d+/, '') || 'FF' : initials;
  const leftBotText = yearMatch ? yearMatch[1] : 'LIVE';
  const groupText = String(header.groupLabel || 'OVERALL').toUpperCase();
  const subText = String(
    [header.subtitle, header.matchLabel || (showBooyahsCol && gamesBanked > 0 ? `ALL GAMES (${gamesBanked})` : viewLabel)]
      .filter(Boolean)
      .join('  •  ') || (showBooyahsCol ? `ALL GAMES (${gamesBanked})` : 'MATCH STANDINGS')
  ).toUpperCase();
  const bankedLabel = gamesBanked > 0
    ? `${gamesBanked} MATCH${gamesBanked === 1 ? '' : 'ES'} BANKED`
    : (viewLabel || 'LIVE STANDINGS').toUpperCase();

  const firstLogo = resolveStandingsLogo(first?.logo || first?.logoFile);
  const firstName = String(first?.name || first?.clanTag || 'TBD').toUpperCase();
  const firstBooyahs = Number(first?.booyahs || 0);
  const firstElims = first?.elimsPts ?? first?.elims ?? 0;
  const firstPos = first?.placementPts ?? first?.placementPoints ?? 0;
  const firstTotal = first?.totalPts ?? first?.points ?? 0;
  const firstPlayers = Array.isArray(first?.players)
    ? first.players.slice(0, 4).map((p) => String(typeof p === 'string' ? p : (p?.name || '')).toUpperCase()).filter(Boolean)
    : [];

  const renderColHeaders = (xBase) => (
    <g>
      <text x={xBase + 120} y="492" fontFamily={FONT} fontWeight="800" fontSize="24" letterSpacing="3" fill="#023E8A" textAnchor="start">TEAM</text>
      {showBooyahsCol && xBase === 30 && (
        <text x={xBase + 515} y="492" fontFamily={FONT} fontWeight="800" fontSize="24" fill="#023E8A" textAnchor="middle">BOOYAHS</text>
      )}
      <text x={xBase + 650} y="492" fontFamily={FONT} fontWeight="800" fontSize="24" letterSpacing="2" fill="#023E8A" textAnchor="middle">ELIMS</text>
      <text x={xBase + 760} y="492" fontFamily={FONT} fontWeight="800" fontSize="24" letterSpacing="2" fill="#023E8A" textAnchor="middle">PLACE</text>
      <text x={xBase + 900} y="492" fontFamily={FONT} fontWeight="800" fontSize="24" letterSpacing="2" fill="#023E8A" textAnchor="middle">TOTAL</text>
    </g>
  );

  const renderRow = (team, rankNum, colIdx, rowIdx) => {
    const x0 = colIdx === 0 ? 30 : 1034;
    const y0 = 508 + rowIdx * 94;
    const logo = resolveStandingsLogo(team?.logo || team?.logoFile);
    const label = String(team?.name || team?.clanTag || `TEAM ${rankNum}`).toUpperCase();
    const nameSize = label.length <= 7 ? 42 : label.length <= 11 ? 34 : 26;
    const elims = team?.elimsPts ?? team?.elims ?? 0;
    const pos = team?.placementPts ?? team?.placementPoints ?? 0;
    const total = team?.totalPts ?? team?.points ?? 0;
    const booyahs = Number(team?.booyahs || 0);
    const isPodium = rankNum <= 3;

    return (
      <g key={team?.id || `row-${rankNum}`}>
        <path d={pillPath(x0, y0, 984, 82, 38, 8)} fill={`url(#${rowId})`} stroke="#0096C7" strokeWidth="3" />
        <text x={x0 + 55} y={y0 + 54} fontFamily={FONT} fontWeight="800" fontSize="32" fill="#0096C7" textAnchor="middle">
          {ordinal(rankNum)}
        </text>
        <circle cx={x0 + 148} cy={y0 + 41} r="30" fill="#0A2540" stroke="#48CAE4" strokeWidth="2" />
        {logo ? (
          <image
            x={x0 + 125.5}
            y={y0 + 18.5}
            width="45"
            height="45"
            preserveAspectRatio="xMidYMid meet"
            href={logo}
            style={{ mixBlendMode: 'lighten' }}
          />
        ) : (
          <text x={x0 + 148} y={y0 + 49} fontFamily={FONT} fontWeight="800" fontSize="20" fill="#48CAE4" textAnchor="middle">
            {label.slice(0, 3)}
          </text>
        )}
        <text x={x0 + 205} y={y0 + 55} fontFamily={FONT} fontWeight="800" fontSize={nameSize} fill="#0A2540" textAnchor="start">
          {label.slice(0, 13)}
        </text>
        {showBooyahsCol && booyahs > 0 && (
          <g>
            <path d={pillPath(x0 + 470, y0 + 18, 90, 46, 22, 5)} fill="#48CAE4" />
            <text x={x0 + 515} y={y0 + 52} fontFamily={FONT} fontWeight="800" fontSize="30" fill="#0A2540" textAnchor="middle">
              {`×${booyahs}`}
            </text>
          </g>
        )}
        <text x={x0 + 650} y={y0 + 55} fontFamily={FONT} fontWeight="800" fontSize="40" fill="#0A2540" textAnchor="middle">{elims}</text>
        <text x={x0 + 760} y={y0 + 55} fontFamily={FONT} fontWeight="800" fontSize="40" fill="#023E8A" textAnchor="middle">{pos}</text>
        <path
          d={pillPath(x0 + 836, y0 + 8, 136, 66, 30, 6)}
          fill={isPodium ? '#023E8A' : `url(#${blueId})`}
        />
        <text x={x0 + 904} y={y0 + 55} fontFamily={FONT} fontWeight="800" fontSize="46" fill="#FFFFFF" textAnchor="middle">{total}</text>
      </g>
    );
  };

  return (
    <div
      data-design="theme-4-frost"
      className={`frost-final-stage relative overflow-hidden select-none box-border ${
        obsCompact ? 'w-[1085px] h-[610px]' : 'w-full aspect-video rounded-lg border border-[#0096C7]/60'
      }`}
      style={{ background: '#EBF8FF' }}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 2048 1151"
        preserveAspectRatio="xMidYMid meet"
        className="w-full h-full block"
        role="img"
        aria-label={titleText}
      >
        <defs>
          <linearGradient id={bgId} x1="0" y1="0" x2="2048" y2="1151" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#EBF8FF" />
            <stop offset="100%" stopColor="#BEE2F8" />
          </linearGradient>
          <linearGradient id={blueId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#023E8A" />
            <stop offset="100%" stopColor="#0096C7" />
          </linearGradient>
          <linearGradient id={rowId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#DAF2FF" />
          </linearGradient>
          <clipPath id={heroClipId}>
            <circle cx="170" cy="312" r="94" />
          </clipPath>
        </defs>

        {/* Background + Bottom Wave Lines */}
        <path d="M0 0H2048V1151H0Z" fill={`url(#${bgId})`} />
        <path d="M0 1100C512 1040 819.2 1160 1331.2 1100S1843.2 1070 2048 1100" fill="none" stroke="#0096C7" strokeWidth="4" opacity="1.0" />
        <path d="M0 1109C512 1049 819.2 1169 1331.2 1109S1843.2 1079 2048 1109" fill="none" stroke="#0096C7" strokeWidth="4" opacity="0.7" />
        <path d="M0 1118C512 1058 819.2 1178 1331.2 1118S1843.2 1088 2048 1118" fill="none" stroke="#0096C7" strokeWidth="4" opacity="0.4" />

        {/* Top Header */}
        <path d="M80 24H142Q150 24 150 32V94Q150 144 100 144H38Q30 144 30 136V74Q30 24 80 24Z" fill={`url(#${blueId})`} />
        {header.logo ? (
          <image x="42" y="36" width="96" height="96" preserveAspectRatio="xMidYMid meet" href={header.logo} />
        ) : (
          <>
            <text x="90" y="82" fontFamily={FONT} fontWeight="800" fontSize="34" fill="#FFFFFF" textAnchor="middle">{leftTopText}</text>
            <text x="90" y="120" fontFamily={FONT} fontWeight="800" fontSize="30" fill="#BEE2F8" textAnchor="middle">{leftBotText}</text>
          </>
        )}
        <text x="175" y="78" fontFamily={FONT} fontWeight="800" fontSize="42" fill="#0A2540" textAnchor="start">{brandText.slice(0, 22)}</text>
        <text x="175" y="126" fontFamily={FONT} fontWeight="600" fontSize="28" fill="#0096C7" textAnchor="start">{bankedLabel}</text>

        <text x="1024" y="42" fontFamily={FONT} fontWeight="600" fontSize="22" letterSpacing="6" fill="#023E8A" textAnchor="middle">{brandText.slice(0, 32)}</text>
        <text x="1024" y="112" fontFamily={FONT} fontWeight="800" fontSize="80" letterSpacing="3" fill="#0A2540" textAnchor="middle">{titleText}</text>
        <text x="1024" y="152" fontFamily={FONT} fontWeight="800" fontSize="30" letterSpacing="3" fill="#0096C7" textAnchor="middle">{subText.slice(0, 48)}</text>

        <text x="2018" y="78" fontFamily={FONT} fontWeight="800" fontSize="46" fill="#0A2540" textAnchor="end">{groupText}</text>
        <text x="2018" y="126" fontFamily={FONT} fontWeight="600" fontSize="28" fill="#0096C7" textAnchor="end">
          {showBooyahsCol ? `CUMULATIVE • ${gamesBanked}G` : 'SINGLE MATCH'}
        </text>

        {/* Hero #1 Banner */}
        <path d="M150 176H2010Q2018 176 2018 184V326Q2018 446 1898 446H38Q30 446 30 438V296Q30 176 150 176Z" fill={`url(#${blueId})`} />
        <path d="M900 400C1175 355 1340 445 1615 400S1890 377.5 2000 400" fill="none" stroke="#48CAE4" strokeWidth="4" opacity="1.0" />
        <path d="M900 409C1175 364 1340 454 1615 409S1890 386.5 2000 409" fill="none" stroke="#48CAE4" strokeWidth="4" opacity="0.7" />
        <path d="M900 418C1175 373 1340 463 1615 418S1890 395.5 2000 418" fill="none" stroke="#48CAE4" strokeWidth="4" opacity="0.4" />

        <circle cx="170" cy="312" r="100" fill="#0A2540" stroke="#FFFFFF" strokeWidth="6" />
        {firstLogo ? (
          <image
            x="90"
            y="232"
            width="160"
            height="160"
            preserveAspectRatio="xMidYMid meet"
            clipPath={`url(#${heroClipId})`}
            href={firstLogo}
            style={{ mixBlendMode: 'lighten' }}
          />
        ) : (
          <text x="170" y="330" fontFamily={FONT} fontWeight="800" fontSize="64" fill="#48CAE4" textAnchor="middle">
            {firstName.slice(0, 3)}
          </text>
        )}
        <text x="320" y="270" fontFamily={FONT} fontWeight="800" fontSize="80" fill="#BEE2F8" textAnchor="start">1ST</text>
        <text x="320" y="388" fontFamily={FONT} fontWeight="800" fontSize={firstName.length <= 5 ? 110 : firstName.length <= 9 ? 82 : 60} fill="#FFFFFF" textAnchor="start">
          {firstName.slice(0, 14)}
        </text>
        {showBooyahsCol && firstBooyahs > 0 && (
          <g>
            <path d={pillPath(505, 215, 200, 52, 26, 6)} fill="#FFFFFF" />
            <text x="605" y="252" fontFamily={FONT} fontWeight="800" fontSize="30" fill="#0A2540" textAnchor="middle">
              {`BOOYAH ×${firstBooyahs}`}
            </text>
          </g>
        )}

        {firstPlayers.map((pName, i) => (
          <g key={`p-${i}`}>
            <path d={pillPath(620 + i * 170, 320, 155, 52, 24, 5)} fill="#0A2540" />
            <text x={697 + i * 170} y="356" fontFamily={FONT} fontWeight="800" fontSize={pName.length <= 9 ? 28 : 22} fill="#FFFFFF" textAnchor="middle">
              {pName.slice(0, 12)}
            </text>
          </g>
        ))}

        {/* Hero Stat Circles */}
        <circle cx="1460" cy="300" r="86" fill="#0A2540" stroke="#48CAE4" strokeWidth="5" />
        <text x="1460" y="322" fontFamily={FONT} fontWeight="800" fontSize="76" fill="#FFFFFF" textAnchor="middle">{firstElims}</text>
        <text x="1460" y="424" fontFamily={FONT} fontWeight="800" fontSize="28" letterSpacing="2" fill="#FFFFFF" textAnchor="middle">ELIMS PTS</text>

        <circle cx="1660" cy="300" r="86" fill="#0A2540" stroke="#48CAE4" strokeWidth="5" />
        <text x="1660" y="322" fontFamily={FONT} fontWeight="800" fontSize="76" fill="#FFFFFF" textAnchor="middle">{firstPos}</text>
        <text x="1660" y="424" fontFamily={FONT} fontWeight="800" fontSize="28" letterSpacing="2" fill="#FFFFFF" textAnchor="middle">PLACEMENT</text>

        <circle cx="1860" cy="300" r="86" fill="#FFFFFF" stroke="#48CAE4" strokeWidth="5" />
        <text x="1860" y="322" fontFamily={FONT} fontWeight="800" fontSize="76" fill="#0A2540" textAnchor="middle">{firstTotal}</text>
        <text x="1860" y="424" fontFamily={FONT} fontWeight="800" fontSize="28" letterSpacing="2" fill="#FFFFFF" textAnchor="middle">TOTAL PTS</text>

        {/* Table Column Headers */}
        {renderColHeaders(30)}
        {renderColHeaders(1034)}

        {/* 2nd–7th Left Column & 8th–12th Right Column */}
        {rest.slice(0, 6).map((team, idx) => renderRow(team, idx + 2, 0, idx))}
        {rest.slice(6, 11).map((team, idx) => renderRow(team, idx + 8, 1, idx))}
      </svg>
    </div>
  );
}
