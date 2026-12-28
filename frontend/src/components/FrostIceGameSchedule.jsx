import React, { useId } from 'react';
import { resolveStandingsLogo } from '../utils/authApi';

const FONT = "'Saira Condensed', 'Barlow Condensed', sans-serif";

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

function cardPath(y) {
  return `M1625 ${y}H2017Q2025 ${y} 2025 ${y + 8}V${y + 88}Q2025 ${y + 148} 1965 ${y + 148}H1573Q1565 ${y + 148} 1565 ${y + 140}V${y + 60}Q1565 ${y} 1625 ${y}Z`;
}

function thumbPath(y) {
  return `M1627 ${y}H1757Q1765 ${y} 1765 ${y + 8}V${y + 76}Q1765 ${y + 128} 1713 ${y + 128}H1583Q1575 ${y + 128} 1575 ${y + 120}V${y + 52}Q1575 ${y} 1627 ${y}Z`;
}

/**
 * Frost Ice Crystal Game Schedule (2048x1151) built directly from game_schedule.svg
 * in #EBF8FF/#BEE2F8, #023E8A, #0096C7, #48CAE4, #0A2540, #FFFFFF.
 */
export default function FrostIceGameSchedule({
  header = {},
  highlightConfig = {},
  fixtures = [],
  obsMode = false
}) {
  const uid = useId().replace(/:/g, '');
  const bgId = `fr-gs-bg-${uid}`;
  const blueId = `fr-gs-bl-${uid}`;
  const maskId = `fr-gs-mk-${uid}`;
  const logoClipId = `fr-gs-lg-${uid}`;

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

  const slots = (Array.isArray(fixtures) ? fixtures : []).slice(0, 6);
  const titleText = String(header.title || 'GAME SCHEDULE').toUpperCase();
  const subText = [header.brand, header.subtitle].filter(Boolean).join('  |  ').toUpperCase();

  return (
    <div
      data-design="theme-4-frost"
      className={`frost-sched-stage relative overflow-hidden select-none box-border ${
        obsMode ? 'w-[1085px] h-[610px]' : 'w-full aspect-video rounded-lg border border-[#0096C7]/60'
      }`}
      style={{ background: 'transparent', fontFamily: FONT }}
    >
      {/* Video / highlight stage positioned strictly inside the transparent rounded SVG cutout (x=30..1540, y=140..1110) */}
      <div
        className="absolute overflow-hidden flex items-center justify-center z-0"
        style={{
          left: '1.4648%',
          top: '12.1633%',
          width: '73.7305%',
          height: '84.2745%',
          borderRadius: '9.27% 0.53% 9.27% 0.53% / 14.43% 0.82% 14.43% 0.82%',
          backgroundColor: isTransparentCenter ? 'transparent' : '#0A2540'
        }}
      >
        {isTransparentCenter ? (
          obsMode ? null : (
            <div className="text-center p-6 space-y-1">
              <div className="font-extrabold text-2xl uppercase tracking-wider text-[#0096C7]">
                TRANSPARENT OBS WINDOW CUTOUT
              </div>
              <p className="text-xs font-semibold text-[#023E8A]">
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
            <div className="text-center p-4 text-xs font-semibold text-[#BEE2F8]">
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
          <div className="text-center p-6 space-y-2">
            <div className="font-extrabold uppercase tracking-wide text-[#FFFFFF]" style={{ fontSize: obsMode ? '28px' : '32px' }}>
              AFTER-MATCH HIGHLIGHTS DISPLAY STAGE
            </div>
            <p className="font-semibold text-[#48CAE4]" style={{ fontSize: obsMode ? '14px' : '16px' }}>
              Configure a Video URL, YouTube clip, Local File upload, Image, or Transparent OBS window on the left.
            </p>
          </div>
        )}
      </div>

      {/* Outer Frost chrome + rounded cutout mask + right fixture cards */}
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 2048 1151"
        preserveAspectRatio="xMidYMid meet"
        className="relative z-10 w-full h-full block pointer-events-none"
        role="img"
        aria-label={titleText}
      >
        <defs>
          <linearGradient id={bgId} x1="0" y1="0" x2="2048" y2="1151" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#EBF8FF" />
            <stop offset="100%" stopColor="#BEE2F8" />
          </linearGradient>
          <linearGradient id={blueId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#023E8A" />
            <stop offset="100%" stopColor="#0096C7" />
          </linearGradient>
          <mask id={maskId}>
            <rect x="0" y="0" width="2048" height="1151" fill="#FFFFFF" />
            <path d="M170 140H1532Q1540 140 1540 148V970Q1540 1110 1400 1110H38Q30 1110 30 1102V280Q30 140 170 140Z" fill="#000000" />
          </mask>
          <clipPath id={logoClipId}>
            <path d="M70 26H112Q120 26 120 34V76Q120 116 80 116H38Q30 116 30 108V66Q30 26 70 26Z" />
          </clipPath>
          {slots.map((slot, idx) => (
            <clipPath key={`cp-${slot.id || idx}`} id={`fr-gs-c-${uid}-${idx}`}>
              <path d={thumbPath(150 + idx * 164)} />
            </clipPath>
          ))}
        </defs>

        {/* Frosted ice outer frame with transparent rounded stage cutout */}
        <rect x="0" y="0" width="2048" height="1151" fill={`url(#${bgId})`} mask={`url(#${maskId})`} />

        {/* Header icon badge */}
        <path d="M70 26H112Q120 26 120 34V76Q120 116 80 116H38Q30 116 30 108V66Q30 26 70 26Z" fill={`url(#${blueId})`} />
        {header.logo ? (
          <image
            x="38"
            y="34"
            width="74"
            height="74"
            preserveAspectRatio="xMidYMid meet"
            clipPath={`url(#${logoClipId})`}
            href={header.logo}
          />
        ) : (
          <path d="M84 42L58 76H74L66 102L94 64H78Z" fill="#FFFFFF" />
        )}

        {/* Header titles & decorative waves */}
        <text x="145" y="80" fontFamily={FONT} fontWeight="800" fontSize="66" fill="#0A2540" textAnchor="start">
          {titleText}
        </text>
        {subText && (
          <text x="147" y="120" fontFamily={FONT} fontWeight="600" fontSize="26" letterSpacing="2" fill="#023E8A" textAnchor="start">
            {subText.slice(0, 72)}
          </text>
        )}
        <path d="M1300 65C1475 35 1580 95 1755 65S1930 50 2000 65" fill="none" stroke="#0096C7" strokeWidth="3" opacity="1.0" />
        <path d="M1300 74C1475 44 1580 104 1755 74S1930 59 2000 74" fill="none" stroke="#0096C7" strokeWidth="3" opacity="0.7" />
        <path d="M1300 83C1475 53 1580 113 1755 83S1930 68 2000 83" fill="none" stroke="#0096C7" strokeWidth="3" opacity="0.4" />

        {/* Rounded video stage stroke */}
        <path
          d="M170 140H1532Q1540 140 1540 148V970Q1540 1110 1400 1110H38Q30 1110 30 1102V280Q30 140 170 140Z"
          fill="none"
          stroke="#0096C7"
          strokeWidth="8"
        />

        {/* Right column fixture cards (up to 6) */}
        {slots.map((slot, idx) => {
          const y = 140 + idx * 164;
          const isCompleted = slot.status === 'Completed (Winner)';
          const isNextUp = slot.status === 'Next Up';
          const isLive = slot.status === 'Live';
          const isActive = isNextUp || isLive;
          const gameLabel = String(slot.label || `GAME ${slot.matchNumber || idx + 1}`).toUpperCase();
          const mapName = String(slot.mapName || 'BERMUDA').toUpperCase();
          const mapSize = mapName.length <= 7 ? 38 : mapName.length <= 9 ? 31 : mapName.length <= 12 ? 25 : 21;
          const mapPhoto = resolveMediaUrl(slot.mapPhoto);
          const winnerLogo = resolveStandingsLogo(slot.winnerLogo);
          const timeText = String(slot.startTime || 'TBD').toUpperCase();
          const timeSize = timeText.length <= 10 ? 24 : timeText.length <= 14 ? 20 : 16;
          const winnerTag = String(slot.winnerTag || slot.winnerName || '').toUpperCase().slice(0, 6);

          return (
            <g key={slot.id || slot.matchNumber || idx}>
              <path
                d={cardPath(y)}
                fill={isActive ? '#FFFFFF' : `url(#${blueId})`}
                stroke={isActive ? (isLive ? '#E11D48' : '#0096C7') : 'none'}
                strokeWidth={isActive ? 4 : 0}
              />

              {/* Left thumbnail slot: map photo, optional winner crest, or start time */}
              {mapPhoto ? (
                <g clipPath={`url(#fr-gs-c-${uid}-${idx})`}>
                  <image
                    x="1575"
                    y={y + 10}
                    width="190"
                    height="128"
                    preserveAspectRatio="xMidYMid slice"
                    href={mapPhoto}
                  />
                  {isCompleted && (winnerLogo || winnerTag) && (
                    <rect x="1575" y={y + 10} width="190" height="128" fill="#0A2540" opacity="0.45" />
                  )}
                </g>
              ) : isCompleted ? (
                <path d={thumbPath(y + 10)} fill="#0A2540" opacity="0.88" />
              ) : (
                <text
                  x="1670"
                  y={y + 84}
                  fontFamily={FONT}
                  fontWeight="800"
                  fontSize={timeSize}
                  fill={isActive ? '#0A2540' : '#FFFFFF'}
                  textAnchor="middle"
                >
                  {timeText.slice(0, 18)}
                </text>
              )}

              {isCompleted && (winnerLogo || winnerTag) && (
                <g>
                  <circle cx="1670" cy={y + (winnerLogo ? 62 : 74)} r={winnerLogo ? 36 : 40} fill="#0A2540" stroke="#48CAE4" strokeWidth="3" />
                  {winnerLogo ? (
                    <>
                      <image
                        x="1643"
                        y={y + 35}
                        width="54"
                        height="54"
                        preserveAspectRatio="xMidYMid meet"
                        href={winnerLogo}
                        style={{ mixBlendMode: 'lighten' }}
                      />
                      {winnerTag && (
                        <g>
                          <rect x="1622" y={y + 104} width="96" height="24" rx="5" fill="#0A2540" />
                          <text x="1670" y={y + 123} fontFamily={FONT} fontWeight="800" fontSize="18" fill="#FFFFFF" textAnchor="middle">
                            {winnerTag}
                          </text>
                        </g>
                      )}
                    </>
                  ) : (
                    <text x="1670" y={y + 82} fontFamily={FONT} fontWeight="800" fontSize="22" fill="#FFFFFF" textAnchor="middle">
                      {winnerTag.slice(0, 4)}
                    </text>
                  )}
                </g>
              )}

              {/* Game number & map name */}
              <text
                x="1782"
                y={y + 58}
                fontFamily={FONT}
                fontWeight="800"
                fontSize={isActive ? 25 : 28}
                fill={isActive ? '#023E8A' : '#BEE2F8'}
                textAnchor="start"
              >
                {gameLabel}
              </text>
              <text
                x="1782"
                y={y + 110}
                fontFamily={FONT}
                fontWeight="800"
                fontSize={mapSize}
                fill={isActive ? '#0A2540' : '#FFFFFF'}
                textAnchor="start"
              >
                {mapName.slice(0, 14)}
              </text>

              {/* Status pill on active match */}
              {isActive && (
                <g>
                  <path
                    d={`M1930 ${y + 26}H2008.4Q2012 ${y + 26} 2012 ${y + 29.6}V${y + 44}Q2012 ${y + 62} 1994 ${y + 62}H1915.6Q1912 ${y + 62} 1912 ${y + 58.4}V${y + 44}Q1912 ${y + 26} 1930 ${y + 26}Z`}
                    fill={isLive ? '#E11D48' : '#023E8A'}
                  />
                  <text
                    x="1962"
                    y={y + 51}
                    fontFamily={FONT}
                    fontWeight="800"
                    fontSize="18"
                    fill="#FFFFFF"
                    textAnchor="middle"
                  >
                    {isLive ? 'LIVE NOW' : 'NEXT UP'}
                  </text>
                </g>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
