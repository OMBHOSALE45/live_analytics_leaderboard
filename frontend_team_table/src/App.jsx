import { useEffect, useState } from 'react';

const preloadedHealthLogos = new Set();
function preloadHealthLogos(teams) {
  if (typeof Image === 'undefined' || !Array.isArray(teams)) return;
  for (const t of teams) {
    const raw = String(t?.logo || '').trim();
    if (!raw) continue;
    const url = (/^(?:https?:|data:|blob:)/i.test(raw) || raw.startsWith('/api/') || raw.startsWith('/uploads/'))
      ? raw
      : `/api/roster/logo?file=${encodeURIComponent(raw)}`;
    if (preloadedHealthLogos.has(url)) continue;
    preloadedHealthLogos.add(url);
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    if (typeof img.decode === 'function') img.decode().catch(() => {});
  }
}

const DEFAULT_SQUAD = {
  clanTag: '1',
  fullName: 'TEAM 1',
  logoText: '1',
  logoUrl: null,
  flagColors: null,
  chakra: false,
  players: [
    { seat: 1, name: 'Player_1', kills: 0, weapon: '', status: 'none', alive: true, hp: 100, hpState: 'ALIVE' },
    { seat: 2, name: 'Player_2', kills: 0, weapon: '', status: 'none', alive: true, hp: 100, hpState: 'ALIVE' },
    { seat: 3, name: 'Player_3', kills: 0, weapon: '', status: 'none', alive: true, hp: 100, hpState: 'ALIVE' },
    { seat: 4, name: 'Player_4', kills: 0, weapon: '', status: 'none', alive: true, hp: 100, hpState: 'ALIVE' },
  ],
};

function WeaponIcon({ weapon }) {
  if (!weapon) return null;
  if (weapon === 'fist') {
    return (
      <div className="w-16 h-7 flex items-center justify-center text-white" title="Melee / Fist">
        <svg className="w-7 h-7 fill-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)]" viewBox="0 0 24 24">
          <path d="M19.5 7.5a2.5 2.5 0 0 0-2.5-2.5c-.3 0-.6.1-.8.2-.5-.7-1.3-1.2-2.2-1.2-.5 0-.9.1-1.3.4-.5-.9-1.4-1.4-2.5-1.4-1.4 0-2.5 1-2.7 2.3-.3-.1-.7-.1-1-.1-2.2 0-4 1.8-4 4 0 .9.3 1.8.8 2.5L2 14.5V20c0 1.1.9 2 2 2h8.5c2.4 0 4.6-1.3 5.8-3.4l2.7-4.7c.3-.5.5-1.1.5-1.7V7.5z" />
        </svg>
      </div>
    );
  }
  if (weapon === 'sniper') {
    return (
      <div className="w-16 h-7 flex items-center justify-center" title="Sniper Rifle (AWM / Kar98k)">
        <svg className="w-16 h-6 fill-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)]" viewBox="0 0 64 20">
          <path d="M2 14h10l3-4h18v2h-12l-2 3h-8v3H1l1-4zm24-6h12v2H26V8zm14 2h14v2H40v-2zm15 0h8v1h-8v-1zM28 12h14l4 4h-6l-3-2h-8l-1-2z" />
        </svg>
      </div>
    );
  }
  return (
    <div className="w-16 h-7 flex items-center justify-center" title="Assault Rifle">
      <svg className="w-14 h-5 fill-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)]" viewBox="0 0 48 18">
        <path d="M2 12h7l2-4h18v2h-8l-2 4h-5v3H2v-5zm22-3h16v2H24V9zm16 1h6v1h-6v-1zM27 12h8l2 5h-4l-2-3h-4v-2z" />
      </svg>
    </div>
  );
}

