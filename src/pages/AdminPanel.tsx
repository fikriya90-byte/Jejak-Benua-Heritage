import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Check,
  CloudDownload,
  CloudUpload,
  Copy,
  Download,
  EyeOff,
  ImagePlus,
  LogIn,
  LogOut,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import { AdminHeritageForm } from '../components/AdminHeritageForm';
import { DesignationBadge, VisibilityBadge } from '../components/StatusPill';
import { EDITORIAL_VISUALS } from '../data/editorialVisuals';
import { SOURCE_DOC_2020 } from '../data/seedData';
import { FIREBASE_CONFIG } from '../lib/firebase';
import { compressImageFile } from '../lib/imageCompress';
import { copyTextToClipboard, isHttpsOrDataUrl, isSafeExternalUrl } from '../lib/safeUrl';
import {
  deleteAiPresetFromFirestore,
  deleteArticleFromFirestore,
  deleteDonationFromFirestore,
  deleteHeritageFromFirestore,
  deleteReportFromFirestore,
  deleteStudyMaterialFromFirestore,
  fetchAllDonationsForAdmin,
  fetchAllReportsForAdmin,
  fetchPublicCloudSnapshot,
  pushSnapshotToFirestore,
  saveAiPresetToFirestore,
  saveSettingsToFirestore,
  saveSingleArticleToFirestore,
  saveSingleHeritageToFirestore,
  saveStudyMaterialToFirestore,
  signInWithGoogle,
  signOutFirebase,
  updateDonationStatusInFirestore,
  updateReportStatusInFirestore,
} from '../services/firebaseSync';
import {
  buildPublicSafeSnapshot,
  FIRESTORE_SECURITY_RULES_TEMPLATE,
  validateStrataSnapshot,
} from '../services/syncService';
import {
  AiPreset,
  AiStyleFamily,
  CitizenReportRecord,
  DonationRecord,
  DonationStatus,
  HeritageRecord,
  KALTIM_REGENCIES,
  NewsArticle,
  NewsCategory,
  ReportStatus,
  SiteSettings,
  StrataStoreSnapshot,
  StudyMaterialCategory,
  StudyMaterialRecord,
} from '../types/strata';

interface AdminPanelProps {
  snapshot: StrataStoreSnapshot;
  firebaseUser?: User | null;
  isFirebaseAdmin?: boolean;
  authReady?: boolean;
  onCommit: (next: StrataStoreSnapshot) => Promise<void>;
  onResetAll: () => Promise<void>;
}

type AdminTab = 'heritages' | 'news' | 'aduan' | 'donasi' | 'kajian' | 'cms' | 'sync';

const NEWS_CATEGORIES: NewsCategory[] = [
  'Metodologi',
  'Kerja Lapangan',
  'Catatan Arsip',
  'Temuan ODCB',
  'Konservasi',
];

const STUDY_CATEGORIES: StudyMaterialCategory[] = [
  'Material & Pelapukan',
  'Arsitektur & Struktur',
  'Epigrafi & Batu',
  'Spasial & Etika',
  'Konservasi Umum',
];

const REPORT_STATUSES: ReportStatus[] = ['Baru', 'Ditinjau', 'Ditindaklanjuti', 'Selesai'];
const DONATION_STATUSES: DonationStatus[] = ['Menunggu Verifikasi', 'Terverifikasi', 'Ditolak'];
const TONE_FILTERS: AiPreset['toneFilter'][] = [
  'sepia',
  'analog70',
  'monokrom',
  'karikatur_warna',
  'etsa',
  'cat_air',
];

type CmsSection = 'identitas' | 'beranda' | 'visual' | 'halaman' | 'tentang' | 'preset';

type SettingsImageField =
  | 'siteLogoUrl'
  | 'heroImageSrc'
  | 'bannerClosingUrl'
  | 'bannerLabUrl'
  | 'bannerAiLensUrl'
  | 'bannerAboutUrl'
  | 'bannerAduanUrl'
  | 'bannerDonasiUrl'
  | 'categoryImgBenda'
  | 'categoryImgBangunan'
  | 'categoryImgStruktur'
  | 'categoryImgSitus'
  | 'categoryImgKawasan';

const BANNER_SLOTS: {
  field: SettingsImageField;
  label: string;
  page: string;
  defaultSrc: string;
}[] = [
  {
    field: 'bannerClosingUrl',
    label: 'Banner Penutup Beranda',
    page: 'Bagian bawah halaman Beranda',
    defaultSrc: EDITORIAL_VISUALS.mahakamDawn.src,
  },
  {
    field: 'bannerLabUrl',
    label: 'Banner Ruang Kajian',
    page: 'Header #/ruang-kajian & kartu Beranda',
    defaultSrc: EDITORIAL_VISUALS.epigraphyStone.src,
  },
  {
    field: 'bannerAiLensUrl',
    label: 'Banner Lensa Waktu',
    page: 'Header #/lensa-waktu & kartu Beranda',
    defaultSrc: EDITORIAL_VISUALS.archivalDesk.src,
  },
  {
    field: 'bannerAboutUrl',
    label: 'Banner Tentang',
    page: 'Header halaman #/tentang',
    defaultSrc: EDITORIAL_VISUALS.archivalDesk.src,
  },
  {
    field: 'bannerAduanUrl',
    label: 'Banner Portal Aduan',
    page: 'Header halaman #/aduan',
    defaultSrc: EDITORIAL_VISUALS.masjidUlin.src,
  },
  {
    field: 'bannerDonasiUrl',
    label: 'Banner Halaman Kontribusi',
    page: 'Header halaman #/kontribusi',
    defaultSrc: EDITORIAL_VISUALS.kedatonArchive.src,
  },
];

const CATEGORY_IMAGE_SLOTS: {
  field: SettingsImageField;
  label: string;
  defaultSrc: string;
}[] = [
  { field: 'categoryImgBenda', label: 'Kategori Benda', defaultSrc: EDITORIAL_VISUALS.tajauJars.src },
  { field: 'categoryImgBangunan', label: 'Kategori Bangunan', defaultSrc: EDITORIAL_VISUALS.masjidUlin.src },
  { field: 'categoryImgStruktur', label: 'Kategori Struktur', defaultSrc: EDITORIAL_VISUALS.industrialStructure.src },
  { field: 'categoryImgSitus', label: 'Kategori Situs', defaultSrc: EDITORIAL_VISUALS.karstCave.src },
  { field: 'categoryImgKawasan', label: 'Kategori Kawasan', defaultSrc: EDITORIAL_VISUALS.kedatonArchive.src },
];

