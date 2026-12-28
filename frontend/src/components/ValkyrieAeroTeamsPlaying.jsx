import React, { useEffect, useState } from 'react';
import {
  resolveTournamentBrand,
  resolveTournamentLogoUrl,
  resolveTournamentSubtitle
} from '../utils/tournamentMeta';

function ValkyrieEmblem() {
  return (
    <svg viewBox="0 0 180 180" className="w-[152px] h-[152px] flex-shrink-0" fill="none" aria-hidden="true">
      <polygon points="90,14 162,56 162,126 90,168 18,126 18,56" fill="#ff2a4b" />
      <polygon points="90,6 158,54 134,148 46,148 22,54" fill="#080a0f" stroke="#e2e8f0" strokeWidth="5" strokeLinejoin="miter" />
      <polygon points="90,26 138,62 120,130 60,130 42,62" fill="#181d29" stroke="#e2e8f0" strokeWidth="3.5" strokeLinejoin="miter" />
      <path d="M40 90 C54 62 72 54 90 54 C108 54 126 62 140 90 C126 118 108 126 90 126 C72 126 54 118 40 90 Z" fill="#080a0f" stroke="#f8fafc" strokeWidth="5" />
      <circle cx="90" cy="90" r="24" fill="#181d29" stroke="#f8fafc" strokeWidth="3.5" />
      <circle cx="90" cy="90" r="9" fill="#ff2a4b" />
    </svg>
  );
}

/**
 * Valkyrie Aero 1920x1080 "TEAMS PLAYING" broadcast screen built from
 * teams_playing_ui.svg (1182x668) in #080a0f / #181d29 / #131722 / #ff2a4b / #e2e8f0 / #f8fafc.
 */
