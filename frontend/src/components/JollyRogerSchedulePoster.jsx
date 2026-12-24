import React from 'react';
import { resolveStandingsLogo } from '../utils/authApi';
import { getTournamentInitials } from '../utils/tournamentMeta';
import {
  JollyRogerHexShield,
  PIRATE_CRIMSON_WOOD_BG,
  PIRATE_STEEL_PLANK_BG,
  PirateCornerRivets,
  PirateCutlassesSvg,
  PirateHeaderSkullCrest,
  PirateWavingFlagSvg
} from './JollyRogerArt';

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
 * Jolly Roger Match Schedule poster featuring weathered ship oak planks, rigging & pirate flags,
 * captain skull header crest, riveted wrought-iron highlight stage, and riveted match cards.
 */
export default function JollyRogerSchedulePoster({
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

  const holeTop = 94;
  const holeHeight = hasTwoFixtureRows ? 246 : 296;

  return (
    <div
      className={`jolly-sched-stage relative overflow-hidden rounded-lg border-2 border-[#4f4944] text-[#f5f2ec] shadow-[0_14px_50px_rgba(0,0,0,0.88)] select-none box-border ${
        obsMode ? 'w-[1085px] h-[610px] flex flex-col' : 'w-full'
      } ${obsMode && isTransparentCenter ? 'bg-transparent' : 'bg-[#120e0c]'}`}
    >
      {/* Ship Deck Background (masked cleanly around center replay cutout in OBS transparent mode) */}
      {obsMode && isTransparentCenter ? (
        <svg
          viewBox="0 0 1085 610"
          preserveAspectRatio="xMidYMid slice"
          className="pointer-events-none absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          <defs>
            <mask id="jolly-sched-hole-mask">
              <rect width="1085" height="610" fill="white" />
              <rect x="16" y={holeTop} width="1053" height={holeHeight} fill="black" rx="3" />
            </mask>
          </defs>
          <image
            href="/jolly-roger/deck_bg.jpg"
            width="1085"
            height="610"
            preserveAspectRatio="xMidYMid slice"
            mask="url(#jolly-sched-hole-mask)"
          />
        </svg>
      ) : (
        <img
          src="/jolly-roger/deck_bg.jpg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center"
        />
      )}

      <div className={`relative z-20 ${obsMode ? 'px-4 py-2 flex-1 flex flex-col justify-between gap-2 min-h-0' : 'p-4 md:p-5 space-y-3'}`}>
        {/* TOP HEADER */}
        <div className={`relative flex items-start justify-between gap-4 flex-shrink-0 ${obsMode ? 'h-[78px]' : ''}`}>
          {/* Top-Left Iron Skull Crest */}
          <div className="pt-0.5 min-w-[145px] flex items-center">
            <JollyRogerHexShield
              sizeClass={obsMode ? 'w-[48px] h-[54px]' : 'w-[54px] h-[60px]'}
              label={getTournamentInitials(header.brand)}
              logo={header.logo || ''}
            />
          </div>

          {/* Center Pirate Skull + Distressed Silver GAME SCHEDULE + Waving Flag + Crimson Banner */}
          <div className="flex flex-col items-center text-center flex-1 min-w-0">
            <div className="flex items-center justify-center gap-2.5">
              <PirateHeaderSkullCrest className={obsMode ? 'w-12 h-12 -my-1' : 'w-14 h-14 -my-1'} />
              <h2
                className={`font-black uppercase tracking-wider leading-none drop-shadow-[0_4px_10px_rgba(0,0,0,0.95)] truncate max-w-full ${
                  obsMode ? 'text-[34px]' : 'text-3xl sm:text-5xl'
                }`}
                style={{
                  fontFamily: "'Cinzel', Georgia, serif",
                  background: 'linear-gradient(180deg, #FFFFFF 15%, #E3DDD3 62%, #9C948A 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent'
                }}
              >
                {header.title || 'GAME SCHEDULE'}
              </h2>
              <PirateWavingFlagSvg className={obsMode ? 'w-12 h-10' : 'w-14 h-12'} />
            </div>

            {(header.brand || header.subtitle) && (
              <div
                className="mt-1 px-6 py-0.5 border border-[#a12c2c] shadow-[0_4px_12px_rgba(0,0,0,0.8)] font-esports font-black italic text-xs uppercase tracking-widest text-[#F5F2EC]"
                style={{
                  backgroundImage: PIRATE_CRIMSON_WOOD_BG,
                  boxShadow: 'inset 0 1px 0 rgba(255,210,200,0.22), 0 4px 12px rgba(0,0,0,0.75)'
                }}
              >
                {header.brand}
                {header.brand && header.subtitle ? <span className="text-[#ffd89b] mx-1">•</span> : null}
                {header.subtitle}
              </div>
            )}
          </div>

          {/* Top-Right Riveted Iron Plate Matches Counter */}
          <div className="pt-1 flex items-center justify-end min-w-[145px]">
            <div
              className="relative px-4 py-1.5 rounded-xs border border-[#615a53] text-[#F5F2EC] font-esports font-black text-sm uppercase tracking-wider shadow-lg"
              style={{
                backgroundImage: PIRATE_STEEL_PLANK_BG,
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.16), 0 4px 12px rgba(0,0,0,0.8)'
              }}
            >
              <PirateCornerRivets size={3.5} inset={3} />
              {slots.length} MATCHES
            </div>
          </div>
        </div>

        {/* CENTER HIGHLIGHTS SHOWCASE BOX FRAMED IN RIVETED IRON & CRIMSON CUTLASSES */}
        <div
          className={`relative w-full ${stageHeightClass} rounded-xs overflow-hidden border-2 border-[#59534d] ${
            isTransparentCenter ? 'bg-transparent' : 'bg-[#060505]'
          } flex items-center justify-center shadow-[0_10px_28px_rgba(0,0,0,0.88)]`}
        >
          {/* Decorative Upper Steel Bar Crimson Accents & Crossed Cutlasses */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#9e2020] via-[#4a443f] to-[#9e2020] z-20" />
          <div className="pointer-events-none absolute top-0.5 left-[28%] z-20 opacity-85">
            <PirateCutlassesSvg className="w-4 h-3.5" />
          </div>
          <div className="pointer-events-none absolute top-0.5 right-[28%] z-20 opacity-85">
            <PirateCutlassesSvg className="w-4 h-3.5" />
          </div>
          <PirateCornerRivets size={5} inset={5} />

          {isTransparentCenter ? (
            obsMode ? null : (
              <div className="text-center p-6 space-y-1 bg-[#161311]/90 rounded border border-[#5a534d]">
                <div className="font-esports font-black text-2xl uppercase text-[#ff6b62] tracking-wider">
                  TRANSPARENT OBS WINDOW CUTOUT
                </div>
                <p className="text-xs text-[#c7beb4]">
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
              <div className="text-center p-4 text-xs text-[#c7beb4]">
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
              <div className="font-esports font-black text-2xl uppercase tracking-wider text-[#d6cfc5]/75">
                AFTER-MATCH HIGHLIGHTS DISPLAY STAGE
              </div>
              <p className="text-xs text-[#9c948b]">
                Configure a Video URL, YouTube clip, Local File upload, Image, or Transparent OBS window on the left.
              </p>
            </div>
          )}

          {/* Bottom-Right Floating UPCOMING GAME | BERMUDA Riveted Plaque */}
          {focusFixture && (
            <div className="pointer-events-none absolute bottom-2 right-2.5 z-20 flex flex-col items-end">
              <div
                className="px-3.5 py-0.5 border border-[#a12c2c] text-[#F5F2EC] font-esports font-black italic text-[10px] uppercase tracking-wider shadow"
                style={{
                  transform: 'skewX(-12deg)',
                  backgroundImage: PIRATE_CRIMSON_WOOD_BG
                }}
              >
                <span className="inline-block" style={{ transform: 'skewX(12deg)' }}>
                  {focusFixture.status === 'Live' ? 'LIVE NOW' : 'UPCOMING GAME'}
                </span>
              </div>
              <div
                className="relative px-6 py-1 bg-[#181514]/95 border border-[#5c554e] text-[#F5F2EC] font-esports font-black italic text-xl leading-none uppercase tracking-wider shadow-xl"
                style={{
                  transform: 'skewX(-12deg)',
                  backgroundImage: PIRATE_STEEL_PLANK_BG
                }}
              >
                <span className="inline-block" style={{ transform: 'skewX(12deg)' }}>
                  {focusFixture.mapName || 'BERMUDA'}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* BOTTOM RIVETED IRON MATCH FIXTURE CARDS */}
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
                } border ${
                  isLive
                    ? 'border-[#cf3535] ring-2 ring-[#ef4444]/60'
                    : isNextUp
                      ? 'border-[#b33030] ring-1 ring-[#b33030]'
                      : 'border-[#544d47]'
                }`}
                style={{
                  backgroundImage: PIRATE_STEEL_PLANK_BG,
                  boxShadow:
                    'inset 0 1px 0 rgba(255,255,255,0.12), inset 0 0 14px rgba(130,20,20,0.18), 0 6px 14px rgba(0,0,0,0.75)'
                }}
              >
                {mapPhoto && (
                  <img
                    src={mapPhoto}
                    alt={slot.mapName}
                    className="absolute inset-0 w-full h-full object-cover opacity-[0.12] pointer-events-none"
                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                  />
                )}
                <PirateCornerRivets size={3.5} inset={3.5} />

                {/* Top-Left Folded Crimson Tag (GAME X) */}
                <div className="relative z-10 flex items-start justify-between pr-1.5 pt-0.5 pl-0.5">
                  <div
                    className="px-3 py-0.5 font-esports font-black italic text-[11px] uppercase tracking-wider text-[#F5F2EC] shadow"
                    style={{
                      backgroundImage: PIRATE_CRIMSON_WOOD_BG,
                      clipPath: 'polygon(0 0, 100% 0, 88% 100%, 0 100%)'
                    }}
                  >
                    {slot.label || `GAME ${slot.matchNumber}`}
                  </div>
                  {isNextUp && (
                    <span className="mt-1 px-1.5 py-[1px] bg-[#9e2020] text-[#F5F2EC] font-esports font-black text-[8.5px] uppercase shadow">
                      NEXT UP
                    </span>
                  )}
                  {isLive && (
                    <span className="mt-1 px-1.5 py-[1px] bg-[#dc2626] text-white font-esports font-black text-[8.5px] uppercase animate-pulse shadow">
                      LIVE
                    </span>
                  )}
                </div>

                {/* Center Team Logo Crest & Nameplate or Match Time */}
                <div className={`relative z-10 px-2 flex-1 flex flex-col items-center justify-center text-center gap-1 min-h-0 ${hasTwoFixtureRows ? 'py-0.5' : 'py-1'}`}>
                  {isCompleted ? (
                    <>
                      <div className={`${hasTwoFixtureRows ? 'w-10 h-10' : (obsMode ? 'w-14 h-14' : 'w-16 h-16')} flex items-center justify-center`}>
                        {winnerLogo ? (
                          <img
                            src={winnerLogo}
                            alt={slot.winnerName || slot.winnerTag || 'Winner'}
                            className="w-full h-full object-contain drop-shadow-[0_3px_8px_rgba(0,0,0,0.85)]"
                            onError={(e) => { e.currentTarget.style.display = 'none'; }}
                          />
                        ) : (
                          <span className="font-esports font-black text-xl text-[#F5F2EC]">
                            {(slot.winnerTag || slot.winnerName || 'WIN').slice(0, 4)}
                          </span>
                        )}
                      </div>
                      <span className="px-2 py-[1px] rounded-xs bg-[#0f0d0c]/90 border border-[#524c47] text-[10px] font-esports font-bold uppercase text-[#f0ebe1] leading-tight line-clamp-1">
                        {slot.winnerName || slot.winnerTag || 'WINNER TBD'}
                      </span>
                    </>
                  ) : (
                    <span className="px-2 py-0.5 rounded-xs bg-[#0d0b0a]/90 border border-[#544d47] text-[10px] font-mono font-bold text-[#c7beb4]">
                      {slot.startTime || 'TBD'}
                    </span>
                  )}
                </div>

                {/* Thin Glowing Crimson Rule + Map Name Bottom */}
                <div className={`relative z-10 px-3 text-center ${hasTwoFixtureRows ? 'pb-1' : 'pb-1.5'}`}>
                  <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-[#9e2424] to-transparent mb-1" />
                  <div className={`font-esports font-black uppercase tracking-wider leading-none ${
                    isNextUp ? 'text-[#ff6b62]' : 'text-[#F5F2EC]'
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

