/**
 * DommeWorld — Client Entry Point
 * Boots the engine, network, UI, and input systems.
 */

import { Engine } from './engine/Engine.js';
import { NetworkClient } from './network/NetworkClient.js';
import { InputManager } from './input/InputManager.js';
import { UIManager } from './ui/UIManager.js';
import { WorldBuilder } from './world/WorldBuilder.js';

class Game {
  constructor() {
    this.engine = null;
    this.network = null;
    this.input = null;
    this.ui = null;
    this.worldBuilder = null;
    this.localPlayerId = null;
    this.isRunning = false;

    // Physics state for local player
    this.velocityY = 0;
    this.isGrounded = true;
    this.isDiving = false;
    this.diveTimer = 0;
    this.gravity = -25;
    this.jumpForce = 10;
    this.diveForce = 16;
  }

  async init() {
    // Engine (Three.js renderer + scene)
    const canvas = document.getElementById('game-canvas');
    this.engine = new Engine(canvas);
    await this.engine.init();

    // UI
    this.ui = new UIManager(this);

    // Create local player with stored avatar config
    const avatarConfig = this.ui.getAvatarConfig();
    this.engine.createLocalPlayer(avatarConfig);

    // Input (joystick + camera)
    this.input = new InputManager(this.engine);

    // World builder
    this.worldBuilder = new WorldBuilder(this.engine, this);

    // Network
    this.network = new NetworkClient(this);

    // Start render loop
    this.loop();
  }

  connect(displayName, roomId) {
    this.ui.showLoading(true);
    this.network.connect(displayName, roomId);
  }

  onJoined(playerId, snapshot) {
    this.localPlayerId = playerId;
    this.isRunning = true;
    this.ui.showLoading(false);
    this.ui.showGame(true);
    this.ui.updateRoom(snapshot.roomName);
    this.ui.updatePlayerCount(Object.keys(snapshot.players).length);

    // Load world blocks
    for (const block of snapshot.blocks) {
      this.engine.addBlock(block);
    }

    // Load world props
    for (const prop of snapshot.props) {
      this.engine.addProp(prop);
    }

    // Load existing players
    for (const [id, pState] of Object.entries(snapshot.players)) {
      if (id !== playerId) {
        this.engine.addRemotePlayer(id, pState);
      }
    }

    // Load chat history
    for (const msg of snapshot.chatHistory) {
      this.ui.addChatMessage(msg.displayName, msg.message);
    }
  }

  onPlayerJoined(player) {
    this.engine.addRemotePlayer(player.playerId, player);
    this.ui.addSystemMessage(`${player.displayName} joined`);
    this.updatePlayerCount();
  }

  onPlayerLeft(playerId, displayName) {
    this.engine.removeRemotePlayer(playerId);
    this.ui.addSystemMessage(`${displayName} left`);
    this.updatePlayerCount();
  }

  onStateUpdate(players) {
    for (const [id, state] of Object.entries(players)) {
      if (id !== this.localPlayerId) {
        this.engine.updateRemotePlayer(id, state);
      }
    }
  }

  onChat(data) {
    this.ui.addChatMessage(data.displayName, data.message);
  }

  onEmote(playerId, emote) {
    this.engine.playEmote(playerId, emote);
  }

  onBlockPlaced(block) {
    this.engine.addBlock(block);
  }

  onBlockRemoved(blockId) {
    this.engine.removeBlock(blockId);
  }

  onPropPlaced(prop) {
    this.engine.addProp(prop);
  }

  onPropRemoved(propId) {
    this.engine.removeProp(propId);
  }

  onAvatarUpdated(playerId, avatarConfig) {
    this.engine.updateAvatar(playerId, avatarConfig);
  }

  updateLocalAvatar(avatarConfig) {
    // Rebuild local player mesh with new config
    if (this.engine && this.engine.localPlayer) {
      const pos = this.engine.localPlayer.position.clone();
      const rot = this.engine.localPlayer.rotation.y;
      this.engine.scene.remove(this.engine.localPlayer);
      this.engine.localPlayer = this.engine.avatarFactory.createAvatar(avatarConfig);
      this.engine.localPlayer.position.copy(pos);
      this.engine.localPlayer.rotation.y = rot;
      this.engine.localPlayer.userData.animation = 'idle';
      this.engine.localPlayer.castShadow = true;
      this.engine.scene.add(this.engine.localPlayer);
    }
    // Notify server
    if (this.network) {
      this.network.send({ type: 'avatar_update', avatarConfig });
    }
  }

