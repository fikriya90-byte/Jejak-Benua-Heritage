import { KarstParameters } from '../types/heritage';

export interface KarstMetrics {
  pigmentRemainingPct: number;
  pigmentLossPct: number;
  carbonationRiskIndex: number; // 0..100
  biofilmRatePerYear: number; // %/yr conceptual
  uncertaintyBandPct: number; // ±%
  statusLevel: 'stabil' | 'waspada' | 'kritis';
}

/**
 * Persamaan diferensial konseptual sederhana (model edukatif, bukan PINNs lapangan).
 * dP/dt = - (k_carb * CO2_factor + k_rh * RH_stress + k_bio * biofilm_t) * P
 * diintegrasikan dengan langkah Euler halus dt = 0.25 tahun.
 */
export function computeKarstMetrics(params: KarstParameters): KarstMetrics {
  const canopyLoss = Math.max(0, Math.min(1, (100 - params.canopyCoverPct) / 80)); // 0.125..1
  const rhStress = Math.max(0, Math.min(1, params.humidityVolatility / 100)); // 0..1
  const co2Factor = Math.max(0, Math.min(1, params.co2LoadIndex / 100)); // 0.1..1

  const dt = 0.25;
  const steps = Math.round(params.yearsAhead / dt);

  let pigment = 100.0;
  let biofilm = 0.08; // fraksi konseptual awal 0..1

  for (let i = 0; i < steps; i++) {
    // Pertumbuhan biofilm dipicu oleh hilangnya tajuk penyangga + fluktuasi RH
    const dBio = (0.012 + 0.045 * canopyLoss + 0.032 * rhStress) * biofilm * (1 - biofilm);
    biofilm = Math.min(0.92, biofilm + dBio * dt);

    // Laju pelapukan karbonat & pengelupasan pigmen
    const kCarb = 0.0022 * (0.2 + 2.4 * co2Factor) * (0.55 + 0.9 * canopyLoss);
    const kRh = 0.0028 * Math.pow(rhStress, 1.35) * (0.7 + 0.7 * canopyLoss);
    const kBio = 0.0042 * biofilm;

    const totalDecay = kCarb + kRh + kBio;
    pigment = Math.max(5, pigment * (1 - totalDecay * dt));
  }

  const pigmentLossPct = Math.round((100 - pigment) * 10) / 10;
  const pigmentRemainingPct = Math.round(pigment * 10) / 10;

  const carbonationRiskIndex = Math.round(
    Math.min(100, co2Factor * 52 + canopyLoss * 28 + rhStress * 20)
  );
  const biofilmRatePerYear = Math.round(
    (0.08 + canopyLoss * 1.45 + rhStress * 1.1) * 100
  ) / 100;

  // Ketidakpastian meningkat seiring rentang waktu prediksi dan minimnya tajuk pengamatan
  const uncertaintyBandPct = Math.round(
    (2.5 + params.yearsAhead * 0.28 + canopyLoss * 3.8 + rhStress * 2.1) * 10
  ) / 10;

  let statusLevel: KarstMetrics['statusLevel'] = 'stabil';
  if (pigmentLossPct >= 22 || carbonationRiskIndex >= 72) {
    statusLevel = 'kritis';
  } else if (pigmentLossPct >= 12 || carbonationRiskIndex >= 46) {
    statusLevel = 'waspada';
  }

  return {
    pigmentRemainingPct,
    pigmentLossPct,
    carbonationRiskIndex,
    biofilmRatePerYear,
    uncertaintyBandPct,
    statusLevel,
  };
}

/**
 * Pseudo-random deterministik untuk tekstur batuan & pola biofilm konsisten di setiap render.
 */
function seededNoise(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothNoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = seededNoise(ix, iy);
  const b = seededNoise(ix + 1, iy);
  const c = seededNoise(ix, iy + 1);
  const d = seededNoise(ix + 1, iy + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function fbmNoise(x: number, y: number): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 4; i++) {
    value += amp * smoothNoise(x * freq, y * freq);
    freq *= 2.02;
    amp *= 0.5;
  }
  return value;
}

export function createBaseKarstCanvas(width: number, height: number): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = width;
  off.height = height;
  const ctx = off.getContext('2d');
  if (!ctx) return off;

  const img = ctx.createImageData(width, height);
  const data = img.data;

  // Lapisan batu gamping berpori + kerak kalsit
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const nx = x / width;
      const ny = y / height;
      const base = fbmNoise(nx * 9.5, ny * 7.5);
      const pores = fbmNoise(nx * 28, ny * 24);
      const streak = Math.sin(nx * 22 + base * 4) * 0.5 + 0.5;
      const calcite = Math.max(0, (streak - 0.72) * 3.0) * (1 - Math.abs(ny - 0.5));

      let r = 166 + base * 38 - (pores < 0.36 ? 26 : 0) + calcite * 28;
      let g = 152 + base * 35 - (pores < 0.36 ? 24 : 0) + calcite * 28;
      let b = 132 + base * 30 - (pores < 0.36 ? 20 : 0) + calcite * 25;

      // Vignette tepi batu gua halus
      const dx = nx - 0.5;
      const dy = ny - 0.5;
      const vig = Math.max(0.68, 1 - (dx * dx + dy * dy) * 0.9);
      r *= vig;
      g *= vig;
      b *= vig;

      const idx = (y * width + x) * 4;
      data[idx] = Math.min(255, Math.max(0, r));
      data[idx + 1] = Math.min(255, Math.max(0, g));
      data[idx + 2] = Math.min(255, Math.max(0, b));
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Gambar bidang pigmen merah-okre ilustratif abstrak geometris (non-figuratif)
  ctx.save();
  ctx.globalAlpha = 0.78;
  ctx.strokeStyle = '#8F3E28';
  ctx.fillStyle = '#8F3E28';
  ctx.lineWidth = Math.max(4, width * 0.011);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Lingkaran konsentris skematis non-figuratif
  const cx = width * 0.36;
  const cy = height * 0.48;
  const radii = [height * 0.09, height * 0.16, height * 0.23];
  radii.forEach((rad, i) => {
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0.25 + i * 0.2, Math.PI * 1.9 - i * 0.15);
    ctx.stroke();
  });

  // Garis patah paralel (zig-zag geometris uji)
  ctx.beginPath();
  const sx = width * 0.58;
  const sy = height * 0.34;
  ctx.moveTo(sx, sy);
  for (let k = 1; k <= 5; k++) {
    ctx.lineTo(sx + k * width * 0.045, sy + (k % 2 === 0 ? 0 : height * 0.09));
  }
  ctx.stroke();

  // Blok titik uji pigmen mineral
  const gridX = width * 0.6;
  const gridY = height * 0.58;
  for (let gy = 0; gy < 3; gy++) {
    for (let gx = 0; gx < 4; gx++) {
      ctx.beginPath();
      ctx.arc(gridX + gx * width * 0.055, gridY + gy * height * 0.075, width * 0.012, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  return off;
}
