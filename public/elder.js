(function () {
  'use strict';

  const { HEART_PATH, FAMILIES, FAMILY_MAP, apiPost, createStateClient, createLiveMeterChannel } = window.SolsticeShared;
  const liveMeter = createLiveMeterChannel(null);

  // Persistent anonymous client id for online elder count (no PII, no audio)
  const clientId =
    sessionStorage.getItem('solstice_client_id') ||
    (() => {
      const id = 'e_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
      sessionStorage.setItem('solstice_client_id', id);
      return id;
    })();

  // DOM refs
  const httpsWarn = document.getElementById('httpsWarn');
  const hallProgress = document.getElementById('hallProgress');
  const connDot = document.getElementById('connDot');
  const connText = document.getElementById('connText');
  const familyGrid = document.getElementById('familyGrid');
  const selectedHint = document.getElementById('selectedHint');
  const micCard = document.getElementById('micCard');
  const familyBadgeName = document.getElementById('familyBadgeName');
  const heartBox = document.getElementById('heartBox');
  const heartBasePath = document.getElementById('heartBasePath');
  const heartLitPath = document.getElementById('heartLitPath');
  const heartStrokePath = document.getElementById('heartStrokePath');
  const heartClipRect = document.getElementById('heartClipRect');
  const gradStopTop = document.getElementById('gradStopTop');
  const gradStopBot = document.getElementById('gradStopBot');
  const heartPct = document.getElementById('heartPct');
  const statusText = document.getElementById('statusText');
  const statusSub = document.getElementById('statusSub');
  const micToggleBtn = document.getElementById('micToggleBtn');
  const errorMsg = document.getElementById('errorMsg');
  const dbReadout = document.getElementById('dbReadout');
  const meterFill = document.getElementById('meterFill');
  const meterThreshold = document.getElementById('meterThreshold');
  const hostConfigInfo = document.getElementById('hostConfigInfo');
  const localOffsetSlider = document.getElementById('localOffsetSlider');
  const localOffsetVal = document.getElementById('localOffsetVal');

  // Initialize SVG heart paths
  heartBasePath.setAttribute('d', HEART_PATH);
  heartLitPath.setAttribute('d', HEART_PATH);
  heartStrokePath.setAttribute('d', HEART_PATH);

  // Warn if not secure context (iOS/Android require HTTPS for getUserMedia)
  if (!window.isSecureContext) {
    httpsWarn.classList.remove('hidden');
  }

  // App state
  let serverState = null;
  let lastRoundId = null;
  let prevSelectedLit = false;
  let selectedFamilyId = sessionStorage.getItem('solstice_family') || null;
  if (selectedFamilyId && !FAMILY_MAP[selectedFamilyId]) selectedFamilyId = null;

  // Local audio state (never leaves this phone)
  let micActive = false;
  let mediaStream = null;
  let audioCtx = null;
  let analyser = null;
  let timeBufFloat = null;
  let timeBufByte = null;
  let rafId = null;
  let lastTick = 0;
  let smoothedDb = -70;
  let accumulatedSec = 0;
  let triggerInFlight = false;
  let lastReportedPct = 0;
  let lastProgressSentAt = 0;
  let lastCheerSentAt = 0;
  let lastLevelSentAt = 0;
  let wakeLock = null;
  let localSensitivityOffset = Number(localStorage.getItem('solstice_local_offset') || 0);

  localOffsetSlider.value = String(localSensitivityOffset);
  localOffsetVal.textContent = `${localSensitivityOffset > 0 ? '+' : ''}${localSensitivityOffset} dB`;

  localOffsetSlider.addEventListener('input', () => {
    localSensitivityOffset = Number(localOffsetSlider.value);
    localStorage.setItem('solstice_local_offset', String(localSensitivityOffset));
    localOffsetVal.textContent = `${localSensitivityOffset > 0 ? '+' : ''}${localSensitivityOffset} dB`;
    updateThresholdMarker();
  });

  // Render family cards
  const familyButtons = {};
  for (const fam of FAMILIES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'family-btn';
    btn.style.setProperty('--fam-color', fam.primary);
    btn.style.setProperty('--fam-glow', fam.glow);
    btn.innerHTML = `
      <span class="lit-chip">已點亮 ✨</span>
      <span class="emblem-wrap">${fam.emblemSvg}</span>
      <span class="fam-name">${fam.shortName}家族</span>
      <span class="fam-tag">${fam.tagline}</span>
    `;
    btn.addEventListener('click', () => selectFamily(fam.id));
    familyGrid.appendChild(btn);
    familyButtons[fam.id] = btn;
  }

  function getConfig() {
    return serverState?.config || { thresholdDb: -32, sustainSeconds: 3.5 };
  }

  // Positive localSensitivityOffset makes it EASIER to trigger (lowers threshold dB)
  function getEffectiveThresholdDb() {
    return getConfig().thresholdDb - localSensitivityOffset;
  }

  function dbToPercent(db) {
    // Map -65 dB .. -5 dB -> 0% .. 100%
    return Math.max(0, Math.min(100, ((db + 65) / 60) * 100));
  }

  function updateThresholdMarker() {
    const eff = getEffectiveThresholdDb();
    meterThreshold.style.left = `${dbToPercent(eff)}%`;
    const cfg = getConfig();
    hostConfigInfo.textContent = `全場設定：門檻 ${cfg.thresholdDb} dB｜持續 ${cfg.sustainSeconds} 秒`;
    if (!micActive) {
      dbReadout.textContent = `-- dB｜門檻 ${eff} dB`;
    }
  }

  function setHeartFill(ratio, isLit) {
    const clamped = isLit ? 1 : Math.max(0, Math.min(1, ratio));
    const h = 196 * clamped;
    heartClipRect.setAttribute('y', String(196 - h));
    heartClipRect.setAttribute('height', String(h));
    heartPct.textContent = isLit ? '✨' : `${Math.round(clamped * 100)}%`;

    heartBox.classList.toggle('lit', Boolean(isLit));
    heartBox.classList.toggle('charging', !isLit && clamped > 0.05);
  }

  function selectFamily(id) {
    if (!FAMILY_MAP[id]) return;
    if (selectedFamilyId && selectedFamilyId !== id && micActive) {
      liveMeter.publishLevel({ familyId: selectedFamilyId, clientId, pct: 0, thresholdPct: 55, above: false, micOn: false });
    }
    selectedFamilyId = id;
    sessionStorage.setItem('solstice_family', id);
    accumulatedSec = 0;
    triggerInFlight = false;
    lastReportedPct = 0;

    const fam = FAMILY_MAP[id];
    selectedHint.textContent = `已選：${fam.name}`;
    familyBadgeName.innerHTML = `<span class="family-badge-wrap">${fam.emblemSvg}<span>${fam.name}</span></span>`;
    familyBadgeName.style.color = fam.primary;

    heartBox.style.setProperty('--fam-glow', fam.glow);
    gradStopTop.setAttribute('stop-color', fam.light);
    gradStopBot.setAttribute('stop-color', fam.primary);

    for (const f of FAMILIES) {
      familyButtons[f.id].classList.toggle('selected', f.id === id);
    }

    micCard.classList.remove('hidden');
    sendPresence();
    renderState();
  }

  function isSelectedFamilyLit() {
    if (!selectedFamilyId || !serverState) return false;
    return Boolean(serverState.families[selectedFamilyId]?.lit);
  }

  function renderState() {
    if (!serverState) return;

    // Detect host reset -> clear local progress automatically
    if (lastRoundId !== null && serverState.roundId !== lastRoundId) {
      accumulatedSec = 0;
      triggerInFlight = false;
      lastReportedPct = 0;
    }
    lastRoundId = serverState.roundId;

    hallProgress.textContent = `全場 ${serverState.litCount} / ${serverState.totalCount}`;
    hallProgress.classList.toggle('complete', serverState.allLit);

    for (const fam of FAMILIES) {
      const lit = Boolean(serverState.families[fam.id]?.lit);
      familyButtons[fam.id].classList.toggle('is-lit', lit);
    }

    updateThresholdMarker();

    if (!selectedFamilyId) return;
    const fam = FAMILY_MAP[selectedFamilyId];
    const lit = isSelectedFamilyLit();

    // Also reset local progress if host manually unlit this specific family
    if (prevSelectedLit && !lit) {
      accumulatedSec = 0;
      triggerInFlight = false;
      lastReportedPct = 0;
    }
    prevSelectedLit = lit;

    if (lit) {
      setHeartFill(1, true);
      statusText.textContent = `✨ ${fam.name}的愛心已點亮！`;
      statusText.style.color = '#fcd34d';
      statusSub.textContent = serverState.allLit
        ? '🎉 四大家族已全數點亮 (4 / 4)！'
        : `目前全場進度 ${serverState.litCount} / 4，等待其他家族點亮`;
    } else {
      statusText.style.color = '';
      const cfg = getConfig();
      const ratio = accumulatedSec / cfg.sustainSeconds;
      setHeartFill(ratio, false);
      if (!micActive) {
        statusText.textContent = '請點擊下方按鈕開啟麥克風';
        statusSub.textContent = `孩子以平常音量一起清唱約 ${cfg.sustainSeconds} 秒即可亮心`;
      } else if (accumulatedSec > 0.15) {
        statusText.textContent = `🎶 收到歌聲！持續清唱中 ${accumulatedSec.toFixed(1)} / ${cfg.sustainSeconds} 秒`;
        statusSub.textContent = '太棒了，繼續保持平常音量清唱！';
      } else {
        statusText.textContent = '🎤 麥克風收音中，等待孩子清唱…';
        statusSub.textContent = `需持續高於門檻 ${cfg.sustainSeconds} 秒`;
      }
    }
  }

  function showError(msg) {
    if (!msg) {
      errorMsg.style.display = 'none';
      errorMsg.textContent = '';
    } else {
      errorMsg.style.display = 'block';
      errorMsg.textContent = msg;
    }
  }

  async function requestWakeLock() {
    try {
      if ('wakeLock' in navigator && !wakeLock) {
        wakeLock = await navigator.wakeLock.request('screen');
        wakeLock.addEventListener('release', () => {
          wakeLock = null;
        });
      }
    } catch {
      // Wake Lock not supported or denied; safe to ignore
    }
  }

  async function releaseWakeLock() {
    try {
      if (wakeLock) {
        await wakeLock.release();
        wakeLock = null;
      }
    } catch {}
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && micActive) {
      requestWakeLock();
      if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
    }
  });

  async function startMic() {
    showError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showError('此瀏覽器不支援麥克風存取，請使用 iOS Safari 或 Android Chrome 並透過 HTTPS 開啟。');
      return;
    }

    try {
      // Create & unlock AudioContext inside user gesture for iOS Safari
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!audioCtx) {
        audioCtx = new AudioCtx();
      }
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }

      // Disable noiseSuppression/autoGainControl so choral singing isn't suppressed as noise
      try {
        mediaStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
          },
          video: false,
        });
      } catch {
        mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      }

      const source = audioCtx.createMediaStreamSource(mediaStream);
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.2;
      source.connect(analyser);

      timeBufFloat = typeof analyser.getFloatTimeDomainData === 'function' ? new Float32Array(analyser.fftSize) : null;
      timeBufByte = new Uint8Array(analyser.fftSize);

      micActive = true;
      lastTick = performance.now();
      micToggleBtn.classList.add('active');
      micToggleBtn.textContent = '🛑 暫停麥克風收音';
      requestWakeLock();
      renderState();
      tickAudio();
    } catch (err) {
      stopMic();
      if (err && (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')) {
        showError('未取得麥克風權限。請在瀏覽器網址列或手機設定中允許麥克風存取後再試一次。');
      } else {
        showError(`無法開啟麥克風：${err?.message || err}`);
      }
    }
  }

  // Send clean discrete milestone signals (20% -> 40% -> 60% -> 80%) so stage heart lights up step-by-step
  function maybeReportProgress(ratio) {
    if (!selectedFamilyId || isSelectedFamilyLit()) return;
    const rawPct = Math.round(ratio * 100);
    const milestone = Math.min(80, Math.floor(rawPct / 20) * 20);
    if (milestone <= 0 || milestone <= lastReportedPct) return;

    lastReportedPct = milestone;
    lastProgressSentAt = performance.now();
    apiPost(`/api/family/${selectedFamilyId}/progress`, { clientId, progress: milestone }).catch(() => {});
  }

  function stopMic() {
    micActive = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (mediaStream) {
      mediaStream.getTracks().forEach((t) => t.stop());
      mediaStream = null;
    }
    analyser = null;
    accumulatedSec = 0;
    if (selectedFamilyId) {
      liveMeter.publishLevel({ familyId: selectedFamilyId, clientId, pct: 0, thresholdPct: 55, above: false, micOn: false });
    }
    releaseWakeLock();
    micToggleBtn.classList.remove('active');
    micToggleBtn.textContent = '🎤 開啟手機麥克風';
    meterFill.style.width = '0%';
    updateThresholdMarker();
    renderState();
  }

  function readCurrentDb() {
    if (!analyser) return -100;
    let sumSq = 0;
    if (timeBufFloat) {
      analyser.getFloatTimeDomainData(timeBufFloat);
      for (let i = 0; i < timeBufFloat.length; i++) {
        const v = timeBufFloat[i];
        sumSq += v * v;
      }
      const rms = Math.sqrt(sumSq / timeBufFloat.length);
      return rms > 1e-6 ? 20 * Math.log10(rms) : -100;
    } else {
      analyser.getByteTimeDomainData(timeBufByte);
      for (let i = 0; i < timeBufByte.length; i++) {
        const v = (timeBufByte[i] - 128) / 128;
        sumSq += v * v;
      }
      const rms = Math.sqrt(sumSq / timeBufByte.length);
      return rms > 1e-6 ? 20 * Math.log10(rms) : -100;
    }
  }

  async function triggerFamilyLit() {
    if (!selectedFamilyId || triggerInFlight) return;
    triggerInFlight = true;
    // Wait at least 1.6s after lighting up before sending the first post-lit cheer
    lastCheerSentAt = performance.now();
    try {
      if (navigator.vibrate) navigator.vibrate([100, 60, 180]);
      const updated = await apiPost(`/api/family/${selectedFamilyId}/light`, { source: 'elder' });
      serverState = updated;
      renderState();
    } catch {
      triggerInFlight = false;
    }
  }

  function tickAudio() {
    if (!micActive) return;
    const now = performance.now();
    const dt = Math.min(0.1, (now - lastTick) / 1000);
    lastTick = now;

    const rawDb = readCurrentDb();
    smoothedDb = smoothedDb * 0.72 + rawDb * 0.28;

    const effThreshold = getEffectiveThresholdDb();
    const pct = dbToPercent(smoothedDb);
    meterFill.style.width = `${pct.toFixed(1)}%`;
    dbReadout.textContent = `${Math.round(smoothedDb)} dB｜門檻 ${effThreshold} dB`;

    // Publish lightweight real-time loudness (0..100, zero audio) for stage heart meter
    if (selectedFamilyId && now - lastLevelSentAt >= 200) {
      lastLevelSentAt = now;
      liveMeter.publishLevel({
        familyId: selectedFamilyId,
        clientId,
        pct: Math.round(pct),
        thresholdPct: Math.round(dbToPercent(effThreshold)),
        above: smoothedDb >= effThreshold,
        micOn: true,
      });
    }

    if (selectedFamilyId && !isSelectedFamilyLit()) {
      const cfg = getConfig();
      if (smoothedDb >= effThreshold) {
        accumulatedSec = Math.min(cfg.sustainSeconds, accumulatedSec + dt);
      } else {
        // Gentle decay so breathing pauses between phrases don't wipe progress
        accumulatedSec = Math.max(0, accumulatedSec - dt * 0.35);
      }

      const ratio = accumulatedSec / cfg.sustainSeconds;
      setHeartFill(ratio, false);
      maybeReportProgress(ratio);

      if (accumulatedSec > 0.15) {
        statusText.textContent = `🎶 收到歌聲！持續清唱中 ${accumulatedSec.toFixed(1)} / ${cfg.sustainSeconds} 秒`;
        statusSub.textContent = '太棒了，繼續保持平常音量清唱！';
      } else {
        statusText.textContent = '🎤 麥克風收音中，等待孩子清唱…';
        statusSub.textContent = `需持續高於門檻 ${cfg.sustainSeconds} 秒`;
      }

      if (accumulatedSec >= cfg.sustainSeconds && !triggerInFlight) {
        triggerFamilyLit();
      }
    } else if (selectedFamilyId && isSelectedFamilyLit()) {
      // Family is already lit: continued singing/cheering pops floating mini-hearts on stage!
      const cheerCooldownMs = window.SolsticeShared.IS_STATIC_RELAY ? 1800 : 750;
      if (smoothedDb >= effThreshold && now - lastCheerSentAt >= cheerCooldownMs) {
        lastCheerSentAt = now;
        apiPost(`/api/family/${selectedFamilyId}/cheer`, { clientId }).catch(() => {});
        const fam = FAMILY_MAP[selectedFamilyId];
        statusText.textContent = `💕 ${fam.name}歌聲持續湧現，小愛心飛出來囉！`;
      }
    }

    rafId = requestAnimationFrame(tickAudio);
  }

  micToggleBtn.addEventListener('click', () => {
    if (micActive) stopMic();
    else startMic();
  });

  // Presence heartbeat (only familyId + anonymous clientId, zero audio)
  function sendPresence() {
    if (!selectedFamilyId) return;
    apiPost('/api/presence', { clientId, familyId: selectedFamilyId }).catch(() => {});
  }
  setInterval(sendPresence, 15_000);

  // Connect real-time state stream
  createStateClient(
    (state) => {
      serverState = state;
      renderState();
    },
    (online) => {
      connDot.className = `dot ${online ? 'online' : 'offline'}`;
      connText.textContent = online ? '即時連線中' : '重新連線中…';
    }
  );

  // Restore previous family choice if present
  if (selectedFamilyId) {
    selectFamily(selectedFamilyId);
  }
})();
