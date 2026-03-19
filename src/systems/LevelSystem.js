import { levels } from '../data/levels.js';
import { fetchActiveVerses } from '../supabase/leaderboard.js';

export class LevelSystem {
  constructor() {
    this.levels = levels;
    this.currentLevelIndex = 0;
  }

  async initFromDB() {
    const verses = await fetchActiveVerses();
    if (verses && verses.length > 0) {
      this.levels = verses;
    }
  }

  reset() {
    this.currentLevelIndex = 0;
  }

  getCurrentLevel() {
    if (this.currentLevelIndex >= this.levels.length) {
      return this.levels[this.levels.length - 1]; // Stay on last level
    }
    return this.levels[this.currentLevelIndex];
  }

  /**
   * Advance to next level after correct word is collected.
   * Returns true if advanced, false if already at max.
   */
  advance() {
    if (this.currentLevelIndex < this.levels.length - 1) {
      this.currentLevelIndex++;
      return true;
    }
    return false;
  }

  isComplete() {
    return this.currentLevelIndex >= this.levels.length - 1;
  }
}
