import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { ExternalLink, Lock, MapPin } from 'lucide-react';
import { DesignationBadge, VisibilityBadge } from '../components/StatusPill';
import { getHeritageEditorialPlate } from '../data/editorialVisuals';
import { handleImgErrorWithFallback, isSafeExternalUrl } from '../lib/safeUrl';
import {
  HeritageForm,
  HeritageRecord,
  KALTIM_REGENCIES,
  Language,
  LegalStatus,
  SiteSettings,
} from '../types/strata';

interface ExploreMapPageProps {
  lang: Language;
  heritages: HeritageRecord[];
  settings?: SiteSettings;
  initialRegency?: string;
  initialForm?: string;
  initialQuery?: string;
  onNavigate: (hash: string) => void;
}

const FORMS: HeritageForm[] = ['Benda', 'Bangunan', 'Struktur', 'Situs', 'Kawasan'];
const LEGAL_STATUSES: LegalStatus[] = ['Cagar Budaya', 'ODCB'];

function getRecordedCode(item: HeritageRecord): string {
  const n = item.nomorTercatat;
  return n.idRegnas || n.nomorSK || n.nomorInventaris || n.nomorLainnya || '';
}

function getPrimaryPhoto(item: HeritageRecord) {
  return item.foto.find((f) => f.isPrimary) ?? item.foto[0] ?? null;
}

function hasValidCoords(item: HeritageRecord): boolean {
  return (
    typeof item.koordinat.lat === 'number' &&
    Number.isFinite(item.koordinat.lat) &&
    typeof item.koordinat.lng === 'number' &&
    Number.isFinite(item.koordinat.lng)
  );
}

function isItemRedacted(item: HeritageRecord): boolean {
  return (
    item.mapVisibility === 'terkabur_ketat' ||
    item.keteranganDetail.statusHukum === 'ODCB' ||
    Boolean(item.rawanPenjarahan)
  );
}

