import {
  DOORS,
  DoorSpec,
  SPEC,
  WALL_SEGS,
  WallSeg,
  OpeningSpec,
  roofZAt,
} from "./designSpec";

export type LayerKey =
  | "structure"
  | "roof"
  | "ceiling"
  | "site"
  | "env";

export type Prim =
  | {
      op: "box";
      layer: LayerKey;
      x: number;
      y: number;
      z: number;
      dx: number;
      dy: number;
      dz: number;
      mat: string;
    }
  | {
      op: "polyY";
      layer: LayerKey;
      // daftar titik [x, z] (bidang tegak XZ), diekstrusi di sumbu Y dari y0 setebal dy
      pts: [number, number][];
      y0: number;
      dy: number;
      mat: string;
    }
  | {
      op: "cyl";
      layer: LayerKey;
      // silinder sumbu vertikal Z dengan pusat (cx, cy) dan alas di z
      cx: number;
      cy: number;
      z: number;
      r: number;
      h: number;
      mat: string;
    };

export interface DoorBuildItem {
  spec: DoorSpec;
  localPrims: Prim[]; // koordinat lokal pivot engsel: sumbu +X arah lebar daun, sumbu Z tinggi
}

export interface BlueprintResult {
  prims: Prim[];
  doors: DoorBuildItem[];
}

// Warna dasar tiap kunci material (dipakai sinkron di Three.js & SketchUp)
export const MAT_COLORS: Record<string, string> = {
  wallWhite: "#ECEEEF",
  ceilingWhite: "#F6F6F4",
  blueAccent: "#1E66DC",
  plinth: "#8D9298",
  frameBlack: "#1D1F23",
  doorLeafMain: "#1F2226",
  doorLeafBed: "#25282D",
  doorLeafWhite: "#ECECE6",
  bathFrame: "#D5D5CF",
  silver: "#C8CDD3",
  glass: "#8FB6C9",
  blueTape: "#23A9F2",
  rosterMat: "#E6DEC9",
  roofTile: "#3B4048",
  floorTile: "#D2D1CB",
  bathFloor: "#545755",
  bathWall: "#5A5F62",
  ceramicWhite: "#F4F6F7",
  darkHole: "#141618",
  pvcWhite: "#E4E7E8",
  counterTop: "#666B70",
  woodLight: "#C4A47A",
  grass: "#7FA355",
  soil: "#7D6046",
  paving: "#BEC1C3",
  concrete: "#B0B3B5",
  fenceBlock: "#B8B9B3",
  asphalt: "#494D53",
  lampGlow: "#FFF4D6",
  meterGray: "#C2C7CC",
};

function rnd(v: number): number {
  return Math.round(v * 10000) / 10000;
}

// Algoritma potong grid: menghasilkan kotak tembok solid di sekitar bukaan tanpa
// pernah menutupi lubang pintu / jendela / ventilasi, dan mewarnai plin abu bawah.
export function wallSolidBoxes(seg: WallSeg): Prim[] {
  const zBase = 0;
  const xs = new Set<number>([seg.start, seg.end]);
  const zs = new Set<number>([zBase, zBase + seg.height]);
  if (seg.plinth) zs.add(SPEC.plinthH);

  seg.openings.forEach((o) => {
    if (o.a2 > seg.start && o.a1 < seg.end) {
      xs.add(Math.max(seg.start, o.a1));
      xs.add(Math.min(seg.end, o.a2));
    }
    if (o.z2 > zBase && o.z1 < zBase + seg.height) {
      zs.add(Math.max(zBase, o.z1));
      zs.add(Math.min(zBase + seg.height, o.z2));
    }
  });

  const xa = Array.from(xs).sort((a, b) => a - b);
  const za = Array.from(zs).sort((a, b) => a - b);

  const out: Prim[] = [];
  const layer: LayerKey = "structure";

  for (let j = 0; j < za.length - 1; j++) {
    const zb = za[j];
    const zt = za[j + 1];
    if (zt - zb < 0.0005) continue;
    const mz = (zb + zt) / 2;
    const mat = seg.plinth && zt <= SPEC.plinthH + 0.001 ? "plinth" : "wallWhite";

    let runStart: number | null = null;
    let runEnd = seg.start;

    const flush = () => {
      if (runStart !== null && runEnd - runStart > 0.0005) {
        const dx = rnd(runEnd - runStart);
        const dz = rnd(zt - zb);
        if (seg.axis === "x") {
          out.push({
            op: "box",
            layer,
            x: rnd(runStart),
            y: rnd(seg.pos),
            z: rnd(zb),
            dx,
            dy: seg.thick,
            dz,
            mat,
          });
        } else {
          out.push({
            op: "box",
            layer,
            x: rnd(seg.pos),
            y: rnd(runStart),
            z: rnd(zb),
            dx: seg.thick,
            dy: dx,
            dz,
            mat,
          });
        }
      }
      runStart = null;
    };

    for (let i = 0; i < xa.length - 1; i++) {
      const a = xa[i];
      const b = xa[i + 1];
      if (b - a < 0.0005) continue;
      const mx = (a + b) / 2;
      const inHole = seg.openings.some(
        (o) => mx > o.a1 - 1e-5 && mx < o.a2 + 1e-5 && mz > o.z1 + 1e-5 && mz < o.z2 - 1e-5
      );
      // Catatan: untuk batas z1/z2 tepat di garis lubang, mx berada di sisi tengah (bukan tepi)
      const insideHole = seg.openings.some(
        (o) => mx >= o.a1 && mx <= o.a2 && mz >= o.z1 && mz <= o.z2
      );
      const hole = inHole || insideHole;
      if (hole) {
        flush();
      } else {
        if (runStart === null) runStart = a;
        runEnd = b;
      }
    }
    flush();
  }
  return out;
}

