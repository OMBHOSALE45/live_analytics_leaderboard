import { useEffect, useMemo, useState } from 'react';
import { computeWinProbabilities, extractRemainingTop4Teams } from './utils/remainingTeams.js';

const DEMO_LAST_4_TEAMS = [
  {
    id: 'demo-1',
    name: 'FX.BOPS',
    clanTag: 'FX',
    logo: 'LOGOS/FX.png',
    color: '#A855F7',
    kills: 11,
    alive: 3,
    players: [
      { slot: 1, name: 'P1', alive: true, hpState: 'ALIVE', hp: 100 },
      { slot: 2, name: 'P2', alive: true, hpState: 'ALIVE', hp: 100 },
      { slot: 3, name: 'P3', alive: true, hpState: 'ALIVE', hp: 100 },
      { slot: 4, name: 'P4', alive: false, hpState: 'DEAD', hp: 0 },
    ],
  },
  {
    id: 'demo-2',
    name: 'FL.ABCD',
    clanTag: 'FL',
    logo: 'LOGOS/FL.png',
    color: '#FF7F00',
    kills: 8,
    alive: 4,
    players: [
      { slot: 1, name: 'P1', alive: true, hpState: 'KNOCKED', hp: 45 },
      { slot: 2, name: 'P2', alive: true, hpState: 'ALIVE', hp: 90 },
      { slot: 3, name: 'P3', alive: true, hpState: 'KNOCKED', hp: 60 },
      { slot: 4, name: 'P4', alive: true, hpState: 'ALIVE', hp: 100 },
    ],
  },
  {
    id: 'demo-3',
    name: 'RNTX',
    clanTag: 'RNTX',
    logo: 'LOGOS/RNTX.png',
    color: '#00D860',
    kills: 7,
    alive: 2,
    players: [
      { slot: 1, name: 'P1', alive: false, hpState: 'DEAD', hp: 0 },
      { slot: 2, name: 'P2', alive: true, hpState: 'ALIVE', hp: 100 },
      { slot: 3, name: 'P3', alive: false, hpState: 'DEAD', hp: 0 },
      { slot: 4, name: 'P4', alive: true, hpState: 'ALIVE', hp: 85 },
    ],
  },
  {
    id: 'demo-4',
    name: 'RRQ',
    clanTag: 'RRQ',
    logo: 'LOGOS/RRQ.png',
    color: '#0EA5E9',
    kills: 5,
    alive: 1,
    players: [
      { slot: 1, name: 'P1', alive: false, hpState: 'DEAD', hp: 0 },
      { slot: 2, name: 'P2', alive: false, hpState: 'DEAD', hp: 0 },
      { slot: 3, name: 'P3', alive: true, hpState: 'ALIVE', hp: 70 },
      { slot: 4, name: 'P4', alive: false, hpState: 'DEAD', hp: 0 },
    ],
  },
];

function getTriangleClass(player) {
  if (!player || !player.alive || player.hpState === 'DEAD' || player.hp <= 0) {
    return 'status-eliminated';
  }
  if (player.hpState === 'KNOCKED') {
    return 'status-knocked';
  }
  return 'status-alive';
}

function getTriangleLabel(player, idx) {
  const num = idx + 1;
  if (!player || !player.alive || player.hpState === 'DEAD') return `Player ${num}: Eliminated`;
  if (player.hpState === 'KNOCKED') return `Player ${num}: Knocked`;
  return `Player ${num}: Alive`;
}

function deriveShortTag(team) {
  if (team?.clanTag && String(team.clanTag).trim()) {
    return String(team.clanTag).trim().slice(0, 4).toUpperCase();
  }
  const raw = String(team?.name || 'TM').replace(/^TEAM\s+/i, '').trim();
  const token = raw.split(/[\s._-]+/)[0] || raw;
  return token.slice(0, 4).toUpperCase() || 'TM';
}

function resolveLogoUrl(rawLogo) {
  const s = String(rawLogo || '').trim();
  if (!s) return null;
  if (/^(?:https?:|data:|blob:)/i.test(s)) return s;
  if (s.startsWith('/api/')) return s;
  return `/api/roster/logo?file=${encodeURIComponent(s)}`;
}

