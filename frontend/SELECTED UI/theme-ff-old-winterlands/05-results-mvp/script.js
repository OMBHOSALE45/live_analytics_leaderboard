/* =========================================================
   SWAP DATA HERE — Old Free Fire Winterlands Results & MVP
   ========================================================= */
const CONFIG = {
  tournament: "FREE FIRE WINTERLANDS • CLASSIC BERMUDA CUP",
  heading: "BOOYAH! • WINTERLANDS STANDINGS",
  gameLabel: "GAME 3",
  mapName: "SNOWY BERMUDA",
  standings: [
    { rank: 1,  tag: "TAG",     logo: "assets/tag.svg",  placePts: 12, elimPts: 14 },
    { rank: 2,  tag: "RES",     logo: "assets/res.svg",  placePts: 9,  elimPts: 11 },
    { rank: 3,  tag: "TSG",     logo: "assets/tsg.svg",  placePts: 8,  elimPts: 9  },
    { rank: 4,  tag: "TG",      logo: "assets/tg.svg",   placePts: 7,  elimPts: 8  },
    { rank: 5,  tag: "RNTX",    logo: "assets/rntx.svg", placePts: 6,  elimPts: 7  },
    { rank: 6,  tag: "NG PROS", logo: "assets/ngp.svg",  placePts: 5,  elimPts: 6  },
    { rank: 7,  tag: "NEB",     logo: "assets/neb.svg",  placePts: 4,  elimPts: 5  },
    { rank: 8,  tag: "NS",      logo: "assets/ns.svg",   placePts: 3,  elimPts: 4  },
    { rank: 9,  tag: "RRQ",     logo: "assets/rrq.svg",  placePts: 2,  elimPts: 3  },
    { rank: 10, tag: "FX",      logo: "assets/fx.svg",   placePts: 1,  elimPts: 2  },
    { rank: 11, tag: "FL",      logo: "assets/fl.svg",   placePts: 0,  elimPts: 2  },
    { rank: 12, tag: "BRU",     logo: "assets/bru.svg",  placePts: 0,  elimPts: 1  }
  ],
  mvpList: [
    { name: "MH SOHAM", team: "TEAM APEX GAMING (TAG)", logo: "assets/tag.svg", role: "PRIMARY SNIPER • BOOYAH WINNER", avatar: "assets/avatar-placeholder.svg", weaponName: "AWM-Y", weaponImg: "assets/weapon-sniper.svg", stats: [{ label: "ELIMINATIONS", value: "7" }, { label: "TOTAL DAMAGE", value: "3,280" }, { label: "HEADSHOT RATE", value: "68%" }, { label: "SURVIVAL TIME", value: "16:42" }] },
    { name: "RES VEX", team: "TEAM RESURRECTION (RES)", logo: "assets/res.svg", role: "ENTRY FRAGGER • TOP DAMAGE", avatar: "assets/avatar-placeholder.svg", weaponName: "MP40 WINTERLANDS", weaponImg: "assets/weapon-smg.svg", stats: [{ label: "ELIMINATIONS", value: "6" }, { label: "TOTAL DAMAGE", value: "3,410" }, { label: "HEADSHOT RATE", value: "54%" }, { label: "SURVIVAL TIME", value: "16:38" }] }
  ],
  mvpIndex: 0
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

function renderResults() {
  document.getElementById('res-tourney').textContent = CONFIG.tournament;
  document.getElementById('res-heading').textContent = CONFIG.heading;
  document.getElementById('res-game').textContent = CONFIG.gameLabel;
  document.getElementById('res-map').textContent = CONFIG.mapName;
  document.getElementById('res-table-body').innerHTML = CONFIG.standings.map(t => `
    <div class="rt-row ${t.rank === 1 ? 'top-1' : ''}">
      <div class="rt-rank winter-rank ${t.rank === 1 ? 'rank-1' : ''}">${String(t.rank).padStart(2, '0')}</div>
      <div class="rt-team"><img src="${t.logo}" alt="${t.tag}"/><span>${t.tag}</span></div>
      <div class="rt-num">${t.placePts}</div><div class="rt-num">${t.elimPts}</div><div class="rt-total">${t.placePts + t.elimPts}</div>
    </div>
  `).join('');
  const m = CONFIG.mvpList[CONFIG.mvpIndex];
  document.getElementById('mvp-avatar').src = m.avatar; document.getElementById('mvp-logo').src = m.logo;
  document.getElementById('mvp-team').textContent = m.team; document.getElementById('mvp-name').textContent = m.name;
  document.getElementById('mvp-role').textContent = m.role; document.getElementById('mvp-weapon-img').src = m.weaponImg;
  document.getElementById('mvp-weapon-name').textContent = m.weaponName;
  document.getElementById('mvp-stats-grid').innerHTML = m.stats.map(s => `<div class="mvp-stat-box"><div class="ms-label">${s.label}</div><div class="ms-val">${s.value}</div></div>`).join('');
}
buildFairyLights('lights-table', 16);
buildFairyLights('lights-mvp', 12);
window.playIn = () => { animateWinterIn('.anim-item', 90, 880); animateWinterIn('.rt-row', 32, 640); spawnSnow(30, true); };
window.playOut = () => animateWinterOut('.anim-item', 45, 460);
window.triggerEvent = () => { CONFIG.mvpIndex = (CONFIG.mvpIndex + 1) % CONFIG.mvpList.length; renderResults(); animateWinterIn('.mvp-panel, .mvp-stat-box', 55, 660); spawnSnow(26, true); };
renderResults(); spawnSnow(34, false); initDemoPanel(window.triggerEvent); window.playIn();
