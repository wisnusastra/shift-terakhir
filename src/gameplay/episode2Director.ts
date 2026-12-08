import * as THREE from 'three';
import type { ChatMessage, ChatReplyOption, GameState, Interactable } from '../types';
import type { KostWorld } from '../world/kostBuilder';
import { LowPolyCharacter } from '../world/characters';
import type { PlayerController } from './playerController';
import type { HudManager } from '../ui/hudManager';
import type { SoundEngine } from '../audio/soundEngine';
import type { VhsRenderer } from '../graphics/vhsRenderer';
import type { RetroTexturePack } from '../graphics/textures';

const EP2_INTRO_SCRIPT = [
  'Nama saya Nadia. Waktu kejadian ini, umur saya 22 tahun.',
  'Itu malam akhir pekan panjang di awal tahun 2024. Hampir semua anak kost lantai 2 pulang kampung.',
  '',
  'Saya kira gerbang bawah sudah digembok rapat seperti biasa...',
  'Sampai terdengar tiga ketukan pelan di depan pintu Kamar 304.'
].join('\n');

export class Episode2Director {
  public state: GameState = 'TITLE_VHS';
  public readonly interactables: Interactable[] = [];
  public readonly intruder: LowPolyCharacter;

  private powerOn = true;
  private flickerActive = false;
  private rescueActive = false;
  private roomDoorOpen = false;
  private bathDoorOpen = false;
  private roomDoorLocked = false;
  private laptopDone = false;
  private holdingFood = false;
  private foodOnDesk = false;
  private peepholeSeenCount = 0;

  private act3Elapsed = 0;
  private intruderPatrolIndex = 0;
  private intruderPauseTimer = 0;
  private intruderFleeing = false;
  private breathStamina = 1.0;
  private unheldDangerTime = 0;
  private lastUsedHidingSpotName = 'Belum bersembunyi';
  private caughtReason = '';
  private jumpscareTarget = new THREE.Vector3();

  private introCharCount = 0;
  private introAutoTimer = 0;
  private introBlipAccum = 0;

  private messages: ChatMessage[] = [];
  private activeReplies: ChatReplyOption[] = [];
  private unreadChat = false;

  private simMinutes = 23 * 60 + 40; // 23:40 WIB
  private simSeconds = 0;

  private readonly patrolPoints: Array<{ pos: THREE.Vector3; pause: number; lookAt?: THREE.Vector3 }> = [
    { pos: new THREE.Vector3(1.25, 0, 2.2), pause: 1.5, lookAt: new THREE.Vector3(0, 0, 0) },
    { pos: new THREE.Vector3(1.4, 0, -0.6), pause: 2.2, lookAt: new THREE.Vector3(2.6, 0, -0.9) },
    { pos: new THREE.Vector3(0.1, 0, -1.5), pause: 3.4, lookAt: new THREE.Vector3(-2.5, 0, -1.35) },
    { pos: new THREE.Vector3(-0.35, 0, 1.25), pause: 3.6, lookAt: new THREE.Vector3(-2.1, 0, 1.35) },
    { pos: new THREE.Vector3(2.2, 0, 1.35), pause: 2.8, lookAt: new THREE.Vector3(4.2, 0, 0.9) },
    { pos: new THREE.Vector3(0.4, 0, 0.2), pause: 2.0, lookAt: new THREE.Vector3(-2.4, 0, -1.35) }
  ];

  constructor(
    private readonly world: KostWorld,
    private readonly player: PlayerController,
    private readonly hud: HudManager,
    private readonly sound: SoundEngine,
    private readonly vhs: VhsRenderer,
    textures: RetroTexturePack
  ) {
    this.intruder = new LowPolyCharacter({
      jacketColor: 0x161b1e,
      pantsColor: 0x111316,
      skinColor: 0x99897d,
      hasRaincoatCap: true,
      hasFlashlight: true,
      faceTexture: textures.faceIntruder,
      jacketTexture: textures.jacketFabricDark
    });
    this.intruder.group.visible = false;
    this.world.scene.add(this.intruder.group);

    this.registerInteractables();
  }

