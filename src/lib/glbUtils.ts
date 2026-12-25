import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";

export interface GlbTemplate {
  template: THREE.Group; // lokal Z-up: pusat horizontal (0,0), alas di z = 0
  naturalW: number; // ukuran alami model dalam meter pada sumbu X
  naturalD: number; // sumbu Y
  naturalH: number; // sumbu Z (tinggi)
}

// Menormalkan scene hasil GLTFLoader (Y-up) menjadi template Z-up terpusat di alas.
export function normalizeGlbScene(scene: THREE.Object3D): GlbTemplate {
  const rotFix = new THREE.Group();
  // Putar +90° di sumbu X supaya sumbu Y-atas milik GLB menjadi sumbu Z-atas lokal.
  rotFix.rotation.x = Math.PI / 2;
  rotFix.add(scene);

  const holder = new THREE.Group();
  holder.add(rotFix);
  holder.position.set(0, 0, 0);
  holder.rotation.set(0, 0, 0);
  holder.scale.set(1, 1, 1);
  holder.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(holder);
  if (box.isEmpty()) {
    return { template: holder, naturalW: 1, naturalD: 1, naturalH: 1 };
  }

  const w = Math.max(0.02, box.max.x - box.min.x);
  const d = Math.max(0.02, box.max.y - box.min.y);
  const h = Math.max(0.02, box.max.z - box.min.z);

  const shifter = new THREE.Group();
  shifter.position.set(
    -(box.min.x + box.max.x) / 2,
    -(box.min.y + box.max.y) / 2,
    -box.min.z
  );
  // Pindahkan rotFix ke dalam shifter (posisi lokal shifter adalah (0,0,0))
  shifter.add(rotFix);

  const template = new THREE.Group();
  template.name = "GlbTemplate";
  template.add(shifter);

  return { template, naturalW: w, naturalD: d, naturalH: h };
}

export function loadGlbFromArrayBuffer(buf: ArrayBuffer): Promise<GlbTemplate> {
  const loader = new GLTFLoader();
  return new Promise((resolve, reject) => {
    loader.parse(
      buf,
      "",
      (gltf) => {
        try {
          resolve(normalizeGlbScene(gltf.scene));
        } catch (e) {
          reject(e);
        }
      },
      (err) => {
        reject(err instanceof Error ? err : new Error("File GLB tidak dapat dibaca."));
      }
    );
  });
}

export function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const clean = base64.includes(",") ? base64.split(",")[1] : base64;
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

export function arrayBufferToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...Array.from(bytes.subarray(i, i + chunk)));
  }
  return btoa(binary);
}

export function loadGlbFromBase64(b64: string): Promise<GlbTemplate> {
  return loadGlbFromArrayBuffer(base64ToArrayBuffer(b64));
}

// Instance placement custom: skala dari ukuran natural template ke ukuran target meter
export function instantiateCustomTemplate(tmpl: GlbTemplate, wM: number, dM: number, hM: number): THREE.Group {
  const sizer = new THREE.Group();
  const sx = wM / Math.max(0.02, tmpl.naturalW);
  const sy = dM / Math.max(0.02, tmpl.naturalD);
  const sz = hM / Math.max(0.02, tmpl.naturalH);
  sizer.scale.set(sx, sy, sz);
  const clone = tmpl.template.clone(true);
  clone.position.set(0, 0, 0);
  sizer.add(clone);
  sizer.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return sizer;
}

let thumbRenderer: THREE.WebGLRenderer | null = null;

export function renderObjectThumbnail(template: THREE.Object3D, naturalW: number, naturalD: number, naturalH: number): string {
  try {
    if (!thumbRenderer) {
      thumbRenderer = new THREE.WebGLRenderer({
        antialias: true,
        preserveDrawingBuffer: true,
      });
      thumbRenderer.setSize(200, 200);
      thumbRenderer.outputColorSpace = THREE.SRGBColorSpace;
      thumbRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    }
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#EEF2F7");

    const amb = new THREE.AmbientLight(0xffffff, 1.1);
    scene.add(amb);
    const dir = new THREE.DirectionalLight(0xffffff, 1.8);
    dir.position.set(4, 8, 6);
    scene.add(dir);
    const dir2 = new THREE.DirectionalLight(0xffffff, 0.6);
    dir2.position.set(-5, 4, -3);
    scene.add(dir2);

    // template lokal Z-up → putar ke Y-up untuk scene thumbnail
    const wrapY = new THREE.Group();
    wrapY.rotation.x = -Math.PI / 2;
    const inst = template.clone(true);
    wrapY.add(inst);
    scene.add(wrapY);

    const maxDim = Math.max(naturalW, naturalD, naturalH, 0.3);
    const cam = new THREE.PerspectiveCamera(32, 1, 0.02, maxDim * 60);
    const dist = maxDim * 3.1;
    cam.position.set(dist * 0.85, naturalH * 0.6 + dist * 0.6, dist);
    cam.lookAt(0, naturalH * 0.45, 0);

    thumbRenderer.render(scene, cam);
    const data = thumbRenderer.domElement.toDataURL("image/jpeg", 0.85);
    return data;
  } catch (e) {
    console.warn("Gagal membuat thumbnail", e);
    return "";
  }
}

// Mengekspor daftar objek (berada dalam koordinat model Z-up lokal) ke file .glb (Y-up)
export async function exportZUpObjectsToGlb(objects: THREE.Object3D[]): Promise<Blob> {
  const exportRoot = new THREE.Group();
  exportRoot.name = "RumahSubsidi30_60";
  exportRoot.rotation.x = -Math.PI / 2;
  objects.forEach((obj) => {
    const c = obj.clone(true);
    exportRoot.add(c);
  });
  exportRoot.updateMatrixWorld(true);

  const exporter = new GLTFExporter();
  return new Promise<Blob>((resolve, reject) => {
    try {
      exporter.parse(
        exportRoot,
        (result) => {
          if (result instanceof ArrayBuffer) {
            resolve(new Blob([result], { type: "model/gltf-binary" }));
          } else {
            const json = JSON.stringify(result);
            resolve(new Blob([json], { type: "model/gltf+json" }));
          }
        },
        (err) => reject(err),
        { binary: true }
      );
    } catch (e) {
      reject(e);
    }
  });
}
