import * as THREE from 'three';
import type { PhotoSlotData } from '../core/PhotoStore';
import type { SceneInputState } from '../gesture/types';
import { drawFestiveArtwork } from '../world/CardTextureFactory';
import { bethlehemShape, makeBurst, makeFloorSeal, makeLuminousRibbon, makeRadiance, positionSceneCamera } from '../world/SceneEffects';
import { disposeGroup, randomSource, smoothstep, TAU } from '../world/visualMath';
import { restingInput } from './LookAround';
import { makeShootingStars, makeStarLake, makeStarThread } from './particleTreeEffects';
import type { ISceneModule, SceneContext } from './SceneRegistry';

const COUNT = 18_000;
const BASE = -2.21;
const TREE_HEIGHT = 7.65;

function treeRadius(height: number) {
  return (1 - height) * (2.22 + 1.08 * ((height * 8) % 1)) + 0.025;
}

function makeTree(dpr: number, reducedMotion: boolean) {
  const random = randomSource(4211);
  const positions = new Float32Array(COUNT * 3);
  const colors = new Float32Array(COUNT * 3);
  const seeds = new Float32Array(COUNT * 2);
  const palette = [0xffe0c8, 0xffb7d5, 0xff9ec2, 0xeb679a, 0xfff1f7].map(hex => new THREE.Color(hex));
  for (let i = 0; i < COUNT; i++) {
    const height = Math.pow(random(), 1.21);
    const a = random() * TAU;
    const radius = treeRadius(height) * (0.2 + Math.pow(random(), 0.32) * 0.8);
    positions.set([
      Math.cos(a) * radius, BASE + height * TREE_HEIGHT + (random() - 0.5) * 0.27, Math.sin(a) * radius
    ], i * 3);
    const r = random();
    const color = palette[r < 0.13 ? 0 : r < 0.51 ? 1 : r < 0.78 ? 2 : r < 0.91 ? 3 : 4];
    color.toArray(colors, i * 3);
    seeds.set([random(), random()], i * 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('tint', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('seed', new THREE.BufferAttribute(seeds, 2));
  const material = new THREE.ShaderMaterial({
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    uniforms: {
      clock: { value: 0 }, dpr: { value: dpr }, motion: { value: reducedMotion ? 0 : 1 },
      morphProgress: { value: 0 }, reflection: { value: 0 }
    },
    vertexShader: `
      attribute vec3 tint;
      attribute vec2 seed;
      uniform float clock, dpr, motion, morphProgress, reflection;
      varying vec3 hue;
      varying float shine, size;
      void main() {
        float tier = clamp((position.y+2.21)/7.65,0.,1.);
        float start = .38 + tier*1.97 + seed.x*.22;
        float advance = smoothstep(start,start+1.23,clock);
        float strand = mod(floor(seed.x*3800.),2.)*3.14159;
        float phase = clock*(4.9+seed.y*.75)*motion+tier*14.+strand;
        float radius = mix(4.4,.66,advance) * (.72+.28*seed.y);
        vec3 vortex = vec3(cos(phase)*radius,-2.26+(position.y+2.26)*pow(advance,.78),sin(phase)*radius);
        vec3 p = mix(vortex,position,smoothstep(.21,1.,advance));
        p += vec3(sin(clock*.7+seed.x*81.)*.027,cos(clock*.85+seed.y*50.)*.046,0.)*motion;
        float birth = smoothstep(start-.08,start+.25,clock);
        float flicker = .57+.43*pow(.5+.5*sin(clock*(1.1+seed.y*3.)+seed.x*90.),2.);
        shine = birth*flicker*(.63 + seed.y*.58);
        hue = mix(tint,vec3(1.,.46,.62),(1.-advance)*.51);
        float bloom = morphProgress;
        float dust = step(.74, fract(seed.x*131.97));
        float spread = mix(1.1, 12.8, pow(seed.y,.8)) + dust*6.4;
        float arm = mod(floor(seed.x*3800.),3.)*2.094395;
        float a = arm + spread*.64 + (seed.x-.5)*(.80 + spread*.058)
          + clock*motion*(.10+.20/(1.+spread*.35));
        a += dust*fract(seed.x*71.93)*6.283185;
        float thickness = fract(seed.y*91.53)-.5;
        vec3 galaxy = vec3(cos(a)*spread, 1.4+sin(a)*spread*.44+thickness*(2.8+dust*11.), sin(a)*spread*.90);
        p = mix(p, galaxy, bloom);
        vec3 nebula = mix(vec3(.39,.035,.16),vec3(1.,.61,.75),smoothstep(.53,.97,seed.y));
        hue = mix(hue, mix(nebula,tint,smoothstep(.35,.78,fract(seed.x*97.))), bloom*.72);
        shine *= mix(1., .71+seed.y*.29, bloom);
        if (reflection > .5) {
          vec3 world = (modelMatrix*vec4(p,1.)).xyz;
          vec3 surface = (modelMatrix*vec4(0.,-2.36,0.,1.)).xyz;
          float above = max(0.,world.y-surface.y);
          float distanceToLake = max(.001,cameraPosition.y-surface.y);
          vec2 reflected = mix(cameraPosition.xz,world.xz,distanceToLake/(distanceToLake+above));
          reflected += vec2(sin(world.y*20.+reflected.y*6.+clock*1.9),cos(reflected.x*11.+clock*1.6))*.057*motion;
          float shore = 1.-smoothstep(6.,10.8,length(reflected-surface.xz));
          shine *= .34*shore*exp(-above*.12)*(1.-bloom)*step(surface.y,world.y);
          p = vec3(reflected.x,surface.y,reflected.y);
        }
        vec4 eye = reflection > .5 ? viewMatrix*vec4(p,1.) : modelViewMatrix*vec4(p,1.);
        size = seed.y;
        gl_PointSize = clamp((15.+24.*seed.y+51.*pow(seed.y,9.))/max(-eye.z,1.),1.2,7.4)*dpr;
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `
      varying vec3 hue;
      varying float shine, size;
      void main() {
        vec2 pc = gl_PointCoord*2.-1.;
        float d = dot(pc,pc);
        float core = exp(-d*8.5);
        float halo = exp(-d*3.1)*(1.-smoothstep(.54,1.,d));
        gl_FragColor = vec4(hue*(1.4+size*1.7), (core*.7+halo*.3)*shine);
      }`
  });
  const points = new THREE.Points(geometry, material);
  points.name = 'Starlight tree and galaxy';
  points.frustumCulled = false;
  return points;
}

function makeRibbons() {
  return [0, 1].map(strand => {
    const ribbon = makeLuminousRibbon(h => {
      const a = h * TAU * (4.25 + strand * .45) + strand * 2.43;
      const r = (1 - h) * 3.03 + .11;
      return new THREE.Vector3(r * Math.cos(a), BASE + TREE_HEIGHT * h + strand * .068, r * Math.sin(a));
    }, strand ? .14 : .20, strand * 2.25, strand ? 0xffb7d5 : 0xff9ec2, strand ? 0xfff1f7 : 0xffe0c8);
    ribbon.name = strand ? 'Blush-pink ribbon' : 'Rose-gold ribbon';
    return ribbon;
  });
}

function makeTopper() {
  const shape = bethlehemShape([.73, .35, .51, .34, .55, .34, .51, .35], .137);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.046, bevelThickness: 0.052, bevelSize: 0.038, bevelSegments: 2, steps: 1
  });
  const star = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    color: 0xff9ec2, metalness: .46, roughness: .24, emissive: 0xf587a7, emissiveIntensity: 1.55
  }));
  const core = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    color: 0xfff1f7, roughness: .26, emissive: 0xffc3dc, emissiveIntensity: 1.85
  }));
  core.position.z = .061;
  core.scale.set(.54, .54, .51);
  star.add(core);
  const group = new THREE.Group();
  group.position.set(0, 5.79, 0);
  group.name = 'Bethlehem topper';
  const collider = new THREE.Mesh(new THREE.SphereGeometry(.80, 12, 8), new THREE.MeshBasicMaterial({ visible: false }));
  collider.name = 'Bethlehem topper hitbox';
  collider.scale.set(.88, 1, .76);
  group.add(star, collider);
  const radiance = makeRadiance(0xffc2dc);
  radiance.scale.setScalar(1.65);
  group.add(radiance);
  return { group, star, radiance, collider };
}

export class ParticleTreeScene implements ISceneModule {
  private readonly tree: ReturnType<typeof makeTree>;
  private readonly floor = makeFloorSeal(0xf486b8);
  private readonly ribbons = makeRibbons();
  private readonly lake = makeStarLake();
  private readonly reflection: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly shootingStars = makeShootingStars();
  private readonly starThread = makeStarThread();
  private readonly topper = makeTopper();
  private readonly burst = makeBurst(180, 0xffb7d5, 421);
  private readonly baubles: THREE.Mesh<THREE.SphereGeometry, THREE.MeshPhysicalMaterial>[] = [];
  private readonly baubleColliders: THREE.Mesh[] = [];
  private readonly baubleRings: THREE.Mesh[] = [];
  private readonly polaroidGroup = new THREE.Group();
  private readonly polaroids = new Map<number, {
    group: THREE.Group;
    frame: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
    collider: THREE.Mesh;
    hover: number;
    url: string | null;
    hasPhoto: boolean;
    focalY: number;
    title: string;
  }>();
  private readonly polaroidGeometry = new THREE.PlaneGeometry(1.18, 1.44);
  private readonly polaroidHitGeometry = new THREE.PlaneGeometry(1.48, 1.76);
  private readonly hitMaterial = new THREE.MeshBasicMaterial({ visible: false });
  private readonly ringGeometry = new THREE.TorusGeometry(0.32, 0.012, 8, 32);
  private readonly ringMaterial = new THREE.MeshBasicMaterial({
    color: 0xffe09c, transparent: true, opacity: 0.78, depthWrite: false
  });
  private readonly treePositions: THREE.Vector3[] = [];
  private readonly hover = new Float32Array(12);
  private readonly blooms = new Float32Array(12);
  private readonly hits: THREE.Intersection[] = [];
  private readonly targets: THREE.Mesh[] = [];
  private readonly glints: ReturnType<typeof makeRadiance>[] = [];
  private readonly ray = new THREE.Raycaster();
  private readonly cursor = new THREE.Vector2();
  private readonly point = new THREE.Vector3();
  private readonly polaroidTreePos = new THREE.Vector3();
  private readonly polaroidGalaxyPos = new THREE.Vector3();
  private readonly unsubscribePhotos: (() => void) | null = null;
  private disposed = false;
  private time = 0;
  private orbit = 0;
  private dragAngle = 0;
  private parallax = 0;
  private height = 0;
  private morphProgress = 0;
  private galaxy = false;
  private palmHold = 0;
  private palmLatched = false;
  private threadIndex = -1;

  constructor(private readonly context: SceneContext) {
    const dpr = Math.min(globalThis.devicePixelRatio || 1, 2);
    this.tree = makeTree(dpr, context.reducedMotion);
    this.reflection = new THREE.Points(this.tree.geometry, this.tree.material.clone());
    this.reflection.name = 'Reflected starlight';
    this.reflection.material.uniforms.reflection.value = 1;
    this.reflection.frustumCulled = false;
    this.polaroidGroup.name = 'Galaxy Polaroid memories';
    context.group.add(this.tree, this.floor.group, this.lake, this.reflection, ...this.ribbons,
      this.topper.group, this.shootingStars, this.starThread.line, this.burst.points, this.polaroidGroup);
    this.makeBaubles();
    this.syncPhotos();
    if (context.photoStore) {
      this.unsubscribePhotos = context.photoStore.onChange(() => this.syncPhotos());
    }
    this.time = context.reducedMotion ? 4.6 : 0;
    this.update(0, restingInput);
  }

  private makeBaubles() {
    const glass = new THREE.SphereGeometry(0.235, 24, 16);
    const cap = new THREE.CylinderGeometry(0.061, 0.084, 0.074, 14);
    const capMaterial = new THREE.MeshStandardMaterial({
      color: 0xffd3b8, emissive: 0xc8787e, emissiveIntensity: 0.7, metalness: 0.66, roughness: 0.2
    });
    const finishes = [0xfff1f7, 0xa82d61, 0xff9ec2];
    const glints = [0xffe4f0, 0xff679e, 0xffc4aa];
    for (let i = 0; i < 12; i++) {
      const h = 0.10 + Math.floor(i / 3) * 0.185;
      const angle = i % 3 * TAU / 3 + Math.floor(i / 3) * 0.77 + 0.17;
      const r = (1 - h) * 3.04 + 0.13;
      const color = finishes[i % 3];
      const bauble = new THREE.Mesh(glass, new THREE.MeshPhysicalMaterial({
        color, emissive: color, emissiveIntensity: 0.58, roughness: .15, metalness: i % 3 === 2 ? .49 : .21,
        iridescence: .28, iridescenceIOR: 1.38,
        clearcoat: 1, clearcoatRoughness: 0.15
      }));
      bauble.name = `Blessing bauble ${i + 1}`;
      bauble.position.set(Math.sin(angle) * r, BASE + h * TREE_HEIGHT, Math.cos(angle) * r);
      this.treePositions.push(bauble.position.clone());
      const knob = new THREE.Mesh(cap, capMaterial);
      knob.position.y = 0.242;
      bauble.add(knob);
      // Generous invisible hitbox for forgiving fingertip PINCH targeting
      const collider = new THREE.Mesh(new THREE.SphereGeometry(0.37, 10, 8), this.hitMaterial);
      collider.userData.baubleIndex = i;
      bauble.add(collider);
      this.baubleColliders.push(collider);
      // Subtle golden orbital halo visible only when this slot holds a photo
      const haloRing = new THREE.Mesh(this.ringGeometry, this.ringMaterial);
      haloRing.visible = false;
      bauble.add(haloRing);
      this.baubleRings.push(haloRing);
      this.context.group.add(bauble);
      const glint = makeRadiance(glints[i % 3]);
      this.context.group.add(glint);
      this.glints.push(glint);
      this.baubles.push(bauble);
    }
  }

  private createPolaroidTexture(slot: PhotoSlotData): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 312;
    const ctx = canvas.getContext('2d')!;
    const pad = 16;
    const imgW = canvas.width - pad * 2;
    const imgH = 212;

    const drawBase = () => {
      const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
      grad.addColorStop(0, '#fff9ec');
      grad.addColorStop(1, '#f0d9b4');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#141e30';
      ctx.fillRect(pad, pad, imgW, imgH);
    };

    const drawBorderAndCaption = () => {
      ctx.strokeStyle = 'rgba(204, 160, 88, 0.58)';
      ctx.lineWidth = 2;
      ctx.strokeRect(pad, pad, imgW, imgH);
      ctx.fillStyle = '#4a3126';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'italic 20px Georgia, serif';
      ctx.fillText(slot.title || 'Merry Christmas', canvas.width / 2, pad + imgH + 42, imgW);
    };

    const drawPhoto = (img: HTMLImageElement) => {
      drawBase();
      const iw = img.naturalWidth || img.width;
      const ih = img.naturalHeight || img.height;
      if (iw && ih) {
        const scale = Math.max(imgW / iw, imgH / ih);
        const sw = imgW / scale;
        const sh = imgH / scale;
        const sx = (iw - sw) * 0.5;
        const sy = (ih - sh) * Math.max(0, Math.min(1, slot.focalY));
        ctx.drawImage(img, sx, sy, sw, sh, pad, pad, imgW, imgH);
      }
      drawBorderAndCaption();
    };

    const drawDefaultArtwork = (onAsyncUpdate?: () => void) => {
      drawBase();
      ctx.save();
      ctx.beginPath();
      ctx.rect(pad, pad, imgW, imgH);
      ctx.clip();
      ctx.translate(pad, pad);
      drawFestiveArtwork(ctx, slot.index, imgW, imgH, onAsyncUpdate);
      ctx.restore();
      drawBorderAndCaption();
    };

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    if (slot.photoUrl) {
      drawBase();
      drawBorderAndCaption();
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (this.disposed) return;
        drawPhoto(img);
        texture.needsUpdate = true;
      };
      img.src = slot.photoUrl;
    } else {
      drawDefaultArtwork(() => {
        if (this.disposed) return;
        drawDefaultArtwork();
        texture.needsUpdate = true;
      });
    }
    return texture;
  }

  private removePolaroid(index: number) {
    const entry = this.polaroids.get(index);
    if (!entry) return;
    entry.frame.material.map?.dispose();
    entry.frame.material.dispose();
    this.polaroidGroup.remove(entry.group);
    this.polaroids.delete(index);
  }

  private syncPhotos() {
    const store = this.context.photoStore;
    if (!store || this.disposed) return;
    for (let i = 0; i < this.baubles.length; i++) {
      const slot = store.getSlot(i);
      const hasPhoto = !!slot.photoUrl;
      this.baubleRings[i].visible = hasPhoto;
      this.glints[i].material.uniforms.tint.value.setHex(hasPhoto ? 0xffdf94 : [0xffe4f0, 0xff679e, 0xffc4aa][i % 3]);

      const existing = this.polaroids.get(i);
      if (
        existing &&
        existing.url === slot.photoUrl &&
        existing.hasPhoto === hasPhoto &&
        existing.focalY === slot.focalY &&
        existing.title === slot.title
      ) {
        continue;
      }
      if (existing) this.removePolaroid(i);

      const group = new THREE.Group();
      group.visible = false;
      const texture = this.createPolaroidTexture(slot);
      const material = new THREE.MeshBasicMaterial({
        map: texture, color: 0xa49b94, transparent: true, opacity: 0, side: THREE.DoubleSide, fog: false
      });
      const frame = new THREE.Mesh(this.polaroidGeometry, material);
      const collider = new THREE.Mesh(this.polaroidHitGeometry, this.hitMaterial);
      collider.userData.polaroidIndex = i;
      group.add(frame, collider);
      this.polaroidGroup.add(group);
      this.polaroids.set(i, {
        group, frame, collider, hover: 0,
        url: slot.photoUrl, hasPhoto, focalY: slot.focalY, title: slot.title
      });
    }
  }

  update(dt: number, input: SceneInputState) {
    this.time += dt;
    const t = this.time;
    const motion = this.context.reducedMotion ? 0 : 1;
    const ready = t >= 3.2;
    if (!input.interactionBlocked && (input.keyboardSpace || this.holdPalm(dt, input))) this.toggleGalaxy();
    if (input.interactionBlocked) this.palmHold = 0;
    const target = this.galaxy ? 1 : 0;
    this.morphProgress = THREE.MathUtils.damp(this.morphProgress, target, motion ? 4.4 : 9, dt);
    if (Math.abs(this.morphProgress - target) < .001) this.morphProgress = target;
    const morph = this.morphProgress;
    const cameraBlend = smoothstep(.06, .97, morph) * motion;
    const steer = input.cursorNdc?.x ?? 0;
    this.dragAngle += input.pointerDown ? -input.handVelocity.x * dt * .88 : 0;
    this.orbit = THREE.MathUtils.damp(this.orbit, this.dragAngle, 10, dt);
    this.parallax = THREE.MathUtils.damp(this.parallax, steer * .13 * motion, 6, dt);
    this.height = THREE.MathUtils.damp(this.height, (input.cursorNdc?.y ?? 0) * .45, 2.5, dt);
    const { camera } = this.context;
    positionSceneCamera(camera, this.orbit + t * .092 * motion + this.parallax, this.height, 1 - cameraBlend * .45);

    for (const points of [this.tree, this.reflection]) {
      points.material.uniforms.clock.value = t;
      points.material.uniforms.morphProgress.value = morph;
    }
    const ring = smoothstep(0, .85, t);
    this.floor.group.scale.setScalar(.28 + ring * .72);
    this.floor.group.rotation.y = t * .086 * motion;
    this.floor.material.opacity = ring * (.47 + Math.sin(t * 2.1) * .06 * motion) * (1 - morph * .9);
    this.lake.material.uniforms.clock.value = t * motion;
    this.lake.material.uniforms.amount.value = ring * (1 - morph * .88);
    this.reflection.visible = morph < 1;
    const ribbonReveal = smoothstep(1.65, 3.83, t);
    for (const ribbon of this.ribbons) {
      ribbon.material.uniforms.clock.value = t * motion;
      ribbon.material.uniforms.reveal.value = ribbonReveal * 1.04;
      ribbon.material.uniforms.amount.value = ribbonReveal * (1 - morph) ** 2;
      ribbon.visible = morph < 1;
    }

    const ignition = smoothstep(2.93, 3.65, t);
    const pulse = Math.exp(-Math.pow((t - 3.53) * 5.1, 2)) * motion;
    this.topper.group.position.y = THREE.MathUtils.lerp(5.79, 3.43, morph);
    this.topper.group.scale.setScalar(Math.max(.001, ignition * (1 + pulse * .24 - morph * .24)));
    this.topper.star.quaternion.copy(camera.quaternion);
    this.topper.star.rotateY(Math.sin(t * .52) * .26 * motion);
    this.topper.radiance.quaternion.copy(camera.quaternion);
    this.topper.radiance.material.uniforms.amount.value = ignition * (.62 + pulse * 1.65);
    this.shootingStars.position.copy(this.topper.group.position);
    this.shootingStars.material.uniforms.clock.value = t;
    this.shootingStars.material.uniforms.amount.value = smoothstep(3.73, 4.4, t) * (1 - morph * .8) * motion * .76;
    this.shootingStars.visible = !!motion;

    this.targets.length = 0;
    if (ready) this.targets.push(this.topper.collider);
    const ornamentScale = 1 - morph * .20;
    for (const [i, bauble] of this.baubles.entries()) {
      const bloom = smoothstep(3.24 + i * .047, 3.73 + i * .069, t);
      this.blooms[i] = bloom;
      const a = i * 2.399 + t * motion * (.28 + (i % 3) * .058);
      const r = 1.91 + (i % 4) * .31;
      bauble.position.set(Math.cos(a) * r, .02 + Math.floor(i / 3) * .90 + Math.sin(a * 1.35) * .37, Math.sin(a) * r)
        .lerpVectors(this.treePositions[i], bauble.position, morph);
      bauble.visible = bloom > .12;
      bauble.scale.setScalar(Math.max(.001, bloom * ornamentScale * (1 + this.hover[i] * .16)));
      if (bauble.visible) this.targets.push(this.baubleColliders[i]);
    }
    const morphBlend = smoothstep(0.04, 0.96, morph);
    for (const [idx, entry] of this.polaroids.entries()) {
      const entryReveal = smoothstep(2.9 + idx * 0.07, 3.7 + idx * 0.07, t);
      entry.group.visible = entryReveal > 0.02;
      if (entry.group.visible) {
        const tier = idx % 3;
        const treeAngle = (idx / 12) * TAU + t * motion * 0.14;
        const treeR = 4.65 - tier * 0.50;
        const treeY = -0.65 + tier * 1.65 + Math.sin(treeAngle * 1.4 + idx) * 0.25 + Math.cos(t * 0.85 + idx) * 0.11 * motion;
        this.polaroidTreePos.set(Math.cos(treeAngle) * treeR, treeY, Math.sin(treeAngle) * treeR);

        const galaxyAngle = (idx / 12) * TAU + t * motion * 0.16 + 0.35;
        const galaxyR = 3.45 + (idx % 2) * 0.55;
        const galaxyY = 1.35 + ((idx % 3) - 1) * 0.95 + Math.sin(galaxyAngle * 1.5 + idx) * 0.28 + Math.cos(t * 0.9 + idx) * 0.14 * motion;
        this.polaroidGalaxyPos.set(Math.cos(galaxyAngle) * galaxyR, galaxyY, Math.sin(galaxyAngle) * galaxyR * 0.88);

        entry.group.position.lerpVectors(this.polaroidTreePos, this.polaroidGalaxyPos, morphBlend);
        entry.group.quaternion.copy(camera.quaternion);
        entry.group.rotateZ(Math.sin(t * 0.7 + idx) * 0.06 * motion);
        this.targets.push(entry.collider);
      }
    }

    this.context.group.updateMatrixWorld(true);
    this.hits.length = 0;
    if (input.cursorNdc && !input.pointerDown && !input.interactionBlocked) {
      this.cursor.set(input.cursorNdc.x, input.cursorNdc.y);
      this.ray.setFromCamera(this.cursor, camera);
      this.ray.intersectObjects(this.targets, false, this.hits);
    }
    const hit = this.hits[0]?.object;
    const hitPolaroid = typeof hit?.userData.polaroidIndex === 'number' ? (hit.userData.polaroidIndex as number) : -1;
    const hitBauble = typeof hit?.userData.baubleIndex === 'number' ? (hit.userData.baubleIndex as number) : -1;
    const hovered = hitPolaroid >= 0 ? hitPolaroid : hitBauble;
    if (hovered >= 0) this.threadIndex = hovered;

    for (const [idx, entry] of this.polaroids.entries()) {
      const entryReveal = smoothstep(2.9 + idx * 0.07, 3.7 + idx * 0.07, t);
      entry.hover = THREE.MathUtils.damp(entry.hover, idx === hitPolaroid ? 1 : 0, 12, dt);
      const opacity = entryReveal;
      entry.frame.material.opacity = opacity;
      entry.frame.material.transparent = opacity < 0.995;
      entry.frame.material.depthWrite = opacity > 0.5;
      const pScale = Math.max(0.001, entryReveal * THREE.MathUtils.lerp(0.62, 0.72, morphBlend) * (1 + entry.hover * 0.18));
      entry.group.scale.setScalar(pScale);
    }

    for (const [i, bauble] of this.baubles.entries()) {
      this.hover[i] = THREE.MathUtils.damp(this.hover[i], i === hovered ? 1 : 0, 12, dt);
      const hasPhoto = this.baubleRings[i].visible;
      const pulse = .15 + .08 * Math.sin(t * 5.1) * motion;
      bauble.scale.setScalar(Math.max(.001,
        this.blooms[i] * ornamentScale * (1 + Math.sin(t * 1.8 + i) * .035 * motion + this.hover[i] * pulse)));
      bauble.material.emissiveIntensity = (hasPhoto ? .78 : .58) + this.hover[i] * .48;
      if (hasPhoto) {
        this.baubleRings[i].quaternion.copy(camera.quaternion);
        this.baubleRings[i].rotateZ(t * 0.65 + i);
      }
      const glint = this.glints[i];
      glint.position.copy(bauble.position);
      glint.quaternion.copy(camera.quaternion);
      glint.scale.setScalar(((hasPhoto ? .72 : .55) + this.hover[i] * .16) * ornamentScale);
      glint.material.uniforms.amount.value = this.blooms[i] * ((hasPhoto ? .58 : .37) + Math.sin(t * 2.1 + i) * .16 * motion + this.hover[i] * .30);
    }
    const thread = this.starThread.line;
    thread.visible = this.threadIndex >= 0 && this.hover[this.threadIndex] > .012;
    if (thread.visible) {
      this.starThread.setEnds(this.baubles[this.threadIndex].position, this.topper.group.position);
      thread.material.uniforms.clock.value = t * motion;
      thread.material.uniforms.amount.value = this.hover[this.threadIndex] * .72;
    }
    this.burst.update(dt);

    if (input.interactionBlocked || input.keyboardSpace) return;
    if (input.keyboardClick) {
      const index = hovered >= 0 ? hovered : this.baubles.findIndex(bauble => bauble.visible);
      if (index >= 0) this.selectBauble(index);
    } else if (input.justPinched) {
      if (hit === this.topper.collider) this.toggleGalaxy();
      else if (hovered >= 0) this.selectBauble(hovered);
    }
  }

  directorAction(action: string) {
    if (action === 'galaxy') this.toggleGalaxy();
  }

  private toggleGalaxy() {
    this.galaxy = !this.galaxy;
    this.context.playCue?.('galaxyMorph');
  }

  private holdPalm(dt: number, input: SceneInputState) {
    if (input.gesture !== 'OPEN_PALM' || input.handCount < 1) {
      this.palmHold = 0;
      this.palmLatched = false;
      return false;
    }
    if (this.palmLatched || Math.hypot(input.handVelocity.x, input.handVelocity.y) > 0.95) {
      this.palmHold = Math.max(0, this.palmHold - dt * 1.5);
      return false;
    }
    this.palmHold += dt;
    this.palmLatched = this.palmHold + 1e-8 >= 0.42;
    return this.palmLatched;
  }

  private selectBauble(index: number) {
    const bauble = this.baubles[index];
    bauble.getWorldPosition(this.point);
    this.burst.trigger(this.point);
    this.context.openBlessing(index);
  }

  dispose() {
    this.disposed = true;
    this.unsubscribePhotos?.();
    for (const key of Array.from(this.polaroids.keys())) this.removePolaroid(key);
    this.polaroidGeometry.dispose();
    this.polaroidHitGeometry.dispose();
    this.hitMaterial.dispose();
    this.ringGeometry.dispose();
    this.ringMaterial.dispose();
    disposeGroup(this.context.group);
  }
}
