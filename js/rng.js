/**
 * Deterministic seedable PRNG (Mulberry32).
 * Enables reproducible enemy decisions, random mazes, and automated tests.
 */
export function createRng(seed = 0x574f5231) {
    let state = (seed >>> 0) || 1;

    function next() {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }

    function nextInt(minInclusive, maxExclusive) {
        return minInclusive + Math.floor(next() * (maxExclusive - minInclusive));
    }

    function pick(array) {
        return array[nextInt(0, array.length)];
    }

    return {
        next,
        nextInt,
        pick,
        getSeed: () => state
    };
}
