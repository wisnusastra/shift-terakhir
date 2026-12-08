import * as THREE from 'three';
import type { ChatMessage, ChatReplyOption, GameState, Interactable } from '../types';
import type { StoreWorld } from '../world/storeBuilder';
import { LowPolyCharacter } from '../world/characters';
import type { PlayerController } from './playerController';
import type { HudManager } from '../ui/hudManager';
import type { SoundEngine } from '../audio/soundEngine';
import type { VhsRenderer } from '../graphics/vhsRenderer';
import type { CctvFeedState } from '../world/cctvRenderer';
import type { RetroTexturePack } from '../graphics/textures';

const INTRO_SCRIPT = [
  'Nama saya Dika. Waktu kejadian ini, umur saya 21 tahun.',
  'Kejadiannya bulan November 2023, waktu saya menggantikan shift malam teman di sebuah minimarket 24 jam pinggir jalan.',
  '',
  'Malam itu hujan turun deras sejak lewat tengah malam dan jalanan benar-benar sepi.',
  'Saya nggak pernah menyangka... pintu gudang belakang sebenarnya sudah rusak sejak sore.'
].join('\n');

export class StoryDirector {
  public state: GameState = 'TITLE_VHS';
  public readonly interactables: Interactable[] = [];
  public readonly customer: LowPolyCharacter;
  public readonly customer2: LowPolyCharacter;
  public readonly intruder: LowPolyCharacter;

  private powerOn = true;
  private flickerActive = false;
  private policeActive = false;
  private frontDoorOpen = false;
  private backroomDoorOpen = false;
  private frontDoorLocked = false;

  private holdingRestockBox = false;
  private restockDone = false;
  private holdingTrashBag = false;
  private trashDone = false;
  private activeCustomerIndex: 1 | 2 = 1;
  private customerStage: 'none' | 'entering' | 'waiting' | 'leaving' = 'none';
  private intruderVisitStage: 'none' | 'entering' | 'inspecting' | 'to_counter' | 'waiting' | 'leaving' = 'none';
  private stageTimer = 0;

  // CCTV reveal & window peek state
  private cctvRevealed = false;
  private cctvViewTimer = 0;
  private cam4IntruderVisible = false;
  private cam4NoSignal = false;
  private scooterParked = false;
  private riderPresent = true;
  private blackoutCountdown = -1;
  private windowPeekTimer = 0;
  private windowPeekTriggered = false;
  private jumpscareTarget = new THREE.Vector3();
  private introBlipAccum = 0;

  // Act 3 Stealth & AI state
  private act3Elapsed = 0;
  private intruderPatrolIndex = 0;
  private intruderPauseTimer = 0;
  private intruderFleeing = false;
  private breathStamina = 1.0;
  private unheldDangerTime = 0;
  private lastUsedHidingSpotName = 'Belum bersembunyi';
  private caughtReason = '';

  // Intro typewriter
  private introCharCount = 0;
  private introAutoTimer = 0;

  // Chat state
  private messages: ChatMessage[] = [];
  private activeReplies: ChatReplyOption[] = [];
  private unreadChat = false;

  // Clock simulation (starts 01:15:00)
  private simMinutes = 75; // 1 * 60 + 15
  private simSeconds = 0;

  private readonly patrolPoints: Array<{ pos: THREE.Vector3; pause: number; lookAt?: THREE.Vector3 }> = [
    { pos: new THREE.Vector3(1.5, 0, 5.1), pause: 1.0 },
    { pos: new THREE.Vector3(-0.35, 0, 4.2), pause: 1.4, lookAt: new THREE.Vector3(-4.2, 0, 4.5) },
    { pos: new THREE.Vector3(-0.35, 0, 2.0), pause: 2.2, lookAt: new THREE.Vector3(2.2, 0, 2.3) },
    { pos: new THREE.Vector3(1.85, 0, 0.5), pause: 1.4, lookAt: new THREE.Vector3(1.6, 0, 2.4) },
    { pos: new THREE.Vector3(1.85, 0, -2.8), pause: 1.6, lookAt: new THREE.Vector3(-2.1, 0, -2.8) },
    { pos: new THREE.Vector3(-0.95, 0, -2.75), pause: 4.2, lookAt: new THREE.Vector3(-2.5, 0, -2.9) },
    { pos: new THREE.Vector3(-0.4, 0, -4.6), pause: 1.6, lookAt: new THREE.Vector3(-2.6, 0, -3.0) },
    { pos: new THREE.Vector3(0.3, 0, 0.8), pause: 2.0, lookAt: new THREE.Vector3(2.0, 0, 2.2) }
  ];

