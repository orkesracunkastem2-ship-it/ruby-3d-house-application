import { Placement, StockAssetDef } from "./types";

// ============================================================================
// SPESIFIKASI FINAL — RUMAH SUBSIDI TIPE 30/60 "BLUE GABLE F1/19"
// Koordinat model Z-up (sama dengan SketchUp), satuan meter:
// X = lebar kavling dari kiri/Barat (0) ke kanan/Timur (5,0).
// Y = kedalaman masuk ke dalam rumah dari dinding depan bangunan inti (y = 0)
//     ke dinding belakang (y = 6,0). Halaman depan & jalan di y negatif.
// Z = ketinggian dari lantai rumah selesai (z = 0); tanah halaman di z = -0,15.
// ============================================================================

export const SPEC = {
  landW: 5.0, // lebar kavling 5,0 m
  landD: 12.0, // panjang kavling 12,0 m → 5 × 12 = 60 m² (LT 60)
  landYMin: -4.0, // batas depan kavling menghadap jalan
  landYMax: 8.0, // batas belakang kavling (-4 + 12 = 8)
  landZ: -0.15, // elevasi tanah halaman relatif lantai rumah

  houseW: 5.0, // lebar bangunan inti (X 0..5)
  houseD: 6.0, // panjang bangunan inti (Y 0..6) → 30 m² bangunan tertutup (LB 30)
  wallT: 0.15, // dinding luar 15 cm
  partT: 0.1, // partisi dalam 10 cm
  wallH: 2.7, // tinggi plafon gypsum 2,70 m
  plinthH: 0.35, // tinggi dinding abu di bawah jendela (plin)

  porchX2: 2.65, // lebar teras belakang = 2,65 m
  porchDepth: 1.2, // kedalaman teras terbuka di depan bangunan inti = 1,2 m

  blueX1: 2.65, // fasad biru kobalt mulai di X = 2,65
  blueX2: 4.2, // fasad biru lebar 1,55 m (2,65..4,20)
  rightStripX1: 4.2, // strip putih jendela sempit X 4,20..5,00 (0,80 m)

  ridgeX: 2.5, // puncak atap di tengah lebar bangunan
  ridgeZ: 4.15, // ketinggian puncak kuda-kuda ±4,15 m dari lantai
  overhangX: 0.35, // overhang atap samping kiri & kanan
  overhangFrontY: -1.3, // ujung atap depan menaungi teras
  roofBackY: 6.3, // ujung atap belakang

  openingFrameW: 0.05,
  transomZ: 1.9, // batas bawah transom kaca (tinggi daun pintu depan 1,90 m)
  lintelZ: 2.15, // tinggi kusen atas jendela & pintu utama 2,15 m
  sillZ: 0.35, // ambang jendela 0,35 m
} as const;

export function roofZAt(x: number): number {
  const halfSpan = SPEC.houseW / 2; // 2,5 m
  const dropPerMeter = (SPEC.ridgeZ - 2.8) / halfSpan; // 1,35 / 2,5 = 0,54
  return SPEC.ridgeZ - Math.abs(x - SPEC.ridgeX) * dropPerMeter;
}

export interface OpeningSpec {
  kind:
    | "roster"
    | "window"
    | "windowNarrow"
    | "windowBack"
    | "door"
    | "doorBath"
    | "vent"
    | "opening";
  a1: number;
  a2: number;
  z1: number;
  z2: number;
  doorId?: string;
}

export interface WallSeg {
  id: string;
  axis: "x" | "y"; // "x": memanjang sepanjang X pada y = pos; "y": memanjang sepanjang Y pada x = pos
  start: number;
  end: number;
  pos: number;
  thick: number;
  height: number;
  plinth?: boolean;
  openings: OpeningSpec[];
}

