(function () {
  'use strict';

  const { FAMILIES, apiPost, createStateClient, formatTime } = window.SolsticeShared;

  const bigProgress = document.getElementById('bigProgress');
  const connDot = document.getElementById('connDot');
  const connText = document.getElementById('connText');
  const familyGrid = document.getElementById('familyGrid');
  const lightAllBtn = document.getElementById('lightAllBtn');
  const resetAllBtn = document.getElementById('resetAllBtn');
  const thresholdSlider = document.getElementById('thresholdSlider');
  const thresholdVal = document.getElementById('thresholdVal');
  const sustainSlider = document.getElementById('sustainSlider');
  const sustainVal = document.getElementById('sustainVal');
  const qrWrap = document.getElementById('qrWrap');
  const qrUrl = document.getElementById('qrUrl');
  const copyUrlBtn = document.getElementById('copyUrlBtn');
  const downloadQrBtn = document.getElementById('downloadQrBtn');

  // Render QR code for the single elder entry URL
  const elderUrl = window.SolsticeShared.getElderEntryUrl();
  qrUrl.textContent = elderUrl;
  let qrSvgMarkup = '';
  try {
    qrSvgMarkup = window.SimpleQR.toSvg(elderUrl, { border: 3 });
    qrWrap.innerHTML = qrSvgMarkup;
  } catch {
    qrWrap.textContent = elderUrl;
  }

  copyUrlBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(elderUrl);
      copyUrlBtn.textContent = '✅ 已複製連結';
      setTimeout(() => (copyUrlBtn.textContent = '📋 複製連結'), 2000);
    } catch {
      window.prompt('請複製以下連結：', elderUrl);
    }
  });

  downloadQrBtn.addEventListener('click', () => {
    if (!qrSvgMarkup) return;
    const blob = new Blob([qrSvgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'heping-winter-solstice-hearts-qr.svg';
    a.click();
    URL.revokeObjectURL(url);
  });

  // Build 4 family control cards
  const cardRefs = {};
  for (const fam of FAMILIES) {
    const card = document.createElement('div');
    card.className = 'fam-card';
    card.style.setProperty('--fam-color', fam.primary);
    card.style.setProperty('--fam-glow', fam.glow);
    card.innerHTML = `
      <div class="fam-top">
        <div class="fam-name-row">
          <span class="fam-icon"><img src="${fam.emblemUrl}" alt="${fam.name}圖騰" /></span>
          <span>${fam.name}</span>
        </div>
        <span class="fam-pill">未點亮</span>
      </div>
      <div class="fam-meta">
        <span class="online-line">0 位長老連線中</span>
        <span class="source-line">等待收音或手動觸發</span>
      </div>
      <button type="button" class="action-btn light-btn">手動點亮</button>
    `;

    const btn = card.querySelector('button');
    btn.addEventListener('click', async () => {
      const isLit = card.classList.contains('lit');
      btn.disabled = true;
      try {
        await apiPost(`/api/family/${fam.id}/${isLit ? 'unlight' : 'light'}`, { source: 'host' });
      } finally {
        btn.disabled = false;
      }
    });

    familyGrid.appendChild(card);
    cardRefs[fam.id] = {
      card,
      pill: card.querySelector('.fam-pill'),
      onlineLine: card.querySelector('.online-line'),
      sourceLine: card.querySelector('.source-line'),
      btn,
    };
  }

  // Global buttons
  lightAllBtn.addEventListener('click', async () => {
    lightAllBtn.disabled = true;
    try {
      await apiPost('/api/light-all');
    } finally {
      lightAllBtn.disabled = false;
    }
  });

  // Two-step confirmation for Reset All so live ceremony isn't accidentally reset
  let resetArmed = false;
  let resetArmTimer = null;

  function disarmReset() {
    resetArmed = false;
    clearTimeout(resetArmTimer);
    resetAllBtn.classList.remove('armed');
    resetAllBtn.textContent = '↺ 重設全部 (0 / 4)';
  }

  resetAllBtn.addEventListener('click', async () => {
    if (!resetArmed) {
      resetArmed = true;
      resetAllBtn.classList.add('armed');
      resetAllBtn.textContent = '⚠️ 再按一次確認重設 (0 / 4)';
      resetArmTimer = setTimeout(disarmReset, 4000);
      return;
    }
    disarmReset();
    resetAllBtn.disabled = true;
    try {
      await apiPost('/api/reset');
    } finally {
      resetAllBtn.disabled = false;
    }
  });

  // Audio config controls
  let configDebounce = null;
  const debounceMs = window.SolsticeShared.IS_STATIC_RELAY ? 450 : 120;
  function pushConfig(thresholdDb, sustainSeconds) {
    clearTimeout(configDebounce);
    configDebounce = setTimeout(() => {
      apiPost('/api/config', { thresholdDb, sustainSeconds }).catch(() => {});
    }, debounceMs);
  }

  thresholdSlider.addEventListener('input', () => {
    const db = Number(thresholdSlider.value);
    thresholdVal.textContent = `${db} dB`;
    pushConfig(db, Number(sustainSlider.value));
  });

  sustainSlider.addEventListener('input', () => {
    const sec = Number(sustainSlider.value);
    sustainVal.textContent = `${sec} 秒`;
    pushConfig(Number(thresholdSlider.value), sec);
  });

  document.querySelectorAll('.preset-btn[data-db]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const db = Number(btn.dataset.db);
      const sec = Number(btn.dataset.sec);
      thresholdSlider.value = String(db);
      sustainSlider.value = String(sec);
      thresholdVal.textContent = `${db} dB`;
      sustainVal.textContent = `${sec} 秒`;
      apiPost('/api/config', { thresholdDb: db, sustainSeconds: sec }).catch(() => {});
    });
  });

  // Sync UI with server state
  function renderHost(state) {
    bigProgress.textContent = `進度 ${state.litCount} / ${state.totalCount}`;

    for (const fam of FAMILIES) {
      const info = state.families[fam.id];
      const online = state.eldersOnline?.[fam.id] || 0;
      const ref = cardRefs[fam.id];

      ref.card.classList.toggle('lit', info.lit);
      ref.pill.textContent = info.lit ? '已點亮 ✨' : '未點亮';
      ref.onlineLine.textContent = `${online} 位長老連線中`;

      if (info.lit) {
        const srcLabel = info.source === 'host' ? '主持人手動點亮' : '長老收音觸發';
        ref.sourceLine.textContent = `${srcLabel}・${formatTime(info.litAt)}`;
        ref.btn.textContent = '熄滅此心';
        ref.btn.className = 'action-btn unlight-btn';
      } else {
        const pct = Math.max(0, Math.min(99, Math.round(Number(info.progress) || 0)));
        ref.sourceLine.textContent = pct > 0 ? `🎶 收音累積中 ${pct}%` : '等待孩子合唱或手動點亮';
        ref.btn.textContent = '手動點亮';
        ref.btn.className = 'action-btn light-btn';
      }
    }

    if (state.config) {
      if (document.activeElement !== thresholdSlider) {
        thresholdSlider.value = String(state.config.thresholdDb);
        thresholdVal.textContent = `${state.config.thresholdDb} dB`;
      }
      if (document.activeElement !== sustainSlider) {
        sustainSlider.value = String(state.config.sustainSeconds);
        sustainVal.textContent = `${state.config.sustainSeconds} 秒`;
      }
    }
  }

  createStateClient(renderHost, (online) => {
    connDot.className = `dot ${online ? 'online' : 'offline'}`;
    connText.textContent = online ? '即時連線中' : '重新連線中…';
  });
})();
