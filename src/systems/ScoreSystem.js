export class ScoreSystem {
  constructor() {
    this.score = 0;
    this.coins = 0;
    this._distanceAccum = 0;
  }

  reset() {
    this.score = 0;
    this.coins = 0;
    this._distanceAccum = 0;
  }

  addCoin() {
    this.coins++;
    this.score += 10;
  }

  addCorrectWord() {
    this.score += 50;
  }

  addDistance(dist) {
    this._distanceAccum += dist;
    // Add 1 point per unit traveled
    while (this._distanceAccum >= 1) {
      this.score += 1;
      this._distanceAccum -= 1;
    }
  }
}
