/**
 * ArvanCloud Edge Compute Worker for Paperbender (کاغذافزار)
 * - GET  /api/edge/daily       -> Daily synchronized desk tip & challenge rule
 * - POST /api/edge/score       -> Anti-cheat validation + difficulty-scoped leaderboard submission
 * - GET  /api/edge/leaderboard -> Top tactical scores (optional ?difficulty=easy|normal|hard)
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

const memoryLeaderboards = { easy: [], normal: [], hard: [] };

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Content-Type': 'application/json; charset=utf-8',
  };
}

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), { status, headers: corsHeaders() });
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

  if (!Number.isFinite(duration) || duration < 8 || duration > 3600) return 'Invalid duration';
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

async function readAllLeaderboards(env) {
  if (env && env.PAPERBENDER_KV) {
    const raw = await env.PAPERBENDER_KV.get('leaderboard_v2');
    return raw ? JSON.parse(raw) : { easy: [], normal: [], hard: [] };
  }
  return memoryLeaderboards;
}

async function writeAllLeaderboards(env, data) {
  if (env && env.PAPERBENDER_KV) {
    await env.PAPERBENDER_KV.put('leaderboard_v2', JSON.stringify(data));
    return;
  }
  memoryLeaderboards.easy = data.easy;
  memoryLeaderboards.normal = data.normal;
  memoryLeaderboards.hard = data.hard;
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
      const all = await readAllLeaderboards(env);
      const bestScore = Math.max(
        all.easy[0]?.score || 0,
        all.normal[0]?.score || 0,
        all.hard[0]?.score || 0
      );
      return jsonResponse({ ...DAILY_RULES[dayIdx], bestScore, source: 'edge' });
    }

    if (request.method === 'GET' && path.endsWith('/leaderboard')) {
      const diffParam = url.searchParams.get('difficulty');
      const all = await readAllLeaderboards(env);
      if (diffParam === 'easy' || diffParam === 'normal' || diffParam === 'hard') {
        return jsonResponse((all[diffParam] || []).slice(0, 20));
      }
      const merged = [...(all.easy || []), ...(all.normal || []), ...(all.hard || [])]
        .sort((a, b) => b.score - a.score)
        .slice(0, 20);
      return jsonResponse(merged);
    }

    if (request.method === 'POST' && path.endsWith('/score')) {
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ error: 'Malformed JSON' }, 400);
      }

      const validationError = validateMatchSummary(body);
      if (validationError) return jsonResponse({ error: validationError }, 422);

      const diff = normalizeDiff(body.difficulty);
      const all = await readAllLeaderboards(env);
      const list = all[diff] || [];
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
      all[diff] = list.slice(0, 20);
      await writeAllLeaderboards(env, all);

      return jsonResponse({
        saved: true,
        isNewRecord: entry.score > prevBest,
        bestScore: all[diff][0]?.score ?? entry.score,
        source: 'edge',
      });
    }

    return jsonResponse({ error: 'Not Found' }, 404);
  },
};
