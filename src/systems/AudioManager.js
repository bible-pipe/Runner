export class AudioManager {
  constructor() {
    this.isMuted = false;
    this.mainBGM = null;
    this.outroBGM = null;
    this.currentBGM = null;

    this.mainBgmPath = '/assets/sounds/title_bgm_run_for_the_light.mp3';
    this.outroBgmPath = '/assets/sounds/bgm_Rest_Outro.ogg';
    this.sfxPaths = {
      card_pick: '/assets/sounds/card_pick.mp3',
      coin_pickup: '/assets/sounds/coin_pickup.flac',
      hit_obstacle: '/assets/sounds/boing.mp3'
    };
    
    this._initAudio();
  }

  _initAudio() {
    // Principal BGM
    this.mainBGM = new Audio(this.mainBgmPath);
    this.mainBGM.loop = true;
    this.mainBGM.volume = 0.5;

    // Outro BGM
    this.outroBGM = new Audio(this.outroBgmPath);
    this.outroBGM.loop = true;
    this.outroBGM.volume = 0.5;
  }

  playBGM() {
    this.stopAllBGM();
    this.currentBGM = this.mainBGM;
    this._playCurrent();
  }

  playOutroBGM() {
    this.stopAllBGM();
    this.currentBGM = this.outroBGM;
    this._playCurrent();
  }

  _playCurrent() {
    if (!this.currentBGM) return;
    this.currentBGM.muted = this.isMuted;
    this.currentBGM.play().catch(err => {
      console.warn('BGM play blocked (interaction needed):', err);
    });
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    if (this.mainBGM) this.mainBGM.muted = this.isMuted;
    if (this.outroBGM) this.outroBGM.muted = this.isMuted;
    return this.isMuted;
  }

  stopAllBGM() {
    if (this.mainBGM) {
      this.mainBGM.pause();
      this.mainBGM.currentTime = 0;
    }
    if (this.outroBGM) {
      this.outroBGM.pause();
      this.outroBGM.currentTime = 0;
    }
    this.currentBGM = null;
  }

  stopBGM() {
    this.stopAllBGM();
  }

  playSFX(key) {
    if (this.isMuted || !this.sfxPaths[key]) return;
    
    const sfx = new Audio(this.sfxPaths[key]);
    sfx.volume = 0.7;
    sfx.play().catch(err => {});
  }
}
