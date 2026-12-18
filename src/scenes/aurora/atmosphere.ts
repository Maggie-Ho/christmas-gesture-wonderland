import * as THREE from 'three';
import { randomSource, TAU } from '../../world/visualMath';

const pointGlow = `
  vec2 p = gl_PointCoord*2.-1.;
  float r = dot(p,p);
  float edge = 1.-smoothstep(.66,1.,r);
  float core = exp(-r*7.);
  float halo = exp(-r*2.9)*.28;
  float rays = exp(-min(abs(p.x),abs(p.y))*23.)*exp(-r*3.6);
`;

export function makePolarMotes(clock: { value: number }) {
  const random = randomSource(59472);
  const coords: number[] = [];
  const seeds: number[] = [];
  for (let i = 0; i < 3960; i++) {
    const near = i < 760;
    coords.push((random() - .5) * (near ? 22 : 110), random() * (near ? 14 : 37), (near ? 12 : 4) - random() * (near ? 24 : 76));
    seeds.push(random());
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(coords, 3));
  geometry.setAttribute('seed', new THREE.Float32BufferAttribute(seeds, 1));
  const reveal = { value: 0 };
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { clock, reveal, dpr: { value: Math.min(globalThis.devicePixelRatio || 1, 2) } },
    vertexShader: `
      attribute float seed;
      uniform float clock,dpr;
      varying float phase,shine;
      void main() {
        phase=seed;
        vec3 p=position;
        float high = p.z> -12. ? 14. : 37.;
        p.y=mod(p.y+high-clock*(.25+seed*.56),high);
        p.x+=.68*sin(clock*.46+seed*90.+position.z*.2);
        p.z+=.31*cos(clock*.36+seed*60.);
        vec4 eye=modelViewMatrix*vec4(p,1.);
        float d=-eye.z;
        shine=smoothstep(2.2,6.7,d)*smoothstep(.28,1.3,p.y)
          *(.33+.67*pow(.5+.5*sin(seed*95.+clock*(.8+seed*2.8)),2.));
        gl_PointSize=clamp((24.+seed*29.)/max(1.,d),1.25,7.0)*dpr;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader: `
      uniform float reveal;
      varying float phase,shine;
      void main() {
        ${pointGlow}
        vec3 tint=mix(vec3(.60,.82,1.1),vec3(1.45,.99,.41),smoothstep(.74,.98,phase));
        gl_FragColor=vec4(tint,edge*(core+halo+rays*pow(phase,9.))*shine*reveal*.69);
      }`
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 2;
  return { points, reveal };
}

export function makeConstellations(clock: { value: number }) {
  const group = new THREE.Group();
  group.name = 'Winter constellations';
  const patterns = [
    { vertices: [[-14, 11.5], [-12.3, 10.2], [-10.1, 12.1], [-8.5, 11.15], [-6.5, 12.65]], segments: [[0, 1], [1, 2], [2, 3], [3, 4]], depth: -32 },
    { vertices: [[-4.4, 12.1], [-2.7, 11.55], [-.9, 10.9], [1.05, 10.75], [2.4, 8.68], [5.05, 9.7], [3.95, 11.69]], segments: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]], depth: -33 },
    { vertices: [[8.2, 10.7], [10.4, 11.75], [12.5, 12.1], [14.6, 11.55], [11.7, 8.5], [11.1, 10.0], [10.0, 14.4]], segments: [[0, 1], [1, 2], [2, 3], [4, 5], [5, 1], [1, 6]], depth: -34 }
  ];
  const reveal = { value: 0 };
  const points: number[] = [], lineEnds: number[] = [];
  const pointTimes: number[] = [], lineTimes: number[] = [];
  for (const [i, { vertices, segments, depth }] of patterns.entries()) {
    for (const [index, [x, y]] of vertices.entries()) {
      points.push(x, y, depth);
      pointTimes.push(i * .15 + index * .076);
    }
    for (const [index, [a, b]] of segments.entries()) {
      lineEnds.push(...vertices[a], depth, ...vertices[b], depth);
      const start = i * .15 + index * .073;
      lineTimes.push(start, start + .13);
    }
  }
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  starGeometry.setAttribute('ignition', new THREE.Float32BufferAttribute(pointTimes, 1));
  const linesGeometry = new THREE.BufferGeometry();
  linesGeometry.setAttribute('position', new THREE.Float32BufferAttribute(lineEnds, 3));
  linesGeometry.setAttribute('ignition', new THREE.Float32BufferAttribute(lineTimes, 1));
  const uniforms = { clock, reveal, dpr: { value: Math.min(globalThis.devicePixelRatio || 1, 2) } };
  const shaders = {
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms
  };
  const stars = new THREE.Points(starGeometry, new THREE.ShaderMaterial({
    ...shaders,
    vertexShader: `
      attribute float ignition;
      uniform float dpr;
      varying float born;
      void main() {
        born=ignition;
        gl_PointSize=(8. + mod(ignition*51.,5.))*dpr;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying float born;
      uniform float reveal,clock;
      void main() {
        ${pointGlow}
        float twinkle=.78+.22*sin(clock*2.15+born*77.);
        gl_FragColor=vec4(1.1,1.65,2.41,edge*(core+halo+rays*.62)*twinkle*smoothstep(born,born+.17,reveal));
      }`
  }));
  const lines = new THREE.LineSegments(linesGeometry, new THREE.ShaderMaterial({
    ...shaders,
    vertexShader: `
      attribute float ignition;
      varying float born;
      void main() {
        born=ignition;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform float reveal;
      varying float born;
      void main() {
        gl_FragColor=vec4(.40,.84,1.24,smoothstep(born,born+.055,reveal)*.44);
      }`
  }));
  stars.renderOrder = 4;
  lines.renderOrder = 3;
  group.add(stars, lines);
  return { group, reveal };
}

export function makeStardust(clock: { value: number }) {
  const count = 2250;
  const random = randomSource(9742);
  const points = new Float32Array(count * 3);
  const velocities = new Float32Array(count * 3);
  const birth = new Float32Array(count).fill(-15);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i++) seeds[i] = random();
  const geometry = new THREE.BufferGeometry();
  const positions = new THREE.BufferAttribute(points, 3).setUsage(THREE.DynamicDrawUsage);
  const speeds = new THREE.BufferAttribute(velocities, 3).setUsage(THREE.DynamicDrawUsage);
  const dates = new THREE.BufferAttribute(birth, 1).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', positions);
  geometry.setAttribute('velocity', speeds);
  geometry.setAttribute('birth', dates);
  geometry.setAttribute('seed', new THREE.BufferAttribute(seeds, 1));
  const cloud = new THREE.Points(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { clock, dpr: { value: Math.min(globalThis.devicePixelRatio || 1, 2) } },
    vertexShader: `
      attribute vec3 velocity;
      attribute float birth,seed;
      uniform float clock,dpr;
      varying float glint,phase;
      void main() {
        float age=max(0.,clock-birth);
        phase=seed;
        vec3 p=position+velocity*age;
        p+=vec3(sin(age*1.7+seed*40.)*.19,-age*age*.054,cos(age*1.7+seed*40.)*.19)*smoothstep(0.,.55,age);
        vec4 eye=modelViewMatrix*vec4(p,1.);
        glint=(1.-smoothstep(.23,2.1+seed*1.95,age))*(.35+.65*pow(.5+.5*sin(clock*(3.+seed*9.)+seed*130.),3.));
        gl_PointSize=clamp((22.+seed*108.)/max(1.,-eye.z),1.45,8.0)*dpr;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader: `
      varying float glint,phase;
      void main() {
        if(glint<.006) discard;
        ${pointGlow}
        vec3 tint=mix(vec3(1.7,.56,.16),vec3(2.14,1.64,.85),phase);
        gl_FragColor=vec4(tint,glint*edge*(core+halo+rays*phase*.62));
      }`
  }));
  cloud.name = 'Sleigh wake and painted shooting stars';
  cloud.frustumCulled = false;
  cloud.renderOrder = 5;
  let head = 0;
  const origin = new THREE.Vector3();

  function emit(at: THREE.Vector3, drift: THREE.Vector3, amount: number, spread: number) {
    for (let j = 0; j < amount; j++) {
      const angle = random() * TAU;
      const radius = Math.sqrt(random()) * spread;
      const dx = Math.cos(angle) * radius, dy = Math.sin(angle) * radius;
      origin.copy(at);
      origin.x += dx;
      origin.y += dy;
      origin.z += (random() - .5) * spread * .7;
      positions.setXYZ(head, origin.x, origin.y, origin.z);
      speeds.setXYZ(head, drift.x + dx * .64, drift.y + dy * .58 + random() * .09, drift.z + (random() - .5) * .46);
      dates.setX(head, clock.value);
      head = (head + 1) % count;
    }
    positions.needsUpdate = speeds.needsUpdate = dates.needsUpdate = true;
  }

  return { cloud, emit };
}
