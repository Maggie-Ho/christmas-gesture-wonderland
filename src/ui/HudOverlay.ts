import type { StateMachineOutput } from '../core/AppStateMachine';
import type { GestureType } from '../gesture/types';
import { portals } from '../scenes/SceneRegistry';

const labels: Record<GestureType, string> = {
  NONE: '星环', OPEN_PALM: '张手转环', POINT: '食指选卡', PINCH: '捏合进入', FIST: '星环'
};

interface HudActions {
  start: (camera: boolean) => void;
  camera: () => void;
  postcard: () => void;
  photos: () => void;
  mute: () => boolean;
  exit: () => void;
  editZoomedPhoto: () => void;
  navigate: (direction: number) => void;
  select: () => void;
}

export class HudOverlay {
  readonly preview: HTMLCanvasElement;
  readonly intro: HTMLDialogElement;
  private readonly layer = document.createElement('div');
  private readonly status: HTMLElement;
  private readonly camera: HTMLButtonElement;
  private readonly photos: HTMLButtonElement;
  private readonly photosLabel: HTMLElement;
  private readonly mute: HTMLButtonElement;
  private readonly back: HTMLButtonElement;
  private readonly watermark: HTMLElement;
  private readonly notice: HTMLElement;
  private readonly postcardToast: HTMLElement;
  private readonly shutterFlash: HTMLElement;
  private readonly observer: HTMLElement;
  private readonly previewGesture: HTMLElement;
  private readonly controls: HTMLElement;
  private readonly hub: HTMLElement;
  private readonly zoomBar: HTMLElement;
  private readonly navIndex: HTMLElement;
  private readonly navTitle: HTMLElement;
  private readonly navCaption: HTMLElement;
  private readonly previewToggle: HTMLButtonElement;
  private cameraNoticeTimer = 0;
  private postcardTimer = 0;
  private lastIndex: number | null = null;
  private zoomedSlot: number | null = null;

