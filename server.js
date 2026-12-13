'use strict';

const http = require('node:http');
const https = require('node:https');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const zlib = require('node:zlib');

const FAMILY_IDS = ['earth', 'ocean', 'sky', 'treehouse'];
const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

// In-memory ceremony state (only lit status & rehearsal tuning — never audio)
const state = {
  roundId: 1,
  families: {
    earth: { lit: false, litAt: null, source: null },
    ocean: { lit: false, litAt: null, source: null },
    sky: { lit: false, litAt: null, source: null },
    treehouse: { lit: false, litAt: null, source: null },
  },
  config: {
    thresholdDb: -32,    // Default normal singing volume threshold (dBFS)
    sustainSeconds: 3.5, // Sustained singing duration to light the heart
  },
  updatedAt: Date.now(),
};

// Lightweight presence map: clientId -> { familyId, lastSeen }
const presence = new Map();
const PRESENCE_TTL_MS = 30_000;

// Ephemeral per-elder charging progress (0..100 integer only — never audio)
// key: `${familyId}:${clientId}` -> { familyId, progress, updatedAt }
const familyProgressMap = new Map();
const PROGRESS_TTL_MS = 6_000;

// Connected SSE clients
const sseClients = new Set();

function cleanupProgress() {
  const now = Date.now();
  let changed = false;
  for (const [k, info] of familyProgressMap.entries()) {
    if (now - info.updatedAt > PROGRESS_TTL_MS) {
      familyProgressMap.delete(k);
      changed = true;
    }
  }
  return changed;
}

function getFamilyProgressMap() {
  cleanupProgress();
  const best = { earth: 0, ocean: 0, sky: 0, treehouse: 0 };
  for (const info of familyProgressMap.values()) {
    if (best[info.familyId] !== undefined && info.progress > best[info.familyId]) {
      best[info.familyId] = info.progress;
    }
  }
  return best;
}

function cleanupPresence() {
  const now = Date.now();
  let changed = false;
  for (const [clientId, info] of presence.entries()) {
    if (now - info.lastSeen > PRESENCE_TTL_MS) {
      presence.delete(clientId);
      changed = true;
    }
  }
  return changed;
}

function getPresenceCounts() {
  cleanupPresence();
  const counts = { earth: 0, ocean: 0, sky: 0, treehouse: 0 };
  for (const info of presence.values()) {
    if (info.familyId && counts[info.familyId] !== undefined) {
      counts[info.familyId] += 1;
    }
  }
  return counts;
}

function getPublicState() {
  const litCount = FAMILY_IDS.reduce((acc, id) => acc + (state.families[id].lit ? 1 : 0), 0);
  const prog = getFamilyProgressMap();
  const familiesOut = {};
  for (const id of FAMILY_IDS) {
    const f = state.families[id];
    familiesOut[id] = {
      ...f,
      progress: f.lit ? 100 : prog[id],
    };
  }
  return {
    roundId: state.roundId,
    litCount,
    totalCount: FAMILY_IDS.length,
    allLit: litCount === FAMILY_IDS.length,
    families: familiesOut,
    config: state.config,
    eldersOnline: getPresenceCounts(),
    updatedAt: state.updatedAt,
  };
}

