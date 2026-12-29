import React from 'react';
import { resolveStandingsLogo } from '../utils/authApi';

function getOrdinal(n) {
  const s = ['TH', 'ST', 'ND', 'RD'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
}

export function JrSkullEmblem({ x, y, scale = 0.8 }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} aria-hidden="true">
      <g transform="scale(1 1)">
        <path d="M-52 40Q0 -4 46 -52L58 -56L54 -42Q14 6 -44 48Z" fill="#7C756D" stroke="#181412" strokeWidth="2" />
        <path d="M-62 30L-34 58" fill="none" stroke="#F5F2EC" strokeWidth="6" />
        <path d="M-48 44L-62 58" fill="none" stroke="#9E1B1B" strokeWidth="9" />
      </g>
      <g transform="scale(-1 1)">
        <path d="M-52 40Q0 -4 46 -52L58 -56L54 -42Q14 6 -44 48Z" fill="#7C756D" stroke="#181412" strokeWidth="2" />
        <path d="M-62 30L-34 58" fill="none" stroke="#F5F2EC" strokeWidth="6" />
        <path d="M-48 44L-62 58" fill="none" stroke="#9E1B1B" strokeWidth="9" />
      </g>
      <path d="M0 -30C-24 -30 -34 -14 -32 4Q-31 16 -20 20L-17 38H17L20 20Q31 16 32 4C34 -14 24 -30 0 -30Z" fill="#F5F2EC" stroke="#181412" strokeWidth="3" />
      <circle cx="-13" cy="3" r="9" fill="#181412" />
      <circle cx="13" cy="3" r="9" fill="#181412" />
      <path d="M0 12L-5 22H5Z" fill="#181412" />
      <path d="M-9 28V38M0 28V38M9 28V38" fill="none" stroke="#181412" strokeWidth="3" />
      <path d="M-56 -18Q-30 -24 -24 -44Q0 -62 24 -44Q30 -24 56 -18Q28 -30 0 -24Q-28 -30 -56 -18Z" fill="#181412" stroke="#7C756D" strokeWidth="3" />
      <path d="M-30 -27Q0 -38 30 -27" fill="none" stroke="#9E1B1B" strokeWidth="7" />
      <circle cx="0" cy="-44" r="6" fill="#F5F2EC" />
    </g>
  );
}

const JR_PLANK_YS = Array.from({ length: 18 }, (_, i) => 40 + i * 64);
const JR_CHAIN_YS = Array.from({ length: 44 }, (_, i) => 186 + i * 18);

/**
 * Exact Black Flag pirate SVG standings layout for Jolly Roger
 * (handles both Game Standings when showBooyahsCol=false and
 * Final Standings when showBooyahsCol=true).
 */
