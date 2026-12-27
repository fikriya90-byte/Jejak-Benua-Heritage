import QRCode from 'qrcode';

/**
 * Menghasilkan URL aplikasi kanonis berbasis Hash Routing yang aman untuk
 * Google AI Studio maupun deployment statis GitHub Pages (subpath /repo/).
 */
export function buildCanonicalAppUrl(hash: string): string {
  const cleanHash = hash.startsWith('#')
    ? hash
    : hash.startsWith('/')
      ? `#${hash}`
      : `#/${hash}`;
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  let pathname = typeof window !== 'undefined' ? window.location.pathname : '/';
  if (pathname.endsWith('/index.html')) {
    pathname = pathname.slice(0, -'index.html'.length);
  }
  if (!pathname.endsWith('/')) {
    pathname = `${pathname}/`;
  }
  // Hapus trailing slash ganda
  pathname = pathname.replace(/\/+$/, '/');
  return `${origin}${pathname}${cleanHash}`;
}

/**
 * Menghasilkan Data URL PNG beresolusi tajam agar kompatibel di layar,
 * pemindai QR ponsel, cetak A4 (@media print), dan unduhan PNG langsung.
 */
export async function generateQrDataUrl(text: string, size = 320): Promise<string> {
  const value = (text || '').trim();
  if (!value) return '';
  try {
    return await QRCode.toDataURL(value, {
      width: size,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#161A17',
        light: '#FFFFFF',
      },
    });
  } catch {
    return '';
  }
}

export async function generateQrImageElement(text: string, size = 180): Promise<HTMLImageElement | null> {
  const url = await generateQrDataUrl(text, size);
  if (!url) return null;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}
