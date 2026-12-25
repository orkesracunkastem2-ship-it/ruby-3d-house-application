"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Box,
  Boxes,
  Building2,
  Calculator,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Eye,
  EyeOff,
  Footprints,
  FolderOpen,
  Grid3X3,
  Layers,
  LogIn,
  LogOut,
  Menu,
  Package,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Route,
  Ruler,
  Save,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Users,
  X,
  Repeat,
} from "lucide-react";
import { HouseViewer } from "@/lib/viewer3d";
import {
  CAMERA_PRESETS,
  DEFAULT_PLACEMENTS,
  DOORS,
  CostItem,
  SPEC,
  STOCK_ASSETS,
  STOCK_MAP,
  ROOM_TABLE,
  SIM_DESTINATIONS,
  getDefaultConstructionCosts,
} from "@/lib/designSpec";
import {
  Placement,
  CustomAssetMeta,
  StockCategory,
  SimMode,
  SimCameraMode,
  SimStatus,
} from "@/lib/types";
import {
  GlbTemplate,
  loadGlbFromArrayBuffer,
  loadGlbFromBase64,
  renderObjectThumbnail,
  arrayBufferToBase64,
} from "@/lib/glbUtils";
import { createStockGroupSized } from "@/lib/stockModels";
import { AssetIcon } from "./AssetIcon";
import { RubyModal } from "./modals/RubyModal";
import { FloorPlanModal } from "./modals/FloorPlanModal";
import { EstimateModal } from "./modals/EstimateModal";
import { SavedScenesModal } from "./modals/SavedScenesModal";
import { GlbSaveJob, GlbSaveModal } from "./modals/GlbSaveModal";