  private registerInteractables(): void {
    const p = this.world.props;

    // Study laptop (Act 1 task 1)
    this.interactables.push({
      id: 'ep2_laptop',
      mesh: p.laptopMesh,
      label: 'Kerjakan Tugas di Laptop',
      enabled: false,
      maxDistance: 2.4,
      onInteract: () => {
        this.laptopDone = true;
        this.setInteractableEnabled('ep2_laptop', false);
        this.sound.playInteractClick();
        this.hud.showSubtitle('Oke, laporan sudah disimpan. Tiba-tiba notif ojol masuk...');
        setTimeout(() => {
          if (this.state !== 'ACT1_ROUTINE') return;
          p.foodBagHallway.visible = true;
          this.setInteractableEnabled('ep2_food_hallway', true);
          this.pushChatMessage('rian', 'Nad, kata ojol makananmu ditaruh di meja ujung koridor dekat tangga ya!');
          this.hud.setObjective('Buka Pintu Kamar 304, jalan ke ujung kiri Koridor Lantai 2 untuk ambil makanan.');
        }, 1200);
      }
    });

    // Room 304 Door (Open/Close in Act 1, Peephole/Lock in Act 2, Open for Pak RT in Act 3)
    this.interactables.push({
      id: 'ep2_room_door',
      mesh: p.roomDoorPivot,
      label: 'Buka Pintu Kamar 304',
      enabled: true,
      maxDistance: 2.5,
      onInteract: () => {
        if (this.state === 'ACT3_POLICE_ARRIVED') {
          this.sound.playInteractClick();
          this.roomDoorOpen = true;
          this.world.setRoomDoorOpen(true);
          this.triggerGoodEnding();
          return;
        }
        if (this.state === 'ACT2_INTRUDER_VISIT' || this.state === 'ACT2_CCTV_REVEAL') {
          this.openPeephole();
          return;
        }
        this.roomDoorOpen = !this.roomDoorOpen;
        this.world.setRoomDoorOpen(this.roomDoorOpen);
        this.sound.playInteractClick();
        const item = this.interactables.find((i) => i.id === 'ep2_room_door')!;
        item.label = this.roomDoorOpen ? 'Tutup Pintu Kamar 304' : 'Buka Pintu Kamar 304';
      }
    });

    // Bathroom door toggle
    this.interactables.push({
      id: 'ep2_bath_door',
      mesh: p.bathDoorPivot,
      label: 'Buka Pintu Kamar Mandi',
      enabled: true,
      maxDistance: 2.4,
      onInteract: () => {
        this.bathDoorOpen = !this.bathDoorOpen;
        this.world.setBathDoorOpen(this.bathDoorOpen);
        this.sound.playInteractClick();
        const item = this.interactables.find((i) => i.id === 'ep2_bath_door')!;
        item.label = this.bathDoorOpen ? 'Tutup Pintu Kamar Mandi' : 'Buka Pintu Kamar Mandi';
      }
    });

    // Hallway delivery bag + brown envelope
    this.interactables.push({
      id: 'ep2_food_hallway',
      mesh: p.foodBagHallway,
      label: 'Ambil Makanan & Amplop Cokelat',
      enabled: false,
      maxDistance: 2.6,
      onInteract: () => {
        this.holdingFood = true;
        p.foodBagHallway.visible = false;
        this.setInteractableEnabled('ep2_food_hallway', false);
        this.setInteractableEnabled('ep2_desk_drop', true);
        this.sound.playInteractClick();
        this.hud.showSubtitle('Aneh... di samping plastik makanan ada amplop cokelat tanpa nama. Bawa balik ke meja belajar.');
        this.hud.setObjective('Kembali ke Kamar 304, tutup pintu, lalu letakkan makanan & periksa amplop di meja belajar.');
      }
    });

    // Desk dropoff & envelope reveal
    this.interactables.push({
      id: 'ep2_desk_drop',
      mesh: p.laptopMesh,
      label: 'Taruh Makanan & Buka Amplop',
      enabled: false,
      maxDistance: 2.6,
      onInteract: () => {
        if (!this.holdingFood) return;
        this.holdingFood = false;
        this.foodOnDesk = true;
        p.foodBagDesk.visible = true;
        this.setInteractableEnabled('ep2_desk_drop', false);
        this.sound.playInteractClick();
        this.sound.playSubtleSting();
        this.beginAct2Knock();
      }
    });

    // 3 Hiding spots in Kamar 304
    const spotBindings: Array<{
      id: 'kost_wardrobe' | 'kost_underbed' | 'kost_bathroom';
      mesh: THREE.Object3D;
      label: string;
    }> = [
      { id: 'kost_wardrobe', mesh: p.wardrobeMesh, label: 'Sembunyi di Dalam Lemari Kayu' },
      { id: 'kost_underbed', mesh: p.bedMesh, label: 'Sembunyi di Kolong Ranjang' },
      { id: 'kost_bathroom', mesh: p.bathHideMarker, label: 'Sembunyi di Pojok Kamar Mandi' }
    ];

    spotBindings.forEach((b) => {
      this.interactables.push({
        id: `hide_${b.id}`,
        mesh: b.mesh,
        label: b.label,
        enabled: false,
        maxDistance: 2.6,
        onInteract: () => {
          const spot = this.world.hidingSpots.find((s) => s.id === b.id);
          if (!spot) return;
          this.player.enterHidingSpot(spot);
          this.hud.setHidingPeekMode(spot.id);
          this.lastUsedHidingSpotName = spot.name;
          this.sound.playInteractClick();
          this.hud.showSubtitle(`Bersembunyi di ${spot.name}. Matikan layar HP dan tahan napas saat dia lewat!`);
          if (this.state === 'ACT3_BLACKOUT') {
            this.state = 'ACT3_HIDE_SURVIVE';
            this.hud.setObjective('Matikan HP, tetap diam, dan tahan napas saat penyusup berhenti dekat.');
          }
        }
      });
    });
  }

