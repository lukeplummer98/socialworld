/**
 * Three.js Engine — Scene, renderer, camera, and game object management
 * Includes: physics (gravity/collision), map structures, character animation
 */

import * as THREE from 'three';
import { AvatarFactory } from '../avatar/AvatarFactory.js';
import { MapBuilder } from '../world/MapBuilder.js';

export class Engine {
  constructor(canvas) {
    this.canvas = canvas;
    this.scene = null;
    this.renderer = null;
    this.camera = null;
    this.clock = new THREE.Clock();
    this.localPlayer = null;
    this.remotePlayers = new Map();
    this.blocks = new Map();
    this.props = new Map();
    this.avatarFactory = new AvatarFactory();
    this.mapBuilder = null;

    // All collidable meshes for physics
    this.colliders = [];

    // Camera follow settings
    this.cameraDistance = 12;
    this.cameraHeight = 8;
    this.cameraTarget = new THREE.Vector3();
  }

  async init() {
    // ── Renderer ────────────────────────────────────
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: false, // perf: disabled for mobile
      powerPreference: 'high-performance'
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.BasicShadowMap; // perf
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setClearColor(0x87CEEB); // sky blue

    // ── Scene ───────────────────────────────────────
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0x87CEEB, 80, 200);

    // ── Camera ──────────────────────────────────────
    this.camera = new THREE.PerspectiveCamera(
      60, window.innerWidth / window.innerHeight, 0.1, 500
    );
    this.camera.position.set(0, this.cameraHeight, this.cameraDistance);
    this.camera.lookAt(0, 0, 0);

    // ── Lighting ────────────────────────────────────
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    this.scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
    dirLight.position.set(50, 80, 30);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(1024, 1024);
    dirLight.shadow.camera.left = -60;
    dirLight.shadow.camera.right = 60;
    dirLight.shadow.camera.top = 60;
    dirLight.shadow.camera.bottom = -60;
    dirLight.shadow.camera.near = 0.5;
    dirLight.shadow.camera.far = 200;
    this.scene.add(dirLight);

    const hemiLight = new THREE.HemisphereLight(0x87CEEB, 0x556B2F, 0.3);
    this.scene.add(hemiLight);

    // ── Ground ──────────────────────────────────────
    this._createGround();

    // ── Grid helper (subtle) ────────────────────────
    const grid = new THREE.GridHelper(100, 100, 0x666666, 0x444444);
    grid.position.y = 0.01;
    grid.material.opacity = 0.15;
    grid.material.transparent = true;
    this.scene.add(grid);

    // ── Local Player (created later with avatar config) ─
    this.localPlayer = null;

    // ── Skybox (gradient) ───────────────────────────
    this._createSky();

    // ── Build the map ───────────────────────────────
    this.mapBuilder = new MapBuilder(this.scene, this.colliders);
    this.mapBuilder.buildDefaultMap();