function uidGen(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  return "id-" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

interface PendingAsset {
  kind: "stock" | "custom";
  assetId: string;
  name: string;
  w: number;
  d: number;
  h: number;
}

export default function StudioApp() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<HouseViewer | null>(null);

  const [placements, setPlacements] = useState<Placement[]>(() =>
    DEFAULT_PLACEMENTS.map((p) => ({ ...p }))
  );
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [customAssets, setCustomAssets] = useState<CustomAssetMeta[]>([]);
  const [customLoading, setCustomLoading] = useState(false);
  const loadedCustomIdsRef = useRef<Set<string>>(new Set());
  const customTemplatesRef = useRef<Map<string, GlbTemplate>>(new Map());

  const [leftTab, setLeftTab] = useState<"stock" | "custom" | "list">("stock");
  const [stockCategory, setStockCategory] = useState<"Semua" | StockCategory>("Semua");
  const [search, setSearch] = useState("");
  const [rightTab, setRightTab] = useState<"props" | "spec">("props");

  const [showRoof, setShowRoof] = useState(true);
  const [showNeighbors, setShowNeighbors] = useState(true);
  const [showSite, setShowSite] = useState(true);
  const [showFurniture, setShowFurniture] = useState(true);
  const [showDimensions, setShowDimensions] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [snapGrid, setSnapGrid] = useState(true);

  const [pendingAsset, setPendingAsset] = useState<PendingAsset | null>(null);
  const [isAssetDragOver, setIsAssetDragOver] = useState(false);
  const [isFileDragOver, setIsFileDragOver] = useState(false);
  const dragCounterRef = useRef(0);

  const [costs, setCosts] = useState<CostItem[]>(() => getDefaultConstructionCosts());

  // Modals
  const [openRuby, setOpenRuby] = useState(false);
  const [openFloor, setOpenFloor] = useState(false);
  const [openEst, setOpenEst] = useState(false);
  const [openSaved, setOpenSaved] = useState(false);
  const [glbJob, setGlbJob] = useState<GlbSaveJob | null>(null);

  // Pintu manual state indicator
  const [doorManualState, setDoorManualState] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(DOORS.map((d) => [d.id, d.defaultOpenDeg > 20]))
  );

  // Simulasi
  const [simDestId, setSimDestId] = useState("ruang_tamu");
  const [simSpeed, setSimSpeed] = useState(1);
  const [simCamMode, setSimCamMode] = useState<SimCameraMode>("follow");
  const [simStatus, setSimStatus] = useState<SimStatus>({
    running: false,
    paused: false,
    mode: "in",
    phaseText: "Siap menjalankan simulasi",
    locationText: "-",
    progress: 0,
    cycleCount: 0,
  });

  // Drawer untuk layar kecil
  const [mobilePanel, setMobilePanel] = useState<"none" | "assets" | "props">("none");

  // Toast
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" | "info" } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const notify = useCallback((msg: string, type: "success" | "error" | "info" = "info") => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ msg, type });
    toastTimerRef.current = setTimeout(() => setToast(null), 3800);
  }, []);

  // Ref state untuk callback viewer agar selalu membaca state terbaru
  const latestRef = useRef({ placements, selectedUid, pendingAsset });
  latestRef.current = { placements, selectedUid, pendingAsset };

  const addPlacementAt = useCallback(
    (pa: PendingAsset, x: number, y: number, z: number, selectIt = true): string => {
      const defPrice =
        pa.kind === "stock" ? STOCK_MAP[pa.assetId]?.price || 0 : 0;
      const newItem: Placement = {
        uid: uidGen(),
        kind: pa.kind,
        assetId: pa.assetId,
        name: pa.name,
        x: Math.round(x * 100) / 100,
        y: Math.round(y * 100) / 100,
        z,
        rotDeg: 0,
        widthM: pa.w,
        depthM: pa.d,
        heightM: pa.h,
        tint: pa.kind === "stock" ? STOCK_MAP[pa.assetId]?.defaultTint : undefined,
        price: defPrice,
      };
      setPlacements((prev) => [...prev, newItem]);
      if (selectIt) {
        setSelectedUid(newItem.uid);
        setRightTab("props");
      }
      return newItem.uid;
    },
    []
  );

  // Muat daftar custom GLB dari database saat mount
  const fetchCustomList = useCallback(async () => {
    setCustomLoading(true);
    try {
      const res = await fetch("/api/assets", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && Array.isArray(data.assets)) {
        setCustomAssets(data.assets);
      }
    } catch {
      // Biarkan aplikasi tetap jalan walau fetch pertama gagal
    } finally {
      setCustomLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCustomList();
  }, [fetchCustomList]);

  // Fungsi memastikan GLB custom sudah ter-load template-nya di viewer
  const ensureCustomInViewer = useCallback(
    async (assetId: string) => {
      const viewer = viewerRef.current;
      if (!viewer) return;
      if (loadedCustomIdsRef.current.has(assetId)) return;
      loadedCustomIdsRef.current.add(assetId); // tandai sedang dimuat agar tidak duplikat fetch
      try {
        const res = await fetch(`/api/assets/${assetId}`, { cache: "no-store" });
        const data = await res.json();
        if (!res.ok || !data.asset?.glbBase64) throw new Error("File GLB tidak ditemukan di server");
        const tmpl = await loadGlbFromBase64(data.asset.glbBase64);
        customTemplatesRef.current.set(assetId, tmpl);
        viewer.registerCustomGlb(assetId, tmpl);
      } catch (e) {
        loadedCustomIdsRef.current.delete(assetId);
        console.error(e);
        notify("Gagal memuat file GLB custom dari database.", "error");
      }
    },
    [notify]
  );

  // Pastikan semua placement custom punya model GLB-nya dimuat
  useEffect(() => {
    placements.forEach((p) => {
      if (p.kind === "custom" && !loadedCustomIdsRef.current.has(p.assetId)) {
        ensureCustomInViewer(p.assetId);
      }
    });
  }, [placements, ensureCustomInViewer]);

  // Mount HouseViewer sekali
  const onMovePlacementCb = useRef((uid: string, x: number, y: number, z: number) => {
    setPlacements((prev) => prev.map((p) => (p.uid === uid ? { ...p, x, y, z } : p)));
  });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const viewer = new HouseViewer(el, {
      onSelectPlacement: (uid) => {
        setSelectedUid(uid);
        if (uid) setRightTab("props");
      },
      onMovePlacement: (uid, x, y, z) => onMovePlacementCb.current(uid, x, y, z),
      onPlaceAssetAt: (x, y, z) => {
        const pa = latestRef.current.pendingAsset;
        if (pa) {
          addPlacementAt(pa, x, y, z, true);
          setPendingAsset(null);
        }
      },
      onSimUpdate: (st) => setSimStatus(st),
      onRoofAutoHidden: () => setShowRoof(false),
    });
    viewer.setPlacements(latestRef.current.placements);
    viewerRef.current = viewer;

    return () => {
      viewer.dispose();
      viewerRef.current = null;
    };
  }, [addPlacementAt]);

  useEffect(() => {
    viewerRef.current?.setPlacements(placements);
  }, [placements]);

  useEffect(() => {
    viewerRef.current?.setSelected(selectedUid);
  }, [selectedUid]);

  useEffect(() => {
    viewerRef.current?.setLayerVisibility({
      roof: showRoof,
      neighbors: showNeighbors,
      site: showSite,
      furniture: showFurniture,
      dimensions: showDimensions,
      grid: showGrid,
    });
  }, [showRoof, showNeighbors, showSite, showFurniture, showDimensions, showGrid]);

  useEffect(() => {
    viewerRef.current?.setSnapGrid(snapGrid);
  }, [snapGrid]);

  useEffect(() => {
    viewerRef.current?.setPlaceMode(!!pendingAsset);
  }, [pendingAsset]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "Escape") {
        setPendingAsset(null);
        setSelectedUid(null);
      } else if ((e.key === "Delete" || e.key === "Backspace") && selectedUid) {
        setPlacements((prev) => prev.filter((p) => p.uid !== selectedUid));
        setSelectedUid(null);
      } else if ((e.key === "r" || e.key === "R") && selectedUid) {
        setPlacements((prev) =>
          prev.map((p) => (p.uid === selectedUid ? { ...p, rotDeg: (p.rotDeg + 45) % 360 } : p))
        );
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedUid]);

  const selectedPlacement = useMemo(
    () => placements.find((p) => p.uid === selectedUid) || null,
    [placements, selectedUid]
  );

  const updatePlacement = (uid: string, patch: Partial<Placement>) => {
    setPlacements((prev) => prev.map((p) => (p.uid === uid ? { ...p, ...patch } : p)));
  };

  // Filtered stock
  const filteredStock = useMemo(() => {
    return STOCK_ASSETS.filter((s) => {
      const matchCat = stockCategory === "Semua" || s.category === stockCategory;
      const matchQ =
        search.trim() === "" ||
        s.name.toLowerCase().includes(search.toLowerCase()) ||
        s.category.toLowerCase().includes(search.toLowerCase());
      return matchCat && matchQ;
    });
  }, [stockCategory, search]);

  // ==========================================================================
  // Alur Simpan & Upload GLB Custom
  // ==========================================================================

  const saveCustomToServer = async (
    name: string,
    category: string,
    widthM: number,
    depthM: number,
    heightM: number,
    fileSize: number,
    thumbnail: string,
    glbBase64: string
  ): Promise<CustomAssetMeta> => {
    const res = await fetch("/api/assets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        category,
        widthM,
        depthM,
        heightM,
        fileSize,
        thumbnail,
        glbBase64,
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.asset) {
      throw new Error(data.error || "Gagal menyimpan ke database");
    }
    setCustomAssets((prev) => [data.asset, ...prev.filter((a) => a.id !== data.asset.id)]);
    return data.asset;
  };

  // Siapkan modal untuk file .glb yang diupload user
  const processGlbFile = useCallback(
    async (file: File, dropPos?: { x: number; y: number; z: number }) => {
      if (!file.name.toLowerCase().endsWith(".glb")) {
        notify(
          "Mohon gunakan file berformat .glb (GLB biner). File .gltf terpisah dengan tekstur eksternal tidak dapat dimuat sendiri.",
          "error"
        );
        return;
      }
      if (file.size > 24 * 1024 * 1024) {
        notify("Ukuran file terlalu besar (maksimal 24 MB agar lancar disimpan di database).", "error");
        return;
      }
      try {
        notify("Membaca & menganalisis ukuran model GLB...", "info");
        const buf = await file.arrayBuffer();
        const tmpl = await loadGlbFromArrayBuffer(buf);
        const thumb = renderObjectThumbnail(tmpl.template, tmpl.naturalW, tmpl.naturalD, tmpl.naturalH);
        const b64 = arrayBufferToBase64(buf);
        const baseName = file.name.replace(/\.glb$/i, "").replace(/[_-]+/g, " ");

        const job: GlbSaveJob = {
          title: "Simpan Objek GLB Custom",
          subtitle: "Simpan ke koleksi Anda di database dan gunakan untuk drag & drop",
          initialName: baseName,
          initialW: tmpl.naturalW,
          initialD: tmpl.naturalD,
          initialH: tmpl.naturalH,
          thumbnail: thumb,
          fileSizeLabel: `File asli: ${file.name} • ${(file.size / 1024).toFixed(0)} KB`,
          onSave: async ({ name, widthM, depthM, heightM, alsoPlace }) => {
            const meta = await saveCustomToServer(
              name,
              "Custom",
              widthM,
              depthM,
              heightM,
              file.size,
              thumb,
              b64
            );
            // Daftarkan template asli ke viewer supaya langsung bisa digambar tanpa fetch ulang
            customTemplatesRef.current.set(meta.id, tmpl);
            loadedCustomIdsRef.current.add(meta.id);
            viewerRef.current?.registerCustomGlb(meta.id, tmpl);
            setLeftTab("custom");

            if (alsoPlace) {
              const pos = dropPos || { x: 2.6, y: 1.2, z: 0 };
              const pa: PendingAsset = {
                kind: "custom",
                assetId: meta.id,
                name: meta.name,
                w: meta.widthM,
                d: meta.depthM,
                h: meta.heightM,
              };
              const newUid = addPlacementAt(pa, pos.x, pos.y, pos.z, true);
              if (!dropPos) {
                setTimeout(() => viewerRef.current?.focusOnPlacement(newUid), 150);
              }
            }
            notify(`Objek "${name}" berhasil disimpan ke koleksi GLB Custom!`, "success");
          },
        };
        setGlbJob(job);
      } catch (e) {
        console.error(e);
        notify(
          "File .glb tidak dapat dibaca (mungkin format file tidak valid). Pastikan file GLB biner standar.",
          "error"
        );
      }
    },
    [notify, addPlacementAt]
  );

  // Muat 1 contoh GLB bawaan ke koleksi DB & langsung tempatkan
  const loadSampleCustomGlb = async (url: string, label: string) => {
    try {
      notify(`Memuat contoh "${label}" dan menyimpan ke koleksi GLB...`, "info");
      const res = await fetch(url);
      const buf = await res.arrayBuffer();
      const tmpl = await loadGlbFromArrayBuffer(buf);
      const thumb = renderObjectThumbnail(tmpl.template, tmpl.naturalW, tmpl.naturalD, tmpl.naturalH);
      const b64 = arrayBufferToBase64(buf);
      const wM = Math.round(tmpl.naturalW * 100) / 100;
      const dM = Math.round(tmpl.naturalD * 100) / 100;
      const hM = Math.round(tmpl.naturalH * 100) / 100;
      const meta = await saveCustomToServer(label, "Custom Contoh", wM, dM, hM, buf.byteLength, thumb, b64);

      customTemplatesRef.current.set(meta.id, tmpl);
      loadedCustomIdsRef.current.add(meta.id);
      viewerRef.current?.registerCustomGlb(meta.id, tmpl);
      setLeftTab("custom");

      // Tempatkan di sisi taman depan kanan yang lapang agar tidak menghalangi jalan simulasi
      const pos = { x: 4.2, y: -1.15, z: SPEC.landZ };
      const pa: PendingAsset = {
        kind: "custom",
        assetId: meta.id,
        name: meta.name,
        w: meta.widthM,
        d: meta.depthM,
        h: meta.heightM,
      };
      const newUid = addPlacementAt(pa, pos.x, pos.y, pos.z, true);
      setTimeout(() => viewerRef.current?.focusOnPlacement(newUid), 180);
      notify(`Contoh "${label}" tersimpan di Custom GLB dan muncul di halaman depan!`, "success");
    } catch (e) {
      console.error(e);
      notify("Gagal memuat file contoh.", "error");
    }
  };

  // Simpan objek yang sedang dipilih di 3D menjadi file GLB custom baru di koleksi
  const saveSelectedAsCustomGlb = async () => {
    if (!selectedPlacement || !viewerRef.current) return;
    try {
      notify("Mengekspor objek menjadi file GLB...", "info");
      const blob = await viewerRef.current.exportSinglePlacementGlb(selectedPlacement.uid);
      const buf = await blob.arrayBuffer();
      const b64 = arrayBufferToBase64(buf);
      const clean = viewerRef.current.getCleanContentCloneForPlacement(selectedPlacement.uid);
      const thumb = clean
        ? renderObjectThumbnail(clean.obj, clean.w, clean.d, clean.h)
        : "";

      const job: GlbSaveJob = {
        title: "Simpan Objek Ini sebagai GLB Custom",
        subtitle: "Objek dari scene ini akan disimpan sebagai file 3D GLB baru di koleksi Anda",
        initialName: selectedPlacement.name + " Custom",
        initialW: selectedPlacement.widthM,
        initialD: selectedPlacement.depthM,
        initialH: selectedPlacement.heightM,
        thumbnail: thumb,
        fileSizeLabel: `Ekspor 3D (.glb) • ${(blob.size / 1024).toFixed(0)} KB`,
        onSave: async ({ name, widthM, depthM, heightM, alsoPlace }) => {
          const meta = await saveCustomToServer(
            name,
            "Custom dari Scene",
            widthM,
            depthM,
            heightM,
            blob.size,
            thumb,
            b64
          );
          setLeftTab("custom");
          // Muat kembali template dari hasil base64 agar normalisasinya identik
          const tmpl = await loadGlbFromBase64(b64);
          customTemplatesRef.current.set(meta.id, tmpl);
          loadedCustomIdsRef.current.add(meta.id);
          viewerRef.current?.registerCustomGlb(meta.id, tmpl);

          if (alsoPlace) {
            const pa: PendingAsset = {
              kind: "custom",
              assetId: meta.id,
              name: meta.name,
              w: meta.widthM,
              d: meta.depthM,
              h: meta.heightM,
            };
            const newUid = addPlacementAt(pa, selectedPlacement.x + 0.5, selectedPlacement.y + 0.4, selectedPlacement.z, true);
            setTimeout(() => viewerRef.current?.focusOnPlacement(newUid), 150);
          }
          notify(`Objek "${name}" berhasil disimpan sebagai GLB custom!`, "success");
        },
      };
      setGlbJob(job);
    } catch (e) {
      console.error(e);
      notify("Gagal mengekspor objek menjadi GLB.", "error");
    }
  };

  const downloadSingleObjGlb = async (uid: string) => {
    if (!viewerRef.current) return;
    try {
      const blob = await viewerRef.current.exportSinglePlacementGlb(uid);
      downloadBlob(blob, `objek-${uid.slice(0, 6)}.glb`);
      notify("File .glb objek berhasil diunduh.", "success");
    } catch {
      notify("Gagal mengunduh objek.", "error");
    }
  };

  const downloadWholeGlb = async () => {
    if (!viewerRef.current) return;
    try {
      notify("Mengekspor rumah 30/60 menjadi file .glb...", "info");
      const blob = await viewerRef.current.exportWholeScene({
        roof: showRoof,
        site: showSite,
        neighbors: showNeighbors,
        furniture: showFurniture,
      });
      downloadBlob(blob, "rumah-subsidi-30-60.glb");
      notify("File rumah-subsidi-30-60.glb berhasil diunduh!", "success");
    } catch (e) {
      console.error(e);
      notify("Gagal mengekspor GLB (salah satu objek custom mungkin belum selesai termuat).", "error");
    }
  };

  // Download GLB custom tersimpan di DB kembali ke komputer user
  const downloadCustomFromCollection = async (id: string, name: string) => {
    try {
      const res = await fetch(`/api/assets/${id}`, { cache: "no-store" });
      const data = await res.json();
      if (data.asset?.glbBase64) {
        const b64: string = data.asset.glbBase64;
        const raw = atob(b64.includes(",") ? b64.split(",")[1] : b64);
        const bytes = new Uint8Array(raw.length);
        for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
        downloadBlob(new Blob([bytes], { type: "model/gltf-binary" }), `${name.replace(/\s+/g, "-")}.glb`);
      }
    } catch {
      notify("Gagal mengunduh file GLB ini.", "error");
    }
  };

  const deleteCustomFromCollection = async (id: string) => {
    if (!confirm("Hapus GLB ini dari koleksi tersimpan di database? Objek yang sudah terlanjur diletakkan di rumah tetap ada di rumah.")) return;
    try {
      await fetch(`/api/assets/${id}`, { method: "DELETE" });
      setCustomAssets((prev) => prev.filter((a) => a.id !== id));
    } catch {
      notify("Gagal menghapus dari database.", "error");
    }
  };

  // ==========================================================================
  // Simulasi Keluar Masuk
  // ==========================================================================

  const startSim = (mode: SimMode) => {
    const dest = SIM_DESTINATIONS.find((d) => d.id === simDestId) || SIM_DESTINATIONS[0];
    setSimCamMode(simCamMode);
    viewerRef.current?.startSimulation({
      mode,
      roomNodeId: dest.nodeId,
      speed: simSpeed,
      camMode: simCamMode,
    });
  };

  const onDragStartStock = (e: React.DragEvent, assetId: string) => {
    e.dataTransfer.setData("application/x-stock-asset", assetId);
    e.dataTransfer.effectAllowed = "copy";
  };
  const onDragStartCustom = (e: React.DragEvent, assetId: string) => {
    e.dataTransfer.setData("application/x-custom-asset", assetId);
    e.dataTransfer.effectAllowed = "copy";
  };

  const handleCanvasDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (e.dataTransfer.types.includes("Files")) {
      setIsFileDragOver(true);
      setIsAssetDragOver(false);
    } else {
      setIsAssetDragOver(true);
      setIsFileDragOver(false);
      // Tampilkan ghost ukuran aset saat ditarik di atas viewport
      const sid = e.dataTransfer.types.includes("application/x-stock-asset");
      if (sid || e.dataTransfer.types.includes("application/x-custom-asset")) {
        // Browser membatasi pembacaan dataTransfer.getData saat dragover, jadi ambil ukuran dari state sementara jika tersimpan
      }
      if (dragGhostInfoRef.current) {
        const pt = viewerRef.current?.getFloorPoint(e.clientX, e.clientY);
        if (pt) {
          viewerRef.current?.showGhost(
            { w: dragGhostInfoRef.current.w, d: dragGhostInfoRef.current.d, h: dragGhostInfoRef.current.h },
            pt
          );
        }
      }
    }
  };

  const dragGhostInfoRef = useRef<{ w: number; d: number; h: number } | null>(null);

  const handleCanvasDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsAssetDragOver(false);
    setIsFileDragOver(false);
    viewerRef.current?.showGhost(null, undefined);
    dragGhostInfoRef.current = null;
    dragCounterRef.current = 0;

    // Jika yang di-drop adalah file dari komputer (GLB custom)
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const files = Array.from(e.dataTransfer.files).filter((f) => f.name.toLowerCase().endsWith(".glb"));
      if (!files.length) {
        notify("Hanya file .glb yang dapat ditambahkan sebagai objek 3D custom.", "error");
        return;
      }
      const dropPt = viewerRef.current?.getFloorPoint(e.clientX, e.clientY);
      processGlbFile(files[0], dropPt);
      return;
    }

    const sid = e.dataTransfer.getData("application/x-stock-asset");
    const cid = e.dataTransfer.getData("application/x-custom-asset");
    const pt = viewerRef.current?.getFloorPoint(e.clientX, e.clientY);
    if (!pt) return;

    if (sid) {
      const def = STOCK_MAP[sid];
      if (def) {
        const pa: PendingAsset = { kind: "stock", assetId: sid, name: def.name, w: def.width, d: def.depth, h: def.height };
        addPlacementAt(pa, pt.x, pt.y, pt.z, true);
        notify(`"${def.name}" ditempatkan. Geser langsung di 3D atau ubah ukurannya di panel kanan.`, "success");
      }
    } else if (cid) {
      const meta = customAssets.find((c) => c.id === cid);
      if (meta) {
        ensureCustomInViewer(cid);
        const pa: PendingAsset = { kind: "custom", assetId: cid, name: meta.name, w: meta.widthM, d: meta.depthM, h: meta.heightM };
        addPlacementAt(pa, pt.x, pt.y, pt.z, true);
        notify(`Objek custom "${meta.name}" ditempatkan.`, "success");
      }
    }
  };

  // Drag and drop ke kotak koleksi custom di sidebar
  const [sideFileDrag, setSideFileDrag] = useState(false);

  // ==========================================================================
  // RENDER
  // ==========================================================================

  const leftContent = (
    <div className="flex h-full flex-col bg-white">
      {/* Tab header kiri */}
      <div className="grid grid-cols-3 border-b border-slate-200 bg-slate-50 p-1.5 gap-1">
        <button
          onClick={() => setLeftTab("stock")}
          className={`rounded-lg py-2 text-xs font-semibold transition ${leftTab === "stock" ? "bg-white text-blue-700 shadow-sm ring-1 ring-slate-200" : "text-slate-600 hover:bg-white/60"}`}
        >
          Stock ({STOCK_ASSETS.length})
        </button>
        <button
          onClick={() => setLeftTab("custom")}
          className={`rounded-lg py-2 text-xs font-semibold transition ${leftTab === "custom" ? "bg-white text-blue-700 shadow-sm ring-1 ring-slate-200" : "text-slate-600 hover:bg-white/60"}`}
        >
          Custom ({customAssets.length})
        </button>
        <button
          onClick={() => setLeftTab("list")}
          className={`rounded-lg py-2 text-xs font-semibold transition ${leftTab === "list" ? "bg-white text-blue-700 shadow-sm ring-1 ring-slate-200" : "text-slate-600 hover:bg-white/60"}`}
        >
          Di Rumah ({placements.length})
        </button>
      </div>

      {leftTab === "stock" && (
        <>
          <div className="p-3 pb-2 space-y-2 border-b border-slate-100">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari sofa, kasur, motor..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
            <div className="flex flex-wrap gap-1">
              {(["Semua", "Ruang Tamu", "Kamar Tidur", "Dapur & KM", "Luar & Teras"] as const).map((cat) => (
                <button
                  key={cat}
                  onClick={() => setStockCategory(cat)}
                  className={`rounded-full px-2 py-0.5 text-[10.5px] font-medium transition ${stockCategory === cat ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
          <div className="bg-blue-50/70 border-b border-blue-100 px-3 py-2 text-[10.5px] text-blue-900 leading-snug">
            <strong>Tarik</strong> kartu ke rumah di 3D, atau <strong>klik kartu</strong> lalu klik lantai rumah.
          </div>
          <div className="flex-1 overflow-y-auto p-2.5">
            <div className="grid grid-cols-2 gap-2">
              {filteredStock.map((s) => {
                const active = pendingAsset?.assetId === s.id && pendingAsset.kind === "stock";
                return (
                  <div
                    key={s.id}
                    draggable
                    onDragStart={(e) => {
                      onDragStartStock(e, s.id);
                      dragGhostInfoRef.current = { w: s.width, d: s.depth, h: s.height };
                    }}
                    onDragEnd={() => {
                      viewerRef.current?.showGhost(null, undefined);
                      dragGhostInfoRef.current = null;
                    }}
                    onClick={() =>
                      setPendingAsset(
                        active ? null : { kind: "stock", assetId: s.id, name: s.name, w: s.width, d: s.depth, h: s.height }
                      )
                    }
                    className={`group cursor-grab rounded-xl border p-2 flex flex-col items-center text-center select-none transition active:cursor-grabbing ${
                      active
                        ? "border-blue-500 bg-blue-50 ring-2 ring-blue-400/50"
                        : "border-slate-200 bg-white hover:border-blue-300 hover:shadow-sm"
                    }`}
                    title={`${s.desc} — Ukuran ${Math.round(s.width * 100)}×${Math.round(s.depth * 100)}×${Math.round(s.height * 100)} cm`}
                  >
                    <div className="my-0.5 flex h-11 w-full items-center justify-center rounded-lg bg-slate-50">
                      <AssetIcon type={s.icon} size={32} />
                    </div>
                    <div className="text-[11px] font-semibold text-slate-800 leading-tight mt-1 line-clamp-2">
                      {s.name}
                    </div>
                    <div className="mt-0.5 text-[10px] text-slate-500">
                      {Math.round(s.width * 100)}×{Math.round(s.depth * 100)} cm
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}

      {leftTab === "custom" && (
        <>
          <div
            onDragOver={(e) => {
              if (e.dataTransfer.types.includes("Files")) {
                e.preventDefault();
                setSideFileDrag(true);
              }
            }}
            onDragLeave={() => setSideFileDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setSideFileDrag(false);
              if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                processGlbFile(e.dataTransfer.files[0]);
              }
            }}
            className={`m-3 rounded-xl border-2 border-dashed p-3 text-center transition ${
              sideFileDrag ? "border-blue-500 bg-blue-50" : "border-blue-300 bg-blue-50/50"
            }`}
          >
            <Upload className="mx-auto h-6 w-6 text-blue-600 mb-1" />
            <div className="text-xs font-bold text-slate-800">Simpan GLB Objek Custom</div>
            <p className="text-[10.5px] text-slate-500 mt-0.5 leading-snug">
              Tarik file <strong>.glb</strong> ke sini (atau ke layar 3D), lalu simpan ke koleksi di database.
            </p>
            <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700">
              <Plus className="h-3.5 w-3.5" />
              Pilih File .GLB
              <input
                type="file"
                accept=".glb"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files && e.target.files[0]) {
                    processGlbFile(e.target.files[0]);
                    e.target.value = "";
                  }
                }}
              />
            </label>
          </div>

          <div className="mx-3 mb-2 rounded-xl bg-slate-50 border border-slate-200 p-2.5">
            <div className="text-[11px] font-semibold text-slate-700">Belum punya file .GLB di komputer?</div>
            <p className="text-[10px] text-slate-500 mt-0.5 leading-snug">
              Coba 1 klik — contoh objek 3D akan disimpan ke koleksi dan langsung diletakkan di taman depan:
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <button
                onClick={() => loadSampleCustomGlb("/samples/bangku-taman.glb", "Bangku Taman Jati")}
                className="rounded-lg bg-white border border-blue-200 px-2 py-1 text-[10.5px] font-semibold text-blue-700 hover:bg-blue-50"
              >
                + Bangku Taman
              </button>
              <button
                onClick={() => loadSampleCustomGlb("/samples/meja-aksen-vas.glb", "Meja Aksen & Vas")}
                className="rounded-lg bg-white border border-blue-200 px-2 py-1 text-[10.5px] font-semibold text-blue-700 hover:bg-blue-50"
              >
                + Meja Aksen & Vas
              </button>
            </div>
          </div>

          <div className="px-3 pb-1.5 text-[10.5px] text-slate-500 font-medium">
            Koleksi tersimpan ({customAssets.length}) — tarik ke rumah atau klik:
          </div>
          <div className="flex-1 overflow-y-auto px-2.5 pb-3 space-y-2">
            {customLoading ? (
              <div className="text-xs text-slate-500 text-center py-4">Memuat koleksi dari database...</div>
            ) : customAssets.length === 0 ? (
              <div className="text-xs text-slate-500 text-center py-4 leading-relaxed">
                Koleksi GLB custom masih kosong.
                <br />
                Upload file .glb Anda atau klik salah satu tombol contoh di atas.
              </div>
            ) : (
              customAssets.map((a) => {
                const active = pendingAsset?.kind === "custom" && pendingAsset.assetId === a.id;
                return (
                  <div
                    key={a.id}
                    draggable
                    onDragStart={(e) => {
                      onDragStartCustom(e, a.id);
                      dragGhostInfoRef.current = { w: a.widthM, d: a.depthM, h: a.heightM };
                    }}
                    onDragEnd={() => {
                      viewerRef.current?.showGhost(null, undefined);
                      dragGhostInfoRef.current = null;
                    }}
                    onClick={() => {
                      ensureCustomInViewer(a.id);
                      setPendingAsset(
                        active
                          ? null
                          : { kind: "custom", assetId: a.id, name: a.name, w: a.widthM, d: a.depthM, h: a.heightM }
                      );
                    }}
                    className={`flex cursor-grab items-center gap-2.5 rounded-xl border p-2 transition ${
                      active ? "border-blue-500 bg-blue-50 ring-2 ring-blue-300" : "border-slate-200 bg-white hover:border-blue-300"
                    }`}
                  >
                    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-slate-100 flex items-center justify-center">
                      {a.thumbnail ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={a.thumbnail} alt={a.name} className="h-full w-full object-cover" />
                      ) : (
                        <Box className="h-6 w-6 text-slate-400" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-semibold text-slate-800">{a.name}</div>
                      <div className="text-[10px] text-slate-500">
                        {a.widthM.toFixed(2)} × {a.depthM.toFixed(2)} × {a.heightM.toFixed(2)} m
                      </div>
                      <div className="text-[10px] text-slate-400">{(a.fileSize / 1024).toFixed(0)} KB • Tersimpan DB</div>
                    </div>
                    <div className="flex flex-col gap-1">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          downloadCustomFromCollection(a.id, a.name);
                        }}
                        className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-blue-600"
                        title="Unduh kembali file .glb ini"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteCustomFromCollection(a.id);
                        }}
                        className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        title="Hapus dari koleksi tersimpan"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </>
      )}

      {leftTab === "list" && (
        <div className="flex h-full flex-col">
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {placements.map((p) => {
              const iconType = p.kind === "stock" ? STOCK_MAP[p.assetId]?.icon || "sofa" : "box";
              const sel = p.uid === selectedUid;
              return (
                <div
                  key={p.uid}
                  onClick={() => {
                    setSelectedUid(p.uid);
                    setRightTab("props");
                  }}
                  className={`flex items-center gap-2 rounded-lg px-2 py-1.5 cursor-pointer text-xs ${
                    sel ? "bg-blue-100 text-blue-900 font-semibold" : "hover:bg-slate-100 text-slate-700"
                  }`}
                >
                  {iconType !== "box" ? <AssetIcon type={iconType} size={22} /> : <Box className="h-5 w-5 text-blue-600" />}
                  <div className="min-w-0 flex-1">
                    <div className="truncate">{p.name}</div>
                    <div className="text-[10px] text-slate-500">
                      ({p.x.toFixed(1)}, {p.y.toFixed(1)}) • {p.widthM.toFixed(2)}×{p.depthM.toFixed(2)} m
                    </div>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      viewerRef.current?.focusOnPlacement(p.uid);
                    }}
                    className="rounded p-1 text-slate-400 hover:text-blue-600"
                    title="Fokus kamera ke objek ini"
                  >
                    <Camera className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setPlacements((prev) => prev.filter((x) => x.uid !== p.uid));
                      if (selectedUid === p.uid) setSelectedUid(null);
                    }}
                    className="rounded p-1 text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
          <div className="p-3 border-t border-slate-200 space-y-2">
            <button
              onClick={() => {
                setPlacements(DEFAULT_PLACEMENTS.map((p) => ({ ...p })));
                setSelectedUid(null);
                notify("Penataan dikembalikan ke layout standar desainer.", "success");
              }}
              className="w-full rounded-xl border border-slate-300 bg-white py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Kembalikan Layout Standar Desainer
            </button>
          </div>
        </div>
      )}
    </div>
  );

  const rightContent = (
    <div className="flex h-full flex-col bg-white">
      <div className="grid grid-cols-2 border-b border-slate-200 bg-slate-50 p-1.5 gap-1">
        <button
          onClick={() => setRightTab("props")}
          className={`rounded-lg py-2 text-xs font-semibold transition ${rightTab === "props" ? "bg-white text-blue-700 shadow-sm ring-1 ring-slate-200" : "text-slate-600 hover:bg-white/60"}`}
        >
          {selectedPlacement ? "Ukuran Objek" : "Pintu & Info"}
        </button>
        <button
          onClick={() => setRightTab("spec")}
          className={`rounded-lg py-2 text-xs font-semibold transition ${rightTab === "spec" ? "bg-white text-blue-700 shadow-sm ring-1 ring-slate-200" : "text-slate-600 hover:bg-white/60"}`}
        >
          Ukuran Rumah
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {rightTab === "props" ? (
          selectedPlacement ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2.5 rounded-xl bg-blue-50 border border-blue-100 p-2.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white">
                  {selectedPlacement.kind === "stock" ? (
                    <AssetIcon type={STOCK_MAP[selectedPlacement.assetId]?.icon || "box"} size={28} />
                  ) : (
                    <Box className="h-6 w-6 text-blue-600" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 truncate">{selectedPlacement.name}</div>
                  <div className="text-[10px] text-slate-500">
                    {selectedPlacement.kind === "custom" ? "Objek GLB Custom" : "Objek Stock"} • Klik Delete untuk menghapus
                  </div>
                </div>
              </div>

              {/* Ukuran dalam meter */}
              <div className="rounded-xl border border-slate-200 p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <Ruler className="h-3.5 w-3.5 text-blue-600" />
                    Atur Ukuran Objek (meter)
                  </div>
                  <button
                    onClick={() => {
                      if (selectedPlacement.kind === "stock") {
                        const def = STOCK_MAP[selectedPlacement.assetId];
                        if (def) {
                          updatePlacement(selectedPlacement.uid, {
                            widthM: def.width,
                            depthM: def.depth,
                            heightM: def.height,
                          });
                        }
                      }
                    }}
                    className="text-[10px] text-blue-600 hover:underline font-medium"
                  >
                    Reset bawaan
                  </button>
                </div>
                {[
                  { key: "widthM" as const, label: "Lebar (P)", hint: "lebar sisi kiri-kanan objek" },
                  { key: "depthM" as const, label: "Panjang / Dalam (L)", hint: "kedalaman objek" },
                  { key: "heightM" as const, label: "Tinggi (T)", hint: "tinggi dari alas objek" },
                ].map((row) => {
                  const val = selectedPlacement[row.key];
                  return (
                    <div key={row.key} className="flex items-center justify-between gap-2">
                      <label className="text-xs text-slate-600 flex-1">{row.label}</label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          step="0.05"
                          min="0.05"
                          value={Math.round(val * 100) / 100}
                          onChange={(e) => {
                            const n = parseFloat(e.target.value);
                            if (!isNaN(n) && n >= 0.05) updatePlacement(selectedPlacement.uid, { [row.key]: n });
                          }}
                          className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-xs font-semibold text-slate-900 text-right"
                        />
                        <span className="text-[10px] text-slate-500 w-14">= {Math.round(val * 100)} cm</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Posisi */}
              <div className="rounded-xl border border-slate-200 p-3 space-y-2">
                <div className="text-xs font-bold text-slate-800">Posisi Objek (meter)</div>
                {[
                  { key: "x" as const, label: "X (kiri – kanan)" },
                  { key: "y" as const, label: "Y (depan – belakang)" },
                  { key: "z" as const, label: "Z (tinggi alas)" },
                ].map((r) => (
                  <div key={r.key} className="flex items-center justify-between text-xs">
                    <span className="text-slate-600">{r.label}</span>
                    <input
                      type="number"
                      step="0.05"
                      value={Math.round(selectedPlacement[r.key] * 100) / 100}
                      onChange={(e) => {
                        const n = parseFloat(e.target.value);
                        if (!isNaN(n)) updatePlacement(selectedPlacement.uid, { [r.key]: n });
                      }}
                      className="w-24 rounded-lg border border-slate-300 px-2 py-1 text-xs font-semibold text-right"
                    />
                  </div>
                ))}
                <p className="text-[10px] text-slate-500 leading-snug">
                  Patokan koordinat: x = 0 di tembok kiri luar, y = 0 di dinding depan bangunan inti, z = 0 di lantai keramik (tanah halaman -0,15). Ubah nilai Z untuk meletakkan barang di atas meja.
                </p>
              </div>

              {/* Rotasi */}
              <div className="rounded-xl border border-slate-200 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">Rotasi (derajat)</span>
                  <span className="text-xs font-semibold text-blue-700">{Math.round(selectedPlacement.rotDeg)}°</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="360"
                  step="5"
                  value={selectedPlacement.rotDeg}
                  onChange={(e) => updatePlacement(selectedPlacement.uid, { rotDeg: Number(e.target.value) })}
                  className="w-full accent-blue-600"
                />
                <div className="flex gap-1.5">
                  <button
                    onClick={() => updatePlacement(selectedPlacement.uid, { rotDeg: (selectedPlacement.rotDeg + 45) % 360 })}
                    className="flex-1 rounded-lg bg-slate-100 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-200"
                  >
                    Putar +45° (tekan R)
                  </button>
                  <button
                    onClick={() => updatePlacement(selectedPlacement.uid, { rotDeg: 0 })}
                    className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-200"
                  >
                    0°
                  </button>
                </div>
              </div>

              {/* Warna */}
              {selectedPlacement.kind === "stock" && (
                <div className="rounded-xl border border-slate-200 p-3 space-y-2">
                  <div className="text-xs font-bold text-slate-800">Warna Utama / Kain</div>
                  <div className="flex items-center gap-2 flex-wrap">
                    {["#B8A58E", "#7D93A8", "#6C8EBF", "#C46A5B", "#788C6A", "#3A3F47", "#D8C7A8", "#8A5A36"].map((c) => (
                      <button
                        key={c}
                        onClick={() => updatePlacement(selectedPlacement.uid, { tint: c })}
                        className={`h-6 w-6 rounded-full border-2 ${selectedPlacement.tint === c ? "border-blue-600 scale-110" : "border-white shadow ring-1 ring-slate-300"}`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                    <input
                      type="color"
                      value={selectedPlacement.tint || "#B8A58E"}
                      onChange={(e) => updatePlacement(selectedPlacement.uid, { tint: e.target.value })}
                      className="h-7 w-9 cursor-pointer rounded border border-slate-200"
                    />
                  </div>
                </div>
              )}

              {/* Aksi objek */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => viewerRef.current?.focusOnPlacement(selectedPlacement.uid)}
                  className="rounded-xl bg-slate-100 px-2 py-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-200 flex items-center justify-center gap-1"
                >
                  <Camera className="h-3.5 w-3.5" /> Fokus Kamera
                </button>
                <button
                  onClick={() => {
                    const newUid = addPlacementAt(
                      {
                        kind: selectedPlacement.kind,
                        assetId: selectedPlacement.assetId,
                        name: selectedPlacement.name,
                        w: selectedPlacement.widthM,
                        d: selectedPlacement.depthM,
                        h: selectedPlacement.heightM,
                      },
                      selectedPlacement.x + 0.4,
                      selectedPlacement.y + 0.4,
                      selectedPlacement.z,
                      true
                    );
                    if (selectedPlacement.tint) {
                      const tintC = selectedPlacement.tint;
                      setPlacements((prev) => prev.map((p) => (p.uid === newUid ? { ...p, rotDeg: selectedPlacement.rotDeg, tint: tintC } : p)));
                    }
                  }}
                  className="rounded-xl bg-slate-100 px-2 py-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-200 flex items-center justify-center gap-1"
                >
                  <Copy className="h-3.5 w-3.5" /> Duplikat
                </button>
                <button
                  onClick={() => downloadSingleObjGlb(selectedPlacement.uid)}
                  className="rounded-xl border border-slate-300 bg-white px-2 py-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 flex items-center justify-center gap-1"
                >
                  <Download className="h-3.5 w-3.5" /> Unduh .GLB Ini
                </button>
                <button
                  onClick={saveSelectedAsCustomGlb}
                  className="rounded-xl bg-blue-50 border border-blue-200 px-2 py-2 text-[11px] font-bold text-blue-700 hover:bg-blue-100 flex items-center justify-center gap-1"
                >
                  <Save className="h-3.5 w-3.5" /> Simpan sbg GLB
                </button>
              </div>
              <button
                onClick={() => {
                  setPlacements((prev) => prev.filter((p) => p.uid !== selectedPlacement.uid));
                  setSelectedUid(null);
                }}
                className="w-full rounded-xl bg-red-50 border border-red-200 py-2 text-xs font-semibold text-red-600 hover:bg-red-100 flex items-center justify-center gap-1.5"
              >
                <Trash2 className="h-3.5 w-3.5" /> Hapus Objek Ini
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-600 leading-relaxed">
                <div className="font-semibold text-slate-800 mb-1">Tips Mengatur Isi Rumah:</div>
                Klik objek apa pun di ruangan (sofa, kasur, lemari, motor...) untuk mengubah <strong>ukurannya dalam meter</strong>. Seret langsung objek di lantai untuk memindahkannya.
              </div>

              <div className="rounded-xl border border-slate-200 p-3 space-y-2.5">
                <div className="text-xs font-bold text-slate-800">Kontrol Buka–Tutup Pintu</div>
                {DOORS.map((d) => {
                  const isOpen = doorManualState[d.id];
                  return (
                    <button
                      key={d.id}
                      onClick={() => {
                        const next = !isOpen;
                        setDoorManualState((prev) => ({ ...prev, [d.id]: next }));
                        viewerRef.current?.setDoorOpen(d.id, next);
                      }}
                      className={`w-full flex items-center justify-between rounded-lg border px-2.5 py-2 text-xs font-medium transition ${
                        isOpen
                          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <span>{d.name}</span>
                      <span className="text-[10px] font-bold uppercase">{isOpen ? "Terbuka" : "Tertutup"}</span>
                    </button>
                  );
                })}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    onClick={() => {
                      const next: Record<string, boolean> = {};
                      DOORS.forEach((d) => (next[d.id] = true));
                      setDoorManualState(next);
                      viewerRef.current?.setAllDoors(true);
                    }}
                    className="rounded-lg bg-blue-600 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-700"
                  >
                    Buka Semua
                  </button>
                  <button
                    onClick={() => {
                      const next: Record<string, boolean> = {};
                      DOORS.forEach((d) => (next[d.id] = false));
                      setDoorManualState(next);
                      viewerRef.current?.setAllDoors(false);
                    }}
                    className="rounded-lg bg-slate-200 py-1.5 text-[11px] font-semibold text-slate-800 hover:bg-slate-300"
                  >
                    Tutup Semua
                  </button>
                </div>
              </div>

              <div className="rounded-xl bg-blue-50/80 border border-blue-100 p-3 space-y-2 text-[11px] text-blue-950 leading-relaxed">
                <div className="font-bold text-xs">4 Langkah Menggunakan Desain Anda:</div>
                <div><strong>1. Lihat & atur:</strong> Gunakan tombol sudut kamera di atas 3D atau tombol Atap disembunyikan untuk melihat isi rumah.</div>
                <div><strong>2. Drag & drop:</strong> Tarik aset stock atau upload GLB custom ke dalam rumah. Atur ukurannya dalam meter.</div>
                <div><strong>3. Jalankan Ruby:</strong> Klik tombol biru <strong>Ruby SketchUp</strong> di kanan atas untuk menjalankan desain ini di SketchUp Ruby Console.</div>
                <div><strong>4. Simulasi:</strong> Gunakan panel <strong>Simulasi Keluar–Masuk</strong> di bawah layar untuk melihat orang masuk-keluar rumah dengan pintu terbuka otomatis.</div>
              </div>
            </div>
          )
        ) : (
          <div className="space-y-4 text-xs text-slate-700">
            <div className="rounded-xl border border-slate-200 overflow-hidden">
              <div className="bg-blue-600 text-white px-3 py-2 font-bold">Spesifikasi Rumah 30/60</div>
              <div className="divide-y divide-slate-100">
                {[
                  ["Ukuran kavling (LT)", "5,00 × 12,00 m = 60 m²"],
                  ["Luas bangunan inti (LB)", "5,00 × 6,00 m = 30 m²"],
                  ["Teras terbuka berkanopi", "2,65 × 1,20 m = 3,18 m²"],
                  ["Tinggi plafon dalam", "2,70 m (gypsum putih)"],
                  ["Tinggi puncak atap", "±4,15 m dari lantai (tanah -0,15)"],
                  ["Kemiringan atap", "±28° (genteng metal abu gelap)"],
                  ["Tebal dinding luar / dalam", "15 cm / 10 cm"],
                  ["Kamar tidur", "2 kamar @ 2,30 × 2,65 m (6,10 m²)"],
                  ["Kamar mandi", "1,30 × 1,60 m (kloset jongkok)"],
                  ["Luas lantai dalam bersih", "±24,3 m² (setelah partisi)"],
                ].map(([k, v]) => (
                  <div key={k} className="px-3 py-2 flex justify-between gap-2">
                    <span className="text-slate-500">{k}</span>
                    <span className="font-semibold text-slate-800 text-right">{v}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 p-3">
              <div className="font-bold text-slate-800 mb-2">Estimasi Luas Per Ruangan</div>
              <div className="space-y-1.5 text-[11.5px]">
                {ROOM_TABLE.map((r) => (
                  <div key={r.name} className="flex justify-between gap-2">
                    <span className="text-slate-600">{r.name}</span>
                    <span className="font-semibold text-blue-700 whitespace-nowrap">{r.area}</span>
                  </div>
                ))}
              </div>
            </div>

            <button
              onClick={() => setOpenEst(true)}
              className="w-full rounded-xl bg-blue-600 py-2.5 text-xs font-bold text-white hover:bg-blue-700 flex items-center justify-center gap-1.5"
            >
              <Calculator className="h-4 w-4" />
              Lihat Estimasi Biaya & Ubah Harga RAB
            </button>
          </div>
        )}
      </div>
    </div>
  );

  const simDestObj = SIM_DESTINATIONS.find((d) => d.id === simDestId) || SIM_DESTINATIONS[0];
  const [floorDoorAngles, setFloorDoorAngles] = useState<Record<string, number>>(() =>
    Object.fromEntries(DOORS.map((d) => [d.id, d.defaultOpenDeg]))
  );
  const getCurrentDoorAnglesCb = useCallback(
    () => viewerRef.current?.getDoorOpenAngles() || {},
    []
  );
  const openFloorPlan = () => {
    setFloorDoorAngles(viewerRef.current?.getDoorOpenAngles() || {});
    setOpenFloor(true);
  };

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-slate-100 text-slate-900 select-none">
      {/* HEADER */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 sm:px-4 z-30">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
            <Building2 className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-sm sm:text-base font-bold text-slate-900">Studio Desain Rumah Subsidi 30/60</h1>
              <span className="hidden xl:inline-flex rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700 ring-1 ring-blue-200">
                Blue Gable F1/19
              </span>
            </div>
            <p className="hidden sm:block text-[11px] text-slate-500 truncate">
              LT 60 m² (5×12 m) • LB inti 30 m² (5×6 m) • 2 KT, 1 KM, Dapur, Terbuka Taman • Estimasi sesuai foto referensi
            </p>
          </div>
        </div>

        {/* Tombol mobile panel */}
        <div className="flex lg:hidden items-center gap-1">
          <button
            onClick={() => setMobilePanel(mobilePanel === "assets" ? "none" : "assets")}
            className={`rounded-lg px-2 py-1.5 text-xs font-semibold flex items-center gap-1 ${mobilePanel === "assets" ? "bg-blue-100 text-blue-700" : "bg-slate-100 text-slate-700"}`}
          >
            <Menu className="h-4 w-4" /> Aset
          </button>
          <button
            onClick={() => setMobilePanel(mobilePanel === "props" ? "none" : "props")}
            className={`rounded-lg px-2 py-1.5 text-xs font-semibold ${mobilePanel === "props" ? "bg-blue-100 text-blue-700" : "bg-slate-100 text-slate-700"}`}
          >
            Ukuran
          </button>
        </div>

        <div className="hidden md:flex items-center gap-1.5 lg:gap-2 shrink-0">
          <button
            onClick={openFloorPlan}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition"
            title="Lihat denah 2D lengkap dengan ukuran ruangan"
          >
            <Grid3X3 className="h-4 w-4" />
            <span className="hidden lg:inline">Denah 2D</span>
          </button>
          <button
            onClick={() => setOpenEst(true)}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition"
            title="Lihat estimasi ukuran ruang dan RAB biaya pembangunan"
          >
            <Calculator className="h-4 w-4" />
            <span className="hidden lg:inline">Ukuran & RAB</span>
          </button>
          <button
            onClick={() => setOpenSaved(true)}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition"
            title="Simpan desain penataan Anda ke database atau muat desain tersimpan"
          >
            <FolderOpen className="h-4 w-4" />
            <span className="hidden lg:inline">Simpan / Muat</span>
          </button>
          <button
            onClick={downloadWholeGlb}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
            title="Unduh desain 3D ini sebagai file .glb (bisa dibuka di Blender atau di-upload lagi ke koleksi)"
          >
            <Download className="h-4 w-4" />
            <span className="hidden xl:inline">Unduh .GLB</span>
          </button>
          <button
            onClick={() => setOpenRuby(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700 transition"
          >
            <span className="font-mono text-[13px] font-bold">Ruby</span> SketchUp
          </button>
        </div>
      </header>

      {/* MOBILE QUICK ACTIONS bar */}
      <div className="flex md:hidden items-center justify-between gap-1.5 border-b border-slate-200 bg-white px-3 py-1.5 overflow-x-auto">
        <div className="flex items-center gap-1.5 shrink-0">
          <button onClick={() => setOpenFloor(true)} className="rounded bg-slate-100 px-2 py-1 text-[11px] font-medium">Denah</button>
          <button onClick={() => setOpenEst(true)} className="rounded bg-slate-100 px-2 py-1 text-[11px] font-medium">RAB</button>
          <button onClick={() => setOpenSaved(true)} className="rounded bg-slate-100 px-2 py-1 text-[11px] font-medium">Simpan</button>
          <button onClick={downloadWholeGlb} className="rounded bg-slate-100 px-2 py-1 text-[11px] font-medium">GLB</button>
          <button onClick={() => setOpenRuby(true)} className="rounded bg-blue-600 px-2.5 py-1 text-[11px] font-bold text-white">Ruby SketchUp</button>
        </div>
      </div>

      {/* WORKSPACE 3 KOLOM */}
      <div className="relative flex flex-1 min-h-0">
        {/* Sidebar kiri desktop */}
        <aside className="hidden lg:flex w-64 xl:w-72 shrink-0 flex-col border-r border-slate-200 bg-white z-20">
          {leftContent}
        </aside>

        {/* Sidebar kiri drawer mobile */}
        {mobilePanel === "assets" && (
          <div className="fixed inset-x-3 top-28 bottom-4 z-40 flex flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-900/20 lg:hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2 bg-slate-50">
              <span className="text-xs font-bold text-slate-700">Pilih Aset 3D (Stock & GLB Custom)</span>
              <button onClick={() => setMobilePanel("none")} className="p-1 rounded hover:bg-slate-200">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0">{leftContent}</div>
          </div>
        )}

        {/* VIEWPORT TENGAH */}
        <div
          className="relative flex-1 min-w-0 h-full bg-slate-200 overflow-hidden"
          onDragOver={handleCanvasDragOver}
          onDragLeave={() => {
            viewerRef.current?.showGhost(null, undefined);
            setIsAssetDragOver(false);
          }}
          onDrop={handleCanvasDrop}
        >
          {/* Container WebGL */}
          <div ref={containerRef} className="absolute inset-0 h-full w-full" />

          {/* Toolbar atas kiri (sudut kamera & layer) */}
          <div className="pointer-events-none absolute left-3 right-3 top-3 flex flex-col gap-2 items-start">
            <div className="pointer-events-auto max-w-full overflow-x-auto rounded-xl bg-white/92 backdrop-blur border border-slate-200/80 shadow-sm px-2 py-1.5 flex items-center gap-1">
              <span className="px-1 text-[10px] font-bold uppercase text-slate-500 shrink-0 hidden sm:inline">Sudut Kamera:</span>
              {CAMERA_PRESETS.map((cp) => (
                <button
                  key={cp.id}
                  onClick={() => viewerRef.current?.setCameraPreset(cp.id)}
                  className="shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-700 transition"
                >
                  {cp.name}
                </button>
              ))}
            </div>

            <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-xl bg-white/90 backdrop-blur border border-slate-200/80 p-1.5 shadow-sm">
              <button
                onClick={() => setShowRoof((v) => !v)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1 transition ${showRoof ? "bg-slate-100 text-slate-700" : "bg-blue-600 text-white"}`}
                title="Tampilkan atau sembunyikan atap dan plafon untuk melihat ke dalam rumah"
              >
                {showRoof ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                {showRoof ? "Sembunyikan Atap" : "Tampilkan Atap"}
              </button>
              <button
                onClick={() => setShowNeighbors((v) => !v)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1 transition ${showNeighbors ? "bg-slate-100 text-slate-700" : "bg-blue-600 text-white"}`}
              >
                <Users className="h-3.5 w-3.5" />
                Tetangga
              </button>
              <button
                onClick={() => setShowDimensions((v) => !v)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1 transition ${showDimensions ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-700"}`}
              >
                <Ruler className="h-3.5 w-3.5" />
                Garis Ukur
              </button>
              <button
                onClick={() => setSnapGrid((v) => !v)}
                className={`rounded-lg px-2 py-1 text-[11px] font-medium transition ${snapGrid ? "bg-blue-50 text-blue-700 font-semibold" : "bg-slate-100 text-slate-600"}`}
                title="Kunci posisi objek kelipatan 10 cm agar mudah dirapikan"
              >
                Snap 10cm
              </button>
            </div>
          </div>

          {/* Mode menaruh banner */}
          {pendingAsset && (
            <div className="pointer-events-auto absolute left-1/2 top-24 -translate-x-1/2 z-20 flex items-center gap-3 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-medium text-white shadow-lg max-w-[92%]">
              <Plus className="h-4 w-4 shrink-0" />
              <span>
                Menaruh <strong>{pendingAsset.name}</strong> ({pendingAsset.w.toFixed(2)} × {pendingAsset.d.toFixed(2)} m) — klik lantai rumah atau tanah halaman!
              </span>
              <button
                onClick={() => setPendingAsset(null)}
                className="rounded bg-white/20 px-2 py-0.5 font-bold hover:bg-white/30 shrink-0"
              >
                Batal (Esc)
              </button>
            </div>
          )}

          {/* Overlay Drag & Drop */}
          {(isFileDragOver || isAssetDragOver) && (
            <div className="pointer-events-none absolute inset-4 z-30 flex flex-col items-center justify-center rounded-2xl border-4 border-dashed border-blue-500 bg-blue-600/15 backdrop-blur-[1px] text-center px-6">
              <Boxes className="h-12 w-12 text-blue-700 mb-3" />
              <div className="text-lg font-bold text-blue-950">
                {isFileDragOver ? "Lepaskan file .GLB di sini!" : "Letakkan aset di posisi ini"}
              </div>
              <p className="text-xs text-blue-900 mt-1 max-w-md font-medium">
                {isFileDragOver
                  ? "Model 3D Anda akan dianalisis ukurannya, ditempatkan di titik yang Anda pilih, dan dapat langsung disimpan ke Koleksi GLB Custom."
                  : "Objek akan ditempatkan di titik lantai yang Anda tuju. Anda masih bisa menggeser & mengubah ukurannya setelah diletakkan."}
              </p>
            </div>
          )}

          {/* Keterangan kecil kanan bawah */}
          <div className="pointer-events-none absolute right-3 bottom-32 hidden xl:block rounded-lg bg-white/75 backdrop-blur px-2.5 py-1.5 text-[10px] text-slate-600 shadow-sm">
            Seret objek di lantai = geser • Klik objek = ukuran • Seret latar = putar kamera • Roda mouse = zoom
          </div>

          {/* PANEL SIMULASI KELUAR MASUK DI BAGIAN BAWAH */}
          <div className="absolute bottom-3 left-3 right-3 z-20 flex justify-center pointer-events-none">
            <div className="pointer-events-auto w-full max-w-[790px] rounded-2xl bg-white/95 backdrop-blur border border-slate-200 shadow-xl p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-white">
                    <Footprints className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900 leading-tight">Simulasi Keluar–Masuk & Jelajah Rumah</div>
                    <div className="text-[10px] text-slate-500 hidden sm:block">Pintu terbuka otomatis saat orang mendekat</div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 text-[11px]">
                  <label className="text-slate-500 hidden sm:inline">Ruangan tujuan/asal:</label>
                  <select
                    value={simDestId}
                    onChange={(e) => setSimDestId(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-800"
                  >
                    {SIM_DESTINATIONS.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <button
                  onClick={() => startSim("in")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700 shadow-sm transition"
                >
                  <LogIn className="h-3.5 w-3.5" /> Simulasi Masuk
                </button>
                <button
                  onClick={() => startSim("out")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2 text-xs font-bold text-white hover:bg-amber-600 shadow-sm transition"
                >
                  <LogOut className="h-3.5 w-3.5" /> Simulasi Keluar
                </button>
                <button
                  onClick={() => startSim("loop")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-bold text-white hover:bg-blue-700 shadow-sm transition"
                >
                  <Repeat className="h-3.5 w-3.5" /> Bolak–Balik Terus
                </button>
                <button
                  onClick={() => startSim("tour")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-3 py-2 text-xs font-bold text-white hover:bg-slate-900 shadow-sm transition"
                  title={`Jalan dari jalan depan masuk rumah, mengunjungi ruang tamu, dapur, kamar tidur 1 & 2, kamar mandi, lalu keluar. Tujuan awal mengikuti: ${simDestObj.name}`}
                >
                  <Route className="h-3.5 w-3.5" /> Keliling Semua Ruangan
                </button>

                {(simStatus.running || simStatus.progress > 0) && (
                  <div className="flex items-center gap-1 ml-auto">
                    {simStatus.running && (
                      <button
                        onClick={() => viewerRef.current?.setSimPaused(!simStatus.paused)}
                        className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-2.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-200"
                      >
                        {simStatus.paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                        {simStatus.paused ? "Lanjut" : "Jeda"}
                      </button>
                    )}
                    <button
                      onClick={() => viewerRef.current?.stopSimulation()}
                      className="inline-flex items-center gap-1 rounded-xl bg-red-100 px-2.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-200"
                    >
                      <Square className="h-3 w-3 fill-current" /> Stop
                    </button>
                  </div>
                )}
              </div>

              {/* Baris status & kecepatan & kamera */}
              <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-[11px]">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <span className={`h-2 w-2 shrink-0 rounded-full ${simStatus.running ? (simStatus.paused ? "bg-amber-500" : "bg-emerald-500 animate-ping") : "bg-slate-300"}`} />
                  <span className="text-slate-700 font-medium truncate">{simStatus.phaseText}</span>
                  {simStatus.running && (
                    <span className="hidden sm:inline rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600 truncate">
                      Di: {simStatus.locationText}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-3 flex-wrap">
                  <label className="flex items-center gap-1.5 text-slate-600">
                    Kecepatan
                    <input
                      type="range"
                      min="0.5"
                      max="2.5"
                      step="0.25"
                      value={simSpeed}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setSimSpeed(v);
                        viewerRef.current?.setSimSpeed(v);
                      }}
                      className="w-16 accent-blue-600"
                    />
                    <span className="font-mono text-[10px] font-semibold text-slate-800 w-7">{simSpeed}×</span>
                  </label>

                  <div className="flex items-center rounded-lg bg-slate-100 p-0.5">
                    {(
                      [
                        ["follow", "Ikuti Orang"],
                        ["firstPerson", "Mata Orang"],
                        ["free", "Bebas"],
                      ] as [SimCameraMode, string][]
                    ).map(([m, label]) => (
                      <button
                        key={m}
                        onClick={() => {
                          setSimCamMode(m);
                          viewerRef.current?.setSimCameraMode(m);
                        }}
                        className={`rounded-md px-2 py-1 text-[10.5px] font-semibold transition ${
                          simCamMode === m ? "bg-white text-blue-700 shadow-sm" : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {simStatus.running && (
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-blue-600 transition-all duration-150" style={{ width: `${simStatus.progress}%` }} />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Sidebar kanan desktop */}
        <aside className="hidden lg:flex w-72 xl:w-80 shrink-0 flex-col border-l border-slate-200 bg-white z-20">
          {rightContent}
        </aside>

        {/* Sidebar kanan drawer mobile */}
        {mobilePanel === "props" && (
          <div className="fixed inset-x-3 top-28 bottom-4 z-40 flex flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-900/20 lg:hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2 bg-slate-50">
              <span className="text-xs font-bold text-slate-700">Ukuran Objek & Spesifikasi</span>
              <button onClick={() => setMobilePanel("none")} className="p-1 rounded hover:bg-slate-200">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0">{rightContent}</div>
          </div>
        )}
      </div>

      {/* Toast notifikasi */}
      {toast && (
        <div className="fixed top-16 left-1/2 z-[80] -translate-x-1/2 px-4 w-full max-w-lg pointer-events-none">
          <div
            className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold shadow-xl ring-1 ${
              toast.type === "success"
                ? "bg-emerald-600 text-white ring-emerald-700"
                : toast.type === "error"
                ? "bg-red-600 text-white ring-red-700"
                : "bg-slate-900 text-white ring-slate-700"
            }`}
          >
            {toast.type === "success" ? <Check className="h-4 w-4 shrink-0" /> : <Sparkles className="h-4 w-4 shrink-0" />}
            <span className="leading-snug">{toast.msg}</span>
          </div>
        </div>
      )}

      {/* MODALS */}
      <RubyModal
        open={openRuby}
        onClose={() => setOpenRuby(false)}
        placements={placements}
        getCurrentDoorAngles={getCurrentDoorAnglesCb}
      />
      <FloorPlanModal
        open={openFloor}
        onClose={() => setOpenFloor(false)}
        placements={placements}
        doorAngles={floorDoorAngles}
        selectedUid={selectedUid}
        onSelect={(uid) => {
          setSelectedUid(uid);
          setRightTab("props");
        }}
        placeModeActive={!!pendingAsset}
        onPlaceAt={(x, y, z) => {
          if (pendingAsset) {
            addPlacementAt(pendingAsset, x, y, z, true);
            setPendingAsset(null);
          }
        }}
      />
      <EstimateModal
        open={openEst}
        onClose={() => setOpenEst(false)}
        costs={costs}
        onChangeCosts={setCosts}
        placements={placements}
      />
      <SavedScenesModal
        open={openSaved}
        onClose={() => setOpenSaved(false)}
        onLoadPlacements={(newPl) => {
          setPlacements(newPl.map((p) => ({ ...p })));
          setSelectedUid(null);
        }}
        getPlacements={() => placements}
        onNotify={notify}
      />
      <GlbSaveModal job={glbJob} onClose={() => setGlbJob(null)} />
    </div>
  );
}