  private setInteractableEnabled(id: string, enabled: boolean): void {
    const found = this.interactables.find((i) => i.id === id);
    if (found) found.enabled = enabled;
  }

  public startNewGame(): void {
    this.resetWorldState();
    this.state = 'INTRO_TEXT';
    this.introCharCount = 0;
    this.introAutoTimer = 0;
    this.introBlipAccum = 0;
    this.hud.setPhoneContact('Dina (Kamar 302)', 'online');
    this.hud.showIntro('');
    this.sound.unlock();
    this.sound.setPowerState(false); // quiet kost atmosphere, no minimarket fridge hum
    this.sound.setRainIntensity(0.42);
    this.sound.setTensionDrone(0);
    this.sound.setHeartbeat(0);
    this.sound.setPoliceSiren(false);
  }

  public skipIntro(): void {
    if (this.state !== 'INTRO_TEXT') return;
    this.beginAct1Routine();
  }

  private resetWorldState(): void {
    this.powerOn = true;
    this.flickerActive = false;
    this.rescueActive = false;
    this.roomDoorOpen = false;
    this.bathDoorOpen = false;
    this.roomDoorLocked = false;
    this.laptopDone = false;
    this.holdingFood = false;
    this.foodOnDesk = false;
    this.peepholeSeenCount = 0;
    this.act3Elapsed = 0;
    this.intruderPatrolIndex = 0;
    this.intruderPauseTimer = 0;
    this.intruderFleeing = false;
    this.breathStamina = 1.0;
    this.unheldDangerTime = 0;
    this.lastUsedHidingSpotName = 'Belum bersembunyi';
    this.caughtReason = '';
    this.messages = [];
    this.activeReplies = [];
    this.unreadChat = false;
    this.simMinutes = 23 * 60 + 40;
    this.simSeconds = 0;

    this.world.setPowerOn(true);
    this.world.setRoomDoorOpen(false);
    this.world.setBathDoorOpen(false);
    this.world.setBalconyOpen(false);
    this.world.props.foodBagHallway.visible = false;
    this.world.props.foodBagDesk.visible = false;

    this.intruder.group.visible = false;
    this.intruder.setFlashlightOn(false);

    this.setInteractableEnabled('ep2_laptop', false);
    this.setInteractableEnabled('ep2_food_hallway', false);
    this.setInteractableEnabled('ep2_desk_drop', false);
    this.setInteractableEnabled('hide_kost_wardrobe', false);
    this.setInteractableEnabled('hide_kost_underbed', false);
    this.setInteractableEnabled('hide_kost_bathroom', false);
    const rDoor = this.interactables.find((i) => i.id === 'ep2_room_door');
    if (rDoor) {
      rDoor.enabled = true;
      rDoor.label = 'Buka Pintu Kamar 304';
    }
    const bDoor = this.interactables.find((i) => i.id === 'ep2_bath_door');
    if (bDoor) bDoor.label = 'Buka Pintu Kamar Mandi';

    this.player.setSpawn(0.2, 0.4, 0, -0.05);
    this.player.setHeldBoxVisible(false);
    this.player.setHeldPhoneVisible(false);
    this.player.setTargetFov(68);
    this.hud.setHidingPeekMode('none');
    this.hud.setPeepholeOpen(false);
    this.hud.setPhoneBadge(false);
    this.hud.setDangerVignette(0);
    this.vhs.setDanger(0);
  }

