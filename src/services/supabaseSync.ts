import { DEFAULT_SETTINGS, SEED_AI_PRESETS, upgradeLegacyMonetarySettings } from '../data/seedData';
import { AppUser, isSupabaseConfigured, requireSupabase, supabase, toAppUser } from '../lib/supabase';
import { clearWorkspaceToken } from './workspaceService';
import {
  AdminNotificationRecord,
  AdminNotificationType,
  AiPreset,
  CitizenReportRecord,
  ContributionCategory,
  DonationRecord,
  DonationStatus,
  DriveSyncStatus,
  EmailSyncStatus,
  HeritagePhotoV3,
  HeritageRecord,
  KaltimRegency,
  NewsArticle,
  normalizeRegency,
  ReportCategory,
  ReportStatus,
  ReportUrgency,
  SiteSettings,
  StrataStoreSnapshot,
  StudyMaterialCategory,
  StudyMaterialRecord,
  WorkspaceIntegrationConfig,
} from '../types/strata';

const BOOTSTRAPPED_ADMIN_EMAIL = 'fikriya90@gmail.com';
export const ADMIN_USERNAME_DOMAIN = 'admin.jejakbenua.local';
const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

function sanitizeDocId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return SAFE_ID_REGEX.test(cleaned) ? cleaned : `jb-${Date.now()}`;
}

function clampStr(v: string | undefined, max: number): string {
  return (v ?? '').trim().slice(0, max);
}

function safeHttpsUrl(v: string | undefined, max = 800): string {
  const trimmed = (v ?? '').trim();
  if (!trimmed) return '';
  return trimmed.startsWith('https://') ? trimmed.slice(0, max) : '';
}

function toIsoString(val: unknown): string {
  if (typeof val === 'string' && val) return val;
  return new Date().toISOString();
}

function buildRedirectUrl(hashRoute = '#/'): string {
  const cleanHash = hashRoute.startsWith('#') ? hashRoute : `#${hashRoute}`;
  return `${window.location.origin}${window.location.pathname}${cleanHash}`;
}

/** Map pesan error Supabase Auth ke Bahasa Indonesia yang jelas. */
export function formatAuthError(err: unknown): string {
  const raw = (err instanceof Error ? err.message : String(err)).toLowerCase();
  if (raw.includes('konfigurasi supabase belum diisi')) {
    return 'Layanan akun belum dikonfigurasi (VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY).';
  }
  if (raw.includes('invalid login credentials') || raw.includes('invalid_credentials')) {
    return 'Nama pengguna / email atau kata sandi tidak sesuai.';
  }
  if (raw.includes('email not confirmed')) {
    return 'Email belum diverifikasi. Silakan klik tautan verifikasi yang dikirim ke kotak masuk Anda.';
  }
  if (raw.includes('user already registered') || raw.includes('already been registered')) {
    return 'Email ini sudah terdaftar. Silakan masuk atau gunakan Lupa Password.';
  }
  if (raw.includes('password should be at least') || raw.includes('weak_password')) {
    return 'Kata sandi terlalu pendek. Gunakan minimal 6 karakter.';
  }
  if (raw.includes('unable to validate email address') || raw.includes('invalid email')) {
    return 'Format alamat email tidak valid.';
  }
  if (raw.includes('provider is not enabled')) {
    return 'Login penyedia ini belum diaktifkan di Supabase Authentication → Providers.';
  }
  if (raw.includes('rate limit') || raw.includes('too many requests')) {
    return 'Terlalu banyak percobaan. Tunggu beberapa saat sebelum mencoba lagi.';
  }
  if (raw.includes('failed to fetch') || raw.includes('network')) {
    return 'Gagal terhubung ke server Supabase. Periksa koneksi internet Anda.';
  }
  return err instanceof Error && err.message
    ? err.message
    : 'Terjadi kendala autentikasi. Silakan coba beberapa saat lagi.';
}

function sanitizeFotosForCloud(fotos: HeritagePhotoV3[]): HeritagePhotoV3[] {
  return fotos
    .filter((f) => typeof f.src === 'string' && f.src.startsWith('https://'))
    .slice(0, 10)
    .map((f) => ({
      id: sanitizeDocId(f.id),
      src: clampStr(f.src, 800),
      caption: clampStr(f.caption, 300),
      sumberFoto: clampStr(f.sumberFoto, 200),
      kredit: clampStr(f.kredit, 200),
      tanggalFoto: clampStr(f.tanggalFoto, 40),
      isPrimary: Boolean(f.isPrimary),
    }));
}

// ============================================================
// AUTHENTICATION HELPERS (Google OAuth + Email/Password + Reset)
// ============================================================
export async function signInWithGoogle(redirectHash = '#/'): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: buildRedirectUrl(redirectHash),
    },
  });
  if (error) throw error;
}

export async function signInWithEmail(email: string, password: string): Promise<AppUser> {
  const client = requireSupabase();
  const { data, error } = await client.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) throw error;
  const mapped = toAppUser(data.user);
  if (!mapped) throw new Error('Gagal membaca profil akun.');
  return mapped;
}

export function resolveAdminIdentifierToEmail(identifier: string): string {
  const trimmed = identifier.trim();
  if (!trimmed) {
    throw new Error('Nama pengguna atau email wajib diisi.');
  }
  if (trimmed.includes('@')) {
    return trimmed;
  }
  if (!/^[a-zA-Z0-9._-]{2,48}$/.test(trimmed)) {
    throw new Error('Format nama pengguna tidak valid.');
  }
  return `${trimmed.toLowerCase()}@${ADMIN_USERNAME_DOMAIN}`;
}

export async function signInAdminWithCredentials(
  identifier: string,
  password: string
): Promise<AppUser> {
  if (!password) {
    throw new Error('Kata sandi wajib diisi.');
  }
  const email = resolveAdminIdentifierToEmail(identifier);
  const user = await signInWithEmail(email, password);
  const allowed = await checkIsAdminUser(user, true);
  if (!allowed) {
    await signOutSupabase();
    throw new Error('Akun ini tidak memiliki izin admin.');
  }
  return user;
}

export async function registerWithEmail(
  name: string,
  email: string,
  password: string
): Promise<{ user: AppUser | null; needsEmailConfirmation: boolean }> {
  const cleanEmail = email.trim();
  if (cleanEmail.toLowerCase().endsWith(`@${ADMIN_USERNAME_DOMAIN}`)) {
    throw new Error('Domain email ini khusus internal dan tidak dapat didaftarkan melalui formulir publik.');
  }
  const client = requireSupabase();
  const cleanName = name.trim().slice(0, 100);
  const { data, error } = await client.auth.signUp({
    email: cleanEmail,
    password,
    options: {
      emailRedirectTo: buildRedirectUrl('#/'),
      data: cleanName ? { full_name: cleanName } : undefined,
    },
  });
  if (error) throw error;
  return {
    user: toAppUser(data.user),
    needsEmailConfirmation: !data.session,
  };
}

export async function resetPasswordEmail(email: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: buildRedirectUrl('#/masuk'),
  });
  if (error) throw error;
}

export async function signOutSupabase(): Promise<void> {
  clearWorkspaceToken();
  if (!supabase) return;
  await supabase.auth.signOut();
}

export async function checkIsAdminUser(
  user: AppUser | null,
  allowDbLookup = false
): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if ((user.email ?? '').toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL) return true;
  if (!allowDbLookup || !supabase) return false;
  try {
    const { data, error } = await supabase
      .from('admins')
      .select('user_id')
      .eq('user_id', user.id)
      .maybeSingle();
    if (error) return false;
    return Boolean(data);
  } catch {
    return false;
  }
}

