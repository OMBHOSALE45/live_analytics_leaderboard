/* =========================================================
   SWAP DATA HERE — Live Scoreboard HUD Configuration
   ========================================================= */
const CONFIG = {
  tournament: "FREE FIRE WORLD SERIES • FFWS 2025 GRAND FINALS",
  timerSeconds: 425,
  zoneCurrent: 2,
  zoneTotal: 7,
  zoneState: "Shrinking",
  activeSquad: {
    tag: "TAG",
    region: "IN",
    logo: "assets/tag.svg",
    players: [
      { slot: 1, name: "MH OM",     weapon: "assets/weapon-smg.svg",    elims: 2 },
      { slot: 2, name: "MH SOHAM",  weapon: "assets/weapon-sniper.svg", elims: 4 },
      { slot: 3, name: "MH RITESH", weapon: "assets/weapon-ar.svg",     elims: 1 },
      { slot: 4, name: "MH KSB",    weapon: "assets/weapon-ar.svg",     elims: 1 }
    ]
  },
  teams: [
    { tag: "TAG",     color: "#B4A7D6", logo: "assets/tag.svg",  elims: 8, alive: 4 },
    { tag: "RES",     color: "#38BDF8", logo: "assets/res.svg",  elims: 6, alive: 4 },
    { tag: "TSG",     color: "#FB7185", logo: "assets/tsg.svg",  elims: 5, alive: 4 },
    { tag: "TG",      color: "#F472B6", logo: "assets/tg.svg",   elims: 4, alive: 3 },
    { tag: "RNTX",    color: "#C084FC", logo: "assets/rntx.svg", elims: 4, alive: 4 },
    { tag: "NG PROS", color: "#60A5FA", logo: "assets/ngp.svg",  elims: 3, alive: 3 },
    { tag: "NEB",     color: "#22D3EE", logo: "assets/neb.svg",  elims: 3, alive: 4 },
    { tag: "NS",      color: "#34D399", logo: "assets/ns.svg",   elims: 2, alive: 2 },
    { tag: "RRQ",     color: "#4ADE80", logo: "assets/rrq.svg",  elims: 2, alive: 3 },
    { tag: "FX",      color: "#FACC15", logo: "assets/fx.svg",   elims: 1, alive: 2 },
    { tag: "FL",      color: "#FB923C", logo: "assets/fl.svg",   elims: 1, alive: 1 },
    { tag: "BRU",     color: "#F59E0B", logo: "assets/bru.svg",  elims: 0, alive: 0 }
  ]
};

function fitStage() {
  const stage = document.getElementById('stage');
  if (!stage) return;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (vw === 1920 && vh === 1080) {
    stage.style.transform = 'none';
    return;
  }
  const scale = Math.min(vw / 1920, vh / 1080);
  stage.style.transform = `scale(${scale})`;
}
window.addEventListener('resize', fitStage);
fitStage();

const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE_IN = 'cubic-bezier(0.22, 1, 0.36, 1)';
const EASE_OUT = 'cubic-bezier(0.64, 0, 0.78, 0)';
const SIGNATURE_IN = [
    { opacity: 0, transform: 'perspective(1200px) rotateX(22deg) translateY(38px) translateZ(-70px) scale(0.94)' },
    { opacity: 1, transform: 'perspective(1200px) rotateX(0deg) translateY(0) translateZ(0) scale(1)' }
  ];
const SIGNATURE_OUT = [
    { opacity: 1, transform: 'perspective(1200px) rotateX(0deg) translateY(0)' },
    { opacity: 0, transform: 'perspective(1200px) rotateX(-18deg) translateY(-28px) translateZ(-60px) scale(0.95)' }
  ];

function animateElementsIn(selector, stagger = 65, duration = 860) {
  const els = document.querySelectorAll(selector);
  els.forEach((el, idx) => {
    if (REDUCED_MOTION) {
      el.style.opacity = '1';
      el.style.transform = 'none';
      return;
    }
    el.animate(SIGNATURE_IN, {
      duration,
      delay: idx * stagger,
      easing: EASE_IN,
      fill: 'both'
    });
  });
}

