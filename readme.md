Oh, I like this idea! 😁 Wizard of Wor is actually a great candidate for a browser-based remake. The gameplay is relatively straightforward, but there's plenty of room to modernize the presentation without losing what made the original fun.

I'd approach this as a faithful recreation of the Commodore 64 game first, with a flexible rendering system that allows different visual themes.

The important thing is to keep the gameplay independent of the graphics. That way, switching from the classic C64 appearance to a modern neon arcade style doesn't change how the game plays.

Below is a detailed prompt you can paste into Google AI Studio.

🎮 Project Prompt: Wizard of Wor Web Edition
1. Project Overview

Create a complete, playable, browser-based recreation inspired by the classic Commodore 64 game Wizard of Wor.

The application must use exclusively:

HTML5
CSS3
Vanilla JavaScript (ES6+)
HTML5 Canvas 2D API
Web Audio API

Absolutely no third-party dependencies, frameworks, libraries, or external services.

The game must run entirely client-side and should work when served from a simple local HTTP server.

The objective is to faithfully recreate the gameplay, atmosphere, controls, maze structure, enemy behavior, and arcade pacing of the original game while introducing optional modern graphical skins and quality-of-life improvements.

Primary design philosophy

Classic gameplay, interchangeable presentation.

The original game's mechanics must remain consistent regardless of the selected graphical theme.

Prioritize gameplay accuracy, responsive controls, predictable collision detection, and maintainable code over unnecessary visual effects.

The finished application should feel like a genuine classic arcade game, not a loosely inspired modern interpretation.

2. Technical Requirements
Technology

Use:

HTML5 for the application structure.
CSS3 for layout, menus, and interface styling.
Vanilla JavaScript for all game logic.
Canvas 2D for rendering the maze, characters, enemies, projectiles, and visual effects.
Web Audio API for synthesized sound effects and music.

Do not use:

React
Vue
Angular
Phaser
PixiJS
Three.js
jQuery
TypeScript
npm packages
CDNs
External assets or APIs

The entire application must be self-contained.

Suggested project structure
wizard-of-wor/
│
├── index.html
├── css/
│   ├── main.css
│   └── themes.css
│
├── js/
│   ├── main.js
│   ├── game.js
│   ├── gameLoop.js
│   ├── input.js
│   ├── renderer.js
│   ├── audio.js
│   ├── collision.js
│   ├── maze.js
│   ├── player.js
│   ├── enemies.js
│   ├── projectiles.js
│   ├── scoring.js
│   ├── gameState.js
│   └── themes.js
│
└── assets/
    └── README.md


The assets directory should not be required for the game to function.

All necessary graphics and sounds should be generated programmatically.

Use native JavaScript ES modules.

3. Core Gameplay

Recreate the original Wizard of Wor arcade gameplay as closely as practical.

The player controls a warrior inside a maze populated by hostile creatures.

The objective is to eliminate enemies, survive increasingly difficult stages, and accumulate points.

Player movement

The player must:

Move in four directions.
Navigate maze corridors.
Be blocked by solid walls.
Fire projectiles horizontally or vertically.
Aim in the direction they are facing.
Move and fire simultaneously.
Experience immediate, responsive controls.

Movement should feel like a classic arcade game rather than a modern physics-based game.

Movement implementation

Use a logical tile-based maze with smooth visual movement.

The movement system must support:

Grid-aligned navigation.
Smooth interpolation between cells.
Direction changes at intersections.
Optional buffered turns.
Consistent movement speed independent of frame rate.

Avoid physics engines.

Use explicit maze collision logic.

Player lives

Implement a configurable number of starting lives.

When a player is hit:

Trigger a death animation.
Play an appropriate sound.
Decrease the player's remaining lives.
Apply the appropriate respawn or round-ending behavior.
Continue until all lives are exhausted.

Provide a configurable brief invulnerability period after respawning if needed for fair gameplay.

Any gameplay changes from the original must be documented.

4. Two-Player Support

The original game's two-player experience is an important feature.

Implement:

Single-player mode

One human-controlled warrior.

