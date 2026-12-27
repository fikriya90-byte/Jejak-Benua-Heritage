import { useEffect, useState } from 'react';
import { ArrowRight, BookOpen, X } from 'lucide-react';
import { EDITORIAL_VISUALS, getLabToolPlate } from '../data/editorialVisuals';
import { buildCanonicalAppUrl } from '../lib/qrGenerator';
import { handleImgErrorWithFallback } from '../lib/safeUrl';
import { UserProgress } from '../types/heritage';
import { Language, SiteSettings, StudyMaterialRecord } from '../types/strata';

interface LabHubProps {
  lang: Language;
  progress: UserProgress;
  settings?: SiteSettings;
  studyMaterials?: StudyMaterialRecord[];
  onNavigate: (hash: string) => void;
  onOpenQr: (title: string, url: string, subtitle?: string) => void;
}

interface StudyTool {
  id: 'karst' | 'forensik' | 'akustik' | 'struktur' | 'epigrafi';
  num: string;
  hash: string;
  titleId: string;
  titleEn: string;
  descId: string;
  descEn: string;
  scope: string;
}

const STUDY_TOOLS: StudyTool[] = [
  {
    id: 'karst',
    num: '01',
    hash: '#/ruang-kajian/karst',
    titleId: 'Karst — Pelapukan & Waktu',
    titleEn: 'Karst — Weathering & Time',
    descId:
      'Simulasi konseptual karbonasi permukaan batu gamping, koloni biofilm, dan pengaruh tutupan tajuk gua dalam rentang 0–25 tahun.',
    descEn:
      'Conceptual simulation of limestone carbonation, biofilm growth, and cave canopy shade across a 0–25 year span.',
    scope: 'Kawasan · Situs',
  },
  {
    id: 'forensik',
    num: '02',
    hash: '#/ruang-kajian/forensik',
    titleId: 'Forensik Spasial & SHA-256',
    titleEn: 'Spatial Forensics & SHA-256',
    descId:
      'Simulasi pengaburan grid untuk proteksi lokasi ODCB, alur verifikasi fisik, serta pengujian hash SHA-256 lokal di peramban.',
    descEn:
      'Grid obfuscation demonstration for ODCB spatial protection, physical verification tree, and in-browser SHA-256 integrity testing.',
    scope: 'ODCB · Benda',
  },
  {
    id: 'akustik',
    num: '03',
    hash: '#/ruang-kajian/akustik',
    titleId: 'Akustik Ruang & Kayu Ulin (Non-Musik)',
    titleEn: 'Room Acoustics & Ulin Timber (Non-Musical)',
    descId:
      'Model konvolusi gema ruang bangunan kosong dan spektrum FFT ketukan fisik pada penampang tiang kayu ulin untuk edukasi pelapukan.',
    descEn:
      'Empty-hall convolution reverb model and FFT tap-spectrum analysis for educational study of timber decay.',
    scope: 'Bangunan · Material',
  },
  {
    id: 'struktur',
    num: '04',
    hash: '#/ruang-kajian/struktur',
    titleId: 'Anatomi Sambungan & Patologi Kayu',
    titleEn: 'Timber Joinery Anatomy & Pathology',
    descId:
      'Diagram isometrik konstruksi panggung kayu ulin (sirap, sambungan pasak, ventilasi silang) serta tiga studi kasus patologi konservasi.',
    descEn:
      'Isometric diagram of elevated ulin joinery (sirap roof, pegged framing, ventilation) with three conservation pathology cases.',
    scope: 'Bangunan · Struktur',
  },
  {
    id: 'epigrafi',
    num: '05',
    hash: '#/ruang-kajian/epigrafi',
    titleId: 'RTI Epigrafi & Stratigrafi Sungai',
    titleEn: 'RTI Epigraphy & River Stratigraphy',
    descId:
      'Shader cahaya miring normal-map non-kontak untuk membaca relief mikro batu. Bidang aus sengaja dibiarkan tanpa rekonstruksi AI.',
    descEn:
      'Non-contact raking-light normal-map shader for micro-relief inspection. Worn areas remain un-reconstructed without AI infill.',
    scope: 'Benda · Situs',
  },
];

