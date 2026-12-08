import * as THREE from 'three';
import type { AABB, HidingSpot, Interactable } from '../types';

export class PlayerController {
  public readonly camera: THREE.PerspectiveCamera;
  public readonly position = new THREE.Vector3(-3.3, 0, -2.6);
  public yaw = -Math.PI / 2; // Facing +X toward counter & store interior
  public pitch = -0.05;

  public isCrouching = false;
  public isRunning = false;
  public noiseLevel = 0;
  public activeHidingSpot: HidingSpot | null = null;
  public sensitivity = 1.0;

  private readonly keys = new Set<string>();
  private readonly keyChars = new Set<string>();
  private readonly raycaster = new THREE.Raycaster();
  private readonly centerNdc = new THREE.Vector2(0, 0);

  private eyeHeight = 1.62;
  private headBobPhase = 0;
  private stepTimer = 0;
  private shakeIntensity = 0;
  private targetFov = 68;
  private readonly viewmodelGroup = new THREE.Group();
  private heldBoxMesh: THREE.Mesh | null = null;
  private heldPhoneMesh: THREE.Group | null = null;
  private readonly playerRadius = 0.28;
  private colliders: AABB[];
  private pointerLocked = false;
  private draggingLook = false;
  private lastMouseX = 0;
  private lastMouseY = 0;
  private controlsEnabled = false;
  private virtualMoveX = 0;
  private virtualMoveZ = 0;
  private virtualSprint = false;
  private virtualBreathHold = false;

  constructor(private readonly canvas: HTMLCanvasElement, colliders: AABB[]) {
    this.colliders = colliders;
    this.camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.08, 60);
    this.camera.rotation.order = 'YXZ';
    this.camera.add(this.viewmodelGroup);
    this.syncCamera();

    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      this.keys.add(e.code);
      this.keyChars.add(k);
      if (e.code === 'KeyC' || k === 'c' || e.code === 'ControlLeft' || e.code === 'ControlRight') {
        if (this.controlsEnabled && !this.activeHidingSpot) {
          this.isCrouching = !this.isCrouching;
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      this.keyChars.delete(e.key.toLowerCase());
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (!this.controlsEnabled || this.pointerLocked || e.button !== 0) return;
      this.draggingLook = true;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
    });

