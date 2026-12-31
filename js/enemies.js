import {
    ALL_CARDINAL_DIRS,
    DIRECTIONS,
    ENEMY_SPECS,
    ENEMY_TYPES,
    OPPOSITE_DIR
} from "./config.js";
import { canStepFromCell, stepGridMover } from "./collision.js";
import { hasCorridorLineOfSight } from "./maze.js";

let nextEnemyId = 1;

export function resetEnemyIds() {
    nextEnemyId = 1;
}

/**
 * Computes stage wave parameters (6 initial Burwors, scaling Garwor/Thorwor replacements).
 */
export function buildWavePlan(stageNumber) {
    const initialBurwors = 6;
    const garworReplacements = Math.min(6, stageNumber);
    const thorworReplacements = Math.min(6, stageNumber);
    const hasWorluk = stageNumber >= 2;
    const wizardChance = stageNumber === 1 ? 0 : stageNumber >= 6 ? 0.85 : 0.45;

    return {
        initialBurwors,
        garworsRemainingToSpawn: garworReplacements,
        thorworsRemainingToSpawn: thorworReplacements,
        worlukPending: hasWorluk,
        wizardChance,
        wizardPending: false
    };
}

export function createEnemy(type, col, row, stageNumber, rng) {
    const spec = ENEMY_SPECS[type];
    const stageScale = 1 + Math.min(0.65, (stageNumber - 1) * 0.05);

    return {
        id: nextEnemyId++,
        type,
        spec,
        col,
        row,
        x: col + 0.5,
        y: row + 0.5,
        dir: DIRECTIONS.NONE,
        facing: rng.pick(ALL_CARDINAL_DIRS),
        speed: spec.baseSpeed * stageScale,
        baseSpeed: spec.baseSpeed * stageScale,
        isMoving: true,
        alive: true,
        visible: true,
        cloakTimer: spec.canCloak ? 1.2 + rng.next() * 1.6 : 0,
        fireCooldown: spec.fireInterval * (0.5 + rng.next() * 0.8),
        teleportTimer: spec.canTeleport ? 1.8 : 0,
        animTime: 0,
        animFrame: 0
    };
}

export function spawnInitialEnemies(maze, stageNumber, rng) {
    const enemies = [];
    const spawns = maze.enemySpawns;
    for (let i = 0; i < 6; i++) {
        const spot = spawns[i % spawns.length];
        enemies.push(createEnemy(ENEMY_TYPES.BURWOR, spot.col, spot.row, stageNumber, rng));
    }
    return enemies;
}

/**
 * Picks a safe spawn cell away from active players when spawning replacements/bosses.
 */
export function pickSpawnCell(maze, players, rng) {
    const candidates = [];
    for (let r = 0; r < maze.height; r++) {
        for (let c = 0; c < maze.width; c++) {
            let minDist = Infinity;
            for (const p of players) {
                if (p.status === "active") {
                    minDist = Math.min(minDist, Math.abs(p.col - c) + Math.abs(p.row - r));
                }
            }
            if (minDist >= 3) {
                candidates.push({ col: c, row: r });
            }
        }
    }
    if (candidates.length > 0) {
        return rng.pick(candidates);
    }
    return rng.pick(maze.enemySpawns);
}

/**
 * Chooses next grid direction at an intersection without allowing impossible turns.
 */
function chooseEnemyDirection(enemy, maze, players, doorCooldown, rng) {
    const validDirs = ALL_CARDINAL_DIRS.filter((d) =>
        canStepFromCell(
            maze,
            enemy.col,
            enemy.row,
            d,
            doorCooldown,
            enemy.type === ENEMY_TYPES.WORLUK
        )
    );

    if (validDirs.length === 0) {
        return DIRECTIONS.NONE;
    }

    // Prefer non-reverse turns unless at a dead end.
    const nonReverse = validDirs.filter((d) => d !== OPPOSITE_DIR[enemy.dir]);
    const pool = nonReverse.length > 0 ? nonReverse : validDirs;

    // Worluk actively seeks the nearest side escape door on escapeDoorRow.
    if (enemy.type === ENEMY_TYPES.WORLUK) {
        const targetCol = enemy.col < maze.width / 2 ? 0 : maze.width - 1;
        if (enemy.row === maze.escapeDoorRow) {
            const exitDir = targetCol === 0 ? DIRECTIONS.LEFT : DIRECTIONS.RIGHT;
            if (validDirs.includes(exitDir)) return exitDir;
        }
        let bestDir = pool[0];
        let bestScore = Infinity;
        for (const d of pool) {
            const nx = enemy.col + (d === DIRECTIONS.RIGHT ? 1 : d === DIRECTIONS.LEFT ? -1 : 0);
            const ny = enemy.row + (d === DIRECTIONS.DOWN ? 1 : d === DIRECTIONS.UP ? -1 : 0);
            const dist = Math.abs(nx - targetCol) + Math.abs(ny - maze.escapeDoorRow);
            if (dist < bestScore) {
                bestScore = dist;
                bestDir = d;
            }
        }
        if (rng.next() < 0.8) return bestDir;
    }

    // Standard monsters have an intelligence bias toward the nearest active player.
    const activePlayers = players.filter((p) => p.status === "active");
    const chaseChance =
        enemy.type === ENEMY_TYPES.BURWOR
            ? 0.28
            : enemy.type === ENEMY_TYPES.GARWOR
            ? 0.48
            : 0.65;

    if (activePlayers.length > 0 && rng.next() < chaseChance) {
        let nearest = activePlayers[0];
        let bestDist = Infinity;
        for (const p of activePlayers) {
            const d = Math.hypot(p.x - enemy.x, p.y - enemy.y);
            if (d < bestDist) {
                bestDist = d;
                nearest = p;
            }
        }

        let bestDir = pool[0];
        let bestScore = Infinity;
        for (const d of pool) {
            const nx = enemy.col + (d === DIRECTIONS.RIGHT ? 1 : d === DIRECTIONS.LEFT ? -1 : 0);
            const ny = enemy.row + (d === DIRECTIONS.DOWN ? 1 : d === DIRECTIONS.UP ? -1 : 0);
            const dist = Math.abs(nx - nearest.col) + Math.abs(ny - nearest.row);
            if (dist < bestScore) {
                bestScore = dist;
                bestDir = d;
            }
        }
        return bestDir;
    }

    // Continue straight often in corridors for classic arcade pacing.
    if (enemy.dir !== DIRECTIONS.NONE && pool.includes(enemy.dir) && rng.next() < 0.62) {
        return enemy.dir;
    }

    return rng.pick(pool);
}