function buildLogoCandidates(team) {
  const seen = new Set();
  const urls = [];
  const push = (u) => {
    if (u && !seen.has(u)) {
      seen.add(u);
      urls.push(u);
    }
  };

  if (team?.logo) {
    push(resolveLogoUrl(team.logo));
  }

  const tag = String(team?.clanTag || '').trim();
  const name = String(team?.name || '').trim();
  const cleanName = name.replace(/^TEAM\s+/i, '').trim();
  const firstToken = (cleanName.split(/[\s._-]+/)[0] || '').trim();

  for (const key of [tag, name, cleanName, firstToken]) {
    if (!key) continue;
    const upper = key.toUpperCase();
    for (const ext of ['png', 'webp', 'jpg']) {
      push(`/api/roster/logo?file=${encodeURIComponent(`LOGOS/${upper}.${ext}`)}`);
    }
  }
  return urls;
}

function TeamCrestFallback({ team }) {
  const accent = team?.color || '#00F0FF';
  const tag = deriveShortTag(team);
  return (
    <svg
      aria-label={`${team?.name || 'Team'} Crest`}
      className="w-11 h-11 -mt-2"
      fill="none"
      viewBox="0 0 64 64"
      xmlns="http://www.w3.org/2000/svg"
    >
      <circle cx="32" cy="32" r="24" fill="#12091d" stroke={accent} strokeWidth="3.5" />
      <circle cx="32" cy="32" r="19" stroke="#ffffff" strokeOpacity="0.65" strokeDasharray="4 3" strokeWidth="1.4" />
      <text
        x="32"
        y="37"
        textAnchor="middle"
        fill="#ffffff"
        fontFamily="Barlow Condensed, sans-serif"
        fontSize={tag.length >= 3 ? '14' : '17'}
        fontWeight="800"
        letterSpacing="0.5"
      >
        {tag}
      </text>
    </svg>
  );
}

function TeamLogoBadge({ team }) {
  const candidates = useMemo(() => buildLogoCandidates(team), [team]);
  const [attemptIdx, setAttemptIdx] = useState(0);
  const keyStr = `${team?.logo || ''}|${team?.clanTag || ''}|${team?.name || ''}`;
  const [prevKey, setPrevKey] = useState(keyStr);

  if (prevKey !== keyStr) {
    setPrevKey(keyStr);
    setAttemptIdx(0);
  }

  const activeUrl = attemptIdx < candidates.length ? candidates[attemptIdx] : null;
  if (!activeUrl) {
    return <TeamCrestFallback team={team} />;
  }

  return (
    <img
      src={activeUrl}
      alt={team?.name || 'Team Logo'}
      className="w-12 h-12 -mt-2 object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)]"
      onError={() => setAttemptIdx((prev) => prev + 1)}
      draggable={false}
    />
  );
}

