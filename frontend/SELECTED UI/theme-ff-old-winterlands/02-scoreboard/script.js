/* =========================================================
   SWAP DATA HERE — Old Free Fire Winterlands Live HUD
   ========================================================= */
const CONFIG = {
  tournament: "FREE FIRE WINTERLANDS • CLASSIC BERMUDA CUP",
  timerSeconds: 425,
  zoneCurrent: 2,
  zoneTotal: 7,
  zoneState: "SHRINKING",
  activeSquad: {
    tag: "TAG", region: "IN", logo: "assets/tag.svg",
    players: [
      { slot: 1, name: "MH OM",     weapon: "assets/weapon-smg.svg",    elims: 2 },
      { slot: 2, name: "MH SOHAM",  weapon: "assets/weapon-sniper.svg", elims: 4 },
      { slot: 3, name: "MH RITESH", weapon: "assets/weapon-ar.svg",     elims: 1 },
      { slot: 4, name: "MH KSB",    weapon: "assets/weapon-ar.svg",     elims: 1 }
    ]
  },
  teams: [
    { tag: "TAG",     color: "#6CE5FF", logo: "assets/tag.svg",  elims: 8, alive: 4 },
    { tag: "RES",     color: "#38BDF8", logo: "assets/res.svg",  elims: 6, alive: 4 },
    { tag: "TSG",     color: "#F43F5E", logo: "assets/tsg.svg",  elims: 5, alive: 4 },
    { tag: "TG",      color: "#EC4899", logo: "assets/tg.svg",   elims: 4, alive: 3 },
    { tag: "RNTX",    color: "#A855F7", logo: "assets/rntx.svg", elims: 4, alive: 4 },
    { tag: "NG PROS", color: "#3B82F6", logo: "assets/ngp.svg",  elims: 3, alive: 3 },
    { tag: "NEB",     color: "#06B6D4", logo: "assets/neb.svg",  elims: 3, alive: 4 },
    { tag: "NS",      color: "#10B981", logo: "assets/ns.svg",   elims: 2, alive: 2 },
    { tag: "RRQ",     color: "#22C55E", logo: "assets/rrq.svg",  elims: 2, alive: 3 },
    { tag: "FX",      color: "#EAB308", logo: "assets/fx.svg",   elims: 1, alive: 2 },
    { tag: "FL",      color: "#F97316", logo: "assets/fl.svg",   elims: 1, alive: 1 },
    { tag: "BRU",     color: "#D97706", logo: "assets/bru.svg",  elims: 0, alive: 0 }
  ]
};

function fitStage() {
  const stage = document.getElementById('stage');
  if (!stage) return;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (vw === 1920 && vh === 1080) { stage.style.transform = 'none'; return; }
  stage.style.transform = `scale(${Math.min(vw / 1920, vh / 1080)})`;
}
window.addEventListener('resize', fitStage);
fitStage();

const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE_IN = 'cubic-bezier(0.22, 1, 0.36, 1)';
const EASE_OUT = 'cubic-bezier(0.64, 0, 0.78, 0)';

// Signature Winterlands Snow-Drift Glide (Flat, Crisp, Zero 3D Rotation)
const SNOW_GUST_IN = [
  { opacity: 0, transform: 'translate(-32px, 10px) scale(0.96)' },
  { opacity: 1, transform: 'translate(3px, -1px) scale(1.005)', offset: 0.72 },
  { opacity: 1, transform: 'translate(0px, 0px) scale(1)' }
];
const SNOW_GUST_OUT = [
  { opacity: 1, transform: 'translate(0px, 0px) scale(1)' },
  { opacity: 0, transform: 'translate(36px, -10px) scale(0.95)' }
];

function animateWinterIn(selector, stagger = 65, duration = 820) {
  document.querySelectorAll(selector).forEach((el, idx) => {
    if (REDUCED_MOTION) { el.style.opacity = '1'; el.style.transform = 'none'; return; }
    el.animate(SNOW_GUST_IN, { duration, delay: idx * stagger, easing: EASE_IN, fill: 'both' });
  });
}

function animateWinterOut(selector, stagger = 35, duration = 460) {
  Array.from(document.querySelectorAll(selector)).reverse().forEach((el, idx) => {
    if (REDUCED_MOTION) { el.style.opacity = '0'; return; }
    el.animate(SNOW_GUST_OUT, { duration, delay: idx * stagger, easing: EASE_OUT, fill: 'both' });
  });
}

// Gentle Ambient Snowfall + Event Flurry Burst (transform & opacity ONLY)
function spawnSnow(count = 26, burst = false) {
  if (REDUCED_MOTION) return;
  const layer = document.getElementById('snow-layer');
  if (!layer) return;
  for (let i = 0; i < count; i++) {
    const flake = document.createElement('div');
    flake.className = 'snowflake';
    const size = burst ? (5 + Math.random() * 6) : (3 + Math.random() * 6);
    flake.style.width = size + 'px';
    flake.style.height = size + 'px';
    flake.style.left = (burst ? (25 + Math.random() * 50) : (Math.random() * 100)) + '%';
    flake.style.top = (burst ? (10 + Math.random() * 40) : (-8 + Math.random() * 90)) + '%';
    layer.appendChild(flake);

    const driftX = (Math.random() - 0.35) * (burst ? 320 : 180);
    const fallY = burst ? (220 + Math.random() * 320) : (260 + Math.random() * 480);
    const dur = burst ? (700 + Math.random() * 650) : (4000 + Math.random() * 3600);

    const anim = flake.animate([
      { opacity: 0, transform: 'translate(0px, 0px) scale(0.5)' },
      { opacity: 0.9, transform: `translate(${driftX * 0.45}px, ${fallY * 0.45}px) scale(1)`, offset: 0.35 },
      { opacity: 0, transform: `translate(${driftX}px, ${fallY}px) scale(0.4)` }
    ], {
      duration: dur,
      iterations: burst ? 1 : Infinity,
      delay: burst ? 0 : Math.random() * 4000,
      easing: 'linear'
    });
    if (burst) anim.onfinish = () => flake.remove();
  }
}