// Kusen di sekeliling lubang: sebagian profil terkubur rapi di dalam tebal tembok,
// sisa 2,5 cm terlihat membingkai lubang bersih.
function addFrameForOpening(
  out: Prim[],
  seg: WallSeg,
  o: OpeningSpec,
  mat: string
) {
  const p = seg.thick * 0.45; // tebal batang kusen (lebih kecil dari tebal tembok)
  const off = seg.thick * 0.5 - p; // jarak dari sisi tembok (tersembunyi di dalam tembok)
  const yBase = seg.pos + off;
  const wBar = 0.05;
  const midZ2 = o.kind === "doorBath" ? o.z2 : o.z2;

  const pushRect = (aS: number, aE: number, zS: number, zE: number, m: string) => {
    if (aE - aS < 0.001 || zE - zS < 0.001) return;
    if (seg.axis === "x") {
      out.push({
        op: "box",
        layer: "structure",
        x: rnd(aS),
        y: rnd(yBase),
        z: rnd(zS),
        dx: rnd(aE - aS),
        dy: rnd(p * 2),
        dz: rnd(zE - zS),
        mat: m,
      });
    } else {
      out.push({
        op: "box",
        layer: "structure",
        x: rnd(seg.pos + seg.thick / 2 - p),
        y: rnd(aS),
        z: rnd(zS),
        dx: rnd(p * 2),
        dy: rnd(aE - aS),
        dz: rnd(zE - zS),
        mat: m,
      });
    }
  };
  void yBase;

  // Sisi kiri & kanan lubang
  pushRect(o.a1 - wBar / 2, o.a1 + wBar / 2, o.z1, o.z2 + wBar / 2, mat);
  pushRect(o.a2 - wBar / 2, o.a2 + wBar / 2, o.z1, o.z2 + wBar / 2, mat);
  // Bagian atas kusen
  pushRect(o.a1 - wBar / 2, o.a2 + wBar / 2, midZ2 - wBar / 2, midZ2 + wBar / 2, mat);
  // Ambang jika ada sill (bukan pintu dari lantai)
  if (o.z1 > 0.02) {
    pushRect(o.a1, o.a2, o.z1 - 0.02, o.z1 + 0.03, mat);
  }
}

function addGlassPane(
  out: Prim[],
  seg: WallSeg,
  a1: number,
  a2: number,
  z1: number,
  z2: number,
  offsetAlongThick = 0
) {
  if (a2 - a1 < 0.01 || z2 - z1 < 0.01) return;
  const gt = 0.012;
  const mid = seg.pos + seg.thick / 2 + offsetAlongThick;
  if (seg.axis === "x") {
    out.push({
      op: "box",
      layer: "structure",
      x: rnd(a1),
      y: rnd(mid - gt / 2),
      z: rnd(z1),
      dx: rnd(a2 - a1),
      dy: gt,
      dz: rnd(z2 - z1),
      mat: "glass",
    });
  } else {
    out.push({
      op: "box",
      layer: "structure",
      x: rnd(mid - gt / 2),
      y: rnd(a1),
      z: rnd(z1),
      dx: gt,
      dy: rnd(a2 - a1),
      dz: rnd(z2 - z1),
      mat: "glass",
    });
  }
}

function addBlueTapeStripe(
  out: Prim[],
  seg: WallSeg,
  a1: number,
  a2: number
) {
  // Selotip biru muda tipis khas foto pada muka batang bawah transom
  const p = seg.thick * 0.45;
  for (const side of [-1, 1]) {
    const offsetCenter = side * (p + 0.002);
    const mid = seg.pos + seg.thick / 2 + offsetCenter;
    if (seg.axis === "x") {
      out.push({
        op: "box",
        layer: "structure",
        x: rnd(a1 + 0.02),
        y: rnd(mid - 0.002),
        z: rnd(SPEC.transomZ - 0.045),
        dx: rnd(a2 - a1 - 0.04),
        dy: 0.004,
        dz: 0.016,
        mat: "blueTape",
      });
    } else {
      out.push({
        op: "box",
        layer: "structure",
        x: rnd(mid - 0.002),
        y: rnd(a1 + 0.02),
        z: rnd(SPEC.transomZ - 0.045),
        dx: 0.004,
        dy: rnd(a2 - a1 - 0.04),
        dz: 0.016,
        mat: "blueTape",
      });
    }
  }
}

function addWindowFilling(
  out: Prim[],
  seg: WallSeg,
  o: OpeningSpec
) {
  const isNarrow = o.kind === "windowNarrow";
  addFrameForOpening(out, seg, o, "frameBlack");

  // Batang pemisah transom pada z = 1,90 m (bar bawah transom)
  const transZ = o.kind === "windowBack" ? 2.0 : SPEC.transomZ;
  const barT = 0.04;
  const p = seg.thick * 0.45;
  const mid = seg.pos + seg.thick / 2;
  if (seg.axis === "x") {
    out.push({
      op: "box",
      layer: "structure",
      x: o.a1,
      y: rnd(mid - p),
      z: rnd(transZ - barT / 2),
      dx: rnd(o.a2 - o.a1),
      dy: rnd(p * 2),
      dz: barT,
      mat: "frameBlack",
    });
    // Mullion tengah untuk jendela 2 daun geser
    if (!isNarrow) {
      out.push({
        op: "box",
        layer: "structure",
        x: rnd((o.a1 + o.a2) / 2 - 0.018),
        y: rnd(mid - p * 0.85),
        z: o.z1,
        dx: 0.036,
        dy: rnd(p * 1.7),
        dz: rnd(transZ - o.z1),
        mat: "frameBlack",
      });
    }
  } else {
    out.push({
      op: "box",
      layer: "structure",
      x: rnd(mid - p),
      y: o.a1,
      z: rnd(transZ - barT / 2),
      dx: rnd(p * 2),
      dy: rnd(o.a2 - o.a1),
      dz: barT,
      mat: "frameBlack",
    });
    if (!isNarrow) {
      out.push({
        op: "box",
        layer: "structure",
        x: rnd(mid - p * 0.85),
        y: rnd((o.a1 + o.a2) / 2 - 0.018),
        z: o.z1,
        dx: rnd(p * 1.7),
        dy: 0.036,
        dz: rnd(transZ - o.z1),
        mat: "frameBlack",
      });
    }
  }

  // Kaca jendela utama
  addGlassPane(out, seg, o.a1 + 0.02, o.a2 - 0.02, o.z1 + 0.02, transZ - 0.015, -0.012);
  // Kaca transom atas (jika masih ada ruang di atas bar transom)
  if (o.z2 - transZ > 0.06) {
    addGlassPane(out, seg, o.a1 + 0.02, o.a2 - 0.02, transZ + 0.025, o.z2 - 0.02, 0.01);
    addBlueTapeStripe(out, seg, o.a1, o.a2);
  }
}