function TeamRosterCard({ team, isFavorite }) {
  const players = Array.isArray(team?.players) ? team.players : [];
  const winPercent = Math.max(0, Math.min(100, Number(team?.winPercent ?? 0)));

  return (
    <article
      className="relative flex items-start w-[290px] h-[102px] select-none shrink-0"
      data-purpose="team-card"
    >
      {/* Decorative Electric Volt layered SVG geometry (hidden on other themes) */}
      <svg className="ev-top4-bg-svg" viewBox="0 0 306 84" preserveAspectRatio="none" fill="none" aria-hidden="true">
        <g stroke="#FFFFFF" strokeOpacity="0.075" strokeWidth="1">
          <path d="M98,14 C138,0 176,28 226,10 C258,0 282,22 314,8" />
          <path d="M88,36 C132,16 178,48 228,28 C262,14 286,38 314,24" />
          <path d="M82,58 C126,38 176,68 230,48 C264,34 286,58 314,44" />
          <path d="M108,82 C148,54 196,80 246,58 C272,46 292,66 314,58" />
          <ellipse cx="192" cy="38" rx="34" ry="18" />
          <ellipse cx="192" cy="38" rx="18" ry="9" />
          <ellipse cx="264" cy="48" rx="26" ry="14" />
        </g>
        {/* Upper-right L-shaped yellow micro dot cluster */}
        <g fill="#FFE600">
          <rect x="281" y="7" width="2.5" height="2.5" />
          <rect x="288" y="7" width="2.5" height="2.5" />
          <rect x="295" y="7" width="2.5" height="2.5" />
          <rect x="295" y="14" width="2.5" height="2.5" />
          <rect x="295" y="21" width="2.5" height="2.5" />
        </g>
      </svg>
      <svg className="ev-top4-wedge-svg" viewBox="0 0 306 84" preserveAspectRatio="none" overflow="visible" fill="none" aria-hidden="true">
        {/* Diagonal royal blue offset slash connecting beneath lower yellow seam into WIN bar */}
        <polygon points="73,84 89,84 128,30 112,30" fill="#2356E8" />
        {/* Folded yellow ribbon panel with stepped 7px top overhang */}
        <polygon points="0,0 74,0 84,-7 142,-7 78,84 0,84" fill="#FFE600" />
        {/* Beveled fold crease shadow behind top-right overhang */}
        <polygon points="134,0 142,-7 147,0" fill="#D6B800" />
        {/* Far-left thin royal blue outer sliver (upper ~30%, tapered bottom) */}
        <polygon points="0,0 4,0 4,23 0,29" fill="#2356E8" />
        {/* Upper-left tiny dark right triangle notch */}
        <polygon points="10,7 18,7 10,15" fill="#141517" />
        {/* Micro dark + crosshairs: lower-left & upper-right near fold */}
        <g stroke="#141517" strokeWidth="1.05" strokeOpacity="0.88">
          <line x1="13" y1="71" x2="23" y2="71" /><line x1="18" y1="66" x2="18" y2="76" />
          <line x1="106" y1="14" x2="116" y2="14" /><line x1="111" y1="9" x2="111" y2="19" />
        </g>
      </svg>
      <svg className="ev-top4-outer-svg" viewBox="0 0 306 84" preserveAspectRatio="none" overflow="visible" fill="none" aria-hidden="true">
        {/* Detached yellow corner bar floating ~4.5px outside bottom-right 18px chamfer */}
        <polygon points="262,85 289,85 310,64 310,69 291,89 258,89" fill="#FFE600" />
        {/* Smaller parallel royal blue slash outside bottom-right chamfer */}
        <polygon points="297,89 313,73 313,79 303,89" fill="#2356E8" />
      </svg>

      {/* Left Icy-Cyan Triangular Badge spanning flush alongside all stacked bars */}
      <div className="ice-badge relative z-20 w-[86px] h-[98px] flex items-center justify-center shrink-0">
        <TeamLogoBadge team={team} />
      </div>

      {/* Right Seamlessly Stacked Angled Bars */}
      <div className="top4-bars-stack flex flex-col justify-start -ml-6 w-[228px] z-10">
        {/* Top Bar: Large Centered 4 Player Status Triangles */}
        <div className="angled-bar-top h-[36px] pl-9 pr-5 flex items-center justify-center gap-3.5 shadow-lg">
          {[0, 1, 2, 3].map((idx) => {
            const player = players[idx];
            return (
              <span
                key={idx}
                className={`status-triangle ${getTriangleClass(player)}`}
                title={getTriangleLabel(player, idx)}
              />
            );
          })}
        </div>

        {/* Middle Bar: Larger Team Name */}
        <div
          className={`angled-bar-bottom h-[34px] -mt-[2px] pl-9 pr-5 flex items-center justify-center overflow-hidden shadow-md ${
            team?.isSpectated ? 'ring-1 ring-amber-400/70' : ''
          }`}
        >
          <h2 className="top4-team-name max-w-full text-white font-extrabold text-[23px] tracking-wider uppercase leading-none truncate">
            {team?.name || 'TEAM'}
          </h2>
        </div>

        {/* Bottom Attached Bar: Large Win Percentage */}
        <div
          className="angled-bar-win relative h-[32px] -mt-[2px] pl-9 pr-6 flex items-center justify-center gap-2 overflow-hidden shadow-md"
          title={`Win Probability: ${winPercent}%`}
        >
          <div
            className={`top4-win-fill absolute inset-y-0 left-0 transition-[width] duration-300 ease-out pointer-events-none ${
              isFavorite
                ? 'bg-gradient-to-r from-cyan-500/40 via-teal-400/25 to-emerald-400/20'
                : 'bg-gradient-to-r from-purple-500/35 via-fuchsia-500/20 to-transparent'
            }`}
            style={{ width: `${winPercent}%` }}
          />
          <span className="top4-win-label relative z-10 text-[13px] font-bold tracking-widest text-purple-200/95 uppercase leading-none">
            WIN
          </span>
          <span
            className={`top4-win-num relative z-10 text-[22px] font-extrabold tracking-wide leading-none ${
              isFavorite ? 'text-cyan-300 drop-shadow-[0_0_8px_rgba(0,240,255,0.45)]' : 'text-white'
            }`}
          >
            {winPercent}%
          </span>
        </div>
      </div>
    </article>
  );
}

