/* =========================================================
   SWAP DATA HERE — Observed Player Stat Card Configuration
   ========================================================= */
const CONFIG = {
  currentIndex: 0,
  players: [
    {
      tag: "TAG", logo: "assets/tag.svg", name: "MH SOHAM", role: "SNIPER",
      elims: 4, hp: 200, maxHp: 200, helmet: 4, vest: 4,
      weaponName: "AWM-Y", weaponImg: "assets/weapon-sniper.svg", damage: "1,840",
      avatar: "assets/avatar-placeholder.svg"
    },
    {
      tag: "RES", logo: "assets/res.svg", name: "RES VEX", role: "RUSHER",
      elims: 6, hp: 145, maxHp: 200, helmet: 3, vest: 4,
      weaponName: "MP40 COBRA", weaponImg: "assets/weapon-smg.svg", damage: "2,410",
      avatar: "assets/avatar-placeholder.svg"
    },
    {
      tag: "TSG", logo: "assets/tsg.svg", name: "TSG LEGEND", role: "IGL / RIFLER",
      elims: 3, hp: 92, maxHp: 200, helmet: 2, vest: 3,
      weaponName: "GROZA-X", weaponImg: "assets/weapon-ar.svg", damage: "1,520",
      avatar: "assets/avatar-placeholder.svg"
    }
  ]
};

// === Broadcast Viewport Auto-Scale (Keeps 1920x1080 native in OBS/vMix, scales cleanly in smaller browser windows) ===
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
    { opacity: 0, transform: 'translateX(-28px) scaleX(0.92) skewX(6deg)' },
    { opacity: 0.9, transform: 'translateX(3px) scaleX(1.01) skewX(-1deg)', offset: 0.65 },
    { opacity: 1, transform: 'translateX(0) scaleX(1) skewX(0deg)' }
  ];
const SIGNATURE_OUT = [
    { opacity: 1, transform: 'translateX(0) scale(1)' },
    { opacity: 0, transform: 'translateX(36px) scale(0.94) skewX(-8deg)' }
  ];

function animateElementsIn(selector, stagger = 65, duration = 850) {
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

// === Theme Signature Particle System (transform & opacity ONLY) ===
function spawnParticles(count = 20, burst = false) {
  if (REDUCED_MOTION) return;
  const layer = document.getElementById('fx-layer');
  if (!layer) return;
  const mode = 'snow';
  for (let i = 0; i < count; i++) {
    const p = document.createElement('div');
    p.className = 'fx-particle';
    const size = burst ? (4 + Math.random() * 6) : (3 + Math.random() * 5);
    p.style.width = size + 'px';
    p.style.height = (mode === 'sparks' ? size * 2.4 : size) + 'px';
    p.style.left = (burst ? (35 + Math.random() * 30) : (Math.random() * 100)) + '%';
    p.style.top = (burst ? (40 + Math.random() * 20) : (Math.random() * 100)) + '%';

    if (mode === 'gold') {
      p.style.borderRadius = '50%';
      p.style.background = '#FFF0B3';
      p.style.boxShadow = '0 0 8px #D4AF37';
    } else if (mode === 'embers') {
      p.style.borderRadius = '50%';
      p.style.background = Math.random() > 0.4 ? '#FF4D00' : '#FFB703';
      p.style.boxShadow = '0 0 10px #FF4D00';
    } else if (mode === 'snow') {
      p.style.borderRadius = '2px';
      p.style.background = '#FFFFFF';
      p.style.boxShadow = '0 0 8px #7CE8FF';
    } else if (mode === 'sparks') {
      p.style.background = '#FFE600';
      p.style.boxShadow = '0 0 8px #FF6B00';
    } else {
      p.style.background = Math.random() > 0.5 ? '#00E5FF' : '#FF2E63';
    }

    layer.appendChild(p);
    const dx = (Math.random() - 0.5) * (burst ? 420 : 140);
    const dy = mode === 'snow' ? (180 + Math.random() * 260) : -(120 + Math.random() * 280);
    const rot = (Math.random() - 0.5) * 360;
    const dur = burst ? (550 + Math.random() * 550) : (3200 + Math.random() * 2600);

    const anim = p.animate([
      { opacity: 0, transform: 'translate(0px, 0px) rotate(0deg) scale(0.4)' },
      { opacity: 0.9, transform: `translate(${dx * 0.4}px, ${dy * 0.4}px) rotate(${rot * 0.5}deg) scale(1)`, offset: 0.35 },
      { opacity: 0, transform: `translate(${dx}px, ${dy}px) rotate(${rot}deg) scale(0.2)` }
    ], {
      duration: dur,
      iterations: burst ? 1 : Infinity,
      delay: burst ? 0 : Math.random() * 3000,
      easing: 'ease-out'
    });
    if (burst) anim.onfinish = () => p.remove();
  }
}

// === Hidden Demo Control Panel (Press "D" to toggle) ===
function initDemoPanel(onTrigger) {
  const panel = document.createElement('div');
  panel.className = 'demo-panel hidden';
  panel.id = 'demo-panel';
  panel.innerHTML = `
    <span class="demo-label">FROST / ICE • DEMO (Press D)</span>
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


function renderTiers(containerId, level) {
  const el = document.getElementById(containerId);
  el.innerHTML = [1,2,3,4,5].map(i => `<span class="tier-seg ${i <= level ? 'on' : ''}"></span>`).join('');
}

function renderPlayer() {
  const p = CONFIG.players[CONFIG.currentIndex];
  document.getElementById('pl-logo').src = p.logo;
  document.getElementById('pl-tag').textContent = p.tag;
  document.getElementById('pl-name').textContent = p.name;
  document.getElementById('pl-elims').textContent = p.elims;
  document.getElementById('pl-hp-text').textContent = `${p.hp} / ${p.maxHp}`;
  document.getElementById('pl-hp-fill').style.transform = `scaleX(${Math.max(0, Math.min(1, p.hp / p.maxHp))})`;
  renderTiers('helmet-tiers', p.helmet);
  renderTiers('vest-tiers', p.vest);
  document.getElementById('pl-weapon-img').src = p.weaponImg;
  document.getElementById('pl-weapon-name').textContent = p.weaponName;
  document.getElementById('pl-dmg').textContent = `DMG ${p.damage}`;
  document.getElementById('pl-avatar').src = p.avatar;
  document.getElementById('pl-role').textContent = p.role;
}

window.playIn = function() {
  animateElementsIn('.anim-item', 90, 800);
  spawnParticles(12, true);
};

window.playOut = function() {
  animateElementsOut('.anim-item', 45, 450);
};

window.triggerEvent = function() {
  // Cycle observed player with transition pulse
  CONFIG.currentIndex = (CONFIG.currentIndex + 1) % CONFIG.players.length;
  renderPlayer();
  animateElementsIn('.anim-item', 60, 620);
  spawnParticles(14, true);
};

renderPlayer();
spawnParticles(8, false);
initDemoPanel(window.triggerEvent);
window.playIn();
