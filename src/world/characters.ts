import * as THREE from 'three';

export interface CharacterConfig {
  jacketColor: number;
  pantsColor: number;
  skinColor: number;
  hasRaincoatCap: boolean;
  hasFlashlight: boolean;
  hasLongHair?: boolean;
  faceTexture?: THREE.Texture;
  jacketTexture?: THREE.Texture;
}

/**
 * Low-poly PS1/PS2 anatomical human character styled after Fears to Fathom:
 * tapered limbs, neck & shoulder collar, faceted head with 3D nose bridge,
 * textured jacket folds, and subtle breathing/idle + walking animation.
 */
export class LowPolyCharacter {
  public readonly group: THREE.Group;
  private bodyRoot: THREE.Group;
  private leftLeg: THREE.Group;
  private rightLeg: THREE.Group;
  private leftArm: THREE.Group;
  private rightArm: THREE.Group;
  private headGroup: THREE.Group;
  public flashlight: THREE.SpotLight | null = null;
  public flashlightTarget: THREE.Object3D | null = null;

  private walkPhase = 0;
  private idlePhase = Math.random() * 6.28;
  private isMoving = false;
  private stepCallbackTimer = 0;

  constructor(config: CharacterConfig) {
    this.group = new THREE.Group();
    this.bodyRoot = new THREE.Group();
    this.group.add(this.bodyRoot);

    const jacketMat = new THREE.MeshStandardMaterial({
      color: config.jacketTexture ? 0xffffff : config.jacketColor,
      map: config.jacketTexture ?? null,
      roughness: config.hasRaincoatCap ? 0.34 : 0.84,
      metalness: config.hasRaincoatCap ? 0.14 : 0.04
    });
    const pantsMat = new THREE.MeshStandardMaterial({
      color: config.pantsColor,
      roughness: 0.9
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: config.skinColor,
      roughness: 0.78
    });
    const shoeMat = new THREE.MeshStandardMaterial({
      color: 0x16181a,
      roughness: 0.58
    });

    // Pelvis / Hips (tapered low-poly)
    const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.19, 0.18, 7), pantsMat);
    pelvis.scale.set(1.25, 1, 0.78);
    pelvis.position.y = 0.84;
    this.bodyRoot.add(pelvis);

    // Anatomical tapered legs (thigh + calf + shoe)
    const buildLeg = (xOffset: number) => {
      const leg = new THREE.Group();
      leg.position.set(xOffset, 0.82, 0);
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.075, 0.42, 6), pantsMat);
      thigh.position.y = -0.21;
      thigh.castShadow = true;
      const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.056, 0.37, 6), pantsMat);
      calf.position.y = -0.58;
      calf.castShadow = true;
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.09, 0.26), shoeMat);
      shoe.position.set(0, -0.78, 0.05);
      leg.add(thigh, calf, shoe);
      return leg;
    };
    this.leftLeg = buildLeg(-0.115);
    this.rightLeg = buildLeg(0.115);

    // Tapered chest / jacket torso + sloped shoulders + collar
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.58, 7), jacketMat);
    torso.scale.set(1.18, 1, 0.68);
    torso.position.y = 1.19;
    torso.castShadow = true;

    const shoulders = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.12, 0.24), jacketMat);
    shoulders.position.y = 1.44;
    shoulders.castShadow = true;

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.1, 7), jacketMat);
    collar.position.y = 1.51;

    this.bodyRoot.add(torso, shoulders, collar);

    // Longer wet raincoat coat-tail if intruder
    if (config.hasRaincoatCap) {
      const coatHem = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.26, 0.36, 7), jacketMat);
      coatHem.scale.set(1.18, 1, 0.78);
      coatHem.position.y = 0.78;
      this.bodyRoot.add(coatHem);
    }

    // Articulated low-poly arms (upper arm + forearm + tapered hand)
    const buildArm = (xOffset: number) => {
      const arm = new THREE.Group();
      arm.position.set(xOffset, 1.43, 0);
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.058, 0.31, 6), jacketMat);
      upper.position.y = -0.15;
      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.045, 0.28, 6), jacketMat);
      forearm.position.set(0, -0.42, 0.02);
      forearm.rotation.x = -0.12;
      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.1, 0.085), skinMat);
      hand.position.set(0, -0.58, 0.04);
      arm.add(upper, forearm, hand);
      return arm;
    };
    this.leftArm = buildArm(-0.29);
    this.rightArm = buildArm(0.29);

    // Neck + Low-Poly Rounded/Faceted Head + 3D Nose + Ear silhouettes
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.068, 0.11, 6), skinMat);
    neck.position.y = 1.54;
    this.bodyRoot.add(neck);

    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 1.58, 0);

    // Slightly taller oval PS1 head with retro pixelated face texture on front
    const faceMat = config.faceTexture
      ? new THREE.MeshStandardMaterial({ map: config.faceTexture, roughness: 0.78 })
      : skinMat;
    const headBase = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.102, 0.26, 8), skinMat);
    headBase.scale.set(0.95, 1, 1.05);
    headBase.position.y = 0.14;
    headBase.castShadow = true;

    // Front face plane contoured flush onto head front for razor-sharp PS1 portrait look
    const facePlane = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.23), faceMat);
    facePlane.position.set(0, 0.14, 0.122);

    // Small low-poly nose bridge
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.055, 4), skinMat);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 0.13, 0.135);

    this.headGroup.add(headBase, facePlane, nose);

    if (config.hasRaincoatCap) {
      // Dark hood draped around head + deep baseball cap brim casting shadow over eyes
      const capMat = new THREE.MeshStandardMaterial({ color: 0x0e1114, roughness: 0.72 });
      const hoodBack = new THREE.Mesh(new THREE.CylinderGeometry(0.142, 0.155, 0.3, 7, 1, false, Math.PI * 0.4, Math.PI * 1.2), jacketMat);
      hoodBack.position.set(0, 0.15, -0.01);
      const capCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.122, 0.132, 0.11, 8), capMat);
      capCrown.position.set(0, 0.25, 0.01);
      const brim = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.024, 0.16), capMat);
      brim.rotation.x = 0.14;
      brim.position.set(0, 0.215, 0.15);
      this.headGroup.add(hoodBack, capCrown, brim);
    } else if (config.hasLongHair) {
      const hairMat = new THREE.MeshStandardMaterial({ color: 0x161211, roughness: 0.88 });
      const hairTop = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.135, 0.13, 8), hairMat);
      hairTop.position.set(0, 0.23, -0.01);
      const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.13), hairMat);
      hairBack.position.set(0, 0.08, -0.09);
      this.headGroup.add(hairTop, hairBack);
    } else {
      const hairMat = new THREE.MeshStandardMaterial({ color: 0x191614, roughness: 0.9 });
      const hairTop = new THREE.Mesh(new THREE.CylinderGeometry(0.126, 0.128, 0.11, 8), hairMat);
      hairTop.position.set(0, 0.245, -0.01);
      this.headGroup.add(hairTop);
    }

    // Intruder Flashlight
    if (config.hasFlashlight) {
      const torchBody = new THREE.Mesh(
        new THREE.CylinderGeometry(0.026, 0.032, 0.21, 8),
        new THREE.MeshStandardMaterial({ color: 0x1e2226, metalness: 0.55, roughness: 0.38 })
      );
      torchBody.rotation.x = Math.PI / 2;
      torchBody.position.set(0, -0.58, 0.13);
      const lens = new THREE.Mesh(
        new THREE.CylinderGeometry(0.024, 0.024, 0.02, 8),
        new THREE.MeshBasicMaterial({ color: 0xfff5d6 })
      );
      lens.rotation.x = Math.PI / 2;
      lens.position.set(0, -0.58, 0.24);
      this.rightArm.add(torchBody, lens);

      this.flashlight = new THREE.SpotLight(0xfff1cc, 0, 12.5, Math.PI / 5.0, 0.46, 1.38);
      this.flashlight.position.set(0, -0.58, 0.26);
      this.flashlight.castShadow = true;
      this.flashlight.shadow.mapSize.set(256, 256);

      this.flashlightTarget = new THREE.Object3D();
      this.flashlightTarget.position.set(0, -0.68, 4.5);
      this.rightArm.add(this.flashlight, this.flashlightTarget);
      this.flashlight.target = this.flashlightTarget;
    }

    this.bodyRoot.add(this.leftLeg, this.rightLeg, this.leftArm, this.rightArm, this.headGroup);
  }

  public setFlashlightOn(on: boolean, intensity = 6.2): void {
    if (this.flashlight) {
      this.flashlight.intensity = on ? intensity : 0;
    }
  }

  public setHeadYaw(yaw: number): void {
    this.headGroup.rotation.y = yaw;
  }

  public setSweepFlashlight(yawOffset: number): void {
    if (!this.flashlightTarget) return;
    this.rightArm.rotation.x = -1.15;
    this.rightArm.rotation.y = yawOffset;
  }

  public moveTowards(
    target: THREE.Vector3,
    speed: number,
    dt: number,
    onStep?: () => void
  ): boolean {
    const pos = this.group.position;
    const dx = target.x - pos.x;
    const dz = target.z - pos.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 0.08) {
      this.isMoving = false;
      return true;
    }

    this.isMoving = true;
    const step = Math.min(dist, speed * dt);
    pos.x += (dx / dist) * step;
    pos.z += (dz / dist) * step;

    const targetYaw = Math.atan2(dx, dz);
    let diff = targetYaw - this.group.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.group.rotation.y += diff * Math.min(1, dt * 8);

    this.stepCallbackTimer -= dt;
    if (this.stepCallbackTimer <= 0) {
      onStep?.();
      this.stepCallbackTimer = 0.56 / Math.max(0.6, speed / 1.4);
    }

    return false;
  }

  public facePoint(point: THREE.Vector3, dt: number): void {
    const dx = point.x - this.group.position.x;
    const dz = point.z - this.group.position.z;
    const targetYaw = Math.atan2(dx, dz);
    let diff = targetYaw - this.group.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.group.rotation.y += diff * Math.min(1, dt * 6);
  }

  public updateAnimation(dt: number, holdingTorch = false): void {
    this.idlePhase += dt * 1.9;
    // Subtle lifelike breathing motion even when standing still (very Fears to Fathom!)
    const breathe = Math.sin(this.idlePhase) * 0.012;

    if (this.isMoving) {
      this.walkPhase += dt * 7.5;
      const swing = Math.sin(this.walkPhase) * 0.44;
      this.leftLeg.rotation.x = swing;
      this.rightLeg.rotation.x = -swing;
      this.leftArm.rotation.x = -swing * 0.65;
      if (!holdingTorch) {
        this.rightArm.rotation.x = swing * 0.65;
      }
      this.bodyRoot.position.y = Math.abs(Math.cos(this.walkPhase)) * 0.025;
    } else {
      this.leftLeg.rotation.x *= Math.max(0, 1 - dt * 10);
      this.rightLeg.rotation.x *= Math.max(0, 1 - dt * 10);
      this.leftArm.rotation.x *= Math.max(0, 1 - dt * 10);
      if (!holdingTorch) {
        this.rightArm.rotation.x *= Math.max(0, 1 - dt * 10);
      }
      this.bodyRoot.position.y = breathe;
    }
    this.isMoving = false;
  }
}
