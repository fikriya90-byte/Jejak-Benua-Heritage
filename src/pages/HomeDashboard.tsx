import { ArrowRight, Compass, Layers, Sparkles } from 'lucide-react';
import { DesignationBadge } from '../components/StatusPill';
import {
  CATEGORY_SHOWCASE,
  EDITORIAL_VISUALS,
  getArticleEditorialPlate,
  getHeritageEditorialPlate,
} from '../data/editorialVisuals';
import { handleImgErrorWithFallback } from '../lib/safeUrl';
import {
  HeritageForm,
  HeritageRecord,
  Language,
  NewsArticle,
  SiteSettings,
} from '../types/strata';

function getCategoryPhoto(form: HeritageForm, settings: SiteSettings, fallback: string): string {
  switch (form) {
    case 'Benda': return settings.categoryImgBenda || fallback;
    case 'Bangunan': return settings.categoryImgBangunan || fallback;
    case 'Struktur': return settings.categoryImgStruktur || fallback;
    case 'Situs': return settings.categoryImgSitus || fallback;
    case 'Kawasan': return settings.categoryImgKawasan || fallback;
  }
}

interface HomeDashboardProps {
  lang: Language;
  settings: SiteSettings;
  heritages: HeritageRecord[];
  articles: NewsArticle[];
  onNavigate: (hash: string) => void;
}

function getRecordedNumberSummary(item: HeritageRecord): string {
  const n = item.nomorTercatat;
  return n.idRegnas || n.nomorSK || n.nomorInventaris || n.nomorLainnya || '';
}

function getPrimaryPhoto(item: HeritageRecord) {
  return item.foto.find((f) => f.isPrimary) ?? item.foto[0] ?? null;
}

