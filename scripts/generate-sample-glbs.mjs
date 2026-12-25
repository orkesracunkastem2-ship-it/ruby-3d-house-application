import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import fs from 'fs';

// Polyfill minimal FileReader untuk GLTFExporter di Node.js
if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class FileReader {
    constructor() {
      this.onloadend = null;
      this.onerror = null;
      this.result = null;
    }
    readAsArrayBuffer(blob) {
      blob.arrayBuffer().then((ab) => {
        this.result = ab;
        if (this.onloadend) this.onloadend();
      }).catch((e) => { if (this.onerror) this.onerror(e); });
    }
    readAsDataURL(blob) {
      blob.arrayBuffer().then((ab) => {
        this.result = 'data:application/octet-stream;base64,' + Buffer.from(ab).toString('base64');
        if (this.onloadend) this.onloadend();
      }).catch((e) => { if (this.onerror) this.onerror(e); });
    }
  };
}

function mat(color, rough = 0.7, metal = 0.05) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
}
function box(w, h, d, x, y, z, material, rx = 0, rz = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.rotation.set(rx, 0, rz);
  return m;
}
function cyl(rt, rb, h, x, y, z, material) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 24), material);
  m.position.set(x, y, z);
  return m;
}

// 1. Bangku Taman Klasik Kayu + Kaki Besi Cor (ukuran 1.20 x 0.60 x 0.80 m)
const bench = new THREE.Group();
bench.name = 'Bangku Taman Custom Sample';
const teak = mat('#9A6438', 0.65);
const teakDark = mat('#744722', 0.7);
const iron = mat('#2C3036', 0.4, 0.6);
// Sandaran & dudukan bilah kayu
for (let i = 0; i < 4; i++) {
  bench.add(box(1.2, 0.035, 0.11, 0, 0.44, -0.2 + i * 0.13, teak));
}
for (let i = 0; i < 3; i++) {
  bench.add(box(1.2, 0.11, 0.035, 0, 0.56 + i * 0.1, 0.25 + i * 0.025, teakDark, -0.18, 0));
}
// Kaki besi kiri & kanan
for (const sx of [-0.5, 0.5]) {
  bench.add(box(0.05, 0.44, 0.06, sx, 0.22, -0.24, iron));
  bench.add(box(0.05, 0.78, 0.06, sx, 0.39, 0.26, iron, -0.14, 0));
  bench.add(box(0.05, 0.05, 0.58, sx, 0.41, 0.0, iron));
  bench.add(box(0.06, 0.05, 0.32, sx, 0.66, -0.12, iron)); // armrest
  bench.add(box(0.04, 0.22, 0.04, sx, 0.53, -0.24, iron));
}
fs.writeFileSync('public/samples/bangku-taman.glb', Buffer.from(await exportBinary(bench)));
console.log('Saved bangku-taman.glb');

// 2. Meja Samping Aksen Minimalis + Vas Keramik (ukuran ~0.5 x 0.5 x 0.75 m)
const sideTable = new THREE.Group();
sideTable.name = 'Meja Aksen & Vas Sample';
const oak = mat('#C29567', 0.6);
const ceramic = mat('#2A7B88', 0.3, 0.1);
sideTable.add(cyl(0.26, 0.26, 0.035, 0, 0.54, 0, oak)); // top bundar tinggi total ~0.56
sideTable.add(cyl(0.06, 0.08, 0.5, 0, 0.27, 0, iron));
sideTable.add(cyl(0.2, 0.22, 0.03, 0, 0.015, 0, iron));
sideTable.add(cyl(0.07, 0.1, 0.24, 0.06, 0.68, 0, ceramic)); // vas di atas meja
sideTable.add(cyl(0.03, 0.05, 0.08, 0.06, 0.83, 0, ceramic));
sideTable.add(cyl(0.06, 0.06, 0.06, -0.1, 0.59, 0.06, mat('#E7D8B8', 0.8))); // cangkir
fs.writeFileSync('public/samples/meja-aksen-vas.glb', Buffer.from(await exportBinary(sideTable)));
console.log('Saved meja-aksen-vas.glb');

function exportBinary(object) {
  return new Promise((resolve, reject) => {
    new GLTFExporter().parse(object, (result) => {
      if (result instanceof ArrayBuffer) resolve(result);
      else reject(new Error('Expected ArrayBuffer'));
    }, (err) => reject(err), { binary: true });
  });
}
