/* =========================================================
   SWAP DATA HERE — Match Intro / Versus Configuration
   ========================================================= */
const CONFIG = {
  tournament: "FREE FIRE WORLD SERIES • FFWS 2025 GRAND FINALS",
  gameLabel: "GAME 3",
  mapName: "PURGATORY",
  format: "12 SQUADS • BATTLE ROYALE",
  featuredLeft:  { tag: "TAG",  sub: "SEED #1 • 48 PTS", logo: "assets/tag.svg" },
  featuredRight: { tag: "RES",  sub: "SEED #2 • 42 PTS", logo: "assets/res.svg" },
  partner: { name: "F COMMUNITY", subtitle: "OFFICIAL PARTNER" },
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

  const strip = document.getElementById('winprob-strip');
  strip.innerHTML = CONFIG.topFour.map(t => `
    <div class="winprob-card theme-panel anim-item">
      <div class="wp-wing"><img src="${t.logo}" alt="${t.tag}"/></div>
      <div class="wp-body">
        <div class="wp-alive">
          ${[0,1,2,3].map(i => `<span class="wp-tri ${i < t.alive ? '' : 'dead'}"></span>`).join('')}
        </div>
        <div class="wp-team hero-3d-text">${t.tag}</div>
        <div class="wp-prob">WIN <strong>${t.winPct}%</strong></div>
      </div>
    </div>
  `).join('');
}

window.playIn = function() {
  animateElementsIn('.anim-item', 85, 880);
  spawnParticles(18, true);
};

window.playOut = function() {
  animateElementsOut('.anim-item', 45, 460);
};

window.triggerEvent = function() {
  const maps = ["PURGATORY", "BERMUDA", "ALPINE", "NEXTERRA"];
  const nextIdx = (maps.indexOf(CONFIG.mapName) + 1) % maps.length;
  CONFIG.mapName = maps[nextIdx];
  CONFIG.gameLabel = `GAME ${nextIdx + 1}`;
  CONFIG.topFour.forEach(t => { t.winPct = 15 + Math.floor(Math.random() * 25); });
  renderIntro();
  animateElementsIn('.winprob-card', 55, 640);
  spawnParticles(20, true);
};

renderIntro();
spawnParticles(14, false);
initDemoPanel(window.triggerEvent);
window.playIn();
