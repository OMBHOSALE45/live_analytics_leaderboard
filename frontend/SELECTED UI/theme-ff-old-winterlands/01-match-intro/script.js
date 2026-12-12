/* =========================================================
   SWAP DATA HERE — Old Free Fire Winterlands Match Intro
   ========================================================= */
const CONFIG = {
  tournament: "FREE FIRE WINTERLANDS • CLASSIC BERMUDA CUP",
  gameLabel: "GAME 3",
  mapName: "SNOWY BERMUDA",
  format: "12 SQUADS • CLASSIC WINTERLANDS",
  featuredLeft:  { tag: "TAG", sub: "SEED #1 • 48 PTS", logo: "assets/tag.svg" },
  featuredRight: { tag: "RES", sub: "SEED #2 • 42 PTS", logo: "assets/res.svg" },
  partner: { name: "F COMMUNITY", subtitle: "OFFICIAL PARTNER • WINTERLANDS" },
  topFour: [
    { tag: "TAG", logo: "assets/tag.svg", alive: 4, winPct: 31 },
    { tag: "RES", logo: "assets/res.svg", alive: 4, winPct: 26 },
    { tag: "TSG", logo: "assets/tsg.svg", alive: 4, winPct: 23 },
    { tag: "TG",  logo: "assets/tg.svg",  alive: 4, winPct: 20 }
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

function renderIntro() {
  document.getElementById('cfg-tourney').textContent = CONFIG.tournament;
  document.getElementById('cfg-game').textContent = CONFIG.gameLabel;
  document.getElementById('cfg-map').textContent = CONFIG.mapName;
  document.getElementById('cfg-format').textContent = CONFIG.format;
  document.getElementById('vs-tag-a').textContent = CONFIG.featuredLeft.tag;
  document.getElementById('vs-sub-a').textContent = CONFIG.featuredLeft.sub;
  document.getElementById('vs-logo-a').src = CONFIG.featuredLeft.logo;
  document.getElementById('vs-tag-b').textContent = CONFIG.featuredRight.tag;
  document.getElementById('vs-sub-b').textContent = CONFIG.featuredRight.sub;
  document.getElementById('vs-logo-b').src = CONFIG.featuredRight.logo;
  document.getElementById('cfg-partner-name').textContent = CONFIG.partner.name;
  document.getElementById('cfg-partner-sub').textContent = CONFIG.partner.subtitle;
  document.getElementById('winprob-strip').innerHTML = CONFIG.topFour.map(t => `
    <div class="winprob-card winter-card anim-item">
      <div class="snow-cap"></div>
      <div class="wp-wing"><img src="${t.logo}" alt="${t.tag}"/></div>
      <div class="wp-body">
        <div class="wp-alive">${[0,1,2,3].map(i => `<span class="wp-tri ${i < t.alive ? '' : 'dead'}"></span>`).join('')}</div>
        <div class="wp-team">${t.tag}</div>
        <div class="wp-prob">WIN <strong>${t.winPct}%</strong></div>
      </div>
    </div>
  `).join('');
}
buildFairyLights('lights-main', 22);
window.playIn = () => { animateWinterIn('.anim-item', 80, 840); spawnSnow(22, true); };
window.playOut = () => animateWinterOut('.anim-item', 40, 460);
window.triggerEvent = () => {
  const maps = ["SNOWY BERMUDA", "CLOCK TOWER SNOW", "PURGATORY FROST", "ALPINE WINTER"];
  const idx = (maps.indexOf(CONFIG.mapName) + 1) % maps.length;
  CONFIG.mapName = maps[idx]; CONFIG.gameLabel = `GAME ${idx + 1}`;
  CONFIG.topFour.forEach(t => t.winPct = 15 + Math.floor(Math.random() * 25));
  renderIntro(); animateWinterIn('.winprob-card', 55, 620); spawnSnow(28, true);
};
renderIntro(); spawnSnow(28, false); initDemoPanel(window.triggerEvent); window.playIn();