    window.addEventListener('mouseup', () => {
      this.draggingLook = false;
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.controlsEnabled) return;
      if (this.pointerLocked) {
        this.applyLookDelta(e.movementX, e.movementY);
      } else if (this.draggingLook) {
        const dx = e.clientX - this.lastMouseX;
        const dy = e.clientY - this.lastMouseY;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
        this.applyLookDelta(dx * 1.4, dy * 1.4);
      }
    });

    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.canvas;
    });
  }

  public isPointerLocked(): boolean {
    return this.pointerLocked;
  }

  public requestPointerLock(): void {
    if (document.pointerLockElement !== this.canvas && this.canvas.requestPointerLock) {
      try {
        const res = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === 'function') {
          res.catch(() => {});
        }
      } catch {
        // Ignore in embedded/headless environments
      }
    }
  }

  public exitPointerLock(): void {
    if (document.pointerLockElement && document.exitPointerLock) {
      document.exitPointerLock();
    }
  }

  public setControlsEnabled(enabled: boolean): void {
    this.controlsEnabled = enabled;
    if (!enabled) {
      this.keys.clear();
      this.keyChars.clear();
    }
  }

  public attachViewmodels(cardboardTex: THREE.Texture): void {
    // Low-poly cardboard box held in hands during Act 1 restock
    this.heldBoxMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.24, 0.28),
      new THREE.MeshStandardMaterial({ map: cardboardTex, roughness: 0.9 })
    );
    this.heldBoxMesh.position.set(0.24, -0.26, -0.48);
    this.heldBoxMesh.rotation.set(0.08, -0.28, 0.04);
    this.heldBoxMesh.visible = false;

    // 3D Smartphone silhouette held on lower-left when phone glow is active
    this.heldPhoneMesh = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.2, 0.014),
      new THREE.MeshStandardMaterial({ color: 0x161a1d, roughness: 0.4, metalness: 0.3 })
    );
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.095, 0.172),
      new THREE.MeshBasicMaterial({ color: 0x5ca4c4 })
    );
    screen.position.z = 0.008;
    this.heldPhoneMesh.add(body, screen);
    this.heldPhoneMesh.position.set(-0.24, -0.22, -0.38);
    this.heldPhoneMesh.rotation.set(-0.18, 0.28, -0.06);
    this.heldPhoneMesh.visible = false;

    this.viewmodelGroup.add(this.heldBoxMesh, this.heldPhoneMesh);
  }

  public setHeldBoxVisible(visible: boolean): void {
    if (this.heldBoxMesh) this.heldBoxMesh.visible = visible;
  }

  public setHeldPhoneVisible(visible: boolean): void {
    if (this.heldPhoneMesh) this.heldPhoneMesh.visible = visible;
  }

  public triggerShake(amount = 0.22): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, amount);
  }

  public setTargetFov(fov: number): void {
    this.targetFov = fov;
  }

  public lookTowardsWorldPoint(target: THREE.Vector3, dt: number, speed = 10): void {
    const dx = target.x - this.camera.position.x;
    const dy = target.y - this.camera.position.y;
    const dz = target.z - this.camera.position.z;
    const horiz = Math.hypot(dx, dz);
    const desiredYaw = Math.atan2(-dx, -dz);
    const desiredPitch = Math.atan2(dy, Math.max(0.05, horiz));

    let diffYaw = desiredYaw - this.yaw;
    while (diffYaw > Math.PI) diffYaw -= Math.PI * 2;
    while (diffYaw < -Math.PI) diffYaw += Math.PI * 2;

    this.yaw += diffYaw * Math.min(1, dt * speed);
    this.pitch += (desiredPitch - this.pitch) * Math.min(1, dt * speed);
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
  }

  public setColliders(colliders: AABB[]): void {
    this.colliders = colliders;
  }

  public setSpawn(x: number, z: number, yaw: number, pitch = -0.04): void {
    this.activeHidingSpot = null;
    this.isCrouching = false;
    this.isRunning = false;
    this.position.set(x, 0, z);
    this.yaw = yaw;
    this.pitch = pitch;
    this.eyeHeight = 1.62;
    this.syncCamera();
  }

  public resetToCounter(): void {
    this.setSpawn(-3.35, -2.55, -Math.PI / 2, -0.04);
  }

  public enterHidingSpot(spot: HidingSpot): void {
    this.activeHidingSpot = spot;
    this.isCrouching = true;
    this.isRunning = false;
    this.noiseLevel = 0;
    this.yaw = spot.lookYaw;
    this.pitch = spot.lookPitch;
    this.position.copy(spot.enterPos);
  }

  public exitHidingSpot(): void {
    if (!this.activeHidingSpot) return;
    this.position.copy(this.activeHidingSpot.exitPos);
    this.activeHidingSpot = null;
    this.isCrouching = true;
  }

  public setVirtualInput(moveX: number, moveZ: number, sprint: boolean, holdingBreath: boolean): void {
    this.virtualMoveX = moveX;
    this.virtualMoveZ = moveZ;
    this.virtualSprint = sprint;
    this.virtualBreathHold = holdingBreath;
  }

  public toggleCrouch(): void {
    if (this.controlsEnabled && !this.activeHidingSpot) {
      this.isCrouching = !this.isCrouching;
    }
  }

  public applyTouchLook(dx: number, dy: number): void {
    if (!this.controlsEnabled) return;
    this.applyLookDelta(dx, dy);
  }

  public isHoldingBreathKey(): boolean {
    return this.keys.has('Space') || this.keyChars.has(' ') || this.virtualBreathHold;
  }

  private applyLookDelta(dx: number, dy: number): void {
    const sens = 0.0022 * this.sensitivity;
    this.yaw -= dx * sens;
    this.pitch -= dy * sens;

    if (this.activeHidingSpot) {
      const base = this.activeHidingSpot.lookYaw;
      const limit = this.activeHidingSpot.maxYawOffset;
      let diff = this.yaw - base;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      diff = Math.max(-limit, Math.min(limit, diff));
      this.yaw = base + diff;
      this.pitch = Math.max(-0.32, Math.min(0.32, this.pitch));
    } else {
      this.pitch = Math.max(-1.25, Math.min(1.25, this.pitch));
    }
  }

  public update(dt: number, onFootstep: (loudness: number) => void): void {
    // Allow keyboard yaw turning as accessible fallback when not pointer locked
    if (this.controlsEnabled) {
      const turnSpeed = 1.9 * dt;
      if (this.keys.has('ArrowLeft')) this.applyLookDelta(-turnSpeed / (0.0022 * this.sensitivity), 0);
      if (this.keys.has('ArrowRight')) this.applyLookDelta(turnSpeed / (0.0022 * this.sensitivity), 0);
    }

    // Smooth FOV zoom (tension / dialogue focus) & camera shake decay
    if (Math.abs(this.camera.fov - this.targetFov) > 0.05) {
      this.camera.fov += (this.targetFov - this.camera.fov) * Math.min(1, dt * 6);
      this.camera.updateProjectionMatrix();
    }
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 1.15);
    const shakeX = (Math.random() - 0.5) * 0.045 * this.shakeIntensity;
    const shakeY = (Math.random() - 0.5) * 0.045 * this.shakeIntensity;

    if (this.activeHidingSpot) {
      // Smoothly move camera into hiding peek point
      this.camera.position.lerp(this.activeHidingSpot.cameraPos, Math.min(1, dt * 10));
      this.camera.rotation.y = this.yaw + shakeX;
      this.camera.rotation.x = this.pitch + shakeY;
      this.viewmodelGroup.position.set(0, 0, 0);
      this.noiseLevel = 0;
      return;
    }

    let moveX = 0;
    let moveZ = 0;

    if (this.controlsEnabled) {
      if (this.keys.has('KeyW') || this.keyChars.has('w') || this.keys.has('ArrowUp')) moveZ -= 1;
      if (this.keys.has('KeyS') || this.keyChars.has('s') || this.keys.has('ArrowDown')) moveZ += 1;
      if (this.keys.has('KeyA') || this.keyChars.has('a')) moveX -= 1;
      if (this.keys.has('KeyD') || this.keyChars.has('d')) moveX += 1;

      if (Math.abs(this.virtualMoveX) > 0.01 || Math.abs(this.virtualMoveZ) > 0.01) {
        moveX += this.virtualMoveX;
        moveZ += this.virtualMoveZ;
      }
    }

    const moving = Math.abs(moveX) > 0.02 || Math.abs(moveZ) > 0.02;
    this.isRunning =
      moving &&
      (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.virtualSprint) &&
      !this.isCrouching;

    if (moving) {
      const len = Math.hypot(moveX, moveZ);
      const scale = Math.min(1, len);
      moveX /= len;
      moveZ /= len;

      const sin = Math.sin(this.yaw);
      const cos = Math.cos(this.yaw);
      // Forward vector in Three.js camera space for yaw is (-sin(yaw), 0, -cos(yaw))
      const worldX = (moveX * cos + moveZ * sin) * scale;
      const worldZ = (-moveX * sin + moveZ * cos) * scale;

      const speed = this.isCrouching ? 1.55 : this.isRunning ? 3.55 : 2.45;
      const nextX = this.position.x + worldX * speed * dt;
      const nextZ = this.position.z + worldZ * speed * dt;

      if (!this.collidesAt(nextX, this.position.z)) {
        this.position.x = nextX;
      }
      if (!this.collidesAt(this.position.x, nextZ)) {
        this.position.z = nextZ;
      }

      this.headBobPhase += dt * (this.isRunning ? 11.5 : this.isCrouching ? 5.2 : 8.2);
      this.noiseLevel = this.isCrouching ? 0.2 : this.isRunning ? 1.0 : 0.52;

      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        onFootstep(this.noiseLevel);
        this.stepTimer = this.isRunning ? 0.34 : this.isCrouching ? 0.65 : 0.48;
      }
    } else {
      this.noiseLevel = 0;
      this.stepTimer = 0.08;
    }

    const targetEye = this.isCrouching ? 1.02 : 1.62;
    this.eyeHeight += (targetEye - this.eyeHeight) * Math.min(1, dt * 10);

    const bob = moving ? Math.sin(this.headBobPhase) * (this.isRunning ? 0.045 : 0.025) : 0;
    const sway = moving ? Math.cos(this.headBobPhase * 0.5) * 0.015 : 0;
    this.viewmodelGroup.position.set(sway, bob * 0.8, 0);
    this.camera.position.set(this.position.x, this.eyeHeight + bob, this.position.z);
    this.camera.rotation.y = this.yaw + shakeX;
    this.camera.rotation.x = this.pitch + shakeY;
  }

  private syncCamera(): void {
    this.camera.position.set(this.position.x, this.eyeHeight, this.position.z);
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
  }

  private collidesAt(x: number, z: number): boolean {
    const r = this.playerRadius;
    for (const box of this.colliders) {
      if (box.active === false) continue;
      if (x + r > box.minX && x - r < box.maxX && z + r > box.minZ && z - r < box.maxZ) {
        return true;
      }
    }
    return false;
  }

  public findFocusedInteractable(interactables: Interactable[]): Interactable | null {
    const active = interactables.filter((item) => item.enabled && item.mesh.visible !== false);
    if (active.length === 0) return null;

    this.raycaster.setFromCamera(this.centerNdc, this.camera);
    const meshes = active.map((i) => i.mesh);
    const hits = this.raycaster.intersectObjects(meshes, true);

    for (const hit of hits) {
      const matched = active.find((item) => this.isDescendantOrSelf(hit.object, item.mesh));
      if (matched) {
        const maxDist = matched.maxDistance ?? 2.65;
        if (hit.distance <= maxDist) {
          return matched;
        }
      }
    }

    // Fallback proximity check for slightly thin or recessed targets directly ahead
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    const wp = new THREE.Vector3();
    let best: Interactable | null = null;
    let bestScore = Infinity;
    for (const item of active) {
      item.mesh.getWorldPosition(wp);
      const toObj = wp.clone().sub(this.camera.position);
      const dist = toObj.length();
      const maxDist = item.maxDistance ?? 2.4;
      if (dist > maxDist) continue;
      const dot = toObj.normalize().dot(forward);
      if (dot > 0.88 && dist < bestScore) {
        best = item;
        bestScore = dist;
      }
    }
    return best;
  }

  private isDescendantOrSelf(obj: THREE.Object3D, ancestor: THREE.Object3D): boolean {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (cur === ancestor) return true;
      cur = cur.parent;
    }
    return false;
  }
}
