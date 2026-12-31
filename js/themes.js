import {
    C64_PALETTE,
    CELL_SIZE,
    DIRECTIONS,
    ENEMY_TYPES,
    LOGICAL_HEIGHT,
    LOGICAL_WIDTH,
    MAZE_OFFSET_X,
    MAZE_OFFSET_Y,
    WALL_BITS
} from "./config.js";

const WORRIOR_FRAMES = [
    [
        "....XXXX...",
        "...XXXXXX..",
        "...XX.XXX..",
        "...XXXXXX..",
        "....XXXX...",
        "..XXXXXXXX.",
        ".XXX.XXXXX.",
        ".XX..XXXX..",
        "....XX..XX.",
        "...XX....XX",
        "..XXX....XX"
    ],
    [
        "....XXXX...",
        "...XXXXXX..",
        "...XX.XXX..",
        "...XXXXXX..",
        "....XXXX...",
        "..XXXXXXXX.",
        ".XXX.XXXXX.",
        ".XX..XXXX..",
        ".....XXXX..",
        "....XX..XX.",
        "....XX..XX."
    ]
];

const MONSTER_SPRITE = [
    "..XXXXXXX..",
    ".XXXXXXXXX.",
    "XX.XXXXX.XX",
    "XXXXXXXXXXX",
    ".XXXXXXXXX.",
    "..XX.X.XX..",
    ".XX..X..XX.",
    "XX.......XX"
];

const WORLUK_SPRITE = [
    "XX.......XX",
    "XXX.XXX.XXX",
    ".XXXXXXXXX.",
    "..XX.X.XX..",
    ".XXXXXXXXX.",
    "XXX.XXX.XXX",
    "XX.......XX"
];

const WIZARD_SPRITE = [
    "....XXX....",
    "...XXXXX...",
    "..XXXXXXX..",
    "...XX.XX...",
    "..XXXXXXX..",
    ".XXXXXXXXX.",
    ".XX.XXX.XX.",
    "....X.X....",
    "...XX.XX..."
];

function drawPixelMatrix(ctx, matrix, cx, cy, facing, color, pixelSize = 1) {
    const h = matrix.length;
    const w = matrix[0].length;
    const hx = Math.floor(w / 2);
    const hy = Math.floor(h / 2);
    ctx.fillStyle = color;

    for (let sy = 0; sy < h; sy++) {
        const line = matrix[sy];
        for (let sx = 0; sx < w; sx++) {
            if (line[sx] !== "X") continue;
            let dx = sx - hx;
            let dy = sy - hy;
            if (facing === DIRECTIONS.LEFT) dx = -dx;
            else if (facing === DIRECTIONS.UP) [dx, dy] = [dy, -dx];
            else if (facing === DIRECTIONS.DOWN) [dx, dy] = [-dy, dx];
            ctx.fillRect(cx + dx * pixelSize, cy + dy * pixelSize, pixelSize, pixelSize);
        }
    }
}

