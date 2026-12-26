import React, { useEffect, useMemo, useRef, useState } from 'react';
import { resolveBroadcastMediaUrl } from '../utils/broadcastThemes';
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
 * Electric Volt Match Schedule & Highlights (Spec 2.3) + Starting Soon Screen (Spec 2.13)
 * Tokens: Matte Charcoal #141418, Graphite #1E1E24, Electric Yellow #FFE500, Royal Cobalt #1D52FF.
 */
export default function ElectricVoltScheduleAndStartPoster({
  variant = 'starting', // 'starting' | 'schedule'
  streamStarts = {},
  schedule = {},
  header = {},
  highlightConfig = {},
  fixtures = [],
  obsMode = false
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const previewWrapRef = useRef(null);
  const videoRef = useRef(null);
  const [previewScale, setPreviewScale] = useState(0.65);
  const [videoError, setVideoError] = useState('');

  const isStarting = variant === 'starting';

  useEffect(() => {
    if (!isStarting) return undefined;
    const id = setInterval(() => setNowMs(Date.now()), 200);
    return () => clearInterval(id);
  }, [isStarting]);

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

  const durationSec = Math.max(10, Number(streamStarts?.durationSec) || 300);
  const baseRemSec = Number.isFinite(Number(streamStarts?.remainingSec))
    ? Math.max(0, Number(streamStarts.remainingSec))
    : durationSec;
  const isRunning = Boolean(streamStarts?.isRunning && streamStarts?.startedAtMs);
  const liveRemainingSec = isRunning
    ? Math.max(0, baseRemSec - (nowMs - Number(streamStarts.startedAtMs)) / 1000)
    : baseRemSec;
  const isZero = liveRemainingSec <= 0.1;
  const clockText = isZero ? 'LIVE NOW' : formatClock(Math.ceil(liveRemainingSec));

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
        label: f?.label || `GAME ${matchNumber}`,
        mapName: String(f?.mapName || 'BERMUDA').toUpperCase(),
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
  const daySub = String(header?.subtitle || schedule?.header?.subtitle || 'DAY 1').trim().toUpperCase();
  const socialsText = String(streamStarts?.socialsText || 'YOUTUBE • TWITCH // @FREEFIRE_ESPORTS').trim().toUpperCase();

  const renderMediaContent = (placeholderTitle) => {
    if (isTransparent) {
      return obsMode ? null : (
        <div className="text-center px-6 space-y-1">
          <div className="text-xl font-esports font-black uppercase tracking-wider text-[#ffe500]">TRANSPARENT OBS CUTOUT</div>
          <div className="text-xs text-[#a0a0b0] uppercase" style={{ fontFamily: "'Inter', sans-serif" }}>Place highlights capture behind this browser source</div>
        </div>
      );
    }
    if (mode === 'youtube' && youtubeEmbed) {
      return <iframe src={youtubeEmbed} title="Preview" className="w-full h-full border-0" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />;
    }
    if (activeMediaSrc) {
      if (mode === 'image' || isImagePath(activeMediaSrc)) {
        return <img src={activeMediaSrc} alt="Preview" className="w-full h-full object-cover" />;
      }
      if (videoError) {
        return <div className="text-center px-6 text-xs text-[#ff2a2a] uppercase">{videoError}</div>;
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
          onError={() => setVideoError('Could not play uploaded clip')}
          className="w-full h-full object-cover"
        />
      );
    }
    return (
      <div className="text-center px-6 space-y-1">
        <div className="text-2xl font-esports font-black italic uppercase tracking-wider text-[#ffe500]">{placeholderTitle}</div>
        <div className="text-[11px] font-bold uppercase tracking-widest text-[#a0a0b0]" style={{ fontFamily: "'Inter', sans-serif" }}>
          Configure clip in Match Schedule &amp; Highlights
        </div>
      </div>
    );
  };

  // SPEC 2.3 (Image 1): Match Schedule & Highlights Stage (Top Header + Center 16:9 Stage + Bottom 6-Card Strip)
  if (!isStarting) {
    const STAGE_X = 24;
    const STAGE_Y = 128;
    const STAGE_W = 1037;
    const STAGE_H = 266;
    const cutoutClipPath = isTransparent && obsMode
      ? `polygon(evenodd, 0 0, 1085px 0, 1085px 610px, 0 610px, 0 0, ${STAGE_X}px ${STAGE_Y}px, ${STAGE_X}px ${STAGE_Y + STAGE_H}px, ${STAGE_X + STAGE_W}px ${STAGE_Y + STAGE_H}px, ${STAGE_X + STAGE_W}px ${STAGE_Y}px, ${STAGE_X}px ${STAGE_Y}px)`
      : undefined;
    const cardSlots = dailyGames.slice(0, 6);
    const metaLine = [brandName, daySub].filter(Boolean).join(' | ');

    const schedStage = (
      <div
        data-design="electric-volt"
        className="relative w-[1085px] h-[610px] overflow-hidden select-none box-border"
        style={{ backgroundColor: isTransparent && obsMode ? 'transparent' : '#141416', fontFamily: "'Barlow Condensed', 'Inter', sans-serif" }}
      >
        {/* Background Carbon Field (with transparent center cutout when enabled in OBS) */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundColor: '#141416',
            clipPath: cutoutClipPath
          }}
        />

        {/* 1. TOP HEADER BAR (Crest + Diagonal Yellow/Blue Ribbons + GAME SCHEDULE + Topo Right) */}
        <header className="absolute top-[16px] left-[24px] right-[24px] h-[88px] z-20 bg-[#141416] border border-white/15 overflow-hidden">
          <svg viewBox="0 0 1037 88" preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true">
            {/* Subtle Topographic Contours Right Side */}
            <g stroke="#ffffff" strokeOpacity="0.07" strokeWidth="1" fill="none">
              <path d="M620,86 C680,22 760,68 830,18 C890,-10 950,52 1037,16" />
              <path d="M680,88 C740,36 815,74 888,30 C940,4 988,58 1037,38" />
            </g>
            {/* Left Diagonal Blue + Electric Yellow Ribbons */}
            <polygon points="88,0 112,0 64,88 40,88" fill="#1f51ff" />
            <polygon points="108,0 184,0 126,88 64,88" fill="#fde100" />
            {/* Right Diagonal Yellow + Royal Blue Ribbons */}
            <polygon points="518,0 594,0 536,88 474,88" fill="#fde100" />
            <polygon points="590,0 614,0 562,88 538,88" fill="#1f51ff" />
            {/* Top & Bottom Horizontal Yellow/Blue Trim Strips */}
            <rect x="650" y="4" width="150" height="5" fill="#fde100" />
            <rect x="806" y="4" width="120" height="5" fill="#1f51ff" />
            <rect x="678" y="79" width="136" height="5" fill="#fde100" />
            <rect x="820" y="79" width="110" height="5" fill="#1f51ff" />
            {/* Right Crosshairs & Yellow Dot Cluster */}
            <g fill="#fde100">
              <rect x="488" y="10" width="2.5" height="2.5" /><rect x="495" y="10" width="2.5" height="2.5" /><rect x="502" y="10" width="2.5" height="2.5" />
              <rect x="495" y="17" width="2.5" height="2.5" /><rect x="502" y="17" width="2.5" height="2.5" />
            </g>
            <g stroke="#ffffff" strokeOpacity="0.4" strokeWidth="0.9">
              <line x1="992" y1="22" x2="1006" y2="22" /><line x1="999" y1="15" x2="999" y2="29" />
              <line x1="992" y1="64" x2="1006" y2="64" /><line x1="999" y1="57" x2="999" y2="71" />
            </g>
          </svg>

          {/* Left Tournament Crest */}
          <div className="absolute left-[14px] top-1/2 -translate-y-1/2 w-14 h-14 flex items-center justify-center z-10">
            {brandLogo ? (
              <img src={brandLogo} alt={brandName || 'Logo'} className="w-full h-full object-contain" />
            ) : (
              <div className="w-12 h-12 bg-[#1e1e24] border-2 border-[#fde100] flex items-center justify-center font-esports font-black italic text-lg text-[#fde100]" style={{ clipPath: 'polygon(50% 0, 100% 25%, 85% 90%, 50% 100%, 15% 90%, 0 25%)' }}>
                {getTournamentInitials(brandName || 'FF')}
              </div>
            )}
          </div>

          {/* Center Oversized Italic Title + Phase Metadata Line */}
          <div className="absolute left-[176px] top-1/2 -translate-y-1/2 z-10 leading-none">
            <h2 className="text-[48px] font-esports font-black italic uppercase tracking-[0.03em] text-white">
              {String(header?.title || 'GAME SCHEDULE').toUpperCase()}
            </h2>
            {metaLine && (
              <div className="text-[13px] font-bold uppercase tracking-[0.14em] text-[#a0a0b0] mt-1" style={{ fontFamily: "'Inter', sans-serif" }}>
                {metaLine}
              </div>
            )}
          </div>
        </header>

        {/* 2. CENTER DISPLAY STAGE (AFTER-MATCH HIGHLIGHTS DISPLAY STAGE) */}
        <div
          className="absolute z-20 overflow-hidden"
          style={{
            left: `${STAGE_X}px`,
            top: `${STAGE_Y}px`,
            width: `${STAGE_W}px`,
            height: `${STAGE_H}px`,
            backgroundColor: isTransparent ? (obsMode ? 'transparent' : 'rgba(20,20,22,0.78)') : '#141416',
            border: '1px solid rgba(255,255,255,0.16)'
          }}
        >
          {/* Topographic Texture & Corner Notches */}
          <svg viewBox="0 0 1037 266" preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none z-20" aria-hidden="true">
            <g stroke="#ffffff" strokeOpacity="0.06" strokeWidth="1" fill="none">
              <path d="M0,180 C90,110 170,190 260,80 C310,20 350,40 400,0" />
              <path d="M0,218 C110,145 190,215 290,110" />
              <path d="M740,266 C810,170 900,225 990,120 C1015,90 1028,96 1037,88" />
              <path d="M790,266 C855,190 935,235 1037,152" />
            </g>
            {/* Top-Left Yellow + Blue Corner Slash */}
            <polygon points="0,0 56,0 50,5 5,5 5,44 0,49" fill="#fde100" />
            <polygon points="10,10 38,10 10,38" fill="#1f51ff" />
            {/* Bottom-Right Yellow + Blue Corner Slash */}
            <polygon points="1037,266 981,266 987,261 1032,261 1032,222 1037,217" fill="#fde100" />
            <polygon points="1027,256 999,256 1027,228" fill="#1f51ff" />
            {/* Top-Right & Bottom-Left Yellow Dot Grids + Crosshairs */}
            <g fill="#fde100">
              <rect x="996" y="16" width="2.5" height="2.5" /><rect x="1004" y="16" width="2.5" height="2.5" /><rect x="1012" y="16" width="2.5" height="2.5" />
              <rect x="1004" y="24" width="2.5" height="2.5" /><rect x="1012" y="24" width="2.5" height="2.5" />
              <rect x="24" y="246" width="2.5" height="2.5" /><rect x="32" y="246" width="2.5" height="2.5" /><rect x="40" y="246" width="2.5" height="2.5" />
              <rect x="24" y="238" width="2.5" height="2.5" /><rect x="32" y="238" width="2.5" height="2.5" />
            </g>
          </svg>
          <div className="relative z-10 w-full h-full flex items-center justify-center">
            {renderMediaContent('AFTER-MATCH HIGHLIGHTS DISPLAY STAGE')}
          </div>
        </div>

        {/* 3. BOTTOM 6-CARD MAP STRIP */}
        <section
          className="absolute left-[24px] right-[24px] bottom-[16px] h-[182px] z-20 grid gap-2.5"
          style={{ gridTemplateColumns: `repeat(${Math.max(1, cardSlots.length)}, minmax(0, 1fr))` }}
        >
          {cardSlots.map((g) => {
            const isNext = g.status === 'Next Up' || g.status === 'Live';
            const isDone = g.status === 'Completed (Winner)';
            return (
              <div
                key={g.key}
                className={`relative flex flex-col justify-between overflow-hidden bg-[#1e1e22] ${
                  isNext ? 'border-[2.5px] border-[#fde100]' : 'border border-white/15'
                }`}
              >
                {/* Top-Right Diagonal NEXT UP Ribbon */}
                {isNext && (
                  <div
                    className="absolute top-[16px] -right-[26px] w-[108px] py-0.5 bg-[#fde100] text-[#141416] text-center font-esports font-black italic text-[11px] uppercase tracking-wider z-30"
                    style={{ transform: 'rotate(45deg)' }}
                  >
                    {g.status === 'Live' ? 'LIVE NOW' : 'NEXT UP'}
                  </div>
                )}

                {/* Map Preview Backdrop */}
                <div className="relative flex-1 bg-[#141416] overflow-hidden flex flex-col items-center justify-end pb-2">
                  {g.mapPhoto ? (
                    <img
                      src={g.mapPhoto}
                      alt={g.mapName}
                      className={`absolute inset-0 w-full h-full object-cover ${isDone ? 'opacity-50' : isNext ? 'opacity-85' : 'opacity-45'}`}
                    />
                  ) : (
                    <div
                      className="absolute inset-0 opacity-25"
                      style={{
                        backgroundImage:
                          'linear-gradient(rgba(255,255,255,0.2) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.2) 1px, transparent 1px)',
                        backgroundSize: '18px 18px'
                      }}
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#141416]/90 via-transparent to-[#141416]/25 pointer-events-none" />

                  {/* Completed Winner Logo & Tag Pill / Upcoming Time Pill */}
                  <div className="relative z-10 flex flex-col items-center gap-1.5 px-1.5">
                    {isDone && (g.winnerTag || g.winnerName || g.winnerLogo) ? (
                      <>
                        {g.winnerLogo ? (
                          <img
                            src={g.winnerLogo}
                            alt={g.winnerName || g.winnerTag || 'Winner'}
                            className="w-14 h-14 object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]"
                            onError={(e) => { e.currentTarget.style.display = 'none'; }}
                          />
                        ) : (
                          <div className="w-11 h-11 rounded-full bg-[#141416]/90 border-2 border-[#fde100] flex items-center justify-center font-esports font-black italic text-sm text-[#fde100]">
                            {(g.winnerTag || g.winnerName).slice(0, 4)}
                          </div>
                        )}
                        {(g.winnerTag || g.winnerName) && (
                          <span className="px-2.5 py-0.5 bg-[#1e1e22]/95 border border-white/25 text-white font-esports font-black text-xs uppercase leading-none">
                            {g.winnerTag || g.winnerName}
                          </span>
                        )}
                      </>
                    ) : (
                      <span
                        className="px-2 py-0.5 bg-[#141416]/92 border border-white/20 text-white text-[10px] font-bold uppercase tabular-nums leading-none"
                        style={{ fontFamily: "'Inter', sans-serif" }}
                      >
                        {g.startTime || 'TBD'}
                      </span>
                    )}
                  </div>
                </div>

                {/* Map Name Strip (Royal Blue on NEXT UP, Charcoal on others) */}
                <div
                  className={`py-1.5 text-center font-esports font-black italic text-[19px] uppercase tracking-wider leading-none ${
                    isNext ? 'bg-[#1f51ff] text-white' : 'bg-[#1e1e22] text-white border-t border-white/10'
                  }`}
                >
                  {g.mapName}
                </div>

                {/* Bottom Electric Yellow GAME # Footer */}
                <div className="py-1 bg-[#fde100] text-[#141416] text-center font-esports font-black text-xs uppercase tracking-wider leading-none">
                  {g.label}
                </div>
              </div>
            );
          })}
        </section>
      </div>
    );

    if (obsMode) return schedStage;
    return (
      <div ref={previewWrapRef} className="relative w-full overflow-hidden rounded-md border border-[#fde100]/50 bg-black/50" style={{ aspectRatio: '1085 / 610' }}>
        <div className="absolute top-0 left-0 origin-top-left" style={{ width: '1085px', height: '610px', transform: `scale(${previewScale})` }}>{schedStage}</div>
      </div>
    );
  }

  // SPEC 2.13: Starting Soon Screen
  const rawHead = String(streamStarts?.headline || 'STREAM STARTING SOON').trim().toUpperCase();
  const headWords = rawHead.split(/\s+/).filter(Boolean);
  const headLeft = headWords[0] || 'STREAM';
  const headRight = headWords.slice(1).join(' ') || 'STARTING SOON';

  const VID_X = 40;
  const VID_Y = 174;
  const VID_W = 634;
  const VID_H = 357;
  const cutoutClipPath = isTransparent && obsMode
    ? `polygon(evenodd, 0 0, 1085px 0, 1085px 610px, 0 610px, 0 0, ${VID_X}px ${VID_Y}px, ${VID_X}px ${VID_Y + VID_H}px, ${VID_X + VID_W}px ${VID_Y + VID_H}px, ${VID_X + VID_W}px ${VID_Y}px, ${VID_X}px ${VID_Y}px)`
    : undefined;

  const startStage = (
    <div
      data-design="electric-volt"
      className="relative w-[1085px] h-[610px] overflow-hidden select-none box-border"
      style={{ backgroundColor: isTransparent && obsMode ? 'transparent' : '#141418', fontFamily: "'Barlow Condensed', 'Inter', sans-serif" }}
    >
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundColor: '#141418',
          backgroundImage: 'linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)',
          backgroundSize: '30px 30px',
          clipPath: cutoutClipPath
        }}
      >
        <svg viewBox="0 0 1085 610" className="absolute inset-0 w-full h-full" aria-hidden="true">
          <polygon points="0,0 245,0 0,210" fill="#ffe500" />
          <polygon points="0,12 185,12 0,168" fill="#1d52ff" fillOpacity="0.9" />
          <polygon points="168,0 218,0 0,192 0,148" fill="#141418" />
          <polyline points="0,248 118,142 365,142" fill="none" stroke="#ffe500" strokeWidth="3" />
          <polygon points="1085,375 1085,610 850,610" fill="#1d52ff" />
          <polygon points="1085,435 1085,610 925,610" fill="#ffe500" />
          <polyline points="725,610 905,462 1085,462" fill="none" stroke="#ffe500" strokeWidth="3" />
        </svg>
      </div>

      <header className="absolute top-[16px] left-[18px] right-[18px] h-[82px] z-30 flex items-center justify-between gap-3">
        <div className="h-[68px] px-4 bg-[#1e1e24] border border-white/15 flex items-center gap-3 min-w-[235px]" style={{ clipPath: 'polygon(14px 0, 100% 0, calc(100% - 14px) 100%, 0 100%)', borderBottom: '2px solid #1d52ff' }}>
          <div className="w-11 h-11 bg-[#141418] border border-[#ffe500]/70 flex items-center justify-center overflow-hidden flex-shrink-0">
            {brandLogo ? <img src={brandLogo} alt={brandName || 'Logo'} className="w-full h-full object-contain p-0.5" /> : <span className="font-esports font-black italic text-sm text-[#ffe500]">{getTournamentInitials(brandName || 'FF')}</span>}
          </div>
          <div className="leading-tight">
            <div className="font-esports font-black uppercase text-base tracking-wide text-white truncate max-w-[165px]">{brandName || 'LIVE TOURNAMENT'}</div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-[#ffe500]" style={{ fontFamily: "'Inter', sans-serif" }}>• PRE-SHOW LOBBY</div>
          </div>
        </div>

        <div className="flex-1 h-[66px] bg-[#1e1e24] border border-white/20 flex items-center justify-center px-6 relative" style={{ clipPath: 'polygon(16px 0, 100% 0, calc(100% - 16px) 100%, 0 100%)' }}>
          <span className="absolute bottom-0 left-0 w-24 h-[3px] bg-[#ffe500]" />
          <h1 className="text-[40px] font-esports font-black italic uppercase tracking-[0.04em] leading-none whitespace-nowrap">
            <span className="text-white">{headLeft}</span> <span className="text-[#ffe500]">{headRight}</span>
          </h1>
        </div>

        <div className="h-[52px] min-w-[185px] bg-[#1d52ff] p-1 flex items-center justify-center" style={{ clipPath: 'polygon(14px 0, 100% 0, calc(100% - 14px) 100%, 0 100%)' }}>
          <div className="w-full h-full bg-[#ffe500] flex items-center justify-center px-4">
            <span className="font-esports font-black italic text-lg uppercase tracking-wider text-[#141418] whitespace-nowrap">{daySub}</span>
          </div>
        </div>
      </header>

      <div className="absolute z-20" style={{ left: `${VID_X}px`, top: `${VID_Y}px`, width: `${VID_W}px`, height: `${VID_H}px` }}>
        <div className="relative w-full h-full overflow-hidden border-[2.5px] border-[#ffe500] flex items-center justify-center" style={{ backgroundColor: isTransparent ? (obsMode ? 'transparent' : 'rgba(20,20,24,0.8)') : '#141418' }}>
          {renderMediaContent('MAP PREVIEW')}
          <div className="absolute bottom-0 left-0 px-8 py-1.5 bg-[#ffe500] text-[#141418] z-30" style={{ clipPath: 'polygon(0 0, 100% 0, calc(100% - 16px) 100%, 0 100%)' }}>
            <span className="block font-esports font-black italic text-xl uppercase tracking-wider leading-none">MAP PREVIEW</span>
          </div>
        </div>
      </div>

      <aside className="absolute left-[702px] top-[174px] w-[343px] h-[357px] z-20 bg-[#141418]/95 border border-white/15 p-3 flex flex-col justify-between">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10 flex-shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 bg-[#1e1e24] border border-[#ffe500] flex items-center justify-center font-esports font-black italic text-xs text-[#ffe500] flex-shrink-0">{totalMatches}G</div>
            <div className="leading-none">
              <div className="font-esports font-black text-base uppercase tracking-wide"><span className="text-white">TODAY&apos;S</span> <span className="text-[#ffe500]">SCHEDULE</span></div>
              <div className="text-[9px] font-bold uppercase tracking-widest text-[#a0a0b0] mt-0.5" style={{ fontFamily: "'Inter', sans-serif" }}>MATCH SCHEDULE</div>
            </div>
          </div>
          <div className="px-2.5 py-1 border border-[#ffe500]/65 bg-[#1e1e24] text-center flex-shrink-0 tabular-nums">
            <div className="text-[8px] font-bold uppercase tracking-widest text-[#a0a0b0] leading-none" style={{ fontFamily: "'Inter', sans-serif" }}>STREAM STARTS IN</div>
            <div className="font-esports font-black text-2xl text-[#ffe500] leading-none mt-0.5">{clockText}</div>
          </div>
        </div>

        <div className="flex-1 min-h-0 flex flex-col justify-between gap-1 py-1.5">
          {dailyGames.slice(0, 6).map((g) => {
            const isLive = g.status === 'Live';
            const isNext = g.status === 'Next Up';
            const isDone = g.status === 'Completed (Winner)';
            const isHighlight = isLive || isNext;
            const statusLabel = isDone ? (g.winnerName ? `✓ ${g.winnerName}` : '✓ COMPLETED') : isLive ? 'LIVE NOW' : isNext ? 'NEXT UP / LIVE SOON' : 'UPCOMING';
            return (
              <div
                key={g.key}
                className={`flex items-center justify-between gap-2 px-2 flex-1 min-h-0 border-l-4 ${
                  isHighlight ? 'bg-[#ffe500] border-[#1d52ff] text-[#141418]' : 'bg-[#1e1e24] border-[#1d52ff] text-white border border-white/10'
                }`}
              >
                <div className="font-esports font-bold uppercase truncate text-[13px] tracking-wide leading-none tabular-nums">
                  {g.label} • {g.mapName}{g.startTime ? ` — ${g.startTime.replace(/\s*GMT.*$/i, '')}` : ''}
                </div>
                <span className={`px-1.5 py-0.5 text-[9px] font-bold uppercase flex-shrink-0 leading-none ${isHighlight ? 'bg-[#141418] text-[#ffe500]' : isDone ? 'bg-emerald-950/80 border border-emerald-500/40 text-emerald-300' : 'bg-[#141418] border border-white/15 text-[#a0a0b0]'}`} style={{ fontFamily: "'Inter', sans-serif" }}>
                  {statusLabel}
                </span>
              </div>
            );
          })}
        </div>

        <div className="pt-1.5 border-t border-white/10 flex items-center gap-2 text-[10px] font-bold uppercase text-[#a0a0b0] flex-shrink-0" style={{ fontFamily: "'Inter', sans-serif" }}>
          <span className="w-3.5 h-2.5 bg-[#ff2a2a] inline-flex items-center justify-center text-[7px] text-white">▶</span>
          <span className="truncate">{socialsText}</span>
        </div>
      </aside>

      <footer className="absolute bottom-0 inset-x-0 h-[44px] z-30 flex items-end justify-center pointer-events-none">
        <div className="w-full h-[14px] bg-[#1d52ff]" />
        <div className="absolute bottom-0 px-12 h-[38px] bg-[#1e1e24] border-t-2 border-white/25 flex items-center justify-center" style={{ clipPath: 'polygon(4% 0%, 96% 0%, 100% 100%, 0% 100%)' }}>
          <span className="font-esports font-black italic text-lg uppercase tracking-wider text-[#ffe500]">LIVE BROADCAST{brandName ? ` • ${brandName}` : ''}</span>
        </div>
      </footer>
    </div>
  );

  if (obsMode) return startStage;
  return (
    <div ref={previewWrapRef} className="relative w-full overflow-hidden rounded-md border border-[#ffe500]/50 bg-black/50" style={{ aspectRatio: '1085 / 610' }}>
      <div className="absolute top-0 left-0 origin-top-left" style={{ width: '1085px', height: '610px', transform: `scale(${previewScale})` }}>{startStage}</div>
    </div>
  );
}