function StatusBadge({ status }) {
  if (status === 'parachute') {
    return (
      <div className="text-cyan-300 pl-1" title="In Parachute / Redeploying">
        <svg className="w-4 h-4 fill-current filter drop-shadow-[0_0_4px_#38bdf8]" viewBox="0 0 24 24">
          <path d="M12 2C6.48 2 2 6.48 2 12c0 .4.04.79.1 1.18l3.14-1.57A6.978 6.978 0 0 1 12 4c2.87 0 5.37 1.73 6.48 4.22l3.23 1.62C21.89 8.27 17.43 2 12 2zm-1 11h2v3h-2v-3zm0 5h2v4h-2v-4zM6 13.5l3.5 3.5 1.4-1.4-3.5-3.5L6 13.5zm12 0l-1.4-1.4-3.5 3.5 1.4 1.4L18 13.5z" />
        </svg>
      </div>
    );
  }
  if (status === 'car') {
    return (
      <div className="text-gray-100 pl-1" title="Driver in Vehicle">
        <svg className="w-3.5 h-4.5 fill-current filter drop-shadow" viewBox="0 0 24 30">
          <path d="M5 2c-1.1 0-2 .9-2 2v2h2V4h14v2h2V4c0-1.1-.9-2-2-2H5zm-2 7h2v6H3V9zm16 0h2v6h-2V9zM5 7h14c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2v3c0 .5-.4 1-1 1h-2c-.5 0-1-.5-1-1v-2H9v2c0 .5-.5 1-1 1H6c-.6 0-1-.5-1-1v-3c-1.1 0-2-.9-2-2V9c0-1.1.9-2 2-2zm2 4v2h10v-2H7zm0 5v2h10v-2H7z" />
        </svg>
      </div>
    );
  }
  return null;
}

function buildSquadState(team, spectatorHp) {
  const hpPlayers = Array.isArray(spectatorHp?.players) ? spectatorHp.players : [];
  const hpBySlot = new Map(hpPlayers.map((p) => [Number(p.slot), p]));
  const basePlayers = Array.isArray(team?.players) && team.players.length > 0
    ? team.players.slice(0, 4)
    : DEFAULT_SQUAD.players;

  const hasExplicitSlots = basePlayers.some((p) => p && (p.slot !== undefined || p.seat !== undefined));
  const players = [0, 1, 2, 3].map((idx) => {
    const slotNum = idx + 1;
    const tp = hasExplicitSlots
      ? basePlayers.find((p) => Number(p?.slot || p?.seat) === slotNum)
      : basePlayers[idx];
    const hpEntry = hpBySlot.get(slotNum);
    const rawHp = typeof hpEntry?.hp === 'number'
      ? hpEntry.hp
      : (typeof tp?.hp === 'number' ? tp.hp : (tp?.alive === false ? 0 : 100));
    const hpState = hpEntry?.state
      || tp?.hpState
      || tp?.hp_state
      || (rawHp <= 0 || tp?.alive === false ? 'DEAD' : 'ALIVE');
    const isAlive = hpState !== 'DEAD' && rawHp > 0;
    const isRed = Boolean(hpEntry?.isRed) || hpState === 'KNOCKED';

    return {
      seat: tp?.slot || tp?.seat || slotNum,
      name: tp?.name || `Player_${slotNum}`,
      kills: tp?.kills ?? 0,
      weapon: tp?.weapon || '',
      status: tp?.status || 'none',
      alive: isAlive,
      isRed,
      hp: Math.max(0, Math.min(100, rawHp)),
      hpState: isRed && isAlive ? 'KNOCKED' : hpState,
    };
  });

  if (!team) {
    return {
      ...DEFAULT_SQUAD,
      players,
    };
  }

  const rawName = (team.name || 'TEAM').trim();
  const tag = (team.clanTag || rawName.replace(/^TEAM\s+/i, '').split(/\s+/)[0].slice(0, 6)).toUpperCase() || 'TEAM';
  const rawLogo = String(team.logo || '').trim();
  let logoUrl = null;
  if (rawLogo) {
    if (/^(?:https?:|data:|blob:)/i.test(rawLogo) || rawLogo.startsWith('/api/') || rawLogo.startsWith('/uploads/')) {
      logoUrl = rawLogo;
    } else {
      logoUrl = `/api/roster/logo?file=${encodeURIComponent(rawLogo)}`;
    }
  }

  return {
    clanTag: tag,
    fullName: rawName.toUpperCase(),
    logoText: tag.toLowerCase(),
    logoUrl,
    flagColors: Array.isArray(team.flagColors) && team.flagColors.length >= 2 ? team.flagColors : null,
    chakra: Boolean(team.chakra),
    players,
  };
}

