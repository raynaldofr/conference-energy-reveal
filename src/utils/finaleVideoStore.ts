export type VideoFitMode = 'contain' | 'cover';

export interface StoredLocalFinaleVideo {
  blob: Blob;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  loopVideo: boolean;
  fitMode: VideoFitMode;
  updatedAt: string;
}

export interface FinaleVideoFallbackConfig {
  videoUrl: string;
  loopVideo: boolean;
  fitMode: VideoFitMode;
}

const DB_NAME = 'conf_cactegal_finale_video_db';
const DB_VERSION = 1;
const STORE_NAME = 'finale_videos';
const PRIMARY_KEY = 'finale_100_video';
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

export async function saveLocalFinaleVideoFile(
  file: File,
  prefs?: { loopVideo?: boolean; fitMode?: VideoFitMode }
): Promise<StoredLocalFinaleVideo> {
  const db = await openVideoDb();
  const existing = await getLocalFinaleVideoRecord().catch(() => null);

  const record: StoredLocalFinaleVideo = {
    blob: file,
    fileName: file.name || 'finale-video.mp4',
    mimeType: file.type || 'video/mp4',
    sizeBytes: file.size,
    loopVideo: prefs?.loopVideo ?? existing?.loopVideo ?? false,
    fitMode: prefs?.fitMode ?? existing?.fitMode ?? 'contain',
    updatedAt: new Date().toISOString(),
  };

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put(record, PRIMARY_KEY);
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

export async function getLocalFinaleVideoRecord(): Promise<StoredLocalFinaleVideo | null> {
  const db = await openVideoDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(PRIMARY_KEY);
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

export async function updateLocalFinaleVideoOptions(
  prefs: { loopVideo: boolean; fitMode: VideoFitMode }
): Promise<void> {
  const existing = await getLocalFinaleVideoRecord().catch(() => null);
  if (existing) {
    const db = await openVideoDb();
    const updated: StoredLocalFinaleVideo = {
      ...existing,
      loopVideo: prefs.loopVideo,
      fitMode: prefs.fitMode,
      updatedAt: new Date().toISOString(),
    };
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(updated, PRIMARY_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  }
  const urlPrefs = readFinaleVideoUrlPrefs();
  saveFinaleVideoUrlPrefs({
    ...urlPrefs,
    loopVideo: prefs.loopVideo,
    fitMode: prefs.fitMode,
  });
}

export async function clearLocalFinaleVideoFile(): Promise<void> {
  const db = await openVideoDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(PRIMARY_KEY);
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

export function readFinaleVideoUrlPrefs(): FinaleVideoFallbackConfig {
  if (typeof window === 'undefined') {
    return { videoUrl: '', loopVideo: false, fitMode: 'contain' };
  }
  try {
    const raw = window.localStorage.getItem(URL_PREFS_STORAGE_KEY);
    if (!raw) return { videoUrl: '', loopVideo: false, fitMode: 'contain' };
    const parsed = JSON.parse(raw) as Partial<FinaleVideoFallbackConfig>;
    return {
      videoUrl: typeof parsed.videoUrl === 'string' ? parsed.videoUrl.trim() : '',
      loopVideo: Boolean(parsed.loopVideo),
      fitMode: parsed.fitMode === 'cover' ? 'cover' : 'contain',
    };
  } catch {
    return { videoUrl: '', loopVideo: false, fitMode: 'contain' };
  }
}

export function saveFinaleVideoUrlPrefs(cfg: FinaleVideoFallbackConfig): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(
    URL_PREFS_STORAGE_KEY,
    JSON.stringify({
      videoUrl: cfg.videoUrl.trim(),
      loopVideo: Boolean(cfg.loopVideo),
      fitMode: cfg.fitMode === 'cover' ? 'cover' : 'contain',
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