export default function App() {
  const [liveData, setLiveData] = useState(null);

  const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const onlyFinal4 = params?.get('final4') === '1';
  const showStudioBg = params?.get('bg') === '1';
  const forceDemo = params?.get('demo') === '1';

  useEffect(() => {
    let ws;
    let sse;
    let reconnectTimer;
    let cancelled = false;

    const applyPayload = (data) => {
      if (cancelled || !data) return;
      if (Array.isArray(data.leaderboard) || data.spectatorHp || data.spectatorTeam) {
        setLiveData(data);
      }
    };

    const overlayKey = typeof window !== 'undefined'
      ? (new URLSearchParams(window.location.search).get('key') || '').trim()
      : '';
    const withKey = (rawUrl) => {
      if (!overlayKey) return rawUrl;
      return `${rawUrl}${rawUrl.includes('?') ? '&' : '?'}key=${encodeURIComponent(overlayKey)}`;
    };

    const pollMatch = async () => {
      const host = window.location.hostname || 'localhost';
      for (const url of [withKey('/api/match'), withKey(`http://${host}:3001/api/match`), `/live_state.json?t=${Date.now()}`]) {
        try {
          const res = await fetch(url);
          if (res.ok) {
            const json = await res.json();
            if (json && (json.leaderboard || json.match || json.spectatorHp)) {
              applyPayload(json);
              return;
            }
          }
        } catch {
          // Try next endpoint
        }
      }
    };

    pollMatch();
    const pollInterval = setInterval(pollMatch, 500);

    let wsCandidateIdx = 0;
    const connectWebSocket = () => {
      try {
        const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const candidates = [withKey(`${proto}//${window.location.host}/ws`)];
        if (window.location.protocol === 'http:' && window.location.port !== '3001') {
          const host = window.location.hostname || 'localhost';
          candidates.push(withKey(`ws://${host}:3001`));
        }
        ws = new WebSocket(candidates[wsCandidateIdx % candidates.length]);
        ws.onopen = () => {
          wsCandidateIdx = 0;
        };
        ws.onmessage = (event) => {
          try {
            const msg = JSON.parse(event.data);
            if (msg.type === 'init' || msg.type === 'leaderboard:update') {
              applyPayload(msg.data);
            }
          } catch {
            // Ignore malformed socket frames
          }
        };
        ws.onclose = () => {
          if (!cancelled) {
            wsCandidateIdx = (wsCandidateIdx + 1) % candidates.length;
            reconnectTimer = setTimeout(connectWebSocket, 2500);
          }
        };
        ws.onerror = () => ws.close();
      } catch {
        try {
          sse = new EventSource(withKey('/api/stream'));
          sse.onmessage = (e) => {
            try {
              const msg = JSON.parse(e.data);
              if (msg.type === 'init' || msg.type === 'leaderboard:update') {
                applyPayload(msg.data);
              }
            } catch {
              // Ignore malformed SSE frames
            }
          };
        } catch {
          // Polling remains active
        }
      }
    };

    connectWebSocket();

    return () => {
      cancelled = true;
      clearInterval(pollInterval);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (ws) ws.close();
      if (sse) sse.close();
    };
  }, []);

  const leaderboard = liveData?.leaderboard || [];
  const spectatorTeam = liveData?.spectatorTeam || liveData?.match?.spectatorTeam || null;
  const spectatorHp = liveData?.spectatorHp || liveData?.match?.spectatorHp || null;

  const liveTop4 = extractRemainingTop4Teams(leaderboard, spectatorTeam, spectatorHp, onlyFinal4);
  const demoWithWin = useMemo(() => computeWinProbabilities(DEMO_LAST_4_TEAMS), []);
  const displayTeams = forceDemo || (!liveData && !onlyFinal4) ? demoWithWin : liveTop4;

  if (displayTeams.length === 0) {
    return null;
  }

  const maxWinPct = Math.max(...displayTeams.map((t) => Number(t.winPercent ?? 0)));

  return (
    <main
      className={`${showStudioBg ? 'studio-backdrop flex items-center justify-center p-6' : 'w-[1300px] h-[120px] box-border flex items-center justify-center overflow-hidden p-0 m-0'}`}
      data-purpose="squad-roster-container"
    >
      <section
        aria-label="Remaining 4 Teams Squad Roster"
        className="flex flex-nowrap items-center justify-center gap-6 w-[1300px] h-[120px] box-border overflow-hidden"
      >
        {displayTeams.map((team) => (
          <TeamRosterCard
            key={team.id || team.colorName || team.name}
            team={team}
            isFavorite={Number(team.winPercent ?? 0) === maxWinPct && maxWinPct > 0}
          />
        ))}
      </section>
    </main>
  );
}