  constructor(parent: HTMLElement, actions: HudActions) {
    this.layer.className = 'hud';
    this.layer.innerHTML = `
      <header class="hud-header">
        <div class="wordmark"><span class="tiny-star" aria-hidden="true"></span><span>星环圣诞<small>CHRISTMAS PORTAL</small></span></div>
        <button type="button" class="back glass" hidden>← 返回星环</button>
        <div class="utility">
          <button type="button" class="icon-button photos glass" aria-label="我的圣诞照片墙" title="我的圣诞照片墙" hidden><span class="icon-photos" aria-hidden="true"></span><span class="photos-label">照片墙</span></button>
          <button type="button" class="icon-button camera glass" aria-label="开启摄像头" aria-pressed="false" data-hand="false"><span class="icon-camera" aria-hidden="true"></span></button>
          <button type="button" class="icon-button postcard glass" aria-label="保存当前画面" title="保存当前画面 (P)" aria-keyshortcuts="P"><span class="icon-postcard" aria-hidden="true"></span></button>
          <button type="button" class="icon-button sound glass" aria-label="静音" aria-pressed="false"><span class="icon-sound" aria-hidden="true"><i></i><i></i><i></i><i></i></span></button>
        </div>
      </header>
      <div class="scene-mark" hidden><span></span><strong></strong><em></em></div>
      <div class="zoom-bar" hidden>
        <button type="button" class="zoom-edit glass">编辑 / 换照片</button>
        <span class="zoom-hint">✊ 握拳或点空白返回星河</span>
      </div>
      <div class="hub-hud" hidden>
        <div class="hub-control glass">
          <button type="button" class="step prev" aria-label="上一张卡片">‹</button>
          <button type="button" class="portal-select"><small></small><strong></strong></button>
          <button type="button" class="step next" aria-label="下一张卡片">›</button>
        </div>
        <div class="hub-caption"><span aria-hidden="true"></span><span></span></div>
      </div>
      <aside class="observer glass" aria-label="手势预览" hidden>
        <button type="button" class="preview-toggle" aria-expanded="true"><span><i></i><span class="preview-gesture">等待伸手</span></span><span class="preview-symbol" aria-hidden="true">−</span></button>
        <canvas width="288" height="216" aria-label="镜像摄像头手部骨架"></canvas>
      </aside>
      <p class="camera-notice glass" role="status" hidden></p>
      <p class="postcard-toast glass" role="status"></p>
      <div class="shutter-flash" aria-hidden="true"></div>
      <dialog class="intro" aria-labelledby="intro-title">
        <div class="intro-inner">
          <div class="intro-emblem" aria-hidden="true"><i></i><i></i><span>✦</span><b></b></div>
          <p class="intro-english">Christmas Portal</p>
          <h1 id="intro-title">星环圣诞</h1>
          <div class="intro-rule" aria-hidden="true"><span></span>✧<span></span></div>
          <p class="intro-description">拨动星环，开启六扇冬夜之门。</p>
          <div class="intro-actions">
            <button type="button" class="start-camera"><span aria-hidden="true">✧</span> 开启手势魔法</button>
            <button type="button" class="start-pointer">直接鼠标体验 <span aria-hidden="true">→</span></button>
          </div>
          <ul class="gesture-pills" aria-label="四种手势">
            <li>✋ 张手转环</li><li>☝️ 停留进卡</li><li>👌 捏合互动</li><li>✊ 握拳返回</li>
          </ul>
          <p class="privacy">摄像头画面仅在本机处理</p>
        </div>
      </dialog>`;
    parent.append(this.layer);
    const find = <T extends HTMLElement>(selector: string) => this.layer.querySelector<T>(selector)!;
    this.intro = find('.intro');
    this.controls = find('.utility');
    this.photos = find('.photos');
    this.photosLabel = find('.photos-label');
    this.camera = find('.camera');
    this.mute = find('.sound');
    this.back = find('.back');
    this.status = find('.wordmark');
    this.watermark = find('.scene-mark');
    this.notice = find('.camera-notice');
    this.postcardToast = find('.postcard-toast');
    this.shutterFlash = find('.shutter-flash');
    this.observer = find('.observer');
    this.previewGesture = find('.preview-gesture');
    this.preview = find('.observer canvas');
    this.previewToggle = find('.preview-toggle');
    this.hub = find('.hub-hud');
    this.zoomBar = find('.zoom-bar');
    this.navIndex = find('.portal-select small');
    this.navTitle = find('.portal-select strong');
    this.navCaption = find('.hub-caption span:last-child');

    find<HTMLButtonElement>('.start-camera').onclick = () => actions.start(true);
    find<HTMLButtonElement>('.start-pointer').onclick = () => actions.start(false);
    find<HTMLButtonElement>('.prev').onclick = () => actions.navigate(-1);
    find<HTMLButtonElement>('.next').onclick = () => actions.navigate(1);
    find<HTMLButtonElement>('.portal-select').onclick = actions.select;
    this.intro.addEventListener('cancel', event => { event.preventDefault(); actions.start(false); });
    this.photos.onclick = actions.photos;
    this.camera.onclick = actions.camera;
    find<HTMLButtonElement>('.postcard').onclick = actions.postcard;
    this.mute.onclick = () => {
      const muted = actions.mute();
      this.mute.setAttribute('aria-pressed', String(muted));
      this.mute.setAttribute('aria-label', muted ? '开启声音' : '静音');
      this.mute.title = muted ? '开启声音' : '静音';
    };
    this.back.onclick = actions.exit;
    find<HTMLButtonElement>('.zoom-edit').onclick = actions.editZoomedPhoto;
    this.previewToggle.onclick = () => {
      this.preview.hidden = !this.preview.hidden;
      this.previewToggle.setAttribute('aria-expanded', String(!this.preview.hidden));
      find('.preview-symbol').textContent = this.preview.hidden ? '+' : '−';
    };
    this.camera.title = '开启摄像头';
    this.mute.title = '静音';
    this.controls.hidden = true;
    this.intro.showModal();
  }

  dismissIntro() { if (this.intro.open) this.intro.close(); }

  setBackLabel(label: string | null) {
    this.back.textContent = label || '← 返回星环';
  }

  setZoomedSlot(slotIndex: number | null) {
    this.zoomedSlot = slotIndex;
    this.zoomBar.hidden = slotIndex === null;
  }

  setCamera(status: 'off' | 'starting' | 'active' | 'error', message?: string) {
    this.observer.hidden = status !== 'active';
    this.camera.dataset.state = status;
    const enabled = status === 'active' || status === 'starting';
    this.camera.setAttribute('aria-pressed', String(enabled));
    this.camera.title = status === 'starting' ? '取消摄像头启动' : enabled ? '关闭摄像头' : '开启摄像头';
    this.camera.setAttribute('aria-label', this.camera.title);
    clearTimeout(this.cameraNoticeTimer);
    this.notice.hidden = !message && status !== 'starting';
    this.notice.textContent = message ?? '正在开启手势识别…';
    if (message) this.cameraNoticeTimer = window.setTimeout(() => { this.notice.hidden = true; }, 5500);
  }

