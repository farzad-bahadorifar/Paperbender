import { Injectable } from '@angular/core';
import {
  DailyDeskRule,
  Difficulty,
  LeaderboardEntry,
  MatchSummary,
  ScoreSubmissionResult,
} from '../game/types';
import { Lang } from './i18n.service';

import { playerNameStore, readScores, saveMatch } from './local-data';
import { logger } from './logger';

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
    return playerNameStore.get();
  }

  savePlayerName(name: string): void {
    playerNameStore.set(name.trim().slice(0, 20));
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
    const localBest = readScores()?.best ?? 0;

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
        logger.warn('edge.daily_failed', res.status);
      } catch {
        logger.warn('edge.daily_failed');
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
    const local = saveMatch(summary, nickname);
    const { bestScore: localBest, isNewRecord } = local;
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
          if (data.saved !== true) {
            logger.warn('edge.score_failed', res.status);
            return { ...local, source: 'local' };
          }
          return {
            saved: true,
            isNewRecord: data.isNewRecord ?? isNewRecord,
            bestScore: Math.max(localBest, data.bestScore ?? localBest),
            source: 'edge',
          };
        }
        logger.warn('edge.score_failed', res.status);
      } catch {
        logger.warn('edge.score_failed');
      }
    }

    return { ...local, source: 'local' };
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
        logger.warn('edge.leaderboard_failed', res.status);
      } catch {
        logger.warn('edge.leaderboard_failed');
      }
    }

    const board = readScores()?.leaderboard;
    if (!board) return { entries: [], source: 'local' };
    const entries = difficulty === 'all'
      ? [...board.easy, ...board.normal, ...board.hard].sort((a, b) => b.score - a.score).slice(0, 20)
      : board[difficulty].slice(0, 15);
    return { entries, source: 'local' };
  }
}
