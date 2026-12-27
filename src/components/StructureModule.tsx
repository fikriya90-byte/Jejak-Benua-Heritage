import { useState } from 'react';
import { ArrowLeft, CheckCircle2, Droplets, QrCode, Sun, Waves, Wind } from 'lucide-react';
import { STRUCTURE_LAYERS, STRUCTURE_LOCUS } from '../data/structureData';
import { AudienceMode, FieldNote, Language, PathologyCase } from '../types/heritage';
import { FieldNotesBox } from './FieldNotesBox';
import { GlossTerm } from './GlossTerm';
import { StatusBadge } from './StatusBadge';

interface StructureModuleProps {
  mode: AudienceMode;
  lang: Language;
  cases: PathologyCase[];
  solvedCases: string[];
  notes: FieldNote[];
  onSolveCase: (caseId: string) => void;
  onAddNote: (moduleKey: string, text: string) => void;
  onDeleteNote: (id: string) => void;
  onBack: () => void;
  onOpenQr: () => void;
}

export function StructureModule({
  mode,
  lang,
  cases,
  solvedCases,
  notes,
  onSolveCase,
  onAddNote,
  onDeleteNote,
  onBack,
  onOpenQr,
}: StructureModuleProps) {
  const [peelPct, setPeelPct] = useState(45);
  const [highTide, setHighTide] = useState(false);
  const [nightHumid, setNightHumid] = useState(false);
  const [activeLayerId, setActiveLayerId] = useState<'roof' | 'wall' | 'frame' | 'foundation'>('frame');
  const [activeCaseId, setActiveCaseId] = useState<string>(cases[0]?.id ?? '');
  const [selectedOptionMap, setSelectedOptionMap] = useState<Record<string, string>>({});

  const offset = peelPct / 100;
  const activeLayer = STRUCTURE_LAYERS.find((l) => l.id === activeLayerId) ?? STRUCTURE_LAYERS[2];
  const activeCase = cases.find((c) => c.id === activeCaseId) ?? cases[0];
  const pickedOptionId = activeCase ? selectedOptionMap[activeCase.id] : undefined;
  const pickedOption = activeCase?.options.find((o) => o.id === pickedOptionId);

  const renderDamageDiagram = (kind: PathologyCase['diagramType']) => {
    if (kind === 'cement_mortar') {
      return (
        <svg viewBox="0 0 360 150" className="h-auto w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
          {/* Brick core */}
          <rect x="65" y="30" width="90" height="100" fill="#A35B3A" fillOpacity="0.45" stroke="#5A564D" />
          <line x1="65" y1="55" x2="155" y2="55" stroke="#5A564D" strokeOpacity="0.4" />
          <line x1="65" y1="80" x2="155" y2="80" stroke="#5A564D" strokeOpacity="0.4" />
          <line x1="65" y1="105" x2="155" y2="105" stroke="#5A564D" strokeOpacity="0.4" />
          {/* Impermeable cement layer */}
          <rect x="155" y="30" width="24" height="100" fill="#7D7C78" stroke="#1C1B18" />
          {/* Salt crystals & spalling arrows */}
          <path d="M 105 130 L 105 70 L 146 70" fill="none" stroke="#2E5959" strokeWidth="2.5" strokeDasharray="4 2" />
          <circle cx="149" cy="60" r="4" fill="#E06B52" />
          <circle cx="149" cy="76" r="5" fill="#E06B52" />
          <circle cx="149" cy="92" r="4" fill="#E06B52" />
          <text x="194" y="54" className="fill-[var(--accent-risk)] font-mono text-[10px]">
            {lang === 'id' ? 'Sub-efloresensi (Garam)' : 'Sub-efflorescence (Salts)'}
          </text>
          <text x="194" y="72" className="fill-[var(--text-secondary)] font-mono text-[10px]">
            {lang === 'id' ? 'Semen kedap mengunci uap' : 'Impermeable cement traps vapor'}
          </text>
          <text x="194" y="96" className="fill-[var(--accent-mahakam)] font-mono text-[10px]">
            {lang === 'id' ? '← Air kapiler dari pondasi' : '← Capillary rising damp'}
          </text>
        </svg>
      );
    }

    if (kind === 'steel_fastener') {
      return (
        <svg viewBox="0 0 360 150" className="h-auto w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
          {/* Timber beam */}
          <rect x="40" y="45" width="200" height="62" fill="#8C6B4A" fillOpacity="0.35" stroke="#5A564D" />
          {/* Steel bolt/nail expanding with rust */}
          <rect x="128" y="25" width="22" height="98" fill="#525252" stroke="#1C1B18" />
          <rect x="123" y="45" width="5" height="62" fill="#C44D34" fillOpacity="0.8" />
          <rect x="150" y="45" width="5" height="62" fill="#C44D34" fillOpacity="0.8" />
          {/* Radial split cracks */}
          <line x1="123" y1="68" x2="72" y2="61" stroke="#C44D34" strokeWidth="2" />
          <line x1="155" y1="84" x2="212" y2="92" stroke="#C44D34" strokeWidth="2" />
          <text x="248" y="58" className="fill-[var(--accent-risk)] font-mono text-[10px]">
            {lang === 'id' ? 'Karat mengembang' : 'Rust expansion'}
          </text>
          <text x="248" y="76" className="fill-[var(--text-secondary)] font-mono text-[10px]">
            {lang === 'id' ? '→ Serat kayu retak' : '→ Fiber splitting'}
          </text>
          <text x="40" y="132" className="fill-[var(--text-secondary)] font-mono text-[10px]">
            {lang === 'id' ? 'Baja karbon di udara lembap sungai' : 'Carbon steel in humid river air'}
          </text>
        </svg>
      );
    }

    return (
      <svg viewBox="0 0 360 150" className="h-auto w-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
        {/* Sealed enclosure */}
        <rect x="55" y="25" width="175" height="100" fill="rgba(46,89,89,0.16)" stroke="#1C1B18" strokeWidth="2" />
        {/* Blocked vents */}
        <rect x="55" y="38" width="14" height="24" fill="#C44D34" />
        <rect x="216" y="38" width="14" height="24" fill="#C44D34" />
        {/* Trapped condensation drops */}
        <circle cx="95" cy="60" r="3.5" fill="#2E5959" />
        <circle cx="132" cy="82" r="4" fill="#2E5959" />
        <circle cx="168" cy="54" r="3.5" fill="#2E5959" />
        <circle cx="192" cy="96" r="4" fill="#2E5959" />
        <text x="242" y="54" className="fill-[var(--accent-risk)] font-mono text-[10px]">
          {lang === 'id' ? 'Kisi ditutup rapat' : 'Vents sealed shut'}
        </text>
        <text x="242" y="74" className="fill-[var(--accent-mahakam)] font-mono text-[10px]">
          {lang === 'id' ? 'Kondensasi & RH naik' : 'Condensation & RH spike'}
        </text>
        <text x="242" y="94" className="fill-[var(--text-secondary)] font-mono text-[10px]">
          {lang === 'id' ? 'Risiko jamur pelapuk' : 'Decay fungi risk'}
        </text>
      </svg>
    );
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
                ? 'Visualisasi Edukatif Prinsip Struktur — Bukan Simulasi FEA Tersertifikasi Sipil'
                : 'Educational Structural Diagram — Not Certified Civil FEA Simulation'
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
          04 · {lang === 'id' ? 'Bangunan & Struktur Cagar Budaya' : 'Heritage Building & Structure'} · {STRUCTURE_LOCUS.wilayahUmum}
        </div>
        <h1 className="mt-2 font-serif text-3xl font-medium text-[var(--text-primary)] sm:text-4xl">
          {lang === 'id'
            ? 'Anatomi Sambungan & Detektif Patologi Struktur'
            : 'Joinery Anatomy & Structural Pathology Detective'}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)]">
          {lang === 'id' ? (
            <>
              Kupas potongan isometrik rumah panggung <GlossTerm term="kayu ulin" lang={lang} /> berlapis
              untuk melihat bagaimana atap <GlossTerm term="sirap" lang={lang} />, ventilasi silang, dan
              sambungan pasak merespons iklim tropis serta pasang-surut sungai.
            </>
          ) : (
            <>
              Peel apart an exploded isometric <GlossTerm term="kayu ulin" lang={lang} /> stilt structure
              to examine how <GlossTerm term="sirap" lang={lang} /> roofs, cross-ventilation, and pegged
              joinery respond to tropical humidity and river tides.
            </>
          )}
        </p>
      </header>

      {/* Isometric Exploded Cutaway */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-xs">
              <label htmlFor="peel-slider" className="whitespace-nowrap font-medium">
                {lang === 'id' ? 'Kupas Lapisan' : 'Explode Layers'}:
              </label>
              <input
                id="peel-slider"
                type="range"
                min={0}
                max={100}
                value={peelPct}
                onChange={(e) => setPeelPct(Number(e.target.value))}
                className="strata-range w-36 sm:w-48"
              />
              <span className="font-mono text-xs tabular-nums">{peelPct}%</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setHighTide((v) => !v)}
                className={`flex cursor-pointer items-center gap-1.5 border px-2.5 py-1.5 text-xs ${
                  highTide
                    ? 'border-[var(--accent-mahakam)] bg-[var(--accent-mahakam)] text-white'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
                }`}
              >
                <Waves className="h-3.5 w-3.5" />
                <span>{highTide ? (lang === 'id' ? 'Pasang Banjir' : 'High Tide') : (lang === 'id' ? 'Kemarau (Surut)' : 'Low Tide')}</span>
              </button>
              <button
                type="button"
                onClick={() => setNightHumid((v) => !v)}
                className={`flex cursor-pointer items-center gap-1.5 border px-2.5 py-1.5 text-xs ${
                  nightHumid
                    ? 'border-[var(--accent-brass)] bg-[var(--accent-brass)] text-white'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
                }`}
              >
                {nightHumid ? <Droplets className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
                <span>{nightHumid ? (lang === 'id' ? 'Lembap Malam' : 'Humid Night') : (lang === 'id' ? 'Panas Siang' : 'Daytime Heat')}</span>
              </button>
            </div>
          </div>

          <div className="overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
            <svg viewBox="0 0 640 430" className="h-auto w-full" role="img" aria-label="Potongan isometrik 4 lapis rumah panggung kayu ulin">
              {/* Layer 4: Foundation & Tidal River */}
              <g
                transform={`translate(0, ${offset * 38})`}
                onClick={() => setActiveLayerId('foundation')}
                className="cursor-pointer transition-transform duration-200"
              >
                {/* River plane */}
                <polygon
                  points={
                    highTide
                      ? '70,326 320,382 570,326 320,276'
                      : '70,348 320,398 570,348 320,304'
                  }
                  fill="#2E5959"
                  fillOpacity={highTide ? '0.45' : '0.22'}
                  stroke="#2E5959"
                  strokeOpacity="0.6"
                />
                {/* Piers */}
                {[180, 260, 340, 420].map((px, i) => (
                  <rect
                    key={px}
                    x={px}
                    y={260 + (i % 2 === 0 ? 12 : 2)}
                    width="16"
                    height="92"
                    fill={activeLayerId === 'foundation' ? '#A35B3A' : '#6B553E'}
                    stroke="#1C1B18"
                    strokeWidth="1"
                  />
                ))}
                <text x="48" y="346" className="fill-[var(--accent-mahakam)] font-mono text-[10px]">
                  04 · {highTide ? (lang === 'id' ? 'Pasang Tinggi' : 'Flood Tide') : (lang === 'id' ? 'Surut' : 'Low Tide')}
                </text>
              </g>

              {/* Layer 3: Frame & Pegged Joinery */}
              <g
                transform={`translate(0, ${offset * 12})`}
                onClick={() => setActiveLayerId('frame')}
                className="cursor-pointer transition-transform duration-200"
              >
                <polygon
                  points="145,235 320,285 495,235 320,185"
                  fill={activeLayerId === 'frame' ? 'rgba(163,91,58,0.28)' : 'rgba(140,107,74,0.22)'}
                  stroke={activeLayerId === 'frame' ? '#A35B3A' : '#5A564D'}
                  strokeWidth={activeLayerId === 'frame' ? 2 : 1.2}
                />
                {/* Cross floor joists */}
                <line x1="205" y1="218" x2="380" y2="268" stroke="#5A564D" strokeWidth="2" />
                <line x1="265" y1="200" x2="440" y2="250" stroke="#5A564D" strokeWidth="2" />
                <line x1="220" y1="256" x2="395" y2="206" stroke="#5A564D" strokeWidth="2" />
                <text x="48" y="242" className="fill-[var(--text-primary)] font-mono text-[10px]">
                  03 · {lang === 'id' ? 'Rangka & Pasak' : 'Frame & Pegs'}
                </text>
              </g>

              {/* Layer 2: Walls & Cross Ventilation */}
              <g
                transform={`translate(0, ${-offset * 22})`}
                onClick={() => setActiveLayerId('wall')}
                className="cursor-pointer transition-transform duration-200"
              >
                <polygon
                  points="160,160 320,206 320,255 160,209"
                  fill={activeLayerId === 'wall' ? 'rgba(179,139,77,0.3)' : 'rgba(239,236,227,0.85)'}
                  stroke={activeLayerId === 'wall' ? '#A35B3A' : '#5A564D'}
                  strokeWidth={activeLayerId === 'wall' ? 2 : 1.2}
                />
                <polygon
                  points="320,206 480,160 480,209 320,255"
                  fill={activeLayerId === 'wall' ? 'rgba(179,139,77,0.22)' : 'rgba(213,207,194,0.85)'}
                  stroke={activeLayerId === 'wall' ? '#A35B3A' : '#5A564D'}
                  strokeWidth={activeLayerId === 'wall' ? 2 : 1.2}
                />
                {/* Passive Ventilation Arrows */}
                <g stroke={nightHumid ? '#2E5959' : '#A35B3A'} strokeWidth="2" fill="none">
                  <path d="M 118 205 L 185 186" strokeDasharray="5 3" />
                  <path d="M 455 178 L 522 158" strokeDasharray="5 3" />
                </g>
                <text x="48" y="185" className="fill-[var(--text-primary)] font-mono text-[10px]">
                  02 · {lang === 'id' ? 'Dinding & Kisi' : 'Walls & Vents'}
                </text>
              </g>

              {/* Layer 1: Sirap Roof */}
              <g
                transform={`translate(0, ${-offset * 62})`}
                onClick={() => setActiveLayerId('roof')}
                className="cursor-pointer transition-transform duration-200"
              >
                <polygon
                  points="135,148 320,86 505,148 320,196"
                  fill={activeLayerId === 'roof' ? '#A35B3A' : '#6B553E'}
                  fillOpacity="0.88"
                  stroke="#1C1B18"
                  strokeWidth="1.2"
                />
                <line x1="320" y1="86" x2="320" y2="196" stroke="#1C1B18" strokeOpacity="0.45" />
                <text x="48" y="128" className="fill-[var(--text-primary)] font-mono text-[10px]">
                  01 · {lang === 'id' ? 'Atap Sirap' : 'Sirap Roof'}
                </text>
              </g>
            </svg>
          </div>
          <div className="mt-2 flex items-center gap-2 font-mono text-[11px] text-[var(--text-secondary)]">
            <Wind className="h-3.5 w-3.5" />
            <span>
              {nightHumid
                ? lang === 'id'
                  ? 'Mode Lembap Malam: kisi atas-bawah menjaga pertukaran udara agar embun tidak mengendap di balik papan.'
                  : 'Humid Night Mode: vents keep air moving so condensation does not stagnate behind planks.'
                : lang === 'id'
                ? 'Mode Panas Siang: udara hangat keluar lewat celah bubungan atap sirap sementara angin rendah mendinginkan kolong.'
                : 'Daytime Heat Mode: warm air escapes through sirap ridge gaps while cool breezes flow under the raised floor.'}
            </span>
          </div>
        </div>

        {/* Layer Inspector + Mortise-and-Tenon Zoom Card */}
        <div className="space-y-4 lg:col-span-4">
          <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
            <div className="mb-3 grid grid-cols-4 gap-1 border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
              {STRUCTURE_LAYERS.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setActiveLayerId(l.id)}
                  className={`cursor-pointer py-1.5 font-mono text-[11px] ${
                    activeLayerId === l.id ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)]' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  0{l.index}
                </button>
              ))}
            </div>
            <h2 className="font-serif text-lg font-medium text-[var(--text-primary)]">{activeLayer.name[lang]}</h2>
            <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">{activeLayer.role[lang]}</p>
            <div className="mt-3 border-t border-[var(--border-hairline)] pt-2.5 text-xs">
              <strong className="text-[var(--text-primary)]">{lang === 'id' ? 'Material: ' : 'Material: '}</strong>
              <span className="text-[var(--text-secondary)]">{activeLayer.materialNote[lang]}</span>
            </div>
            <div className="mt-2 text-xs">
              <strong className="text-[var(--accent-risk)]">{lang === 'id' ? 'Risiko Keliru: ' : 'Mis-repair Risk: '}</strong>
              <span className="text-[var(--text-secondary)]">{activeLayer.failureRisk[lang]}</span>
            </div>
          </div>

          {/* Zoom-in Mortise-and-Tenon Peg Joinery Detail */}
          <div className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-4">
            <div className="mb-2 font-mono text-[10px] tracking-wider text-[var(--accent-ochre)]">
              {lang === 'id' ? 'DETAIL SAMBUNGAN PURUS & PASAK (TANPA PAKU)' : 'MORTISE-AND-TENON PEG DETAIL (NAIL-FREE)'}
            </div>
            <svg viewBox="0 0 280 120" className="h-auto w-full" role="img" aria-label="Detail sambungan pasak kayu ulin">
              {/* Vertical post with mortise */}
              <rect x="105" y="10" width="60" height="100" fill="#8C6B4A" fillOpacity="0.32" stroke="#5A564D" />
              {/* Horizontal beam tenon */}
              <rect x="20" y="42" width="145" height="36" fill="#A35B3A" fillOpacity="0.32" stroke="#1C1B18" />
              {/* Wooden dowel peg */}
              <rect x="129" y="28" width="12" height="64" fill="#B38B4D" stroke="#1C1B18" strokeWidth="1.2" />
              <text x="176" y="44" className="fill-[var(--text-primary)] font-mono text-[9px]">
                {lang === 'id' ? 'Pasak Kayu Ulin' : 'Ulin Wooden Peg'}
              </text>
              <text x="176" y="64" className="fill-[var(--text-secondary)] font-mono text-[9px]">
                {lang === 'id' ? 'Purus dalam lubang' : 'Locked tenon'}
              </text>
              <text x="176" y="84" className="fill-[var(--text-secondary)] font-mono text-[9px]">
                {lang === 'id' ? 'Muai-susut seragam' : 'Matched expansion'}
              </text>
            </svg>
          </div>
        </div>
      </section>

      {/* Pathology Detective Cases */}
      <section className="mt-12 border-t border-[var(--border-hairline)] pt-8">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-serif text-2xl font-medium text-[var(--text-primary)]">
              {mode === 'investigasi'
                ? lang === 'id'
                  ? 'Detektif Patologi Konservasi (3 Kasus)'
                  : 'Conservation Pathology Detective (3 Cases)'
                : lang === 'id'
                ? 'Mengapa Renovasi Modern Bisa Merusak Bangunan Tua'
                : 'Why Modern Renovations Can Harm Historic Structures'}
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {lang === 'id'
                ? `Progres penguasaan logika konservasi: ${solvedCases.length}/${cases.length} kasus dipahami.`
                : `Conservation reasoning progress: ${solvedCases.length}/${cases.length} cases mastered.`}
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {cases.map((c, idx) => {
            const done = solvedCases.includes(c.id);
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setActiveCaseId(c.id)}
                className={`flex cursor-pointer items-center gap-1.5 border px-3 py-2 text-xs font-medium ${
                  activeCase?.id === c.id
                    ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-canvas)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                }`}
              >
                <span>{lang === 'id' ? `Kasus ${idx + 1}` : `Case ${idx + 1}`}</span>
                {done && <CheckCircle2 className="h-3.5 w-3.5 text-[var(--accent-verified)]" />}
              </button>
            );
          })}
        </div>

        {activeCase && (
          <div className="mt-4 grid grid-cols-1 gap-6 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <div className="text-xs text-[var(--accent-ochre)]">{activeCase.elementType[lang]}</div>
              <h3 className="mt-1 font-serif text-xl font-medium text-[var(--text-primary)]">
                {activeCase.title[lang]}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                {activeCase.scenario[lang]}
              </p>

              <div className="mt-4">{renderDamageDiagram(activeCase.diagramType)}</div>
              {activeCase.diagramType === 'cement_mortar' && (
                <p className="mt-2 text-[11px] text-[var(--text-secondary)]">
                  {lang === 'id' ? (
                    <>Pelajari istilah <GlossTerm term="efloresensi" lang={lang} /> pada catatan di atas.</>
                  ) : (
                    <>Tap <GlossTerm term="efloresensi" lang={lang} /> for the technical definition.</>
                  )}
                </p>
              )}
            </div>

            <div className="flex flex-col justify-between lg:col-span-6">
              <div>
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  {activeCase.question[lang]}
                </p>
                <div className="mt-3 space-y-2">
                  {activeCase.options.map((opt) => {
                    const picked = pickedOptionId === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setSelectedOptionMap((prev) => ({ ...prev, [activeCase.id]: opt.id }));
                          if (opt.isCorrect) onSolveCase(activeCase.id);
                        }}
                        className={`w-full cursor-pointer border p-3 text-left text-xs leading-relaxed transition-colors ${
                          picked
                            ? opt.isCorrect
                              ? 'border-[var(--accent-verified)] bg-[var(--bg-canvas)]'
                              : 'border-[var(--accent-risk)] bg-[var(--bg-canvas)]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--text-primary)]'
                        }`}
                      >
                        {opt.label[lang]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {(pickedOption || mode === 'jelajah') && (
                <div className="mt-4 border-t border-[var(--border-hairline)] pt-4 text-xs leading-relaxed">
                  {pickedOption && (
                    <p className={`mb-2 font-medium ${pickedOption.isCorrect ? 'text-[var(--accent-verified)]' : 'text-[var(--accent-risk)]'}`}>
                      {pickedOption.feedback[lang]}
                    </p>
                  )}
                  <p className="text-[var(--text-primary)]">
                    <strong>{lang === 'id' ? 'Mekanisme: ' : 'Mechanism: '}</strong>
                    {activeCase.correctSummary[lang]}
                  </p>
                  <p className="mt-1.5 text-[var(--accent-mahakam)]">
                    <strong>{lang === 'id' ? 'Prinsip Konservasi: ' : 'Conservation Action: '}</strong>
                    {activeCase.conservationAction[lang]}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      <FieldNotesBox
        moduleKey="struktur"
        notes={notes}
        lang={lang}
        onAddNote={onAddNote}
        onDeleteNote={onDeleteNote}
      />
    </div>
  );
}
