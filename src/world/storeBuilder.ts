import * as THREE from 'three';
import type { AABB, HidingSpot } from '../types';
import type { RetroTexturePack } from '../graphics/textures';

export interface StoreWorld {
  scene: THREE.Scene;
  colliders: AABB[];
  hidingSpots: HidingSpot[];
  lights: {
    ambient: THREE.AmbientLight;
    ceilingLights: THREE.PointLight[];
    ceilingMeshes: THREE.MeshStandardMaterial[];
    flickerIndex: number;
    backroomLight: THREE.PointLight;
    fridgeLight: THREE.PointLight;
    emergencyLight: THREE.PointLight;
    streetLight: THREE.PointLight;
    lightningLight: THREE.DirectionalLight;
    policeBlue: THREE.PointLight;
    policeRed: THREE.PointLight;
    phoneLight: THREE.PointLight;
  };
  props: {
    frontDoorPivot: THREE.Group;
    frontDoorLockBolt: THREE.Mesh;
    backroomDoorPivot: THREE.Group;
    rearBrokenDoorPivot: THREE.Group;
    rearBucket: THREE.Mesh;
    restockBoxInBackroom: THREE.Mesh;
    restockBoxAtFridge: THREE.Mesh;
    counterItem1: THREE.Mesh;
    counterItem2: THREE.Mesh;
    cctvMonitorMesh: THREE.Mesh;
    scooterGroup: THREE.Group;
    policeCarGroup: THREE.Group;
    rainSystem: THREE.Points;
    counterCabinetMesh: THREE.Mesh;
    lockerMesh: THREE.Mesh;
    fridgeCornerMarker: THREE.Mesh;
    officeDeskMesh: THREE.Mesh;
    trashBagIndoor: THREE.Mesh;
    outdoorDumpster: THREE.Mesh;
    fridgeMesh: THREE.Mesh;
    frontGlassInteractMesh: THREE.Mesh;
  };
  setDoorOpen: (door: 'front' | 'backroom' | 'rear', open: boolean) => void;
  setFrontDoorLocked: (locked: boolean) => void;
  setPowerOn: (on: boolean) => void;
  updateClockHands: (minutesTotal: number) => void;
  updateEnvironment: (dt: number, elapsed: number, flickerActive: boolean, policeActive: boolean, powerOn: boolean) => void;
}

