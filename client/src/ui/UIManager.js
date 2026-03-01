/**
 * UIManager — HUD, chat, emotes, name labels, avatar panel
 */

import { AvatarFactory } from '../avatar/AvatarFactory.js';
import * as THREE from 'three';

export class UIManager {
  constructor(game) {
    this.game = game;
    this.avatarConfig = this._loadAvatarConfig();
    this._previewRenderer = null;
    this._previewScene = null;
    this._previewCamera = null;
    this._previewAvatar = null;
    this._avatarFactory = new AvatarFactory();
    this._initChat();
    this._initEmotes();
    this._initToolbar();
    this._initAvatarPanel();
  }

  _initChat() {
    const input = document.getElementById('chat-input');
    const sendBtn = document.getElementById('chat-send');

    const sendMessage = () => {
      const msg = input.value.trim();
      if (!msg) return;
      this.game.sendChat(msg);
      input.value = '';
      input.blur();
    };

    sendBtn.addEventListener('click', sendMessage);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') sendMessage();
      e.stopPropagation(); // prevent game keys while typing
    });
    input.addEventListener('keyup', (e) => e.stopPropagation());

    // Prevent joystick when typing
    input.addEventListener('focus', () => {
      document.getElementById('joystick-zone').style.pointerEvents = 'none';
    });
    input.addEventListener('blur', () => {
      document.getElementById('joystick-zone').style.pointerEvents = 'auto';
    });
  }

  _initEmotes() {
    const buttons = document.querySelectorAll('.emote-btn');
    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const emote = btn.dataset.emote;
        this.game.sendEmote(emote);
        // Also play locally
        if (this.game.engine && this.game.localPlayerId) {
          this.game.engine._emoteEffect(
            this.game.engine.localPlayer.position,
            emote
          );
        }
      });
    });
  }

  _initToolbar() {
    const buildToggle = document.getElementById('build-toggle');
    const buildBar = document.getElementById('build-bar');

    buildToggle.addEventListener('click', () => {
      const active = buildBar.classList.toggle('active');
      buildToggle.classList.toggle('active', active);
      const colorPicker = document.getElementById('color-picker');
      colorPicker.classList.toggle('active', active);

      if (this.game.worldBuilder) {
        this.game.worldBuilder.setEnabled(active);
      }
    });

    // Color swatches
    const swatches = document.querySelectorAll('.color-swatch');
    swatches.forEach((swatch) => {
      swatch.addEventListener('click', () => {
        swatches.forEach(s => s.classList.remove('selected'));
        swatch.classList.add('selected');
        if (this.game.worldBuilder) {
          this.game.worldBuilder.setColor(swatch.dataset.color);
        }
      });
    });

    // Block type buttons
    const blockBtns = document.querySelectorAll('.build-btn[data-block]');
    blockBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        blockBtns.forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        if (this.game.worldBuilder) {
          this.game.worldBuilder.setBlockType(btn.dataset.block);
        }
      });
    });

    // Delete mode
    const deleteBtn = document.getElementById('delete-mode');
    deleteBtn.addEventListener('click', () => {
      const active = deleteBtn.classList.toggle('selected');
      blockBtns.forEach(b => b.classList.remove('selected'));
      if (this.game.worldBuilder) {
        this.game.worldBuilder.setDeleteMode(active);
      }
    });

    // Avatar toggle — opens customizer panel
    const avatarToggle = document.getElementById('avatar-toggle');
    avatarToggle.addEventListener('click', () => {
      this._openAvatarPanel();
    });
  }

  showLoading(show) {
    const el = document.getElementById('loading');
    el.classList.toggle('active', show);
  }

  showGame(show) {
    const display = show ? 'block' : 'none';
    const flex = show ? 'flex' : 'none';
    document.getElementById('hud').style.display = display;
    document.getElementById('chat-container').style.display = display;
    document.getElementById('emote-bar').style.display = flex;
    document.getElementById('toolbar').style.display = flex;
    document.getElementById('action-bar').classList.toggle('active', show);
  }

  updateRoom(name) {
    document.getElementById('room-name').textContent = name;
  }

  updatePlayerCount(count) {
    document.getElementById('player-count').textContent = `${count} player${count !== 1 ? 's' : ''}`;
  }

  addChatMessage(name, message) {
    const container = document.getElementById('chat-messages');
    const div = document.createElement('div');
    div.className = 'chat-msg';
    div.innerHTML = `<span class="name">${this._escape(name)}:</span> ${this._escape(message)}`;
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;

    // Auto-fade old messages
    if (container.children.length > 50) {
      container.removeChild(container.firstChild);
    }
  }

  addSystemMessage(text) {
    const container = document.getElementById('chat-messages');
    const div = document.createElement('div');
    div.className = 'chat-msg';
    div.style.color = '#aaa';
    div.style.fontStyle = 'italic';
    div.textContent = text;
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
  }

  _escape(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  // ── Avatar Customizer ────────────────────────────────

  _loadAvatarConfig() {
    try {
      const stored = localStorage.getItem('domme_avatar');
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  }

  _saveAvatarConfig(config) {
    this.avatarConfig = config;
    localStorage.setItem('domme_avatar', JSON.stringify(config));
  }

  getAvatarConfig() {
    return this.avatarConfig;
  }

  _initAvatarPanel() {
    const panel = document.getElementById('avatar-panel');
    const saveBtn = document.getElementById('av-save');
    const cancelBtn = document.getElementById('av-cancel');

    // Wire up all swatch groups
    this._wireSwatchGroup('av-skin', 'skinColor');
    this._wireSwatchGroup('av-shirt', 'shirtColor');
    this._wireSwatchGroup('av-pants', 'pantsColor');
    this._wireSwatchGroup('av-hair-color', 'hairColor');
    this._wireOptionGroup('av-hair-style', 'hairStyle', true);
    this._wireOptionGroup('av-hat', 'hat', false);
    this._wireOptionGroup('av-backpack', 'backpack', false);

    saveBtn.addEventListener('click', () => {
      this._saveAvatarConfig(this._pendingConfig);
      this.game.updateLocalAvatar(this._pendingConfig);
      this._closeAvatarPanel();
    });

    cancelBtn.addEventListener('click', () => {
      this._closeAvatarPanel();
    });

    // Close on background click
    panel.addEventListener('click', (e) => {
      if (e.target === panel) this._closeAvatarPanel();
    });
  }

  _wireSwatchGroup(containerId, configKey) {
    const container = document.getElementById(containerId);
    const swatches = container.querySelectorAll('.av-swatch');
    swatches.forEach(sw => {
      sw.addEventListener('click', () => {
        swatches.forEach(s => s.classList.remove('selected'));
        sw.classList.add('selected');
        const val = parseInt(sw.dataset.color, 16);
        this._pendingConfig[configKey] = val;
        this._refreshPreview();
      });
    });
  }

  _wireOptionGroup(containerId, configKey, isNumber) {
    const container = document.getElementById(containerId);
    const options = container.querySelectorAll('.av-option');
    options.forEach(opt => {
      opt.addEventListener('click', () => {
        options.forEach(o => o.classList.remove('selected'));
        opt.classList.add('selected');
        let val = opt.dataset.value;
        if (isNumber) val = parseInt(val, 10);
        if (val === 'true') val = true;
        if (val === 'false') val = false;
        if (val === '') val = null;
        this._pendingConfig[configKey] = val;
        this._refreshPreview();
      });
    });
  }

  _openAvatarPanel() {
    this._pendingConfig = { ...this.avatarConfig };
    this._syncPanelToConfig(this._pendingConfig);
    document.getElementById('avatar-panel').classList.add('active');
    this._initPreviewRenderer();
    this._refreshPreview();
  }

  _closeAvatarPanel() {
    document.getElementById('avatar-panel').classList.remove('active');
  }

  _syncPanelToConfig(config) {
    // Skin
    this._selectSwatch('av-skin', config.skinColor);
    // Shirt
    this._selectSwatch('av-shirt', config.shirtColor);
    // Pants
    this._selectSwatch('av-pants', config.pantsColor);
    // Hair color
    this._selectSwatch('av-hair-color', config.hairColor);
    // Hair style
    this._selectOption('av-hair-style', config.hairStyle ?? 0);
    // Hat
    this._selectOption('av-hat', config.hat || '');
    // Backpack
    this._selectOption('av-backpack', config.backpack ? 'true' : 'false');
  }

  _selectSwatch(containerId, colorValue) {
    const container = document.getElementById(containerId);
    const swatches = container.querySelectorAll('.av-swatch');
    swatches.forEach(s => s.classList.remove('selected'));
    if (colorValue !== undefined && colorValue !== null) {
      const hex = '0x' + colorValue.toString(16).padStart(6, '0');
      for (const s of swatches) {
        if (s.dataset.color === hex) {
          s.classList.add('selected');
          return;
        }
      }
    }
    // Default to first
    if (swatches[0]) swatches[0].classList.add('selected');
  }

  _selectOption(containerId, value) {
    const container = document.getElementById(containerId);
    const options = container.querySelectorAll('.av-option');
    options.forEach(o => o.classList.remove('selected'));
    const strVal = String(value ?? '');
    for (const o of options) {
      if (o.dataset.value === strVal) {
        o.classList.add('selected');
        return;
      }
    }
    if (options[0]) options[0].classList.add('selected');
  }

  // ── 3D Preview ─────────────────────────────────────

  _initPreviewRenderer() {
    if (this._previewRenderer) return; // already inited

    const canvas = document.getElementById('avatar-preview-canvas');
    this._previewRenderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this._previewRenderer.setSize(280, 400);
    this._previewRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this._previewRenderer.setClearColor(0x15152a);

    this._previewScene = new THREE.Scene();

    this._previewCamera = new THREE.PerspectiveCamera(40, 280 / 400, 0.1, 50);
    this._previewCamera.position.set(0, 1.5, 5.5);
    this._previewCamera.lookAt(0, 1.2, 0);

    const amb = new THREE.AmbientLight(0xffffff, 0.7);
    this._previewScene.add(amb);
    const dir = new THREE.DirectionalLight(0xffffff, 0.8);
    dir.position.set(3, 5, 4);
    this._previewScene.add(dir);

    // Floor
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(1.5, 16),
      new THREE.MeshLambertMaterial({ color: 0x2a2a3e })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    this._previewScene.add(floor);
  }

  _refreshPreview() {
    if (!this._previewRenderer) return;

    // Remove old avatar
    if (this._previewAvatar) {
      this._previewScene.remove(this._previewAvatar);
    }

    this._previewAvatar = this._avatarFactory.createAvatar(this._pendingConfig);
    this._previewScene.add(this._previewAvatar);

    // Slow rotate for preview
    this._previewAvatar.rotation.y = -0.3;

    this._previewRenderer.render(this._previewScene, this._previewCamera);

    // Animate a slow spin
    if (this._previewRAF) cancelAnimationFrame(this._previewRAF);
    const spin = () => {
      if (!document.getElementById('avatar-panel').classList.contains('active')) return;
      this._previewAvatar.rotation.y += 0.01;
      this._previewRenderer.render(this._previewScene, this._previewCamera);
      this._previewRAF = requestAnimationFrame(spin);
    };
    spin();
  }
}