function getHpBarClass(hp, hpState) {
  if (hpState === 'DEAD' || hp <= 0) {
    return 'bg-transparent';
  }
  if (hpState === 'KNOCKED') {
    return 'knocked-bleed-bar ffws-hp-knocked border-r-2 border-red-400 shadow-[inset_0_0_18px_rgba(239,68,68,0.5)]';
  }
  return `ffws-hp-frosted ${hp < 99.5 ? 'border-r-2 border-white/80' : ''}`;
}

export default function App() {
  const [liveData, setLiveData] = useState(null);
  const [hpLive, setHpLive] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    let ws = null;
    let wsConnected = false;
    let retryDelayMs = 1000;
    let reconnectTimer = null;
    let pollInterval = null;
    let cancelled = false;

    // Claim design channel so design_sync.js does not open a duplicate WebSocket
    if (typeof window !== 'undefined' && typeof window.__claimDesignChannel === 'function') {
      window.__claimDesignChannel();
    } else if (typeof window !== 'undefined') {
      window.__ffwsDesignClaimed = true;
    }

    const overlayKey = typeof window !== 'undefined'
      ? (new URLSearchParams(window.location.search).get('key') || '').trim()
      : '';
    const withKey = (rawUrl) => {
      if (!overlayKey) return rawUrl;
      return `${rawUrl}${rawUrl.includes('?') ? '&' : '?'}key=${encodeURIComponent(overlayKey)}`;
    };

    const applyPayload = (data) => {
      if (cancelled || !data) return;
      const specHp = data.spectatorHp || data.match?.spectatorHp || null;
      const specTeam = data.spectatorTeam || data.match?.spectatorTeam || null;
      const hasTeams = Array.isArray(data.leaderboard) && data.leaderboard.length > 0;
      if (hasTeams) preloadHealthLogos(data.leaderboard);
      if (specTeam) preloadHealthLogos([specTeam]);
      if (hasTeams || specTeam || (specHp && Array.isArray(specHp.players) && specHp.players.length > 0)) {
        setLiveData(data);
        setHpLive(Boolean(specHp && Array.isArray(specHp.players) && specHp.players.length > 0));
      }
    };

    const fetchInitialMatch = async () => {
      if (cancelled) return;
      const urls = [withKey('/api/match')];
      if (window.location.protocol === 'http:' && window.location.port !== '3001') {
        const host = window.location.hostname || 'localhost';
        urls.push(withKey(`http://${host}:3001/api/match`));
      }
      for (const url of urls) {
        try {
          const res = await fetch(url, { cache: 'no-store' });
          if (res.ok) {
            const json = await res.json();
            if (json && (json.leaderboard || json.match || json.spectatorHp)) {
              applyPayload(json);
              return;
            }
          }
        } catch {
          // Try next tier
        }
      }
    };

    const scheduleReconnect = () => {
      if (cancelled || reconnectTimer !== null) return;
      const wait = retryDelayMs;
      retryDelayMs = Math.min(10000, Math.round(retryDelayMs * 1.6));
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        connectWebSocket();
      }, wait);
    };

    let wsCandidateIdx = 0;
    const connectWebSocket = () => {
      if (cancelled) return;
      if (ws) {
        try {
          ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null;
          ws.close();
        } catch { /* noop */ }
        ws = null;
      }
      try {
        const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const subParam = 'subscribe=leaderboard,design';
        const primaryBase = withKey(`${proto}//${window.location.host}/ws`);
        const candidates = [`${primaryBase}${primaryBase.includes('?') ? '&' : '?'}${subParam}`];
        if (window.location.protocol === 'http:' && window.location.port !== '3001') {
          const altBase = withKey(`ws://${window.location.hostname || 'localhost'}:3001/ws`);
          candidates.push(`${altBase}${altBase.includes('?') ? '&' : '?'}${subParam}`);
        }
        const nextWs = new WebSocket(candidates[wsCandidateIdx % candidates.length]);
        ws = nextWs;
        nextWs.onopen = () => {
          if (cancelled || ws !== nextWs) return;
          wsConnected = true;
          wsCandidateIdx = 0;
          retryDelayMs = 1000;
        };
        nextWs.onmessage = (event) => {
          try {
            const msg = JSON.parse(event.data);
            if (msg.type === 'design:update' && msg.data?.presetId) {
              if (typeof window.__applyOverlayDesign === 'function') {
                window.__applyOverlayDesign(msg.data.presetId);
              }
              return;
            }
            if (msg.type === 'init' || msg.type === 'leaderboard:update') {
              applyPayload(msg.data);
            }
          } catch {
            // Ignore malformed frames
          }
        };
        nextWs.onerror = () => {
          wsConnected = false;
        };
        nextWs.onclose = () => {
          if (ws !== nextWs) return;
          ws = null;
          wsConnected = false;
          if (!cancelled) {
            wsCandidateIdx = (wsCandidateIdx + 1) % candidates.length;
            scheduleReconnect();
          }
        };
      } catch {
        wsConnected = false;
        scheduleReconnect();
      }
    };

    fetchInitialMatch();
    connectWebSocket();
    // Only poll HTTP while WebSocket is disconnected (keeps HTTP/1.1 slots free)
    pollInterval = setInterval(() => {
      if (!cancelled && !wsConnected) fetchInitialMatch();
    }, 4000);

    return () => {
      cancelled = true;
      clearInterval(pollInterval);
      clearTimeout(reconnectTimer);
      if (ws) {
        try {
          ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null;
          ws.close();
        } catch { /* noop */ }
        ws = null;
      }
    };
  }, []);

  const spectatorHp = liveData?.spectatorHp || liveData?.match?.spectatorHp || null;
  const spectatorTeam = liveData?.spectatorTeam || liveData?.match?.spectatorTeam || null;
  const activeTeam = spectatorTeam || (
    Array.isArray(liveData?.leaderboard)
      ? liveData.leaderboard.find((t) => t.isSpectated) || null
      : null
  );
  const squad = buildSquadState(activeTeam, spectatorHp);
  const totalElims = squad.players.reduce((sum, p) => sum + (p.kills || 0), 0);

  useEffect(() => {
    setLogoFailed(false);
  }, [squad.logoUrl]);

  return (
    <div
      className="hb-card w-[500px] h-[420px] box-border flex flex-col bg-transparent transition-all duration-300 select-none overflow-hidden"
      data-purpose="esports-squad-card"
      id="ffws-squad-overlay"
    >
      {/* Squad Header matching reference broadcast overlay */}
      <div className="relative h-[116px] w-full flex-shrink-0">
        {/* Bottom Header Banner (spans full 500px width under the circle emblem) */}
        <div className="absolute left-0 right-0 bottom-0 h-[62px] ffws-header-bg overflow-hidden flex items-center justify-between pl-[138px] pr-5">
          <div className="absolute inset-0 ffws-header-flare pointer-events-none" />
          <div className="absolute top-0 left-[222px] right-0 h-[1.5px] bg-gradient-to-r from-white/75 via-purple-300/50 to-transparent pointer-events-none" />

          <h2 className="hb-team-title relative z-10 font-hud font-semibold text-[34px] tracking-wide text-white uppercase leading-none truncate min-w-0 max-w-full pr-2 drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]">
            {squad.clanTag}
          </h2>

          <div className="relative z-10 flex items-baseline gap-4 flex-shrink-0">
            <span className="font-hud font-medium text-[28px] text-white/85 tracking-wide leading-none">
              Elim
            </span>
            <span className="font-tall-num text-[38px] font-semibold text-white tracking-normal tabular-nums min-w-[22px] text-right leading-none drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
              {totalElims}
            </span>
          </div>
        </div>

        {/* Left Solid Purple Block + Oversized Circular Emblem */}
        <div className="absolute top-0 left-0 w-[126px] h-[116px] ffws-logo-block flex items-center justify-center z-10 shadow-[4px_0_14px_rgba(12,4,26,0.45)]">
          <div
            className="w-[106px] h-[106px] rounded-full bg-[#1f2f73] border-[1.5px] border-white/85 flex items-center justify-center overflow-hidden shadow-[0_2px_12px_rgba(0,0,0,0.55)]"
            id="teamLogoHolder"
          >
            {squad.logoUrl && !logoFailed ? (
              <img
                key={squad.logoUrl}
                src={squad.logoUrl}
                alt={squad.clanTag}
                className="w-full h-full object-contain p-1.5"
                onError={() => setLogoFailed(true)}
              />
            ) : (
              <span className="font-hud font-bold text-white text-2xl tracking-tight uppercase">
                {squad.logoText}
              </span>
            )}
          </div>
        </div>

        {/* Country Flag Flush Next to Logo Block (rendered only when team provides flagColors) */}
        {Array.isArray(squad.flagColors) && squad.flagColors.length >= 2 && (
          <div className="absolute top-0 left-[126px] w-[96px] h-[54px] z-20 overflow-hidden shadow-md bg-white flex flex-col justify-between">
            <div className="w-full h-1/3" style={{ backgroundColor: squad.flagColors[0] }} />
            <div className="w-full h-1/3 bg-white flex items-center justify-center relative">
              {squad.chakra && (
                <div className="w-3.5 h-3.5 rounded-full border-[1.5px] border-[#000080] flex items-center justify-center">
                  <div className="w-1 h-1 bg-[#000080] rounded-full" />
                </div>
              )}
            </div>
            <div className="w-full h-1/3" style={{ backgroundColor: squad.flagColors[1] }} />
          </div>
        )}
      </div>

      {/* Squad Roster Rows (4 rows x ~76px = 304px) */}
      <div className="flex-1 flex flex-col font-hud min-h-0">
        {squad.players.map((player) => {
          const isDead = player.hpState === 'DEAD' || player.hp <= 0;
          const isKnocked = player.hpState === 'KNOCKED';
          const hpPct = Math.max(0, Math.min(100, player.hp ?? 100));

          return (
            <div
              key={player.seat}
              className={`${isKnocked ? 'knocked-active' : ''} flex-1 flex items-stretch relative overflow-hidden border-t-[2px] border-[#0a0316]`}
            >
              {/* Left Seat Number Box */}
              <div
                className={`hb-seat-box w-[48px] flex items-center justify-center flex-shrink-0 border-r-[2px] border-[#0a0316] ${
                  isDead
                    ? 'bg-[#05020b] text-white/25'
                    : isKnocked
                      ? 'bg-[#450a0a] text-red-200'
                      : 'bg-[#10041e] text-white'
                }`}
              >
                <span className="font-tall-num text-[36px] font-semibold leading-none tabular-nums">
                  {player.seat}
                </span>
              </div>

              {/* Right Solid Track + Live HP Bar */}
              <div
                className={`flex-1 relative flex items-center justify-between pl-4 pr-5 overflow-hidden ${
                  isDead
                    ? 'bg-[#080311] border-t border-white/10'
                    : 'ffws-player-track border-t border-white/25'
                }`}
              >
                {!isDead && (
                  <>
                    <div
                      className={`absolute inset-y-0 left-0 ${isKnocked ? 'bg-red-500/35' : 'bg-white/15'} transition-[width] duration-500 ease-out pointer-events-none z-0`}
                      style={{ width: `${hpPct}%` }}
                    />
                    <div
                      className={`absolute inset-y-0 left-0 ${getHpBarClass(hpPct, player.hpState)} transition-[width] duration-75 ease-linear pointer-events-none z-0`}
                      style={{ width: `${hpPct}%` }}
                    />
                  </>
                )}

                <div className="relative z-10 flex items-center gap-2.5 min-w-0">
                  <span
                    className={`hb-player-name font-hud font-semibold text-[30px] tracking-wide uppercase truncate leading-none ${
                      isDead
                        ? 'text-white/30'
                        : isKnocked
                          ? 'text-red-100 drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]'
                          : 'text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]'
                    }`}
                  >
                    {player.name}
                  </span>
                  {isKnocked && (
                    <span className="px-1.5 py-0.5 rounded bg-red-600/90 border border-red-300/40 text-[10px] font-chakra font-bold text-white tracking-wider uppercase animate-pulse shadow-[0_0_8px_rgba(239,68,68,0.8)]">
                      KNOCKED
                    </span>
                  )}
                  {isDead && (
                    <span className="px-1.5 py-0.5 rounded bg-[#140924] border border-white/15 text-[10px] font-chakra font-bold text-white/35 tracking-wider uppercase">
                      DEAD
                    </span>
                  )}
                </div>

                <div className={`relative z-10 flex items-center gap-5 flex-shrink-0 ${isDead ? 'opacity-25 grayscale' : ''}`}>
                  <WeaponIcon weapon={player.weapon} />
                  <span className="font-tall-num text-[36px] font-semibold text-white tracking-normal min-w-[22px] text-right leading-none tabular-nums drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
                    {player.kills}
                  </span>
                  <StatusBadge status={player.status} />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
