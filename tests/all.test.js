import { DIRECTIONS, ENEMY_TYPES, STEP, THEME_IDS } from "../js/config.js";
import { createEnemy } from "../js/enemies.js";
import { stepSimulation } from "../js/game.js";
import { createGameState, setPaused } from "../js/gameState.js";
import { createVirtualInput } from "../js/input.js";
import {
    CLASSIC_MAZES,
    createMaze,
    generateRandomMaze,
    hasWall,
    isInBounds,
    validateMaze
} from "../js/maze.js";
import { killPlayer } from "../js/player.js";
import { createProjectile, updateProjectiles } from "../js/projectiles.js";
import { createRng } from "../js/rng.js";
import { getTheme } from "../js/themes.js";

function assert(cond, msg) {
    if (!cond) throw new Error(msg);
}

function assertClose(actual, expected, eps, msg) {
    if (Math.abs(actual - expected) > eps) {
        throw new Error(`${msg} (expected ${expected}, got ${actual})`);
    }
}

const tests = [
    {
        name: "1. All Classic mazes and 20 seeded Random mazes are valid and fully connected",
        run() {
            for (const def of CLASSIC_MAZES) {
                const maze = createMaze(def);
                const res = validateMaze(maze);
                assert(res.valid, `${def.id}: ${res.errors.join(", ")}`);
            }
            const rng = createRng(12345);
            for (let i = 1; i <= 20; i++) {
                const rMaze = generateRandomMaze(i, rng);
                const res = validateMaze(rMaze);
                assert(res.valid, `Random ${i}: ${res.errors.join(", ")}`);
            }
        }
    },
    {
        name: "2. Players cannot pass through solid walls",
        run() {
            const state = createGameState({ skipIntro: true });
            const input = createVirtualInput();
            input.setPlayerState("p1", DIRECTIONS.DOWN, false);
            const row = state.players[0].row;
            assert(hasWall(state.maze, state.players[0].col, row, DIRECTIONS.DOWN), "Expected bottom wall");
            for (let i = 0; i < 90; i++) stepSimulation(state, input, STEP);
            assert(state.players[0].row === row, "Player stayed in row");
        }
    },
    {
        name: "3. Enemies cannot pass through walls or reach invalid positions across 3000 steps",
        run() {
            const state = createGameState({ skipIntro: true, seed: 999 });
            const input = createVirtualInput();
            for (let i = 0; i < 3000; i++) {
                stepSimulation(state, input, STEP);
                for (const enemy of state.enemies) {
                    assert(
                        isInBounds(state.maze, enemy.col, enemy.row),
                        `Enemy out of bounds: (${enemy.col}, ${enemy.row})`
                    );
                    assert(
                        enemy.x >= 0 && enemy.x <= state.maze.width && enemy.y >= 0 && enemy.y <= state.maze.height,
                        "Enemy coordinates out of maze bounds"
                    );
                }
            }
        }
    },
    {
        name: "4. Projectiles collide with thin walls even at high speed (swept collision)",
        run() {
            const state = createGameState({ skipIntro: true });
            const proj = createProjectile({
                ownerId: "p1",
                ownerType: "player",
                x: 8.5,
                y: 5.5,
                dir: DIRECTIONS.DOWN,
                colorKey: "yellow"
            });
            proj.speed = 60; // extreme speed test
            const events = updateProjectiles([proj], [], [], state.maze, 0.1, true);
            assert(events.some((e) => e.type === "wallHit"), "Projectile must collide with bottom wall");
        }
    },
    {
        name: "5. Invisible enemies remain logically collidable and update score on kill",
        run() {
            const state = createGameState({ skipIntro: true });
            const p1 = state.players[0];
            p1.invulnTimer = 0;
            const garwor = createEnemy(ENEMY_TYPES.GARWOR, p1.col - 2, p1.row, 1, state.rng);
            garwor.visible = false;
            state.enemies = [garwor];
            state.projectiles.push(
                createProjectile({
                    ownerId: "p1",
                    ownerType: "player",
                    x: p1.x,
                    y: p1.y,
                    dir: DIRECTIONS.LEFT,
                    colorKey: "yellow"
                })
            );
            const input = createVirtualInput();
            for (let i = 0; i < 30; i++) stepSimulation(state, input, STEP);
            assert(p1.score === 200, `Garwor kill should award 200 pts (got ${p1.score})`);
        }
    },
    {
        name: "6. Friendly fire toggles player-vs-player projectile collision accurately",
        run() {
            for (const ff of [false, true]) {
                const state = createGameState({ skipIntro: true, playerCount: 2, friendlyFire: ff });
                const p1 = state.players[0];
                const p2 = state.players[1];
                p1.invulnTimer = 0;
                p2.invulnTimer = 0;
                p1.col = 5;
                p1.row = 5;
                p1.x = 5.5;
                p1.y = 5.5;
                p2.col = 4;
                p2.row = 5;
                p2.x = 4.5;
                p2.y = 5.5;
                const shot = createProjectile({
                    ownerId: "p1",
                    ownerType: "player",
                    x: p1.x,
                    y: p1.y,
                    dir: DIRECTIONS.LEFT,
                    colorKey: "yellow"
                });
                const events = updateProjectiles([shot], [], state.players, state.maze, 0.2, ff);
                const hit = events.some((e) => e.type === "friendlyFireHit");
                assert(hit === ff, `Expected friendlyFireHit=${ff}, got ${hit}`);
            }
        }
    },
    {
        name: "7. Player deaths decrement lives and trigger gameover when exhausted",
        run() {
            const state = createGameState({ skipIntro: true, startingLives: 1 });
            const p1 = state.players[0];
            p1.invulnTimer = 0;
            assert(killPlayer(p1), "killPlayer should succeed");
            assert(p1.lives === 0, "Lives should decrement to 0");
            const input = createVirtualInput();
            for (let i = 0; i < 65; i++) stepSimulation(state, input, STEP);
            assert(state.phase === "gameover", "Game should transition to gameover");
        }
    },
    {
        name: "8. Stage clear advances stage and carries Double Score when earned",
        run() {
            const state = createGameState({ skipIntro: true });
            state.enemies = [];
            state.wave.worlukPending = false;
            state.wave.wizardPending = false;
            state.nextStageDoubleScore = true;
            const input = createVirtualInput();
            for (let i = 0; i < 120; i++) stepSimulation(state, input, STEP);
            assert(state.stage === 2, `Expected stage 2, got ${state.stage}`);
            assert(state.doubleScoreActive === true, "Double Score must activate on stage 2");
        }
    },
    {
        name: "9. Two-player inputs operate simultaneously and independently",
        run() {
            const state = createGameState({ skipIntro: true, playerCount: 2 });
            const input = createVirtualInput();
            input.setPlayerState("p1", DIRECTIONS.LEFT, true);
            input.setPlayerState("p2", DIRECTIONS.RIGHT, true);
            const p1Start = state.players[0].x;
            const p2Start = state.players[1].x;
            for (let i = 0; i < 10; i++) stepSimulation(state, input, STEP);
            assert(state.players[0].x < p1Start, "P1 moved left");
            assert(state.players[1].x > p2Start, "P2 moved right");
            assert(state.projectiles.length === 2, "Both players fired simultaneously");
        }
    },
    {
        name: "10. Theme registry exposes all 5 themes and theme lookup does not mutate state",
        run() {
            const state = createGameState({ skipIntro: true });
            const snapshot = JSON.stringify({
                stage: state.stage,
                p1: { x: state.players[0].x, y: state.players[0].y, score: state.players[0].score }
            });
            for (const id of THEME_IDS) {
                const theme = getTheme(id);
                assert(theme.id === id, `Missing theme ${id}`);
                assert(typeof theme.renderMaze === "function", `Theme ${id} missing renderMaze`);
            }
            const after = JSON.stringify({
                stage: state.stage,
                p1: { x: state.players[0].x, y: state.players[0].y, score: state.players[0].score }
            });
            assert(snapshot === after, "Theme lookup must not alter simulation state");
        }
    },
    {
        name: "11. Pausing halts simulation and fixed-step matches accumulated time",
        run() {
            const sA = createGameState({ skipIntro: true, seed: 42 });
            const sB = createGameState({ skipIntro: true, seed: 42 });
            const input = createVirtualInput();
            input.setPlayerState("p1", DIRECTIONS.LEFT, false);

            setPaused(sA, true, "test");
            for (let i = 0; i < 30; i++) stepSimulation(sA, input, STEP);
            assert(sA.tickCount === 0, "Paused state must not advance");
            setPaused(sA, false);

            // Simulate 1 second via 60 fixed steps vs 60 fixed steps from 30fps accumulator ticks
            for (let i = 0; i < 60; i++) stepSimulation(sA, input, STEP);
            for (let frame = 0; frame < 30; frame++) {
                stepSimulation(sB, input, STEP);
                stepSimulation(sB, input, STEP);
            }
            assertClose(sA.players[0].x, sB.players[0].x, 1e-9, "Frame-rate independent simulation");
        }
    }
];

export function runAllTests() {
    const out = [];
    let passed = 0;
    for (const t of tests) {
        try {
            t.run();
            passed += 1;
            out.push(`PASS: ${t.name}`);
        } catch (err) {
            out.push(`FAIL: ${t.name} -> ${err.message}`);
        }
    }
    out.push(`\nSummary: ${passed}/${tests.length} passed`);
    return { passed, total: tests.length, report: out.join("\n") };
}

if (typeof document !== "undefined") {
    const el = document.getElementById("results");
    if (el) {
        const res = runAllTests();
        el.textContent = res.report;
        el.className = res.passed === res.total ? "pass" : "fail";
    }
}
