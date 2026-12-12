# HD-2D Pokémon Platinum Battle Arena — Project Handoff (V9.3)

## Overview
A deterministic, 60fps "HD-2D" Pokémon battle sequence rendered locally from WebGL (Three.js) + HTML/CSS HUD overlays into H.264/AAC MP4 via Playwright and FFmpeg. Styled after Cynthia's Champion Chamber in *Pokémon Platinum* with Octopath-style tilt-shift depth of field, Gen V animated sprites, Disgaea-style vertical move cut-ins, and synced Pokémon DS game audio.

- **Workspace Root:** `C:\hd2d-arena`
- **Current Build:** `index.html` (V9.3) + `render.mjs` (V9.2 — synced 1:1 with V9.3 timestamps)
- **Target Formats:** 16:9 (`1920x1080 @ 60fps`) and 9:16 Shorts (`1080x1920 @ 60fps`)
- **Duration:** `25.0s` (`1,500` frames at 60fps)

---

## Directory Structure & Assets

```text
C:\hd2d-arena\
├── index.html                  # Three.js scene, shaders, VFX, animated sprite decoder, HUD & cut-ins
├── render.mjs                  # Static server, Playwright frame capturer, SFX/BGM mixer & FFmpeg encoder
├── package.json                # Node dependencies (playwright) and npm render scripts
├── HANDOFF.md                  # This handoff spec
├── output\                     # Rendered MP4 exports (e.g., arena_sweep_v9_3.mp4)
└── assets\
    ├── sprites\
    │   ├── empoleon_anim.png / .gif   # Gen V animated Empoleon (fallback: PokéAPI 395.gif)
    │   ├── garchomp_anim.png / .gif   # Gen V animated Garchomp (fallback: PokéAPI 445.gif)
    │   ├── staraptor_anim.png / .gif  # Gen V animated Staraptor (fallback: PokéAPI 398.gif)
    │   ├── lucas.png                  # Platinum front trainer sprite (flipX: true)
    │   └── cynthia.png                # Gen V front trainer sprite
    └── audio\
        ├── cynthia_theme.mp3          # (Optional) Highest-priority BGM override if present
        ├── dpp_bgm.mp3                # Active Gen 4 DPP battle BGM fallback
        └── sfx\                       # Extracted Gen 4 Pokémon game SFX + official legacy cries
```

---

## Technical Architecture & Invariants (Do Not Break)

1. **100% Deterministic Frame Stepping:**
   - Zero CSS transitions/animations or wall-clock `performance.now()` dependencies during export.
   - `render.mjs` drives every frame by calling `window.__renderFrame(frameIndex, totalFrames)` inside Playwright, awaiting one `requestAnimationFrame`, and piping a lossless PNG screenshot directly into FFmpeg's `stdin`.
   - All sprite frames (`ImageDecoder` APNG/GIF decoder), camera motion, shader blur, particles, HUD slides, HP drains, and cut-ins are computed purely from `videoSec = (frameIndex / (totalFrames - 1)) * CONFIG.durationSec`.
2. **HD-2D Visual Pipeline (`index.html`):**
   - **Three.js `0.170.0`** loaded via `<script type="importmap">` from unpkg.
   - **Post-Processing:** `EffectComposer` + `RenderPass` + two-pass separable 13-tap Gaussian `TiltShiftShader` (horizontal + vertical with vignette) + `OutputPass`. Avoid `BokehPass` (causes halo artifacts on alpha-tested pixel billboards).
   - **Pixel Fidelity:** All procedural environment textures (Champion hall tiles, gold/cyan Pokéball court, fluted pillars, dais steps, carpet, animated pixel torch flames, stacked voxel Earthquake rocks, frosted ground decal) and decoded sprites use `THREE.NearestFilter`, `generateMipmaps = false`, and bottom-edge Y-billboarding so feet stay planted.
   - **Responsive 16:9 / 9:16 Adaptation:** `setProgress()` branches `startFov`, `endFov`, `startDist`, `endDist`, and HUD widths on `camera.aspect < 1` and CSS `@media (max-aspect-ratio: 1/1)`.
