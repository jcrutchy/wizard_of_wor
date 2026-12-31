import { ENEMY_SPECS, ENEMY_TYPES, FRIENDLY_FIRE_BONUS } from "./config.js";

const HIGH_SCORE_KEY = "wizard_of_wor_highscores_v1";
const SETTINGS_KEY = "wizard_of_wor_settings_v1";
const MAX_ENTRIES = 8;

const DEFAULT_HIGH_SCORES = Object.freeze({
    classic: [],
    enhanced: []
});

export function awardEnemyScore(player, enemyType, doubleScoreActive, ruleset) {
    const spec = ENEMY_SPECS[enemyType];
    if (!spec) return { points: 0, extraLife: false, grantsDoubleScore: false };

    const multiplier = doubleScoreActive ? 2 : 1;
    const points = spec.score * multiplier;
    player.score += points;

    const extraLife = checkExtraLife(player, ruleset);
    const grantsDoubleScore =
        enemyType === ENEMY_TYPES.WORLUK || enemyType === ENEMY_TYPES.WIZARD;

    return { points, extraLife, grantsDoubleScore };
}

export function awardFriendlyFireScore(player, ruleset) {
    player.score += FRIENDLY_FIRE_BONUS;
    const extraLife = checkExtraLife(player, ruleset);
    return { points: FRIENDLY_FIRE_BONUS, extraLife };
}

function checkExtraLife(player, ruleset) {
    const thresholds = ruleset.extraLifeThresholds || [];
    if (player.nextExtraLifeIdx < thresholds.length) {
        if (player.score >= thresholds[player.nextExtraLifeIdx]) {
            player.nextExtraLifeIdx += 1;
            player.lives += 1;
            return true;
        }
    }
    return false;
}

export function loadHighScores() {
    try {
        const raw = localStorage.getItem(HIGH_SCORE_KEY);
        if (!raw) return { classic: [], enhanced: [] };
        const parsed = JSON.parse(raw);
        return {
            classic: sanitizeScoreArray(parsed?.classic),
            enhanced: sanitizeScoreArray(parsed?.enhanced)
        };
    } catch {
        return { ...DEFAULT_HIGH_SCORES, classic: [], enhanced: [] };
    }
}

export function recordHighScore(rulesetId, entry) {
    const mode = rulesetId === "enhanced" ? "enhanced" : "classic";
    const board = loadHighScores();
    board[mode].push({
        score: Math.max(0, Math.floor(Number(entry.score) || 0)),
        stage: Math.max(1, Math.floor(Number(entry.stage) || 1)),
        players: entry.players === 2 ? 2 : 1,
        label: String(entry.label || "WORRIOR").slice(0, 12),
        date: new Date().toISOString().slice(0, 10)
    });
    board[mode].sort((a, b) => b.score - a.score);
    board[mode] = board[mode].slice(0, MAX_ENTRIES);

    try {
        localStorage.setItem(HIGH_SCORE_KEY, JSON.stringify(board));
    } catch {
        // Gracefully ignore unavailable/quota-exceeded localStorage.
    }
    return board;
}

export function clearHighScores(rulesetId) {
    const mode = rulesetId === "enhanced" ? "enhanced" : "classic";
    const board = loadHighScores();
    board[mode] = [];
    try {
        localStorage.setItem(HIGH_SCORE_KEY, JSON.stringify(board));
    } catch {
        // Ignore storage error.
    }
    return board;
}

export function getTopScore(rulesetId) {
    const mode = rulesetId === "enhanced" ? "enhanced" : "classic";
    const board = loadHighScores();
    return board[mode][0]?.score || 0;
}

export function loadPersistedSettings(defaults) {
    try {
        const raw = localStorage.getItem(SETTINGS_KEY);
        if (!raw) return { ...defaults };
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object") return { ...defaults };
        return {
            ...defaults,
            themeId: typeof parsed.themeId === "string" ? parsed.themeId : defaults.themeId,
            rulesetId: parsed.rulesetId === "enhanced" ? "enhanced" : "classic",
            mazeMode: parsed.mazeMode === "random" ? "random" : "classic",
            startingLives: [3, 5, 7].includes(parsed.startingLives)
                ? parsed.startingLives
                : defaults.startingLives,
            friendlyFire:
                typeof parsed.friendlyFire === "boolean"
                    ? parsed.friendlyFire
                    : defaults.friendlyFire,
            audioProfile: parsed.audioProfile === "enhanced" ? "enhanced" : "classic",
            masterVol: clampNum(parsed.masterVol, 0, 1, defaults.masterVol),
            sfxVol: clampNum(parsed.sfxVol, 0, 1, defaults.sfxVol),
            musicVol: clampNum(parsed.musicVol, 0, 1, defaults.musicVol),
            muted: Boolean(parsed.muted),
            p1FireCode:
                typeof parsed.p1FireCode === "string" ? parsed.p1FireCode : defaults.p1FireCode,
            p2FireCode:
                typeof parsed.p2FireCode === "string" ? parsed.p2FireCode : defaults.p2FireCode
        };
    } catch {
        return { ...defaults };
    }
}

export function savePersistedSettings(settings) {
    try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
        // Gracefully ignore unavailable localStorage.
    }
}

function sanitizeScoreArray(arr) {
    if (!Array.isArray(arr)) return [];
    return arr
        .filter((e) => e && typeof e.score === "number" && Number.isFinite(e.score))
        .slice(0, MAX_ENTRIES)
        .map((e) => ({
            score: Math.max(0, Math.floor(e.score)),
            stage: Math.max(1, Math.floor(Number(e.stage) || 1)),
            players: e.players === 2 ? 2 : 1,
            label: String(e.label || "WORRIOR").slice(0, 12),
            date: String(e.date || "")
        }));
}

function clampNum(val, min, max, fallback) {
    if (typeof val !== "number" || !Number.isFinite(val)) return fallback;
    return Math.max(min, Math.min(max, val));
}
