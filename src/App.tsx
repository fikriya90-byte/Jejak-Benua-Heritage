/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw, Sparkles } from 'lucide-react';
import { AcousticModule } from './components/AcousticModule';
import { AuthGate } from './components/AuthGate';
import { EpigraphyModule } from './components/EpigraphyModule';
import { GridForensicModule } from './components/GridForensicModule';
import { KarstModule } from './components/KarstModule';
import { Navbar } from './components/Navbar';
import { PrintSheetView } from './components/PrintSheetView';
import { QrModal } from './components/QrModal';
import { StructureModule } from './components/StructureModule';
import { VisualCmsEditor } from './components/VisualCmsEditor';
import { ACOUSTIC_CHALLENGE_SAMPLES } from './data/acousticData';
import { EPI_ANNOTATIONS } from './data/epigraphyData';
import { FORENSIC_CARDS, GRID_CELLS } from './data/gridForensicData';
import { KARST_SCENARIOS } from './data/karstData';
import { createSeedSnapshot } from './data/seedData';
import { PATHOLOGY_CASES } from './data/structureData';
import { buildCanonicalAppUrl } from './lib/qrGenerator';
import {
  loadAudienceMode,
  loadLanguage,
  loadProgress,
  loadThemeMode,
  saveLanguage,
  saveProgress,
  saveThemeMode,
} from './lib/storage';
import { AppUser, isSupabaseConfigured, supabase, toAppUser } from './lib/supabase';
import { AboutPage } from './pages/AboutPage';
import { AdminPanel } from './pages/AdminPanel';
import { AduanPage } from './pages/AduanPage';
import { AiLensStudio } from './pages/AiLensStudio';
import { DonasiPage } from './pages/DonasiPage';
import { ExploreMapPage } from './pages/ExploreMapPage';
import { HomeDashboard } from './pages/HomeDashboard';
import { LabHub } from './pages/LabHub';
import { NewsPage } from './pages/NewsPage';
import { SiteDetailPage } from './pages/SiteDetailPage';
import { recordPageView } from './services/cmsService';
import {
  checkIsAdminUser,
  fetchPublicCloudSnapshot,
  signOutSupabase,
} from './services/supabaseSync';
import { syncService } from './services/syncService';
import { setWorkspaceTokenFromSession } from './services/workspaceService';
import { CmsPost } from './types/cms';
import { DatasetBundle, UserProgress } from './types/heritage';
import {
  Language,
  NewsArticle,
  NewsCategory,
  StrataRoute,
  StrataStoreSnapshot,
  ThemeMode,
} from './types/strata';

function buildDefaultLabBundle(): DatasetBundle {
  return {
    schemaVersion: '3.0.0',
    exportedAt: new Date().toISOString(),
    notice:
      'Parameter simulasi edukatif Ruang Kajian Jejak Benua Heritage. Bebas koordinat GPS presisi tinggi dan bukan hasil uji sensor lapangan asli.',
    karstScenarios: KARST_SCENARIOS,
    gridCells: GRID_CELLS,
    forensicCards: FORENSIC_CARDS,
    woodSamplesChallenge: ACOUSTIC_CHALLENGE_SAMPLES,
    pathologyCases: PATHOLOGY_CASES,
    epiAnnotations: EPI_ANNOTATIONS,
  };
}

