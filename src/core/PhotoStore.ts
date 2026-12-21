export const SLOT_COUNT = 12;

export const DEFAULT_TITLE = 'Merry Christmas';

export const DEFAULT_BLESSINGS: readonly string[] = [
  '愿这个冬天，所有小小的愿望都闪闪发光。',
  '愿你所爱的人常在身边，所盼的事如期而至。',
  '愿雪落得轻一点，快乐停得久一点。',
  '愿今夜的星光，照亮你走向新年的路。',
  '愿漫长冬夜里，总有一扇窗为你亮着。',
  '愿你带着满口袋的星光，走向温暖的日子。'
];

export type PhotoSource = 'user' | 'preset' | 'default';

export interface ManifestEntry {
  slot: number; // 0..11
  url: string;
  title?: string;
  message?: string;
  focalY: number;
}

export interface PhotoSlotData {
  index: number;
  photoUrl: string | null;
  source: PhotoSource;
  title: string;
  message: string;
  focalY: number;
  hasCustomMeta: boolean;
}

interface StoredSlotRecord {
  slot: number;
  photoDataUrl?: string | null;
  title?: string;
  message?: string;
  focalY?: number;
}

const DB_NAME = 'christmas-portal-photos-v1';
const STORE_NAME = 'slots';

function clampFocal(v: unknown): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 0.5;
  return Math.max(0.05, Math.min(0.95, v));
}

function getBaseUrl(): string {
  try {
    const env = (import.meta as { env?: { BASE_URL?: string } }).env;
    return env?.BASE_URL || '/';
  } catch {
    return '/';
  }
}

export function parseManifest(raw: unknown, baseUrl = '/'): ManifestEntry[] {
  if (!raw || typeof raw !== 'object') return [];
  const photos = (raw as { photos?: unknown }).photos;
  if (!Array.isArray(photos)) return [];

  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const used = new Set<number>();
  const result: ManifestEntry[] = [];

  for (let i = 0; i < photos.length; i++) {
    const item = photos[i];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const file = typeof obj.file === 'string' ? obj.file.trim() : '';
    if (!file) continue;

    let slotIndex: number;
    if (typeof obj.slot === 'number' && Number.isInteger(obj.slot) && obj.slot >= 1 && obj.slot <= SLOT_COUNT) {
      slotIndex = obj.slot - 1;
    } else {
      slotIndex = i % SLOT_COUNT;
    }
    if (used.has(slotIndex)) continue;
    used.add(slotIndex);

    const isAbsolute = /^https?:\/\//i.test(file) || file.startsWith('data:');
    const cleanFile = file.replace(/^(\.\/|\/)+/, '');
    const url = isAbsolute ? file : `${normalizedBase}photos/${cleanFile}`;

    result.push({
      slot: slotIndex,
      url,
      title: typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim() : undefined,
      message: typeof obj.message === 'string' && obj.message.trim() ? obj.message.trim() : undefined,
      focalY: clampFocal(obj.focalY)
    });
  }
  return result;
}

function defaultBlessingFor(index: number): string {
  return DEFAULT_BLESSINGS[index % DEFAULT_BLESSINGS.length];
}

function openPhotoDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise(resolve => {
    try {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'slot' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function compressImageFile(file: File): Promise<string> {
  const maxEdge = 960;
  let source: CanvasImageSource;
  let width: number;
  let height: number;
  let revokeUrl: string | null = null;
  let bitmap: ImageBitmap | null = null;

  try {
    if (typeof createImageBitmap === 'function') {
      bitmap = await createImageBitmap(file);
      source = bitmap;
      width = bitmap.width;
      height = bitmap.height;
    } else {
      throw new Error('fallback');
    }
  } catch {
    revokeUrl = URL.createObjectURL(file);
    const img = new Image();
    img.src = revokeUrl;
    await img.decode();
    source = img;
    width = img.naturalWidth || img.width;
    height = img.naturalHeight || img.height;
  }

  try {
    if (!width || !height) throw new Error('Invalid image dimensions');
    const scale = Math.min(1, maxEdge / Math.max(width, height));
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.drawImage(source, 0, 0, targetW, targetH);
    return canvas.toDataURL('image/jpeg', 0.86);
  } finally {
    bitmap?.close?.();
    if (revokeUrl) URL.revokeObjectURL(revokeUrl);
  }
}

export class PhotoStore {
  private readonly presets = new Map<number, ManifestEntry>();
  private readonly records = new Map<number, StoredSlotRecord>();
  private readonly listeners = new Set<() => void>();
  private db: IDBDatabase | null = null;
  private initialized = false;
  private initPromise: Promise<void> | null = null;

  init(): Promise<void> {
    if (this.initialized) return Promise.resolve();
    if (this.initPromise) return this.initPromise;
    this.initPromise = (async () => {
      const base = getBaseUrl();
      const [manifestData, db] = await Promise.all([
        fetch(`${base}photos/manifest.json`)
          .then(res => (res.ok ? res.json() : null))
          .catch(() => null),
        openPhotoDb()
      ]);
      this.db = db;
      for (const entry of parseManifest(manifestData, base)) {
        this.presets.set(entry.slot, entry);
      }
      if (db) {
        await new Promise<void>(resolve => {
          try {
            const tx = db.transaction(STORE_NAME, 'readonly');
            const req = tx.objectStore(STORE_NAME).getAll();
            req.onsuccess = () => {
              const rows = Array.isArray(req.result) ? (req.result as StoredSlotRecord[]) : [];
              for (const row of rows) {
                if (typeof row?.slot === 'number' && row.slot >= 0 && row.slot < SLOT_COUNT) {
                  this.records.set(row.slot, row);
                }
              }
              resolve();
            };
            req.onerror = () => resolve();
          } catch {
            resolve();
          }
        });
      }
      this.initialized = true;
      this.emit();
    })();
    return this.initPromise;
  }

  onChange(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  private emit() {
    for (const listener of this.listeners) listener();
  }

  private persist(record: StoredSlotRecord): Promise<void> {
    const db = this.db;
    if (!db) return Promise.resolve();
    return new Promise(resolve => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  private removeRecord(slot: number): Promise<void> {
    const db = this.db;
    if (!db) return Promise.resolve();
    return new Promise(resolve => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(slot);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  getSlot(index: number): PhotoSlotData {
    const safe = ((index % SLOT_COUNT) + SLOT_COUNT) % SLOT_COUNT;
    const preset = this.presets.get(safe);
    const user = this.records.get(safe);
    const hasUserPhoto = !!user?.photoDataUrl;
    const photoUrl = hasUserPhoto ? user!.photoDataUrl! : (preset?.url ?? null);
    const source: PhotoSource = hasUserPhoto ? 'user' : preset ? 'preset' : 'default';
    return {
      index: safe,
      photoUrl,
      source,
      title: user?.title ?? preset?.title ?? DEFAULT_TITLE,
      message: user?.message ?? preset?.message ?? defaultBlessingFor(safe),
      focalY: clampFocal(user?.focalY ?? preset?.focalY ?? 0.5),
      hasCustomMeta: user?.title !== undefined || user?.message !== undefined || user?.focalY !== undefined
    };
  }

  getAllSlots(): PhotoSlotData[] {
    return Array.from({ length: SLOT_COUNT }, (_, i) => this.getSlot(i));
  }

  getCustomCount(): number {
    let count = 0;
    for (let i = 0; i < SLOT_COUNT; i++) {
      if (this.getSlot(i).photoUrl) count++;
    }
    return count;
  }

  async setUserPhoto(index: number, file: File): Promise<PhotoSlotData> {
    const safe = ((index % SLOT_COUNT) + SLOT_COUNT) % SLOT_COUNT;
    const dataUrl = await compressImageFile(file);
    const existing = this.records.get(safe);
    const next: StoredSlotRecord = {
      ...existing,
      slot: safe,
      photoDataUrl: dataUrl
    };
    this.records.set(safe, next);
    await this.persist(next);
    this.emit();
    return this.getSlot(safe);
  }

  async setBatchUserPhotos(files: File[], startSlot = 0): Promise<number> {
    const imageFiles = files.filter(file => !file.type || file.type.startsWith('image/'));
    if (imageFiles.length === 0) return 0;

    // Prioritize empty slots so existing memories aren't clobbered first
    const emptySlots: number[] = [];
    for (let offset = 0; offset < SLOT_COUNT; offset++) {
      const idx = (startSlot + offset) % SLOT_COUNT;
      if (!this.getSlot(idx).photoUrl) emptySlots.push(idx);
    }

    const targets: number[] = [...emptySlots];
    let wrapIdx = startSlot % SLOT_COUNT;
    while (targets.length < Math.min(SLOT_COUNT, imageFiles.length)) {
      if (!targets.includes(wrapIdx)) targets.push(wrapIdx);
      wrapIdx = (wrapIdx + 1) % SLOT_COUNT;
    }

    let added = 0;
    for (let i = 0; i < Math.min(imageFiles.length, targets.length); i++) {
      try {
        await this.setUserPhoto(targets[i], imageFiles[i]);
        added++;
      } catch {
        // Skip unreadable image file and continue importing the rest
      }
    }
    return added;
  }

  async updateSlotMeta(index: number, patch: { title?: string; message?: string; focalY?: number }): Promise<void> {
    const safe = ((index % SLOT_COUNT) + SLOT_COUNT) % SLOT_COUNT;
    const existing = this.records.get(safe) ?? { slot: safe };
    const next: StoredSlotRecord = { ...existing, slot: safe };
    if (patch.title !== undefined) next.title = patch.title;
    if (patch.message !== undefined) next.message = patch.message;
    if (patch.focalY !== undefined) next.focalY = clampFocal(patch.focalY);
    this.records.set(safe, next);
    await this.persist(next);
    this.emit();
  }

  async clearSlot(index: number): Promise<void> {
    const safe = ((index % SLOT_COUNT) + SLOT_COUNT) % SLOT_COUNT;
    this.records.delete(safe);
    await this.removeRecord(safe);
    this.emit();
  }

  async clearAllUserPhotos(): Promise<void> {
    this.records.clear();
    const db = this.db;
    if (db) {
      await new Promise<void>(resolve => {
        try {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).clear();
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch {
          resolve();
        }
      });
    }
    this.emit();
  }
}
