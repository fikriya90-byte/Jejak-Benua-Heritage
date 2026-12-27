import { generateQrImageElement } from '../lib/qrGenerator';
import { AiPreset, HeritageRecord } from '../types/strata';

export interface EthicalGuardrails {
  preserveIdentity: boolean;
  lockHijab: boolean;
  clothingMode: 'keep_original' | 'modest_era';
  privacyConsent: boolean;
}

export interface PostcardOptions {
  ratio: '9:16' | '4:5' | '1:1';
  site: HeritageRecord;
  preset: AiPreset;
  isLocalCanvasMode: boolean;
  deepLink: string;
}

/**
 * Menyusun prompt pengunci etika, identitas wajah, hijab/penutup kepala,
 * busana sopan, dan martabat situs cagar budaya.
 */
export function buildEthicalAiPrompt(
  site: HeritageRecord,
  preset: AiPreset,
  guards: EthicalGuardrails
): string {
  const lines: string[] = [
    `Style Directive: ${preset.promptInstruksi}`,
    `Setting: ${site.promptAtmosferAi || site.nama}, ${site.keteranganDetail.kabKota}, East Kalimantan (${site.eraAcuanAi || preset.eraLabel}).`,
    'Heritage Dignity Rule: Preserve the integrity of historic architecture and sacred spaces. Never depict stepping on, climbing, writing on, or damaging heritage walls, carvings, or places of worship.',
  ];

  if (guards.preserveIdentity) {
    lines.push(
      preset.family === 'karikatur_editorial'
        ? 'Identity & Dignity Lock: Keep the subject clearly recognizable with balanced, respectful editorial proportions. Do NOT mock, distort grotesquely, or exaggerate unflatteringly.'
        : 'Identity Lock: Faithfully retain the subject’s authentic facial features, expression, and skin tone from the source photograph.'
    );
  }

  if (guards.lockHijab) {
    lines.push(
      'MANDATORY HIJAB / HEADWEAR LOCK: Keep any hijab, headscarf, or head covering fully intact, modest, opaque, and securely covering hair and neck exactly as worn in the source photo. NEVER remove, shorten, make transparent, or alter into an uncovered style.'
    );
  }

  if (guards.clothingMode === 'modest_era') {
    lines.push(
      'Attire Adaptation: Adapt clothing into tasteful, fully modest garments harmonizing with the selected historic era (e.g., long-sleeved tunic/baju kurung, modest kebaya, or classic collared jacket) without stereotypes or revealing cuts.'
    );
  } else {
    lines.push('Attire Lock: Keep the subject’s original clothing style, color harmony, and modesty level unchanged.');
  }

  lines.push(
    'Transparency Requirement: Produce a clean artistic souvenir composition suitable for a clearly labeled creative AI visualization postcard (not presented as an authentic archival photograph).'
  );

  return lines.join('\n\n');
}

/**
 * Mesin filter artistik & arsip lokal berbasis HTML5 Canvas (tanpa API key).
 * Mendukung 3 rona Foto Jadul dan 3 ilustrasi Editorial / Etsa (Sobel edge + posterize).
 */
