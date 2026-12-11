/* =========================================================
   SWAP DATA HERE — Match Results & MVP Configuration
   ========================================================= */
const CONFIG = {
  tournament: "FREE FIRE WORLD SERIES • FFWS 2025 GRAND FINALS",
  heading: "BOOYAH! • MATCH 3 STANDINGS",
  gameLabel: "GAME 3",
  mapName: "PURGATORY",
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
    {
      name: "MH SOHAM", team: "TEAM APEX GAMING (TAG)", logo: "assets/tag.svg",
      role: "PRIMARY SNIPER • BOOYAH WINNER", avatar: "assets/avatar-placeholder.svg",
      weaponName: "AWM-Y", weaponImg: "assets/weapon-sniper.svg",
      stats: [
        { label: "ELIMINATIONS", value: "7" },
        { label: "TOTAL DAMAGE", value: "3,280" },
        { label: "HEADSHOT RATE", value: "68%" },
        { label: "SURVIVAL TIME", value: "16:42" }
      ]
    },
    {
      name: "RES VEX", team: "TEAM RESURRECTION (RES)", logo: "assets/res.svg",
      role: "ENTRY FRAGGER • TOP DAMAGE", avatar: "assets/avatar-placeholder.svg",
      weaponName: "MP40 COBRA", weaponImg: "assets/weapon-smg.svg",
      stats: [
        { label: "ELIMINATIONS", value: "6" },
        { label: "TOTAL DAMAGE", value: "3,410" },
        { label: "HEADSHOT RATE", value: "54%" },
        { label: "SURVIVAL TIME", value: "16:38" }
      ]
    }
  ],
  mvpIndex: 0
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


function renderResults() {
  document.getElementById('res-tourney').textContent = CONFIG.tournament;
  document.getElementById('res-heading').textContent = CONFIG.heading;
  document.getElementById('res-game').textContent = CONFIG.gameLabel;
  document.getElementById('res-map').textContent = CONFIG.mapName;

  document.getElementById('res-table-body').innerHTML = CONFIG.standings.map(t => `
    <div class="rt-row ${t.rank === 1 ? 'top-1' : ''}">
      <div class="rt-rank theme-rank-pill ${t.rank === 1 ? 'rank-1' : ''}">${String(t.rank).padStart(2, '0')}</div>
      <div class="rt-team"><img src="${t.logo}" alt="${t.tag}"/><span>${t.tag}</span></div>
      <div class="rt-num">${t.placePts}</div>
      <div class="rt-num">${t.elimPts}</div>
      <div class="rt-total">${t.placePts + t.elimPts}</div>
    </div>
  `).join('');

  const m = CONFIG.mvpList[CONFIG.mvpIndex];
  document.getElementById('mvp-avatar').src = m.avatar;
  document.getElementById('mvp-logo').src = m.logo;
  document.getElementById('mvp-team').textContent = m.team;
  document.getElementById('mvp-name').textContent = m.name;
  document.getElementById('mvp-role').textContent = m.role;
  document.getElementById('mvp-weapon-img').src = m.weaponImg;
  document.getElementById('mvp-weapon-name').textContent = m.weaponName;
  document.getElementById('mvp-stats-grid').innerHTML = m.stats.map(s => `
    <div class="mvp-stat-box">
      <div class="ms-label">${s.label}</div>
      <div class="ms-val">${s.value}</div>
    </div>
  `).join('');
}

window.playIn = function() {
  animateElementsIn('.anim-item', 95, 900);
  animateElementsIn('.rt-row', 35, 650);
  spawnParticles(24, true);
};

window.playOut = function() {
  animateElementsOut('.anim-item', 45, 480);
};

window.triggerEvent = function() {
  CONFIG.mvpIndex = (CONFIG.mvpIndex + 1) % CONFIG.mvpList.length;
  renderResults();
  animateElementsIn('.mvp-panel, .mvp-stat-box', 55, 680);
  spawnParticles(22, true);
};

renderResults();
spawnParticles(18, false);
initDemoPanel(window.triggerEvent);
window.playIn();
