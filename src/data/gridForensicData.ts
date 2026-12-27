import { ForensicCard, GridCell, LocusMeta, OdcbStep } from '../types/heritage';

export const GRID_LOCUS: LocusMeta = {
  lokusIlustratif: true,
  namaTipologi: {
    id: 'Koridor Tepi Sungai & Ruang Pamer Arkeologi',
    en: 'Riverbank Corridor & Archaeological Display Hall',
  },
  wilayahUmum: 'Tipologi Koridor Sungai Mahakam / Muara Kaman (Skematis Abstrak)',
  kategori: ['Benda', 'Situs', 'ODCB'],
  catatanRegistri: {
    id: 'Peta bersifat skematis abstrak tanpa koordinat GPS eksak. Status penetapan resmi setiap objek wajib diverifikasi di registri pemerintah.',
    en: 'Map is an abstract schematic without exact GPS coordinates. Official designation status of every object must be verified in the government registry.',
  },
  statusVerifikasi: 'demonstrasi',
};

const colLetters = ['A', 'B', 'C', 'D', 'E', 'F'];

// Exact river meander path in grid coordinates for abstract schematic
const riverCells = new Set([
  'KT-A3', 'KT-B3', 'KT-C3', 'KT-C2', 'KT-D2', 'KT-E2', 'KT-F2',
]);

const redactedCells: Record<string, { id: string; en: string; reasonId: string; reasonEn: string; cards?: string[] }> = {
  'KT-B2': {
    id: 'Sel Dikaburkan · Tepian Atas',
    en: 'Redacted Cell · Upper Terrace',
    reasonId: 'Indikasi sebaran fragmen lepas permukaan. Lokasi eksak disamarkan untuk mencegah penggalian liar dan perburuan benda.',
    reasonEn: 'Indicative surface scatter of loose fragments. Exact coordinates are concealed to prevent looting and unauthorized digging.',
    cards: ['DEMO-FRG-01', 'DEMO-FRG-02'],
  },
  'KT-D3': {
    id: 'Sel Dikaburkan · Muara Anak Sungai',
    en: 'Redacted Cell · Tributary Bend',
    reasonId: 'Area sensitif tepian basah dengan potensi objek logam dan kayu tenggelam yang rawan pencabutan dari konteks stratigrafi.',
    reasonEn: 'Sensitive wet-edge area with potential submerged metal and timber finds vulnerable to removal from stratigraphic context.',
    cards: ['DEMO-FRG-03'],
  },
  'KT-E1': {
    id: 'Sel Dikaburkan · Gugusan Perbukitan Rendah',
    en: 'Redacted Cell · Low Ridge Cluster',
    reasonId: 'Zonasi belum selesai dikaji penuh. Penyebaran koordinat presisi dapat meningkatkan risiko vandalisme sebelum perlindungan fisik siap.',
    reasonEn: 'Assessment remains incomplete. Publishing exact points could elevate vandalism risk before physical safeguards are ready.',
  },
  'KT-C4': {
    id: 'Sel Dikaburkan · Celah Rawa Lama',
    en: 'Redacted Cell · Old Marsh Margin',
    reasonId: 'Catatan awal indikasi fondasi kayu terbenam tanpa publikasi batas presisi hingga penetapan registri resmi selesai.',
    reasonEn: 'Preliminary note of buried timber foundation; exact boundaries remain withheld pending formal registry review.',
    cards: ['DEMO-FRG-04'],
  },
};

