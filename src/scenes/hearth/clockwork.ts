import * as THREE from 'three';
import type { SurfaceMaps } from './surfaceMaps';
import { makeRadiance } from '../../world/SceneEffects';
import { randomSource, TAU } from '../../world/visualMath';
import { batch, box, place, surface, tube } from '../village/geometry';

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function beveled(w: number, h: number, d: number, r: number) {
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2 + r, -h / 2); shape.lineTo(w / 2 - r, -h / 2); shape.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  shape.lineTo(w / 2, h / 2 - r); shape.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  shape.lineTo(-w / 2 + r, h / 2); shape.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  shape.lineTo(-w / 2, -h / 2 + r); shape.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: true, bevelSize: r * .5, bevelThickness: r * .4, bevelSegments: 3, curveSegments: 6 });
  return geometry.translate(0, 0, -d / 2);
}

function gear(radius: number, teeth: number, metal: THREE.Material, highlight: THREE.Material) {
  const group = new THREE.Group();
  const shape = new THREE.Shape();
  for (let i = 0; i < teeth * 4; i++) {
    const a = (i / 4 + [0, .27, .40, .72][i % 4] - (i % 4) / 4) * TAU / teeth;
    const r = radius * (i % 4 === 1 || i % 4 === 2 ? 1 : .84);
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
  }
  shape.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, radius * .64, 0, TAU, true);
  shape.holes.push(hole);
  place(group, new THREE.ExtrudeGeometry(shape, {
    depth: .024, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: 1, curveSegments: 23
  }), metal);
  for (let j = 0; j < 5; j++) {
    const a = j / 5 * TAU;
    box(group, metal, .029, radius * .65, .027, Math.sin(a) * radius * .36, Math.cos(a) * radius * .36, .015).rotation.z = -a;
  }
  place(group, new THREE.TorusGeometry(radius * .19, .014, 7, 17), highlight, 0, 0, .026);
  place(group, new THREE.TorusGeometry(radius * .77, .009, 7, 27), highlight, 0, 0, .026);
  batch(group);
  return group;
}

function ballerina(gold: THREE.Material, skirtMetal: THREE.Material, bright: THREE.Material) {
  const group = new THREE.Group();
  group.name = 'Twirling gilded ballerina';
  const skin = new THREE.SphereGeometry(1, 17, 12);
  function oval(material: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number) {
    place(group, skin.clone(), material, x, y, z).scale.set(w, h, d);
  }
  const skirt = new THREE.LatheGeometry([
    new THREE.Vector2(.046, .356), new THREE.Vector2(.086, .329), new THREE.Vector2(.149, .300),
    new THREE.Vector2(.207, .259), new THREE.Vector2(.202, .246), new THREE.Vector2(.113, .265), new THREE.Vector2(.042, .301)
  ], 34);
  const attr = skirt.attributes.position;
  for (let i = 0; i < attr.count; i++) {
    const angle = Math.atan2(attr.getZ(i), attr.getX(i));
    attr.setY(i, attr.getY(i) + Math.sin(angle * 14) * .015 * Math.hypot(attr.getX(i), attr.getZ(i)) * 5.0);
  }
  skirt.computeVertexNormals();
  place(group, skirt, skirtMetal);
  const hem = Array.from({ length: 61 }, (_, i) => {
    const a = i / 60 * TAU;
    return v(Math.cos(a) * .205, .255 + Math.sin(a * 14) * .015, Math.sin(a) * .205);
  });
  tube(group, bright, hem, .008, 84);
  oval(gold, 0, .394, 0, .063, .105, .040);
  oval(gold, 0, .513, 0, .025, .036, .027);
  oval(gold, .005, .557, 0, .047, .058, .041);
  oval(skirtMetal, -.020, .588, -.018, .043, .041, .038);
  oval(skirtMetal, -.045, .613, -.036, .026, .028, .024);
  tube(group, gold, [v(-.018, .34, .012), v(-.043, .200, .018), v(-.009, .10, .015), v(-.032, .03, .048)], .018, 24);
  tube(group, gold, [v(.032, .34, 0), v(.137, .214, -.009), v(.263, .215, -.069), v(.342, .236, -.107)], .017, 23);
  oval(bright, .35, .235, -.111, .027, .014, .016);
  oval(bright, -.03, .037, .058, .017, .03, .013);
  tube(group, gold, [v(-.047, .466, 0), v(-.153, .510, .011), v(-.168, .607, .04), v(-.116, .671, .059), v(-.040, .687, .061)], .014, 33);
  tube(group, gold, [v(.045, .470, 0), v(.143, .517, .014), v(.158, .606, .051), v(.107, .667, .061), v(.031, .685, .054)], .014, 33);
  oval(bright, -.026, .687, .058, .025, .014, .013);
  oval(bright, .019, .686, .054, .025, .014, .013);
  skin.dispose();
  batch(group);
  return group;
}

