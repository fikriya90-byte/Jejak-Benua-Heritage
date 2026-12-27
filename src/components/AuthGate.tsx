import { useState } from 'react';
import { ArrowRight, CheckCircle2, KeyRound, Lock, Mail, UserPlus } from 'lucide-react';
import { EDITORIAL_VISUALS } from '../data/editorialVisuals';
import {
  formatAuthError,
  registerWithEmail,
  resetPasswordEmail,
  signInWithEmail,
  signInWithGoogle,
} from '../services/supabaseSync';
import { Language } from '../types/strata';

export type AuthMode = 'login' | 'register' | 'forgot';

interface AuthGateProps {
  lang: Language;
  initialMode?: AuthMode;
  featureTitle?: string;
  featureDescription?: string;
  redirectHash?: string;
  onSuccess?: () => void;
}

export function AuthGate({
  lang,
  initialMode = 'login',
  featureTitle,
  featureDescription,
  redirectHash,
  onSuccess,
}: AuthGateProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setErrorMsg('');
    setSuccessMsg('');
  };

  const handleGoogle = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    setBusy(true);
    try {
      await signInWithGoogle(redirectHash || window.location.hash || '#/');
    } catch (err) {
      const msg = formatAuthError(err);
      if (msg) setErrorMsg(msg);
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!email.trim()) {
      setErrorMsg('Alamat email wajib diisi.');
      return;
    }

    if (mode === 'forgot') {
      setBusy(true);
      try {
        await resetPasswordEmail(email);
        setSuccessMsg(
          'Tautan atur ulang kata sandi telah dikirim ke email Anda. Periksa kotak masuk atau folder spam.'
        );
      } catch (err) {
        setErrorMsg(formatAuthError(err));
      } finally {
        setBusy(false);
      }
      return;
    }

    if (password.length < 6) {
      setErrorMsg('Kata sandi minimal 6 karakter.');
      return;
    }

    if (mode === 'register') {
      if (!name.trim()) {
        setErrorMsg('Nama lengkap wajib diisi untuk pendaftaran.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Konfirmasi kata sandi tidak sama.');
        return;
      }
      setBusy(true);
      try {
        const res = await registerWithEmail(name, email, password);
        if (res.needsEmailConfirmation) {
          setSuccessMsg(
            'Akun berhasil dibuat! Silakan klik tautan verifikasi di kotak masuk email Anda lalu masuk kembali.'
          );
        } else {
          setSuccessMsg('Akun berhasil dibuat dan langsung aktif.');
          onSuccess?.();
        }
      } catch (err) {
        setErrorMsg(formatAuthError(err));
      } finally {
        setBusy(false);
      }
      return;
    }

    setBusy(true);
    try {
      await signInWithEmail(email, password);
      onSuccess?.();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-[960px] px-5 py-12 md:px-8 md:py-16">
      <div className="grid grid-cols-1 overflow-hidden rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] shadow-sm lg:grid-cols-12 lg:items-stretch">
        {/* Left Editorial Visual Column */}
        <div className="relative hidden min-h-[480px] bg-[#141A16] lg:col-span-5 lg:block">
          <img
            src={EDITORIAL_VISUALS.kedatonArchive.src}
            alt={EDITORIAL_VISUALS.kedatonArchive.alt}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#0D1310]/92 via-[#0D1310]/40 to-[#0D1310]/20"
          />
          <span aria-hidden="true" className="absolute left-4 top-4 h-4 w-4 border-l border-t border-[#D0AC6B]/60" />
          <span aria-hidden="true" className="absolute right-4 top-4 h-4 w-4 border-r border-t border-[#D0AC6B]/60" />
          <div className="absolute inset-x-0 bottom-0 p-7">
            <p className="font-mono text-[10.5px] tracking-[0.1em] text-[#E4CFA3]">
              Jejak Benua Heritage
            </p>
            <h2 className="mt-2 font-serif text-[26px] font-normal leading-snug text-[#FAF7F0]">
              {lang === 'id'
                ? 'Merawat jejak fisik dan memori ruang Kalimantan Timur.'
                : 'Preserving East Kalimantan tangible heritage and spatial memory.'}
            </h2>
            <p className="mt-2.5 text-[13px] leading-relaxed text-[#DDD7C8]">
              {lang === 'id'
                ? 'Satu akun untuk melapor ODCB (bisa anonim), mengirim kontribusi info & catatan, dan membuka Ruang Kajian.'
                : 'One account to report ODCB findings, submit archive updates & notes, and explore Study Room tools.'}
            </p>
          </div>
        </div>

        {/* Right Form Column */}
        <div className="relative p-7 sm:p-9 lg:col-span-7">
          {/* Vintage corner registration accents */}
          <span aria-hidden="true" className="absolute left-2.5 top-2.5 h-3 w-3 border-l border-t border-[var(--accent-brass)]/70 lg:hidden" />
          <span aria-hidden="true" className="absolute right-2.5 top-2.5 h-3 w-3 border-r border-t border-[var(--accent-brass)]/70" />
          <span aria-hidden="true" className="absolute bottom-2.5 left-2.5 h-3 w-3 border-b border-l border-[var(--accent-brass)]/70 lg:hidden" />
          <span aria-hidden="true" className="absolute bottom-2.5 right-2.5 h-3 w-3 border-b border-r border-[var(--accent-brass)]/70" />

        <div className="text-center">
          <div className="mx-auto inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--accent-brass)] bg-[var(--accent-brass-soft)] text-[var(--accent-brass)]">
            {mode === 'register' ? (
              <UserPlus className="h-4 w-4" />
            ) : mode === 'forgot' ? (
              <KeyRound className="h-4 w-4" />
            ) : (
              <Lock className="h-4 w-4" />
            )}
          </div>
          <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--accent-brass)]">
            {featureTitle || (lang === 'id' ? 'Akses Anggota · Jejak Benua Heritage' : 'Member Access')}
          </p>
          <h1 className="mt-1.5 font-serif text-[28px] font-normal leading-tight text-[var(--text-primary)]">
            {mode === 'register'
              ? lang === 'id' ? 'Daftar Akun Baru' : 'Create Account'
              : mode === 'forgot'
                ? lang === 'id' ? 'Lupa Kata Sandi' : 'Reset Password'
                : lang === 'id' ? 'Masuk ke Akun Anda' : 'Sign In'}
          </h1>
          <p className="mt-2 text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
            {featureDescription ||
              (mode === 'forgot'
                ? 'Masukkan email terdaftar Anda untuk menerima tautan pemulihan kata sandi.'
                : 'Masuk untuk mengakses portal Aduan, Kontribusi Info & Catatan, dan Ruang Kajian.')}
          </p>
        </div>

        {/* Mode Switcher Tabs */}
        <div className="mt-6 grid grid-cols-3 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-0.5 font-mono text-[11px]">
          <button
            type="button"
            onClick={() => switchMode('login')}
            className={`cursor-pointer py-1.5 transition-colors ${
              mode === 'login'
                ? 'bg-[var(--bg-elevated)] font-medium text-[var(--accent-emerald)] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Masuk
          </button>
          <button
            type="button"
            onClick={() => switchMode('register')}
            className={`cursor-pointer py-1.5 transition-colors ${
              mode === 'register'
                ? 'bg-[var(--bg-elevated)] font-medium text-[var(--accent-emerald)] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Daftar
          </button>
          <button
            type="button"
            onClick={() => switchMode('forgot')}
            className={`cursor-pointer py-1.5 transition-colors ${
              mode === 'forgot'
                ? 'bg-[var(--bg-elevated)] font-medium text-[var(--accent-emerald)] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Lupa Sandi
          </button>
        </div>

        {/* Google Sign-In Button */}
        {mode !== 'forgot' && (
          <>
            <button
              type="button"
              onClick={() => void handleGoogle()}
              disabled={busy}
              className="mt-5 inline-flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] py-2.5 text-[14px] font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-emerald)] disabled:opacity-60"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
              <span>{busy ? 'Menghubungkan...' : 'Lanjutkan dengan Google'}</span>
            </button>

            <div className="my-5 flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
              <span className="h-px flex-1 bg-[var(--border-divider)]" />
              <span>atau dengan email</span>
              <span className="h-px flex-1 bg-[var(--border-divider)]" />
            </div>
          </>
        )}

        {successMsg && (
          <div className="mt-4 flex items-start gap-2 rounded-[2px] border border-[var(--status-ditetapkan-border)] bg-[var(--status-ditetapkan-bg)] p-3 text-[13px] text-[var(--status-ditetapkan-fg)]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="mt-4 rounded-[2px] border border-[var(--status-redacted-border)] bg-[var(--status-redacted-bg)] p-3 text-[12.5px] leading-relaxed text-[var(--status-redacted-fg)]">
            {errorMsg}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                Nama Lengkap
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nama Anda"
                className="mt-1 w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[14px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-emerald)]"
              />
            </div>
          )}

          <div>
            <label className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
              Alamat Email
            </label>
            <div className="relative mt-1">
              <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-secondary)]" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                className="w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] py-2 pl-9 pr-3 text-[14px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-emerald)]"
              />
            </div>
          </div>

          {mode !== 'forgot' && (
            <div>
              <div className="flex items-center justify-between">
                <label className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                  Kata Sandi
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    className="cursor-pointer font-mono text-[10px] text-[var(--accent-emerald)] hover:underline"
                  >
                    Lupa password?
                  </button>
                )}
              </div>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
                className="mt-1 w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[14px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-emerald)]"
              />
            </div>
          )}

          {mode === 'register' && (
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                Konfirmasi Kata Sandi
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Ulangi kata sandi"
                className="mt-1 w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[14px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-emerald)]"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-[3px] bg-[var(--accent-emerald)] py-2.5 text-[14px] font-medium text-white transition-colors hover:bg-[var(--accent-emerald-hover)] disabled:opacity-60"
          >
            <span>
              {busy
                ? 'Memproses...'
                : mode === 'register'
                  ? 'Daftar Sekarang'
                  : mode === 'forgot'
                    ? 'Kirim Tautan Atur Ulang'
                    : 'Masuk'}
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
        </div>
      </div>
    </div>
  );
}
