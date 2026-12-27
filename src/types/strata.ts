/**
 * Kontrak tipe ketat Jejak Benua Heritage (schemaVersion 3.1.0)
 * Eksklusif Cagar Budaya & ODCB fisik/spasial (UU No. 11 Tahun 2010)
 * dan tepat 10 Kabupaten/Kota resmi Provinsi Kalimantan Timur.
 */

export type Language = 'id' | 'en';
export type ThemeMode = 'light' | 'dark' | 'auto';

/** Tepat 5 kategori fisik/spasial UU No. 11 Tahun 2010 */
export type HeritageForm = 'Benda' | 'Bangunan' | 'Struktur' | 'Situs' | 'Kawasan';

/** Status hukum utama pada skema v3 */
export type LegalStatus = 'Cagar Budaya' | 'ODCB';

/** Status penetapan kompatibel dengan antarmuka filter */
export type DesignationStatus = 'Ditetapkan' | 'Dalam Pengkajian' | 'ODCB (Diduga)';

/** Tingkat visibilitas spasial di peta */
export type SpatialVisibility = 'publik_presisi' | 'terkabur_ketat';

/** Status verifikasi sumber data */
export type VerificationSourceStatus =
  | 'rujukan_dokumen_2020'
  | 'terverifikasi_terkini'
  | 'input_admin';

/** Tepat 10 Kabupaten/Kota resmi Provinsi Kalimantan Timur */
export const KALTIM_REGENCIES = [
  'Kota Samarinda',
  'Kota Balikpapan',
  'Kota Bontang',
  'Kab. Kutai Kartanegara',
  'Kab. Kutai Timur',
  'Kab. Kutai Barat',
  'Kab. Berau',
  'Kab. Paser',
  'Kab. Penajam Paser Utara',
  'Kab. Mahakam Ulu',
] as const;

export type KaltimRegency = (typeof KALTIM_REGENCIES)[number];

/** Pemetaan normalisasi nama kab/kota lama ke label resmi v3 */
export function normalizeRegency(input: string): KaltimRegency | null {
  const s = (input || '').trim();
  const map: Record<string, KaltimRegency> = {
    'Kota Samarinda': 'Kota Samarinda',
    'Kota Balikpapan': 'Kota Balikpapan',
    'Kota Bontang': 'Kota Bontang',
    'Kab. Kutai Kartanegara': 'Kab. Kutai Kartanegara',
    'Kabupaten Kutai Kartanegara': 'Kab. Kutai Kartanegara',
    'Kab. Kutai Timur': 'Kab. Kutai Timur',
    'Kabupaten Kutai Timur': 'Kab. Kutai Timur',
    'Kab. Kutai Barat': 'Kab. Kutai Barat',
    'Kabupaten Kutai Barat': 'Kab. Kutai Barat',
    'Kab. Berau': 'Kab. Berau',
    'Kabupaten Berau': 'Kab. Berau',
    'Kab. Paser': 'Kab. Paser',
    'Kabupaten Paser': 'Kab. Paser',
    'Kab. Penajam Paser Utara': 'Kab. Penajam Paser Utara',
    'Kabupaten Penajam Paser Utara': 'Kab. Penajam Paser Utara',
    'Kab. Mahakam Ulu': 'Kab. Mahakam Ulu',
    'Kabupaten Mahakam Ulu': 'Kab. Mahakam Ulu',
  };
  return map[s] ?? null;
}

/** 1. Nomor Tercatat */
export interface RecordedNumbers {
  idRegnas: string;
  nomorSK: string;
  nomorInventaris: string;
  nomorLainnya: string;
}

/** 2. Foto & Kredit */
export interface HeritagePhotoV3 {
  id: string;
  src: string;
  caption: string;
  sumberFoto: string;
  kredit: string;
  tanggalFoto: string;
  isPrimary: boolean;
  mediaType?: 'image' | 'video';
  videoUrl?: string;
}

/** 4. Keterangan Detail */
export interface HeritageDetailFields {
  jenisObjek: HeritageForm;
  statusHukum: LegalStatus;
  peringkatPenetapan: '' | 'Nasional' | 'Provinsi' | 'Kabupaten/Kota';
  kabKota: KaltimRegency;
  kecamatan: string;
  desaKelurahan: string;
  lokasiAlamat: string;
  periodisasi: string;
  bahanMaterial: string;
  dimensiUkuran: string;
  jumlahKoleksiWadah: string;
  kondisiFisik: string;
  statusPengelolaan: string;
  ancamanFisik: string;
  catatanKeterangan: string;
}

/** Koordinat spasial (null jika belum tercatat presisi) */
export interface SpatialCoordinates {
  lat: number | null;
  lng: number | null;
}

