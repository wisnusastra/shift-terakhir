import type {
  ChatMessage,
  ChatReplyOption,
  DialoguePrompt,
  EpisodeId,
  GameSettings,
  GraphicsQuality,
  HidingSpotId,
  TouchControlMode
} from '../types';

const SETTINGS_STORAGE_KEY = 'shift_terakhir_settings_v1';

export interface HudCallbacks {
  onSelectEpisode: (episode: EpisodeId) => void;
  onStartGame: () => void;
  onSkipIntro: () => void;
  onResume: () => void;
  onTogglePause: () => void;
  onRestartAll: () => void;
  onBackToMenu: () => void;
  onRetryCheckpoint: () => void;
  onOpenPhone: () => void;
  onClosePhone: () => void;
  onCloseCctv: () => void;
  onClosePeephole: () => void;
  onTapInteract: () => void;
  onSettingsChange: (settings: GameSettings) => void;
  onTextBlip?: (pitchHz?: number) => void;
}

export class HudManager {
  private readonly vhsHud = document.getElementById('vhs-hud')!;
  private readonly vhsTopLeft = document.querySelector('.vhs-top-left') as HTMLElement;
  private readonly vhsClock = document.getElementById('vhs-clock')!;
  private readonly vhsActBadge = document.getElementById('vhs-act-badge')!;
  private readonly phoneBadge = document.getElementById('phone-badge')!;
  private readonly objectiveBox = document.getElementById('objective-box')!;
  private readonly crosshair = document.getElementById('crosshair')!;
  private readonly interactPrompt = document.getElementById('interact-prompt')!;
  private readonly subtitleBox = document.getElementById('subtitle-box')!;
  private readonly breathBox = document.getElementById('breath-box')!;
  private readonly breathBarFill = document.getElementById('breath-bar-fill')!;
  private readonly hidingPeekOverlay = document.getElementById('hiding-peek-overlay')!;
  private readonly dangerVignette = document.getElementById('danger-vignette')!;
  private readonly controlsStrip = document.getElementById('controls-strip')!;
  private readonly rotateHint = document.getElementById('rotate-hint')!;

  private readonly dialogueOverlay = document.getElementById('dialogue-overlay')!;
  private readonly dialogueSpeaker = document.getElementById('dialogue-speaker')!;
  private readonly dialogueLine = document.getElementById('dialogue-line')!;
  private readonly dialogueChoices = document.getElementById('dialogue-choices')!;

  private readonly phoneOverlay = document.getElementById('phone-overlay')!;
  private readonly phoneTime = document.getElementById('phone-time')!;
  private readonly phoneAvatar = document.querySelector('.phone-avatar') as HTMLElement;
  private readonly phoneName = document.querySelector('.phone-name') as HTMLElement;
  private readonly phoneStatus = document.getElementById('phone-status')!;
  private readonly phoneMessages = document.getElementById('phone-messages')!;
  private readonly phoneReplies = document.getElementById('phone-replies')!;
  private readonly phoneWarning = document.getElementById('phone-warning')!;

  private readonly cctvOverlay = document.getElementById('cctv-overlay')!;
  private readonly cctvTime = document.getElementById('cctv-time')!;
  private readonly cctvStatusText = document.getElementById('cctv-status-text')!;
  public readonly cctvCanvas = document.getElementById('cctv-screen-canvas') as HTMLCanvasElement;

  private readonly peepholeOverlay = document.getElementById('peephole-overlay')!;
  private readonly peepholeFigure = document.getElementById('peephole-figure')!;
  private readonly peepholeCaption = document.getElementById('peephole-caption')!;

