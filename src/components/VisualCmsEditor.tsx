import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Calendar,
  Check,
  ChevronDown,
  Columns,
  ExternalLink,
  Eye,
  FileText,
  Heading1,
  Heading2,
  Heading3,
  History,
  Image as ImageIcon,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  MapPin,
  Minus,
  Monitor,
  MoveDown,
  MoveUp,
  Music,
  Plus,
  Quote,
  RotateCcw,
  Save,
  Send,
  Sliders,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  Underline,
  Upload,
  Video,
  X,
} from 'lucide-react';
import {
  autoFixLayout,
  clearDraftLocal,
  createTemplatePost,
  fetchPostRevisions,
  generateSlug,
  loadDraftLocal,
  saveCmsPost,
  saveDraftLocal,
  uploadCmsMedia,
} from '../services/cmsService';
import {
  CmsBlock,
  CmsBlockType,
  CmsEmbedType,
  CmsPost,
  CmsPostRevision,
  CmsPublicationStatus,
  TemplateType,
} from '../types/cms';
import { NewsCategory } from '../types/strata';

interface VisualCmsEditorProps {
  initialPost?: CmsPost | null;
  currentUserEmail?: string;
  isOpen: boolean;
  onClose: () => void;
  onPostSaved?: (savedPost: CmsPost) => void;
}

const CATEGORIES: NewsCategory[] = [
  'Catatan Arsip',
  'Kerja Lapangan',
  'Temuan ODCB',
  'Metodologi',
  'Konservasi',
];

const HIGHLIGHT_COLORS = [
  { label: 'Emas Antik', value: '#FDE68A' },
  { label: 'Terakota Lembut', value: '#FECDD3' },
  { label: 'Hijau Lumut Lembut', value: '#D1FAE5' },
  { label: 'Biru Arsip', value: '#E0E7FF' },
  { label: 'Abu Lembut', value: '#F3F4F6' },
];

