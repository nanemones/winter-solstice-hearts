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
          (a) => `rgba(226, 236, 252, ${(a * 0.72).toFixed(3)})`,
          (a) => `rgba(176, 196, 232, ${(a * 0.42).toFixed(3)})`
        ),
        cool: createWispSprite(
          (a) => `rgba(196, 212, 242, ${(a * 0.82).toFixed(3)})`,
          (a) => `rgba(130, 152, 200, ${(a * 0.50).toFixed(3)})`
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

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  let activeCancel = null;

  function play(options = {}) {
    if (activeCancel) {
      activeCancel();
      activeCancel = null;
    }

    const reducedMotion =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration = reducedMotion ? 800 : options.duration ?? 6500;
    const puffCount = reducedMotion ? 12 : options.puffCount ?? 58;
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

    // Build layered mist plumes that part outward from center
    const puffs = [];
    for (let i = 0; i < puffCount; i++) {
      const u = Math.random();
      const v = Math.random();
      const x0 = (u * 1.24 - 0.12) * W;
      const y0 = (v * 1.2 - 0.1) * H;
      const dxFromCenter = (x0 - W * 0.5) / (W * 0.5 || 1);
      const dyFromCenter = (y0 - H * 0.5) / (H * 0.5 || 1);
      const distCenter = Math.hypot(dxFromCenter, dyFromCenter);

      // Push left puffs left & right puffs right, gently rising like real mist
      const dirX = dxFromCenter >= 0 ? 1 : -1;
      const driftX = (dirX * (0.24 + Math.random() * 0.36) + dxFromCenter * 0.28) * W;
      const driftY = (-0.05 - Math.random() * 0.15 + dyFromCenter * 0.1) * H;

      const kindRoll = Math.random();
      const sprite =
        kindRoll < 0.28
          ? sp.deep
          : kindRoll < 0.64
          ? sp.cool
          : kindRoll < 0.92
          ? sp.bright
          : sp.gold;

      // Center puffs begin clearing slightly earlier than outer edge puffs, with a brief initial hold
      const delay = Math.min(0.32, 0.06 + distCenter * 0.16 + Math.random() * 0.08);
      puffs.push({
        sprite,
        x0,
        y0,
        driftX,
        driftY,
        baseSize: (0.52 + Math.random() * 0.56) * Math.max(minDim, maxDim * 0.62),
        grow: 1.28 + Math.random() * 0.4,
        rot0: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.45,
        alpha: 0.85 + Math.random() * 0.15,
        delay,
      });
    }

    // Add gentle stage reveal class if present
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
      const rawT = Math.min(1, (now - startTime) / duration);

      ctx.clearRect(0, 0, W, H);

      // 1. Base twilight mist veil fading slowly from center outward
      const veilProgress = easeInOutCubic(Math.min(1, Math.max(0, (rawT - 0.06) / 0.82)));
      const veilAlpha = veilAlphaMax * (1 - veilProgress);
      if (veilAlpha > 0.004) {
        const rg = ctx.createRadialGradient(
          W * 0.5,
          H * 0.48,
          veilProgress * maxDim * 0.18,
          W * 0.5,
          H * 0.48,
          maxDim * 0.88
        );
        rg.addColorStop(0, `rgba(18, 27, 50, ${(veilAlpha * 0.82).toFixed(3)})`);
        rg.addColorStop(0.55, `rgba(16, 24, 46, ${(veilAlpha * 0.95).toFixed(3)})`);
        rg.addColorStop(1, `rgba(7, 11, 24, ${veilAlpha.toFixed(3)})`);
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, W, H);
      }

      // 2. Billowing mist plumes parting outward & lingering softly before dissolving
      for (const p of puffs) {
        const localT = Math.max(0, Math.min(1, (rawT - p.delay) / (1 - p.delay)));
        const moveE = easeInOutCubic(localT);
        // Keep smoke dense during the first 30% of its motion, then smoothly dissipate
        const fadeT = Math.max(0, (localT - 0.18) / 0.82);
        const fadeE = 1 - easeInOutCubic(fadeT);
        const alpha = p.alpha * fadeE;
        if (alpha <= 0.005) continue;

        const x = p.x0 + p.driftX * moveE;
        const y = p.y0 + p.driftY * moveE;
        const size = p.baseSize * (1 + (p.grow - 1) * moveE);
        const rot = p.rot0 + p.rotSpeed * moveE;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(x, y);
        ctx.rotate(rot);
        ctx.drawImage(p.sprite, -size * 0.5, -size * 0.5, size, size);
        ctx.restore();
      }

      if (rawT < 1) {
        rafId = requestAnimationFrame(frame);
      } else {
        cleanup();
      }
    }

    rafId = requestAnimationFrame(frame);
  }

  global.SolsticeMist = { play };
})(window);
