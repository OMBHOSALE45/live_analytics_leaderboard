import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { resolveBroadcastMediaUrl } from '../utils/broadcastThemes';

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

function roundDiagPath(x, y, w, h, rBig, rSmall = 8) {
  return `M${x + rBig} ${y}H${x + w - rSmall}Q${x + w} ${y} ${x + w} ${y + rSmall}V${y + h - rBig}Q${x + w} ${y + h} ${x + w - rBig} ${y + h}H${x + rSmall}Q${x} ${y + h} ${x} ${y + h - rSmall}V${y + rBig}Q${x} ${y} ${x + rBig} ${y}Z`;
}

/**
 * Frost Ice Crystal Stream Starting Soon screen (1428x803 native SVG) built directly from
 * starting_screen.svg in #EBF8FF/#BEE2F8, #023E8A, #0096C7, #48CAE4, #0A2540, #FFFFFF.
 */
export default function FrostIceStartingScreen({
  streamStarts = {},
  schedule = {},
  header = {},
  obsMode = false
}) {
  const uid = useId().replace(/:/g, '');
  const bgId = `fr-ss-bg-${uid}`;
  const blueId = `fr-ss-bl-${uid}`;
  const cardId = `fr-ss-cd-${uid}`;
  const maskId = `fr-ss-mk-${uid}`;
  const logoClipId = `fr-ss-lg-${uid}`;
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
        key: f?.id || `fr-ss-g-${matchNumber}`,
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

  const brandName = String(header?.brand || schedule?.header?.brand || 'TOURNAMENT').trim().toUpperCase();
  const brandLogo = header?.logo || '';
  const brandBadgeW = Math.min(540, Math.max(430, Math.round(brandName.length * 14 + 190)));
  const brandFontSize = brandName.length > 20 ? 21 : brandName.length > 15 ? 25 : 28;
  const rawSub = String(header?.subtitle || schedule?.header?.subtitle || '').trim().toUpperCase();
  const subParts = rawSub.split(/[•|]/).map((s) => s.trim()).filter(Boolean);
  const badgeSub = subParts[0] ? `• ${subParts[0]}` : '• LIVE';
  const dayPillText = rawSub || 'MATCH DAY';
  const headline = String(streamStarts?.headline || 'STREAM STARTING SOON').trim().toUpperCase();
  const headlineSize = headline.length <= 20 ? 82 : headline.length <= 26 ? 68 : 54;
  const tagline = String(streamStarts?.tagline || 'LIVE BROADCAST').trim().toUpperCase();
  const socialsText = String(streamStarts?.socialsText || 'YOUTUBE • TWITCH').trim().toUpperCase();

  const cardRows = dailyGames.slice(0, 6);
  const nCards = Math.max(1, cardRows.length);
  const cardGap = 12;
  const cardW = (1368 - cardGap * (nCards - 1)) / nCards;
  const pillW = clockText.length > 5 ? 200 : 140;
  const pillX = 714 - pillW / 2;
  const dayPillW = Math.min(340, Math.max(220, Math.round(dayPillText.length * 14 + 54)));
  const dayPillX = 1398 - dayPillW;

  return (
    <div
      data-design="theme-4-frost"
      className={`frost-start-stage relative overflow-hidden select-none box-border ${
        obsMode ? 'w-[1085px] h-[610px]' : 'w-full aspect-video rounded-lg border border-[#0096C7]/60'
      }`}
      style={{
        backgroundColor: obsMode && isTransparent ? 'transparent' : '#EBF8FF',
        fontFamily: FONT
      }}
    >
      {/* Top wavy hero preview media (behind masked SVG chrome so the wave seam clips cleanly) */}
      <div
        className="absolute left-0 top-0 w-full overflow-hidden flex items-center justify-center z-0"
        style={{
          height: '62.2665%',
          backgroundColor: isTransparent ? 'transparent' : '#0A2540',
          backgroundImage: isTransparent ? undefined : 'linear-gradient(135deg, #0A2540 0%, #023E8A 60%, #0096C7 100%)'
        }}
      >
        {isTransparent ? (
          obsMode ? null : (
            <div className="text-center px-6 space-y-1">
              <div className="font-extrabold text-2xl uppercase tracking-wider text-[#0096C7]">
                TRANSPARENT OBS HERO CUTOUT
              </div>
              <div className="text-xs font-semibold text-[#023E8A]">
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
          <div className="text-center px-6 pb-8">
            {activeFixture?.mapName && activeFixture.mapName !== 'TBD' && (
              <div className="font-extrabold text-3xl uppercase tracking-[0.18em] text-[#FFFFFF]/80">
                {activeFixture.mapName}
              </div>
            )}
            <div className="text-xs font-semibold uppercase tracking-[0.2em] text-[#BEE2F8]/80 mt-1">
              Configure a Map Photo, Video URL, YouTube clip, or Transparent OBS window
            </div>
          </div>
        )}
      </div>

      {/* Masked Frost Ice Crystal 1428x803 chrome & schedule cards */}
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 1428 803"
        preserveAspectRatio="xMidYMid meet"
        className="relative z-10 w-full h-full block pointer-events-none"
        role="img"
        aria-label={headline}
      >
        <defs>
          <linearGradient id={bgId} x1="0" y1="0" x2="1428" y2="803" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#EBF8FF" />
            <stop offset="100%" stopColor="#BEE2F8" />
          </linearGradient>
          <linearGradient id={blueId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#023E8A" />
            <stop offset="100%" stopColor="#0096C7" />
          </linearGradient>
          <linearGradient id={cardId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#DAF2FF" />
          </linearGradient>
          <mask id={maskId}>
            <rect x="0" y="0" width="1428" height="803" fill="#FFFFFF" />
            <path d="M0 0H1428V390Q1070 520 714 420T0 430Z" fill="#000000" />
          </mask>
          <clipPath id={logoClipId}>
            <circle cx="91" cy="85" r="41" />
          </clipPath>
        </defs>

        {/* Frosted ice lower body with wavy transparent hero cutout */}
        <rect x="0" y="0" width="1428" height="803" fill={`url(#${bgId})`} mask={`url(#${maskId})`} />

        {/* Triple cyan seam waves */}
        <path d="M0 430C357 375 571.2 485 928.2 430S1285.2 402.5 1428 430" fill="none" stroke="#0096C7" strokeWidth="4" opacity="1.0" />
        <path d="M0 439C357 384 571.2 494 928.2 439S1285.2 411.5 1428 439" fill="none" stroke="#0096C7" strokeWidth="4" opacity="0.7" />
        <path d="M0 448C357 393 571.2 503 928.2 448S1285.2 420.5 1428 448" fill="none" stroke="#0096C7" strokeWidth="4" opacity="0.4" />

        {/* Top-left Tournament Identity Badge */}
        <path d={roundDiagPath(30, 28, brandBadgeW, 112, 50, 8)} fill="#0A2540" stroke="#0096C7" strokeWidth="3" />
        {brandLogo ? (
          <image
            x="48"
            y="42"
            width="86"
            height="86"
            preserveAspectRatio="xMidYMid meet"
            clipPath={`url(#${logoClipId})`}
            href={brandLogo}
            style={{ mixBlendMode: 'lighten' }}
          />
        ) : (
          <>
            <circle cx="91" cy="85" r="40" fill="#023E8A" stroke="#48CAE4" strokeWidth="2.5" />
            <text x="91" y="95" fontFamily={FONT} fontWeight="800" fontSize="28" fill="#FFFFFF" textAnchor="middle">
              {brandName.slice(0, 3)}
            </text>
          </>
        )}
        <text x="150" y="78" fontFamily={FONT} fontWeight="800" fontSize={brandFontSize} fill="#FFFFFF" textAnchor="start">
          {brandName.slice(0, 26)}
        </text>
        <text x="150" y="115" fontFamily={FONT} fontWeight="800" fontSize="24" fill="#48CAE4" textAnchor="start">
          {badgeSub.slice(0, 28)}
        </text>

        {/* Top-right Day / Session Pill */}
        <path d={roundDiagPath(dayPillX, 34, dayPillW, 56, 26, 6)} fill="#FFFFFF" stroke="#0096C7" strokeWidth="2.5" />
        <text x={dayPillX + dayPillW / 2} y="71" fontFamily={FONT} fontWeight="800" fontSize={dayPillText.length > 20 ? 22 : 26} fill="#0A2540" textAnchor="middle">
          {dayPillText.slice(0, 28)}
        </text>

        {/* Center Headline & Countdown Pill */}
        <text x="714" y="548" fontFamily={FONT} fontWeight="800" fontSize={headlineSize} letterSpacing="3" fill="#0A2540" textAnchor="middle">
          {headline}
        </text>
        <path d={roundDiagPath(pillX, 566, pillW, 42, 18, 5)} fill={`url(#${blueId})`} />
        <text x="714" y="596" fontFamily={FONT} fontWeight="800" fontSize="26" fill="#FFFFFF" textAnchor="middle" style={{ fontVariantNumeric: 'tabular-nums' }}>
          {clockText}
        </text>

        {/* Schedule Row Header & 6 Cards */}
        <text x="30" y="625" fontFamily={FONT} fontWeight="800" fontSize="22" letterSpacing="3" fill="#023E8A" textAnchor="start">
          TODAY’S SCHEDULE
        </text>
        {cardRows.map((g, i) => {
          const x = 30 + i * (cardW + cardGap);
          const isActive = g.status === 'Next Up' || g.status === 'Live';
          const isLive = g.status === 'Live';
          const mapSize = g.mapName.length <= 7 ? 32 : g.mapName.length <= 9 ? 26 : 21;
          const topText = g.startTime ? `${g.label} • ${g.startTime}` : g.label;

          return (
            <g key={g.key}>
              <path
                d={roundDiagPath(x, 638, cardW, 100, 42, 8)}
                fill={isActive ? `url(#${blueId})` : `url(#${cardId})`}
                stroke={isLive ? '#E11D48' : '#0096C7'}
                strokeWidth="3"
              />
              <text
                x={x + 18}
                y="670"
                fontFamily={FONT}
                fontWeight="800"
                fontSize={topText.length > 16 ? 17 : 20}
                fill={isActive ? '#BEE2F8' : '#023E8A'}
                textAnchor="start"
              >
                {topText.slice(0, 20)}
              </text>
              <text
                x={x + 18}
                y="706"
                fontFamily={FONT}
                fontWeight="800"
                fontSize={mapSize}
                fill={isActive ? '#FFFFFF' : '#0A2540'}
                textAnchor="start"
              >
                {g.mapName.slice(0, 12)}
              </text>
              <text
                x={x + 18}
                y="728"
                fontFamily={FONT}
                fontWeight="800"
                fontSize="15"
                fill={isActive ? '#FFFFFF' : '#0096C7'}
                textAnchor="start"
              >
                {formatStatus(g.status)}
              </text>
            </g>
          );
        })}

        {/* Footer */}
        <text x="30" y="778" fontFamily={FONT} fontWeight="800" fontSize="22" fill="#0A2540" textAnchor="start">
          {`${tagline} • ${brandName}`.slice(0, 56)}
        </text>
        <text x="1398" y="778" fontFamily={FONT} fontWeight="800" fontSize="19" fill="#023E8A" textAnchor="end">
          {`LIVE ON: ${socialsText}`.slice(0, 62)}
        </text>
      </svg>
    </div>
  );
}
