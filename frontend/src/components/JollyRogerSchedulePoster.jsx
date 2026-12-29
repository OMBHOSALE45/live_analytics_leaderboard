import React, { useId } from 'react';
import { resolveStandingsLogo } from '../utils/authApi';
import { JrSkullEmblem } from './JollyRogerFinalPoster';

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

function buildBannerPath(x0, y0, w, bodyH) {
  const x1 = x0 + w;
  const yb = y0 + bodyH;
  return `M${x0} ${y0}H${x1}V${yb}L${x0 + w * 0.82} ${yb + 30}L${x0 + w * 0.7} ${yb + 8}L${x0 + w * 0.5} ${yb + 26}L${x0 + w * 0.34} ${yb}L${x0 + w * 0.16} ${yb + 24}L${x0} ${yb + 2}Z`;
}

function buildBadgePath(x0, y0, w, h) {
  const x1 = x0 + w;
  const y1 = y0 + h;
  return `M${x0} ${y0}H${x1}L${x1 - 4.8} ${y0 + h * 0.3}L${x1} ${y0 + h * 0.55}L${x1 - 2.88} ${y0 + h * 0.8}L${x1} ${y1}H${x0}L${x0 + 3.36} ${y0 + h * 0.7}L${x0} ${y0 + h * 0.45}L${x0 + 4.8} ${y0 + h * 0.2}Z`;
}

/**
 * Exact Black Flag pirate SVG Game Schedule overlay (2048x1151) for Jolly Roger.
 * Keeps the center highlights display stage transparent when mode === 'transparent' in OBS mode.
 */
