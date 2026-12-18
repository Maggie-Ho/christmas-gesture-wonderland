import { BufferGeometry, InstancedMesh, Light, Material, Texture, type Object3D } from 'three';

export const TAU = Math.PI * 2;
export const unit = (x: number) => Math.max(0, Math.min(1, x));
export function smoothstep(low: number, high: number, value: number) {
  const t = unit((value - low) / (high - low));
  return t * t * (3 - 2 * t);
}

export function randomSource(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function disposeGroup(group: Object3D) {
  const geometries = new Set<BufferGeometry>();
  const materials = new Set<Material>();
  const textures = new Set<Texture>();
  group.traverse(object => {
    if (object instanceof InstancedMesh || object instanceof Light) object.dispose();
    const mesh = object as Object3D & { geometry?: BufferGeometry; material?: Material | Material[] };
    if (mesh.geometry) geometries.add(mesh.geometry);
    if (mesh.material) {
      for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        materials.add(material);
        for (const value of Object.values(material)) {
          if (value instanceof Texture) textures.add(value);
        }
      }
    }
  });
  textures.forEach(texture => texture.dispose());
  materials.forEach(material => material.dispose());
  geometries.forEach(geometry => geometry.dispose());
  group.removeFromParent();
  group.clear();
}