// ============================================================
// PULL / SYNC SNAPSHOT (Offline-First Public)
// ============================================================
function mapHeritageRow(
  row: Record<string, unknown>,
  localMatch: HeritageRecord | undefined,
  priv?: { lat: number | null; lng: number | null; mapsUrl: string }
): HeritageRecord | null {
  const id = String(row.id ?? '');
  const kd = (row.keterangan_detail ?? {}) as HeritageRecord['keteranganDetail'];
  const regName = normalizeRegency(kd.kabKota ?? '');
  if (!id || !regName) return null;

  const nt = (row.nomor_tercatat ?? {}) as Partial<HeritageRecord['nomorTercatat']>;
  const cloudFotos = Array.isArray(row.foto_urls) ? (row.foto_urls as HeritagePhotoV3[]) : [];
  const mergedFoto = cloudFotos.length > 0 ? cloudFotos : (localMatch?.foto ?? []);

  return {
    id,
    nama: String(row.nama ?? ''),
    nomorTercatat: {
      idRegnas: String(nt.idRegnas ?? ''),
      nomorSK: String(nt.nomorSK ?? ''),
      nomorInventaris: String(nt.nomorInventaris ?? ''),
      nomorLainnya: String(nt.nomorLainnya ?? ''),
    },
    foto: mergedFoto,
    deskripsi: String(row.deskripsi ?? ''),
    keteranganDetail: {
      ...kd,
      kabKota: regName,
    },
    sumberDokumen: String(row.sumber_dokumen ?? ''),
    tahunSumber: typeof row.tahun_sumber === 'number' ? row.tahun_sumber : null,
    sumberHalaman: String(row.sumber_halaman ?? ''),
    catatanStatusData: String(row.catatan_status_data ?? ''),
    verificationStatus: (row.verification_status ?? 'input_admin') as HeritageRecord['verificationStatus'],
    etikaKunjungan: String(row.etika_kunjungan ?? ''),
    koordinat: {
      lat: priv?.lat ?? (typeof row.lat === 'number' ? row.lat : null),
      lng: priv?.lng ?? (typeof row.lng === 'number' ? row.lng : null),
    },
    mapVisibility: row.map_visibility === 'terkabur_ketat' ? 'terkabur_ketat' : 'publik_presisi',
    radiusKaburKm: typeof row.radius_kabur_km === 'number' ? row.radius_kabur_km : null,
    mapsUrl: priv?.mapsUrl || String(row.maps_url ?? ''),
    rawanPenjarahan: Boolean(row.rawan_penjarahan),
    izinkanLensaAi: Boolean(row.izinkan_lensa_ai),
    eraAcuanAi: String(row.era_acuan_ai ?? ''),
    promptAtmosferAi: String(row.prompt_atmosfer_ai ?? ''),
    featuredHome: Boolean(row.featured_home),
    updatedAt: toIsoString(row.updated_at),
  };
}

function mapArticleRow(row: Record<string, unknown>): NewsArticle {
  return {
    id: String(row.id ?? ''),
    judul: String(row.judul ?? ''),
    kategori: (row.kategori ?? 'Catatan Arsip') as NewsArticle['kategori'],
    ringkasan: String(row.ringkasan ?? ''),
    isi: String(row.isi ?? ''),
    tanggal: String(row.tanggal ?? '2026-12-27'),
    kabKota: (normalizeRegency(String(row.kab_kota ?? '')) ?? '') as NewsArticle['kabKota'],
    relatedHeritageId: String(row.related_heritage_id ?? ''),
    sumberDokumen: String(row.sumber_dokumen ?? ''),
    coverImageUrl:
      typeof row.cover_image_url === 'string' && row.cover_image_url.startsWith('https://')
        ? row.cover_image_url
        : '',
    statusPublikasi: row.status_publikasi === 'Draf' ? 'Draf' : 'Publikasi',
    updatedAt: toIsoString(row.updated_at),
  };
}

function mapStudyRow(row: Record<string, unknown>): StudyMaterialRecord {
  return {
    id: String(row.id ?? ''),
    kode: String(row.kode ?? ''),
    judul: String(row.judul ?? ''),
    kategori: (row.kategori ?? 'Konservasi Umum') as StudyMaterialCategory,
    ringkasan: String(row.ringkasan ?? ''),
    isi: String(row.isi ?? ''),
    sumber: String(row.sumber ?? ''),
    statusPublikasi: row.status_publikasi === 'Draf' ? 'Draf' : 'Publikasi',
    urutan: typeof row.urutan === 'number' ? row.urutan : 0,
    updatedAt: toIsoString(row.updated_at),
  };
}

function mapPresetRow(row: Record<string, unknown>): AiPreset {
  return {
    id: String(row.id ?? ''),
    nama: String(row.nama ?? ''),
    family: row.family === 'karikatur_editorial' ? 'karikatur_editorial' : 'foto_jadul',
    eraLabel: String(row.era_label ?? ''),
    deskripsi: String(row.deskripsi ?? ''),
    promptInstruksi: String(row.prompt_instruksi ?? ''),
    toneFilter: (row.tone_filter ?? 'sepia') as AiPreset['toneFilter'],
    aktif: Boolean(row.aktif),
  };
}

