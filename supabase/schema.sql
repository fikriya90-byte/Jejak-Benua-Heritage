-- ============================================================================
-- JEJAK BENUA HERITAGE — SUPABASE POSTGRESQL SCHEMA & ROW LEVEL SECURITY
-- Jalankan skrip ini satu kali di Supabase Dashboard -> SQL Editor
-- ============================================================================

-- 1. TABEL ADMIN TERVERIFIKASI
CREATE TABLE IF NOT EXISTS public.admins (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username text UNIQUE,
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admins ADD COLUMN IF NOT EXISTS username text;

ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;

-- Fungsi pengecekan admin yang memverifikasi email terkonfirmasi langsung dari auth.users
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM auth.users u
    WHERE u.id = auth.uid()
      AND u.email_confirmed_at IS NOT NULL
      AND (
        lower(u.email) = 'fikriya90@gmail.com'
        OR EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = u.id)
      )
  );
$$;

DROP POLICY IF EXISTS "admins_select_self_or_admin" ON public.admins;
CREATE POLICY "admins_select_self_or_admin" ON public.admins
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "admins_write_admin_only" ON public.admins;
CREATE POLICY "admins_write_admin_only" ON public.admins
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ============================================================================
-- 2. ARSIP CAGAR BUDAYA & ODCB (PUBLIK + KOORDINAT PRIVAT ADMIN)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.public_heritages (
  id text PRIMARY KEY,
  nama text NOT NULL,
  nomor_tercatat jsonb NOT NULL DEFAULT '{}'::jsonb,
  foto_urls jsonb NOT NULL DEFAULT '[]'::jsonb,
  deskripsi text NOT NULL DEFAULT '',
  keterangan_detail jsonb NOT NULL DEFAULT '{}'::jsonb,
  sumber_dokumen text NOT NULL DEFAULT '',
  tahun_sumber integer,
  sumber_halaman text NOT NULL DEFAULT '',
  catatan_status_data text NOT NULL DEFAULT '',
  verification_status text NOT NULL DEFAULT 'input_admin',
  etika_kunjungan text NOT NULL DEFAULT '',
  lat double precision,
  lng double precision,
  map_visibility text NOT NULL DEFAULT 'terkabur_ketat'
    CHECK (map_visibility IN ('publik_presisi', 'terkabur_ketat')),
  radius_kabur_km double precision,
  maps_url text NOT NULL DEFAULT '',
  rawan_penjarahan boolean NOT NULL DEFAULT false,
  izinkan_lensa_ai boolean NOT NULL DEFAULT false,
  era_acuan_ai text NOT NULL DEFAULT '',
  prompt_atmosfer_ai text NOT NULL DEFAULT '',
  featured_home boolean NOT NULL DEFAULT false,
  owner_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  -- Cegah kebocoran koordinat presisi untuk ODCB atau situs rawan penjarahan
  CONSTRAINT chk_spatial_blurring CHECK (
    (
      map_visibility = 'publik_presisi'
      AND rawan_penjarahan = false
      AND coalesce(keterangan_detail->>'statusHukum', '') <> 'ODCB'
    )
    OR (
      lat IS NULL AND lng IS NULL AND coalesce(maps_url, '') = ''
    )
  )
);

ALTER TABLE public.public_heritages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public_heritages_read_all" ON public.public_heritages;
CREATE POLICY "public_heritages_read_all" ON public.public_heritages
  FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "public_heritages_admin_write" ON public.public_heritages;
