import React, { useEffect, useMemo, useRef, useState } from 'react';
import { resolveStandingsLogo } from '../utils/authApi';
import { resolveBroadcastSlateTheme } from '../utils/broadcastThemes';
import {
  resolveTournamentBrand,
  resolveTournamentGroup,
  resolveTournamentLogoUrl,
  resolveTournamentSubtitle
} from '../utils/tournamentMeta';
import {
  BoundaryCometBox,
  BroadcastBackdropCanvas,
  BroadcastHudRules,
  CornerReticles
} from './BroadcastStageAtmosphere';
import ElectricVoltTeamsPlaying from './ElectricVoltTeamsPlaying';
import ValkyrieAeroTeamsPlaying from './ValkyrieAeroTeamsPlaying';
import FrostIceTeamsPlaying from './FrostIceTeamsPlaying';
import JollyRogerTeamsPlaying from './JollyRogerTeamsPlaying';

/**
 * All Teams / "TEAMS PLAYING" (Image 3 layout) across ALL 10 designs.
 * 4x3 slanted parallelogram grid left-aligned across the diagonal-slash stage,
 * displaying all 12 tournament team logos & names cleanly.
 */
export default function AllTeamsPanel({
  teams = [],
  tournament = null,
  obsMode = false,
  designPresetId = '',
  titleFirst = 'TEAMS',
  titleSecond = 'PLAYING'
}) {
  const theme = resolveBroadcastSlateTheme(designPresetId);
  const cd = theme.casterDesk || {};
  const previewWrapRef = useRef(null);
  const [previewScale, setPreviewScale] = useState(0.65);

  useEffect(() => {
    if (obsMode || !previewWrapRef.current) return undefined;
    const el = previewWrapRef.current;
    const update = () => {
      const w = el.clientWidth;
      if (w > 0) setPreviewScale(Math.min(1, w / 1085));
    };
    update();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(update);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [obsMode]);

  const orderedTeams = useMemo(() => {
    const cumRows = tournament?.leaderboard?.cumulativeStandings || [];
    const src = Array.isArray(teams) && teams.length > 0 ? teams : cumRows;
    const sorted = [...src].sort((a, b) => {
      const ia = a.slotIndex ?? a.defaultRank ?? a.rank ?? 99;
      const ib = b.slotIndex ?? b.defaultRank ?? b.rank ?? 99;
      return ia - ib;
    });
    return Array.from({ length: 12 }, (_, idx) => {
      const t = sorted[idx];
      if (!t) {
        return {
          key: `slot-${idx + 1}`,
          slotNum: idx + 1,
          name: `TEAM ${idx + 1}`,
          clanTag: `T${idx + 1}`,
          logo: '',
          color: '#64748b'
        };
      }
      return {
        key: t.id || t.colorName || `slot-${idx + 1}`,
        slotNum: idx + 1,
        name: String(t.name || t.clanTag || `TEAM ${idx + 1}`).toUpperCase(),
        clanTag: String(t.clanTag || t.name || `T${idx + 1}`).toUpperCase().slice(0, 4),
        logo: resolveStandingsLogo(t.logo),
        color: t.color || theme.accent
      };
    });
  }, [teams, tournament, theme.accent]);

  const details = tournament?.tournamentDetails || null;
  const brandTitle = resolveTournamentBrand(
    tournament?.schedule?.header || tournament?.leaderboard?.header || {},
    details
  ).toUpperCase();
  const tourneyLogo = resolveTournamentLogoUrl({}, details);
  const tourneySub = resolveTournamentSubtitle(tournament?.schedule?.header || {}, details).toUpperCase();
  const tourneyGroup = resolveTournamentGroup(tournament?.leaderboard?.header || {}, details).toUpperCase();

  const cometEnd = cd.cometStops?.[2] || '#ffe8ad';

  if (theme.id === 'electric-volt') {
    const evStage = (
      <ElectricVoltTeamsPlaying
        orderedTeams={orderedTeams}
        tournament={tournament}
        obsMode={obsMode}
        titleFirst={titleFirst}
        titleSecond={titleSecond}
      />
    );
    if (obsMode) return evStage;
    return (
      <div
        ref={previewWrapRef}
        className="relative w-full overflow-hidden rounded-md border border-[#FFE500]/50 bg-[#141418]"
        style={{ aspectRatio: '16 / 9' }}
      >
        <div
          className="absolute top-0 left-0 origin-top-left"
          style={{ width: '1920px', height: '1080px', transform: `scale(${(previewScale * 1085) / 1920})` }}
        >
          {evStage}
        </div>
      </div>
    );
  }

  if (theme.id === 'valkyrie-aero') {
    const vaStage = (
      <ValkyrieAeroTeamsPlaying
        orderedTeams={orderedTeams}
        tournament={tournament}
        obsMode={obsMode}
        titleFirst={titleFirst}
        titleSecond={titleSecond}
      />
    );
    if (obsMode) return vaStage;
    return (
      <div
        ref={previewWrapRef}
        className="relative w-full overflow-hidden rounded-md border border-[#ff2a4b]/50 bg-[#080a0f]"
        style={{ aspectRatio: '16 / 9' }}
      >
        <div
          className="absolute top-0 left-0 origin-top-left"
          style={{ width: '1920px', height: '1080px', transform: `scale(${(previewScale * 1085) / 1920})` }}
        >
          {vaStage}
        </div>
      </div>
    );
  }

  if (theme.id === 'theme-4-frost') {
    const frStage = (
      <FrostIceTeamsPlaying
        orderedTeams={orderedTeams}
        tournament={tournament}
        obsMode={obsMode}
        titleFirst={titleFirst}
        titleSecond={titleSecond}
      />
    );
    if (obsMode) return frStage;
    return (
      <div
        ref={previewWrapRef}
        className="relative w-full overflow-hidden rounded-md border border-[#0096C7]/60 bg-[#EBF8FF]"
        style={{ aspectRatio: '16 / 9' }}
      >
        <div
          className="absolute top-0 left-0 origin-top-left"
          style={{ width: '1920px', height: '1080px', transform: `scale(${(previewScale * 1085) / 1920})` }}
        >
          {frStage}
        </div>
      </div>
    );
  }

  if (theme.id === 'jolly-roger') {
    const jrStage = (
      <JollyRogerTeamsPlaying
        orderedTeams={orderedTeams}
        tournament={tournament}
        obsMode={obsMode}
        titleFirst={titleFirst}
        titleSecond={titleSecond}
      />
    );
    if (obsMode) return jrStage;
    return (
      <div
        ref={previewWrapRef}
        className="relative w-full overflow-hidden rounded-md border border-[#7C756D]/60 bg-[#181412]"
        style={{ aspectRatio: '16 / 9' }}
      >
        <div
          className="absolute top-0 left-0 origin-top-left"
          style={{ width: '1920px', height: '1080px', transform: `scale(${(previewScale * 1085) / 1920})` }}
        >
          {jrStage}
        </div>
      </div>
    );
  }

  const stage = (
    <div
      data-design={theme.id}
      className="relative w-[1085px] h-[610px] overflow-hidden select-none box-border"
      style={{
        backgroundColor: cd.bgVoid || '#07020f',
        fontFamily: theme.fontBody
      }}
    >
      {/* Caster-Window Animated Backdrop: Arena Bands, Drifting Grid, Beams, 60fps Particles & Vignette */}
      <BroadcastBackdropCanvas theme={theme} />

      {/* HUD Top & Bottom Hairline Rules */}
      <BroadcastHudRules theme={theme} insetX={28} insetY={18} />

      {/* Perimeter Framing Bezel with Pulsing Corner Reticles & Racing Boundary Comet */}
      <div
        className="absolute pointer-events-none z-20"
        style={{
          left: '18px',
          top: '18px',
          width: '1049px',
          height: '574px',
          border: `1.5px solid ${cd.frameBorderColor || theme.frameBorder}`
        }}
      >
        <CornerReticles color={cometEnd} size={22} inset={10} />
        <BoundaryCometBox width={1049} height={574} theme={theme} pad={8} dashLen={280} durationSec={6.4} />
      </div>

      {/* Top-Left Shimmer Title "TEAMS PLAYING" */}
      <header className="absolute top-[64px] left-[54px] z-20 flex items-center gap-4">
        <div
          className="h-[2px] w-[42px] flex-shrink-0"
          style={{ background: `linear-gradient(90deg, transparent, ${theme.accent})` }}
        />
        <h1
          className="text-[42px] font-black italic uppercase tracking-[0.05em] leading-none"
          style={{
            fontFamily: theme.fontDisplay,
            filter: 'drop-shadow(0 4px 14px rgba(0,0,0,0.62))'
          }}
        >
          <span
            style={{
              backgroundImage: cd.shimmerLeft || 'linear-gradient(110deg, #ffffff 30%, #ffe9b8 50%, #ffffff 70%)',
              backgroundSize: '240% 100%',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              animation: 'cdTitleShimmer 6s linear infinite'
            }}
          >
            {titleFirst}
          </span>{' '}
          <span
            style={{
              backgroundImage: cd.shimmerRight || 'linear-gradient(110deg, #d89632 25%, #fff5d1 50%, #e5a846 75%)',
              backgroundSize: '240% 100%',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              animation: 'cdTitleShimmer 6s linear infinite'
            }}
          >
            {titleSecond}
          </span>
        </h1>
        <div
          className="h-[2px] w-[96px] flex-shrink-0"
          style={{ background: `linear-gradient(90deg, ${theme.accent}, transparent)` }}
        />
      </header>

      {/* Pulsing Backlight Aura Halo Behind 4x3 Team Roster Grid */}
      <div
        className="absolute left-[42px] top-[134px] w-[754px] h-[422px] rounded-xl pointer-events-none z-10"
        style={{
          background: `radial-gradient(ellipse at 50% 50%, ${cd.auraA || theme.frameGlow} 0%, ${cd.auraB || 'transparent'} 58%, transparent 80%)`,
          filter: 'blur(26px)',
          animation: 'cdAuraPulse 4.8s ease-in-out infinite alternate'
        }}
      />

      {/* 4x3 Slanted Parallelogram Team Grid */}
      <div className="absolute left-[56px] top-[146px] w-[726px] grid grid-cols-4 gap-x-4 gap-y-4 z-20">
        {orderedTeams.map((team, idx) => (
          <div
            key={team.key}
            className="relative h-[122px] flex flex-col items-center justify-between py-2.5 px-2.5 overflow-hidden transition-transform"
            style={{
              backgroundColor: theme.cardBg,
              transform: 'skewX(-10deg)',
              border: `1.5px solid ${cd.frameBorderColor || 'rgba(255,255,255,0.65)'}`,
              boxShadow: `6px 8px 0px ${theme.cardShadow}, 0 0 14px ${theme.frameGlow}`
            }}
          >
            {/* Staggered Diagonal Light Sheen Sweep Across Cards */}
            <div
              className="absolute inset-y-0 left-0 w-[45%] pointer-events-none"
              style={{
                background: 'linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.34), transparent)',
                animation: `cdFrameSheen 7.5s ease-in-out ${(idx % 4) * 0.45}s infinite`
              }}
            />
            {/* Team Slot Color Accent Bar along top */}
            <span
              className="absolute top-0 left-0 right-0 h-[4px]"
              style={{ backgroundColor: team.color }}
            />

            {/* Counter-skewed inner content so logos & typography remain crisp upright */}
            <div
              className="w-full h-full flex flex-col items-center justify-between"
              style={{ transform: 'skewX(10deg)' }}
            >
              <div className="w-full flex items-center justify-between px-0.5">
                <span
                  className="text-[9.5px] font-bold font-mono leading-none opacity-55"
                  style={{ color: theme.cardText }}
                >
                  #{String(team.slotNum).padStart(2, '0')}
                </span>
                <span
                  className="w-2.5 h-2.5 rounded-full flex-shrink-0 border border-black/20"
                  style={{ backgroundColor: team.color }}
                />
              </div>

              <div className="flex-1 w-full flex items-center justify-center min-h-0 py-0.5">
                {team.logo ? (
                  <img
                    src={team.logo}
                    alt={team.name}
                    draggable={false}
                    className="max-h-[62px] max-w-[114px] w-auto h-auto object-contain select-none"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                      const fb = e.currentTarget.nextElementSibling;
                      if (fb) fb.style.display = 'flex';
                    }}
                  />
                ) : null}
                <div
                  className="items-center justify-center w-14 h-12 rounded font-black text-lg tracking-wider"
                  style={{
                    display: team.logo ? 'none' : 'flex',
                    backgroundColor: team.color,
                    color: '#ffffff',
                    fontFamily: theme.fontDisplay
                  }}
                >
                  {team.clanTag}
                </div>
              </div>

              <div
                className="w-full text-center text-[13px] font-black uppercase tracking-wider leading-none truncate"
                style={{ color: theme.cardText, fontFamily: theme.fontBody }}
                title={team.name}
              >
                {team.name}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Right Open Brand Column (mirrors Image 3 asymmetrical slash composition) */}
      <aside className="absolute right-[42px] top-[185px] w-[220px] flex flex-col items-end text-right gap-3 z-20 pointer-events-none">
        {tourneyLogo && (
          <img
            src={tourneyLogo}
            alt={brandTitle || 'Tournament Logo'}
            className="w-20 h-20 object-contain drop-shadow-[0_6px_16px_rgba(0,0,0,0.45)]"
          />
        )}
        <span
          className="px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em]"
          style={{
            backgroundColor: theme.badgeBg,
            color: theme.badgeText,
            transform: 'skewX(-10deg)',
            borderLeft: `3px solid ${theme.accent}`,
            fontFamily: theme.fontMono
          }}
        >
          12 SQUADS
        </span>
        {brandTitle && (
          <div
            className="text-[28px] font-black italic uppercase leading-[1.02] tracking-wide"
            style={{
              color: theme.titlePrimary,
              fontFamily: theme.fontDisplay,
              textShadow: '0 4px 16px rgba(0,0,0,0.32)'
            }}
          >
            {brandTitle}
          </div>
        )}
        {(tourneySub || tourneyGroup) && (
          <div
            className="text-[11px] font-bold uppercase tracking-[0.16em]"
            style={{ color: cd.subtitleColor || theme.accent, fontFamily: theme.fontMono }}
          >
            {[tourneySub, tourneyGroup].filter(Boolean).join(' • ')}
          </div>
        )}
        <div
          className="h-[3px] w-24 opacity-80"
          style={{ backgroundColor: theme.accent }}
        />
        <div
          className="text-[11px] font-bold uppercase tracking-[0.22em] opacity-80"
          style={{ color: cd.watermarkColor || theme.titlePrimary, fontFamily: theme.fontMono }}
        >
          {theme.label}
        </div>
      </aside>
    </div>
  );

  if (obsMode) return stage;

  return (
    <div
      ref={previewWrapRef}
      className="relative w-full overflow-hidden rounded-md border border-purple-700/60 bg-black/50 shadow-2xl"
      style={{ aspectRatio: '1085 / 610' }}
    >
      <div
        className="absolute top-0 left-0 origin-top-left"
        style={{ width: '1085px', height: '610px', transform: `scale(${previewScale})` }}
      >
        {stage}
      </div>
    </div>
  );
}

