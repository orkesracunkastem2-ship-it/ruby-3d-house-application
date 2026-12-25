import { LayerKey, Prim, buildBlueprint, buildEnvironment } from "./blueprint";
import { MAT_COLORS } from "./blueprint";
import { STOCK_PARTS } from "./stockCatalog";
import { Placement } from "./types";
import { DOORS } from "./designSpec";

export interface RubyOptions {
  includeSite: boolean;
  includeNeighbors: boolean;
  includeFurniture: boolean;
  doorMode: "default" | "open" | "preview";
  currentDoorOpen?: Record<string, number>;
  placements?: Placement[];
}

function f2(n: number): string {
  const r = Math.round(n * 10000) / 10000;
  if (Math.abs(r) < 1e-8) return "0.0";
  return Number.isInteger(r) ? `${r}.0` : String(r);
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.padEnd(6, "0");
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function colorLiteral(hex: string): string {
  const [r, g, b] = hexToRgb(hex);
  return `Sketchup::Color.new(${r}, ${g}, ${b})`;
}

// Emit satu primitive blueprint ke dalam baris kode Ruby (menggunakan helper Ruby)
function emitPrim(p: Prim, targetExpr: string): string {
  if (p.op === "box") {
    return `emit_box(${targetExpr}, ${f2(p.x)}, ${f2(p.y)}, ${f2(p.z)}, ${f2(p.dx)}, ${f2(p.dy)}, ${f2(p.dz)}, "${p.mat}")`;
  }
  if (p.op === "polyY") {
    const arr = p.pts.map(([x, z]) => `[${f2(x)}, ${f2(z)}]`).join(", ");
    return `emit_poly_y(${targetExpr}, [${arr}], ${f2(p.y0)}, ${f2(p.dy)}, "${p.mat}")`;
  }
  return `emit_cyl(${targetExpr}, ${f2(p.cx)}, ${f2(p.cy)}, ${f2(p.z)}, ${f2(p.r)}, ${f2(p.h)}, "${p.mat}")`;
}

export function generateRubyScript(opts: RubyOptions): string {
  const bp = buildBlueprint();
  const lines: string[] = [];
  const w = (s = "") => lines.push(s);

  w("# ===========================================================================");
  w("# RUMAH SUBSIDI TIPE 30/60 — 'BLUE GABLE F1/19' (LT 60 m2: 5,0 x 12,0 m | LB 30 m2)");
  w("# Desain mengikuti referensi foto: gable biru kobalt, kanopi datar putih, roster krem,");
  w("# pintu hitam 5 garis perak, jendela sempit + kanopi kecil putih, transom biru muda,");
  w("# 2 kamar tidur, KM abu gelap dengan kloset jongkok, dapur & halaman rumput.");
  w("#");
  w("# Cara menjalankan di SketchUp:");
  w("# - Paling aman: simpan sebagai rumah30.rb lalu di Ruby Console ketik:");
  w("#     load '/lokasi/ke/folder/rumah30.rb'");
  w("# - Atau gunakan tombol 'Salin Perintah 1-Baris' di website lalu paste ke Ruby Console.");
  w("# Semua angka menggunakan satuan METER (.m adalah method satuan bawaan SketchUp).");
  w("# ===========================================================================");
  w();
  w("module RumahSubsidi3060");
  w("  extend self");
  w();
  // Helper material berdasarkan kunci palet maupun warna hex
  w("  def mat_by_key(key)");
  w("    @mats ||= {}");
  w("    return @mats[key] if @mats[key]");
  w("    hex_map = {");
  const matEntries = Object.entries(MAT_COLORS)
    .map(([k, v]) => `      "${k}" => "${v}"`)
    .join(",\n");
  w(matEntries);
  w("    }");
  w("    hex = hex_map[key] || '#CCCCCC'");
  w("    @mats[key] = make_material(key, hex)");
  w("  end");
  w();
  w("  def make_material(name, hex)");
  w("    h = hex.to_s.gsub('#', '')");
  w("    r = h[0, 2].to_i(16)");
  w("    g = h[2, 2].to_i(16)");
  w("    b = h[4, 2].to_i(16)");
  w("    m = Sketchup.active_model.materials[name] || Sketchup.active_model.materials.add(name)");
  w("    m.color = Sketchup::Color.new(r, g, b)");
  w("    m.alpha = 0.34 if name.to_s.include?('glass')");
  w("    m");
  w("  end");
  w();
  w("  def color_mat(hex)");
  w("    @color_mats ||= {}");
  w("    key = 'R30_' + hex.to_s.gsub('#', '').upcase");
  w("    return @color_mats[key] if @color_mats[key]");
  w("    @color_mats[key] = make_material(key, hex)");
  w("  end");
  w();

  // Helper geometri dasar: box, polyY, cyl (semua dalam group terpisah agar solid bersih)
  w("  def emit_box(parent, x, y, z, dx, dy, dz, mat_key)");
  w("    return if dx <= 0.0001 || dy <= 0.0001 || dz <= 0.0001");
  w("    g = parent.add_group");
  w("    p1 = Geom::Point3d.new(x.m, y.m, z.m)");
  w("    p2 = Geom::Point3d.new((x + dx).m, y.m, z.m)");
  w("    p3 = Geom::Point3d.new((x + dx).m, (y + dy).m, z.m)");
  w("    p4 = Geom::Point3d.new(x.m, (y + dy).m, z.m)");
  w("    f = g.entities.add_face([p1, p2, p3, p4])");
  w("    if f");
  w("      f.reverse! if f.normal.z < 0");
  w("      f.pushpull(dz.m)");
  w("    end");
  w("    m = mat_by_key(mat_key)");
  w("    g.material = m if m");
  w("    g");
  w("  end");
  w();
  w("  def emit_poly_y(parent, pts, y0, dy, mat_key)");
  w("    return if pts.length < 3");
  w("    g = parent.add_group");
  w("    pts3 = pts.map { |px, pz| Geom::Point3d.new(px.m, y0.m, pz.m) }");
  w("    f = g.entities.add_face(pts3)");
  w("    if f");
  w("      f.reverse! if f.normal.y < 0");
  w("      f.pushpull(dy.m)");
  w("    end");
  w("    m = mat_by_key(mat_key)");
  w("    g.material = m if m");
  w("    g");
  w("  end");
  w();
  w("  def emit_cyl(parent, cx, cy, z, r, h, mat_key)");
  w("    g = parent.add_group");
  w("    ctr = Geom::Point3d.new(cx.m, cy.m, z.m)");
  w("    vec = Geom::Vector3d.new(0, 0, 1)");
  w("    edges = g.entities.add_circle(ctr, vec, r.m, 20)");
  w("    f = g.entities.add_face(edges)");
  w("    if f");
  w("      f.reverse! if f.normal.z < 0");
  w("      f.pushpull(h.m)");
  w("    end");
  w("    m = mat_by_key(mat_key)");
  w("    g.material = m if m");
  w("    g");
  w("  end");
  w();
  // Helper untuk balok yang diputar pada sumbu Z (dipakai daun pintu & furnitur lokal)
  w("  # lx, ly = sudut min lokal bagian; ox, oy, oz = posisi pusat alas/engsel dunia (meter)");
  w("  def rot_box(parent, lx, ly, lz, dx, dy, dz, ox, oy, oz, rot_rad, mat_obj)");
  w("    return if dx <= 0.0005 || dy <= 0.0005 || dz <= 0.0005");
  w("    ca = Math.cos(rot_rad)");
  w("    sa = Math.sin(rot_rad)");
  w("    pts = [[lx, ly], [lx + dx, ly], [lx + dx, ly + dy], [lx, ly + dy]].map do |px, py|");
  w("      wx = ox + (px * ca - py * sa)");
  w("      wy = oy + (px * sa + py * ca)");
  w("      Geom::Point3d.new(wx.m, wy.m, (oz + lz).m)");
  w("    end");
  w("    g = parent.add_group");
  w("    f = g.entities.add_face(pts)");
  w("    if f");
  w("      f.reverse! if f.normal.z < 0");
  w("      f.pushpull(dz.m)");
  w("    end");
  w("    g.material = mat_obj if mat_obj");
  w("    g");
  w("  end");
  w();
  // Helper furniture stock berbasis fraksi dari STOCK_PARTS — sama persis dengan preview 3D!
  const usedKinds = new Set<string>();
  (opts.placements || []).forEach((p) => {
    if (p.kind === "stock") usedKinds.add(p.assetId);
  });
  // Selalu sertakan komposisi dasar agar fungsi bisa dipakai ulang user di console
  ["sofa2", "bed_single", "wardrobe", "table_dining"].forEach((k) => {
    if (k !== "table_dining") usedKinds.add(k);
  });

  w("  # Spesifikasi proporsional furnitur: [fx, fy, fz, fw, fd, fh, warna_hex_atau_nil, is_cyl]");
  w("  def stock_spec(kind)");
  w("    case kind");
  Array.from(usedKinds).forEach((kind) => {
    const parts = STOCK_PARTS[kind] || [];
    const arr = parts
      .map((p) => {
        const col = p.tintable ? "nil" : `"${p.color}"`;
        const cy = p.cyl ? "true" : "false";
        return `[${f2(p.fx)}, ${f2(p.fy)}, ${f2(p.fz)}, ${f2(p.fw)}, ${f2(p.fd)}, ${f2(p.fh)}, ${col}, ${cy}]`;
      })
      .join(",\n        ");
    w(`      when "${kind}"`);
    w("        [");
    w(`        ${arr}`);
    w("        ]");
  });
  w("      else");
  w("        nil");
  w("    end");
  w("  end");
  w();
  w("  def emit_stock_item(parent, kind, cx, cy, cz, w, d, h, rot_deg, tint_hex)");
  w("    spec = stock_spec(kind)");
  w("    return unless spec");
  w("    rot = rot_deg * Math::PI / 180.0");
  w("    ca = Math.cos(rot)");
  w("    sa = Math.sin(rot)");
  w("    tint_mat = tint_hex ? color_mat(tint_hex) : color_mat('#B8A58E')");
  w("    spec.each do |sp|");
  w("      fx, fy, fz, fw, fd, fh, col, is_cyl = sp");
  w("      m = col ? color_mat(col) : tint_mat");
  w("      pw = fw * w");
  w("      pd = fd * d");
  w("      ph = fh * h");
  w("      return_to = nil");
  w("      lx = fx * w - pw / 2.0");
  w("      ly = fy * d - pd / 2.0");
  w("      if is_cyl");
  w("        lcx = fx * w");
  w("        lcy = fy * d");
  w("        wx = cx + (lcx * ca - lcy * sa)");
  w("        wy = cy + (lcx * sa + lcy * ca)");
  w("        g = parent.add_group");
        w("        edges = g.entities.add_circle(Geom::Point3d.new(wx.m, wy.m, (cz + fz * h).m), Geom::Vector3d.new(0, 0, 1), (([pw, pd].min / 2.0).m), 18)");
  w("        f = g.entities.add_face(edges)");
  w("        if f");
  w("          f.reverse! if f.normal.z < 0");
  w("          f.pushpull(ph.m)");
  w("        end");
  w("        g.material = m if m");
  w("      else");
  w("        rot_box(parent, lx, ly, fz * h, pw, pd, ph, cx, cy, cz, rot, m)");
  w("      end");
  w("    end");
  w("  end");
  w();
  // Bersihkan baris dummy `return_to = nil` yang tidak perlu
  const cleanLines = lines.filter((l) => l !== "      return_to = nil");

  cleanLines.push("  # Menjalankan seluruh pembuatan model rumah");
  cleanLines.push("  def jalankan!");
  cleanLines.push("    model = Sketchup.active_model");
  cleanLines.push('    model.start_operation("Buat Rumah Subsidi 30/60", true)');
  cleanLines.push("    begin");
  cleanLines.push("      @cm_cache = nil");
  cleanLines.push("      @mats = nil");
  cleanLines.push("      @color_mats = nil");
  cleanLines.push("      root = model.active_entities.add_group");
  cleanLines.push('      root.name = "Rumah Subsidi 30-60 Blue Gable"');
  cleanLines.push("      rent = root.entities");
  cleanLines.push("");

  // Group berdasarkan layer blueprint
  const layerGroups: { key: LayerKey; varName: string; label: string }[] = [
    { key: "structure", varName: "g_struktur", label: "Struktur, Dinding, Jendela & Lantai" },
    { key: "roof", varName: "g_atap", label: "Atap Genteng & Lisplang" },
    { key: "ceiling", varName: "g_plafon", label: "Plafon Gypsum & Lampu" },
    { key: "site", varName: "g_halaman", label: "Halaman Kavling 60m2 & Pagar" },
  ];
  const presentLayers = new Set(bp.prims.map((p) => p.layer));
  layerGroups.forEach((lg) => {
    if (!presentLayers.has(lg.key)) return;
    if (lg.key === "site" && !opts.includeSite) return;
    cleanLines.push(`      ${lg.varName} = rent.add_group`);
    cleanLines.push(`      ${lg.varName}.name = "${lg.label}"`);
    bp.prims
      .filter((p) => p.layer === lg.key && (lg.key !== "site" || opts.includeSite))
      .forEach((p) => cleanLines.push(`      ${emitPrim(p, `${lg.varName}.entities`)}`));
    cleanLines.push("");
  });

  // Pintu sebagai group terpisah bernama dan dapat dibuka/tutup sesuai posisi build
  const gp = "g_pintu";
  cleanLines.push(`      ${gp} = rent.add_group`);
  cleanLines.push(`      ${gp}.name = "Daun-daun Pintu"`);
  const defaultOpenMap: Record<string, number> = {};
  DOORS.forEach((d) => (defaultOpenMap[d.id] = d.defaultOpenDeg));
  bp.doors.forEach((db) => {
    const d = db.spec;
    let openDeg = defaultOpenMap[d.id] ?? d.defaultOpenDeg;
    if (opts.doorMode === "open") openDeg = 90;
    else if (opts.doorMode === "preview" && opts.currentDoorOpen) {
      openDeg = opts.currentDoorOpen[d.id] ?? openDeg;
    }
    const totalAngleDeg = d.baseAngleDeg + d.swingSign * openDeg;
    cleanLines.push(`      # ${d.name} (sudut buka ${Math.round(openDeg)} derajat)`);
    db.localPrims.forEach((p) => {
      if (p.op !== "box") return;
      const mExpr = `mat_by_key("${p.mat}")`;
      cleanLines.push(
        `      rot_box(${gp}.entities, ${f2(p.x)}, ${f2(p.y)}, ${f2(p.z)}, ${f2(p.dx)}, ${f2(p.dy)}, ${f2(p.dz)}, ${f2(d.hingeX)}, ${f2(d.hingeY)}, ${f2(d.baseZ)}, ${f2((totalAngleDeg * Math.PI) / 180)}, ${mExpr})`
      );
    });
  });
  cleanLines.push("");

  // Furnitur dari placements
  if (opts.includeFurniture) {
    cleanLines.push("      # Furnitur & aset penempatan (mengikuti posisi dan ukuran di aplikasi web)");
    cleanLines.push("      g_furn = rent.add_group");
    cleanLines.push('      g_furn.name = "Furnitur & Aset (Stock)"');
    const list = (opts.placements || []).filter((p) => p.kind === "stock");
    if (list.length === 0) {
      cleanLines.push("      # Tidak ada aset stock yang ditempatkan.");
    } else {
      list.forEach((p) => {
        const hex = p.tint || STOCK_DEFAULT_TINTS[p.assetId] || "#B8A58E";
        cleanLines.push(
          `      emit_stock_item(g_furn.entities, "${p.assetId}", ${f2(p.x)}, ${f2(p.y)}, ${f2(p.z)}, ${f2(p.widthM)}, ${f2(p.depthM)}, ${f2(p.heightM)}, ${f2(p.rotDeg)}, "${hex}")`
        );
      });
    }
    cleanLines.push("");
    const customList = (opts.placements || []).filter((p) => p.kind === "custom");
    if (customList.length) {
      cleanLines.push("      # Catatan untuk objek GLB Custom yang Anda tempatkan di web:");
      customList.forEach((p) => {
        cleanLines.push(
          `      # - "${p.name.replace(/"/g, "'")}" di posisi (${f2(p.x)}, ${f2(p.y)}, ${f2(p.z)}) ukuran ±${f2(p.widthM)}x${f2(p.depthM)}x${f2(p.heightM)} m`
        );
      });
      cleanLines.push("      #   File GLB custom tidak dikonversi ke balok Ruby. Impor manual di SketchUp via File > Import (pilih format 3D) lalu pindahkan ke koordinat di atas.");
    }
  }

  // Lingkungan tetangga opsional
  if (opts.includeNeighbors) {
    cleanLines.push("");
    cleanLines.push("      # Lingkungan: deretan rumah subsidi tetangga di kiri-kanan + jalan depan");
    cleanLines.push("      g_lingkungan = rent.add_group");
    cleanLines.push('      g_lingkungan.name = "Lingkungan (Rumah Tetangga & Jalan)"');
    buildEnvironment().forEach((p) =>
      cleanLines.push(`      ${emitPrim(p, "g_lingkungan.entities")}`)
    );
  }

  cleanLines.push("");
  cleanLines.push("      model.commit_operation");
  cleanLines.push("      model.active_view.zoom_extents");
  cleanLines.push('      puts "Selesai! Model Rumah Subsidi Tipe 30/60 (LB 30 m2, LT 60 m2) berhasil dibuat."');
  cleanLines.push("    rescue StandardError => e");
  cleanLines.push("      model.abort_operation");
  cleanLines.push('      puts "Gagal membangun model: " + e.message.to_s');
  cleanLines.push("      puts e.backtrace.first(5).join(\"\\n\")");
  cleanLines.push("    end");
  cleanLines.push("  end");
  cleanLines.push("end");
  cleanLines.push("");
  cleanLines.push("RumahSubsidi3060.jalankan!");

  return cleanLines.join("\n");
}

import { STOCK_MAP } from "./designSpec";
const STOCK_DEFAULT_TINTS: Record<string, string> = Object.fromEntries(
  Object.values(STOCK_MAP).map((s) => [s.id, s.defaultTint || "#B8A58E"])
);

export function makeSingleLineRuby(rubyCode: string): string {
  // Konversi aman ke UTF-8 Base64, dibungkus eval 1 baris tanpa tanda kutip di dalam string.
  const bytes = new TextEncoder().encode(rubyCode);
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...Array.from(bytes.subarray(i, i + chunk)));
  }
  const b64 = btoa(bin);
  return `eval("${b64}".unpack1("m0").force_encoding("UTF-8"))`;
}