export function LabHub({
  lang,
  progress,
  settings,
  studyMaterials = [],
  onNavigate,
  onOpenQr,
}: LabHubProps) {
  const [activeMaterial, setActiveMaterial] = useState<StudyMaterialRecord | null>(null);

  useEffect(() => {
    if (!activeMaterial) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveMaterial(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeMaterial]);

  const publishedMaterials = studyMaterials
    .filter((m) => m.statusPublikasi === 'Publikasi')
    .sort((a, b) => a.urutan - b.urutan);

  const isDone = (id: StudyTool['id']) => {
    switch (id) {
      case 'karst':
        return progress.karstQuizzesPassed.length > 0;
      case 'forensik':
        return progress.odcbCompleted;
      case 'akustik':
        return progress.acousticChallengeSolved;
      case 'struktur':
        return progress.pathologySolved.length >= 3;
      case 'epigrafi':
        return false;
    }
  };

  return (
    <div className="mx-auto max-w-[1160px] px-5 py-10 md:px-10 md:py-14">
      <div className="relative mb-6 overflow-hidden border border-[var(--border-hairline)] bg-[#141A16]">
        <img
          src={settings?.bannerLabUrl || EDITORIAL_VISUALS.epigraphyStone.src}
          alt={EDITORIAL_VISUALS.epigraphyStone.alt}
          referrerPolicy="no-referrer"
          onError={(e) => handleImgErrorWithFallback(e, EDITORIAL_VISUALS.epigraphyStone.src)}
          className="h-[220px] w-full object-cover object-center sm:h-[250px]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#0D1310]/92 via-[#0D1310]/62 to-[#0D1310]/25"
        />
        <div className="absolute inset-0 flex items-end">
          <div className="max-w-3xl p-6 md:p-9">
            <p className="font-mono text-[11px] tracking-[0.08em] text-[#E4CFA3]">
              {lang === 'id'
                ? settings?.labPageLabel || 'Ruang Kajian · Khusus Anggota'
                : 'Study Room · Members'}
            </p>
            <h1 className="mt-2 font-serif text-[30px] font-normal text-[#FAF7F0] md:text-[40px]">
              {lang === 'id'
                ? settings?.labPageTitle || 'Ruang Kajian Material'
                : 'Material Study Room'}
            </h1>
            <p className="mt-2 max-w-2xl text-[14.5px] leading-relaxed text-[#E4DFD4]">
              {lang === 'id'
                ? settings?.labPageDesc ||
                  'Lima perangkat interaktif berbasis peramban untuk mempelajari mekanisme fisik pelapukan, proteksi koordinat ODCB, resonansi kayu ulin, konstruksi sambungan, dan pembacaan permukaan batu.'
                : 'Five browser-based tools demonstrating weathering physics, ODCB spatial obfuscation, ulin acoustic resonance, timber joinery, and non-contact stone surface inspection.'}
            </p>
          </div>
        </div>
      </div>

      {/* Visual Editorial Study Modules List */}
      <ul className="divide-y divide-[var(--border-divider)] border-b border-[var(--border-divider)]">
        {STUDY_TOOLS.map((tool) => {
          const done = isDone(tool.id);
          const plate = getLabToolPlate(tool.id);
          return (
            <li
              key={tool.id}
              className="group grid grid-cols-1 gap-5 py-7 md:grid-cols-12 md:items-center md:gap-6"
            >
              <button
                type="button"
                onClick={() => onNavigate(tool.hash)}
                className="relative block aspect-[4/3] w-full cursor-pointer overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-surface)] md:col-span-3"
              >
                <img
                  src={plate.src}
                  alt={plate.alt}
                  referrerPolicy="no-referrer"
                  onError={(e) => handleImgErrorWithFallback(e, plate.src)}
                  className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.05]"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent"
                />
                <span className="absolute bottom-2 left-2.5 font-mono text-[10px] tabular-nums text-[#F1ECE1]">
                  MODUL {tool.num}
                </span>
              </button>

              <div className="md:col-span-6">
                <div className="font-mono text-[11px] text-[var(--accent-brass)]">
                  {tool.scope}
                  {done && (
                    <span className="ml-2 text-[var(--status-ditetapkan-fg)]">
                      · {lang === 'id' ? 'Selesai' : 'Done'}
                    </span>
                  )}
                </div>
                <h2 className="mt-1.5 font-serif text-[24px] font-normal leading-snug text-[var(--text-primary)]">
                  <button
                    type="button"
                    onClick={() => onNavigate(tool.hash)}
                    className="cursor-pointer text-left hover:text-[var(--accent-emerald)]"
                  >
                    {lang === 'id' ? tool.titleId : tool.titleEn}
                  </button>
                </h2>
                <p className="mt-1.5 text-[14px] leading-relaxed text-[var(--text-secondary)]">
                  {lang === 'id' ? tool.descId : tool.descEn}
                </p>
              </div>

              <div className="flex items-center gap-4 md:col-span-3 md:justify-end">
                <button
                  type="button"
                  onClick={() =>
                    onOpenQr(
                      lang === 'id' ? tool.titleId : tool.titleEn,
                      buildCanonicalAppUrl(tool.hash),
                      `MODUL ${tool.num} · Jejak Benua Heritage`
                    )
                  }
                  className="cursor-pointer font-mono text-[12px] text-[var(--text-secondary)] underline underline-offset-4 hover:text-[var(--text-primary)]"
                >
                  QR
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate(tool.hash)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-[2px] border border-[var(--accent-emerald)] px-3.5 py-1.5 text-[13.5px] font-medium text-[var(--accent-emerald)] transition-colors hover:bg-[var(--accent-emerald)] hover:text-white"
                >
                  <span>{lang === 'id' ? 'Buka' : 'Open'}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      {/* Dynamic Firestore-backed Study Materials added by Admin */}
      {publishedMaterials.length > 0 && (
        <section className="mt-12">
          <h2 className="font-serif text-[26px] font-normal text-[var(--text-primary)]">
            {lang === 'id' ? 'Materi & Catatan Kajian Tambahan' : 'Additional Study Materials'}
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            {publishedMaterials.map((m) => (
              <article
                key={m.id}
                className="archive-card flex flex-col p-5"
              >
                <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--accent-brass)]">
                  {m.kode ? `${m.kode} · ` : ''}{m.kategori}
                </div>
                <h3 className="mt-1.5 font-serif text-[20px] font-normal text-[var(--text-primary)]">
                  {m.judul}
                </h3>
                <p className="mt-1.5 flex-1 text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
                  {m.ringkasan}
                </p>
                <button
                  type="button"
                  onClick={() => setActiveMaterial(m)}
                  className="mt-4 inline-flex w-fit cursor-pointer items-center gap-1.5 border-b border-[var(--accent-emerald)] pb-0.5 text-[13px] font-medium text-[var(--accent-emerald)]"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>Baca Materi</span>
                </button>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Printable A4 Sheet Card (Adapter JSON removed cleanly) */}
      <div className="mt-10 border-t border-[var(--border-hairline)] pt-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="font-serif text-xl font-normal text-[var(--text-primary)]">
              {lang === 'id' ? 'Lembar Kerja & Kartu QR Cetak A4' : 'Printable A4 Worksheet & QR Card'}
            </h3>
            <p className="mt-1 text-[14px] text-[var(--text-secondary)]">
              {lang === 'id'
                ? 'Format cetak A4 lengkap dengan kartu QR pindai cepat, glosarium konservasi, dan panduan etika kunjungan.'
                : 'A4 printable sheet with scannable QR cards, conservation glossary, and visitor ethics checklist.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('#/cetak')}
            className="cursor-pointer rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-4 py-2 text-[13px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-emerald)] hover:text-[var(--accent-emerald)]"
          >
            {lang === 'id' ? 'Lihat Pratinjau Cetak →' : 'Open Print Preview →'}
          </button>
        </div>
      </div>

      {/* Material Reader Modal */}
      {activeMaterial && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          onClick={() => setActiveMaterial(null)}
        >
          <div
            className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[var(--border-divider)] pb-3">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--accent-brass)]">
                  {activeMaterial.kode ? `${activeMaterial.kode} · ` : ''}{activeMaterial.kategori}
                </div>
                <h3 className="mt-1 font-serif text-2xl font-normal text-[var(--text-primary)]">
                  {activeMaterial.judul}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveMaterial(null)}
                className="cursor-pointer p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 whitespace-pre-line text-[14.5px] leading-relaxed text-[var(--text-primary)]">
              {activeMaterial.isi}
            </div>
            {activeMaterial.sumber && (
              <p className="mt-5 border-t border-[var(--border-divider)] pt-3 font-mono text-[11px] text-[var(--text-secondary)]">
                Sumber: {activeMaterial.sumber}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
