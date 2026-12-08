import * as THREE from 'three';

const VHS_VERTEX_SHADER = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const VHS_FRAGMENT_SHADER = `
uniform sampler2D tDiffuse;
uniform float uTime;
uniform float uGlitch;
uniform float uDanger;
uniform vec2 uResolution;

varying vec2 vUv;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

void main() {
  vec2 uv = vUv;

  // Slight CRT lens curve
  vec2 centered = uv * 2.0 - 1.0;
  float distSq = dot(centered, centered);
  uv = uv + centered * distSq * 0.018;

  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
    gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
    return;
  }

  // VHS horizontal tracking jitter during glitch bursts
  float band = floor(uv.y * 42.0);
  float bandNoise = hash(vec2(band, floor(uTime * 18.0)));
  if (uGlitch > 0.02 && bandNoise > (1.0 - uGlitch * 0.45)) {
    uv.x += (bandNoise - 0.5) * 0.075 * uGlitch;
  }

  // Subtle chromatic aberration
  float ca = 0.0018 + uGlitch * 0.009 + uDanger * 0.003;
  float r = texture2D(tDiffuse, vec2(uv.x + ca, uv.y)).r;
  float g = texture2D(tDiffuse, uv).g;
  float b = texture2D(tDiffuse, vec2(uv.x - ca, uv.y)).b;
  vec3 color = vec3(r, g, b);

  // Retro 5-bit-ish subtle color quantization (PS1/VHS tape feel)
  color = floor(color * 38.0 + 0.5) / 38.0;

  // Animated VHS film grain
  float grain = (hash(uv * uResolution + fract(uTime * 17.3) * 100.0) - 0.5) * (0.075 + uGlitch * 0.18 + uDanger * 0.05);
  color += grain;

  // Fine scanlines
  float scan = sin(uv.y * uResolution.y * 1.45) * 0.035;
  color -= scan;

  // Rolling faint VHS tracking bar
  float barY = fract(uTime * 0.11);
  float bar = smoothstep(0.03, 0.0, abs(uv.y - barY)) * (0.04 + uGlitch * 0.14);
  color += vec3(bar * 0.65, bar * 0.72, bar * 0.68);

  // Slight cool-green fluorescent horror grade
  color *= vec3(0.95, 1.01, 0.96);

  // Vignette darkening
  float vig = smoothstep(1.38, 0.28, length(centered));
  color *= mix(0.62 - uDanger * 0.28, 1.08, vig);

  gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}
`;

export class VhsRenderer {
  public readonly renderer: THREE.WebGLRenderer;
  private renderTarget: THREE.WebGLRenderTarget;
  private postScene: THREE.Scene;
  private postCamera: THREE.OrthographicCamera;
  private postMaterial: THREE.ShaderMaterial;
  private glitchIntensity = 0;
  private dangerIntensity = 0;
  private renderScale = 0.56;
  private maxRenderWidth = 800;
  private maxRenderHeight = 480;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(1);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.BasicShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.24;

    const { rw, rh } = this.computeLowRes(window.innerWidth, window.innerHeight);
    this.renderTarget = new THREE.WebGLRenderTarget(rw, rh, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat
    });

    this.postScene = new THREE.Scene();
    this.postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.postMaterial = new THREE.ShaderMaterial({
      vertexShader: VHS_VERTEX_SHADER,
      fragmentShader: VHS_FRAGMENT_SHADER,
      uniforms: {
        tDiffuse: { value: this.renderTarget.texture },
        uTime: { value: 0 },
        uGlitch: { value: 0 },
        uDanger: { value: 0 },
        uResolution: { value: new THREE.Vector2(rw, rh) }
      },
      depthTest: false,
      depthWrite: false
    });

    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.postMaterial);
    this.postScene.add(quad);

    this.resize(window.innerWidth, window.innerHeight);
  }

  private computeLowRes(width: number, height: number): { rw: number; rh: number } {
    const scale = this.renderScale;
    const rw = Math.max(320, Math.min(this.maxRenderWidth, Math.floor(width * scale)));
    const rh = Math.max(200, Math.min(this.maxRenderHeight, Math.floor(height * scale)));
    return { rw, rh };
  }

  public setGraphicsQuality(quality: 'standard' | 'battery'): void {
    if (quality === 'battery') {
      this.renderScale = 0.42;
      this.maxRenderWidth = 560;
      this.maxRenderHeight = 340;
      this.renderer.shadowMap.enabled = false;
    } else {
      this.renderScale = 0.56;
      this.maxRenderWidth = 800;
      this.maxRenderHeight = 480;
      this.renderer.shadowMap.enabled = true;
    }
    this.resize(window.innerWidth, window.innerHeight);
  }

  public resize(width: number, height: number): void {
    this.renderer.setSize(width, height, false);
    const { rw, rh } = this.computeLowRes(width, height);
    this.renderTarget.setSize(rw, rh);
    this.postMaterial.uniforms.uResolution.value.set(rw, rh);
  }

  public triggerGlitch(amount = 0.9): void {
    this.glitchIntensity = Math.max(this.glitchIntensity, amount);
  }

  public setDanger(level: number): void {
    this.dangerIntensity = Math.max(0, Math.min(1, level));
  }

  public render(scene: THREE.Scene, camera: THREE.Camera, elapsedSec: number, dt: number): void {
    this.glitchIntensity = Math.max(0, this.glitchIntensity - dt * 1.45);
    this.postMaterial.uniforms.uTime.value = elapsedSec;
    this.postMaterial.uniforms.uGlitch.value = this.glitchIntensity;
    this.postMaterial.uniforms.uDanger.value = this.dangerIntensity;

    // Pass 1: render 3D scene to low-res target
    this.renderer.setRenderTarget(this.renderTarget);
    this.renderer.render(scene, camera);

    // Pass 2: render VHS shader quad to screen
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.postScene, this.postCamera);
  }
}
