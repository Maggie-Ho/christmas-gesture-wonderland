import { SLOT_COUNT, type PhotoSlotData, type PhotoStore } from '../core/PhotoStore';
import { drawFestiveArtwork } from '../world/CardTextureFactory';

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  focalY: number
) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;
  const scale = Math.max(dw / iw, dh / ih);
  const sw = dw / scale;
  const sh = dh / scale;
  const sx = (iw - sw) * 0.5;
  const sy = (ih - sh) * Math.max(0, Math.min(1, focalY));
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines = 3): string[] {
  const lines: string[] = [];
  let line = '';
  for (const ch of text) {
    if (ch === '\n') {
      lines.push(line);
      line = '';
      if (lines.length >= maxLines) break;
      continue;
    }
    const candidate = line + ch;
    if (line && ctx.measureText(candidate).width > maxWidth) {
      lines.push(line);
      line = ch;
      if (lines.length >= maxLines) break;
    } else {
      line = candidate;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  return lines;
}

export class PhotoModal {
  readonly dialog = document.createElement('dialog');
  readonly managerDialog = document.createElement('dialog');
  private readonly canvas: HTMLCanvasElement;
  private readonly photo: HTMLImageElement;
  private readonly titleInput: HTMLInputElement;
  private readonly messageInput: HTMLTextAreaElement;
  private readonly file: HTMLInputElement;
  private readonly batchFile: HTMLInputElement;
  private readonly error: HTMLElement;
  private readonly focalButtons: HTMLButtonElement[];
  private readonly resetBtn: HTMLButtonElement;
  private readonly managerBtn: HTMLButtonElement;
  private readonly managerCount: HTMLElement;
  private readonly managerGrid: HTMLElement;
  private readonly managerClearAll: HTMLButtonElement;
  private readonly managerStatus: HTMLElement;
  private readonly unsubscribe: () => void;
  private index: number | null = null;
  private metaTimer = 0;

  constructor(
    parent: HTMLElement,
    private readonly store: PhotoStore,
    onEscape: () => void,
    private readonly onClose?: () => void
  ) {
    this.dialog.className = 'blessing';
    this.dialog.setAttribute('aria-labelledby', 'blessing-title');
    this.dialog.innerHTML = `
      <article class="polaroid">
        <button type="button" class="photo-close" aria-label="关闭祝福卡">×</button>
        <div class="photo-frame">
          <canvas width="620" height="570" aria-label="金色圣诞插画"></canvas>
          <img alt="我的节日照片" hidden>
        </div>
        <div class="polaroid-meta">
          <input id="blessing-title" class="blessing-title-input" type="text" maxlength="28" aria-label="拍立得标题" placeholder="Merry Christmas" />
          <textarea class="blessing-message-input" rows="2" maxlength="80" aria-label="祝福语" placeholder="写下一句冬日祝福…"></textarea>
        </div>
        <div class="focal-bar" role="group" aria-label="照片构图位置">
          <span>构图</span>
          <button type="button" data-focal="0.2">偏上</button>
          <button type="button" data-focal="0.5">居中</button>
          <button type="button" data-focal="0.8">偏下</button>
        </div>
        <div class="polaroid-actions">
          <label class="polaroid-btn primary"><span>替换照片</span><input type="file" accept="image/*" /></label>
          <button type="button" class="polaroid-btn save-polaroid">保存拍立得</button>
          <button type="button" class="polaroid-btn open-manager">批量管理</button>
          <button type="button" class="polaroid-btn ghost reset-slot" hidden>恢复默认</button>
        </div>
        <p class="photo-error" role="status" hidden>这张照片无法打开，请选择另一张图片。</p>
      </article>`;

    this.managerDialog.className = 'photo-manager glass';
    this.managerDialog.setAttribute('aria-labelledby', 'manager-title');
    this.managerDialog.innerHTML = `
      <div class="manager-inner">
        <header class="manager-head">
          <div>
            <h2 id="manager-title">我的圣诞照片墙</h2>
            <p class="manager-sub">已添加 <strong class="manager-count">0</strong> / ${SLOT_COUNT} 张 · 展开星河后 12 张拍立得将漂浮绽放，食指指选即可放大</p>
          </div>
          <button type="button" class="photo-close manager-close" aria-label="关闭照片墙">×</button>
        </header>
        <label class="manager-dropzone">
          <input type="file" multiple accept="image/*" />
          <span class="dropzone-plus" aria-hidden="true">＋</span>
          <strong>批量选择或拖入照片</strong>
          <small>支持一次选 1–12 张，自动压缩并保存在本机浏览器，刷新不丢失</small>
        </label>
        <p class="manager-status" role="status" hidden></p>
        <div class="manager-grid"></div>
        <footer class="manager-foot">
          <span>点任意格子可替换照片或编辑祝福语</span>
          <button type="button" class="polaroid-btn ghost manager-clear-all" hidden>清空全部</button>
        </footer>
      </div>`;

    parent.append(this.dialog, this.managerDialog);

    this.canvas = this.dialog.querySelector('canvas')!;
    this.photo = this.dialog.querySelector('img')!;
    this.titleInput = this.dialog.querySelector('.blessing-title-input')!;
    this.messageInput = this.dialog.querySelector('.blessing-message-input')!;
    this.file = this.dialog.querySelector('.polaroid-actions input')!;
    this.error = this.dialog.querySelector('.photo-error')!;
    this.focalButtons = Array.from(this.dialog.querySelectorAll<HTMLButtonElement>('.focal-bar button'));
    this.resetBtn = this.dialog.querySelector('.reset-slot')!;
    this.managerBtn = this.dialog.querySelector('.open-manager')!;

    this.batchFile = this.managerDialog.querySelector('.manager-dropzone input')!;
    this.managerCount = this.managerDialog.querySelector('.manager-count')!;
    this.managerGrid = this.managerDialog.querySelector('.manager-grid')!;
    this.managerClearAll = this.managerDialog.querySelector('.manager-clear-all')!;
    this.managerStatus = this.managerDialog.querySelector('.manager-status')!;

    this.dialog.querySelector<HTMLButtonElement>('.photo-close')!.onclick = () => this.close();
    this.dialog.addEventListener('click', event => { if (event.target === this.dialog) this.close(); });
    this.dialog.addEventListener('cancel', event => { event.preventDefault(); this.close(); onEscape(); });
    this.file.onchange = () => { void this.replacePhoto(); };
    this.dialog.querySelector<HTMLButtonElement>('.save-polaroid')!.onclick = () => { void this.exportPolaroidPng(); };
    this.managerBtn.onclick = () => {
      this.close(false);
      this.openManager();
    };
    this.resetBtn.onclick = () => { void this.resetCurrentSlot(); };

    for (const btn of this.focalButtons) {
      btn.onclick = () => {
        if (this.index === null) return;
        const focalY = Number(btn.dataset.focal);
        this.photo.style.objectPosition = `50% ${focalY * 100}%`;
        this.updateFocalButtons(focalY);
        void this.store.updateSlotMeta(this.index, { focalY });
      };
    }

    const scheduleMetaSave = () => {
      if (this.index === null) return;
      const slot = this.index;
      clearTimeout(this.metaTimer);
      this.metaTimer = window.setTimeout(() => {
        void this.store.updateSlotMeta(slot, {
          title: this.titleInput.value.trim() || 'Merry Christmas',
          message: this.messageInput.value.trim() || this.store.getSlot(slot).message
        });
      }, 220);
    };
    this.titleInput.addEventListener('input', scheduleMetaSave);
    this.messageInput.addEventListener('input', scheduleMetaSave);

    // Manager events
    this.managerDialog.querySelector<HTMLButtonElement>('.manager-close')!.onclick = () => this.closeManager();
    this.managerDialog.addEventListener('click', event => { if (event.target === this.managerDialog) this.closeManager(); });
    this.managerDialog.addEventListener('cancel', event => { event.preventDefault(); this.closeManager(); onEscape(); });
    this.batchFile.onchange = () => {
      const files = Array.from(this.batchFile.files ?? []);
      this.batchFile.value = '';
      void this.handleBatchFiles(files);
    };
    const dropzone = this.managerDialog.querySelector<HTMLElement>('.manager-dropzone')!;
    dropzone.addEventListener('dragover', event => {
      event.preventDefault();
      dropzone.classList.add('is-dragover');
    });
    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('is-dragover'));
    dropzone.addEventListener('drop', event => {
      event.preventDefault();
      dropzone.classList.remove('is-dragover');
      const files = Array.from(event.dataTransfer?.files ?? []);
      void this.handleBatchFiles(files);
    });
    this.managerClearAll.onclick = () => { void this.clearAll(); };

    this.unsubscribe = this.store.onChange(() => {
      if (this.dialog.open && this.index !== null) this.renderSingle(this.store.getSlot(this.index));
      if (this.managerDialog.open) this.renderManager();
    });
  }

  get isOpen(): boolean {
    return this.dialog.open || this.managerDialog.open;
  }

  private async handleBatchFiles(files: File[]) {
    if (!files.length) return;
    this.managerStatus.hidden = false;
    this.managerStatus.textContent = '正在压缩并保存照片…';
    const added = await this.store.setBatchUserPhotos(files);
    this.managerStatus.textContent = added > 0
      ? `已添加 ${added} 张照片，张开手掌（或按空格）展开星河即可欣赏 3D 照片墙`
      : '未能识别所选图片，请选择 JPG / PNG / WebP 格式。';
    window.setTimeout(() => { this.managerStatus.hidden = true; }, 3200);
  }

  private async clearAll() {
    await this.store.clearAllUserPhotos();
    this.managerStatus.hidden = false;
    this.managerStatus.textContent = '已清空本机上传的照片';
    window.setTimeout(() => { this.managerStatus.hidden = true; }, 2200);
  }

  private async replacePhoto() {
    const image = this.file.files?.[0];
    const index = this.index;
    if (!image || index === null) return;
    this.error.hidden = true;
    try {
      const slot = await this.store.setUserPhoto(index, image);
      if (this.index === index) this.renderSingle(slot);
    } catch {
      if (this.index === index) this.error.hidden = false;
    } finally {
      this.file.value = '';
    }
  }

  private async resetCurrentSlot() {
    if (this.index === null) return;
    const index = this.index;
    await this.store.clearSlot(index);
    if (this.index === index) this.renderSingle(this.store.getSlot(index));
  }

  private updateFocalButtons(focalY: number) {
    for (const btn of this.focalButtons) {
      const value = Number(btn.dataset.focal);
      btn.classList.toggle('is-active', Math.abs(value - focalY) < 0.08);
    }
  }

  private renderSingle(slot: PhotoSlotData) {
    const count = this.store.getCustomCount();
    this.managerBtn.textContent = count > 0 ? `批量管理 (${count}/${SLOT_COUNT})` : '批量管理';
    this.resetBtn.hidden = slot.source !== 'user' && !slot.hasCustomMeta;
    this.photo.style.objectPosition = `50% ${slot.focalY * 100}%`;
    this.updateFocalButtons(slot.focalY);

    if (slot.photoUrl) {
      this.photo.src = slot.photoUrl;
      this.photo.hidden = false;
      this.canvas.hidden = true;
    } else {
      this.photo.removeAttribute('src');
      this.photo.hidden = true;
      this.canvas.hidden = false;
      const ctx = this.canvas.getContext('2d')!;
      drawFestiveArtwork(ctx, slot.index, this.canvas.width, this.canvas.height);
    }

    if (document.activeElement !== this.titleInput) this.titleInput.value = slot.title;
    if (document.activeElement !== this.messageInput) this.messageInput.value = slot.message;
  }

  private renderManager() {
    const slots = this.store.getAllSlots();
    const count = this.store.getCustomCount();
    const hasUser = slots.some(s => s.source === 'user' || s.hasCustomMeta);
    this.managerCount.textContent = String(count);
    this.managerClearAll.hidden = !hasUser;
    this.managerGrid.innerHTML = '';

    for (const slot of slots) {
      const card = document.createElement('div');
      card.className = `manager-slot${slot.photoUrl ? ' has-photo' : ''}`;
      const num = String(slot.index + 1).padStart(2, '0');
      card.innerHTML = `
        <button type="button" class="slot-open" aria-label="编辑第 ${num} 张照片">
          <div class="slot-thumb">
            ${slot.photoUrl
              ? `<img src="${slot.photoUrl}" alt="第 ${num} 张照片" style="object-position:50% ${slot.focalY * 100}%">`
              : `<span class="slot-placeholder">✧</span>`}
            <span class="slot-index">${num}</span>
          </div>
          <span class="slot-label">${slot.photoUrl ? '点击编辑' : '添加照片'}</span>
        </button>
        ${slot.source === 'user' || slot.hasCustomMeta
          ? `<button type="button" class="slot-remove" aria-label="移除第 ${num} 张">×</button>`
          : ''}`;
      card.querySelector<HTMLButtonElement>('.slot-open')!.onclick = () => {
        this.closeManager(false);
        this.open(slot.index);
      };
      const removeBtn = card.querySelector<HTMLButtonElement>('.slot-remove');
      if (removeBtn) {
        removeBtn.onclick = event => {
          event.stopPropagation();
          void this.store.clearSlot(slot.index);
        };
      }
      this.managerGrid.append(card);
    }
  }

  private async exportPolaroidPng() {
    if (this.index === null) return;
    const slot = this.store.getSlot(this.index);
    const out = document.createElement('canvas');
    out.width = 900;
    out.height = 1120;
    const ctx = out.getContext('2d');
    if (!ctx) return;

    const paper = ctx.createLinearGradient(0, 0, out.width, out.height);
    paper.addColorStop(0, '#fff9eb');
    paper.addColorStop(1, '#f0dbb8');
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, out.width, out.height);

    const pad = 54;
    const imgW = out.width - pad * 2;
    const imgH = 740;
    ctx.save();
    ctx.beginPath();
    ctx.rect(pad, pad, imgW, imgH);
    ctx.clip();
    ctx.fillStyle = '#141e2e';
    ctx.fillRect(pad, pad, imgW, imgH);

    if (slot.photoUrl) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = slot.photoUrl;
      try {
        await img.decode();
        drawCoverImage(ctx, img, pad, pad, imgW, imgH, slot.focalY);
      } catch {
        ctx.drawImage(this.canvas, pad, pad, imgW, imgH);
      }
    } else {
      ctx.drawImage(this.canvas, pad, pad, imgW, imgH);
    }
    ctx.restore();

    ctx.strokeStyle = 'rgba(130, 96, 52, 0.25)';
    ctx.lineWidth = 2;
    ctx.strokeRect(pad, pad, imgW, imgH);

    ctx.fillStyle = '#402922';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = 'italic 68px "Baskerville", Georgia, serif';
    ctx.fillText(this.titleInput.value.trim() || slot.title, out.width / 2, pad + imgH + 46, imgW);

    ctx.fillStyle = '#5c4135';
    ctx.font = '28px "PingFang SC", "Noto Sans CJK SC", sans-serif';
    const lines = wrapTextLines(ctx, this.messageInput.value.trim() || slot.message, imgW - 40, 2);
    lines.forEach((line, i) => ctx.fillText(line, out.width / 2, pad + imgH + 148 + i * 44));

    ctx.fillStyle = '#9a7a56';
    ctx.font = '18px Georgia, serif';
    ctx.fillText(`CHRISTMAS PORTAL · ${String(slot.index + 1).padStart(2, '0')}`, out.width / 2, out.height - 46);

    const blob = await new Promise<Blob | null>(resolve => out.toBlob(resolve, 'image/png'));
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `christmas-polaroid-${String(slot.index + 1).padStart(2, '0')}.png`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  open(index: number) {
    if (this.managerDialog.open) this.managerDialog.close();
    this.index = index;
    this.error.hidden = true;
    this.file.value = '';
    this.renderSingle(this.store.getSlot(index));
    if (!this.dialog.open) this.dialog.showModal();
  }

  openManager() {
    if (this.dialog.open) this.close(false);
    this.managerStatus.hidden = true;
    this.renderManager();
    if (!this.managerDialog.open) this.managerDialog.showModal();
  }

  closeManager(restoreFocus = true) {
    if (this.managerDialog.open) this.managerDialog.close();
    if (restoreFocus) this.onClose?.();
  }

  setDemoPhoto(url?: string) {
    if (url) {
      this.photo.src = url;
      this.photo.hidden = false;
      this.canvas.hidden = true;
    } else if (this.index !== null) {
      this.renderSingle(this.store.getSlot(this.index));
    }
  }

  close(restoreFocus = true) {
    clearTimeout(this.metaTimer);
    if (this.dialog.open) this.dialog.close();
    this.index = null;
    if (restoreFocus) this.onClose?.();
  }

  dispose() {
    this.unsubscribe();
    clearTimeout(this.metaTimer);
    this.close(false);
    this.closeManager(false);
    this.dialog.remove();
    this.managerDialog.remove();
  }
}
