import * as THREE from 'three';
import { batch, box, place, surface, tube } from '../village/geometry';
import { randomSource, TAU } from '../../world/visualMath';
import type { makeWalnutMaps } from './surfaceMaps';

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function salonShadow(material: THREE.MeshStandardMaterial) {
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 salonPosition;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nsalonPosition = (modelMatrix * vec4(transformed, 1.)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 salonPosition;')
      .replace('#include <opaque_fragment>', `
        float sideShade = smoothstep(1.35,5.45,abs(salonPosition.x));
        float ceilingShade = smoothstep(2.7,5.,salonPosition.y);
        float foreground = smoothstep(4.0,11.8,salonPosition.z);
        outgoingLight *= (1.-sideShade*.78)*(1.-ceilingShade*.78)*(1.-foreground*.54);
        #include <opaque_fragment>
      `);
  };
  return material;
}

function drawRug() {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  const random = randomSource(7472);
  const { width: w, height: h } = canvas;
  ctx.fillStyle = '#6a191e';
  ctx.fillRect(0, 0, w, h);
  function border(inset: number, width: number, color: string) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
  }
  function diamond(x: number, y: number, a: number, b: number, fill: string, stroke: string) {
    ctx.beginPath();
    ctx.moveTo(x - a, y); ctx.lineTo(x, y - b); ctx.lineTo(x + a, y); ctx.lineTo(x, y + b); ctx.closePath();
    ctx.lineWidth = 2.5; ctx.fillStyle = fill; ctx.strokeStyle = stroke; ctx.fill(); ctx.stroke();
  }
  function flower(x: number, y: number, scale: number) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    for (let i = 0; i < 8; i++) {
      ctx.rotate(TAU / 8);
      ctx.strokeStyle = i % 2 ? '#b06940' : '#d4a965';
      ctx.fillStyle = i % 2 ? '#713439' : '#49212a';
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(0, 4); ctx.bezierCurveTo(-15, -7, -9, -20, 0, -35);
      ctx.bezierCurveTo(9, -20, 15, -7, 0, 4); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(0, -27); ctx.stroke();
    }
    diamond(0, 0, 7, 7, '#d4a965', '#d4a965');
    ctx.restore();
  }

  border(17, 4, '#cc9b5a'); border(25, 2, '#e3ba77'); border(48, 39, '#391d24');
  border(28, 2, '#ba754c'); border(68, 3, '#d7a265'); border(78, 6, '#402729'); border(88, 2, '#b67b51');
  for (let x = 47; x < w - 34; x += 48) { flower(x, 48, .40); flower(x, h - 48, .40); }
  for (let y = 95; y < h - 35; y += 48) { flower(48, y, .40); flower(w - 48, y, .40); }

  for (let x = 119; x < w - 90; x += 56) {
    for (let y = 120; y < h - 90; y += 56) {
      diamond(x, y, 16, 22, '#70242a', '#95553c');
      flower(x, y, .27);
    }
  }
  for (const [width, height, color, edge] of [
    [249, 395, '#3c2427', '#dcac69'], [229, 367, '#a0533c', '#cc9158'], [210, 338, '#5f222c', '#edb976'],
    [152, 282, '#2d3231', '#d0a367'], [123, 246, '#79333a', '#daab6f'],
    [78, 151, '#393438', '#d0a367']
  ] as const) diamond(w / 2, h / 2, width, height, color, edge);
  for (const dx of [-1, 1]) for (const dy of [-1, 1]) {
    flower(w / 2 + dx * 97, h / 2 + dy * 100, .89);
    flower(w / 2 + dx * 148, h / 2 + dy * 73, .54);
  }
  flower(w / 2, h / 2, 2.0);
  flower(w / 2, h / 2 - 199, .77); flower(w / 2, h / 2 + 199, .77);
  ctx.globalAlpha = .16;
  for (let y = 0; y < h; y += 3) {
    ctx.fillStyle = y % 2 ? '#eab382' : '#261219';
    ctx.fillRect(0, y, w, 1);
  }
  for (let i = 0; i < 21000; i++) {
    ctx.fillStyle = random() > .52 ? '#eeb180' : '#211119';
    ctx.fillRect(random() * w, random() * h, 1 + random() * 3, 1);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

export function makeCabinRoom(clock: { value: number }, firelight: { value: number }, wood: ReturnType<typeof makeWalnutMaps>) {
  const group = new THREE.Group();
  group.name = 'Walnut cabin architecture';
  const structure = new THREE.Group();
  group.add(structure);
  const woodFinish = (params: THREE.MeshStandardMaterialParameters) =>
    salonShadow(new THREE.MeshStandardMaterial({ ...wood.trim, bumpScale: .016, fog: false, ...params }));
  const walls = woodFinish({ color: 0xb99582, ...wood.panels, bumpScale: .045, roughness: .92 });
  const frame = woodFinish({ color: 0xd0ab88, roughness: .80 });
  const trim = woodFinish({ color: 0xe6be92, roughness: .69 });
  const dark = woodFinish({ color: 0x775344, roughness: .99 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xb47a42, roughness: .47, metalness: .42, emissive: 0x281807 });

  box(structure, dark, 13.2, .16, 18, 0, -.087, 3.6);
  const planks = [0xe0b395, 0xd4aa83, 0xbc917c, 0xe0ae91, 0xb78973, 0xc69f7c].map(color =>
    woodFinish({ color, ...wood.planks, roughness: 1, bumpScale: .016 })
  );
  const random = randomSource(36272);
  for (let i = 0; i < 39; i++) {
    const x = (i - 19) * .326;
    let z = -4.3;
    while (z < 12.58) {
      const length = Math.min(12.6 - z, 1.8 + random() * 2.9);
      box(structure, planks[Math.floor(random() * planks.length)], length - .016, .031, .318, x, -.016, z + length / 2).rotation.y = Math.PI / 2;
      z += length;
    }
  }

  box(structure, walls, 12.75, 5.6, .21, 0, 2.6, -3.13);
  box(structure, dark, 13.2, .38, 15.8, 0, 5.12, 3.52);
  for (const side of [-1, 1]) {
    box(structure, walls, .23, 5.2, 16, side * 6.30, 2.58, 3.65);
    box(structure, frame, .37, 5.0, .43, side * 5.91, 2.5, -2.92);
    box(structure, frame, .26, .19, 15.6, side * 6.12, 1.14, 3.6);
    box(structure, dark, .35, .16, 15.6, side * 6.09, .16, 3.6);
    for (let i = 0; i < 7; i++) {
      const z = -1.82 + i * 1.85;
      box(structure, frame, .14, .77, 1.65, side * 6.16, .63, z);
      box(structure, walls, .163, .63, 1.46, side * 6.13, .65, z);
      box(structure, trim, .18, .76, .07, side * 6.09, .65, z - .80);
      box(structure, trim, .17, .055, 1.63, side * 6.095, .98, z);
    }
  }
  for (const y of [.16, .37, 1.12, 4.35, 4.51]) {
    box(structure, frame, 12.4, .135, .20, 0, y, -2.94);
    box(structure, trim, 12.2, .033, .24, 0, y + .045, -2.93);
  }
  const paneled = (x: number, y: number, w: number, h: number, depth = 0) => {
    box(structure, frame, w, h, .11, x, y, -2.958 + depth);
    box(structure, trim, w - .12, h - .12, .12, x, y, -2.921 + depth);
    box(structure, dark, w - .21, h - .21, .122, x, y, -2.900 + depth);
    box(structure, walls, w - .30, h - .31, .13, x, y, -2.885 + depth);
  };
  paneled(0, 2.66, 5.64, 3.24);
  paneled(0, 2.75, 3.94, 2.76, .17);
  for (const side of [-1, 1]) {
    for (const x of [3.13, 5.53]) paneled(x * side, 2.73, .60, 2.96);
    for (const x of [3.04, 4.46, 5.54]) paneled(x * side, .67, 1.04, .62);
  }
  for (const z of [-2.83, -.18, 2.46, 5.09, 7.70]) {
    box(structure, frame, 12.55, .38, .39, 0, 4.72, z);
    box(structure, dark, 12.57, .09, .44, 0, 4.57, z);
    box(structure, trim, 12.55, .035, .43, 0, 4.61, z);
  }
  for (const x of [-5.78, -2.86, 2.86, 5.78]) box(structure, frame, .23, .19, 15.6, x, 4.91, 3.60);

  const windowWood = woodFinish({ color: 0xdb9e76, roughness: .78 });
  for (const side of [-1, 1]) {
    const window = new THREE.Group();
    window.name = 'Frosted leaded window';
    window.position.set(side * 4.28, 2.63, -2.79);
    window.add(makeWindowGlass(clock));
    const w = 1.95, h = 2.42;
    for (const edge of [-1, 1]) {
      box(window, windowWood, .15, h + .20, .19, edge * w / 2, 0, .08);
      box(window, trim, .042, h + .27, .23, edge * (w / 2 + .11), 0, .07);
      box(window, windowWood, w + .16, .14, .20, 0, edge * h / 2, .078);
      box(window, gold, w, .021, .09, 0, edge * (h / 2 - .085), .096);
    }
    box(window, windowWood, w + .30, .11, .46, 0, -h / 2 - .108, .15);
    box(window, dark, w + .23, .077, .37, 0, -h / 2 - .201, .12);
    box(window, dark, .038, h - .08, .06, 0, 0, .06);
    box(window, dark, w - .15, .062, .071, 0, -.29, .06);
    makeCurtains(window, side, gold);
    group.add(window);
  }
  batch(structure);

  const rugMap = drawRug();
  const rug = place(group, new THREE.PlaneGeometry(6.9, 7.66), salonShadow(new THREE.MeshStandardMaterial({
    map: rugMap, bumpMap: rugMap, bumpScale: .013, color: 0xecac92, roughness: .92, fog: false
  })), 0, .016, 3.05);
  rug.rotation.x = -Math.PI / 2;
  const fringe = new THREE.Group();
  const thread = surface(0x9a6b4b, .94);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 121; i++) {
      const x = (i - 60) * .0562 + (random() - .5) * .02;
      box(fringe, thread, .016, .011, .152 + random() * .08, x, .014, 3.05 + side * (3.89 + random() * .035)).rotation.y = (random() - .5) * .42;
    }
  }
  batch(fringe);
  group.add(fringe);

  const sheen = place(group, new THREE.PlaneGeometry(12, 10), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { clock, firelight },
    vertexShader: `
      varying vec2 p;
      void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader: `
      varying vec2 p;
      uniform float clock,firelight;
      float grain(vec2 q){return fract(sin(dot(q,vec2(41.7,291.1)))*43758.5);}
      void main(){
        float depth = exp(-pow(abs(p.y+.49)*1.49,2.));
        float spread = exp(-p.x*p.x*(9.+p.y*3.))*depth;
        vec2 sides = vec2(p.x-.70,p.x+.70);
        float bounce = (exp(-sides.x*sides.x*22.)+exp(-sides.y*sides.y*22.))*depth;
        float bands = .48+.25*sin(p.y*65.-clock*.9+sin(p.x*19.)*2.2)+.14*sin(p.y*129.+p.x*50.);
        float edges=(1.-smoothstep(.78,1.,max(abs(p.x),abs(p.y))));
        float strand=grain(floor(vec2(p.x*420.,p.y*125.)));
        gl_FragColor=vec4(.92,.29,.082,(spread*.20+bounce*.12)*edges*(.36+.43*bands+.15*strand)*firelight);
      }
    `
  }), 0, .023, 3.25);
  sheen.rotation.x = -Math.PI / 2;
  sheen.renderOrder = 2;
  return group;
}

function makeWindowGlass(clock: { value: number }) {
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.81, 2.3), new THREE.ShaderMaterial({
    uniforms: { clock },
    vertexShader: `
      varying vec2 p;
      void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader: `
      varying vec2 p;
      uniform float clock;
      float hash(vec2 q){return fract(sin(dot(q,vec2(123.34,47.21)))*43758.5);}
      float tree(vec2 q,float height){
        float profile=fract(q.y*8.)*.38+.62;
        return step(abs(q.x),max(0.,height-q.y)*.42*profile)*step(q.y,height);
      }
      void main(){
        vec3 col=mix(vec3(.035,.13,.32),vec3(.009,.021,.079),p.y);
        float hills=.19+.12*sin(p.x*8.)+.092*sin(p.x*21.);
        col=mix(col,vec3(.057,.15,.31),(1.-smoothstep(hills,hills+.035,p.y))*.65);
        for(int i=0;i<7;i++){
          float j=float(i);
          float center=(j+.17+hash(vec2(j,8.))*.57)/7.;
          col=mix(col,vec3(.013,.046,.099),tree(vec2(p.x-center,p.y),.26+hash(vec2(j,4.))*.66));
        }
        for(int i=0;i<3;i++){
          float j=float(i);
          vec2 q=p*vec2(16.+j*5.,13.+j*7.);
          q+=vec2(sin(clock*.54+j)*.39,clock*(1.36+j*.69));
          vec2 cell=floor(q);
          vec2 drift=vec2(hash(cell+j),hash(cell+17.))*.78+.11;
          float f=length(fract(q)-drift);
          col += vec3(.49,.72,1.15)*exp(-f*f*(91.+j*26.))*.49;
        }
        vec2 d=vec2(p.x*7.2+p.y*5.4,p.x*7.2-p.y*5.4);
        float wire=min(abs(fract(d.x+.5)-.5),abs(fract(d.y+.5)-.5));
        col=mix(vec3(.014,.027,.059),col,smoothstep(.014,.047,wire));
        col+=vec3(.12,.20,.28)*exp(-pow((wire-.041)*78.,2.))*.55;
        float edge=1.-smoothstep(.004,.185,min(min(p.x,1.-p.x),min(p.y,1.-p.y)));
        float crystal=hash(floor(p*610.))*.85+.2;
        col+=col*crystal*.45+vec3(.113,.225,.33)*edge*crystal;
        gl_FragColor=vec4(col,1.);
      }
    `
  }));
  glass.position.z = .031;
  return glass;
}