/**
 * Updates all active enemies: navigation, dynamic speed boost, invisibility + LOS reveal,
 * Wizard teleportation, enemy firing, and Worluk escape detection.
 */
export function updateEnemies(enemies, players, maze, dt, doorCooldown, rng) {
    const events = [];
    const aliveCount = enemies.filter((e) => e.alive).length;
    // Classic speed-up as fewer enemies remain in the dungeon.
    const tempoMultiplier =
        aliveCount <= 1 ? 1.38 : aliveCount === 2 ? 1.24 : aliveCount <= 4 ? 1.12 : 1.0;

    for (const enemy of enemies) {
        if (!enemy.alive) continue;

        enemy.speed = enemy.baseSpeed * tempoMultiplier;

        // 1. Wizard of Wor periodic teleportation.
        if (enemy.spec.canTeleport) {
            enemy.teleportTimer -= dt;
            if (enemy.teleportTimer <= 0) {
                const spot = pickSpawnCell(maze, players, rng);
                events.push({ type: "wizardTeleport", x: enemy.x, y: enemy.y });
                enemy.col = spot.col;
                enemy.row = spot.row;
                enemy.x = spot.col + 0.5;
                enemy.y = spot.row + 0.5;
                enemy.dir = DIRECTIONS.NONE;
                enemy.teleportTimer = 1.6 + rng.next() * 1.4;
                events.push({ type: "wizardTeleport", x: enemy.x, y: enemy.y });
            }
        }

        // 2. Grid navigation (evaluate at cell centers or when blocked).
        const cx = enemy.col + 0.5;
        const cy = enemy.row + 0.5;
        const nearCenter = Math.abs(enemy.x - cx) + Math.abs(enemy.y - cy) <= 0.08;
        let desiredDir = enemy.dir;

        if (enemy.dir === DIRECTIONS.NONE || nearCenter) {
            desiredDir = chooseEnemyDirection(enemy, maze, players, doorCooldown, rng);
        }

        const moveRes = stepGridMover(enemy, maze, desiredDir, dt, doorCooldown, 0.12, {
            ignoreDoorLock: enemy.type === ENEMY_TYPES.WORLUK,
            stopOnEscapeDoor: enemy.type === ENEMY_TYPES.WORLUK
        });

        if (moveRes.usedEscapeDoor) {
            events.push({ type: "doorUsed" });
        }

        if (moveRes.exitedViaEscapeDoor && enemy.type === ENEMY_TYPES.WORLUK) {
            enemy.alive = false;
            events.push({ type: "worlukEscaped", enemy });
            continue;
        }

        if (moveRes.hitWall) {
            enemy.dir = chooseEnemyDirection(enemy, maze, players, doorCooldown, rng);
        }

        // 3. Invisibility & Line-of-Sight reveal (Garwor / Thorwor).
        if (enemy.spec.canCloak) {
            enemy.cloakTimer -= dt;
            if (enemy.cloakTimer <= 0) {
                enemy.visible = !enemy.visible;
                enemy.cloakTimer = enemy.visible
                    ? 1.1 + rng.next() * 1.2
                    : 1.5 + rng.next() * 1.8;
            }

            // Always revealed when in an unobstructed corridor line-of-sight with an active player.
            const spotted = players.some(
                (p) =>
                    p.status === "active" &&
                    hasCorridorLineOfSight(maze, enemy.col, enemy.row, p.col, p.row)
            );
            if (spotted) {
                enemy.visible = true;
            }
        } else {
            enemy.visible = true;
        }

        // 4. Enemy firing when aligned on unobstructed corridor with an active player.
        enemy.fireCooldown -= dt;
        if (enemy.fireCooldown <= 0 && enemy.type !== ENEMY_TYPES.WORLUK) {
            const target = players.find(
                (p) =>
                    p.status === "active" &&
                    hasCorridorLineOfSight(maze, enemy.col, enemy.row, p.col, p.row)
            );
            if (target) {
                let fireDir = enemy.facing;
                if (target.row === enemy.row) {
                    fireDir = target.col >= enemy.col ? DIRECTIONS.RIGHT : DIRECTIONS.LEFT;
                } else if (target.col === enemy.col) {
                    fireDir = target.row >= enemy.row ? DIRECTIONS.DOWN : DIRECTIONS.UP;
                }
                enemy.facing = fireDir;
                events.push({
                    type: "enemyFired",
                    enemy,
                    dir: fireDir
                });
                enemy.fireCooldown = enemy.spec.fireInterval * (0.75 + rng.next() * 0.5);
            } else {
                enemy.fireCooldown = 0.25;
            }
        }

        enemy.animTime += dt;
        enemy.animFrame = Math.floor(enemy.animTime * 7) % 2;
    }

    return events;
}
