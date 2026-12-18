import type { HandFrameData, Point3 } from './types';

type CameraStatus = 'off' | 'starting' | 'active' | 'error';
type WorkerReply = { type: 'ready' } | { type: 'result'; landmarks: Point3[][] } | { type: 'error'; message: string };

const bones = [
  [0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9],
  [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17],
  [17, 18], [18, 19], [19, 20], [17, 0]
];

export class HandTracker {
  private readonly video = document.createElement('video');
  private worker: Worker | null = null;
  private stream: MediaStream | null = null;
  private frame = 0;
  private timer = 0;
  private lastFrame = -Infinity;
  private lastVideoTime = -1;
  private busy = false;
  private ready = false;
  private generation = 0;
  private status: CameraStatus = 'off';
  private landmarks: Point3[][] = [];

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly onFrame: (frame: HandFrameData) => void,
    private readonly onStatus: (status: CameraStatus, message?: string) => void
  ) {
    this.video.muted = true;
    this.video.playsInline = true;
    this.video.autoplay = true;
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  toggle() {
    if (this.status === 'active' || this.status === 'starting') this.stop();
    else void this.start();
  }

  async start() {
    if (this.status === 'active' || this.status === 'starting') return;
    if (!navigator.mediaDevices?.getUserMedia || typeof createImageBitmap === 'undefined') {
      this.fail('当前浏览器无法访问摄像头，可以继续使用鼠标或触屏。');
      return;
    }
    const generation = ++this.generation;
    this.setStatus('starting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30, max: 30 } }
      });
      if (generation !== this.generation) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      this.stream = stream;
      for (const track of stream.getVideoTracks()) {
        track.addEventListener('ended', () => {
          if (generation === this.generation) this.fail('摄像头已断开，可以继续使用鼠标或触屏。');
        }, { once: true });
      }
      this.video.srcObject = stream;
      await this.video.play();
      if (generation !== this.generation) return;

      const worker = new Worker(`${import.meta.env.BASE_URL}vendor/tracker.worker.js`, { type: 'module' });
      this.worker = worker;
      worker.onmessage = (event: MessageEvent<WorkerReply>) => {
        if (generation !== this.generation) return;
        clearTimeout(this.timer);
        const reply = event.data;
        if (reply.type === 'ready') {
          this.ready = true;
          this.setStatus('active');
        } else if (reply.type === 'result') {
          this.busy = false;
          this.landmarks = reply.landmarks;
          this.onFrame({ landmarks: this.landmarks, timestamp: performance.now() });
          this.paint();
        } else {
          console.warn('MediaPipe hand tracker:', reply.message);
          this.fail('手势识别暂时无法启动，可以继续使用鼠标或触屏。');
        }
      };
      worker.onerror = () => {
        if (generation === this.generation) this.fail('手势识别暂时无法启动，可以继续使用鼠标或触屏。');
      };
      worker.postMessage({ type: 'init' });
      this.timer = window.setTimeout(() => this.fail('手势识别加载超时，可以继续使用鼠标或触屏。'), 20_000);
      this.frame = requestAnimationFrame(this.capture);
    } catch (error) {
      if (generation !== this.generation) return;
      const name = error instanceof Error ? error.name : '';
      const message = name === 'NotAllowedError' || name === 'SecurityError'
        ? '摄像头权限未开启，可以继续使用鼠标或触屏。'
        : name === 'NotFoundError'
          ? '没有找到摄像头，可以继续使用鼠标或触屏。'
          : '无法启动摄像头，请检查设备是否被占用。';
      this.fail(message);
    }
  }

  private readonly capture = (now: number) => {
    if (!this.worker) return;
    this.frame = requestAnimationFrame(this.capture);
    if (!this.ready || this.busy || now - this.lastFrame < 1000 / 30
      || this.video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || this.video.currentTime === this.lastVideoTime) return;
    this.lastFrame = now;
    this.lastVideoTime = this.video.currentTime;
    this.busy = true;
    const generation = this.generation;
    void createImageBitmap(this.video).then(bitmap => {
      if (generation !== this.generation || !this.worker) {
        bitmap.close();
        return;
      }
      try {
        this.worker.postMessage({ type: 'frame', frame: bitmap, timestamp: now }, [bitmap]);
        this.timer = window.setTimeout(() => this.fail('手势识别已超时，可以继续使用鼠标或触屏。'), 5000);
      } catch {
        bitmap.close();
        this.fail('摄像头画面无法传输，可以继续使用鼠标或触屏。');
      }
    }).catch(() => {
      if (generation === this.generation) this.busy = false;
    });
  };

  private paint() {
    if (this.canvas.hidden || !this.video.videoWidth) return;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;
    const { width, height } = this.canvas;
    const scale = Math.max(width / this.video.videoWidth, height / this.video.videoHeight);
    const w = this.video.videoWidth * scale;
    const h = this.video.videoHeight * scale;
    const x = (width - w) / 2;
    const y = (height - h) / 2;
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
    ctx.globalAlpha = 0.68;
    ctx.drawImage(this.video, x, y, w, h);
    ctx.globalAlpha = 1;
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = '#f7d89b';
    ctx.fillStyle = '#ffeac0';
    ctx.shadowColor = '#fbd48d';
    ctx.shadowBlur = 6;
    for (const hand of this.landmarks) {
      if (hand.length < 21) continue;
      ctx.beginPath();
      for (const [a, b] of bones) {
        ctx.moveTo(x + hand[a].x * w, y + hand[a].y * h);
        ctx.lineTo(x + hand[b].x * w, y + hand[b].y * h);
      }
      ctx.stroke();
      for (const [i, point] of hand.entries()) {
        ctx.beginPath();
        ctx.arc(x + point.x * w, y + point.y * h, i === 8 ? 4 : 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private readonly onVisibility = () => { if (document.hidden) this.stop(); };

  private setStatus(status: CameraStatus, message?: string) {
    this.status = status;
    this.onStatus(status, message);
  }

  private fail(message: string) {
    this.stop();
    this.setStatus('error', message);
  }

  stop() {
    this.generation++;
    cancelAnimationFrame(this.frame);
    clearTimeout(this.timer);
    this.worker?.terminate();
    this.worker = null;
    this.video.pause();
    this.stream?.getTracks().forEach(track => track.stop());
    this.stream = null;
    this.video.srcObject = null;
    this.ready = this.busy = false;
    this.lastFrame = -Infinity;
    this.lastVideoTime = -1;
    this.landmarks = [];
    this.canvas.getContext('2d')?.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.onFrame({ landmarks: [] });
    this.setStatus('off');
  }

  dispose() {
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.stop();
  }
}
