import {
  AiPreset,
  HeritageRecord,
  NewsArticle,
  SiteSettings,
  StrataStoreSnapshot,
} from '../types/strata';

export const SOURCE_DOC_2020 =
  'Laporan Kajian Pengembangan Cagar Budaya di Daerah Aliran Sungai Mahakam Kabupaten Kutai Kartanegara dan Kota Samarinda (BPCB Kalimantan Timur)';

export const SEED_HERITAGES: HeritageRecord[] = [
  {
    id: 'jb-kukar-muara-kaman',
    nama: 'Kawasan Cagar Budaya Muara Kaman',
    nomorTercatat: {
      idRegnas: 'PO 2018091800001',
      nomorSK: '',
      nomorInventaris: '',
      nomorLainnya: '',
    },
    foto: [],
    deskripsi:
      'Kawasan cagar budaya fisik pada koridor Daerah Aliran Sungai (DAS) Mahakam di wilayah Kecamatan Muara Kaman, Kabupaten Kutai Kartanegara, yang masuk dalam cakupan kajian BPCB Kalimantan Timur tahun 2020.',
    keteranganDetail: {
      jenisObjek: 'Kawasan',
      statusHukum: 'Cagar Budaya',
      peringkatPenetapan: '',
      kabKota: 'Kab. Kutai Kartanegara',
      kecamatan: 'Muara Kaman',
      desaKelurahan: '',
      lokasiAlamat: '',
      periodisasi: '',
      bahanMaterial: '',
      dimensiUkuran: '',
      jumlahKoleksiWadah: '',
      kondisiFisik: '',
      statusPengelolaan: '',
      ancamanFisik: '',
      catatanKeterangan: '',
    },
    sumberDokumen: SOURCE_DOC_2020,
    tahunSumber: 2020,
    sumberHalaman: '',
    catatanStatusData:
      'ID Regnas tercatat sesuai kutipan laporan BPCB Kaltim 2020. Rincian halaman, deskripsi lanjutan, koordinat presisi, dan dokumentasi foto dapat dilengkapi melalui Admin CMS setelah verifikasi naskah penuh.',
    verificationStatus: 'rujukan_dokumen_2020',
    etikaKunjungan:
      'Hindari menyentuh, memindahkan, atau mencoret objek fisik di dalam kawasan. Laporkan temuan baru tanpa mengubah posisi aslinya (in-situ).',
    koordinat: { lat: null, lng: null },
    mapVisibility: 'terkabur_ketat',
    radiusKaburKm: 10,
    mapsUrl: '',
    rawanPenjarahan: true,
    izinkanLensaAi: true,
    eraAcuanAi: 'Arsip Lanskap Klasik Kalimantan Timur',
    promptAtmosferAi:
      'Historic riverfront archaeological landscape in East Kalimantan',
    featuredHome: true,
    updatedAt: '2026-12-27T00:00:00Z',
  },
  {
    id: 'jb-kukar-museum-mulawarman',
    nama: 'Museum Mulawarman',
    nomorTercatat: {
      idRegnas: '',
      nomorSK: 'SK Mendikbud No. 224/P Tahun 2019',
      nomorInventaris: '',
      nomorLainnya: '',
    },
    foto: [],
    deskripsi:
      'Bangunan cagar budaya di Tenggarong, Kabupaten Kutai Kartanegara, yang berada pada koridor Daerah Aliran Sungai Mahakam dan tercatat dalam kajian pengembangan cagar budaya BPCB Kalimantan Timur tahun 2020.',
    keteranganDetail: {
      jenisObjek: 'Bangunan',
      statusHukum: 'Cagar Budaya',
      peringkatPenetapan: '',
      kabKota: 'Kab. Kutai Kartanegara',
      kecamatan: 'Tenggarong',
      desaKelurahan: '',
      lokasiAlamat: '',
      periodisasi: '',
      bahanMaterial: '',
      dimensiUkuran: '',
      jumlahKoleksiWadah: '',
      kondisiFisik: '',
      statusPengelolaan: '',
      ancamanFisik: '',
      catatanKeterangan: '',
    },
    sumberDokumen: SOURCE_DOC_2020,
    tahunSumber: 2020,
    sumberHalaman: '',
    catatanStatusData:
      'Nomor SK tertulis persis sesuai rujukan sumber 2020. Pada dokumen internal terdapat perbedaan pencatatan jumlah staf (13 vs. 12 orang) yang menunggu verifikasi resmi. Rujukan dasar hukum dinormalisasi ke UU No. 11 Tahun 2010.',
    verificationStatus: 'rujukan_dokumen_2020',
    etikaKunjungan:
      'Ikuti tata tertib ruang pamer, bedakan objek asli dengan replika konservasi, dan hindari lampu kilat pada koleksi sensitif cahaya.',
    koordinat: { lat: null, lng: null },
    mapVisibility: 'publik_presisi',
    radiusKaburKm: null,
    mapsUrl: '',
    rawanPenjarahan: false,
    izinkanLensaAi: true,
    eraAcuanAi: 'Arsitektur Tepi Sungai Awal Abad ke-20',
    promptAtmosferAi:
      'Historic museum building along the Mahakam riverfront in Tenggarong, East Kalimantan',
    featuredHome: true,
    updatedAt: '2026-12-27T00:00:00Z',
  },
  {
    id: 'jb-kukar-gunung-selendang',
    nama: 'Situs Gunung Selendang',
    nomorTercatat: {
      idRegnas: '',
      nomorSK: '',
      nomorInventaris: '',
      nomorLainnya: '',
    },
    foto: [],
    deskripsi:
      'Situs arkeologis di Kabupaten Kutai Kartanegara yang menyimpan wadah tajau dalam cakupan laporan BPCB Kalimantan Timur tahun 2020.',
    keteranganDetail: {
      jenisObjek: 'Situs',
      statusHukum: 'ODCB',
      peringkatPenetapan: '',
      kabKota: 'Kab. Kutai Kartanegara',
      kecamatan: '',
      desaKelurahan: '',
      lokasiAlamat: '',
      periodisasi: '',
      bahanMaterial: '',
      dimensiUkuran: '',
      jumlahKoleksiWadah: '51 vs. 52 tajau (selisih internal dokumen 2020)',
      kondisiFisik: '',
      statusPengelolaan: '',
      ancamanFisik: '',
      catatanKeterangan:
        'Jumlah tajau pada dokumen kajian tercatat berbeda antarhalaman (51 dan 52).',
    },
    sumberDokumen: SOURCE_DOC_2020,
    tahunSumber: 2020,
    sumberHalaman: '',
    catatanStatusData:
      'Berstatus ODCB pada basis data ini hingga verifikasi penetapan resmi. Koordinat presisi tidak dipublikasikan guna melindungi temuan wadah dari risiko penjarahan.',
    verificationStatus: 'rujukan_dokumen_2020',
    etikaKunjungan:
      'Dilarang menyebarkan koordinat tepat, menyentuh wadah tajau, atau menggali di sekitar lokasi situs.',
    koordinat: { lat: null, lng: null },
    mapVisibility: 'terkabur_ketat',
    radiusKaburKm: 10,
    mapsUrl: '',
    rawanPenjarahan: true,
    izinkanLensaAi: false,
    eraAcuanAi: '',
    promptAtmosferAi: '',
    featuredHome: true,
    updatedAt: '2026-12-27T00:00:00Z',
  },
  {
    id: 'jb-kukar-klinik-pertamina',
    nama: 'Klinik Pertamina Sangasanga',
    nomorTercatat: {
      idRegnas: '',
      nomorSK: '',
      nomorInventaris: '',
      nomorLainnya: '',
    },
    foto: [],
    deskripsi:
      'Bangunan fisik di wilayah Kecamatan Sangasanga, Kabupaten Kutai Kartanegara, yang dicatat dalam kajian kondisi ancaman fisik BPCB Kalimantan Timur tahun 2020.',
    keteranganDetail: {
      jenisObjek: 'Bangunan',
      statusHukum: 'ODCB',
      peringkatPenetapan: '',
      kabKota: 'Kab. Kutai Kartanegara',
      kecamatan: 'Sangasanga',
      desaKelurahan: '',
      lokasiAlamat: '',
      periodisasi: '',
      bahanMaterial: '',
      dimensiUkuran: '',
      jumlahKoleksiWadah: '',
      kondisiFisik: '',
      statusPengelolaan: '',
      ancamanFisik:
        'Sedimentasi lumpur tambang setebal 20–40 cm pada permukaan lantai bangunan (tercatat dalam rujukan 2020).',
      catatanKeterangan: '',
    },
    sumberDokumen: SOURCE_DOC_2020,
    tahunSumber: 2020,
    sumberHalaman: '',
    catatanStatusData:
      'Koordinat presisi belum dicantumkan hingga verifikasi lapangan dan izin pengelolaan.',
    verificationStatus: 'rujukan_dokumen_2020',
    etikaKunjungan:
      'Waspadai kondisi lantai dan struktur bangunan yang terpapar endapan lumpur; hindari memasuki ruang tanpa izin pengelola.',
    koordinat: { lat: null, lng: null },
    mapVisibility: 'terkabur_ketat',
    radiusKaburKm: 5,
    mapsUrl: '',
    rawanPenjarahan: false,
    izinkanLensaAi: false,
    eraAcuanAi: '',
    promptAtmosferAi: '',
    featuredHome: false,
    updatedAt: '2026-12-27T00:00:00Z',
  },
  {
    id: 'jb-kukar-sangasanga-1947',
    nama: 'Kawasan Perjuangan 1947 Sangasanga',
    nomorTercatat: {
      idRegnas: '',
      nomorSK: '',
      nomorInventaris: '',
      nomorLainnya: '',
    },
    foto: [],
    deskripsi:
      'Kawasan bersejarah fisik di Kecamatan Sangasanga, Kabupaten Kutai Kartanegara, yang berkaitan dengan peristiwa perjuangan tahun 1947. Aktivitas sosial dan hiburan rakyat yang disebut pada naskah sumber hanya diposisikan sebagai konteks sejarah tekstual kawasan, bukan sebagai objek cagar budaya tersendiri.',
    keteranganDetail: {
      jenisObjek: 'Kawasan',
      statusHukum: 'Cagar Budaya',
      peringkatPenetapan: '',
      kabKota: 'Kab. Kutai Kartanegara',
      kecamatan: 'Sangasanga',
      desaKelurahan: '',
      lokasiAlamat: '',
      periodisasi: '1947',
      bahanMaterial: '',
      dimensiUkuran: '',
      jumlahKoleksiWadah: '',
      kondisiFisik: '',
      statusPengelolaan: '',
      ancamanFisik: '',
      catatanKeterangan:
        'Fokus dokumentasi dibatasi pada aset fisik, struktur, dan ruang kawasan.',
    },
    sumberDokumen: SOURCE_DOC_2020,
    tahunSumber: 2020,
    sumberHalaman: '',
    catatanStatusData:
      'Nomor registrasi, SK, dan koordinat presisi dapat ditambahkan melalui Admin CMS setelah verifikasi registri resmi.',
    verificationStatus: 'rujukan_dokumen_2020',
    etikaKunjungan:
      'Jaga kebersihan lingkungan kawasan serta hindari tindakan yang merusak penanda atau struktur bersejarah.',
    koordinat: { lat: null, lng: null },
    mapVisibility: 'publik_presisi',
    radiusKaburKm: null,
    mapsUrl: '',
    rawanPenjarahan: false,
    izinkanLensaAi: true,
    eraAcuanAi: 'Kawasan Sejarah 1947',
    promptAtmosferAi:
      'Historic East Kalimantan town corridor reflecting 1940s architectural atmosphere',
    featuredHome: false,
    updatedAt: '2026-12-27T00:00:00Z',
  },
  {
    id: 'jb-kukar-tambang-loa-kulu',
    nama: 'Bekas Kawasan Tambang Batubara Loa Kulu',
    nomorTercatat: {
      idRegnas: '',
      nomorSK: '',
      nomorInventaris: '',
      nomorLainnya: '',
    },
    foto: [],
    deskripsi:
      'Situs dan tinggalan struktur industri pertambangan lama di Kecamatan Loa Kulu, Kabupaten Kutai Kartanegara.',
    keteranganDetail: {
      jenisObjek: 'Struktur',
      statusHukum: 'ODCB',
      peringkatPenetapan: '',
      kabKota: 'Kab. Kutai Kartanegara',
      kecamatan: 'Loa Kulu',
      desaKelurahan: '',
      lokasiAlamat: '',
      periodisasi: '',
      bahanMaterial: '',
      dimensiUkuran: '',
      jumlahKoleksiWadah: '',
      kondisiFisik: '',
      statusPengelolaan: '',
      ancamanFisik: '',
      catatanKeterangan:
        'Terdapat selisih pencatatan tahun akhir tambang dalam dokumen 2020 (1968/1970 berbanding 1957).',
    },
    sumberDokumen: SOURCE_DOC_2020,
    tahunSumber: 2020,
    sumberHalaman: '',
    catatanStatusData:
      'Inkonsistensi kronologi internal 1968/1970 vs. 1957 dicatat sebagai bahan verifikasi arsip lanjutan.',
    verificationStatus: 'rujukan_dokumen_2020',
    etikaKunjungan:
      'Hindari mendekati bekas konstruksi industri yang tidak stabil tanpa pendampingan resmi.',
    koordinat: { lat: null, lng: null },
    mapVisibility: 'terkabur_ketat',
    radiusKaburKm: 6,
    mapsUrl: '',
    rawanPenjarahan: false,
    izinkanLensaAi: false,
    eraAcuanAi: '',
    promptAtmosferAi: '',
    featuredHome: false,
    updatedAt: '2026-12-27T00:00:00Z',
  },
  {
    id: 'jb-kukar-kutai-lama',
    nama: 'Situs Koridor Kutai Lama (Anggana)',
    nomorTercatat: {
      idRegnas: '',
      nomorSK: '',
      nomorInventaris: '',
      nomorLainnya: '',
    },
    foto: [],
    deskripsi:
      'Bagian cakupan wilayah kajian arkeologi dan cagar budaya di Desa/Kelurahan Kutai Lama, Kecamatan Anggana, Kabupaten Kutai Kartanegara.',
    keteranganDetail: {
      jenisObjek: 'Situs',
      statusHukum: 'ODCB',
      peringkatPenetapan: '',
      kabKota: 'Kab. Kutai Kartanegara',
      kecamatan: 'Anggana',
      desaKelurahan: 'Kutai Lama',
      lokasiAlamat: '',
      periodisasi: '',
      bahanMaterial: '',
      dimensiUkuran: '',
      jumlahKoleksiWadah: '',
      kondisiFisik: '',
      statusPengelolaan: '',
      ancamanFisik: '',
      catatanKeterangan: '',
    },
    sumberDokumen: SOURCE_DOC_2020,
    tahunSumber: 2020,
    sumberHalaman: '',
    catatanStatusData:
      'Rincian objek spesifik, halaman rujukan, foto asli, dan koordinat belum terisi.',
    verificationStatus: 'rujukan_dokumen_2020',
    etikaKunjungan:
      'Jaga keutuhan permukaan tanah dan struktur fisik situs; hindari penggalian atau pemindahan benda.',
    koordinat: { lat: null, lng: null },
    mapVisibility: 'terkabur_ketat',
    radiusKaburKm: 8,
    mapsUrl: '',
    rawanPenjarahan: true,
    izinkanLensaAi: false,
    eraAcuanAi: '',
    promptAtmosferAi: '',
    featuredHome: false,
    updatedAt: '2026-12-27T00:00:00Z',
  },
  {
    id: 'jb-kukar-kota-bangun',
    nama: 'Koridor Pendataan Kota Bangun',
    nomorTercatat: {
      idRegnas: '',
      nomorSK: '',
      nomorInventaris: '',
      nomorLainnya: '',
    },
    foto: [],
    deskripsi:
      'Wilayah cakupan pendataan awal koridor Daerah Aliran Sungai Mahakam di Kecamatan Kota Bangun, Kabupaten Kutai Kartanegara, sesuai ruang lingkup laporan 2020.',
    keteranganDetail: {
      jenisObjek: 'Kawasan',
      statusHukum: 'ODCB',
      peringkatPenetapan: '',
      kabKota: 'Kab. Kutai Kartanegara',
      kecamatan: 'Kota Bangun',
      desaKelurahan: '',
      lokasiAlamat: '',
      periodisasi: '',
      bahanMaterial: '',
      dimensiUkuran: '',
      jumlahKoleksiWadah: '',
      kondisiFisik: '',
      statusPengelolaan: '',
      ancamanFisik: '',
      catatanKeterangan: '',
    },
    sumberDokumen: SOURCE_DOC_2020,
    tahunSumber: 2020,
    sumberHalaman: '',
    catatanStatusData:
      'Entri induk wilayah; rincian objek fisik dapat ditambahkan per unit melalui Admin CMS.',
    verificationStatus: 'rujukan_dokumen_2020',
    etikaKunjungan:
      'Hormati ruang permukiman tepi sungai dan lindungi temuan fisik di posisi aslinya.',
    koordinat: { lat: null, lng: null },
    mapVisibility: 'terkabur_ketat',
    radiusKaburKm: 10,
    mapsUrl: '',
    rawanPenjarahan: false,
    izinkanLensaAi: false,
    eraAcuanAi: '',
    promptAtmosferAi: '',
    featuredHome: false,
    updatedAt: '2026-12-27T00:00:00Z',
  },
  {
    id: 'jb-smd-koridor-mahakam',
    nama: 'Koridor Cagar Budaya Tepian Mahakam Samarinda',
    nomorTercatat: {
      idRegnas: '',
      nomorSK: '',
      nomorInventaris: '',
      nomorLainnya: '',
    },
    foto: [],
    deskripsi:
      'Cakupan pendataan fisik cagar budaya di wilayah Kota Samarinda sepanjang Daerah Aliran Sungai Mahakam sebagaimana tercantum dalam cakupan studi BPCB Kalimantan Timur tahun 2020.',
    keteranganDetail: {
      jenisObjek: 'Kawasan',
      statusHukum: 'ODCB',
      peringkatPenetapan: '',
      kabKota: 'Kota Samarinda',
      kecamatan: '',
      desaKelurahan: '',
      lokasiAlamat: '',
      periodisasi: '',
      bahanMaterial: '',
      dimensiUkuran: '',
      jumlahKoleksiWadah: '',
      kondisiFisik: '',
      statusPengelolaan: '',
      ancamanFisik: '',
      catatanKeterangan: '',
    },
    sumberDokumen: SOURCE_DOC_2020,
    tahunSumber: 2020,
    sumberHalaman: '',
    catatanStatusData:
      'Daftar objek rinci Kota Samarinda menunggu unggahan naskah penuh PDF 2020 atau input terverifikasi Admin CMS.',
    verificationStatus: 'rujukan_dokumen_2020',
    etikaKunjungan:
      'Patuhi ketentuan akses publik pada setiap bangunan atau ruang ibadah yang dikunjungi.',
    koordinat: { lat: null, lng: null },
    mapVisibility: 'terkabur_ketat',
    radiusKaburKm: 6,
    mapsUrl: '',
    rawanPenjarahan: false,
    izinkanLensaAi: false,
    eraAcuanAi: '',
    promptAtmosferAi: '',
    featuredHome: false,
    updatedAt: '2026-12-27T00:00:00Z',
  },
];