export async function renderLocalCanvasEffect(
  sourceDataUrl: string,
  preset: AiPreset,
  intensity = 0.85,
  backdropUrl?: string
): Promise<string> {
  const srcImg = await loadImg(sourceDataUrl);
  const w = 960;
  const aspect = srcImg.height / Math.max(1, srcImg.width);
  const h = Math.round(Math.min(1280, Math.max(600, w * aspect)));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D tidak tersedia.');

  // Gambar latar belakang lembut ilustratif situs bila tersedia (sebagai framing pinggir halus)
  if (backdropUrl) {
    try {
      const bg = await loadImg(backdropUrl);
      ctx.save();
      ctx.globalAlpha = 0.25 * intensity;
      drawCover(ctx, bg, 0, 0, w, h);
      ctx.restore();
    } catch {
      // Abaikan bila gagal memuat backdrop
    }
  }

  // Gambar foto asli (cover-fit)
  drawCover(ctx, srcImg, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const srcCopy = new Uint8ClampedArray(d);
  const mix = Math.max(0.15, Math.min(1, intensity));

  if (preset.toneFilter === 'sepia' || preset.toneFilter === 'analog70' || preset.toneFilter === 'monokrom') {
    for (let i = 0; i < d.length; i += 4) {
      const r = srcCopy[i];
      const g = srcCopy[i + 1];
      const b = srcCopy[i + 2];
      let nr = r;
      let ng = g;
      let nb = b;

      if (preset.toneFilter === 'sepia') {
        nr = Math.min(255, r * 0.393 + g * 0.769 + b * 0.189 + 14);
        ng = Math.min(255, r * 0.349 + g * 0.686 + b * 0.168 + 6);
        nb = Math.min(255, r * 0.272 + g * 0.534 + b * 0.131 - 6);
      } else if (preset.toneFilter === 'analog70') {
        nr = Math.min(255, r * 1.08 + 14);
        ng = Math.min(255, g * 1.01 + 6);
        nb = Math.min(255, b * 0.84 + 12);
      } else {
        const lum = r * 0.299 + g * 0.587 + b * 0.114;
        const c = Math.min(255, Math.max(0, (lum - 128) * 1.18 + 128));
        nr = c;
        ng = c;
        nb = c * 0.98;
      }

      // Film grain halus
      const grain = (Math.random() - 0.5) * 18 * mix;
      d[i] = clamp(r * (1 - mix) + nr * mix + grain);
      d[i + 1] = clamp(g * (1 - mix) + ng * mix + grain);
      d[i + 2] = clamp(b * (1 - mix) + nb * mix + grain);
    }
    ctx.putImageData(imgData, 0, 0);
  } else {
    // Ilustrasi Editorial Klasik / Etsa / Cat Air menggunakan deteksi tepi Sobel + posterize lembut
    const gray = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) {
      const p = i * 4;
      gray[i] = srcCopy[p] * 0.299 + srcCopy[p + 1] * 0.587 + srcCopy[p + 2] * 0.114;
    }

    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        const p = idx * 4;

        const gx =
          -gray[idx - w - 1] + gray[idx - w + 1] +
          -2 * gray[idx - 1] + 2 * gray[idx + 1] +
          -gray[idx + w - 1] + gray[idx + w + 1];
        const gy =
          -gray[idx - w - 1] - 2 * gray[idx - w] - gray[idx - w + 1] +
          gray[idx + w - 1] + 2 * gray[idx + w] + gray[idx + w + 1];
        const edge = Math.min(255, Math.sqrt(gx * gx + gy * gy));

        const r = srcCopy[p];
        const g = srcCopy[p + 1];
        const b = srcCopy[p + 2];

        let nr = r;
        let ng = g;
        let nb = b;

        if (preset.toneFilter === 'etsa') {
          const lum = gray[idx];
          const hatch = (x + y) % 6 === 0 && lum < 130 ? 0.55 : 1;
          const ink = edge > 62 ? 0.18 : 1;
          const tone = Math.min(1, (lum > 180 ? 0.96 : lum > 110 ? 0.78 : 0.42) * hatch * ink);
          nr = 244 * tone + 22 * (1 - tone);
          ng = 236 * tone + 20 * (1 - tone);
          nb = 218 * tone + 18 * (1 - tone);
        } else if (preset.toneFilter === 'karikatur_warna') {
          // Posterize lembut + garis tinta editorial bermartabat
          const levels = 6;
          nr = Math.round(r / (255 / levels)) * (255 / levels) * 1.04;
          ng = Math.round(g / (255 / levels)) * (255 / levels) * 1.01;
          nb = Math.round(b / (255 / levels)) * (255 / levels) * 0.94;
          if (edge > 78) {
            nr *= 0.25;
            ng *= 0.24;
            nb *= 0.22;
          }
        } else {
          // cat_air: sapuan warna lembut di atas kertas kapas hangat + tepi pensil halus
          const paperR = 247;
          const paperG = 243;
          const paperB = 234;
          const wash = 0.62;
          nr = r * wash + paperR * (1 - wash);
          ng = g * wash + paperG * (1 - wash);
          nb = b * wash + paperB * (1 - wash);
          if (edge > 70) {
            nr *= 0.55;
            ng *= 0.52;
            nb *= 0.5;
          }
        }

        d[p] = clamp(r * (1 - mix) + nr * mix);
        d[p + 1] = clamp(g * (1 - mix) + ng * mix);
        d[p + 2] = clamp(b * (1 - mix) + nb * mix);
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }

  // Vignette editorial halus
  const grad = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.34, w / 2, h / 2, Math.max(w, h) * 0.68);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, preset.toneFilter === 'etsa' || preset.toneFilter === 'cat_air' ? 'rgba(194,142,54,0.22)' : 'rgba(13,15,14,0.38)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  return canvas.toDataURL('image/png');
}

/**
 * Ekspor Kartu Pos Digital PNG lengkap dengan watermark jujur dan Kode QR mini menuju halaman situs.
 */
