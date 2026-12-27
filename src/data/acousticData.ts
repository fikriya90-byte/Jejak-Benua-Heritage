import { AcousticRoomProfile, LocusMeta, WoodSectionSample } from '../types/heritage';

export const ACOUSTIC_LOCUS: LocusMeta = {
  lokusIlustratif: true,
  namaTipologi: {
    id: 'Interior Bangunan Kayu Ulin Bersejarah',
    en: 'Historic Ulin Timber Building Interior',
  },
  wilayahUmum: 'Tipologi Masjid & Rumah Panggung Kayu Ulin (mis. Samarinda Seberang / tepi Sungai Mahakam)',
  kategori: ['Bangunan'],
  catatanRegistri: {
    id: 'Profil akustik dan kurva resonansi dihitung secara matematis di memori untuk simulasi edukatif—bukan hasil ukur lapangan resmi.',
    en: 'Acoustic profiles and resonance curves are mathematically synthesized in memory for education—not official field measurements.',
  },
  statusVerifikasi: 'simulasi_edukatif',
};

export const ACOUSTIC_ROOMS: AcousticRoomProfile[] = [
  {
    id: 'open_air',
    name: { id: 'Ruang Terbuka Netral', en: 'Neutral Open Air' },
    description: {
      id: 'Referensi kering tanpa pantulan dinding besar untuk membandingkan bunyi uji fisik dasar.',
      en: 'Dry reference with minimal enclosure reflections to baseline neutral physical test sounds.',
    },
    rt60ApproxSec: 0.18,
    hfAbsorption: 0.85,
    wallReflectivity: 0.12,
    statusVerifikasi: 'simulasi_edukatif',
  },
  {
    id: 'ulin_interior',
    name: { id: 'Simulasi Interior Kayu Ulin Tua', en: 'Simulated Aged Ulin Interior' },
    description: {
      id: 'Pantulan sedang-hangat dengan redaman frekuensi tinggi akibat papan kayu ulin, tiang berongga udara, dan atap sirap bercelah.',
      en: 'Warm moderate decay with high-frequency damping from ironwood planks, ventilated columns, and slatted sirap shingles.',
    },
    rt60ApproxSec: 0.82,
    hfAbsorption: 0.56,
    wallReflectivity: 0.58,
    statusVerifikasi: 'simulasi_edukatif',
  },
  {
    id: 'modern_concrete',
    name: { id: 'Simulasi Ruang Beton Modern', en: 'Simulated Modern Concrete Room' },
    description: {
      id: 'Gema panjang dan pantulan keras frekuensi tinggi karena dinding masif kedap serap dan lantai keras rata.',
      en: 'Long reverberation and harsh high-frequency slap from rigid low-absorption concrete walls and smooth floors.',
    },
    rt60ApproxSec: 1.95,
    hfAbsorption: 0.16,
    wallReflectivity: 0.88,
    statusVerifikasi: 'simulasi_edukatif',
  },
];

