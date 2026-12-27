import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { DEFAULT_SETTINGS, SEED_AI_PRESETS, upgradeLegacyMonetarySettings } from '../data/seedData';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  AiPreset,
  CitizenReportRecord,
  ContributionCategory,
  DonationRecord,
  DonationStatus,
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
} from '../types/strata';

const BOOTSTRAPPED_ADMIN_EMAIL = 'fikriya90@gmail.com';
const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const CLOUD_IDS_KEY = 'jejak_benua_cloud_ids_v1';

interface CloudIdRegistry {
  publicHeritages: string[];
  privateHeritages: string[];
  articles: string[];
  studyMaterials: string[];
  aiPresets: string[];
}

function loadCloudRegistry(): CloudIdRegistry {
  try {
    const raw = window.localStorage.getItem(CLOUD_IDS_KEY);
    if (!raw) {
      return {
        publicHeritages: [],
        privateHeritages: [],
        articles: [],
        studyMaterials: [],
        aiPresets: [],
      };
    }
    const parsed = JSON.parse(raw) as Partial<CloudIdRegistry>;
    return {
      publicHeritages: Array.isArray(parsed.publicHeritages) ? parsed.publicHeritages : [],
      privateHeritages: Array.isArray(parsed.privateHeritages) ? parsed.privateHeritages : [],
      articles: Array.isArray(parsed.articles) ? parsed.articles : [],
      studyMaterials: Array.isArray(parsed.studyMaterials) ? parsed.studyMaterials : [],
      aiPresets: Array.isArray(parsed.aiPresets) ? parsed.aiPresets : [],
    };
  } catch {
    return {
      publicHeritages: [],
      privateHeritages: [],
      articles: [],
      studyMaterials: [],
      aiPresets: [],
    };
  }
}

function saveCloudRegistry(reg: CloudIdRegistry): void {
  try {
    window.localStorage.setItem(CLOUD_IDS_KEY, JSON.stringify(reg));
  } catch {
    // ignore storage errors
  }
}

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
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string' && val) return val;
  return new Date().toISOString();
}

/** Map kode error Firebase Auth ke pesan Bahasa Indonesia yang jelas. */
export function formatAuthError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('auth/invalid-credential') || raw.includes('auth/wrong-password')) {
    return 'Email atau kata sandi tidak sesuai. Periksa kembali atau gunakan Lupa Password.';
  }
  if (raw.includes('auth/user-not-found')) {
    return 'Akun dengan email tersebut belum terdaftar. Silakan daftar akun baru.';
  }
  if (raw.includes('auth/email-already-in-use')) {
    return 'Email ini sudah terdaftar. Silakan masuk atau gunakan Lupa Password.';
  }
  if (raw.includes('auth/weak-password')) {
    return 'Kata sandi terlalu pendek. Gunakan minimal 6 karakter.';
  }
  if (raw.includes('auth/invalid-email')) {
    return 'Format alamat email tidak valid.';
  }
  if (raw.includes('auth/operation-not-allowed')) {
    return 'Login Email/Password belum diaktifkan di Firebase Console. Aktifkan di Authentication → Sign-in method → Email/Password, atau gunakan tombol Masuk dengan Google.';
  }
  if (raw.includes('auth/too-many-requests')) {
    return 'Terlalu banyak percobaan. Tunggu beberapa saat sebelum mencoba lagi.';
  }
  if (raw.includes('auth/popup-closed-by-user')) {
    return '';
  }
  if (raw.includes('auth/network-request-failed')) {
    return 'Gagal terhubung ke jaringan. Periksa koneksi internet Anda.';
  }
  return 'Terjadi kendala autentikasi. Silakan coba beberapa saat lagi.';
}

