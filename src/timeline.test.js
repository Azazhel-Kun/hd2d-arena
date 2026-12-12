import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  compileBattle,
  evaluateHpAt,
  evaluateStatsAt,
  evaluatePartyAt,
  evaluateEnvTimeAt,
  isCutInActiveAt,
  getActiveFreezeCalloutAt,
  isItemConsumedAt,
} from './timeline.js';

function loadBattle(relPath) {
  return JSON.parse(fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8'));
}

test('QF4 Garchomp vs Haxorus (40.0s) compiles canonical Platinum moveset, dragon_charge, 3 cut-ins, item consumption, 0.2x freeze slowdown, and Winner Banner', () => {
  const compiled = compileBattle(loadBattle('battles/qf4_garchomp_vs_haxorus.json'));

  assert.equal(compiled.durationSec, 40.0);
  assert.deepEqual(
    compiled.intro.moveset.moves.map((m) => m.name),
    ['Dragon Rush', 'Earthquake', 'Flamethrower', 'Giga Impact']
  );
  assert.equal(compiled.events[0].vfx, 'dragon_charge');
  assert.equal(compiled.sides.left.pokemon.maxHp, 357);
  assert.equal(compiled.sides.right.pokemon.maxHp, 293);
  assert.equal(compiled.sides.left.trainer.ballType, 'ultraball');
  assert.equal(compiled.sides.right.trainer.ballType, 'pokeball');

  // After intro fill (6.0s -> 6.6s)
  assert.equal(Math.round(evaluateHpAt(compiled, 'left', 7.0).current), 357);
  assert.equal(Math.round(evaluateHpAt(compiled, 'right', 7.0).current), 293);
  assert.equal(isItemConsumedAt(compiled, 'right', 14.0), false);
  assert.equal(isItemConsumedAt(compiled, 'left', 24.0), false);

  // Turn 1: Dragon Rush cut-in (11.42..12.77) -> Haxorus survives at 1 HP -> 0.8s pause -> Focus Sash consumed at 14.57s
  assert.equal(isCutInActiveAt(compiled, 12.1), true);
  assert.equal(Math.round(evaluateHpAt(compiled, 'right', 14.1).current), 1);
  assert.equal(isItemConsumedAt(compiled, 'right', 14.6), true);

  // Turn 1: Dragon Dance -> Haxorus gains ATK +1, SPE +1
  assert.equal(evaluateStatsAt(compiled, 'right', 17.5).length, 0);
  assert.deepEqual(
    evaluateStatsAt(compiled, 'right', 19.0).map((s) => `${s.stat}:${s.stage}`),
    ['ATK:1', 'SPE:1']
  );

  // Turn 2: Dual Chop cut-in (21.72..23.07) -> Hit 1 (-208 -> 149) -> 0.8s pause -> Mid-move Sitrus Berry (+89 -> 238)
  assert.equal(isCutInActiveAt(compiled, 22.3), true);
  assert.equal(Math.round(evaluateHpAt(compiled, 'left', 24.3).current), 149);

  const fc = getActiveFreezeCalloutAt(compiled, 26.5);
  assert.ok(fc, 'Expected 4.4s Tactical Breakdown Callout during mid-move Sitrus Berry');
  assert.equal(fc.title, 'SITRUS BERRY PROCS BETWEEN HITS!');
  assert.equal(fc.chips.length, 5);
  assert.equal(isItemConsumedAt(compiled, 'left', 25.0), true);
  assert.equal(Math.round(evaluateHpAt(compiled, 'left', 27.0).current), 238);

  // Deterministic 0.2x environment time slowdown inside Tactical Breakdown Callout
  const envStart = evaluateEnvTimeAt(compiled, 25.0);
  const envPlus1 = evaluateEnvTimeAt(compiled, 26.0);
  assert.ok(Math.abs((envPlus1 - envStart) - 0.2) < 1e-6, 'Environment time must advance at 0.2x during freeze callout');

  // Turn 2: Dual Chop Hit 2 (-208 -> 30 HP)
  assert.equal(Math.round(evaluateHpAt(compiled, 'left', 30.8).current), 30);

  // Turn 2: Earthquake finisher cut-in (32.92..34.27) -> KO -> 1.0s hold -> faint at 35.86s
  assert.equal(isCutInActiveAt(compiled, 33.5), true);
  assert.equal(compiled.cutinDuckWindows.length, 3);
  assert.equal(Math.round(evaluateHpAt(compiled, 'right', 35.8).current), 0);
  assert.equal(evaluatePartyAt(compiled, 'right', 35.8)[0], 'open');
  assert.equal(evaluatePartyAt(compiled, 'right', 35.9)[0], 'fainted');

  // Winner Broadcast Banner
  assert.ok(compiled.winnerBanner);
  assert.equal(compiled.winnerBanner.title, "WINNER: CYNTHIA'S GARCHOMP");
  assert.ok(compiled.durationSec - compiled.winnerBanner.startSec >= 3.2);

  // Derived SFX cues sorted chronologically & include dragon_rush + victory_chime
  for (let i = 1; i < compiled.sfxCues.length; i++) {
    assert.ok(compiled.sfxCues[i].t >= compiled.sfxCues[i - 1].t, 'SFX cues must be sorted');
  }
  assert.ok(compiled.sfxCues.some((c) => c.slot === 'dragon_rush'));
  assert.ok(compiled.sfxCues.some((c) => c.slot === 'victory_chime'));
});

test('Final Garchomp vs Milotic (46.0s) compiles canonical Platinum moveset, 3 cut-ins, dual callouts, 53 HP survival, and Grand Champion Banner', () => {
  const compiled = compileBattle(loadBattle('battles/final_garchomp_vs_milotic.json'));

  assert.equal(compiled.durationSec, 46.0);
  assert.deepEqual(
    compiled.intro.moveset.moves.map((m) => m.name),
    ['Dragon Rush', 'Earthquake', 'Flamethrower', 'Giga Impact']
  );
  assert.equal(compiled.cutinDuckWindows.length, 3);

  // Turn 1A: Garchomp Earthquake cut-in (11.52..12.87) -> (-180 -> 151) -> Milotic Sitrus (+82 -> 233)
  assert.equal(isCutInActiveAt(compiled, 12.1), true);
  assert.equal(Math.round(evaluateHpAt(compiled, 'right', 14.4).current), 151);
  assert.equal(Math.round(evaluateHpAt(compiled, 'right', 16.6).current), 233);
  assert.equal(isItemConsumedAt(compiled, 'right', 15.0), true);

  // Turn 1B: Milotic 4x Ice Beam cut-in (18.72..20.07) -> (-324 -> 33) -> Garchomp Sitrus (+89 -> 122) + 4.2s callout
  assert.equal(isCutInActiveAt(compiled, 19.3), true);
  assert.equal(Math.round(evaluateHpAt(compiled, 'left', 21.7).current), 33);
  const fc1 = getActiveFreezeCalloutAt(compiled, 24.0);
  assert.ok(fc1, 'Expected Turn 1B survival calc callout');
  assert.equal(Math.round(evaluateHpAt(compiled, 'left', 24.0).current), 122);
  assert.equal(isItemConsumedAt(compiled, 'left', 22.5), true);

  // Turn 2A: Garchomp Earthquake #2 (-180 -> Milotic survives at 53 HP!) + 4.0s survival math callout
  assert.equal(Math.round(evaluateHpAt(compiled, 'right', 29.9).current), 53);
  const fc2 = getActiveFreezeCalloutAt(compiled, 32.0);
  assert.ok(fc2, 'Expected Turn 2A Milotic 53 HP survival callout');
  assert.equal(fc2.title, 'MILOTIC SURVIVES ON 53 HP!');

  // Turn 2B: Milotic Ice Beam finisher cut-in (36.30..37.65) -> KO -> Winner Banner
  assert.equal(isCutInActiveAt(compiled, 37.0), true);
  assert.equal(Math.round(evaluateHpAt(compiled, 'left', 39.2).current), 0);
  assert.equal(evaluatePartyAt(compiled, 'left', 39.4)[0], 'fainted');
  assert.equal(compiled.winnerBanner.title, "CHAMPION ACE WINNER: WALLACE'S MILOTIC");
  assert.ok(compiled.durationSec - compiled.winnerBanner.startSec >= 3.2);
});
