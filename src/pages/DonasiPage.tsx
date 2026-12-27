import { useCallback, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { Check, CheckCircle2, Copy, EyeOff, HeartHandshake, History, RefreshCw } from 'lucide-react';
import { AuthGate } from '../components/AuthGate';
import { EDITORIAL_VISUALS } from '../data/editorialVisuals';
import { copyTextToClipboard, handleImgErrorWithFallback, isSafeExternalUrl } from '../lib/safeUrl';
import {
  fetchMyDonationsFromFirestore,
  submitDonationToFirestore,
} from '../services/firebaseSync';
import {
  DonationMethod,
  DonationRecord,
  DonationStatus,
  Language,
  SiteSettings,
} from '../types/strata';

interface DonasiPageProps {
  lang: Language;
  firebaseUser: User | null;
  settings: SiteSettings;
}

const PRESET_AMOUNTS = [25000, 50000, 100000, 250000, 500000];
const METHODS: DonationMethod[] = ['Transfer Bank', 'QRIS', 'E-Wallet', 'Lainnya'];

function formatRupiah(n: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(n || 0);
}

function donationStatusClass(status: DonationStatus): string {
  if (status === 'Terverifikasi') {
    return 'border-[var(--status-ditetapkan-border)] bg-[var(--status-ditetapkan-bg)] text-[var(--status-ditetapkan-fg)]';
  }
  if (status === 'Ditolak') {
    return 'border-[var(--status-redacted-border)] bg-[var(--status-redacted-bg)] text-[var(--status-redacted-fg)]';
  }
  return 'border-[var(--status-odcb-border)] bg-[var(--status-odcb-bg)] text-[var(--status-odcb-fg)]';
}

export function DonasiPage({ lang, firebaseUser, settings }: DonasiPageProps) {
  const [tab, setTab] = useState<'form' | 'history'>('form');
  const [nominalInput, setNominalInput] = useState<string>('50000');
  const nominal = Number(nominalInput) || 0;
  const [metode, setMetode] = useState<DonationMethod>('Transfer Bank');
  const [isAnonim, setIsAnonim] = useState(false);
  const [namaDonatur, setNamaDonatur] = useState('');
  const [pesan, setPesan] = useState('');
  const [buktiUrl, setBuktiUrl] = useState('');
  const [copiedAcc, setCopiedAcc] = useState(false);
  const [qrisBroken, setQrisBroken] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [history, setHistory] = useState<DonationRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [historyError, setHistoryError] = useState('');

  useEffect(() => {
    setQrisBroken(false);
  }, [settings.donationQrisUrl]);

  useEffect(() => {
    if (firebaseUser?.displayName && !namaDonatur) {
      setNamaDonatur(firebaseUser.displayName);
    }
  }, [firebaseUser, namaDonatur]);

  const loadHistory = useCallback(async () => {
    if (!firebaseUser) return;
    setLoadingHistory(true);
    setHistoryError('');
    try {
      const list = await fetchMyDonationsFromFirestore(firebaseUser);
      setHistory(list);
    } catch (err) {
      setHistoryError(
        `Gagal memuat riwayat donasi: ${err instanceof Error ? err.message : String(err)}`
      );
    } finally {
      setLoadingHistory(false);
    }
  }, [firebaseUser]);

  useEffect(() => {
    if (tab === 'history' && firebaseUser) {
      void loadHistory();
    }
  }, [tab, firebaseUser, loadHistory]);

  if (!firebaseUser) {
    return (
      <AuthGate
        lang={lang}
        featureTitle="Donasi Pelestarian · Wajib Masuk"
        featureDescription="Silakan masuk dengan Email atau Google untuk mengirim konfirmasi dukungan pelestarian arsip dan memantau status verifikasinya."
      />
    );
  }

  const copyAccount = async () => {
    if (!settings.donationAccountNumber) return;
    const ok = await copyTextToClipboard(settings.donationAccountNumber);
    if (ok) {
      setCopiedAcc(true);
      setTimeout(() => setCopiedAcc(false), 1800);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    if (!nominal || nominal < 1000) {
      setErrorMsg('Nominal dukungan minimal Rp 1.000.');
      return;
    }
    if (buktiUrl.trim() && !isSafeExternalUrl(buktiUrl)) {
      setErrorMsg('Tautan bukti transfer harus diawali https:// yang valid.');
      return;
    }

    setSubmitting(true);
    try {
      await submitDonationToFirestore(
        {
          nominal,
          metode,
          isAnonim,
          namaDonatur: isAnonim ? 'Anonim' : namaDonatur.trim(),
          pesan: pesan.trim(),
          buktiUrl: buktiUrl.trim(),
        },
        firebaseUser
      );
      setSuccessMsg(
        'Terima kasih! Konfirmasi donasi Anda telah tercatat dan menunggu verifikasi pengelola.'
      );
      setPesan('');
      setBuktiUrl('');
    } catch (err) {
      setErrorMsg(
        `Gagal mengirim konfirmasi: ${err instanceof Error ? err.message : String(err)}`
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1080px] px-5 py-10 md:px-10 md:py-14">
      <div className="relative overflow-hidden border border-[var(--border-hairline)] bg-[#141A16]">
        <img
          src={settings.bannerDonasiUrl || EDITORIAL_VISUALS.kedatonArchive.src}
          alt={EDITORIAL_VISUALS.kedatonArchive.alt}
          referrerPolicy="no-referrer"
          onError={(e) => handleImgErrorWithFallback(e, EDITORIAL_VISUALS.kedatonArchive.src)}
          className="h-[230px] w-full object-cover object-center sm:h-[260px]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#0D1310]/92 via-[#0D1310]/62 to-[#0D1310]/25"
        />
        <div className="absolute inset-0 flex items-end">
          <div className="max-w-3xl p-6 md:p-9">
            <p className="font-mono text-[11px] tracking-[0.08em] text-[#E4CFA3]">
              {settings.donationPageLabel || 'Dukungan & Konservasi Arsip'}
            </p>
            <h1 className="mt-2 font-serif text-[30px] font-normal leading-tight text-[#FAF7F0] md:text-[40px]">
              {settings.donationTitle}
            </h1>
            <p className="mt-2.5 max-w-[66ch] text-[14.5px] leading-relaxed text-[#E4DFD4]">
              {settings.donationDescription}
            </p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-6 flex gap-6 border-b border-[var(--border-divider)]">
        <button
          type="button"
          onClick={() => setTab('form')}
          className={`inline-flex cursor-pointer items-center gap-2 border-b-2 pb-2.5 text-[14px] ${
            tab === 'form'
              ? 'border-[var(--accent-emerald)] font-medium text-[var(--accent-emerald)]'
              : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <HeartHandshake className="h-4 w-4" />
          <span>Salurkan &amp; Konfirmasi</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('history')}
          className={`inline-flex cursor-pointer items-center gap-2 border-b-2 pb-2.5 text-[14px] ${
            tab === 'history'
              ? 'border-[var(--accent-emerald)] font-medium text-[var(--accent-emerald)]'
              : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <History className="h-4 w-4" />
          <span>Riwayat Donasi Saya</span>
        </button>
      </div>

      {tab === 'form' ? (
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Payment Channel Card */}
          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-6">
              <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--accent-brass)]">
                Rekening Resmi Pengelola
              </div>
              <div className="mt-3 font-serif text-[22px] text-[var(--text-primary)]">
                {settings.donationBankName || 'Belum dikonfigurasi'}
              </div>
              {settings.donationAccountNumber ? (
                <div className="mt-2 flex items-center justify-between gap-2 rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2">
                  <span className="font-mono text-[16px] font-medium tabular-nums text-[var(--text-primary)]">
                    {settings.donationAccountNumber}
                  </span>
                  <button
                    type="button"
                    onClick={() => void copyAccount()}
                    className="inline-flex cursor-pointer items-center gap-1 font-mono text-[11px] text-[var(--accent-emerald)] hover:underline"
                  >
                    {copiedAcc ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedAcc ? 'Disalin' : 'Salin'}</span>
                  </button>
                </div>
              ) : (
                <p className="mt-2 font-mono text-[11px] text-[var(--text-secondary)]">
                  Nomor rekening dapat ditambahkan oleh Admin melalui menu Pengaturan CMS.
                </p>
              )}
              {settings.donationAccountHolder && (
                <p className="mt-2 text-[13px] text-[var(--text-secondary)]">
                  a.n. <strong className="text-[var(--text-primary)]">{settings.donationAccountHolder}</strong>
                </p>
              )}

              {settings.donationQrisUrl && (
                <div className="mt-5 border-t border-[var(--border-divider)] pt-4 text-center">
                  <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                    Pindai QRIS
                  </div>
                  {qrisBroken ? (
                    <p className="mt-2 font-mono text-[11px] text-[var(--status-redacted-fg)]">
                      Gambar QRIS gagal dimuat. Gunakan nomor rekening di atas.
                    </p>
                  ) : (
                    <img
                      src={settings.donationQrisUrl}
                      alt="QRIS Donasi Jejak Benua Heritage"
                      referrerPolicy="no-referrer"
                      onError={() => setQrisBroken(true)}
                      className="mx-auto mt-2 max-h-60 rounded-[2px] border border-[var(--border-hairline)] bg-white p-2 object-contain"
                    />
                  )}
                </div>
              )}

              {settings.donationContactNote && (
                <p className="mt-4 border-t border-[var(--border-divider)] pt-3 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
                  {settings.donationContactNote}
                </p>
              )}
            </div>
          </div>

          {/* Confirmation Form */}
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5 lg:col-span-7">
            {successMsg && (
              <div className="flex items-start gap-2 rounded-[3px] border border-[var(--status-ditetapkan-border)] bg-[var(--status-ditetapkan-bg)] p-3.5 text-[13px] text-[var(--status-ditetapkan-fg)]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}
            {errorMsg && (
              <div className="rounded-[3px] border border-[var(--status-redacted-border)] bg-[var(--status-redacted-bg)] p-3.5 text-[13px] text-[var(--status-redacted-fg)]">
                {errorMsg}
              </div>
            )}

            <div>
              <label className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                Pilih Nominal (IDR)
              </label>
              <div className="mt-2 flex flex-wrap gap-2">
                {PRESET_AMOUNTS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setNominalInput(String(amt))}
                    className={`cursor-pointer rounded-[2px] border px-3 py-1.5 font-mono text-[12px] transition-colors ${
                      nominal === amt
                        ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald)] text-white'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--accent-brass)]'
                    }`}
                  >
                    {formatRupiah(amt)}
                  </button>
                ))}
              </div>
              <input
                type="number"
                min={1000}
                step={1000}
                required
                value={nominalInput}
                onChange={(e) => setNominalInput(e.target.value)}
                className="mt-3 w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 font-mono text-[15px] tabular-nums text-[var(--text-primary)] outline-none focus:border-[var(--accent-emerald)]"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                  Metode Pembayaran
                </label>
                <select
                  value={metode}
                  onChange={(e) => setMetode(e.target.value as DonationMethod)}
                  className="mt-1 w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[14px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-emerald)]"
                >
                  {METHODS.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                  Nama Donatur
                </label>
                <input
                  type="text"
                  maxLength={120}
                  disabled={isAnonim}
                  value={isAnonim ? 'Anonim' : namaDonatur}
                  onChange={(e) => setNamaDonatur(e.target.value)}
                  className="mt-1 w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[14px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-emerald)] disabled:opacity-60"
                />
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-[13px] text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={isAnonim}
                onChange={(e) => setIsAnonim(e.target.checked)}
                className="accent-[var(--accent-emerald)]"
              />
              <EyeOff className="h-3.5 w-3.5" />
              <span>Tampilkan sebagai Hamba Allah / Anonim</span>
            </label>

            <div>
              <label className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                Pesan / Harapan (Opsional)
              </label>
              <textarea
                rows={3}
                maxLength={1000}
                value={pesan}
                onChange={(e) => setPesan(e.target.value)}
                placeholder="Dukungan singkat untuk pelestarian arsip Kalimantan Timur..."
                className="mt-1 w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[14px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-emerald)]"
              />
            </div>

            <div>
              <label className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                Tautan Bukti Transfer (Opsional, wajib https://)
              </label>
              <input
                type="url"
                maxLength={800}
                value={buktiUrl}
                onChange={(e) => setBuktiUrl(e.target.value)}
                placeholder="https://drive.google.com/..."
                className="mt-1 w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[14px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-emerald)]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex cursor-pointer items-center gap-2 rounded-[3px] bg-[var(--accent-emerald)] px-6 py-2.5 text-[14px] font-medium text-white hover:bg-[var(--accent-emerald-hover)] disabled:opacity-60"
            >
              <HeartHandshake className="h-4 w-4" />
              <span>{submitting ? 'Mengirim Konfirmasi...' : 'Kirim Konfirmasi Donasi'}</span>
            </button>
          </form>
        </div>
      ) : (
        <div className="mt-6">
          <div className="mb-4 flex items-center justify-between">
            <p className="font-mono text-[11px] text-[var(--text-secondary)]">
              {history.length} catatan donasi pada akun ini
            </p>
            <button
              type="button"
              onClick={() => void loadHistory()}
              disabled={loadingHistory}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-1.5 font-mono text-[11px] text-[var(--text-primary)]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingHistory ? 'animate-spin' : ''}`} />
              <span>Muat Ulang</span>
            </button>
          </div>

          {historyError && (
            <p className="mb-4 font-mono text-[12px] text-[var(--status-redacted-fg)]">
              {historyError}
            </p>
          )}

          {loadingHistory ? (
            <div className="py-10 text-center font-mono text-[12px] text-[var(--text-secondary)]">
              Memuat riwayat donasi...
            </div>
          ) : history.length === 0 ? (
            <div className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-10 text-center">
              <p className="font-serif text-xl text-[var(--text-primary)]">Belum ada riwayat donasi.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {history.map((d) => (
                <article
                  key={d.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-4"
                >
                  <div>
                    <div className="font-mono text-[11px] text-[var(--text-secondary)]">
                      {d.createdAt.slice(0, 10)} · {d.metode} · {d.namaDonatur}
                    </div>
                    <div className="mt-0.5 font-serif text-[21px] tabular-nums text-[var(--text-primary)]">
                      {formatRupiah(d.nominal)}
                    </div>
                    {d.pesan && <p className="mt-1 text-[13px] text-[var(--text-secondary)]">{d.pesan}</p>}
                    {d.catatanAdmin && (
                      <p className="mt-1 font-mono text-[11px] text-[var(--accent-emerald)]">
                        Catatan admin: {d.catatanAdmin}
                      </p>
                    )}
                  </div>
                  <span className={`rounded-[2px] border px-2.5 py-1 font-mono text-[11px] ${donationStatusClass(d.status)}`}>
                    {d.status}
                  </span>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
