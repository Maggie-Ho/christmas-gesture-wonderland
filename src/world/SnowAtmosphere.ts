import * as THREE from 'three';
import { disposeGroup, randomSource, TAU } from './visualMath';
import { hubTheme, type WorldTheme } from '../scenes/SceneRegistry';

function makeFallbackTexture(): THREE.DataTexture {
  const data = new Uint8Array([5, 8, 22, 255]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function resolveAssetUrl(relativePath: string): string {
  const base = typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL ? import.meta.env.BASE_URL : '/';
  return `${base}${relativePath.replace(/^\/+/, '')}`;
}

export class SnowAtmosphere {
  private readonly group = new THREE.Group();
  private readonly sky: THREE.Mesh;
  private readonly floorMist: THREE.Mesh;
  private readonly loader = new THREE.TextureLoader();
  private readonly textureCache = new Map<string, THREE.Texture>();
  private readonly pendingBackdrops = new Set<string>();
  private readonly fallbackTex = makeFallbackTexture();

  private readonly palette = {
    zenith: { value: new THREE.Color(hubTheme.zenith) },
    horizon: { value: new THREE.Color(hubTheme.horizon) },
    glow: { value: new THREE.Color(hubTheme.glow) },
    accent: { value: new THREE.Color(hubTheme.accent) }
  };
  private readonly target = new THREE.Color();
  private readonly time = { value: 0 };
  private readonly pixelRatio = { value: 1 };

  private readonly backdropA = { value: this.fallbackTex as THREE.Texture };
  private readonly backdropB = { value: this.fallbackTex as THREE.Texture };
  private readonly backdropMix = { value: 0 };
  private readonly backdropReady = { value: 0 };
  private readonly alpineHorizon = { value: 0 };
  private readonly polarHorizon = { value: 0 };
  private readonly fairgroundHorizon = { value: 0 };
  private readonly outdoorAmount = { value: 1 };

  private currentBackdropPath = '';
  private nextBackdropPath = '';
  private requestedBackdropPath = '';
  private backdropFadeSpeed = 1.6;
  private disposed = false;

  setBackdropFadeSpeed(speed: number) {
    this.backdropFadeSpeed = Math.max(0.2, speed);
  }

  constructor(scene: THREE.Scene) {
    const skyMaterial = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        ...this.palette,
        clock: this.time,
        backdropA: this.backdropA,
        backdropB: this.backdropB,
        backdropMix: this.backdropMix,
        backdropReady: this.backdropReady,
        alpineHorizon: this.alpineHorizon,
        polarHorizon: this.polarHorizon,
        fairgroundHorizon: this.fairgroundHorizon
      },
      vertexShader: `
        varying vec3 direction;
        void main() {
          direction = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`,
      fragmentShader: `
        varying vec3 direction;
        uniform vec3 zenith, horizon, glow, accent;
        uniform float clock, backdropMix, backdropReady, alpineHorizon, polarHorizon, fairgroundHorizon;
        uniform sampler2D backdropA, backdropB;

        float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

        void main() {
          vec3 d = normalize(direction);
          float bank = exp(-abs(d.y + 0.085) * 4.2);
          float light = pow(max(0., dot(d, normalize(vec3(-0.34, -0.14, -1.)))), 4.);
          float veil = exp(-abs(d.y - 0.07 - sin(d.x * 4. + clock * 0.07) * 0.12) * 10.);
          float curtain = 0.38 + 0.30 * sin(d.x * 12. + d.z * 9.) + 0.18 * sin(d.x * 35. - d.z * 16.);

          vec3 baseSky = zenith + horizon * bank * (0.52 + light * 0.46);
          baseSky += accent * veil * curtain * (0.08 + light * 0.16);
          baseSky += glow * light * bank * 0.04;

          // Seamless mirrored spherical projection centered straight ahead (-Z)
          float az = atan(d.x, -d.z);
          float u = 0.5 + 0.48 * sin(az * mix(mix(1.0, 1.60, alpineHorizon), 1.32, polarHorizon));
          float rawV = mix((d.y + 0.38) / 0.76, (d.y - 0.055) / 0.49, alpineHorizon);
          rawV = mix(rawV, (d.y + .17) / .70, polarHorizon);
          rawV = mix(rawV, (d.y + .32) / 1.14, fairgroundHorizon);
          float v = clamp(rawV, 0.015, 0.985);
          vec3 texA = texture2D(backdropA, vec2(u, v)).rgb;
          vec3 texB = texture2D(backdropB, vec2(u, v)).rgb;
          vec3 pano = mix(texA, texB, backdropMix);

          // Fade cleanly at bottom & zenith edges so edge pixels never smear vertically
          float bottomMask = smoothstep(0.02, 0.16, rawV);
          float topMask = 1.0 - smoothstep(0.90, 1.02, rawV);
          vec3 deepGround = mix(zenith * 0.9, horizon * 0.42, 0.48);
          vec3 panoBounded = mix(deepGround, pano, bottomMask);
          panoBounded = mix(zenith, panoBounded, topMask);

          // Gently harmonize panorama luminance & tint with active theme
          float skyDim = mix(0.78, 0.94, 1.0 - smoothstep(-0.22, 0.18, d.y));
          vec3 panoTinted = mix(panoBounded * skyDim, baseSky, 0.20);
          panoTinted += accent * veil * curtain * 0.08 * topMask;
          panoTinted += glow * bank * 0.028;

          vec3 color = mix(baseSky, panoTinted, backdropReady);
          color += (grain(gl_FragCoord.xy) - 0.5) * 0.002;
          gl_FragColor = vec4(max(color, 0.), 1.);
        }`
    });

    this.sky = new THREE.Mesh(new THREE.SphereGeometry(114, 48, 28), skyMaterial);
    this.sky.renderOrder = -100;
    this.sky.frustumCulled = false;
    this.group.add(this.sky);

    // Subtle luminous winter horizon mist/ice floor under the 3D ring & tree
    const floorMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { ...this.palette, clock: this.time, outdoorAmount: this.outdoorAmount },
      vertexShader: `
        varying vec2 uvPos;
        void main() {
          uvPos = uv * 2.0 - 1.0;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`,
      fragmentShader: `
        varying vec2 uvPos;
        uniform vec3 horizon, glow, accent;
        uniform float clock, outdoorAmount;
        void main() {
          float r = length(uvPos);
          float fade = smoothstep(1.0, 0.06, r);
          float ripple = 0.85 + 0.15 * sin(r * 16.0 - clock * 0.6);
          vec3 col = mix(horizon, accent, 0.35) * 0.32 + glow * exp(-r * 3.8) * 0.16;
          gl_FragColor = vec4(col * ripple, fade * .34 * outdoorAmount);
        }`
    });
    this.floorMist = new THREE.Mesh(new THREE.PlaneGeometry(66, 66), floorMaterial);
    this.floorMist.rotation.x = -Math.PI / 2;
    this.floorMist.position.y = -2.38;
    this.floorMist.renderOrder = -10;
    this.group.add(this.floorMist);

    // Layer 0: deep twinkling stars
    this.addLayer(3400, 0, 40, 92, 491);
    // Layer 1: multi-depth winter snowfall
    this.addLayer(1150, 1, 3.5, 52, 192);
    // Layer 2: rising warm golden embers/stardust
    this.addLayer(520, 2, 4.5, 42, 71);
    // Layer 3: distant warm golden festive bokeh depth orbs
    this.addLayer(150, 3, 18, 60, 317);

    this.loadBackdrop(hubTheme.backdrop, true);
    scene.add(this.group);
  }

  preloadBackdrops(paths: string[]): Promise<void> {
    const unique = Array.from(new Set(paths.filter(Boolean)));
    return Promise.all(unique.map(relativePath => new Promise<void>(resolve => {
      if (this.textureCache.has(relativePath) || this.disposed) {
        resolve();
        return;
      }
      const url = resolveAssetUrl(relativePath);
      this.loader.load(
        url,
        tex => {
          if (this.disposed) {
            tex.dispose();
            resolve();
            return;
          }
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.wrapS = THREE.ClampToEdgeWrapping;
          tex.wrapT = THREE.ClampToEdgeWrapping;
          tex.minFilter = THREE.LinearFilter;
          tex.magFilter = THREE.LinearFilter;
          this.textureCache.set(relativePath, tex);
          if (this.requestedBackdropPath === relativePath && !this.currentBackdropPath) {
            this.currentBackdropPath = relativePath;
            this.backdropA.value = tex;
            this.backdropB.value = tex;
            this.backdropReady.value = 1;
          }
          resolve();
        },
        undefined,
        () => resolve()
      );
    }))).then(() => undefined);
  }

  private loadBackdrop(relativePath: string, immediate = false) {
    if (!relativePath) return;
    this.requestedBackdropPath = relativePath;
    if (immediate && this.currentBackdropPath === relativePath) return;
    if (!immediate && (this.nextBackdropPath === relativePath || (!this.nextBackdropPath && this.currentBackdropPath === relativePath))) {
      return;
    }

    const applyTexture = (tex: THREE.Texture) => {
      if (immediate || !this.currentBackdropPath) {
        this.currentBackdropPath = relativePath;
        this.nextBackdropPath = '';
        this.backdropA.value = tex;
        this.backdropB.value = tex;
        this.backdropMix.value = 0;
        this.backdropReady.value = 1;
      } else {
        if (this.nextBackdropPath && this.backdropMix.value >= 0.45) {
          this.currentBackdropPath = this.nextBackdropPath;
          this.backdropA.value = this.backdropB.value;
        }
        this.nextBackdropPath = relativePath;
        this.backdropB.value = tex;
        this.backdropMix.value = 0;
      }
    };

    const cached = this.textureCache.get(relativePath);
    if (cached) {
      applyTexture(cached);
      return;
    }
    if (this.pendingBackdrops.has(relativePath)) return;
    this.pendingBackdrops.add(relativePath);

    const url = resolveAssetUrl(relativePath);
    this.loader.load(
      url,
      tex => {
        this.pendingBackdrops.delete(relativePath);
        if (this.disposed) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        this.textureCache.set(relativePath, tex);
        if (this.requestedBackdropPath === relativePath) applyTexture(tex);
      },
      undefined,
      () => {
        this.pendingBackdrops.delete(relativePath);
        // Keep procedural sky cleanly if image fails to load
      }
    );
  }

  private addLayer(count: number, kind: number, near: number, far: number, seed: number) {
    const random = randomSource(seed);
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const theta = TAU * random();
      const y = kind === 3 ? (random() * 1.15 - 0.38) : (random() * 2 - 1);
      const r = near + random() * (far - near);
      const horizontal = Math.sqrt(Math.max(0, 1 - y * y)) * r;
      positions.set([Math.cos(theta) * horizontal, y * r, Math.sin(theta) * horizontal], i * 3);
      seeds[i] = random();
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('seed', new THREE.BufferAttribute(seeds, 1));
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { ...this.palette, clock: this.time, dpr: this.pixelRatio, kind: { value: kind }, outdoorAmount: this.outdoorAmount },
      vertexShader: `
        attribute float seed;
        varying float phase, strength;
        uniform float clock, dpr, kind;
        void main() {
          phase = seed;
          vec3 p = position;
          if (kind > 0.5 && kind < 2.5) {
            float drift = kind > 1.5 ? 0.30 : -0.59;
            p.y = mod(p.y + clock * drift + 40., 80.) - 40.;
            p.x += sin(clock * 0.40 + seed * 60.) * (1.2 + seed);
            p.z += cos(clock * 0.28 + seed * 50.) * 1.4;
          } else if (kind > 2.5) {
            p.y += sin(clock * 0.22 + seed * 40.) * 1.8;
            p.x += cos(clock * 0.16 + seed * 35.) * 1.5;
          }
          vec4 eye = modelViewMatrix * vec4(p, 1.);
          float distanceToEye = -eye.z;
          strength = 0.57 + 0.43 * sin(clock * (0.45 + seed * 2.) + seed * 90.);
          float size = kind < 0.5
            ? 1. + pow(seed, 8.) * 4.6
            : kind > 2.5
              ? clamp((280. + seed * 360.) / max(1., distanceToEye), 8., 46.)
              : clamp((21. + seed * 52.) / max(1., distanceToEye), 1.2, 29.);
          if (kind > 0.5) strength *= smoothstep(1.0, 5.5, distanceToEye);
          gl_PointSize = size * dpr;
          gl_Position = projectionMatrix * eye;
        }`,
      fragmentShader: `
        uniform vec3 glow, accent;
        uniform float kind, outdoorAmount;
        varying float phase, strength;
        void main() {
          vec2 p = gl_PointCoord * 2. - 1.;
          float d = dot(p, p);
          if (d > 1.0) discard;
          if (kind > 2.5) {
            float disc = (1.0 - smoothstep(0.42, 1.0, d)) * (0.55 + 0.45 * smoothstep(0.0, 0.75, d));
            vec3 bokehCol = mix(glow, accent, phase * 0.32);
            gl_FragColor = vec4(bokehCol * 1.25, disc * .14 * strength * outdoorAmount);
            return;
          }
          float core = exp(-d * 8.);
          float halo = exp(-d * 2.6) * (1. - smoothstep(0.72, 1., d));
          float crossGlint = exp(-min(abs(p.x), abs(p.y)) * 31.) * exp(-dot(p, p) * 2.6) * (1. - smoothstep(0.2, 1., d));
          vec3 white = vec3(0.74, 0.87, 1.);
          vec3 c = kind > 1.5 ? glow : mix(white, accent, 0.30 + phase * 0.4);
          float a = kind < 0.5 ? (core * 0.78 + crossGlint * pow(phase, 8.) * 0.62) * 0.83 : halo * 0.27 + core * 0.65;
          gl_FragColor = vec4(c * (kind > 1.5 ? 2.5 : 1.55), a * strength * outdoorAmount);
        }`
    });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    this.group.add(points);
  }

  update(dt: number, camera: THREE.Camera, theme: WorldTheme, dpr: number, reducedMotion: boolean) {
    this.time.value += dt * (reducedMotion ? 0.2 : 1);
    this.sky.position.copy(camera.position);
    this.pixelRatio.value = dpr;
    this.alpineHorizon.value = THREE.MathUtils.damp(this.alpineHorizon.value, theme.alpineHorizon ? 1 : 0, 3.8, dt);
    this.polarHorizon.value = THREE.MathUtils.damp(this.polarHorizon.value, theme.polarHorizon ? 1 : 0, 6, dt);
    this.fairgroundHorizon.value = THREE.MathUtils.damp(this.fairgroundHorizon.value, theme.fairgroundHorizon ? 1 : 0, 6, dt);
    this.outdoorAmount.value = THREE.MathUtils.damp(this.outdoorAmount.value, theme.interior ? 0 : theme.polarHorizon ? .44 : 1, 6, dt);

    if (theme.backdrop && theme.backdrop !== this.requestedBackdropPath) {
      this.loadBackdrop(theme.backdrop, false);
    }

    if (this.nextBackdropPath) {
      this.backdropMix.value = Math.min(1, this.backdropMix.value + dt * this.backdropFadeSpeed);
      if (this.backdropMix.value >= 1) {
        this.currentBackdropPath = this.nextBackdropPath;
        this.nextBackdropPath = '';
        this.backdropA.value = this.backdropB.value;
        this.backdropMix.value = 0;
      }
    }

    for (const key of ['zenith', 'horizon', 'glow', 'accent'] as const) {
      this.palette[key].value.lerp(this.target.set(theme[key]), 1 - Math.exp(-dt * 3.8));
    }
  }

  dispose() {
    this.disposed = true;
    this.pendingBackdrops.clear();
    for (const tex of this.textureCache.values()) tex.dispose();
    this.textureCache.clear();
    this.fallbackTex.dispose();
    disposeGroup(this.group);
  }
}
