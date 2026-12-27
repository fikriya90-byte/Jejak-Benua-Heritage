import { AcousticRoomId, AcousticStimulusId, WoodSectionSample } from '../types/heritage';

/**
 * Mesin akustik fisik netral berbasis Web Audio API.
 * 100% sintetis di memori (tanpa berkas eksternal, tanpa musik/instrumen).
 */

export class NeutralAcousticEngine {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private masterGain: GainNode | null = null;
  private irCache: Partial<Record<AcousticRoomId, AudioBuffer>> = {};

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 1024;
      this.analyser.smoothingTimeConstant = 0.72;
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.85;
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  /**
   * Generator Impulse Response (IR) matematis untuk 3 ruang pembanding.
   */
  private getImpulseResponse(room: AcousticRoomId): AudioBuffer {
    const ctx = this.ensureContext();
    const cached = this.irCache[room];
    if (cached && cached.sampleRate === ctx.sampleRate) return cached;

    const sr = ctx.sampleRate;
    const config: Record<AcousticRoomId, { duration: number; decayExp: number; hfSmooth: number; earlyTaps: number[] }> = {
      open_air: { duration: 0.35, decayExp: 18, hfSmooth: 0.65, earlyTaps: [0.008, 0.022] },
      ulin_interior: { duration: 1.15, decayExp: 5.2, hfSmooth: 0.48, earlyTaps: [0.011, 0.021, 0.036, 0.054, 0.079] },
      modern_concrete: { duration: 2.35, decayExp: 2.35, hfSmooth: 0.14, earlyTaps: [0.009, 0.018, 0.029, 0.044, 0.062, 0.088] },
    };

    const cfg = config[room];
    const length = Math.floor(sr * cfg.duration);
    const buffer = ctx.createBuffer(2, length, sr);

    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let prev = 0;
      for (let i = 0; i < length; i++) {
        const t = i / sr;
        const env = Math.exp(-cfg.decayExp * t);
        const white = Math.random() * 2 - 1;
        // One-pole low-pass sederhana untuk mensimulasikan serapan frekuensi tinggi kayu vs beton
        const filtered = white * (1 - cfg.hfSmooth) + prev * cfg.hfSmooth;
        prev = filtered;
        data[i] = filtered * env * 0.45;
      }

      // Direct impulse
      data[0] = 0.85;
      // Early reflections geometris
      cfg.earlyTaps.forEach((tapSec, idx) => {
        const pos = Math.floor((tapSec + (ch === 1 ? 0.0023 : 0)) * sr);
        if (pos < length) {
          data[pos] += 0.32 * Math.pow(0.76, idx) * (idx % 2 === 0 ? 1 : -0.8);
        }
      });
    }

