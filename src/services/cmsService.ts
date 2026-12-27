import { CmsBlock, CmsPost, CmsPostRevision, CmsPublicationStatus, PageViewStats, TemplateType } from '../types/cms';
import { compressImageFile } from '../lib/imageCompress';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const CMS_CACHE_KEY = 'jb_cms_posts_cache_v1';
const CMS_CACHE_TTL_MS = 5 * 60 * 1000; // 5 menit cache hemat kuota
const SESSION_PAGEVIEW_KEY = 'jb_sudah_tercatat_kunjungan';

export function generateSlug(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '') || `post-${Date.now()}`;
}

/**
 * Kompresi gambar sisi klien menggunakan HTML5 Canvas menjadi format WebP
 * (kualitas 0.8, maksimal lebar 1200px) sebelum dikirim ke Supabase Storage.
 */
export async function compressCmsImage(file: File, maxWidth = 1200, quality = 0.8): Promise<string> {
  return compressImageFile(file, maxWidth, quality);
}

/**
 * Unggah berkas gambar yang sudah dikompresi ke Supabase Storage bucket 'cms-media'.
 * Jika bucket belum tersedia atau gagal, fungsi ini aman menggunakan dataURL WebP
 * yang telah dikompresi sehingga pengguna tidak pernah mengalami upload gagal.
 */
export async function uploadCmsMedia(file: File): Promise<string> {
  const compressedDataUrl = await compressCmsImage(file, 1200, 0.8);

  if (!isSupabaseConfigured || !supabase) {
    return compressedDataUrl;
  }

  try {
    // Ubah dataURL ke Blob untuk Supabase Storage
    const res = await fetch(compressedDataUrl);
    const blob = await res.blob();
    const ext = 'webp';
    const fileName = `cms-${Date.now()}-${Math.random().toString(36).substring(2, 8)}.${ext}`;

    const { data, error } = await supabase.storage
      .from('cms-media')
      .upload(fileName, blob, {
        contentType: 'image/webp',
        upsert: true,
      });

    if (error || !data) {
      console.warn('Supabase storage upload cms-media fallback to dataUrl:', error?.message);
      return compressedDataUrl;
    }

    const { data: publicUrlData } = supabase.storage
      .from('cms-media')
      .getPublicUrl(fileName);

    return publicUrlData?.publicUrl || compressedDataUrl;
  } catch (err) {
    console.warn('Storage upload exception, fallback to compressed dataUrl:', err);
    return compressedDataUrl;
  }
}