export const WALL_SEGS: WallSeg[] = [
  {
    id: "dinding-depan-rt",
    axis: "x",
    start: 0,
    end: 2.65,
    pos: 0,
    thick: SPEC.wallT,
    height: SPEC.wallH,
    plinth: true,
    openings: [
      { kind: "roster", a1: 0.2, a2: 0.45, z1: SPEC.sillZ, z2: SPEC.lintelZ },
      { kind: "window", a1: 0.45, a2: 1.7, z1: SPEC.sillZ, z2: SPEC.lintelZ },
      { kind: "door", a1: 1.75, a2: 2.55, z1: 0, z2: SPEC.lintelZ, doorId: "main" },
    ],
  },
  {
    id: "dinding-depan-kanan",
    axis: "x",
    start: 2.65,
    end: 5.0,
    pos: 0,
    thick: SPEC.wallT,
    height: SPEC.wallH,
    plinth: true,
    openings: [
      { kind: "windowNarrow", a1: 4.3, a2: 4.8, z1: SPEC.sillZ, z2: SPEC.lintelZ },
    ],
  },
  {
    id: "dinding-kiri",
    axis: "y",
    start: 0.15,
    end: 6.0,
    pos: 0,
    thick: SPEC.wallT,
    height: SPEC.wallH,
    plinth: true,
    openings: [],
  },
  {
    id: "dinding-kanan",
    axis: "y",
    start: 0.15,
    end: 6.0,
    pos: 4.85,
    thick: SPEC.wallT,
    height: SPEC.wallH,
    plinth: true,
    openings: [],
  },
  {
    id: "dinding-belakang",
    axis: "x",
    start: 0.15,
    end: 4.85,
    pos: 5.85,
    thick: SPEC.wallT,
    height: SPEC.wallH,
    plinth: true,
    openings: [
      { kind: "windowBack", a1: 0.6, a2: 1.8, z1: 0.5, z2: SPEC.lintelZ },
      { kind: "windowBack", a1: 3.15, a2: 4.35, z1: 0.5, z2: SPEC.lintelZ },
    ],
  },
  // Dinding H_kt (depan kamar tidur & utara KM): dua pintu kamar kusen hitam bersebelahan!
  {
    id: "partisi-depan-kamar",
    axis: "x",
    start: 0.15,
    end: 4.85,
    pos: 3.1,
    thick: SPEC.partT,
    height: SPEC.wallH,
    openings: [
      { kind: "door", a1: 1.58, a2: 2.38, z1: 0, z2: 2.2, doorId: "kt1" },
      { kind: "door", a1: 2.62, a2: 3.42, z1: 0, z2: 2.2, doorId: "kt2" },
    ],
  },
  // Partisi tengah antara Kamar Tidur 1 dan Kamar Tidur 2
  {
    id: "partisi-antar-kt",
    axis: "y",
    start: 3.2,
    end: 5.85,
    pos: 2.45,
    thick: SPEC.partT,
    height: SPEC.wallH,
    openings: [],
  },
  // Partisi Kamar Mandi (interior KM: X 3,55..4,85 = 1,30 m; Y 1,50..3,10 = 1,60 m)
  {
    id: "partisi-kiri-km",
    axis: "y",
    start: 1.5,
    end: 3.1,
    pos: 3.45,
    thick: SPEC.partT,
    height: SPEC.wallH,
    openings: [],
  },
  {
    id: "partisi-depan-km",
    axis: "x",
    start: 3.45,
    end: 4.85,
    pos: 1.4,
    thick: SPEC.partT,
    height: SPEC.wallH,
    openings: [
      { kind: "doorBath", a1: 3.62, a2: 4.42, z1: 0, z2: 2.0, doorId: "bath" },
      { kind: "vent", a1: 3.87, a2: 4.17, z1: 2.2, z2: 2.5 },
    ],
  },
];

export interface DoorSpec {
  id: string;
  name: string;
  hingeX: number;
  hingeY: number;
  baseZ: number;
  centerX: number; // titik pusat lubang untuk sensor auto-open
  centerY: number;
  leafW: number;
  leafH: number;
  leafT: number;
  baseAngleDeg: number;
  swingSign: number;
  defaultOpenDeg: number;
  frameColor: string;
  leafColor: string;
  style: "mainSilver" | "bedroom" | "bath" | "back";
}

export const DOORS: DoorSpec[] = [
  {
    id: "main",
    name: "Pintu Utama",
    hingeX: 1.79,
    hingeY: 0.075,
    baseZ: 0,
    centerX: 2.15,
    centerY: 0.075,
    leafW: 0.73,
    leafH: 1.88,
    leafT: 0.045,
    baseAngleDeg: 0,
    swingSign: 1, // buka ke dalam ruang tamu (+Y)
    defaultOpenDeg: 0, // tampil tertutup di fasad awal seperti Foto 2
    frameColor: "#1B1D20",
    leafColor: "#202327",
    style: "mainSilver",
  },
  {
    id: "kt1",
    name: "Pintu Kamar Tidur 1",
    hingeX: 1.61,
    hingeY: 3.15,
    baseZ: 0,
    centerX: 1.98,
    centerY: 3.15,
    leafW: 0.72,
    leafH: 1.92,
    leafT: 0.04,
    baseAngleDeg: 0,
    swingSign: 1, // buka ke dalam kamar (+Y)
    defaultOpenDeg: 72,
    frameColor: "#1B1D20",
    leafColor: "#24272B",
    style: "bedroom",
  },
  {
    id: "kt2",
    name: "Pintu Kamar Tidur 2",
    hingeX: 3.38,
    hingeY: 3.15,
    baseZ: 0,
    centerX: 3.02,
    centerY: 3.15,
    leafW: 0.72,
    leafH: 1.92,
    leafT: 0.04,
    baseAngleDeg: 180,
    swingSign: -1, // buka ke dalam kamar (+Y)
    defaultOpenDeg: 72,
    frameColor: "#1B1D20",
    leafColor: "#24272B",
    style: "bedroom",
  },
  {
    id: "bath",
    name: "Pintu Kamar Mandi",
    hingeX: 3.65,
    hingeY: 1.45,
    baseZ: 0,
    centerX: 4.02,
    centerY: 1.45,
    leafW: 0.73,
    leafH: 1.95,
    leafT: 0.035,
    baseAngleDeg: 0,
    swingSign: 1, // buka ke dalam KM (+Y)
    defaultOpenDeg: 35,
    frameColor: "#D8D8D2",
    leafColor: "#ECECE6",
    style: "bath",
  },
];