  private beginAct1Routine(): void {
    this.state = 'ACT1_ROUTINE';
    this.hud.showGameplayHud();
    this.hud.setActBadge('EP 02 · BABAK 1 · NORMAL');
    this.hud.setObjective('Buka HP untuk membaca pesan dari Dina (Kamar 302).');
    this.player.setControlsEnabled(true);
    this.player.requestPointerLock();

    this.pushChatMessage('system', 'Kamar 304 · 23:40 WIB');
    setTimeout(() => {
      if (this.state !== 'ACT1_ROUTINE') return;
      this.pushChatMessage(
        'rian',
        'Nad, gue udah di kereta pulang kampung ya. Lantai 2 kosong semua malem ini.'
      );
      this.pushChatMessage(
        'rian',
        'Kata Pak RT gerbang bawah udah digembok kok. Jangan begadang banget ngerjain tugas di laptop!'
      );
      this.setChatReplies([
        {
          id: 'e2_r1a',
          text: 'Hati-hati di jalan Din! Iya ini bentar lagi kelar tugasnya.',
          onSelect: () => this.onAct1Reply('Hati-hati di jalan Din! Iya ini bentar lagi kelar tugasnya.')
        },
        {
          id: 'e2_r1b',
          text: 'Sip aman, ini juga sambil nunggu makanan ojol dateng.',
          onSelect: () => this.onAct1Reply('Sip aman, ini juga sambil nunggu makanan ojol dateng.')
        }
      ]);
      this.setInteractableEnabled('ep2_laptop', true);
    }, 800);
  }

  private onAct1Reply(replyText: string): void {
    this.pushChatMessage('dika', replyText, false);
    this.setChatReplies([]);
    setTimeout(() => {
      this.pushChatMessage('rian', 'Oke kabarin ya kalau ada apa-apa!');
    }, 900);
    this.hud.setObjective('Dekati Meja Belajar dan selesaikan tugas di Laptop.');
  }

  private beginAct2Knock(): void {
    this.state = 'ACT2_INTRUDER_VISIT';
    this.simMinutes = 24 * 60 + 8; // 00:08
    this.flickerActive = true;
    this.roomDoorOpen = false;
    this.roomDoorLocked = true;
    this.world.setRoomDoorOpen(false);
    this.hud.setActBadge('EP 02 · BABAK 2 · JANGGAL');
    this.sound.setTensionDrone(0.35);

    this.hud.showSubtitle(
      'Isi amplopnya... foto jendela balkon Kamarku yang diambil dari gang gelap di bawah?!',
      4.5
    );

    const rDoor = this.interactables.find((i) => i.id === 'ep2_room_door')!;
    rDoor.label = 'Intip Lewat Lubang Pintu (Peephole)';

    setTimeout(() => {
      if (this.state !== 'ACT2_INTRUDER_VISIT') return;
      this.sound.playDoorKnock();
      this.player.triggerShake(0.16);
      this.hud.showSubtitle('TOK... TOK... TOK... Ada yang mengetuk pintu Kamar 304.', 4.5);
      this.hud.setObjective('Dekati Pintu Kamar 304 dan intip lewat Lubang Pintu (Peephole).');
    }, 2600);
  }

  private openPeephole(): void {
    this.player.exitPointerLock();
    this.hud.setPhoneOpen(false);
    this.sound.playInteractClick();

    if (this.peepholeSeenCount === 0) {
      this.peepholeSeenCount = 1;
      this.hud.setPeepholeOpen(
        true,
        true,
        'Koridor Lantai 2 — Seseorang berjaket gelap berdiri tepat di depan pintu kamarmu...'
      );
      this.sound.playSubtleSting();
      this.hud.showDialogue({
        speaker: 'Orang Asing di Balik Pintu',
        line: 'Permisi Mbak... saya penjaga kost baru. Katanya ada pipa bocor di kamar mandi 304, boleh saya masuk cek sebentar?',
        choices: [
          {
            label: 'Maaf Pak, nggak ada yang bocor kok. Besok pagi aja ya.',
            onSelect: () => this.afterPeepholeDialogue()
          },
          {
            label: 'Tunggu, penjaga kost di sini bukannya Mas Budi ya?',
            onSelect: () => this.afterPeepholeDialogue()
          }
        ]
      });
    } else {
      // Second look: hallway is suddenly empty!
      this.hud.setPeepholeOpen(
        true,
        false,
        'Koridor kosong... lampu lorong berkedip. Ke mana dia pergi?!'
      );
      setTimeout(() => {
        if (this.state === 'ACT2_CCTV_REVEAL') {
          this.hud.setPeepholeOpen(false);
          this.triggerAct3Blackout(false);
        }
      }, 2200);
    }
  }

  public closePeephole(): void {
    if (!this.hud.isPeepholeOpen()) return;
    this.hud.setPeepholeOpen(false);
    if (!this.hud.hasDialogueOpen() && this.state !== 'TITLE_VHS') {
      this.player.requestPointerLock();
    }
  }