export const SEED_ARTICLES: NewsArticle[] = [
  {
    id: 'kabar-metodologi-2020',
    judul: 'Catatan Lapangan Wilayah Kutai Kartanegara dan Samarinda (2020)',
    kategori: 'Kerja Lapangan',
    ringkasan:
      'Rangkuman kegiatan lapangan pendataan cagar budaya di wilayah Kota Samarinda dan Kabupaten Kutai Kartanegara.',
    isi:
      'Pendataan awal pada platform ini mencakup wilayah Kota Samarinda dan Kabupaten Kutai Kartanegara sebagai bagian dari cakupan arsip Provinsi Kalimantan Timur.\n\nDelapan kabupaten/kota lainnya di Provinsi Kalimantan Timur telah disiapkan pada struktur indeks untuk pendataan bertahap melalui Admin CMS.',
    tanggal: '2020-10-15',
    kabKota: 'Kab. Kutai Kartanegara',
    relatedHeritageId: 'jb-kukar-muara-kaman',
    sumberDokumen: SOURCE_DOC_2020,
    statusPublikasi: 'Publikasi',
    updatedAt: '2026-12-27T00:00:00Z',
  },
  {
    id: 'kabar-normalisasi-data',
    judul: 'Normalisasi Catatan Sumber dan Inkonsistensi Internal Dokumen 2020',
    kategori: 'Catatan Arsip',
    ringkasan:
      'Pencatatan terbuka atas sejumlah selisih angka dan tahun dalam naskah rujukan agar verifikasi lapangan dapat dilakukan secara presisi.',
    isi:
      'Selama proses kurasi awal ditemukan beberapa anomali redaksional yang perlu dicatat secara faktual:\n\n1. Rujukan dasar hukum dinormalisasi ke UU No. 11 Tahun 2010 tentang Cagar Budaya.\n2. Perbedaan pencatatan jumlah wadah tajau pada Situs Gunung Selendang (51 vs. 52).\n3. Perbedaan pencatatan jumlah staf pada Museum Mulawarman (13 vs. 12).\n4. Perbedaan tahun akhir operasional tambang Loa Kulu (1968/1970 vs. 1957).\n5. Kekeliruan penulisan nama wilayah dan sisa templat non-Kalimantan Timur pada naskah sumber telah dibersihkan sehingga seluruh indeks murni merujuk Provinsi Kalimantan Timur.',
    tanggal: '2026-12-27',
    kabKota: '',
    relatedHeritageId: 'jb-kukar-gunung-selendang',
    sumberDokumen: SOURCE_DOC_2020,
    statusPublikasi: 'Publikasi',
    updatedAt: '2026-12-27T00:00:00Z',
  },
  {
    id: 'kabar-batas-arsip',
    judul: 'Kejujuran Batas Bacaan Naskah dan Kebijakan Kolom Kosong',
    kategori: 'Metodologi',
    ringkasan:
      'Setiap kolom data yang belum tertulis pada dokumen sumber dikosongkan tanpa teks pengisi, koordinat tebakan, maupun foto palsu.',
    isi:
      'Platform ini menerapkan kebijakan ketat: kolom nomor SK, ID Regnas, koordinat GPS, dimensi, periodisasi, dan foto tidak boleh diisi dengan perkiraan. Seluruh entri berstatus ODCB atau rawan penjarahan otomatis menggunakan kebijakan zona terkabur sehingga koordinat presisi tidak bocor ke peta publik maupun berkas ekspor JSON publik.\n\nApabila naskah lengkap PDF laporan BPCB Kalimantan Timur 2020 telah diunggah untuk ditinjau menyeluruh, entri dapat dilengkapi secara bertahap melalui formulir Admin CMS empat bagian beserta sumber halaman dan kredit fotografer.',
    tanggal: '2026-12-27',
    kabKota: '',
    relatedHeritageId: '',
    sumberDokumen: SOURCE_DOC_2020,
    statusPublikasi: 'Publikasi',
    updatedAt: '2026-12-27T00:00:00Z',
  },
];