function addDoorCasing(
  out: Prim[],
  seg: WallSeg,
  o: OpeningSpec
) {
  const dSpec = DOORS.find((d) => d.id === o.doorId);
  const isBath = o.doorId === "bath";
  const frameMat = isBath ? "bathFrame" : "frameBlack";
  addFrameForOpening(out, seg, o, frameMat);

  if (dSpec && (dSpec.style === "mainSilver" || dSpec.style === "bedroom")) {
    // Pintu ber-transom (bovenlicht) di atas Z = 1,95 m (kamar) atau 1,90 m (utama)
    const tz = dSpec.style === "mainSilver" ? SPEC.transomZ : 1.95;
    const p = seg.thick * 0.45;
    const mid = seg.pos + seg.thick / 2;
    if (seg.axis === "x") {
      out.push({
        op: "box",
        layer: "structure",
        x: o.a1,
        y: rnd(mid - p),
        z: rnd(tz),
        dx: rnd(o.a2 - o.a1),
        dy: rnd(p * 2),
        dz: 0.04,
        mat: "frameBlack",
      });
    } else {
      out.push({
        op: "box",
        layer: "structure",
        x: rnd(mid - p),
        y: o.a1,
        z: rnd(tz),
        dx: rnd(p * 2),
        dy: rnd(o.a2 - o.a1),
        dz: 0.04,
        mat: "frameBlack",
      });
    }
    addGlassPane(out, seg, o.a1 + 0.02, o.a2 - 0.02, tz + 0.04, o.z2 - 0.015, 0);
    if (dSpec.style === "mainSilver") {
      addBlueTapeStripe(out, seg, o.a1, o.a2);
    }
  }
}

function buildRoster(
  out: Prim[],
  seg: WallSeg,
  o: OpeningSpec
) {
  // 9 modul roster beton krem motif lubang segitiga lancip
  const width = o.a2 - o.a1;
  const height = o.z2 - o.z1;
  const count = 9;
  const stepH = height / count;
  const p = seg.thick * 0.36; // setengah tebal panel roster
  const cx = seg.pos + seg.thick / 2;

  const emitBox = (aS: number, aE: number, zS: number, zE: number) => {
    if (seg.axis === "x") {
      out.push({
        op: "box",
        layer: "structure",
        x: rnd(aS),
        y: rnd(cx - p),
        z: rnd(zS),
        dx: rnd(aE - aS),
        dy: rnd(p * 2),
        dz: rnd(zE - zS),
        mat: "rosterMat",
      });
    } else {
      out.push({
        op: "box",
        layer: "structure",
        x: rnd(cx - p),
        y: rnd(aS),
        z: rnd(zS),
        dx: rnd(p * 2),
        dy: rnd(aE - aS),
        dz: rnd(zE - zS),
        mat: "rosterMat",
      });
    }
  };

  // Pinggiran luar tipis di kiri & kanan strip roster
  emitBox(o.a1, o.a1 + 0.022, o.z1, o.z2);
  emitBox(o.a2 - 0.022, o.a2, o.z1, o.z2);

  for (let i = 0; i < count; i++) {
    const zS = o.z1 + i * stepH;
    // Alas batang horizontal tiap modul
    emitBox(o.a1, o.a2, zS, zS + 0.042);
    // Sirip segitiga siku di salah satu sudut atas agar membentuk lubang segitiga lancip
    const triPts: [number, number][] = [
      [rnd(o.a1 + 0.022), rnd(zS + 0.042)],
      [rnd(o.a2 - 0.022), rnd(zS + 0.042)],
      [rnd(o.a2 - 0.022), rnd(zS + stepH - 0.01)],
    ];
    // Membuat tepi miring kiri: segitiga di kanan atas
    const tri: [number, number][] = [
      [rnd(o.a1 + 0.35 * width), rnd(zS + stepH - 0.012)],
      [rnd(o.a2 - 0.022), rnd(zS + stepH - 0.012)],
      [rnd(o.a2 - 0.022), rnd(zS + 0.03)],
    ];
    void triPts;
    out.push({
      op: "polyY",
      layer: "structure",
      pts: tri,
      y0: rnd(cx - p),
      dy: rnd(p * 2),
      mat: "rosterMat",
    });
  }
}

