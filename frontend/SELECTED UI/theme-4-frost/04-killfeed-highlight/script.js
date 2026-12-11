/* =========================================================
   SWAP DATA HERE — Kill Feed & Highlight Popup Configuration
   ========================================================= */
const CONFIG = {
  feed: [
    { killerTag: "TAG", killer: "MH SOHAM",  kColor: "#B4A7D6", weapon: "assets/weapon-sniper.svg", hs: true,  victimTag: "RES", victim: "RES VEX",   vColor: "#1D6FE2" },
    { killerTag: "TAG", killer: "MH SOHAM",  kColor: "#B4A7D6", weapon: "assets/weapon-sniper.svg", hs: true,  victimTag: "RES", victim: "RES KIRA",  vColor: "#1D6FE2" },
    { killerTag: "TSG", killer: "TSG OJAS",  kColor: "#E11D48", weapon: "assets/weapon-ar.svg",     hs: false, victimTag: "BRU", victim: "BRU MOSHI", vColor: "#B45309" },
    { killerTag: "TAG", killer: "MH RITESH", kColor: "#B4A7D6", weapon: "assets/weapon-smg.svg",    hs: true,  victimTag: "TG",  victim: "TG FOZY",   vColor: "#EC4899" }
  ],
  highlights: [
    { type: "QUADRA KILL • ACE",    logo: "assets/tag.svg", player: "TAG • MH SOHAM",  sub: "SQUAD WIPE VS RES • 3 HEADSHOTS", count: "4X" },
    { type: "1V3 CLUTCH VICTORY",   logo: "assets/tsg.svg", player: "TSG • LEGEND",    sub: "FINAL ZONE SURVIVAL • 620 DMG",   count: "1V3" },
    { type: "TRIPLE ELIMINATION",   logo: "assets/res.svg", player: "RES • VEX",       sub: "MP40 RUSH • 100% ACCURACY",       count: "3X" }
  ],
  hlIndex: 0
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


function renderKillFeed() {
  const stack = document.getElementById('killfeed-stack');
  stack.innerHTML = CONFIG.feed.slice(0, 5).map(item => `
    <div class="kf-item theme-panel">
      <div class="kf-side killer">
        <span class="kf-dot" style="background:${item.kColor};"></span>
        <span class="kf-tag">${item.killerTag}</span>
        <span>${item.killer}</span>
      </div>
      <div class="kf-mid">
        <img class="kf-weapon" src="${item.weapon}" alt="weapon"/>
        ${item.hs ? '<span class="kf-hs">HS</span>' : ''}
      </div>
      <div class="kf-side victim">
        <span>${item.victim}</span>
        <span class="kf-tag">${item.victimTag}</span>
        <span class="kf-dot" style="background:${item.vColor};"></span>
      </div>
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

window.playIn = function() {
  animateElementsIn('.kf-item', 70, 680);
  animateElementsIn('#highlight-wrap', 0, 820);
  spawnParticles(22, true);
};

window.playOut = function() {
  animateElementsOut('.kf-item, #highlight-wrap', 40, 440);
};

window.triggerEvent = function() {
  // Push a fresh kill & cycle highlight banner
  CONFIG.feed.unshift({
    killerTag: "TAG", killer: "MH SOHAM", kColor: "#B4A7D6",
    weapon: "assets/weapon-sniper.svg", hs: true,
    victimTag: "NGP", victim: "NGP RAZOR", vColor: "#2563EB"
  });
  CONFIG.feed = CONFIG.feed.slice(0, 5);
  CONFIG.hlIndex = (CONFIG.hlIndex + 1) % CONFIG.highlights.length;
  renderKillFeed();
  renderHighlight();
  animateElementsIn('.kf-item:first-child, #highlight-wrap', 40, 720);
  spawnParticles(26, true);
};

renderKillFeed();
renderHighlight();
spawnParticles(12, false);
initDemoPanel(window.triggerEvent);
window.playIn();
