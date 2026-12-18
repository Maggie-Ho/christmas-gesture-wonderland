import * as THREE from 'three';
import { makeRadiance } from '../../world/SceneEffects';
import { randomSource, smoothstep, TAU } from '../../world/visualMath';
import { makeFairyLights } from '../village/atmosphere';
import { batch, place, surface, tube } from '../village/geometry';
import { makePine } from '../village/landscape';

const lampSites = [[-7.65, -8.35], [7.65, -8.35], [-12, -7.6], [12.25, -7.6]] as const;

function snowHeight(x: number, z: number) {
  const r = Math.hypot(x, z);
  const verge = Math.max(smoothstep(6, 11, Math.abs(x)), smoothstep(5, 11, -z));
  const swell = .31 + .15 * Math.sin(x * .86 + z * .48) + .11 * Math.cos(x * .4 - z * .68);
  return smoothstep(8.2, 15, r) * verge * swell;
}

function makeSnow(fog: string) {
  const geometry = new THREE.PlaneGeometry(68, 68, 112, 112).rotateX(-Math.PI / 2);
  const points = geometry.attributes.position;
  for (let i = 0; i < points.count; i++) points.setY(i, snowHeight(points.getX(i), points.getZ(i)));
  geometry.computeVertexNormals();
  const reveal = { value: 0 };
  const glow = { value: 0 };
  const clock = { value: 0 };
  const pools = lampSites.map(([x, z]) => new THREE.Vector3(x, z, 0));
  const ground = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true,
    uniforms: { reveal, glow, clock, pools: { value: pools }, fogColor: { value: new THREE.Color(fog) } },
    vertexShader: `
      varying vec3 ground, slope;
      varying float depth;
      void main() {
        ground = position;
        slope = normal;
        vec4 eye = modelViewMatrix * vec4(position, 1.);
        depth = -eye.z;
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `
      varying vec3 ground, slope;
      varying float depth;
      uniform float reveal, glow, clock;
      uniform vec3 fogColor, pools[4];

      float hash(vec2 p) {
        vec3 q = fract(vec3(p.xyx) * .1031);
        q += dot(q, q.yzx + 33.33);
        return fract((q.x + q.y) * q.z);
      }

      void main() {
        vec2 p = ground.xz;
        float r = length(p);
        float edge = 1. - smoothstep(19., 34., r);
        if (edge < .003) discard;

        float folds = sin(p.x * .71 + p.y * .64 + sin(p.x * .31)) * cos(p.y * .58 - p.x * .32);
        float crystal = hash(floor(p * 88.));
        float grazing = pow(1. - clamp(dot(normalize(cameraPosition - ground), normalize(slope)), 0., 1.), 2.);
        float moon = clamp(dot(normalize(slope), normalize(vec3(-.57, .79, .24))), .0, 1.);
        vec3 snow = mix(vec3(.073, .040, .113), vec3(.255, .153, .266), moon * .53 + folds * .12);
        snow += vec3(.133, .050, .10) * grazing + (crystal - .5) * .028;
        float contact = 1. - smoothstep(3.93, 4.88, r);
        snow *= 1. - contact * glow * .78;

        float sheen = exp(-length(p * vec2(.141, .120)) * 1.14) * grazing;
        float reflectionBand = (r - 4.70) * .56;
        float gilding = exp(-reflectionBand * reflectionBand);
        float lobe = .5 + .5 * sin(p.x * 4. + p.y * 1.1 + clock * .59 + folds * 2.);
        float pearlPools = .6 + .4 * cos(atan(p.x,p.y) * 8. + clock*.38);
        snow += glow * (vec3(.19, .14, .26) * sheen + vec3(.52, .285, .135) *
          (sheen * .71 + gilding * (.18 + lobe * .08 + pearlPools * .16)));
        for (int i = 0; i < 4; i++) {
          vec2 d = (p - pools[i].xy) * vec2(.87, 1.05);
          snow += vec3(.49, .235, .092) * exp(-dot(d, d) * .32) * pools[i].z;
        }

        vec2 twinkleCell = p * 27.;
        float seed = hash(floor(twinkleCell));
        float mote = max(0., 1. - length(fract(twinkleCell) - .5) * 3.);
        float detail = 1. - smoothstep(.28, 1.2, length(fwidth(twinkleCell)));
        float warmDust = pow(seed, 20.) * mote * detail * (.4 + .6 * pow(.5 + .5 * sin(seed * 241. + clock * 1.9), 3.));
        snow += vec3(1.05, .57, .38) * warmDust * (.38 + glow * (sheen + gilding));
        float fogDepth = depth * .048;
        float fog = 1. - exp(-fogDepth * fogDepth);
        float arrival = .30 + .70 * smoothstep(0., 1., reveal);
        gl_FragColor = vec4(mix(snow, fogColor + vec3(.026, .012, .024), fog * .62), edge * arrival);
      }`
  }));
  ground.name = 'Shimmering snow and reflected carousel light';
  ground.renderOrder = -6;
  return { ground, reveal, glow, clock, pools };
}

function makeLampposts() {
  const metal = surface(0x915340, .35, .49);
  const border = surface(0xdb9b71, .30, .40);
  const posts = new THREE.Group();
  posts.name = 'Four vintage rose-gold lampposts';
  const shades = [];
  for (const [x, z] of lampSites) {
    const y = snowHeight(x, z);
    const profile: [number, number][] = [[0, 0], [.26, 0], [.29, .042], [.29, .13], [.21, .167],
      [.13, .22], [.108, .40], [.073, .53], [.066, 1.93], [.097, 2.15], [.155, 2.204], [.147, 2.28]];
    place(posts, new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(...p)), 24), metal, x, y, z);
    for (const [r, h] of [[.273, .134], [.138, .26], [.114, .416], [.077, 1.87], [.115, 2.16], [.155, 2.247]]) {
      place(posts, new THREE.TorusGeometry(r, .018, 7, 24), border, x, y + h, z).rotation.x = -Math.PI / 2;
    }
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * TAU;
      tube(posts, border, [[.08, 2.02], [.183, 2.21], [.226, 2.30], [.273, 2.48], [.23, 2.54], [.189, 2.48]]
        .map(([r, h]) => new THREE.Vector3(x + Math.sin(a) * r, y + h, z + Math.cos(a) * r)), .017, 15);
    }
    shades.push(new THREE.Vector3(x, y + 2.47, z));
    place(posts, new THREE.CylinderGeometry(.055, .132, .075, 14), border, x, y + 2.651, z);
    place(posts, new THREE.SphereGeometry(.046, 10, 8), border, x, y + 2.702, z);
  }
  batch(posts);
  const lamps = shades.map(origin => {
    const pearl = new THREE.MeshStandardMaterial({ color: 0xecd6c4, emissive: 0xffb66f, emissiveIntensity: 0, roughness: .31 });
    const globe = place(posts, new THREE.SphereGeometry(.195, 20, 12), pearl, origin.x, origin.y, origin.z);
    globe.scale.y = 1.10;
    const halo = makeRadiance(0xffbe8e);
    halo.position.copy(origin);
    halo.scale.setScalar(1.36);
    posts.add(halo);
    return { pearl, halo };
  });
  return { posts, lamps };
}

function makeEvergreens(pixels: { value: number }) {
  const model = makePine(0xbeb4c9, 0x234039);
  batch(model);
  const group = new THREE.Group();
  group.name = 'Frosted evergreen perimeter';
  const sites = [];
  const random = randomSource(82634);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 18; i++) {
      const outer = i >= 8;
      const angle = .17 + (i % (outer ? 10 : 8)) * (outer ? .209 : .248) + random() * .12 + (outer ? .11 : 0);
      const r = outer ? 17.7 + random() * 3.9 : 11.8 + random() * 3.6;
      const x = side * Math.sin(angle) * r, z = -Math.cos(angle) * r;
      sites.push({ x, z, y: snowHeight(x, z), yaw: random() * TAU, scale: .83 + random() * .58, hue: random() });
    }
  }

  const pose = new THREE.Object3D();
  const tint = new THREE.Color();
  for (const object of model.children) {
    const mesh = object as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
    const instances = new THREE.InstancedMesh(mesh.geometry, mesh.material, sites.length);
    for (const [i, site] of sites.entries()) {
      pose.position.set(site.x, site.y, site.z);
      pose.rotation.y = site.yaw;
      pose.scale.setScalar(site.scale);
      pose.updateMatrix();
      instances.setMatrixAt(i, pose.matrix);
      instances.setColorAt(i, tint.setRGB(.66 + site.hue * .27, .57 + site.hue * .30, .72 + site.hue * .24));
    }
    group.add(instances);
  }

  const positions = [];
  const cords = new THREE.Group();
  const wire = surface(0x4a4a37, .73, .17);
  for (const site of sites) {
    // Three draped strands follow the broad skirts of each pine.
    for (let tier = 0; tier < 3; tier++) {
      const strand = (t: number) => {
        const a = t * TAU + site.yaw + tier * .39;
        const r = (.98 - tier * .174 + .043 * Math.cos(a * 4)) * site.scale;
        const y = (.68 + tier * .635 + .104 * Math.cos(a * 3 + tier)) * site.scale;
        return new THREE.Vector3(site.x + Math.cos(a) * r, site.y + y, site.z + Math.sin(a) * r);
      };
      for (let i = 0; i < 18; i++) positions.push(strand((i + .5) / 18));
      tube(cords, wire, Array.from({ length: 23 }, (_, i) => strand(i / 22)), .013, 23);
    }
  }
  batch(cords);
  const lights = makeFairyLights(positions, pixels, [0xffd9ab, 0xffe6c5, 0xffbb8d, 0xffd7c7]);
  group.add(cords, lights);
  return { group, lights };
}

export function makePlaza(fog: string, pixels: { value: number }) {
  const group = new THREE.Group();
  group.name = 'Borderless winter fairground plaza';
  const snow = makeSnow(fog);
  const forest = makeEvergreens(pixels);
  const { posts, lamps } = makeLampposts();
  group.add(snow.ground, forest.group, posts);
  return {
    group, snow,
    update(time: number, clock: number, glow: number, camera: THREE.PerspectiveCamera) {
      snow.reveal.value = smoothstep(0, 1.5, time);
      snow.glow.value = glow;
      snow.clock.value = clock;
      lamps.forEach(({ pearl, halo }, i) => {
        const warm = smoothstep(.20 + i * .11, 1.32 + i * .055, time);
        pearl.emissiveIntensity = warm * (2.35 + Math.sin(clock * 1.7 + i * 3.1) * .15);
        halo.material.uniforms.amount.value = warm * .56;
        halo.quaternion.copy(camera.quaternion);
        snow.pools[i].z = warm;
      });
      forest.lights.material.uniforms.amount.value = smoothstep(.36, 1.50, time) * .66;
      forest.lights.material.uniforms.clock.value = clock;
    }
  };
}