function makeDoorLocalPrims(d: DoorSpec): Prim[] {
  const out: Prim[] = [];
  const w = d.leafW;
  const h = d.leafH;
  const t = d.leafT;
  const z0 = 0.015;
  const layer: LayerKey = "structure";

  const matLeaf =
    d.style === "mainSilver"
      ? "doorLeafMain"
      : d.style === "bedroom"
      ? "doorLeafBed"
      : d.style === "bath"
      ? "doorLeafWhite"
      : "doorLeafBed";

  // Daun utama
  out.push({
    op: "box",
    layer,
    x: 0,
    y: rnd(-t / 2),
    z: z0,
    dx: w,
    dy: t,
    dz: h,
    mat: matLeaf,
  });

  if (d.style === "mainSilver") {
    // 5 garis aluminium perak horizontal khas Foto 2
    const zs = [0.29, 0.59, 0.89, 1.19, 1.49];
    zs.forEach((zz) => {
      for (const side of [-1, 1]) {
        const yStrip = side < 0 ? -t / 2 - 0.005 : t / 2;
        out.push({
          op: "box",
          layer,
          x: 0.05,
          y: rnd(yStrip),
          z: zz,
          dx: rnd(w - 0.1),
          dy: 0.005,
          dz: 0.02,
          mat: "silver",
        });
      }
    });
    // Gagang handle silver di sisi kiri dekat jendela
    for (const side of [-1, 1]) {
      const yh = side < 0 ? -t / 2 - 0.045 : t / 2 + 0.03;
      out.push({
        op: "box",
        layer,
        x: 0.07,
        y: rnd(yh),
        z: 0.95,
        dx: 0.13,
        dy: 0.015,
        dz: 0.024,
        mat: "silver",
      });
      out.push({
        op: "box",
        layer,
        x: 0.07,
        y: rnd(side < 0 ? -t / 2 - 0.03 : t / 2),
        z: 0.952,
        dx: 0.018,
        dy: 0.03,
        dz: 0.02,
        mat: "silver",
      });
    }
  } else if (d.style === "bedroom" || d.style === "back") {
    // Kusen/frame dalam daun tipis hitam dan handle minimalis perak
    for (const side of [-1, 1]) {
      const yh = side < 0 ? -t / 2 - 0.03 : t / 2 + 0.015;
      out.push({
        op: "box",
        layer,
        x: w - 0.13,
        y: rnd(yh),
        z: 0.96,
        dx: 0.09,
        dy: 0.015,
        dz: 0.022,
        mat: "silver",
      });
    }
  } else {
    // Handle pintu KM warna perak kecil
    out.push({
      op: "box",
      layer,
      x: w - 0.12,
      y: rnd(t / 2),
      z: 0.92,
      dx: 0.07,
      dy: 0.025,
      dz: 0.022,
      mat: "silver",
    });
  }
  return out;
}

function buildRoof(out: Prim[], ox: number, layer: LayerKey) {
  const xLeft = ox - SPEC.overhangX;
  const xRight = ox + SPEC.houseW + SPEC.overhangX;
  const xMid = ox + SPEC.ridgeX;
  const y0 = SPEC.overhangFrontY;
  const dy = SPEC.roofBackY - SPEC.overhangFrontY;
  const zLeft = roofZAt(xLeft - ox);
  const zRight = roofZAt(SPEC.houseW + SPEC.overhangX);
  const zR = SPEC.ridgeZ;

  // Lereng kiri & kanan genteng abu gelap
  out.push({
    op: "polyY",
    layer,
    pts: [
      [rnd(xLeft), rnd(zLeft - 0.08)],
      [rnd(xMid), rnd(zR - 0.08)],
      [rnd(xMid), rnd(zR)],
      [rnd(xLeft), rnd(zLeft)],
    ],
    y0,
    dy,
    mat: "roofTile",
  });
  out.push({
    op: "polyY",
    layer,
    pts: [
      [rnd(xMid), rnd(zR - 0.08)],
      [rnd(xRight), rnd(zRight - 0.08)],
      [rnd(xRight), rnd(zRight)],
      [rnd(xMid), rnd(zR)],
    ],
    y0,
    dy,
    mat: "roofTile",
  });

  // Soffit plafon miring putih di bagian overhang depan (tampak dari luar seperti Foto 2)
  out.push({
    op: "polyY",
    layer,
    pts: [
      [rnd(xLeft), rnd(zLeft - 0.12)],
      [rnd(xMid), rnd(zR - 0.12)],
      [rnd(xMid), rnd(zR - 0.08)],
      [rnd(xLeft), rnd(zLeft - 0.08)],
    ],
    y0: y0,
    dy: Math.abs(y0) + 0.05,
    mat: "ceilingWhite",
  });
  out.push({
    op: "polyY",
    layer,
    pts: [
      [rnd(xMid), rnd(zR - 0.12)],
      [rnd(xRight), rnd(zRight - 0.12)],
      [rnd(xRight), rnd(zRight - 0.08)],
      [rnd(xMid), rnd(zR - 0.08)],
    ],
    y0,
    dy: Math.abs(y0) + 0.05,
    mat: "ceilingWhite",
  });

  // Bargeboard / lisplang segitiga Λ putih di muka depan & belakang
  for (const [by0, bdy] of [
    [y0 - 0.02, 0.12],
    [SPEC.roofBackY - 0.1, 0.12],
  ] as [number, number][]) {
    out.push({
      op: "polyY",
      layer,
      pts: [
        [rnd(xLeft - 0.02), rnd(roofZAt(xLeft - ox - 0.02) - 0.24)],
        [rnd(xMid), rnd(zR - 0.24)],
        [rnd(xMid), rnd(zR + 0.01)],
        [rnd(xLeft - 0.02), rnd(roofZAt(xLeft - ox - 0.02) + 0.01)],
      ],
      y0: rnd(by0),
      dy: bdy,
      mat: "wallWhite",
    });
    out.push({
      op: "polyY",
      layer,
      pts: [
        [rnd(xMid), rnd(zR - 0.24)],
        [rnd(xRight + 0.02), rnd(roofZAt(SPEC.houseW + SPEC.overhangX + 0.02) - 0.24)],
        [rnd(xRight + 0.02), rnd(roofZAt(SPEC.houseW + SPEC.overhangX + 0.02) + 0.01)],
        [rnd(xMid), rnd(zR + 0.01)],
      ],
      y0: rnd(by0),
      dy: bdy,
      mat: "wallWhite",
    });
  }

  // Nok puncak atap
  out.push({
    op: "box",
    layer,
    x: rnd(xMid - 0.1),
    y: rnd(y0 - 0.02),
    z: rnd(zR - 0.03),
    dx: 0.2,
    dy: rnd(dy + 0.04),
    dz: 0.07,
    mat: "roofTile",
  });
}

