import { MAX_CATCHUP_STEPS, MAX_FRAME_DELTA, STEP } from "./config.js";

export function createGameLoop({ onUpdate, onRender }) {
    let rafId = null;
    let running = false;
    let accumulator = 0;
    let previousTime = 0;

    function frame(timestamp) {
        if (!running) return;
        if (previousTime === 0) previousTime = timestamp;

        const delta = Math.min((timestamp - previousTime) / 1000, MAX_FRAME_DELTA);
        previousTime = timestamp;
        accumulator += delta;

        let steps = 0;
        while (accumulator >= STEP && steps < MAX_CATCHUP_STEPS) {
            onUpdate(STEP);
            accumulator -= STEP;
            steps += 1;
        }

        if (steps >= MAX_CATCHUP_STEPS && accumulator >= STEP) {
            accumulator = 0;
        }

        onRender(accumulator / STEP);
        rafId = requestAnimationFrame(frame);
    }

    return {
        start() {
            if (running) return;
            running = true;
            previousTime = 0;
            accumulator = 0;
            rafId = requestAnimationFrame(frame);
        },
        stop() {
            running = false;
            if (rafId !== null) {
                cancelAnimationFrame(rafId);
                rafId = null;
            }
            previousTime = 0;
            accumulator = 0;
        },
        resetTiming() {
            previousTime = 0;
            accumulator = 0;
        }
    };
}