Two-player cooperative mode

Two human-controlled warriors sharing the maze.

Both players must be able to move and fire independently.

Each player should have:

Independent movement.
Independent firing.
Separate lives.
Separate scores.
Distinct character colors.
Controls

Player 1

Action	Key
Move	WASD
Fire	Space

Player 2

Action	Key
Move	Arrow keys
Fire	Enter

Make controls configurable through the settings interface.

Support multiple simultaneous key presses using keyboard state tracking.

Prevent browser scrolling when gameplay keys are active.

Optional original-style behavior

Provide a configurable Friendly Fire setting.

When enabled, projectiles can damage the other player.

When disabled, players cannot damage each other.

This setting must be independent of enemy projectile collision.

5. Maze System

The maze is central to the game's identity.

Implement a grid-based maze system supporting:

Solid walls.
Walkable corridors.
Intersections.
Enemy spawn locations.
Player spawn locations.
Side passages and special connections where appropriate.
Multiple maze layouts.
Classic maze mode

Recreate the recognizable layouts and progression of the original game as accurately as possible.

Do not substitute random mazes for the classic levels.

Store maze layouts as data rather than hardcoding them into rendering logic.

For example:

const maze = {
    id: "classic-01",
    name: "Classic Dungeon",

    width: 21,
    height: 15,

    tiles: [
        // Maze data
    ],

    playerSpawns: [],
    enemySpawns: []
};


The dimensions above are illustrative, not a claim about the original maze.

Additional maze modes

Support:

Classic mazes
Randomly generated mazes
Custom mazes

Classic mazes should be the default.

Randomly generated mazes must be validated to ensure:

All required areas are reachable.
Players cannot spawn inside walls.
Enemies cannot spawn inside walls.
The maze is playable.
There are no permanently inaccessible enemies.

A custom maze editor can be considered a later enhancement.

6. Enemy System

Implement the recognizable enemy types and progression associated with Wizard of Wor.

The enemy system should include:

Burwors

Basic enemies that patrol the maze.

Garwors

More dangerous enemies with increased movement speed and the ability to become invisible.

Thorwors

Advanced enemies that are faster and more threatening.

Worluk

A special enemy that appears under appropriate conditions and provides a significant scoring opportunity.

Wizard of Wor

A powerful special enemy capable of appearing, disappearing, teleporting, and attacking the players.

Important: Research and reproduce the original enemy behavior, spawn rules, visibility mechanics, scoring, and stage progression rather than inventing arbitrary mechanics.

Where historical behavior cannot be established confidently, isolate the assumption in configuration and document it.

Enemy AI

Enemies must navigate the maze intelligently.

Use a combination of:

Grid-based movement.
Corridor navigation.
Intersection decisions.
Player detection.
Controlled randomness.
Difficulty-dependent behavior.

Enemies must not:

Pass through solid walls.
Become permanently stuck.
Teleport unless their enemy type permits it.
Move diagonally.
Change direction in physically impossible ways.
Invisible enemies

Invisible enemies must remain logically present and collidable.

Their visibility state must not affect:

Collision detection.
Projectile hits.
Navigation.
Enemy targeting.

Implement appropriate radar or detection mechanics consistent with the original game.

7. Combat System

Players fire projectiles along maze corridors.

Implement:

Directional firing.
Projectile movement.
Projectile-to-wall collision.
Projectile-to-enemy collision.
Projectile-to-player collision when friendly fire is enabled.
Enemy projectiles.
Hit animations.
Projectile removal.

Projectiles must never pass through solid maze walls.

Use swept collision detection or sufficiently robust fixed-step movement to prevent projectiles from skipping targets at high speed.

Projectile behavior must remain consistent at different display refresh rates.

Do not allow rendering frame rate to influence weapon effectiveness.

8. Scoring and Progression

Implement an arcade-style scoring system.

Include:

Points for eliminating enemies.
Enemy-specific score values.
Bonus points.
Special enemy bonuses.
High scores.
Stage completion bonuses where appropriate.
Extra lives based on score thresholds if supported by the selected ruleset.
High scores

