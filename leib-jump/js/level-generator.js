import { PHYSICS } from './constants.js';

function rand(min, max) {
    return min + Math.random() * (max - min);
}

function randInt(min, max) {
    return Math.floor(rand(min, max + 1));
}

/** Kinematic check: can the player run+jump from platform A to B? */
export function canReachPlatform(from, to, physics = PHYSICS) {
    const startX = from.x + from.w * 0.85;
    const endX = to.x + Math.min(to.w * 0.25, 0.6);
    const startY = from.y + from.h;
    const endY = to.y + to.h;

    const dx = endX - startX;
    const dy = endY - startY;

    if (dx <= 0.05) return true;

    const g = physics.gravity;
    const maxAirTime = (2 * physics.jumpVelocity) / Math.abs(g);
    const maxHorizontal = physics.runSpeed * maxAirTime;
    if (dx > maxHorizontal) return false;

    const t = dx / physics.runSpeed;
    if (t <= 0) return false;

    const v0Needed = (dy - 0.5 * g * t * t) / t;

    // Same height or downward: running jump or step-off
    if (dy <= 0.05) {
        return v0Needed <= physics.jumpVelocity;
    }

    return v0Needed >= -1.5 && v0Needed <= physics.jumpVelocity;
}

function makePlatform(x, y, w, h = 1, extra = {}) {
    return { x, y, w, h, ...extra };
}

/**
 * Build a main path of platforms guaranteed to be jumpable, then decorate.
 * @returns {{ platforms, coins, enemies, goalX, goalY, levelWidth, seed }}
 */
export function generateLevel(difficultyKey, difficultyConfig, levelIndex = 1) {
    const cfg = difficultyConfig;
    const platforms = [];
    const coins = [];
    const enemies = [];

    let current = makePlatform(0, 0, 5, 1, { type: 'start' });
    platforms.push(current);

    const path = [current];
    let attempts = 0;

    for (let i = 0; i < cfg.segments; i++) {
        let placed = false;
        for (let retry = 0; retry < 40 && !placed; retry++) {
            const gap = rand(cfg.minGap, cfg.maxGap);
            const rise = rand(-cfg.maxDrop, cfg.maxRise);
            const width = rand(cfg.minPlatformWidth, cfg.maxPlatformWidth);

            const nextX = current.x + current.w + gap;
            let nextY = Math.max(0, current.y + rise);
            const candidate = makePlatform(nextX, nextY, width, 1);

            if (canReachPlatform(current, candidate)) {
                current = candidate;
                platforms.push(current);
                path.push(current);
                placed = true;
            }
        }

        if (!placed) {
            const safe = makePlatform(
                current.x + current.w + cfg.minGap,
                Math.max(0, current.y),
                cfg.maxPlatformWidth,
                1
            );
            current = safe;
            platforms.push(current);
            path.push(current);
        }
        attempts++;
    }

    let goal = makePlatform(current.x + current.w + Math.max(cfg.minGap, 1.5), current.y, 5, 1, { type: 'goal' });
    if (!canReachPlatform(current, goal)) {
        goal = makePlatform(current.x + current.w + 1.2, current.y, 5.5, 1, { type: 'goal' });
    }
    platforms.push(goal);

    const levelWidth = goal.x + goal.w + 12;

    for (let p = 0; p < path.length; p++) {
        const plat = path[p];
        const coinCount = randInt(1, p === path.length - 1 ? 2 : 3);
        for (let c = 0; c < coinCount; c++) {
            const cx = plat.x + (c + 1) * (plat.w / (coinCount + 1));
            const cy = plat.y + plat.h + 0.55;
            const isBonus = difficultyKey === 'hard' && Math.random() < 0.35;
            coins.push({
                x: cx,
                y: cy,
                value: Math.round((isBonus ? 2 : 1) * cfg.coinMultiplier),
                bonus: isBonus,
            });
        }

        if (p > 0 && p < path.length - 1 && Math.random() < cfg.enemyChance && plat.w > 2.2) {
            enemies.push({
                x: plat.x + plat.w * 0.5,
                y: plat.y + plat.h,
                patrolMin: plat.x + 0.4,
                patrolMax: plat.x + plat.w - 0.4,
                dir: Math.random() < 0.5 ? -1 : 1,
                alive: true,
            });
        }
    }

    if (cfg.starBonus > 0) {
        const risky = path[Math.floor(path.length * 0.65)] || path[path.length - 2];
        coins.push({
            x: risky.x + risky.w * 0.5,
            y: risky.y + risky.h + 2.2,
            value: cfg.starBonus,
            bonus: true,
            isStar: true,
        });
    }

    for (let i = 0; i < 6; i++) {
        const decoX = rand(0, levelWidth - 4);
        const decoW = rand(2, 4);
        const decoY = rand(-1, 0);
        const overlapsPath = path.some((p) =>
            decoX < p.x + p.w + 0.5 && decoX + decoW > p.x - 0.5 && Math.abs(decoY - p.y) < 0.5
        );
        if (!overlapsPath) {
            platforms.push(makePlatform(decoX, decoY, decoW, 1, { decorative: true }));
        }
    }

    return {
        platforms,
        coins,
        enemies,
        goalX: goal.x + goal.w * 0.5,
        goalY: goal.y + goal.h,
        levelWidth,
        levelIndex,
        difficultyKey,
    };
}

export function validateLevel(level) {
    const main = level.platforms.filter((p) => !p.decorative);
    for (let i = 0; i < main.length - 1; i++) {
        if (!canReachPlatform(main[i], main[i + 1])) {
            return false;
        }
    }
    return true;
}