/** Entri Cagar Budaya / ODCB v3 */
export interface HeritageRecord {
  id: string;
  nama: string;
  nomorTercatat: RecordedNumbers;
  foto: HeritagePhotoV3[];
  deskripsi: string;
  keteranganDetail: HeritageDetailFields;

  sumberDokumen: string;
  tahunSumber: number | null;
  sumberHalaman: string;
  catatanStatusData: string;
  verificationStatus: VerificationSourceStatus;

  etikaKunjungan: string;
  koordinat: SpatialCoordinates;
  mapVisibility: SpatialVisibility;
  radiusKaburKm: number | null;
  mapsUrl: string;
  rawanPenjarahan: boolean;

  izinkanLensaAi: boolean;
  eraAcuanAi: string;
  promptAtmosferAi: string;

  featuredHome: boolean;
  carouselMode?: 'grid' | 'carousel' | '3d';
  updatedAt: string;
}

export type NewsCategory =
  | 'Metodologi'
  | 'Kerja Lapangan'
  | 'Catatan Arsip'
  | 'Temuan ODCB'
  | 'Konservasi';

export interface NewsArticle {
  id: string;
  judul: string;
  kategori: NewsCategory;
  ringkasan: string;
  isi: string;
  tanggal: string;
  kabKota: KaltimRegency | '';
  relatedHeritageId: string;
  sumberDokumen: string;
  coverImageUrl?: string;
  coverVideoUrl?: string;
  statusPublikasi: 'Publikasi' | 'Draf';
  updatedAt: string;
}

export type AiStyleFamily = 'foto_jadul' | 'karikatur_editorial';

export interface AiPreset {
  id: string;
  nama: string;
  family: AiStyleFamily;
  eraLabel: string;
  deskripsi: string;
  promptInstruksi: string;
  toneFilter: 'sepia' | 'analog70' | 'monokrom' | 'karikatur_warna' | 'etsa' | 'cat_air';
  aktif: boolean;
}

export type ReportCategory =
  | 'Temuan ODCB'
  | 'Kerusakan Fisik'
  | 'Vandalisme / Ancaman'
  | 'Koreksi Data Arsip'
  | 'Lainnya';

export type ReportUrgency = 'Rendah' | 'Sedang' | 'Tinggi';

export type ReportStatus = 'Baru' | 'Ditinjau' | 'Ditindaklanjuti' | 'Selesai';

