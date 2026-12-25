// Komposisi geometri aset stock dalam fraksi ukuran objek.
// Sistem koordinat lokal objek (Z-up):
// - Titik (x=0, y=0) adalah pusat alas objek.
// - fx = posisi pusat X bagian dalam satuan fraksi lebar W (-0.5 s/d +0.5)
// - fy = posisi pusat Y bagian dalam satuan fraksi dalam D (-0.5 s/d +0.5)
// - fz = ketinggian alas bagian dari alas objek (fraksi tinggi H)
// - fw, fd, fh = lebar, dalam, tinggi bagian dalam fraksi W, D, H
// Arah hadap model umum: -Y lokal (depan sofa / pintu lemari / layar TV menghadap -Y).
// Khusus tempat tidur: headboard berada di +Y lokal.

export interface StockPart {
  fx: number;
  fy: number;
  fz: number;
  fw: number;
  fd: number;
  fh: number;
  color: string;
  tintable?: boolean;
  cyl?: boolean; // silinder sumbu Z vertikal, radius = min(fw*W, fd*D)/2
  rough?: number; // kekasaran material 0..1 (opsional)
}

const WOOD = "#8B6647";
const WOOD_DARK = "#5F4530";
const WOOD_LIGHT = "#C7A67E";
const WHITE = "#EFEFF0";
const DARK = "#23262B";
const METAL = "#BFC5CC";
const STEEL = "#8E959E";

