import {
  createSeedSnapshot,
  DEFAULT_SETTINGS,
  SEED_AI_PRESETS,
  SOURCE_DOC_2020,
  upgradeLegacyMonetarySettings,
} from '../data/seedData';
import {
  CloudConfig,
  HeritageForm,
  HeritagePhotoV3,
  HeritageRecord,
  KALTIM_REGENCIES,
  NewsArticle,
  NewsCategory,
  normalizeRegency,
  SiteSettings,
  StrataStoreSnapshot,
} from '../types/strata';
import {
  idbClearSnapshot,
  idbLoadLegacySnapshot,
  idbLoadSnapshot,
  idbSaveSnapshot,
} from './storageDb';

const CHANNEL_NAME = 'jejak_benua_sync';
const STORAGE_PING_KEY = 'jejak_benua_sync_ping';
const CLOUD_CONFIG_KEY = 'jejak_benua_cloud_config_v3';
const LEGACY_CLOUD_CONFIG_KEY = 'kaltim_strata_cloud_config_v1';

const VALID_FORMS = new Set<HeritageForm>(['Benda', 'Bangunan', 'Struktur', 'Situs', 'Kawasan']);
const VALID_NEWS_CATS = new Set<NewsCategory>([
  'Metodologi',
  'Kerja Lapangan',
  'Catatan Arsip',
  'Temuan ODCB',
  'Konservasi',
]);

export type SyncListener = (snapshot: StrataStoreSnapshot, source: 'init' | 'local' | 'broadcast') => void;

/**
 * Migrasi non-destruktif dari skema lama (v2) ke skema v3.
 * Mempertahankan seluruh entri & foto pengguna yang sudah tersimpan.
 */
