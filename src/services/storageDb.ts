import { StrataStoreSnapshot } from '../types/strata';

const DB_NAME = 'jejak_benua_db_v3';
const STORE_NAME = 'snapshots';
const SNAPSHOT_KEY = 'active_snapshot';
const LS_FALLBACK_KEY = 'jejak_benua_snapshot_fallback_v3';

// Kunci lama KALTIM STRATA untuk migrasi non-destruktif (hanya dibaca, tidak dihapus sembarangan)
const LEGACY_DB_NAME = 'kaltim_strata_db_v2';
const LEGACY_LS_KEY = 'kaltim_strata_snapshot_fallback_v2';

function openDb(name: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak tersedia di lingkungan ini.'));
      return;
    }
    const req = indexedDB.open(name, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Gagal membuka IndexedDB.'));
  });
}

async function readSnapshotFromDb(dbName: string): Promise<unknown | null> {
  try {
    const db = await openDb(dbName);
    return await new Promise<unknown | null>((resolve, reject) => {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        resolve(null);
        return;
      }
      const tx = db.transaction(STORE_NAME, 'readonly');
      const getReq = tx.objectStore(STORE_NAME).get(SNAPSHOT_KEY);
      getReq.onsuccess = () => resolve(getReq.result ?? null);
      getReq.onerror = () => reject(getReq.error);
    });
  } catch {
    return null;
  }
}

export async function idbLoadSnapshot(): Promise<unknown | null> {
  // 1. Cek DB v3 aktif
  const v3 = await readSnapshotFromDb(DB_NAME);
  if (v3) return v3;

  // 2. Cek fallback localStorage v3
  try {
    const lsV3 = window.localStorage.getItem(LS_FALLBACK_KEY);
    if (lsV3) return JSON.parse(lsV3) as unknown;
  } catch {
    // ignore
  }

  return null;
}

/** Baca snapshot legacy KALTIM STRATA bila tersedia untuk migrasi non-destruktif */
export async function idbLoadLegacySnapshot(): Promise<unknown | null> {
  const legacyDb = await readSnapshotFromDb(LEGACY_DB_NAME);
  if (legacyDb) return legacyDb;

  try {
    const raw = window.localStorage.getItem(LEGACY_LS_KEY);
    if (raw) return JSON.parse(raw) as unknown;
  } catch {
    // ignore
  }
  return null;
}

export async function idbSaveSnapshot(snapshot: StrataStoreSnapshot): Promise<void> {
  try {
    const db = await openDb(DB_NAME);
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const putReq = tx.objectStore(STORE_NAME).put(snapshot, SNAPSHOT_KEY);
      putReq.onsuccess = () => resolve();
      putReq.onerror = () => reject(putReq.error);
    });
  } catch {
    try {
      window.localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(snapshot));
    } catch {
      // Abaikan overflow kuota
    }
  }
}

export async function idbClearSnapshot(): Promise<void> {
  try {
    const db = await openDb(DB_NAME);
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(SNAPSHOT_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore
  }
  try {
    window.localStorage.removeItem(LS_FALLBACK_KEY);
  } catch {
    // ignore
  }
}