const publicCells: Record<string, { id: string; en: string; descId: string; descEn: string; cards?: string[] }> = {
  'KT-B4': {
    id: 'Zona Publik Aman · Ruang Pamer',
    en: 'Safe Public Zone · Display Hall',
    descId: 'Menjelaskan tipologi arsitektur bekas kedaton dan ruang simpan museum yang memiliki pengawasan akses dan label replika vs asli.',
    descEn: 'Illustrates historic palace-hall typology and museum display areas with controlled access and clear replica-vs-original labeling.',
    cards: ['DEMO-FRG-01'],
  },
  'KT-D1': {
    id: 'Zona Publik Aman · Titik Edukasi',
    en: 'Safe Public Zone · Orientation Point',
    descId: 'Koridor umum tepi sungai untuk mempelajari sejarah morfologi pemukiman tanpa membuka akses langsung ke titik rawan penemuan.',
    descEn: 'General riverfront corridor for studying settlement morphology without exposing vulnerable find spots.',
    cards: ['DEMO-FRG-02'],
  },
  'KT-E3': {
    id: 'Zona Publik Aman · Anjungan Observasi',
    en: 'Safe Public Zone · Observation Deck',
    descId: 'Titik pandang struktural jarak aman agar pengunjung dapat mengamati tipologi tiang dan dinding tanpa mengganggu lantai bersejarah.',
    descEn: 'Standoff structural viewpoint allowing observation of piers and wall systems without overloading historic flooring.',
    cards: ['DEMO-FRG-04'],
  },
};

export const GRID_CELLS: GridCell[] = (() => {
  const cells: GridCell[] = [];
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 6; col++) {
      const code = `KT-${colLetters[col]}${row + 1}`;
      if (riverCells.has(code)) {
        cells.push({
          code,
          row,
          col,
          zoneType: 'sungai',
          label: { id: 'Koridor Aliran Sungai (Skematis)', en: 'River Channel Corridor (Schematic)' },
          summary: {
            id: 'Representasi abstrak jalur aliran sungai utama sebagai orientasi morfologi kawasan, bukan peta navigasi atau GPS.',
            en: 'Abstract representation of the primary river channel for morphological orientation, not a navigation or GPS chart.',
          },
          statusVerifikasi: 'demonstrasi',
        });
      } else if (redactedCells[code]) {
        const r = redactedCells[code];
        cells.push({
          code,
          row,
          col,
          zoneType: 'redacted',
          label: { id: r.id, en: r.en },
          summary: {
            id: 'Sel ini hanya menampilkan resolusi grid lebar (tanpa pin titik) demi menjaga keamanan fisik benda dan lapisan tanah.',
            en: 'This cell intentionally displays coarse grid resolution only (no exact pin) to protect physical artifacts and soil strata.',
          },
          redactionReason: { id: r.reasonId, en: r.reasonEn },
          linkedCardCodes: r.cards,
          statusVerifikasi: 'demonstrasi',
        });
      } else if (publicCells[code]) {
        const p = publicCells[code];
        cells.push({
          code,
          row,
          col,
          zoneType: 'publik_aman',
          label: { id: p.id, en: p.en },
          summary: { id: p.descId, en: p.descEn },
          linkedCardCodes: p.cards,
          statusVerifikasi: 'demonstrasi',
        });
      } else {
        cells.push({
          code,
          row,
          col,
          zoneType: 'penyangga',
          label: { id: 'Zona Penyangga Umum', en: 'General Buffer Zone' },
          summary: {
            id: 'Area penyangga spasial non-spesifik. Perubahan tata guna lahan di sekitar sempadan memerlukan kajian dampak pelestarian.',
            en: 'Non-specific spatial buffer zone. Land-use changes near riverbanks require preservation impact review.',
          },
          statusVerifikasi: 'demonstrasi',
        });
      }
    }
  }
  return cells;
})();

