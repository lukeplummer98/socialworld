/**
 * MapBuilder — Generates the world map with buildings, stores, stairs, ramps
 * All geometry is low-poly for mobile performance.
 * Every solid surface is added to the colliders array for physics.
 */

import * as THREE from 'three';

export class MapBuilder {
  constructor(scene, colliders) {
    this.scene = scene;
    this.colliders = colliders;
  }

  buildDefaultMap() {
    this._buildTownSquare();
    this._buildStaircase(-12, 0, -8);
    this._buildStaircase(12, 0, -8);
    this._buildStore(-20, 0, -15, 'Clothing Store', 0xe94560);
    this._buildStore(20, 0, -15, 'Pet Shop', 0x26de81);
    this._buildHouse(-25, 0, 10, 0x54a0ff);
    this._buildHouse(25, 0, 10, 0xf7b731);
    this._buildApartment(0, 0, -30);
    this._buildPark(30, 0, -35);
    this._buildCafe(-30, 0, -35);
    this._buildPlatformCourse(0, 0, 25);
    this._buildWalls();
    this._scatterTrees();
    this._addStreetLamps();
    this._buildPaths();
  }

  // ── Helpers ─────────────────────────────────────────

  _box(x, y, z, w, h, d, color, opts = {}) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mat = new THREE.MeshLambertMaterial({ color });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y + h / 2, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.isCollidable = true;
    if (opts.name) mesh.name = opts.name;
    this.scene.add(mesh);
    this.colliders.push(mesh);
    return mesh;
  }

  _cylinder(x, y, z, r, h, color) {
    const geo = new THREE.CylinderGeometry(r, r, h, 8);
    const mat = new THREE.MeshLambertMaterial({ color });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y + h / 2, z);
    mesh.castShadow = true;
    this.scene.add(mesh);
    return mesh;
  }

  _label(text, x, y, z, scale = 1) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.roundRect(8, 8, 496, 112, 16);
    ctx.fill();
    ctx.font = 'bold 48px sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 64);

    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(x, y, z);
    sprite.scale.set(4 * scale, 1 * scale, 1);
    this.scene.add(sprite);
  }

  // ── Town Square (central area) ──────────────────────

  _buildTownSquare() {
    // Central platform
    const plazaGeo = new THREE.CylinderGeometry(8, 8, 0.15, 16);
    const plazaMat = new THREE.MeshLambertMaterial({ color: 0xccbbaa });
    const plaza = new THREE.Mesh(plazaGeo, plazaMat);
    plaza.position.set(0, 0.075, 0);
    plaza.receiveShadow = true;
    plaza.userData.isGround = true;
    plaza.userData.isCollidable = true;
    this.scene.add(plaza);
    this.colliders.push(plaza);

    // Fountain in center
    this._cylinder(0, 0.15, 0, 2, 0.6, 0x999999);
    const waterGeo = new THREE.CylinderGeometry(1.8, 1.8, 0.1, 12);
    const waterMat = new THREE.MeshLambertMaterial({ color: 0x4bcffa, transparent: true, opacity: 0.6 });
    const water = new THREE.Mesh(waterGeo, waterMat);
    water.position.set(0, 0.85, 0);
    this.scene.add(water);

    // Fountain pillar
    this._cylinder(0, 0.75, 0, 0.3, 1.5, 0x777777);

    this._label('Town Square', 0, 5, 0);
  }

  // ── Staircase ───────────────────────────────────────

  _buildStaircase(ox, oy, oz) {
    const steps = 6;
    const stepW = 3;
    const stepH = 0.4;
    const stepD = 0.8;

    for (let i = 0; i < steps; i++) {
      this._box(
        ox, oy + i * stepH, oz - i * stepD,
        stepW, stepH, stepD,
        i % 2 === 0 ? 0x888888 : 0x999999
      );
    }

    // Landing platform at top
    const topY = oy + steps * stepH;
    const topZ = oz - steps * stepD;
    this._box(ox, topY, topZ - 2, 5, 0.3, 4, 0x777777);

    this._label('Stairs', ox, topY + 3, topZ - 2, 0.6);
  }

  // ── Store ───────────────────────────────────────────

  _buildStore(ox, oy, oz, name, accentColor) {
    const w = 10, h = 5, d = 8;

    // Floor
    this._box(ox, oy, oz, w, 0.2, d, 0xddccbb);

    // Back wall
    this._box(ox, oy + 0.2, oz - d / 2 + 0.15, w, h, 0.3, 0xeeeeee);

    // Left wall
    this._box(ox - w / 2 + 0.15, oy + 0.2, oz, 0.3, h, d, 0xeeeeee);

    // Right wall
    this._box(ox + w / 2 - 0.15, oy + 0.2, oz, 0.3, h, d, 0xeeeeee);

    // Roof
    this._box(ox, oy + h + 0.2, oz, w + 0.5, 0.3, d + 0.5, accentColor);

    // Front counter
    this._box(ox, oy + 0.2, oz + d / 2 - 1.5, w * 0.6, 1.2, 0.5, 0x8B4513);

    // Sign
    this._label(name, ox, oy + h + 2, oz + d / 2, 0.8);

    // Awning
    const awningGeo = new THREE.BoxGeometry(w + 1, 0.15, 2.5);
    const awningMat = new THREE.MeshLambertMaterial({ color: accentColor, transparent: true, opacity: 0.85 });
    const awning = new THREE.Mesh(awningGeo, awningMat);
    awning.position.set(ox, oy + h - 0.5, oz + d / 2 + 0.8);
    awning.rotation.x = -0.15;
    this.scene.add(awning);

    // Shelves inside
    for (let i = 0; i < 3; i++) {
      this._box(
        ox - 3 + i * 3, oy + 0.2, oz - d / 2 + 1.5,
        1.5, 2.5, 0.5, 0xccaa88
      );
    }

    // Steps to enter
    this._box(ox, oy, oz + d / 2 + 0.5, 3, 0.15, 1, 0xaaaaaa);
  }

  // ── House ───────────────────────────────────────────

  _buildHouse(ox, oy, oz, roofColor) {
    const w = 7, h = 4, d = 7;

    // Floor
    this._box(ox, oy, oz, w, 0.2, d, 0xddccbb);

    // Walls
    this._box(ox, oy + 0.2, oz - d / 2 + 0.15, w, h, 0.3, 0xf5e6ca); // back
    this._box(ox - w / 2 + 0.15, oy + 0.2, oz, 0.3, h, d, 0xf5e6ca); // left
    this._box(ox + w / 2 - 0.15, oy + 0.2, oz, 0.3, h, d, 0xf5e6ca); // right
    // Front wall with door gap — two pieces
    this._box(ox - 2.2, oy + 0.2, oz + d / 2 - 0.15, 2.5, h, 0.3, 0xf5e6ca);
    this._box(ox + 2.2, oy + 0.2, oz + d / 2 - 0.15, 2.5, h, 0.3, 0xf5e6ca);
    // Above door
    this._box(ox, oy + 3.2, oz + d / 2 - 0.15, 2, 1, 0.3, 0xf5e6ca);

    // Roof (pyramid-ish)
    const roofGeo = new THREE.ConeGeometry(5.5, 2.5, 4);
    const roofMat = new THREE.MeshLambertMaterial({ color: roofColor });
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.set(ox, oy + h + 1.45, oz);
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    this.scene.add(roof);

    // Door frame
    this._box(ox, oy + 0.2, oz + d / 2 - 0.1, 1.8, 0.1, 0.3, 0x8B4513);

    // Window (left wall)
    const windowMat = new THREE.MeshLambertMaterial({ color: 0x87CEEB, transparent: true, opacity: 0.5 });
    const windowGeo = new THREE.PlaneGeometry(1.5, 1.2);
    const win = new THREE.Mesh(windowGeo, windowMat);
    win.position.set(ox - w / 2 + 0.2, oy + 2.8, oz);
    win.rotation.y = Math.PI / 2;
    this.scene.add(win);

    // Porch step
    this._box(ox, oy, oz + d / 2 + 0.5, 3, 0.2, 1, 0xaaaaaa);
  }

  // ── Apartment Block ─────────────────────────────────

  _buildApartment(ox, oy, oz) {
    const w = 16, d = 8;
    const floors = 3;
    const floorH = 4;

    for (let f = 0; f < floors; f++) {
      const fy = oy + f * floorH;
      const shade = 0xcccccc - f * 0x111111;

      // Floor slab
      this._box(ox, fy, oz, w, 0.25, d, 0xbbbbbb);

      // Back wall
      this._box(ox, fy + 0.25, oz - d / 2 + 0.15, w, floorH - 0.25, 0.3, shade);

      // Side walls
      this._box(ox - w / 2 + 0.15, fy + 0.25, oz, 0.3, floorH - 0.25, d, shade);
      this._box(ox + w / 2 - 0.15, fy + 0.25, oz, 0.3, floorH - 0.25, d, shade);

      // Windows on front
      for (let wi = -2; wi <= 2; wi++) {
        const windowMat = new THREE.MeshLambertMaterial({ color: 0xffffcc, transparent: true, opacity: 0.4 });
        const windowGeo = new THREE.PlaneGeometry(1.2, 1.5);
        const win = new THREE.Mesh(windowGeo, windowMat);
        win.position.set(ox + wi * 3, fy + 2.5, oz + d / 2 + 0.01);
        this.scene.add(win);
      }
    }

    // Roof
    this._box(ox, oy + floors * floorH, oz, w + 0.5, 0.3, d + 0.5, 0x666666);

    // Entry stairs
    for (let s = 0; s < 3; s++) {
      this._box(ox, oy + s * 0.3, oz + d / 2 + 1 + s * 0.6, 4, 0.3, 0.6, 0x999999);
    }

    // Interior stairs (between floors)
    for (let f = 0; f < floors - 1; f++) {
      const fy = oy + f * floorH + 0.25;
      for (let s = 0; s < 8; s++) {
        this._box(
          ox - w / 2 + 2, fy + s * (floorH / 8),
          oz - d / 2 + 1.5 + s * 0.6,
          2, 0.25, 0.6, 0xaaaaaa
        );
      }
    }

    this._label('Apartments', ox, oy + floors * floorH + 2, oz + d / 2, 0.8);
  }

  // ── Park ────────────────────────────────────────────

  _buildPark(ox, oy, oz) {
    // Grass area
    const grassGeo = new THREE.CircleGeometry(10, 16);
    const grassMat = new THREE.MeshLambertMaterial({ color: 0x5a9e3f });
    const grass = new THREE.Mesh(grassGeo, grassMat);
    grass.rotation.x = -Math.PI / 2;
    grass.position.set(ox, 0.02, oz);
    grass.receiveShadow = true;
    this.scene.add(grass);

    // Benches
    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * Math.PI * 2;
      const bx = ox + Math.cos(angle) * 7;
      const bz = oz + Math.sin(angle) * 7;
      this._buildBench(bx, 0, bz, angle + Math.PI);
    }

    // Trees
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2 + 0.3;
      const tx = ox + Math.cos(angle) * 5;
      const tz = oz + Math.sin(angle) * 5;
      this._buildTree(tx, 0, tz);
    }

    // Playground — climbable platforms
    this._box(ox - 3, 0, oz, 2, 1, 2, 0xf7b731);
    this._box(ox - 1, 0, oz, 2, 2, 2, 0xe94560);
    this._box(ox + 1, 0, oz, 2, 3, 2, 0x4bcffa);

    this._label('Park', ox, 5, oz, 0.7);
  }

  // ── Cafe ────────────────────────────────────────────

  _buildCafe(ox, oy, oz) {
    const w = 9, h = 4, d = 7;

    // Floor
    this._box(ox, oy, oz, w, 0.2, d, 0xf5e6ca);

    // Walls (three sides, open front)
    this._box(ox, oy + 0.2, oz - d / 2 + 0.15, w, h, 0.3, 0xf0e0c8);
    this._box(ox - w / 2 + 0.15, oy + 0.2, oz, 0.3, h, d, 0xf0e0c8);
    this._box(ox + w / 2 - 0.15, oy + 0.2, oz, 0.3, h, d, 0xf0e0c8);

    // Roof
    this._box(ox, oy + h + 0.2, oz, w + 0.5, 0.25, d + 0.5, 0xd35400);

    // Counter
    this._box(ox, oy + 0.2, oz - 1, w * 0.5, 1.2, 0.5, 0x8B4513);

    // Tables outside
    for (let i = -1; i <= 1; i++) {
      this._box(ox + i * 3, oy, oz + d / 2 + 2, 1.5, 0.9, 1.5, 0xccaa88);
      // Chairs (small boxes)
      this._box(ox + i * 3 + 0.8, oy, oz + d / 2 + 2.8, 0.5, 0.5, 0.5, 0x8B4513);
      this._box(ox + i * 3 - 0.8, oy, oz + d / 2 + 2.8, 0.5, 0.5, 0.5, 0x8B4513);
    }

    // Awning
    const awningGeo = new THREE.BoxGeometry(w + 1, 0.12, 3);
    const awningMat = new THREE.MeshLambertMaterial({ color: 0xd35400, transparent: true, opacity: 0.85 });
    const awning = new THREE.Mesh(awningGeo, awningMat);
    awning.position.set(ox, oy + h - 0.3, oz + d / 2 + 1);
    awning.rotation.x = -0.1;
    this.scene.add(awning);

    // Entry step
    this._box(ox, oy, oz + d / 2 + 0.4, 3, 0.15, 0.8, 0xaaaaaa);

    this._label('Café', ox, oy + h + 2, oz + d / 2 + 1, 0.7);
  }

  // ── Platform / Parkour Course ───────────────────────

  _buildPlatformCourse(ox, oy, oz) {
    // Series of platforms to jump between
    const platforms = [
      { x: 0, y: 0, z: 0, w: 3, h: 0.5, d: 3, c: 0xe94560 },
      { x: 4, y: 0.8, z: 0, w: 2.5, h: 0.5, d: 2.5, c: 0xf7b731 },
      { x: 7, y: 1.8, z: -1, w: 2, h: 0.5, d: 2, c: 0x26de81 },
      { x: 7, y: 3, z: -4, w: 2, h: 0.5, d: 2, c: 0x4bcffa },
      { x: 4, y: 4.2, z: -6, w: 2.5, h: 0.5, d: 2.5, c: 0xa55eea },
      { x: 0, y: 5.5, z: -6, w: 3, h: 0.5, d: 3, c: 0xff6b6b },
      { x: -4, y: 6.8, z: -4, w: 2, h: 0.5, d: 2, c: 0xf7b731 },
      { x: -4, y: 8, z: 0, w: 4, h: 0.5, d: 4, c: 0x54a0ff },
    ];

    for (const p of platforms) {
      this._box(ox + p.x, oy + p.y, oz + p.z, p.w, p.h, p.d, p.c);
    }

    // Steps leading to first platform
    for (let i = 0; i < 2; i++) {
      this._box(ox - 1, oy + i * 0.25, oz + 2 + i * 0.6, 2, 0.25, 0.6, 0x999999);
    }

    this._label('Parkour', ox, oy + 10, oz - 3, 0.7);
  }

  // ── Low Walls / Boundaries ──────────────────────────

  _buildWalls() {
    const size = 45;
    const wallH = 2;
    const wallThick = 0.5;

    // North
    this._box(0, 0, -size, size * 2, wallH, wallThick, 0x999999);
    // South
    this._box(0, 0, size, size * 2, wallH, wallThick, 0x999999);
    // East
    this._box(size, 0, 0, wallThick, wallH, size * 2, 0x999999);
    // West
    this._box(-size, 0, 0, wallThick, wallH, size * 2, 0x999999);
  }

  // ── Paths (flat lighter ground) ─────────────────────

  _buildPaths() {
    const pathColor = 0xbbaa88;
    const pathH = 0.05;

    // Main E-W path
    this._box(0, 0, 0, 80, pathH, 3, pathColor);
    // Main N-S path
    this._box(0, 0, 0, 3, pathH, 80, pathColor);
    // Diagonal to cafe
    for (let i = 0; i < 10; i++) {
      this._box(-3 - i * 2.5, 0, -3 - i * 2.5, 3, pathH, 3, pathColor);
    }
    // Diagonal to park
    for (let i = 0; i < 10; i++) {
      this._box(3 + i * 2.5, 0, -3 - i * 2.5, 3, pathH, 3, pathColor);
    }
  }

  // ── Small Structures ────────────────────────────────

  _buildBench(x, y, z, angle) {
    const group = new THREE.Group();
    // Seat
    const seat = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.1, 0.5),
      new THREE.MeshLambertMaterial({ color: 0x8B4513 })
    );
    seat.position.y = 0.5;
    seat.castShadow = true;
    seat.userData.isCollidable = true;
    group.add(seat);

    // Back
    const back = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.6, 0.08),
      new THREE.MeshLambertMaterial({ color: 0x8B4513 })
    );
    back.position.set(0, 0.8, -0.22);
    back.castShadow = true;
    group.add(back);

    // Legs
    const legGeo = new THREE.BoxGeometry(0.08, 0.5, 0.08);
    const legMat = new THREE.MeshLambertMaterial({ color: 0x333333 });
    for (const dx of [-0.6, 0.6]) {
      for (const dz of [-0.18, 0.18]) {
        const leg = new THREE.Mesh(legGeo, legMat);
        leg.position.set(dx, 0.25, dz);
        group.add(leg);
      }
    }

    group.position.set(x, y, z);
    group.rotation.y = angle;
    this.scene.add(group);

    // Add the seat to colliders (so you can stand on it)
    seat.userData.isCollidable = true;
    // We need world-space for collider; update matrices
    group.updateMatrixWorld(true);
    this.colliders.push(seat);
  }

  _buildTree(x, y, z) {
    const group = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.3, 2.5, 6),
      new THREE.MeshLambertMaterial({ color: 0x8B4513 })
    );
    trunk.position.y = 1.25;
    trunk.castShadow = true;
    group.add(trunk);

    const leaves = new THREE.Mesh(
      new THREE.SphereGeometry(1.5, 6, 6),
      new THREE.MeshLambertMaterial({ color: 0x228B22 })
    );
    leaves.position.y = 3.2;
    leaves.castShadow = true;
    group.add(leaves);

    group.position.set(x, y, z);
    this.scene.add(group);
  }

  // ── Scatter Trees ───────────────────────────────────

  _scatterTrees() {
    const positions = [
      [-8, 0, 10], [8, 0, 10], [-15, 0, 5], [15, 0, 5],
      [-10, 0, -5], [10, 0, -5], [-35, 0, 5], [35, 0, 5],
      [-38, 0, -10], [38, 0, -10], [-5, 0, 20], [5, 0, 20],
      [-15, 0, 25], [15, 0, 25], [-30, 0, 25], [30, 0, 25],
    ];
    for (const [x, y, z] of positions) {
      this._buildTree(x, y, z);
    }
  }

  // ── Street Lamps ────────────────────────────────────

  _addStreetLamps() {
    const positions = [
      [-10, 0, 2], [10, 0, 2], [-10, 0, -2], [10, 0, -2],
      [-2, 0, 10], [2, 0, 10], [-2, 0, -10], [2, 0, -10],
      [-20, 0, 2], [20, 0, 2], [-20, 0, -2], [20, 0, -2],
    ];
    for (const [x, y, z] of positions) {
      this._buildLamp(x, y, z);
    }
  }

  _buildLamp(x, y, z) {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 4, 6),
      new THREE.MeshLambertMaterial({ color: 0x333333 })
    );
    pole.position.set(x, y + 2, z);
    pole.castShadow = true;
    this.scene.add(pole);

    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffaa })
    );
    bulb.position.set(x, y + 4.1, z);
    this.scene.add(bulb);

    const light = new THREE.PointLight(0xffeecc, 0.4, 12);
    light.position.set(x, y + 4, z);
    this.scene.add(light);
  }
}