  constructor(
    private readonly world: StoreWorld,
    private readonly player: PlayerController,
    private readonly hud: HudManager,
    private readonly sound: SoundEngine,
    private readonly vhs: VhsRenderer,
    textures: RetroTexturePack
  ) {
    // Build Customer 1 (Mas Hendra) with retro PS1 face & blue jacket fabric
    this.customer = new LowPolyCharacter({
      jacketColor: 0x2c567a,
      pantsColor: 0x26292e,
      skinColor: 0xc29572,
      hasRaincoatCap: false,
      hasFlashlight: false,
      faceTexture: textures.faceCustomer,
      jacketTexture: textures.jacketFabricBlue
    });
    this.customer.group.visible = false;
    this.world.scene.add(this.customer.group);

    // Build Customer 2 (Mbak Sari — late-night student with ominous foreshadowing)
    this.customer2 = new LowPolyCharacter({
      jacketColor: 0x662b34,
      pantsColor: 0x1f2228,
      skinColor: 0xcfa383,
      hasRaincoatCap: false,
      hasFlashlight: false,
      hasLongHair: true,
      faceTexture: textures.faceCustomer2,
      jacketTexture: textures.jacketFabricMaroon
    });
    this.customer2.group.visible = false;
    this.world.scene.add(this.customer2.group);

    // Build Intruder (Dark raincoat + cap + 3D flashlight + eerie retro PS1 face)
    this.intruder = new LowPolyCharacter({
      jacketColor: 0x161b1e,
      pantsColor: 0x121417,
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

    // Backroom door toggle
    this.interactables.push({
      id: 'backroom_door',
      mesh: p.backroomDoorPivot,
      label: 'Buka Pintu Gudang',
      enabled: true,
      maxDistance: 2.5,
      onInteract: () => {
        this.backroomDoorOpen = !this.backroomDoorOpen;
        this.world.setDoorOpen('backroom', this.backroomDoorOpen);
        this.sound.playInteractClick();
        const item = this.interactables.find((i) => i.id === 'backroom_door');
        if (item) item.label = this.backroomDoorOpen ? 'Tutup Pintu Gudang' : 'Buka Pintu Gudang';
      }
    });

    // Restock cardboard box in backroom
    this.interactables.push({
      id: 'restock_box',
      mesh: p.restockBoxInBackroom,
      label: 'Ambil Kardus Air Mineral',
      enabled: false,
      maxDistance: 2.6,
      onInteract: () => {
        this.holdingRestockBox = true;
        this.player.setHeldBoxVisible(true);
        p.restockBoxInBackroom.visible = false;
        this.setInteractableEnabled('restock_box', false);
        this.setInteractableEnabled('fridge_restock', true);
        this.sound.playInteractClick();
        this.hud.showSubtitle('Lumayan berat juga... tinggal ditaruh di depan kulkas minuman.');
        this.hud.setObjective('Letakkan kardus air mineral di depan Kulkas Minuman Kaca (kanan belakang toko).');
      }
    });

    // Beverage fridge restock dropoff
    this.interactables.push({
      id: 'fridge_restock',
      mesh: p.fridgeMesh,
      label: 'Tata Kardus di Depan Kulkas',
      enabled: false,
      maxDistance: 3.1,
      onInteract: () => {
        if (!this.holdingRestockBox) return;
        this.holdingRestockBox = false;
        this.player.setHeldBoxVisible(false);
        this.restockDone = true;
        p.restockBoxAtFridge.visible = true;
        this.setInteractableEnabled('fridge_restock', false);
        this.setInteractableEnabled('trash_bag', true);
        this.setInteractableEnabled('front_door', true);
        this.sound.playInteractClick();
        this.hud.showSubtitle('Oke beres, stok minuman udah di depan kulkas. Sekalian buang sampah ke luar sebelum sepi.');
        this.hud.setObjective('Ambil Kantong Sampah Hitam (dekat dispenser/kasir), lalu buang ke Tong Sampah di Parkiran Luar.');
      }
    });

    // Act 1 Extended Task: Take indoor trash bag out to outdoor parking dumpster!
    this.interactables.push({
      id: 'trash_bag',
      mesh: p.trashBagIndoor,
      label: 'Ambil Kantong Sampah',
      enabled: false,
      maxDistance: 2.6,
      onInteract: () => {
        this.holdingTrashBag = true;
        p.trashBagIndoor.visible = false;
        this.setInteractableEnabled('trash_bag', false);
        this.setInteractableEnabled('outdoor_dumpster', true);
        this.sound.playInteractClick();
        this.hud.showSubtitle('Hujan deras banget di luar... cepet-cepet buang ke tong sampah parkiran kanan.');
        this.hud.setObjective('Buka Pintu Kaca Depan [E], keluar ke Parkiran, dan buang sampah ke Tong Sampah Hijau (kanan).');
      }
    });

    this.interactables.push({
      id: 'outdoor_dumpster',
      mesh: p.outdoorDumpster,
      label: 'Buang Sampah ke Tong Luar',
      enabled: false,
      maxDistance: 3.0,
      onInteract: () => {
        if (!this.holdingTrashBag) return;
        this.holdingTrashBag = false;
        this.trashDone = true;
        this.setInteractableEnabled('outdoor_dumpster', false);
        this.sound.playInteractClick();
        this.sound.playThunder();
        this.hud.showSubtitle('Sepi banget jalanan malam ini... mending langsung masuk lagi ke dalam.');
        this.beginAct1Customer(1);
      }
    });

    // Inspect parked dark scooter up close in Act 2
    this.interactables.push({
      id: 'inspect_scooter',
      mesh: p.scooterGroup,
      label: 'Periksa Motor Gelap',
      enabled: false,
      maxDistance: 3.1,
      onInteract: () => {
        this.setInteractableEnabled('inspect_scooter', false);
        this.sound.playSubtleSting();
        this.hud.showSubtitle('Mesinnya masih hangat, plat nomornya dilipat pakai lakban hitam... Siapa orang ini?!', 4.8);
      }
    });

    // Customer 1 checkout scan
    this.interactables.push({
      id: 'customer_checkout',
      mesh: p.counterItem1,
      label: 'Scan Belanjaan Pelanggan',
      enabled: false,
      maxDistance: 2.8,
      onInteract: () => {
        if (this.state === 'ACT1_CUSTOMER' && this.customerStage === 'waiting') {
          this.setInteractableEnabled('customer_checkout', false);
          this.sound.playBarcodeBeep();
          setTimeout(() => this.sound.playBarcodeBeep(), 220);
          this.player.exitPointerLock();
          if (this.activeCustomerIndex === 1) {
            this.hud.showDialogue({
              speaker: 'Mas Hendra (Pelanggan)',
              line: 'Totalnya berapa Mas? Hujan deras banget ya malam ini.',
              choices: [
                {
                  label: 'Rp 18.000 Mas. Iya nih, dari tadi awet banget hujannya.',
                  onSelect: () => this.finishCustomerDialogue('Makasih ya Mas, semangat shift malamnya!')
                },
                {
                  label: 'Rp 18.000 ya Mas. Hati-hati di jalan, aspalnya licin.',
                  onSelect: () => this.finishCustomerDialogue('Siap Mas, makasih banyak! Jaga diri juga ya sendirian.')
                }
              ]
            });
          } else {
            this.hud.showDialogue({
              speaker: 'Mbak Sari (Mahasiswi Lembur)',
              line: 'Mas, maaf mau ngingetin... tadi pas aku lewat depan, ada bapak-bapak jaket gelap berhenti lama di seberang ngeliatin toko ini.',
              choices: [
                {
                  label: 'Serius Mbak? Mungkin lagi neduh aja kali ya...',
                  onSelect: () =>
                    this.finishCustomerDialogue('Bukan neduh deh Mas, soalnya dia di pinggir jalan sambil lihat ke dalam. Hati-hati ya!')
                },
                {
                  label: 'Waduh, makasih infonya Mbak. Nanti aku kunci pintu depan.',
                  onSelect: () =>
                    this.finishCustomerDialogue('Iya Mas, jangan lupa cek CCTV ya. Aku duluan, makasih!')
                }
              ]
            });
          }
        } else if (this.state === 'ACT2_INTRUDER_VISIT' && this.intruderVisitStage === 'waiting') {
          this.setInteractableEnabled('customer_checkout', false);
          this.sound.playBarcodeBeep();
          this.player.exitPointerLock();
          this.hud.showDialogue({
            speaker: 'Pria Berjaket Gelap',
            line: 'Sendirian aja ya Mas jaga malam ini? Boleh numpang ke toilet belakang sebentar?',
            choices: [
              {
                label: 'Maaf Pak, area belakang khusus karyawan.',
                onSelect: () => this.finishIntruderVisitDialogue()
              },
              {
                label: 'Maaf Pak toiletnya rusak, di pom bensin depan ada.',
                onSelect: () => this.finishIntruderVisitDialogue()
              }
            ]
          });
        }
      }
    });

    // Front glass observation (scooter parked outside)
    this.interactables.push({
      id: 'observe_scooter',
      mesh: p.frontGlassInteractMesh,
      label: 'Lihat ke Luar Jendela',
      enabled: false,
      maxDistance: 3.2,
      onInteract: () => {
        this.setInteractableEnabled('observe_scooter', false);
        this.hud.showSubtitle('Motornya masih parkir di luar dengan lampu mati... tapi orangnya nggak kelihatan.');
      }
    });

    // Front door: open/close to explore outdoor parking, lock in Act 2, or exit to police in Act 3
    this.interactables.push({
      id: 'front_door',
      mesh: p.frontDoorPivot,
      label: 'Buka Pintu Kaca Depan',
      enabled: true,
      maxDistance: 2.8,
      onInteract: () => {
        if (this.state === 'ACT3_POLICE_ARRIVED') {
          this.sound.playInteractClick();
          this.frontDoorOpen = true;
          this.world.setDoorOpen('front', true);
          this.triggerGoodEnding();
          return;
        }
        if (this.state === 'ACT2_CCTV_REVEAL' && !this.frontDoorOpen && this.player.position.z > -5.9) {
          this.frontDoorLocked = !this.frontDoorLocked;
          this.world.setFrontDoorLocked(this.frontDoorLocked);
          this.sound.playInteractClick();
          const doorItem = this.interactables.find((i) => i.id === 'front_door')!;
          doorItem.label = this.frontDoorLocked ? 'Buka Slot Kunci Pintu Depan' : 'Kunci Slot Pintu Depan';
          this.hud.showSubtitle(
            this.frontDoorLocked
              ? 'Slot bawah pintu depan sudah dikunci.'
              : 'Slot bawah pintu depan dibuka kembali.'
          );
          return;
        }
        this.frontDoorOpen = !this.frontDoorOpen;
        this.world.setDoorOpen('front', this.frontDoorOpen);
        this.sound.playDoorChime();
        const doorItem = this.interactables.find((i) => i.id === 'front_door')!;
        doorItem.label = this.frontDoorOpen ? 'Tutup Pintu Kaca Depan' : 'Buka Pintu Kaca Depan';
      }
    });

    // CCTV Monitor on counter
    this.interactables.push({
      id: 'cctv_monitor',
      mesh: p.cctvMonitorMesh,
      label: 'Cek Monitor CCTV 4-Channel',
      enabled: true,
      maxDistance: 2.5,
      onInteract: () => {
        if (!this.powerOn) {
          this.hud.showSubtitle('Monitor CCTV mati karena listrik padam.');
          return;
        }
        this.openCctvMonitor();
      }
    });

    // 4 Hiding spots (active during Act 3 blackout & survival)
    const spotBindings: Array<{
      id: 'counter_cabinet' | 'backroom_locker' | 'fridge_corner' | 'office_desk';
      mesh: THREE.Object3D;
      label: string;
    }> = [
      { id: 'counter_cabinet', mesh: p.counterCabinetMesh, label: 'Sembunyi di Kolong Kasir' },
      { id: 'backroom_locker', mesh: p.lockerMesh, label: 'Sembunyi di Dalam Loker Gudang' },
      { id: 'fridge_corner', mesh: p.fridgeCornerMarker, label: 'Sembunyi di Celah Pojok Kulkas' },
      { id: 'office_desk', mesh: p.officeDeskMesh, label: 'Sembunyi di Kolong Meja Kantor' }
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
          this.hud.showSubtitle(`Bersembunyi di ${spot.name}. Jangan sampai layar HP menyala...`);
          if (this.state === 'ACT3_BLACKOUT') {
            this.state = 'ACT3_HIDE_SURVIVE';
            this.hud.setObjective('Tetap diam & matikan HP. Tahan napas saat penyusup lewat sangat dekat.');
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
    this.hud.showIntro('');
    this.sound.unlock();
    this.sound.setPowerState(true);
    this.sound.setRainIntensity(0.45);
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
    this.policeActive = false;
    this.frontDoorOpen = false;
    this.backroomDoorOpen = false;
    this.frontDoorLocked = false;
    this.holdingRestockBox = false;
    this.restockDone = false;
    this.holdingTrashBag = false;
    this.trashDone = false;
    this.activeCustomerIndex = 1;
    this.customerStage = 'none';
    this.intruderVisitStage = 'none';
    this.cctvRevealed = false;
    this.cctvViewTimer = 0;
    this.cam4IntruderVisible = false;
    this.cam4NoSignal = false;
    this.scooterParked = false;
    this.riderPresent = true;
    this.blackoutCountdown = -1;
    this.windowPeekTimer = 0;
    this.windowPeekTriggered = false;
    this.introBlipAccum = 0;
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
    this.simMinutes = 75;
    this.simSeconds = 0;

    this.world.setPowerOn(true);
    this.world.setDoorOpen('front', false);
    this.world.setDoorOpen('backroom', false);
    this.world.setDoorOpen('rear', false);
    this.world.setFrontDoorLocked(false);

    const p = this.world.props;
    p.restockBoxInBackroom.visible = true;
    p.restockBoxAtFridge.visible = false;
    p.trashBagIndoor.visible = true;
    p.counterItem1.visible = false;
    p.counterItem2.visible = false;
    p.scooterGroup.visible = false;
    p.policeCarGroup.visible = false;
    p.rearBucket.position.set(1.9, 0.19, 5.62);
    p.rearBucket.rotation.set(0, 0, 0);

    this.customer.group.visible = false;
    this.customer2.group.visible = false;
    this.intruder.group.visible = false;
    this.intruder.setFlashlightOn(false);

    this.setInteractableEnabled('restock_box', false);
    this.setInteractableEnabled('fridge_restock', false);
    this.setInteractableEnabled('trash_bag', false);
    this.setInteractableEnabled('outdoor_dumpster', false);
    this.setInteractableEnabled('inspect_scooter', false);
    this.setInteractableEnabled('customer_checkout', false);
    this.setInteractableEnabled('observe_scooter', false);
    this.setInteractableEnabled('front_door', true);
    this.setInteractableEnabled('hide_counter_cabinet', false);
    this.setInteractableEnabled('hide_backroom_locker', false);
    this.setInteractableEnabled('hide_fridge_corner', false);
    this.setInteractableEnabled('hide_office_desk', false);
    const brDoor = this.interactables.find((i) => i.id === 'backroom_door');
    if (brDoor) brDoor.label = 'Buka Pintu Gudang';
    const fDoor = this.interactables.find((i) => i.id === 'front_door');
    if (fDoor) fDoor.label = 'Buka Pintu Kaca Depan';

    this.player.resetToCounter();
    this.player.setHeldBoxVisible(false);
    this.player.setHeldPhoneVisible(false);
    this.player.setTargetFov(68);
    this.hud.setHidingPeekMode('none');
    this.hud.setPhoneBadge(false);
    this.hud.setDangerVignette(0);
    this.vhs.setDanger(0);
  }

  // ==================== ACT 1 ====================

  private beginAct1Routine(): void {
    this.state = 'ACT1_ROUTINE';
    this.hud.showGameplayHud();
    this.hud.setActBadge('BABAK 1 · NORMAL');
    this.hud.setObjective('Buka HP [TAB / P] untuk membaca pesan dari Rian.');
    this.player.setControlsEnabled(true);
    this.player.requestPointerLock();

    this.pushChatMessage('system', 'Shift Malam · 01:15 WIB');
    setTimeout(() => {
      if (this.state !== 'ACT1_ROUTINE') return;
      this.pushChatMessage(
        'rian',
        'Dik, makasih banget ya udah mau gantiin shift malam ini. Nyokap gue barusan masuk IGD.'
      );
      this.pushChatMessage(
        'rian',
        'Tolong ambilin 1 dus air mineral di ruang gudang belakang, taruh depan kulkas ya. Nanti jam 2 kalau sepi kunci aja pintu depan.'
      );
      this.setChatReplies([
        {
          id: 'r1_a',
          text: 'Siap Yan, semoga nyokap cepet sembuh. Aman di sini.',
          onSelect: () => this.onAct1Reply('Siap Yan, semoga nyokap cepet sembuh. Aman di sini.')
        },
        {
          id: 'r1_b',
          text: 'Oke sip, nanti gue beresin kulkas sama kunci pintu.',
          onSelect: () => this.onAct1Reply('Oke sip, nanti gue beresin kulkas sama kunci pintu.')
        }
      ]);
      this.setInteractableEnabled('restock_box', true);
    }, 800);
  }

  private onAct1Reply(replyText: string): void {
    this.pushChatMessage('dika', replyText, false);
    this.setChatReplies([]);
    setTimeout(() => {
      this.pushChatMessage('rian', 'Makasih banyak Dik! Nanti gue kabarin lagi.');
    }, 900);
    this.hud.setObjective('Masuk ruang gudang belakang, ambil Kardus Air Mineral, lalu taruh di depan Kulkas.');
  }

  private beginAct1Customer(which: 1 | 2): void {
    this.state = 'ACT1_CUSTOMER';
    this.activeCustomerIndex = which;
    this.simMinutes = which === 1 ? 88 : 96; // 01:28 & 01:36
    this.customerStage = 'entering';
    const activeChar = which === 1 ? this.customer : this.customer2;
    activeChar.group.visible = true;
    activeChar.group.position.set(0.1, 0, -7.8);
    activeChar.group.rotation.y = 0;

    this.sound.playDoorChime();
    this.frontDoorOpen = true;
    this.world.setDoorOpen('front', true);
    this.hud.showSubtitle(
      which === 1
        ? 'Lonceng pintu berbunyi... ada pelanggan masuk.'
        : 'Lonceng pintu berbunyi lagi... seorang mahasiswi masuk berteduh.'
    );
    this.hud.setObjective('Kembali ke meja kasir untuk melayani pelanggan.');
  }

  private finishCustomerDialogue(response: string): void {
    this.hud.clearDialogue();
    this.world.props.counterItem1.visible = false;
    this.world.props.counterItem2.visible = false;
    const speaker = this.activeCustomerIndex === 1 ? 'Mas Hendra' : 'Mbak Sari';
    this.hud.showSubtitle(`${speaker}: "${response}"`, 4.0, true);
    this.customerStage = 'leaving';
    this.player.requestPointerLock();
    this.hud.setObjective('Tunggu pelanggan keluar...');
  }

  // ==================== ACT 2 ====================

  private beginAct2IntruderVisit(): void {
    this.state = 'ACT2_INTRUDER_VISIT';
    this.simMinutes = 104; // 01:44
    this.hud.setActBadge('BABAK 2 · JANGGAL');
    this.flickerActive = true;
    this.scooterParked = true;
    this.riderPresent = true;
    this.world.props.scooterGroup.visible = true;

    this.sound.setRainIntensity(0.95);
    this.sound.playThunder();
    this.vhs.triggerGlitch(0.35);

    this.intruderVisitStage = 'entering';
    this.intruder.group.visible = true;
    this.intruder.setFlashlightOn(false);
    this.intruder.group.position.set(-0.2, 0, -8.2);

    this.sound.playDoorChime();
    this.world.setDoorOpen('front', true);
    this.hud.showSubtitle('Hujan makin deras... seseorang bermantel hujan gelap baru masuk.', 4.5);
    this.hud.setObjective('Amati pelanggan baru dan layani di meja kasir.');
  }

  private finishIntruderVisitDialogue(): void {
    this.hud.clearDialogue();
    this.player.requestPointerLock();
    this.hud.showSubtitle('Pria Berjaket Gelap: "...Ya udah. Nggak jadi beli."', 3.8, true);
    this.intruderVisitStage = 'leaving';
    this.stageTimer = 0;
  }

  private beginAct2CctvReveal(): void {
    this.state = 'ACT2_CCTV_REVEAL';
    this.simMinutes = 118; // 01:58
    this.riderPresent = false; // Rider left scooter outside!
    this.cam4IntruderVisible = true;
    this.cam4NoSignal = false;
    this.sound.setTensionDrone(0.32);

    // Classic Fears to Fathom eerie moment: intruder lingers briefly outside front glass staring in!
    this.windowPeekTriggered = true;
    this.windowPeekTimer = 3.4;
    this.intruder.group.visible = true;
    this.intruder.group.position.set(-2.25, 0, -6.78);
    this.intruder.group.rotation.y = 0; // Face +Z directly through front glass into counter
    this.intruder.setFlashlightOn(false);
    this.sound.playSubtleSting();

    this.setInteractableEnabled('observe_scooter', true);
    this.setInteractableEnabled('inspect_scooter', true);
    this.setInteractableEnabled('front_door', true);
    const fDoor = this.interactables.find((i) => i.id === 'front_door');
    if (fDoor) fDoor.label = 'Kunci Slot Pintu Depan';
    this.hud.showSubtitle('Tunggu... dia masih berdiri di luar kaca ngeliatin ke dalam?!', 4.4);

    setTimeout(() => {
      if (this.state !== 'ACT2_CCTV_REVEAL') return;
      this.pushChatMessage(
        'rian',
        'Eh Dik, gawat!! Aku baru inget gerendel pintu belakang gudang tadi sore patah!'
      );
      this.pushChatMessage(
        'rian',
        'Cuma aku ganjel ember cat doang. Tolong cek Monitor CCTV di kasir sekarang ya!'
      );
      this.setChatReplies([
        {
          id: 'r2_a',
          text: 'Serius Yan?! Tadi ada orang aneh nanyain pintu belakang...',
          onSelect: () => {
            this.pushChatMessage('dika', 'Serius Yan?! Tadi ada orang aneh nanyain pintu belakang...', false);
            this.setChatReplies([]);
          }
        },
        {
          id: 'r2_b',
          text: 'Bentar, gue cek CCTV di meja kasir sekarang!',
          onSelect: () => {
            this.pushChatMessage('dika', 'Bentar, gue cek CCTV di meja kasir sekarang!', false);
            this.setChatReplies([]);
          }
        }
      ]);
      this.hud.setObjective('Baca chat Rian [TAB/P] & periksa Monitor CCTV di meja kasir [E]. (Opsional: kunci pintu depan)');
    }, 2000);
  }

  private openCctvMonitor(): void {
    this.player.exitPointerLock();
    this.hud.setPhoneOpen(false);
    const status = this.cam4NoSignal
      ? 'WARNING: CAM 04 SIGNAL LOST'
      : this.state === 'ACT2_CCTV_REVEAL'
        ? 'MOTION DETECTED · CAM 04 GANG BELAKANG'
        : 'CAM 01-04 LIVE FEED';
    this.hud.setCctvOpen(true, status);
    this.sound.playInteractClick();

    if (this.state === 'ACT2_CCTV_REVEAL' && !this.cctvRevealed) {
      this.cctvRevealed = true;
      this.cctvViewTimer = 0;
      this.hud.showSubtitle('CAM 04!! Ada orang berdiri tepat di depan pintu gudang belakang!', 3.5);
    }
  }

  public closeCctvMonitor(): void {
    if (!this.hud.isCctvOpen()) return;
    this.hud.setCctvOpen(false);
    if (this.state !== 'TITLE_VHS' && this.state !== 'ENDING_SAFE' && this.state !== 'FAIL_CAUGHT') {
      this.player.requestPointerLock();
    }
    if (this.state === 'ACT2_CCTV_REVEAL' && this.cam4NoSignal && this.blackoutCountdown < 0) {
      this.blackoutCountdown = 0.8;
    }
  }

  // ==================== ACT 3 (BLACKOUT & CHECKPOINT) ====================

  public startFromAct3Checkpoint(): void {
    // Clean checkpoint reset right at the moment of blackout
    this.player.resetToCounter();
    this.hud.hideAllOverlays();
    this.hud.showGameplayHud();
    this.player.setControlsEnabled(true);
    this.player.requestPointerLock();

    this.scooterParked = true;
    this.riderPresent = false;
    this.world.props.scooterGroup.visible = true;
    this.world.props.policeCarGroup.visible = false;
    this.world.props.restockBoxInBackroom.visible = false;
    this.world.props.restockBoxAtFridge.visible = true;
    this.world.props.counterItem1.visible = true;
    this.world.props.counterItem2.visible = false;
    this.customer.group.visible = false;

    this.setInteractableEnabled('restock_box', false);
    this.setInteractableEnabled('fridge_restock', false);
    this.setInteractableEnabled('customer_checkout', false);
    this.setInteractableEnabled('observe_scooter', false);

    this.triggerAct3Blackout(true);
  }

  private triggerAct3Blackout(isCheckpointRetry = false): void {
    this.state = 'ACT3_BLACKOUT';
    this.simMinutes = 125; // 02:05
    this.powerOn = false;
    this.flickerActive = false;
    this.policeActive = false;
    this.cam4NoSignal = true;
    this.act3Elapsed = 0;
    this.intruderPatrolIndex = 0;
    this.intruderPauseTimer = 0;
    this.intruderFleeing = false;
    this.breathStamina = 1.0;
    this.unheldDangerTime = 0;

    this.hud.setCctvOpen(false);
    this.hud.setActBadge('BABAK 3 · MATI LAMPU');
    this.world.setPowerOn(false);
    this.world.setDoorOpen('rear', true);
    this.world.setDoorOpen('front', false);
    // Knock over the paint bucket in backroom
    this.world.props.rearBucket.position.set(1.42, 0.16, 5.15);
    this.world.props.rearBucket.rotation.set(Math.PI / 2, 0.4, 0.7);

    this.sound.setPowerState(false);
    this.sound.playBucketCrash();
    this.sound.playPowerOut();
    this.sound.setTensionDrone(0.85);
    this.sound.setPoliceSiren(false);
    this.vhs.triggerGlitch(1.0);
    this.player.triggerShake(0.45);
    this.vibrateSafe([130, 60, 220]);

    // Enable all 4 hiding spots
    this.setInteractableEnabled('hide_counter_cabinet', true);
    this.setInteractableEnabled('hide_backroom_locker', true);
    this.setInteractableEnabled('hide_fridge_corner', true);
    this.setInteractableEnabled('hide_office_desk', true);
    this.setInteractableEnabled('front_door', false);
    this.frontDoorOpen = false;
    this.world.setDoorOpen('front', false);
    // Ensure player is inside store if they were exploring outside
    if (this.player.position.z < -5.6) {
      this.player.setSpawn(-2.8, -3.2, -Math.PI / 2);
    }

    // Position intruder outside rear broken door, ready to enter after grace period
    this.intruder.group.visible = true;
    this.intruder.group.position.set(1.85, 0, 6.45);
    this.intruder.setFlashlightOn(true, 6.5);
    this.intruder.setSweepFlashlight(0);

    if (!isCheckpointRetry) {
      this.pushChatMessage(
        'rian',
        'DIK! CCTV di HP aku mati semua! Aku udah telpon polisi patroli, 1-2 menit lagi sampai!'
      );
      this.pushChatMessage(
        'rian',
        'MATIIN LAYAR HP, JONGKOK [C], SEMBUNYI SEKARANG! JANGAN BIKIN SUARA!'
      );
      this.setChatReplies([]);
    }

    this.hud.showSubtitle(
      'BRAK!! Listrik padam! Pintu gudang belakang terbuka — MATIKAN HP & SEMBUNYI SEKARANG!',
      6.0
    );
    this.hud.setObjective(
      'Cepat sembunyi [E] di Kolong Kasir / Pojok Kulkas / Loker Gudang, lalu matikan HP [TAB/P]!'
    );
  }

  private triggerPoliceArrival(): void {
    this.state = 'ACT3_POLICE_ARRIVED';
    this.simMinutes = 134; // 02:14
    this.policeActive = true;
    this.intruderFleeing = true;
    this.world.props.policeCarGroup.visible = true;
    this.intruder.setFlashlightOn(false);

    this.sound.setPoliceSiren(true);
    this.sound.setHeartbeat(0);
    this.sound.setTensionDrone(0.2);
    this.hud.setBreathIndicator(false, 1);
    this.hud.setDangerVignette(0);
    this.vhs.setDanger(0);

    const fDoor = this.interactables.find((i) => i.id === 'front_door')!;
    fDoor.enabled = true;
    fDoor.label = this.frontDoorLocked
      ? 'Buka Slot Kunci & Temui Polisi'
      : 'Buka Pintu Depan & Temui Polisi';

    this.hud.setActBadge('BABAK 3 · PATROLI TIBA');
    this.hud.showSubtitle('Lampu rotator polisi menyala di luar! Penyusup panik dan lari ke pintu belakang!', 6.0);
    this.hud.setObjective('Keluar dari tempat sembunyi [E], lalu buka Pintu Kaca Depan untuk menemui polisi.');
  }

  private triggerCaught(reason: string): void {
    if (this.state === 'FAIL_CAUGHT' || this.state === 'ENDING_SAFE') return;
    this.state = 'FAIL_CAUGHT';
    this.caughtReason = reason;
    this.player.setControlsEnabled(false);
    this.player.exitPointerLock();
    this.hud.setPhoneOpen(false);
    this.hud.setCctvOpen(false);
    this.hud.setBreathIndicator(false, 0);
    this.hud.setHidingPeekMode('none');
    this.player.setHeldPhoneVisible(false);

    // Fears to Fathom realistic face-to-face ambush camera snap
    const camPos = this.player.camera.position.clone();
    const camForward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.player.camera.quaternion);
    camForward.y = 0;
    if (camForward.lengthSq() < 0.001) camForward.set(1, 0, 0);
    camForward.normalize();

    this.intruder.group.visible = true;
    this.intruder.group.position.set(
      camPos.x + camForward.x * 0.85,
      Math.max(0, camPos.y - 1.55),
      camPos.z + camForward.z * 0.85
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

    // Brief realistic scare beat before showing checkpoint retry modal
    setTimeout(() => {
      if (this.state !== 'FAIL_CAUGHT') return;
      this.hud.showEnding({
        kicker: 'REKAMAN TERPUTUS · 02:09 WIB',
        title: 'TERTANGKAP',
        body: `${this.caughtReason}\n\nPintu persembunyian ditarik paksa dan sinar senter menyilaukan wajahmu. Rekaman CCTV terhenti di sini.`,
        stats: `Tips: Matikan layar HP [TAB/P] saat sembunyi, jongkok [C], dan tahan [SPASI] ketika penyusup berhenti dekat.`,
        showCheckpointRetry: true
      });
    }, 900);
  }

  private triggerGoodEnding(): void {
    this.state = 'ENDING_SAFE';
    this.player.setControlsEnabled(false);
    this.player.exitPointerLock();
    this.sound.setPoliceSiren(false);
    this.sound.setTensionDrone(0);
    this.sound.setHeartbeat(0);

    const doorNote = this.frontDoorLocked
      ? 'Kamu sempat mengunci slot pintu depan sebelum blackout.'
      : 'Pintu depan tidak terkunci sehingga kamu langsung berlari menemui petugas.';

    this.hud.showEnding({
      kicker: 'EPILOG · SHIFT TERAKHIR SELESAI',
      title: 'SELAMAT',
      body:
        'Kamu membuka pintu kaca depan dan langsung disambut dua petugas patroli.\n' +
        'Di gang belakang gudang, polisi menemukan bekas congkelan besi dan lakban hitam—namun pelaku sudah kabur ke arah jalan kampung.\n\n' +
        'Keesokan paginya aku langsung mengundurkan diri dan tidak pernah lagi mengambil shift malam sendirian.',
      stats: `Spot Persembunyian: ${this.lastUsedHidingSpotName} · ${doorNote}`,
      showCheckpointRetry: false
    });
  }

  // ==================== PHONE CHAT HELPERS ====================

  public togglePhone(): void {
    if (
      this.state === 'TITLE_VHS' ||
      this.state === 'INTRO_TEXT' ||
      this.state === 'ENDING_SAFE' ||
      this.state === 'FAIL_CAUGHT' ||
      this.hud.isCctvOpen() ||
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
      id: `m_${Date.now()}_${Math.random()}`,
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

  // ==================== TICK UPDATE ====================

  public update(dt: number, elapsed: number): CctvFeedState {
    // Advance in-game clock gently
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

    const clockText = this.formatFullClock();
    this.hud.setClock(clockText, this.formatShortTime());
    this.world.updateClockHands(this.simMinutes + this.simSeconds / 60);

    // Update phone glow light & 3D handheld phone viewmodel attached to player camera
    const phoneLightOn = this.hud.isPhoneOpen();
    this.world.lights.phoneLight.intensity = phoneLightOn ? (this.powerOn ? 0.5 : 1.75) : 0;
    this.world.lights.phoneLight.position.copy(this.player.camera.position);
    this.player.setHeldPhoneVisible(phoneLightOn);

    // Subtle Fears to Fathom focus zoom during dialogue or while holding breath
    if (this.state !== 'FAIL_CAUGHT') {
      const targetFov = this.hud.hasDialogueOpen()
        ? 61
        : this.player.activeHidingSpot && this.player.isHoldingBreathKey() && this.hud.isBreathActive()
          ? 57
          : 68;
      this.player.setTargetFov(targetFov);
    }

    // Update environment (rain, doors, neon flicker, lightning, police rotator)
    this.world.updateEnvironment(dt, elapsed, this.flickerActive, this.policeActive, this.powerOn);

    // State-specific narrative updates
    switch (this.state) {
      case 'TITLE_VHS':
        // Slow atmospheric preview pan inside Jaya Mart showing storefront & rain
        this.player.camera.position.set(-2.3 + Math.sin(elapsed * 0.2) * 0.55, 1.56, -2.1);
        this.player.camera.lookAt(0.6, 1.25, -4.4 + Math.cos(elapsed * 0.22) * 1.4);
        break;

      case 'INTRO_TEXT': {
        const prev = Math.floor(this.introCharCount);
        this.introCharCount = Math.min(INTRO_SCRIPT.length, this.introCharCount + dt * 36);
        const cur = Math.floor(this.introCharCount);
        this.hud.showIntro(INTRO_SCRIPT.slice(0, cur));
        this.introBlipAccum += cur - prev;
        if (this.introBlipAccum >= 3 && cur < INTRO_SCRIPT.length) {
          this.introBlipAccum = 0;
          this.sound.playTextBlip(235, 0.032);
        }
        this.introAutoTimer += dt;
        if (this.introAutoTimer >= 13.5) {
          this.skipIntro();
        }
        break;
      }

      case 'FAIL_CAUGHT':
        this.player.lookTowardsWorldPoint(this.jumpscareTarget, dt, 18);
        break;

      case 'ACT1_CUSTOMER':
        this.updateAct1Customer(dt);
        break;

      case 'ACT2_INTRUDER_VISIT':
        this.updateAct2IntruderVisit(dt);
        break;

      case 'ACT2_CCTV_REVEAL':
        this.updateAct2CctvReveal(dt);
        break;

      case 'ACT3_BLACKOUT':
      case 'ACT3_HIDE_SURVIVE':
        this.updateAct3Stealth(dt, elapsed);
        break;

      case 'ACT3_POLICE_ARRIVED':
        this.updateAct3PoliceFlee(dt);
        break;
    }

    this.customer.updateAnimation(dt, false);
    this.customer2.updateAnimation(dt, false);
    this.intruder.updateAnimation(dt, this.state === 'ACT3_BLACKOUT' || this.state === 'ACT3_HIDE_SURVIVE');

    return {
      clockText,
      scooterParked: this.scooterParked,
      riderPresent: this.riderPresent,
      cam4IntruderVisible: this.cam4IntruderVisible,
      cam4NoSignal: this.cam4NoSignal,
      allOffline: !this.powerOn
    };
  }

  private updateAct1Customer(dt: number): void {
    const c = this.activeCustomerIndex === 1 ? this.customer : this.customer2;
    if (this.customerStage === 'entering') {
      const reached = c.moveTowards(new THREE.Vector3(-1.25, 0, -2.35), 1.45, dt, () =>
        this.sound.playFootstep(false, 0.5)
      );
      if (c.group.position.z > -4.8) {
        this.frontDoorOpen = false;
        this.world.setDoorOpen('front', false);
      }
      if (reached) {
        this.customerStage = 'waiting';
        c.facePoint(new THREE.Vector3(-2.5, 0, -2.4), 1);
        this.world.props.counterItem1.visible = true;
        this.world.props.counterItem2.visible = true;
        this.setInteractableEnabled('customer_checkout', true);
        const item = this.interactables.find((i) => i.id === 'customer_checkout')!;
        item.label =
          this.activeCustomerIndex === 1 ? 'Scan Belanjaan Mas Hendra' : 'Scan Belanjaan Mbak Sari';
        this.hud.showSubtitle(
          this.activeCustomerIndex === 1
            ? 'Mas Hendra menaruh minuman & mie cup di meja kasir.'
            : 'Mbak Sari menaruh kopi botol & roti di meja kasir dengan wajah agak gelisah.'
        );
      }
    } else if (this.customerStage === 'waiting') {
      c.facePoint(this.player.position, dt);
    } else if (this.customerStage === 'leaving') {
      const exitTarget = new THREE.Vector3(0.0, 0, -8.8);
      if (c.group.position.z < -4.6 && c.group.position.z > -6.5) {
        this.frontDoorOpen = true;
        this.world.setDoorOpen('front', true);
      }
      const done = c.moveTowards(exitTarget, 1.55, dt, () => this.sound.playFootstep(false, 0.45));
      if (done) {
        this.frontDoorOpen = false;
        this.world.setDoorOpen('front', false);
        c.group.visible = false;
        this.customerStage = 'none';
        if (this.activeCustomerIndex === 1) {
          this.beginAct1Customer(2);
        } else {
          this.beginAct2IntruderVisit();
        }
      }
    }
  }

  private updateAct2IntruderVisit(dt: number): void {
    const inv = this.intruder;
    if (this.intruderVisitStage === 'entering') {
      // Walks inside and pauses near backroom doorway to eye the staff door
      const reached = inv.moveTowards(new THREE.Vector3(-0.35, 0, 1.35), 1.15, dt, () =>
        this.sound.playFootstep(true, 0.6)
      );
      if (inv.group.position.z > -4.6) {
        this.world.setDoorOpen('front', false);
      }
      if (reached) {
        this.intruderVisitStage = 'inspecting';
        this.stageTimer = 2.4;
        this.hud.showSubtitle('Pria itu berhenti cukup lama memandangi pintu gudang dan kamera CCTV...', 3.5);
      }
    } else if (this.intruderVisitStage === 'inspecting') {
      inv.facePoint(new THREE.Vector3(-0.35, 0, 3.0), dt);
      inv.setHeadYaw(Math.sin(this.stageTimer * 2.2) * 0.45);
      this.stageTimer -= dt;
      if (this.stageTimer <= 0) {
        inv.setHeadYaw(0);
        this.intruderVisitStage = 'to_counter';
      }
    } else if (this.intruderVisitStage === 'to_counter') {
      const reached = inv.moveTowards(new THREE.Vector3(-1.2, 0, -2.35), 1.2, dt, () =>
        this.sound.playFootstep(true, 0.6)
      );
      if (reached) {
        this.intruderVisitStage = 'waiting';
        this.world.props.counterItem1.visible = true;
        this.setInteractableEnabled('customer_checkout', true);
        const item = this.interactables.find((i) => i.id === 'customer_checkout')!;
        item.label = 'Layani Pria Berjaket Gelap';
      }
    } else if (this.intruderVisitStage === 'waiting') {
      inv.facePoint(this.player.position, dt);
    } else if (this.intruderVisitStage === 'leaving') {
      if (inv.group.position.z < -4.5 && inv.group.position.z > -6.6) {
        this.world.setDoorOpen('front', true);
      }
      const reached = inv.moveTowards(new THREE.Vector3(-2.1, 0, -8.1), 1.3, dt, () =>
        this.sound.playFootstep(true, 0.55)
      );
      if (reached) {
        this.world.setDoorOpen('front', false);
        inv.group.visible = false;
        this.intruderVisitStage = 'none';
        this.beginAct2CctvReveal();
      }
    }
  }

  private updateAct2CctvReveal(dt: number): void {
    // Handle brief eerie window peek before intruder vanishes toward back alley
    if (this.windowPeekTriggered && this.windowPeekTimer > 0) {
      this.windowPeekTimer -= dt;
      this.intruder.facePoint(this.player.position, dt * 1.5);
      if (this.windowPeekTimer <= 0) {
        this.windowPeekTriggered = false;
        this.intruder.group.visible = false;
        this.vhs.triggerGlitch(0.28);
        this.hud.showSubtitle('...Sekarang dia menghilang ke samping toko, padahal motornya masih di situ.', 3.8);
      }
    }

    if (this.cctvRevealed && !this.cam4NoSignal && this.hud.isCctvOpen()) {
      this.cctvViewTimer += dt;
      if (this.cctvViewTimer >= 2.2) {
        this.cam4NoSignal = true;
        this.sound.playVhsStatic(0.75);
        this.vhs.triggerGlitch(0.95);
        this.hud.setCctvOpen(true, 'ALERT: CAM 04 NO SIGNAL!');
        this.hud.showSubtitle('CAM 04 tiba-tiba mati (NO SIGNAL)!', 2.8);
        this.blackoutCountdown = 1.6;
      }
    }

    if (this.blackoutCountdown > 0) {
      this.blackoutCountdown -= dt;
      if (this.blackoutCountdown <= 0) {
        this.blackoutCountdown = -1;
        this.triggerAct3Blackout(false);
      }
    }
  }

  private updateAct3Stealth(dt: number, elapsed: number): void {
    this.act3Elapsed += dt;

    // Grace period: first 7.0 seconds intruder pushes into backroom slowly so player can hide
    const grace = this.act3Elapsed < 7.0;
    const inv = this.intruder;

    // Sweep flashlight organically
    inv.setSweepFlashlight(Math.sin(elapsed * 1.9) * 0.42);

    if (!grace) {
      const wp = this.patrolPoints[this.intruderPatrolIndex];
      if (this.intruderPauseTimer > 0) {
        this.intruderPauseTimer -= dt;
        if (wp.lookAt) {
          inv.facePoint(wp.lookAt, dt * 0.7);
        }
        if (this.intruderPauseTimer <= 0) {
          this.intruderPatrolIndex = (this.intruderPatrolIndex + 1) % this.patrolPoints.length;
        }
      } else {
        // Open backroom door when intruder passes through it
        if (inv.group.position.z > 2.2 && inv.group.position.z < 4.2 && Math.abs(inv.group.position.x + 0.35) < 1.2) {
          this.backroomDoorOpen = true;
          this.world.setDoorOpen('backroom', true);
        }

        const reached = inv.moveTowards(wp.pos, 1.38, dt, () => {
          const d = inv.group.position.distanceTo(this.player.position);
          const vol = Math.max(0.2, Math.min(1.0, 1.25 - d / 10));
          this.sound.playFootstep(true, vol);
        });
        if (reached) {
          this.intruderPauseTimer = wp.pause;
        }
      }
    } else {
      // Slowly stepping across rear doorway during grace period
      inv.moveTowards(new THREE.Vector3(1.65, 0, 5.2), 0.35, dt, () => this.sound.playFootstep(true, 0.45));
    }

    // Distance & tension feedback
    const dist = inv.group.position.distanceTo(this.player.position);
    const proximity = Math.max(0, Math.min(1, 1 - (dist - 1.2) / 6.5));
    this.sound.setHeartbeat(proximity);
    this.hud.setDangerVignette(proximity * 0.85);
    this.vhs.setDanger(proximity);

    const hidingSpot = this.player.activeHidingSpot;
    const phoneOn = this.hud.isPhoneOpen();

    if (hidingSpot) {
      // Danger if phone screen is still shining while intruder is close!
      if (!grace && phoneOn && dist < 4.3) {
        this.triggerCaught('Layar HP-mu yang menyala terang membocorkan tempat persembunyianmu.');
        return;
      }

      // Hold Breath mechanic when intruder passes very close to the hiding spot
      const needsBreathHold = !grace && dist < hidingSpot.checkRadius;
      const holdingSpace = this.player.isHoldingBreathKey();

      if (needsBreathHold) {
        if (holdingSpace && this.breathStamina > 0.04) {
          this.breathStamina = Math.max(0, this.breathStamina - dt / 6.5);
          this.unheldDangerTime = Math.max(0, this.unheldDangerTime - dt * 1.5);
        } else {
          this.unheldDangerTime += dt;
          if (this.unheldDangerTime > 2.4) {
            this.triggerCaught('Kamu terdengar bernapas terengah-engah tepat saat penyusup berhenti di dekatmu.');
            return;
          }
        }
        this.hud.setBreathIndicator(true, this.breathStamina, holdingSpace && this.breathStamina > 0.04);
      } else {
        this.breathStamina = Math.min(1, this.breathStamina + dt * 0.42);
        this.unheldDangerTime = Math.max(0, this.unheldDangerTime - dt * 2);
        this.hud.setBreathIndicator(false, this.breathStamina, false);
      }
    } else {
      this.hud.setBreathIndicator(false, this.breathStamina, false);
      if (!grace) {
        // Check if intruder detects exposed player
        const toPlayer = this.player.position.clone().sub(inv.group.position);
        const forward = new THREE.Vector3(Math.sin(inv.group.rotation.y), 0, Math.cos(inv.group.rotation.y));
        const facingDot = toPlayer.clone().normalize().dot(forward);

        if (dist < 1.55) {
          this.triggerCaught('Kamu berpapasan langsung dengan penyusup di dalam kegelapan.');
          return;
        }
        if (dist < 4.2 && facingDot > 0.58) {
          this.triggerCaught('Sinar senter penyusup menangkap bayanganmu di lorong toko.');
          return;
        }
        if (phoneOn && dist < 5.4) {
          this.triggerCaught('Cahaya layar HP-mu langsung menarik perhatian penyusup.');
          return;
        }
        if (this.player.noiseLevel >= 0.85 && dist < 5.5) {
          this.triggerCaught('Suara langkah larimu terdengar jelas oleh penyusup.');
          return;
        }
      }
    }

    // Survive ~40 seconds of blackout patrol until police patrol arrives
    if (this.act3Elapsed >= 40) {
      this.triggerPoliceArrival();
    }
  }

  private updateAct3PoliceFlee(dt: number): void {
    if (!this.intruderFleeing) return;
    const inv = this.intruder;
    // Intruder flees back toward rear door & vanishes
    const target = inv.group.position.z < 3.4 ? new THREE.Vector3(-0.35, 0, 3.6) : new THREE.Vector3(1.85, 0, 7.6);
    const done = inv.moveTowards(target, 2.9, dt, () => this.sound.playFootstep(true, 0.55));
    if (done && target.z > 6) {
      inv.group.visible = false;
      this.intruderFleeing = false;
    }
  }

  private vibrateSafe(pattern: number[]): void {
    try {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(pattern);
      }
    } catch {
      // iOS Safari does not support navigator.vibrate; ignore cleanly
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
      cctvOpen: this.hud.isCctvOpen(),
      restockDone: this.restockDone,
      trashDone: this.trashDone,
      frontDoorLocked: this.frontDoorLocked,
      act3Elapsed: Number(this.act3Elapsed.toFixed(1)),
      intruderVisible: this.intruder.group.visible,
      policeActive: this.policeActive
    };
  }
}