function mergeSettingsFromCloud(sd: Record<string, unknown>, base: SiteSettings): SiteSettings {
  const httpsOr = (raw: unknown, fallback: string) => {
    if (typeof raw === 'string') {
      if (raw.startsWith('https://')) return raw;
      if (raw === '') return fallback.startsWith('data:') ? fallback : '';
    }
    return fallback;
  };
  const strField = (raw: unknown, fallback: string) =>
    typeof raw === 'string' && raw.trim() ? raw : fallback;

  return upgradeLegacyMonetarySettings({
    siteName: strField(sd.siteName, base.siteName),
    siteTagline: strField(sd.siteTagline, base.siteTagline),
    siteLogoUrl: httpsOr(sd.siteLogoUrl, base.siteLogoUrl),
    siteLogoAlt: String(sd.siteLogoAlt ?? base.siteLogoAlt),
    heroLabel: String(sd.heroLabel ?? base.heroLabel),
    heroTitle: String(sd.heroTitle ?? base.heroTitle),
    heroSubtitle: String(sd.heroSubtitle ?? base.heroSubtitle),
    heroCtaPrimary: strField(sd.heroCtaPrimary, base.heroCtaPrimary),
    heroCtaSecondary: strField(sd.heroCtaSecondary, base.heroCtaSecondary),
    heroImageSrc: httpsOr(sd.heroImageUrl ?? sd.heroImageSrc, base.heroImageSrc),
    heroImageCaption: String(sd.heroImageCaption ?? base.heroImageCaption),
    heroImageCredit: String(sd.heroImageCredit ?? base.heroImageCredit),
    homeFeaturedLabel: strField(sd.homeFeaturedLabel, base.homeFeaturedLabel),
    homeFeaturedTitle: strField(sd.homeFeaturedTitle, base.homeFeaturedTitle),
    homeCategoriesLabel: strField(sd.homeCategoriesLabel, base.homeCategoriesLabel),
    homeCategoriesTitle: strField(sd.homeCategoriesTitle, base.homeCategoriesTitle),
    homeCategoriesDesc: strField(sd.homeCategoriesDesc, base.homeCategoriesDesc),
    homeLabTitle: strField(sd.homeLabTitle, base.homeLabTitle),
    homeLabDesc: strField(sd.homeLabDesc, base.homeLabDesc),
    homeLensTitle: strField(sd.homeLensTitle, base.homeLensTitle),
    homeLensDesc: strField(sd.homeLensDesc, base.homeLensDesc),
    homeNewsLabel: strField(sd.homeNewsLabel, base.homeNewsLabel),
    homeNewsTitle: strField(sd.homeNewsTitle, base.homeNewsTitle),
    homeSupportTitle: strField(sd.homeSupportTitle, base.homeSupportTitle),
    homeSupportDesc: strField(sd.homeSupportDesc, base.homeSupportDesc),
    closingBannerLabel: strField(sd.closingBannerLabel, base.closingBannerLabel),
    closingBannerTitle: strField(sd.closingBannerTitle, base.closingBannerTitle),
    closingBannerDesc: strField(sd.closingBannerDesc, base.closingBannerDesc),
    bannerClosingUrl: httpsOr(sd.bannerClosingUrl, base.bannerClosingUrl),
    bannerLabUrl: httpsOr(sd.bannerLabUrl, base.bannerLabUrl),
    bannerAiLensUrl: httpsOr(sd.bannerAiLensUrl, base.bannerAiLensUrl),
    bannerAboutUrl: httpsOr(sd.bannerAboutUrl, base.bannerAboutUrl),
    bannerAduanUrl: httpsOr(sd.bannerAduanUrl, base.bannerAduanUrl),
    bannerDonasiUrl: httpsOr(sd.bannerDonasiUrl, base.bannerDonasiUrl),
    categoryImgBenda: httpsOr(sd.categoryImgBenda, base.categoryImgBenda),
    categoryImgBangunan: httpsOr(sd.categoryImgBangunan, base.categoryImgBangunan),
    categoryImgStruktur: httpsOr(sd.categoryImgStruktur, base.categoryImgStruktur),
    categoryImgSitus: httpsOr(sd.categoryImgSitus, base.categoryImgSitus),
    categoryImgKawasan: httpsOr(sd.categoryImgKawasan, base.categoryImgKawasan),
    indexPageLabel: strField(sd.indexPageLabel, base.indexPageLabel),
    indexPageTitle: strField(sd.indexPageTitle, base.indexPageTitle),
    newsPageLabel: strField(sd.newsPageLabel, base.newsPageLabel),
    newsPageTitle: strField(sd.newsPageTitle, base.newsPageTitle),
    labPageLabel: strField(sd.labPageLabel, base.labPageLabel),
    labPageTitle: strField(sd.labPageTitle, base.labPageTitle),
    labPageDesc: strField(sd.labPageDesc, base.labPageDesc),
    aiLensLabel: strField(sd.aiLensLabel, base.aiLensLabel),
    aiLensTitle: strField(sd.aiLensTitle, base.aiLensTitle),
    aiLensDesc: strField(sd.aiLensDesc, base.aiLensDesc),
    reportPageLabel: strField(sd.reportPageLabel, base.reportPageLabel),
    reportPageTitle: strField(sd.reportPageTitle, base.reportPageTitle),
    aboutPageLabel: strField(sd.aboutPageLabel, base.aboutPageLabel),
    aboutPageTitle: strField(sd.aboutPageTitle, base.aboutPageTitle),
    aboutPageLead: strField(sd.aboutPageLead, base.aboutPageLead),
    aboutPurposeTitle: strField(sd.aboutPurposeTitle, base.aboutPurposeTitle),
    aboutPurposeP1: strField(sd.aboutPurposeP1, base.aboutPurposeP1),
    aboutPurposeP2: strField(sd.aboutPurposeP2, base.aboutPurposeP2),
    aboutFeaturesTitle: strField(sd.aboutFeaturesTitle, base.aboutFeaturesTitle),
    aboutParticipationTitle: strField(sd.aboutParticipationTitle, base.aboutParticipationTitle),
    aboutAduanCardTitle: strField(sd.aboutAduanCardTitle, base.aboutAduanCardTitle),
    aboutAduanCardDesc: strField(sd.aboutAduanCardDesc, base.aboutAduanCardDesc),
    aboutDonasiCardTitle: strField(sd.aboutDonasiCardTitle, base.aboutDonasiCardTitle),
    aboutDonasiCardDesc: strField(sd.aboutDonasiCardDesc, base.aboutDonasiCardDesc),
    aboutText: String(sd.aboutText ?? base.aboutText),
    contactInfo: String(sd.contactInfo ?? base.contactInfo),
    footerNote: String(sd.footerNote ?? base.footerNote),
    footerCredit: String(sd.footerCredit ?? base.footerCredit),
    reportIntroText: String(sd.reportIntroText ?? base.reportIntroText),
    donationPageLabel: strField(sd.donationPageLabel, base.donationPageLabel),
    donationTitle: String(sd.donationTitle ?? base.donationTitle),
    donationDescription: String(sd.donationDescription ?? base.donationDescription),
    donationBankName: String(sd.donationBankName ?? base.donationBankName),
    donationAccountNumber: String(sd.donationAccountNumber ?? base.donationAccountNumber),
    donationAccountHolder: String(sd.donationAccountHolder ?? base.donationAccountHolder),
    donationQrisUrl: httpsOr(sd.donationQrisUrl, base.donationQrisUrl),
    donationContactNote: String(sd.donationContactNote ?? base.donationContactNote),
    enableAiLensTab:
      typeof sd.enableAiLensTab === 'boolean' ? sd.enableAiLensTab : base.enableAiLensTab,
    enableLabTab: typeof sd.enableLabTab === 'boolean' ? sd.enableLabTab : base.enableLabTab,
    enableDonationTab:
      typeof sd.enableDonationTab === 'boolean' ? sd.enableDonationTab : base.enableDonationTab,
    updatedAt: new Date().toISOString(),
  });
}

export async function fetchPublicCloudSnapshot(
  localBase: StrataStoreSnapshot,
  includeAdminPrivate = false
): Promise<StrataStoreSnapshot | null> {
  if (!isSupabaseConfigured || !supabase) return null;

  const hQuery = supabase.from('public_heritages').select('*').limit(100);
  const aQuery = includeAdminPrivate
    ? supabase.from('articles').select('*').limit(100)
    : supabase.from('articles').select('*').eq('status_publikasi', 'Publikasi').limit(100);
  const sQuery = supabase.from('site_settings').select('data').eq('id', 'global').maybeSingle();
  const pQuery = supabase.from('ai_presets').select('*').limit(50);

  const [hRes, aRes, sRes, presetRes] = await Promise.all([hQuery, aQuery, sQuery, pQuery]);

  if (hRes.error) throw new Error(hRes.error.message);
  if (aRes.error) throw new Error(aRes.error.message);

  const { data: sessionData } = await supabase.auth.getSession();
  let studyRows: Record<string, unknown>[] = [];
  if (sessionData.session?.user) {
    const mQuery = includeAdminPrivate
      ? supabase.from('study_materials').select('*').order('urutan', { ascending: true }).limit(100)
      : supabase
          .from('study_materials')
          .select('*')
          .eq('status_publikasi', 'Publikasi')
          .order('urutan', { ascending: true })
          .limit(100);
    const mRes = await mQuery;
    if (!mRes.error && Array.isArray(mRes.data)) {
      studyRows = mRes.data as Record<string, unknown>[];
    }
  }

  const hRows = (hRes.data ?? []) as Record<string, unknown>[];
  const aRows = (aRes.data ?? []) as Record<string, unknown>[];
  const presetRows = ((presetRes.data ?? []) as Record<string, unknown>[]);
  const settingsData = (sRes.data?.data ?? null) as Record<string, unknown> | null;

  if (
    hRows.length === 0 &&
    aRows.length === 0 &&
    !settingsData &&
    presetRows.length === 0 &&
    studyRows.length === 0
  ) {
    return null;
  }

  const privateCoords = new Map<string, { lat: number | null; lng: number | null; mapsUrl: string }>();
  if (includeAdminPrivate) {
    const privRes = await supabase.from('admin_heritages_private').select('*').limit(100);
    if (!privRes.error && Array.isArray(privRes.data)) {
      for (const d of privRes.data as Record<string, unknown>[]) {
        const hid = String(d.heritage_id ?? '');
        if (!hid) continue;
        privateCoords.set(hid, {
          lat: typeof d.lat === 'number' ? d.lat : null,
          lng: typeof d.lng === 'number' ? d.lng : null,
          mapsUrl: typeof d.maps_url === 'string' ? d.maps_url : '',
        });
      }
    }
  }

  const localById = new Map(localBase.heritages.map((h) => [h.id, h]));
  const cloudHeritages: HeritageRecord[] = [];
  for (const row of hRows) {
    const id = String(row.id ?? '');
    const mapped = mapHeritageRow(row, localById.get(id), privateCoords.get(id));
    if (mapped) cloudHeritages.push(mapped);
  }

  const cloudArticles = aRows.map(mapArticleRow);
  const cloudPresets = presetRows.map(mapPresetRow);
  const cloudStudies = studyRows.map(mapStudyRow);

  const baseSettings = localBase.settings ?? DEFAULT_SETTINGS;
  const settings = settingsData ? mergeSettingsFromCloud(settingsData, baseSettings) : baseSettings;

  const cloudHeritageIds = new Set(cloudHeritages.map((h) => h.id));
  const mergedHeritages = [
    ...cloudHeritages,
    ...localBase.heritages.filter((h) => !cloudHeritageIds.has(h.id)),
  ];

  const cloudArticleIds = new Set(cloudArticles.map((a) => a.id));
  const mergedArticles = [
    ...cloudArticles,
    ...localBase.articles.filter((a) => !cloudArticleIds.has(a.id)),
  ];

  const cloudPresetIds = new Set(cloudPresets.map((p) => p.id));
  const mergedPresets = [
    ...cloudPresets,
    ...(localBase.aiPresets ?? []).filter((p) => !cloudPresetIds.has(p.id)),
  ];

  const cloudStudyIds = new Set(cloudStudies.map((m) => m.id));
  const mergedStudies = [
    ...cloudStudies,
    ...(localBase.studyMaterials ?? []).filter((m) => !cloudStudyIds.has(m.id)),
  ];

  return {
    schemaVersion: '3.1.0',
    updatedAt: new Date().toISOString(),
    heritages: cloudHeritages.length > 0 ? mergedHeritages : localBase.heritages,
    articles: cloudArticles.length > 0 ? mergedArticles : localBase.articles,
    aiPresets:
      cloudPresets.length > 0
        ? mergedPresets
        : localBase.aiPresets.length > 0
          ? localBase.aiPresets
          : SEED_AI_PRESETS,
    studyMaterials: (cloudStudies.length > 0 ? mergedStudies : localBase.studyMaterials).sort(
      (a, b) => a.urutan - b.urutan
    ),
    settings,
  };
}

