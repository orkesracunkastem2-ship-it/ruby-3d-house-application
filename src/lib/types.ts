export type AssetKind = "stock" | "custom";

export type StockCategory =
  | "Ruang Tamu"
  | "Kamar Tidur"
  | "Dapur & KM"
  | "Luar & Teras";

export interface StockAssetDef {
  id: string;
  name: string;
  category: StockCategory;
  width: number; // meter (sumbu X lokal)
  depth: number; // meter (sumbu Y lokal)
  height: number; // meter (sumbu Z lokal)
  price: number; // estimasi harga Rp / unit
  icon: string; // kunci ikon SVG
  desc: string;
  defaultTint?: string;
}

// Posisi menggunakan koordinat model Z-up (sama seperti SketchUp):
// x = ke kanan (lebar 5 m, 0..5), y = masuk ke dalam rumah (utara; dinding depan inti di y = 0),
// z = ketinggian alas objek relatif lantai selesai rumah (z = 0; tanah halaman di z = -0,15).
export interface Placement {
  uid: string;
  kind: AssetKind;
  assetId: string;
  name: string;
  x: number;
  y: number;
  z: number;
  rotDeg: number;
  widthM: number;
  depthM: number;
  heightM: number;
  tint?: string;
  price?: number;
}

export interface CustomAssetMeta {
  id: string;
  name: string;
  category: string;
  widthM: number;
  depthM: number;
  heightM: number;
  fileSize: number;
  thumbnail: string | null;
  createdAt?: string;
}

export interface SavedSceneRow {
  id: string;
  name: string;
  placements: Placement[];
  createdAt?: string;
}

export type SimMode = "in" | "out" | "loop" | "tour";

export type SimCameraMode = "follow" | "firstPerson" | "free";

export interface SimStatus {
  running: boolean;
  paused: boolean;
  mode: SimMode;
  phaseText: string;
  locationText: string;
  progress: number; // 0..100
  cycleCount: number;
}