export interface RoomInfo {
  id: string;
  name: string;
  dimsText: string;
  areaText?: string;
  labelX: number;
  labelY: number;
  fontSize?: number;
}

// Label ruangan untuk Denah 2D (posisi labelX/Y dalam koordinat model Z-up)
export const ROOM_LABELS: RoomInfo[] = [
  { id: "lbl-teras", name: "Teras", dimsText: "2,65 × 1,20 m", areaText: "3,18 m²", labelX: 1.32, labelY: -0.58 },
  { id: "lbl-rt", name: "Ruang Tamu / Keluarga", dimsText: "Open-plan 3,30 × 2,95 m", areaText: "9,74 m²", labelX: 2.28, labelY: 1.35, fontSize: 13 },
  { id: "lbl-dapur", name: "Dapur", dimsText: "Meja 1,25 m", labelX: 0.78, labelY: 2.24, fontSize: 11 },
  { id: "lbl-kt1", name: "Kamar Tidur 1", dimsText: "2,30 × 2,65 m", areaText: "6,10 m²", labelX: 1.3, labelY: 3.95, fontSize: 12 },
  { id: "lbl-kt2", name: "Kamar Tidur 2", dimsText: "2,30 × 2,65 m", areaText: "6,10 m²", labelX: 3.7, labelY: 3.98, fontSize: 12 },
  { id: "lbl-km", name: "K. Mandi", dimsText: "1,30×1,6 m", areaText: "2,08 m²", labelX: 4.2, labelY: 2.22, fontSize: 9 },
];

// Tabel ruangan fungsional untuk panel estimasi ukuran
export const ROOM_TABLE: { name: string; dims: string; area: string; desc: string }[] = [
  { name: "Ruang Tamu / Keluarga (open-plan)", dims: "3,30 m × 2,95 m", area: "±9,74 m²", desc: "Menyatu dengan koridor ke dapur & pintu-pintu kamar" },
  { name: "Kamar Tidur 1 (belakang kiri)", dims: "2,30 m × 2,65 m", area: "6,10 m²", desc: "Muat kasur 120 cm + lemari 2 pintu, jendela belakang 1,20 m" },
  { name: "Kamar Tidur 2 (belakang kanan)", dims: "2,30 m × 2,65 m", area: "6,10 m²", desc: "Muat kasur 120 cm + lemari 2 pintu, jendela belakang 1,20 m" },
  { name: "Kamar Mandi", dims: "1,30 m × 1,60 m", area: "2,08 m²", desc: "Dinding abu gelap, kloset jongkok, lubang angin 30×30 cm di atas pintu" },
  { name: "Dapur (zona open-plan)", dims: "Meja kerja 1,25 × 0,58 m", area: "±3,1 m² area kerja", desc: "Berada di sepanjang dinding depan kamar tidur, terbuka ke ruang keluarga" },
  { name: "Teras Depan (di bawah kanopi)", dims: "2,65 m × 1,20 m", area: "3,18 m²", desc: "Beratap kanopi datar putih; di luar LB 30 m² bangunan tertutup" },
];

export function formatM(v: number): string {
  return v.toFixed(2).replace(".", ",").replace(",00", "");
}

