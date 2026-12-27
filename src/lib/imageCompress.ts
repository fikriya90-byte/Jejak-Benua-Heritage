/**
 * Utilitas kompresi foto di sisi klien menggunakan HTML5 Canvas
 * agar unggahan gambar Admin tetap ringan dan aman disimpan di IndexedDB.
 */

export async function compressImageFile(
  file: File,
  maxWidth = 1280,
  quality = 0.8
): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal membaca berkas gambar.'));
      el.src = objectUrl;
    });

    const scale = Math.min(1, maxWidth / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D tidak tersedia.');

    ctx.drawImage(img, 0, 0, width, height);

    // Gunakan WebP jika didukung browser, fallback ke JPEG
    const webp = canvas.toDataURL('image/webp', quality);
    if (webp.startsWith('data:image/webp')) {
      return webp;
    }
    return canvas.toDataURL('image/jpeg', quality);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function fileToImageElement(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal memuat gambar lokal.'));
      el.src = url;
    });
    return img;
  } finally {
    // Jangan revoke sebelum selesai dipakai? Kita convert ke dataURL aman
  }
}

export async function readFileAsDataUrl(file: File, maxDim = 1024): Promise<string> {
  return compressImageFile(file, maxDim, 0.88);
}
