/** Shared physics tuned for NSMB-style jumps */
export const PHYSICS = {
    gravity: -34,
    jumpVelocity: 13,
    runSpeed: 7.5,
    maxFallSpeed: -22,
    coyoteTime: 0.1,
    jumpBuffer: 0.12,
    playerHalfWidth: 0.38,
    playerHeight: 1.55,
    stompBounceVelocity: 9,
};

/** Asset root when serving the workspace with `python3 -m http.server` */
export const ASSET_BASE = '/assets/';

export const AUDIO_PATHS = {
    bgm: `${ASSET_BASE}sounds/soundtrack/hava_leib.mp3`,
    jump: `${ASSET_BASE}sounds/effects/male_jump.wav`,
    jump_female: `${ASSET_BASE}sounds/effects/female_jump.wav`,
    coin: `${ASSET_BASE}sounds/effects/coin.wav`,
    win: `${ASSET_BASE}sounds/effects/win.wav`,
    fail: `${ASSET_BASE}sounds/effects/fail.wav`,
    stomp: `${ASSET_BASE}sounds/effects/hava.wav`,
};

export const DIFFICULTY = {
    easy: {
        label: 'Easy',
        segments: 11,
        minPlatformWidth: 3.8,
        maxPlatformWidth: 6.2,
        minGap: 1.2,
        maxGap: 3.2,
        maxRise: 1.6,
        maxDrop: 2.4,
        enemyChance: 0.12,
        coinMultiplier: 1,
        starBonus: 0,
        skyTop: 0x5bc8ff,
        skyBottom: 0xb8ecff,
    },
    normal: {
        label: 'Normal',
        segments: 15,
        minPlatformWidth: 2.6,
        maxPlatformWidth: 4.8,
        minGap: 2.2,
        maxGap: 4.6,
        maxRise: 2.1,
        maxDrop: 3.2,
        enemyChance: 0.28,
        coinMultiplier: 1.5,
        starBonus: 1,
        skyTop: 0x4ab4f0,
        skyBottom: 0x9fdcff,
    },
    hard: {
        label: 'Hard',
        segments: 19,
        minPlatformWidth: 1.9,
        maxPlatformWidth: 3.4,
        minGap: 3.0,
        maxGap: 5.4,
        maxRise: 2.6,
        maxDrop: 3.8,
        enemyChance: 0.48,
        coinMultiplier: 2.5,
        starBonus: 3,
        skyTop: 0x358fd4,
        skyBottom: 0x7ec8f5,
    },
};

export const CHARACTERS = [
    { id: 'leib', label: 'Leib', model: 'leib_medium.glb', jumpSfx: 'jump' },
    { id: 'katinka', label: 'Katinka', model: 'katinka_medium.glb', jumpSfx: 'jump_female' },
    { id: 'marco', label: 'Marco', model: 'marco_medium.glb', jumpSfx: 'jump' },
];