export const STOCK_ASSETS: StockAssetDef[] = [
  // Ruang Tamu
  { id: "sofa2", name: "Sofa 2 Dudukan", category: "Ruang Tamu", width: 1.5, depth: 0.8, height: 0.78, price: 1850000, icon: "sofa", desc: "Sofa minimalis 150×80 cm, kain krem", defaultTint: "#B8A58E" },
  { id: "sofa1", name: "Sofa Single", category: "Ruang Tamu", width: 0.82, depth: 0.8, height: 0.78, price: 850000, icon: "armchair", desc: "Kursi santai 82×80 cm", defaultTint: "#9AA8B8" },
  { id: "coffee_table", name: "Meja Tamu", category: "Ruang Tamu", width: 0.8, depth: 0.5, height: 0.42, price: 450000, icon: "table", desc: "Meja kopi kayu minimalis 80×50 cm" },
  { id: "tv_console", name: "Meja TV + TV 32\"", category: "Ruang Tamu", width: 1.1, depth: 0.36, height: 1.25, price: 2100000, icon: "tv", desc: "Kabinet TV 110 cm + TV LED 32 inci", defaultTint: "#5B4632" },
  { id: "dining_table", name: "Meja Makan", category: "Ruang Tamu", width: 1.2, depth: 0.75, height: 0.75, price: 950000, icon: "dining", desc: "Meja makan kayu 120×75 cm" },
  { id: "chair", name: "Kursi Makan", category: "Ruang Tamu", width: 0.45, depth: 0.45, height: 0.88, price: 275000, icon: "chair", desc: "Kursi makan 45×45 cm", defaultTint: "#8A5A36" },
  { id: "bookshelf", name: "Rak Buku / Sekat", category: "Ruang Tamu", width: 0.8, depth: 0.3, height: 1.8, price: 650000, icon: "shelf", desc: "Rak terbuka 5 susun 80×30 cm" },

  // Kamar Tidur
  { id: "bed_single", name: "Kasur Single 120", category: "Kamar Tidur", width: 1.2, depth: 2.0, height: 0.95, price: 1650000, icon: "bed", desc: "Rangka tempat tidur + kasur 120×200 cm", defaultTint: "#6C8EBF" },
  { id: "bed_double", name: "Kasur Double 160", category: "Kamar Tidur", width: 1.6, depth: 2.0, height: 0.95, price: 2400000, icon: "bed", desc: "Rangka tempat tidur + kasur 160×200 cm", defaultTint: "#8FA3B8" },
  { id: "wardrobe", name: "Lemari 2 Pintu", category: "Kamar Tidur", width: 0.8, depth: 0.55, height: 1.95, price: 1900000, icon: "wardrobe", desc: "Lemari pakaian kayu 80×55 cm", defaultTint: "#7C5C40" },
  { id: "wardrobe3", name: "Lemari 3 Pintu", category: "Kamar Tidur", width: 1.2, depth: 0.58, height: 2.0, price: 2650000, icon: "wardrobe", desc: "Lemari pakaian besar 120 cm", defaultTint: "#8B6B4E" },
  { id: "dressing", name: "Meja Rias", category: "Kamar Tidur", width: 0.8, depth: 0.4, height: 1.45, price: 750000, icon: "mirror", desc: "Meja rias dengan cermin 80 cm" },

  // Dapur & KM
  { id: "kitchen_set", name: "Meja Dapur Portable", category: "Dapur & KM", width: 1.2, depth: 0.55, height: 0.9, price: 1750000, icon: "stove", desc: "Meja dapur + kompor 2 tungku" },
  { id: "fridge", name: "Kulkas 1 Pintu", category: "Dapur & KM", width: 0.55, depth: 0.6, height: 1.45, price: 2100000, icon: "fridge", desc: "Kulkas 150 liter ukuran 55×60 cm" },
  { id: "dispenser", name: "Dispenser Galon", category: "Dapur & KM", width: 0.32, depth: 0.34, height: 1.25, price: 650000, icon: "dispenser", desc: "Dispenser air + galon isi ulang 19 L" },
  { id: "mesin_cuci", name: "Mesin Cuci 1 Tabung", category: "Dapur & KM", width: 0.52, depth: 0.54, height: 0.86, price: 1650000, icon: "washer", desc: "Mesin cuci bukaan atas kapasitas 7 kg" },
  { id: "bak_mandi", name: "Bak Air / Bak Mandi", category: "Dapur & KM", width: 0.6, depth: 0.6, height: 0.65, price: 480000, icon: "tub", desc: "Bak air kotak kamar mandi 60 cm" },

  // Luar & Teras
  { id: "kursi_teras", name: "Kursi Teras Santai", category: "Luar & Teras", width: 0.55, depth: 0.55, height: 0.88, price: 325000, icon: "chair", desc: "Kursi rotan 55 cm", defaultTint: "#8C6D46" },
  { id: "meja_teras", name: "Meja Teras Bulat", category: "Luar & Teras", width: 0.6, depth: 0.6, height: 0.7, price: 375000, icon: "table", desc: "Meja teras diameter 60 cm" },
  { id: "motor", name: "Motor Matic", category: "Luar & Teras", width: 0.68, depth: 1.8, height: 1.12, price: 17500000, icon: "motor", desc: "Motor skuter matic ukuran 180×68 cm", defaultTint: "#2B2E33" },
  { id: "plant_pot", name: "Tanaman Hias Pot", category: "Luar & Teras", width: 0.42, depth: 0.42, height: 0.9, price: 85000, icon: "plant", desc: "Tanaman hidup dalam pot diameter 28 cm" },
  { id: "drying_rack", name: "Rak Jemuran Lipat", category: "Luar & Teras", width: 1.4, depth: 0.6, height: 1.35, price: 320000, icon: "rack", desc: "Rak jemuran aluminium/baja 140 cm" },
];

export const STOCK_MAP: Record<string, StockAssetDef> = Object.fromEntries(
  STOCK_ASSETS.map((s) => [s.id, s])
);

