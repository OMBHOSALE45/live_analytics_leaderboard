import React from 'react';
import { resolveStandingsLogo } from '../utils/authApi';
import { getTournamentInitials } from '../utils/tournamentMeta';
import {
  JollyRogerHexShield,
  PIRATE_CRIMSON_WOOD_BG,
  PIRATE_STEEL_PLANK_BG,
  PirateCornerRivets,
  PirateCrownIcon,
  PirateCutlassesSvg,
  PirateHeaderSkullCrest,
  PirateWavingFlagSvg
} from './JollyRogerArt';

function getOrdinal(n) {
  const s = ['TH', 'ST', 'ND', 'RD'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
}

/**
 * Jolly Roger Pirate Final & Game Standings poster featuring weathered ship deck planks,
 * hanging 1ST tattered pirate banner, riveted iron rows, and crimson ember accents.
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
  const rest = ordered.slice(1);
  const firstLogo = resolveStandingsLogo(first?.logo || first?.logoFile);
  const firstBooyahs = Number(first?.booyahs || 0);

  const statSectionWidth = showBooyahsCol
    ? (obsCompact ? 'w-[308px]' : 'w-[336px]')
    : (obsCompact ? 'w-[228px]' : 'w-[252px]');

  const statGridCols = showBooyahsCol
    ? (obsCompact ? 'grid-cols-[100px_62px_62px_72px]' : 'grid-cols-[110px_68px_68px_78px]')
    : (obsCompact ? 'grid-cols-[68px_68px_80px]' : 'grid-cols-[76px_76px_88px]');

  const displayTitle = header.title || (showBooyahsCol ? 'FINAL STANDINGS' : 'GAME STANDINGS');
  const displayMatch = header.matchLabel || (showBooyahsCol ? `ALL GAMES (${gamesBanked})` : 'GAME 1');

  return (
    <div
      className={`jolly-final-stage relative overflow-hidden rounded-lg border-2 border-[#4f4944] bg-[#120e0c] text-[#f5f2ec] shadow-[0_14px_50px_rgba(0,0,0,0.88)] select-none box-border ${
        obsCompact ? 'w-[1085px] h-[610px] flex flex-col' : 'w-full'
      }`}
    >
      {/* Clean 3D Weathered Pirate Deck Background */}
      <img
        src="/jolly-roger/deck_bg.jpg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center"
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(12,10,9,0.26) 0%, rgba(12,10,9,0.08) 45%, rgba(10,8,7,0.45) 100%)'
        }}
      />

      <div className={`relative z-20 ${obsCompact ? 'px-3.5 pt-2 pb-2.5 flex-1 flex flex-col justify-between gap-1.5 min-h-0' : 'p-4 md:p-6 space-y-4'}`}>
        {/* TOP HEADER */}
        <div className={`flex flex-wrap items-start justify-between gap-3 flex-shrink-0 ${obsCompact ? 'h-[78px]' : ''}`}>
          {/* Top-Left Iron Skull Crest + Title */}
          <div className="flex items-center gap-2 pt-0.5 min-w-[185px]">
            <JollyRogerHexShield
              sizeClass={obsCompact ? 'w-12 h-13' : 'w-14 h-15'}
              label={getTournamentInitials(header.brandTitle)}
              logo={header.logo || ''}
            />
            <div className="leading-tight drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
              {header.brandTitle && (
                <div className="font-esports font-black text-lg uppercase tracking-wider text-[#F5F2EC]">
                  {header.brandTitle}
                </div>
              )}
              <div className="text-[10.5px] font-mono font-bold text-[#c7beb4] uppercase">
                {viewLabel || (gamesBanked > 0 ? `${gamesBanked} MATCH${gamesBanked > 1 ? 'ES' : ''} BANKED` : 'STANDINGS STAGE')}
              </div>
            </div>
          </div>

          {/* Top-Center: Skull Emblem + Distressed Silver FINAL STANDINGS + Waving Pirate Flag + Red Wood Banner */}
          <div className="flex flex-col items-center text-center flex-1 min-w-0">
            {header.brandTitle && (
              <div className="text-[9.5px] font-mono font-bold tracking-[0.42em] text-[#c8bfb5] uppercase leading-none mb-0.5">
                {header.brandTitle}
              </div>
            )}

            <div className="flex items-center justify-center gap-2.5">
              <PirateHeaderSkullCrest className={obsCompact ? 'w-12 h-12 -my-1' : 'w-14 h-14 -my-1'} />
              <h2
                className={`font-black uppercase tracking-wider leading-none drop-shadow-[0_4px_10px_rgba(0,0,0,0.95)] ${
                  obsCompact ? 'text-[34px]' : 'text-3xl sm:text-5xl'
                }`}
                style={{
                  fontFamily: "'Cinzel', Georgia, serif",
                  background: 'linear-gradient(180deg, #FFFFFF 15%, #E3DDD3 62%, #9C948A 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent'
                }}
              >
                {displayTitle}
              </h2>
              <PirateWavingFlagSvg className={obsCompact ? 'w-12 h-10' : 'w-14 h-12'} />
            </div>

            {/* Weathered Crimson Wood Plank Subtitle Bar */}
            <div
              className="mt-0.5 relative px-6 py-0.5 border border-[#a12c2c] shadow-[0_4px_12px_rgba(0,0,0,0.8)] flex items-center gap-2"
              style={{
                backgroundImage: PIRATE_CRIMSON_WOOD_BG,
                boxShadow: 'inset 0 1px 0 rgba(255,210,200,0.22), 0 4px 12px rgba(0,0,0,0.75)'
              }}
            >
              {header.subtitle ? (
                <>
                  <span className="font-esports font-black italic text-[11.5px] uppercase tracking-wider text-[#F5F2EC]">
                    {header.subtitle}
                  </span>
                  <span className="text-[#c7beb4]/75 font-bold">|</span>
                </>
              ) : null}
              <span className="font-esports font-black italic text-[11.5px] uppercase tracking-wider text-[#ffd89b]">
                {displayMatch}
              </span>
            </div>
          </div>

          {/* Top-Right Group Plate */}
          <div className="pt-1 flex justify-end min-w-[165px]">
            <div className="text-right leading-tight drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
              {header.groupLabel && (
                <div className={`font-esports font-black uppercase text-[#F5F2EC] leading-none ${obsCompact ? 'text-2xl' : 'text-3xl'}`}>
                  {header.groupLabel}
                </div>
              )}
              {gamesBanked > 0 && (
                <div className="text-[10.5px] font-mono font-bold text-[#c8bfb5] mt-0.5 uppercase">
                  CUMULATIVE • {gamesBanked}G
                </div>
              )}
            </div>
          </div>
        </div>

        {/* MAIN 2-COLUMN BODY: LEFT Hanging Pirate Banner (1ST) | RIGHT Riveted Iron Planks (2ND-12TH) */}
        <div className={`grid items-stretch ${obsCompact ? 'grid-cols-[266px_minmax(0,1fr)] gap-3 flex-1 min-h-0' : 'grid-cols-1 lg:grid-cols-[288px_minmax(0,1fr)] gap-5'}`}>
          {/* LEFT: 1ST Place Hanging Pirate Canvas Banner + Bottom 3 Riveted Stat Tiles */}
          <div className={`flex flex-col justify-between gap-1.5 ${obsCompact ? 'h-full min-h-0' : ''}`}>
            {/* Hanging Pirate Banner Card */}
            <div
              className={`relative flex-1 min-h-0 rounded-xs border border-[#4a443f] bg-[#120f0e] overflow-hidden flex flex-col justify-between shadow-[0_12px_32px_rgba(0,0,0,0.85)] ${
                obsCompact ? 'p-2.5' : 'p-3.5 min-h-[340px]'
              }`}
            >
              <img
                src="/jolly-roger/banner_bg.jpg"
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 w-full h-full object-cover object-top"
              />
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(12,10,9,0.22) 0%, rgba(12,10,9,0.02) 38%, rgba(10,8,8,0.68) 78%, rgba(10,8,8,0.9) 100%)'
                }}
              />

              {/* Top Banner Text: 1ST + Crimson BOOYAH Ribbon right below mast */}
              <div className={`relative z-10 flex flex-col items-center text-center ${obsCompact ? 'pt-9' : 'pt-11'}`}>
                <span
                  className={`font-black uppercase leading-none drop-shadow-[0_3px_8px_rgba(0,0,0,0.95)] ${obsCompact ? 'text-[30px]' : 'text-4xl'}`}
                  style={{
                    fontFamily: "'Cinzel', Georgia, serif",
                    background: 'linear-gradient(180deg, #FFFFFF 15%, #DED8CE 70%, #9E968C 100%)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent'
                  }}
                >
                  1ST
                </span>
                {firstBooyahs > 0 && (
                  <div
                    className="mt-0.5 px-4 py-0.5 border border-[#a12c2c] shadow-lg flex items-center gap-1"
                    style={{ backgroundImage: PIRATE_CRIMSON_WOOD_BG }}
                  >
                    <PirateCrownIcon className="w-3 h-3 text-[#f3d06b]" />
                    <span className="font-esports font-black uppercase text-xs tracking-wider text-[#F5F2EC]">
                      BOOYAH ×{firstBooyahs}
                    </span>
                  </div>
                )}
              </div>

              {/* Center Shield Logo Seated Inside the Illustrated Crossed-Sabers Shield Medallion */}
              <div className="relative z-10 flex-1 min-h-0">
                <div
                  className={`absolute left-1/2 -translate-x-1/2 flex items-center justify-center ${
                    obsCompact ? 'top-[22%] w-[64px] h-[64px]' : 'top-[24%] w-20 h-20'
                  }`}
                >
                  {firstLogo ? (
                    <img
                      src={firstLogo}
                      alt={first?.name || '1st Place'}
                      className="w-full h-full object-contain drop-shadow-[0_3px_10px_rgba(0,0,0,0.95)]"
                      onError={(e) => { e.currentTarget.style.display = 'none'; }}
                    />
                  ) : (
                    <span className="font-esports font-black text-2xl text-[#F5F2EC]">
                      {first?.clanTag || '1ST'}
                    </span>
                  )}
                </div>

                {/* Bottom Team Name & Riveted Squad Plaques inside Banner */}
                <div className={`absolute inset-x-0 flex flex-col items-center text-center min-w-0 ${obsCompact ? 'bottom-0.5' : 'bottom-2'}`}>
                  <span
                    className={`font-black uppercase tracking-wider text-[#F5F2EC] drop-shadow-[0_3px_8px_rgba(0,0,0,0.98)] truncate max-w-full ${
                      obsCompact ? 'text-2xl leading-none' : 'text-3xl'
                    }`}
                    style={{ fontFamily: "'Cinzel', Georgia, serif" }}
                  >
                    {first?.name || 'AWAITING TEAM'}
                  </span>
                  {Array.isArray(first?.players) && first.players.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap justify-center gap-1 px-1">
                      {first.players.slice(0, 4).map((p, idx) => (
                        <span
                          key={idx}
                          className="px-1.5 py-[2px] rounded-xs bg-[#171413]/95 border border-[#7c2222] text-[9.5px] font-bold text-[#e8dfd4] truncate max-w-[105px] shadow"
                        >
                          {typeof p === 'string' ? p : (p?.name || `P${idx + 1}`)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Bottom 3 Riveted Iron Stat Tiles (ELIMS PTS | PLACEMENT | TOTAL PTS) */}
            <div className="grid grid-cols-3 gap-1.5 text-center flex-shrink-0">
              {[
                { label: 'ELIMS PTS', val: first?.elimsPts ?? first?.elims ?? 0, accent: false },
                { label: 'PLACEMENT', val: first?.placementPts ?? first?.placementPoints ?? 0, accent: false },
                { label: 'TOTAL PTS', val: first?.totalPts ?? first?.points ?? 0, accent: true }
              ].map((stat) => (
                <div
                  key={stat.label}
                  className={`relative rounded-xs overflow-hidden border ${stat.accent ? 'border-[#962a2a]' : 'border-[#544e49]'} shadow-lg`}
                  style={{
                    backgroundImage: PIRATE_STEEL_PLANK_BG,
                    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.14), 0 4px 10px rgba(0,0,0,0.7)'
                  }}
                >
                  <PirateCornerRivets size={3.5} inset={2.5} />
                  <div className={`font-esports font-black text-[9.5px] uppercase pt-1 pb-0.5 tracking-wider border-b ${
                    stat.accent ? 'border-[#8f2222] text-[#ff736a]' : 'border-[#403b37] text-[#ded8ce]'
                  }`}>
                    {stat.label}
                  </div>
                  <div className={`font-esports font-black text-[26px] py-1 tabular-nums leading-none ${
                    stat.accent ? 'text-white drop-shadow-[0_0_8px_rgba(232,67,58,0.45)]' : 'text-white'
                  }`}>
                    {stat.val}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* RIGHT: 2ND - 12TH Riveted Wrought-Iron & Crimson Plank Table */}
          <div className={`flex flex-col ${obsCompact ? 'h-full min-h-0' : ''}`}>
            {/* Riveted Steel & Crimson Top Header Bar */}
            <div
              className={`relative flex items-center rounded-xs border border-[#615a53] px-2.5 shadow-lg flex-shrink-0 ${obsCompact ? 'h-[26px] mb-1' : 'h-[30px] mb-1.5'}`}
              style={{
                backgroundImage: PIRATE_STEEL_PLANK_BG,
                borderTop: '2px solid #962222',
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.14), 0 4px 12px rgba(0,0,0,0.7)'
              }}
            >
              <PirateCornerRivets size={4} inset={3} />
              <div className="w-[46px] flex items-center justify-center flex-shrink-0">
                <PirateCutlassesSvg className="w-4 h-3.5 opacity-85" />
              </div>
              <div className="flex-1 min-w-0 font-esports font-black text-[11px] uppercase tracking-wider text-[#f0ebe1] pl-1 flex items-center justify-between pr-2">
                <span>TEAM</span>
                <PirateCutlassesSvg className="w-4 h-3.5 opacity-75" />
              </div>
              <div className={`${statSectionWidth} flex-shrink-0 grid ${statGridCols} gap-1 items-center text-center text-[10px] font-esports font-black uppercase tracking-wider`}>
                {showBooyahsCol && <span className="whitespace-nowrap text-[#f5b461]">TOTAL BOOYAHS</span>}
                <span className="text-[#f0ebe1]">ELIMS</span>
                <span className="text-[#ded8ce]">PLACE</span>
                <span className="text-[#ff594f]">TOTAL</span>
              </div>
            </div>

            {/* Rows 2nd..12th */}
            <div className={obsCompact ? 'flex-1 flex flex-col justify-between gap-[3.5px] min-h-0' : 'space-y-1.5'}>
              {rest.length === 0 ? (
                <div className="p-8 text-center rounded border border-[#544e49] bg-[#161311]/95 text-[#d6cfc5] font-bold text-sm">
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
                      className={`jolly-poster-row relative flex items-center rounded-xs border border-[#524c47] px-2.5 overflow-hidden ${
                        obsCompact ? 'flex-1 min-h-0 max-h-[38px]' : 'h-[42px]'
                      }`}
                      style={{
                        backgroundImage: PIRATE_STEEL_PLANK_BG,
                        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.12), inset 0 -1px 0 rgba(0,0,0,0.85), 0 3px 8px rgba(0,0,0,0.65)'
                      }}
                    >
                      <PirateCornerRivets size={3.5} inset={3} />

                      {/* Rank Number */}
                      <div className="w-[46px] flex-shrink-0 font-esports font-black italic text-base text-[#e6e0d6] text-center border-r border-white/10 pr-1.5 tabular-nums">
                        {getOrdinal(rankNum)}
                      </div>

                      {/* Identity: Dot + Logo + Team Name */}
                      <div className="flex-1 min-w-0 px-2.5 flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full flex-shrink-0 ring-1 ring-white/30"
                          style={{ backgroundColor: team.color || '#d63333' }}
                        />
                        {logoUrl ? (
                          <img
                            src={logoUrl}
                            alt={team.name}
                            className={`${obsCompact ? 'w-6 h-6' : 'w-7 h-7'} object-contain flex-shrink-0 drop-shadow`}
                            onError={(e) => { e.currentTarget.style.display = 'none'; }}
                          />
                        ) : (
                          <span className={`${obsCompact ? 'w-6 h-6 text-[10px]' : 'w-7 h-7 text-xs'} rounded-xs bg-[#26211f] border border-[#5e5750] flex items-center justify-center font-esports font-black text-[#f5b461] flex-shrink-0`}>
                            {(team.clanTag || '?').slice(0, 3)}
                          </span>
                        )}
                        {team.clanTag && String(team.clanTag).trim().toUpperCase() !== String(team.name || '').trim().toUpperCase() && (
                          <span className="text-[11px] font-mono font-bold text-[#c7beb4] truncate max-w-[44px] flex-shrink-0">
                            {team.clanTag}
                          </span>
                        )}
                        <span className={`font-esports font-black uppercase tracking-wide text-[#F5F2EC] truncate ${obsCompact ? 'text-lg leading-none' : 'text-xl leading-none'}`}>
                          {team.name}
                        </span>
                      </div>

                      {/* Stat Strip with Crimson Separators */}
                      <div className={`${statSectionWidth} flex-shrink-0 grid ${statGridCols} gap-1 items-center tabular-nums`}>
                        {showBooyahsCol && (
                          <div className="flex items-center justify-center h-full">
                            {booyahCount > 0 ? (
                              <span
                                className="inline-flex items-center justify-center gap-1 px-2 py-0.5 rounded-xs bg-[#f3d06b]/15 border border-[#e2bd5d]/60 text-[#f3d06b] font-esports font-black text-sm leading-none"
                                title={`${booyahCount} Booyah Win${booyahCount === 1 ? '' : 's'}`}
                              >
                                <PirateCrownIcon className="w-3.5 h-3.5 flex-shrink-0" />
                                <span>×{booyahCount}</span>
                              </span>
                            ) : null}
                          </div>
                        )}

                        <div className={`font-esports font-black text-lg text-center text-[#F5F2EC] ${showBooyahsCol ? 'border-l border-[#9c2424]/75' : ''}`}>
                          {elims}
                        </div>

                        <div className="font-esports font-black text-lg text-center text-[#dcd6cc] border-l border-[#9c2424]/75">
                          {place}
                        </div>

                        <div className="font-esports font-black text-xl text-center text-[#ff4d43] border-l border-[#9c2424]/85 drop-shadow-[0_0_8px_rgba(255,77,67,0.35)]">
                          {total}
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

