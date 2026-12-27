import { useCallback, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertTriangle,
  CheckCircle2,
  EyeOff,
  FileText,
  History,
  RefreshCw,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { AuthGate } from '../components/AuthGate';
import { EDITORIAL_VISUALS } from '../data/editorialVisuals';
import { handleImgErrorWithFallback, isSafeExternalUrl } from '../lib/safeUrl';
import {
  fetchMyReportsFromFirestore,
  submitCitizenReportToFirestore,
} from '../services/firebaseSync';
import {
  CitizenReportRecord,
  KALTIM_REGENCIES,
  KaltimRegency,
  Language,
  ReportCategory,
  ReportStatus,
  ReportUrgency,
  SiteSettings,
} from '../types/strata';

interface AduanPageProps {
  lang: Language;
  firebaseUser: User | null;
  settings: SiteSettings;
}

const REPORT_CATEGORIES: ReportCategory[] = [
  'Temuan ODCB',
  'Kerusakan Fisik',
  'Vandalisme / Ancaman',
  'Koreksi Data Arsip',
  'Lainnya',
];

const URGENCIES: ReportUrgency[] = ['Rendah', 'Sedang', 'Tinggi'];

function statusBadgeClass(status: ReportStatus): string {
  switch (status) {
    case 'Selesai':
      return 'border-[var(--status-ditetapkan-border)] bg-[var(--status-ditetapkan-bg)] text-[var(--status-ditetapkan-fg)]';
    case 'Ditindaklanjuti':
      return 'border-[var(--status-pengkajian-border)] bg-[var(--status-pengkajian-bg)] text-[var(--status-pengkajian-fg)]';
    case 'Ditinjau':
      return 'border-[var(--status-odcb-border)] bg-[var(--status-odcb-bg)] text-[var(--status-odcb-fg)]';
    default:
      return 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]';
  }
}

