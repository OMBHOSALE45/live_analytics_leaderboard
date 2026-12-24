import React from 'react';
import { resolveStandingsLogo } from '../utils/authApi';
import { getTournamentInitials } from '../utils/tournamentMeta';
import {
  SAMURAI_SEIGAIHA_CRIMSON_BG,
  SAMURAI_WASHI_GRAIN_BG,
  SamuraiCornerFiligree,
  SamuraiHexShield
} from './SamuraiArt';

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

/**
 * Samurai Shogunate Match Schedule poster rendering the full 3D illustrated Torii landscape,
 * carved temple header lintel, notched gold filigree fixture cards, and true alpha OBS center cutout.
 */
export default function SamuraiSchedulePoster({
  header = {},
  highlightConfig = {},
  fixtures = [],
  obsMode = false
}) {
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
  const hasTwoFixtureRows = slots.length > 6;
  const gridColsClass =
    slots.length <= 2
      ? 'grid-cols-1 sm:grid-cols-2'
      : slots.length <= 4
        ? 'grid-cols-2 md:grid-cols-4'
        : 'grid-cols-2 sm:grid-cols-3 xl:grid-cols-6';
  const obsCols = Math.min(6, Math.max(1, slots.length));

  const focusFixture = slots.find((f) => f.status === 'Live')
    || slots.find((f) => f.status === 'Next Up')
    || slots[0]
    || null;

  const stageHeightClass = obsMode
    ? (hasTwoFixtureRows ? 'h-[246px] flex-shrink-0' : 'h-[296px] flex-shrink-0')
    : 'aspect-video max-h-[360px]';

  // Exact cutout bounds in 1085x610 when OBS transparent center replay is active
  const holeTop = 94;
  const holeHeight = hasTwoFixtureRows ? 246 : 296;

  return (
    <div
      className={`samurai-sched-stage relative overflow-hidden rounded-lg border-2 border-[#c89b3c] text-[#1a1210] shadow-[0_14px_45px_rgba(24,14,10,0.65)] select-none box-border ${
        obsMode ? 'w-[1085px] h-[610px] flex flex-col' : 'w-full'
      } ${obsMode && isTransparentCenter ? 'bg-transparent' : 'bg-[#f4ebd6]'}`}
    >
      {/* Crisp Illustrated 3D Background Artwork (masks out center showcase window when transparent OBS is active) */}
      {obsMode && isTransparentCenter ? (
        <svg
          viewBox="0 0 1085 610"
          preserveAspectRatio="xMidYMid slice"
          className="pointer-events-none absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          <defs>
            <mask id="samurai-sched-hole-mask">
              <rect width="1085" height="610" fill="white" />
              <rect x="16" y={holeTop} width="1053" height={holeHeight} fill="black" rx="3" />
            </mask>
          </defs>
          <image
            href="/samurai/schedule_bg.jpg"
            width="1085"
            height="610"
            preserveAspectRatio="xMidYMid slice"
            mask="url(#samurai-sched-hole-mask)"
          />
        </svg>
      ) : (
        <img
          src="/samurai/schedule_bg.jpg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center"
        />
      )}

      <div className={`relative z-20 ${obsMode ? 'px-4 py-2 flex-1 flex flex-col justify-between gap-2 min-h-0' : 'p-4 md:p-5 space-y-3'}`}>
        {/* TOP HEADER */}
        <div className={`relative flex items-start justify-between gap-4 flex-shrink-0 ${obsMode ? 'h-[78px]' : ''}`}>
          {/* Top-Left Carved Brass & Crimson Hex Shield */}
          <div className="pt-0.5 min-w-[145px] flex items-center">
            <SamuraiHexShield
              sizeClass={obsCompactSize(obsMode)}
              label={getTournamentInitials(header.brand)}
              logo={header.logo || ''}
            />
          </div>

          {/* Center Brushed Roof Title + Gold-Framed Crimson Shrine Subtitle Banner */}
          <div className="flex flex-col items-center text-center flex-1 min-w-0 relative">
            <h2
              className={`font-black italic uppercase tracking-wider leading-none text-[#FFF6E0] drop-shadow-[0_3px_5px_rgba(0,0,0,0.92)] truncate max-w-full ${
                obsMode ? 'text-[31px]' : 'text-3xl sm:text-4xl'
              }`}
              style={{ fontFamily: "'Permanent Marker', 'Barlow Condensed', sans-serif" }}
            >
              {header.title || 'GAME SCHEDULE'}
            </h2>

            {(header.brand || header.subtitle) && (
              <div
                className="mt-1 px-6 py-0.5 border-2 border-[#e2bd5d] text-[#FFF4D6] font-esports font-black text-xs uppercase tracking-widest relative shadow-[0_4px_12px_rgba(0,0,0,0.6)]"
                style={{
                  backgroundImage: `linear-gradient(180deg, rgba(255,215,140,0.14) 0%, rgba(0,0,0,0.28) 100%), ${SAMURAI_SEIGAIHA_CRIMSON_BG}`,
                  boxShadow: 'inset 0 1px 0 rgba(255,240,185,0.45), 0 4px 12px rgba(0,0,0,0.55)'
                }}
              >
                {header.brand}
                {header.brand && header.subtitle ? <span className="text-[#F5D26B] mx-1">•</span> : null}
                {header.subtitle}
              </div>
            )}
          </div>

          {/* Top-Right Notched Washi Parchment Match Counter Plaque */}
          <div className="pt-1 flex items-center justify-end min-w-[145px]">
            <div
              className="relative px-4 py-1.5 border-2 border-[#c89b3c] shadow-[0_4px_12px_rgba(0,0,0,0.55)] text-[#181110] font-esports font-black text-sm uppercase tracking-wider"
              style={{
                backgroundImage: `${SAMURAI_WASHI_GRAIN_BG}, linear-gradient(180deg, #faf2df 0%, #ead8b3 100%)`,
                boxShadow: 'inset 0 0 0 1px rgba(140,23,23,0.45), 0 4px 12px rgba(0,0,0,0.5)'
              }}
            >
              <SamuraiCornerFiligree color="#8c1717" sizeClass="w-2.5 h-2.5" />
              {slots.length} MATCHES
            </div>
          </div>
        </div>

        {/* CENTER SHOWCASE FRAME (Continuous 3D Torii artwork shines right through when idle!) */}
        <div
          className={`relative w-full ${stageHeightClass} rounded-xs overflow-hidden border-2 ${
            isTransparentCenter ? 'border-[#e2bd5d]' : 'border-[#d4ab4e]'
          } flex items-center justify-center`}
          style={{
            boxShadow:
              '0 8px 24px rgba(15,10,8,0.55), inset 0 0 0 2px rgba(28,18,14,0.65), inset 0 0 0 3px rgba(243,215,120,0.35)'
          }}
        >
          <SamuraiCornerFiligree color="#f3d778" sizeClass="w-3.5 h-3.5" />

          {isTransparentCenter ? (
            obsMode ? null : (
              <div className="text-center p-6 space-y-1 bg-[#f5edd9]/90 rounded-xs border-2 border-[#b88b30] shadow-xl">
                <div className="font-esports font-black text-2xl uppercase text-[#8c1717] tracking-wider">
                  TRANSPARENT OBS WINDOW CUTOUT
                </div>
                <p className="text-xs text-[#3b2c25] font-semibold">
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
              <div className="text-center p-4 rounded bg-[#f5edd9]/90 border border-[#b88b30] text-xs text-[#6e1212] font-bold">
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
            /* Idle state intentionally leaves pane open so continuous Torii Sunset & Cliff Samurai shine cleanly */
            <div className="w-full h-full pointer-events-none" />
          )}

          {/* Bottom-Right Floating UPCOMING GAME | MAP Ribbon Plaque */}
          {focusFixture && (
            <div className="pointer-events-none absolute bottom-2 right-2.5 z-20 flex flex-col items-end">
              <div
                className="px-3.5 py-0.5 bg-gradient-to-b from-[#a82222] to-[#741212] border border-[#e2bd5d] text-[#FFF4D6] font-esports font-black italic text-[10px] uppercase tracking-wider shadow"
                style={{ transform: 'skewX(-12deg)' }}
              >
                <span className="inline-block" style={{ transform: 'skewX(12deg)' }}>
                  {focusFixture.status === 'Live' ? 'LIVE NOW' : 'UPCOMING GAME'}
                </span>
              </div>
              <div
                className="relative px-6 py-1 bg-[#1b1412]/95 border-2 border-[#e2bd5d] text-[#FFF6E0] font-esports font-black italic text-xl leading-none uppercase tracking-wider shadow-xl"
                style={{ transform: 'skewX(-12deg)' }}
              >
                <span className="inline-block" style={{ transform: 'skewX(12deg)' }}>
                  {focusFixture.mapName || 'BERMUDA'}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* BOTTOM MATCH FIXTURES PARCHMENT CARDS */}
        <div
          className={`grid ${obsMode ? `${hasTwoFixtureRows ? 'gap-1.5' : 'gap-2.5'} flex-1 min-h-0` : `${gridColsClass} gap-3`}`}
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
                className={`relative rounded-xs overflow-hidden flex flex-col justify-between ${
                  obsMode ? 'h-full min-h-0' : (hasTwoFixtureRows ? 'min-h-[118px]' : 'min-h-[178px]')
                } border-2 ${
                  isLive
                    ? 'border-[#b91c1c] ring-2 ring-[#ef4444]/65'
                    : isNextUp
                      ? 'border-[#8c1717] ring-2 ring-[#e2bd5d]'
                      : 'border-[#c89b3c]'
                }`}
                style={{
                  backgroundImage: `${SAMURAI_WASHI_GRAIN_BG}, linear-gradient(175deg, #fbf4e4 0%, #f3e6ca 62%, #e8d4ac 100%)`,
                  boxShadow:
                    '0 6px 14px rgba(15,10,8,0.45), inset 0 1px 0 rgba(255,255,255,0.75), inset 0 0 0 1px rgba(184,139,48,0.35)'
                }}
              >
                {/* Faint Map Photo Accent & Ornate Inner Gold Filigree Corner Brackets */}
                {mapPhoto && (
                  <img
                    src={mapPhoto}
                    alt={slot.mapName}
                    className="absolute inset-0 w-full h-full object-cover opacity-[0.1] pointer-events-none"
                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                  />
                )}
                <div className="pointer-events-none absolute inset-[3px] border border-[#b88b30]/65 rounded-xs" />
                <SamuraiCornerFiligree color="#9e7422" sizeClass="w-2.5 h-2.5" />

                {/* Top-Left Carved Crimson Ribbon (GAME 1..) + Live/Next Tag */}
                <div className="relative z-10 flex items-start justify-between pr-1">
                  <div
                    className="bg-gradient-to-b from-[#b52626] to-[#7a1313] border-r border-b border-[#e2bd5d] px-3 py-0.5 font-esports font-black italic text-[11px] uppercase tracking-wider text-[#FFF6E0] shadow"
                    style={{ clipPath: 'polygon(0 0, 100% 0, 86% 100%, 0 100%)' }}
                  >
                    {slot.label || `GAME ${slot.matchNumber}`}
                  </div>
                  {isNextUp && (
                    <span className="mt-1 px-1.5 py-[1px] bg-[#1b1412] border border-[#e2bd5d] text-[#F5D26B] font-esports font-black text-[8.5px] uppercase shadow">
                      NEXT UP
                    </span>
                  )}
                  {isLive && (
                    <span className="mt-1 px-1.5 py-[1px] bg-[#b91c1c] text-white font-esports font-black text-[8.5px] uppercase animate-pulse shadow">
                      LIVE
                    </span>
                  )}
                </div>

                {/* Center Emblem Logo (when finished) or Scheduled Time Pill */}
                <div className={`relative z-10 px-2 flex-1 flex flex-col items-center justify-center text-center min-h-0 ${hasTwoFixtureRows ? 'py-0.5' : 'py-1'}`}>
                  {isCompleted ? (
                    <div className={`${hasTwoFixtureRows ? 'w-11 h-11' : (obsMode ? 'w-16 h-16' : 'w-20 h-20')} flex items-center justify-center`}>
                      {winnerLogo ? (
                        <img
                          src={winnerLogo}
                          alt={slot.winnerName || slot.winnerTag || 'Winner'}
                          className="w-full h-full object-contain drop-shadow-[0_3px_6px_rgba(0,0,0,0.35)]"
                          onError={(e) => { e.currentTarget.style.display = 'none'; }}
                        />
                      ) : (
                        <span className="font-esports font-black text-xl text-[#8c1717]">
                          {(slot.winnerTag || slot.winnerName || 'WIN').slice(0, 4)}
                        </span>
                      )}
                    </div>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-xs bg-[#1b1412]/10 border border-[#b88b30]/80 text-[10px] font-mono font-bold text-[#3a271a] shadow-inner">
                      {slot.startTime || 'TBD'}
                    </span>
                  )}
                </div>

                {/* Bottom Clean Bold Ink Map Label */}
                <div className={`relative z-10 text-center px-2 ${hasTwoFixtureRows ? 'pb-1' : 'pb-1.5'}`}>
                  <div className={`font-esports font-black uppercase tracking-wider leading-none ${
                    isNextUp ? 'text-[#9e1b1b]' : 'text-[#181110]'
                  } ${hasTwoFixtureRows ? 'text-xs' : 'text-sm'}`}>
                    {slot.mapName || 'BERMUDA'}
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

function obsCompactSize(obsMode) {
  return obsMode ? 'w-[48px] h-[52px]' : 'w-[54px] h-[60px]';
}