export const SEED_AI_PRESETS: AiPreset[] = [
  {
    id: 'preset-sepia-arsip',
    nama: 'Sepia Pelat Kaca',
    family: 'foto_jadul',
    eraLabel: 'Era 1900–1930-an',
    deskripsi: 'Rona sepia hangat dengan butiran perak halus menyerupai cetakan arsip awal abad ke-20.',
    promptInstruksi:
      'Early 20th-century archival sepia gelatin print with subtle tonal warmth, soft film grain, natural daylight, authentic framing.',
    toneFilter: 'sepia',
    aktif: true,
  },
  {
    id: 'preset-analog-70',
    nama: 'Kodachrome Hangat',
    family: 'foto_jadul',
    eraLabel: 'Era 1970-an',
    deskripsi: 'Warna analog hangat dengan kontras lembut khas dokumentasi lapangan era 1970-an.',
    promptInstruksi:
      '1970s documentary color slide film aesthetic, muted warm highlights, gentle natural grain, candid archival composition.',
    toneFilter: 'analog70',
    aktif: true,
  },
  {
    id: 'preset-monokrom',
    nama: 'Perak Hitam-Putih',
    family: 'foto_jadul',
    eraLabel: 'Era 1940–1950-an',
    deskripsi: 'Hitam-putih bergradasi tegas khas dokumentasi arsitektur dan sejarah lokal.',
    promptInstruksi:
      'Classic monochrome silver-gelatin documentary photograph, balanced shadow detail, timeless architectural tone.',
    toneFilter: 'monokrom',
    aktif: true,
  },
  {
    id: 'preset-karikatur-editorial',
    nama: 'Ilustrasi Editorial Warna',
    family: 'karikatur_editorial',
    eraLabel: 'Cetak Majalah Klasik',
    deskripsi: 'Ilustrasi bergaris tinta halus dan blok warna terbatas yang proporsional serta bermartabat.',
    promptInstruksi:
      'Respectful classic editorial magazine illustration with crisp ink contours and muted mineral color wash, balanced facial proportions.',
    toneFilter: 'karikatur_warna',
    aktif: true,
  },
  {
    id: 'preset-etsa',
    nama: 'Etsa Garis Tinta',
    family: 'karikatur_editorial',
    eraLabel: 'Sketsa Monograf',
    deskripsi: 'Arsir silang monokrom di atas kertas arsip krem menyerupai ilustrasi buku monograf arsitektur.',
    promptInstruksi:
      'Fine archival ink etching and cross-hatching sketch on warm cotton rag paper, museum monograph style.',
    toneFilter: 'etsa',
    aktif: true,
  },
  {
    id: 'preset-cat-air',
    nama: 'Cat Air Dokumenter',
    family: 'karikatur_editorial',
    eraLabel: 'Catatan Perjalanan',
    deskripsi: 'Sapuan cat air tipis di atas kertas hangat dengan garis pensil tipis untuk sketsa lapangan.',
    promptInstruksi:
      'Restrained documentary watercolor field sketch on textured archival paper with delicate graphite outline.',
    toneFilter: 'cat_air',
    aktif: true,
  },
];

