import fs from 'fs';
import path from 'path';

const ASSETS_DIR = path.resolve('assets');
const MANIFEST_PATH = path.join(ASSETS_DIR, 'asset-manifest.json');
const QUALITY_TIERS = ['ultra', 'high', 'medium', 'low'];

const MODEL_PURPOSE_PREFIXES = {
    player: 'player_',
    npc: 'npc_',
    enemy: 'enemy_',
    collectible: 'collectible_'
};

const DISPLAY_NAMES = {
    player_leib: 'Leib',
    player_katinka: 'Katinka',
    player_marco: 'Marco',
    player_weissman: 'Weissman',
    npc_ronnie: 'Ronnie',
    npc_medieval_luuk: 'Medieval Luuk',
    npc_option2: 'Option 2',
    enemy_cloud_imp: 'Cloud Imp',
    collectible_coin: 'Coin'
};

const EXTRA_METADATA = {
    player_katinka: { gender: 'F' }
};

function main() {
    if (!fs.existsSync(ASSETS_DIR)) {
        throw new Error(`Assets directory does not exist: ${ASSETS_DIR}`);
    }

    const files = fs.readdirSync(ASSETS_DIR, { recursive: true })
        .map(file => String(file).replaceAll(path.sep, '/'))
        .filter(file => !file.startsWith('asset-manifest'));

    const manifest = {
        version: 1,
        baseUrl: 'https://MaxTomahawk.github.io/leibgame-assets/assets/',
        generatedAt: new Date().toISOString(),
        naming: {
            modelPattern: '<purpose>_<name>_<quality>.glb',
            purposes: Object.keys(MODEL_PURPOSE_PREFIXES),
            qualityTiers: QUALITY_TIERS
        },
        purposes: {
            player: [],
            npc: [],
            enemy: [],
            collectible: [],
            texture: buildTextureAssets(files),
            audio: buildAudioAssets(files)
        }
    };

    const modelGroups = groupModelFiles(files);
    for (const [assetId, group] of Object.entries(modelGroups)) {
        const purpose = inferPurpose(assetId);
        if (!purpose) continue;

        manifest.purposes[purpose].push({
            id: assetId,
            type: 'model',
            displayName: DISPLAY_NAMES[assetId] || toTitle(assetId.replace(`${purpose}_`, '')),
            scale: 1,
            files: group,
            ...(EXTRA_METADATA[assetId] || {})
        });
    }

    for (const assets of Object.values(manifest.purposes)) {
        assets.sort((a, b) => a.id.localeCompare(b.id));
    }

    fs.writeFileSync(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`);
    console.log(`Wrote ${MANIFEST_PATH}`);
}

function groupModelFiles(files) {
    const groups = {};

    for (const file of files) {
        if (!file.endsWith('.glb')) continue;

        const base = path.posix.basename(file, '.glb');
        const quality = QUALITY_TIERS.find(tier => base.endsWith(`_${tier}`));
        if (!quality) continue;

        const assetId = base.slice(0, -(`_${quality}`).length);
        groups[assetId] ||= {};
        groups[assetId][quality] = file;
    }

    return groups;
}

function inferPurpose(assetId) {
    return Object.entries(MODEL_PURPOSE_PREFIXES)
        .find(([, prefix]) => assetId.startsWith(prefix))?.[0] || null;
}

function buildTextureAssets(files) {
    const textureFiles = files.filter(file => /\.(png|jpg|jpeg|webp)$/i.test(file));
    const assets = [];

    if (textureFiles.includes('hava.png')) {
        assets.push({ id: 'texture_cloud_tile', type: 'texture', displayName: 'Cloud Tile', files: { default: 'hava.png' } });
    }

    if (textureFiles.includes('fire.png')) {
        assets.push({ id: 'texture_fireball', type: 'texture', displayName: 'Fireball', files: { default: 'fire.png' } });
    }

    return assets;
}

function buildAudioAssets(files) {
    const audio = [];
    const definitions = [
        ['audio_music_hava_leib', 'Hava Leib', 'music', 'sounds/soundtrack/hava_leib.mp3'],
        ['audio_sfx_coin', 'Coin', 'sfx', 'sounds/effects/coin.wav'],
        ['audio_sfx_fail', 'Fail', 'sfx', 'sounds/effects/fail.wav'],
        ['audio_sfx_hava', 'Hava', 'sfx', 'sounds/effects/hava.wav'],
        ['audio_sfx_jump_female', 'Female Jump', 'sfx', 'sounds/effects/female_jump.wav'],
        ['audio_sfx_jump_male', 'Male Jump', 'sfx', 'sounds/effects/male_jump.wav'],
        ['audio_sfx_shoot', 'Spit', 'sfx', 'sounds/effects/spit.wav'],
        ['audio_sfx_win', 'Win', 'sfx', 'sounds/effects/win.wav']
    ];

    for (const [id, displayName, channel, file] of definitions) {
        if (files.includes(file)) {
            audio.push({ id, type: 'audio', channel, displayName, files: { default: file } });
        }
    }

    return audio;
}

function toTitle(value) {
    return value
        .split('_')
        .map(part => part.charAt(0).toUpperCase() + part.slice(1))
        .join(' ');
}

main();