// ============================================================
// PAYLOAD BUILDERS
// ============================================================
function safeLat(v: number | null | undefined): number | null {
  return typeof v === 'number' && Number.isFinite(v) && v >= -5 && v <= 5 ? v : null;
}

function safeLng(v: number | null | undefined): number | null {
  return typeof v === 'number' && Number.isFinite(v) && v >= 113 && v <= 120 ? v : null;
}

function buildPublicHeritageRow(h: HeritageRecord, uid: string) {
  const isRestricted =
    h.keteranganDetail.statusHukum === 'ODCB' ||
    h.rawanPenjarahan ||
    h.mapVisibility === 'terkabur_ketat';

  const skippedBase64Fotos = h.foto.filter(
    (f) => typeof f.src === 'string' && !f.src.startsWith('https://')
  ).length;

  const cleanLat = safeLat(h.koordinat.lat);
  const cleanLng = safeLng(h.koordinat.lng);
  const validYear =
    typeof h.tahunSumber === 'number' &&
    Number.isInteger(h.tahunSumber) &&
    h.tahunSumber >= 1800 &&
    h.tahunSumber <= 2100
      ? h.tahunSumber
      : null;
  const validRadius =
    typeof h.radiusKaburKm === 'number' &&
    Number.isFinite(h.radiusKaburKm) &&
    h.radiusKaburKm >= 0 &&
    h.radiusKaburKm <= 100
      ? h.radiusKaburKm
      : null;

  const id = sanitizeDocId(h.id);
  const row = {
    id,
    nama: clampStr(h.nama, 240) || 'Tanpa Judul',
    nomor_tercatat: {
      idRegnas: clampStr(h.nomorTercatat.idRegnas, 120),
      nomorSK: clampStr(h.nomorTercatat.nomorSK, 200),
      nomorInventaris: clampStr(h.nomorTercatat.nomorInventaris, 120),
      nomorLainnya: clampStr(h.nomorTercatat.nomorLainnya, 120),
    },
    foto_urls: sanitizeFotosForCloud(h.foto),
    deskripsi: clampStr(h.deskripsi, 6000),
    keterangan_detail: {
      jenisObjek: h.keteranganDetail.jenisObjek,
      statusHukum: h.keteranganDetail.statusHukum,
      peringkatPenetapan: h.keteranganDetail.peringkatPenetapan,
      kabKota: h.keteranganDetail.kabKota,
      kecamatan: clampStr(h.keteranganDetail.kecamatan, 120),
      desaKelurahan: clampStr(h.keteranganDetail.desaKelurahan, 120),
      lokasiAlamat: clampStr(h.keteranganDetail.lokasiAlamat, 300),
      periodisasi: clampStr(h.keteranganDetail.periodisasi, 160),
      bahanMaterial: clampStr(h.keteranganDetail.bahanMaterial, 400),
      dimensiUkuran: clampStr(h.keteranganDetail.dimensiUkuran, 200),
      jumlahKoleksiWadah: clampStr(h.keteranganDetail.jumlahKoleksiWadah, 200),
      kondisiFisik: clampStr(h.keteranganDetail.kondisiFisik, 400),
      statusPengelolaan: clampStr(h.keteranganDetail.statusPengelolaan, 200),
      ancamanFisik: clampStr(h.keteranganDetail.ancamanFisik, 600),
      catatanKeterangan: clampStr(h.keteranganDetail.catatanKeterangan, 1000),
    },
    sumber_dokumen: clampStr(h.sumberDokumen, 400),
    tahun_sumber: validYear,
    sumber_halaman: clampStr(h.sumberHalaman, 80),
    catatan_status_data: clampStr(h.catatanStatusData, 1500),
    verification_status: h.verificationStatus,
    etika_kunjungan: clampStr(h.etikaKunjungan, 1200),
    lat: isRestricted ? null : cleanLat,
    lng: isRestricted ? null : cleanLng,
    map_visibility: isRestricted ? 'terkabur_ketat' : 'publik_presisi',
    radius_kabur_km: validRadius,
    maps_url: isRestricted ? '' : safeHttpsUrl(h.mapsUrl, 500),
    rawan_penjarahan: h.rawanPenjarahan,
    izinkan_lensa_ai: h.izinkanLensaAi,
    era_acuan_ai: clampStr(h.eraAcuanAi, 160),
    prompt_atmosfer_ai: clampStr(h.promptAtmosferAi, 500),
    featured_home: h.featuredHome,
    owner_id: uid,
    updated_at: new Date().toISOString(),
  };

  return { id, isRestricted, cleanLat, cleanLng, skippedBase64Fotos, row };
}

function buildArticleRow(a: NewsArticle, uid: string) {
  const id = sanitizeDocId(a.id);
  return {
    id,
    row: {
      id,
      judul: clampStr(a.judul, 240) || 'Tanpa Judul',
      kategori: a.kategori,
      ringkasan: clampStr(a.ringkasan, 600),
      isi: clampStr(a.isi, 12000),
      tanggal: /^\d{4}-\d{2}-\d{2}$/.test(a.tanggal) ? a.tanggal : '2026-12-27',
      kab_kota: a.kabKota,
      related_heritage_id: clampStr(a.relatedHeritageId, 128),
      sumber_dokumen: clampStr(a.sumberDokumen, 400),
      cover_image_url: safeHttpsUrl(a.coverImageUrl, 800),
      status_publikasi: a.statusPublikasi,
      owner_id: uid,
      updated_at: new Date().toISOString(),
    },
  };
}

