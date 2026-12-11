(function (global) {
  'use strict';

  function createWispSprite(innerRgba, midRgba) {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');

    // Multi-lobe overlapping radial puffs for an organic billowing smoke look
    const lobes = [
      { x: 0.50, y: 0.50, r: 0.46, a: 0.90 },
      { x: 0.34, y: 0.46, r: 0.34, a: 0.65 },
      { x: 0.67, y: 0.47, r: 0.33, a: 0.62 },
      { x: 0.47, y: 0.34, r: 0.30, a: 0.55 },
      { x: 0.56, y: 0.64, r: 0.32, a: 0.50 },
      { x: 0.28, y: 0.60, r: 0.26, a: 0.40 },
      { x: 0.72, y: 0.61, r: 0.25, a: 0.38 },
    ];

    for (const l of lobes) {
      const cx = l.x * size;
      const cy = l.y * size;
      const rad = l.r * size;
      const g = ctx.createRadialGradient(cx, cy, rad * 0.05, cx, cy, rad);
      g.addColorStop(0, innerRgba(l.a));
      g.addColorStop(0.48, midRgba(l.a * 0.52));
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    return c;
  }

  let sprites = null;
  function getSprites() {
    if (!sprites) {
      sprites = {
        bright: createWispSprite(
          (a) => `rgba(226, 236, 252, ${(a * 0.74).toFixed(3)})`,
          (a) => `rgba(176, 196, 232, ${(a * 0.44).toFixed(3)})`
        ),
        cool: createWispSprite(
          (a) => `rgba(196, 212, 242, ${(a * 0.84).toFixed(3)})`,
          (a) => `rgba(130, 152, 200, ${(a * 0.52).toFixed(3)})`
        ),
        deep: createWispSprite(
          (a) => `rgba(16, 26, 54, ${(a * 0.92).toFixed(3)})`,
          (a) => `rgba(10, 16, 36, ${(a * 0.62).toFixed(3)})`
        ),
        gold: createWispSprite(
          (a) => `rgba(252, 224, 155, ${(a * 0.28).toFixed(3)})`,
          (a) => `rgba(245, 185, 95, ${(a * 0.14).toFixed(3)})`
        ),
      };
    }
    return sprites;
  }

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  let activeCancel = null;

  function play(options = {}) {
    if (activeCancel) {
      activeCancel();
      activeCancel = null;
    }

    const reducedMotion =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Phase 1: floating & billowing mist; Phase 2: slow parting & clearing
    const floatDuration = reducedMotion ? 200 : options.floatDuration ?? 2600;
    const clearDuration = reducedMotion ? 600 : options.clearDuration ?? 5600;
    const totalDuration = floatDuration + clearDuration;
    const puffCount = reducedMotion ? 12 : options.puffCount ?? 62;
    const veilAlphaMax = options.veilAlpha ?? 0.98;

    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText =
      'position:fixed;inset:0;width:100%;height:100%;z-index:9999;pointer-events:none;display:block;';
    document.body.appendChild(canvas);

    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    let W = window.innerWidth;
    let H = window.innerHeight;

    function resize() {
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.floor(W * dpr);
      canvas.height = Math.floor(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize);

    const sp = getSprites();
    const minDim = Math.min(W, H);
    const maxDim = Math.max(W, H);

    const puffs = [];
    for (let i = 0; i < puffCount; i++) {
      const u = Math.random();
      const v = Math.random();
      const x0 = (u * 1.28 - 0.14) * W;
      const y0 = (v * 1.22 - 0.11) * H;
      const dxFromCenter = (x0 - W * 0.5) / (W * 0.5 || 1);
      const dyFromCenter = (y0 - H * 0.5) / (H * 0.5 || 1);
      const distCenter = Math.hypot(dxFromCenter, dyFromCenter);

      // Parting vector for Phase 2 (left puffs go left, right puffs go right)
      const dirX = dxFromCenter >= 0 ? 1 : -1;
      const partX = (dirX * (0.26 + Math.random() * 0.36) + dxFromCenter * 0.28) * W;
      const partY = (-0.06 - Math.random() * 0.16 + dyFromCenter * 0.1) * H;

      // Ambient drifting & swirling motion during Phase 1 (and continuing smoothly into Phase 2)
      const breezeDir = Math.random() < 0.72 ? 1 : -1;
      const flowVx = breezeDir * (22 + Math.random() * 38); // px/sec gentle wind drift
      const flowVy = -(4 + Math.random() * 14);             // px/sec slight upward float
      const swayAmpX = 18 + Math.random() * 34;
      const swayAmpY = 10 + Math.random() * 20;
      const swayFreq = 0.75 + Math.random() * 0.9;          // rad/sec
      const swayPhase = Math.random() * Math.PI * 2;

      const kindRoll = Math.random();
      const sprite =
        kindRoll < 0.25
          ? sp.deep
          : kindRoll < 0.62
          ? sp.cool
          : kindRoll < 0.92
          ? sp.bright
          : sp.gold;

      // Center puffs start parting slightly earlier than outer puffs during Phase 2
      const clearDelay = Math.min(0.28, distCenter * 0.16 + Math.random() * 0.08);

      puffs.push({
        sprite,
        x0,
        y0,
        partX,
        partY,
        flowVx,
        flowVy,
        swayAmpX,
        swayAmpY,
        swayFreq,
        swayPhase,
        baseSize: (0.50 + Math.random() * 0.56) * Math.max(minDim, maxDim * 0.62),
        grow: 1.30 + Math.random() * 0.40,
        rot0: Math.random() * Math.PI * 2,
        rotRate: (Math.random() - 0.5) * 0.16, // rad/sec continuous slow swirl
        alpha: 0.84 + Math.random() * 0.16,
        clearDelay,
      });
    }

    document.body.classList.add('mist-revealing');
    let rafId = null;
    let startTime = null;
    let stopped = false;

    function cleanup() {
      if (stopped) return;
      stopped = true;
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      document.body.classList.remove('mist-revealing');
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      if (activeCancel === cleanup) activeCancel = null;
    }
    activeCancel = cleanup;

    function frame(now) {
      if (stopped) return;
      if (startTime === null) startTime = now;
      const elapsedMs = now - startTime;
      const elapsedSec = elapsedMs / 1000;
      const clearT = Math.max(0, Math.min(1, (elapsedMs - floatDuration) / clearDuration));

      ctx.clearRect(0, 0, W, H);

      // 1. Base twilight mist veil: holds dense during Phase 1, then dissolves smoothly in Phase 2
      const veilProgress = easeInOutCubic(Math.min(1, clearT / 0.84));
      const veilAlpha = veilAlphaMax * (1 - veilProgress);
      if (veilAlpha > 0.004) {
        const rg = ctx.createRadialGradient(
          W * 0.5,
          H * 0.48,
          veilProgress * maxDim * 0.2,
          W * 0.5,
          H * 0.48,
          maxDim * 0.9
        );
        rg.addColorStop(0, `rgba(18, 27, 50, ${(veilAlpha * 0.84).toFixed(3)})`);
        rg.addColorStop(0.55, `rgba(16, 24, 46, ${(veilAlpha * 0.96).toFixed(3)})`);
        rg.addColorStop(1, `rgba(7, 11, 24, ${veilAlpha.toFixed(3)})`);
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, W, H);
      }

      // 2. Billowing mist plumes: visibly floating & rolling first, then parting & dissipating
      for (const p of puffs) {
        const localClearT = Math.max(0, Math.min(1, (clearT - p.clearDelay) / (1 - p.clearDelay)));
        const partE = easeInOutCubic(localClearT);

        // Keep full mist opacity throughout Phase 1, then soften & fade during Phase 2
        const fadeT = Math.max(0, (localClearT - 0.14) / 0.86);
        const fadeE = 1 - easeInOutCubic(fadeT);
        // Subtle breathing shimmer while floating
        const breathe = 0.92 + 0.08 * Math.sin(elapsedSec * 1.1 + p.swayPhase);
        const alpha = p.alpha * breathe * fadeE;
        if (alpha <= 0.005) continue;

        const floatX = p.flowVx * elapsedSec + Math.sin(elapsedSec * p.swayFreq + p.swayPhase) * p.swayAmpX;
        const floatY = p.flowVy * elapsedSec + Math.cos(elapsedSec * p.swayFreq * 0.8 + p.swayPhase) * p.swayAmpY;

        const x = p.x0 + floatX + p.partX * partE;
        const y = p.y0 + floatY + p.partY * partE;
        const size = p.baseSize * (1 + 0.04 * Math.sin(elapsedSec * 0.9 + p.swayPhase) + (p.grow - 1) * partE);
        const rot = p.rot0 + p.rotRate * elapsedSec + partE * (p.rotRate >= 0 ? 0.35 : -0.35);

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(x, y);
        ctx.rotate(rot);
        ctx.drawImage(p.sprite, -size * 0.5, -size * 0.5, size, size);
        ctx.restore();
      }

      if (elapsedMs < totalDuration) {
        rafId = requestAnimationFrame(frame);
      } else {
        cleanup();
      }
    }

    rafId = requestAnimationFrame(frame);
  }

  global.SolsticeMist = { play };
})(window);