export default function JollyRogerSchedulePoster({
  header = {},
  highlightConfig = {},
  fixtures = [],
  obsMode = false
}) {
  const uid = useId().replace(/:/g, '');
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

  const hasMedia = (mode === 'youtube' && Boolean(youtubeEmbed)) || (!isTransparentCenter && Boolean(activeMediaSrc));
  const slots = Array.isArray(fixtures) ? fixtures : [];
  const totalSlots = slots.length;
  const cols = totalSlots <= 6 ? Math.max(1, totalSlots) : Math.ceil(totalSlots / 2);
  const rows = totalSlots <= 6 ? 1 : 2;
  const gapX = totalSlots === 6 ? 44 : 28;
  const areaLeft = 78;
  const areaWidth = 1900;
  const cardW = totalSlots === 6
    ? 280
    : Math.min(340, Math.floor((areaWidth - gapX * (cols - 1)) / cols));
  const totalRowWidth = cols * cardW + (cols - 1) * gapX;
  const startXBase = totalSlots === 6
    ? 78
    : areaLeft + Math.round((areaWidth - totalRowWidth) / 2);

  const titleText = String(header.title || 'GAME SCHEDULE').trim().toUpperCase();
  const subtitleText = [header.brand, header.subtitle]
    .map((v) => String(v || '').trim())
    .filter(Boolean)
    .join('  |  ')
    .toUpperCase() || 'FFWS GF2026';

  return (
    <div
      className={`jolly-sched-stage relative overflow-hidden select-none box-border ${
        obsMode ? 'w-[1085px] h-[610px]' : 'w-full'
      } ${obsMode && isTransparentCenter ? 'bg-transparent' : 'bg-[#181412]'}`}
      style={obsMode ? undefined : { aspectRatio: '2048 / 1151' }}
    >
      {/* Active Highlight Media Layer (inside dashed frame x=70..1978, y=172..768) */}
      <div
        className="absolute z-10 overflow-hidden flex items-center justify-center"
        style={{
          left: '3.418%',
          top: '14.9435%',
          width: '93.164%',
          height: '51.7811%',
          backgroundColor: isTransparentCenter ? 'transparent' : '#181412'
        }}
      >
        {isTransparentCenter ? (
          obsMode ? null : (
            <div className="text-center px-6 py-4 space-y-1 bg-[#181412]/90 border border-[#7C756D]">
              <div
                className="font-bold uppercase tracking-wider text-[#F5F2EC]"
                style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: '28px' }}
              >
                TRANSPARENT OBS WINDOW CUTOUT
              </div>
              <p
                className="text-[#7C756D] font-bold"
                style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: '15px' }}
              >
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
            <div
              className="text-center px-4 text-[#7C756D] font-bold"
              style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: '18px' }}
            >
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
        ) : null}
      </div>

      {/* Exact Black Flag Pirate SVG Overlay Frame, Header, Rope & Hanging Banners */}
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 2048 1151"
        preserveAspectRatio="xMidYMid meet"
        className="relative z-20 w-full h-full block pointer-events-none"
        aria-label={titleText}
      >
        {/* Outer frame mask matching game_schedule_pirate.svg (leaves highlights stage open when transparent) */}
        <path d="M0 0H2048V150H0ZM0 150H48V1151H0ZM2000 150H2048V1151H2000ZM48 790H2000V860H48ZM48 1120H2000V1151H48Z" fill="#181412" />
        {/* Solid dark strip behind bottom fixture banners so gaps remain dark even when highlights cutout is transparent */}
        <rect x="48" y="860" width="1952" height="260" fill="#181412" />
        {!isTransparentCenter && (
          <path d="M48 150H2000V790H48Z" fill="none" stroke="#181412" strokeWidth="2" />
        )}

        {/* Outer dashed rope border & corner crimson rivets */}
        <path d="M18 18H2030V1133H18Z" fill="none" stroke="#7C756D" strokeWidth="10" />
        <path d="M18 18H2030V1133H18Z" fill="none" stroke="#181412" strokeWidth="10" strokeDasharray="4 11" />
        {[
          [18, 18],
          [18, 1133],
          [2030, 18],
          [2030, 1133]
        ].map(([cx, cy]) => (
          <React.Fragment key={`${cx}-${cy}`}>
            <circle cx={cx} cy={cy} r="16" fill="#9E1B1B" stroke="#7C756D" strokeWidth="4" />
            <circle cx={cx} cy={cy} r="5" fill="#F5F2EC" />
          </React.Fragment>
        ))}

        {/* Top-left crimson pennant + skull/logo */}
        <path d="M60 36H160V106L142.0 136L130.0 114L110.0 132L94.0 106L76.0 130L60 108Z" fill="#9E1B1B" stroke="#7C756D" strokeWidth="3" />
        <path d="M46 36H174" fill="none" stroke="#7C756D" strokeWidth="12" />
        <circle cx="46" cy="36" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        <circle cx="174" cy="36" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        {header.logo ? (
          <image x="74" y="48" width="72" height="72" preserveAspectRatio="xMidYMid meet" href={header.logo} />
        ) : (
          <JrSkullEmblem x={110} y={80} scale={0.48} />
        )}

        {/* Header title & subtitle */}
        <text
          x="190"
          y="92"
          fontFamily="Cinzel, serif"
          fontWeight="900"
          fontSize={titleText.length > 20 ? 40 : 52}
          letterSpacing="0"
          fill="#F5F2EC"
          textAnchor="start"
        >
          {titleText}
        </text>
        <text
          x="192"
          y="130"
          fontFamily="Barlow Condensed, sans-serif"
          fontWeight="700"
          fontSize={subtitleText.length > 62 ? 20 : 25}
          letterSpacing="2"
          fill="#7C756D"
          textAnchor="start"
        >
          {subtitleText}
        </text>

        {/* Top-right skull & rope curve */}
        <JrSkullEmblem x={1900} y={84} scale={0.7} />
        <path d="M900 70Q1350 120 1800 70" fill="none" stroke="#7C756D" strokeWidth="10" />
        <path d="M900 70Q1350 120 1800 70" fill="none" stroke="#181412" strokeWidth="10" strokeDasharray="4 11" />

        {/* Center highlight stage frames */}
        <path d="M48 150H2000L1990 342.0L2000 502.0L1994.0 662.0L2000 790H48L55.0 598.0L48 438.0L58 278.0Z" fill="none" stroke="#9E1B1B" strokeWidth="10" />
        <path d="M70 172H1978V768H70Z" fill="none" stroke="#7C756D" strokeWidth="10" />
        <path d="M70 172H1978V768H70Z" fill="none" stroke="#181412" strokeWidth="10" strokeDasharray="4 11" />

        {!isTransparentCenter && !hasMedia && (
          <>
            <text x="1024" y="462" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="54" letterSpacing="0" fill="#F5F2EC" textAnchor="middle">
              AFTER-MATCH HIGHLIGHTS DISPLAY STAGE
            </text>
            <text x="1024" y="520" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="28" letterSpacing="0" fill="#7C756D" textAnchor="middle">
              Configure a Video URL, YouTube clip, Local File upload, Image, or Transparent OBS window on the left.
            </text>
          </>
        )}

        {/* Horizontal rope divider above match banners */}
        <path d="M48 838H2000" fill="none" stroke="#7C756D" strokeWidth="10" />
        <path d="M48 838H2000" fill="none" stroke="#181412" strokeWidth="10" strokeDasharray="4 11" />

        {/* Hanging Pirate Match Fixture Banners */}
        {slots.map((slot, idx) => {
          const row = rows === 1 ? 0 : Math.floor(idx / cols);
          const col = rows === 1 ? idx : idx % cols;
          const x0 = startXBase + col * (cardW + gapX);
          const x1 = x0 + cardW;
          const cx = x0 + cardW / 2;
          const y0 = rows === 1 ? 852 : (row === 0 ? 848 : 990);
          const bodyH = rows === 1 ? 232 : 106;
          const isCompleted = slot.status === 'Completed (Winner)';
          const isNextUp = slot.status === 'Next Up';
          const isLive = slot.status === 'Live';
          const isCream = isNextUp || isLive;

          const fill = isCompleted ? '#9E1B1B' : (isCream ? '#F5F2EC' : '#181412');
          const mapColor = isCream ? '#181412' : '#F5F2EC';
          const gameColor = isCream ? '#9E1B1B' : '#F5F2EC';
          const mapName = String(slot.mapName || 'BERMUDA').trim().toUpperCase();
          const gameLabel = String(slot.label || `GAME ${slot.matchNumber || idx + 1}`).trim().toUpperCase();
          const startTime = String(slot.startTime || 'TBD').trim().toUpperCase();
          const winnerLogo = resolveStandingsLogo(slot.winnerLogo);
          const winnerTag = String(slot.winnerTag || slot.winnerName || '').trim().toUpperCase();
          const mapPhoto = resolveMediaUrl(slot.mapPhoto);
          const showImgBox = rows === 1 && (Boolean(mapPhoto) || isCompleted || isCream);
          const imgX = x0 + 22;
          const imgY = y0 + 16;
          const imgW = cardW - 44;
          const imgH = 130;
          const clipId = `jr-sc-${uid}-${idx}`;

          return (
            <g key={slot.id || slot.matchNumber || idx}>
              <path d={buildBannerPath(x0, y0, cardW, bodyH)} fill={fill} stroke="#7C756D" strokeWidth="3" />
              <path d={`M${x0 - 14} ${y0}H${x1 + 14}`} fill="none" stroke="#7C756D" strokeWidth={rows === 1 ? 12 : 8} />
              <circle cx={x0 - 14} cy={y0} r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
              <circle cx={x1 + 14} cy={y0} r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />

              {rows === 1 ? (
                <>
                  {showImgBox ? (
                    <>
                      <clipPath id={clipId}>
                        <path d={`M${imgX} ${imgY}H${imgX + imgW}V${imgY + imgH}H${imgX}Z`} />
                      </clipPath>
                      <g clipPath={`url(#${clipId})`}>
                        <rect x={imgX} y={imgY} width={imgW} height={imgH} fill="#181412" />
                        {mapPhoto && (
                          <image
                            x={imgX}
                            y={imgY}
                            width={imgW}
                            height={imgH}
                            preserveAspectRatio="xMidYMid slice"
                            href={mapPhoto}
                          />
                        )}
                        {isCompleted && (
                          <rect x={imgX} y={imgY} width={imgW} height={imgH} fill="#181412" fillOpacity="0.28" />
                        )}
                      </g>
                      <path d={`M${imgX} ${imgY}H${imgX + imgW}V${imgY + imgH}H${imgX}Z`} fill="none" stroke="#7C756D" strokeWidth="3" />
                      {isCompleted && (
                        winnerLogo ? (
                          <image
                            x={cx - 46}
                            y={imgY + 12}
                            width="92"
                            height="92"
                            preserveAspectRatio="xMidYMid meet"
                            href={winnerLogo}
                          />
                        ) : winnerTag ? (
                          <text x={cx} y={imgY + 74} fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="34" fill="#F5F2EC" textAnchor="middle">
                            {winnerTag.slice(0, 6)}
                          </text>
                        ) : null
                      )}
                      {isCompleted && winnerTag && (
                        <>
                          <rect x={cx - 64} y={imgY + imgH - 22} width="128" height="22" fill="#181412" fillOpacity="0.88" />
                          <text x={cx} y={imgY + imgH - 5} fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="18" fill="#F5F2EC" textAnchor="middle">
                            {winnerTag.slice(0, 14)}
                          </text>
                        </>
                      )}
                      {!isCompleted && startTime && (
                        <>
                          <rect x={cx - 88} y={imgY + imgH / 2 - 16} width="176" height="32" fill="#181412" fillOpacity="0.82" />
                          <text x={cx} y={imgY + imgH / 2 + 8} fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="22" fill="#F5F2EC" textAnchor="middle">
                            {startTime}
                          </text>
                        </>
                      )}
                    </>
                  ) : (
                    <>
                      <JrSkullEmblem x={cx} y={y0 + 63} scale={0.62} />
                      <text
                        x={cx}
                        y={y0 + 136}
                        fontFamily="Barlow Condensed, sans-serif"
                        fontWeight="700"
                        fontSize={startTime.length > 18 ? 22 : 28}
                        fill={mapColor}
                        textAnchor="middle"
                      >
                        {startTime}
                      </text>
                    </>
                  )}

                  <text
                    x={cx}
                    y={y0 + 188}
                    fontFamily="Barlow Condensed, sans-serif"
                    fontWeight="700"
                    fontSize={mapName.length > 11 ? 30 : 36}
                    letterSpacing="0"
                    fill={mapColor}
                    textAnchor="middle"
                  >
                    {mapName}
                  </text>
                  <text
                    x={cx}
                    y={y0 + 224}
                    fontFamily="Barlow Condensed, sans-serif"
                    fontWeight="700"
                    fontSize="28"
                    letterSpacing="0"
                    fill={gameColor}
                    textAnchor="middle"
                  >
                    {gameLabel}
                  </text>

                  {(isNextUp || isLive) && (
                    <g>
                      <path d={buildBadgePath(x1 - 96, y0 - 10, 110, 40)} fill="#181412" stroke="#9E1B1B" strokeWidth="3" />
                      <text x={x1 - 41} y={y0 + 19} fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="22" fill="#F5F2EC" textAnchor="middle">
                        {isLive ? 'LIVE' : 'NEXT UP'}
                      </text>
                    </g>
                  )}
                </>
              ) : (
                <>
                  <text x={cx} y={y0 + 36} fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="24" fill={gameColor} textAnchor="middle">
                    {gameLabel}
                  </text>
                  <text x={cx} y={y0 + 66} fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="26" fill={mapColor} textAnchor="middle">
                    {mapName}
                  </text>
                  <text x={cx} y={y0 + 94} fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="18" fill={isCream ? '#9E1B1B' : '#7C756D'} textAnchor="middle">
                    {isCompleted ? (winnerTag || 'FINISHED') : startTime}
                  </text>
                </>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
