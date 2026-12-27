import { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Columns,
  FileText,
  Image as ImageIcon,
  Send,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  compressCmsImage,
  createTemplatePost,
  generateSlug,
  submitContributorPost,
  uploadCmsMedia,
} from '../services/cmsService';
import { CmsBlock, CmsPost, TemplateType } from '../types/cms';
import { NewsCategory } from '../types/strata';

interface ContributorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmitted?: (post: CmsPost) => void;
}

const CATEGORIES: NewsCategory[] = [
  'Catatan Arsip',
  'Kerja Lapangan',
  'Temuan ODCB',
  'Metodologi',
  'Konservasi',
];

export function ContributorModal({ isOpen, onClose, onSubmitted }: ContributorModalProps) {
  const [template, setTemplate] = useState<TemplateType>('berita');
  const [title, setTitle] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [category, setCategory] = useState<NewsCategory>('Catatan Arsip');
  const [authorName, setAuthorName] = useState('');
  const [authorEmail, setAuthorEmail] = useState('');
  const [bodyContent, setBodyContent] = useState('');
  const [quoteContent, setQuoteContent] = useState('');
  const [featuredImage, setFeaturedImage] = useState<string | null>(null);
  const [isCompressing, setIsCompressing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successPost, setSuccessPost] = useState<CmsPost | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsCompressing(true);
      const url = await uploadCmsMedia(file);
      setFeaturedImage(url);
    } catch {
      setErrorMessage('Gagal memproses gambar kontribusi.');
    } finally {
      setIsCompressing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !authorName.trim() || !bodyContent.trim()) {
      setErrorMessage('Judul, Nama Kontributor, dan Isi Tulisan wajib diisi.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const blocks: CmsBlock[] = [
        {
          id: `b-${Date.now()}-1`,
          type: 'text',
          tag: 'p',
          content: bodyContent.trim(),
          align: 'justify',
        },
      ];

      if (quoteContent.trim()) {
        blocks.push({
          id: `b-${Date.now()}-2`,
          type: 'quote',
          quoteText: quoteContent.trim(),
          quoteAuthor: authorName.trim(),
        });
      }

      const postInput: Omit<CmsPost, 'id' | 'createdAt' | 'updatedAt' | 'status'> = {
        title: title.trim(),
        slug: generateSlug(title),
        excerpt: excerpt.trim() || bodyContent.trim().slice(0, 160) + '...',
        type: template,
        category,
        tags: ['Kontributor', template, category],
        authorName: authorName.trim(),
        authorEmail: authorEmail.trim() || undefined,
        featuredImage: featuredImage || undefined,
        blocks,
      };

      const result = await submitContributorPost(postInput);
      setSuccessPost(result);
      if (onSubmitted) onSubmitted(result);
    } catch (err) {
      setErrorMessage('Terjadi kendala saat mengirimkan artikel kontribusi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReset = () => {
    setTitle('');
    setExcerpt('');
    setBodyContent('');
    setQuoteContent('');
    setFeaturedImage(null);
    setSuccessPost(null);
    setErrorMessage(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 overflow-y-auto">
      <div className="relative w-full max-w-2xl rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-6 md:p-8 text-[var(--text-primary)] shadow-2xl my-8">
        <button
          type="button"
          onClick={handleReset}
          className="absolute right-4 top-4 rounded-[3px] p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
        >
          <X className="h-5 w-5" />
        </button>

        {successPost ? (
          <div className="py-8 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-[var(--accent-emerald)]" />
            <h2 className="mt-4 font-serif text-2xl font-normal text-[var(--text-primary)]">
              Tulisan Berhasil Dikirimkan!
            </h2>
            <p className="mt-2 text-[14px] text-[var(--text-secondary)] max-w-md mx-auto">
              Terima kasih atas kontribusi Anda dalam mendokumentasikan warisan sejarah dan cagar budaya. Artikel Anda telah masuk ke{' '}
              <strong className="text-[var(--text-primary)]">Antrean Moderasi Redaksi</strong> dan akan ditinjau segera.
            </p>
            <div className="mt-6 rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-4 text-left font-mono text-[12px]">
              <div>
                <span className="text-[var(--text-secondary)]">Judul: </span>
                <span className="font-semibold text-[var(--text-primary)]">{successPost.title}</span>
              </div>
              <div className="mt-1">
                <span className="text-[var(--text-secondary)]">Status: </span>
                <span className="rounded bg-amber-900/30 px-1.5 py-0.5 text-amber-500 font-bold uppercase">
                  Pending Review (Menunggu Moderasi)
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={handleReset}
              className="mt-6 rounded-[2px] bg-[var(--accent-emerald)] px-6 py-2.5 font-serif text-[13.5px] font-medium text-white shadow"
            >
              Selesai &amp; Tutup
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="border-b border-[var(--border-divider)] pb-3">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-brass)]">
                Partisipasi Publik
              </span>
              <h2 className="font-serif text-[26px] font-normal leading-tight text-[var(--text-primary)]">
                Kirim Tulisan &amp; Catatan Kontributor
              </h2>
              <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                Bagikan temuan lapangan, ulasan naskah kuno, atau foto arsip bersejarah Anda untuk diterbitkan di Jejak Benua Heritage.
              </p>
            </div>

            {errorMessage && (
              <div className="flex items-center gap-2 rounded-[3px] border border-red-500/30 bg-red-950/20 p-3 text-[12px] text-red-400 font-mono">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Template Chooser */}
            <div>
              <label className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
                Pilih Format / Template
              </label>
              <div className="mt-1.5 grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setTemplate('berita')}
                  className={`flex flex-col items-center rounded-[3px] border p-2.5 text-center transition-colors ${
                    template === 'berita'
                      ? 'border-[var(--accent-brass)] bg-[var(--accent-brass)]/10 font-medium text-[var(--accent-brass)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)]/40 text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <FileText className="h-4 w-4" />
                  <span className="mt-1 text-[11.5px]">Template Berita</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTemplate('arsip')}
                  className={`flex flex-col items-center rounded-[3px] border p-2.5 text-center transition-colors ${
                    template === 'arsip'
                      ? 'border-[var(--accent-brass)] bg-[var(--accent-brass)]/10 font-medium text-[var(--accent-brass)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)]/40 text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Columns className="h-4 w-4" />
                  <span className="mt-1 text-[11.5px]">Template Arsip</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTemplate('pengumuman')}
                  className={`flex flex-col items-center rounded-[3px] border p-2.5 text-center transition-colors ${
                    template === 'pengumuman'
                      ? 'border-[var(--accent-brass)] bg-[var(--accent-brass)]/10 font-medium text-[var(--accent-brass)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)]/40 text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Sparkles className="h-4 w-4" />
                  <span className="mt-1 text-[11.5px]">Template Agenda</span>
                </button>
              </div>
            </div>

            {/* Title */}
            <div>
              <label className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
                Judul Artikel / Catatan *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Pengamatan Kondisi Struktur Makam Kuno Paser..."
                className="mt-1 w-full rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[14px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-brass)]"
              />
            </div>

            {/* Category & Author Info */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
                  Kategori
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as NewsCategory)}
                  className="mt-1 w-full rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-2.5 py-2 text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-brass)]"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
                  Nama Kontributor *
                </label>
                <input
                  type="text"
                  required
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder="Nama Lengkap / Instansi"
                  className="mt-1 w-full rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-brass)]"
                />
              </div>
              <div>
                <label className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
                  Email Kontak
                </label>
                <input
                  type="email"
                  value={authorEmail}
                  onChange={(e) => setAuthorEmail(e.target.value)}
                  placeholder="kontributor@email.com"
                  className="mt-1 w-full rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-brass)]"
                />
              </div>
            </div>

            {/* Featured Image with Auto WebP */}
            <div>
              <label className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
                Foto Sampul Dokumentasi (Otomatis Kompresi WebP &le; 1200px)
              </label>
              <div className="mt-1.5 flex items-center gap-3">
                {featuredImage ? (
                  <div className="relative h-20 w-32 shrink-0 overflow-hidden rounded-[2px] border border-[var(--border-hairline)]">
                    <img
                      src={featuredImage}
                      alt="Pratinjau Sampul"
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setFeaturedImage(null)}
                      className="absolute right-1 top-1 rounded bg-black/70 p-0.5 text-white"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isCompressing}
                    className="flex cursor-pointer items-center gap-2 rounded-[2px] border border-dashed border-[var(--border-hairline)] bg-[var(--bg-elevated)]/60 px-4 py-3 text-[12.5px] text-[var(--text-secondary)] hover:border-[var(--accent-brass)] hover:text-[var(--text-primary)]"
                  >
                    <Upload className="h-4 w-4 text-[var(--accent-brass)]" />
                    <span>{isCompressing ? 'Mengompresi WebP...' : 'Pilih Berkas Foto'}</span>
                  </button>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  className="hidden"
                />
                <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                  Kompresi WebP otomatis di peramban untuk menghemat kuota transmisi.
                </span>
              </div>
            </div>

            {/* Excerpt / Lead */}
            <div>
              <label className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
                Teras Berita / Ringkasan (Lead)
              </label>
              <textarea
                rows={2}
                value={excerpt}
                onChange={(e) => setExcerpt(e.target.value)}
                placeholder="Ringkasan singkat pokok bahasan (opsional)..."
                className="mt-1 w-full resize-none rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-brass)]"
              />
            </div>

            {/* Body Content */}
            <div>
              <label className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
                Isi Tulisan / Uraian Catatan *
              </label>
              <textarea
                rows={6}
                required
                value={bodyContent}
                onChange={(e) => setBodyContent(e.target.value)}
                placeholder="Tuliskan temuan lapangan, narasi sejarah, nomor registrasi naskah, atau analisis kondisi cagar budaya..."
                className="mt-1 w-full rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13.5px] leading-relaxed text-[var(--text-primary)] outline-none focus:border-[var(--accent-brass)]"
              />
            </div>

            {/* Quote / Highlight Statement */}
            <div>
              <label className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
                Kutipan Sorotan / Catatan Penting (Opsional)
              </label>
              <input
                type="text"
                value={quoteContent}
                onChange={(e) => setQuoteContent(e.target.value)}
                placeholder="Kutipan narasumber adat, rekomendasi konservasi, dsb."
                className="mt-1 w-full rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-brass)]"
              />
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-end gap-3 border-t border-[var(--border-divider)] pt-4">
              <button
                type="button"
                onClick={handleReset}
                className="rounded-[2px] border border-[var(--border-hairline)] px-4 py-2 font-mono text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex items-center gap-2 rounded-[2px] bg-[var(--accent-emerald)] px-5 py-2 font-serif text-[13.5px] font-medium text-white shadow hover:bg-[var(--accent-emerald)]/90 disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                <span>{isSubmitting ? 'Mengirimkan...' : 'Kirim Tulisan untuk Moderasi'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