function buildSettingsJsonPayload(settings: SiteSettings, uid: string) {
  return {
    siteName: clampStr(settings.siteName, 120) || 'Jejak Benua Heritage',
    siteTagline: clampStr(settings.siteTagline, 160),
    siteLogoUrl: safeHttpsUrl(settings.siteLogoUrl, 800),
    siteLogoAlt: clampStr(settings.siteLogoAlt, 160),
    heroLabel: clampStr(settings.heroLabel, 160),
    heroTitle: clampStr(settings.heroTitle, 240) || 'Jejak Benua Heritage',
    heroSubtitle: clampStr(settings.heroSubtitle, 600),
    heroCtaPrimary: clampStr(settings.heroCtaPrimary, 80),
    heroCtaSecondary: clampStr(settings.heroCtaSecondary, 100),
    heroImageUrl: safeHttpsUrl(settings.heroImageSrc, 800),
    heroImageCaption: clampStr(settings.heroImageCaption, 240),
    heroImageCredit: clampStr(settings.heroImageCredit, 200),
    homeFeaturedLabel: clampStr(settings.homeFeaturedLabel, 120),
    homeFeaturedTitle: clampStr(settings.homeFeaturedTitle, 160),
    homeCategoriesLabel: clampStr(settings.homeCategoriesLabel, 120),
    homeCategoriesTitle: clampStr(settings.homeCategoriesTitle, 160),
    homeCategoriesDesc: clampStr(settings.homeCategoriesDesc, 400),
    homeLabTitle: clampStr(settings.homeLabTitle, 160),
    homeLabDesc: clampStr(settings.homeLabDesc, 500),
    homeLensTitle: clampStr(settings.homeLensTitle, 160),
    homeLensDesc: clampStr(settings.homeLensDesc, 500),
    homeNewsLabel: clampStr(settings.homeNewsLabel, 120),
    homeNewsTitle: clampStr(settings.homeNewsTitle, 160),
    homeSupportTitle: clampStr(settings.homeSupportTitle, 160),
    homeSupportDesc: clampStr(settings.homeSupportDesc, 300),
    closingBannerLabel: clampStr(settings.closingBannerLabel, 120),
    closingBannerTitle: clampStr(settings.closingBannerTitle, 240),
    closingBannerDesc: clampStr(settings.closingBannerDesc, 500),
    bannerClosingUrl: safeHttpsUrl(settings.bannerClosingUrl, 800),
    bannerLabUrl: safeHttpsUrl(settings.bannerLabUrl, 800),
    bannerAiLensUrl: safeHttpsUrl(settings.bannerAiLensUrl, 800),
    bannerAboutUrl: safeHttpsUrl(settings.bannerAboutUrl, 800),
    bannerAduanUrl: safeHttpsUrl(settings.bannerAduanUrl, 800),
    bannerDonasiUrl: safeHttpsUrl(settings.bannerDonasiUrl, 800),
    categoryImgBenda: safeHttpsUrl(settings.categoryImgBenda, 800),
    categoryImgBangunan: safeHttpsUrl(settings.categoryImgBangunan, 800),
    categoryImgStruktur: safeHttpsUrl(settings.categoryImgStruktur, 800),
    categoryImgSitus: safeHttpsUrl(settings.categoryImgSitus, 800),
    categoryImgKawasan: safeHttpsUrl(settings.categoryImgKawasan, 800),
    indexPageLabel: clampStr(settings.indexPageLabel, 160),
    indexPageTitle: clampStr(settings.indexPageTitle, 200),
    newsPageLabel: clampStr(settings.newsPageLabel, 160),
    newsPageTitle: clampStr(settings.newsPageTitle, 200),
    labPageLabel: clampStr(settings.labPageLabel, 160),
    labPageTitle: clampStr(settings.labPageTitle, 200),
    labPageDesc: clampStr(settings.labPageDesc, 600),
    aiLensLabel: clampStr(settings.aiLensLabel, 160),
    aiLensTitle: clampStr(settings.aiLensTitle, 200),
    aiLensDesc: clampStr(settings.aiLensDesc, 600),
    reportPageLabel: clampStr(settings.reportPageLabel, 160),
    reportPageTitle: clampStr(settings.reportPageTitle, 200),
    aboutPageLabel: clampStr(settings.aboutPageLabel, 160),
    aboutPageTitle: clampStr(settings.aboutPageTitle, 200),
    aboutPageLead: clampStr(settings.aboutPageLead, 800),
    aboutPurposeTitle: clampStr(settings.aboutPurposeTitle, 160),
    aboutPurposeP1: clampStr(settings.aboutPurposeP1, 800),
    aboutPurposeP2: clampStr(settings.aboutPurposeP2, 800),
    aboutFeaturesTitle: clampStr(settings.aboutFeaturesTitle, 160),
    aboutParticipationTitle: clampStr(settings.aboutParticipationTitle, 160),
    aboutAduanCardTitle: clampStr(settings.aboutAduanCardTitle, 160),
    aboutAduanCardDesc: clampStr(settings.aboutAduanCardDesc, 600),
    aboutDonasiCardTitle: clampStr(settings.aboutDonasiCardTitle, 160),
    aboutDonasiCardDesc: clampStr(settings.aboutDonasiCardDesc, 600),
    aboutText: clampStr(settings.aboutText, 1200),
    contactInfo: clampStr(settings.contactInfo, 300),
    footerNote: clampStr(settings.footerNote, 400),
    footerCredit: clampStr(settings.footerCredit, 400),
    reportIntroText: clampStr(settings.reportIntroText, 600),
    donationPageLabel: clampStr(settings.donationPageLabel, 160),
    donationTitle: clampStr(settings.donationTitle, 200),
    donationDescription: clampStr(settings.donationDescription, 1000),
    donationBankName: clampStr(settings.donationBankName, 120),
    donationAccountNumber: clampStr(settings.donationAccountNumber, 80),
    donationAccountHolder: clampStr(settings.donationAccountHolder, 160),
    donationQrisUrl: safeHttpsUrl(settings.donationQrisUrl, 800),
    donationContactNote: clampStr(settings.donationContactNote, 600),
    enableAiLensTab: Boolean(settings.enableAiLensTab),
    enableLabTab: Boolean(settings.enableLabTab),
    enableDonationTab: Boolean(settings.enableDonationTab),
    updatedBy: uid,
    updatedAt: new Date().toISOString(),
  };
}

// ============================================================
// HERITAGE & ARTICLE CRUD
// ============================================================
export async function saveSingleHeritageToCloud(
  h: HeritageRecord,
  user: AppUser
): Promise<{ skippedBase64Fotos: number }> {
  const client = requireSupabase();
  const { id, isRestricted, cleanLat, cleanLng, skippedBase64Fotos, row } = buildPublicHeritageRow(
    h,
    user.id
  );

  const { error } = await client.from('public_heritages').upsert(row, { onConflict: 'id' });
  if (error) throw new Error(error.message);

  if (isRestricted && (cleanLat !== null || cleanLng !== null || h.mapsUrl)) {
    const { error: privError } = await client.from('admin_heritages_private').upsert(
      {
        heritage_id: id,
        lat: cleanLat,
        lng: cleanLng,
        maps_url: safeHttpsUrl(h.mapsUrl, 500),
        catatan_internal: clampStr(h.catatanStatusData, 2000),
        owner_id: user.id,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'heritage_id' }
    );
    if (privError) throw new Error(privError.message);
  }

  return { skippedBase64Fotos };
}

