import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, QrCode, Upload } from 'lucide-react';
import { EPIGRAPHY_LOCUS, RIVER_STRATIGRAPHY_NOTES } from '../data/epigraphyData';
import {
  buildProceduralRtiSurface,
  loadImageToRtiSurface,
  renderRtiFrame,
  RtiLightMode,
  RtiSurfaceData,
} from '../lib/rtiShader';
import { AudienceMode, EpiAnnotation, FieldNote, Language } from '../types/heritage';
import { FieldNotesBox } from './FieldNotesBox';
import { GlossTerm } from './GlossTerm';
import { StatusBadge } from './StatusBadge';

interface EpigraphyModuleProps {
  mode: AudienceMode;
  lang: Language;
  annotations: EpiAnnotation[];
  notes: FieldNote[];
  onAddNote: (moduleKey: string, text: string) => void;
  onDeleteNote: (id: string) => void;
  onBack: () => void;
  onOpenQr: () => void;
}

export function EpigraphyModule({
  mode,
  lang,
  annotations,
  notes,
  onAddNote,
  onDeleteNote,
  onBack,
  onOpenQr,
}: EpigraphyModuleProps) {
  const [lightMode, setLightMode] = useState<RtiLightMode>('raking');
  const [showOverlay, setShowOverlay] = useState(true);
  const [lightPos, setLightPos] = useState({ x: -0.68, y: -0.45 });
  const [elevation, setElevation] = useState(0.42);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadedName, setUploadedName] = useState<string | null>(null);
  const [riverMixPct, setRiverMixPct] = useState(55);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const surfaceRef = useRef<RtiSurfaceData | null>(null);
  const [surfaceVersion, setSurfaceVersion] = useState(0);

  // Bangun surface prosedural awal
  useEffect(() => {
    surfaceRef.current = buildProceduralRtiSurface(480, 360);
    setSurfaceVersion((v) => v + 1);
  }, []);

  // Render frame Lambertian dot product
  useEffect(() => {
    const canvas = canvasRef.current;
    const surface = surfaceRef.current;
    if (!canvas || !surface) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const frame = renderRtiFrame(surface, lightPos.x, lightPos.y, elevation, lightMode);
    ctx.putImageData(frame, 0, 0);

    // Label wajib pada area aus (hanya pada lempeng bawaan prosedural)
    if (!uploadedName) {
      const mx = surface.width * 0.6;
      const my = surface.height * 0.52;
      const mw = surface.width * 0.29;
      const mh = surface.height * 0.3;

      ctx.save();
      ctx.strokeStyle = '#1C1B18';
      ctx.lineWidth = 2;
      ctx.strokeRect(mx, my, mw, mh);

      ctx.fillStyle = 'rgba(28, 27, 24, 0.9)';
      ctx.fillRect(mx + 8, my + mh / 2 - 22, mw - 16, 44);
      ctx.fillStyle = '#F6F3EC';
      ctx.font = 'bold 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(lang === 'id' ? 'AREA AUS' : 'ERODED AREA', mx + mw / 2, my + mh / 2 - 5);
      ctx.font = '9px "JetBrains Mono", monospace';
      ctx.fillText(
        lang === 'id' ? 'TIDAK DIREKONSTRUKSI AI' : 'NOT AI-RECONSTRUCTED',
        mx + mw / 2,
        my + mh / 2 + 12
      );
      ctx.restore();
    }

    // Overlay anotasi kerusakan
    if (showOverlay && !uploadedName) {
      annotations.forEach((ann) => {
        if (ann.kind === 'area_aus_tidak_direkonstruksi') return;
        const ax = ann.x * surface.width;
        const ay = ann.y * surface.height;
        const aw = ann.w * surface.width;
        const ah = ann.h * surface.height;

        const color =
          ann.kind === 'vandalisme'
            ? '#E06B52'
            : ann.kind === 'retak_struktur'
            ? '#C9A367'
            : '#588F8F';

        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 3]);
        ctx.strokeRect(ax, ay, aw, ah);
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(20,20,18,0.85)';
        ctx.fillRect(ax, Math.max(2, ay - 18), Math.min(180, aw + 75), 16);
        ctx.fillStyle = '#EAE5D9';
        ctx.font = '9px "JetBrains Mono", monospace';
        const tag =
          ann.kind === 'vandalisme'
            ? lang === 'id' ? 'Goresan Baru' : 'New Scratch'
            : ann.kind === 'retak_struktur'
            ? lang === 'id' ? 'Retak Struktural' : 'Structural Crack'
            : lang === 'id' ? 'Erosi Alami' : 'Natural Erosion';
        ctx.fillText(tag, ax + 5, Math.max(13, ay - 6));
        ctx.restore();
      });
    }
  }, [lightPos, elevation, lightMode, showOverlay, uploadedName, annotations, surfaceVersion, lang]);

  const updateLightFromClientXY = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((clientY - rect.top) / rect.height) * 2 - 1;
    setLightPos({
      x: Math.max(-1.15, Math.min(1.15, nx * 1.15)),
      y: Math.max(-1.15, Math.min(1.15, ny * 1.15)),
    });
  };

  const handleUploadHeightmap = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const surface = await loadImageToRtiSurface(file, 480, 360);
      surfaceRef.current = surface;
      setUploadedName(file.name);
      setSurfaceVersion((v) => v + 1);
    } catch {
      // ignore invalid file silently without crashing
    }
  };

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
                ? 'Lempeng Batu Uji Konseptual (Prosedural) — Bukan Reproduksi Resmi'
                : 'Conceptual Procedural Test Tablet — Not Official Reproduction'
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
          05 · {lang === 'id' ? 'Benda, Struktur & Kawasan' : 'Object, Structure & Area'} · {EPIGRAPHY_LOCUS.wilayahUmum}
        </div>
        <h1 className="mt-2 font-serif text-3xl font-medium text-[var(--text-primary)] sm:text-4xl">
          {lang === 'id'
            ? 'Senter Epigrafi Virtual (RTI) & Stratigrafi Sungai'
            : 'Virtual Epigraphy Flashlight (RTI) & River Stratigraphy'}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)]">
          {lang === 'id' ? (
            <>
              Geser mouse atau jari di atas lempeng batu uji untuk menyalakan{' '}
              <GlossTerm term="raking light" lang={lang} /> secara real-time. Area yang aus sengaja
              dibiarkan kosong tanpa rekonstruksi AI.
            </>
          ) : (
            <>
              Drag your mouse or finger across the stone tablet to sweep real-time{' '}
              <GlossTerm term="raking light" lang={lang} />. Eroded sections are explicitly left blank
              with zero AI reconstruction.
            </>
          )}
        </p>
      </header>

      {/* RTI Flashlight Stage */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap border border-[var(--border-hairline)] bg-[var(--bg-surface)]" role="tablist">
              {(
                [
                  { id: 'flat', idLabel: 'Cahaya Siang Datar', enLabel: 'Flat Daylight' },
                  { id: 'raking', idLabel: 'Senter Miring', enLabel: 'Raking Light' },
                  { id: 'normal_map', idLabel: 'Kontur Kemiringan', enLabel: 'Slope / Normal' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  role="tab"
                  aria-selected={lightMode === m.id}
                  onClick={() => setLightMode(m.id)}
                  className={`cursor-pointer px-3 py-1.5 text-xs font-medium ${
                    lightMode === m.id
                      ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {lang === 'id' ? m.idLabel : m.enLabel}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowOverlay((v) => !v)}
                className={`cursor-pointer border px-2.5 py-1.5 text-xs ${
                  showOverlay
                    ? 'border-[var(--accent-ochre)] bg-[var(--accent-ochre)] text-white'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
                }`}
              >
                {lang === 'id' ? 'Tandai Kerusakan' : 'Damage Overlay'}
              </button>
              <label className="flex cursor-pointer items-center gap-1.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs hover:border-[var(--accent-ochre)]">
                <Upload className="h-3.5 w-3.5" />
                <span>{lang === 'id' ? 'Heightmap Lokal' : 'Local Heightmap'}</span>
                <input type="file" accept="image/*" onChange={(e) => void handleUploadHeightmap(e)} className="hidden" />
              </label>
              {uploadedName && (
                <button
                  type="button"
                  onClick={() => {
                    surfaceRef.current = buildProceduralRtiSurface(480, 360);
                    setUploadedName(null);
                    setSurfaceVersion((v) => v + 1);
                  }}
                  className="cursor-pointer border border-[var(--border-hairline)] px-2 py-1.5 text-xs text-[var(--text-secondary)]"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          <div className="overflow-hidden border border-[var(--border-hairline)] bg-[#1D1C19]">
            <canvas
              ref={canvasRef}
              width={480}
              height={360}
              onPointerDown={(e) => {
                setIsDragging(true);
                e.currentTarget.setPointerCapture(e.pointerId);
                updateLightFromClientXY(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (isDragging || e.pointerType === 'mouse') {
                  updateLightFromClientXY(e.clientX, e.clientY);
                }
              }}
              onPointerUp={() => setIsDragging(false)}
              onPointerCancel={() => setIsDragging(false)}
              className="block h-auto w-full cursor-crosshair touch-none"
            />
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
            <span>
              L = ({lightPos.x.toFixed(2)}, {lightPos.y.toFixed(2)}, {elevation.toFixed(2)})
            </span>
            <span>
              {uploadedName
                ? `${lang === 'id' ? 'Berkas lokal:' : 'Local file:'} ${uploadedName}`
                : lang === 'id'
                ? 'Seret mouse atau jari untuk menggeser arah senter'
                : 'Drag mouse or finger to sweep the flashlight angle'}
            </span>
          </div>
        </div>

        {/* RTI Controls & Annotation Legend */}
        <div className="space-y-4 lg:col-span-4">
          <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
            <h2 className="font-serif text-lg font-medium text-[var(--text-primary)]">
              {lang === 'id' ? 'Sudut Elevasi Senter' : 'Light Elevation Angle'}
            </h2>
            <div className="mt-3">
              <div className="mb-1 flex justify-between text-xs">
                <label htmlFor="rti-elev">{lang === 'id' ? 'Tinggi Cahaya (Z)' : 'Light Height (Z)'}</label>
                <span className="font-mono tabular-nums">{elevation.toFixed(2)}</span>
              </div>
              <input
                id="rti-elev"
                type="range"
                min={0.14}
                max={1.5}
                step={0.02}
                value={elevation}
                onChange={(e) => setElevation(Number(e.target.value))}
                className="strata-range"
              />
              <div className="mt-1 flex justify-between font-mono text-[10px] text-[var(--text-secondary)]">
                <span>{lang === 'id' ? 'Sangat Miring' : 'Low Raking'}</span>
                <span>{lang === 'id' ? 'Tegak Atas' : 'Overhead'}</span>
              </div>
            </div>
          </div>

          <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
            <h3 className="font-serif text-base font-medium text-[var(--text-primary)]">
              {lang === 'id' ? 'Klasifikasi Permukaan' : 'Surface Classifications'}
            </h3>
            <div className="mt-3 space-y-3">
              {annotations.map((ann) => (
                <div key={ann.id} className="border-t border-[var(--border-hairline)] pt-2.5 text-xs">
                  <div className="font-medium text-[var(--text-primary)]">{ann.label[lang]}</div>
                  <p className="mt-0.5 leading-relaxed text-[var(--text-secondary)]">{ann.description[lang]}</p>
                </div>
              ))}
            </div>
          </div>

          {mode === 'jelajah' && (
            <div className="border border-[var(--accent-risk)] bg-[var(--bg-elevated)] p-4 text-xs leading-relaxed">
              <strong className="text-[var(--accent-risk)]">
                {lang === 'id' ? 'Etika Pengamatan Prasasti & Relief: ' : 'Inscription & Relief Ethics: '}
              </strong>
              {lang === 'id'
                ? 'Dilarang menyentuh, membasahi air, menggosok, atau menempelkan kapur maupun kertas jiplak pada batu bersejarah asli.'
                : 'Never touch, wet, scrub, chalk, or take paper rubbings from original historic stone inscriptions.'}
            </div>
          )}
        </div>
      </section>

      {/* River Corridor Stratigraphy Geo-Rectification Slider */}
      <section className="mt-12 border-t border-[var(--border-hairline)] pt-8">
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-serif text-2xl font-medium text-[var(--text-primary)]">
              {lang === 'id' ? 'Stratigrafi Morfologi Kawasan Sungai' : 'River Corridor Morphology Stratigraphy'}
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {lang === 'id' ? (
                <>
                  Geser perbandingan lapisan <GlossTerm term="stratigrafi" lang={lang} /> koridor sungai
                  masa lampau (ilustratif) terhadap tata ruang modern.
                </>
              ) : (
                <>
                  Slide to compare the illustrative historical river <GlossTerm term="stratigrafi" lang={lang} /> overlay against modern embankments.
                </>
              )}
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="text-[var(--text-secondary)]">{lang === 'id' ? 'Modern' : 'Modern'}</span>
            <input
              type="range"
              min={0}
              max={100}
              value={riverMixPct}
              onChange={(e) => setRiverMixPct(Number(e.target.value))}
              className="strata-range w-32 sm:w-44"
              aria-label={lang === 'id' ? 'Campuran lapisan sungai historis' : 'Historical river overlay mix'}
            />
            <span className="text-[var(--text-secondary)]">{lang === 'id' ? 'Lampau' : 'Historical'}</span>
            <span className="font-mono text-[11px] tabular-nums">{riverMixPct}%</span>
          </div>
        </div>

        <div className="border border-[var(--accent-brass)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs text-[var(--text-primary)]">
          {lang === 'id'
            ? 'Distorsi proyeksi peta historis dapat menimbulkan selisih spasial puluhan meter — lapisan ini bersifat ilustratif morfologis dan bukan dasar sengketa batas lahan resmi.'
            : 'Historical map projection distortion can introduce tens of meters of spatial offset — this overlay is morphologically illustrative and not a legal land-boundary reference.'}
        </div>

        <div className="mt-4 overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
          <svg viewBox="0 0 720 260" className="h-auto w-full" role="img" aria-label="Overlay morfologi sungai ilustratif">
            {/* Base Modern Layer */}
            <rect x="0" y="0" width="720" height="260" fill="var(--bg-canvas)" />
            {/* Modern road grid */}
            <g stroke="#5A564D" strokeOpacity="0.25" strokeWidth="1">
              <line x1="0" y1="54" x2="720" y2="54" />
              <line x1="0" y1="210" x2="720" y2="210" />
              <line x1="180" y1="0" x2="180" y2="260" />
              <line x1="420" y1="0" x2="420" y2="260" />
              <line x1="590" y1="0" x2="590" y2="260" />
            </g>
            {/* Modern straightened hardened channel */}
            <path
              d="M 0 112 C 180 108, 360 128, 720 116 L 720 164 C 360 176, 180 156, 0 158 Z"
              fill="#2E5959"
              fillOpacity="0.35"
              stroke="#2E5959"
              strokeWidth="1.5"
            />
            <text x="18" y="142" className="fill-[var(--text-primary)] font-mono text-[10px]">
              {lang === 'id' ? 'Sempadan Modern (Diperkeras)' : 'Modern Hardened Channel'}
            </text>

            {/* Historical Schematic Layer blended by slider */}
            <g opacity={riverMixPct / 100}>
              <path
                d="M 0 92 C 145 55, 290 155, 470 86 C 580 48, 650 112, 720 96 L 720 182 C 625 198, 550 128, 455 168 C 280 232, 130 132, 0 178 Z"
                fill="#A35B3A"
                fillOpacity="0.24"
                stroke="#A35B3A"
                strokeWidth="2"
                strokeDasharray="6 4"
              />
              {/* Schematic historical piers */}
              <rect x="214" y="168" width="14" height="14" fill="#B38B4D" stroke="#1C1B18" />
              <rect x="448" y="154" width="14" height="14" fill="#B38B4D" stroke="#1C1B18" />
              <text x="234" y="180" className="fill-[var(--accent-ochre)] font-mono text-[10px]">
                {lang === 'id' ? 'Dermaga Lama (Ilustratif)' : 'Historic Mooring (Illustrative)'}
              </text>
              <text x="468" y="166" className="fill-[var(--accent-ochre)] font-mono text-[10px]">
                {lang === 'id' ? 'Titik Sedimentasi' : 'Sediment Margin'}
              </text>
            </g>
          </svg>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          {RIVER_STRATIGRAPHY_NOTES.map((n) => (
            <div key={n.id} className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
              <h3 className="font-serif text-base font-medium text-[var(--text-primary)]">{n.label[lang]}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">{n.detail[lang]}</p>
            </div>
          ))}
        </div>
      </section>

      <FieldNotesBox
        moduleKey="epigrafi"
        notes={notes}
        lang={lang}
        onAddNote={onAddNote}
        onDeleteNote={onDeleteNote}
      />
    </div>
  );
}