Store high scores locally using localStorage.

No server or account system is required.

Maintain separate high-score lists for:

Classic mode
Modified gameplay modes

Visual themes must not create separate high-score categories because they do not change gameplay.

Progression

As stages advance:

Enemy behavior becomes more challenging.
Enemy movement speeds may increase.
More dangerous enemy types appear.
Special encounters become possible.
Maze layouts change according to the classic progression.

Use data-driven stage definitions.

9. Graphics and Theme System

This is one of the most important architectural requirements.

The rendering system must be completely separated from gameplay logic.

Implement a theme manager that can change the entire game's appearance without modifying:

Maze geometry
Collision detection
Movement speed
Enemy AI
Projectile behavior
Scoring
Game progression

Themes must be selectable from the main menu and during a paused game.

Theme 1: Classic C64

This should be the default.

Recreate the appearance of the Commodore 64 version as faithfully as possible.

Include:

Dark background.
Bright, simple maze walls.
Low-resolution pixel graphics.
Classic warrior sprites.
Recognizable enemy silhouettes.
Limited color palette.
Pixelated projectiles.
Retro arcade HUD.
Appropriate sprite animation.

Use a low-resolution logical rendering surface scaled to the browser window using nearest-neighbor scaling.

Disable image smoothing.

Avoid gradients, anti-aliasing, particle effects, and modern visual embellishments in this theme.

The goal is authentic retro presentation.

Theme 2: Neon Arcade

A modern interpretation of the original arcade aesthetic.

Include:

Black background.
Glowing cyan, magenta, and purple maze walls.
Neon-colored enemies.
Bright projectiles.
Subtle bloom-like effects.
Animated wall illumination.
Glowing player characters.

Effects should remain subtle enough to preserve gameplay clarity.

Theme 3: Modern Pixel Art

A polished 16-bit-inspired interpretation.

Include:

Detailed pixel-art characters.
More elaborate wall tiles.
Improved animation.
Richer color palette.
Environmental details.
Animated enemy sprites.
Retro-inspired HUD.

Maintain the original maze geometry and character hitboxes.

Theme 4: Vector Arcade

Inspired by classic vector-display arcade machines.

Include:

Black background.
Thin glowing outlines.
Wireframe characters.
Vector-style enemies.
Minimalist projectiles.
Subtle phosphor effects.

Use Canvas drawing commands rather than external SVG libraries.

Theme 5: Sci-Fi Facility

Reimagine the maze as a futuristic space installation.

Include:

Metallic corridors.
Illuminated wall panels.
Robotic or alien enemies.
Armored player characters.
Energy projectiles.
Sci-fi HUD.

This theme is purely visual.

It must not introduce new gameplay mechanics.

10. Theme Architecture

Define a theme interface or configuration structure.

For example:

const theme = {
    id: "classic-c64",
    name: "Classic C64",

    colors: {
        background: "#000000",
        walls: "#00ffff",
        player1: "#ffff00",
        player2: "#00ff00"
    },

    renderWall(ctx, tile, x, y, size) {
        // Theme-specific rendering
    },

    renderPlayer(ctx, player, x, y) {
        // Theme-specific rendering
    },

    renderEnemy(ctx, enemy, x, y) {
        // Theme-specific rendering
    },

    renderProjectile(ctx, projectile, x, y) {
        // Theme-specific rendering
    }
};


The example colors are placeholders. Verify the appropriate classic palette before implementing the authentic C64 theme.

Each theme must implement a consistent rendering contract.

The core game engine must not contain theme-specific conditional logic.

For example, avoid:

if (theme === "neon") {
    // Special gameplay logic
}


Theme selection must only affect rendering and optional audiovisual presentation.

11. Audio System

Use the native Web Audio API.

Do not rely on external sound libraries.

Implement programmatically generated sounds for:

Player movement where appropriate.
Player firing.
Enemy firing.
Enemy death.
Player death.
Stage completion.
Special enemy appearance.
Wizard appearance.
Game over.
Menu navigation.
Classic audio mode

Attempt to recreate the character of the original C64 sound effects and musical cues.

