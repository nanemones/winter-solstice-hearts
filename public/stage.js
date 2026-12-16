(function () {
  'use strict';

  const { HEART_PATH, FAMILIES, createStateClient, createLiveMeterChannel } = window.SolsticeShared;

  const heartsGrid = document.getElementById('heartsGrid');
  const progressCount = document.getElementById('progressCount');
  const orbsEl = document.getElementById('orbs');
  const stageControls = document.getElementById('stageControls');
  const mistBtn = document.getElementById('mistBtn');
  const qrBtn = document.getElementById('qrBtn');
  const soundBtn = document.getElementById('soundBtn');
  const fsBtn = document.getElementById('fsBtn');
  const qrModal = document.getElementById('qrModal');
  const qrFrame = document.getElementById('qrFrame');
  const qrUrlText = document.getElementById('qrUrlText');
  const qrCloseBtn = document.getElementById('qrCloseBtn');

  // Build 4 family heart cards & 4 progress orbs
  const cardEls = {};
  const orbEls = {};

  for (const fam of FAMILIES) {
    const card = document.createElement('div');
    card.className = 'heart-card';
    card.style.setProperty('--fam-color', fam.primary);
    card.style.setProperty('--fam-light', fam.light);
    card.style.setProperty('--fam-glow', fam.glow);

    const gradId = `stageGrad_${fam.id}`;
    const clipId = `stageClip_${fam.id}`;
    card.innerHTML = `
      <div class="fam-banner-wrap">
        ${fam.emblemSvg}
      </div>
      <div class="heart-visual">
        <div class="heart-halo"></div>
        <div class="heart-ring"></div>
        <svg class="heart-svg" viewBox="0 0 200 196" aria-hidden="true">
          <defs>
            <linearGradient id="${gradId}" x1="0" y1="0" x2="0.2" y2="1">
              <stop offset="0%" stop-color="${fam.light}" />
              <stop offset="45%" stop-color="${fam.primary}" />
              <stop offset="100%" stop-color="${fam.secondary}" />
            </linearGradient>
            <clipPath id="${clipId}">
              <rect class="heart-clip-rect" x="0" y="196" width="200" height="0" />
            </clipPath>
          </defs>
          <path class="heart-base-layer" d="${HEART_PATH}" />
          <path class="heart-fill-layer" d="${HEART_PATH}" fill="url(#${gradId})" clip-path="url(#${clipId})" />
          <path class="heart-outline-layer" d="${HEART_PATH}" fill="none" stroke-width="5" />
        </svg>
        <div class="heart-emblem">${fam.iconSvg}</div>
        <div class="heart-progress-pct">0%</div>
      </div>
      <div class="stage-meter" aria-label="${fam.name}即時收音狀況">
        <div class="stage-meter-track">
          <div class="stage-meter-fill"></div>
          <div class="stage-meter-threshold" style="left: 55%;"></div>
        </div>
        <div class="stage-meter-label">🎤 等待收音</div>
      </div>
      <div class="fam-title">${fam.shortName}家族</div>
      <div class="fam-state">等待歌聲點亮…</div>
    `;
    heartsGrid.appendChild(card);
    cardEls[fam.id] = card;

    const orb = document.createElement('div');
    orb.className = 'orb';
    orb.style.setProperty('--orb-color', fam.primary);
    orbsEl.appendChild(orb);
    orbEls[fam.id] = orb;
  }

  // --- Synthesized optional celebration chimes (Web Audio API) ---
  let soundEnabled = false;
  let chimeCtx = null;

  function playNote(freq, startOffset, duration, gainVal = 0.12) {
    if (!soundEnabled) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!chimeCtx) chimeCtx = new AudioCtx();
    if (chimeCtx.state === 'suspended') chimeCtx.resume().catch(() => {});

    const now = chimeCtx.currentTime + startOffset;
    const osc = chimeCtx.createOscillator();
    const gain = chimeCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(chimeCtx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  function playHeartChime(litCount) {
    const baseNotes = [523.25, 587.33, 659.25, 783.99]; // C5 D5 E5 G5
    const f = baseNotes[Math.max(0, Math.min(3, litCount - 1))];
    playNote(f, 0, 0.9, 0.14);
    playNote(f * 1.5, 0.08, 1.1, 0.08);
  }

  function playFinaleChime() {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, idx) => {
      playNote(f, idx * 0.11, 1.8, 0.11);
    });
  }

  soundBtn.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    soundBtn.textContent = soundEnabled ? '🔔 音效：開' : '🔇 音效：關';
    if (soundEnabled) playNote(659.25, 0, 0.4, 0.08);
  });

  // --- Starry Solstice Canvas (background) + Foreground Celebration FX Canvas ---
  const canvas = document.getElementById('skyCanvas');
  const ctx = canvas.getContext('2d');
  const fxCanvas = document.getElementById('fxCanvas');
  const fxCtx = fxCanvas ? fxCanvas.getContext('2d') : ctx;
  let W = window.innerWidth;
  let H = window.innerHeight;
  let allLitMode = false;

  const stars = [];
  const particles = [];
  const miniHearts = [];

  // State tracking (declared before animateCanvas so fountain loop can read safely)
  let prevLit = { earth: false, ocean: false, sky: false, treehouse: false };
  let prevProgress = { earth: 0, ocean: 0, sky: 0, treehouse: 0 };
  let prevCheer = { earth: 0, ocean: 0, sky: 0, treehouse: 0 };
  const cheerActiveUntil = { earth: 0, ocean: 0, sky: 0, treehouse: 0 };
  const lastFountainEmit = { earth: 0, ocean: 0, sky: 0, treehouse: 0 };
  let prevAllLit = false;
  let initialized = false;

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.floor(W * dpr);
    canvas.height = Math.floor(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (fxCanvas) {
      fxCanvas.width = Math.floor(W * dpr);
      fxCanvas.height = Math.floor(H * dpr);
      fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  for (let i = 0; i < 110; i++) {
    stars.push({
      x: Math.random(),
      y: Math.random(),
      r: Math.random() * 1.6 + 0.4,
      phase: Math.random() * Math.PI * 2,
      speed: Math.random() * 0.015 + 0.005,
    });
  }

  function spawnBurst(x, y, color, count = 24) {
    for (let i = 0; i < count; i++) {
      if (particles.length >= 60) particles.shift();
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 4.2 + 1.2;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.2,
        r: Math.random() * 4 + 2,
        alpha: 1,
        decay: Math.random() * 0.012 + 0.008,
        color,
      });
    }
  }

  // Pre-render mini-heart sprites once offscreen (zero per-frame shadowBlur -> locked 60fps!)
  const heartSpriteCache = new Map();
  function getHeartSprite(color) {
    if (heartSpriteCache.has(color)) return heartSpriteCache.get(color);
    const dim = 72;
    const c = document.createElement('canvas');
    c.width = dim;
    c.height = dim;
    const g = c.getContext('2d');
    g.translate(dim * 0.5, dim * 0.52);
    const s = 22;
    g.shadowColor = color;
    g.shadowBlur = 10;
    g.fillStyle = color;
    g.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, s * 0.85);
    g.bezierCurveTo(-s * 1.15, s * 0.15, -s * 1.25, -s * 0.85, -s * 0.52, -s * 0.85);
    g.bezierCurveTo(-s * 0.18, -s * 0.85, 0, -s * 0.55, 0, -s * 0.34);
    g.bezierCurveTo(0, -s * 0.55, s * 0.18, -s * 0.85, s * 0.52, -s * 0.85);
    g.bezierCurveTo(s * 1.25, -s * 0.85, s * 1.15, s * 0.15, 0, s * 0.85);
    g.closePath();
    g.fill();
    g.stroke();
    heartSpriteCache.set(color, c);
    return c;
  }

  function spawnFloatingHearts(x, y, primaryColor, lightColor, count = 9) {
    const palette = [primaryColor, primaryColor, lightColor, '#fde68a', '#ff85b3'];
    for (let i = 0; i < count; i++) {
      if (miniHearts.length >= 40) miniHearts.shift();
      const spreadX = (Math.random() - 0.5) * 120;
      const spreadY = (Math.random() - 0.5) * 40;
      const color = palette[Math.floor(Math.random() * palette.length)];
      miniHearts.push({
        x: x + spreadX,
        y: y + spreadY,
        vx: (Math.random() - 0.5) * 2.8,
        vy: -(Math.random() * 3.2 + 2.2),
        size: Math.random() * 18 + 22,
        rot: (Math.random() - 0.5) * 0.5,
        swayPhase: Math.random() * Math.PI * 2,
        swaySpeed: Math.random() * 0.07 + 0.04,
        swayAmp: Math.random() * 1.3 + 0.5,
        alpha: 1,
        decay: Math.random() * 0.0055 + 0.005,
        sprite: getHeartSprite(color),
      });
    }
  }

  function spawnLanternSpark() {
    const colors = ['#fde68a', '#f59e0b', '#38bdf8', '#a78bfa', '#34d399'];
    particles.push({
      x: Math.random() * W,
      y: H + 10,
      vx: (Math.random() - 0.5) * 0.7,
      vy: -(Math.random() * 1.4 + 0.6),
      r: Math.random() * 3.2 + 1.5,
      alpha: 0.9,
      decay: 0.0045,
      color: colors[Math.floor(Math.random() * colors.length)],
    });
  }

  function animateCanvas() {
    ctx.clearRect(0, 0, W, H);
    if (fxCanvas) fxCtx.clearRect(0, 0, W, H);

    // Twinkling stars (background)
    for (const s of stars) {
      s.phase += s.speed;
      const a = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(s.phase));
      ctx.fillStyle = `rgba(248, 250, 252, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Gentle rising lantern sparks during 4/4 finale
    if (allLitMode && Math.random() < 0.32) {
      spawnLanternSpark();
    }

    // Update & draw particles on foreground FX layer (no shadowBlur for smooth 60fps)
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.99;
      p.alpha -= p.decay;
      if (p.alpha <= 0) {
        particles.splice(i, 1);
        continue;
      }
      fxCtx.globalAlpha = p.alpha * 0.35;
      fxCtx.fillStyle = p.color;
      fxCtx.beginPath();
      fxCtx.arc(p.x, p.y, p.r * 2.1, 0, Math.PI * 2);
      fxCtx.fill();

      fxCtx.globalAlpha = p.alpha;
      fxCtx.beginPath();
      fxCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      fxCtx.fill();
    }

    // Continuous smooth mini-heart fountain while a lit family keeps singing
    const nowMs = performance.now();
    for (const fam of FAMILIES) {
      if (prevLit[fam.id] && nowMs < cheerActiveUntil[fam.id] && nowMs - lastFountainEmit[fam.id] >= 145) {
        lastFountainEmit[fam.id] = nowMs;
        const card = cardEls[fam.id];
        if (card) {
          const rect = card.getBoundingClientRect();
          spawnFloatingHearts(
            rect.left + rect.width / 2,
            rect.top + rect.height * 0.44,
            fam.primary,
            fam.light,
            1
          );
        }
      }
    }

    // Update & draw pre-rendered floating mini-hearts IN FRONT of the big hearts
    for (let i = miniHearts.length - 1; i >= 0; i--) {
      const h = miniHearts[i];
      h.swayPhase += h.swaySpeed;
      h.x += h.vx + Math.sin(h.swayPhase) * h.swayAmp;
      h.y += h.vy;
      h.vx *= 0.985;
      h.vy *= 0.995;
      h.rot += Math.sin(h.swayPhase) * 0.018;
      h.alpha -= h.decay;
      if (h.alpha <= 0) {
        miniHearts.splice(i, 1);
        continue;
      }
      fxCtx.save();
      fxCtx.globalAlpha = h.alpha;
      fxCtx.translate(h.x, h.y);
      fxCtx.rotate(h.rot);
      fxCtx.drawImage(h.sprite, -h.size * 0.5, -h.size * 0.5, h.size, h.size);
      fxCtx.restore();
    }
    fxCtx.globalAlpha = 1;

    requestAnimationFrame(animateCanvas);
  }
  animateCanvas();

  function triggerCheerBounce(card) {
    card.classList.remove('cheer-pop');
    void card.offsetWidth;
    card.classList.add('cheer-pop');
  }

  function renderStage(state) {
    progressCount.textContent = `${state.litCount} / ${state.totalCount}`;
    allLitMode = Boolean(state.allLit);
    document.body.classList.toggle('all-lit', allLitMode);

    let newlyLitAny = false;
    for (const fam of FAMILIES) {
      const info = state.families[fam.id] || {};
      const lit = Boolean(info.lit);
      const pct = lit ? 100 : Math.max(0, Math.min(99, Math.round(Number(info.progress) || 0)));
      const ratio = pct / 100;
      const charging = !lit && pct > 0;

      const card = cardEls[fam.id];
      card.classList.toggle('lit', lit);
      card.classList.toggle('charging', charging);
      card.style.setProperty('--charge-ratio', ratio.toFixed(3));

      // Fill SVG heart from bottom (y=184) to top (y=14) proportional to accumulated singing
      const clipRect = card.querySelector('.heart-clip-rect');
      if (clipRect) {
        const fillH = lit ? 196 : Math.round(170 * ratio);
        const fillY = lit ? 0 : 184 - fillH;
        clipRect.setAttribute('y', String(fillY));
        clipRect.setAttribute('height', String(fillH));
      }

      const pctEl = card.querySelector('.heart-progress-pct');
      if (pctEl) pctEl.textContent = `${pct}%`;

      card.querySelector('.fam-state').textContent = lit
        ? '已點亮 ✨'
        : charging
        ? `🎶 收集歌聲中 ${pct}%`
        : '等待歌聲點亮…';
      orbEls[fam.id].classList.toggle('lit', lit);

      const cheer = Number(info.cheerCount) || 0;

      if (!lit) cheerActiveUntil[fam.id] = 0;

      if (initialized && lit && !prevLit[fam.id]) {
        newlyLitAny = true;
        const rect = card.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height * 0.48;
        spawnBurst(cx, cy, fam.primary, 28);
        spawnBurst(cx, cy, fam.light, 12);
      } else if (initialized && lit && cheer > prevCheer[fam.id]) {
        // ONLY after heart is 100% lit + continued voice -> sustain continuous mini-heart fountain!
        cheerActiveUntil[fam.id] = performance.now() + 2200;
        const rect = card.getBoundingClientRect();
        spawnFloatingHearts(rect.left + rect.width / 2, rect.top + rect.height * 0.44, fam.primary, fam.light, 3);
        triggerCheerBounce(card);
      } else if (initialized && charging && pct > prevProgress[fam.id]) {
        // Light sparkles only during charging (no mini-hearts until 100% lit)
        const rect = card.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height * 0.56;
        spawnBurst(cx, cy, fam.light, 6);
      }

      prevLit[fam.id] = lit;
      prevProgress[fam.id] = pct;
      prevCheer[fam.id] = cheer;
    }

    if (initialized) {
      if (allLitMode && !prevAllLit) {
        playFinaleChime();
        spawnBurst(W * 0.5, H * 0.45, '#fde68a', 70);
      } else if (newlyLitAny) {
        playHeartChime(state.litCount);
      }
    }

    prevAllLit = allLitMode;
    initialized = true;
  }

  createStateClient(renderStage);

  // Real-time live mic volume meters under each family heart
  function renderMeters(levels) {
    for (const fam of FAMILIES) {
      const card = cardEls[fam.id];
      const info = levels[fam.id];
      if (!card || !info) continue;
      const meter = card.querySelector('.stage-meter');
      const fill = card.querySelector('.stage-meter-fill');
      const thresh = card.querySelector('.stage-meter-threshold');
      const label = card.querySelector('.stage-meter-label');
      if (!meter || !fill || !thresh || !label) continue;

      meter.classList.toggle('mic-on', Boolean(info.micOn));
      meter.classList.toggle('above', Boolean(info.micOn && info.above));
      fill.style.width = `${info.micOn ? info.pct : 0}%`;
      thresh.style.left = `${info.thresholdPct}%`;
      label.textContent = !info.micOn
        ? '🎤 等待收音'
        : info.above
        ? '🎶 收音達標中！'
        : '🎤 收音中';
    }
  }
  createLiveMeterChannel(renderMeters);

  // --- Fullscreen & QR Modal ---
  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }
  fsBtn.addEventListener('click', toggleFullscreen);

  function openQrModal() {
    const url = window.SolsticeShared.getElderEntryUrl();
    qrUrlText.textContent = url;
    try {
      qrFrame.innerHTML = window.SimpleQR.toSvg(url, { border: 3 });
    } catch {
      qrFrame.textContent = url;
    }
    qrModal.classList.add('open');
  }
  function closeQrModal() {
    qrModal.classList.remove('open');
  }
  qrBtn.addEventListener('click', openQrModal);
  qrCloseBtn.addEventListener('click', closeQrModal);
  qrModal.addEventListener('click', (e) => {
    if (e.target === qrModal) closeQrModal();
  });

  function triggerStageMist() {
    const shell = document.querySelector('.stage-shell');
    if (shell) {
      shell.style.animation = 'none';
      void shell.offsetWidth;
      shell.style.animation = '';
    }
    if (window.SolsticeMist) {
      window.SolsticeMist.play({
        floatDuration: 2600,
        clearDuration: 5600,
        puffCount: 62,
        veilAlpha: 0.98,
      });
    }
  }
  if (mistBtn) mistBtn.addEventListener('click', triggerStageMist);
  triggerStageMist();

  document.addEventListener('keydown', (e) => {
    if (e.key === 'f' || e.key === 'F') toggleFullscreen();
    if (e.key === 'm' || e.key === 'M') triggerStageMist();
    if (e.key === 'q' || e.key === 'Q') {
      if (qrModal.classList.contains('open')) closeQrModal();
      else openQrModal();
    }
    if (e.key === 'Escape') closeQrModal();
  });

  // Auto-fade controls when mouse is idle
  let idleTimer = null;
  function bumpControls() {
    stageControls.classList.remove('idle');
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => stageControls.classList.add('idle'), 3500);
  }
  document.addEventListener('mousemove', bumpControls);
  document.addEventListener('touchstart', bumpControls);
  bumpControls();
})();
