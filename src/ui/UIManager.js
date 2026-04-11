import { GameState } from '../core/Game.js';
import { submitScore, getLeaderboard, getPlayerRank } from '../supabase/leaderboard.js';

export class UIManager {
  constructor(game) {
    this.game = game;

    // Screen elements
    this.startScreen = document.getElementById('start-screen');
    this.hud = document.getElementById('hud');
    this.gameoverScreen = document.getElementById('gameover-screen');
    this.leaderboardScreen = document.getElementById('leaderboard-screen');
    this.introScreen = document.getElementById('intro-screen');
    this.endingScreen = document.getElementById('ending-screen');

    // HUD elements
    this.scoreValue = document.getElementById('hud-score-value');
    this.coinValue = document.getElementById('hud-coin-value');
    this.levelValue = document.getElementById('hud-level-value');
    this.verseRef = document.getElementById('hud-verse-ref');
    this.verseBlank = document.getElementById('hud-verse-blank');
    this.villainBarFill = document.getElementById('villain-bar-fill');
    this.boosterBarFill = document.getElementById('booster-bar-fill');

    // Game over elements
    this.finalScore = document.getElementById('final-score');
    this.finalLevel = document.getElementById('final-level');
    this.finalCoins = document.getElementById('final-coins');

    // Leaderboard elements
    this.leaderboardList = document.getElementById('leaderboard-list');
    this.playerRank = document.getElementById('player-rank');
    this.muteBtn = document.getElementById('mute-btn');

    this._previousScreen = null;

    this._initEvents();
  }

  _initEvents() {
    // Start button
    const startBtn = document.getElementById('start-btn');
    if (startBtn) {
      startBtn.addEventListener('click', () => {
        const nameInput = document.getElementById('player-name-input');
        this._pendingPlayerName = nameInput.value.trim() || 'Player';
        this._hideAllScreens();
        this._showScreen(this.introScreen);
      });
    }

    // Proceed (from Intro)
    const proceedBtn = document.getElementById('proceed-btn');
    if (proceedBtn) {
      proceedBtn.addEventListener('click', () => {
        this._hideAllScreens();
        this.game.startGame(this._pendingPlayerName);
      });
    }

    // Ending Exit button
    const endingExitBtn = document.getElementById('ending-exit-btn');
    if (endingExitBtn) {
      endingExitBtn.addEventListener('click', () => {
        this.game.audioManager.stopAllBGM();
        this._hideAllScreens();
        this.showStartScreen();
      });
    }

    // Restart button
    document.getElementById('restart-btn').addEventListener('click', () => {
      this._hideAllScreens();
      this.game.startGame(this.game.playerName);
    });

    // Submit score
    document.getElementById('submit-score-btn').addEventListener('click', async (e) => {
      const btn = e.target;
      btn.disabled = true;
      btn.textContent = '등록 중...';
      try {
        await submitScore(
          this.game.playerName,
          this.game.scoreSystem.score,
          this.game.levelSystem.currentLevelIndex + 1
        );
        btn.textContent = '등록 완료! ✓';
      } catch (err) {
        console.error('Score submit error:', err);
        btn.textContent = '등록 실패';
        btn.disabled = false;
      }
    });

    // Leaderboard buttons
    document.getElementById('leaderboard-btn-start').addEventListener('click', () => {
      this._previousScreen = 'start';
      this._showLeaderboard();
    });

    document.getElementById('leaderboard-btn-gameover').addEventListener('click', () => {
      this._previousScreen = 'gameover';
      this._showLeaderboard();
    });

    // Back from leaderboard
    document.getElementById('leaderboard-back-btn').addEventListener('click', () => {
      this._hideAllScreens();
      if (this._previousScreen === 'start') {
        this.showStartScreen();
      } else {
        this._showScreen(this.gameoverScreen);
      }
    });

    // Mute toggle
    if (this.muteBtn) {
      this.muteBtn.addEventListener('click', () => {
        const isMuted = this.game.audioManager.toggleMute();
        this.muteBtn.textContent = isMuted ? '🔇' : '🔊';
      });
    }
  }

  _hideAllScreens() {
    this.startScreen.classList.remove('active');
    this.hud.classList.remove('active');
    this.gameoverScreen.classList.remove('active');
    this.leaderboardScreen.classList.remove('active');
    this.introScreen.classList.remove('active');
    this.endingScreen.classList.remove('active');
  }

  _showScreen(screen) {
    screen.classList.add('active');
  }

  showStartScreen() {
    this._hideAllScreens();
    this._showScreen(this.startScreen);
  }

  showHUD() {
    this._hideAllScreens();
    this._showScreen(this.hud);
  }

  showGameOver(score, level, coins) {
    this._hideAllScreens();
    this.finalScore.textContent = score;
    this.finalLevel.textContent = level;
    this.finalCoins.textContent = coins;

    // Reset submit button
    const btn = document.getElementById('submit-score-btn');
    btn.disabled = false;
    btn.textContent = '점수 등록';

    this._showScreen(this.gameoverScreen);
  }

  showEndingScreen() {
    this._hideAllScreens();
    this._showScreen(this.endingScreen);
  }

  async autoSubmitScore(name, score, level) {
    console.log(`Auto-submitting score: ${score} for ${name}`);
    try {
      await submitScore(name, score, level);
      console.log('Score auto-submitted successfully!');
    } catch (err) {
      console.error('Score auto-submit error:', err);
    }
  }

  async _showLeaderboard() {
    this._hideAllScreens();
    this._showScreen(this.leaderboardScreen);
    this.leaderboardList.innerHTML = '<div style="text-align:center;color:rgba(255,255,255,0.5);">로딩 중...</div>';

    try {
      const scores = await getLeaderboard();
      this._renderLeaderboard(scores);

      // Show player rank
      if (this.game.playerName) {
        const rank = await getPlayerRank(this.game.playerName);
        this.playerRank.textContent = rank
          ? `내 순위: ${rank}위`
          : '';
      }
    } catch (err) {
      console.error('Leaderboard load error:', err);
      this.leaderboardList.innerHTML = '<div style="text-align:center;color:#ff6666;">Supabase 연결을 확인해 주세요</div>';
    }
  }

  _renderLeaderboard(scores) {
    if (!scores || scores.length === 0) {
      this.leaderboardList.innerHTML = '<div style="text-align:center;color:rgba(255,255,255,0.5);">아직 기록이 없습니다</div>';
      return;
    }

    this.leaderboardList.innerHTML = scores.map((s, i) => `
      <div class="lb-row">
        <span class="lb-rank">${i + 1}</span>
        <span class="lb-name">${this._escapeHtml(s.player_name)}</span>
        <span class="lb-score">${s.score}</span>
      </div>
    `).join('');
  }

  _escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  updateHUD(score, coins, level, villainDistRatio, boostCharge, isBoosting) {
    this.scoreValue.textContent = Math.floor(score);
    this.coinValue.textContent = coins;
    this.levelValue.textContent = level;
    this.villainBarFill.style.width = `${villainDistRatio * 100}%`;

    // Booster Bar Sync
    if (this.boosterBarFill) {
      const displayCharge = isBoosting ? (this.game.player.boostTimeRem / 3.0) : boostCharge;
      this.boosterBarFill.style.width = `${displayCharge * 100}%`;
      
      if (isBoosting) {
        this.boosterBarFill.classList.add('active');
      } else {
        this.boosterBarFill.classList.remove('active');
      }
    }
  }

  updateVerse(level) {
    if (!level) return;
    this.verseRef.textContent = level.verse;
    this.verseBlank.textContent = level.blank;
  }
}
