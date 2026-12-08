import * as THREE from 'three';
import type { AABB, HidingSpot } from '../types';
import type { RetroTexturePack } from '../graphics/textures';

export interface KostWorld {
  scene: THREE.Scene;
  colliders: AABB[];
  hidingSpots: HidingSpot[];
  lights: {
    ambient: THREE.AmbientLight;
    roomLight: THREE.PointLight;
    deskLampLight: THREE.PointLight;
    bathLight: THREE.PointLight;
    hallwayLight: THREE.PointLight;
    balconyMoonLight: THREE.PointLight;
    rescueLight: THREE.PointLight;
    phoneLight: THREE.PointLight;
  };
  props: {
    roomDoorPivot: THREE.Group;
    roomDoorMesh: THREE.Mesh;
    bathDoorPivot: THREE.Group;
    balconyDoorMesh: THREE.Mesh;
    laptopMesh: THREE.Mesh;
    foodBagHallway: THREE.Group;
    foodBagDesk: THREE.Group;
    wardrobeMesh: THREE.Mesh;
    bedMesh: THREE.Mesh;
    bathHideMarker: THREE.Mesh;
    rainSystem: THREE.Points;
  };
  setRoomDoorOpen: (open: boolean) => void;
  setBathDoorOpen: (open: boolean) => void;
  setBalconyOpen: (open: boolean) => void;
  setPowerOn: (on: boolean) => void;
  updateEnvironment: (dt: number, elapsed: number, flickerActive: boolean, rescueActive: boolean, powerOn: boolean) => void;
}