3. **1:1 Audio/Visual Timestamp Sync (`render.mjs`):**
   - `SFX_CUES` in `render.mjs` mirrors `CONFIG` in `index.html`. **Whenever timing changes in `index.html`, update the matching timestamps in `render.mjs` (`SFX_CUES` and the BGM `duckExpr` cut-in windows).**
   - `render.mjs` builds a 48kHz stereo WAV accent bed (`_v9_2_bed.wav`) containing sub-bass rumble layered under both Earthquakes (`9.62s`, `17.35s`) plus synth fallbacks for any missing SFX slot, then uses a single FFmpeg `filter_complex` graph to delay, pan, trim, pitch-shift (fainting cry at `-22%`), duck BGM during cut-ins, and `amix` + `alimiter` into 192kbps AAC.

---

## Master 25-Second Timeline (`CONFIG` ↔ `SFX_CUES`)

| Time (s) | Phase | Visuals (`index.html`) | Audio Cues (`render.mjs`) |
| :--- | :--- | :--- | :--- |
| `0.00 – 1.22` | Standoff & Throw 1 | Empty court; 6 closed balls above trainers. Cynthia throws **Ultra Ball** (`0.55s`), ball #1 opens, Garchomp spawns (`1.22s`). | `ball_throw` (`0.55`), `ball_bounce` (`1.08`), `ball_open` (`1.22`), `cry_garchomp` (`1.32`) |
| `1.10 – 2.65` | Throw 2 | Lucas throws **Poké Ball** (`1.30s`), ball #1 opens, Empoleon spawns (`1.97s`). | `ball_throw` (`1.30`), `ball_bounce` (`1.83`), `ball_open` (`1.97`), `cry_empoleon` (`2.08`) |
| `2.65 – 5.35` | 2D → 3D Sweep | Camera cranes from flat 2D (`fov 18`, `dist 22.5`) to 3D (`fov 36`, `dist 16.5`, orbit `0.52`). Lucas steps from `(-5.5, -1.4)` to inner cyan trim `(-5.45, 1.9)`. | BGM carries transition |
| `5.40 – 7.50` | Platinum HUD & Moveset | Chamfered silver-header HP plates (`5.40s`) + type pills (`5.80s`). Empoleon's elemental-banner moveset dock rises (`6.15s`), scans 4 moves (`6.85s`), locks **Ice Beam**, exits (`7.50s`). | `ui_cursor` (`5.40`, `6.15`, `6.85–7.24`), `ui_confirm` (`7.37`) |
| `7.78 – 11.15` | **Turn 1: Garchomp Earthquake** | Cynthia shout (`7.78–8.42s`) → Vertical Cut-In (`8.50–9.35s`) → Jump/Slam (`9.30s`/`9.62s`) → Stacked voxel Earthquake (front sightline cleared) → Hit (`9.88s`, `-156`, `2× SUPER EFFECTIVE!`, Empoleon `194 → 38 HP`). | `cutin` (`8.50`, BGM duck), `rock_smash` + sub-rumble (`9.62`), `hit_super` (`9.88`), `low_hp` (`10.55`) |
| `11.45 – 15.00` | **Turn 2: Empoleon Crit Ice Beam** | Lucas shout (`11.45–12.25s`) → Vertical Cut-In (`12.35–13.20s`) → Frost sigil charge (`13.15s`) + Twin-helix Ice Beam (`13.45s`) → Hit (`13.70s`, `CRITICAL HIT! -192!`, `4× SUPER EFFECTIVE!`, frosted ground decal + asymmetric ice shards, Garchomp `226 → 34 HP`). | `cutin` (`12.35`, BGM duck), `ice_beam` (`13.45`), `hit_super` (`13.70`), `hit_crit` (`13.72`), `low_hp` (`14.38`) |
| `15.40 – 18.80` | **Turn 3: Earthquake KO** | Cynthia shout (`15.40–16.20s`) → Vertical Finisher Cut-In (`16.30–17.10s`) → Slam (`17.35s`) → Hit (`17.60s`, `CRITICAL HIT! -164!`, `KO!`, Empoleon `38 → 0 HP`) → Empoleon faints (`18.08–18.78s`), Lucas Ball #1 marks fainted (`5/6`). | `cutin` (`16.30`, BGM duck), `rock_smash` + sub-rumble (`17.35`), `hit_super` (`17.60`), `hit_crit` (`17.62`), pitched-down `cry_empoleon` (`18.08`), `faint` (`18.22`) |
| `19.05 – 21.30` | **Hyper Potion** | Cynthia shout (`19.05s`) + toast (`19.25s`) → Rising emerald rings & pixel `+` sparkles (`19.45–21.30s`) → Garchomp heals `34 → 226 HP` (`+192 HP`). | `potion` (`19.45`) |
| `21.35 – 25.00` | **Staraptor & Intimidate** | Lucas shout (`21.35s`) → Throws Ball #2 from `(-5.45, 1.9)` (`21.85s` → `22.48s` spawn, Ball #2 opens) → Staraptor HP plate (`22.85s`, `Lv.59`, `186/186`) → Platinum `INTIMIDATE` slide-in bar + downward red rings & `ATTACK ▼` on Garchomp (`23.05–24.65s`). | `ball_throw` (`21.85`), `ball_bounce` (`22.35`), `ball_open` (`22.48`), `cry_staraptor` (`22.58`), `intimidate` (`23.05`), `stat_drop` (`23.32`) |