export function HomeDashboard({
  lang,
  settings,
  heritages,
  articles,
  onNavigate,
}: HomeDashboardProps) {
  const featured = heritages.filter((h) => h.featuredHome).slice(0, 3);
  const displayThree = featured.length > 0 ? featured : heritages.slice(0, 3);

  const latestNews = articles
    .filter((a) => a.statusPublikasi === 'Publikasi')
    .sort((a, b) => b.tanggal.localeCompare(a.tanggal))
    .slice(0, 3);

  const leadArticle = latestNews[0];
  const secondaryArticles = latestNews.slice(1);

  const heroSrc = settings.heroImageSrc || EDITORIAL_VISUALS.heroKaltim.src;
  const heroAlt =
    settings.heroImageCaption || EDITORIAL_VISUALS.heroKaltim.alt;
  const heroIsCustom = Boolean(settings.heroImageSrc);

  return (
    <div className="w-full">
      {/* 1. Full-Bleed Cinematic Editorial Hero */}
      <section className="relative overflow-hidden border-b border-[var(--border-hairline)] bg-[#141A16]">
        <img
          src={heroSrc}
          alt={heroAlt}
          referrerPolicy="no-referrer"
          onError={(e) => handleImgErrorWithFallback(e, EDITORIAL_VISUALS.heroKaltim.src)}
          className="h-[540px] w-full object-cover object-center sm:h-[580px] lg:h-[620px]"
        />
        {/* Measured contrast scrim for crisp readability across bright skies and dark forests */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#0D1310]/92 via-[#0D1310]/52 to-[#0D1310]/20"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0D1310]/80 via-[#0D1310]/35 to-transparent"
        />

        {/* Delicate antique-brass corner frame marks */}
        <div
          aria-hidden="true"
          className="pointer-events-none mx-auto hidden max-w-[1320px] md:block"
        >
          <span className="absolute left-6 top-6 h-5 w-5 border-l border-t border-[#D0AC6B]/55" />
          <span className="absolute right-6 top-6 h-5 w-5 border-r border-t border-[#D0AC6B]/55" />
          <span className="absolute bottom-6 left-6 h-5 w-5 border-b border-l border-[#D0AC6B]/55" />
          <span className="absolute bottom-6 right-6 h-5 w-5 border-b border-r border-[#D0AC6B]/55" />
        </div>

        <div className="absolute inset-0 flex items-end">
          <div className="mx-auto w-full max-w-[1320px] px-5 pb-12 pt-24 md:px-10 md:pb-16">
            <div className="max-w-3xl">
              <p className="font-mono text-[11px] tracking-[0.14em] text-[#E4CFA3]">
                {settings.heroLabel.includes('Dokumentasi Cagar Budaya')
                  ? 'Arsip Cagar Budaya · Kalimantan Timur'
                  : settings.heroLabel}
              </p>

              <h1 className="mt-4 font-serif text-[36px] font-normal leading-[1.08] tracking-[-0.025em] text-[#FAF7F0] sm:text-[48px] lg:text-[58px]">
                {settings.heroTitle}
              </h1>

              <p className="mt-5 max-w-xl text-[16px] leading-relaxed text-[#E7E2D7]">
                {settings.heroSubtitle.replace(
                  /\s*[—-]\s*berfokus awal pada koridor DAS Mahakam\.?/gi,
                  '.'
                )}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-5">
                <button
                  type="button"
                  onClick={() => onNavigate('#/indeks')}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-[2px] bg-[#FAF7F0] px-5 py-2.5 text-[14px] font-medium text-[#162922] transition-colors hover:bg-[#E7E0CE] whitespace-nowrap shrink-0"
                >
                  <span>
                    {lang === 'id'
                      ? settings.heroCtaPrimary || 'Telusuri Indeks & Peta'
                      : 'Browse Index & Map'}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('#/tentang')}
                  className="cursor-pointer border-b border-[#D0AC6B] pb-0.5 text-[14px] text-[#FAF7F0] transition-colors hover:text-[#E4CFA3] whitespace-nowrap shrink-0"
                >
                  {lang === 'id'
                    ? settings.heroCtaSecondary || 'Tentang Jejak Benua Heritage'
                    : 'About Jejak Benua Heritage'}
                </button>
              </div>
            </div>

            {heroIsCustom &&
            (settings.heroImageCaption || settings.heroImageCredit) ? (
              <div className="mt-6 flex flex-wrap gap-3 font-mono text-[11px] text-[#CFC7B7]">
                {settings.heroImageCaption && (
                  <span>{settings.heroImageCaption}</span>
                )}
                {settings.heroImageCredit && (
                  <span>· {settings.heroImageCredit}</span>
                )}
              </div>
            ) : (
              <p className="mt-6 font-mono text-[10.5px] text-[#CFC7B7]/85">
                {lang === 'id'
                  ? EDITORIAL_VISUALS.heroKaltim.noteId
                  : 'Representative landscape illustration of East Kalimantan karst and river corridors.'}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Operational & Quantitative Strip below the Hero */}
      <section className="border-b border-[var(--border-divider)] bg-[var(--bg-elevated)]">
        <div className="mx-auto grid max-w-[1320px] grid-cols-2 divide-x divide-y divide-[var(--border-divider)] sm:grid-cols-4 sm:divide-y-0">
          <div className="px-5 py-6 md:px-8">
            <div className="font-serif text-[30px] tabular-nums leading-none text-[var(--text-primary)]">
              10
            </div>
            <div className="mt-1.5 text-[12.5px] text-[var(--text-secondary)]">
              {lang === 'id'
                ? 'Kabupaten & Kota Kaltim'
                : 'East Kalimantan Regencies'}
            </div>
          </div>
          <div className="px-5 py-6 md:px-8">
            <div className="font-serif text-[30px] tabular-nums leading-none text-[var(--text-primary)]">
              {heritages.length}
            </div>
            <div className="mt-1.5 text-[12.5px] text-[var(--text-secondary)]">
              {lang === 'id' ? 'Entri Arsip Tercatat' : 'Recorded Archive Entries'}
            </div>
          </div>
          <div className="px-5 py-6 md:px-8">
            <div className="font-serif text-[30px] tabular-nums leading-none text-[var(--accent-emerald)]">
              5
            </div>
            <div className="mt-1.5 text-[12.5px] text-[var(--text-secondary)]">
              {lang === 'id'
                ? 'Kategori Cagar Budaya Fisik'
                : 'Tangible Heritage Categories'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('#/aduan')}
            className="flex cursor-pointer flex-col justify-center px-5 py-6 text-left transition-colors hover:bg-[var(--accent-emerald-soft)] md:px-8"
          >
            <div className="font-serif text-[22px] leading-none text-[var(--accent-emerald)]">
              {lang === 'id' ? 'Lapor ODCB →' : 'Report ODCB →'}
            </div>
            <div className="mt-1.5 text-[12.5px] text-[var(--text-secondary)]">
              {lang === 'id'
                ? 'Aduan publik & opsi anonim'
                : 'Public reporting & anonymous mode'}
            </div>
          </button>
        </div>
      </section>

      <div className="mx-auto max-w-[1320px] px-5 md:px-10">
        {/* 2. Pilihan Indeks (3 Entri Unggulan dengan Foto Editorial Kaya) */}
        <section className="border-b border-[var(--border-divider)] py-16 md:py-20">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[11px] tracking-[0.06em] text-[var(--accent-brass)]">
                {lang === 'id' ? settings.homeFeaturedLabel || 'Katalog Kuratorial' : 'Curated Catalogue'}
              </p>
              <h2 className="mt-1.5 font-serif text-[30px] font-normal leading-tight text-[var(--text-primary)] md:text-[36px]">
                {lang === 'id' ? settings.homeFeaturedTitle || 'Pilihan Indeks' : 'Selected Index Entries'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('#/indeks')}
              className="inline-flex cursor-pointer items-center gap-1.5 border-b border-[var(--accent-emerald)] pb-0.5 text-[14px] font-medium text-[var(--accent-emerald)] transition-opacity hover:opacity-80 whitespace-nowrap shrink-0"
            >
              <span>
                {lang === 'id'
                  ? `Lihat semua ${heritages.length} entri`
                  : `View all ${heritages.length} entries`}
              </span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-9 grid grid-cols-1 gap-7 md:grid-cols-3">
            {displayThree.map((item) => {
              const photo = getPrimaryPhoto(item);
              const plate = getHeritageEditorialPlate(item);
              const imgSrc = photo?.src || plate.src;
              const imgAlt = photo?.caption || plate.alt;
              const num = getRecordedNumberSummary(item);

              return (
                <article
                  key={item.id}
                  className="archive-card group flex flex-col overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate(`#/cagar/${encodeURIComponent(item.id)}`)
                    }
                    className="relative block aspect-[4/3] w-full cursor-pointer overflow-hidden border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] text-left"
                  >
                    <img
                      src={imgSrc}
                      alt={imgAlt}
                      referrerPolicy="no-referrer"
                      onError={(e) => handleImgErrorWithFallback(e, plate.src)}
                      className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                    />
                    {!photo && (
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent px-3.5 pb-2.5 pt-8">
                        <span className="font-mono text-[10px] text-[#EDE7DA]">
                          {lang === 'id' ? plate.labelId : plate.labelEn}
                        </span>
                      </div>
                    )}
                  </button>

                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex flex-wrap items-center gap-2 text-[12px] text-[var(--text-secondary)]">
                      <span>{item.keteranganDetail.jenisObjek}</span>
                      {num && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-[11px] tabular-nums">
                            {num}
                          </span>
                        </>
                      )}
                    </div>

                    <h3 className="mt-2 font-serif text-[22px] font-normal leading-snug text-[var(--text-primary)]">
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate(`#/cagar/${encodeURIComponent(item.id)}`)
                        }
                        className="cursor-pointer text-left transition-colors hover:text-[var(--accent-emerald)]"
                      >
                        {item.nama}
                      </button>
                    </h3>

                    <p className="mt-2 line-clamp-2 text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
                      {item.deskripsi}
                    </p>

                    <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-divider)] pt-4">
                      <span className="text-[12.5px] text-[var(--text-secondary)]">
                        {item.keteranganDetail.kabKota}
                      </span>
                      <DesignationBadge
                        status={item.keteranganDetail.statusHukum}
                      />
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* 3. Galeri Visual 5 Kategori Fisik (UU No. 11 Tahun 2010) */}
        <section className="border-b border-[var(--border-divider)] py-16 md:py-20">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[11px] tracking-[0.06em] text-[var(--accent-brass)]">
                {lang === 'id' ? settings.homeCategoriesLabel || 'UU No. 11 Tahun 2010' : 'Law No. 11 of 2010'}
              </p>
              <h2 className="mt-1.5 font-serif text-[30px] font-normal leading-tight text-[var(--text-primary)] md:text-[36px]">
                {lang === 'id'
                  ? settings.homeCategoriesTitle || 'Jelajahi Berdasarkan Kategori Fisik'
                  : 'Explore by Tangible Category'}
              </h2>
            </div>
            <p className="max-w-sm text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
              {lang === 'id'
                ? settings.homeCategoriesDesc ||
                  'Seluruh arsip dibatasi pada warisan budaya berwujud fisik dan spasial di Kalimantan Timur.'
                : 'Archive scope covers strictly tangible physical and spatial heritage in East Kalimantan.'}
            </p>
          </div>

          {/* Asymmetric editorial photo mosaic */}
          <div className="mt-9 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6">
            {CATEGORY_SHOWCASE.map((cat, idx) => {
              const spanClass =
                idx < 2 ? 'lg:col-span-3 aspect-[16/10]' : 'lg:col-span-2 aspect-[4/3]';
              return (
                <button
                  key={cat.form}
                  type="button"
                  onClick={() =>
                    onNavigate(`#/indeks?bentuk=${encodeURIComponent(cat.form)}`)
                  }
                  className={`group relative cursor-pointer overflow-hidden border border-[var(--border-hairline)] bg-[#141A16] text-left ${spanClass}`}
                >
                  <img
                    src={getCategoryPhoto(cat.form, settings, cat.plate.src)}
                    alt={cat.plate.alt}
                    referrerPolicy="no-referrer"
                    onError={(e) => handleImgErrorWithFallback(e, cat.plate.src)}
                    className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.05]"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent transition-opacity duration-300 group-hover:from-black/90"
                  />
                  <div className="absolute inset-x-0 bottom-0 p-5">
                    <div className="flex items-end justify-between gap-3">
                      <div>
                        <h3 className="font-serif text-[26px] font-normal leading-none text-[#FAF7F0]">
                          {lang === 'id' ? cat.titleId : cat.titleEn}
                        </h3>
                        <p className="mt-1.5 text-[13px] text-[#E2DDD0]">
                          {cat.descId}
                        </p>
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 text-[#E4CFA3] transition-transform duration-200 group-hover:translate-x-1" />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
          <p className="mt-3 font-mono text-[10.5px] text-[var(--text-secondary)]">
            {lang === 'id'
              ? 'Foto kategori merupakan ilustrasi visual representatif untuk pengenalan tipologi cagar budaya Kalimantan Timur.'
              : 'Category photographs are representative editorial illustrations of East Kalimantan heritage typologies.'}
          </p>
        </section>

        {/* 4. Diptych Visual: Ruang Kajian & Lensa Waktu */}
        {(settings.enableLabTab || settings.enableAiLensTab) && (
          <section className="border-b border-[var(--border-divider)] py-16 md:py-20">
            <div
              className={`grid grid-cols-1 gap-7 lg:items-stretch ${
                settings.enableLabTab && settings.enableAiLensTab
                  ? 'lg:grid-cols-2'
                  : 'lg:grid-cols-1'
              }`}
            >
              {settings.enableLabTab && (
                <article className="archive-card group flex flex-col overflow-hidden">
                  <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                    <img
                      src={settings.bannerLabUrl || EDITORIAL_VISUALS.epigraphyStone.src}
                      alt={EDITORIAL_VISUALS.epigraphyStone.alt}
                      referrerPolicy="no-referrer"
                      onError={(e) => handleImgErrorWithFallback(e, EDITORIAL_VISUALS.epigraphyStone.src)}
                      className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent"
                    />
                    <span className="absolute bottom-3 left-4 font-mono text-[10.5px] text-[#F1ECE1]">
                      {lang === 'id' ? '01 · Lima Perangkat Simulasi' : '01 · Five Study Tools'}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col p-6">
                    <div className="flex items-center gap-2 text-[var(--accent-emerald)]">
                      <Layers className="h-4 w-4" />
                      <span className="font-mono text-[11px] tracking-[0.06em]">
                        {lang === 'id' ? 'Khusus Anggota Masuk' : 'Member Access'}
                      </span>
                    </div>
                    <h2 className="mt-2 font-serif text-[28px] font-normal leading-tight text-[var(--text-primary)]">
                      {lang === 'id' ? settings.homeLabTitle || 'Ruang Kajian Material' : 'Material Study Room'}
                    </h2>
                    <p className="mt-2.5 text-[14.5px] leading-relaxed text-[var(--text-secondary)]">
                      {lang === 'id'
                        ? settings.homeLabDesc ||
                          'Lima perangkat interaktif untuk mempelajari pelapukan karst, pengaburan spasial ODCB, resonansi kayu ulin, struktur sambungan, dan pembacaan permukaan batu.'
                        : 'Five interactive tools for karst weathering, ODCB spatial protection, ulin acoustics, timber joinery, and raking-light stone inspection.'}
                    </p>
                    <div className="mt-auto pt-5">
                      <button
                        type="button"
                        onClick={() => onNavigate('#/ruang-kajian')}
                        className="inline-flex cursor-pointer items-center gap-2 rounded-[2px] border border-[var(--accent-emerald)] px-4 py-2 text-[13.5px] font-medium text-[var(--accent-emerald)] transition-colors hover:bg-[var(--accent-emerald)] hover:text-white"
                      >
                        <span>
                          {lang === 'id' ? 'Buka Ruang Kajian' : 'Open Study Room'}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              )}

              {settings.enableAiLensTab && (
                <article className="archive-card group flex flex-col overflow-hidden">
                  <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                    <img
                      src={settings.bannerAiLensUrl || EDITORIAL_VISUALS.archivalDesk.src}
                      alt={EDITORIAL_VISUALS.archivalDesk.alt}
                      referrerPolicy="no-referrer"
                      onError={(e) => handleImgErrorWithFallback(e, EDITORIAL_VISUALS.archivalDesk.src)}
                      className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent"
                    />
                    <span className="absolute bottom-3 left-4 font-mono text-[10.5px] text-[#F1ECE1]">
                      {lang === 'id'
                        ? '02 · Studio Kartu Arsip'
                        : '02 · Archival Postcard Studio'}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col p-6">
                    <div className="flex items-center gap-2 text-[var(--accent-brass)]">
                      <Sparkles className="h-4 w-4" />
                      <span className="font-mono text-[11px] tracking-[0.06em]">
                        {lang === 'id' ? 'Terbuka Untuk Umum' : 'Open Studio'}
                      </span>
                    </div>
                    <h2 className="mt-2 font-serif text-[28px] font-normal leading-tight text-[var(--text-primary)]">
                      {lang === 'id' ? settings.homeLensTitle || 'Lensa Waktu' : 'Time Lens'}
                    </h2>
                    <p className="mt-2.5 text-[14.5px] leading-relaxed text-[var(--text-secondary)]">
                      {lang === 'id'
                        ? settings.homeLensDesc ||
                          'Studio visual untuk mengolah dokumentasi foto bergaya sepia, monokrom, atau etsa editorial dengan keterangan watermark arsip yang jujur.'
                        : 'Visual studio for crafting sepia, monochrome, and editorial etching heritage postcards with clear provenance watermarks.'}
                    </p>
                    <div className="mt-auto pt-5">
                      <button
                        type="button"
                        onClick={() => onNavigate('#/lensa-waktu')}
                        className="inline-flex cursor-pointer items-center gap-2 rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2 text-[13.5px] font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-brass)] hover:text-[var(--accent-brass)]"
                      >
                        <span>
                          {lang === 'id' ? 'Buka Lensa Waktu' : 'Open Time Lens'}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              )}
            </div>
          </section>
        )}

        {/* 5. Kabar & Catatan Arsip — Broadsheet Front-Page 2-Tier */}
        <section className="border-b border-[var(--border-divider)] py-16 md:py-20">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[11px] tracking-[0.06em] text-[var(--accent-brass)]">
                {lang === 'id' ? settings.homeNewsLabel || 'Jurnal Publikasi' : 'Archive Journal'}
              </p>
              <h2 className="mt-1.5 font-serif text-[30px] font-normal text-[var(--text-primary)] md:text-[36px]">
                {lang === 'id'
                  ? settings.homeNewsTitle || 'Kabar & Catatan Arsip'
                  : 'Notes & Archive Updates'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('#/kabar')}
              className="cursor-pointer border-b border-[var(--accent-emerald)] pb-0.5 font-mono text-[12px] text-[var(--accent-emerald)] hover:opacity-80"
            >
              {lang === 'id' ? 'Semua catatan →' : 'All notes →'}
            </button>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch">
            {leadArticle && (
              <article className="archive-card group flex flex-col overflow-hidden lg:col-span-7">
                <button
                  type="button"
                  onClick={() =>
                    onNavigate(
                      `#/kabar/${encodeURIComponent(leadArticle.id)}`
                    )
                  }
                  className="block aspect-[16/9] w-full cursor-pointer overflow-hidden border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]"
                >
                  <img
                    src={leadArticle.coverImageUrl || getArticleEditorialPlate(leadArticle).src}
                    alt={leadArticle.coverImageUrl ? leadArticle.judul : getArticleEditorialPlate(leadArticle).alt}
                    referrerPolicy="no-referrer"
                    onError={(e) => handleImgErrorWithFallback(e, getArticleEditorialPlate(leadArticle).src)}
                    className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  />
                </button>
                <div className="flex flex-1 flex-col p-6">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[11.5px] tabular-nums text-[var(--text-secondary)]">
                    <span>{leadArticle.tanggal}</span>
                    <span aria-hidden="true">·</span>
                    <span>{leadArticle.kategori}</span>
                    {leadArticle.kabKota && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{leadArticle.kabKota}</span>
                      </>
                    )}
                  </div>
                  <h3 className="mt-2 font-serif text-[26px] font-normal leading-snug text-[var(--text-primary)]">
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate(
                          `#/kabar/${encodeURIComponent(leadArticle.id)}`
                        )
                      }
                      className="cursor-pointer text-left hover:text-[var(--accent-emerald)]"
                    >
                      {leadArticle.judul}
                    </button>
                  </h3>
                  <p className="mt-2.5 text-[14.5px] leading-relaxed text-[var(--text-secondary)]">
                    {leadArticle.ringkasan}
                  </p>
                </div>
              </article>
            )}

            <div className="flex flex-col divide-y divide-[var(--border-divider)] border-y border-[var(--border-divider)] lg:col-span-5">
              {secondaryArticles.map((article) => {
                const plate = getArticleEditorialPlate(article);
                return (
                  <button
                    key={article.id}
                    type="button"
                    onClick={() =>
                      onNavigate(`#/kabar/${encodeURIComponent(article.id)}`)
                    }
                    className="group flex flex-1 cursor-pointer gap-4 py-5 text-left transition-colors hover:bg-[var(--bg-surface)]/50"
                  >
                    <div className="h-24 w-28 shrink-0 overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-surface)] sm:h-28 sm:w-32">
                      <img
                        src={article.coverImageUrl || plate.src}
                        alt={article.coverImageUrl ? article.judul : plate.alt}
                        referrerPolicy="no-referrer"
                        onError={(e) => handleImgErrorWithFallback(e, plate.src)}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    </div>
                    <div className="flex flex-col justify-center">
                      <div className="font-mono text-[11px] tabular-nums text-[var(--text-secondary)]">
                        {article.tanggal} · {article.kategori}
                      </div>
                      <h3 className="mt-1.5 font-serif text-[20px] font-normal leading-snug text-[var(--text-primary)] group-hover:text-[var(--accent-emerald)]">
                        {article.judul}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                        {article.ringkasan}
                      </p>
                    </div>
                  </button>
                );
              })}

              {/* Visual Quick-Access Callout to Google Maps & Support */}
              {settings.enableDonationTab && (
                <div className="flex items-center justify-between gap-4 py-5">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--accent-emerald)]">
                      <Compass className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="font-serif text-[18px] leading-tight text-[var(--text-primary)]">
                        {lang === 'id'
                          ? settings.homeSupportTitle || 'Kontribusi Informasi & Catatan'
                          : 'Contribute Info & Notes'}
                      </div>
                      <div className="text-[12.5px] text-[var(--text-secondary)]">
                        {lang === 'id'
                          ? settings.homeSupportDesc || 'Bagikan kabar terbaru situs, catatan sejarah, atau dokumentasi arsip.'
                          : 'Share field updates, archival photos, or local history notes.'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('#/kontribusi')}
                    className="cursor-pointer border-b border-[var(--accent-brass)] pb-0.5 text-[13px] font-medium text-[var(--accent-brass)] whitespace-nowrap shrink-0 hover:opacity-80"
                  >
                    {lang === 'id' ? 'Kirim Info →' : 'Contribute →'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 6. Calm Closing Visual Banner */}
        <section className="py-14 md:py-20">
          <div className="relative overflow-hidden border border-[var(--border-hairline)] bg-[#151C18]">
            <img
              src={settings.bannerClosingUrl || EDITORIAL_VISUALS.mahakamDawn.src}
              alt={EDITORIAL_VISUALS.mahakamDawn.alt}
              referrerPolicy="no-referrer"
              onError={(e) => handleImgErrorWithFallback(e, EDITORIAL_VISUALS.mahakamDawn.src)}
              className="h-[260px] w-full object-cover object-center sm:h-[290px]"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-r from-[#0F1613]/92 via-[#0F1613]/72 to-[#0F1613]/35"
            />
            <div className="absolute inset-0 flex items-center">
              <div className="max-w-2xl px-7 md:px-12">
                <p className="font-mono text-[11px] tracking-[0.08em] text-[#E4CFA3]">
                  {lang === 'id' ? settings.closingBannerLabel || 'Partisipasi Warga' : 'Civic Participation'}
                </p>
                <h2 className="mt-2 font-serif text-[28px] font-normal leading-tight text-[#FAF7F0] sm:text-[34px]">
                  {lang === 'id'
                    ? settings.closingBannerTitle ||
                      'Menemukan objek bersejarah atau kerusakan fisik di Kalimantan Timur?'
                    : 'Found a historic object or physical damage in East Kalimantan?'}
                </h2>
                <p className="mt-2.5 text-[14.5px] leading-relaxed text-[#E2DDD0]">
                  {lang === 'id'
                    ? settings.closingBannerDesc ||
                      'Kirimkan laporan resmi lengkap dengan nomor tiket pelacakan. Identitas dapat dirahasiakan melalui mode anonim.'
                    : 'Submit a structured report with ticket tracking. Anonymous submission is fully supported.'}
                </p>
                <div className="mt-6 flex flex-wrap gap-4">
                  <button
                    type="button"
                    onClick={() => onNavigate('#/aduan')}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-[2px] bg-[#FAF7F0] px-4 py-2 text-[13.5px] font-medium text-[#162922] hover:bg-[#E7E0CE]"
                  >
                    <span>
                      {lang === 'id' ? 'Buka Portal Aduan' : 'Open Report Portal'}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                  {settings.enableDonationTab && (
                    <button
                      type="button"
                      onClick={() => onNavigate('#/kontribusi')}
                      className="cursor-pointer border border-[#D0AC6B]/70 px-4 py-2 text-[13.5px] font-medium text-[#FAF7F0] hover:bg-[#D0AC6B]/20"
                    >
                      {lang === 'id' ? 'Kontribusi Informasi' : 'Contribute Info'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

