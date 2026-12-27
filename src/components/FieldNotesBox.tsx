import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { FieldNote, Language } from '../types/heritage';

interface FieldNotesBoxProps {
  moduleKey: string;
  notes: FieldNote[];
  lang: Language;
  onAddNote: (moduleKey: string, text: string) => void;
  onDeleteNote: (id: string) => void;
}

export function FieldNotesBox({
  moduleKey,
  notes,
  lang,
  onAddNote,
  onDeleteNote,
}: FieldNotesBoxProps) {
  const [draft, setDraft] = useState('');
  const filtered = notes.filter((n) => n.moduleKey === moduleKey);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean) return;
    onAddNote(moduleKey, clean);
    setDraft('');
  };

  return (
    <section className="no-print mt-10 border-t border-[var(--border-hairline)] pt-6">
      <h3 className="font-serif text-lg font-medium text-[var(--text-primary)]">
        {lang === 'id' ? 'Catatan Lapangan Lokal' : 'Local Field Notes'}
      </h3>
      <p className="mt-1 text-xs text-[var(--text-secondary)]">
        {lang === 'id'
          ? 'Tersimpan langsung di peramban (localStorage). Jangan menuliskan koordinat GPS presisi tinggi untuk temuan rawan.'
          : 'Stored locally in your browser (localStorage). Do not record exact GPS coordinates for vulnerable finds.'}
      </p>

      <form onSubmit={handleSubmit} className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={
            lang === 'id'
              ? 'Tulis pengamatan, hipotesis, atau pertanyaan tindak lanjut...'
              : 'Record an observation, hypothesis, or follow-up question...'
          }
          className="w-full border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70"
        />
        <button
          type="submit"
          className="shrink-0 cursor-pointer bg-[var(--text-primary)] px-4 py-2 text-xs font-medium text-[var(--bg-canvas)] hover:bg-[var(--accent-ochre)]"
        >
          {lang === 'id' ? 'Simpan Catatan' : 'Save Note'}
        </button>
      </form>

      {filtered.length > 0 && (
        <ul className="mt-4 divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
          {filtered.map((n) => (
            <li key={n.id} className="flex items-start justify-between gap-3 px-3 py-2.5 text-sm">
              <div>
                <p className="text-[var(--text-primary)]">{n.text}</p>
                <span className="font-mono text-[10px] text-[var(--text-secondary)] tabular-nums">
                  {new Date(n.createdAt).toLocaleString(lang === 'id' ? 'id-ID' : 'en-US')}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onDeleteNote(n.id)}
                className="shrink-0 cursor-pointer p-1 text-[var(--text-secondary)] hover:text-[var(--accent-risk)]"
                aria-label={lang === 'id' ? 'Hapus catatan' : 'Delete note'}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
