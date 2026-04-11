import { Game } from './core/Game.js';
import './styles.css';

// Initialize game
const canvas = document.getElementById('game-canvas');
const game = new Game(canvas);

// Wait for DB verses and 3D assets before showing start screen
game.init().then(() => {
  game.uiManager.showStartScreen();
});