function buildFairyLights(containerId, count = 16) {
  const el = document.getElementById(containerId);
  if (!el) return;
  const colors = ['gold', 'red', 'ice'];
  el.innerHTML = Array.from({ length: count }, (_, i) => `<span class="bulb ${colors[i % 3]}"></span>`).join('');
}

function initDemoPanel(onTrigger) {
  const panel = document.createElement('div');
  panel.className = 'demo-panel hidden';
  panel.innerHTML = `
    <span class="demo-label">OLD FF WINTERLANDS (2018-19) • DEMO (Press D)</span>
    <button id="btn-in">Play In</button>
    <button id="btn-out">Play Out</button>
    <button id="btn-evt">Trigger Event</button>
  `;
  document.body.appendChild(panel);
  document.getElementById('btn-in').addEventListener('click', () => window.playIn());
  document.getElementById('btn-out').addEventListener('click', () => window.playOut());
  document.getElementById('btn-evt').addEventListener('click', () => onTrigger && onTrigger());
  window.addEventListener('keydown', (e) => { if (e.key === 'd' || e.key === 'D') panel.classList.toggle('hidden'); });
}

function formatTime(sec) { return `${String(Math.floor(sec/60)).padStart(2,'0')}:${String(sec%60).padStart(2,'0')}`; }
function renderHUD() {
  document.getElementById('st-tourney').textContent = CONFIG.tournament;
  document.getElementById('hud-timer').textContent = formatTime(CONFIG.timerSeconds);
  document.getElementById('hud-teams').textContent = CONFIG.teams.filter(t => t.alive > 0).length;
  document.getElementById('hud-alive').textContent = CONFIG.teams.reduce((s, t) => s + t.alive, 0);
  document.getElementById('hud-zone').textContent = `${CONFIG.zoneCurrent} / ${CONFIG.zoneTotal}`;
  document.getElementById('hud-zone-state').textContent = CONFIG.zoneState;

  const sq = CONFIG.activeSquad;
  document.getElementById('sq-logo').src = sq.logo;
  document.getElementById('sq-region').textContent = sq.region;
  document.getElementById('sq-name').textContent = sq.tag;
  document.getElementById('sq-elims').textContent = sq.players.reduce((s, p) => s + p.elims, 0);
  document.getElementById('squad-rows').innerHTML = sq.players.map(p => `
    <div class="sq-row"><div class="sq-idx">${p.slot}</div><div class="sq-player">${p.name}</div><img class="sq-weapon" src="${p.weapon}" alt="w"/><div class="sq-kills">${p.elims}</div></div>
  `).join('');

  const sorted = [...CONFIG.teams].sort((a, b) => (b.alive > 0) - (a.alive > 0) || b.elims - a.elims);
  document.getElementById('standings-list').innerHTML = sorted.map((t, idx) => `
    <div class="st-row ${idx === 0 ? 'is-top' : ''} ${t.alive === 0 ? 'eliminated' : ''}">
      <div class="st-rank winter-rank ${idx === 0 ? 'rank-1' : ''}">${String(idx + 1).padStart(2, '0')}</div>
      <div class="st-dot-wrap" style="border-left: 3px solid ${t.color};"><span class="st-dot" style="background:${t.color};"></span></div>
      <img class="st-logo" src="${t.logo}" alt="${t.tag}"/>
      <div class="st-tag">${t.tag}</div>
      <div class="st-elims">${t.elims}</div>
      <div class="st-bars">${[0,1,2,3].map(i => `<span class="alive-bar ${i < t.alive ? '' : 'dead'}"></span>`).join('')}</div>
    </div>
  `).join('');
}
buildFairyLights('lights-standings', 11);
setInterval(() => { CONFIG.timerSeconds += 1; document.getElementById('hud-timer').textContent = formatTime(CONFIG.timerSeconds); }, 1000);
window.playIn = () => { animateWinterIn('.anim-item', 65, 800); animateWinterIn('.st-row', 30, 620); spawnSnow(16, true); };
window.playOut = () => animateWinterOut('.anim-item', 40, 440);
window.triggerEvent = () => {
  const alive = CONFIG.teams.filter(t => t.alive > 0);
  if (alive.length >= 2) {
    alive[0].elims += 1; alive[alive.length - 1].alive = Math.max(0, alive[alive.length - 1].alive - 1);
    CONFIG.activeSquad.players[1].elims += 1;
    renderHUD(); animateWinterIn('.st-row.is-top', 0, 500); spawnSnow(18, true);
  }
};
renderHUD(); spawnSnow(22, false); initDemoPanel(window.triggerEvent); window.playIn();
