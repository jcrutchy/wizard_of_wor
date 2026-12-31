import {
    DIR_VECTORS,
    ENEMY_PROJECTILE_SPEED,
    ENTITY_HIT_RADIUS,
    PLAYER_PROJECTILE_SPEED
} from "./config.js";
import { pointToSegmentDistance, sweepProjectileMovement } from "./collision.js";

let nextProjectileId = 1;

export function resetProjectileIds() {
    nextProjectileId = 1;
}

export function createProjectile({ ownerId, ownerType, x, y, dir, colorKey }) {
    const vec = DIR_VECTORS[dir];
    const speed = ownerType === "player" ? PLAYER_PROJECTILE_SPEED : ENEMY_PROJECTILE_SPEED;

    return {
        id: nextProjectileId++,
        ownerId,
        ownerType, // "player" | "enemy"
        x: x + vec.dx * 0.24,
        y: y + vec.dy * 0.24,
        dir,
        speed,
        colorKey
    };
}

export function createEffect(kind, x, y, colorKey, duration = 0.28) {
    return {
        kind, // "spark" | "explosion" | "teleport"
        x,
        y,
        colorKey,
        age: 0,
        duration
    };
}

export function updateEffects(effects, dt) {
    for (let i = effects.length - 1; i >= 0; i--) {
        effects[i].age += dt;
        if (effects[i].age >= effects[i].duration) {
            effects.splice(i, 1);
        }
    }
}

/**
 * Advances all projectiles with swept wall & entity collision.
 * Invisible enemies remain 100% collidable here.
 */
export function updateProjectiles(
    projectiles,
    enemies,
    players,
    maze,
    dt,
    friendlyFireEnabled
) {
    const events = [];
    const toRemove = new Set();

    for (const proj of projectiles) {
        if (toRemove.has(proj.id)) continue;

        const sweep = sweepProjectileMovement(proj, maze, dt);

        if (proj.ownerType === "player") {
            // 1. Check hit against all alive enemies (including invisible Garwors/Thorwors).
            let hitEnemy = null;
            for (const enemy of enemies) {
                if (!enemy.alive) continue;
                const d = pointToSegmentDistance(
                    enemy.x,
                    enemy.y,
                    sweep.prevX,
                    sweep.prevY,
                    proj.x,
                    proj.y
                );
                if (d <= ENTITY_HIT_RADIUS) {
                    hitEnemy = enemy;
                    break;
                }
            }

            if (hitEnemy) {
                hitEnemy.alive = false;
                toRemove.add(proj.id);
                events.push({
                    type: "enemyHit",
                    enemy: hitEnemy,
                    shooterId: proj.ownerId
                });
                continue;
            }

            // 2. Check hit against opposing player if friendly fire is enabled.
            if (friendlyFireEnabled) {
                let hitPlayer = null;
                for (const p of players) {
                    if (p.id === proj.ownerId || p.status !== "active" || p.invulnTimer > 0) {
                        continue;
                    }
                    const d = pointToSegmentDistance(
                        p.x,
                        p.y,
                        sweep.prevX,
                        sweep.prevY,
                        proj.x,
                        proj.y
                    );
                    if (d <= ENTITY_HIT_RADIUS) {
                        hitPlayer = p;
                        break;
                    }
                }
                if (hitPlayer) {
                    toRemove.add(proj.id);
                    events.push({
                        type: "friendlyFireHit",
                        victim: hitPlayer,
                        shooterId: proj.ownerId
                    });
                    continue;
                }
            }
        } else {
            // Enemy projectile vs active non-invulnerable players.
            let hitPlayer = null;
            for (const p of players) {
                if (p.status !== "active" || p.invulnTimer > 0) continue;
                const d = pointToSegmentDistance(
                    p.x,
                    p.y,
                    sweep.prevX,
                    sweep.prevY,
                    proj.x,
                    proj.y
                );
                if (d <= ENTITY_HIT_RADIUS) {
                    hitPlayer = p;
                    break;
                }
            }
            if (hitPlayer) {
                toRemove.add(proj.id);
                events.push({
                    type: "playerHitByEnemy",
                    victim: hitPlayer,
                    enemyType: proj.ownerId
                });
                continue;
            }
        }

        if (sweep.hitWall) {
            toRemove.add(proj.id);
            events.push({
                type: "wallHit",
                x: proj.x,
                y: proj.y,
                colorKey: proj.colorKey
            });
        }
    }

    // Projectile-vs-projectile cancellation (player bolt vs enemy bolt).
    for (let i = 0; i < projectiles.length; i++) {
        const a = projectiles[i];
        if (toRemove.has(a.id)) continue;
        for (let j = i + 1; j < projectiles.length; j++) {
            const b = projectiles[j];
            if (toRemove.has(b.id) || a.ownerType === b.ownerType) continue;
            if (Math.hypot(a.x - b.x, a.y - b.y) <= 0.25) {
                toRemove.add(a.id);
                toRemove.add(b.id);
                events.push({
                    type: "wallHit",
                    x: (a.x + b.x) * 0.5,
                    y: (a.y + b.y) * 0.5,
                    colorKey: "white"
                });
                break;
            }
        }
    }

    for (let i = projectiles.length - 1; i >= 0; i--) {
        if (toRemove.has(projectiles[i].id)) {
            projectiles.splice(i, 1);
        }
    }

    return events;
}