/** Hanya foto HTTPS yang boleh disimpan di Firestore (cegah blob base64 > 1MB). */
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
// AUTHENTICATION HELPERS (Google + Email/Password + Reset)
// ============================================================
export async function signInWithGoogle(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function registerWithEmail(
  name: string,
  email: string,
  password: string
): Promise<User> {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const cleanName = name.trim().slice(0, 100);
  if (cleanName) {
    await updateProfile(cred.user, { displayName: cleanName }).catch(() => {});
  }
  await sendEmailVerification(cred.user).catch(() => {});
  return cred.user;
}

export async function resetPasswordEmail(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}

export async function checkIsAdminUser(
  user: User | null,
  allowFirestoreLookup = false
): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (user.email === BOOTSTRAPPED_ADMIN_EMAIL) return true;
  if (!allowFirestoreLookup) return false;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

// ============================================================
// PULL / SYNC SNAPSHOT (Manual Only — Offline-First Public)
// ============================================================
export async function fetchPublicCloudSnapshot(
  localBase: StrataStoreSnapshot,
  includeAdminPrivate = false
): Promise<StrataStoreSnapshot | null> {
  try {
    const hQ = query(collection(db, 'public_heritages'), limit(100));
    const aQ = includeAdminPrivate
      ? query(collection(db, 'articles'), limit(100))
      : query(
          collection(db, 'articles'),
          where('statusPublikasi', '==', 'Publikasi'),
          limit(100)
        );
    const pQ = query(collection(db, 'ai_presets'), limit(50));

    const [hSnap, aSnap, sSnap, presetSnap] = await Promise.all([
      getDocs(hQ).catch((e) => handleFirestoreError(e, OperationType.LIST, 'public_heritages')),
      getDocs(aQ).catch((e) => handleFirestoreError(e, OperationType.LIST, 'articles')),
      getDoc(doc(db, 'site_settings', 'global')).catch((e) =>
        handleFirestoreError(e, OperationType.GET, 'site_settings/global')
      ),
      getDocs(pQ).catch(() => null),
    ]);

    let studySnap = null;
    if (auth.currentUser) {
      const mQ = includeAdminPrivate
        ? query(collection(db, 'study_materials'), limit(100))
        : query(
            collection(db, 'study_materials'),
            where('statusPublikasi', '==', 'Publikasi'),
            limit(100)
          );
      studySnap = await getDocs(mQ).catch(() => null);
    }

    if (
      hSnap.empty &&
      aSnap.empty &&
      !sSnap.exists() &&
      (!presetSnap || presetSnap.empty) &&
      (!studySnap || studySnap.empty)
    ) {
      return null;
    }

    const prevReg = loadCloudRegistry();
    const prevPubSet = new Set(prevReg.publicHeritages);
    const prevArtSet = new Set(prevReg.articles);
    const prevStudySet = new Set(prevReg.studyMaterials);
    const prevPresetSet = new Set(prevReg.aiPresets);

    const pubSet = new Set<string>();
    const privSet = new Set<string>();
    const artSet = new Set<string>();
    const studySet = new Set<string>();
    const presetSet = new Set<string>();

    const privateCoords = new Map<string, { lat: number | null; lng: number | null; mapsUrl: string }>();
    if (includeAdminPrivate) {
      const pSnap = await getDocs(
        query(collection(db, 'admin_heritages_private'), limit(100))
      ).catch((e) => handleFirestoreError(e, OperationType.LIST, 'admin_heritages_private'));
      pSnap.forEach((d) => {
        privSet.add(d.id);
        const data = d.data();
        privateCoords.set(d.id, {
          lat: typeof data.lat === 'number' ? data.lat : null,
          lng: typeof data.lng === 'number' ? data.lng : null,
          mapsUrl: typeof data.mapsUrl === 'string' ? data.mapsUrl : '',
        });
      });
    }

    const localById = new Map(localBase.heritages.map((h) => [h.id, h]));
    const cloudHeritages: HeritageRecord[] = [];
    hSnap.forEach((d) => {
      pubSet.add(d.id);
      const data = d.data();
      const localMatch = localById.get(d.id);
      const kd = (data.keteranganDetail ?? {}) as HeritageRecord['keteranganDetail'];
      const regName = normalizeRegency(kd.kabKota ?? '');
      if (!regName) return;
      const priv = privateCoords.get(d.id);
      const cloudFotos = Array.isArray(data.fotoUrls) ? (data.fotoUrls as HeritagePhotoV3[]) : [];
      const mergedFoto = cloudFotos.length > 0 ? cloudFotos : (localMatch?.foto ?? []);

      cloudHeritages.push({
        id: d.id,
        nama: String(data.nama ?? ''),
        nomorTercatat: {
          idRegnas: String(data.nomorTercatat?.idRegnas ?? ''),
          nomorSK: String(data.nomorTercatat?.nomorSK ?? ''),
          nomorInventaris: String(data.nomorTercatat?.nomorInventaris ?? ''),
          nomorLainnya: String(data.nomorTercatat?.nomorLainnya ?? ''),
        },
        foto: mergedFoto,
        deskripsi: String(data.deskripsi ?? ''),
        keteranganDetail: {
          ...kd,
          kabKota: regName,
        },
        sumberDokumen: String(data.sumberDokumen ?? ''),
        tahunSumber: typeof data.tahunSumber === 'number' ? data.tahunSumber : null,
        sumberHalaman: String(data.sumberHalaman ?? ''),
        catatanStatusData: String(data.catatanStatusData ?? ''),
        verificationStatus: data.verificationStatus ?? 'input_admin',
        etikaKunjungan: String(data.etikaKunjungan ?? ''),
        koordinat: {
          lat: priv?.lat ?? (typeof data.lat === 'number' ? data.lat : null),
          lng: priv?.lng ?? (typeof data.lng === 'number' ? data.lng : null),
        },
        mapVisibility: data.mapVisibility === 'terkabur_ketat' ? 'terkabur_ketat' : 'publik_presisi',
        radiusKaburKm: typeof data.radiusKaburKm === 'number' ? data.radiusKaburKm : null,
        mapsUrl: priv?.mapsUrl || String(data.mapsUrl ?? ''),
        rawanPenjarahan: Boolean(data.rawanPenjarahan),
        izinkanLensaAi: Boolean(data.izinkanLensaAi),
        eraAcuanAi: String(data.eraAcuanAi ?? ''),
        promptAtmosferAi: String(data.promptAtmosferAi ?? ''),
        featuredHome: Boolean(data.featuredHome),
        updatedAt: toIsoString(data.updatedAt),
      });
    });

    const cloudArticles: NewsArticle[] = [];
    aSnap.forEach((d) => {
      artSet.add(d.id);
      const data = d.data();
      cloudArticles.push({
        id: d.id,
        judul: String(data.judul ?? ''),
        kategori: data.kategori ?? 'Catatan Arsip',
        ringkasan: String(data.ringkasan ?? ''),
        isi: String(data.isi ?? ''),
        tanggal: String(data.tanggal ?? '2026-12-27'),
        kabKota: (normalizeRegency(String(data.kabKota ?? '')) ?? '') as NewsArticle['kabKota'],
        relatedHeritageId: String(data.relatedHeritageId ?? ''),
        sumberDokumen: String(data.sumberDokumen ?? ''),
        coverImageUrl:
          typeof data.coverImageUrl === 'string' && data.coverImageUrl.startsWith('https://')
            ? data.coverImageUrl
            : '',
        statusPublikasi: data.statusPublikasi === 'Draf' ? 'Draf' : 'Publikasi',
        updatedAt: toIsoString(data.updatedAt),
      });
    });

    const cloudPresets: AiPreset[] = [];
    if (presetSnap) {
      presetSnap.forEach((d) => {
        presetSet.add(d.id);
        const data = d.data();
        cloudPresets.push({
          id: d.id,
          nama: String(data.nama ?? ''),
          family: data.family === 'karikatur_editorial' ? 'karikatur_editorial' : 'foto_jadul',
          eraLabel: String(data.eraLabel ?? ''),
          deskripsi: String(data.deskripsi ?? ''),
          promptInstruksi: String(data.promptInstruksi ?? ''),
          toneFilter: (data.toneFilter ?? 'sepia') as AiPreset['toneFilter'],
          aktif: Boolean(data.aktif),
        });
      });
    }

    const cloudStudies: StudyMaterialRecord[] = [];
    if (studySnap) {
      studySnap.forEach((d) => {
        studySet.add(d.id);
        const data = d.data();
        cloudStudies.push({
          id: d.id,
          kode: String(data.kode ?? ''),
          judul: String(data.judul ?? ''),
          kategori: (data.kategori ?? 'Konservasi Umum') as StudyMaterialCategory,
          ringkasan: String(data.ringkasan ?? ''),
          isi: String(data.isi ?? ''),
          sumber: String(data.sumber ?? ''),
          statusPublikasi: data.statusPublikasi === 'Draf' ? 'Draf' : 'Publikasi',
          urutan: typeof data.urutan === 'number' ? data.urutan : 0,
          updatedAt: toIsoString(data.updatedAt),
        });
      });
    }

    saveCloudRegistry({
      publicHeritages: Array.from(pubSet),
      privateHeritages: Array.from(privSet),
      articles: Array.from(artSet),
      studyMaterials: Array.from(studySet),
      aiPresets: Array.from(presetSet),
    });

    let settings: SiteSettings = localBase.settings ?? DEFAULT_SETTINGS;
    if (sSnap.exists()) {
      const sd = sSnap.data();
      const httpsOr = (raw: unknown, fallback: string) => {
        if (typeof raw === 'string') {
          if (raw.startsWith('https://')) return raw;
          if (raw === '') return fallback.startsWith('data:') ? fallback : '';
        }
        return fallback;
      };
      const strField = (raw: unknown, fallback: string) =>
        typeof raw === 'string' && raw.trim() ? raw : fallback;
      settings = {
        siteName: strField(sd.siteName, settings.siteName),
        siteTagline: strField(sd.siteTagline, settings.siteTagline),
        siteLogoUrl: httpsOr(sd.siteLogoUrl, settings.siteLogoUrl),
        siteLogoAlt: String(sd.siteLogoAlt ?? settings.siteLogoAlt),
        heroLabel: String(sd.heroLabel ?? settings.heroLabel),
        heroTitle: String(sd.heroTitle ?? settings.heroTitle),
        heroSubtitle: String(sd.heroSubtitle ?? settings.heroSubtitle),
        heroCtaPrimary: strField(sd.heroCtaPrimary, settings.heroCtaPrimary),
        heroCtaSecondary: strField(sd.heroCtaSecondary, settings.heroCtaSecondary),
        heroImageSrc: httpsOr(sd.heroImageUrl, settings.heroImageSrc),
        heroImageCaption: String(sd.heroImageCaption ?? settings.heroImageCaption),
        heroImageCredit: String(sd.heroImageCredit ?? settings.heroImageCredit),
        homeFeaturedLabel: strField(sd.homeFeaturedLabel, settings.homeFeaturedLabel),
        homeFeaturedTitle: strField(sd.homeFeaturedTitle, settings.homeFeaturedTitle),
        homeCategoriesLabel: strField(sd.homeCategoriesLabel, settings.homeCategoriesLabel),
        homeCategoriesTitle: strField(sd.homeCategoriesTitle, settings.homeCategoriesTitle),
        homeCategoriesDesc: strField(sd.homeCategoriesDesc, settings.homeCategoriesDesc),
        homeLabTitle: strField(sd.homeLabTitle, settings.homeLabTitle),
        homeLabDesc: strField(sd.homeLabDesc, settings.homeLabDesc),
        homeLensTitle: strField(sd.homeLensTitle, settings.homeLensTitle),
        homeLensDesc: strField(sd.homeLensDesc, settings.homeLensDesc),
        homeNewsLabel: strField(sd.homeNewsLabel, settings.homeNewsLabel),
        homeNewsTitle: strField(sd.homeNewsTitle, settings.homeNewsTitle),
        homeSupportTitle: strField(sd.homeSupportTitle, settings.homeSupportTitle),
        homeSupportDesc: strField(sd.homeSupportDesc, settings.homeSupportDesc),
        closingBannerLabel: strField(sd.closingBannerLabel, settings.closingBannerLabel),
        closingBannerTitle: strField(sd.closingBannerTitle, settings.closingBannerTitle),
        closingBannerDesc: strField(sd.closingBannerDesc, settings.closingBannerDesc),
        bannerClosingUrl: httpsOr(sd.bannerClosingUrl, settings.bannerClosingUrl),
        bannerLabUrl: httpsOr(sd.bannerLabUrl, settings.bannerLabUrl),
        bannerAiLensUrl: httpsOr(sd.bannerAiLensUrl, settings.bannerAiLensUrl),
        bannerAboutUrl: httpsOr(sd.bannerAboutUrl, settings.bannerAboutUrl),
        bannerAduanUrl: httpsOr(sd.bannerAduanUrl, settings.bannerAduanUrl),
        bannerDonasiUrl: httpsOr(sd.bannerDonasiUrl, settings.bannerDonasiUrl),
        categoryImgBenda: httpsOr(sd.categoryImgBenda, settings.categoryImgBenda),
        categoryImgBangunan: httpsOr(sd.categoryImgBangunan, settings.categoryImgBangunan),
        categoryImgStruktur: httpsOr(sd.categoryImgStruktur, settings.categoryImgStruktur),
        categoryImgSitus: httpsOr(sd.categoryImgSitus, settings.categoryImgSitus),
        categoryImgKawasan: httpsOr(sd.categoryImgKawasan, settings.categoryImgKawasan),
        indexPageLabel: strField(sd.indexPageLabel, settings.indexPageLabel),
        indexPageTitle: strField(sd.indexPageTitle, settings.indexPageTitle),
        newsPageLabel: strField(sd.newsPageLabel, settings.newsPageLabel),
        newsPageTitle: strField(sd.newsPageTitle, settings.newsPageTitle),
        labPageLabel: strField(sd.labPageLabel, settings.labPageLabel),
        labPageTitle: strField(sd.labPageTitle, settings.labPageTitle),
        labPageDesc: strField(sd.labPageDesc, settings.labPageDesc),
        aiLensLabel: strField(sd.aiLensLabel, settings.aiLensLabel),
        aiLensTitle: strField(sd.aiLensTitle, settings.aiLensTitle),
        aiLensDesc: strField(sd.aiLensDesc, settings.aiLensDesc),
        reportPageLabel: strField(sd.reportPageLabel, settings.reportPageLabel),
        reportPageTitle: strField(sd.reportPageTitle, settings.reportPageTitle),
        aboutPageLabel: strField(sd.aboutPageLabel, settings.aboutPageLabel),
        aboutPageTitle: strField(sd.aboutPageTitle, settings.aboutPageTitle),
        aboutPageLead: strField(sd.aboutPageLead, settings.aboutPageLead),
        aboutPurposeTitle: strField(sd.aboutPurposeTitle, settings.aboutPurposeTitle),
        aboutPurposeP1: strField(sd.aboutPurposeP1, settings.aboutPurposeP1),
        aboutPurposeP2: strField(sd.aboutPurposeP2, settings.aboutPurposeP2),
        aboutFeaturesTitle: strField(sd.aboutFeaturesTitle, settings.aboutFeaturesTitle),
        aboutParticipationTitle: strField(sd.aboutParticipationTitle, settings.aboutParticipationTitle),
        aboutAduanCardTitle: strField(sd.aboutAduanCardTitle, settings.aboutAduanCardTitle),
        aboutAduanCardDesc: strField(sd.aboutAduanCardDesc, settings.aboutAduanCardDesc),
        aboutDonasiCardTitle: strField(sd.aboutDonasiCardTitle, settings.aboutDonasiCardTitle),
        aboutDonasiCardDesc: strField(sd.aboutDonasiCardDesc, settings.aboutDonasiCardDesc),
        aboutText: String(sd.aboutText ?? settings.aboutText),
        contactInfo: String(sd.contactInfo ?? settings.contactInfo),
        footerNote: String(sd.footerNote ?? settings.footerNote),
        footerCredit: String(sd.footerCredit ?? settings.footerCredit),
        reportIntroText: String(sd.reportIntroText ?? settings.reportIntroText),
        donationPageLabel: strField(sd.donationPageLabel, settings.donationPageLabel),
        donationTitle: String(sd.donationTitle ?? settings.donationTitle),
        donationDescription: String(sd.donationDescription ?? settings.donationDescription),
        donationBankName: String(sd.donationBankName ?? settings.donationBankName),
        donationAccountNumber: String(sd.donationAccountNumber ?? settings.donationAccountNumber),
        donationAccountHolder: String(sd.donationAccountHolder ?? settings.donationAccountHolder),
        donationQrisUrl: httpsOr(sd.donationQrisUrl, settings.donationQrisUrl),
        donationContactNote: String(sd.donationContactNote ?? settings.donationContactNote),
        enableAiLensTab:
          typeof sd.enableAiLensTab === 'boolean' ? sd.enableAiLensTab : settings.enableAiLensTab,
        enableLabTab:
          typeof sd.enableLabTab === 'boolean' ? sd.enableLabTab : settings.enableLabTab,
        enableDonationTab:
          typeof sd.enableDonationTab === 'boolean'
            ? sd.enableDonationTab
            : settings.enableDonationTab,
        updatedAt: new Date().toISOString(),
      };
    }
    settings = upgradeLegacyMonetarySettings(settings);

    const cloudHeritageIds = new Set(cloudHeritages.map((h) => h.id));
    const mergedHeritages: HeritageRecord[] = [...cloudHeritages];
    for (const localH of localBase.heritages) {
      if (!cloudHeritageIds.has(localH.id) && !prevPubSet.has(localH.id)) {
        mergedHeritages.push(localH);
      }
    }

    const cloudArticleIds = new Set(cloudArticles.map((a) => a.id));
    const mergedArticles: NewsArticle[] = [...cloudArticles];
    for (const localA of localBase.articles) {
      if (!cloudArticleIds.has(localA.id) && !prevArtSet.has(localA.id)) {
        mergedArticles.push(localA);
      }
    }

    const cloudPresetIds = new Set(cloudPresets.map((p) => p.id));
    const mergedPresets: AiPreset[] = [...cloudPresets];
    for (const localP of localBase.aiPresets ?? []) {
      if (!cloudPresetIds.has(localP.id) && !prevPresetSet.has(localP.id)) {
        mergedPresets.push(localP);
      }
    }

    const cloudStudyIds = new Set(cloudStudies.map((m) => m.id));
    const mergedStudies: StudyMaterialRecord[] = [...cloudStudies];
    for (const localM of localBase.studyMaterials ?? []) {
      if (!cloudStudyIds.has(localM.id) && !prevStudySet.has(localM.id)) {
        mergedStudies.push(localM);
      }
    }

    return {
      schemaVersion: '3.1.0',
      updatedAt: new Date().toISOString(),
      heritages:
        cloudHeritages.length > 0 || prevPubSet.size > 0
          ? mergedHeritages
          : localBase.heritages,
      articles:
        cloudArticles.length > 0 || prevArtSet.size > 0
          ? mergedArticles
          : localBase.articles,
      aiPresets:
        cloudPresets.length > 0 || prevPresetSet.size > 0
          ? mergedPresets
          : localBase.aiPresets.length > 0
            ? localBase.aiPresets
            : SEED_AI_PRESETS,
      studyMaterials: (
        cloudStudies.length > 0 || prevStudySet.size > 0
          ? mergedStudies
          : localBase.studyMaterials
      ).sort((a, b) => a.urutan - b.urutan),
      settings,
    };
  } catch (err) {
    console.error('fetchPublicCloudSnapshot error:', err);
    throw err;
  }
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

function buildPublicHeritagePayload(h: HeritageRecord) {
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

  const mutablePublicFields = {
    nama: clampStr(h.nama, 240) || 'Tanpa Judul',
    nomorTercatat: {
      idRegnas: clampStr(h.nomorTercatat.idRegnas, 120),
      nomorSK: clampStr(h.nomorTercatat.nomorSK, 200),
      nomorInventaris: clampStr(h.nomorTercatat.nomorInventaris, 120),
      nomorLainnya: clampStr(h.nomorTercatat.nomorLainnya, 120),
    },
    fotoUrls: sanitizeFotosForCloud(h.foto),
    deskripsi: clampStr(h.deskripsi, 6000),
    keteranganDetail: {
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
    sumberDokumen: clampStr(h.sumberDokumen, 400),
    tahunSumber: validYear,
    sumberHalaman: clampStr(h.sumberHalaman, 80),
    catatanStatusData: clampStr(h.catatanStatusData, 1500),
    verificationStatus: h.verificationStatus,
    etikaKunjungan: clampStr(h.etikaKunjungan, 1200),
    lat: isRestricted ? null : cleanLat,
    lng: isRestricted ? null : cleanLng,
    mapVisibility: isRestricted ? 'terkabur_ketat' : 'publik_presisi',
    radiusKaburKm: validRadius,
    mapsUrl: isRestricted ? '' : safeHttpsUrl(h.mapsUrl, 500),
    rawanPenjarahan: h.rawanPenjarahan,
    izinkanLensaAi: h.izinkanLensaAi,
    eraAcuanAi: clampStr(h.eraAcuanAi, 160),
    promptAtmosferAi: clampStr(h.promptAtmosferAi, 500),
    featuredHome: h.featuredHome,
    updatedAt: serverTimestamp(),
  };

  return {
    id: sanitizeDocId(h.id),
    isRestricted,
    cleanLat,
    cleanLng,
    skippedBase64Fotos,
    mutablePublicFields,
  };
}

function buildArticlePayload(a: NewsArticle) {
  return {
    id: sanitizeDocId(a.id),
    mutableArticleFields: {
      judul: clampStr(a.judul, 240) || 'Tanpa Judul',
      kategori: a.kategori,
      ringkasan: clampStr(a.ringkasan, 600),
      isi: clampStr(a.isi, 12000),
      tanggal: /^\d{4}-\d{2}-\d{2}$/.test(a.tanggal) ? a.tanggal : '2026-12-27',
      kabKota: a.kabKota,
      relatedHeritageId: clampStr(a.relatedHeritageId, 128),
      sumberDokumen: clampStr(a.sumberDokumen, 400),
      coverImageUrl: safeHttpsUrl(a.coverImageUrl, 800),
      statusPublikasi: a.statusPublikasi,
      updatedAt: serverTimestamp(),
    },
  };
}

function buildSettingsPayload(settings: SiteSettings, uid: string) {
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
    updatedAt: serverTimestamp(),
  };
}

// ============================================================
// HERITAGE & ARTICLE CRUD (Zero pre-read writes)
// ============================================================
export async function saveSingleHeritageToFirestore(
  h: HeritageRecord,
  user: User
): Promise<{ skippedBase64Fotos: number }> {
  const uid = user.uid;
  const reg = loadCloudRegistry();
  const pubSet = new Set(reg.publicHeritages);
  const privSet = new Set(reg.privateHeritages);
  const { id, isRestricted, cleanLat, cleanLng, skippedBase64Fotos, mutablePublicFields } =
    buildPublicHeritagePayload(h);

  const batch = writeBatch(db);
  const publicDocRef = doc(db, 'public_heritages', id);
  if (pubSet.has(id)) {
    batch.update(publicDocRef, mutablePublicFields);
  } else {
    batch.set(publicDocRef, {
      id,
      ...mutablePublicFields,
      ownerId: uid,
      createdAt: serverTimestamp(),
    });
  }

  if (isRestricted && (cleanLat !== null || cleanLng !== null || h.mapsUrl)) {
    const privRef = doc(db, 'admin_heritages_private', id);
    const mutablePrivFields = {
      lat: cleanLat,
      lng: cleanLng,
      mapsUrl: safeHttpsUrl(h.mapsUrl, 500),
      catatanInternal: clampStr(h.catatanStatusData, 2000),
      updatedAt: serverTimestamp(),
    };
    if (privSet.has(id)) {
      batch.update(privRef, mutablePrivFields);
    } else {
      batch.set(privRef, {
        heritageId: id,
        ...mutablePrivFields,
        ownerId: uid,
        createdAt: serverTimestamp(),
      });
    }
    privSet.add(id);
  }

  try {
    await batch.commit();
    pubSet.add(id);
    saveCloudRegistry({ ...reg, publicHeritages: Array.from(pubSet), privateHeritages: Array.from(privSet) });
    return { skippedBase64Fotos };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `public_heritages/${id}`);
  }
}

export async function deleteHeritageFromFirestore(idRaw: string): Promise<void> {
  const id = sanitizeDocId(idRaw);
  try {
    await deleteDoc(doc(db, 'public_heritages', id));
    await deleteDoc(doc(db, 'admin_heritages_private', id)).catch(() => {});
    const reg = loadCloudRegistry();
    saveCloudRegistry({
      ...reg,
      publicHeritages: reg.publicHeritages.filter((x) => x !== id),
      privateHeritages: reg.privateHeritages.filter((x) => x !== id),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `public_heritages/${id}`);
  }
}

export async function saveSingleArticleToFirestore(a: NewsArticle, user: User): Promise<void> {
  const uid = user.uid;
  const reg = loadCloudRegistry();
  const artSet = new Set(reg.articles);
  const { id, mutableArticleFields } = buildArticlePayload(a);

  const batch = writeBatch(db);
  const artRef = doc(db, 'articles', id);
  if (artSet.has(id)) {
    batch.update(artRef, mutableArticleFields);
  } else {
    batch.set(artRef, {
      id,
      ...mutableArticleFields,
      ownerId: uid,
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    artSet.add(id);
    saveCloudRegistry({ ...reg, articles: Array.from(artSet) });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `articles/${id}`);
  }
}

export async function deleteArticleFromFirestore(idRaw: string): Promise<void> {
  const id = sanitizeDocId(idRaw);
  try {
    await deleteDoc(doc(db, 'articles', id));
    const reg = loadCloudRegistry();
    saveCloudRegistry({ ...reg, articles: reg.articles.filter((x) => x !== id) });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `articles/${id}`);
  }
}

export async function saveSettingsToFirestore(settings: SiteSettings, user: User): Promise<void> {
  try {
    await setDoc(doc(db, 'site_settings', 'global'), buildSettingsPayload(settings, user.uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'site_settings/global');
  }
}

// ============================================================
// STUDY MATERIALS CRUD (Ruang Kajian)
// ============================================================
export async function fetchStudyMaterialsFromFirestore(
  includeDrafts = false
): Promise<StudyMaterialRecord[]> {
  const q = includeDrafts
    ? query(collection(db, 'study_materials'), limit(100))
    : query(
        collection(db, 'study_materials'),
        where('statusPublikasi', '==', 'Publikasi'),
        limit(100)
      );
  try {
    const snap = await getDocs(q);
    const items: StudyMaterialRecord[] = [];
    snap.forEach((d) => {
      const data = d.data();
      items.push({
        id: d.id,
        kode: String(data.kode ?? ''),
        judul: String(data.judul ?? ''),
        kategori: (data.kategori ?? 'Konservasi Umum') as StudyMaterialCategory,
        ringkasan: String(data.ringkasan ?? ''),
        isi: String(data.isi ?? ''),
        sumber: String(data.sumber ?? ''),
        statusPublikasi: data.statusPublikasi === 'Draf' ? 'Draf' : 'Publikasi',
        urutan: typeof data.urutan === 'number' ? data.urutan : 0,
        updatedAt: toIsoString(data.updatedAt),
      });
    });
    return items.sort((a, b) => a.urutan - b.urutan);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'study_materials');
  }
}

export async function saveStudyMaterialToFirestore(
  item: StudyMaterialRecord,
  user: User
): Promise<void> {
  const id = sanitizeDocId(item.id);
  const reg = loadCloudRegistry();
  const studySet = new Set(reg.studyMaterials);
  const mutable = {
    kode: clampStr(item.kode, 40),
    judul: clampStr(item.judul, 240) || 'Tanpa Judul',
    kategori: item.kategori,
    ringkasan: clampStr(item.ringkasan, 600),
    isi: clampStr(item.isi, 12000),
    sumber: clampStr(item.sumber, 400),
    statusPublikasi: item.statusPublikasi,
    urutan: Number.isFinite(item.urutan) ? Math.min(9999, Math.max(0, Math.round(item.urutan))) : 0,
    updatedAt: serverTimestamp(),
  };

  try {
    const ref = doc(db, 'study_materials', id);
    if (studySet.has(id)) {
      await updateDoc(ref, mutable);
    } else {
      await setDoc(ref, {
        id,
        ...mutable,
        ownerId: user.uid,
        createdAt: serverTimestamp(),
      });
    }
    studySet.add(id);
    saveCloudRegistry({ ...reg, studyMaterials: Array.from(studySet) });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `study_materials/${id}`);
  }
}

export async function deleteStudyMaterialFromFirestore(idRaw: string): Promise<void> {
  const id = sanitizeDocId(idRaw);
  try {
    await deleteDoc(doc(db, 'study_materials', id));
    const reg = loadCloudRegistry();
    saveCloudRegistry({ ...reg, studyMaterials: reg.studyMaterials.filter((x) => x !== id) });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `study_materials/${id}`);
  }
}