  private readonly titleScreen = document.getElementById('title-screen')!;
  private readonly titleLogo = document.getElementById('title-logo')!;
  private readonly titleSub = document.getElementById('title-sub')!;
  private readonly titleDesc = document.getElementById('title-desc')!;
  private readonly btnStartGame = document.getElementById('btn-start-game')!;
  private readonly btnEp1 = document.getElementById('btn-ep1')!;
  private readonly btnEp2 = document.getElementById('btn-ep2')!;
  private readonly introScreen = document.getElementById('intro-screen')!;
  private readonly introText = document.getElementById('intro-text')!;
  private readonly pauseScreen = document.getElementById('pause-screen')!;
  private readonly endingScreen = document.getElementById('ending-screen')!;
  private readonly endingKicker = document.getElementById('ending-kicker')!;
  private readonly endingTitle = document.getElementById('ending-title')!;
  private readonly endingBody = document.getElementById('ending-body')!;
  private readonly endingStats = document.getElementById('ending-stats')!;
  private readonly retryCheckpointBtn = document.getElementById('btn-retry-checkpoint')!;

  private subtitleTimer = 0;
  private subtitleFullText = '';
  private subtitleShownChars = 0;
  private subtitleBlipAccum = 0;
  private dialogueFullLine = '';
  private dialogueShownChars = 0;
  private dialogueBlipAccum = 0;
  private dialoguePitch = 195;
  private activeDialogue: DialoguePrompt | null = null;
  private onTextBlip?: (pitchHz?: number) => void;
  private activeReplies: ChatReplyOption[] = [];
  private phoneOpen = false;
  private cctvOpen = false;
  private peepholeOpen = false;
  private touchUiMode = false;
  private breathActive = false;
  private rotateDismissed = false;
  private settings: GameSettings;

  constructor(callbacks: HudCallbacks) {
    this.settings = this.loadSettings();
    this.onTextBlip = callbacks.onTextBlip;

    const titleSettingsPanel = document.getElementById('title-settings-panel')!;
    const btnToggleTitleSettings = document.getElementById('btn-toggle-title-settings')!;
    btnToggleTitleSettings.addEventListener('click', () => {
      const hidden = titleSettingsPanel.classList.toggle('hidden');
      btnToggleTitleSettings.textContent = hidden ? 'PENGATURAN HP / iOS' : 'TUTUP PENGATURAN';
    });

    this.btnEp1.addEventListener('click', () => {
      this.setSelectedEpisodeUi('ep1');
      callbacks.onSelectEpisode('ep1');
    });
    this.btnEp2.addEventListener('click', () => {
      this.setSelectedEpisodeUi('ep2');
      callbacks.onSelectEpisode('ep2');
    });

    this.btnStartGame.addEventListener('click', () => callbacks.onStartGame());
    document.getElementById('btn-skip-intro')!.addEventListener('click', () => callbacks.onSkipIntro());
    document.getElementById('btn-resume')!.addEventListener('click', () => callbacks.onResume());
    document.getElementById('btn-hud-pause')!.addEventListener('click', () => callbacks.onTogglePause());
    document.getElementById('btn-restart-all')!.addEventListener('click', () => callbacks.onRestartAll());
    document.getElementById('btn-back-menu')!.addEventListener('click', () => callbacks.onBackToMenu());
    document.getElementById('btn-play-again')!.addEventListener('click', () => callbacks.onRestartAll());
    document.getElementById('btn-ending-menu')!.addEventListener('click', () => callbacks.onBackToMenu());
    this.retryCheckpointBtn.addEventListener('click', () => callbacks.onRetryCheckpoint());
    this.phoneBadge.addEventListener('click', () => callbacks.onOpenPhone());
    document.getElementById('phone-close-btn')!.addEventListener('click', () => callbacks.onClosePhone());
    document.getElementById('cctv-close-btn')!.addEventListener('click', () => callbacks.onCloseCctv());
    document.getElementById('peephole-close-btn')!.addEventListener('click', () => callbacks.onClosePeephole());
    this.interactPrompt.addEventListener('click', () => callbacks.onTapInteract());

    document.getElementById('btn-dismiss-rotate')!.addEventListener('click', () => {
      this.rotateDismissed = true;
      this.rotateHint.classList.add('hidden');
    });

    // Title & Pause paired settings inputs
    const sensTitle = document.getElementById('setting-sens') as HTMLInputElement;
    const volTitle = document.getElementById('setting-vol') as HTMLInputElement;
    const vhsCheck = document.getElementById('setting-vhs-hud') as HTMLInputElement;
    const touchTitle = document.getElementById('setting-touch-mode') as HTMLSelectElement;
    const gfxTitle = document.getElementById('setting-graphics') as HTMLSelectElement;

    const sensPause = document.getElementById('pause-sens') as HTMLInputElement;
    const volPause = document.getElementById('pause-vol') as HTMLInputElement;
    const touchPause = document.getElementById('pause-touch-mode') as HTMLSelectElement;
    const gfxPause = document.getElementById('pause-graphics') as HTMLSelectElement;

    const syncControlsFromState = () => {
      sensTitle.value = String(this.settings.sensitivity);
      sensPause.value = String(this.settings.sensitivity);
      volTitle.value = String(this.settings.volume);
      volPause.value = String(this.settings.volume);
      vhsCheck.checked = this.settings.showVhsTimestamp;
      touchTitle.value = this.settings.touchControls;
      touchPause.value = this.settings.touchControls;
      gfxTitle.value = this.settings.graphicsQuality;
      gfxPause.value = this.settings.graphicsQuality;
      this.vhsTopLeft.classList.toggle('hidden', !this.settings.showVhsTimestamp);
    };

    const applyUpdate = (partial: Partial<GameSettings>) => {
      this.settings = { ...this.settings, ...partial };
      this.saveSettings(this.settings);
      syncControlsFromState();
      callbacks.onSettingsChange(this.settings);
    };

    sensTitle.addEventListener('input', () => applyUpdate({ sensitivity: Number(sensTitle.value) }));
    sensPause.addEventListener('input', () => applyUpdate({ sensitivity: Number(sensPause.value) }));
    volTitle.addEventListener('input', () => applyUpdate({ volume: Number(volTitle.value) }));
    volPause.addEventListener('input', () => applyUpdate({ volume: Number(volPause.value) }));
    vhsCheck.addEventListener('change', () => applyUpdate({ showVhsTimestamp: vhsCheck.checked }));
    touchTitle.addEventListener('change', () =>
      applyUpdate({ touchControls: touchTitle.value as TouchControlMode })
    );
    touchPause.addEventListener('change', () =>
      applyUpdate({ touchControls: touchPause.value as TouchControlMode })
    );
    gfxTitle.addEventListener('change', () =>
      applyUpdate({ graphicsQuality: gfxTitle.value as GraphicsQuality })
    );
    gfxPause.addEventListener('change', () =>
      applyUpdate({ graphicsQuality: gfxPause.value as GraphicsQuality })
    );

    syncControlsFromState();
  }