  private afterPeepholeDialogue(): void {
    this.hud.clearDialogue();
    this.hud.setPeepholeOpen(false);
    this.state = 'ACT2_CCTV_REVEAL';
    this.player.requestPointerLock();

    this.hud.showSubtitle('Dia tidak menjawab... terdengar gagang pintu kamar tetangga dicoba satu per satu!', 4.2);
    this.sound.playHandleRattle();

    setTimeout(() => {
      if (this.state !== 'ACT2_CCTV_REVEAL') return;
      this.pushChatMessage(
        'rian',
        'HAH?! Penjaga kost kan cuma Mas Budi, dan dia lagi cuti nikahan di Jawa!!'
      );
      this.pushChatMessage(
        'rian',
        'JANGAN BUKA PINTU NAD!! Aku udah telpon Pak RT buat naik ke lantai 2 sekarang!'
      );
      this.setChatReplies([
        {
          id: 'e2_r2a',
          text: 'Dia baru aja nyoba gagang pintu koridor! Aku gemeteran Din!',
          onSelect: () => {
            this.pushChatMessage('dika', 'Dia baru aja nyoba gagang pintu koridor! Aku gemeteran Din!', false);
            this.setChatReplies([]);
          }
        }
      ]);
      this.hud.setObjective('Cek Lubang Pintu sekali lagi — suara langkah di koridor tiba-tiba berhenti.');
    }, 1600);
  }

  public startFromAct3Checkpoint(): void {
    this.player.setSpawn(0.1, -0.3, Math.PI, -0.04);
    this.hud.hideAllOverlays();
    this.hud.showGameplayHud();
    this.player.setControlsEnabled(true);
    this.player.requestPointerLock();
    this.world.props.foodBagDesk.visible = true;
    this.world.props.foodBagHallway.visible = false;
    this.setInteractableEnabled('ep2_laptop', false);
    this.setInteractableEnabled('ep2_food_hallway', false);
    this.setInteractableEnabled('ep2_desk_drop', false);
    this.triggerAct3Blackout(true);
  }

  private triggerAct3Blackout(isCheckpointRetry = false): void {
    this.state = 'ACT3_BLACKOUT';
    this.simMinutes = 24 * 60 + 24; // 00:24
    this.powerOn = false;
    this.flickerActive = false;
    this.rescueActive = false;
    this.act3Elapsed = 0;
    this.intruderPatrolIndex = 0;
    this.intruderPauseTimer = 0;
    this.intruderFleeing = false;
    this.breathStamina = 1.0;
    this.unheldDangerTime = 0;

    this.hud.setPeepholeOpen(false);
    this.hud.setActBadge('EP 02 · BABAK 3 · PENYUSUP');
    this.world.setPowerOn(false);
    this.world.setRoomDoorOpen(false);
    this.world.setBalconyOpen(true);

    this.sound.playBalconyPry();
    this.sound.playPowerOut();
    this.sound.setTensionDrone(0.88);
    this.vhs.triggerGlitch(1.0);
    this.player.triggerShake(0.45);
    this.vibrateSafe([130, 60, 220]);

    this.setInteractableEnabled('ep2_room_door', false);
    this.setInteractableEnabled('hide_kost_wardrobe', true);
    this.setInteractableEnabled('hide_kost_underbed', true);
    this.setInteractableEnabled('hide_kost_bathroom', true);

    // Intruder climbs in from balcony behind room
    this.intruder.group.visible = true;
    this.intruder.group.position.set(1.25, 0, 3.6);
    this.intruder.setFlashlightOn(true, 6.8);
    this.intruder.setSweepFlashlight(0);

    if (!isCheckpointRetry) {
      this.pushChatMessage('rian', 'NAD!! Pak RT lagi naik tangga! MATIIN HP & SEMBUNYI SEKARANG!');
      this.setChatReplies([]);
    }

    this.hud.showSubtitle(
      'KREK!! Lampu mati! Pintu balkon dicongkel terbuka — MATIKAN HP & SEMBUNYI SEKARANG!',
      5.8
    );
    this.hud.setObjective('Sembunyi di Lemari Kayu / Kolong Ranjang / Kamar Mandi, lalu matikan layar HP!');
  }

  private triggerRescueArrival(): void {
    this.state = 'ACT3_POLICE_ARRIVED';
    this.simMinutes = 24 * 60 + 34;
    this.rescueActive = true;
    this.intruderFleeing = true;
    this.intruder.setFlashlightOn(false);

    this.sound.playDoorKnock();
    this.sound.setHeartbeat(0);
    this.sound.setTensionDrone(0.2);
    this.hud.setBreathIndicator(false, 1);
    this.hud.setDangerVignette(0);
    this.vhs.setDanger(0);

    const rDoor = this.interactables.find((i) => i.id === 'ep2_room_door')!;
    rDoor.enabled = true;
    rDoor.label = 'Buka Pintu & Temui Pak RT';

    this.hud.setActBadge('EP 02 · PAK RT TIBA');
    this.hud.showSubtitle(
      'Pak RT: "WOI! SIAPA DI DALAM?!" — Penyusup panik dan langsung kabur lewat balkon!',
      5.5,
      true
    );
    this.hud.setObjective('Keluar dari persembunyian, lalu buka Pintu Kamar 304 untuk menemui Pak RT.');
  }

