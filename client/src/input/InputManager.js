/**
 * InputManager — Mobile-first touch controls
 * Virtual joystick (left side) + Camera drag (right side)
 * Action buttons: Jump, Crouch, Dive
 * Also supports keyboard (WASD, Space, C, Shift+W) for desktop
 */

export class InputManager {
  constructor(engine) {
    this.engine = engine;

    // Movement state
    this.moveX = 0;
    this.moveZ = 0;

    // Action state
    this.jumpPressed = false;
    this.crouching = false;
    this.divePressed = false;

    // Camera state
    this.cameraAngle = 0;
    this.cameraPitch = 0.5;

    // Touch tracking
    this.joystickTouch = null;
    this.cameraTouch = null;
    this.joystickOrigin = null;

    // Joystick visual
    this.joystickBase = null;
    this.joystickKnob = null;
    this.joystickRadius = 50;

    // Keyboard state
    this.keys = {};

    this._initJoystick();
    this._initTouchCamera();
    this._initKeyboard();
    this._initActionButtons();
  }

  // ── Action Buttons (mobile) ─────────────────────────

  _initActionButtons() {
    const jumpBtn = document.getElementById('btn-jump');
    const crouchBtn = document.getElementById('btn-crouch');
    const diveBtn = document.getElementById('btn-dive');

    if (jumpBtn) {
      jumpBtn.addEventListener('touchstart', (e) => { e.preventDefault(); this.jumpPressed = true; }, { passive: false });
      jumpBtn.addEventListener('mousedown', () => { this.jumpPressed = true; });
    }
    if (crouchBtn) {
      crouchBtn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        this.crouching = !this.crouching;
        crouchBtn.classList.toggle('held', this.crouching);
      }, { passive: false });
      crouchBtn.addEventListener('mousedown', () => {
        this.crouching = !this.crouching;
        crouchBtn.classList.toggle('held', this.crouching);
      });
    }
    if (diveBtn) {
      diveBtn.addEventListener('touchstart', (e) => { e.preventDefault(); this.divePressed = true; }, { passive: false });
      diveBtn.addEventListener('mousedown', () => { this.divePressed = true; });
    }
  }

  // ── Virtual Joystick ────────────────────────────────

  _initJoystick() {
    const zone = document.getElementById('joystick-zone');

    // Create visual elements
    this.joystickBase = document.createElement('div');
    Object.assign(this.joystickBase.style, {
      position: 'absolute',
      width: '120px', height: '120px',
      borderRadius: '50%',
      border: '3px solid rgba(255,255,255,0.3)',
      background: 'rgba(0,0,0,0.15)',
      display: 'none',
      transform: 'translate(-50%, -50%)',
      pointerEvents: 'none'
    });
    zone.appendChild(this.joystickBase);

    this.joystickKnob = document.createElement('div');
    Object.assign(this.joystickKnob.style, {
      position: 'absolute',
      width: '50px', height: '50px',
      borderRadius: '50%',
      background: 'rgba(255,255,255,0.5)',
      left: '50%', top: '50%',
      transform: 'translate(-50%, -50%)',
      pointerEvents: 'none'
    });
    this.joystickBase.appendChild(this.joystickKnob);

    zone.addEventListener('touchstart', (e) => this._onJoystickStart(e), { passive: false });
    zone.addEventListener('touchmove', (e) => this._onJoystickMove(e), { passive: false });
    zone.addEventListener('touchend', (e) => this._onJoystickEnd(e), { passive: false });
    zone.addEventListener('touchcancel', (e) => this._onJoystickEnd(e), { passive: false });
  }

  _onJoystickStart(e) {
    e.preventDefault();
    const touch = e.changedTouches[0];
    this.joystickTouch = touch.identifier;
    this.joystickOrigin = { x: touch.clientX, y: touch.clientY };

    this.joystickBase.style.display = 'block';
    this.joystickBase.style.left = touch.clientX + 'px';
    this.joystickBase.style.top = touch.clientY + 'px';
  }

  _onJoystickMove(e) {
    e.preventDefault();
    for (const touch of e.changedTouches) {
      if (touch.identifier === this.joystickTouch && this.joystickOrigin) {
        const dx = touch.clientX - this.joystickOrigin.x;
        const dy = touch.clientY - this.joystickOrigin.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const maxDist = this.joystickRadius;

        const clampedDist = Math.min(dist, maxDist);
        const angle = Math.atan2(dy, dx);

        const nx = Math.cos(angle) * clampedDist;
        const ny = Math.sin(angle) * clampedDist;

        // Update knob position
        this.joystickKnob.style.left = `calc(50% + ${nx}px)`;
        this.joystickKnob.style.top = `calc(50% + ${ny}px)`;

        // Normalize to -1..1
        this.moveX = nx / maxDist;
        this.moveZ = ny / maxDist;
      }
    }
  }

  _onJoystickEnd(e) {
    for (const touch of e.changedTouches) {
      if (touch.identifier === this.joystickTouch) {
        this.joystickTouch = null;
        this.joystickOrigin = null;
        this.moveX = 0;
        this.moveZ = 0;
        this.joystickBase.style.display = 'none';
        this.joystickKnob.style.left = '50%';
        this.joystickKnob.style.top = '50%';
      }
    }
  }

  // ── Camera Touch (right half of screen) ─────────────

  _initTouchCamera() {
    const canvas = this.engine.canvas;
    const prevPos = {};

    canvas.addEventListener('touchstart', (e) => {
      for (const touch of e.changedTouches) {
        // Only use touches on right half for camera
        if (touch.clientX > window.innerWidth * 0.5) {
          this.cameraTouch = touch.identifier;
          prevPos.x = touch.clientX;
          prevPos.y = touch.clientY;
        }
      }
    }, { passive: true });

    canvas.addEventListener('touchmove', (e) => {
      for (const touch of e.changedTouches) {
        if (touch.identifier === this.cameraTouch) {
          const dx = touch.clientX - prevPos.x;
          const dy = touch.clientY - prevPos.y;
          prevPos.x = touch.clientX;
          prevPos.y = touch.clientY;

          this.cameraAngle -= dx * 0.005;
          this.cameraPitch += dy * 0.003;
          this.cameraPitch = Math.max(0.1, Math.min(1.2, this.cameraPitch));
        }
      }
    }, { passive: true });

    canvas.addEventListener('touchend', (e) => {
      for (const touch of e.changedTouches) {
        if (touch.identifier === this.cameraTouch) {
          this.cameraTouch = null;
        }
      }
    }, { passive: true });

    // Mouse drag for desktop
    let mouseDown = false;
    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 2 || e.button === 1) { // right or middle click
        mouseDown = true;
        prevPos.x = e.clientX;
        prevPos.y = e.clientY;
      }
    });
    canvas.addEventListener('mousemove', (e) => {
      if (!mouseDown) return;
      const dx = e.clientX - prevPos.x;
      const dy = e.clientY - prevPos.y;
      prevPos.x = e.clientX;
      prevPos.y = e.clientY;
      this.cameraAngle -= dx * 0.005;
      this.cameraPitch += dy * 0.003;
      this.cameraPitch = Math.max(0.1, Math.min(1.2, this.cameraPitch));
    });
    canvas.addEventListener('mouseup', () => { mouseDown = false; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    // Scroll zoom
    canvas.addEventListener('wheel', (e) => {
      this.engine.cameraDistance += e.deltaY * 0.01;
      this.engine.cameraDistance = Math.max(5, Math.min(30, this.engine.cameraDistance));
    }, { passive: true });
  }

  // ── Keyboard (Desktop) ─────────────────────────────

  _initKeyboard() {
    window.addEventListener('keydown', (e) => {
      this.keys[e.key.toLowerCase()] = true;
    });
    window.addEventListener('keyup', (e) => {
      this.keys[e.key.toLowerCase()] = false;
    });
  }

  getMovement() {
    let x = this.moveX;
    let z = this.moveZ;

    // Keyboard overrides
    if (this.keys['w'] || this.keys['arrowup']) z = -1;
    if (this.keys['s'] || this.keys['arrowdown']) z = 1;
    if (this.keys['a'] || this.keys['arrowleft']) x = -1;
    if (this.keys['d'] || this.keys['arrowright']) x = 1;

    // Keyboard camera rotation
    if (this.keys['q']) this.cameraAngle += 0.03;
    if (this.keys['e']) this.cameraAngle -= 0.03;

    // Keyboard actions
    if (this.keys[' ']) this.jumpPressed = true;      // Space = jump
    if (this.keys['c']) this.crouching = true;         // C = crouch (hold)
    if (this.keys['shift'] && (z < 0)) this.divePressed = true; // Shift+forward = dive

    return { x, z };
  }

  consumeJump() {
    const v = this.jumpPressed;
    this.jumpPressed = false;
    return v;
  }

  consumeDive() {
    const v = this.divePressed;
    this.divePressed = false;
    return v;
  }

  isCrouching() {
    return this.crouching || this.keys['c'];
  }

  getCameraAngle() {
    return this.cameraAngle;
  }

  getCameraPitch() {
    return this.cameraPitch;
  }
}
