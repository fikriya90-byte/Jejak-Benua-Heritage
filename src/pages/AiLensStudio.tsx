import { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Download, RefreshCw, Upload } from 'lucide-react';
import {
  buildEthicalAiPrompt,
  EthicalGuardrails,
  exportDigitalPostcardPng,
  hasExternalImageApiConfig,
  renderLocalCanvasEffect,
} from '../services/aiPhotoService';
import { compressImageFile } from '../lib/imageCompress';
import { EDITORIAL_VISUALS } from '../data/editorialVisuals';
import { handleImgErrorWithFallback } from '../lib/safeUrl';
import { AiPreset, AiStyleFamily, HeritageRecord, Language, SiteSettings } from '../types/strata';

interface AiLensStudioProps {
  lang: Language;
  heritages: HeritageRecord[];
  presets: AiPreset[];
  settings?: SiteSettings;
  initialSiteId?: string;
}

export function AiLensStudio({ lang, heritages, presets, settings, initialSiteId }: AiLensStudioProps) {
  const allowedSites = useMemo(
    () => heritages.filter((h) => h.izinkanLensaAi),
    [heritages]
  );
  const activePresets = useMemo(() => presets.filter((p) => p.aktif), [presets]);

  const [siteId, setSiteId] = useState<string>(
    initialSiteId && allowedSites.some((s) => s.id === initialSiteId)
      ? initialSiteId
      : allowedSites[0]?.id ?? ''
  );
  const [family, setFamily] = useState<AiStyleFamily>('foto_jadul');
  const [presetId, setPresetId] = useState<string>(activePresets[0]?.id ?? '');
  const [sourcePhoto, setSourcePhoto] = useState<string | null>(null);
  const [resultPhoto, setResultPhoto] = useState<string | null>(null);
  const [intensity, setIntensity] = useState(85);
  const [comparePct, setComparePct] = useState(50);
  const [ratio, setRatio] = useState<'9:16' | '4:5' | '1:1'>('4:5');
  const [showPrompt, setShowPrompt] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [statusMsg, setStatusMsg] = useState<string>('');

  const [guards, setGuards] = useState<EthicalGuardrails>({
    preserveIdentity: true,
    lockHijab: true,
    clothingMode: 'keep_original',
    privacyConsent: false,
  });

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const selectedSite = allowedSites.find((s) => s.id === siteId) ?? allowedSites[0];
  const familyPresets = activePresets.filter((p) => p.family === family);
  const selectedPreset =
    familyPresets.find((p) => p.id === presetId) ?? familyPresets[0] ?? activePresets[0];

  const externalReady = hasExternalImageApiConfig();

  useEffect(() => {
    if (initialSiteId && allowedSites.some((s) => s.id === initialSiteId)) {
      setSiteId(initialSiteId);
    } else if (allowedSites.length > 0 && !allowedSites.some((s) => s.id === siteId)) {
      setSiteId(allowedSites[0].id);
    }
  }, [initialSiteId, allowedSites, siteId]);

  useEffect(() => {
    if (familyPresets.length > 0 && !familyPresets.some((p) => p.id === presetId)) {
      setPresetId(familyPresets[0].id);
    }
  }, [family, familyPresets, presetId]);

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const startCamera = async (nextFacing: 'user' | 'environment' = facingMode) => {
    stopCamera();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: nextFacing, width: { ideal: 1080 }, height: { ideal: 1080 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      setStatusMsg('');
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      }, 60);
    } catch {
      setStatusMsg('Kamera tidak tersedia atau izin ditolak. Silakan unggah foto dari perangkat.');
    }
  };

  const captureFromCamera = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 720;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    setSourcePhoto(dataUrl);
    setResultPhoto(null);
    stopCamera();
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 1080, 0.88);
      setSourcePhoto(compressed);
      setResultPhoto(null);
      setStatusMsg('');
    } catch {
      setStatusMsg('Gagal memproses berkas foto. Gunakan PNG, JPEG, atau WebP.');
    }
  };

  const ethicalPrompt = useMemo(() => {
    if (!selectedSite || !selectedPreset) return '';
    return buildEthicalAiPrompt(selectedSite, selectedPreset, guards);
  }, [selectedSite, selectedPreset, guards]);

  const handleGenerate = async () => {
    if (!sourcePhoto || !selectedSite || !selectedPreset) return;
    if (!guards.privacyConsent) {
      setStatusMsg('Centang persetujuan privasi (prinsip UU PDP) sebelum memproses foto.');
      return;
    }
    setProcessing(true);
    setStatusMsg('');
    try {
      const primary =
        selectedSite.foto.find((f) => f.isPrimary)?.src ?? selectedSite.foto[0]?.src;
      const out = await renderLocalCanvasEffect(
        sourcePhoto,
        selectedPreset,
        intensity / 100,
        primary
      );
      setResultPhoto(out);
      setStatusMsg(
        externalReady
          ? 'Pemrosesan dilakukan secara lokal melalui Canvas peramban untuk menjaga keamanan kunci dan privasi foto.'
          : 'Selesai diproses secara lokal di peramban (Canvas lokal — wajah dan penutup kepala tetap utuh).'
      );
    } catch (err) {
      setStatusMsg(`Gagal memproses: ${err instanceof Error ? err.message : 'kesalahan tak terduga'}`);
    } finally {
      setProcessing(false);
    }
  };

  const handleDownloadPostcard = async () => {
    if (!resultPhoto || !selectedSite || !selectedPreset) return;
    try {
      const deepLink = `${window.location.origin}${window.location.pathname}#/cagar/${encodeURIComponent(selectedSite.id)}`;
      const pngUrl = await exportDigitalPostcardPng(resultPhoto, {
        ratio,
        site: selectedSite,
        preset: selectedPreset,
        isLocalCanvasMode: true,
        deepLink,
      });
      const a = document.createElement('a');
      a.href = pngUrl;
      a.download = `jejak-benua-kartupos-${selectedSite.id}-${ratio.replace(':', 'x')}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err) {
      setStatusMsg(`Gagal mengekspor kartu pos: ${err instanceof Error ? err.message : 'kesalahan kanvas'}`);
    }
  };

  return (
    <div className="mx-auto max-w-[1320px] px-5 py-10 md:px-10 md:py-14">
      <div className="relative overflow-hidden border border-[var(--border-hairline)] bg-[#141A16]">
        <img
          src={settings?.bannerAiLensUrl || EDITORIAL_VISUALS.archivalDesk.src}
          alt={EDITORIAL_VISUALS.archivalDesk.alt}
          referrerPolicy="no-referrer"
          onError={(e) => handleImgErrorWithFallback(e, EDITORIAL_VISUALS.archivalDesk.src)}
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
                ? settings?.aiLensLabel || 'Studio Dokumentasi Kreatif · Canvas Lokal'
                : 'Creative Visual Studio · Local Canvas'}
            </p>
            <h1 className="mt-2 font-serif text-[30px] font-normal text-[#FAF7F0] md:text-[40px]">
              {lang === 'id' ? settings?.aiLensTitle || 'Lensa Waktu' : 'Time Lens'}
            </h1>
            <p className="mt-2 max-w-2xl text-[14.5px] leading-relaxed text-[#E4DFD4]">
              {lang === 'id'
                ? settings?.aiLensDesc ||
                  'Olahan visual bertema arsip masa lalu maupun ilustrasi editorial klasik dengan pengunci identitas wajah asli, hijab/penutup kepala, dan busana sopan.'
                : 'Archival toning and classic editorial illustration studio with strict identity, headwear, and attire protections.'}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Left Controls */}
        <div className="space-y-8 lg:col-span-5">
          {/* 1. Foto */}
          <div className="border-t border-[var(--border-hairline)] pt-4">
            <h2 className="font-mono text-[11px] uppercase tracking-[0.05em] text-[var(--text-secondary)]">
              1. Ambil atau Unggah Foto
            </h2>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => void startCamera(facingMode)}
                className="flex cursor-pointer items-center justify-center gap-2 rounded-[2px] border border-[var(--border-hairline)] px-3 py-2.5 text-[13px] text-[var(--text-primary)] hover:border-[var(--accent-emerald)]"
              >
                <Camera className="h-4 w-4" />
                <span>Kamera</span>
              </button>
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-[2px] bg-[var(--accent-emerald)] px-3 py-2.5 text-[13px] font-medium text-white hover:bg-[var(--accent-emerald-hover)]">
                <Upload className="h-4 w-4" />
                <span>Unggah Foto</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleUpload(e)}
                  className="hidden"
                />
              </label>
            </div>

            {cameraActive && (
              <div className="mt-3 space-y-2 border border-[var(--border-hairline)] p-2">
                <video ref={videoRef} playsInline muted className="w-full bg-black object-cover" />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={captureFromCamera}
                    className="flex-1 cursor-pointer rounded-[2px] bg-[var(--accent-emerald)] py-2 text-[12px] font-medium text-white"
                  >
                    Ambil Gambar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = facingMode === 'user' ? 'environment' : 'user';
                      setFacingMode(next);
                      void startCamera(next);
                    }}
                    className="cursor-pointer rounded-[2px] border border-[var(--border-hairline)] px-3 py-2 text-[12px]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="cursor-pointer rounded-[2px] border border-[var(--border-hairline)] px-3 py-2 text-[12px]"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 2. Objek & Gaya */}
          <div className="border-t border-[var(--border-hairline)] pt-4 space-y-4">
            <h2 className="font-mono text-[11px] uppercase tracking-[0.05em] text-[var(--text-secondary)]">
              2. Lokasi Acuan &amp; Gaya Visual
            </h2>

            <div>
              <label className="block text-[12px] text-[var(--text-secondary)]">Situs / Kawasan Acuan (Kalimantan Timur)</label>
              {allowedSites.length === 0 ? (
                <p className="mt-1 rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 font-mono text-[11px] text-[var(--text-secondary)]">
                  Belum ada entri cagar budaya yang mengaktifkan Lensa Waktu di CMS Admin.
                </p>
              ) : (
                <select
                  value={siteId}
                  onChange={(e) => setSiteId(e.target.value)}
                  className="mt-1 w-full rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[14px] outline-none focus:border-[var(--accent-emerald)]"
                >
                  {allowedSites.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nama} ({s.keteranganDetail.kabKota})
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="flex gap-4 border-b border-[var(--border-divider)]">
              {(
                [
                  { id: 'foto_jadul', label: 'Foto Jadul / Arsip' },
                  { id: 'karikatur_editorial', label: 'Ilustrasi / Karikatur Klasik' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFamily(tab.id)}
                  className={`cursor-pointer border-b-2 pb-2 text-[13px] ${
                    family === tab.id
                      ? 'border-[var(--accent-emerald)] font-medium text-[var(--accent-emerald)]'
                      : 'border-transparent text-[var(--text-secondary)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="space-y-2">
              {familyPresets.length === 0 ? (
                <p className="rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 font-mono text-[11px] text-[var(--text-secondary)]">
                  Belum ada preset aktif untuk kategori gaya ini.
                </p>
              ) : (
                familyPresets.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPresetId(p.id)}
                    className={`block w-full cursor-pointer border px-3 py-2.5 text-left transition-colors ${
                      selectedPreset?.id === p.id
                        ? 'border-[var(--accent-emerald)] bg-[var(--bg-surface)]'
                        : 'border-[var(--border-hairline)] hover:border-[var(--text-secondary)]'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[14px] font-medium text-[var(--text-primary)]">{p.nama}</span>
                      <span className="font-mono text-[10px] text-[var(--text-secondary)]">{p.eraLabel}</span>
                    </div>
                    <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">{p.deskripsi}</p>
                  </button>
                ))
              )}
            </div>

            <div>
              <div className="flex justify-between font-mono text-[11px] text-[var(--text-secondary)]">
                <span>Intensitas Olahan</span>
                <span>{intensity}%</span>
              </div>
              <input
                type="range"
                min={20}
                max={100}
                value={intensity}
                onChange={(e) => setIntensity(Number(e.target.value))}
                className="strata-range mt-2"
              />
            </div>
          </div>

          {/* 3. Pengunci Etika & Privasi */}
          <div className="border-t border-[var(--border-hairline)] pt-4 space-y-3">
            <h2 className="font-mono text-[11px] uppercase tracking-[0.05em] text-[var(--text-secondary)]">
              3. Pengunci Etika &amp; Privasi
            </h2>
            <label className="flex items-start gap-2.5 text-[13px] text-[var(--text-primary)]">
              <input
                type="checkbox"
                checked={guards.preserveIdentity}
                onChange={(e) => setGuards((g) => ({ ...g, preserveIdentity: e.target.checked }))}
                className="mt-1"
              />
              <span>Pertahankan identitas &amp; kemiripan wajah asli</span>
            </label>
            <label className="flex items-start gap-2.5 text-[13px] text-[var(--text-primary)]">
              <input
                type="checkbox"
                checked={guards.lockHijab}
                onChange={(e) => setGuards((g) => ({ ...g, lockHijab: e.target.checked }))}
                className="mt-1"
              />
              <span>Kunci hijab / penutup kepala tetap utuh dan sopan</span>
            </label>
            <div className="flex items-center gap-3 pt-1">
              <span className="text-[12px] text-[var(--text-secondary)]">Busana:</span>
              <select
                value={guards.clothingMode}
                onChange={(e) =>
                  setGuards((g) => ({
                    ...g,
                    clothingMode: e.target.value as 'keep_original' | 'modest_era',
                  }))
                }
                className="rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-2 py-1 text-[12px]"
              >
                <option value="keep_original">Pertahankan asli</option>
                <option value="modest_era">Sopan selaras era</option>
              </select>
            </div>
            <label className="flex items-start gap-2.5 border-t border-[var(--border-divider)] pt-3 text-[13px] text-[var(--text-primary)]">
              <input
                type="checkbox"
                checked={guards.privacyConsent}
                onChange={(e) => setGuards((g) => ({ ...g, privacyConsent: e.target.checked }))}
                className="mt-1"
              />
              <span>Saya menyetujui pemrosesan foto secara lokal di peramban ini (prinsip UU PDP).</span>
            </label>

            <button
              type="button"
              disabled={!sourcePhoto || processing || !selectedSite}
              onClick={() => void handleGenerate()}
              className="mt-2 w-full cursor-pointer rounded-[2px] bg-[var(--accent-emerald)] py-2.5 text-[14px] font-medium text-white transition-colors hover:bg-[var(--accent-emerald-hover)] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {processing ? 'Memproses...' : 'Proses Olahan Visual (Canvas Lokal)'}
            </button>

            {statusMsg && (
              <p className="font-mono text-[11px] leading-relaxed text-[var(--text-secondary)]">
                {statusMsg}
              </p>
            )}
          </div>
        </div>

        {/* Right Preview & Export */}
        <div className="lg:col-span-7">
          <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-6">
            {!sourcePhoto ? (
              <div className="flex aspect-[4/3] w-full flex-col items-center justify-center border border-dashed border-[var(--border-hairline)] p-6 text-center">
                <p className="font-mono text-[12px] text-[var(--text-secondary)]">
                  Belum ada foto dimuat.
                </p>
                <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                  Gunakan kamera atau unggah foto untuk melihat pratinjau sebelum &amp; sesudah.
                </p>
              </div>
            ) : resultPhoto ? (
              <div className="space-y-4">
                <div className="relative aspect-[4/3] w-full overflow-hidden border border-[var(--border-hairline)] bg-black">
                  <img
                    src={resultPhoto}
                    alt="Hasil olahan visual"
                    className="h-full w-full object-contain"
                  />
                  <div
                    className="absolute inset-y-0 left-0 overflow-hidden border-r border-white"
                    style={{ width: `${comparePct}%` }}
                  >
                    <img
                      src={sourcePhoto}
                      alt="Foto asli"
                      className="h-full w-full object-contain"
                      style={{ maxWidth: 'none', width: `${10000 / Math.max(1, comparePct)}%` }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between font-mono text-[11px] text-[var(--text-secondary)]">
                    <span>Asli ({comparePct}%)</span>
                    <span>Hasil Olahan</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={comparePct}
                    onChange={(e) => setComparePct(Number(e.target.value))}
                    className="strata-range mt-1.5"
                  />
                </div>
                <p className="font-mono text-[11px] text-[var(--status-odcb-fg)]">
                  Visualisasi Kreatif AI • Bukan Foto Sejarah Asli (Canvas Lokal)
                </p>
              </div>
            ) : (
              <div className="aspect-[4/3] w-full overflow-hidden border border-[var(--border-hairline)] bg-black">
                <img
                  src={sourcePhoto}
                  alt="Pratinjau foto asli"
                  className="h-full w-full object-contain"
                />
              </div>
            )}
          </div>

          {/* Export Postcard PNG */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-divider)] pt-5">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] text-[var(--text-secondary)]">Rasio Kartu Pos:</span>
              {(['4:5', '9:16', '1:1'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRatio(r)}
                  className={`cursor-pointer border px-2.5 py-1 font-mono text-[11px] ${
                    ratio === r
                      ? 'border-[var(--accent-emerald)] text-[var(--accent-emerald)]'
                      : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={!resultPhoto || !selectedSite}
              onClick={() => void handleDownloadPostcard()}
              className="inline-flex cursor-pointer items-center gap-2 rounded-[2px] border border-[var(--accent-emerald)] px-4 py-2 text-[13px] font-medium text-[var(--accent-emerald)] hover:bg-[var(--accent-emerald)] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Download className="h-4 w-4" />
              <span>Unduh Kartu Pos PNG + QR</span>
            </button>
          </div>

          {/* Expandable ethical prompt */}
          <div className="mt-6 border-t border-[var(--border-divider)] pt-4">
            <button
              type="button"
              onClick={() => setShowPrompt((s) => !s)}
              className="cursor-pointer font-mono text-[11px] text-[var(--text-secondary)] underline underline-offset-4 hover:text-[var(--text-primary)]"
            >
              {showPrompt ? 'Sembunyikan instruksi etika' : 'Lihat instruksi etika & prompt'}
            </button>
            {showPrompt && (
              <pre className="mt-3 overflow-x-auto whitespace-pre-wrap border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-4 font-mono text-[11px] leading-relaxed text-[var(--text-secondary)]">
                {ethicalPrompt}
              </pre>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