Use synthesized waveforms, envelopes, pitch modulation, and noise generation.

The implementation should evoke the original SID-chip sound without requiring a full SID emulator.

Modern audio mode

Provide an optional enhanced sound profile.

Include:

Richer synthesized effects.
Stereo positioning where appropriate.
Improved impact sounds.
Atmospheric background audio.
Audio settings

Provide:

Master volume.
Sound effects volume.
Music volume.
Mute toggle.
Classic/enhanced audio selection.

Respect browser autoplay restrictions by initializing or resuming the AudioContext after a user interaction.

12. Game Interface

Create a polished but lightweight interface.

Main menu

Include:

Start Single Player
Start Two Player
Select Theme
Select Game Mode
Controls
Settings
High Scores
In-game HUD

Display:

Player 1 score
Player 2 score when applicable
Remaining lives
Current dungeon/stage
High score
Relevant status indicators
Pause menu

Include:

Resume
Restart
Change Theme
Audio Settings
Return to Main Menu

The game must pause automatically when the browser tab becomes hidden.

Do not allow enemies to continue moving while the game is paused.

13. Game Loop

Implement a deterministic fixed-timestep simulation.

Use requestAnimationFrame() for rendering.

Use a fixed simulation interval, such as 1/60 second, with an accumulator.

Example:

const STEP = 1 / 60;

let accumulator = 0;
let previousTime = 0;

function frame(timestamp) {
    const delta = Math.min(
        (timestamp - previousTime) / 1000,
        0.25
    );

    previousTime = timestamp;
    accumulator += delta;

    while (accumulator >= STEP) {
        update(STEP);
        accumulator -= STEP;
    }

    render(accumulator / STEP);

    requestAnimationFrame(frame);
}


This is an illustrative loop, not a complete production implementation. Handle initialization, pause/resume timing, and maximum catch-up steps correctly.

Important invariants
Simulation must not depend on rendering frame rate.
Rendering must not modify gameplay state.
Pausing must stop simulation time.
Collision detection must be deterministic.
Input processing must remain consistent.
Changing themes must not alter gameplay.
Game objects must have stable identities.
Entity removal must not invalidate active iteration.
14. Display and Scaling

The game must adapt to different browser window sizes.

Requirements:

Maintain the correct gameplay aspect ratio.
Center the game area.
Scale the canvas appropriately.
Support fullscreen mode.
Support high-DPI displays.
Prevent blurry classic pixel graphics.
Avoid stretching the maze disproportionately.

Classic C64 mode should use integer scaling when practical.

Modern themes may render at native display resolution while preserving the same logical coordinates.

The game should remain playable on typical desktop and laptop displays.

Mobile touchscreen controls are optional and should not compromise desktop functionality.

15. Settings and Persistence

Use localStorage for:

Selected theme.
Audio preferences.
Keyboard mappings.
High scores.
Gameplay settings.

Validate stored data before using it.

Handle unavailable or corrupted localStorage gracefully.

Do not store unnecessary personal information.

16. Development Phases

Do not attempt to implement the entire game in one enormous response.

Develop the project incrementally.

Each phase must produce a functioning, testable application.

Phase 1: Foundation

Implement:

HTML/CSS application shell.
Canvas initialization.
Fixed-timestep game loop.
Keyboard input manager.
Maze data structure.
Classic maze rendering.
Player movement.
Wall collision.

Deliver a playable maze-navigation prototype.

Phase 2: Combat

Implement:

Player facing direction.
Projectiles.
Firing.
Projectile collision.
Basic enemy entities.
Enemy elimination.

Deliver a functional arcade combat prototype.

Phase 3: Enemy AI

Implement:

Enemy navigation.
Multiple enemy types.
Enemy attacks.
Enemy visibility.
Difficulty progression.
Enemy spawning.

Deliver a functional single-player game.

Phase 4: Arcade Rules

Implement:

Lives.
Scoring.
Stage transitions.
Special enemies.
High scores.
Game over.
Classic gameplay progression.

Deliver a complete classic-style game.

Phase 5: Two-Player Mode