export const SEED_STUDY_MATERIALS: import('../types/strata').StudyMaterialRecord[] = [];

export const DEFAULT_SETTINGS: SiteSettings = {
  siteName: 'Jejak Benua Heritage',
  siteTagline: 'Arsip Cagar Budaya • Kalimantan Timur',
  siteLogoUrl: '',
  siteLogoAlt: 'Logo Jejak Benua Heritage',
  heroLabel: 'Arsip Cagar Budaya • Kalimantan Timur',
  heroTitle: 'Arsip fisik dan lanskap sejarah di sepanjang Kalimantan Timur.',
  heroSubtitle:
    'Katalog terverifikasi, peta sebaran terhubung Google Maps, dan ruang kajian material untuk objek cagar budaya fisik di Kalimantan Timur.',
  heroCtaPrimary: 'Telusuri Indeks & Peta',
  heroCtaSecondary: 'Tentang Jejak Benua Heritage',
  heroImageSrc: '',
  heroImageCaption: '',
  heroImageCredit: '',
  homeFeaturedLabel: 'Katalog Kuratorial',
  homeFeaturedTitle: 'Pilihan Indeks',
  homeCategoriesLabel: 'UU No. 11 Tahun 2010',
  homeCategoriesTitle: 'Jelajahi Berdasarkan Kategori Fisik',
  homeCategoriesDesc:
    'Seluruh arsip dibatasi pada warisan budaya berwujud fisik dan spasial di Kalimantan Timur.',
  homeLabTitle: 'Ruang Kajian Material',
  homeLabDesc:
    'Lima perangkat interaktif untuk mempelajari pelapukan karst, pengaburan spasial ODCB, resonansi kayu ulin, struktur sambungan, dan pembacaan permukaan batu.',
  homeLensTitle: 'Lensa Waktu',
  homeLensDesc:
    'Studio visual untuk mengolah dokumentasi foto bergaya sepia, monokrom, atau etsa editorial dengan keterangan watermark arsip yang jujur.',
  homeNewsLabel: 'Jurnal Publikasi',
  homeNewsTitle: 'Kabar & Catatan Arsip',
  homeSupportTitle: 'Kontribusi Informasi & Catatan',
  homeSupportDesc: 'Bagikan kabar terbaru situs, catatan sejarah, atau dokumentasi arsip.',
  closingBannerLabel: 'Partisipasi Warga',
  closingBannerTitle: 'Menemukan objek bersejarah atau kerusakan fisik di Kalimantan Timur?',
  closingBannerDesc:
    'Kirimkan laporan resmi lengkap dengan nomor tiket pelacakan. Identitas dapat dirahasiakan melalui mode anonim.',
  bannerClosingUrl: '',
  bannerLabUrl: '',
  bannerAiLensUrl: '',
  bannerAboutUrl: '',
  bannerAduanUrl: '',
  bannerDonasiUrl: '',
  categoryImgBenda: '',
  categoryImgBangunan: '',
  categoryImgStruktur: '',
  categoryImgSitus: '',
  categoryImgKawasan: '',
  indexPageLabel: 'Arsip Cagar Budaya • Kalimantan Timur',
  indexPageTitle: 'Indeks & Peta Cagar Budaya',
  newsPageLabel: 'Jurnal & Dokumentasi',
  newsPageTitle: 'Kabar & Catatan Arsip',
  labPageLabel: 'Ruang Kajian · Khusus Anggota',
  labPageTitle: 'Ruang Kajian Material',
  labPageDesc:
    'Lima perangkat interaktif berbasis peramban untuk mempelajari mekanisme fisik pelapukan, proteksi koordinat ODCB, resonansi kayu ulin, konstruksi sambungan, dan pembacaan permukaan batu.',
  aiLensLabel: 'Studio Dokumentasi Kreatif · Canvas Lokal',
  aiLensTitle: 'Lensa Waktu',
  aiLensDesc:
    'Olahan visual bertema arsip masa lalu maupun ilustrasi editorial klasik dengan pengunci identitas wajah asli, hijab/penutup kepala, dan busana sopan.',
  reportPageLabel: 'Portal Aduan & Pelaporan Cagar Budaya',
  reportPageTitle: 'Layanan Aduan & Temuan ODCB',
  aboutPageLabel: 'Arsip Cagar Budaya · Kalimantan Timur',
  aboutPageTitle: 'Tentang Jejak Benua Heritage',
  aboutPageLead:
    'Platform arsip digital dan peta interaktif yang mendokumentasikan cagar budaya berwujud di Provinsi Kalimantan Timur. Situs ini hadir sebagai katalog publik bernuansa editorial klasik yang cepat, mudah diakses, serta terhubung dengan layanan Aduan, Kontribusi Informasi, dan Ruang Kajian.',
  aboutPurposeTitle: 'Apa Fungsi Website Ini?',
  aboutPurposeP1:
    'Menyediakan satu pintu indeks cagar budaya dari seluruh 10 kabupaten dan kota resmi di Provinsi Kalimantan Timur — Kota Samarinda, Balikpapan, Bontang, Kutai Kartanegara, Kutai Timur, Kutai Barat, Berau, Paser, Penajam Paser Utara, dan Mahakam Ulu.',
  aboutPurposeP2:
    'Mengacu pada UU No. 11 Tahun 2010, pendataan berfokus pada lima kategori warisan fisik dan spasial: Benda, Bangunan, Struktur, Situs, dan Kawasan, serta pencatatan Objek Diduga Cagar Budaya (ODCB).',
  aboutFeaturesTitle: 'Fitur Utama Platform',
  aboutParticipationTitle: 'Partisipasi & Kontribusi Pengetahuan',
  aboutAduanCardTitle: 'Layanan Aduan & ODCB',
  aboutAduanCardDesc:
    'Laporkan temuan diduga cagar budaya, kerusakan fisik, atau koreksi data secara profesional. Tersedia nomor tiket pelacakan dan opsi kirim sebagai Anonim.',
  aboutDonasiCardTitle: 'Kontribusi Informasi & Catatan',
  aboutDonasiCardDesc:
    'Bagikan informasi terbaru mengenai kondisi situs, catatan sejarah lisan, foto arsip lama, maupun referensi pustaka untuk memperkaya arsip Kalimantan Timur.',
  aboutText:
    'Jejak Benua Heritage menghimpun arsip, indeks, peta sebaran, dan kajian material warisan budaya fisik (Benda, Bangunan, Struktur, Situs, Kawasan, dan ODCB) di 10 Kabupaten/Kota Provinsi Kalimantan Timur.',
  contactInfo: 'Dikelola melalui Panel Admin Jejak Benua Heritage',
  footerNote:
    '© 2026 Jejak Benua Heritage · Arsip Cagar Budaya Provinsi Kalimantan Timur.',
  footerCredit: '',
  reportIntroText:
    'Sampaikan temuan objek diduga cagar budaya (ODCB), kerusakan fisik, ancaman vandalisme, atau koreksi data arsip. Identitas pelapor dapat disembunyikan melalui mode Anonim.',
  donationPageLabel: 'Partisipasi Pengetahuan & Arsip Warga',
  donationTitle: 'Kontribusi Informasi & Catatan Terbaru',
  donationDescription:
    'Sumbangkan informasi terbaru, catatan sejarah lokal, foto dokumentasi lawas, atau koreksi data objek cagar budaya di Provinsi Kalimantan Timur.',
  donationBankName: 'Informasi Terbaru · Catatan Sejarah · Foto Arsip · Koreksi Data',
  donationAccountNumber: '',
  donationAccountHolder: 'Tim Kurator Arsip Jejak Benua Heritage',
  donationQrisUrl: '',
  donationContactNote:
    'Setiap informasi dan catatan yang Anda kirimkan akan ditinjau oleh pengelola arsip sebelum dicatat ke katalog publik atau jurnal kabar.',
  enableAiLensTab: true,
  enableLabTab: true,
  enableDonationTab: true,
  customFontDisplay: 'Newsreader',
  customFontSans: 'IBM Plex Sans',
  customPrimaryColorLight: '#16483C',
  customPrimaryColorDark: '#67BEA6',
  customCanvasLight: '#F4EFE3',
  customCanvasDark: '#0E1311',
  updatedAt: '2026-12-27T00:00:00Z',
};