export default function ValkyrieAeroTeamsPlaying({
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
  const dayLabel = rawSub
    .split('•')
    .map((s) => s.trim())
    .filter((s, i, arr) => s && arr.indexOf(s) === i)
    .join(' • ') || 'DAY 1';

  const cards = Array.from({ length: 12 }, (_, idx) => {
    const t = orderedTeams[idx];
    const hasReal = t && t.name && !/^TEAM \d+$/i.test(t.name);
    return {
      key: t?.key || `va-slot-${idx + 1}`,
      slotNum: idx + 1,
      tag: hasReal ? String(t.clanTag || t.name).toUpperCase() : `TEAM ${idx + 1}`,
      logo: t?.logo || '',
      isOddCol: idx % 2 === 0,
      isAltFill: Math.floor(idx / 4) === 1 ? idx % 2 === 0 : idx % 2 === 1
    };
  });

  const squadCount = orderedTeams.filter(Boolean).length || 12;

  const stage = (
    <div
      data-design="valkyrie-aero"
      className="relative w-[1920px] h-[1080px] overflow-hidden select-none box-border"
      style={{
        background: 'transparent',
        fontFamily: "'Barlow Condensed', sans-serif",
        textTransform: 'uppercase'
      }}
    >
      {/* Outer Chassis & Right Sidebar Divider (teams_playing_ui.svg 1182x668) */}
      <svg viewBox="0 0 1182 668" className="absolute inset-0 w-full h-full pointer-events-none z-0" preserveAspectRatio="none" aria-hidden="true">
        <path d="M10 10H1172V658H945A40 40 0 0 0 865 658H10Z" fill="#080a0f" stroke="#181d29" strokeWidth="6" />
        <path d="M905 30V638" fill="none" stroke="#475569" strokeWidth="2" />
        <circle cx="1035" cy="160" r="100" fill="#181d29" stroke="#ff2a4b" strokeWidth="5" />
        <circle cx="1035" cy="160" r="86" fill="none" stroke="#e2e8f0" strokeWidth="5" strokeDasharray="70 20" />
        <path d="M960 495H1110" fill="none" stroke="#181d29" strokeWidth="6" />
      </svg>

      {/* Header Row */}
      <header className="absolute z-10 flex items-center" style={{ left: '4.65%', top: '7.5%', width: '66.4%', height: '8%' }}>
        <h1 className="text-[68px] font-bold leading-none text-[#e2e8f0] whitespace-nowrap mr-10">
          {titleFirst} {titleSecond}
        </h1>
        <div className="flex-1 h-[6px] bg-[#ff2a4b]" />
      </header>

      {/* 4x3 Team Card Grid (exact concave top-right notch per card) */}
      <div
        className="absolute z-10"
        style={{
          left: '3.38%',
          top: '18.71%',
          width: '68.87%',
          height: '74.10%',
          display: 'grid',
          gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
          gridTemplateRows: 'repeat(3, minmax(0, 1fr))',
          gap: '24px 29px'
        }}
      >
        {cards.map((card) => {
          const stroke = card.isOddCol ? '#ff2a4b' : '#e2e8f0';
          const fill = card.isAltFill ? '#131722' : '#181d29';
          return (
            <div key={card.key} className="relative min-w-0 min-h-0 flex flex-col items-center justify-between py-4 px-4">
              <svg viewBox="0 0 190 155" className="absolute inset-0 w-full h-full pointer-events-none z-0" preserveAspectRatio="none" aria-hidden="true">
                <path d="M1.5 1.5H150A40 40 0 0 0 188.5 40V153.5H1.5Z" fill={fill} stroke={stroke} strokeWidth="3" />
              </svg>
              <span className="relative z-10 self-start text-[24px] font-bold leading-none text-[#475569]">
                #{String(card.slotNum).padStart(2, '0')}
              </span>
              <div className="relative z-10 flex-1 w-full flex items-center justify-center min-h-0 py-1">
                {card.logo ? (
                  <img
                    src={card.logo}
                    alt={card.tag}
                    className="max-w-[78%] max-h-[82%] object-contain"
                    style={{ mixBlendMode: 'lighten' }}
                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                  />
                ) : (
                  <span className="text-[44px] font-bold text-[#e2e8f0] opacity-70">{card.tag.slice(0, 4)}</span>
                )}
              </div>
              <span className="relative z-10 text-[34px] font-bold leading-none text-[#f8fafc] truncate max-w-full">
                {card.tag}
              </span>
            </div>
          );
        })}
      </div>

      {/* Right Sidebar: Tournament Emblem, Squad Count Pill, Brand, Day & Theme Label */}
      <aside
        className="absolute z-10 flex flex-col items-center pointer-events-none"
        style={{ left: '76.6%', top: '8.9%', width: '22%', height: '82%' }}
      >
        <div className="w-[240px] h-[240px] mt-[32px] flex items-center justify-center rounded-full overflow-hidden">
          {tourneyLogo ? (
            <img src={tourneyLogo} alt={brandTitle} className="w-[82%] h-[82%] object-contain" />
          ) : (
            <ValkyrieEmblem />
          )}
        </div>

        <div className="mt-[106px] w-[276px] h-[68px] rounded-full bg-[#e2e8f0] flex items-center justify-center">
          <span className="text-[40px] font-bold leading-none text-[#080a0f] tabular-nums">
            {squadCount} SQUADS
          </span>
        </div>

        <div className="mt-[46px] max-w-[340px] text-center text-[78px] font-bold leading-[0.95] text-[#f8fafc] truncate">
          {brandTitle}
        </div>
        <div className="mt-[18px] text-[44px] font-bold leading-none text-[#ff2a4b]">
          {dayLabel}
        </div>
        <div className="mt-[114px] text-[32px] font-bold leading-none text-[#e2e8f0] tracking-[0.06em]">
          VALKYRIE AERO
        </div>
      </aside>
    </div>
  );

  if (obsMode) {
    return (
      <div className="fixed inset-0 w-screen h-screen overflow-hidden flex items-center justify-center bg-transparent">
        <div className="relative flex-shrink-0" style={{ width: `${1920 * stageScale}px`, height: `${1080 * stageScale}px` }}>
          <div className="origin-top-left" style={{ width: '1920px', height: '1080px', transform: `scale(${stageScale})` }}>
            {stage}
          </div>
        </div>
      </div>
    );
  }

  return stage;
}