function renderSharedRadarAndHud(ctx, gameState, colors) {
    const hudTop = MAZE_OFFSET_Y + gameState.maze.height * CELL_SIZE + 8;
    const radarW = 55;
    const radarH = 26;
    const radarX = Math.floor((LOGICAL_WIDTH - radarW) / 2);

    ctx.strokeStyle = colors.hudFrame;
    ctx.lineWidth = 2;
    ctx.strokeRect(MAZE_OFFSET_X, hudTop, 42, 26);
    ctx.strokeRect(LOGICAL_WIDTH - MAZE_OFFSET_X - 42, hudTop, 42, 26);

    ctx.fillStyle = colors.radarBg;
    ctx.fillRect(radarX, hudTop, radarW, radarH);
    ctx.strokeRect(radarX, hudTop, radarW, radarH);

    // Reserve lives icons in cubbyholes
    const p1 = gameState.players.find((p) => p.id === "p1");
    const p2 = gameState.players.find((p) => p.id === "p2");

    if (p2 && p2.lives > 0) {
        drawPixelMatrix(ctx, WORRIOR_FRAMES[0], MAZE_OFFSET_X + 21, hudTop + 13, DIRECTIONS.RIGHT, colors.player2, 1);
    }
    if (p1 && p1.lives > 0) {
        drawPixelMatrix(
            ctx,
            WORRIOR_FRAMES[0],
            LOGICAL_WIDTH - MAZE_OFFSET_X - 21,
            hudTop + 13,
            DIRECTIONS.LEFT,
            colors.player1,
            1
        );
    }

    // Core Radar display: shows all visible & invisible monsters except Wizard of Wor.
    for (const enemy of gameState.enemies) {
        if (!enemy.alive || !enemy.spec.radarVisible) continue;
        const rx = Math.round(radarX + 3 + (enemy.x / gameState.maze.width) * (radarW - 8));
        const ry = Math.round(hudTop + 3 + (enemy.y / gameState.maze.height) * (radarH - 8));
        ctx.fillStyle = colors.enemy[enemy.type] || colors.radarEnemy;
        ctx.fillRect(rx, ry, 2, 2);
    }

    ctx.fillStyle = colors.hudText;
    ctx.font = "8px monospace";
    ctx.textBaseline = "top";
    const p1Score = p1 ? String(p1.score).padStart(6, "0") : "000000";
    const p2Score = p2 ? String(p2.score).padStart(6, "0") : "------";
    ctx.fillText(`P2:${p2Score}`, MAZE_OFFSET_X + 46, hudTop + 2);
    ctx.fillText(`P1:${p1Score}`, LOGICAL_WIDTH - MAZE_OFFSET_X - 96, hudTop + 2);

    let statusWord = `DUNGEON ${gameState.stage}`;
    if (gameState.enemies.some((e) => e.alive && e.type === ENEMY_TYPES.WIZARD)) {
        statusWord = "WIZARD OF WOR";
    } else if (gameState.enemies.some((e) => e.alive && e.type === ENEMY_TYPES.WORLUK)) {
        statusWord = "WORLUK";
    } else if (gameState.doubleScoreActive) {
        statusWord = "DOUBLE SCORE";
    }
    ctx.fillText(statusWord, radarX - 4, hudTop + 28);
}

function renderStandardEscapeDoors(ctx, maze, doorCooldown, openColor, closedColor) {
    const doorY = MAZE_OFFSET_Y + maze.escapeDoorRow * CELL_SIZE;
    const leftX = MAZE_OFFSET_X;
    const rightX = MAZE_OFFSET_X + maze.width * CELL_SIZE;
    const isOpen = doorCooldown <= 0;

    ctx.fillStyle = isOpen ? openColor : closedColor;
    ctx.fillRect(leftX - 10, doorY + 4, 8, 2);
    ctx.fillRect(leftX - 10, doorY + CELL_SIZE - 4, 8, 2);
    ctx.fillRect(rightX + 2, doorY + 4, 8, 2);
    ctx.fillRect(rightX + 2, doorY + CELL_SIZE - 4, 8, 2);

    if (!isOpen) {
        ctx.fillRect(leftX, doorY + 2, 2, CELL_SIZE - 2);
        ctx.fillRect(rightX, doorY + 2, 2, CELL_SIZE - 2);
    }
}

function forEachWallSegment(maze, cb) {
    for (let row = 0; row < maze.height; row++) {
        for (let col = 0; col < maze.width; col++) {
            const mask = maze.cells[row][col];
            const x0 = MAZE_OFFSET_X + col * CELL_SIZE;
            const y0 = MAZE_OFFSET_Y + row * CELL_SIZE;
            if (mask & WALL_BITS.N) cb(x0, y0, x0 + CELL_SIZE, y0, true);
            if ((mask & WALL_BITS.S) && row === maze.height - 1) {
                cb(x0, y0 + CELL_SIZE, x0 + CELL_SIZE, y0 + CELL_SIZE, true);
            }
            if (mask & WALL_BITS.W) cb(x0, y0, x0, y0 + CELL_SIZE, false);
            if ((mask & WALL_BITS.E) && col === maze.width - 1) {
                cb(x0 + CELL_SIZE, y0, x0 + CELL_SIZE, y0 + CELL_SIZE, false);
            }
        }
    }
}

function toLogicalPx(entity) {
    return {
        px: Math.round(MAZE_OFFSET_X + entity.x * CELL_SIZE),
        py: Math.round(MAZE_OFFSET_Y + entity.y * CELL_SIZE)
    };
}

function getEnemySprite(type) {
    if (type === ENEMY_TYPES.WORLUK) return WORLUK_SPRITE;
    if (type === ENEMY_TYPES.WIZARD) return WIZARD_SPRITE;
    return MONSTER_SPRITE;
}

/* ==========================================================================
   THEME 1: CLASSIC C64 (Default - strict retro pixel rendering)
   ========================================================================== */
