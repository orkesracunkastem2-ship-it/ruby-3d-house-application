import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  Prim,
  buildBlueprint,
  buildEnvironment,
  MAT_COLORS,
} from "./blueprint";
import {
  DOORS,
  DoorSpec,
  SPEC,
  SIM_NODES,
  SimNode,
  findSimPath,
  findTourRoute,
  CAMERA_PRESETS,
} from "./designSpec";
import { createStockGroupSized, createPersonGroup, PersonRig } from "./stockModels";
import {
  GlbTemplate,
  instantiateCustomTemplate,
  exportZUpObjectsToGlb,
} from "./glbUtils";
import { Placement, SimCameraMode, SimMode, SimStatus } from "./types";

export interface ViewerCallbacks {
  onSelectPlacement: (uid: string | null) => void;
  onMovePlacement: (uid: string, x: number, y: number, z: number) => void;
  onPlaceAssetAt: (x: number, y: number, z: number) => void;
  onSimUpdate: (status: SimStatus) => void;
  onRoofAutoHidden: () => void;
}

interface DoorEntry {
  group: THREE.Group;
  spec: DoorSpec;
  openDeg: number;
  targetOpenDeg: number;
  defaultTarget: number;
}

interface SimRunState {
  active: boolean;
  paused: boolean;
  mode: SimMode;
  route: SimNode[];
  segIndex: number;
  pos: THREE.Vector3; // posisi lokal model Z-up (x, y, z)
  camMode: SimCameraMode;
  speed: number;
  walkPhase: number;
  cycleCount: number;
  totalLen: number;
  doneBefore: number;
  segLengths: number[];
}

function canvasTexture(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, s: number) => void
): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function makeFloorTexture(): THREE.CanvasTexture {
  return canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = "#A7A49E"; // warna nat keramik
    ctx.fillRect(0, 0, s, s);
    const pad = 4;
    const g = ctx.createLinearGradient(0, 0, s, s);
    g.addColorStop(0, "#DDDBD5");
    g.addColorStop(1, "#D2D0C9");
    ctx.fillStyle = g;
    ctx.fillRect(pad, pad, s - pad * 2, s - pad * 2);
    // Serat marmer halus seperti keramik di Foto 8
    ctx.strokeStyle = "rgba(145,145,140,0.22)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(20 + i * 45, 12 + i * 12);
      ctx.bezierCurveTo(60 + i * 20, 90, 110 + i * 15, 120, 220 - i * 15, 230 - i * 20);
      ctx.stroke();
    }
  });
}

function makeBathFloorTexture(): THREE.CanvasTexture {
  return canvasTexture(128, (ctx, s) => {
    ctx.fillStyle = "#3C403F";
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = "#585C5A";
    ctx.fillRect(3, 3, s - 6, s - 6);
    for (let i = 0; i < 420; i++) {
      const x = 4 + ((i * 53) % (s - 8));
      const y = 4 + ((i * 97) % (s - 8));
      ctx.fillStyle = i % 3 === 0 ? "#6E7370" : "#454948";
      ctx.fillRect(x, y, 2, 2);
    }
  });
}

