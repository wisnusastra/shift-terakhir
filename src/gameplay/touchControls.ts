export interface TouchControlCallbacks {
  onLookDelta: (dx: number, dy: number) => void;
  onInteract: () => void;
  onToggleCrouch: () => void;
  onTogglePhone: () => void;
  onAudioUnlock: () => void;
}

export class TouchControls {
  private readonly root = document.getElementById('touch-controls')!;
  private readonly lookZone = document.getElementById('touch-look-zone')!;
  private readonly joyBase = document.getElementById('touch-joystick-base')!;
  private readonly joyKnob = document.getElementById('touch-joystick-knob')!;
  private readonly btnInteract = document.getElementById('touch-btn-interact') as HTMLButtonElement;
  private readonly btnCrouch = document.getElementById('touch-btn-crouch') as HTMLButtonElement;
  private readonly btnPhone = document.getElementById('touch-btn-phone') as HTMLButtonElement;
  private readonly phoneDot = document.getElementById('touch-phone-dot')!;
  private readonly btnBreath = document.getElementById('touch-btn-breath') as HTMLButtonElement;

  public moveX = 0; // -1..1 (left..right)
  public moveZ = 0; // -1..1 (forward..back)
  public wantsSprint = false;
  public holdingBreath = false;

  private active = false;
  private joyPointerId: number | null = null;
  private joyCenterX = 0;
  private joyCenterY = 0;
  private readonly joyMaxRadius = 46;

  private lookPointerId: number | null = null;
  private lastLookX = 0;
  private lastLookY = 0;

  constructor(private readonly callbacks: TouchControlCallbacks) {
    this.bindJoystick();
    this.bindLookZone();
    this.bindButtons();
  }

  public static isTouchDevice(): boolean {
    const hasTouchPoints = navigator.maxTouchPoints > 0 || 'ontouchstart' in window;
    const coarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    const iosUa = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    return hasTouchPoints || coarsePointer || iosUa || window.innerWidth <= 920;
  }

  public setVisible(visible: boolean): void {
    this.active = visible;
    this.root.classList.toggle('hidden', !visible);
    if (!visible) {
      this.resetInputs();
    }
  }

  public isActive(): boolean {
    return this.active;
  }

  public resetInputs(): void {
    this.joyPointerId = null;
    this.lookPointerId = null;
    this.moveX = 0;
    this.moveZ = 0;
    this.wantsSprint = false;
    this.holdingBreath = false;
    this.joyKnob.style.transform = 'translate(-50%, -50%)';
    this.btnBreath.classList.remove('pressed');
  }

  public setInteractState(label: string | null): void {
    if (label) {
      this.btnInteract.classList.add('ready');
      this.btnInteract.textContent = label.length > 16 ? 'INTERAKSI' : label.toUpperCase();
    } else {
      this.btnInteract.classList.remove('ready');
      this.btnInteract.textContent = 'INTERAKSI';
    }
  }

  public setCrouchActive(crouching: boolean): void {
    this.btnCrouch.classList.toggle('active', crouching);
    this.btnCrouch.textContent = crouching ? 'BERDIRI' : 'JONGKOK';
  }

  public setPhoneUnread(unread: boolean): void {
    this.phoneDot.classList.toggle('hidden', !unread);
    this.btnPhone.classList.toggle('notify', unread);
  }

  public setBreathVisible(visible: boolean): void {
    this.btnBreath.classList.toggle('hidden', !visible);
    if (!visible) {
      this.holdingBreath = false;
      this.btnBreath.classList.remove('pressed');
    }
  }

  private bindJoystick(): void {
    this.joyBase.addEventListener('pointerdown', (e) => {
      if (!this.active || this.joyPointerId !== null) return;
      e.preventDefault();
      this.callbacks.onAudioUnlock();
      this.joyPointerId = e.pointerId;
      this.joyBase.setPointerCapture(e.pointerId);
      const rect = this.joyBase.getBoundingClientRect();
      this.joyCenterX = rect.left + rect.width / 2;
      this.joyCenterY = rect.top + rect.height / 2;
      this.updateJoystick(e.clientX, e.clientY);
    });

    this.joyBase.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.joyPointerId) return;
      e.preventDefault();
      this.updateJoystick(e.clientX, e.clientY);
    });

    const releaseJoy = (e: PointerEvent) => {
      if (e.pointerId !== this.joyPointerId) return;
      this.joyPointerId = null;
      this.moveX = 0;
      this.moveZ = 0;
      this.wantsSprint = false;
      this.joyKnob.style.transform = 'translate(-50%, -50%)';
    };

    this.joyBase.addEventListener('pointerup', releaseJoy);
    this.joyBase.addEventListener('pointercancel', releaseJoy);
  }

  private updateJoystick(clientX: number, clientY: number): void {
    const dx = clientX - this.joyCenterX;
    const dy = clientY - this.joyCenterY;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, this.joyMaxRadius);
    const angle = Math.atan2(dy, dx);

    const knobX = Math.cos(angle) * clamped;
    const knobY = Math.sin(angle) * clamped;
    this.joyKnob.style.transform = `translate(calc(-50% + ${knobX}px), calc(-50% + ${knobY}px))`;

    const norm = clamped / this.joyMaxRadius;
    if (norm < 0.14) {
      this.moveX = 0;
      this.moveZ = 0;
      this.wantsSprint = false;
      return;
    }

    this.moveX = Math.cos(angle) * norm;
    this.moveZ = Math.sin(angle) * norm; // negative = forward (up), positive = backward (down)
    this.wantsSprint = norm > 0.86 && this.moveZ < -0.5;
  }

  private bindLookZone(): void {
    this.lookZone.addEventListener('pointerdown', (e) => {
      if (!this.active || this.lookPointerId !== null) return;
      e.preventDefault();
      this.callbacks.onAudioUnlock();
      this.lookPointerId = e.pointerId;
      this.lookZone.setPointerCapture(e.pointerId);
      this.lastLookX = e.clientX;
      this.lastLookY = e.clientY;
    });

    this.lookZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.lookPointerId) return;
      e.preventDefault();
      const dx = e.clientX - this.lastLookX;
      const dy = e.clientY - this.lastLookY;
      this.lastLookX = e.clientX;
      this.lastLookY = e.clientY;
      // Scale touch swipes so a comfortable thumb swipe turns ~90-120 deg smoothly
      this.callbacks.onLookDelta(dx * 1.65, dy * 1.45);
    });

    const releaseLook = (e: PointerEvent) => {
      if (e.pointerId !== this.lookPointerId) return;
      this.lookPointerId = null;
    };

    this.lookZone.addEventListener('pointerup', releaseLook);
    this.lookZone.addEventListener('pointercancel', releaseLook);
  }

  private bindButtons(): void {
    this.btnInteract.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.callbacks.onAudioUnlock();
      this.callbacks.onInteract();
    });

    this.btnCrouch.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.callbacks.onAudioUnlock();
      this.callbacks.onToggleCrouch();
    });

    this.btnPhone.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.callbacks.onAudioUnlock();
      this.callbacks.onTogglePhone();
    });

    this.btnBreath.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.callbacks.onAudioUnlock();
      this.holdingBreath = true;
      this.btnBreath.classList.add('pressed');
    });

    const stopBreath = (e: PointerEvent) => {
      e.preventDefault();
      this.holdingBreath = false;
      this.btnBreath.classList.remove('pressed');
    };
    this.btnBreath.addEventListener('pointerup', stopBreath);
    this.btnBreath.addEventListener('pointercancel', stopBreath);
    this.btnBreath.addEventListener('pointerleave', stopBreath);
  }
}