function buildLightPrims(out: Prim[]) {
  // Lampu plafon bulat di kamar & ruang tamu (seperti lampu di foto referensi)
  const lamps: [number, number][] = [
    [1.35, 1.5],
    [3.75, 1.55],
    [3.75, 4.5],
    [0.8, 5.05],
    [1.35, 3.5],
  ];
  lamps.forEach(([lx, ly]) => {
    out.push({
      op: "cyl",
      layer: "ceiling",
      cx: lx,
      cy: ly,
      z: 2.65,
      r: 0.11,
      h: 0.05,
      mat: "lampGlow",
    });
  });
}

export function buildUnitStructure(layerTag?: LayerKey): Prim[] {
  const out: Prim[] = [];
  const L = layerTag ?? "structure";

  // Lantai bangunan inti 30 m²
  out.push({
    op: "box",
    layer: L,
    x: 0,
    y: 0,
    z: -0.15,
    dx: SPEC.houseW,
    dy: SPEC.houseD,
    dz: 0.15,
    mat: "floorTile",
  });

  // Dinding tembok sesuai spesifikasi + kusen + pengisi bukaan
  WALL_SEGS.forEach((seg) => {
    const boxes = wallSolidBoxes(seg);
    boxes.forEach((b) => out.push({ ...b, layer: L }));

    seg.openings.forEach((o) => {
      if (o.kind === "roster") {
        buildRoster(out, seg, o);
      } else if (
        o.kind === "window" ||
        o.kind === "windowNarrow" ||
        o.kind === "windowBack"
      ) {
        addWindowFilling(out, seg, o);
      } else if (o.kind === "door" || o.kind === "doorBath") {
        addDoorCasing(out, seg, o);
      }
      // 'opening' dan 'vent' tetap sebagai lubang terbuka bersih
    });
  });

  // Kusen atas kontinu jendela + pintu ruang tamu dalam satu rangkaian hitam
  out.push({
    op: "box",
    layer: L,
    x: 0.45,
    y: 0.03,
    z: SPEC.lintelZ - 0.02,
    dx: 2.1,
    dy: 0.09,
    dz: 0.045,
    mat: "frameBlack",
  });

  // Panel Fasad Biru Kobalt di X = 2,65 .. 4,20 (maju menempel muka luar dinding)
  out.push({
    op: "box",
    layer: L,
    x: SPEC.blueX1,
    y: -0.06,
    z: 0,
    dx: rnd(SPEC.blueX2 - SPEC.blueX1),
    dy: 0.06,
    dz: SPEC.wallH,
    mat: "blueAccent",
  });
  out.push({
    op: "polyY",
    layer: L,
    pts: [
      [SPEC.blueX1, SPEC.wallH],
      [SPEC.blueX2, SPEC.wallH],
      [SPEC.blueX2, rnd(roofZAt(SPEC.blueX2) - 0.12)],
      [SPEC.blueX1, rnd(roofZAt(SPEC.blueX1) - 0.12)],
    ],
    y0: -0.06,
    dy: 0.06,
    mat: "blueAccent",
  });

  // Segitiga dinding gable putih di atas Z = 2,70 di bidang dinding Y = 0 (di belakang panel biru)
  out.push({
    op: "polyY",
    layer: L,
    pts: [
      [0, SPEC.wallH],
      [SPEC.houseW, SPEC.wallH],
      [SPEC.houseW, rnd(roofZAt(SPEC.houseW))],
      [SPEC.ridgeX, SPEC.ridgeZ],
      [0, rnd(roofZAt(0))],
    ],
    y0: 0,
    dy: SPEC.wallT,
    mat: "wallWhite",
  });
  // Segitiga gable belakang juga putih agar terlihat rapi dari belakang
  out.push({
    op: "polyY",
    layer: L,
    pts: [
      [0, SPEC.wallH],
      [SPEC.houseW, SPEC.wallH],
      [SPEC.houseW, rnd(roofZAt(SPEC.houseW))],
      [SPEC.ridgeX, SPEC.ridgeZ],
      [0, rnd(roofZAt(0))],
    ],
    y0: rnd(SPEC.houseD - SPEC.wallT),
    dy: SPEC.wallT,
    mat: "wallWhite",
  });

  // Kotak kWh meter PLN pada dinding biru dekat pintu (detail khas Foto 10)
  out.push({
    op: "box",
    layer: L,
    x: 2.86,
    y: -0.14,
    z: 1.44,
    dx: 0.22,
    dy: 0.08,
    dz: 0.32,
    mat: "meterGray",
  });
  out.push({
    op: "box",
    layer: L,
    x: 2.9,
    y: -0.145,
    z: 1.49,
    dx: 0.14,
    dy: 0.008,
    dz: 0.17,
    mat: "glass",
  });

  // Kanopi kecil beton putih di atas jendela sempit (X = 4,18..5,00)
  out.push({
    op: "box",
    layer: L,
    x: 4.18,
    y: -0.52,
    z: 2.28,
    dx: rnd(SPEC.houseW - 4.18),
    dy: 0.67,
    dz: 0.08,
    mat: "wallWhite",
  });

  // Kanopi datar putih teras berfascia tebal (X = 0..2,65, Y = -1,28..0)
  out.push({
    op: "box",
    layer: L,
    x: 0,
    y: -1.28,
    z: 2.38,
    dx: SPEC.porchX2,
    dy: 1.28,
    dz: 0.12,
    mat: "wallWhite",
  });
  // Lampu bulat khusus teras di bawah kanopi datar
  out.push({
    op: "cyl",
    layer: L,
    cx: 1.4,
    cy: -0.64,
    z: 2.33,
    r: 0.12,
    h: 0.05,
    mat: "lampGlow",
  });
  // Dinding sisi kiri teras putih berplin abu (menopang kanopi datar)
  out.push({
    op: "box",
    layer: L,
    x: 0,
    y: -SPEC.porchDepth,
    z: 0,
    dx: SPEC.wallT,
    dy: SPEC.porchDepth,
    dz: SPEC.plinthH,
    mat: "plinth",
  });
  out.push({
    op: "box",
    layer: L,
    x: 0,
    y: -SPEC.porchDepth,
    z: SPEC.plinthH,
    dx: SPEC.wallT,
    dy: SPEC.porchDepth,
    dz: 2.38 - SPEC.plinthH,
    mat: "wallWhite",
  });
  // Lantai teras keramik
  out.push({
    op: "box",
    layer: L,
    x: 0,
    y: -SPEC.porchDepth,
    z: -0.15,
    dx: SPEC.porchX2,
    dy: SPEC.porchDepth,
    dz: 0.15,
    mat: "floorTile",
  });

  // Atap utama
  buildRoof(out, 0, L === "structure" ? "roof" : L);

  // Plafon gypsum putih datar Z = 2,70 m
  out.push({
    op: "box",
    layer: "ceiling",
    x: 0,
    y: 0,
    z: SPEC.wallH,
    dx: SPEC.houseW,
    dy: SPEC.houseD,
    dz: 0.04,
    mat: "ceilingWhite",
  });
  buildLightPrims(out);

  return out;
}