export const FORENSIC_CARDS: ForensicCard[] = [
  {
    kode: 'DEMO-FRG-01',
    judul: {
      id: 'Fragmen Prasasti Batu (Ilustrasi Relasi In-Situ vs Ruang Pamer)',
      en: 'Stone Inscription Fragment (In-Situ vs Display Relation Illustration)',
    },
    kategori: 'Benda',
    gridCode: 'KT-B4',
    keaslianFisik: 'REPLIKA KONSERVASI',
    statusHukum: {
      id: 'Status Penetapan: Wajib Verifikasi Registri Resmi (Contoh Demonstrasi)',
      en: 'Designation Status: Must Be Verified in Official Registry (Demo Entry)',
    },
    material: {
      id: 'Batu andesit/pasir ilustratif (sampel cetak gips/resin untuk ruang edukasi)',
      en: 'Illustrative sandstone/andesite (cast replica model for public display study)',
    },
    dimensiIlustratif: '± 42 × 28 × 14 cm (ilustratif)',
    deskripsiSingkat: {
      id: 'Entri contoh untuk memperagakan pembedaan tegas antara objek asli di ruang terkontrol dan replika konservasi atau penanda in-situ.',
      en: 'Demonstration card showing how conservation replicas or in-situ markers are clearly distinguished from controlled original objects.',
    },
    catatanKonteks: {
      id: 'Tidak memuat nomor inventaris museum resmi maupun klaim penanggalan absolut. Seluruh atribut numerik hanya untuk menguji integritas hash SHA-256.',
      en: 'Contains no official museum inventory number or absolute dating claim. Numeric attributes exist solely to test SHA-256 integrity hashing.',
    },
    provenance: [
      {
        period: 'Konteks Awal (Tidak Dirinci)',
        event: {
          id: 'Periode Belum Terdokumentasi secara publik dalam dataset demo ini.',
          en: 'Undocumented Period — omitted from public demo dataset.',
        },
        undocumentedGap: true,
      },
      {
        period: 'Tahap Dokumentasi Edukatif',
        event: {
          id: 'Pembuatan cetakan referensi ilustratif untuk menjelaskan etika non-kontak kepada pengunjung umum.',
          en: 'Creation of an illustrative reference cast to communicate non-contact ethics to general visitors.',
        },
      },
    ],
    lokusIlustratif: true,
    statusVerifikasi: 'demonstrasi',
    hashPayloadVersion: 'ks-card-v1',
  },
  {
    kode: 'DEMO-FRG-02',
    judul: {
      id: 'Pecahan Keramik / Gerabah Permukiman Sungai (Demo)',
      en: 'River Settlement Ceramic / Earthenware Sherd (Demo)',
    },
    kategori: 'Benda',
    gridCode: 'KT-B2',
    keaslianFisik: 'CONTOH DEMO',
    statusHukum: {
      id: 'Status Penetapan: Wajib Verifikasi Registri Resmi (Data Latihan ODCB)',
      en: 'Designation Status: Must Be Verified in Official Registry (ODCB Training Entry)',
    },
    material: {
      id: 'Tanah liat bakar berpori rendah (deskripsi tipologi umum)',
      en: 'Low-porosity fired clay (general typological description)',
    },
    dimensiIlustratif: '± 9 × 7 × 1.2 cm (ilustratif)',
    deskripsiSingkat: {
      id: 'Menunjukkan mengapa pecahan kecil yang tampak sepele bernilai tinggi jika dibaca bersama kedalaman lapisan tanah di sekitarnya.',
      en: 'Demonstrates why seemingly minor sherds carry high scientific value when recorded alongside their surrounding soil layer.',
    },
    catatanKonteks: {
      id: 'Mencuci pecahan gerabah dengan air keran atau sikat keras dapat melenyapkan residu organik dan mineral mikro permukaan.',
      en: 'Washing sherds under tap water or stiff brushes can erase organic residues and surface micro-minerals.',
    },
    provenance: [
      {
        period: 'Tahap Permukaan (Ilustratif)',
        event: {
          id: 'Simulasi temuan permukaan pada grid dikaburkan KT-B2.',
          en: 'Simulated surface find inside redacted grid cell KT-B2.',
        },
      },
      {
        period: 'Riwayat Sebelumnya',
        event: {
          id: 'Periode Belum Terdokumentasi — dilarang mengisi asal-usul secara spekulatif.',
          en: 'Undocumented Period — speculative provenance must never be fabricated.',
        },
        undocumentedGap: true,
      },
    ],
    lokusIlustratif: true,
    statusVerifikasi: 'demonstrasi',
    hashPayloadVersion: 'ks-card-v1',
  },
  {
    kode: 'DEMO-FRG-03',
    judul: {
      id: 'Fragmen Logam / Jangkar Sungai Tua (Demo)',
      en: 'Corroded Metal / Historic River Anchor Fragment (Demo)',
    },
    kategori: 'Benda',
    gridCode: 'KT-D3',
    keaslianFisik: 'PENANDA IN-SITU',
    statusHukum: {
      id: 'Status Penetapan: Wajib Verifikasi Registri Resmi (Ilustrasi Lingkungan Basah)',
      en: 'Designation Status: Must Be Verified in Official Registry (Wet-Context Illustration)',
    },
    material: {
      id: 'Besi tempa berkerak oksida & sedimen sungai (ilustratif)',
      en: 'Wrought iron with oxide concretion & river sediment (illustrative)',
    },
    dimensiIlustratif: '± 68 × 34 × 11 cm (ilustratif)',
    deskripsiSingkat: {
      id: 'Logam dari lingkungan basah mengalami korosi cepat begitu diangkat ke udara kering tanpa perlakuan stabilisasi kelembapan dan garam.',
      en: 'Metal recovered from wet environments corrodes rapidly once exposed to dry air without controlled desalination and stabilization.',
    },
    catatanKonteks: {
      id: 'Tidak disertai titik GPS sungai. Penanda in-situ hanya berfungsi sebagai catatan posisi konseptual dalam simulasi.',
      en: 'No river GPS point is attached. The in-situ marker represents a conceptual positional record only.',
    },
    provenance: [
      {
        period: 'Lingkungan Pengendapan',
        event: {
          id: 'Tersimpan di zona sedimentasi basah (simulasi sel KT-D3).',
          en: 'Deposited within wet sediment zone (simulated cell KT-D3).',
        },
      },
      {
        period: 'Riwayat Kapal / Dermaga',
        event: {
          id: 'Periode Belum Terdokumentasi — memerlukan verifikasi arsip maritim resmi.',
          en: 'Undocumented Period — requires verification against official maritime archives.',
        },
        undocumentedGap: true,
      },
    ],
    lokusIlustratif: true,
    statusVerifikasi: 'demonstrasi',
    hashPayloadVersion: 'ks-card-v1',
  },
  {
    kode: 'DEMO-FRG-04',
    judul: {
      id: 'Komponen Ukiran Kayu Ulin Lepas (Demo)',
      en: 'Detached Ulin Timber Architectural Carving (Demo)',
    },
    kategori: 'Bangunan',
    gridCode: 'KT-E3',
    keaslianFisik: 'ASLI',
    statusHukum: {
      id: 'Status Penetapan: Wajib Verifikasi Registri Resmi (Contoh Label Aset Terkontrol)',
      en: 'Designation Status: Must Be Verified in Official Registry (Controlled Asset Label Demo)',
    },
    material: {
      id: 'Kayu ulin (Eusideroxylon zwageri), permukaan serat terbuka',
      en: 'Ironwood (Eusideroxylon zwageri), weathered open-grain surface',
    },
    dimensiIlustratif: '± 85 × 19 × 6 cm (ilustratif)',
    deskripsiSingkat: {
      id: 'Komponen struktural/dekoratif kayu yang terlepas dari bangunan panggung tepi sungai. Label asli hanya digunakan untuk simulasi uji manipulasi hash.',
      en: 'Structural/architectural timber element detached from a riverbank stilt building. The original label serves solely to test tamper detection.',
    },
    catatanKonteks: {
      id: 'Penggantian komponen kayu lama tidak boleh membuang potongan asli sebelum pengukuran sambungan pasak dan dokumentasi dimensi selesai.',
      en: 'Replacing aged timber should never discard the original piece before joinery geometry and dimensional records are completed.',
    },
    provenance: [
      {
        period: 'Masa Penggunaan Struktural',
        event: {
          id: 'Periode Belum Terdokumentasi dalam berkas demonstrasi ini.',
          en: 'Undocumented Period within this demonstration record.',
        },
        undocumentedGap: true,
      },
      {
        period: 'Catatan Penyelamatan Simulasi',
        event: {
          id: 'Dicatat sebagai contoh pengujian tanda tangan integritas hash SHA-256 sisi klien.',
          en: 'Logged as a client-side SHA-256 integrity hash verification specimen.',
        },
      },
    ],
    lokusIlustratif: true,
    statusVerifikasi: 'demonstrasi',
    hashPayloadVersion: 'ks-card-v1',
  },
];

