import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { PHYSICS, ASSET_BASE, AUDIO_PATHS, DIFFICULTY, CHARACTERS } from './constants.js';
import { generateLevel, validateLevel } from './level-generator.js';
import { GameAudio } from './audio.js';

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.6/');
const gltfLoader = new GLTFLoader();
gltfLoader.setDRACOLoader(dracoLoader);

function cleanClipName(name) {
    let n = name;
    if (n.includes('|')) n = n.split('|').pop();
    return n.split('.')[0];
}

class CharacterModel {
    constructor() {
        this.root = new THREE.Group();
        this.model = null;
        this.mixer = null;
        this.actions = {};
        this.current = '';
        this.facingRight = true;
    }

    async load(modelFile) {
        const url = `${ASSET_BASE}${modelFile}`;
        const gltf = await new Promise((resolve, reject) => {
            gltfLoader.load(url, resolve, undefined, reject);
        });

        this.model = gltf.scene;
        this.model.scale.set(0.9, 0.9, 0.9);
        this.model.position.set(0, -0.05, 0);
        this.root.add(this.model);
        this.setFacing(true);

        if (gltf.animations?.length) {
            this.mixer = new THREE.AnimationMixer(this.model);
            gltf.animations.forEach((clip) => {
                const name = cleanClipName(clip.name);
                const action = this.mixer.clipAction(clip);
                if (['jump_up', 'landing'].includes(name)) {
                    action.setLoop(THREE.LoopOnce);
                    action.clampWhenFinished = true;
                } else {
                    action.setLoop(THREE.LoopRepeat);
                }
                this.actions[name] = action;
            });
            this.play('idle', 0);
        }
        return this;
    }

    setFacing(right) {
        this.facingRight = right;
        if (!this.model) return;
        this.model.rotation.y = right ? -Math.PI / 2 : Math.PI / 2;
    }

    play(name, fade = 0.15) {
        const next = this.actions[name];
        if (!next || this.current === name) return;
        const prev = this.actions[this.current];
        if (prev) prev.fadeOut(fade);
        next.reset().fadeIn(fade).play();
        this.current = name;
    }

    updateAnim({ vx, vy, grounded, landingLock }) {
        if (landingLock) return;
        if (!grounded) {
            this.play(vy > 0.4 ? 'jump_up' : 'falling_idle', 0.08);
            return;
        }
        if (this.current === 'jump_up' || this.current === 'falling_idle') {
            this.play('landing', 0.05);
            return;
        }
        if (Math.abs(vx) > 0.5) {
            this.play(Math.abs(vx) > 5 ? 'run' : 'walk');
        } else {
            this.play('idle');
        }
    }

    update(dt) {
        if (this.mixer) this.mixer.update(dt);
    }
}

export class LeibJumpGame {
    constructor(canvas, ui) {
        this.canvas = canvas;
        this.ui = ui;
        this.audio = new GameAudio();
        this.scene = new THREE.Scene();
        this.clock = new THREE.Clock();
        this.keys = {};
        this.state = 'menu';
        this.difficulty = 'normal';
        this.character = CHARACTERS[0];
        this.levelIndex = 1;
        this.score = { coins: 0, stars: 0, totalCoins: 0 };
        this.landingTimer = 0;

        this.player = {
            x: 1, y: 2, vx: 0, vy: 0,
            grounded: false,
            coyote: 0,
            jumpBuffer: 0,
            dead: false,
            won: false,
        };

        this.level = null;
        this.platformMeshes = [];
        this.coinMeshes = [];
        this.enemyMeshes = [];
        this.goalMesh = null;
        this.characterModel = new CharacterModel();
        this.enemyTemplate = null;
        this.coinTemplate = null;

        this.initRenderer();
        this.initLights();
        this.canvas.setAttribute('tabindex', '0');
        this.canvas.addEventListener('click', () => this.canvas.focus());
        this.bindInput();
    }

