// Dev tool: renders the demo designs' listing pictures from their real 3D models.
// Not part of the app bundle. With the dev server running, open any page and run
// in the browser console:
//   const m = await import("/src/dev/renderCovers.js"); await m.renderAll(designs, send)
// where designs come from /api/designs and send(name, blob) saves each picture.
import * as THREE from "three";
import { buildBuilding, buildWallKit, buildGantry, STORY_H } from "../components/buildingModel";

const W = 1200;
const H = 750;

const COLORS = {
  wallA: 0xc4bcae, wallB: 0xb2a999, inner: 0xe2dccf, roof: 0x3d3f42, glass: 0x27343f,
  door: 0x6b4a33, accent: 0xffc500, black: 0x15171a, solar: 0x24508a, soil: 0x5b4636,
  plant: 0x5d8a45, water: 0x8fb3c9,
};

const rand = (seed) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

function skyTexture(top, bottom) {
  const c = document.createElement("canvas");
  c.width = 4;
  c.height = 256;
  const g = c.getContext("2d");
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, top);
  grad.addColorStop(1, bottom);
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Simple site: lawn, a paved pad, a path to the front and a few trees round the edge
function site(w, d, seed, mats) {
  const g = new THREE.Group();
  const lawn = new THREE.Mesh(new THREE.CircleGeometry(140, 64), new THREE.MeshStandardMaterial({ color: 0xa9b483, roughness: 1 }));
  lawn.rotation.x = -Math.PI / 2;
  lawn.receiveShadow = true;
  g.add(lawn);
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(w + 3, d + 3), new THREE.MeshStandardMaterial({ color: 0xd9d2c3, roughness: 1 }));
  pad.rotation.x = -Math.PI / 2;
  pad.position.y = 0.01;
  pad.receiveShadow = true;
  g.add(pad);
  const path = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 14), pad.material);
  path.rotation.x = -Math.PI / 2;
  path.position.set(0, 0.012, d / 2 + 8);
  path.receiveShadow = true;
  g.add(path);

  const r = rand(seed);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b5442 });
  const leafMats = [0x5d8a45, 0x6f9650, 0x4e7a3c].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, flatShading: true }));
  const R = Math.max(w, d) / 2 + 5;
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI * 0.97 + (i / 8) * Math.PI * 0.9 + (r() - 0.5) * 0.2; // behind and to the sides, never in front
    const dist = R + r() * 10;
    const x = Math.cos(a) * dist;
    const z = Math.sin(a) * dist;
    const s = 0.75 + r() * 0.5;
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * s, 0.18 * s, 2 * s, 8), trunkMat);
    trunk.position.y = s;
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.4 * s, 1), leafMats[i % 3]);
    crown.position.y = 2.6 * s;
    crown.scale.y = 1.2;
    tree.add(trunk, crown);
    tree.position.set(x, 0, z);
    tree.traverse((o) => o.isMesh && (o.castShadow = true));
    g.add(tree);
  }
  // Low shrubs beside the front, on buildings wide enough to take them
  for (const sx of w >= 9 ? [-1, 1] : []) {
    for (let k = 0; k < 3; k++) {
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45 + r() * 0.2, 1), leafMats[(k + 1) % 3]);
      b.position.set(sx * (1.6 + k * 0.9), 0.35, d / 2 + 2.2 + r() * 0.4);
      b.castShadow = true;
      g.add(b);
    }
  }
  return g;
}

