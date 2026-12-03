import { Injectable } from '@angular/core';
import {
  DailyDeskRule,
  Difficulty,
  LeaderboardEntry,
  MatchSummary,
  ScoreSubmissionResult,
} from '../game/types';
import { Lang } from './i18n.service';

const STORAGE_KEY_HISTORY = 'kaghazafzar_history_v1';
const STORAGE_KEY_BEST = 'kaghazafzar_best_v1';
const STORAGE_KEY_LEADERBOARD = 'kaghazafzar_leaderboard_v2';
const STORAGE_KEY_PLAYER_NAME = 'kaghazafzar_player_name_v1';

const DAILY_NOTES: Record<Lang, readonly Omit<DailyDeskRule, 'bestScore'>[]> = {
  fa: [
    {
      id: 'note-01',
      title: 'نکته امروز',
      description: 'اگر مصرف ظرفیت میز از سقف بیشتر شود، میز شلوغ می‌شود و منگنه‌زن خاموش می‌گردد!',
    },
    {
      id: 'note-02',
      title: 'نکته امروز',
      description: 'کرگدن به موشک شلیک نمی‌کند؛ همیشه کنار کرگدن یک ستاره بفرستید.',
    },
    {
      id: 'note-03',
      title: 'نکته امروز',
      description: 'بازی در درجه «سخت» ضریب امتیاز ×۱.۳ به امتیاز نهایی اضافه می‌کند.',
    },
  ],
  en: [
    {
      id: 'note-01',
      title: 'Desk Tip',
      description: 'If modules exceed Desk Capacity, the desk gets cluttered and your Auto-Stapler shuts down!',
    },
    {
      id: 'note-02',
      title: 'Tactical Tip',
      description: 'Cardboard Rhinos cannot hit air Jets; always escort them with a Folded Star.',
    },
    {
      id: 'note-03',
      title: 'Competition Tip',
      description: 'Playing on Hard difficulty awards a ×1.3 tactical score multiplier!',
    },
  ],
};

@Injectable({ providedIn: 'root' })
export class EdgeService {
  private getEdgeBaseUrl(): string | null {
    const win = window as Window & { __PAPERBENDER_EDGE_URL__?: string };
    const url = win.__PAPERBENDER_EDGE_URL__?.trim();
    if (url) return url.replace(/\/+$/, '');
    if (typeof window !== 'undefined' && window.location.hostname.endsWith('.arvanedge.ir')) {
      return '/api/edge';
    }
    return null;
  }

  getSavedPlayerName(): string {
    try {
      return localStorage.getItem(STORAGE_KEY_PLAYER_NAME) || '';
    } catch {
      return '';
    }
  }

  savePlayerName(name: string): void {
    try {
      const clean = name.trim().slice(0, 20);
      if (clean) localStorage.setItem(STORAGE_KEY_PLAYER_NAME, clean);
      else localStorage.removeItem(STORAGE_KEY_PLAYER_NAME);
    } catch {
      // Ignore storage errors
    }
  }

