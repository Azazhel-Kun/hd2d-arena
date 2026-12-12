import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  SFX_FILE_MAP,
  BGM_FILE,
  BGM_BASE_VOLUME,
  sfxUrl,
  collectCuesInWindow,
  getBgmGainAt,
} from './audioEngine.js';
import { compileBattle } from './src/timeline.js';

test('every mapped SFX file and BGM file exists in assets/audio/sfx', () => {
  const sfxDir = path.resolve(process.cwd(), 'assets/audio/sfx');
  for (const [slot, filename] of Object.entries(SFX_FILE_MAP)) {
    const fullPath = path.join(sfxDir, filename);
    assert.equal(fs.existsSync(fullPath), true, `Missing SFX asset for ${slot}: ${filename}`);
  }
  assert.equal(fs.existsSync(path.join(sfxDir, BGM_FILE)), true, `Missing BGM asset: ${BGM_FILE}`);
});

test('sfxUrl properly encodes spaces in asset filenames', () => {
  assert.equal(sfxUrl('Battle throw.wav'), './assets/audio/sfx/Battle%20throw.wav');
  assert.equal(sfxUrl('cry_haxorus.ogg'), './assets/audio/sfx/cry_haxorus.ogg');
  assert.equal(sfxUrl('cry_milotic.ogg'), './assets/audio/sfx/cry_milotic.ogg');
});

test('collectCuesInWindow returns exact cues derived from battle JSON without duplicates', () => {
  const raw = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'battles/qf4_garchomp_vs_haxorus.json'), 'utf8'));
  const compiled = compileBattle(raw);

  // Backward scrub produces no cues
  assert.equal(collectCuesInWindow(10.0, 5.0, compiled.sfxCues).length, 0);

  // Stepping across entire battle fires every single cue exactly once
  let fired = 0;
  let prev = -0.001;
  for (let ms = 0; ms <= compiled.durationSec * 1000; ms += 16) {
    const next = ms / 1000;
    fired += collectCuesInWindow(prev, next, compiled.sfxCues).length;
    prev = next;
  }
  assert.equal(fired, compiled.sfxCues.length);
});

test('getBgmGainAt ducks volume during battle JSON cut-in windows and fades in/out', () => {
  const raw = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'battles/qf4_garchomp_vs_haxorus.json'), 'utf8'));
  const compiled = compileBattle(raw);

  assert.equal(getBgmGainAt(0.0, compiled.durationSec, BGM_BASE_VOLUME, compiled.cutinDuckWindows), 0);
  assert.equal(getBgmGainAt(5.0, compiled.durationSec, BGM_BASE_VOLUME, compiled.cutinDuckWindows), BGM_BASE_VOLUME);

  // Non-finisher turn does not duck BGM
  assert.equal(getBgmGainAt(8.5, compiled.durationSec, BGM_BASE_VOLUME, compiled.cutinDuckWindows), BGM_BASE_VOLUME);

  // Finisher cut-in window (22.05..23.05) ducks BGM
  const expectedDuck = BGM_BASE_VOLUME * 0.58;
  assert.ok(
    Math.abs(getBgmGainAt(22.5, compiled.durationSec, BGM_BASE_VOLUME, compiled.cutinDuckWindows) - expectedDuck) < 1e-6
  );

  // Fade out at the end
  assert.equal(getBgmGainAt(compiled.durationSec, compiled.durationSec, BGM_BASE_VOLUME, compiled.cutinDuckWindows), 0);
});
