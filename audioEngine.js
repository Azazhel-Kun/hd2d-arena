export const SFX_FILE_MAP = {
  ball_throw: 'Battle throw.wav',
  ball_bounce: 'Battle ball drop.wav',
  ball_open: 'Battle recall.wav',
  cry_garchomp: 'cry_garchomp.ogg',
  cry_empoleon: 'cry_empoleon.ogg',
  cry_staraptor: 'cry_staraptor.ogg',
  cry_haxorus: 'cry_haxorus.ogg',
  cry_milotic: 'cry_milotic.ogg',
  cry_dragonite: 'cry_dragonite.ogg',
  cry_metagross: 'cry_metagross.ogg',
  cry_gardevoir: 'cry_gardevoir.ogg',
  cry_charizard: 'cry_charizard.ogg',
  cry_volcarona: 'cry_volcarona.ogg',
  ui_cursor: 'GUI sel cursor.wav',
  ui_confirm: 'GUI sel decision.wav',
  cutin: 'se_gui_battle_swoosh.wav',
  dragon_rush: 'se_gui_battle_swoosh.wav',
  rock_smash: 'Rock Smash.wav',
  hit_normal: 'Battle damage nor.wav',
  hit_super: 'Battle damage super.wav',
  hit_crit: 'Cut.wav',
  faint: 'Pkmn faint.wav',
  potion: 'Pkmn healing.wav',
  stat_up: 'Pkmn exp full.wav',
  sash_proc: 'se_gui_battle_ready.wav',
  intimidate: 'se_gui_battle_ready.wav',
  stat_drop: 'Battle damage weak.wav',
  victory_chime: 'Evolution success.wav',
};

export const OPTIONAL_SFX_FILE_MAP = {};

export const BGM_FILE = 'dpp_bgm.mp3';
export const BGM_BASE_VOLUME = 0.34;
export const CUTIN_DUCK_WINDOWS = [[16.25, 17.15]];

export function sfxUrl(filename) {
  return `./assets/audio/sfx/${encodeURIComponent(filename)}`;
}

export function collectCuesInWindow(prevSec, nextSec, cues = []) {
  if (nextSec < prevSec) return [];
  return cues.filter((cue) => cue.t > prevSec && cue.t <= nextSec);
}

export function getBgmGainAt(sec, durationSec = 25.0, baseVol = BGM_BASE_VOLUME, duckWindows = CUTIN_DUCK_WINDOWS) {
  let gain = baseVol;
  const inCutIn = Array.isArray(duckWindows) && duckWindows.some(([start, end]) => sec >= start && sec <= end);
  if (inCutIn) gain *= 0.58;
  if (sec < 0.25) gain *= Math.max(0, sec / 0.25);
  if (sec >= durationSec) return 0;
  const fadeStart = Math.max(0, durationSec - 1.5);
  if (sec > fadeStart) {
    gain *= Math.max(0, 1 - (sec - fadeStart) / 1.5);
  }
  return gain;
}

/**
 * Accepts either a battle audio config object `{ durationSec, sfxCues, cutinDuckWindows, bgmFile }`
 * or a plain numeric `durationSec` for backward compatibility.
 */
