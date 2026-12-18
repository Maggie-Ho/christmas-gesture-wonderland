import * as THREE from 'three';
import { portals } from '../scenes/SceneRegistry';
import { TAU } from './visualMath';

const ivory = '#fff2d2';
const gilt = '#e4ba74';

const artworkCache = new Map<number, HTMLImageElement>();
const artworkListeners = new Map<number, Array<(img: HTMLImageElement) => void>>();

function getCardImageUrl(index: number): string {
  const base = typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL ? import.meta.env.BASE_URL : '/';
  const num = String((index % portals.length) + 1).padStart(2, '0');
  return `${base}assets/cards/card-${num}.webp`;
}

function loadCardImage(index: number, onReady: (img: HTMLImageElement) => void) {
  const safeIndex = ((index % portals.length) + portals.length) % portals.length;
  const cached = artworkCache.get(safeIndex);
  if (cached) {
    onReady(cached);
    return;
  }
  const existingQueue = artworkListeners.get(safeIndex);
  if (existingQueue) {
    existingQueue.push(onReady);
    return;
  }
  artworkListeners.set(safeIndex, [onReady]);
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    artworkCache.set(safeIndex, img);
    const callbacks = artworkListeners.get(safeIndex) ?? [];
    artworkListeners.delete(safeIndex);
    for (const cb of callbacks) cb(img);
  };
  img.onerror = () => {
    artworkListeners.delete(safeIndex);
  };
  img.src = getCardImageUrl(safeIndex);
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string, rays = 4) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < rays * 2; i++) {
    const a = (i * Math.PI) / rays - Math.PI / 2;
    const r = i % 2 ? radius * 0.2 : radius;
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
}

function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.stroke();
}

function goldGradient(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) {
  const gradient = ctx.createLinearGradient(x0, y0, x1, y1);
  gradient.addColorStop(0, '#966031');
  gradient.addColorStop(0.28, '#f8d58f');
  gradient.addColorStop(0.48, '#fff5cc');
  gradient.addColorStop(0.72, '#bc7f44');
  gradient.addColorStop(1, '#ecc688');
  return gradient;
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  biasY = 0.5
) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;
  const scale = Math.max(dw / iw, dh / ih);
  const sw = dw / scale;
  const sh = dh / scale;
  const sx = (iw - sw) * 0.5;
  const sy = (ih - sh) * biasY;
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function drawLuxuryHairlineBorder(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.strokeStyle = goldGradient(ctx, 30, 30, 738, 1090);
  ctx.lineWidth = 2.4;
  ctx.globalAlpha = 0.88;
  ctx.beginPath();
  ctx.roundRect(22, 22, 724, 1076, 30);
  ctx.stroke();

  ctx.lineWidth = 1.25;
  ctx.globalAlpha = 0.52;
  ctx.beginPath();
  ctx.roundRect(36, 36, 696, 1048, 22);
  ctx.stroke();

  // Delicate corner filigree accents
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.82;
  for (const [x, y, flipX, flipY] of [
    [48, 48, 1, 1],
    [720, 48, -1, 1],
    [48, 1072, 1, -1],
    [720, 1072, -1, -1]
  ]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(flipX, flipY);
    ctx.beginPath();
    ctx.moveTo(0, 62);
    ctx.bezierCurveTo(3, 25, 25, 3, 62, 0);
    ctx.stroke();
    star(ctx, 10, 10, 7, ivory);
    ctx.restore();
  }
  ctx.restore();
}

function drawFrontCard(ctx: CanvasRenderingContext2D, index: number, artwork: HTMLImageElement | null) {
  const portal = portals[index];
  ctx.clearRect(0, 0, 768, 1120);

  if (artwork) {
    drawImageCover(ctx, artwork, 0, 0, 768, 1120, 0.45);
  } else {
    const body = ctx.createLinearGradient(0, 0, 768, 1120);
    body.addColorStop(0, portal.ink);
    body.addColorStop(0.48, portal.paper);
    body.addColorStop(1, portal.ink);
    ctx.fillStyle = body;
    ctx.fillRect(0, 0, 768, 1120);
  }

  // Top & bottom atmospheric velvet vignettes so typography shines cleanly without a box
  const topFade = ctx.createLinearGradient(0, 0, 0, 225);
  topFade.addColorStop(0, `${portal.ink}e8`);
  topFade.addColorStop(0.55, `${portal.ink}88`);
  topFade.addColorStop(1, `${portal.ink}00`);
  ctx.fillStyle = topFade;
  ctx.fillRect(0, 0, 768, 225);

  const bottomFade = ctx.createLinearGradient(0, 700, 0, 1120);
  bottomFade.addColorStop(0, `${portal.ink}00`);
  bottomFade.addColorStop(0.45, `${portal.ink}b8`);
  bottomFade.addColorStop(1, `${portal.ink}f6`);
  ctx.fillStyle = bottomFade;
  ctx.fillRect(0, 700, 768, 420);

  drawLuxuryHairlineBorder(ctx);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(4, 6, 16, 0.85)';
  ctx.shadowBlur = 16;

  // Top Roman numeral with subtle flanking stars
  ctx.fillStyle = ivory;
  ctx.font = '52px Georgia, serif';
  ctx.fillText(portal.numeral, 384, 118);
  star(ctx, 316, 102, 7, gilt);
  star(ctx, 452, 102, 7, gilt);

  // Bottom title & English subtitle
  ctx.fillStyle = ivory;
  ctx.font = '600 56px "Songti SC", "Noto Serif CJK SC", SimSun, serif';
  ctx.fillText(portal.title, 384, 946, 630);

  ctx.fillStyle = '#f2d39c';
  ctx.font = 'italic 30px Georgia, serif';
  ctx.fillText(portal.english, 384, 1002);

  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#f0cc8b90';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(256, 1036);
  ctx.lineTo(512, 1036);
  ctx.stroke();
  star(ctx, 384, 1036, 9.5, ivory);
  ctx.restore();
}

