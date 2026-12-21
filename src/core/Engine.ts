import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SnowAtmosphere } from '../world/SnowAtmosphere';
import { hubTheme, type WorldTheme } from '../scenes/SceneRegistry';

export class Engine {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(42, 1, 0.07, 145);
  readonly renderer: THREE.WebGLRenderer;
  readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  theme: WorldTheme = hubTheme;
  private readonly composer: EffectComposer;
  private readonly bloom: UnrealBloomPass;
  private readonly outputPass = new OutputPass();
  private readonly atmosphere: SnowAtmosphere;
  private readonly fog = new THREE.FogExp2(hubTheme.fog, 0.024);
  private readonly nextFog = new THREE.Color();
  private frame = 0;
  private last = 0;

  constructor(private readonly parent: HTMLElement, private readonly directorMode = false) {
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: directorMode
    });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.domElement.className = 'world-canvas';
    this.renderer.domElement.setAttribute('aria-label', '圣诞星环三维场景');
    this.renderer.domElement.tabIndex = 0;
    parent.append(this.renderer.domElement);
    this.scene.fog = this.fog;
    this.scene.add(new THREE.HemisphereLight(0xffe9c1, 0x405783, 1.85));
    const key = new THREE.DirectionalLight(0xffdc97, 2.8);
    key.position.set(-6, 10, 9);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x9edfff, 1.45);
    rim.position.set(5, 4, -8);
    this.scene.add(rim);

    this.composer = new EffectComposer(this.renderer);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.54, 0.52, 0.66);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.composer.addPass(this.bloom);
    this.composer.addPass(this.outputPass);
    this.atmosphere = new SnowAtmosphere(this.scene);
    if (directorMode) this.atmosphere.setBackdropFadeSpeed(3.8);
    this.resize();
    window.addEventListener('resize', this.resize);
  }

  private readonly resize = () => {
    const width = Math.max(1, this.parent.clientWidth);
    const height = Math.max(1, this.parent.clientHeight);
    const dpr = this.directorMode ? 1 : Math.min(devicePixelRatio || 1, 2);
    this.camera.aspect = width / height;
    this.camera.fov = this.camera.aspect < 0.8 ? 48 : 42;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(width, height);
  };

  start(update: (dt: number, now: number) => void) {
    const render = (now: number) => {
      const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 1 / 60;
      this.last = now;
      update(dt, now);
      this.fog.color.lerp(this.nextFog.set(this.theme.fog), 1 - Math.exp(-dt * 3.8));
      this.atmosphere.update(dt, this.camera, this.theme, this.renderer.getPixelRatio(), this.reducedMotion);
      this.composer.render(dt);
      this.frame = requestAnimationFrame(render);
    };
    this.frame = requestAnimationFrame(render);
  }

  startManual(update: (dt: number, now: number) => void): (dt: number) => void {
    let virtualNow = 0;
    return (dt: number) => {
      virtualNow += dt * 1000;
      update(dt, virtualNow);
      this.fog.color.lerp(this.nextFog.set(this.theme.fog), 1 - Math.exp(-dt * 3.8));
      this.atmosphere.update(dt, this.camera, this.theme, this.renderer.getPixelRatio(), this.reducedMotion);
      this.composer.render(dt);
    };
  }

  preloadBackdrops(paths: string[]): Promise<void> {
    return this.atmosphere.preloadBackdrops(paths);
  }

  async capturePostcard(subtitle?: string, returnDataUrl = false): Promise<boolean | string> {
    try {
      const source = this.renderer.domElement;
      if (!source.width || !source.height || this.renderer.getContext().isContextLost()) return false;
      const postcard = document.createElement('canvas');
      postcard.width = source.width;
      postcard.height = source.height;
      const ink = postcard.getContext('2d');
      if (!ink) return false;

      this.composer.render(0);
      ink.drawImage(source, 0, 0);

      const { width, height } = postcard;
      const edge = Math.min(width, height);
      const inset = edge * 0.036;

      // Soft bottom-right atmospheric vignette for clean borderless readability
      const scrim = ink.createRadialGradient(
        width - inset, height - inset, edge * 0.02,
        width - inset, height - inset, edge * 0.48
      );
      scrim.addColorStop(0, 'rgba(4, 7, 18, 0.42)');
      scrim.addColorStop(1, 'rgba(4, 7, 18, 0)');
      ink.fillStyle = scrim;
      ink.fillRect(0, 0, width, height);

      const stampX = width - inset * 1.15;
      const stampBottom = height - inset * 0.95;
      const size = Math.max(12, edge * 0.022);
      const serif = '"Songti SC", "Noto Serif CJK SC", Baskerville, Georgia, serif';
      ink.textAlign = 'right';
      ink.textBaseline = 'bottom';
      ink.shadowColor = 'rgba(4, 7, 18, 0.82)';
      ink.shadowBlur = size * 0.55;
      if (subtitle) {
        ink.fillStyle = 'rgba(243, 212, 160, 0.82)';
        ink.font = `${size * 0.78}px ${serif}`;
        ink.fillText(subtitle, stampX, stampBottom, width * 0.76);
      }
      ink.fillStyle = 'rgba(255, 245, 226, 0.86)';
      ink.font = `italic ${size * 1.05}px Baskerville, Georgia, ${serif}`;
      ink.fillText('Merry Christmas', stampX, stampBottom - (subtitle ? size * 1.08 : 0), width * 0.76);

      if (returnDataUrl) return postcard.toDataURL('image/png');
      const png = await new Promise<Blob | null>(resolve => postcard.toBlob(resolve, 'image/png'));
      if (!png) return false;
      const url = URL.createObjectURL(png);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'christmas-wonderland-still.png';
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      return true;
    } catch {
      return false;
    }
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    window.removeEventListener('resize', this.resize);
    this.atmosphere.dispose();
    this.bloom.dispose();
    this.outputPass.dispose();
    this.composer.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