export const DEFAULT_PLACEMENTS: Placement[] = [
  // Ruang Tamu / Keluarga terbuka (X 0,15..3,45, Y 0,15..3,10)
  // Sofa menempel dinding Barat (X = 0,15) menghadap Timur
  { uid: "p-sofa-1", kind: "stock", assetId: "sofa2", name: "Sofa 2 Dudukan", x: 0.58, y: 1.25, z: 0, rotDeg: 90, widthM: 1.5, depthM: 0.8, heightM: 0.78, tint: "#B8A58E", price: 1850000 },
  // Meja tamu kecil 50×50 cm tepat di depan sofa
  { uid: "p-meja-tamu", kind: "stock", assetId: "coffee_table", name: "Meja Tamu", x: 1.24, y: 1.25, z: 0, rotDeg: 0, widthM: 0.5, depthM: 0.5, heightM: 0.4, price: 450000 },
  // Meja TV menempel dinding dalam depan di belakang panel biru (Y = 0,15), layar menghadap Utara ke dalam
  { uid: "p-tv-1", kind: "stock", assetId: "tv_console", name: "Meja TV + TV 32\"", x: 3.35, y: 0.36, z: 0, rotDeg: 180, widthM: 1.1, depthM: 0.36, heightM: 1.25, tint: "#5B4632", price: 2100000 },
  // Kamar Tidur 1 (interior X 0,15..2,45, Y 3,20..5,85): kasur menempel dinding Barat bagian utara
  { uid: "p-kasur-kt1", kind: "stock", assetId: "bed_single", name: "Kasur Single 120", x: 1.18, y: 5.05, z: 0, rotDeg: 90, widthM: 1.2, depthM: 2.0, heightM: 0.95, tint: "#6C8EBF", price: 1650000 },
  // Lemari menempel dinding Selatan kamar kiri pintu KT1 (X 0,20..1,00; Y 3,23..3,78)
  { uid: "p-lemari-kt1", kind: "stock", assetId: "wardrobe", name: "Lemari 2 Pintu", x: 0.6, y: 3.5, z: 0, rotDeg: 180, widthM: 0.8, depthM: 0.55, heightM: 1.95, tint: "#7C5C40", price: 1900000 },
  // Kamar Tidur 2 (interior X 2,55..4,85, Y 3,20..5,85): kasur menempel partisi kiri bagian utara
  { uid: "p-kasur-kt2", kind: "stock", assetId: "bed_single", name: "Kasur Single 120", x: 3.58, y: 5.05, z: 0, rotDeg: 90, widthM: 1.2, depthM: 2.0, heightM: 0.95, tint: "#8FA3B8", price: 1650000 },
  // Lemari menempel dinding Selatan kamar kanan pintu KT2 (X 3,92..4,72; Y 3,23..3,78)
  { uid: "p-lemari-kt2", kind: "stock", assetId: "wardrobe", name: "Lemari 2 Pintu", x: 4.32, y: 3.5, z: 0, rotDeg: 180, widthM: 0.8, depthM: 0.55, heightM: 1.95, tint: "#8B6B4E", price: 1900000 },
  // Teras & Halaman (tidak mengganggu jalur simulasi)
  { uid: "p-kursi-teras", kind: "stock", assetId: "kursi_teras", name: "Kursi Teras Santai", x: 0.65, y: -0.62, z: 0, rotDeg: 0, widthM: 0.55, depthM: 0.55, heightM: 0.88, tint: "#8C6D46", price: 325000 },
  { uid: "p-pot-depan", kind: "stock", assetId: "plant_pot", name: "Tanaman Hias Pot", x: 0.65, y: -2.5, z: -0.15, rotDeg: 0, widthM: 0.42, depthM: 0.42, heightM: 0.9, price: 85000 },
  { uid: "p-motor-1", kind: "stock", assetId: "motor", name: "Motor Matic", x: 3.85, y: -2.6, z: -0.15, rotDeg: 62, widthM: 0.68, depthM: 1.8, heightM: 1.12, tint: "#2B2E33", price: 17500000 },
  { uid: "p-jemuran", kind: "stock", assetId: "drying_rack", name: "Rak Jemuran Lipat", x: 2.5, y: 7.1, z: -0.15, rotDeg: 0, widthM: 1.4, depthM: 0.6, heightM: 1.35, price: 320000 },
];

// Graf simulasi keluar-masuk — jalur sudah diverifikasi bebas tembok & furnitur default
export interface SimNode {
  id: string;
  label: string;
  x: number;
  y: number;
  z: number;
}

export const SIM_NODES: SimNode[] = [
  { id: "street", label: "Jalan Lingkungan Depan", x: 2.15, y: -5.4, z: -0.15 },
  { id: "yardGate", label: "Jalur Paving Halaman Depan", x: 2.15, y: -3.7, z: -0.138 },
  { id: "yardNear", label: "Halaman Depan", x: 2.15, y: -1.85, z: -0.138 },
  { id: "stepMid", label: "Anak Tangga Teras", x: 2.15, y: -1.34, z: -0.06 },
  { id: "porch", label: "Teras Depan", x: 2.15, y: -0.6, z: 0 },
  { id: "frontDoorOut", label: "Depan Pintu Utama", x: 2.15, y: -0.2, z: 0 },
  { id: "frontDoorThru", label: "Ambang Pintu Utama", x: 2.15, y: 0.08, z: 0 },
  { id: "rtEntry", label: "Ruang Tamu (baru masuk)", x: 2.05, y: 0.55, z: 0 },
  { id: "rtMain", label: "Ruang Tamu Keluarga", x: 2.05, y: 1.75, z: 0 },
  { id: "kt1DoorOut", label: "Depan Pintu Kamar Tidur 1", x: 1.98, y: 2.85, z: 0 },
  { id: "kt1DoorThru", label: "Pintu Kamar Tidur 1", x: 1.98, y: 3.15, z: 0 },
  { id: "kt1Spot", label: "Kamar Tidur 1", x: 1.98, y: 3.98, z: 0 },
  { id: "kt2DoorOut", label: "Depan Pintu Kamar Tidur 2", x: 3.02, y: 2.75, z: 0 },
  { id: "kt2DoorThru", label: "Pintu Kamar Tidur 2", x: 2.95, y: 3.15, z: 0 },
  { id: "kt2Spot", label: "Kamar Tidur 2", x: 2.95, y: 4.02, z: 0 },
  { id: "rtEast", label: "Ruang Keluarga (area timur)", x: 2.9, y: 1.1, z: 0 },
  { id: "kmDoorOut", label: "Depan Pintu Kamar Mandi", x: 4.12, y: 1.1, z: 0 },
  { id: "kmDoorThru", label: "Pintu Kamar Mandi", x: 4.12, y: 1.45, z: 0 },
  { id: "kmSpot", label: "Kamar Mandi", x: 3.95, y: 2.02, z: 0 },
  { id: "dapurSpot", label: "Dapur (di depan meja kerja)", x: 1.25, y: 2.18, z: 0 },
];

