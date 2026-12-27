import { LocusMeta, PathologyCase, StructureLayer } from '../types/heritage';

export const STRUCTURE_LOCUS: LocusMeta = {
  lokusIlustratif: true,
  namaTipologi: {
    id: 'Rumah Panggung Kayu Ulin & Struktur Tua Tepi Sungai',
    en: 'Riverfront Ulin Stilt Structure & Historic Masonry',
  },
  wilayahUmum: 'Tipologi tepi Sungai Mahakam serta struktur beton/bata kolonial-industri (mis. Balikpapan & koridor pesisir Kaltim)',
  kategori: ['Bangunan', 'Struktur'],
  catatanRegistri: {
    id: 'Diagram anatomi bersifat skematis edukatif—bukan gambar kerja asli maupun simulasi elemen hingga (FEA) tersertifikasi teknik sipil.',
    en: 'Anatomy diagrams are educational schematics—not original as-built drawings or certified structural FEA simulations.',
  },
  statusVerifikasi: 'simulasi_edukatif',
};

export const STRUCTURE_LAYERS: StructureLayer[] = [
  {
    id: 'roof',
    index: 1,
    name: { id: 'Atap Sirap & Rongga Sirkulasi Panas', en: 'Sirap Roof & Thermal Vent Cavity' },
    role: {
      id: 'Menyalurkan hujan deras tropis sekaligus membuang udara panas yang naik ke bubungan melalui celah mikro antarkeping sirap.',
      en: 'Sheds intense tropical rain while venting rising hot air along the ridge through micro-gaps between shingles.',
    },
    materialNote: {
      id: 'Kepingan kayu ulin tipis dipasang tumpang tindih dengan kemiringan curam.',
      en: 'Thin split ironwood shingles laid in steep overlapping courses.',
    },
    failureRisk: {
      id: 'Mengganti sirap dengan lembaran logam tanpa ventilasi dapat menaikkan suhu ruang atap dan kondensasi malam.',
      en: 'Replacing shingles with sealed sheet metal without venting traps attic heat and night condensation.',
    },
  },
  {
    id: 'wall',
    index: 2,
    name: { id: 'Dinding Papan & Ventilasi Silang', en: 'Timber Wall Planks & Cross-Ventilation' },
    role: {
      id: 'Mengalirkan angin sejuk rendah dan mendorong udara lembap ke atas agar permukaan kayu cepat kering setelah hujan.',
      en: 'Draws cooler low-level breeze and exhausts humid air upward so timber surfaces dry quickly after rain.',
    },
    materialNote: {
      id: 'Papan vertikal/horizontal ringan dengan bukaan kisi di atas ambang pintu dan jendela.',
      en: 'Lightweight plank cladding with louvered transoms above doors and windows.',
    },
    failureRisk: {
      id: 'Menutup kisi ventilasi demi pendingin udara tertutup memicu kelembapan relatif lokal melonjak.',
      en: 'Sealing transoms for air-conditioning enclosures drives localized relative humidity spikes.',
    },
  },
  {
    id: 'frame',
    index: 3,
    name: { id: 'Rangka & Sambungan Pasak Kayu Ulin', en: 'Frame & Pegged Ulin Joinery' },
    role: {
      id: 'Mengunci balok dan tiang secara lentur menggunakan sistem purus-lubang (mortise-and-tenon) dengan pasak kayu tanpa paku besi.',
      en: 'Interlocks beams and posts flexibly via mortise-and-tenon wooden pegs without ferrous nails.',
    },
    materialNote: {
      id: 'Memungkinkan bongkar-pasang parsial dan menyesuaikan muai-susut kayu tropis secara seragam.',
      en: 'Allows selective repair and accommodates tropical timber expansion and shrinkage evenly.',
    },
    failureRisk: {
      id: 'Paku atau pelat baja modern di udara lembap berkarat, mengembang, dan membelah serat kayu di sekitar lubang.',
      en: 'Modern steel nails or brackets rust in humid air, expanding and splitting surrounding wood fibers.',
    },
  },
  {
    id: 'foundation',
    index: 4,
    name: { id: 'Tiang & Pondasi Zona Pasang-Surut', en: 'Piers & Tidal-Zone Foundation' },
    role: {
      id: 'Mengangkat lantai hunian/kegiatan di atas fluktuasi muka air sungai sehingga beban banjir melintas di bawah bangunan.',
      en: 'Elevates active floor plates above river tide fluctuations so floodwaters pass beneath the structure.',
    },
    materialNote: {
      id: 'Tiang kayu ulin atau pasangan bata/batu berpori di area transisi tanah-air.',
      en: 'Ironwood piers or permeable masonry footings across the wet-dry soil transition.',
    },
    failureRisk: {
      id: 'Penimbunan tanah di kolong panggung menutup aliran udara bawah lantai dan mempercepat pelapukan pangkal tiang.',
      en: 'Backfilling under-floor cavities cuts airflow and accelerates decay at pier bases.',
    },
  },
];

