import React, { useEffect, useState } from 'react';
import {
  resolveTournamentBrand,
  resolveTournamentLogoUrl,
  resolveTournamentSubtitle
} from '../utils/tournamentMeta';

const COL_X = [132, 337, 542, 747];
const ROW_Y = [185, 357, 529];

/**
 * Frost Ice Crystal 1920x1080 "TEAMS PLAYING" broadcast screen built directly from
 * teams_playing.svg (1182x668) in #EBF8FF/#BEE2F8, #023E8A, #0096C7, #48CAE4, #0A2540, #FFFFFF.
 */
export default function FrostIceTeamsPlaying({
  orderedTeams = [],
  tournament = null,
  obsMode = false,
  titleFirst = 'TEAMS',
  titleSecond = 'PLAYING'
}) {
  const [stageScale, setStageScale] = useState(1);

  useEffect(() => {
    const update = () => {
      setStageScale(Math.min(window.innerWidth / 1920, window.innerHeight / 1080));
    };
    if (!obsMode) return undefined;
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [obsMode]);

  const details = tournament?.tournamentDetails || null;
  const brandTitle = (
    resolveTournamentBrand(tournament?.schedule?.header || tournament?.leaderboard?.header || {}, details) || 'TOURNAMENT'
  ).toUpperCase();
  const tourneyLogo = resolveTournamentLogoUrl({}, details);
  const rawSub = resolveTournamentSubtitle(tournament?.schedule?.header || {}, details).toUpperCase();
  const subParts = rawSub.split('•').map((s) => s.trim()).filter((s, i, arr) => s && arr.indexOf(s) === i);
  const dayLabel = subParts.find((s) => /DAY|WEEK|MATCH|FINALS/i.test(s)) || subParts[0] || 'DAY 1';
  const shortBrand = brandTitle.split(/\s+/).length > 1
    ? (brandTitle.length <= 6 ? brandTitle : brandTitle.split(/\s+/).map((w) => w[0]).join('').slice(0, 5))
    : brandTitle.slice(0, 7);
  const footerLabel = (details?.groupLabel || subParts[1] || 'FROST ICE CRYSTAL').toUpperCase();

  const cards = Array.from({ length: 12 }, (_, idx) => {
    const t = orderedTeams[idx];
    const hasReal = t && t.name && !/^TEAM \d+$/i.test(t.name);
    return {
      key: t?.key || `fr-slot-${idx + 1}`,
      slotNum: String(idx + 1).padStart(2, '0'),
      tag: hasReal ? String(t.clanTag || t.name).toUpperCase().slice(0, 6) : `TEAM ${idx + 1}`,
      logo: t?.logo || '',
      cx: COL_X[idx % 4],
      cy: ROW_Y[Math.floor(idx / 4)]
    };
  });

  const squadCount = orderedTeams.filter(Boolean).length || 12;
  const brandFontSize = shortBrand.length > 5 ? 52 : (shortBrand.length > 4 ? 64 : 80);

  const stage = (
    <div
      data-design="theme-4-frost"
      className="relative w-[1920px] h-[1080px] overflow-hidden select-none box-border"
      style={{
        background: 'transparent',
        fontFamily: "'Saira Condensed', 'Barlow Condensed', sans-serif",
        textTransform: 'uppercase'
      }}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 1182 668"
        className="w-full h-full block"
        preserveAspectRatio="xMidYMid meet"
        aria-label={`${titleFirst} ${titleSecond}`}
      >
        <defs>
          <linearGradient id="frTpBg" x1="6" y1="6" x2="1176" y2="662" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#EBF8FF" />
            <stop offset="100%" stopColor="#BEE2F8" />
          </linearGradient>
          <linearGradient id="frTpSide" x1="890" y1="30" x2="1152" y2="638" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#023E8A" />
            <stop offset="100%" stopColor="#0096C7" />
          </linearGradient>
          <clipPath id="frTpTourneyClip">
            <circle cx="1021" cy="160" r="82" />
          </clipPath>
          {cards.map((c) => (
            <clipPath key={`cp-${c.key}`} id={`fr-tp-clip-${c.slotNum}`}>
              <circle cx={c.cx} cy={c.cy} r="58" />
            </clipPath>
          ))}
        </defs>

        {/* Outer Chassis */}
        <path d="M136 6H1168Q1176 6 1176 14V532Q1176 662 1046 662H14Q6 662 6 654V136Q6 6 136 6Z" fill="url(#frTpBg)" stroke="#0096C7" strokeWidth="6" />

        {/* Header */}
        <text x="60" y="86" fontFamily="Saira Condensed, Barlow Condensed, sans-serif" fontWeight="800" fontSize="54" fill="#0A2540" textAnchor="start">
          {`${titleFirst} ${titleSecond}`}
        </text>
        <path d="M495 62C585.0 44 640.0 80 730.0 62S820.0 53.0 860 62" fill="none" stroke="#0096C7" strokeWidth="3" opacity="1.0" />
        <path d="M495 71C585.0 53 640.0 89 730.0 71S820.0 62.0 860 71" fill="none" stroke="#0096C7" strokeWidth="3" opacity="0.7" />
        <path d="M495 80C585.0 62 640.0 98 730.0 80S820.0 71.0 860 80" fill="none" stroke="#0096C7" strokeWidth="3" opacity="0.4" />

        {/* 4x3 Team Circles */}
        {cards.map((c) => {
          const pillLeft = c.cx - 70;
          const pillTop = c.cy + 55;
          return (
            <g key={c.key}>
              <circle cx={c.cx} cy={c.cy} r="64" fill="#0A2540" stroke="#0096C7" strokeWidth="4" />
              <circle cx={c.cx} cy={c.cy} r="73" fill="none" stroke="#48CAE4" strokeWidth="3" strokeDasharray="60 170" strokeLinecap="round" />
              {c.logo ? (
                <image
                  x={c.cx - 48}
                  y={c.cy - 38}
                  width="96"
                  height="76"
                  preserveAspectRatio="xMidYMid meet"
                  clipPath={`url(#fr-tp-clip-${c.slotNum})`}
                  href={c.logo}
                  style={{ mixBlendMode: 'lighten' }}
                />
              ) : (
                <text x={c.cx} y={c.cy + 10} fontFamily="Saira Condensed, Barlow Condensed, sans-serif" fontWeight="800" fontSize="30" fill="#48CAE4" textAnchor="middle">
                  {c.tag.slice(0, 4)}
                </text>
              )}
              <path
                d={`M${pillLeft + 15} ${pillTop}H${pillLeft + 137}Q${pillLeft + 140} ${pillTop} ${pillLeft + 140} ${pillTop + 3}V${pillTop + 17}Q${pillLeft + 140} ${pillTop + 32} ${pillLeft + 125} ${pillTop + 32}H${pillLeft + 3}Q${pillLeft} ${pillTop + 32} ${pillLeft} ${pillTop + 29}V${pillTop + 15}Q${pillLeft} ${pillTop} ${pillLeft + 15} ${pillTop}Z`}
                fill="url(#frTpSide)"
              />
              <text x={c.cx} y={c.cy + 80} fontFamily="Saira Condensed, Barlow Condensed, sans-serif" fontWeight="800" fontSize="26" fill="#FFFFFF" textAnchor="middle">
                {c.tag}
              </text>
              <text x={c.cx - 84} y={c.cy - 45} fontFamily="Saira Condensed, Barlow Condensed, sans-serif" fontWeight="800" fontSize="16" fill="#023E8A" textAnchor="start">
                {`#${c.slotNum}`}
              </text>
            </g>
          );
        })}

        {/* Right Sidebar */}
        <path d="M1000 30H1144Q1152 30 1152 38V528Q1152 638 1042 638H898Q890 638 890 630V140Q890 30 1000 30Z" fill="url(#frTpSide)" />
        <circle cx="1021" cy="160" r="90" fill="#0A2540" stroke="#FFFFFF" strokeWidth="5" />
        {tourneyLogo ? (
          <image
            x="960"
            y="100"
            width="122"
            height="120"
            preserveAspectRatio="xMidYMid meet"
            clipPath="url(#frTpTourneyClip)"
            href={tourneyLogo}
            style={{ mixBlendMode: 'lighten' }}
          />
        ) : (
          <path d="M990 132L1021 192L1052 132L1021 154Z" fill="#48CAE4" />
        )}
        <path d="M961 290H1099.4Q1104 290 1104 294.6V315Q1104 338 1081 338H942.6Q938 338 938 333.4V313Q938 290 961 290Z" fill="#FFFFFF" />
        <text x="1021" y="324" fontFamily="Saira Condensed, Barlow Condensed, sans-serif" fontWeight="800" fontSize="30" fill="#0A2540" textAnchor="middle">
          {`${squadCount} SQUADS`}
        </text>
        <text x="1021" y="420" fontFamily="Saira Condensed, Barlow Condensed, sans-serif" fontWeight="800" fontSize={brandFontSize} fill="#FFFFFF" textAnchor="middle">
          {shortBrand}
        </text>
        <text x="1021" y="475" fontFamily="Saira Condensed, Barlow Condensed, sans-serif" fontWeight="800" fontSize="34" fill="#BEE2F8" textAnchor="middle">
          {dayLabel}
        </text>
        <path d="M920 510C970.0 496 1000.0 524 1050.0 510S1100.0 503.0 1120 510" fill="none" stroke="#FFFFFF" strokeWidth="3" opacity="1.0" />
        <path d="M920 519C970.0 505 1000.0 533 1050.0 519S1100.0 512.0 1120 519" fill="none" stroke="#48CAE4" strokeWidth="3" opacity="0.85" />
        <text x="1021" y="580" fontFamily="Saira Condensed, Barlow Condensed, sans-serif" fontWeight="800" fontSize="22" letterSpacing="2" fill="#FFFFFF" textAnchor="middle">
          {footerLabel.slice(0, 18)}
        </text>
      </svg>
    </div>
  );

  if (!obsMode) return stage;
  return (
    <div className="fixed inset-0 flex items-center justify-center bg-transparent overflow-hidden">
      <div style={{ width: '1920px', height: '1080px', transform: `scale(${stageScale})`, transformOrigin: 'center center' }}>
        {stage}
      </div>
    </div>
  );
}