Implement:

Second player.
Independent controls.
Friendly fire.
Cooperative play.
Two-player scoring.

Deliver functional local multiplayer.

Phase 6: Audio

Implement:

Web Audio sound engine.
Classic synthesized effects.
Enhanced audio mode.
Volume controls.
Phase 7: Themes

Implement:

Theme interface.
Classic C64 theme.
Neon Arcade theme.
Modern Pixel Art theme.
Vector Arcade theme.
Sci-Fi Facility theme.

Ensure themes do not affect gameplay.

Phase 8: Polish and Testing

Implement:

Main menu.
Settings.
High-score interface.
Fullscreen.
Responsive scaling.
Performance improvements.
Final gameplay testing.
17. Testing Requirements

Create a lightweight test harness using vanilla JavaScript.

Do not introduce testing frameworks.

Tests should verify:

Players cannot pass through walls.
Enemies cannot pass through walls.
Projectiles collide with walls.
Projectiles collide with valid targets.
Invisible enemies remain collidable.
Player deaths decrement lives correctly.
Scores update correctly.
Stage transitions occur correctly.
Theme switching does not modify gameplay state.
Pausing stops simulation.
Game behavior is independent of rendering frame rate.
Two-player inputs work simultaneously.
Maze layouts are valid and connected where required.
Enemy navigation cannot produce invalid positions.
Restarting a game resets transient state correctly.

Where randomness is used, implement a seedable pseudo-random number generator to make tests reproducible.

18. Code Quality Requirements

The code must be:

Modular.
Readable.
Maintainable.
Well documented.
Free of unnecessary abstractions.
Independent of third-party libraries.

Use clear interfaces between modules.

Avoid circular imports.

Avoid unnecessary global variables.

Do not combine the entire application into a single JavaScript file.

Separate:

Simulation
Rendering
Input
Audio
Game state
Configuration
Persistence

Prefer straightforward solutions over elaborate design patterns.

19. Instructions for Google AI Studio

Follow these development rules strictly.

Rule 1: Work incrementally

Implement one phase at a time.

Do not proceed to the next phase until the current phase is functional and reviewed.

Rule 2: Deliver complete files

When creating or modifying files, provide their complete contents unless explicitly instructed otherwise.

Never use placeholders such as:

// Existing code goes here

Rule 3: Maintain compatibility

Do not rewrite unrelated modules unnecessarily.

Preserve existing functionality when adding features.

Rule 4: Explain design decisions

Before implementing a significant subsystem, briefly explain:

Its responsibilities.
Its interfaces.
Its dependencies.
Its important invariants.
Rule 5: Do not fabricate authenticity

If the exact original mechanics, maze layouts, enemy timings, or sound effects are uncertain, state that clearly.

Do not invent values and describe them as historically accurate.

Rule 6: Keep the application playable

Every completed phase must leave the project in a working state.

Rule 7: Test before declaring completion

Provide the tests performed, their expected results, and any remaining limitations.

Do not claim that code has been executed or tested unless it actually has.

20. Initial Task

There are three things I'd pay particular attention to with this project.

1. Get the original gameplay right

Wizard of Wor has a very distinctive feel.

It's not just characters running around a maze shooting monsters. The pacing, enemy behavior, radar, maze layouts, and two-player interactions are what make it recognizable.

I'd strongly recommend treating the original C64 version as the reference implementation, rather than mixing mechanics from different ports.

One particularly important detail is the radar display, which should be treated as a core gameplay feature, not merely decorative UI.

2. Keep classic mode genuinely classic

I'd separate the game into two gameplay presets:

Classic Mode

Faithful original mechanics.
Original maze progression.
Original scoring.
Original enemy behavior.
Original-style controls and pacing.

Enhanced Mode

Optional quality-of-life improvements.
Adjustable difficulty.
Optional friendly-fire rules.
Additional maze layouts.
Potentially new enemy behaviors.

Both modes should support every graphical skin.

This prevents modern additions from gradually changing the classic experience.

3. Don't let AI Studio build everything immediately

This is probably the biggest practical recommendation.

