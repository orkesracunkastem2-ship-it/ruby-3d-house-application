"use client";

import React, { useEffect, useState } from "react";
import { Box, Save, CheckCircle2 } from "lucide-react";
import { ModalShell } from "./ModalShell";

export interface GlbSaveJob {
  title: string;
  subtitle: string;
  initialName: string;
  initialW: number;
  initialD: number;
  initialH: number;
  thumbnail: string;
  fileSizeLabel: string;
  onSave: (opts: { name: string; widthM: number; depthM: number; heightM: number; alsoPlace: boolean }) => Promise<void>;
}

export function GlbSaveModal({
  job,
  onClose,
}: {
  job: GlbSaveJob | null;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [w, setW] = useState("1");
  const [d, setD] = useState("1");
  const [h, setH] = useState("1");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (job) {
      setName(job.initialName);
      setW(String(Math.round(job.initialW * 100) / 100 || 1));
      setD(String(Math.round(job.initialD * 100) / 100 || 1));
      setH(String(Math.round(job.initialH * 100) / 100 || 1));
    }
  }, [job]);

  const handleSubmit = async (alsoPlace: boolean) => {
    if (!job) return;
    const widthM = Math.max(0.05, parseFloat(w) || 1);
    const depthM = Math.max(0.05, parseFloat(d) || 1);
    const heightM = Math.max(0.05, parseFloat(h) || 1);
    setSaving(true);
    try {
      await job.onSave({ name: name.trim() || job.initialName, widthM, depthM, heightM, alsoPlace });
      onClose();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Gagal menyimpan objek GLB custom.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      open={!!job}
      onClose={() => {
        if (!saving) onClose();
      }}
      title={job?.title || "Simpan GLB Custom"}
      subtitle={job?.subtitle || ""}
      icon={<Box className="h-5 w-5" />}
      maxWidthClass="max-w-xl"
      footer={
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            disabled={saving}
            onClick={onClose}
            className="rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-200"
          >
            Batal
          </button>
          <button
            disabled={saving}
            onClick={() => handleSubmit(false)}
            className="rounded-xl border border-blue-300 bg-white px-3.5 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50"
          >
            Simpan ke Koleksi Saja
          </button>
          <button
            disabled={saving}
            onClick={() => handleSubmit(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? "Menyimpan ke database..." : "Simpan & Tambahkan ke Rumah"}
          </button>
        </div>
      }
    >
      {job && (
        <div className="space-y-4 text-xs text-slate-700">
          <div className="flex items-center gap-4 rounded-xl bg-slate-50 border border-slate-200 p-3">
            <div className="h-24 w-24 shrink-0 overflow-hidden rounded-lg bg-white border border-slate-200 flex items-center justify-center">
              {job.thumbnail ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={job.thumbnail} alt={job.initialName} className="h-full w-full object-contain" />
              ) : (
                <Box className="h-10 w-10 text-slate-400" />
              )}
            </div>
            <div className="space-y-1.5">
              <div className="text-sm font-bold text-slate-900">{job.initialName}</div>
              <div className="text-slate-500">{job.fileSizeLabel}</div>
              <div className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Model 3D berhasil dibaca & ditengahkan ke alas lantai
              </div>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-800 mb-1">Nama Objek di Koleksi</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              placeholder="Nama objek"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-semibold text-slate-800">
                Ukuran Objek Saat Ditempatkan (meter — Lebar × Panjang × Tinggi)
              </label>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <span className="block text-[11px] text-slate-500 mb-1">Lebar (P)</span>
                <input
                  type="number"
                  step="0.05"
                  min="0.05"
                  value={w}
                  onChange={(e) => setW(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm font-semibold text-slate-900"
                />
              </div>
              <div>
                <span className="block text-[11px] text-slate-500 mb-1">Panjang / Dalam (L)</span>
                <input
                  type="number"
                  step="0.05"
                  min="0.05"
                  value={d}
                  onChange={(e) => setD(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm font-semibold text-slate-900"
                />
              </div>
              <div>
                <span className="block text-[11px] text-slate-500 mb-1">Tinggi (T)</span>
                <input
                  type="number"
                  step="0.05"
                  min="0.05"
                  value={h}
                  onChange={(e) => setH(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm font-semibold text-slate-900"
                />
              </div>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
              Kami memperkirakan ukuran model dari file 3D Anda secara otomatis. Objek GLB akan diskalakan secara proporsional mengikuti angka di atas, sehingga pasti pas dengan ukuran ruangan 30 m² rumah subsidi (tidak terlalu raksasa atau mini akibat perbedaan satuan file asli).
            </p>
          </div>
        </div>
      )}
    </ModalShell>
  );
}
