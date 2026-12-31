import { ENTITY_HIT_RADIUS, ENEMY_TYPES } from "./config.js";
import { entitiesOverlap } from "./collision.js";
import { createEnemy, pickSpawnCell, updateEnemies } from "./enemies.js";
import { createGameLoop } from "./gameLoop.js";
import { advanceToNextStage, createGameState, setPaused } from "./gameState.js";
import { createInputManager } from "./input.js";
import { killPlayer, updatePlayer } from "./player.js";
import { createEffect, createProjectile, updateEffects, updateProjectiles } from "./projectiles.js";
import { createRenderer } from "./renderer.js";
import { createAudioEngine } from "./audio.js";
import {
    awardEnemyScore,
    awardFriendlyFireScore,
    clearHighScores,
    getTopScore,
    loadHighScores,
    loadPersistedSettings,
    recordHighScore,
    savePersistedSettings
} from "./scoring.js";

/**
 * Pure deterministic simulation step returning audio cue descriptors.
 * Used identically by both the browser loop and automated tests.
 */
export function stepSimulation(gameState, inputSource, dt) {
    const audioCues = [];

    if (gameState.paused || gameState.phase === "menu" || gameState.phase === "gameover") {
        return audioCues;
    }

    updateEffects(gameState.effects, dt);

    if (gameState.phase === "stageIntro") {
        gameState.phaseTimer -= dt;
        if (gameState.phaseTimer <= 0) {
            gameState.phase = "playing";
        }
        gameState.tickCount += 1;
        gameState.elapsedTime += dt;
        return audioCues;
    }

    if (gameState.phase === "stageClear") {
        gameState.phaseTimer -= dt;
        if (gameState.phaseTimer <= 0) {
            advanceToNextStage(gameState);
            audioCues.push({ type: "stageIntro", doubleScore: gameState.doubleScoreActive });
        }
        gameState.tickCount += 1;
        gameState.elapsedTime += dt;
        return audioCues;
    }

    // Active play
    if (gameState.doorCooldown > 0) {
        gameState.doorCooldown = Math.max(0, gameState.doorCooldown - dt);
    }

    // Keep escape doors open while Worluk or Wizard is active.
    const bossOpen = gameState.enemies.some(
        (e) =>
            e.alive &&
            (e.type === ENEMY_TYPES.WORLUK || e.type === ENEMY_TYPES.WIZARD)
    );
    const effectiveDoorCooldown = bossOpen ? 0 : gameState.doorCooldown;

    // 1. Update players
    for (const player of gameState.players) {
        const intent = inputSource.getPlayerIntent(player.id, gameState.playerCount);
        const activeShots = gameState.projectiles.filter(
            (pr) => pr.ownerType === "player" && pr.ownerId === player.id
        ).length;

        const pRes = updatePlayer(
            player,
            intent,
            gameState.maze,
            dt,
            effectiveDoorCooldown,
            gameState.ruleset,
            activeShots
        );

        if (pRes.usedEscapeDoor) {
            gameState.doorCooldown = gameState.ruleset.doorCooldownSeconds;
            audioCues.push({ type: "doorWarp", x: player.x });
        }

        if (pRes.fired) {
            gameState.projectiles.push(
                createProjectile({
                    ownerId: player.id,
                    ownerType: "player",
                    x: player.x,
                    y: player.y,
                    dir: player.facing,
                    colorKey: player.colorKey
                })
            );
            audioCues.push({ type: "playerFire", x: player.x });
        }
    }

    // 2. Update enemies
    const enemyEvents = updateEnemies(
        gameState.enemies,
        gameState.players,
        gameState.maze,
        dt,
        effectiveDoorCooldown,
        gameState.rng
    );

    for (const ev of enemyEvents) {
        if (ev.type === "enemyFired") {
            gameState.projectiles.push(
                createProjectile({
                    ownerId: ev.enemy.type,
                    ownerType: "enemy",
                    x: ev.enemy.x,
                    y: ev.enemy.y,
                    dir: ev.dir,
                    colorKey: "white"
                })
            );
            audioCues.push({ type: "enemyFire", x: ev.enemy.x });
        } else if (ev.type === "wizardTeleport") {
            gameState.effects.push(createEffect("teleport", ev.x, ev.y, "purple", 0.3));
        } else if (ev.type === "doorUsed") {
            gameState.doorCooldown = gameState.ruleset.doorCooldownSeconds;
        }
    }

    // 3. Update projectiles & swept hits
    const projEvents = updateProjectiles(
        gameState.projectiles,
        gameState.enemies,
        gameState.players,
        gameState.maze,
        dt,
        gameState.friendlyFire
    );

    for (const ev of projEvents) {
        if (ev.type === "enemyHit") {
            const shooter = gameState.players.find((p) => p.id === ev.shooterId);
            if (shooter) {
                const scoreRes = awardEnemyScore(
                    shooter,
                    ev.enemy.type,
                    gameState.doubleScoreActive,
                    gameState.ruleset
                );
                if (scoreRes.grantsDoubleScore) {
                    gameState.nextStageDoubleScore = true;
                }
            }
            gameState.effects.push(createEffect("explosion", ev.enemy.x, ev.enemy.y, "white", 0.32));
            audioCues.push({ type: "enemyDeath", x: ev.enemy.x });
            handleEnemyReplacementSpawns(gameState, ev.enemy.type, audioCues);
        } else if (ev.type === "friendlyFireHit") {
            if (killPlayer(ev.victim)) {
                const shooter = gameState.players.find((p) => p.id === ev.shooterId);
                if (shooter) {
                    awardFriendlyFireScore(shooter, gameState.ruleset);
                }
                gameState.effects.push(createEffect("explosion", ev.victim.x, ev.victim.y, "yellow", 0.45));
                audioCues.push({ type: "playerDeath", x: ev.victim.x });
            }
        } else if (ev.type === "playerHitByEnemy") {
            if (killPlayer(ev.victim)) {
                gameState.effects.push(createEffect("explosion", ev.victim.x, ev.victim.y, "red", 0.45));
                audioCues.push({ type: "playerDeath", x: ev.victim.x });
            }
        } else if (ev.type === "wallHit") {
            gameState.effects.push(createEffect("spark", ev.x, ev.y, ev.colorKey, 0.14));
            audioCues.push({ type: "wallHit", x: ev.x });
        }
    }

    // 4. Direct enemy-player body collision
    for (const enemy of gameState.enemies) {
        if (!enemy.alive) continue;
        for (const player of gameState.players) {
            if (player.status !== "active" || player.invulnTimer > 0) continue;
            if (entitiesOverlap(enemy, player, ENTITY_HIT_RADIUS)) {
                if (killPlayer(player)) {
                    gameState.effects.push(createEffect("explosion", player.x, player.y, "red", 0.45));
                    audioCues.push({ type: "playerDeath", x: player.x });
                }
            }
        }
    }

    // Clean up dead enemies array while keeping stage progression accurate.
    gameState.enemies = gameState.enemies.filter((e) => e.alive);

    // 5. Tempo heartbeat pulse
    const remaining = gameState.enemies.length;
    if (remaining > 0) {
        const pulseInterval = remaining <= 1 ? 0.24 : remaining <= 3 ? 0.38 : 0.55;
        gameState.tempoTimer += dt;
        if (gameState.tempoTimer >= pulseInterval) {
            gameState.tempoTimer = 0;
            audioCues.push({ type: "tempoPulse", remaining });
        }
    }

    // 6. Check Game Over (all players exhausted lives & death animations)
    const allEliminated = gameState.players.every((p) => p.status === "eliminated");
    if (allEliminated) {
        gameState.phase = "gameover";
        audioCues.push({ type: "gameOver" });
        gameState.tickCount += 1;
        gameState.elapsedTime += dt;
        return audioCues;
    }

    // 7. Check Stage Clear (no alive enemies and no pending Worluk/Wizard)
    if (
        gameState.enemies.length === 0 &&
        !gameState.wave.worlukPending &&
        !gameState.wave.wizardPending
    ) {
        gameState.phase = "stageClear";
        gameState.phaseTimer = 1.6;
        audioCues.push({ type: "stageClear" });
    }

    gameState.tickCount += 1;
    gameState.elapsedTime += dt;
    return audioCues;
}

