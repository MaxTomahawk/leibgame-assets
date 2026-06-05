/**
 * Scans raw_assets/, assets/, and sounds/ to build assets/manifest.json.
 *
 * Naming convention for raw_assets/*.glb:
 *   {category}_{name}.glb  — e.g. player_leib.glb, npc_ronnie.glb, prop_coin.glb
 *
 * Legacy unprefixed names (katinka.glb, coin.glb) are mapped via LEGACY_CATEGORIES.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const RAW_DIR = path.join(ROOT, 'raw_assets');
const ASSETS_DIR = path.join(ROOT, 'assets');
const MANIFEST_PATH = path.join(ASSETS_DIR, 'manifest.json');

const TIERS = ['ultra', 'high', 'medium', 'low'];
const VALID_CATEGORIES = ['player', 'npc', 'enemy', 'prop', 'texture', 'misc'];

const LEGACY_CATEGORIES = {
    katinka: 'player',
    leib: 'player',
    marco: 'player',
    weissman: 'player',
    medieval_luuk: 'player',
    option2: 'player',
    ronnie: 'npc',
    enemy: 'enemy',
    coin: 'prop',
};

const PLAYER_META = {
    katinka: { displayName: 'Katinka', gender: 'F', selectable: true },
    leib: { displayName: 'Leib', gender: 'M', selectable: true, default: true },
    marco: { displayName: 'Marco', gender: 'M', selectable: true },
    weissman: { displayName: 'Weissman', gender: 'M', selectable: false },
    medieval_luuk: { displayName: 'Medieval Luuk', gender: 'M', selectable: false },
    option2: { displayName: 'Option 2', gender: 'M', selectable: false },
};

const NPC_META = {
    ronnie: { displayName: 'Ronnie' },
};

const PROP_META = {
    coin: { displayName: 'Coin', kind: 'collectible' },
};

const ENEMY_META = {
    enemy: { displayName: 'Enemy', kind: 'walker' },
};

const TEXTURE_META = {
    fire: { displayName: 'Fire', usage: 'projectile' },
    hava: { displayName: 'Hava', usage: 'platform' },
    enemy: { displayName: 'Enemy', usage: 'ui' },
    image: { displayName: 'Screenshot', usage: 'marketing' },
    image2: { displayName: 'Screenshot 2', usage: 'marketing' },
};

const SOUND_META = {
    'effects/male_jump.wav': { key: 'jump', gender: 'M' },
    'effects/female_jump.wav': { key: 'jump_female', gender: 'F' },
    'effects/coin.wav': { key: 'coin' },
    'effects/hava.wav': { key: 'hava' },
    'effects/spit.wav': { key: 'shoot' },
    'effects/fail.wav': { key: 'fail' },
    'effects/win.wav': { key: 'win' },
    'soundtrack/hava_leib.mp3': { key: 'bgm', loop: true },
};

function parseModelName(filename) {
    const base = filename.replace('.glb', '');
    const tierMatch = base.match(/^(.+)_(ultra|high|medium|low)$/);
    const nameWithoutTier = tierMatch ? tierMatch[1] : base;

    const prefixMatch = nameWithoutTier.match(/^(player|npc|enemy|prop|misc)_(.+)$/);
    if (prefixMatch) {
        return { id: prefixMatch[2], category: prefixMatch[1], prefixed: true };
    }

    const category = LEGACY_CATEGORIES[nameWithoutTier] || 'misc';
    return { id: nameWithoutTier, category, prefixed: false };
}

function scanModels() {
    const models = new Map();

    const sources = [];
    if (fs.existsSync(RAW_DIR)) {
        sources.push(...fs.readdirSync(RAW_DIR).filter(f => f.endsWith('.glb')).map(f => path.join(RAW_DIR, f)));
    }
    if (fs.existsSync(ASSETS_DIR)) {
        sources.push(...fs.readdirSync(ASSETS_DIR).filter(f => f.endsWith('.glb')).map(f => path.join(ASSETS_DIR, f)));
    }

    for (const filePath of sources) {
        const filename = path.basename(filePath);
        const { id, category, prefixed } = parseModelName(filename);
        if (!models.has(id)) {
            models.set(id, { id, category, prefixed, tiers: new Set(), fileBase: prefixed ? `${category}_${id}` : id });
        }
        const entry = models.get(id);

        const tierMatch = filename.match(/_(ultra|high|medium|low)\.glb$/);
        if (tierMatch) entry.tiers.add(tierMatch[1]);
    }

    return [...models.values()].map(m => {
        const meta = { ...(PLAYER_META[m.id] || {}), ...(NPC_META[m.id] || {}), ...(PROP_META[m.id] || {}), ...(ENEMY_META[m.id] || {}) };
        return {
            id: m.id,
            category: m.category,
            fileBase: m.fileBase,
            prefixed: m.prefixed,
            tiers: TIERS.filter(t => m.tiers.has(t)),
            ...meta,
        };
    });
}

function scanTextures() {
    if (!fs.existsSync(ASSETS_DIR)) return [];
    return fs.readdirSync(ASSETS_DIR)
        .filter(f => f.endsWith('.png'))
        .map(f => {
            const id = f.replace('.png', '');
            const prefixMatch = id.match(/^(texture)_(.+)$/);
            const resolvedId = prefixMatch ? prefixMatch[2] : id;
            const category = prefixMatch ? 'texture' : (TEXTURE_META[id] ? 'texture' : 'misc');
            return {
                id: resolvedId,
                category,
                file: f,
                ...(TEXTURE_META[resolvedId] || TEXTURE_META[id] || {}),
            };
        });
}

function scanSounds() {
    const soundsDir = path.join(ASSETS_DIR, 'sounds');
    if (!fs.existsSync(soundsDir)) return [];

    const results = [];
    function walk(dir, rel = '') {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            const relPath = rel ? `${rel}/${entry.name}` : entry.name;
            if (entry.isDirectory()) {
                walk(path.join(dir, entry.name), relPath);
            } else if (/\.(wav|mp3|ogg)$/i.test(entry.name)) {
                const meta = SOUND_META[relPath] || {};
                const prefixMatch = entry.name.match(/^(sound)_(.+)\.(wav|mp3|ogg)$/i);
                results.push({
                    id: meta.key || (prefixMatch ? prefixMatch[2] : entry.name.replace(/\.[^.]+$/, '')),
                    category: 'sound',
                    file: `sounds/${relPath}`,
                    ...meta,
                });
            }
        }
    }
    walk(soundsDir);
    return results;
}

function buildManifest() {
    const models = scanModels();
    const textures = scanTextures();
    const sounds = scanSounds();

    return {
        version: 1,
        generatedAt: new Date().toISOString(),
        baseUrl: 'https://MaxTomahawk.github.io/leibgame-assets/assets/',
        namingConvention: {
            models: '{category}_{name}.glb in raw_assets/ — categories: player, npc, enemy, prop, misc',
            textures: 'texture_{name}.png (optional prefix)',
            sounds: 'sound_{name}.wav or place in sounds/effects|soundtrack/',
        },
        categories: VALID_CATEGORIES,
        models,
        textures,
        sounds,
    };
}

const manifest = buildManifest();
if (!fs.existsSync(ASSETS_DIR)) fs.mkdirSync(ASSETS_DIR, { recursive: true });
fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));
console.log(`✅ manifest.json written (${manifest.models.length} models, ${manifest.textures.length} textures, ${manifest.sounds.length} sounds)`);
