export class GameAudio {
    constructor() {
        this.ctx = null;
        this.buffers = new Map();
        this.bgmSource = null;
        this.bgmGain = null;
        this.masterGain = null;
        this.sfxGain = null;
        this.unlocked = false;
    }

    async init() {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.85;
        this.masterGain.connect(this.ctx.destination);

        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = 1;
        this.sfxGain.connect(this.masterGain);

        this.bgmGain = this.ctx.createGain();
        this.bgmGain.gain.value = 0.35;
        this.bgmGain.connect(this.masterGain);
    }

    async unlock() {
        if (!this.ctx) await this.init();
        if (this.ctx.state === 'suspended') await this.ctx.resume();
        this.unlocked = true;
    }

    async load(key, url) {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`Audio load failed: ${url}`);
        const buf = await this.ctx.decodeAudioData(await res.arrayBuffer());
        this.buffers.set(key, buf);
    }

    playSFX(key, volume = 1) {
        if (!this.unlocked || !this.buffers.has(key)) return;
        const src = this.ctx.createBufferSource();
        src.buffer = this.buffers.get(key);
        const gain = this.ctx.createGain();
        gain.gain.value = volume;
        src.connect(gain);
        gain.connect(this.sfxGain);
        src.start(0);
    }

    playBGM(key) {
        if (!this.unlocked || !this.buffers.has(key)) return;
        this.stopBGM();
        const src = this.ctx.createBufferSource();
        src.buffer = this.buffers.get(key);
        src.loop = true;
        src.connect(this.bgmGain);
        src.start(0);
        this.bgmSource = src;
    }

    stopBGM() {
        if (this.bgmSource) {
            try { this.bgmSource.stop(); } catch (_) { /* already stopped */ }
            this.bgmSource = null;
        }
    }
}
