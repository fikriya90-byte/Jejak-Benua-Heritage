import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bell,
  BookOpen,
  Check,
  CheckCheck,
  Cloud,
  CloudDownload,
  CloudUpload,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  FolderPlus,
  ImagePlus,
  Landmark,
  Lock,
  LogOut,
  Mail,
  Newspaper,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import { AdminHeritageForm } from '../components/AdminHeritageForm';
import { DesignationBadge, VisibilityBadge } from '../components/StatusPill';
import { VisualCmsEditor } from '../components/VisualCmsEditor';
import { EDITORIAL_VISUALS } from '../data/editorialVisuals';
import { SOURCE_DOC_2020 } from '../data/seedData';
import { compressImageFile } from '../lib/imageCompress';
import { copyTextToClipboard, isHttpsOrDataUrl, isSafeExternalUrl } from '../lib/safeUrl';
import { AppUser, getSupabaseProjectRef, isSupabaseConfigured } from '../lib/supabase';
import {
  approveSubmission,
  fetchCmsPosts,
  fetchPageViewStats,
  rejectSubmission,
} from '../services/cmsService';
import {
  deleteAdminNotification,
  deleteAiPresetFromCloud,
  deleteArticleFromCloud,
  deleteDonationFromCloud,
  deleteHeritageFromCloud,
  deleteReportFromCloud,
  deleteStudyMaterialFromCloud,
  fetchAdminWorkspaceIntegration,
  fetchAllDonationsForAdmin,
  fetchAllReportsForAdmin,
  fetchPublicCloudSnapshot,
  formatAuthError,
  markAdminNotificationRead,
  markAllAdminNotificationsRead,
  pushSnapshotToCloud,
  saveAdminWorkspaceIntegration,
  saveAiPresetToCloud,
  saveSettingsToCloud,
  saveSingleArticleToCloud,
  saveSingleHeritageToCloud,
  saveStudyMaterialToCloud,
  signInAdminWithCredentials,
  signOutSupabase,
  subscribeAdminNotifications,
  updateDonationStatusInCloud,
  updateDonationSyncStateInCloud,
  updateReportStatusInCloud,
} from '../services/supabaseSync';
import {
  buildPublicSafeSnapshot,
  SUPABASE_SQL_SCHEMA_SNIPPET,
  validateStrataSnapshot,
} from '../services/syncService';
import { downloadBase64WordFile } from '../services/wordTemplateService';
import {
  clearWorkspaceToken,
  connectGoogleWorkspace,
  createDriveArchiveFolder,
  extractDriveFolderId,
  getCachedWorkspaceEmail,
  getCachedWorkspaceToken,
  sendContributionEmailToAdmin,
  uploadContributionToDrive,
  verifyDriveFolderAccess,
} from '../services/workspaceService';
import { CmsPost, PageViewStats } from '../types/cms';
import {
  AdminNotificationRecord,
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
  WorkspaceIntegrationConfig,
} from '../types/strata';

interface AdminPanelProps {
  snapshot: StrataStoreSnapshot;
  currentUser?: AppUser | null;
  isAdmin?: boolean;
  authReady?: boolean;
  onCommit: (next: StrataStoreSnapshot) => Promise<void>;
  onResetAll: () => Promise<void>;
}

type AdminTab =
  | 'notifikasi'
  | 'moderasi'
  | 'heritages'
  | 'news'
  | 'aduan'
  | 'donasi'
  | 'kajian'
  | 'cms'
  | 'sync';

type CmsSection = 'identitas' | 'beranda' | 'visual' | 'tema' | 'halaman' | 'tentang' | 'preset';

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

type WorkspacePendingAction =
  | { type: 'connect' }
  | { type: 'sync_single'; record: DonationRecord }
  | { type: 'sync_all' };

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

const BANNER_SLOTS: {
  field: SettingsImageField;
  label: string;
  defaultSrc: string;
}[] = [
  { field: 'bannerClosingUrl', label: 'Banner Penutup Beranda', defaultSrc: EDITORIAL_VISUALS.mahakamDawn.src },
  { field: 'bannerLabUrl', label: 'Banner Ruang Kajian', defaultSrc: EDITORIAL_VISUALS.epigraphyStone.src },
  { field: 'bannerAiLensUrl', label: 'Banner Lensa Waktu', defaultSrc: EDITORIAL_VISUALS.archivalDesk.src },
  { field: 'bannerAboutUrl', label: 'Banner Tentang', defaultSrc: EDITORIAL_VISUALS.archivalDesk.src },
  { field: 'bannerAduanUrl', label: 'Banner Portal Aduan', defaultSrc: EDITORIAL_VISUALS.masjidUlin.src },
  { field: 'bannerDonasiUrl', label: 'Banner Kontribusi', defaultSrc: EDITORIAL_VISUALS.kedatonArchive.src },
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
  return { hasPhoto, hasNo, hasDesc };
}

