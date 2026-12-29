import { useEffect, useRef, useState } from 'react';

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
      <div className="hb-weapon-slot" title="Melee / Fist">
        <svg className="hb-weapon-svg hb-weapon-fist" viewBox="0 0 28 24" aria-hidden="true">
          <path d="M10.2 3.2c-1.2 0-2.1.8-2.3 1.9-.5-.2-1.1-.3-1.6-.1-1.1.3-1.8 1.3-1.8 2.4v2.3c-.9.3-1.5 1.1-1.5 2.1v2.8c0 1.3.6 2.5 1.6 3.3l2.6 2.1c.9.7 2 1.1 3.2 1.1h6.9c1.9 0 3.7-.9 4.8-2.4l2.2-3.1c.4-.6.7-1.4.7-2.2V8.6c0-1.5-1.2-2.7-2.7-2.7-.4 0-.8.1-1.1.2-.3-1.2-1.4-2.1-2.7-2.1-.6 0-1.2.2-1.6.5-.5-.9-1.4-1.5-2.5-1.5-.6 0-1.2.2-1.6.6-.5-.3-1.1-.4-1.6-.4Zm.2 2.4c.5 0 .9.4.9.9v2.8h-1.8V6.5c0-.5.4-.9.9-.9Zm4.1-.2c.5 0 .9.4.9.9v3h-1.8v-3c0-.5.4-.9.9-.9Zm4.1 1c.5 0 .9.4.9.9v2h-1.8v-2c0-.5.4-.9.9-.9Z" />
        </svg>
      </div>
    );
  }
  if (weapon === 'sniper') {
    return (
      <div className="hb-weapon-slot" title="Sniper Rifle (AWM / Kar98k)">
        <svg className="hb-weapon-svg" viewBox="0 0 96 24" aria-hidden="true">
          <path d="M29 4.5c0-.6.4-1 1-1h20c.6 0 1 .4 1 1v.8l2.5-.5c.5-.1 1 .3 1 .8v2.2c0 .5-.5.9-1 .8L51 8.1v.4c0 .4-.3.8-.7.9H46v1.3h12.2l1.2-1h22l1.5 1.1H94v1.6H82.9l-1 .8H60.8l-1 .8H50v3.2c0 .6-.4 1-1 1h-6.8l-.8-3.2h-4.5l-.8 3.6c-.2.7-.8 1.2-1.5 1.2h-3.2c-.6 0-1.1-.6-.9-1.2l1.1-3.8c-1.8-.3-3.9-.3-5.8.2L15.4 18.8c-.7.2-1.4.3-2.1.3H4.6c-1.2 0-2-.9-1.9-2.1l.4-4.2c.1-1 .9-1.8 1.9-1.8h12.8c1.5 0 3-.5 4.2-1.3l1.6-1.1H29v-4.1Zm8.6 10.6h2.2l1.1 2.2h3.4v-2.2h-6.7Zm12.4-6.9h-1.8v2.5H50V8.2Z" />
        </svg>
      </div>
    );
  }
  return (
    <div className="hb-weapon-slot" title="Assault Rifle">
      <svg className="hb-weapon-svg" viewBox="0 0 80 24" aria-hidden="true">
        <path d="M3.2 8.2c-1 0-1.8.8-1.8 1.8v7.6c0 1 .9 1.7 1.9 1.5l14.2-3.2c.8-.2 1.6-.2 2.4-.1l2.8.5-1.3 4.8c-.2.7.3 1.4 1 1.4h3.5c.6 0 1.2-.4 1.3-1l1.4-4.6h6.8c.7 0 1.4.2 1.9.7l1.8 4.4c.2.5.8.8 1.3.7l3.1-.5c.7-.1 1.1-.8.9-1.4l-1.9-4.7c-.2-.6-.1-1.3.4-1.7h12.1c.6 0 1.2-.3 1.6-.8l1.2-1.4h12.2v1.2h4.2V8.8h-4.2V10H64.5l-1.3-2.9h-2.1v2.6h-5.2V8.1c0-.6-.5-1.1-1.1-1.1H25.2c-.5 0-1-.2-1.3-.6l-1-1h-2.2v1.8h-3.6L3.2 8.2Zm29.2 6.8h4.9v2.1h-4.9V15Z" />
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

function getTeamById(teams, id) {
  if (!Array.isArray(teams) || id === null || id === undefined || String(id).trim() === '') return null;
  const target = String(id).trim();
  return teams.find((t) => t && t.id !== null && t.id !== undefined && String(t.id).trim() === target) || null;
}

function getTeamElims(team) {
  if (!team) return 0;
  if (typeof team.elims === 'number' && Number.isFinite(team.elims)) return team.elims;
  if (typeof team.kills === 'number' && Number.isFinite(team.kills)) return team.kills;
  if (Array.isArray(team.players)) {
    return team.players.reduce((sum, p) => sum + (Number(p?.kills) || 0), 0);
  }
  return 0;
}

function teamMatchKey(team) {
  if (!team) return '';
  if (team.id !== undefined && team.id !== null && String(team.id).trim() !== '') {
    return String(team.id).trim();
  }
  return '';
}

function getCurrentKillLeader(teams, seqMap) {
  if (!Array.isArray(teams) || !teams.length) return null;
  const ranked = teams.slice().sort((a, b) => {
    const diff = getTeamElims(b) - getTeamElims(a);
    if (diff !== 0) return diff;
    const aSeq = typeof a?.killSeq === 'number' ? a.killSeq : (seqMap?.[teamMatchKey(a)] || 0);
    const bSeq = typeof b?.killSeq === 'number' ? b.killSeq : (seqMap?.[teamMatchKey(b)] || 0);
    return bSeq - aSeq;
  });
  const top = ranked[0];
  return top && getTeamElims(top) >= 4 ? top : null;
}

function jrTornPath(x, y, w, h, notch = 10) {
  const x2 = x + w;
  const y2 = y + h;
  const n1 = notch;
  const n2 = notch * 0.6;
  const n3 = notch * 0.7;
  return `M${x} ${y}H${x2}L${x2 - n1} ${y + h * 0.3}L${x2} ${y + h * 0.55}L${x2 - n2} ${y + h * 0.8}L${x2} ${y2}H${x}L${x + n3} ${y + h * 0.7}L${x} ${y + h * 0.45}L${x + n1} ${y + h * 0.2}Z`;
}

function JrWeaponGlyph({ weapon, x, y, w, h }) {
  if (!weapon) return null;
  if (weapon === 'fist') {
    return (
      <g transform={`translate(${x + w - 58} ${y + 4}) scale(2)`} fill="#F5F2EC">
        <path d="M10.2 3.2c-1.2 0-2.1.8-2.3 1.9-.5-.2-1.1-.3-1.6-.1-1.1.3-1.8 1.3-1.8 2.4v2.3c-.9.3-1.5 1.1-1.5 2.1v2.8c0 1.3.6 2.5 1.6 3.3l2.6 2.1c.9.7 2 1.1 3.2 1.1h6.9c1.9 0 3.7-.9 4.8-2.4l2.2-3.1c.4-.6.7-1.4.7-2.2V8.6c0-1.5-1.2-2.7-2.7-2.7-.4 0-.8.1-1.1.2-.3-1.2-1.4-2.1-2.7-2.1-.6 0-1.2.2-1.6.5-.5-.9-1.4-1.5-2.5-1.5-.6 0-1.2.2-1.6.6-.5-.3-1.1-.4-1.6-.4Zm.2 2.4c.5 0 .9.4.9.9v2.8h-1.8V6.5c0-.5.4-.9.9-.9Zm4.1-.2c.5 0 .9.4.9.9v3h-1.8v-3c0-.5.4-.9.9-.9Zm4.1 1c.5 0 .9.4.9.9v2h-1.8v-2c0-.5.4-.9.9-.9Z" />
      </g>
    );
  }
  if (weapon === 'sniper') {
    return (
      <g transform={`translate(${x} ${y + 12}) scale(1.3)`} fill="#F5F2EC">
        <path d="M29 4.5c0-.6.4-1 1-1h20c.6 0 1 .4 1 1v.8l2.5-.5c.5-.1 1 .3 1 .8v2.2c0 .5-.5.9-1 .8L51 8.1v.4c0 .4-.3.8-.7.9H46v1.3h12.2l1.2-1h22l1.5 1.1H94v1.6H82.9l-1 .8H60.8l-1 .8H50v3.2c0 .6-.4 1-1 1h-6.8l-.8-3.2h-4.5l-.8 3.6c-.2.7-.8 1.2-1.5 1.2h-3.2c-.6 0-1.1-.6-.9-1.2l1.1-3.8c-1.8-.3-3.9-.3-5.8.2L15.4 18.8c-.7.2-1.4.3-2.1.3H4.6c-1.2 0-2-.9-1.9-2.1l.4-4.2c.1-1 .9-1.8 1.9-1.8h12.8c1.5 0 3-.5 4.2-1.3l1.6-1.1H29v-4.1Zm8.6 10.6h2.2l1.1 2.2h3.4v-2.2h-6.7Zm12.4-6.9h-1.8v2.5H50V8.2Z" />
      </g>
    );
  }
  return (
    <g transform={`translate(${x + 5} ${y + 11}) scale(1.45)`} fill="#F5F2EC">
      <path d="M3.2 8.2c-1 0-1.8.8-1.8 1.8v7.6c0 1 .9 1.7 1.9 1.5l14.2-3.2c.8-.2 1.6-.2 2.4-.1l2.8.5-1.3 4.8c-.2.7.3 1.4 1 1.4h3.5c.6 0 1.2-.4 1.3-1l1.4-4.6h6.8c.7 0 1.4.2 1.9.7l1.8 4.4c.2.5.8.8 1.3.7l3.1-.5c.7-.1 1.1-.8.9-1.4l-1.9-4.7c-.2-.6-.1-1.3.4-1.7h12.1c.6 0 1.2-.3 1.6-.8l1.2-1.4h12.2v1.2h4.2V8.8h-4.2V10H64.5l-1.3-2.9h-2.1v2.6h-5.2V8.1c0-.6-.5-1.1-1.1-1.1H25.2c-.5 0-1-.2-1.3-.6l-1-1h-2.2v1.8h-3.6L3.2 8.2Zm29.2 6.8h4.9v2.1h-4.9V15Z" />
    </g>
  );
}

function JollyRogerHealthCard({ squad, totalElims, logoFailed, onLogoError, isTopKillTeam = false }) {
  const tagText = squad.clanTag || 'TEAM';
  const tagSize = tagText.length > 6 ? 52 : tagText.length > 4 ? 66 : 82;
  const hasFlag = Array.isArray(squad.flagColors) && squad.flagColors.length >= 2;

  return (
    <div
      className="jr-hb-wrap relative w-[500px] h-[420px] select-none overflow-hidden bg-[#181412]"
      data-purpose="esports-squad-card"
      id="ffws-squad-overlay"
    >
      {/* Top-kill team header highlight (matches Frost 2.4s aura pulse + 2.2s sliding sweep; player rows untouched) */}
      <div
        className={`spectator-upper jr-hb-upper pointer-events-none ${isTopKillTeam ? 'is-top-kill-team' : ''}`}
        aria-hidden="true"
        style={{
          position: 'absolute',
          left: '2px',
          top: '2px',
          width: '496px',
          height: '115px',
          clipPath: 'polygon(0% 0%, 100% 0%, 98.99% 30%, 100% 55%, 99.4% 80%, 100% 100%, 0% 100%, 0.71% 70%, 0% 45%, 1.01% 20%)',
          overflow: 'hidden',
          zIndex: 5,
        }}
      >
        <div className="leader-slide-clip">
          <div className="leader-slide-tint" />
          <div className="leader-slide-beam" />
        </div>
        <div className="header-aura-border" />
      </div>
      <svg xmlns="http://www.w3.org/2000/svg" width="500" height="420" viewBox="0 0 1000 840" role="img" aria-label="Jolly Roger Squad Health HUD">
        <defs>
          <clipPath id="jr-hb-logo-clip">
            <circle cx="122" cy="120" r="94" />
          </clipPath>
          {squad.players.map((p, idx) => {
            const rowY = 248 + idx * 148;
            const hpPct = Math.max(0, Math.min(100, p.hp ?? 100));
            const barW = hpPct > 0 ? Math.max(18, Math.round(745 * (hpPct / 100))) : 0;
            return (
              <clipPath key={`clip-${p.seat}`} id={`jr-hb-bar-clip-${idx}`}>
                <rect x="110" y={rowY + 14} width={barW} height="110" />
              </clipPath>
            );
          })}
        </defs>

        {/* Solid dark background so zero in-game UI bleeds through row gaps */}
        <rect x="0" y="0" width="1000" height="840" fill="#181412" />

        {/* Header Banner (exact health_ui_pirate.svg geometry) */}
        <path d="M4 4H996L986 73.0L996 130.5L990.0 188.0L996 234H4L11.0 165.0L4 107.5L14 50.0Z" fill="#9E1B1B" stroke="#7C756D" strokeWidth="2" opacity="1" />
        <path d="M83.36 73.0h218.24" fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
        <path d="M549.6 160.4h218.24" fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
        <path d="M301.59999999999997 201.79999999999998h218.24" fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
        <circle cx="20" cy="15" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        <circle cx="980" cy="15" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        <circle cx="20" cy="223" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        <circle cx="980" cy="223" r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
        <path d="M400 60Q690.0 84 980 60" fill="none" stroke="#7C756D" strokeWidth="7" />
        <path d="M400 60Q690.0 84 980 60" fill="none" stroke="#181412" strokeWidth="7" strokeDasharray="3 9" />

        {/* Circular Team Crest */}
        <circle cx="122" cy="120" r="100" fill="#181412" stroke="#F5F2EC" strokeWidth="6" />
        {squad.logoUrl && !logoFailed ? (
          <image
            x="38"
            y="36"
            width="168"
            height="168"
            preserveAspectRatio="xMidYMid meet"
            href={squad.logoUrl}
            clipPath="url(#jr-hb-logo-clip)"
            onError={onLogoError}
          />
        ) : (
          <text x="122" y="138" fontFamily="Barlow Condensed" fontWeight="700" fontSize="62" fill="#F5F2EC" textAnchor="middle">
            {tagText.slice(0, 4)}
          </text>
        )}

        {/* Optional Country Flag (rendered when team provides flagColors) */}
        {hasFlag && (
          <g>
            <path d="M250 22h140v26H250Z" fill={squad.flagColors[0]} />
            <path d="M250 48h140v26H250Z" fill="#fff" />
            <path d="M250 74h140v26H250Z" fill={squad.flagColors[1]} />
            {squad.chakra && (
              <circle cx="320" cy="61" r="10" fill="none" stroke="#000080" strokeWidth="3" />
            )}
          </g>
        )}

        <text x="250" y="194" fontFamily="Barlow Condensed" fontWeight="700" fontSize={tagSize} fill="#F5F2EC" textAnchor="start">
          {tagText}
        </text>
        <text x="760" y="198" fontFamily="Cinzel" fontWeight="900" fontSize="38" fill="#181412" textAnchor="start">
          Elim
        </text>
        <text x="965" y="202" fontFamily="Barlow Condensed" fontWeight="700" fontSize="108" fill="#F5F2EC" textAnchor="end">
          {totalElims}
        </text>

        {/* 4 Live Player Rows */}
        {squad.players.map((player, idx) => {
          const rowY = 248 + idx * 148;
          const isDead = player.hpState === 'DEAD' || player.hp <= 0;
          const isKnocked = !isDead && player.hpState === 'KNOCKED';
          const hpPct = isDead ? 0 : Math.max(0, Math.min(100, player.hp ?? 100));
          const barW = hpPct > 0 ? Math.max(18, Math.round(745 * (hpPct / 100))) : 0;
          const barY = rowY + 14;
          const barH = 110;
          const notch = Math.min(10, Math.max(3, barW * 0.14));
          const barFill = isKnocked ? '#F5F2EC' : '#9E1B1B';
          const rawName = String(player.name || `Player_${player.seat}`).toUpperCase();
          const nameSize = rawName.length > 13 ? 34 : rawName.length > 10 ? 40 : 46;

          return (
            <g key={player.seat} opacity={isDead ? 0.45 : 1}>
              <path d={jrTornPath(4, rowY, 992, 138, 10)} fill="#181412" stroke="#9E1B1B" strokeWidth="4" />
              <path d={`M83.36 ${rowY + 41.4}h218.24`} fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
              <path d={`M549.6 ${rowY + 93.84}h218.24`} fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
              <path d={`M301.6 ${rowY + 118.68}h218.24`} fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
              <circle cx="20" cy={rowY + 11} r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
              <circle cx="980" cy={rowY + 11} r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
              <circle cx="20" cy={rowY + 127} r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
              <circle cx="980" cy={rowY + 127} r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />

              {/* Dynamic Torn-Edge Live HP Bar */}
              {!isDead && barW > 0 && (
                <g>
                  <path d={jrTornPath(110, barY, barW, barH, notch)} fill={barFill} stroke="#7C756D" strokeWidth="2" />
                  {barW > 90 && (
                    <>
                      <path d={`M${(110 + barW * 0.08).toFixed(1)} ${barY + 33}h${(barW * 0.22).toFixed(1)}`} fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
                      <path d={`M${(110 + barW * 0.55).toFixed(1)} ${barY + 74.8}h${(barW * 0.22).toFixed(1)}`} fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
                      <path d={`M${(110 + barW * 0.30).toFixed(1)} ${barY + 94.6}h${(barW * 0.22).toFixed(1)}`} fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
                    </>
                  )}
                  {barW > 46 && (
                    <>
                      <circle cx="126" cy={barY + 11} r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
                      <circle cx={110 + barW - 16} cy={barY + 11} r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
                      <circle cx="126" cy={barY + 99} r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
                      <circle cx={110 + barW - 16} cy={barY + 99} r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
                    </>
                  )}
                  {barW > 60 && (
                    <>
                      <path d={`M125 ${barY + 90}Q${110 + barW * 0.49} ${barY + 98} ${110 + barW - 30} ${barY + 90}`} fill="none" stroke="#7C756D" strokeWidth="7" />
                      <path d={`M125 ${barY + 90}Q${110 + barW * 0.49} ${barY + 98} ${110 + barW - 30} ${barY + 90}`} fill="none" stroke="#181412" strokeWidth="7" strokeDasharray="3 9" />
                    </>
                  )}
                </g>
              )}

              {/* Seat Number */}
              <text x="58" y={rowY + 96} fontFamily="Barlow Condensed" fontWeight="700" fontSize="80" fill="#7C756D" textAnchor="middle">
                {player.seat}
              </text>

              {/* Player Name (on knocked cream bar, stays readable even as HP bleeds below the text!) */}
              {isKnocked ? (
                <>
                  <text x="145" y={rowY + 88} fontFamily="Cinzel" fontWeight="900" fontSize={nameSize} fill="#F5F2EC" textAnchor="start">
                    {rawName}
                  </text>
                  <text
                    x="145"
                    y={rowY + 88}
                    fontFamily="Cinzel"
                    fontWeight="900"
                    fontSize={nameSize}
                    fill="#181412"
                    textAnchor="start"
                    clipPath={`url(#jr-hb-bar-clip-${idx})`}
                  >
                    {rawName}
                  </text>
                </>
              ) : (
                <text x="145" y={rowY + 88} fontFamily="Cinzel" fontWeight="900" fontSize={nameSize} fill="#F5F2EC" textAnchor="start">
                  {rawName}
                </text>
              )}

              {/* Knocked Status Badge */}
              {isKnocked && (
                <g>
                  <path d={jrTornPath(480, rowY + 46, 180, 46, 5.52)} fill="#9E1B1B" stroke="#7C756D" strokeWidth="2" />
                  <path d={`M494.4 ${rowY + 59.8}h39.6`} fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
                  <path d={`M579.0 ${rowY + 77.28}h39.6`} fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
                  <path d={`M534.0 ${rowY + 85.56}h39.6`} fill="none" stroke="#7C756D" strokeWidth="1.5" opacity="0.28" />
                  <circle cx="496" cy={rowY + 57} r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
                  <circle cx="644" cy={rowY + 57} r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
                  <circle cx="496" cy={rowY + 81} r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
                  <circle cx="644" cy={rowY + 81} r="4" fill="#7C756D" stroke="#181412" strokeWidth="1.5" />
                  <text x="570" y={rowY + 81} fontFamily="Barlow Condensed" fontWeight="700" fontSize="32" fill="#F5F2EC" textAnchor="middle">
                    KNOCKED
                  </text>
                </g>
              )}

              {/* Dead Status Badge */}
              {isDead && (
                <g>
                  <path d={jrTornPath(440, rowY + 46, 100, 46, 5.52)} fill="#9E1B1B" stroke="#7C756D" strokeWidth="2" />
                  <text x="490" y={rowY + 81} fontFamily="Barlow Condensed" fontWeight="700" fontSize="32" fill="#F5F2EC" textAnchor="middle">
                    DEAD
                  </text>
                </g>
              )}

              {/* Weapon Vector Slot (zero broken asset links) */}
              <JrWeaponGlyph weapon={player.weapon} x={735} y={rowY + 42} w={125} h={56} />

              {/* Kill Count */}
              <text x="940" y={rowY + 98} fontFamily="Barlow Condensed" fontWeight="700" fontSize="80" fill="#F5F2EC" textAnchor="middle">
                {player.kills}
              </text>
            </g>
          );
        })}

        {/* Exact Jolly Roger Skull & Crossed Cutlasses Emblem */}
        <g transform="translate(590 110) scale(0.9)">
          <g transform="scale(1 1)">
            <path d="M-52 40Q0 -4 46 -52L58 -56L54 -42Q14 6 -44 48Z" fill="#7C756D" stroke="#181412" strokeWidth="2" />
            <path d="M-62 30L-34 58" fill="none" stroke="#F5F2EC" strokeWidth="6" />
            <path d="M-48 44L-62 58" fill="none" stroke="#9E1B1B" strokeWidth="9" />
          </g>
          <g transform="scale(-1 1)">
            <path d="M-52 40Q0 -4 46 -52L58 -56L54 -42Q14 6 -44 48Z" fill="#7C756D" stroke="#181412" strokeWidth="2" />
            <path d="M-62 30L-34 58" fill="none" stroke="#F5F2EC" strokeWidth="6" />
            <path d="M-48 44L-62 58" fill="none" stroke="#9E1B1B" strokeWidth="9" />
          </g>
          <path d="M0 -30C-24 -30 -34 -14 -32 4Q-31 16 -20 20L-17 38H17L20 20Q31 16 32 4C34 -14 24 -30 0 -30Z" fill="#F5F2EC" stroke="#181412" strokeWidth="3" />
          <circle cx="-13" cy="3" r="9" fill="#181412" />
          <circle cx="13" cy="3" r="9" fill="#181412" />
          <path d="M0 12L-5 22H5Z" fill="#181412" />
          <path d="M-9 28V38M0 28V38M9 28V38" fill="none" stroke="#181412" strokeWidth="3" />
          <path d="M-56 -18Q-30 -24 -24 -44Q0 -62 24 -44Q30 -24 56 -18Q28 -30 0 -24Q-28 -30 -56 -18Z" fill="#181412" stroke="#7C756D" strokeWidth="3" />
          <path d="M-30 -27Q0 -38 30 -27" fill="none" stroke="#9E1B1B" strokeWidth="7" />
          <circle cx="0" cy="-44" r="6" fill="#F5F2EC" />
        </g>
      </svg>
    </div>
  );
}

export default function App() {
  const [liveData, setLiveData] = useState(null);
  const [hpLive, setHpLive] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const [spectatedTeamId, setSpectatedTeamId] = useState(null);
  const [overrideTeam, setOverrideTeam] = useState(null);
  const [designId, setDesignId] = useState(() => (
    typeof document !== 'undefined' ? (document.documentElement.getAttribute('data-design') || '') : ''
  ));
  const isFrostHeader = designId === 'theme-4-frost';
  const upperRef = useRef(null);
  const logoBoxRef = useRef(null);
  const nameBarRef = useRef(null);
  const slideClipRef = useRef(null);
  const outlineSvgRef = useRef(null);
  const haloPathRef = useRef(null);
  const outlinePathRef = useRef(null);
  const spectatedTeamIdRef = useRef(null);
  const latestTeamsRef = useRef([]);
  const prevElimsRef = useRef({});
  const killSeqRef = useRef(0);
  const killSeqByTeamRef = useRef({});
  const lastEpochRef = useRef(null);
  const hasSeededElimsRef = useRef(false);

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
      const epoch = data.match?.resetEpoch ?? data.resetEpoch;
      if (typeof epoch === 'number') {
        if (lastEpochRef.current !== null && epoch !== lastEpochRef.current) {
          prevElimsRef.current = {};
          killSeqRef.current = 0;
          killSeqByTeamRef.current = {};
          hasSeededElimsRef.current = false;
        }
        lastEpochRef.current = epoch;
      }
      if (Array.isArray(data.leaderboard)) {
        if (data.leaderboard.length === 0) {
          prevElimsRef.current = {};
          killSeqRef.current = 0;
          killSeqByTeamRef.current = {};
          hasSeededElimsRef.current = false;
          latestTeamsRef.current = [];
        } else {
          const nextElims = {};
          data.leaderboard.forEach((team, idx) => {
            const key = teamMatchKey(team) || `idx:${idx}`;
            const elims = getTeamElims(team);
            nextElims[key] = elims;
            if (typeof team?.killSeq === 'number' && team.killSeq > 0) {
              killSeqByTeamRef.current[key] = team.killSeq;
              if (team.killSeq > killSeqRef.current) killSeqRef.current = team.killSeq;
            } else if (hasSeededElimsRef.current && elims > (prevElimsRef.current[key] ?? 0)) {
              killSeqRef.current += 1;
              killSeqByTeamRef.current[key] = killSeqRef.current;
            }
          });
          prevElimsRef.current = nextElims;
          hasSeededElimsRef.current = true;
          latestTeamsRef.current = data.leaderboard;
        }
      }
      const specHp = data.spectatorHp || data.match?.spectatorHp || null;
      const specTeam = data.spectatorTeam || data.match?.spectatorTeam || null;
      const explicitFlagged = Array.isArray(data.leaderboard)
        ? data.leaderboard.find((t) => Boolean(t?.isSpectated)) || null
        : null;
      // Update spectatedTeamId ONLY from a real spectator/POV switch — never from leader/leaderboard[0]
      const realSpecTeam = specTeam || explicitFlagged;
      if (realSpecTeam && realSpecTeam.id !== null && realSpecTeam.id !== undefined) {
        const nextSpecId = String(realSpecTeam.id).trim();
        if (nextSpecId && nextSpecId !== spectatedTeamIdRef.current) {
          spectatedTeamIdRef.current = nextSpecId;
          setSpectatedTeamId(nextSpecId);
          setOverrideTeam(null);
        }
      } else if (
        spectatedTeamIdRef.current === null
        && Array.isArray(data.leaderboard)
        && data.leaderboard.length > 0
      ) {
        // Seed initial display ONCE by slot order (not kills) so real logo/name show without auto-switching on later updates
        const seedTeam = data.leaderboard
          .slice()
          .sort((a, b) => (a?.default_rank ?? a?.defaultRank ?? 99) - (b?.default_rank ?? b?.defaultRank ?? 99))[0];
        if (seedTeam && seedTeam.id !== null && seedTeam.id !== undefined) {
          const seedId = String(seedTeam.id).trim();
          if (seedId) {
            spectatedTeamIdRef.current = seedId;
            setSpectatedTeamId(seedId);
          }
        }
      }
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

  const lobbyTeams = Array.isArray(liveData?.leaderboard) ? liveData.leaderboard : [];
  const spectatorHp = liveData?.spectatorHp || liveData?.match?.spectatorHp || null;
  const spectatorTeam = liveData?.spectatorTeam || liveData?.match?.spectatorTeam || null;
  const matchedLobbyTeam = getTeamById(lobbyTeams, spectatedTeamId);
  const spectatorMatchesId = Boolean(
    spectatorTeam && spectatedTeamId && String(spectatorTeam.id ?? '').trim() === String(spectatedTeamId).trim()
  );
  const activeTeam = overrideTeam
    ? (matchedLobbyTeam ? { ...overrideTeam, ...matchedLobbyTeam } : overrideTeam)
    : (spectatorMatchesId
      ? (matchedLobbyTeam ? { ...spectatorTeam, ...matchedLobbyTeam } : spectatorTeam)
      : matchedLobbyTeam);
  const squad = buildSquadState(activeTeam, spectatorHp);
  const playerKillsSum = squad.players.reduce((sum, p) => sum + (Number(p.kills) || 0), 0);
  const totalElims = Math.max(playerKillsSum, getTeamElims(activeTeam));

  useEffect(() => {
    setLogoFailed(false);
  }, [squad.logoUrl]);

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const syncDesign = () => setDesignId(document.documentElement.getAttribute('data-design') || '');
    syncDesign();
    const mo = new MutationObserver(syncDesign);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-design'] });
    return () => mo.disconnect();
  }, []);

  // Top-kill header highlight controller (Frost uses pure CSS border-radius: inherit box; player rows untouched)
  useEffect(() => {
    const upper = upperRef.current;
    const logoBox = logoBoxRef.current;
    const nameBar = nameBarRef.current;
    const slideClip = slideClipRef.current;
    const svg = outlineSvgRef.current;
    const haloPath = haloPathRef.current;
    const basePath = outlinePathRef.current;
    if (!upper || !logoBox || !nameBar || !slideClip) return undefined;

    function syncLeaderLOutline() {
      const design = document.documentElement.getAttribute('data-design') || '';
      if (design === 'theme-4-frost') {
        slideClip.style.clipPath = '';
        return;
      }

      if (!svg || !haloPath || !basePath) return;
      const u = upper.getBoundingClientRect();
      const l = logoBox.getBoundingClientRect();
      const b = nameBar.getBoundingClientRect();
      if (!u.width || !l.width || !b.width) return;

      if (design === 'valkyrie-aero') {
        const sX = u.width / 1000;
        const sY = u.height / 240;
        const half = 1.5;
        const d = `M ${half} ${half} H ${+(u.width - half).toFixed(1)} V ${+(210 * sY - half).toFixed(1)} L ${+(970 * sX - 0.5).toFixed(1)} ${+(u.height - half).toFixed(1)} H ${+(600 * sX + 0.5).toFixed(1)} L ${+(570 * sX).toFixed(1)} ${+(215 * sY - half).toFixed(1)} H ${+(30 * sX + 0.5).toFixed(1)} L ${half} ${+(185 * sY - 0.5).toFixed(1)} Z`;
        haloPath.setAttribute('d', d);
        basePath.setAttribute('d', d);
        slideClip.style.clipPath = 'polygon(0% 0%, 100% 0%, 100% 87.5%, 97% 100%, 60% 100%, 57% 89.58%, 3% 89.58%, 0% 77.08%)';
        return;
      }

      const lx0 = +(l.left - u.left).toFixed(1);
      const ly0 = +(l.top - u.top).toFixed(1);
      const lr0 = +(lx0 + l.width).toFixed(1);
      const ty0 = +(b.top - u.top).toFixed(1);
      const tr0 = +(b.left - u.left + b.width).toFixed(1);
      const tb0 = +Math.max(ly0 + l.height, ty0 + b.height).toFixed(1);

      // Inset 3px stroke centerline by 1.5px so the outline fits cleanly inside 500x420 with zero clipping/scrollbars
      const half = 1.5;
      const d = `M ${+(lx0 + half).toFixed(1)} ${+(ly0 + half).toFixed(1)} H ${+(lr0 - half).toFixed(1)} V ${+(ty0 + half).toFixed(1)} H ${+(tr0 - half).toFixed(1)} V ${+(tb0 - half).toFixed(1)} H ${+(lx0 + half).toFixed(1)} Z`;
      haloPath.setAttribute('d', d);
      basePath.setAttribute('d', d);
      slideClip.style.clipPath = `polygon(${lx0}px ${ly0}px, ${lr0}px ${ly0}px, ${lr0}px ${ty0}px, ${tr0}px ${ty0}px, ${tr0}px ${tb0}px, ${lx0}px ${tb0}px)`;
    }

    function syncSpectatorHighlightOnly(teams) {
      syncLeaderLOutline();
      const specId = spectatedTeamIdRef.current;
      if (specId === null || specId === undefined || String(specId).trim() === '') {
        upper.classList.remove('is-top-kill-team');
        return;
      }
      const leader = getCurrentKillLeader(teams, killSeqByTeamRef.current);
      const isTopKillTeam = Boolean(leader && String(leader.id).trim() === String(specId).trim());
      upper.classList.toggle('is-top-kill-team', isTopKillTeam);
    }

    window.recordTeamKill = function recordTeamKill(teamObj, delta = 1) {
      if (!teamObj) return;
      const step = typeof delta === 'number' ? delta : 1;
      const key = teamMatchKey(teamObj);
      if (typeof teamObj.elims === 'number') teamObj.elims += step;
      if (typeof teamObj.kills === 'number') teamObj.kills += step;
      if (step > 0) {
        killSeqRef.current += 1;
        teamObj.killSeq = killSeqRef.current;
        if (key) killSeqByTeamRef.current[key] = killSeqRef.current;
      }
    };

    window.setSpectatorLeaderState = function setSpectatorLeaderState(isTopKillTeam) {
      syncLeaderLOutline();
      upper.classList.toggle('is-top-kill-team', Boolean(isTopKillTeam));
    };

    window.updateSpectatorTopKillHighlight = function updateSpectatorTopKillHighlight(nextSpecId, teams) {
      syncLeaderLOutline();
      const effectiveId = nextSpecId !== null && nextSpecId !== undefined ? nextSpecId : spectatedTeamIdRef.current;
      if (!Array.isArray(teams) || !teams.length || effectiveId === null || effectiveId === undefined) {
        upper.classList.remove('is-top-kill-team');
        return;
      }
      const leader = getCurrentKillLeader(teams, killSeqByTeamRef.current);
      const isLeader = Boolean(leader && String(leader.id).trim() === String(effectiveId).trim());
      upper.classList.toggle('is-top-kill-team', isLeader);
    };

    // Called ONLY when real spectator/observer POV switches teams
    window.onSpectatorTeamSwitch = function onSpectatorTeamSwitch(newTeamId, teams) {
      const list = Array.isArray(teams) ? teams : latestTeamsRef.current;
      const nextId = newTeamId !== null && newTeamId !== undefined ? String(newTeamId).trim() : null;
      const targetTeam = getTeamById(list, nextId);
      if (!targetTeam) return;
      spectatedTeamIdRef.current = nextId;
      setSpectatedTeamId(nextId);
      setOverrideTeam(targetTeam);
      if (Array.isArray(teams)) latestTeamsRef.current = teams;
      syncSpectatorHighlightOnly(list);
    };

    // Called on ANY kill/lobby update — NEVER changes spectatedTeamId or displayed team
    window.onLobbyKillUpdate = function onLobbyKillUpdate(teams, scoringTeamId, delta = 1) {
      const list = Array.isArray(teams) ? teams : latestTeamsRef.current;
      const scoringTeam = getTeamById(list, scoringTeamId);
      if (scoringTeam && delta > 0) {
        killSeqRef.current += 1;
        if (typeof scoringTeam.elims === 'number') scoringTeam.elims += delta;
        if (typeof scoringTeam.kills === 'number') scoringTeam.kills += delta;
        scoringTeam.killSeq = killSeqRef.current;
        const key = teamMatchKey(scoringTeam);
        if (key) killSeqByTeamRef.current[key] = killSeqRef.current;
      }
      if (Array.isArray(teams)) latestTeamsRef.current = teams;
      const currentTeam = getTeamById(list, spectatedTeamIdRef.current);
      if (currentTeam && scoringTeam && String(currentTeam.id).trim() === String(scoringTeam.id).trim()) {
        setOverrideTeam({ ...currentTeam });
      }
      syncSpectatorHighlightOnly(list);
    };

    window.syncLeaderLOutline = syncLeaderLOutline;

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncLeaderLOutline) : null;
    if (ro) {
      ro.observe(upper);
      ro.observe(logoBox);
      ro.observe(nameBar);
    }
    window.addEventListener('resize', syncLeaderLOutline);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(syncLeaderLOutline);
    }
    const raf = requestAnimationFrame(syncLeaderLOutline);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', syncLeaderLOutline);
      if (ro) ro.disconnect();
      try {
        delete window.recordTeamKill;
        delete window.setSpectatorLeaderState;
        delete window.updateSpectatorTopKillHighlight;
        delete window.onSpectatorTeamSwitch;
        delete window.onLobbyKillUpdate;
        delete window.syncLeaderLOutline;
      } catch { }
    };
  }, [isFrostHeader, designId]);

  // Re-evaluate #01 highest-kill leader highlight ONLY (never switches displayed team)
  const [isTopKillTeam, setIsTopKillTeam] = useState(false);
  useEffect(() => {
    const hasSpec = Boolean(lobbyTeams.length && spectatedTeamId !== null && spectatedTeamId !== undefined);
    const leader = hasSpec ? getCurrentKillLeader(lobbyTeams, killSeqByTeamRef.current) : null;
    const nextIsTop = Boolean(leader && String(leader.id).trim() === String(spectatedTeamId).trim());
    setIsTopKillTeam(nextIsTop);

    const upper = upperRef.current;
    if (!upper) return;
    if (typeof window.syncLeaderLOutline === 'function') window.syncLeaderLOutline();
    upper.classList.toggle('is-top-kill-team', nextIsTop);
  }, [liveData, lobbyTeams, spectatedTeamId]);

  if (designId === 'jolly-roger') {
    return (
      <JollyRogerHealthCard
        squad={squad}
        totalElims={totalElims}
        logoFailed={logoFailed}
        onLogoError={() => setLogoFailed(true)}
        isTopKillTeam={isTopKillTeam}
      />
    );
  }

  const hasHeaderFlag = designId !== 'theme-4-frost'
    && designId !== 'valkyrie-aero'
    && Array.isArray(squad.flagColors)
    && squad.flagColors.length >= 2;

  return (
    <div
      className="spectator-card-wrap hb-card w-[500px] h-[420px] box-border flex flex-col bg-transparent transition-all duration-300 select-none overflow-visible"
      data-purpose="esports-squad-card"
      id="ffws-squad-overlay"
    >
      {/* Squad Header matching reference broadcast overlay */}
      <div ref={upperRef} className="spectator-upper relative h-[116px] w-full flex-shrink-0 z-[2] overflow-visible">
        {/* Bottom Header Banner (full logo height so no empty notch remains above team name) */}
        <div
          ref={nameBarRef}
          className={`team-name-bar hb-header-bar absolute left-0 right-0 bottom-0 h-[116px] ffws-header-bg overflow-hidden flex ${hasHeaderFlag ? 'items-end pb-[12px]' : 'items-center'} justify-between pl-[142px] pr-[28px] z-[1]`}
        >
          <div className="absolute inset-0 ffws-header-flare pointer-events-none" />
          <div className="hb-header-sheen absolute top-0 left-[222px] right-0 h-[1.5px] bg-gradient-to-r from-white/75 via-purple-300/50 to-transparent pointer-events-none" />

          <h2 className="hb-team-title relative z-10 font-hud font-bold text-[34px] tracking-[0.02em] text-white uppercase leading-none truncate min-w-0 max-w-full pr-2">
            {squad.clanTag}
          </h2>

          <div className="hb-header-elim relative z-10 flex items-baseline gap-3 flex-shrink-0">
            <span className="hb-elim-label font-hud font-semibold text-[28px] text-white/85 tracking-[0.02em] leading-none">
              Elim
            </span>
            <span className="hb-elim-value font-tall-num text-[38px] font-bold text-white tracking-normal tabular-nums min-w-[22px] text-right leading-none">
              {totalElims}
            </span>
          </div>
        </div>

        {/* Left Team Logo Block (flush against flag & header bar) */}
        <div ref={logoBoxRef} className="team-logo-box absolute top-0 left-0 w-[126px] h-[116px] ffws-logo-block flex items-center justify-center z-[2]">
          <div
            className="hb-logo-ring w-[106px] h-[106px] rounded-full bg-[#1f2f73] border-[1.5px] border-white/85 flex items-center justify-center overflow-hidden shadow-[0_2px_12px_rgba(0,0,0,0.55)]"
            id="teamLogoHolder"
          >
            {squad.logoUrl && !logoFailed ? (
              <img
                key={squad.logoUrl}
                src={squad.logoUrl}
                alt={squad.clanTag}
                className="hb-logo-img w-[82%] h-[82%] object-contain bg-transparent"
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

        {/* Top-kill header highlight: Frost uses pure CSS border-radius: inherit border + sweep; other themes keep SVG outline */}
        <div ref={slideClipRef} className="leader-slide-clip" aria-hidden="true">
          <div className="leader-slide-tint" />
          <div className="leader-slide-beam" />
        </div>
        {isFrostHeader ? (
          <div className="header-aura-border" aria-hidden="true" />
        ) : (
          <svg ref={outlineSvgRef} className="leader-l-outline" aria-hidden="true">
            <path ref={haloPathRef} className="outline-glow-halo" d="" />
            <path ref={outlinePathRef} className="outline-base" d="" />
          </svg>
        )}
      </div>

      {/* Squad Roster Rows (3-column grid: 46px slot | 1fr HP track | 56px solid kill col) */}
      <div className="spectator-players hb-rows-wrap flex-1 flex flex-col font-hud min-h-0">
        {squad.players.map((player) => {
          const isDead = player.hpState === 'DEAD' || player.hp <= 0;
          const isKnocked = player.hpState === 'KNOCKED';
          const hpPct = Math.max(0, Math.min(100, player.hp ?? 100));

          const rowStateCls = isDead ? 'hb-row-dead' : isKnocked ? 'hb-row-knocked' : 'hb-row-alive';

          return (
            <div
              key={player.seat}
              className={`player-row hb-row ${rowStateCls} ${isKnocked ? 'knocked-active' : ''} flex-1 grid relative overflow-hidden`}
            >
              {/* Left Column (46px): Slot Number */}
              <div
                className={`hb-seat-box flex items-center justify-center ${
                  isDead
                    ? 'bg-[#121216] text-[#52525B]'
                    : isKnocked
                      ? 'bg-[#5C0A0C] text-white'
                      : 'bg-[#141418] text-white'
                }`}
              >
                <span className="hb-seat-num font-tall-num text-[34px] font-bold leading-none tabular-nums">
                  {player.seat}
                </span>
              </div>

              {/* Middle Column (1fr): HP Bar Track, Player Name, Status Badge & Weapon Icon */}
              <div
                className={`hb-hp-track relative flex items-center justify-between pl-3.5 pr-3 overflow-hidden min-w-0 ${
                  isDead
                    ? 'bg-[#121216]'
                    : 'ffws-player-track'
                }`}
              >
                {!isDead && (
                  <>
                    <div
                      className={`hb-hp-ghost absolute inset-y-0 left-0 ${isKnocked ? 'bg-red-500/35' : 'bg-white/15'} transition-[width] duration-500 ease-out pointer-events-none z-0`}
                      style={{ width: `${hpPct}%` }}
                    />
                    <div
                      className={`hb-hp-fill absolute inset-y-0 left-0 ${getHpBarClass(hpPct, player.hpState)} transition-[width] duration-75 ease-linear pointer-events-none z-0`}
                      style={{ width: `${hpPct}%` }}
                    />
                  </>
                )}

                <div className="relative z-10 flex items-center gap-2 min-w-0">
                  <span
                    className={`hb-player-name font-hud font-bold text-[28px] tracking-[0.02em] uppercase truncate leading-none ${
                      isDead
                        ? 'text-[#52525B]'
                        : 'text-white'
                    }`}
                  >
                    {player.name}
                  </span>
                  {isKnocked && (
                    <span className="hb-status-badge hb-badge-knocked px-1.5 py-0.5 rounded-[2px] text-[10px] font-chakra font-bold tracking-wider uppercase leading-none">
                      KNOCKED
                    </span>
                  )}
                  {isDead && (
                    <span className="hb-status-badge hb-badge-dead px-1.5 py-0.5 rounded-[2px] text-[10px] font-chakra font-bold tracking-wider uppercase leading-none">
                      DEAD
                    </span>
                  )}
                </div>

                <div className="hb-weapon-wrap relative z-10 flex items-center justify-end flex-shrink-0 pl-2">
                  <WeaponIcon weapon={player.weapon} />
                </div>
              </div>

              {/* Right Column (56px): ALWAYS Solid Dark Kill Count Column */}
              <div className="hb-kill-col flex items-center justify-center gap-1 flex-shrink-0">
                <span className="hb-player-kills font-tall-num text-[34px] font-bold tracking-normal text-center leading-none tabular-nums">
                  {player.kills}
                </span>
                <StatusBadge status={player.status} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
