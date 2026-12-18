import * as THREE from 'three';
import { TAU } from '../../world/visualMath';

type Finish = 'champagne' | 'rose' | 'ivory';
type MapKind = 'color' | 'relief' | 'roughness';

const finishes = {
  champagne: ['#ad7754', '#f0d3a4', '#d5a873'],
  rose: ['#694052', '#bd7c87', '#99586a'],
  ivory: ['#b68b65', '#ffedcf', '#e4c39e']
} as const;

function makeMap(finish: Finish, kind: MapKind, frieze: boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = frieze ? 128 : 768;
  const ctx = canvas.getContext('2d')!;
  const color = kind === 'color';
  const relief = kind === 'relief';
  const fill = color ? finishes[finish] : relief ? ['#696969', '#818181', '#696969'] : ['#acacac', '#c0c0c0', '#adadad'];
  const gold = color ? '#e7b76f' : relief ? '#bbbbbb' : '#777777';
  const edge = color ? '#ffe6a9' : relief ? '#eeeeee' : '#555555';
  const shadow = color ? '#714234' : relief ? '#434343' : '#949494';
  const ground = ctx.createLinearGradient(0, 0, canvas.width, 0);
  fill.forEach((stop, i) => ground.addColorStop(i / 2, stop));
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Fine satin threads under the raised embroidery.
  ctx.globalAlpha = color ? .10 : .20;
  ctx.fillStyle = edge;
  for (let y = 1; y < canvas.height; y += 4) ctx.fillRect(0, y, canvas.width, 1);
  ctx.fillStyle = shadow;
  for (let x = 1; x < canvas.width; x += 5) ctx.fillRect(x, 0, 1, canvas.height);
  ctx.globalAlpha = 1;

  function stroke(width = 3) {
    ctx.lineWidth = width + 3;
    ctx.strokeStyle = shadow;
    ctx.stroke();
    ctx.lineWidth = width;
    ctx.strokeStyle = gold;
    ctx.stroke();
    ctx.lineWidth = Math.max(1, width * .28);
    ctx.strokeStyle = edge;
    ctx.stroke();
  }

  function scroll() {
    ctx.beginPath();
    ctx.moveTo(11, 12);
    ctx.bezierCurveTo(34, 46, 67, 49, 96, 25);
    ctx.bezierCurveTo(131, -4, 151, 2, 158, 19);
    ctx.bezierCurveTo(168, 44, 131, 55, 127, 34);
    ctx.bezierCurveTo(124, 24, 135, 18, 142, 26);
    stroke(4.2);
    ctx.beginPath();
    ctx.moveTo(48, 37);
    ctx.bezierCurveTo(71, 48, 91, 43, 106, 32);
    ctx.bezierCurveTo(106, 57, 72, 65, 48, 37);
    ctx.moveTo(87, 31);
    ctx.bezierCurveTo(90, 10, 104, -2, 121, -2);
    ctx.bezierCurveTo(120, 10, 108, 24, 87, 31);
    stroke(2.1);
  }

  function medallion(y: number, sx: number, sy: number) {
    ctx.save();
    ctx.translate(256, y);
    ctx.scale(sx, sy);
    for (const x of [-1, 1]) for (const v of [-1, 1]) {
      ctx.save();
      ctx.scale(x, v);
      scroll();
      ctx.restore();
    }
    for (const [w, h] of [[58, 43], [47, 32]]) {
      ctx.beginPath();
      ctx.ellipse(0, 0, w, h, 0, 0, TAU);
      stroke(3.4);
    }
    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.rotate(i * TAU / 8);
      ctx.beginPath();
      ctx.ellipse(15, 0, 13, 4.4, 0, 0, TAU);
      ctx.fillStyle = gold;
      ctx.fill();
      ctx.lineWidth = 1.15;
      ctx.strokeStyle = edge;
      ctx.stroke();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, TAU);
    ctx.fillStyle = edge;
    ctx.fill();
    ctx.restore();
  }

  if (frieze) {
    medallion(64, 1.47, .83);
    for (const y of [9, 119]) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      stroke(4);
    }
    ctx.fillStyle = gold;
    for (let x = 8; x < 512; x += 16) for (const y of [20, 108]) {
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, TAU);
      ctx.fill();
    }
  } else {
    medallion(145, 1.30, 1.20);
    medallion(377, .95, .86);
    medallion(605, .67, .63);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(256 + side * 215, 0);
      ctx.bezierCurveTo(256 + side * 190, 288, 256 + side * 234, 534, 256 + side * 248, 768);
      stroke(4);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.anisotropy = 8;
  if (frieze) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.repeat.x = 16;
  }
  return texture;
}

export function coutureMaps(finish: Finish) {
  const frieze = finish === 'ivory';
  return {
    map: makeMap(finish, 'color', frieze),
    bumpMap: makeMap(finish, 'relief', frieze),
    roughnessMap: makeMap(finish, 'roughness', frieze),
    bumpScale: frieze ? .032 : .021
  };
}
