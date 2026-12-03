/**
 * ArvanCloud Edge Compute Lightweight Proxy + Leaderboard Worker (~5 KB)
 * - Use `dist/paperbender-arvan-edge.js` for 100% self-contained single-file hosting,
 *   OR use this lightweight `edge/worker.js` if you want static assets proxied from
 *   GitHub Pages while running Edge Leaderboard + Anti-Cheat + Daily Challenge on ArvanEdge.
 */
'use strict';

const PAGES_ORIGIN = 'https://farzad-bahadorifar.github.io/Paperbender';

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
  const path = url.pathname.replace(/\/+$/, '') || '/';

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

  // Proxy static assets cleanly from GitHub Pages with base-path rewrite
  const upstreamPath = path === '/' ? '/index.html' : path;
  const upstreamRes = await fetch(`${PAGES_ORIGIN}${upstreamPath}`);
  const headers = new Headers(upstreamRes.headers);
  headers.delete('content-security-policy');

  if (upstreamPath === '/index.html') {
    let html = await upstreamRes.text();
    html = html.replace('<base href="/Paperbender/">', '<base href="/">');
    return new Response(html, {
      status: upstreamRes.status,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    });
  }

  return new Response(upstreamRes.body, {
    status: upstreamRes.status,
    headers,
  });
}

addEventListener('fetch', (event) => {
  event.respondWith(handleRequest(event.request));
});
