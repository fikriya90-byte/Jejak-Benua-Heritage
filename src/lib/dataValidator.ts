import { DatasetBundle, VerificationStatus } from '../types/heritage';

const FORBIDDEN_GPS_KEYS = new Set([
  'lat',
  'lng',
  'lon',
  'latitude',
  'longitude',
  'gps',
  'koordinat',
  'koordinatEksak',
  'exactCoords',
  'coordinates',
]);

const VALID_STATUSES: VerificationStatus[] = [
  'terverifikasi',
  'demonstrasi',
  'simulasi_edukatif',
  'belum_tervalidasi',
];

function findForbiddenKeys(obj: unknown, path = '$'): string[] {
  const hits: string[] = [];
  if (!obj || typeof obj !== 'object') return hits;

  if (Array.isArray(obj)) {
    obj.forEach((item, i) => {
      hits.push(...findForbiddenKeys(item, `${path}[${i}]`));
    });
    return hits;
  }

  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    if (FORBIDDEN_GPS_KEYS.has(k) || FORBIDDEN_GPS_KEYS.has(k.toLowerCase())) {
      hits.push(`${path}.${k}`);
    }
    if (v && typeof v === 'object') {
      hits.push(...findForbiddenKeys(v, `${path}.${k}`));
    }
  }
  return hits;
}

export interface ValidationResult {
  ok: boolean;
  bundle?: DatasetBundle;
  errors: string[];
}

/**
 * Validasi ketat berkas JSON impor untuk Adapter Data.
 * Menolak field koordinat GPS presisi tinggi dan memeriksa struktur minimum serta statusVerifikasi.
 */
export function validateDatasetBundle(rawText: string): ValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch (err) {
    return {
      ok: false,
      errors: [`Format JSON tidak valid: ${err instanceof Error ? err.message : 'kesalahan sintaks'}`],
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, errors: ['Akar JSON harus berupa objek DatasetBundle.'] };
  }

  const errors: string[] = [];

  // 1. Cek larangan field koordinat GPS presisi tinggi
  const gpsHits = findForbiddenKeys(parsed);
  if (gpsHits.length > 0) {
    errors.push(
      `DITOLAK (Keamanan Spasial): Ditemukan field koordinat presisi tinggi yang dilarang pada dataset publik (${gpsHits.slice(0, 5).join(', ')}). Gunakan kode sel grid lebar (gridCode) sebagai pengganti.`
    );
  }

  const b = parsed as Partial<DatasetBundle>;
  if (!b.schemaVersion || typeof b.schemaVersion !== 'string') {
    errors.push('Field "schemaVersion" (string) wajib diisi.');
  }

  const requiredArrays: (keyof DatasetBundle)[] = [
    'karstScenarios',
    'gridCells',
    'forensicCards',
    'woodSamplesChallenge',
    'pathologyCases',
    'epiAnnotations',
  ];

  for (const key of requiredArrays) {
    const val = b[key];
    if (!Array.isArray(val) || val.length === 0) {
      errors.push(`Array "${String(key)}" wajib ada dan tidak boleh kosong.`);
      continue;
    }

    val.forEach((item, idx) => {
      const rec = item as { statusVerifikasi?: string };
      if (!rec || !rec.statusVerifikasi || !VALID_STATUSES.includes(rec.statusVerifikasi as VerificationStatus)) {
        errors.push(
          `${String(key)}[${idx}] tidak memiliki statusVerifikasi yang valid (${VALID_STATUSES.join(' | ')}).`
        );
      }
    });
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return { ok: true, bundle: b as DatasetBundle, errors: [] };
}
