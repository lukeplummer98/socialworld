/**
 * AvatarFactory — Creates Roblox-style blocky avatars
 * Modular: body, head, arms, legs, accessories
 * Low-poly for mobile performance
 */

import * as THREE from 'three';

// Default palette
const COLORS = {
  skin: 0xf5c6a0,
  shirt: 0x4bcffa,
  pants: 0x2d3436,
  shoes: 0x222222,
  hair: 0x4a3728,
  eyes: 0x222222
};

const SHIRT_COLORS = [0x4bcffa, 0xe94560, 0x26de81, 0xf7b731, 0xa55eea, 0xff6b6b, 0x54a0ff, 0xff9ff3];
const HAIR_COLORS = [0x4a3728, 0x1a1a1a, 0xf1c40f, 0xd35400, 0xe74c3c, 0x8e44ad, 0x2ecc71];
const SKIN_COLORS = [0xf5c6a0, 0xd4a574, 0x8d5524, 0xc68642, 0xffdbac, 0xf1c27d, 0x6b4226];

export class AvatarFactory {
  createAvatar(config = {}) {
    const group = new THREE.Group();
    group.userData.isAvatar = true;

    const skinColor = config.skinColor || COLORS.skin;
    const shirtColor = config.shirtColor || SHIRT_COLORS[Math.floor(Math.random() * SHIRT_COLORS.length)];
    const pantsColor = config.pantsColor || COLORS.pants;
    const hairColor = config.hairColor || HAIR_COLORS[Math.floor(Math.random() * HAIR_COLORS.length)];
    const hairStyle = config.hairStyle || 0;

    // Materials
    const skinMat = new THREE.MeshLambertMaterial({ color: skinColor });
    const shirtMat = new THREE.MeshLambertMaterial({ color: shirtColor });
    const pantsMat = new THREE.MeshLambertMaterial({ color: pantsColor });
    const shoesMat = new THREE.MeshLambertMaterial({ color: COLORS.shoes });
    const hairMat = new THREE.MeshLambertMaterial({ color: hairColor });
    const eyeMat = new THREE.MeshBasicMaterial({ color: COLORS.eyes });

    // ── HEAD ────────────────────────────────────────
    const headGroup = new THREE.Group();
    headGroup.position.y = 2.15;

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), skinMat);
    headGroup.add(head);

    // Eyes
    const eyeGeo = new THREE.BoxGeometry(0.12, 0.12, 0.05);
    const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
    leftEye.position.set(-0.18, 0.05, 0.46);
    headGroup.add(leftEye);
    const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
    rightEye.position.set(0.18, 0.05, 0.46);
    headGroup.add(rightEye);

    // Mouth (small smile)
    const mouthGeo = new THREE.BoxGeometry(0.25, 0.06, 0.05);
    const mouthMat = new THREE.MeshBasicMaterial({ color: 0xcc6666 });
    const mouth = new THREE.Mesh(mouthGeo, mouthMat);
    mouth.position.set(0, -0.18, 0.46);
    headGroup.add(mouth);

    // Hair
    this._addHair(headGroup, hairMat, hairStyle);

    group.add(headGroup);

    // ── TORSO ───────────────────────────────────────
    const torso = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 1.0, 0.5),
      shirtMat
    );
    torso.position.y = 1.2;
    torso.castShadow = true;
    group.add(torso);

    // ── ARMS ────────────────────────────────────────
    const armGeo = new THREE.BoxGeometry(0.3, 0.9, 0.3);
    const leftArm = new THREE.Mesh(armGeo, shirtMat);
    leftArm.position.set(-0.6, 1.2, 0);
    leftArm.castShadow = true;
    group.add(leftArm);

    const rightArm = new THREE.Mesh(armGeo, shirtMat);
    rightArm.position.set(0.6, 1.2, 0);
    rightArm.castShadow = true;
    group.add(rightArm);

    // Hands (skin-colored)
    const handGeo = new THREE.BoxGeometry(0.28, 0.2, 0.28);
    const leftHand = new THREE.Mesh(handGeo, skinMat);
    leftHand.position.set(-0.6, 0.65, 0);
    group.add(leftHand);
    const rightHand = new THREE.Mesh(handGeo, skinMat);
    rightHand.position.set(0.6, 0.65, 0);
    group.add(rightHand);

    // ── LEGS ────────────────────────────────────────
    const legGeo = new THREE.BoxGeometry(0.35, 0.8, 0.4);
    const leftLeg = new THREE.Mesh(legGeo, pantsMat);
    leftLeg.position.set(-0.22, 0.4, 0);
    leftLeg.castShadow = true;
    group.add(leftLeg);

    const rightLeg = new THREE.Mesh(legGeo, pantsMat);
    rightLeg.position.set(0.22, 0.4, 0);
    rightLeg.castShadow = true;
    group.add(rightLeg);

    // Shoes
    const shoeGeo = new THREE.BoxGeometry(0.38, 0.15, 0.5);
    const leftShoe = new THREE.Mesh(shoeGeo, shoesMat);
    leftShoe.position.set(-0.22, 0.08, 0.03);
    group.add(leftShoe);
    const rightShoe = new THREE.Mesh(shoeGeo, shoesMat);
    rightShoe.position.set(0.22, 0.08, 0.03);
    group.add(rightShoe);

    // ── Accessories ─────────────────────────────────
    if (config.hat) this._addHat(group, config.hat);
    if (config.backpack) this._addBackpack(group);

    // Shadow
    group.traverse((child) => {
      if (child.isMesh) child.castShadow = true;
    });

    return group;
  }

  _addHair(headGroup, hairMat, style) {
    switch (style) {
      case 1: { // Flat top
        const hair = new THREE.Mesh(
          new THREE.BoxGeometry(0.95, 0.3, 0.95),
          hairMat
        );
        hair.position.y = 0.55;
        headGroup.add(hair);
        break;
      }
      case 2: { // Spiky
        for (let i = 0; i < 5; i++) {
          const spike = new THREE.Mesh(
            new THREE.ConeGeometry(0.15, 0.4, 4),
            hairMat
          );
          spike.position.set(
            (Math.random() - 0.5) * 0.6,
            0.6 + Math.random() * 0.15,
            (Math.random() - 0.5) * 0.6
          );
          spike.rotation.z = (Math.random() - 0.5) * 0.3;
          headGroup.add(spike);
        }
        break;
      }
      case 3: { // Long back
        const top = new THREE.Mesh(
          new THREE.BoxGeometry(0.95, 0.15, 0.96),
          hairMat
        );
        top.position.y = 0.5;
        headGroup.add(top);
        const back = new THREE.Mesh(
          new THREE.BoxGeometry(0.9, 0.7, 0.15),
          hairMat
        );
        back.position.set(0, 0.1, -0.5);
        headGroup.add(back);
        break;
      }
      default: { // Default cap hair
        const hair = new THREE.Mesh(
          new THREE.BoxGeometry(0.96, 0.2, 0.96),
          hairMat
        );
        hair.position.y = 0.52;
        headGroup.add(hair);
        // Fringe
        const fringe = new THREE.Mesh(
          new THREE.BoxGeometry(0.96, 0.25, 0.15),
          hairMat
        );
        fringe.position.set(0, 0.35, 0.45);
        headGroup.add(fringe);
        break;
      }
    }
  }

  _addHat(group, hatType) {
    switch (hatType) {
      case 'cap': {
        const brim = new THREE.Mesh(
          new THREE.BoxGeometry(1.1, 0.08, 0.6),
          new THREE.MeshLambertMaterial({ color: 0xe94560 })
        );
        brim.position.set(0, 2.65, 0.3);
        group.add(brim);
        const crown = new THREE.Mesh(
          new THREE.BoxGeometry(0.95, 0.35, 0.95),
          new THREE.MeshLambertMaterial({ color: 0xe94560 })
        );
        crown.position.set(0, 2.8, 0);
        group.add(crown);
        break;
      }
      case 'tophat': {
        const hat = new THREE.Mesh(
          new THREE.CylinderGeometry(0.35, 0.35, 0.7, 8),
          new THREE.MeshLambertMaterial({ color: 0x111111 })
        );
        hat.position.y = 3.0;
        group.add(hat);
        const brim = new THREE.Mesh(
          new THREE.CylinderGeometry(0.55, 0.55, 0.06, 8),
          new THREE.MeshLambertMaterial({ color: 0x111111 })
        );
        brim.position.y = 2.65;
        group.add(brim);
        break;
      }
    }
  }

  _addBackpack(group) {
    const bp = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 0.7, 0.3),
      new THREE.MeshLambertMaterial({ color: 0xe94560 })
    );
    bp.position.set(0, 1.3, -0.4);
    bp.castShadow = true;
    group.add(bp);
  }
}