export const SIM_EDGES: [string, string][] = [
  ["street", "yardGate"],
  ["yardGate", "yardNear"],
  ["yardNear", "stepMid"],
  ["stepMid", "porch"],
  ["porch", "frontDoorOut"],
  ["frontDoorOut", "frontDoorThru"],
  ["frontDoorThru", "rtEntry"],
  ["rtEntry", "rtMain"],
  ["rtMain", "kt1DoorOut"],
  ["kt1DoorOut", "kt1DoorThru"],
  ["kt1DoorThru", "kt1Spot"],
  ["rtMain", "kt2DoorOut"],
  ["kt2DoorOut", "kt2DoorThru"],
  ["kt2DoorThru", "kt2Spot"],
  ["rtMain", "rtEast"],
  ["rtEast", "kmDoorOut"],
  ["kmDoorOut", "kmDoorThru"],
  ["kmDoorThru", "kmSpot"],
  ["rtMain", "dapurSpot"],
];

export const SIM_DESTINATIONS: { id: string; name: string; nodeId: string }[] = [
  { id: "ruang_tamu", name: "Ruang Tamu Keluarga", nodeId: "rtMain" },
  { id: "kt1", name: "Kamar Tidur 1", nodeId: "kt1Spot" },
  { id: "kt2", name: "Kamar Tidur 2", nodeId: "kt2Spot" },
  { id: "dapur", name: "Dapur", nodeId: "dapurSpot" },
  { id: "km", name: "Kamar Mandi", nodeId: "kmSpot" },
];

export function findSimPath(startId: string, endId: string): SimNode[] {
  const map = new Map(SIM_NODES.map((n) => [n.id, n]));
  const dist: Record<string, number> = {};
  const prev: Record<string, string | null> = {};
  const unvisited = new Set(SIM_NODES.map((n) => n.id));
  SIM_NODES.forEach((n) => {
    dist[n.id] = Infinity;
    prev[n.id] = null;
  });
  dist[startId] = 0;
  while (unvisited.size) {
    let u: string | null = null;
    let best = Infinity;
    unvisited.forEach((id) => {
      if (dist[id] < best) {
        best = dist[id];
        u = id;
      }
    });
    if (u === null || best === Infinity) break;
    const curId = u as string;
    unvisited.delete(curId);
    if (curId === endId) break;
    SIM_EDGES.forEach(([a, b]) => {
      let other: string | null = null;
      if (a === curId) other = b;
      else if (b === curId) other = a;
      if (other && unvisited.has(other)) {
        const na = map.get(curId)!;
        const nb = map.get(other)!;
        const w = Math.hypot(na.x - nb.x, na.y - nb.y, na.z - nb.z);
        if (dist[curId] + w < dist[other]) {
          dist[other] = dist[curId] + w;
          prev[other] = curId;
        }
      }
    });
  }
  const out: SimNode[] = [];
  let cur: string | null = endId;
  while (cur) {
    const node = map.get(cur);
    if (!node) break;
    out.unshift(node);
    cur = prev[cur];
  }
  return out;
}

// Rute jelajah semua ruangan (berawal & berakhir di jalan depan supaya siklis kontinu)
export function findTourRoute(roomNodeId: string): SimNode[] {
  const legs: string[][] = [
    ["street", roomNodeId],
    [roomNodeId, "dapurSpot"],
    ["dapurSpot", "kt1Spot"],
    ["kt1Spot", "kt2Spot"],
    ["kt2Spot", "kmSpot"],
    ["kmSpot", "street"],
  ];
  // Pastikan pasangan tidak berarti sama (khusus bila roomNodeId sama dengan salah satu)
  const chain: SimNode[] = [];
  const extraSeq: string[] = [];
  legs.forEach((l) => {
    l.forEach((id) => {
      if (extraSeq.length === 0 || extraSeq[extraSeq.length - 1] !== id) extraSeq.push(id);
    });
  });
  void chain;
  for (let i = 0; i < extraSeq.length - 1; i++) {
    const part = findSimPath(extraSeq[i], extraSeq[i + 1]);
    if (part.length > 1) {
      if (chain.length === 0) chain.push(...part);
      else chain.push(...part.slice(1));
    } else if (part.length === 1 && chain.length === 0) {
      chain.push(part[0]);
    }
  }
  return chain;
}

