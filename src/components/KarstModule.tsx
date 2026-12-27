import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, QrCode, RotateCcw, Upload } from 'lucide-react';
import { KARST_COST_ALLOCATION_DEMO, KARST_LOCUS } from '../data/karstData';
import { computeKarstMetrics, createBaseKarstCanvas, fbmNoise } from '../lib/karstModel';
import { AudienceMode, FieldNote, KarstParameters, KarstScenario, Language } from '../types/heritage';
import { FieldNotesBox } from './FieldNotesBox';
import { GlossTerm } from './GlossTerm';
import { StatusBadge } from './StatusBadge';

type KarstLayer = 'normal' | 'spectral' | 'uncertainty';

interface KarstModuleProps {
  mode: AudienceMode;
  lang: Language;
  scenarios: KarstScenario[];
  passedQuizzes: string[];
  notes: FieldNote[];
  onPassQuiz: (id: string) => void;
  onAddNote: (moduleKey: string, text: string) => void;
  onDeleteNote: (id: string) => void;
  onBack: () => void;
  onOpenQr: () => void;
}

const DEFAULT_PARAMS: KarstParameters = {
  yearsAhead: 8,
  canopyCoverPct: 70,
  humidityVolatility: 32,
  co2LoadIndex: 35,
};

export function KarstModule({
  mode,
  lang,
  scenarios,
  passedQuizzes,
  notes,
  onPassQuiz,
  onAddNote,
  onDeleteNote,
  onBack,
  onOpenQr,
}: KarstModuleProps) {
  const [params, setParams] = useState<KarstParameters>(DEFAULT_PARAMS);
  const [layer, setLayer] = useState<KarstLayer>('normal');
  const [activeScenarioId, setActiveScenarioId] = useState<string>(scenarios[0]?.id ?? '');
  const [quizFeedback, setQuizFeedback] = useState<string>('');
  const [uploadedName, setUploadedName] = useState<string | null>(null);
  const [customImgEl, setCustomImgEl] = useState<HTMLImageElement | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const baseCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const metrics = useMemo(() => computeKarstMetrics(params), [params]);
  const activeScenario = scenarios.find((s) => s.id === activeScenarioId) ?? scenarios[0];

  // Siapkan kanvas dasar prosedural sekali
  useEffect(() => {
    baseCanvasRef.current = createBaseKarstCanvas(640, 400);
  }, []);

  // Gambar ulang lapisan visual secara real-time saat parameter/lapisan berubah
  useEffect(() => {
    const canvas = canvasRef.current;
    const base = baseCanvasRef.current;
    if (!canvas || !base) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // 1. Dasar: citra lokal pengguna atau dinding batu prosedural
    if (customImgEl) {
      ctx.fillStyle = '#2a2824';
      ctx.fillRect(0, 0, w, h);
      const scale = Math.min(w / customImgEl.width, h / customImgEl.height);
      const dw = customImgEl.width * scale;
      const dh = customImgEl.height * scale;
      ctx.drawImage(customImgEl, (w - dw) / 2, (h - dh) / 2, dw, dh);
    } else {
      ctx.drawImage(base, 0, 0, w, h);
    }

    const lossFrac = metrics.pigmentLossPct / 100;
    const bioIntensity = Math.min(1, metrics.biofilmRatePerYear / 2.6) * (0.25 + 0.75 * (params.yearsAhead / 25));

    // Efek pengelupasan pigmen/degradasi visual halus pada cahaya normal & spektral
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        const nx = x / w;
        const ny = y / h;
        const field = fbmNoise(nx * 10 + 1.3, ny * 8 + 0.7);
        const micro = fbmNoise(nx * 24, ny * 22);

        if (layer === 'normal') {
          // Simulasi pengelupasan kalsit & bercak kelembapan seiring waktu
          const flakeMask = field < lossFrac * 1.15 && micro > 0.35;
          if (flakeMask && params.yearsAhead > 0) {
            const blend = Math.min(0.85, (lossFrac * 1.15 - field) * 3.1);
            d[idx] = d[idx] * (1 - blend) + 194 * blend;
            d[idx + 1] = d[idx + 1] * (1 - blend) + 188 * blend;
            d[idx + 2] = d[idx + 2] * (1 - blend) + 174 * blend;
          }
          // Koloni biofilm gelap-kehijauan di tepian lembap
          if (ny > 0.62 || nx < 0.22) {
            const edge = Math.max(0, (ny - 0.62) / 0.38, (0.22 - nx) / 0.22);
            const bio = edge * bioIntensity * (micro > 0.44 ? 0.55 : 0.15);
            d[idx] = d[idx] * (1 - bio) + 52 * bio;
            d[idx + 1] = d[idx + 1] * (1 - bio) + 78 * bio;
            d[idx + 2] = d[idx + 2] * (1 - bio) + 54 * bio;
          }
        } else if (layer === 'spectral') {
          // False-color NIR: pigmen mineral merah-okre jadi kontras tinggi magenta/oranye, biofilm jadi cyan-hijau terang
          const r = d[idx];
          const g = d[idx + 1];
          const b = d[idx + 2];
          const ironIndex = Math.max(0, (r - (g + b) * 0.48) / 140);
          const bioEdge = Math.max(0, (ny - 0.58) / 0.42, (0.24 - nx) / 0.24);
          const bioMask = bioEdge * bioIntensity * (micro > 0.4 ? 1 : 0.35);

          if (ironIndex > 0.22 && field >= lossFrac * 0.85) {
            d[idx] = Math.min(255, 195 + ironIndex * 58);
            d[idx + 1] = Math.max(25, 92 - ironIndex * 35);
            d[idx + 2] = Math.min(255, 118 + ironIndex * 45);
          } else if (bioMask > 0.14) {
            d[idx] = 28;
            d[idx + 1] = Math.min(255, 128 + bioMask * 120);
            d[idx + 2] = Math.min(255, 130 + bioMask * 100);
          } else {
            // Latar batuan karbonat diredupkan biru-abu ilmiah
            const lum = (r * 0.3 + g * 0.59 + b * 0.11) * 0.52;
            d[idx] = lum * 0.72;
            d[idx + 1] = lum * 0.82;
            d[idx + 2] = lum * 1.15 + 16;
          }
        } else {
          // Mode Peta Ketidakpastian: warna abu-hangat lembut di luar zona arsir
          const lum = d[idx] * 0.3 + d[idx + 1] * 0.59 + d[idx + 2] * 0.11;
          d[idx] = lum * 0.88 + 18;
          d[idx + 1] = lum * 0.86 + 15;
          d[idx + 2] = lum * 0.82 + 12;
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);

    // Arsiran diagonal ketidakpastian model di lapisan Uncertainty
    if (layer === 'uncertainty') {
      const uncRatio = Math.min(0.85, metrics.uncertaintyBandPct / 24);
      const zoneX = w * (0.56 - uncRatio * 0.16);
      ctx.save();
      ctx.fillStyle = 'rgba(196, 77, 52, 0.16)';
      ctx.fillRect(zoneX, 0, w - zoneX, h);

      ctx.strokeStyle = 'rgba(196, 77, 52, 0.58)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      for (let i = -h; i < w + h; i += 14) {
        const sx = Math.max(zoneX, i);
        const ex = i + h;
        if (ex > zoneX) {
          ctx.moveTo(sx, sx - i);
          ctx.lineTo(Math.min(w, ex), Math.min(w, ex) - i);
        }
      }
      ctx.stroke();

      // Garis batas pengamatan kimiawi vs inferensi model
      ctx.strokeStyle = '#C44D34';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(zoneX, 0);
      ctx.lineTo(zoneX, h);
      ctx.stroke();
      ctx.setLineDash([]);

      // Label zona
      const labelX = Math.max(230, Math.min(w - 220, zoneX + 12));
      ctx.fillStyle = 'rgba(20,20,18,0.82)';
      ctx.fillRect(14, 14, 210, 28);
      ctx.fillRect(labelX, 14, 212, 28);
      ctx.fillStyle = '#EAE5D9';
      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.fillText(
        lang === 'id' ? 'Zona Pengamatan Langsung' : 'Direct Observation Zone',
        24,
        32
      );
      ctx.fillText(
        lang === 'id' ? `Inferensi Model (±${metrics.uncertaintyBandPct}%)` : `Model Inference (±${metrics.uncertaintyBandPct}%)`,
        labelX + 10,
        32
      );
      ctx.restore();
    }

    // Legenda ringkas sudut bawah di lapisan spektral
    if (layer === 'spectral') {
      ctx.save();
      ctx.fillStyle = 'rgba(20,20,18,0.82)';
      ctx.fillRect(14, h - 42, 330, 28);
      ctx.fillStyle = '#F0758E';
      ctx.fillRect(24, h - 33, 10, 10);
      ctx.fillStyle = '#EAE5D9';
      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.fillText(lang === 'id' ? 'Pigmen Mineral' : 'Mineral Pigment', 40, h - 24);
      ctx.fillStyle = '#31C4C4';
      ctx.fillRect(172, h - 33, 10, 10);
      ctx.fillStyle = '#EAE5D9';
      ctx.fillText(lang === 'id' ? 'Koloni Biofilm' : 'Biofilm Colony', 188, h - 24);
      ctx.restore();
    }
  }, [params, layer, metrics, customImgEl, lang]);

  const handleUploadImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setCustomImgEl(img);
      setUploadedName(file.name);
      URL.revokeObjectURL(url);
    };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  };

  const applyScenario = (scenario: KarstScenario) => {
    setActiveScenarioId(scenario.id);
    setParams({ ...scenario.suggestedParams });
    setQuizFeedback('');
  };

  const checkScenarioSolution = () => {
    if (!activeScenario) return;
    if (params.yearsAhead < 25) {
      setQuizFeedback(
        lang === 'id'
          ? 'Atur Tuas Waktu ke +25 tahun terlebih dahulu untuk menguji proyeksi penuh.'
          : 'Set the Time Slider to +25 years first to evaluate the full horizon.'
      );
      return;
    }
    if (metrics.pigmentLossPct < activeScenario.targetMaxLossPct) {
      onPassQuiz(activeScenario.id);
      setQuizFeedback(
        lang === 'id'
          ? `Berhasil! Estimasi kehilangan pigmen ${metrics.pigmentLossPct}% (< ${activeScenario.targetMaxLossPct}%) pada horizon +25 tahun.`
          : `Passed! Estimated pigment loss is ${metrics.pigmentLossPct}% (< ${activeScenario.targetMaxLossPct}%) over 25 years.`
      );
    } else {
      setQuizFeedback(
        lang === 'id'
          ? `Belum memenuhi target: kehilangan saat ini ${metrics.pigmentLossPct}% (target < ${activeScenario.targetMaxLossPct}%). Petunjuk: ${activeScenario.hint.id}`
          : `Target not met yet: current loss is ${metrics.pigmentLossPct}% (goal < ${activeScenario.targetMaxLossPct}%). Hint: ${activeScenario.hint.en}`
      );
    }
  };

  const statusColor =
    metrics.statusLevel === 'kritis'
      ? 'text-[var(--accent-risk)]'
      : metrics.statusLevel === 'waspada'
      ? 'text-[var(--accent-brass)]'
      : 'text-[var(--accent-verified)]';

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
        <button
          type="button"
          onClick={onBack}
          className="flex cursor-pointer items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>{lang === 'id' ? 'Katalog Modul' : 'Module Catalogue'}</span>
        </button>
        <div className="flex items-center gap-2">
          <StatusBadge
            status="simulasi_edukatif"
            lang={lang}
            customLabel={
              lang === 'id'
                ? 'Model Konseptual Edukatif — Bukan Output PINNs Terkalibrasi Lapangan'
                : 'Educational Conceptual Model — Not Field-Calibrated PINNs Output'
            }
          />
          <button
            type="button"
            onClick={onOpenQr}
            className="flex cursor-pointer items-center gap-1 border border-[var(--border-hairline)] px-2.5 py-1 text-xs hover:border-[var(--text-primary)]"
          >
            <QrCode className="h-3.5 w-3.5" />
            <span>QR</span>
          </button>
        </div>
      </div>

      <header className="mb-8">
        <div className="text-xs text-[var(--text-secondary)]">
          01 · {lang === 'id' ? 'Situs & Kawasan Cagar Budaya' : 'Heritage Site & Area'} · {KARST_LOCUS.wilayahUmum}
        </div>
        <h1 className="mt-2 font-serif text-3xl font-medium text-[var(--text-primary)] sm:text-4xl">
          {lang === 'id' ? 'Jendela Patologi & Waktu Karst' : 'Karst Pathology & Time Window'}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)]">
          {lang === 'id' ? (
            <>
              Amati bagaimana dinding <GlossTerm term="karst" lang={lang} /> tropis basah merespons
              kehilangan tajuk hutan, fluktuasi kelembapan, dan lonjakan CO₂ pengunjung selama 25 tahun.{' '}
              {KARST_LOCUS.catatanRegistri.id}
            </>
          ) : (
            <>
              Observe how a humid tropical <GlossTerm term="karst" lang={lang} /> wall responds to
              canopy loss, humidity swings, and visitor CO₂ load over 25 years.{' '}
              {KARST_LOCUS.catatanRegistri.en}
            </>
          )}
        </p>
      </header>

      {/* Main Sandbox Split */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Canvas Stage */}
        <div className="lg:col-span-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap border border-[var(--border-hairline)] bg-[var(--bg-surface)]" role="tablist">
              {(
                [
                  { id: 'normal', idLabel: 'Cahaya Normal', enLabel: 'Normal Light' },
                  { id: 'spectral', idLabel: 'Spektral & Biofilm', enLabel: 'Spectral & Biofilm' },
                  { id: 'uncertainty', idLabel: 'Peta Ketidakpastian', enLabel: 'Uncertainty Map' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={layer === tab.id}
                  onClick={() => setLayer(tab.id)}
                  className={`cursor-pointer px-3 py-1.5 text-xs font-medium transition-colors ${
                    layer === tab.id
                      ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {lang === 'id' ? tab.idLabel : tab.enLabel}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <label className="flex cursor-pointer items-center gap-1.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs hover:border-[var(--accent-ochre)]">
                <Upload className="h-3.5 w-3.5" />
                <span>{lang === 'id' ? 'Uji Citra Lokal' : 'Test Local Image'}</span>
                <input type="file" accept="image/png,image/jpeg" onChange={handleUploadImage} className="hidden" />
              </label>
              {customImgEl && (
                <button
                  type="button"
                  onClick={() => {
                    setCustomImgEl(null);
                    setUploadedName(null);
                  }}
                  className="cursor-pointer border border-[var(--border-hairline)] px-2 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  {lang === 'id' ? 'Kembalikan' : 'Restore'}
                </button>
              )}
            </div>
          </div>

          <div className="overflow-hidden border border-[var(--border-hairline)] bg-[#1D1C19]">
            <canvas
              ref={canvasRef}
              width={640}
              height={400}
              className="block h-auto w-full"
            />
          </div>
          <p className="mt-2 font-mono text-[11px] text-[var(--text-secondary)]">
            {uploadedName
              ? `${lang === 'id' ? 'Citra lokal dimuat di peramban (tanpa unggah server):' : 'Local image loaded in browser (no upload):'} ${uploadedName}`
              : lang === 'id'
              ? 'Fig. 1 — Tekstur dinding batu gamping & bidang pigmen merah-okre geometris non-figuratif (prosedural).'
              : 'Fig. 1 — Procedural limestone surface with abstract non-figurative red-ochre test marks.'}
          </p>
        </div>

        {/* Controls Panel */}
        <div className="space-y-5 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 lg:col-span-4">
          <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
            <h2 className="font-serif text-lg font-medium text-[var(--text-primary)]">
              {lang === 'id' ? 'Parameter Lingkungan' : 'Environmental Controls'}
            </h2>
            <button
              type="button"
              onClick={() => setParams(DEFAULT_PARAMS)}
              className="flex cursor-pointer items-center gap-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          </div>

          <div>
            <div className="mb-1.5 flex justify-between text-xs">
              <label htmlFor="karst-years">{lang === 'id' ? 'Proyeksi Waktu' : 'Time Horizon'}</label>
              <span className="font-mono font-medium tabular-nums">+{params.yearsAhead} {lang === 'id' ? 'Tahun' : 'Years'}</span>
            </div>
            <input
              id="karst-years"
              type="range"
              min={0}
              max={25}
              value={params.yearsAhead}
              onChange={(e) => setParams((p) => ({ ...p, yearsAhead: Number(e.target.value) }))}
              className="strata-range"
            />
            <div className="mt-1 flex justify-between font-mono text-[10px] text-[var(--text-secondary)]">
              <span>0 {lang === 'id' ? 'Thn' : 'Yr'}</span>
              <span>+12 {lang === 'id' ? 'Thn' : 'Yr'}</span>
              <span>+25 {lang === 'id' ? 'Thn' : 'Yr'}</span>
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex justify-between text-xs">
              <label htmlFor="karst-canopy">{lang === 'id' ? 'Tutupan Vegetasi Penyangga' : 'Buffer Canopy Cover'}</label>
              <span className="font-mono font-medium tabular-nums">{params.canopyCoverPct}%</span>
            </div>
            <input
              id="karst-canopy"
              type="range"
              min={20}
              max={90}
              value={params.canopyCoverPct}
              onChange={(e) => setParams((p) => ({ ...p, canopyCoverPct: Number(e.target.value) }))}
              className="strata-range"
            />
            <div className="mt-1 flex justify-between font-mono text-[10px] text-[var(--text-secondary)]">
              <span>{lang === 'id' ? 'Terbuka 20%' : 'Open 20%'}</span>
              <span>{lang === 'id' ? 'Rapat 90%' : 'Dense 90%'}</span>
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex justify-between text-xs">
              <label htmlFor="karst-rh">{lang === 'id' ? 'Fluktuasi Kelembapan (RH)' : 'Humidity Volatility (RH)'}</label>
              <span className="font-mono font-medium tabular-nums">{params.humidityVolatility}/100</span>
            </div>
            <input
              id="karst-rh"
              type="range"
              min={0}
              max={100}
              value={params.humidityVolatility}
              onChange={(e) => setParams((p) => ({ ...p, humidityVolatility: Number(e.target.value) }))}
              className="strata-range"
            />
            <div className="mt-1 flex justify-between font-mono text-[10px] text-[var(--text-secondary)]">
              <span>{lang === 'id' ? 'Stabil' : 'Stable'}</span>
              <span>{lang === 'id' ? 'Ekstrem' : 'Extreme'}</span>
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex justify-between text-xs">
              <label htmlFor="karst-co2">{lang === 'id' ? 'Beban CO₂ / Kepadatan Kunjungan' : 'CO₂ / Visitor Load'}</label>
              <span className="font-mono font-medium tabular-nums">{params.co2LoadIndex}/100</span>
            </div>
            <input
              id="karst-co2"
              type="range"
              min={10}
              max={100}
              value={params.co2LoadIndex}
              onChange={(e) => setParams((p) => ({ ...p, co2LoadIndex: Number(e.target.value) }))}
              className="strata-range"
            />
            <div className="mt-1 flex justify-between font-mono text-[10px] text-[var(--text-secondary)]">
              <span>{lang === 'id' ? 'Dibatasi' : 'Quota-Limited'}</span>
              <span>{lang === 'id' ? 'Massal' : 'Mass Tourism'}</span>
            </div>
          </div>

          {/* Readout Strip */}
          <div className="border-t border-[var(--border-hairline)] pt-4">
            <div className="flex items-baseline justify-between">
              <span className="text-xs text-[var(--text-secondary)]">
                {lang === 'id' ? 'Estimasi Kehilangan Pigmen' : 'Estimated Pigment Loss'}
              </span>
              <span className={`font-mono text-2xl font-semibold tabular-nums ${statusColor}`}>
                {metrics.pigmentLossPct}%
              </span>
            </div>
            <div className="mt-1 flex items-center justify-between font-mono text-[11px] text-[var(--text-secondary)]">
              <span>{lang === 'id' ? 'Tingkat Risiko' : 'Risk Tier'}: {metrics.statusLevel.toUpperCase()}</span>
              <span className="tabular-nums">±{metrics.uncertaintyBandPct}%</span>
            </div>
          </div>
        </div>
      </div>

      {/* Mode-Specific Section */}
      {mode === 'jelajah' ? (
        <section className="mt-10 grid grid-cols-1 gap-8 border-t border-[var(--border-hairline)] pt-8 md:grid-cols-2">
          <div>
            <h2 className="font-serif text-2xl font-medium text-[var(--text-primary)]">
              {lang === 'id'
                ? 'Mengapa Kunjungan Massal Mempercepat Kerusakan Gua'
                : 'Why Last-Chance Mass Visits Accelerate Cave Decay'}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
              {lang === 'id'
                ? 'Dinding gua karst menyimpan kesetimbangan kimia selama ribuan tahun. Ketika ratusan orang masuk bersamaan dalam ruang sempit, napas manusia menaikkan kadar karbon dioksida (CO₂) dan suhu lokal. Uap air berubah menjadi asam karbonat ringan yang perlahan melonggarkan ikatan mineral pigmen.'
                : 'Limestone walls maintain chemical equilibrium for millennia. When crowds enter enclosed passages, respiration spikes CO₂ and local temperature. Condensation forms mild carbonic acid that gradually loosens pigment-binding minerals.'}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
              {lang === 'id'
                ? 'Pembatasan kuota bukan larangan apresiasi, melainkan upaya menjaga agar lapisan fisik asli tetap terbaca bagi generasi berikutnya.'
                : 'Visitor quotas are not barriers to appreciation—they keep original physical layers legible for future generations.'}
            </p>
          </div>
          <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
            <h3 className="font-serif text-lg font-medium text-[var(--text-primary)]">
              {lang === 'id' ? 'Simulasi Alokasi Pemeliharaan Zona Penyangga' : 'Illustrative Buffer Maintenance Allocation'}
            </h3>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {lang === 'id'
                ? 'Informasi edukatif skema prioritas perawatan fisik (bukan fitur pembayaran asli).'
                : 'Educational breakdown of physical conservation priorities (informational only).'}
            </p>
            <div className="mt-4 space-y-3">
              {KARST_COST_ALLOCATION_DEMO.map((item) => (
                <div key={item.sharePct}>
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-[var(--text-primary)]">{item.label[lang]}</span>
                    <span className="font-mono tabular-nums">{item.sharePct}%</span>
                  </div>
                  <div className="mt-1 h-2 w-full bg-[var(--border-hairline)]">
                    <div className="h-2 bg-[var(--accent-mahakam)]" style={{ width: `${item.sharePct}%` }} />
                  </div>
                  <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">{item.note[lang]}</div>
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : (
        <section className="mt-10 border-t border-[var(--border-hairline)] pt-8">
          <h2 className="font-serif text-2xl font-medium text-[var(--text-primary)]">
            {lang === 'id' ? 'Pembacaan Indikator & Eksperimen Diagnostik' : 'Indicator Readout & Diagnostic Experiment'}
          </h2>
          <div className="mt-4 overflow-x-auto border border-[var(--border-hairline)]">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--text-secondary)]">
                <tr>
                  <th className="px-4 py-2.5 font-medium">{lang === 'id' ? 'Indikator Model' : 'Model Indicator'}</th>
                  <th className="px-4 py-2.5 font-medium">{lang === 'id' ? 'Nilai Saat Ini' : 'Current Value'}</th>
                  <th className="px-4 py-2.5 font-medium">{lang === 'id' ? 'Batas Ketidakpastian' : 'Uncertainty Bound'}</th>
                  <th className="px-4 py-2.5 font-medium">{lang === 'id' ? 'Mekanisme Sains' : 'Physical Mechanism'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)] font-mono text-xs tabular-nums">
                <tr>
                  <td className="px-4 py-3 font-sans">{lang === 'id' ? 'Indeks Risiko Karbonasi' : 'Carbonation Risk Index'}</td>
                  <td className="px-4 py-3">{metrics.carbonationRiskIndex} / 100</td>
                  <td className="px-4 py-3">±{Math.round(metrics.uncertaintyBandPct * 0.8)}</td>
                  <td className="px-4 py-3 font-sans text-[var(--text-secondary)]">CO₂ + H₂O ⇌ H₂CO₃ (reaksi kesetimbangan CaCO₃)</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-sans">{lang === 'id' ? 'Laju Pertumbuhan Biofilm' : 'Biofilm Growth Rate'}</td>
                  <td className="px-4 py-3">{metrics.biofilmRatePerYear}% / {lang === 'id' ? 'thn' : 'yr'}</td>
                  <td className="px-4 py-3">±{Math.round(metrics.uncertaintyBandPct * 0.4 * 10) / 10}%</td>
                  <td className="px-4 py-3 font-sans text-[var(--text-secondary)]">{lang === 'id' ? 'Cahaya masuk & fluktuasi RH mendorong koloni mikroorganisme' : 'Light ingress & RH swings drive microbial growth'}</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-sans">{lang === 'id' ? 'Sisa Integritas Pigmen' : 'Remaining Pigment Integrity'}</td>
                  <td className="px-4 py-3">{metrics.pigmentRemainingPct}%</td>
                  <td className="px-4 py-3">±{metrics.uncertaintyBandPct}%</td>
                  <td className="px-4 py-3 font-sans text-[var(--text-secondary)]">{lang === 'id' ? 'Integrasi Euler dt=0.25 tahun (konseptual)' : 'Conceptual Euler integration dt=0.25 yr'}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            {scenarios.map((sc) => {
              const isPassed = passedQuizzes.includes(sc.id);
              const isSelected = activeScenarioId === sc.id;
              return (
                <div
                  key={sc.id}
                  className={`border p-5 ${
                    isSelected ? 'border-[var(--accent-ochre)] bg-[var(--bg-elevated)]' : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-serif text-base font-medium text-[var(--text-primary)]">{sc.label[lang]}</h3>
                    {isPassed && (
                      <span className="flex shrink-0 items-center gap-1 font-mono text-[10px] text-[var(--accent-verified)]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {lang === 'id' ? 'LULUS' : 'SOLVED'}
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">{sc.description[lang]}</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => applyScenario(sc)}
                      className="cursor-pointer border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs hover:border-[var(--text-primary)]"
                    >
                      {lang === 'id' ? 'Muat Kondisi Awal' : 'Load Initial State'}
                    </button>
                    {isSelected && (
                      <button
                        type="button"
                        onClick={checkScenarioSolution}
                        className="cursor-pointer bg-[var(--accent-ochre)] px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"
                      >
                        {lang === 'id' ? 'Periksa Solusi (< 15%)' : 'Verify Solution (< 15%)'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          {quizFeedback && (
            <div className="mt-4 border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3 text-sm text-[var(--text-primary)]">
              {quizFeedback}
            </div>
          )}
        </section>
      )}

      <FieldNotesBox
        moduleKey="karst"
        notes={notes}
        lang={lang}
        onAddNote={onAddNote}
        onDeleteNote={onDeleteNote}
      />
    </div>
  );
}
