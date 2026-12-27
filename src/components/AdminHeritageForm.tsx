import { useState } from 'react';
import { ImagePlus, Star, Trash2, X } from 'lucide-react';
import { compressImageFile } from '../lib/imageCompress';
import { isHttpsOrDataUrl, isSafeExternalUrl } from '../lib/safeUrl';
import {
  HeritageForm,
  HeritagePhotoV3,
  HeritageRecord,
  KALTIM_REGENCIES,
  KaltimRegency,
  LegalStatus,
  SpatialVisibility,
  VerificationSourceStatus,
} from '../types/strata';

interface AdminHeritageFormProps {
  initial: HeritageRecord;
  showEmptyHint?: boolean;
  onSave: (record: HeritageRecord) => void;
  onCancel: () => void;
}

const FORMS: HeritageForm[] = ['Benda', 'Bangunan', 'Struktur', 'Situs', 'Kawasan'];
const LEGAL_STATUSES: LegalStatus[] = ['Cagar Budaya', 'ODCB'];

export function AdminHeritageForm({
  initial,
  showEmptyHint = false,
  onSave,
  onCancel,
}: AdminHeritageFormProps) {
  const [form, setForm] = useState<HeritageRecord>(() => ({
    ...initial,
    nomorTercatat: { ...initial.nomorTercatat },
    keteranganDetail: { ...initial.keteranganDetail },
    koordinat: { ...initial.koordinat },
    foto: initial.foto.map((p) => ({ ...p })),
  }));
  const [urlDraft, setUrlDraft] = useState('');
  const [captionDraft, setCaptionDraft] = useState('');
  const [creditDraft, setCreditDraft] = useState('');
  const [uploadNote, setUploadNote] = useState('');
  const [formError, setFormError] = useState('');

  const handleStatusHukumChange = (nextStatus: LegalStatus) => {
    setForm((prev) => {
      const mustBlur = nextStatus === 'ODCB' || prev.rawanPenjarahan;
      return {
        ...prev,
        keteranganDetail: { ...prev.keteranganDetail, statusHukum: nextStatus },
        mapVisibility: mustBlur ? 'terkabur_ketat' : prev.mapVisibility,
        radiusKaburKm: mustBlur ? (prev.radiusKaburKm ?? 10) : prev.radiusKaburKm,
        izinkanLensaAi: nextStatus === 'ODCB' ? false : prev.izinkanLensaAi,
      };
    });
  };

  const handleRawanChange = (rawan: boolean) => {
    setForm((prev) => {
      const mustBlur = rawan || prev.keteranganDetail.statusHukum === 'ODCB';
      return {
        ...prev,
        rawanPenjarahan: rawan,
        mapVisibility: mustBlur ? 'terkabur_ketat' : prev.mapVisibility,
        radiusKaburKm: mustBlur ? (prev.radiusKaburKm ?? 10) : prev.radiusKaburKm,
      };
    });
  };

  const handleUploadPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setUploadNote('Mengompresi dan menyiapkan foto untuk IndexedDB...');
    const added: HeritagePhotoV3[] = [];
    for (const file of files) {
      try {
        const compressed = await compressImageFile(file, 1200, 0.84);
        added.push({
          id: `f-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          src: compressed,
          caption: captionDraft.trim(),
          sumberFoto: '',
          kredit: creditDraft.trim(),
          tanggalFoto: '',
          isPrimary: form.foto.length === 0 && added.length === 0,
        });
      } catch {
        // skip unreadable file
      }
    }
    if (added.length > 0) {
      setForm((prev) => ({ ...prev, foto: [...prev.foto, ...added] }));
      setUploadNote(`${added.length} foto ditambahkan. Klik Simpan agar tersimpan permanen di IndexedDB.`);
    } else {
      setUploadNote('Tidak ada foto valid yang dapat dimuat.');
    }
    e.target.value = '';
  };

  const handleAddPhotoUrl = () => {
    const raw = urlDraft.trim();
    if (!raw) return;
    if (!isHttpsOrDataUrl(raw)) {
      setUploadNote('URL foto harus diawali https:// yang valid (atau data:image/...).');
      return;
    }
    const nextPhoto: HeritagePhotoV3 = {
      id: `f-${Date.now()}`,
      src: raw,
      caption: captionDraft.trim(),
      sumberFoto: '',
      kredit: creditDraft.trim(),
      tanggalFoto: '',
      isPrimary: form.foto.length === 0,
    };
    setForm((prev) => ({ ...prev, foto: [...prev.foto, nextPhoto] }));
    setUrlDraft('');
    setCaptionDraft('');
    setCreditDraft('');
    setUploadNote('');
  };

  const setPrimaryPhoto = (photoId: string) => {
    setForm((prev) => ({
      ...prev,
      foto: prev.foto.map((p) => ({ ...p, isPrimary: p.id === photoId })),
    }));
  };

  const updatePhotoMeta = (photoId: string, patch: Partial<HeritagePhotoV3>) => {
    setForm((prev) => ({
      ...prev,
      foto: prev.foto.map((p) => (p.id === photoId ? { ...p, ...patch } : p)),
    }));
  };

  const removePhoto = (photoId: string) => {
    setForm((prev) => {
      const rest = prev.foto.filter((p) => p.id !== photoId);
      if (rest.length > 0 && !rest.some((p) => p.isPrimary)) {
        rest[0] = { ...rest[0], isPrimary: true };
      }
      return { ...prev, foto: rest };
    });
  };

  const emptyClass = (val: string | number | null) =>
    showEmptyHint && (val === '' || val === null)
      ? 'border-[var(--status-odcb-border)]'
      : 'border-[var(--border-hairline)]';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!form.nama.trim()) {
      setFormError('Nama objek / situs wajib diisi.');
      return;
    }
    const locked = form.keteranganDetail.statusHukum === 'ODCB' || form.rawanPenjarahan;
    const rawMaps = form.mapsUrl.trim();
    if (!locked && rawMaps && !isSafeExternalUrl(rawMaps)) {
      setFormError('Tautan kustom Google Maps harus berupa URL https:// yang valid.');
      return;
    }
    onSave({
      ...form,
      nama: form.nama.trim(),
      mapsUrl: locked ? '' : rawMaps,
      mapVisibility: locked ? 'terkabur_ketat' : form.mapVisibility,
      radiusKaburKm: locked ? (form.radiusKaburKm ?? 10) : form.radiusKaburKm,
      updatedAt: new Date().toISOString(),
    });
  };

  const isLockedRedacted =
    form.keteranganDetail.statusHukum === 'ODCB' || form.rawanPenjarahan;

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-8 border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-6"
    >
      <div className="flex items-center justify-between border-b border-[var(--border-divider)] pb-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
            Formulir 4 Bagian · Cagar Budaya &amp; ODCB
          </p>
          <h3 className="mt-0.5 font-serif text-2xl font-normal text-[var(--text-primary)]">
            {initial.nama ? `Sunting: ${initial.nama}` : 'Tambah Entri Baru'}
          </h3>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="cursor-pointer p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          aria-label="Tutup formulir"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Nama Utama */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
        <div className="md:col-span-8">
          <label className="block font-mono text-[11px] uppercase text-[var(--text-secondary)]">
            Nama Objek / Situs / Kawasan *
          </label>
          <input
            type="text"
            required
            value={form.nama}
            onChange={(e) => setForm((p) => ({ ...p, nama: e.target.value }))}
            className="mt-1 w-full rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[14px] outline-none focus:border-[var(--accent-emerald)]"
          />
        </div>
        <div className="flex items-end pb-2 md:col-span-4">
          <label className="flex cursor-pointer items-center gap-2 text-[13px] text-[var(--text-primary)]">
            <input
              type="checkbox"
              checked={form.featuredHome}
              onChange={(e) => setForm((p) => ({ ...p, featuredHome: e.target.checked }))}
            />
            <span>Tampilkan di Pilihan Indeks Beranda</span>
          </label>
        </div>
      </div>

      {/* BAGIAN 1: NOMOR TERCATAT */}
      <fieldset className="space-y-4 border-t border-[var(--border-hairline)] pt-5">
        <legend className="pr-3 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--accent-emerald)]">
          1. Nomor Tercatat (Kosongkan jika belum ada)
        </legend>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-[12px] text-[var(--text-secondary)]">ID Regnas</label>
            <input
              type="text"
              value={form.nomorTercatat.idRegnas}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  nomorTercatat: { ...p.nomorTercatat, idRegnas: e.target.value },
                }))
              }
              className={`mt-1 w-full rounded-[2px] border bg-[var(--bg-canvas)] px-3 py-2 font-mono text-[13px] outline-none focus:border-[var(--accent-emerald)] ${emptyClass(form.nomorTercatat.idRegnas)}`}
            />
          </div>
          <div>
            <label className="block text-[12px] text-[var(--text-secondary)]">Nomor SK Penetapan</label>
            <input
              type="text"
              value={form.nomorTercatat.nomorSK}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  nomorTercatat: { ...p.nomorTercatat, nomorSK: e.target.value },
                }))
              }
              className={`mt-1 w-full rounded-[2px] border bg-[var(--bg-canvas)] px-3 py-2 font-mono text-[13px] outline-none focus:border-[var(--accent-emerald)] ${emptyClass(form.nomorTercatat.nomorSK)}`}
            />
          </div>
          <div>
            <label className="block text-[12px] text-[var(--text-secondary)]">Nomor Inventaris Lokal / BPCB</label>
            <input
              type="text"
              value={form.nomorTercatat.nomorInventaris}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  nomorTercatat: { ...p.nomorTercatat, nomorInventaris: e.target.value },
                }))
              }
              className={`mt-1 w-full rounded-[2px] border bg-[var(--bg-canvas)] px-3 py-2 font-mono text-[13px] outline-none focus:border-[var(--accent-emerald)] ${emptyClass(form.nomorTercatat.nomorInventaris)}`}
            />
          </div>
          <div>
            <label className="block text-[12px] text-[var(--text-secondary)]">Nomor Registrasi Lainnya</label>
            <input
              type="text"
              value={form.nomorTercatat.nomorLainnya}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  nomorTercatat: { ...p.nomorTercatat, nomorLainnya: e.target.value },
                }))
              }
              className={`mt-1 w-full rounded-[2px] border bg-[var(--bg-canvas)] px-3 py-2 font-mono text-[13px] outline-none focus:border-[var(--accent-emerald)] ${emptyClass(form.nomorTercatat.nomorLainnya)}`}
            />
          </div>
        </div>
      </fieldset>

      {/* BAGIAN 2: FOTO & KREDIT (MULTI-UPLOAD / INDEXEDDB) */}
      <fieldset className="space-y-4 border-t border-[var(--border-hairline)] pt-5">
        <legend className="pr-3 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--accent-emerald)]">
          2. Foto &amp; Kredit (Disimpan di IndexedDB)
        </legend>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            type="text"
            value={captionDraft}
            onChange={(e) => setCaptionDraft(e.target.value)}
            placeholder="Keterangan foto (opsional)"
            className="rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px] outline-none focus:border-[var(--accent-emerald)]"
          />
          <input
            type="text"
            value={creditDraft}
            onChange={(e) => setCreditDraft(e.target.value)}
            placeholder="Kredit fotografer / sumber"
            className="rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px] outline-none focus:border-[var(--accent-emerald)]"
          />
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-[2px] bg-[var(--accent-emerald)] px-3 py-2 text-[13px] font-medium text-white hover:bg-[var(--accent-emerald-hover)]">
            <ImagePlus className="h-4 w-4" />
            <span>Unggah Multi-Foto</span>
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => void handleUploadPhotos(e)}
              className="hidden"
            />
          </label>
        </div>

        <div className="flex gap-2">
          <input
            type="url"
            value={urlDraft}
            onChange={(e) => setUrlDraft(e.target.value)}
            placeholder="Atau tempel URL foto dokumentasi asli..."
            className="flex-1 rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px] outline-none focus:border-[var(--accent-emerald)]"
          />
          <button
            type="button"
            onClick={handleAddPhotoUrl}
            className="cursor-pointer rounded-[2px] border border-[var(--border-hairline)] px-4 py-2 text-[13px] hover:border-[var(--accent-emerald)]"
          >
            Tambah URL
          </button>
        </div>

        {uploadNote && (
          <p className="font-mono text-[11px] text-[var(--text-secondary)]">{uploadNote}</p>
        )}

        {/* Pilihan Mode Tampilan Foto & Video */}
        {form.foto.length > 1 && (
          <div className="flex items-center gap-3 rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
            <span className="font-mono text-[11px] uppercase text-[var(--text-secondary)]">Mode Tampilan Media:</span>
            <div className="flex gap-2 font-mono text-[11.5px]">
              {(['grid', 'carousel', '3d'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, carouselMode: mode }))}
                  className={`cursor-pointer rounded-[2px] px-2.5 py-1 uppercase ${
                    (form.carouselMode ?? 'grid') === mode
                      ? 'bg-[var(--accent-emerald)] font-medium text-white'
                      : 'border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {mode === 'grid' ? 'Grid Standar' : mode === 'carousel' ? 'Korsel Slider' : 'Korsel 3D'}
                </button>
              ))}
            </div>
          </div>
        )}

        {form.foto.length > 0 && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {form.foto.map((p) => (
              <div key={p.id} className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
                <div className="aspect-[4/3] w-full overflow-hidden border border-[var(--border-divider)] bg-black">
                  {p.mediaType === 'video' && p.videoUrl ? (
                    <video
                      src={p.videoUrl}
                      autoPlay
                      muted
                      loop
                      playsInline
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <img src={p.src} alt={p.caption || 'Foto arsip'} referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                  )}
                </div>
                <div className="mt-2 grid grid-cols-1 gap-2">
                  <div className="flex items-center gap-2 pt-1 font-mono text-[11.5px]">
                    <label className="flex cursor-pointer items-center gap-1.5">
                      <input
                        type="radio"
                        name={`media-type-${p.id}`}
                        checked={!p.mediaType || p.mediaType === 'image'}
                        onChange={() => updatePhotoMeta(p.id, { mediaType: 'image' })}
                      />
                      <span>Foto</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-1.5">
                      <input
                        type="radio"
                        name={`media-type-${p.id}`}
                        checked={p.mediaType === 'video'}
                        onChange={() => updatePhotoMeta(p.id, { mediaType: 'video' })}
                      />
                      <span>Video (Auto Play)</span>
                    </label>
                  </div>

                  {p.mediaType === 'video' && (
                    <input
                      type="url"
                      value={p.videoUrl ?? ''}
                      onChange={(e) => updatePhotoMeta(p.id, { videoUrl: e.target.value })}
                      placeholder="URL Video MP4 / WebM (https://...)"
                      className="rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-2 py-1 text-[12px]"
                    />
                  )}

                  <input
                    type="text"
                    value={p.caption}
                    onChange={(e) => updatePhotoMeta(p.id, { caption: e.target.value })}
                    placeholder="Caption / Nama Media"
                    className="rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-2 py-1 text-[12px]"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={p.sumberFoto}
                      onChange={(e) => updatePhotoMeta(p.id, { sumberFoto: e.target.value })}
                      placeholder="Sumber foto"
                      className="rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-2 py-1 text-[12px]"
                    />
                    <input
                      type="text"
                      value={p.kredit}
                      onChange={(e) => updatePhotoMeta(p.id, { kredit: e.target.value })}
                      placeholder="Kredit"
                      className="rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-2 py-1 text-[12px]"
                    />
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={() => setPrimaryPhoto(p.id)}
                      className={`inline-flex cursor-pointer items-center gap-1 font-mono text-[11px] ${
                        p.isPrimary ? 'text-[var(--accent-emerald)]' : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      <Star className="h-3.5 w-3.5" />
                      <span>{p.isPrimary ? 'Foto Utama' : 'Jadikan Utama'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => removePhoto(p.id)}
                      className="inline-flex cursor-pointer items-center gap-1 font-mono text-[11px] text-[var(--status-redacted-fg)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Hapus</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </fieldset>

      {/* BAGIAN 3: DESKRIPSI */}
      <fieldset className="space-y-3 border-t border-[var(--border-hairline)] pt-5">
        <legend className="pr-3 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--accent-emerald)]">
          3. Deskripsi Fisik &amp; Konteks Sejarah
        </legend>
        <textarea
          rows={5}
          value={form.deskripsi}
          onChange={(e) => setForm((p) => ({ ...p, deskripsi: e.target.value }))}
          className={`w-full rounded-[2px] border bg-[var(--bg-canvas)] px-3 py-2 text-[14px] leading-relaxed outline-none focus:border-[var(--accent-emerald)] ${emptyClass(form.deskripsi)}`}
        />
      </fieldset>

      {/* BAGIAN 4: KETERANGAN DETAIL, SUMBER & KEAMANAN SPASIAL */}
      <fieldset className="space-y-4 border-t border-[var(--border-hairline)] pt-5">
        <legend className="pr-3 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--accent-emerald)]">
          4. Keterangan Detail, Sumber &amp; Keamanan Spasial
        </legend>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-[12px] text-[var(--text-secondary)]">Jenis Objek (UU 11/2010)</label>
            <select
              value={form.keteranganDetail.jenisObjek}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  keteranganDetail: { ...p.keteranganDetail, jenisObjek: e.target.value as HeritageForm },
                }))
              }
              className="mt-1 w-full rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px]"
            >
              {FORMS.map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[12px] text-[var(--text-secondary)]">Status Hukum</label>
            <select
              value={form.keteranganDetail.statusHukum}
              onChange={(e) => handleStatusHukumChange(e.target.value as LegalStatus)}
              className="mt-1 w-full rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px]"
            >
              {LEGAL_STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[12px] text-[var(--text-secondary)]">Peringkat Penetapan</label>
            <select
              value={form.keteranganDetail.peringkatPenetapan}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  keteranganDetail: {
                    ...p.keteranganDetail,
                    peringkatPenetapan: e.target.value as '' | 'Nasional' | 'Provinsi' | 'Kabupaten/Kota',
                  },
                }))
              }
              className="mt-1 w-full rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px]"
            >
              <option value=""></option>
              <option value="Nasional">Nasional</option>
              <option value="Provinsi">Provinsi</option>
              <option value="Kabupaten/Kota">Kabupaten/Kota</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-[12px] text-[var(--text-secondary)]">Kabupaten / Kota (10 Kaltim)</label>
            <select
              value={form.keteranganDetail.kabKota}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  keteranganDetail: { ...p.keteranganDetail, kabKota: e.target.value as KaltimRegency },
                }))
              }
              className="mt-1 w-full rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px]"
            >
              {KALTIM_REGENCIES.map((kab) => (
                <option key={kab} value={kab}>{kab}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[12px] text-[var(--text-secondary)]">Kecamatan</label>
            <input
              type="text"
              value={form.keteranganDetail.kecamatan}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  keteranganDetail: { ...p.keteranganDetail, kecamatan: e.target.value },
                }))
              }
              className={`mt-1 w-full rounded-[2px] border bg-[var(--bg-canvas)] px-3 py-2 text-[13px] ${emptyClass(form.keteranganDetail.kecamatan)}`}
            />
          </div>
          <div>
            <label className="block text-[12px] text-[var(--text-secondary)]">Desa / Kelurahan</label>
            <input
              type="text"
              value={form.keteranganDetail.desaKelurahan}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  keteranganDetail: { ...p.keteranganDetail, desaKelurahan: e.target.value },
                }))
              }
              className={`mt-1 w-full rounded-[2px] border bg-[var(--bg-canvas)] px-3 py-2 text-[13px] ${emptyClass(form.keteranganDetail.desaKelurahan)}`}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-[12px] text-[var(--text-secondary)]">Lokasi / Alamat</label>
            <input
              type="text"
              value={form.keteranganDetail.lokasiAlamat}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  keteranganDetail: { ...p.keteranganDetail, lokasiAlamat: e.target.value },
                }))
              }
              className={`mt-1 w-full rounded-[2px] border bg-[var(--bg-canvas)] px-3 py-2 text-[13px] ${emptyClass(form.keteranganDetail.lokasiAlamat)}`}
            />
          </div>
          <div>
            <label className="block text-[12px] text-[var(--text-secondary)]">Periodisasi</label>
            <input
              type="text"
              value={form.keteranganDetail.periodisasi}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  keteranganDetail: { ...p.keteranganDetail, periodisasi: e.target.value },
                }))
              }
              className={`mt-1 w-full rounded-[2px] border bg-[var(--bg-canvas)] px-3 py-2 text-[13px] ${emptyClass(form.keteranganDetail.periodisasi)}`}
            />
          </div>
          <div>
            <label className="block text-[12px] text-[var(--text-secondary)]">Bahan / Material</label>
            <input
              type="text"
              value={form.keteranganDetail.bahanMaterial}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  keteranganDetail: { ...p.keteranganDetail, bahanMaterial: e.target.value },
                }))
              }
              className={`mt-1 w-full rounded-[2px] border bg-[var(--bg-canvas)] px-3 py-2 text-[13px] ${emptyClass(form.keteranganDetail.bahanMaterial)}`}
            />
          </div>
          <div>
            <label className="block text-[12px] text-[var(--text-secondary)]">Dimensi / Ukuran</label>
            <input
              type="text"
              value={form.keteranganDetail.dimensiUkuran}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  keteranganDetail: { ...p.keteranganDetail, dimensiUkuran: e.target.value },
                }))
              }
              className={`mt-1 w-full rounded-[2px] border bg-[var(--bg-canvas)] px-3 py-2 text-[13px] ${emptyClass(form.keteranganDetail.dimensiUkuran)}`}
            />
          </div>
          <div>
            <label className="block text-[12px] text-[var(--text-secondary)]">Jumlah Koleksi / Wadah</label>
            <input
              type="text"
              value={form.keteranganDetail.jumlahKoleksiWadah}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  keteranganDetail: { ...p.keteranganDetail, jumlahKoleksiWadah: e.target.value },
                }))
              }
              className={`mt-1 w-full rounded-[2px] border bg-[var(--bg-canvas)] px-3 py-2 text-[13px] ${emptyClass(form.keteranganDetail.jumlahKoleksiWadah)}`}
            />
          </div>
          <div>
            <label className="block text-[12px] text-[var(--text-secondary)]">Kondisi Fisik</label>
            <input
              type="text"
              value={form.keteranganDetail.kondisiFisik}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  keteranganDetail: { ...p.keteranganDetail, kondisiFisik: e.target.value },
                }))
              }
              className={`mt-1 w-full rounded-[2px] border bg-[var(--bg-canvas)] px-3 py-2 text-[13px] ${emptyClass(form.keteranganDetail.kondisiFisik)}`}
            />
          </div>
          <div>
            <label className="block text-[12px] text-[var(--text-secondary)]">Status Pengelolaan</label>
            <input
              type="text"
              value={form.keteranganDetail.statusPengelolaan}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  keteranganDetail: { ...p.keteranganDetail, statusPengelolaan: e.target.value },
                }))
              }
              className={`mt-1 w-full rounded-[2px] border bg-[var(--bg-canvas)] px-3 py-2 text-[13px] ${emptyClass(form.keteranganDetail.statusPengelolaan)}`}
            />
          </div>
          <div>
            <label className="block text-[12px] text-[var(--text-secondary)]">Ancaman Fisik</label>
            <input
              type="text"
              value={form.keteranganDetail.ancamanFisik}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  keteranganDetail: { ...p.keteranganDetail, ancamanFisik: e.target.value },
                }))
              }
              className={`mt-1 w-full rounded-[2px] border bg-[var(--bg-canvas)] px-3 py-2 text-[13px] ${emptyClass(form.keteranganDetail.ancamanFisik)}`}
            />
          </div>
        </div>

        {/* Atribusi Sumber */}
        <div className="grid grid-cols-1 gap-4 border-t border-[var(--border-divider)] pt-4 sm:grid-cols-12">
          <div className="sm:col-span-6">
            <label className="block text-[12px] text-[var(--text-secondary)]">Sumber Dokumen</label>
            <input
              type="text"
              value={form.sumberDokumen}
              onChange={(e) => setForm((p) => ({ ...p, sumberDokumen: e.target.value }))}
              className={`mt-1 w-full rounded-[2px] border bg-[var(--bg-canvas)] px-3 py-2 text-[13px] ${emptyClass(form.sumberDokumen)}`}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[12px] text-[var(--text-secondary)]">Tahun Sumber</label>
            <input
              type="number"
              min={1800}
              max={2100}
              value={form.tahunSumber ?? ''}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  tahunSumber: e.target.value ? Number(e.target.value) : null,
                }))
              }
              className={`mt-1 w-full rounded-[2px] border bg-[var(--bg-canvas)] px-3 py-2 font-mono text-[13px] ${emptyClass(form.tahunSumber)}`}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[12px] text-[var(--text-secondary)]">Halaman</label>
            <input
              type="text"
              value={form.sumberHalaman}
              onChange={(e) => setForm((p) => ({ ...p, sumberHalaman: e.target.value }))}
              className={`mt-1 w-full rounded-[2px] border bg-[var(--bg-canvas)] px-3 py-2 font-mono text-[13px] ${emptyClass(form.sumberHalaman)}`}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[12px] text-[var(--text-secondary)]">Verifikasi</label>
            <select
              value={form.verificationStatus}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  verificationStatus: e.target.value as VerificationSourceStatus,
                }))
              }
              className="mt-1 w-full rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-2 text-[12px]"
            >
              <option value="rujukan_dokumen_2020">Rujukan 2020</option>
              <option value="terverifikasi_terkini">Terverifikasi</option>
              <option value="input_admin">Input Admin</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-[12px] text-[var(--text-secondary)]">Catatan Status Data / Anomali</label>
            <textarea
              rows={2}
              value={form.catatanStatusData}
              onChange={(e) => setForm((p) => ({ ...p, catatanStatusData: e.target.value }))}
              className="mt-1 w-full rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px]"
            />
          </div>
          <div>
            <label className="block text-[12px] text-[var(--text-secondary)]">Etika Kunjungan</label>
            <textarea
              rows={2}
              value={form.etikaKunjungan}
              onChange={(e) => setForm((p) => ({ ...p, etikaKunjungan: e.target.value }))}
              className="mt-1 w-full rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px]"
            />
          </div>
        </div>

        {/* Keamanan Spasial */}
        <div className="space-y-3 border-t border-[var(--border-divider)] pt-4">
          <div className="flex flex-wrap items-center gap-6">
            <label className="flex cursor-pointer items-center gap-2 text-[13px] text-[var(--text-primary)]">
              <input
                type="checkbox"
                checked={form.rawanPenjarahan}
                onChange={(e) => handleRawanChange(e.target.checked)}
              />
              <span>Tandai rawan penjarahan (kunci Zona Terkabur)</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-[13px] text-[var(--text-primary)]">
              <input
                type="checkbox"
                checked={form.izinkanLensaAi}
                onChange={(e) => setForm((p) => ({ ...p, izinkanLensaAi: e.target.checked }))}
              />
              <span>Izinkan di Lensa Waktu</span>
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div>
              <label className="block text-[12px] text-[var(--text-secondary)]">Visibilitas Peta</label>
              <select
                disabled={isLockedRedacted}
                value={isLockedRedacted ? 'terkabur_ketat' : form.mapVisibility}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    mapVisibility: e.target.value as SpatialVisibility,
                  }))
                }
                className="mt-1 w-full rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px] disabled:opacity-60"
              >
                <option value="publik_presisi">Publik Presisi</option>
                <option value="terkabur_ketat">Zona Terkabur (Terkunci)</option>
              </select>
            </div>
            <div>
              <label className="block text-[12px] text-[var(--text-secondary)]">Latitude (opsional)</label>
              <input
                type="number"
                step="any"
                min={-5}
                max={5}
                value={form.koordinat.lat ?? ''}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    koordinat: {
                      ...p.koordinat,
                      lat: e.target.value === '' ? null : Number(e.target.value),
                    },
                  }))
                }
                className={`mt-1 w-full rounded-[2px] border bg-[var(--bg-canvas)] px-3 py-2 font-mono text-[13px] ${emptyClass(form.koordinat.lat)}`}
              />
            </div>
            <div>
              <label className="block text-[12px] text-[var(--text-secondary)]">Longitude (opsional)</label>
              <input
                type="number"
                step="any"
                min={113}
                max={120}
                value={form.koordinat.lng ?? ''}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    koordinat: {
                      ...p.koordinat,
                      lng: e.target.value === '' ? null : Number(e.target.value),
                    },
                  }))
                }
                className={`mt-1 w-full rounded-[2px] border bg-[var(--bg-canvas)] px-3 py-2 font-mono text-[13px] ${emptyClass(form.koordinat.lng)}`}
              />
            </div>
            <div>
              <label className="block text-[12px] text-[var(--text-secondary)]">Radius Kabur (km)</label>
              <input
                type="number"
                min={1}
                max={100}
                value={form.radiusKaburKm ?? ''}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    radiusKaburKm: e.target.value === '' ? null : Number(e.target.value),
                  }))
                }
                className="mt-1 w-full rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-[13px]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[12px] text-[var(--text-secondary)]">
              Tautan Kustom Google Maps (Opsional, khusus situs Publik Presisi, wajib https://)
            </label>
            <input
              type="url"
              disabled={isLockedRedacted}
              value={isLockedRedacted ? '' : form.mapsUrl}
              onChange={(e) => setForm((p) => ({ ...p, mapsUrl: e.target.value }))}
              placeholder={
                isLockedRedacted
                  ? 'Dinonaktifkan otomatis untuk entri ODCB / rawan penjarahan'
                  : 'https://maps.google.com/?q=...'
              }
              className="mt-1 w-full rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px] disabled:opacity-60"
            />
          </div>

          {isLockedRedacted && (
            <p className="font-mono text-[11px] text-[var(--status-redacted-fg)]">
              Otomatis terkunci ke Zona Terkabur karena berstatus ODCB atau rawan penjarahan. Koordinat tidak bocor ke peta publik maupun Ekspor JSON Aman Publik.
            </p>
          )}
        </div>
      </fieldset>

      {formError && (
        <p className="font-mono text-[12px] text-[var(--status-redacted-fg)]">{formError}</p>
      )}

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[var(--border-divider)] pt-5">
        <button
          type="button"
          onClick={onCancel}
          className="cursor-pointer rounded-[2px] border border-[var(--border-hairline)] px-4 py-2 text-[13px] text-[var(--text-primary)] hover:border-[var(--text-primary)]"
        >
          Batal
        </button>
        <button
          type="submit"
          className="cursor-pointer rounded-[2px] bg-[var(--accent-emerald)] px-5 py-2 text-[13px] font-medium text-white hover:bg-[var(--accent-emerald-hover)]"
        >
          Simpan Entri
        </button>
      </div>
    </form>
  );
}