export function makeMusicBox(wood: SurfaceMaps) {
  const group = new THREE.Group();
  group.name = 'Bevel-glass clockwork music box';
  group.position.set(0, 1.944, -1.44);
  const shell = new THREE.Group();
  const dark = new THREE.MeshStandardMaterial({ color: 0xb38161, ...wood, bumpScale: .012, roughness: .65, metalness: .27 });
  const bronze = new THREE.MeshPhysicalMaterial({
    color: 0xa76b3c, emissive: 0x422009, roughness: .34, metalness: .62, clearcoat: .44, clearcoatRoughness: .22
  });
  const gold = new THREE.MeshPhysicalMaterial({
    color: 0xedab51, emissive: 0x754017, roughness: .22, metalness: .72, clearcoat: .67, clearcoatRoughness: .13
  });
  const bright = new THREE.MeshPhysicalMaterial({
    color: 0xffd48d, emissive: 0xbe7229, emissiveIntensity: .54, roughness: .20,
    metalness: .65, clearcoat: .72, clearcoatRoughness: .12
  });
  const velvet = surface(0x441a27, .87);
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xa7c9c5, emissive: 0x5f6954, emissiveIntensity: .26, opacity: .19, transparent: true,
    depthWrite: false, roughness: .15, metalness: .16, side: THREE.DoubleSide
  });
  for (const [w, h, d, y, material] of [
    [1.91, .071, .87, .064, dark], [1.90, .032, .84, .115, gold], [1.76, .048, .733, .153, bronze]
  ] as const) place(shell, beveled(w, h, d, .041), material, 0, y);
  for (const x of [-.84, .84]) for (const z of [-.33, .33]) {
    place(shell, new THREE.CylinderGeometry(.08, .104, .055, 13), bronze, x, .026, z);
    box(shell, gold, .07, .24, .070, x, .234, z);
    place(shell, new THREE.SphereGeometry(.031, 12, 8), bright, x, .354, z);
  }
  for (const x of [-.87, .87]) {
    box(shell, bronze, .074, .043, .70, x, .344, 0);
    box(shell, glass, .014, .188, .63, x, .241, 0);
  }
  box(shell, glass, 1.64, .183, .018, 0, .232, .357);
  box(shell, velvet, 1.68, .035, .696, 0, .192, 0);
  box(shell, bronze, 1.78, .041, .061, 0, .345, .369);
  box(shell, bright, 1.74, .012, .035, 0, .349, .405);
  box(shell, dark, 1.72, .197, .068, 0, .242, -.369);
  box(shell, gold, .216, .083, .025, 0, .305, .399);
  place(shell, new THREE.TorusGeometry(.036, .009, 7, 14), dark, 0, .297, .416);
  for (const x of [-.61, .61]) {
    place(shell, new THREE.CylinderGeometry(.046, .046, .19, 14), bright, x, .365, -.38).rotation.z = Math.PI / 2;
  }
  for (const x of [-1, 1]) {
    place(shell, new THREE.TorusGeometry(.114, .016, 9, 22), gold, x * .947, .206, .017).rotation.y = Math.PI / 2;
    place(shell, new THREE.SphereGeometry(.035, 12, 8), bright, x * .946, .206, .017);
  }
  for (let i = 0; i < 24; i++) {
    const x = (i - 11.5) * .069;
    box(shell, bright, .014, .026, .017, x, .073, .446).rotation.z = Math.PI / 4;
  }
  batch(shell);
  group.add(shell);

  const lid = new THREE.Group();
  lid.name = 'Ornate hinged lid';
  lid.position.set(0, .363, -.39);
  place(lid, beveled(1.92, .836, .077, .073), dark, 0, .017, .392).rotation.x = Math.PI / 2;
  place(lid, beveled(1.77, .726, .038, .060), bronze, 0, -.031, .392).rotation.x = Math.PI / 2;
  place(lid, beveled(1.666, .630, .022, .062), velvet, 0, -.054, .392).rotation.x = Math.PI / 2;
  tube(lid, bright, [v(-.78, -.073, .173), v(-.77, -.076, .113), v(-.66, -.081, .093), v(-.45, -.076, .08),
  v(.45, -.076, .08), v(.66, -.081, .093), v(.77, -.076, .113), v(.78, -.073, .173)], .008, 43);
  tube(lid, bright, [v(-.78, -.073, .611), v(-.77, -.076, .685), v(-.66, -.081, .705), v(-.45, -.076, .713),
  v(.45, -.076, .713), v(.66, -.081, .705), v(.77, -.076, .685), v(.78, -.073, .611)], .008, 43);
  for (const x of [-.78, .78]) tube(lid, gold, [v(x, -.073, .173), v(x, -.073, .39), v(x, -.073, .611)], .008, 15);
  place(lid, new THREE.TorusGeometry(.192, .011, 9, 46), bright, 0, -.083, .39).rotation.x = Math.PI / 2;
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const points = Array.from({ length: 29 }, (_, i) => {
      const t = i / 28, a = t * TAU * 1.43;
      return v(x * (.413 - t * .11 + Math.cos(a) * .205 * (1 - t)), -.082, .39 + z * (.06 + Math.sin(a) * .14 * (1 - t)));
    });
    tube(lid, gold, points, .009, 35);
  }
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU;
    const leaf = place(lid, new THREE.SphereGeometry(.063, 12, 8), gold, Math.cos(a) * .074, -.084, .39 + Math.sin(a) * .074);
    leaf.scale.set(1, .16, .27);
    leaf.rotation.y = -a;
  }
  batch(lid);
  group.add(lid);

  const drum = new THREE.Group();
  drum.name = 'Pinned golden cylinder drum';
  drum.position.set(-.445, .342, .062);
  place(drum, new THREE.CylinderGeometry(.133, .133, .628, 28), gold).rotation.z = Math.PI / 2;
  for (const x of [-.321, .321]) {
    place(drum, new THREE.TorusGeometry(.137, .016, 9, 26), bright, x).rotation.y = Math.PI / 2;
    place(drum, new THREE.CylinderGeometry(.082, .082, .038, 17), bronze, x).rotation.z = Math.PI / 2;
  }
  const random = randomSource(35125);
  for (let i = 0; i < 52; i++) {
    const angle = Math.floor(random() * 14) / 14 * TAU + (i % 3) * .049;
    const tip = place(drum, new THREE.CylinderGeometry(.009, .012, .025, 7), bright,
      (random() - .5) * .583, Math.cos(angle) * .134, Math.sin(angle) * .134);
    tip.rotation.x = angle;
  }
  batch(drum);
  group.add(drum);
  const gears = [[.122, 17, -.08, .291, .263], [.109, 15, .118, .274, .275], [.078, 11, .272, .282, .278],
  [.077, 11, -.225, .265, .273]].map(([r, n, x, y, z], i) => {
    const cog = gear(r, n, i % 2 ? bronze : gold, bright);
    cog.position.set(x, y, z);
    group.add(cog);
    return { cog, ratio: .122 / r * (i % 2 ? -1 : 1), offset: i * .21 };
  });
  const platter = new THREE.Group();
  platter.position.set(.48, .385, .016);
  place(platter, new THREE.CylinderGeometry(.245, .267, .055, 32), bronze);
  place(platter, new THREE.TorusGeometry(.226, .015, 8, 42), bright, 0, .026).rotation.x = Math.PI / 2;
  place(platter, new THREE.CylinderGeometry(.155, .174, .019, 26), gold, 0, .034);
  batch(platter);
  const dancer = ballerina(gold, bronze, bright);
  dancer.position.y = .04;
  dancer.rotation.y = .50;
  platter.add(dancer);
  group.add(platter);

  const jewelLight = new THREE.PointLight(0xffd59b, 0, 2.15, 2);
  jewelLight.position.set(.11, 1.12, .63);
  const dancerHalo = makeRadiance(0xffcf7d);
  dancerHalo.position.set(.48, .79, .14);
  dancerHalo.scale.setScalar(.66);
  const boxHalo = makeRadiance(0xfeb26b);
  boxHalo.position.set(-.22, .35, .46);
  boxHalo.scale.set(.94, .39, 1);
  group.add(jewelLight, dancerHalo, boxHalo);

  return {
    group,
    update(open: number, turns: number, view: THREE.Quaternion, clock: number) {
      lid.rotation.x = -1.91 * open;
      drum.rotation.x = turns;
      for (const { cog, ratio, offset } of gears) cog.rotation.z = turns * ratio + offset;
      platter.rotation.y = -turns * .72;
      jewelLight.intensity = open * (3.05 + .38 * Math.sin(turns * 1.35));
      dancerHalo.quaternion.copy(view);
      dancerHalo.material.uniforms.amount.value = open * (.13 + .048 * Math.sin(clock * 2.8));
      boxHalo.quaternion.copy(view);
      boxHalo.material.uniforms.amount.value = open * .10;
    }
  };
}

