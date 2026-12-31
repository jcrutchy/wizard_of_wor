import { DIRECTIONS, DIR_VECTORS, OPPOSITE_DIR } from "./config.js";
import { getNeighborCell, hasWall, isEscapeDoorEdge } from "./maze.js";

export function canStepFromCell(maze, col, row, dir, doorCooldown = 0, ignoreDoorLock = false) {
    if (dir === DIRECTIONS.NONE) return false;
    if (hasWall(maze, col, row, dir)) return false;
    if (!ignoreDoorLock && isEscapeDoorEdge(maze, col, row, dir) && doorCooldown > 0) {
        return false;
    }
    return getNeighborCell(maze, col, row, dir) !== null;
}

/**
 * Deterministic grid-aligned corridor stepper for players and monsters.
 */
export function stepGridMover(
    mover,
    maze,
    desiredDir,
    dt,
    doorCooldown,
    turnTolerance,
    options = {}
) {
    const ignoreDoorLock = Boolean(options.ignoreDoorLock);
    const stopOnEscapeDoor = Boolean(options.stopOnEscapeDoor);
    let usedEscapeDoor = false;
    let exitedViaEscapeDoor = false;
    let remainingDist = mover.speed * dt;

    const currentCol = clampIndex(Math.floor(mover.x), 0, maze.width - 1);
    const currentRow = clampIndex(Math.floor(mover.y), 0, maze.height - 1);
    const centerX = currentCol + 0.5;
    const centerY = currentRow + 0.5;

    if (
        desiredDir !== DIRECTIONS.NONE &&
        mover.dir !== DIRECTIONS.NONE &&
        desiredDir === OPPOSITE_DIR[mover.dir]
    ) {
        mover.dir = desiredDir;
        mover.facing = desiredDir;
    }

    if (desiredDir !== DIRECTIONS.NONE && desiredDir !== mover.dir) {
        const distToCenter = Math.abs(mover.x - centerX) + Math.abs(mover.y - centerY);
        if (
            distToCenter <= turnTolerance &&
            canStepFromCell(maze, currentCol, currentRow, desiredDir, doorCooldown, ignoreDoorLock)
        ) {
            mover.x = centerX;
            mover.y = centerY;
            mover.dir = desiredDir;
            mover.facing = desiredDir;
        }
    }

    if (mover.dir === DIRECTIONS.NONE && desiredDir !== DIRECTIONS.NONE) {
        if (canStepFromCell(maze, currentCol, currentRow, desiredDir, doorCooldown, ignoreDoorLock)) {
            mover.dir = desiredDir;
            mover.facing = desiredDir;
        } else {
            mover.facing = desiredDir;
        }
    }

    if (mover.dir === DIRECTIONS.NONE) {
        mover.isMoving = false;
        return { usedEscapeDoor: false, exitedViaEscapeDoor: false, hitWall: false };
    }

    if (mover.dir === DIRECTIONS.LEFT || mover.dir === DIRECTIONS.RIGHT) {
        mover.y = Math.floor(mover.y) + 0.5;
    } else {
        mover.x = Math.floor(mover.x) + 0.5;
    }

    let hitWall = false;
    let safetySteps = 0;

    while (remainingDist > 1e-7 && mover.dir !== DIRECTIONS.NONE && safetySteps < 8) {
        safetySteps += 1;

        const col = clampIndex(Math.floor(mover.x), 0, maze.width - 1);
        const row = clampIndex(Math.floor(mover.y), 0, maze.height - 1);
        const cx = col + 0.5;
        const cy = row + 0.5;
        const vec = DIR_VECTORS[mover.dir];

        const signedToCenter =
            vec.dx !== 0 ? (cx - mover.x) * vec.dx : (cy - mover.y) * vec.dy;

        if (signedToCenter > 1e-7) {
            const step = Math.min(remainingDist, signedToCenter);
            mover.x += vec.dx * step;
            mover.y += vec.dy * step;
            remainingDist -= step;
            if (Math.abs(step - signedToCenter) <= 1e-7) {
                mover.x = cx;
                mover.y = cy;
            }
            continue;
        }

        const atCenter = Math.abs(mover.x - cx) <= 1e-6 && Math.abs(mover.y - cy) <= 1e-6;
        if (
            atCenter &&
            desiredDir !== DIRECTIONS.NONE &&
            desiredDir !== mover.dir &&
            canStepFromCell(maze, col, row, desiredDir, doorCooldown, ignoreDoorLock)
        ) {
            mover.dir = desiredDir;
            mover.facing = desiredDir;
        }

        const activeVec = DIR_VECTORS[mover.dir];

        if (isEscapeDoorEdge(maze, col, row, mover.dir)) {
            if (!ignoreDoorLock && doorCooldown > 0 && atCenter) {
                mover.x = cx;
                mover.y = cy;
                mover.dir = DIRECTIONS.NONE;
                hitWall = true;
                break;
            }

            const distToDoorEdge =
                mover.dir === DIRECTIONS.LEFT ? mover.x : maze.width - mover.x;

            if (remainingDist < distToDoorEdge) {
                mover.x += activeVec.dx * remainingDist;
                remainingDist = 0;
            } else {
                remainingDist -= distToDoorEdge;
                if (stopOnEscapeDoor) {
                    exitedViaEscapeDoor = true;
                    remainingDist = 0;
                    break;
                }
                mover.x = mover.dir === DIRECTIONS.LEFT ? maze.width - 0.001 : 0.001;
                mover.y = maze.escapeDoorRow + 0.5;
                usedEscapeDoor = true;
            }
            continue;
        }

        if (!canStepFromCell(maze, col, row, mover.dir, doorCooldown, ignoreDoorLock)) {
            mover.x = cx;
            mover.y = cy;
            mover.dir = DIRECTIONS.NONE;
            remainingDist = 0;
            hitWall = true;
            break;
        }

        const distToNextCellEdge =
            activeVec.dx > 0
                ? col + 1 - mover.x
                : activeVec.dx < 0
                ? mover.x - col
                : activeVec.dy > 0
                ? row + 1 - mover.y
                : mover.y - row;

        const maxStep = Math.max(distToNextCellEdge + 0.5, 0.5);
        const step = Math.min(remainingDist, maxStep);
        mover.x += activeVec.dx * step;
        mover.y += activeVec.dy * step;
        remainingDist -= step;
    }

    mover.col = clampIndex(Math.floor(mover.x), 0, maze.width - 1);
    mover.row = clampIndex(Math.floor(mover.y), 0, maze.height - 1);
    mover.isMoving = mover.dir !== DIRECTIONS.NONE;

    return { usedEscapeDoor, exitedViaEscapeDoor, hitWall };
}