export function upgradeLegacyMonetarySettings(settings: SiteSettings): SiteSettings {
  const s = { ...settings };
  if (s.homeSupportTitle === 'Dukung Pelestarian Arsip') {
    s.homeSupportTitle = DEFAULT_SETTINGS.homeSupportTitle;
  }
  if (s.homeSupportDesc === 'Kontribusi untuk dokumentasi & perawatan data.') {
    s.homeSupportDesc = DEFAULT_SETTINGS.homeSupportDesc;
  }
  if (s.aboutParticipationTitle === 'Partisipasi & Dukungan Publik') {
    s.aboutParticipationTitle = DEFAULT_SETTINGS.aboutParticipationTitle;
  }
  if (s.aboutDonasiCardTitle === 'Donasi Pelestarian Arsip') {
    s.aboutDonasiCardTitle = DEFAULT_SETTINGS.aboutDonasiCardTitle;
  }
  if (s.aboutDonasiCardDesc.includes('keberlanjutan dokumentasi lapangan, digitalisasi katalog')) {
    s.aboutDonasiCardDesc = DEFAULT_SETTINGS.aboutDonasiCardDesc;
  }
  if (s.aboutPageLead.includes('Aduan, Donasi, dan Ruang Kajian')) {
    s.aboutPageLead = s.aboutPageLead.replace(
      'Aduan, Donasi, dan Ruang Kajian',
      'Aduan, Kontribusi Informasi, dan Ruang Kajian'
    );
  }
  if (s.donationPageLabel === 'Dukungan & Konservasi Arsip') {
    s.donationPageLabel = DEFAULT_SETTINGS.donationPageLabel;
  }
  if (s.donationTitle === 'Dukung Pelestarian & Digitalisasi Arsip') {
    s.donationTitle = DEFAULT_SETTINGS.donationTitle;
  }
  if (s.donationDescription.includes('biaya dokumentasi lapangan')) {
    s.donationDescription = DEFAULT_SETTINGS.donationDescription;
  }
  if (s.donationBankName.includes('isi melalui Admin CMS')) {
    s.donationBankName = DEFAULT_SETTINGS.donationBankName;
  }
  if (s.donationContactNote.includes('Setelah melakukan transfer')) {
    s.donationContactNote = DEFAULT_SETTINGS.donationContactNote;
  }
  return s;
}

export function createSeedSnapshot(): StrataStoreSnapshot {
  return {
    schemaVersion: '3.1.0',
    updatedAt: new Date().toISOString(),
    heritages: SEED_HERITAGES,
    articles: SEED_ARTICLES,
    aiPresets: SEED_AI_PRESETS,
    studyMaterials: SEED_STUDY_MATERIALS,
    settings: DEFAULT_SETTINGS,
  };
}
