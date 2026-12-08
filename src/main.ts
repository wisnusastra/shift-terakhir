import './styles.css';
import { createRetroTextures } from './graphics/textures';
import { VhsRenderer } from './graphics/vhsRenderer';
import { SoundEngine } from './audio/soundEngine';
import { CctvRenderer } from './world/cctvRenderer';
import { buildStoreWorld } from './world/storeBuilder';
import { buildKostWorld } from './world/kostBuilder';
import { PlayerController } from './gameplay/playerController';
import { TouchControls } from './gameplay/touchControls';
import { HudManager } from './ui/hudManager';
import { StoryDirector } from './gameplay/storyDirector';
import { Episode2Director } from './gameplay/episode2Director';
import type { EpisodeId, GameSettings, Interactable } from './types';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const vhsRenderer = new VhsRenderer(canvas);
const sound = new SoundEngine();
const textures = createRetroTextures();

let activeEpisode: EpisodeId = 'ep1';
let paused = false;
let focusedInteractable: Interactable | null = null;
let ep1Director!: StoryDirector;
let ep2Director!: Episode2Director;
let player!: PlayerController;
let touchControls!: TouchControls;
let touchModeResolved = false;

function getDirector(): StoryDirector | Episode2Director {
  return activeEpisode === 'ep1' ? ep1Director : ep2Director;
}

function resolveTouchEnabled(settings: GameSettings): boolean {
  if (settings.touchControls === 'on') return true;
  if (settings.touchControls === 'off') return false;
  return TouchControls.isTouchDevice();
}

function applySettings(settings: GameSettings): void {
  player.sensitivity = settings.sensitivity;
  sound.setVolume(settings.volume);
  vhsRenderer.setGraphicsQuality(settings.graphicsQuality);
  touchModeResolved = resolveTouchEnabled(settings);
  hud.setTouchUiMode(touchModeResolved);
  syncTouchVisibility();
}

function isPlayableState(): boolean {
  const st = getDirector().state;
  return (
    st !== 'TITLE_VHS' &&
    st !== 'INTRO_TEXT' &&
    st !== 'ENDING_SAFE' &&
    st !== 'FAIL_CAUGHT'
  );
}

function syncTouchVisibility(): void {
  if (!touchControls || !ep1Director) return;
  const show =
    touchModeResolved &&
    isPlayableState() &&
    !paused &&
    !hud.isPhoneOpen() &&
    !hud.isCctvOpen() &&
    !hud.isPeepholeOpen() &&
    !hud.hasDialogueOpen();
  touchControls.setVisible(show);
}

function selectEpisode(ep: EpisodeId): void {
  activeEpisode = ep;
  if (ep === 'ep1') {
    player.setColliders(storeWorld.colliders);
    storeWorld.scene.add(player.camera);
    hud.setPhoneContact('Rian (Shift Sore)', 'online');
  } else {
    player.setColliders(kostWorld.colliders);
    kostWorld.scene.add(player.camera);
    hud.setPhoneContact('Dina (Kamar 302)', 'online');
  }
}

function returnToTitleMenu(): void {
  paused = false;
  ep1Director.state = 'TITLE_VHS';
  ep2Director.state = 'TITLE_VHS';
  player.setControlsEnabled(false);
  player.exitPointerLock();
  player.setHeldBoxVisible(false);
  player.setHeldPhoneVisible(false);
  hud.setHidingPeekMode('none');
  hud.setSelectedEpisodeUi(activeEpisode);
  hud.showTitle();
  sound.setHeartbeat(0);
  sound.setTensionDrone(0);
  sound.setPoliceSiren(false);
  syncTouchVisibility();
}

function triggerPrimaryInteract(): void {
  if (hud.isCctvOpen()) {
    ep1Director.closeCctvMonitor();
    return;
  }
  if (hud.isPeepholeOpen()) {
    ep2Director.closePeephole();
    return;
  }
  if (!isPlayableState() || paused || hud.isPhoneOpen() || hud.hasDialogueOpen()) {
    return;
  }
  if (player.activeHidingSpot) {
    player.exitHidingSpot();
    hud.setHidingPeekMode('none');
    sound.playInteractClick();
    hud.showSubtitle('Keluar dari persembunyian.');
    return;
  }
  if (focusedInteractable) {
    focusedInteractable.onInteract();
  }
}

