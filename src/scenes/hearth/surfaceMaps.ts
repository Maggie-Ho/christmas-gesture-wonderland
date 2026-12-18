import * as THREE from 'three';
import { randomSource, smoothstep, unit } from '../../world/visualMath';

type SurfaceSample = [number, number, number, number, number];
export type SurfaceMaps = ReturnType<typeof paintMaps>;

function paintMaps(width: number, height: number, sample: (u: number, v: number, fleck: number) => SurfaceSample,
  repeat = false
) {
  const layers = [THREE.SRGBColorSpace, THREE.NoColorSpace, THREE.NoColorSpace].map(colorSpace => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;
    const image = ctx.createImageData(width, height);
    return { ctx, image, canvas, colorSpace };
  });
  const [pigment, relief, varnish] = layers.map(layer => layer.image.data);
  const random = randomSource(14732);
  for (let y = 0, p = 0; y < height; y++) {
    for (let x = 0; x < width; x++, p += 4) {
      const [r, g, b, elevation, roughness] = sample((x + .5) / width, (y + .5) / height, random() - .5);
      pigment[p] = r;
      pigment[p + 1] = g;
      pigment[p + 2] = b;
      relief[p] = relief[p + 1] = relief[p + 2] = elevation;
      varnish[p] = varnish[p + 1] = varnish[p + 2] = roughness;
      pigment[p + 3] = relief[p + 3] = varnish[p + 3] = 255;
    }
  }
  const [map, bumpMap, roughnessMap] = layers.map(({ ctx, image, canvas, colorSpace }) => {
    ctx.putImageData(image, 0, 0);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = colorSpace;
    texture.anisotropy = 8;
    if (repeat) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    return texture;
  });
  return { map, bumpMap, roughnessMap };
}

function walnut(u: number, v: number, fleck: number, burl: number) {
  const knots = Math.sin(u * 18.2 + Math.cos(v * 14.3) * 2.6) * Math.cos(v * 20.7 + u * 5.3);
  const warp = Math.sin(u * 9.1 + v * 11.9) * 3.6 + Math.cos(u * 24.7 - v * 13.2) * 2.8;
  const rings = v * 106 + warp + 17 * knots * burl;
  const growth = 14 * Math.sin(rings * .32 + knots * 1.9) + 9 * Math.cos(rings * 1.39);
  const pores = Math.pow(.5 + .5 * Math.sin(rings * 2.89 + u * 2), 15) * 25;
  const ray = 8 * Math.cos(u * 59 + Math.sin(v * 13) * 3) * Math.cos(rings * .62);
  const figured = knots * (17 + 26 * burl) + growth + ray - pores + fleck * 9;
  return { figured, pores, sealed: Math.sin(warp + v * 56) * 21 + pores * .95 + knots * 14 };
}

export function makeWalnutMaps() {
  const trim = paintMaps(512, 128, (u, v, fleck) => {
    const { figured: g, pores, sealed } = walnut(u, v, fleck, .25);
    return [136 + g, 82 + g * .74, 51 + g * .58, 154 + g * .55 - pores * .46, 158 + sealed];
  });
  const panels = paintMaps(512, 512, (u, v, fleck) => {
    const { figured: g, pores, sealed } = walnut(u, v, fleck, 1);
    const bevel = Math.min(u, v, 1 - u, 1 - v);
    const lip = smoothstep(.012, .034, bevel);
    const cove = smoothstep(.049, .071, bevel);
    const edge = Math.exp(-((bevel - .037) ** 2) * 38500);
    const shade = -27 * (1 - lip) + 13 * edge - 21 * lip * (1 - cove);
    return [117 + g + shade, 65 + g * .69 + shade * .71, 41 + g * .48 + shade * .56,
      121 + lip * 51 - 32 * cove + g * .47 - pores * .37, 151 + sealed + 24 * (1 - lip)];
  });
  const planks = paintMaps(512, 128, (u, v, fleck) => {
    const { figured: g, pores, sealed } = walnut(u, v, fleck, .15);
    const seam = smoothstep(.004, .029, Math.min(u * 3.1, v, (1 - u) * 3.1, 1 - v));
    const wear = Math.sin(u * 11 + v * 7) * 11;
    return [132 + g + wear - (1 - seam) * 65, 77 + .70 * g + wear * .63 - (1 - seam) * 36,
      46 + .53 * g + wear * .39 - (1 - seam) * 20, 77 + seam * 93 + g * .30 - pores * .62,
      153 + sealed + wear * 1.8 + 55 * (1 - seam)];
  });
  return { trim, panels, planks };
}

function stoneNoise(u: number, v: number, scale: number) {
  const x = u * scale, y = v * scale;
  const ix = Math.floor(x), iy = Math.floor(y);
  const ax = smoothstep(0, 1, x - ix), ay = smoothstep(0, 1, y - iy);
  const hash = (a: number, b: number) => {
    const r = Math.sin((a % scale) * 127.1 + (b % scale) * 311.7) * 43758.5453;
    return r - Math.floor(r);
  };
  return THREE.MathUtils.lerp(
    THREE.MathUtils.lerp(hash(ix, iy), hash(ix + 1, iy), ax),
    THREE.MathUtils.lerp(hash(ix, iy + 1), hash(ix + 1, iy + 1), ax), ay
  );
}

export function makeStoneMaps(slab = false) {
  return paintMaps(384, 384, (u, v, fleck) => {
    const strata = stoneNoise(u, v, 5);
    const pitting = stoneNoise(u, v, 38);
    const cluster = stoneNoise(u, v, 97);
    const mica = Math.pow(unit(cluster + fleck * .64), 9);
    const seam = slab ? smoothstep(.005, .027, Math.min(Math.abs(u * 3 - Math.round(u * 3)), v * 4, (1 - v) * 4)) : 1;
    const quartz = Math.pow(.5 + .5 * Math.sin((v * 11 + strata * .52 - u * 5) * Math.PI * 2), 27) * (1 - pitting);
    const grit = 22 * (strata - .5) + 27 * (pitting - .5) + 17 * (cluster - .5) + fleck * 15 + quartz * 19;
    return [166 + grit + mica * 23 - 71 * (1 - seam), 144 + grit * .91 + mica * 18 - 63 * (1 - seam),
      121 + grit * .80 + mica * 15 - 55 * (1 - seam), 80 + 59 * seam + pitting * 32 + cluster * 26 + fleck * 14,
      180 + 33 * strata + pitting * 22 - mica * 66 - quartz * 25 + 22 * (1 - seam)];
  }, true);
}

export function makeVelvetMaps() {
  return paintMaps(384, 384, (u, v, fleck) => {
    const fold = .5 + .5 * Math.sin(u * 28.3 + v * 10 + Math.sin(v * 20) * .8);
    const warp = Math.cos(u * 502 + Math.sin(v * 411) * .64);
    const weft = Math.sin(v * 531 + warp * .48);
    const pile = 14 * warp * weft + fleck * 17;
    const thread = .5 + .5 * Math.cos((u + v) * 225);
    return [156 + fold * 43 + pile, 132 + fold * 30 + pile, 127 + fold * 32 + pile,
      130 + pile * 2 + fold * 16 + thread * 15, 163 + fold * 25 + pile + thread * 24];
  }, true);
}