function animateElementsOut(selector, stagger = 35, duration = 460) {
  const els = Array.from(document.querySelectorAll(selector)).reverse();
  els.forEach((el, idx) => {
    if (REDUCED_MOTION) {
      el.style.opacity = '0';
      return;
    }
    el.animate(SIGNATURE_OUT, {
      duration,
      delay: idx * stagger,
      easing: EASE_OUT,
      fill: 'both'
    });
  });
}

// === 3D Depth Particle Engine (transform & opacity ONLY) ===
function spawnParticles(count = 20, burst = false) {
  if (REDUCED_MOTION) return;
  const layer = document.getElementById('fx-layer');
  if (!layer) return;
  const mode = 'astral';
  for (let i = 0; i < count; i++) {
    const p = document.createElement('div');
    p.className = 'fx-particle';
    const size = burst ? (5 + Math.random() * 7) : (3 + Math.random() * 5);
    p.style.width = (mode === 'telemetry' ? size * 3.5 : size) + 'px';
    p.style.height = (mode === 'telemetry' ? 2 : size) + 'px';
    p.style.left = (burst ? (32 + Math.random() * 36) : (Math.random() * 100)) + '%';
    p.style.top = (burst ? (36 + Math.random() * 28) : (Math.random() * 100)) + '%';

    if (mode === 'telemetry') {
      p.style.background = Math.random() > 0.35 ? '#FF1E42' : '#FFFFFF';
      p.style.boxShadow = '0 0 10px #FF1E42';
    } else if (mode === 'quantum') {
      p.style.borderRadius = '50%';
      p.style.background = Math.random() > 0.45 ? '#00F5A0' : '#00D9F5';
      p.style.boxShadow = '0 0 12px #00F5A0';
    } else if (mode === 'astral') {
      p.style.borderRadius = '50%';
      p.style.background = Math.random() > 0.45 ? '#F7B267' : '#C084FC';
      p.style.boxShadow = '0 0 12px #B366FF';
    } else if (mode === 'mecha') {
      p.style.background = Math.random() > 0.35 ? '#FF5E00' : '#0066FF';
      p.style.boxShadow = '0 0 10px #FF5E00';
    } else {
      p.style.borderRadius = '2px';
      p.style.background = Math.random() > 0.5 ? '#FF2A85' : '#00F5FF';
      p.style.boxShadow = '0 0 12px #FF2A85';
    }

    layer.appendChild(p);
    const dx = mode === 'telemetry' ? (240 + Math.random() * 340) : (Math.random() - 0.5) * (burst ? 440 : 160);
    const dy = mode === 'telemetry' ? (Math.random() - 0.5) * 40 : -(120 + Math.random() * 280);
    const rot = (Math.random() - 0.5) * 320;
    const dur = burst ? (550 + Math.random() * 550) : (3200 + Math.random() * 2600);

    const anim = p.animate([
      { opacity: 0, transform: 'translate3d(0px, 0px, 0px) rotate(0deg) scale(0.4)' },
      { opacity: 0.92, transform: `translate3d(${dx * 0.4}px, ${dy * 0.4}px, 24px) rotate(${rot * 0.5}deg) scale(1.1)`, offset: 0.38 },
      { opacity: 0, transform: `translate3d(${dx}px, ${dy}px, -20px) rotate(${rot}deg) scale(0.2)` }
    ], {
      duration: dur,
      iterations: burst ? 1 : Infinity,
      delay: burst ? 0 : Math.random() * 3000,
      easing: 'ease-out'
    });
    if (burst) anim.onfinish = () => p.remove();
  }
}