function parseHash(): StrataRoute {
  let raw = window.location.hash || '#/';
  if (!window.location.hash || window.location.hash === '#/' || window.location.hash === '#') {
    const saved = localStorage.getItem('jb_active_route');
    if (saved && saved !== '#/' && saved !== '#') {
      raw = saved;
      window.location.hash = saved;
    }
  }
  const [pathPart, queryPart] = raw.replace(/^#/, '').split('?');
  const params = new URLSearchParams(queryPart || '');
  const cleanPath = (pathPart || '/').replace(/\/+$/, '') || '/';

  if (cleanPath === '/indeks' || cleanPath === '/jelajah') {
    return {
      page: 'index',
      initialRegency: params.get('kab') || '',
      initialForm: params.get('bentuk') || '',
      initialQuery: params.get('q') || '',
    };
  }
  if (cleanPath.startsWith('/cagar/')) {
    return {
      page: 'detail',
      id: decodeURIComponent(cleanPath.slice('/cagar/'.length)),
    };
  }
  if (cleanPath === '/kabar') {
    return { page: 'news' };
  }
  if (cleanPath.startsWith('/kabar/')) {
    return {
      page: 'news',
      articleId: decodeURIComponent(cleanPath.slice('/kabar/'.length)),
    };
  }
  if (cleanPath === '/lensa-waktu' || cleanPath === '/lensa-ai') {
    return {
      page: 'ai-lens',
      siteId: params.get('site') || undefined,
    };
  }
  if (cleanPath === '/ruang-kajian' || cleanPath === '/lab') {
    return { page: 'lab' };
  }
  if (
    cleanPath === '/ruang-kajian/karst' ||
    cleanPath === '/lab/karst' ||
    cleanPath === '/modul/karst'
  ) {
    return { page: 'lab', labId: 'karst' };
  }
  if (
    cleanPath === '/ruang-kajian/forensik' ||
    cleanPath === '/lab/forensik' ||
    cleanPath === '/modul/grid-forensik'
  ) {
    return { page: 'lab', labId: 'forensik' };
  }
  if (
    cleanPath === '/ruang-kajian/akustik' ||
    cleanPath === '/lab/akustik' ||
    cleanPath === '/modul/akustik'
  ) {
    return { page: 'lab', labId: 'akustik' };
  }
  if (
    cleanPath === '/ruang-kajian/struktur' ||
    cleanPath === '/lab/struktur' ||
    cleanPath === '/modul/struktur'
  ) {
    return { page: 'lab', labId: 'struktur' };
  }
  if (
    cleanPath === '/ruang-kajian/epigrafi' ||
    cleanPath === '/lab/epigrafi' ||
    cleanPath === '/modul/epigrafi'
  ) {
    return { page: 'lab', labId: 'epigrafi' };
  }
  if (cleanPath.startsWith('/kartu/')) {
    const cardCode = decodeURIComponent(cleanPath.slice('/kartu/'.length));
    return { page: 'lab', labId: 'forensik', cardCode };
  }
  if (cleanPath === '/aduan') {
    return { page: 'aduan' };
  }
  if (cleanPath === '/kontribusi' || cleanPath === '/donasi') {
    return { page: 'donasi' };
  }
  if (cleanPath === '/masuk') {
    const redirect = params.get('redirect') || undefined;
    return { page: 'auth', mode: 'login', redirect };
  }
  if (cleanPath === '/daftar') {
    const redirect = params.get('redirect') || undefined;
    return { page: 'auth', mode: 'register', redirect };
  }
  if (cleanPath === '/lupa-password') {
    return { page: 'auth', mode: 'forgot' };
  }
  if (cleanPath === '/tentang') {
    return { page: 'about' };
  }
  if (cleanPath === '/admin') {
    return { page: 'admin' };
  }
  if (cleanPath === '/cetak') {
    return { page: 'print' };
  }
  return { page: 'home' };
}

export default function App() {
  const [lang, setLang] = useState<Language>(() => loadLanguage());
  const [theme, setTheme] = useState<ThemeMode>(() => loadThemeMode());
  const [progress, setProgress] = useState<UserProgress>(() => loadProgress());
  const [route, setRoute] = useState<StrataRoute>(() => parseHash());

  const [snapshot, setSnapshot] = useState<StrataStoreSnapshot>(() => createSeedSnapshot());
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<AppUser | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [footerLogoError, setFooterLogoError] = useState(false);
  const [cmsEditorOpen, setCmsEditorOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<CmsPost | null>(null);

  useEffect(() => {
    setFooterLogoError(false);
  }, [snapshot.settings.siteLogoUrl]);

  useEffect(() => {
    const name = snapshot.settings.siteName || 'Jejak Benua Heritage';
    const tag = snapshot.settings.siteTagline || 'Arsip Cagar Budaya • Kalimantan Timur';
    document.title = `${name} — ${tag}`;
  }, [snapshot.settings.siteName, snapshot.settings.siteTagline]);

  const [qrModal, setQrModal] = useState<{
    open: boolean;
    title: string;
    url: string;
    subtitle?: string;
  }>({
    open: false,
    title: 'Jejak Benua Heritage',
    url: '#/',
  });

  const unifiedLabMode = loadAudienceMode();

  const activeBundle = useMemo(() => buildDefaultLabBundle(), []);

  const langRef = useRef(lang);
  langRef.current = lang;

  useEffect(() => {
    let active = true;
    let noticeTimer: number | undefined;
    void syncService.loadInitial().then(async (loaded) => {
      if (!active) return;
      setSnapshot(loaded);
      if (isSupabaseConfigured) {
        try {
          const cloud = await fetchPublicCloudSnapshot(loaded, false);
          if (active && cloud) {
            setSnapshot(cloud);
          }
        } catch {
          // Gunakan data lokal bila koneksi belum tersedia
        }
      }
    });

    const unsubscribe = syncService.subscribe((fresh, source) => {
      if (!active) return;
      setSnapshot(fresh);
      if (source === 'broadcast') {
        setSyncNotice(
          langRef.current === 'id'
            ? 'Data diperbarui otomatis dari tab Admin.'
            : 'Data updated from Admin tab.'
        );
        if (noticeTimer) window.clearTimeout(noticeTimer);
        noticeTimer = window.setTimeout(() => {
          if (active) setSyncNotice(null);
        }, 3200);
      }
    });

    return () => {
      active = false;
      if (noticeTimer) window.clearTimeout(noticeTimer);
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!supabase) {
      setAuthReady(true);
      return undefined;
    }

    let active = true;
    const applySession = async (session: { user?: Parameters<typeof toAppUser>[0]; provider_token?: string | null } | null) => {
      if (!active) return;
      const appUser = toAppUser(session?.user ?? null);
      setCurrentUser(appUser);
      if (session?.provider_token) {
        setWorkspaceTokenFromSession(session.provider_token, appUser?.email ?? null);
      }
      if (appUser) {
        const admin = await checkIsAdminUser(appUser, window.location.hash.startsWith('#/admin'));
        if (active) setIsAdmin(admin);
      } else {
        setIsAdmin(false);
      }
      if (active) setAuthReady(true);
    };

    void supabase.auth.getSession().then(({ data }) => {
      void applySession(data.session);
    });

    const { data: authSub } = supabase.auth.onAuthStateChange((_event, session) => {
      void applySession(session);
    });

    return () => {
      active = false;
      authSub.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (route.page !== 'admin') return;
    if (!currentUser || isAdmin) return;
    let active = true;
    void checkIsAdminUser(currentUser, true).then((admin) => {
      if (active) setIsAdmin(admin);
    });
    return () => {
      active = false;
    };
  }, [route.page, currentUser, isAdmin]);

  useEffect(() => {
    saveThemeMode(theme);
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const shouldDark = theme === 'dark' || (theme === 'auto' && mq.matches);
      document.documentElement.classList.toggle('dark', shouldDark);
      document.documentElement.dataset.themeMode = theme;
    };
    apply();
    if (theme === 'auto') {
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
    return undefined;
  }, [theme]);

  useEffect(() => {
    const s = snapshot.settings;
    const root = document.documentElement;
    if (s.customFontDisplay) {
      root.style.setProperty('--font-display', `"${s.customFontDisplay}", Georgia, serif`);
      root.style.setProperty('--font-serif', `"${s.customFontDisplay}", Georgia, serif`);
    }
    if (s.customFontSans) {
      root.style.setProperty('--font-sans', `"${s.customFontSans}", sans-serif`);
    }
    if (s.customPrimaryColorLight) {
      root.style.setProperty('--accent-emerald', s.customPrimaryColorLight);
      root.style.setProperty('--color-archive-accent', s.customPrimaryColorLight);
    }
    if (s.customPrimaryColorDark) {
      root.style.setProperty('--accent-emerald-dark', s.customPrimaryColorDark);
    }
    if (s.customCanvasLight) {
      root.style.setProperty('--bg-canvas-light', s.customCanvasLight);
    }
    if (s.customCanvasDark) {
      root.style.setProperty('--bg-canvas-dark', s.customCanvasDark);
    }
  }, [snapshot.settings]);

  useEffect(() => {
    document.documentElement.lang = lang;
    saveLanguage(lang);
  }, [lang]);

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  useEffect(() => {
    const syncRoute = () => {
      const current = window.location.hash || '#/';
      localStorage.setItem('jb_active_route', current);
      void recordPageView(current);
      setRoute(parseHash());
      window.scrollTo({ top: 0 });
    };
    syncRoute();
    window.addEventListener('hashchange', syncRoute);
    return () => window.removeEventListener('hashchange', syncRoute);
  }, []);

  const navigate = (hash: string) => {
    localStorage.setItem('jb_active_route', hash);
    void recordPageView(hash);
    if (window.location.hash !== hash) {
      window.location.hash = hash;
    } else {
      setRoute(parseHash());
      window.scrollTo({ top: 0 });
    }
  };

  const openQr = (title: string, url: string, subtitle?: string) => {
    setQrModal({ open: true, title, url, subtitle });
  };

  const handleCommitSnapshot = async (next: StrataStoreSnapshot) => {
    await syncService.commit(next);
  };

  const handleResetSnapshot = async () => {
    await syncService.resetToSeed();
  };

  const handleAddNote = (moduleKey: string, text: string) => {
    setProgress((prev) => ({
      ...prev,
      notes: [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          createdAt: new Date().toISOString(),
          moduleKey,
          text,
        },
        ...prev.notes,
      ],
    }));
  };

  const handleDeleteNote = (id: string) => {
    setProgress((prev) => ({
      ...prev,
      notes: prev.notes.filter((n) => n.id !== id),
    }));
  };

  const handlePassKarstQuiz = (id: string) => {
    setProgress((prev) =>
      prev.karstQuizzesPassed.includes(id)
        ? prev
        : { ...prev, karstQuizzesPassed: [...prev.karstQuizzesPassed, id] }
    );
  };

  const handleCompleteOdcb = () => {
    setProgress((prev) => ({ ...prev, odcbCompleted: true }));
  };

  const handleSolveAcoustic = () => {
    setProgress((prev) => ({ ...prev, acousticChallengeSolved: true }));
  };

  const handleSolvePathology = (caseId: string) => {
    setProgress((prev) =>
      prev.pathologySolved.includes(caseId)
        ? prev
        : { ...prev, pathologySolved: [...prev.pathologySolved, caseId] }
    );
  };

  const handleSignOut = () => {
    void signOutSupabase();
  };

  const selectedSite =
    route.page === 'detail'
      ? snapshot.heritages.find((h) => h.id === route.id)
      : undefined;

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <Navbar
        route={route}
        lang={lang}
        theme={theme}
        settings={snapshot.settings}
        currentUser={currentUser}
        isAdmin={isAdmin}
        onNavigate={navigate}
        onToggleLang={() => setLang((l) => (l === 'id' ? 'en' : 'id'))}
        onChangeTheme={(next) => setTheme(next)}
        onSignOut={handleSignOut}
      />

      {syncNotice && (
        <div className="no-print fixed right-5 top-20 z-50 flex items-center gap-2 border border-[var(--status-ditetapkan-border)] bg-[var(--bg-elevated)] px-4 py-2 font-mono text-[12px] text-[var(--status-ditetapkan-fg)]">
          <RefreshCw className="h-3.5 w-3.5" />
          <span>{syncNotice}</span>
        </div>
      )}

      <main className="flex-1">
        {route.page === 'home' && (
          <HomeDashboard
            lang={lang}
            settings={snapshot.settings}
            heritages={snapshot.heritages}
            articles={snapshot.articles}
            onNavigate={navigate}
          />
        )}

        {route.page === 'index' && (
          <ExploreMapPage
            lang={lang}
            heritages={snapshot.heritages}
            settings={snapshot.settings}
            initialRegency={route.initialRegency}
            initialForm={route.initialForm}
            initialQuery={route.initialQuery}
            onNavigate={navigate}
          />
        )}

        {route.page === 'detail' && (
          <SiteDetailPage
            item={selectedSite}
            lang={lang}
            enableAiLens={snapshot.settings.enableAiLensTab}
            onNavigate={navigate}
            onOpenQr={openQr}
          />
        )}

        {route.page === 'news' && (
          <NewsPage
            lang={lang}
            articles={snapshot.articles}
            heritages={snapshot.heritages}
            settings={snapshot.settings}
            articleId={route.articleId}
            onNavigate={navigate}
          />
        )}

        {route.page === 'ai-lens' && !snapshot.settings.enableAiLensTab && (
          <div className="mx-auto max-w-xl px-5 py-20 text-center">
            <h1 className="font-serif text-3xl text-[var(--text-primary)]">
              {lang === 'id' ? 'Fitur Lensa Waktu Dinonaktifkan' : 'Time Lens Disabled'}
            </h1>
            <p className="mt-2 text-[14px] text-[var(--text-secondary)]">
              {lang === 'id'
                ? 'Pengelola sedang menonaktifkan halaman ini melalui pengaturan situs.'
                : 'Administrators have disabled this feature in site settings.'}
            </p>
            <button
              type="button"
              onClick={() => navigate('#/')}
              className="mt-5 cursor-pointer rounded-[2px] bg-[var(--accent-emerald)] px-5 py-2 text-[13.5px] font-medium text-white"
            >
              {lang === 'id' ? 'Kembali ke Beranda' : 'Back to Home'}
            </button>
          </div>
        )}

        {route.page === 'ai-lens' && snapshot.settings.enableAiLensTab && !authReady && (
          <div className="mx-auto flex max-w-[1320px] items-center justify-center px-5 py-24 md:px-10">
            <div className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-6 py-4 font-mono text-[12px] text-[var(--text-secondary)]">
              {lang === 'id' ? 'Memeriksa status masuk...' : 'Checking sign-in status...'}
            </div>
          </div>
        )}

        {route.page === 'ai-lens' && snapshot.settings.enableAiLensTab && authReady && !currentUser && (
          <AuthGate
            lang={lang}
            redirectHash="#/lensa-waktu"
            featureTitle={
              lang === 'id'
                ? 'Lensa Waktu · Wajib Masuk / Daftar'
                : 'Time Lens · Sign-In Required'
            }
            featureDescription={
              lang === 'id'
                ? 'Masuk atau daftar akun terlebih dahulu untuk menggunakan studio foto, olahan visual jadul maupun karikatur editorial, dan unduh kartu pos QR.'
                : 'Sign in or create an account to access the camera, photo toning, editorial illustration studio, and QR postcard export.'
            }
          />
        )}

        {route.page === 'ai-lens' && snapshot.settings.enableAiLensTab && authReady && currentUser && (
          <AiLensStudio
            lang={lang}
            heritages={snapshot.heritages}
            presets={snapshot.aiPresets}
            settings={snapshot.settings}
            initialSiteId={route.siteId}
          />
        )}

        {route.page === 'lab' && !snapshot.settings.enableLabTab && (
          <div className="mx-auto max-w-xl px-5 py-20 text-center">
            <h1 className="font-serif text-3xl text-[var(--text-primary)]">
              {lang === 'id' ? 'Ruang Kajian Dinonaktifkan' : 'Study Room Disabled'}
            </h1>
            <p className="mt-2 text-[14px] text-[var(--text-secondary)]">
              {lang === 'id'
                ? 'Pengelola sedang menonaktifkan halaman ini melalui pengaturan situs.'
                : 'Administrators have disabled this feature in site settings.'}
            </p>
            <button
              type="button"
              onClick={() => navigate('#/')}
              className="mt-5 cursor-pointer rounded-[2px] bg-[var(--accent-emerald)] px-5 py-2 text-[13.5px] font-medium text-white"
            >
              {lang === 'id' ? 'Kembali ke Beranda' : 'Back to Home'}
            </button>
          </div>
        )}

        {route.page === 'lab' && snapshot.settings.enableLabTab && !authReady && (
          <div className="mx-auto flex max-w-[1320px] items-center justify-center px-5 py-24 md:px-10">
            <div className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-6 py-4 font-mono text-[12px] text-[var(--text-secondary)]">
              {lang === 'id' ? 'Memeriksa status masuk...' : 'Checking sign-in status...'}
            </div>
          </div>
        )}

        {route.page === 'lab' && snapshot.settings.enableLabTab && authReady && !currentUser && (
          <AuthGate
            lang={lang}
            redirectHash="#/ruang-kajian"
            featureTitle={
              lang === 'id'
                ? 'Ruang Kajian Material · Wajib Masuk'
                : 'Material Study Room · Sign-In Required'
            }
            featureDescription={
              lang === 'id'
                ? 'Masuk dengan Email atau Google untuk mengakses lima perangkat simulasi kajian material dan pustaka tambahan pengelola.'
                : 'Sign in with Email or Google to access the five material study modules and curated reference materials.'
            }
          />
        )}

        {route.page === 'lab' && snapshot.settings.enableLabTab && authReady && currentUser && !route.labId && (
          <LabHub
            lang={lang}
            progress={progress}
            settings={snapshot.settings}
            studyMaterials={snapshot.studyMaterials}
            onNavigate={navigate}
            onOpenQr={openQr}
          />
        )}

        {route.page === 'lab' && snapshot.settings.enableLabTab && authReady && currentUser && route.labId === 'karst' && (
          <KarstModule
            mode={unifiedLabMode}
            lang={lang}
            scenarios={activeBundle.karstScenarios}
            passedQuizzes={progress.karstQuizzesPassed}
            notes={progress.notes}
            onPassQuiz={handlePassKarstQuiz}
            onAddNote={handleAddNote}
            onDeleteNote={handleDeleteNote}
            onBack={() => navigate('#/ruang-kajian')}
            onOpenQr={() =>
              openQr(
                lang === 'id' ? 'Karst — Pelapukan & Waktu' : 'Karst — Weathering & Time',
                buildCanonicalAppUrl('#/ruang-kajian/karst'),
                'MODUL 01 · Jejak Benua Heritage'
              )
            }
          />
        )}

        {route.page === 'lab' && snapshot.settings.enableLabTab && authReady && currentUser && route.labId === 'forensik' && (
          <GridForensicModule
            mode={unifiedLabMode}
            lang={lang}
            gridCells={activeBundle.gridCells}
            forensicCards={activeBundle.forensicCards}
            initialCardCode={route.cardCode}
            odcbCompleted={progress.odcbCompleted}
            notes={progress.notes}
            onCompleteOdcb={handleCompleteOdcb}
            onNavigate={navigate}
            onAddNote={handleAddNote}
            onDeleteNote={handleDeleteNote}
            onOpenQr={(hash, title) =>
              openQr(title, buildCanonicalAppUrl(hash), 'MODUL 02 · Jejak Benua Heritage')
            }
          />
        )}

        {route.page === 'lab' && snapshot.settings.enableLabTab && authReady && currentUser && route.labId === 'akustik' && (
          <AcousticModule
            mode={unifiedLabMode}
            lang={lang}
            challengeSamples={activeBundle.woodSamplesChallenge}
            challengeSolved={progress.acousticChallengeSolved}
            notes={progress.notes}
            onSolveChallenge={handleSolveAcoustic}
            onAddNote={handleAddNote}
            onDeleteNote={handleDeleteNote}
            onBack={() => navigate('#/ruang-kajian')}
            onOpenQr={() =>
              openQr(
                lang === 'id'
                  ? 'Akustik Ruang & Kayu Ulin'
                  : 'Room Acoustics & Ulin Timber',
                buildCanonicalAppUrl('#/ruang-kajian/akustik'),
                'MODUL 03 · Jejak Benua Heritage'
              )
            }
          />
        )}

        {route.page === 'lab' && snapshot.settings.enableLabTab && authReady && currentUser && route.labId === 'struktur' && (
          <StructureModule
            mode={unifiedLabMode}
            lang={lang}
            cases={activeBundle.pathologyCases}
            solvedCases={progress.pathologySolved}
            notes={progress.notes}
            onSolveCase={handleSolvePathology}
            onAddNote={handleAddNote}
            onDeleteNote={handleDeleteNote}
            onBack={() => navigate('#/ruang-kajian')}
            onOpenQr={() =>
              openQr(
                lang === 'id'
                  ? 'Anatomi Sambungan & Patologi'
                  : 'Joinery Anatomy & Pathology',
                buildCanonicalAppUrl('#/ruang-kajian/struktur'),
                'MODUL 04 · Jejak Benua Heritage'
              )
            }
          />
        )}

        {route.page === 'lab' && snapshot.settings.enableLabTab && authReady && currentUser && route.labId === 'epigrafi' && (
          <EpigraphyModule
            mode={unifiedLabMode}
            lang={lang}
            annotations={activeBundle.epiAnnotations}
            notes={progress.notes}
            onAddNote={handleAddNote}
            onDeleteNote={handleDeleteNote}
            onBack={() => navigate('#/ruang-kajian')}
            onOpenQr={() =>
              openQr(
                lang === 'id'
                  ? 'RTI Epigrafi & Stratigrafi Sungai'
                  : 'RTI Epigraphy & River Stratigraphy',
                buildCanonicalAppUrl('#/ruang-kajian/epigrafi'),
                'MODUL 05 · Jejak Benua Heritage'
              )
            }
          />
        )}

        {route.page === 'aduan' && (
          <AduanPage
            lang={lang}
            currentUser={currentUser}
            settings={snapshot.settings}
          />
        )}

        {route.page === 'donasi' && (
          snapshot.settings.enableDonationTab ? (
            <DonasiPage
              lang={lang}
              currentUser={currentUser}
              settings={snapshot.settings}
            />
          ) : (
            <div className="mx-auto max-w-xl px-5 py-20 text-center">
              <h1 className="font-serif text-3xl text-[var(--text-primary)]">
                {lang === 'id' ? 'Halaman Kontribusi Dinonaktifkan' : 'Contributions Disabled'}
              </h1>
              <p className="mt-2 text-[14px] text-[var(--text-secondary)]">
                {lang === 'id'
                  ? 'Pengelola sedang menonaktifkan halaman ini melalui pengaturan situs.'
                  : 'Administrators have disabled this feature in site settings.'}
              </p>
              <button
                type="button"
                onClick={() => navigate('#/')}
                className="mt-5 cursor-pointer rounded-[2px] bg-[var(--accent-emerald)] px-5 py-2 text-[13.5px] font-medium text-white"
              >
                {lang === 'id' ? 'Kembali ke Beranda' : 'Back to Home'}
              </button>
            </div>
          )
        )}

        {route.page === 'auth' && (
          currentUser ? (
            <div className="mx-auto max-w-xl px-5 py-16 md:px-10">
              <div className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-7 shadow-sm">
                <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--accent-emerald)]">
                  {lang === 'id' ? 'Akun Aktif' : 'Signed In'}
                </p>
                <h1 className="mt-2 font-serif text-[28px] font-medium text-[var(--text-primary)]">
                  {currentUser.displayName || currentUser.email}
                </h1>
                <p className="mt-1 font-mono text-[12px] text-[var(--text-secondary)]">
                  {currentUser.email}
                </p>
                <div className="mt-6 flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => navigate(route.redirect || '#/')}
                    className="cursor-pointer border border-[var(--accent-emerald)] bg-[var(--accent-emerald)] px-4 py-2 text-[13px] font-medium text-white hover:bg-[var(--accent-emerald-hover)]"
                  >
                    {lang === 'id' ? 'Lanjutkan' : 'Continue'}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('#/aduan')}
                    className="cursor-pointer border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2 text-[13px] text-[var(--text-primary)] hover:border-[var(--text-primary)]"
                  >
                    {lang === 'id' ? 'Portal Aduan' : 'Reports'}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('#/kontribusi')}
                    className="cursor-pointer border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2 text-[13px] text-[var(--text-primary)] hover:border-[var(--text-primary)]"
                  >
                    {lang === 'id' ? 'Kontribusi Info' : 'Contribute Info'}
                  </button>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="cursor-pointer border border-[var(--status-redacted-border)] bg-[var(--status-redacted-bg)] px-4 py-2 text-[13px] text-[var(--status-redacted-fg)]"
                  >
                    {lang === 'id' ? 'Keluar' : 'Sign Out'}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <AuthGate
              lang={lang}
              initialMode={route.mode}
              redirectHash={route.redirect || '#/'}
              onSuccess={() => navigate(route.redirect || '#/')}
            />
          )
        )}

        {route.page === 'about' && (
          <AboutPage lang={lang} settings={snapshot.settings} onNavigate={navigate} />
        )}

        {route.page === 'print' && (
          <PrintSheetView lang={lang} onBack={() => navigate('#/ruang-kajian')} />
        )}

        {route.page === 'admin' && (
          <AdminPanel
            snapshot={snapshot}
            currentUser={currentUser}
            isAdmin={isAdmin}
            authReady={authReady}
            onCommit={handleCommitSnapshot}
            onResetAll={handleResetSnapshot}
          />
        )}
      </main>

      {/* Calm 3-Column Archival Footer */}
      <footer className="no-print border-t border-[var(--border-divider)] bg-[var(--bg-canvas)] py-12">
        <div className="mx-auto grid max-w-[1320px] grid-cols-1 gap-8 px-5 sm:grid-cols-2 md:grid-cols-12 md:px-10">
          <div className="md:col-span-6">
            <div className="flex items-center gap-3">
              {snapshot.settings.siteLogoUrl && !footerLogoError ? (
                <img
                  src={snapshot.settings.siteLogoUrl}
                  alt={snapshot.settings.siteLogoAlt || 'Logo Jejak Benua Heritage'}
                  referrerPolicy="no-referrer"
                  onError={() => setFooterLogoError(true)}
                  className="h-9 w-9 rounded-[2px] border border-[var(--accent-brass)] bg-[var(--bg-elevated)] object-contain p-0.5"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-[2px] border border-[var(--accent-brass)] bg-[var(--accent-emerald)] font-serif text-[16px] font-medium text-[#F4EFE3]"
                >
                  JB
                </span>
              )}
              <div>
                <div className="font-serif text-[20px] font-medium leading-tight text-[var(--text-primary)]">
                  {snapshot.settings.siteName || 'Jejak Benua Heritage'}
                </div>
                <p className="font-mono text-[11px] uppercase tracking-[0.04em] text-[var(--text-secondary)]">
                  {snapshot.settings.siteTagline || 'Arsip Cagar Budaya • Kalimantan Timur'}
                </p>
              </div>
            </div>
            <p className="mt-3 max-w-md text-[13px] leading-relaxed text-[var(--text-secondary)]">
              {snapshot.settings.aboutText}
            </p>
            {snapshot.settings.contactInfo && (
              <p className="mt-2 max-w-md font-mono text-[11px] text-[var(--text-secondary)]">
                {snapshot.settings.contactInfo}
              </p>
            )}
          </div>

          <div className="md:col-span-3">
            <h4 className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
              {lang === 'id' ? 'Navigasi' : 'Navigation'}
            </h4>
            <ul className="mt-3 space-y-2 text-[13px] text-[var(--text-primary)]">
              <li>
                <button type="button" onClick={() => navigate('#/indeks')} className="cursor-pointer hover:text-[var(--accent-emerald)]">
                  Indeks &amp; Peta
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('#/kabar')} className="cursor-pointer hover:text-[var(--accent-emerald)]">
                  Kabar
                </button>
              </li>
              {snapshot.settings.enableAiLensTab && (
                <li>
                  <button type="button" onClick={() => navigate('#/lensa-waktu')} className="cursor-pointer hover:text-[var(--accent-emerald)]">
                    Lensa Waktu
                  </button>
                </li>
              )}
              {snapshot.settings.enableLabTab && (
                <li>
                  <button type="button" onClick={() => navigate('#/ruang-kajian')} className="cursor-pointer hover:text-[var(--accent-emerald)]">
                    Ruang Kajian
                  </button>
                </li>
              )}
              <li>
                <button type="button" onClick={() => navigate('#/aduan')} className="cursor-pointer hover:text-[var(--accent-emerald)]">
                  {lang === 'id' ? 'Aduan' : 'Reports'}
                </button>
              </li>
              {snapshot.settings.enableDonationTab && (
                <li>
                  <button type="button" onClick={() => navigate('#/kontribusi')} className="cursor-pointer hover:text-[var(--accent-emerald)]">
                    {lang === 'id' ? 'Kontribusi Info' : 'Contribute Info'}
                  </button>
                </li>
              )}
              <li>
                <button type="button" onClick={() => navigate('#/tentang')} className="cursor-pointer hover:text-[var(--accent-emerald)]">
                  Tentang
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <h4 className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
              {lang === 'id' ? 'Layanan & Akun' : 'Services & Account'}
            </h4>
            <ul className="mt-3 space-y-2 text-[13px]">
              <li>
                <button type="button" onClick={() => navigate('#/cetak')} className="cursor-pointer text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                  Cetak Kartu QR A4
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('#/masuk')} className="cursor-pointer text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                  {lang === 'id' ? 'Masuk / Daftar Akun' : 'Sign In / Register'}
                </button>
              </li>
              {isAdmin && (
                <li>
                  <button type="button" onClick={() => navigate('#/admin')} className="cursor-pointer text-[var(--accent-emerald)] underline underline-offset-4">
                    Panel Pengelola
                  </button>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="mx-auto mt-10 flex max-w-[1320px] flex-col gap-1.5 border-t border-[var(--border-divider)] px-5 pt-5 font-mono text-[11px] text-[var(--text-secondary)] sm:flex-row sm:items-center sm:justify-between md:px-10">
          <span>{snapshot.settings.footerNote}</span>
          {snapshot.settings.footerCredit && (
            <span className="text-[var(--text-primary)]/80">{snapshot.settings.footerCredit}</span>
          )}
        </div>
      </footer>

      <QrModal
        open={qrModal.open}
        title={qrModal.title}
        url={qrModal.url}
        subtitle={qrModal.subtitle}
        onClose={() => setQrModal((prev) => ({ ...prev, open: false }))}
      />

      {/* Floating Button: Mode Edit Halaman (Khusus Admin / Editor) */}
      {isAdmin && (
        <button
          type="button"
          onClick={() => {
            if (route.page === 'news' && route.articleId) {
              const found = snapshot.articles.find((a) => a.id === route.articleId);
              if (found) {
                const asCms: CmsPost = {
                  id: found.id,
                  slug: found.id,
                  title: found.judul,
                  excerpt: found.ringkasan,
                  type: 'berita',
                  category: found.kategori,
                  tags: [found.kategori],
                  authorName: 'Redaksi Jejak Benua',
                  status: found.statusPublikasi === 'Publikasi' ? 'published' : 'draft',
                  createdAt: found.tanggal,
                  updatedAt: found.updatedAt,
                  featuredImage: found.coverImageUrl || undefined,
                  blocks: [
                    {
                      id: `b-${found.id}-1`,
                      type: 'text',
                      tag: 'p',
                      content: found.isi,
                      align: 'justify',
                    },
                  ],
                };
                setEditingPost(asCms);
              } else {
                setEditingPost(null);
              }
            } else {
              setEditingPost(null);
            }
            setCmsEditorOpen(true);
          }}
          className="no-print fixed bottom-6 right-6 z-40 flex cursor-pointer items-center gap-2 rounded-full border border-[#B8860B] bg-[#24201D] px-4 py-2.5 font-serif text-[13.5px] font-semibold text-[#FDE68A] shadow-2xl transition-all hover:scale-105 hover:bg-[#332D28]"
          title="Mode Edit Halaman Visual (Google Sites & WordPress)"
        >
          <Sparkles className="h-4 w-4 text-[#FDE68A]" />
          <span>Mode Edit Halaman</span>
        </button>
      )}

      {/* Visual CMS Editor Modal */}
      {cmsEditorOpen && (
        <VisualCmsEditor
          initialPost={editingPost}
          currentUserEmail={currentUser?.email || 'admin@jejakbenua.local'}
          isOpen={cmsEditorOpen}
          onClose={() => {
            setCmsEditorOpen(false);
            setEditingPost(null);
          }}
          onPostSaved={(saved) => {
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
                sumberDokumen: saved.authorName ? `Kontributor: ${saved.authorName}` : 'Arsip Jejak Benua',
                coverImageUrl: saved.featuredImage || '',
                statusPublikasi: 'Publikasi',
                updatedAt: saved.updatedAt,
              };
              const exists = snapshot.articles.some((a) => a.id === saved.id);
              const nextArticles = exists
                ? snapshot.articles.map((a) => (a.id === saved.id ? asArticle : a))
                : [asArticle, ...snapshot.articles];
              void syncService.commit({ ...snapshot, articles: nextArticles });
            }
          }}
        />
      )}
    </div>
  );
}