  private triggerCaught(reason: string): void {
    if (this.state === 'FAIL_CAUGHT' || this.state === 'ENDING_SAFE') return;
    this.state = 'FAIL_CAUGHT';
    this.caughtReason = reason;
    this.player.setControlsEnabled(false);
    this.player.exitPointerLock();
    this.hud.setPhoneOpen(false);
    this.hud.setPeepholeOpen(false);
    this.hud.setBreathIndicator(false, 0);
    this.hud.setHidingPeekMode('none');
    this.player.setHeldPhoneVisible(false);

    const camPos = this.player.camera.position.clone();
    const camForward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.player.camera.quaternion);
    camForward.y = 0;
    if (camForward.lengthSq() < 0.001) camForward.set(1, 0, 0);
    camForward.normalize();

    this.intruder.group.visible = true;
    this.intruder.group.position.set(
      camPos.x + camForward.x * 0.82,
      Math.max(0, camPos.y - 1.55),
      camPos.z + camForward.z * 0.82
    );
    this.intruder.facePoint(camPos, 1);
    this.intruder.setFlashlightOn(true, 12.0);
    this.jumpscareTarget.set(
      this.intruder.group.position.x,
      this.intruder.group.position.y + 1.66,
      this.intruder.group.position.z
    );
    this.player.setTargetFov(52);
    this.player.triggerShake(0.95);
    this.vibrateSafe([250, 50, 280]);

    this.sound.playCaughtStinger();
    this.sound.setHeartbeat(0);
    this.sound.setTensionDrone(0);
    this.vhs.triggerGlitch(1.35);

