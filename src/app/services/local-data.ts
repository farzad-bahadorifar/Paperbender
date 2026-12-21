import type { Difficulty, LeaderboardEntry, MatchSummary } from '../game/types';
import { logger } from './logger';

type HistoryEntry = MatchSummary & { playerName: string; timestamp: number };
type Scores = {
  best: number;
  history: HistoryEntry[];
  leaderboard: Record<Difficulty, LeaderboardEntry[]>;
};

const version = 1;
const scoreKey = 'paperbender_scores';
const difficulties: Difficulty[] = ['easy', 'normal', 'hard'];

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function number(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function common(row: Record<string, unknown>): boolean {
  return typeof row['playerName'] === 'string' &&
    difficulties.some(d => d === row['difficulty']) &&
    ['fan_gust', 'archive_stamp', 'ink_spring'].some(id => id === row['commanderId']) &&
    number(row['durationSeconds']);
}

function entry(row: unknown): row is LeaderboardEntry {
  return object(row) && common(row) && number(row['score']) && number(row['createdAt']);
}

function match(row: unknown): row is HistoryEntry {
  return object(row) && common(row) && row['mode'] === '1p' &&
    typeof row['victory'] === 'boolean' &&
    ['timestamp', 'tacticalScore', 'diffMult', 'playerUnitsFolded', 'enemyUnitsFolded',
      'enemyUnitsCrumpled', 'playerUnitsCrumpled', 'objectiveControlSeconds',
      'enemyObjectiveControlSeconds'].every(field => number(row[field]));
}

function validScores(value: unknown): value is Scores {
  if (!object(value) || !number(value['best'])) return false;
  const history = value['history'];
  const board = value['leaderboard'];
  return Array.isArray(history) && history.every(match) && object(board) &&
    difficulties.every(d => {
      const rows = board[d];
      return Array.isArray(rows) && rows.every(row => entry(row) && row.difficulty === d);
    });
}

function legacyScores(): Scores {
  const best = localStorage.getItem('kaghazafzar_best_v1') ?? '0';
  const history: unknown = JSON.parse(localStorage.getItem('kaghazafzar_history_v1') ?? '[]');
  const flat: unknown = JSON.parse(localStorage.getItem('kaghazafzar_leaderboard_v1') ?? '[]');
  const grouped: unknown = JSON.parse(localStorage.getItem('kaghazafzar_leaderboard_v2') ??
    '{"easy":[],"normal":[],"hard":[]}');
  const scores = { best: Number(best), history, leaderboard: grouped };
  if (!/^\d+$/.test(best) || !validScores(scores) || !Array.isArray(flat) || !flat.every(entry)) {
    throw new Error('Invalid legacy scores');
  }

  // Merge overlapping layouts without truncating the migration snapshot.
  for (const row of flat) {
    const bucket = scores.leaderboard[row.difficulty];
    if (!bucket.some(other => other.createdAt === row.createdAt && other.score === row.score &&
      other.playerName === row.playerName && other.commanderId === row.commanderId &&
      other.durationSeconds === row.durationSeconds)) bucket.push(row);
  }
  for (const d of difficulties) {
    const rows = scores.leaderboard[d];
    rows.sort((a, b) => b.score - a.score);
    scores.best = Math.max(scores.best, rows[0]?.score ?? 0);
  }
  for (const row of scores.history) scores.best = Math.max(scores.best, row.tacticalScore);
  return scores;
}

function write(key: string, data: unknown): boolean {
  try {
    const raw = JSON.stringify({ schemaVersion: version, data });
    localStorage.setItem(key, raw);
    const verified = localStorage.getItem(key) === raw;
    if (!verified) logger.warn('storage.verify_failed');
    return verified;
  } catch {
    logger.warn('storage.write_failed');
    return false;
  }
}

// Never turn an unreadable or newer snapshot into writable defaults.
function read<T>(
  key: string,
  legacy: () => T,
  valid: (data: unknown) => data is T,
  migrate = true,
): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (raw !== null) {
      const snapshot: unknown = JSON.parse(raw);
      if (object(snapshot) && snapshot['schemaVersion'] === version && valid(snapshot['data'])) {
        return snapshot['data'];
      }
      logger.warn('storage.invalid_snapshot');
      return null;
    }
    const data = legacy();
    if (!valid(data)) {
      logger.warn('storage.invalid_snapshot');
      return null;
    }
    // A caller preparing an update will commit the migration and change together.
    if (migrate) write(key, data);
    return data;
  } catch {
    logger.warn('storage.read_failed');
    return null;
  }
}

export function readScores(): Scores | null {
  return read(scoreKey, legacyScores, validScores);
}

export function saveMatch(summary: MatchSummary, playerName: string) {
  const scores = read(scoreKey, legacyScores, validScores, false);
  const failed = { saved: false, bestScore: scores?.best ?? 0, isNewRecord: false };
  const timestamp = Date.now();
  const row = { ...summary, playerName, timestamp };
  if (!scores || !match(row)) return failed;
  const isNewRecord = summary.tacticalScore > scores.best;
  scores.best = Math.max(scores.best, summary.tacticalScore);
  scores.history = [row, ...scores.history].slice(0, 20);
  const bucket = scores.leaderboard[summary.difficulty];
  bucket.push({ playerName, commanderId: summary.commanderId, difficulty: summary.difficulty,
    score: summary.tacticalScore, durationSeconds: summary.durationSeconds, createdAt: timestamp });
  bucket.sort((a, b) => b.score - a.score);
  scores.leaderboard[summary.difficulty] = bucket.slice(0, 15);
  return write(scoreKey, scores) ? { saved: true, bestScore: scores.best, isNewRecord } : failed;
}

function preference<T>(key: string, legacy: () => T, valid: (value: unknown) => value is T, fallback: T) {
  return {
    get: () => read(key, legacy, valid) ?? fallback,
    set: (value: T) => valid(value) && read(key, legacy, valid, false) !== null && write(key, value),
  };
}

export const playerNameStore = preference('paperbender_name',
  () => localStorage.getItem('kaghazafzar_player_name_v1') ?? '',
  (value): value is string => typeof value === 'string', '');

export const languageStore = preference<string>('paperbender_language',
  () => localStorage.getItem('kaghazafzar_lang_v1') ?? 'fa',
  (value): value is 'fa' | 'en' => value === 'fa' || value === 'en', 'fa');

export const mutedStore = preference('paperbender_sound_muted',
  (): boolean => JSON.parse(localStorage.getItem('paperbender_muted') ?? 'false'),
  (value): value is boolean => typeof value === 'boolean', false);