function createEmptyHeritage(): HeritageRecord {
  return {
    id: `jb-${Date.now().toString(36)}`,
    nama: '',
    nomorTercatat: { idRegnas: '', nomorSK: '', nomorInventaris: '', nomorLainnya: '' },
    foto: [],
    deskripsi: '',
    keteranganDetail: {
      jenisObjek: 'Situs',
      statusHukum: 'ODCB',
      peringkatPenetapan: '',
      kabKota: 'Kab. Kutai Kartanegara',
      kecamatan: '',
      desaKelurahan: '',
      lokasiAlamat: '',
      periodisasi: '',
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
    catatanStatusData: '',
    verificationStatus: 'input_admin',
    etikaKunjungan: '',
    koordinat: { lat: null, lng: null },
    mapVisibility: 'terkabur_ketat',
    radiusKaburKm: 10,
    mapsUrl: '',
    rawanPenjarahan: false,
    izinkanLensaAi: false,
    eraAcuanAi: '',
    promptAtmosferAi: '',
    featuredHome: false,
    updatedAt: new Date().toISOString(),
  };
}

function getCompleteness(item: HeritageRecord) {
  const hasPhoto = item.foto.length > 0;
  const nt = item.nomorTercatat;
  const hasNo = Boolean(nt.idRegnas || nt.nomorSK || nt.nomorInventaris || nt.nomorLainnya);
  const hasDesc = item.deskripsi.trim().length > 0;
  const kd = item.keteranganDetail;
  const hasDetail = Boolean(
    kd.kecamatan || kd.periodisasi || kd.bahanMaterial || kd.dimensiUkuran || kd.ancamanFisik
  );
  return { hasPhoto, hasNo, hasDesc, hasDetail };
}

export function AdminPanel({
  snapshot,
  firebaseUser = null,
  isFirebaseAdmin = false,
  authReady = true,
  onCommit,
  onResetAll,
}: AdminPanelProps) {
  const [authed, setAuthed] = useState(false);
  const [userInput, setUserInput] = useState('admin');
  const [passInput, setPassInput] = useState('');
  const [loginError, setLoginError] = useState('');

  const [activeTab, setActiveTab] = useState<AdminTab>('heritages');
  const [editingItem, setEditingItem] = useState<HeritageRecord | null>(null);
  const [showEmptyColumns, setShowEmptyColumns] = useState(false);
  const [toast, setToast] = useState('');

  // News state
  const [newsDraft, setNewsDraft] = useState<NewsArticle | null>(null);

  // Study material state
  const [studyDraft, setStudyDraft] = useState<StudyMaterialRecord | null>(null);

  // AI Preset state
  const [presetDraft, setPresetDraft] = useState<AiPreset | null>(null);

  // Aduan (Firestore) state
  const [reports, setReports] = useState<CitizenReportRecord[]>([]);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [reportFilter, setReportFilter] = useState<ReportStatus | ''>('');
  const [reportNoteDrafts, setReportNoteDrafts] = useState<Record<string, string>>({});

  // Donations (Firestore) state
  const [donations, setDonations] = useState<DonationRecord[]>([]);
  const [donationsLoading, setDonationsLoading] = useState(false);
  const [donationNoteDrafts, setDonationNoteDrafts] = useState<Record<string, string>>({});

  // CMS settings state
  const [settingsDraft, setSettingsDraft] = useState(snapshot.settings);
  const [cmsSection, setCmsSection] = useState<CmsSection>('identitas');

  // Sync / Firebase state
  const [syncBusy, setSyncBusy] = useState(false);
  const [syncError, setSyncError] = useState('');
  const [syncStatusMsg, setSyncStatusMsg] = useState('');
  const [importError, setImportError] = useState('');
  const [rulesCopied, setRulesCopied] = useState(false);
  const [autoPushOnSave, setAutoPushOnSave] = useState(true);

  const toastTimerRef = useRef<number | null>(null);
  const isUnlocked = authed || isFirebaseAdmin;

  const notify = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(''), 4200);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    setSettingsDraft(snapshot.settings);
  }, [snapshot.settings]);

  const loadReports = useCallback(async () => {
    if (!isFirebaseAdmin) return;
    setReportsLoading(true);
    try {
      const list = await fetchAllReportsForAdmin();
      setReports(list);
      const notes: Record<string, string> = {};
      list.forEach((r) => { notes[r.id] = r.catatanAdmin; });
      setReportNoteDrafts(notes);
    } catch (err) {
      notify(`Gagal memuat aduan: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setReportsLoading(false);
    }
  }, [isFirebaseAdmin]);

  const loadDonations = useCallback(async () => {
    if (!isFirebaseAdmin) return;
    setDonationsLoading(true);
    try {
      const list = await fetchAllDonationsForAdmin();
      setDonations(list);
      const notes: Record<string, string> = {};
      list.forEach((d) => { notes[d.id] = d.catatanAdmin; });
      setDonationNoteDrafts(notes);
    } catch (err) {
      notify(`Gagal memuat kontribusi informasi: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setDonationsLoading(false);
    }
  }, [isFirebaseAdmin]);

  useEffect(() => {
    if (activeTab === 'aduan' && isFirebaseAdmin) void loadReports();
    if (activeTab === 'donasi' && isFirebaseAdmin) void loadDonations();
  }, [activeTab, isFirebaseAdmin, loadReports, loadDonations]);

  const handleGoogleSignIn = async () => {
    setLoginError('');
    setSyncError('');
    setSyncBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.includes('popup-closed-by-user')) {
        setLoginError('Gagal masuk dengan Google. Periksa izin popup peramban Anda.');
        setSyncError(`Gagal autentikasi Google: ${msg}`);
      }
    } finally {
      setSyncBusy(false);
    }
  };

  const handleGoogleSignOut = async () => {
    setSyncBusy(true);
    try {
      await signOutFirebase();
      setAuthed(false);
      setSyncStatusMsg('Sesi Google telah keluar.');
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : String(err));
    } finally {
      setSyncBusy(false);
    }
  };

  const handlePullFromCloud = async () => {
    setSyncError('');
    setSyncStatusMsg('');
    setSyncBusy(true);
    try {
      const pulled = await fetchPublicCloudSnapshot(snapshot, isFirebaseAdmin);
      if (!pulled) {
        setSyncStatusMsg('Firestore masih kosong. Klik "Kirim Semua ke Firestore" untuk mengirim data awal.');
        return;
      }
      await onCommit(pulled);
      setSettingsDraft(pulled.settings);
      const msg = `Data ditarik dari Firestore: ${pulled.heritages.length} cagar budaya, ${pulled.articles.length} catatan, ${pulled.studyMaterials.length} kajian, ${pulled.aiPresets.length} preset.`;
      setSyncStatusMsg(msg);
      notify(msg);
    } catch (err) {
      setSyncError(
        `Gagal menarik data dari Firestore: ${err instanceof Error ? err.message : String(err)}`
      );
    } finally {
      setSyncBusy(false);
    }
  };

  const handlePushToCloud = async () => {
    if (!firebaseUser || !isFirebaseAdmin) {
      setSyncError('Masuk menggunakan akun Google admin terverifikasi terlebih dahulu.');
      return;
    }
    setSyncError('');
    setSyncStatusMsg('');
    setSyncBusy(true);
    try {
      const res = await pushSnapshotToFirestore(snapshot, firebaseUser);
      const fotoNote =
        res.skippedBase64Fotos > 0
          ? ` (${res.skippedBase64Fotos} foto base64 lokal tetap di IndexedDB.)`
          : '';
      const msg = `Sinkron selesai: ${res.heritagesCount} cagar budaya, ${res.articlesCount} catatan, ${res.studyCount} kajian, ${res.presetsCount} preset & pengaturan.${fotoNote}`;
      setSyncStatusMsg(msg);
      notify(msg);
    } catch (err) {
      setSyncError(
        `Gagal menyinkronkan ke Firestore: ${err instanceof Error ? err.message : String(err)}`
      );
    } finally {
      setSyncBusy(false);
    }
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      userInput.trim() === 'admin' &&
      (passInput === 'jejakbenua2026' || passInput === 'kaltimstrata2026')
    ) {
      setAuthed(true);
      setLoginError('');
    } else {
      setLoginError('Kredensial demo lokal tidak sesuai (admin / jejakbenua2026).');
    }
  };

  const countByRegency = useMemo(() => {
    const map: Record<string, number> = {};
    KALTIM_REGENCIES.forEach((k) => { map[k] = 0; });
    snapshot.heritages.forEach((h) => {
      map[h.keteranganDetail.kabKota] = (map[h.keteranganDetail.kabKota] ?? 0) + 1;
    });
    return map;
  }, [snapshot.heritages]);

  const verifiedContributionCount = useMemo(
    () => donations.filter((d) => d.status === 'Terverifikasi').length,
    [donations]
  );

  if (!isUnlocked) {
    return (
      <div className="mx-auto max-w-md px-5 py-20">
        <div className="rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-8 shadow-sm">
          <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--accent-brass)]">
            Panel Pengelola · Firestore &amp; IndexedDB
          </p>
          <h1 className="mt-2 font-serif text-3xl font-normal text-[var(--text-primary)]">
            Admin Jejak Benua Heritage
          </h1>

          <div className="mt-6 space-y-3 border-b border-[var(--border-divider)] pb-6">
            <p className="text-[13px] leading-relaxed text-[var(--text-secondary)]">
              Masuk dengan akun Google pengelola terverifikasi untuk mengelola seluruh fitur secara langsung di{' '}
              <strong>Cloud Firestore</strong> (Cagar Budaya, Kabar, Aduan, Kontribusi Info, Ruang Kajian, Preset, Pengaturan).
            </p>
            {firebaseUser ? (
              <div className="space-y-2 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-[12px]">
                <div className="font-mono text-[var(--text-primary)]">{firebaseUser.email}</div>
                <p className="text-[var(--text-secondary)]">
                  {authReady
                    ? 'Akun ini masuk, namun belum terdaftar sebagai admin Firestore.'
                    : 'Memeriksa hak akses admin...'}
                </p>
                <button
                  type="button"
                  onClick={() => void handleGoogleSignOut()}
                  disabled={syncBusy}
                  className="inline-flex cursor-pointer items-center gap-1.5 font-mono text-[11px] text-[var(--status-redacted-fg)] underline underline-offset-4"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Keluar Akun</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void handleGoogleSignIn()}
                disabled={syncBusy}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-[3px] bg-[var(--accent-emerald)] py-2.5 text-[14px] font-medium text-white hover:bg-[var(--accent-emerald-hover)] disabled:opacity-60"
              >
                <LogIn className="h-4 w-4" />
                <span>{syncBusy ? 'Membuka Google...' : 'Masuk dengan Google (Admin)'}</span>
              </button>
            )}
          </div>

          <p className="mt-5 text-[12px] leading-relaxed text-[var(--text-secondary)]">
            Alternatif mode luring / demo lokal (<code>admin</code> / <code>jejakbenua2026</code>) hanya menyimpan ke IndexedDB peramban ini.
          </p>

          <form onSubmit={handleLogin} className="mt-4 space-y-4">
            <div>
              <label className="block font-mono text-[11px] uppercase text-[var(--text-secondary)]">
                Pengguna Lokal
              </label>
              <input
                type="text"
                value={userInput}
                onChange={(e) => setUserInput(e.target.value)}
                className="mt-1 w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[14px]"
              />
            </div>
            <div>
              <label className="block font-mono text-[11px] uppercase text-[var(--text-secondary)]">
                Kata Sandi Demo
              </label>
              <input
                type="password"
                value={passInput}
                onChange={(e) => setPassInput(e.target.value)}
                placeholder="Masukkan kata sandi"
                className="mt-1 w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[14px]"
              />
            </div>
            {loginError && (
              <p className="font-mono text-[11px] text-[var(--status-redacted-fg)]">{loginError}</p>
            )}
            <button
              type="submit"
              className="w-full cursor-pointer rounded-[3px] border border-[var(--border-hairline)] py-2.5 text-[13px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-emerald)]"
            >
              Masuk Mode Demo Lokal
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ---- CRUD HANDLERS ----
  const handleSaveHeritage = async (rec: HeritageRecord) => {
    const exists = snapshot.heritages.some((h) => h.id === rec.id);
    const nextHeritages = exists
      ? snapshot.heritages.map((h) => (h.id === rec.id ? rec : h))
      : [rec, ...snapshot.heritages];
    await onCommit({ ...snapshot, heritages: nextHeritages });
    setEditingItem(null);

    if (autoPushOnSave && firebaseUser && isFirebaseAdmin) {
      try {
        const res = await saveSingleHeritageToFirestore(rec, firebaseUser);
        const note = res.skippedBase64Fotos > 0 ? ` (${res.skippedBase64Fotos} foto base64 lokal.)` : '';
        notify(`Entri disimpan & disinkronkan ke Firestore.${note}`);
        return;
      } catch (err) {
        notify(`Tersimpan lokal, gagal kirim Firestore: ${err instanceof Error ? err.message : String(err)}`);
        return;
      }
    }
    notify('Entri disimpan ke IndexedDB lokal.');
  };

  const handleDeleteHeritage = async (id: string) => {
    const nextHeritages = snapshot.heritages.filter((h) => h.id !== id);
    await onCommit({ ...snapshot, heritages: nextHeritages });
    if (autoPushOnSave && isFirebaseAdmin) {
      try {
        await deleteHeritageFromFirestore(id);
        notify('Entri dihapus lokal & dari Firestore.');
        return;
      } catch {
        // silent fallback
      }
    }
    notify('Entri dihapus dari arsip lokal.');
  };

  const handleSaveNews = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsDraft || !newsDraft.judul.trim()) return;
    if (newsDraft.coverImageUrl && !isHttpsOrDataUrl(newsDraft.coverImageUrl)) {
      notify('URL foto sampul artikel harus diawali https:// yang valid.');
      return;
    }
    const stamped = { ...newsDraft, updatedAt: new Date().toISOString() };
    const exists = snapshot.articles.some((a) => a.id === stamped.id);
    const nextArticles = exists
      ? snapshot.articles.map((a) => (a.id === stamped.id ? stamped : a))
      : [stamped, ...snapshot.articles];
    await onCommit({ ...snapshot, articles: nextArticles });
    setNewsDraft(null);

    if (autoPushOnSave && firebaseUser && isFirebaseAdmin) {
      try {
        await saveSingleArticleToFirestore(stamped, firebaseUser);
        notify('Catatan disimpan & disinkronkan ke Firestore.');
        return;
      } catch (err) {
        notify(`Tersimpan lokal, gagal kirim Firestore: ${err instanceof Error ? err.message : String(err)}`);
        return;
      }
    }
    notify('Catatan disimpan lokal.');
  };

  const handleDeleteNews = async (id: string) => {
    await onCommit({ ...snapshot, articles: snapshot.articles.filter((a) => a.id !== id) });
    if (autoPushOnSave && isFirebaseAdmin) {
      await deleteArticleFromFirestore(id).catch(() => {});
    }
    notify('Catatan dihapus.');
  };

  const handleSaveStudyMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studyDraft || !studyDraft.judul.trim()) return;
    const stamped = { ...studyDraft, updatedAt: new Date().toISOString() };
    const current = snapshot.studyMaterials ?? [];
    const exists = current.some((m) => m.id === stamped.id);
    const nextList = (exists
      ? current.map((m) => (m.id === stamped.id ? stamped : m))
      : [stamped, ...current]
    ).sort((a, b) => a.urutan - b.urutan);
    await onCommit({ ...snapshot, studyMaterials: nextList });
    setStudyDraft(null);

    if (autoPushOnSave && firebaseUser && isFirebaseAdmin) {
      try {
        await saveStudyMaterialToFirestore(stamped, firebaseUser);
        notify('Materi Ruang Kajian disimpan & disinkronkan ke Firestore.');
        return;
      } catch (err) {
        notify(`Tersimpan lokal, gagal kirim Firestore: ${err instanceof Error ? err.message : String(err)}`);
        return;
      }
    }
    notify('Materi Ruang Kajian disimpan lokal.');
  };

  const handleDeleteStudyMaterial = async (id: string) => {
    const nextList = (snapshot.studyMaterials ?? []).filter((m) => m.id !== id);
    await onCommit({ ...snapshot, studyMaterials: nextList });
    if (autoPushOnSave && isFirebaseAdmin) {
      await deleteStudyMaterialFromFirestore(id).catch(() => {});
    }
    notify('Materi kajian dihapus.');
  };

  const handleSavePreset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!presetDraft || !presetDraft.nama.trim()) return;
    const current = snapshot.aiPresets ?? [];
    const exists = current.some((p) => p.id === presetDraft.id);
    const nextPresets = exists
      ? current.map((p) => (p.id === presetDraft.id ? presetDraft : p))
      : [...current, presetDraft];
    await onCommit({ ...snapshot, aiPresets: nextPresets });
    setPresetDraft(null);

    if (autoPushOnSave && firebaseUser && isFirebaseAdmin) {
      try {
        await saveAiPresetToFirestore(presetDraft, firebaseUser);
        notify('Preset Lensa Waktu disimpan & disinkronkan ke Firestore.');
        return;
      } catch (err) {
        notify(`Tersimpan lokal, gagal kirim Firestore: ${err instanceof Error ? err.message : String(err)}`);
        return;
      }
    }
    notify('Preset Lensa Waktu disimpan lokal.');
  };

  const handleDeletePreset = async (id: string) => {
    const nextPresets = (snapshot.aiPresets ?? []).filter((p) => p.id !== id);
    await onCommit({ ...snapshot, aiPresets: nextPresets });
    if (autoPushOnSave && isFirebaseAdmin) {
      await deleteAiPresetFromFirestore(id).catch(() => {});
    }
    notify('Preset dihapus.');
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const imgFields: SettingsImageField[] = [
      'siteLogoUrl',
      'heroImageSrc',
      'bannerClosingUrl',
      'bannerLabUrl',
      'bannerAiLensUrl',
      'bannerAboutUrl',
      'bannerAduanUrl',
      'bannerDonasiUrl',
      'categoryImgBenda',
      'categoryImgBangunan',
      'categoryImgStruktur',
      'categoryImgSitus',
      'categoryImgKawasan',
    ];
    for (const f of imgFields) {
      const val = String(settingsDraft[f] ?? '').trim();
      if (val && !isHttpsOrDataUrl(val)) {
        notify(`Kolom gambar "${f}" harus diawali https:// yang valid.`);
        return;
      }
    }
    const updated: SiteSettings = {
      ...settingsDraft,
      donationQrisUrl: isSafeExternalUrl(settingsDraft.donationQrisUrl)
        ? settingsDraft.donationQrisUrl.trim()
        : '',
      updatedAt: new Date().toISOString(),
    };
    await onCommit({ ...snapshot, settings: updated });
    if (autoPushOnSave && firebaseUser && isFirebaseAdmin) {
      try {
        await saveSettingsToFirestore(updated, firebaseUser);
        notify('Pengaturan situs & kontribusi tersimpan dan disinkronkan ke Firestore.');
        return;
      } catch (err) {
        notify(`Tersimpan lokal, gagal kirim Firestore: ${err instanceof Error ? err.message : String(err)}`);
        return;
      }
    }
    notify('Pengaturan disimpan lokal.');
  };

  const handleSettingsImageUpload = async (
    field: SettingsImageField,
    maxDim: number,
    label: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, maxDim, 0.85);
      setSettingsDraft((s) => ({ ...s, [field]: compressed }));
      notify(
        `${label} dimuat (lokal IndexedDB); klik Simpan Pengaturan Situs. Untuk sinkron lintas pengunjung via Firestore, gunakan URL https://.`
      );
    } catch {
      notify(`Gagal memproses ${label}. Gunakan berkas PNG, JPG, atau WebP.`);
    } finally {
      e.target.value = '';
    }
  };

  const handleUpdateReport = async (id: string, status: ReportStatus) => {
    try {
      await updateReportStatusInFirestore(id, status, reportNoteDrafts[id] ?? '');
      setReports((prev) =>
        prev.map((r) => (r.id === id ? { ...r, status, catatanAdmin: reportNoteDrafts[id] ?? '' } : r))
      );
      notify(`Status aduan diperbarui menjadi "${status}".`);
    } catch (err) {
      notify(`Gagal memperbarui aduan: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleDeleteReport = async (id: string) => {
    try {
      await deleteReportFromFirestore(id);
      setReports((prev) => prev.filter((r) => r.id !== id));
      notify('Aduan dihapus dari Firestore.');
    } catch (err) {
      notify(`Gagal menghapus aduan: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleUpdateDonation = async (id: string, status: DonationStatus) => {
    try {
      await updateDonationStatusInFirestore(id, status, donationNoteDrafts[id] ?? '');
      setDonations((prev) =>
        prev.map((d) => (d.id === id ? { ...d, status, catatanAdmin: donationNoteDrafts[id] ?? '' } : d))
      );
      notify(`Status kontribusi informasi diperbarui menjadi "${status}".`);
    } catch (err) {
      notify(`Gagal memperbarui kontribusi: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleDeleteDonation = async (id: string) => {
    try {
      await deleteDonationFromFirestore(id);
      setDonations((prev) => prev.filter((d) => d.id !== id));
      notify('Catatan kontribusi informasi dihapus.');
    } catch (err) {
      notify(`Gagal menghapus kontribusi: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const downloadJson = (filename: string, payload: unknown) => {
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = validateStrataSnapshot(text);
    if (!res.ok || !res.snapshot) {
      setImportError(res.errors.join(' '));
      return;
    }
    setImportError('');
    await onCommit(res.snapshot);
    setSettingsDraft(res.snapshot.settings);
    notify('Cadangan JSON berhasil divalidasi dan dimuat.');
    e.target.value = '';
  };

  const visibleReports = reportFilter ? reports.filter((r) => r.status === reportFilter) : reports;

  return (
    <div className="mx-auto max-w-[1320px] px-5 py-10 md:px-10 md:py-14">
      <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-[var(--border-hairline)] pb-5">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--accent-brass)]">
            Panel Pengelola Terintegrasi · Skema v{snapshot.schemaVersion}
            {isFirebaseAdmin ? ' · Firestore Aktif' : ' · Mode Demo Lokal'}
          </p>
          <h1 className="mt-1 font-serif text-[32px] font-normal text-[var(--text-primary)]">
            Admin Jejak Benua Heritage
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          {firebaseUser && (
            <span className="font-mono text-[11px] text-[var(--text-secondary)]">
              {firebaseUser.email} {isFirebaseAdmin ? '· Admin' : ''}
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              if (firebaseUser) void handleGoogleSignOut();
              else setAuthed(false);
            }}
            className="cursor-pointer font-mono text-[12px] text-[var(--text-secondary)] underline underline-offset-4 hover:text-[var(--text-primary)]"
          >
            {firebaseUser ? 'Keluar Akun' : 'Keluar Demo'}
          </button>
        </div>
      </div>

      {toast && (
        <div className="mt-4 flex items-center gap-2 rounded-[2px] border border-[var(--status-ditetapkan-border)] bg-[var(--bg-elevated)] px-4 py-2.5 font-mono text-[12px] text-[var(--status-ditetapkan-fg)]">
          <RefreshCw className="h-3.5 w-3.5" />
          <span>{toast}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="no-scrollbar mt-5 flex gap-5 overflow-x-auto border-b border-[var(--border-divider)]">
        {(
          [
            { id: 'heritages', label: `Cagar Budaya (${snapshot.heritages.length})` },
            { id: 'news', label: `Kabar (${snapshot.articles.length})` },
            { id: 'aduan', label: `Aduan (${reports.length})` },
            { id: 'donasi', label: `Kontribusi Info (${donations.length})` },
            { id: 'kajian', label: `Ruang Kajian (${(snapshot.studyMaterials ?? []).length})` },
            { id: 'cms', label: 'Beranda, Kontribusi & Preset' },
            { id: 'sync', label: 'Cadangan & Firebase' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`cursor-pointer whitespace-nowrap border-b-2 pb-2.5 text-[13.5px] ${
              activeTab === tab.id
                ? 'border-[var(--accent-emerald)] font-medium text-[var(--accent-emerald)]'
                : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: HERITAGES */}
      {activeTab === 'heritages' && (
        <div className="mt-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <label className="flex cursor-pointer items-center gap-2 font-mono text-[12px] text-[var(--text-secondary)]">
              <input type="checkbox" checked={showEmptyColumns} onChange={(e) => setShowEmptyColumns(e.target.checked)} />
              <span>Tampilkan kolom kosong (Admin)</span>
            </label>
            {!editingItem && (
              <button
                type="button"
                onClick={() => setEditingItem(createEmptyHeritage())}
                className="inline-flex cursor-pointer items-center gap-2 rounded-[3px] bg-[var(--accent-emerald)] px-4 py-2 text-[13px] font-medium text-white hover:bg-[var(--accent-emerald-hover)]"
              >
                <Plus className="h-4 w-4" />
                <span>Tambah Entri Baru</span>
              </button>
            )}
          </div>

          {editingItem ? (
            <AdminHeritageForm
              initial={editingItem}
              showEmptyHint={showEmptyColumns}
              onSave={(rec) => void handleSaveHeritage(rec)}
              onCancel={() => setEditingItem(null)}
            />
          ) : (
            <>
              <div className="overflow-x-auto border border-[var(--border-hairline)] bg-[var(--bg-elevated)]">
                <table className="w-full min-w-[780px] border-collapse text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[var(--border-hairline)] font-mono text-[11px] uppercase text-[var(--text-secondary)]">
                      <th className="p-3 font-medium">Objek &amp; Wilayah</th>
                      <th className="p-3 font-medium">Status</th>
                      <th className="p-3 font-medium">Kelengkapan</th>
                      <th className="p-3 text-right font-medium">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-divider)]">
                    {snapshot.heritages.map((item) => {
                      const c = getCompleteness(item);
                      return (
                        <tr key={item.id}>
                          <td className="p-3">
                            <div className="font-serif text-[16px] text-[var(--text-primary)]">{item.nama}</div>
                            <div className="font-mono text-[11px] text-[var(--text-secondary)]">
                              {item.keteranganDetail.kabKota} · {item.keteranganDetail.jenisObjek}
                              {item.featuredHome ? ' · Unggulan Beranda' : ''}
                            </div>
                          </td>
                          <td className="space-y-1 p-3">
                            <div><DesignationBadge status={item.keteranganDetail.statusHukum} /></div>
                            <div><VisibilityBadge visibility={item.mapVisibility} /></div>
                          </td>
                          <td className="p-3 font-mono text-[11px]">
                            <div className="flex flex-wrap gap-2">
                              <span className={c.hasPhoto ? 'text-[var(--status-ditetapkan-fg)]' : 'text-[var(--text-secondary)] opacity-60'}>Foto: {c.hasPhoto ? item.foto.length : '0'}</span>
                              <span>|</span>
                              <span className={c.hasNo ? 'text-[var(--status-ditetapkan-fg)]' : 'text-[var(--text-secondary)] opacity-60'}>No.: {c.hasNo ? 'Ya' : '—'}</span>
                              <span>|</span>
                              <span className={c.hasDesc ? 'text-[var(--status-ditetapkan-fg)]' : 'text-[var(--text-secondary)] opacity-60'}>Desk.: {c.hasDesc ? 'Ya' : '—'}</span>
                            </div>
                          </td>
                          <td className="p-3 text-right">
                            <div className="inline-flex items-center gap-3">
                              <button type="button" onClick={() => setEditingItem(item)} className="cursor-pointer font-mono text-[12px] text-[var(--accent-emerald)] hover:underline">Sunting</button>
                              <button type="button" onClick={() => void handleDeleteHeritage(item.id)} className="cursor-pointer font-mono text-[12px] text-[var(--status-redacted-fg)] hover:underline">Hapus</button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="border-t border-[var(--border-divider)] pt-4">
                <p className="font-mono text-[11px] uppercase text-[var(--text-secondary)]">
                  Sebaran 10 Kabupaten/Kota Kalimantan Timur
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2 font-mono text-[11px] text-[var(--text-secondary)] sm:grid-cols-5">
                  {KALTIM_REGENCIES.map((k) => (
                    <div key={k} className="border border-[var(--border-divider)] px-2.5 py-1.5">
                      <span className="text-[var(--text-primary)]">{k}:</span>{' '}
                      <span className="tabular-nums">{countByRegency[k]}</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 2: NEWS */}
      {activeTab === 'news' && (
        <div className="mt-6 space-y-6">
          {!newsDraft && (
            <button
              type="button"
              onClick={() =>
                setNewsDraft({
                  id: `kabar-${Date.now().toString(36)}`,
                  judul: '',
                  kategori: 'Catatan Arsip',
                  ringkasan: '',
                  isi: '',
                  tanggal: new Date().toISOString().slice(0, 10),
                  kabKota: '',
                  relatedHeritageId: '',
                  sumberDokumen: SOURCE_DOC_2020,
                  statusPublikasi: 'Publikasi',
                  updatedAt: new Date().toISOString(),
                })
              }
              className="inline-flex cursor-pointer items-center gap-2 rounded-[3px] bg-[var(--accent-emerald)] px-4 py-2 text-[13px] font-medium text-white"
            >
              <Plus className="h-4 w-4" />
              <span>Tambah Catatan / Berita</span>
            </button>
          )}

          {newsDraft ? (
            <form onSubmit={(e) => void handleSaveNews(e)} className="space-y-4 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-6">
              <h3 className="font-serif text-xl">Formulir Catatan Arsip</h3>
              <input type="text" required placeholder="Judul catatan" value={newsDraft.judul} onChange={(e) => setNewsDraft((d) => (d ? { ...d, judul: e.target.value } : d))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[14px]" />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <select value={newsDraft.kategori} onChange={(e) => setNewsDraft((d) => (d ? { ...d, kategori: e.target.value as NewsCategory } : d))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px]">
                  {NEWS_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <input type="date" value={newsDraft.tanggal} onChange={(e) => setNewsDraft((d) => (d ? { ...d, tanggal: e.target.value } : d))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-[13px]" />
                <select value={newsDraft.statusPublikasi} onChange={(e) => setNewsDraft((d) => (d ? { ...d, statusPublikasi: e.target.value as 'Publikasi' | 'Draf' } : d))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px]">
                  <option value="Publikasi">Publikasi</option>
                  <option value="Draf">Draf</option>
                </select>
              </div>
              <textarea rows={2} placeholder="Ringkasan singkat" value={newsDraft.ringkasan} onChange={(e) => setNewsDraft((d) => (d ? { ...d, ringkasan: e.target.value } : d))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px]" />
              <textarea rows={6} placeholder="Isi lengkap catatan" value={newsDraft.isi} onChange={(e) => setNewsDraft((d) => (d ? { ...d, isi: e.target.value } : d))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px]" />
              <div className="space-y-2 border-t border-[var(--border-divider)] pt-3">
                <label className="block font-mono text-[10.5px] uppercase text-[var(--text-secondary)]">
                  Foto Sampul Artikel (Opsional · URL https:// atau Unggah Lokal)
                </label>
                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    type="url"
                    placeholder={
                      newsDraft.coverImageUrl?.startsWith('data:')
                        ? 'Foto lokal aktif — tempel URL https:// untuk mengganti'
                        : 'URL Foto Sampul (https://...)'
                    }
                    value={newsDraft.coverImageUrl?.startsWith('data:') ? '' : newsDraft.coverImageUrl ?? ''}
                    onChange={(e) => setNewsDraft((d) => (d ? { ...d, coverImageUrl: e.target.value } : d))}
                    className="min-w-[220px] flex-1 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-[13px]"
                  />
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-[12px]">
                    <ImagePlus className="h-3.5 w-3.5" />
                    <span>Unggah</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          const compressed = await compressImageFile(file, 1280, 0.85);
                          setNewsDraft((d) => (d ? { ...d, coverImageUrl: compressed } : d));
                          notify('Foto sampul artikel dimuat (lokal IndexedDB).');
                        } catch {
                          notify('Gagal memproses foto sampul.');
                        } finally {
                          e.target.value = '';
                        }
                      }}
                      className="hidden"
                    />
                  </label>
                  {newsDraft.coverImageUrl && (
                    <button
                      type="button"
                      onClick={() => setNewsDraft((d) => (d ? { ...d, coverImageUrl: '' } : d))}
                      className="inline-flex cursor-pointer items-center gap-1 font-mono text-[11px] text-[var(--status-redacted-fg)]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Hapus
                    </button>
                  )}
                </div>
                {newsDraft.coverImageUrl && (
                  <img
                    src={newsDraft.coverImageUrl}
                    alt="Pratinjau sampul artikel"
                    referrerPolicy="no-referrer"
                    className="h-28 w-48 border border-[var(--border-hairline)] object-cover"
                  />
                )}
              </div>
              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => setNewsDraft(null)} className="cursor-pointer rounded-[3px] border border-[var(--border-hairline)] px-4 py-2 text-[13px]">Batal</button>
                <button type="submit" className="cursor-pointer rounded-[3px] bg-[var(--accent-emerald)] px-4 py-2 text-[13px] font-medium text-white">Simpan Catatan</button>
              </div>
            </form>
          ) : (
            <ul className="divide-y divide-[var(--border-divider)] border border-[var(--border-hairline)] bg-[var(--bg-elevated)]">
              {snapshot.articles.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div>
                    <div className="font-mono text-[11px] text-[var(--text-secondary)]">
                      {a.tanggal} · {a.kategori} · {a.statusPublikasi}
                    </div>
                    <div className="font-serif text-[18px] text-[var(--text-primary)]">{a.judul}</div>
                  </div>
                  <div className="flex gap-3 font-mono text-[12px]">
                    <button type="button" onClick={() => setNewsDraft(a)} className="cursor-pointer text-[var(--accent-emerald)] hover:underline">Sunting</button>
                    <button type="button" onClick={() => void handleDeleteNews(a.id)} className="cursor-pointer text-[var(--status-redacted-fg)] hover:underline">Hapus</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* TAB 3: ADUAN MASUK (FIRESTORE) */}
      {activeTab === 'aduan' && (
        <div className="mt-6 space-y-5">
          {!isFirebaseAdmin ? (
            <div className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-6 text-[13.5px] text-[var(--text-secondary)]">
              Masuk menggunakan akun <strong>Google Admin terverifikasi</strong> untuk membaca dan menindaklanjuti aduan dari Firestore.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <select
                  value={reportFilter}
                  onChange={(e) => setReportFilter(e.target.value as ReportStatus | '')}
                  className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-1.5 text-[13px]"
                >
                  <option value="">Semua Status Aduan</option>
                  {REPORT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <button
                  type="button"
                  onClick={() => void loadReports()}
                  disabled={reportsLoading}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-1.5 font-mono text-[11px]"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${reportsLoading ? 'animate-spin' : ''}`} />
                  <span>Muat Ulang Aduan</span>
                </button>
              </div>

              {visibleReports.length === 0 ? (
                <p className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-8 text-center font-mono text-[12px] text-[var(--text-secondary)]">
                  {reportsLoading ? 'Memuat aduan...' : 'Belum ada aduan pada filter ini.'}
                </p>
              ) : (
                <div className="space-y-4">
                  {visibleReports.map((r) => (
                    <article key={r.id} className="space-y-3 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-divider)] pb-2">
                        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                          <strong className="text-[var(--text-primary)]">{r.ticketNumber}</strong>
                          <span>· {r.kategoriAduan}</span>
                          <span>· Urgensi: {r.urgensi}</span>
                          {r.isAnonim ? (
                            <span className="inline-flex items-center gap-1 border border-[var(--accent-brass)] bg-[var(--accent-brass-soft)] px-1.5 py-0.5 text-[10px] text-[var(--accent-brass)]">
                              <EyeOff className="h-3 w-3" /> Anonim
                            </span>
                          ) : (
                            <span className="text-[var(--text-secondary)]">· Pelapor: {r.pelaporNama || r.pelaporEmail}</span>
                          )}
                        </div>
                        <button type="button" onClick={() => void handleDeleteReport(r.id)} className="inline-flex cursor-pointer items-center gap-1 font-mono text-[11px] text-[var(--status-redacted-fg)] hover:underline">
                          <Trash2 className="h-3.5 w-3.5" /> Hapus
                        </button>
                      </div>

                      <div>
                        <h3 className="font-serif text-[20px] text-[var(--text-primary)]">{r.namaObjek}</h3>
                        <p className="font-mono text-[11px] text-[var(--text-secondary)]">
                          {r.kabKota}{r.lokasiUmum ? ` · ${r.lokasiUmum}` : ''} · {r.createdAt.slice(0, 10)}
                        </p>
                        <p className="mt-2 whitespace-pre-line text-[13.5px] text-[var(--text-primary)]">{r.uraian}</p>
                        {r.buktiUrl && isSafeExternalUrl(r.buktiUrl) && (
                          <a href={r.buktiUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block font-mono text-[11px] text-[var(--accent-emerald)] underline">
                            Lihat Bukti Lampiran ↗
                          </a>
                        )}
                      </div>

                      <div className="grid grid-cols-1 gap-3 border-t border-[var(--border-divider)] pt-3 md:grid-cols-12">
                        <input
                          type="text"
                          placeholder="Tulis tanggapan / catatan penanganan untuk pelapor..."
                          value={reportNoteDrafts[r.id] ?? ''}
                          onChange={(e) => setReportNoteDrafts((prev) => ({ ...prev, [r.id]: e.target.value }))}
                          className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-[13px] md:col-span-7"
                        />
                        <div className="flex flex-wrap gap-1.5 md:col-span-5 md:justify-end">
                          {REPORT_STATUSES.map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => void handleUpdateReport(r.id, st)}
                              className={`cursor-pointer rounded-[2px] border px-2 py-1 font-mono text-[10px] ${
                                r.status === st
                                  ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald)] text-white'
                                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--accent-emerald)]'
                              }`}
                            >
                              {st}
                            </button>
                          ))}
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB 4: KONTRIBUSI INFORMASI (FIRESTORE) */}
      {activeTab === 'donasi' && (
        <div className="mt-6 space-y-5">
          {!isFirebaseAdmin ? (
            <div className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-6 text-[13.5px] text-[var(--text-secondary)]">
              Masuk menggunakan akun <strong>Google Admin terverifikasi</strong> untuk meninjau kontribusi informasi &amp; catatan dari Firestore.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-4 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-4">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--accent-brass)]">
                    Kontribusi Informasi Terverifikasi
                  </div>
                  <div className="font-serif text-2xl tabular-nums text-[var(--text-primary)]">
                    {verifiedContributionCount} dari {donations.length} kiriman
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void loadDonations()}
                  disabled={donationsLoading}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 font-mono text-[11px]"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${donationsLoading ? 'animate-spin' : ''}`} />
                  <span>Muat Ulang Kontribusi</span>
                </button>
              </div>

              {donations.length === 0 ? (
                <p className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-8 text-center font-mono text-[12px] text-[var(--text-secondary)]">
                  {donationsLoading ? 'Memuat kiriman informasi...' : 'Belum ada kontribusi informasi & catatan masuk.'}
                </p>
              ) : (
                <div className="space-y-3">
                  {donations.map((d) => (
                    <article key={d.id} className="space-y-3 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="font-mono text-[11px] text-[var(--text-secondary)]">
                            {d.createdAt.slice(0, 10)} · {d.jenisKontribusi}
                            {d.kabKota ? ` · ${d.kabKota}` : ''} · {d.namaDonatur}
                          </div>
                          <div className="font-serif text-[21px] leading-snug text-[var(--text-primary)]">
                            {d.judulInformasi}
                          </div>
                          {d.objekTerkait && (
                            <div className="font-mono text-[11px] text-[var(--accent-brass)]">
                              Objek terkait: {d.objekTerkait}
                            </div>
                          )}
                          {d.pesan && (
                            <p className="mt-1 whitespace-pre-line text-[13px] leading-relaxed text-[var(--text-secondary)]">
                              {d.pesan}
                            </p>
                          )}
                          {d.sumberReferensi && (
                            <div className="font-mono text-[11px] text-[var(--text-secondary)]">
                              Sumber: {d.sumberReferensi}
                            </div>
                          )}
                          {d.buktiUrl && isSafeExternalUrl(d.buktiUrl) && (
                            <a href={d.buktiUrl} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block font-mono text-[11px] text-[var(--accent-emerald)] underline">
                              Lihat Lampiran Dokumen / Foto ↗
                            </a>
                          )}
                        </div>
                        <button type="button" onClick={() => void handleDeleteDonation(d.id)} className="inline-flex cursor-pointer items-center gap-1 font-mono text-[11px] text-[var(--status-redacted-fg)] hover:underline">
                          <Trash2 className="h-3.5 w-3.5" /> Hapus
                        </button>
                      </div>
                      <div className="grid grid-cols-1 gap-3 border-t border-[var(--border-divider)] pt-3 md:grid-cols-12">
                        <input
                          type="text"
                          placeholder="Catatan verifikasi admin..."
                          value={donationNoteDrafts[d.id] ?? ''}
                          onChange={(e) => setDonationNoteDrafts((prev) => ({ ...prev, [d.id]: e.target.value }))}
                          className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-[13px] md:col-span-7"
                        />
                        <div className="flex flex-wrap gap-1.5 md:col-span-5 md:justify-end">
                          {DONATION_STATUSES.map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => void handleUpdateDonation(d.id, st)}
                              className={`cursor-pointer rounded-[2px] border px-2 py-1 font-mono text-[10px] ${
                                d.status === st
                                  ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald)] text-white'
                                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--accent-emerald)]'
                              }`}
                            >
                              {st}
                            </button>
                          ))}
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB 5: RUANG KAJIAN (FIRESTORE CRUD) */}
      {activeTab === 'kajian' && (
        <div className="mt-6 space-y-6">
          {!studyDraft && (
            <button
              type="button"
              onClick={() =>
                setStudyDraft({
                  id: `kajian-${Date.now().toString(36)}`,
                  kode: `KJ-${String((snapshot.studyMaterials ?? []).length + 1).padStart(2, '0')}`,
                  judul: '',
                  kategori: 'Konservasi Umum',
                  ringkasan: '',
                  isi: '',
                  sumber: '',
                  statusPublikasi: 'Publikasi',
                  urutan: (snapshot.studyMaterials ?? []).length + 1,
                  updatedAt: new Date().toISOString(),
                })
              }
              className="inline-flex cursor-pointer items-center gap-2 rounded-[3px] bg-[var(--accent-emerald)] px-4 py-2 text-[13px] font-medium text-white"
            >
              <Plus className="h-4 w-4" />
              <span>Tambah Materi Kajian</span>
            </button>
          )}

          {studyDraft ? (
            <form onSubmit={(e) => void handleSaveStudyMaterial(e)} className="space-y-4 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-6">
              <h3 className="font-serif text-xl">Formulir Materi Ruang Kajian</h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <input type="text" placeholder="Kode (mis. KJ-01)" value={studyDraft.kode} onChange={(e) => setStudyDraft((d) => (d ? { ...d, kode: e.target.value } : d))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-[13px]" />
                <select value={studyDraft.kategori} onChange={(e) => setStudyDraft((d) => (d ? { ...d, kategori: e.target.value as StudyMaterialCategory } : d))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px]">
                  {STUDY_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <div className="flex gap-2">
                  <input type="number" min={0} placeholder="Urutan" value={studyDraft.urutan} onChange={(e) => setStudyDraft((d) => (d ? { ...d, urutan: Number(e.target.value) } : d))} className="w-24 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-[13px]" />
                  <select value={studyDraft.statusPublikasi} onChange={(e) => setStudyDraft((d) => (d ? { ...d, statusPublikasi: e.target.value as 'Publikasi' | 'Draf' } : d))} className="flex-1 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px]">
                    <option value="Publikasi">Publikasi</option>
                    <option value="Draf">Draf</option>
                  </select>
                </div>
              </div>
              <input type="text" required placeholder="Judul materi kajian" value={studyDraft.judul} onChange={(e) => setStudyDraft((d) => (d ? { ...d, judul: e.target.value } : d))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[14px]" />
              <textarea rows={2} required placeholder="Ringkasan singkat" value={studyDraft.ringkasan} onChange={(e) => setStudyDraft((d) => (d ? { ...d, ringkasan: e.target.value } : d))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px]" />
              <textarea rows={6} required placeholder="Isi lengkap materi kajian..." value={studyDraft.isi} onChange={(e) => setStudyDraft((d) => (d ? { ...d, isi: e.target.value } : d))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px]" />
              <input type="text" placeholder="Sumber rujukan (opsional)" value={studyDraft.sumber} onChange={(e) => setStudyDraft((d) => (d ? { ...d, sumber: e.target.value } : d))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px]" />
              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => setStudyDraft(null)} className="cursor-pointer rounded-[3px] border border-[var(--border-hairline)] px-4 py-2 text-[13px]">Batal</button>
                <button type="submit" className="cursor-pointer rounded-[3px] bg-[var(--accent-emerald)] px-4 py-2 text-[13px] font-medium text-white">Simpan Materi</button>
              </div>
            </form>
          ) : (snapshot.studyMaterials ?? []).length === 0 ? (
            <p className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-8 text-center font-mono text-[12px] text-[var(--text-secondary)]">
              Belum ada materi kajian tambahan. Klik &ldquo;Tambah Materi Kajian&rdquo; untuk menambahkan modul yang tampil di halaman Ruang Kajian.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--border-divider)] border border-[var(--border-hairline)] bg-[var(--bg-elevated)]">
              {(snapshot.studyMaterials ?? []).map((m) => (
                <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div>
                    <div className="font-mono text-[11px] text-[var(--text-secondary)]">
                      {m.kode} · {m.kategori} · {m.statusPublikasi}
                    </div>
                    <div className="font-serif text-[18px] text-[var(--text-primary)]">{m.judul}</div>
                  </div>
                  <div className="flex gap-3 font-mono text-[12px]">
                    <button type="button" onClick={() => setStudyDraft(m)} className="cursor-pointer text-[var(--accent-emerald)] hover:underline">Sunting</button>
                    <button type="button" onClick={() => void handleDeleteStudyMaterial(m.id)} className="cursor-pointer text-[var(--status-redacted-fg)] hover:underline">Hapus</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* TAB 6: CMS BERANDA, IDENTITAS, VISUAL, HALAMAN PUBLIK, TENTANG & PRESET */}
      {activeTab === 'cms' && (
        <div className="mt-6 space-y-6">
          {/* Sub-tab navigation */}
          <div className="flex flex-wrap gap-5 border-b border-[var(--border-divider)]">
            {(
              [
                ['identitas', 'Identitas, Logo & Footer'],
                ['beranda', 'Konten Beranda'],
                ['visual', 'Foto, Banner & Kategori'],
                ['halaman', 'Halaman Publik & Kontribusi'],
                ['tentang', 'Halaman Tentang'],
                ['preset', 'Preset Lensa Waktu'],
              ] as [CmsSection, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setCmsSection(key)}
                className={`cursor-pointer border-b-2 pb-2.5 text-[13px] whitespace-nowrap transition-colors ${
                  cmsSection === key
                    ? 'border-[var(--accent-emerald)] font-medium text-[var(--accent-emerald)]'
                    : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {cmsSection !== 'preset' && (
            <form onSubmit={(e) => void handleSaveSettings(e)} className="max-w-4xl space-y-7">
              {/* SUB-TAB 1: IDENTITAS, LOGO & FOOTER */}
              {cmsSection === 'identitas' && (
                <>
                  <div className="space-y-4">
                    <h2 className="font-serif text-2xl text-[var(--text-primary)]">Identitas Website &amp; Navigasi</h2>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block font-mono text-[11px] uppercase text-[var(--text-secondary)]">Nama Situs (Header, Footer &amp; Tab Browser)</label>
                        <input type="text" value={settingsDraft.siteName} onChange={(e) => setSettingsDraft((s) => ({ ...s, siteName: e.target.value }))} className="mt-1 w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[14px]" />
                      </div>
                      <div>
                        <label className="block font-mono text-[11px] uppercase text-[var(--text-secondary)]">Subjudul / Tagline Situs</label>
                        <input type="text" value={settingsDraft.siteTagline} onChange={(e) => setSettingsDraft((s) => ({ ...s, siteTagline: e.target.value }))} className="mt-1 w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[14px]" />
                      </div>
                    </div>
                  </div>

                  {/* Logo Situs */}
                  <div className="space-y-3 border-t border-[var(--border-divider)] pt-6">
                    <div>
                      <h3 className="font-serif text-xl text-[var(--text-primary)]">Logo Situs (Header &amp; Footer)</h3>
                      <p className="mt-1 text-[12.5px] text-[var(--text-secondary)]">
                        Bila kosong, situs menampilkan monogram bawaan <span className="font-mono">JB</span>.
                      </p>
                    </div>
                    <div className="flex flex-col gap-4 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-4 sm:flex-row sm:items-center">
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-[2px] border border-[var(--accent-brass)] bg-[var(--bg-canvas)] p-1">
                        {settingsDraft.siteLogoUrl ? (
                          <img src={settingsDraft.siteLogoUrl} alt={settingsDraft.siteLogoAlt || 'Pratinjau logo'} referrerPolicy="no-referrer" className="h-full w-full object-contain" />
                        ) : (
                          <span className="inline-flex h-full w-full items-center justify-center bg-[var(--accent-emerald)] font-serif text-lg font-medium text-[#F4EFE3]">JB</span>
                        )}
                      </div>
                      <div className="flex-1 space-y-2.5">
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                          <input
                            type="url"
                            placeholder={settingsDraft.siteLogoUrl.startsWith('data:') ? 'Logo lokal aktif — tempel URL https://' : 'URL Logo (https://...)'}
                            value={settingsDraft.siteLogoUrl.startsWith('data:') ? '' : settingsDraft.siteLogoUrl}
                            onChange={(e) => setSettingsDraft((s) => ({ ...s, siteLogoUrl: e.target.value }))}
                            className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px]"
                          />
                          <input
                            type="text"
                            placeholder="Teks alternatif (Alt) logo"
                            value={settingsDraft.siteLogoAlt}
                            onChange={(e) => setSettingsDraft((s) => ({ ...s, siteLogoAlt: e.target.value }))}
                            className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px]"
                          />
                        </div>
                        <div className="flex flex-wrap items-center gap-3">
                          <label className="inline-flex cursor-pointer items-center gap-2 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-[12px] hover:border-[var(--accent-emerald)]">
                            <ImagePlus className="h-3.5 w-3.5" />
                            <span>Unggah Logo (PNG/WebP/JPG)</span>
                            <input type="file" accept="image/*" onChange={(e) => void handleSettingsImageUpload('siteLogoUrl', 512, 'Logo situs', e)} className="hidden" />
                          </label>
                          {settingsDraft.siteLogoUrl && (
                            <button type="button" onClick={() => setSettingsDraft((s) => ({ ...s, siteLogoUrl: '' }))} className="inline-flex cursor-pointer items-center gap-1 font-mono text-[11px] text-[var(--status-redacted-fg)] hover:underline">
                              <Trash2 className="h-3.5 w-3.5" /> Kosongkan Logo
                            </button>
                          )}
                          {settingsDraft.siteLogoUrl.startsWith('data:') && (
                            <span className="font-mono text-[10.5px] text-[var(--accent-brass)]">Berkas lokal (IndexedDB peramban ini)</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Teks & Kredit Footer */}
                  <div className="space-y-3 border-t border-[var(--border-divider)] pt-6">
                    <h3 className="font-serif text-xl text-[var(--text-primary)]">Teks &amp; Kredit Footer</h3>
                    <div>
                      <label className="block font-mono text-[11px] uppercase text-[var(--text-secondary)]">Deskripsi Singkat Footer</label>
                      <textarea rows={2} value={settingsDraft.aboutText} onChange={(e) => setSettingsDraft((s) => ({ ...s, aboutText: e.target.value }))} className="mt-1 w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block font-mono text-[11px] uppercase text-[var(--text-secondary)]">Catatan Hak Cipta (Kiri Bawah)</label>
                        <input type="text" placeholder="mis. © 2026 Jejak Benua Heritage" value={settingsDraft.footerNote} onChange={(e) => setSettingsDraft((s) => ({ ...s, footerNote: e.target.value }))} className="mt-1 w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                      </div>
                      <div>
                        <label className="block font-mono text-[11px] uppercase text-[var(--text-secondary)]">Kredit Penyusun / Fotografi (Kanan Bawah)</label>
                        <input type="text" placeholder="mis. Kurasi & Desain oleh Tim Arsip Kaltim" value={settingsDraft.footerCredit} onChange={(e) => setSettingsDraft((s) => ({ ...s, footerCredit: e.target.value }))} className="mt-1 w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                      </div>
                    </div>
                    <div>
                      <label className="block font-mono text-[11px] uppercase text-[var(--text-secondary)]">Info Kontak Redaksi</label>
                      <input type="text" placeholder="mis. redaksi@jejakbenua.id · Samarinda, Kalimantan Timur" value={settingsDraft.contactInfo} onChange={(e) => setSettingsDraft((s) => ({ ...s, contactInfo: e.target.value }))} className="mt-1 w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    </div>
                  </div>

                  {/* Menu Navigasi */}
                  <div className="flex flex-wrap gap-6 border-t border-[var(--border-divider)] pt-5 text-[13px]">
                    <label className="flex cursor-pointer items-center gap-2">
                      <input type="checkbox" checked={settingsDraft.enableAiLensTab} onChange={(e) => setSettingsDraft((s) => ({ ...s, enableAiLensTab: e.target.checked }))} />
                      <span>Tampilkan Menu Lensa Waktu</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2">
                      <input type="checkbox" checked={settingsDraft.enableLabTab} onChange={(e) => setSettingsDraft((s) => ({ ...s, enableLabTab: e.target.checked }))} />
                      <span>Tampilkan Menu Ruang Kajian</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2">
                      <input type="checkbox" checked={settingsDraft.enableDonationTab} onChange={(e) => setSettingsDraft((s) => ({ ...s, enableDonationTab: e.target.checked }))} />
                      <span>Tampilkan Menu Kontribusi Informasi</span>
                    </label>
                  </div>
                </>
              )}

              {/* SUB-TAB 2: KONTEN BERANDA */}
              {cmsSection === 'beranda' && (
                <div className="space-y-6">
                  <div className="space-y-3">
                    <h2 className="font-serif text-2xl text-[var(--text-primary)]">Hero Beranda</h2>
                    <input type="text" placeholder="Label Kecil Hero" value={settingsDraft.heroLabel} onChange={(e) => setSettingsDraft((s) => ({ ...s, heroLabel: e.target.value }))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[14px]" />
                    <input type="text" placeholder="Judul Utama Hero" value={settingsDraft.heroTitle} onChange={(e) => setSettingsDraft((s) => ({ ...s, heroTitle: e.target.value }))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[14px]" />
                    <textarea rows={2} placeholder="Paragraf Hero" value={settingsDraft.heroSubtitle} onChange={(e) => setSettingsDraft((s) => ({ ...s, heroSubtitle: e.target.value }))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <input type="text" placeholder="Teks Tombol Utama Hero" value={settingsDraft.heroCtaPrimary} onChange={(e) => setSettingsDraft((s) => ({ ...s, heroCtaPrimary: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                      <input type="text" placeholder="Teks Tautan Kedua Hero" value={settingsDraft.heroCtaSecondary} onChange={(e) => setSettingsDraft((s) => ({ ...s, heroCtaSecondary: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    </div>
                  </div>

                  <div className="space-y-3 border-t border-[var(--border-divider)] pt-5">
                    <h3 className="font-serif text-xl text-[var(--text-primary)]">Bagian Pilihan Indeks &amp; Kategori</h3>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <input type="text" placeholder="Label Pilihan Indeks" value={settingsDraft.homeFeaturedLabel} onChange={(e) => setSettingsDraft((s) => ({ ...s, homeFeaturedLabel: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                      <input type="text" placeholder="Judul Pilihan Indeks" value={settingsDraft.homeFeaturedTitle} onChange={(e) => setSettingsDraft((s) => ({ ...s, homeFeaturedTitle: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                      <input type="text" placeholder="Label Kategori Fisik" value={settingsDraft.homeCategoriesLabel} onChange={(e) => setSettingsDraft((s) => ({ ...s, homeCategoriesLabel: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                      <input type="text" placeholder="Judul Kategori Fisik" value={settingsDraft.homeCategoriesTitle} onChange={(e) => setSettingsDraft((s) => ({ ...s, homeCategoriesTitle: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    </div>
                    <textarea rows={2} placeholder="Deskripsi singkat Kategori Fisik" value={settingsDraft.homeCategoriesDesc} onChange={(e) => setSettingsDraft((s) => ({ ...s, homeCategoriesDesc: e.target.value }))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                  </div>

                  <div className="space-y-3 border-t border-[var(--border-divider)] pt-5">
                    <h3 className="font-serif text-xl text-[var(--text-primary)]">Kartu Ruang Kajian &amp; Lensa Waktu</h3>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="space-y-2">
                        <input type="text" placeholder="Judul Kartu Ruang Kajian" value={settingsDraft.homeLabTitle} onChange={(e) => setSettingsDraft((s) => ({ ...s, homeLabTitle: e.target.value }))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                        <textarea rows={3} placeholder="Deskripsi Kartu Ruang Kajian" value={settingsDraft.homeLabDesc} onChange={(e) => setSettingsDraft((s) => ({ ...s, homeLabDesc: e.target.value }))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                      </div>
                      <div className="space-y-2">
                        <input type="text" placeholder="Judul Kartu Lensa Waktu" value={settingsDraft.homeLensTitle} onChange={(e) => setSettingsDraft((s) => ({ ...s, homeLensTitle: e.target.value }))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                        <textarea rows={3} placeholder="Deskripsi Kartu Lensa Waktu" value={settingsDraft.homeLensDesc} onChange={(e) => setSettingsDraft((s) => ({ ...s, homeLensDesc: e.target.value }))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3 border-t border-[var(--border-divider)] pt-5">
                    <h3 className="font-serif text-xl text-[var(--text-primary)]">Bagian Kabar, Dukungan &amp; Banner Penutup</h3>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <input type="text" placeholder="Label Kabar Beranda" value={settingsDraft.homeNewsLabel} onChange={(e) => setSettingsDraft((s) => ({ ...s, homeNewsLabel: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                      <input type="text" placeholder="Judul Kabar Beranda" value={settingsDraft.homeNewsTitle} onChange={(e) => setSettingsDraft((s) => ({ ...s, homeNewsTitle: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                      <input type="text" placeholder="Judul Callout Dukungan" value={settingsDraft.homeSupportTitle} onChange={(e) => setSettingsDraft((s) => ({ ...s, homeSupportTitle: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                      <input type="text" placeholder="Deskripsi Callout Dukungan" value={settingsDraft.homeSupportDesc} onChange={(e) => setSettingsDraft((s) => ({ ...s, homeSupportDesc: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    </div>
                    <input type="text" placeholder="Label Banner Penutup" value={settingsDraft.closingBannerLabel} onChange={(e) => setSettingsDraft((s) => ({ ...s, closingBannerLabel: e.target.value }))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    <input type="text" placeholder="Judul Banner Penutup" value={settingsDraft.closingBannerTitle} onChange={(e) => setSettingsDraft((s) => ({ ...s, closingBannerTitle: e.target.value }))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    <textarea rows={2} placeholder="Deskripsi Banner Penutup" value={settingsDraft.closingBannerDesc} onChange={(e) => setSettingsDraft((s) => ({ ...s, closingBannerDesc: e.target.value }))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                  </div>
                </div>
              )}

              {/* SUB-TAB 3: FOTO, BANNER & KATEGORI */}
              {cmsSection === 'visual' && (
                <div className="space-y-6">
                  <div>
                    <h2 className="font-serif text-2xl text-[var(--text-primary)]">Foto Tampilan, Banner &amp; 5 Kategori</h2>
                    <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
                      Unggahan berkas lokal tersimpan di <strong>IndexedDB peramban ini</strong>. Agar tampil untuk semua pengunjung di perangkat lain lewat Firestore, gunakan tautan gambar <code className="font-mono">https://</code>.
                    </p>
                  </div>

                  {/* Hero Beranda */}
                  <div className="space-y-3 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-serif text-[17px] text-[var(--text-primary)]">Foto Utama Hero Beranda</div>
                        <div className="font-mono text-[10.5px] text-[var(--text-secondary)]">Latar belakang bagian atas halaman utama (#/)</div>
                      </div>
                      <span className="font-mono text-[10.5px] text-[var(--accent-emerald)]">{settingsDraft.heroImageSrc ? 'Kustom' : 'Bawaan'}</span>
                    </div>
                    <div className="overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                      <img src={settingsDraft.heroImageSrc || EDITORIAL_VISUALS.heroKaltim.src} alt="Pratinjau foto hero" referrerPolicy="no-referrer" className="h-36 w-full object-cover object-center" />
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <input
                        type="url"
                        placeholder={settingsDraft.heroImageSrc.startsWith('data:') ? 'Foto lokal aktif — tempel URL https://' : 'URL Foto Hero (https://...)'}
                        value={settingsDraft.heroImageSrc.startsWith('data:') ? '' : settingsDraft.heroImageSrc}
                        onChange={(e) => setSettingsDraft((s) => ({ ...s, heroImageSrc: e.target.value }))}
                        className="min-w-[220px] flex-1 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px]"
                      />
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[12px] hover:border-[var(--accent-emerald)]">
                        <ImagePlus className="h-3.5 w-3.5" />
                        <span>Unggah</span>
                        <input type="file" accept="image/*" onChange={(e) => void handleSettingsImageUpload('heroImageSrc', 1400, 'Foto hero', e)} className="hidden" />
                      </label>
                      {settingsDraft.heroImageSrc && (
                        <button type="button" onClick={() => setSettingsDraft((s) => ({ ...s, heroImageSrc: '' }))} className="inline-flex cursor-pointer items-center gap-1 rounded-[3px] border border-[var(--border-hairline)] px-2.5 py-2 font-mono text-[11px] text-[var(--status-redacted-fg)]">
                          <RotateCcw className="h-3.5 w-3.5" /> Reset
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <input type="text" placeholder="Keterangan / takarir foto hero" value={settingsDraft.heroImageCaption} onChange={(e) => setSettingsDraft((s) => ({ ...s, heroImageCaption: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px]" />
                      <input type="text" placeholder="Kredit fotografer / sumber foto hero" value={settingsDraft.heroImageCredit} onChange={(e) => setSettingsDraft((s) => ({ ...s, heroImageCredit: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px]" />
                    </div>
                  </div>

                  {/* 6 Banner Halaman */}
                  <div>
                    <h3 className="mb-3 font-serif text-xl text-[var(--text-primary)]">6 Banner Halaman</h3>
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      {BANNER_SLOTS.map((slot) => {
                        const val = String(settingsDraft[slot.field] ?? '');
                        const isLocal = val.startsWith('data:');
                        return (
                          <div key={slot.field} className="space-y-2.5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3.5">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="font-serif text-[16px] leading-snug text-[var(--text-primary)]">{slot.label}</div>
                                <div className="font-mono text-[10px] text-[var(--text-secondary)]">{slot.page}</div>
                              </div>
                              <span className="shrink-0 font-mono text-[10px] text-[var(--accent-emerald)]">{val ? (isLocal ? 'Lokal' : 'Kustom') : 'Bawaan'}</span>
                            </div>
                            <div className="overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                              <img src={val || slot.defaultSrc} alt={`Pratinjau ${slot.label}`} referrerPolicy="no-referrer" className="h-24 w-full object-cover object-center" />
                            </div>
                            <input
                              type="url"
                              placeholder={isLocal ? 'Foto lokal aktif — tempel URL https://' : 'URL Gambar (https://...)'}
                              value={isLocal ? '' : val}
                              onChange={(e) => setSettingsDraft((s) => ({ ...s, [slot.field]: e.target.value }))}
                              className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-[12.5px]"
                            />
                            <div className="flex items-center justify-between gap-2">
                              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-[11.5px] hover:border-[var(--accent-emerald)]">
                                <ImagePlus className="h-3.5 w-3.5" />
                                <span>Unggah Lokal</span>
                                <input type="file" accept="image/*" onChange={(e) => void handleSettingsImageUpload(slot.field, 1400, slot.label, e)} className="hidden" />
                              </label>
                              {val && (
                                <button type="button" onClick={() => setSettingsDraft((s) => ({ ...s, [slot.field]: '' }))} className="inline-flex cursor-pointer items-center gap-1 font-mono text-[10.5px] text-[var(--status-redacted-fg)] hover:underline">
                                  <RotateCcw className="h-3 w-3" /> Reset
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* 5 Foto Kategori Fisik */}
                  <div className="border-t border-[var(--border-divider)] pt-5">
                    <h3 className="mb-1 font-serif text-xl text-[var(--text-primary)]">Foto 5 Kategori Cagar Budaya</h3>
                    <p className="mb-3 text-[12.5px] text-[var(--text-secondary)]">Tampil di mozaik kategori Beranda dan halaman Tentang.</p>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {CATEGORY_IMAGE_SLOTS.map((slot) => {
                        const val = String(settingsDraft[slot.field] ?? '');
                        const isLocal = val.startsWith('data:');
                        return (
                          <div key={slot.field} className="space-y-2 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3">
                            <div className="flex items-center justify-between">
                              <span className="font-serif text-[15px] text-[var(--text-primary)]">{slot.label}</span>
                              <span className="font-mono text-[10px] text-[var(--accent-emerald)]">{val ? (isLocal ? 'Lokal' : 'Kustom') : 'Bawaan'}</span>
                            </div>
                            <img src={val || slot.defaultSrc} alt={slot.label} referrerPolicy="no-referrer" className="h-24 w-full border border-[var(--border-hairline)] object-cover" />
                            <input
                              type="url"
                              placeholder={isLocal ? 'Lokal aktif — tempel https://' : 'URL https://...'}
                              value={isLocal ? '' : val}
                              onChange={(e) => setSettingsDraft((s) => ({ ...s, [slot.field]: e.target.value }))}
                              className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-1 text-[12px]"
                            />
                            <div className="flex items-center justify-between">
                              <label className="inline-flex cursor-pointer items-center gap-1 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-1 text-[11px]">
                                <ImagePlus className="h-3 w-3" /> Unggah
                                <input type="file" accept="image/*" onChange={(e) => void handleSettingsImageUpload(slot.field, 1080, slot.label, e)} className="hidden" />
                              </label>
                              {val && (
                                <button type="button" onClick={() => setSettingsDraft((s) => ({ ...s, [slot.field]: '' }))} className="cursor-pointer font-mono text-[10px] text-[var(--status-redacted-fg)] hover:underline">Reset</button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* SUB-TAB 4: HALAMAN PUBLIK & DONASI */}
              {cmsSection === 'halaman' && (
                <div className="space-y-6">
                  <div className="space-y-3">
                    <h2 className="font-serif text-2xl text-[var(--text-primary)]">Header Indeks &amp; Kabar</h2>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <input type="text" placeholder="Label Halaman Indeks & Peta" value={settingsDraft.indexPageLabel} onChange={(e) => setSettingsDraft((s) => ({ ...s, indexPageLabel: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                      <input type="text" placeholder="Judul Halaman Indeks & Peta" value={settingsDraft.indexPageTitle} onChange={(e) => setSettingsDraft((s) => ({ ...s, indexPageTitle: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                      <input type="text" placeholder="Label Halaman Kabar" value={settingsDraft.newsPageLabel} onChange={(e) => setSettingsDraft((s) => ({ ...s, newsPageLabel: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                      <input type="text" placeholder="Judul Halaman Kabar" value={settingsDraft.newsPageTitle} onChange={(e) => setSettingsDraft((s) => ({ ...s, newsPageTitle: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    </div>
                  </div>

                  <div className="space-y-3 border-t border-[var(--border-divider)] pt-5">
                    <h3 className="font-serif text-xl text-[var(--text-primary)]">Header Ruang Kajian &amp; Lensa Waktu</h3>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <input type="text" placeholder="Label Ruang Kajian" value={settingsDraft.labPageLabel} onChange={(e) => setSettingsDraft((s) => ({ ...s, labPageLabel: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                      <input type="text" placeholder="Judul Ruang Kajian" value={settingsDraft.labPageTitle} onChange={(e) => setSettingsDraft((s) => ({ ...s, labPageTitle: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    </div>
                    <textarea rows={2} placeholder="Deskripsi Ruang Kajian" value={settingsDraft.labPageDesc} onChange={(e) => setSettingsDraft((s) => ({ ...s, labPageDesc: e.target.value }))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <input type="text" placeholder="Label Lensa Waktu" value={settingsDraft.aiLensLabel} onChange={(e) => setSettingsDraft((s) => ({ ...s, aiLensLabel: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                      <input type="text" placeholder="Judul Lensa Waktu" value={settingsDraft.aiLensTitle} onChange={(e) => setSettingsDraft((s) => ({ ...s, aiLensTitle: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    </div>
                    <textarea rows={2} placeholder="Deskripsi Lensa Waktu" value={settingsDraft.aiLensDesc} onChange={(e) => setSettingsDraft((s) => ({ ...s, aiLensDesc: e.target.value }))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                  </div>

                  <div className="space-y-3 border-t border-[var(--border-divider)] pt-5">
                    <h3 className="font-serif text-xl text-[var(--text-primary)]">Halaman Portal Aduan</h3>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <input type="text" placeholder="Label Portal Aduan" value={settingsDraft.reportPageLabel} onChange={(e) => setSettingsDraft((s) => ({ ...s, reportPageLabel: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                      <input type="text" placeholder="Judul Portal Aduan" value={settingsDraft.reportPageTitle} onChange={(e) => setSettingsDraft((s) => ({ ...s, reportPageTitle: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    </div>
                    <textarea rows={2} placeholder="Pengantar Portal Aduan" value={settingsDraft.reportIntroText} onChange={(e) => setSettingsDraft((s) => ({ ...s, reportIntroText: e.target.value }))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                  </div>

                  <div className="space-y-3 border-t border-[var(--border-divider)] pt-5">
                    <h3 className="font-serif text-xl text-[var(--text-primary)]">Konfigurasi Halaman Kontribusi Informasi</h3>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <input type="text" placeholder="Label Halaman Kontribusi" value={settingsDraft.donationPageLabel} onChange={(e) => setSettingsDraft((s) => ({ ...s, donationPageLabel: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                      <input type="text" placeholder="Judul Halaman Kontribusi" value={settingsDraft.donationTitle} onChange={(e) => setSettingsDraft((s) => ({ ...s, donationTitle: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    </div>
                    <textarea rows={2} placeholder="Deskripsi singkat halaman Kontribusi Informasi & Catatan" value={settingsDraft.donationDescription} onChange={(e) => setSettingsDraft((s) => ({ ...s, donationDescription: e.target.value }))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <input type="text" placeholder="Fokus Kontribusi (mis. Info Terbaru, Foto Lawas)" value={settingsDraft.donationBankName} onChange={(e) => setSettingsDraft((s) => ({ ...s, donationBankName: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                      <input type="text" placeholder="Email / Kontak Kirim Berkas (opsional)" value={settingsDraft.donationAccountNumber} onChange={(e) => setSettingsDraft((s) => ({ ...s, donationAccountNumber: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 font-mono text-[13px]" />
                      <input type="text" placeholder="Penanggung Jawab Kurasi" value={settingsDraft.donationAccountHolder} onChange={(e) => setSettingsDraft((s) => ({ ...s, donationAccountHolder: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    </div>
                    <textarea rows={2} placeholder="Catatan panduan peninjauan / kurasi informasi" value={settingsDraft.donationContactNote} onChange={(e) => setSettingsDraft((s) => ({ ...s, donationContactNote: e.target.value }))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                  </div>
                </div>
              )}

              {/* SUB-TAB 5: HALAMAN TENTANG */}
              {cmsSection === 'tentang' && (
                <div className="space-y-4">
                  <h2 className="font-serif text-2xl text-[var(--text-primary)]">Seluruh Konten Halaman Tentang</h2>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <input type="text" placeholder="Label Kecil Banner Tentang" value={settingsDraft.aboutPageLabel} onChange={(e) => setSettingsDraft((s) => ({ ...s, aboutPageLabel: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    <input type="text" placeholder="Judul Halaman Tentang" value={settingsDraft.aboutPageTitle} onChange={(e) => setSettingsDraft((s) => ({ ...s, aboutPageTitle: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                  </div>
                  <textarea rows={3} placeholder="Paragraf pembuka banner Tentang" value={settingsDraft.aboutPageLead} onChange={(e) => setSettingsDraft((s) => ({ ...s, aboutPageLead: e.target.value }))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                  <input type="text" placeholder="Judul Bagian Fungsi Website" value={settingsDraft.aboutPurposeTitle} onChange={(e) => setSettingsDraft((s) => ({ ...s, aboutPurposeTitle: e.target.value }))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                  <textarea rows={3} placeholder="Paragraf 1 (Cakupan Wilayah)" value={settingsDraft.aboutPurposeP1} onChange={(e) => setSettingsDraft((s) => ({ ...s, aboutPurposeP1: e.target.value }))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                  <textarea rows={3} placeholder="Paragraf 2 (Dasar Hukum & Kategori)" value={settingsDraft.aboutPurposeP2} onChange={(e) => setSettingsDraft((s) => ({ ...s, aboutPurposeP2: e.target.value }))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <input type="text" placeholder="Judul Bagian Fitur Utama" value={settingsDraft.aboutFeaturesTitle} onChange={(e) => setSettingsDraft((s) => ({ ...s, aboutFeaturesTitle: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    <input type="text" placeholder="Judul Bagian Partisipasi" value={settingsDraft.aboutParticipationTitle} onChange={(e) => setSettingsDraft((s) => ({ ...s, aboutParticipationTitle: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-2">
                      <input type="text" placeholder="Judul Kartu Aduan" value={settingsDraft.aboutAduanCardTitle} onChange={(e) => setSettingsDraft((s) => ({ ...s, aboutAduanCardTitle: e.target.value }))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                      <textarea rows={3} placeholder="Deskripsi Kartu Aduan" value={settingsDraft.aboutAduanCardDesc} onChange={(e) => setSettingsDraft((s) => ({ ...s, aboutAduanCardDesc: e.target.value }))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    </div>
                    <div className="space-y-2">
                      <input type="text" placeholder="Judul Kartu Kontribusi Informasi" value={settingsDraft.aboutDonasiCardTitle} onChange={(e) => setSettingsDraft((s) => ({ ...s, aboutDonasiCardTitle: e.target.value }))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                      <textarea rows={3} placeholder="Deskripsi Kartu Kontribusi Informasi" value={settingsDraft.aboutDonasiCardDesc} onChange={(e) => setSettingsDraft((s) => ({ ...s, aboutDonasiCardDesc: e.target.value }))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    </div>
                  </div>
                </div>
              )}

              <div className="border-t border-[var(--border-divider)] pt-4">
                <button type="submit" className="cursor-pointer rounded-[3px] bg-[var(--accent-emerald)] px-5 py-2.5 text-[14px] font-medium text-white hover:bg-[var(--accent-emerald-hover)]">
                  Simpan Pengaturan Situs
                </button>
              </div>
            </form>
          )}

          {/* SUB-TAB 6: PRESET LENSA WAKTU CRUD */}
          {cmsSection === 'preset' && (
            <div className="max-w-3xl space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-serif text-2xl text-[var(--text-primary)]">Preset Lensa Waktu</h2>
                {!presetDraft && (
                  <button
                    type="button"
                    onClick={() =>
                      setPresetDraft({
                        id: `preset-${Date.now().toString(36)}`,
                        nama: '',
                        family: 'foto_jadul',
                        eraLabel: '',
                        deskripsi: '',
                        promptInstruksi: '',
                        toneFilter: 'sepia',
                        aktif: true,
                      })
                    }
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] bg-[var(--accent-emerald)] px-3.5 py-2 text-[12px] font-medium text-white"
                  >
                    <Plus className="h-3.5 w-3.5" /> Tambah Preset
                  </button>
                )}
              </div>

              {presetDraft ? (
                <form onSubmit={(e) => void handleSavePreset(e)} className="mt-4 space-y-3 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-5">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <input type="text" required placeholder="Nama preset" value={presetDraft.nama} onChange={(e) => setPresetDraft((p) => (p ? { ...p, nama: e.target.value } : p))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px]" />
                    <input type="text" placeholder="Label era (mis. Era 1920-an)" value={presetDraft.eraLabel} onChange={(e) => setPresetDraft((p) => (p ? { ...p, eraLabel: e.target.value } : p))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px]" />
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <select value={presetDraft.family} onChange={(e) => setPresetDraft((p) => (p ? { ...p, family: e.target.value as AiStyleFamily } : p))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px]">
                      <option value="foto_jadul">Foto Jadul</option>
                      <option value="karikatur_editorial">Ilustrasi Editorial</option>
                    </select>
                    <select value={presetDraft.toneFilter} onChange={(e) => setPresetDraft((p) => (p ? { ...p, toneFilter: e.target.value as AiPreset['toneFilter'] } : p))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px]">
                      {TONE_FILTERS.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  <textarea rows={2} placeholder="Deskripsi singkat" value={presetDraft.deskripsi} onChange={(e) => setPresetDraft((p) => (p ? { ...p, deskripsi: e.target.value } : p))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px]" />
                  <textarea rows={2} placeholder="Instruksi gaya / prompt visual (opsional)" value={presetDraft.promptInstruksi} onChange={(e) => setPresetDraft((p) => (p ? { ...p, promptInstruksi: e.target.value } : p))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px]" />
                  <label className="flex items-center gap-2 text-[13px]">
                    <input type="checkbox" checked={presetDraft.aktif} onChange={(e) => setPresetDraft((p) => (p ? { ...p, aktif: e.target.checked } : p))} />
                    <span>Aktifkan preset ini</span>
                  </label>
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => setPresetDraft(null)} className="cursor-pointer rounded-[3px] border border-[var(--border-hairline)] px-4 py-1.5 text-[13px]">Batal</button>
                    <button type="submit" className="cursor-pointer rounded-[3px] bg-[var(--accent-emerald)] px-4 py-1.5 text-[13px] font-medium text-white">Simpan Preset</button>
                  </div>
                </form>
              ) : (
                <ul className="mt-4 divide-y divide-[var(--border-divider)] border border-[var(--border-hairline)] bg-[var(--bg-elevated)]">
                  {(snapshot.aiPresets ?? []).map((p) => (
                    <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 p-3.5 text-[13px]">
                      <div>
                        <div className="font-medium text-[var(--text-primary)]">{p.nama}</div>
                        <div className="font-mono text-[11px] text-[var(--text-secondary)]">
                          {p.family} · {p.toneFilter} · {p.aktif ? 'Aktif' : 'Nonaktif'}
                        </div>
                      </div>
                      <div className="flex gap-3 font-mono text-[12px]">
                        <button type="button" onClick={() => setPresetDraft(p)} className="cursor-pointer text-[var(--accent-emerald)] hover:underline">Sunting</button>
                        <button type="button" onClick={() => void handleDeletePreset(p.id)} className="cursor-pointer text-[var(--status-redacted-fg)] hover:underline">Hapus</button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 7: SYNC & BACKUP */}
      {activeTab === 'sync' && (
        <div className="mt-6 space-y-8">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="space-y-3 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-6">
              <h2 className="font-serif text-xl">Cadangan &amp; Ekspor JSON</h2>
              <p className="text-[13px] text-[var(--text-secondary)]">
                Ekspor Aman Publik otomatis menyembunyikan koordinat presisi entri <code>ODCB</code> / <code>terkabur_ketat</code>.
              </p>
              <div className="flex flex-wrap gap-2.5 pt-2">
                <button type="button" onClick={() => { downloadJson('jejak-benua-publik-aman.json', buildPublicSafeSnapshot(snapshot)); notify('JSON publik aman diunduh.'); }} className="inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] bg-[var(--accent-emerald)] px-4 py-2 text-[12px] font-medium text-white">
                  <Download className="h-3.5 w-3.5" /> Ekspor Aman Publik
                </button>
                <button type="button" onClick={() => downloadJson('jejak-benua-cadangan-penuh.json', snapshot)} className="inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] border border-[var(--border-hairline)] px-4 py-2 text-[12px]">
                  <Download className="h-3.5 w-3.5" /> Cadangan Penuh
                </button>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] border border-[var(--border-hairline)] px-4 py-2 text-[12px]">
                  <Upload className="h-3.5 w-3.5" /> Impor JSON
                  <input type="file" accept="application/json" onChange={(e) => void handleImportJson(e)} className="hidden" />
                </label>
              </div>
              {importError && <p className="font-mono text-[11px] text-[var(--status-redacted-fg)]">{importError}</p>}
              <div className="border-t border-[var(--border-divider)] pt-3">
                <button type="button" onClick={() => void onResetAll()} className="cursor-pointer font-mono text-[11px] text-[var(--status-redacted-fg)] underline underline-offset-4">
                  Kembalikan ke data awal (reset IndexedDB)
                </button>
              </div>
            </div>

            <div className="space-y-4 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-6">
              <div>
                <h2 className="font-serif text-xl">Firebase Firestore &amp; Auth</h2>
                <p className="mt-1 font-mono text-[11px] text-[var(--text-secondary)]">
                  Project: {FIREBASE_CONFIG.projectId} · Admin: {isFirebaseAdmin ? 'Aktif' : 'Belum masuk Google Admin'}
                </p>
              </div>

              {isFirebaseAdmin && (
                <label className="flex cursor-pointer items-start gap-2.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-[12px]">
                  <input type="checkbox" checked={autoPushOnSave} onChange={(e) => setAutoPushOnSave(e.target.checked)} className="mt-0.5" />
                  <span>
                    <strong className="text-[var(--text-primary)]">Sinkron otomatis setiap simpan / hapus admin ke Firestore</strong>
                  </span>
                </label>
              )}

              <div className="flex flex-wrap gap-2.5">
                {firebaseUser ? (
                  <button type="button" onClick={() => void handleGoogleSignOut()} disabled={syncBusy} className="inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] border border-[var(--border-hairline)] px-3.5 py-2 text-[12px]">
                    <LogOut className="h-3.5 w-3.5" /> Keluar Akun
                  </button>
                ) : (
                  <button type="button" onClick={() => void handleGoogleSignIn()} disabled={syncBusy} className="inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] border border-[var(--border-hairline)] px-3.5 py-2 text-[12px]">
                    <LogIn className="h-3.5 w-3.5" /> Masuk Google Admin
                  </button>
                )}

                <button type="button" onClick={() => void handlePullFromCloud()} disabled={syncBusy || !isFirebaseAdmin} className="inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] border border-[var(--border-hairline)] px-3.5 py-2 text-[12px] disabled:opacity-50">
                  <CloudDownload className="h-3.5 w-3.5" /> Tarik dari Firestore
                </button>

                <button type="button" onClick={() => void handlePushToCloud()} disabled={syncBusy || !isFirebaseAdmin} className="inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] bg-[var(--accent-emerald)] px-3.5 py-2 text-[12px] font-medium text-white disabled:opacity-50">
                  <CloudUpload className="h-3.5 w-3.5" /> Kirim Semua ke Firestore
                </button>
              </div>

              {syncStatusMsg && <p className="font-mono text-[11px] text-[var(--status-ditetapkan-fg)]">{syncStatusMsg}</p>}
              {syncError && <p className="font-mono text-[11px] text-[var(--status-redacted-fg)]">{syncError}</p>}
            </div>
          </div>

          <div className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-mono text-[12px] uppercase text-[var(--text-primary)]">Referensi Firestore Security Rules</h3>
              <button
                type="button"
                onClick={async () => {
                  const ok = await copyTextToClipboard(FIRESTORE_SECURITY_RULES_TEMPLATE);
                  if (ok) {
                    setRulesCopied(true);
                    setTimeout(() => setRulesCopied(false), 1800);
                  }
                }}
                className="inline-flex cursor-pointer items-center gap-1 font-mono text-[11px] text-[var(--accent-emerald)]"
              >
                {rulesCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{rulesCopied ? 'Disalin' : 'Salin Referensi'}</span>
              </button>
            </div>
            <pre className="mt-3 overflow-x-auto bg-[var(--bg-canvas)] p-4 font-mono text-[11px] leading-relaxed text-[var(--text-secondary)]">
              {FIRESTORE_SECURITY_RULES_TEMPLATE}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
