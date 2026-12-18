import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const snow = 0xb9d2ef;
export const wood = 0x40282b;
export const iron = 0x252b3a;
export const brass = 0xb77739;
export const stone = 0x73748a;

export function surface(color: number, roughness = 0.83, metalness = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

export function amber(color = 0x38201b, emissive = 0xffa044) {
  return new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: 0, roughness: 0.45 });
}

export function place<M extends THREE.Material>(
  parent: THREE.Group, geometry: THREE.BufferGeometry, material: M, x = 0, y = 0, z = 0
) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

export function box(
  parent: THREE.Group, material: THREE.Material, w: number, h: number, d: number, x = 0, y = 0, z = 0
) {
  return place(parent, new THREE.BoxGeometry(w, h, d), material, x, y, z);
}

export function rod(
  parent: THREE.Group, material: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, width: number, depth = width
) {
  const center = a.clone().lerp(b, 0.5);
  const beam = box(parent, material, width, a.distanceTo(b), depth, center.x, center.y, center.z);
  beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return beam;
}

export function tube(parent: THREE.Group, material: THREE.Material, points: THREE.Vector3[], radius: number, segments = 32) {
  return place(parent, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), segments, radius, 5), material);
}

// Bake static models by material while keeping their parent transform available for the entrance.
export function batch(model: THREE.Group) {
  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  model.updateMatrixWorld(true);
  const inverse = model.matrixWorld.clone().invert();
  model.traverse(object => {
    if (!(object instanceof THREE.Mesh) || Array.isArray(object.material)) return;
    const geometry = object.geometry as THREE.BufferGeometry;
    const baked = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    baked.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, object.matrixWorld));
    const entries = buckets.get(object.material) ?? [];
    entries.push(baked);
    buckets.set(object.material, entries);
    geometry.dispose();
  });
  model.clear();
  for (const [material, geometries] of buckets) {
    const geometry = mergeGeometries(geometries);
    geometries.forEach(part => part.dispose());
    place(model, geometry, material);
  }
}

export function shadow(parent: THREE.Group, x: number, z: number, width: number, depth: number, opacity: number) {
  const patch = place(parent, new THREE.PlaneGeometry(width, depth), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { opacity: { value: opacity } },
    vertexShader: `
      varying vec2 coord;
      void main() {
        coord = uv * 2. - 1.;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform float opacity;
      varying vec2 coord;
      void main() {
        float r = dot(coord, coord);
        gl_FragColor = vec4(.016, .027, .055, opacity * (1. - smoothstep(.12, 1., r)));
      }`
  }), x, 0.034, z);
  patch.rotation.x = -Math.PI / 2;
  patch.renderOrder = 1;
  return patch;
}
