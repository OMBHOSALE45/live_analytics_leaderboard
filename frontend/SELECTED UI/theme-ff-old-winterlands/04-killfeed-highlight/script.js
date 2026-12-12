/* =========================================================
   SWAP DATA HERE — Old Free Fire Winterlands Kill Feed
   ========================================================= */
const CONFIG = {
  feed: [
    { killerTag: "TAG", killer: "MH SOHAM",  kColor: "#6CE5FF", weapon: "assets/weapon-sniper.svg", hs: true,  victimTag: "RES", victim: "RES VEX",   vColor: "#38BDF8" },
    { killerTag: "TAG", killer: "MH SOHAM",  kColor: "#6CE5FF", weapon: "assets/weapon-sniper.svg", hs: true,  victimTag: "RES", victim: "RES KIRA",  vColor: "#38BDF8" },
    { killerTag: "TSG", killer: "TSG OJAS",  kColor: "#F43F5E", weapon: "assets/weapon-ar.svg",     hs: false, victimTag: "BRU", victim: "BRU MOSHI", vColor: "#D97706" },
    { killerTag: "TAG", killer: "MH RITESH", kColor: "#6CE5FF", weapon: "assets/weapon-smg.svg",    hs: true,  victimTag: "TG",  victim: "TG FOZY",   vColor: "#EC4899" }
  ],
  highlights: [
    { type: "QUADRA KILL • WINTER ACE",  logo: "assets/tag.svg", player: "TAG • MH SOHAM", sub: "SQUAD WIPE IN SNOWY BERMUDA • 3 HEADSHOTS", count: "4X" },
    { type: "1V3 SNOWBALL CLUTCH",       logo: "assets/tsg.svg", player: "TSG • LEGEND",   sub: "CLOCK TOWER FINAL ZONE • 620 DMG",          count: "1V3" },
    { type: "TRIPLE FROST ELIMINATION",  logo: "assets/res.svg", player: "RES • VEX",      sub: "MP40 WINTERLANDS RUSH • 100% ACCURACY",     count: "3X" }
  ],
  hlIndex: 0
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

function renderKillFeed() {
  document.getElementById('killfeed-stack').innerHTML = CONFIG.feed.slice(0, 5).map(item => `
    <div class="kf-item winter-card">
      <div class="kf-side killer"><span class="kf-dot" style="background:${item.kColor};"></span><span class="kf-tag">${item.killerTag}</span><span>${item.killer}</span></div>
      <div class="kf-mid"><img class="kf-weapon" src="${item.weapon}" alt="w"/>${item.hs ? '<span class="kf-hs">HS</span>' : ''}</div>
      <div class="kf-side victim"><span>${item.victim}</span><span class="kf-tag">${item.victimTag}</span><span class="kf-dot" style="background:${item.vColor};"></span></div>
    </div>
  `).join('');
}
function renderHighlight() {
  const h = CONFIG.highlights[CONFIG.hlIndex];
  document.getElementById('hl-type').textContent = h.type;
  document.getElementById('hl-logo').src = h.logo;
  document.getElementById('hl-player').textContent = h.player;
  document.getElementById('hl-sub').textContent = h.sub;
  document.getElementById('hl-count').textContent = h.count;
}
buildFairyLights('lights-hl', 14);
window.playIn = () => { animateWinterIn('.kf-item', 70, 700); animateWinterIn('#highlight-wrap', 0, 820); spawnSnow(26, true); };
window.playOut = () => animateWinterOut('.kf-item, #highlight-wrap', 40, 440);
window.triggerEvent = () => {
  CONFIG.feed.unshift({ killerTag: "TAG", killer: "MH SOHAM", kColor: "#6CE5FF", weapon: "assets/weapon-sniper.svg", hs: true, victimTag: "NGP", victim: "NGP RAZOR", vColor: "#3B82F6" });
  CONFIG.feed = CONFIG.feed.slice(0, 5); CONFIG.hlIndex = (CONFIG.hlIndex + 1) % CONFIG.highlights.length;
  renderKillFeed(); renderHighlight(); animateWinterIn('.kf-item:first-child, #highlight-wrap', 40, 720); spawnSnow(30, true);
};
renderKillFeed(); renderHighlight(); spawnSnow(22, false); initDemoPanel(window.triggerEvent); window.playIn();
