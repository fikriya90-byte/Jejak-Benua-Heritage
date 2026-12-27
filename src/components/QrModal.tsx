import { useEffect, useState } from 'react';
import { Check, Copy, Download, ExternalLink, X } from 'lucide-react';
import { buildCanonicalAppUrl, generateQrDataUrl } from '../lib/qrGenerator';

interface QrModalProps {
  open: boolean;
  title: string;
  url: string;
  subtitle?: string;
  onClose: () => void;
}

function normalizeDisplayUrl(raw: string): string {
  const trimmed = (raw || '').trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return buildCanonicalAppUrl(trimmed || '#/');
}

function fallbackCopyText(text: string): boolean {
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.focus();
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

export function QrModal({ open, title, url, subtitle, onClose }: QrModalProps) {
  const [qrSrc, setQrSrc] = useState('');
  const [copied, setCopied] = useState(false);
  const resolvedUrl = normalizeDisplayUrl(url);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setQrSrc('');
    generateQrDataUrl(resolvedUrl, 400).then((src) => {
      if (active) setQrSrc(src);
    });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      active = false;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, resolvedUrl, onClose]);

  if (!open) return null;

  const copy = async () => {
    let ok = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(resolvedUrl);
        ok = true;
      } else {
        ok = fallbackCopyText(resolvedUrl);
      }
    } catch {
      ok = fallbackCopyText(resolvedUrl);
    }
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const downloadPng = () => {
    if (!qrSrc) return;
    const safeName = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48) || 'jejak-benua-qr';
    const a = document.createElement('a');
    a.href = qrSrc;
    a.download = `qr-${safeName}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-divider)] pb-3">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--accent-brass)]">
              Kartu QR · Jejak Benua Heritage
            </div>
            <h3 className="mt-1 font-serif text-xl font-medium text-[var(--text-primary)]">{title}</h3>
            {subtitle && <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            aria-label="Tutup modal QR"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 flex flex-col items-center rounded-[2px] border border-[var(--border-hairline)] bg-white p-4">
          {qrSrc ? (
            <img src={qrSrc} alt={`QR ${title}`} className="h-52 w-52 object-contain" />
          ) : (
            <div className="flex h-52 w-52 items-center justify-center font-mono text-xs text-neutral-500">
              Menyiapkan kode QR...
            </div>
          )}
          <span className="mt-2 font-mono text-[10px] tracking-[0.06em] text-neutral-600">
            JEJAK BENUA HERITAGE
          </span>
        </div>

        <div className="mt-4 flex items-center gap-1.5 rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-1.5">
          <input
            type="text"
            readOnly
            value={resolvedUrl}
            onFocus={(e) => e.currentTarget.select()}
            className="w-full bg-transparent px-1 font-mono text-[11px] text-[var(--text-primary)] outline-none"
          />
          <button
            type="button"
            onClick={() => void copy()}
            className="flex shrink-0 cursor-pointer items-center gap-1 rounded-[2px] bg-[var(--accent-emerald)] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[var(--accent-emerald-hover)]"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Disalin' : 'Salin'}</span>
          </button>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={downloadPng}
            disabled={!qrSrc}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-brass)] disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Unduh PNG</span>
          </button>
          <a
            href={resolvedUrl}
            onClick={onClose}
            className="inline-flex items-center justify-center gap-1.5 rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-emerald)] hover:text-[var(--accent-emerald)]"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Buka Tautan</span>
          </a>
        </div>
      </div>
    </div>
  );
}