    initRenderer() {
        const aspect = window.innerWidth / window.innerHeight;
        const viewH = 14;
        this.camera = new THREE.OrthographicCamera(
            -viewH * aspect / 2, viewH * aspect / 2,
            viewH / 2, -viewH / 2,
            0.1, 500
        );
        this.camera.position.set(0, 7, 40);
        this.camera.lookAt(0, 7, 0);

        this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: false });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.shadowMap.enabled = true;
    }

    initLights() {
        const amb = new THREE.AmbientLight(0xffffff, 0.65);
        this.scene.add(amb);
        const sun = new THREE.DirectionalLight(0xfff2cc, 1.1);
        sun.position.set(10, 20, 30);
        sun.castShadow = true;
        this.scene.add(sun);
    }

    bindInput() {
        window.addEventListener('keydown', (e) => {
            this.keys[e.code] = true;
            if (['ArrowUp', 'Space', 'KeyW'].includes(e.code)) e.preventDefault();
            if (this.state === 'playing') this.audio.unlock();
        });
        window.addEventListener('keyup', (e) => { this.keys[e.code] = false; });
        window.addEventListener('resize', () => this.onResize());
    }

    onResize() {
        const aspect = window.innerWidth / window.innerHeight;
        const viewH = 14;
        this.camera.left = -viewH * aspect / 2;
        this.camera.right = viewH * aspect / 2;
        this.camera.top = viewH / 2;
        this.camera.bottom = -viewH / 2;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }

    async preload() {
        await this.audio.init();
        const loads = Object.entries(AUDIO_PATHS).map(([k, u]) =>
            this.audio.load(k, u).catch((err) => console.warn('Audio skip', k, err))
        );
        await Promise.all(loads);

        await this.characterModel.load(this.character.model);
        this.scene.add(this.characterModel.root);

        this.enemyTemplate = await this.loadGLB('enemy_medium.glb');
        this.coinTemplate = await this.loadGLB('coin_medium.glb');
    }

    loadGLB(file) {
        return new Promise((resolve, reject) => {
            gltfLoader.load(`${ASSET_BASE}${file}`, resolve, undefined, reject);
        });
    }

    setDifficulty(key) {
        this.difficulty = key;
        document.querySelectorAll('[data-difficulty]').forEach((btn) => {
            btn.classList.toggle('selected', btn.dataset.difficulty === key);
        });
    }

    setCharacter(id) {
        this.character = CHARACTERS.find((c) => c.id === id) || CHARACTERS[0];
        document.querySelectorAll('[data-character]').forEach((btn) => {
            btn.classList.toggle('selected', btn.dataset.character === id);
        });
    }

    async startGame() {
        await this.audio.unlock();
        this.audio.playBGM('bgm');
        this.levelIndex = 1;
        this.score = { coins: 0, stars: 0, totalCoins: 0 };
        await this.loadCharacterModel();
        this.loadLevel();
        this.state = 'playing';
        this.ui.showHUD();
        this.ui.hideMenus();
        this.canvas.focus();
    }

    async loadCharacterModel() {
        this.scene.remove(this.characterModel.root);
        this.characterModel = new CharacterModel();
        await this.characterModel.load(this.character.model);
        this.scene.add(this.characterModel.root);
    }

    loadLevel() {
        this.clearLevel();
        const cfg = DIFFICULTY[this.difficulty];
        let level;
        do {
            level = generateLevel(this.difficulty, cfg, this.levelIndex);
        } while (!validateLevel(level));

        this.level = level;
        this.applySky(cfg);
        this.buildPlatforms(level.platforms);
        this.buildCoins(level.coins);
        this.buildEnemies(level.enemies);
        this.buildGoal(level.goalX, level.goalY);
        this.resetPlayer();
        this.ui.updateHUD(this.score, this.levelIndex, cfg);
    }

    applySky(cfg) {
        this.scene.background = new THREE.Color(cfg.skyBottom);
        this.scene.fog = new THREE.Fog(cfg.skyBottom, 30, 90);
    }

    clearLevel() {
        [...this.platformMeshes, ...this.coinMeshes, ...this.enemyMeshes].forEach((m) => {
            this.scene.remove(m);
            m.traverse?.((c) => {
                if (c.geometry) c.geometry.dispose();
                if (c.material) c.material.dispose?.();
            });
        });
        this.platformMeshes = [];
        this.coinMeshes = [];
        this.enemyMeshes = [];
        if (this.goalMesh) {
            this.scene.remove(this.goalMesh);
            this.goalMesh = null;
        }
    }

    buildPlatforms(platforms) {
        const grass = new THREE.MeshLambertMaterial({ color: 0x4caf50 });
        const dirt = new THREE.MeshLambertMaterial({ color: 0x8d5524 });
        const brick = new THREE.MeshLambertMaterial({ color: 0xc84c0c });

        platforms.forEach((p) => {
            const group = new THREE.Group();
            const body = new THREE.Mesh(new THREE.BoxGeometry(p.w, p.h, 2.2), p.type === 'goal' ? brick : grass);
            body.position.set(p.x + p.w / 2, p.y + p.h / 2, 0);
            body.castShadow = true;
            body.receiveShadow = true;
            group.add(body);

            const soil = new THREE.Mesh(new THREE.BoxGeometry(p.w, 0.35, 2.2), dirt);
            soil.position.set(p.x + p.w / 2, p.y + 0.15, 0);
            group.add(soil);

            group.userData.platform = p;
            this.scene.add(group);
            this.platformMeshes.push(group);
        });
    }

    buildCoins(coins) {
        coins.forEach((c, i) => {
            const group = new THREE.Group();
            if (this.coinTemplate) {
                const mesh = this.coinTemplate.scene.clone(true);
                mesh.scale.set(0.35, 0.35, 0.35);
                mesh.rotation.x = Math.PI / 2;
                group.add(mesh);
            } else {
                const fallback = new THREE.Mesh(
                    new THREE.CylinderGeometry(0.25, 0.25, 0.08, 16),
                    new THREE.MeshLambertMaterial({ color: 0xffd700 })
                );
                fallback.rotation.x = Math.PI / 2;
                group.add(fallback);
            }
            if (c.isStar) {
                const star = new THREE.Mesh(
                    new THREE.OctahedronGeometry(0.35, 0),
                    new THREE.MeshLambertMaterial({ color: 0xffff44, emissive: 0xaa8800 })
                );
                star.position.y = 0.2;
                group.add(star);
            }
            group.position.set(c.x, c.y, 0);
            group.userData.coin = { ...c, collected: false, index: i };
            this.scene.add(group);
            this.coinMeshes.push(group);
        });
    }

    buildEnemies(enemies) {
        enemies.forEach((e, i) => {
            const group = new THREE.Group();
            if (this.enemyTemplate) {
                const mesh = this.enemyTemplate.scene.clone(true);
                mesh.scale.set(0.55, 0.55, 0.55);
                mesh.rotation.y = -Math.PI / 2;
                group.add(mesh);
                if (this.enemyTemplate.animations?.length) {
                    const mixer = new THREE.AnimationMixer(mesh);
                    mixer.clipAction(this.enemyTemplate.animations[0]).play();
                    group.userData.mixer = mixer;
                }
            } else {
                group.add(new THREE.Mesh(
                    new THREE.BoxGeometry(0.8, 0.8, 0.8),
                    new THREE.MeshLambertMaterial({ color: 0xcc2222 })
                ));
            }
            group.position.set(e.x, e.y + 0.45, 0);
            group.userData.enemy = { ...e, index: i };
            this.scene.add(group);
            this.enemyMeshes.push(group);
        });
    }

    buildGoal(gx, gy) {
        const pole = new THREE.Mesh(
            new THREE.CylinderGeometry(0.08, 0.08, 3.5, 8),
            new THREE.MeshLambertMaterial({ color: 0xffffff })
        );
        pole.position.set(gx, gy + 1.75, 0);
        const flag = new THREE.Mesh(
            new THREE.PlaneGeometry(1.2, 0.8),
            new THREE.MeshLambertMaterial({ color: 0x22cc44, side: THREE.DoubleSide })
        );
        flag.position.set(gx + 0.6, gy + 3.1, 0);
        const base = new THREE.Mesh(
            new THREE.BoxGeometry(1.5, 0.3, 1),
            new THREE.MeshLambertMaterial({ color: 0x888888 })
        );
        base.position.set(gx, gy + 0.15, 0);
        this.goalMesh = new THREE.Group();
        this.goalMesh.add(pole, flag, base);
        this.goalMesh.userData.goal = { x: gx, y: gy };
        this.scene.add(this.goalMesh);
    }

    resetPlayer() {
        const start = this.level.platforms.find((p) => p.type === 'start') || this.level.platforms[0];
        this.player.x = start.x + 1;
        this.player.y = start.y + start.h + 0.1;
        this.player.vx = 0;
        this.player.vy = 0;
        this.player.grounded = false;
        this.player.dead = false;
        this.player.won = false;
        this.landingTimer = 0;
    }

    nextLevel() {
        this.levelIndex++;
        this.loadLevel();
    }

    updatePlayer(dt) {
        const p = this.player;
        const left = this.keys['ArrowLeft'] || this.keys['KeyA'];
        const right = this.keys['ArrowRight'] || this.keys['KeyD'];
        const jump = this.keys['ArrowUp'] || this.keys['Space'] || this.keys['KeyW'];

        if (left) p.vx = -PHYSICS.runSpeed;
        else if (right) p.vx = PHYSICS.runSpeed;
        else p.vx *= 0.72;

        if (jump) p.jumpBuffer = PHYSICS.jumpBuffer;
        if (p.grounded) p.coyote = PHYSICS.coyoteTime;
        else p.coyote = Math.max(0, p.coyote - dt);
        p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);

        if (p.jumpBuffer > 0 && p.coyote > 0) {
            p.vy = PHYSICS.jumpVelocity;
            p.grounded = false;
            p.coyote = 0;
            p.jumpBuffer = 0;
            this.audio.playSFX(this.character.jumpSfx, 0.9);
        }

        p.vy += PHYSICS.gravity * dt;
        if (p.vy < PHYSICS.maxFallSpeed) p.vy = PHYSICS.maxFallSpeed;

        const prevY = p.y;
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        p.grounded = false;
        this.resolvePlatformCollisions(prevY);

        if (p.y < -8) this.killPlayer();
        if (!p.dead && !p.won && this.level) {
            const g = this.goalMesh?.userData.goal;
            if (g && Math.abs(p.x - g.x) < 1.2 && p.y < g.y + 2.5 && p.y > g.y - 0.5) {
                this.winLevel();
            }
        }

        const facingRight = p.vx >= 0 ? (p.vx > 0.1 || this.characterModel.facingRight) : false;
        if (Math.abs(p.vx) > 0.15) this.characterModel.setFacing(facingRight);

        if (this.landingTimer > 0) {
            this.landingTimer -= dt;
        } else {
            this.characterModel.updateAnim({
                vx: p.vx, vy: p.vy, grounded: p.grounded,
                landingLock: this.landingTimer > 0,
            });
            if (this.characterModel.current === 'landing' && p.grounded) {
                this.landingTimer = 0.25;
            }
        }
    }

    resolvePlatformCollisions(prevY) {
        const p = this.player;
        const hw = PHYSICS.playerHalfWidth;
        const hh = PHYSICS.playerHeight;

        for (const group of this.platformMeshes) {
            const plat = group.userData.platform;
            const px = plat.x;
            const pw = plat.w;
            const top = plat.y + plat.h;
            const bottom = plat.y;

            const playerLeft = p.x - hw;
            const playerRight = p.x + hw;
            const playerBottom = p.y;
            const playerTop = p.y + hh;

            if (playerRight <= px || playerLeft >= px + pw) continue;

            const overlapX = Math.min(playerRight, px + pw) - Math.max(playerLeft, px);

            if (p.vy <= 0 && prevY + hh >= top - 0.05 && playerBottom <= top + 0.35) {
                p.y = top;
                p.vy = 0;
                p.grounded = true;
                continue;
            }

            if (p.vy > 0 && playerTop >= bottom && prevY + hh <= bottom + 0.1) {
                p.y = bottom - hh - 0.01;
                p.vy = 0;
                continue;
            }

            if (overlapX > 0.05) {
                if (p.vx > 0 && playerRight > px && playerLeft < px) {
                    p.x = px - hw - 0.01;
                    p.vx = 0;
                } else if (p.vx < 0 && playerLeft < px + pw && playerRight > px + pw) {
                    p.x = px + pw + hw + 0.01;
                    p.vx = 0;
                }
            }
        }
    }

    updateEnemies(dt) {
        const p = this.player;
        this.enemyMeshes.forEach((group) => {
            const e = group.userData.enemy;
            if (!e.alive) return;

            e.x += e.dir * 1.6 * dt;
            if (e.x <= e.patrolMin) { e.x = e.patrolMin; e.dir = 1; }
            if (e.x >= e.patrolMax) { e.x = e.patrolMax; e.dir = -1; }

            group.position.x = e.x;
            const mesh = group.children[0];
            if (mesh) mesh.rotation.y = e.dir > 0 ? -Math.PI / 2 : Math.PI / 2;
            if (group.userData.mixer) group.userData.mixer.update(dt);

            const dx = Math.abs(p.x - e.x);
            const dy = p.y - e.y;
            if (dx < 0.55 && dy > 0.4 && dy < 1.2 && p.vy < 0) {
                e.alive = false;
                group.visible = false;
                p.vy = PHYSICS.stompBounceVelocity;
                this.audio.playSFX('stomp', 0.8);
                this.score.coins += Math.round(DIFFICULTY[this.difficulty].coinMultiplier);
                this.ui.updateHUD(this.score, this.levelIndex, DIFFICULTY[this.difficulty]);
            } else if (dx < 0.5 && Math.abs(p.y + 0.8 - e.y) < 0.9 && !p.dead) {
                this.killPlayer();
            }
        });
    }

    updateCoins(dt) {
        const p = this.player;
        this.coinMeshes.forEach((group) => {
            const c = group.userData.coin;
            if (c.collected) return;
            group.rotation.y += dt * 3.5;
            const dx = p.x - c.x;
            const dy = p.y + 0.8 - c.y;
            if (Math.hypot(dx, dy) < 0.75) {
                c.collected = true;
                group.visible = false;
                this.audio.playSFX('coin', 0.85);
                if (c.isStar) {
                    this.score.stars += c.value;
                } else {
                    this.score.coins += c.value;
                }
                this.score.totalCoins += c.value;
                this.ui.updateHUD(this.score, this.levelIndex, DIFFICULTY[this.difficulty]);
            }
        });
    }

    killPlayer() {
        if (this.player.dead) return;
        this.player.dead = true;
        this.audio.playSFX('fail', 0.7);
        this.state = 'dead';
        this.ui.showGameOver(false, this.score);
    }

    winLevel() {
        if (this.player.won) return;
        this.player.won = true;
        this.audio.playSFX('win', 0.75);
        this.score.coins += Math.round(5 * DIFFICULTY[this.difficulty].coinMultiplier);
        this.state = 'levelComplete';
        this.ui.showLevelComplete(this.score, this.levelIndex);
    }

    continueAfterWin() {
        this.state = 'playing';
        this.ui.hideMenus();
        this.nextLevel();
    }

    updateCamera() {
        const targetX = this.player.x + 2;
        const targetY = 6;
        this.camera.position.x += (targetX - this.camera.position.x) * 0.12;
        this.camera.position.y += (targetY - this.camera.position.y) * 0.08;
        this.camera.lookAt(this.camera.position.x, this.camera.position.y, 0);
    }

    tick() {
        requestAnimationFrame(() => this.tick());
        const dt = Math.min(this.clock.getDelta(), 0.033);

        if (this.state === 'playing') {
            this.updatePlayer(dt);
            this.updateEnemies(dt);
            this.updateCoins(dt);
            this.updateCamera();
        }

        this.characterModel.root.position.set(this.player.x, this.player.y, 0);
        this.characterModel.update(dt);
        this.renderer.render(this.scene, this.camera);
    }

    async boot() {
        this.ui.setStatus('Loading assets…');
        try {
            await this.preload();
            this.ui.setStatus('');
            this.ui.showMenu();
        } catch (err) {
            console.error(err);
            this.ui.setStatus('Load failed — check console');
        }
        this.tick();
    }
}
