import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { resolveBroadcastMediaUrl } from '../utils/broadcastThemes';
import { JrSkullEmblem } from './JollyRogerFinalPoster';
import { JrEmberField } from './JollyRogerArt';

const PLANK_ROWS = Array.from({ length: 10 }, (_, i) => i);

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

function formatClock(totalSec) {
  const s = Math.max(0, Math.floor(Number(totalSec) || 0));
  if (s >= 3600) {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  }
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

function formatStatus(status) {
  if (status === 'Completed (Winner)') return 'COMPLETED';
  if (status === 'Live') return 'LIVE NOW';
  if (status === 'Next Up') return 'NEXT UP';
  return 'UPCOMING';
}

function buildPlaquePath(x0, y0, w, h) {
  const x1 = x0 + w;
  const y1 = y0 + h;
  return `M${x0} ${y0}H${x1}L${x1 - w * 0.034} ${y0 + h * 0.3}L${x1} ${y0 + h * 0.55}L${x1 - w * 0.02} ${y0 + h * 0.8}L${x1} ${y1}H${x0}L${x0 + w * 0.024} ${y0 + h * 0.7}L${x0} ${y0 + h * 0.45}L${x0 + w * 0.034} ${y0 + h * 0.2}Z`;
}

function splitHeadline(raw) {
  const clean = String(raw || 'STREAM STARTING SOON').trim().toUpperCase();
  if (clean === 'STREAM STARTS IN' || clean === 'STREAM STARTING SOON') {
    return ['STREAM', 'STARTING SOON'];
  }
  const words = clean.split(/\s+/);
  if (words.length <= 1) return [clean, ''];
  return [words[0], words.slice(1).join(' ')];
}

/**
 * Exact Black Flag pirate SVG Starting Screen (1428x803) for Jolly Roger.
 * Preserves live countdown, highlight video/YouTube/image/transparent OBS window,
 * and scheduled daily game cards dynamically inside starting_screen_pirate.svg geometry.
 */
export default function JollyRogerStartingScreen({
  streamStarts = {},
  schedule = {},
  header = {},
  obsMode = false
}) {
  const uid = useId().replace(/:/g, '');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const videoRef = useRef(null);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 200);
    return () => clearInterval(id);
  }, []);

  const durationSec = Math.max(10, Number(streamStarts?.durationSec) || 300);
  const baseRemSec = Number.isFinite(Number(streamStarts?.remainingSec))
    ? Math.max(0, Number(streamStarts.remainingSec))
    : durationSec;
  const isRunning = Boolean(streamStarts?.isRunning && streamStarts?.startedAtMs);
  const liveRemainingSec = isRunning
    ? Math.max(0, baseRemSec - (nowMs - Number(streamStarts.startedAtMs)) / 1000)
    : baseRemSec;
  const isZero = liveRemainingSec <= 0.1;
  const clockText = isZero ? 'LIVE' : formatClock(Math.ceil(liveRemainingSec));

  const fixtures = Array.isArray(schedule?.fixtures) ? schedule.fixtures : [];
  const totalMatches = Math.max(1, Math.min(12, Number(schedule?.totalMatches) || fixtures.length || 6));
  const dailyGames = useMemo(() => (
    Array.from({ length: totalMatches }, (_, idx) => {
      const f = fixtures[idx];
      const matchNumber = Number(f?.matchNumber) || idx + 1;
      return {
        key: f?.id || `jr-ss-g-${matchNumber}`,
        matchNumber,
        label: String(f?.label || `GAME ${matchNumber}`).toUpperCase(),
        mapName: String(f?.mapName || 'TBD').toUpperCase(),
        mapPhoto: resolveBroadcastMediaUrl(f?.mapPhoto),
        startTime: String(f?.startTime || '').trim().toUpperCase(),
        status: f?.status || 'Upcoming'
      };
    })
  ), [fixtures, totalMatches]);

  const activeFixture = dailyGames.find((g) => g.status === 'Live')
    || dailyGames.find((g) => g.status === 'Next Up')
    || dailyGames[0]
    || null;

  const activeHighlight = schedule?.highlightConfig || {};
  const isLocalUpload = streamStarts?.videoSource === 'local_file';
  const isTransparent = streamStarts?.videoSource === 'transparent'
    || (!isLocalUpload && activeHighlight.mode === 'transparent');
  const mode = isLocalUpload ? 'local_file' : (activeHighlight.mode || 'url');
  const youtubeEmbed = !isTransparent && !isLocalUpload && mode === 'youtube'
    ? resolveYoutubeEmbed(activeHighlight.youtubeUrl || activeHighlight.url)
    : '';
  const activeMediaSrc = isTransparent
    ? ''
    : isLocalUpload
      ? resolveBroadcastMediaUrl(streamStarts.localVideoUrl)
      : (mode === 'local_file'
          ? resolveBroadcastMediaUrl(activeHighlight.localFileUrl)
          : mode === 'image'
            ? resolveBroadcastMediaUrl(activeHighlight.imageUrl || activeHighlight.url)
            : resolveBroadcastMediaUrl(activeHighlight.url));

  const heroSrc = activeMediaSrc || (!isTransparent && mode !== 'youtube' ? (activeFixture?.mapPhoto || '') : '');

  useEffect(() => {
    const vid = videoRef.current;
    if (vid && heroSrc && !isImagePath(heroSrc) && typeof vid.play === 'function') {
      vid.play().catch(() => {});
    }
  }, [heroSrc]);

  const brandName = String(header?.brand || schedule?.header?.brand || 'FREE FIRE WORLD SERIES').trim().toUpperCase();
  const brandLogo = header?.logo || '';
  const rawSub = String(header?.subtitle || schedule?.header?.subtitle || '').trim().toUpperCase();
  const subParts = rawSub.split(/[•|]/).map((s) => s.trim()).filter(Boolean);
  const badgeSub = subParts[0] ? `• ${subParts[0]}` : '• GRAND FINALS';
  const dayPillText = rawSub || 'DAY 6 | SESSION 1';
  const dayPillW = Math.min(340, Math.max(252, Math.round(dayPillText.length * 12 + 56)));
  const dayPillX = 1382 - dayPillW;

  const [headlineLine1, headlineLine2] = splitHeadline(streamStarts?.headline);
  const tagline = String(streamStarts?.tagline || 'LIVE BROADCAST').trim().toUpperCase();
  const socialsText = String(streamStarts?.socialsText || 'YOUTUBE • TWITCH').trim().toUpperCase();
  const clockW = clockText.length > 5 ? 184 : 140;
  const clockX = 354 - clockW / 2;

  const cardRows = dailyGames.slice(0, 6);
  const nCards = Math.max(1, cardRows.length);
  const cardGap = 20;
  const cardW = nCards === 6 ? 208 : Math.min(260, Math.floor((1348 - cardGap * (nCards - 1)) / nCards));
  const totalCardsW = nCards * cardW + (nCards - 1) * cardGap;
  const cardStartX = nCards === 6 ? 40 : Math.round((1428 - totalCardsW) / 2);

  return (
    <div
      data-design="jolly-roger"
      className={`jolly-start-stage relative overflow-hidden select-none box-border ${
        obsMode ? 'w-[1085px] h-[610px]' : 'w-full aspect-video rounded-md border border-[#7C756D]/60'
      }`}
      style={{
        backgroundColor: obsMode && isTransparent ? 'transparent' : '#181412',
        fontFamily: "'Barlow Condensed', sans-serif"
      }}
    >
      {/* Right hanging Map Preview / Highlights Media Viewport (x=710..1360, y=176..506) */}
      <div
        className="absolute z-10 overflow-hidden flex items-center justify-center"
        style={{
          left: '49.7199%',
          top: '21.9178%',
          width: '45.5182%',
          height: '41.0959%',
          backgroundColor: isTransparent ? 'transparent' : '#181412'
        }}
      >
        {isTransparent ? (
          obsMode ? null : (
            <div className="text-center px-6 space-y-1">
              <div className="font-bold text-xl uppercase tracking-wider text-[#F5F2EC]">
                TRANSPARENT OBS WINDOW
              </div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#7C756D]">
                Place your replay or capture source underneath this Browser Source.
              </div>
            </div>
          )
        ) : mode === 'youtube' && youtubeEmbed ? (
          <iframe
            src={youtubeEmbed}
            title="Starting Soon Preview"
            className="w-full h-full border-0"
            allow="autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
          />
        ) : heroSrc ? (
          mode === 'image' || isImagePath(heroSrc) ? (
            <img src={heroSrc} alt={activeFixture?.mapName || 'Map Preview'} className="w-full h-full object-cover" />
          ) : (
            <video
              ref={videoRef}
              key={heroSrc}
              src={heroSrc}
              autoPlay
              muted
              loop
              playsInline
              className="w-full h-full object-cover"
            />
          )
        ) : (
          <div className="text-center px-6">
            {activeFixture?.mapName && activeFixture.mapName !== 'TBD' && (
              <div className="font-bold text-3xl uppercase tracking-[0.18em] text-[#F5F2EC]/80">
                {activeFixture.mapName}
              </div>
            )}
            <div className="text-xs font-bold uppercase tracking-[0.14em] text-[#7C756D] mt-1">
              Configure a Map Photo, Video URL, YouTube clip, or Transparent OBS window
            </div>
          </div>
        )}
      </div>

      {/* Exact starting_screen_pirate.svg Overlay */}
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 1428 803"
        preserveAspectRatio="xMidYMid meet"
        className="relative z-20 w-full h-full block pointer-events-none"
        role="img"
        aria-label={`${headlineLine1} ${headlineLine2}`.trim()}
      >
        <defs>
          <mask id={`jr-ss-hole-${uid}`}>
            <rect width="1428" height="803" fill="#FFFFFF" />
            <path d="M710 176H1360V506H710Z" fill="#000000" />
          </mask>
        </defs>

        {/* Weathered dark plank backdrop + crimson frame (cut open at x=710..1360, y=176..506) */}
        <g mask={`url(#jr-ss-hole-${uid})`}>
          <path d="M0 0H1428V803H0Z" fill="#181412" />
          {PLANK_ROWS.map((i) => {
            const y = i * 86;
            const seams = i % 2 === 0 ? [120, 580, 1040] : [350, 810, 1270];
            return (
              <g key={`pl-${y}`}>
                <path d={`M0 ${y}H1428`} fill="none" stroke="#000" strokeWidth="4" opacity="0.5" />
                {seams.map((sx) => (
                  <React.Fragment key={`sm-${sx}`}>
                    <path d={`M${sx} ${y}v86`} fill="none" stroke="#000" strokeWidth="3" opacity="0.5" />
                    <circle cx={sx + 14} cy={y + 16} r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
                  </React.Fragment>
                ))}
                <path d={`M60 ${y + 34}h257.04M785.4 ${y + 60}h314.16`} fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.25" />
              </g>
            );
          })}
          {/* Rising embers masked away from the transparent OBS/video cutout */}
          <JrEmberField width={1428} height={803} count={26} />
          {/* Torn-edge crimson outer frame around map preview */}
          <path className="jr-ss-preview-frame" d="M696 162H1374L1364 269.4L1374 358.9L1368.0 448.4L1374 520H696L703.0 412.6L696 323.1L706 233.6Z" fill="#9E1B1B" stroke="#7C756D" strokeWidth="2" />
        </g>

        {/* Right Map Preview suspension chains (drawn behind day badge so text stays crisp) */}
        {[724, 1344].map((cx) => (
          <React.Fragment key={`ch-${cx}`}>
            {Array.from({ length: 9 }, (_, i) => (
              <ellipse key={i} cx={cx} cy={22 + i * 18} rx={i % 2 === 0 ? 3 : 6} ry="12" fill="none" stroke="#7C756D" strokeWidth="3" />
            ))}
          </React.Fragment>
        ))}

        {/* Outer dashed rope border & 4 corner crimson rivets */}
        <path d="M18 18H1410V785H18Z" fill="none" stroke="#7C756D" strokeWidth="10" />
        <path className="jr-rope-dash" d="M18 18H1410V785H18Z" fill="none" stroke="#181412" strokeWidth="10" strokeDasharray="4 11" />
        {[
          [18, 18],
          [18, 785],
          [1410, 18],
          [1410, 785]
        ].map(([cx, cy]) => (
          <React.Fragment key={`${cx}-${cy}`}>
            <circle cx={cx} cy={cy} r="16" fill="#9E1B1B" stroke="#7C756D" strokeWidth="4" />
            <circle cx={cx} cy={cy} r="5" fill="#F5F2EC" />
          </React.Fragment>
        ))}

        {/* Top-left tournament logo & title */}
        {brandLogo ? (
          <image x="48" y="44" width="92" height="92" preserveAspectRatio="xMidYMid meet" href={brandLogo} />
        ) : (
          <JrSkullEmblem x={94} y={90} scale={0.62} />
        )}
        <text x="156" y="84" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize={brandName.length > 26 ? 24 : 30} fill="#F5F2EC" textAnchor="start">
          {brandName.slice(0, 32)}
        </text>
        <text x="156" y="122" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="26" fill="#9E1B1B" textAnchor="start">
          {badgeSub.slice(0, 28)}
        </text>

        {/* Top-right crimson swallowtail day/session badge */}
        <g className="jr-ss-daypill">
          <path d={`M${dayPillX} 48H1382L1362 78L1382 108H${dayPillX}Z`} fill="#9E1B1B" stroke="#7C756D" strokeWidth="2" />
          <text x={dayPillX + (dayPillW - 12) / 2} y="88" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize={dayPillText.length > 22 ? 22 : 28} fill="#F5F2EC" textAnchor="middle">
            {dayPillText.slice(0, 28)}
          </text>
        </g>

        {/* Left crimson hanging hero banner (rod fixed, banner sways) */}
        <g className="jr-ss-hero">
          <path d="M44 170H664V470L552.4 500L478.0 478L354.0 496L254.8 470L143.2 494L44 472Z" fill="#9E1B1B" stroke="#7C756D" strokeWidth="3" />
          <text x="354" y="292" fontFamily="Cinzel, serif" fontWeight="900" fontSize={headlineLine1.length > 8 ? 64 : 87} fill="#F5F2EC" textAnchor="middle">
            {headlineLine1}
          </text>
          {headlineLine2 && (
            <text x="354" y="388" fontFamily="Cinzel, serif" fontWeight="900" fontSize={headlineLine2.length > 14 ? 48 : 63} fill="#F5F2EC" textAnchor="middle">
              {headlineLine2}
            </text>
          )}
          <g className={`jr-ss-clock${isZero ? ' is-live' : ''}`}>
            <path d={buildPlaquePath(clockX, 414, clockW, 40)} fill="#181412" stroke="#7C756D" strokeWidth="2" />
            <text x="354" y="444" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="30" fill="#F5F2EC" textAnchor="middle" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {clockText}
            </text>
          </g>
          {/* Top pirate skull hat emblem (matches starting_screen_pirate.svg verbatim) */}
          <g className="jr-skull-anim" style={{ '--jr-d': '-0.6s' }}>
            <g transform="translate(354 200) scale(0.48)" aria-hidden="true">
              <path d="M0 -30C-24 -30 -34 -14 -32 4Q-31 16 -20 20L-17 38H17L20 20Q31 16 32 4C34 -14 24 -30 0 -30Z" fill="#F5F2EC" stroke="#181412" strokeWidth="3" />
              <circle cx="-13" cy="3" r="9" fill="#181412" />
              <circle cx="13" cy="3" r="9" fill="#181412" />
              <path d="M0 12L-5 22H5Z" fill="#181412" />
              <path d="M-9 28V38M0 28V38M9 28V38" fill="none" stroke="#181412" strokeWidth="3" />
              <path d="M-56 -18Q-30 -24 -24 -44Q0 -62 24 -44Q30 -24 56 -18Q28 -30 0 -24Q-28 -30 -56 -18Z" fill="#181412" stroke="#7C756D" strokeWidth="3" />
              <path d="M-30 -27Q0 -38 30 -27" fill="none" stroke="#9E1B1B" strokeWidth="7" />
              <circle cx="0" cy="-44" r="6" fill="#F5F2EC" />
            </g>
          </g>
        </g>
        <path d="M30 170H678" fill="none" stroke="#7C756D" strokeWidth="12" />
        <circle cx="30" cy="170" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        <circle cx="678" cy="170" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />

        {/* Corner rivets around map preview frame */}
        {[
          [712, 173],
          [1358, 173],
          [712, 509],
          [1358, 509]
        ].map(([cx, cy]) => (
          <circle key={`rv-${cx}-${cy}`} cx={cx} cy={cy} r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        ))}

        {/* Bottom-left seam skull */}
        <g className="jr-skull-anim" style={{ '--jr-d': '-1.6s' }}>
          <JrSkullEmblem x={696} y={505} scale={0.52} />
        </g>

        {/* TODAY'S SCHEDULE heading + curved rope */}
        <text x="44" y="566" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="28" letterSpacing="4" fill="#F5F2EC" textAnchor="start">
          TODAY’S SCHEDULE
        </text>
        <path d="M30 590Q714 620 1398 590" fill="none" stroke="#7C756D" strokeWidth="10" />
        <path className="jr-rope-dash" d="M30 590Q714 620 1398 590" fill="none" stroke="#181412" strokeWidth="10" strokeDasharray="4 11" />

        {/* Hanging Schedule Cards */}
        {cardRows.map((g, i) => {
          const x0 = cardStartX + i * (cardW + cardGap);
          const x1 = x0 + cardW;
          const cx = x0 + cardW / 2;
          const isActive = g.status === 'Next Up' || g.status === 'Live';
          const fill = isActive ? '#F5F2EC' : '#181412';
          const topColor = isActive ? '#9E1B1B' : '#7C756D';
          const mapColor = isActive ? '#181412' : '#F5F2EC';
          const statusColor = isActive ? '#181412' : '#F5F2EC';
          const topText = g.startTime ? `${g.label} • ${g.startTime}` : g.label;

          return (
            <g
              key={g.key}
              className={`jr-ss-card${isActive ? ' is-active' : ''}`}
              style={{
                '--jr-d': `${(0.18 + i * 0.07).toFixed(2)}s`,
                '--jr-sway-dur': `${(5.4 + (i % 3) * 0.55).toFixed(2)}s`,
                '--jr-sway-deg': i % 2 === 0 ? '0.8deg' : '-0.8deg'
              }}
            >
              <ellipse cx={x0 + 40} cy="602" rx="3" ry="12" fill="none" stroke="#7C756D" strokeWidth="3" />
              <ellipse cx={x0 + 40} cy="620" rx="6" ry="12" fill="none" stroke="#7C756D" strokeWidth="3" />
              <ellipse cx={x1 - 38} cy="602" rx="3" ry="12" fill="none" stroke="#7C756D" strokeWidth="3" />
              <ellipse cx={x1 - 38} cy="620" rx="6" ry="12" fill="none" stroke="#7C756D" strokeWidth="3" />
              <path
                d={`M${x0} 636H${x1}L${x1 - 10} 666.0L${x1} 691.0L${x1 - 6} 716.0L${x1} 736H${x0}L${x0 + 7} 706.0L${x0} 681.0L${x0 + 10} 656.0Z`}
                fill={fill}
                stroke="#9E1B1B"
                strokeWidth="3"
              />
              <path d={`M${x0 + 16.64} 666.0h45.76`} fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
              <path d={`M${x0 + cardW * 0.55} 704.0h45.76`} fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
              <path d={`M${x0 + cardW * 0.3} 722.0h45.76`} fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
              <circle cx={x0 + 16} cy="647" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
              <circle cx={x1 - 16} cy="647" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
              <circle cx={x0 + 16} cy="725" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
              <circle cx={x1 - 16} cy="725" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
              <text x={cx} y="664" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize={topText.length > 16 ? 17 : 20} fill={topColor} textAnchor="middle">
                {topText.slice(0, 20)}
              </text>
              <text x={cx} y="700" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize={g.mapName.length > 10 ? 27 : 34} fill={mapColor} textAnchor="middle">
                {g.mapName.slice(0, 12)}
              </text>
              <text x={cx} y="725" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="16" fill={statusColor} textAnchor="middle">
                {formatStatus(g.status)}
              </text>
            </g>
          );
        })}

        {/* Footer */}
        <text x="48" y="772" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="24" fill="#F5F2EC" textAnchor="start">
          {`${tagline} • ${brandName}`.slice(0, 56)}
        </text>
        <text x="1380" y="772" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="22" fill="#7C756D" textAnchor="end">
          {`LIVE ON: ${socialsText}`.slice(0, 62)}
        </text>
      </svg>
    </div>
  );
}