// Interior kamar mandi baru (interior X 3,55..4,85, Y 1,50..3,10)
// Abu gelap + kloset jongkok di sudut Timur-Laut + floor drain + pipa PVC.
// Meja dapur di dinding polos kiri pintu KT1 (x 0,15..1,40 menempel dinding Y = 3,10).
export function buildFixedInterior(): Prim[] {
  const out: Prim[] = [];
  const L: LayerKey = "structure";

  // Lantai kamar mandi abu kasar 25x25 cm
  out.push({
    op: "box",
    layer: L,
    x: 3.55,
    y: 1.5,
    z: 0,
    dx: 1.3,
    dy: 1.6,
    dz: 0.004,
    mat: "bathFloor",
  });

  const liner = (x: number, y: number, dx: number, dy: number, z = 0, dz = 2.7) =>
    out.push({ op: "box", layer: L, x, y, z, dx, dy, dz, mat: "bathWall" });

  // Sisi kiri KM (X = 3,55), sisi kanan KM (X = 4,85), sisi utara/belakang KM (Y = 3,10)
  liner(3.55, 1.5, 0.006, 1.6);
  liner(4.844, 1.5, 0.006, 1.6);
  liner(3.556, 3.094, 1.288, 0.006);
  // Sisi dalam depan KM (permukaan dalam di Y = 1,50) di sekitar pintu (x 3,62..4,42, tinggi 2,0 m)
  liner(3.556, 1.5, 0.064, 0.006); // sempit di kiri pintu
  liner(4.42, 1.5, 0.424, 0.006); // di kanan pintu
  // Di atas kusen pintu (antara Z 2,0 dan 2,7) dengan celah untuk ventilasi (x 3,87..4,17 pada Z 2,20..2,50)
  liner(3.62, 1.5, 0.25, 0.006, 2.0, 0.7); // kiri ventilasi
  liner(4.17, 1.5, 0.25, 0.006, 2.0, 0.7); // kanan ventilasi
  liner(3.87, 1.5, 0.3, 0.006, 2.0, 0.2); // tepat di bawah lubang ventilasi (Z 2,0..2,2)
  liner(3.87, 1.5, 0.3, 0.006, 2.5, 0.2); // tepat di atas lubang ventilasi (Z 2,5..2,7)

  // Kloset jongkok putih di sudut (x 4,17..4,73, y 2,36..3,00)
  out.push({ op: "box", layer: L, x: 4.17, y: 2.36, z: 0, dx: 0.56, dy: 0.64, dz: 0.11, mat: "ceramicWhite" });
  out.push({ op: "box", layer: L, x: 4.17, y: 2.4, z: 0.11, dx: 0.13, dy: 0.54, dz: 0.06, mat: "ceramicWhite" });
  out.push({ op: "box", layer: L, x: 4.6, y: 2.4, z: 0.11, dx: 0.13, dy: 0.54, dz: 0.06, mat: "ceramicWhite" });
  out.push({ op: "box", layer: L, x: 4.3, y: 2.6, z: 0.11, dx: 0.3, dy: 0.34, dz: 0.035, mat: "ceramicWhite" });
  out.push({ op: "box", layer: L, x: 4.39, y: 2.69, z: 0.142, dx: 0.12, dy: 0.19, dz: 0.01, mat: "darkHole" });

  // Pipa PVC pembuangan & air bersih + kran silver
  out.push({ op: "cyl", layer: L, cx: 4.77, cy: 2.96, z: 0, r: 0.045, h: 2.45, mat: "pvcWhite" });
  out.push({ op: "cyl", layer: L, cx: 4.77, cy: 2.45, z: 0, r: 0.018, h: 0.85, mat: "pvcWhite" });
  out.push({ op: "box", layer: L, x: 4.71, y: 2.435, z: 0.8, dx: 0.06, dy: 0.03, dz: 0.03, mat: "silver" });
  // Floor drain di lantai KM
  out.push({ op: "box", layer: L, x: 3.8, y: 2.6, z: 0.004, dx: 0.13, dy: 0.13, dz: 0.004, mat: "silver" });
  out.push({ op: "box", layer: L, x: 3.83, y: 2.63, z: 0.008, dx: 0.07, dy: 0.07, dz: 0.002, mat: "darkHole" });

  // Meja dapur keramik built-in di dinding polos (X 0,15..1,40, Y 2,52..3,10 — tidak menghalangi pintu KT1 di x 1,58..2,38)
  out.push({ op: "box", layer: L, x: 0.15, y: 2.52, z: 0, dx: 1.25, dy: 0.58, dz: 0.78, mat: "wallWhite" });
  out.push({ op: "box", layer: L, x: 0.14, y: 2.5, z: 0.78, dx: 1.28, dy: 0.6, dz: 0.04, mat: "counterTop" });
  // Kompor gas 2 tungku
  out.push({ op: "box", layer: L, x: 0.22, y: 2.58, z: 0.82, dx: 0.58, dy: 0.38, dz: 0.055, mat: "frameBlack" });
  out.push({ op: "cyl", layer: L, cx: 0.35, cy: 2.77, z: 0.875, r: 0.055, h: 0.03, mat: "frameBlack" });
  out.push({ op: "cyl", layer: L, cx: 0.67, cy: 2.77, z: 0.875, r: 0.055, h: 0.03, mat: "frameBlack" });
  // Wastafel stainless & kran
  out.push({ op: "box", layer: L, x: 0.95, y: 2.58, z: 0.82, dx: 0.37, dy: 0.4, dz: 0.018, mat: "silver" });
  out.push({ op: "box", layer: L, x: 0.99, y: 2.62, z: 0.838, dx: 0.29, dy: 0.32, dz: 0.004, mat: "plinth" });
  out.push({ op: "cyl", layer: L, cx: 1.13, cy: 3.0, z: 0.84, r: 0.014, h: 0.2, mat: "silver" });
  out.push({ op: "box", layer: L, x: 1.115, y: 2.93, z: 1.02, dx: 0.025, dy: 0.07, dz: 0.025, mat: "silver" });
  // Pipa air PVC di celah dinding di samping kanan meja (x = 1,49, di luar bodi meja X ≤ 1,40)
  out.push({ op: "cyl", layer: L, cx: 1.49, cy: 3.04, z: 0, r: 0.02, h: 1.45, mat: "pvcWhite" });
  // Rak dinding di atas meja dapur (menempel dinding Y = 3,10)
  out.push({ op: "box", layer: L, x: 0.22, y: 2.82, z: 1.5, dx: 0.9, dy: 0.28, dz: 0.035, mat: "woodLight" });
  out.push({ op: "box", layer: L, x: 0.22, y: 2.82, z: 1.84, dx: 0.9, dy: 0.28, dz: 0.035, mat: "woodLight" });

  return out;
}