function makeRoofTexture(): THREE.CanvasTexture {
  return canvasTexture(128, (ctx, s) => {
    for (let x = 0; x < s; x++) {
      const wave = Math.sin((x / s) * Math.PI * 8);
      const shade = Math.round(56 + wave * 16);
      ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 10})`;
      ctx.fillRect(x, 0, 1, s);
    }
    ctx.fillStyle = "rgba(20,22,26,0.45)";
    for (let y = 0; y < s; y += 32) ctx.fillRect(0, y, s, 2);
  });
}

function makeGrassTexture(): THREE.CanvasTexture {
  return canvasTexture(128, (ctx, s) => {
    ctx.fillStyle = "#83A95A";
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 900; i++) {
      const x = (i * 71) % s;
      const y = (i * 37) % s;
      ctx.fillStyle = i % 2 === 0 ? "#6E9448" : "#96BB6B";
      ctx.fillRect(x, y, 2, 3);
    }
  });
}

function makePavingTexture(): THREE.CanvasTexture {
  return canvasTexture(128, (ctx, s) => {
    ctx.fillStyle = "#989B9D";
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = "#C4C7C9";
    ctx.fillRect(3, 3, s / 2 - 5, s / 2 - 5);
    ctx.fillRect(s / 2 + 2, 3, s / 2 - 5, s / 2 - 5);
    ctx.fillRect(3, s / 2 + 2, s / 2 - 5, s / 2 - 5);
    ctx.fillRect(s / 2 + 2, s / 2 + 2, s / 2 - 5, s / 2 - 5);
  });
}

function makeLabelSprite(text: string, bg = "#1D63D8"): THREE.Sprite {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 112;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = bg;
  const r = 22;
  ctx.beginPath();
  ctx.roundRect(8, 8, 496, 96, r);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 44px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 256, 58);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true })
  );
  sp.scale.set(2.6, 0.57, 1);
  sp.renderOrder = 999;
  return sp;
}

function buildPolyYGeometry(pts: [number, number][], y0: number, dy: number): THREE.BufferGeometry {
  const contour = pts.map(([x, z]) => new THREE.Vector2(x, z));
  const tris = THREE.ShapeUtils.triangulateShape(contour, []);

  const positions: number[] = [];
  const uvs: number[] = [];
  const pushV = (x: number, y: number, z: number) => {
    positions.push(x, y, z);
    uvs.push(x * 1.6, (y + z * 0.3) * 1.6);
  };

  // Dua permukaan ujung poligon (di y = y0 dan y = y0 + dy)
  for (const t of tris) {
    const p0 = contour[t[0]];
    const p1 = contour[t[1]];
    const p2 = contour[t[2]];
    pushV(p0.x, y0, p0.y);
    pushV(p2.x, y0, p2.y);
    pushV(p1.x, y0, p1.y);

    pushV(p0.x, y0 + dy, p0.y);
    pushV(p1.x, y0 + dy, p1.y);
    pushV(p2.x, y0 + dy, p2.y);
  }

  // Dinding sisi sepanjang perimeter poligon
  for (let i = 0; i < contour.length; i++) {
    const a = contour[i];
    const b = contour[(i + 1) % contour.length];
    pushV(a.x, y0, a.y);
    pushV(b.x, y0, b.y);
    pushV(b.x, y0 + dy, b.y);

    pushV(a.x, y0, a.y);
    pushV(b.x, y0 + dy, b.y);
    pushV(a.x, y0 + dy, a.y);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geom.computeVertexNormals();
  return geom;
}

function disposeObject(obj: THREE.Object3D) {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh && mesh.geometry && mesh.userData.disposeGeo) {
      mesh.geometry.dispose();
    }
  });
}

export class HouseViewer {
  private container: HTMLElement;
  private callbacks: ViewerCallbacks;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private controls: OrbitControls;
  private zUp = new THREE.Group(); // semua model dibangun dalam koordinat lokal Z-up di dalam group ini
  private prevSimLocal: THREE.Vector3 | null = null;

  private structureGroup = new THREE.Group();
  private roofGroup = new THREE.Group();
  private ceilingGroup = new THREE.Group();
  private doorsGroup = new THREE.Group();
  private siteGroup = new THREE.Group();
  private envGroup = new THREE.Group();
  private placementsGroup = new THREE.Group();
  private dimGroup = new THREE.Group();

  private doorEntries = new Map<string, DoorEntry>();
  private placedWrappers = new Map<string, THREE.Group>();
  private placedContentKind = new Map<string, string>(); // signature konten
  private customCache = new Map<string, GlbTemplate>();
  private placements: Placement[] = [];
  private selectedUid: string | null = null;
  private selectionBox: THREE.BoxHelper | null = null;

  private matCache = new Map<string, THREE.Material>();
  private texFloor = makeFloorTexture();
  private texBath = makeBathFloorTexture();
  private texRoof = makeRoofTexture();
  private texGrass = makeGrassTexture();
  private texPaving = makePavingTexture();

  private clock = new THREE.Clock();
  private rafId = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver;

  // Tween kamera
  private camTween: {
    t: number;
    dur: number;
    fromP: THREE.Vector3;
    toP: THREE.Vector3;
    fromT: THREE.Vector3;
    toT: THREE.Vector3;
  } | null = null;

  // Drag objek placement
  private dragState: {
    uid: string;
    startClientX: number;
    startClientY: number;
    moved: boolean;
    startX: number;
    startY: number;
    startZ: number;
    grabDX: number;
    grabDY: number;
    plane: THREE.Plane;
    lastEmit: number;
  } | null = null;

  // Klik singkat untuk penempatan aset dari panel
  private clickStart: { x: number; y: number } | null = null;
  private placeModeActive = false;
  private snapGrid = true;

  private ghostMesh: THREE.Mesh | null = null;

  // Simulasi keluar-masuk
  private person: PersonRig;
  private sim: SimRunState | null = null;
  private trailDist: { p: THREE.Vector3; d: number }[] = [];
  private trailAccum = 0;
  private simEmitTimer = 0;
  private lastSimStatus: SimStatus = {
    running: false,
    paused: false,
    mode: "in",
    phaseText: "Siap memulai simulasi keluar-masuk",
    locationText: "-",
    progress: 0,
    cycleCount: 0,
  };

  constructor(container: HTMLElement, callbacks: ViewerCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#E3EBF4");
    this.scene.fog = new THREE.Fog(0xe3ebf4, 48, 125);

    this.camera = new THREE.PerspectiveCamera(48, 1, 0.05, 260);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.domElement.style.display = "block";
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    this.renderer.domElement.style.touchAction = "none";
    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.minDistance = 0.5;
    this.controls.maxDistance = 70;

    // Kelompokkan koordinat lokal Z-up ke dunia Three.js (Y-up)
    this.zUp.rotation.x = -Math.PI / 2;
    this.scene.add(this.zUp);
    this.zUp.add(
      this.siteGroup,
      this.envGroup,
      this.structureGroup,
      this.roofGroup,
      this.ceilingGroup,
      this.doorsGroup,
      this.placementsGroup,
      this.dimGroup
    );

    this.setupLights();
    this.buildHouseMeshes();
    this.buildEnvironmentMeshes();
    this.buildDimensionHelpers();

    // Grid bantu
    const grid = new THREE.GridHelper(40, 80, 0x8fa3b8, 0xb8c6d6);
    grid.position.set(2.5, 0.01, 0.8);
    grid.material.transparent = true;
    grid.material.opacity = 0.45;
    this.scene.add(grid);
    grid.name = "helperGrid";

    this.person = createPersonGroup();
    this.person.group.visible = false;
    this.zUp.add(this.person.group);

    // Kamera awal mirip foto deretan rumah biru (Foto 10)
    this.setCameraPreset("hero", true);

    // Resize observer
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();

    // Event listeners
    container.addEventListener("pointerdown", this.onPointerDownCapture, true);
    this.renderer.domElement.addEventListener("pointerdown", this.onCanvasPointerDown);
    window.addEventListener("pointermove", this.onWindowPointerMove);
    window.addEventListener("pointerup", this.onWindowPointerUp);

    this.clock.start();
    this.loop();
  }

  private setupLights() {
    const hemi = new THREE.HemisphereLight(0xffffff, 0x9f988c, 1.55);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff8ec, 2.3);
    sun.position.set(14, 26, 18);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -26;
    sun.shadow.camera.right = 26;
    sun.shadow.camera.top = 26;
    sun.shadow.camera.bottom = -26;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 90;
    sun.shadow.bias = -0.0006;
    this.scene.add(sun);

    // Cahaya lembut interior supaya ruangan di bawah plafon tetap terang saat dilihat dari dalam
    const interiorPoints: [number, number, number, number][] = [
      [1.35, 1.5, 2.45, 9],
      [3.75, 1.55, 2.4, 6],
      [3.75, 4.5, 2.4, 6],
      [0.8, 5.05, 2.35, 4],
      [1.35, 3.5, 2.4, 6],
      [1.4, -0.64, 2.2, 3],
    ];
    interiorPoints.forEach(([x, y, z, intensity]) => {
      const pl = new THREE.PointLight(0xfff5e4, intensity, 6.5, 1.6);
      pl.position.set(x, y, z);
      this.zUp.add(pl);
    });
  }

  private getMat(key: string): THREE.Material {
    const found = this.matCache.get(key);
    if (found) return found;
    const hex = MAT_COLORS[key] || "#CCCCCC";
    let m: THREE.Material;
    if (key === "glass") {
      m = new THREE.MeshStandardMaterial({
        color: new THREE.Color(hex),
        transparent: true,
        opacity: 0.36,
        roughness: 0.12,
        metalness: 0.25,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
    } else if (key === "frameBlack" || key === "doorLeafMain" || key === "doorLeafBed") {
      m = new THREE.MeshStandardMaterial({
        color: new THREE.Color(hex),
        roughness: 0.42,
        metalness: 0.25,
        side: THREE.DoubleSide,
      });
    } else if (key === "silver") {
      m = new THREE.MeshStandardMaterial({
        color: new THREE.Color(hex),
        roughness: 0.28,
        metalness: 0.7,
        side: THREE.DoubleSide,
      });
    } else if (key === "lampGlow") {
      m = new THREE.MeshStandardMaterial({
        color: new THREE.Color("#FFF6DA"),
        emissive: new THREE.Color("#FFE7A8"),
        emissiveIntensity: 0.8,
        roughness: 0.5,
      });
    } else {
      m = new THREE.MeshStandardMaterial({
        color: new THREE.Color(hex),
        roughness: 0.88,
        metalness: 0.02,
        side: THREE.DoubleSide,
      });
    }
    this.matCache.set(key, m);
    return m;
  }

  private makeTexturedMat(baseMat: THREE.Material, tex: THREE.CanvasTexture, rx: number, ry: number, extraTint?: string): THREE.Material {
    const src = baseMat as THREE.MeshStandardMaterial;
    const m = src.clone();
    const t = tex.clone();
    t.needsUpdate = true;
    t.repeat.set(Math.max(0.2, rx), Math.max(0.2, ry));
    m.map = t;
    m.color = new THREE.Color(extraTint || "#FFFFFF");
    return m;
  }

  private createPrimMesh(p: Prim): THREE.Object3D {
    if (p.op === "box") {
      const geom = new THREE.BoxGeometry(p.dx, p.dy, p.dz);
      let material = this.getMat(p.mat);
      if (p.mat === "floorTile") {
        material = this.makeTexturedMat(this.getMat("floorTile"), this.texFloor, p.dx / 0.4, p.dy / 0.4);
      } else if (p.mat === "bathFloor") {
        material = this.makeTexturedMat(this.getMat("bathFloor"), this.texBath, p.dx / 0.25, p.dy / 0.25);
      }
      const mesh = new THREE.Mesh(geom, material);
      mesh.position.set(p.x + p.dx / 2, p.y + p.dy / 2, p.z + p.dz / 2);
      mesh.userData.disposeGeo = true;
      mesh.castShadow = p.mat !== "glass";
      mesh.receiveShadow = true;
      return mesh;
    }
    if (p.op === "polyY") {
      const geom = buildPolyYGeometry(p.pts, p.y0, p.dy);
      let material = this.getMat(p.mat);
      if (p.mat === "roofTile") {
        material = this.makeTexturedMat(this.getMat("roofTile"), this.texRoof, 1, 1);
      }
      const mesh = new THREE.Mesh(geom, material);
      mesh.userData.disposeGeo = true;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      return mesh;
    }
    // cyl vertikal Z lokal
    const geom = new THREE.CylinderGeometry(p.r, p.r, p.h, 20);
    const mesh = new THREE.Mesh(geom, this.getMat(p.mat));
    mesh.rotation.x = Math.PI / 2;
    mesh.position.set(p.cx, p.cy, p.z + p.h / 2);
    mesh.userData.disposeGeo = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  private buildHouseMeshes() {
    const bp = buildBlueprint();
    bp.prims.forEach((p) => {
      const mesh = this.createPrimMesh(p);
      if (p.layer === "roof") this.roofGroup.add(mesh);
      else if (p.layer === "ceiling") this.ceilingGroup.add(mesh);
      else if (p.layer === "site") this.siteGroup.add(mesh);
      else this.structureGroup.add(mesh);
    });
    // Beri tekstur rumput & paving setelah dibuat (cari berdasarkan material asli)
    this.applySpecialTextures(this.siteGroup);

    bp.doors.forEach((db) => {
      const d = db.spec;
      const dg = new THREE.Group();
      dg.name = d.name;
      dg.position.set(d.hingeX, d.hingeY, d.baseZ);
      const rotRad = (d.baseAngleDeg + d.swingSign * d.defaultOpenDeg) * (Math.PI / 180);
      dg.rotation.z = rotRad;

      db.localPrims.forEach((p) => {
        if (p.op !== "box") return;
        const geom = new THREE.BoxGeometry(p.dx, p.dy, p.dz);
        const mesh = new THREE.Mesh(geom, this.getMat(p.mat));
        mesh.position.set(p.x + p.dx / 2, p.y + p.dy / 2, p.z + p.dz / 2);
        mesh.userData.disposeGeo = true;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        dg.add(mesh);
      });

      this.doorsGroup.add(dg);
      this.doorEntries.set(d.id, {
        group: dg,
        spec: d,
        openDeg: d.defaultOpenDeg,
        targetOpenDeg: d.defaultOpenDeg,
        defaultTarget: d.defaultOpenDeg,
      });
    });
  }

  private applySpecialTextures(group: THREE.Group) {
    group.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || !mesh.geometry) return;
      const std = mesh.material as THREE.MeshStandardMaterial;
      if (!std || std.map) return;
      const hex = "#" + std.color.getHexString().toUpperCase();
      const params = mesh.geometry as THREE.BoxGeometry;
      const bx = params.parameters?.width || 1;
      const by = params.parameters?.height || 1;
      if (hex.toUpperCase() === MAT_COLORS.grass.toUpperCase()) {
        mesh.material = this.makeTexturedMat(std, this.texGrass, bx / 1.3, by / 1.3, "#DCE8D0");
      } else if (hex.toUpperCase() === MAT_COLORS.paving.toUpperCase()) {
        mesh.material = this.makeTexturedMat(std, this.texPaving, bx / 0.4, by / 0.4);
      }
    });
  }

  private buildEnvironmentMeshes() {
    const envPrims = buildEnvironment();
    envPrims.forEach((p) => {
      const m = this.createPrimMesh(p);
      if (p.mat === "grass") {
        const dx = p.op === "box" ? p.dx : 5;
        const dy = p.op === "box" ? p.dy : 5;
        (m as THREE.Mesh).material = this.makeTexturedMat(this.getMat("grass"), this.texGrass, dx / 1.8, dy / 1.8);
      }
      this.envGroup.add(m);
    });
    // Tambahkan garis batas rumput lain antar kavling tetangga (tanah cokelat taman kecil)
  }

  private buildDimensionHelpers() {
    // Garis-garis ukur sederhana dengan warna biru tua
    const lineMat = new THREE.LineBasicMaterial({ color: 0x1d4ed8, depthTest: false, transparent: true, opacity: 0.85 });
    const mkLine = (pts: [number, number, number][]) => {
      const g = new THREE.BufferGeometry().setFromPoints(
        pts.map(([x, y, z]) => new THREE.Vector3(x, y, z))
      );
      const l = new THREE.Line(g, lineMat);
      l.renderOrder = 998;
      return l;
    };

    // Dimensi lebar bangunan 5,00 m (di depan kavling y = -4,4)
    this.dimGroup.add(mkLine([[0, -4.4, 0.1], [5, -4.4, 0.1]]));
    this.dimGroup.add(mkLine([[0, -4.65, 0.1], [0, -4.15, 0.1]]));
    this.dimGroup.add(mkLine([[5, -4.65, 0.1], [5, -4.15, 0.1]]));
    const s1 = makeLabelSprite("Lebar 5,00 m");
    s1.position.set(2.5, -4.5, 0.65);
    this.dimGroup.add(s1);

    // Dimensi panjang kavling 12,00 m di sisi kiri (x = -0,75)
    this.dimGroup.add(mkLine([[-0.75, SPEC.landYMin, 0.1], [-0.75, SPEC.landYMax, 0.1]]));
    this.dimGroup.add(mkLine([[-1.0, SPEC.landYMin, 0.1], [-0.5, SPEC.landYMin, 0.1]]));
    this.dimGroup.add(mkLine([[-1.0, SPEC.landYMax, 0.1], [-0.5, SPEC.landYMax, 0.1]]));
    const s2 = makeLabelSprite("Kavling 12,00 m (LT 60 m²)");
    s2.position.set(-0.8, 2.0, 0.85);
    s2.scale.set(3.4, 0.75, 1);
    this.dimGroup.add(s2);

    // Tinggi plafon 2,70 m di dalam ruang tamu
    this.dimGroup.add(mkLine([[0.4, 1.6, 0], [0.4, 1.6, SPEC.wallH]]));
    const s3 = makeLabelSprite("Plafon 2,70 m", "#334155");
    s3.position.set(0.55, 1.6, 1.4);
    s3.scale.set(2.0, 0.44, 1);
    this.dimGroup.add(s3);

    // Lebar bangunan inti 6,0 m (LB 30)
    const s4 = makeLabelSprite("LB inti 5,0 × 6,0 m = 30 m²", "#0F766E");
    s4.position.set(3.6, -5.3, 0.4);
    s4.scale.set(3.5, 0.76, 1);
    this.dimGroup.add(s4);

    this.dimGroup.visible = false;
  }

  // ==========================================================================
  // Pengaturan umum dari React
  // ==========================================================================

  resize() {
    const w = Math.max(10, this.container.clientWidth);
    const h = Math.max(10, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  setLayerVisibility(opts: {
    roof: boolean;
    neighbors: boolean;
    site: boolean;
    furniture: boolean;
    dimensions: boolean;
    grid: boolean;
  }) {
    this.roofGroup.visible = opts.roof;
    this.ceilingGroup.visible = opts.roof;
    this.envGroup.visible = opts.neighbors;
    this.siteGroup.visible = opts.site;
    this.placementsGroup.visible = opts.furniture;
    this.dimGroup.visible = opts.dimensions;
    const g = this.scene.getObjectByName("helperGrid");
    if (g) g.visible = opts.grid;
  }

  setPlaceMode(active: boolean) {
    this.placeModeActive = active;
    if (!active) this.showGhost(null);
  }

  setSnapGrid(enabled: boolean) {
    this.snapGrid = enabled;
  }

  // Posisi lantai yang tepat dari koordinat layar (x, y dalam koordinat lokal Z-up model)
  getFloorPoint(clientX: number, clientY: number): { x: number; y: number; z: number } {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
      -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);

    // Uji bidang lantai rumah (z lokal = 0 → y dunia = 0)
    const planeIn = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hitIn = new THREE.Vector3();
    let pt: THREE.Vector3 | null = ray.ray.intersectPlane(planeIn, hitIn);
    let lx = 0;
    let ly = 0;
    if (pt) {
      lx = pt.x;
      ly = -pt.z;
      // Termasuk area dalam bangunan inti & teras tertutup: x 0..5, y -1.2..6
      if (lx >= -0.05 && lx <= SPEC.houseW + 0.05 && ly >= -SPEC.porchDepth - 0.05 && ly <= SPEC.houseD + 0.05) {
        const sx = this.snapGrid ? Math.round(lx * 10) / 10 : Math.round(lx * 100) / 100;
        const sy = this.snapGrid ? Math.round(ly * 10) / 10 : Math.round(ly * 100) / 100;
        return { x: Math.max(0.2, Math.min(4.8, sx)), y: Math.max(-1.1, Math.min(5.8, sy)), z: 0 };
      }
    }

    // Selain itu gunakan bidang tanah halaman (z lokal = landZ)
    const planeYard = new THREE.Plane(new THREE.Vector3(0, 1, 0), -SPEC.landZ);
    const hitY = new THREE.Vector3();
    const ptY = ray.ray.intersectPlane(planeYard, hitY);
    if (ptY) {
      lx = ptY.x;
      ly = -ptY.z;
    }
    const sx = this.snapGrid ? Math.round(lx * 10) / 10 : Math.round(lx * 100) / 100;
    const sy = this.snapGrid ? Math.round(ly * 10) / 10 : Math.round(ly * 100) / 100;
    const outdoorZ = ly > SPEC.landYMin && ly < SPEC.landYMax && lx > 0 && lx < SPEC.landW ? SPEC.landZ : SPEC.landZ - 0.01;
    return { x: sx, y: sy, z: outdoorZ };
  }

  showGhost(size: { w: number; d: number; h: number } | null, pos?: { x: number; y: number; z: number }) {
    if (!size || !pos) {
      if (this.ghostMesh) this.ghostMesh.visible = false;
      return;
    }
    if (!this.ghostMesh) {
      this.ghostMesh = new THREE.Mesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshBasicMaterial({
          color: 0x2563eb,
          transparent: true,
          opacity: 0.3,
          depthWrite: false,
        })
      );
      this.zUp.add(this.ghostMesh);
    }
    this.ghostMesh.visible = true;
    this.ghostMesh.scale.set(size.w, size.d, size.h);
    this.ghostMesh.position.set(pos.x, pos.y, pos.z + size.h / 2);
  }

  registerCustomGlb(assetId: string, tmpl: GlbTemplate) {
    this.customCache.set(assetId, tmpl);
    // Rebuild placements custom yang menunggu model ini
    this.placements
      .filter((p) => p.kind === "custom" && p.assetId === assetId)
      .forEach((p) => {
        const w = this.placedWrappers.get(p.uid);
        if (w) this.populatePlacement(w, p, true);
      });
  }

  setPlacements(list: Placement[]) {
    this.placements = list;
    const ids = new Set(list.map((p) => p.uid));

    // Hapus yang sudah tidak ada
    this.placedWrappers.forEach((wrapper, uid) => {
      if (!ids.has(uid)) {
        this.placementsGroup.remove(wrapper);
        disposeObject(wrapper);
        this.placedWrappers.delete(uid);
        this.placedContentKind.delete(uid);
      }
    });

    list.forEach((p) => {
      const sig = `${p.kind}|${p.assetId}|${p.widthM}|${p.depthM}|${p.heightM}|${p.tint || ""}`;
      let wrapper = this.placedWrappers.get(p.uid);
      if (!wrapper) {
        wrapper = new THREE.Group();
        wrapper.userData.placementUid = p.uid;
        this.placementsGroup.add(wrapper);
        this.placedWrappers.set(p.uid, wrapper);
        this.placedContentKind.set(p.uid, "");
      }
      wrapper.userData.placementUid = p.uid;
      if (this.placedContentKind.get(p.uid) !== sig) {
        this.populatePlacement(wrapper, p, false);
        this.placedContentKind.set(p.uid, sig);
      }
      wrapper.position.set(p.x, p.y, p.z);
      wrapper.rotation.set(0, 0, (p.rotDeg * Math.PI) / 180);
    });
    this.updateSelectionHighlight();
  }

  private populatePlacement(wrapper: THREE.Group, p: Placement, forceClear: boolean) {
    // Bersihkan isi wrapper
    const children = [...wrapper.children];
    children.forEach((c) => {
      wrapper.remove(c);
      disposeObject(c);
    });
    void forceClear;

    let content: THREE.Object3D;
    if (p.kind === "stock") {
      content = createStockGroupSized(p.assetId, p.widthM, p.depthM, p.heightM, p.tint);
    } else {
      const tmpl = this.customCache.get(p.assetId);
      if (tmpl) {
        content = instantiateCustomTemplate(tmpl, p.widthM, p.depthM, p.heightM);
      } else {
        // Placeholder sampai file GLB termuat dari DB
        content = new THREE.Mesh(
          new THREE.BoxGeometry(p.widthM, p.depthM, p.heightM),
          new THREE.MeshStandardMaterial({
            color: 0x38bdf8,
            transparent: true,
            opacity: 0.45,
            roughness: 0.5,
          })
        );
        content.position.set(0, 0, p.heightM / 2);
        (content as THREE.Mesh).userData.disposeGeo = true;
      }
    }
    content.traverse((o) => {
      o.userData.placementUid = p.uid;
    });
    wrapper.add(content);
  }

  setSelected(uid: string | null) {
    this.selectedUid = uid;
    this.updateSelectionHighlight();
  }

  private updateSelectionHighlight() {
    if (this.selectionBox) {
      this.scene.remove(this.selectionBox);
      this.selectionBox.geometry.dispose();
      (this.selectionBox.material as THREE.Material).dispose();
      this.selectionBox = null;
    }
    if (this.selectedUid && this.placedWrappers.has(this.selectedUid)) {
      const target = this.placedWrappers.get(this.selectedUid)!;
      const hb = new THREE.BoxHelper(target, 0x1d4ed8);
      this.scene.add(hb);
      this.selectionBox = hb;
    }
  }

  focusOnPlacement(uid: string) {
    const w = this.placedWrappers.get(uid);
    if (!w) return;
    const pos = new THREE.Vector3();
    w.getWorldPosition(pos);
    const offset = new THREE.Vector3(3.2, 2.5, 4.2);
    this.startCameraTween(pos.clone().add(offset), pos.clone().add(new THREE.Vector3(0, 0.6, 0)));
  }

  private startCameraTween(toPosWorld: THREE.Vector3, toTargetWorld: THREE.Vector3, dur = 0.75) {
    this.camTween = {
      t: 0,
      dur,
      fromP: this.camera.position.clone(),
      toP: toPosWorld,
      fromT: this.controls.target.clone(),
      toT: toTargetWorld,
    };
  }

  setCameraPreset(id: string, instant = false) {
    const pr = CAMERA_PRESETS.find((c) => c.id === id);
    if (!pr) return;
    const p = new THREE.Vector3(pr.pos[0], pr.pos[2], -pr.pos[1]);
    const t = new THREE.Vector3(pr.target[0], pr.target[2], -pr.target[1]);
    if (pr.hideRoof) {
      this.roofGroup.visible = false;
      this.ceilingGroup.visible = false;
      this.callbacks.onRoofAutoHidden();
    }
    if (instant) {
      this.camera.position.copy(p);
      this.controls.target.copy(t);
      this.controls.update();
    } else {
      this.startCameraTween(p, t);
    }
  }

  setAllDoors(open: boolean) {
    this.doorEntries.forEach((d) => {
      d.targetOpenDeg = open ? 90 : 0;
    });
  }

  setDoorOpen(id: string, open: boolean) {
    const d = this.doorEntries.get(id);
    if (d) d.targetOpenDeg = open ? 90 : 0;
  }

  getDoorOpenAngles(): Record<string, number> {
    const out: Record<string, number> = {};
    this.doorEntries.forEach((d, id) => {
      out[id] = Math.round(d.openDeg);
    });
    return out;
  }

  // ==========================================================================
  // Simulasi Keluar-Masuk
  // ==========================================================================

  startSimulation(opts: {
    mode: SimMode;
    roomNodeId: string;
    speed: number;
    camMode: SimCameraMode;
  }) {
    const { mode, roomNodeId, speed, camMode } = opts;
    let route: SimNode[] = [];

    if (mode === "in") {
      route = findSimPath("street", roomNodeId);
    } else if (mode === "out") {
      route = findSimPath(roomNodeId, "street");
    } else if (mode === "loop") {
      const a = findSimPath("street", roomNodeId);
      const b = findSimPath(roomNodeId, "street");
      route = [...a, ...b.slice(1)];
    } else if (mode === "tour") {
      route = findTourRoute(roomNodeId);
    }
    if (route.length < 2) route = findSimPath("street", "rtCenter");

    const segLengths: number[] = [];
    let total = 0;
    for (let i = 0; i < route.length - 1; i++) {
      const a = route[i];
      const b = route[i + 1];
      const l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
      segLengths.push(l);
      total += l;
    }

    // Atur posisi awal pintu sesuai default agar simulasi menunjukkan pintu yang membuka otomatis
    this.doorEntries.forEach((d) => {
      d.targetOpenDeg = d.defaultTarget;
    });

    const p0 = route[0];
    this.prevSimLocal = new THREE.Vector3(p0.x, p0.y, p0.z);
    this.person.group.visible = true;
    this.person.group.position.set(p0.x, p0.y, p0.z);

    this.sim = {
      active: true,
      paused: false,
      mode,
      route,
      segIndex: 0,
      pos: new THREE.Vector3(p0.x, p0.y, p0.z),
      camMode,
      speed,
      walkPhase: 0,
      cycleCount: 0,
      totalLen: Math.max(0.1, total),
      doneBefore: 0,
      segLengths,
    };

    // Simpan titik jejak rute yang sudah dilalui sebagai lintasan kamera yang bebas tembok
    this.trailAccum = 0;
    this.trailDist = [{ p: new THREE.Vector3(p0.x, p0.y, p0.z), d: 0 }];

    // Kamera awal yang nyaman sesuai mode kamera
    const pWorld = this.localToWorldVec(this.sim.pos);
    if (camMode === "follow") {
      // Posisikan kamera di belakang titik awal sepanjang arah rute awal dengan tinggi 2,4 m (aman di bawah plafon bila masuk)
      const n0 = route[0];
      const n1 = route[1] || route[0];
      const dir = new THREE.Vector3(n1.x - n0.x, n1.y - n0.y, 0).normalize();
      const camLocal = new THREE.Vector3(
        n0.x - dir.x * 2.0,
        n0.y - dir.y * 2.0,
        n0.z + 2.35
      );
      this.camera.position.copy(this.localToWorldVec(camLocal));
      this.controls.target.copy(pWorld.clone().add(new THREE.Vector3(0, 1.2, 0)));
      this.controls.update();
    }

    this.emitSimStatus(true);
  }

  setSimPaused(paused: boolean) {
    if (!this.sim) return;
    this.sim.paused = paused;
    this.emitSimStatus(true);
  }

  setSimSpeed(speed: number) {
    if (this.sim) this.sim.speed = speed;
  }

  setSimCameraMode(mode: SimCameraMode) {
    if (!this.sim) return;
    this.sim.camMode = mode;
    const pw = this.localToWorldVec(this.sim.pos);
    if (mode === "follow") {
      this.camera.position.set(pw.x, pw.y + 2.2, pw.z + 2.4);
      this.controls.target.copy(pw.clone().add(new THREE.Vector3(0, 1.2, 0)));
    }
  }

  stopSimulation() {
    this.sim = null;
    this.person.group.visible = false;
    this.doorEntries.forEach((d) => {
      d.targetOpenDeg = d.defaultTarget;
    });
    this.lastSimStatus = {
      running: false,
      paused: false,
      mode: this.lastSimStatus.mode,
      phaseText: "Simulasi dihentikan",
      locationText: "-",
      progress: 0,
      cycleCount: 0,
    };
    this.callbacks.onSimUpdate(this.lastSimStatus);
  }

  private localToWorldVec(vLocal: THREE.Vector3): THREE.Vector3 {
    // zUp dirotasi -90° di sumbu X: (x, y, zTinggi) → (x, zTinggi, -y)
    return new THREE.Vector3(vLocal.x, vLocal.z, -vLocal.y);
  }

  private emitSimStatus(force = false) {
    void force;
    if (!this.sim) return;
    const s = this.sim;
    const curNode = s.route[Math.min(s.segIndex, s.route.length - 1)];
    let done = s.doneBefore;
    if (s.segIndex > 0) {
      // doneBefore sudah menyimpan panjang kumulatif segmen yang dilalui? Hitung ulang akurat dari segLengths:
    }
    let traveled = 0;
    for (let i = 0; i < s.segIndex; i++) traveled += s.segLengths[i] || 0;
    if (s.segIndex < s.segLengths.length) {
      const a = s.route[s.segIndex];
      const distSeg = s.segLengths[s.segIndex] || 1;
      traveled += Math.min(distSeg, s.pos.distanceTo(new THREE.Vector3(a.x, a.y, a.z)));
    }
    done = traveled;
    const pct = Math.max(0, Math.min(100, Math.round((done / s.totalLen) * 100)));
    this.lastSimStatus = {
      running: s.active,
      paused: s.paused,
      mode: s.mode,
      phaseText: s.paused
        ? "Simulasi dijeda"
        : s.mode === "out"
        ? "Simulasi KELUAR rumah (menuju jalan)"
        : s.mode === "in"
        ? "Simulasi MASUK rumah"
        : s.mode === "tour"
        ? `Simulasi masuk & jelajah semua ruangan (putaran ke-${s.cycleCount + 1})`
        : `Loop keluar–masuk otomatis (putaran ke-${s.cycleCount + 1})`,
      locationText: curNode ? curNode.label : "Rumah",
      progress: pct,
      cycleCount: s.cycleCount,
    };
    this.callbacks.onSimUpdate(this.lastSimStatus);
  }

  private tickSimulation(dt: number) {
    // Update posisi daun pintu setiap frame (mendekati target)
    this.doorEntries.forEach((d) => {
      const diff = d.targetOpenDeg - d.openDeg;
      if (Math.abs(diff) > 0.05) {
        const step = Math.sign(diff) * Math.min(Math.abs(diff), dt * 170);
        d.openDeg += step;
      } else {
        d.openDeg = d.targetOpenDeg;
      }
      const angleDeg = d.spec.baseAngleDeg + d.spec.swingSign * d.openDeg;
      d.group.rotation.z = angleDeg * (Math.PI / 180);
    });

    if (!this.sim || !this.sim.active) return;
    const s = this.sim;
    if (s.paused) {
      this.person.hipL.rotation.y = 0;
      this.person.hipR.rotation.y = 0;
      this.person.armL.rotation.y = 0;
      this.person.armR.rotation.y = 0;
      this.simEmitTimer += dt;
      if (this.simEmitTimer > 0.25) {
        this.simEmitTimer = 0;
        this.emitSimStatus();
      }
      return;
    }

    const speedMS = 1.25 * s.speed;
    let remaining = speedMS * dt;

    while (remaining > 0 && s.segIndex < s.route.length - 1) {
      const target = s.route[s.segIndex + 1];
      const tPos = new THREE.Vector3(target.x, target.y, target.z);
      const diff = new THREE.Vector3().subVectors(tPos, s.pos);
      const dist = diff.length();
      if (dist < 0.001) {
        s.doneBefore = 0;
        s.segIndex++;
        continue;
      }
      // Arah hadap avatar di bidang XY lokal (model orang menghadap +X lokal)
      const angle = Math.atan2(diff.y, diff.x);
      let curRot = this.person.group.rotation.z;
      let dAngle = angle - curRot;
      while (dAngle > Math.PI) dAngle -= Math.PI * 2;
      while (dAngle < -Math.PI) dAngle += Math.PI * 2;
      this.person.group.rotation.z = curRot + dAngle * Math.min(1, dt * 12);
      curRot = this.person.group.rotation.z;
      void curRot;

      if (dist <= remaining) {
        s.pos.copy(tPos);
        remaining -= dist;
        s.segIndex++;
      } else {
        diff.normalize();
        s.pos.addScaledVector(diff, remaining);
        remaining = 0;
      }
    }

    this.person.group.position.copy(s.pos);

    if (s.segIndex >= s.route.length - 1) {
      s.cycleCount++;
      if (s.mode === "loop" || s.mode === "tour") {
        // Titik akhir rute loop sama dengan titik awal (jalan depan) sehingga lanjut mulus tanpa lompat
        const p0 = s.route[0];
        s.pos.set(p0.x, p0.y, p0.z);
        s.segIndex = 0;
        s.doneBefore = 0;
      } else {
        s.active = false;
        this.person.hipL.rotation.y = 0;
        this.person.hipR.rotation.y = 0;
        this.person.armL.rotation.y = 0;
        this.person.armR.rotation.y = 0;
        this.doorEntries.forEach((d) => (d.targetOpenDeg = d.defaultTarget));
        this.emitSimStatus(true);
        return;
      }
    }

    // Animasi ayunan kaki & lengan berdasarkan jarak tempuh
    s.walkPhase += dt * speedMS * 6.5;
    const swing = Math.sin(s.walkPhase);
    this.person.hipL.rotation.y = swing * 0.55;
    this.person.hipR.rotation.y = -swing * 0.55;
    this.person.armL.rotation.y = -swing * 0.42;
    this.person.armR.rotation.y = swing * 0.42;

    // Pintu otomatis terbuka ketika orang mendekati (< 1,35 m) dan kembali menutup setelah lewat
    const px = s.pos.x;
    const py = s.pos.y;
    this.doorEntries.forEach((d) => {
      const dist = Math.hypot(px - d.spec.centerX, py - d.spec.centerY);
      if (dist < 1.4) {
        d.targetOpenDeg = 92;
      } else if (dist > 1.85) {
        d.targetOpenDeg = d.defaultTarget;
      }
    });

    // Kamera mode simulasi
    const pWorld = this.localToWorldVec(s.pos);
    if (s.camMode === "follow") {
      // Update lintasan jejak rute (jarak kumulatif antar posisi yang dilalui orang)
      if (this.trailDist.length === 0) {
        this.trailDist.push({ p: s.pos.clone(), d: 0 });
        this.trailAccum = 0;
      }
      const lastT = this.trailDist[this.trailDist.length - 1];
      const stepD = s.pos.distanceTo(lastT.p);
      if (stepD > 0.02) {
        this.trailAccum += stepD;
        this.trailDist.push({ p: s.pos.clone(), d: this.trailAccum });
        if (this.trailDist.length > 800) this.trailDist.shift();
      }

      // Ambil posisi kamera di titik jejak 2,4 m sebelum orang (selalu di jalur bebas tembok!)
      const wantD = Math.max(0, this.trailAccum - 2.4);
      let trailPt = this.trailDist[0].p.clone();
      for (let i = this.trailDist.length - 1; i >= 0; i--) {
        if (this.trailDist[i].d <= wantD) {
          const a = this.trailDist[i];
          const b = this.trailDist[Math.min(this.trailDist.length - 1, i + 1)];
          const span = Math.max(0.0001, b.d - a.d);
          const f = Math.max(0, Math.min(1, (wantD - a.d) / span));
          trailPt = a.p.clone().lerp(b.p, f);
          break;
        }
      }
      // Ketinggian mata kamera selalu relatif lantai jejak (< 2,0 m agar tidak menembus plafon 2,70 m)
      const camLocalTarget = new THREE.Vector3(
        trailPt.x,
        trailPt.y,
        Math.max(s.pos.z, trailPt.z) + 1.62
      );
      const camWTarget = this.localToWorldVec(camLocalTarget);
      const lookLocal = new THREE.Vector3(s.pos.x, s.pos.y, s.pos.z + 1.22);
      const lookW = this.localToWorldVec(lookLocal);

      this.camera.position.lerp(camWTarget, Math.min(1, dt * 9));
      this.controls.target.lerp(lookW, Math.min(1, dt * 12));
      this.camera.lookAt(this.controls.target);
    } else if (s.camMode === "firstPerson") {
      // Kamera di posisi mata orang, melihat ke arah hadap tubuh
      const rotZ = this.person.group.rotation.z;
      const dirLocal = new THREE.Vector3(Math.cos(rotZ), Math.sin(rotZ), 0);
      const eyeLocal = new THREE.Vector3(s.pos.x, s.pos.y, s.pos.z + 1.56);
      const eyeW = this.localToWorldVec(eyeLocal);
      const aheadLocal = eyeLocal.clone().addScaledVector(dirLocal, 2.0);
      aheadLocal.z -= 0.06; // pandangan sedikit agak ke bawah melihat lantai & ruangan
      const targetW = this.localToWorldVec(aheadLocal);
      this.camera.position.lerp(eyeW, Math.min(1, dt * 18));
      this.controls.target.lerp(targetW, Math.min(1, dt * 14));
      this.camera.lookAt(this.controls.target);
    }

    this.simEmitTimer += dt;
    if (this.simEmitTimer > 0.15) {
      this.simEmitTimer = 0;
      this.emitSimStatus();
    }
  }



  // ==========================================================================
  // Event mouse untuk memilih objek, menggeser (drag) objek di lantai, dan klik taruh aset
  // ==========================================================================

  private onPointerDownCapture = (e: PointerEvent) => {
    if (e.button !== 0) return;
    if (this.sim && this.sim.active && this.sim.camMode !== "free") return;
    if (this.placeModeActive) return; // saat mode taruh aset, biarkan orbit bebas

    const uid = this.pickPlacementUid(e.clientX, e.clientY);
    if (!uid) return;

    const p = this.placements.find((pl) => pl.uid === uid);
    if (!p) return;

    e.stopPropagation();
    this.controls.enabled = false;
    this.camTween = null;

    const worldFloorY = p.z; // y dunia Three.js setara tinggi lokal Z
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -worldFloorY);

    // Posisi awal pointer pada plane
    const startHit = this.intersectLocalXY(e.clientX, e.clientY, plane);

    this.dragState = {
      uid,
      startClientX: e.clientX,
      startClientY: e.clientY,
      moved: false,
      startX: p.x,
      startY: p.y,
      startZ: p.z,
      grabDX: startHit ? startHit.x - p.x : 0,
      grabDY: startHit ? startHit.y - p.y : 0,
      plane,
      lastEmit: 0,
    };
  };

  private onCanvasPointerDown = (e: PointerEvent) => {
    this.clickStart = { x: e.clientX, y: e.clientY };
  };

  private onWindowPointerMove = (e: PointerEvent) => {
    if (this.dragState) {
      const d = this.dragState;
      const dxPx = Math.abs(e.clientX - d.startClientX);
      const dyPx = Math.abs(e.clientY - d.startClientY);
      if (dxPx + dyPx > 5) d.moved = true;
      if (!d.moved) return;

      const hit = this.intersectLocalXY(e.clientX, e.clientY, d.plane);
      if (!hit) return;
      let nx = hit.x - d.grabDX;
      let ny = hit.y - d.grabDY;
      if (this.snapGrid) {
        nx = Math.round(nx * 10) / 10;
        ny = Math.round(ny * 10) / 10;
      }
      nx = Math.max(-10, Math.min(14, nx));
      ny = Math.max(-8, Math.min(12, ny));

      const w = this.placedWrappers.get(d.uid);
      if (w) {
        w.position.x = nx;
        w.position.y = ny;
      }
      const now = performance.now();
      if (now - d.lastEmit > 35) {
        d.lastEmit = now;
        this.callbacks.onMovePlacement(d.uid, nx, ny, d.startZ);
      }
    }
  };

  private onWindowPointerUp = (e: PointerEvent) => {
    if (this.dragState) {
      const d = this.dragState;
      this.dragState = null;
      this.controls.enabled = true;
      const w = this.placedWrappers.get(d.uid);
      if (!d.moved) {
        // Klik tanpa drag → pilih saja
        if (w) w.position.set(d.startX, d.startY, d.startZ);
        this.callbacks.onSelectPlacement(d.uid);
      } else {
        let nx = w ? w.position.x : d.startX;
        let ny = w ? w.position.y : d.startY;
        this.callbacks.onMovePlacement(d.uid, nx, ny, d.startZ);
        void nx;
        void ny;
      }
      return;
    }

    // Klik singkat pada canvas (tanpa menggeser kamera)
    if (this.clickStart) {
      const dist = Math.hypot(e.clientX - this.clickStart.x, e.clientY - this.clickStart.y);
      this.clickStart = null;
      if (dist < 6) {
        if (this.placeModeActive) {
          const pt = this.getFloorPoint(e.clientX, e.clientY);
          this.callbacks.onPlaceAssetAt(pt.x, pt.y, pt.z);
          return;
        }
        const uid = this.pickPlacementUid(e.clientX, e.clientY);
        if (uid) {
          this.callbacks.onSelectPlacement(uid);
        } else {
          this.callbacks.onSelectPlacement(null);
        }
      }
    }
  };

  private intersectLocalXY(clientX: number, clientY: number, plane: THREE.Plane): { x: number; y: number } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
      -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const hit = new THREE.Vector3();
    if (ray.ray.intersectPlane(plane, hit)) {
      return { x: hit.x, y: -hit.z };
    }
    return null;
  }

  private pickPlacementUid(clientX: number, clientY: number): string | null {
    if (!this.placementsGroup.visible) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
      -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const hits = ray.intersectObjects(this.placementsGroup.children, true);
    for (const h of hits) {
      let obj: THREE.Object3D | null = h.object;
      while (obj) {
        if (obj.userData && obj.userData.placementUid) {
          return obj.userData.placementUid as string;
        }
        obj = obj.parent;
      }
    }
    return null;
  }

  // ==========================================================================
  // Ekspor GLB
  // ==========================================================================

  async exportWholeScene(opts: { roof: boolean; site: boolean; neighbors: boolean; furniture: boolean }): Promise<Blob> {
    const objs: THREE.Object3D[] = [];
    this.doorsGroup.updateMatrixWorld(true);
    objs.push(this.structureGroup);
    if (opts.roof) {
      objs.push(this.roofGroup, this.ceilingGroup);
    }
    objs.push(this.doorsGroup);
    if (opts.site) objs.push(this.siteGroup);
    if (opts.neighbors) objs.push(this.envGroup);
    if (opts.furniture) objs.push(this.placementsGroup);
    return exportZUpObjectsToGlb(objs);
  }

  getCleanContentCloneForPlacement(uid: string): { obj: THREE.Group; w: number; d: number; h: number } | null {
    const w = this.placedWrappers.get(uid);
    const p = this.placements.find((pl) => pl.uid === uid);
    if (!w || !p) return null;
    const holder = new THREE.Group();
    // Clone konten model tanpa posisi/rotasi placement sehingga terpusat di alas
    w.children.forEach((child) => {
      holder.add(child.clone(true));
    });
    holder.position.set(0, 0, 0);
    holder.rotation.set(0, 0, 0);
    return { obj: holder, w: p.widthM, d: p.depthM, h: p.heightM };
  }

  async exportSinglePlacementGlb(uid: string): Promise<Blob> {
    const info = this.getCleanContentCloneForPlacement(uid);
    if (!info) throw new Error("Objek tidak ditemukan.");
    return exportZUpObjectsToGlb([info.obj]);
  }

  // ==========================================================================
  // Render loop
  // ==========================================================================

  private loop = () => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, this.clock.getDelta());

    // Tween kamera preset
    if (this.camTween) {
      const tw = this.camTween;
      tw.t += dt;
      const t = Math.min(1, tw.t / tw.dur);
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      this.camera.position.lerpVectors(tw.fromP, tw.toP, ease);
      this.controls.target.lerpVectors(tw.fromT, tw.toT, ease);
      if (t >= 1) this.camTween = null;
    }

    this.tickSimulation(dt);
    const simCamBusy =
      this.sim &&
      this.sim.active &&
      !this.sim.paused &&
      (this.sim.camMode === "firstPerson" || this.sim.camMode === "follow");
    if (!simCamBusy) {
      this.controls.update();
    }

    if (this.selectionBox) this.selectionBox.update();
    this.renderer.render(this.scene, this.camera);
  };

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();
    this.container.removeEventListener("pointerdown", this.onPointerDownCapture, true);
    this.renderer.domElement.removeEventListener("pointerdown", this.onCanvasPointerDown);
    window.removeEventListener("pointermove", this.onWindowPointerMove);
    window.removeEventListener("pointerup", this.onWindowPointerUp);
    this.controls.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