function togglePauseMenu(): void {
  if (hud.isCctvOpen()) {
    ep1Director.closeCctvMonitor();
    return;
  }
  if (hud.isPeepholeOpen()) {
    ep2Director.closePeephole();
    return;
  }
  if (hud.isPhoneOpen()) {
    getDirector().togglePhone();
    return;
  }
  if (!isPlayableState() || hud.hasDialogueOpen()) return;

  paused = !paused;
  hud.setPauseVisible(paused);
  player.setControlsEnabled(!paused);
  syncTouchVisibility();
  if (paused) {
    player.exitPointerLock();
  } else if (!touchModeResolved) {
    player.requestPointerLock();
  }
}

const hud = new HudManager({
  onSelectEpisode: (ep) => {
    selectEpisode(ep);
  },
  onStartGame: () => {
    sound.unlock();
    paused = false;
    selectEpisode(activeEpisode);
    getDirector().startNewGame();
  },
  onSkipIntro: () => {
    sound.unlock();
    getDirector().skipIntro();
  },
  onResume: () => {
    sound.unlock();
    paused = false;
    hud.setPauseVisible(false);
    player.setControlsEnabled(true);
    syncTouchVisibility();
    if (!touchModeResolved) {
      player.requestPointerLock();
    }
  },
  onTogglePause: () => {
    sound.unlock();
    togglePauseMenu();
  },
  onRestartAll: () => {
    sound.unlock();
    paused = false;
    hud.setPauseVisible(false);
    selectEpisode(activeEpisode);
    getDirector().startNewGame();
  },
  onBackToMenu: () => {
    returnToTitleMenu();
  },
  onRetryCheckpoint: () => {
    sound.unlock();
    paused = false;
    selectEpisode(activeEpisode);
    getDirector().startFromAct3Checkpoint();
  },
  onOpenPhone: () => {
    sound.unlock();
    if (!hud.isPhoneOpen()) {
      getDirector().togglePhone();
    }
  },
  onClosePhone: () => {
    if (hud.isPhoneOpen()) {
      getDirector().togglePhone();
    }
  },
  onCloseCctv: () => {
    ep1Director.closeCctvMonitor();
  },
  onClosePeephole: () => {
    ep2Director.closePeephole();
  },
  onTapInteract: () => {
    sound.unlock();
    triggerPrimaryInteract();
  },
  onSettingsChange: (s) => {
    applySettings(s);
  },
  onTextBlip: (pitchHz) => {
    sound.playTextBlip(pitchHz ?? 210);
  }
});

const cctvRenderer = new CctvRenderer(hud.cctvCanvas);
const storeWorld = buildStoreWorld(textures, cctvRenderer.texture);
const kostWorld = buildKostWorld(textures);

player = new PlayerController(canvas, storeWorld.colliders);
player.attachViewmodels(textures.cardboard);
storeWorld.scene.add(player.camera);

ep1Director = new StoryDirector(storeWorld, player, hud, sound, vhsRenderer, textures);
ep2Director = new Episode2Director(kostWorld, player, hud, sound, vhsRenderer, textures);

touchControls = new TouchControls({
  onLookDelta: (dx, dy) => player.applyTouchLook(dx, dy),
  onInteract: () => triggerPrimaryInteract(),
  onToggleCrouch: () => {
    player.toggleCrouch();
    sound.playInteractClick();
  },
  onTogglePhone: () => getDirector().togglePhone(),
  onAudioUnlock: () => sound.unlock()
});

applySettings(hud.getSettings());

window.addEventListener(
  'touchstart',
  () => {
    sound.unlock();
  },
  { passive: true, once: true }
);

canvas.addEventListener('click', () => {
  sound.unlock();
  if (getDirector().state === 'INTRO_TEXT') {
    getDirector().skipIntro();
    return;
  }
  if (
    !isPlayableState() ||
    paused ||
    hud.isPhoneOpen() ||
    hud.isCctvOpen() ||
    hud.isPeepholeOpen() ||
    hud.hasDialogueOpen()
  ) {
    return;
  }

  if (!touchModeResolved && !player.isPointerLocked()) {
    player.requestPointerLock();
  } else if (focusedInteractable) {
    focusedInteractable.onInteract();
  }
});

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (getDirector().state === 'INTRO_TEXT' && (e.code === 'Space' || k === ' ' || e.code === 'Enter' || k === 'enter')) {
    e.preventDefault();
    getDirector().skipIntro();
    return;
  }

  if (e.code === 'Digit1' || k === '1') {
    if (hud.triggerNumberShortcut(1)) e.preventDefault();
    return;
  }
  if (e.code === 'Digit2' || k === '2') {
    if (hud.triggerNumberShortcut(2)) e.preventDefault();
    return;
  }

  if (e.code === 'Tab' || k === 'tab' || e.code === 'KeyP' || k === 'p') {
    if (isPlayableState() && !paused) {
      e.preventDefault();
      getDirector().togglePhone();
    }
    return;
  }

  if (e.code === 'Escape' || k === 'escape') {
    togglePauseMenu();
    return;
  }

  if (e.code === 'KeyE' || k === 'e') {
    triggerPrimaryInteract();
  }
});

