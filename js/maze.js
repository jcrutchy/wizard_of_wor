import {
    ALL_CARDINAL_DIRS,
    DIRECTIONS,
    MAZE_COLS,
    MAZE_ROWS,
    OPPOSITE_DIR,
    WALL_BITS
} from "./config.js";

const DIR_TO_BIT = Object.freeze({
    [DIRECTIONS.UP]: WALL_BITS.N,
    [DIRECTIONS.RIGHT]: WALL_BITS.E,
    [DIRECTIONS.DOWN]: WALL_BITS.S,
    [DIRECTIONS.LEFT]: WALL_BITS.W
});

const DEFAULT_SPAWNS = Object.freeze({
    playerSpawns: [
        { col: 8, row: 5, facing: DIRECTIONS.LEFT },
        { col: 2, row: 5, facing: DIRECTIONS.RIGHT }
    ],
    enemySpawns: [
        { col: 0, row: 0 },
        { col: 10, row: 0 },
        { col: 5, row: 1 },
        { col: 2, row: 2 },
        { col: 8, row: 2 },
        { col: 5, row: 3 }
    ]
});

/**
 * Classic dungeon layouts (11x6 thin-wall grid, symmetric around col 5).
 * Authenticity note: Exact C64 ROM wall bytes for every early dungeon are not
 * verified here; these data-driven layouts capture classic Wizard of Wor
 * progression (early tight dungeons, Arena, Worlord open dungeons, and The Pit).
 */
export const CLASSIC_MAZES = Object.freeze([
    {
        id: "classic-01",
        name: "Dungeon 1",
        width: MAZE_COLS,
        height: MAZE_ROWS,
        escapeDoorRow: 2,
        verticalWalls: [
            [2, 7],
            [0, 3, 6, 9],
            [1, 4, 5, 8],
            [0, 2, 7, 9],
            [1, 3, 6, 8],
            [2, 7]
        ],
        horizontalWalls: [
            [1, 3, 5, 7, 9],
            [2, 4, 6, 8],
            [1, 3, 5, 7, 9],
            [0, 2, 4, 6, 8, 10],
            [1, 3, 7, 9]
        ],
        ...DEFAULT_SPAWNS
    },
    {
        id: "classic-02",
        name: "Dungeon 2",
        width: MAZE_COLS,
        height: MAZE_ROWS,
        escapeDoorRow: 2,
        verticalWalls: [
            [1, 4, 5, 8],
            [2, 7],
            [0, 3, 6, 9],
            [1, 4, 5, 8],
            [0, 2, 7, 9],
            [3, 6]
        ],
        horizontalWalls: [
            [0, 2, 5, 8, 10],
            [1, 3, 7, 9],
            [0, 4, 5, 6, 10],
            [2, 3, 7, 8],
            [1, 4, 6, 9]
        ],
        ...DEFAULT_SPAWNS
    },
    {
        id: "classic-03",
        name: "Dungeon 3",
        width: MAZE_COLS,
        height: MAZE_ROWS,
        escapeDoorRow: 2,
        verticalWalls: [
            [0, 3, 6, 9],
            [1, 4, 5, 8],
            [2, 7],
            [1, 3, 6, 8],
            [0, 4, 5, 9],
            [2, 7]
        ],
        horizontalWalls: [
            [1, 2, 8, 9],
            [0, 4, 5, 6, 10],
            [1, 3, 7, 9],
            [2, 4, 6, 8],
            [0, 3, 5, 7, 10]
        ],
        ...DEFAULT_SPAWNS
    },
    {
        id: "classic-arena",
        name: "The Arena",
        width: MAZE_COLS,
        height: MAZE_ROWS,
        escapeDoorRow: 2,
        verticalWalls: [
            [2, 7],
            [1, 8],
            [1, 8],
            [1, 8],
            [1, 8],
            [2, 7]
        ],
        horizontalWalls: [
            [3, 4, 5, 6, 7],
            [0, 10],
            [],
            [0, 10],
            [3, 4, 5, 6, 7]
        ],
        ...DEFAULT_SPAWNS
    },
    {
        id: "classic-worlord",
        name: "Worlord Hall",
        width: MAZE_COLS,
        height: MAZE_ROWS,
        escapeDoorRow: 2,
        verticalWalls: [
            [3, 6],
            [1, 8],
            [4, 5],
            [1, 8],
            [3, 6],
            []
        ],
        horizontalWalls: [
            [2, 5, 8],
            [0, 4, 6, 10],
            [2, 8],
            [0, 5, 10],
            [1, 3, 7, 9]
        ],
        ...DEFAULT_SPAWNS
    },
    {
        id: "classic-pit",
        name: "The Pit",
        width: MAZE_COLS,
        height: MAZE_ROWS,
        escapeDoorRow: 2,
        verticalWalls: [[], [], [], [], [], []],
        horizontalWalls: [[], [], [], [], []],
        ...DEFAULT_SPAWNS
    }
]);

