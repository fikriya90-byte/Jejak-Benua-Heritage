import archivalDeskImg from '../assets/images/archival_field_desk_1798371529772.jpg';
import epigraphyStoneImg from '../assets/images/archive_epigraphy_stone_1798371530513.jpg';
import heroKaltimImg from '../assets/images/hero_kaltim_strata_1798365070176.jpg';
import industrialStructureImg from '../assets/images/industrial_heritage_structure_1798371531391.jpg';
import karstCaveImg from '../assets/images/karst_sangkulirang_1798365070063.jpg';
import kedatonArchiveImg from '../assets/images/kedaton_kutai_archive_1798365070810.jpg';
import mahakamDawnImg from '../assets/images/mahakam_corridor_dawn_1798365071232.jpg';
import masjidUlinImg from '../assets/images/masjid_ulin_samarinda_1798365070301.jpg';
import tajauJarsImg from '../assets/images/heritage_tajau_jars_1798371530923.jpg';
import { HeritageForm, HeritageRecord, NewsArticle } from '../types/strata';

export interface EditorialPlate {
  src: string;
  alt: string;
  labelId: string;
  labelEn: string;
  noteId: string;
}

export const EDITORIAL_VISUALS = {
  heroKaltim: {
    src: heroKaltimImg,
    alt: 'Lanskap karst dan sungai berkabut di Kalimantan Timur pada waktu fajar',
    labelId: 'Ilustrasi Lanskap · Kalimantan Timur',
    labelEn: 'Landscape Illustration · East Kalimantan',
    noteId: 'Ilustrasi visual representatif bentang karst dan koridor sungai Kalimantan Timur.',
  },
  karstCave: {
    src: karstCaveImg,
    alt: 'Mulut gua batu gamping yang menghadap kanopi hutan tropis Kalimantan Timur',
    labelId: 'Ilustrasi Kawasan Karst',
    labelEn: 'Karst Area Illustration',
    noteId: 'Ilustrasi visual representatif kawasan karst dan mulut gua tropis.',
  },
  kedatonArchive: {
    src: kedatonArchiveImg,
    alt: 'Serambi bangunan bersejarah berornamen kayu tepi sungai di Kalimantan Timur',
    labelId: 'Ilustrasi Bangunan Bersejarah',
    labelEn: 'Historic Building Illustration',
    noteId: 'Ilustrasi visual representatif arsitektur bersejarah tepi sungai Kalimantan Timur.',
  },
  mahakamDawn: {
    src: mahakamDawnImg,
    alt: 'Deretan tiang kayu ulin tua di tepi sungai berkabut saat pagi hari',
    labelId: 'Ilustrasi Koridor Sungai',
    labelEn: 'River Corridor Illustration',
    noteId: 'Ilustrasi visual representatif koridor sungai dan tinggalan tiang kayu ulin.',
  },
  masjidUlin: {
    src: masjidUlinImg,
    alt: 'Bangunan panggung kayu ulin beratap sirap di tepi sungai Kalimantan Timur',
    labelId: 'Ilustrasi Arsitektur Kayu Ulin',
    labelEn: 'Ironwood Architecture Illustration',
    noteId: 'Ilustrasi visual representatif konstruksi panggung kayu ulin dan atap sirap.',
  },
  tajauJars: {
    src: tajauJarsImg,
    alt: 'Deretan wadah keramik kuno tajau di ruang konservasi berdinding batu',
    labelId: 'Ilustrasi Wadah Tajau',
    labelEn: 'Tajau Vessels Illustration',
    noteId: 'Ilustrasi visual representatif koleksi wadah keramik kuno di ruang arsip.',
  },
  epigraphyStone: {
    src: epigraphyStoneImg,
    alt: 'Permukaan batu prasasti berlumut dengan pencahayaan samping rendah',
    labelId: 'Ilustrasi Epigrafi & Batu',
    labelEn: 'Epigraphy Stone Illustration',
    noteId: 'Ilustrasi visual representatif studi pencahayaan miring pada permukaan batu berukir.',
  },
  industrialStructure: {
    src: industrialStructureImg,
    alt: 'Struktur rangka besi dan beton tambang tua di antara pakis hutan tropis',
    labelId: 'Ilustrasi Struktur Industri Tua',
    labelEn: 'Industrial Structure Illustration',
    noteId: 'Ilustrasi visual representatif struktur beton dan baja era industri lama.',
  },
  archivalDesk: {
    src: archivalDeskImg,
    alt: 'Meja kerja arsiparis dengan kaca pembesar kuningan, peta kontur, dan buku catatan lapangan',
    labelId: 'Ilustrasi Meja Arsip & Kajian',
    labelEn: 'Archival Desk Illustration',
    noteId: 'Ilustrasi visual representatif ruang dokumentasi dan meja kerja arsiparis.',
  },
} satisfies Record<string, EditorialPlate>;

