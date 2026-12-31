import { DIRECTIONS } from "./config.js";
import { stepGridMover } from "./collision.js";

export function createPlayer(id, spawn, colorKey, startingLives, ruleset) {
    return {
        id,
        colorKey,
        lives: startingLives,
        score: 0,
        nextExtraLifeIdx: 0,
        spawn: { ...spawn },
        col: spawn.col,
        row: spawn.row,
        x: spawn.col + 0.5,
        y: spawn.row + 0.5,
        dir: DIRECTIONS.NONE,
        facing: spawn.facing || DIRECTIONS.LEFT,
        bufferedDir: DIRECTIONS.NONE,
        bufferTimer: 0,
        speed: ruleset.playerSpeedCellsPerSec,
        isMoving: false,
        animTime: 0,
        animFrame: 0,
        // States: "active" | "cubby" | "dying" | "eliminated"
        status: "active",
        stateTimer: 0,
        invulnTimer: ruleset.respawnInvulnSeconds,
        firePressedLastTick: false
    };
}

export function placePlayerAtSpawn(player, invulnSeconds) {
    player.col = player.spawn.col;
    player.row = player.spawn.row;
    player.x = player.spawn.col + 0.5;
    player.y = player.spawn.row + 0.5;
    player.dir = DIRECTIONS.NONE;
    player.facing = player.spawn.facing || DIRECTIONS.LEFT;
    player.bufferedDir = DIRECTIONS.NONE;
    player.bufferTimer = 0;
    player.isMoving = false;
    player.status = "active";
    player.stateTimer = 0;
    player.invulnTimer = invulnSeconds;
}

export function killPlayer(player) {
    if (player.status !== "active" || player.invulnTimer > 0) {
        return false;
    }
    player.lives = Math.max(0, player.lives - 1);
    player.status = "dying";
    player.stateTimer = 0.85;
    player.dir = DIRECTIONS.NONE;
    player.isMoving = false;
    return true;
}

/**
 * Updates player lifecycle, movement, and firing intent.
 */
export function updatePlayer(player, intent, maze, dt, doorCooldown, ruleset, activeShotCount) {
    player.speed = ruleset.playerSpeedCellsPerSec;

    if (player.status === "eliminated") {
        return { usedEscapeDoor: false, fired: false };
    }

    if (player.status === "dying") {
        player.stateTimer -= dt;
        if (player.stateTimer <= 0) {
            if (player.lives > 0) {
                player.status = "cubby";
                player.stateTimer = ruleset.cubbyWaitSeconds;
            } else {
                player.status = "eliminated";
                player.stateTimer = 0;
            }
        }
        return { usedEscapeDoor: false, fired: false };
    }

    if (player.status === "cubby") {
        player.stateTimer -= dt;
        const playerReadyInput = intent.moveDir === DIRECTIONS.UP || intent.fire;
        if (player.stateTimer <= 0 || playerReadyInput) {
            placePlayerAtSpawn(player, ruleset.respawnInvulnSeconds);
        }
        player.firePressedLastTick = intent.fire;
        return { usedEscapeDoor: false, fired: false };
    }

    if (player.invulnTimer > 0) {
        player.invulnTimer = Math.max(0, player.invulnTimer - dt);
    }

    if (intent.moveDir !== DIRECTIONS.NONE) {
        player.bufferedDir = intent.moveDir;
        player.bufferTimer = ruleset.turnBufferSeconds;
    } else if (player.bufferTimer > 0) {
        player.bufferTimer = Math.max(0, player.bufferTimer - dt);
        if (player.bufferTimer === 0) {
            player.bufferedDir = DIRECTIONS.NONE;
        }
    }

    const desiredDir =
        intent.moveDir !== DIRECTIONS.NONE ? intent.moveDir : player.bufferedDir;

    if (intent.moveDir === DIRECTIONS.NONE && player.dir !== DIRECTIONS.NONE) {
        const col = Math.floor(player.x);
        const row = Math.floor(player.y);
        const cx = col + 0.5;
        const cy = row + 0.5;
        if (Math.abs(player.x - cx) + Math.abs(player.y - cy) <= 0.08) {
            player.x = cx;
            player.y = cy;
            player.dir = DIRECTIONS.NONE;
            player.isMoving = false;
        }
    }

    const moveResult = stepGridMover(
        player,
        maze,
        desiredDir,
        dt,
        doorCooldown,
        ruleset.turnToleranceCells
    );

    if (player.dir === player.bufferedDir && player.dir !== DIRECTIONS.NONE) {
        player.bufferedDir = DIRECTIONS.NONE;
        player.bufferTimer = 0;
    }

    if (player.isMoving) {
        player.animTime += dt;
        player.animFrame = Math.floor(player.animTime * 10) % 2;
    } else {
        player.animTime = 0;
        player.animFrame = 0;
    }

    // Fire edge detection + classic max active shots rule.
    const fireEdge = intent.fire && !player.firePressedLastTick;
    player.firePressedLastTick = intent.fire;
    const fired = fireEdge && activeShotCount < ruleset.maxActivePlayerShots;

    return {
        usedEscapeDoor: moveResult.usedEscapeDoor,
        fired
    };
}
