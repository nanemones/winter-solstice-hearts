(function (global) {
  'use strict';

  function createWispSprite(innerRgba, midRgba, stretched = false) {
    const w = stretched ? 320 : 256;
    const h = stretched ? 180 : 256;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');

    // Asymmetric multi-lobe puffs with crisp wispy contrast so motion is clearly visible
    const lobes = stretched
      ? [
          { x: 0.28, y: 0.52, r: 0.24, a: 0.85 },
          { x: 0.46, y: 0.44, r: 0.28, a: 0.95 },
          { x: 0.65, y: 0.50, r: 0.25, a: 0.88 },
          { x: 0.80, y: 0.56, r: 0.18, a: 0.60 },
          { x: 0.36, y: 0.62, r: 0.20, a: 0.55 },
          { x: 0.56, y: 0.34, r: 0.19, a: 0.52 },
        ]
      : [
          { x: 0.48, y: 0.50, r: 0.38, a: 0.92 },
          { x: 0.30, y: 0.46, r: 0.27, a: 0.70 },
          { x: 0.68, y: 0.48, r: 0.26, a: 0.68 },
          { x: 0.44, y: 0.32, r: 0.23, a: 0.58 },
          { x: 0.58, y: 0.66, r: 0.24, a: 0.54 },
          { x: 0.24, y: 0.62, r: 0.20, a: 0.42 },
        ];

    for (const l of lobes) {
      const cx = l.x * w;
      const cy = l.y * h;
      const rad = l.r * Math.min(w, h) * (stretched ? 1.45 : 1.0);
      const g = ctx.createRadialGradient(cx, cy, rad * 0.04, cx, cy, rad);
      g.addColorStop(0, innerRgba(l.a));
      g.addColorStop(0.42, midRgba(l.a * 0.5));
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
        deep: createWispSprite(
          (a) => `rgba(14, 23, 48, ${(a * 0.90).toFixed(3)})`,
          (a) => `rgba(9, 15, 34, ${(a * 0.58).toFixed(3)})`,
          false
        ),
        cool: createWispSprite(
          (a) => `rgba(182, 204, 240, ${(a * 0.76).toFixed(3)})`,
          (a) => `rgba(116, 142, 194, ${(a * 0.40).toFixed(3)})`,
          false
        ),
        // High-contrast stretched smoke ribbons that visibly sweep across the screen
        ribbonBright: createWispSprite(
          (a) => `rgba(235, 243, 255, ${(a * 0.68).toFixed(3)})`,
          (a) => `rgba(170, 194, 234, ${(a * 0.30).toFixed(3)})`,
          true
        ),
        ribbonShadow: createWispSprite(
          (a) => `rgba(10, 18, 40, ${(a * 0.72).toFixed(3)})`,
          (a) => `rgba(18, 30, 62, ${(a * 0.34).toFixed(3)})`,
          true
        ),
        gold: createWispSprite(
          (a) => `rgba(253, 226, 158, ${(a * 0.32).toFixed(3)})`,
          (a) => `rgba(245, 185, 95, ${(a * 0.14).toFixed(3)})`,
          true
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

    const floatDuration = reducedMotion ? 200 : options.floatDuration ?? 2600;
    const clearDuration = reducedMotion ? 600 : options.clearDuration ?? 5600;
    const totalDuration = floatDuration + clearDuration;
    const puffCount = reducedMotion ? 12 : options.puffCount ?? 64;
    const veilAlphaMax = options.veilAlpha ?? 0.96;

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

    // Create 2 distinct layers:
    // 1) Base billowing clouds (rolling steadily at ~120-210 px/s)
    // 2) Distinct foreground wispy smoke ribbons (sweeping briskly at ~220-380 px/s so motion is super vivid!)
    const puffs = [];
    for (let i = 0; i < puffCount; i++) {
      const isRibbon = i >= Math.floor(puffCount * 0.45);
      const x0 = (Math.random() * 1.6 - 0.3) * W;
      const y0 = (Math.random() * 1.16 - 0.08) * H;
      const dxFromCenter = (x0 - W * 0.5) / (W * 0.5 || 1);
      const dyFromCenter = (y0 - H * 0.5) / (H * 0.5 || 1);
      const distCenter = Math.hypot(dxFromCenter, dyFromCenter);

      // Parting vector for Phase 2 (center clears outward & upward)
      const dirX = dxFromCenter >= 0 ? 1 : -1;
      const partX = (dirX * (0.28 + Math.random() * 0.38) + dxFromCenter * 0.25) * W;
      const partY = (-0.22 - Math.random() * 0.28 + dyFromCenter * 0.08) * H;

      // Fast, vivid rising smoke from bottom to top with lively lateral eddies
      const windSign = Math.random() < 0.65 ? 1 : -1;
      const flowVx = isRibbon
        ? windSign * (90 + Math.random() * 140)
        : windSign * (55 + Math.random() * 85);
      const flowVy = isRibbon
        ? -(360 + Math.random() * 240) // fast upward rising wisps
        : -(210 + Math.random() * 150); // brisk rising base clouds

      const swayAmpX = isRibbon ? 42 + Math.random() * 48 : 26 + Math.random() * 34;
      const swayAmpY = isRibbon ? 16 + Math.random() * 22 : 12 + Math.random() * 18;
      const swayFreq = isRibbon ? 2.4 + Math.random() * 1.6 : 1.6 + Math.random() * 1.1;
      const swayPhase = Math.random() * Math.PI * 2;

      let sprite;
      if (isRibbon) {
        const r = Math.random();
        sprite = r < 0.58 ? sp.ribbonBright : r < 0.88 ? sp.ribbonShadow : sp.gold;
      } else {
        sprite = Math.random() < 0.42 ? sp.deep : sp.cool;
      }

      const baseW = isRibbon
        ? (0.30 + Math.random() * 0.30) * maxDim
        : (0.40 + Math.random() * 0.36) * Math.max(minDim, maxDim * 0.50);
      const baseH = isRibbon ? baseW * 0.58 : baseW;

      const clearDelay = Math.min(0.28, distCenter * 0.15 + Math.random() * 0.08);

      puffs.push({
        sprite,
        isRibbon,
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
        baseW,
        baseH,
        grow: 1.28 + Math.random() * 0.36,
        // Tilt ribbons diagonally upward so rising motion reads vividly
        rot0: isRibbon ? (Math.PI * 0.5) + (Math.random() - 0.5) * 0.9 : Math.random() * Math.PI * 2,
        rotRate: isRibbon ? (Math.random() - 0.5) * 0.55 : (Math.random() - 0.5) * 0.75,
        alpha: isRibbon ? 0.76 + Math.random() * 0.22 : 0.84 + Math.random() * 0.16,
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

      // 1. Base twilight mist veil: holds dense during Phase 1, dissolves smoothly in Phase 2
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
        rg.addColorStop(0, `rgba(14, 22, 44, ${(veilAlpha * 0.80).toFixed(3)})`);
        rg.addColorStop(0.55, `rgba(12, 20, 42, ${(veilAlpha * 0.94).toFixed(3)})`);
        rg.addColorStop(1, `rgba(7, 11, 24, ${veilAlpha.toFixed(3)})`);
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, W, H);
      }

      // 2. Flowing smoke clouds & brisk rising wispy ribbons
      const wrapSpanX = W * 1.8;
      const wrapMinX = -W * 0.4;
      const wrapSpanY = H * 1.8;
      const wrapMinY = -H * 0.4;
      const floatSec = floatDuration / 1000;
      const wrapCoord = (val, min, span) => ((((val - min) % span) + span) % span) + min;

      for (const p of puffs) {
        const localClearT = Math.max(0, Math.min(1, (clearT - p.clearDelay) / (1 - p.clearDelay)));
        const partE = easeInOutCubic(localClearT);

        const fadeT = Math.max(0, (localClearT - 0.12) / 0.88);
        const fadeE = 1 - easeInOutCubic(fadeT);
        const breathe = 0.86 + 0.14 * Math.sin(elapsedSec * 2.4 + p.swayPhase);
        const alpha = p.alpha * breathe * fadeE;
        if (alpha <= 0.005) continue;

        // Continuous bottom-to-top wrap-around surge during Phase 1, then seamless rise & part in Phase 2
        let baseX;
        let baseY;
        if (elapsedSec <= floatSec) {
          baseX = wrapCoord(p.x0 + p.flowVx * elapsedSec, wrapMinX, wrapSpanX);
          baseY = wrapCoord(p.y0 + p.flowVy * elapsedSec, wrapMinY, wrapSpanY);
        } else {
          const dtAfter = elapsedSec - floatSec;
          const endPhase1X = wrapCoord(p.x0 + p.flowVx * floatSec, wrapMinX, wrapSpanX);
          const endPhase1Y = wrapCoord(p.y0 + p.flowVy * floatSec, wrapMinY, wrapSpanY);
          baseX = endPhase1X + p.flowVx * dtAfter * 0.55;
          baseY = endPhase1Y + p.flowVy * dtAfter * 0.45;
        }

        const swayX = Math.sin(elapsedSec * p.swayFreq + p.swayPhase) * p.swayAmpX;
        const swayY = Math.cos(elapsedSec * p.swayFreq * 0.85 + p.swayPhase) * p.swayAmpY;

        const x = baseX + swayX + p.partX * partE;
        const y = baseY + swayY + p.partY * partE;
        const scale = 1 + 0.06 * Math.sin(elapsedSec * 1.8 + p.swayPhase) + (p.grow - 1) * partE;
        const rot = p.rot0 + p.rotRate * elapsedSec + partE * (p.rotRate >= 0 ? 0.35 : -0.35);

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(x, y);
        ctx.rotate(rot);
        ctx.drawImage(p.sprite, (-p.baseW * scale) * 0.5, (-p.baseH * scale) * 0.5, p.baseW * scale, p.baseH * scale);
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
