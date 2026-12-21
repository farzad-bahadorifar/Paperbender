import { test } from 'node:test';
import assert from 'node:assert/strict';
import '@angular/compiler';
import { signal } from '@angular/core';
import { App } from '../src/app/app.ts';
import { KaghazAfzarEngine } from '../src/app/game/engine.ts';
import { getEffectiveUnitCost } from '../src/app/game/constants.ts';

function playing(mode = '2p', difficulty = 'normal') {
  const engine = new KaghazAfzarEngine();
  engine.configureMatch({ mode, difficulty });
  engine.startMatch();
  return engine;
}

test('spawning spends once, respects cooldown and pauses simulation', () => {
  const game = playing();
  const funds = game.sheets.player;
  assert.equal(game.spawnUnit('player', 'star', 1), true);
  assert.equal(game.spawnUnit('player', 'star', 1), false);
  assert.equal(game.sheets.player, funds - getEffectiveUnitCost('fan_gust', 'star'));
  assert.equal(game.getMatchSummary().playerUnitsFolded, 1);
  game.setPaused(true);
  game.update(1);
  assert.equal(game.matchTime, 0);
  assert.equal(game.spawnUnit('player', 'jet', 0), false);
  game.setPaused(false);
  game.update(1);
  assert.equal(game.matchTime, 0.05);
  game.sheets.player = 0;
  assert.equal(game.spawnUnit('player', 'jet', 0), false);
  assert.equal(game.units.length, 1);
});

test('desk overload suspends turret cooldown until capacity increases', () => {
  const game = playing();
  game.modules.player = { workboard: 0, stapler: 1, cutter: 2 };
  game.bases.player.turretCooldown = 1;
  assert.deepEqual(game.getDeskStats('player'), { used: 6, capacity: 4, overloaded: true });
  game.update(0.05);
  assert.equal(game.bases.player.turretCooldown, 1);
  game.modules.player.workboard++;
  game.update(0.05);
  assert.equal(game.bases.player.turretCooldown, 0.95);
});

test('objective income and control time accrue, then reset on a new match', () => {
  const game = playing();
  const base = game.getIncomeRate('player');
  game.objective.owner = 'player';
  assert.ok(game.getIncomeRate('player') > base);
  for (let i = 0; i < 20; i++) game.update(0.05);
  assert.equal(game.getMatchSummary().objectiveControlSeconds, 1);
  game.startMatch();
  assert.equal(game.getMatchSummary().objectiveControlSeconds, 0);
  assert.equal(game.getIncomeRate('player'), base);
});

// Victory at 100s: 1000 + 250 HP + 60 control + 105 kills + 260 speed.
// Defeat at zero HP: 250 + 60 control + 105 kills.
for (const [mode, difficulty, victory, defeat] of [
  ['1p', 'easy', 1424, 353], ['1p', 'normal', 1675, 415],
  ['1p', 'hard', 2178, 540], ['2p', 'hard', 1675, 415],
]) {
  test(mode + ' ' + difficulty + ' scores both outcomes with rounding', () => {
    const game = playing(mode, difficulty);
    game.matchTime = 100;
    game.telemetry.playerObjectiveSeconds = 10;
    game.telemetry.enemyUnitsCrumpled = 3;
    game.bases.player.hp = game.bases.player.maxHp / 2;
    game.status = 'victory';
    assert.equal(game.getMatchSummary().tacticalScore, victory);
    game.status = 'defeat';
    game.bases.player.hp = 0;
    assert.equal(game.getMatchSummary().tacticalScore, defeat);
  });
}

test('late victory has no negative speed bonus', () => {
  const game = playing();
  game.matchTime = 600;
  game.status = 'victory';
  assert.equal(game.getMatchSummary().tacticalScore, 1500);
});

// Use the actual UI methods and synchronous engine callback without booting a DOM.
function harness(mode) {
  const submissions = [];
  const app = Object.assign(Object.create(App.prototype), {
    mode: signal(mode), difficulty: signal('normal'), i18n: { lang: signal('en') },
    p1Commander: signal('fan_gust'), p2Commander: signal('archive_stamp'),
    hud: signal(null), saveState: signal(null), endSummary: signal(null),
    showHelpModal: signal(false), showLeaderboardModal: signal(false),
    isPortraitMobile: signal(false), playerName: signal(''), dailyNote: signal(null),
    edgeService: {
      async submitMatchScore(summary) {
        submissions.push(summary);
        return { saved: true, isNewRecord: false, source: 'local' };
      },
      async fetchDailyDeskRule() { return null; },
    },
  });
  app.engine = new KaghazAfzarEngine(() => app.syncHudNow());
  app.startMatch();
  return { app, submissions };
}

function finish(app, side) {
  app.engine.bases[side].hp = 0;
  app.engine.update(0.01);
  app.syncHudNow();
  app.syncHudNow();
}

test('repeated HUD updates submit one result even while saving', async () => {
  const { app, submissions } = harness('1p');
  finish(app, 'enemy');
  assert.equal(app.saveState().status, 'saving');
  await Promise.resolve();
  app.syncHudNow();
  assert.equal(app.saveState().status, 'saved');
  assert.equal(submissions.length, 1);
  assert.equal(submissions[0].victory, true);
});

test('restart does not resubmit the previous match or suppress the next defeat', () => {
  const { app, submissions } = harness('1p');
  finish(app, 'enemy');
  app.restartMatch();
  assert.equal(submissions.length, 1);
  assert.equal(app.endSummary(), null);
  finish(app, 'player');
  assert.deepEqual(submissions.map(row => row.victory), [true, false]);
});

test('local multiplayer never submits results', () => {
  const { app, submissions } = harness('2p');
  finish(app, 'player');
  assert.equal(app.endSummary().mode, '2p');
  assert.equal(submissions.length, 0);
});
