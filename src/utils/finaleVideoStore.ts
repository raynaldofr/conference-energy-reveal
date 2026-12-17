export type VideoFitMode = 'contain' | 'cover';
export type VideoSlot = 'finale' | 'loop';

export interface StoredLocalFinaleVideo {
  blob: Blob;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  fitMode: VideoFitMode;
  updatedAt: string;
}

export interface DualFinaleVideoPrefs {
  finaleUrl: string;
  loopUrl: string;
  fitMode: VideoFitMode;
  muteLoopVideo: boolean;
}

const DB_NAME = 'conf_cactegal_finale_video_db';
const DB_VERSION = 1;
const STORE_NAME = 'finale_videos';
const SLOT_KEYS: Record<VideoSlot, string> = {
  finale: 'finale_100_video',
  loop: 'finale_loop_video',
};
const URL_PREFS_STORAGE_KEY = 'conf_finale_video_url_prefs';

export const FINALE_VIDEO_CHANGED_EVENT = 'conf-finale-video-changed';

function notifyVideoChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(FINALE_VIDEO_CHANGED_EVENT));
  }
}

function openVideoDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('Penyimpanan video browser (IndexedDB) tidak tersedia.'));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Gagal membuka penyimpanan video lokal.'));
  });
}

export async function saveLocalVideoForSlot(
  slot: VideoSlot,
  file: File,
  fitMode?: VideoFitMode
): Promise<StoredLocalFinaleVideo> {
  const db = await openVideoDb();
  const prefs = readDualVideoPrefs();

  const record: StoredLocalFinaleVideo = {
    blob: file,
    fileName: file.name || `${slot}-video.mp4`,
    mimeType: file.type || 'video/mp4',
    sizeBytes: file.size,
    fitMode: fitMode ?? prefs.fitMode ?? 'contain',
    updatedAt: new Date().toISOString(),
  };

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record, SLOT_KEYS[slot]);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Gagal menyimpan file video ke perangkat.'));
    };
  });

  notifyVideoChanged();
  return record;
}

export async function getLocalVideoForSlot(
  slot: VideoSlot
): Promise<StoredLocalFinaleVideo | null> {
  const db = await openVideoDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(SLOT_KEYS[slot]);
    req.onsuccess = () => {
      db.close();
      const res = req.result as StoredLocalFinaleVideo | undefined;
      resolve(res && res.blob ? res : null);
    };
    req.onerror = () => {
      db.close();
      reject(req.error || new Error('Gagal membaca file video lokal.'));
    };
  });
}

export async function clearLocalVideoForSlot(slot: VideoSlot): Promise<void> {
  const db = await openVideoDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(SLOT_KEYS[slot]);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
  notifyVideoChanged();
}

export function readDualVideoPrefs(): DualFinaleVideoPrefs {
  if (typeof window === 'undefined') {
    return { finaleUrl: '', loopUrl: '', fitMode: 'contain', muteLoopVideo: true };
  }
  try {
    const raw = window.localStorage.getItem(URL_PREFS_STORAGE_KEY);
    if (!raw) return { finaleUrl: '', loopUrl: '', fitMode: 'contain', muteLoopVideo: true };
    const parsed = JSON.parse(raw) as Partial<DualFinaleVideoPrefs> & { videoUrl?: string };
    const finaleUrl =
      typeof parsed.finaleUrl === 'string'
        ? parsed.finaleUrl.trim()
        : typeof parsed.videoUrl === 'string'
          ? parsed.videoUrl.trim()
          : '';
    const loopUrl = typeof parsed.loopUrl === 'string' ? parsed.loopUrl.trim() : '';
    return {
      finaleUrl,
      loopUrl,
      fitMode: parsed.fitMode === 'cover' ? 'cover' : 'contain',
      muteLoopVideo: typeof parsed.muteLoopVideo === 'boolean' ? parsed.muteLoopVideo : true,
    };
  } catch {
    return { finaleUrl: '', loopUrl: '', fitMode: 'contain', muteLoopVideo: true };
  }
}

export function saveDualVideoPrefs(cfg: DualFinaleVideoPrefs): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(
    URL_PREFS_STORAGE_KEY,
    JSON.stringify({
      finaleUrl: cfg.finaleUrl.trim(),
      loopUrl: cfg.loopUrl.trim(),
      fitMode: cfg.fitMode === 'cover' ? 'cover' : 'contain',
      muteLoopVideo: cfg.muteLoopVideo,
    })
  );
  notifyVideoChanged();
}

export function formatBytesLabel(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(0)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function extractYouTubeVideoId(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  const match = trimmed.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/
  );
  return match ? match[1] : null;
}