// Halaman kavling 60 m² (5 x 12 m) + paving + undakan + pagar batako belakang
export function buildSite(): Prim[] {
  const out: Prim[] = [];
  const L: LayerKey = "site";

  // Tanah rumput kavling persis 5,0 x 12,0 m
  out.push({
    op: "box",
    layer: L,
    x: 0,
    y: SPEC.landYMin,
    z: SPEC.landZ - 0.2,
    dx: SPEC.landW,
    dy: SPEC.landD,
    dz: 0.2,
    mat: "grass",
  });
  // Jalan setapak paving beton abu menuju teras (pusat di X = 2,15 tepat di depan pintu)
  out.push({
    op: "box",
    layer: L,
    x: 1.55,
    y: SPEC.landYMin,
    z: SPEC.landZ,
    dx: 1.2,
    dy: -1.5 - SPEC.landYMin,
    dz: 0.012,
    mat: "paving",
  });
  // Undakan teras 2 trap di depan pintu (X 1,55..2,75)
  out.push({ op: "box", layer: L, x: 1.55, y: -1.5, z: SPEC.landZ, dx: 1.2, dy: 0.15, dz: 0.075, mat: "concrete" });
  out.push({ op: "box", layer: L, x: 1.55, y: -1.35, z: SPEC.landZ, dx: 1.2, dy: 0.15, dz: 0.15, mat: "concrete" });
  // Tutup manhole septik tank di halaman belakang (bukan jalan sirkulasi)
  out.push({ op: "cyl", layer: L, cx: 0.75, cy: 7.1, z: SPEC.landZ, r: 0.32, h: 0.02, mat: "concrete" });

  // Pagar batako abu belakang (y = 8,0) & samping belakang (sesuai foto batako polos)
  out.push({ op: "box", layer: L, x: 0, y: 7.85, z: SPEC.landZ, dx: 5.0, dy: 0.15, dz: 1.65, mat: "fenceBlock" });
  out.push({ op: "box", layer: L, x: 0, y: 6.0, z: SPEC.landZ, dx: 0.12, dy: 1.85, dz: 1.4, mat: "fenceBlock" });
  out.push({ op: "box", layer: L, x: 4.88, y: 6.0, z: SPEC.landZ, dx: 0.12, dy: 1.85, dz: 1.4, mat: "fenceBlock" });

  return out;
}

