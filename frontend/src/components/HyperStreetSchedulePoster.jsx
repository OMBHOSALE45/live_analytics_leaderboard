import React from 'react';
import { resolveStandingsLogo } from '../utils/authApi';
import { getTournamentInitials } from '../utils/tournamentMeta';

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
 * Hyper Street Neo-Tokyo Match Schedule poster matching the vibrant red-orange
 * arcade header, yellow diagonal divider, floating upcoming-map pill, and
 * 6 yellow-framed match cards with black GAME X ribbons.
 */
export default function HyperStreetSchedulePoster({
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

  return (
    <div
      className={`hyper-sched-stage relative overflow-hidden rounded-lg border-2 border-[#ffe229] text-white shadow-[0_14px_45px_rgba(120,12,12,0.65)] select-none box-border ${
        obsMode ? 'w-[1085px] h-[610px] flex flex-col' : 'w-full'
      } ${obsMode && isTransparentCenter ? 'bg-transparent' : 'bg-[#dc261d]'}`}
      style={
        obsMode && isTransparentCenter
          ? undefined
          : {
              backgroundImage:
                'radial-gradient(circle at 20% 85%, rgba(255, 196, 26, 0.34) 0%, transparent 45%), linear-gradient(135deg, #d7191a 0%, #f13d1c 56%, #ff6b1a 100%)'
            }
      }
    >
      {/* When transparent OBS center window is active, paint top header + bottom deck bands without covering center cutout */}
      {obsMode && isTransparentCenter ? (
        <>
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-[108px]"
            style={{
              backgroundImage: 'linear-gradient(135deg, #d7191a 0%, #f13d1c 65%, #ff6b1a 100%)'
            }}
          />
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[222px]"
            style={{
              backgroundImage:
                'radial-gradient(circle at 20% 85%, rgba(255, 196, 26, 0.34) 0%, transparent 45%), linear-gradient(135deg, #d7191a 0%, #f13d1c 56%, #ff6b1a 100%)'
            }}
          />
        </>
      ) : null}
      {/* Street Comic Corner Accents */}
      <div
        className="pointer-events-none absolute -top-8 -left-10 w-52 h-36 bg-[#1ea8ff] opacity-85"
        style={{ clipPath: 'polygon(0 0, 100% 0, 28% 100%, 0 75%)' }}
      />
      <div
        className="pointer-events-none absolute -top-4 left-8 w-40 h-24 bg-[#ffe229] opacity-85"
        style={{ clipPath: 'polygon(22% 0, 88% 0, 12% 100%, 0 72%)' }}
      />

      <div className={`relative z-10 ${obsMode ? 'px-4 py-2.5 flex-1 flex flex-col justify-between gap-2 min-h-0' : 'p-4 md:p-5 space-y-3'}`}>
        {/* TOP HEADER */}
        <div className={`relative flex items-center justify-between gap-4 flex-shrink-0 ${obsMode ? 'h-[82px]' : 'pb-1'}`}>
          {/* Top-Left Brand Crest */}
          <div className="flex items-center gap-2.5 min-w-[145px]">
            <div className="px-3 py-1.5 rounded-sm bg-[#0d0f15] border-2 border-white shadow-[3px_3px_0_#ffe229] flex items-center justify-center leading-none">
              {header.logo ? (
                <img src={header.logo} alt={header.brand || 'Logo'} className="w-7 h-7 object-contain" />
              ) : (
                <span className="font-esports font-black italic text-sm tracking-wider text-white">
                  {getTournamentInitials(header.brand)}
                </span>
              )}
            </div>
          </div>

          {/* Center Giant GAME SCHEDULE Title + Angled Blue Subtitle Ribbon */}
          <div className="flex flex-col items-center text-center flex-1 min-w-0">
            <h2
              className={`font-esports font-black uppercase tracking-tight leading-none text-white drop-shadow-[0_4px_0_rgba(110,10,10,0.45)] truncate max-w-full ${
                obsMode ? 'text-[44px]' : 'text-3xl sm:text-5xl'
              }`}
            >
              {header.title || 'GAME SCHEDULE'}
            </h2>
            {(header.brand || header.subtitle) && (
              <div className="mt-0.5 inline-flex items-center">
                <div
                  className="px-6 py-0.5 bg-[#1fa8ff] border-b-[3px] border-[#ffe229] shadow-[3px_3px_0_rgba(0,0,0,0.3)]"
                  style={{ transform: 'skewX(-16deg)' }}
                >
                  <span className="inline-block font-esports font-black italic uppercase tracking-wider text-xs sm:text-sm text-white" style={{ transform: 'skewX(16deg)' }}>
                    {[header.brand, header.subtitle].filter(Boolean).join(' • ')}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Top-Right Slanted Arcade Yellow Tag */}
          <div className="flex items-center justify-end min-w-[145px]">
            <div
              className="px-3.5 py-1.5 bg-[#ffe229] border-2 border-[#0d0f15] shadow-[3px_3px_0_#0d0f15] text-[#0d0f15] leading-none"
              style={{ transform: 'skewX(-12deg)' }}
            >
              <span className="inline-block font-esports font-black uppercase text-xs" style={{ transform: 'skewX(12deg)' }}>
                {slots.length} MATCHES
              </span>
            </div>
          </div>
        </div>

        {/* Yellow & Sky-Blue Lightning Slash Divider */}
        <div className="relative h-[6px] w-full bg-[#ffe229] overflow-hidden flex-shrink-0">
          <div className="absolute right-12 top-0 bottom-0 w-24 bg-[#1fa8ff]" style={{ transform: 'skewX(-30deg)' }} />
          <div className="absolute left-16 top-0 bottom-0 w-16 bg-[#0d0f15]" style={{ transform: 'skewX(-30deg)' }} />
        </div>

        {/* CENTER SHOWCASE HIGHLIGHT STAGE */}
        <div
          className={`relative w-full ${obsMode ? 'h-[268px] flex-shrink-0' : 'aspect-video max-h-[340px]'} rounded-xs overflow-hidden border-[3px] ${
            isTransparentCenter
              ? 'border-dashed border-[#ffe229] bg-transparent'
              : 'border-[#0d0f15] bg-[#0b0d12] shadow-[4px_4px_0_#0d0f15]'
          } flex items-center justify-center`}
        >
          {isTransparentCenter ? (
            obsMode ? null : (
              <div className="text-center p-6 space-y-1">
                <div className="font-esports font-black text-2xl uppercase text-[#ffe229] tracking-wider">
                  TRANSPARENT OBS WINDOW CUTOUT
                </div>
                <p className="text-xs text-white/80">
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
              <div className="text-center p-4 text-xs text-white/80">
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
              <div className="font-esports font-black text-2xl uppercase tracking-wider text-[#ffe229]">
                AFTER-MATCH HIGHLIGHTS DISPLAY STAGE
              </div>
              <p className="text-xs text-white/75">
                Configure a Video URL, YouTube clip, Local File upload, Image, or Transparent OBS window on the left.
              </p>
            </div>
          )}

          {/* Bottom-Right Floating UPCOMING GAME + Map Pill matching photo */}
          {focusFixture && (
            <div className="pointer-events-none absolute bottom-2.5 right-3 z-20 flex flex-col items-end">
              <div
                className="px-3 py-0.5 bg-[#1fa8ff] text-white font-esports font-black italic text-[10px] uppercase tracking-wider shadow"
                style={{ transform: 'skewX(-14deg)' }}
              >
                <span className="inline-block" style={{ transform: 'skewX(14deg)' }}>
                  {focusFixture.status === 'Live' ? 'LIVE NOW' : 'UPCOMING GAME'}
                </span>
              </div>
              <div
                className="px-5 py-1 bg-[#14151c]/95 border-b-[3px] border-[#ffe229] text-white font-esports font-black italic text-xl leading-none uppercase tracking-wider shadow-lg"
                style={{ transform: 'skewX(-14deg)' }}
              >
                <span className="inline-block" style={{ transform: 'skewX(14deg)' }}>
                  {focusFixture.mapName || 'BERMUDA'}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* BOTTOM MATCH FIXTURES CARDS (Arcade Yellow Frame + Top Black GAME X Header) */}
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
                className={`relative rounded-xs overflow-hidden flex flex-col justify-between ${obsMode ? 'h-full min-h-0' : 'min-h-[195px]'} bg-[#121319] border-[3px] ${
                  isLive
                    ? 'border-[#1fa8ff] shadow-[0_0_18px_rgba(31,168,255,0.65)]'
                    : isNextUp
                      ? 'border-white shadow-[0_0_18px_rgba(255,255,255,0.55)]'
                      : 'border-[#ffe229] shadow-[4px_4px_0_rgba(0,0,0,0.45)]'
                }`}
              >
                {/* Map Photo Backdrop */}
                {mapPhoto && (
                  <img
                    src={mapPhoto}
                    alt={slot.mapName}
                    className="absolute inset-0 w-full h-full object-cover opacity-90 pointer-events-none"
                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#0b0d12]/85 via-transparent to-[#0b0d12]/35 pointer-events-none" />

                {/* Top Left Angled Black GAME X Header Banner */}
                <div className="relative z-10 flex items-start justify-between pr-1">
                  <div
                    className="bg-[#0d0f15] border-r-2 border-b-2 border-[#ffe229] px-3 py-0.5 font-esports font-black italic text-xs uppercase tracking-wider text-white"
                    style={{ clipPath: 'polygon(0 0, 100% 0, 88% 100%, 0 100%)' }}
                  >
                    {slot.label || `GAME ${slot.matchNumber}`}
                  </div>
                  {isNextUp && (
                    <span className="mt-1 px-1.5 py-[1px] bg-[#1fa8ff] text-white font-esports font-black text-[9px] uppercase shadow">
                      NEXT UP
                    </span>
                  )}
                  {isLive && (
                    <span className="mt-1 px-1.5 py-[1px] bg-[#dc261d] text-white font-esports font-black text-[9px] uppercase animate-pulse shadow">
                      LIVE
                    </span>
                  )}
                </div>

                {/* Center Content: Winner Crest or Start Time */}
                <div className={`relative z-10 px-2 flex-1 flex flex-col items-center justify-center text-center gap-1 min-h-0 ${obsMode ? 'py-1' : 'py-2'}`}>
                  {isCompleted ? (
                    <>
                      <div className={`${obsMode ? 'w-12 h-12' : 'w-16 h-16'} flex items-center justify-center`}>
                        {winnerLogo ? (
                          <img
                            src={winnerLogo}
                            alt={slot.winnerName || slot.winnerTag || 'Winner'}
                            className="w-full h-full object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.9)]"
                            onError={(e) => { e.currentTarget.style.display = 'none'; }}
                          />
                        ) : (
                          <span className="font-esports font-black text-xl text-[#ffe229] drop-shadow">
                            {(slot.winnerTag || slot.winnerName || 'WIN').slice(0, 4)}
                          </span>
                        )}
                      </div>
                      <div className="px-2 py-0.5 bg-[#0d0f15] border border-[#ffe229] font-esports font-black text-xs uppercase tracking-wide text-white line-clamp-1">
                        {slot.winnerName || slot.winnerTag || 'WINNER TBD'}
                      </div>
                    </>
                  ) : (
                    <span className="px-2 py-0.5 bg-[#0d0f15]/90 border border-[#1ea8ff] text-[10px] font-mono font-bold text-[#90e0ef]">
                      {slot.startTime || 'TBD'}
                    </span>
                  )}
                </div>

                {/* Bottom Map Tag Strip */}
                <div className="relative z-10 px-1.5 pb-1.5">
                  <div
                    className={`w-full text-center font-esports font-black uppercase tracking-wider text-xs py-0.5 ${
                      isNextUp
                        ? 'bg-[#1fa8ff] text-white'
                        : 'bg-[#0d0f15]/95 text-[#ffe229] border-t border-[#ffe229]/50'
                    }`}
                  >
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
