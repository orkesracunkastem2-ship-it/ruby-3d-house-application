"use client";

import React from "react";
import { Calculator, Ruler, Wallet, Lightbulb } from "lucide-react";
import { ModalShell } from "./ModalShell";
import {
  CostItem,
  DESIGNER_NOTES,
  ROOM_TABLE,
  SPEC,
} from "@/lib/designSpec";
import { Placement } from "@/lib/types";

function rp(n: number): string {
  return "Rp " + Math.round(n).toLocaleString("id-ID");
}

export function EstimateModal({
  open,
  onClose,
  costs,
  onChangeCosts,
  placements,
}: {
  open: boolean;
  onClose: () => void;
  costs: CostItem[];
  onChangeCosts: (next: CostItem[]) => void;
  placements: Placement[];
}) {
  const totalConstr = costs.reduce((s, c) => s + c.qty * c.unitPrice, 0);
  const stockPlacements = placements.filter((p) => p.kind === "stock");
  const totalFurn = stockPlacements.reduce((s, p) => s + (p.price || 0), 0);
  const customCount = placements.filter((p) => p.kind === "custom").length;

  // Kelompokkan furnitur stock berdasarkan nama untuk ringkasan
  const grouped = new Map<string, { qty: number; sum: number }>();
  stockPlacements.forEach((p) => {
    const g = grouped.get(p.name) || { qty: 0, sum: 0 };
    g.qty++;
    g.sum += p.price || 0;
    grouped.set(p.name, g);
  });

  const updateQty = (id: string, val: number) => {
    onChangeCosts(costs.map((c) => (c.id === id ? { ...c, qty: isNaN(val) ? 0 : Math.max(0, val) } : c)));
  };
  const updatePrice = (id: string, val: number) => {
    onChangeCosts(costs.map((c) => (c.id === id ? { ...c, unitPrice: isNaN(val) ? 0 : Math.max(0, val) } : c)));
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Spesifikasi Ukuran & Estimasi Biaya (RAB Kasar)"
      subtitle="Angka ukuran diatur & diestimasi oleh desainer agar realistis sesuai foto referensi — harga satuan dapat diubah sesuai daerah Anda"
      icon={<Calculator className="h-5 w-5" />}
      maxWidthClass="max-w-5xl"
    >
      <div className="space-y-5 text-xs text-slate-700">
        {/* Ringkasan kartu besar */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl bg-blue-600 text-white p-3.5">
            <div className="text-[11px] uppercase tracking-wide text-blue-100 font-medium">Luas Tanah (Kavling)</div>
            <div className="text-xl font-bold mt-0.5">60 m²</div>
            <div className="text-[11px] text-blue-100 mt-0.5">5,0 × 12,0 m</div>
          </div>
          <div className="rounded-xl bg-slate-800 text-white p-3.5">
            <div className="text-[11px] uppercase tracking-wide text-slate-300 font-medium">Luas Bangunan Inti</div>
            <div className="text-xl font-bold mt-0.5">30 m²</div>
            <div className="text-[11px] text-slate-300 mt-0.5">5,0 × 6,0 m tertutup + teras 3,18 m²</div>
          </div>
          <div className="rounded-xl border border-blue-200 bg-blue-50 p-3.5">
            <div className="text-[11px] uppercase tracking-wide text-blue-700 font-semibold">Estimasi Konstruksi</div>
            <div className="text-lg font-bold text-blue-900 mt-0.5">{rp(totalConstr)}</div>
            <div className="text-[11px] text-blue-800 mt-0.5">± {rp(totalConstr / 30)} / m² bangunan</div>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5">
            <div className="text-[11px] uppercase tracking-wide text-amber-700 font-semibold">Isi Furnitur Aktif</div>
            <div className="text-lg font-bold text-amber-900 mt-0.5">{rp(totalFurn)}</div>
            <div className="text-[11px] text-amber-800 mt-0.5">{placements.length} objek sedang di 3D preview</div>
          </div>
        </div>

        {/* RAB konstruksi */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
              <Wallet className="h-4 w-4 text-blue-600" />
              A. Rincian Estimasi Biaya Membangun (Konstruksi Rumah Subsidi)
            </h3>
            <span className="text-[11px] text-slate-500">
              Harga borongan kisaran Jawa-Bekasi-Karawang untuk kualitas standar subsidi; ubah angka bila perlu.
            </span>
          </div>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs min-w-[640px]">
              <thead className="bg-slate-100 text-slate-700 font-semibold">
                <tr>
                  <th className="px-3 py-2">Uraian Pekerjaan</th>
                  <th className="px-2 py-2 w-16">Volume</th>
                  <th className="px-2 py-2 w-14">Satuan</th>
                  <th className="px-2 py-2 w-32">Harga Satuan</th>
                  <th className="px-3 py-2 w-32 text-right">Jumlah</th>
                </tr>
              </thead>
              <tbody>
                {costs.map((c) => (
                  <tr key={c.id} className="border-t border-slate-100 hover:bg-slate-50/70 align-top">
                    <td className="px-3 py-2">
                      <div className="font-medium text-slate-800">{c.name}</div>
                      <div className="text-[11px] text-slate-500">{c.note}</div>
                    </td>
                    <td className="px-2 py-2">
                      <input
                        type="number"
                        step="0.1"
                        value={c.qty}
                        onChange={(e) => updateQty(c.id, parseFloat(e.target.value))}
                        className="w-full rounded border border-slate-300 px-1.5 py-1 text-xs"
                      />
                    </td>
                    <td className="px-2 py-2 text-slate-600">{c.unit}</td>
                    <td className="px-2 py-2">
                      <input
                        type="number"
                        step="1000"
                        value={c.unitPrice}
                        onChange={(e) => updatePrice(c.id, parseFloat(e.target.value))}
                        className="w-full rounded border border-slate-300 px-1.5 py-1 text-xs"
                      />
                    </td>
                    <td className="px-3 py-2 text-right font-semibold text-slate-900">
                      {rp(c.qty * c.unitPrice)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-blue-50 border-t-2 border-blue-200 font-bold text-blue-950 text-sm">
                  <td className="px-3 py-2.5" colSpan={4}>
                    Total Estimasi Konstruksi (belum termasuk harga tanah & notaris):
                  </td>
                  <td className="px-3 py-2.5 text-right">{rp(totalConstr)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* Estimasi furnitur */}
        <div>
          <h3 className="font-bold text-sm text-slate-900 mb-2 flex items-center gap-1.5">
            <Wallet className="h-4 w-4 text-amber-600" />
            B. Estimasi Biaya Mengisi Rumah (Objek Stock yang Sedang Ditempatkan di Preview 3D)
          </h3>
          {grouped.size === 0 ? (
            <p className="text-slate-500 italic">Belum ada objek stock yang ditempatkan. Tarik aset dari panel kiri ke rumah.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {Array.from(grouped.entries()).map(([name, g]) => (
                <div key={name} className="rounded-lg border border-slate-200 bg-white px-3 py-2">
                  <div className="font-semibold text-slate-800">{name}</div>
                  <div className="text-[11px] text-slate-500">
                    {g.qty} buah • {rp(g.sum)}
                  </div>
                </div>
              ))}
              <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 font-semibold text-amber-900">
                Total Furnitur Stock: {rp(totalFurn)}
              </div>
              {customCount > 0 && (
                <div className="rounded-lg bg-sky-50 border border-sky-200 px-3 py-2 text-sky-900">
                  + {customCount} objek GLB Custom (harga mengikuti objek asli Anda)
                </div>
              )}
            </div>
          )}
        </div>

        {/* Tabel ukuran ruang */}
        <div>
          <h3 className="font-bold text-sm text-slate-900 mb-2 flex items-center gap-1.5">
            <Ruler className="h-4 w-4 text-emerald-600" />
            C. Tabel Ukuran Ruang Hasil Estimasi Desainer
          </h3>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs min-w-[520px]">
              <thead className="bg-slate-100 font-semibold text-slate-700">
                <tr>
                  <th className="px-3 py-2">Ruang / Zona</th>
                  <th className="px-3 py-2">Dimensi Bersih (P × L)</th>
                  <th className="px-3 py-2">Luas</th>
                  <th className="px-3 py-2">Keterangan</th>
                </tr>
              </thead>
              <tbody>
                {ROOM_TABLE.map((r) => (
                  <tr key={r.name} className="border-t border-slate-100">
                    <td className="px-3 py-2 font-semibold text-slate-800">{r.name}</td>
                    <td className="px-3 py-2 text-blue-700 font-medium">{r.dims}</td>
                    <td className="px-3 py-2 font-semibold">{r.area}</td>
                    <td className="px-3 py-2 text-slate-600">{r.desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-slate-600">
            <span className="rounded bg-slate-100 px-2 py-1">Ketebalan dinding luar: {SPEC.wallT * 100} cm</span>
            <span className="rounded bg-slate-100 px-2 py-1">Tebal partisi dalam: {SPEC.partT * 100} cm</span>
            <span className="rounded bg-slate-100 px-2 py-1">Tinggi plafon: {SPEC.wallH} m</span>
            <span className="rounded bg-slate-100 px-2 py-1">Puncak atap: ±{SPEC.ridgeZ} m</span>
            <span className="rounded bg-slate-100 px-2 py-1">Ambang jendela: {SPEC.sillZ} m</span>
            <span className="rounded bg-slate-100 px-2 py-1">Plafon teras kanopi: 2,38 m</span>
          </div>
        </div>

        {/* Penjelasan estimasi desainer */}
        <div className="rounded-xl bg-blue-50/60 border border-blue-100 p-4 space-y-3">
          <div className="font-bold text-sm text-blue-950 flex items-center gap-1.5">
            <Lightbulb className="h-4 w-4 text-blue-600" />
            Bagaimana Saya Menerjemahkan Foto Referensi Anda (Estimasi Desainer)
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {DESIGNER_NOTES.map((n) => (
              <div key={n.title} className="rounded-lg bg-white p-3 border border-blue-100">
                <div className="font-semibold text-slate-900 mb-1">{n.title}</div>
                <p className="text-slate-600 leading-relaxed text-[11.5px]">{n.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </ModalShell>
  );
}