  private loadSettings(): GameSettings {
    const defaults: GameSettings = {
      sensitivity: 1.0,
      volume: 0.75,
      showVhsTimestamp: true,
      touchControls: 'auto',
      graphicsQuality: 'standard'
    };
    try {
      const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw) as Partial<GameSettings>;
      return {
        sensitivity: typeof parsed.sensitivity === 'number' ? parsed.sensitivity : defaults.sensitivity,
        volume: typeof parsed.volume === 'number' ? parsed.volume : defaults.volume,
        showVhsTimestamp:
          typeof parsed.showVhsTimestamp === 'boolean' ? parsed.showVhsTimestamp : defaults.showVhsTimestamp,
        touchControls:
          parsed.touchControls === 'auto' || parsed.touchControls === 'on' || parsed.touchControls === 'off'
            ? parsed.touchControls
            : defaults.touchControls,
        graphicsQuality:
          parsed.graphicsQuality === 'standard' || parsed.graphicsQuality === 'battery'
            ? parsed.graphicsQuality
            : defaults.graphicsQuality
      };
    } catch {
      return defaults;
    }
  }

  private saveSettings(s: GameSettings): void {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(s));
    } catch {
      // Ignore storage quota errors in private browsing
    }
  }

  public getSettings(): GameSettings {
    return { ...this.settings };
  }

  public setTouchUiMode(active: boolean): void {
    this.touchUiMode = active;
    this.controlsStrip.classList.toggle('hidden', active);
    this.updateRotateHint();
  }

  public updateRotateHint(): void {
    const isNarrowPortrait = this.touchUiMode && window.innerHeight > window.innerWidth && window.innerWidth < 560;
    this.rotateHint.classList.toggle('hidden', !isNarrowPortrait || this.rotateDismissed);
  }

  public isPhoneOpen(): boolean {
    return this.phoneOpen;
  }

  public isCctvOpen(): boolean {
    return this.cctvOpen;
  }

  public isPeepholeOpen(): boolean {
    return this.peepholeOpen;
  }

  public setSelectedEpisodeUi(ep: EpisodeId): void {
    this.btnEp1.classList.toggle('active', ep === 'ep1');
    this.btnEp2.classList.toggle('active', ep === 'ep2');
    if (ep === 'ep1') {
      this.titleLogo.textContent = 'SHIFT TERAKHIR';
      this.titleSub.textContent = 'EPISODE 01 · JAYA MART 24 JAM · NOVEMBER 2023';
      this.titleDesc.innerHTML =
        'Berdasarkan pengalaman shift malam di minimarket pinggir jalan saat hujan deras.<br />Eksplorasi toko & parkiran luar, layani pelanggan, cek CCTV, dan bertahan sampai patroli tiba.';
      this.btnStartGame.textContent = 'MULAI EPISODE 01';
    } else {
      this.titleLogo.textContent = 'KAMAR 304';
      this.titleSub.textContent = 'EPISODE 02 · KOSTAN LANTAI 2 · JANUARI 2024';
      this.titleDesc.innerHTML =
        'Sendirian di kamar kost lantai 2 saat akhir pekan panjang. Jelajahi koridor sepi, intip lewat lubang pintu,<br />balas chat Dina, dan sembunyi saat penyusup masuk lewat balkon.';
      this.btnStartGame.textContent = 'MULAI EPISODE 02';
    }
  }

  public setPhoneContact(name: string, status = 'online'): void {
    this.phoneName.textContent = name;
    this.phoneStatus.textContent = status;
    this.phoneAvatar.textContent = name.trim().charAt(0).toUpperCase() || 'R';
  }

  public setPeepholeOpen(open: boolean, showStranger = false, caption = ''): void {
    this.peepholeOpen = open;
    this.peepholeFigure.classList.toggle('hidden', !showStranger);
    this.peepholeCaption.textContent = caption;
    this.peepholeOverlay.classList.toggle('hidden', !open);
  }

  public hasDialogueOpen(): boolean {
    return this.activeDialogue !== null;
  }

  public isBreathActive(): boolean {
    return this.breathActive;
  }

  public showTitle(): void {
    this.hideAllOverlays();
    this.vhsHud.classList.add('hidden');
    this.titleScreen.classList.remove('hidden');
  }

  public showIntro(text: string): void {
    this.hideAllOverlays();
    this.vhsHud.classList.add('hidden');
    this.introScreen.classList.remove('hidden');
    this.introText.textContent = text;
  }

  public showGameplayHud(): void {
    this.titleScreen.classList.add('hidden');
    this.introScreen.classList.add('hidden');
    this.pauseScreen.classList.add('hidden');
    this.endingScreen.classList.add('hidden');
    this.vhsHud.classList.remove('hidden');
    this.updateRotateHint();
  }

  public setPauseVisible(visible: boolean): void {
    this.pauseScreen.classList.toggle('hidden', !visible);
  }

  public showEnding(opts: {
    kicker: string;
    title: string;
    body: string;
    stats: string;
    showCheckpointRetry: boolean;
  }): void {
    this.hideAllOverlays();
    this.vhsHud.classList.add('hidden');
    this.endingKicker.textContent = opts.kicker;
    this.endingTitle.textContent = opts.title;
    this.endingBody.textContent = opts.body;
    this.endingStats.textContent = opts.stats;
    this.retryCheckpointBtn.classList.toggle('hidden', !opts.showCheckpointRetry);
    this.endingScreen.classList.remove('hidden');
  }

  public hideAllOverlays(): void {
    this.titleScreen.classList.add('hidden');
    this.introScreen.classList.add('hidden');
    this.pauseScreen.classList.add('hidden');
    this.endingScreen.classList.add('hidden');
    this.setPhoneOpen(false);
    this.setCctvOpen(false);
    this.setPeepholeOpen(false);
    this.clearDialogue();
    this.setBreathIndicator(false, 1);
  }

  public setClock(clockText: string, shortTime: string): void {
    this.vhsClock.textContent = `${clockText} WIB`;
    this.phoneTime.textContent = shortTime;
    this.cctvTime.textContent = `${clockText} WIB`;
  }

  public setActBadge(text: string): void {
    this.vhsActBadge.textContent = text;
  }

  public setObjective(text: string): void {
    this.objectiveBox.textContent = text;
    this.objectiveBox.classList.toggle('hidden', !text);
  }

  public setInteractPrompt(label: string | null): void {
    if (label) {
      this.crosshair.classList.add('active');
      this.interactPrompt.textContent = this.touchUiMode ? `KETUK · ${label}` : `[E] ${label}`;
      this.interactPrompt.classList.remove('hidden');
    } else {
      this.crosshair.classList.remove('active');
      this.interactPrompt.classList.add('hidden');
    }
  }

  public setHidingPeekMode(mode: 'none' | HidingSpotId): void {
    this.hidingPeekOverlay.classList.remove(
      'mode-counter_cabinet',
      'mode-backroom_locker',
      'mode-fridge_corner',
      'mode-office_desk',
      'mode-kost_wardrobe',
      'mode-kost_underbed',
      'mode-kost_bathroom'
    );
    if (mode === 'none') {
      this.hidingPeekOverlay.classList.add('hidden');
    } else {
      this.hidingPeekOverlay.classList.add(`mode-${mode}`);
      this.hidingPeekOverlay.classList.remove('hidden');
    }
  }

  public showSubtitle(text: string, duration = 4.4, isSpeech = false): void {
    this.subtitleFullText = text;
    this.subtitleShownChars = 0;
    this.subtitleBlipAccum = 0;
    this.subtitleBox.textContent = '';
    this.subtitleBox.classList.toggle('speech', isSpeech);
    this.subtitleBox.classList.remove('hidden');
    this.subtitleTimer = duration;
  }

  public setPhoneBadge(hasUnread: boolean): void {
    this.phoneBadge.textContent = this.touchUiMode ? 'HP · PESAN BARU' : 'HP · PESAN BARU [TAB]';
    this.phoneBadge.classList.toggle('hidden', !hasUnread);
  }

  public setPhoneOpen(open: boolean, blackoutWarning = false): void {
    this.phoneOpen = open;
    this.phoneOverlay.classList.toggle('hidden', !open);
    this.phoneWarning.classList.toggle('hidden', !blackoutWarning);
    if (open) {
      this.phoneMessages.scrollTop = this.phoneMessages.scrollHeight;
    }
  }

  public renderChat(messages: ChatMessage[], replies: ChatReplyOption[]): void {
    this.activeReplies = replies;
    this.phoneMessages.innerHTML = '';
    for (const msg of messages) {
      const el = document.createElement('div');
      el.className = `chat-bubble ${msg.sender}`;
      el.innerHTML = `${this.escapeHtml(msg.text)}<span class="chat-time">${this.escapeHtml(msg.time)}</span>`;
      this.phoneMessages.appendChild(el);
    }
    this.phoneMessages.scrollTop = this.phoneMessages.scrollHeight;

    this.phoneReplies.innerHTML = '';
    replies.forEach((opt, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'phone-reply-btn';
      btn.textContent = this.touchUiMode ? opt.text : `[${idx + 1}] ${opt.text}`;
      btn.addEventListener('click', () => opt.onSelect());
      this.phoneReplies.appendChild(btn);
    });
  }

  public triggerNumberShortcut(num: 1 | 2): boolean {
    if (this.activeDialogue && this.activeDialogue.choices[num - 1]) {
      this.activeDialogue.choices[num - 1].onSelect();
      return true;
    }
    if (this.phoneOpen && this.activeReplies[num - 1]) {
      this.activeReplies[num - 1].onSelect();
      return true;
    }
    return false;
  }

  public showDialogue(prompt: DialoguePrompt): void {
    this.activeDialogue = prompt;
    this.dialogueSpeaker.textContent = prompt.speaker;
    this.dialogueFullLine = `"${prompt.line}"`;
    this.dialogueShownChars = 0;
    this.dialogueBlipAccum = 0;
    this.dialoguePitch = prompt.speaker.includes('Gelap') ? 132 : 215;
    this.dialogueLine.textContent = '';
    this.dialogueChoices.innerHTML = '';
    prompt.choices.forEach((choice, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dialogue-choice-btn';
      btn.textContent = this.touchUiMode ? choice.label : `[${idx + 1}] ${choice.label}`;
      btn.addEventListener('click', () => choice.onSelect());
      this.dialogueChoices.appendChild(btn);
    });
    this.dialogueOverlay.classList.remove('hidden');
  }

  public clearDialogue(): void {
    this.activeDialogue = null;
    this.dialogueOverlay.classList.add('hidden');
    this.dialogueChoices.innerHTML = '';
  }

  public setCctvOpen(open: boolean, statusText = 'CAM 01-04 LIVE FEED'): void {
    this.cctvOpen = open;
    this.cctvStatusText.textContent = statusText;
    this.cctvOverlay.classList.toggle('hidden', !open);
  }

  public setBreathIndicator(visible: boolean, staminaRatio: number, holding = false): void {
    this.breathActive = visible;
    this.breathBox.classList.toggle('hidden', !visible);
    this.breathBarFill.style.width = `${Math.max(0, Math.min(100, staminaRatio * 100))}%`;
    const label = this.breathBox.querySelector('.breath-label')!;
    if (holding) {
      label.textContent = 'MENAHAN NAPAS... TETAP DIAM';
    } else if (this.touchUiMode) {
      label.textContent = 'TAHAN TOMBOL MERAH — PENYUSUP DEKAT!';
    } else {
      label.textContent = '[TAHAN SPASI] TAHAN NAPAS — PENYUSUP DEKAT!';
    }
  }

  public setDangerVignette(level: number): void {
    this.dangerVignette.style.opacity = `${Math.max(0, Math.min(1, level))}`;
  }

  public update(dt: number): void {
    if (this.subtitleTimer > 0) {
      if (this.subtitleShownChars < this.subtitleFullText.length) {
        const prev = Math.floor(this.subtitleShownChars);
        this.subtitleShownChars = Math.min(this.subtitleFullText.length, this.subtitleShownChars + dt * 52);
        const cur = Math.floor(this.subtitleShownChars);
        this.subtitleBox.textContent = this.subtitleFullText.slice(0, cur);
        this.subtitleBlipAccum += cur - prev;
        if (this.subtitleBlipAccum >= 3) {
          this.subtitleBlipAccum = 0;
          this.onTextBlip?.(this.subtitleBox.classList.contains('speech') ? 190 : 255);
        }
      }
      this.subtitleTimer -= dt;
      if (this.subtitleTimer <= 0) {
        this.subtitleBox.classList.add('hidden');
      }
    }

    if (this.activeDialogue && this.dialogueShownChars < this.dialogueFullLine.length) {
      const prev = Math.floor(this.dialogueShownChars);
      this.dialogueShownChars = Math.min(this.dialogueFullLine.length, this.dialogueShownChars + dt * 44);
      const cur = Math.floor(this.dialogueShownChars);
      this.dialogueLine.textContent = this.dialogueFullLine.slice(0, cur);
      this.dialogueBlipAccum += cur - prev;
      if (this.dialogueBlipAccum >= 2) {
        this.dialogueBlipAccum = 0;
        this.onTextBlip?.(this.dialoguePitch);
      }
    }
  }

  private escapeHtml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }
}
