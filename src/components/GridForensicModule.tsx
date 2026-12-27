import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowLeft, CheckCircle2, Eye, EyeOff, Lock, QrCode, RotateCcw, ShieldCheck } from 'lucide-react';
import { GRID_LOCUS, ODCB_DECISION_TREE } from '../data/gridForensicData';
import { buildCanonicalPayload, canonicalJson, computeSha256 } from '../lib/cryptoIntegrity';
import {
  AudienceMode,
  FieldNote,
  ForensicCard,
  GridCell,
  Language,
  PhysicalAuthenticity,
} from '../types/heritage';
import { FieldNotesBox } from './FieldNotesBox';
import { GlossTerm } from './GlossTerm';
import { StatusBadge } from './StatusBadge';

interface GridForensicModuleProps {
  mode: AudienceMode;
  lang: Language;
  gridCells: GridCell[];
  forensicCards: ForensicCard[];
  initialCardCode?: string;
  odcbCompleted: boolean;
  notes: FieldNote[];
  onCompleteOdcb: () => void;
  onNavigate: (hash: string) => void;
  onAddNote: (moduleKey: string, text: string) => void;
  onDeleteNote: (id: string) => void;
  onOpenQr: (hash: string, title: string) => void;
}

export function GridForensicModule({
  mode,
  lang,
  gridCells,
  forensicCards,
  initialCardCode,
  odcbCompleted,
  notes,
  onCompleteOdcb,
  onNavigate,
  onAddNote,
  onDeleteNote,
  onOpenQr,
}: GridForensicModuleProps) {
  const [selectedCellCode, setSelectedCellCode] = useState<string>('KT-B2');
  const [showRiskComparison, setShowRiskComparison] = useState(false);
  const [activeCardCode, setActiveCardCode] = useState<string>(
    initialCardCode || forensicCards[0]?.kode || ''
  );

  // State Tamper Test SHA-256
  const [tamperedAuth, setTamperedAuth] = useState<PhysicalAuthenticity | null>(null);
  const [tamperedGrid, setTamperedGrid] = useState<string | null>(null);
  const [originalHash, setOriginalHash] = useState<string>('');
  const [currentHash, setCurrentHash] = useState<string>('');
  const [cryptoError, setCryptoError] = useState<string | null>(null);

  // State ODCB 4-step decision tree
  const [odcbStepIdx, setOdcbStepIdx] = useState(0);
  const [selectedOdcbOption, setSelectedOdcbOption] = useState<string | null>(null);

  useEffect(() => {
    if (initialCardCode && forensicCards.some((c) => c.kode === initialCardCode)) {
      setActiveCardCode(initialCardCode);
    }
  }, [initialCardCode, forensicCards]);

  // Reset tamper state when switching card
  useEffect(() => {
    setTamperedAuth(null);
    setTamperedGrid(null);
  }, [activeCardCode]);

  const activeCell = gridCells.find((c) => c.code === selectedCellCode) ?? gridCells[0];
  const activeCard = forensicCards.find((c) => c.kode === activeCardCode) ?? forensicCards[0];

  const basePayloadJson = useMemo(() => {
    if (!activeCard) return '';
    return canonicalJson(buildCanonicalPayload(activeCard));
  }, [activeCard]);

  const currentPayloadJson = useMemo(() => {
    if (!activeCard) return '';
    return canonicalJson(
      buildCanonicalPayload(activeCard, tamperedAuth ?? undefined, tamperedGrid ?? undefined)
    );
  }, [activeCard, tamperedAuth, tamperedGrid]);

  useEffect(() => {
    let active = true;
    computeSha256(basePayloadJson).then((res) => {
      if (!active) return;
      setOriginalHash(res.digest);
      setCryptoError(res.errorNote ?? null);
    });
    return () => {
      active = false;
    };
  }, [basePayloadJson]);

  useEffect(() => {
    let active = true;
    computeSha256(currentPayloadJson).then((res) => {
      if (!active) return;
      setCurrentHash(res.digest);
    });
    return () => {
      active = false;
    };
  }, [currentPayloadJson]);

  const isTampered = Boolean(originalHash && currentHash && originalHash !== currentHash);
  const currentOdcbStep = ODCB_DECISION_TREE[odcbStepIdx];
  const chosenOdcbOpt = currentOdcbStep?.options.find((o) => o.id === selectedOdcbOption);

  const handleTamper = () => {
    if (!activeCard) return;
    if (activeCard.keaslianFisik === 'ASLI') {
      setTamperedGrid(activeCard.gridCode === 'KT-A1' ? 'KT-F5' : 'KT-A1');
    } else {
      setTamperedAuth('ASLI');
    }
  };

  const authBadgeStyle = (val: PhysicalAuthenticity) => {
    if (val === 'ASLI') return 'border-[var(--accent-verified)] text-[var(--accent-verified)]';
    if (val === 'REPLIKA KONSERVASI') return 'border-[var(--accent-mahakam)] text-[var(--accent-mahakam)]';
    if (val === 'PENANDA IN-SITU') return 'border-[var(--accent-ochre)] text-[var(--accent-ochre)]';
    return 'border-[var(--accent-brass)] text-[var(--accent-brass)]';
  };

  const colLetters = ['A', 'B', 'C', 'D', 'E', 'F'];

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
        <button
          type="button"
          onClick={() => onNavigate('#/')}
          className="flex cursor-pointer items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>{lang === 'id' ? 'Katalog Modul' : 'Module Catalogue'}</span>
        </button>
        <div className="flex items-center gap-2">
          <StatusBadge status="demonstrasi" lang={lang} />
          {activeCard && (
            <button
              type="button"
              onClick={() =>
                onOpenQr(
                  `#/kartu/${activeCard.kode}`,
                  `${lang === 'id' ? 'Kartu Forensik' : 'Forensic Card'} ${activeCard.kode}`
                )
              }
              className="flex cursor-pointer items-center gap-1 border border-[var(--border-hairline)] px-2.5 py-1 text-xs hover:border-[var(--text-primary)]"
            >
              <QrCode className="h-3.5 w-3.5" />
              <span>QR</span>
            </button>
          )}
        </div>
      </div>

      <header className="mb-8">
        <div className="text-xs text-[var(--text-secondary)]">
          02 · {lang === 'id' ? 'Benda, Situs & ODCB' : 'Object, Site & ODCB'} · {GRID_LOCUS.wilayahUmum}
        </div>
        <h1 className="mt-2 font-serif text-3xl font-medium text-[var(--text-primary)] sm:text-4xl">
          {lang === 'id' ? 'Peta Grid Terkabur & Kartu Forensik Benda' : 'Redacted Grid Map & Forensic Cards'}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)]">
          {lang === 'id' ? (
            <>
              Sistem pengaburan lokasi (<span className="italic">spatial fuzzing</span>) menyamarkan titik rawan menjadi sel grid lebar agar tidak dieksploitasi pemburu artefak. Setiap kartu juga dapat diuji integritasnya menggunakan hash SHA-256 nyata untuk melindungi catatan{' '}
              <GlossTerm term="in-situ" lang={lang} /> dan <GlossTerm term="ODCB" lang={lang} />.
            </>
          ) : (
            <>
              Spatial fuzzing replaces vulnerable site points with coarse grid cells to deter looting. Every forensic card supports live SHA-256 verification to safeguard{' '}
              <GlossTerm term="in-situ" lang={lang} /> and <GlossTerm term="ODCB" lang={lang} /> records.
            </>
          )}
        </p>
      </header>

      {/* Grid Map Section */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif text-lg font-medium text-[var(--text-primary)]">
              {lang === 'id' ? 'Peta Skematis Koridor Sungai (Tanpa GPS Eksak)' : 'Schematic River Corridor Grid (No Exact GPS)'}
            </h2>
            <button
              type="button"
              onClick={() => setShowRiskComparison((v) => !v)}
              className={`flex cursor-pointer items-center gap-1.5 border px-3 py-1.5 text-xs font-medium transition-colors ${
                showRiskComparison
                  ? 'border-[var(--accent-risk)] bg-[var(--accent-risk)] text-white'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent-risk)]'
              }`}
            >
              {showRiskComparison ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              <span>{lang === 'id' ? 'Lihat Perbandingan Risiko' : 'Compare Exposure Risk'}</span>
            </button>
          </div>

          <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 sm:p-4">
            <svg viewBox="0 0 600 430" className="h-auto w-full" role="img" aria-label="Peta grid terkabur skematis">
              <defs>
                <pattern id="brassHatch" width="10" height="10" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
                  <line x1="0" y1="0" x2="0" y2="10" stroke="#B38B4D" strokeWidth="2" strokeOpacity="0.45" />
                </pattern>
              </defs>

              {/* Column labels */}
              {colLetters.map((letter, idx) => (
                <text
                  key={letter}
                  x={78 + idx * 84}
                  y={22}
                  textAnchor="middle"
                  className="fill-[var(--text-secondary)] font-mono text-[11px]"
                >
                  {letter}
                </text>
              ))}

              {/* Row labels */}
              {[1, 2, 3, 4, 5].map((num, idx) => (
                <text
                  key={num}
                  x={22}
                  y={74 + idx * 74}
                  textAnchor="middle"
                  className="fill-[var(--text-secondary)] font-mono text-[11px]"
                >
                  {num}
                </text>
              ))}

              {/* Grid cells */}
              {gridCells.map((cell) => {
                const x = 38 + cell.col * 84;
                const y = 34 + cell.row * 74;
                const isSelected = cell.code === selectedCellCode;

                let fill = 'var(--bg-canvas)';
                if (cell.zoneType === 'sungai') fill = 'rgba(46, 89, 89, 0.25)';
                if (cell.zoneType === 'publik_aman') fill = 'rgba(63, 106, 74, 0.14)';
                if (cell.zoneType === 'redacted') fill = 'url(#brassHatch)';

                return (
                  <g
                    key={cell.code}
                    onClick={() => setSelectedCellCode(cell.code)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={x}
                      y={y}
                      width={80}
                      height={70}
                      fill={fill}
                      stroke={isSelected ? 'var(--accent-ochre)' : 'var(--border-hairline)'}
                      strokeWidth={isSelected ? 2.5 : 1}
                    />
                    <text
                      x={x + 6}
                      y={y + 16}
                      className="fill-[var(--text-primary)] font-mono text-[10px]"
                    >
                      {cell.code}
                    </text>
                    {cell.zoneType === 'redacted' && (
                      <text
                        x={x + 40}
                        y={y + 44}
                        textAnchor="middle"
                        className="fill-[var(--accent-brass)] font-mono text-[9px]"
                      >
                        {lang === 'id' ? 'DISAMARKAN' : 'REDACTED'}
                      </text>
                    )}
                    {cell.zoneType === 'publik_aman' && (
                      <text
                        x={x + 40}
                        y={y + 44}
                        textAnchor="middle"
                        className="fill-[var(--accent-verified)] font-mono text-[9px]"
                      >
                        {lang === 'id' ? 'PUBLIK AMAN' : 'SAFE PUBLIC'}
                      </text>
                    )}
                    {cell.zoneType === 'sungai' && (
                      <text
                        x={x + 40}
                        y={y + 44}
                        textAnchor="middle"
                        className="fill-[var(--accent-mahakam)] font-mono text-[9px]"
                      >
                        {lang === 'id' ? 'SUNGAI' : 'RIVER'}
                      </text>
                    )}

                    {/* Risk comparison overlay: simulates why raw exact pins are dangerous */}
                    {showRiskComparison && cell.zoneType === 'redacted' && (
                      <g>
                        <circle
                          cx={x + 40}
                          cy={y + 38}
                          r={16}
                          fill="rgba(196, 77, 52, 0.22)"
                          stroke="#C44D34"
                          strokeDasharray="3 2"
                        />
                        <circle cx={x + 40} cy={y + 38} r={4} fill="#C44D34" />
                      </g>
                    )}
                  </g>
                );
              })}

              {/* Abstract river flow ribbon line */}
              <path
                d="M 42 220 C 140 220, 210 225, 246 175 C 280 125, 360 140, 540 140"
                fill="none"
                stroke="#2E5959"
                strokeWidth="3"
                strokeOpacity="0.5"
                pointerEvents="none"
              />

              {/* Legend */}
              <g transform="translate(38, 412)" className="fill-[var(--text-secondary)] font-mono text-[10px]">
                <rect x="0" y="-9" width="12" height="10" fill="rgba(63,106,74,0.22)" stroke="var(--border-hairline)" />
                <text x="18" y="0">{lang === 'id' ? 'Publik Aman' : 'Safe Public'}</text>
                <rect x="115" y="-9" width="12" height="10" fill="url(#brassHatch)" stroke="#B38B4D" />
                <text x="133" y="0">{lang === 'id' ? 'Grid Dikaburkan' : 'Redacted Grid'}</text>
                <rect x="255" y="-9" width="12" height="10" fill="rgba(46,89,89,0.28)" stroke="var(--border-hairline)" />
                <text x="273" y="0">{lang === 'id' ? 'Aliran Sungai' : 'River Channel'}</text>
              </g>
            </svg>
          </div>
          {showRiskComparison && (
            <div className="mt-3 border border-[var(--accent-risk)] bg-[var(--bg-surface)] px-4 py-3 text-xs leading-relaxed text-[var(--text-primary)]">
              <strong className="font-medium text-[var(--accent-risk)]">
                {lang === 'id' ? 'Simulasi Risiko Eksposur: ' : 'Exposure Risk Simulation: '}
              </strong>
              {lang === 'id'
                ? 'Titik merah di atas hanyalah ilustrasi tengah sel — bukan lokasi benda asli. Jika peta publik memajang pin GPS presisi tinggi, pihak tak bertanggung jawab dapat langsung menarget area penggalian liar dan memicu kerusakan stratigrafi.'
                : 'Red dots illustrate generic cell centers—not real find spots. Publishing exact GPS pins publicly lets looters target sites directly and destroy stratigraphy.'}
            </div>
          )}
        </div>

        {/* Selected Cell Inspector */}
        {activeCell && (
          <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 lg:col-span-5">
            <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
              <span className="font-mono text-sm font-semibold text-[var(--accent-ochre)]">
                {activeCell.code}
              </span>
              <StatusBadge status={activeCell.statusVerifikasi} lang={lang} />
            </div>
            <h3 className="mt-3 font-serif text-xl font-medium text-[var(--text-primary)]">
              {activeCell.label[lang]}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
              {activeCell.summary[lang]}
            </p>

          {activeCell.redactionReason && (
            <div className="mt-4 border border-[var(--accent-brass)] bg-[var(--bg-canvas)] p-3 text-xs leading-relaxed">
              <div className="mb-1 flex items-center gap-1.5 font-medium text-[var(--accent-brass)]">
                <Lock className="h-3.5 w-3.5" />
                <span>{lang === 'id' ? 'Alasan Pengaburan Spasial' : 'Spatial Redaction Rationale'}</span>
              </div>
              <p className="text-[var(--text-primary)]">{activeCell.redactionReason[lang]}</p>
            </div>
          )}

          {activeCell.linkedCardCodes && activeCell.linkedCardCodes.length > 0 && (
            <div className="mt-4">
              <div className="mb-2 text-xs text-[var(--text-secondary)]">
                {lang === 'id' ? 'Kartu Forensik Terkait (Demo):' : 'Linked Forensic Cards (Demo):'}
              </div>
              <div className="flex flex-wrap gap-2">
                {activeCell.linkedCardCodes.map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => {
                      setActiveCardCode(code);
                      onNavigate(`#/kartu/${code}`);
                    }}
                    className="cursor-pointer border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 font-mono text-xs hover:border-[var(--accent-ochre)]"
                  >
                    {code}
                  </button>
                ))}
              </div>
            </div>
          )}
          </div>
        )}
      </section>

      {/* Forensic Card & SHA-256 Verifier */}
      <section className="mt-12 border-t border-[var(--border-hairline)] pt-8">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-serif text-2xl font-medium text-[var(--text-primary)]">
              {lang === 'id' ? 'Kartu Forensik Benda & Verifikator SHA-256' : 'Object Forensic Card & SHA-256 Verifier'}
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {lang === 'id'
                ? 'Pilih salah satu dari 4 kartu demonstrasi untuk memeriksa label fisik, provenance jujur, dan uji integritas hash.'
                : 'Select any of the 4 demo cards to inspect physical authenticity labels, honest provenance, and hash tamper verification.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {forensicCards.map((c) => (
              <button
                key={c.kode}
                type="button"
                onClick={() => {
                  setActiveCardCode(c.kode);
                  onNavigate(`#/kartu/${c.kode}`);
                }}
                className={`cursor-pointer border px-2.5 py-1.5 font-mono text-[11px] transition-colors ${
                  activeCard?.kode === c.kode
                    ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-canvas)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {c.kode}
              </button>
            ))}
          </div>
        </div>

        {activeCard && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Card Dossier */}
          <article className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 lg:col-span-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
              <span className="font-mono text-xs text-[var(--text-secondary)]">
                {activeCard.kode} · Grid {tamperedGrid ?? activeCard.gridCode}
              </span>
              <span className={`border px-2 py-0.5 font-mono text-[10px] font-medium ${authBadgeStyle(tamperedAuth ?? activeCard.keaslianFisik)}`}>
                {tamperedAuth ?? activeCard.keaslianFisik}
              </span>
            </div>

            <h3 className="mt-4 font-serif text-xl font-medium text-[var(--text-primary)]">
              {activeCard.judul[lang]}
            </h3>
            <p className="mt-2 text-xs font-medium text-[var(--accent-brass)]">
              {activeCard.statusHukum[lang]}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
              {activeCard.deskripsiSingkat[lang]}
            </p>

            <dl className="mt-4 divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)] text-xs">
              <div className="grid grid-cols-3 gap-2 py-2.5">
                <dt className="text-[var(--text-secondary)]">{lang === 'id' ? 'Kategori' : 'Category'}</dt>
                <dd className="col-span-2 font-medium">{activeCard.kategori}</dd>
              </div>
              <div className="grid grid-cols-3 gap-2 py-2.5">
                <dt className="text-[var(--text-secondary)]">{lang === 'id' ? 'Material' : 'Material'}</dt>
                <dd className="col-span-2">{activeCard.material[lang]}</dd>
              </div>
              <div className="grid grid-cols-3 gap-2 py-2.5">
                <dt className="text-[var(--text-secondary)]">{lang === 'id' ? 'Dimensi' : 'Dimensions'}</dt>
                <dd className="col-span-2 font-mono tabular-nums">{activeCard.dimensiIlustratif}</dd>
              </div>
            </dl>

            <div className="mt-4">
              <h4 className="font-serif text-sm font-medium text-[var(--text-primary)]">
                {lang === 'id' ? 'Kronologi Asal-Usul (Provenance)' : 'Provenance Record'}
              </h4>
              <ol className="mt-2 space-y-2 border-t border-[var(--border-hairline)] pt-2 text-xs">
                {activeCard.provenance.map((p, i) => (
                  <li key={i} className="flex flex-col gap-0.5">
                    <span className="font-mono text-[10px] text-[var(--text-secondary)]">{p.period}</span>
                    <span className={p.undocumentedGap ? 'italic text-[var(--accent-risk)]' : 'text-[var(--text-primary)]'}>
                      {p.event[lang]}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          </article>

          {/* SHA-256 Live Verifier */}
          <div className="border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-6 lg:col-span-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
              <h3 className="font-serif text-lg font-medium text-[var(--text-primary)]">
                {lang === 'id' ? 'Verifikator Integritas Hash SHA-256' : 'SHA-256 Hash Integrity Verifier'}
              </h3>
              {isTampered ? (
                <span className="flex items-center gap-1 border border-[var(--accent-risk)] px-2 py-0.5 font-mono text-[10px] font-medium text-[var(--accent-risk)]">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {lang === 'id' ? 'VERIFIKASI GAGAL — HASH TIDAK COCOK' : 'VERIFICATION FAILED — MISMATCH'}
                </span>
              ) : (
                <span className="flex items-center gap-1 border border-[var(--accent-verified)] px-2 py-0.5 font-mono text-[10px] font-medium text-[var(--accent-verified)]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {lang === 'id' ? 'COCOK — DATA UTUH' : 'MATCH — RECORD INTACT'}
                </span>
              )}
            </div>

            {cryptoError && (
              <p className="mt-3 border border-[var(--accent-risk)] p-2.5 text-xs text-[var(--accent-risk)]">
                {cryptoError}
              </p>
            )}

            <div className="mt-4">
              <div className="text-[11px] text-[var(--text-secondary)]">
                {lang === 'id' ? 'Payload JSON Kanonis:' : 'Canonical JSON Payload:'}
              </div>
              <pre className="mt-1 max-h-44 overflow-auto border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 font-mono text-[11px] leading-relaxed text-[var(--text-primary)]">
                {currentPayloadJson}
              </pre>
            </div>

            <div className="mt-4 space-y-2 font-mono text-[11px]">
              <div>
                <div className="text-[var(--text-secondary)]">
                  {lang === 'id' ? 'Hash Referensi Asli (SHA-256):' : 'Original Reference Hash (SHA-256):'}
                </div>
                <div className="break-all border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[10px]">
                  {originalHash || '...'}
                </div>
              </div>
              <div>
                <div className="text-[var(--text-secondary)]">
                  {lang === 'id' ? 'Hash Terhitung Saat Ini:' : 'Computed Current Hash:'}
                </div>
                <div
                  className={`break-all border px-2.5 py-1.5 text-[10px] ${
                    isTampered
                      ? 'border-[var(--accent-risk)] bg-[var(--accent-risk)]/10 text-[var(--accent-risk)]'
                      : 'border-[var(--accent-verified)] bg-[var(--accent-verified)]/10 text-[var(--accent-verified)]'
                  }`}
                >
                  {currentHash || '...'}
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {!isTampered ? (
                <button
                  type="button"
                  onClick={handleTamper}
                  className="cursor-pointer bg-[var(--accent-risk)] px-3.5 py-2 text-xs font-medium text-white hover:opacity-90"
                >
                  {lang === 'id' ? 'Uji Manipulasi Data (Tamper Test)' : 'Run Tamper Test'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setTamperedAuth(null);
                    setTamperedGrid(null);
                  }}
                  className="flex cursor-pointer items-center gap-1.5 bg-[var(--text-primary)] px-3.5 py-2 text-xs font-medium text-[var(--bg-canvas)]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{lang === 'id' ? 'Kembalikan Data Asli' : 'Restore Original Data'}</span>
                </button>
              )}
            </div>

            <p className="mt-4 text-[11px] leading-relaxed text-[var(--text-secondary)]">
              {lang === 'id'
                ? 'Demonstrasi integritas hash sisi klien (Web Crypto API) — prototipe konseptual dari arsitektur kriptografi terdistribusi yang dalam produksi memerlukan server verifikasi independen.'
                : 'Client-side hash integrity demo (Web Crypto API) — conceptual prototype of distributed cryptographic verification that requires independent server anchoring in production.'}
            </p>
          </div>
        </div>
        )}
      </section>

      {/* ODCB Protocol (full interactive tree in Investigasi, concise checklist in Jelajah) */}
      <section className="mt-12 border-t border-[var(--border-hairline)] pt-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-2xl font-medium text-[var(--text-primary)]">
            {mode === 'investigasi'
              ? lang === 'id'
                ? 'Protokol Warga Sadar ODCB (Pohon Keputusan 4 Langkah)'
                : 'Citizen ODCB Protocol (4-Step Decision Tree)'
              : lang === 'id'
              ? 'Etika Menemukan Benda Diduga Cagar Budaya (ODCB)'
              : 'Ethics When Finding Suspected Heritage (ODCB)'}
          </h2>
          {odcbCompleted && (
            <span className="flex items-center gap-1 font-mono text-[10px] text-[var(--accent-verified)]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {lang === 'id' ? 'PROTOKOL SELESAI' : 'PROTOCOL COMPLETED'}
            </span>
          )}
        </div>

        {mode === 'jelajah' ? (
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { n: '01', t: lang === 'id' ? 'Jangan Digali' : 'Do Not Dig', d: lang === 'id' ? 'Biarkan temuan tetap pada posisi asli (in-situ).' : 'Keep the find untouched in-situ.' },
              { n: '02', t: lang === 'id' ? 'Jangan Dicuci' : 'Do Not Wash', d: lang === 'id' ? 'Lumpur dan kerak menyimpan residu mikro berharga.' : 'Soil and crusts hold microscopic residue evidence.' },
              { n: '03', t: lang === 'id' ? 'Rahasiakan GPS' : 'Withhold GPS', d: lang === 'id' ? 'Jangan unggah titik persis ke media sosial publik.' : 'Never post exact coordinates on social media.' },
              { n: '04', t: lang === 'id' ? 'Laporkan Resmi' : 'Report Officially', d: lang === 'id' ? 'Hubungi instansi pelestarian berwenang setempat.' : 'Notify the regional preservation agency.' },
            ].map((item) => (
              <div key={item.n} className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
                <span className="font-mono text-xs text-[var(--accent-ochre)]">{item.n}</span>
                <h3 className="mt-1 font-serif text-base font-medium">{item.t}</h3>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">{item.d}</p>
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-4 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
            <div className="mb-3 flex items-center justify-between font-mono text-[11px] text-[var(--text-secondary)]">
              <span>
                {lang === 'id' ? `Langkah ${currentOdcbStep.stepNumber} dari 4` : `Step ${currentOdcbStep.stepNumber} of 4`}
              </span>
              <button
                type="button"
                onClick={() => {
                  setOdcbStepIdx(0);
                  setSelectedOdcbOption(null);
                }}
                className="cursor-pointer hover:text-[var(--text-primary)]"
              >
                {lang === 'id' ? 'Ulangi Skenario' : 'Restart Tree'}
              </button>
            </div>
            <p className="font-serif text-lg text-[var(--text-primary)]">{currentOdcbStep.prompt[lang]}</p>

            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
              {currentOdcbStep.options.map((opt) => {
                const picked = selectedOdcbOption === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setSelectedOdcbOption(opt.id);
                      if (opt.isRecommended && odcbStepIdx === ODCB_DECISION_TREE.length - 1) {
                        onCompleteOdcb();
                      }
                    }}
                    className={`cursor-pointer border p-4 text-left text-sm transition-colors ${
                      picked
                        ? opt.isRecommended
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

            {chosenOdcbOpt && (
              <div className="mt-4 border-t border-[var(--border-hairline)] pt-4 text-xs leading-relaxed">
                <p className={chosenOdcbOpt.isRecommended ? 'font-medium text-[var(--accent-verified)]' : 'font-medium text-[var(--accent-risk)]'}>
                  {chosenOdcbOpt.consequence[lang]}
                </p>
                <p className="mt-1 text-[var(--text-secondary)]">
                  <strong>{lang === 'id' ? 'Dampak Stratigrafi: ' : 'Stratigraphic Impact: '}</strong>
                  {chosenOdcbOpt.stratigraphyImpact[lang]}
                </p>
                {chosenOdcbOpt.isRecommended && odcbStepIdx < ODCB_DECISION_TREE.length - 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      setOdcbStepIdx((i) => i + 1);
                      setSelectedOdcbOption(null);
                    }}
                    className="mt-3 cursor-pointer bg-[var(--text-primary)] px-4 py-2 text-xs font-medium text-[var(--bg-canvas)]"
                  >
                    {lang === 'id' ? 'Lanjut ke Langkah Berikutnya →' : 'Continue to Next Step →'}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      <FieldNotesBox
        moduleKey="grid-forensik"
        notes={notes}
        lang={lang}
        onAddNote={onAddNote}
        onDeleteNote={onDeleteNote}
      />
    </div>
  );
}
