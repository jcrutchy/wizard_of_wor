import { RULESETS } from "./config.js";
import { buildWavePlan, resetEnemyIds, spawnInitialEnemies } from "./enemies.js";
import { generateRandomMaze, getClassicMazeForStage, createMaze } from "./maze.js";
import { createPlayer, placePlayerAtSpawn } from "./player.js";
import { resetProjectileIds } from "./projectiles.js";
import { createRng } from "./rng.js";

function buildStageMaze(mazeMode, stageNumber, rng) {
    if (mazeMode === "random") {
        return generateRandomMaze(stageNumber, rng);
    }
    return createMaze(getClassicMazeForStage(stageNumber));
}

/**
 * Creates a complete simulation state.
 * Visual themes are strictly excluded from simulation state.
 */
export function createGameState(options = {}) {
    const rulesetId = options.rulesetId || "classic";
    const ruleset = RULESETS[rulesetId] || RULESETS.classic;
    const playerCount = options.playerCount === 2 ? 2 : 1;
    const mazeMode = options.mazeMode === "random" ? "random" : "classic";
    const startingLives = options.startingLives || 3;
    const friendlyFire =
        typeof options.friendlyFire === "boolean"
            ? options.friendlyFire
            : ruleset.defaultFriendlyFire;
    const seed = options.seed ?? 0x574f5231;

    resetEnemyIds();
    resetProjectileIds();

    const rng = createRng(seed);
    const stage = 1;
    const maze = buildStageMaze(mazeMode, stage, rng);

    const players = [
        createPlayer("p1", maze.playerSpawns[0], "yellow", startingLives, ruleset)
    ];
    if (playerCount === 2) {
        players.push(
            createPlayer("p2", maze.playerSpawns[1], "lightBlue", startingLives, ruleset)
        );
    }

    return {
        phase: options.skipIntro ? "playing" : "menu", // "menu" | "stageIntro" | "playing" | "stageClear" | "gameover"
        phaseTimer: options.skipIntro ? 0 : 1.5,
        rulesetId: ruleset.id,
        ruleset,
        playerCount,
        mazeMode,
        startingLives,
        friendlyFire,
        stage,
        doubleScoreActive: false,
        nextStageDoubleScore: false,
        paused: false,
        pauseReason: "",
        rng,
        seed,
        maze,
        players,
        enemies: spawnInitialEnemies(maze, stage, rng),
        wave: buildWavePlan(stage),
        projectiles: [],
        effects: [],
        doorCooldown: 0,
        tempoTimer: 0,
        tickCount: 0,
        elapsedTime: 0,
        highScoreRecorded: false
    };
}

export function advanceToNextStage(state) {
    state.stage += 1;
    state.doubleScoreActive = state.nextStageDoubleScore;
    state.nextStageDoubleScore = false;
    state.maze = buildStageMaze(state.mazeMode, state.stage, state.rng);
    state.enemies = spawnInitialEnemies(state.maze, state.stage, state.rng);
    state.wave = buildWavePlan(state.stage);
    state.projectiles = [];
    state.effects = [];
    state.doorCooldown = 0;

    state.players.forEach((p, idx) => {
        p.spawn = { ...state.maze.playerSpawns[idx % state.maze.playerSpawns.length] };
        if (p.lives > 0 || p.status === "active" || p.status === "cubby") {
            placePlayerAtSpawn(p, state.ruleset.respawnInvulnSeconds);
        }
    });

    state.phase = "stageIntro";
    state.phaseTimer = 1.6;
}

export function setPaused(state, paused, reason = "") {
    state.paused = Boolean(paused);
    state.pauseReason = state.paused ? reason : "";
}