export function makeCandles(clock: { value: number }) {
  const group = new THREE.Group();
  group.name = 'Six ivory mantel candles';
  const wax = new THREE.MeshStandardMaterial({ color: 0xc0a887, emissive: 0xe7923c, emissiveIntensity: .05, roughness: .68 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xa5743f, emissive: 0x623310, roughness: .37, metalness: .52 });
  const wick = new THREE.MeshBasicMaterial({ color: 0x221627 });
  const candles = [-2.06, -1.55, -1.11, 1.11, 1.55, 2.06].map((x, i) => {
    const base = new THREE.Group();
    const h = [.32, .49, .30, .34, .47, .36][i];
    const z = [-1.38, -1.52, -1.31, -1.31, -1.53, -1.40][i];
    base.position.set(x, 1.935, z);
    place(base, new THREE.LatheGeometry([
      new THREE.Vector2(.127, .0), new THREE.Vector2(.162, .017), new THREE.Vector2(.166, .038), new THREE.Vector2(.086, .077),
      new THREE.Vector2(.076, .136), new THREE.Vector2(.120, .156), new THREE.Vector2(.139, .18), new THREE.Vector2(.110, .193)
    ], 24), brass);
    place(base, new THREE.LatheGeometry([
      new THREE.Vector2(.104, .182), new THREE.Vector2(.112, .196), new THREE.Vector2(.109, h + .147),
      new THREE.Vector2(.100, h + .175), new THREE.Vector2(.059, h + .177), new THREE.Vector2(.031, h + .158), new THREE.Vector2(0, h + .158)
    ], 26), wax);
    box(base, wick, .014, .031, .014, 0, h + .172, 0);
    for (const [j, a] of [.35, 1.15, 2.05].entries()) {
      const x0 = Math.cos(a) * .108, z0 = Math.sin(a) * .108;
      tube(base, wax, [v(x0, h + .165, z0), v(x0 * 1.03, h + .128, z0 * 1.03), v(x0 * 1.025, h + .084 - j * .016, z0 * 1.025)], .012, 9);
    }
    batch(base);
    const amount = { value: 0 };
    const flame = place(base, new THREE.PlaneGeometry(.193, .306), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { clock, amount, offset: { value: i * 1.42 } },
      vertexShader: `
        varying vec2 p;
        void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
      `,
      fragmentShader: `
        varying vec2 p;
        uniform float clock,amount,offset;
        void main(){
          float y=p.y+.21;
          float x=p.x-sin(clock*9.+offset+y*3.)*.12*(y+.6);
          float width=max(.055,.41-.45*max(0.,y));
          float shell=exp(-pow(x/width,2.)*2.0)*exp(-pow((y-.11)*1.85,2.)*1.35);
          float center=exp(-pow(x*7.,2.)-pow((y+.125)*3.8,2.));
          float endMask=smoothstep(-.70,-.40,y)*(1.-smoothstep(.66,.87,y));
          vec3 fire=mix(vec3(1.8,.38,.045),vec3(3.0,1.80,.78),center);
          fire=mix(fire,vec3(.26,.44,1.1),1.-smoothstep(-.57,-.31,y));
          gl_FragColor=vec4(fire,shell*endMask*amount);
        }
      `
    }), 0, h + .280, 0);
    const halo = makeRadiance(0xffad49);
    halo.position.copy(flame.position);
    halo.scale.setScalar(.31);
    const light = new THREE.PointLight(0xffb972, 0, 1.12, 2);
    light.position.copy(flame.position);
    base.add(halo, light);
    group.add(base);
    return { flame, halo, light, amount };
  });
  return { group, candles, wax };
}