export const TIMBER_ZONE_SAMPLES: WoodSectionSample[] = [
  {
    id: 'zone-base',
    code: 'Z-1',
    zone: 'base',
    label: { id: 'Pangkal (Dekat Tanah Lembap)', en: 'Base (Near Damp Ground)' },
    elevationDesc: { id: '± 0–60 cm dari muka tanah / pasang', en: '± 0–60 cm above ground / tide line' },
    fundamentalHz: 268,
    decayRate: 4.1,
    splitPeakRatio: 0.62,
    noiseFloor: 0.08,
    moistureRisk: 'tinggi',
    interpretation: {
      id: 'Simulasi anomali rongga/pelapukan inti: frekuensi fundamental bergeser turun dan muncul puncak ganda (split peak) akibat kekakuan penampang tidak seragam.',
      en: 'Simulated core cavity/decay anomaly: fundamental frequency shifts downward with split peaks due to uneven cross-sectional stiffness.',
    },
    statusVerifikasi: 'simulasi_edukatif',
  },
  {
    id: 'zone-mid',
    code: 'Z-2',
    zone: 'mid',
    label: { id: 'Tengah (Sirkulasi Udara)', en: 'Mid-Shaft (Air Circulation)' },
    elevationDesc: { id: '± 120–240 cm di atas lantai', en: '± 120–240 cm above floor level' },
    fundamentalHz: 465,
    decayRate: 8.6,
    splitPeakRatio: 0.08,
    noiseFloor: 0.02,
    moistureRisk: 'rendah',
    interpretation: {
      id: 'Simulasi serat padat sehat: puncak fundamental tinggi, tunggal, dan waktu redaman rapat serta bersih.',
      en: 'Simulated dense sound timber: single sharp high fundamental peak with tight, clean decay.',
    },
    statusVerifikasi: 'simulasi_edukatif',
  },
  {
    id: 'zone-top',
    code: 'Z-3',
    zone: 'top',
    label: { id: 'Atas (Sambungan Atap)', en: 'Upper (Roof Joinery)' },
    elevationDesc: { id: 'Dekat tumpuan balok & sirap', en: 'Near tie-beam & sirap interface' },
    fundamentalHz: 392,
    decayRate: 6.4,
    splitPeakRatio: 0.24,
    noiseFloor: 0.04,
    moistureRisk: 'sedang',
    interpretation: {
      id: 'Simulasi perubahan ringan: sedikit pelebaran puncak karena potensi rembesan atap lokal dan beban sambungan pasak.',
      en: 'Simulated mild shift: slight peak broadening reflecting potential localized roof drip and joinery stress.',
    },
    statusVerifikasi: 'simulasi_edukatif',
  },
];

export const ACOUSTIC_CHALLENGE_SAMPLES: WoodSectionSample[] = [
  {
    id: 'sample-a',
    code: 'A',
    label: { id: 'Sampel Tiang A', en: 'Post Sample A' },
    elevationDesc: { id: 'Tinggi uji 130 cm · anonim', en: 'Test height 130 cm · blind' },
    fundamentalHz: 452,
    decayRate: 8.2,
    splitPeakRatio: 0.1,
    noiseFloor: 0.025,
    moistureRisk: 'rendah',
    isMostUrgent: false,
    interpretation: {
      id: 'Puncak resonansi tajam dan tunggal di ~452 Hz menandakan perambatan getaran yang merata pada model simulasi.',
      en: 'Sharp single resonance peak near ~452 Hz indicates uniform simulated vibration transfer.',
    },
    statusVerifikasi: 'simulasi_edukatif',
  },
  {
    id: 'sample-b',
    code: 'B',
    label: { id: 'Sampel Tiang B', en: 'Post Sample B' },
    elevationDesc: { id: 'Tinggi uji 40 cm · anonim', en: 'Test height 40 cm · blind' },
    fundamentalHz: 254,
    decayRate: 3.9,
    splitPeakRatio: 0.68,
    noiseFloor: 0.09,
    moistureRisk: 'tinggi',
    isMostUrgent: true,
    interpretation: {
      id: 'Pergeseran frekuensi turun ke ~254 Hz disertai pecahan puncak (split peak) menunjukkan prioritas tertinggi untuk inspeksi konservator lanjutan.',
      en: 'Downward frequency shift to ~254 Hz paired with split peaks flags the highest priority for follow-up conservator inspection.',
    },
    statusVerifikasi: 'simulasi_edukatif',
  },
  {
    id: 'sample-c',
    code: 'C',
    label: { id: 'Sampel Tiang C', en: 'Post Sample C' },
    elevationDesc: { id: 'Tinggi uji 210 cm · anonim', en: 'Test height 210 cm · blind' },
    fundamentalHz: 388,
    decayRate: 6.2,
    splitPeakRatio: 0.25,
    noiseFloor: 0.045,
    moistureRisk: 'sedang',
    isMostUrgent: false,
    interpretation: {
      id: 'Anomali ringan: layak dicatat dalam pemantauan berkala, namun tidak semendesak sampel B.',
      en: 'Mild anomaly: worth logging for routine monitoring, though less urgent than sample B.',
    },
    statusVerifikasi: 'simulasi_edukatif',
  },
];