export async function deleteHeritageFromCloud(idRaw: string): Promise<void> {
  const client = requireSupabase();
  const id = sanitizeDocId(idRaw);
  const { error } = await client.from('public_heritages').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function saveSingleArticleToCloud(a: NewsArticle, user: AppUser): Promise<void> {
  const client = requireSupabase();
  const { row } = buildArticleRow(a, user.id);
  const { error } = await client.from('articles').upsert(row, { onConflict: 'id' });
  if (error) throw new Error(error.message);
}

export async function deleteArticleFromCloud(idRaw: string): Promise<void> {
  const client = requireSupabase();
  const id = sanitizeDocId(idRaw);
  const { error } = await client.from('articles').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function saveSettingsToCloud(settings: SiteSettings, user: AppUser): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('site_settings').upsert(
    {
      id: 'global',
      data: buildSettingsJsonPayload(settings, user.id),
      updated_by: user.id,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' }
  );
  if (error) throw new Error(error.message);
}

// ============================================================
// STUDY MATERIALS CRUD (Ruang Kajian)
// ============================================================
export async function fetchStudyMaterialsFromCloud(
  includeDrafts = false
): Promise<StudyMaterialRecord[]> {
  if (!isSupabaseConfigured || !supabase) return [];
  const q = includeDrafts
    ? supabase.from('study_materials').select('*').order('urutan', { ascending: true }).limit(100)
    : supabase
        .from('study_materials')
        .select('*')
        .eq('status_publikasi', 'Publikasi')
        .order('urutan', { ascending: true })
        .limit(100);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return ((data ?? []) as Record<string, unknown>[]).map(mapStudyRow);
}

export async function saveStudyMaterialToCloud(
  item: StudyMaterialRecord,
  user: AppUser
): Promise<void> {
  const client = requireSupabase();
  const id = sanitizeDocId(item.id);
  const { error } = await client.from('study_materials').upsert(
    {
      id,
      kode: clampStr(item.kode, 40),
      judul: clampStr(item.judul, 240) || 'Tanpa Judul',
      kategori: item.kategori,
      ringkasan: clampStr(item.ringkasan, 600),
      isi: clampStr(item.isi, 12000),
      sumber: clampStr(item.sumber, 400),
      status_publikasi: item.statusPublikasi,
      urutan: Number.isFinite(item.urutan) ? Math.min(9999, Math.max(0, Math.round(item.urutan))) : 0,
      owner_id: user.id,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' }
  );
  if (error) throw new Error(error.message);
}

export async function deleteStudyMaterialFromCloud(idRaw: string): Promise<void> {
  const client = requireSupabase();
  const id = sanitizeDocId(idRaw);
  const { error } = await client.from('study_materials').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// ============================================================
// AI PRESETS CRUD (Lensa Waktu)
// ============================================================
export async function saveAiPresetToCloud(preset: AiPreset, user: AppUser): Promise<void> {
  const client = requireSupabase();
  const id = sanitizeDocId(preset.id);
  const { error } = await client.from('ai_presets').upsert(
    {
      id,
      nama: clampStr(preset.nama, 120) || 'Preset Baru',
      family: preset.family,
      era_label: clampStr(preset.eraLabel, 100),
      deskripsi: clampStr(preset.deskripsi, 400),
      prompt_instruksi: clampStr(preset.promptInstruksi, 800),
      tone_filter: preset.toneFilter,
      aktif: Boolean(preset.aktif),
      owner_id: user.id,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' }
  );
  if (error) throw new Error(error.message);
}

export async function deleteAiPresetFromCloud(idRaw: string): Promise<void> {
  const client = requireSupabase();
  const id = sanitizeDocId(idRaw);
  const { error } = await client.from('ai_presets').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// ============================================================
// FULL BATCH PUSH (Admin Manual Action)
// ============================================================
export async function pushSnapshotToCloud(
  snapshot: StrataStoreSnapshot,
  user: AppUser
): Promise<{
  heritagesCount: number;
  articlesCount: number;
  studyCount: number;
  presetsCount: number;
  skippedBase64Fotos: number;
}> {
  const client = requireSupabase();
  let skippedBase64Fotos = 0;

  const publicRows: Record<string, unknown>[] = [];
  const privateRows: Record<string, unknown>[] = [];

  for (const h of snapshot.heritages.slice(0, 100)) {
    const { id, isRestricted, cleanLat, cleanLng, skippedBase64Fotos: skipped, row } =
      buildPublicHeritageRow(h, user.id);
    skippedBase64Fotos += skipped;
    publicRows.push(row);
    if (isRestricted && (cleanLat !== null || cleanLng !== null || h.mapsUrl)) {
      privateRows.push({
        heritage_id: id,
        lat: cleanLat,
        lng: cleanLng,
        maps_url: safeHttpsUrl(h.mapsUrl, 500),
        catatan_internal: clampStr(h.catatanStatusData, 2000),
        owner_id: user.id,
        updated_at: new Date().toISOString(),
      });
    }
  }

  if (publicRows.length > 0) {
    const { error } = await client.from('public_heritages').upsert(publicRows, { onConflict: 'id' });
    if (error) throw new Error(error.message);
  }
  if (privateRows.length > 0) {
    const { error } = await client
      .from('admin_heritages_private')
      .upsert(privateRows, { onConflict: 'heritage_id' });
    if (error) throw new Error(error.message);
  }

  const articleRows = snapshot.articles.slice(0, 100).map((a) => buildArticleRow(a, user.id).row);
  if (articleRows.length > 0) {
    const { error } = await client.from('articles').upsert(articleRows, { onConflict: 'id' });
    if (error) throw new Error(error.message);
  }

  const studyRows = (snapshot.studyMaterials ?? []).slice(0, 100).map((m) => ({
    id: sanitizeDocId(m.id),
    kode: clampStr(m.kode, 40),
    judul: clampStr(m.judul, 240) || 'Tanpa Judul',
    kategori: m.kategori,
    ringkasan: clampStr(m.ringkasan, 600),
    isi: clampStr(m.isi, 12000),
    sumber: clampStr(m.sumber, 400),
    status_publikasi: m.statusPublikasi,
    urutan: Number.isFinite(m.urutan) ? Math.round(m.urutan) : 0,
    owner_id: user.id,
    updated_at: new Date().toISOString(),
  }));
  if (studyRows.length > 0) {
    const { error } = await client.from('study_materials').upsert(studyRows, { onConflict: 'id' });
    if (error) throw new Error(error.message);
  }

  const presetRows = (snapshot.aiPresets ?? []).slice(0, 50).map((p) => ({
    id: sanitizeDocId(p.id),
    nama: clampStr(p.nama, 120) || 'Preset',
    family: p.family,
    era_label: clampStr(p.eraLabel, 100),
    deskripsi: clampStr(p.deskripsi, 400),
    prompt_instruksi: clampStr(p.promptInstruksi, 800),
    tone_filter: p.toneFilter,
    aktif: Boolean(p.aktif),
    owner_id: user.id,
    updated_at: new Date().toISOString(),
  }));
  if (presetRows.length > 0) {
    const { error } = await client.from('ai_presets').upsert(presetRows, { onConflict: 'id' });
    if (error) throw new Error(error.message);
  }

  await saveSettingsToCloud(snapshot.settings, user);

  return {
    heritagesCount: publicRows.length,
    articlesCount: articleRows.length,
    studyCount: studyRows.length,
    presetsCount: presetRows.length,
    skippedBase64Fotos,
  };
}

// ============================================================
// CITIZEN REPORTS / ADUAN (Authenticated + True Anonymity)
// ============================================================
export function generateReportTicket(): string {
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `ADU-${ymd}-${rand}`;
}

export async function submitCitizenReportToCloud(
  payload: {
    kategoriAduan: ReportCategory;
    namaObjek: string;
    kabKota: KaltimRegency;
    lokasiUmum?: string;
    urgensi: ReportUrgency;
    uraian: string;
    buktiUrl?: string;
    isAnonim: boolean;
    pelaporNama?: string;
  },
  user: AppUser
): Promise<{ id: string; ticketNumber: string }> {
  const client = requireSupabase();
  const id = `adu-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const ticketNumber = generateReportTicket();
  const isAnonim = Boolean(payload.isAnonim);
  const nowIso = new Date().toISOString();

  const { error } = await client.from('citizen_reports').insert({
    id,
    ticket_number: ticketNumber,
    kategori_aduan: payload.kategoriAduan,
    nama_objek: clampStr(payload.namaObjek, 200),
    kab_kota: payload.kabKota,
    lokasi_umum: clampStr(payload.lokasiUmum, 300),
    urgensi: payload.urgensi,
    uraian: clampStr(payload.uraian, 3000),
    bukti_url: safeHttpsUrl(payload.buktiUrl, 800),
    is_anonim: isAnonim,
    pelapor_nama: isAnonim ? '' : clampStr(payload.pelaporNama || user.displayName || '', 120),
    pelapor_email: isAnonim ? '' : clampStr(user.email || '', 160),
    status: 'Baru',
    catatan_admin: '',
    owner_id: user.id,
    created_at: nowIso,
    updated_at: nowIso,
  });
  if (error) throw new Error(error.message);

  const notifId = `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  await client
    .from('admin_notifications')
    .insert({
      id: notifId,
      type: 'report_aduan',
      ref_id: id,
      title: clampStr(`Aduan Baru: ${payload.namaObjek}`, 220),
      summary: clampStr(
        `${payload.kategoriAduan} · ${payload.kabKota} · Urgensi ${payload.urgensi}`,
        500
      ),
      sender_label: isAnonim
        ? 'Anonim'
        : clampStr(payload.pelaporNama || user.displayName || 'Pelapor', 120),
      has_attachment: Boolean(payload.buktiUrl),
      file_name: '',
      is_read: false,
      owner_id: user.id,
      created_at: nowIso,
    })
    .then(() => undefined, () => undefined);

  return { id, ticketNumber };
}

function mapReportRow(row: Record<string, unknown>): CitizenReportRecord {
  const isAnonim = Boolean(row.is_anonim);
  return {
    id: String(row.id ?? ''),
    ticketNumber: String(row.ticket_number ?? row.id ?? ''),
    kategoriAduan: (row.kategori_aduan ?? 'Temuan ODCB') as ReportCategory,
    namaObjek: String(row.nama_objek ?? ''),
    kabKota: (normalizeRegency(String(row.kab_kota ?? '')) ?? 'Kota Samarinda') as KaltimRegency,
    lokasiUmum: String(row.lokasi_umum ?? ''),
    urgensi: (row.urgensi ?? 'Sedang') as ReportUrgency,
    uraian: String(row.uraian ?? ''),
    buktiUrl: String(row.bukti_url ?? ''),
    isAnonim,
    pelaporNama: isAnonim ? '' : String(row.pelapor_nama ?? ''),
    pelaporEmail: isAnonim ? '' : String(row.pelapor_email ?? ''),
    status: (row.status ?? 'Baru') as ReportStatus,
    catatanAdmin: String(row.catatan_admin ?? ''),
    ownerId: String(row.owner_id ?? ''),
    createdAt: toIsoString(row.created_at),
    updatedAt: toIsoString(row.updated_at),
  };
}

export async function fetchMyReportsFromCloud(user: AppUser): Promise<CitizenReportRecord[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('citizen_reports')
    .select('*')
    .eq('owner_id', user.id)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw new Error(error.message);
  return ((data ?? []) as Record<string, unknown>[]).map(mapReportRow);
}

export async function fetchAllReportsForAdmin(): Promise<CitizenReportRecord[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('citizen_reports')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw new Error(error.message);
  return ((data ?? []) as Record<string, unknown>[]).map(mapReportRow);
}

export async function updateReportStatusInCloud(
  idRaw: string,
  status: ReportStatus,
  catatanAdmin: string
): Promise<void> {
  const client = requireSupabase();
  const id = sanitizeDocId(idRaw);
  const { error } = await client
    .from('citizen_reports')
    .update({
      status,
      catatan_admin: clampStr(catatanAdmin, 1500),
      updated_at: new Date().toISOString(),
    })
    .eq('id', id);
  if (error) throw new Error(error.message);
}

export async function deleteReportFromCloud(idRaw: string): Promise<void> {
  const client = requireSupabase();
  const id = sanitizeDocId(idRaw);
  const { error } = await client.from('citizen_reports').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// ============================================================
// INFORMATION & RECORD CONTRIBUTIONS / KONTRIBUSI INFORMASI
// ============================================================
const VALID_CONTRIBUTION_CATEGORIES: ContributionCategory[] = [
  'Informasi Terbaru',
  'Catatan & Sejarah Lokal',
  'Foto / Dokumen Arsip',
  'Koreksi / Pelengkap Data',
  'Lainnya',
];

export async function submitDonationToCloud(
  payload: {
    judulInformasi: string;
    jenisKontribusi: ContributionCategory;
    kabKota?: string;
    objekTerkait?: string;
    sumberReferensi?: string;
    namaDonatur?: string;
    isAnonim: boolean;
    pesan: string;
    buktiUrl?: string;
    submissionMode?: 'form' | 'word';
    wordFileName?: string;
    wordFileSize?: number;
    wordFileMime?: string;
    wordFileBase64?: string;
  },
  user: AppUser
): Promise<{ id: string; record: DonationRecord }> {
  const client = requireSupabase();
  const id = `info-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const isAnonim = Boolean(payload.isAnonim);
  const hasWord = Boolean(payload.wordFileBase64 && payload.wordFileName);
  const cleanName = isAnonim
    ? 'Anonim'
    : clampStr(payload.namaDonatur || user.displayName || 'Kontributor', 120);
  const cleanJudul = clampStr(payload.judulInformasi, 200);
  const cleanPesan = clampStr(payload.pesan, 3000);
  const mode = payload.submissionMode ?? (hasWord ? 'word' : 'form');
  const driveStatus: DriveSyncStatus = hasWord ? 'pending' : 'not_applicable';
  const emailStatus: EmailSyncStatus = hasWord ? 'pending' : 'not_applicable';
  const nowIso = new Date().toISOString();

  const { error } = await client.from('donations').insert({
    id,
    judul_informasi: cleanJudul,
    jenis_kontribusi: payload.jenisKontribusi,
    kab_kota: clampStr(payload.kabKota, 80),
    objek_terkait: clampStr(payload.objekTerkait, 200),
    sumber_referensi: clampStr(payload.sumberReferensi, 300),
    nama_donatur: cleanName,
    is_anonim: isAnonim,
    pesan: cleanPesan,
    bukti_url: safeHttpsUrl(payload.buktiUrl, 800),
    submission_mode: mode,
    word_file_name: clampStr(payload.wordFileName, 200),
    word_file_size:
      typeof payload.wordFileSize === 'number' ? Math.max(0, Math.round(payload.wordFileSize)) : 0,
    word_file_mime: clampStr(payload.wordFileMime, 160),
    word_file_base64: (payload.wordFileBase64 ?? '').slice(0, 980000),
    drive_sync_status: driveStatus,
    drive_file_id: '',
    drive_file_url: '',
    email_sync_status: emailStatus,
    sync_error: '',
    status: 'Menunggu Verifikasi',
    catatan_admin: '',
    owner_id: user.id,
    created_at: nowIso,
    updated_at: nowIso,
  });
  if (error) throw new Error(error.message);

  const notifId = `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  await client
    .from('admin_notifications')
    .insert({
      id: notifId,
      type: hasWord ? 'contribution_word' : 'contribution_form',
      ref_id: id,
      title: clampStr(
        hasWord ? `Berkas Word Baru: ${cleanJudul}` : `Kontribusi Baru: ${cleanJudul}`,
        220
      ),
      summary: clampStr(
        `${payload.jenisKontribusi}${payload.kabKota ? ` · ${payload.kabKota}` : ''}${
          hasWord ? ` · Berkas: ${payload.wordFileName}` : ''
        }`,
        500
      ),
      sender_label: cleanName,
      has_attachment: hasWord,
      file_name: clampStr(payload.wordFileName, 200),
      is_read: false,
      owner_id: user.id,
      created_at: nowIso,
    })
    .then(() => undefined, () => undefined);

  return {
    id,
    record: {
      id,
      judulInformasi: cleanJudul,
      jenisKontribusi: payload.jenisKontribusi,
      kabKota: clampStr(payload.kabKota, 80),
      objekTerkait: clampStr(payload.objekTerkait, 200),
      sumberReferensi: clampStr(payload.sumberReferensi, 300),
      namaDonatur: cleanName,
      isAnonim,
      pesan: cleanPesan,
      buktiUrl: safeHttpsUrl(payload.buktiUrl, 800),
      submissionMode: mode,
      wordFileName: clampStr(payload.wordFileName, 200),
      wordFileSize:
        typeof payload.wordFileSize === 'number' ? Math.max(0, Math.round(payload.wordFileSize)) : 0,
      wordFileMime: clampStr(payload.wordFileMime, 160),
      wordFileBase64: (payload.wordFileBase64 ?? '').slice(0, 980000),
      driveSyncStatus: driveStatus,
      driveFileId: '',
      driveFileUrl: '',
      emailSyncStatus: emailStatus,
      syncError: '',
      status: 'Menunggu Verifikasi',
      catatanAdmin: '',
      ownerId: user.id,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  };
}

function mapDonationRow(row: Record<string, unknown>): DonationRecord {
  const isAnonim = Boolean(row.is_anonim);
  const rawCat = String(row.jenis_kontribusi ?? '');
  const jenisKontribusi = VALID_CONTRIBUTION_CATEGORIES.includes(rawCat as ContributionCategory)
    ? (rawCat as ContributionCategory)
    : 'Informasi Terbaru';

  return {
    id: String(row.id ?? ''),
    judulInformasi: String(row.judul_informasi ?? '').trim() || 'Kontribusi Informasi',
    jenisKontribusi,
    kabKota: String(row.kab_kota ?? ''),
    objekTerkait: String(row.objek_terkait ?? ''),
    sumberReferensi: String(row.sumber_referensi ?? ''),
    namaDonatur: isAnonim ? 'Anonim' : String(row.nama_donatur ?? 'Kontributor'),
    isAnonim,
    pesan: String(row.pesan ?? ''),
    buktiUrl: String(row.bukti_url ?? ''),
    submissionMode: row.submission_mode === 'word' ? 'word' : 'form',
    wordFileName: String(row.word_file_name ?? ''),
    wordFileSize: typeof row.word_file_size === 'number' ? row.word_file_size : 0,
    wordFileMime: String(row.word_file_mime ?? ''),
    wordFileBase64: String(row.word_file_base64 ?? ''),
    driveSyncStatus: (row.drive_sync_status ?? 'not_applicable') as DriveSyncStatus,
    driveFileId: String(row.drive_file_id ?? ''),
    driveFileUrl: String(row.drive_file_url ?? ''),
    emailSyncStatus: (row.email_sync_status ?? 'not_applicable') as EmailSyncStatus,
    syncError: String(row.sync_error ?? ''),
    status: (row.status ?? 'Menunggu Verifikasi') as DonationStatus,
    catatanAdmin: String(row.catatan_admin ?? ''),
    ownerId: String(row.owner_id ?? ''),
    createdAt: toIsoString(row.created_at),
    updatedAt: toIsoString(row.updated_at),
  };
}

export async function fetchMyDonationsFromCloud(user: AppUser): Promise<DonationRecord[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('donations')
    .select('*')
    .eq('owner_id', user.id)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw new Error(error.message);
  return ((data ?? []) as Record<string, unknown>[]).map(mapDonationRow);
}

export async function fetchAllDonationsForAdmin(): Promise<DonationRecord[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('donations')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw new Error(error.message);
  return ((data ?? []) as Record<string, unknown>[]).map(mapDonationRow);
}

export async function updateDonationStatusInCloud(
  idRaw: string,
  status: DonationStatus,
  catatanAdmin: string
): Promise<void> {
  const client = requireSupabase();
  const id = sanitizeDocId(idRaw);
  const { error } = await client
    .from('donations')
    .update({
      status,
      catatan_admin: clampStr(catatanAdmin, 800),
      updated_at: new Date().toISOString(),
    })
    .eq('id', id);
  if (error) throw new Error(error.message);
}

export async function updateDonationSyncStateInCloud(
  idRaw: string,
  patch: {
    driveSyncStatus?: DriveSyncStatus;
    driveFileId?: string;
    driveFileUrl?: string;
    emailSyncStatus?: EmailSyncStatus;
    syncError?: string;
  }
): Promise<void> {
  const client = requireSupabase();
  const id = sanitizeDocId(idRaw);
  const cleanPatch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (patch.driveSyncStatus !== undefined) cleanPatch.drive_sync_status = patch.driveSyncStatus;
  if (patch.driveFileId !== undefined) cleanPatch.drive_file_id = clampStr(patch.driveFileId, 200);
  if (patch.driveFileUrl !== undefined) cleanPatch.drive_file_url = safeHttpsUrl(patch.driveFileUrl, 500);
  if (patch.emailSyncStatus !== undefined) cleanPatch.email_sync_status = patch.emailSyncStatus;
  if (patch.syncError !== undefined) cleanPatch.sync_error = clampStr(patch.syncError, 400);

  const { error } = await client.from('donations').update(cleanPatch).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function deleteDonationFromCloud(idRaw: string): Promise<void> {
  const client = requireSupabase();
  const id = sanitizeDocId(idRaw);
  const { error } = await client.from('donations').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// ============================================================
// ADMIN NOTIFICATIONS & WORKSPACE INTEGRATION (ADMIN-ONLY)
// ============================================================
function mapNotificationRow(row: Record<string, unknown>): AdminNotificationRecord {
  const rawType = String(row.type ?? 'contribution_form');
  const type: AdminNotificationType =
    rawType === 'contribution_word' || rawType === 'report_aduan' ? rawType : 'contribution_form';
  return {
    id: String(row.id ?? ''),
    type,
    refId: String(row.ref_id ?? ''),
    title: String(row.title ?? 'Aktivitas Baru'),
    summary: String(row.summary ?? ''),
    senderLabel: String(row.sender_label ?? 'Pengguna'),
    hasAttachment: Boolean(row.has_attachment),
    fileName: String(row.file_name ?? ''),
    isRead: Boolean(row.is_read),
    ownerId: String(row.owner_id ?? ''),
    createdAt: toIsoString(row.created_at),
  };
}

export function subscribeAdminNotifications(
  onData: (items: AdminNotificationRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  if (!supabase) return () => {};
  const client = supabase;
  let active = true;

  const loadList = async () => {
    const { data, error } = await client
      .from('admin_notifications')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50);
    if (!active) return;
    if (error) {
      if (onError) onError(error);
      return;
    }
    onData(((data ?? []) as Record<string, unknown>[]).map(mapNotificationRow));
  };

  void loadList();

  const channel = client
    .channel('admin-notifications-feed')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'admin_notifications' },
      () => {
        void loadList();
      }
    )
    .subscribe();

  return () => {
    active = false;
    void client.removeChannel(channel);
  };
}

export async function markAdminNotificationRead(idRaw: string, isRead = true): Promise<void> {
  const client = requireSupabase();
  const id = sanitizeDocId(idRaw);
  const { error } = await client.from('admin_notifications').update({ is_read: isRead }).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function markAllAdminNotificationsRead(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const client = requireSupabase();
  const cleanIds = ids.slice(0, 50).map(sanitizeDocId);
  const { error } = await client
    .from('admin_notifications')
    .update({ is_read: true })
    .in('id', cleanIds);
  if (error) throw new Error(error.message);
}

export async function deleteAdminNotification(idRaw: string): Promise<void> {
  const client = requireSupabase();
  const id = sanitizeDocId(idRaw);
  const { error } = await client.from('admin_notifications').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function fetchAdminWorkspaceIntegration(): Promise<WorkspaceIntegrationConfig> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('admin_integrations')
    .select('*')
    .eq('id', 'workspace')
    .maybeSingle();

  if (error || !data) {
    return {
      driveFolderInput: '',
      driveFolderId: '',
      adminEmail: BOOTSTRAPPED_ADMIN_EMAIL,
      autoSyncEnabled: true,
    };
  }

  return {
    driveFolderInput: String(data.drive_folder_input ?? ''),
    driveFolderId: String(data.drive_folder_id ?? ''),
    adminEmail: String(data.admin_email ?? BOOTSTRAPPED_ADMIN_EMAIL),
    autoSyncEnabled: typeof data.auto_sync_enabled === 'boolean' ? data.auto_sync_enabled : true,
    updatedBy: String(data.updated_by ?? ''),
    updatedAt: toIsoString(data.updated_at),
  };
}

export async function saveAdminWorkspaceIntegration(
  config: WorkspaceIntegrationConfig,
  user: AppUser
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('admin_integrations').upsert(
    {
      id: 'workspace',
      drive_folder_input: clampStr(config.driveFolderInput, 500),
      drive_folder_id: clampStr(config.driveFolderId, 160),
      admin_email: clampStr(config.adminEmail, 160),
      auto_sync_enabled: Boolean(config.autoSyncEnabled),
      updated_by: user.id,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' }
  );
  if (error) throw new Error(error.message);
}
