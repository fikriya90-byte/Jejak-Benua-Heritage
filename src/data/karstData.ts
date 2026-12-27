import { KarstScenario, LocusMeta } from '../types/heritage';

export const KARST_LOCUS: LocusMeta = {
  lokusIlustratif: true,
  namaTipologi: {
    id: 'Dinding Gua Karst Tropis Basah',
    en: 'Humid Tropical Karst Cave Wall',
  },
  wilayahUmum: 'Tipologi Sangkulirang–Mangkalihat, Kalimantan Timur',
  kategori: ['Situs', 'Kawasan'],
  catatanRegistri: {
    id: 'Lokus ilustratif. Status penetapan resmi, zonasi, dan batas kawasan wajib diverifikasi langsung pada registri cagar budaya pemerintah.',
    en: 'Illustrative locus. Official designation status, zoning, and legal boundaries must be verified directly against the government heritage registry.',
  },
  statusVerifikasi: 'simulasi_edukatif',
};

export const KARST_SCENARIOS: KarstScenario[] = [
  {
    id: 'karst-q1',
    label: {
      id: 'Skenario 1 · Pembukaan Kanopi Tajuk',
      en: 'Scenario 1 · Canopy Opening Stress',
    },
    description: {
      id: 'Sebuah kawasan penyangga mengalami penurunan tutupan tajuk hingga 35%. Atur parameter kunjungan dan kelembapan agar estimasi kehilangan pigmen tetap di bawah 15% dalam 25 tahun.',
      en: 'A buffer zone drops to 35% canopy cover. Tune visitor load and humidity stability so conceptual pigment loss stays below 15% over 25 years.',
    },
    targetMaxLossPct: 15,
    hint: {
      id: 'Coba jaga indeks CO₂ kunjungan rendah (≤ 25) dan fluktuasi kelembapan tetap stabil (≤ 25) untuk menahan laju asam karbonat.',
      en: 'Try keeping visitor CO₂ load low (≤ 25) and humidity volatility stable (≤ 25) to slow carbonic acid stress.',
    },
    suggestedParams: {
      yearsAhead: 25,
      canopyCoverPct: 35,
      humidityVolatility: 70,
      co2LoadIndex: 75,
    },
    statusVerifikasi: 'simulasi_edukatif',
  },
  {
    id: 'karst-q2',
    label: {
      id: 'Skenario 2 · Kuota Daya Dukung Kunjungan',
      en: 'Scenario 2 · Carrying-Capacity Quota',
    },
    description: {
      id: 'Kunjungan massal akhir pekan mendorong indeks CO₂ ke 85. Temukan kombinasi tutupan vegetasi dan pembatasan kuota agar kehilangan pigmen < 15% dalam 25 tahun.',
      en: 'Mass weekend visits push the CO₂ index to 85. Find a combination of vegetation cover and quota limits that keeps pigment loss < 15% over 25 years.',
    },
    targetMaxLossPct: 15,
    hint: {
      id: 'Pemulihan tajuk penyangga (≥ 75%) perlu dipadukan dengan pembatasan kepadatan pengunjung agar iklim mikro kembali stabil.',
      en: 'Restoring buffer canopy (≥ 75%) must be paired with visitor quota limits so the microclimate stabilizes.',
    },
    suggestedParams: {
      yearsAhead: 25,
      canopyCoverPct: 50,
      humidityVolatility: 55,
      co2LoadIndex: 85,
    },
    statusVerifikasi: 'simulasi_edukatif',
  },
];

export const KARST_COST_ALLOCATION_DEMO = [
  {
    label: { id: 'Sensor iklim mikro & logging RH/CO₂', en: 'Microclimate sensors & RH/CO₂ logging' },
    sharePct: 40,
    note: { id: 'Simulasi informasi alokasi pemeliharaan fisik', en: 'Illustrative physical maintenance allocation' },
  },
  {
    label: { id: 'Penjaga zona penyangga & patroli vegetasi', en: 'Buffer zone stewardship & canopy patrol' },
    sharePct: 35,
    note: { id: 'Pencegahan bukaan lahan dan akses ilegal', en: 'Preventing clearing and unauthorized entry' },
  },
  {
    label: { id: 'Dokumentasi spektral berkala non-kontak', en: 'Periodic non-contact spectral documentation' },
    sharePct: 25,
    note: { id: 'Pemantauan baseline tanpa sentuhan fisik', en: 'Baseline tracking without physical contact' },
  },
];
