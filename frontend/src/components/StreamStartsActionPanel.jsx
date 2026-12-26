import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  resolveBroadcastMediaUrl,
  resolveBroadcastSlateTheme,
  resolveMapSwatchGradient,
  splitHeadlineTwoTone
} from '../utils/broadcastThemes';
import {
  BoundaryCometBox,
  BroadcastBackdropCanvas,
  BroadcastHudRules,
  CornerReticles
} from './BroadcastStageAtmosphere';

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

/**
 * Stream Starts In / "ACTION STARTS IN" (Image 1 layout).
 * Used for ALL designs EXCEPT valkyrie-aero (which keeps the sketchy painterly UI).
 */
export default function StreamStartsActionPanel({
  streamStarts = {},
  schedule = {},
  obsMode = false,
  designPresetId = ''
}) {
  const theme = resolveBroadcastSlateTheme(designPresetId);
  const cd = theme.casterDesk || {};
  const cometEnd = cd.cometStops?.[2] || '#ffe8ad';
  const [nowMs, setNowMs] = useState(() => Date.now());
  const previewWrapRef = useRef(null);
  const videoRef = useRef(null);
  const [previewScale, setPreviewScale] = useState(0.65);
  const [videoError, setVideoError] = useState('');

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 200);
    return () => clearInterval(id);
  }, []);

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

  // Countdown math
  const durationSec = Math.max(10, Number(streamStarts.durationSec) || 300);
  const baseRemSec = Number.isFinite(Number(streamStarts.remainingSec))
    ? Math.max(0, Number(streamStarts.remainingSec))
    : durationSec;
  const isRunning = Boolean(streamStarts.isRunning && streamStarts.startedAtMs);
  const liveRemainingSec = isRunning
    ? Math.max(0, baseRemSec - (nowMs - Number(streamStarts.startedAtMs)) / 1000)
    : baseRemSec;
  const isZero = liveRemainingSec <= 0.1;
  const clockText = isZero ? 'LIVE NOW' : formatClock(Math.ceil(liveRemainingSec));

  // Headline split (defaults to "ACTION" + "STARTS IN" if untouched)
  const rawHeadline = String(streamStarts.headline || '').trim().toUpperCase();
  const displayHeadline = !rawHeadline || rawHeadline === 'STREAM STARTS IN' ? 'ACTION STARTS IN' : rawHeadline;
  const [titleFirst, titleSecond] = splitHeadlineTwoTone(displayHeadline, 'ACTION', 'STARTS IN');

  // Schedule matches (1..12) from Match Schedule
  const fixtures = Array.isArray(schedule?.fixtures) ? schedule.fixtures : [];
  const totalMatches = Math.max(1, Math.min(12, Number(schedule?.totalMatches) || fixtures.length || 6));
  const dailyGames = useMemo(() => {
    return Array.from({ length: totalMatches }, (_, idx) => {
      const f = fixtures[idx];
      const matchNumber = Number(f?.matchNumber) || idx + 1;
      return {
        key: f?.id || `game-${matchNumber}`,
        matchNumber,
        label: f?.label || `GAME ${matchNumber}`,
        mapName: String(f?.mapName || 'RANDOM').toUpperCase(),
        mapPhoto: resolveBroadcastMediaUrl(f?.mapPhoto),
        status: f?.status || 'Upcoming'
      };
    });
  }, [fixtures, totalMatches]);

  const activeGame = useMemo(() => {
    return (
      dailyGames.find((g) => g.status === 'Live') ||
      dailyGames.find((g) => g.status === 'Next Up') ||
      dailyGames.find((g) => g.status !== 'Completed (Winner)') ||
      dailyGames[0] ||
      { label: 'GAME 1' }
    );
  }, [dailyGames]);

  // Highlights media resolution (same logic as StreamStartsPanel)
  const highlightConfig = schedule?.highlightConfig || {};
  const isLocalUpload = streamStarts.videoSource === 'local_file';
  const isTransparent = streamStarts.videoSource === 'transparent'
    || (!isLocalUpload && highlightConfig.mode === 'transparent');
  const mode = isLocalUpload ? 'local_file' : (highlightConfig.mode || 'url');
  const youtubeEmbed = !isTransparent && !isLocalUpload && mode === 'youtube'
    ? resolveYoutubeEmbed(highlightConfig.youtubeUrl || highlightConfig.url)
    : '';
  const activeMediaSrc = isTransparent
    ? ''
    : isLocalUpload
      ? resolveBroadcastMediaUrl(streamStarts.localVideoUrl)
      : (mode === 'local_file'
          ? resolveBroadcastMediaUrl(highlightConfig.localFileUrl)
          : mode === 'image'
            ? resolveBroadcastMediaUrl(highlightConfig.imageUrl || highlightConfig.url)
            : resolveBroadcastMediaUrl(highlightConfig.url));

  useEffect(() => {
    setVideoError('');
    if (!activeMediaSrc || isTransparent || (mode === 'youtube' && youtubeEmbed)) return;
    const vid = videoRef.current;
    if (vid && typeof vid.play === 'function') {
      vid.play().catch(() => {});
    }
  }, [activeMediaSrc, isTransparent, mode, youtubeEmbed]);

  // Exact 16:9 Highlights Window matching Image 1
  const VID_X = 300;
  const VID_Y = 152;
  const VID_W = 736;
  const VID_H = 414;

  const cutoutClipPath = isTransparent && obsMode
    ? `polygon(evenodd, 0 0, 1085px 0, 1085px 610px, 0 610px, 0 0, ${VID_X}px ${VID_Y}px, ${VID_X}px ${VID_Y + VID_H}px, ${VID_X + VID_W}px ${VID_Y + VID_H}px, ${VID_X + VID_W}px ${VID_Y}px, ${VID_X}px ${VID_Y}px)`
    : undefined;

  const compact = totalMatches >= 7;
  const ultraCompact = totalMatches >= 10;

  const stage = (
    <div
      data-design={theme.id}
      className="relative w-[1085px] h-[610px] overflow-hidden select-none box-border"
      style={{
        backgroundColor: isTransparent && obsMode ? 'transparent' : (cd.bgVoid || '#07020f'),
        fontFamily: theme.fontBody
      }}
    >
      <style>{`
        @keyframes actPulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.45; }
        }
      `}</style>

      {/* Caster-Window Animated Backdrop: Arena Bands, Drifting Grid, Beams, 60fps Particles & Vignette */}
      <BroadcastBackdropCanvas theme={theme} clipPath={cutoutClipPath} />

      {/* HUD Top & Bottom Hairline Rules */}
      <BroadcastHudRules theme={theme} insetX={28} insetY={18} />

      {/* Left Slanted Schedule Cards Column (ALL daily matches from Schedule!) */}
      <aside
        className="absolute left-[40px] top-[128px] w-[228px] h-[438px] z-20 flex flex-col justify-between"
        style={{ gap: ultraCompact ? '4px' : compact ? '6px' : '9px' }}
      >
        {dailyGames.map((g) => {
          const isLive = g.status === 'Live';
          const isNext = g.status === 'Next Up';
          const isDone = g.status === 'Completed (Winner)';
          const isHighlight = isLive || isNext;
          return (
            <div
              key={g.key}
              className="relative flex items-stretch flex-1 min-h-0 overflow-hidden"
              style={{
                transform: 'skewX(-12deg)',
                backgroundColor: theme.cardBg,
                border: isHighlight
                  ? `2px solid ${cd.frameBorderColor || theme.accent}`
                  : '1.5px solid rgba(255,255,255,0.65)',
                boxShadow: isHighlight
                  ? `0 0 18px ${theme.frameGlow}, 4px 5px 0px ${theme.cardShadow}`
                  : `4px 5px 0px ${theme.cardShadow}`,
                maxHeight: totalMatches <= 4 ? '78px' : totalMatches <= 6 ? '64px' : undefined
              }}
            >
              {isHighlight && (
                <div
                  className="absolute inset-y-0 left-0 w-[45%] pointer-events-none z-10"
                  style={{
                    background: 'linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.36), transparent)',
                    animation: 'cdFrameSheen 5.5s ease-in-out infinite'
                  }}
                />
              )}
              {/* Left color-coded map swatch / uploaded map thumbnail */}
              <div
                className="w-[36%] relative overflow-hidden flex-shrink-0"
                style={{
                  backgroundImage: resolveMapSwatchGradient(g.mapName),
                  borderRight: '1.5px solid rgba(0,0,0,0.16)'
                }}
              >
                {g.mapPhoto && (
                  <img
                    src={g.mapPhoto}
                    alt=""
                    draggable={false}
                    className="w-full h-full object-cover"
                    style={{ transform: 'skewX(12deg) scale(1.3)' }}
                  />
                )}
              </div>

              {/* Right cream map info plate */}
              <div
                className="flex-1 flex flex-col justify-center min-w-0 px-2.5"
                style={{ transform: 'skewX(12deg)' }}
              >
                <div
                  className="flex items-center gap-1 font-bold uppercase leading-none truncate"
                  style={{
                    color: theme.cardSub,
                    fontFamily: theme.fontMono,
                    fontSize: ultraCompact ? '7.5px' : compact ? '8.5px' : '9.5px'
                  }}
                >
                  {isLive && (
                    <span
                      className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                      style={{ backgroundColor: '#ef4444', animation: 'actPulse 0.9s ease-in-out infinite' }}
                    />
                  )}
                  {isDone && (
                    <span className="flex-shrink-0" style={{ color: '#16a34a' }}>✓</span>
                  )}
                  <span className="truncate">
                    {g.label}
                    {isLive ? ' • LIVE' : isNext ? ' • NEXT' : ''}
                  </span>
                </div>
                <div
                  className="font-black italic uppercase leading-tight truncate mt-0.5"
                  style={{
                    color: theme.cardText,
                    fontFamily: theme.fontBody,
                    fontSize: ultraCompact ? '11.5px' : compact ? '13.5px' : totalMatches <= 4 ? '18px' : '15.5px'
                  }}
                  title={g.mapName}
                >
                  {g.mapName}
                </div>
              </div>
            </div>
          );
        })}
      </aside>

      {/* Right Top Shimmer Headline + Skewed Countdown Box */}
      <header
        className="absolute z-20 flex items-center justify-center gap-4"
        style={{ left: `${VID_X}px`, width: `${VID_W}px`, top: '84px', height: '56px' }}
      >
        <div
          className="h-[2px] w-[46px] flex-shrink-0"
          style={{ background: `linear-gradient(90deg, transparent, ${theme.accent})` }}
        />
        <h1
          className="text-[38px] font-black italic uppercase tracking-[0.05em] leading-none whitespace-nowrap"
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
          </span>
          {titleSecond ? (
            <>
              {' '}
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
            </>
          ) : null}
        </h1>
        <div
          className="h-[2px] w-[46px] flex-shrink-0"
          style={{ background: `linear-gradient(90deg, ${theme.accent}, transparent)` }}
        />

        <div
          className="px-5 py-1.5 flex items-center justify-center min-w-[144px]"
          style={{
            backgroundColor: isZero ? '#16a34a' : theme.timerBg,
            border: `2px solid ${isZero ? '#bbf7d0' : (cd.frameBorderColor || theme.timerBorder)}`,
            transform: 'skewX(-12deg)',
            boxShadow: `0 4px 18px ${theme.cardShadow}, 0 0 18px ${theme.frameGlow}`,
            animation: isZero ? 'actPulse 1s ease-in-out infinite' : undefined
          }}
        >
          <span
            className="font-black tabular-nums leading-none tracking-[0.08em]"
            style={{
              transform: 'skewX(12deg)',
              color: isZero ? '#ffffff' : theme.timerText,
              fontFamily: theme.fontMono,
              fontSize: clockText.length > 5 ? '26px' : '30px'
            }}
          >
            {clockText}
          </span>
        </div>
      </header>

      {/* Main 16:9 Highlights Video Frame with Caster Window Aura, Sheen, Reticles & Racing Comet */}
      <div
        className="absolute z-20"
        style={{ left: `${VID_X}px`, top: `${VID_Y}px`, width: `${VID_W}px`, height: `${VID_H}px` }}
      >
        {/* Pulsing Backlight Aura Halo */}
        <div
          className="absolute -inset-6 rounded-xl pointer-events-none"
          style={{
            background: `radial-gradient(ellipse at 50% 50%, ${cd.auraA || theme.frameGlow} 0%, ${cd.auraB || 'transparent'} 55%, transparent 78%)`,
            filter: 'blur(24px)',
            animation: 'cdAuraPulse 4.8s ease-in-out infinite alternate',
            zIndex: 0
          }}
        />

        <div
          className="relative w-full h-full box-border overflow-hidden flex items-center justify-center z-10"
          style={{
            border: `3px solid ${cd.frameBorderColor || theme.frameBorder}`,
            boxShadow: `0 0 28px ${theme.frameGlow}, inset 0 0 0 1px rgba(255,255,255,0.14)`,
            backgroundColor: isTransparent
              ? (obsMode ? 'transparent' : 'rgba(10, 10, 14, 0.72)')
              : theme.frameTint
          }}
        >
          {/* Interior Diagonal Light Sheen Sweep */}
          {!isTransparent && (
            <div
              className="absolute inset-y-0 left-0 w-[45%] pointer-events-none z-20"
              style={{
                background: 'linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.12), transparent)',
                animation: 'cdFrameSheen 7.5s ease-in-out infinite'
              }}
            />
          )}
          {isTransparent ? (
            obsMode ? null : (
              <div className="text-center px-6 space-y-1">
                <div className="text-lg font-black uppercase tracking-[0.16em]" style={{ fontFamily: theme.fontDisplay, color: theme.accent }}>
                  TRANSPARENT OBS CUTOUT
                </div>
                <div className="text-[11px] font-bold uppercase tracking-wider" style={{ fontFamily: theme.fontMono, color: theme.titlePrimary }}>
                  Place your highlights video source behind this browser source
                </div>
              </div>
            )
          ) : mode === 'youtube' && youtubeEmbed ? (
            <iframe
              src={youtubeEmbed}
              title="Stream Starting Highlights"
              className="w-full h-full border-0"
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
            />
          ) : activeMediaSrc ? (
            mode === 'image' || isImagePath(activeMediaSrc) ? (
              <img src={activeMediaSrc} alt="Highlights Feed" className="w-full h-full object-cover" />
            ) : videoError ? (
              <div className="text-center px-6 space-y-1">
                <div className="text-base font-black uppercase tracking-[0.14em]" style={{ fontFamily: theme.fontDisplay, color: theme.accent }}>
                  VIDEO UNPLAYABLE
                </div>
                <div className="text-[10px] font-bold uppercase tracking-wider" style={{ fontFamily: theme.fontMono, color: theme.titlePrimary }}>
                  {videoError}
                </div>
              </div>
            ) : (
              <video
                ref={videoRef}
                key={activeMediaSrc}
                src={activeMediaSrc}
                autoPlay
                muted
                loop
                playsInline
                preload="auto"
                onCanPlay={(e) => {
                  const v = e.currentTarget;
                  if (v && v.paused && typeof v.play === 'function') v.play().catch(() => {});
                }}
                onError={() => setVideoError('Could not play uploaded clip (check H.264 MP4/WebM codec or file path)')}
                className="w-full h-full object-cover"
              />
            )
          ) : (
            <div className="text-center px-6 space-y-1">
              <div className="text-lg font-black uppercase tracking-[0.16em]" style={{ fontFamily: theme.fontDisplay, color: theme.titlePrimary }}>
                HIGHLIGHTS FEED
              </div>
              <div className="text-[10.5px] font-bold uppercase tracking-[0.12em] opacity-75" style={{ fontFamily: theme.fontMono, color: theme.titlePrimary }}>
                {isLocalUpload ? 'Upload a local video in Overlays & Zones' : 'Configure clip in Match Schedule & Highlights'}
              </div>
            </div>
          )}
          {/* Animated Viewfinder Corner Reticles */}
          <CornerReticles color={cometEnd} size={22} inset={10} />
        </div>

        {/* Racing Boundary Comet Around Highlights Frame */}
        <BoundaryCometBox width={VID_W} height={VID_H} theme={theme} pad={12} dashLen={250} durationSec={5.2} />

        {/* Bottom-Right Skewed Game Tag Badge ("GAME 1") */}
        <div
          className="absolute bottom-3 right-4 px-3.5 py-1 z-40 pointer-events-none"
          style={{
            backgroundColor: theme.badgeBg,
            border: `1.5px solid ${cd.frameBorderColor || theme.frameBorder}`,
            transform: 'skewX(-12deg)',
            boxShadow: `0 3px 10px ${theme.cardShadow}`
          }}
        >
          <span
            className="block text-[13px] font-black uppercase tracking-[0.12em] leading-none"
            style={{
              transform: 'skewX(12deg)',
              color: theme.badgeText,
              fontFamily: theme.fontBody
            }}
          >
            {activeGame.label}
          </span>
        </div>
      </div>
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

