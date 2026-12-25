"use client";

import React, { useMemo } from "react";
import { LayoutGrid } from "lucide-react";
import { ModalShell } from "./ModalShell";
import {
  DOORS,
  ROOM_LABELS,
  ROOM_TABLE,
  SPEC,
  WALL_SEGS,
} from "@/lib/designSpec";
import { wallSolidBoxes } from "@/lib/blueprint";
import { Placement } from "@/lib/types";
import { STOCK_MAP } from "@/lib/designSpec";

export function FloorPlanModal({
  open,
  onClose,
  placements,
  doorAngles,
  selectedUid,
  onSelect,
  placeModeActive,
  onPlaceAt,
}: {
  open: boolean;
  onClose: () => void;
  placements: Placement[];
  doorAngles: Record<string, number>;
  selectedUid: string | null;
  onSelect: (uid: string) => void;
  placeModeActive: boolean;
  onPlaceAt: (x: number, y: number, z: number) => void;
}) {
  const S = 60; // skala 60 px per meter
  const ox = 95;
  const oy = 575; // model y = 0 berada pada svg y = 575
  const toX = (x: number) => ox + x * S;
  const toY = (y: number) => oy - y * S;

  const wallBoxes = useMemo(
    () =>
      WALL_SEGS.flatMap((seg) =>
        wallSolidBoxes(seg).filter((p) => p.op === "box")
      ),
    []
  );

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!placeModeActive) return;
    const svg = e.currentTarget;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return;
    const loc = pt.matrixTransform(ctm.inverse());
    const mx = (loc.x - ox) / S;
    const my = (oy - loc.y) / S;
    // Tentukan ketinggian lantai: dalam bangunan/teras = 0, di luar = tanah (-0,15)
    const inHouse =
      mx >= 0 &&
      mx <= SPEC.houseW &&
      my >= -SPEC.porchDepth &&
      my <= SPEC.houseD;
    onPlaceAt(
      Math.round(mx * 10) / 10,
      Math.round(my * 10) / 10,
      inHouse ? 0 : SPEC.landZ
    );
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Denah 2D Tipe 30/60 — Ukuran & Posisi Ruang"
      subtitle="Skala presisi mengikuti model 3D dan script Ruby • Klik objek furnitur untuk memilihnya"
      icon={<LayoutGrid className="h-5 w-5" />}
      maxWidthClass="max-w-6xl"
    >
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="rounded-xl border border-slate-200 bg-slate-100/70 p-2 flex items-center justify-center overflow-hidden">
          <svg
            viewBox="-30 25 585 985"
            className={`h-[64vh] w-auto max-w-full select-none ${placeModeActive ? "cursor-crosshair bg-blue-50/40" : ""}`}
            onClick={handleSvgClick}
          >
            {/* Latar putih */}
            <rect x="-30" y="25" width="585" height="985" fill="#F8FAFC" />

            {/* Jalan aspal lingkungan di depan (y -5,6 sampai -4,0) */}
            <rect
              x={toX(-1.5)}
              y={toY(-4.0)}
              width={8 * S}
              height={1.6 * S}
              fill="#575D66"
            />
            <line
              x1={toX(-1.5)}
              x2={toX(6.5)}
              y1={toY(-4.8)}
              y2={toY(-4.8)}
              stroke="#F8FAFC"
              strokeWidth="2"
              strokeDasharray="12 10"
            />
            <text
              x={toX(2.5)}
              y={toY(-5.15)}
              textAnchor="middle"
              fill="#F8FAFC"
              fontSize="12"
              fontWeight="bold"
            >
              JALAN LINGKUNGAN DEPAN
            </text>

            {/* Kavling tanah 5 x 12 m */}
            <rect
              x={toX(0)}
              y={toY(SPEC.landYMax)}
              width={SPEC.landW * S}
              height={SPEC.landD * S}
              fill="#DCEBD0"
              stroke="#6B8F53"
              strokeWidth="2"
            />

            {/* Jalur paving depan */}
            <rect
              x={toX(1.55)}
              y={toY(-1.5)}
              width={1.2 * S}
              height={2.5 * S}
              fill="#CFD4D8"
              stroke="#9AA0A6"
              strokeWidth="1"
            />
            {[-3.4, -3.0, -2.6, -2.2, -1.8].map((yy) => (
              <line
                key={yy}
                x1={toX(1.55)}
                x2={toX(2.75)}
                y1={toY(yy)}
                y2={toY(yy)}
                stroke="#A9AEB3"
                strokeWidth="1"
              />
            ))}
            {/* Taman depan label */}
            <text x={toX(0.8)} y={toY(-2.6)} textAnchor="middle" fontSize="10" fill="#3F6330" fontWeight="600">
              Taman
            </text>
            <text x={toX(4.25)} y={toY(-2.6)} textAnchor="middle" fontSize="10" fill="#3F6330" fontWeight="600">
              Halaman
            </text>

            {/* Lantai teras */}
            <rect
              x={toX(0)}
              y={toY(0)}
              width={2.65 * S}
              height={SPEC.porchDepth * S}
              fill="#E8E5DF"
            />

            {/* Lantai bangunan inti */}
            <rect
              x={toX(0)}
              y={toY(SPEC.houseD)}
              width={SPEC.houseW * S}
              height={SPEC.houseD * S}
              fill="#F3F5F7"
            />
            {/* Lantai KM warna abu sedikit lebih gelap */}
            <rect
              x={toX(3.55)}
              y={toY(3.1)}
              width={1.3 * S}
              height={1.6 * S}
              fill="#D3D7DA"
            />

            {/* Objek furnitur placement */}
            {placements.map((p) => {
              const pw = p.widthM * S;
              const pd = p.depthM * S;
              const isSel = p.uid === selectedUid;
              const defaultTint =
                p.tint || (p.kind === "stock" ? STOCK_MAP[p.assetId]?.defaultTint : undefined) || "#7FA6D9";
              const strokeC = isSel ? "#1D4ED8" : "#475569";
              return (
                <g
                  key={p.uid}
                  transform={`translate(${toX(p.x)} ${toY(p.y)}) rotate(${-p.rotDeg})`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect(p.uid);
                  }}
                  className="cursor-pointer"
                >
                  <rect
                    x={-pw / 2}
                    y={-pd / 2}
                    width={pw}
                    height={pd}
                    fill={p.kind === "custom" ? "#93C5FD" : defaultTint}
                    fillOpacity={0.62}
                    stroke={strokeC}
                    strokeWidth={isSel ? 3 : 1.4}
                    rx={2}
                  />
                </g>
              );
            })}

            {/* Fasad biru di luar dinding Y = 0 (x 2,65..4,20) */}
            <rect
              x={toX(2.65)}
              y={toY(0)}
              width={1.55 * S}
              height={0.07 * S}
              fill="#1E66DC"
            />

            {/* Semua dinding solid */}
            {wallBoxes.map((b, i) =>
              b.op === "box" ? (
                <rect
                  key={i}
                  x={toX(b.x)}
                  y={toY(b.y + b.dy)}
                  width={Math.max(0.8, b.dx * S)}
                  height={Math.max(0.8, b.dy * S)}
                  fill="#334155"
                />
              ) : null
            )}

            {/* Simbol jendela & roster & daun pintu */}
            {WALL_SEGS.map((seg) =>
              seg.openings.map((o, idx) => {
                if (o.kind === "window" || o.kind === "windowNarrow" || o.kind === "windowBack") {
                  // Dua garis kaca biru di celah jendela
                  if (seg.axis === "x") {
                    return (
                      <g key={`w-${seg.id}-${idx}`}>
                        <line
                          x1={toX(o.a1)}
                          x2={toX(o.a2)}
                          y1={toY(seg.pos + seg.thick * 0.32)}
                          y2={toY(seg.pos + seg.thick * 0.32)}
                          stroke="#1E88E5"
                          strokeWidth="2.4"
                        />
                        <line
                          x1={toX(o.a1)}
                          x2={toX(o.a2)}
                          y1={toY(seg.pos + seg.thick * 0.72)}
                          y2={toY(seg.pos + seg.thick * 0.72)}
                          stroke="#1E88E5"
                          strokeWidth="2.4"
                        />
                      </g>
                    );
                  }
                  return (
                    <line
                      key={`w-${seg.id}-${idx}`}
                      x1={toX(seg.pos + seg.thick / 2)}
                      x2={toX(seg.pos + seg.thick / 2)}
                      y1={toY(o.a1)}
                      y2={toY(o.a2)}
                      stroke="#1E88E5"
                      strokeWidth="4"
                    />
                  );
                }
                if (o.kind === "roster") {
                  return (
                    <rect
                      key={`r-${seg.id}-${idx}`}
                      x={toX(o.a1 + 0.03)}
                      y={toY(seg.pos + seg.thick * 0.7)}
                      width={(o.a2 - o.a1 - 0.06) * S}
                      height={seg.thick * 0.4 * S}
                      fill="#D8C69C"
                      stroke="#8E7342"
                      strokeWidth="1.5"
                      strokeDasharray="3 2"
                    />
                  );
                }
                // Daun pintu sesuai posisi saat ini
                if (o.doorId) {
                  const d = DOORS.find((dd) => dd.id === o.doorId);
                  if (!d) return null;
                  const openDeg = doorAngles[d.id] !== undefined ? doorAngles[d.id] : d.defaultOpenDeg;
                  const totalDeg = d.baseAngleDeg + d.swingSign * openDeg;
                  const rad = (totalDeg * Math.PI) / 180;
                  const endX = d.hingeX + d.leafW * Math.cos(rad);
                  const endY = d.hingeY + d.leafW * Math.sin(rad);
                  // Garis bukaan penuh pintu (garis abu halus)
                  return (
                    <g key={`d-${seg.id}-${idx}`} pointerEvents="none">
                      <line
                        x1={toX(d.hingeX)}
                        y1={toY(d.hingeY)}
                        x2={toX(endX)}
                        y2={toY(endY)}
                        stroke={o.doorId === "bath" ? "#94A3B8" : "#1E293B"}
                        strokeWidth={o.doorId === "main" ? 4 : 3}
                        strokeLinecap="round"
                      />
                    </g>
                  );
                }
                return null;
              })
            )}

            {/* Label ruangan */}
            {ROOM_LABELS.map((r) => {
              const fs = r.fontSize || 12;
              const sx = toX(r.labelX);
              const sy = toY(r.labelY);
              return (
                <g key={r.id} pointerEvents="none">
                  <rect
                    x={sx - (r.name.length * fs * 0.3 + 12)}
                    y={sy - fs - 5}
                    width={Math.max(70, r.dimsText.length * 5.6 + 12)}
                    height={r.areaText ? fs * 3.2 : fs * 2.3}
                    rx="4"
                    fill="#FFFFFF"
                    fillOpacity="0.82"
                  />
                  <text
                    x={sx}
                    y={sy - 4}
                    textAnchor="middle"
                    fontSize={fs}
                    fontWeight="700"
                    fill="#1E293B"
                  >
                    {r.name}
                  </text>
                  <text
                    x={sx}
                    y={sy + fs - 1}
                    textAnchor="middle"
                    fontSize={fs * 0.82}
                    fill="#475569"
                  >
                    {r.dimsText}
                  </text>
                  {r.areaText && (
                    <text
                      x={sx}
                      y={sy + fs * 2}
                      textAnchor="middle"
                      fontSize={fs * 0.82}
                      fontWeight="700"
                      fill="#1D63D8"
                    >
                      {r.areaText}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Garis ukur lebar 5,00 m di depan */}
            <g stroke="#1E40AF" strokeWidth="1.4">
              <line x1={toX(0)} x2={toX(5)} y1={toY(-6.1)} y2={toY(-6.1)} />
              <line x1={toX(0)} x2={toX(0)} y1={toY(-5.8)} y2={toY(-6.4)} />
              <line x1={toX(5)} x2={toX(5)} y1={toY(-5.8)} y2={toY(-6.4)} />
            </g>
            <text x={toX(2.5)} y={toY(-6.2) + 5} textAnchor="middle" fontSize="13" fontWeight="bold" fill="#1E40AF">
              Lebar 5,00 m
            </text>

            {/* Garis ukur panjang kavling 12,00 m di kiri */}
            <g stroke="#1E40AF" strokeWidth="1.4">
              <line x1={toX(-1.2)} x2={toX(-1.2)} y1={toY(SPEC.landYMin)} y2={toY(SPEC.landYMax)} />
              <line x1={toX(-1.4)} x2={toX(-1.0)} y1={toY(SPEC.landYMin)} y2={toY(SPEC.landYMin)} />
              <line x1={toX(-1.4)} x2={toX(-1.0)} y1={toY(SPEC.landYMax)} y2={toY(SPEC.landYMax)} />
            </g>
            <text
              x={toX(-1.45)}
              y={toY(2)}
              textAnchor="middle"
              fontSize="13"
              fontWeight="bold"
              fill="#1E40AF"
              transform={`rotate(-90 ${toX(-1.45)} ${toY(2)})`}
            >
              Panjang Kavling 12,00 m (60 m²)
            </text>

            {/* Garis ukur bangunan 6,0 m di kanan */}
            <g stroke="#0F766E" strokeWidth="1.4">
              <line x1={toX(5.65)} x2={toX(5.65)} y1={toY(0)} y2={toY(6.0)} />
              <line x1={toX(5.45)} x2={toX(5.85)} y1={toY(0)} y2={toY(0)} />
              <line x1={toX(5.45)} x2={toX(5.85)} y1={toY(6.0)} y2={toY(6.0)} />
            </g>
            <text
              x={toX(5.95)}
              y={toY(3)}
              textAnchor="middle"
              fontSize="12"
              fontWeight="bold"
              fill="#0F766E"
              transform={`rotate(-90 ${toX(5.95)} ${toY(3)})`}
            >
              Bangunan 6,00 m
            </text>

            {/* Legenda arah */}
            <g transform={`translate(${toX(5.8)} ${toY(7.4)})`}>
              <circle r="20" fill="#FFFFFF" stroke="#94A3B8" />
              <path d="M0 -13L7 8L0 3L-7 8Z" fill="#1D63D8" />
              <text y="-25" textAnchor="middle" fontSize="11" fontWeight="bold" fill="#334155">
                Belakang
              </text>
            </g>
          </svg>
        </div>

        {/* Panel kanan tabel ukuran & catatan */}
        <div className="space-y-3 text-xs text-slate-700">
          {placeModeActive && (
            <div className="rounded-xl bg-blue-600 p-3 text-white font-medium">
              Mode menaruh aset aktif — klik area lantai di denah ini untuk meletakkan objek (bisa juga langsung klik di 3D).
            </div>
          )}
          <div className="rounded-xl border border-slate-200 p-3">
            <div className="font-bold text-sm text-slate-900 mb-2">Ukuran Ruang Hasil Estimasi</div>
            <div className="space-y-2.5">
              {ROOM_TABLE.map((r) => (
                <div key={r.name} className="border-b border-slate-100 last:border-0 pb-2 last:pb-0">
                  <div className="font-semibold text-slate-900">{r.name}</div>
                  <div className="flex justify-between text-blue-700 font-medium mt-0.5">
                    <span>{r.dims}</span>
                    <span>{r.area}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{r.desc}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1.5 text-[11.5px] leading-relaxed">
            <div className="font-semibold text-slate-800">Legenda & Spesifikasi:</div>
            <div>• Garis gelap tebal = dinding bata/batako (luar 15 cm, partisi 10 cm).</div>
            <div>• Garis biru = jendela aluminium hitam; strip krem putus-putus = roster beton.</div>
            <div>• Garis hitam tebal di celah = posisi daun pintu sesuai sudut terbuka saat ini di preview 3D.</div>
            <div>• Plafon gypsum datar tinggi <strong>2,70 m</strong>; puncak atap ±<strong>4,15 m</strong> dari lantai (kemiringan ±28°).</div>
            <div>• Kotak berwarna = objek stock/furnitur yang sedang Anda tempatkan ({placements.length} objek). Klik salah satu untuk memilih dan mengubah ukurannya di panel kanan.</div>
          </div>
        </div>
      </div>
    </ModalShell>
  );
}