AI coding assistants are quite capable of creating a convincing-looking arcade game, but subtle gameplay problems tend to accumulate when too many systems are implemented simultaneously.

I'd get these working in order:

Accurate maze geometry.
Player movement that feels right.
Projectiles and collision.
Basic enemies.
Original enemy behaviors.
Scoring and progression.
Two-player gameplay.
Sound and graphics.

Once the game feels right, adding skins becomes relatively straightforward.

One design decision I'd suggest making early

Should the classic C64 mode attempt to reproduce the original game almost exactly, including its original quirks, or should it be a slightly modernized interpretation? (answer: maybe an option with original game as default)

Personally, I'd lean toward near-perfect C64 gameplay fidelity with optional modern enhancements.

That gives you a proper preservation-style recreation underneath, while the alternative skins can make it feel like a completely different arcade game without changing the mechanics.

note that the sound reproduction is a very important aspect of the game nostalgia








### Phases 2–7 Design Overview

All gameplay, AI, scoring, audio, and visual subsystems are now implemented with strict separation between **deterministic simulation** (`1/60`s fixed step in normalized `11×6` cell space) and **stateless presentation** (Canvas 2D themes + Web Audio synthesis).

#### Key Subsystem Responsibilities & Invariants

1. **Seedable RNG (`js/rng.js`)**
   - **Responsibilities:** Deterministic `mulberry32` PRNG for enemy decisions, teleport spots, and random maze generation.
   - **Invariants:** Identical seeds and inputs produce bit-identical simulation outcomes.

2. **Swept Combat & Projectiles (`js/collision.js`, `js/projectiles.js`)**
   - **Responsibilities:** Continuous swept/sub-step projectile advancement against thin maze walls, enemy hitboxes, player hitboxes (respecting `friendlyFire`), and opposing bolts.
   - **Invariants:** Projectiles never tunnel through thin `0`-width maze walls regardless of speed; invisible Garwors/Thorwors remain 100% logically collidable.

3. **Enemy AI & Wave Progression (`js/enemies.js`)**
   - **Responsibilities:** `Burwor`, `Garwor`, `Thorwor`, `Worluk`, and `Wizard of Wor` movement, line-of-sight firing, Garwor/Thorwor invisibility (revealing when sharing an unobstructed corridor line-of-sight with a live Worrior), Worluk side-door escape AI, Wizard teleportation, and dynamic monster speed-up as fewer monsters remain.
   - **Invariants:** Enemies only traverse open grid edges, never occupy invalid coordinates, and always appear on the Radar (except the Wizard of Wor, matching the arcade/C64 rule).

4. **Arcade Rules, Mazes & Scoring (`js/maze.js`, `js/scoring.js`, `js/gameState.js`)**
   - **Responsibilities:** Classic `11×6` dungeons (Early Dungeons, Worlord open dungeons, **The Arena**, **The Pit**), validated symmetric **Random Maze** generator, classic replacement wave progression (`Burwor → Garwor → Thorwor → Worluk → optional Wizard`), classic scoring (`100 / 200 / 500 / 1000+2× / 2500+2× / 1000 friendly-fire`), extra lives, and `localStorage` high-score tables separated strictly by gameplay ruleset (`classic` vs `enhanced`), never by visual theme.

5. **Two-Player Co-op / Versus (`js/player.js`, `js/input.js`)**
   - **Responsibilities:** Simultaneous independent movement, aiming, firing, lives, cubbyhole respawn countdowns, and scores for P1 (Yellow, right cubbyhole, `WASD + Space`) and P2 (Light Blue, left cubbyhole, `Arrows + Enter`), with configurable `Friendly Fire` and keybindings.

6. **Web Audio Synthesizer (`js/audio.js`)**
   - **Responsibilities:** Zero-asset Web Audio API synthesis with **Classic SID-inspired** and **Enhanced** profiles: 5-note *"Danger Ahead"* stage motif (holding the final note on Double-Score dungeons), accelerating heartbeat bass pulse as monsters are cleared, laser fire, explosions, Worluk/Wizard sirens, game over, and UI clicks, with Master/SFX/Music volumes and Mute.

