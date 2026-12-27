import { useEffect, useState } from 'react';
import { ArrowLeft, Printer } from 'lucide-react';
import { GLOSSARY } from '../data/glossary';
import { buildCanonicalAppUrl, generateQrDataUrl } from '../lib/qrGenerator';
import { Language } from '../types/heritage';

interface PrintSheetViewProps {
  lang: Language;
  onBack: () => void;
}

const QR_TARGETS = [
  { labelId: 'Beranda Utama', labelEn: 'Home Page', hash: '#/' },
  { labelId: 'Indeks & Peta', labelEn: 'Index & Map', hash: '#/indeks' },
  { labelId: 'Portal Aduan', labelEn: 'Report Portal', hash: '#/aduan' },
  { labelId: 'Kontribusi Info', labelEn: 'Contribute Info', hash: '#/kontribusi' },
];

export function PrintSheetView({ lang, onBack }: PrintSheetViewProps) {
  const [qrMap, setQrMap] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    Promise.all(
      QR_TARGETS.map(async (t) => {
        const url = buildCanonicalAppUrl(t.hash);
        const dataUrl = await generateQrDataUrl(url, 220);
        return [t.hash, dataUrl] as const;
      })
    ).then((entries) => {
      if (!active) return;
      const next: Record<string, string> = {};
      entries.forEach(([h, src]) => {
        next[h] = src;
      });
      setQrMap(next);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="mx-auto max-w-[900px] px-4 py-8 sm:px-6">
      <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
        <button
          type="button"
          onClick={onBack}
          className="flex cursor-pointer items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>{lang === 'id' ? 'Kembali' : 'Back'}</span>
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className="flex cursor-pointer items-center gap-2 rounded-[2px] bg-[var(--accent-emerald)] px-4 py-2 text-xs font-medium text-white hover:bg-[var(--accent-emerald-hover)]"
        >
          <Printer className="h-4 w-4" />
          <span>{lang === 'id' ? 'Cetak Lembar A4' : 'Print A4 Sheet'}</span>
        </button>
      </div>

      {/* Crisp A4 Print Sheet */}
      <article className="print-sheet border border-[var(--border-hairline)] bg-white p-8 text-[#1C1B18]">
        <header className="border-b-2 border-[#1C1B18] pb-4">
          <div className="font-mono text-[10px] tracking-widest text-[#5A564D]">
            {lang === 'id'
              ? 'LEMBAR PENDAMPING & KARTU QR A4 · UU NO. 11 TAHUN 2010'
              : 'A4 PRINTABLE COMPANION & QR SHEET · LAW NO. 11 OF 2010'}
          </div>
          <h1 className="mt-1 font-serif text-3xl font-medium">Jejak Benua Heritage</h1>
          <p className="mt-1 text-sm text-[#59564E]">
            {lang === 'id'
              ? 'Arsip Cagar Budaya • Kalimantan Timur — Panduan Ringkas & Kartu QR A4'
              : 'Cultural Heritage Archive • East Kalimantan — Compact Guide & A4 QR Sheet'}
          </p>
        </header>

        {/* Scannable QR Strip */}
        <section className="print-break-inside-avoid mt-6">
          <h2 className="border-b border-[#D5CFC2] pb-1 font-serif text-lg font-semibold">
            {lang === 'id' ? '1. Kartu QR Akses Cepat' : '1. Quick Access QR Cards'}
          </h2>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {QR_TARGETS.map((t) => (
              <div
                key={t.hash}
                className="flex flex-col items-center border border-[#CFC4AE] p-2.5 text-center"
              >
                {qrMap[t.hash] ? (
                  <img
                    src={qrMap[t.hash]}
                    alt={`QR ${t.labelId}`}
                    className="h-24 w-24 object-contain"
                  />
                ) : (
                  <div className="flex h-24 w-24 items-center justify-center bg-[#F4EFE3] font-mono text-[9px] text-[#5A564D]">
                    QR...
                  </div>
                )}
                <div className="mt-1.5 font-serif text-xs font-medium">
                  {lang === 'id' ? t.labelId : t.labelEn}
                </div>
                <div className="mt-0.5 break-all font-mono text-[8px] text-[#5A564D]">
                  {t.hash}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="print-break-inside-avoid mt-6">
          <h2 className="border-b border-[#D5CFC2] pb-1 font-serif text-lg font-semibold">
            {lang === 'id' ? '2. Lima Kategori Warisan Berwujud & ODCB' : '2. Five Tangible Heritage Categories & ODCB'}
          </h2>
          <div className="mt-3 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
            <div><strong>Benda:</strong> {lang === 'id' ? 'Objek lepas bergerak (fragmen batu, logam, keramik).' : 'Portable objects (stone, metal, ceramic fragments).'}</div>
            <div><strong>Bangunan:</strong> {lang === 'id' ? 'Susunan binaan beratap (tipologi kayu ulin, ruang pamer).' : 'Roofed enclosures (ironwood timber buildings, halls).'}</div>
            <div><strong>Struktur:</strong> {lang === 'id' ? 'Susunan binaan non-hunian (pondasi, dermaga, dinding bata).' : 'Non-roofed constructions (piers, brick walls, docks).'}</div>
            <div><strong>Situs:</strong> {lang === 'id' ? 'Lokasi darat/air yang menyimpan temuan & stratigrafi.' : 'Land/water locations holding finds & stratigraphy.'}</div>
            <div><strong>Kawasan:</strong> {lang === 'id' ? 'Satuan ruang geografis bermakna (karst, lanskap sejarah).' : 'Geographic ensembles (karst zones, historic corridors).'}</div>
            <div><strong>ODCB:</strong> {lang === 'id' ? 'Objek Diduga Cagar Budaya — dilindungi sementara.' : 'Suspected heritage object under interim protection.'}</div>
          </div>
        </section>

        <section className="print-break-inside-avoid mt-6">
          <h2 className="border-b border-[#D5CFC2] pb-1 font-serif text-lg font-semibold">
            {lang === 'id' ? '3. Protokol Warga Bila Menemukan ODCB' : '3. Citizen Protocol for ODCB Discoveries'}
          </h2>
          <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-xs">
            <li>{lang === 'id' ? 'Hentikan penggalian dan biarkan objek tetap pada posisi asli (in-situ).' : 'Stop digging and leave the find untouched in-situ.'}</li>
            <li>{lang === 'id' ? 'Jangan mencuci lumpur atau menggosok kerak permukaan.' : 'Do not wash off mud or scrub surface crusts.'}</li>
            <li>{lang === 'id' ? 'Ambil foto non-kontak dari beberapa sudut dengan benda pembanding ukuran.' : 'Take non-contact photos with a scale reference beside the object.'}</li>
            <li>{lang === 'id' ? 'Catat wilayah umum secara tertutup (hindari unggahan GPS publik).' : 'Record only a coarse location privately (avoid public GPS posts).'}</li>
            <li>{lang === 'id' ? 'Laporkan secara profesional (dapat anonim) melalui menu Aduan di website ini.' : 'Submit a report (anonymously if desired) through the Report portal.'}</li>
          </ol>
        </section>

        <section className="print-break-inside-avoid mt-6">
          <h2 className="border-b border-[#D5CFC2] pb-1 font-serif text-lg font-semibold">
            {lang === 'id' ? '4. Glosarium Ringkas' : '4. Compact Glossary'}
          </h2>
          <dl className="mt-3 grid grid-cols-1 gap-2 text-[11px] sm:grid-cols-2">
            {Object.values(GLOSSARY).map((g) => (
              <div key={g.term} className="border-b border-[#EFECE3] pb-1.5">
                <dt className="font-semibold">{g.term}</dt>
                <dd className="text-[#5A564D]">{g.shortDef[lang]}</dd>
              </div>
            ))}
          </dl>
        </section>
      </article>
    </div>
  );
}