export const PATHOLOGY_CASES: PathologyCase[] = [
  {
    id: 'case-cement',
    title: {
      id: 'Kasus 1 · Plester Semen Modern pada Dinding Bata Tua',
      en: 'Case 1 · Modern Cement Plaster on Historic Brick Masonry',
    },
    elementType: { id: 'Struktur Bata / Batu Tua', en: 'Historic Brick / Stone Structure' },
    scenario: {
      id: 'Sebuah dinding bata berpori di tepi koridor lembap tampak kusam di bagian bawah. Tukang menyarankan melapisi seluruh dinding dengan plester semen Portland kedap uap air agar terlihat mulus.',
      en: 'A porous brick wall along a damp corridor looks weathered near the base. A contractor proposes coating the whole surface in impermeable Portland cement plaster for a neat finish.',
    },
    question: {
      id: 'Dampak fisik apa yang paling mungkin terjadi dalam beberapa tahun berikutnya?',
      en: 'Which physical failure is most likely to follow within a few years?',
    },
    diagramType: 'cement_mortar',
    correctSummary: {
      id: 'Kelembapan kapiler terperangkap di belakang semen (trapped moisture). Garam terlarut mengkristal di bawah permukaan (efloresensi / sub-efloresensi) dan mendorong lapisan bata mengelupas.',
      en: 'Capillary moisture becomes trapped behind the cement. Dissolved salts crystallize beneath the face (efflorescence / sub-efflorescence), spalling the historic brick.',
    },
    conservationAction: {
      id: 'Gunakan mortar/plester berbasis kapur yang bernapas (breathable) agar uap air dan garam dapat keluar tanpa merusak bata asli.',
      en: 'Use breathable lime-based mortars so vapor and salts migrate out safely without sacrificing the historic brick.',
    },
    options: [
      {
        id: 'c1-a',
        label: { id: 'Dinding menjadi kering permanen karena air tanah terblokir', en: 'The wall dries permanently because groundwater is blocked' },
        isCorrect: false,
        feedback: {
          id: 'Keliru. Air kapiler tetap naik dari dasar pondasi dan tidak punya jalur penguapan ke luar.',
          en: 'Incorrect. Capillary water still rises from the footing and loses its outward drying path.',
        },
      },
      {
        id: 'c1-b',
        label: { id: 'Air dan garam terperangkap, memicu efloresensi serta pengelupasan bata asli', en: 'Moisture and salts trap inside, causing efflorescence and brick spalling' },
        isCorrect: true,
        feedback: {
          id: 'Tepat! Tekanan kristal garam di balik semen keras merusak material bata yang lebih lunak.',
          en: 'Correct! Crystallizing salt pressure behind hard cement destroys the softer historic masonry.',
        },
      },
      {
        id: 'c1-c',
        label: { id: 'Semen menambah elastisitas dinding terhadap pasang-surut', en: 'Cement increases masonry elasticity during tidal cycles' },
        isCorrect: false,
        feedback: {
          id: 'Keliru. Semen modern justru terlalu kaku dan mudah retak sehingga menjadi celah masuk air baru.',
          en: 'Incorrect. Modern cement is overly rigid and cracks easily, creating new water ingress paths.',
        },
      },
    ],
    statusVerifikasi: 'simulasi_edukatif',
  },
  {
    id: 'case-steel',
    title: {
      id: 'Kasus 2 · Penggantian Pasak Kayu dengan Paku Baja',
      en: 'Case 2 · Replacing Wooden Pegs with Steel Fasteners',
    },
    elementType: { id: 'Sambungan Kayu Ulin', en: 'Ulin Timber Joinery' },
    scenario: {
      id: 'Pada perbaikan rangka bangunan panggung tepi sungai, pasak kayu ulin yang longgar rencananya diganti menggunakan paku/pelat baja karbon biasa agar lebih cepat dipasang.',
      en: 'During a riverfront stilt repair, loose ironwood pegs are slated to be replaced with ordinary carbon-steel nails and straps to save time.',
    },
    question: {
      id: 'Mengapa penggantian ini justru mempercepat kerusakan sambungan?',
      en: 'Why does this substitution accelerate joinery failure?',
    },
    diagramType: 'steel_fastener',
    correctSummary: {
      id: 'Pada zona uap air sungai, baja berkarat dan mengalami korosi elektrokimia. Volume karat yang mengembang mendesak serta meretakkan serat kayu ulin di sekitarnya.',
      en: 'In humid river air, steel undergoes electrochemical corrosion. Expanding rust scales force radial cracks through the surrounding ironwood fibers.',
    },
    conservationAction: {
      id: 'Pertahankan geometri sambungan pasak kayu ulin sejenis (like-for-like) yang memiliki laju muai-susut sebanding dengan balok asli.',
      en: 'Retain like-for-like ironwood peg joinery matching the original beam’s expansion and durability profile.',
    },
    options: [
      {
        id: 'c2-a',
        label: { id: 'Baja terlalu ringan untuk menahan beban atap sirap', en: 'Steel is too lightweight to hold sirap roof loads' },
        isCorrect: false,
        feedback: {
          id: 'Keliru. Masalah utamanya bukan kurang berat, melainkan ketidakcocokan kimia dan korosi di lingkungan lembap.',
          en: 'Incorrect. The failure stems from humidity-driven corrosion and stiffness mismatch, not lack of mass.',
        },
      },
      {
        id: 'c2-b',
        label: { id: 'Korosi elektrokimia baja mengembang dan meretakkan serat kayu di sekitar lubang', en: 'Electrochemical corrosion expands and splits wood fibers around the hole' },
        isCorrect: true,
        feedback: {
          id: 'Tepat! Selain itu, paku kaku tidak mengikuti muai-susut kayu tropis sehingga sambungan mudah robek.',
          en: 'Correct! Rigid steel also resists tropical wood movement, tearing the surrounding fibers.',
        },
      },
      {
        id: 'c2-c',
        label: { id: 'Kayu ulin tidak dapat berlubang sama sekali jika memakai bor modern', en: 'Ironwood cannot be drilled by modern tools' },
        isCorrect: false,
        feedback: {
          id: 'Keliru. Masalahnya terletak pada perilaku jangka panjang material logam di udara lembap.',
          en: 'Incorrect. The core pathology is long-term corrosion interaction in damp air.',
        },
      },
    ],
    statusVerifikasi: 'simulasi_edukatif',
  },
  {
    id: 'case-vent',
    title: {
      id: 'Kasus 3 · Penutupan Ventilasi Silang demi AC',
      en: 'Case 3 · Sealing Cross-Ventilation for Air Conditioning',
    },
    elementType: { id: 'Ruang Dalam Kayu Bersejarah', en: 'Historic Timber Interior' },
    scenario: {
      id: 'Pengelola berencana menyekat dan menutup rapat seluruh kisi ventilasi bawah serta bukaan atas ruangan kayu bersejarah dengan kaca dan silikon agar ruangan mudah didinginkan AC.',
      en: 'Managers plan to seal every floor vent and upper transom in a historic timber room with glass and silicone so mechanical AC cools faster.',
    },
    question: {
      id: 'Risiko biologis dan fisik apa yang muncul jika sistem AC dimatikan setiap malam?',
      en: 'What physical and biological risk emerges if AC cycles off every night?',
    },
    diagramType: 'sealed_ventilation',
    correctSummary: {
      id: 'Udara lembap terperangkap saat suhu bergeser malam hari, mendorong kelembapan relatif lokal mendekati titik embun sehingga mempercepat kondensasi dan jamur pelapuk kayu.',
      en: 'Humid air gets trapped during nighttime temperature swings, pushing local RH near dew point and accelerating condensation and wood-decay fungi.',
    },
    conservationAction: {
      id: 'Pertahankan jalur ventilasi silang pasif atau terapkan pengendalian iklim terukur bertahap bersama pengawasan RH kontinu.',
      en: 'Preserve passive cross-ventilation or adopt buffered microclimate control under continuous RH logging.',
    },
    options: [
      {
        id: 'c3-a',
        label: { id: 'Fluktuasi kelembapan dan kondensasi malam mempercepat pertumbuhan jamur pelapuk', en: 'Humidity swings and night condensation accelerate wood-decay fungi' },
        isCorrect: true,
        feedback: {
          id: 'Tepat! Bangunan kayu tropis dirancang untuk bernapas agar uap air tidak mengendap di balik panel.',
          en: 'Correct! Tropical timber architecture relies on continuous breathability to avoid hidden damp pockets.',
        },
      },
      {
        id: 'c3-b',
        label: { id: 'Kaca silikon langsung meningkatkan kekuatan tekan tiang', en: 'Silicone glass directly boosts column compressive strength' },
        isCorrect: false,
        feedback: {
          id: 'Keliru. Penyekatan non-struktural tidak menambah kekuatan tekan tiang sama sekali.',
          en: 'Incorrect. Non-structural sealing adds zero compressive capacity.',
        },
      },
      {
        id: 'c3-c',
        label: { id: 'Tidak ada dampak karena kayu ulin kebal terhadap segala jamur selamanya', en: 'No impact because ironwood is permanently immune to fungi' },
        isCorrect: false,
        feedback: {
          id: 'Keliru. Meski sangat tahan lama, kondisi lembap terperangkap tanpa sirkulasi tetap menurunkan ketahanan jangka panjang.',
          en: 'Incorrect. Even highly durable ironwood degrades faster under trapped, stagnant moisture.',
        },
      },
    ],
    statusVerifikasi: 'simulasi_edukatif',
  },
];