export default function JollyRogerFinalPoster({
  header = {},
  rows = [],
  gamesBanked = 0,
  viewLabel = '',
  obsCompact = false,
  showBooyahsCol = true
}) {
  const ordered = Array.isArray(rows) ? rows.slice(0, 12) : [];
  const first = ordered[0] || null;
  const rest = ordered.slice(1, 12);
  const firstLogo = resolveStandingsLogo(first?.logo || first?.logoFile);
  const firstTag = String(first?.clanTag || first?.name || '1ST').trim().toUpperCase();
  const firstBooyahs = Number(first?.booyahs || 0);
  const brandTitle = String(header.brandTitle || 'FFWS GF2026').trim().toUpperCase();
  const displayTitle = String(header.title || (showBooyahsCol ? 'FINAL STANDINGS' : 'GAME STANDINGS')).trim().toUpperCase();
  const matchPart = header.matchLabel || (showBooyahsCol ? `ALL GAMES (${gamesBanked})` : 'GAME 1');
  const displaySubtitle = [header.subtitle, matchPart].filter(Boolean).join('  |  ').toUpperCase();
  const bankedText = (
    viewLabel
    || (gamesBanked > 0 ? `${gamesBanked} MATCH${gamesBanked > 1 ? 'ES' : ''} BANKED` : 'STANDINGS STAGE')
  ).toUpperCase();
  const groupText = String(header.groupLabel || '').trim().toUpperCase();
  const players = Array.isArray(first?.players) ? first.players.slice(0, 4) : [];
  const clipPrefix = showBooyahsCol ? 'jr-fs-row-logo' : 'jr-gs-row-logo';

  return (
    <div
      className={`${showBooyahsCol ? 'jolly-final-stage' : 'jolly-game-standings-stage'} relative overflow-hidden bg-[#181412] select-none box-border ${
        obsCompact ? 'w-[1085px] h-[610px]' : 'w-full'
      }`}
      style={obsCompact ? undefined : { aspectRatio: '2048 / 1151' }}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 2048 1151"
        preserveAspectRatio="xMidYMid meet"
        className="w-full h-full block"
        aria-label={displayTitle}
      >
        <defs>
          {rest.map((_, idx) => (
            <clipPath key={`clip-${idx}`} id={`${clipPrefix}-${idx}`}>
              <circle cx="730" cy={271 + idx * 82} r="26" />
            </clipPath>
          ))}
        </defs>
        <path d="M0 0H2048V1151H0Z" fill="#181412" />
        {JR_PLANK_YS.map((y) => (
          <path key={`p-${y}`} d={`M0 ${y}H2048`} fill="none" stroke="#7C756D" strokeWidth="1" opacity="0.22" />
        ))}
        <path d="M0 8Q350.0 32 700 8" fill="none" stroke="#7C756D" strokeWidth="7" />
        <path d="M0 8Q350.0 32 700 8" fill="none" stroke="#181412" strokeWidth="7" strokeDasharray="3 9" />
        <path d="M1348 8Q1698.0 32 2048 8" fill="none" stroke="#7C756D" strokeWidth="7" />
        <path d="M1348 8Q1698.0 32 2048 8" fill="none" stroke="#181412" strokeWidth="7" strokeDasharray="3 9" />

        {/* Top-left hanging pennant + title */}
        <path d="M40 24H150V124L130.2 154L117.0 132L95.0 150L77.4 124L57.6 148L40 126Z" fill="#181412" stroke="#7C756D" strokeWidth="3" />
        <path d="M26 24H164" fill="none" stroke="#7C756D" strokeWidth="12" />
        <circle cx="26" cy="24" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        <circle cx="164" cy="24" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        {header.logo ? (
          <image x="55" y="42" width="80" height="80" preserveAspectRatio="xMidYMid meet" href={header.logo} />
        ) : (
          <JrSkullEmblem x={95} y={85} scale={0.56} />
        )}
        <text x="185" y="82" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize={brandTitle.length > 16 ? 34 : 46} letterSpacing="0" fill="#F5F2EC" textAnchor="start">
          {brandTitle}
        </text>
        <text x="185" y="124" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="28" letterSpacing="0" fill="#7C756D" textAnchor="start">
          {bankedText}
        </text>

        {/* Top-center eyebrow, title, skull emblem, crimson flag & subtitle banner */}
        <text x="1024" y="38" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="22" letterSpacing="8" fill="#7C756D" textAnchor="middle">
          {brandTitle}
        </text>
        <text x="1024" y="118" fontFamily="Cinzel, serif" fontWeight="900" fontSize={displayTitle.length > 16 ? 56 : 68} letterSpacing="0" fill="#F5F2EC" textAnchor="middle">
          {displayTitle}
        </text>
        <JrSkullEmblem x={560} y={92} scale={0.8} />
        <path d="M1470 45H1550V85L1535.6 115L1526.0 93L1510.0 111L1497.2 85L1482.8 109L1470 87Z" fill="#9E1B1B" stroke="#7C756D" strokeWidth="3" />
        <path d="M1456 45H1564" fill="none" stroke="#7C756D" strokeWidth="12" />
        <circle cx="1456" cy="45" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        <circle cx="1564" cy="45" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        <g transform="translate(1510 70) scale(0.3)">
          <path d="M0 -30C-24 -30 -34 -14 -32 4Q-31 16 -20 20L-17 38H17L20 20Q31 16 32 4C34 -14 24 -30 0 -30Z" fill="#F5F2EC" stroke="#181412" strokeWidth="3" />
          <circle cx="-13" cy="3" r="9" fill="#181412" />
          <circle cx="13" cy="3" r="9" fill="#181412" />
          <path d="M0 12L-5 22H5Z" fill="#181412" />
          <path d="M-9 28V38M0 28V38M9 28V38" fill="none" stroke="#181412" strokeWidth="3" />
        </g>
        <path d="M834 136H1214V178L1145.6 208L1100.0 186L1024.0 204L963.2 178L894.8 202L834 180Z" fill="#9E1B1B" stroke="#7C756D" strokeWidth="3" />
        <path d="M820 136H1228" fill="none" stroke="#7C756D" strokeWidth="12" />
        <circle cx="820" cy="136" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        <circle cx="1228" cy="136" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        <text x="1024" y="176" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize={displaySubtitle.length > 28 ? 22 : 28} letterSpacing="2" fill="#F5F2EC" textAnchor="middle">
          {displaySubtitle}
        </text>

        {/* Top-right group label */}
        {groupText && (
          <text x="2018" y="80" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="42" letterSpacing="0" fill="#F5F2EC" textAnchor="end">
            {groupText}
          </text>
        )}
        {gamesBanked > 0 && (
          <text x="2018" y="124" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="28" letterSpacing="0" fill="#7C756D" textAnchor="end">
            {`CUMULATIVE • ${gamesBanked}G`}
          </text>
        )}

        {/* Left #1 hanging panel with chains */}
        <path d="M28 176H528L518 425.0L528 632.5L522.0 840.0L528 1006H28L35.0 757.0L28 549.5L38 342.0Z" fill="#181412" stroke="#7C756D" strokeWidth="2" />
        <path d="M68.0 425.0h110.0" fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
        <path d="M303.0 740.4000000000001h110.0" fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
        <path d="M178.0 889.8h110.0" fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
        <circle cx="44" cy="187" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        <circle cx="512" cy="187" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        <circle cx="44" cy="995" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        <circle cx="512" cy="995" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        {JR_CHAIN_YS.map((cy, i) => (
          <React.Fragment key={`ch-${cy}`}>
            <ellipse cx="58" cy={cy} rx={i % 2 === 0 ? 3 : 6} ry="12" fill="none" stroke="#7C756D" strokeWidth="3" />
            <ellipse cx="498" cy={cy} rx={i % 2 === 0 ? 3 : 6} ry="12" fill="none" stroke="#7C756D" strokeWidth="3" />
          </React.Fragment>
        ))}

        {/* Hanging 1st banner */}
        <path d="M80 200H476V860L404.71999999999997 890L357.2 868L278.0 886L214.64000000000001 860L143.36 884L80 862Z" fill="#181412" stroke="#7C756D" strokeWidth="3" />
        <path d="M66 200H490" fill="none" stroke="#7C756D" strokeWidth="12" />
        <circle cx="66" cy="200" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        <circle cx="490" cy="200" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        <JrSkullEmblem x={278} y={520} scale={2.3} />
        <text x="278" y="285" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="96" letterSpacing="0" fill="#F5F2EC" textAnchor="middle">
          1ST
        </text>

        {/* 1st place Booyah banner (Final Standings only) */}
        {showBooyahsCol && firstBooyahs > 0 && (
          <g>
            <path d="M168 305H388L382.24 319.4L388 331.4L384.544 343.4L388 353H168L172.032 338.6L168 326.6L173.76 314.6Z" fill="#9E1B1B" stroke="#7C756D" strokeWidth="2" />
            <path d="M185.6 319.4h48.4" fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
            <path d="M289.0 337.64h48.4" fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
            <path d="M234.0 346.28h48.4" fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
            <circle cx="184" cy="316" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
            <circle cx="372" cy="316" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
            <circle cx="184" cy="342" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
            <circle cx="372" cy="342" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
            <text x="278" y="340" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="30" letterSpacing="0" fill="#F5F2EC" textAnchor="middle">
              {`BOOYAH ×${firstBooyahs}`}
            </text>
          </g>
        )}

        {firstLogo ? (
          <image x="213" y="540" width="130" height="130" preserveAspectRatio="xMidYMid meet" href={firstLogo} />
        ) : null}
        <text
          x="278"
          y="815"
          fontFamily="Barlow Condensed, sans-serif"
          fontWeight="700"
          fontSize={firstTag.length > 8 ? 52 : firstTag.length > 5 ? 70 : firstTag.length > 3 ? 86 : 100}
          letterSpacing="0"
          fill="#F5F2EC"
          textAnchor="middle"
        >
          {firstTag}
        </text>

        {/* 4 player name plaques */}
        {[0, 1, 2, 3].map((idx) => {
          const px = 40 + idx * 121;
          const pRaw = players[idx];
          const pName = String(typeof pRaw === 'string' ? pRaw : (pRaw?.name || '')).trim().toUpperCase();
          return (
            <g key={`pl-${idx}`}>
              <path
                d={`M${px} 940H${px + 112}L${px + 106.72} 953.2L${px + 112} 964.2L${px + 108.832} 975.2L${px + 112} 984H${px}L${px + 3.696} 970.8L${px} 959.8L${px + 5.28} 948.8Z`}
                fill="#181412"
                stroke="#9E1B1B"
                strokeWidth="2"
              />
              <path d={`M${px + 8.96} 953.2h24.64`} fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
              <path d={`M${px + 61.6} 969.92h24.64`} fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
              <path d={`M${px + 33.6} 977.84h24.64`} fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
              <circle cx={px + 16} cy="951" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
              <circle cx={px + 96} cy="951" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
              <circle cx={px + 16} cy="973" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
              <circle cx={px + 96} cy="973" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
              <text
                x={px + 56}
                y="970"
                fontFamily="Barlow Condensed, sans-serif"
                fontWeight="700"
                fontSize={pName.length > 10 ? 17 : pName.length > 8 ? 20 : 24}
                letterSpacing="0"
                fill="#F5F2EC"
                textAnchor="middle"
              >
                {pName || `P${idx + 1}`}
              </text>
            </g>
          );
        })}

        {/* Bottom 3 stat plaques */}
        {[
          { x: 28, label: 'ELIMS PTS', val: first?.elimsPts ?? first?.elims ?? 0, fill: '#181412' },
          { x: 198, label: 'PLACEMENT', val: first?.placementPts ?? first?.placementPoints ?? 0, fill: '#181412' },
          { x: 368, label: 'TOTAL PTS', val: first?.totalPts ?? first?.points ?? 0, fill: '#9E1B1B' }
        ].map((st) => (
          <g key={st.label}>
            <path
              d={`M${st.x} 1022H${st.x + 160}L${st.x + 150} 1055.0L${st.x + 160} 1082.5L${st.x + 154} 1110.0L${st.x + 160} 1132H${st.x}L${st.x + 7} 1099.0L${st.x} 1071.5L${st.x + 10} 1044.0Z`}
              fill={st.fill}
              stroke="#7C756D"
              strokeWidth="2"
            />
            <path d={`M${st.x + 12.8} 1055.0h35.2`} fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
            <path d={`M${st.x + 88} 1096.8h35.2`} fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
            <path d={`M${st.x + 48} 1116.6h35.2`} fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
            <circle cx={st.x + 16} cy="1033" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
            <circle cx={st.x + 144} cy="1033" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
            <circle cx={st.x + 16} cy="1121" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
            <circle cx={st.x + 144} cy="1121" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
            <text x={st.x + 80} y="1054" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="24" letterSpacing="0" fill="#F5F2EC" textAnchor="middle">
              {st.label}
            </text>
            <text x={st.x + 80} y="1116" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="56" letterSpacing="0" fill="#F5F2EC" textAnchor="middle">
              {st.val}
            </text>
          </g>
        ))}

        {/* Right table header */}
        <path d="M552 176H2018L2012.24 190.4L2018 202.4L2014.544 214.4L2018 224H552L556.032 209.6L552 197.6L557.76 185.6Z" fill="#181412" stroke="#9E1B1B" strokeWidth="2" />
        <path d="M669.28 190.4h322.52" fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
        <path d="M1358.3000000000002 208.64h322.52" fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
        <path d="M991.8 217.28h322.52" fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
        <circle cx="568" cy="187" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        <circle cx="2002" cy="187" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        <circle cx="568" cy="213" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        <circle cx="2002" cy="213" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        <text x="580" y="210" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="24" letterSpacing="0" fill="#F5F2EC" textAnchor="start">× TEAM</text>
        {showBooyahsCol && (
          <text x="1500" y="210" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="24" letterSpacing="0" fill="#F5F2EC" textAnchor="middle">TOTAL BOOYAHS</text>
        )}
        <text x="1660" y="210" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="24" letterSpacing="0" fill="#F5F2EC" textAnchor="middle">ELIMS</text>
        <text x="1790" y="210" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="24" letterSpacing="0" fill="#F5F2EC" textAnchor="middle">PLACE</text>
        <text x="1930" y="210" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="24" letterSpacing="0" fill="#9E1B1B" textAnchor="middle">TOTAL</text>

        {/* Ranked rows 2nd..12th */}
        {rest.map((team, idx) => {
          const y = 234 + idx * 82;
          const rankNum = team.rank || idx + 2;
          const logoUrl = resolveStandingsLogo(team.logo || team.logoFile);
          const displayName = String(team.clanTag || team.name || '').trim().toUpperCase();
          const booyahCount = Number(team.booyahs || 0);
          const elims = team.elimsPts ?? team.elims ?? 0;
          const place = team.placementPts ?? team.placementPoints ?? 0;
          const total = team.totalPts ?? team.points ?? 0;
          return (
            <g key={team.colorName || idx}>
              <path
                d={`M552 ${y}H2018L2009.12 ${y + 22.2}L2018 ${y + 40.7}L2012.672 ${y + 59.2}L2018 ${y + 74}H552L558.216 ${y + 51.8}L552 ${y + 33.3}L560.88 ${y + 14.8}Z`}
                fill="#181412"
                stroke="#7C756D"
                strokeWidth="2"
              />
              <path d={`M669.28 ${y + 22.2}h322.52`} fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
              <path d={`M1358.3000000000002 ${y + 50.32}h322.52`} fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
              <path d={`M991.8 ${y + 63.64}h322.52`} fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
              <circle cx="568" cy={y + 11} r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
              <circle cx="2002" cy={y + 11} r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
              <circle cx="568" cy={y + 63} r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
              <circle cx="2002" cy={y + 63} r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
              <text x="610" y={y + 50} fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="38" letterSpacing="0" fill="#F5F2EC" textAnchor="middle">
                {getOrdinal(rankNum)}
              </text>
              <path d={`M668 ${y + 16}V${y + 58}M1595 ${y + 16}V${y + 58}M1725 ${y + 16}V${y + 58}M1860 ${y + 16}V${y + 58}`} fill="none" stroke="#7C756D" strokeWidth="2" />
              <circle cx="730" cy={y + 37} r="28" fill="#181412" stroke="#7C756D" strokeWidth="2" />
              {logoUrl ? (
                <image x="709" y={y + 16} width="42" height="42" preserveAspectRatio="xMidYMid meet" href={logoUrl} clipPath={`url(#${clipPrefix}-${idx})`} />
              ) : (
                <text x="730" y={y + 44} fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="20" fill="#F5F2EC" textAnchor="middle">
                  {displayName.slice(0, 3)}
                </text>
              )}
              <text
                x="785"
                y={y + 51}
                fontFamily="Barlow Condensed, sans-serif"
                fontWeight="700"
                fontSize={displayName.length > 18 ? 32 : 42}
                letterSpacing="0"
                fill="#F5F2EC"
                textAnchor="start"
              >
                {displayName}
              </text>
              {showBooyahsCol && booyahCount > 0 && (
                <g>
                  <path
                    d={`M1455 ${y + 15}H1545L1539.72 ${y + 28.2}L1545 ${y + 39.2}L1541.832 ${y + 50.2}L1545 ${y + 59}H1455L1458.696 ${y + 45.8}L1455 ${y + 34.8}L1460.28 ${y + 23.8}Z`}
                    fill="#181412"
                    stroke="#9E1B1B"
                    strokeWidth="2"
                  />
                  <text x="1500" y={y + 48} fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="30" letterSpacing="0" fill="#F5F2EC" textAnchor="middle">
                    {`×${booyahCount}`}
                  </text>
                </g>
              )}
              <text x="1660" y={y + 51} fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="40" letterSpacing="0" fill="#F5F2EC" textAnchor="middle">
                {elims}
              </text>
              <text x="1790" y={y + 51} fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="40" letterSpacing="0" fill="#F5F2EC" textAnchor="middle">
                {place}
              </text>
              <path
                d={`M1880 ${y + 10}H1980L1973.52 ${y + 26.2}L1980 ${y + 39.7}L1976.112 ${y + 53.2}L1980 ${y + 64}H1880L1884.536 ${y + 47.8}L1880 ${y + 34.3}L1886.48 ${y + 20.8}Z`}
                fill="#9E1B1B"
                stroke="#7C756D"
                strokeWidth="2"
              />
              <text x="1930" y={y + 50} fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="40" letterSpacing="0" fill="#F5F2EC" textAnchor="middle">
                {total}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
