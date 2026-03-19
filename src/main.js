import { Game } from './core/Game.js';
import './styles.css';

// Initialize game
const canvas = document.getElementById('game-canvas');
const game = new Game(canvas);

// Wait for DB verses before showing start screen
game.initDB().then(() => {
  game.uiManager.showStartScreen();
});