const classicC64Theme = {
    id: "classic-c64",
    name: "Classic C64",
    pixelated: true,
    renderScale: 1,
    colors: {
        background: C64_PALETTE.black,
        walls: C64_PALETTE.blue,
        wallHighlight: C64_PALETTE.lightBlue,
        doorOpen: C64_PALETTE.cyan,
        doorClosed: C64_PALETTE.red,
        player1: C64_PALETTE.yellow,
        player2: C64_PALETTE.lightBlue,
        hudFrame: C64_PALETTE.blue,
        hudText: C64_PALETTE.lightGrey,
        radarBg: C64_PALETTE.black,
        radarEnemy: C64_PALETTE.red,
        enemy: {
            [ENEMY_TYPES.BURWOR]: C64_PALETTE.lightBlue,
            [ENEMY_TYPES.GARWOR]: C64_PALETTE.yellow,
            [ENEMY_TYPES.THORWOR]: C64_PALETTE.lightRed,
            [ENEMY_TYPES.WORLUK]: C64_PALETTE.cyan,
            [ENEMY_TYPES.WIZARD]: C64_PALETTE.purple
        }
    },
    renderBackground(ctx) {
        ctx.fillStyle = this.colors.background;
        ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    },
    renderMaze(ctx, maze, doorCooldown) {
        forEachWallSegment(maze, (x0, y0, x1, y1, horiz) => {
            ctx.fillStyle = this.colors.walls;
            if (horiz) {
                ctx.fillRect(x0, y0, CELL_SIZE + 2, 2);
                ctx.fillStyle = this.colors.wallHighlight;
                ctx.fillRect(x0, y0, CELL_SIZE + 1, 1);
            } else {
                ctx.fillRect(x0, y0, 2, CELL_SIZE + 2);
                ctx.fillStyle = this.colors.wallHighlight;
                ctx.fillRect(x0, y0, 1, CELL_SIZE + 1);
            }
        });
        renderStandardEscapeDoors(ctx, maze, doorCooldown, this.colors.doorOpen, this.colors.doorClosed);
    },
    renderPlayer(ctx, player) {
        if (player.status === "eliminated" || player.status === "cubby") return;
        if (player.invulnTimer > 0 && Math.floor(player.invulnTimer * 16) % 2 === 0) return;
        const { px, py } = toLogicalPx(player);
        const color = player.id === "p1" ? this.colors.player1 : this.colors.player2;
        if (player.status === "dying") {
            ctx.fillStyle = C64_PALETTE.white;
            ctx.fillRect(px - 4, py - 4, 8, 8);
            return;
        }
        drawPixelMatrix(ctx, WORRIOR_FRAMES[player.animFrame] || WORRIOR_FRAMES[0], px, py, player.facing, color, 1);
    },
    renderEnemy(ctx, enemy) {
        if (!enemy.alive || !enemy.visible) return;
        const { px, py } = toLogicalPx(enemy);
        const color = this.colors.enemy[enemy.type] || C64_PALETTE.white;
        drawPixelMatrix(ctx, getEnemySprite(enemy.type), px, py, enemy.facing, color, 1);
    },
    renderProjectile(ctx, proj) {
        const { px, py } = toLogicalPx(proj);
        ctx.fillStyle =
            proj.ownerType === "player"
                ? proj.ownerId === "p1"
                    ? C64_PALETTE.yellow
                    : C64_PALETTE.lightBlue
                : C64_PALETTE.white;
        if (proj.dir === DIRECTIONS.LEFT || proj.dir === DIRECTIONS.RIGHT) {
            ctx.fillRect(px - 3, py - 1, 6, 2);
        } else {
            ctx.fillRect(px - 1, py - 3, 2, 6);
        }
    },
    renderEffect(ctx, fx) {
        const { px, py } = toLogicalPx(fx);
        ctx.fillStyle = fx.kind === "teleport" ? C64_PALETTE.purple : C64_PALETTE.white;
        ctx.fillRect(px - 3, py - 3, 6, 6);
    },
    renderHud(ctx, gameState) {
        renderSharedRadarAndHud(ctx, gameState, this.colors);
    }
};

/* ==========================================================================
   THEME 2: NEON ARCADE
   ========================================================================== */