export const ODCB_DECISION_TREE: OdcbStep[] = [
  {
    stepNumber: 1,
    prompt: {
      id: 'Saat bekerja di kebun atau tepian sungai yang surut, Anda melihat sebagian batu berukir dan susunan bata tua menyembul dari tanah. Tindakan pertama yang tepat?',
      en: 'While walking near a garden or receding riverbank, you notice a carved stone and old brick alignment emerging from the soil. What is the right first step?',
    },
    options: [
      {
        id: 's1-dig',
        label: {
          id: 'Menggali sekelilingnya agar bentuk utuhnya terlihat jelas',
          en: 'Dig around it to uncover the full shape',
        },
        isRecommended: false,
        consequence: {
          id: 'Berisiko tinggi merusak struktur rapuh dan memicu pengambilan oleh pihak tak berwenang.',
          en: 'High risk of breaking fragile masonry and exposing the spot to unauthorized collection.',
        },
        stratigraphyImpact: {
          id: 'Lapisan tanah kronologis (stratigrafi) di sekitar bata teracak permanen.',
          en: 'Chronological soil layers (stratigraphy) around the bricks are permanently destroyed.',
        },
      },
      {
        id: 's1-leave',
        label: {
          id: 'Berhenti menggali dan biarkan objek tetap pada posisinya (in-situ)',
          en: 'Stop digging and leave the object untouched in-situ',
        },
        isRecommended: true,
        consequence: {
          id: 'Tepat. Menjaga objek in-situ mempertahankan bukti hubungan antar temuan dan stabilitas kelembapannya.',
          en: 'Correct. Preserving in-situ position retains relational evidence and stabilizes micro-moisture.',
        },
        stratigraphyImpact: {
          id: 'Konteks stratigrafi tetap utuh untuk kajian arkeologis yang sah.',
          en: 'Stratigraphic context remains intact for legitimate archaeological assessment.',
        },
      },
    ],
  },
  {
    stepNumber: 2,
    prompt: {
      id: 'Anda menemukan pecahan gerabah di dekat susunan bata tersebut. Bagaimana sikap terhadap permukaan benda?',
      en: 'You notice pottery sherds beside the brick alignment. How should you handle the object surface?',
    },
    options: [
      {
        id: 's2-wash',
        label: {
          id: 'Membawa pulang lalu mencuci bersih lumpurnya dengan sabun',
          en: 'Take it home and scrub the mud off with soap',
        },
        isRecommended: false,
        consequence: {
          id: 'Pemindahan tanpa izin melanggar prinsip perlindungan sementara ODCB dan berisiko menghilangkan residu mikro.',
          en: 'Unauthorized removal violates interim ODCB protection and strips micro-residues.',
        },
        stratigraphyImpact: {
          id: 'Hubungan spasial antara gerabah dan lapisan tanah tempatnya ditemukan hilang total.',
          en: 'Spatial correlation between the sherd and its host soil layer is lost.',
        },
      },
      {
        id: 's2-photo',
        label: {
          id: 'Memotret tanpa menyentuh sambil meletakkan benda pembanding skala di sampingnya',
          en: 'Photograph without touching, placing a scale reference beside it',
        },
        isRecommended: true,
        consequence: {
          id: 'Tepat. Dokumentasi visual non-kontak memberi informasi ukuran bagi petugas tanpa mengubah kondisi asli.',
          en: 'Correct. Non-contact documentation gives officers scale cues without altering the original.',
        },
        stratigraphyImpact: {
          id: 'Permukaan, kerak tanah, dan posisi asli tetap terjaga.',
          en: 'Surface, soil crust, and original coordinates stay undisturbed.',
        },
      },
    ],
  },
  {
    stepNumber: 3,
    prompt: {
      id: 'Seseorang menyarankan mengunggah foto lengkap dengan penanda titik GPS ke media sosial publik agar cepat viral. Pilihan Anda?',
      en: 'Someone suggests posting the photos with an exact GPS pin on public social media so it spreads quickly. Your choice?',
    },
    options: [
      {
        id: 's3-post',
        label: {
          id: 'Unggah titik GPS persis di kolom keterangan publik',
          en: 'Publish the exact GPS pin in the public caption',
        },
        isRecommended: false,
        consequence: {
          id: 'Meningkatkan eksposur penjarahan, penggalian liar, dan kunjungan tak terkendali sebelum pengamanan situs.',
          en: 'Raises exposure to looting, illicit digging, and uncontrolled foot traffic before safeguards exist.',
        },
        stratigraphyImpact: {
          id: 'Risiko gangguan fisik massal pada area sekitar sangat tinggi.',
          en: 'Very high risk of mass physical disturbance across the surrounding deposit.',
        },
      },
      {
        id: 's3-blur',
        label: {
          id: 'Jangan publikasikan koordinat eksak; cukup catat referensi wilayah umum secara tertutup',
          en: 'Withhold exact coordinates; keep only a coarse region note privately',
        },
        isRecommended: true,
        consequence: {
          id: 'Tepat. Prinsip grid terkabur melindungi temuan sambil tetap memberi data awal bagi pihak berwenang.',
          en: 'Correct. Spatial fuzzing shields the site while preserving preliminary intake data for officials.',
        },
        stratigraphyImpact: {
          id: 'Mencegah kerumunan dan menjaga konteks hingga kajian resmi dilakukan.',
          en: 'Prevents crowding and keeps context intact pending formal inspection.',
        },
      },
    ],
  },
  {
    stepNumber: 4,
    prompt: {
      id: 'Langkah pelaporan akhir sesuai semangat UU No. 11 Tahun 2010 adalah?',
      en: 'What is the proper final reporting step under Law No. 11 of 2010?',
    },
    options: [
      {
        id: 's4-report',
        label: {
          id: 'Melaporkan secara tertutup ke instansi pelestarian cagar budaya / dinas terkait di daerah',
          en: 'Submit a confidential report to the regional cultural heritage preservation agency',
        },
        isRecommended: true,
        consequence: {
          id: 'Selesai! Petugas berwenang dapat melakukan verifikasi lapangan, penentuan status ODCB, dan pengamanan legal.',
          en: 'Complete! Authorized officers can conduct verification, interim ODCB registration, and legal protection.',
        },
        stratigraphyImpact: {
          id: 'Membuka jalan bagi ekskavasi atau konservasi sesuai standar ilmiah.',
          en: 'Enables scientifically standardized assessment or preservation.',
        },
      },
      {
        id: 's4-sell',
        label: {
          id: 'Menitipkan kepada kolektor barang antik agar tersimpan rapi',
          en: 'Hand it to a private antique collector for safekeeping',
        },
        isRecommended: false,
        consequence: {
          id: 'Pengalihan objek terduga cagar budaya memutus rantai provenance dan berpotensi melanggar ketentuan hukum.',
          en: 'Transferring suspected heritage breaks provenance and may contravene heritage law.',
        },
        stratigraphyImpact: {
          id: 'Temuan terputus permanen dari catatan publik dan konteks aslinya.',
          en: 'The find is permanently severed from public records and its original context.',
        },
      },
    ],
  },
];