function renderOne(design, { printing }) {
  const isWall = design.category === "infrastructure";
  const s = design.specs || {};
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = skyTexture(printing ? "#c9d3da" : "#9fc2df", printing ? "#efe9df" : "#eef2ef");
  scene.fog = new THREE.Fog(printing ? 0xefe9df : 0xeef2ef, 60, 160);
  scene.add(new THREE.HemisphereLight(0xdfeaf5, 0x9a8f78, 1.3));
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.6);
  sun.position.set(-18, 30, 22);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 120 });
  scene.add(sun);

  const mats = {};
  for (const [k, c] of Object.entries(COLORS)) {
    mats[k] = new THREE.MeshStandardMaterial({ color: c, roughness: k === "glass" ? 0.15 : 0.9, metalness: k === "glass" ? 0.4 : 0 });
  }
  mats.roof.side = THREE.DoubleSide;

  const winCount = isWall ? 0 : Math.max(1, (s.bedrooms || 0) * 2 + 2);
  const doorCount = isWall ? 0 : 1 + ((s.stories || 1) > 1 ? 1 : 0);
  const opts = { addOns: [], windows: winCount, doors: doorCount };
  const fullHeight = isWall ? 1.5 : Math.max(1, s.stories || 1) * STORY_H;
  const sliceY = printing ? fullHeight * (isWall ? 0.6 : 0.45) : Infinity;
  const built = isWall ? buildWallKit(opts, mats, sliceY) : buildBuilding(design, opts, mats, sliceY);
  built.group.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  const framed = new THREE.Group();
  framed.add(built.group);
  if (printing) framed.add(buildGantry(built.w, built.d, built.height, built.top, sliceY, mats));
  scene.add(framed);
  const seed = [...(design.title || "x")].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7) >>> 0;
  scene.add(site(built.w || 6, built.d || 2, seed, mats));

  // Frame the model: three-quarter view from the front, closer and higher for the print shot
  const box = new THREE.Box3().setFromObject(framed);
  const size = box.getSize(new THREE.Vector3());
  const centre = box.getCenter(new THREE.Vector3());
  const span = Math.max(size.x, size.z, size.y * (printing ? 1.1 : 1.6), 6);
  const camera = new THREE.PerspectiveCamera(printing ? 34 : 30, W / H, 0.1, 400);
  const dist = span * (printing ? 2.05 : 2.0) * (isWall ? 0.7 : 1);
  const az = printing ? 0.4 : 0.62;
  const el = printing ? 0.55 : 0.2;
  camera.position.set(centre.x + Math.sin(az) * Math.cos(el) * dist, centre.y + Math.sin(el) * dist, centre.z + Math.cos(az) * Math.cos(el) * dist);
  camera.lookAt(centre.x, centre.y * (printing ? 0.6 : 0.75), centre.z);

  renderer.render(scene, camera);
  return new Promise((resolve) =>
    renderer.domElement.toBlob(
      (blob) => {
        renderer.dispose();
        scene.traverse((o) => o.geometry && o.geometry.dispose());
        resolve(blob);
      },
      "image/jpeg",
      0.88
    )
  );
}

const slugOf = (title) => title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

// Renders a finished view (…-1.jpg) and a mid-print view (…-2.jpg) of each design
export async function renderAll(designs, send) {
  const done = [];
  for (const d of designs) {
    const slug = slugOf(d.title);
    for (const [n, printing] of [[1, false], [2, true]]) {
      const blob = await renderOne(d, { printing });
      await send(`seed-${slug}-${n}.jpg`, blob);
      done.push(`seed-${slug}-${n}.jpg`);
    }
  }
  return done;
}

// Renders one picture to a data URL, for previewing in the console
export async function preview(design, printing = false) {
  const blob = await renderOne(design, { printing });
  return URL.createObjectURL(blob);
}

// The home page hero: one design part-printed under the gantry, on a clear
// background so it sits on the page's own colours. Saved as public/hero-print.png.
export function renderHero(design, width = 1400, height = 1000) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(width, height);
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8070, 1.5));
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.6);
  sun.position.set(-16, 28, 18);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 100 });
  scene.add(sun);

  const mats = {};
  for (const [k, c] of Object.entries(COLORS)) mats[k] = new THREE.MeshStandardMaterial({ color: c, roughness: k === "glass" ? 0.15 : 0.9 });
  mats.roof.side = THREE.DoubleSide;
  const s = design.specs || {};
  const opts = { addOns: [], windows: Math.max(1, (s.bedrooms || 0) * 2 + 2), doors: 1 + ((s.stories || 1) > 1 ? 1 : 0) };
  const sliceY = Math.max(1, s.stories || 1) * STORY_H * 0.62;
  const built = buildBuilding(design, opts, mats, sliceY);
  const framed = new THREE.Group();
  framed.add(built.group, buildGantry(built.w, built.d, built.height, built.top, sliceY, mats));
  framed.traverse((o) => o.isMesh && ((o.castShadow = true), (o.receiveShadow = true)));
  scene.add(framed);

  // Concrete slab under the build, and a floor that only shows shadows
  const slab = new THREE.Mesh(new THREE.BoxGeometry(built.w + 4, 0.3, built.d + 4), new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 1 }));
  slab.position.y = -0.15;
  slab.receiveShadow = true;
  scene.add(slab);
  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ opacity: 0.3 }));
  catcher.rotation.x = -Math.PI / 2;
  catcher.position.y = -0.29;
  catcher.receiveShadow = true;
  scene.add(catcher);

  const box = new THREE.Box3().setFromObject(framed);
  const size = box.getSize(new THREE.Vector3());
  const centre = box.getCenter(new THREE.Vector3());
  const span = Math.max(size.x, size.z, size.y);
  const camera = new THREE.PerspectiveCamera(30, width / height, 0.1, 400);
  const dist = span * 2.05;
  const az = 0.55;
  const el = 0.42;
  camera.position.set(centre.x + Math.sin(az) * Math.cos(el) * dist, centre.y + Math.sin(el) * dist, centre.z + Math.cos(az) * Math.cos(el) * dist);
  camera.lookAt(centre.x, centre.y * 0.7, centre.z);
  renderer.render(scene, camera);
  return new Promise((resolve) => renderer.domElement.toBlob((b) => (renderer.dispose(), resolve(b)), "image/png"));
}