// ============================================================
// AI PRESETS CRUD (Lensa Waktu)
// ============================================================
export async function saveAiPresetToFirestore(preset: AiPreset, user: User): Promise<void> {
  const id = sanitizeDocId(preset.id);
  const reg = loadCloudRegistry();
  const presetSet = new Set(reg.aiPresets);
  const mutable = {
    nama: clampStr(preset.nama, 120) || 'Preset Baru',
    family: preset.family,
    eraLabel: clampStr(preset.eraLabel, 100),
    deskripsi: clampStr(preset.deskripsi, 400),
    promptInstruksi: clampStr(preset.promptInstruksi, 800),
    toneFilter: preset.toneFilter,
    aktif: Boolean(preset.aktif),
    updatedAt: serverTimestamp(),
  };

  try {
    const ref = doc(db, 'ai_presets', id);
    if (presetSet.has(id)) {
      await updateDoc(ref, mutable);
    } else {
      await setDoc(ref, {
        id,
        ...mutable,
        ownerId: user.uid,
        createdAt: serverTimestamp(),
      });
    }
    presetSet.add(id);
    saveCloudRegistry({ ...reg, aiPresets: Array.from(presetSet) });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `ai_presets/${id}`);
  }
}

export async function deleteAiPresetFromFirestore(idRaw: string): Promise<void> {
  const id = sanitizeDocId(idRaw);
  try {
    await deleteDoc(doc(db, 'ai_presets', id));
    const reg = loadCloudRegistry();
    saveCloudRegistry({ ...reg, aiPresets: reg.aiPresets.filter((x) => x !== id) });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `ai_presets/${id}`);
  }
}