export function createBattleAudioEngine(configOrDuration = 25.0) {
  const cfg =
    typeof configOrDuration === 'object' && configOrDuration !== null
      ? configOrDuration
      : { durationSec: Number(configOrDuration) || 25.0 };

  const durationSec = Number(cfg.durationSec || 25.0);
  const sfxCues = Array.isArray(cfg.sfxCues) ? cfg.sfxCues : [];
  const duckWindows = Array.isArray(cfg.cutinDuckWindows) ? cfg.cutinDuckWindows : CUTIN_DUCK_WINDOWS;
  const bgmFile = cfg.bgmFile || BGM_FILE;

  const allSfxMap = { ...SFX_FILE_MAP, ...OPTIONAL_SFX_FILE_MAP };
  // Only preload slots referenced by this battle (plus core UI/ball slots)
  const activeSlots = [...new Set(sfxCues.map((c) => c.slot).filter((s) => Boolean(allSfxMap[s])))];

  let ctx = null;
  let masterGain = null;
  let bgmGain = null;
  let bgmSource = null;
  let noiseBuffer = null;
  let muted = false;
  let sfxLoadPromise = null;
  let bgmLoadPromise = null;
  let prefetchPromise = null;
  let isPlaying = false;
  let lastSec = -0.001;
  let triggeredCount = 0;

  const rawSfxBuffers = new Map();
  let rawBgmBuffer = null;
  const buffers = new Map();
  let bgmBuffer = null;
  const activeNodes = new Set();

  function prefetch() {
    if (prefetchPromise) return prefetchPromise;
    prefetchPromise = (async () => {
      await Promise.all([
        ...activeSlots.map(async (slot) => {
          const fname = allSfxMap[slot];
          if (!fname) return;
          try {
            const resp = await fetch(sfxUrl(fname));
            if (resp.ok) rawSfxBuffers.set(slot, await resp.arrayBuffer());
          } catch {}
        }),
        (async () => {
          try {
            const resp = await fetch(sfxUrl(bgmFile));
            if (resp.ok) rawBgmBuffer = await resp.arrayBuffer();
          } catch {}
        })(),
      ]);
      return true;
    })();
    return prefetchPromise;
  }

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : 1;
      masterGain.connect(ctx.destination);

      bgmGain = ctx.createGain();
      bgmGain.gain.value = BGM_BASE_VOLUME;
      bgmGain.connect(masterGain);

      const len = Math.floor(ctx.sampleRate * 1.5);
      noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  async function preloadSfx() {
    const audioCtx = ensureContext();
    if (!audioCtx) return false;
    if (sfxLoadPromise) return sfxLoadPromise;

    sfxLoadPromise = (async () => {
      await prefetch();
      await Promise.all(
        activeSlots.map(async (slot) => {
          const fname = allSfxMap[slot];
          if (!fname) return;
          try {
            let arr = rawSfxBuffers.get(slot);
            if (!arr) {
              const resp = await fetch(sfxUrl(fname));
              if (!resp.ok) return;
              arr = await resp.arrayBuffer();
            }
            const decoded = await audioCtx.decodeAudioData(arr.slice(0));
            buffers.set(slot, decoded);
          } catch {}
        })
      );
      return true;
    })();

    return sfxLoadPromise;
  }

  function preloadBgm() {
    const audioCtx = ensureContext();
    if (!audioCtx) return Promise.resolve(false);
    if (bgmLoadPromise) return bgmLoadPromise;

    bgmLoadPromise = (async () => {
      await prefetch();
      try {
        let arr = rawBgmBuffer;
        if (!arr) {
          const resp = await fetch(sfxUrl(bgmFile));
          if (resp.ok) arr = await resp.arrayBuffer();
        }
        if (arr) {
          bgmBuffer = await audioCtx.decodeAudioData(arr.slice(0));
          if (isPlaying && !bgmSource) {
            startBgm(Math.max(0, lastSec));
          }
        }
      } catch {
        bgmBuffer = null;
      }
      return Boolean(bgmBuffer);
    })();

    return bgmLoadPromise;
  }

  function trackNode(node) {
    activeNodes.add(node);
    node.onended = () => {
      activeNodes.delete(node);
    };
  }

  function createPannedDest(panVal) {
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, panVal || 0));
      panner.connect(masterGain);
      return panner;
    }
    return masterGain;
  }

  function playSynthTone(offset, dur, f0, f1, amp, wave, dest, atk = 0.005, rel = 0.05) {
    const t0 = ctx.currentTime + offset;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(Math.max(20, f0), t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);

    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(amp, t0 + Math.min(atk, dur * 0.4));
    g.gain.setValueAtTime(amp, t0 + Math.max(atk, dur - rel));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    osc.connect(g);
    g.connect(dest);
    trackNode(osc);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function playSynthNoise(offset, dur, amp, filterFreq, dest, atk = 0.01, rel = 0.2) {
    if (!noiseBuffer) return;
    const t0 = ctx.currentTime + offset;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, t0);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(amp, t0 + Math.min(atk, dur * 0.4));
    g.gain.setValueAtTime(amp, t0 + Math.max(atk, dur - rel));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(dest);
    trackNode(src);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  function playSeismicRumble(pan) {
    const dest = createPannedDest(pan);
    playSynthTone(0, 0.72, 95, 26, 0.38, 'sine', dest, 0.005, 0.5);
    playSynthNoise(0, 1.0, 0.25, 190, dest, 0.01, 0.5);
  }

  function playIceBeamSynth(cue) {
    const dest = createPannedDest(cue.pan);
    const vol = cue.vol ?? 0.95;
    playSynthTone(0, 1.15, 1320, 980, 0.12 * vol, 'sawtooth', dest, 0.02, 0.28);
    playSynthTone(0, 1.15, 1980, 1580, 0.11 * vol, 'triangle', dest, 0.02, 0.28);
    playSynthNoise(0, 1.15, 0.18 * vol, 4200, dest, 0.02, 0.28);
    [1318.5, 1760, 2093, 2637].forEach((freq, idx) => {
      playSynthTone(0.24 + idx * 0.022, 0.4, freq, freq * 0.96, 0.1 * vol, 'triangle', dest, 0.004, 0.3);
    });
  }

  function playLowHpSynth(cue) {
    const dest = createPannedDest(cue.pan);
    const vol = cue.vol ?? 0.48;
    for (let k = 0; k < 2; k++) {
      playSynthTone(k * 0.4, 0.1, 1046.5, 1046.5, 0.15 * vol, 'square', dest, 0.003, 0.015);
      playSynthTone(k * 0.4 + 0.12, 0.1, 880.0, 880.0, 0.15 * vol, 'square', dest, 0.003, 0.015);
    }
  }

  function triggerCue(cue) {
    if (!ctx) return;
    triggeredCount += 1;

    if (cue.slot === 'ice_beam') {
      playIceBeamSynth(cue);
      return;
    }
    if (cue.slot === 'low_hp') {
      playLowHpSynth(cue);
      return;
    }

    const buf = buffers.get(cue.slot);
    if (buf) {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const rate = cue.pitchDown ? 0.78 : 1.0;
      src.playbackRate.value = rate;

      const g = ctx.createGain();
      const now = ctx.currentTime;
      const trimDur = Math.min(cue.maxDur || 2.0, buf.duration / rate);
      const fadeOut = Math.min(0.1, trimDur * 0.3);
      const vol = Math.max(0, cue.vol ?? 0.9);

      g.gain.setValueAtTime(vol, now);
      g.gain.setValueAtTime(vol, now + Math.max(0, trimDur - fadeOut));
      g.gain.linearRampToValueAtTime(0.0001, now + trimDur);

      const dest = createPannedDest(cue.pan);
      src.connect(g);
      g.connect(dest);
      trackNode(src);
      src.start(now);
      src.stop(now + trimDur + 0.02);
    }

    if (cue.rumble) {
      playSeismicRumble(cue.pan);
    }
  }

  function startBgm(startSec) {
    stopBgm();
    if (!ctx || !bgmBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = bgmBuffer;
    src.loop = true;
    src.connect(bgmGain);
    bgmGain.gain.setValueAtTime(getBgmGainAt(startSec, durationSec, BGM_BASE_VOLUME, duckWindows), ctx.currentTime);
    const offset = bgmBuffer.duration > 0 ? startSec % bgmBuffer.duration : 0;
    src.start(ctx.currentTime, offset);
    bgmSource = src;
  }

  function stopBgm() {
    if (bgmSource) {
      try { bgmSource.stop(); } catch {}
      try { bgmSource.disconnect(); } catch {}
      bgmSource = null;
    }
  }

  function stopAll() {
    stopBgm();
    for (const node of activeNodes) {
      try { node.stop(); } catch {}
      try { node.disconnect(); } catch {}
    }
    activeNodes.clear();
  }

  return {
    prefetch,
    async startFrom(startSec = 0) {
      ensureContext();
      stopAll();
      isPlaying = true;
      lastSec = startSec - 0.001;
      preloadBgm();
      await preloadSfx();
      if (!isPlaying) return;
      if (bgmBuffer && !bgmSource) {
        startBgm(startSec);
      }
    },
    update(sec) {
      if (!ctx) return;
      if (bgmGain) {
        bgmGain.gain.setTargetAtTime(getBgmGainAt(sec, durationSec, BGM_BASE_VOLUME, duckWindows), ctx.currentTime, 0.04);
      }
      const due = collectCuesInWindow(lastSec, sec, sfxCues);
      for (const cue of due) {
        triggerCue(cue);
      }
      lastSec = sec;
    },
    stop() {
      isPlaying = false;
      stopAll();
    },
    seek(sec) {
      isPlaying = false;
      stopAll();
      lastSec = sec;
    },
    setMuted(nextMuted) {
      muted = Boolean(nextMuted);
      if (masterGain && ctx) {
        masterGain.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.015);
      }
      return muted;
    },
    isMuted() {
      return muted;
    },
    getStats() {
      return {
        loadedSfxCount: buffers.size,
        totalMappedSfx: activeSlots.length,
        hasBgm: Boolean(bgmBuffer),
        triggeredCount,
        muted,
      };
    },
  };
}