export function VisualCmsEditor({
  initialPost,
  currentUserEmail = 'admin@jejakbenua.local',
  isOpen,
  onClose,
  onPostSaved,
}: VisualCmsEditorProps) {
  // State Dokumen Aktif
  const [post, setPost] = useState<CmsPost>(() => {
    if (initialPost) return initialPost;
    return createTemplatePost('berita', 'Redaksi Jejak Benua');
  });

  // UI state
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [templateModalOpen, setTemplateModalOpen] = useState(!initialPost);
  const [revisionsModalOpen, setRevisionsModalOpen] = useState(false);
  const [revisions, setRevisions] = useState<CmsPostRevision[]>([]);
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const [autoSaveStatus, setAutoSaveStatus] = useState<'saved' | 'saving' | 'dirty'>('saved');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Inserter modal/popover
  const [inserterIndex, setInserterIndex] = useState<number | null>(null);
  const [embedModal, setEmbedModal] = useState<{ open: boolean; blockId?: string; type: CmsEmbedType }>({
    open: false,
    type: 'youtube',
  });
  const [embedUrlInput, setEmbedUrlInput] = useState('');
  const [embedCaptionInput, setEmbedCaptionInput] = useState('');

  // Image Paste Modal
  const [pastedImageModal, setPastedImageModal] = useState<{
    open: boolean;
    dataUrl: string;
    caption: string;
    alt: string;
    targetBlockId?: string;
  }>({
    open: false,
    dataUrl: '',
    caption: '',
    alt: '',
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const featuredInputRef = useRef<HTMLInputElement>(null);

  // Load post when initialPost changes or check draft
  useEffect(() => {
    if (initialPost) {
      const localDraft = loadDraftLocal(initialPost.id);
      if (localDraft && new Date(localDraft.updatedAt) > new Date(initialPost.updatedAt)) {
        setPost(localDraft);
        showToast('Memulihkan draf lokal yang belum tersimpan.');
      } else {
        setPost(initialPost);
      }
    }
  }, [initialPost]);

  // Local Autosave setiap 5 detik saat sedang mengetik
  useEffect(() => {
    if (!isOpen) return;
    const timer = setInterval(() => {
      saveDraftLocal(post);
      setAutoSaveStatus('saved');
    }, 5000);
    return () => clearInterval(timer);
  }, [post, isOpen]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const updatePost = useCallback((fn: (prev: CmsPost) => CmsPost) => {
    setPost((prev) => {
      const next = fn(prev);
      setAutoSaveStatus('dirty');
      return next;
    });
  }, []);

  // Keyboard shortcut Ctrl+V for images
  const handleEditorPaste = useCallback(async (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;

    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith('image/')) {
        const file = items[i].getAsFile();
        if (file) {
          e.preventDefault();
          try {
            const compressed = await uploadCmsMedia(file);
            setPastedImageModal({
              open: true,
              dataUrl: compressed,
              caption: 'Dokumentasi lapangan cagar budaya',
              alt: 'Gambar arsip Jejak Benua',
            });
          } catch {
            showToast('Gagal memproses gambar dari clipboard.');
          }
          break;
        }
      }
    }
  }, []);

  // Blok CRUD & Reorder
  const handleAddBlock = (type: CmsBlockType, atIndex: number) => {
    const newBlockId = `b-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    let newBlock: CmsBlock = { id: newBlockId, type };

    if (type === 'text') {
      newBlock = {
        ...newBlock,
        tag: 'p',
        content: 'Tulis paragraf baru di sini. Klik untuk mulai mengedit teks langsung di halaman...',
        align: 'left',
      };
    } else if (type === 'columns') {
      newBlock = {
        ...newBlock,
        columnCount: 2,
        columns: [
          {
            id: 'c1',
            title: 'Kolom Satu',
            text: 'Tuliskan deskripsi atau temuan penting pada kolom ini.',
          },
          {
            id: 'c2',
            title: 'Kolom Dua',
            text: 'Tuliskan data pembanding atau catatan konservasi pada kolom ini.',
          },
        ],
      };
    } else if (type === 'quote') {
      newBlock = {
        ...newBlock,
        quoteText: 'Kutipan sorotan atau pernyataan narasumber sejarah.',
        quoteAuthor: 'Nama Narasumber / Sumber Dokumen',
        quoteRole: 'Jabatan / Instansi',
      };
    } else if (type === 'gallery') {
      newBlock = {
        ...newBlock,
        galleryLayout: 'grid',
        gallery: [
          {
            id: 'g1',
            url: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?w=1000&auto=format&fit=crop&q=80',
            caption: 'Foto dokumentasi arsip',
            alt: 'Dokumentasi arsip',
          },
        ],
      };
    } else if (type === 'divider') {
      newBlock = { ...newBlock };
    } else if (type === 'button') {
      newBlock = {
        ...newBlock,
        buttonText: 'Tautan Referensi Dokumen',
        buttonUrl: '#/kabar',
        buttonVariant: 'primary',
      };
    } else if (type === 'embed') {
      setEmbedModal({ open: true, blockId: newBlockId, type: 'youtube' });
      setEmbedUrlInput('');
      setEmbedCaptionInput('');
      return;
    }

    updatePost((prev) => {
      const nextBlocks = [...prev.blocks];
      nextBlocks.splice(atIndex, 0, newBlock);
      return { ...prev, blocks: nextBlocks };
    });
    setInserterIndex(null);
    setSelectedBlockId(newBlockId);
  };

  const handleMoveBlock = (index: number, direction: 'up' | 'down') => {
    updatePost((prev) => {
      const nextBlocks = [...prev.blocks];
      const targetIndex = direction === 'up' ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= nextBlocks.length) return prev;
      const [moved] = nextBlocks.splice(index, 1);
      nextBlocks.splice(targetIndex, 0, moved);
      return { ...prev, blocks: nextBlocks };
    });
  };

  const handleDeleteBlock = (id: string) => {
    updatePost((prev) => ({
      ...prev,
      blocks: prev.blocks.filter((b) => b.id !== id),
    }));
    if (selectedBlockId === id) setSelectedBlockId(null);
  };

  const handleUpdateBlock = (id: string, partial: Partial<CmsBlock>) => {
    updatePost((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b) => (b.id === id ? { ...b, ...partial } : b)),
    }));
  };

  // Auto-Fix Layout
  const handleAutoFix = () => {
    const fixed = autoFixLayout(post);
    setPost(fixed);
    showToast('Layout berhasil dirapikan secara otomatis!');
  };

  // Upload Featured Image
  const handleFeaturedImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      showToast('Mengompresi gambar sampul ke format WebP...');
      const url = await uploadCmsMedia(file);
      updatePost((prev) => ({
        ...prev,
        featuredImage: url,
      }));
      showToast('Gambar sampul WebP berhasil dimuat.');
    } catch {
      showToast('Gagal memproses gambar sampul.');
    }
  };

  // Simpan Draf / Terbitkan
  const handleSave = async (status: CmsPublicationStatus) => {
    setIsSubmitting(true);
    try {
      const postToSave: CmsPost = {
        ...post,
        status,
        slug: post.slug.trim() || generateSlug(post.title),
      };
      const saved = await saveCmsPost(
        postToSave,
        currentUserEmail,
        status === 'published' ? 'Diterbitkan langsung' : 'Penyimpanan draf visual'
      );
      setPost(saved);
      setAutoSaveStatus('saved');
      clearDraftLocal(saved.id);
      showToast(
        status === 'published'
          ? 'Konten berhasil DITERBITKAN ke publik!'
          : 'Draf berhasil disimpan aman ke sistem.'
      );
      if (onPostSaved) onPostSaved(saved);
    } catch (err) {
      showToast('Gagal menyimpan konten ke Supabase.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Riwayat Revisi
  const handleOpenRevisions = async () => {
    setRevisionsModalOpen(true);
    const revs = await fetchPostRevisions(post.id);
    setRevisions(revs);
  };

  const handleRestoreRevision = (rev: CmsPostRevision) => {
    updatePost((prev) => ({
      ...prev,
      title: rev.title,
      excerpt: rev.excerpt,
      blocks: rev.blocks,
    }));
    setRevisionsModalOpen(false);
    showToast(`Berhasil memulihkan versi dari ${new Date(rev.createdAt).toLocaleTimeString('id-ID')}`);
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#1A1816]/80 backdrop-blur-md"
      onPaste={handleEditorPaste}
    >
      {/* Top Bar Editor ala Google Sites & WordPress */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-[#3D3732] bg-[#24201D] px-4 text-[#F4EFE3]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-[3px] border border-[#4D453E] text-[#D4CEBF] hover:bg-[#332D28] hover:text-white"
            title="Tutup Editor"
          >
            <X className="h-4 w-4" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-serif text-[15px] font-semibold text-[#F4EFE3]">
                Editor Visual Berita &amp; Arsip
              </span>
              <span
                className={`rounded-[2px] px-1.5 py-0.5 font-mono text-[10px] uppercase font-bold tracking-wider ${
                  post.status === 'published'
                    ? 'bg-[#2D4236] text-[#A7F3D0]'
                    : post.status === 'pending_review'
                    ? 'bg-[#92400E] text-[#FDE68A]'
                    : 'bg-[#4A3728] text-[#EFECE6]'
                }`}
              >
                {post.status}
              </span>
            </div>
            <div className="flex items-center gap-2 font-mono text-[10.5px] text-[#A69E92]">
              <span>
                {autoSaveStatus === 'saving'
                  ? 'Menyimpan ke memori...'
                  : autoSaveStatus === 'dirty'
                  ? 'Ada perubahan belum disimpan'
                  : 'Draf aman di peramban'}
              </span>
            </div>
          </div>
        </div>

        {/* Action Controls: Template, Viewport Switch, AutoFix, Revisions, Settings, Publish */}
        <div className="flex items-center gap-2">
          {/* Template Switcher */}
          <button
            type="button"
            onClick={() => setTemplateModalOpen(true)}
            className="hidden items-center gap-1.5 rounded-[3px] border border-[#4D453E] bg-[#2E2824] px-2.5 py-1.5 font-mono text-[11px] text-[#D4CEBF] hover:border-[#B8860B] hover:text-white sm:flex"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#B8860B]" />
            <span>Ganti Template</span>
          </button>

          {/* Viewport switcher */}
          <div className="hidden items-center rounded-[3px] border border-[#4D453E] bg-[#1E1B18] p-0.5 md:flex">
            <button
              type="button"
              onClick={() => setViewport('desktop')}
              className={`flex h-7 w-7 items-center justify-center rounded-[2px] ${
                viewport === 'desktop'
                  ? 'bg-[#3D3732] text-[#B8860B]'
                  : 'text-[#A69E92] hover:text-white'
              }`}
              title="Pratinjau Desktop"
            >
              <Monitor className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewport('tablet')}
              className={`flex h-7 w-7 items-center justify-center rounded-[2px] ${
                viewport === 'tablet'
                  ? 'bg-[#3D3732] text-[#B8860B]'
                  : 'text-[#A69E92] hover:text-white'
              }`}
              title="Pratinjau Tablet"
            >
              <Tablet className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewport('mobile')}
              className={`flex h-7 w-7 items-center justify-center rounded-[2px] ${
                viewport === 'mobile'
                  ? 'bg-[#3D3732] text-[#B8860B]'
                  : 'text-[#A69E92] hover:text-white'
              }`}
              title="Pratinjau HP"
            >
              <Smartphone className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Tombol Khusus: Perbaiki Layout */}
          <button
            type="button"
            onClick={handleAutoFix}
            className="flex items-center gap-1.5 rounded-[3px] border border-[#B8860B] bg-[#B8860B]/15 px-2.5 py-1.5 font-mono text-[11.5px] font-medium text-[#FDE68A] transition-colors hover:bg-[#B8860B]/30"
            title="Rapikan spasi, urutan blok, dan hierarki judul secara otomatis"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#FDE68A]" />
            <span>Perbaiki Layout</span>
          </button>

          {/* Riwayat Revisi */}
          <button
            type="button"
            onClick={handleOpenRevisions}
            className="flex h-8 w-8 items-center justify-center rounded-[3px] border border-[#4D453E] text-[#D4CEBF] hover:bg-[#332D28] hover:text-white"
            title="Riwayat Revisi (Maks 8 Versi)"
          >
            <History className="h-4 w-4" />
          </button>

          {/* Settings Drawer Toggle */}
          <button
            type="button"
            onClick={() => setSidebarOpen((o) => !o)}
            className={`flex items-center gap-1.5 rounded-[3px] border px-2.5 py-1.5 font-mono text-[11.5px] ${
              sidebarOpen
                ? 'border-[#B8860B] bg-[#332D28] text-white'
                : 'border-[#4D453E] bg-[#2E2824] text-[#D4CEBF] hover:text-white'
            }`}
          >
            <Sliders className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Pengaturan</span>
          </button>

          {/* Simpan Draf */}
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => handleSave('draft')}
            className="flex items-center gap-1.5 rounded-[3px] border border-[#4D453E] bg-[#2E2824] px-3 py-1.5 font-mono text-[11.5px] text-[#F4EFE3] hover:bg-[#3D3732]"
          >
            <Save className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Simpan Draf</span>
          </button>

          {/* Publikasikan */}
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => handleSave('published')}
            className="flex cursor-pointer items-center gap-1.5 rounded-[3px] bg-[#2D4236] px-3.5 py-1.5 font-serif text-[12.5px] font-semibold text-[#F4EFE3] shadow hover:bg-[#3A5646]"
          >
            <Send className="h-3.5 w-3.5 text-[#A7F3D0]" />
            <span>Publikasikan</span>
          </button>
        </div>
      </header>

      {/* Main Work Area: Visual Canvas + Collapsible Sidebar */}
      <div className="relative flex flex-1 overflow-hidden">
        {/* Visual WYSIWYG Canvas Container */}
        <div className="flex-1 overflow-y-auto p-4 md:p-8">
          <div
            className={`mx-auto transition-all duration-300 ${
              viewport === 'desktop'
                ? 'max-w-[860px]'
                : viewport === 'tablet'
                ? 'max-w-[640px]'
                : 'max-w-[390px]'
            }`}
          >
            {/* White/Parchment Paper Canvas */}
            <div className="rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-6 shadow-2xl md:p-12 text-[var(--text-primary)]">
              {/* Category, Date & Author Badges */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-divider)] pb-4 font-mono text-[11px] text-[var(--text-secondary)]">
                <div className="flex items-center gap-2">
                  <span className="rounded-[2px] bg-[var(--accent-brass)]/15 px-2 py-0.5 font-bold uppercase text-[var(--accent-brass)]">
                    {post.category}
                  </span>
                  <span>·</span>
                  <span className="uppercase">{post.type}</span>
                </div>
                <div>
                  Penulis:{' '}
                  <input
                    type="text"
                    value={post.authorName}
                    onChange={(e) => updatePost((p) => ({ ...p, authorName: e.target.value }))}
                    className="border-b border-transparent bg-transparent font-medium text-[var(--text-primary)] outline-none hover:border-[var(--accent-brass)] focus:border-[var(--accent-emerald)]"
                  />
                </div>
              </div>

              {/* Title (Inline Editable) */}
              <div className="mt-6">
                <input
                  type="text"
                  value={post.title}
                  onChange={(e) => updatePost((p) => ({ ...p, title: e.target.value }))}
                  placeholder="Ketik Judul Artikel / Catatan..."
                  className="w-full border-b border-transparent bg-transparent font-serif text-[30px] font-semibold leading-tight text-[var(--text-primary)] outline-none placeholder:text-[var(--text-secondary)]/50 hover:border-[var(--accent-brass)] focus:border-[var(--accent-emerald)] md:text-[38px]"
                />
              </div>

              {/* Subtitle / Excerpt Lead */}
              <div className="mt-3">
                <textarea
                  rows={2}
                  value={post.excerpt}
                  onChange={(e) => updatePost((p) => ({ ...p, excerpt: e.target.value }))}
                  placeholder="Ketik ringkasan teras berita (Lead paragraph)..."
                  className="w-full resize-none border-b border-transparent bg-transparent text-[15px] italic leading-relaxed text-[var(--text-secondary)] outline-none placeholder:text-[var(--text-secondary)]/50 hover:border-[var(--accent-brass)] focus:border-[var(--accent-emerald)]"
                />
              </div>

              {/* Featured Image Section */}
              <div className="relative mt-6 group">
                {post.featuredImage ? (
                  <div className="relative overflow-hidden rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                    <img
                      src={post.featuredImage}
                      alt={post.featuredImageAlt || post.title}
                      className="aspect-[16/9] w-full object-cover"
                    />
                    <div className="absolute right-2 top-2 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => featuredInputRef.current?.click()}
                        className="rounded-[2px] bg-[#24201D]/80 px-2 py-1 font-mono text-[10px] text-white hover:bg-black"
                      >
                        Ganti Foto (WebP)
                      </button>
                      <button
                        type="button"
                        onClick={() => updatePost((p) => ({ ...p, featuredImage: undefined }))}
                        className="rounded-[2px] bg-red-800/80 p-1 text-white hover:bg-red-800"
                        title="Hapus Foto Sampul"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => featuredInputRef.current?.click()}
                    className="flex w-full cursor-pointer flex-col items-center justify-center rounded-[3px] border-2 border-dashed border-[var(--border-hairline)] bg-[var(--bg-elevated)]/40 p-6 text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-brass)] hover:text-[var(--text-primary)]"
                  >
                    <ImageIcon className="h-7 w-7 text-[var(--accent-brass)]" />
                    <span className="mt-2 text-[12.5px] font-medium">
                      + Tambah Gambar Sampul Unggulan (Otomatis Kompresi WebP)
                    </span>
                    <span className="text-[11px] font-mono text-[var(--text-secondary)]">
                      Format JPG/PNG otomatis dioptimasi &le; 1200px
                    </span>
                  </button>
                )}
                <input
                  ref={featuredInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFeaturedImageUpload}
                  className="hidden"
                />
              </div>

              {/* Inserter At Top */}
              <div className="my-6 flex justify-center">
                <button
                  type="button"
                  onClick={() => setInserterIndex(0)}
                  className="flex items-center gap-1.5 rounded-full border border-dashed border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-1 font-mono text-[11px] text-[var(--text-secondary)] shadow-sm hover:border-[var(--accent-brass)] hover:text-[var(--accent-emerald)]"
                >
                  <Plus className="h-3 w-3" />
                  <span>Tambah Blok di Awal</span>
                </button>
              </div>

              {/* Content Blocks List */}
              <div className="space-y-6">
                {post.blocks.map((block, idx) => {
                  const isSelected = selectedBlockId === block.id;

                  return (
                    <div key={block.id} className="relative group">
                      {/* Block Inserter Indicator Above */}
                      {inserterIndex === idx && (
                        <div className="mb-4 rounded-[4px] border border-[#B8860B] bg-[#2E2824] p-3 shadow-lg">
                          <div className="mb-2 flex items-center justify-between text-[#F4EFE3]">
                            <span className="font-mono text-[11px] font-semibold uppercase text-[#FDE68A]">
                              Pilih Jenis Blok Konten
                            </span>
                            <button
                              type="button"
                              onClick={() => setInserterIndex(null)}
                              className="text-[#A69E92] hover:text-white"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                            <button
                              type="button"
                              onClick={() => handleAddBlock('text', idx)}
                              className="flex items-center gap-2 rounded-[2px] border border-[#4D453E] bg-[#24201D] p-2 text-left text-[12px] text-[#F4EFE3] hover:border-[#B8860B]"
                            >
                              <FileText className="h-4 w-4 text-[#B8860B]" />
                              <span>Teks Paragraf</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAddBlock('columns', idx)}
                              className="flex items-center gap-2 rounded-[2px] border border-[#4D453E] bg-[#24201D] p-2 text-left text-[12px] text-[#F4EFE3] hover:border-[#B8860B]"
                            >
                              <Columns className="h-4 w-4 text-[#B8860B]" />
                              <span>Kolom (2/3)</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAddBlock('gallery', idx)}
                              className="flex items-center gap-2 rounded-[2px] border border-[#4D453E] bg-[#24201D] p-2 text-left text-[12px] text-[#F4EFE3] hover:border-[#B8860B]"
                            >
                              <ImageIcon className="h-4 w-4 text-[#B8860B]" />
                              <span>Galeri Foto</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAddBlock('quote', idx)}
                              className="flex items-center gap-2 rounded-[2px] border border-[#4D453E] bg-[#24201D] p-2 text-left text-[12px] text-[#F4EFE3] hover:border-[#B8860B]"
                            >
                              <Quote className="h-4 w-4 text-[#B8860B]" />
                              <span>Kutipan</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAddBlock('divider', idx)}
                              className="flex items-center gap-2 rounded-[2px] border border-[#4D453E] bg-[#24201D] p-2 text-left text-[12px] text-[#F4EFE3] hover:border-[#B8860B]"
                            >
                              <Minus className="h-4 w-4 text-[#B8860B]" />
                              <span>Pembatas</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAddBlock('button', idx)}
                              className="flex items-center gap-2 rounded-[2px] border border-[#4D453E] bg-[#24201D] p-2 text-left text-[12px] text-[#F4EFE3] hover:border-[#B8860B]"
                            >
                              <ExternalLink className="h-4 w-4 text-[#B8860B]" />
                              <span>Tombol CTA</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAddBlock('embed', idx)}
                              className="col-span-2 flex items-center gap-2 rounded-[2px] border border-[#4D453E] bg-[#24201D] p-2 text-left text-[12px] text-[#F4EFE3] hover:border-[#B8860B]"
                            >
                              <Video className="h-4 w-4 text-[#B8860B]" />
                              <span>Sematkan (YouTube / Maps / PDF)</span>
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Main Block Box */}
                      <div
                        onClick={() => setSelectedBlockId(block.id)}
                        className={`relative rounded-[3px] p-2.5 transition-all ${
                          isSelected
                            ? 'ring-2 ring-[var(--accent-brass)] bg-[var(--bg-elevated)]/20'
                            : 'hover:bg-[var(--bg-elevated)]/10'
                        }`}
                      >
                        {/* Floating Block Toolbar When Selected */}
                        {isSelected && (
                          <div className="absolute -top-10 left-0 z-30 flex flex-wrap items-center gap-1 rounded-[3px] border border-[#3D3732] bg-[#24201D] p-1 text-[#F4EFE3] shadow-lg">
                            {block.type === 'text' && (
                              <>
                                <select
                                  value={block.tag || 'p'}
                                  onChange={(e) =>
                                    handleUpdateBlock(block.id, {
                                      tag: e.target.value as CmsBlock['tag'],
                                    })
                                  }
                                  className="h-6 rounded-[2px] bg-[#332D28] px-1 text-[11px] text-[#F4EFE3] outline-none"
                                >
                                  <option value="p">Paragraf</option>
                                  <option value="h1">Heading 1</option>
                                  <option value="h2">Heading 2</option>
                                  <option value="h3">Heading 3</option>
                                  <option value="h4">Heading 4</option>
                                </select>

                                <div className="mx-1 h-4 w-[1px] bg-[#4D453E]" />

                                <button
                                  type="button"
                                  onClick={() =>
                                    handleUpdateBlock(block.id, {
                                      align: 'left',
                                    })
                                  }
                                  className={`p-1 rounded-[2px] ${
                                    block.align === 'left' ? 'bg-[#4D453E]' : 'hover:bg-[#332D28]'
                                  }`}
                                  title="Rata Kiri"
                                >
                                  <AlignLeft className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleUpdateBlock(block.id, {
                                      align: 'center',
                                    })
                                  }
                                  className={`p-1 rounded-[2px] ${
                                    block.align === 'center' ? 'bg-[#4D453E]' : 'hover:bg-[#332D28]'
                                  }`}
                                  title="Rata Tengah"
                                >
                                  <AlignCenter className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleUpdateBlock(block.id, {
                                      align: 'right',
                                    })
                                  }
                                  className={`p-1 rounded-[2px] ${
                                    block.align === 'right' ? 'bg-[#4D453E]' : 'hover:bg-[#332D28]'
                                  }`}
                                  title="Rata Kanan"
                                >
                                  <AlignRight className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleUpdateBlock(block.id, {
                                      align: 'justify',
                                    })
                                  }
                                  className={`p-1 rounded-[2px] ${
                                    block.align === 'justify' ? 'bg-[#4D453E]' : 'hover:bg-[#332D28]'
                                  }`}
                                  title="Rata Kanan Kiri"
                                >
                                  <AlignJustify className="h-3.5 w-3.5" />
                                </button>

                                <div className="mx-1 h-4 w-[1px] bg-[#4D453E]" />

                                {/* Highlight Color Selector */}
                                <div className="flex items-center gap-1">
                                  {HIGHLIGHT_COLORS.map((hc) => (
                                    <button
                                      key={hc.value}
                                      type="button"
                                      onClick={() =>
                                        handleUpdateBlock(block.id, {
                                          highlightColor:
                                            block.highlightColor === hc.value ? undefined : hc.value,
                                        })
                                      }
                                      style={{ backgroundColor: hc.value }}
                                      className="h-4 w-4 rounded-full border border-black/30 hover:scale-110"
                                      title={`Sorotan: ${hc.label}`}
                                    />
                                  ))}
                                </div>
                              </>
                            )}

                            <div className="mx-1 h-4 w-[1px] bg-[#4D453E]" />

                            {/* Move Up / Down */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleMoveBlock(idx, 'up');
                              }}
                              disabled={idx === 0}
                              className="p-1 rounded-[2px] text-[#D4CEBF] hover:bg-[#332D28] disabled:opacity-30"
                              title="Pindahkan Ke Atas"
                            >
                              <MoveUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleMoveBlock(idx, 'down');
                              }}
                              disabled={idx === post.blocks.length - 1}
                              className="p-1 rounded-[2px] text-[#D4CEBF] hover:bg-[#332D28] disabled:opacity-30"
                              title="Pindahkan Ke Bawah"
                            >
                              <MoveDown className="h-3.5 w-3.5" />
                            </button>

                            {/* Delete */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteBlock(block.id);
                              }}
                              className="p-1 rounded-[2px] text-red-400 hover:bg-red-900/40"
                              title="Hapus Blok"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}

                        {/* RENDER BLOCK TYPES */}
                        {block.type === 'text' && (
                          <div
                            style={{
                              backgroundColor: block.highlightColor || 'transparent',
                              textAlign: block.align || 'left',
                            }}
                            className="rounded-[2px] p-1"
                          >
                            <textarea
                              rows={Math.max(2, (block.content || '').split('\n').length)}
                              value={block.content || ''}
                              onChange={(e) =>
                                handleUpdateBlock(block.id, { content: e.target.value })
                              }
                              placeholder="Ketik teks di sini..."
                              className={`w-full resize-none border-b border-transparent bg-transparent outline-none focus:border-[var(--accent-brass)] ${
                                block.tag === 'h1'
                                  ? 'font-serif text-3xl font-bold text-[var(--text-primary)]'
                                  : block.tag === 'h2'
                                  ? 'font-serif text-2xl font-semibold text-[var(--text-primary)]'
                                  : block.tag === 'h3'
                                  ? 'font-serif text-xl font-medium text-[var(--text-primary)]'
                                  : block.tag === 'h4'
                                  ? 'font-serif text-lg font-medium text-[var(--text-primary)]'
                                  : 'text-[15px] leading-[1.8] text-[var(--text-primary)]'
                              }`}
                            />
                          </div>
                        )}

                        {block.type === 'quote' && (
                          <blockquote className="border-l-4 border-[var(--accent-brass)] bg-[var(--bg-elevated)]/40 p-4 font-serif italic">
                            <textarea
                              rows={2}
                              value={block.quoteText || ''}
                              onChange={(e) =>
                                handleUpdateBlock(block.id, { quoteText: e.target.value })
                              }
                              placeholder="Kutipan penting..."
                              className="w-full resize-none bg-transparent text-[17px] text-[var(--text-primary)] outline-none"
                            />
                            <div className="mt-2 flex gap-2 font-mono text-[12px] not-italic text-[var(--text-secondary)]">
                              <input
                                type="text"
                                value={block.quoteAuthor || ''}
                                onChange={(e) =>
                                  handleUpdateBlock(block.id, { quoteAuthor: e.target.value })
                                }
                                placeholder="Nama Pengutip"
                                className="border-b border-transparent bg-transparent outline-none focus:border-[var(--accent-brass)]"
                              />
                              <span>—</span>
                              <input
                                type="text"
                                value={block.quoteRole || ''}
                                onChange={(e) =>
                                  handleUpdateBlock(block.id, { quoteRole: e.target.value })
                                }
                                placeholder="Jabatan / Instansi"
                                className="border-b border-transparent bg-transparent outline-none focus:border-[var(--accent-brass)]"
                              />
                            </div>
                          </blockquote>
                        )}

                        {block.type === 'columns' && (
                          <div>
                            <div className="mb-2 flex items-center justify-between font-mono text-[11px] text-[var(--text-secondary)]">
                              <span>Tata Letak Kolom ({block.columnCount || 2} Kolom)</span>
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleUpdateBlock(block.id, { columnCount: 2 })}
                                  className={`px-1.5 py-0.5 rounded ${
                                    block.columnCount === 2 ? 'bg-[var(--accent-brass)] text-black' : 'border'
                                  }`}
                                >
                                  2 Kolom
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleUpdateBlock(block.id, { columnCount: 3 })}
                                  className={`px-1.5 py-0.5 rounded ${
                                    block.columnCount === 3 ? 'bg-[var(--accent-brass)] text-black' : 'border'
                                  }`}
                                >
                                  3 Kolom
                                </button>
                              </div>
                            </div>
                            <div
                              className={`grid gap-4 ${
                                block.columnCount === 3
                                  ? 'grid-cols-1 md:grid-cols-3'
                                  : 'grid-cols-1 md:grid-cols-2'
                              }`}
                            >
                              {(block.columns || []).map((col, cIdx) => (
                                <div
                                  key={col.id}
                                  className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)]/30 p-3"
                                >
                                  <input
                                    type="text"
                                    value={col.title || ''}
                                    onChange={(e) => {
                                      const nextCols = [...(block.columns || [])];
                                      nextCols[cIdx] = { ...col, title: e.target.value };
                                      handleUpdateBlock(block.id, { columns: nextCols });
                                    }}
                                    placeholder={`Judul Kolom ${cIdx + 1}`}
                                    className="w-full border-b border-transparent bg-transparent font-serif text-[15px] font-semibold text-[var(--text-primary)] outline-none focus:border-[var(--accent-brass)]"
                                  />
                                  <textarea
                                    rows={3}
                                    value={col.text || ''}
                                    onChange={(e) => {
                                      const nextCols = [...(block.columns || [])];
                                      nextCols[cIdx] = { ...col, text: e.target.value };
                                      handleUpdateBlock(block.id, { columns: nextCols });
                                    }}
                                    placeholder="Teks isi kolom..."
                                    className="mt-2 w-full resize-none bg-transparent text-[13px] leading-relaxed text-[var(--text-secondary)] outline-none"
                                  />
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {block.type === 'gallery' && (
                          <div className="space-y-3">
                            <div className="flex items-center justify-between font-mono text-[11px] text-[var(--text-secondary)]">
                              <span>Galeri Dokumentasi Foto</span>
                              <button
                                type="button"
                                onClick={() => {
                                  fileInputRef.current?.click();
                                }}
                                className="flex items-center gap-1 text-[var(--accent-emerald)] hover:underline"
                              >
                                <Plus className="h-3 w-3" />
                                <span>Tambah Foto (WebP)</span>
                              </button>
                            </div>
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                              {(block.gallery || []).map((img, gIdx) => (
                                <div
                                  key={img.id}
                                  className="group/img relative overflow-hidden rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
                                >
                                  <img
                                    src={img.url}
                                    alt={img.alt || 'Foto Galeri'}
                                    className="aspect-[4/3] w-full object-cover"
                                  />
                                  <div className="p-2 bg-[var(--bg-elevated)]">
                                    <input
                                      type="text"
                                      value={img.caption || ''}
                                      onChange={(e) => {
                                        const nextGallery = [...(block.gallery || [])];
                                        nextGallery[gIdx] = { ...img, caption: e.target.value };
                                        handleUpdateBlock(block.id, { gallery: nextGallery });
                                      }}
                                      placeholder="Keterangan foto (caption)..."
                                      className="w-full bg-transparent font-mono text-[11px] text-[var(--text-secondary)] outline-none"
                                    />
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const nextGallery = (block.gallery || []).filter(
                                        (_, idx2) => idx2 !== gIdx
                                      );
                                      handleUpdateBlock(block.id, { gallery: nextGallery });
                                    }}
                                    className="absolute right-1 top-1 rounded bg-red-800 p-1 text-white opacity-0 group-hover/img:opacity-100"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {block.type === 'divider' && (
                          <div className="my-2 border-t-2 border-dashed border-[var(--border-hairline)] py-2 text-center font-mono text-[10px] text-[var(--text-secondary)]">
                            — Pembatas Konten —
                          </div>
                        )}

                        {block.type === 'button' && (
                          <div className="py-2 text-center">
                            <div className="inline-flex items-center gap-2 rounded-[3px] bg-[var(--accent-emerald)] px-4 py-2 font-serif text-[13px] font-medium text-white shadow">
                              <input
                                type="text"
                                value={block.buttonText || ''}
                                onChange={(e) =>
                                  handleUpdateBlock(block.id, { buttonText: e.target.value })
                                }
                                placeholder="Label Tombol"
                                className="bg-transparent text-center text-white outline-none"
                              />
                            </div>
                            <div className="mt-1">
                              <input
                                type="text"
                                value={block.buttonUrl || ''}
                                onChange={(e) =>
                                  handleUpdateBlock(block.id, { buttonUrl: e.target.value })
                                }
                                placeholder="https:// atau #/link"
                                className="border-b border-transparent bg-transparent text-center font-mono text-[11px] text-[var(--text-secondary)] outline-none focus:border-[var(--accent-brass)]"
                              />
                            </div>
                          </div>
                        )}

                        {block.type === 'embed' && (
                          <div className="overflow-hidden rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3">
                            <div className="mb-2 flex items-center justify-between font-mono text-[11px] text-[var(--text-secondary)]">
                              <span className="uppercase">
                                Sematan {block.embedType || 'media'}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setEmbedModal({
                                    open: true,
                                    blockId: block.id,
                                    type: block.embedType || 'youtube',
                                  })
                                }
                                className="text-[var(--accent-brass)] hover:underline"
                              >
                                Edit Tautan Sematan
                              </button>
                            </div>
                            {block.embedType === 'youtube' && (
                              <div className="aspect-video w-full rounded bg-black/80 flex items-center justify-center text-white font-mono text-[12px]">
                                {block.embedUrl ? (
                                  <iframe
                                    src={
                                      block.embedUrl.includes('watch?v=')
                                        ? block.embedUrl.replace('watch?v=', 'embed/')
                                        : block.embedUrl
                                    }
                                    title="YouTube Embed"
                                    className="h-full w-full"
                                    allowFullScreen
                                  />
                                ) : (
                                  'Tautan YouTube belum disetel'
                                )}
                              </div>
                            )}
                            {block.embedType === 'pdf' && (
                              <div className="flex items-center gap-3 rounded border border-dashed border-[var(--border-hairline)] p-4 font-mono text-[12px]">
                                <FileText className="h-8 w-8 text-[var(--accent-brass)]" />
                                <div>
                                  <div className="font-semibold text-[var(--text-primary)]">
                                    Dokumen PDF Digital
                                  </div>
                                  <div className="text-[11px] text-[var(--text-secondary)] truncate max-w-md">
                                    {block.embedUrl || 'URL PDF belum disetel'}
                                  </div>
                                </div>
                              </div>
                            )}
                            {block.embedCaption && (
                              <p className="mt-2 text-center font-mono text-[11px] text-[var(--text-secondary)]">
                                {block.embedCaption}
                              </p>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Inserter Button Between Blocks */}
                      <div className="my-3 flex justify-center opacity-0 transition-opacity group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={() => setInserterIndex(idx + 1)}
                          className="flex items-center gap-1 rounded-full border border-dashed border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-3 py-0.5 font-mono text-[10.5px] text-[var(--text-secondary)] shadow-sm hover:border-[var(--accent-brass)] hover:text-[var(--accent-emerald)]"
                        >
                          <Plus className="h-3 w-3" />
                          <span>+ Tambah Blok di Sini</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Inserter at bottom if empty or to add more */}
              <div className="mt-8 flex justify-center">
                <button
                  type="button"
                  onClick={() => setInserterIndex(post.blocks.length)}
                  className="flex items-center gap-2 rounded-[3px] border border-dashed border-[var(--accent-brass)] bg-[var(--accent-brass)]/10 px-4 py-2 font-mono text-[12px] font-medium text-[var(--accent-brass)] hover:bg-[var(--accent-brass)]/20"
                >
                  <Plus className="h-4 w-4" />
                  <span>+ Tambah Blok Konten Baru</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Collapsible Settings Drawer (WordPress Style) */}
        {sidebarOpen && (
          <aside className="w-80 shrink-0 border-l border-[#3D3732] bg-[#24201D] p-5 overflow-y-auto text-[#F4EFE3]">
            <div className="flex items-center justify-between border-b border-[#3D3732] pb-3">
              <h3 className="font-serif text-[16px] font-semibold text-[#F4EFE3]">
                Pengaturan Pos &amp; SEO
              </h3>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="text-[#A69E92] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4 font-mono text-[12px]">
              {/* Status Publikasi */}
              <div>
                <label className="text-[#A69E92] uppercase text-[10.5px]">
                  Status Publikasi
                </label>
                <select
                  value={post.status}
                  onChange={(e) =>
                    updatePost((p) => ({
                      ...p,
                      status: e.target.value as CmsPublicationStatus,
                    }))
                  }
                  className="mt-1 w-full rounded-[2px] border border-[#4D453E] bg-[#1E1B18] px-2.5 py-1.5 text-[12px] text-[#F4EFE3] outline-none focus:border-[#B8860B]"
                >
                  <option value="draft">Draf (Disimpan Lokal / Server)</option>
                  <option value="pending_review">Menunggu Moderasi Redaksi</option>
                  <option value="scheduled">Terjadwal</option>
                  <option value="published">Diterbitkan ke Publik</option>
                </select>
              </div>

              {/* Scheduled Date Picker */}
              {post.status === 'scheduled' && (
                <div>
                  <label className="text-[#A69E92] uppercase text-[10.5px]">
                    Jadwal Terbit Otomatis
                  </label>
                  <input
                    type="datetime-local"
                    value={post.scheduledAt || ''}
                    onChange={(e) =>
                      updatePost((p) => ({ ...p, scheduledAt: e.target.value }))
                    }
                    className="mt-1 w-full rounded-[2px] border border-[#4D453E] bg-[#1E1B18] px-2.5 py-1.5 text-[12px] text-[#F4EFE3] outline-none"
                  />
                </div>
              )}

              {/* URL Slug */}
              <div>
                <div className="flex items-center justify-between">
                  <label className="text-[#A69E92] uppercase text-[10.5px]">URL Slug</label>
                  <button
                    type="button"
                    onClick={() =>
                      updatePost((p) => ({ ...p, slug: generateSlug(p.title) }))
                    }
                    className="text-[10px] text-[#B8860B] hover:underline"
                  >
                    Otomatis dari Judul
                  </button>
                </div>
                <input
                  type="text"
                  value={post.slug}
                  onChange={(e) => updatePost((p) => ({ ...p, slug: e.target.value }))}
                  className="mt-1 w-full rounded-[2px] border border-[#4D453E] bg-[#1E1B18] px-2.5 py-1.5 text-[12px] text-[#F4EFE3] outline-none"
                />
              </div>

              {/* Kategori */}
              <div>
                <label className="text-[#A69E92] uppercase text-[10.5px]">Kategori</label>
                <select
                  value={post.category}
                  onChange={(e) => updatePost((p) => ({ ...p, category: e.target.value }))}
                  className="mt-1 w-full rounded-[2px] border border-[#4D453E] bg-[#1E1B18] px-2.5 py-1.5 text-[12px] text-[#F4EFE3] outline-none focus:border-[#B8860B]"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              {/* Tagar (Tags) */}
              <div>
                <label className="text-[#A69E92] uppercase text-[10.5px]">
                  Tagar (Pisahkan dengan koma)
                </label>
                <input
                  type="text"
                  value={post.tags.join(', ')}
                  onChange={(e) =>
                    updatePost((p) => ({
                      ...p,
                      tags: e.target.value.split(',').map((t) => t.trim()).filter(Boolean),
                    }))
                  }
                  placeholder="Arsip, Sejarah, Mahakam..."
                  className="mt-1 w-full rounded-[2px] border border-[#4D453E] bg-[#1E1B18] px-2.5 py-1.5 text-[12px] text-[#F4EFE3] outline-none"
                />
              </div>

              {/* Info Tanggal & Penulis */}
              <div className="border-t border-[#3D3732] pt-3 text-[11px] text-[#A69E92] space-y-1">
                <div>Dibuat: {new Date(post.createdAt).toLocaleDateString('id-ID')}</div>
                <div>Diperbarui: {new Date(post.updatedAt).toLocaleTimeString('id-ID')}</div>
                <div>ID Pos: {post.id}</div>
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* Hidden File Input for Gallery Block */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file || !selectedBlockId) return;
          try {
            showToast('Mengompresi foto galeri ke WebP...');
            const url = await uploadCmsMedia(file);
            const target = post.blocks.find((b) => b.id === selectedBlockId);
            if (target && target.type === 'gallery') {
              const nextGallery = [
                ...(target.gallery || []),
                {
                  id: `g-${Date.now()}`,
                  url,
                  caption: 'Foto baru',
                  alt: 'Dokumentasi arsip',
                },
              ];
              handleUpdateBlock(selectedBlockId, { gallery: nextGallery });
              showToast('Foto WebP berhasil ditambahkan.');
            }
          } catch {
            showToast('Gagal memproses foto.');
          }
        }}
        className="hidden"
      />

      {/* Template Selection Modal */}
      {templateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-lg rounded-[4px] border border-[#4D453E] bg-[#24201D] p-6 text-[#F4EFE3] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#3D3732] pb-3">
              <h3 className="font-serif text-lg font-semibold text-[#F4EFE3]">
                Pilih Template Struktur Konten
              </h3>
              <button
                type="button"
                onClick={() => setTemplateModalOpen(false)}
                className="text-[#A69E92] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-[13px] text-[#A69E92]">
              Pilih kerangka siap pakai yang sesuai dengan tujuan publikasi Anda:
            </p>
            <div className="mt-4 space-y-3">
              <button
                type="button"
                onClick={() => {
                  setPost(createTemplatePost('berita', post.authorName));
                  setTemplateModalOpen(false);
                  showToast('Template Berita diterapkan.');
                }}
                className="flex w-full items-start gap-3 rounded-[3px] border border-[#4D453E] bg-[#1E1B18] p-3 text-left transition-colors hover:border-[#B8860B] hover:bg-[#2E2824]"
              >
                <div className="rounded-[2px] bg-[#B8860B]/20 p-2 text-[#FDE68A]">
                  <FileText className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="font-serif text-[15px] font-semibold text-[#F4EFE3]">
                    a) Template Berita
                  </h4>
                  <p className="mt-0.5 text-[12px] text-[#A69E92]">
                    Gambar utama, info penulis/tanggal, teras berita (lead), isi artikel, kutipan sorotan, dan galeri dokumentasi.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPost(createTemplatePost('arsip', post.authorName));
                  setTemplateModalOpen(false);
                  showToast('Template Arsip / Dokumen diterapkan.');
                }}
                className="flex w-full items-start gap-3 rounded-[3px] border border-[#4D453E] bg-[#1E1B18] p-3 text-left transition-colors hover:border-[#B8860B] hover:bg-[#2E2824]"
              >
                <div className="rounded-[2px] bg-[#2D4236] p-2 text-[#A7F3D0]">
                  <Columns className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="font-serif text-[15px] font-semibold text-[#F4EFE3]">
                    b) Template Arsip / Dokumen
                  </h4>
                  <p className="mt-0.5 text-[12px] text-[#A69E92]">
                    Metadata nomor/tahun arsip, ringkasan, tabel informasi terstruktur, dan penyematan dokumen PDF digital.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPost(createTemplatePost('pengumuman', post.authorName));
                  setTemplateModalOpen(false);
                  showToast('Template Pengumuman diterapkan.');
                }}
                className="flex w-full items-start gap-3 rounded-[3px] border border-[#4D453E] bg-[#1E1B18] p-3 text-left transition-colors hover:border-[#B8860B] hover:bg-[#2E2824]"
              >
                <div className="rounded-[2px] bg-[#92400E] p-2 text-[#FDE68A]">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="font-serif text-[15px] font-semibold text-[#F4EFE3]">
                    c) Template Pengumuman
                  </h4>
                  <p className="mt-0.5 text-[12px] text-[#A69E92]">
                    Kotak sorotan penting (callout), jadwal/tanggal kegiatan, poin ketentuan, dan tombol tindakan atau tautan unduh.
                  </p>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Revisions History Modal */}
      {revisionsModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-md rounded-[4px] border border-[#4D453E] bg-[#24201D] p-5 text-[#F4EFE3] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#3D3732] pb-3">
              <h3 className="font-serif text-lg font-semibold text-[#F4EFE3]">
                Riwayat Revisi (Maks 8 Versi)
              </h3>
              <button
                type="button"
                onClick={() => setRevisionsModalOpen(false)}
                className="text-[#A69E92] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 max-h-80 space-y-2 overflow-y-auto">
              {revisions.length === 0 ? (
                <p className="py-6 text-center font-mono text-[12px] text-[#A69E92]">
                  Belum ada riwayat revisi tersimpan untuk entri ini.
                </p>
              ) : (
                revisions.map((rev) => (
                  <div
                    key={rev.id}
                    className="flex items-center justify-between rounded-[3px] border border-[#3D3732] bg-[#1E1B18] p-3"
                  >
                    <div>
                      <div className="font-serif text-[14px] font-medium text-[#F4EFE3]">
                        {rev.title}
                      </div>
                      <div className="font-mono text-[11px] text-[#A69E92]">
                        {new Date(rev.createdAt).toLocaleString('id-ID')} · {rev.editorEmail}
                      </div>
                      {rev.note && (
                        <div className="text-[11px] italic text-[#B8860B]">{rev.note}</div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRestoreRevision(rev)}
                      className="flex items-center gap-1 rounded-[2px] bg-[#B8860B]/20 px-2.5 py-1 font-mono text-[11px] font-semibold text-[#FDE68A] hover:bg-[#B8860B]/30"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Pulihkan</span>
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Embed Modal */}
      {embedModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-md rounded-[4px] border border-[#4D453E] bg-[#24201D] p-5 text-[#F4EFE3] shadow-2xl font-mono text-[12px]">
            <h3 className="font-serif text-lg font-semibold text-[#F4EFE3]">
              Sematkan Media Luar
            </h3>
            <div className="mt-4 space-y-3">
              <div>
                <label className="text-[#A69E92] uppercase text-[10.5px]">Jenis Sematan</label>
                <select
                  value={embedModal.type}
                  onChange={(e) =>
                    setEmbedModal((m) => ({ ...m, type: e.target.value as CmsEmbedType }))
                  }
                  className="mt-1 w-full rounded border border-[#4D453E] bg-[#1E1B18] p-2 text-[#F4EFE3] outline-none"
                >
                  <option value="youtube">Video YouTube</option>
                  <option value="pdf">Dokumen PDF Digital</option>
                  <option value="maps">Peta Google Maps</option>
                  <option value="audio">Audio / Suara Arsip</option>
                  <option value="iframe">Kode Embed Iframe</option>
                </select>
              </div>

              <div>
                <label className="text-[#A69E92] uppercase text-[10.5px]">
                  Tautan URL / Embed Source
                </label>
                <input
                  type="text"
                  value={embedUrlInput}
                  onChange={(e) => setEmbedUrlInput(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=... atau https://...pdf"
                  className="mt-1 w-full rounded border border-[#4D453E] bg-[#1E1B18] p-2 text-[#F4EFE3] outline-none"
                />
              </div>

              <div>
                <label className="text-[#A69E92] uppercase text-[10.5px]">
                  Keterangan / Caption
                </label>
                <input
                  type="text"
                  value={embedCaptionInput}
                  onChange={(e) => setEmbedCaptionInput(e.target.value)}
                  placeholder="Keterangan dokumen atau video..."
                  className="mt-1 w-full rounded border border-[#4D453E] bg-[#1E1B18] p-2 text-[#F4EFE3] outline-none"
                />
              </div>

              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEmbedModal({ open: false, type: 'youtube' })}
                  className="rounded border border-[#4D453E] px-3 py-1.5 text-[#A69E92] hover:text-white"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (embedModal.blockId) {
                      handleUpdateBlock(embedModal.blockId, {
                        type: 'embed',
                        embedType: embedModal.type,
                        embedUrl: embedUrlInput,
                        embedCaption: embedCaptionInput,
                      });
                    }
                    setEmbedModal({ open: false, type: 'youtube' });
                  }}
                  className="rounded bg-[#B8860B] px-4 py-1.5 font-bold text-black hover:bg-[#D4A017]"
                >
                  Terapkan Sematan
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Pasted Image Caption Modal (Ctrl+V) */}
      {pastedImageModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-md rounded-[4px] border border-[#4D453E] bg-[#24201D] p-5 text-[#F4EFE3] shadow-2xl font-mono text-[12px]">
            <h3 className="font-serif text-lg font-semibold text-[#F4EFE3]">
              Gambar dari Clipboard Diterima
            </h3>
            <p className="mt-1 text-[11px] text-[#A69E92]">
              Gambar telah otomatis dikompresi menjadi format WebP ramah bandwidth.
            </p>
            <div className="mt-3 overflow-hidden rounded border border-[#3D3732]">
              <img
                src={pastedImageModal.dataUrl}
                alt="Pasted"
                className="max-h-48 w-full object-contain bg-black/40"
              />
            </div>
            <div className="mt-3 space-y-2">
              <div>
                <label className="text-[#A69E92] text-[10.5px]">Caption / Keterangan Foto</label>
                <input
                  type="text"
                  value={pastedImageModal.caption}
                  onChange={(e) =>
                    setPastedImageModal((m) => ({ ...m, caption: e.target.value }))
                  }
                  className="mt-1 w-full rounded border border-[#4D453E] bg-[#1E1B18] p-1.5 text-[#F4EFE3] outline-none"
                />
              </div>
              <div>
                <label className="text-[#A69E92] text-[10.5px]">Alt Text (Aksesibilitas)</label>
                <input
                  type="text"
                  value={pastedImageModal.alt}
                  onChange={(e) =>
                    setPastedImageModal((m) => ({ ...m, alt: e.target.value }))
                  }
                  className="mt-1 w-full rounded border border-[#4D453E] bg-[#1E1B18] p-1.5 text-[#F4EFE3] outline-none"
                />
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPastedImageModal((m) => ({ ...m, open: false }))}
                className="rounded border border-[#4D453E] px-3 py-1.5 text-[#A69E92]"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  const newBlockId = `b-img-${Date.now()}`;
                  const newGalleryBlock: CmsBlock = {
                    id: newBlockId,
                    type: 'gallery',
                    galleryLayout: 'grid',
                    gallery: [
                      {
                        id: `g-${Date.now()}`,
                        url: pastedImageModal.dataUrl,
                        caption: pastedImageModal.caption,
                        alt: pastedImageModal.alt,
                      },
                    ],
                  };
                  updatePost((prev) => ({
                    ...prev,
                    blocks: [...prev.blocks, newGalleryBlock],
                  }));
                  setPastedImageModal((m) => ({ ...m, open: false }));
                  showToast('Gambar WebP berhasil disisipkan ke halaman.');
                }}
                className="rounded bg-[#2D4236] px-4 py-1.5 font-bold text-white hover:bg-[#3A5646]"
              >
                Sisipkan ke Konten
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-[3px] border border-[#B8860B] bg-[#24201D] px-4 py-2 font-mono text-[12px] text-[#FDE68A] shadow-xl">
          {toastMessage}
        </div>
      )}
    </div>
  );
}