  private async fetchWithTimeout(url: string, init?: RequestInit, timeoutMs = 2500): Promise<Response> {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { ...init, signal: controller.signal });
    } finally {
      window.clearTimeout(timer);
    }
  }

  async fetchDailyDeskRule(lang: Lang = 'fa'): Promise<DailyDeskRule> {
    const bestRaw = localStorage.getItem(STORAGE_KEY_BEST);
    const localBest = bestRaw ? parseInt(bestRaw, 10) || 0 : 0;

    const baseUrl = this.getEdgeBaseUrl();
    if (baseUrl && lang === 'fa') {
      try {
        const res = await this.fetchWithTimeout(`${baseUrl}/daily`);
        if (res.ok) {
          const data = (await res.json()) as Partial<DailyDeskRule>;
          if (data.title && data.description) {
            return {
              id: data.id ?? 'edge-daily',
              title: data.title,
              description: data.description,
              bestScore: Math.max(localBest, data.bestScore ?? 0),
              source: 'edge',
            };
          }
        }
      } catch {
        // Fallback to local rule
      }
    }

    const list = DAILY_NOTES[lang];
    const dayIndex = new Date().getDate() % list.length;
    const note = list[dayIndex] ?? list[0];
    return {
      ...note,
      bestScore: localBest,
      source: 'local',
    };
  }

  async submitMatchScore(
    summary: MatchSummary,
    playerName?: string,
    lang: Lang = 'fa'
  ): Promise<ScoreSubmissionResult> {
    const defaultNick = lang === 'en' ? 'Guest Commander' : 'فرمانده مهمان';
    const nickname = (playerName?.trim() || this.getSavedPlayerName() || defaultNick).slice(0, 20);
    const prevBest = parseInt(localStorage.getItem(STORAGE_KEY_BEST) || '0', 10) || 0;
    const isNewRecord = summary.tacticalScore > prevBest;
    const localBest = isNewRecord ? summary.tacticalScore : prevBest;

    try {
      if (isNewRecord) {
        localStorage.setItem(STORAGE_KEY_BEST, String(localBest));
      }
      const rawHistory = localStorage.getItem(STORAGE_KEY_HISTORY);
      const history = rawHistory ? (JSON.parse(rawHistory) as unknown[]) : [];
      history.unshift({ ...summary, playerName: nickname, timestamp: Date.now() });
      localStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(history.slice(0, 20)));

      const rawLb = localStorage.getItem(STORAGE_KEY_LEADERBOARD);
      const allLb: Record<Difficulty, LeaderboardEntry[]> = rawLb
        ? (JSON.parse(rawLb) as Record<Difficulty, LeaderboardEntry[]>)
        : { easy: [], normal: [], hard: [] };

      const bucket = allLb[summary.difficulty] ?? [];
      bucket.push({
        playerName: nickname,
        commanderId: summary.commanderId,
        difficulty: summary.difficulty,
        score: summary.tacticalScore,
        durationSeconds: summary.durationSeconds,
        createdAt: Date.now(),
      });
      bucket.sort((a, b) => b.score - a.score);
      allLb[summary.difficulty] = bucket.slice(0, 15);
      localStorage.setItem(STORAGE_KEY_LEADERBOARD, JSON.stringify(allLb));
    } catch {
      // Ignore storage quota errors
    }

    const baseUrl = this.getEdgeBaseUrl();
    if (baseUrl) {
      try {
        const res = await this.fetchWithTimeout(`${baseUrl}/score`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...summary, playerName: nickname }),
        });
        if (res.ok) {
          const data = (await res.json()) as Partial<ScoreSubmissionResult>;
          return {
            saved: true,
            isNewRecord: data.isNewRecord ?? isNewRecord,
            bestScore: Math.max(localBest, data.bestScore ?? localBest),
            source: 'edge',
          };
        }
      } catch {
        // Fallback to local
      }
    }

    return { saved: true, isNewRecord, bestScore: localBest, source: 'local' };
  }

  async fetchLeaderboard(
    difficulty: Difficulty | 'all' = 'all'
  ): Promise<{ entries: LeaderboardEntry[]; source: 'edge' | 'local' }> {
    const baseUrl = this.getEdgeBaseUrl();
    if (baseUrl) {
      try {
        const qs = difficulty === 'all' ? '' : `?difficulty=${difficulty}`;
        const res = await this.fetchWithTimeout(`${baseUrl}/leaderboard${qs}`);
        if (res.ok) {
          const entries = (await res.json()) as LeaderboardEntry[];
          return { entries, source: 'edge' };
        }
      } catch {
        // Fallback to local
      }
    }

    try {
      const rawLb = localStorage.getItem(STORAGE_KEY_LEADERBOARD);
      if (!rawLb) return { entries: [], source: 'local' };
      const allLb = JSON.parse(rawLb) as Record<Difficulty, LeaderboardEntry[]>;
      if (difficulty === 'all') {
        const merged = [...(allLb.easy ?? []), ...(allLb.normal ?? []), ...(allLb.hard ?? [])]
          .sort((a, b) => b.score - a.score)
          .slice(0, 20);
        return { entries: merged, source: 'local' };
      }
      return { entries: allLb[difficulty] ?? [], source: 'local' };
    } catch {
      return { entries: [], source: 'local' };
    }
  }
}