function handleEnemyReplacementSpawns(gameState, defeatedType, audioCues) {
    const wave = gameState.wave;

    if (defeatedType === ENEMY_TYPES.BURWOR && wave.garworsRemainingToSpawn > 0) {
        wave.garworsRemainingToSpawn -= 1;
        const spot = pickSpawnCell(gameState.maze, gameState.players, gameState.rng);
        gameState.enemies.push(
            createEnemy(ENEMY_TYPES.GARWOR, spot.col, spot.row, gameState.stage, gameState.rng)
        );
        return;
    }

    if (defeatedType === ENEMY_TYPES.GARWOR && wave.thorworsRemainingToSpawn > 0) {
        wave.thorworsRemainingToSpawn -= 1;
        const spot = pickSpawnCell(gameState.maze, gameState.players, gameState.rng);
        gameState.enemies.push(
            createEnemy(ENEMY_TYPES.THORWOR, spot.col, spot.row, gameState.stage, gameState.rng)
        );
        return;
    }

    const aliveCount = gameState.enemies.filter((e) => e.alive).length;
    if (aliveCount === 0 && wave.worlukPending) {
        wave.worlukPending = false;
        const spot = pickSpawnCell(gameState.maze, gameState.players, gameState.rng);
        gameState.enemies.push(
            createEnemy(ENEMY_TYPES.WORLUK, spot.col, spot.row, gameState.stage, gameState.rng)
        );
        wave.wizardPending = gameState.rng.next() < wave.wizardChance;
        audioCues.push({ type: "worlukAlert" });
        return;
    }

    if (
        (defeatedType === ENEMY_TYPES.WORLUK || aliveCount === 0) &&
        aliveCount === 0 &&
        !wave.worlukPending &&
        wave.wizardPending
    ) {
        wave.wizardPending = false;
        const spot = pickSpawnCell(gameState.maze, gameState.players, gameState.rng);
        gameState.enemies.push(
            createEnemy(ENEMY_TYPES.WIZARD, spot.col, spot.row, gameState.stage, gameState.rng)
        );
        audioCues.push({ type: "wizardAppear" });
    }
}