export const CLASSIC_MAZE_01 = CLASSIC_MAZES[0];

/**
 * Selects a classic dungeon definition for a given 1-based stage number.
 * Mirrors original pacing: Arena on stage 4, Worlord layouts from 8+,
 * and The Pit on stage 13 and every 6 stages thereafter.
 */
export function getClassicMazeForStage(stageNumber) {
    if (stageNumber === 4) {
        return CLASSIC_MAZES[3]; // The Arena
    }
    if (stageNumber >= 13 && (stageNumber - 13) % 6 === 0) {
        return CLASSIC_MAZES[5]; // The Pit
    }
    if (stageNumber >= 8) {
        const worlordPool = [CLASSIC_MAZES[4], CLASSIC_MAZES[3], CLASSIC_MAZES[1]];
        return worlordPool[(stageNumber - 8) % worlordPool.length];
    }
    const earlyPool = [CLASSIC_MAZES[0], CLASSIC_MAZES[1], CLASSIC_MAZES[2]];
    return earlyPool[(stageNumber - 1) % earlyPool.length];
}

/**
 * Generates a symmetric, fully connected 11x6 maze with loops using `rng`.
 */
export function generateRandomMaze(stageNumber, rng) {
    const width = MAZE_COLS;
    const height = MAZE_ROWS;
    const escapeDoorRow = 2;

    // Start with all interior walls present, then carve a symmetric spanning tree + loops.
    const hOpen = Array.from({ length: height - 1 }, () => Array(width).fill(false));
    const vOpen = Array.from({ length: height }, () => Array(width - 1).fill(false));

    // Carve left half (cols 0..5) and mirror to right half (cols 5..10).
    const halfCols = 6;
    const visited = Array.from({ length: height }, () => Array(halfCols).fill(false));

    function carve(c, r) {
        visited[r][c] = true;
        const dirs = [
            { dc: 0, dr: -1 },
            { dc: 1, dr: 0 },
            { dc: 0, dr: 1 },
            { dc: -1, dr: 0 }
        ];
        // Fisher-Yates shuffle with rng
        for (let i = dirs.length - 1; i > 0; i--) {
            const j = rng.nextInt(0, i + 1);
            [dirs[i], dirs[j]] = [dirs[j], dirs[i]];
        }

        for (const d of dirs) {
            const nc = c + d.dc;
            const nr = r + d.dr;
            if (nc < 0 || nc >= halfCols || nr < 0 || nr >= height || visited[nr][nc]) {
                continue;
            }
            if (d.dc === 1) {
                vOpen[r][c] = true;
                vOpen[r][width - 2 - c] = true;
            } else if (d.dc === -1) {
                vOpen[r][nc] = true;
                vOpen[r][width - 2 - nc] = true;
            } else if (d.dr === 1) {
                hOpen[r][c] = true;
                hOpen[r][width - 1 - c] = true;
            } else if (d.dr === -1) {
                hOpen[nr][c] = true;
                hOpen[nr][width - 1 - c] = true;
            }
            carve(nc, nr);
        }
    }

    carve(0, 0);

    // Ensure center column connects across col 4|5 and 5|6 at multiple rows and add arcade loops.
    const extraOpenings = stageNumber >= 8 ? 18 : 11;
    for (let i = 0; i < extraOpenings; i++) {
        if (rng.next() < 0.5) {
            const r = rng.nextInt(0, height);
            const c = rng.nextInt(0, 5);
            vOpen[r][c] = true;
            vOpen[r][width - 2 - c] = true;
        } else {
            const r = rng.nextInt(0, height - 1);
            const c = rng.nextInt(0, 6);
            hOpen[r][c] = true;
            hOpen[r][width - 1 - c] = true;
        }
    }

    const verticalWalls = [];
    for (let r = 0; r < height; r++) {
        const rowWalls = [];
        for (let c = 0; c < width - 1; c++) {
            if (!vOpen[r][c]) rowWalls.push(c);
        }
        verticalWalls.push(rowWalls);
    }

    const horizontalWalls = [];
    for (let r = 0; r < height - 1; r++) {
        const rowWalls = [];
        for (let c = 0; c < width; c++) {
            if (!hOpen[r][c]) rowWalls.push(c);
        }
        horizontalWalls.push(rowWalls);
    }

    return createMaze({
        id: `random-${stageNumber}`,
        name: `Random Dungeon ${stageNumber}`,
        width,
        height,
        escapeDoorRow,
        verticalWalls,
        horizontalWalls,
        ...DEFAULT_SPAWNS
    });
}