// ============================================================
// FULL BATCH PUSH (Admin Manual Action)
// ============================================================
export async function pushSnapshotToFirestore(
  snapshot: StrataStoreSnapshot,
  user: User
): Promise<{
  heritagesCount: number;
  articlesCount: number;
  studyCount: number;
  presetsCount: number;
  skippedBase64Fotos: number;
}> {
  const uid = user.uid;
  const reg = loadCloudRegistry();
  const existingPublicIds = new Set(reg.publicHeritages);
  const existingPrivateIds = new Set(reg.privateHeritages);
  const existingArticleIds = new Set(reg.articles);
  const existingStudyIds = new Set(reg.studyMaterials);
  const existingPresetIds = new Set(reg.aiPresets);

  const batch = writeBatch(db);
  let heritagesCount = 0;
  let articlesCount = 0;
  let studyCount = 0;
  let presetsCount = 0;
  let skippedBase64Fotos = 0;

  for (const h of snapshot.heritages.slice(0, 50)) {
    const { id, isRestricted, cleanLat, cleanLng, skippedBase64Fotos: skipped, mutablePublicFields } =
      buildPublicHeritagePayload(h);
    skippedBase64Fotos += skipped;
    const publicDocRef = doc(db, 'public_heritages', id);
    if (existingPublicIds.has(id)) {
      batch.update(publicDocRef, mutablePublicFields);
    } else {
      batch.set(publicDocRef, { id, ...mutablePublicFields, ownerId: uid, createdAt: serverTimestamp() });
      existingPublicIds.add(id);
    }
    heritagesCount++;

    if (isRestricted && (cleanLat !== null || cleanLng !== null || h.mapsUrl)) {
      const privRef = doc(db, 'admin_heritages_private', id);
      const mutablePrivFields = {
        lat: cleanLat,
        lng: cleanLng,
        mapsUrl: safeHttpsUrl(h.mapsUrl, 500),
        catatanInternal: clampStr(h.catatanStatusData, 2000),
        updatedAt: serverTimestamp(),
      };
      if (existingPrivateIds.has(id)) {
        batch.update(privRef, mutablePrivFields);
      } else {
        batch.set(privRef, { heritageId: id, ...mutablePrivFields, ownerId: uid, createdAt: serverTimestamp() });
        existingPrivateIds.add(id);
      }
    }
  }

  for (const a of snapshot.articles.slice(0, 50)) {
    const { id, mutableArticleFields } = buildArticlePayload(a);
    const artRef = doc(db, 'articles', id);
    if (existingArticleIds.has(id)) {
      batch.update(artRef, mutableArticleFields);
    } else {
      batch.set(artRef, { id, ...mutableArticleFields, ownerId: uid, createdAt: serverTimestamp() });
      existingArticleIds.add(id);
    }
    articlesCount++;
  }

  for (const m of (snapshot.studyMaterials ?? []).slice(0, 50)) {
    const id = sanitizeDocId(m.id);
    const ref = doc(db, 'study_materials', id);
    const mutable = {
      kode: clampStr(m.kode, 40),
      judul: clampStr(m.judul, 240) || 'Tanpa Judul',
      kategori: m.kategori,
      ringkasan: clampStr(m.ringkasan, 600),
      isi: clampStr(m.isi, 12000),
      sumber: clampStr(m.sumber, 400),
      statusPublikasi: m.statusPublikasi,
      urutan: Number.isFinite(m.urutan) ? Math.round(m.urutan) : 0,
      updatedAt: serverTimestamp(),
    };
    if (existingStudyIds.has(id)) {
      batch.update(ref, mutable);
    } else {
      batch.set(ref, { id, ...mutable, ownerId: uid, createdAt: serverTimestamp() });
      existingStudyIds.add(id);
    }
    studyCount++;
  }

  for (const p of (snapshot.aiPresets ?? []).slice(0, 30)) {
    const id = sanitizeDocId(p.id);
    const ref = doc(db, 'ai_presets', id);
    const mutable = {
      nama: clampStr(p.nama, 120) || 'Preset',
      family: p.family,
      eraLabel: clampStr(p.eraLabel, 100),
      deskripsi: clampStr(p.deskripsi, 400),
      promptInstruksi: clampStr(p.promptInstruksi, 800),
      toneFilter: p.toneFilter,
      aktif: Boolean(p.aktif),
      updatedAt: serverTimestamp(),
    };
    if (existingPresetIds.has(id)) {
      batch.update(ref, mutable);
    } else {
      batch.set(ref, { id, ...mutable, ownerId: uid, createdAt: serverTimestamp() });
      existingPresetIds.add(id);
    }
    presetsCount++;
  }

  batch.set(doc(db, 'site_settings', 'global'), buildSettingsPayload(snapshot.settings, uid));

  try {
    await batch.commit();
    saveCloudRegistry({
      publicHeritages: Array.from(existingPublicIds),
      privateHeritages: Array.from(existingPrivateIds),
      articles: Array.from(existingArticleIds),
      studyMaterials: Array.from(existingStudyIds),
      aiPresets: Array.from(existingPresetIds),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'batch_sync');
  }

  return { heritagesCount, articlesCount, studyCount, presetsCount, skippedBase64Fotos };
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

export async function submitCitizenReportToFirestore(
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
  user: User
): Promise<{ id: string; ticketNumber: string }> {
  const id = `adu-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const ticketNumber = generateReportTicket();
  const path = `citizen_reports/${id}`;
  const isAnonim = Boolean(payload.isAnonim);

  try {
    await setDoc(doc(db, 'citizen_reports', id), {
      id,
      ticketNumber,
      kategoriAduan: payload.kategoriAduan,
      namaObjek: clampStr(payload.namaObjek, 200),
      kabKota: payload.kabKota,
      lokasiUmum: clampStr(payload.lokasiUmum, 300),
      urgensi: payload.urgensi,
      uraian: clampStr(payload.uraian, 3000),
      buktiUrl: safeHttpsUrl(payload.buktiUrl, 800),
      isAnonim,
      pelaporNama: isAnonim ? '' : clampStr(payload.pelaporNama || user.displayName || '', 120),
      pelaporEmail: isAnonim ? '' : clampStr(user.email || '', 160),
      status: 'Baru',
      catatanAdmin: '',
      ownerId: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id, ticketNumber };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

function mapReportDoc(id: string, data: Record<string, unknown>): CitizenReportRecord {
  const isAnonim = Boolean(data.isAnonim);
  return {
    id,
    ticketNumber: String(data.ticketNumber ?? id),
    kategoriAduan: (data.kategoriAduan ?? 'Temuan ODCB') as ReportCategory,
    namaObjek: String(data.namaObjek ?? ''),
    kabKota: (normalizeRegency(String(data.kabKota ?? '')) ?? 'Kota Samarinda') as KaltimRegency,
    lokasiUmum: String(data.lokasiUmum ?? ''),
    urgensi: (data.urgensi ?? 'Sedang') as ReportUrgency,
    uraian: String(data.uraian ?? ''),
    buktiUrl: String(data.buktiUrl ?? ''),
    isAnonim,
    pelaporNama: isAnonim ? '' : String(data.pelaporNama ?? ''),
    pelaporEmail: isAnonim ? '' : String(data.pelaporEmail ?? ''),
    status: (data.status ?? 'Baru') as ReportStatus,
    catatanAdmin: String(data.catatanAdmin ?? ''),
    ownerId: String(data.ownerId ?? ''),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

export async function fetchMyReportsFromFirestore(user: User): Promise<CitizenReportRecord[]> {
  try {
    const q = query(
      collection(db, 'citizen_reports'),
      where('ownerId', '==', user.uid),
      limit(50)
    );
    const snap = await getDocs(q);
    const list: CitizenReportRecord[] = [];
    snap.forEach((d) => list.push(mapReportDoc(d.id, d.data())));
    return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'citizen_reports');
  }
}

export async function fetchAllReportsForAdmin(): Promise<CitizenReportRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'citizen_reports'), limit(100)));
    const list: CitizenReportRecord[] = [];
    snap.forEach((d) => list.push(mapReportDoc(d.id, d.data())));
    return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'citizen_reports');
  }
}

export async function updateReportStatusInFirestore(
  idRaw: string,
  status: ReportStatus,
  catatanAdmin: string
): Promise<void> {
  const id = sanitizeDocId(idRaw);
  try {
    await updateDoc(doc(db, 'citizen_reports', id), {
      status,
      catatanAdmin: clampStr(catatanAdmin, 1500),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `citizen_reports/${id}`);
  }
}

export async function deleteReportFromFirestore(idRaw: string): Promise<void> {
  const id = sanitizeDocId(idRaw);
  try {
    await deleteDoc(doc(db, 'citizen_reports', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `citizen_reports/${id}`);
  }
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

export async function submitDonationToFirestore(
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
  },
  user: User
): Promise<string> {
  const id = `info-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const isAnonim = Boolean(payload.isAnonim);

  try {
    await setDoc(doc(db, 'donations', id), {
      id,
      judulInformasi: clampStr(payload.judulInformasi, 200),
      jenisKontribusi: payload.jenisKontribusi,
      kabKota: clampStr(payload.kabKota, 80),
      objekTerkait: clampStr(payload.objekTerkait, 200),
      sumberReferensi: clampStr(payload.sumberReferensi, 300),
      namaDonatur: isAnonim ? 'Anonim' : clampStr(payload.namaDonatur || user.displayName || 'Kontributor', 120),
      isAnonim,
      pesan: clampStr(payload.pesan, 3000),
      buktiUrl: safeHttpsUrl(payload.buktiUrl, 800),
      status: 'Menunggu Verifikasi',
      catatanAdmin: '',
      ownerId: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `donations/${id}`);
  }
}

function mapDonationDoc(id: string, data: Record<string, unknown>): DonationRecord {
  const isAnonim = Boolean(data.isAnonim);
  const rawCat = String(data.jenisKontribusi ?? '');
  const jenisKontribusi = VALID_CONTRIBUTION_CATEGORIES.includes(rawCat as ContributionCategory)
    ? (rawCat as ContributionCategory)
    : 'Informasi Terbaru';
  const legacyNominal = typeof data.nominal === 'number' ? data.nominal : undefined;
  const legacyMetode = typeof data.metode === 'string' ? data.metode : undefined;

  return {
    id,
    judulInformasi:
      String(data.judulInformasi ?? '').trim() ||
      (legacyNominal ? `Catatan Terdahulu (${legacyMetode || 'Arsip'})` : 'Kontribusi Informasi'),
    jenisKontribusi,
    kabKota: String(data.kabKota ?? ''),
    objekTerkait: String(data.objekTerkait ?? ''),
    sumberReferensi: String(data.sumberReferensi ?? ''),
    namaDonatur: isAnonim ? 'Anonim' : String(data.namaDonatur ?? 'Kontributor'),
    isAnonim,
    pesan: String(data.pesan ?? ''),
    buktiUrl: String(data.buktiUrl ?? ''),
    status: (data.status ?? 'Menunggu Verifikasi') as DonationStatus,
    catatanAdmin: String(data.catatanAdmin ?? ''),
    ownerId: String(data.ownerId ?? ''),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
    nominal: legacyNominal,
    metode: legacyMetode,
  };
}

export async function fetchMyDonationsFromFirestore(user: User): Promise<DonationRecord[]> {
  try {
    const q = query(
      collection(db, 'donations'),
      where('ownerId', '==', user.uid),
      limit(50)
    );
    const snap = await getDocs(q);
    const list: DonationRecord[] = [];
    snap.forEach((d) => list.push(mapDonationDoc(d.id, d.data())));
    return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'donations');
  }
}

export async function fetchAllDonationsForAdmin(): Promise<DonationRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'donations'), limit(100)));
    const list: DonationRecord[] = [];
    snap.forEach((d) => list.push(mapDonationDoc(d.id, d.data())));
    return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'donations');
  }
}

export async function updateDonationStatusInFirestore(
  idRaw: string,
  status: DonationStatus,
  catatanAdmin: string
): Promise<void> {
  const id = sanitizeDocId(idRaw);
  try {
    await updateDoc(doc(db, 'donations', id), {
      status,
      catatanAdmin: clampStr(catatanAdmin, 800),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `donations/${id}`);
  }
}

export async function deleteDonationFromFirestore(idRaw: string): Promise<void> {
  const id = sanitizeDocId(idRaw);
  try {
    await deleteDoc(doc(db, 'donations', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `donations/${id}`);
  }
}
