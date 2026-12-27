import { useEffect, useRef, useState } from 'react';
import { GLOSSARY } from '../data/glossary';
import { Language } from '../types/heritage';

interface GlossTermProps {
  term: keyof typeof GLOSSARY;
  lang: Language;
  children?: React.ReactNode;
}

export function GlossTerm({ term, lang, children }: GlossTermProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLSpanElement>(null);
  const entry = GLOSSARY[term];

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!entry) {
    return <>{children ?? term}</>;
  }

  return (
    <span ref={wrapRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="cursor-pointer border-b border-dashed border-[var(--accent-brass)] text-inherit hover:text-[var(--accent-ochre)] focus-visible:outline-2"
        aria-expanded={open}
      >
        {children ?? entry.term}
      </button>
      {open && (
        <span
          role="dialog"
          aria-label={entry.term}
          className="absolute left-0 top-full z-40 mt-2 block w-72 max-w-[85vw] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3 text-left text-xs leading-relaxed text-[var(--text-primary)] shadow-sm sm:w-80"
        >
          <span className="mb-1 flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-1">
            <strong className="font-serif text-sm font-semibold text-[var(--accent-ochre)]">
              {entry.term}
            </strong>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="font-mono text-[10px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              {lang === 'id' ? 'Tutup' : 'Close'}
            </button>
          </span>
          <span className="block pt-1">{entry.shortDef[lang]}</span>
          <span className="mt-1.5 block font-mono text-[10px] text-[var(--text-secondary)]">
            {entry.legalOrScienceNote[lang]}
          </span>
        </span>
      )}
    </span>
  );
}
