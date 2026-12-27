import { AudienceMode, DatasetBundle, Language, ThemeMode, UserProgress } from '../types/heritage';

const KEYS = {
  lang: 'jejak_benua_lang_v3',
  theme: 'jejak_benua_theme_v3',
  progress: 'jejak_benua_progress_v3',
  customBundle: 'jejak_benua_custom_bundle_v3',
};

const LEGACY_KEYS = {
  lang: 'kaltim_strata_lang_v1',
  theme: 'kaltim_strata_theme_v1',
  progress: 'kaltim_strata_progress_v1',
  customBundle: 'kaltim_strata_custom_bundle_v1',
};

export const DEFAULT_PROGRESS: UserProgress = {
  karstQuizzesPassed: [],
  odcbCompleted: false,
  acousticChallengeSolved: false,
  pathologySolved: [],
  notes: [],
};

function safeGetWithLegacy(key: string, legacyKey: string): string | null {
  try {
    return window.localStorage.getItem(key) ?? window.localStorage.getItem(legacyKey);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Abaikan jika penyimpanan dibatasi mode privat
  }
}

function safeRemove(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Abaikan
  }
}

export function loadLanguage(): Language {
  const val = safeGetWithLegacy(KEYS.lang, LEGACY_KEYS.lang);
  return val === 'en' ? 'en' : 'id';
}

export function saveLanguage(lang: Language): void {
  safeSet(KEYS.lang, lang);
}

/** Kept strictly as unified technical depth for existing forensic lab modules */
export function loadAudienceMode(): AudienceMode {
  return 'investigasi';
}

export function loadThemeMode(): ThemeMode {
  const val = safeGetWithLegacy(KEYS.theme, LEGACY_KEYS.theme);
  if (val === 'light' || val === 'dark' || val === 'auto') return val;
  return 'auto';
}

export function saveThemeMode(theme: ThemeMode): void {
  safeSet(KEYS.theme, theme);
}

export function loadProgress(): UserProgress {
  const raw = safeGetWithLegacy(KEYS.progress, LEGACY_KEYS.progress);
  if (!raw) return DEFAULT_PROGRESS;
  try {
    const parsed = JSON.parse(raw) as Partial<UserProgress>;
    return {
      karstQuizzesPassed: Array.isArray(parsed.karstQuizzesPassed) ? parsed.karstQuizzesPassed : [],
      odcbCompleted: Boolean(parsed.odcbCompleted),
      acousticChallengeSolved: Boolean(parsed.acousticChallengeSolved),
      pathologySolved: Array.isArray(parsed.pathologySolved) ? parsed.pathologySolved : [],
      notes: Array.isArray(parsed.notes) ? parsed.notes : [],
    };
  } catch {
    return DEFAULT_PROGRESS;
  }
}

export function saveProgress(progress: UserProgress): void {
  safeSet(KEYS.progress, JSON.stringify(progress));
}

export function loadCustomDataset(): DatasetBundle | null {
  const raw = safeGetWithLegacy(KEYS.customBundle, LEGACY_KEYS.customBundle);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as DatasetBundle;
  } catch {
    return null;
  }
}

export function saveCustomDataset(bundle: DatasetBundle | null): void {
  if (!bundle) {
    safeRemove(KEYS.customBundle);
    return;
  }
  safeSet(KEYS.customBundle, JSON.stringify(bundle));
}

export function downloadJsonFile(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
