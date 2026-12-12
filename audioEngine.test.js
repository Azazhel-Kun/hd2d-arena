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
  assert.equal(sfxUrl('Evolution success.wav'), './assets/audio/sfx/Evolution%20success.wav');
});

test('collectCuesInWindow returns exact cues derived from 40s QF4 and 46s Final JSONs without duplicates', () => {
  for (const relPath of ['battles/qf4_garchomp_vs_haxorus.json', 'battles/final_garchomp_vs_milotic.json']) {
    const raw = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8'));
    const compiled = compileBattle(raw);

    assert.equal(collectCuesInWindow(10.0, 5.0, compiled.sfxCues).length, 0);

    let fired = 0;
    let prev = -0.001;
    for (let ms = 0; ms <= compiled.durationSec * 1000; ms += 16) {
      const next = ms / 1000;
      fired += collectCuesInWindow(prev, next, compiled.sfxCues).length;
      prev = next;
    }
    assert.equal(fired, compiled.sfxCues.length, `Cue count mismatch for ${relPath}`);
  }
});

test('getBgmGainAt ducks volume across all 3 battle JSON cut-in windows and fades in/out', () => {
  const raw = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'battles/qf4_garchomp_vs_haxorus.json'), 'utf8'));
  const compiled = compileBattle(raw);

  assert.equal(getBgmGainAt(0.0, compiled.durationSec, BGM_BASE_VOLUME, compiled.cutinDuckWindows), 0);
  assert.equal(getBgmGainAt(5.0, compiled.durationSec, BGM_BASE_VOLUME, compiled.cutinDuckWindows), BGM_BASE_VOLUME);

  const expectedDuck = BGM_BASE_VOLUME * 0.58;
  for (const sampleSec of [12.1, 22.4, 33.5]) {
    assert.ok(
      Math.abs(getBgmGainAt(sampleSec, compiled.durationSec, BGM_BASE_VOLUME, compiled.cutinDuckWindows) - expectedDuck) < 1e-6,
      `Expected ducked BGM at ${sampleSec}s`
    );
  }

  assert.equal(getBgmGainAt(compiled.durationSec, compiled.durationSec, BGM_BASE_VOLUME, compiled.cutinDuckWindows), 0);
});
