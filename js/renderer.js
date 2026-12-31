import { CELL_SIZE, LOGICAL_HEIGHT, LOGICAL_WIDTH, MAZE_OFFSET_X, MAZE_OFFSET_Y } from "./config.js";
import { getTheme } from "./themes.js";

/**
 * Stateless Canvas 2D renderer.
 * Supports integer-scaled Classic C64 320x200 and crisp high-DPI modern themes
 * while keeping logical gameplay coordinates identical.
 */
export function createRenderer(canvas, containerEl) {
    const ctx = canvas.getContext("2d", { alpha: false });
    let activeTheme = getTheme("classic-c64");
    let backingScale = 1;

    function updateCanvasSize() {
        const rect = containerEl.getBoundingClientRect();
        const availW = Math.max(LOGICAL_WIDTH, Math.floor(rect.width - 24));
        const availH = Math.max(LOGICAL_HEIGHT, Math.floor(rect.height - 24));
        const rawScale = Math.min(availW / LOGICAL_WIDTH, availH / LOGICAL_HEIGHT);

        let displayW;
        let displayH;

        if (activeTheme.pixelated && rawScale >= 1) {
            const intScale = Math.max(1, Math.floor(rawScale));
            displayW = LOGICAL_WIDTH * intScale;
            displayH = LOGICAL_HEIGHT * intScale;
            backingScale = activeTheme.renderScale || 1;
        } else {
            displayW = Math.floor(LOGICAL_WIDTH * rawScale);
            displayH = Math.floor(LOGICAL_HEIGHT * rawScale);
            backingScale = activeTheme.pixelated ? 1 : activeTheme.renderScale || 2;
        }

        const targetW = LOGICAL_WIDTH * backingScale;
        const targetH = LOGICAL_HEIGHT * backingScale;
        if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
        }

        canvas.style.width = `${displayW}px`;
        canvas.style.height = `${displayH}px`;
        ctx.imageSmoothingEnabled = !activeTheme.pixelated;
    }

    function setTheme(themeId) {
        activeTheme = getTheme(themeId);
        if (typeof document !== "undefined") {
            document.body.className = `theme-${activeTheme.id}`;
        }
        updateCanvasSize();
    }

    function render(gameState) {
        ctx.save();
        ctx.scale(backingScale, backingScale);
        ctx.imageSmoothingEnabled = !activeTheme.pixelated;

        activeTheme.renderBackground(ctx, gameState.elapsedTime);
        activeTheme.renderMaze(ctx, gameState.maze, gameState.doorCooldown, gameState.elapsedTime);

        for (const fx of gameState.effects) {
            activeTheme.renderEffect(ctx, fx);
        }

        for (const proj of gameState.projectiles) {
            activeTheme.renderProjectile(ctx, proj);
        }

        for (const enemy of gameState.enemies) {
            activeTheme.renderEnemy(ctx, enemy);
        }

        for (const player of gameState.players) {
            activeTheme.renderPlayer(ctx, player);
        }

        activeTheme.renderHud(ctx, gameState);

        if (gameState.phase === "stageIntro" || gameState.phase === "stageClear") {
            const bannerText =
                gameState.phase === "stageIntro"
                    ? `${gameState.maze.name.toUpperCase()} — GET READY`
                    : `${gameState.maze.name.toUpperCase()} CLEARED!`;
            const bx = MAZE_OFFSET_X + (11 * CELL_SIZE) / 2;
            const by = MAZE_OFFSET_Y + (6 * CELL_SIZE) / 2;
            ctx.fillStyle = "rgba(0, 0, 0, 0.82)";
            ctx.fillRect(bx - 92, by - 14, 184, 28);
            ctx.strokeStyle = activeTheme.colors.hudFrame;
            ctx.lineWidth = 1.5;
            ctx.strokeRect(bx - 92, by - 14, 184, 28);
            ctx.fillStyle = "#ffffff";
            ctx.font = "8px monospace";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(bannerText, bx, by);
            ctx.textAlign = "left";
        }

        ctx.restore();
    }

    setTheme("classic-c64");

    return {
        render,
        resize: updateCanvasSize,
        setTheme,
        getThemeId: () => activeTheme.id
    };
}
