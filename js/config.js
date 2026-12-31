/**
 * Core immutable configuration, C64 Colodore palette, enemy specs,
 * and Classic/Enhanced ruleset presets.
 */

export const STEP = 1 / 60;
export const MAX_FRAME_DELTA = 0.25;
export const MAX_CATCHUP_STEPS = 8;

export const LOGICAL_WIDTH = 320;
export const LOGICAL_HEIGHT = 200;

export const MAZE_COLS = 11;
export const MAZE_ROWS = 6;
export const CELL_SIZE = 24;
export const MAZE_OFFSET_X = (LOGICAL_WIDTH - MAZE_COLS * CELL_SIZE) / 2; // 28 px
export const MAZE_OFFSET_Y = 10;

export const C64_PALETTE = Object.freeze({
    black: "#000000",
    white: "#ffffff",
    red: "#813338",
    cyan: "#75cec8",
    purple: "#8e3c97",
    green: "#56ac4d",
    blue: "#2e2c9b",
    yellow: "#edf171",
    orange: "#8e5029",
    brown: "#553800",
    lightRed: "#c46c71",
    darkGrey: "#4a4a4a",
    grey: "#7b7b7b",
    lightGreen: "#a9ff9f",
    lightBlue: "#706deb",
    lightGrey: "#b2b2b2"
});

export const WALL_BITS = Object.freeze({
    N: 1,
    E: 2,
    S: 4,
    W: 8
});

export const DIRECTIONS = Object.freeze({
    NONE: "NONE",
    UP: "UP",
    RIGHT: "RIGHT",
    DOWN: "DOWN",
    LEFT: "LEFT"
});

export const ALL_CARDINAL_DIRS = Object.freeze([
    DIRECTIONS.UP,
    DIRECTIONS.RIGHT,
    DIRECTIONS.DOWN,
    DIRECTIONS.LEFT
]);

export const DIR_VECTORS = Object.freeze({
    NONE: { dx: 0, dy: 0 },
    UP: { dx: 0, dy: -1 },
    RIGHT: { dx: 1, dy: 0 },
    DOWN: { dx: 0, dy: 1 },
    LEFT: { dx: -1, dy: 0 }
});

export const OPPOSITE_DIR = Object.freeze({
    NONE: "NONE",
    UP: "DOWN",
    RIGHT: "LEFT",
    DOWN: "UP",
    LEFT: "RIGHT"
});

export const ENEMY_TYPES = Object.freeze({
    BURWOR: "burwor",
    GARWOR: "garwor",
    THORWOR: "thorwor",
    WORLUK: "worluk",
    WIZARD: "wizard"
});

/**
 * Verified Wizard of Wor point values & entity properties.
 */
export const ENEMY_SPECS = Object.freeze({
    [ENEMY_TYPES.BURWOR]: Object.freeze({
        type: ENEMY_TYPES.BURWOR,
        label: "Burwor",
        score: 100,
        baseSpeed: 2.05,
        fireInterval: 2.4,
        canCloak: false,
        canTeleport: false,
        radarVisible: true
    }),
    [ENEMY_TYPES.GARWOR]: Object.freeze({
        type: ENEMY_TYPES.GARWOR,
        label: "Garwor",
        score: 200,
        baseSpeed: 2.55,
        fireInterval: 1.9,
        canCloak: true,
        canTeleport: false,
        radarVisible: true
    }),
    [ENEMY_TYPES.THORWOR]: Object.freeze({
        type: ENEMY_TYPES.THORWOR,
        label: "Thorwor",
        score: 500,
        baseSpeed: 3.05,
        fireInterval: 1.45,
        canCloak: true,
        canTeleport: false,
        radarVisible: true
    }),
    [ENEMY_TYPES.WORLUK]: Object.freeze({
        type: ENEMY_TYPES.WORLUK,
        label: "Worluk",
        score: 1000,
        baseSpeed: 3.85,
        fireInterval: 999,
        canCloak: false,
        canTeleport: false,
        radarVisible: true
    }),
    [ENEMY_TYPES.WIZARD]: Object.freeze({
        type: ENEMY_TYPES.WIZARD,
        label: "Wizard of Wor",
        score: 2500,
        baseSpeed: 3.2,
        fireInterval: 1.25,
        canCloak: false,
        canTeleport: true,
        radarVisible: false
    })
});

export const FRIENDLY_FIRE_BONUS = 1000;
export const PLAYER_PROJECTILE_SPEED = 11.5; // cells/sec
export const ENEMY_PROJECTILE_SPEED = 7.2; // cells/sec
export const ENTITY_HIT_RADIUS = 0.34; // cells

export const RULESETS = Object.freeze({
    classic: Object.freeze({
        id: "classic",
        name: "Classic",
        playerSpeedCellsPerSec: 4.2,
        turnToleranceCells: 0.14,
        turnBufferSeconds: 0.06,
        doorCooldownSeconds: 2.0,
        maxActivePlayerShots: 1,
        defaultFriendlyFire: true,
        respawnInvulnSeconds: 1.2,
        cubbyWaitSeconds: 1.6,
        extraLifeThresholds: [10000, 30000]
    }),
    enhanced: Object.freeze({
        id: "enhanced",
        name: "Enhanced",
        playerSpeedCellsPerSec: 4.5,
        turnToleranceCells: 0.24,
        turnBufferSeconds: 0.14,
        doorCooldownSeconds: 1.5,
        maxActivePlayerShots: 2,
        defaultFriendlyFire: false,
        respawnInvulnSeconds: 2.0,
        cubbyWaitSeconds: 1.2,
        extraLifeThresholds: [10000, 25000, 50000]
    })
});

export const THEME_IDS = Object.freeze([
    "classic-c64",
    "neon-arcade",
    "modern-pixel",
    "vector-arcade",
    "sci-fi"
]);