    this.irCache[room] = buffer;
    return buffer;
  }

  /**
   * Sintesis 3 stimulus akustik fisik netral (bukan musik).
   */
  public synthesizeStimulus(stimulus: AcousticStimulusId): AudioBuffer {
    const ctx = this.ensureContext();
    const sr = ctx.sampleRate;

    if (stimulus === 'wood_tap') {
      const len = Math.floor(sr * 1.1);
      const buf = ctx.createBuffer(1, len, sr);
      const d = buf.getChannelData(0);
      const strikes = [0.02, 0.46];
      strikes.forEach((start) => {
        const sIdx = Math.floor(start * sr);
        for (let i = 0; i < Math.floor(0.22 * sr) && sIdx + i < len; i++) {
          const t = i / sr;
          const env = Math.exp(-38 * t);
          const body = Math.sin(2 * Math.PI * 315 * t) * 0.65 + Math.sin(2 * Math.PI * 645 * t) * 0.35;
          const click = (Math.random() * 2 - 1) * Math.exp(-260 * t) * 0.45;
          d[sIdx + i] += (body * env + click) * 0.72;
        }
      });
      return buf;
    }

    if (stimulus === 'plank_footstep') {
      const len = Math.floor(sr * 1.85);
      const buf = ctx.createBuffer(1, len, sr);
      const d = buf.getChannelData(0);
      const steps = [0.04, 0.58, 1.12];
      steps.forEach((start, idx) => {
        const sIdx = Math.floor(start * sr);
        const fBase = idx % 2 === 0 ? 132 : 146;
        for (let i = 0; i < Math.floor(0.28 * sr) && sIdx + i < len; i++) {
          const t = i / sr;
          const thud = Math.sin(2 * Math.PI * (fBase - 25 * t) * t) * Math.exp(-22 * t);
          const scrape = (Math.random() * 2 - 1) * Math.exp(-42 * t) * 0.32;
          d[sIdx + i] += (thud * 0.78 + scrape) * 0.8;
        }
      });
      return buf;
    }

    // sirap_rain: tetesan hujan acak pada keping kayu sirap
    const len = Math.floor(sr * 2.1);
    const buf = ctx.createBuffer(1, len, sr);
    const d = buf.getChannelData(0);
    const dropCount = 36;
    for (let k = 0; k < dropCount; k++) {
      const sIdx = Math.floor(Math.random() * (len - Math.floor(0.08 * sr)));
      const freq = 950 + Math.random() * 1450;
      const amp = 0.16 + Math.random() * 0.28;
      for (let i = 0; i < Math.floor(0.045 * sr); i++) {
        const t = i / sr;
        const drop = (Math.sin(2 * Math.PI * freq * t) * 0.55 + (Math.random() * 2 - 1) * 0.45) * Math.exp(-95 * t);
        d[sIdx + i] += drop * amp;
      }
    }
    return buf;
  }

  public async playConvolved(
    room: AcousticRoomId,
    stimulus: AcousticStimulusId,
    customBuffer?: AudioBuffer | null
  ): Promise<void> {
    const ctx = this.ensureContext();
    if (!this.masterGain) return;

    const srcBuf = customBuffer ?? this.synthesizeStimulus(stimulus);
    const source = ctx.createBufferSource();
    source.buffer = srcBuf;

    const dryGain = ctx.createGain();
    const wetGain = ctx.createGain();

    if (room === 'open_air') {
      dryGain.gain.value = 0.85;
      wetGain.gain.value = 0.18;
    } else if (room === 'ulin_interior') {
      dryGain.gain.value = 0.55;
      wetGain.gain.value = 0.65;
    } else {
      dryGain.gain.value = 0.36;
      wetGain.gain.value = 0.92;
    }

    const convolver = ctx.createConvolver();
    convolver.buffer = this.getImpulseResponse(room);

    source.connect(dryGain);
    dryGain.connect(this.masterGain);

    source.connect(convolver);
    convolver.connect(wetGain);
    wetGain.connect(this.masterGain);

    source.start();
  }

  /**
   * Memainkan ketukan resonansi sintetis berdasarkan parameter penampang tiang kayu ulin.
   */
  public playTimberKnock(sample: WoodSectionSample): void {
    const ctx = this.ensureContext();
    if (!this.masterGain) return;

    const sr = ctx.sampleRate;
    const len = Math.floor(sr * 0.95);
    const buf = ctx.createBuffer(1, len, sr);
    const d = buf.getChannelData(0);

    const f1 = sample.fundamentalHz;
    const fSplit = f1 * (1.16 + sample.splitPeakRatio * 0.08);
    const f2 = f1 * 2.04;

    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const env = Math.exp(-sample.decayRate * t);
      const click = (Math.random() * 2 - 1) * Math.exp(-180 * t) * 0.42;
      const main = Math.sin(2 * Math.PI * f1 * t);
      const split = Math.sin(2 * Math.PI * fSplit * t) * sample.splitPeakRatio * 0.65;
      const harmonic = Math.sin(2 * Math.PI * f2 * t) * 0.24;
      const grit = (Math.random() * 2 - 1) * sample.noiseFloor * env;
      d[i] = (main + split + harmonic) * env * 0.55 + click + grit;
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(this.masterGain);
    src.start();
  }

  public async decodeAudioFile(file: File): Promise<AudioBuffer> {
    const ctx = this.ensureContext();
    const arrayBuf = await file.arrayBuffer();
    return ctx.decodeAudioData(arrayBuf);
  }
}

/**
 * Kurva spektrum resonansi analitik (100..1000 Hz) untuk visualisasi jelas di Canvas
 * mendampingi pemutaran AudioBuffer di Web Audio API.
 */
export function computeResonanceCurve(sample: WoodSectionSample, bins = 180): { hz: number; amp: number }[] {
  const minHz = 80;
  const maxHz = 1080;
  const f1 = sample.fundamentalHz;
  const fSplit = f1 * (1.16 + sample.splitPeakRatio * 0.08);
  const f2 = f1 * 2.04;
  const bw = 20 + (10 - sample.decayRate) * 4.2;

  const points: { hz: number; amp: number }[] = [];
  for (let i = 0; i < bins; i++) {
    const hz = minHz + ((maxHz - minHz) * i) / (bins - 1);
    const p1 = Math.exp(-Math.pow((hz - f1) / bw, 2));
    const pSplit = sample.splitPeakRatio * 0.85 * Math.exp(-Math.pow((hz - fSplit) / (bw * 1.15), 2));
    const p2 = 0.28 * Math.exp(-Math.pow((hz - f2) / (bw * 1.35), 2));
    const floor = sample.noiseFloor * (0.4 + 0.35 * Math.sin(hz * 0.14) ** 2);
    const amp = Math.min(1, p1 + pSplit + p2 + floor);
    points.push({ hz, amp });
  }
  return points;
}

export const acousticEngine = new NeutralAcousticEngine();
