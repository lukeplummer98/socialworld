/**
 * WorldBuilder — Block placement & removal in build mode
 * Handles: raycasting, ghost block preview, tap-to-place, tap-to-remove
 */

import * as THREE from 'three';

export class WorldBuilder {
  constructor(engine, game) {
    this.engine = engine;
    this.game = game;
    this.enabled = false;
    this.deleteMode = false;
    this.currentColor = '#888888';
    this.currentBlockType = 'standard';
    this.ghostBlock = null;

    this._initGhostBlock();
    this._initEvents();
  }

  _initGhostBlock() {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshLambertMaterial({
      color: this.currentColor,
      transparent: true,
      opacity: 0.4
    });
    this.ghostBlock = new THREE.Mesh(geo, mat);
    this.ghostBlock.visible = false;
    this.engine.scene.add(this.ghostBlock);
  }

  _initEvents() {
    const canvas = this.engine.canvas;

    // Tap to place/remove (works for both touch and mouse)
    canvas.addEventListener('click', (e) => this._onClick(e));

    // Touch tap for mobile
    let tapStart = 0;
    let tapPos = null;
    canvas.addEventListener('touchstart', (e) => {
      if (!this.enabled) return;
      if (e.touches.length === 1) {
        tapStart = Date.now();
        tapPos = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }
    }, { passive: true });

    canvas.addEventListener('touchend', (e) => {
      if (!this.enabled || !tapPos) return;
      const elapsed = Date.now() - tapStart;
      if (elapsed < 300 && e.changedTouches.length > 0) {
        const touch = e.changedTouches[0];
        const dx = touch.clientX - tapPos.x;
        const dy = touch.clientY - tapPos.y;
        if (Math.abs(dx) < 20 && Math.abs(dy) < 20) {
          this._handleTap(touch.clientX, touch.clientY);
        }
      }
      tapPos = null;
    }, { passive: true });

    // Mouse hover for ghost block (desktop)
    canvas.addEventListener('mousemove', (e) => {
      if (!this.enabled) return;
      this._updateGhostBlock(e.clientX, e.clientY);
    });
  }

  _onClick(e) {
    if (!this.enabled) return;
    this._handleTap(e.clientX, e.clientY);
  }

  _handleTap(screenX, screenY) {
    const hit = this.engine.raycast(screenX, screenY);
    if (!hit) return;

    if (this.deleteMode) {
      // Delete block
      if (hit.object.userData.isBlock) {
        const blockId = hit.object.userData.blockId;
        this.game.sendRemoveBlock(blockId);
      }
    } else {
      // Place block
      const pos = hit.point.clone();
      if (hit.object.userData.isBlock) {
        // Place adjacent to the hit block
        pos.add(hit.normal);
      }
      // Snap to grid
      pos.x = Math.round(pos.x);
      pos.y = Math.max(0, Math.round(pos.y));
      pos.z = Math.round(pos.z);

      this.game.sendPlaceBlock({
        x: pos.x,
        y: pos.y,
        z: pos.z,
        blockType: this.currentBlockType,
        color: this.currentColor
      });
    }
  }

  _updateGhostBlock(screenX, screenY) {
    const hit = this.engine.raycast(screenX, screenY);
    if (!hit) {
      this.ghostBlock.visible = false;
      return;
    }

    if (this.deleteMode) {
      this.ghostBlock.visible = false;
      return;
    }

    const pos = hit.point.clone();
    if (hit.object.userData.isBlock) {
      pos.add(hit.normal);
    }
    pos.x = Math.round(pos.x);
    pos.y = Math.max(0, Math.round(pos.y));
    pos.z = Math.round(pos.z);

    this.ghostBlock.position.set(pos.x, pos.y + 0.5, pos.z);
    this.ghostBlock.material.color.set(this.currentColor);
    this.ghostBlock.visible = true;
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    if (!enabled) {
      this.ghostBlock.visible = false;
    }
  }

  setColor(color) {
    this.currentColor = color;
  }

  setBlockType(type) {
    this.currentBlockType = type;
    this.deleteMode = false;
  }

  setDeleteMode(active) {
    this.deleteMode = active;
    if (active) {
      this.ghostBlock.visible = false;
    }
  }
}