export function createGame(dom) {
    const settings = loadPersistedSettings({
        themeId: "classic-c64",
        rulesetId: "classic",
        mazeMode: "classic",
        startingLives: 3,
        friendlyFire: true,
        audioProfile: "classic",
        masterVol: 0.8,
        sfxVol: 0.85,
        musicVol: 0.6,
        muted: false,
        p1FireCode: "Space",
        p2FireCode: "Enter"
    });

    let gameState = createGameState({
        rulesetId: settings.rulesetId,
        mazeMode: settings.mazeMode,
        startingLives: settings.startingLives,
        friendlyFire: settings.friendlyFire,
        playerCount: 1
    });

    const input = createInputManager(window, {
        p1FireCode: settings.p1FireCode,
        p2FireCode: settings.p2FireCode
    });
    const audio = createAudioEngine(settings);
    const renderer = createRenderer(dom.canvas, dom.stageContainer);
    renderer.setTheme(settings.themeId);

    let activeScoreTab = settings.rulesetId;

    function panFromX(cellX) {
        return (cellX / gameState.maze.width) * 2 - 1;
    }

    function playCues(cues) {
        for (const cue of cues) {
            const pan = typeof cue.x === "number" ? panFromX(cue.x) : 0;
            if (cue.type === "playerFire") audio.playPlayerFire(pan);
            else if (cue.type === "enemyFire") audio.playEnemyFire(pan);
            else if (cue.type === "enemyDeath") audio.playEnemyDeath(pan);
            else if (cue.type === "playerDeath") audio.playPlayerDeath(pan);
            else if (cue.type === "wallHit") audio.playWallHit(pan);
            else if (cue.type === "doorWarp") audio.playDoorWarp(pan);
            else if (cue.type === "worlukAlert") audio.playWorlukAlert();
            else if (cue.type === "wizardAppear") audio.playWizardAppear();
            else if (cue.type === "stageIntro") audio.playStageIntro(cue.doubleScore);
            else if (cue.type === "stageClear") audio.playStageClear();
            else if (cue.type === "gameOver") audio.playGameOver();
            else if (cue.type === "tempoPulse") audio.playTempoPulse(cue.remaining);
        }
    }

    function syncControlsAndOverlays() {
        dom.modeBadge.textContent = gameState.ruleset.name.toUpperCase();
        dom.hudThemeSelect.value = settings.themeId;
        dom.menuThemeSelect.value = settings.themeId;
        dom.pauseThemeSelect.value = settings.themeId;
        dom.menuRulesetSelect.value = settings.rulesetId;
        dom.menuMazeModeSelect.value = settings.mazeMode;
        dom.settingLives.value = String(settings.startingLives);
        dom.settingFriendlyFire.checked = settings.friendlyFire;
        dom.settingAudioProfile.value = settings.audioProfile;
        dom.settingMasterVol.value = String(Math.round(settings.masterVol * 100));
        dom.pauseMasterVol.value = String(Math.round(settings.masterVol * 100));
        dom.settingSfxVol.value = String(Math.round(settings.sfxVol * 100));
        dom.settingMusicVol.value = String(Math.round(settings.musicVol * 100));
        dom.muteBtn.textContent = settings.muted ? "Sound: OFF" : "Sound: ON";
        dom.ctrlP1Fire.textContent = settings.p1FireCode;
        dom.ctrlP2Fire.textContent = settings.p2FireCode;

        dom.mainMenuOverlay.classList.toggle("hidden", gameState.phase !== "menu");
        dom.pauseOverlay.classList.toggle("hidden", !gameState.paused);
        dom.gameoverOverlay.classList.toggle("hidden", gameState.phase !== "gameover");
        dom.pauseReasonText.textContent = gameState.pauseReason || "Simulation halted";
        dom.pauseBtn.textContent = gameState.paused ? "Resume (P)" : "Pause (P)";

        const p1 = gameState.players[0];
        const p2 = gameState.players[1];
        dom.hudP1Info.textContent = p1 ? `P1: ${p1.score} (${p1.lives} lives)` : "P1: —";
        dom.hudP2Info.textContent = p2 ? `P2: ${p2.score} (${p2.lives} lives)` : "P2: —";
        dom.hudStageInfo.textContent = `${gameState.maze.name} | High: ${getTopScore(gameState.rulesetId)}`;
    }

    function startNewMatch(playerCount) {
        audio.unlock();
        gameState = createGameState({
            rulesetId: settings.rulesetId,
            mazeMode: settings.mazeMode,
            startingLives: settings.startingLives,
            friendlyFire: settings.friendlyFire,
            playerCount,
            seed: Date.now() >>> 0
        });
        gameState.phase = "stageIntro";
        gameState.phaseTimer = 1.6;
        audio.playStageIntro(false);
        loop.resetTiming();
        syncControlsAndOverlays();
        renderer.render(gameState);
    }

    function recordScoresIfNeeded() {
        if (gameState.highScoreRecorded) return;
        gameState.highScoreRecorded = true;
        const bestPlayer = [...gameState.players].sort((a, b) => b.score - a.score)[0];
        if (bestPlayer && bestPlayer.score > 0) {
            recordHighScore(gameState.rulesetId, {
                score: bestPlayer.score,
                stage: gameState.stage,
                players: gameState.playerCount,
                label: bestPlayer.id.toUpperCase()
            });
        }
        dom.gameoverSummary.textContent = gameState.players
            .map((p) => `${p.id.toUpperCase()}: ${p.score} pts`)
            .join(" | ") + ` — Reached Dungeon ${gameState.stage}`;
    }

    function applyTheme(themeId) {
        settings.themeId = themeId;
        renderer.setTheme(themeId);
        savePersistedSettings(settings);
        syncControlsAndOverlays();
        renderer.render(gameState);
    }

    function renderHighScoreList() {
        const board = loadHighScores();
        const list = board[activeScoreTab] || [];
        dom.scoresTabClassic.classList.toggle("active", activeScoreTab === "classic");
        dom.scoresTabEnhanced.classList.toggle("active", activeScoreTab === "enhanced");
        dom.highScoreList.innerHTML = "";
        if (list.length === 0) {
            const li = document.createElement("li");
            li.textContent = "No high scores recorded yet.";
            dom.highScoreList.appendChild(li);
            return;
        }
        for (const entry of list) {
            const li = document.createElement("li");
            li.textContent = `${entry.score.toString().padStart(6, "0")} pts — ${entry.label} (${entry.players}P, Stage ${entry.stage})`;
            dom.highScoreList.appendChild(li);
        }
    }

    function update(dt) {
        const actions = input.consumeActions();
        if (gameState.phase !== "menu" && gameState.phase !== "gameover") {
            if (actions.resetGame) {
                startNewMatch(gameState.playerCount);
                return;
            }
            if (actions.togglePause) {
                setPaused(gameState, !gameState.paused, "Paused by player");
                loop.resetTiming();
            }
        }

        const cues = stepSimulation(gameState, input, dt);
        playCues(cues);

        if (gameState.phase === "gameover") {
            recordScoresIfNeeded();
        }
        syncControlsAndOverlays();
    }

    function render() {
        renderer.render(gameState);
    }

    const loop = createGameLoop({ onUpdate: update, onRender: render });

    // Wire Menu & HUD listeners
    dom.start1pBtn.addEventListener("click", () => startNewMatch(1));
    dom.start2pBtn.addEventListener("click", () => startNewMatch(2));

    [dom.hudThemeSelect, dom.menuThemeSelect, dom.pauseThemeSelect].forEach((sel) => {
        sel.addEventListener("change", () => applyTheme(sel.value));
    });

    dom.menuRulesetSelect.addEventListener("change", () => {
        settings.rulesetId = dom.menuRulesetSelect.value;
        settings.friendlyFire = settings.rulesetId === "classic";
        savePersistedSettings(settings);
        syncControlsAndOverlays();
    });

    dom.menuMazeModeSelect.addEventListener("change", () => {
        settings.mazeMode = dom.menuMazeModeSelect.value;
        savePersistedSettings(settings);
    });

    dom.settingLives.addEventListener("change", () => {
        settings.startingLives = Number(dom.settingLives.value) || 3;
        savePersistedSettings(settings);
    });

    dom.settingFriendlyFire.addEventListener("change", () => {
        settings.friendlyFire = dom.settingFriendlyFire.checked;
        gameState.friendlyFire = settings.friendlyFire;
        savePersistedSettings(settings);
    });

    dom.settingAudioProfile.addEventListener("change", () => {
        settings.audioProfile = dom.settingAudioProfile.value;
        audio.updateSettings({ profile: settings.audioProfile });
        savePersistedSettings(settings);
    });

    function updateMasterVol(val) {
        settings.masterVol = Number(val) / 100;
        audio.updateSettings({ masterVol: settings.masterVol });
        savePersistedSettings(settings);
        syncControlsAndOverlays();
    }

    dom.settingMasterVol.addEventListener("input", () => updateMasterVol(dom.settingMasterVol.value));
    dom.pauseMasterVol.addEventListener("input", () => updateMasterVol(dom.pauseMasterVol.value));
    dom.settingSfxVol.addEventListener("input", () => {
        settings.sfxVol = Number(dom.settingSfxVol.value) / 100;
        audio.updateSettings({ sfxVol: settings.sfxVol });
        savePersistedSettings(settings);
    });
    dom.settingMusicVol.addEventListener("input", () => {
        settings.musicVol = Number(dom.settingMusicVol.value) / 100;
        audio.updateSettings({ musicVol: settings.musicVol });
        savePersistedSettings(settings);
    });

    dom.muteBtn.addEventListener("click", () => {
        audio.unlock();
        settings.muted = !settings.muted;
        audio.updateSettings({ muted: settings.muted });
        savePersistedSettings(settings);
        syncControlsAndOverlays();
    });

    dom.pauseBtn.addEventListener("click", () => {
        if (gameState.phase === "menu" || gameState.phase === "gameover") return;
        setPaused(gameState, !gameState.paused, "Paused by player");
        loop.resetTiming();
        syncControlsAndOverlays();
        render();
    });

    dom.resumeBtn.addEventListener("click", () => {
        setPaused(gameState, false);
        loop.resetTiming();
        syncControlsAndOverlays();
    });

    dom.pauseRestartBtn.addEventListener("click", () => startNewMatch(gameState.playerCount));

    function returnToMenu() {
        setPaused(gameState, false);
        gameState.phase = "menu";
        syncControlsAndOverlays();
        render();
    }

    dom.menuBtn.addEventListener("click", returnToMenu);
    dom.pauseMenuBtn.addEventListener("click", returnToMenu);
    dom.gameoverMenuBtn.addEventListener("click", returnToMenu);
    dom.gameoverRetryBtn.addEventListener("click", () => startNewMatch(gameState.playerCount));

    dom.openSettingsBtn.addEventListener("click", () => {
        audio.unlock();
        audio.playMenuBlip();
        dom.settingsOverlay.classList.remove("hidden");
    });
    dom.closeSettingsBtn.addEventListener("click", () => dom.settingsOverlay.classList.add("hidden"));

    dom.openControlsBtn.addEventListener("click", () => {
        audio.unlock();
        audio.playMenuBlip();
        dom.controlsOverlay.classList.remove("hidden");
    });
    dom.closeControlsBtn.addEventListener("click", () => dom.controlsOverlay.classList.add("hidden"));

    dom.rebindP1FireBtn.addEventListener("click", () => {
        dom.rebindHint.textContent = "Press any key for Player 1 Fire...";
        input.captureNextKey((code) => {
            settings.p1FireCode = code;
            input.setBindings({ p1Fire: code });
            savePersistedSettings(settings);
            dom.rebindHint.textContent = "Pause: P / Esc | Reset: R";
            syncControlsAndOverlays();
        });
    });

    dom.rebindP2FireBtn.addEventListener("click", () => {
        dom.rebindHint.textContent = "Press any key for Player 2 Fire...";
        input.captureNextKey((code) => {
            settings.p2FireCode = code;
            input.setBindings({ p2Fire: code });
            savePersistedSettings(settings);
            dom.rebindHint.textContent = "Pause: P / Esc | Reset: R";
            syncControlsAndOverlays();
        });
    });

    dom.resetControlsBtn.addEventListener("click", () => {
        settings.p1FireCode = "Space";
        settings.p2FireCode = "Enter";
        input.setBindings({ p1Fire: "Space", p2Fire: "Enter" });
        savePersistedSettings(settings);
        syncControlsAndOverlays();
    });

    dom.openScoresBtn.addEventListener("click", () => {
        audio.unlock();
        audio.playMenuBlip();
        renderHighScoreList();
        dom.scoresOverlay.classList.remove("hidden");
    });
    dom.closeScoresBtn.addEventListener("click", () => dom.scoresOverlay.classList.add("hidden"));
    dom.scoresTabClassic.addEventListener("click", () => {
        activeScoreTab = "classic";
        renderHighScoreList();
    });
    dom.scoresTabEnhanced.addEventListener("click", () => {
        activeScoreTab = "enhanced";
        renderHighScoreList();
    });
    dom.clearScoresBtn.addEventListener("click", () => {
        clearHighScores(activeScoreTab);
        renderHighScoreList();
        syncControlsAndOverlays();
    });

    dom.fullscreenBtn.addEventListener("click", async () => {
        if (!document.fullscreenElement) {
            await dom.stageContainer.requestFullscreen?.().catch(() => {});
        } else {
            await document.exitFullscreen?.().catch(() => {});
        }
    });

    document.addEventListener("visibilitychange", () => {
        if (document.hidden && gameState.phase !== "menu" && gameState.phase !== "gameover" && !gameState.paused) {
            setPaused(gameState, true, "Paused (tab hidden)");
            loop.resetTiming();
            syncControlsAndOverlays();
            render();
        }
    });

    window.addEventListener("resize", () => {
        renderer.resize();
        render();
    });

    syncControlsAndOverlays();
    render();

    return {
        start: () => loop.start(),
        stop: () => loop.stop(),
        getState: () => gameState
    };
}
