import { GlossaryEntry } from '../types/heritage';

export const GLOSSARY: Record<string, GlossaryEntry> = {
  'Cagar Budaya': {
    term: 'Cagar Budaya',
    shortDef: {
      id: 'Warisan budaya bersifat kebendaan berupa Benda, Bangunan, Struktur, Situs, dan Kawasan di darat dan/atau di air yang perlu dilestarikan.',
      en: 'Tangible cultural heritage consisting of Objects, Buildings, Structures, Sites, and Areas on land and/or in water requiring preservation.',
    },
    legalOrScienceNote: {
      id: 'Definisi berdasarkan UU No. 11 Tahun 2010 tentang Cagar Budaya.',
      en: 'Defined under Indonesian Law No. 11 of 2010 on Cultural Heritage.',
    },
  },
  ODCB: {
    term: 'ODCB',
    shortDef: {
      id: 'Objek Diduga Cagar Budaya — temuan fisik atau lokasi yang diduga memenuhi kriteria cagar budaya namun belum ditetapkan secara resmi.',
      en: 'Suspected Cultural Heritage Object — a physical find or location thought to meet heritage criteria but not yet formally designated.',
    },
    legalOrScienceNote: {
      id: 'Diperlakukan setara dengan Cagar Budaya selama masa perlindungan sementara hingga hasil kajian tim ahli resmi.',
      en: 'Treated with interim protection comparable to designated heritage until official expert assessment concludes.',
    },
  },
  'in-situ': {
    term: 'in-situ',
    shortDef: {
      id: 'Keberadaan objek arkeologi tepat pada posisi asli ditemukannya di dalam tanah, dinding, atau bentang alam.',
      en: 'The state of an archaeological object remaining in its exact original place of deposition within soil, wall, or landscape.',
    },
    legalOrScienceNote: {
      id: 'Memindahkan benda dari posisi in-situ menghilangkan konteks lapisan tanah dan hubungan spasial antar temuan.',
      en: 'Removing an object from its in-situ position destroys stratigraphic context and spatial relationships among finds.',
    },
  },
  'kayu ulin': {
    term: 'kayu ulin',
    shortDef: {
      id: 'Kayu besi Kalimantan (Eusideroxylon zwageri) berkerapatan tinggi yang tahan air pasang-surut dan pelapukan biologis.',
      en: 'Bornean ironwood (Eusideroxylon zwageri), a dense timber naturally resistant to tidal water and biological decay.',
    },
    legalOrScienceNote: {
      id: 'Meski awet, inti kayu ulin tetap rentan bila terperangkap kelembapan tanpa sirkulasi atau tersentuh korosi logam modern.',
      en: 'Though durable, ironwood cores remain vulnerable when moisture is trapped without ventilation or exposed to corroding modern steel.',
    },
  },
  karst: {
    term: 'karst',
    shortDef: {
      id: 'Bentang alam batuan gamping (kalsium karbonat, CaCO₃) yang mudah larut oleh air asam ringan membentuk gua, celah, dan sungai bawah tanah.',
      en: 'Limestone landscape (calcium carbonate, CaCO₃) prone to dissolution by mildly acidic water, forming caves, fissures, and subterranean streams.',
    },
    legalOrScienceNote: {
      id: 'Peningkatan CO₂ dari napas pengunjung memicu asam karbonat (H₂CO₃) yang mengganggu kesetimbangan kalsit permukaan gua.',
      en: 'Elevated CO₂ from visitor respiration forms carbonic acid (H₂CO₃) that disturbs calcite equilibrium on cave surfaces.',
    },
  },
  sirap: {
    term: 'sirap',
    shortDef: {
      id: 'Genteng atau kepingan atap tipis yang dibelah dari kayu ulin dan disusun tumpang tindih agar tahan hujan tropis.',
      en: 'Thin roofing shingles split from ironwood and overlapped to shed heavy tropical rainfall.',
    },
    legalOrScienceNote: {
      id: 'Celah mikro antarkeping sirap memungkinkan pelepasan panas pasif dan meredam pantulan akustik frekuensi tinggi.',
      en: 'Micro-gaps between shingles support passive heat venting and dampen high-frequency acoustic reflections.',
    },
  },
  efloresensi: {
    term: 'efloresensi',
    shortDef: {
      id: 'Endapan kristal garam berwarna keputihan di permukaan bata atau batu akibat penguapan air kapiler yang membawa garam terlarut.',
      en: 'Whitish salt crystal deposits forming on brick or stone surfaces as capillary moisture evaporates and leaves dissolved salts behind.',
    },
    legalOrScienceNote: {
      id: 'Plester semen kedap uap memaksa garam mengkristal di bawah permukaan sehingga memicu pengelupasan fisik (sub-efloresensi).',
      en: 'Impermeable cement plaster forces salts to crystallize beneath the surface, causing physical spalling (sub-efflorescence).',
    },
  },
  'raking light': {
    term: 'raking light',
    shortDef: {
      id: 'Teknik pencahayaan miring bersudut sangat rendah sejajar permukaan benda untuk menonjolkan relief mikro, goresan, dan keretakan dangkal.',
      en: 'Low-angle oblique lighting cast nearly parallel to an object surface to emphasize micro-relief, shallow tool marks, and hairline cracks.',
    },
    legalOrScienceNote: {
      id: 'Digunakan secara non-kontak sehingga peneliti tidak perlu menyentuh, membasahi, atau menjiplak permukaan prasasti.',
      en: 'Performed completely non-contact so researchers never need to touch, wet, or make rubbings of inscriptions.',
    },
  },
  stratigrafi: {
    term: 'stratigrafi',
    shortDef: {
      id: 'Susunan urutan lapisan tanah, endapan sungai, atau material arkeologis yang merekam kronologi relatif masa lalu.',
      en: 'The sequence of soil, river sediment, or archaeological layers recording the relative chronology of a site.',
    },
    legalOrScienceNote: {
      id: 'Penggalian liar mengacak stratigrafi secara permanen sehingga hubungan waktu antar artefak tidak dapat dibaca kembali.',
      en: 'Unauthorized digging irreversibly scrambles stratigraphy, destroying chronological relationships between artifacts.',
    },
  },
};