  sendChat(message) {
    this.network.send({ type: 'chat', message });
  }

  sendEmote(emote) {
    this.network.send({ type: 'emote', emote });
  }

  sendPlaceBlock(block) {
    this.network.send({ type: 'place_block', ...block });
  }

  sendRemoveBlock(blockId) {
    this.network.send({ type: 'remove_block', blockId });
  }

  updatePlayerCount() {
    const count = this.engine.getRemotePlayerCount() + 1;
    this.ui.updatePlayerCount(count);
  }

  loop() {
    requestAnimationFrame(() => this.loop());

    if (!this.isRunning) return;

    const dt = Math.min(this.engine.clock.getDelta(), 0.05); // cap to avoid huge jumps

    const localPlayer = this.engine.localPlayer;
    if (!localPlayer) return;

    const movement = this.input.getMovement();
    const cameraAngle = this.input.getCameraAngle();
    const isCrouching = this.input.isCrouching();
    const jumpPressed = this.input.consumeJump();
    const divePressed = this.input.consumeDive();

    // ── Determine speed ────────────────────────────
    let speed = isCrouching ? 3 : 8;
    const isMoving = movement.x !== 0 || movement.z !== 0;

    // ── Horizontal movement ────────────────────────
    if (isMoving) {
      const moveAngle = Math.atan2(movement.x, movement.z) + cameraAngle;
      let dx = Math.sin(moveAngle) * speed * dt;
      let dz = Math.cos(moveAngle) * speed * dt;

      // Dive boost
      if (this.isDiving && this.diveTimer > 0) {
        dx *= 2.2;
        dz *= 2.2;
      }

      localPlayer.position.x += dx;
      localPlayer.position.z += dz;
      localPlayer.rotation.y = moveAngle;
    }

    // ── Jump ───────────────────────────────────────
    if (jumpPressed && this.isGrounded) {
      this.velocityY = this.jumpForce;
      this.isGrounded = false;
    }

    // ── Dive ───────────────────────────────────────
    if (divePressed && !this.isDiving && isMoving) {
      this.isDiving = true;
      this.diveTimer = 0.5; // 0.5s dive duration
      this.velocityY = this.jumpForce * 0.4; // slight upward on dive
      this.isGrounded = false;
    }

    if (this.isDiving) {
      this.diveTimer -= dt;
      if (this.diveTimer <= 0) {
        this.isDiving = false;
      }
    }

    // ── Gravity ────────────────────────────────────
    this.velocityY += this.gravity * dt;
    localPlayer.position.y += this.velocityY * dt;

    // ── Ground collision ───────────────────────────
    const groundY = this.engine.getGroundHeight(localPlayer.position.x, localPlayer.position.z);
    if (localPlayer.position.y <= groundY) {
      localPlayer.position.y = groundY;
      this.velocityY = 0;
      this.isGrounded = true;
      if (this.isDiving) {
        this.isDiving = false;
        this.diveTimer = 0;
      }
    }

    // ── Determine animation state ──────────────────
    let anim = 'idle';
    if (this.isDiving) {
      anim = 'dive';
    } else if (!this.isGrounded) {
      anim = 'jump';
    } else if (isCrouching) {
      anim = 'crouch';
    } else if (isMoving) {
      const moveLen = Math.sqrt(movement.x * movement.x + movement.z * movement.z);
      anim = moveLen > 0.85 ? 'run' : 'walk';
    }
    localPlayer.userData.animation = anim;

    // ── Send to server ─────────────────────────────
    this.network.send({
      type: 'input',
      x: localPlayer.position.x,
      y: localPlayer.position.y,
      z: localPlayer.position.z,
      ry: localPlayer.rotation.y,
      anim: anim
    });

    // ── Camera + render ────────────────────────────
    this.engine.updateCamera(this.input.getCameraAngle(), this.input.getCameraPitch());
    this.engine.update(dt);
    this.engine.render();
  }
}

// ── Boot ──────────────────────────────────────────────
const game = new Game();

document.getElementById('join-btn').addEventListener('click', () => {
  const name = document.getElementById('name-input').value.trim() || 'Player';
  const room = document.getElementById('room-select').value;
  document.getElementById('login-screen').style.display = 'none';
  game.init().then(() => {
    game.connect(name, room);
  });
});

// Also allow Enter key
document.getElementById('name-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') document.getElementById('join-btn').click();
});
