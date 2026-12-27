import { fbmNoise } from './karstModel';

export interface RtiSurfaceData {
  width: number;
  height: number;
  heights: Float32Array;
  normals: Float32Array; // [Nx, Ny, Nz] * width * height
  missingMask: Uint8Array; // 1 = Area Aus / Tidak Direkonstruksi AI
  baseAlbedo: Float32Array; // grayscale stone tone 0..1
}

export type RtiLightMode = 'flat' | 'raking' | 'normal_map';

/**
 * Membangun lempeng batu uji prosedural 480x360 (optimal untuk ponsel & desktop):
 * - Tekstur butiran batu andesit/pasir
 * - Guratan pahat geometris linier abstrak (non-historis)
 * - Erosi alami membulat
 * - Retak vertikal struktural
 * - Goresan tajam baru (simulasi vandalisme)
 * - Satu bidang kosong berbatas tegas bertanda "AREA AUS — TIDAK DIREKONSTRUKSI AI"
 */
export function buildProceduralRtiSurface(width = 480, height = 360): RtiSurfaceData {
  const heights = new Float32Array(width * height);
  const missingMask = new Uint8Array(width * height);
  const baseAlbedo = new Float32Array(width * height);

  // Area kosong tidak direkonstruksi sesuai EpiAnnotation 'ann-missing'
  const mx0 = Math.floor(width * 0.6);
  const my0 = Math.floor(height * 0.52);
  const mx1 = Math.floor(width * 0.89);
  const my1 = Math.floor(height * 0.82);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const nx = x / width;
      const ny = y / height;

      if (x >= mx0 && x <= mx1 && y >= my0 && y <= my1) {
        missingMask[idx] = 1;
        heights[idx] = 0.5;
        baseAlbedo[idx] = 0.5;
        continue;
      }

      // Tekstur batu dasar
      let h = 0.68 + fbmNoise(nx * 10, ny * 8) * 0.14 + fbmNoise(nx * 44, ny * 36) * 0.045;
      let alb = 0.58 + fbmNoise(nx * 14, ny * 12) * 0.15;

      // Bingkai pahat geometris abstrak (uji raking light)
      const inOuterBorder =
        (nx > 0.07 && nx < 0.93 && (Math.abs(ny - 0.1) < 0.008 || Math.abs(ny - 0.9) < 0.008)) ||
        (ny > 0.1 && ny < 0.9 && (Math.abs(nx - 0.07) < 0.006 || Math.abs(nx - 0.93) < 0.006));
      if (inOuterBorder) {
        h -= 0.11;
      }

      // Guratan pahat linier abstrak dangkal (baris karakter uji geometris non-bahasa)
      const rows = [0.28, 0.42, 0.56, 0.72];
      rows.forEach((ry, ri) => {
        if (Math.abs(ny - ry) < 0.042 && nx > 0.13 && nx < 0.56) {
          const glyphPhase = Math.sin(nx * 96 + ri * 2.1);
          const strokeV = Math.abs(glyphPhase) > 0.84;
          const strokeH = Math.abs(ny - ry + 0.022) < 0.007 && Math.sin(nx * 42 + ri) > -0.25;
          const diag = Math.abs((ny - ry) - Math.sin(nx * 48 + ri * 3.1) * 0.025) < 0.006 && Math.cos(nx * 24) > 0.05;
          if (strokeV || strokeH || diag) {
            h -= 0.075;
            alb -= 0.03;
          }
        }
      });

      // Pola konsentris uji relief mikro di kiri bawah
      const dxc = (nx - 0.27) * (width / height);
      const dyc = ny - 0.67;
      const dist = Math.sqrt(dxc * dxc + dyc * dyc);
      if (dist > 0.05 && dist < 0.14) {
        const ring = Math.sin(dist * 160);
        if (ring > 0.55) {
          h -= 0.085;
        }
      }

      // 1. Erosi alami membulat (kiri atas)
      const eDx = (nx - 0.24) / 0.11;
      const eDy = (ny - 0.31) / 0.12;
      const eDist = Math.sqrt(eDx * eDx + eDy * eDy);
      if (eDist < 1.0) {
        const pit = Math.pow(1 - eDist, 1.8) * (0.65 + fbmNoise(nx * 28, ny * 28) * 0.55);
        h -= pit * 0.22;
        alb -= pit * 0.08;
      }

      // 2. Retak vertikal struktural (tengah x ~ 0.49)
      const crackCenter = 0.49 + Math.sin(ny * 14) * 0.012 + Math.cos(ny * 33) * 0.004;
      const cDist = Math.abs(nx - crackCenter);
      if (ny > 0.08 && ny < 0.86 && cDist < 0.014) {
        const cDepth = Math.pow(1 - cDist / 0.014, 1.6);
        h -= cDepth * 0.32;
        alb -= cDepth * 0.2;
      }

      // 3. Goresan tajam baru (simulasi vandalisme di kanan atas)
      if (nx > 0.63 && nx < 0.82 && ny > 0.18 && ny < 0.33) {
        const s1 = Math.abs((ny - 0.21) - (nx - 0.64) * 0.52);
        const s2 = Math.abs((ny - 0.3) + (nx - 0.65) * 0.48);
        if (s1 < 0.0055 || s2 < 0.0055) {
          h -= 0.2;
          alb += 0.14; // goresan baru lebih terang / tajam
        }
      }

      heights[idx] = Math.max(0, Math.min(1, h));
      baseAlbedo[idx] = Math.max(0.25, Math.min(0.95, alb));
    }
  }

  const normals = computeNormalsFromHeights(heights, width, height, 6.2);
  return { width, height, heights, normals, missingMask, baseAlbedo };
}

