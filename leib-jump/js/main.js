import { LeibJumpGame } from './game.js';
import { DIFFICULTY, CHARACTERS } from './constants.js';

const canvas = document.getElementById('game-canvas');
const ui = {
    menu: document.getElementById('menu-screen'),
    hud: document.getElementById('hud'),
    overlay: document.getElementById('overlay-screen'),
    overlayTitle: document.getElementById('overlay-title'),
    overlayBody: document.getElementById('overlay-body'),
    overlayBtn: document.getElementById('overlay-btn'),
    status: document.getElementById('load-status'),
    coinEl: document.getElementById('hud-coins'),
    starEl: document.getElementById('hud-stars'),
    levelEl: document.getElementById('hud-level'),
    multEl: document.getElementById('hud-mult'),

    setStatus(text) { this.status.textContent = text; },
    showMenu() { this.menu.classList.remove('hidden'); },
    hideMenus() {
        this.menu.classList.add('hidden');
        this.overlay.classList.add('hidden');
    },
    showHUD() { this.hud.classList.remove('hidden'); },
    updateHUD(score, level, cfg) {
        this.coinEl.textContent = score.coins;
        this.starEl.textContent = score.stars;
        this.levelEl.textContent = level;
        this.multEl.textContent = `×${cfg.coinMultiplier}`;
    },
    showGameOver(won, score) {
        this.overlay.classList.remove('hidden');
        this.overlayTitle.textContent = won ? 'You win!' : 'Leib down!';
        this.overlayBody.textContent = `Coins: ${score.coins} · Stars: ${score.stars}`;
        this.overlayBtn.textContent = 'Try again';
        this.overlayBtn.onclick = () => game.startGame();
    },
    showLevelComplete(score, level) {
        this.overlay.classList.remove('hidden');
        this.overlayTitle.textContent = `World ${level} clear!`;
        this.overlayBody.textContent = `Coins: ${score.coins} · Stars: ${score.stars}`;
        this.overlayBtn.textContent = 'Next level →';
        this.overlayBtn.onclick = () => game.continueAfterWin();
    },
};

const game = new LeibJumpGame(canvas, ui);

document.querySelectorAll('[data-difficulty]').forEach((btn) => {
    btn.addEventListener('click', () => game.setDifficulty(btn.dataset.difficulty));
});

document.querySelectorAll('[data-character]').forEach((btn) => {
    btn.addEventListener('click', () => game.setCharacter(btn.dataset.character));
});

document.getElementById('start-btn').addEventListener('click', () => game.startGame());

game.setDifficulty('normal');
game.setCharacter('leib');
game.boot();
