import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, Headphones, Play, QrCode, Upload } from 'lucide-react';
import { ACOUSTIC_LOCUS, ACOUSTIC_ROOMS, TIMBER_ZONE_SAMPLES } from '../data/acousticData';
import { acousticEngine, computeResonanceCurve } from '../lib/acousticEngine';
import {
  AcousticRoomId,
  AcousticStimulusId,
  AudienceMode,
  FieldNote,
  Language,
  TimberZoneId,
  WoodSectionSample,
} from '../types/heritage';
import { FieldNotesBox } from './FieldNotesBox';
import { GlossTerm } from './GlossTerm';
import { StatusBadge } from './StatusBadge';

interface AcousticModuleProps {
  mode: AudienceMode;
  lang: Language;
  challengeSamples: WoodSectionSample[];
  challengeSolved: boolean;
  notes: FieldNote[];
  onSolveChallenge: () => void;
  onAddNote: (moduleKey: string, text: string) => void;
  onDeleteNote: (id: string) => void;
  onBack: () => void;
  onOpenQr: () => void;
}

export function AcousticModule({
  mode,
  lang,
  challengeSamples,
  challengeSolved,
  notes,
  onSolveChallenge,
  onAddNote,
  onDeleteNote,
  onBack,
  onOpenQr,
}: AcousticModuleProps) {
  const [room, setRoom] = useState<AcousticRoomId>('ulin_interior');
  const [stimulus, setStimulus] = useState<AcousticStimulusId>('wood_tap');
  const [customAudioBuf, setCustomAudioBuf] = useState<AudioBuffer | null>(null);
  const [customAudioName, setCustomAudioName] = useState<string | null>(null);
  const [selectedZone, setSelectedZone] = useState<TimberZoneId>('base');
  const [activeSample, setActiveSample] = useState<WoodSectionSample>(TIMBER_ZONE_SAMPLES[0]);
  const [challengePick, setChallengePick] = useState<string | null>(null);
  const [challengeMsg, setChallengeMsg] = useState<string>('');
  const [audioStatus, setAudioStatus] = useState<string>('');

  const waveCanvasRef = useRef<HTMLCanvasElement>(null);
  const fftCanvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number | null>(null);

  const startWaveformLoop = () => {
    if (animRef.current) cancelAnimationFrame(animRef.current);
    const draw = () => {
      const canvas = waveCanvasRef.current;
      const analyser = acousticEngine.getAnalyser();
      if (!canvas || !analyser) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const w = canvas.width;
      const h = canvas.height;
      const buf = new Uint8Array(analyser.frequencyBinCount);
      analyser.getByteTimeDomainData(buf);

      ctx.fillStyle = '#1D1C19';
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(213,207,194,0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();

      ctx.strokeStyle = '#C9A367';
      ctx.lineWidth = 2;
      ctx.beginPath();
      const slice = w / buf.length;
      for (let i = 0; i < buf.length; i++) {
        const y = (buf[i] / 128.0) * (h / 2);
        if (i === 0) ctx.moveTo(0, y);
        else ctx.lineTo(i * slice, y);
      }
      ctx.stroke();

      animRef.current = requestAnimationFrame(draw);
    };
    animRef.current = requestAnimationFrame(draw);
  };

  useEffect(() => {
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, []);

  // Gambar grafik baseline waveform diam saat awal
  useEffect(() => {
    const canvas = waveCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#1D1C19';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = 'rgba(213,207,194,0.28)';
    ctx.beginPath();
    ctx.moveTo(0, canvas.height / 2);
    ctx.lineTo(canvas.width, canvas.height / 2);
    ctx.stroke();
    ctx.fillStyle = '#A6A093';
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.fillText(
      lang === 'id' ? 'Klik Putar untuk menginisialisasi Web Audio API' : 'Click Play to initialize Web Audio API',
      16,
      24
    );
  }, [lang]);

  // Plot kurva spektrum frekuensi resonansi tiang kayu di Canvas
  useEffect(() => {
    const canvas = fftCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;

    const padL = 44;
    const padR = 16;
    const padT = 18;
    const padB = 30;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    ctx.fillStyle = '#1D1C19';
    ctx.fillRect(0, 0, w, h);

    // Grid frekuensi
    ctx.strokeStyle = 'rgba(234,229,217,0.12)';
    ctx.lineWidth = 1;
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillStyle = '#A6A093';
    [200, 400, 600, 800, 1000].forEach((hz) => {
      const x = padL + ((hz - 80) / 1000) * plotW;
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + plotH);
      ctx.stroke();
      ctx.fillText(`${hz}Hz`, x - 14, h - 10);
    });

    // Garis sumbu Y
    ctx.strokeStyle = 'rgba(234,229,217,0.28)';
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, padT + plotH);
    ctx.lineTo(padL + plotW, padT + plotH);
    ctx.stroke();

    const curve = computeResonanceCurve(activeSample, 180);
    ctx.strokeStyle = activeSample.splitPeakRatio > 0.35 ? '#E06B52' : '#639A70';
    ctx.fillStyle =
      activeSample.splitPeakRatio > 0.35 ? 'rgba(224,107,82,0.18)' : 'rgba(99,154,112,0.18)';
    ctx.lineWidth = 2;

    ctx.beginPath();
    curve.forEach((pt, idx) => {
      const x = padL + (idx / (curve.length - 1)) * plotW;
      const y = padT + plotH - pt.amp * (plotH - 8);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    ctx.lineTo(padL + plotW, padT + plotH);
    ctx.lineTo(padL, padT + plotH);
    ctx.closePath();
    ctx.fill();

    // Label puncak fundamental
    const peakX = padL + ((activeSample.fundamentalHz - 80) / 1000) * plotW;
    ctx.fillStyle = '#EAE5D9';
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.fillText(
      `f₀ ≈ ${activeSample.fundamentalHz} Hz (${activeSample.code})`,
      Math.min(w - 155, Math.max(padL + 6, peakX - 35)),
      padT + 14
    );
  }, [activeSample]);

  const handlePlayRoom = async (targetRoom: AcousticRoomId = room) => {
    try {
      await acousticEngine.playConvolved(targetRoom, stimulus, customAudioBuf);
      startWaveformLoop();
      const label = ACOUSTIC_ROOMS.find((r) => r.id === targetRoom)?.name[lang] ?? targetRoom;
      setAudioStatus(`${lang === 'id' ? 'Memutar simulasi:' : 'Playing simulation:'} ${label}`);
    } catch {
      setAudioStatus(
        lang === 'id' ? 'Peramban memblokir audio otomatis. Coba klik tombol lagi.' : 'Audio playback blocked. Click again.'
      );
    }
  };

  const handleSelectZone = (sample: WoodSectionSample) => {
    if (sample.zone) setSelectedZone(sample.zone);
    setActiveSample(sample);
    try {
      acousticEngine.playTimberKnock(sample);
      startWaveformLoop();
    } catch {
      setAudioStatus(
        lang === 'id' ? 'Peramban memblokir audio otomatis. Coba klik tombol lagi.' : 'Audio playback blocked. Click again.'
      );
    }
  };

  const handleUploadNeutralAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await acousticEngine.decodeAudioFile(file);
      setCustomAudioBuf(buf);
      setCustomAudioName(file.name);
      setAudioStatus(
        lang === 'id'
          ? `Berkas lokal siap dikonvolusi: ${file.name}`
          : `Local audio ready for convolution: ${file.name}`
      );
    } catch {
      setAudioStatus(
        lang === 'id' ? 'Gagal mendekode berkas audio. Gunakan .wav atau .mp3 standar.' : 'Could not decode file. Use standard .wav/.mp3.'
      );
    }
  };

  const handleVerifyChallenge = (sample: WoodSectionSample) => {
    setChallengePick(sample.id);
    setActiveSample(sample);
    try {
      acousticEngine.playTimberKnock(sample);
      startWaveformLoop();
    } catch {
      setAudioStatus(
        lang === 'id' ? 'Peramban memblokir audio otomatis. Coba klik tombol lagi.' : 'Audio playback blocked. Click again.'
      );
    }
    if (sample.isMostUrgent) {
      onSolveChallenge();
      setChallengeMsg(
        lang === 'id'
          ? `Tepat! ${sample.label.id} menunjukkan penurunan frekuensi fundamental (~${sample.fundamentalHz} Hz) dan split peak paling menonjol.`
          : `Correct! ${sample.label.en} exhibits the clearest downward frequency shift (~${sample.fundamentalHz} Hz) and split peak.`
      );
    } else {
      setChallengeMsg(
        lang === 'id'
          ? `Belum tepat. ${sample.label.id}: ${sample.interpretation.id}`
          : `Not quite. ${sample.label.en}: ${sample.interpretation.en}`
      );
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
          <StatusBadge status="simulasi_edukatif" lang={lang} />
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

      <header className="mb-6">
        <div className="text-xs text-[var(--text-secondary)]">
          03 · {lang === 'id' ? 'Bangunan Cagar Budaya' : 'Heritage Building'} · {ACOUSTIC_LOCUS.wilayahUmum}
        </div>
        <h1 className="mt-2 font-serif text-3xl font-medium text-[var(--text-primary)] sm:text-4xl">
          {lang === 'id'
            ? 'Ruang Akustik Arsitektural & Diagnostik Resonansi Kayu'
            : 'Architectural Room Acoustics & Timber Resonance Diagnostics'}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)]">
          {lang === 'id' ? (
            <>
              Eksperimen fisika pantulan bunyi netral pada interior{' '}
              <GlossTerm term="kayu ulin" lang={lang} /> dan atap{' '}
              <GlossTerm term="sirap" lang={lang} />, diikuti inspeksi ketukan resonansi non-destruktif pada penampang tiang struktural.
            </>
          ) : (
            <>
              Physical reflection experiments using neutral sounds inside{' '}
              <GlossTerm term="kayu ulin" lang={lang} /> and{' '}
              <GlossTerm term="sirap" lang={lang} /> interiors, plus non-destructive knock-resonance diagnostics on a structural pier.
            </>
          )}
        </p>
      </header>

      {/* Mandatory honest notice */}
      <div className="mb-8 border border-[var(--accent-brass)] bg-[var(--bg-surface)] px-4 py-3 text-xs leading-relaxed text-[var(--text-primary)]">
        {lang === 'id'
          ? 'Simulasi Edukatif Inspeksi Non-Destruktif — Dalam konservasi nyata wajib dikalibrasi dengan baseline historis dan uji ultrasonik; bukan sertifikat kelaikan struktur sipil.'
          : 'Educational Non-Destructive Inspection Simulation — Real conservation requires historical baseline calibration and ultrasonic testing; not a structural safety certificate.'}
      </div>

      {/* Part A: Room Impulse Response Convolution */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
            <h2 className="font-serif text-lg font-medium text-[var(--text-primary)]">
              {lang === 'id' ? 'Konvolusi Pantulan Ruang (Web Audio API)' : 'Room Reflection Convolution (Web Audio API)'}
            </h2>
            <span className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
              <Headphones className="h-3.5 w-3.5" />
              {lang === 'id' ? 'Disarankan pakai headphone' : 'Headphones recommended'}
            </span>
          </div>

          <div className="mt-4">
            <div className="mb-1.5 text-xs text-[var(--text-secondary)]">
              {lang === 'id' ? '1. Pilih Stimulus Bunyi Uji Fisik Netral (100% sintetis):' : '1. Choose Neutral Physical Test Stimulus (100% synthesized):'}
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {(
                [
                  { id: 'wood_tap', idLabel: 'Ketukan Impuls Kayu', enLabel: 'Wood Impulse Tap' },
                  { id: 'plank_footstep', idLabel: 'Langkah di Papan', enLabel: 'Plank Footstep' },
                  { id: 'sirap_rain', idLabel: 'Hujan di Atap Sirap', enLabel: 'Rain on Sirap Roof' },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    setStimulus(st.id);
                    setCustomAudioBuf(null);
                    setCustomAudioName(null);
                  }}
                  className={`cursor-pointer border px-3 py-2 text-xs font-medium transition-colors ${
                    stimulus === st.id && !customAudioBuf
                      ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-canvas)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--accent-ochre)]'
                  }`}
                >
                  {lang === 'id' ? st.idLabel : st.enLabel}
                </button>
              ))}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <label className="flex cursor-pointer items-center gap-1.5 text-xs text-[var(--accent-mahakam)] hover:underline">
                <Upload className="h-3.5 w-3.5" />
                <span>{lang === 'id' ? 'Atau unggah berkas .wav/.mp3 netral lokal' : 'Or load local neutral .wav/.mp3'}</span>
                <input type="file" accept="audio/*" onChange={handleUploadNeutralAudio} className="hidden" />
              </label>
              {customAudioName && <span className="font-mono text-[10px] text-[var(--text-secondary)]">({customAudioName})</span>}
            </div>
          </div>

          <div className="mt-5">
            <div className="mb-1.5 text-xs text-[var(--text-secondary)]">
              {lang === 'id' ? '2. Pilih Ruang Pembanding & Putar:' : '2. Select Comparison Space & Play:'}
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {ACOUSTIC_ROOMS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    setRoom(r.id);
                    void handlePlayRoom(r.id);
                  }}
                  className={`cursor-pointer border p-3 text-left transition-colors ${
                    room === r.id
                      ? 'border-[var(--accent-ochre)] bg-[var(--bg-elevated)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--text-primary)]'
                  }`}
                >
                  <div className="text-xs font-medium text-[var(--text-primary)]">{r.name[lang]}</div>
                  <div className="mt-1 font-mono text-[10px] tabular-nums text-[var(--text-secondary)]">
                    RT₆₀ ≈ {r.rt60ApproxSec} s · {lang === 'id' ? 'serap' : 'damp'} {Math.round(r.hfAbsorption * 100)}%
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void handlePlayRoom(room)}
              className="flex cursor-pointer items-center gap-2 bg-[var(--text-primary)] px-4 py-2 text-xs font-medium text-[var(--bg-canvas)] hover:bg-[var(--accent-ochre)]"
            >
              <Play className="h-3.5 w-3.5" />
              <span>{lang === 'id' ? 'Bandingkan Ruang Secara Live' : 'Compare Space Live'}</span>
            </button>
            {audioStatus && (
              <span className="font-mono text-[11px] text-[var(--text-secondary)]">{audioStatus}</span>
            )}
          </div>
        </div>

        {/* Live Waveform Output */}
        <div className="flex flex-col justify-between border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 lg:col-span-5">
          <div>
            <h3 className="font-serif text-base font-medium text-[var(--text-primary)]">
              {lang === 'id' ? 'Bentuk Gelombang & Peluruhan Waktu Nyata' : 'Live Waveform & Decay'}
            </h3>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {ACOUSTIC_ROOMS.find((r) => r.id === room)?.description[lang]}
            </p>
          </div>
          <div className="mt-4 overflow-hidden border border-[var(--border-hairline)]">
            <canvas ref={waveCanvasRef} width={440} height={150} className="block h-auto w-full" />
          </div>
          <p className="mt-2 font-mono text-[10px] text-[var(--text-secondary)]">
            {lang === 'id'
              ? 'Semua bunyi dibangkitkan lokal di memori Web Audio API tanpa unduhan eksternal.'
              : 'All audio is synthesized locally via Web Audio API with zero external downloads.'}
          </p>
        </div>
      </section>

      {/* Part B: Timber Knock Resonance Diagnostic */}
      <section className="mt-12 border-t border-[var(--border-hairline)] pt-8">
        <h2 className="font-serif text-2xl font-medium text-[var(--text-primary)]">
          {lang === 'id' ? 'Diagnostik Resonansi Tiang Kayu Ulin (Non-Destruktif)' : 'Non-Destructive Ulin Column Resonance Diagnostics'}
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-[var(--text-secondary)]">
          {lang === 'id'
            ? 'Sentuh salah satu dari 3 zona pada skema penampang tiang untuk memicu bunyi uji ketuk dan membaca kurva spektrum frekuensi (Hz).'
            : 'Click any of the 3 height zones along the timber column schematic to trigger a synthetic knock and plot its frequency spectrum (Hz).'}
        </p>

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Interactive SVG Column Cross-Section */}
          <div className="flex flex-col items-center border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 lg:col-span-4">
            <svg viewBox="0 0 260 320" className="h-auto w-full max-w-[260px]" role="img" aria-label="Skema 3 zona tiang kayu ulin">
              {/* Roof beam context */}
              <rect x="20" y="18" width="220" height="20" fill="#5A564D" opacity="0.55" />
              {/* Main column shaft */}
              <rect x="92" y="38" width="76" height="240" fill="#8C6B4A" fillOpacity="0.28" stroke="#5A564D" strokeWidth="1.5" />
              {/* Wood grain lines */}
              <line x1="112" y1="38" x2="112" y2="278" stroke="#5A564D" strokeOpacity="0.25" />
              <line x1="146" y1="38" x2="146" y2="278" stroke="#5A564D" strokeOpacity="0.25" />
              {/* Ground / tide line */}
              <line x1="20" y1="278" x2="240" y2="278" stroke="#2E5959" strokeWidth="2.5" />
              <text x="26" y="296" className="fill-[var(--accent-mahakam)] font-mono text-[10px]">
                {lang === 'id' ? 'Zona Tanah / Pasang' : 'Damp Soil / Tide Line'}
              </text>

              {TIMBER_ZONE_SAMPLES.map((s) => {
                const yMap: Record<TimberZoneId, number> = { top: 62, mid: 144, base: 220 };
                const y = yMap[s.zone ?? 'mid'];
                const active = selectedZone === s.zone && activeSample.id === s.id;
                const accent = s.moistureRisk === 'tinggi' ? '#C44D34' : s.moistureRisk === 'sedang' ? '#B38B4D' : '#3F6A4A';
                return (
                  <g key={s.id} onClick={() => handleSelectZone(s)} className="cursor-pointer">
                    <rect
                      x="86"
                      y={y}
                      width="88"
                      height="44"
                      fill={active ? accent : 'var(--bg-canvas)'}
                      fillOpacity={active ? 0.35 : 0.72}
                      stroke={active ? accent : 'var(--border-hairline)'}
                      strokeWidth={active ? 2 : 1}
                    />
                    <circle cx="130" cy={y + 22} r="7" fill={accent} />
                    <text
                      x="184"
                      y={y + 26}
                      className="fill-[var(--text-primary)] font-mono text-[10px]"
                    >
                      {s.zone === 'top' ? (lang === 'id' ? 'Atas' : 'Top') : s.zone === 'mid' ? (lang === 'id' ? 'Tengah' : 'Mid') : (lang === 'id' ? 'Pangkal' : 'Base')}
                    </text>
                  </g>
                );
              })}
            </svg>
            <div className="mt-3 grid w-full grid-cols-3 gap-1.5">
              {TIMBER_ZONE_SAMPLES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => handleSelectZone(s)}
                  className={`cursor-pointer border px-2 py-1.5 text-[11px] font-medium ${
                    activeSample.id === s.id
                      ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-canvas)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
                  }`}
                >
                  {s.zone === 'top' ? (lang === 'id' ? 'Atas' : 'Top') : s.zone === 'mid' ? (lang === 'id' ? 'Tengah' : 'Mid') : (lang === 'id' ? 'Pangkal' : 'Base')}
                </button>
              ))}
            </div>
          </div>

          {/* Live Spectrum Plot */}
          <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
              <div>
                <h3 className="font-serif text-lg font-medium text-[var(--text-primary)]">
                  {activeSample.label[lang]}
                </h3>
                <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                  {activeSample.elevationDesc[lang]} · f₀ ≈ {activeSample.fundamentalHz} Hz
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleSelectZone(activeSample)}
                className="flex cursor-pointer items-center gap-1.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs hover:border-[var(--accent-ochre)]"
              >
                <Play className="h-3.5 w-3.5" />
                <span>{lang === 'id' ? 'Ketuk Ulang' : 'Re-Knock'}</span>
              </button>
            </div>

            <div className="overflow-hidden border border-[var(--border-hairline)]">
              <canvas ref={fftCanvasRef} width={680} height={220} className="block h-auto w-full" />
            </div>

            <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
              {activeSample.interpretation[lang]}
            </p>
          </div>
        </div>
      </section>

      {/* Mode Specific Footer Section */}
      {mode === 'jelajah' ? (
        <section className="mt-10 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
          <h3 className="font-serif text-xl font-medium text-[var(--text-primary)]">
            {lang === 'id' ? 'Mengapa Kapasitas Pengunjung Lantai Kayu Dibatasi?' : 'Why Historic Timber Floor Capacity Is Capped'}
          </h3>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--text-secondary)]">
            {lang === 'id'
              ? 'Getaran langkah kaki berulang dari kerumunan besar memperbesar tegangan dinamis pada sambungan pasak dan pangkal tiang yang mungkin sudah mengalami pelemahan inti. Membatasi jumlah pengunjung per sesi menjaga beban struktural tetap ringan tanpa harus mengganti kayu bersejarah dengan beton modern.'
              : 'Repeated crowd footstep vibrations amplify dynamic stress on historic pegs and pier bases that may already hold hidden internal weakening. Limiting visitors per session keeps live loads light without replacing historic timber with concrete.'}
          </p>
        </section>
      ) : (
        <section className="mt-10 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-serif text-xl font-medium text-[var(--text-primary)]">
                {lang === 'id'
                  ? 'Tantangan Investigasi: Pilih Sampel Paling Mendesak (A, B, atau C)'
                  : 'Investigation Challenge: Identify the Most Urgent Post (A, B, or C)'}
              </h3>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                {lang === 'id'
                  ? 'Klik setiap sampel anonim untuk mendengar ketukan uji dan membaca spektrum FFT-nya.'
                  : 'Click each blind sample to hear the test knock and inspect its FFT spectrum.'}
              </p>
            </div>
            {challengeSolved && (
              <span className="flex items-center gap-1 font-mono text-[10px] text-[var(--accent-verified)]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {lang === 'id' ? 'TERSELESAIKAN' : 'SOLVED'}
              </span>
            )}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {challengeSamples.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => handleVerifyChallenge(s)}
                className={`cursor-pointer border p-4 text-left transition-colors ${
                  challengePick === s.id
                    ? s.isMostUrgent
                      ? 'border-[var(--accent-verified)] bg-[var(--bg-canvas)]'
                      : 'border-[var(--accent-risk)] bg-[var(--bg-canvas)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent-ochre)]'
                }`}
              >
                <div className="font-mono text-sm font-semibold text-[var(--accent-ochre)]">
                  {s.label[lang]}
                </div>
                <div className="mt-1 text-xs text-[var(--text-secondary)]">{s.elevationDesc[lang]}</div>
                <div className="mt-2 font-mono text-[11px] tabular-nums">
                  f₀ ≈ {s.fundamentalHz} Hz
                </div>
              </button>
            ))}
          </div>
          {challengeMsg && (
            <div className="mt-4 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-3 text-sm">
              {challengeMsg}
            </div>
          )}
        </section>
      )}

      <FieldNotesBox
        moduleKey="akustik"
        notes={notes}
        lang={lang}
        onAddNote={onAddNote}
        onDeleteNote={onDeleteNote}
      />
    </div>
  );
}
