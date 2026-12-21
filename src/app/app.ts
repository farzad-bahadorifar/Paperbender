import {
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  afterNextRender,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { CommanderEmblemComponent } from './components/commander-emblem';
import { LeaderboardModalComponent } from './components/leaderboard-modal';
import { Local2PBarComponent } from './components/local-2p-bar';
import { SinglePlayerBarComponent } from './components/single-player-bar';
import { TopStatusBarComponent } from './components/top-status-bar';
import { TutorialModalComponent } from './components/tutorial-modal';
import { soundEngine } from './game/audio';
import {
  COMMANDER_ORDER,
  COMMANDERS,
  DIFFICULTIES,
  DIFFICULTY_ORDER,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './game/constants';
import { KaghazAfzarEngine } from './game/engine';
import { KaghazAfzarRenderer } from './game/renderer';
import {
  CommanderId,
  DailyDeskRule,
  Difficulty,
  Faction,
  GameMode,
  HudSnapshot,
  LeaderboardEntry,
  MatchSummary,
  ModuleId,
  UnitType,
} from './game/types';
import { EdgeService } from './services/edge.service';
import { I18nService } from './services/i18n.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    TopStatusBarComponent,
    SinglePlayerBarComponent,
    Local2PBarComponent,
    CommanderEmblemComponent,
    LeaderboardModalComponent,
    TutorialModalComponent,
  ],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnInit {
  private readonly edgeService = inject(EdgeService);
  protected readonly i18n = inject(I18nService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly canvasRef = viewChild.required<ElementRef<HTMLCanvasElement>>('battleCanvas');
  protected readonly containerRef = viewChild.required<ElementRef<HTMLElement>>('canvasContainer');
  protected readonly portraitNameInputRef = viewChild<ElementRef<HTMLInputElement>>('portraitNameInput');

  private engine: KaghazAfzarEngine | null = null;
  private renderer: KaghazAfzarRenderer | null = null;
  private wasPlayingBeforeModal = false;
  private leaderboardRequestSeq = 0;
  private saveRequestSeq = 0;

  protected readonly hud = signal<HudSnapshot | null>(null);
  protected readonly isPortraitMobile = signal(false);
  protected readonly muted = signal(soundEngine.isMuted());
  protected readonly mode = signal<GameMode>('1p');
  protected readonly difficulty = signal<Difficulty>('normal');
  protected readonly p1Commander = signal<CommanderId>('fan_gust');
  protected readonly p2Commander = signal<CommanderId>('archive_stamp');
  protected readonly playerName = signal<string>('');
  protected readonly showPortraitNameModal = signal(false);
  protected readonly tempPlayerName = signal<string>('');
  protected readonly showHelpModal = signal(false);
  protected readonly showLeaderboardModal = signal(false);
  protected readonly leaderboardLoading = signal(false);
  protected readonly leaderboardFilter = signal<Difficulty | 'all'>('all');
  protected readonly leaderboardEntries = signal<LeaderboardEntry[]>([]);
  protected readonly leaderboardSource = signal<'edge' | 'local'>('local');
  protected readonly dailyNote = signal<DailyDeskRule | null>(null);
  protected readonly endSummary = signal<MatchSummary | null>(null);
  protected readonly saveState = signal<{
    status: 'idle' | 'saving' | 'saved' | 'error';
    isNewRecord: boolean;
    source: 'edge' | 'local';
  }>({
    status: 'idle',
    isNewRecord: false,
    source: 'local',
  });

  protected readonly commanderOrder = COMMANDER_ORDER;
  protected readonly commanders = COMMANDERS;
  protected readonly difficultyOrder = DIFFICULTY_ORDER;
  protected readonly difficulties = DIFFICULTIES;

  constructor() {
    afterNextRender(() => {
      this.initGameLoop();
    });
  }

  ngOnInit(): void {
    this.i18n.syncDocumentMeta();
    this.playerName.set(this.edgeService.getSavedPlayerName());
    void this.edgeService.fetchDailyDeskRule(this.i18n.lang()).then((rule) => this.dailyNote.set(rule));
  }

  private syncHudNow(): void {
    if (!this.engine) return;
    soundEngine.setMusicMood(this.engine.getMusicMood(), this.engine.status === 'paused');
    const snap = this.engine.getHudSnapshot();
    this.hud.set(snap);

    if ((snap.status === 'victory' || snap.status === 'defeat') && !this.endSummary()) {
      const summary = this.engine.getMatchSummary();
      this.endSummary.set(summary);
      if (summary.mode === '1p') {
        this.saveMatchSummary(summary);
      } else {
        this.saveState.set({ status: 'idle', isNewRecord: false, source: 'local' });
      }
    }
  }

  private saveMatchSummary(summary: MatchSummary): void {
    const requestSeq = (this.saveRequestSeq ?? 0) + 1;
    this.saveRequestSeq = requestSeq;
    this.saveState.set({ status: 'saving', isNewRecord: false, source: 'local' });
    void this.edgeService
      .submitMatchScore(summary, this.playerName(), this.i18n.lang())
      .then((res) => {
        if (requestSeq !== this.saveRequestSeq || this.endSummary() !== summary) return;
        this.saveState.set({
          status: res.saved ? 'saved' : 'error',
          isNewRecord: res.saved ? res.isNewRecord : false,
          source: res.source,
        });
        void this.edgeService
          .fetchDailyDeskRule(this.i18n.lang())
          .then((rule) => this.dailyNote.set(rule));
      })
      .catch(() => {
        if (requestSeq !== this.saveRequestSeq || this.endSummary() !== summary) return;
        this.saveState.set({ status: 'error', isNewRecord: false, source: 'local' });
      });
  }

  protected retrySaveScore(): void {
    const summary = this.endSummary();
    if (!summary || summary.mode !== '1p' || this.saveState()?.status !== 'error') {
      return;
    }
    this.saveMatchSummary(summary);
  }

  private initGameLoop(): void {
    const engine = new KaghazAfzarEngine(() => this.syncHudNow());
    engine.setLang(this.i18n.lang());
    this.engine = engine;
    this.hud.set(engine.getHudSnapshot());

    const canvas = this.canvasRef().nativeElement;
    const container = this.containerRef().nativeElement;
    const renderer = new KaghazAfzarRenderer(canvas);
    this.renderer = renderer;

    const handleResize = (): void => {
      const activeTag = document.activeElement?.tagName;
      const isEditingText =
        this.showPortraitNameModal() || activeTag === 'INPUT' || activeTag === 'TEXTAREA';

      if (!isEditingText) {
        const isPortraitMedia =
          typeof window.matchMedia === 'function'
            ? window.matchMedia('(orientation: portrait)').matches
            : window.innerHeight > window.innerWidth;
        const portraitMobile =
          window.innerWidth < 768 && (isPortraitMedia || window.innerHeight > window.innerWidth);

        if (this.isPortraitMobile() !== portraitMobile) {
          this.isPortraitMobile.set(portraitMobile);
        }
        renderer.setRotated90(portraitMobile);
      }

      requestAnimationFrame(() => {
        renderer.resize(container.clientWidth, container.clientHeight);
      });
    };

    handleResize();
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);

    let rafId = 0;
    let lastTime = performance.now();
    let lastHudSync = lastTime;

    const loop = (now: number): void => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      engine.update(dt);
      renderer.render(engine, now);

      if (now - lastHudSync >= 100) {
        lastHudSync = now;
        soundEngine.setMusicMood(engine.getMusicMood(), engine.status === 'paused');
        this.hud.set(engine.getHudSnapshot());
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    const onFirstUnlock = (): void => {
      soundEngine.unlock();
      if (soundEngine.isUnlocked()) {
        window.removeEventListener('pointerdown', onFirstUnlock);
        window.removeEventListener('keydown', onFirstUnlock);
      }
    };
    window.addEventListener('pointerdown', onFirstUnlock, { passive: true });
    window.addEventListener('keydown', onFirstUnlock);

    const onVisibilityChange = (): void => {
      soundEngine.setBackgroundSuspended(document.hidden);
      if (document.hidden && engine.status === 'playing') {
        engine.setPaused(true);
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const onKeyDown = (e: KeyboardEvent): void => this.handleKeyDown(e);
    window.addEventListener('keydown', onKeyDown);

    this.destroyRef.onDestroy(() => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
      window.removeEventListener('pointerdown', onFirstUnlock);
      window.removeEventListener('keydown', onFirstUnlock);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('keydown', onKeyDown);
    });
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
      return;
    }

    const engine = this.engine;
    if (!engine) return;

    const key = e.key.toLowerCase();
    if (key === 'escape') {
      if (this.showPortraitNameModal()) {
        this.closePortraitNameModal();
        return;
      }
      if (this.showLeaderboardModal()) {
        this.closeLeaderboard();
        return;
      }
      if (this.showHelpModal()) {
        this.closeHelp();
        return;
      }
      if (engine.status === 'playing' || engine.status === 'paused') {
        e.preventDefault();
        engine.togglePause();
      }
      return;
    }

    if (engine.status !== 'playing') return;

    // Player 1 (Blue, Left)
    if (key === '1' || key === '۱') engine.selectLane('player', 0);
    else if (key === '2' || key === '۲') engine.selectLane('player', 1);
    else if (key === '3' || key === '۳') engine.selectLane('player', 2);
    else if (key === 'q' || key === 'ض') {
      engine.spawnUnit('player', 'star', engine.selectedLanes.player);
    } else if (key === 'w' || key === 'ص') {
      engine.spawnUnit('player', 'rhino', engine.selectedLanes.player);
    } else if (key === 'e' || key === 'ث') {
      engine.spawnUnit('player', 'jet', engine.selectedLanes.player);
    } else if (key === 'r' || key === 'ق' || (engine.mode === '1p' && key === ' ')) {
      if (key === ' ') e.preventDefault();
      engine.triggerCommanderPower('player', engine.selectedLanes.player);
    }

    // Player 2 (Red, Right) in 2P Local Mode
    if (engine.mode === '2p') {
      if (key === '7' || key === '۷' || key === 'j' || key === 'ت') engine.selectLane('enemy', 0);
      else if (key === '8' || key === '۸' || key === 'k' || key === 'ن') engine.selectLane('enemy', 1);
      else if (key === '9' || key === '۹' || key === 'l' || key === 'م') engine.selectLane('enemy', 2);
      else if (key === 'u' || key === 'ع') {
        engine.spawnUnit('enemy', 'star', engine.selectedLanes.enemy);
      } else if (key === 'i' || key === 'ه') {
        engine.spawnUnit('enemy', 'rhino', engine.selectedLanes.enemy);
      } else if (key === 'o' || key === 'خ') {
        engine.spawnUnit('enemy', 'jet', engine.selectedLanes.enemy);
      } else if (key === 'p' || key === 'ح') {
        engine.triggerCommanderPower('enemy', engine.selectedLanes.enemy);
      }
    }
  }

  protected onCanvasPointerDown(e: PointerEvent): void {
    const engine = this.engine;
    const renderer = this.renderer;
    if (!engine || !renderer || engine.status !== 'playing') return;

    const { x, y } = renderer.screenToWorld(e.clientX, e.clientY);
    if (x < 0 || x > WORLD_WIDTH || y < 0 || y > WORLD_HEIGHT) return;

    const laneIdx = y < 220 ? 0 : y <= 380 ? 1 : 2;
    if (engine.mode === '2p') {
      const targetFaction: Faction = x < WORLD_WIDTH / 2 ? 'player' : 'enemy';
      engine.selectLane(targetFaction, laneIdx);
    } else {
      engine.selectLane('player', laneIdx);
    }
  }

  protected onPlayerNameInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.playerName.set(input.value);
    this.edgeService.savePlayerName(input.value);
  }

  protected onPlayerNameFieldClick(): void {
    if (this.isPortraitMobile()) {
      this.openPortraitNameModal();
    }
  }

  protected openPortraitNameModal(): void {
    this.tempPlayerName.set(this.playerName());
    this.showPortraitNameModal.set(true);
    setTimeout(() => {
      this.portraitNameInputRef()?.nativeElement.focus();
    }, 20);
  }

  protected onTempPlayerNameInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.tempPlayerName.set(input.value);
  }

  protected closePortraitNameModal(): void {
    this.showPortraitNameModal.set(false);
  }

  protected savePortraitNameModal(): void {
    const next = this.tempPlayerName();
    this.playerName.set(next);
    this.edgeService.savePlayerName(next);
    this.showPortraitNameModal.set(false);
  }

  protected toggleLang(): void {
    this.i18n.toggleLang();
    this.engine?.setLang(this.i18n.lang());
    void this.edgeService
      .fetchDailyDeskRule(this.i18n.lang())
      .then((rule) => this.dailyNote.set(rule));
  }

  protected startMatch(): void {
    this.showHelpModal.set(false);
    this.showLeaderboardModal.set(false);
    this.wasPlayingBeforeModal = false;

    if (this.isPortraitMobile()) {
      try {
        const orientation = screen.orientation as ScreenOrientation & {
          lock?: (orientation: string) => Promise<void>;
        };
        void orientation?.lock?.('landscape')?.catch(() => {});
      } catch {
        // Ignore if browser does not permit orientation lock outside fullscreen
      }
    }

    this.engine?.setLang(this.i18n.lang());
    this.engine?.configureMatch({
      mode: this.mode(),
      difficulty: this.difficulty(),
      p1Commander: this.p1Commander(),
      p2Commander: this.p2Commander(),
    });
    // configureMatch synchronously refreshes the HUD with the previous match's status.
    this.endSummary.set(null);
    this.saveRequestSeq = (this.saveRequestSeq ?? 0) + 1;
    this.saveState.set({ status: 'idle', isNewRecord: false, source: 'local' });
    this.engine?.startMatch();
  }

  protected restartMatch(): void {
    this.startMatch();
  }

  protected backToMenu(): void {
    this.endSummary.set(null);
    this.saveRequestSeq = (this.saveRequestSeq ?? 0) + 1;
    this.saveState.set({ status: 'idle', isNewRecord: false, source: 'local' });
    this.showHelpModal.set(false);
    this.showLeaderboardModal.set(false);
    this.wasPlayingBeforeModal = false;
    this.engine?.reset('start');
  }

  protected openMenuOrPause(): void {
    if (!this.engine) return;
    if (this.engine.status === 'playing') {
      this.engine.setPaused(true);
    } else if (this.engine.status === 'paused') {
      this.backToMenu();
    }
  }

  protected togglePause(): void {
    if (this.showHelpModal()) {
      this.closeHelp();
      return;
    }
    if (this.showLeaderboardModal()) {
      this.closeLeaderboard();
      return;
    }
    this.engine?.togglePause();
  }

  protected openHelp(): void {
    if (this.engine?.status === 'playing') {
      this.wasPlayingBeforeModal = true;
      this.engine.setPaused(true);
    }
    this.showLeaderboardModal.set(false);
    this.showHelpModal.set(true);
  }

  protected closeHelp(): void {
    this.showHelpModal.set(false);
    if (this.wasPlayingBeforeModal && this.engine?.status === 'paused') {
      this.wasPlayingBeforeModal = false;
      this.engine.setPaused(false);
    }
  }

  protected openLeaderboard(initialDiff?: Difficulty | 'all'): void {
    if (this.engine?.status === 'playing') {
      this.wasPlayingBeforeModal = true;
      this.engine.setPaused(true);
    }
    this.showHelpModal.set(false);
    this.showLeaderboardModal.set(true);
    const filter = initialDiff ?? (this.mode() === '1p' ? this.difficulty() : 'all');
    this.loadLeaderboard(filter);
  }

  protected loadLeaderboard(filter: Difficulty | 'all'): void {
    const requestSeq = (this.leaderboardRequestSeq ?? 0) + 1;
    this.leaderboardRequestSeq = requestSeq;
    this.leaderboardFilter.set(filter);
    this.leaderboardLoading.set(true);
    void this.edgeService
      .fetchLeaderboard(filter)
      .then((res) => {
        if (requestSeq !== this.leaderboardRequestSeq) return;
        this.leaderboardEntries.set(res.entries);
        this.leaderboardSource.set(res.source);
        this.leaderboardLoading.set(false);
      })
      .catch(() => {
        if (requestSeq !== this.leaderboardRequestSeq) return;
        this.leaderboardEntries.set([]);
        this.leaderboardSource.set('local');
        this.leaderboardLoading.set(false);
      });
  }

  protected closeLeaderboard(): void {
    this.leaderboardRequestSeq = (this.leaderboardRequestSeq ?? 0) + 1;
    this.leaderboardLoading.set(false);
    this.showLeaderboardModal.set(false);
    if (this.wasPlayingBeforeModal && this.engine?.status === 'paused') {
      this.wasPlayingBeforeModal = false;
      this.engine.setPaused(false);
    }
  }

  protected toggleMute(): void {
    const next = !this.muted();
    soundEngine.setMuted(next);
    this.muted.set(next);
  }

  protected onSelectLane(faction: Faction, laneIdx: number): void {
    this.engine?.selectLane(faction, laneIdx);
  }

  protected onSpawnUnit(faction: Faction, unitType: UnitType): void {
    if (!this.engine) return;
    this.engine.spawnUnit(faction, unitType, this.engine.selectedLanes[faction]);
  }

  protected onUsePower(faction: Faction): void {
    if (!this.engine) return;
    this.engine.triggerCommanderPower(faction, this.engine.selectedLanes[faction]);
  }

  protected onUpgradeModule(faction: Faction, moduleId: ModuleId): void {
    this.engine?.upgradeModule(faction, moduleId);
  }
}