export async function exportDigitalPostcardPng(
  processedDataUrl: string,
  opts: PostcardOptions
): Promise<string> {
  const dims: Record<PostcardOptions['ratio'], { w: number; h: number }> = {
    '9:16': { w: 1080, h: 1920 },
    '4:5': { w: 1080, h: 1350 },
    '1:1': { w: 1080, h: 1080 },
  };
  const { w, h } = dims[opts.ratio];
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D tidak tersedia.');

  // Bingkai arsip editorial datar
  ctx.fillStyle = '#F7F6F2';
  ctx.fillRect(0, 0, w, h);

  const pad = 56;
  const footerH = opts.ratio === '9:16' ? 300 : opts.ratio === '4:5' ? 250 : 210;
  const photoX = pad;
  const photoY = pad + 56;
  const photoW = w - pad * 2;
  const photoH = h - photoY - footerH;

  // Bar atas merek
  ctx.fillStyle = '#1D423A';
  ctx.font = '500 28px "Newsreader", Georgia, serif';
  ctx.fillText('Jejak Benua Heritage', pad, pad + 26);

  ctx.fillStyle = '#59564E';
  ctx.font = '400 18px "IBM Plex Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText((opts.preset.eraLabel || 'ARSIP').toUpperCase(), w - pad, pad + 25);
  ctx.textAlign = 'left';

  // Garis pemisah tipis atas
  ctx.strokeStyle = '#DCD7CD';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(pad, pad + 42);
  ctx.lineTo(w - pad, pad + 42);
  ctx.stroke();

  // Foto hasil filter / AI (sudut tajam arsip)
  const img = await loadImg(processedDataUrl);
  ctx.save();
  roundRectPath(ctx, photoX, photoY, photoW, photoH, 2);
  ctx.clip();
  drawCover(ctx, img, photoX, photoY, photoW, photoH);
  ctx.restore();

  ctx.strokeStyle = '#DCD7CD';
  ctx.lineWidth = 1.5;
  roundRectPath(ctx, photoX, photoY, photoW, photoH, 2);
  ctx.stroke();

  // Footer informasi situs + QR
  const infoY = photoY + photoH + 44;
  const qrSize = opts.ratio === '1:1' ? 124 : 144;
  const qrImg = await generateQrImageElement(opts.deepLink, qrSize);
  if (qrImg) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(w - pad - qrSize - 12, infoY - 10, qrSize + 24, qrSize + 24);
    ctx.strokeStyle = '#DCD7CD';
    ctx.strokeRect(w - pad - qrSize - 12, infoY - 10, qrSize + 24, qrSize + 24);
    ctx.drawImage(qrImg, w - pad - qrSize, infoY + 2, qrSize, qrSize);
  }

  const maxTextW = w - pad * 2 - qrSize - 42;
  ctx.fillStyle = '#181816';
  ctx.font = '500 32px "Newsreader", Georgia, serif';
  const siteTitle = opts.site.nama.length > 42 ? opts.site.nama.slice(0, 41) + '…' : opts.site.nama;
  wrapText(ctx, siteTitle, pad, infoY + 26, maxTextW, 38, 2);

  ctx.fillStyle = '#59564E';
  ctx.font = '400 20px "IBM Plex Sans", sans-serif';
  ctx.fillText(
    `${opts.site.keteranganDetail.kabKota} · ${opts.site.keteranganDetail.jenisObjek} (${opts.site.keteranganDetail.statusHukum})`,
    pad,
    infoY + 102
  );

  // Watermark permanen jujur
  const wmText = opts.isLocalCanvasMode
    ? 'Visualisasi Kreatif AI • Bukan Foto Sejarah Asli (Canvas Lokal)'
    : 'Visualisasi Kreatif AI • Bukan Foto Sejarah Asli';
  ctx.fillStyle = '#8A4E16';
  ctx.font = '500 17px "IBM Plex Mono", monospace';
  ctx.fillText(wmText, pad, h - pad + 12);

  const dateStr = new Date().toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  ctx.fillStyle = '#59564E';
  ctx.textAlign = 'right';
  ctx.fillText(dateStr, w - pad, h - pad + 12);

  return canvas.toDataURL('image/png');
}

function clamp(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal memuat gambar untuk pemrosesan.'));
    img.src = src;
  });
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
) {
  const ir = img.width / Math.max(1, img.height);
  const dr = dw / Math.max(1, dh);
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;
  if (ir > dr) {
    sw = img.height * dr;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / dr;
    sy = (img.height - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
) {
  const words = text.split(' ');
  let line = '';
  let lines = 0;
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines++;
      if (lines >= maxLines - 1) {
        ctx.fillText(words.slice(i).join(' '), x, y + lines * lineHeight);
        return;
      }
      line = words[i];
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, y + lines * lineHeight);
}

/** Cek apakah konfigurasi API gambar eksternal opsional tersedia */
export function hasExternalImageApiConfig(): boolean {
  const key = import.meta.env.VITE_GEMINI_API_KEY;
  const model = import.meta.env.VITE_IMAGE_MODEL;
  return Boolean(key && model);
}
