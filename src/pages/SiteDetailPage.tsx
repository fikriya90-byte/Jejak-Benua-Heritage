import { useEffect, useState } from 'react';
import { ArrowLeft, Check, Copy, ExternalLink, MapPin, Printer, X } from 'lucide-react';
import { DesignationBadge, VisibilityBadge } from '../components/StatusPill';
import { getHeritageEditorialPlate } from '../data/editorialVisuals';
import { buildCanonicalAppUrl } from '../lib/qrGenerator';
import { copyTextToClipboard, handleImgErrorWithFallback, isSafeExternalUrl } from '../lib/safeUrl';
import { HeritageRecord, Language } from '../types/strata';

interface SiteDetailPageProps {
  item: HeritageRecord | undefined;
  lang: Language;
  enableAiLens?: boolean;
  onNavigate: (hash: string) => void;
  onOpenQr: (title: string, url: string, subtitle?: string) => void;
}

type DetailTab = 'summary' | 'material' | 'source';

function SpecRow({ label, value }: { label: string; value: string }) {
  if (!value || !value.trim()) return null;
  return (
    <div className="grid grid-cols-1 gap-1 border-b border-[var(--border-divider)] py-3 sm:grid-cols-12 sm:gap-4">
      <dt className="font-mono text-[11px] uppercase tracking-[0.04em] text-[var(--text-secondary)] sm:col-span-4">
        {label}
      </dt>
      <dd className="text-[14px] leading-relaxed text-[var(--text-primary)] sm:col-span-8">
        {value}
      </dd>
    </div>
  );
}

