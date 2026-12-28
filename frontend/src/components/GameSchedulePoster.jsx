import React from 'react';
import { resolveStandingsLogo } from '../utils/authApi';
import {
  resolveTournamentBrand,
  resolveTournamentLogoUrl,
  resolveTournamentSubtitle
} from '../utils/tournamentMeta';
import HyperStreetSchedulePoster from './HyperStreetSchedulePoster';
import SamuraiSchedulePoster from './SamuraiSchedulePoster';
import JollyRogerSchedulePoster from './JollyRogerSchedulePoster';
import ElectricVoltScheduleAndStartPoster from './ElectricVoltScheduleAndStartPoster';
import ValkyrieAeroScheduleAndStartPoster from './ValkyrieAeroScheduleAndStartPoster';
import FrostIceGameSchedule from './FrostIceGameSchedule';

function resolveYoutubeEmbed(rawUrl) {
  if (!rawUrl) return '';
  try {
    const u = new URL(String(rawUrl).trim());
    let videoId = '';
    if (u.hostname.includes('youtu.be')) {
      videoId = u.pathname.replace(/^\/+/, '').split('/')[0];
    } else if (u.pathname.startsWith('/shorts/')) {
      videoId = u.pathname.split('/')[2] || '';
    } else if (u.pathname.startsWith('/embed/')) {
      videoId = u.pathname.split('/')[2] || '';
    } else {
      videoId = u.searchParams.get('v') || '';
    }
    if (!videoId) return '';
    return `https://www.youtube.com/embed/${encodeURIComponent(videoId)}?autoplay=1&mute=1&loop=1&playlist=${encodeURIComponent(videoId)}&controls=0&rel=0`;
  } catch {
    return '';
  }
}

function isImagePath(url) {
  return /\.(png|jpe?g|webp|gif|svg|avif)(\?.*)?$/i.test(String(url || '').trim());
}

function resolveMediaUrl(raw) {
  if (!raw) return '';
  const s = String(raw).trim();
  if (!s) return '';
  if (/^(?:https?:|data:|blob:)/i.test(s) || s.startsWith('/uploads/') || s.startsWith('/api/')) return s;
  return `/api/roster/logo?file=${encodeURIComponent(s)}`;
}