export function AdminPanel({
  snapshot,
  currentUser = null,
  isAdmin = false,
  authReady = true,
  onCommit,
  onResetAll,
}: AdminPanelProps) {
  const [loginError, setLoginError] = useState('');
  const [adminUsername, setAdminUsername] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [showAdminPassword, setShowAdminPassword] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>('notifikasi');
  const [editingItem, setEditingItem] = useState<HeritageRecord | null>(null);
  const [showEmptyColumns, setShowEmptyColumns] = useState(false);
  const [toast, setToast] = useState('');

  // Notifications state
  const [notifications, setNotifications] = useState<AdminNotificationRecord[]>([]);

  // CMS & Moderation state
  const [pendingSubmissions, setPendingSubmissions] = useState<CmsPost[]>([]);
  const [cmsPosts, setCmsPosts] = useState<CmsPost[]>([]);
  const [pageViews, setPageViews] = useState<PageViewStats>({ today: 0, total: 0 });
  const [cmsEditorOpen, setCmsEditorOpen] = useState(false);
  const [editingCmsPost, setEditingCmsPost] = useState<CmsPost | null>(null);

  // News, Study, Preset drafts
  const [newsDraft, setNewsDraft] = useState<NewsArticle | null>(null);
  const [studyDraft, setStudyDraft] = useState<StudyMaterialRecord | null>(null);
  const [presetDraft, setPresetDraft] = useState<AiPreset | null>(null);

  // Aduan state
  const [reports, setReports] = useState<CitizenReportRecord[]>([]);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [reportFilter, setReportFilter] = useState<ReportStatus | ''>('');
  const [reportNoteDrafts, setReportNoteDrafts] = useState<Record<string, string>>({});

  // Contributions state
  const [donations, setDonations] = useState<DonationRecord[]>([]);
  const [donationsLoading, setDonationsLoading] = useState(false);
  const [donationNoteDrafts, setDonationNoteDrafts] = useState<Record<string, string>>({});

  // CMS state
  const [settingsDraft, setSettingsDraft] = useState(snapshot.settings);
  const [cmsSection, setCmsSection] = useState<CmsSection>('identitas');

  // Workspace Drive & Gmail state (token hanya di memori)
  const [workspaceConfig, setWorkspaceConfig] = useState<WorkspaceIntegrationConfig>({
    driveFolderInput: '',
    driveFolderId: '',
    adminEmail: 'fikriya90@gmail.com',
    autoSyncEnabled: true,
  });
  const [workspaceToken, setWorkspaceToken] = useState<string | null>(() => getCachedWorkspaceToken());
  const [workspaceEmail, setWorkspaceEmail] = useState<string | null>(() => getCachedWorkspaceEmail());
  const [workspaceBusy, setWorkspaceBusy] = useState(false);
  const [folderCheckMsg, setFolderCheckMsg] = useState('');
  const [pendingConfirmAction, setPendingConfirmAction] = useState<WorkspacePendingAction | null>(null);

  // Sync / Backup state
  const [syncBusy, setSyncBusy] = useState(false);
  const [syncError, setSyncError] = useState('');
  const [syncStatusMsg, setSyncStatusMsg] = useState('');
  const [importError, setImportError] = useState('');
  const [rulesCopied, setRulesCopied] = useState(false);
  const [autoPushOnSave, setAutoPushOnSave] = useState(true);

  const toastTimerRef = useRef<number | null>(null);
  const syncingIdsRef = useRef<Set<string>>(new Set());

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(''), 4200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    setSettingsDraft(snapshot.settings);
  }, [snapshot.settings]);

  const loadReports = useCallback(async () => {
    if (!isAdmin) return;
    setReportsLoading(true);
    try {
      const list = await fetchAllReportsForAdmin();
      setReports(list);
      const notes: Record<string, string> = {};
      list.forEach((r) => {
        notes[r.id] = r.catatanAdmin;
      });
      setReportNoteDrafts(notes);
    } catch (err) {
      notify(`Gagal memuat aduan: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setReportsLoading(false);
    }
  }, [isAdmin, notify]);

  const loadDonations = useCallback(async () => {
    if (!isAdmin) return;
    setDonationsLoading(true);
    try {
      const list = await fetchAllDonationsForAdmin();
      setDonations(list);
      const notes: Record<string, string> = {};
      list.forEach((d) => {
        notes[d.id] = d.catatanAdmin;
      });
      setDonationNoteDrafts(notes);
    } catch (err) {
      notify(`Gagal memuat kontribusi: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setDonationsLoading(false);
    }
  }, [isAdmin, notify]);

  const loadModerationAndStats = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const posts = await fetchCmsPosts({ forceRefresh: true });
      setCmsPosts(posts);
      setPendingSubmissions(posts.filter((p) => p.status === 'pending_review'));
      const stats = await fetchPageViewStats();
      setPageViews(stats);
    } catch {
      // Ignore
    }
  }, [isAdmin]);

  // Real-time notifications & initial admin loads
  useEffect(() => {
    if (!isAdmin) {
      setNotifications([]);
      setReports([]);
      setDonations([]);
      setPendingSubmissions([]);
      return;
    }

    const unsub = subscribeAdminNotifications(
      (items) => setNotifications(items),
      () => {}
    );

    void loadReports();
    void loadDonations();
    void loadModerationAndStats();
    void fetchAdminWorkspaceIntegration()
      .then((cfg) => setWorkspaceConfig(cfg))
      .catch(() => {});

    return () => unsub();
  }, [isAdmin, loadDonations, loadReports, loadModerationAndStats]);

  // Sync a single contribution to Google Drive + Admin Email
  const runContributionWorkspaceSync = useCallback(
    async (record: DonationRecord, token: string, cfg: WorkspaceIntegrationConfig) => {
      if (syncingIdsRef.current.has(record.id)) return;
      syncingIdsRef.current.add(record.id);

      let driveSyncStatus = record.driveSyncStatus;
      let driveFileId = record.driveFileId;
      let driveFileUrl = record.driveFileUrl;
      let emailSyncStatus = record.emailSyncStatus;
      const errors: string[] = [];

      const folderId = extractDriveFolderId(cfg.driveFolderId || cfg.driveFolderInput);
      if (folderId && driveSyncStatus !== 'synced') {
        try {
          const uploaded = await uploadContributionToDrive(token, folderId, record);
          driveSyncStatus = 'synced';
          driveFileId = uploaded.fileId;
          driveFileUrl = uploaded.webViewLink;
        } catch (err) {
          driveSyncStatus = 'error';
          errors.push(err instanceof Error ? err.message : String(err));
        }
      }

      const targetEmail = cfg.adminEmail.trim();
      if (targetEmail && emailSyncStatus !== 'sent') {
        try {
          await sendContributionEmailToAdmin(token, targetEmail, record, driveFileUrl || undefined);
          emailSyncStatus = 'sent';
        } catch (err) {
          emailSyncStatus = 'error';
          errors.push(err instanceof Error ? err.message : String(err));
        }
      }

      const syncError = errors.join(' | ').slice(0, 380);
      if (errors.some((m) => m.includes('berakhir') || m.includes('401'))) {
        setWorkspaceToken(null);
        setWorkspaceEmail(null);
      }

      try {
        await updateDonationSyncStateInCloud(record.id, {
          driveSyncStatus,
          driveFileId,
          driveFileUrl,
          emailSyncStatus,
          syncError,
        });
        setDonations((prev) =>
          prev.map((d) =>
            d.id === record.id
              ? { ...d, driveSyncStatus, driveFileId, driveFileUrl, emailSyncStatus, syncError }
              : d
          )
        );
      } finally {
        syncingIdsRef.current.delete(record.id);
      }
    },
    []
  );

  // Auto-sync pending Word contributions when Workspace is connected
  useEffect(() => {
    if (!isAdmin || !workspaceToken || !workspaceConfig.autoSyncEnabled) return;
    const folderId = extractDriveFolderId(workspaceConfig.driveFolderId || workspaceConfig.driveFolderInput);
    const hasTarget = Boolean(folderId || workspaceConfig.adminEmail.trim());
    if (!hasTarget) return;

    const pendingItems = donations.filter(
      (d) =>
        (d.submissionMode === 'word' || Boolean(d.wordFileBase64)) &&
        ((folderId && d.driveSyncStatus === 'pending') ||
          (workspaceConfig.adminEmail.trim() && d.emailSyncStatus === 'pending'))
    );
    if (pendingItems.length === 0) return;

    let cancelled = false;
    void (async () => {
      for (const item of pendingItems) {
        if (cancelled) break;
        const latestToken = getCachedWorkspaceToken();
        if (!latestToken) break;
        await runContributionWorkspaceSync(item, latestToken, workspaceConfig);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [donations, isAdmin, runContributionWorkspaceSync, workspaceConfig, workspaceToken]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const pendingWorkspaceCount = useMemo(
    () =>
      donations.filter(
        (d) =>
          (d.submissionMode === 'word' || Boolean(d.wordFileBase64)) &&
          (d.driveSyncStatus === 'pending' || d.emailSyncStatus === 'pending')
      ).length,
    [donations]
  );

  const handleAdminCredentialsSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setSyncError('');
    if (!adminUsername.trim() || !adminPassword) {
      setLoginError('Masukkan nama pengguna dan kata sandi.');
      return;
    }
    setSyncBusy(true);
    try {
      await signInAdminWithCredentials(adminUsername, adminPassword);
      setAdminPassword('');
    } catch (err) {
      const msg = formatAuthError(err);
      setLoginError(msg);
      setSyncError(msg);
    } finally {
      setSyncBusy(false);
    }
  };

  const handleGoogleSignOut = async () => {
    setSyncBusy(true);
    try {
      await signOutSupabase();
      setWorkspaceToken(null);
      setWorkspaceEmail(null);
      setSyncStatusMsg('Sesi ditutup.');
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : String(err));
    } finally {
      setSyncBusy(false);
    }
  };

  const executeWorkspaceAction = async () => {
    const action = pendingConfirmAction;
    setPendingConfirmAction(null);
    if (!action) return;

    setWorkspaceBusy(true);
    try {
      let token = getCachedWorkspaceToken();
      if (action.type === 'connect' || !token) {
        const res = await connectGoogleWorkspace(currentUser?.email || undefined);
        if (res.redirected) {
          return;
        }
        token = res.accessToken;
        setWorkspaceToken(res.accessToken);
        setWorkspaceEmail(res.email ?? currentUser?.email ?? null);
        if (action.type === 'connect') {
          notify('Google Drive & Gmail terhubung.');
          return;
        }
      }

      if (!token) return;

      if (action.type === 'sync_single') {
        await runContributionWorkspaceSync(action.record, token, workspaceConfig);
        notify('Berkas disinkronkan ke Drive & Email.');
      } else if (action.type === 'sync_all') {
        const targets = donations.filter(
          (d) =>
            (d.submissionMode === 'word' || Boolean(d.wordFileBase64)) &&
            (d.driveSyncStatus !== 'synced' || d.emailSyncStatus !== 'sent')
        );
        for (const item of targets) {
          await runContributionWorkspaceSync(item, token, workspaceConfig);
        }
        notify(`${targets.length} kontribusi diproses ke Drive & Email.`);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal terhubung ke Google Workspace.');
    } finally {
      setWorkspaceBusy(false);
    }
  };

  // Confidential Gate: strictly Admin only
  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-md px-5 py-24">
        <div className="rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-8 text-center shadow-sm">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="mt-4 font-serif text-2xl font-normal text-[var(--text-primary)]">
            Masuk Admin
          </h1>

          {currentUser ? (
            <div className="mt-5 space-y-3">
              <p className="font-mono text-[12px] text-[var(--text-secondary)]">
                {authReady ? 'Akun tidak memiliki izin.' : 'Memeriksa izin...'}
              </p>
              <div className="flex justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => void handleGoogleSignOut()}
                  disabled={syncBusy}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] border border-[var(--border-hairline)] px-4 py-2 text-[13px] text-[var(--text-primary)]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Keluar</span>
                </button>
                <a
                  href="#/"
                  className="inline-flex items-center rounded-[3px] bg-[var(--accent-emerald)] px-4 py-2 text-[13px] font-medium text-white"
                >
                  Beranda
                </a>
              </div>
            </div>
          ) : (
            <form onSubmit={(e) => void handleAdminCredentialsSignIn(e)} className="mt-6 space-y-3.5 text-left">
              <div>
                <label className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                  Nama Pengguna
                </label>
                <div className="relative mt-1">
                  <User className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-secondary)]" />
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    value={adminUsername}
                    onChange={(e) => setAdminUsername(e.target.value)}
                    placeholder="Nama pengguna atau email"
                    className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] py-2 pl-9 pr-3 text-[14px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-emerald)]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                  Kata Sandi
                </label>
                <div className="relative mt-1">
                  <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-secondary)]" />
                  <input
                    type={showAdminPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] py-2 pl-9 pr-9 text-[14px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-emerald)]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAdminPassword((v) => !v)}
                    aria-label={showAdminPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                    className="absolute right-2.5 top-2 cursor-pointer text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    {showAdminPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {loginError && (
                <p className="rounded-[2px] border border-[var(--status-redacted-border)] bg-[var(--status-redacted-bg)] px-3 py-2 text-[12px] text-[var(--status-redacted-fg)]">
                  {loginError}
                </p>
              )}

              <button
                type="submit"
                disabled={syncBusy}
                className="inline-flex w-full cursor-pointer items-center justify-center rounded-[3px] bg-[var(--accent-emerald)] py-2.5 text-[14px] font-medium text-white transition-colors hover:bg-[var(--accent-emerald-hover)] disabled:opacity-60"
              >
                {syncBusy ? 'Memeriksa...' : 'Masuk'}
              </button>

              <div className="pt-1 text-center">
                <a
                  href="#/"
                  className="inline-block font-mono text-[11.5px] text-[var(--text-secondary)] underline underline-offset-4"
                >
                  Kembali ke Beranda
                </a>
              </div>
            </form>
          )}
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

    if (autoPushOnSave && currentUser) {
      try {
        const res = await saveSingleHeritageToCloud(rec, currentUser);
        const note = res.skippedBase64Fotos > 0 ? ` (${res.skippedBase64Fotos} foto lokal)` : '';
        notify(`Arsip tersimpan.${note}`);
        return;
      } catch (err) {
        notify(`Gagal sinkron: ${err instanceof Error ? err.message : String(err)}`);
        return;
      }
    }
    notify('Arsip disimpan.');
  };

  const handleDeleteHeritage = async (id: string) => {
    await onCommit({ ...snapshot, heritages: snapshot.heritages.filter((h) => h.id !== id) });
    if (autoPushOnSave) await deleteHeritageFromCloud(id).catch(() => {});
    notify('Arsip dihapus.');
  };

  const handleSaveNews = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsDraft || !newsDraft.judul.trim()) return;
    if (newsDraft.coverImageUrl && !isHttpsOrDataUrl(newsDraft.coverImageUrl)) {
      notify('URL foto harus diawali https://.');
      return;
    }
    const stamped = { ...newsDraft, updatedAt: new Date().toISOString() };
    const exists = snapshot.articles.some((a) => a.id === stamped.id);
    const nextArticles = exists
      ? snapshot.articles.map((a) => (a.id === stamped.id ? stamped : a))
      : [stamped, ...snapshot.articles];
    await onCommit({ ...snapshot, articles: nextArticles });
    setNewsDraft(null);
    if (autoPushOnSave && currentUser) {
      await saveSingleArticleToCloud(stamped, currentUser).catch(() => {});
    }
    notify('Kabar disimpan.');
  };

  const handleDeleteNews = async (id: string) => {
    await onCommit({ ...snapshot, articles: snapshot.articles.filter((a) => a.id !== id) });
    if (autoPushOnSave) await deleteArticleFromCloud(id).catch(() => {});
    notify('Kabar dihapus.');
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
    if (autoPushOnSave && currentUser) {
      await saveStudyMaterialToCloud(stamped, currentUser).catch(() => {});
    }
    notify('Materi kajian disimpan.');
  };

  const handleDeleteStudyMaterial = async (id: string) => {
    await onCommit({
      ...snapshot,
      studyMaterials: (snapshot.studyMaterials ?? []).filter((m) => m.id !== id),
    });
    if (autoPushOnSave) await deleteStudyMaterialFromCloud(id).catch(() => {});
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
    if (autoPushOnSave && currentUser) {
      await saveAiPresetToCloud(presetDraft, currentUser).catch(() => {});
    }
    notify('Preset disimpan.');
  };

  const handleDeletePreset = async (id: string) => {
    await onCommit({
      ...snapshot,
      aiPresets: (snapshot.aiPresets ?? []).filter((p) => p.id !== id),
    });
    if (autoPushOnSave) await deleteAiPresetFromCloud(id).catch(() => {});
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
        notify(`URL "${f}" harus diawali https://.`);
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
    if (autoPushOnSave && currentUser) {
      await saveSettingsToCloud(updated, currentUser).catch(() => {});
    }
    notify('Tampilan disimpan.');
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
      notify(`${label} dimuat. Klik Simpan Tampilan.`);
    } catch {
      notify(`Gagal memuat ${label}.`);
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveWorkspaceConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    const extractedId = extractDriveFolderId(workspaceConfig.driveFolderInput);
    const nextCfg: WorkspaceIntegrationConfig = {
      ...workspaceConfig,
      driveFolderId: extractedId,
      adminEmail: workspaceConfig.adminEmail.trim(),
    };
    setWorkspaceBusy(true);
    try {
      await saveAdminWorkspaceIntegration(nextCfg, currentUser);
      setWorkspaceConfig(nextCfg);
      notify('Pengaturan Drive & Email disimpan.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan integrasi.');
    } finally {
      setWorkspaceBusy(false);
    }
  };

  const handleVerifyFolder = async () => {
    if (!workspaceToken) {
      setPendingConfirmAction({ type: 'connect' });
      return;
    }
    setWorkspaceBusy(true);
    setFolderCheckMsg('');
    try {
      const res = await verifyDriveFolderAccess(workspaceToken, workspaceConfig.driveFolderInput);
      setWorkspaceConfig((c) => ({ ...c, driveFolderId: res.id }));
      setFolderCheckMsg(`Terverifikasi: ${res.name}`);
    } catch (err) {
      setFolderCheckMsg(err instanceof Error ? err.message : 'Folder gagal diakses.');
    } finally {
      setWorkspaceBusy(false);
    }
  };

  const handleCreateDriveFolder = async () => {
    if (!workspaceToken) {
      setPendingConfirmAction({ type: 'connect' });
      return;
    }
    setWorkspaceBusy(true);
    setFolderCheckMsg('');
    try {
      const created = await createDriveArchiveFolder(workspaceToken);
      const nextCfg: WorkspaceIntegrationConfig = {
        ...workspaceConfig,
        driveFolderInput: created.url,
        driveFolderId: created.id,
      };
      setWorkspaceConfig(nextCfg);
      if (currentUser) await saveAdminWorkspaceIntegration(nextCfg, currentUser);
      setFolderCheckMsg(`Folder dibuat: ${created.name}`);
      notify('Folder Google Drive dibuat & disimpan.');
    } catch (err) {
      setFolderCheckMsg(err instanceof Error ? err.message : 'Gagal membuat folder.');
    } finally {
      setWorkspaceBusy(false);
    }
  };

  const handlePullFromCloud = async () => {
    setSyncError('');
    setSyncStatusMsg('');
    setSyncBusy(true);
    try {
      const pulled = await fetchPublicCloudSnapshot(snapshot, true);
      if (!pulled) {
        setSyncStatusMsg('Database Supabase masih kosong.');
        return;
      }
      await onCommit(pulled);
      setSettingsDraft(pulled.settings);
      setSyncStatusMsg(`Ditarik: ${pulled.heritages.length} arsip, ${pulled.articles.length} kabar.`);
      notify('Data Supabase dimuat.');
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : String(err));
    } finally {
      setSyncBusy(false);
    }
  };

  const handlePushToCloud = async () => {
    if (!currentUser) return;
    setSyncError('');
    setSyncStatusMsg('');
    setSyncBusy(true);
    try {
      const res = await pushSnapshotToCloud(snapshot, currentUser);
      setSyncStatusMsg(`Terkirim: ${res.heritagesCount} arsip, ${res.articlesCount} kabar.`);
      notify('Semua data disinkronkan ke Supabase.');
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : String(err));
    } finally {
      setSyncBusy(false);
    }
  };

  const handleUpdateReport = async (id: string, status: ReportStatus) => {
    try {
      await updateReportStatusInCloud(id, status, reportNoteDrafts[id] ?? '');
      setReports((prev) =>
        prev.map((r) => (r.id === id ? { ...r, status, catatanAdmin: reportNoteDrafts[id] ?? '' } : r))
      );
      notify(`Aduan: ${status}`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal memperbarui aduan.');
    }
  };

  const handleDeleteReport = async (id: string) => {
    try {
      await deleteReportFromCloud(id);
      setReports((prev) => prev.filter((r) => r.id !== id));
      notify('Aduan dihapus.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menghapus aduan.');
    }
  };

  const handleUpdateDonation = async (id: string, status: DonationStatus) => {
    try {
      await updateDonationStatusInCloud(id, status, donationNoteDrafts[id] ?? '');
      setDonations((prev) =>
        prev.map((d) => (d.id === id ? { ...d, status, catatanAdmin: donationNoteDrafts[id] ?? '' } : d))
      );
      notify(`Kontribusi: ${status}`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal memperbarui kontribusi.');
    }
  };

  const handleDeleteDonation = async (id: string) => {
    try {
      await deleteDonationFromCloud(id);
      setDonations((prev) => prev.filter((d) => d.id !== id));
      notify('Kontribusi dihapus.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menghapus kontribusi.');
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
    notify('JSON dimuat.');
    e.target.value = '';
  };

  const visibleReports = reportFilter ? reports.filter((r) => r.status === reportFilter) : reports;

  return (
    <div className="mx-auto max-w-[1280px] px-5 py-8 md:px-10 md:py-10">
      {/* Compact Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-serif text-[26px] font-normal text-[var(--text-primary)]">
            Panel Admin
          </h1>
          <span className="rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-2 py-0.5 font-mono text-[10.5px] text-[var(--accent-emerald)]">
            {currentUser?.email}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-2.5 py-0.5 font-mono text-[11px] text-[var(--accent-brass)]">
            <Eye className="h-3 w-3" />
            <span>Kunjungan: Hari ini {pageViews.today} · Total {pageViews.total}</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {workspaceToken ? (
            <span className="inline-flex items-center gap-1.5 rounded-[2px] border border-[var(--status-ditetapkan-border)] bg-[var(--bg-elevated)] px-2.5 py-1 font-mono text-[11px] text-[var(--status-ditetapkan-fg)]">
              <Check className="h-3 w-3" />
              <span>Drive &amp; Gmail Aktif</span>
            </span>
          ) : (
            <button
              type="button"
              onClick={() => setPendingConfirmAction({ type: 'connect' })}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-2.5 py-1 font-mono text-[11px] text-[var(--text-primary)] hover:border-[var(--accent-emerald)]"
            >
              <Cloud className="h-3.5 w-3.5 text-[var(--accent-emerald)]" />
              <span>Hubungkan Drive &amp; Gmail</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleGoogleSignOut()}
            className="inline-flex cursor-pointer items-center gap-1 font-mono text-[11.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Keluar</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className="mt-4 flex items-center gap-2 rounded-[2px] border border-[var(--status-ditetapkan-border)] bg-[var(--bg-elevated)] px-3.5 py-2 font-mono text-[12px] text-[var(--status-ditetapkan-fg)]">
          <Check className="h-3.5 w-3.5" />
          <span>{toast}</span>
        </div>
      )}

      {/* Compact Icon Navigation Tabs */}
      <div className="no-scrollbar mt-4 flex gap-4 overflow-x-auto border-b border-[var(--border-divider)]">
        {(
          [
            { id: 'notifikasi', label: 'Notifikasi', icon: Bell, badge: unreadCount },
            { id: 'moderasi', label: `Moderasi (${pendingSubmissions.length})`, icon: Sparkles, badge: pendingSubmissions.length },
            { id: 'heritages', label: `Arsip (${snapshot.heritages.length})`, icon: Landmark, badge: 0 },
            { id: 'news', label: `Kabar (${snapshot.articles.length})`, icon: Newspaper, badge: 0 },
            { id: 'aduan', label: `Aduan (${reports.length})`, icon: AlertCircle, badge: 0 },
            { id: 'donasi', label: `Kontribusi (${donations.length})`, icon: FileText, badge: pendingWorkspaceCount },
            { id: 'kajian', label: `Kajian (${(snapshot.studyMaterials ?? []).length})`, icon: BookOpen, badge: 0 },
            { id: 'cms', label: 'Tampilan', icon: Sliders, badge: 0 },
            { id: 'sync', label: 'Integrasi', icon: Cloud, badge: 0 },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap border-b-2 pb-2.5 text-[13px] ${
                active
                  ? 'border-[var(--accent-emerald)] font-medium text-[var(--accent-emerald)]'
                  : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
              {tab.badge > 0 && (
                <span className="rounded-full bg-[var(--accent-emerald)] px-1.5 py-0.2 font-mono text-[10px] text-white">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB: NOTIFIKASI */}
      {activeTab === 'notifikasi' && (
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-mono text-[11px] uppercase text-[var(--text-secondary)]">
              {unreadCount} belum dibaca · {notifications.length} total
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() =>
                  void markAllAdminNotificationsRead(
                    notifications.filter((n) => !n.isRead).map((n) => n.id)
                  )
                }
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-1.5 font-mono text-[11px] text-[var(--text-primary)] hover:border-[var(--accent-emerald)]"
              >
                <CheckCheck className="h-3.5 w-3.5 text-[var(--accent-emerald)]" />
                <span>Tandai Semua Dibaca</span>
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <div className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-8 text-center font-mono text-[12px] text-[var(--text-secondary)]">
              Belum ada notifikasi masuk.
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border-divider)] border border-[var(--border-hairline)] bg-[var(--bg-elevated)]">
              {notifications.map((n) => (
                <li
                  key={n.id}
                  className={`flex flex-wrap items-center justify-between gap-3 p-4 ${
                    !n.isRead ? 'bg-[var(--bg-canvas)]' : ''
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[10.5px] text-[var(--text-secondary)]">
                      {!n.isRead && (
                        <span className="h-2 w-2 rounded-full bg-[var(--accent-emerald)]" />
                      )}
                      <span className="rounded-[2px] border border-[var(--border-hairline)] px-1.5 py-0.5 text-[10px]">
                        {n.type === 'contribution_word'
                          ? 'Word (.docx)'
                          : n.type === 'report_aduan'
                            ? 'Aduan'
                            : 'Kontribusi'}
                      </span>
                      <span>{n.senderLabel}</span>
                      <span>· {n.createdAt.slice(0, 10)}</span>
                    </div>
                    <div className="font-serif text-[17px] text-[var(--text-primary)]">
                      {n.title}
                    </div>
                    <div className="truncate font-mono text-[11px] text-[var(--text-secondary)]">
                      {n.summary}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 font-mono text-[11px]">
                    <button
                      type="button"
                      onClick={() => {
                        if (!n.isRead) void markAdminNotificationRead(n.id, true);
                        setActiveTab(n.type === 'report_aduan' ? 'aduan' : 'donasi');
                      }}
                      className="cursor-pointer rounded-[2px] bg-[var(--accent-emerald)] px-2.5 py-1 text-white"
                    >
                      Buka
                    </button>
                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={() => void markAdminNotificationRead(n.id, true)}
                        className="cursor-pointer rounded-[2px] border border-[var(--border-hairline)] px-2.5 py-1"
                      >
                        Dibaca
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void deleteAdminNotification(n.id)}
                      className="cursor-pointer p-1 text-[var(--status-redacted-fg)]"
                      title="Hapus notifikasi"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* TAB: MODERASI KONTRIBUTOR */}
      {activeTab === 'moderasi' && (
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-divider)] pb-3">
            <div>
              <h2 className="font-serif text-[18px] font-semibold text-[var(--text-primary)]">
                Antrean Moderasi Tulisan Kontributor Luar
              </h2>
              <p className="mt-0.5 text-[12px] text-[var(--text-secondary)] font-mono">
                {pendingSubmissions.length} artikel menunggu verifikasi dan persetujuan redaksi sebelum terbit.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadModerationAndStats()}
              className="flex items-center gap-1 rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-2.5 py-1 font-mono text-[11px] text-[var(--text-primary)] hover:border-[var(--accent-emerald)]"
            >
              <RefreshCw className="h-3 w-3" />
              <span>Segarkan Antrean</span>
            </button>
          </div>

          {pendingSubmissions.length === 0 ? (
            <div className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-8 text-center">
              <Check className="mx-auto h-8 w-8 text-[var(--accent-emerald)]" />
              <p className="mt-2 font-serif text-[15px] text-[var(--text-primary)]">
                Semua Kiriman Kontributor Sudah Bersih
              </p>
              <p className="mt-1 font-mono text-[11.5px] text-[var(--text-secondary)]">
                Tidak ada draf tulisan luar yang menunggu peninjauan saat ini.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {pendingSubmissions.map((sub) => (
                <div
                  key={sub.id}
                  className="flex flex-col gap-4 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-4 md:flex-row md:items-center md:justify-between"
                >
                  <div className="flex items-start gap-3">
                    {sub.featuredImage ? (
                      <img
                        src={sub.featuredImage}
                        alt={sub.title}
                        className="h-16 w-24 rounded-[2px] object-cover border border-[var(--border-hairline)] shrink-0"
                      />
                    ) : (
                      <div className="flex h-16 w-24 shrink-0 items-center justify-center rounded-[2px] border border-dashed border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] font-mono text-[10px]">
                        Tanpa Foto
                      </div>
                    )}
                    <div>
                      <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[var(--text-secondary)]">
                        <span className="rounded bg-amber-900/30 px-1.5 py-0.2 font-bold uppercase text-amber-500">
                          {sub.type}
                        </span>
                        <span>·</span>
                        <span>Kategori: {sub.category}</span>
                        <span>·</span>
                        <span>Penulis: {sub.authorName}</span>
                        {sub.authorEmail && <span>({sub.authorEmail})</span>}
                        <span>·</span>
                        <span>{new Date(sub.createdAt).toLocaleDateString('id-ID')}</span>
                      </div>
                      <h3 className="mt-1 font-serif text-[17px] font-semibold text-[var(--text-primary)]">
                        {sub.title}
                      </h3>
                      <p className="mt-0.5 text-[13px] text-[var(--text-secondary)] line-clamp-2">
                        {sub.excerpt}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2 font-mono text-[12px]">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCmsPost(sub);
                        setCmsEditorOpen(true);
                      }}
                      className="flex items-center gap-1 rounded-[2px] border border-[var(--accent-brass)] bg-[var(--accent-brass)]/10 px-3 py-1.5 font-medium text-[var(--accent-brass)] hover:bg-[var(--accent-brass)]/20"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Edit di Visual CMS</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await approveSubmission(sub.id);
                        notify(`Tulisan "${sub.title}" disetujui & diterbitkan!`);
                        void loadModerationAndStats();
                      }}
                      className="flex items-center gap-1 rounded-[2px] bg-[var(--accent-emerald)] px-3 py-1.5 font-medium text-white hover:bg-[var(--accent-emerald)]/90"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Setujui &amp; Terbitkan</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (confirm(`Tolak dan hapus kiriman "${sub.title}"?`)) {
                          await rejectSubmission(sub.id);
                          notify('Kiriman kontributor ditolak.');
                          void loadModerationAndStats();
                        }
                      }}
                      className="flex items-center gap-1 rounded-[2px] border border-red-500/30 px-2.5 py-1.5 text-red-400 hover:bg-red-950/20"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Tolak</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: ARSIP */}
      {activeTab === 'heritages' && (
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex cursor-pointer items-center gap-2 font-mono text-[11.5px] text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={showEmptyColumns}
                onChange={(e) => setShowEmptyColumns(e.target.checked)}
              />
              <span>Kolom kosong</span>
            </label>
            {!editingItem && (
              <button
                type="button"
                onClick={() => setEditingItem(createEmptyHeritage())}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] bg-[var(--accent-emerald)] px-3.5 py-2 text-[13px] font-medium text-white"
              >
                <Plus className="h-4 w-4" />
                <span>Tambah Arsip</span>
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
            <div className="overflow-x-auto border border-[var(--border-hairline)] bg-[var(--bg-elevated)]">
              <table className="w-full min-w-[720px] border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[var(--border-hairline)] font-mono text-[10.5px] uppercase text-[var(--text-secondary)]">
                    <th className="p-3 font-medium">Objek &amp; Wilayah</th>
                    <th className="p-3 font-medium">Status</th>
                    <th className="p-3 font-medium">Data</th>
                    <th className="p-3 text-right font-medium">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-divider)]">
                  {snapshot.heritages.map((item) => {
                    const c = getCompleteness(item);
                    return (
                      <tr key={item.id}>
                        <td className="p-3">
                          <div className="font-serif text-[16px] text-[var(--text-primary)]">
                            {item.nama}
                          </div>
                          <div className="font-mono text-[11px] text-[var(--text-secondary)]">
                            {item.keteranganDetail.kabKota} · {item.keteranganDetail.jenisObjek}
                            {item.featuredHome ? ' · Unggulan' : ''}
                          </div>
                        </td>
                        <td className="space-y-1 p-3">
                          <div>
                            <DesignationBadge status={item.keteranganDetail.statusHukum} />
                          </div>
                          <div>
                            <VisibilityBadge visibility={item.mapVisibility} />
                          </div>
                        </td>
                        <td className="p-3 font-mono text-[11px] text-[var(--text-secondary)]">
                          Foto {item.foto.length} · No {c.hasNo ? '✓' : '—'} · Desk {c.hasDesc ? '✓' : '—'}
                        </td>
                        <td className="p-3 text-right font-mono text-[12px]">
                          <div className="inline-flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => setEditingItem(item)}
                              className="cursor-pointer text-[var(--accent-emerald)] hover:underline"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteHeritage(item.id)}
                              className="cursor-pointer text-[var(--status-redacted-fg)] hover:underline"
                            >
                              Hapus
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB: KABAR */}
      {activeTab === 'news' && (
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setEditingCmsPost(null);
                setCmsEditorOpen(true);
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] border border-[var(--accent-brass)] bg-[var(--accent-brass)]/15 px-3.5 py-2 font-mono text-[12.5px] font-semibold text-[var(--accent-brass)] hover:bg-[var(--accent-brass)]/25"
            >
              <Sparkles className="h-4 w-4" />
              <span>+ Tulis dengan Visual CMS (Google Sites / WordPress)</span>
            </button>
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
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] bg-[var(--accent-emerald)] px-3.5 py-2 text-[13px] font-medium text-white"
              >
                <Plus className="h-4 w-4" />
                <span>Tambah Kabar Cepat</span>
              </button>
            )}
          </div>

          {newsDraft ? (
            <form
              onSubmit={(e) => void handleSaveNews(e)}
              className="space-y-3 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-5"
            >
              <input
                type="text"
                required
                placeholder="Judul"
                value={newsDraft.judul}
                onChange={(e) => setNewsDraft((d) => (d ? { ...d, judul: e.target.value } : d))}
                className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[14px]"
              />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <select
                  value={newsDraft.kategori}
                  onChange={(e) =>
                    setNewsDraft((d) => (d ? { ...d, kategori: e.target.value as NewsCategory } : d))
                  }
                  className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px]"
                >
                  {NEWS_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  value={newsDraft.tanggal}
                  onChange={(e) => setNewsDraft((d) => (d ? { ...d, tanggal: e.target.value } : d))}
                  className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-[13px]"
                />
                <select
                  value={newsDraft.statusPublikasi}
                  onChange={(e) =>
                    setNewsDraft((d) =>
                      d ? { ...d, statusPublikasi: e.target.value as 'Publikasi' | 'Draf' } : d
                    )
                  }
                  className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px]"
                >
                  <option value="Publikasi">Publikasi</option>
                  <option value="Draf">Draf</option>
                </select>
              </div>
              <textarea
                rows={2}
                placeholder="Ringkasan"
                value={newsDraft.ringkasan}
                onChange={(e) => setNewsDraft((d) => (d ? { ...d, ringkasan: e.target.value } : d))}
                className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px]"
              />
              <textarea
                rows={5}
                placeholder="Isi catatan"
                value={newsDraft.isi}
                onChange={(e) => setNewsDraft((d) => (d ? { ...d, isi: e.target.value } : d))}
                className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px]"
              />
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="url"
                  placeholder="URL Foto Sampul (https://...)"
                  value={newsDraft.coverImageUrl?.startsWith('data:') ? '' : newsDraft.coverImageUrl ?? ''}
                  onChange={(e) =>
                    setNewsDraft((d) => (d ? { ...d, coverImageUrl: e.target.value } : d))
                  }
                  className="min-w-[200px] flex-1 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-[13px]"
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
                      } catch {
                        notify('Gagal memuat foto.');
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
                    className="cursor-pointer font-mono text-[11px] text-[var(--status-redacted-fg)]"
                  >
                    Hapus Foto
                  </button>
                )}
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNewsDraft(null)}
                  className="cursor-pointer rounded-[3px] border border-[var(--border-hairline)] px-4 py-1.5 text-[13px]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="cursor-pointer rounded-[3px] bg-[var(--accent-emerald)] px-4 py-1.5 text-[13px] font-medium text-white"
                >
                  Simpan
                </button>
              </div>
            </form>
          ) : (
            <ul className="divide-y divide-[var(--border-divider)] border border-[var(--border-hairline)] bg-[var(--bg-elevated)]">
              {snapshot.articles.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 p-3.5">
                  <div>
                    <div className="font-mono text-[11px] text-[var(--text-secondary)]">
                      {a.tanggal} · {a.kategori} · {a.statusPublikasi}
                    </div>
                    <div className="font-serif text-[17px] text-[var(--text-primary)]">{a.judul}</div>
                  </div>
                  <div className="flex items-center gap-3 font-mono text-[12px]">
                    <button
                      type="button"
                      onClick={() => {
                        const asCms: CmsPost = {
                          id: a.id,
                          slug: a.id,
                          title: a.judul,
                          excerpt: a.ringkasan,
                          type: 'berita',
                          category: a.kategori,
                          tags: [a.kategori],
                          authorName: 'Redaksi Jejak Benua',
                          status: a.statusPublikasi === 'Publikasi' ? 'published' : 'draft',
                          createdAt: a.tanggal,
                          updatedAt: a.updatedAt,
                          featuredImage: a.coverImageUrl || undefined,
                          blocks: [
                            {
                              id: `b-${a.id}-1`,
                              type: 'text',
                              tag: 'p',
                              content: a.isi,
                              align: 'justify',
                            },
                          ],
                        };
                        setEditingCmsPost(asCms);
                        setCmsEditorOpen(true);
                      }}
                      className="cursor-pointer text-[var(--accent-brass)] hover:underline flex items-center gap-1"
                    >
                      <Sparkles className="h-3 w-3" />
                      <span>Edit Visual</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewsDraft(a)}
                      className="cursor-pointer text-[var(--accent-emerald)] hover:underline"
                    >
                      Edit Cepat
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteNews(a.id)}
                      className="cursor-pointer text-[var(--status-redacted-fg)] hover:underline"
                    >
                      Hapus
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* TAB: ADUAN */}
      {activeTab === 'aduan' && (
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <select
              value={reportFilter}
              onChange={(e) => setReportFilter(e.target.value as ReportStatus | '')}
              className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-1.5 text-[13px]"
            >
              <option value="">Semua Status</option>
              {REPORT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void loadReports()}
              disabled={reportsLoading}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-1.5 font-mono text-[11px]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${reportsLoading ? 'animate-spin' : ''}`} />
              <span>Muat Ulang</span>
            </button>
          </div>

          {visibleReports.length === 0 ? (
            <p className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-8 text-center font-mono text-[12px] text-[var(--text-secondary)]">
              {reportsLoading ? 'Memuat...' : 'Belum ada aduan.'}
            </p>
          ) : (
            <div className="space-y-3">
              {visibleReports.map((r) => (
                <article
                  key={r.id}
                  className="space-y-2.5 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-divider)] pb-2 font-mono text-[11px]">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="text-[var(--text-primary)]">{r.ticketNumber}</strong>
                      <span>· {r.kategoriAduan}</span>
                      <span>· {r.urgensi}</span>
                      {r.isAnonim ? (
                        <span className="inline-flex items-center gap-1 text-[var(--accent-brass)]">
                          <EyeOff className="h-3 w-3" /> Anonim
                        </span>
                      ) : (
                        <span>· {r.pelaporNama || r.pelaporEmail}</span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDeleteReport(r.id)}
                      className="inline-flex cursor-pointer items-center gap-1 text-[var(--status-redacted-fg)] hover:underline"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Hapus
                    </button>
                  </div>

                  <div className="font-serif text-[19px] text-[var(--text-primary)]">{r.namaObjek}</div>
                  <div className="font-mono text-[11px] text-[var(--text-secondary)]">
                    {r.kabKota}
                    {r.lokasiUmum ? ` · ${r.lokasiUmum}` : ''} · {r.createdAt.slice(0, 10)}
                  </div>
                  <p className="whitespace-pre-line text-[13px] text-[var(--text-primary)]">{r.uraian}</p>
                  {r.buktiUrl && isSafeExternalUrl(r.buktiUrl) && (
                    <a
                      href={r.buktiUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-block font-mono text-[11px] text-[var(--accent-emerald)] underline"
                    >
                      Lampiran ↗
                    </a>
                  )}

                  <div className="grid grid-cols-1 gap-2 border-t border-[var(--border-divider)] pt-2.5 md:grid-cols-12">
                    <input
                      type="text"
                      placeholder="Catatan tindak lanjut..."
                      value={reportNoteDrafts[r.id] ?? ''}
                      onChange={(e) =>
                        setReportNoteDrafts((prev) => ({ ...prev, [r.id]: e.target.value }))
                      }
                      className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-[12.5px] md:col-span-7"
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
                              : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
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
        </div>
      )}

      {/* TAB: KONTRIBUSI */}
      {activeTab === 'donasi' && (
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="font-mono text-[11px] uppercase text-[var(--text-secondary)]">
              {donations.length} kiriman · {pendingWorkspaceCount} menunggu sinkron Drive/Email
            </div>
            <div className="flex flex-wrap gap-2">
              {pendingWorkspaceCount > 0 && (
                <button
                  type="button"
                  disabled={workspaceBusy}
                  onClick={() => setPendingConfirmAction({ type: 'sync_all' })}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] bg-[var(--accent-emerald)] px-3 py-1.5 font-mono text-[11px] text-white"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Kirim Antrean ({pendingWorkspaceCount})</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => void loadDonations()}
                disabled={donationsLoading}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-1.5 font-mono text-[11px]"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${donationsLoading ? 'animate-spin' : ''}`} />
                <span>Muat Ulang</span>
              </button>
            </div>
          </div>

          {donations.length === 0 ? (
            <p className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-8 text-center font-mono text-[12px] text-[var(--text-secondary)]">
              {donationsLoading ? 'Memuat...' : 'Belum ada kontribusi.'}
            </p>
          ) : (
            <div className="space-y-3">
              {donations.map((d) => (
                <article
                  key={d.id}
                  className="space-y-2.5 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[var(--text-secondary)]">
                        <span>
                          {d.createdAt.slice(0, 10)} · {d.jenisKontribusi}
                          {d.kabKota ? ` · ${d.kabKota}` : ''} · {d.namaDonatur}
                        </span>
                        {(d.submissionMode === 'word' || d.wordFileBase64) && (
                          <span className="rounded-[2px] border border-[var(--accent-brass)] px-1.5 py-0.5 text-[10px] text-[var(--accent-brass)]">
                            Word (.docx)
                          </span>
                        )}
                      </div>
                      <div className="font-serif text-[20px] text-[var(--text-primary)]">
                        {d.judulInformasi}
                      </div>
                      {d.objekTerkait && (
                        <div className="font-mono text-[11px] text-[var(--accent-brass)]">
                          Objek: {d.objekTerkait}
                        </div>
                      )}
                      {d.pesan && (
                        <p className="whitespace-pre-line text-[13px] text-[var(--text-secondary)]">
                          {d.pesan}
                        </p>
                      )}
                      {d.sumberReferensi && (
                        <div className="font-mono text-[11px] text-[var(--text-secondary)]">
                          Sumber: {d.sumberReferensi}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleDeleteDonation(d.id)}
                      className="inline-flex cursor-pointer items-center gap-1 font-mono text-[11px] text-[var(--status-redacted-fg)] hover:underline"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Hapus
                    </button>
                  </div>

                  {/* Word File & Workspace Sync Row */}
                  {(d.wordFileBase64 || d.buktiUrl) && (
                    <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-divider)] pt-2.5 font-mono text-[11px]">
                      {d.wordFileBase64 && (
                        <button
                          type="button"
                          onClick={() =>
                            downloadBase64WordFile(
                              d.wordFileBase64 ?? '',
                              d.wordFileName || `${d.id}.docx`,
                              d.wordFileMime
                            )
                          }
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1 text-[var(--text-primary)] hover:border-[var(--accent-emerald)]"
                        >
                          <Download className="h-3.5 w-3.5 text-[var(--accent-emerald)]" />
                          <span>Unduh {d.wordFileName || 'Berkas.docx'}</span>
                        </button>
                      )}

                      {d.driveSyncStatus === 'synced' && d.driveFileUrl && isSafeExternalUrl(d.driveFileUrl) ? (
                        <a
                          href={d.driveFileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-[2px] border border-[var(--status-ditetapkan-border)] bg-[var(--bg-canvas)] px-2 py-1 text-[var(--status-ditetapkan-fg)]"
                        >
                          <Check className="h-3 w-3" />
                          <span>Drive</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : d.driveSyncStatus !== 'not_applicable' ? (
                        <span className="rounded-[2px] border border-[var(--border-hairline)] px-2 py-1 text-[var(--text-secondary)]">
                          Drive: {d.driveSyncStatus === 'error' ? 'Gagal' : 'Menunggu'}
                        </span>
                      ) : null}

                      {d.emailSyncStatus !== 'not_applicable' && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-[2px] border px-2 py-1 ${
                            d.emailSyncStatus === 'sent'
                              ? 'border-[var(--status-ditetapkan-border)] text-[var(--status-ditetapkan-fg)]'
                              : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                          }`}
                        >
                          <Mail className="h-3 w-3" />
                          <span>
                            Email:{' '}
                            {d.emailSyncStatus === 'sent'
                              ? 'Terkirim'
                              : d.emailSyncStatus === 'error'
                                ? 'Gagal'
                                : 'Menunggu'}
                          </span>
                        </span>
                      )}

                      {d.wordFileBase64 &&
                        (d.driveSyncStatus !== 'synced' || d.emailSyncStatus !== 'sent') && (
                          <button
                            type="button"
                            disabled={workspaceBusy}
                            onClick={() => setPendingConfirmAction({ type: 'sync_single', record: d })}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-[2px] bg-[var(--accent-emerald)] px-2.5 py-1 text-white"
                          >
                            <Send className="h-3 w-3" />
                            <span>Kirim ke Drive &amp; Email</span>
                          </button>
                        )}

                      {d.buktiUrl && isSafeExternalUrl(d.buktiUrl) && (
                        <a
                          href={d.buktiUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[var(--accent-emerald)] underline"
                        >
                          Tautan ↗
                        </a>
                      )}
                    </div>
                  )}

                  {d.syncError && (
                    <div className="font-mono text-[10.5px] text-[var(--status-redacted-fg)]">
                      {d.syncError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-2 border-t border-[var(--border-divider)] pt-2.5 md:grid-cols-12">
                    <input
                      type="text"
                      placeholder="Catatan kurator..."
                      value={donationNoteDrafts[d.id] ?? ''}
                      onChange={(e) =>
                        setDonationNoteDrafts((prev) => ({ ...prev, [d.id]: e.target.value }))
                      }
                      className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-[12.5px] md:col-span-7"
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
                              : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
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
        </div>
      )}

      {/* TAB: RUANG KAJIAN */}
      {activeTab === 'kajian' && (
        <div className="mt-5 space-y-4">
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
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] bg-[var(--accent-emerald)] px-3.5 py-2 text-[13px] font-medium text-white"
            >
              <Plus className="h-4 w-4" />
              <span>Tambah Kajian</span>
            </button>
          )}

          {studyDraft ? (
            <form
              onSubmit={(e) => void handleSaveStudyMaterial(e)}
              className="space-y-3 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-5"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  placeholder="Kode (KJ-01)"
                  value={studyDraft.kode}
                  onChange={(e) => setStudyDraft((d) => (d ? { ...d, kode: e.target.value } : d))}
                  className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-[13px]"
                />
                <select
                  value={studyDraft.kategori}
                  onChange={(e) =>
                    setStudyDraft((d) =>
                      d ? { ...d, kategori: e.target.value as StudyMaterialCategory } : d
                    )
                  }
                  className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px]"
                >
                  {STUDY_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={0}
                    value={studyDraft.urutan}
                    onChange={(e) =>
                      setStudyDraft((d) => (d ? { ...d, urutan: Number(e.target.value) } : d))
                    }
                    className="w-20 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-2 font-mono text-[13px]"
                  />
                  <select
                    value={studyDraft.statusPublikasi}
                    onChange={(e) =>
                      setStudyDraft((d) =>
                        d ? { ...d, statusPublikasi: e.target.value as 'Publikasi' | 'Draf' } : d
                      )
                    }
                    className="flex-1 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px]"
                  >
                    <option value="Publikasi">Publikasi</option>
                    <option value="Draf">Draf</option>
                  </select>
                </div>
              </div>
              <input
                type="text"
                required
                placeholder="Judul materi"
                value={studyDraft.judul}
                onChange={(e) => setStudyDraft((d) => (d ? { ...d, judul: e.target.value } : d))}
                className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[14px]"
              />
              <textarea
                rows={2}
                required
                placeholder="Ringkasan"
                value={studyDraft.ringkasan}
                onChange={(e) => setStudyDraft((d) => (d ? { ...d, ringkasan: e.target.value } : d))}
                className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px]"
              />
              <textarea
                rows={5}
                required
                placeholder="Isi lengkap materi"
                value={studyDraft.isi}
                onChange={(e) => setStudyDraft((d) => (d ? { ...d, isi: e.target.value } : d))}
                className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px]"
              />
              <input
                type="text"
                placeholder="Sumber rujukan"
                value={studyDraft.sumber}
                onChange={(e) => setStudyDraft((d) => (d ? { ...d, sumber: e.target.value } : d))}
                className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setStudyDraft(null)}
                  className="cursor-pointer rounded-[3px] border border-[var(--border-hairline)] px-4 py-1.5 text-[13px]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="cursor-pointer rounded-[3px] bg-[var(--accent-emerald)] px-4 py-1.5 text-[13px] font-medium text-white"
                >
                  Simpan
                </button>
              </div>
            </form>
          ) : (
            <ul className="divide-y divide-[var(--border-divider)] border border-[var(--border-hairline)] bg-[var(--bg-elevated)]">
              {(snapshot.studyMaterials ?? []).map((m) => (
                <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 p-3.5">
                  <div>
                    <div className="font-mono text-[11px] text-[var(--text-secondary)]">
                      {m.kode} · {m.kategori} · {m.statusPublikasi}
                    </div>
                    <div className="font-serif text-[17px] text-[var(--text-primary)]">{m.judul}</div>
                  </div>
                  <div className="flex gap-3 font-mono text-[12px]">
                    <button
                      type="button"
                      onClick={() => setStudyDraft(m)}
                      className="cursor-pointer text-[var(--accent-emerald)] hover:underline"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteStudyMaterial(m.id)}
                      className="cursor-pointer text-[var(--status-redacted-fg)] hover:underline"
                    >
                      Hapus
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* TAB: TAMPILAN (CMS) */}
      {activeTab === 'cms' && (
        <div className="mt-5 space-y-5">
          <div className="flex flex-wrap gap-4 border-b border-[var(--border-divider)]">
            {(
              [
                ['identitas', 'Identitas & Footer'],
                ['beranda', 'Beranda'],
                ['visual', 'Foto & Banner'],
                ['tema', 'Warna & Font Tema'],
                ['halaman', 'Halaman Publik'],
                ['tentang', 'Tentang'],
                ['preset', 'Preset Lensa'],
              ] as [CmsSection | 'tema', string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setCmsSection(key)}
                className={`cursor-pointer border-b-2 pb-2 text-[12.5px] whitespace-nowrap ${
                  cmsSection === key
                    ? 'border-[var(--accent-emerald)] font-medium text-[var(--accent-emerald)]'
                    : 'border-transparent text-[var(--text-secondary)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {cmsSection !== 'preset' && (
            <form onSubmit={(e) => void handleSaveSettings(e)} className="max-w-4xl space-y-5">
              {cmsSection === 'identitas' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      placeholder="Nama situs"
                      value={settingsDraft.siteName}
                      onChange={(e) => setSettingsDraft((s) => ({ ...s, siteName: e.target.value }))}
                      className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13.5px]"
                    />
                    <input
                      type="text"
                      placeholder="Tagline situs"
                      value={settingsDraft.siteTagline}
                      onChange={(e) => setSettingsDraft((s) => ({ ...s, siteTagline: e.target.value }))}
                      className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13.5px]"
                    />
                  </div>

                  {/* Logo */}
                  <div className="flex flex-col gap-3 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3.5 sm:flex-row sm:items-center">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-[2px] border border-[var(--accent-brass)] bg-[var(--bg-canvas)] p-1">
                      {settingsDraft.siteLogoUrl ? (
                        <img
                          src={settingsDraft.siteLogoUrl}
                          alt={settingsDraft.siteLogoAlt || 'Logo'}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <span className="inline-flex h-full w-full items-center justify-center bg-[var(--accent-emerald)] font-serif text-base text-[#F4EFE3]">
                          JB
                        </span>
                      )}
                    </div>
                    <div className="flex-1 space-y-2">
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <input
                          type="url"
                          placeholder="URL Logo (https://...)"
                          value={settingsDraft.siteLogoUrl.startsWith('data:') ? '' : settingsDraft.siteLogoUrl}
                          onChange={(e) => setSettingsDraft((s) => ({ ...s, siteLogoUrl: e.target.value }))}
                          className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-[12.5px]"
                        />
                        <input
                          type="text"
                          placeholder="Alt Logo"
                          value={settingsDraft.siteLogoAlt}
                          onChange={(e) => setSettingsDraft((s) => ({ ...s, siteLogoAlt: e.target.value }))}
                          className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-[12.5px]"
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1 text-[11.5px]">
                          <ImagePlus className="h-3.5 w-3.5" />
                          <span>Unggah Logo</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => void handleSettingsImageUpload('siteLogoUrl', 512, 'Logo', e)}
                            className="hidden"
                          />
                        </label>
                        {settingsDraft.siteLogoUrl && (
                          <button
                            type="button"
                            onClick={() => setSettingsDraft((s) => ({ ...s, siteLogoUrl: '' }))}
                            className="cursor-pointer font-mono text-[11px] text-[var(--status-redacted-fg)]"
                          >
                            Reset Logo
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Footer */}
                  <textarea
                    rows={2}
                    placeholder="Deskripsi singkat footer"
                    value={settingsDraft.aboutText}
                    onChange={(e) => setSettingsDraft((s) => ({ ...s, aboutText: e.target.value }))}
                    className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]"
                  />
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      placeholder="Hak cipta footer"
                      value={settingsDraft.footerNote}
                      onChange={(e) => setSettingsDraft((s) => ({ ...s, footerNote: e.target.value }))}
                      className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]"
                    />
                    <input
                      type="text"
                      placeholder="Kredit footer"
                      value={settingsDraft.footerCredit}
                      onChange={(e) => setSettingsDraft((s) => ({ ...s, footerCredit: e.target.value }))}
                      className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder="Kontak redaksi"
                    value={settingsDraft.contactInfo}
                    onChange={(e) => setSettingsDraft((s) => ({ ...s, contactInfo: e.target.value }))}
                    className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]"
                  />
                  <div className="flex flex-wrap gap-5 pt-1 text-[12.5px]">
                    <label className="flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={settingsDraft.enableAiLensTab}
                        onChange={(e) =>
                          setSettingsDraft((s) => ({ ...s, enableAiLensTab: e.target.checked }))
                        }
                      />
                      <span>Menu Lensa Waktu</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={settingsDraft.enableLabTab}
                        onChange={(e) =>
                          setSettingsDraft((s) => ({ ...s, enableLabTab: e.target.checked }))
                        }
                      />
                      <span>Menu Ruang Kajian</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={settingsDraft.enableDonationTab}
                        onChange={(e) =>
                          setSettingsDraft((s) => ({ ...s, enableDonationTab: e.target.checked }))
                        }
                      />
                      <span>Menu Kontribusi</span>
                    </label>
                  </div>
                </div>
              )}

              {cmsSection === 'beranda' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <input type="text" placeholder="Label Hero" value={settingsDraft.heroLabel} onChange={(e) => setSettingsDraft((s) => ({ ...s, heroLabel: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    <input type="text" placeholder="Judul Hero" value={settingsDraft.heroTitle} onChange={(e) => setSettingsDraft((s) => ({ ...s, heroTitle: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                  </div>
                  <textarea rows={2} placeholder="Subjudul Hero" value={settingsDraft.heroSubtitle} onChange={(e) => setSettingsDraft((s) => ({ ...s, heroSubtitle: e.target.value }))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <input type="text" placeholder="Tombol Utama Hero" value={settingsDraft.heroCtaPrimary} onChange={(e) => setSettingsDraft((s) => ({ ...s, heroCtaPrimary: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    <input type="text" placeholder="Tautan Kedua Hero" value={settingsDraft.heroCtaSecondary} onChange={(e) => setSettingsDraft((s) => ({ ...s, heroCtaSecondary: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    <input type="text" placeholder="Label Pilihan Indeks" value={settingsDraft.homeFeaturedLabel} onChange={(e) => setSettingsDraft((s) => ({ ...s, homeFeaturedLabel: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    <input type="text" placeholder="Judul Pilihan Indeks" value={settingsDraft.homeFeaturedTitle} onChange={(e) => setSettingsDraft((s) => ({ ...s, homeFeaturedTitle: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    <input type="text" placeholder="Label Kategori" value={settingsDraft.homeCategoriesLabel} onChange={(e) => setSettingsDraft((s) => ({ ...s, homeCategoriesLabel: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    <input type="text" placeholder="Judul Kategori" value={settingsDraft.homeCategoriesTitle} onChange={(e) => setSettingsDraft((s) => ({ ...s, homeCategoriesTitle: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                  </div>
                  <textarea rows={2} placeholder="Deskripsi Kategori" value={settingsDraft.homeCategoriesDesc} onChange={(e) => setSettingsDraft((s) => ({ ...s, homeCategoriesDesc: e.target.value }))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <input type="text" placeholder="Judul Kartu Kajian" value={settingsDraft.homeLabTitle} onChange={(e) => setSettingsDraft((s) => ({ ...s, homeLabTitle: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    <input type="text" placeholder="Judul Kartu Lensa" value={settingsDraft.homeLensTitle} onChange={(e) => setSettingsDraft((s) => ({ ...s, homeLensTitle: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    <textarea rows={2} placeholder="Deskripsi Kartu Kajian" value={settingsDraft.homeLabDesc} onChange={(e) => setSettingsDraft((s) => ({ ...s, homeLabDesc: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    <textarea rows={2} placeholder="Deskripsi Kartu Lensa" value={settingsDraft.homeLensDesc} onChange={(e) => setSettingsDraft((s) => ({ ...s, homeLensDesc: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    <input type="text" placeholder="Label Kabar" value={settingsDraft.homeNewsLabel} onChange={(e) => setSettingsDraft((s) => ({ ...s, homeNewsLabel: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    <input type="text" placeholder="Judul Kabar" value={settingsDraft.homeNewsTitle} onChange={(e) => setSettingsDraft((s) => ({ ...s, homeNewsTitle: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    <input type="text" placeholder="Judul Dukungan" value={settingsDraft.homeSupportTitle} onChange={(e) => setSettingsDraft((s) => ({ ...s, homeSupportTitle: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    <input type="text" placeholder="Deskripsi Dukungan" value={settingsDraft.homeSupportDesc} onChange={(e) => setSettingsDraft((s) => ({ ...s, homeSupportDesc: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    <input type="text" placeholder="Label Banner Penutup" value={settingsDraft.closingBannerLabel} onChange={(e) => setSettingsDraft((s) => ({ ...s, closingBannerLabel: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    <input type="text" placeholder="Judul Banner Penutup" value={settingsDraft.closingBannerTitle} onChange={(e) => setSettingsDraft((s) => ({ ...s, closingBannerTitle: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                  </div>
                  <textarea rows={2} placeholder="Deskripsi Banner Penutup" value={settingsDraft.closingBannerDesc} onChange={(e) => setSettingsDraft((s) => ({ ...s, closingBannerDesc: e.target.value }))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                </div>
              )}

              {cmsSection === 'visual' && (
                <div className="space-y-5">
                  <div className="space-y-2.5 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3.5">
                    <div className="font-serif text-[16px]">Foto Utama Hero</div>
                    <img
                      src={settingsDraft.heroImageSrc || EDITORIAL_VISUALS.heroKaltim.src}
                      alt="Hero"
                      referrerPolicy="no-referrer"
                      className="h-32 w-full border border-[var(--border-hairline)] object-cover"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="url"
                        placeholder="URL Hero (https://...)"
                        value={settingsDraft.heroImageSrc.startsWith('data:') ? '' : settingsDraft.heroImageSrc}
                        onChange={(e) => setSettingsDraft((s) => ({ ...s, heroImageSrc: e.target.value }))}
                        className="min-w-[200px] flex-1 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-[12.5px]"
                      />
                      <label className="inline-flex cursor-pointer items-center gap-1 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-[11.5px]">
                        <ImagePlus className="h-3.5 w-3.5" /> Unggah
                        <input type="file" accept="image/*" onChange={(e) => void handleSettingsImageUpload('heroImageSrc', 1400, 'Foto hero', e)} className="hidden" />
                      </label>
                      {settingsDraft.heroImageSrc && (
                        <button type="button" onClick={() => setSettingsDraft((s) => ({ ...s, heroImageSrc: '' }))} className="cursor-pointer font-mono text-[11px] text-[var(--status-redacted-fg)]">
                          Reset
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input type="text" placeholder="Takarir hero" value={settingsDraft.heroImageCaption} onChange={(e) => setSettingsDraft((s) => ({ ...s, heroImageCaption: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-[12.5px]" />
                      <input type="text" placeholder="Kredit foto hero" value={settingsDraft.heroImageCredit} onChange={(e) => setSettingsDraft((s) => ({ ...s, heroImageCredit: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-[12.5px]" />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {BANNER_SLOTS.map((slot) => {
                      const val = String(settingsDraft[slot.field] ?? '');
                      return (
                        <div key={slot.field} className="space-y-2 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3">
                          <div className="font-serif text-[15px]">{slot.label}</div>
                          <img src={val || slot.defaultSrc} alt={slot.label} referrerPolicy="no-referrer" className="h-20 w-full border border-[var(--border-hairline)] object-cover" />
                          <div className="flex items-center gap-2">
                            <input type="url" placeholder="URL (https://...)" value={val.startsWith('data:') ? '' : val} onChange={(e) => setSettingsDraft((s) => ({ ...s, [slot.field]: e.target.value }))} className="min-w-0 flex-1 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-1 text-[12px]" />
                            <label className="inline-flex cursor-pointer items-center gap-1 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-1 text-[11px]">
                              <ImagePlus className="h-3 w-3" />
                              <input type="file" accept="image/*" onChange={(e) => void handleSettingsImageUpload(slot.field, 1400, slot.label, e)} className="hidden" />
                            </label>
                            {val && (
                              <button type="button" onClick={() => setSettingsDraft((s) => ({ ...s, [slot.field]: '' }))} className="cursor-pointer font-mono text-[10.5px] text-[var(--status-redacted-fg)]">
                                <RotateCcw className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {CATEGORY_IMAGE_SLOTS.map((slot) => {
                      const val = String(settingsDraft[slot.field] ?? '');
                      return (
                        <div key={slot.field} className="space-y-2 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3">
                          <div className="font-serif text-[14.5px]">{slot.label}</div>
                          <img src={val || slot.defaultSrc} alt={slot.label} referrerPolicy="no-referrer" className="h-20 w-full border border-[var(--border-hairline)] object-cover" />
                          <div className="flex items-center gap-1.5">
                            <input type="url" placeholder="URL https://..." value={val.startsWith('data:') ? '' : val} onChange={(e) => setSettingsDraft((s) => ({ ...s, [slot.field]: e.target.value }))} className="min-w-0 flex-1 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-1 text-[11.5px]" />
                            <label className="inline-flex cursor-pointer items-center rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-1">
                              <ImagePlus className="h-3 w-3" />
                              <input type="file" accept="image/*" onChange={(e) => void handleSettingsImageUpload(slot.field, 1080, slot.label, e)} className="hidden" />
                            </label>
                            {val && (
                              <button type="button" onClick={() => setSettingsDraft((s) => ({ ...s, [slot.field]: '' }))} className="cursor-pointer text-[var(--status-redacted-fg)]">
                                <RotateCcw className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {cmsSection === 'tema' && (
                <div className="space-y-6 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-6">
                  <div>
                    <h3 className="font-serif text-xl font-normal text-[var(--text-primary)]">Pengaturan Tema, Font &amp; Warna</h3>
                    <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                      Ubah tipografi dan skema warna utama situs secara langsung tanpa mengubah kode. Perubahan berlaku instan setelah disimpan.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <div className="space-y-2">
                      <label className="block font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                        Font Judul (Heading / Serif Klasik)
                      </label>
                      <select
                        value={settingsDraft.customFontDisplay || 'Newsreader'}
                        onChange={(e) => setSettingsDraft((s) => ({ ...s, customFontDisplay: e.target.value }))}
                        className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13.5px]"
                      >
                        <option value="Newsreader">Newsreader (Serif Klasik)</option>
                        <option value="Lora">Lora (Serif Buku)</option>
                        <option value="Playfair Display">Playfair Display (Serif Elegan)</option>
                        <option value="Merriweather">Merriweather (Serif Tebal)</option>
                        <option value="Cormorant Garamond">Cormorant Garamond (Serif Mewah)</option>
                      </select>
                    </div>

                    <div className="space-y-2">
                      <label className="block font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                        Font Paragraf &amp; Tombol (Sans-Serif)
                      </label>
                      <select
                        value={settingsDraft.customFontSans || 'IBM Plex Sans'}
                        onChange={(e) => setSettingsDraft((s) => ({ ...s, customFontSans: e.target.value }))}
                        className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13.5px]"
                      >
                        <option value="IBM Plex Sans">IBM Plex Sans (Bersih &amp; Terbaca)</option>
                        <option value="Plus Jakarta Sans">Plus Jakarta Sans (Modern &amp; Geometris)</option>
                        <option value="Inter">Inter (Standar Antarmuka)</option>
                        <option value="Manrope">Manrope (Proporsional Halus)</option>
                        <option value="Public Sans">Public Sans (Institusional Resmi)</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-5 border-t border-[var(--border-divider)] pt-5 sm:grid-cols-2">
                    <div className="space-y-2">
                      <label className="block font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                        Warna Utama (Primary / Tombol Light Mode)
                      </label>
                      <div className="flex items-center gap-3">
                        <input
                          type="color"
                          value={settingsDraft.customPrimaryColorLight || '#16483C'}
                          onChange={(e) => setSettingsDraft((s) => ({ ...s, customPrimaryColorLight: e.target.value }))}
                          className="h-10 w-16 cursor-pointer rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-1"
                        />
                        <input
                          type="text"
                          value={settingsDraft.customPrimaryColorLight || '#16483C'}
                          onChange={(e) => setSettingsDraft((s) => ({ ...s, customPrimaryColorLight: e.target.value }))}
                          className="flex-1 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-[13px]"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="block font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                        Warna Utama (Primary / Tombol Dark Mode)
                      </label>
                      <div className="flex items-center gap-3">
                        <input
                          type="color"
                          value={settingsDraft.customPrimaryColorDark || '#67BEA6'}
                          onChange={(e) => setSettingsDraft((s) => ({ ...s, customPrimaryColorDark: e.target.value }))}
                          className="h-10 w-16 cursor-pointer rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-1"
                        />
                        <input
                          type="text"
                          value={settingsDraft.customPrimaryColorDark || '#67BEA6'}
                          onChange={(e) => setSettingsDraft((s) => ({ ...s, customPrimaryColorDark: e.target.value }))}
                          className="flex-1 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-[13px]"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-5 border-t border-[var(--border-divider)] pt-5 sm:grid-cols-2">
                    <div className="space-y-2">
                      <label className="block font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                        Warna Latar Kanvas (Mode Terang)
                      </label>
                      <div className="flex items-center gap-3">
                        <input
                          type="color"
                          value={settingsDraft.customCanvasLight || '#F4EFE3'}
                          onChange={(e) => setSettingsDraft((s) => ({ ...s, customCanvasLight: e.target.value }))}
                          className="h-10 w-16 cursor-pointer rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-1"
                        />
                        <input
                          type="text"
                          value={settingsDraft.customCanvasLight || '#F4EFE3'}
                          onChange={(e) => setSettingsDraft((s) => ({ ...s, customCanvasLight: e.target.value }))}
                          className="flex-1 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-[13px]"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="block font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                        Warna Latar Kanvas (Mode Gelap)
                      </label>
                      <div className="flex items-center gap-3">
                        <input
                          type="color"
                          value={settingsDraft.customCanvasDark || '#0E1311'}
                          onChange={(e) => setSettingsDraft((s) => ({ ...s, customCanvasDark: e.target.value }))}
                          className="h-10 w-16 cursor-pointer rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-1"
                        />
                        <input
                          type="text"
                          value={settingsDraft.customCanvasDark || '#0E1311'}
                          onChange={(e) => setSettingsDraft((s) => ({ ...s, customCanvasDark: e.target.value }))}
                          className="flex-1 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-[13px]"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {cmsSection === 'halaman' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <input type="text" placeholder="Label Indeks" value={settingsDraft.indexPageLabel} onChange={(e) => setSettingsDraft((s) => ({ ...s, indexPageLabel: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    <input type="text" placeholder="Judul Indeks" value={settingsDraft.indexPageTitle} onChange={(e) => setSettingsDraft((s) => ({ ...s, indexPageTitle: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    <input type="text" placeholder="Label Kabar" value={settingsDraft.newsPageLabel} onChange={(e) => setSettingsDraft((s) => ({ ...s, newsPageLabel: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    <input type="text" placeholder="Judul Kabar" value={settingsDraft.newsPageTitle} onChange={(e) => setSettingsDraft((s) => ({ ...s, newsPageTitle: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    <input type="text" placeholder="Label Ruang Kajian" value={settingsDraft.labPageLabel} onChange={(e) => setSettingsDraft((s) => ({ ...s, labPageLabel: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    <input type="text" placeholder="Judul Ruang Kajian" value={settingsDraft.labPageTitle} onChange={(e) => setSettingsDraft((s) => ({ ...s, labPageTitle: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                  </div>
                  <textarea rows={2} placeholder="Deskripsi Ruang Kajian" value={settingsDraft.labPageDesc} onChange={(e) => setSettingsDraft((s) => ({ ...s, labPageDesc: e.target.value }))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <input type="text" placeholder="Label Lensa Waktu" value={settingsDraft.aiLensLabel} onChange={(e) => setSettingsDraft((s) => ({ ...s, aiLensLabel: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    <input type="text" placeholder="Judul Lensa Waktu" value={settingsDraft.aiLensTitle} onChange={(e) => setSettingsDraft((s) => ({ ...s, aiLensTitle: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                  </div>
                  <textarea rows={2} placeholder="Deskripsi Lensa Waktu" value={settingsDraft.aiLensDesc} onChange={(e) => setSettingsDraft((s) => ({ ...s, aiLensDesc: e.target.value }))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <input type="text" placeholder="Label Portal Aduan" value={settingsDraft.reportPageLabel} onChange={(e) => setSettingsDraft((s) => ({ ...s, reportPageLabel: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    <input type="text" placeholder="Judul Portal Aduan" value={settingsDraft.reportPageTitle} onChange={(e) => setSettingsDraft((s) => ({ ...s, reportPageTitle: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                  </div>
                  <textarea rows={2} placeholder="Pengantar Portal Aduan" value={settingsDraft.reportIntroText} onChange={(e) => setSettingsDraft((s) => ({ ...s, reportIntroText: e.target.value }))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <input type="text" placeholder="Label Kontribusi" value={settingsDraft.donationPageLabel} onChange={(e) => setSettingsDraft((s) => ({ ...s, donationPageLabel: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    <input type="text" placeholder="Judul Kontribusi" value={settingsDraft.donationTitle} onChange={(e) => setSettingsDraft((s) => ({ ...s, donationTitle: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                  </div>
                  <textarea rows={2} placeholder="Deskripsi Kontribusi" value={settingsDraft.donationDescription} onChange={(e) => setSettingsDraft((s) => ({ ...s, donationDescription: e.target.value }))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    <input type="text" placeholder="Fokus kontribusi" value={settingsDraft.donationBankName} onChange={(e) => setSettingsDraft((s) => ({ ...s, donationBankName: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    <input type="text" placeholder="Email/Kontak arsip" value={settingsDraft.donationAccountNumber} onChange={(e) => setSettingsDraft((s) => ({ ...s, donationAccountNumber: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    <input type="text" placeholder="Kurator" value={settingsDraft.donationAccountHolder} onChange={(e) => setSettingsDraft((s) => ({ ...s, donationAccountHolder: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                  </div>
                  <textarea rows={2} placeholder="Catatan kurasi" value={settingsDraft.donationContactNote} onChange={(e) => setSettingsDraft((s) => ({ ...s, donationContactNote: e.target.value }))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                </div>
              )}

              {cmsSection === 'tentang' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <input type="text" placeholder="Label Tentang" value={settingsDraft.aboutPageLabel} onChange={(e) => setSettingsDraft((s) => ({ ...s, aboutPageLabel: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    <input type="text" placeholder="Judul Tentang" value={settingsDraft.aboutPageTitle} onChange={(e) => setSettingsDraft((s) => ({ ...s, aboutPageTitle: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                  </div>
                  <textarea rows={2} placeholder="Pembuka Tentang" value={settingsDraft.aboutPageLead} onChange={(e) => setSettingsDraft((s) => ({ ...s, aboutPageLead: e.target.value }))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                  <input type="text" placeholder="Judul Fungsi" value={settingsDraft.aboutPurposeTitle} onChange={(e) => setSettingsDraft((s) => ({ ...s, aboutPurposeTitle: e.target.value }))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                  <textarea rows={2} placeholder="Paragraf 1" value={settingsDraft.aboutPurposeP1} onChange={(e) => setSettingsDraft((s) => ({ ...s, aboutPurposeP1: e.target.value }))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                  <textarea rows={2} placeholder="Paragraf 2" value={settingsDraft.aboutPurposeP2} onChange={(e) => setSettingsDraft((s) => ({ ...s, aboutPurposeP2: e.target.value }))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <input type="text" placeholder="Judul Fitur" value={settingsDraft.aboutFeaturesTitle} onChange={(e) => setSettingsDraft((s) => ({ ...s, aboutFeaturesTitle: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    <input type="text" placeholder="Judul Partisipasi" value={settingsDraft.aboutParticipationTitle} onChange={(e) => setSettingsDraft((s) => ({ ...s, aboutParticipationTitle: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    <input type="text" placeholder="Kartu Aduan" value={settingsDraft.aboutAduanCardTitle} onChange={(e) => setSettingsDraft((s) => ({ ...s, aboutAduanCardTitle: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    <input type="text" placeholder="Kartu Kontribusi" value={settingsDraft.aboutDonasiCardTitle} onChange={(e) => setSettingsDraft((s) => ({ ...s, aboutDonasiCardTitle: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    <textarea rows={2} placeholder="Deskripsi Aduan" value={settingsDraft.aboutAduanCardDesc} onChange={(e) => setSettingsDraft((s) => ({ ...s, aboutAduanCardDesc: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                    <textarea rows={2} placeholder="Deskripsi Kontribusi" value={settingsDraft.aboutDonasiCardDesc} onChange={(e) => setSettingsDraft((s) => ({ ...s, aboutDonasiCardDesc: e.target.value }))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px]" />
                  </div>
                </div>
              )}

              <button
                type="submit"
                className="cursor-pointer rounded-[3px] bg-[var(--accent-emerald)] px-5 py-2 text-[13.5px] font-medium text-white"
              >
                Simpan Tampilan
              </button>
            </form>
          )}

          {cmsSection === 'preset' && (
            <div className="max-w-3xl space-y-3">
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
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] bg-[var(--accent-emerald)] px-3.5 py-2 text-[12.5px] font-medium text-white"
                >
                  <Plus className="h-3.5 w-3.5" /> Tambah Preset
                </button>
              )}

              {presetDraft ? (
                <form
                  onSubmit={(e) => void handleSavePreset(e)}
                  className="space-y-3 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-4"
                >
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <input type="text" required placeholder="Nama preset" value={presetDraft.nama} onChange={(e) => setPresetDraft((p) => (p ? { ...p, nama: e.target.value } : p))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-[13px]" />
                    <input type="text" placeholder="Label era" value={presetDraft.eraLabel} onChange={(e) => setPresetDraft((p) => (p ? { ...p, eraLabel: e.target.value } : p))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-[13px]" />
                    <select value={presetDraft.family} onChange={(e) => setPresetDraft((p) => (p ? { ...p, family: e.target.value as AiStyleFamily } : p))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-[13px]">
                      <option value="foto_jadul">Foto Jadul</option>
                      <option value="karikatur_editorial">Ilustrasi Editorial</option>
                    </select>
                    <select value={presetDraft.toneFilter} onChange={(e) => setPresetDraft((p) => (p ? { ...p, toneFilter: e.target.value as AiPreset['toneFilter'] } : p))} className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-[13px]">
                      {TONE_FILTERS.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  <textarea rows={2} placeholder="Deskripsi" value={presetDraft.deskripsi} onChange={(e) => setPresetDraft((p) => (p ? { ...p, deskripsi: e.target.value } : p))} className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-[13px]" />
                  <label className="flex items-center gap-2 text-[12.5px]">
                    <input type="checkbox" checked={presetDraft.aktif} onChange={(e) => setPresetDraft((p) => (p ? { ...p, aktif: e.target.checked } : p))} />
                    <span>Aktif</span>
                  </label>
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => setPresetDraft(null)} className="cursor-pointer rounded-[3px] border border-[var(--border-hairline)] px-3 py-1.5 text-[12.5px]">Batal</button>
                    <button type="submit" className="cursor-pointer rounded-[3px] bg-[var(--accent-emerald)] px-3.5 py-1.5 text-[12.5px] text-white">Simpan</button>
                  </div>
                </form>
              ) : (
                <ul className="divide-y divide-[var(--border-divider)] border border-[var(--border-hairline)] bg-[var(--bg-elevated)]">
                  {(snapshot.aiPresets ?? []).map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-3 p-3 text-[13px]">
                      <div>
                        <span className="font-medium text-[var(--text-primary)]">{p.nama}</span>
                        <span className="ml-2 font-mono text-[11px] text-[var(--text-secondary)]">
                          {p.toneFilter} · {p.aktif ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </div>
                      <div className="flex gap-3 font-mono text-[12px]">
                        <button type="button" onClick={() => setPresetDraft(p)} className="cursor-pointer text-[var(--accent-emerald)]">Edit</button>
                        <button type="button" onClick={() => void handleDeletePreset(p.id)} className="cursor-pointer text-[var(--status-redacted-fg)]">Hapus</button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB: INTEGRASI (DRIVE, GMAIL, SUPABASE, CADANGAN) */}
      {activeTab === 'sync' && (
        <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
          {/* Google Drive & Gmail Auto-Sync */}
          <form
            onSubmit={(e) => void handleSaveWorkspaceConfig(e)}
            className="space-y-4 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-serif text-xl text-[var(--text-primary)]">
                Google Drive &amp; Gmail
              </h2>
              {workspaceToken && (
                <button
                  type="button"
                  onClick={() => {
                    clearWorkspaceToken();
                    setWorkspaceToken(null);
                    setWorkspaceEmail(null);
                  }}
                  className="cursor-pointer font-mono text-[11px] text-[var(--status-redacted-fg)]"
                >
                  Putus Sesi
                </button>
              )}
            </div>

            <div>
              <label className="block font-mono text-[10.5px] uppercase text-[var(--text-secondary)]">
                Tautan atau ID Folder Google Drive
              </label>
              <input
                type="text"
                placeholder="https://drive.google.com/drive/folders/..."
                value={workspaceConfig.driveFolderInput}
                onChange={(e) => {
                  const val = e.target.value;
                  setWorkspaceConfig((c) => ({
                    ...c,
                    driveFolderInput: val,
                    driveFolderId: extractDriveFolderId(val),
                  }));
                }}
                className="mt-1 w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px]"
              />
              {workspaceConfig.driveFolderId && (
                <div className="mt-1 font-mono text-[10.5px] text-[var(--accent-emerald)]">
                  ID Folder: {workspaceConfig.driveFolderId}
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={workspaceBusy}
                onClick={() => void handleVerifyFolder()}
                className="cursor-pointer rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 font-mono text-[11px]"
              >
                Uji Folder
              </button>
              <button
                type="button"
                disabled={workspaceBusy}
                onClick={() => void handleCreateDriveFolder()}
                className="inline-flex cursor-pointer items-center gap-1 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 font-mono text-[11px]"
              >
                <FolderPlus className="h-3.5 w-3.5" /> Buat Folder Baru
              </button>
            </div>
            {folderCheckMsg && (
              <p className="font-mono text-[11px] text-[var(--text-secondary)]">{folderCheckMsg}</p>
            )}

            <div>
              <label className="block font-mono text-[10.5px] uppercase text-[var(--text-secondary)]">
                Email Admin Penerima Berkas
              </label>
              <input
                type="email"
                required
                value={workspaceConfig.adminEmail}
                onChange={(e) =>
                  setWorkspaceConfig((c) => ({ ...c, adminEmail: e.target.value }))
                }
                className="mt-1 w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px]"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-[12.5px]">
              <input
                type="checkbox"
                checked={workspaceConfig.autoSyncEnabled}
                onChange={(e) =>
                  setWorkspaceConfig((c) => ({ ...c, autoSyncEnabled: e.target.checked }))
                }
              />
              <span>Auto-simpan Drive &amp; kirim email saat terhubung</span>
            </label>

            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="submit"
                disabled={workspaceBusy}
                className="cursor-pointer rounded-[3px] bg-[var(--accent-emerald)] px-4 py-2 text-[12.5px] font-medium text-white"
              >
                Simpan Konfigurasi
              </button>
              <button
                type="button"
                disabled={workspaceBusy}
                onClick={() => setPendingConfirmAction({ type: 'connect' })}
                className="inline-flex cursor-pointer items-center gap-2 rounded-[3px] border border-[var(--border-hairline)] bg-white px-3.5 py-2 text-[12.5px] font-medium text-[#1F1F1F]"
              >
                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                </svg>
                <span>{workspaceToken ? `Terhubung (${workspaceEmail ?? 'Google'})` : 'Hubungkan Google Workspace'}</span>
              </button>
            </div>
          </form>

          {/* Supabase & JSON Backup */}
          <div className="space-y-4 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-5">
            <h2 className="font-serif text-xl text-[var(--text-primary)]">
              Supabase &amp; Cadangan
            </h2>
            <div className="font-mono text-[11px] text-[var(--text-secondary)]">
              Supabase: {isSupabaseConfigured ? getSupabaseProjectRef() : 'Belum dikonfigurasi'} · Wilayah Kaltim: {KALTIM_REGENCIES.length}
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-[12.5px]">
              <input
                type="checkbox"
                checked={autoPushOnSave}
                onChange={(e) => setAutoPushOnSave(e.target.checked)}
              />
              <span>Sinkron otomatis ke Supabase saat menyimpan</span>
            </label>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handlePullFromCloud()}
                disabled={syncBusy}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] border border-[var(--border-hairline)] px-3 py-1.5 text-[12px]"
              >
                <CloudDownload className="h-3.5 w-3.5" /> Tarik Supabase
              </button>
              <button
                type="button"
                onClick={() => void handlePushToCloud()}
                disabled={syncBusy}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] bg-[var(--accent-emerald)] px-3 py-1.5 text-[12px] text-white"
              >
                <CloudUpload className="h-3.5 w-3.5" /> Kirim Semua
              </button>
            </div>
            {syncStatusMsg && (
              <p className="font-mono text-[11px] text-[var(--status-ditetapkan-fg)]">{syncStatusMsg}</p>
            )}
            {syncError && (
              <p className="font-mono text-[11px] text-[var(--status-redacted-fg)]">{syncError}</p>
            )}

            <div className="flex flex-wrap gap-2 border-t border-[var(--border-divider)] pt-3">
              <button
                type="button"
                onClick={() => {
                  downloadJson('jejak-benua-publik.json', buildPublicSafeSnapshot(snapshot));
                  notify('JSON publik diunduh.');
                }}
                className="inline-flex cursor-pointer items-center gap-1 rounded-[3px] border border-[var(--border-hairline)] px-3 py-1.5 text-[12px]"
              >
                <Download className="h-3.5 w-3.5" /> JSON Publik
              </button>
              <button
                type="button"
                onClick={() => downloadJson('jejak-benua-penuh.json', snapshot)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-[3px] border border-[var(--border-hairline)] px-3 py-1.5 text-[12px]"
              >
                <Download className="h-3.5 w-3.5" /> JSON Penuh
              </button>
              <label className="inline-flex cursor-pointer items-center gap-1 rounded-[3px] border border-[var(--border-hairline)] px-3 py-1.5 text-[12px]">
                <Upload className="h-3.5 w-3.5" /> Impor JSON
                <input type="file" accept="application/json" onChange={(e) => void handleImportJson(e)} className="hidden" />
              </label>
            </div>
            {importError && (
              <p className="font-mono text-[11px] text-[var(--status-redacted-fg)]">{importError}</p>
            )}

            <div className="flex items-center justify-between border-t border-[var(--border-divider)] pt-3">
              <button
                type="button"
                onClick={() => void onResetAll()}
                className="cursor-pointer font-mono text-[11px] text-[var(--status-redacted-fg)] underline"
              >
                Reset IndexedDB Lokal
              </button>
              <button
                type="button"
                onClick={async () => {
                  const ok = await copyTextToClipboard(SUPABASE_SQL_SCHEMA_SNIPPET);
                  if (ok) {
                    setRulesCopied(true);
                    setTimeout(() => setRulesCopied(false), 1800);
                  }
                }}
                className="inline-flex cursor-pointer items-center gap-1 font-mono text-[11px] text-[var(--accent-emerald)]"
              >
                {rulesCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{rulesCopied ? 'Ringkasan Disalin' : 'Ringkasan SQL RLS'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Confirmation Modal for Google Drive & Gmail Operations */}
      {pendingConfirmAction && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-6 shadow-lg">
            <h3 className="font-serif text-xl text-[var(--text-primary)]">
              Konfirmasi Google Drive &amp; Gmail
            </h3>
            <p className="mt-2 text-[13px] leading-relaxed text-[var(--text-secondary)]">
              {pendingConfirmAction.type === 'connect'
                ? 'Aplikasi akan meminta izin Google Drive dan Gmail (token disimpan hanya di memori sementara) untuk mengunggah berkas Word kontribusi ke folder Anda dan mengirim salinan ke email admin.'
                : pendingConfirmAction.type === 'sync_single'
                  ? `Kirim "${pendingConfirmAction.record.judulInformasi}" ke folder Google Drive terpilih dan email ${workspaceConfig.adminEmail}?`
                  : `Proses semua kontribusi yang tertunda ke Google Drive dan email ${workspaceConfig.adminEmail}?`}
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setPendingConfirmAction(null)}
                className="cursor-pointer rounded-[3px] border border-[var(--border-hairline)] px-4 py-2 text-[13px]"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => void executeWorkspaceAction()}
                className="cursor-pointer rounded-[3px] bg-[var(--accent-emerald)] px-4 py-2 text-[13px] font-medium text-white"
              >
                Lanjutkan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Visual CMS Editor Modal */}
      {cmsEditorOpen && (
        <VisualCmsEditor
          initialPost={editingCmsPost}
          currentUserEmail={currentUser?.email || 'admin@jejakbenua.local'}
          isOpen={cmsEditorOpen}
          onClose={() => {
            setCmsEditorOpen(false);
            setEditingCmsPost(null);
            void loadModerationAndStats();
          }}
          onPostSaved={(saved) => {
            void loadModerationAndStats();
            if (saved.status === 'published') {
              const asArticle: NewsArticle = {
                id: saved.id,
                judul: saved.title,
                kategori: (saved.category as NewsCategory) || 'Catatan Arsip',
                ringkasan: saved.excerpt,
                isi: saved.blocks
                  .filter((b) => b.type === 'text')
                  .map((b) => b.content)
                  .join('\n\n'),
                tanggal: saved.publishedAt?.slice(0, 10) || new Date().toISOString().slice(0, 10),
                kabKota: '',
                relatedHeritageId: '',
                sumberDokumen: saved.authorName ? `Kontributor: ${saved.authorName}` : SOURCE_DOC_2020,
                coverImageUrl: saved.featuredImage || '',
                statusPublikasi: 'Publikasi',
                updatedAt: saved.updatedAt,
              };
              const exists = snapshot.articles.some((a) => a.id === saved.id);
              const nextArticles = exists
                ? snapshot.articles.map((a) => (a.id === saved.id ? asArticle : a))
                : [asArticle, ...snapshot.articles];
              void onCommit({ ...snapshot, articles: nextArticles });
            }
          }}
        />
      )}
    </div>
  );
}