/**
 * Swept movement for projectiles along cardinal directions.
 * Checks every thin cell wall boundary along the path so high-speed shots
 * cannot skip walls or tunnel through corridors.
 */
export function sweepProjectileMovement(proj, maze, dt) {
    const vec = DIR_VECTORS[proj.dir];
    if (!vec || (vec.dx === 0 && vec.dy === 0)) {
        return { hitWall: true, prevX: proj.x, prevY: proj.y };
    }

    const prevX = proj.x;
    const prevY = proj.y;
    let remaining = proj.speed * dt;
    let hitWall = false;
    let safety = 0;

    while (remaining > 1e-7 && safety < 16) {
        safety += 1;
        const col = clampIndex(Math.floor(proj.x), 0, maze.width - 1);
        const row = clampIndex(Math.floor(proj.y), 0, maze.height - 1);

        let distToEdge;
        if (vec.dx > 0) distToEdge = col + 1 - proj.x;
        else if (vec.dx < 0) distToEdge = proj.x - col;
        else if (vec.dy > 0) distToEdge = row + 1 - proj.y;
        else distToEdge = proj.y - row;

        if (remaining < distToEdge - 1e-7) {
            proj.x += vec.dx * remaining;
            proj.y += vec.dy * remaining;
            remaining = 0;
            break;
        }

        // Reach the exact cell boundary first.
        proj.x += vec.dx * distToEdge;
        proj.y += vec.dy * distToEdge;
        remaining -= distToEdge;

        // Check wall (or outer escape-door boundary, which blocks shots).
        if (hasWall(maze, col, row, proj.dir) || isEscapeDoorEdge(maze, col, row, proj.dir)) {
            hitWall = true;
            remaining = 0;
            break;
        }

        // Step infinitesimally into the next cell to avoid boundary rounding traps.
        proj.x += vec.dx * 1e-5;
        proj.y += vec.dy * 1e-5;
    }

    return { hitWall, prevX, prevY };
}

/**
 * Exact distance from a line segment (x1,y1)->(x2,y2) to point (px,py).
 */
export function pointToSegmentDistance(px, py, x1, y1, x2, y2) {
    const vx = x2 - x1;
    const vy = y2 - y1;
    const lenSq = vx * vx + vy * vy;
    if (lenSq < 1e-10) {
        return Math.hypot(px - x1, py - y1);
    }
    const t = Math.max(0, Math.min(1, ((px - x1) * vx + (py - y1) * vy) / lenSq));
    const cx = x1 + t * vx;
    const cy = y1 + t * vy;
    return Math.hypot(px - cx, py - cy);
}

export function entitiesOverlap(a, b, threshold) {
    return Math.hypot(a.x - b.x, a.y - b.y) <= threshold;
}

function clampIndex(value, min, max) {
    return Math.max(min, Math.min(max, value));
}