// Unit tetangga sederhana (selubung luar) dengan fasad biru yang seragam di deretan
export function buildNeighborLite(ox: number): Prim[] {
  const out: Prim[] = [];
  const L: LayerKey = "env";
  const shift = (p: Prim): Prim => {
    if (p.op === "box") return { ...p, layer: L, x: rnd(p.x + ox) };
    if (p.op === "polyY") {
      return { ...p, layer: L, pts: p.pts.map(([x, z]) => [rnd(x + ox), z] as [number, number]) };
    }
    return { ...p, layer: L, cx: rnd(p.cx + ox) };
  };

  // Bangun dinding ringkas tanpa lubang dalam (tembus warna luar saja) + elemen fasad tempel
  out.push({ op: "box", layer: L, x: rnd(ox), y: 0, z: 0, dx: 5.0, dy: 6.0, dz: SPEC.wallH, mat: "wallWhite" });
  // Plin abu muka depan sisi teras & sisi kanan
  out.push({ op: "box", layer: L, x: rnd(ox), y: -0.012, z: 0, dx: 2.65, dy: 0.012, dz: SPEC.plinthH, mat: "plinth" });
  out.push({ op: "box", layer: L, x: rnd(ox + 4.2), y: -0.012, z: 0, dx: 0.8, dy: 0.012, dz: SPEC.plinthH, mat: "plinth" });
  // Kusen & kaca jendela besar (frame hitam besar + kaca menonjol di muka)
  out.push({ op: "box", layer: L, x: rnd(ox + 0.45), y: -0.03, z: SPEC.sillZ, dx: 1.25, dy: 0.03, dz: SPEC.lintelZ - SPEC.sillZ, mat: "frameBlack" });
  out.push({ op: "box", layer: L, x: rnd(ox + 0.5), y: -0.036, z: SPEC.sillZ + 0.05, dx: 1.15, dy: 0.008, dz: 1.45, mat: "glass" });
  out.push({ op: "box", layer: L, x: rnd(ox + 1.04), y: -0.04, z: SPEC.sillZ, dx: 0.035, dy: 0.012, dz: SPEC.lintelZ - SPEC.sillZ, mat: "frameBlack" });
  // Strip roster sederhana berbaris horizontal
  for (let i = 0; i < 9; i++) {
    out.push({ op: "box", layer: L, x: rnd(ox + 0.2), y: -0.06, z: rnd(SPEC.sillZ + i * 0.2), dx: 0.25, dy: 0.12, dz: 0.055, mat: "rosterMat" });
  }
  // Pintu tetangga hitam dengan lis silver
  out.push({ op: "box", layer: L, x: rnd(ox + 1.75), y: -0.025, z: 0, dx: 0.8, dy: 0.025, dz: 1.9, mat: "doorLeafMain" });
  for (const zz of [0.3, 0.6, 0.9, 1.2, 1.5]) {
    out.push({ op: "box", layer: L, x: rnd(ox + 1.81), y: -0.03, z: zz, dx: 0.68, dy: 0.008, dz: 0.02, mat: "silver" });
  }
  // Jendela sempit + kanopi kecil putih
  out.push({ op: "box", layer: L, x: rnd(ox + 4.3), y: -0.03, z: SPEC.sillZ, dx: 0.5, dy: 0.03, dz: SPEC.lintelZ - SPEC.sillZ, mat: "frameBlack" });
  out.push({ op: "box", layer: L, x: rnd(ox + 4.34), y: -0.036, z: SPEC.sillZ + 0.04, dx: 0.42, dy: 0.008, dz: 1.7, mat: "glass" });
  out.push({ op: "box", layer: L, x: rnd(ox + 4.18), y: -0.52, z: 2.28, dx: 0.82, dy: 0.67, dz: 0.08, mat: "wallWhite" });
  // Gable atas putih (letakkan polygon gable di ox)
  out.push({
    op: "polyY",
    layer: L,
    pts: [
      [rnd(ox), SPEC.wallH],
      [rnd(ox + 5), SPEC.wallH],
      [rnd(ox + 5), rnd(roofZAt(5))],
      [rnd(ox + 2.5), SPEC.ridgeZ],
      [rnd(ox), rnd(roofZAt(0))],
    ],
    y0: -0.01,
    dy: 6.02,
    mat: "wallWhite",
  });
  // Panel biru gable persis unit utama
  out.push({ op: "box", layer: L, x: rnd(ox + SPEC.blueX1), y: -0.06, z: 0, dx: rnd(SPEC.blueX2 - SPEC.blueX1), dy: 0.06, dz: SPEC.wallH, mat: "blueAccent" });
  out.push({
    op: "polyY",
    layer: L,
    pts: [
      [rnd(ox + SPEC.blueX1), SPEC.wallH],
      [rnd(ox + SPEC.blueX2), SPEC.wallH],
      [rnd(ox + SPEC.blueX2), rnd(roofZAt(SPEC.blueX2) - 0.12)],
      [rnd(ox + SPEC.blueX1), rnd(roofZAt(SPEC.blueX1) - 0.12)],
    ],
    y0: -0.06,
    dy: 0.06,
    mat: "blueAccent",
  });
  // Kanopi datar teras tetangga & lantai teras
  out.push({ op: "box", layer: L, x: rnd(ox), y: -1.28, z: 2.38, dx: SPEC.porchX2, dy: 1.28, dz: 0.12, mat: "wallWhite" });
  out.push({ op: "box", layer: L, x: rnd(ox), y: -1.2, z: -0.15, dx: SPEC.porchX2, dy: 1.2, dz: 0.15, mat: "floorTile" });

  // Atap dengan koordinat bergeser ox (buildRoof menghasilkan di x=0 lalu digeser)
  const roofTmp: Prim[] = [];
  buildRoof(roofTmp, 0, "roof");
  roofTmp.forEach((p) => out.push(shift(p)));

  return out;
}

export function buildEnvironment(): Prim[] {
  const out: Prim[] = [];
  const L: LayerKey = "env";
  // Tanah dasar sekitar (lebih lebar dari kavling)
  out.push({ op: "box", layer: L, x: -32, y: -22, z: -0.5, dx: 69, dy: 46, dz: 0.34, mat: "grass" });
  // Jalan lingkungan aspal abu gelap di depan kavling (y -8,5 s/d -4,0)
  out.push({ op: "box", layer: L, x: -32, y: -8.5, z: -0.22, dx: 69, dy: 4.5, dz: 0.07, mat: "asphalt" });
  // Deretan rumah subsidi di kiri & kanan (-10, -5 dan +5, +10)
  for (const ox of [-10, -5, 5, 10]) {
    buildNeighborLite(ox).forEach((p) => out.push(p));
  }
  return out;
}

export function buildBlueprint(): BlueprintResult {
  const prims: Prim[] = [
    ...buildUnitStructure(),
    ...buildFixedInterior(),
    ...buildSite(),
  ];
  const doors: DoorBuildItem[] = DOORS.map((d) => ({
    spec: d,
    localPrims: makeDoorLocalPrims(d),
  }));
  return { prims, doors };
}