function drawBackCard(ctx: CanvasRenderingContext2D, index: number) {
  const portal = portals[index];
  const body = ctx.createLinearGradient(0, 0, 768, 1120);
  body.addColorStop(0, portal.ink);
  body.addColorStop(0.46, portal.paper);
  body.addColorStop(1, portal.ink);
  ctx.fillStyle = body;
  ctx.fillRect(0, 0, 768, 1120);
  drawLuxuryHairlineBorder(ctx);

  ctx.textAlign = 'center';
  ctx.strokeStyle = '#eac283a0';
  ctx.lineWidth = 2;
  for (const radius of [180, 203, 222]) ellipse(ctx, 384, 553, radius, radius);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    star(ctx, 384 + Math.cos(a) * 203, 553 + Math.sin(a) * 203, i % 6 ? 7 : 17, gilt);
  }
  star(ctx, 384, 553, 148, '#efc67b45', 8);
  ctx.fillStyle = ivory;
  ctx.font = 'italic 114px Georgia, serif';
  ctx.fillText('C', 381, 586);
  ctx.font = '23px Georgia, serif';
  ctx.fillText('CHRISTMAS  PORTAL', 384, 846);
}

export function drawFestiveArtwork(
  ctx: CanvasRenderingContext2D,
  index: number,
  width: number,
  height: number,
  onAsyncUpdate?: () => void
) {
  const safeIndex = ((index % portals.length) + portals.length) % portals.length;
  const portal = portals[safeIndex];
  const cached = artworkCache.get(safeIndex);

  const renderToTarget = (img: HTMLImageElement | null) => {
    ctx.save();
    if (img) {
      drawImageCover(ctx, img, 0, 0, width, height, 0.42);
      const edge = ctx.createRadialGradient(
        width * 0.5,
        height * 0.46,
        width * 0.25,
        width * 0.5,
        height * 0.5,
        width * 0.72
      );
      edge.addColorStop(0, 'rgba(6, 10, 20, 0)');
      edge.addColorStop(1, 'rgba(6, 10, 20, 0.35)');
      ctx.fillStyle = edge;
      ctx.fillRect(0, 0, width, height);
    } else {
      const bg = ctx.createRadialGradient(width / 2, height * 0.45, 20, width / 2, height / 2, width * 0.7);
      bg.addColorStop(0, portal.paper);
      bg.addColorStop(1, portal.ink);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);
      star(ctx, width / 2, height / 2, Math.min(width, height) * 0.16, ivory, 8);
    }
    ctx.restore();
  };

  renderToTarget(cached ?? null);
  if (!cached) {
    loadCardImage(safeIndex, img => {
      renderToTarget(img);
      onAsyncUpdate?.();
    });
  }
}

export function makeCardTexture(index: number, back = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 1120;
  const ctx = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  if (back) {
    drawBackCard(ctx, index);
    texture.needsUpdate = true;
    return texture;
  }

  drawFrontCard(ctx, index, artworkCache.get(index) ?? null);
  texture.needsUpdate = true;

  if (!artworkCache.has(index)) {
    loadCardImage(index, img => {
      drawFrontCard(ctx, index, img);
      texture.needsUpdate = true;
    });
  }

  return texture;
}

export function preloadCardArtworks(): Promise<void> {
  return Promise.all(
    portals.map((_, index) => new Promise<void>(resolve => {
      if (artworkCache.has(index)) {
        resolve();
        return;
      }
      loadCardImage(index, () => resolve());
      window.setTimeout(resolve, 4000);
    }))
  ).then(() => undefined);
}
