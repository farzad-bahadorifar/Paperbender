/**
 * ArvanCloud Edge Compute Worker for Paperbender (کاغذافزار)
 * - GET  /api/edge/daily       -> Daily synchronized desk tip & challenge rule
 * - POST /api/edge/score       -> Anti-cheat validation + leaderboard record submission
 * - GET  /api/edge/leaderboard -> Top tactical scores
 *
 * Compatible with Cloudflare/ArvanCloud Edge Worker standard `fetch(request, env)` handler.
 * If an Edge KV namespace binding `PAPERBENDER_KV` is attached, scores persist globally across edges;
 * otherwise it falls back cleanly to in-memory edge isolate storage.
 */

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

const memoryLeaderboard = [];

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Content-Type': 'application/json; charset=utf-8',
  };
}

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: corsHeaders(),
  });
}

function validateMatchSummary(body) {
  if (!body || typeof body !== 'object') return 'Invalid payload';
  const duration = Number(body.durationSeconds);
  const score = Number(body.tacticalScore);
  const folded = Number(body.playerUnitsFolded);
  const crumpled = Number(body.enemyUnitsCrumpled);
  const objSeconds = Number(body.objectiveControlSeconds);

  if (!Number.isFinite(duration) || duration < 8 || duration > 3600) {
    return 'Invalid match duration';
  }
  if (!Number.isFinite(score) || score < 0 || score > 25000) {
    return 'Score out of bounds';
  }
  if (!Number.isFinite(folded) || folded < 0 || folded > 500) {
    return 'Invalid unit count';
  }
  if (!Number.isFinite(crumpled) || crumpled < 0 || crumpled > 500) {
    return 'Invalid defeated count';
  }
  if (!Number.isFinite(objSeconds) || objSeconds < 0 || objSeconds > duration + 5) {
    return 'Objective control duration exceeds match length';
  }

  // Recompute maximum plausible score server-side on the Edge
  const diffMult = body.difficulty === 'hard' ? 1.3 : body.difficulty === 'easy' ? 0.85 : 1.0;
  const maxPlausible = Math.round(
    (1000 + 500 + objSeconds * 6 + crumpled * 35 + 400) * diffMult
  );
  if (score > maxPlausible + 50) {
    return 'Score failed edge integrity verification';
  }

  return null;
}

async function readLeaderboard(env) {
  if (env && env.PAPERBENDER_KV) {
    const raw = await env.PAPERBENDER_KV.get('leaderboard_v1');
    return raw ? JSON.parse(raw) : [];
  }
  return memoryLeaderboard;
}

async function writeLeaderboard(env, entries) {
  if (env && env.PAPERBENDER_KV) {
    await env.PAPERBENDER_KV.put('leaderboard_v1', JSON.stringify(entries));
    return;
  }
  memoryLeaderboard.length = 0;
  memoryLeaderboard.push(...entries);
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders() });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '');

    if (request.method === 'GET' && path.endsWith('/daily')) {
      const dayIdx = new Date().getUTCDate() % DAILY_RULES.length;
      const lb = await readLeaderboard(env);
      const bestScore = lb.length > 0 ? lb[0].score : 0;
      return jsonResponse({
        ...DAILY_RULES[dayIdx],
        bestScore,
        source: 'edge',
      });
    }

    if (request.method === 'GET' && path.endsWith('/leaderboard')) {
      const lb = await readLeaderboard(env);
      return jsonResponse(lb.slice(0, 20));
    }

    if (request.method === 'POST' && path.endsWith('/score')) {
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ error: 'Malformed JSON' }, 400);
      }

      const validationError = validateMatchSummary(body);
      if (validationError) {
        return jsonResponse({ error: validationError }, 422);
      }

      const lb = await readLeaderboard(env);
      const prevBest = lb.length > 0 ? lb[0].score : 0;
      const entry = {
        playerName: String(body.playerName || 'فرمانده مهمان').slice(0, 24),
        commanderId: String(body.commanderId || 'fan_gust'),
        difficulty: String(body.difficulty || 'normal'),
        score: Math.round(Number(body.tacticalScore)),
        durationSeconds: Math.round(Number(body.durationSeconds)),
        createdAt: Date.now(),
      };

      lb.push(entry);
      lb.sort((a, b) => b.score - a.score);
      const trimmed = lb.slice(0, 20);
      await writeLeaderboard(env, trimmed);

      return jsonResponse({
        saved: true,
        isNewRecord: entry.score > prevBest,
        bestScore: trimmed[0]?.score ?? entry.score,
        source: 'edge',
      });
    }

    return jsonResponse({ error: 'Not Found' }, 404);
  },
};
