import * as THREE from "three";
import { STOCK_PARTS, StockPart } from "./stockCatalog";
import { STOCK_MAP } from "./designSpec";

const matCache = new Map<string, THREE.MeshStandardMaterial>();

export function getSolidMat(color: string, roughness = 0.78, metalness = 0.02): THREE.MeshStandardMaterial {
  const key = `${color}|${roughness}|${metalness}`;
  const found = matCache.get(key);
  if (found) return found;
  const m = new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    roughness,
    metalness,
  });
  matCache.set(key, m);
  return m;
}

// Membangun Group model stock dalam koordinat Z-up lokal objek:
// ukuran dasar (width, depth, height) dari STOCK_MAP, pusat alas di (0,0,0).
export function createStockGroup(assetId: string, tint?: string): THREE.Group {
  const def = STOCK_MAP[assetId];
  return createStockGroupSized(
    assetId,
    def ? def.width : 1,
    def ? def.depth : 1,
    def ? def.height : 1,
    tint
  );
}

export function createStockGroupSized(
  assetId: string,
  W: number,
  D: number,
  H: number,
  tint?: string
): THREE.Group {
  const def = STOCK_MAP[assetId];
  const parts = STOCK_PARTS[assetId] || [];

  const group = new THREE.Group();
  group.name = def ? def.name : assetId;

  parts.forEach((p: StockPart) => {
    const pw = Math.max(0.005, p.fw * W);
    const pd = Math.max(0.005, p.fd * D);
    const ph = Math.max(0.005, p.fh * H);
    const cx = p.fx * W;
    const cy = p.fy * D;
    const czBase = p.fz * H;

    const colorHex = p.tintable ? tint || def?.defaultTint || p.color || "#B8A58E" : p.color;
    const rough = p.rough !== undefined ? p.rough : p.tintable ? 0.88 : 0.75;
    const mat = getSolidMat(colorHex, rough);

    let mesh: THREE.Mesh;
    if (p.cyl) {
      const r = Math.min(pw, pd) / 2;
      const geom = new THREE.CylinderGeometry(r, r * 0.92, ph, 20);
      mesh = new THREE.Mesh(geom, mat);
      // Sumbu silinder CylinderGeometry adalah Y -> putar ke sumbu Z lokal group
      mesh.rotation.x = Math.PI / 2;
      mesh.position.set(cx, cy, czBase + ph / 2);
    } else {
      const geom = new THREE.BoxGeometry(pw, pd, ph);
      mesh = new THREE.Mesh(geom, mat);
      mesh.position.set(cx, cy, czBase + ph / 2);
    }
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  });

  return group;
}

// Avatar orang untuk simulasi keluar-masuk (arah maju model = sumbu +X lokal, kaki di Z = 0)
export interface PersonRig {
  group: THREE.Group;
  hipL: THREE.Group;
  hipR: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
}

export function createPersonGroup(): PersonRig {
  const group = new THREE.Group();
  group.name = "Orang Simulasi Keluar Masuk";

  const skin = getSolidMat("#C99672", 0.85);
  const hair = getSolidMat("#231F1D", 0.9);
  const jacket = getSolidMat("#2358B8", 0.8); // jaket biru agar mudah dilihat
  const pants = getSolidMat("#2E3542", 0.88);
  const shoes = getSolidMat("#F3F4F6", 0.7);

  const mkBox = (w: number, d: number, h: number, mat: THREE.Material) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, d, h), mat);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };

  // Badan / jaket
  const torso = mkBox(0.25, 0.42, 0.58, jacket);
  torso.position.set(0, 0, 1.16);
  group.add(torso);

  // Kepala & rambut
  const head = mkBox(0.21, 0.2, 0.23, skin);
  head.position.set(0, 0, 1.57);
  group.add(head);
  const cap = mkBox(0.23, 0.22, 0.09, hair);
  cap.position.set(-0.015, 0, 1.69);
  group.add(cap);
  const hairBack = mkBox(0.06, 0.21, 0.18, hair);
  hairBack.position.set(-0.11, 0, 1.58);
  group.add(hairBack);

  // Dua kaki dengan engsel di panggul (berayun pada sumbu Y lokal)
  const hipL = new THREE.Group();
  hipL.position.set(0, 0.105, 0.88);
  const legLMesh = mkBox(0.16, 0.17, 0.8, pants);
  legLMesh.position.set(0, 0, -0.4);
  hipL.add(legLMesh);
  const shoeL = mkBox(0.26, 0.14, 0.09, shoes);
  shoeL.position.set(0.05, 0, -0.84);
  hipL.add(shoeL);
  group.add(hipL);

  const hipR = new THREE.Group();
  hipR.position.set(0, -0.105, 0.88);
  const legRMesh = mkBox(0.16, 0.17, 0.8, pants);
  legRMesh.position.set(0, 0, -0.4);
  hipR.add(legRMesh);
  const shoeR = mkBox(0.26, 0.14, 0.09, shoes);
  shoeR.position.set(0.05, 0, -0.84);
  hipR.add(shoeR);
  group.add(hipR);

  // Dua lengan dengan bahu berayun
  const armL = new THREE.Group();
  armL.position.set(0, 0.27, 1.4);
  const armLMesh = mkBox(0.11, 0.11, 0.5, jacket);
  armLMesh.position.set(0, 0, -0.25);
  armL.add(armLMesh);
  const handL = mkBox(0.085, 0.085, 0.11, skin);
  handL.position.set(0, 0, -0.53);
  armL.add(handL);
  group.add(armL);

  const armR = new THREE.Group();
  armR.position.set(0, -0.27, 1.4);
  const armRMesh = mkBox(0.11, 0.11, 0.5, jacket);
  armRMesh.position.set(0, 0, -0.25);
  armR.add(armRMesh);
  const handR = mkBox(0.085, 0.085, 0.11, skin);
  handR.position.set(0, 0, -0.53);
  armR.add(handR);
  group.add(armR);

  return { group, hipL, hipR, armL, armR };
}
