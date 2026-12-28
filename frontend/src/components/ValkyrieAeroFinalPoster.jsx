import React, { useId } from 'react';
import { resolveStandingsLogo } from '../utils/authApi';
import { getTournamentInitials } from '../utils/tournamentMeta';

const VA = {
  bg: '#080a0f',
  panel: '#181d29',
  slate: '#475569',
  accent: '#ff2a4b',
  silver: '#e2e8f0',
  text: '#f8fafc'
};

const FONT = "'Barlow Condensed', sans-serif";
const HERO_CLIP_PATH = 'M84 290H330A140 46 0 0 0 610 290H856V750H84Z';

function getHeroTagSize(label) {
  if (label.length <= 5) return 92;
  if (label.length <= 8) return 74;
  if (label.length <= 12) return 58;
  return 44;
}

function getRowNameSize(label, isFinal) {
  const max = isFinal ? 7 : 11;
  if (label.length <= max) return 36;
  if (label.length <= max + 4) return 28;
  return 22;
}

/**
 * Valkyrie Aero Game Standings & Final Standings poster matching the
 * 1920x1080 industrial-tech SVG layouts recolored to the Valkyrie Aero palette.
 */
export default function ValkyrieAeroFinalPoster({
  header = {},
  rows = [],
  gamesBanked = 0,
  viewLabel = '',
  obsCompact = false,
  showBooyahsCol = false
}) {
  const uid = useId().replace(/:/g, '');
  const dotId = `va-dots-${uid}`;
  const artClipId = `va-art-${uid}`;
  const hexClipId = `va-hex-${uid}`;
  const heroGlowId = `va-glow-${uid}`;
  const nameClipId = `va-name-${uid}`;

  const ordered = Array.isArray(rows) ? rows.slice(0, 12) : [];
  const first = ordered[0] || null;
  const rest = ordered.slice(1, 12);

  const titleText = String(header.title || (showBooyahsCol ? 'FINAL STANDINGS' : 'GAME STANDINGS')).toUpperCase();
  const pillParts = [
    header.groupLabel,
    header.matchLabel || (showBooyahsCol && gamesBanked > 0 ? `ALL GAMES (${gamesBanked})` : viewLabel)
  ].filter(Boolean);
  const pillText = (pillParts.length ? pillParts.join('  •  ') : (showBooyahsCol ? `ALL GAMES (${gamesBanked})` : 'MATCH STANDINGS')).toUpperCase();
  const pillEnd = Math.min(776, Math.max(640, Math.round(pillText.length * 17.5 + 110)));

  const brandText = String(header.brandTitle || 'TOURNAMENT NAME').toUpperCase();
  const brandSize = brandText.length <= 20 ? 52 : brandText.length <= 28 ? 42 : 34;
  const stageText = String(header.subtitle || (gamesBanked > 0 ? `${gamesBanked} GAME${gamesBanked === 1 ? '' : 'S'}` : 'STANDINGS')).toUpperCase();
  const logoUrl = header.logo || '';
  const logoInitials = getTournamentInitials(brandText || 'FF');

  const firstLogo = resolveStandingsLogo(first?.logo || first?.logoFile);
  const firstLabel = String(first?.name || first?.clanTag || 'TBD').toUpperCase();
  const firstElims = first?.elimsPts ?? first?.elims ?? 0;
  const firstPos = first?.placementPts ?? first?.placementPoints ?? 0;
  const firstBooyahs = Number(first?.booyahs || 0);
  const firstTotal = first?.totalPts ?? first?.points ?? 0;

  const heroStats = showBooyahsCol
    ? [
        { x: 163, value: firstElims, label: 'FIN. PTS.', fill: VA.text },
        { x: 368, value: firstPos, label: 'POS. PTS.', fill: VA.text },
        { x: 573, value: firstBooyahs, label: 'BOOYAHS', fill: VA.text },
        { x: 778, value: firstTotal, label: 'TOTAL', fill: VA.silver }
      ]
    : [
        { x: 197, value: firstElims, label: 'FIN. PTS.', fill: VA.text },
        { x: 470, value: firstPos, label: 'POS. PTS.', fill: VA.text },
        { x: 743, value: firstTotal, label: 'TOTAL', fill: VA.silver }
      ];
  const heroDividers = showBooyahsCol ? [265, 470, 675] : [333, 607];

  const col = showBooyahsCol
    ? { size: 24, track: 0, fin: 1430, pos: 1540, booyah: 1660, total: 1790, dividers: [1375, 1485, 1595], nameMaxW: 178 }
    : { size: 28, track: 2, fin: 1530, pos: 1660, booyah: null, total: 1790, dividers: [1465, 1595], nameMaxW: 266 };

  return (
    <div
      data-design="valkyrie-aero"
      className={`valkyrie-final-stage relative overflow-hidden bg-[#080a0f] select-none box-border ${
        obsCompact ? 'w-[1085px] h-[610px]' : 'w-full aspect-video rounded-lg border border-[#475569]/40'
      }`}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 1920 1080"
        preserveAspectRatio="xMidYMid meet"
        className="w-full h-full block"
        role="img"
        aria-label={titleText}
      >
        <defs>
          <pattern id={dotId} width="36" height="36" patternUnits="userSpaceOnUse">
            <circle cx="20" cy="20" r="1.6" fill={VA.slate} opacity="0.3" />
          </pattern>
          <clipPath id={artClipId}>
            <path d={HERO_CLIP_PATH} />
          </clipPath>
          <clipPath id={hexClipId}>
            <circle cx="1800" cy="106" r="46" />
          </clipPath>
          <clipPath id={nameClipId}>
            <rect x="1188" y="300" width={col.nameMaxW} height="740" />
          </clipPath>
          <radialGradient id={heroGlowId} cx="50%" cy="54%" r="58%">
            <stop offset="0%" stopColor={VA.accent} stopOpacity="0.28" />
            <stop offset="55%" stopColor={VA.panel} stopOpacity="0.96" />
            <stop offset="100%" stopColor={VA.bg} stopOpacity="1" />
          </radialGradient>
        </defs>

        <rect width="1920" height="1080" fill={VA.bg} />
        <rect width="1920" height="220" fill={`url(#${dotId})`} />

        {/* Left concentric radar rings */}
        <circle cx="470" cy="520" r="430" fill="none" stroke={VA.panel} strokeWidth="70" />
        <circle cx="470" cy="520" r="370" fill="none" stroke={VA.accent} strokeWidth="3" strokeDasharray="70 24" />
        <circle cx="470" cy="520" r="488" fill="none" stroke={VA.silver} strokeWidth="2" strokeDasharray="6 14" />

        {/* Header left */}
        <text
          x="56"
          y="142"
          fontFamily={FONT}
          fontWeight="700"
          fontSize="132"
          letterSpacing="1"
          fill={VA.text}
          textAnchor="start"
        >
          {titleText}
        </text>
        <path d={`M60 164H${pillEnd}L${pillEnd + 22} 186L${pillEnd} 208H60Z`} fill={VA.silver} />
        <text
          x="82"
          y="198"
          fontFamily={FONT}
          fontWeight="700"
          fontSize="34"
          letterSpacing="3"
          fill={VA.bg}
          textAnchor="start"
        >
          {pillText}
        </text>
        <path d={`M${pillEnd + 28} 186H${Math.min(894, pillEnd + 120)}`} fill="none" stroke={VA.accent} strokeWidth="6" />

        {/* Header right */}
        <text
          x="1696"
          y="90"
          fontFamily={FONT}
          fontWeight="700"
          fontSize={brandSize}
          letterSpacing="2"
          fill={VA.text}
          textAnchor="end"
        >
          {brandText}
        </text>
        <text
          x="1696"
          y="132"
          fontFamily={FONT}
          fontWeight="700"
          fontSize="28"
          letterSpacing="4"
          fill={VA.accent}
          textAnchor="end"
        >
          {stageText}
        </text>
        <path d="M1330 150H1660L1676 164H1696" fill="none" stroke={VA.silver} strokeWidth="3" />
        <path d="M1746 38H1836L1884 86V126L1836 174H1746L1722 150V62Z" fill={VA.panel} stroke={VA.accent} strokeWidth="4" />
        <circle cx="1800" cy="106" r="52" fill="none" stroke={VA.silver} strokeWidth="2" strokeDasharray="8 8" />
        {logoUrl ? (
          <image
            x="1754"
            y="60"
            width="92"
            height="92"
            href={logoUrl}
            preserveAspectRatio="xMidYMid meet"
            clipPath={`url(#${hexClipId})`}
          />
        ) : (
          <text
            x="1800"
            y="120"
            fontFamily={FONT}
            fontWeight="700"
            fontSize="40"
            letterSpacing="2"
            fill={VA.text}
            textAnchor="middle"
          >
            {logoInitials}
          </text>
        )}

        {/* Left #1 hero frame (uses Valkyrie styled emblem stage since no character PNG asset is bundled) */}
        <path d={HERO_CLIP_PATH} fill={VA.panel} />
        <g clipPath={`url(#${artClipId})`}>
          <rect x="84" y="290" width="772" height="460" fill={`url(#${heroGlowId})`} />
          <path d="M84 520L320 290M220 750L680 290M520 750L856 414" stroke={VA.slate} strokeOpacity="0.22" strokeWidth="2" />
          <circle cx="470" cy="532" r="185" fill="none" stroke={VA.accent} strokeOpacity="0.28" strokeWidth="2" strokeDasharray="48 16" />
          <circle cx="470" cy="532" r="142" fill="none" stroke={VA.silver} strokeOpacity="0.22" strokeWidth="2" />
          <text
            x="470"
            y="645"
            fontFamily={FONT}
            fontWeight="700"
            fontSize="310"
            fill={VA.text}
            opacity="0.06"
            textAnchor="middle"
          >
            #1
          </text>
          {firstLogo ? (
            <image
              x="280"
              y="392"
              width="380"
              height="280"
              href={firstLogo}
              preserveAspectRatio="xMidYMid meet"
              style={{ mixBlendMode: 'lighten' }}
            />
          ) : (
            <text
              x="470"
              y="578"
              fontFamily={FONT}
              fontWeight="700"
              fontSize="132"
              letterSpacing="6"
              fill={VA.silver}
              opacity="0.88"
              textAnchor="middle"
            >
              {(first?.clanTag || '1ST').slice(0, 4).toUpperCase()}
            </text>
          )}
        </g>
        <path d={HERO_CLIP_PATH} fill="none" stroke={VA.silver} strokeWidth="4" />

        {/* Left #1 banner */}
        <path d="M60 768H856L880 792V884H60Z" fill={VA.accent} />
        <path d="M78 782H214L226 794V870H78Z" fill={VA.bg} />
        {firstLogo ? (
          <image
            x="96"
            y="788"
            width="112"
            height="76"
            href={firstLogo}
            preserveAspectRatio="xMidYMid meet"
            style={{ mixBlendMode: 'lighten' }}
          />
        ) : (
          <text
            x="148"
            y="841"
            fontFamily={FONT}
            fontWeight="700"
            fontSize="38"
            fill={VA.silver}
            textAnchor="middle"
          >
            {(first?.clanTag || '#1').slice(0, 4).toUpperCase()}
          </text>
        )}
        <text
          x="480"
          y={getHeroTagSize(firstLabel) >= 92 ? 858 : 850}
          fontFamily={FONT}
          fontWeight="700"
          fontSize={getHeroTagSize(firstLabel)}
          letterSpacing="3"
          fill={VA.bg}
          textAnchor="middle"
        >
          {firstLabel}
        </text>
        <circle cx="786" cy="826" r="44" fill="none" stroke={VA.bg} strokeWidth="6" />
        <path d="M762 838V812L774 824L786 806L798 824L810 812V838Z" fill={VA.bg} />

        {/* Left #1 stats strip */}
        <path d="M60 896H880V1000L850 1030H90L60 1000Z" fill={VA.panel} stroke={VA.accent} strokeWidth="3" />
        {heroStats.map((stat) => (
          <g key={stat.label}>
            <text x={stat.x} y="964" fontFamily={FONT} fontWeight="700" fontSize="70" fill={stat.fill} textAnchor="middle">
              {stat.value}
            </text>
            <text x={stat.x} y="1006" fontFamily={FONT} fontWeight="700" fontSize="28" letterSpacing="2" fill={VA.accent} textAnchor="middle">
              {stat.label}
            </text>
          </g>
        ))}
        {heroDividers.map((x) => (
          <path key={x} d={`M${x} 918V1008`} fill="none" stroke={VA.slate} strokeWidth="2" />
        ))}

        {/* Right table container */}
        <path
          d="M940 248H1330L1350 232H1490L1510 248H1864L1884 268V1024L1860 1048H964L940 1024Z"
          fill={VA.panel}
          stroke={VA.accent}
          strokeWidth="3"
        />
        <text x="990" y="292" fontFamily={FONT} fontWeight="700" fontSize={col.size} letterSpacing={col.track} fill={VA.silver} textAnchor="middle">
          RANK
        </text>
        <text x="1190" y="292" fontFamily={FONT} fontWeight="700" fontSize={col.size} letterSpacing={col.track} fill={VA.silver} textAnchor="start">
          TEAMS
        </text>
        <text x={col.fin} y="292" fontFamily={FONT} fontWeight="700" fontSize={col.size} letterSpacing={col.track} fill={VA.silver} textAnchor="middle">
          FIN. PTS.
        </text>
        <text x={col.pos} y="292" fontFamily={FONT} fontWeight="700" fontSize={col.size} letterSpacing={col.track} fill={VA.silver} textAnchor="middle">
          POS. PTS.
        </text>
        {showBooyahsCol && (
          <text x={col.booyah} y="292" fontFamily={FONT} fontWeight="700" fontSize={col.size} letterSpacing={col.track} fill={VA.silver} textAnchor="middle">
            BOOYAH
          </text>
        )}
        <text x={col.total} y="292" fontFamily={FONT} fontWeight="700" fontSize={col.size} letterSpacing={col.track} fill={VA.silver} textAnchor="middle">
          TOTAL
        </text>

        {ordered.length === 0 ? (
          <text x="1412" y="656" fontFamily={FONT} fontWeight="700" fontSize="38" letterSpacing="3" fill={VA.slate} textAnchor="middle">
            NO STANDINGS RECORDED YET
          </text>
        ) : (
          rest.map((team, idx) => {
            const rank = idx + 2;
            const y = 310 + idx * 66;
            const isTop = rank <= 3;
            const rowLogo = resolveStandingsLogo(team?.logo || team?.logoFile);
            const rowName = String(team?.name || team?.clanTag || `TEAM ${rank}`).toUpperCase();
            const elims = team?.elimsPts ?? team?.elims ?? 0;
            const pos = team?.placementPts ?? team?.placementPoints ?? 0;
            const booyahs = Number(team?.booyahs || 0);
            const total = team?.totalPts ?? team?.points ?? 0;

            return (
              <g key={team?.colorName || team?.id || `va-rank-${rank}`}>
                <path d={`M960 ${y}H1848L1864 ${y + 16}V${y + 58}H976L960 ${y + 42}Z`} fill={VA.bg} />
                <path
                  d={`M960 ${y}H1022L1036 ${y + 29}L1022 ${y + 58}H976L960 ${y + 42}Z`}
                  fill={isTop ? VA.accent : VA.slate}
                />
                <text
                  x="993"
                  y={y + 41}
                  fontFamily={FONT}
                  fontWeight="700"
                  fontSize="34"
                  fill={isTop ? VA.bg : VA.text}
                  textAnchor="middle"
                >
                  {rank}
                </text>
                <rect x="1052" y={y + 5} width="108" height="48" fill={VA.panel} stroke={VA.slate} strokeWidth="1" />
                {rowLogo ? (
                  <image
                    x="1056"
                    y={y + 7}
                    width="100"
                    height="44"
                    href={rowLogo}
                    preserveAspectRatio="xMidYMid meet"
                    style={{ mixBlendMode: 'lighten' }}
                  />
                ) : (
                  <text x="1106" y={y + 39} fontFamily={FONT} fontWeight="700" fontSize="24" fill={VA.silver} textAnchor="middle">
                    {(team?.clanTag || '?').slice(0, 3).toUpperCase()}
                  </text>
                )}
                <g clipPath={`url(#${nameClipId})`}>
                  <text
                    x="1190"
                    y={y + 41}
                    fontFamily={FONT}
                    fontWeight="700"
                    fontSize={getRowNameSize(rowName, showBooyahsCol)}
                    letterSpacing="1"
                    fill={VA.text}
                    textAnchor="start"
                  >
                    {rowName}
                  </text>
                </g>
                {col.dividers.map((x) => (
                  <path key={x} d={`M${x} ${y}V${y + 58}`} fill="none" stroke={VA.slate} strokeWidth="1.5" />
                ))}
                <path d={`M1725 ${y}H1848L1864 ${y + 16}V${y + 58}H1725Z`} fill={VA.silver} />
                <text x={col.fin} y={y + 41} fontFamily={FONT} fontWeight="700" fontSize="34" fill={VA.text} textAnchor="middle">
                  {elims}
                </text>
                <text x={col.pos} y={y + 41} fontFamily={FONT} fontWeight="700" fontSize="34" fill={VA.accent} textAnchor="middle">
                  {pos}
                </text>
                {showBooyahsCol && (
                  <text
                    x={col.booyah}
                    y={y + 41}
                    fontFamily={FONT}
                    fontWeight="700"
                    fontSize="34"
                    fill={booyahs > 0 ? VA.silver : VA.slate}
                    textAnchor="middle"
                  >
                    {booyahs}
                  </text>
                )}
                <text x={col.total} y={y + 41} fontFamily={FONT} fontWeight="700" fontSize="36" fill={VA.bg} textAnchor="middle">
                  {total}
                </text>
              </g>
            );
          })
        )}
      </svg>
    </div>
  );
}
