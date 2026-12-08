import * as THREE from 'three';

export interface CctvFeedState {
  clockText: string;
  scooterParked: boolean;
  riderPresent: boolean;
  cam4IntruderVisible: boolean;
  cam4NoSignal: boolean;
  allOffline: boolean;
}

export class CctvRenderer {
  public readonly canvas: HTMLCanvasElement;
  public readonly texture: THREE.CanvasTexture;
  private ctx: CanvasRenderingContext2D;
  private modalCanvas: HTMLCanvasElement | null;
  private modalCtx: CanvasRenderingContext2D | null;
  private accum = 0;

  constructor(modalCanvas: HTMLCanvasElement | null) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 320;
    this.canvas.height = 200;
    this.ctx = this.canvas.getContext('2d')!;

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.minFilter = THREE.NearestFilter;
    this.texture.magFilter = THREE.NearestFilter;
    this.texture.colorSpace = THREE.SRGBColorSpace;

    this.modalCanvas = modalCanvas;
    this.modalCtx = modalCanvas ? modalCanvas.getContext('2d') : null;
  }

  public update(dt: number, state: CctvFeedState): void {
    this.accum += dt;
    if (this.accum < 0.09) return; // ~11 FPS authentic security DVR framerate
    this.accum = 0;

    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const hw = w / 2;
    const hh = h / 2;

    ctx.fillStyle = '#070c09';
    ctx.fillRect(0, 0, w, h);

    if (state.allOffline) {
      this.drawNoSignal(ctx, 0, 0, hw, hh, 'CAM 01 PARKIR');
      this.drawNoSignal(ctx, hw, 0, hw, hh, 'CAM 02 KASIR');
      this.drawNoSignal(ctx, 0, hh, hw, hh, 'CAM 03 LORONG');
      this.drawNoSignal(ctx, hw, hh, hw, hh, 'CAM 04 GANG BLKG');
    } else {
      // CAM 01: Parkiran Depan
      this.drawCam1Parking(ctx, 0, 0, hw, hh, state);
      // CAM 02: Kasir
      this.drawCam2Counter(ctx, hw, 0, hw, hh, state);
      // CAM 03: Lorong Rak
      this.drawCam3Aisle(ctx, 0, hh, hw, hh, state);
      // CAM 04: Gang Belakang Gudang
      if (state.cam4NoSignal) {
        this.drawNoSignal(ctx, hw, hh, hw, hh, 'CAM 04 GANG BLKG');
      } else {
        this.drawCam4BackAlley(ctx, hw, hh, hw, hh, state);
      }
    }

    // Grid divider
    ctx.strokeStyle = '#6e8c78';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(hw, 0);
    ctx.lineTo(hw, h);
    ctx.moveTo(0, hh);
    ctx.lineTo(w, hh);
    ctx.stroke();

    // Subtle scanline pass
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let y = 0; y < h; y += 3) {
      ctx.fillRect(0, y, w, 1);
    }

    this.texture.needsUpdate = true;

    // Mirror onto modal canvas if open
    if (this.modalCanvas && this.modalCtx) {
      this.modalCtx.imageSmoothingEnabled = false;
      this.modalCtx.drawImage(this.canvas, 0, 0, this.modalCanvas.width, this.modalCanvas.height);
    }
  }

  private drawLabel(ctx: CanvasRenderingContext2D, x: number, y: number, title: string, clock: string): void {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(x + 3, y + 3, 152, 13);
    ctx.fillStyle = '#c9f2d5';
    ctx.font = 'bold 8px monospace';
    ctx.fillText(`${title}  ${clock}`, x + 6, y + 12);
  }

  private drawNoiseOverlay(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const gx = x + Math.random() * w;
      const gy = y + Math.random() * h;
      const shade = Math.random() > 0.5 ? 'rgba(210,245,220,0.12)' : 'rgba(0,0,0,0.2)';
      ctx.fillStyle = shade;
      ctx.fillRect(gx, gy, 3, 1);
    }
  }

  private drawCam1Parking(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, state: CctvFeedState): void {
    ctx.fillStyle = '#121916';
    ctx.fillRect(x, y, w, h);
    // Street horizon & wet asphalt
    ctx.fillStyle = '#1c2621';
    ctx.fillRect(x, y + 48, w, h - 48);
    // Distant street lamp halo
    ctx.fillStyle = 'rgba(210, 235, 200, 0.16)';
    ctx.beginPath();
    ctx.arc(x + 30, y + 32, 22, 0, Math.PI * 2);
    ctx.fill();

    // Parked scooter silhouette
    if (state.scooterParked) {
      ctx.fillStyle = '#090d0b';
      ctx.fillRect(x + 88, y + 58, 36, 16);
      ctx.fillRect(x + 92, y + 48, 10, 14);
      ctx.fillStyle = '#506459';
      ctx.fillRect(x + 94, y + 71, 8, 8);
      ctx.fillRect(x + 114, y + 71, 8, 8);
      // Small warning label if rider vanished
      if (!state.riderPresent) {
        ctx.fillStyle = 'rgba(255, 210, 110, 0.8)';
        ctx.font = 'bold 7px monospace';
        ctx.fillText('MOTOR KOSONG', x + 78, y + 92);
      }
    }

    // Rain streaks
    ctx.strokeStyle = 'rgba(180,220,195,0.28)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 16; i++) {
      const rx = x + Math.random() * w;
      const ry = y + Math.random() * h;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 2, ry + 10);
      ctx.stroke();
    }

    this.drawNoiseOverlay(ctx, x, y, w, h, 35);
    this.drawLabel(ctx, x, y, 'CAM 01 PARKIR', state.clockText);
  }

  private drawCam2Counter(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, state: CctvFeedState): void {
    ctx.fillStyle = '#18211d';
    ctx.fillRect(x, y, w, h);
    // Counter desk shape
    ctx.fillStyle = '#293831';
    ctx.fillRect(x + 14, y + 52, 92, 34);
    // POS monitor glow
    ctx.fillStyle = '#73a688';
    ctx.fillRect(x + 30, y + 40, 18, 12);
    // Player silhouette behind desk
    ctx.fillStyle = '#0e1411';
    ctx.beginPath();
    ctx.arc(x + 56, y + 36, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x + 46, y + 44, 20, 18);

    this.drawNoiseOverlay(ctx, x, y, w, h, 30);
    this.drawLabel(ctx, x, y, 'CAM 02 KASIR', state.clockText);
  }

  private drawCam3Aisle(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, state: CctvFeedState): void {
    ctx.fillStyle = '#16201b';
    ctx.fillRect(x, y, w, h);
    // Perspective aisle shelves
    ctx.fillStyle = '#2a3a32';
    ctx.fillRect(x + 10, y + 24, 34, 68);
    ctx.fillRect(x + 112, y + 24, 36, 68);
    // Floor tiles center
    ctx.fillStyle = '#24312b';
    ctx.beginPath();
    ctx.moveTo(x + 44, y + 92);
    ctx.lineTo(x + 62, y + 32);
    ctx.lineTo(x + 96, y + 32);
    ctx.lineTo(x + 112, y + 92);
    ctx.closePath();
    ctx.fill();

    this.drawNoiseOverlay(ctx, x, y, w, h, 30);
    this.drawLabel(ctx, x, y, 'CAM 03 LORONG', state.clockText);
  }

  private drawCam4BackAlley(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, state: CctvFeedState): void {
    ctx.fillStyle = '#0f1613';
    ctx.fillRect(x, y, w, h);
    // Concrete back wall & rear steel door
    ctx.fillStyle = '#1d2722';
    ctx.fillRect(x + 12, y + 18, 134, 72);
    ctx.fillStyle = '#2c3832';
    ctx.fillRect(x + 56, y + 24, 42, 64);
    ctx.strokeStyle = '#0b100d';
    ctx.strokeRect(x + 56, y + 24, 42, 64);

    // Intruder staring directly up at the CCTV camera!
    if (state.cam4IntruderVisible) {
      // Dark hooded raincoat figure close to door
      ctx.fillStyle = '#050806';
      ctx.fillRect(x + 62, y + 46, 32, 46);
      ctx.beginPath();
      ctx.arc(x + 78, y + 38, 11, 0, Math.PI * 2);
      ctx.fill();
      // Pale upturned face + two unsettling IR-reflecting eye glints
      ctx.fillStyle = '#738579';
      ctx.fillRect(x + 72, y + 36, 12, 9);
      ctx.fillStyle = '#e7ffef';
      ctx.fillRect(x + 74, y + 39, 2, 2);
      ctx.fillRect(x + 80, y + 39, 2, 2);

      // Subtle red motion alert border
      ctx.strokeStyle = '#d9383a';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
    }

    this.drawNoiseOverlay(ctx, x, y, w, h, 50);
    this.drawLabel(ctx, x, y, 'CAM 04 GANG BLKG', state.clockText);
  }

  private drawNoSignal(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, title: string): void {
    ctx.fillStyle = '#101412';
    ctx.fillRect(x, y, w, h);
    for (let i = 0; i < 240; i++) {
      const gx = x + Math.random() * w;
      const gy = y + Math.random() * h;
      const v = Math.floor(40 + Math.random() * 170);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(gx, gy, 4, 2);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(x + 30, y + 38, 100, 24);
    ctx.fillStyle = '#ff5454';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('NO SIGNAL', x + 46, y + 54);
    this.drawLabel(ctx, x, y, title, '--:--:--');
  }
}