export function AduanPage({ lang, firebaseUser, settings }: AduanPageProps) {
  const [tab, setTab] = useState<'form' | 'history'>('form');
  const [kategoriAduan, setKategoriAduan] = useState<ReportCategory>('Temuan ODCB');
  const [namaObjek, setNamaObjek] = useState('');
  const [kabKota, setKabKota] = useState<KaltimRegency>(KALTIM_REGENCIES[0]);
  const [lokasiUmum, setLokasiUmum] = useState('');
  const [urgensi, setUrgensi] = useState<ReportUrgency>('Sedang');
  const [uraian, setUraian] = useState('');
  const [buktiUrl, setBuktiUrl] = useState('');
  const [isAnonim, setIsAnonim] = useState(false);
  const [pelaporNama, setPelaporNama] = useState('');
  const [setujuEtika, setSetujuEtika] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successTicket, setSuccessTicket] = useState<string | null>(null);

  const [history, setHistory] = useState<CitizenReportRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [historyError, setHistoryError] = useState('');

  useEffect(() => {
    if (firebaseUser?.displayName && !pelaporNama) {
      setPelaporNama(firebaseUser.displayName);
    }
  }, [firebaseUser, pelaporNama]);

  const loadHistory = useCallback(async () => {
    if (!firebaseUser) return;
    setLoadingHistory(true);
    setHistoryError('');
    try {
      const list = await fetchMyReportsFromFirestore(firebaseUser);
      setHistory(list);
    } catch (err) {
      setHistoryError(
        `Gagal memuat riwayat aduan: ${err instanceof Error ? err.message : String(err)}`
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
        featureTitle="Portal Aduan Resmi · Wajib Masuk"
        featureDescription="Untuk menjaga akuntabilitas laporan dan mencegah spam, silakan masuk dengan Email atau Google terlebih dahulu. Anda tetap dapat memilih mode Anonim saat mengirim aduan."
      />
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessTicket(null);

    if (!namaObjek.trim() || !uraian.trim()) {
      setErrorMsg('Nama/judul objek dan uraian lengkap wajib diisi.');
      return;
    }
    if (buktiUrl.trim() && !isSafeExternalUrl(buktiUrl)) {
      setErrorMsg('Tautan bukti foto harus berupa URL https:// yang valid (mis. Google Drive/cloud publik).');
      return;
    }
    if (!setujuEtika) {
      setErrorMsg('Harap centang pernyataan tanggung jawab dan etika keamanan situs.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitCitizenReportToFirestore(
        {
          kategoriAduan,
          namaObjek: namaObjek.trim(),
          kabKota,
          lokasiUmum: lokasiUmum.trim(),
          urgensi,
          uraian: uraian.trim(),
          buktiUrl: buktiUrl.trim(),
          isAnonim,
          pelaporNama: isAnonim ? '' : pelaporNama.trim(),
        },
        firebaseUser
      );
      setSuccessTicket(res.ticketNumber);
      setNamaObjek('');
      setLokasiUmum('');
      setUraian('');
      setBuktiUrl('');
      setSetujuEtika(false);
      // Pre-refresh riwayat di latar belakang saat pengguna membuka tab riwayat nanti
    } catch (err) {
      setErrorMsg(
        `Aduan gagal dikirim ke server: ${err instanceof Error ? err.message : String(err)}`
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1080px] px-5 py-10 md:px-10 md:py-14">
      {/* Editorial Photo Header */}
      <div className="relative overflow-hidden border border-[var(--border-hairline)] bg-[#141A16]">
        <img
          src={settings.bannerAduanUrl || EDITORIAL_VISUALS.masjidUlin.src}
          alt={EDITORIAL_VISUALS.masjidUlin.alt}
          referrerPolicy="no-referrer"
          onError={(e) => handleImgErrorWithFallback(e, EDITORIAL_VISUALS.masjidUlin.src)}
          className="h-[230px] w-full object-cover object-center sm:h-[260px]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#0D1310]/92 via-[#0D1310]/62 to-[#0D1310]/25"
        />
        <div className="absolute inset-0 flex items-end">
          <div className="max-w-3xl p-6 md:p-9">
            <p className="font-mono text-[11px] tracking-[0.08em] text-[#E4CFA3]">
              {settings.reportPageLabel || 'Portal Aduan & Pelaporan Cagar Budaya'}
            </p>
            <h1 className="mt-2 font-serif text-[30px] font-normal leading-tight text-[#FAF7F0] md:text-[40px]">
              {lang === 'id'
                ? settings.reportPageTitle || 'Layanan Aduan & Temuan ODCB'
                : 'Heritage Complaints & ODCB Reports'}
            </h1>
            <p className="mt-2.5 max-w-[66ch] text-[14.5px] leading-relaxed text-[#E4DFD4]">
              {settings.reportIntroText}
            </p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-divider)]">
        <div className="flex gap-6">
          <button
            type="button"
            onClick={() => setTab('form')}
            className={`inline-flex cursor-pointer items-center gap-2 border-b-2 pb-2.5 text-[14px] ${
              tab === 'form'
                ? 'border-[var(--accent-emerald)] font-medium text-[var(--accent-emerald)]'
                : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <FileText className="h-4 w-4" />
            <span>Buat Aduan Baru</span>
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
            <span>Riwayat Aduan Saya</span>
          </button>
        </div>

        <span className="pb-2 font-mono text-[11px] text-[var(--text-secondary)]">
          Akun aktif: {firebaseUser.email}
        </span>
      </div>

      {tab === 'form' ? (
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5 lg:col-span-8">
            {successTicket && (
              <div className="rounded-[3px] border border-[var(--status-ditetapkan-border)] bg-[var(--status-ditetapkan-bg)] p-4 text-[13.5px] text-[var(--status-ditetapkan-fg)]">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
                  <div>
                    <div className="font-medium">Aduan berhasil tercatat di sistem pengelola.</div>
                    <p className="mt-1 font-mono text-[12px]">
                      Nomor Tiket: <strong>{successTicket}</strong>
                    </p>
                    <p className="mt-1 text-[12.5px]">
                      Pantau perkembangan penanganan melalui tab <strong>Riwayat Aduan Saya</strong>.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="flex items-start gap-2 rounded-[3px] border border-[var(--status-redacted-border)] bg-[var(--status-redacted-bg)] p-3.5 text-[13px] text-[var(--status-redacted-fg)]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Anonymous Toggle Card */}
            <label
              className={`flex cursor-pointer items-start gap-3 rounded-[3px] border p-4 transition-colors ${
                isAnonim
                  ? 'border-[var(--accent-brass)] bg-[var(--accent-brass-soft)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)]'
              }`}
            >
              <input
                type="checkbox"
                checked={isAnonim}
                onChange={(e) => setIsAnonim(e.target.checked)}
                className="mt-1 h-4 w-4 accent-[var(--accent-emerald)]"
              />
              <div className="flex-1">
                <div className="flex items-center gap-2 text-[14px] font-medium text-[var(--text-primary)]">
                  <EyeOff className="h-4 w-4 text-[var(--accent-brass)]" />
                  <span>Kirim sebagai Anonim (Sembunyikan Identitas)</span>
                </div>
                <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
                  Jika diaktifkan, nama dan email Anda <strong>tidak akan disimpan</strong> di dalam dokumen aduan maupun ditampilkan kepada admin. Anda tetap bisa melacak status tiket di akun pribadi Anda.
                </p>
              </div>
            </label>

            {!isAnonim && (
              <div>
                <label className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                  Nama Pelapor
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={pelaporNama}
                  onChange={(e) => setPelaporNama(e.target.value)}
                  placeholder="Nama lengkap Anda"
                  className="mt-1 w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[14px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-emerald)]"
                />
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                  Kategori Aduan *
                </label>
                <select
                  value={kategoriAduan}
                  onChange={(e) => setKategoriAduan(e.target.value as ReportCategory)}
                  className="mt-1 w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[14px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-emerald)]"
                >
                  {REPORT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                  Tingkat Urgensi *
                </label>
                <select
                  value={urgensi}
                  onChange={(e) => setUrgensi(e.target.value as ReportUrgency)}
                  className="mt-1 w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[14px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-emerald)]"
                >
                  {URGENCIES.map((u) => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                Nama Objek / Judul Aduan *
              </label>
              <input
                type="text"
                required
                maxLength={200}
                value={namaObjek}
                onChange={(e) => setNamaObjek(e.target.value)}
                placeholder="Mis. Retakan dinding bangunan bersejarah atau dugaan temuan keramik"
                className="mt-1 w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[14px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-emerald)]"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                  Kabupaten / Kota (Kaltim) *
                </label>
                <select
                  value={kabKota}
                  onChange={(e) => setKabKota(e.target.value as KaltimRegency)}
                  className="mt-1 w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[14px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-emerald)]"
                >
                  {KALTIM_REGENCIES.map((kab) => (
                    <option key={kab} value={kab}>{kab}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                  Kecamatan / Lokasi Umum (Tanpa GPS)
                </label>
                <input
                  type="text"
                  maxLength={300}
                  value={lokasiUmum}
                  onChange={(e) => setLokasiUmum(e.target.value)}
                  placeholder="Mis. Kec. Tenggarong (hindari titik presisi)"
                  className="mt-1 w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[14px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-emerald)]"
                />
              </div>
            </div>

            <div>
              <label className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                Uraian Kronologi &amp; Kondisi Fisik *
              </label>
              <textarea
                required
                rows={5}
                maxLength={3000}
                value={uraian}
                onChange={(e) => setUraian(e.target.value)}
                placeholder="Jelaskan kondisi fisik yang diamati, waktu kejadian, serta potensi ancaman bila ada..."
                className="mt-1 w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[14px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-emerald)]"
              />
            </div>

            <div>
              <label className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                Tautan Bukti Foto / Dokumen (Opsional, wajib https://)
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

            <label className="flex cursor-pointer items-start gap-2.5 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={setujuEtika}
                onChange={(e) => setSetujuEtika(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[var(--accent-emerald)]"
              />
              <span>
                Saya menyatakan informasi yang disampaikan berdasarkan pengamatan wajar serta tidak menyertakan titik koordinat GPS presisi untuk situs rawan penjarahan.
              </span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex cursor-pointer items-center gap-2 rounded-[3px] bg-[var(--accent-emerald)] px-6 py-2.5 text-[14px] font-medium text-white hover:bg-[var(--accent-emerald-hover)] disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              <span>{submitting ? 'Mengirim Aduan...' : 'Kirim Aduan Resmi'}</span>
            </button>
          </form>

          {/* Sidebar Procedure */}
          <aside className="space-y-4 lg:col-span-4">
            <div className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-5">
              <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--accent-emerald)]">
                <ShieldCheck className="h-4 w-4" />
                <span>Standar Penanganan</span>
              </div>
              <ol className="mt-3 space-y-2.5 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                <li><strong className="text-[var(--text-primary)]">1. Penerimaan Tiket:</strong> Aduan menerima kode tiket unik dan masuk antrean verifikasi.</li>
                <li><strong className="text-[var(--text-primary)]">2. Peninjauan Awal:</strong> Pengelola memeriksa kelengkapan uraian dan kategori urgensi.</li>
                <li><strong className="text-[var(--text-primary)]">3. Tindak Lanjut:</strong> Rekomendasi perbaikan arsip atau koordinasi pelestarian.</li>
                <li><strong className="text-[var(--text-primary)]">4. Privasi Terjaga:</strong> Hanya pelapor dan admin yang dapat membaca tiket ini.</li>
              </ol>
            </div>
          </aside>
        </div>
      ) : (
        /* RIWAYAT ADUAN SAYA */
        <div className="mt-6">
          <div className="mb-4 flex items-center justify-between">
            <p className="font-mono text-[11px] text-[var(--text-secondary)]">
              {history.length} aduan tercatat pada akun ini
            </p>
            <button
              type="button"
              onClick={() => void loadHistory()}
              disabled={loadingHistory}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-1.5 font-mono text-[11px] text-[var(--text-primary)] hover:border-[var(--accent-emerald)]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingHistory ? 'animate-spin' : ''}`} />
              <span>Muat Ulang</span>
            </button>
          </div>

          {historyError && (
            <p className="mb-4 font-mono text-[12px] text-[var(--status-redacted-fg)]">{historyError}</p>
          )}

          {loadingHistory ? (
            <div className="py-12 text-center font-mono text-[12px] text-[var(--text-secondary)]">
              Memuat riwayat aduan...
            </div>
          ) : history.length === 0 ? (
            <div className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-10 text-center">
              <p className="font-serif text-xl text-[var(--text-primary)]">Belum ada aduan terkirim.</p>
              <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                Aduan yang Anda kirim melalui tab &ldquo;Buat Aduan Baru&rdquo; akan muncul di sini.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {history.map((r) => (
                <article
                  key={r.id}
                  className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-divider)] pb-2.5">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                      <span className="font-medium text-[var(--text-primary)]">{r.ticketNumber}</span>
                      <span className="text-[var(--text-secondary)]">· {r.kategoriAduan}</span>
                      {r.isAnonim && (
                        <span className="inline-flex items-center gap-1 rounded-[2px] border border-[var(--accent-brass)] bg-[var(--accent-brass-soft)] px-1.5 py-0.5 text-[10px] text-[var(--accent-brass)]">
                          <EyeOff className="h-2.5 w-2.5" /> Anonim
                        </span>
                      )}
                    </div>
                    <span className={`rounded-[2px] border px-2 py-0.5 font-mono text-[10px] ${statusBadgeClass(r.status)}`}>
                      {r.status}
                    </span>
                  </div>

                  <h3 className="mt-3 font-serif text-[20px] font-normal text-[var(--text-primary)]">
                    {r.namaObjek}
                  </h3>
                  <p className="mt-0.5 font-mono text-[11px] text-[var(--text-secondary)]">
                    {r.kabKota}{r.lokasiUmum ? ` · ${r.lokasiUmum}` : ''} · Urgensi: {r.urgensi}
                  </p>
                  <p className="mt-2 whitespace-pre-line text-[13.5px] leading-relaxed text-[var(--text-primary)]">
                    {r.uraian}
                  </p>

                  {r.catatanAdmin && (
                    <div className="mt-3 border-l-2 border-[var(--accent-emerald)] bg-[var(--bg-surface)]/70 px-3 py-2 text-[12.5px]">
                      <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--accent-emerald)]">
                        Tanggapan Pengelola:
                      </span>
                      <p className="mt-0.5 text-[var(--text-primary)]">{r.catatanAdmin}</p>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
