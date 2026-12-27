import { useEffect, useRef, useState } from 'react';
import { Check, LogOut, Menu, Monitor, Moon, Shield, Sun, UserCircle2, X } from 'lucide-react';
import { AppUser } from '../lib/supabase';
import { Language, SiteSettings, StrataRoute, ThemeMode } from '../types/strata';

interface NavbarProps {
  route: StrataRoute;
  lang: Language;
  theme: ThemeMode;
  settings: SiteSettings;
  currentUser: AppUser | null;
  isAdmin: boolean;
  onNavigate: (hash: string) => void;
  onToggleLang: () => void;
  onChangeTheme: (theme: ThemeMode) => void;
  onSignOut: () => void;
}

const THEME_OPTIONS: { value: ThemeMode; labelId: string; labelEn: string }[] = [
  { value: 'light', labelId: 'Terang', labelEn: 'Light' },
  { value: 'dark', labelId: 'Gelap', labelEn: 'Dark' },
  { value: 'auto', labelId: 'Auto (Sistem)', labelEn: 'Auto (System)' },
];

export function Navbar({
  route,
  lang,
  theme,
  settings,
  currentUser,
  isAdmin,
  onNavigate,
  onToggleLang,
  onChangeTheme,
  onSignOut,
}: NavbarProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [logoError, setLogoError] = useState(false);
  const themeRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setLogoError(false);
  }, [settings.siteLogoUrl]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (themeRef.current && !themeRef.current.contains(e.target as Node)) {
        setThemeMenuOpen(false);
      }
      if (userRef.current && !userRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setThemeMenuOpen(false);
        setUserMenuOpen(false);
        setDrawerOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const navItems: { label: string; hash: string; active: boolean; show: boolean }[] = [
    {
      label: lang === 'id' ? 'Indeks & Peta' : 'Index & Map',
      hash: '#/indeks',
      active: route.page === 'index' || route.page === 'detail',
      show: true,
    },
    {
      label: lang === 'id' ? 'Kabar' : 'Notes',
      hash: '#/kabar',
      active: route.page === 'news',
      show: true,
    },
    {
      label: lang === 'id' ? 'Lensa Waktu' : 'Time Lens',
      hash: '#/lensa-waktu',
      active: route.page === 'ai-lens',
      show: settings.enableAiLensTab,
    },
    {
      label: lang === 'id' ? 'Ruang Kajian' : 'Study Room',
      hash: '#/ruang-kajian',
      active: route.page === 'lab' || route.page === 'print',
      show: settings.enableLabTab,
    },
    {
      label: lang === 'id' ? 'Aduan' : 'Report',
      hash: '#/aduan',
      active: route.page === 'aduan',
      show: true,
    },
    {
      label: lang === 'id' ? 'Kontribusi' : 'Contribute',
      hash: '#/kontribusi',
      active: route.page === 'donasi',
      show: settings.enableDonationTab,
    },
    {
      label: lang === 'id' ? 'Tentang' : 'About',
      hash: '#/tentang',
      active: route.page === 'about',
      show: true,
    },
  ];

  const handleGo = (hash: string) => {
    setDrawerOpen(false);
    setUserMenuOpen(false);
    onNavigate(hash);
  };

  const renderThemeIcon = (mode: ThemeMode, size = 'h-4 w-4') => {
    if (mode === 'light') return <Sun className={size} />;
    if (mode === 'dark') return <Moon className={size} />;
    return <Monitor className={size} />;
  };

  return (
    <header className="no-print sticky top-0 z-40 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/94 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1340px] items-center justify-between gap-3 px-4 md:px-8">
        {/* Vintage Editorial Wordmark */}
        <button
          type="button"
          onClick={() => handleGo('#/')}
          className="flex shrink-0 cursor-pointer items-center gap-2.5 whitespace-nowrap"
        >
          {settings.siteLogoUrl && !logoError ? (
            <img
              src={settings.siteLogoUrl}
              alt={settings.siteLogoAlt || 'Logo Jejak Benua Heritage'}
              referrerPolicy="no-referrer"
              onError={() => setLogoError(true)}
              className="h-7 w-7 rounded-[2px] border border-[var(--accent-brass)] bg-[var(--bg-elevated)] object-contain p-0.5"
            />
          ) : (
            <span
              aria-hidden="true"
              className="inline-flex h-7 w-7 items-center justify-center rounded-[2px] border border-[var(--accent-brass)] bg-[var(--accent-emerald)] font-serif text-[14px] font-medium text-[#F4EFE3]"
            >
              JB
            </span>
          )}
          <span className="font-serif text-[18px] font-medium tracking-[-0.02em] text-[var(--text-primary)] sm:text-[19px]">
            {settings.siteName || 'Jejak Benua Heritage'}
          </span>
        </button>

        {/* Desktop navigation links */}
        <nav className="hidden items-center gap-4 xl:gap-5 lg:flex" aria-label="Navigasi Utama">
          {navItems
            .filter((item) => item.show)
            .map((item) => (
              <button
                key={item.hash}
                type="button"
                onClick={() => handleGo(item.hash)}
                className={`cursor-pointer whitespace-nowrap border-b pb-0.5 text-[13.5px] transition-colors ${
                  item.active
                    ? 'border-[var(--accent-brass)] font-medium text-[var(--accent-emerald)]'
                    : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {item.label}
              </button>
            ))}
        </nav>

        {/* Utility Controls: Icon-Only Theme Dropdown + Language + Account Dropdown + Mobile Menu */}
        <div className="flex items-center gap-2">
          {/* Icon-Only Theme Dropdown */}
          <div ref={themeRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setThemeMenuOpen((o) => !o);
                setUserMenuOpen(false);
              }}
              aria-label={lang === 'id' ? 'Ubah tema tampilan' : 'Change theme'}
              aria-haspopup="menu"
              aria-expanded={themeMenuOpen}
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-primary)] transition-colors hover:border-[var(--accent-brass)] hover:text-[var(--accent-emerald)]"
            >
              {renderThemeIcon(theme, 'h-4 w-4')}
            </button>

            {themeMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-40 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-1 shadow-lg"
              >
                {THEME_OPTIONS.map((opt) => {
                  const active = theme === opt.value;
                  const label = lang === 'id' ? opt.labelId : opt.labelEn;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="menuitemradio"
                      aria-checked={active}
                      onClick={() => {
                        onChangeTheme(opt.value);
                        setThemeMenuOpen(false);
                      }}
                      className={`flex w-full cursor-pointer items-center justify-between rounded-[2px] px-2.5 py-2 text-left text-[13px] transition-colors ${
                        active
                          ? 'bg-[var(--accent-emerald-soft)] font-medium text-[var(--accent-emerald)]'
                          : 'text-[var(--text-primary)] hover:bg-[var(--bg-surface)]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2">
                        {renderThemeIcon(opt.value, 'h-3.5 w-3.5')}
                        <span>{label}</span>
                      </span>
                      {active && <Check className="h-3.5 w-3.5" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Language toggle */}
          <button
            type="button"
            onClick={onToggleLang}
            className="h-8 cursor-pointer whitespace-nowrap rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-2 font-mono text-[11px] text-[var(--text-primary)] transition-colors hover:border-[var(--accent-brass)]"
            aria-label={lang === 'id' ? 'Ganti bahasa ke Inggris' : 'Switch language to Indonesian'}
          >
            {lang.toUpperCase()}
          </button>

          {/* Account / Login Dropdown */}
          <div ref={userRef} className="relative">
            <button
              type="button"
              onClick={() => {
                if (currentUser) {
                  setUserMenuOpen((o) => !o);
                  setThemeMenuOpen(false);
                } else {
                  handleGo('#/masuk');
                }
              }}
              aria-label={currentUser ? 'Menu akun pengguna' : 'Masuk akun'}
              className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[3px] border px-2.5 text-[12px] font-medium transition-colors ${
                currentUser
                  ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--accent-brass)]'
              }`}
            >
              <UserCircle2 className="h-4 w-4 shrink-0" />
              <span className="hidden max-w-[96px] truncate sm:inline">
                {currentUser
                  ? currentUser.displayName || currentUser.email?.split('@')[0] || 'Akun'
                  : lang === 'id'
                    ? 'Masuk'
                    : 'Sign In'}
              </span>
            </button>

            {userMenuOpen && currentUser && (
              <div className="absolute right-0 mt-2 w-56 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-1.5 shadow-lg">
                <div className="border-b border-[var(--border-divider)] px-2.5 py-2">
                  <div className="truncate text-[13px] font-medium text-[var(--text-primary)]">
                    {currentUser.displayName || 'Pengguna Terdaftar'}
                  </div>
                  <div className="truncate font-mono text-[10px] text-[var(--text-secondary)]">
                    {currentUser.email}
                  </div>
                </div>
                <div className="py-1">
                  <button
                    type="button"
                    onClick={() => handleGo('#/aduan')}
                    className="flex w-full cursor-pointer items-center rounded-[2px] px-2.5 py-1.5 text-left text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-surface)]"
                  >
                    Aduan &amp; Riwayat Saya
                  </button>
                  <button
                    type="button"
                    onClick={() => handleGo('#/kontribusi')}
                    className="flex w-full cursor-pointer items-center rounded-[2px] px-2.5 py-1.5 text-left text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-surface)]"
                  >
                    Kontribusi Info &amp; Catatan Word
                  </button>
                  <button
                    type="button"
                    onClick={() => handleGo('#/kabar')}
                    className="flex w-full cursor-pointer items-center rounded-[2px] px-2.5 py-1.5 text-left text-[13px] text-[var(--accent-brass)] hover:bg-[var(--bg-surface)]"
                  >
                    Kirim Tulisan Kontributor
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleGo('#/admin')}
                      className="flex w-full cursor-pointer items-center gap-2 rounded-[2px] px-2.5 py-1.5 text-left text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-surface)]"
                    >
                      <Shield className="h-3.5 w-3.5 text-[var(--accent-brass)]" />
                      <span>Panel Pengelola</span>
                    </button>
                  )}
                </div>
                <div className="border-t border-[var(--border-divider)] pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setUserMenuOpen(false);
                      onSignOut();
                    }}
                    className="flex w-full cursor-pointer items-center gap-2 rounded-[2px] px-2.5 py-1.5 text-left text-[13px] text-[var(--status-redacted-fg)] hover:bg-[var(--status-redacted-bg)]"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>{lang === 'id' ? 'Keluar' : 'Sign Out'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Mobile Drawer Toggle */}
          <button
            type="button"
            onClick={() => setDrawerOpen((o) => !o)}
            aria-label={drawerOpen ? 'Tutup menu' : 'Buka menu'}
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-primary)] lg:hidden"
            aria-expanded={drawerOpen}
          >
            {drawerOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="border-t border-[var(--border-divider)] bg-[var(--bg-elevated)] px-5 py-4 lg:hidden">
          <nav className="flex flex-col divide-y divide-[var(--border-divider)]">
            <button
              type="button"
              onClick={() => handleGo('#/')}
              className={`cursor-pointer py-3 text-left text-[15px] ${
                route.page === 'home' ? 'font-medium text-[var(--accent-emerald)]' : 'text-[var(--text-primary)]'
              }`}
            >
              {lang === 'id' ? 'Beranda' : 'Home'}
            </button>
            {navItems
              .filter((item) => item.show)
              .map((item) => (
                <button
                  key={item.hash}
                  type="button"
                  onClick={() => handleGo(item.hash)}
                  className={`cursor-pointer py-3 text-left text-[15px] ${
                    item.active ? 'font-medium text-[var(--accent-emerald)]' : 'text-[var(--text-primary)]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            {isAdmin && (
              <button
                type="button"
                onClick={() => handleGo('#/admin')}
                className={`cursor-pointer py-3 text-left text-[15px] ${
                  route.page === 'admin' ? 'font-medium text-[var(--accent-emerald)]' : 'text-[var(--text-secondary)]'
                }`}
              >
                Panel Pengelola
              </button>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