export interface CameraPreset {
  id: string;
  name: string;
  pos: [number, number, number]; // (x, y, zTinggi) koordinat model lokal
  target: [number, number, number];
  hideRoof?: boolean;
}

export const CAMERA_PRESETS: CameraPreset[] = [
  { id: "hero", name: "Fasad Deretan (Foto 10)", pos: [-3.2, -7.6, 2.95], target: [2.45, 0.3, 1.85] },
  { id: "front", name: "Tampak Depan (Foto 2)", pos: [2.5, -8.6, 1.85], target: [2.5, 0, 2.0] },
  { id: "porch", name: "Teras & Pintu F1/19", pos: [1.4, -4.5, 1.6], target: [2.0, 0.2, 1.2] },
  { id: "top", name: "Denah Atas (Tanpa Atap)", pos: [2.5, -1.5, 16.5], target: [2.5, 2.4, 0], hideRoof: true },
  { id: "living", name: "Dalam Ruang Tamu (Foto 6)", pos: [2.05, 2.5, 1.55], target: [1.65, -0.3, 1.2] },
  { id: "rooms", name: "2 Pintu Kamar (Foto 3)", pos: [2.5, 0.35, 1.52], target: [2.5, 3.15, 1.2] },
  { id: "bedroom", name: "Kamar & Jendela (Foto 4)", pos: [1.1, 3.55, 1.48], target: [1.2, 5.85, 1.0], hideRoof: false },
  { id: "bath", name: "Kamar Mandi (Foto 1)", pos: [3.8, 1.7, 1.5], target: [4.45, 2.85, 0.35], hideRoof: false },
];

export interface CostItem {
  id: string;
  name: string;
  unit: string;
  qty: number;
  unitPrice: number;
  note: string;
}

export function getDefaultConstructionCosts(): CostItem[] {
  const landPerimeter = 2 * (SPEC.houseW + SPEC.houseD); // 22 m
  const innerWallTotal = 4.7 + 2.65 + 1.6 + 1.4; // partisi depan kamar 4,70 m + antar kamar 2,65 m + partisi KM 3,0 m = 10,45 m
  const wallVolumeArea = (landPerimeter + innerWallTotal) * SPEC.wallH - 15.2; // luas muka dikurangi bukaan
  const plasterPaintArea = Math.round(wallVolumeArea * 2);
  const halfRun = SPEC.ridgeX + SPEC.overhangX; // 2,85 m
  const zEdge = roofZAt(-SPEC.overhangX);
  const rise = SPEC.ridgeZ - zEdge;
  const slopeLen = Math.hypot(halfRun, rise);
  const roofLenY = SPEC.roofBackY - SPEC.overhangFrontY; // 7,6 m
  const roofArea = 2 * slopeLen * roofLenY;
  const ceilingArea = SPEC.houseW * SPEC.houseD + 2.65 * 1.2; // 30 + 3,18 = 33,18 m²

  return [
    { id: "pondasi", name: "Pondasi batu kali, sloof & balok bawah", unit: "m'", qty: Math.round(landPerimeter + innerWallTotal), unitPrice: 285000, note: "Batu kali + sloof beton bertulang (keliling 22 m + partisi)" },
    { id: "bata", name: "Pasangan dinding bata ringan/batako + plester aci", unit: "m²", qty: Math.round(wallVolumeArea), unitPrice: 138000, note: "Dinding luar tebal 15 cm, partisi kamar & KM 10 cm" },
    { id: "atap", name: "Rangka atap baja ringan + genteng metal pasir abu gelap + lisplang putih", unit: "m²", qty: Math.round(roofArea * 10) / 10, unitPrice: 195000, note: "Kemiringan ±28°, overhang samping 35 cm, atap depan menaungi teras" },
    { id: "plafon", name: "Plafon gypsum 9 mm rangka hollow", unit: "m²", qty: Math.round(ceilingArea * 10) / 10, unitPrice: 115000, note: "Plafon datar tinggi 2,70 m (sesuai foto Foto 8)" },
    { id: "lantai", name: "Keramik lantai 40×40 cm (utama/teras) & keramik kasar KM", unit: "m²", qty: Math.round(ceilingArea * 10) / 10, unitPrice: 105000, note: "Lantai abu muda seperti foto interior" },
    { id: "pintu-utama", name: "Pintu utama aluminium hitam 5 lis perak + kusen & bovenlicht", unit: "unit", qty: 1, unitPrice: 2450000, note: "Ciri khas pintu fasad di Foto 2" },
    { id: "pintu-kamar", name: "Pintu kamar aluminium hitam + kusen transom (bovenlicht)", unit: "unit", qty: 2, unitPrice: 1250000, note: "Dua pintu bersebelahan seperti Foto 3" },
    { id: "pintu-km", name: "Pintu kamar mandi kusen putih/abu terang + daun PVC/panel", unit: "unit", qty: 1, unitPrice: 900000, note: "Sesuai kusen terang pada Foto 5 & Foto 7" },
    { id: "jendela", name: "Jendela aluminium hitam + kaca + transom (4 jendela)", unit: "m²", qty: 5.15, unitPrice: 650000, note: "Jendela tamu 1,25 m (1,8 m² termasuk transom), sempit 0,50 m, 2 jendela belakang 1,20 m" },
    { id: "roster", name: "Roster beton putih/krem motif segitiga", unit: "m²", qty: 0.45, unitPrice: 380000, note: "Strip roster 25 cm di sebelah kiri jendela ruang tamu" },
    { id: "sanitair", name: "Sanitair KM: kloset jongkok, kran, floor drain, pipa PVC & septik", unit: "paket", qty: 1, unitPrice: 4200000, note: "Kloset jongkok & lantai abu gelap sesuai Foto 1 & 11" },
    { id: "dapur-bangunan", name: "Meja dapur keramik/beton 1,25 m + kompor 2 tungku + wastafel & pipa air", unit: "paket", qty: 1, unitPrice: 3600000, note: "Built-in dapur keramik dengan rak atas" },
    { id: "cat", name: "Pengecatan tembok (putih, biru kobalt fasad & plin abu) & plafon", unit: "m²", qty: plasterPaintArea, unitPrice: 34000, note: "Estimasi luas muka dinding dikali 2 sisi" },
    { id: "halaman", name: "Undakan teras, lantai kerja & paving jalan setapak", unit: "m²", qty: 6.5, unitPrice: 105000, note: "Paving depan & area servis teras" },
    { id: "pagar", name: "Pagar batako abu halaman belakang & samping belakang", unit: "m²", qty: 10.5, unitPrice: 125000, note: "Batas belakang 5 m + samping 2 m (seperti batako di foto)" },
    { id: "listrik", name: "Instalasi listrik, titik lampu, sakelar & stopkontak + meteran", unit: "paket", qty: 1, unitPrice: 5200000, note: "Termasuk meteran di dinding biru" },
  ];
}