function initDemoPanel(onTrigger) {
  const panel = document.createElement('div');
  panel.className = 'demo-panel hidden';
  panel.id = 'demo-panel';
  panel.innerHTML = `
    <span class="demo-label">CELESTIAL AMETHYST 3D • DEMO (Press D)</span>
    <button id="btn-in">Play In</button>
    <button id="btn-out">Play Out</button>
    <button id="btn-evt">Trigger Event</button>
  `;
  document.body.appendChild(panel);

  document.getElementById('btn-in').addEventListener('click', () => window.playIn());
  document.getElementById('btn-out').addEventListener('click', () => window.playOut());
  document.getElementById('btn-evt').addEventListener('click', () => {
    if (typeof onTrigger === 'function') onTrigger();
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'd' || e.key === 'D') {
      panel.classList.toggle('hidden');
    }
  });
}


function formatTime(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function renderHUD() {
  document.getElementById('st-tourney').textContent = CONFIG.tournament;
  document.getElementById('hud-timer').textContent = formatTime(CONFIG.timerSeconds);
  const aliveTeams = CONFIG.teams.filter(t => t.alive > 0).length;
  const alivePlayers = CONFIG.teams.reduce((sum, t) => sum + t.alive, 0);
  document.getElementById('hud-teams').textContent = aliveTeams;
  document.getElementById('hud-alive').textContent = alivePlayers;
  document.getElementById('hud-zone').textContent = `${CONFIG.zoneCurrent} / ${CONFIG.zoneTotal}`;
  document.getElementById('hud-zone-state').textContent = CONFIG.zoneState;

  const sq = CONFIG.activeSquad;
  document.getElementById('sq-logo').src = sq.logo;
  document.getElementById('sq-region').textContent = sq.region;
  document.getElementById('sq-name').textContent = sq.tag;
  document.getElementById('sq-elims').textContent = sq.players.reduce((s, p) => s + p.elims, 0);
  document.getElementById('squad-rows').innerHTML = sq.players.map(p => `
    <div class="sq-row">
      <div class="sq-idx">${p.slot}</div>
      <div class="sq-player">${p.name}</div>
      <img class="sq-weapon" src="${p.weapon}" alt="weapon"/>
      <div class="sq-kills">${p.elims}</div>
    </div>
  `).join('');

  const sorted = [...CONFIG.teams].sort((a, b) => (b.alive > 0) - (a.alive > 0) || b.elims - a.elims);
  document.getElementById('standings-list').innerHTML = sorted.map((t, idx) => `
    <div class="st-row ${idx === 0 ? 'is-top' : ''} ${t.alive === 0 ? 'eliminated' : ''}">
      <div class="st-rank theme-rank-pill ${idx === 0 ? 'rank-1' : ''}">${String(idx + 1).padStart(2, '0')}</div>
      <div class="st-dot-wrap" style="border-left: 3px solid ${t.color};">
        <span class="st-dot" style="background:${t.color};"></span>
      </div>
      <img class="st-logo" src="${t.logo}" alt="${t.tag}"/>
      <div class="st-tag">${t.tag}</div>
      <div class="st-elims">${t.elims}</div>
      <div class="st-bars">
        ${[0,1,2,3].map(i => `<span class="alive-bar ${i < t.alive ? '' : 'dead'}"></span>`).join('')}
      </div>
    </div>
  `).join('');
}

setInterval(() => {
  CONFIG.timerSeconds += 1;
  const el = document.getElementById('hud-timer');
  if (el) el.textContent = formatTime(CONFIG.timerSeconds);
}, 1000);

window.playIn = function() {
  animateElementsIn('.anim-item', 70, 820);
  animateElementsIn('.st-row', 32, 640);
  spawnParticles(14, true);
};

window.playOut = function() {
  animateElementsOut('.anim-item', 40, 440);
};

window.triggerEvent = function() {
  const alive = CONFIG.teams.filter(t => t.alive > 0);
  if (alive.length >= 2) {
    const killer = alive[Math.floor(Math.random() * Math.min(4, alive.length))];
    const victim = alive[alive.length - 1];
    killer.elims += 1;
    victim.alive = Math.max(0, victim.alive - 1);
    CONFIG.activeSquad.players[1].elims += 1;
    renderHUD();
    animateElementsIn('.st-row.is-top', 0, 520);
    spawnParticles(16, true);
  }
};

renderHUD();
spawnParticles(10, false);
initDemoPanel(window.triggerEvent);
window.playIn();