export function createMaze(definition) {
    const width = definition.width;
    const height = definition.height;
    const escapeDoorRow = definition.escapeDoorRow;

    const cells = Array.from({ length: height }, (_, row) =>
        Array.from({ length: width }, (_, col) => {
            let mask = 0;
            if (row === 0) mask |= WALL_BITS.N;
            if (row === height - 1) mask |= WALL_BITS.S;
            if (col === 0 && row !== escapeDoorRow) mask |= WALL_BITS.W;
            if (col === width - 1 && row !== escapeDoorRow) mask |= WALL_BITS.E;
            return mask;
        })
    );

    for (let row = 0; row < height; row++) {
        const boundaries = definition.verticalWalls[row] || [];
        for (const boundaryCol of boundaries) {
            if (boundaryCol >= 0 && boundaryCol < width - 1) {
                cells[row][boundaryCol] |= WALL_BITS.E;
                cells[row][boundaryCol + 1] |= WALL_BITS.W;
            }
        }
    }

    for (let row = 0; row < height - 1; row++) {
        const cols = definition.horizontalWalls[row] || [];
        for (const col of cols) {
            if (col >= 0 && col < width) {
                cells[row][col] |= WALL_BITS.S;
                cells[row + 1][col] |= WALL_BITS.N;
            }
        }
    }

    const maze = {
        id: definition.id,
        name: definition.name,
        width,
        height,
        escapeDoorRow,
        cells,
        playerSpawns: definition.playerSpawns.map((s) => ({ ...s })),
        enemySpawns: definition.enemySpawns.map((s) => ({ ...s }))
    };

    const validation = validateMaze(maze);
    if (!validation.valid) {
        throw new Error(`Invalid maze "${maze.id}": ${validation.errors.join("; ")}`);
    }

    return maze;
}

export function isInBounds(maze, col, row) {
    return col >= 0 && col < maze.width && row >= 0 && row < maze.height;
}

export function hasWall(maze, col, row, dir) {
    if (!isInBounds(maze, col, row)) return true;
    const bit = DIR_TO_BIT[dir];
    if (!bit) return false;
    return (maze.cells[row][col] & bit) !== 0;
}

export function isEscapeDoorEdge(maze, col, row, dir) {
    return (
        row === maze.escapeDoorRow &&
        ((col === 0 && dir === DIRECTIONS.LEFT) ||
            (col === maze.width - 1 && dir === DIRECTIONS.RIGHT))
    );
}