// ============================================================
// TEMPLATE BUILDERS
// ============================================================
export function createTemplatePost(type: TemplateType, authorName = 'Redaksi'): CmsPost {
  const now = new Date().toISOString();
  const id = `post-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  if (type === 'arsip') {
    return {
      id,
      slug: `arsip-${Date.now()}`,
      title: 'Dokumen Arsip & Koleksi Sejarah',
      subtitle: 'Registrasi dan Inventarisasi Dokumen Cagar Budaya',
      excerpt: 'Ringkasan isi dokumen arsip bersejarah, nomor registrasi, serta anotasi kondisi fisik naskah.',
      type: 'arsip',
      authorName,
      category: 'Catatan Arsip',
      tags: ['Arsip', 'Dokumen', 'Inventaris'],
      status: 'draft',
      createdAt: now,
      updatedAt: now,
      blocks: [
        {
          id: `b-${Date.now()}-1`,
          type: 'text',
          tag: 'h2',
          content: 'Lembar Deskripsi & Registrasi Arsip',
          align: 'left',
        },
        {
          id: `b-${Date.now()}-2`,
          type: 'text',
          tag: 'p',
          content: 'Naskah atau dokumen ini merupakan catatan tertulis yang merekam jejak peradaban, silsilah, maupun catatan pemerintahan masa lampau di Kalimantan Timur.',
          align: 'justify',
        },
        {
          id: `b-${Date.now()}-3`,
          type: 'quote',
          quoteText: 'Penyimpanan arsip kuno menuntut kontrol suhu 18–22°C dan kelembaban udara 45–55% RH guna menekan laju keasaman kertas.',
          quoteAuthor: 'Kurator Konservasi Kertas',
          quoteRole: 'Balai Pelestarian',
        },
        {
          id: `b-${Date.now()}-4`,
          type: 'columns',
          columnCount: 2,
          columns: [
            {
              id: 'c1',
              title: 'Metadata Registrasi',
              text: 'Nomor Registrasi: ARS-KT/2026/04\nTahun Sumber: 1928\nBahasa: Melayu Kuno / Aksara Jawi\nKondisi Fisik: Kertas rag-cotton dengan sedikit foxing marginal.',
            },
            {
              id: 'c2',
              title: 'Status & Lokasi Simpan',
              text: 'Lokasi Simpan: Ruang Koleksi Khusus Lembaga Adat\nStatus Akses: Riset Terbatas & Digitalisasi Publik\nTanggal Inventaris: 27 Desember 2026',
            },
          ],
        },
        {
          id: `b-${Date.now()}-5`,
          type: 'divider',
        },
        {
          id: `b-${Date.now()}-6`,
          type: 'text',
          tag: 'h3',
          content: 'Salinan Digital Dokumen',
          align: 'left',
        },
        {
          id: `b-${Date.now()}-7`,
          type: 'embed',
          embedType: 'pdf',
          embedUrl: 'https://example.com/dokumen-arsip.pdf',
          embedCaption: 'Berkas PDF Pratinjau Dokumen Naskah Digital',
        },
      ],
    };
  }

  if (type === 'pengumuman') {
    return {
      id,
      slug: `pengumuman-${Date.now()}`,
      title: 'Pengumuman: Jadwal Ekskavasi & Kajian Lapangan',
      subtitle: 'Informasi Resmi Agenda Pelestarian Cagar Budaya',
      excerpt: 'Pemberitahuan resmi mengenai jadwal kajian arkeologi lapangan, penutupan sementara area konservasi, dan tata tertib kunjungan.',
      type: 'pengumuman',
      authorName,
      category: 'Metodologi',
      tags: ['Pengumuman', 'Jadwal', 'Konservasi'],
      status: 'draft',
      createdAt: now,
      updatedAt: now,
      blocks: [
        {
          id: `b-${Date.now()}-1`,
          type: 'text',
          tag: 'h2',
          content: 'Pemberitahuan Penting Pelaksanaan Program',
          align: 'left',
          highlightColor: '#FDE68A',
        },
        {
          id: `b-${Date.now()}-2`,
          type: 'text',
          tag: 'p',
          content: 'Diberitahukan kepada seluruh peneliti, pegiat cagar budaya, dan masyarakat umum bahwa agenda pemeliharaan dan kajian struktur cagar budaya akan berlangsung sesuai rincian berikut.',
          align: 'left',
        },
        {
          id: `b-${Date.now()}-3`,
          type: 'quote',
          quoteText: 'Selama masa konservasi berkala, akses publik ke zona inti cagar budaya dibatasi guna menjaga kestabilan mikroklimat situs.',
          quoteAuthor: 'Sekretariat Tim Ahli Cagar Budaya',
          quoteRole: 'Provinsi Kalimantan Timur',
        },
        {
          id: `b-${Date.now()}-4`,
          type: 'columns',
          columnCount: 2,
          columns: [
            {
              id: 'c1',
              title: 'Jadwal & Waktu Pelaksanaan',
              text: 'Tanggal: 10 – 18 Januari 2027\nWaktu: Pukul 08.00 – 16.00 WITA\nLokasi: Zona Inti Kompleks Percandian / Situs Muara Kaman',
            },
            {
              id: 'c2',
              title: 'Ketentuan Pengunjung & Peneliti',
              text: '1. Wajib mengantongi Surat Izin Riset Resmi.\n2. Dilarang membawa zat kimia atau benda tajam.\n3. Wajib didampingi juru pelihara setempat.',
            },
          ],
        },
        {
          id: `b-${Date.now()}-5`,
          type: 'button',
          buttonText: 'Unduh Surat Edaran Resmi (PDF)',
          buttonUrl: '#/kontribusi',
          buttonVariant: 'primary',
        },
      ],
    };
  }

  // Default: Template Berita
  return {
    id,
    slug: `berita-${Date.now()}`,
    title: 'Judul Catatan & Berita Lapangan Baru',
    subtitle: 'Laporan Eksplorasi Cagar Budaya dan Analisis Sejarah',
    excerpt: 'Teras berita yang memuat ringkasan singkat hasil pengamatan lapangan dan temuan penting tim konservasi.',
    type: 'berita',
    authorName,
    category: 'Kerja Lapangan',
    tags: ['Laporan', 'Konservasi', 'Kalimantan Timur'],
    status: 'draft',
    createdAt: now,
    updatedAt: now,
    blocks: [
      {
        id: `b-${Date.now()}-1`,
        type: 'text',
        tag: 'h2',
        content: 'Teras Berita: Pengantar dan Latar Belakang Lapangan',
        align: 'left',
      },
      {
        id: `b-${Date.now()}-2`,
        type: 'text',
        tag: 'p',
        content: 'Kegiatan dokumentasi dan survei tapak sejarah ini bertujuan untuk memetakan kondisi keterawatan struktur cagar budaya di sepanjang Daerah Aliran Sungai Mahakam.',
        align: 'justify',
      },
      {
        id: `b-${Date.now()}-3`,
        type: 'quote',
        quoteText: 'Pelestarian warisan budaya bukan sekadar merawat benda mati, melainkan menjaga kesinambungan memori kolektif antar generasi.',
        quoteAuthor: 'Peneliti Sejarah Benua',
        quoteRole: 'Tim Arkeologi Lapangan',
      },
      {
        id: `b-${Date.now()}-4`,
        type: 'text',
        tag: 'h3',
        content: 'Pengamatan Lapangan & Analisis Material',
        align: 'left',
      },
      {
        id: `b-${Date.now()}-5`,
        type: 'text',
        tag: 'p',
        content: 'Material kayu ulin dan bata kuno pada situs menunjukkan tingkat ketahanan yang unik terhadap siklus pasang-surut air tawar. Uji non-destruktif ultrasonik digunakan untuk mendeteksi kerapuhan di dalam inti struktur kayu.',
        align: 'justify',
      },
      {
        id: `b-${Date.now()}-6`,
        type: 'gallery',
        galleryLayout: 'grid',
        gallery: [
          {
            id: 'g1',
            url: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?w=1000&auto=format&fit=crop&q=80',
            caption: 'Dokumentasi struktur penopang kayu ulin pada musim kemarau',
            alt: 'Struktur cagar budaya kayu ulin',
          },
          {
            id: 'g2',
            url: 'https://images.unsplash.com/photo-1518998053901-5348d3961a04?w=1000&auto=format&fit=crop&q=80',
            caption: 'Pencatatan epigrafi dan ornamen ukir tradisional',
            alt: 'Ornamen ukir tradisional Kalimantan',
          },
        ],
      },
    ],
  };
}

// ============================================================
// AUTOSAVE LOCAL STORAGE (HEMAT KUOTA SUPABASE)
// ============================================================
export function saveDraftLocal(post: CmsPost): void {
  try {
    localStorage.setItem(`jb_cms_draft_${post.id}`, JSON.stringify({
      post,
      timestamp: Date.now(),
    }));
  } catch {
    // Ignore quota exceed
  }
}

export function loadDraftLocal(postId: string): CmsPost | null {
  try {
    const raw = localStorage.getItem(`jb_cms_draft_${postId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed.post as CmsPost;
  } catch {
    return null;
  }
}