const HERITAGE_PLATE_BY_ID: Record<string, EditorialPlate> = {
  'jb-kukar-muara-kaman': EDITORIAL_VISUALS.epigraphyStone,
  'jb-kukar-museum-mulawarman': EDITORIAL_VISUALS.kedatonArchive,
  'jb-kukar-gunung-selendang': EDITORIAL_VISUALS.tajauJars,
  'jb-kukar-klinik-pertamina': EDITORIAL_VISUALS.industrialStructure,
  'jb-kukar-sangasanga-1947': EDITORIAL_VISUALS.masjidUlin,
  'jb-kukar-tambang-loa-kulu': EDITORIAL_VISUALS.industrialStructure,
  'jb-kukar-kutai-lama': EDITORIAL_VISUALS.mahakamDawn,
  'jb-kukar-kota-bangun': EDITORIAL_VISUALS.mahakamDawn,
  'jb-smd-koridor-mahakam': EDITORIAL_VISUALS.masjidUlin,
};

const HERITAGE_PLATE_BY_FORM: Record<HeritageForm, EditorialPlate> = {
  Benda: EDITORIAL_VISUALS.tajauJars,
  Bangunan: EDITORIAL_VISUALS.kedatonArchive,
  Struktur: EDITORIAL_VISUALS.industrialStructure,
  Situs: EDITORIAL_VISUALS.epigraphyStone,
  Kawasan: EDITORIAL_VISUALS.karstCave,
};

/** Returns an honest illustrative editorial plate matching a heritage record when no real photo is uploaded. */
export function getHeritageEditorialPlate(item: HeritageRecord): EditorialPlate {
  return HERITAGE_PLATE_BY_ID[item.id] ?? HERITAGE_PLATE_BY_FORM[item.keteranganDetail.jenisObjek] ?? EDITORIAL_VISUALS.heroKaltim;
}

/** Returns a cohesive illustrative thumbnail for each study room tool. */
export function getLabToolPlate(toolId: 'karst' | 'forensik' | 'akustik' | 'struktur' | 'epigrafi'): EditorialPlate {
  switch (toolId) {
    case 'karst':
      return EDITORIAL_VISUALS.karstCave;
    case 'forensik':
      return EDITORIAL_VISUALS.tajauJars;
    case 'akustik':
      return EDITORIAL_VISUALS.masjidUlin;
    case 'struktur':
      return EDITORIAL_VISUALS.industrialStructure;
    case 'epigrafi':
      return EDITORIAL_VISUALS.epigraphyStone;
  }
}

/** Returns a cohesive illustrative thumbnail for news/archive notes. */
export function getArticleEditorialPlate(article: NewsArticle): EditorialPlate {
  if (article.id.includes('metodologi')) return EDITORIAL_VISUALS.mahakamDawn;
  if (article.id.includes('normalisasi')) return EDITORIAL_VISUALS.tajauJars;
  if (article.id.includes('batas')) return EDITORIAL_VISUALS.archivalDesk;
  switch (article.kategori) {
    case 'Kerja Lapangan':
      return EDITORIAL_VISUALS.karstCave;
    case 'Temuan ODCB':
      return EDITORIAL_VISUALS.tajauJars;
    case 'Konservasi':
      return EDITORIAL_VISUALS.kedatonArchive;
    case 'Metodologi':
      return EDITORIAL_VISUALS.archivalDesk;
    default:
      return EDITORIAL_VISUALS.epigraphyStone;
  }
}

export const CATEGORY_SHOWCASE: {
  form: HeritageForm;
  titleId: string;
  titleEn: string;
  descId: string;
  plate: EditorialPlate;
}[] = [
  {
    form: 'Kawasan',
    titleId: 'Kawasan',
    titleEn: 'Areas',
    descId: 'Bentang karst, gua, & ruang kota bersejarah',
    plate: EDITORIAL_VISUALS.karstCave,
  },
  {
    form: 'Bangunan',
    titleId: 'Bangunan',
    titleEn: 'Buildings',
    descId: 'Arsitektur kayu ulin, serambi & museum',
    plate: EDITORIAL_VISUALS.kedatonArchive,
  },
  {
    form: 'Struktur',
    titleId: 'Struktur',
    titleEn: 'Structures',
    descId: 'Tiang dermaga, rangka baja & konstruksi lama',
    plate: EDITORIAL_VISUALS.industrialStructure,
  },
  {
    form: 'Benda',
    titleId: 'Benda',
    titleEn: 'Objects',
    descId: 'Wadah keramik tajau & artefak fisik',
    plate: EDITORIAL_VISUALS.tajauJars,
  },
  {
    form: 'Situs',
    titleId: 'Situs',
    titleEn: 'Sites',
    descId: 'Lokus arkeologi & permukaan batu prasasti',
    plate: EDITORIAL_VISUALS.epigraphyStone,
  },
];
