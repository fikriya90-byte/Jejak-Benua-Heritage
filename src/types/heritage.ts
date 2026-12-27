/**
 * Kontrak tipe ketat Jejak Benua Heritage (Perangkat Kajian Material)
 * Berbasis kategori fisik dan spasial UU No. 11 Tahun 2010 (Cagar Budaya & ODCB).
 */

export type Language = 'id' | 'en';
export type AudienceMode = 'jelajah' | 'investigasi';
export type ThemeMode = 'light' | 'dark' | 'auto';

export type CagarBudayaCategory =
  | 'Benda'
  | 'Bangunan'
  | 'Struktur'
  | 'Situs'
  | 'Kawasan'
  | 'ODCB';

export type VerificationStatus =
  | 'terverifikasi'
  | 'demonstrasi'
  | 'simulasi_edukatif'
  | 'belum_tervalidasi';

export type PhysicalAuthenticity =
  | 'ASLI'
  | 'REPLIKA KONSERVASI'
  | 'PENANDA IN-SITU'
  | 'CONTOH DEMO';

export interface BilingualText {
  id: string;
  en: string;
}

export interface LocusMeta {
  lokusIlustratif: true;
  namaTipologi: BilingualText;
  wilayahUmum: string;
  kategori: CagarBudayaCategory[];
  catatanRegistri: BilingualText;
  statusVerifikasi: VerificationStatus;
}

/* ---------- Modul 1: Karst ---------- */

export interface KarstParameters {
  yearsAhead: number; // 0..25
  canopyCoverPct: number; // 20..90
  humidityVolatility: number; // 0 (stabil) .. 100 (ekstrem)
  co2LoadIndex: number; // 10 (dibatasi) .. 100 (massal)
}

export interface KarstScenario {
  id: string;
  label: BilingualText;
  description: BilingualText;
  targetMaxLossPct: number;
  hint: BilingualText;
  suggestedParams: KarstParameters;
  statusVerifikasi: VerificationStatus;
}

/* ---------- Modul 2: Grid Forensik & Kartu Benda ---------- */

export interface GridCell {
  code: string; // e.g., KT-A1
  row: number; // 0..4
  col: number; // 0..5
  zoneType: 'publik_aman' | 'redacted' | 'sungai' | 'penyangga';
  label: BilingualText;
  summary: BilingualText;
  redactionReason?: BilingualText;
  linkedCardCodes?: string[];
  statusVerifikasi: VerificationStatus;
}

export interface ProvenanceStep {
  period: string;
  event: BilingualText;
  undocumentedGap?: boolean;
}

export interface ForensicCard {
  kode: string;
  judul: BilingualText;
  kategori: CagarBudayaCategory;
  gridCode: string;
  keaslianFisik: PhysicalAuthenticity;
  statusHukum: BilingualText;
  material: BilingualText;
  dimensiIlustratif: string;
  deskripsiSingkat: BilingualText;
  catatanKonteks: BilingualText;
  provenance: ProvenanceStep[];
  lokusIlustratif: true;
  statusVerifikasi: VerificationStatus;
  hashPayloadVersion: string;
}

export interface OdcbDecisionOption {
  id: string;
  label: BilingualText;
  isRecommended: boolean;
  consequence: BilingualText;
  stratigraphyImpact: BilingualText;
}

export interface OdcbStep {
  stepNumber: number;
  prompt: BilingualText;
  options: OdcbDecisionOption[];
}

/* ---------- Modul 3: Akustik & Resonansi Kayu ---------- */

export type AcousticRoomId = 'open_air' | 'ulin_interior' | 'modern_concrete';
export type AcousticStimulusId = 'wood_tap' | 'plank_footstep' | 'sirap_rain';
export type TimberZoneId = 'base' | 'mid' | 'top';

export interface AcousticRoomProfile {
  id: AcousticRoomId;
  name: BilingualText;
  description: BilingualText;
  rt60ApproxSec: number; // simulasi edukatif
  hfAbsorption: number; // 0..1
  wallReflectivity: number; // 0..1
  statusVerifikasi: VerificationStatus;
}

export interface WoodSectionSample {
  id: string;
  code: string; // e.g., A, B, C or zone id
  zone?: TimberZoneId;
  label: BilingualText;
  elevationDesc: BilingualText;
  fundamentalHz: number;
  decayRate: number;
  splitPeakRatio: number; // 0 = solid, >0.35 = hollow / decayed core simulation
  noiseFloor: number;
  moistureRisk: 'rendah' | 'sedang' | 'tinggi';
  isMostUrgent?: boolean;
  interpretation: BilingualText;
  statusVerifikasi: VerificationStatus;
}

/* ---------- Modul 4: Anatomi Struktur & Detektif Patologi ---------- */

export interface StructureLayer {
  id: 'roof' | 'wall' | 'frame' | 'foundation';
  index: number;
  name: BilingualText;
  role: BilingualText;
  materialNote: BilingualText;
  failureRisk: BilingualText;
}

export interface PathologyOption {
  id: string;
  label: BilingualText;
  isCorrect: boolean;
  feedback: BilingualText;
}

export interface PathologyCase {
  id: string;
  title: BilingualText;
  elementType: BilingualText;
  scenario: BilingualText;
  question: BilingualText;
  diagramType: 'cement_mortar' | 'steel_fastener' | 'sealed_ventilation';
  correctSummary: BilingualText;
  conservationAction: BilingualText;
  options: PathologyOption[];
  statusVerifikasi: VerificationStatus;
}

/* ---------- Modul 5: RTI Epigrafi & Stratigrafi Sungai ---------- */

export interface EpiAnnotation {
  id: string;
  kind: 'erosi_alami' | 'vandalisme' | 'retak_struktur' | 'area_aus_tidak_direkonstruksi';
  label: BilingualText;
  description: BilingualText;
  // Normalised coordinates 0..1 on synthetic procedural tablet
  x: number;
  y: number;
  w: number;
  h: number;
  statusVerifikasi: VerificationStatus;
}

export interface RiverLayerNote {
  id: string;
  label: BilingualText;
  detail: BilingualText;
  statusVerifikasi: VerificationStatus;
}

/* ---------- Glosarium ---------- */

export interface GlossaryEntry {
  term: string;
  shortDef: BilingualText;
  legalOrScienceNote: BilingualText;
}

/* ---------- State Lokal & Adapter ---------- */

export interface FieldNote {
  id: string;
  createdAt: string;
  moduleKey: string;
  text: string;
}

export interface UserProgress {
  karstQuizzesPassed: string[];
  odcbCompleted: boolean;
  acousticChallengeSolved: boolean;
  pathologySolved: string[];
  notes: FieldNote[];
}

export interface DatasetBundle {
  schemaVersion: string;
  exportedAt: string;
  notice: string;
  karstScenarios: KarstScenario[];
  gridCells: GridCell[];
  forensicCards: ForensicCard[];
  woodSamplesChallenge: WoodSectionSample[];
  pathologyCases: PathologyCase[];
  epiAnnotations: EpiAnnotation[];
}

export type RouteState =
  | { page: 'home' }
  | { page: 'module'; moduleId: 'karst' | 'grid-forensik' | 'akustik' | 'struktur' | 'epigrafi' }
  | { page: 'card'; kode: string }
  | { page: 'adapter' }
  | { page: 'print' };