export const DESIGNER_NOTES: { title: string; detail: string }[] = [
  { title: "Kavling 5 × 12 m (LT 60 m²)", detail: "Lebar muka 5,0 m mengikuti deretan gable biru berulang pada Foto 10. Panjang kavling 12,0 m dibagi menjadi: 4,0 m zona depan dari batas jalan sampai dinding bangunan inti (termasuk teras beratap 1,2 m di dalamnya dan sisa halaman rumput/paving 2,8 m), 6,0 m bangunan inti, dan 2,0 m halaman belakang untuk jemuran. Total 4,0 + 6,0 + 2,0 = 12,0 m (5 × 12 = 60 m²)." },
  { title: "LB 30 m² (Bangunan Inti 5 × 6 m)", detail: "Angka 30 m² pada tipe subsidi ini merupakan luas bangunan inti tertutup 5,0 m × 6,0 m. Teras terbuka 2,65 × 1,20 m (3,18 m²) di mukanya ditambahkan berkanopi datar putih terpisah sehingga seluruh lantai berlapis keramik (dalam + teras) berjumlah ±33,2 m²." },
  { title: "Fasad Sesuai Foto 2 & 10", detail: "Kanopi datar putih berfascia tebal dan lampu bulat di bawahnya. Susunan di dinding belakang teras dari kiri: pilar putih 20 cm, strip roster beton krem 25 cm (9 blok lubang segitiga), jendela kaca geser aluminium hitam 1,25 m, dan pintu hitam bergaris 5 lis aluminium perak dalam satu kusen transom (dengan aksen garis biru muda sisa selotip kaca seperti di foto!). Bidang biru kobalt 1,55 m dari lantai sampai gable, kotak kWh meter di sisinya, lalu jendela sempit 0,50 m dengan kanopi kecil putih di atasnya." },
  { title: "Interior Terang, Plafon 2,70 m", detail: "Tinggi plafon gypsum 2,70 m sesuai jarak tembok putih di atas kusen transom pada Foto 3. Dua pintu kamar menggunakan kusen aluminium hitam dengan palang transom pada Z 1,95 m dan kusen atas Z 2,20 m. Kamar Tidur 1 dan 2 masing-masing 2,30 × 2,65 m, memakai keramik 40×40 cm, cukup untuk kasur 120 cm + lemari 2 pintu yang posisinya sudah diatur bebas dari pintu." },
  { title: "Kamar Mandi & Dapur", detail: "Kamar mandi 1,30 × 1,60 m bergaya persis Foto 1 & Foto 11: dinding aci abu gelap, lantai keramik kasar abu kecil, kloset jongkok putih di sudut, pipa PVC, kran, dan floor drain. Lubang ventilasi kotak 30×30 cm dibuat tembus tepat di atas pintu KM mengikuti Foto 5 & Foto 7. Meja dapur keramik 1,25 m lengkap dengan kompor 2 tungku dan wastafel diletakkan menempel dinding polos di sebelah kiri pintu kamar sehingga tidak menutup pintu mana pun." },
];