export const STOCK_PARTS: Record<string, StockPart[]> = {
  sofa2: [
    { fx: 0, fy: 0, fz: 0.0, fw: 0.96, fd: 0.94, fh: 0.09, color: DARK }, // kaki/basis
    { fx: 0, fy: 0.02, fz: 0.08, fw: 1.0, fd: 0.98, fh: 0.25, color: "", tintable: true }, // badan bawah
    { fx: -0.45, fy: 0.03, fz: 0.32, fw: 0.1, fd: 0.96, fh: 0.42, color: "", tintable: true }, // lengan kiri
    { fx: 0.45, fy: 0.03, fz: 0.32, fw: 0.1, fd: 0.96, fh: 0.42, color: "", tintable: true }, // lengan kanan
    { fx: 0, fy: 0.41, fz: 0.32, fw: 0.82, fd: 0.2, fh: 0.68, color: "", tintable: true }, // sandaran belakang (+Y)
    { fx: -0.2, fy: -0.08, fz: 0.32, fw: 0.38, fd: 0.68, fh: 0.16, color: "#D6CCBD" }, // dudukan kiri
    { fx: 0.2, fy: -0.08, fz: 0.32, fw: 0.38, fd: 0.68, fh: 0.16, color: "#D6CCBD" }, // dudukan kanan
    { fx: -0.2, fy: 0.27, fz: 0.44, fw: 0.37, fd: 0.12, fh: 0.42, color: "#DCD3C5" }, // bantal sandaran
    { fx: 0.2, fy: 0.27, fz: 0.44, fw: 0.37, fd: 0.12, fh: 0.42, color: "#DCD3C5" },
  ],
  sofa1: [
    { fx: 0, fy: 0, fz: 0, fw: 0.95, fd: 0.95, fh: 0.09, color: DARK },
    { fx: 0, fy: 0.02, fz: 0.08, fw: 1.0, fd: 0.98, fh: 0.25, color: "", tintable: true },
    { fx: -0.44, fy: 0.03, fz: 0.32, fw: 0.12, fd: 0.96, fh: 0.42, color: "", tintable: true },
    { fx: 0.44, fy: 0.03, fz: 0.32, fw: 0.12, fd: 0.96, fh: 0.42, color: "", tintable: true },
    { fx: 0, fy: 0.41, fz: 0.32, fw: 0.78, fd: 0.2, fh: 0.68, color: "", tintable: true },
    { fx: 0, fy: -0.08, fz: 0.32, fw: 0.76, fd: 0.68, fh: 0.16, color: "#DCE3EB" },
  ],
  coffee_table: [
    { fx: 0, fy: 0, fz: 0.85, fw: 1.0, fd: 1.0, fh: 0.15, color: WOOD },
    { fx: -0.43, fy: -0.4, fz: 0, fw: 0.07, fd: 0.08, fh: 0.85, color: WOOD_DARK },
    { fx: 0.43, fy: -0.4, fz: 0, fw: 0.07, fd: 0.08, fh: 0.85, color: WOOD_DARK },
    { fx: -0.43, fy: 0.4, fz: 0, fw: 0.07, fd: 0.08, fh: 0.85, color: WOOD_DARK },
    { fx: 0.43, fy: 0.4, fz: 0, fw: 0.07, fd: 0.08, fh: 0.85, color: WOOD_DARK },
  ],
  tv_console: [
    { fx: 0, fy: 0, fz: 0, fw: 1.0, fd: 1.0, fh: 0.32, color: "", tintable: true }, // kabinet TV
    { fx: -0.42, fy: -0.42, fz: 0, fw: 0.06, fd: 0.08, fh: 0.05, color: DARK },
    { fx: 0.42, fy: -0.42, fz: 0, fw: 0.06, fd: 0.08, fh: 0.05, color: DARK },
    { fx: -0.2, fy: -0.48, fz: 0.08, fw: 0.02, fd: 0.04, fh: 0.18, color: METAL }, // garis pintu kabinet
    { fx: 0.2, fy: -0.48, fz: 0.08, fw: 0.02, fd: 0.04, fh: 0.18, color: METAL },
    { fx: 0, fy: 0.05, fz: 0.32, fw: 0.22, fd: 0.16, fh: 0.07, color: DARK }, // kaki TV
    { fx: 0, fy: 0.05, fz: 0.39, fw: 0.72, fd: 0.06, fh: 0.61, color: "#15181D" }, // body TV 32"
    { fx: 0, fy: 0.015, fz: 0.41, fw: 0.69, fd: 0.01, fh: 0.56, color: "#27333F", rough: 0.25 }, // layar
  ],
  dining_table: [
    { fx: 0, fy: 0, fz: 0.92, fw: 1.0, fd: 1.0, fh: 0.08, color: WOOD },
    { fx: -0.44, fy: -0.42, fz: 0, fw: 0.06, fd: 0.07, fh: 0.92, color: WOOD_DARK },
    { fx: 0.44, fy: -0.42, fz: 0, fw: 0.06, fd: 0.07, fh: 0.92, color: WOOD_DARK },
    { fx: -0.44, fy: 0.42, fz: 0, fw: 0.06, fd: 0.07, fh: 0.92, color: WOOD_DARK },
    { fx: 0.44, fy: 0.42, fz: 0, fw: 0.06, fd: 0.07, fh: 0.92, color: WOOD_DARK },
  ],
  chair: [
    { fx: 0, fy: 0, fz: 0.48, fw: 1.0, fd: 1.0, fh: 0.08, color: "", tintable: true },
    { fx: -0.42, fy: -0.4, fz: 0, fw: 0.1, fd: 0.1, fh: 0.48, color: DARK },
    { fx: 0.42, fy: -0.4, fz: 0, fw: 0.1, fd: 0.1, fh: 0.48, color: DARK },
    { fx: -0.42, fy: 0.4, fz: 0, fw: 0.1, fd: 0.1, fh: 0.48, color: DARK },
    { fx: 0.42, fy: 0.4, fz: 0, fw: 0.1, fd: 0.1, fh: 0.48, color: DARK },
    { fx: 0, fy: 0.44, fz: 0.54, fw: 0.96, fd: 0.1, fh: 0.46, color: "", tintable: true }, // sandaran kursi (+Y)
  ],
  bookshelf: [
    { fx: -0.46, fy: 0, fz: 0, fw: 0.08, fd: 1.0, fh: 1.0, color: WOOD },
    { fx: 0.46, fy: 0, fz: 0, fw: 0.08, fd: 1.0, fh: 1.0, color: WOOD },
    { fx: 0, fy: 0.46, fz: 0, fw: 0.86, fd: 0.08, fh: 1.0, color: WOOD_DARK },
    { fx: 0, fy: 0, fz: 0, fw: 1.0, fd: 1.0, fh: 0.04, color: WOOD },
    { fx: 0, fy: 0, fz: 0.24, fw: 1.0, fd: 1.0, fh: 0.04, color: WOOD },
    { fx: 0, fy: 0, fz: 0.48, fw: 1.0, fd: 1.0, fh: 0.04, color: WOOD },
    { fx: 0, fy: 0, fz: 0.72, fw: 1.0, fd: 1.0, fh: 0.04, color: WOOD },
    { fx: 0, fy: 0, fz: 0.96, fw: 1.0, fd: 1.0, fh: 0.04, color: WOOD },
    { fx: -0.2, fy: 0, fz: 0.04, fw: 0.25, fd: 0.65, fh: 0.18, color: "#B85C4B" },
    { fx: 0.15, fy: 0.04, fz: 0.28, fw: 0.3, fd: 0.6, fh: 0.17, color: "#4F749E" },
    { fx: -0.12, fy: 0, fz: 0.52, fw: 0.32, fd: 0.6, fh: 0.17, color: "#7B9B67" },
  ],
  bed_single: [
    { fx: 0, fy: 0, fz: 0.0, fw: 0.96, fd: 0.98, fh: 0.08, color: WOOD_DARK }, // kaki
    { fx: 0, fy: 0, fz: 0.08, fw: 1.0, fd: 1.0, fh: 0.2, color: WOOD }, // rangka tempat tidur
    { fx: 0, fy: 0.485, fz: 0.08, fw: 1.0, fd: 0.05, fh: 0.92, color: WOOD_DARK }, // headboard di +Y lokal
    { fx: 0, fy: -0.01, fz: 0.28, fw: 0.96, fd: 0.96, fh: 0.23, color: "#F3F2EE" }, // kasur busa
    { fx: 0, fy: -0.22, fz: 0.5, fw: 0.97, fd: 0.55, fh: 0.03, color: "", tintable: true }, // selimut berwarna
    { fx: 0, fy: 0.33, fz: 0.51, fw: 0.72, fd: 0.18, fh: 0.11, color: "#FFFFFF" }, // bantal putih
  ],
  bed_double: [
    { fx: 0, fy: 0, fz: 0.0, fw: 0.96, fd: 0.98, fh: 0.08, color: WOOD_DARK },
    { fx: 0, fy: 0, fz: 0.08, fw: 1.0, fd: 1.0, fh: 0.2, color: WOOD },
    { fx: 0, fy: 0.485, fz: 0.08, fw: 1.0, fd: 0.05, fh: 0.92, color: WOOD_DARK },
    { fx: 0, fy: -0.01, fz: 0.28, fw: 0.96, fd: 0.96, fh: 0.23, color: "#F3F2EE" },
    { fx: 0, fy: -0.22, fz: 0.5, fw: 0.97, fd: 0.55, fh: 0.03, color: "", tintable: true },
    { fx: -0.23, fy: 0.33, fz: 0.51, fw: 0.36, fd: 0.18, fh: 0.11, color: "#FFFFFF" },
    { fx: 0.23, fy: 0.33, fz: 0.51, fw: 0.36, fd: 0.18, fh: 0.11, color: "#FFFFFF" },
  ],
  wardrobe: [
    { fx: 0, fy: 0, fz: 0.03, fw: 1.0, fd: 1.0, fh: 0.94, color: "", tintable: true },
    { fx: 0, fy: 0, fz: 0, fw: 1.0, fd: 0.94, fh: 0.03, color: WOOD_DARK }, // kaki
    { fx: 0, fy: 0, fz: 0.97, fw: 1.02, fd: 1.02, fh: 0.03, color: WOOD_DARK }, // topi lemari
    // Pintu menghadap -Y lokal (sisi depan di fy = -0.5)
    { fx: -0.245, fy: -0.505, fz: 0.05, fw: 0.47, fd: 0.04, fh: 0.9, color: "#A98562" },
    { fx: 0.245, fy: -0.505, fz: 0.05, fw: 0.47, fd: 0.04, fh: 0.9, color: "#B08B67" },
    { fx: -0.035, fy: -0.535, fz: 0.42, fw: 0.025, fd: 0.04, fh: 0.16, color: METAL }, // handle
    { fx: 0.035, fy: -0.535, fz: 0.42, fw: 0.025, fd: 0.04, fh: 0.16, color: METAL },
  ],
  wardrobe3: [
    { fx: 0, fy: 0, fz: 0.03, fw: 1.0, fd: 1.0, fh: 0.94, color: "", tintable: true },
    { fx: 0, fy: 0, fz: 0, fw: 1.0, fd: 0.94, fh: 0.03, color: WOOD_DARK },
    { fx: 0, fy: 0, fz: 0.97, fw: 1.02, fd: 1.02, fh: 0.03, color: WOOD_DARK },
    { fx: -0.33, fy: -0.505, fz: 0.05, fw: 0.31, fd: 0.04, fh: 0.9, color: "#A98562" },
    { fx: 0, fy: -0.505, fz: 0.05, fw: 0.31, fd: 0.04, fh: 0.9, color: "#B08B67" },
    { fx: 0.33, fy: -0.505, fz: 0.05, fw: 0.31, fd: 0.04, fh: 0.9, color: "#A98562" },
    { fx: -0.02, fy: -0.535, fz: 0.42, fw: 0.02, fd: 0.04, fh: 0.16, color: METAL },
    { fx: 0.02, fy: -0.535, fz: 0.42, fw: 0.02, fd: 0.04, fh: 0.16, color: METAL },
    { fx: 0.31, fy: -0.535, fz: 0.42, fw: 0.02, fd: 0.04, fh: 0.16, color: METAL },
  ],
  dressing: [
    { fx: 0, fy: 0.08, fz: 0.5, fw: 1.0, fd: 0.85, fh: 0.06, color: WOOD },
    { fx: -0.45, fy: -0.25, fz: 0, fw: 0.06, fd: 0.08, fh: 0.5, color: WOOD_DARK },
    { fx: 0.45, fy: -0.25, fz: 0, fw: 0.06, fd: 0.08, fh: 0.5, color: WOOD_DARK },
    { fx: -0.45, fy: 0.4, fz: 0, fw: 0.06, fd: 0.08, fh: 0.56, color: WOOD_DARK },
    { fx: 0.45, fy: 0.4, fz: 0, fw: 0.06, fd: 0.08, fh: 0.56, color: WOOD_DARK },
    { fx: 0, fy: 0.38, fz: 0.56, fw: 0.76, fd: 0.05, fh: 0.44, color: WOOD }, // bingkai cermin
    { fx: 0, fy: 0.35, fz: 0.58, fw: 0.68, fd: 0.02, fh: 0.4, color: "#BFD5DF", rough: 0.1 }, // cermin
  ],
  kitchen_set: [
    { fx: 0, fy: 0, fz: 0, fw: 1.0, fd: 1.0, fh: 0.85, color: "#C9CDD1" }, // meja keramik
    { fx: 0, fy: 0, fz: 0.85, fw: 1.04, fd: 1.04, fh: 0.05, color: "#5D6268" }, // meja atas gelap
    { fx: 0, fy: -0.05, fz: 0.9, fw: 0.72, fd: 0.7, fh: 0.06, color: DARK }, // kompor 2 tungku
    { fx: -0.18, fy: -0.05, fz: 0.96, fw: 0.12, fd: 0.3, fh: 0.04, color: "#111214", cyl: true },
    { fx: 0.18, fy: -0.05, fz: 0.96, fw: 0.12, fd: 0.3, fh: 0.04, color: "#111214", cyl: true },
  ],
  fridge: [
    { fx: 0, fy: 0, fz: 0.02, fw: 1.0, fd: 1.0, fh: 0.98, color: "#E6E8EA" },
    { fx: 0, fy: 0, fz: 0, fw: 0.94, fd: 0.94, fh: 0.02, color: DARK },
    { fx: 0, fy: -0.505, fz: 0.66, fw: 0.94, fd: 0.02, fh: 0.01, color: STEEL }, // garis freezer atas
    { fx: 0.36, fy: -0.535, fz: 0.5, fw: 0.04, fd: 0.04, fh: 0.2, color: METAL }, // handle
  ],
  dispenser: [
    { fx: 0, fy: 0, fz: 0, fw: 1.0, fd: 1.0, fh: 0.84, color: "#F0F2F4" },
    { fx: 0, fy: -0.38, fz: 0.42, fw: 0.62, fd: 0.18, fh: 0.18, color: "#30353C" }, // ruang cangkir
    { fx: -0.2, fy: -0.46, fz: 0.64, fw: 0.12, fd: 0.1, fh: 0.06, color: "#3B82D0" }, // keran dingin biru
    { fx: 0.2, fy: -0.46, fz: 0.64, fw: 0.12, fd: 0.1, fh: 0.06, color: "#D9534F" }, // keran panas merah
    { fx: 0, fy: 0, fz: 0.84, fw: 0.78, fd: 0.78, fh: 0.12, color: "#DDE8F2", cyl: true },
    { fx: 0, fy: 0, fz: 0.96, fw: 0.56, fd: 0.56, fh: 0.04, color: "#3E8EDB", cyl: true }, // leher galon biru
  ],
  mesin_cuci: [
    { fx: 0, fy: 0, fz: 0.03, fw: 1.0, fd: 1.0, fh: 0.97, color: "#EFF1F2" },
    { fx: 0, fy: 0, fz: 0, fw: 0.9, fd: 0.9, fh: 0.03, color: DARK },
    { fx: 0, fy: 0, fz: 1.0, fw: 0.9, fd: 0.88, fh: 0.05, color: "#33383E" }, // tutup atas gelap
    { fx: 0, fy: -0.4, fz: 0.86, fw: 0.9, fd: 0.16, fh: 0.09, color: "#C8CDD3" }, // panel kontrol depan
  ],
  bak_mandi: [
    { fx: 0, fy: 0, fz: 0, fw: 1.0, fd: 1.0, fh: 1.0, color: "#7DA7C7" }, // badan bak biru muda
    { fx: 0, fy: 0, fz: 0.92, fw: 0.9, fd: 0.9, fh: 0.1, color: "#456D8E" }, // permukaan air
  ],
  kursi_teras: [
    { fx: 0, fy: 0, fz: 0.48, fw: 1.0, fd: 1.0, fh: 0.09, color: "", tintable: true },
    { fx: -0.42, fy: -0.4, fz: 0, fw: 0.1, fd: 0.1, fh: 0.48, color: WOOD_DARK },
    { fx: 0.42, fy: -0.4, fz: 0, fw: 0.1, fd: 0.1, fh: 0.48, color: WOOD_DARK },
    { fx: -0.42, fy: 0.4, fz: 0, fw: 0.1, fd: 0.1, fh: 0.48, color: WOOD_DARK },
    { fx: 0.42, fy: 0.4, fz: 0, fw: 0.1, fd: 0.1, fh: 0.48, color: WOOD_DARK },
    { fx: 0, fy: 0.44, fz: 0.56, fw: 0.96, fd: 0.1, fh: 0.44, color: "", tintable: true },
  ],
  meja_teras: [
    { fx: 0, fy: 0, fz: 0.86, fw: 1.0, fd: 1.0, fh: 0.14, color: "#E8E5DF", cyl: true },
    { fx: 0, fy: 0, fz: 0.1, fw: 0.16, fd: 0.16, fh: 0.76, color: DARK }, // tiang tengah
    { fx: 0, fy: 0, fz: 0, fw: 0.5, fd: 0.5, fh: 0.1, color: DARK }, // kaki bawah
  ],
  motor: [
    // Motor matic stylized geometris — arah maju ke arah -Y lokal
    { fx: -0.3, fy: -0.35, fz: 0, fw: 0.26, fd: 0.22, fh: 0.34, color: "#17191C" }, // ban depan (kiri-kanan X)
    { fx: 0.3, fy: -0.35, fz: 0, fw: 0.26, fd: 0.22, fh: 0.34, color: "#17191C" },
    { fx: -0.3, fy: 0.35, fz: 0, fw: 0.26, fd: 0.22, fh: 0.34, color: "#17191C" }, // ban belakang
    { fx: 0.3, fy: 0.35, fz: 0, fw: 0.26, fd: 0.22, fh: 0.34, color: "#17191C" },
    { fx: 0, fy: -0.35, fz: 0.08, fw: 0.32, fd: 0.24, fh: 0.18, color: METAL }, // velg depan
    { fx: 0, fy: 0.35, fz: 0.08, fw: 0.32, fd: 0.24, fh: 0.18, color: METAL }, // velg belakang
    { fx: 0, fy: 0.02, fz: 0.22, fw: 0.56, fd: 0.95, fh: 0.3, color: "", tintable: true }, // bodi bawah dek matic
    { fx: 0, fy: 0.18, fz: 0.5, fw: 0.62, fd: 0.5, fh: 0.22, color: DARK }, // jok hitam
    { fx: 0, fy: 0.02, fz: 0.48, fw: 0.6, fd: 0.34, fh: 0.12, color: "", tintable: true }, // bodi tengah
    { fx: 0, fy: -0.38, fz: 0.26, fw: 0.62, fd: 0.2, fh: 0.46, color: "", tintable: true }, // tameng depan legshield
    { fx: 0, fy: -0.38, fz: 0.74, fw: 0.75, fd: 0.16, fh: 0.1, color: DARK }, // stang
    { fx: 0, fy: -0.41, fz: 0.65, fw: 0.42, fd: 0.1, fh: 0.08, color: "#FFF3B0" }, // lampu depan
  ],
  plant_pot: [
    { fx: 0, fy: 0, fz: 0, fw: 0.68, fd: 0.68, fh: 0.32, color: "#C26D45", cyl: true }, // pot terakota
    { fx: 0, fy: 0, fz: 0.31, fw: 0.58, fd: 0.58, fh: 0.02, color: "#5C4433", cyl: true }, // tanah pot
    { fx: 0, fy: 0, fz: 0.33, fw: 0.1, fd: 0.1, fh: 0.28, color: "#4C6B35", cyl: true }, // batang
    { fx: 0, fy: 0, fz: 0.46, fw: 1.0, fd: 1.0, fh: 0.3, color: "#5B8E3E", cyl: true }, // rumpun daun bawah
    { fx: 0, fy: 0, fz: 0.72, fw: 0.72, fd: 0.72, fh: 0.26, color: "#73A852", cyl: true }, // pucuk daun atas
  ],
  drying_rack: [
    { fx: -0.46, fy: -0.4, fz: 0, fw: 0.03, fd: 0.05, fh: 0.98, color: METAL },
    { fx: -0.46, fy: 0.4, fz: 0, fw: 0.03, fd: 0.05, fh: 0.98, color: METAL },
    { fx: 0.46, fy: -0.4, fz: 0, fw: 0.03, fd: 0.05, fh: 0.98, color: METAL },
    { fx: 0.46, fy: 0.4, fz: 0, fw: 0.03, fd: 0.05, fh: 0.98, color: METAL },
    { fx: 0, fy: -0.4, fz: 0.97, fw: 0.98, fd: 0.04, fh: 0.03, color: METAL },
    { fx: 0, fy: 0.4, fz: 0.97, fw: 0.98, fd: 0.04, fh: 0.03, color: METAL },
    { fx: 0, fy: -0.2, fz: 0.97, fw: 0.92, fd: 0.02, fh: 0.02, color: STEEL },
    { fx: 0, fy: 0.0, fz: 0.97, fw: 0.92, fd: 0.02, fh: 0.02, color: STEEL },
    { fx: 0, fy: 0.2, fz: 0.97, fw: 0.92, fd: 0.02, fh: 0.02, color: STEEL },
    // Pakaian dijemur warna cerah
    { fx: -0.26, fy: -0.2, fz: 0.44, fw: 0.16, fd: 0.03, fh: 0.53, color: "#E56B6F" },
    { fx: 0.02, fy: 0.0, fz: 0.36, fw: 0.2, fd: 0.03, fh: 0.61, color: "#5B9BD5" },
    { fx: 0.28, fy: 0.2, fz: 0.5, fw: 0.15, fd: 0.03, fh: 0.47, color: "#F2C14E" },
  ],
};
