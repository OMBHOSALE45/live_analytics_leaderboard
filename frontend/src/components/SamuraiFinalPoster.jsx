import React from 'react';
import { resolveStandingsLogo } from '../utils/authApi';
import { getTournamentInitials } from '../utils/tournamentMeta';
import {
  SAMURAI_SEIGAIHA_CRIMSON_BG,
  SAMURAI_SEIGAIHA_DARK_BG,
  SAMURAI_WASHI_GRAIN_BG,
  SamuraiBrushEdgeSvg,
  SamuraiCornerFiligree,
  SamuraiCrownIcon,
  SamuraiHexShield
} from './SamuraiArt';

function getOrdinal(n) {
  const s = ['TH', 'ST', 'ND', 'RD'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
}

/**
 * Samurai Shogunate Final & Game Standings poster matching every 3D illustrated Torii,
 * temple shrine altar, Seigaiha wave lacquer, Washi parchment grain & sumi-e ink detail.
 */
export default function SamuraiFinalPoster({
  header = {},
  rows = [],
  gamesBanked = 0,
  viewLabel = '',
  obsCompact = false,
  showBooyahsCol = true
}) {
  const ordered = Array.isArray(rows) ? rows.slice(0, 12) : [];
  const first = ordered[0] || null;
  const rest = ordered.slice(1);
  const firstLogo = resolveStandingsLogo(first?.logo || first?.logoFile);
  const firstBooyahs = Number(first?.booyahs || 0);

  const statSectionWidth = showBooyahsCol
    ? (obsCompact ? 'w-[324px]' : 'w-[344px]')
    : (obsCompact ? 'w-[242px]' : 'w-[262px]');

  const statGridCols = showBooyahsCol
    ? (obsCompact ? 'grid-cols-[100px_64px_64px_78px]' : 'grid-cols-[108px_68px_68px_84px]')
    : (obsCompact ? 'grid-cols-[72px_72px_84px]' : 'grid-cols-[78px_78px_90px]');

  const displayTitle = header.title || (showBooyahsCol ? 'FINAL STANDINGS' : 'GAME STANDINGS');
  const displayMatch = header.matchLabel || (showBooyahsCol ? `ALL GAMES (${gamesBanked})` : 'GAME 1');

  return (
    <div
      className={`samurai-final-stage relative overflow-hidden rounded-lg border-2 border-[#b88b30] bg-[#f4ebd6] text-[#1a1210] shadow-[0_14px_45px_rgba(24,14,10,0.65)] select-none box-border ${
        obsCompact ? 'w-[1085px] h-[610px] flex flex-col' : 'w-full'
      }`}
      style={{
        backgroundColor: '#f4ebd6'
      }}
    >
      {/* Crisp Illustrated 3D Background Scene from Reference Photo */}
      <img
        src="/samurai/standings_bg.jpg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center"
      />
      {/* Gentle atmospheric warm glow so dynamic overlays pop sharply */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(20,12,10,0.18) 0%, rgba(246,238,219,0.03) 35%, rgba(20,12,10,0.16) 100%)'
        }}
      />

      <div className={`relative z-20 ${obsCompact ? 'px-3.5 pt-2 pb-2.5 flex-1 flex flex-col justify-between gap-1.5 min-h-0' : 'p-4 md:p-6 space-y-4'}`}>
        {/* TOP HEADER BAR */}
        <div className={`flex flex-wrap items-start justify-between gap-3 flex-shrink-0 ${obsCompact ? 'h-[80px]' : ''}`}>
          {/* Top-Left Torn Washi Parchment Scroll + Brass Hex Crest */}
          <div className="flex items-center gap-1.5 pt-1">
            <SamuraiHexShield
              sizeClass={obsCompact ? 'w-11 h-12' : 'w-12 h-14'}
              label={getTournamentInitials(header.brandTitle)}
              logo={header.logo || ''}
            />
            <div
              className="relative px-4 py-1.5 border-y-2 border-l border-[#b88b30] shadow-[0_4px_12px_rgba(0,0,0,0.45)] leading-tight"
              style={{
                backgroundImage: `${SAMURAI_WASHI_GRAIN_BG}, linear-gradient(180deg, #faf2df 0%, #ead8b3 100%)`,
                clipPath: 'polygon(0 0, 100% 0, 92% 48%, 99% 100%, 0 100%)'
              }}
            >
              {header.brandTitle && (
                <div className="font-esports font-black text-base uppercase tracking-wider text-[#1a1210] pr-2">
                  {header.brandTitle}
                </div>
              )}
              <div className="text-[10px] font-mono font-bold text-[#8c1717] uppercase pr-2">
                {viewLabel || (gamesBanked > 0 ? `${gamesBanked} MATCH${gamesBanked > 1 ? 'ES' : ''} BANKED` : 'STANDINGS STAGE')}
              </div>
            </div>
          </div>

          {/* Top-Center 3D Carved Crimson Torii Signboard Header */}
          <div className="flex flex-col items-center text-center relative -mt-0.5">
            {/* Micro Tournament Pill */}
            {header.brandTitle && (
              <div className="px-4 py-[2px] rounded-t-xs bg-[#181210]/95 border border-b-0 border-[#c89b3c] text-[9px] font-mono font-bold tracking-[0.38em] text-[#f3dfb0] uppercase shadow">
                {header.brandTitle}
              </div>
            )}

            {/* Chamfered Crimson Carved Title Signboard with Hanging Silk Tassels */}
            <div
              className="relative px-9 py-1.5 shadow-[0_8px_22px_rgba(0,0,0,0.65)] border-2 border-[#e2bd5d]"
              style={{
                backgroundImage: `linear-gradient(180deg, rgba(255,215,140,0.16) 0%, transparent 25%, rgba(0,0,0,0.28) 100%), ${SAMURAI_SEIGAIHA_CRIMSON_BG}`,
                backgroundColor: '#8c1717',
                boxShadow: 'inset 0 1px 0 rgba(255,244,200,0.55), inset 0 -2px 0 rgba(55,6,6,0.85), 0 8px 20px rgba(0,0,0,0.6)'
              }}
            >
              <SamuraiCornerFiligree color="#f8e094" sizeClass="w-3 h-3" />

              <h2
                className={`font-black italic uppercase tracking-wider leading-none text-[#FFF6E0] drop-shadow-[0_3px_4px_rgba(0,0,0,0.85)] ${
                  obsCompact ? 'text-[27px]' : 'text-3xl sm:text-4xl'
                }`}
                style={{ fontFamily: "'Permanent Marker', 'Barlow Condensed', sans-serif" }}
              >
                {displayTitle}
              </h2>
            </div>

            {/* Split Crimson & Charcoal Skew Subtitle Ribbons tucked below Signboard */}
            <div className="mt-1 flex items-center justify-center gap-1">
              {header.subtitle && (
                <span
                  className="px-3.5 py-0.5 bg-gradient-to-b from-[#a82222] to-[#731212] border border-[#e2bd5d] text-[#FAF0D8] font-esports font-black italic text-[11px] uppercase tracking-wider shadow-md"
                  style={{ transform: 'skewX(-15deg)' }}
                >
                  <span className="inline-block" style={{ transform: 'skewX(15deg)' }}>
                    {header.subtitle}
                  </span>
                </span>
              )}
              <span
                className="px-3.5 py-0.5 bg-gradient-to-b from-[#261c1a] to-[#120d0c] border border-[#e2bd5d] text-[#F5D26B] font-esports font-black italic text-[11px] uppercase tracking-wider shadow-md"
                style={{ transform: 'skewX(-15deg)' }}
              >
                <span className="inline-block" style={{ transform: 'skewX(15deg)' }}>
                  {displayMatch}
                </span>
              </span>
            </div>
          </div>

          {/* Top-Right Torn Washi Parchment Group Scroll */}
          <div className="pt-1 flex justify-end min-w-[165px]">
            {(header.groupLabel || gamesBanked > 0) && (
              <div
                className="relative px-4 py-1.5 border-y-2 border-r border-[#b88b30] shadow-[0_4px_12px_rgba(0,0,0,0.45)] text-right leading-tight"
                style={{
                  backgroundImage: `${SAMURAI_WASHI_GRAIN_BG}, linear-gradient(180deg, #faf2df 0%, #ead8b3 100%)`,
                  clipPath: 'polygon(8% 0, 100% 0, 100% 100%, 0 100%, 6% 52%)'
                }}
              >
                {header.groupLabel && (
                  <div className={`font-esports font-black italic uppercase text-[#1a1210] leading-none pl-2 ${obsCompact ? 'text-xl' : 'text-2xl'}`}>
                    {header.groupLabel}
                  </div>
                )}
                {gamesBanked > 0 && (
                  <div className="text-[10px] font-mono font-bold text-[#8c1717] mt-0.5 uppercase pl-2">
                    CUMULATIVE • {gamesBanked}G
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* MAIN 2-COLUMN BODY: LEFT #1 Shrine Card | RIGHT 2nd..12th Brush Rows (open center gap keeps Cliff Samurai clearly visible!) */}
        <div className={`flex ${obsCompact ? 'flex-row items-stretch justify-between gap-4 flex-1 min-h-0' : 'flex-col lg:flex-row lg:items-stretch lg:justify-between gap-6'}`}>
          {/* LEFT: #1 Spotlight Card powered by illustrated 3D Torii Shrine Painting */}
          <div
            className={`relative flex flex-col justify-between rounded-xs border-2 border-[#d4ab4e] bg-[#140e0d] text-white overflow-hidden flex-shrink-0 ${
              obsCompact ? 'w-[266px] p-2.5 h-full min-h-0' : 'w-full lg:w-[284px] p-4 min-h-[430px]'
            }`}
            style={{
              boxShadow:
                '0 14px 36px rgba(10,6,5,0.78), inset 0 0 0 1px #2e1d15, inset 0 0 0 3px rgba(212,171,78,0.28)'
            }}
          >
            {/* Extracted High-Res Illustrated Torii Altar & Katanas */}
            <img
              src="/samurai/spotlight_shrine.jpg"
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center"
            />
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'linear-gradient(180deg, rgba(16,10,9,0.25) 0%, rgba(16,10,9,0.05) 45%, rgba(14,9,8,0.72) 82%, rgba(14,9,8,0.9) 100%)'
              }}
            />
            <SamuraiCornerFiligree color="#f3d778" sizeClass="w-3.5 h-3.5" />

            {/* Top Left Chamfered Gold 1ST Tag + Top Right BOOYAH Tag */}
            <div className="relative z-10 flex items-center justify-between">
              <span
                className="px-3.5 py-0.5 bg-gradient-to-b from-[#f7df91] via-[#d4ab4e] to-[#9b721f] text-[#1a100c] font-black italic text-xl uppercase border border-[#fff3cb] shadow-[0_3px_10px_rgba(0,0,0,0.65)]"
                style={{
                  transform: 'skewX(-14deg)',
                  fontFamily: "'Permanent Marker', 'Barlow Condensed', sans-serif"
                }}
              >
                <span className="inline-block" style={{ transform: 'skewX(14deg)' }}>1ST</span>
              </span>
              {firstBooyahs > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-xs bg-[#18110f]/95 border border-[#d4ab4e] text-[#F7DC88] font-esports font-black text-xs uppercase tracking-wider shadow-lg">
                  <SamuraiCrownIcon className="w-3.5 h-3.5 text-[#F7DC88]" />
                  BOOYAH ×{firstBooyahs}
                </span>
              )}
            </div>

            {/* Logo Seated Concentrically Inside the Illustrated Golden Shrine Halo */}
            <div className="relative z-10 flex-1 min-h-0">
              <div
                className={`absolute left-1/2 -translate-x-1/2 flex items-center justify-center ${
                  obsCompact ? 'top-[28%] w-[92px] h-[92px]' : 'top-[26%] w-28 h-28'
                }`}
              >
                {firstLogo ? (
                  <img
                    src={firstLogo}
                    alt={first?.name || '1st Place'}
                    className="w-full h-full object-contain drop-shadow-[0_4px_14px_rgba(0,0,0,0.95)]"
                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                  />
                ) : (
                  <span className="font-esports font-black text-3xl text-[#F7DC88] drop-shadow">
                    {first?.clanTag || '1ST'}
                  </span>
                )}
              </div>

              {/* Team Name + Parchment Squad Player Ribbons */}
              <div className={`absolute inset-x-0 flex flex-col items-center text-center min-w-0 ${obsCompact ? 'bottom-1.5' : 'bottom-3'}`}>
                <div className="flex items-center justify-center gap-2 max-w-full">
                  <span
                    className="w-2.5 h-2.5 rounded-full flex-shrink-0 ring-1 ring-[#f3d778]"
                    style={{ backgroundColor: first?.color || '#d4ab4e' }}
                  />
                  <span className={`font-esports font-black italic uppercase tracking-wide text-[#F7DC88] drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] truncate ${obsCompact ? 'text-2xl leading-none' : 'text-3xl'}`}>
                    {first?.name || 'AWAITING TEAM'}
                  </span>
                </div>
                {Array.isArray(first?.players) && first.players.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap justify-center gap-1 px-1">
                    {first.players.slice(0, 4).map((p, idx) => (
                      <span
                        key={idx}
                        className="px-1.5 py-[2px] rounded-xs bg-gradient-to-b from-[#faf2df] to-[#e6d2aa] border border-[#b88b30] text-[9.5px] font-bold text-[#181110] truncate max-w-[105px] shadow"
                      >
                        {typeof p === 'string' ? p : (p?.name || `P${idx + 1}`)}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Bottom 3 Carved Crimson + Seigaiha Charcoal Stat Cards */}
            <div className="relative z-10 grid grid-cols-3 gap-1.5 text-center flex-shrink-0">
              {[
                { label: 'ELIMS PTS', val: first?.elimsPts ?? first?.elims ?? 0, accent: false },
                { label: 'PLACEMENT', val: first?.placementPts ?? first?.placementPoints ?? 0, accent: false },
                { label: 'TOTAL PTS', val: first?.totalPts ?? first?.points ?? 0, accent: true }
              ].map((stat) => (
                <div
                  key={stat.label}
                  className={`relative rounded-xs overflow-hidden border ${stat.accent ? 'border-[#f3d778]' : 'border-[#c89b3c]'} shadow-lg`}
                  style={{
                    backgroundColor: '#191211',
                    backgroundImage: SAMURAI_SEIGAIHA_DARK_BG
                  }}
                >
                  <div
                    className={`font-esports font-black text-[9.5px] uppercase py-0.5 tracking-wider border-b ${
                      stat.accent
                        ? 'bg-gradient-to-b from-[#b82424] to-[#7d1313] text-[#FFF7D6] border-[#f3d778]'
                        : 'bg-gradient-to-b from-[#961a1a] to-[#681010] text-[#FAF0D8] border-[#c89b3c]/75'
                    }`}
                  >
                    {stat.label}
                  </div>
                  <div
                    className={`font-esports font-black text-[28px] py-1 tabular-nums leading-none drop-shadow ${
                      stat.accent ? 'text-[#F7DC88]' : 'text-white'
                    }`}
                  >
                    {stat.val}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* RIGHT: 2ND - 12TH Washi Paper + Seigaiha Wave Brush Rows (right-anchored compact width keeps cliff Samurai unobstructed) */}
          <div className={`flex flex-col flex-shrink-0 ${
            obsCompact
              ? `${showBooyahsCol ? 'w-[638px]' : 'w-[556px]'} ml-auto h-full min-h-0`
              : `w-full ${showBooyahsCol ? 'lg:max-w-[680px]' : 'lg:max-w-[590px]'} lg:ml-auto`
          }`}>
            {/* Carved Crimson Wood Table Header Beam */}
            <div
              className={`flex items-center rounded-xs border border-[#e2bd5d] px-2 shadow-lg flex-shrink-0 ${obsCompact ? 'h-[25px] mb-1' : 'h-[30px] mb-1.5'}`}
              style={{
                background: 'linear-gradient(180deg, #ab2424 0%, #861515 55%, #5c0c0c 100%)',
                boxShadow: 'inset 0 1px 0 rgba(255,240,190,0.4), inset 0 -1px 0 rgba(40,4,4,0.8), 0 4px 10px rgba(0,0,0,0.45)'
              }}
            >
              <div className="w-[54px] flex-shrink-0" />
              <div className="flex-1 min-w-0 font-esports font-black italic text-[11px] uppercase tracking-wider text-[#FFF4D6] pl-2">
                TEAM
              </div>
              <div className={`${statSectionWidth} flex-shrink-0 grid ${statGridCols} gap-1 items-center text-center text-[10px] font-esports font-black uppercase tracking-wider text-[#FAF0D8]`}>
                {showBooyahsCol && <span className="whitespace-nowrap">TOTAL BOOYAHS</span>}
                <span>ELIMS</span>
                <span>PLACE</span>
                <span className="text-[#F7DC88]">TOTAL</span>
              </div>
            </div>

            {/* 11 Rows (2ND..12TH) */}
            <div className={obsCompact ? 'flex-1 flex flex-col justify-between gap-[3.5px] min-h-0' : 'space-y-1.5'}>
              {rest.length === 0 ? (
                <div className="p-8 text-center rounded bg-[#f5ebd5]/95 border border-[#b88b30] text-[#1a1210] font-bold text-sm">
                  No additional teams recorded yet.
                </div>
              ) : (
                rest.map((team, idx) => {
                  const rankNum = team.rank || idx + 2;
                  const logoUrl = resolveStandingsLogo(team.logo || team.logoFile);
                  const booyahCount = Number(team.booyahs || 0);
                  const elims = team.elimsPts ?? team.elims ?? 0;
                  const place = team.placementPts ?? team.placementPoints ?? 0;
                  const total = team.totalPts ?? team.points ?? 0;

                  return (
                    <div
                      key={team.colorName || idx}
                      className={`samurai-poster-row flex items-stretch gap-1.5 ${
                        obsCompact ? 'flex-1 min-h-0 max-h-[38px]' : 'h-[42px]'
                      }`}
                    >
                      {/* 3D Beveled Crimson Rank Plaque */}
                      <div
                        className="w-[50px] flex-shrink-0 border border-[#e2bd5d] flex items-center justify-center relative"
                        style={{
                          transform: 'skewX(-12deg)',
                          background: 'linear-gradient(165deg, #b52626 0%, #831414 60%, #580b0b 100%)',
                          boxShadow: 'inset 0 1px 0 rgba(255,235,180,0.45), 0 3px 8px rgba(0,0,0,0.45)'
                        }}
                      >
                        <span className="inline-block font-esports font-black italic text-base text-[#FFF4D6] tabular-nums drop-shadow" style={{ transform: 'skewX(12deg)' }}>
                          {getOrdinal(rankNum)}
                        </span>
                      </div>

                      {/* Carved Gold-Bordered Washi-to-Charcoal Seigaiha Row */}
                      <div
                        className="flex-1 min-w-0 flex items-stretch rounded-xs overflow-hidden border border-[#c89b3c] relative"
                        style={{
                          boxShadow: '0 3px 10px rgba(15,10,8,0.45), inset 0 1px 0 rgba(255,244,210,0.45)'
                        }}
                      >
                        {/* Left Warm Washi Paper Team Half */}
                        <div
                          className="flex-1 min-w-0 px-2.5 flex items-center gap-2 relative"
                          style={{
                            backgroundImage: `${SAMURAI_WASHI_GRAIN_BG}, linear-gradient(180deg, #faf2e1 0%, #f2e4c7 65%, #e8d5ad 100%)`
                          }}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full flex-shrink-0 ring-1 ring-[#1a1210]/25"
                            style={{ backgroundColor: team.color || '#9e1b1b' }}
                          />
                          {logoUrl ? (
                            <img
                              src={logoUrl}
                              alt={team.name}
                              className={`${obsCompact ? 'w-6 h-6' : 'w-7 h-7'} object-contain flex-shrink-0 drop-shadow-sm`}
                              onError={(e) => { e.currentTarget.style.display = 'none'; }}
                            />
                          ) : (
                            <span className={`${obsCompact ? 'w-6 h-6 text-[10px]' : 'w-7 h-7 text-xs'} rounded-xs bg-[#1c1513] border border-[#b88b30] flex items-center justify-center font-esports font-black text-[#F5D26B] flex-shrink-0`}>
                              {(team.clanTag || '?').slice(0, 3)}
                            </span>
                          )}
                          {team.clanTag && String(team.clanTag).trim().toUpperCase() !== String(team.name || '').trim().toUpperCase() && (
                            <span className="text-[11px] font-mono font-bold text-[#7c1515] truncate max-w-[46px] flex-shrink-0">
                              {team.clanTag}
                            </span>
                          )}
                          <span className={`font-esports font-black uppercase tracking-wide text-[#14100f] truncate ${obsCompact ? 'text-lg leading-none' : 'text-xl leading-none'}`}>
                            {team.name}
                          </span>
                        </div>

                        {/* Organic Hand-Brushed Sumi-e Ink Split Edge */}
                        <SamuraiBrushEdgeSvg />

                        {/* Right Sumi-e Charcoal + Engraved Seigaiha Waves + Carved Crimson TOTAL Box */}
                        <div
                          className={`${statSectionWidth} flex-shrink-0 grid ${statGridCols} gap-1 items-center pr-1 pl-0.5 tabular-nums relative`}
                          style={{
                            backgroundImage: `linear-gradient(90deg, rgba(22,16,15,0.65) 0%, rgba(22,16,15,0.4) 100%), ${SAMURAI_SEIGAIHA_DARK_BG}`,
                            backgroundColor: '#16100f'
                          }}
                        >
                          {showBooyahsCol && (
                            <div className="flex items-center justify-center h-full">
                              {booyahCount > 0 ? (
                                <span
                                  className="inline-flex items-center justify-center gap-1 px-2 py-0.5 rounded-xs bg-[#d4ab4e]/20 border border-[#e2bd5d]/80 text-[#F7DC88] font-esports font-black text-sm leading-none shadow"
                                  title={`${booyahCount} Booyah Win${booyahCount === 1 ? '' : 's'}`}
                                >
                                  <SamuraiCrownIcon className="w-3.5 h-3.5 flex-shrink-0" />
                                  <span>{booyahCount}</span>
                                </span>
                              ) : null}
                            </div>
                          )}

                          <div className={`font-esports font-black text-lg text-center text-[#FAF0D8] h-full flex items-center justify-center ${showBooyahsCol ? 'border-l border-[#d4ab4e]/35' : ''}`}>
                            {elims}
                          </div>

                          <div className="font-esports font-black text-lg text-center text-[#efe2c5] border-l border-[#d4ab4e]/35 h-full flex items-center justify-center">
                            {place}
                          </div>

                          {/* Carved 3D Crimson Wood Total Score Tile */}
                          <div
                            className="h-[82%] rounded-xs border border-[#e8c668] flex items-center justify-center font-esports font-black text-xl text-[#FFF7DC] relative overflow-hidden"
                            style={{
                              backgroundImage: `linear-gradient(175deg, rgba(255,215,140,0.14) 0%, rgba(0,0,0,0.22) 100%), ${SAMURAI_SEIGAIHA_CRIMSON_BG}`,
                              backgroundColor: '#8f1616',
                              boxShadow: 'inset 0 1px 0 rgba(255,235,175,0.45), inset 0 -1px 0 rgba(35,3,3,0.85), 0 2px 6px rgba(0,0,0,0.5)'
                            }}
                          >
                            {total}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