/**
 * Menghitung normal map (Nx, Ny, Nz) dari heightmap menggunakan selisih pusat (central difference).
 */
export function computeNormalsFromHeights(
  heights: Float32Array,
  width: number,
  height: number,
  strength = 5.5
): Float32Array {
  const normals = new Float32Array(width * height * 3);

  for (let y = 0; y < height; y++) {
    const ym = Math.max(0, y - 1);
    const yp = Math.min(height - 1, y + 1);
    for (let x = 0; x < width; x++) {
      const xm = Math.max(0, x - 1);
      const xp = Math.min(width - 1, x + 1);

      const hL = heights[y * width + xm];
      const hR = heights[y * width + xp];
      const hU = heights[ym * width + x];
      const hD = heights[yp * width + x];

      const dx = (hL - hR) * strength;
      const dy = (hU - hD) * strength;
      const dz = 1.0;

      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);
      const nIdx = (y * width + x) * 3;
      normals[nIdx] = dx * invLen;
      normals[nIdx + 1] = dy * invLen;
      normals[nIdx + 2] = dz * invLen;
    }
  }

  return normals;
}

/**
 * Render Lambertian dot product max(0, N·L) ke ImageData pada canvas tujuan.
 */
export function renderRtiFrame(
  surface: RtiSurfaceData,
  lightX: number, // -1..1
  lightY: number, // -1..1
  lightZ: number, // 0.12..1.8
  mode: RtiLightMode
): ImageData {
  const { width, height, normals, missingMask, baseAlbedo } = surface;
  const img = new ImageData(width, height);
  const out = img.data;

  // Normalisasi vektor arah cahaya
  const invL = 1 / Math.sqrt(lightX * lightX + lightY * lightY + lightZ * lightZ);
  const lx = lightX * invL;
  const ly = lightY * invL;
  const lz = lightZ * invL;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const pIdx = y * width + x;
      const oIdx = pIdx * 4;

      if (missingMask[pIdx] === 1) {
        // Bidang kosong arsir diagonal tegas (Area Aus / Tidak Direkonstruksi AI)
        const stripe = (x + y) % 14 < 3;
        out[oIdx] = stripe ? 172 : 216;
        out[oIdx + 1] = stripe ? 164 : 210;
        out[oIdx + 2] = stripe ? 150 : 196;
        out[oIdx + 3] = 255;
        continue;
      }

      const nIdx = pIdx * 3;
      const nx = normals[nIdx];
      const ny = normals[nIdx + 1];
      const nz = normals[nIdx + 2];

      if (mode === 'normal_map') {
        out[oIdx] = Math.round((nx * 0.5 + 0.5) * 255);
        out[oIdx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
        out[oIdx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
        out[oIdx + 3] = 255;
        continue;
      }

      const alb = baseAlbedo[pIdx];

      if (mode === 'flat') {
        // Cahaya siang datar (hampir tegak lurus + ambient kuat) -> guratan dangkal tampak samar
        const dot = Math.max(0, nz * 0.98 + nx * 0.1 + ny * 0.1);
        const shade = 0.62 + dot * 0.38;
        out[oIdx] = Math.min(255, Math.round(218 * alb * shade));
        out[oIdx + 1] = Math.min(255, Math.round(210 * alb * shade));
        out[oIdx + 2] = Math.min(255, Math.round(196 * alb * shade));
        out[oIdx + 3] = 255;
        continue;
      }

      // Mode senter miring (Raking Light) dengan sorot spekular mikro lembut
      const dot = Math.max(0, nx * lx + ny * ly + nz * lz);
      const spec = Math.pow(Math.max(0, (nx * lx + ny * ly + nz * (lz + 1)) / Math.sqrt(lx * lx + ly * ly + (lz + 1) * (lz + 1))), 18) * 0.22;
      const shade = 0.12 + dot * 1.18 + spec;

      out[oIdx] = Math.min(255, Math.round(234 * alb * shade));
      out[oIdx + 1] = Math.min(255, Math.round(220 * alb * shade));
      out[oIdx + 2] = Math.min(255, Math.round(198 * alb * shade));
      out[oIdx + 3] = 255;
    }
  }

  return img;
}

/**
 * Muat gambar/heightmap grayscale lokal milik pengguna ke mesin RTI tanpa unggahan server.
 */
export async function loadImageToRtiSurface(file: File, width = 480, height = 360): Promise<RtiSurfaceData> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal membaca berkas gambar lokal.'));
      el.src = url;
    });

    const off = document.createElement('canvas');
    off.width = width;
    off.height = height;
    const ctx = off.getContext('2d');
    if (!ctx) throw new Error('Konteks canvas 2D tidak tersedia.');

    ctx.fillStyle = '#888888';
    ctx.fillRect(0, 0, width, height);

    const scale = Math.min(width / img.width, height / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    ctx.drawImage(img, (width - dw) / 2, (height - dh) / 2, dw, dh);

    const data = ctx.getImageData(0, 0, width, height).data;
    const heights = new Float32Array(width * height);
    const baseAlbedo = new Float32Array(width * height);
    const missingMask = new Uint8Array(width * height);

    for (let i = 0; i < width * height; i++) {
      const r = data[i * 4];
      const g = data[i * 4 + 1];
      const b = data[i * 4 + 2];
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      heights[i] = lum;
      baseAlbedo[i] = 0.42 + lum * 0.48;
      missingMask[i] = 0;
    }

    const normals = computeNormalsFromHeights(heights, width, height, 6.8);
    return { width, height, heights, normals, missingMask, baseAlbedo };
  } finally {
    URL.revokeObjectURL(url);
  }
}