export function SiteDetailPage({
  item,
  lang,
  enableAiLens = true,
  onNavigate,
  onOpenQr,
}: SiteDetailPageProps) {
  const [activeTab, setActiveTab] = useState<DetailTab>('summary');
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!lightboxUrl) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxUrl(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxUrl]);

  if (!item) {
    return (
      <div className="mx-auto max-w-[900px] px-5 py-20 text-center">
        <h1 className="font-serif text-3xl font-normal text-[var(--text-primary)]">
          {lang === 'id' ? 'Entri tidak ditemukan' : 'Entry not found'}
        </h1>
        <p className="mt-2 text-[14px] text-[var(--text-secondary)]">
          {lang === 'id'
            ? 'Data ini mungkin telah diperbarui atau dihapus oleh Admin.'
            : 'This record may have been updated or removed by an administrator.'}
        </p>
        <button
          type="button"
          onClick={() => onNavigate('#/indeks')}
          className="mt-6 cursor-pointer rounded-[2px] bg-[var(--accent-emerald)] px-5 py-2 text-[14px] text-white"
        >
          {lang === 'id' ? 'Kembali ke Indeks & Peta' : 'Back to Index & Map'}
        </button>
      </div>
    );
  }

  const nt = item.nomorTercatat;
  const kd = item.keteranganDetail;
  const hasRecordedNumbers = Boolean(
    nt.idRegnas || nt.nomorSK || nt.nomorInventaris || nt.nomorLainnya
  );
  const hasCoords =
    typeof item.koordinat.lat === 'number' && typeof item.koordinat.lng === 'number';
  const isRedacted =
    item.mapVisibility === 'terkabur_ketat' ||
    kd.statusHukum === 'ODCB' ||
    Boolean(item.rawanPenjarahan);

  const mapsQuery = hasCoords
    ? `${item.koordinat.lat},${item.koordinat.lng}`
    : `${item.nama}, ${kd.kabKota}, Kalimantan Timur, Indonesia`;
  const googleMapsUrl = isRedacted
    ? null
    : item.mapsUrl && isSafeExternalUrl(item.mapsUrl)
      ? item.mapsUrl.trim()
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapsQuery)}`;
  const googleMapsEmbedUrl = isRedacted
    ? null
    : `https://maps.google.com/maps?q=${encodeURIComponent(mapsQuery)}&z=${hasCoords ? 15 : 13}&output=embed`;

  const shareUrl = buildCanonicalAppUrl(`#/cagar/${encodeURIComponent(item.id)}`);

  const copyShare = async () => {
    const ok = await copyTextToClipboard(shareUrl);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } else {
      setCopied(false);
    }
  };

  const verificationLabel =
    item.verificationStatus === 'rujukan_dokumen_2020'
      ? 'Rujukan Dokumen 2020'
      : item.verificationStatus === 'terverifikasi_terkini'
        ? 'Terverifikasi Terkini'
        : 'Input Admin';

  return (
    <div className="mx-auto max-w-[1320px] px-5 py-10 md:px-10 md:py-14">
      <button
        type="button"
        onClick={() => onNavigate('#/indeks')}
        className="inline-flex cursor-pointer items-center gap-1.5 font-mono text-[12px] text-[var(--text-secondary)] hover:text-[var(--accent-emerald)]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>{lang === 'id' ? 'Indeks & Peta' : 'Index & Map'}</span>
      </button>

      <div className="mt-6 grid grid-cols-1 gap-12 lg:grid-cols-12">
        {/* Main Reading Column */}
        <article className="lg:col-span-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[12px] text-[var(--text-secondary)]">
              {kd.jenisObjek}
            </span>
            <DesignationBadge status={kd.statusHukum} />
            {isRedacted && <VisibilityBadge visibility="terkabur_ketat" />}
          </div>

          <h1 className="mt-3 font-serif text-[32px] font-normal leading-[1.15] text-[var(--text-primary)] md:text-[42px]">
            {item.nama}
          </h1>

          {/* Recorded numbers (only non-empty) */}
          {hasRecordedNumbers && (
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 border-y border-[var(--border-divider)] py-3 font-mono text-[12px] tabular-nums">
              {nt.idRegnas && (
                <div>
                  <span className="text-[var(--text-secondary)]">ID Regnas: </span>
                  <span className="text-[var(--text-primary)]">{nt.idRegnas}</span>
                </div>
              )}
              {nt.nomorSK && (
                <div>
                  <span className="text-[var(--text-secondary)]">SK: </span>
                  <span className="text-[var(--text-primary)]">{nt.nomorSK}</span>
                </div>
              )}
              {nt.nomorInventaris && (
                <div>
                  <span className="text-[var(--text-secondary)]">Inv.: </span>
                  <span className="text-[var(--text-primary)]">{nt.nomorInventaris}</span>
                </div>
              )}
              {nt.nomorLainnya && (
                <div>
                  <span className="text-[var(--text-secondary)]">No.: </span>
                  <span className="text-[var(--text-primary)]">{nt.nomorLainnya}</span>
                </div>
              )}
            </div>
          )}

          {/* Media Display: Grid, Carousel or 3D Carousel with Video Auto-play */}
          {item.foto.length > 0 ? (
            (() => {
              const mode = item.carouselMode || 'grid';
              const [activeIdx, setActiveIdx] = useState(0);

              if (mode === 'carousel' && item.foto.length > 1) {
                const curr = item.foto[activeIdx] || item.foto[0];
                return (
                  <div className="mt-8 space-y-3">
                    <div className="relative overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                      <div className="aspect-[16/10] w-full bg-black">
                        {curr.mediaType === 'video' && curr.videoUrl ? (
                          <video src={curr.videoUrl} autoPlay muted loop playsInline className="h-full w-full object-cover" />
                        ) : (
                          <img
                            src={curr.src}
                            alt={curr.caption || item.nama}
                            referrerPolicy="no-referrer"
                            onError={(e) => handleImgErrorWithFallback(e, getHeritageEditorialPlate(item).src)}
                            className="h-full w-full object-cover cursor-zoom-in"
                            onClick={() => setLightboxUrl(curr.src)}
                          />
                        )}
                      </div>
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent p-4 text-white">
                        <div className="font-serif text-[16px]">{curr.caption || item.nama}</div>
                        {(curr.sumberFoto || curr.kredit) && (
                          <div className="font-mono text-[11px] text-[#D0C7B8]">
                            {[curr.sumberFoto, curr.kredit].filter(Boolean).join(' · ')}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex gap-1.5 overflow-x-auto py-1">
                        {item.foto.map((p, idx) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setActiveIdx(idx)}
                            className={`h-12 w-16 shrink-0 cursor-pointer overflow-hidden border ${
                              activeIdx === idx ? 'border-[var(--accent-emerald)] ring-1 ring-[var(--accent-emerald)]' : 'border-[var(--border-hairline)] opacity-60'
                            }`}
                          >
                            <img src={p.src} alt={p.caption || ''} className="h-full w-full object-cover" />
                          </button>
                        ))}
                      </div>
                      <div className="flex gap-2 font-mono text-[12px]">
                        <button
                          type="button"
                          onClick={() => setActiveIdx((i) => (i === 0 ? item.foto.length - 1 : i - 1))}
                          className="cursor-pointer border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-1"
                        >
                          ← Prev
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveIdx((i) => (i === item.foto.length - 1 ? 0 : i + 1))}
                          className="cursor-pointer border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-1"
                        >
                          Next →
                        </button>
                      </div>
                    </div>
                  </div>
                );
              }

              if (mode === '3d' && item.foto.length > 1) {
                const curr = item.foto[activeIdx] || item.foto[0];
                return (
                  <div className="mt-8 space-y-4">
                    <div className="relative perspective-[1200px] overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-center">
                      <div className="mx-auto aspect-[16/10] max-w-[800px] transform-gpu transition-all duration-500 hover:rotate-y-2 hover:scale-[1.02] shadow-2xl bg-black overflow-hidden border border-[var(--accent-brass)]">
                        {curr.mediaType === 'video' && curr.videoUrl ? (
                          <video src={curr.videoUrl} autoPlay muted loop playsInline className="h-full w-full object-cover" />
                        ) : (
                          <img
                            src={curr.src}
                            alt={curr.caption || item.nama}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover cursor-zoom-in"
                            onClick={() => setLightboxUrl(curr.src)}
                          />
                        )}
                      </div>
                      <div className="mt-3 font-serif text-[18px] text-[var(--text-primary)]">
                        {curr.caption || `${item.nama} (Tampilan 3D Arsip)`}
                      </div>
                      {curr.kredit && (
                        <div className="font-mono text-[11px] text-[var(--text-secondary)]">Kredit: {curr.kredit}</div>
                      )}
                    </div>
                    <div className="flex justify-center gap-2">
                      {item.foto.map((p, idx) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setActiveIdx(idx)}
                          className={`cursor-pointer rounded-full px-3 py-1 font-mono text-[11px] ${
                            activeIdx === idx
                              ? 'bg-[var(--accent-emerald)] text-white'
                              : 'border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {idx + 1}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              }

              return (
                <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {item.foto.map((p, idx) => (
                    <figure
                      key={p.id}
                      className={idx === 0 && item.foto.length > 1 ? 'sm:col-span-2' : ''}
                    >
                      <div className="overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-surface)] bg-black">
                        {p.mediaType === 'video' && p.videoUrl ? (
                          <video src={p.videoUrl} autoPlay muted loop playsInline className="max-h-[440px] w-full object-cover" />
                        ) : (
                          <img
                            src={p.src}
                            alt={p.caption || item.nama}
                            referrerPolicy="no-referrer"
                            onError={(e) => handleImgErrorWithFallback(e, getHeritageEditorialPlate(item).src)}
                            className="max-h-[440px] w-full object-cover cursor-zoom-in"
                            onClick={() => setLightboxUrl(p.src)}
                          />
                        )}
                      </div>
                      {(p.caption || p.kredit || p.sumberFoto) && (
                        <figcaption className="mt-1.5 font-mono text-[11px] text-[var(--text-secondary)]">
                          {[p.caption, p.sumberFoto, p.kredit, p.tanggalFoto].filter(Boolean).join(' · ')}
                        </figcaption>
                      )}
                    </figure>
                  ))}
                </div>
              );
            })()
          ) : (
            (() => {
              const plate = getHeritageEditorialPlate(item);
              return (
                <figure className="mt-8">
                  <div className="relative overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                    <img
                      src={plate.src}
                      alt={plate.alt}
                      referrerPolicy="no-referrer"
                      className="max-h-[400px] w-full object-cover"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/72 via-black/25 to-transparent px-4 pb-3 pt-10"
                    >
                      <span className="font-mono text-[10.5px] text-[#EDE7DA]">
                        {lang === 'id' ? plate.labelId : plate.labelEn}
                      </span>
                    </div>
                  </div>
                  <figcaption className="mt-2 font-mono text-[11px] text-[var(--text-secondary)]">
                    {lang === 'id'
                      ? `${plate.noteId} Foto dokumentasi asli dapat ditambahkan melalui Admin CMS.`
                      : `${plate.labelEn}. Authentic field photos can be uploaded via Admin CMS.`}
                  </figcaption>
                </figure>
              );
            })()
          )}

          {/* 3 Unified Progressive Disclosure Tabs (no Wisatawan/Pelajar split) */}
          <div className="mt-10 border-b border-[var(--border-divider)]">
            <div className="flex flex-wrap gap-6" role="tablist">
              {(
                [
                  { id: 'summary', label: lang === 'id' ? 'Ringkasan & Kunjungan' : 'Summary & Visit' },
                  { id: 'material', label: lang === 'id' ? 'Catatan Material & Sejarah' : 'Material & History' },
                  { id: 'source', label: lang === 'id' ? 'Sumber & Status Data' : 'Source & Data Status' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`cursor-pointer border-b-2 pb-2.5 text-[14px] transition-colors ${
                    activeTab === tab.id
                      ? 'border-[var(--accent-emerald)] font-medium text-[var(--accent-emerald)]'
                      : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="py-6">
            {activeTab === 'summary' && (
              <div className="space-y-6">
                {item.deskripsi && (
                  <p className="whitespace-pre-line text-[16px] leading-relaxed text-[var(--text-primary)]">
                    {item.deskripsi}
                  </p>
                )}

                {item.etikaKunjungan && (
                  <div className="border-t border-[var(--border-divider)] pt-5">
                    <h2 className="font-mono text-[11px] uppercase tracking-[0.05em] text-[var(--text-secondary)]">
                      {lang === 'id' ? 'Etika Kunjungan & Perlindungan Fisik' : 'Visiting Ethics & Physical Protection'}
                    </h2>
                    <p className="mt-2 text-[14px] leading-relaxed text-[var(--text-primary)]">
                      {item.etikaKunjungan}
                    </p>
                  </div>
                )}

                <dl className="border-t border-[var(--border-divider)] pt-2">
                  <SpecRow label={lang === 'id' ? 'Kabupaten / Kota' : 'Regency / City'} value={kd.kabKota} />
                  <SpecRow label={lang === 'id' ? 'Kecamatan' : 'District'} value={kd.kecamatan} />
                  <SpecRow label={lang === 'id' ? 'Desa / Kelurahan' : 'Village'} value={kd.desaKelurahan} />
                  <SpecRow label={lang === 'id' ? 'Lokasi / Alamat' : 'Location'} value={kd.lokasiAlamat} />
                  <SpecRow label={lang === 'id' ? 'Status Pengelolaan' : 'Management'} value={kd.statusPengelolaan} />
                </dl>

                {!isRedacted && googleMapsEmbedUrl && googleMapsUrl && (
                  <div className="border-t border-[var(--border-divider)] pt-5">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <h2 className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.05em] text-[var(--text-secondary)]">
                        <MapPin className="h-3.5 w-3.5 text-[var(--accent-emerald)]" />
                        <span>{lang === 'id' ? 'Lokasi di Google Maps' : 'Location on Google Maps'}</span>
                      </h2>
                      <a
                        href={googleMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--accent-emerald)] hover:underline"
                      >
                        <span>{lang === 'id' ? 'Buka di Google Maps' : 'Open in Google Maps'}</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                    <div className="overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                      <iframe
                        title={`Google Maps — ${item.nama}`}
                        src={googleMapsEmbedUrl}
                        loading="lazy"
                        referrerPolicy="no-referrer-when-downgrade"
                        className="h-[280px] w-full border-0"
                        allowFullScreen
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'material' && (
              <dl>
                <SpecRow label={lang === 'id' ? 'Jenis Objek (UU 11/2010)' : 'Category'} value={kd.jenisObjek} />
                <SpecRow label={lang === 'id' ? 'Status Hukum' : 'Legal Status'} value={kd.statusHukum} />
                <SpecRow label={lang === 'id' ? 'Peringkat Penetapan' : 'Designation Level'} value={kd.peringkatPenetapan} />
                <SpecRow label={lang === 'id' ? 'Periodisasi' : 'Period'} value={kd.periodisasi} />
                <SpecRow label={lang === 'id' ? 'Bahan / Material' : 'Materials'} value={kd.bahanMaterial} />
                <SpecRow label={lang === 'id' ? 'Dimensi / Ukuran' : 'Dimensions'} value={kd.dimensiUkuran} />
                <SpecRow label={lang === 'id' ? 'Jumlah Koleksi / Wadah' : 'Collection Count'} value={kd.jumlahKoleksiWadah} />
                <SpecRow label={lang === 'id' ? 'Kondisi Fisik' : 'Physical Condition'} value={kd.kondisiFisik} />
                <SpecRow label={lang === 'id' ? 'Ancaman Fisik' : 'Physical Threats'} value={kd.ancamanFisik} />
                <SpecRow label={lang === 'id' ? 'Catatan Keterangan' : 'Notes'} value={kd.catatanKeterangan} />
              </dl>
            )}

            {activeTab === 'source' && (
              <dl>
                <SpecRow label={lang === 'id' ? 'Status Verifikasi' : 'Verification Status'} value={verificationLabel} />
                <SpecRow label={lang === 'id' ? 'Sumber Dokumen' : 'Source Document'} value={item.sumberDokumen} />
                <SpecRow label={lang === 'id' ? 'Tahun Sumber' : 'Source Year'} value={item.tahunSumber ? String(item.tahunSumber) : ''} />
                <SpecRow label={lang === 'id' ? 'Halaman / Tabel' : 'Page / Table'} value={item.sumberHalaman} />
                <SpecRow label={lang === 'id' ? 'Catatan Status Data' : 'Data Notes'} value={item.catatanStatusData} />
                <SpecRow
                  label={lang === 'id' ? 'Kebijakan Peta' : 'Map Policy'}
                  value={
                    isRedacted
                      ? `Zona Terkabur (±${item.radiusKaburKm ?? 10} km) — koordinat presisi tidak dipublikasikan`
                      : hasCoords
                        ? `${item.koordinat.lat}, ${item.koordinat.lng}`
                        : ''
                  }
                />
              </dl>
            )}
          </div>
        </article>

        {/* Minimal Right Metadata Sidebar */}
        <aside className="lg:col-span-4">
          <div className="border-t border-[var(--border-hairline)] pt-5 lg:sticky lg:top-24">
            <h2 className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
              {lang === 'id' ? 'Aksi & Tautan' : 'Actions & Links'}
            </h2>

            <div className="mt-4 flex flex-col gap-2.5">
              {!isRedacted && googleMapsUrl && (
                <a
                  href={googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-between rounded-[2px] border border-[var(--border-hairline)] px-4 py-2.5 text-[13px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-emerald)] hover:text-[var(--accent-emerald)]"
                >
                  <span className="inline-flex items-center gap-2">
                    <MapPin className="h-3.5 w-3.5 text-[var(--accent-emerald)]" />
                    <span>{lang === 'id' ? 'Buka di Google Maps' : 'Open in Google Maps'}</span>
                  </span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}

              {item.izinkanLensaAi && enableAiLens && (
                <button
                  type="button"
                  onClick={() => onNavigate(`#/lensa-waktu?site=${encodeURIComponent(item.id)}`)}
                  className="cursor-pointer rounded-[2px] bg-[var(--accent-emerald)] px-4 py-2.5 text-left text-[13px] font-medium text-white hover:bg-[var(--accent-emerald-hover)]"
                >
                  {lang === 'id' ? 'Buka di Lensa Waktu' : 'Open in Time Lens'}
                </button>
              )}

              <button
                type="button"
                onClick={() =>
                  onOpenQr(
                    item.nama,
                    shareUrl,
                    `${kd.kabKota} · ${kd.jenisObjek}`
                  )
                }
                className="flex cursor-pointer items-center justify-between rounded-[2px] border border-[var(--border-hairline)] px-4 py-2.5 text-[13px] text-[var(--text-primary)] hover:border-[var(--accent-emerald)]"
              >
                <span>{lang === 'id' ? 'Kartu QR A4' : 'A4 QR Card'}</span>
                <Printer className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={() => void copyShare()}
                className="flex cursor-pointer items-center justify-between rounded-[2px] border border-[var(--border-hairline)] px-4 py-2.5 text-[13px] text-[var(--text-primary)] hover:border-[var(--accent-emerald)]"
              >
                <span>{copied ? (lang === 'id' ? 'Tautan disalin' : 'Link copied') : (lang === 'id' ? 'Salin tautan arsip' : 'Copy record link')}</span>
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>

            {isRedacted && (
              <p className="mt-5 border-t border-[var(--border-divider)] pt-4 font-mono text-[11px] leading-relaxed text-[var(--status-redacted-fg)]">
                {lang === 'id'
                  ? 'Objek ini menerapkan perlindungan spasial Zona Terkabur. Koordinat presisi dan tautan navigasi titik tepat tidak ditampilkan.'
                  : 'This record applies strict spatial obfuscation. Precise coordinates and exact navigation links are withheld.'}
              </p>
            )}
          </div>
        </aside>
      </div>

      {/* Simple Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            className="absolute right-5 top-5 cursor-pointer bg-white/10 p-2 text-white hover:bg-white/20"
            aria-label="Tutup foto"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Pratinjau foto arsip"
            referrerPolicy="no-referrer"
            className="max-h-[90vh] max-w-[92vw] object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
