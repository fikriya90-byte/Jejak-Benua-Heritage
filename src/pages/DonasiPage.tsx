import { useCallback, useEffect, useState } from 'react';
import {
  BookOpenText,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Download,
  EyeOff,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  History,
  PenLine,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import { AuthGate } from '../components/AuthGate';
import { EDITORIAL_VISUALS } from '../data/editorialVisuals';
import { copyTextToClipboard, handleImgErrorWithFallback, isSafeExternalUrl } from '../lib/safeUrl';
import { AppUser } from '../lib/supabase';
import {
  fetchMyDonationsFromCloud,
  submitDonationToCloud,
} from '../services/supabaseSync';
import {
  downloadBase64WordFile,
  downloadWordContributionTemplate,
  ParsedWordUpload,
  parseUploadedWordFile,
} from '../services/wordTemplateService';
import {
  ContributionCategory,
  DonationRecord,
  DonationStatus,
  KALTIM_REGENCIES,
  Language,
  SiteSettings,
} from '../types/strata';

interface DonasiPageProps {
  lang: Language;
  currentUser: AppUser | null;
  settings: SiteSettings;
}

const CONTRIBUTION_CATEGORIES: {
  value: ContributionCategory;
  hint: string;
}[] = [
  {
    value: 'Informasi Terbaru',
    hint: 'Kabar kondisi terkini situs, akses lokasi, atau kegiatan pelestarian.',
  },
  {
    value: 'Catatan & Sejarah Lokal',
    hint: 'Tuturan lisan, riwayat bangunan/keluarga, atau naskah kronik daerah.',
  },
  {
    value: 'Foto / Dokumen Arsip',
    hint: 'Tautan foto lawas, peta lama, surat keputusan, atau kliping koran.',
  },
  {
    value: 'Koreksi / Pelengkap Data',
    hint: 'Perbaikan nama objek, periodisasi, bahan material, atau ukuran fisik.',
  },
  {
    value: 'Lainnya',
    hint: 'Referensi buku, jurnal akademik, atau informasi relevan lainnya.',
  },
];

function statusBadgeClass(status: DonationStatus): string {
  if (status === 'Terverifikasi') {
    return 'border-[var(--status-ditetapkan-border)] bg-[var(--status-ditetapkan-bg)] text-[var(--status-ditetapkan-fg)]';
  }
  if (status === 'Ditolak') {
    return 'border-[var(--status-redacted-border)] bg-[var(--status-redacted-bg)] text-[var(--status-redacted-fg)]';
  }
  return 'border-[var(--status-odcb-border)] bg-[var(--status-odcb-bg)] text-[var(--status-odcb-fg)]';
}

function formatStatusLabel(status: DonationStatus): string {
  if (status === 'Terverifikasi') return 'Terverifikasi & Dicatat';
  if (status === 'Ditolak') return 'Ditolak / Perlu Revisi';
  return 'Menunggu Peninjauan';
}

export function DonasiPage({ lang, currentUser, settings }: DonasiPageProps) {
  const [tab, setTab] = useState<'form' | 'history'>('form');
  const [submissionMode, setSubmissionMode] = useState<'form' | 'word'>('form');
  const [jenisKontribusi, setJenisKontribusi] =
    useState<ContributionCategory>('Informasi Terbaru');
  const [judulInformasi, setJudulInformasi] = useState('');
  const [kabKota, setKabKota] = useState('');
  const [objekTerkait, setObjekTerkait] = useState('');
  const [sumberReferensi, setSumberReferensi] = useState('');
  const [isAnonim, setIsAnonim] = useState(false);
  const [namaDonatur, setNamaDonatur] = useState('');
  const [pesan, setPesan] = useState('');
  const [buktiUrl, setBuktiUrl] = useState('');
  const [wordFile, setWordFile] = useState<ParsedWordUpload | null>(null);
  const [wordBusy, setWordBusy] = useState(false);
  const [copiedContact, setCopiedContact] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [history, setHistory] = useState<DonationRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [historyError, setHistoryError] = useState('');

  useEffect(() => {
    if (currentUser?.displayName && !namaDonatur) {
      setNamaDonatur(currentUser.displayName);
    }
  }, [currentUser, namaDonatur]);

  const loadHistory = useCallback(async () => {
    if (!currentUser) return;
    setLoadingHistory(true);
    setHistoryError('');
    try {
      const list = await fetchMyDonationsFromCloud(currentUser);
      setHistory(list);
    } catch (err) {
      setHistoryError(
        `Gagal memuat riwayat kontribusi: ${err instanceof Error ? err.message : String(err)}`
      );
    } finally {
      setLoadingHistory(false);
    }
  }, [currentUser]);

  useEffect(() => {
    if (tab === 'history' && currentUser) {
      void loadHistory();
    }
  }, [tab, currentUser, loadHistory]);

  if (!currentUser) {
    return (
      <AuthGate
        lang={lang}
        redirectHash="#/kontribusi"
        featureTitle="Kontribusi Informasi & Catatan · Wajib Masuk"
        featureDescription="Silakan masuk dengan Email atau Google untuk mengisi atau mengunggah berkas Word (.docx) berisi informasi terbaru, catatan sejarah, maupun dokumentasi arsip."
      />
    );
  }

  const copyContact = async () => {
    if (!settings.donationAccountNumber) return;
    const ok = await copyTextToClipboard(settings.donationAccountNumber);
    if (ok) {
      setCopiedContact(true);
      setTimeout(() => setCopiedContact(false), 1800);
    }
  };

  const handleDownloadTemplate = async () => {
    setErrorMsg('');
    try {
      await downloadWordContributionTemplate(settings.siteName || 'Jejak Benua Heritage');
    } catch (err) {
      setErrorMsg(
        `Gagal menyiapkan template Word: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  };

  const handleWordFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg('');
    setWordBusy(true);
    try {
      const parsed = await parseUploadedWordFile(file);
      setWordFile(parsed);
      setSubmissionMode('word');
      if (!judulInformasi.trim()) {
        const cleanTitle = parsed.fileName.replace(/\.docx$/i, '').replace(/[_-]+/g, ' ').trim();
        if (cleanTitle) setJudulInformasi(cleanTitle.slice(0, 180));
      }
      if (!pesan.trim() && parsed.extractedPreview) {
        setPesan(parsed.extractedPreview.slice(0, 2600));
      }
    } catch (err) {
      setWordFile(null);
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membaca berkas Word.');
    } finally {
      setWordBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (submissionMode === 'word' && !wordFile) {
      setErrorMsg('Silakan unggah berkas Microsoft Word (.docx) terlebih dahulu.');
      return;
    }
    const effectiveTitle =
      judulInformasi.trim() ||
      (wordFile ? wordFile.fileName.replace(/\.docx$/i, '').trim() : '');
    if (!effectiveTitle) {
      setErrorMsg('Judul atau topik informasi wajib diisi.');
      return;
    }
    const effectiveNotes =
      pesan.trim() ||
      (wordFile
        ? wordFile.extractedPreview || `Lampiran berkas Word: ${wordFile.fileName}`
        : '');
    if (!effectiveNotes) {
      setErrorMsg('Isi informasi atau catatan terbaru wajib diisi.');
      return;
    }
    if (buktiUrl.trim() && !isSafeExternalUrl(buktiUrl)) {
      setErrorMsg('Tautan lampiran atau dokumentasi harus diawali https:// yang valid.');
      return;
    }

    setSubmitting(true);
    try {
      await submitDonationToCloud(
        {
          judulInformasi: effectiveTitle,
          jenisKontribusi,
          kabKota: kabKota.trim(),
          objekTerkait: objekTerkait.trim(),
          sumberReferensi: sumberReferensi.trim(),
          isAnonim,
          namaDonatur: isAnonim ? 'Anonim' : namaDonatur.trim(),
          pesan: effectiveNotes,
          buktiUrl: buktiUrl.trim(),
          submissionMode: wordFile ? 'word' : submissionMode,
          wordFileName: wordFile?.fileName,
          wordFileSize: wordFile?.fileSize,
          wordFileMime: wordFile?.fileMime,
          wordFileBase64: wordFile?.base64,
        },
        currentUser
      );
      setSuccessMsg(
        wordFile
          ? `Berkas "${wordFile.fileName}" tersimpan, notifikasi masuk ke Admin, dan dijadwalkan tersimpan otomatis ke Google Drive & email Admin.`
          : 'Terima kasih! Kontribusi informasi dan catatan Anda telah dikirim serta masuk ke notifikasi Admin.'
      );
      setJudulInformasi('');
      setObjekTerkait('');
      setSumberReferensi('');
      setPesan('');
      setBuktiUrl('');
      setWordFile(null);
    } catch (err) {
      setErrorMsg(
        `Gagal mengirim kontribusi: ${err instanceof Error ? err.message : String(err)}`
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
              {settings.donationPageLabel || 'Partisipasi Pengetahuan & Arsip Warga'}
            </p>
            <h1 className="mt-2 font-serif text-[30px] font-normal leading-tight text-[#FAF7F0] md:text-[40px]">
              {settings.donationTitle || 'Kontribusi Informasi & Catatan Terbaru'}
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
          <FilePlus2 className="h-4 w-4" />
          <span>Kirim Informasi / Word</span>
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
          <span>Riwayat Kontribusi Saya</span>
        </button>
      </div>

      {tab === 'form' ? (
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left Guide & Word Template Download */}
          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-[3px] border border-[var(--accent-brass)]/50 bg-[var(--bg-elevated)] p-6">
              <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--accent-brass)]">
                Opsi Dokumen Word (.docx)
              </div>
              <h2 className="mt-1.5 font-serif text-[21px] leading-snug text-[var(--text-primary)]">
                Isi via Template Microsoft Word
              </h2>
              <p className="mt-2 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                Unduh template Word resmi, isi catatan atau informasi terbaru Anda secara offline, lalu unggah kembali di kolom unggah di sebelah kanan.
              </p>
              <button
                type="button"
                onClick={() => void handleDownloadTemplate()}
                className="mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-[3px] border border-[var(--accent-emerald)] bg-[var(--accent-emerald)] px-4 py-2.5 text-[13.5px] font-medium text-white transition-colors hover:bg-[var(--accent-emerald-hover)]"
              >
                <Download className="h-4 w-4" />
                <span>Unduh Template Word (.docx)</span>
              </button>
            </div>

            <div className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-6">
              <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--accent-brass)]">
                Panduan Kontribusi Pengetahuan
              </div>
              <h2 className="mt-2 font-serif text-[20px] leading-snug text-[var(--text-primary)]">
                Apa yang Dapat Anda Bagikan?
              </h2>
              {settings.donationBankName && (
                <p className="mt-2 font-mono text-[11px] leading-relaxed text-[var(--accent-emerald)]">
                  Fokus Kurasi: {settings.donationBankName}
                </p>
              )}

              <ul className="mt-4 space-y-3 border-t border-[var(--border-divider)] pt-4 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                <li className="flex items-start gap-2.5">
                  <FileText className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-emerald)]" />
                  <span>
                    <strong className="text-[var(--text-primary)]">Informasi Terbaru:</strong>{' '}
                    pembaruan kondisi fisik, pemugaran, atau perubahan status pengelolaan situs.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <BookOpenText className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-emerald)]" />
                  <span>
                    <strong className="text-[var(--text-primary)]">Catatan &amp; Sejarah Lokal:</strong>{' '}
                    tuturan tokoh adat, arsip keluarga, toponimi wilayah, atau sejarah bangunan.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Camera className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-emerald)]" />
                  <span>
                    <strong className="text-[var(--text-primary)]">Foto &amp; Dokumen Arsip:</strong>{' '}
                    tautan foto lawas, peta lama, SK penetapan, atau terbitan cetak langka.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <PenLine className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-emerald)]" />
                  <span>
                    <strong className="text-[var(--text-primary)]">Koreksi &amp; Pelengkap:</strong>{' '}
                    ejaan nama lokal, ukuran, bahan material, atau tahun pencatatan yang lebih akurat.
                  </span>
                </li>
              </ul>

              {(settings.donationAccountHolder || settings.donationAccountNumber) && (
                <div className="mt-5 border-t border-[var(--border-divider)] pt-4">
                  {settings.donationAccountHolder && (
                    <p className="text-[12.5px] text-[var(--text-secondary)]">
                      Kurator:{' '}
                      <strong className="text-[var(--text-primary)]">
                        {settings.donationAccountHolder}
                      </strong>
                    </p>
                  )}
                  {settings.donationAccountNumber && (
                    <div className="mt-2 flex items-center justify-between gap-2 rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2">
                      <span className="truncate font-mono text-[12px] text-[var(--text-primary)]">
                        {settings.donationAccountNumber}
                      </span>
                      <button
                        type="button"
                        onClick={() => void copyContact()}
                        className="inline-flex shrink-0 cursor-pointer items-center gap-1 font-mono text-[11px] text-[var(--accent-emerald)] hover:underline"
                      >
                        {copiedContact ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span>{copiedContact ? 'Disalin' : 'Salin'}</span>
                      </button>
                    </div>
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

          {/* Right Form & Word Upload Column */}
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5 lg:col-span-7">
            {/* Mode Switcher */}
            <div className="grid grid-cols-2 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-1">
              <button
                type="button"
                onClick={() => setSubmissionMode('form')}
                className={`flex cursor-pointer items-center justify-center gap-2 rounded-[2px] py-2 text-[13px] transition-colors ${
                  submissionMode === 'form'
                    ? 'bg-[var(--accent-emerald)] font-medium text-white'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <PenLine className="h-3.5 w-3.5" />
                <span>Isi Formulir Langsung</span>
              </button>
              <button
                type="button"
                onClick={() => setSubmissionMode('word')}
                className={`flex cursor-pointer items-center justify-center gap-2 rounded-[2px] py-2 text-[13px] transition-colors ${
                  submissionMode === 'word'
                    ? 'bg-[var(--accent-emerald)] font-medium text-white'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Unggah File Word (.docx)</span>
              </button>
            </div>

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

            {/* Kolom Upload Word (tampil menonjol di mode Word, atau tersedia sebagai lampiran opsional di mode Form) */}
            <div className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                  {submissionMode === 'word'
                    ? 'Unggah Berkas Microsoft Word (.docx) *'
                    : 'Lampirkan Berkas Word (.docx) — Opsional'}
                </label>
                <button
                  type="button"
                  onClick={() => void handleDownloadTemplate()}
                  className="inline-flex cursor-pointer items-center gap-1 font-mono text-[11px] text-[var(--accent-emerald)] underline underline-offset-4"
                >
                  <Download className="h-3 w-3" />
                  <span>Unduh Template</span>
                </button>
              </div>

              {wordFile ? (
                <div className="mt-3 space-y-2 rounded-[2px] border border-[var(--status-ditetapkan-border)] bg-[var(--bg-canvas)] p-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <FileSpreadsheet className="h-4 w-4 shrink-0 text-[var(--accent-emerald)]" />
                      <div className="min-w-0">
                        <div className="truncate text-[13px] font-medium text-[var(--text-primary)]">
                          {wordFile.fileName}
                        </div>
                        <div className="font-mono text-[10.5px] text-[var(--text-secondary)]">
                          {Math.max(1, Math.round(wordFile.fileSize / 1024))} KB · Siap dikirim ke Admin &amp; Google Drive
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setWordFile(null)}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1 font-mono text-[11px] text-[var(--status-redacted-fg)] hover:underline"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Hapus</span>
                    </button>
                  </div>
                  {wordFile.extractedPreview && (
                    <p className="max-h-24 overflow-y-auto whitespace-pre-line border-t border-[var(--border-divider)] pt-2 font-mono text-[11px] leading-relaxed text-[var(--text-secondary)]">
                      {wordFile.extractedPreview}
                    </p>
                  )}
                </div>
              ) : (
                <label className="mt-2.5 flex cursor-pointer flex-col items-center justify-center rounded-[2px] border border-dashed border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-5 text-center transition-colors hover:border-[var(--accent-emerald)]">
                  <Upload className="h-5 w-5 text-[var(--accent-emerald)]" />
                  <span className="mt-2 text-[13px] font-medium text-[var(--text-primary)]">
                    {wordBusy ? 'Membaca berkas Word...' : 'Klik untuk memilih berkas Word (.docx)'}
                  </span>
                  <span className="mt-0.5 font-mono text-[10.5px] text-[var(--text-secondary)]">
                    Maksimal 600 KB · Otomatis masuk notifikasi Admin, Email &amp; Google Drive
                  </span>
                  <input
                    type="file"
                    accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    onChange={(e) => void handleWordFileChange(e)}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            <div>
              <label className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                Jenis Informasi / Catatan *
              </label>
              <div className="mt-2 flex flex-wrap gap-2">
                {CONTRIBUTION_CATEGORIES.map((cat) => (
                  <button
                    key={cat.value}
                    type="button"
                    onClick={() => setJenisKontribusi(cat.value)}
                    className={`cursor-pointer rounded-[2px] border px-3 py-1.5 font-mono text-[11.5px] transition-colors ${
                      jenisKontribusi === cat.value
                        ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald)] text-white'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--accent-brass)]'
                    }`}
                  >
                    {cat.value}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-[12px] text-[var(--text-secondary)]">
                {CONTRIBUTION_CATEGORIES.find((c) => c.value === jenisKontribusi)?.hint}
              </p>
            </div>

            <div>
              <label className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                Judul / Topik Informasi Terbaru *
              </label>
              <input
                type="text"
                required
                maxLength={200}
                value={judulInformasi}
                onChange={(e) => setJudulInformasi(e.target.value)}
                placeholder="Mis. Foto Masjid Sirap Tahun 1978 / Catatan Pemugaran Situs..."
                className="mt-1 w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[14px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-emerald)]"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                  Kabupaten / Kota Terkait (Opsional)
                </label>
                <select
                  value={kabKota}
                  onChange={(e) => setKabKota(e.target.value)}
                  className="mt-1 w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[14px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-emerald)]"
                >
                  <option value="">Lintas Wilayah / Umum Kaltim</option>
                  {KALTIM_REGENCIES.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                  Nama Objek / Situs Terkait (Opsional)
                </label>
                <input
                  type="text"
                  maxLength={200}
                  value={objekTerkait}
                  onChange={(e) => setObjekTerkait(e.target.value)}
                  placeholder="Mis. Museum Mulawarman / Situs Yupa"
                  className="mt-1 w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[14px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-emerald)]"
                />
              </div>
            </div>

            <div>
              <label className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                {submissionMode === 'word'
                  ? 'Ringkasan / Catatan Tambahan (Otomatis Terisi dari Word bila Kosong)'
                  : 'Uraian Informasi Terbaru / Catatan Lengkap *'}
              </label>
              <textarea
                rows={submissionMode === 'word' ? 4 : 5}
                required={submissionMode === 'form'}
                maxLength={3000}
                value={pesan}
                onChange={(e) => setPesan(e.target.value)}
                placeholder="Tuliskan rincian informasi terbaru, kronologi sejarah, pembaruan kondisi fisik, atau catatan penting untuk arsip..."
                className="mt-1 w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[14px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-emerald)]"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                  Sumber / Referensi Informasi (Opsional)
                </label>
                <input
                  type="text"
                  maxLength={300}
                  value={sumberReferensi}
                  onChange={(e) => setSumberReferensi(e.target.value)}
                  placeholder="Mis. Arsip keluarga, wawancara tokoh, pengamatan 2026"
                  className="mt-1 w-full rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[14px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-emerald)]"
                />
              </div>

              <div>
                <label className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                  Tautan Foto / Dokumen Tambahan (Opsional, https://)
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
            </div>

            <div className="space-y-2.5 border-t border-[var(--border-divider)] pt-4">
              <div>
                <label className="block font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                  Nama Penyumbang Informasi (Kredit Arsip)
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

              <label className="flex cursor-pointer items-center gap-2 text-[13px] text-[var(--text-secondary)]">
                <input
                  type="checkbox"
                  checked={isAnonim}
                  onChange={(e) => setIsAnonim(e.target.checked)}
                  className="accent-[var(--accent-emerald)]"
                />
                <EyeOff className="h-3.5 w-3.5" />
                <span>Sembunyikan nama saya (kirim sebagai Anonim)</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={submitting || wordBusy}
              className="inline-flex cursor-pointer items-center gap-2 rounded-[3px] bg-[var(--accent-emerald)] px-6 py-2.5 text-[14px] font-medium text-white hover:bg-[var(--accent-emerald-hover)] disabled:opacity-60"
            >
              <FilePlus2 className="h-4 w-4" />
              <span>
                {submitting
                  ? 'Mengirim...'
                  : wordFile
                    ? 'Kirim Berkas Word & Catatan'
                    : 'Kirim Kontribusi Informasi'}
              </span>
            </button>
          </form>
        </div>
      ) : (
        <div className="mt-6">
          <div className="mb-4 flex items-center justify-between">
            <p className="font-mono text-[11px] text-[var(--text-secondary)]">
              {history.length} kiriman informasi &amp; berkas Word pada akun ini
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
              Memuat riwayat kontribusi...
            </div>
          ) : history.length === 0 ? (
            <div className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-10 text-center">
              <p className="font-serif text-xl text-[var(--text-primary)]">
                Belum ada riwayat kontribusi informasi.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {history.map((d) => (
                <article
                  key={d.id}
                  className="flex flex-wrap items-start justify-between gap-4 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-4"
                >
                  <div className="space-y-1.5">
                    <div className="font-mono text-[11px] text-[var(--text-secondary)]">
                      {d.createdAt.slice(0, 10)} · {d.jenisKontribusi}
                      {d.kabKota ? ` · ${d.kabKota}` : ''} · {d.namaDonatur}
                    </div>
                    <h3 className="font-serif text-[20px] leading-snug text-[var(--text-primary)]">
                      {d.judulInformasi}
                    </h3>
                    {d.objekTerkait && (
                      <div className="font-mono text-[11px] text-[var(--accent-brass)]">
                        Objek terkait: {d.objekTerkait}
                      </div>
                    )}
                    {d.wordFileName && (
                      <div className="flex flex-wrap items-center gap-3 pt-1 font-mono text-[11px]">
                        <span className="text-[var(--text-primary)]">
                          Dokumen Word: {d.wordFileName}
                        </span>
                        {d.wordFileBase64 && (
                          <button
                            type="button"
                            onClick={() =>
                              downloadBase64WordFile(d.wordFileBase64!, d.wordFileName!, d.wordFileMime)
                            }
                            className="cursor-pointer text-[var(--accent-emerald)] underline"
                          >
                            Unduh Kembali
                          </button>
                        )}
                        <span className="text-[var(--text-secondary)]">
                          · Drive:{' '}
                          {d.driveSyncStatus === 'synced'
                            ? 'Tersimpan'
                            : d.driveSyncStatus === 'error'
                              ? 'Menunggu Ulang'
                              : 'Antrean Otomatis'}
                        </span>
                        <span className="text-[var(--text-secondary)]">
                          · Email Admin:{' '}
                          {d.emailSyncStatus === 'sent' ? 'Terkirim' : 'Antrean Otomatis'}
                        </span>
                      </div>
                    )}
                    {d.pesan && (
                      <p className="mt-1 whitespace-pre-line text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
                        {d.pesan}
                      </p>
                    )}
                    {d.sumberReferensi && (
                      <div className="font-mono text-[11px] text-[var(--text-secondary)]">
                        Sumber: {d.sumberReferensi}
                      </div>
                    )}
                    {d.buktiUrl && isSafeExternalUrl(d.buktiUrl) && (
                      <a
                        href={d.buktiUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block font-mono text-[11px] text-[var(--accent-emerald)] underline"
                      >
                        Lihat Lampiran ↗
                      </a>
                    )}
                    {d.catatanAdmin && (
                      <p className="mt-1 font-mono text-[11px] text-[var(--accent-emerald)]">
                        Catatan pengelola: {d.catatanAdmin}
                      </p>
                    )}
                  </div>
                  <span
                    className={`shrink-0 rounded-[2px] border px-2.5 py-1 font-mono text-[11px] ${statusBadgeClass(d.status)}`}
                  >
                    {formatStatusLabel(d.status)}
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
