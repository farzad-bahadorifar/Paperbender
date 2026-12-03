import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve('dist/paperbender/browser');
const outFile = path.resolve('dist/paperbender-arvan-edge.js');

if (!fs.existsSync(distDir)) {
  console.error(`Missing build output at ${distDir}. Run "npm run build -- --configuration production" first.`);
  process.exit(1);
}

const files = fs.readdirSync(distDir);
const assets = {};

const mimeMap = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

for (const name of files) {
  const fullPath = path.join(distDir, name);
  if (!fs.statSync(fullPath).isFile()) continue;
  const ext = path.extname(name).toLowerCase();
  const mime = mimeMap[ext];
  if (!mime) continue;
  const content = fs.readFileSync(fullPath, 'utf8');
  assets['/' + name] = { mime, body: content };
}

if (!assets['/index.html']) {
  console.error('index.html not found in dist/paperbender/browser');
  process.exit(1);
}

const workerCode = `'use strict';

// ============================================================================
// Paperbender (کاغذافزار) — Self-Contained ArvanCloud Edge Compute Worker
// Serves the Angular + Canvas game AND handles /api/edge/* Leaderboard & Anti-Cheat
// ============================================================================

const ASSETS = ${JSON.stringify(assets)};

const DAILY_RULES = [
  {
    id: 'edge-daily-01',
    title: 'قانون امروز لبه آروان',
    description: 'تصرف دسته کاغذ طلایی در لاین وسط، درآمد برگه را تقریباً دو برابر می‌کند.',
  },
  {
    id: 'edge-daily-02',
    title: 'چالش امروز لبه آروان',
    description: 'کرگدن به موشک شلیک نمی‌کند؛ همیشه کنار کرگدن یک ستاره بفرستید.',
  },
  {
    id: 'edge-daily-03',
    title: 'چالش امروز لبه آروان',
    description: 'بازی در درجه «سخت» ضریب امتیاز ×۱.۳ به امتیاز نهایی اضافه می‌کند.',
  },
];

const memoryLeaderboards = { easy: [], normal: [], hard: [] };

function corsHeaders(extra = {}) {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    ...extra,
  };
}

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: corsHeaders({ 'Content-Type': 'application/json; charset=utf-8' }),
  });
}

function normalizeDiff(diff) {
  return diff === 'easy' || diff === 'hard' ? diff : 'normal';
}

function validateMatchSummary(body) {
  if (!body || typeof body !== 'object') return 'Invalid payload';
  const duration = Number(body.durationSeconds);
  const score = Number(body.tacticalScore);
  const folded = Number(body.playerUnitsFolded);
  const crumpled = Number(body.enemyUnitsCrumpled);
  const objSeconds = Number(body.objectiveControlSeconds);

  if (!Number.isFinite(duration) || duration < 5 || duration > 3600) return 'Invalid duration';
  if (!Number.isFinite(score) || score < 0 || score > 25000) return 'Score out of bounds';
  if (!Number.isFinite(folded) || folded < 0 || folded > 500) return 'Invalid unit count';
  if (!Number.isFinite(crumpled) || crumpled < 0 || crumpled > 500) return 'Invalid defeated count';
  if (!Number.isFinite(objSeconds) || objSeconds < 0 || objSeconds > duration + 5) {
    return 'Objective control duration exceeds match length';
  }

  const diffMult = body.difficulty === 'hard' ? 1.3 : body.difficulty === 'easy' ? 0.85 : 1.0;
  const maxPlausible = Math.round(
    (1000 + 500 + objSeconds * 6 + crumpled * 35 + 400) * diffMult
  );
  if (score > maxPlausible + 50) return 'Score failed edge integrity verification';

  return null;
}

async function handleRequest(request) {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders() });
  }

  const url = new URL(request.url);
  const path = url.pathname.replace(/\\/+$/, '') || '/';

  // 1. Edge API Endpoints
  if (path === '/api/edge/daily' && request.method === 'GET') {
    const dayIdx = new Date().getUTCDate() % DAILY_RULES.length;
    const bestScore = Math.max(
      memoryLeaderboards.easy[0]?.score || 0,
      memoryLeaderboards.normal[0]?.score || 0,
      memoryLeaderboards.hard[0]?.score || 0
    );
    return jsonResponse({ ...DAILY_RULES[dayIdx], bestScore, source: 'edge' });
  }

  if (path === '/api/edge/leaderboard' && request.method === 'GET') {
    const diffParam = url.searchParams.get('difficulty');
    if (diffParam === 'easy' || diffParam === 'normal' || diffParam === 'hard') {
      return jsonResponse((memoryLeaderboards[diffParam] || []).slice(0, 20));
    }
    const merged = [
      ...memoryLeaderboards.easy,
      ...memoryLeaderboards.normal,
      ...memoryLeaderboards.hard,
    ]
      .sort((a, b) => b.score - a.score)
      .slice(0, 20);
    return jsonResponse(merged);
  }

  if (path === '/api/edge/score' && request.method === 'POST') {
    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: 'Malformed JSON' }, 400);
    }

    const validationError = validateMatchSummary(body);
    if (validationError) return jsonResponse({ error: validationError }, 422);

    const diff = normalizeDiff(body.difficulty);
    const list = memoryLeaderboards[diff];
    const prevBest = list.length > 0 ? list[0].score : 0;

    const entry = {
      playerName: String(body.playerName || 'فرمانده مهمان').slice(0, 24),
      commanderId: String(body.commanderId || 'fan_gust'),
      difficulty: diff,
      score: Math.round(Number(body.tacticalScore)),
      durationSeconds: Math.round(Number(body.durationSeconds)),
      createdAt: Date.now(),
    };

    list.push(entry);
    list.sort((a, b) => b.score - a.score);
    memoryLeaderboards[diff] = list.slice(0, 20);

    return jsonResponse({
      saved: true,
      isNewRecord: entry.score > prevBest,
      bestScore: memoryLeaderboards[diff][0]?.score ?? entry.score,
      source: 'edge',
    });
  }

  // 2. Static Game Assets + SPA Fallback
  const asset = ASSETS[path] || ASSETS['/index.html'];
  const isHtml = asset === ASSETS['/index.html'];
  return new Response(asset.body, {
    status: 200,
    headers: {
      'Content-Type': asset.mime,
      'Cache-Control': isHtml ? 'no-cache' : 'public, max-age=86400',
    },
  });
}

addEventListener('fetch', (event) => {
  event.respondWith(handleRequest(event.request));
});
`;

fs.writeFileSync(outFile, workerCode, 'utf8');
const kb = (Buffer.byteLength(workerCode, 'utf8') / 1024).toFixed(1);
console.log(`Generated ArvanCloud Edge single-file worker: ${outFile} (${kb} KB)`);
