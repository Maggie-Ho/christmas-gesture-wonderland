import { drawFestiveArtwork } from '../world/CardTextureFactory';

const blessings = [
  '愿这个冬天，所有小小的愿望都闪闪发光。',
  '愿你所爱的人常在身边，所盼的事如期而至。',
  '愿雪落得轻一点，快乐停得久一点。',
  '愿今夜的星光，照亮你走向新年的路。',
  '愿漫长冬夜里，总有一扇窗为你亮着。',
  '愿你带着满口袋的星光，走向温暖的日子。'
];

export class PhotoModal {
  readonly dialog = document.createElement('dialog');
  private readonly canvas: HTMLCanvasElement;
  private readonly photo: HTMLImageElement;
  private readonly message: HTMLElement;
  private readonly file: HTMLInputElement;
  private readonly error: HTMLElement;
  private readonly photos = new Map<number, string>();
  private readonly pending = new Map<number, string>();
  private index: number | null = null;

  constructor(parent: HTMLElement, onEscape: () => void) {
    this.dialog.className = 'blessing';
    this.dialog.setAttribute('aria-labelledby', 'blessing-title');
    this.dialog.innerHTML = `
      <article class="polaroid">
        <button type="button" class="photo-close" aria-label="关闭祝福卡">×</button>
        <div class="photo-frame"><canvas width="620" height="570" aria-label="金色圣诞插画"></canvas><img alt="我的节日照片" hidden></div>
        <h2 id="blessing-title">Merry Christmas</h2>
        <p class="blessing-message"></p>
        <label class="photo-picker"><span>替换我的照片</span><input type="file" accept="image/*" /></label>
        <p class="photo-error" role="status" hidden>这张照片无法打开，请选择另一张图片。</p>
      </article>`;
    parent.append(this.dialog);
    this.canvas = this.dialog.querySelector('canvas')!;
    this.photo = this.dialog.querySelector('img')!;
    this.message = this.dialog.querySelector('.blessing-message')!;
    this.file = this.dialog.querySelector('input')!;
    this.error = this.dialog.querySelector('.photo-error')!;
    this.dialog.querySelector<HTMLButtonElement>('button')!.onclick = () => this.close();
    this.dialog.addEventListener('click', event => { if (event.target === this.dialog) this.close(); });
    this.dialog.addEventListener('cancel', event => { event.preventDefault(); this.close(); onEscape(); });
    this.file.onchange = () => this.replacePhoto();
  }

  private async replacePhoto() {
    const image = this.file.files?.[0];
    const index = this.index;
    if (!image || index === null) return;
    this.error.hidden = true;
    const previousUpload = this.pending.get(index);
    if (previousUpload) URL.revokeObjectURL(previousUpload);
    const url = URL.createObjectURL(image);
    this.pending.set(index, url);
    const preview = new Image();
    preview.src = url;
    try {
      await preview.decode();
    } catch {
      if (this.pending.get(index) !== url) return;
      this.pending.delete(index);
      URL.revokeObjectURL(url);
      if (this.index === index) {
        this.error.hidden = false;
        this.file.value = '';
      }
      return;
    }
    if (this.pending.get(index) !== url) return;
    this.pending.delete(index);
    const previous = this.photos.get(index);
    this.photos.set(index, url);
    if (this.index === index) this.showPhoto(url);
    if (previous) URL.revokeObjectURL(previous);
  }

  private showPhoto(url?: string) {
    if (url) this.photo.src = url;
    else this.photo.removeAttribute('src');
    this.photo.hidden = !url;
    this.canvas.hidden = !!url;
  }

  open(index: number) {
    if (this.dialog.open) return;
    this.index = index;
    this.showPhoto(this.photos.get(index));
    this.error.hidden = true;
    this.file.value = '';
    const ctx = this.canvas.getContext('2d')!;
    drawFestiveArtwork(ctx, index % blessings.length, this.canvas.width, this.canvas.height);
    this.message.textContent = blessings[index % blessings.length];
    this.dialog.showModal();
  }

  setDemoPhoto(url?: string) {
    this.showPhoto(url);
  }

  close() {
    this.dialog.close();
    this.index = null;
    this.showPhoto();
  }

  dispose() {
    this.close();
    for (const url of this.photos.values()) URL.revokeObjectURL(url);
    for (const url of this.pending.values()) URL.revokeObjectURL(url);
    this.photos.clear();
    this.pending.clear();
    this.dialog.remove();
  }
}
