import { ForensicCard, PhysicalAuthenticity } from '../types/heritage';

export interface CanonicalCardPayload {
  versiSkema: string;
  kode: string;
  kategori: string;
  gridCode: string;
  keaslianFisik: PhysicalAuthenticity;
  lokusIlustratif: boolean;
  statusVerifikasi: string;
  materialId: string;
  dimensiIlustratif: string;
  catatanTamu?: string;
}

export function buildCanonicalPayload(
  card: ForensicCard,
  overrideAuthenticity?: PhysicalAuthenticity,
  overrideGridCode?: string
): CanonicalCardPayload {
  return {
    versiSkema: card.hashPayloadVersion,
    kode: card.kode,
    kategori: card.kategori,
    gridCode: overrideGridCode ?? card.gridCode,
    keaslianFisik: overrideAuthenticity ?? card.keaslianFisik,
    lokusIlustratif: card.lokusIlustratif,
    statusVerifikasi: card.statusVerifikasi,
    materialId: card.material.id,
    dimensiIlustratif: card.dimensiIlustratif,
  };
}

/**
 * Serialisasi JSON kanonis deterministik (kunci diurutkan alfabetis)
 * sehingga perubahan 1 karakter selalu menghasilkan hash SHA-256 berbeda.
 */
export function canonicalJson(obj: object): string {
  const sortedKeys = Object.keys(obj).sort();
  const record = obj as Record<string, unknown>;
  const sorted: Record<string, unknown> = {};
  for (const key of sortedKeys) {
    sorted[key] = record[key];
  }
  return JSON.stringify(sorted, null, 2);
}

export interface HashResult {
  digest: string;
  usedWebCrypto: boolean;
  errorNote?: string;
}

/**
 * Menghitung hash SHA-256 nyata menggunakan Web Crypto API (crypto.subtle.digest).
 * Memberi pesan informatif bila dijalankan di konteks HTTP non-secure.
 */
export async function computeSha256(text: string): Promise<HashResult> {
  if (
    typeof window !== 'undefined' &&
    window.crypto &&
    window.crypto.subtle &&
    typeof window.crypto.subtle.digest === 'function'
  ) {
    const encoder = new TextEncoder();
    const data = encoder.encode(text);
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hex = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
    return { digest: hex, usedWebCrypto: true };
  }

  return {
    digest: 'WEB_CRYPTO_UNAVAILABLE',
    usedWebCrypto: false,
    errorNote:
      'Browser saat ini tidak mengaktifkan Web Crypto API (subtle.digest) karena konteks non-HTTPS. Bukalah aplikasi lewat HTTPS atau localhost untuk verifikasi SHA-256 penuh.',
  };
}