function handleViewportResize(): void {
  const w = window.innerWidth;
  const h = window.innerHeight;
  player.camera.aspect = w / Math.max(1, h);
  player.camera.updateProjectionMatrix();
  vhsRenderer.resize(w, h);
  const s = hud.getSettings();
  if (s.touchControls === 'auto') {
    touchModeResolved = TouchControls.isTouchDevice();
    hud.setTouchUiMode(touchModeResolved);
    syncTouchVisibility();
  } else {
    hud.updateRotateHint();
  }
}

window.addEventListener('resize', handleViewportResize);
window.addEventListener('orientationchange', () => {
  setTimeout(handleViewportResize, 120);
});
window.visualViewport?.addEventListener('resize', handleViewportResize);

// Optional read-only snapshot bridge for automated OhMyGame QA verification
(window as unknown as { __OHMYGAME_PLAYTEST__: { snapshot: () => Record<string, unknown> } }).__OHMYGAME_PLAYTEST__ = {
  snapshot: () => ({
    episode: activeEpisode,
    ...getDirector().getSnapshot(),
    paused,
    focusedInteractable: focusedInteractable?.id ?? null,
    touchControlsActive: touchControls.isActive(),
    settings: hud.getSettings()
  })
};

hud.setSelectedEpisodeUi('ep1');
hud.showTitle();

let prevTime = performance.now();
let elapsed = 0;

function animate(now: number): void {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - prevTime) / 1000);
  prevTime = now;

  if (!paused) {
    elapsed += dt;

    const dir = getDirector();
    const inPlayable = isPlayableState();
    const canMove =
      inPlayable && !hud.isPhoneOpen() && !hud.isCctvOpen() && !hud.isPeepholeOpen() && !hud.hasDialogueOpen();
    player.setControlsEnabled(canMove);
    syncTouchVisibility();

    if (touchControls.isActive()) {
      player.setVirtualInput(
        touchControls.moveX,
        touchControls.moveZ,
        touchControls.wantsSprint,
        touchControls.holdingBreath
      );
    } else {
      player.setVirtualInput(0, 0, false, false);
    }

    if (inPlayable) {
      player.update(dt, (loudness) => sound.playFootstep(false, loudness));
      if (player.activeHidingSpot) {
        focusedInteractable = null;
        const exitLabel = hud.isPhoneOpen() ? null : `Keluar dari ${player.activeHidingSpot.name}`;
        hud.setInteractPrompt(exitLabel);
        touchControls.setInteractState(exitLabel ? 'KELUAR' : null);
      } else if (canMove) {
        focusedInteractable = player.findFocusedInteractable(dir.interactables);
        const label = focusedInteractable ? focusedInteractable.label : null;
        hud.setInteractPrompt(label);
        touchControls.setInteractState(label);
      } else {
        focusedInteractable = null;
        hud.setInteractPrompt(null);
        touchControls.setInteractState(null);
      }

      touchControls.setCrouchActive(player.isCrouching);
      touchControls.setBreathVisible(hud.isBreathActive());
    } else {
      focusedInteractable = null;
      hud.setInteractPrompt(null);
      touchControls.setInteractState(null);
      touchControls.setBreathVisible(false);
    }

    if (activeEpisode === 'ep1') {
      const cctvState = ep1Director.update(dt, elapsed);
      cctvRenderer.update(dt, cctvState);
    } else {
      ep2Director.update(dt, elapsed);
    }

    const snap = dir.getSnapshot();
    touchControls.setPhoneUnread(Boolean(snap.unreadChat));
    hud.update(dt);
    sound.update(dt);
  }

  const activeScene = activeEpisode === 'ep1' ? storeWorld.scene : kostWorld.scene;
  vhsRenderer.render(activeScene, player.camera, elapsed, dt);
}

requestAnimationFrame(animate);
