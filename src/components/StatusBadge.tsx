import { Language, VerificationStatus } from '../types/heritage';

interface StatusBadgeProps {
  status: VerificationStatus;
  lang: Language;
  customLabel?: string;
}

const STATUS_META: Record<
  VerificationStatus,
  { id: string; en: string; className: string }
> = {
  terverifikasi: {
    id: 'TERVERIFIKASI',
    en: 'VERIFIED',
    className: 'text-[var(--accent-verified)] border-[var(--accent-verified)]',
  },
  demonstrasi: {
    id: 'CONTOH DEMO — Data Demonstrasi',
    en: 'DEMO — Illustrative Entry',
    className: 'text-[var(--accent-brass)] border-[var(--accent-brass)]',
  },
  simulasi_edukatif: {
    id: 'SIMULASI EDUKATIF — Bukan Data Sensor Lapangan',
    en: 'EDUCATIONAL SIMULATION — Not Field Sensor Data',
    className: 'text-[var(--accent-mahakam)] border-[var(--accent-mahakam)]',
  },
  belum_tervalidasi: {
    id: 'BELUM TERVALIDASI — Wajib Verifikasi Resmi',
    en: 'UNVALIDATED — Requires Official Verification',
    className: 'text-[var(--accent-risk)] border-[var(--accent-risk)]',
  },
};

export function StatusBadge({ status, lang, customLabel }: StatusBadgeProps) {
  const meta = STATUS_META[status];
  return (
    <span
      className={`inline-block border px-2 py-0.5 font-mono text-[10px] leading-snug tracking-wide ${meta.className}`}
    >
      {customLabel ?? meta[lang]}
    </span>
  );
}
