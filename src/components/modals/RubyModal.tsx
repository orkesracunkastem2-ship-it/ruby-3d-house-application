"use client";

import React, { useMemo, useState } from "react";
import { Code2, Download, Copy, Check, Terminal, FileCode2, Lightbulb } from "lucide-react";
import { generateRubyScript, makeSingleLineRuby } from "@/lib/rubyGenerator";
import { Placement } from "@/lib/types";
import { ModalShell } from "./ModalShell";

async function safeCopy(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback ke textarea
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    ta.style.top = "0";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export function RubyModal({
  open,
  onClose,
  placements,
  getCurrentDoorAngles,
}: {
  open: boolean;
  onClose: () => void;
  placements: Placement[];
  getCurrentDoorAngles: () => Record<string, number>;
}) {
  const [includeSite, setIncludeSite] = useState(true);
  const [includeNeighbors, setIncludeNeighbors] = useState(false);
  const [includeFurniture, setIncludeFurniture] = useState(true);
  const [doorMode, setDoorMode] = useState<"default" | "open" | "preview">("default");
  const [tab, setTab] = useState<"pretty" | "oneline">("pretty");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const rubyCode = useMemo(() => {
    if (!open) return "";
    const currentAngles = doorMode === "preview" ? getCurrentDoorAngles() : undefined;
    return generateRubyScript({
      includeSite,
      includeNeighbors,
      includeFurniture,
      doorMode,
      currentDoorOpen: currentAngles,
      placements,
    });
  }, [open, includeSite, includeNeighbors, includeFurniture, doorMode, placements, getCurrentDoorAngles]);

  const oneLine = useMemo(() => (rubyCode ? makeSingleLineRuby(rubyCode) : ""), [rubyCode]);

  const handleCopy = async (key: string, text: string) => {
    const ok = await safeCopy(text);
    if (ok) {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2400);
    } else {
      alert("Browser membatasi akses clipboard otomatis. Silakan blok teks pada kotak di bawah lalu tekan Ctrl+C.");
    }
  };

  const handleDownload = () => {
    const blob = new Blob([rubyCode], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "rumah-subsidi-30-60-blue-gable.rb";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Output Ruby untuk SketchUp (Ruby Console)"
      subtitle="Script otomatis membuat rumah subsidi 30/60 sesuai referensi dalam satuan meter di SketchUp"
      icon={<Code2 className="h-5 w-5" />}
      maxWidthClass="max-w-5xl"
    >
      <div className="space-y-4">
        {/* Dua cara menjalankan */}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3.5">
            <div className="flex items-center gap-2 font-semibold text-blue-900 text-sm">
              <Terminal className="h-4 w-4" />
              Cara 1 — Paste Langsung di Ruby Console (Praktis)
            </div>
            <ol className="mt-2 space-y-1 text-xs leading-relaxed text-slate-700 list-decimal pl-4">
              <li>
                Klik tombol <strong>Salin Perintah 1-Baris</strong> di bawah.
              </li>
              <li>
                Buka SketchUp → menu <strong>Window → Ruby Console</strong>.
              </li>
              <li>
                Klik pada baris perintah console → tekan <strong>Ctrl+V</strong> (Paste) → tekan <strong>Enter</strong>.
              </li>
              <li>
                Dalam ±2 detik rumah lengkap muncul. Tampilan akhir di-zoom otomatis.
              </li>
            </ol>
            <p className="mt-2 text-[11px] text-blue-800/80">
              Perintah dikemas menjadi 1 baris utuh (eval base64) supaya tidak terpotong error ketika di-paste.
            </p>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
            <div className="flex items-center gap-2 font-semibold text-emerald-900 text-sm">
              <FileCode2 className="h-4 w-4" />
              Cara 2 — Unduh File .rb Lalu Load (Kode Bisa Diedit)
            </div>
            <ol className="mt-2 space-y-1 text-xs leading-relaxed text-slate-700 list-decimal pl-4">
              <li>
                Klik <strong>Unduh File .rb</strong> untuk menyimpan ke komputer Anda.
              </li>
              <li>
                Di SketchUp Ruby Console ketik satu baris berikut (sesuaikan lokasi file unduhan Anda):
                <code className="mt-1 block rounded bg-slate-900 px-2 py-1 text-[11px] text-emerald-300 select-all">
                  load &quot;C:/Users/Nama/Downloads/rumah-subsidi-30-60-blue-gable.rb&quot;
                </code>
              </li>
            </ol>
            <p className="mt-2 text-[11px] text-emerald-800/80 flex items-start gap-1">
              <Lightbulb className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              Ingin objek rumah hasil Ruby ini bisa di-drag di web? Di SketchUp pilih File → Export → 3D Model (format .glb), lalu upload .glb-nya ke tab Custom GLB di web ini!
            </p>
          </div>
        </div>

        {/* Opsi konfigurasi skrip */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-600 mb-2.5">
            Opsi Bagian Model yang Dibuat di SketchUp
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 accent-blue-600"
                checked={includeSite}
                onChange={(e) => setIncludeSite(e.target.checked)}
              />
              <span>
                <strong>Halaman & Kavling 60 m²</strong>
                <br />
                Tanah 5×12 m, paving, undakan & pagar belakang
              </span>
            </label>
            <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 accent-blue-600"
                checked={includeNeighbors}
                onChange={(e) => setIncludeNeighbors(e.target.checked)}
              />
              <span>
                <strong>Deretan Rumah Tetangga & Jalan</strong>
                <br />
                4 unit rumah biru di kiri-kanan + jalan aspal (seperti Foto 10)
              </span>
            </label>
            <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 accent-blue-600"
                checked={includeFurniture}
                onChange={(e) => setIncludeFurniture(e.target.checked)}
              />
              <span>
                <strong>Sertakan Furnitur Stock</strong>
                <br />
                Posisi & ukuran mengikuti preview 3D Anda saat ini ({placements.filter((p) => p.kind === "stock").length} item)
              </span>
            </label>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Posisi pintu saat dibuat</label>
              <select
                className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-800"
                value={doorMode}
                onChange={(e) => setDoorMode(e.target.value as "default" | "open" | "preview")}
              >
                <option value="default">Sesuai foto (depan tertutup, kamar terbuka)</option>
                <option value="open">Semua pintu terbuka</option>
                <option value="preview">Ikuti posisi pintu saat ini di 3D</option>
              </select>
            </div>
          </div>
        </div>

        {/* Tombol aksi */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => handleCopy("oneline", oneLine)}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-blue-700 transition"
          >
            {copiedKey === "oneline" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copiedKey === "oneline" ? "Tersalin! Siap di-paste di Ruby Console" : "Salin Perintah 1-Baris (Paste Ruby Console)"}
          </button>
          <button
            onClick={() => handleCopy("pretty", rubyCode)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 transition"
          >
            {copiedKey === "pretty" ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
            {copiedKey === "pretty" ? "Kode Ruby tersalin" : "Salin Kode Ruby Lengkap"}
          </button>
          <button
            onClick={handleDownload}
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-600 bg-emerald-600 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-emerald-700 transition"
          >
            <Download className="h-4 w-4" />
            Unduh File .rb
          </button>
          <span className="ml-auto text-xs text-slate-500">
            {rubyCode.split("\n").length} baris • {(new Blob([rubyCode]).size / 1024).toFixed(1)} KB
          </span>
        </div>

        {/* Preview kode */}
        <div className="rounded-xl overflow-hidden border border-slate-800 bg-slate-950">
          <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900 px-3 py-1.5">
            <div className="flex gap-1">
              <button
                onClick={() => setTab("pretty")}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  tab === "pretty" ? "bg-slate-700 text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                Kode Ruby Rapi (untuk file .rb / dibaca)
              </button>
              <button
                onClick={() => setTab("oneline")}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  tab === "oneline" ? "bg-slate-700 text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                Tampilan Perintah 1-Baris (untuk Ruby Console)
              </button>
            </div>
            <span className="text-[11px] text-slate-400 font-mono">Ruby • SketchUp API</span>
          </div>
          <pre className="max-h-[34vh] overflow-auto p-3 text-[11.5px] leading-relaxed text-slate-100 font-mono whitespace-pre-wrap break-all select-text">
            {tab === "pretty" ? rubyCode : oneLine}
          </pre>
        </div>
      </div>
    </ModalShell>
  );
}