function broadcastState() {
  const payload = `event: state\ndata: ${JSON.stringify(getPublicState())}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(payload);
    } catch {
      sseClients.delete(res);
    }
  }
}

// Keepalive ping for SSE connections (prevents proxy/mobile timeouts)
setInterval(() => {
  const presenceChanged = cleanupPresence();
  const progressChanged = cleanupProgress();
  if (presenceChanged || progressChanged) {
    broadcastState();
  }
  for (const res of sseClients) {
    try {
      res.write(': ping\n\n');
    } catch {
      sseClients.delete(res);
    }
  }
}, 15_000);

function sendJson(res, statusCode, data) {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 16_384) {
        reject(new Error('Payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function serveFile(req, res, filePath) {
  const resolved = path.resolve(filePath);
  if (!resolved.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  fs.readFile(resolved, (err, content) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
    const ext = path.extname(resolved).toLowerCase();
    const headers = {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=300',
    };
    const acceptEnc = String(req.headers['accept-encoding'] || '');
    const compressible = ext === '.html' || ext === '.css' || ext === '.js' || ext === '.svg' || ext === '.json';
    if (compressible && acceptEnc.includes('gzip')) {
      zlib.gzip(content, (zErr, compressed) => {
        if (zErr) {
          res.writeHead(200, headers);
          res.end(content);
          return;
        }
        res.writeHead(200, { ...headers, 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' });
        res.end(compressed);
      });
      return;
    }
    res.writeHead(200, headers);
    res.end(content);
  });
}

async function handleRequest(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;
  const method = req.method || 'GET';

  // --- API Routes ---
  if (pathname === '/api/health' && method === 'GET') {
    return sendJson(res, 200, { ok: true, clients: sseClients.size });
  }

  if (pathname === '/api/state' && method === 'GET') {
    return sendJson(res, 200, getPublicState());
  }

  if (pathname === '/api/events' && method === 'GET') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.write(`retry: 2000\n`);
    res.write(`event: state\ndata: ${JSON.stringify(getPublicState())}\n\n`);
    sseClients.add(res);
    req.on('close', () => {
      sseClients.delete(res);
    });
    return;
  }

  // POST /api/family/:id/light  or  /api/family/:id/unlight  or  /api/family/:id/progress
  const familyMatch = pathname.match(/^\/api\/family\/([a-z]+)\/(light|unlight|progress)$/);
  if (familyMatch && method === 'POST') {
    const [, familyId, action] = familyMatch;
    if (!FAMILY_IDS.includes(familyId)) {
      return sendJson(res, 400, { error: 'Unknown family id' });
    }
    let body = {};
    try {
      body = await readJsonBody(req);
    } catch {
      return sendJson(res, 400, { error: 'Invalid JSON body' });
    }

    const fam = state.families[familyId];
    if (action === 'progress') {
      if (!fam.lit) {
        const cid = typeof body.clientId === 'string' ? body.clientId.slice(0, 64) : 'anon';
        const pct = Math.max(0, Math.min(100, Math.round(Number(body.progress) || 0)));
        const key = `${familyId}:${cid}`;
        if (pct <= 0) {
          familyProgressMap.delete(key);
        } else {
          familyProgressMap.set(key, { familyId, progress: pct, updatedAt: Date.now() });
        }
        broadcastState();
      }
      return sendJson(res, 200, { ok: true });
    }

    if (action === 'light') {
      if (!fam.lit) {
        fam.lit = true;
        fam.litAt = Date.now();
        fam.source = body.source === 'host' ? 'host' : 'elder';
        state.updatedAt = Date.now();
        broadcastState();
      }
    } else {
      if (fam.lit) {
        fam.lit = false;
        fam.litAt = null;
        fam.source = null;
        for (const [k, info] of familyProgressMap.entries()) {
          if (info.familyId === familyId) familyProgressMap.delete(k);
        }
        state.updatedAt = Date.now();
        broadcastState();
      }
    }
    return sendJson(res, 200, getPublicState());
  }

  if (pathname === '/api/light-all' && method === 'POST') {
    const now = Date.now();
    for (const id of FAMILY_IDS) {
      if (!state.families[id].lit) {
        state.families[id] = { lit: true, litAt: now, source: 'host' };
      }
    }
    state.updatedAt = now;
    broadcastState();
    return sendJson(res, 200, getPublicState());
  }

  if (pathname === '/api/reset' && method === 'POST') {
    state.roundId += 1;
    familyProgressMap.clear();
    for (const id of FAMILY_IDS) {
      state.families[id] = { lit: false, litAt: null, source: null };
    }
    state.updatedAt = Date.now();
    broadcastState();
    return sendJson(res, 200, getPublicState());
  }

  if (pathname === '/api/config' && method === 'POST') {
    let body = {};
    try {
      body = await readJsonBody(req);
    } catch {
      return sendJson(res, 400, { error: 'Invalid JSON body' });
    }
    if (typeof body.thresholdDb === 'number' && Number.isFinite(body.thresholdDb)) {
      state.config.thresholdDb = Math.max(-55, Math.min(-10, Math.round(body.thresholdDb)));
    }
    if (typeof body.sustainSeconds === 'number' && Number.isFinite(body.sustainSeconds)) {
      state.config.sustainSeconds = Math.max(1, Math.min(10, Math.round(body.sustainSeconds * 2) / 2));
    }
    state.updatedAt = Date.now();
    broadcastState();
    return sendJson(res, 200, getPublicState());
  }

  if (pathname === '/api/presence' && method === 'POST') {
    let body = {};
    try {
      body = await readJsonBody(req);
    } catch {
      return sendJson(res, 400, { error: 'Invalid JSON body' });
    }
    const clientId = typeof body.clientId === 'string' ? body.clientId.slice(0, 64) : '';
    const familyId = FAMILY_IDS.includes(body.familyId) ? body.familyId : null;
    if (clientId) {
      const prev = presence.get(clientId);
      if (familyId) {
        presence.set(clientId, { familyId, lastSeen: Date.now() });
      } else {
        presence.delete(clientId);
      }
      if (!prev || prev.familyId !== familyId) {
        broadcastState();
      }
    }
    return sendJson(res, 200, { ok: true, eldersOnline: getPresenceCounts() });
  }

  // --- Page Routes ---
  if (method === 'GET') {
    if (pathname === '/' || pathname === '/elder' || pathname === '/mic') {
      return serveFile(req, res, path.join(PUBLIC_DIR, 'index.html'));
    }
    if (pathname === '/stage' || pathname === '/projection') {
      return serveFile(req, res, path.join(PUBLIC_DIR, 'stage.html'));
    }
    if (pathname === '/host' || pathname === '/admin') {
      return serveFile(req, res, path.join(PUBLIC_DIR, 'host.html'));
    }
    // Static files inside public/
    const safeRel = path.normalize(pathname).replace(/^(\.\.(\/|\\|$))+/, '');
    return serveFile(req, res, path.join(PUBLIC_DIR, safeRel));
  }

  res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Method Not Allowed');
}

function getLocalLanIps() {
  const ips = [];
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        ips.push(net.address);
      }
    }
  }
  return ips;
}

const useHttps = process.argv.includes('--https') || Boolean(process.env.HTTPS_KEY && process.env.HTTPS_CERT);
const defaultPort = useHttps ? 3443 : 3000;
const PORT = Number(process.env.PORT) || defaultPort;
const HOST = process.env.HOST || '0.0.0.0';

let server;
if (useHttps) {
  const keyPath = process.env.HTTPS_KEY || path.join(__dirname, 'certs', 'key.pem');
  const certPath = process.env.HTTPS_CERT || path.join(__dirname, 'certs', 'cert.pem');
  if (!fs.existsSync(keyPath) || !fs.existsSync(certPath)) {
    console.error('❌ 找不到 HTTPS 憑證檔案:', keyPath, certPath);
    console.error('請先執行: bash scripts/gen-cert.sh');
    process.exit(1);
  }
  const tlsOptions = {
    key: fs.readFileSync(keyPath),
    cert: fs.readFileSync(certPath),
  };
  server = https.createServer(tlsOptions, handleRequest);
} else {
  server = http.createServer(handleRequest);
}

server.listen(PORT, HOST, () => {
  const proto = useHttps ? 'https' : 'http';
  console.log(`\n🏮 和平實小冬至慶典「合唱點亮愛心」伺服器已啟動！`);
  console.log(`   本機網址：${proto}://localhost:${PORT}`);
  const lanIps = getLocalLanIps();
  for (const ip of lanIps) {
    console.log(`   區網網址：${proto}://${ip}:${PORT}`);
  }
  console.log(`\n   📱 老師／長老收音頁 (QR Code 目標)：/`);
  console.log(`   🖥️  全螢幕投影頁：                  /stage`);
  console.log(`   🎛️  主持人控台頁：                  /host\n`);
});