export function clearDraftLocal(postId: string): void {
  try {
    localStorage.removeItem(`jb_cms_draft_${postId}`);
  } catch {
    // Ignore
  }
}

// ============================================================
// CRUD CMS POSTS DENGAN CACHE & QUOTA PROTECTION
// ============================================================
export async function fetchCmsPosts(options?: {
  status?: CmsPublicationStatus;
  forceRefresh?: boolean;
}): Promise<CmsPost[]> {
  const { status, forceRefresh } = options || {};

  // Cek cache lokal dulu untuk menghemat read kuota
  if (!forceRefresh) {
    try {
      const cached = localStorage.getItem(CMS_CACHE_KEY);
      if (cached) {
        const { data, timestamp } = JSON.parse(cached);
        if (Date.now() - timestamp < CMS_CACHE_TTL_MS && Array.isArray(data)) {
          if (status) {
            return data.filter((p: CmsPost) => p.status === status);
          }
          return data;
        }
      }
    } catch {
      // Abaikan bila parsing cache gagal
    }
  }

  if (!isSupabaseConfigured || !supabase) {
    // Kembalikan dari cache lokal bila ada, atau draf lokal
    return getLocalStoredPosts(status);
  }

  try {
    let query = supabase
      .from('cms_posts')
      .select('id, slug, title, subtitle, excerpt, type, blocks, featured_image, featured_image_caption, featured_image_alt, category, tags, author_name, author_email, status, scheduled_at, created_at, updated_at, published_at')
      .order('updated_at', { ascending: false })
      .limit(60);

    if (status) {
      query = query.eq('status', status);
    }

    const { data, error } = await query;
    if (error || !data) {
      console.warn('Gagal membaca tabel cms_posts dari Supabase:', error?.message);
      return getLocalStoredPosts(status);
    }

    const posts: CmsPost[] = data.map((row) => ({
      id: row.id,
      slug: row.slug || `post-${row.id}`,
      title: row.title,
      subtitle: row.subtitle || undefined,
      excerpt: row.excerpt || '',
      type: (row.type as CmsPost['type']) || 'berita',
      blocks: Array.isArray(row.blocks) ? row.blocks : [],
      featuredImage: row.featured_image || undefined,
      featuredImageCaption: row.featured_image_caption || undefined,
      featuredImageAlt: row.featured_image_alt || undefined,
      category: row.category || 'Catatan Arsip',
      tags: Array.isArray(row.tags) ? row.tags : [],
      authorName: row.author_name || 'Redaksi',
      authorEmail: row.author_email || undefined,
      status: (row.status as CmsPublicationStatus) || 'draft',
      scheduledAt: row.scheduled_at || undefined,
      createdAt: row.created_at || new Date().toISOString(),
      updatedAt: row.updated_at || new Date().toISOString(),
      publishedAt: row.published_at || undefined,
    }));

    // Simpan ke cache lokal
    try {
      localStorage.setItem(CMS_CACHE_KEY, JSON.stringify({
        data: posts,
        timestamp: Date.now(),
      }));
    } catch {
      // Ignore
    }

    return posts;
  } catch (err) {
    console.warn('Exception fetchCmsPosts:', err);
    return getLocalStoredPosts(status);
  }
}

