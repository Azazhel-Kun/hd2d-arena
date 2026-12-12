import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  compileBattle,
  evaluateHpAt,
  evaluateStatsAt,
  evaluatePartyAt,
  isCutInActiveAt,
  getActiveFreezeCalloutAt,
} from './timeline.js';

function loadBattle(relPath) {
  return JSON.parse(fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8'));
}

test('QF4 Garchomp vs Haxorus compiles with exact HP math, Focus Sash, Dragon Dance, mid-move Sitrus Berry, and Earthquake KO', () => {
  const compiled = compileBattle(loadBattle('battles/qf4_garchomp_vs_haxorus.json'));

  assert.equal(compiled.sides.left.pokemon.maxHp, 357);
  assert.equal(compiled.sides.right.pokemon.maxHp, 293);
  assert.equal(compiled.sides.left.trainer.ballType, 'ultraball');
  assert.equal(compiled.sides.right.trainer.ballType, 'pokeball');

  // After intro fill
  assert.equal(Math.round(evaluateHpAt(compiled, 'left', 6.5).current), 357);
  assert.equal(Math.round(evaluateHpAt(compiled, 'right', 6.5).current), 293);

  // Turn 1: Dragon Rush -> Haxorus survives at 1 HP (Focus Sash)
  assert.equal(Math.round(evaluateHpAt(compiled, 'right', 9.4).current), 1);

  // Turn 1: Dragon Dance -> Haxorus gains ATK +1, SPE +1
  const statsBefore = evaluateStatsAt(compiled, 'right', 11.5);
  assert.equal(statsBefore.length, 0);
  const statsAfter = evaluateStatsAt(compiled, 'right', 13.0);
  assert.deepEqual(
    statsAfter.map((s) => `${s.stat}:${s.stage}`),
    ['ATK:1', 'SPE:1']
  );

  // Turn 2: Dual Chop Hit 1 (-208) -> Garchomp drops 357 -> 149
  assert.equal(Math.round(evaluateHpAt(compiled, 'left', 16.05).current), 149);

  // Mid-move Sitrus Berry (+89 -> 238) + freeze_callout active between hits
  const fc = getActiveFreezeCalloutAt(compiled, 17.2);
  assert.ok(fc, 'Expected freeze_callout active during mid-move Sitrus Berry');
  assert.equal(fc.title, 'SITRUS BERRY PROCS BETWEEN HITS!');
  assert.equal(Math.round(evaluateHpAt(compiled, 'left', 18.2).current), 238);

  // Turn 2: Dual Chop Hit 2 (-208) -> Garchomp survives at 30 HP!
  assert.equal(Math.round(evaluateHpAt(compiled, 'left', 20.4).current), 30);

  // Turn 2: Earthquake finisher cut-in active at 22.5s only
  assert.equal(isCutInActiveAt(compiled, 8.5), false);
  assert.equal(isCutInActiveAt(compiled, 22.5), true);
  assert.equal(compiled.cutinDuckWindows.length, 1);

  // Turn 2: Earthquake KO -> Haxorus drops 1 -> 0, holds 1s, then faints at 24.58s
  assert.equal(Math.round(evaluateHpAt(compiled, 'right', 24.5).current), 0);
  assert.equal(evaluatePartyAt(compiled, 'right', 24.5)[0], 'open');
  assert.equal(evaluatePartyAt(compiled, 'right', 24.6)[0], 'fainted');

  // Derived SFX cues sorted chronologically & include ground_slam rumbles
  for (let i = 1; i < compiled.sfxCues.length; i++) {
    assert.ok(compiled.sfxCues[i].t >= compiled.sfxCues[i - 1].t, 'SFX cues must be sorted');
  }
  assert.equal(compiled.rumbleTimes.length, 2);
});

test('Final Garchomp vs Milotic compiles with exact HP math, Sitrus procs, 53 HP survival, and Ice Beam KO', () => {
  const compiled = compileBattle(loadBattle('battles/final_garchomp_vs_milotic.json'));

  assert.equal(compiled.sides.left.pokemon.maxHp, 357);
  assert.equal(compiled.sides.right.pokemon.maxHp, 331);

  // Turn 1: Garchomp Earthquake (-180 -> Milotic 151) -> Milotic Sitrus (+82 -> 233)
  assert.equal(Math.round(evaluateHpAt(compiled, 'right', 9.45).current), 151);
  assert.equal(Math.round(evaluateHpAt(compiled, 'right', 11.2).current), 233);

  // Turn 1: Milotic 4x SE Ice Beam (-324 -> Garchomp 33) -> Garchomp Sitrus (+89 -> 122)
  assert.equal(Math.round(evaluateHpAt(compiled, 'left', 14.0).current), 33);
  assert.ok(getActiveFreezeCalloutAt(compiled, 15.0), 'Expected survival calc freeze_callout');
  assert.equal(Math.round(evaluateHpAt(compiled, 'left', 16.0).current), 122);

  // Turn 2: Garchomp Earthquake (-180 -> Milotic survives at 53 HP!)
  assert.equal(Math.round(evaluateHpAt(compiled, 'right', 19.6).current), 53);

  // Turn 2: Milotic Ice Beam finisher cut-in & KO (-324 -> Garchomp 0 HP)
  assert.equal(isCutInActiveAt(compiled, 22.4), true);
  assert.equal(Math.round(evaluateHpAt(compiled, 'left', 24.4).current), 0);
  assert.equal(evaluatePartyAt(compiled, 'left', 24.6)[0], 'fainted');
});