  setPhotoCount(count: number) {
    this.photos.dataset.hasPhotos = String(count > 0);
    this.photosLabel.textContent = count > 0 ? `照片墙 · ${count}/12` : '照片墙';
    this.photos.title = count > 0 ? `我的圣诞照片墙 (${count}/12)` : '我的圣诞照片墙';
  }

  showPostcardResult(saved: boolean) {
    if (!this.layer.isConnected) return;
    clearTimeout(this.postcardTimer);
    if (saved) {
      this.shutterFlash.classList.remove('is-flashing');
      void this.shutterFlash.offsetWidth;
      this.shutterFlash.classList.add('is-flashing');
    }
    this.postcardToast.textContent = saved ? '已保存高清画面' : '无法保存当前画面';
    this.postcardTimer = window.setTimeout(() => { this.postcardToast.textContent = ''; }, 2400);
  }

  update(
    started: boolean, frame: StateMachineOutput, front: number, sceneTime: number,
    handCount: number, bothOpenPalm = false, sceneDwellProgress = 0
  ) {
    if (frame.justExitedPortal) {
      this.setBackLabel(null);
      this.setZoomedSlot(null);
    }
    const inHub = frame.state.startsWith('HUB');
    const active = frame.state === 'SCENE_ACTIVE';
    if (!active || frame.activeSceneIndex !== 0) {
      if (this.zoomedSlot !== null) this.setZoomedSlot(null);
    }
    const holdingExit = frame.exitHoldProgress > 0;
    const travelling = frame.state === 'PORTAL_ENTERING' || frame.state === 'PORTAL_EXITING';
    this.status.hidden = started && !inHub;
    this.controls.hidden = !started;
    this.photos.hidden = !(active && frame.activeSceneIndex === 0);
    this.back.hidden = !active && !holdingExit;
    this.back.classList.toggle('is-holding', holdingExit);
    this.back.style.setProperty('--exit-progress', `${frame.exitHoldProgress * 100}%`);
    const handTracked = String(handCount > 0);
    if (this.camera.dataset.hand !== handTracked) this.camera.dataset.hand = handTracked;
    this.hub.hidden = !started || !inHub;
    this.watermark.hidden = !active || this.zoomedSlot !== null;
    const index = active || travelling ? frame.activeSceneIndex : frame.focusedCardIndex ?? front;
    if (index !== null && index !== this.lastIndex) {
      const portal = portals[index];
      this.navIndex.textContent = `${portal.numeral} / Ⅵ`;
      this.navTitle.textContent = portal.title;
      this.watermark.children[0].textContent = portal.numeral;
      this.watermark.children[1].textContent = portal.title;
      this.watermark.children[2].textContent = portal.english;
      this.lastIndex = index;
    }
    const caption = frame.debouncedGesture === 'NONE'
      ? frame.state === 'HUB_ORBITING' ? '星环转动中' : frame.focusedCardIndex !== null ? '已选中' : labels.NONE
      : inHub && frame.debouncedGesture === 'POINT'
        ? frame.focusedCardIndex !== null ? '保持食指进入 · 或捏合确认' : '食指指向卡片'
        : bothOpenPalm && inHub ? '🙌 双手加速' : labels[frame.debouncedGesture];
    if (this.navCaption.textContent !== caption) this.navCaption.textContent = caption;

    let badge = '等待伸手';
    let turbo = false;
    if (handCount > 0) {
      if (frame.debouncedGesture === 'OPEN_PALM') {
        badge = inHub ? (bothOpenPalm ? '🙌 双手加速' : '✋ 旋转中') : '✋ 星河切换';
        turbo = inHub && bothOpenPalm;
      } else if (frame.debouncedGesture === 'POINT') {
        if (active && frame.activeSceneIndex === 0) {
          badge = sceneDwellProgress > 0.05 ? '☝️ 放大中…' : '☝️ 选照片';
        } else {
          badge = inHub && frame.dwellProgress > 0.05 ? '☝️ 进入中…' : '☝️ 选卡';
        }
      } else if (frame.debouncedGesture === 'PINCH') {
        badge = '👌 捏合';
      } else if (frame.debouncedGesture === 'FIST') {
        badge = active ? '✊ 返回中…' : '✊ 握拳';
      } else {
        badge = '已识别手部';
      }
    }
    if (this.previewGesture.textContent !== badge) this.previewGesture.textContent = badge;
    this.observer.classList.toggle('is-turbo', turbo);

    if (active) {
      this.watermark.style.opacity = String(0.26 + 0.64 * Math.max(0, Math.min(1, (5.65 - sceneTime) / 1.15)));
    }
  }

  dispose() {
    clearTimeout(this.cameraNoticeTimer);
    clearTimeout(this.postcardTimer);
    this.intro.close();
    this.layer.remove();
  }
}
