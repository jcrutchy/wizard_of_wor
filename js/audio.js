/**
 * Programmatic Web Audio API synthesizer.
 * Supports Classic SID-inspired synthesis and Enhanced stereo synthesis.
 */
export function createAudioEngine(initialSettings = {}) {
    let ctx = null;
    let masterGain = null;
    let sfxGain = null;
    let musicGain = null;
    let noiseBuffer = null;

    const settings = {
        profile: initialSettings.audioProfile || "classic",
        masterVol: initialSettings.masterVol ?? 0.8,
        sfxVol: initialSettings.sfxVol ?? 0.85,
        musicVol: initialSettings.musicVol ?? 0.6,
        muted: Boolean(initialSettings.muted)
    };

    function ensureContext() {
        if (typeof window === "undefined") return false;
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return false;

        if (!ctx) {
            ctx = new AudioCtx();
            masterGain = ctx.createGain();
            sfxGain = ctx.createGain();
            musicGain = ctx.createGain();

            sfxGain.connect(masterGain);
            musicGain.connect(masterGain);
            masterGain.connect(ctx.destination);

            noiseBuffer = buildNoiseBuffer(ctx);
            applyGains();
        }

        if (ctx.state === "suspended") {
            ctx.resume().catch(() => {});
        }
        return true;
    }

    function buildNoiseBuffer(audioCtx) {
        const length = audioCtx.sampleRate;
        const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
        const data = buffer.getChannelData(0);
        // 15-bit LFSR-like stepped noise for authentic 8-bit crunch.
        let lfsr = 0x7fff;
        for (let i = 0; i < length; i++) {
            const bit = ((lfsr >> 0) ^ (lfsr >> 1)) & 1;
            lfsr = (lfsr >> 1) | (bit << 14);
            data[i] = (lfsr / 32768) * 2 - 1;
        }
        return buffer;
    }

    function applyGains() {
        if (!ctx || !masterGain) return;
        const now = ctx.currentTime;
        masterGain.gain.setValueAtTime(settings.muted ? 0 : settings.masterVol, now);
        sfxGain.gain.setValueAtTime(settings.sfxVol, now);
        musicGain.gain.setValueAtTime(settings.musicVol, now);
    }

    function connectWithPan(node, targetBus, panValue = 0) {
        if (settings.profile === "enhanced" && typeof ctx.createStereoPanner === "function") {
            const panner = ctx.createStereoPanner();
            panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, panValue)), ctx.currentTime);
            node.connect(panner);
            panner.connect(targetBus);
        } else {
            node.connect(targetBus);
        }
    }

    function playTone({
        freqStart,
        freqEnd = freqStart,
        duration = 0.12,
        wave = "square",
        gainPeak = 0.25,
        bus = "sfx",
        delay = 0,
        pan = 0
    }) {
        if (!ensureContext()) return;
        const t0 = ctx.currentTime + delay;
        const osc = ctx.createOscillator();
        const env = ctx.createGain();

        osc.type = wave;
        osc.frequency.setValueAtTime(Math.max(20, freqStart), t0);
        if (freqEnd !== freqStart) {
            osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + duration);
        }

        env.gain.setValueAtTime(0.0001, t0);
        env.gain.linearRampToValueAtTime(gainPeak, t0 + 0.008);
        env.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

        osc.connect(env);
        connectWithPan(env, bus === "music" ? musicGain : sfxGain, pan);

        osc.start(t0);
        osc.stop(t0 + duration + 0.02);
    }

    function playNoiseBurst({ duration = 0.25, filterFreq = 1200, gainPeak = 0.35, pan = 0 }) {
        if (!ensureContext() || !noiseBuffer) return;
        const t0 = ctx.currentTime;
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer;

        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(filterFreq, t0);
        filter.frequency.exponentialRampToValueAtTime(120, t0 + duration);

        const env = ctx.createGain();
        env.gain.setValueAtTime(gainPeak, t0);
        env.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

        src.connect(filter);
        filter.connect(env);
        connectWithPan(env, sfxGain, pan);

        src.start(t0);
        src.stop(t0 + duration + 0.02);
    }

    return {
        unlock: ensureContext,

        updateSettings(next) {
            Object.assign(settings, next);
            applyGains();
        },

        getSettings: () => ({ ...settings }),

        playPlayerFire(pan = 0) {
            if (settings.profile === "classic") {
                playTone({ freqStart: 920, freqEnd: 210, duration: 0.11, wave: "square", gainPeak: 0.2, pan });
            } else {
                playTone({ freqStart: 1180, freqEnd: 180, duration: 0.13, wave: "sawtooth", gainPeak: 0.18, pan });
                playTone({ freqStart: 620, freqEnd: 140, duration: 0.09, wave: "triangle", gainPeak: 0.14, pan });
            }
        },

        playEnemyFire(pan = 0) {
            playTone({
                freqStart: 480,
                freqEnd: 130,
                duration: 0.12,
                wave: settings.profile === "classic" ? "sawtooth" : "square",
                gainPeak: 0.14,
                pan
            });
        },

        playEnemyDeath(pan = 0) {
            playNoiseBurst({ duration: 0.22, filterFreq: 1600, gainPeak: 0.28, pan });
            playTone({ freqStart: 360, freqEnd: 75, duration: 0.2, wave: "sawtooth", gainPeak: 0.16, pan });
        },

        playPlayerDeath(pan = 0) {
            playNoiseBurst({ duration: 0.45, filterFreq: 1100, gainPeak: 0.36, pan });
            playTone({ freqStart: 440, freqEnd: 55, duration: 0.48, wave: "sawtooth", gainPeak: 0.25, pan });
        },

        playWallHit(pan = 0) {
            playTone({ freqStart: 160, freqEnd: 90, duration: 0.04, wave: "triangle", gainPeak: 0.1, pan });
        },

        playDoorWarp(pan = 0) {
            playTone({ freqStart: 280, freqEnd: 780, duration: 0.14, wave: "square", gainPeak: 0.16, pan });
        },

        playWorlukAlert() {
            for (let i = 0; i < 4; i++) {
                playTone({
                    freqStart: i % 2 === 0 ? 660 : 880,
                    freqEnd: i % 2 === 0 ? 880 : 660,
                    duration: 0.09,
                    wave: "square",
                    gainPeak: 0.18,
                    delay: i * 0.09
                });
            }
        },

        playWizardAppear() {
            const notes = [220, 330, 440, 660, 523, 880];
            notes.forEach((f, idx) => {
                playTone({
                    freqStart: f,
                    freqEnd: f * 0.85,
                    duration: 0.08,
                    wave: "sawtooth",
                    gainPeak: 0.2,
                    delay: idx * 0.065
                });
            });
        },

        playStageIntro(isDoubleScore = false) {
            // Classic 5-note "Danger Ahead" cue; final note held longer on Double Score.
            const motif = [146.8, 164.8, 174.6, 164.8, 130.8];
            motif.forEach((f, idx) => {
                const isLast = idx === motif.length - 1;
                playTone({
                    freqStart: f,
                    duration: isLast ? (isDoubleScore ? 0.65 : 0.34) : 0.16,
                    wave: settings.profile === "classic" ? "square" : "sawtooth",
                    gainPeak: 0.2,
                    bus: "music",
                    delay: idx * 0.18
                });
            });
        },

        playStageClear() {
            [261.6, 329.6, 392.0, 523.2].forEach((f, idx) => {
                playTone({
                    freqStart: f,
                    duration: 0.14,
                    wave: "triangle",
                    gainPeak: 0.22,
                    bus: "music",
                    delay: idx * 0.11
                });
            });
        },

        playGameOver() {
            [293.7, 261.6, 220.0, 146.8].forEach((f, idx) => {
                playTone({
                    freqStart: f,
                    freqEnd: f * 0.92,
                    duration: 0.26,
                    wave: "sawtooth",
                    gainPeak: 0.2,
                    bus: "music",
                    delay: idx * 0.22
                });
            });
        },

        playTempoPulse(remainingMonsters) {
            const freq = remainingMonsters <= 2 ? 110 : 82;
            playTone({
                freqStart: freq,
                freqEnd: 55,
                duration: 0.07,
                wave: "triangle",
                gainPeak: 0.14,
                bus: "music"
            });
        },

        playMenuBlip() {
            playTone({ freqStart: 580, freqEnd: 740, duration: 0.05, wave: "square", gainPeak: 0.12 });
        }
    };
}
