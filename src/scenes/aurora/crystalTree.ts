import * as THREE from 'three';
import { bethlehemShape, makeRadiance } from '../../world/SceneEffects';
import { randomSource, smoothstep, TAU } from '../../world/visualMath';
import { place } from '../village/geometry';

function snowflakeGeometry() {
  const lines: THREE.Vector3[] = [];
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU;
    const point = (r: number, angle = a) => new THREE.Vector3(Math.sin(angle) * r, Math.cos(angle) * r, 0);
    lines.push(point(0), point(1));
    for (const side of [-1, 1]) {
      lines.push(point(.58), point(.85, a + side * .32));
      lines.push(point(.37), point(.58, a + side * .38));
    }
  }
  return new THREE.BufferGeometry().setFromPoints(lines);
}

export function makeCrystalTree() {
  const group = new THREE.Group();
  group.name = 'Aurora Crystal Ice-Prism Christmas Tree';
  group.visible = false;
  const random = randomSource(16339);
  const clock = { value: 0 }, amount = { value: 0 };
  const deepEmerald = { value: new THREE.Color('#076e42') };
  const jade = { value: new THREE.Color('#19d678') };
  const mint = { value: new THREE.Color('#6bffc2') };
  const prismRim = { value: new THREE.Color('#d8fff0') };

  const crystal = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { clock, amount, deepEmerald, jade, mint, prismRim },
    vertexShader: `
      varying vec3 normalInView, eye, location, facetPosition;
      void main() {
        vec4 view = modelViewMatrix * vec4(position, 1.);
        eye = -view.xyz;
        normalInView = normalMatrix * normal;
        location = (modelMatrix * vec4(position, 1.)).xyz;
        facetPosition = position;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform float clock, amount;
      uniform vec3 deepEmerald, jade, mint, prismRim;
      varying vec3 normalInView, eye, location, facetPosition;
      void main() {
        vec3 normal = normalize(normalInView);
        float facing = max(0., dot(normal, normalize(eye)));
        float fresnel = pow(1.-facing, 2.65);
        float sweep = clock*.91 + location.y*2.14 + location.x*1.41 + normal.x*2.3 + normal.y;
        vec3 tint = mix(deepEmerald, jade, .5+.5*sin(sweep));
        tint = mix(tint, mint, .25+.45*sin(sweep*.8+1.8+fresnel*2.2));
        float facet = .5+.5*dot(normal, normalize(vec3(-.62,.78,.49)));
        float gleam = pow(.5+.5*cos(sweep*1.8+facetPosition.y*6.5), 19.);
        float tip = smoothstep(.52,.99,abs(facetPosition.y));
        vec3 color = tint*(.52+.72*facet) + prismRim*(fresnel*.62+gleam*.46+tip*.22);
        gl_FragColor = vec4(color, amount*(.38+.42*fresnel+.20*facet+.06*gleam));
        #include <colorspace_fragment>
      }`
  });
  const prism = new THREE.OctahedronGeometry(1, 0);
  const tiers = Array.from({ length: 6 }, (_, i) => {
    const tier = new THREE.Group();
    tier.name = `Ice-prism tier ${i + 1}`;
    const radius = 1.09 - i * .157;
    const count = 10 - i;
    for (let j = 0; j < count; j++) {
      const angle = j / count * TAU;
      const cluster = new THREE.Group();
      cluster.rotation.y = angle;
      cluster.position.set(Math.sin(angle) * radius, 0, Math.cos(angle) * radius);
      const petal = place(cluster, prism, crystal);
      const size = 1 - i * .09;
      petal.scale.set(.19 * size, (.38 + random() * .10) * size, .21 * size);
      petal.rotation.set(-.56 - random() * .15, random() * .8, (random() - .5) * .32);
      const shard = place(cluster, prism, crystal, .13 * size, -.15 * size, .10 * size);
      shard.scale.set(.083 * size, .22 * size, .089 * size);
      shard.rotation.set(-.95, .42, .36);
      tier.add(cluster);
    }
    group.add(tier);
    return tier;
  });

  const ringEmerald = { value: new THREE.Color('#42f0a2') };
  const ringPearl = { value: new THREE.Color('#e4fff4') };
  const ringMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { clock, amount, ice: ringEmerald, pearl: ringPearl },
    vertexShader: `
      varying vec2 coord;
      void main() {
        coord = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform float clock, amount;
      uniform vec3 ice, pearl;
      varying vec2 coord;
      void main() {
        float glint = pow(.5+.5*cos(coord.x*75.3982-clock*1.9), 11.);
        float strand = .45+.55*sin(coord.x*18.8496+clock);
        gl_FragColor = vec4(mix(ice,pearl,glint),amount*(.13+.30*strand+.54*glint));
      }`
  });
  const rings = [1.34, 1.03, .68].map((radius, i) => {
    const ring = place(group, new THREE.TorusGeometry(radius, .009, 6, 112), ringMaterial, 0, .25 + i * .80);
    ring.name = `Orbital frost ring ${i + 1}`;
    return ring;
  });

  const flake = snowflakeGeometry();
  const flakeMaterial = new THREE.LineBasicMaterial({
    color: 0x8dffd4, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  });
  const flakes = Array.from({ length: 21 }, (_, i) => {
    const mesh = new THREE.LineSegments(flake, flakeMaterial);
    mesh.name = 'Floating snowflake crystal';
    mesh.scale.setScalar(.028 + random() * .043);
    const height = random() * 2.93;
    const radius = 1.36 - height * .25 + random() * .25;
    group.add(mesh);
    return { mesh, height, radius, phase: i * 2.399 };
  });

  const star = new THREE.Group();
  star.name = 'Polar ice-star';
  const starShape = bethlehemShape([.40, .14, .29, .14, .35, .14, .29, .14], .052);
  const starGeometry = new THREE.ExtrudeGeometry(starShape, {
    depth: .038, bevelThickness: .038, bevelSize: .022, bevelSegments: 1
  });
  const starMaterial = new THREE.MeshBasicMaterial({
    color: 0xdfffe9, transparent: true, depthWrite: false
  });
  for (const angle of [0, Math.PI / 2]) {
    place(star, starGeometry, starMaterial, 0, 0, -.019).rotation.y = angle;
  }
  const starHalo = makeRadiance(0x4bf5a3);
  starHalo.scale.setScalar(.61);
  group.add(star, starHalo);

  const beam = place(group, new THREE.CylinderGeometry(.18, .08, 3.8, 36, 1, true), new THREE.ShaderMaterial({
    side: THREE.DoubleSide, forceSinglePass: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { clock, emerald: jade, mint, power: { value: 0 } },
    vertexShader: `
      varying vec2 coord;
      void main() {
        coord = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform float clock, power;
      uniform vec3 emerald, mint;
      varying vec2 coord;
      void main() {
        float thread = pow(.5+.5*sin(coord.x*50.2655+coord.y*10.-clock*2.6), 4.);
        float rise = .6+.4*sin(coord.y*22.-clock*5.);
        float fade = smoothstep(0.,.06,coord.y)*(1.-smoothstep(.39,1.,coord.y));
        gl_FragColor = vec4(mix(emerald,mint,coord.y),power*fade*rise*(.14+thread*.21));
      }`
  }), 0, 1.65);
  beam.name = 'Rising aurora pillar';

  return { group, update(age: number, time: number, fade: number, reduced: boolean, camera: THREE.Camera) {
    clock.value = time;
    amount.value = smoothstep(.14, .80, age) * fade;
    starMaterial.opacity = smoothstep(.64, 1.24, age) * fade;
    star.position.y = 2.95 + .052 * Math.sin(time * 1.45);
    star.rotation.y = time * .46;
    starHalo.position.copy(star.position);
    starHalo.quaternion.copy(camera.quaternion);
    starHalo.material.uniforms.amount.value = starMaterial.opacity * (.82 + .16 * Math.cos(time * 2.1));

    const ascent = smoothstep(.04, .62, age);
    beam.scale.y = Math.max(.01, ascent);
    beam.position.y = -.18 + 1.90 * ascent;
    beam.material.uniforms.power.value = fade * ascent * (.36 + .92 * Math.exp(-age * 1.22));
    for (const [i, tier] of tiers.entries()) {
      const rise = smoothstep(.14 + i * .09, .87 + i * .12, age);
      const breath = Math.sin(time * (1.44 + i * .08) + i * .83) * (reduced ? .019 : .061);
      tier.visible = rise > 0;
      tier.position.y = -.12 + rise * (.33 + i * .445 + breath);
      tier.rotation.y = i * .54 + (i % 2 ? -1 : 1) * time * (.24 + i * .042);
      tier.scale.setScalar(Math.max(.01, rise) * (.83 + .17 * fade));
    }
    for (const [i, ring] of rings.entries()) {
      ring.rotation.set(1.30 + .25 * Math.sin(time * .68 + i), time * (i % 2 ? -.52 : .44) + i, i * .63);
    }
    flakeMaterial.opacity = amount.value * .78;
    for (const { mesh, height, radius, phase } of flakes) {
      const angle = phase + time * (.26 + height * .11);
      mesh.position.set(Math.sin(angle) * radius, height + .13 * Math.sin(time * 1.31 + phase), Math.cos(angle) * radius);
      mesh.rotation.set(phase + time * .36, angle, time * .55);
    }
  } };
}