export function buildStoreWorld(
  textures: RetroTexturePack,
  cctvTexture: THREE.CanvasTexture
): StoreWorld {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05070a);
  scene.fog = new THREE.FogExp2(0x06090d, 0.052);

  const colliders: AABB[] = [];
  const addCollider = (minX: number, maxX: number, minZ: number, maxZ: number, label?: string) => {
    colliders.push({ minX, maxX, minZ, maxZ, label });
  };

  // Materials
  const floorMat = new THREE.MeshStandardMaterial({
    map: textures.floorTile,
    roughness: 0.65,
    metalness: 0.08
  });
  const ceilMat = new THREE.MeshStandardMaterial({
    map: textures.ceilingGrid,
    roughness: 0.95
  });
  const wallMat = new THREE.MeshStandardMaterial({
    map: textures.wallPlaster,
    roughness: 0.88
  });
  const backWallMat = new THREE.MeshStandardMaterial({
    map: textures.backroomWall,
    roughness: 0.92
  });
  const asphaltMat = new THREE.MeshStandardMaterial({
    map: textures.wetAsphalt,
    roughness: 0.35,
    metalness: 0.15
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x8fb5c9,
    transparent: true,
    opacity: 0.24,
    roughness: 0.12,
    metalness: 0.2,
    map: textures.rainStreak
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x262c30,
    roughness: 0.6,
    metalness: 0.4
  });

  // ============== FLOOR & CEILING ==============
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 12), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(10, 12), ceilMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = 3.1;
  scene.add(ceiling);

  // Outside wet asphalt parking & road (Z = -6 to -24)
  const outsideFloor = new THREE.Mesh(new THREE.PlaneGeometry(32, 20), asphaltMat);
  outsideFloor.rotation.x = -Math.PI / 2;
  outsideFloor.position.set(0, -0.04, -16);
  scene.add(outsideFloor);

  // Sidewalk curb
  const curb = new THREE.Mesh(
    new THREE.BoxGeometry(11.4, 0.12, 2.2),
    new THREE.MeshStandardMaterial({ color: 0x4b4f4d, roughness: 0.85 })
  );
  curb.position.set(0, -0.02, -7.1);
  scene.add(curb);

  // Front canopy + JAYA MART 24 JAM sign
  const canopy = new THREE.Mesh(
    new THREE.BoxGeometry(10.6, 0.28, 2.3),
    new THREE.MeshStandardMaterial({ color: 0x1e2938, roughness: 0.7 })
  );
  canopy.position.set(0, 3.15, -7.15);
  scene.add(canopy);

  const signMat = new THREE.MeshStandardMaterial({
    map: textures.jayaMartSign,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: textures.jayaMartSign,
    emissiveIntensity: 0.65,
    roughness: 0.4
  });
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(8.8, 1.05, 0.18), signMat);
  signBoard.position.set(0, 3.72, -8.22);
  scene.add(signBoard);

  // Distant dark shophouse silhouettes across the street
  const farMat = new THREE.MeshStandardMaterial({ color: 0x0b0f13, roughness: 0.95 });
  for (let i = -2; i <= 2; i++) {
    const h = 4.5 + Math.abs(i % 2) * 1.4;
    const b = new THREE.Mesh(new THREE.BoxGeometry(5.2, h, 3.5), farMat);
    b.position.set(i * 6.0, h / 2, -21);
    scene.add(b);
  }

  // ============== MAIN WALLS ==============
  // Left wall (X = -5)
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.1, 12), wallMat);
  leftWall.position.set(-5.05, 1.55, 0);
  scene.add(leftWall);
  addCollider(-5.3, -4.85, -6.1, 6.1, 'left_wall');

  // Right wall (X = +5)
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.1, 12), wallMat);
  rightWall.position.set(5.05, 1.55, 0);
  scene.add(rightWall);
  addCollider(4.85, 5.3, -6.1, 6.1, 'right_wall');

  // Back exterior wall (Z = +6) with gap for broken rear door at X = 1.2..2.4
  const backWallLeft = new THREE.Mesh(new THREE.BoxGeometry(6.2, 3.1, 0.2), backWallMat);
  backWallLeft.position.set(-1.9, 1.55, 6.05);
  const backWallRight = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.1, 0.2), backWallMat);
  backWallRight.position.set(3.7, 1.55, 6.05);
  const backWallTop = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.85, 0.2), backWallMat);
  backWallTop.position.set(1.8, 2.675, 6.05);
  scene.add(backWallLeft, backWallRight, backWallTop);
  addCollider(-5.1, 5.1, 5.85, 6.25, 'rear_wall');

  // Dark back alley beyond rear door
  const alleyWall = new THREE.Mesh(
    new THREE.BoxGeometry(6, 3.5, 0.2),
    new THREE.MeshStandardMaterial({ color: 0x090c0e, roughness: 1 })
  );
  alleyWall.position.set(1.8, 1.75, 8.6);
  scene.add(alleyWall);

  // Rear broken steel door (hinged at X = 1.2, Z = 5.95)
  const rearBrokenDoorPivot = new THREE.Group();
  rearBrokenDoorPivot.position.set(1.2, 0, 5.95);
  const rearDoorMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.16, 2.22, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x384145, roughness: 0.7, metalness: 0.35 })
  );
  rearDoorMesh.position.set(0.58, 1.11, 0);
  rearBrokenDoorPivot.add(rearDoorMesh);
  scene.add(rearBrokenDoorPivot);

  // Paint bucket propping the rear door (Rian mentioned it!)
  const rearBucket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.15, 0.38, 12),
    new THREE.MeshStandardMaterial({ color: 0xd9d4c7, roughness: 0.65 })
  );
  rearBucket.position.set(1.9, 0.19, 5.62);
  scene.add(rearBucket);

  // Partition wall separating store & backroom (Z = +3.0), doorway X = -1.0 .. +0.2
  const partLeft = new THREE.Mesh(new THREE.BoxGeometry(4.0, 3.1, 0.18), wallMat);
  partLeft.position.set(-3.0, 1.55, 3.0);
  const partRight = new THREE.Mesh(new THREE.BoxGeometry(4.8, 3.1, 0.18), wallMat);
  partRight.position.set(2.6, 1.55, 3.0);
  const partHeader = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.85, 0.18), wallMat);
  partHeader.position.set(-0.4, 2.675, 3.0);
  scene.add(partLeft, partRight, partHeader);
  addCollider(-5.0, -1.05, 2.86, 3.14, 'part_left');
  addCollider(0.25, 5.0, 2.86, 3.14, 'part_right');

  // "KHUSUS KARYAWAN" sign above backroom doorway
  const staffSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.22, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x8f2022, roughness: 0.6 })
  );
  staffSign.position.set(-0.4, 2.38, 2.88);
  scene.add(staffSign);

  // Backroom door (hinge at X = -1.0, Z = 3.0)
  const backroomDoorPivot = new THREE.Group();
  backroomDoorPivot.position.set(-1.0, 0, 3.0);
  const backroomDoorMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.14, 2.22, 0.07),
    new THREE.MeshStandardMaterial({ color: 0x5c5346, roughness: 0.8 })
  );
  backroomDoorMesh.position.set(0.57, 1.11, 0);
  const brHandle = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.18, 0.12),
    new THREE.MeshStandardMaterial({ color: 0xb0b8bc, metalness: 0.7, roughness: 0.3 })
  );
  brHandle.position.set(1.0, 1.02, 0);
  backroomDoorPivot.add(backroomDoorMesh, brHandle);
  scene.add(backroomDoorPivot);

  // ============== FRONT GLASS STOREFRONT (Z = -6) ==============
  // Low concrete wall under glass left & right
  const frontKickLeft = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.65, 0.16), wallMat);
  frontKickLeft.position.set(-2.9, 0.325, -6.0);
  const frontKickRight = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.65, 0.16), wallMat);
  frontKickRight.position.set(2.9, 0.325, -6.0);
  const frontTopBeam = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.55, 0.18), frameMat);
  frontTopBeam.position.set(0, 2.825, -6.0);
  scene.add(frontKickLeft, frontKickRight, frontTopBeam);

  // Glass panes + local Indonesian promo posters taped inside
  const leftGlass = new THREE.Mesh(new THREE.PlaneGeometry(4.1, 1.9), glassMat);
  leftGlass.position.set(-2.9, 1.6, -5.98);
  const rightGlass = new THREE.Mesh(new THREE.PlaneGeometry(4.1, 1.9), glassMat);
  rightGlass.position.set(2.9, 1.6, -5.98);
  scene.add(leftGlass, rightGlass);

  const poster1 = new THREE.Mesh(
    new THREE.PlaneGeometry(0.62, 0.92),
    new THREE.MeshStandardMaterial({ map: textures.promoPoster1, roughness: 0.65, side: THREE.DoubleSide })
  );
  poster1.position.set(1.55, 1.65, -5.92);
  const poster2 = new THREE.Mesh(
    new THREE.PlaneGeometry(0.62, 0.92),
    new THREE.MeshStandardMaterial({ map: textures.promoPoster2, roughness: 0.65, side: THREE.DoubleSide })
  );
  poster2.position.set(3.85, 1.65, -5.92);
  scene.add(poster1, poster2);

  // Welcome mat & yellow wet floor A-frame sign near entrance
  const matMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.38, 0.72),
    new THREE.MeshStandardMaterial({ map: textures.welcomeMat, roughness: 0.95 })
  );
  matMesh.rotation.x = -Math.PI / 2;
  matMesh.position.set(0.0, 0.008, -5.32);
  scene.add(matMesh);

  const wetSignGroup = new THREE.Group();
  const wetSignMat = new THREE.MeshStandardMaterial({ map: textures.wetFloorSign, roughness: 0.55 });
  const wsFront = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.62, 0.03), wetSignMat);
  wsFront.rotation.x = -0.22;
  wsFront.position.set(0, 0.3, 0.08);
  const wsBack = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.62, 0.03), wetSignMat);
  wsBack.rotation.x = 0.22;
  wsBack.position.set(0, 0.3, -0.08);
  wetSignGroup.add(wsFront, wsBack);
  wetSignGroup.position.set(-1.12, 0, -5.15);
  wetSignGroup.rotation.y = 0.38;
  scene.add(wetSignGroup);

  // CCTV 24 JAM warning signs
  const cctvWarnMat = new THREE.MeshStandardMaterial({ map: textures.cctvWarningSign, roughness: 0.6 });
  const cctvWarn1 = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.34), cctvWarnMat);
  cctvWarn1.position.set(-1.45, 2.25, 2.89);
  cctvWarn1.rotation.y = Math.PI;
  const cctvWarn2 = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.31), cctvWarnMat);
  cctvWarn2.position.set(-4.92, 2.15, -4.65);
  cctvWarn2.rotation.y = Math.PI / 2;
  scene.add(cctvWarn1, cctvWarn2);

  // Cigarette & medicine shelf behind cashier counter + active analog wall clock
  const cigShelf = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 1.05, 2.15),
    new THREE.MeshStandardMaterial({ map: textures.cigaretteShelf, roughness: 0.65 })
  );
  cigShelf.position.set(-4.84, 1.56, -2.55);
  scene.add(cigShelf);

  const clockGroup = new THREE.Group();
  const clockRim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.24, 0.05, 16),
    new THREE.MeshStandardMaterial({ color: 0x1e2224, roughness: 0.5 })
  );
  clockRim.rotation.z = Math.PI / 2;
  const clockFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.21, 16),
    new THREE.MeshStandardMaterial({ color: 0xe6e4d8, roughness: 0.8 })
  );
  clockFace.rotation.y = Math.PI / 2;
  clockFace.position.x = 0.028;
  const clockHourPivot = new THREE.Group();
  clockHourPivot.position.x = 0.032;
  const hourHand = new THREE.Mesh(
    new THREE.BoxGeometry(0.01, 0.11, 0.02),
    new THREE.MeshBasicMaterial({ color: 0x141414 })
  );
  hourHand.position.y = 0.045;
  clockHourPivot.add(hourHand);

  const clockMinPivot = new THREE.Group();
  clockMinPivot.position.x = 0.036;
  const minHand = new THREE.Mesh(
    new THREE.BoxGeometry(0.01, 0.16, 0.014),
    new THREE.MeshBasicMaterial({ color: 0x9c1f22 })
  );
  minHand.position.y = 0.07;
  clockMinPivot.add(minHand);

  clockGroup.add(clockRim, clockFace, clockHourPivot, clockMinPivot);
  clockGroup.position.set(-4.92, 2.52, -2.55);
  scene.add(clockGroup);

  // Corner trash bin & water dispenser near employee area
  const trashBin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.16, 0.52, 10),
    new THREE.MeshStandardMaterial({ color: 0x2d3a35, roughness: 0.8 })
  );
  trashBin.position.set(-4.52, 0.26, 0.4);
  const dispenserBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.92, 0.38),
    new THREE.MeshStandardMaterial({ color: 0xcbd1cc, roughness: 0.6 })
  );
  dispenserBase.position.set(-4.56, 0.46, 1.35);
  const dispenserGalon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.15, 0.42, 10),
    new THREE.MeshStandardMaterial({ color: 0x6ab4dc, transparent: true, opacity: 0.72, roughness: 0.2 })
  );
  dispenserGalon.position.set(-4.56, 1.13, 1.35);
  scene.add(trashBin, dispenserBase, dispenserGalon);
  addCollider(-4.9, -4.25, 0.15, 1.65, 'corner_props');

  // Outside low-poly roadside trees for silhouettes in lightning flashes
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x1d1713, roughness: 0.95 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x0e1a14, roughness: 0.95 });
  [
    [-7.8, -12.5],
    [7.4, -13.2],
    [-9.5, -16.8],
    [8.9, -17.5]
  ].forEach(([tx, tz]) => {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 2.8, 6), trunkMat);
    trunk.position.set(tx, 1.4, tz);
    const foliage = new THREE.Mesh(new THREE.ConeGeometry(1.55, 3.6, 7), leafMat);
    foliage.position.set(tx, 4.1, tz);
    scene.add(trunk, foliage);
  });

  // Invisible interactable zone on left glass to observe parked scooter
  const frontGlassInteractMesh = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 1.8, 0.25),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  frontGlassInteractMesh.position.set(-2.4, 1.5, -5.8);
  scene.add(frontGlassInteractMesh);

  // Vertical mullions
  [-4.95, -0.82, 0.82, 4.95].forEach((x) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.1, 0.18), frameMat);
    post.position.set(x, 1.55, -6.0);
    scene.add(post);
  });

  // Front glass entrance door (X = -0.76 .. +0.76, hinge at X = -0.76)
  const frontDoorPivot = new THREE.Group();
  frontDoorPivot.position.set(-0.76, 0, -5.98);
  const fdFrameTop = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.08), frameMat);
  fdFrameTop.position.set(0.75, 2.48, 0);
  const fdFrameBot = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.18, 0.08), frameMat);
  fdFrameBot.position.set(0.75, 0.09, 0);
  const fdFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.5, 0.08), frameMat);
  fdFrameL.position.set(0.04, 1.25, 0);
  const fdFrameR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.5, 0.08), frameMat);
  fdFrameR.position.set(1.46, 1.25, 0);
  const fdGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 2.25), glassMat);
  fdGlass.position.set(0.75, 1.32, 0);
  const fdSticker = new THREE.Mesh(
    new THREE.PlaneGeometry(0.45, 0.45),
    new THREE.MeshBasicMaterial({ map: textures.doorSticker, side: THREE.DoubleSide })
  );
  fdSticker.position.set(0.75, 1.48, 0.02);
  const fdHandle = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.42, 0.12),
    new THREE.MeshStandardMaterial({ color: 0xcbd2d6, metalness: 0.7, roughness: 0.25 })
  );
  fdHandle.position.set(1.32, 1.15, 0.04);
  const frontDoorLockBolt = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.06, 0.08),
    new THREE.MeshStandardMaterial({ color: 0xd9383a, roughness: 0.4 })
  );
  frontDoorLockBolt.position.set(1.32, 0.22, 0.06);
  frontDoorPivot.add(fdFrameTop, fdFrameBot, fdFrameL, fdFrameR, fdGlass, fdSticker, fdHandle, frontDoorLockBolt);
  scene.add(frontDoorPivot);

  // Split storefront colliders so player can walk outside to rainy parking lot when front door is open!
  addCollider(-5.1, -0.82, -6.2, -5.85, 'front_left');
  addCollider(0.82, 5.1, -6.2, -5.85, 'front_right');
  const frontDoorBlocker: AABB = { minX: -0.82, maxX: 0.82, minZ: -6.12, maxZ: -5.88, label: 'front_door_blocker', active: true };
  colliders.push(frontDoorBlocker);

  // Explorable outdoor parking boundary (Z = -6 to -12.6, X = -6.2 to +6.2)
  addCollider(-6.6, -6.1, -13.0, -5.8, 'outside_left_bound');
  addCollider(6.1, 6.6, -13.0, -5.8, 'outside_right_bound');
  addCollider(-6.6, 6.6, -13.1, -12.5, 'outside_street_bound');

  // Outdoor green dumpster (right side of parking lot) + indoor black trash bag
  const outdoorDumpster = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 0.95, 0.85),
    new THREE.MeshStandardMaterial({ color: 0x223b2c, roughness: 0.82 })
  );
  outdoorDumpster.position.set(4.35, 0.475, -8.35);
  const dumpsterLid = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 0.09, 0.9),
    new THREE.MeshStandardMaterial({ color: 0x18261e, roughness: 0.75 })
  );
  dumpsterLid.position.set(4.35, 0.98, -8.35);
  scene.add(outdoorDumpster, dumpsterLid);
  addCollider(3.7, 5.0, -8.85, -7.85, 'outdoor_dumpster');

  const trashBagIndoor = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.24, 0),
    new THREE.MeshStandardMaterial({ color: 0x141619, roughness: 0.45 })
  );
  trashBagIndoor.scale.set(1.0, 1.25, 1.0);
  trashBagIndoor.position.set(-4.05, 0.24, 0.55);
  scene.add(trashBagIndoor);

  // ============== CASHIER COUNTER & SPOT A ==============
  const counterMat = new THREE.MeshStandardMaterial({ map: textures.counterWood, roughness: 0.7 });
  const counterTopMat = new THREE.MeshStandardMaterial({ color: 0x3b4247, roughness: 0.55 });

  // Main L-counter along X = -2.15 (Z = -4.3 .. -1.2)
  const counterFront = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.96, 3.1), counterMat);
  counterFront.position.set(-2.15, 0.48, -2.75);
  counterFront.castShadow = true;
  counterFront.receiveShadow = true;
  const counterFrontTop = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.06, 3.18), counterTopMat);
  counterFrontTop.position.set(-2.15, 0.99, -2.75);

  // Return wing along Z = -4.25 (X = -4.8 .. -2.5)
  const counterWing = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.96, 0.65), counterMat);
  counterWing.position.set(-3.65, 0.48, -4.25);
  const counterWingTop = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.06, 0.72), counterTopMat);
  counterWingTop.position.set(-3.65, 0.99, -4.25);
  scene.add(counterFront, counterFrontTop, counterWing, counterWingTop);
  addCollider(-2.55, -1.75, -4.55, -1.15, 'counter_front');
  addCollider(-4.9, -2.4, -4.65, -3.9, 'counter_wing');

  // Spot A: Under-counter cabinet interact target (on employee side of counter)
  const counterCabinetMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.8, 0.95),
    new THREE.MeshStandardMaterial({ color: 0x1e2c36, roughness: 0.8 })
  );
  counterCabinetMesh.position.set(-2.52, 0.44, -2.95);
  scene.add(counterCabinetMesh);

  // POS Register & Barcode Scanner
  const posBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.28, 0.36),
    new THREE.MeshStandardMaterial({ color: 0x202427, roughness: 0.6 })
  );
  posBody.position.set(-2.15, 1.16, -2.8);
  const posScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.28, 0.2),
    new THREE.MeshBasicMaterial({ color: 0x3b7a5a })
  );
  posScreen.position.set(-2.35, 1.2, -2.8);
  posScreen.rotation.y = -Math.PI / 2;
  scene.add(posBody, posScreen);

  // Small late-night radio on counter wing
  const radio = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.2, 0.16),
    new THREE.MeshStandardMaterial({ color: 0x2a2724, roughness: 0.8 })
  );
  radio.position.set(-3.9, 1.12, -4.2);
  scene.add(radio);

  // CCTV Monitor on counter facing employee (at Z = -1.8)
  const cctvCase = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.34, 0.44),
    new THREE.MeshStandardMaterial({ color: 0x242829, roughness: 0.7 })
  );
  cctvCase.position.set(-2.12, 1.19, -1.85);
  const cctvMonitorMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.36, 0.24),
    new THREE.MeshBasicMaterial({ map: cctvTexture })
  );
  cctvMonitorMesh.position.set(-2.29, 1.2, -1.85);
  cctvMonitorMesh.rotation.y = -Math.PI / 2;
  scene.add(cctvCase, cctvMonitorMesh);

  // Customer checkout items on counter (hidden until placed)
  const counterItem1 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.045, 0.22, 8),
    new THREE.MeshStandardMaterial({ color: 0x3e9ed9, roughness: 0.3 })
  );
  counterItem1.position.set(-2.08, 1.13, -2.35);
  counterItem1.visible = false;

  const counterItem2 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.048, 0.14, 10),
    new THREE.MeshStandardMaterial({ color: 0xd94b2b, roughness: 0.7 })
  );
  counterItem2.position.set(-2.05, 1.09, -2.18);
  counterItem2.visible = false;
  scene.add(counterItem1, counterItem2);

  // ============== GONDOLA SHELVES + INSTANCED PRODUCTS ==============
  const shelfMat = new THREE.MeshStandardMaterial({ map: textures.shelfBack, roughness: 0.85 });
  const shelfFrameMat = new THREE.MeshStandardMaterial({ color: 0xb62f31, roughness: 0.65 });

  const buildGondola = (cx: number, cz: number, length: number) => {
    const g = new THREE.Group();
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.62, length), shelfMat);
    back.position.set(0, 0.81, 0);
    g.add(back);

    const topCap = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.07, length + 0.04), shelfFrameMat);
    topCap.position.set(0, 1.64, 0);
    g.add(topCap);

    for (let tier = 0; tier < 4; tier++) {
      const y = 0.22 + tier * 0.36;
      const tray = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.04, length), shelfMat);
      tray.position.set(0, y, 0);
      tray.castShadow = true;
      tray.receiveShadow = true;
      g.add(tray);
    }

    g.position.set(cx, 0, cz);
    scene.add(g);
    addCollider(cx - 0.38, cx + 0.38, cz - length / 2 - 0.06, cz + length / 2 + 0.06, 'gondola');
  };

  buildGondola(1.0, -2.0, 3.6);
  buildGondola(3.0, -2.0, 3.6);

  // Right wall shelf
  const rightWallShelf = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.85, 5.2), shelfMat);
  rightWallShelf.position.set(4.72, 0.925, -2.2);
  scene.add(rightWallShelf);
  addCollider(4.42, 5.0, -4.85, 0.45, 'right_shelf');

  // Instanced low-poly colorful products on gondolas
  const prodGeo = new THREE.BoxGeometry(0.11, 0.19, 0.14);
  const prodMat = new THREE.MeshStandardMaterial({ roughness: 0.6 });
  const prodPositions: Array<{ x: number; y: number; z: number; color: number }> = [];
  const palette = [0xc93b3b, 0x2f75b5, 0x388e52, 0xd6a536, 0xd46a2c, 0xe0ddd2, 0x7c4899];

  [1.0, 3.0].forEach((gx) => {
    [-0.22, 0.22].forEach((side) => {
      for (let tier = 0; tier < 4; tier++) {
        const y = 0.34 + tier * 0.36;
        for (let z = -3.55; z <= -0.4; z += 0.26) {
          if (Math.random() < 0.14) continue; // realistic gaps
          const color = palette[(Math.floor((z + 5) * 3) + tier + Math.round(gx)) % palette.length];
          prodPositions.push({ x: gx + side, y, z, color });
        }
      }
    });
  });

  const prodInst = new THREE.InstancedMesh(prodGeo, prodMat, prodPositions.length);
  const dummy = new THREE.Object3D();
  const cObj = new THREE.Color();
  prodPositions.forEach((p, idx) => {
    dummy.position.set(p.x, p.y, p.z);
    dummy.scale.set(0.85 + (idx % 3) * 0.15, 0.8 + (idx % 4) * 0.14, 0.9);
    dummy.updateMatrix();
    prodInst.setMatrixAt(idx, dummy.matrix);
    cObj.setHex(p.color);
    prodInst.setColorAt(idx, cObj);
  });
  prodInst.instanceMatrix.needsUpdate = true;
  if (prodInst.instanceColor) prodInst.instanceColor.needsUpdate = true;
  scene.add(prodInst);

  // ============== BEVERAGE FRIDGE & SPOT C ==============
  const fridgeMesh = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 2.2, 0.72),
    new THREE.MeshStandardMaterial({ color: 0x24333d, roughness: 0.5, metalness: 0.25 })
  );
  fridgeMesh.position.set(3.5, 1.1, 2.52);
  scene.add(fridgeMesh);
  addCollider(2.4, 4.65, 2.1, 2.95, 'fridge');

  const fridgeGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 1.65),
    new THREE.MeshStandardMaterial({
      color: 0xaadfff,
      emissive: 0x4b87a8,
      emissiveIntensity: 0.55,
      roughness: 0.2
    })
  );
  fridgeGlass.position.set(3.5, 1.25, 2.15);
  fridgeGlass.rotation.y = Math.PI;
  scene.add(fridgeGlass);

  // Restock box placed in front of fridge (hidden until Act 1 restock completed)
  const boxMat = new THREE.MeshStandardMaterial({ map: textures.cardboard, roughness: 0.9 });
  const restockBoxAtFridge = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.38), boxMat);
  restockBoxAtFridge.position.set(3.35, 0.17, 1.75);
  restockBoxAtFridge.visible = false;
  scene.add(restockBoxAtFridge);

  // Spot C: Dark corner beside fridge & backroom wall
  const fridgeCornerMarker = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 1.5, 0.65),
    new THREE.MeshStandardMaterial({ color: 0x1c2124, roughness: 0.95 })
  );
  fridgeCornerMarker.position.set(1.62, 0.75, 2.55);
  // Give it a dark curtain/box stack look so player hides behind/inside the gap
  scene.add(fridgeCornerMarker);

  // ============== BACKROOM PROPS & SPOT B (LOCKER) ==============
  const restockBoxInBackroom = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.38), boxMat);
  restockBoxInBackroom.position.set(-1.35, 0.17, 4.45);
  restockBoxInBackroom.castShadow = true;
  scene.add(restockBoxInBackroom);

  // Extra stacked storage boxes
  const decoBox1 = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 0.5), boxMat);
  decoBox1.position.set(-2.3, 0.225, 5.45);
  const decoBox2 = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.4, 0.44), boxMat);
  decoBox2.position.set(-2.25, 0.65, 5.48);
  const decoBox3 = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 0.5), boxMat);
  decoBox3.position.set(3.8, 0.225, 5.3);
  scene.add(decoBox1, decoBox2, decoBox3);

  // Spot B: Employee metal locker in backroom left
  const lockerMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 1.95, 0.78),
    new THREE.MeshStandardMaterial({ map: textures.lockerMetal, roughness: 0.6, metalness: 0.35 })
  );
  lockerMesh.position.set(-4.58, 0.975, 4.55);
  scene.add(lockerMesh);
  addCollider(-4.95, -4.22, 4.12, 4.98, 'locker');

  // Backroom mini office desk (Spot D hiding place!)
  const officeDeskMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.35, 0.78, 0.72),
    new THREE.MeshStandardMaterial({ color: 0x3b3129, roughness: 0.82 })
  );
  officeDeskMesh.position.set(3.75, 0.39, 5.25);
  const officeLamp = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.12, 0.28, 8),
    new THREE.MeshStandardMaterial({ color: 0x2b3033, roughness: 0.5 })
  );
  officeLamp.position.set(4.1, 0.92, 5.25);
  scene.add(officeDeskMesh, officeLamp);
  addCollider(3.05, 4.48, 4.86, 5.66, 'office_desk');

  // Electrical breaker panel on right backroom wall
  const breakerMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.58, 0.46),
    new THREE.MeshStandardMaterial({ map: textures.breakerPanel, roughness: 0.65 })
  );
  breakerMesh.position.set(4.88, 1.48, 4.35);
  scene.add(breakerMesh);

  // Ceiling CCTV dome camera inside store
  const domeCam = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0x16191c, roughness: 0.3 })
  );
  domeCam.position.set(4.4, 2.98, 2.4);
  scene.add(domeCam);

  // ============== OUTSIDE SCOOTER (INTRUDER'S BIKE) ==============
  const scooterGroup = new THREE.Group();
  const bikeBodyMat = new THREE.MeshStandardMaterial({ color: 0x161a1f, roughness: 0.4, metalness: 0.35 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0c0e10, roughness: 0.9 });
  const bikeChassis = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.5, 1.45), bikeBodyMat);
  bikeChassis.position.set(0, 0.56, 0);
  const bikeSeat = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.16, 0.72),
    new THREE.MeshStandardMaterial({ color: 0x202224, roughness: 0.85 })
  );
  bikeSeat.position.set(0, 0.86, 0.25);
  const bikeStem = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.58, 0.18), bikeBodyMat);
  bikeStem.position.set(0, 0.95, -0.58);
  const bikeHandle = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.07, 0.08), bikeBodyMat);
  bikeHandle.position.set(0, 1.2, -0.58);
  const wheelF = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 10), tireMat);
  wheelF.rotation.z = Math.PI / 2;
  wheelF.position.set(0, 0.24, -0.56);
  const wheelB = wheelF.clone();
  wheelB.position.set(0, 0.24, 0.54);
  scooterGroup.add(bikeChassis, bikeSeat, bikeStem, bikeHandle, wheelF, wheelB);
  scooterGroup.position.set(-2.35, 0, -8.35);
  scooterGroup.rotation.y = 0.55;
  scooterGroup.visible = false;
  scene.add(scooterGroup);

  // ============== POLICE PATROL CAR (OUTSIDE, ACT 3 CLIMAX) ==============
  const policeCarGroup = new THREE.Group();
  const carBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.85, 0.75, 4.1),
    new THREE.MeshStandardMaterial({ color: 0x202833, roughness: 0.45, metalness: 0.25 })
  );
  carBody.position.set(0, 0.62, 0);
  const carCabin = new THREE.Mesh(
    new THREE.BoxGeometry(1.62, 0.56, 2.0),
    new THREE.MeshStandardMaterial({ color: 0x2e3947, roughness: 0.5 })
  );
  carCabin.position.set(0, 1.24, 0.1);
  const lightBarB = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.14, 0.22),
    new THREE.MeshBasicMaterial({ color: 0x2f7dff })
  );
  lightBarB.position.set(-0.32, 1.58, 0.1);
  const lightBarR = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.14, 0.22),
    new THREE.MeshBasicMaterial({ color: 0xff3038 })
  );
  lightBarR.position.set(0.32, 1.58, 0.1);
  policeCarGroup.add(carBody, carCabin, lightBarB, lightBarR);
  policeCarGroup.position.set(1.8, 0, -10.8);
  policeCarGroup.rotation.y = -0.35;
  policeCarGroup.visible = false;
  scene.add(policeCarGroup);

  // ============== 3D RAIN PARTICLES OUTSIDE ==============
  const rainCount = 420;
  const rainGeo = new THREE.BufferGeometry();
  const rainPos = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) {
    rainPos[i * 3] = (Math.random() - 0.5) * 16;
    rainPos[i * 3 + 1] = Math.random() * 5.5;
    rainPos[i * 3 + 2] = -6.3 - Math.random() * 11;
  }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.PointsMaterial({
    color: 0xaec8d8,
    size: 0.08,
    transparent: true,
    opacity: 0.55
  });
  const rainSystem = new THREE.Points(rainGeo, rainMat);
  scene.add(rainSystem);

  // ============== LIGHTING ==============
  const ambient = new THREE.AmbientLight(0xa0b5ad, 0.68);
  scene.add(ambient);

  const ceilingLights: THREE.PointLight[] = [];
  const ceilingMeshes: THREE.MeshStandardMaterial[] = [];
  const lampPositions: Array<[number, number]> = [
    [-2.4, -2.5],
    [1.8, -3.2],
    [2.0, 0.4], // index 2: flickers in Act 2!
    [-1.8, 1.2]
  ];
  lampPositions.forEach(([lx, lz]) => {
    const tubeMat = new THREE.MeshStandardMaterial({
      color: 0xeaf7ef,
      emissive: 0xdff5e8,
      emissiveIntensity: 1.5
    });
    const tube = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 1.35), tubeMat);
    tube.position.set(lx, 3.04, lz);
    scene.add(tube);
    ceilingMeshes.push(tubeMat);

    const pt = new THREE.PointLight(0xe5f7ef, 7.2, 11.5, 1.45);
    pt.position.set(lx, 2.86, lz);
    scene.add(pt);
    ceilingLights.push(pt);
  });

  // Backroom dim bulb
  const backroomLight = new THREE.PointLight(0xffe1b0, 3.8, 8.5, 1.55);
  backroomLight.position.set(0.2, 2.8, 4.5);
  scene.add(backroomLight);

  // Beverage fridge cool interior glow
  const fridgeLight = new THREE.PointLight(0x7fd2ff, 1.9, 4.8, 1.7);
  fridgeLight.position.set(3.4, 1.45, 1.85);
  scene.add(fridgeLight);

  // Red emergency exit lamp above front entrance (turns on during blackout!)
  const emerBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.16, 0.1),
    new THREE.MeshBasicMaterial({ color: 0x99181a })
  );
  emerBox.position.set(0, 2.66, -5.85);
  scene.add(emerBox);
  const emergencyLight = new THREE.PointLight(0xd9262a, 0.0, 7.5, 1.6);
  emergencyLight.position.set(0, 2.55, -5.55);
  scene.add(emergencyLight);

  // Warm sodium street lamp outside
  const streetPole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.1, 5.2, 8),
    new THREE.MeshStandardMaterial({ color: 0x25282b })
  );
  streetPole.position.set(-4.2, 2.6, -11.5);
  scene.add(streetPole);
  const streetLight = new THREE.PointLight(0xffb866, 7.0, 18, 1.4);
  streetLight.position.set(-3.8, 4.8, -10.8);
  scene.add(streetLight);

  // Occasional storm lightning directional flash
  const lightningLight = new THREE.DirectionalLight(0xc2dcff, 0);
  lightningLight.position.set(0, 6, -14);
  scene.add(lightningLight);

  // Police rotator lights outside
  const policeBlue = new THREE.PointLight(0x2d78ff, 0, 20, 1.3);
  policeBlue.position.set(1.2, 2.1, -9.8);
  const policeRed = new THREE.PointLight(0xff2938, 0, 20, 1.3);
  policeRed.position.set(2.4, 2.1, -9.8);
  scene.add(policeBlue, policeRed);

  // Player phone screen glow light (attached/updated from player camera)
  const phoneLight = new THREE.PointLight(0x88c8ff, 0, 4.8, 1.8);
  scene.add(phoneLight);

  // ============== HIDING SPOTS ==============
  const hidingSpots: HidingSpot[] = [
    {
      id: 'counter_cabinet',
      name: 'Kolong Kabinet Kasir',
      enterPos: new THREE.Vector3(-3.0, 0, -2.95),
      cameraPos: new THREE.Vector3(-2.55, 0.56, -2.95),
      lookYaw: -Math.PI / 2, // look +X toward aisles & customer side
      lookPitch: 0.04,
      maxYawOffset: 0.52,
      exitPos: new THREE.Vector3(-3.1, 0, -2.95),
      checkRadius: 2.8
    },
    {
      id: 'backroom_locker',
      name: 'Loker Karyawan Gudang',
      enterPos: new THREE.Vector3(-3.8, 0, 4.55),
      cameraPos: new THREE.Vector3(-4.22, 1.42, 4.55),
      lookYaw: -Math.PI / 2, // look +X across backroom
      lookPitch: -0.02,
      maxYawOffset: 0.45,
      exitPos: new THREE.Vector3(-3.65, 0, 4.55),
      checkRadius: 2.9
    },
    {
      id: 'fridge_corner',
      name: 'Celah Pojok Kulkas',
      enterPos: new THREE.Vector3(1.55, 0, 1.75),
      cameraPos: new THREE.Vector3(1.58, 0.85, 2.22),
      lookYaw: 0, // look -Z down center aisle
      lookPitch: 0.02,
      maxYawOffset: 0.55,
      exitPos: new THREE.Vector3(1.55, 0, 1.5),
      checkRadius: 2.9
    },
    {
      id: 'office_desk',
      name: 'Kolong Meja Kantor Gudang',
      enterPos: new THREE.Vector3(3.65, 0, 4.42),
      cameraPos: new THREE.Vector3(3.72, 0.52, 4.95),
      lookYaw: Math.PI / 2, // look -X across backroom
      lookPitch: 0.04,
      maxYawOffset: 0.52,
      exitPos: new THREE.Vector3(3.6, 0, 4.35),
      checkRadius: 2.8
    }
  ];

  // Door target angles
  const doorTargets = { front: 0, backroom: 0, rear: 0 };

  const setDoorOpen = (door: 'front' | 'backroom' | 'rear', open: boolean) => {
    if (door === 'front') {
      doorTargets.front = open ? -1.42 : 0;
      frontDoorBlocker.active = !open;
    }
    if (door === 'backroom') doorTargets.backroom = open ? 1.45 : 0;
    if (door === 'rear') doorTargets.rear = open ? -0.92 : 0;
  };

  const setFrontDoorLocked = (locked: boolean) => {
    frontDoorLockBolt.position.y = locked ? 0.09 : 0.22;
    (frontDoorLockBolt.material as THREE.MeshStandardMaterial).color.setHex(locked ? 0x2ab467 : 0xd9383a);
  };

  const setPowerOn = (on: boolean) => {
    ambient.intensity = on ? 0.68 : 0.05;
    ceilingLights.forEach((l, idx) => {
      l.intensity = on ? 7.2 : 0;
      ceilingMeshes[idx].emissiveIntensity = on ? 1.5 : 0.02;
    });
    backroomLight.intensity = on ? 3.8 : 0;
    fridgeLight.intensity = on ? 2.4 : 0.45;
    (fridgeGlass.material as THREE.MeshStandardMaterial).emissiveIntensity = on ? 0.6 : 0.14;
    emergencyLight.intensity = on ? 0 : 1.9;
    signMat.emissiveIntensity = on ? 0.72 : 0.04;
  };

  let lightningTimer = 7.5;
  let lightningFlash = 0;

  const updateClockHands = (minutesTotal: number) => {
    const hours = (minutesTotal / 60) % 12;
    const mins = minutesTotal % 60;
    clockHourPivot.rotation.x = (hours / 12) * Math.PI * 2;
    clockMinPivot.rotation.x = (mins / 60) * Math.PI * 2;
  };
  updateClockHands(75);

  const updateEnvironment = (
    dt: number,
    elapsed: number,
    flickerActive: boolean,
    policeActive: boolean,
    powerOn: boolean
  ) => {
    // Animate rain trickling down front glass
    textures.rainStreak.offset.y = (textures.rainStreak.offset.y + dt * 0.26) % 1;

    // Animate rain particles
    const posArr = rainGeo.attributes.position.array as Float32Array;
    for (let i = 0; i < rainCount; i++) {
      posArr[i * 3 + 1] -= dt * 11.5;
      if (posArr[i * 3 + 1] < 0) {
        posArr[i * 3 + 1] = 5.4;
      }
    }
    rainGeo.attributes.position.needsUpdate = true;

    // Smoothly swing doors
    frontDoorPivot.rotation.y += (doorTargets.front - frontDoorPivot.rotation.y) * Math.min(1, dt * 6);
    backroomDoorPivot.rotation.y += (doorTargets.backroom - backroomDoorPivot.rotation.y) * Math.min(1, dt * 6);
    rearBrokenDoorPivot.rotation.y += (doorTargets.rear - rearBrokenDoorPivot.rotation.y) * Math.min(1, dt * 4);

    // Fluorescent flicker in Act 2
    if (powerOn && flickerActive) {
      const f = Math.sin(elapsed * 29) * Math.sin(elapsed * 7.3) > 0.45 ? 0.5 : 7.2;
      ceilingLights[2].intensity = f;
      ceilingMeshes[2].emissiveIntensity = f > 1 ? 1.5 : 0.15;
    }

    // Subtle fridge flicker during blackout
    if (!powerOn) {
      const f = Math.sin(elapsed * 19.7) > 0.82 ? 0.1 : 0.42;
      fridgeLight.intensity = f;
    }

    // Storm lightning outside
    lightningTimer -= dt;
    if (lightningTimer <= 0) {
      lightningFlash = 1.0;
      lightningTimer = 11 + Math.random() * 14;
    }
    if (lightningFlash > 0) {
      lightningFlash = Math.max(0, lightningFlash - dt * 3.8);
      lightningLight.intensity = lightningFlash * (powerOn ? 1.8 : 2.8);
    } else {
      lightningLight.intensity = 0;
    }

    // Police blue-red rotator sweep
    if (policeActive) {
      const alt = Math.sin(elapsed * 11) > 0;
      policeBlue.intensity = alt ? 13 : 0.5;
      policeRed.intensity = alt ? 0.5 : 13;
    } else {
      policeBlue.intensity = 0;
      policeRed.intensity = 0;
    }
  };

  return {
    scene,
    colliders,
    hidingSpots,
    lights: {
      ambient,
      ceilingLights,
      ceilingMeshes,
      flickerIndex: 2,
      backroomLight,
      fridgeLight,
      emergencyLight,
      streetLight,
      lightningLight,
      policeBlue,
      policeRed,
      phoneLight
    },
    props: {
      frontDoorPivot,
      frontDoorLockBolt,
      backroomDoorPivot,
      rearBrokenDoorPivot,
      rearBucket,
      restockBoxInBackroom,
      restockBoxAtFridge,
      counterItem1,
      counterItem2,
      cctvMonitorMesh,
      scooterGroup,
      policeCarGroup,
      rainSystem,
      counterCabinetMesh,
      lockerMesh,
      fridgeCornerMarker,
      officeDeskMesh,
      trashBagIndoor,
      outdoorDumpster,
      fridgeMesh,
      frontGlassInteractMesh
    },
    setDoorOpen,
    setFrontDoorLocked,
    setPowerOn,
    updateClockHands,
    updateEnvironment
  };
}