export interface CitizenReportRecord {
  id: string;
  ticketNumber: string;
  kategoriAduan: ReportCategory;
  namaObjek: string;
  kabKota: KaltimRegency;
  lokasiUmum: string;
  urgensi: ReportUrgency;
  uraian: string;
  buktiUrl: string;
  isAnonim: boolean;
  pelaporNama: string;
  pelaporEmail: string;
  status: ReportStatus;
  catatanAdmin: string;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

export type ContributionCategory =
  | 'Informasi Terbaru'
  | 'Catatan & Sejarah Lokal'
  | 'Foto / Dokumen Arsip'
  | 'Koreksi / Pelengkap Data'
  | 'Lainnya';

export type DonationMethod = ContributionCategory;

export type DonationStatus = 'Menunggu Verifikasi' | 'Terverifikasi' | 'Ditolak';

export type DriveSyncStatus = 'pending' | 'synced' | 'error' | 'not_applicable';
export type EmailSyncStatus = 'pending' | 'sent' | 'error' | 'not_applicable';

export interface DonationRecord {
  id: string;
  judulInformasi: string;
  jenisKontribusi: ContributionCategory;
  kabKota: string;
  objekTerkait: string;
  sumberReferensi: string;
  namaDonatur: string;
  isAnonim: boolean;
  pesan: string;
  buktiUrl: string;
  status: DonationStatus;
  catatanAdmin: string;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
  submissionMode?: 'form' | 'word';
  wordFileName?: string;
  wordFileSize?: number;
  wordFileMime?: string;
  wordFileBase64?: string;
  driveSyncStatus?: DriveSyncStatus;
  driveFileId?: string;
  driveFileUrl?: string;
  emailSyncStatus?: EmailSyncStatus;
  syncError?: string;
  nominal?: number;
  metode?: string;
}

export type AdminNotificationType = 'contribution_word' | 'contribution_form' | 'report_aduan';

export interface AdminNotificationRecord {
  id: string;
  type: AdminNotificationType;
  refId: string;
  title: string;
  summary: string;
  senderLabel: string;
  hasAttachment: boolean;
  fileName: string;
  isRead: boolean;
  ownerId: string;
  createdAt: string;
}

export interface WorkspaceIntegrationConfig {
  driveFolderInput: string;
  driveFolderId: string;
  adminEmail: string;
  autoSyncEnabled: boolean;
  updatedBy?: string;
  updatedAt?: string;
}

export type StudyMaterialCategory =
  | 'Material & Pelapukan'
  | 'Arsitektur & Struktur'
  | 'Epigrafi & Batu'
  | 'Spasial & Etika'
  | 'Konservasi Umum';

export interface StudyMaterialRecord {
  id: string;
  kode: string;
  judul: string;
  kategori: StudyMaterialCategory;
  ringkasan: string;
  isi: string;
  sumber: string;
  statusPublikasi: 'Publikasi' | 'Draf';
  urutan: number;
  updatedAt: string;
}

export interface SiteSettings {
  siteName: string;
  siteTagline: string;
  siteLogoUrl: string;
  siteLogoAlt: string;
  heroLabel: string;
  heroTitle: string;
  heroSubtitle: string;
  heroCtaPrimary: string;
  heroCtaSecondary: string;
  heroImageSrc: string;
  heroImageCaption: string;
  heroImageCredit: string;
  homeFeaturedLabel: string;
  homeFeaturedTitle: string;
  homeCategoriesLabel: string;
  homeCategoriesTitle: string;
  homeCategoriesDesc: string;
  homeLabTitle: string;
  homeLabDesc: string;
  homeLensTitle: string;
  homeLensDesc: string;
  homeNewsLabel: string;
  homeNewsTitle: string;
  homeSupportTitle: string;
  homeSupportDesc: string;
  closingBannerLabel: string;
  closingBannerTitle: string;
  closingBannerDesc: string;
  bannerClosingUrl: string;
  bannerLabUrl: string;
  bannerAiLensUrl: string;
  bannerAboutUrl: string;
  bannerAduanUrl: string;
  bannerDonasiUrl: string;
  categoryImgBenda: string;
  categoryImgBangunan: string;
  categoryImgStruktur: string;
  categoryImgSitus: string;
  categoryImgKawasan: string;
  indexPageLabel: string;
  indexPageTitle: string;
  newsPageLabel: string;
  newsPageTitle: string;
  labPageLabel: string;
  labPageTitle: string;
  labPageDesc: string;
  aiLensLabel: string;
  aiLensTitle: string;
  aiLensDesc: string;
  reportPageLabel: string;
  reportPageTitle: string;
  aboutPageLabel: string;
  aboutPageTitle: string;
  aboutPageLead: string;
  aboutPurposeTitle: string;
  aboutPurposeP1: string;
  aboutPurposeP2: string;
  aboutFeaturesTitle: string;
  aboutParticipationTitle: string;
  aboutAduanCardTitle: string;
  aboutAduanCardDesc: string;
  aboutDonasiCardTitle: string;
  aboutDonasiCardDesc: string;
  aboutText: string;
  contactInfo: string;
  footerNote: string;
  footerCredit: string;
  reportIntroText: string;
  donationPageLabel: string;
  donationTitle: string;
  donationDescription: string;
  donationBankName: string;
  donationAccountNumber: string;
  donationAccountHolder: string;
  donationQrisUrl: string;
  donationContactNote: string;
  enableAiLensTab: boolean;
  enableLabTab: boolean;
  enableDonationTab: boolean;
  customFontDisplay?: string;
  customFontSans?: string;
  customPrimaryColorLight?: string;
  customPrimaryColorDark?: string;
  customCanvasLight?: string;
  customCanvasDark?: string;
  updatedAt: string;
}

export interface CloudConfig {
  enabled: boolean;
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  appId: string;
}

export interface StrataStoreSnapshot {
  schemaVersion: string;
  updatedAt: string;
  heritages: HeritageRecord[];
  articles: NewsArticle[];
  aiPresets: AiPreset[];
  studyMaterials: StudyMaterialRecord[];
  settings: SiteSettings;
}

export type StrataRoute =
  | { page: 'home' }
  | { page: 'index'; initialRegency?: string; initialForm?: string; initialQuery?: string }
  | { page: 'detail'; id: string }
  | { page: 'news'; articleId?: string }
  | { page: 'ai-lens'; siteId?: string }
  | { page: 'lab'; labId?: 'karst' | 'forensik' | 'akustik' | 'struktur' | 'epigrafi'; cardCode?: string }
  | { page: 'aduan' }
  | { page: 'donasi' }
  | { page: 'auth'; mode: 'login' | 'register' | 'forgot'; redirect?: string }
  | { page: 'about' }
  | { page: 'admin' }
  | { page: 'print' };
