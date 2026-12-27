import { EpiAnnotation, LocusMeta, RiverLayerNote } from '../types/heritage';

export const EPIGRAPHY_LOCUS: LocusMeta = {
  lokusIlustratif: true,
  namaTipologi: {
    id: 'Lempeng Batu Uji Konseptual & Stratigrafi Koridor Sungai',
    en: 'Conceptual Test Stone Slab & River Corridor Stratigraphy',
  },
  wilayahUmum: 'Tipologi epigrafi batu dan koridor tepian sungai Kalimantan Timur (Prosedural)',
  kategori: ['Benda', 'Struktur', 'Kawasan'],
  catatanRegistri: {
    id: 'Lempeng batu dibuat secara prosedural dengan guratan geometris non-historis. Bukan reproduksi prasasti resmi tertentu dan tidak memakai rekonstruksi AI pada area aus.',
    en: 'The stone slab is procedurally generated with non-historic geometric test marks. It is not an official inscription reproduction and uses zero AI fill on eroded areas.',
  },
  statusVerifikasi: 'simulasi_edukatif',
};

export const EPI_ANNOTATIONS: EpiAnnotation[] = [
  {
    id: 'ann-erosion',
    kind: 'erosi_alami',
    label: { id: 'Erosi Pori Alami', en: 'Natural Pitting Erosion' },
    description: {
      id: 'Cekungan membulat bertahap akibat pelapukan hujan/angin jangka panjang; tepi terasa tumpul saat dibaca dengan raking light.',
      en: 'Rounded gradual depressions from long-term weathering; edges appear soft under raking light.',
    },
    x: 0.14,
    y: 0.2,
    w: 0.2,
    h: 0.24,
    statusVerifikasi: 'simulasi_edukatif',
  },
  {
    id: 'ann-vandal',
    kind: 'vandalisme',
    label: { id: 'Goresan Tajam Baru (Simulasi Vandalisme)', en: 'Sharp Recent Scratch (Simulated Vandalism)' },
    description: {
      id: 'Garis bersudut lancip dan kontras tinggi yang memotong pola guratan uji; ciri umum gesekan benda keras modern.',
      en: 'Crisp high-contrast V-cut crossing earlier marks; characteristic of modern hard-tool scratching.',
    },
    x: 0.62,
    y: 0.16,
    w: 0.22,
    h: 0.19,
    statusVerifikasi: 'simulasi_edukatif',
  },
  {
    id: 'ann-crack',
    kind: 'retak_struktur',
    label: { id: 'Retak Vertikal Struktural', en: 'Vertical Structural Crack' },
    description: {
      id: 'Belahan memanjang dari tepi atas menuju tengah lempeng yang wajib dipantau pelebarannya tanpa pengisian semen keras.',
      en: 'Elongated fissure extending downward from the rim; track opening width without injecting rigid cement.',
    },
    x: 0.45,
    y: 0.08,
    w: 0.08,
    h: 0.78,
    statusVerifikasi: 'simulasi_edukatif',
  },
  {
    id: 'ann-missing',
    kind: 'area_aus_tidak_direkonstruksi',
    label: { id: 'AREA AUS — TIDAK DIREKONSTRUKSI AI', en: 'ERODED AREA — NOT AI-RECONSTRUCTED' },
    description: {
      id: 'Bagian hilang atau terlalu aus untuk dibaca secara objektif. Dibiarkan kosong berbatas tegas agar data primer tidak tercemar dugaan sintetis.',
      en: 'Lost or overly eroded surface beyond objective reading. Left explicitly blank so primary evidence is never polluted by synthetic guesswork.',
    },
    x: 0.6,
    y: 0.52,
    w: 0.29,
    h: 0.3,
    statusVerifikasi: 'simulasi_edukatif',
  },
];

export const RIVER_STRATIGRAPHY_NOTES: RiverLayerNote[] = [
  {
    id: 'river-sediment',
    label: { id: 'Pergeseran Sempadan & Sedimentasi', en: 'Bank Migration & Sedimentation' },
    detail: {
      id: 'Lapisan masa lampau (ilustratif) memperlihatkan kelokan lebih lebar dan dataran luap alami sebelum pengerasan tebing modern.',
      en: 'Illustrative historical overlay shows wider bends and natural flood margins prior to modern bank hardening.',
    },
    statusVerifikasi: 'simulasi_edukatif',
  },
  {
    id: 'river-pier',
    label: { id: 'Jejak Titik Tambat & Dermaga Lama', en: 'Historic Mooring & Pier Zone' },
    detail: {
      id: 'Titik dermaga skematis dapat bergeser beberapa puluh meter dari tepi air hari ini akibat timbunan atau erosi musiman.',
      en: 'Schematic pier zones can sit tens of meters from today’s waterline due to fill or seasonal erosion.',
    },
    statusVerifikasi: 'simulasi_edukatif',
  },
  {
    id: 'river-buffer',
    label: { id: 'Penyempitan Ruang Penyangga', en: 'Buffer Zone Compression' },
    detail: {
      id: 'Perubahan jalan dan bangunan tepi sungai mempersempit koridor drainase serta meningkatkan getaran lalu lintas terhadap struktur tua.',
      en: 'Modern roads and embankment fill narrow drainage margins and heighten traffic vibration near older structures.',
    },
    statusVerifikasi: 'simulasi_edukatif',
  },
];