CREATE POLICY "public_heritages_admin_write" ON public.public_heritages
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE TABLE IF NOT EXISTS public.admin_heritages_private (
  heritage_id text PRIMARY KEY REFERENCES public.public_heritages(id) ON DELETE CASCADE,
  lat double precision,
  lng double precision,
  maps_url text NOT NULL DEFAULT '',
  catatan_internal text NOT NULL DEFAULT '',
  owner_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_heritages_private ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_heritages_private_admin_only" ON public.admin_heritages_private;
CREATE POLICY "admin_heritages_private_admin_only" ON public.admin_heritages_private
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ============================================================================
-- 3. KABAR & ARTIKEL KURASI
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.articles (
  id text PRIMARY KEY,
  judul text NOT NULL,
  kategori text NOT NULL DEFAULT 'Catatan Arsip',
  ringkasan text NOT NULL DEFAULT '',
  isi text NOT NULL DEFAULT '',
  tanggal text NOT NULL DEFAULT '2026-12-27',
  kab_kota text NOT NULL DEFAULT '',
  related_heritage_id text NOT NULL DEFAULT '',
  sumber_dokumen text NOT NULL DEFAULT '',
  cover_image_url text NOT NULL DEFAULT '',
  status_publikasi text NOT NULL DEFAULT 'Publikasi'
    CHECK (status_publikasi IN ('Publikasi', 'Draf')),
  owner_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.articles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "articles_read_published_or_admin" ON public.articles;
CREATE POLICY "articles_read_published_or_admin" ON public.articles
  FOR SELECT TO anon, authenticated
  USING (status_publikasi = 'Publikasi' OR public.is_admin());

DROP POLICY IF EXISTS "articles_admin_write" ON public.articles;
CREATE POLICY "articles_admin_write" ON public.articles
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ============================================================================
-- 4. PENGATURAN TAMPILAN & CMS GLOBAL
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.site_settings (
  id text PRIMARY KEY CHECK (id = 'global'),
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "site_settings_read_all" ON public.site_settings;
CREATE POLICY "site_settings_read_all" ON public.site_settings
  FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "site_settings_admin_write" ON public.site_settings;
CREATE POLICY "site_settings_admin_write" ON public.site_settings
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ============================================================================
-- 5. RUANG KAJIAN & PRESET LENSA WAKTU
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.study_materials (
  id text PRIMARY KEY,
  kode text NOT NULL DEFAULT '',
  judul text NOT NULL,
  kategori text NOT NULL DEFAULT 'Konservasi Umum',
  ringkasan text NOT NULL DEFAULT '',
  isi text NOT NULL DEFAULT '',
  sumber text NOT NULL DEFAULT '',
  status_publikasi text NOT NULL DEFAULT 'Publikasi'
    CHECK (status_publikasi IN ('Publikasi', 'Draf')),
  urutan integer NOT NULL DEFAULT 0,
  owner_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.study_materials ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "study_materials_read_auth_or_admin" ON public.study_materials;
CREATE POLICY "study_materials_read_auth_or_admin" ON public.study_materials
  FOR SELECT TO authenticated
  USING (status_publikasi = 'Publikasi' OR public.is_admin());

DROP POLICY IF EXISTS "study_materials_admin_write" ON public.study_materials;
CREATE POLICY "study_materials_admin_write" ON public.study_materials
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE TABLE IF NOT EXISTS public.ai_presets (
  id text PRIMARY KEY,
  nama text NOT NULL,
  family text NOT NULL DEFAULT 'foto_jadul'
    CHECK (family IN ('foto_jadul', 'karikatur_editorial')),
  era_label text NOT NULL DEFAULT '',
  deskripsi text NOT NULL DEFAULT '',
  prompt_instruksi text NOT NULL DEFAULT '',
  tone_filter text NOT NULL DEFAULT 'sepia',
  aktif boolean NOT NULL DEFAULT true,
  owner_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.ai_presets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ai_presets_read_all" ON public.ai_presets;
CREATE POLICY "ai_presets_read_all" ON public.ai_presets
  FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "ai_presets_admin_write" ON public.ai_presets;
CREATE POLICY "ai_presets_admin_write" ON public.ai_presets
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ============================================================================
-- 6. PORTAL ADUAN WARGA (ANONIMITAS KETAT)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.citizen_reports (
  id text PRIMARY KEY,
  ticket_number text NOT NULL,
  kategori_aduan text NOT NULL,
  nama_objek text NOT NULL,
  kab_kota text NOT NULL,
  lokasi_umum text NOT NULL DEFAULT '',
  urgensi text NOT NULL DEFAULT 'Sedang'
    CHECK (urgensi IN ('Rendah', 'Sedang', 'Tinggi')),
  uraian text NOT NULL,
  bukti_url text NOT NULL DEFAULT '',
  is_anonim boolean NOT NULL DEFAULT false,
  pelapor_nama text NOT NULL DEFAULT '',
  pelapor_email text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'Baru'
    CHECK (status IN ('Baru', 'Ditinjau', 'Ditindaklanjuti', 'Selesai')),
  catatan_admin text NOT NULL DEFAULT '',
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_true_anonymity CHECK (
    (NOT is_anonim) OR (pelapor_nama = '' AND pelapor_email = '')
  )
);

CREATE INDEX IF NOT EXISTS idx_citizen_reports_owner ON public.citizen_reports(owner_id);
ALTER TABLE public.citizen_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "citizen_reports_select_owner_or_admin" ON public.citizen_reports;
CREATE POLICY "citizen_reports_select_owner_or_admin" ON public.citizen_reports
  FOR SELECT TO authenticated
  USING (auth.uid() = owner_id OR public.is_admin());

DROP POLICY IF EXISTS "citizen_reports_insert_own" ON public.citizen_reports;
CREATE POLICY "citizen_reports_insert_own" ON public.citizen_reports
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = owner_id
    AND status = 'Baru'
    AND catatan_admin = ''
  );

DROP POLICY IF EXISTS "citizen_reports_admin_update" ON public.citizen_reports;
CREATE POLICY "citizen_reports_admin_update" ON public.citizen_reports
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "citizen_reports_admin_delete" ON public.citizen_reports;
CREATE POLICY "citizen_reports_admin_delete" ON public.citizen_reports
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- ============================================================================
-- 7. KONTRIBUSI INFORMASI & BERKAS WORD (.DOCX)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.donations (
  id text PRIMARY KEY,
  judul_informasi text NOT NULL,
  jenis_kontribusi text NOT NULL,
  kab_kota text NOT NULL DEFAULT '',
  objek_terkait text NOT NULL DEFAULT '',
  sumber_referensi text NOT NULL DEFAULT '',
  nama_donatur text NOT NULL DEFAULT 'Kontributor',
  is_anonim boolean NOT NULL DEFAULT false,
  pesan text NOT NULL DEFAULT '',
  bukti_url text NOT NULL DEFAULT '',
  submission_mode text NOT NULL DEFAULT 'form'
    CHECK (submission_mode IN ('form', 'word')),
  word_file_name text NOT NULL DEFAULT '',
  word_file_size integer NOT NULL DEFAULT 0,
  word_file_mime text NOT NULL DEFAULT '',
  word_file_base64 text NOT NULL DEFAULT '',
  drive_sync_status text NOT NULL DEFAULT 'not_applicable'
    CHECK (drive_sync_status IN ('pending', 'synced', 'error', 'not_applicable')),
  drive_file_id text NOT NULL DEFAULT '',
  drive_file_url text NOT NULL DEFAULT '',
  email_sync_status text NOT NULL DEFAULT 'not_applicable'
    CHECK (email_sync_status IN ('pending', 'sent', 'error', 'not_applicable')),
  sync_error text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'Menunggu Verifikasi'
    CHECK (status IN ('Menunggu Verifikasi', 'Terverifikasi', 'Ditolak')),
  catatan_admin text NOT NULL DEFAULT '',
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_donations_owner ON public.donations(owner_id);
ALTER TABLE public.donations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "donations_select_owner_or_admin" ON public.donations;
CREATE POLICY "donations_select_owner_or_admin" ON public.donations
  FOR SELECT TO authenticated
  USING (auth.uid() = owner_id OR public.is_admin());

DROP POLICY IF EXISTS "donations_insert_own" ON public.donations;
CREATE POLICY "donations_insert_own" ON public.donations
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = owner_id
    AND status = 'Menunggu Verifikasi'
    AND catatan_admin = ''
  );

DROP POLICY IF EXISTS "donations_admin_update" ON public.donations;
CREATE POLICY "donations_admin_update" ON public.donations
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "donations_admin_delete" ON public.donations;
CREATE POLICY "donations_admin_delete" ON public.donations
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- ============================================================================
-- 8. NOTIFIKASI REALTIME ADMIN & INTEGRASI GOOGLE WORKSPACE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.admin_notifications (
  id text PRIMARY KEY,
  type text NOT NULL CHECK (type IN ('contribution_word', 'contribution_form', 'report_aduan')),
  ref_id text NOT NULL DEFAULT '',
  title text NOT NULL,
  summary text NOT NULL DEFAULT '',
  sender_label text NOT NULL DEFAULT 'Pengguna',
  has_attachment boolean NOT NULL DEFAULT false,
  file_name text NOT NULL DEFAULT '',
  is_read boolean NOT NULL DEFAULT false,
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_notifications_insert_own" ON public.admin_notifications;
CREATE POLICY "admin_notifications_insert_own" ON public.admin_notifications
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = owner_id AND is_read = false);

DROP POLICY IF EXISTS "admin_notifications_admin_rw" ON public.admin_notifications;
CREATE POLICY "admin_notifications_admin_rw" ON public.admin_notifications
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE TABLE IF NOT EXISTS public.admin_integrations (
  id text PRIMARY KEY CHECK (id = 'workspace'),
  drive_folder_input text NOT NULL DEFAULT '',
  drive_folder_id text NOT NULL DEFAULT '',
  admin_email text NOT NULL DEFAULT 'fikriya90@gmail.com',
  auto_sync_enabled boolean NOT NULL DEFAULT true,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_integrations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_integrations_admin_only" ON public.admin_integrations;
CREATE POLICY "admin_integrations_admin_only" ON public.admin_integrations
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ============================================================================
-- 9. STATISTIK KUNJUNGAN HALAMAN (PAGE VIEWS) — HEMAT KUOTA
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.page_views (
  id bigserial PRIMARY KEY,
  page_path text NOT NULL DEFAULT '/',
  visitor_ip text NOT NULL DEFAULT 'anonymous',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_page_views_created ON public.page_views(created_at);
ALTER TABLE public.page_views ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "page_views_insert_public" ON public.page_views;
CREATE POLICY "page_views_insert_public" ON public.page_views
  FOR INSERT TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "page_views_select_admin" ON public.page_views;
CREATE POLICY "page_views_select_admin" ON public.page_views
  FOR SELECT TO authenticated
  USING (public.is_admin());

-- Aktifkan Realtime untuk notifikasi admin & aduan
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'admin_notifications'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.admin_notifications;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'citizen_reports'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.citizen_reports;
  END IF;
END $$;

-- ============================================================================
-- 10. HYBRID VISUAL & EDITORIAL CMS (GOOGLE SITES + WORDPRESS)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.cms_posts (
  id text PRIMARY KEY,
  slug text NOT NULL,
  title text NOT NULL,
  subtitle text,
  excerpt text NOT NULL DEFAULT '',
  type text NOT NULL DEFAULT 'berita' CHECK (type IN ('berita', 'arsip', 'pengumuman')),
  blocks jsonb NOT NULL DEFAULT '[]'::jsonb,
  featured_image text,
  featured_image_caption text,
  featured_image_alt text,
  category text NOT NULL DEFAULT 'Catatan Arsip',
  tags jsonb NOT NULL DEFAULT '[]'::jsonb,
  author_name text NOT NULL DEFAULT 'Redaksi',
  author_email text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'pending_review', 'scheduled', 'published')),
  scheduled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_cms_posts_status ON public.cms_posts(status);
CREATE INDEX IF NOT EXISTS idx_cms_posts_slug ON public.cms_posts(slug);
ALTER TABLE public.cms_posts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "cms_posts_read_published_or_admin" ON public.cms_posts;
CREATE POLICY "cms_posts_read_published_or_admin" ON public.cms_posts
  FOR SELECT TO anon, authenticated
  USING (status = 'published' OR public.is_admin());

DROP POLICY IF EXISTS "cms_posts_contributor_insert" ON public.cms_posts;
CREATE POLICY "cms_posts_contributor_insert" ON public.cms_posts
  FOR INSERT TO anon, authenticated
  WITH CHECK (status = 'pending_review' OR public.is_admin());

DROP POLICY IF EXISTS "cms_posts_admin_rw" ON public.cms_posts;
CREATE POLICY "cms_posts_admin_rw" ON public.cms_posts
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE TABLE IF NOT EXISTS public.cms_post_revisions (
  id text PRIMARY KEY,
  post_id text NOT NULL REFERENCES public.cms_posts(id) ON DELETE CASCADE,
  title text NOT NULL,
  excerpt text NOT NULL DEFAULT '',
  blocks jsonb NOT NULL DEFAULT '[]'::jsonb,
  editor_email text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  note text NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_cms_post_revisions_post ON public.cms_post_revisions(post_id, created_at DESC);
ALTER TABLE public.cms_post_revisions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "cms_post_revisions_admin_only" ON public.cms_post_revisions;
CREATE POLICY "cms_post_revisions_admin_only" ON public.cms_post_revisions
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Storage bucket untuk cms-media
INSERT INTO storage.buckets (id, name, public)
VALUES ('cms-media', 'cms-media', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "cms_media_public_read" ON storage.objects;
CREATE POLICY "cms_media_public_read" ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'cms-media');

DROP POLICY IF EXISTS "cms_media_insert" ON storage.objects;
CREATE POLICY "cms_media_insert" ON storage.objects
  FOR INSERT TO anon, authenticated
  WITH CHECK (bucket_id = 'cms-media');