function getGoogleMapsUrl(item: HeritageRecord): string | null {
  if (isItemRedacted(item)) return null;
  if (item.mapsUrl && isSafeExternalUrl(item.mapsUrl)) return item.mapsUrl.trim();
  if (hasValidCoords(item)) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      `${item.koordinat.lat},${item.koordinat.lng}`
    )}`;
  }
  const q = `${item.nama}, ${item.keteranganDetail.kabKota}, Kalimantan Timur, Indonesia`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function ExploreMapPage({
  lang,
  heritages,
  settings,
  initialRegency = '',
  initialForm = '',
  initialQuery = '',
  onNavigate,
}: ExploreMapPageProps) {
  const [query, setQuery] = useState(initialQuery);
  const [regency, setRegency] = useState(initialRegency);
  const [formFilter, setFormFilter] = useState(initialForm);
  const [statusFilter, setStatusFilter] = useState('');
  const [viewMode, setViewMode] = useState<'table' | 'grid' | 'map'>('table');
  const [mapEngine, setMapEngine] = useState<'google' | 'leaflet'>('google');
  const [selectedSiteId, setSelectedSiteId] = useState<string | null>(null);
  const [mapOfflineFallback, setMapOfflineFallback] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    setRegency(initialRegency);
  }, [initialRegency]);

  useEffect(() => {
    setFormFilter(initialForm);
  }, [initialForm]);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return heritages.filter((item) => {
      if (regency && item.keteranganDetail.kabKota !== regency) return false;
      if (formFilter && item.keteranganDetail.jenisObjek !== formFilter) return false;
      if (statusFilter && item.keteranganDetail.statusHukum !== statusFilter) return false;
      if (q) {
        const hay = `${item.nama} ${item.keteranganDetail.kabKota} ${item.keteranganDetail.kecamatan} ${item.keteranganDetail.jenisObjek} ${item.deskripsi} ${getRecordedCode(item)}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [heritages, query, regency, formFilter, statusFilter]);

  const mappableCount = useMemo(
    () => filtered.filter((item) => hasValidCoords(item)).length,
    [filtered]
  );

  const selectedPublicSite = useMemo(() => {
    if (!selectedSiteId) return null;
    const found = filtered.find((item) => item.id === selectedSiteId);
    if (!found || isItemRedacted(found)) return null;
    return found;
  }, [filtered, selectedSiteId]);

  const googleEmbedInfo = useMemo(() => {
    if (selectedPublicSite) {
      const q = hasValidCoords(selectedPublicSite)
        ? `${selectedPublicSite.koordinat.lat},${selectedPublicSite.koordinat.lng}`
        : `${selectedPublicSite.nama}, ${selectedPublicSite.keteranganDetail.kabKota}, Kalimantan Timur, Indonesia`;
      return {
        label: selectedPublicSite.nama,
        sublabel: selectedPublicSite.keteranganDetail.kabKota,
        embedUrl: `https://maps.google.com/maps?q=${encodeURIComponent(q)}&z=14&output=embed`,
        externalUrl: getGoogleMapsUrl(selectedPublicSite) ?? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`,
      };
    }
    const regionQuery = regency ? `${regency}, Kalimantan Timur, Indonesia` : 'Kalimantan Timur, Indonesia';
    return {
      label: regency || 'Provinsi Kalimantan Timur',
      sublabel: lang === 'id' ? 'Cakupan peta wilayah' : 'Regional map overview',
      embedUrl: `https://maps.google.com/maps?q=${encodeURIComponent(regionQuery)}&z=${regency ? 10 : 7}&output=embed`,
      externalUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(regionQuery)}`,
    };
  }, [selectedPublicSite, regency, lang]);

  // Initialize Leaflet Map only when Peta -> Peta Pin (Leaflet) is active
  useEffect(() => {
    if (viewMode !== 'map' || mapEngine !== 'leaflet' || mapOfflineFallback) return;
    const container = mapContainerRef.current;
    if (!container) return;

    if (!mapRef.current) {
      try {
        const map = L.map(container, {
          center: [0.35, 116.6],
          zoom: 7,
          zoomControl: true,
          scrollWheelZoom: true,
        });
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; OpenStreetMap contributors',
          maxZoom: 18,
        }).addTo(map);
        layerGroupRef.current = L.layerGroup().addTo(map);
        mapRef.current = map;
      } catch {
        setMapOfflineFallback(true);
        return;
      }
    }

    const map = mapRef.current;
    const lg = layerGroupRef.current;
    if (!map || !lg) return;

    lg.clearLayers();
    const bounds: L.LatLngExpression[] = [];

    filtered.forEach((item) => {
      if (!hasValidCoords(item)) return;
      const lat = item.koordinat.lat as number;
      const lng = item.koordinat.lng as number;

      if (isItemRedacted(item)) {
        const radiusMeters = (item.radiusKaburKm ?? 10) * 1000;
        const seedOffset = ((item.id.charCodeAt(item.id.length - 1) % 7) - 3) * 0.015;
        const fuzzyLat = lat + seedOffset;
        const fuzzyLng = lng - seedOffset;

        const circle = L.circle([fuzzyLat, fuzzyLng], {
          radius: radiusMeters,
          color: '#8A2E26',
          weight: 1.5,
          dashArray: '5 5',
          fillColor: '#8A2E26',
          fillOpacity: 0.1,
        }).addTo(lg);

        circle.bindPopup(`
          <div style="min-width:210px;font-family:IBM Plex Sans,sans-serif">
            <div style="font-family:IBM Plex Mono,monospace;font-size:10px;color:#8A2E26;margin-bottom:4px">ZONA TERKABUR (±${item.radiusKaburKm ?? 10} km)</div>
            <div style="font-family:Newsreader,serif;font-size:16px;margin-bottom:4px">${escapeHtml(item.nama)}</div>
            <div style="font-size:12px;color:#59564E;margin-bottom:8px">${escapeHtml(item.keteranganDetail.kabKota)}</div>
            <div style="font-size:11px;margin-bottom:8px">Koordinat presisi disembunyikan demi perlindungan situs.</div>
            <a href="#/cagar/${encodeURIComponent(item.id)}" style="color:#144A3E;font-size:12px;text-decoration:underline">Buka Detail Objek</a>
          </div>
        `);
        bounds.push([fuzzyLat, fuzzyLng]);
      } else {
        const marker = L.circleMarker([lat, lng], {
          radius: 7,
          color: '#FFFFFF',
          weight: 2,
          fillColor: '#144A3E',
          fillOpacity: 1,
        }).addTo(lg);

        const gmapsHref = getGoogleMapsUrl(item);
        const mapsBtn = gmapsHref
          ? `<a href="${escapeHtml(gmapsHref)}" target="_blank" rel="noopener noreferrer" style="color:#59564E;font-size:12px;margin-left:12px;text-decoration:underline">Buka di Google Maps</a>`
          : '';
        marker.bindPopup(`
          <div style="min-width:220px;font-family:IBM Plex Sans,sans-serif">
            <div style="font-family:IBM Plex Mono,monospace;font-size:10px;color:#144A3E;margin-bottom:4px">${escapeHtml(item.keteranganDetail.jenisObjek.toUpperCase())}</div>
            <div style="font-family:Newsreader,serif;font-size:16px;margin-bottom:4px">${escapeHtml(item.nama)}</div>
            <div style="font-size:12px;color:#59564E;margin-bottom:8px">${escapeHtml(item.keteranganDetail.kabKota)}</div>
            <div>
              <a href="#/cagar/${encodeURIComponent(item.id)}" style="color:#144A3E;font-size:12px;text-decoration:underline">Detail Objek</a>
              ${mapsBtn}
            </div>
          </div>
        `);
        bounds.push([lat, lng]);
      }
    });

    if (bounds.length > 0) {
      map.fitBounds(L.latLngBounds(bounds).pad(0.18), { maxZoom: 11 });
    }
    setTimeout(() => map.invalidateSize(), 100);
  }, [filtered, viewMode, mapEngine, mapOfflineFallback]);

  useEffect(() => {
    if (viewMode !== 'map' || mapEngine !== 'leaflet') {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        layerGroupRef.current = null;
      }
    }
  }, [viewMode, mapEngine]);

  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        layerGroupRef.current = null;
      }
    };
  }, []);

  const resetFilters = () => {
    setQuery('');
    setRegency('');
    setFormFilter('');
    setStatusFilter('');
    setSelectedSiteId(null);
  };

  const countByRegency = (kab: string) =>
    heritages.filter((h) => h.keteranganDetail.kabKota === kab).length;

  return (
    <div className="mx-auto max-w-[1320px] px-5 py-12 md:px-10 md:py-16">
      {/* Page Title */}
      <div className="border-b border-[var(--border-divider)] pb-6">
        <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
          {lang === 'id'
            ? settings?.indexPageLabel || 'Arsip Cagar Budaya • Kalimantan Timur'
            : 'Cultural Heritage Archive • East Kalimantan'}
        </p>
        <div className="mt-2 flex flex-wrap items-baseline justify-between gap-4">
          <h1 className="font-serif text-[32px] font-normal text-[var(--text-primary)] md:text-[40px]">
            {lang === 'id'
              ? settings?.indexPageTitle || 'Indeks & Peta Cagar Budaya'
              : 'Heritage Index & Map'}
          </h1>
          <div className="font-mono text-[12px] tabular-nums text-[var(--text-secondary)]">
            {filtered.length} {lang === 'id' ? 'entri' : 'entries'} · {filtered.filter((h) => h.keteranganDetail.statusHukum === 'Cagar Budaya').length} CB · {filtered.filter((h) => h.keteranganDetail.statusHukum === 'ODCB').length} ODCB · {mappableCount} {lang === 'id' ? 'berkoordinat' : 'mapped'}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 border-b border-[var(--border-divider)] py-5 md:grid-cols-12 md:items-end">
        <div className="md:col-span-4">
          <label className="block font-mono text-[10px] uppercase tracking-[0.05em] text-[var(--text-secondary)]">
            {lang === 'id' ? 'Pencarian' : 'Search'}
          </label>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={lang === 'id' ? 'Nama objek, nomor tercatat, kecamatan...' : 'Name, recorded code, district...'}
            className="mt-1 w-full rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[14px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-emerald)]"
          />
        </div>

        <div className="md:col-span-3">
          <label className="block font-mono text-[10px] uppercase tracking-[0.05em] text-[var(--text-secondary)]">
            {lang === 'id' ? 'Kabupaten / Kota (10)' : 'Regency / City (10)'}
          </label>
          <select
            value={regency}
            onChange={(e) => {
              setRegency(e.target.value);
              setSelectedSiteId(null);
            }}
            className="mt-1 w-full rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[14px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-emerald)]"
          >
            <option value="">{lang === 'id' ? 'Semua Wilayah Kaltim' : 'All East Kalimantan'}</option>
            {KALTIM_REGENCIES.map((kab) => (
              <option key={kab} value={kab}>
                {kab} ({countByRegency(kab)})
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-2">
          <label className="block font-mono text-[10px] uppercase tracking-[0.05em] text-[var(--text-secondary)]">
            {lang === 'id' ? 'Bentuk' : 'Form'}
          </label>
          <select
            value={formFilter}
            onChange={(e) => setFormFilter(e.target.value)}
            className="mt-1 w-full rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[14px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-emerald)]"
          >
            <option value="">{lang === 'id' ? 'Semua (5)' : 'All (5)'}</option>
            {FORMS.map((f) => (
              <option key={f} value={f}>{f}</option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3">
          <label className="block font-mono text-[10px] uppercase tracking-[0.05em] text-[var(--text-secondary)]">
            {lang === 'id' ? 'Status Hukum' : 'Legal Status'}
          </label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="mt-1 w-full rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[14px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-emerald)]"
          >
            <option value="">{lang === 'id' ? 'Semua Status' : 'All Statuses'}</option>
            {LEGAL_STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
      </div>

      {/* View Mode Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-divider)] py-3">
        <div className="flex items-center gap-6">
          {(
            [
              { id: 'table', label: lang === 'id' ? 'Tabel Indeks' : 'Index Table' },
              { id: 'grid', label: lang === 'id' ? 'Grid Foto' : 'Photo Grid' },
              { id: 'map', label: lang === 'id' ? 'Peta & Google Maps' : 'Map & Google Maps' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setViewMode(tab.id)}
              className={`cursor-pointer border-b pb-1 text-[14px] transition-colors ${
                viewMode === tab.id
                  ? 'border-[var(--accent-emerald)] font-medium text-[var(--accent-emerald)]'
                  : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {(query || regency || formFilter || statusFilter) && (
          <button
            type="button"
            onClick={resetFilters}
            className="cursor-pointer font-mono text-[11px] text-[var(--text-secondary)] underline underline-offset-4 hover:text-[var(--text-primary)]"
          >
            {lang === 'id' ? 'Atur ulang filter' : 'Reset filters'}
          </button>
        )}
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="border-b border-[var(--border-divider)] py-16 text-center">
          <p className="font-mono text-[12px] text-[var(--text-secondary)]">0 {lang === 'id' ? 'entri tercatat' : 'entries recorded'}</p>
          <h2 className="mt-2 font-serif text-2xl font-normal text-[var(--text-primary)]">
            {regency
              ? `${regency} — ${lang === 'id' ? 'Belum ada entri tercatat' : 'No recorded entries yet'}`
              : lang === 'id'
                ? 'Tidak ada entri yang cocok dengan filter.'
                : 'No entries match your filters.'}
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-[14px] text-[var(--text-secondary)]">
            {lang === 'id'
              ? 'Belum ada data pada filter atau wilayah ini. Pengelola dapat menambahkan entri baru melalui panel Admin.'
              : 'There are no records matching this filter or region yet. Administrators can add new entries via the Admin panel.'}
          </p>
        </div>
      ) : viewMode === 'table' ? (
        /* TABEL INDEKS */
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] font-mono text-[11px] uppercase tracking-[0.05em] text-[var(--text-secondary)]">
                <th className="py-3 pr-4 font-medium">{lang === 'id' ? 'Nomor Tercatat' : 'Recorded No.'}</th>
                <th className="py-3 pr-4 font-medium">{lang === 'id' ? 'Nama Objek' : 'Object Name'}</th>
                <th className="py-3 pr-4 font-medium">{lang === 'id' ? 'Bentuk' : 'Form'}</th>
                <th className="py-3 pr-4 font-medium">{lang === 'id' ? 'Wilayah' : 'Regency / City'}</th>
                <th className="py-3 pr-4 font-medium">{lang === 'id' ? 'Status' : 'Status'}</th>
                <th className="py-3 font-medium">{lang === 'id' ? 'Peta' : 'Map'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-divider)]">
              {filtered.map((item) => {
                const code = getRecordedCode(item);
                const redacted = isItemRedacted(item);
                const gmapsUrl = getGoogleMapsUrl(item);
                return (
                  <tr
                    key={item.id}
                    onClick={() => onNavigate(`#/cagar/${encodeURIComponent(item.id)}`)}
                    className="cursor-pointer transition-colors hover:bg-[var(--bg-surface)]/70"
                  >
                    <td className="py-4 pr-4 font-mono text-[12px] tabular-nums text-[var(--text-secondary)]">
                      {code || '—'}
                    </td>
                    <td className="py-4 pr-4">
                      <div className="font-serif text-[17px] font-normal text-[var(--text-primary)]">
                        {item.nama}
                      </div>
                      {item.keteranganDetail.kecamatan && (
                        <div className="text-[12px] text-[var(--text-secondary)]">
                          {item.keteranganDetail.kecamatan}
                          {item.keteranganDetail.desaKelurahan ? `, ${item.keteranganDetail.desaKelurahan}` : ''}
                        </div>
                      )}
                    </td>
                    <td className="py-4 pr-4 font-mono text-[12px] text-[var(--text-secondary)]">
                      {item.keteranganDetail.jenisObjek}
                    </td>
                    <td className="py-4 pr-4 text-[13px] text-[var(--text-primary)]">
                      {item.keteranganDetail.kabKota}
                    </td>
                    <td className="py-4 pr-4">
                      <DesignationBadge status={item.keteranganDetail.statusHukum} />
                    </td>
                    <td className="py-4">
                      {redacted ? (
                        <VisibilityBadge visibility="terkabur_ketat" />
                      ) : gmapsUrl ? (
                        <a
                          href={gmapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--accent-emerald)] hover:underline"
                        >
                          <MapPin className="h-3 w-3" />
                          <span>Google Maps</span>
                        </a>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : viewMode === 'grid' ? (
        /* GRID FOTO */
        <div className="grid grid-cols-1 gap-8 py-8 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => {
            const photo = getPrimaryPhoto(item);
            const plate = getHeritageEditorialPlate(item);
            const code = getRecordedCode(item);
            const gmapsUrl = getGoogleMapsUrl(item);
            return (
              <article key={item.id} className="archive-card group flex flex-col overflow-hidden">
                <button
                  type="button"
                  onClick={() => onNavigate(`#/cagar/${encodeURIComponent(item.id)}`)}
                  className="relative block aspect-[4/3] w-full cursor-pointer overflow-hidden border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] text-left"
                >
                  <img
                    src={photo?.src || plate.src}
                    alt={photo?.caption || plate.alt}
                    referrerPolicy="no-referrer"
                    onError={(e) => handleImgErrorWithFallback(e, plate.src)}
                    className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                  />
                  {!photo && (
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent px-3 pb-2 pt-7">
                      <span className="font-mono text-[10px] text-[#EDE7DA]">
                        {lang === 'id' ? plate.labelId : plate.labelEn}
                      </span>
                    </div>
                  )}
                </button>
                <div className="flex flex-1 flex-col p-4">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[var(--text-secondary)]">
                  <span>{item.keteranganDetail.jenisObjek}</span>
                  {code && <span>· {code}</span>}
                </div>
                <h3 className="mt-1 font-serif text-[20px] font-normal text-[var(--text-primary)]">
                  <button
                    type="button"
                    onClick={() => onNavigate(`#/cagar/${encodeURIComponent(item.id)}`)}
                    className="cursor-pointer text-left hover:text-[var(--accent-emerald)]"
                  >
                    {item.nama}
                  </button>
                </h3>
                <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[var(--border-divider)] pt-2.5">
                  <span className="text-[13px] text-[var(--text-secondary)]">
                    {item.keteranganDetail.kabKota}
                  </span>
                  <div className="flex items-center gap-2.5">
                    {gmapsUrl && (
                      <a
                        href={gmapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-[10px] text-[var(--accent-emerald)] hover:underline"
                      >
                        <MapPin className="h-3 w-3" />
                        <span>Maps</span>
                      </a>
                    )}
                    <DesignationBadge status={item.keteranganDetail.statusHukum} />
                  </div>
                </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* PETA & GOOGLE MAPS */
        <div className="py-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0.5">
              <button
                type="button"
                onClick={() => setMapEngine('google')}
                className={`cursor-pointer rounded-[2px] px-3 py-1.5 font-mono text-[11px] transition-colors ${
                  mapEngine === 'google'
                    ? 'bg-[var(--bg-elevated)] font-medium text-[var(--accent-emerald)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Google Maps
              </button>
              <button
                type="button"
                onClick={() => setMapEngine('leaflet')}
                className={`cursor-pointer rounded-[2px] px-3 py-1.5 font-mono text-[11px] transition-colors ${
                  mapEngine === 'leaflet'
                    ? 'bg-[var(--bg-elevated)] font-medium text-[var(--accent-emerald)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Peta Pin (Leaflet)
              </button>
            </div>

            {mapEngine === 'google' ? (
              <a
                href={googleEmbedInfo.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-1.5 text-[12px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-emerald)] hover:text-[var(--accent-emerald)]"
              >
                <MapPin className="h-3.5 w-3.5 text-[var(--accent-emerald)]" />
                <span>{lang === 'id' ? 'Buka di Google Maps' : 'Open in Google Maps'}</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            ) : (
              <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                {mappableCount > 0
                  ? `${mappableCount} ${lang === 'id' ? 'entri berkoordinat ditampilkan.' : 'mapped entries shown.'}`
                  : lang === 'id'
                    ? 'Belum ada entri berkoordinat pada filter ini.'
                    : 'No mapped entries in this filter.'}
              </span>
            )}
          </div>

          {mapEngine === 'google' ? (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <div className="lg:col-span-8">
                <div className="overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                  <iframe
                    key={googleEmbedInfo.embedUrl}
                    title={`Google Maps — ${googleEmbedInfo.label}`}
                    src={googleEmbedInfo.embedUrl}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    className="h-[460px] w-full border-0"
                    allowFullScreen
                  />
                </div>
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-[var(--text-secondary)]">
                  <span>
                    {lang === 'id' ? 'Menampilkan:' : 'Showing:'} <strong className="text-[var(--text-primary)]">{googleEmbedInfo.label}</strong> ({googleEmbedInfo.sublabel})
                  </span>
                  {selectedPublicSite && (
                    <button
                      type="button"
                      onClick={() => setSelectedSiteId(null)}
                      className="cursor-pointer underline underline-offset-4 hover:text-[var(--accent-emerald)]"
                    >
                      {lang === 'id' ? 'Kembali ke tampilan wilayah' : 'Reset to region view'}
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-col border border-[var(--border-hairline)] bg-[var(--bg-elevated)] lg:col-span-4">
                <div className="border-b border-[var(--border-divider)] px-4 py-3 font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                  {lang === 'id' ? 'Pilih Lokasi Publik di Google Maps' : 'Select Public Site on Google Maps'}
                </div>
                <div className="max-h-[420px] divide-y divide-[var(--border-divider)] overflow-y-auto">
                  {filtered.map((item) => {
                    const redacted = isItemRedacted(item);
                    const isActive = selectedPublicSite?.id === item.id;
                    return (
                      <div key={item.id} className={`px-4 py-3 ${isActive ? 'bg-[var(--bg-surface)]' : ''}`}>
                        {redacted ? (
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="font-serif text-[16px] text-[var(--text-primary)]">{item.nama}</div>
                              <div className="mt-0.5 font-mono text-[10px] text-[var(--status-redacted-fg)] inline-flex items-center gap-1">
                                <Lock className="h-3 w-3" />
                                <span>{lang === 'id' ? 'Lokasi terlindungi (ODCB)' : 'Protected location (ODCB)'}</span>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => onNavigate(`#/cagar/${encodeURIComponent(item.id)}`)}
                              className="shrink-0 cursor-pointer font-mono text-[10px] text-[var(--text-secondary)] underline hover:text-[var(--accent-emerald)]"
                            >
                              Detail
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => setSelectedSiteId(item.id)}
                              className="cursor-pointer text-left"
                            >
                              <div className="font-serif text-[16px] text-[var(--text-primary)] hover:text-[var(--accent-emerald)]">
                                {item.nama}
                              </div>
                              <div className="text-[12px] text-[var(--text-secondary)]">
                                {item.keteranganDetail.kabKota} · {item.keteranganDetail.jenisObjek}
                              </div>
                            </button>
                            <a
                              href={getGoogleMapsUrl(item) ?? '#'}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Buka di Google Maps"
                              className="shrink-0 p-1 text-[var(--accent-emerald)] hover:opacity-80"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div>
              <div className="relative h-[460px] w-full overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                {mapOfflineFallback ? (
                  <div className="flex h-full flex-col items-center justify-center p-6 text-center text-[13px] text-[var(--text-secondary)]">
                    {lang === 'id'
                      ? 'Peta interaktif tidak dapat dimuat dalam kondisi luring. Silakan gunakan tampilan Tabel Indeks.'
                      : 'Interactive map is unavailable offline. Please use the Index Table view.'}
                  </div>
                ) : (
                  <div ref={mapContainerRef} className="h-full w-full" />
                )}
              </div>
            </div>
          )}

          <p className="mt-3 font-mono text-[11px] text-[var(--text-secondary)]">
            {lang === 'id'
              ? 'Entri berstatus ODCB dan zona rawan tidak menampilkan pin presisi atau tautan Google Maps publik.'
              : 'ODCB and vulnerable entries never expose precise pins or public Google Maps links.'}
          </p>
        </div>
      )}
    </div>
  );
}
