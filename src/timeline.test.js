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
  getActiveMoveCalloutAt,
  getActiveFreezeCalloutAt,
  isItemConsumedAt,
} from './timeline.js';

function loadBattle(relPath) {
  return JSON.parse(fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8'));
}

test('QF4 Garchomp vs Haxorus (40.0s) compiles canonical Platinum moveset, dragon_charge, finisher-only cut-in, non-finisher callouts, delayed math bar, and Winner Splash', () => {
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
  assert.equal(isItemConsumedAt(compiled, 'right', 13.5), false);
  assert.equal(isItemConsumedAt(compiled, 'left', 23.0), false);

  // Turn 1: Dragon Rush is a non-finisher -> Attack Callout Strip (11.45..12.4), NO vertical cut-in
  assert.equal(isCutInActiveAt(compiled, 11.8), false);
  const rushCallout = getActiveMoveCalloutAt(compiled, 11.85);
  assert.ok(rushCallout, 'Expected Attack Callout Strip during Turn 1 Dragon Rush');
  assert.equal(rushCallout.moveName, 'Dragon Rush');
  assert.equal(rushCallout.power, '100 BP');
  assert.equal(Math.round(evaluateHpAt(compiled, 'right', 13.1).current), 1);
  assert.equal(isItemConsumedAt(compiled, 'right', 13.7), true);

  // Turn 1: Dragon Dance -> Attack Callout Strip + Haxorus gains ATK +1, SPE +1
  assert.ok(getActiveMoveCalloutAt(compiled, 17.7));
  assert.equal(evaluateStatsAt(compiled, 'right', 17.5).length, 0);
  assert.deepEqual(
    evaluateStatsAt(compiled, 'right', 19.0).map((s) => `${s.stat}:${s.stage}`),
    ['ATK:1', 'SPE:1']
  );

  // Turn 2: Dual Chop is a non-finisher -> Attack Callout Strip (21.2..22.15), NO cut-in -> Hit 1 (-208 -> 149) -> Sitrus heal (23.34..25.1) -> Delayed Math Card (25.25..29.25)
  assert.equal(isCutInActiveAt(compiled, 21.6), false);
  const chopCallout = getActiveMoveCalloutAt(compiled, 21.6);
  assert.ok(chopCallout && chopCallout.moveName === 'Dual Chop');
  assert.equal(Math.round(evaluateHpAt(compiled, 'left', 22.9).current), 149);

  // Delayed Math Breakdown Card must NOT appear while Sitrus Berry healing VFX is playing (24.5s)
  assert.equal(getActiveFreezeCalloutAt(compiled, 24.5), null);
  assert.equal(isItemConsumedAt(compiled, 'left', 23.5), true);
  assert.equal(Math.round(evaluateHpAt(compiled, 'left', 24.8).current), 238);

  const fc = getActiveFreezeCalloutAt(compiled, 26.5);
  assert.ok(fc, 'Expected delayed Tactical Math Breakdown Card after Sitrus Berry finishes');
  assert.equal(fc.title, 'SITRUS BERRY PROCS BETWEEN HITS!');
  assert.equal(fc.chips.length, 5);

  // Deterministic 0.2x environment time slowdown inside Tactical Breakdown Callout
  const envStart = evaluateEnvTimeAt(compiled, 25.5);
  const envPlus1 = evaluateEnvTimeAt(compiled, 26.5);
  assert.ok(Math.abs((envPlus1 - envStart) - 0.2) < 1e-6, 'Environment time must advance at 0.2x during freeze callout');

  // Turn 2: Dual Chop Hit 2 (-208 -> 30 HP)
  assert.equal(Math.round(evaluateHpAt(compiled, 'left', 30.8).current), 30);

  // Turn 2: Earthquake is the ONLY finisher vertical cut-in (32.98..34.33) -> KO -> faint at 35.92s
  assert.equal(isCutInActiveAt(compiled, 33.5), true);
  assert.equal(compiled.cutinDuckWindows.length, 1);
  assert.equal(compiled.cutins.length, 1);
  assert.equal(compiled.cutins[0].eyebrow, 'FINAL BLOW');
  assert.equal(Math.round(evaluateHpAt(compiled, 'right', 35.8).current), 0);
  assert.equal(evaluatePartyAt(compiled, 'right', 35.8)[0], 'open');
  assert.equal(evaluatePartyAt(compiled, 'right', 36.0)[0], 'fainted');

  // Championship Victory Splash
  assert.ok(compiled.winnerBanner);
  assert.equal(compiled.winnerBanner.side, 'left');
  assert.equal(compiled.winnerBanner.title, "QF4 WINNER — CYNTHIA'S GARCHOMP");
  assert.ok(compiled.durationSec - compiled.winnerBanner.startSec >= 3.2);

  // Derived SFX cues sorted chronologically & include exactly 1 cutin swoosh + dragon_rush + victory_chime
  for (let i = 1; i < compiled.sfxCues.length; i++) {
    assert.ok(compiled.sfxCues[i].t >= compiled.sfxCues[i - 1].t, 'SFX cues must be sorted');
  }
  assert.equal(compiled.sfxCues.filter((c) => c.slot === 'cutin').length, 1);
  assert.ok(compiled.sfxCues.some((c) => c.slot === 'dragon_rush'));
  assert.ok(compiled.sfxCues.some((c) => c.slot === 'victory_chime'));
});

test('Final Garchomp vs Milotic (46.0s) compiles finisher-only Ice Beam cut-in, non-finisher callouts, delayed math bar, 53 HP survival, and Grand Champion Splash', () => {
  const compiled = compileBattle(loadBattle('battles/final_garchomp_vs_milotic.json'));

  assert.equal(compiled.durationSec, 46.0);
  assert.deepEqual(
    compiled.intro.moveset.moves.map((m) => m.name),
    ['Dragon Rush', 'Earthquake', 'Flamethrower', 'Giga Impact']
  );
  assert.equal(compiled.cutinDuckWindows.length, 1);
  assert.equal(compiled.cutins.length, 1);
  assert.equal(compiled.sfxCues.filter((c) => c.slot === 'cutin').length, 1);

  // Turn 1A: Garchomp Earthquake is non-finisher -> Attack Callout Strip (11.5..12.45), NO cut-in -> Milotic Sitrus (+82 -> 233)
  assert.equal(isCutInActiveAt(compiled, 12.0), false);
  const eq1Callout = getActiveMoveCalloutAt(compiled, 11.95);
  assert.ok(eq1Callout && eq1Callout.moveName === 'Earthquake');
  assert.equal(Math.round(evaluateHpAt(compiled, 'right', 13.3).current), 151);
  assert.equal(Math.round(evaluateHpAt(compiled, 'right', 15.5).current), 233);
  assert.equal(isItemConsumedAt(compiled, 'right', 14.0), true);

  // Turn 1B: Milotic 4x Ice Beam is non-finisher -> Attack Callout Strip (17.55..18.5), NO cut-in -> Garchomp Sitrus (19.87..21.75) -> Delayed Math Card (21.95..26.15)
  assert.equal(isCutInActiveAt(compiled, 18.0), false);
  const ice1Callout = getActiveMoveCalloutAt(compiled, 18.0);
  assert.ok(ice1Callout && ice1Callout.moveName === 'Ice Beam' && ice1Callout.power === '95 BP');
  assert.equal(Math.round(evaluateHpAt(compiled, 'left', 19.4).current), 33);
  assert.equal(getActiveFreezeCalloutAt(compiled, 21.2), null);
  const fc1 = getActiveFreezeCalloutAt(compiled, 23.5);
  assert.ok(fc1, 'Expected delayed Turn 1B survival calc callout after Sitrus Berry finishes');
  assert.equal(Math.round(evaluateHpAt(compiled, 'left', 23.5).current), 122);
  assert.equal(isItemConsumedAt(compiled, 'left', 20.1), true);

  // Turn 2A: Garchomp Earthquake #2 (-180 -> Milotic survives at 53 HP!) + 4.0s survival math callout
  assert.ok(getActiveMoveCalloutAt(compiled, 28.5));
  assert.equal(Math.round(evaluateHpAt(compiled, 'right', 29.8).current), 53);
  const fc2 = getActiveFreezeCalloutAt(compiled, 32.0);
  assert.ok(fc2, 'Expected Turn 2A Milotic 53 HP survival callout');
  assert.equal(fc2.title, 'MILOTIC SURVIVES ON 53 HP!');

  // Turn 2B: Milotic Ice Beam is the ONLY finisher cut-in (36.38..37.73) -> KO -> Winner Splash
  assert.equal(isCutInActiveAt(compiled, 37.0), true);
  assert.equal(Math.round(evaluateHpAt(compiled, 'left', 39.2).current), 0);
  assert.equal(evaluatePartyAt(compiled, 'left', 39.5)[0], 'fainted');
  assert.equal(compiled.winnerBanner.side, 'right');
  assert.equal(compiled.winnerBanner.title, "CHAMPION ACE WINNER — WALLACE'S MILOTIC");
  assert.ok(compiled.durationSec - compiled.winnerBanner.startSec >= 3.2);
});

test('QF1 Dragonite vs Milotic (36.0s) compiles 1-point speed edge, Outrage + Sitrus heal, and Ice Beam finisher-only cut-in', () => {
  const compiled = compileBattle(loadBattle('battles/qf1_dragonite_vs_milotic.json'));
  assert.equal(compiled.durationSec, 36.0);
  assert.equal(compiled.cutins.length, 1);
  assert.equal(compiled.cutinDuckWindows.length, 1);
  assert.equal(compiled.intro.moveset.side, 'right');
  assert.equal(compiled.intro.moveset.highlightIndex, 1);

  assert.equal(isCutInActiveAt(compiled, 12.4), false);
  assert.equal(getActiveMoveCalloutAt(compiled, 12.4)?.moveName, 'Ice Beam');
  assert.equal(Math.round(evaluateHpAt(compiled, 'left', 13.5).current), 39);
  assert.equal(getActiveFreezeCalloutAt(compiled, 15.0)?.title, '1-POINT BASE SPEED EDGE!');

  assert.equal(Math.round(evaluateHpAt(compiled, 'right', 21.2).current), 111);
  assert.equal(isItemConsumedAt(compiled, 'right', 21.7), true);
  assert.equal(Math.round(evaluateHpAt(compiled, 'right', 23.5).current), 193);

  assert.equal(isCutInActiveAt(compiled, 29.6), true);
  assert.equal(Math.round(evaluateHpAt(compiled, 'left', 31.9).current), 0);
  assert.equal(evaluatePartyAt(compiled, 'left', 32.0)[0], 'fainted');
  assert.equal(compiled.winnerBanner.title, "QF1 WINNER — WALLACE'S MILOTIC");
  assert.ok(compiled.durationSec - compiled.winnerBanner.startSec >= 3.2);
});

test('QF2 Metagross vs Gardevoir (32.0s) compiles Shadow Ball + Sitrus Berry, Gen 6 math breakdown, and Meteor Mash turn-1 OHKO finisher', () => {
  const compiled = compileBattle(loadBattle('battles/qf2_metagross_vs_gardevoir.json'));
  assert.equal(compiled.durationSec, 32.0);
  assert.equal(compiled.cutins.length, 1);
  assert.equal(compiled.cutinDuckWindows.length, 1);
  assert.equal(compiled.intro.moveset.side, 'right');
  assert.equal(compiled.intro.moveset.highlightIndex, 2);

  assert.equal(isCutInActiveAt(compiled, 12.4), false);
  assert.equal(getActiveMoveCalloutAt(compiled, 12.4)?.moveName, 'Shadow Ball');
  assert.equal(Math.round(evaluateHpAt(compiled, 'left', 13.5).current), 135);
  assert.equal(isItemConsumedAt(compiled, 'left', 14.1), true);
  assert.equal(Math.round(evaluateHpAt(compiled, 'left', 16.0).current), 210);

  // Math Breakdown delayed cleanly after Sitrus Berry finishes
  assert.equal(getActiveFreezeCalloutAt(compiled, 15.5), null);
  assert.equal(getActiveFreezeCalloutAt(compiled, 20.0)?.title, 'GEN 6 TYPE CHART REWRITE!');

  assert.equal(isCutInActiveAt(compiled, 25.2), true);
  assert.equal(Math.round(evaluateHpAt(compiled, 'right', 27.3).current), 0);
  assert.equal(evaluatePartyAt(compiled, 'right', 27.5)[0], 'fainted');
  assert.equal(compiled.winnerBanner.title, "QF2 WINNER — STEVEN'S METAGROSS");
  assert.ok(compiled.durationSec - compiled.winnerBanner.startSec >= 3.2);
});

test('QF3 Charizard vs Volcarona (42.0s) compiles speed tie toast, Quiver Dance 3-stat boost, +1 Hyper Beam survival, and Ancient Power KO', () => {
  const compiled = compileBattle(loadBattle('battles/qf3_charizard_vs_volcarona.json'));
  assert.equal(compiled.durationSec, 42.0);
  assert.equal(compiled.cutins.length, 1);
  assert.equal(compiled.cutinDuckWindows.length, 1);

  assert.ok(compiled.toasts.some((t) => t.text.includes('SPEED TIE') && t.icon === 'bolt'));
  assert.equal(Math.round(evaluateHpAt(compiled, 'right', 14.0).current), 111);

  assert.deepEqual(
    evaluateStatsAt(compiled, 'right', 19.5).map((s) => `${s.stat}:${s.stage}`),
    ['SPA:1', 'SPD:1', 'SPE:1']
  );
  assert.ok(compiled.toasts.some((t) => t.text === "VOLCARONA'S STATS ROSE!"));

  assert.equal(Math.round(evaluateHpAt(compiled, 'left', 25.0).current), 36);
  assert.ok(compiled.toasts.some((t) => t.text === 'VOLCARONA MUST RECHARGE!'));
  assert.equal(getActiveFreezeCalloutAt(compiled, 30.0)?.title, 'CHARIZARD SURVIVES +1 HYPER BEAM!');

  assert.equal(isCutInActiveAt(compiled, 35.4), true);
  assert.equal(Math.round(evaluateHpAt(compiled, 'right', 37.6).current), 0);
  assert.equal(evaluatePartyAt(compiled, 'right', 37.8)[0], 'fainted');
  assert.equal(compiled.winnerBanner.title, "QF3 WINNER — LEON'S CHARIZARD");
  assert.ok(compiled.durationSec - compiled.winnerBanner.startSec >= 3.2);
});

test('SF1 Milotic vs Metagross (48.0s) compiles double Sitrus Berry, Recover (+165 -> 330 HP), Hyper Beam recharge, and Surf KO finisher', () => {
  const compiled = compileBattle(loadBattle('battles/sf1_milotic_vs_metagross.json'));
  assert.equal(compiled.durationSec, 48.0);
  assert.equal(compiled.cutins.length, 1);
  assert.equal(compiled.cutinDuckWindows.length, 1);

  // Turn 1
  assert.equal(Math.round(evaluateHpAt(compiled, 'right', 12.2).current), 184);
  assert.equal(Math.round(evaluateHpAt(compiled, 'left', 15.2).current), 207);

  // Turn 2 + Double Sitrus Berry
  assert.equal(Math.round(evaluateHpAt(compiled, 'right', 18.8).current), 67);
  assert.equal(isItemConsumedAt(compiled, 'right', 19.2), true);
  assert.equal(Math.round(evaluateHpAt(compiled, 'right', 20.6).current), 142);

  assert.equal(Math.round(evaluateHpAt(compiled, 'left', 22.8).current), 83);
  assert.equal(isItemConsumedAt(compiled, 'left', 23.3), true);
  assert.equal(Math.round(evaluateHpAt(compiled, 'left', 24.8).current), 165);

  // Turn 3A: Recover heals 165 -> 330 HP, followed by delayed Math Breakdown
  assert.equal(getActiveMoveCalloutAt(compiled, 27.5)?.moveName, 'Recover');
  assert.equal(getActiveFreezeCalloutAt(compiled, 28.5), null);
  assert.equal(Math.round(evaluateHpAt(compiled, 'left', 28.9).current), 330);
  assert.equal(getActiveFreezeCalloutAt(compiled, 31.0)?.title, 'RECOVER BREAKS THE HOENN STALEMATE!');

  // Turn 3B: Hyper Beam -> 145 HP + Recharge toast
  assert.equal(Math.round(evaluateHpAt(compiled, 'left', 36.8).current), 145);
  assert.ok(compiled.toasts.some((t) => t.text === 'METAGROSS MUST RECHARGE!'));

  // Turn 4: Free Surf -> 25 HP
  assert.equal(Math.round(evaluateHpAt(compiled, 'right', 39.5).current), 25);

  // Turn 5: Finisher Surf Cut-In -> KO -> Victory Splash
  assert.equal(isCutInActiveAt(compiled, 42.5), true);
  assert.equal(Math.round(evaluateHpAt(compiled, 'right', 44.3).current), 0);
  assert.equal(evaluatePartyAt(compiled, 'right', 44.2)[0], 'fainted');
  assert.equal(compiled.winnerBanner.title, "SF1 WINNER — WALLACE'S MILOTIC");
  assert.ok(compiled.durationSec - compiled.winnerBanner.startSec >= 3.2);
});

test('SF2 Garchomp vs Charizard (36.0s) compiles 102 base speed math card, Air Slash, and Dragon Rush finisher KO', () => {
  const compiled = compileBattle(loadBattle('battles/sf2_garchomp_vs_charizard.json'));
  assert.equal(compiled.durationSec, 36.0);
  assert.equal(compiled.cutins.length, 1);
  assert.equal(compiled.cutinDuckWindows.length, 1);

  assert.equal(isCutInActiveAt(compiled, 12.4), false);
  assert.equal(getActiveMoveCalloutAt(compiled, 12.4)?.moveName, 'Dragon Rush');
  assert.equal(Math.round(evaluateHpAt(compiled, 'right', 13.4).current), 116);
  assert.equal(getActiveFreezeCalloutAt(compiled, 15.0)?.title, '102 BASE SPEED ADVANTAGE!');

  assert.equal(Math.round(evaluateHpAt(compiled, 'left', 21.3).current), 248);

  assert.equal(isCutInActiveAt(compiled, 28.4), true);
  assert.equal(Math.round(evaluateHpAt(compiled, 'right', 30.5).current), 0);
  assert.equal(evaluatePartyAt(compiled, 'right', 30.8)[0], 'fainted');
  assert.equal(compiled.winnerBanner.title, "SF2 WINNER — CYNTHIA'S GARCHOMP");
  assert.ok(compiled.durationSec - compiled.winnerBanner.startSec >= 3.2);
});


