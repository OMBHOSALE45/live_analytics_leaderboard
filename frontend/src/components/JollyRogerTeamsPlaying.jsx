import React, { useEffect, useState } from 'react';
import {
  resolveTournamentBrand,
  resolveTournamentLogoUrl,
  resolveTournamentSubtitle
} from '../utils/tournamentMeta';
import { JrSkullEmblem } from './JollyRogerFinalPoster';
import { JrEmberField } from './JollyRogerArt';

const PLANK_ROWS = Array.from({ length: 8 }, (_, i) => i);

/**
 * Exact Black Flag pirate SVG "TEAMS PLAYING" overlay (1182x668) for Jolly Roger.
 */
export default function JollyRogerTeamsPlaying({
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
    resolveTournamentBrand(tournament?.schedule?.header || tournament?.leaderboard?.header || {}, details)
    || 'TOURNAMENT'
  ).toUpperCase();
  const tourneyLogo = resolveTournamentLogoUrl({}, details);
  const rawSub = resolveTournamentSubtitle(tournament?.schedule?.header || {}, details).toUpperCase();
  const subParts = rawSub.split('•').map((s) => s.trim()).filter((s, i, arr) => s && arr.indexOf(s) === i);
  const dayLabel = subParts.find((s) => /DAY|WEEK|MATCH|FINALS/i.test(s)) || subParts[0] || 'DAY 1';
  const shortBrand = brandTitle.split(/\s+/).length > 1
    ? (brandTitle.length <= 6 ? brandTitle : brandTitle.split(/\s+/).map((w) => w[0]).join('').slice(0, 5))
    : brandTitle.slice(0, 7);

  const cards = Array.from({ length: 12 }, (_, idx) => {
    const t = orderedTeams[idx];
    const hasReal = t && t.name && !/^TEAM \d+$/i.test(t.name);
    const col = idx % 4;
    const row = Math.floor(idx / 4);
    return {
      key: t?.key || `jr-slot-${idx + 1}`,
      slotNum: String(idx + 1).padStart(2, '0'),
      tag: hasReal ? String(t.clanTag || t.name).toUpperCase().slice(0, 6) : `TEAM ${idx + 1}`,
      logo: t?.logo || '',
      ropeX: 40 + col * 204,
      ropeY: 236 + row * 138,
      x0: 52 + col * 204,
      y0: 240 + row * 138
    };
  });

  const squadCount = orderedTeams.filter(Boolean).length || 12;
  const titleText = `${titleFirst} ${titleSecond}`.toUpperCase();

  const stage = (
    <div
      data-design="jolly-roger"
      className="jolly-teams-stage relative w-[1920px] h-[1080px] overflow-hidden select-none box-border"
      style={{
        background: '#181412',
        fontFamily: "'Barlow Condensed', sans-serif",
        textTransform: 'uppercase'
      }}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 1182 668"
        className="w-full h-full block"
        preserveAspectRatio="none"
        aria-label={titleText}
      >
        <defs>
          <clipPath id="jrTpTourneyClip">
            <circle cx="1011" cy="150" r="78" />
          </clipPath>
        </defs>

        {/* Weathered dark wood-plank backdrop */}
        <path d="M0 0H1182V668H0Z" fill="#181412" />
        {PLANK_ROWS.map((i) => {
          const y = i * 86;
          const seams = i % 2 === 0 ? [120, 580, 1040] : [350, 810];
          return (
            <g key={`pl-${y}`}>
              <path d={`M0 ${y}H1182`} fill="none" stroke="#000" strokeWidth="4" opacity="0.5" />
              {seams.map((sx) => (
                <React.Fragment key={`sm-${sx}`}>
                  <path d={`M${sx} ${y}v86`} fill="none" stroke="#000" strokeWidth="3" opacity="0.5" />
                  <circle cx={sx + 14} cy={y + 16} r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
                </React.Fragment>
              ))}
              <path d={`M60 ${y + 34}h212.76M650.1 ${y + 60}h260.04`} fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.25" />
            </g>
          );
        })}

        {/* Rising ambient pirate embers behind ropes & hanging banners */}
        <JrEmberField width={1182} height={668} count={24} />

        {/* Outer dashed rope border & 4 corner crimson rivets */}
        <path d="M18 18H1164V650H18Z" fill="none" stroke="#7C756D" strokeWidth="10" />
        <path className="jr-rope-dash" d="M18 18H1164V650H18Z" fill="none" stroke="#181412" strokeWidth="10" strokeDasharray="4 11" />
        {[
          [18, 18],
          [18, 650],
          [1164, 18],
          [1164, 650]
        ].map(([cx, cy]) => (
          <React.Fragment key={`${cx}-${cy}`}>
            <circle cx={cx} cy={cy} r="16" fill="#9E1B1B" stroke="#7C756D" strokeWidth="4" />
            <circle cx={cx} cy={cy} r="5" fill="#F5F2EC" />
          </React.Fragment>
        ))}

        {/* Top hanging TEAMS PLAYING banner (rod fixed, hanging banner sways) */}
        <g className="jr-tp-banner">
          <path d="M60 26H840V186L699.6 216L606.0 194L450.0 212L325.2 186L184.8 210L60 188Z" fill="#181412" stroke="#7C756D" strokeWidth="3" />
          <g className="jr-skull-anim" style={{ '--jr-d': '0s' }}>
            <JrSkullEmblem x={150} y={100} scale={0.7} />
          </g>
          <g className="jr-skull-anim" style={{ '--jr-d': '-2.1s' }}>
            <JrSkullEmblem x={750} y={100} scale={0.7} />
          </g>
          <text x="450" y="112" fontFamily="Cinzel, serif" fontWeight="900" fontSize="53" letterSpacing="0" fill="#F5F2EC" textAnchor="middle">
            {titleText}
          </text>
          <path d="M220 136H680L664 158L680 180H220L236 158Z" fill="#9E1B1B" stroke="#7C756D" strokeWidth="2" />
          <text x="450" y="167" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="25" letterSpacing="2" fill="#F5F2EC" textAnchor="middle">
            {`${squadCount} SQUADS  •  ${dayLabel}`}
          </text>
        </g>
        <path d="M46 26H854" fill="none" stroke="#7C756D" strokeWidth="12" />
        <circle cx="46" cy="26" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        <circle cx="854" cy="26" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />

        {/* 4x3 Cream Hanging Team Cards */}
        {cards.map((c, idx) => {
          const { ropeX, ropeY, x0, y0 } = c;
          return (
            <g key={c.key}>
              <path d={`M${ropeX} ${ropeY}H${ropeX + 216}`} fill="none" stroke="#7C756D" strokeWidth="10" />
              <path className="jr-rope-dash" d={`M${ropeX} ${ropeY}H${ropeX + 216}`} fill="none" stroke="#181412" strokeWidth="10" strokeDasharray="4 11" />
              <g
                className="jr-tp-card"
                style={{
                  '--jr-d': `${(0.1 + idx * 0.055).toFixed(3)}s`,
                  '--jr-sway-dur': `${(5.1 + (idx % 4) * 0.45 + Math.floor(idx / 4) * 0.3).toFixed(2)}s`,
                  '--jr-sway-deg': idx % 2 === 0 ? '0.85deg' : '-0.85deg'
                }}
              >
                <path
                  d={`M${x0} ${y0}H${x0 + 188}L${x0 + 183} ${y0 + 56}L${x0 + 188} ${y0 + 120}L${x0 + 150} ${y0 + 115}L${x0 + 120} ${y0 + 122}H${x0}L${x0 + 5} ${y0 + 66}Z`}
                  fill="#F5F2EC"
                  stroke="#7C756D"
                  strokeWidth="3"
                />
                <circle cx={x0 + 12} cy={y0 + 10} r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
                <circle cx={x0 + 176} cy={y0 + 10} r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
                <path d={`M${x0 + 28} ${y0 + 10}H${x0 + 160}V${y0 + 84}H${x0 + 28}Z`} fill="#181412" stroke="#9E1B1B" strokeWidth="3" />
                {c.logo ? (
                  <image
                    x={x0 + 38}
                    y={y0 + 14}
                    width="112"
                    height="66"
                    preserveAspectRatio="xMidYMid meet"
                    href={c.logo}
                  />
                ) : (
                  <text x={x0 + 94} y={y0 + 57} fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="26" fill="#F5F2EC" textAnchor="middle">
                    {c.tag.slice(0, 4)}
                  </text>
                )}
                <text x={x0 + 94} y={y0 + 110} fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize={c.tag.length > 5 ? 22 : 27} fill="#181412" textAnchor="middle">
                  {c.tag}
                </text>
                <text x={x0 + 10} y={y0 + 110} fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="16" fill="#9E1B1B" textAnchor="start">
                  {`#${c.slotNum}`}
                </text>
              </g>
            </g>
          );
        })}

        {/* Right Crimson Tournament Hanging Banner (rod fixed, banner sways) */}
        <g className="jr-tp-side-banner">
          <path d="M880 40H1142V580L1094.84 610L1063.4 588L1011.0 606L969.08 580L921.92 604L880 582Z" fill="#9E1B1B" stroke="#7C756D" strokeWidth="3" />
          <circle className="jr-tp-logo-ring" cx="1011" cy="150" r="82" fill="#181412" stroke="#7C756D" strokeWidth="5" />
          {tourneyLogo ? (
            <image
              x="952"
              y="92"
              width="118"
              height="116"
              preserveAspectRatio="xMidYMid meet"
              clipPath="url(#jrTpTourneyClip)"
              href={tourneyLogo}
            />
          ) : (
            <text x="1011" y="166" fontFamily="Cinzel, serif" fontWeight="900" fontSize="46" fill="#F5F2EC" textAnchor="middle">
              {shortBrand.slice(0, 3)}
            </text>
          )}
          <g className="jr-skull-anim" style={{ '--jr-d': '-1.1s' }}>
            <JrSkullEmblem x={1011} y={330} scale={1.05} />
          </g>
          <text
            x="1011"
            y="466"
            fontFamily="Barlow Condensed, sans-serif"
            fontWeight="700"
            fontSize={shortBrand.length > 5 ? 58 : shortBrand.length > 4 ? 72 : 86}
            fill="#F5F2EC"
            textAnchor="middle"
          >
            {shortBrand}
          </text>
          <text
            x="1011"
            y="518"
            fontFamily="Barlow Condensed, sans-serif"
            fontWeight="700"
            fontSize={brandTitle.length > 18 ? 20 : 27}
            letterSpacing="3"
            fill="#F5F2EC"
            textAnchor="middle"
          >
            {brandTitle.slice(0, 22)}
          </text>
        </g>
        <path d="M866 40H1156" fill="none" stroke="#7C756D" strokeWidth="12" />
        <circle cx="866" cy="40" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        <circle cx="1156" cy="40" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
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