export default function GameSchedulePoster({
  header = {},
  highlightConfig = {},
  fixtures = [],
  obsMode = false,
  designPresetId = '',
  tournamentDetails = null
}) {
  const resolvedBrand = resolveTournamentBrand(header, tournamentDetails);
  const resolvedLogo = resolveTournamentLogoUrl(header, tournamentDetails);
  const resolvedSubtitle = header?.subtitle || resolveTournamentSubtitle(header, tournamentDetails);
  const resolvedHeader = {
    ...header,
    brand: resolvedBrand,
    logo: resolvedLogo,
    subtitle: resolvedSubtitle
  };
  const docDesign = typeof document !== 'undefined' ? (document.documentElement?.getAttribute('data-design') || '') : '';
  const activeDesign = String(designPresetId || docDesign || '').trim();
  if (activeDesign === 'electric-volt') {
    return (
      <ElectricVoltScheduleAndStartPoster
        variant="schedule"
        header={resolvedHeader}
        highlightConfig={highlightConfig}
        fixtures={fixtures}
        obsMode={obsMode}
      />
    );
  }
  if (activeDesign === 'valkyrie-aero') {
    return (
      <ValkyrieAeroScheduleAndStartPoster
        variant="schedule"
        header={resolvedHeader}
        highlightConfig={highlightConfig}
        fixtures={fixtures}
        obsMode={obsMode}
      />
    );
  }
  if (activeDesign === 'theme-4-frost') {
    return (
      <FrostIceGameSchedule
        header={resolvedHeader}
        highlightConfig={highlightConfig}
        fixtures={fixtures}
        obsMode={obsMode}
      />
    );
  }
  if (activeDesign === 'jolly-roger') {
    return (
      <JollyRogerSchedulePoster
        header={resolvedHeader}
        highlightConfig={highlightConfig}
        fixtures={fixtures}
        obsMode={obsMode}
      />
    );
  }
  if (activeDesign === 'hyper-street') {
    return (
      <HyperStreetSchedulePoster
        header={resolvedHeader}
        highlightConfig={highlightConfig}
        fixtures={fixtures}
        obsMode={obsMode}
      />
    );
  }
  if (activeDesign === 'samurai') {
    return (
      <SamuraiSchedulePoster
        header={resolvedHeader}
        highlightConfig={highlightConfig}
        fixtures={fixtures}
        obsMode={obsMode}
      />
    );
  }
  const mode = highlightConfig.mode || 'url';
  const isTransparentCenter = mode === 'transparent';
  const youtubeEmbed = mode === 'youtube'
    ? resolveYoutubeEmbed(highlightConfig.youtubeUrl || highlightConfig.url)
    : '';

  const activeMediaSrc = mode === 'local_file'
    ? resolveMediaUrl(highlightConfig.localFileUrl)
    : mode === 'image'
      ? resolveMediaUrl(highlightConfig.imageUrl || highlightConfig.url)
      : resolveMediaUrl(highlightConfig.url);

  const slots = Array.isArray(fixtures) ? fixtures : [];
  const gridColsClass =
    slots.length <= 2
      ? 'grid-cols-1 sm:grid-cols-2'
      : slots.length <= 4
        ? 'grid-cols-2 md:grid-cols-4'
        : slots.length <= 6
          ? 'grid-cols-2 sm:grid-cols-3 xl:grid-cols-6'
          : 'grid-cols-2 sm:grid-cols-4 xl:grid-cols-6';

  const obsCols = Math.min(6, Math.max(1, slots.length));

  return (
    <div
      className={`sched-stage relative overflow-hidden rounded-lg border border-purple-500/70 text-white shadow-[0_0_55px_rgba(91,33,182,0.45)] select-none box-border ${
        obsMode ? 'w-[1085px] h-[610px] flex flex-col' : 'w-full'
      } bg-[#120628]`}
      style={
        obsMode && isTransparentCenter
          ? undefined
          : {
              backgroundImage:
                'radial-gradient(circle at 20% 25%, rgba(139,92,246,0.22) 0%, transparent 45%), radial-gradient(circle at 85% 65%, rgba(236,72,153,0.16) 0%, transparent 45%), linear-gradient(135deg, #0d0521 0%, #1d0c41 55%, #0b041a 100%)'
            }
      }
    >
      <div className={`relative z-10 ${obsMode ? 'p-3.5 flex-1 flex flex-col justify-between gap-2.5 min-h-0' : 'p-4 md:p-5 space-y-4'}`}>
        {/* Top Broadcast Header */}
        <div className={`flex flex-wrap items-center justify-between gap-4 border-b border-purple-600/40 relative flex-shrink-0 ${obsMode ? 'pb-2' : 'pb-3'}`}>
          <div className="flex items-center gap-3">
            {/* Tournament Logo or Lightning Crest */}
            <div className={`${obsMode ? 'w-9 h-9' : 'w-11 h-11'} rounded-full bg-gradient-to-br from-[#F6C33B] to-[#d97706] p-[2px] shadow-[0_0_16px_rgba(246,195,59,0.5)] flex-shrink-0`}>
              <div className="w-full h-full rounded-full bg-[#190a36] flex items-center justify-center overflow-hidden">
                {resolvedLogo ? (
                  <img src={resolvedLogo} alt={resolvedBrand || 'Logo'} className="w-full h-full object-contain p-0.5" />
                ) : (
                  <svg className={`${obsMode ? 'w-5 h-5' : 'w-6 h-6'} text-[#F6C33B]`} viewBox="0 0 24 24" fill="currentColor">
                    <path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z" />
                  </svg>
                )}
              </div>
            </div>
            <div>
              <h2
                className={`sched-title font-esports font-black italic uppercase tracking-wider leading-none ${obsMode ? 'text-3xl' : 'text-3xl sm:text-4xl'}`}
                style={{
                  background: 'linear-gradient(180deg, #FFF7CC 0%, #F6C33B 65%, #D97706 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent'
                }}
              >
                {resolvedHeader.title || 'GAME SCHEDULE'}
              </h2>
              {(resolvedBrand || resolvedSubtitle) && (
                <p className="text-[11px] font-mono font-bold uppercase tracking-widest text-purple-200 mt-0.5">
                  {resolvedBrand}
                  {resolvedBrand && resolvedSubtitle ? <span className="text-[#ff2e79] mx-1">|</span> : null}
                  {resolvedSubtitle}
                </p>
              )}
            </div>
          </div>

          {/* Neon Accent Speed Lines */}
          <div className="hidden sm:flex items-center gap-2">
            <div className="h-[3px] w-28 bg-gradient-to-r from-[#5BE2FF] via-[#a855f7] to-[#F6C33B] rounded-full" />
            <div className="h-[3px] w-14 bg-[#ff2e79] rounded-full" />
          </div>
        </div>

        {/* Center Highlight Clip Display Stage */}
        <div
          className={`relative w-full ${obsMode ? 'h-[288px] flex-shrink-0' : 'aspect-video max-h-[360px]'} rounded-md overflow-hidden border ${
            isTransparentCenter
              ? 'border-dashed border-cyan-400/60 bg-transparent'
              : 'border-purple-600/70 bg-[#090414]'
          } flex items-center justify-center`}
        >
          {isTransparentCenter ? (
            obsMode ? null : (
              <div className="text-center p-6 space-y-1">
                <div className="font-esports font-black text-2xl uppercase text-cyan-300 tracking-wider">
                  TRANSPARENT OBS WINDOW CUTOUT
                </div>
                <p className="text-xs text-purple-300/80">
                  Keep your local MP4 / replay source underneath this Browser Source in OBS Studio.
                </p>
              </div>
            )
          ) : mode === 'youtube' ? (
            youtubeEmbed ? (
              <iframe
                src={youtubeEmbed}
                title="After-Match Highlights"
                className="w-full h-full border-0"
                allow="autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
              />
            ) : (
              <div className="text-center p-4 text-xs text-purple-300">
                Paste a valid YouTube / Shorts / Embed URL in Highlights Config to preview here.
              </div>
            )
          ) : activeMediaSrc ? (
            mode === 'image' || isImagePath(activeMediaSrc) ? (
              <img
                src={activeMediaSrc}
                alt="After-Match Highlights"
                className="w-full h-full object-cover"
              />
            ) : (
              <video
                key={activeMediaSrc}
                src={activeMediaSrc}
                autoPlay
                muted
                loop
                playsInline
                className="w-full h-full object-cover"
              />
            )
          ) : (
            <div className="text-center p-6 space-y-1">
              <div className="font-esports font-black text-2xl uppercase tracking-wider text-purple-200/80">
                AFTER-MATCH HIGHLIGHTS DISPLAY STAGE
              </div>
              <p className="text-xs text-purple-400">
                Configure a Video URL, YouTube clip, Local File upload, Image, or Transparent OBS window on the left.
              </p>
            </div>
          )}
        </div>

        {/* Pink Divider Accent */}
        <div className="sched-divider h-[2px] w-full flex-shrink-0 bg-gradient-to-r from-[#ff2e79] via-purple-500/70 to-transparent" />

        {/* Bottom Match Fixtures Row */}
        <div
          className={`grid ${obsMode ? 'gap-2.5 flex-1 min-h-0' : `${gridColsClass} gap-3`}`}
          style={obsMode ? { gridTemplateColumns: `repeat(${obsCols}, minmax(0, 1fr))` } : undefined}
        >
          {slots.map((slot) => {
            const isCompleted = slot.status === 'Completed (Winner)';
            const isNextUp = slot.status === 'Next Up';
            const isLive = slot.status === 'Live';
            const winnerLogo = resolveStandingsLogo(slot.winnerLogo);
            const mapPhoto = resolveMediaUrl(slot.mapPhoto);

            return (
              <div
                key={slot.id || slot.matchNumber}
                className={`sched-card relative rounded-sm overflow-hidden flex flex-col justify-between ${obsMode ? 'h-full min-h-0' : 'min-h-[205px]'} border transition ${
                  isNextUp
                    ? 'border-2 border-[#F6C33B] shadow-[0_0_22px_rgba(246,195,59,0.45)]'
                    : isLive
                      ? 'border-2 border-red-500 shadow-[0_0_22px_rgba(239,68,68,0.45)]'
                      : 'border-purple-600/50'
                }`}
                style={{
                  backgroundColor: '#14082c',
                  backgroundImage: isNextUp
                    ? 'linear-gradient(170deg, #0f3f4a 0%, #3b0764 72%, #14062b 100%)'
                    : 'linear-gradient(170deg, #25104b 0%, #14082c 55%, #4c1d95 100%)'
                }}
              >
                {/* Optional Map Background Photo */}
                {mapPhoto && (
                  <img
                    src={mapPhoto}
                    alt={slot.mapName}
                    className="absolute inset-0 w-full h-full object-cover opacity-90 pointer-events-none"
                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#0b041c]/85 via-transparent to-[#0b041c]/25 pointer-events-none" />

                {/* Top Badge (NEXT UP / LIVE / WATERMARK) */}
                <div className="relative z-10 p-2 flex items-start justify-end min-h-[28px]">
                  {isNextUp && (
                    <span
                      className="px-2 py-0.5 bg-[#ff2e79] text-white font-esports font-black italic text-[10px] uppercase tracking-wider shadow"
                      style={{ transform: 'skewX(-12deg)' }}
                    >
                      NEXT UP
                    </span>
                  )}
                  {isLive && (
                    <span className="px-2 py-0.5 rounded bg-red-600 text-white font-esports font-black text-[10px] uppercase animate-pulse shadow">
                      LIVE NOW
                    </span>
                  )}
                </div>

                {/* Card Center Content: Winner Emblem or Scheduled State */}
                <div className={`relative z-10 px-2 flex-1 flex flex-col items-center justify-center text-center gap-1 min-h-0 ${obsMode ? 'py-1' : 'py-2'}`}>
                  {isCompleted ? (
                    <>
                      <div className={`${obsMode ? 'w-14 h-14' : 'w-20 h-20'} flex items-center justify-center`}>
                        {winnerLogo ? (
                          <img
                            src={winnerLogo}
                            alt={slot.winnerName || slot.winnerTag || 'Winner'}
                            className="w-full h-full object-contain drop-shadow-[0_4px_12px_rgba(0,0,0,0.9)]"
                            onError={(e) => { e.currentTarget.style.display = 'none'; }}
                          />
                        ) : (
                          <span className="font-esports font-black text-2xl text-[#F6C33B] drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
                            {(slot.winnerTag || slot.winnerName || 'WIN').slice(0, 4)}
                          </span>
                        )}
                      </div>

                      <div className="px-2.5 py-0.5 rounded bg-[#090414] font-esports font-black text-base uppercase tracking-wide text-white leading-tight line-clamp-1 drop-shadow">
                        {[
                          slot.winnerRegion && slot.winnerRegion.toUpperCase() !== (slot.winnerName || slot.winnerTag || '').toUpperCase()
                            ? slot.winnerRegion
                            : '',
                          slot.winnerName || slot.winnerTag || 'WINNER TBD'
                        ].filter(Boolean).join(' • ')}
                      </div>
                    </>
                  ) : (
                    <div className="text-center space-y-1">
                      <span className="inline-block px-2 py-0.5 rounded bg-[#090414] border border-purple-600/70 text-[10px] font-mono font-bold text-cyan-200">
                        {slot.startTime || 'TBD'}
                      </span>
                    </div>
                  )}
                </div>

                {/* Bottom Map Strip + Gold GAME X Ribbon */}
                <div className="relative z-10 px-2 pb-2 pt-1 space-y-1">
                  <div
                    className={`w-full text-center font-esports font-black uppercase tracking-wider text-xs py-0.5 rounded-xs ${
                      isNextUp
                        ? 'bg-[#ff2e79] text-white'
                        : 'bg-[#110824] text-purple-100 border border-purple-700/70'
                    }`}
                  >
                    {slot.mapName || 'BERMUDA'}
                  </div>
                  <div className="sched-badge-game w-full text-center bg-gradient-to-r from-[#ffd84d] to-[#F6C33B] text-[#1f1200] font-esports font-black italic text-sm uppercase tracking-wider py-0.5 rounded-xs shadow">
                    {slot.label || `GAME ${slot.matchNumber}`}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
