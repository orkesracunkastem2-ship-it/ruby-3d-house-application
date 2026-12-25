"use client";

import React, { useEffect, useState } from "react";
import { FolderOpen, Save, Trash2, RefreshCw } from "lucide-react";
import { ModalShell } from "./ModalShell";
import { Placement, SavedSceneRow } from "@/lib/types";

export function SavedScenesModal({
  open,
  onClose,
  onLoadPlacements,
  getPlacements,
  onNotify,
}: {
  open: boolean;
  onClose: () => void;
  onLoadPlacements: (p: Placement[]) => void;
  getPlacements: () => Placement[];
  onNotify: (msg: string, type?: "success" | "error") => void;
}) {
  const [name, setName] = useState("Desain Rumah Subsidi Saya");
  const [rows, setRows] = useState<SavedSceneRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);

  const fetchList = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/scenes", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && Array.isArray(data.scenes)) {
        setRows(data.scenes);
      }
    } catch {
      onNotify("Gagal mengambil daftar desain dari server.", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) fetchList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleSave = async () => {
    if (!name.trim()) {
      onNotify("Isi nama desain terlebih dahulu.", "error");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/scenes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), placements: getPlacements() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan");
      onNotify(`Desain "${name.trim()}" berhasil disimpan ke database.`, "success");
      fetchList();
    } catch (e) {
      onNotify(e instanceof Error ? e.message : "Gagal menyimpan desain.", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Hapus desain tersimpan ini dari database?")) return;
    try {
      await fetch(`/api/scenes/${id}`, { method: "DELETE" });
      fetchList();
    } catch {
      onNotify("Gagal menghapus desain.", "error");
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Desain Tersimpan (PostgreSQL)"
      subtitle="Simpan seluruh posisi & ukuran objek yang Anda tata di rumah, lalu muat kapan saja"
      icon={<FolderOpen className="h-5 w-5" />}
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-4">
        <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-4">
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">Simpan penataan saat ini sebagai desain baru</label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Denah dengan kasur double di KT1"
              className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            />
            <button
              onClick={handleSave}
              disabled={busy}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {busy ? "Menyimpan..." : "Simpan Desain"}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-800">Daftar Desain Tersimpan ({rows.length})</h3>
          <button
            onClick={fetchList}
            className="inline-flex items-center gap-1.5 text-xs text-blue-600 hover:underline"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Muat ulang
          </button>
        </div>

        {rows.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
            {loading ? "Memuat dari database..." : "Belum ada desain tersimpan. Simpan desain pertama Anda di atas."}
          </div>
        ) : (
          <div className="space-y-2 max-h-[45vh] overflow-y-auto pr-1">
            {rows.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 hover:border-blue-300 transition"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900 text-sm truncate">{r.name}</div>
                  <div className="text-xs text-slate-500">
                    {Array.isArray(r.placements) ? r.placements.length : 0} objek •{" "}
                    {r.createdAt ? new Date(r.createdAt).toLocaleString("id-ID") : "-"}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => {
                      if (Array.isArray(r.placements)) {
                        onLoadPlacements(r.placements);
                        onNotify(`Desain "${r.name}" dimuat ke 3D preview.`, "success");
                        onClose();
                      }
                    }}
                    className="rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                  >
                    Muat
                  </button>
                  <button
                    onClick={() => handleDelete(r.id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    title="Hapus desain"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </ModalShell>
  );
}