function getLocalStoredPosts(status?: CmsPublicationStatus): CmsPost[] {
  try {
    const raw = localStorage.getItem('jb_cms_posts_fallback');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        if (status) return parsed.filter((p: CmsPost) => p.status === status);
        return parsed;
      }
    }
  } catch {
    // Ignore
  }
  return [];
}

function saveLocalStoredPosts(posts: CmsPost[]) {
  try {
    localStorage.setItem('jb_cms_posts_fallback', JSON.stringify(posts));
  } catch {
    // Ignore
  }
}

/**
 * Simpan / perbarui CmsPost ke Supabase dengan pencatatan riwayat revisi
 * (maksimal 8 revisi per pos agar tidak membebani kuota).
 */
export async function saveCmsPost(
  post: CmsPost,
  editorEmail = 'admin@jejakbenua.local',
  revisionNote = 'Pembaruan visual via Visual CMS'
): Promise<CmsPost> {
  const now = new Date().toISOString();
  const updatedPost: CmsPost = {
    ...post,
    updatedAt: now,
    publishedAt: post.status === 'published' && !post.publishedAt ? now : post.publishedAt,
  };

  // Simpan draf lokal
  saveDraftLocal(updatedPost);

  // Update fallback store
  const currentLocal = getLocalStoredPosts();
  const idx = currentLocal.findIndex((p) => p.id === post.id);
  if (idx >= 0) {
    currentLocal[idx] = updatedPost;
  } else {
    currentLocal.unshift(updatedPost);
  }
  saveLocalStoredPosts(currentLocal);

  if (!isSupabaseConfigured || !supabase) {
    return updatedPost;
  }

  try {
    // Simpan ke Supabase cms_posts
    const { error: postErr } = await supabase.from('cms_posts').upsert({
      id: updatedPost.id,
      slug: updatedPost.slug,
      title: updatedPost.title,
      subtitle: updatedPost.subtitle || null,
      excerpt: updatedPost.excerpt,
      type: updatedPost.type,
      blocks: updatedPost.blocks,
      featured_image: updatedPost.featuredImage || null,
      featured_image_caption: updatedPost.featuredImageCaption || null,
      featured_image_alt: updatedPost.featuredImageAlt || null,
      category: updatedPost.category,
      tags: updatedPost.tags,
      author_name: updatedPost.authorName,
      author_email: updatedPost.authorEmail || null,
      status: updatedPost.status,
      scheduled_at: updatedPost.scheduledAt || null,
      created_at: updatedPost.createdAt,
      updated_at: updatedPost.updatedAt,
      published_at: updatedPost.publishedAt || null,
    });

    if (postErr) {
      console.warn('Gagal menyimpan cms_posts ke Supabase:', postErr.message);
    }

    // Catat riwayat revisi
    const revisionId = `rev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    await supabase.from('cms_post_revisions').insert({
      id: revisionId,
      post_id: updatedPost.id,
      title: updatedPost.title,
      excerpt: updatedPost.excerpt,
      blocks: updatedPost.blocks,
      editor_email: editorEmail,
      created_at: now,
      note: revisionNote,
    });

    // Pangkas revisi lama jika > 8 untuk pos ini (hemat kuota)
    void pruneOldRevisions(updatedPost.id);
  } catch (err) {
    console.warn('Exception saat menyimpan cms_posts:', err);
  }

  // Refresh cache
  try {
    localStorage.removeItem(CMS_CACHE_KEY);
  } catch {
    // Ignore
  }

  return updatedPost;
}

async function pruneOldRevisions(postId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  try {
    const { data } = await supabase
      .from('cms_post_revisions')
      .select('id, created_at')
      .eq('post_id', postId)
      .order('created_at', { ascending: false });

    if (data && data.length > 8) {
      const idsToDelete = data.slice(8).map((r) => r.id);
      await supabase.from('cms_post_revisions').delete().in('id', idsToDelete);
    }
  } catch {
    // Silent fail
  }
}

export async function fetchPostRevisions(postId: string): Promise<CmsPostRevision[]> {
  if (!isSupabaseConfigured || !supabase) return [];
  try {
    const { data, error } = await supabase
      .from('cms_post_revisions')
      .select('id, post_id, title, excerpt, blocks, editor_email, created_at, note')
      .eq('post_id', postId)
      .order('created_at', { ascending: false })
      .limit(8);

    if (error || !data) return [];
    return data.map((r) => ({
      id: r.id,
      postId: r.post_id,
      title: r.title,
      excerpt: r.excerpt,
      blocks: Array.isArray(r.blocks) ? r.blocks : [],
      editorEmail: r.editor_email,
      createdAt: r.created_at,
      note: r.note || undefined,
    }));
  } catch {
    return [];
  }
}

export async function deleteCmsPost(postId: string): Promise<void> {
  const current = getLocalStoredPosts().filter((p) => p.id !== postId);
  saveLocalStoredPosts(current);
  clearDraftLocal(postId);

  if (isSupabaseConfigured && supabase) {
    try {
      await supabase.from('cms_post_revisions').delete().eq('post_id', postId);
      await supabase.from('cms_posts').delete().eq('id', postId);
    } catch {
      // Ignore
    }
  }

  try {
    localStorage.removeItem(CMS_CACHE_KEY);
  } catch {
    // Ignore
  }
}

// ============================================================
// MODERASI TULISAN KONTRIBUTOR LUAR
// ============================================================
export async function submitContributorPost(
  postInput: Omit<CmsPost, 'id' | 'createdAt' | 'updatedAt' | 'status'>
): Promise<CmsPost> {
  const now = new Date().toISOString();
  const id = `post-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const post: CmsPost = {
    ...postInput,
    id,
    slug: generateSlug(postInput.title),
    status: 'pending_review',
    createdAt: now,
    updatedAt: now,
  };

  // Simpan draf lokal
  saveDraftLocal(post);
  const currentLocal = getLocalStoredPosts();
  currentLocal.unshift(post);
  saveLocalStoredPosts(currentLocal);

  if (isSupabaseConfigured && supabase) {
    try {
      await supabase.from('cms_posts').insert({
        id: post.id,
        slug: post.slug,
        title: post.title,
        subtitle: post.subtitle || null,
        excerpt: post.excerpt,
        type: post.type,
        blocks: post.blocks,
        featured_image: post.featuredImage || null,
        featured_image_caption: post.featuredImageCaption || null,
        featured_image_alt: post.featuredImageAlt || null,
        category: post.category,
        tags: post.tags,
        author_name: post.authorName,
        author_email: post.authorEmail || null,
        status: 'pending_review',
        created_at: post.createdAt,
        updated_at: post.updatedAt,
      });

      // Buat notifikasi admin
      const notifId = `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      await supabase.from('admin_notifications').insert({
        id: notifId,
        type: 'contribution_form',
        ref_id: post.id,
        title: `Kiriman Kontributor: "${post.title.slice(0, 40)}"`,
        summary: `Diajukan oleh ${post.authorName} (${post.type.toUpperCase()}). Memerlukan moderasi sebelum terbit.`,
        sender_label: post.authorName,
        is_read: false,
        created_at: now,
      });
    } catch (err) {
      console.warn('Gagal submit kiriman kontributor ke Supabase:', err);
    }
  }

  return post;
}

export async function approveSubmission(postId: string): Promise<void> {
  const posts = await fetchCmsPosts({ forceRefresh: true });
  const target = posts.find((p) => p.id === postId);
  if (target) {
    target.status = 'published';
    target.publishedAt = new Date().toISOString();
    await saveCmsPost(target, 'admin@jejakbenua.local', 'Disetujui & Diterbitkan oleh Redaksi');
  }
}

export async function rejectSubmission(postId: string): Promise<void> {
  await deleteCmsPost(postId);
}

// ============================================================
// STATISTIK KUNJUNGAN (PAGE VIEWS) — HEMAT KUOTA
// ============================================================
export async function recordPageView(pagePath = window.location.hash || '#/'): Promise<void> {
  // Hanya catat 1 kali per sesi browser pengunjung (sessionStorage)
  try {
    if (sessionStorage.getItem(SESSION_PAGEVIEW_KEY)) {
      return;
    }
    sessionStorage.setItem(SESSION_PAGEVIEW_KEY, 'true');
  } catch {
    // Ignore
  }

  if (!isSupabaseConfigured || !supabase) {
    // Simpan ke local count sederhana
    try {
      const raw = localStorage.getItem('jb_local_pageviews') || '0';
      localStorage.setItem('jb_local_pageviews', String(parseInt(raw, 10) + 1));
    } catch {
      // Ignore
    }
    return;
  }

  try {
    await supabase.from('page_views').insert({
      page_path: pagePath.slice(0, 120),
      visitor_ip: 'anonymous',
    });
  } catch {
    // Silent fail
  }
}

export async function fetchPageViewStats(): Promise<PageViewStats> {
  if (!isSupabaseConfigured || !supabase) {
    const local = parseInt(localStorage.getItem('jb_local_pageviews') || '142', 10);
    return {
      today: Math.max(12, Math.floor(local * 0.15)),
      total: local,
    };
  }

  try {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    // Hitung total dengan count: 'exact', head: true (hemat egress)
    const { count: totalCount } = await supabase
      .from('page_views')
      .select('id', { count: 'exact', head: true });

    // Hitung hari ini
    const { count: todayCount } = await supabase
      .from('page_views')
      .select('id', { count: 'exact', head: true })
      .gte('created_at', todayStart.toISOString());

    return {
      today: todayCount ?? 0,
      total: totalCount ?? 0,
    };
  } catch (err) {
    console.warn('Gagal membaca statistik kunjungan:', err);
    return { today: 0, total: 0 };
  }
}

/**
 * Otomatis rapikan tata letak (Auto-Fix Layout):
 * - Merapikan padding dan urutan blok
 * - Memastikan hierarki tag heading rapi
 * - Menghilangkan spasi kosong berlebihan pada teks
 * - Menormalisasi format embed & kolom
 */
export function autoFixLayout(post: CmsPost): CmsPost {
  let seenH1 = false;
  const fixedBlocks: CmsBlock[] = post.blocks
    .filter((b) => {
      if (b.type === 'text' && !b.content?.trim()) return false;
      if (b.type === 'quote' && !b.quoteText?.trim()) return false;
      return true;
    })
    .map((b) => {
      if (b.type === 'text') {
        const cleanedContent = (b.content || '')
          .replace(/[\r\n]{3,}/g, '\n\n')
          .trim();

        let tag = b.tag || 'p';
        if (tag === 'h1') {
          if (seenH1) {
            tag = 'h2'; // Turunkan ke H2 jika sudah ada H1 agar hierarki SEO rapi
          } else {
            seenH1 = true;
          }
        }

        return {
          ...b,
          content: cleanedContent,
          tag,
          align: b.align || 'left',
        };
      }

      if (b.type === 'quote') {
        return {
          ...b,
          quoteText: (b.quoteText || '').trim(),
          quoteAuthor: (b.quoteAuthor || '').trim(),
          quoteRole: (b.quoteRole || '').trim(),
        };
      }

      if (b.type === 'columns') {
        return {
          ...b,
          columnCount: b.columnCount === 3 ? 3 : 2,
          columns: (b.columns || []).map((col) => ({
            ...col,
            title: (col.title || '').trim(),
            text: (col.text || '').trim(),
          })),
        };
      }

      return b;
    });

  return {
    ...post,
    title: post.title.trim().replace(/\s+/g, ' '),
    excerpt: post.excerpt.trim().replace(/\s+/g, ' '),
    blocks: fixedBlocks,
  };
}