    setTimeout(() => {
      if (this.state !== 'FAIL_CAUGHT') return;
      this.hud.showEnding({
        kicker: 'EPISODE 02 · REKAMAN TERPUTUS · 00:29 WIB',
        title: 'TERTANGKAP',
        body: `${this.caughtReason}\n\nPintu persembunyian ditarik terbuka dengan kasar dan cahaya senter langsung menyilaukan matamu.`,
        stats: 'Tips: Matikan layar HP saat sembunyi dan tahan tombol Tahan Napas ketika penyusup berhenti di dekatmu.',
        showCheckpointRetry: true
      });
    }, 900);
  }

  private triggerGoodEnding(): void {
    this.state = 'ENDING_SAFE';
    this.player.setControlsEnabled(false);
    this.player.exitPointerLock();
    this.sound.setTensionDrone(0);
    this.sound.setHeartbeat(0);

    this.hud.showEnding({
      kicker: 'EPILOG EPISODE 02 · KAMAR 304 SELESAI',
      title: 'SELAMAT',
      body:
        'Pak RT dan dua warga langsung memeriksa balkon dan gang bawah, namun pelaku sudah kabur meninggalkan tangga bambu yang disandarkan ke tembok.\n' +
        'Ternyata pria itu adalah mantan penghuni lama yang sempat diusir setahun lalu.\n\n' +
        'Minggu depannya saya langsung pindah kost dan selalu memeriksa kunci balkon dua kali sebelum tidur.',
      stats: `Spot Persembunyian: ${this.lastUsedHidingSpotName} · Pintu Kamar Terkunci: ${this.roomDoorLocked ? 'Ya' : 'Tidak'}`,
      showCheckpointRetry: false
    });
  }

  public togglePhone(): void {
    if (
      this.state === 'TITLE_VHS' ||
      this.state === 'INTRO_TEXT' ||
      this.state === 'ENDING_SAFE' ||
      this.state === 'FAIL_CAUGHT' ||
      this.hud.isPeepholeOpen() ||
      this.hud.hasDialogueOpen()
    ) {
      return;
    }

    const next = !this.hud.isPhoneOpen();
    this.hud.setPhoneOpen(next, !this.powerOn);
    this.sound.playInteractClick();

    if (next) {
      this.unreadChat = false;
      this.hud.setPhoneBadge(false);
      this.hud.renderChat(this.messages, this.activeReplies);
      this.player.exitPointerLock();
    } else {
      this.player.requestPointerLock();
    }
  }

  private pushChatMessage(sender: 'rian' | 'dika' | 'system', text: string, notify = true): void {
    const shortTime = this.formatShortTime();
    this.messages.push({
      id: `m2_${Date.now()}_${Math.random()}`,
      sender,
      text,
      time: shortTime
    });
    if (sender === 'rian' && notify) {
      this.sound.playPhoneNotif();
      this.vibrateSafe([45, 35, 45]);
      if (!this.hud.isPhoneOpen()) {
        this.unreadChat = true;
        this.hud.setPhoneBadge(true);
      }
    }
    if (this.hud.isPhoneOpen()) {
      this.hud.renderChat(this.messages, this.activeReplies);
    }
  }

  private setChatReplies(replies: ChatReplyOption[]): void {
    this.activeReplies = replies;
    if (this.hud.isPhoneOpen()) {
      this.hud.renderChat(this.messages, this.activeReplies);
    }
  }

  public update(dt: number, elapsed: number): void {
    if (
      this.state !== 'TITLE_VHS' &&
      this.state !== 'INTRO_TEXT' &&
      this.state !== 'ENDING_SAFE' &&
      this.state !== 'FAIL_CAUGHT'
    ) {
      this.simSeconds += dt * 4;
      if (this.simSeconds >= 60) {
        this.simSeconds -= 60;
        this.simMinutes += 1;
      }
    }

    this.hud.setClock(this.formatFullClock(), this.formatShortTime());

    const phoneLightOn = this.hud.isPhoneOpen();
    this.world.lights.phoneLight.intensity = phoneLightOn ? (this.powerOn ? 0.5 : 1.75) : 0;
    this.world.lights.phoneLight.position.copy(this.player.camera.position);
    this.player.setHeldPhoneVisible(phoneLightOn);

    if (this.state !== 'FAIL_CAUGHT') {
      const targetFov = this.hud.hasDialogueOpen()
        ? 61
        : this.player.activeHidingSpot && this.player.isHoldingBreathKey() && this.hud.isBreathActive()
          ? 57
          : 68;
      this.player.setTargetFov(targetFov);
    }

    this.world.updateEnvironment(dt, elapsed, this.flickerActive, this.rescueActive, this.powerOn);

    switch (this.state) {
      case 'TITLE_VHS':
        this.player.camera.position.set(-0.6 + Math.sin(elapsed * 0.2) * 0.45, 1.52, -0.8);
        this.player.camera.lookAt(1.8, 1.1, 1.2 + Math.cos(elapsed * 0.22) * 0.8);
        break;

      case 'INTRO_TEXT': {
        const prev = Math.floor(this.introCharCount);
        this.introCharCount = Math.min(EP2_INTRO_SCRIPT.length, this.introCharCount + dt * 36);
        const cur = Math.floor(this.introCharCount);
        this.hud.showIntro(EP2_INTRO_SCRIPT.slice(0, cur));
        this.introBlipAccum += cur - prev;
        if (this.introBlipAccum >= 3 && cur < EP2_INTRO_SCRIPT.length) {
          this.introBlipAccum = 0;
          this.sound.playTextBlip(240, 0.032);
        }
        this.introAutoTimer += dt;
        if (this.introAutoTimer >= 13.5) {
          this.skipIntro();
        }
        break;
      }

      case 'ACT3_BLACKOUT':
      case 'ACT3_HIDE_SURVIVE':
        this.updateAct3Stealth(dt, elapsed);
        break;

      case 'ACT3_POLICE_ARRIVED':
        if (this.intruderFleeing) {
          const done = this.intruder.moveTowards(new THREE.Vector3(1.25, 0, 4.3), 2.8, dt, () =>
            this.sound.playFootstep(true, 0.5)
          );
          if (done) {
            this.intruder.group.visible = false;
            this.intruderFleeing = false;
          }
        }
        break;

      case 'FAIL_CAUGHT':
        this.player.lookTowardsWorldPoint(this.jumpscareTarget, dt, 18);
        break;
    }

    this.intruder.updateAnimation(dt, this.state === 'ACT3_BLACKOUT' || this.state === 'ACT3_HIDE_SURVIVE');
  }

  private updateAct3Stealth(dt: number, elapsed: number): void {
    this.act3Elapsed += dt;
    const grace = this.act3Elapsed < 6.5;
    const inv = this.intruder;

    inv.setSweepFlashlight(Math.sin(elapsed * 2.0) * 0.45);

    if (!grace) {
      const wp = this.patrolPoints[this.intruderPatrolIndex];
      if (this.intruderPauseTimer > 0) {
        this.intruderPauseTimer -= dt;
        if (wp.lookAt) inv.facePoint(wp.lookAt, dt * 0.8);
        if (this.intruderPauseTimer <= 0) {
          this.intruderPatrolIndex = (this.intruderPatrolIndex + 1) % this.patrolPoints.length;
        }
      } else {
        const reached = inv.moveTowards(wp.pos, 1.28, dt, () => {
          const d = inv.group.position.distanceTo(this.player.position);
          this.sound.playFootstep(true, Math.max(0.25, Math.min(1.0, 1.2 - d / 8)));
        });
        if (reached) this.intruderPauseTimer = wp.pause;
      }
    } else {
      inv.moveTowards(new THREE.Vector3(1.25, 0, 2.95), 0.28, dt, () => this.sound.playFootstep(true, 0.45));
    }

    const dist = inv.group.position.distanceTo(this.player.position);
    const proximity = Math.max(0, Math.min(1, 1 - (dist - 1.1) / 5.8));
    this.sound.setHeartbeat(proximity);
    this.hud.setDangerVignette(proximity * 0.85);
    this.vhs.setDanger(proximity);

    const hidingSpot = this.player.activeHidingSpot;
    const phoneOn = this.hud.isPhoneOpen();

    if (hidingSpot) {
      if (!grace && phoneOn && dist < 4.2) {
        this.triggerCaught('Cahaya layar HP-mu langsung terlihat dari celah persembunyian.');
        return;
      }
      const needsBreath = !grace && dist < hidingSpot.checkRadius;
      const holding = this.player.isHoldingBreathKey();
      if (needsBreath) {
        if (holding && this.breathStamina > 0.04) {
          this.breathStamina = Math.max(0, this.breathStamina - dt / 6.5);
          this.unheldDangerTime = Math.max(0, this.unheldDangerTime - dt * 1.5);
        } else {
          this.unheldDangerTime += dt;
          if (this.unheldDangerTime > 2.4) {
            this.triggerCaught('Kamu terdengar bernapas terengah-engah saat ia berhenti di depan persembunyianmu.');
            return;
          }
        }
        this.hud.setBreathIndicator(true, this.breathStamina, holding && this.breathStamina > 0.04);
      } else {
        this.breathStamina = Math.min(1, this.breathStamina + dt * 0.42);
        this.unheldDangerTime = Math.max(0, this.unheldDangerTime - dt * 2);
        this.hud.setBreathIndicator(false, this.breathStamina, false);
      }
    } else {
      this.hud.setBreathIndicator(false, this.breathStamina, false);
      if (!grace) {
        const toPlayer = this.player.position.clone().sub(inv.group.position);
        const forward = new THREE.Vector3(Math.sin(inv.group.rotation.y), 0, Math.cos(inv.group.rotation.y));
        const facingDot = toPlayer.clone().normalize().dot(forward);

        if (dist < 1.45 || (dist < 3.9 && facingDot > 0.56)) {
          this.triggerCaught('Sinar senter penyusup menyorot tepat ke arahmu di dalam kamar.');
          return;
        }
        if (phoneOn && dist < 5.0) {
          this.triggerCaught('Layar HP-mu menyala terang di tengah gelapnya Kamar 304.');
          return;
        }
        if (this.player.noiseLevel >= 0.85 && dist < 5.0) {
          this.triggerCaught('Suara langkah larimu di lantai kayu langsung ketahuan.');
          return;
        }
      }
    }

    if (this.act3Elapsed >= 36) {
      this.triggerRescueArrival();
    }
  }

  private vibrateSafe(pattern: number[]): void {
    try {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(pattern);
      }
    } catch {
      // Ignore on unsupported browsers
    }
  }

  private formatShortTime(): string {
    const h = Math.floor(this.simMinutes / 60) % 24;
    const m = this.simMinutes % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  private formatFullClock(): string {
    const s = Math.floor(this.simSeconds);
    return `${this.formatShortTime()}:${String(s).padStart(2, '0')}`;
  }

  public getSnapshot(): Record<string, unknown> {
    return {
      episode: 'ep2',
      state: this.state,
      clock: this.formatFullClock(),
      powerOn: this.powerOn,
      playerPos: {
        x: Number(this.player.position.x.toFixed(2)),
        z: Number(this.player.position.z.toFixed(2))
      },
      crouching: this.player.isCrouching,
      hidingSpot: this.player.activeHidingSpot?.id ?? null,
      phoneOpen: this.hud.isPhoneOpen(),
      unreadChat: this.unreadChat,
      peepholeOpen: this.hud.isPeepholeOpen(),
      laptopDone: this.laptopDone,
      foodOnDesk: this.foodOnDesk,
      act3Elapsed: Number(this.act3Elapsed.toFixed(1)),
      intruderVisible: this.intruder.group.visible,
      rescueActive: this.rescueActive
    };
  }
}
