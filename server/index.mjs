import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createDatabase } from './db.mjs';
import { createMongoDatabase } from './mongoDb.mjs';
import { createAuthHandlers, createRateLimiter } from './auth.mjs';
import { createPrivateStoryHandlers } from './privateStory.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

// Load local .env file safely (without overriding existing process.env values)
function loadDotEnv() {
  const envPath = path.join(rootDir, '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (key && process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}
loadDotEnv();

const textPool = JSON.parse(fs.readFileSync(path.join(rootDir, 'src', 'data', 'textPool.json'), 'utf-8'));
const paragraphPool = JSON.parse(fs.readFileSync(path.join(rootDir, 'src', 'data', 'dsaParagraphPool.json'), 'utf-8'));
const wordLengths = JSON.parse(fs.readFileSync(path.join(rootDir, 'src', 'data', 'wordLengths.json'), 'utf-8'));
const strictLibraries = {
  easy: JSON.parse(fs.readFileSync(path.join(rootDir, 'src', 'data', 'libraries', 'easyDsaLibrary.json'), 'utf-8')),
  medium: JSON.parse(fs.readFileSync(path.join(rootDir, 'src', 'data', 'libraries', 'mediumDsaLibrary.json'), 'utf-8')),
  hard: JSON.parse(fs.readFileSync(path.join(rootDir, 'src', 'data', 'libraries', 'hardDsaLibrary.json'), 'utf-8')),
};
const serverUsedLineHashes = new Set();
const serverUsedParagraphIds = new Set();
const serverUsedParagraphHashes = new Set();
const MAX_SERVER_HISTORY_ENTRIES = 2000;
const ROOM_IDLE_TTL_MS = 30 * 60 * 1000;
const ROOM_CLEANUP_INTERVAL_MS = 5 * 60 * 1000;

function normalizeRoomCode(code) {
  return typeof code === 'string' ? code.trim().toUpperCase().slice(0, 12) : '';
}

function recordServerParagraphUsage(chosen) {
  if (serverUsedParagraphIds.size >= MAX_SERVER_HISTORY_ENTRIES) {
    serverUsedParagraphIds.clear();
    serverUsedParagraphHashes.clear();
    serverUsedLineHashes.clear();
  }
  serverUsedParagraphIds.add(chosen.id);
  serverUsedParagraphHashes.add(chosen.contentHash);
  chosen.lineHashes.forEach((h) => serverUsedLineHashes.add(h));
}

const uniqueWords = Array.from(new Set(textPool.words));
const ALL_LENGTH_WORDS = [
  ...wordLengths['3'],
  ...wordLengths['4'],
  ...wordLengths['5'],
  ...wordLengths['6'],
  ...wordLengths['7'],
];

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function splitSentences(text) {
  const parts = String(text).match(/[^.!?]+[.!?]+(?:\s+|$)/g);
  return parts ? parts.map((s) => s.trim()).filter(Boolean) : [String(text).trim()];
}

function generateParagraphByLines(lines = 4, difficulty = 'all', contentType = 'mixed') {
  const clamped = Math.max(1, Math.min(10, Math.round(Number(lines) || 4)));

  // Use the 3 separate non-repeating DSA Definition Libraries!
  const targetDiff =
    difficulty === 'easy' || difficulty === 'medium' || difficulty === 'hard'
      ? difficulty
      : pickRandom(['easy', 'medium', 'hard']);
  const lib = strictLibraries[targetDiff];
  const completelyFresh = lib.paragraphs.filter(
    (p) =>
      p.lineCount === clamped &&
      !serverUsedParagraphIds.has(p.id) &&
      !serverUsedParagraphHashes.has(p.contentHash) &&
      p.lineHashes.every((h) => !serverUsedLineHashes.has(h))
  );
  const unseen =
    completelyFresh.length > 0
      ? completelyFresh
      : lib.paragraphs.filter(
          (p) =>
            p.lineCount === clamped &&
            !serverUsedParagraphIds.has(p.id) &&
            !serverUsedParagraphHashes.has(p.contentHash)
        );
  if (unseen.length > 0) {
    const chosen = pickRandom(unseen);
    recordServerParagraphUsage(chosen);
    return chosen.text;
  }
  // Fallback strictly within DSA pool (never old general prose)
  const sameLen = lib.paragraphs.filter((p) => p.lineCount === clamped);
  if (sameLen.length > 0) return pickRandom(sameLen).text;

  const targetChars = clamped * 68;
  let pool = paragraphPool;
  if (contentType === 'paragraph') pool = pool.filter((e) => e.kind === 'paragraph');
  else if (contentType === 'quote') pool = pool.filter((e) => e.kind === 'quote');
  if (difficulty && difficulty !== 'all') {
    const byDiff = pool.filter((e) => e.difficulty === difficulty);
    if (byDiff.length > 0) pool = byDiff;
  }
  if (pool.length === 0) pool = paragraphPool;

  const used = new Set();
  const primary = pickRandom(pool);
  used.add(primary.id);

  if (primary.text.length > targetChars + 55) {
    const sents = splitSentences(primary.text);
    const chosen = [];
    let len = 0;
    for (const s of sents) {
      if (chosen.length === 0 || len + s.length <= targetChars + 28) {
        chosen.push(s);
        len += s.length + 1;
      } else break;
    }
    return chosen.join(' ');
  }

  const parts = [primary.text];
  let total = primary.text.length;
  let safety = 0;
  while (total < targetChars - 36 && safety < 6) {
    safety++;
    const sameCat = pool.filter((e) => e.category === primary.category && !used.has(e.id));
    const candidates = sameCat.length > 0 ? sameCat : pool.filter((e) => !used.has(e.id));
    if (candidates.length === 0) break;
    const next = pickRandom(candidates);
    used.add(next.id);
    if (next.text.length > targetChars - total + 60) {
      const sents = splitSentences(next.text);
      let added = false;
      for (const s of sents) {
        if (!added || total + s.length <= targetChars + 32) {
          parts.push(s);
          total += s.length + 1;
          added = true;
        } else break;
      }
      break;
    } else {
      parts.push(next.text);
      total += next.text.length + 1;
    }
  }
  return parts.join(' ');
}

function generateRaceText(mode = 'paragraph', length = 'medium', paragraphLines = 4, paragraphDifficulty = 'all') {
  if (mode === 'words') {
    const counts = { short: 24, medium: 40, long: 62 };
    const count = counts[length] || 40;
    const out = [];
    let prev = '';
    for (let i = 0; i < count; i++) {
      let next = pickRandom(uniqueWords);
      let safety = 0;
      while (next === prev && safety < 5) {
        next = pickRandom(uniqueWords);
        safety++;
      }
      out.push(next);
      prev = next;
    }
    return out.join(' ');
  }
  const fallbackLines = paragraphLines || (length === 'short' ? 3 : length === 'long' ? 8 : 5);
  const text = generateParagraphByLines(fallbackLines, paragraphDifficulty);
  if (!text) {
    throw new Error('DSA paragraph content is unavailable. Please verify src/data/libraries JSON files.');
  }
  return text;
}

function generateWordSequence(wordLength = 4, count = 300) {
  const pool = wordLength === 'all' ? ALL_LENGTH_WORDS : (wordLengths[String(wordLength)] || ALL_LENGTH_WORDS);
  const seq = [];
  let prev = '';
  for (let i = 0; i < count; i++) {
    let next = pickRandom(pool);
    let safety = 0;
    while (next === prev && safety < 6) {
      next = pickRandom(pool);
      safety++;
    }
    seq.push(next);
    prev = next;
  }
  return seq;
}

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

const FULL_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const CONFUSING_LETTERS = new Set(['I', 'L', 'O']);

function generateLetterSequence(caseMode = 'upper', excludeConfusing = false, customAlphabet = [], count = 650) {
  const base =
    Array.isArray(customAlphabet) && customAlphabet.length > 0
      ? Array.from(new Set(customAlphabet.map((c) => String(c).toUpperCase()).filter((c) => /^[A-Z]$/.test(c))))
      : FULL_ALPHABET;
  let filtered = excludeConfusing ? base.filter((c) => !CONFUSING_LETTERS.has(c)) : base;
  if (filtered.length === 0) filtered = FULL_ALPHABET;
  let pool = filtered;
  if (caseMode === 'lower') pool = filtered.map((c) => c.toLowerCase());
  else if (caseMode === 'mixed') pool = [...filtered, ...filtered.map((c) => c.toLowerCase())];

  const seq = [];
  let prev = '';
  for (let i = 0; i < count; i++) {
    let next = pickRandom(pool);
    let safety = 0;
    while (pool.length > 1 && next === prev && safety < 6) {
      next = pickRandom(pool);
      safety++;
    }
    seq.push(next);
    prev = next;
  }
  return seq;
}

function sanitizeRoomSettings(raw = {}, minPlayers = 2) {
  const gameMode =
    raw.gameMode === 'single-word'
      ? 'single-word'
      : raw.gameMode === 'letter-reflex'
      ? 'letter-reflex'
      : raw.gameMode === 'custom'
      ? 'custom'
      : 'paragraph';
  const customChallengeType = ['mixed', 'paragraph', 'single-word', 'letter-reflex'].includes(
    raw.customChallengeType
  )
    ? raw.customChallengeType
    : 'mixed';
  const validLen = [3, 4, 5, 6, 7, 'all'].includes(raw.wordLength) ? raw.wordLength : 4;
  const paragraphLines = Math.max(1, Math.min(10, Math.round(Number(raw.paragraphLines) || 4)));
  const paragraphDifficulty = ['all', 'easy', 'medium', 'hard'].includes(raw.paragraphDifficulty)
    ? raw.paragraphDifficulty
    : 'all';
  const validLetterDur = [0.5, 1, 2, 3, 4, 5].includes(Number(raw.letterDurationSec))
    ? Number(raw.letterDurationSec)
    : 2;
  const letterCaseMode = ['upper', 'lower', 'mixed'].includes(raw.letterCaseMode)
    ? raw.letterCaseMode
    : 'upper';
  const customAlphabet = Array.isArray(raw.customAlphabet)
    ? raw.customAlphabet.map((c) => String(c).toUpperCase()).filter((c) => /^[A-Z]$/.test(c)).slice(0, 26)
    : [];
  return {
    gameMode,
    maxPlayers: Math.max(minPlayers, Math.min(8, Number(raw.maxPlayers) || 4)),
    textMode: raw.textMode === 'words' ? 'words' : 'paragraph',
    textLength: ['short', 'medium', 'long'].includes(raw.textLength) ? raw.textLength : 'medium',
    paragraphLines,
    paragraphDifficulty,
    wordLength: validLen,
    durationSec: Math.max(30, Math.min(300, Number(raw.durationSec) || 60)),
    letterDurationSec: validLetterDur,
    letterCaseMode,
    excludeConfusing: Boolean(raw.excludeConfusing),
    customAlphabet,
    customChallengeType,
  };
}

function getTargetWords(durationSec) {
  return Math.max(12, Math.round(durationSec * 0.72));
}

const PORT = Number(process.env.PORT || 3001);
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || '';
const DATABASE_PATH = process.env.DATABASE_PATH
  ? path.resolve(rootDir, process.env.DATABASE_PATH)
  : path.join(rootDir, 'data', 'typeracer.db');

const PRODUCTION_ORIGINS = [
  'https://typeracer-velocity-arena.rahilpatel5182.workers.dev',
];
const DEV_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:3001',
  'http://127.0.0.1:3001',
];

function buildAllowedOrigins() {
  const set = new Set(PRODUCTION_ORIGINS);
  if (process.env.NODE_ENV !== 'production') {
    for (const o of DEV_ORIGINS) set.add(o);
  }
  if (CLIENT_ORIGIN && CLIENT_ORIGIN !== '*') {
    for (const raw of CLIENT_ORIGIN.split(',')) {
      const cleaned = raw.trim().replace(/\/+$/, '');
      if (cleaned && cleaned !== '*') set.add(cleaned);
    }
  }
  return set;
}

const allowedOrigins = buildAllowedOrigins();

// Top-level async init: connect MongoDB Atlas when MONGODB_URI is set, else local SQLite fallback
const authStore = process.env.MONGODB_URI
  ? await createMongoDatabase(process.env.MONGODB_URI)
  : createDatabase(DATABASE_PATH);

console.log(
  `[Database] Connected using ${authStore.kind}${authStore.dbName ? ` (${authStore.dbName})` : ''}`
);

const authHandlers = createAuthHandlers(authStore);
const privateStoryHandlers = await createPrivateStoryHandlers(authStore, authHandlers);
const authRateLimiter = createRateLimiter({ windowMs: 60_000, max: 30 });
const unlockRateLimiter = createRateLimiter({ windowMs: 15 * 60_000, max: 5 });

const sessionCleanupInterval = setInterval(() => {
  void authStore.repo.deleteExpiredSessions(Date.now()).catch((err) => {
    console.error('[session-cleanup]', err);
  });
}, 60 * 60 * 1000);
if (typeof sessionCleanupInterval.unref === 'function') {
  sessionCleanupInterval.unref();
}

const SITE_URL = String(process.env.SITE_URL || 'https://typeracer-velocity-arena.rahilpatel5182.workers.dev').replace(/\/+$/, '');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

// Enforce HTTPS in production behind TLS proxy (exempt health check)
app.use((req, res, next) => {
  if (
    process.env.NODE_ENV === 'production' &&
    req.path !== '/api/health' &&
    req.headers['x-forwarded-proto'] &&
    String(req.headers['x-forwarded-proto']).split(',')[0].trim() !== 'https'
  ) {
    res.redirect(301, `https://${req.headers.host}${req.originalUrl}`);
    return;
  }
  next();
});

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data:; connect-src 'self' ws: wss:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
  );
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  if (req.path.startsWith('/api/') || req.path.startsWith('/private') || req.query?.room) {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  }
  if (req.path.startsWith('/api/auth/') || req.path.startsWith('/api/private/')) {
    res.setHeader('Cache-Control', 'no-store');
  }
  next();
});