7. **5 Interchangeable Visual Themes (`js/themes.js`, `js/renderer.js`)**
   - **Responsibilities:** `classic-c64` (default `320×200` integer-scaled Colodore pixels), `neon-arcade` (glowing cyan/magenta/purple bloom), `modern-pixel` (16-bit beveled tiles & shaded sprites), `vector-arcade` (phosphor wireframe outlines), and `sci-fi` (metallic station corridors & armored troopers).
   - **Invariants:** Core simulation has zero conditionals on `themeId`; switching themes mid-game leaves `gameState` untouched.

> **Authenticity Notes (Rule 5):** Verified historical values are used for scoring (`100/200/500/1000/2500/1000`), Double-Score Worluk/Wizard triggers, `11×6` dungeon grid dimensions, Worluk escape behavior, Garwor/Thorwor line-of-sight visibility + radar tracking, Wizard radar invisibility, and 1-active-bolt-per-Worrior firing. Exact C64 ROM wall bitmasks for Dungeons 2–7, exact sub-pixel movement speed tables, exact Wizard teleport interval timings, and exact SID register envelopes have not been extracted from a C64 disassembly here and are isolated as data/config values.

---

### Complete Project Files (Phases 2–7)

Update/create the following complete files in your `wizard-of-wor/` directory:

#### `index.html`
```html

```

#### `css/main.css`
```css

```

#### `css/themes.css`
```css

```

#### `js/config.js`
```js

```

#### `js/rng.js`
```js

```

#### `js/maze.js`
```js

```

#### `js/collision.js`
```js

```

#### `js/player.js`
```js

```

#### `js/projectiles.js`
```js

```

#### `js/enemies.js`
```js

```

#### `js/scoring.js`
```js

```

#### `js/input.js`
```js

```

#### `js/audio.js`
```js

```

#### `js/themes.js`
```js

```

#### `js/renderer.js`
```js

```

#### `js/gameState.js`
```js

```

#### `js/gameLoop.js`
```js

```

#### `js/game.js`
```js

```

#### `js/main.js`
```js

```

#### `tests/testRunner.html`
```html

```

#### `tests/all.test.js`
```js

```

---

### Verification & Remaining Limitations (Rule 7)

> **Execution Status:** This environment does not run a local browser or JavaScript test runner, so **the files and automated tests above have not been executed here**.

Once served locally (`python3 -m http.server 8080` from `wizard-of-wor/`):
1. **Run Automated Tests:** Open `http://localhost:8080/tests/testRunner.html`.
   - **Expected:** `Summary: 11/11 passed`, covering maze validity/connectivity (Classic + 20 Random mazes), wall blocking, enemy fuzz bounds, high-speed swept projectile collision, invisible-enemy collision, friendly-fire toggling, lives/game-over, stage clear + Double Score, 2P simultaneous input, theme state-independence, and pause/fixed-step determinism.
2. **Playtest Checklist (`http://localhost:8080/index.html`):**
   - Start **1P** and **2P** from the Main Menu; test `WASD + Space` (P1) and `Arrows + Enter` (P2) simultaneously.
   - Verify Garwors/Thorwors vanish outside line-of-sight, reappear when aligned in your corridor, and always remain visible on the bottom Radar (while the Wizard of Wor stays hidden from Radar).
   - Switch between all 5 themes (**Classic C64**, **Neon Arcade**, **Modern Pixel Art**, **Vector Arcade**, **Sci-Fi Facility**) from both the top bar and the Pause menu, confirming identical gameplay behavior.
   - Test **Classic SID Synth** vs **Enhanced Stereo Synth**, volume sliders, mute toggle, key rebinding, and `localStorage` high-score separation between Classic and Enhanced modes.
3. **Remaining Phase 8 Polish Items (if desired next):**
   - Optional mobile/touchscreen virtual D-pad, animated score popups (`+1000`, `DOUBLE SCORE!`) rendered directly on canvas, and optional ROM-exact wall bitmask verification for Dungeons 1–7.