const neonArcadeTheme = {
    id: "neon-arcade",
    name: "Neon Arcade",
    pixelated: false,
    renderScale: 3,
    colors: {
        background: "#04010c",
        walls: "#00f5ff",
        wallGlow: "#b300ff",
        doorOpen: "#39ff14",
        doorClosed: "#ff0055",
        player1: "#ffe600",
        player2: "#00e5ff",
        hudFrame: "#b300ff",
        hudText: "#e6d8ff",
        radarBg: "#090218",
        radarEnemy: "#ff2a85",
        enemy: {
            [ENEMY_TYPES.BURWOR]: "#38b6ff",
            [ENEMY_TYPES.GARWOR]: "#ffe600",
            [ENEMY_TYPES.THORWOR]: "#ff2a6d",
            [ENEMY_TYPES.WORLUK]: "#05ffa1",
            [ENEMY_TYPES.WIZARD]: "#d500f9"
        }
    },
    renderBackground(ctx, timeSec) {
        ctx.fillStyle = this.colors.background;
        ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
        ctx.strokeStyle = `rgba(179, 0, 255, ${0.08 + 0.04 * Math.sin(timeSec * 2)})`;
        ctx.lineWidth = 0.5;
        for (let x = MAZE_OFFSET_X; x <= MAZE_OFFSET_X + 11 * CELL_SIZE; x += CELL_SIZE) {
            ctx.beginPath();
            ctx.moveTo(x, MAZE_OFFSET_Y);
            ctx.lineTo(x, MAZE_OFFSET_Y + 6 * CELL_SIZE);
            ctx.stroke();
        }
    },
    renderMaze(ctx, maze, doorCooldown, timeSec) {
        ctx.save();
        ctx.shadowColor = this.colors.wallGlow;
        ctx.shadowBlur = 6 + 2 * Math.sin(timeSec * 3);
        ctx.strokeStyle = this.colors.walls;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        forEachWallSegment(maze, (x0, y0, x1, y1) => {
            ctx.moveTo(x0, y0);
            ctx.lineTo(x1, y1);
        });
        ctx.stroke();
        ctx.restore();
        renderStandardEscapeDoors(ctx, maze, doorCooldown, this.colors.doorOpen, this.colors.doorClosed);
    },
    renderPlayer(ctx, player) {
        if (player.status === "eliminated" || player.status === "cubby") return;
        if (player.invulnTimer > 0 && Math.floor(player.invulnTimer * 16) % 2 === 0) return;
        const { px, py } = toLogicalPx(player);
        const color = player.id === "p1" ? this.colors.player1 : this.colors.player2;
        ctx.save();
        ctx.shadowColor = color;
        ctx.shadowBlur = 7;
        drawPixelMatrix(ctx, WORRIOR_FRAMES[player.animFrame] || WORRIOR_FRAMES[0], px, py, player.facing, color, 1);
        ctx.restore();
    },
    renderEnemy(ctx, enemy) {
        if (!enemy.alive || !enemy.visible) return;
        const { px, py } = toLogicalPx(enemy);
        const color = this.colors.enemy[enemy.type];
        ctx.save();
        ctx.shadowColor = color;
        ctx.shadowBlur = 7;
        drawPixelMatrix(ctx, getEnemySprite(enemy.type), px, py, enemy.facing, color, 1);
        ctx.restore();
    },
    renderProjectile(ctx, proj) {
        const { px, py } = toLogicalPx(proj);
        const color = proj.ownerType === "player" ? "#ffffff" : "#ff2a6d";
        ctx.save();
        ctx.shadowColor = color;
        ctx.shadowBlur = 8;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(px, py, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    },
    renderEffect(ctx, fx) {
        const { px, py } = toLogicalPx(fx);
        const ratio = 1 - fx.age / fx.duration;
        ctx.save();
        ctx.strokeStyle = `rgba(0, 245, 255, ${ratio})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(px, py, 2 + (1 - ratio) * 9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    },
    renderHud(ctx, gameState) {
        renderSharedRadarAndHud(ctx, gameState, this.colors);
    }
};

/* ==========================================================================
   THEME 3: MODERN PIXEL ART (16-bit beveled tiles & shaded sprites)
   ========================================================================== */
const modernPixelTheme = {
    id: "modern-pixel",
    name: "Modern Pixel Art",
    pixelated: true,
    renderScale: 2,
    colors: {
        background: "#121520",
        floorTile: "#181d2c",
        walls: "#4a6fa5",
        wallTop: "#89b0e8",
        wallShadow: "#253854",
        doorOpen: "#52d681",
        doorClosed: "#e63946",
        player1: "#ffd166",
        player2: "#4ea8de",
        hudFrame: "#4a6fa5",
        hudText: "#f1faee",
        radarBg: "#0d1018",
        radarEnemy: "#ef476f",
        enemy: {
            [ENEMY_TYPES.BURWOR]: "#4ea8de",
            [ENEMY_TYPES.GARWOR]: "#ffd166",
            [ENEMY_TYPES.THORWOR]: "#ef476f",
            [ENEMY_TYPES.WORLUK]: "#06d6a0",
            [ENEMY_TYPES.WIZARD]: "#c77dff"
        }
    },
    renderBackground(ctx) {
        ctx.fillStyle = this.colors.background;
        ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
        for (let r = 0; r < 6; r++) {
            for (let c = 0; c < 11; c++) {
                ctx.fillStyle = (r + c) % 2 === 0 ? "#161a28" : "#131724";
                ctx.fillRect(
                    MAZE_OFFSET_X + c * CELL_SIZE,
                    MAZE_OFFSET_Y + r * CELL_SIZE,
                    CELL_SIZE,
                    CELL_SIZE
                );
            }
        }
    },
    renderMaze(ctx, maze, doorCooldown) {
        forEachWallSegment(maze, (x0, y0, x1, y1, horiz) => {
            if (horiz) {
                ctx.fillStyle = this.colors.wallShadow;
                ctx.fillRect(x0, y0 + 1, CELL_SIZE + 2, 2);
                ctx.fillStyle = this.colors.walls;
                ctx.fillRect(x0, y0 - 1, CELL_SIZE + 2, 2);
                ctx.fillStyle = this.colors.wallTop;
                ctx.fillRect(x0, y0 - 1, CELL_SIZE + 1, 1);
            } else {
                ctx.fillStyle = this.colors.wallShadow;
                ctx.fillRect(x0 + 1, y0, 2, CELL_SIZE + 2);
                ctx.fillStyle = this.colors.walls;
                ctx.fillRect(x0 - 1, y0, 2, CELL_SIZE + 2);
                ctx.fillStyle = this.colors.wallTop;
                ctx.fillRect(x0 - 1, y0, 1, CELL_SIZE + 1);
            }
        });
        renderStandardEscapeDoors(ctx, maze, doorCooldown, this.colors.doorOpen, this.colors.doorClosed);
    },
    renderPlayer(ctx, player) {
        if (player.status === "eliminated" || player.status === "cubby") return;
        if (player.invulnTimer > 0 && Math.floor(player.invulnTimer * 16) % 2 === 0) return;
        const { px, py } = toLogicalPx(player);
        const color = player.id === "p1" ? this.colors.player1 : this.colors.player2;
        drawPixelMatrix(ctx, WORRIOR_FRAMES[player.animFrame] || WORRIOR_FRAMES[0], px + 1, py + 1, player.facing, "#090b10", 1);
        drawPixelMatrix(ctx, WORRIOR_FRAMES[player.animFrame] || WORRIOR_FRAMES[0], px, py, player.facing, color, 1);
    },
    renderEnemy(ctx, enemy) {
        if (!enemy.alive || !enemy.visible) return;
        const { px, py } = toLogicalPx(enemy);
        const color = this.colors.enemy[enemy.type];
        drawPixelMatrix(ctx, getEnemySprite(enemy.type), px + 1, py + 1, enemy.facing, "#090b10", 1);
        drawPixelMatrix(ctx, getEnemySprite(enemy.type), px, py, enemy.facing, color, 1);
    },
    renderProjectile(ctx, proj) {
        const { px, py } = toLogicalPx(proj);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(px - 2, py - 2, 4, 4);
        ctx.fillStyle = proj.ownerType === "player" ? "#ffd166" : "#ef476f";
        ctx.fillRect(px - 1, py - 1, 2, 2);
    },
    renderEffect(ctx, fx) {
        const { px, py } = toLogicalPx(fx);
        const s = Math.max(2, Math.round((1 - fx.age / fx.duration) * 7));
        ctx.fillStyle = "#ffd166";
        ctx.fillRect(px - s, py - s, s * 2, s * 2);
    },
    renderHud(ctx, gameState) {
        renderSharedRadarAndHud(ctx, gameState, this.colors);
    }
};

/* ==========================================================================
   THEME 4: VECTOR ARCADE (Phosphor CRT wireframe)
   ========================================================================== */
const vectorArcadeTheme = {
    id: "vector-arcade",
    name: "Vector Arcade",
    pixelated: false,
    renderScale: 3,
    colors: {
        background: "#000602",
        walls: "#29ff7a",
        doorOpen: "#80ffea",
        doorClosed: "#ff5c5c",
        player1: "#f5ff59",
        player2: "#59e8ff",
        hudFrame: "#29ff7a",
        hudText: "#9bffbe",
        radarBg: "#000903",
        radarEnemy: "#ff5c5c",
        enemy: {
            [ENEMY_TYPES.BURWOR]: "#29ff7a",
            [ENEMY_TYPES.GARWOR]: "#f5ff59",
            [ENEMY_TYPES.THORWOR]: "#ff5c5c",
            [ENEMY_TYPES.WORLUK]: "#59e8ff",
            [ENEMY_TYPES.WIZARD]: "#ff66ff"
        }
    },
    renderBackground(ctx) {
        ctx.fillStyle = this.colors.background;
        ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    },
    renderMaze(ctx, maze, doorCooldown) {
        ctx.save();
        ctx.strokeStyle = this.colors.walls;
        ctx.shadowColor = this.colors.walls;
        ctx.shadowBlur = 4;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        forEachWallSegment(maze, (x0, y0, x1, y1) => {
            ctx.moveTo(x0, y0);
            ctx.lineTo(x1, y1);
        });
        ctx.stroke();
        ctx.restore();
        renderStandardEscapeDoors(ctx, maze, doorCooldown, this.colors.doorOpen, this.colors.doorClosed);
    },
    renderPlayer(ctx, player) {
        if (player.status === "eliminated" || player.status === "cubby") return;
        if (player.invulnTimer > 0 && Math.floor(player.invulnTimer * 16) % 2 === 0) return;
        const { px, py } = toLogicalPx(player);
        const color = player.id === "p1" ? this.colors.player1 : this.colors.player2;
        ctx.save();
        ctx.strokeStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 4;
        ctx.lineWidth = 1.2;
        ctx.translate(px, py);
        const angle =
            player.facing === DIRECTIONS.RIGHT
                ? 0
                : player.facing === DIRECTIONS.DOWN
                ? Math.PI / 2
                : player.facing === DIRECTIONS.LEFT
                ? Math.PI
                : -Math.PI / 2;
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.moveTo(6, 0);
        ctx.lineTo(-5, -4);
        ctx.lineTo(-2, 0);
        ctx.lineTo(-5, 4);
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
    },
    renderEnemy(ctx, enemy) {
        if (!enemy.alive || !enemy.visible) return;
        const { px, py } = toLogicalPx(enemy);
        const color = this.colors.enemy[enemy.type];
        ctx.save();
        ctx.strokeStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 4;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        if (enemy.type === ENEMY_TYPES.WIZARD) {
            ctx.moveTo(px, py - 6);
            ctx.lineTo(px + 6, py);
            ctx.lineTo(px, py + 6);
            ctx.lineTo(px - 6, py);
            ctx.closePath();
        } else if (enemy.type === ENEMY_TYPES.WORLUK) {
            ctx.moveTo(px - 6, py - 4);
            ctx.lineTo(px + 6, py + 4);
            ctx.moveTo(px + 6, py - 4);
            ctx.lineTo(px - 6, py + 4);
        } else {
            ctx.strokeRect(px - 4.5, py - 4.5, 9, 9);
        }
        ctx.stroke();
        ctx.restore();
    },
    renderProjectile(ctx, proj) {
        const { px, py } = toLogicalPx(proj);
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        if (proj.dir === DIRECTIONS.LEFT || proj.dir === DIRECTIONS.RIGHT) {
            ctx.moveTo(px - 4, py);
            ctx.lineTo(px + 4, py);
        } else {
            ctx.moveTo(px, py - 4);
            ctx.lineTo(px, py + 4);
        }
        ctx.stroke();
    },
    renderEffect(ctx, fx) {
        const { px, py } = toLogicalPx(fx);
        const r = 3 + (fx.age / fx.duration) * 7;
        ctx.strokeStyle = this.colors.walls;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px - r, py);
        ctx.lineTo(px + r, py);
        ctx.moveTo(px, py - r);
        ctx.lineTo(px, py + r);
        ctx.stroke();
    },
    renderHud(ctx, gameState) {
        renderSharedRadarAndHud(ctx, gameState, this.colors);
    }
};

/* ==========================================================================
   THEME 5: SCI-FI FACILITY
   ========================================================================== */
const sciFiTheme = {
    id: "sci-fi",
    name: "Sci-Fi Facility",
    pixelated: false,
    renderScale: 3,
    colors: {
        background: "#091018",
        walls: "#5d7388",
        wallCore: "#4cc9f0",
        doorOpen: "#4ad66d",
        doorClosed: "#f94144",
        player1: "#f9c74f",
        player2: "#4cc9f0",
        hudFrame: "#4cc9f0",
        hudText: "#cce8f4",
        radarBg: "#050b12",
        radarEnemy: "#f94144",
        enemy: {
            [ENEMY_TYPES.BURWOR]: "#90be6d",
            [ENEMY_TYPES.GARWOR]: "#f9c74f",
            [ENEMY_TYPES.THORWOR]: "#f94144",
            [ENEMY_TYPES.WORLUK]: "#43aa8b",
            [ENEMY_TYPES.WIZARD]: "#b5179e"
        }
    },
    renderBackground(ctx) {
        ctx.fillStyle = this.colors.background;
        ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
        ctx.strokeStyle = "#122130";
        ctx.lineWidth = 0.7;
        for (let r = 0; r < 6; r++) {
            for (let c = 0; c < 11; c++) {
                ctx.strokeRect(
                    MAZE_OFFSET_X + c * CELL_SIZE + 2,
                    MAZE_OFFSET_Y + r * CELL_SIZE + 2,
                    CELL_SIZE - 4,
                    CELL_SIZE - 4
                );
            }
        }
    },
    renderMaze(ctx, maze, doorCooldown) {
        ctx.strokeStyle = this.colors.walls;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        forEachWallSegment(maze, (x0, y0, x1, y1) => {
            ctx.moveTo(x0, y0);
            ctx.lineTo(x1, y1);
        });
        ctx.stroke();

        ctx.strokeStyle = this.colors.wallCore;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        forEachWallSegment(maze, (x0, y0, x1, y1) => {
            ctx.moveTo(x0, y0);
            ctx.lineTo(x1, y1);
        });
        ctx.stroke();
        renderStandardEscapeDoors(ctx, maze, doorCooldown, this.colors.doorOpen, this.colors.doorClosed);
    },
    renderPlayer(ctx, player) {
        if (player.status === "eliminated" || player.status === "cubby") return;
        if (player.invulnTimer > 0 && Math.floor(player.invulnTimer * 16) % 2 === 0) return;
        const { px, py } = toLogicalPx(player);
        const color = player.id === "p1" ? this.colors.player1 : this.colors.player2;
        ctx.fillStyle = "#2b3a4a";
        ctx.fillRect(px - 5, py - 5, 10, 10);
        drawPixelMatrix(ctx, WORRIOR_FRAMES[player.animFrame] || WORRIOR_FRAMES[0], px, py, player.facing, color, 1);
    },
    renderEnemy(ctx, enemy) {
        if (!enemy.alive || !enemy.visible) return;
        const { px, py } = toLogicalPx(enemy);
        const color = this.colors.enemy[enemy.type];
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(px, py, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#091018";
        ctx.fillRect(px - 2, py - 1, 4, 2);
    },
    renderProjectile(ctx, proj) {
        const { px, py } = toLogicalPx(proj);
        ctx.fillStyle = proj.ownerType === "player" ? "#4cc9f0" : "#f94144";
        ctx.fillRect(px - 2, py - 2, 4, 4);
    },
    renderEffect(ctx, fx) {
        const { px, py } = toLogicalPx(fx);
        ctx.strokeStyle = this.colors.wallCore;
        ctx.lineWidth = 1.2;
        ctx.strokeRect(px - 4, py - 4, 8, 8);
    },
    renderHud(ctx, gameState) {
        renderSharedRadarAndHud(ctx, gameState, this.colors);
    }
};

const THEMES = new Map([
    [classicC64Theme.id, classicC64Theme],
    [neonArcadeTheme.id, neonArcadeTheme],
    [modernPixelTheme.id, modernPixelTheme],
    [vectorArcadeTheme.id, vectorArcadeTheme],
    [sciFiTheme.id, sciFiTheme]
]);

export function getTheme(themeId) {
    return THEMES.get(themeId) || classicC64Theme;
}

export function listThemes() {
    return Array.from(THEMES.values());
}