---

## SFX Mapping (`assets\audio\sfx\`)

Mapped directly to the local Gen 4 SFX pack inside `render.mjs`:
- `ball_throw` → `Battle throw.wav` (fallback `ball_throw.mp3`)
- `ball_bounce` → `Battle ball drop.wav`
- `ball_open` → `Battle recall.wav`
- `cry_garchomp` / `cry_empoleon` / `cry_staraptor` → `cry_garchomp.ogg`, `cry_empoleon.ogg`, `cry_staraptor.ogg` (fallback `cry_staravia.ogg`)
- `ui_cursor` / `ui_confirm` → `GUI sel cursor.wav`, `GUI sel decision.wav`
- `cutin` → `se_gui_battle_swoosh.wav`
- `rock_smash` → `Rock Smash.wav` (+ procedural sub-bass rumble)
- `hit_super` / `hit_crit` → `Battle damage super.wav`, `Cut.wav`
- `faint` → `Pkmn faint.wav`
- `potion` → `Pkmn healing.wav`
- `intimidate` / `stat_drop` → `se_gui_battle_ready.wav`, `Battle damage weak.wav`
- `ice_beam` & `low_hp` → Currently synthesized in `render.mjs`; drop `ice_beam.wav`/`.mp3` and `low_hp.wav`/`.mp3` into `assets\audio\sfx\` to override automatically.

---

## Render Commands (PowerShell in `C:\hd2d-arena`)

```powershell
# Horizontal 16:9 (1920x1080 @ 60fps, 25s)
node render.mjs --aspect=16:9 --fps=60 --duration=25 --out=output/arena_sweep_v9_3.mp4

# Vertical 9:16 Shorts (1080x1920 @ 60fps, 25s)
node render.mjs --aspect=9:16 --fps=60 --duration=25 --out=output/arena_sweep_v9_3_shorts.mp4

# Custom BGM or volume override
node render.mjs --aspect=16:9 --fps=60 --duration=25 --bgm=assets/audio/cynthia_theme.mp3 --bgm-vol=0.38
```

---

## Recommended Next Tasks for AGY
1. **Verify V9.3 Render:** Run a 16:9 render (and optional 9:16 Shorts test) to inspect the new vertical Disgaea-style cut-ins, Lucas's updated landing spot `(-5.45, 1.9)`, and the redesigned chamfered HP/moveset windows.
2. **Modularize `index.html`:** Split the single-file `index.html` into clean ES modules (`src/config.js`, `src/environment.js`, `src/vfx.js`, `src/hud.js`, `src/sprites.js`, `src/main.js`) while keeping `index.html` thin so future edits never hit single-file length limits.
3. **Final Audio Polish:** Drop authentic Gen 4 `ice_beam.wav`, `low_hp.wav`, and Cynthia's exact Platinum Champion OST (`assets/audio/cynthia_theme.mp3`) if desired, and fine-tune `BGM_VOLUME` / SFX gains.
4. **Optional Visual Upgrades:** Add 9:16 Shorts safe-zone tuning (preventing party bars/shouts from colliding with YouTube Shorts/Reels UI overlays) and a dramatic closing freeze-frame / cliffhanger card at `24.5–25.0s`.