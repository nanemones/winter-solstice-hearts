(function (global) {
  'use strict';

  const HEART_PATH =
    'M100 178 C95 174 22 126 16 74 C12 42 36 18 65 18 C82 18 94 28 100 42 C106 28 118 18 135 18 C164 18 188 42 184 74 C178 126 105 174 100 178 Z';

  function svgDataUri(svg) {
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function makeBannerSvgMarkup({ id, bg, accent, textColor, title, artwork }) {
    const clipId = `bannerClip_${id}_${Math.random().toString(36).slice(2, 6)}`;
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 320" role="img" aria-label="${title}圖騰">` +
        `<defs><clipPath id="${clipId}"><path d="M2,2 H238 V240 L120,317 L2,240 Z"/></clipPath></defs>` +
        `<g clip-path="url(#${clipId})">` +
        `<rect width="240" height="320" fill="${bg}"/>` +
        `<rect x="0" y="0" width="240" height="22" fill="${accent}"/>` +
        `<line x1="0" y1="22" x2="240" y2="22" stroke="#111" stroke-width="2"/>` +
        `<text x="120" y="64" text-anchor="middle" font-family="Chiron GoRound TC, Huninn, Hiragino Maru Gothic ProN, PingFang TC, sans-serif" font-size="25" font-weight="700" letter-spacing="8" fill="${textColor}">${title}</text>` +
        artwork +
        `<polyline points="0,224 120,302 240,224" fill="none" stroke="${accent}" stroke-width="8"/>` +
        `<polyline points="0,237 120,315 240,237" fill="none" stroke="${accent}" stroke-width="8"/>` +
        `</g>` +
        `<path d="M2,2 H238 V240 L120,317 L2,240 Z" fill="none" stroke="#111" stroke-width="2.5"/>` +
      `</svg>`
    );
  }

  const EARTH_BANNER_SVG = makeBannerSvgMarkup({
    id: 'earth',
    bg: '#ffff00',
    accent: '#ff0000',
    textColor: '#111111',
    title: '大地家族',
    artwork:
      `<polygon points="120,86 158,155 82,155" fill="#e2efda"/>` +
      `<polygon points="82,155 158,155 178,191 62,191" fill="#a9d18e"/>` +
      `<polygon points="62,191 178,191 198,226 42,226" fill="#385723"/>` +
      `<line x1="80" y1="155" x2="198" y2="226" stroke="#ffffff" stroke-width="6" stroke-linecap="round"/>` +
      `<line x1="159" y1="155" x2="138" y2="191" stroke="#ffffff" stroke-width="6" stroke-linecap="round"/>`,
  });

  const OCEAN_BANNER_SVG = makeBannerSvgMarkup({
    id: 'ocean',
    bg: '#548235',
    accent: '#1f4e79',
    textColor: '#ffffff',
    title: '海洋家族',
    artwork:
      `<circle cx="120" cy="168" r="67" fill="#002060"/>` +
      `<circle cx="127" cy="168" r="60" fill="#ffffff"/>` +
      `<circle cx="133" cy="168" r="54" fill="#2f5597"/>` +
      `<circle cx="139" cy="168" r="48" fill="#ffffff"/>` +
      `<circle cx="145" cy="168" r="42" fill="#8faadc"/>` +
      `<circle cx="150" cy="168" r="37" fill="#ffffff"/>`,
  });

  const SKY_BANNER_SVG = makeBannerSvgMarkup({
    id: 'sky',
    bg: '#2f5597',
    accent: '#ffff00',
    textColor: '#ffffff',
    title: '天空家族',
    artwork:
      `<circle cx="162" cy="154" r="48" fill="#ffc000"/>` +
      `<circle cx="162" cy="154" r="41" fill="none" stroke="#2f5597" stroke-width="3.5"/>` +
      `<circle cx="106" cy="156" r="54" fill="#ffffff"/>` +
      `<circle cx="66" cy="196" r="41" fill="#ffffff"/>` +
      `<circle cx="174" cy="196" r="41" fill="#ffffff"/>` +
      `<rect x="66" y="182" width="108" height="55" fill="#ffffff"/>`,
  });

  const TREEHOUSE_BANNER_SVG = makeBannerSvgMarkup({
    id: 'treehouse',
    bg: '#ff0000',
    accent: '#548235',
    textColor: '#111111',
    title: '樹居家族',
    artwork:
      `<polygon points="103,189 137,189 155,224 85,224" fill="#c55a11"/>` +
      `<rect x="70" y="88" width="100" height="101" fill="#e2f0d9" stroke="#548235" stroke-width="1.5"/>` +
      `<rect x="87" y="105" width="66" height="67" fill="#548235"/>` +
      `<rect x="104" y="122" width="32" height="33" fill="#385723"/>`,
  });

  const EARTH_BANNER = svgDataUri(EARTH_BANNER_SVG);
  const OCEAN_BANNER = svgDataUri(OCEAN_BANNER_SVG);
  const SKY_BANNER = svgDataUri(SKY_BANNER_SVG);
  const TREEHOUSE_BANNER = svgDataUri(TREEHOUSE_BANNER_SVG);

  const FAMILIES = [
    {
      id: 'earth',
      name: '大地家族',
      shortName: '大地',
      tagline: '厚實溫暖・承載萬物',
      primary: '#facc15',
      secondary: '#ca8a04',
      light: '#fef9c3',
      glow: 'rgba(250, 204, 21, 0.72)',
      emblemUrl: EARTH_BANNER,
      emblemSvg: EARTH_BANNER_SVG,
      iconSvg:
        '<svg viewBox="0 0 64 64" fill="none" aria-hidden="true"><polygon points="32,8 56,54 8,54" fill="currentColor" opacity="0.28"/><polygon points="32,8 44,31 20,31" fill="currentColor" opacity="0.9"/><polygon points="20,31 44,31 50,43 14,43" fill="currentColor" opacity="0.65"/><polygon points="14,43 50,43 56,54 8,54" fill="currentColor" opacity="0.42"/><path d="M20 31 L56 54 M44 31 L36 43" stroke="#ffffff" stroke-width="3.2" stroke-linecap="round"/></svg>',
    },
    {
      id: 'ocean',
      name: '海洋家族',
      shortName: '海洋',
      tagline: '清澈遼闊・擁抱彼此',
      primary: '#65a30d',
      secondary: '#3f6212',
      light: '#d9f99d',
      glow: 'rgba(101, 163, 13, 0.72)',
      emblemUrl: OCEAN_BANNER,
      emblemSvg: OCEAN_BANNER_SVG,
      iconSvg:
        '<svg viewBox="0 0 64 64" fill="none" aria-hidden="true"><circle cx="32" cy="32" r="24" fill="#0f2b66"/><circle cx="34.5" cy="32" r="20.5" fill="#ffffff"/><circle cx="36.5" cy="32" r="17" fill="#2f5597"/><circle cx="38.5" cy="32" r="14" fill="#ffffff"/><circle cx="40" cy="32" r="11.5" fill="#8faadc"/><circle cx="41.5" cy="32" r="9.2" fill="#ffffff"/></svg>',
    },
    {
      id: 'sky',
      name: '天空家族',
      shortName: '天空',
      tagline: '自由閃耀・星光引路',
      primary: '#3b82f6',
      secondary: '#1d4ed8',
      light: '#bfdbfe',
      glow: 'rgba(59, 130, 246, 0.72)',
      emblemUrl: SKY_BANNER,
      emblemSvg: SKY_BANNER_SVG,
      iconSvg:
        '<svg viewBox="0 0 64 64" fill="none" aria-hidden="true"><circle cx="42" cy="27" r="12" fill="#facc15"/><circle cx="42" cy="27" r="9.5" fill="none" stroke="#1e3a8a" stroke-width="1.6"/><path d="M20 48h26a10 10 0 0 0 1-19.95A13 13 0 0 0 21.5 29 9.5 9.5 0 0 0 20 48Z" fill="#ffffff"/></svg>',
    },
    {
      id: 'treehouse',
      name: '樹居家族',
      shortName: '樹居',
      tagline: '生生不息・茁壯成長',
      primary: '#ef4444',
      secondary: '#b91c1c',
      light: '#fecaca',
      glow: 'rgba(239, 68, 68, 0.72)',
      emblemUrl: TREEHOUSE_BANNER,
      emblemSvg: TREEHOUSE_BANNER_SVG,
      iconSvg:
        '<svg viewBox="0 0 64 64" fill="none" aria-hidden="true"><polygon points="27,42 37,42 43,56 21,56" fill="#c25e1a"/><rect x="16" y="10" width="32" height="32" fill="#e2f0d9"/><rect x="21.5" y="15.5" width="21" height="21" fill="#548235"/><rect x="27" y="21" width="10" height="10" fill="#385723"/></svg>',
    },
  ];

  const FAMILY_IDS = FAMILIES.map((f) => f.id);
  const FAMILY_MAP = Object.fromEntries(FAMILIES.map((f) => [f.id, f]));

  // Detect static hosting (GitHub Pages) vs Node/Bun backend server
  const params = new URLSearchParams(window.location.search);
  const IS_STATIC_RELAY =
    window.location.hostname.endsWith('github.io') ||
    params.get('mode') === 'static';

  const RELAY_ROOM = (params.get('room') || 'heping-ws2026-hearts-9872b289').replace(/[^a-zA-Z0-9_-]/g, '');

  function getElderEntryUrl() {
    const u = new URL('./', window.location.href);
    u.search = params.get('room') ? `?room=${encodeURIComponent(RELAY_ROOM)}` : '';
    u.hash = '';
    return u.href;
  }

  // --- Minimal Zero-Dependency MQTT 3.1.1 over WSS Client (Unlimited, <50ms, Retained State) ---
  function encodeVarLen(len) {
    const out = [];
    let x = len;
    do {
      let d = x & 0x7f;
      x >>>= 7;
      if (x > 0) d |= 0x80;
      out.push(d);
    } while (x > 0);
    return out;
  }

  function encodeMqttStr(str) {
    const b = new TextEncoder().encode(str);
    const out = new Uint8Array(2 + b.length);
    out[0] = (b.length >>> 8) & 0xff;
    out[1] = b.length & 0xff;
    out.set(b, 2);
    return out;
  }

  const MQTT_URL = 'wss://broker.emqx.io:8084/mqtt';
  const TOPIC_EVENTS = `heping-ws2026/${RELAY_ROOM}/events`;
  const TOPIC_STATE = `heping-ws2026/${RELAY_ROOM}/state`;
  const TOPIC_METER = `heping-ws2026/${RELAY_ROOM}/meter`;

  const mqttBus = (() => {
    let ws = null;
    let ready = false;
    let started = false;
    let pingTimer = null;
    let reconnectTimer = null;
    let subId = 1;
    const subscribedTopics = new Set();
    const topicHandlers = new Map(); // topic -> Set(fn)
    const connHandlers = new Set();
    const outQueue = []; // { topic, payloadStr, retain }

    function notifyConn(val) {
      for (const fn of connHandlers) {
        try { fn(val); } catch {}
      }
    }

    function sendPacket(pkt) {
      if (ws && ws.readyState === WebSocket.OPEN) {
        try { ws.send(pkt); } catch {}
      }
    }

    function sendConnect() {
      const cid = encodeMqttStr('hp_' + Math.random().toString(36).slice(2, 10));
      const vh = [0x00, 0x04, 0x4d, 0x51, 0x54, 0x54, 0x04, 0x02, 0x00, 0x3c];
      const rem = encodeVarLen(vh.length + cid.length);
      const pkt = new Uint8Array(1 + rem.length + vh.length + cid.length);
      let o = 0;
      pkt[o++] = 0x10;
      pkt.set(rem, o); o += rem.length;
      pkt.set(vh, o); o += vh.length;
      pkt.set(cid, o);
      sendPacket(pkt);
    }

    function sendSubscribe(topic) {
      const topicBuf = encodeMqttStr(topic);
      const bodyLen = 2 + topicBuf.length + 1;
      const rem = encodeVarLen(bodyLen);
      const pkt = new Uint8Array(1 + rem.length + bodyLen);
      const id = subId++;
      let o = 0;
      pkt[o++] = 0x82;
      pkt.set(rem, o); o += rem.length;
      pkt[o++] = (id >>> 8) & 0xff;
      pkt[o++] = id & 0xff;
      pkt.set(topicBuf, o); o += topicBuf.length;
      pkt[o] = 0x00;
      sendPacket(pkt);
    }

    function sendPublishNow(topic, payloadStr, retain) {
      const topicBuf = encodeMqttStr(topic);
      const payloadBuf = new TextEncoder().encode(payloadStr);
      const rem = encodeVarLen(topicBuf.length + payloadBuf.length);
      const pkt = new Uint8Array(1 + rem.length + topicBuf.length + payloadBuf.length);
      let o = 0;
      pkt[o++] = retain ? 0x31 : 0x30; // QoS 0, optional RETAIN=1
      pkt.set(rem, o); o += rem.length;
      pkt.set(topicBuf, o); o += topicBuf.length;
      pkt.set(payloadBuf, o);
      sendPacket(pkt);
    }

    function handleBytes(buf) {
      const b = new Uint8Array(buf);
      let idx = 0;
      while (idx < b.length) {
        const type = b[idx] >>> 4;
        let mult = 1;
        let remLen = 0;
        let pos = idx + 1;
        while (pos < b.length) {
          const byte = b[pos++];
          remLen += (byte & 0x7f) * mult;
          if ((byte & 0x80) === 0) break;
          mult *= 128;
        }
        const pktEnd = pos + remLen;
        if (pktEnd > b.length) break;

        if (type === 2) {
          // CONNACK
          ready = true;
          notifyConn(true);
          for (const t of subscribedTopics) sendSubscribe(t);
          while (outQueue.length > 0) {
            const item = outQueue.shift();
            sendPublishNow(item.topic, item.payloadStr, item.retain);
          }
        } else if (type === 3) {
          // PUBLISH
          const tLen = (b[pos] << 8) | b[pos + 1];
          const topic = new TextDecoder().decode(b.subarray(pos + 2, pos + 2 + tLen));
          const qos = (b[idx] >>> 1) & 0x03;
          const payloadStart = pos + 2 + tLen + (qos > 0 ? 2 : 0);
          if (payloadStart <= pktEnd) {
            const txt = new TextDecoder().decode(b.subarray(payloadStart, pktEnd));
            const handlers = topicHandlers.get(topic);
            if (handlers) {
              for (const fn of handlers) {
                try { fn(txt); } catch {}
              }
            }
          }
        }
        idx = pktEnd;
      }
    }

    function connect() {
      ready = false;
      try {
        ws = new WebSocket(MQTT_URL, 'mqtt');
        ws.binaryType = 'arraybuffer';
      } catch {
        reconnectTimer = setTimeout(connect, 2500);
        return;
      }
      ws.onopen = () => sendConnect();
      ws.onmessage = (e) => {
        if (e.data instanceof ArrayBuffer) handleBytes(e.data);
      };
      ws.onclose = () => {
        ready = false;
        notifyConn(false);
        clearTimeout(reconnectTimer);
        reconnectTimer = setTimeout(connect, 2000);
      };
      ws.onerror = () => {
        try { ws.close(); } catch {}
      };
    }

    function ensureStarted() {
      if (started) return;
      started = true;
      connect();
      pingTimer = setInterval(() => {
        if (ws && ready && ws.readyState === WebSocket.OPEN) {
          sendPacket(new Uint8Array([0xc0, 0x00]));
        }
      }, 25_000);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && (!ws || ws.readyState !== WebSocket.OPEN)) {
          clearTimeout(reconnectTimer);
          connect();
        }
      });
    }

    return {
      subscribe(topic, handler) {
        ensureStarted();
        if (!topicHandlers.has(topic)) topicHandlers.set(topic, new Set());
        topicHandlers.get(topic).add(handler);
        if (!subscribedTopics.has(topic)) {
          subscribedTopics.add(topic);
          if (ready) sendSubscribe(topic);
        }
      },
      publish(topic, obj, retain = false) {
        ensureStarted();
        const payloadStr = JSON.stringify(obj);
        if (ready && ws && ws.readyState === WebSocket.OPEN) {
          sendPublishNow(topic, payloadStr, retain);
        } else if (topic !== TOPIC_METER) {
          // Queue durable state/event messages until connected (drop only ephemeral meters)
          outQueue.push({ topic, payloadStr, retain });
          if (outQueue.length > 30) outQueue.shift();
        }
      },
      onConnection(fn) {
        ensureStarted();
        connHandlers.add(fn);
        fn(ready);
        return () => connHandlers.delete(fn);
      },
    };
  })();

  // --- Static Relay State Engine (over MQTT-over-WSS, zero audio ever transmitted) ---
  const relayState = {
    roundId: 1,
    families: {
      earth: { lit: false, litAt: null, source: null, progress: 0, cheerCount: 0 },
      ocean: { lit: false, litAt: null, source: null, progress: 0, cheerCount: 0 },
      sky: { lit: false, litAt: null, source: null, progress: 0, cheerCount: 0 },
      treehouse: { lit: false, litAt: null, source: null, progress: 0, cheerCount: 0 },
    },
    config: { thresholdDb: -32, sustainSeconds: 3.5 },
    updatedAt: 0,
  };
  const relayPresence = new Map(); // clientId -> { familyId, ts }
  const seenEventIds = new Set();
  const relayListeners = new Set();
  let relaySubscribed = false;

  function getRelayPublicState() {
    const now = Date.now();
    const eldersOnline = { earth: 0, ocean: 0, sky: 0, treehouse: 0 };
    for (const [cid, info] of relayPresence.entries()) {
      if (now - info.ts > 45_000) {
        relayPresence.delete(cid);
      } else if (eldersOnline[info.familyId] !== undefined) {
        eldersOnline[info.familyId] += 1;
      }
    }
    const litCount = FAMILY_IDS.reduce((acc, id) => acc + (relayState.families[id].lit ? 1 : 0), 0);
    return {
      roundId: relayState.roundId,
      litCount,
      totalCount: FAMILY_IDS.length,
      allLit: litCount === FAMILY_IDS.length,
      families: {
        earth: { ...relayState.families.earth, progress: relayState.families.earth.lit ? 100 : relayState.families.earth.progress },
        ocean: { ...relayState.families.ocean, progress: relayState.families.ocean.lit ? 100 : relayState.families.ocean.progress },
        sky: { ...relayState.families.sky, progress: relayState.families.sky.lit ? 100 : relayState.families.sky.progress },
        treehouse: { ...relayState.families.treehouse, progress: relayState.families.treehouse.lit ? 100 : relayState.families.treehouse.progress },
      },
      config: { ...relayState.config },
      eldersOnline,
      updatedAt: relayState.updatedAt,
    };
  }

  function getRetainedSnapshotPayload() {
    const fams = {};
    for (const id of FAMILY_IDS) {
      const f = relayState.families[id];
      fams[id] = { lit: f.lit, litAt: f.litAt, source: f.source, progress: f.lit ? 100 : f.progress };
    }
    return {
      roundId: relayState.roundId,
      families: fams,
      config: { ...relayState.config },
      updatedAt: relayState.updatedAt,
    };
  }

  function notifyRelayListeners() {
    const snap = getRelayPublicState();
    for (const fn of relayListeners) {
      try { fn(snap); } catch {}
    }
  }

  function mergeRetainedSnapshot(snap) {
    if (!snap || typeof snap !== 'object' || !snap.families) return;
    const incomingRound = Number(snap.roundId) || 1;
    const incomingUpdated = Number(snap.updatedAt) || 0;
    if (
      incomingRound > relayState.roundId ||
      (incomingRound === relayState.roundId && incomingUpdated > relayState.updatedAt)
    ) {
      relayState.roundId = incomingRound;
      for (const id of FAMILY_IDS) {
        const inc = snap.families[id];
        if (!inc) continue;
        const prevCheer = relayState.families[id].cheerCount || 0;
        relayState.families[id] = {
          lit: Boolean(inc.lit),
          litAt: inc.litAt || null,
          source: inc.source || null,
          progress: inc.lit ? 100 : Math.max(0, Math.min(95, Number(inc.progress) || 0)),
          cheerCount: inc.lit ? prevCheer : 0,
        };
      }
      if (snap.config) {
        if (typeof snap.config.thresholdDb === 'number') relayState.config.thresholdDb = snap.config.thresholdDb;
        if (typeof snap.config.sustainSeconds === 'number') relayState.config.sustainSeconds = snap.config.sustainSeconds;
      }
      relayState.updatedAt = incomingUpdated;
      notifyRelayListeners();
    }
  }

  function applyRelayEvent(evt) {
    if (!evt || typeof evt !== 'object') return false;
    if (evt.id && seenEventIds.has(evt.id)) return false;
    if (evt.id) seenEventIds.add(evt.id);

    const ts = Number(evt.ts) || Date.now();
    let durableChanged = false;

    switch (evt.type) {
      case 'light': {
        const fam = relayState.families[evt.familyId];
        if (fam && !fam.lit) {
          fam.lit = true;
          fam.litAt = ts;
          fam.source = evt.source === 'host' ? 'host' : 'elder';
          fam.progress = 100;
          relayState.updatedAt = Math.max(relayState.updatedAt + 1, ts);
          durableChanged = true;
        }
        break;
      }
      case 'unlight': {
        const fam = relayState.families[evt.familyId];
        if (fam) {
          fam.lit = false;
          fam.litAt = null;
          fam.source = null;
          fam.progress = 0;
          fam.cheerCount = 0;
          relayState.updatedAt = Math.max(relayState.updatedAt + 1, ts);
          durableChanged = true;
        }
        break;
      }
      case 'light-all': {
        for (const id of FAMILY_IDS) {
          if (!relayState.families[id].lit) {
            relayState.families[id] = { lit: true, litAt: ts, source: 'host', progress: 100, cheerCount: 0 };
          }
        }
        relayState.updatedAt = Math.max(relayState.updatedAt + 1, ts);
        durableChanged = true;
        break;
      }
      case 'reset': {
        relayState.roundId += 1;
        for (const id of FAMILY_IDS) {
          relayState.families[id] = { lit: false, litAt: null, source: null, progress: 0, cheerCount: 0 };
        }
        relayState.updatedAt = Math.max(relayState.updatedAt + 1, ts);
        durableChanged = true;
        break;
      }
      case 'progress': {
        const fam = relayState.families[evt.familyId];
        if (fam && !fam.lit) {
          const pct = Math.max(0, Math.min(95, Math.round(Number(evt.progress) || 0)));
          if (pct > fam.progress) {
            fam.progress = pct;
            relayState.updatedAt = Math.max(relayState.updatedAt + 1, ts);
            durableChanged = true;
          }
        }
        break;
      }
      case 'cheer': {
        const fam = relayState.families[evt.familyId];
        if (fam && fam.lit) {
          fam.cheerCount = (fam.cheerCount || 0) + 1;
        }
        break;
      }
      case 'config': {
        if (typeof evt.thresholdDb === 'number' && Number.isFinite(evt.thresholdDb)) {
          relayState.config.thresholdDb = Math.max(-55, Math.min(-10, Math.round(evt.thresholdDb)));
        }
        if (typeof evt.sustainSeconds === 'number' && Number.isFinite(evt.sustainSeconds)) {
          relayState.config.sustainSeconds = Math.max(1, Math.min(10, Math.round(evt.sustainSeconds * 2) / 2));
        }
        relayState.updatedAt = Math.max(relayState.updatedAt + 1, ts);
        durableChanged = true;
        break;
      }
      case 'join': {
        if (evt.clientId && FAMILY_MAP[evt.familyId]) {
          relayPresence.set(evt.clientId, { familyId: evt.familyId, ts: Date.now() });
        }
        break;
      }
      default:
        break;
    }
    return durableChanged;
  }

  function ensureRelaySubscriptions() {
    if (relaySubscribed) return;
    relaySubscribed = true;

    mqttBus.subscribe(TOPIC_STATE, (txt) => {
      try {
        mergeRetainedSnapshot(JSON.parse(txt));
      } catch {}
    });

    mqttBus.subscribe(TOPIC_EVENTS, (txt) => {
      try {
        applyRelayEvent(JSON.parse(txt));
        notifyRelayListeners();
      } catch {}
    });

    setInterval(() => {
      if (relayPresence.size > 0) notifyRelayListeners();
    }, 15_000);
  }

  async function publishRelayEvent(evt) {
    ensureRelaySubscriptions();
    const payload = {
      ...evt,
      id: 'ev_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8),
      ts: Date.now(),
    };
    const durableChanged = applyRelayEvent(payload);
    notifyRelayListeners();
    mqttBus.publish(TOPIC_EVENTS, payload, false);
    if (durableChanged) {
      mqttBus.publish(TOPIC_STATE, getRetainedSnapshotPayload(), true);
    }
    return getRelayPublicState();
  }

  async function apiPost(url, body = {}) {
    if (!IS_STATIC_RELAY) {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    }

    const famMatch = url.match(/^\/api\/family\/([a-z]+)\/(light|unlight|progress|cheer)$/);
    if (famMatch) {
      if (famMatch[2] === 'cheer') {
        return publishRelayEvent({ type: 'cheer', familyId: famMatch[1] });
      }
      if (famMatch[2] === 'progress') {
        return publishRelayEvent({
          type: 'progress',
          familyId: famMatch[1],
          clientId: body.clientId,
          progress: body.progress,
        });
      }
      return publishRelayEvent({
        type: famMatch[2],
        familyId: famMatch[1],
        source: body.source === 'host' ? 'host' : 'elder',
      });
    }
    if (url === '/api/light-all') return publishRelayEvent({ type: 'light-all' });
    if (url === '/api/reset') return publishRelayEvent({ type: 'reset' });
    if (url === '/api/config') {
      return publishRelayEvent({
        type: 'config',
        thresholdDb: body.thresholdDb,
        sustainSeconds: body.sustainSeconds,
      });
    }
    if (url === '/api/presence') {
      if (body.clientId && body.familyId) {
        await publishRelayEvent({ type: 'join', clientId: body.clientId, familyId: body.familyId });
      }
      return { ok: true, eldersOnline: getRelayPublicState().eldersOnline };
    }
    return getRelayPublicState();
  }

  function createStateClient(onState, onConnectionChange) {
    if (IS_STATIC_RELAY) {
      relayListeners.add(onState);
      ensureRelaySubscriptions();
      onState(getRelayPublicState());
      const unsubConn = onConnectionChange ? mqttBus.onConnection(onConnectionChange) : () => {};
      return {
        refresh() {
          onState(getRelayPublicState());
        },
        close() {
          relayListeners.delete(onState);
          unsubConn();
        },
      };
    }

    // --- Default Node/Bun Backend SSE Mode ---
    let es = null;
    let connected = false;
    let fallbackTimer = null;

    const setConnected = (val) => {
      if (connected !== val) {
        connected = val;
        if (onConnectionChange) onConnectionChange(val);
      }
    };

    async function fetchSnapshot() {
      try {
        const res = await fetch('/api/state', { cache: 'no-store' });
        if (!res.ok) return;
        onState(await res.json());
      } catch {}
    }

    function connect() {
      if (es) { try { es.close(); } catch {} }
      es = new EventSource('/api/events');
      es.addEventListener('open', () => setConnected(true));
      es.addEventListener('state', (evt) => {
        setConnected(true);
        try { onState(JSON.parse(evt.data)); } catch {}
      });
      es.addEventListener('error', () => setConnected(false));
    }

    fetchSnapshot();
    connect();

    fallbackTimer = setInterval(() => {
      if (!connected) fetchSnapshot();
    }, 4000);

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        fetchSnapshot();
        if (!connected) connect();
      }
    });

    return {
      refresh: fetchSnapshot,
      close() {
        clearInterval(fallbackTimer);
        if (es) es.close();
      },
    };
  }

  // --- Ephemeral Real-Time Live Mic Meter Channel (reuses shared MQTT bus on GitHub Pages) ---
  function createLiveMeterChannel(onLevels) {
    const activeMeters = new Map();
    const METER_TTL_MS = 2600;
    let expireTimer = null;
    let localEs = null;

    function computeSnapshot() {
      const now = Date.now();
      const out = {
        earth: { pct: 0, thresholdPct: 55, above: false, micOn: false },
        ocean: { pct: 0, thresholdPct: 55, above: false, micOn: false },
        sky: { pct: 0, thresholdPct: 55, above: false, micOn: false },
        treehouse: { pct: 0, thresholdPct: 55, above: false, micOn: false },
      };
      for (const [k, info] of activeMeters.entries()) {
        if (now - info.ts > METER_TTL_MS || !info.micOn) {
          activeMeters.delete(k);
          continue;
        }
        const slot = out[info.familyId];
        if (!slot) continue;
        slot.micOn = true;
        if (info.pct >= slot.pct) {
          slot.pct = info.pct;
          slot.thresholdPct = info.thresholdPct;
        }
        if (info.above) slot.above = true;
      }
      return out;
    }

    function emitLevels() {
      if (onLevels) onLevels(computeSnapshot());
    }

    function ingestSample(msg) {
      if (!msg || !FAMILY_MAP[msg.familyId]) return;
      const key = `${msg.familyId}:${msg.clientId || 'anon'}`;
      if (!msg.micOn) {
        activeMeters.delete(key);
      } else {
        activeMeters.set(key, {
          familyId: msg.familyId,
          pct: Math.max(0, Math.min(100, Math.round(Number(msg.pct) || 0))),
          thresholdPct: Math.max(5, Math.min(95, Math.round(Number(msg.thresholdPct) || 55))),
          above: Boolean(msg.above),
          micOn: true,
          ts: Date.now(),
        });
      }
      emitLevels();
    }

    if (IS_STATIC_RELAY && onLevels) {
      mqttBus.subscribe(TOPIC_METER, (txt) => {
        try { ingestSample(JSON.parse(txt)); } catch {}
      });
    } else if (!IS_STATIC_RELAY && onLevels) {
      localEs = new EventSource('/api/events');
      localEs.addEventListener('level', (e) => {
        try { ingestSample(JSON.parse(e.data)); } catch {}
      });
    }

    if (onLevels) {
      expireTimer = setInterval(() => {
        if (activeMeters.size > 0) emitLevels();
      }, 600);
    }

    return {
      publishLevel(sample) {
        if (IS_STATIC_RELAY) {
          mqttBus.publish(TOPIC_METER, sample, false);
        } else {
          fetch(`/api/family/${sample.familyId}/level`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(sample),
          }).catch(() => {});
        }
      },
      close() {
        clearInterval(expireTimer);
        if (localEs) try { localEs.close(); } catch {}
      },
    };
  }

  function formatTime(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    return d.toLocaleTimeString('zh-TW', { hour12: false });
  }

  global.SolsticeShared = {
    HEART_PATH,
    FAMILIES,
    FAMILY_MAP,
    IS_STATIC_RELAY,
    getElderEntryUrl,
    apiPost,
    createStateClient,
    createLiveMeterChannel,
    formatTime,
  };
})(window);