export function migrateSnapshotToV3(raw: unknown): StrataStoreSnapshot | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const src = raw as Record<string, unknown>;
  if (!Array.isArray(src.heritages)) return null;

  const migratedHeritages: HeritageRecord[] = [];
  for (const hRaw of src.heritages) {
    if (!hRaw || typeof hRaw !== 'object') continue;
    const h = hRaw as Record<string, unknown>;
    const id = typeof h.id === 'string' && h.id.trim() ? h.id.trim() : '';
    const nama = typeof h.nama === 'string' && h.nama.trim() ? h.nama.trim() : '';
    if (!id || !nama) continue;

    // Jika sudah berbentuk v3
    if (h.nomorTercatat && typeof h.nomorTercatat === 'object' && h.keteranganDetail) {
      const kd = h.keteranganDetail as Record<string, unknown>;
      const reg = normalizeRegency(String(kd.kabKota ?? ''));
      if (!reg) continue; // Abaikan entri luar Kalimantan Timur
      const nt = h.nomorTercatat as Record<string, unknown>;
      const ko = (h.koordinat ?? {}) as Record<string, unknown>;
      const statusHukum = kd.statusHukum === 'ODCB' ? 'ODCB' : 'Cagar Budaya';
      const rawan = Boolean(h.rawanPenjarahan);
      const photosRaw = Array.isArray(h.foto) ? h.foto : [];
      const foto: HeritagePhotoV3[] = photosRaw
        .map((p) => {
          const po = (p ?? {}) as Record<string, unknown>;
          return {
            id: String(po.id ?? `f-${Math.random().toString(36).slice(2, 8)}`),
            src: String(po.src ?? po.url ?? ''),
            caption: String(po.caption ?? ''),
            sumberFoto: String(po.sumberFoto ?? ''),
            kredit: String(po.kredit ?? po.credit ?? ''),
            tanggalFoto: String(po.tanggalFoto ?? ''),
            isPrimary: Boolean(po.isPrimary ?? po.isCover),
          };
        })
        .filter((p) => p.src.trim().length > 0);

      migratedHeritages.push({
        id,
        nama,
        nomorTercatat: {
          idRegnas: String(nt.idRegnas ?? ''),
          nomorSK: String(nt.nomorSK ?? ''),
          nomorInventaris: String(nt.nomorInventaris ?? ''),
          nomorLainnya: String(nt.nomorLainnya ?? ''),
        },
        foto,
        deskripsi: String(h.deskripsi ?? ''),
        keteranganDetail: {
          jenisObjek: VALID_FORMS.has(kd.jenisObjek as HeritageForm)
            ? (kd.jenisObjek as HeritageForm)
            : 'Situs',
          statusHukum,
          peringkatPenetapan:
            kd.peringkatPenetapan === 'Nasional' ||
            kd.peringkatPenetapan === 'Provinsi' ||
            kd.peringkatPenetapan === 'Kabupaten/Kota'
              ? kd.peringkatPenetapan
              : '',
          kabKota: reg,
          kecamatan: String(kd.kecamatan ?? ''),
          desaKelurahan: String(kd.desaKelurahan ?? ''),
          lokasiAlamat: String(kd.lokasiAlamat ?? ''),
          periodisasi: String(kd.periodisasi ?? ''),
          bahanMaterial: String(kd.bahanMaterial ?? ''),
          dimensiUkuran: String(kd.dimensiUkuran ?? ''),
          jumlahKoleksiWadah: String(kd.jumlahKoleksiWadah ?? ''),
          kondisiFisik: String(kd.kondisiFisik ?? ''),
          statusPengelolaan: String(kd.statusPengelolaan ?? ''),
          ancamanFisik: String(kd.ancamanFisik ?? ''),
          catatanKeterangan: String(kd.catatanKeterangan ?? ''),
        },
        sumberDokumen: String(h.sumberDokumen ?? ''),
        tahunSumber: typeof h.tahunSumber === 'number' ? h.tahunSumber : null,
        sumberHalaman: String(h.sumberHalaman ?? ''),
        catatanStatusData: String(h.catatanStatusData ?? ''),
        verificationStatus:
          h.verificationStatus === 'rujukan_dokumen_2020' ||
          h.verificationStatus === 'terverifikasi_terkini' ||
          h.verificationStatus === 'input_admin'
            ? h.verificationStatus
            : 'input_admin',
        etikaKunjungan: String(h.etikaKunjungan ?? ''),
        koordinat: {
          lat: typeof ko.lat === 'number' ? ko.lat : null,
          lng: typeof ko.lng === 'number' ? ko.lng : null,
        },
        mapVisibility:
          statusHukum === 'ODCB' || rawan || h.mapVisibility === 'terkabur_ketat'
            ? 'terkabur_ketat'
            : 'publik_presisi',
        radiusKaburKm: typeof h.radiusKaburKm === 'number' ? h.radiusKaburKm : statusHukum === 'ODCB' ? 8 : null,
        mapsUrl: String(h.mapsUrl ?? ''),
        rawanPenjarahan: rawan,
        izinkanLensaAi: Boolean(h.izinkanLensaAi),
        eraAcuanAi: String(h.eraAcuanAi ?? ''),
        promptAtmosferAi: String(h.promptAtmosferAi ?? ''),
        featuredHome: Boolean(h.featuredHome),
        updatedAt: typeof h.updatedAt === 'string' ? h.updatedAt : new Date().toISOString(),
      });
      continue;
    }

    // Migrasi dari skema lama (v2)
    const reg = normalizeRegency(String(h.kabKota ?? ''));
    if (!reg) continue; // Abaikan luar Kaltim

    const isOdcb = String(h.statusPenetapan ?? '').toUpperCase().includes('ODCB');
    const oldFotos = Array.isArray(h.fotos) ? h.fotos : [];
    const foto: HeritagePhotoV3[] = oldFotos
      .map((p) => {
        const po = (p ?? {}) as Record<string, unknown>;
        return {
          id: String(po.id ?? `f-${Math.random().toString(36).slice(2, 8)}`),
          src: String(po.url ?? ''),
          caption: String(po.caption ?? ''),
          sumberFoto: '',
          kredit: String(po.credit ?? '').replace(/KALTIM STRATA/gi, 'Jejak Benua Heritage'),
          tanggalFoto: '',
          isPrimary: Boolean(po.isCover),
        };
      })
      .filter((p) => p.src.trim().length > 0);

    const desk = [String(h.deskripsiSingkat ?? '').trim(), String(h.uraianAnalitis ?? '').trim()]
      .filter(Boolean)
      .join('\n\n');

    migratedHeritages.push({
      id,
      nama,
      nomorTercatat: {
        idRegnas: '',
        nomorSK: String(h.nomorSk ?? ''),
        nomorInventaris: '',
        nomorLainnya: '',
      },
      foto,
      deskripsi: desk,
      keteranganDetail: {
        jenisObjek: VALID_FORMS.has(h.bentuk as HeritageForm) ? (h.bentuk as HeritageForm) : 'Situs',
        statusHukum: isOdcb ? 'ODCB' : 'Cagar Budaya',
        peringkatPenetapan: '',
        kabKota: reg,
        kecamatan: '',
        desaKelurahan: '',
        lokasiAlamat: String(h.tagKawasan ?? ''),
        periodisasi: String(h.periodeEstimasi ?? ''),
        bahanMaterial: '',
        dimensiUkuran: '',
        jumlahKoleksiWadah: '',
        kondisiFisik: '',
        statusPengelolaan: '',
        ancamanFisik: '',
        catatanKeterangan: '',
      },
      sumberDokumen: SOURCE_DOC_2020,
      tahunSumber: null,
      sumberHalaman: '',
      catatanStatusData: 'Dimigrasikan otomatis dari arsip lokal sebelumnya. Harap verifikasi ulang terhadap sumber resmi.',
      verificationStatus: 'input_admin',
      etikaKunjungan: String(h.etikaKunjungan ?? ''),
      koordinat: {
        lat: typeof h.lat === 'number' ? h.lat : null,
        lng: typeof h.lng === 'number' ? h.lng : null,
      },
      mapVisibility:
        isOdcb || h.visibilitasSpasial === 'terkabur_ketat' ? 'terkabur_ketat' : 'publik_presisi',
      radiusKaburKm: typeof h.radiusKaburKm === 'number' ? h.radiusKaburKm : isOdcb ? 8 : null,
      mapsUrl: String(h.mapsUrl ?? ''),
      rawanPenjarahan: isOdcb,
      izinkanLensaAi: Boolean(h.izinkanLensaAi),
      eraAcuanAi: String(h.eraAcuanAi ?? ''),
      promptAtmosferAi: String(h.promptAtmosferAi ?? ''),
      featuredHome: false,
      updatedAt: typeof h.updatedAt === 'string' ? h.updatedAt : new Date().toISOString(),
    });
  }

  // Migrasi berita
  const migratedArticles: NewsArticle[] = Array.isArray(src.articles)
    ? src.articles
        .map((aRaw) => {
          const a = (aRaw ?? {}) as Record<string, unknown>;
          const id = String(a.id ?? '');
          const judul = String(a.judul ?? '');
          if (!id || !judul) return null;
          const catRaw = String(a.kategori ?? 'Catatan Arsip');
          const kategori: NewsCategory = VALID_NEWS_CATS.has(catRaw as NewsCategory)
            ? (catRaw as NewsCategory)
            : 'Catatan Arsip';
          const reg = normalizeRegency(String(a.kabKota ?? '')) ?? '';
          return {
            id,
            judul,
            kategori,
            ringkasan: String(a.ringkasan ?? ''),
            isi: String(a.isi ?? '').replace(/KALTIM STRATA/gi, 'Jejak Benua Heritage'),
            tanggal: String(a.tanggal ?? '2026-12-27'),
            kabKota: reg,
            relatedHeritageId: String(a.relatedHeritageId ?? ''),
            sumberDokumen: String(a.sumberDokumen ?? ''),
            coverImageUrl: typeof a.coverImageUrl === 'string' ? a.coverImageUrl : '',
            statusPublikasi: a.statusPublikasi === 'Draf' ? 'Draf' : 'Publikasi',
            updatedAt: String(a.updatedAt ?? new Date().toISOString()),
          } as NewsArticle;
        })
        .filter((x): x is NewsArticle => x !== null)
    : [];

  // Migrasi settings (non-destruktif terhadap teks admin jika sudah disesuaikan)
  const rawSet = (src.settings ?? {}) as Record<string, unknown>;
  const rawHeroLabel = typeof rawSet.heroLabel === 'string' ? rawSet.heroLabel.trim() : '';
  const rawHeroSubtitle = typeof rawSet.heroSubtitle === 'string' ? rawSet.heroSubtitle.trim() : '';
  const rawFooterNote = typeof rawSet.footerNote === 'string' ? rawSet.footerNote : '';

  const strOr = (key: keyof SiteSettings) => {
    const v = rawSet[key];
    return typeof v === 'string' && v.trim() ? v : (DEFAULT_SETTINGS[key] as string);
  };
  const imgOr = (key: keyof SiteSettings) => {
    const v = rawSet[key];
    return typeof v === 'string' ? v : '';
  };

  const settings: SiteSettings = {
    siteName: strOr('siteName'),
    siteTagline: strOr('siteTagline'),
    siteLogoUrl: imgOr('siteLogoUrl'),
    siteLogoAlt: strOr('siteLogoAlt'),
    heroLabel:
      rawHeroLabel &&
      !rawHeroLabel.includes('Dokumentasi Cagar Budaya')
        ? rawHeroLabel
        : DEFAULT_SETTINGS.heroLabel,
    heroTitle:
      typeof rawSet.heroTitle === 'string' &&
      rawSet.heroTitle.trim() &&
      !String(rawSet.heroTitle).includes('Jelajahi jejak fisik')
        ? rawSet.heroTitle
        : DEFAULT_SETTINGS.heroTitle,
    heroSubtitle:
      rawHeroSubtitle &&
      !rawHeroSubtitle.includes('lensa waktu AI untuk membawa kunjunganmu') &&
      !rawHeroSubtitle.toLowerCase().includes('koridor das mahakam')
        ? rawHeroSubtitle
        : DEFAULT_SETTINGS.heroSubtitle,
    heroCtaPrimary: strOr('heroCtaPrimary'),
    heroCtaSecondary: strOr('heroCtaSecondary'),
    heroImageSrc: imgOr('heroImageSrc'),
    heroImageCaption: typeof rawSet.heroImageCaption === 'string' ? rawSet.heroImageCaption : '',
    heroImageCredit: typeof rawSet.heroImageCredit === 'string' ? rawSet.heroImageCredit : '',
    homeFeaturedLabel: strOr('homeFeaturedLabel'),
    homeFeaturedTitle: strOr('homeFeaturedTitle'),
    homeCategoriesLabel: strOr('homeCategoriesLabel'),
    homeCategoriesTitle: strOr('homeCategoriesTitle'),
    homeCategoriesDesc: strOr('homeCategoriesDesc'),
    homeLabTitle: strOr('homeLabTitle'),
    homeLabDesc: strOr('homeLabDesc'),
    homeLensTitle: strOr('homeLensTitle'),
    homeLensDesc: strOr('homeLensDesc'),
    homeNewsLabel: strOr('homeNewsLabel'),
    homeNewsTitle: strOr('homeNewsTitle'),
    homeSupportTitle: strOr('homeSupportTitle'),
    homeSupportDesc: strOr('homeSupportDesc'),
    closingBannerLabel: strOr('closingBannerLabel'),
    closingBannerTitle: strOr('closingBannerTitle'),
    closingBannerDesc: strOr('closingBannerDesc'),
    bannerClosingUrl: imgOr('bannerClosingUrl'),
    bannerLabUrl: imgOr('bannerLabUrl'),
    bannerAiLensUrl: imgOr('bannerAiLensUrl'),
    bannerAboutUrl: imgOr('bannerAboutUrl'),
    bannerAduanUrl: imgOr('bannerAduanUrl'),
    bannerDonasiUrl: imgOr('bannerDonasiUrl'),
    categoryImgBenda: imgOr('categoryImgBenda'),
    categoryImgBangunan: imgOr('categoryImgBangunan'),
    categoryImgStruktur: imgOr('categoryImgStruktur'),
    categoryImgSitus: imgOr('categoryImgSitus'),
    categoryImgKawasan: imgOr('categoryImgKawasan'),
    indexPageLabel: strOr('indexPageLabel'),
    indexPageTitle: strOr('indexPageTitle'),
    newsPageLabel: strOr('newsPageLabel'),
    newsPageTitle: strOr('newsPageTitle'),
    labPageLabel: strOr('labPageLabel'),
    labPageTitle: strOr('labPageTitle'),
    labPageDesc: strOr('labPageDesc'),
    aiLensLabel: strOr('aiLensLabel'),
    aiLensTitle: strOr('aiLensTitle'),
    aiLensDesc: strOr('aiLensDesc'),
    reportPageLabel: strOr('reportPageLabel'),
    reportPageTitle: strOr('reportPageTitle'),
    aboutPageLabel: strOr('aboutPageLabel'),
    aboutPageTitle: strOr('aboutPageTitle'),
    aboutPageLead: strOr('aboutPageLead'),
    aboutPurposeTitle: strOr('aboutPurposeTitle'),
    aboutPurposeP1: strOr('aboutPurposeP1'),
    aboutPurposeP2: strOr('aboutPurposeP2'),
    aboutFeaturesTitle: strOr('aboutFeaturesTitle'),
    aboutParticipationTitle: strOr('aboutParticipationTitle'),
    aboutAduanCardTitle: strOr('aboutAduanCardTitle'),
    aboutAduanCardDesc: strOr('aboutAduanCardDesc'),
    aboutDonasiCardTitle: strOr('aboutDonasiCardTitle'),
    aboutDonasiCardDesc: strOr('aboutDonasiCardDesc'),
    aboutText:
      typeof rawSet.aboutText === 'string' && !rawSet.aboutText.includes('KALTIM STRATA')
        ? rawSet.aboutText
        : DEFAULT_SETTINGS.aboutText,
    contactInfo:
      typeof rawSet.contactInfo === 'string' && !rawSet.contactInfo.includes('KALTIM STRATA')
        ? rawSet.contactInfo
        : DEFAULT_SETTINGS.contactInfo,
    footerNote:
      rawFooterNote &&
      !rawFooterNote.includes('KALTIM STRATA') &&
      !rawFooterNote.includes('Seluruh data lokal tersimpan')
        ? rawFooterNote
        : DEFAULT_SETTINGS.footerNote,
    footerCredit: typeof rawSet.footerCredit === 'string' ? rawSet.footerCredit : '',
    reportIntroText: strOr('reportIntroText'),
    donationPageLabel: strOr('donationPageLabel'),
    donationTitle: strOr('donationTitle'),
    donationDescription: strOr('donationDescription'),
    donationBankName:
      typeof rawSet.donationBankName === 'string'
        ? rawSet.donationBankName
        : DEFAULT_SETTINGS.donationBankName,
    donationAccountNumber:
      typeof rawSet.donationAccountNumber === 'string'
        ? rawSet.donationAccountNumber
        : DEFAULT_SETTINGS.donationAccountNumber,
    donationAccountHolder:
      typeof rawSet.donationAccountHolder === 'string'
        ? rawSet.donationAccountHolder
        : DEFAULT_SETTINGS.donationAccountHolder,
    donationQrisUrl: imgOr('donationQrisUrl'),
    donationContactNote:
      typeof rawSet.donationContactNote === 'string'
        ? rawSet.donationContactNote
        : DEFAULT_SETTINGS.donationContactNote,
    enableAiLensTab:
      typeof rawSet.enableAiLensTab === 'boolean' ? rawSet.enableAiLensTab : true,
    enableLabTab: typeof rawSet.enableLabTab === 'boolean' ? rawSet.enableLabTab : true,
    enableDonationTab:
      typeof rawSet.enableDonationTab === 'boolean' ? rawSet.enableDonationTab : true,
    updatedAt: new Date().toISOString(),
  };

  const upgradedSettings = upgradeLegacyMonetarySettings(settings);

  const aiPresets = Array.isArray(src.aiPresets) && src.aiPresets.length > 0
    ? (src.aiPresets as StrataStoreSnapshot['aiPresets'])
    : SEED_AI_PRESETS;

  const studyMaterials = Array.isArray(src.studyMaterials)
    ? (src.studyMaterials as StrataStoreSnapshot['studyMaterials'])
    : [];

  return {
    schemaVersion: '3.1.0',
    updatedAt: typeof src.updatedAt === 'string' ? src.updatedAt : new Date().toISOString(),
    heritages: migratedHeritages,
    articles: migratedArticles,
    aiPresets,
    studyMaterials,
    settings: upgradedSettings,
  };
}