    // ── Resize handler ──────────────────────────────
    window.addEventListener('resize', () => this._onResize());
  }
  createLocalPlayer(avatarConfig = {}) {
    if (this.localPlayer) {
      this.scene.remove(this.localPlayer);
    }
    this.localPlayer = this.avatarFactory.createAvatar(avatarConfig);
    this.localPlayer.position.set(0, 0, 0);
    this.localPlayer.userData.animation = 'idle';
    this.localPlayer.castShadow = true;
    this.scene.add(this.localPlayer);
  }
  _createGround() {
    const groundGeo = new THREE.PlaneGeometry(200, 200);
    const groundMat = new THREE.MeshLambertMaterial({ color: 0x4a7c59 });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    ground.userData.isGround = true;
    this.scene.add(ground);
  }

  _createSky() {
    const skyGeo = new THREE.SphereGeometry(300, 16, 16);
    const skyMat = new THREE.ShaderMaterial({
      uniforms: {
        topColor: { value: new THREE.Color(0x0077ff) },
        bottomColor: { value: new THREE.Color(0x87CEEB) },
        offset: { value: 20 },
        exponent: { value: 0.4 }
      },
      vertexShader: `
        varying vec3 vWorldPosition;
        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPos.xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        uniform float offset;
        uniform float exponent;
        varying vec3 vWorldPosition;
        void main() {
          float h = normalize(vWorldPosition + offset).y;
          gl_FragColor = vec4(mix(bottomColor, topColor, max(pow(max(h, 0.0), exponent), 0.0)), 1.0);
        }
      `,
      side: THREE.BackSide
    });
    const sky = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(sky);
  }

  _onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  // ── Remote Players ──────────────────────────────────

  addRemotePlayer(id, state) {
    if (this.remotePlayers.has(id)) return;
    const avatar = this.avatarFactory.createAvatar(state.avatarConfig || {});
    avatar.position.set(state.x || 0, state.y || 0, state.z || 0);
    avatar.rotation.y = state.rotationY || 0;

    // Name label
    const label = this._createNameLabel(state.displayName || 'Player');
    label.position.y = 3.2;
    avatar.add(label);

    avatar.castShadow = true;
    this.scene.add(avatar);

    this.remotePlayers.set(id, {
      mesh: avatar,
      targetX: state.x || 0,
      targetY: state.y || 0,
      targetZ: state.z || 0,
      targetRY: state.rotationY || 0,
      animation: 'idle',
      displayName: state.displayName || 'Player'
    });
  }

  removeRemotePlayer(id) {
    const remote = this.remotePlayers.get(id);
    if (!remote) return;
    this.scene.remove(remote.mesh);
    this.remotePlayers.delete(id);
  }

  updateRemotePlayer(id, state) {
    const remote = this.remotePlayers.get(id);
    if (!remote) return;
    remote.targetX = state.x;
    remote.targetY = state.y;
    remote.targetZ = state.z;
    remote.targetRY = state.ry;
    remote.animation = state.anim || 'idle';
  }

  getRemotePlayerCount() {
    return this.remotePlayers.size;
  }

  updateAvatar(playerId, avatarConfig) {
    const remote = this.remotePlayers.get(playerId);
    if (!remote) return;
    const pos = remote.mesh.position.clone();
    const rot = remote.mesh.rotation.y;
    this.scene.remove(remote.mesh);

    const newAvatar = this.avatarFactory.createAvatar(avatarConfig);
    newAvatar.position.copy(pos);
    newAvatar.rotation.y = rot;

    const label = this._createNameLabel(remote.displayName);
    label.position.y = 3.2;
    newAvatar.add(label);

    this.scene.add(newAvatar);
    remote.mesh = newAvatar;
  }

  playEmote(playerId, emote) {
    const remote = this.remotePlayers.get(playerId);
    if (!remote) return;
    remote.animation = emote;
    // Emote particle burst
    this._emoteEffect(remote.mesh.position, emote);
  }

  _emoteEffect(position, emote) {
    const emojiMap = { wave: '👋', dance: '💃', sit: '🪑', clap: '👏', thumbsup: '👍' };
    const emoji = emojiMap[emote] || '✨';

    // Create floating text sprite
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.font = '80px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(emoji, 64, 64);

    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
    const sprite = new THREE.Sprite(mat);
    sprite.position.copy(position);
    sprite.position.y += 3.5;
    sprite.scale.set(1.5, 1.5, 1.5);
    this.scene.add(sprite);

    // Animate upward and fade
    const startY = sprite.position.y;
    const startTime = Date.now();
    const animate = () => {
      const elapsed = (Date.now() - startTime) / 1000;
      if (elapsed > 2) {
        this.scene.remove(sprite);
        mat.dispose();
        tex.dispose();
        return;
      }
      sprite.position.y = startY + elapsed * 1.5;
      mat.opacity = 1 - elapsed / 2;
      requestAnimationFrame(animate);
    };
    animate();
  }

  _createNameLabel(name) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.roundRect(4, 4, 248, 56, 12);
    ctx.fill();
    ctx.font = 'bold 28px sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name.substring(0, 16), 128, 32);

    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(2.5, 0.625, 1);
    return sprite;
  }

  // ── World Blocks ────────────────────────────────────

  addBlock(block) {
    if (this.blocks.has(block.id)) return;

    let geo;
    switch (block.blockType) {
      case 'ramp':
        geo = this._createRampGeometry();
        break;
      case 'cylinder':
        geo = new THREE.CylinderGeometry(0.5, 0.5, 1, 8);
        break;
      default:
        geo = new THREE.BoxGeometry(1, 1, 1);
    }

    const mat = new THREE.MeshLambertMaterial({ color: block.color || '#888888' });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(block.x, block.y + 0.5, block.z);
    mesh.scale.set(block.scaleX || 1, block.scaleY || 1, block.scaleZ || 1);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.blockId = block.id;
    mesh.userData.isBlock = true;
    mesh.userData.isCollidable = true;
    this.scene.add(mesh);
    this.blocks.set(block.id, mesh);
    this.colliders.push(mesh);
  }

  removeBlock(blockId) {
    const mesh = this.blocks.get(blockId);
    if (!mesh) return;
    this.scene.remove(mesh);
    const idx = this.colliders.indexOf(mesh);
    if (idx !== -1) this.colliders.splice(idx, 1);
    mesh.geometry.dispose();
    mesh.material.dispose();
    this.blocks.delete(blockId);
  }

  _createRampGeometry() {
    const shape = new THREE.Shape();
    shape.moveTo(-0.5, 0);
    shape.lineTo(0.5, 0);
    shape.lineTo(0.5, 1);
    shape.lineTo(-0.5, 0);
    const extrudeSettings = { depth: 1, bevelEnabled: false };
    const geo = new THREE.ExtrudeGeometry(shape, extrudeSettings);
    geo.translate(0, 0, -0.5);
    return geo;
  }

  // ── World Props ─────────────────────────────────────

  addProp(prop) {
    if (this.props.has(prop.id)) return;
    const mesh = this._createPropMesh(prop);
    if (!mesh) return;
    mesh.position.set(prop.x, prop.y, prop.z);
    mesh.rotation.y = prop.rotationY || 0;
    const s = prop.scale || 1;
    mesh.scale.set(s, s, s);
    mesh.userData.propId = prop.id;
    mesh.userData.isProp = true;
    this.scene.add(mesh);
    this.props.set(prop.id, mesh);
  }

  removeProp(propId) {
    const mesh = this.props.get(propId);
    if (!mesh) return;
    this.scene.remove(mesh);
    this.props.delete(propId);
  }

  _createPropMesh(prop) {
    switch (prop.propType) {
      case 'tree': return this._createTree();
      case 'lamp': return this._createLamp();
      default: return this._createTree();
    }
  }

  _createTree() {
    const group = new THREE.Group();
    // Trunk
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.3, 2, 6),
      new THREE.MeshLambertMaterial({ color: 0x8B4513 })
    );
    trunk.position.y = 1;
    trunk.castShadow = true;
    group.add(trunk);
    // Leaves
    const leaves = new THREE.Mesh(
      new THREE.SphereGeometry(1.2, 6, 6),
      new THREE.MeshLambertMaterial({ color: 0x228B22 })
    );
    leaves.position.y = 2.8;
    leaves.castShadow = true;
    group.add(leaves);
    return group;
  }

  _createLamp() {
    const group = new THREE.Group();
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 3, 6),
      new THREE.MeshLambertMaterial({ color: 0x333333 })
    );
    pole.position.y = 1.5;
    group.add(pole);
    const light = new THREE.Mesh(
      new THREE.SphereGeometry(0.3, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffaa })
    );
    light.position.y = 3.2;
    group.add(light);
    // Actual point light
    const pointLight = new THREE.PointLight(0xffffaa, 0.5, 10);
    pointLight.position.y = 3.2;
    group.add(pointLight);
    return group;
  }

  // ── Raycasting (for build mode) ─────────────────────

  raycast(screenX, screenY) {
    const mouse = new THREE.Vector2(
      (screenX / window.innerWidth) * 2 - 1,
      -(screenY / window.innerHeight) * 2 + 1
    );
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(mouse, this.camera);

    const objects = [];
    this.scene.traverse((child) => {
      if (child.isMesh && (child.userData.isGround || child.userData.isBlock || child.userData.isCollidable)) {
        objects.push(child);
      }
    });

    const hits = raycaster.intersectObjects(objects, false);
    if (hits.length > 0) {
      return {
        point: hits[0].point,
        normal: hits[0].face.normal,
        object: hits[0].object
      };
    }
    return null;
  }

  // ── Ground/Surface height query ─────────────────────

  getGroundHeight(x, z) {
    // Cast a ray downward from high up
    const ray = new THREE.Raycaster(
      new THREE.Vector3(x, 100, z),
      new THREE.Vector3(0, -1, 0),
      0, 200
    );

    const targets = [];
    this.scene.traverse((child) => {
      if (child.isMesh && (child.userData.isGround || child.userData.isCollidable || child.userData.isBlock)) {
        targets.push(child);
      }
    });

    const hits = ray.intersectObjects(targets, false);
    if (hits.length > 0) {
      return hits[0].point.y;
    }
    return 0;
  }

  // ── Camera ──────────────────────────────────────────

  updateCamera(horizontalAngle, verticalAngle) {
    if (!this.localPlayer) return;

    // Smooth follow target
    this.cameraTarget.lerp(this.localPlayer.position, 0.1);

    const pitch = THREE.MathUtils.clamp(verticalAngle, 0.1, 1.2);
    const offsetX = Math.sin(horizontalAngle) * this.cameraDistance * Math.cos(pitch);
    const offsetZ = Math.cos(horizontalAngle) * this.cameraDistance * Math.cos(pitch);
    const offsetY = this.cameraDistance * Math.sin(pitch);

    this.camera.position.set(
      this.cameraTarget.x + offsetX,
      this.cameraTarget.y + offsetY,
      this.cameraTarget.z + offsetZ
    );
    this.camera.lookAt(this.cameraTarget.x, this.cameraTarget.y + 1.5, this.cameraTarget.z);
  }

  // ── Update loop ─────────────────────────────────────

  update(dt) {
    const t = Date.now();

    // Interpolate remote players
    for (const [id, remote] of this.remotePlayers) {
      const mesh = remote.mesh;
      mesh.position.x += (remote.targetX - mesh.position.x) * 0.15;
      mesh.position.y += (remote.targetY - mesh.position.y) * 0.15;
      mesh.position.z += (remote.targetZ - mesh.position.z) * 0.15;

      // Smooth rotation
      const targetRot = remote.targetRY || 0;
      let diff = targetRot - mesh.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      mesh.rotation.y += diff * 0.15;

      // Animation states for remote players
      this._animateAvatar(mesh, remote.animation, dt, t);
    }

    // Animate local player
    if (this.localPlayer) {
      this._animateAvatar(this.localPlayer, this.localPlayer.userData.animation, dt, t);
    }
  }

  _animateAvatar(group, anim, dt, t) {
    // Find body parts by position heuristic (arms at x ±0.6, legs at y ~0.4)
    const children = group.children;
    // Reset scale
    group.scale.set(1, 1, 1);

    switch (anim) {
      case 'walk': {
        // Walk bob
        const bob = Math.sin(t * 0.01) * 0.04;
        group.position.y += bob;
        // Arm/leg swing — animate children with matching positions
        for (const child of children) {
          if (!child.isMesh && !child.isGroup) continue;
          const px = child.position.x;
          const py = child.position.y;
          // Arms (at x ±0.6, y ~1.2)
          if (Math.abs(Math.abs(px) - 0.6) < 0.1 && Math.abs(py - 1.2) < 0.3) {
            child.rotation.x = Math.sin(t * 0.01) * 0.5 * Math.sign(px);
          }
          // Legs (at x ±0.22, y ~0.4)
          if (Math.abs(Math.abs(px) - 0.22) < 0.1 && Math.abs(py - 0.4) < 0.2) {
            child.rotation.x = Math.sin(t * 0.01) * 0.4 * -Math.sign(px);
          }
        }
        break;
      }
      case 'run': {
        const bob = Math.sin(t * 0.014) * 0.06;
        group.position.y += bob;
        for (const child of children) {
          if (!child.isMesh) continue;
          const px = child.position.x;
          const py = child.position.y;
          if (Math.abs(Math.abs(px) - 0.6) < 0.1 && Math.abs(py - 1.2) < 0.3) {
            child.rotation.x = Math.sin(t * 0.014) * 0.8 * Math.sign(px);
          }
          if (Math.abs(Math.abs(px) - 0.22) < 0.1 && Math.abs(py - 0.4) < 0.2) {
            child.rotation.x = Math.sin(t * 0.014) * 0.7 * -Math.sign(px);
          }
        }
        break;
      }
      case 'jump': {
        // Arms up
        for (const child of children) {
          if (!child.isMesh) continue;
          const px = child.position.x;
          const py = child.position.y;
          if (Math.abs(Math.abs(px) - 0.6) < 0.1 && Math.abs(py - 1.2) < 0.3) {
            child.rotation.x = -1.2;
            child.rotation.z = Math.sign(px) * -0.3;
          }
        }
        break;
      }
      case 'crouch': {
        // Squash down
        group.scale.set(1.05, 0.7, 1.05);
        break;
      }
      case 'dive': {
        // Lean forward dramatically
        group.scale.set(1, 1, 1);
        // tilt forward
        for (const child of children) {
          if (!child.isMesh) continue;
          const px = child.position.x;
          const py = child.position.y;
          // Arms back
          if (Math.abs(Math.abs(px) - 0.6) < 0.1 && Math.abs(py - 1.2) < 0.3) {
            child.rotation.x = 1.5;
          }
        }
        break;
      }
      case 'dance': {
        group.rotation.y += dt * 4;
        group.position.y += Math.abs(Math.sin(t * 0.006)) * 0.15;
        for (const child of children) {
          if (!child.isMesh) continue;
          const px = child.position.x;
          const py = child.position.y;
          if (Math.abs(Math.abs(px) - 0.6) < 0.1 && Math.abs(py - 1.2) < 0.3) {
            child.rotation.x = Math.sin(t * 0.008 + px) * 1.2;
            child.rotation.z = Math.sin(t * 0.006) * 0.5 * Math.sign(px);
          }
        }
        break;
      }
      case 'sit': {
        group.scale.set(1, 0.85, 1);
        for (const child of children) {
          if (!child.isMesh) continue;
          const px = child.position.x;
          const py = child.position.y;
          // Legs out
          if (Math.abs(Math.abs(px) - 0.22) < 0.1 && Math.abs(py - 0.4) < 0.2) {
            child.rotation.x = -1.2;
          }
        }
        break;
      }
      default: {
        // idle — subtle breathing
        const breathe = 1 + Math.sin(t * 0.003) * 0.01;
        group.scale.set(1, breathe, 1);
        // Reset arm/leg rotations
        for (const child of children) {
          if (!child.isMesh) continue;
          child.rotation.x *= 0.85; // smoothly return to 0
          child.rotation.z *= 0.85;
        }
        break;
      }
    }
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}
