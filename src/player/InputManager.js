const DEBOUNCE_TIME = 200; // ms
const SWIPE_THRESHOLD = 30; // px

export class InputManager {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = { left: false, right: false, jump: false, down: false };

    this._initKeyboard();
    this._initTouch();
  }

  // Backwards compatibility if needed, but we will remove emitters
  on(event, callback) {}
  _emit(event) {}

  _initKeyboard() {
    window.addEventListener('keydown', (e) => {
      // Prevent defaults for game keys (scroll, etc)
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }

      switch (e.code) {
        case 'ArrowLeft':
        case 'KeyA':
          this.keys.left = true;
          break;
        case 'ArrowRight':
        case 'KeyD':
          this.keys.right = true;
          break;
        case 'ArrowUp':
        case 'KeyW':
        case 'Space':
          this.keys.jump = true;
          break;
        case 'ArrowDown':
        case 'KeyS':
          this.keys.down = true;
          break;
      }
    });

    window.addEventListener('keyup', (e) => {
      switch (e.code) {
        case 'ArrowLeft':
        case 'KeyA':
          this.keys.left = false;
          break;
        case 'ArrowRight':
        case 'KeyD':
          this.keys.right = false;
          break;
        case 'ArrowUp':
        case 'KeyW':
        case 'Space':
          this.keys.jump = false;
          break;
        case 'ArrowDown':
        case 'KeyS':
          this.keys.down = false;
          break;
      }
    });
  }

  _initTouch() {
    let startX = 0;
    let startY = 0;
    let isSwiping = false;

    this.canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const touch = e.touches[0];
      startX = touch.clientX;
      startY = touch.clientY;
      isSwiping = true;
    }, { passive: false });

    this.canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      if (!isSwiping) return;

      const touch = e.touches[0];
      const dx = touch.clientX - startX;
      const dy = touch.clientY - startY;

      // Swipe UP
      if (dy < -SWIPE_THRESHOLD && Math.abs(dy) > Math.abs(dx)) {
        this.keys.jump = true;
        isSwiping = false; // Prevent multiple jumps from one swipe
      }
      // Swipe LEFT 
      else if (dx < -SWIPE_THRESHOLD && Math.abs(dx) > Math.abs(dy)) {
        this.keys.left = true;
        this.keys.right = false;
        isSwiping = false;
      }
      // Swipe RIGHT
      else if (dx > SWIPE_THRESHOLD && Math.abs(dx) > Math.abs(dy)) {
        this.keys.right = true;
        this.keys.left = false;
        isSwiping = false;
      }
      // Swipe DOWN
      else if (dy > SWIPE_THRESHOLD && Math.abs(dy) > Math.abs(dx)) {
        this.keys.down = true;
        isSwiping = false;
      }
    }, { passive: false });

    this.canvas.addEventListener('touchend', (e) => {
      e.preventDefault();
      this.keys.left = false;
      this.keys.right = false;
      this.keys.jump = false;
      this.keys.down = false;
      isSwiping = false;
    }, { passive: false });
  }

  destroy() {
    this.keys = { left: false, right: false, jump: false, down: false };
  }
}