export function getNeighborCell(maze, col, row, dir) {
    if (isEscapeDoorEdge(maze, col, row, dir)) {
        return {
            col: dir === DIRECTIONS.LEFT ? maze.width - 1 : 0,
            row,
            wrapped: true
        };
    }

    let nextCol = col;
    let nextRow = row;
    if (dir === DIRECTIONS.UP) nextRow -= 1;
    else if (dir === DIRECTIONS.RIGHT) nextCol += 1;
    else if (dir === DIRECTIONS.DOWN) nextRow += 1;
    else if (dir === DIRECTIONS.LEFT) nextCol -= 1;
    else return null;

    if (!isInBounds(maze, nextCol, nextRow)) return null;
    return { col: nextCol, row: nextRow, wrapped: false };
}

/**
 * Checks whether two cells share an unobstructed horizontal or vertical
 * corridor line of sight (used for Garwor/Thorwor reveal and enemy firing).
 */
export function hasCorridorLineOfSight(maze, colA, rowA, colB, rowB) {
    if (rowA === rowB) {
        if (colA === colB) return true;
        const step = colB > colA ? 1 : -1;
        const dir = step > 0 ? DIRECTIONS.RIGHT : DIRECTIONS.LEFT;
        for (let c = colA; c !== colB; c += step) {
            if (hasWall(maze, c, rowA, dir)) return false;
        }
        return true;
    }

    if (colA === colB) {
        const step = rowB > rowA ? 1 : -1;
        const dir = step > 0 ? DIRECTIONS.DOWN : DIRECTIONS.UP;
        for (let r = rowA; r !== rowB; r += step) {
            if (hasWall(maze, colA, r, dir)) return false;
        }
        return true;
    }

    return false;
}

export function validateMaze(maze) {
    const errors = [];
    const { width, height, cells, escapeDoorRow } = maze;

    if (width <= 0 || height <= 0 || cells.length !== height) {
        errors.push("Maze dimensions do not match cell grid");
        return { valid: false, errors };
    }

    for (let row = 0; row < height; row++) {
        if (cells[row].length !== width) {
            errors.push(`Row ${row} length mismatch`);
            return { valid: false, errors };
        }
        for (let col = 0; col < width; col++) {
            for (const dir of ALL_CARDINAL_DIRS) {
                const blocked = hasWall(maze, col, row, dir);
                if (isEscapeDoorEdge(maze, col, row, dir)) {
                    if (blocked) errors.push(`Escape door blocked at (${col}, ${row}) ${dir}`);
                    continue;
                }
                const neighbor = getNeighborCell(maze, col, row, dir);
                if (!neighbor) {
                    if (!blocked) errors.push(`Outer boundary missing wall at (${col}, ${row}) ${dir}`);
                } else {
                    const neighborBlocked = hasWall(maze, neighbor.col, neighbor.row, OPPOSITE_DIR[dir]);
                    if (blocked !== neighborBlocked) {
                        errors.push(`Asymmetric wall at (${col}, ${row}) ${dir}`);
                    }
                }
            }
        }
    }

    if (escapeDoorRow < 0 || escapeDoorRow >= height) {
        errors.push("escapeDoorRow out of bounds");
    }

    for (const spawn of [...maze.playerSpawns, ...maze.enemySpawns]) {
        if (!isInBounds(maze, spawn.col, spawn.row)) {
            errors.push(`Spawn out of bounds at (${spawn.col}, ${spawn.row})`);
        }
    }

    const visited = new Set();
    const queue = [{ col: 0, row: 0 }];
    visited.add("0,0");

    while (queue.length > 0) {
        const current = queue.shift();
        for (const dir of ALL_CARDINAL_DIRS) {
            if (hasWall(maze, current.col, current.row, dir)) continue;
            const neighbor = getNeighborCell(maze, current.col, current.row, dir);
            if (!neighbor) continue;
            const key = `${neighbor.col},${neighbor.row}`;
            if (!visited.has(key)) {
                visited.add(key);
                queue.push({ col: neighbor.col, row: neighbor.row });
            }
        }
    }

    if (visited.size !== width * height) {
        errors.push(`Only ${visited.size}/${width * height} cells are reachable`);
    }

    return {
        valid: errors.length === 0,
        errors,
        reachableCount: visited.size
    };
}
