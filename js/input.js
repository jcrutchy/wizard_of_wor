import { DIRECTIONS } from "./config.js";

const BLOCKED_SCROLL_CODES = new Set([
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "Space"
]);

/**
 * Multi-player keyboard input manager with configurable fire keys and
 * press-order directional tracking.
 */
export function createInputManager(targetWindow = window, initialBindings = {}) {
    let p1FireCode = initialBindings.p1FireCode || "Space";
    let p2FireCode = initialBindings.p2FireCode || "Enter";

    const heldCodes = new Set();
    const p1DirOrder = [];
    const p2DirOrder = [];
    let rebindCallback = null;

    const pendingActions = {
        togglePause: false,
        resetGame: false
    };

    const P1_MAP = {
        KeyW: DIRECTIONS.UP,
        KeyD: DIRECTIONS.RIGHT,
        KeyS: DIRECTIONS.DOWN,
        KeyA: DIRECTIONS.LEFT
    };

    const P2_MAP = {
        ArrowUp: DIRECTIONS.UP,
        ArrowRight: DIRECTIONS.RIGHT,
        ArrowDown: DIRECTIONS.DOWN,
        ArrowLeft: DIRECTIONS.LEFT
    };

    function pushDir(order, dir) {
        const idx = order.indexOf(dir);
        if (idx !== -1) order.splice(idx, 1);
        order.push(dir);
    }

    function removeDir(order, map, dir) {
        for (const [code, mapped] of Object.entries(map)) {
            if (mapped === dir && heldCodes.has(code)) return;
        }
        const idx = order.indexOf(dir);
        if (idx !== -1) order.splice(idx, 1);
    }

    function onKeyDown(event) {
        if (rebindCallback) {
            event.preventDefault();
            const cb = rebindCallback;
            rebindCallback = null;
            cb(event.code);
            return;
        }

        if (BLOCKED_SCROLL_CODES.has(event.code)) {
            event.preventDefault();
        }

        if (!event.repeat) {
            if (event.code === "KeyP" || event.code === "Escape") {
                pendingActions.togglePause = true;
            } else if (event.code === "KeyR") {
                pendingActions.resetGame = true;
            }
        }

        heldCodes.add(event.code);
        if (P1_MAP[event.code]) pushDir(p1DirOrder, P1_MAP[event.code]);
        if (P2_MAP[event.code]) pushDir(p2DirOrder, P2_MAP[event.code]);
    }

    function onKeyUp(event) {
        heldCodes.delete(event.code);
        if (P1_MAP[event.code]) removeDir(p1DirOrder, P1_MAP, P1_MAP[event.code]);
        if (P2_MAP[event.code]) removeDir(p2DirOrder, P2_MAP, P2_MAP[event.code]);
    }

    function clearAll() {
        heldCodes.clear();
        p1DirOrder.length = 0;
        p2DirOrder.length = 0;
    }

    targetWindow.addEventListener("keydown", onKeyDown, { passive: false });
    targetWindow.addEventListener("keyup", onKeyUp);
    targetWindow.addEventListener("blur", clearAll);

    return {
        getPlayerIntent(playerId, playerCount = 1) {
            if (playerId === "p1") {
                let moveDir =
                    p1DirOrder.length > 0 ? p1DirOrder[p1DirOrder.length - 1] : DIRECTIONS.NONE;
                // In 1-player mode, also allow Arrow Keys and Enter for convenience.
                if (playerCount === 1 && moveDir === DIRECTIONS.NONE && p2DirOrder.length > 0) {
                    moveDir = p2DirOrder[p2DirOrder.length - 1];
                }
                const fire =
                    heldCodes.has(p1FireCode) ||
                    (playerCount === 1 && heldCodes.has(p2FireCode));
                return { moveDir, fire };
            }

            const moveDir =
                p2DirOrder.length > 0 ? p2DirOrder[p2DirOrder.length - 1] : DIRECTIONS.NONE;
            return {
                moveDir,
                fire: heldCodes.has(p2FireCode)
            };
        },
        setBindings({ p1Fire, p2Fire }) {
            if (p1Fire) p1FireCode = p1Fire;
            if (p2Fire) p2FireCode = p2Fire;
        },
        captureNextKey(callback) {
            rebindCallback = callback;
        },
        consumeActions() {
            const actions = { ...pendingActions };
            pendingActions.togglePause = false;
            pendingActions.resetGame = false;
            return actions;
        },
        destroy() {
            targetWindow.removeEventListener("keydown", onKeyDown);
            targetWindow.removeEventListener("keyup", onKeyUp);
            targetWindow.removeEventListener("blur", clearAll);
        }
    };
}

/**
 * Pure virtual input source for deterministic multi-player testing.
 */
export function createVirtualInput() {
    const intents = {
        p1: { moveDir: DIRECTIONS.NONE, fire: false },
        p2: { moveDir: DIRECTIONS.NONE, fire: false }
    };

    return {
        setPlayerState(playerId, moveDir, fire = false) {
            intents[playerId] = { moveDir, fire };
        },
        getPlayerIntent(playerId) {
            return intents[playerId] || { moveDir: DIRECTIONS.NONE, fire: false };
        }
    };
}