// Explicit CORS middleware with credentials enabled (never wildcard '*' with credentials!)
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (typeof origin === 'string') {
    const normalizedOrigin = origin.replace(/\/+$/, '');
    if (allowedOrigins.has(normalizedOrigin)) {
      res.setHeader('Access-Control-Allow-Origin', normalizedOrigin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
      res.setHeader('Vary', 'Origin');
    }
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

// CSRF protection: verify Origin matches Host or explicit allowedOrigins on state-changing API routes
app.use('/api', (req, res, next) => {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    next();
    return;
  }
  const origin = req.headers.origin;
  if (!origin) {
    next();
    return;
  }
  try {
    const normalizedOrigin = String(origin).replace(/\/+$/, '');
    const parsedOrigin = new URL(normalizedOrigin);
    const hostHeader = String(req.headers.host || '').toLowerCase();
    const sameHost = parsedOrigin.host.toLowerCase() === hostHeader;
    const allowlisted = allowedOrigins.has(normalizedOrigin);
    if (!sameHost && !allowlisted) {
      res.status(403).json({ error: 'Cross-origin request denied.' });
      return;
    }
  } catch {
    res.status(403).json({ error: 'Invalid request origin.' });
    return;
  }
  next();
});

app.use(express.json({ limit: '16kb' }));

app.get('/robots.txt', (_req, res) => {
  res.type('text/plain').send(
    [
      'User-agent: *',
      'Allow: /',
      'Disallow: /api/',
      'Disallow: /private',
      'Disallow: /rooms/',
      'Disallow: /profile',
      'Disallow: /account',
      '',
      `Sitemap: ${SITE_URL}/sitemap.xml`,
      '',
    ].join('\n')
  );
});

app.get('/sitemap.xml', (_req, res) => {
  const urls = ['/', '/#race-arena', '/#speed-test', '/#single-word', '/#letter-reflex', '/#vs-bots'];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map(
      (u, idx) =>
        `  <url>\n    <loc>${SITE_URL}${u}</loc>\n    <changefreq>weekly</changefreq>\n    <priority>${
          idx === 0 ? '1.0' : idx <= 2 ? '0.9' : '0.8'
        }</priority>\n  </url>`
    )
    .join('\n')}\n</urlset>\n`;
  res.type('application/xml').send(xml);
});

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    database: authStore.kind,
    rooms: rooms.size,
    uptimeSec: Math.round(process.uptime()),
  });
});

app.post('/api/auth/register', authRateLimiter, authHandlers.register);
app.get('/api/auth/session', authHandlers.getSession);
app.post('/api/auth/logout', authHandlers.logout);
app.patch('/api/auth/profile', authHandlers.updateProfile);
app.delete('/api/auth/account', authHandlers.deleteAccount);

app.get('/api/private/story/status', privateStoryHandlers.getStatus);
app.get('/api/private/story', privateStoryHandlers.getStory);
app.get('/api/private/story/:id', privateStoryHandlers.getStory);
app.post('/api/private/story/complete', privateStoryHandlers.recordCompletion);
app.post('/api/private/story/unlock', unlockRateLimiter, privateStoryHandlers.unlockWithInvite);

app.get('/api/rooms/:code/exists', (req, res) => {
  const code = normalizeRoomCode(req.params.code);
  const room = rooms.get(code);
  if (!room) {
    res.json({ exists: false });
    return;
  }
  res.json({
    exists: true,
    status: room.status,
    players: room.players.length,
    maxPlayers: room.settings.maxPlayers,
    joinable: room.status === 'lobby' && room.players.length < room.settings.maxPlayers,
  });
});

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: Array.from(allowedOrigins),
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

const rooms = new Map();
const socketToRoom = new Map();

function sanitizeCar(car) {
  return {
    modelId: typeof car?.modelId === 'string' ? car.modelId : 'valkyrie',
    bodyColor: typeof car?.bodyColor === 'string' ? car.bodyColor : '#00e5ff',
    accentColor: typeof car?.accentColor === 'string' ? car.accentColor : '#ffffff',
  };
}

function computeAuthoritativeRanks(players) {
  const ranked = [...players].sort((a, b) => {
    if (a.finished && !b.finished) return -1;
    if (!a.finished && b.finished) return 1;
    if (a.finished && b.finished) {
      const ta = a.finishTimeMs ?? Number.POSITIVE_INFINITY;
      const tb = b.finishTimeMs ?? Number.POSITIVE_INFINITY;
      if (Math.abs(ta - tb) > 0.5) return ta - tb;
      return String(a.id).localeCompare(String(b.id));
    }
    const pa = Math.round(Math.max(0, Math.min(100, a.progress)) * 100);
    const pb = Math.round(Math.max(0, Math.min(100, b.progress)) * 100);
    if (pa !== pb) return pb - pa;
    const da = a.correctLetters || a.completedWords || 0;
    const db = b.correctLetters || b.completedWords || 0;
    if (da !== db) return db - da;
    return String(a.id).localeCompare(String(b.id));
  });
  const map = new Map();
  ranked.forEach((p, idx) => map.set(p.id, idx + 1));
  return map;
}

function serializeRoom(room) {
  const rankMap = computeAuthoritativeRanks(room.players);
  return {
    code: room.code,
    hostId: room.hostId,
    status: room.status,
    settings: room.settings,
    text: room.text,
    wordSequence: room.wordSequence,
    letterSequence: room.letterSequence || [],
    targetWords: room.targetWords,
    countdownValue: room.countdownValue,
    startTimeMs: room.startTimeMs,
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      car: p.car,
      progress: p.progress,
      wpm: p.wpm,
      rawWpm: p.rawWpm,
      accuracy: p.accuracy,
      errors: p.errors,
      completedWords: p.completedWords,
      correctWords: p.correctWords,
      correctLetters: p.correctLetters,
      missedLetters: p.missedLetters,
      lpm: p.lpm,
      finished: p.finished,
      finishTimeMs: p.finishTimeMs,
      ready: p.ready,
      connected: p.connected,
      position: rankMap.get(p.id) || 1,
      isHost: p.id === room.hostId,
    })),
  };
}

function broadcastRoom(code) {
  const room = rooms.get(code);
  if (!room) return;
  io.to(code).emit('room:update', serializeRoom(room));
}

function clearTimers(room) {
  if (room.countdownTimer) {
    clearInterval(room.countdownTimer);
    room.countdownTimer = null;
  }
  if (room.countdownStartTimer) {
    clearTimeout(room.countdownStartTimer);
    room.countdownStartTimer = null;
  }
  if (room.raceTimeoutTimer) {
    clearTimeout(room.raceTimeoutTimer);
    room.raceTimeoutTimer = null;
  }
}

function touchRoom(room) {
  room.lastActivityAt = Date.now();
}

const idleCleanupInterval = setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    if (now - (room.lastActivityAt || 0) > ROOM_IDLE_TTL_MS) {
      clearTimers(room);
      for (const player of room.players) {
        if (socketToRoom.get(player.id) === code) {
          socketToRoom.delete(player.id);
        }
      }
      rooms.delete(code);
    }
  }
}, ROOM_CLEANUP_INTERVAL_MS);
if (typeof idleCleanupInterval.unref === 'function') {
  idleCleanupInterval.unref();
}

function checkAllFinished(room) {
  if (room.status !== 'racing') return;
  if (room.players.length > 0 && room.players.every((p) => p.finished)) {
    clearTimers(room);
    room.status = 'finished';
    broadcastRoom(room.code);
  }
}

function leaveCurrentRoom(socket) {
  const code = socketToRoom.get(socket.id);
  if (!code) return;
  socketToRoom.delete(socket.id);
  socket.leave(code);

  const room = rooms.get(code);
  if (!room) return;

  room.players = room.players.filter((p) => p.id !== socket.id);
  if (room.players.length === 0) {
    clearTimers(room);
    rooms.delete(code);
    return;
  }

  if (room.hostId === socket.id) {
    room.hostId = room.players[0].id;
  }
  checkAllFinished(room);
  broadcastRoom(code);
}

io.on('connection', (socket) => {
  // Attach verified session userId server-side ONLY (never broadcast in serializeRoom!)
  let socketAuthUserId = null;
  const socketAuthReady = authHandlers
    .resolveAuthenticatedSession({
      headers: { cookie: socket.handshake.headers.cookie || '' },
    })
    .then((resolved) => {
      socketAuthUserId = resolved?.user?.id || null;
      return socketAuthUserId;
    })
    .catch(() => null);

  socket.on('room:create', async ({ player, settings }) => {
    await socketAuthReady;
    leaveCurrentRoom(socket);

    let code = generateRoomCode();
    while (rooms.has(code)) code = generateRoomCode();

    const safeSettings = sanitizeRoomSettings(settings, 2);
    const targetWords = getTargetWords(safeSettings.durationSec);

    const room = {
      code,
      hostId: socket.id,
      status: 'lobby',
      settings: safeSettings,
      text: generateRaceText(
        safeSettings.textMode,
        safeSettings.textLength,
        safeSettings.paragraphLines,
        safeSettings.paragraphDifficulty
      ),
      wordSequence: generateWordSequence(safeSettings.wordLength, Math.max(300, targetWords + 80)),
      letterSequence: generateLetterSequence(
        safeSettings.letterCaseMode,
        safeSettings.excludeConfusing,
        safeSettings.customAlphabet,
        650
      ),
      targetWords,
      countdownValue: 3,
      startTimeMs: null,
      lastActivityAt: Date.now(),
      countdownTimer: null,
      countdownStartTimer: null,
      raceTimeoutTimer: null,
      players: [
        {
          id: socket.id,
          authUserId: socketAuthUserId,
          name: String(player?.name || 'Driver').trim().slice(0, 18) || 'Driver',
          car: sanitizeCar(player?.car),
          progress: 0,
          wpm: 0,
          rawWpm: 0,
          accuracy: 100,
          errors: 0,
          completedWords: 0,
          correctWords: 0,
          correctLetters: 0,
          missedLetters: 0,
          lpm: 0,
          finished: false,
          finishTimeMs: null,
          ready: true,
          connected: true,
        },
      ],
    };

    rooms.set(code, room);
    socketToRoom.set(socket.id, code);
    socket.join(code);
    broadcastRoom(code);
  });

  socket.on('room:join', async ({ code, player } = {}) => {
    await socketAuthReady;
    const cleanCode = normalizeRoomCode(code);
    const room = rooms.get(cleanCode);
    if (!room) {
      socket.emit('room:error', { message: `Room "${cleanCode}" was not found.` });
      return;
    }
    if (room.status !== 'lobby') {
      socket.emit('room:error', { message: 'This race is already in progress.' });
      return;
    }
    if (room.players.length >= room.settings.maxPlayers) {
      socket.emit('room:error', { message: 'This room is full.' });
      return;
    }

    leaveCurrentRoom(socket);

    room.players.push({
      id: socket.id,
      authUserId: socketAuthUserId,
      name: String(player?.name || 'Driver').trim().slice(0, 18) || 'Driver',
      car: sanitizeCar(player?.car),
      progress: 0,
      wpm: 0,
      rawWpm: 0,
      accuracy: 100,
      errors: 0,
      completedWords: 0,
      correctWords: 0,
      correctLetters: 0,
      missedLetters: 0,
      lpm: 0,
      finished: false,
      finishTimeMs: null,
      ready: false,
      connected: true,
    });

    socketToRoom.set(socket.id, cleanCode);
    socket.join(cleanCode);
    touchRoom(room);
    broadcastRoom(cleanCode);
  });

  socket.on('room:leave', () => leaveCurrentRoom(socket));

  socket.on('room:update-player', ({ code, name, car } = {}) => {
    const cleanCode = normalizeRoomCode(code);
    const room = rooms.get(cleanCode);
    if (!room || room.status !== 'lobby') return;
    const target = room.players.find((p) => p.id === socket.id);
    if (!target) return;
    if (name) target.name = String(name).trim().slice(0, 18) || target.name;
    if (car) target.car = sanitizeCar(car);
    touchRoom(room);
    broadcastRoom(cleanCode);
  });

  socket.on('room:toggle-ready', ({ code } = {}) => {
    const cleanCode = normalizeRoomCode(code);
    const room = rooms.get(cleanCode);
    if (!room || room.status !== 'lobby') return;
    const target = room.players.find((p) => p.id === socket.id);
    if (!target) return;
    target.ready = !target.ready;
    touchRoom(room);
    broadcastRoom(cleanCode);
  });

  socket.on('room:update-settings', ({ code, settings } = {}) => {
    const cleanCode = normalizeRoomCode(code);
    const room = rooms.get(cleanCode);
    if (!room || room.hostId !== socket.id || room.status !== 'lobby') return;
    room.settings = sanitizeRoomSettings(settings, Math.max(2, room.players.length));
    room.targetWords = getTargetWords(room.settings.durationSec);
    touchRoom(room);
    broadcastRoom(cleanCode);
  });

  socket.on('room:start', async ({ code } = {}) => {
    const cleanCode = normalizeRoomCode(code);
    const room = rooms.get(cleanCode);
    if (!room || room.hostId !== socket.id || room.status !== 'lobby') return;

    clearTimers(room);
    touchRoom(room);
    room.targetWords = getTargetWords(room.settings.durationSec);
    const privateRoomText =
      room.settings.gameMode === 'paragraph' && room.settings.textMode === 'paragraph'
        ? await privateStoryHandlers.getAuthorizedParagraphForRoom(
            room.players.map((p) => p.authUserId)
          )
        : null;
    room.text =
      privateRoomText ||
      generateRaceText(
        room.settings.textMode,
        room.settings.textLength,
        room.settings.paragraphLines,
        room.settings.paragraphDifficulty
      );
    room.wordSequence = generateWordSequence(
      room.settings.wordLength,
      Math.max(300, room.targetWords + 80)
    );
    room.letterSequence = generateLetterSequence(
      room.settings.letterCaseMode,
      room.settings.excludeConfusing,
      room.settings.customAlphabet,
      Math.max(650, Math.ceil((room.settings.durationSec / Math.max(0.25, Math.min(room.settings.letterDurationSec, 0.5))) + 120))
    );
    room.status = 'countdown';
    room.countdownValue = 3;
    room.startTimeMs = null;
    room.players.forEach((p) => {
      p.progress = 0;
      p.wpm = 0;
      p.rawWpm = 0;
      p.accuracy = 100;
      p.errors = 0;
      p.completedWords = 0;
      p.correctWords = 0;
      p.correctLetters = 0;
      p.missedLetters = 0;
      p.lpm = 0;
      p.finished = false;
      p.finishTimeMs = null;
    });

    broadcastRoom(cleanCode);

    room.countdownTimer = setInterval(() => {
      if (!rooms.has(cleanCode)) {
        clearTimers(room);
        return;
      }
      room.countdownValue -= 1;
      if (room.countdownValue <= 0) {
        room.countdownValue = 0;
        broadcastRoom(cleanCode);
        clearInterval(room.countdownTimer);
        room.countdownTimer = null;
        room.countdownStartTimer = setTimeout(() => {
          room.countdownStartTimer = null;
          if (!rooms.has(cleanCode) || room.status !== 'countdown') return;
          room.status = 'racing';
          room.startTimeMs = Date.now();
          touchRoom(room);
          broadcastRoom(cleanCode);

          // Server-authoritative race timeout
          room.raceTimeoutTimer = setTimeout(() => {
            if (!rooms.has(cleanCode) || room.status !== 'racing') return;
            room.status = 'finished';
            touchRoom(room);
            broadcastRoom(cleanCode);
          }, room.settings.durationSec * 1000 + 800);
        }, 420);
      } else {
        broadcastRoom(cleanCode);
      }
    }, 780);
  });

  socket.on(
    'race:progress',
    ({ code, progress, wpm, rawWpm, accuracy, errors, completedWords, correctWords, correctLetters, missedLetters, lpm, finished, finishTimeMs } = {}) => {
      const cleanCode = normalizeRoomCode(code);
      const room = rooms.get(cleanCode);
      if (!room || room.status !== 'racing') return;
      const target = room.players.find((p) => p.id === socket.id);
      if (!target || target.finished) return;
      touchRoom(room);

      target.progress = Math.max(0, Math.min(100, Number(progress) || 0));
      target.wpm = Math.max(0, Math.min(320, Math.round(Number(wpm) || 0)));
      target.rawWpm = Math.max(0, Math.min(360, Math.round(Number(rawWpm) || 0)));
      target.accuracy = Math.max(0, Math.min(100, Number(Number(accuracy ?? 100).toFixed(1))));
      target.errors = Math.max(0, Math.round(Number(errors) || 0));
      if (completedWords !== undefined) target.completedWords = Math.max(0, Math.round(Number(completedWords) || 0));
      if (correctWords !== undefined) target.correctWords = Math.max(0, Math.round(Number(correctWords) || 0));
      if (correctLetters !== undefined) target.correctLetters = Math.max(0, Math.round(Number(correctLetters) || 0));
      if (missedLetters !== undefined) target.missedLetters = Math.max(0, Math.round(Number(missedLetters) || 0));
      if (lpm !== undefined) target.lpm = Math.max(0, Math.round(Number(lpm) || 0));

      if (finished && !target.finished) {
        const allowFinish =
          room.settings.gameMode === 'letter-reflex' || Number(progress) >= 99.5;
        if (allowFinish) {
          target.finished = true;
          target.progress = room.settings.gameMode === 'letter-reflex' ? target.progress : 100;
          target.finishTimeMs = Number.isFinite(finishTimeMs)
            ? Math.max(500, finishTimeMs)
            : Date.now() - (room.startTimeMs || Date.now());
        }
      }

      checkAllFinished(room);
      broadcastRoom(cleanCode);
    }
  );

  socket.on('race:timeout', ({ code } = {}) => {
    const cleanCode = normalizeRoomCode(code);
    const room = rooms.get(cleanCode);
    if (!room || room.status !== 'racing') return;
    clearTimers(room);
    room.status = 'finished';
    touchRoom(room);
    broadcastRoom(cleanCode);
  });

  socket.on('room:reset', ({ code } = {}) => {
    const cleanCode = normalizeRoomCode(code);
    const room = rooms.get(cleanCode);
    if (!room || room.hostId !== socket.id) return;
    clearTimers(room);
    room.status = 'lobby';
    room.countdownValue = 3;
    room.startTimeMs = null;
    touchRoom(room);
    room.players.forEach((p) => {
      p.progress = 0;
      p.wpm = 0;
      p.rawWpm = 0;
      p.accuracy = 100;
      p.errors = 0;
      p.completedWords = 0;
      p.correctWords = 0;
      p.correctLetters = 0;
      p.missedLetters = 0;
      p.lpm = 0;
      p.finished = false;
      p.finishTimeMs = null;
    });
    broadcastRoom(cleanCode);
  });

  socket.on('disconnect', () => {
    leaveCurrentRoom(socket);
  });
});

const distDir = path.join(rootDir, 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

server.listen(PORT, () => {
  console.log(`[TypeRacer Server] Listening on http://localhost:${PORT}`);
});
