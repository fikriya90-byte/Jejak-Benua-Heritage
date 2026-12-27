import { useMemo, useState } from 'react';
import { ArrowLeft, Plus } from 'lucide-react';
import { ContributorModal } from '../components/ContributorModal';
import { getArticleEditorialPlate } from '../data/editorialVisuals';
import { handleImgErrorWithFallback } from '../lib/safeUrl';
import { HeritageRecord, Language, NewsArticle, NewsCategory, SiteSettings } from '../types/strata';

interface NewsPageProps {
  lang: Language;
  articles: NewsArticle[];
  heritages: HeritageRecord[];
  settings?: SiteSettings;
  articleId?: string;
  onNavigate: (hash: string) => void;
}

const CATEGORIES: NewsCategory[] = [
  'Metodologi',
  'Kerja Lapangan',
  'Catatan Arsip',
  'Temuan ODCB',
  'Konservasi',
];

export function NewsPage({ lang, articles, heritages, settings, articleId, onNavigate }: NewsPageProps) {
  const [cat, setCat] = useState<string>('');
  const [contributorModalOpen, setContributorModalOpen] = useState(false);
  const [query, setQuery] = useState('');

  const published = useMemo(
    () =>
      articles
        .filter((a) => a.statusPublikasi === 'Publikasi')
        .sort((a, b) => b.tanggal.localeCompare(a.tanggal)),
    [articles]
  );

  const selectedArticle = articleId ? published.find((a) => a.id === articleId) : undefined;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return published.filter((a) => {
      if (cat && a.kategori !== cat) return false;
      if (q && !`${a.judul} ${a.ringkasan} ${a.isi}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [published, cat, query]);

  if (articleId && !selectedArticle) {
    return (
      <div className="mx-auto max-w-[820px] px-5 py-20 text-center">
        <h1 className="font-serif text-3xl font-normal text-[var(--text-primary)]">
          {lang === 'id' ? 'Catatan tidak ditemukan' : 'Note not found'}
        </h1>
        <p className="mt-2 text-[14px] text-[var(--text-secondary)]">
          {lang === 'id'
            ? 'Artikel ini mungkin telah dihapus atau masih berstatus draf.'
            : 'This article may have been removed or is still in draft status.'}
        </p>
        <button
          type="button"
          onClick={() => onNavigate('#/kabar')}
          className="mt-6 cursor-pointer rounded-[2px] bg-[var(--accent-emerald)] px-5 py-2 text-[14px] text-white"
        >
          {lang === 'id' ? 'Kembali ke Kabar & Catatan' : 'Back to Notes & Archive Updates'}
        </button>
      </div>
    );
  }

  if (selectedArticle) {
    const related = selectedArticle.relatedHeritageId
      ? heritages.find((h) => h.id === selectedArticle.relatedHeritageId)
      : undefined;

    return (
      <div className="mx-auto max-w-[820px] px-5 py-12 md:py-16">
        <button
          type="button"
          onClick={() => onNavigate('#/kabar')}
          className="inline-flex cursor-pointer items-center gap-1.5 font-mono text-[12px] text-[var(--text-secondary)] hover:text-[var(--accent-emerald)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>{lang === 'id' ? 'Kabar & Catatan Arsip' : 'Notes & Archive Updates'}</span>
        </button>

        <article className="mt-8">
          <div className="flex flex-wrap items-center gap-3 font-mono text-[12px] text-[var(--text-secondary)]">
            <span className="tabular-nums">{selectedArticle.tanggal}</span>
            <span>·</span>
            <span className="uppercase">{selectedArticle.kategori}</span>
            {selectedArticle.kabKota && (
              <>
                <span>·</span>
                <span>{selectedArticle.kabKota}</span>
              </>
            )}
          </div>

          <h1 className="mt-3 font-serif text-[32px] font-normal leading-[1.15] text-[var(--text-primary)] md:text-[40px]">
            {selectedArticle.judul}
          </h1>

          <p className="mt-4 border-b border-[var(--border-divider)] pb-6 text-[16px] leading-relaxed text-[var(--text-secondary)]">
            {selectedArticle.ringkasan}
          </p>

          {(() => {
            const plate = getArticleEditorialPlate(selectedArticle);
            const coverSrc = selectedArticle.coverImageUrl || plate.src;
            return (
              <figure className="mt-6">
                <div className="overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                  <img
                    src={coverSrc}
                    alt={selectedArticle.coverImageUrl ? selectedArticle.judul : plate.alt}
                    referrerPolicy="no-referrer"
                    onError={(e) => handleImgErrorWithFallback(e, plate.src)}
                    className="aspect-[16/9] w-full object-cover"
                  />
                </div>
                {!selectedArticle.coverImageUrl && (
                  <figcaption className="mt-2 font-mono text-[11px] text-[var(--text-secondary)]">
                    {plate.noteId}
                  </figcaption>
                )}
              </figure>
            );
          })()}

          <div className="mt-6 space-y-4 whitespace-pre-line text-[15px] leading-[1.75] text-[var(--text-primary)]">
            {selectedArticle.isi}
          </div>

          {selectedArticle.sumberDokumen && (
            <div className="mt-8 border-t border-[var(--border-divider)] pt-4 font-mono text-[11px] text-[var(--text-secondary)]">
              {lang === 'id' ? 'Sumber: ' : 'Source: '}
              {selectedArticle.sumberDokumen}
            </div>
          )}

          {related && (
            <div className="mt-6 border-t border-[var(--border-divider)] pt-5">
              <div className="font-mono text-[11px] uppercase tracking-[0.05em] text-[var(--text-secondary)]">
                {lang === 'id' ? 'Entri Terkait' : 'Related Record'}
              </div>
              <button
                type="button"
                onClick={() => onNavigate(`#/cagar/${encodeURIComponent(related.id)}`)}
                className="mt-1 cursor-pointer font-serif text-xl text-[var(--accent-emerald)] hover:underline"
              >
                {related.nama} →
              </button>
            </div>
          )}
        </article>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1000px] px-5 py-12 md:px-10 md:py-16">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-divider)] pb-6">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
            {lang === 'id' ? settings?.newsPageLabel || 'Jurnal & Dokumentasi' : 'Journal & Notes'}
          </p>
          <h1 className="mt-2 font-serif text-[32px] font-normal text-[var(--text-primary)] md:text-[40px]">
            {lang === 'id' ? settings?.newsPageTitle || 'Kabar & Catatan Arsip' : 'Notes & Archive Updates'}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setContributorModalOpen(true)}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] border border-[var(--accent-brass)] bg-[var(--accent-brass)]/15 px-3.5 py-2 font-mono text-[12px] font-semibold text-[var(--accent-brass)] shadow-sm hover:bg-[var(--accent-brass)]/25"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{lang === 'id' ? 'Kirim Tulisan Kontributor' : 'Submit Contribution'}</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-4 border-b border-[var(--border-divider)] py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-4">
          <button
            type="button"
            onClick={() => setCat('')}
            className={`cursor-pointer border-b pb-0.5 font-mono text-[12px] ${
              cat === ''
                ? 'border-[var(--accent-emerald)] text-[var(--accent-emerald)]'
                : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {lang === 'id' ? 'Semua' : 'All'}
          </button>
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCat(c)}
              className={`cursor-pointer border-b pb-0.5 font-mono text-[12px] ${
                cat === c
                  ? 'border-[var(--accent-emerald)] text-[var(--accent-emerald)]'
                  : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={lang === 'id' ? 'Cari catatan...' : 'Search notes...'}
          className="w-full rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-1.5 text-[13px] outline-none focus:border-[var(--accent-emerald)] sm:w-56"
        />
      </div>

      {/* Hairline Article List */}
      {filtered.length === 0 ? (
        <p className="py-12 font-mono text-[12px] text-[var(--text-secondary)]">
          {lang === 'id' ? 'Belum ada catatan pada filter ini.' : 'No notes match this filter.'}
        </p>
      ) : (
        <ul className="divide-y divide-[var(--border-divider)]">
          {filtered.map((a) => {
            const plate = getArticleEditorialPlate(a);
            return (
              <li key={a.id}>
                <button
                  type="button"
                  onClick={() => onNavigate(`#/kabar/${encodeURIComponent(a.id)}`)}
                  className="group grid w-full cursor-pointer grid-cols-1 gap-4 py-6 text-left transition-colors hover:bg-[var(--bg-surface)]/50 md:grid-cols-12 md:items-center md:gap-6"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-surface)] md:col-span-3">
                    <img
                      src={a.coverImageUrl || plate.src}
                      alt={a.coverImageUrl ? a.judul : plate.alt}
                      referrerPolicy="no-referrer"
                      onError={(e) => handleImgErrorWithFallback(e, plate.src)}
                      className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                    />
                  </div>
                  <div className="md:col-span-9">
                    <div className="font-mono text-[11.5px] tabular-nums text-[var(--text-secondary)]">
                      {a.tanggal} · {a.kategori}
                      {a.kabKota ? ` · ${a.kabKota}` : ''}
                    </div>
                    <h2 className="mt-1.5 font-serif text-[23px] font-normal leading-snug text-[var(--text-primary)] group-hover:text-[var(--accent-emerald)]">
                      {a.judul}
                    </h2>
                    <p className="mt-1.5 text-[14px] leading-relaxed text-[var(--text-secondary)]">
                      {a.ringkasan}
                    </p>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {contributorModalOpen && (
        <ContributorModal
          isOpen={contributorModalOpen}
          onClose={() => setContributorModalOpen(false)}
        />
      )}
    </div>
  );
}