function makeCurtains(parent: THREE.Group, side: number, gold: THREE.Material) {
  const group = new THREE.Group();
  group.name = 'Velvet window curtains';
  const velvet = new THREE.MeshStandardMaterial({ color: 0x401522, roughness: .94, side: THREE.DoubleSide });
  const geometry = new THREE.PlaneGeometry(.7, 2.70, 50, 36);
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) / .7 + .5, t = 1 - (pos.getY(i) / 2.7 + .5);
    const gather = Math.exp(-Math.pow((t - .68) * 7., 2.));
    pos.setXYZ(i, side * (.67 + u * (.63 - gather * .36) + gather * .22), pos.getY(i) + .13 - .07 * Math.cos(u * TAU * 4) * t,
      .184 + .09 * Math.cos(u * TAU * 5) * (.81 - .41 * gather) + .12 * Math.sin(t * 3.2));
  }
  geometry.computeVertexNormals();
  place(group, geometry, velvet);
  const knots = [v(side * .84, -.38, .36), v(side * .96, -.44, .43), v(side * 1.20, -.39, .39)];
  tube(group, gold, knots, .022, 21);
  tube(group, gold, [knots[1], v(side * .97, -.58, .43), v(side * .94, -.72, .424)], .017, 13);
  place(group, new THREE.ConeGeometry(.048, .14, 10), gold, side * .94, -.73, .424);
  box(group, gold, 2.22, .028, .028, 0, 1.52, .24);
  batch(group);
  parent.add(group);
}