export function buildKostWorld(textures: RetroTexturePack): KostWorld {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05070a);
  scene.fog = new THREE.FogExp2(0x06080c, 0.068);

  const colliders: AABB[] = [];
  const addCollider = (minX: number, maxX: number, minZ: number, maxZ: number, label?: string) => {
    colliders.push({ minX, maxX, minZ, maxZ, label });
  };

  const floorWoodMat = new THREE.MeshStandardMaterial({ map: textures.kostFloorWood, roughness: 0.78 });
  const tileMat = new THREE.MeshStandardMaterial({ map: textures.floorTile, roughness: 0.7 });
  const wallMat = new THREE.MeshStandardMaterial({ map: textures.kostWall, roughness: 0.9 });
  const ceilMat = new THREE.MeshStandardMaterial({ color: 0x8e918c, roughness: 0.95 });
  const woodDarkMat = new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.8 });
  const doorMat = new THREE.MeshStandardMaterial({ map: textures.kostDoorWood, roughness: 0.78 });

  // ============== FLOORS & CEILINGS ==============
  // Room 304 (X: -3.2 .. +3.2, Z: -2.8 .. +2.8)
  const roomFloor = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 5.6), floorWoodMat);
  roomFloor.rotation.x = -Math.PI / 2;
  roomFloor.receiveShadow = true;
  scene.add(roomFloor);

  const roomCeil = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 5.6), ceilMat);
  roomCeil.rotation.x = Math.PI / 2;
  roomCeil.position.y = 2.9;
  scene.add(roomCeil);

  // Bathroom (X: +3.2 .. +5.4, Z: 0.0 .. +2.8)
  const bathFloor = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.8), tileMat);
  bathFloor.rotation.x = -Math.PI / 2;
  bathFloor.position.set(4.3, 0.01, 1.4);
  scene.add(bathFloor);
  const bathCeil = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.8), ceilMat);
  bathCeil.rotation.x = Math.PI / 2;
  bathCeil.position.set(4.3, 2.9, 1.4);
  scene.add(bathCeil);

  // Hallway (X: -8.6 .. +5.4, Z: -5.2 .. -2.8)
  const hallFloor = new THREE.Mesh(new THREE.PlaneGeometry(14.0, 2.4), tileMat);
  hallFloor.rotation.x = -Math.PI / 2;
  hallFloor.position.set(-1.6, 0, -4.0);
  scene.add(hallFloor);
  const hallCeil = new THREE.Mesh(new THREE.PlaneGeometry(14.0, 2.4), ceilMat);
  hallCeil.rotation.x = Math.PI / 2;
  hallCeil.position.set(-1.6, 2.9, -4.0);
  scene.add(hallCeil);

  // Balcony (X: -3.2 .. +3.2, Z: +2.8 .. +4.6)
  const balconyFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(6.4, 1.8),
    new THREE.MeshStandardMaterial({ color: 0x3b4042, roughness: 0.9 })
  );
  balconyFloor.rotation.x = -Math.PI / 2;
  balconyFloor.position.set(0, -0.02, 3.7);
  scene.add(balconyFloor);

  // ============== WALLS ==============
  // Left wall of Room 304 (X = -3.2, Z = -2.8 .. +2.8)
  const roomLeftWall = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.9, 5.6), wallMat);
  roomLeftWall.position.set(-3.2, 1.45, 0);
  scene.add(roomLeftWall);
  addCollider(-3.35, -3.05, -2.85, 2.9, 'room_left');

  // Right wall of Room 304 (X = +3.2, split for bathroom door at Z = +0.9 .. +2.0)
  const roomRightFront = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.9, 3.7), wallMat);
  roomRightFront.position.set(3.2, 1.45, -0.95);
  const roomRightBack = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.9, 0.8), wallMat);
  roomRightBack.position.set(3.2, 1.45, 2.4);
  const bathHeader = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.72, 1.1), wallMat);
  bathHeader.position.set(3.2, 2.54, 1.45);
  scene.add(roomRightFront, roomRightBack, bathHeader);
  addCollider(3.08, 3.32, -2.85, 0.92, 'room_right_front');
  addCollider(3.08, 3.32, 1.98, 2.9, 'room_right_back');

  // Bathroom outer walls
  const bathNorth = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.9, 0.18), wallMat);
  bathNorth.position.set(4.3, 1.45, 0.0);
  const bathSouth = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.9, 0.18), wallMat);
  bathSouth.position.set(4.3, 1.45, 2.8);
  const bathEast = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.9, 2.8), wallMat);
  bathEast.position.set(5.4, 1.45, 1.4);
  scene.add(bathNorth, bathSouth, bathEast);
  addCollider(3.2, 5.5, -0.15, 0.12, 'bath_north');
  addCollider(3.2, 5.5, 2.68, 2.95, 'bath_south');
  addCollider(5.25, 5.55, 0.0, 2.9, 'bath_east');

  // North wall of Room 304 separating from Hallway (Z = -2.8), doorway X = -0.55 .. +0.55
  const northLeft = new THREE.Mesh(new THREE.BoxGeometry(2.65, 2.9, 0.18), wallMat);
  northLeft.position.set(-1.875, 1.45, -2.8);
  const northRight = new THREE.Mesh(new THREE.BoxGeometry(2.65, 2.9, 0.18), wallMat);
  northRight.position.set(1.875, 1.45, -2.8);
  const northHeader = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.72, 0.18), wallMat);
  northHeader.position.set(0, 2.54, -2.8);
  scene.add(northLeft, northRight, northHeader);
  addCollider(-3.25, -0.58, -2.92, -2.68, 'north_left');
  addCollider(0.58, 3.25, -2.92, -2.68, 'north_right');

  const roomDoorBlocker: AABB = { minX: -0.58, maxX: 0.58, minZ: -2.92, maxZ: -2.68, label: 'room_door', active: true };
  colliders.push(roomDoorBlocker);

  // Room 304 wooden door (hinge at X = -0.55, Z = -2.8)
  const roomDoorPivot = new THREE.Group();
  roomDoorPivot.position.set(-0.55, 0, -2.8);
  const roomDoorMesh = new THREE.Mesh(new THREE.BoxGeometry(1.08, 2.18, 0.07), doorMat);
  roomDoorMesh.position.set(0.54, 1.09, 0);
  const doorHandle = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.05, 0.12),
    new THREE.MeshStandardMaterial({ color: 0xb7bec2, metalness: 0.75, roughness: 0.3 })
  );
  doorHandle.position.set(0.95, 1.02, 0);
  roomDoorPivot.add(roomDoorMesh, doorHandle);
  scene.add(roomDoorPivot);

  // Bathroom door (hinge at X = 3.2, Z = 0.92)
  const bathDoorPivot = new THREE.Group();
  bathDoorPivot.position.set(3.2, 0, 0.92);
  const bathDoorMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 2.12, 1.02),
    new THREE.MeshStandardMaterial({ color: 0x70787b, roughness: 0.6 })
  );
  bathDoorMesh.position.set(0, 1.06, 0.51);
  bathDoorPivot.add(bathDoorMesh);
  scene.add(bathDoorPivot);

  // South wall to Balcony (Z = +2.8), sliding glass door X = +0.4 .. +2.1
  const southLeft = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.9, 0.18), wallMat);
  southLeft.position.set(-1.4, 1.45, 2.8);
  const southRight = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.9, 0.18), wallMat);
  southRight.position.set(2.65, 1.45, 2.8);
  const southHeader = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.72, 0.18), wallMat);
  southHeader.position.set(1.25, 2.54, 2.8);
  scene.add(southLeft, southRight, southHeader);
  addCollider(-3.25, 0.38, 2.68, 2.92, 'south_left');
  addCollider(2.12, 3.25, 2.68, 2.92, 'south_right');
  const balconyBlocker: AABB = { minX: 0.38, maxX: 2.12, minZ: 2.68, maxZ: 2.92, label: 'balcony_door', active: true };
  colliders.push(balconyBlocker);

  // Balcony sliding glass door
  const balconyDoorMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.68, 2.16, 0.06),
    new THREE.MeshStandardMaterial({
      color: 0x7da4ba,
      transparent: true,
      opacity: 0.35,
      map: textures.rainStreak,
      roughness: 0.18
    })
  );
  balconyDoorMesh.position.set(1.25, 1.08, 2.8);
  scene.add(balconyDoorMesh);

  // Balcony railing & dark exterior night buildings
  const railMat = new THREE.MeshStandardMaterial({ color: 0x202528, roughness: 0.65, metalness: 0.45 });
  const balRail = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.95, 0.08), railMat);
  balRail.position.set(0, 0.48, 4.55);
  scene.add(balconyFloor, balRail);
  addCollider(-3.3, 3.3, 4.42, 4.7, 'balcony_rail');
  addCollider(-3.35, -3.1, 2.8, 4.6, 'balcony_left');
  addCollider(3.1, 3.35, 2.8, 4.6, 'balcony_right');

  const farHouseMat = new THREE.MeshStandardMaterial({ color: 0x090d11, roughness: 0.95 });
  for (let i = -2; i <= 2; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(4.4, 5.2 + (i % 2), 3.0), farHouseMat);
    b.position.set(i * 5.2, 1.5, 11.5);
    scene.add(b);
  }

  // ============== HALLWAY WALLS & NEIGHBOR DOORS (301-303) ==============
  const hallFarNorth = new THREE.Mesh(new THREE.BoxGeometry(14.0, 2.9, 0.18), wallMat);
  hallFarNorth.position.set(-1.6, 1.45, -5.2);
  const hallSouthWest = new THREE.Mesh(new THREE.BoxGeometry(5.4, 2.9, 0.18), wallMat);
  hallSouthWest.position.set(-5.9, 1.45, -2.8);
  const hallWestEnd = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.9, 2.4), wallMat);
  hallWestEnd.position.set(-8.6, 1.45, -4.0);
  const hallEastEnd = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.9, 2.4), wallMat);
  hallEastEnd.position.set(5.4, 1.45, -4.0);
  scene.add(hallFarNorth, hallSouthWest, hallWestEnd, hallEastEnd);
  addCollider(-8.7, 5.5, -5.32, -5.08, 'hall_north');
  addCollider(-8.7, -3.2, -2.92, -2.68, 'hall_south_west');
  addCollider(-8.75, -8.45, -5.3, -2.7, 'hall_west');
  addCollider(5.25, 5.55, -5.3, -2.7, 'hall_east');

  // Neighbor closed doors along hallway (303, 302, 301)
  [-4.4, -6.8, 3.6].forEach((dx) => {
    const nd = new THREE.Mesh(new THREE.BoxGeometry(1.02, 2.15, 0.08), doorMat);
    nd.position.set(dx, 1.08, -5.08);
    scene.add(nd);
  });

  // Delivery table near stairwell at far west end of hallway
  const hallTable = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.76, 1.25), woodDarkMat);
  hallTable.position.set(-7.95, 0.38, -4.0);
  scene.add(hallTable);
  addCollider(-8.42, -7.48, -4.66, -3.34, 'hall_table');

  // Food delivery bag + mysterious brown envelope on hallway table
  const makeDeliveryBundle = () => {
    const g = new THREE.Group();
    const bag = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.3, 0.18),
      new THREE.MeshStandardMaterial({ color: 0x3b8f54, roughness: 0.7 })
    );
    bag.position.set(0, 0.15, 0);
    const envelope = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.015, 0.16),
      new THREE.MeshStandardMaterial({ color: 0xa68353, roughness: 0.85 })
    );
    envelope.position.set(0.22, 0.01, 0.12);
    envelope.rotation.y = 0.25;
    g.add(bag, envelope);
    return g;
  };

  const foodBagHallway = makeDeliveryBundle();
  foodBagHallway.position.set(-7.9, 0.77, -4.0);
  foodBagHallway.visible = false;
  scene.add(foodBagHallway);

  // ============== ROOM 304 FURNITURE & HIDING SPOTS ==============
  // Bed (left-back) + Spot: Underbed
  const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.24, 2.1), woodDarkMat);
  bedFrame.position.set(-2.25, 0.38, 1.45);
  const mattress = new THREE.Mesh(
    new THREE.BoxGeometry(1.38, 0.24, 2.02),
    new THREE.MeshStandardMaterial({ map: textures.kostBedSheet, roughness: 0.9 })
  );
  mattress.position.set(-2.25, 0.62, 1.45);
  const pillow = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 0.14, 0.42),
    new THREE.MeshStandardMaterial({ color: 0xd9d8cf, roughness: 0.85 })
  );
  pillow.position.set(-2.25, 0.8, 2.15);
  scene.add(bedFrame, mattress, pillow);
  addCollider(-3.05, -1.48, 0.35, 2.55, 'bed');

  // Wooden Wardrobe with slatted door (left-front) + Spot: Wardrobe
  const wardrobeMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 2.08, 1.28),
    new THREE.MeshStandardMaterial({ map: textures.kostDoorWood, roughness: 0.8 })
  );
  wardrobeMesh.position.set(-2.72, 1.04, -1.35);
  scene.add(wardrobeMesh);
  addCollider(-3.15, -2.3, -2.02, -0.68, 'wardrobe');

  // Study Desk + Chair + Glowing Laptop (right side)
  const desk = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.76, 1.65), woodDarkMat);
  desk.position.set(2.68, 0.38, -0.85);
  scene.add(desk);
  addCollider(2.25, 3.12, -1.72, 0.02, 'study_desk');

  const laptopBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.02, 0.42),
    new THREE.MeshStandardMaterial({ color: 0x222629, roughness: 0.5 })
  );
  laptopBase.position.set(2.62, 0.77, -0.95);
  const laptopMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.02, 0.28, 0.42),
    new THREE.MeshStandardMaterial({
      map: textures.laptopScreen,
      emissive: 0x7cb8cc,
      emissiveMap: textures.laptopScreen,
      emissiveIntensity: 0.65
    })
  );
  laptopMesh.position.set(2.78, 0.91, -0.95);
  laptopMesh.rotation.z = 0.14;
  scene.add(laptopBase, laptopMesh);

  const foodBagDesk = makeDeliveryBundle();
  foodBagDesk.position.set(2.6, 0.77, -0.35);
  foodBagDesk.visible = false;
  scene.add(foodBagDesk);

  // Bathroom sink + hide marker
  const sink = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.85, 0.65),
    new THREE.MeshStandardMaterial({ color: 0xcbd1cf, roughness: 0.4 })
  );
  sink.position.set(5.05, 0.425, 2.25);
  scene.add(sink);
  const bathHideMarker = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 1.7, 0.7),
    new THREE.MeshStandardMaterial({ color: 0x20292d, roughness: 0.9 })
  );
  bathHideMarker.position.set(4.85, 0.85, 0.55);
  scene.add(bathHideMarker);

  // Outdoor rain particles seen through balcony
  const rainCount = 260;
  const rainGeo = new THREE.BufferGeometry();
  const rainPos = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) {
    rainPos[i * 3] = (Math.random() - 0.5) * 10;
    rainPos[i * 3 + 1] = Math.random() * 4.5;
    rainPos[i * 3 + 2] = 3.2 + Math.random() * 6.5;
  }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainSystem = new THREE.Points(
    rainGeo,
    new THREE.PointsMaterial({ color: 0xa0bed0, size: 0.075, transparent: true, opacity: 0.5 })
  );
  scene.add(rainSystem);

  // ============== LIGHTING ==============
  const ambient = new THREE.AmbientLight(0x9ea8a4, 0.52);
  scene.add(ambient);

  const roomLight = new THREE.PointLight(0xffe9c7, 6.4, 10, 1.5);
  roomLight.position.set(0, 2.68, 0);
  scene.add(roomLight);

  const deskLampLight = new THREE.PointLight(0xffcf88, 2.2, 4.2, 1.6);
  deskLampLight.position.set(2.55, 1.35, -1.25);
  scene.add(deskLampLight);

  const bathLight = new THREE.PointLight(0xd9f2f0, 3.2, 5.5, 1.6);
  bathLight.position.set(4.3, 2.62, 1.4);
  scene.add(bathLight);

  const hallwayLight = new THREE.PointLight(0xffcb7a, 4.8, 12.5, 1.5);
  hallwayLight.position.set(-3.2, 2.65, -4.0);
  scene.add(hallwayLight);

  const balconyMoonLight = new THREE.PointLight(0x557aa8, 2.4, 9.5, 1.5);
  balconyMoonLight.position.set(1.2, 2.4, 4.4);
  scene.add(balconyMoonLight);

  const rescueLight = new THREE.PointLight(0xfff0cc, 0, 14, 1.4);
  rescueLight.position.set(-1.5, 1.8, -4.0);
  scene.add(rescueLight);

  const phoneLight = new THREE.PointLight(0x88c8ff, 0, 4.8, 1.8);
  scene.add(phoneLight);

  // ============== 3 HIDING SPOTS IN KAMAR 304 ==============
  const hidingSpots: HidingSpot[] = [
    {
      id: 'kost_wardrobe',
      name: 'Dalam Lemari Kayu',
      enterPos: new THREE.Vector3(-2.05, 0, -1.35),
      cameraPos: new THREE.Vector3(-2.42, 1.44, -1.35),
      lookYaw: -Math.PI / 2, // peek +X into bedroom
      lookPitch: -0.04,
      maxYawOffset: 0.45,
      exitPos: new THREE.Vector3(-1.85, 0, -1.35),
      checkRadius: 2.75
    },
    {
      id: 'kost_underbed',
      name: 'Kolong Tempat Tidur',
      enterPos: new THREE.Vector3(-1.25, 0, 1.35),
      cameraPos: new THREE.Vector3(-1.68, 0.34, 1.35),
      lookYaw: -Math.PI / 2, // peek +X toward balcony & desk
      lookPitch: 0.05,
      maxYawOffset: 0.55,
      exitPos: new THREE.Vector3(-1.1, 0, 1.35),
      checkRadius: 2.75
    },
    {
      id: 'kost_bathroom',
      name: 'Pojok Kamar Mandi',
      enterPos: new THREE.Vector3(4.2, 0, 0.72),
      cameraPos: new THREE.Vector3(4.45, 1.12, 0.72),
      lookYaw: Math.PI / 2, // peek -X through bathroom doorway
      lookPitch: 0.0,
      maxYawOffset: 0.48,
      exitPos: new THREE.Vector3(3.95, 0, 1.25),
      checkRadius: 2.7
    }
  ];

  let roomDoorTarget = 0;
  let bathDoorTarget = 0;
  let balconyTargetX = 1.25;

  const setRoomDoorOpen = (open: boolean) => {
    roomDoorTarget = open ? 1.45 : 0;
    roomDoorBlocker.active = !open;
  };

  const setBathDoorOpen = (open: boolean) => {
    bathDoorTarget = open ? -1.4 : 0;
  };

  const setBalconyOpen = (open: boolean) => {
    balconyTargetX = open ? 2.55 : 1.25;
    balconyBlocker.active = !open;
  };

  const setPowerOn = (on: boolean) => {
    ambient.intensity = on ? 0.52 : 0.04;
    roomLight.intensity = on ? 6.4 : 0;
    deskLampLight.intensity = on ? 2.2 : 0;
    bathLight.intensity = on ? 3.2 : 0;
    hallwayLight.intensity = on ? 4.8 : 0.9;
  };

  const updateEnvironment = (
    dt: number,
    elapsed: number,
    flickerActive: boolean,
    rescueActive: boolean,
    powerOn: boolean
  ) => {
    textures.rainStreak.offset.y = (textures.rainStreak.offset.y + dt * 0.24) % 1;

    const arr = rainGeo.attributes.position.array as Float32Array;
    for (let i = 0; i < rainCount; i++) {
      arr[i * 3 + 1] -= dt * 10.5;
      if (arr[i * 3 + 1] < 0) arr[i * 3 + 1] = 4.4;
    }
    rainGeo.attributes.position.needsUpdate = true;

    roomDoorPivot.rotation.y += (roomDoorTarget - roomDoorPivot.rotation.y) * Math.min(1, dt * 6);
    bathDoorPivot.rotation.y += (bathDoorTarget - bathDoorPivot.rotation.y) * Math.min(1, dt * 6);
    balconyDoorMesh.position.x += (balconyTargetX - balconyDoorMesh.position.x) * Math.min(1, dt * 5);

    if (powerOn && flickerActive) {
      hallwayLight.intensity = Math.sin(elapsed * 26) * Math.sin(elapsed * 6.5) > 0.4 ? 0.4 : 4.8;
    }

    if (rescueActive) {
      rescueLight.intensity = 9.5 + Math.sin(elapsed * 7) * 2.5;
      rescueLight.position.x = -1.8 + Math.sin(elapsed * 2.3) * 1.1;
    } else {
      rescueLight.intensity = 0;
    }
  };

  return {
    scene,
    colliders,
    hidingSpots,
    lights: {
      ambient,
      roomLight,
      deskLampLight,
      bathLight,
      hallwayLight,
      balconyMoonLight,
      rescueLight,
      phoneLight
    },
    props: {
      roomDoorPivot,
      roomDoorMesh,
      bathDoorPivot,
      balconyDoorMesh,
      laptopMesh,
      foodBagHallway,
      foodBagDesk,
      wardrobeMesh,
      bedMesh: mattress,
      bathHideMarker,
      rainSystem
    },
    setRoomDoorOpen,
    setBathDoorOpen,
    setBalconyOpen,
    setPowerOn,
    updateEnvironment
  };
}
