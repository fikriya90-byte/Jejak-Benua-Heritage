import { ArrowRight, BookOpen, Camera, Compass, HeartHandshake, Layers, ShieldAlert } from 'lucide-react';
import { CATEGORY_SHOWCASE, EDITORIAL_VISUALS } from '../data/editorialVisuals';
import { handleImgErrorWithFallback } from '../lib/safeUrl';
import { HeritageForm, Language, SiteSettings } from '../types/strata';

function getCategoryPhoto(form: HeritageForm, settings: SiteSettings | undefined, fallback: string): string {
  if (!settings) return fallback;
  switch (form) {
    case 'Benda': return settings.categoryImgBenda || fallback;
    case 'Bangunan': return settings.categoryImgBangunan || fallback;
    case 'Struktur': return settings.categoryImgStruktur || fallback;
    case 'Situs': return settings.categoryImgSitus || fallback;
    case 'Kawasan': return settings.categoryImgKawasan || fallback;
  }
}

interface AboutPageProps {
  lang: Language;
  settings?: SiteSettings;
  onNavigate: (hash: string) => void;
}

export function AboutPage({ lang, settings, onNavigate }: AboutPageProps) {
  const rawFeatures =
    lang === 'id'
      ? [
          {
            icon: Compass,
            title: 'Indeks & Peta Google Maps',
            desc: 'Telusuri arsip dalam bentuk tabel, grid foto, peta pin berlapis, serta navigasi langsung ke Google Maps untuk situs publik.',
            hash: '#/indeks',
          },
          {
            icon: BookOpen,
            title: 'Kabar & Catatan',
            desc: 'Publikasi pembaruan inventaris, liputan lapangan, dan catatan kuratorial terbaru seputar cagar budaya Kalimantan Timur.',
            hash: '#/kabar',
          },
          {
            icon: Layers,
            title: 'Ruang Kajian',
            desc: 'Perangkat referensi material, perbandingan tipologi bangunan, dan materi tambahan dari pengelola (wajib masuk akun).',
            hash: '#/ruang-kajian',
          },
          {
            icon: Camera,
            title: 'Lensa Waktu',
            desc: 'Studio visual untuk membandingkan foto dokumentasi dan menyusun kartu arsip bergaya editorial siap bagikan.',
            hash: '#/lensa-waktu',
          },
        ]
      : [
          {
            icon: Compass,
            title: 'Index & Google Maps',
            desc: 'Browse records by table, photo grid, layered pin map, and direct Google Maps links for public sites.',
            hash: '#/indeks',
          },
          {
            icon: BookOpen,
            title: 'News & Field Notes',
            desc: 'Inventory updates, field notes, and curatorial publications covering East Kalimantan heritage.',
            hash: '#/kabar',
          },
          {
            icon: Layers,
            title: 'Study Room',
            desc: 'Reference tools for physical materials, structural typology, and curated study guides (login required).',
            hash: '#/ruang-kajian',
          },
          {
            icon: Camera,
            title: 'Time Lens',
            desc: 'Visual studio for comparing documentary photographs and preparing shareable archival cards.',
            hash: '#/lensa-waktu',
          },
        ];

  const features = rawFeatures.filter((f) => {
    if (f.hash === '#/ruang-kajian' && settings?.enableLabTab === false) return false;
    if (f.hash === '#/lensa-waktu' && settings?.enableAiLensTab === false) return false;
    return true;
  });

  return (
    <div className="mx-auto max-w-[1100px] px-5 py-10 md:px-10 md:py-14">
      <div className="relative overflow-hidden border border-[var(--border-hairline)] bg-[#141A16]">
        <img
          src={settings?.bannerAboutUrl || EDITORIAL_VISUALS.archivalDesk.src}
          alt={EDITORIAL_VISUALS.archivalDesk.alt}
          referrerPolicy="no-referrer"
          onError={(e) => handleImgErrorWithFallback(e, EDITORIAL_VISUALS.archivalDesk.src)}
          className="h-[300px] w-full object-cover object-center sm:h-[340px]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#0D1310]/92 via-[#0D1310]/60 to-[#0D1310]/25"
        />
        <div className="absolute inset-0 flex items-end">
          <div className="max-w-3xl p-7 md:p-10">
            <p className="font-mono text-[11px] tracking-[0.1em] text-[#E4CFA3]">
              {lang === 'id'
                ? settings?.aboutPageLabel || 'Arsip Cagar Budaya · Kalimantan Timur'
                : 'Cultural Heritage Archive · East Kalimantan'}
            </p>
            <h1 className="mt-2 font-serif text-[32px] font-normal leading-[1.12] text-[#FAF7F0] md:text-[44px]">
              {lang === 'id'
                ? settings?.aboutPageTitle || 'Tentang Jejak Benua Heritage'
                : 'About Jejak Benua Heritage'}
            </h1>
            <p className="mt-3 max-w-[65ch] text-[15px] leading-relaxed text-[#E4DFD4]">
              {lang === 'id'
                ? settings?.aboutPageLead ||
                  'Platform arsip digital dan peta interaktif yang mendokumentasikan cagar budaya berwujud di Provinsi Kalimantan Timur. Situs ini hadir sebagai katalog publik bernuansa editorial klasik yang cepat, mudah diakses, serta terhubung dengan layanan Aduan, Donasi, dan Ruang Kajian.'
                : 'A digital archive and interactive map documenting tangible cultural heritage across East Kalimantan Province.'}
            </p>
          </div>
        </div>
      </div>

      {/* 1. Tujuan & Cakupan */}
      <section className="border-b border-[var(--border-divider)] py-9">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          <div className="md:col-span-5">
            <h2 className="font-serif text-[25px] font-normal text-[var(--text-primary)]">
              {lang === 'id'
                ? settings?.aboutPurposeTitle || 'Apa Fungsi Website Ini?'
                : 'What This Website Does'}
            </h2>
          </div>
          <div className="space-y-3 whitespace-pre-line text-[15px] leading-relaxed text-[var(--text-primary)] md:col-span-7">
            <p>
              {lang === 'id'
                ? settings?.aboutPurposeP1 ||
                  'Menyediakan satu pintu indeks cagar budaya dari seluruh 10 kabupaten dan kota resmi di Provinsi Kalimantan Timur — Kota Samarinda, Balikpapan, Bontang, Kutai Kartanegara, Kutai Timur, Kutai Barat, Berau, Paser, Penajam Paser Utara, dan Mahakam Ulu.'
                : 'Provides a unified heritage index spanning all 10 official regencies and cities in East Kalimantan Province.'}
            </p>
            <p className="text-[var(--text-secondary)]">
              {lang === 'id'
                ? settings?.aboutPurposeP2 ||
                  'Mengacu pada UU No. 11 Tahun 2010, pendataan berfokus pada lima kategori warisan fisik dan spasial: Benda, Bangunan, Struktur, Situs, dan Kawasan, serta pencatatan Objek Diduga Cagar Budaya (ODCB).'
                : 'Following Law No. 11 of 2010, records focus strictly on the five tangible categories plus suspected heritage (ODCB).'}
            </p>
          </div>
        </div>

        <div className="mt-7 grid grid-cols-2 gap-3.5 sm:grid-cols-5">
          {CATEGORY_SHOWCASE.map((cat) => (
            <button
              key={cat.form}
              type="button"
              onClick={() => onNavigate(`#/indeks?bentuk=${encodeURIComponent(cat.form)}`)}
              className="group relative aspect-[4/5] cursor-pointer overflow-hidden border border-[var(--border-hairline)] bg-[#141A16] text-left"
            >
              <img
                src={getCategoryPhoto(cat.form, settings, cat.plate.src)}
                alt={cat.plate.alt}
                referrerPolicy="no-referrer"
                onError={(e) => handleImgErrorWithFallback(e, cat.plate.src)}
                className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.06]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent"
              />
              <div className="absolute inset-x-0 bottom-0 p-3.5">
                <div className="font-mono text-[9.5px] tracking-[0.06em] text-[#E4CFA3]">
                  Kategori
                </div>
                <div className="mt-0.5 font-serif text-[19px] leading-tight text-[#FAF7F0]">
                  {lang === 'id' ? cat.titleId : cat.titleEn}
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 2. Fitur Utama */}
      <section className="border-b border-[var(--border-divider)] py-9">
        <h2 className="font-serif text-[25px] font-normal text-[var(--text-primary)]">
          {lang === 'id'
            ? settings?.aboutFeaturesTitle || 'Fitur Utama Platform'
            : 'Key Platform Features'}
        </h2>
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {features.map((feat) => {
            const Icon = feat.icon;
            return (
              <button
                key={feat.title}
                type="button"
                onClick={() => onNavigate(feat.hash)}
                className="archive-card group cursor-pointer p-5 text-left"
              >
                <div className="flex items-center gap-2.5 text-[var(--accent-emerald)]">
                  <Icon className="h-4 w-4 shrink-0" />
                  <h3 className="font-serif text-[20px] font-normal text-[var(--text-primary)] group-hover:text-[var(--accent-emerald)]">
                    {feat.title}
                  </h3>
                </div>
                <p className="mt-2 text-[14px] leading-relaxed text-[var(--text-secondary)]">
                  {feat.desc}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Partisipasi Publik: Aduan & Kontribusi Informasi */}
      <section className="py-9">
        <h2 className="font-serif text-[25px] font-normal text-[var(--text-primary)]">
          {lang === 'id'
            ? settings?.aboutParticipationTitle || 'Partisipasi & Kontribusi Pengetahuan'
            : 'Public Participation & Knowledge Contribution'}
        </h2>
        <div
          className={`mt-5 grid grid-cols-1 gap-4 ${
            settings?.enableDonationTab === false ? 'sm:grid-cols-1' : 'sm:grid-cols-2'
          }`}
        >
          <div className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-6">
            <div className="flex items-center gap-2 text-[var(--accent-terracotta)]">
              <ShieldAlert className="h-4 w-4" />
              <h3 className="font-serif text-[21px] text-[var(--text-primary)]">
                {settings?.aboutAduanCardTitle || 'Layanan Aduan & ODCB'}
              </h3>
            </div>
            <p className="mt-2 text-[14px] leading-relaxed text-[var(--text-secondary)]">
              {settings?.aboutAduanCardDesc ||
                'Laporkan temuan diduga cagar budaya, kerusakan fisik, atau koreksi data secara profesional. Tersedia nomor tiket pelacakan dan opsi kirim sebagai Anonim.'}
            </p>
            <button
              type="button"
              onClick={() => onNavigate('#/aduan')}
              className="mt-4 inline-flex cursor-pointer items-center gap-1.5 border-b border-[var(--accent-emerald)] pb-0.5 text-[13.5px] font-medium text-[var(--accent-emerald)]"
            >
              <span>Buka Portal Aduan</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {settings?.enableDonationTab !== false && (
            <div className="rounded-[3px] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-6">
              <div className="flex items-center gap-2 text-[var(--accent-brass)]">
                <HeartHandshake className="h-4 w-4" />
                <h3 className="font-serif text-[21px] text-[var(--text-primary)]">
                  {settings?.aboutDonasiCardTitle || 'Kontribusi Informasi & Catatan'}
                </h3>
              </div>
              <p className="mt-2 text-[14px] leading-relaxed text-[var(--text-secondary)]">
                {settings?.aboutDonasiCardDesc ||
                  'Bagikan informasi terbaru mengenai kondisi situs, catatan sejarah lisan, foto arsip lama, maupun referensi pustaka untuk memperkaya arsip Kalimantan Timur.'}
              </p>
              <button
                type="button"
                onClick={() => onNavigate('#/kontribusi')}
                className="mt-4 inline-flex cursor-pointer items-center gap-1.5 border-b border-[var(--accent-emerald)] pb-0.5 text-[13.5px] font-medium text-[var(--accent-emerald)]"
              >
                <span>Kirim Informasi &amp; Catatan</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
