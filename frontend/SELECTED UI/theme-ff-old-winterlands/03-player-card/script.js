/* =========================================================
   SWAP DATA HERE — Old Free Fire Winterlands Player Card
   ========================================================= */
const CONFIG = {
  currentIndex: 0,
  players: [
    { tag: "TAG", logo: "assets/tag.svg", name: "MH SOHAM", role: "SNIPER", elims: 4, hp: 200, maxHp: 200, helmet: 4, vest: 4, weaponName: "AWM-Y", weaponImg: "assets/weapon-sniper.svg", damage: "1,840", avatar: "assets/avatar-placeholder.svg" },
    { tag: "RES", logo: "assets/res.svg", name: "RES VEX", role: "RUSHER", elims: 6, hp: 145, maxHp: 200, helmet: 3, vest: 4, weaponName: "MP40 WINTERLANDS", weaponImg: "assets/weapon-smg.svg", damage: "2,410", avatar: "assets/avatar-placeholder.svg" },
    { tag: "TSG", logo: "assets/tsg.svg", name: "TSG LEGEND", role: "IGL", elims: 3, hp: 92, maxHp: 200, helmet: 2, vest: 3, weaponName: "AK47 WINTERLANDS", weaponImg: "assets/weapon-ar.svg", damage: "1,520", avatar: "assets/avatar-placeholder.svg" }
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

function renderPlayer() {
  const p = CONFIG.players[CONFIG.currentIndex];
  document.getElementById('pl-logo').src = p.logo;
  document.getElementById('pl-tag').textContent = p.tag;
  document.getElementById('pl-name').textContent = p.name;
  document.getElementById('pl-elims').textContent = p.elims;
  document.getElementById('pl-hp-text').textContent = `${p.hp} / ${p.maxHp}`;
  document.getElementById('pl-hp-fill').style.transform = `scaleX(${Math.max(0, Math.min(1, p.hp / p.maxHp))})`;
  document.getElementById('helmet-tiers').innerHTML = [1,2,3,4,5].map(i => `<span class="tier-seg ${i <= p.helmet ? 'on' : ''}"></span>`).join('');
  document.getElementById('vest-tiers').innerHTML = [1,2,3,4,5].map(i => `<span class="tier-seg ${i <= p.vest ? 'on' : ''}"></span>`).join('');
  document.getElementById('pl-weapon-img').src = p.weaponImg;
  document.getElementById('pl-weapon-name').textContent = p.weaponName;
  document.getElementById('pl-dmg').textContent = `DMG ${p.damage}`;
  document.getElementById('pl-avatar').src = p.avatar;
  document.getElementById('pl-role').textContent = p.role;
}
window.playIn = () => { animateWinterIn('.anim-item', 90, 800); spawnSnow(16, true); };
window.playOut = () => animateWinterOut('.anim-item', 45, 450);
window.triggerEvent = () => { CONFIG.currentIndex = (CONFIG.currentIndex + 1) % CONFIG.players.length; renderPlayer(); animateWinterIn('.anim-item', 60, 620); spawnSnow(18, true); };
renderPlayer(); spawnSnow(16, false); initDemoPanel(window.triggerEvent); window.playIn();
