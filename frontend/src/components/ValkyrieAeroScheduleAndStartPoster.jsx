import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { resolveBroadcastMediaUrl } from '../utils/broadcastThemes';
import { resolveStandingsLogo } from '../utils/authApi';

const VA = {
  bg: '#080a0f',
  panel: '#181d29',
  slate: '#475569',
  muted: '#94a3b8',
  accent: '#ff2a4b',
  silver: '#e2e8f0',
  text: '#f8fafc'
};

const FONT = "'Barlow Condensed', sans-serif";
const FONT_TECH = "'Chakra Petch', 'Barlow Condensed', sans-serif";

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

function formatStartStatus(status) {
  if (status === 'Completed (Winner)') return 'COMPLETED';
  if (status === 'Live') return 'LIVE NOW';
  if (status === 'Next Up') return 'NEXT UP';
  return 'UPCOMING';
}

/**
 * Valkyrie Aero Stream Starting Soon (1920x1080) & Game Schedule (2048x1151)
 * matching starting_screen.svg and game_schedule_ui.svg in Valkyrie Aero colors.
 */
export default function ValkyrieAeroScheduleAndStartPoster({
  variant = 'starting', // 'starting' | 'schedule'
  streamStarts = {},
  schedule = {},
  header = {},
  highlightConfig = {},
  fixtures = [],
  obsMode = false
}) {
  const uid = useId().replace(/:/g, '');
  const dotId = `va-ss-dots-${uid}`;
  const mapClipId = `va-ss-map-${uid}`;
  const logoClipId = `va-gs-logo-${uid}`;

  const isStarting = variant === 'starting';
  const [nowMs, setNowMs] = useState(() => Date.now());
  const videoRef = useRef(null);
  const [videoError, setVideoError] = useState('');

  useEffect(() => {
    if (!isStarting) return undefined;
    const id = setInterval(() => setNowMs(Date.now()), 200);
    return () => clearInterval(id);
  }, [isStarting]);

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

  const resolvedFixtures = Array.isArray(fixtures) && fixtures.length > 0
    ? fixtures
    : (Array.isArray(schedule?.fixtures) ? schedule.fixtures : []);
  const totalMatches = Math.max(1, Math.min(12, Number(schedule?.totalMatches) || resolvedFixtures.length || 6));
  const dailyGames = useMemo(() => {
    return Array.from({ length: totalMatches }, (_, idx) => {
      const f = resolvedFixtures[idx];
      const matchNumber = Number(f?.matchNumber) || idx + 1;
      return {
        key: f?.id || `game-${matchNumber}`,
        matchNumber,
        label: String(f?.label || `GAME ${matchNumber}`).toUpperCase(),
        mapName: String(f?.mapName || 'TBD').toUpperCase(),
        mapPhoto: resolveBroadcastMediaUrl(f?.mapPhoto),
        startTime: String(f?.startTime || '').trim(),
        status: f?.status || 'Upcoming',
        winnerName: String(f?.winnerName || '').trim(),
        winnerTag: String(f?.winnerTag || '').trim(),
        winnerLogo: resolveStandingsLogo(f?.winnerLogo)
      };
    });
  }, [resolvedFixtures, totalMatches]);

  const activeHighlight = isStarting ? (schedule?.highlightConfig || {}) : (highlightConfig || {});
  const isLocalUpload = isStarting && streamStarts?.videoSource === 'local_file';
  const isTransparent = (isStarting && streamStarts?.videoSource === 'transparent')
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

  useEffect(() => {
    setVideoError('');
    if (!activeMediaSrc || isTransparent || (mode === 'youtube' && youtubeEmbed)) return;
    const vid = videoRef.current;
    if (vid && typeof vid.play === 'function') {
      vid.play().catch(() => {});
    }
  }, [activeMediaSrc, isTransparent, mode, youtubeEmbed]);

  const brandName = String(header?.brand || schedule?.header?.brand || '').trim().toUpperCase();
  const brandLogo = header?.logo || '';
  const daySub = String(header?.subtitle || schedule?.header?.subtitle || '').trim().toUpperCase();
  const socialsText = String(streamStarts?.socialsText || 'YOUTUBE • TWITCH').trim().toUpperCase();
  const tagline = String(streamStarts?.tagline || 'LIVE BROADCAST').trim().toUpperCase();
  const headline = String(streamStarts?.headline || 'STREAM STARTING SOON').trim().toUpperCase();

  const renderMedia = (placeholderTitle, placeholderSub) => {
    if (isTransparent) {
      return obsMode ? null : (
        <div className="text-center px-6 space-y-1">
          <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: '26px', color: VA.silver }}>
            TRANSPARENT OBS WINDOW CUTOUT
          </div>
          <div style={{ fontFamily: FONT_TECH, fontSize: '12px', color: VA.accent }}>
            Place your replay or capture source underneath this Browser Source.
          </div>
        </div>
      );
    }
    if (mode === 'youtube' && youtubeEmbed) {
      return <iframe src={youtubeEmbed} title="Media Preview" className="w-full h-full border-0" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />;
    }
    if (activeMediaSrc) {
      if (mode === 'image' || isImagePath(activeMediaSrc)) {
        return <img src={activeMediaSrc} alt="Media Preview" className="w-full h-full object-cover" />;
      }
      if (videoError) {
        return <div className="text-xs uppercase px-4 text-center" style={{ color: VA.accent }}>{videoError}</div>;
      }
      return (
        <video
          ref={videoRef}
          key={activeMediaSrc}
          src={activeMediaSrc}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          onCanPlay={(e) => { if (e.currentTarget?.paused) e.currentTarget.play().catch(() => {}); }}
          onError={() => setVideoError('Could not play video clip')}
          className="w-full h-full object-cover"
        />
      );
    }
    return (
      <div className="text-center px-8 space-y-1">
        <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: '26px', color: VA.silver, letterSpacing: '0.04em' }}>
          {placeholderTitle}
        </div>
        {placeholderSub && (
          <div style={{ fontFamily: FONT_TECH, fontSize: '13px', color: VA.accent }}>
            {placeholderSub}
          </div>
        )}
      </div>
    );
  };

  // =========================================================================
  // GAME SCHEDULE (2048 x 1151 — matches game_schedule_ui.svg)
  // =========================================================================
  if (!isStarting) {
    const titleText = String(header?.title || 'GAME SCHEDULE').toUpperCase();
    const metaLine = [brandName, daySub].filter(Boolean).join('  |  ');
    const cardSlots = dailyGames.slice(0, Math.min(12, dailyGames.length));
    const n = Math.max(1, cardSlots.length);
    const gap = 26;
    const totalW = 1984;
    const cardW = (totalW - gap * (n - 1)) / n;
    const isDense = n > 6;

    return (
      <div
        data-design="valkyrie-aero"
        className={`relative overflow-hidden select-none box-border ${
          obsMode ? 'w-[1085px] h-[610px]' : 'w-full aspect-video rounded-lg border border-[#475569]/40'
        }`}
        style={{ backgroundColor: obsMode && isTransparent ? 'transparent' : VA.bg }}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 2048 1151"
          preserveAspectRatio="xMidYMid meet"
          className="absolute inset-0 w-full h-full block pointer-events-none z-10"
          aria-hidden="true"
        >
          <defs>
            <clipPath id={logoClipId}>
              <circle cx="62" cy="62" r="34" />
            </clipPath>
          </defs>

          {/* Outer matte frame (leaves 32..2016 x 130..785 transparent) */}
          <path d="M0 0H2048V130H0ZM0 130H32V1151H0ZM2016 130H2048V1151H2016Z" fill={VA.bg} />
          <path d="M0 1135H2048V1151H0ZM32 785H2016V800H32Z" fill={VA.bg} />
          {!obsMode && <rect x="32" y="130" width="1984" height="655" fill={isTransparent ? 'none' : VA.bg} />}

          {/* Header emblem & title */}
          <circle cx="62" cy="62" r="38" fill={VA.panel} stroke={VA.accent} strokeWidth="5" />
          {brandLogo ? (
            <image
              x="28"
              y="28"
              width="68"
              height="68"
              href={brandLogo}
              preserveAspectRatio="xMidYMid meet"
              clipPath={`url(#${logoClipId})`}
            />
          ) : (
            <path d="M68 36L46 68H62L54 90L80 56H64Z" fill={VA.silver} />
          )}
          <text x="120" y="70" fontFamily={FONT} fontWeight="700" fontSize="54" fill={VA.silver}>
            {titleText}
          </text>
          {metaLine && (
            <text x="122" y="108" fontFamily={FONT} fontWeight="700" fontSize="21" fill={VA.accent}>
              {metaLine}
            </text>
          )}
          <path d="M1620 62H1850" fill="none" stroke={VA.accent} strokeWidth="6" />
          <path d="M1880 62H2010" fill="none" stroke={VA.silver} strokeWidth="6" />

          {/* Stage border & geometric accents */}
          <path d="M32 130H2016V785H32Z" fill="none" stroke={VA.panel} strokeWidth="10" />
          <path d="M200 130H560M1488 785H1848" fill="none" stroke={VA.silver} strokeWidth="22" />
          {Array.from({ length: 7 }, (_, c) =>
            [152, 166, 180].map((cy) => (
              <circle key={`d-${c}-${cy}`} cx={1900 + c * 14} cy={cy} r="2" fill={VA.slate} />
            ))
          )}
          <path d="M32 320V600M2016 320V600M400 130H1648M400 785H1648" fill="none" stroke={VA.slate} strokeWidth="2" />
          <circle cx="1976" cy="745" r="40" fill="none" stroke={VA.silver} strokeWidth="6" strokeDasharray="63 189" />
          <circle cx="72" cy="170" r="28" fill="none" stroke={VA.accent} strokeWidth="5" strokeDasharray="44 200" />

          {/* Bottom match fixture cards (expanded height for larger map previews) */}
          {cardSlots.map((g, i) => {
            const x = 32 + i * (cardW + gap);
            const r = Math.min(44, cardW * 0.14);
            const isNext = g.status === 'Next Up' || g.status === 'Live';
            const isDone = g.status === 'Completed (Winner)';
            const clipId = `va-gs-card-${uid}-${i}`;
            const imgX = x + Math.min(20, cardW * 0.065);
            const imgW = cardW - Math.min(40, cardW * 0.13);
            const cOff = 22;
            const imgPath = `M${imgX + cOff} 830H${imgX + imgW - cOff}L${imgX + imgW} 852V1030H${imgX}V852Z`;
            const cardPath = `M${x} 805H${x + cardW - r}Q${x + cardW} 805 ${x + cardW} ${805 + r}V1135H${x + r}Q${x} 1135 ${x} ${1135 - r}Z`;
            const cx = x + cardW / 2;

            return (
              <g key={g.key}>
                <path d={cardPath} fill={isNext ? VA.silver : VA.panel} stroke={VA.accent} strokeWidth="3" />
                {(g.mapPhoto || (isDone && g.winnerLogo)) && (
                  <>
                    <clipPath id={clipId}>
                      <path d={imgPath} />
                    </clipPath>
                    {g.mapPhoto && (
                      <image
                        x={imgX}
                        y="830"
                        width={imgW}
                        height="200"
                        preserveAspectRatio="xMidYMid slice"
                        clipPath={`url(#${clipId})`}
                        opacity={isDone ? '0.45' : '1'}
                        href={g.mapPhoto}
                      />
                    )}
                    {isDone && g.winnerLogo && (
                      <image
                        x={cx - 60}
                        y="870"
                        width="120"
                        height="120"
                        preserveAspectRatio="xMidYMid meet"
                        href={g.winnerLogo}
                        style={{ mixBlendMode: 'lighten' }}
                      />
                    )}
                    <path d={imgPath} fill="none" stroke={VA.accent} strokeWidth="4" />
                  </>
                )}
                {!g.mapPhoto && !(isDone && g.winnerLogo) && (
                  <text
                    x={cx}
                    y="945"
                    fontFamily={FONT}
                    fontWeight="700"
                    fontSize={isDense ? '24' : '34'}
                    fill={isNext ? VA.bg : VA.accent}
                    textAnchor="middle"
                  >
                    {isDone && (g.winnerTag || g.winnerName) ? (g.winnerTag || g.winnerName).toUpperCase() : (g.startTime || 'TBD')}
                  </text>
                )}
                <text
                  x={cx}
                  y="1074"
                  fontFamily={FONT}
                  fontWeight="700"
                  fontSize={isDense ? '26' : '36'}
                  fill={isNext ? VA.bg : VA.text}
                  textAnchor="middle"
                >
                  {g.mapName}
                </text>
                <text
                  x={cx}
                  y="1114"
                  fontFamily={FONT}
                  fontWeight="700"
                  fontSize={isDense ? '20' : '28'}
                  fill={isNext ? VA.bg : VA.silver}
                  textAnchor="middle"
                >
                  {g.label}
                </text>
                {isNext && (
                  <>
                    <rect x={x + cardW - 120} y="807" width="116" height="30" rx="15" fill={VA.bg} />
                    <text x={x + cardW - 62} y="829" fontFamily={FONT} fontWeight="700" fontSize="19" fill={VA.accent} textAnchor="middle">
                      {g.status === 'Live' ? 'LIVE NOW' : 'NEXT UP'}
                    </text>
                  </>
                )}
              </g>
            );
          })}
        </svg>

        {/* Center Highlight Media Stage */}
        <div
          className="absolute z-0 flex items-center justify-center overflow-hidden"
          style={{
            left: '1.5625%',
            top: '11.2945%',
            width: '96.875%',
            height: '56.9070%',
            backgroundColor: isTransparent ? 'transparent' : VA.bg
          }}
        >
          {renderMedia(
            'AFTER-MATCH HIGHLIGHTS DISPLAY STAGE',
            'Configure a Video URL, YouTube clip, Local File upload, Image, or Transparent OBS window on the left.'
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // STREAM STARTING SOON (1920 x 1080 — matches updated starting_screen.svg)
  // =========================================================================
  const startCards = dailyGames.slice(0, Math.min(12, dailyGames.length));
  const sn = Math.max(1, startCards.length);
  const sGap = 36;
  const sTotalW = 1800;
  const sCardW = (sTotalW - sGap * (sn - 1)) / sn;
  const sDense = sn > 6;
  const nextFixture = startCards.find((g) => g.status === 'Next Up' || g.status === 'Live') || startCards[0] || null;
  const fallbackMapPhoto = !isTransparent && !activeMediaSrc && !youtubeEmbed ? (nextFixture?.mapPhoto || '') : '';
  const hasDynamicMedia = Boolean(youtubeEmbed || activeMediaSrc);

  // Split headline across top white line + bottom crimson line (matches STREAM / STARTING SOON)
  const headWords = headline.split(/\s+/).filter(Boolean);
  const headTop = headWords[0] || 'STREAM';
  const headBot = headWords.slice(1).join(' ') || 'STARTING SOON';
  const headTopSize = headTop.length <= 7 ? 165 : 132;
  const headBotSize = headBot.length <= 13 ? 126 : headBot.length <= 18 ? 96 : 78;
  const brandSize = brandName.length <= 22 ? 46 : 36;
  const pillRight = clockText.length > 5 ? 470 : 420;

  // Progress bar ends at the active Next Up / Live card node (or last Completed card)
  const activeIdx = startCards.findIndex((g) => g.status === 'Next Up' || g.status === 'Live');
  const lastDoneIdx = startCards.reduce((acc, g, i) => (g.status === 'Completed (Winner)' ? i : acc), -1);
  const progIdx = activeIdx >= 0 ? activeIdx : lastDoneIdx;
  const progressEndX = progIdx >= 0 ? 60 + progIdx * (sCardW + sGap) + sCardW / 2 : 40;

  // Exact semicircle + right rectangle path normalized to x=795..1920 (1125), y=0..770 (770)
  const mapSvgPath = 'M1180 0H1920V770H1180A385 385 0 0 1 1180 0Z';
  const mapObjPath = 'M 0.342222 0 H 1 V 1 H 0.342222 A 0.342222 0.5 0 0 1 0.342222 0 Z';
  const metaSub = [daySub || 'PRE-SHOW'].filter(Boolean).join('  •  ');

  return (
    <div
      data-design="valkyrie-aero"
      className={`relative overflow-hidden select-none box-border ${
        obsMode ? 'w-[1085px] h-[610px]' : 'w-full aspect-video rounded-lg border border-[#475569]/40'
      }`}
      style={{ backgroundColor: obsMode && isTransparent ? 'transparent' : VA.bg }}
    >
      {/* ObjectBoundingBox clipPath so HTML <video>/<iframe> matches the curved right map edge at any scale */}
      <svg width="0" height="0" className="absolute pointer-events-none" aria-hidden="true">
        <defs>
          <clipPath id={mapClipId} clipPathUnits="objectBoundingBox">
            <path d={mapObjPath} />
          </clipPath>
        </defs>
      </svg>

      {/* Right semicircle media slot */}
      <div
        className="absolute z-10 overflow-hidden flex items-center justify-center"
        style={{
          left: '41.40625%',
          top: '0%',
          width: '58.59375%',
          height: '71.2963%',
          clipPath: `url(#${mapClipId})`,
          backgroundColor: isTransparent ? 'transparent' : VA.panel
        }}
      >
        {hasDynamicMedia ? (
          renderMedia('MAP PREVIEW', '')
        ) : isTransparent ? (
          renderMedia('', '')
        ) : fallbackMapPhoto ? (
          <img src={fallbackMapPhoto} alt={nextFixture?.mapName || 'Map'} className="w-full h-full object-cover" />
        ) : (
          <div className="text-center pl-24">
            <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: '34px', color: VA.silver }}>
              {nextFixture?.mapName || 'MAP PREVIEW'}
            </div>
          </div>
        )}
      </div>

      {/* Main 1920x1080 Valkyrie Aero vector layer */}
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 1920 1080"
        preserveAspectRatio="xMidYMid meet"
        className="absolute inset-0 w-full h-full block pointer-events-none z-20"
        role="img"
        aria-label={headline}
      >
        <defs>
          <pattern id={dotId} x="30" y="180" width="34" height="34" patternUnits="userSpaceOnUse">
            <circle cx="0" cy="0" r="1.6" fill={VA.slate} />
          </pattern>
          <mask id={`va-ss-hole-${uid}`}>
            <rect width="1920" height="1080" fill="white" />
            <path d={mapSvgPath} fill="black" />
          </mask>
        </defs>

        {/* Background, dot grid, and outer rings clipped outside the video window */}
        <g mask={`url(#va-ss-hole-${uid})`}>
          <rect width="1920" height="1080" fill={VA.bg} />
          <rect x="28" y="178" width="720" height="516" fill={`url(#${dotId})`} />
          <circle cx="1180" cy="385" r="425" fill="none" stroke={VA.silver} strokeWidth="3" strokeDasharray="90 26" />
          <circle cx="1180" cy="385" r="460" fill="none" stroke={VA.panel} strokeWidth="26" strokeDasharray="240 70" />
        </g>

        {/* Curved border along the edge of the video window */}
        <path d="M1180 0A385 385 0 0 0 1180 770H1920" fill="none" stroke={VA.accent} strokeWidth="10" />

        {/* Top-left chamfered tournament badge + title */}
        <path d="M70 50H190L220 80V170L190 200H70L40 170V80Z" fill={VA.panel} stroke={VA.silver} strokeWidth="3" />
        {brandLogo ? (
          <image x="75" y="70" width="110" height="110" href={brandLogo} preserveAspectRatio="xMidYMid meet" />
        ) : (
          <text x="130" y="140" fontFamily={FONT} fontWeight="700" fontSize="48" fill={VA.silver} textAnchor="middle">
            {(brandName || 'FF').slice(0, 3)}
          </text>
        )}
        <text x="250" y="112" fontFamily={FONT} fontWeight="700" fontSize={brandSize} letterSpacing="3" fill={VA.text} textAnchor="start">
          {brandName || 'LIVE TOURNAMENT'}
        </text>
        <text x="250" y="158" fontFamily={FONT} fontWeight="700" fontSize="28" letterSpacing="3" fill={VA.silver} textAnchor="start">
          {metaSub}
        </text>
        <path d="M250 180H640" fill="none" stroke={VA.accent} strokeWidth="4" />

        {/* Stacked display headline */}
        <text x="60" y="385" fontFamily={FONT} fontWeight="700" fontSize={headTopSize} letterSpacing="2" fill={VA.text} textAnchor="start">
          {headTop}
        </text>
        <text x="60" y="525" fontFamily={FONT} fontWeight="700" fontSize={headBotSize} letterSpacing="1" fill={VA.accent} textAnchor="start">
          {headBot}
        </text>

        {/* Countdown pill + socials line */}
        <path d={`M66 580H${pillRight}L${pillRight + 26} 606L${pillRight} 632H66Z`} fill={VA.panel} stroke={VA.slate} strokeWidth="2" />
        <circle cx="94" cy="606" r="9" fill={VA.accent} />
        <text x="118" y="616" fontFamily={FONT} fontWeight="700" fontSize="28" letterSpacing="3" fill={VA.text} textAnchor="start">
          {isZero ? 'STATUS' : 'STARTS IN'}
        </text>
        <text x="296" y="618" fontFamily={FONT} fontWeight="700" fontSize="34" letterSpacing="2" fill={VA.silver} textAnchor="start">
          {isZero ? 'LIVE NOW' : clockText}
        </text>
        <text x="66" y="692" fontFamily={FONT} fontWeight="700" fontSize="24" letterSpacing="2" fill={VA.muted} textAnchor="start">
          {`LIVE ON: ${socialsText}${brandName ? `  //  @${brandName.replace(/\s+/g, '_')}` : ''}`}
        </text>

        {/* Horizontal timeline + progress bar */}
        <path d="M40 820H1880" fill="none" stroke={VA.slate} strokeWidth="3" />
        <path d={`M40 820H${progressEndX}`} fill="none" stroke={VA.accent} strokeWidth="5" />
        <text x="60" y="792" fontFamily={FONT} fontWeight="700" fontSize="34" letterSpacing="4" fill={VA.silver} textAnchor="start">
          TODAY’S SCHEDULE
        </text>

        {startCards.map((g, i) => {
          const x = 60 + i * (sCardW + sGap);
          const cx = x + sCardW / 2;
          const isNext = g.status === 'Next Up' || g.status === 'Live';
          const isDone = g.status === 'Completed (Winner)';
          const notch = Math.min(20, sCardW * 0.12);
          const cardPath = `M${x} 862H${cx - notch}L${cx} 846L${cx + notch} 862H${x + sCardW}V960L${x + sCardW - 30} 990H${x}Z`;
          const statusLabel = isDone && (g.winnerTag || g.winnerName)
            ? (g.winnerTag || g.winnerName).toUpperCase()
            : formatStartStatus(g.status);
          const nodeFill = isNext ? VA.silver : isDone ? VA.accent : VA.bg;

          return (
            <g key={g.key}>
              <circle cx={cx} cy="820" r="15" fill={nodeFill} stroke={VA.accent} strokeWidth="4" />
              {isNext && (
                <circle cx={cx} cy="820" r="27" fill="none" stroke={VA.silver} strokeWidth="3" strokeDasharray="12 7" />
              )}
              <path
                d={cardPath}
                fill={isNext ? VA.silver : VA.panel}
                stroke={isNext ? VA.silver : VA.slate}
                strokeWidth="2"
              />
              <text
                x={x + 22}
                y="900"
                fontFamily={FONT}
                fontWeight="700"
                fontSize={sDense ? '19' : '24'}
                letterSpacing={sDense ? '1' : '3'}
                fill={isNext ? VA.bg : VA.accent}
                textAnchor="start"
              >
                {g.label}
              </text>
              <text
                x={x + sCardW - 22}
                y="900"
                fontFamily={FONT}
                fontWeight="700"
                fontSize={sDense ? '15' : '18'}
                letterSpacing="1"
                fill={isNext ? VA.bg : VA.muted}
                textAnchor="end"
              >
                {statusLabel}
              </text>
              <text
                x={x + 22}
                y="942"
                fontFamily={FONT}
                fontWeight="700"
                fontSize={sDense ? '26' : g.mapName.length > 10 ? '30' : '38'}
                letterSpacing="1"
                fill={isNext ? VA.bg : VA.text}
                textAnchor="start"
              >
                {g.mapName}
              </text>
              <text
                x={x + 22}
                y="976"
                fontFamily={FONT}
                fontWeight="700"
                fontSize={sDense ? '22' : '28'}
                letterSpacing="2"
                fill={isNext ? VA.bg : VA.silver}
                textAnchor="start"
              >
                {(g.startTime || 'TBD').replace(/\s*GMT.*$/i, '')}
              </text>
            </g>
          );
        })}

        {/* Bottom trapezoid broadcast strip */}
        <path d="M560 1080L600 1026H1320L1360 1080Z" fill={VA.accent} />
        <text x="960" y="1064" fontFamily={FONT} fontWeight="700" fontSize="30" letterSpacing="3" fill={VA.bg} textAnchor="middle">
          {brandName ? `${tagline}  •  ${brandName}` : tagline}
        </text>
      </svg>
    </div>
  );
}