class SyncService {
  private channel: BroadcastChannel | null = null;
  private listeners: Set<SyncListener> = new Set();

  constructor() {
    if (typeof window !== 'undefined') {
      if ('BroadcastChannel' in window) {
        this.channel = new BroadcastChannel(CHANNEL_NAME);
        this.channel.onmessage = () => {
          void this.reloadFromBroadcast();
        };
      }
      window.addEventListener('storage', (e) => {
        if (e.key === STORAGE_PING_KEY) {
          void this.reloadFromBroadcast();
        }
      });
    }
  }

  private async reloadFromBroadcast(): Promise<void> {
    const raw = await idbLoadSnapshot();
    const migrated = migrateSnapshotToV3(raw);
    if (migrated) {
      this.listeners.forEach((fn) => fn(migrated, 'broadcast'));
    }
  }

  public subscribe(listener: SyncListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public async loadInitial(): Promise<StrataStoreSnapshot> {
    // 1. Muat dari DB v3 aktif
    const existingRaw = await idbLoadSnapshot();
    if (existingRaw) {
      const migrated = migrateSnapshotToV3(existingRaw);
      if (migrated) {
        if ((existingRaw as { schemaVersion?: string }).schemaVersion !== '3.1.0') {
          await idbSaveSnapshot(migrated);
        }
        return migrated;
      }
    }

    // 2. Migrasi non-destruktif dari DB lama (kaltim_strata_db_v2) bila pengguna pernah menyimpan data/foto
    const legacyRaw = await idbLoadLegacySnapshot();
    if (legacyRaw) {
      const migratedLegacy = migrateSnapshotToV3(legacyRaw);
      if (migratedLegacy && migratedLegacy.heritages.length > 0) {
        await idbSaveSnapshot(migratedLegacy);
        return migratedLegacy;
      }
    }

    // 3. Seed faktual awal v3
    const seed = createSeedSnapshot();
    await idbSaveSnapshot(seed);
    return seed;
  }

  public async commit(next: StrataStoreSnapshot): Promise<void> {
    const stamped: StrataStoreSnapshot = {
      ...next,
      schemaVersion: '3.1.0',
      updatedAt: new Date().toISOString(),
    };
    await idbSaveSnapshot(stamped);
    this.listeners.forEach((fn) => fn(stamped, 'local'));
    if (this.channel) {
      this.channel.postMessage({ type: 'SNAPSHOT_UPDATED', updatedAt: stamped.updatedAt });
    }
    try {
      window.localStorage.setItem(STORAGE_PING_KEY, stamped.updatedAt);
    } catch {
      // Abaikan bila diblokir
    }
  }

  public async resetToSeed(): Promise<StrataStoreSnapshot> {
    await idbClearSnapshot();
    const seed = createSeedSnapshot();
    await this.commit(seed);
    return seed;
  }
}

export const syncService = new SyncService();

/**
 * Buat snapshot aman publik: OTOMATIS menghapus koordinat presisi (lat/lng) dan mapsUrl
 * dari seluruh objek dengan mapVisibility 'terkabur_ketat', statusHukum 'ODCB', atau rawanPenjarahan.
 */
export function buildPublicSafeSnapshot(snapshot: StrataStoreSnapshot): StrataStoreSnapshot {
  return {
    ...snapshot,
    schemaVersion: '3.1.0',
    updatedAt: new Date().toISOString(),
    heritages: snapshot.heritages.map((item) => {
      if (
        item.mapVisibility === 'terkabur_ketat' ||
        item.keteranganDetail.statusHukum === 'ODCB' ||
        item.rawanPenjarahan
      ) {
        return {
          ...item,
          koordinat: { lat: null, lng: null },
          mapsUrl: '',
          mapVisibility: 'terkabur_ketat',
          radiusKaburKm: item.radiusKaburKm ?? 10,
        };
      }
      return item;
    }),
  };
}

/** Validasi impor JSON Admin (mendukung v3 & migrasi otomatis dari v2) */
export function validateStrataSnapshot(rawText: string): {
  ok: boolean;
  snapshot?: StrataStoreSnapshot;
  errors: string[];
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch (err) {
    return {
      ok: false,
      errors: [`JSON tidak valid: ${err instanceof Error ? err.message : 'kesalahan sintaks'}`],
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, errors: ['Akar berkas harus berupa objek snapshot Jejak Benua Heritage.'] };
  }

  const s = parsed as Record<string, unknown>;
  const errors: string[] = [];

  if (!Array.isArray(s.heritages)) {
    errors.push('Field "heritages" (array) wajib ada.');
  } else {
    const validRegencies = new Set<string>(KALTIM_REGENCIES);
    s.heritages.forEach((hRaw, i) => {
      const h = (hRaw ?? {}) as Record<string, unknown>;
      if (!h.id || !h.nama) {
        errors.push(`heritages[${i}] wajib memiliki id dan nama.`);
      }
      const rawKab =
        h.keteranganDetail && typeof h.keteranganDetail === 'object'
          ? String((h.keteranganDetail as Record<string, unknown>).kabKota ?? '')
          : String(h.kabKota ?? '');
      if (rawKab) {
        const norm = normalizeRegency(rawKab);
        if (!norm || !validRegencies.has(norm)) {
          errors.push(`heritages[${i}] memuat wilayah di luar 10 Kabupaten/Kota resmi Kalimantan Timur.`);
        }
      }
    });
  }

  if (errors.length > 0) return { ok: false, errors };

  const migrated = migrateSnapshotToV3(parsed);
  if (!migrated) {
    return { ok: false, errors: ['Gagal memvalidasi atau memigrasikan struktur JSON.'] };
  }
  return { ok: true, snapshot: migrated, errors: [] };
}

export function loadCloudConfig(): CloudConfig {
  try {
    const raw =
      window.localStorage.getItem(CLOUD_CONFIG_KEY) ??
      window.localStorage.getItem(LEGACY_CLOUD_CONFIG_KEY);
    if (raw) return JSON.parse(raw) as CloudConfig;
  } catch {
    // ignore
  }
  return {
    enabled: false,
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY ?? '',
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? '',
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID ?? '',
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ?? '',
    appId: import.meta.env.VITE_FIREBASE_APP_ID ?? '',
  };
}

export function saveCloudConfig(cfg: CloudConfig): void {
  try {
    window.localStorage.setItem(CLOUD_CONFIG_KEY, JSON.stringify(cfg));
  } catch {
    // ignore
  }
}

export const FIRESTORE_SECURITY_RULES_TEMPLATE = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} { allow read, write: if false; }

    function isVerified() {
      return request.auth != null && request.auth.token.email_verified == true;
    }
    function isAdmin() {
      return (isVerified() && request.auth.token.email == 'fikriya90@gmail.com') ||
        (isVerified() && exists(/databases/$(database)/documents/admins/$(request.auth.uid)));
    }

    match /public_heritages/{docId} {
      allow get, list: if true;
      allow create, update, delete: if isAdmin();
    }
    match /admin_heritages_private/{docId} {
      allow get, list, create, update, delete: if isAdmin();
    }
    match /articles/{docId} {
      allow get, list: if resource.data.statusPublikasi == 'Publikasi' || isAdmin();
      allow create, update, delete: if isAdmin();
    }
    match /site_settings/{docId} {
      allow get: if docId == 'global';
      allow create, update: if isAdmin() && docId == 'global';
    }
    match /citizen_reports/{docId} {
      allow get, list: if request.auth != null && (resource.data.ownerId == request.auth.uid || isAdmin());
      allow create: if request.auth != null && request.resource.data.ownerId == request.auth.uid;
      allow update, delete: if isAdmin();
    }
    match /donations/{docId} {
      allow get, list: if request.auth != null && (resource.data.ownerId == request.auth.uid || isAdmin());
      allow create: if request.auth != null && request.resource.data.ownerId == request.auth.uid;
      allow update, delete: if isAdmin();
    }
    match /study_materials/{docId} {
      allow get, list: if (request.auth != null && resource.data.statusPublikasi == 'Publikasi') || isAdmin();
      allow create, update, delete: if isAdmin();
    }
    match /ai_presets/{docId} {
      allow get, list: if true;
      allow create, update, delete: if isAdmin();
    }
    match /admins/{userId} {
      allow get: if isVerified() && (request.auth.uid == userId || isAdmin());
      allow list, create, update, delete: if isAdmin();
    }
  }
}`;
