export function isSafeExternalUrl(url: string | undefined | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  return /^https?:\/\/.+/i.test(trimmed);
}

export function isHttpsOrDataUrl(url: string | undefined | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  return /^https:\/\/.+/i.test(trimmed) || /^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,/i.test(trimmed);
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text) return false;
  if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback to execCommand below (e.g., restricted iframe)
    }
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function handleImgErrorWithFallback(
  e: React.SyntheticEvent<HTMLImageElement>,
  fallbackSrc: string
): void {
  const img = e.currentTarget;
  img.onerror = null;
  if (img.src !== fallbackSrc) {
    img.src = fallbackSrc;
  }
}
