import * as THREE from "three";
import { resolveForm } from "../lib/buildingForms";

// Massing models built from a design's specs and its plan/roof form:
// printed walls in layers, openings placed along the real outline, floors,
// interior walls, a roof that fits the plan, add-ons and design details.

export const SQFT_TO_M2 = 0.092903;
export const STORY_H = 3;
export const LAYERS_PER_STORY = 12;
export const LAYER_H = STORY_H / LAYERS_PER_STORY;
export const WALL_T = 0.35;
// Clear balcony railing, shared by every model
const RAIL_GLASS = new THREE.MeshStandardMaterial({ color: 0xcfe0ea, transparent: true, opacity: 0.35, roughness: 0.1 });

// ---------- small helpers ----------

export const box = (w, h, d, mat, x, y, z) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
};

const spread = (n, span) => (n <= 0 ? [] : Array.from({ length: n }, (_, i) => -span / 2 + ((i + 0.5) * span) / n));

const signedArea = (pts) => {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    a += x1 * y2 - x2 * y1;
  }
  return a / 2;
};
const ccw = (pts) => (signedArea(pts) < 0 ? pts.slice().reverse() : pts);

const dedupe = (vs) => {
  const out = [];
  for (const v of vs) {
    const p = [v.x ?? v[0], v.y ?? v[1]];
    const last = out[out.length - 1];
    if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) > 1e-4) out.push(p);
  }
  const [f, l] = [out[0], out[out.length - 1]];
  if (out.length > 2 && Math.hypot(f[0] - l[0], f[1] - l[1]) < 1e-4) out.pop();
  return out;
};

const inPoly = (x, y, pts) => {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};

// Rounded rectangle; radii are [front-left, front-right, back-right, back-left].
// Drawing coordinates: x across, y front (-) to back (+); world z = -y.
const rrect = (w, d, radii, cx = 0, cy = 0) => {
  const x = cx - w / 2;
  const y = cy - d / 2;
  const [a, b, c, e] = radii.map((r) => Math.max(0.02, Math.min(r, w / 2 - 0.01, d / 2 - 0.01)));
  const p = new THREE.Path();
  p.moveTo(x + a, y);
  p.lineTo(x + w - b, y);
  p.quadraticCurveTo(x + w, y, x + w, y + b);
  p.lineTo(x + w, y + d - c);
  p.quadraticCurveTo(x + w, y + d, x + w - c, y + d);
  p.lineTo(x + e, y + d);
  p.quadraticCurveTo(x, y + d, x, y + d - e);
  p.lineTo(x, y + a);
  p.quadraticCurveTo(x, y, x + a, y);
  return dedupe(p.getPoints(14));
};

// Move every edge of a right-angled polygon inwards by t
const insetOrtho = (pts, t) =>
  pts.map((p, i) => {
    const a = pts[(i - 1 + pts.length) % pts.length];
    const b = pts[(i + 1) % pts.length];
    const e1 = [p[0] - a[0], p[1] - a[1]];
    const e2 = [b[0] - p[0], b[1] - p[1]];
    const l1 = Math.hypot(...e1);
    const l2 = Math.hypot(...e2);
    return [p[0] + t * (-e1[1] / l1 - e2[1] / l2), p[1] + t * (e1[0] / l1 + e2[0] / l2)];
  });

// ---------- footprints ----------

const PLAN_SHAPE = {
  rounded: { aspect: 1.6 },
  box: { aspect: 1.5 },
  long: { aspect: 2.6 },
  twin: { aspect: 1.9 },
  wave: { aspect: 1.7 },
  arc: { aspect: 1.25 },
  lshape: { aspect: 1.25 },
  courtyard: { aspect: 1.15 },
  corner: { aspect: 1.4 },
  round: { aspect: 1.05 },
  hex: { aspect: 1 / Math.cos(Math.PI / 6) },
};

// The outline of a plan, moved inwards by t (negative t grows it).
// Returns the outer loop and any courtyard holes (holes grow by t).
function outline(plan, w, d, t) {
  const W = w - 2 * t;
  const D = d - 2 * t;
  const small = 0.15 - t;
  switch (plan) {
    case "rounded": {
      const r = Math.min(w, d) * 0.28 - t;
      return { outer: rrect(W, D, [r, r, r, r]), holes: [] };
    }
    case "corner": {
      const R = Math.min(w, d) * 0.5 - t;
      return { outer: rrect(W, D, [small, R, small, small]), holes: [] };
    }
    case "courtyard": {
      const cw = w * 0.42 + 2 * t;
      const cd = d * 0.42 + 2 * t;
      const cr = 0.6 + t;
      return { outer: rrect(W, D, [0.3 - t, 0.3 - t, 0.3 - t, 0.3 - t]), holes: [rrect(cw, cd, [cr, cr, cr, cr], 0, d * 0.04)] };
    }
    case "round": {
      const pts = [];
      for (let i = 0; i < 72; i++) {
        const a = -Math.PI / 2 + (i / 72) * Math.PI * 2;
        pts.push([(W / 2) * Math.cos(a), (D / 2) * Math.sin(a)]);
      }
      return { outer: pts, holes: [] };
    }
    case "hex": {
      const apothem = d / 2 - t;
      const R = apothem / Math.cos(Math.PI / 6);
      const pts = [];
      for (let i = 0; i < 6; i++) pts.push([R * Math.cos((i * Math.PI) / 3), R * Math.sin((i * Math.PI) / 3)]);
      return { outer: ccw(pts), holes: [] };
    }
    case "wave": {
      const amp = Math.min(1.0, d * 0.12);
      const pts = [];
      for (let i = 0; i <= 40; i++) {
        const u = i / 40;
        pts.push([-W / 2 + u * W, -D / 2 + (amp * (1 - Math.cos(Math.PI * 2 * 1.5 * u))) / 2]);
      }
      pts.push([W / 2, D / 2], [-W / 2, D / 2]);
      return { outer: pts, holes: [] };
    }
    case "arc": {
      const bulge = Math.min(w * 0.5, d * 0.45);
      const y0 = -d / 2 + bulge;
      const pts = [];
      for (let i = 0; i <= 40; i++) {
        const a = Math.PI + (i / 40) * Math.PI;
        pts.push([(W / 2) * Math.cos(a), y0 + (bulge - t) * Math.sin(a)]);
      }
      pts.push([W / 2, D / 2], [-W / 2, D / 2]);
      return { outer: pts, holes: [] };
    }
    case "lshape": {
      const nw = w * 0.45;
      const nd = d * 0.42;
      const base = [
        [-w / 2, -d / 2],
        [w / 2 - nw, -d / 2],
        [w / 2 - nw, -d / 2 + nd],
        [w / 2, -d / 2 + nd],
        [w / 2, d / 2],
        [-w / 2, d / 2],
      ];
      return { outer: insetOrtho(base, t), holes: [] };
    }
    default: {
      // box, long, twin
      return { outer: rrect(W, D, [small, small, small, small]), holes: [] };
    }
  }
}

// Width and depth that give the plan its floor area
function planSize(plan, areaM2) {
  const { aspect } = PLAN_SHAPE[plan] || PLAN_SHAPE.box;
  let k = Math.sqrt(areaM2);
  for (let i = 0; i < 4; i++) {
    const w = k * Math.sqrt(aspect);
    const d = k / Math.sqrt(aspect);
    const o = outline(plan, w, d, 0);
    const a = Math.abs(signedArea(o.outer)) - o.holes.reduce((s, h) => s + Math.abs(signedArea(h)), 0);
    k *= Math.sqrt(areaM2 / a);
  }
  return { w: k * Math.sqrt(aspect), d: k / Math.sqrt(aspect) };
}

// Evenly spaced points round a loop, with each point's curvature
function resample(pts, step = 0.1) {
  const n = pts.length;
  const cum = [0];
  for (let i = 0; i < n; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % n];
    cum.push(cum[i] + Math.hypot(x2 - x1, y2 - y1));
  }
  const L = cum[n];
  const N = Math.max(24, Math.round(L / step));
  const out = [];
  let seg = 0;
  for (let k = 0; k < N; k++) {
    const s = (k * L) / N;
    while (cum[seg + 1] < s) seg++;
    const [x1, y1] = pts[seg];
    const [x2, y2] = pts[(seg + 1) % n];
    const u = (s - cum[seg]) / (cum[seg + 1] - cum[seg] || 1);
    out.push([x1 + (x2 - x1) * u, y1 + (y2 - y1) * u]);
  }
  const ds = L / N;
  // Turn over a 0.4 m span, so a curve drawn from many short facets still reads as smooth
  const m = Math.max(1, Math.round(0.2 / (L / N)));
  const curv = out.map((p, k) => {
    const a = out[(k - m + N) % N];
    const b = out[(k + m) % N];
    const t1 = Math.atan2(p[1] - a[1], p[0] - a[0]);
    const t2 = Math.atan2(b[1] - p[1], b[0] - p[0]);
    let da = t2 - t1;
    while (da > Math.PI) da -= 2 * Math.PI;
    while (da < -Math.PI) da += 2 * Math.PI;
    return Math.abs(da) / (m * ds);
  });
  return { pts: out, N, L, ds, curv };
}

// Position and turn of a wall opening at loop point k
function frameAt(loop, k) {
  const { pts, N } = loop;
  const p = pts[k];
  const a = pts[(k - 1 + N) % N];
  const b = pts[(k + 1) % N];
  let tx = b[0] - a[0];
  let ty = b[1] - a[1];
  const l = Math.hypot(tx, ty) || 1;
  tx /= l;
  ty /= l;
  const nx = -ty; // inward normal (loops are counter-clockwise)
  const ny = tx;
  return {
    k,
    x: p[0] + (nx * WALL_T) / 2,
    z: -(p[1] + (ny * WALL_T) / 2),
    rot: Math.atan2(ty, tx),
    out: [-nx, ny], // outward direction in world x/z
    p,
  };
}

const placeOn = (mesh, f, dist = 0) => {
  mesh.position.x = f.x + f.out[0] * dist;
  mesh.position.z = f.z + f.out[1] * dist;
  mesh.rotation.y = f.rot;
  return mesh;
};

const shapeOf = (outer, holes = []) => {
  const s = new THREE.Shape(outer.map(([x, y]) => new THREE.Vector2(x, y)));
  holes.forEach((h) => s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y)))));
  return s;
};

const flat = (shapes, h) => {
  const g = new THREE.ExtrudeGeometry(shapes, { depth: h, bevelEnabled: false, curveSegments: 8 });
  g.rotateX(-Math.PI / 2);
  return g;
};

// Stacked print layers with alternating tone, so the layering reads at a glance
export const layeredWalls = (geo, layers, y0, mats, sliceY, group) => {
  for (let i = 0; i < layers; i++) {
    const y = y0 + i * LAYER_H;
    if (y >= sliceY) break;
    const m = new THREE.Mesh(geo, i % 2 ? mats.wallB : mats.wallA);
    m.position.y = y;
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  }
};

// Wall layers above the eaves where a sloped roof needs them (gable ends,
// the high side of a single-slope roof, vault ends)
function fillWalls(loop, under, H, mats, sliceY, group) {
  const { pts, N } = loop;
  const inner = pts.map((p, k) => {
    const f = frameAt(loop, k);
    return [p[0] - f.out[0] * WALL_T, p[1] + f.out[1] * WALL_T];
  });
  for (let j = 0; ; j++) {
    const y = H + j * LAYER_H;
    if (y >= sliceY) break;
    const on = pts.map((p) => under(p[0], p[1]) - y > LAYER_H * 0.6);
    if (!on.some(Boolean)) break;
    // Runs of points that need wall at this layer, wrapping round the loop
    const start = on.findIndex((v, k) => v && !on[(k - 1 + N) % N]);
    if (start < 0) continue;
    for (let c = 0, k = start; c < N; ) {
      if (!on[k]) {
        k = (k + 1) % N;
        c++;
        continue;
      }
      const run = [];
      while (on[k] && run.length < N) {
        run.push(k);
        k = (k + 1) % N;
        c++;
      }
      if (run.length < 2) continue;
      const poly = run.map((i) => pts[i]).concat(run.slice().reverse().map((i) => inner[i]));
      const m = new THREE.Mesh(flat([shapeOf(ccw(poly))], LAYER_H * 0.9), j % 2 ? mats.wallB : mats.wallA);
      m.position.y = y;
      m.castShadow = true;
      group.add(m);
    }
  }
}

// ---------- the building ----------

export function buildBuilding(design, opts, mats, sliceY) {
  const s = design.specs || {};
  const { plan, roof } = resolveForm(design);
  const stories = Math.max(1, s.stories || 1);
  const areaM2 = Math.max(12, ((s.areaSqFt || 200) / stories) * SQFT_TO_M2);
  const { w, d } = planSize(plan, areaM2);
  const H = stories * STORY_H;
  const group = new THREE.Group();
  const kiosk = design.category === "commercial" && (s.areaSqFt || 0) < 400;

  const o0 = outline(plan, w, d, 0);
  const oT = outline(plan, w, d, WALL_T);

  // Walls: outer ring plus the ring round any courtyard
  const ringShapes = [shapeOf(o0.outer, [oT.outer])].concat(o0.holes.map((h, i) => shapeOf(oT.holes[i], [h])));
  const ringGeo = flat(ringShapes, LAYER_H * 0.9);
  layeredWalls(ringGeo, stories * LAYERS_PER_STORY, 0, mats, sliceY, group);

  // Base slab and upper floors
  const base = new THREE.Mesh(flat([shapeOf(outline(plan, w, d, -0.3).outer)], 0.15), mats.inner);
  base.position.y = -0.15;
  base.receiveShadow = true;
  group.add(base);
  for (let st = 1; st < stories; st++) {
    if (st * STORY_H >= sliceY) break;
    const f = new THREE.Mesh(flat([shapeOf(oT.outer, oT.holes)], 0.2), mats.inner);
    f.position.y = st * STORY_H - 0.2;
    group.add(f);
  }

  // Interior walls, clipped to the plan and each with a doorway
  const rooms = Math.max(1, design.category === "residential" || design.category === "adu" ? (s.bedrooms || 0) + 1 : kiosk ? 1 : 2);
  const inW = w - 2 * WALL_T;
  const xs = spread(rooms, inW).slice(0, -1).map((x) => x + inW / rooms / 2);
  if (plan === "twin") {
    for (let i = xs.length - 1; i >= 0; i--) if (Math.abs(xs[i]) < 0.8) xs.splice(i, 1);
  }
  const inside = (x, y) => inPoly(x, y, oT.outer) && !oT.holes.some((h) => inPoly(x, y, h));
  const runsAt = (x) => {
    const runs = [];
    let a = null;
    for (let y = -d / 2; y <= d / 2 + 0.05; y += 0.1) {
      if (inside(x, y)) {
        if (a === null) a = y;
      } else if (a !== null) {
        runs.push([a, y - 0.1]);
        a = null;
      }
    }
    if (a !== null) runs.push([a, d / 2]);
    return runs.filter(([p, q]) => q - p > 0.8);
  };
  for (let st = 0; st < stories; st++) {
    const top = Math.min((st + 1) * STORY_H, sliceY) - st * STORY_H;
    if (top <= 0) continue;
    const yMid = st * STORY_H + top / 2;
    xs.forEach((x, i) => {
      runsAt(x).forEach(([p, q]) => {
        const gap = p + (q - p) * (i % 2 ? 0.7 : 0.3);
        for (const [a, b] of [[p, gap - 0.45], [gap + 0.45, q]]) {
          if (b - a > 0.3) group.add(box(0.15, top, b - a, mats.inner, x, yMid, -(a + b) / 2));
        }
      });
    });
    if (plan === "twin") runsAt(0).forEach(([p, q]) => group.add(box(0.25, top, q - p, mats.wallB, 0, yMid, -(p + q) / 2)));
  }

  // ----- openings, placed along the outline -----
  const loop = resample(o0.outer, 0.1);
  const { pts, N, ds, curv } = loop;
  const sharp = curv.map((c) => c > 0.6);
  const clear = (k, half) => {
    const m = Math.ceil(half / ds);
    for (let j = -m; j <= m; j++) if (sharp[(k + j + N) % N]) return false;
    return true;
  };
  const arcDist = (a, b) => {
    const dk = Math.abs(a - b);
    return Math.min(dk, N - dk) * ds;
  };
  const nearestClear = (k0, half, ok = () => true) => {
    for (let r = 0; r < N / 2; r++) {
      for (const k of [(k0 + r) % N, (k0 - r + N) % N]) if (clear(k, half) && ok(k)) return k;
    }
    return -1;
  };
  const extreme = (score) => pts.reduce((best, p, k) => (score(p) < score(pts[best]) ? k : best), 0);
  const frontK = extreme((p) => p[1] + Math.abs(p[0]) * 0.02);
  const backK = extreme((p) => -p[1] + Math.abs(p[0]) * 0.02);

  const doors = [];
  const used = [];
  if (plan === "twin") {
    for (const sx of [-1, 1]) doors.push(nearestClear(extreme((p) => p[1] * 4 + Math.abs(p[0] - (sx * w) / 4)), 0.7));
  } else {
    doors.push(nearestClear(kiosk ? backK : frontK, 0.7));
    if ((opts.doors || 1) > 1 && !kiosk) doors.push(nearestClear(backK, 0.7));
    if (plan === "long") {
      doors.push(nearestClear(extreme((p) => -p[0]), 0.7), nearestClear(extreme((p) => p[0]), 0.7));
    }
  }
  const doorFrames = doors.filter((k) => k >= 0).map((k) => frameAt(loop, k));
  doorFrames.forEach((f) => {
    used.push(f.k);
    if (sliceY > 0) group.add(placeOn(box(1.0, Math.min(2.1, sliceY), WALL_T + 0.08, mats.door, 0, Math.min(2.1, sliceY) / 2, 0), f));
  });

  // Glazed curve on curved-corner plans (shop-front glass)
  if (plan === "corner") {
    let last = -Infinity;
    for (let k = 0; k < N; k++) {
      const c = curv[k];
      if (c > 0.08 && c < 0.6 && k * ds - last >= 0.95 && used.every((u) => arcDist(u, k) > 1.2)) {
        last = k * ds;
        used.push(k);
        const h = Math.min(2.4, sliceY - 0.3);
        if (h > 0) group.add(placeOn(box(0.92, h, WALL_T + 0.1, mats.glass, 0, 0.3 + h / 2, 0), frameAt(loop, k)));
      }
    }
  }

  // Kiosk: a wide service window with a counter and awning on the front
  if (kiosk) {
    const f = frameAt(loop, frontK);
    used.push(frontK);
    if (sliceY > 0.9) group.add(placeOn(box(1.8, Math.min(1.1, sliceY - 0.9), WALL_T + 0.1, mats.glass, 0, 0.9 + Math.min(1.1, sliceY - 0.9) / 2, 0), f));
    if (sliceY > 0.9) group.add(placeOn(box(1.9, 0.08, 0.5, mats.inner, 0, 0.9, 0), f, 0.35));
  }

  // Windows, spread round the outline away from corners, doors and each other
  const perStory = Math.ceil((opts.windows || 0) / stories);
  const winW = plan === "round" || plan === "hex" ? 0.9 : 1.3;
  const s0 = doorFrames.length ? doorFrames[0].k : frontK;
  for (let st = 0; st < stories; st++) {
    const winY = st * STORY_H + 1.6;
    if (winY + 0.5 > sliceY) break;
    const taken = st === 0 ? used.slice() : plan === "twin" ? doorFrames.map((f) => f.k) : [];
    for (let i = 0; i < perStory; i++) {
      const target = Math.round(s0 + ((i + 1) * N) / (perStory + 1)) % N;
      const k = nearestClear(target, winW / 2 + 0.15, (kk) => taken.every((u) => arcDist(u, kk) >= (st === 0 ? 1.6 : plan === "twin" ? 2.4 : 1.5)) && arcDist(kk, target) < N * ds / (perStory + 1) / 2);
      if (k < 0) continue;
      taken.push(k);
      group.add(placeOn(box(winW, 1.0, WALL_T + 0.06, mats.glass, 0, winY, 0), frameAt(loop, k)));
    }
  }

  // Twin units: a balcony and glass door per unit on each upper floor
  if (plan === "twin") {
    for (let st = 1; st < stories; st++) {
      const y = st * STORY_H;
      if (y >= sliceY) break;
      doorFrames.slice(0, 2).forEach((f) => {
        group.add(placeOn(box(1.0, Math.min(2.1, sliceY - y), WALL_T + 0.08, mats.glass, 0, y + Math.min(2.1, sliceY - y) / 2, 0), f));
        group.add(placeOn(box(2.8, 0.15, 1.3, mats.inner, 0, y + 0.05, 0), f, 0.75));
        if (sliceY > y + 1) {
          group.add(placeOn(box(2.8, 0.85, 0.04, RAIL_GLASS, 0, y + 0.55, 0), f, 1.38));
          group.add(placeOn(box(2.8, 0.06, 0.08, mats.inner, 0, y + 1.0, 0), f, 1.38));
        }
      });
    }
  }

  // Awning over the entrance of larger shops
  if (design.category === "commercial" && !kiosk && doorFrames[0] && sliceY >= H) {
    group.add(placeOn(box(2.6, 0.1, 1.2, mats.black, 0, 2.55, 0), doorFrames[0], 0.7));
  }

  // ----- roof -----
  const whole = sliceY >= H;
  let rise = 0;
  let under = () => H;
  if (roof === "shed") {
    rise = Math.max(0.9, d * 0.13);
    under = (x, y) => H + (rise * (y + d / 2)) / d;
  } else if (roof === "gable") {
    rise = Math.max(1.6, d * 0.3);
    under = (x, y) => H + rise * Math.max(0, 1 - Math.abs(y) / (d / 2));
  } else if (roof === "vault") {
    rise = d * 0.45;
    under = (x, y) => H + rise * Math.sqrt(Math.max(0, 1 - (y / (d / 2)) ** 2));
  } else if (roof === "dome") {
    rise = Math.min(w, d) * 0.38;
  }
  if (["shed", "gable", "vault"].includes(roof)) fillWalls(loop, under, H, mats, sliceY, group);
  if (roof === "parapet") {
    const g = new THREE.Group();
    layeredWalls(ringGeo, 3, H, mats, sliceY, g);
    group.add(g);
  }

  let roofTop = (x, y) => H + 0.25;
  if (whole) {
    const r = new THREE.Group();
    if (roof === "flat" || roof === "canopy" || roof === "parapet") {
      const t = roof === "canopy" ? -1.1 : roof === "parapet" ? WALL_T / 2 : -0.3;
      const o = outline(plan, w, d, t);
      const slab = new THREE.Mesh(flat([shapeOf(o.outer, o.holes)], roof === "canopy" ? 0.18 : 0.25), roof === "canopy" ? mats.black : mats.roof);
      slab.position.y = roof === "canopy" ? H + 0.05 : H;
      r.add(slab);
      if (roof === "canopy") {
        // Yellow fascia band round the canopy edge
        const band = outline(plan, w, d, -1.05);
        const edge = new THREE.Mesh(flat([shapeOf(outline(plan, w, d, -1.12).outer, [band.outer])], 0.3), mats.accent);
        edge.position.y = H - 0.05;
        r.add(edge);
      }
    } else if (roof === "shed") {
      const o = outline(plan, w, d, -0.3);
      const slab = new THREE.Mesh(flat([shapeOf(o.outer)], 0.2), mats.roof);
      slab.rotation.x = Math.atan(rise / d);
      slab.position.y = H + rise / 2 + 0.02;
      r.add(slab);
      roofTop = (x, y) => under(x, y) + 0.2;
    } else if (roof === "gable") {
      const half = d / 2 + 0.4;
      const ang = Math.atan(rise / (d / 2));
      const len = half / Math.cos(ang);
      for (const side of [1, -1]) {
        const p = box(w + 0.5, 0.18, len, mats.roof, 0, H + rise - (half / 2) * Math.tan(ang) + 0.1, (side * half) / 2);
        p.rotation.x = side * ang;
        r.add(p);
      }
      roofTop = (x, y) => under(x, y) + 0.2;
    } else if (roof === "vault") {
      const R = d / 2 + 0.25;
      const g = new THREE.CylinderGeometry(R, R, w + 0.4, 40, 1, true, 0, Math.PI);
      g.rotateZ(Math.PI / 2);
      const v = new THREE.Mesh(g, mats.roof);
      v.scale.set(1, (rise + 0.15) / R, 1);
      v.position.y = H;
      v.castShadow = true;
      r.add(v);
      roofTop = (x, y) => under(x, y) + 0.2;
    } else if (roof === "dome") {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), mats.roof);
      dome.scale.set(w / 2 + 0.12, rise, d / 2 + 0.12);
      dome.position.y = H - 0.02;
      dome.castShadow = true;
      r.add(dome);
      roofTop = (x, y) => H + rise * Math.sqrt(Math.max(0, 1 - (x / (w / 2)) ** 2 - (y / (d / 2)) ** 2)) + 0.08;
    }
    r.traverse((m) => {
      m.castShadow = true;
    });
    group.add(r);
  }

  // Courtyard tree
  if (plan === "courtyard") {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 2.4, 10), mats.door);
    trunk.position.set(0, 1.2, -d * 0.04);
    const crown = new THREE.Mesh(new THREE.SphereGeometry(1.4, 16, 12), mats.plant);
    crown.position.set(0, 3.0, -d * 0.04);
    crown.castShadow = true;
    group.add(trunk, crown);
  }

  // ----- add-ons -----
  const add = new Set(opts.addOns || []);
  const front = doorFrames[0] || frameAt(loop, frontK);
  if (add.has("solar") && whole) {
    // Panels on the front half of the roof, following its slope
    const cols = Math.max(2, Math.floor((w * 0.7) / 1.1));
    for (let row = 0; row < 2; row++) {
      for (let c = 0; c < cols; c++) {
        const x = -((cols - 1) * 1.1) / 2 + c * 1.1;
        const startY = { shed: -d * 0.25, gable: -d * 0.36, vault: -d * 0.36, dome: -d * 0.2 }[roof] ?? -d / 4 - 0.4;
        const y = startY + row * 1.8;
        if (!inside(x, y) || ((roof === "gable" || roof === "vault") && y > -0.5)) continue;
        // Height rises with drawing y (towards the back); tilt the panel to match
        const slope = (roofTop(x, y + 0.1) - roofTop(x, y - 0.1)) / 0.2;
        const p = box(1.0, 0.05, 1.6, mats.solar, x, roofTop(x, y) + 0.12, -y);
        p.rotation.x = Math.abs(slope) > 0.02 ? Math.atan(slope) : 0.35;
        group.add(p);
      }
    }
  }
  if (add.has("porch")) {
    const pw = Math.min(w * 0.55, 6);
    const p = new THREE.Group();
    p.add(box(pw, 0.2, 2.4, mats.inner, 0, 0.1, 1.2));
    for (const x of [-pw / 2 + 0.2, pw / 2 - 0.2]) p.add(box(0.25, 2.6, 0.25, mats.wallB, x, 1.4, 2.2));
    p.add(box(pw + 0.3, 0.15, 2.7, mats.roof, 0, 2.75, 1.25));
    p.position.set(front.x + front.out[0] * (WALL_T / 2), 0, front.z + front.out[1] * (WALL_T / 2));
    p.rotation.y = front.rot;
    group.add(p);
  }
  if (add.has("garage")) {
    const gw = 3.6;
    const gd = 6.2;
    const g = new THREE.Group();
    const go = outline("box", gw, gd, 0);
    const gi = outline("box", gw, gd, WALL_T);
    layeredWalls(flat([shapeOf(go.outer, [gi.outer])], LAYER_H * 0.9), 10, 0, mats, sliceY, g);
    if (sliceY >= 2.5) {
      const gr = new THREE.Mesh(flat([shapeOf(outline("box", gw, gd, -0.15).outer)], 0.2), mats.roof);
      gr.position.y = 2.5;
      g.add(gr);
    }
    g.add(box(2.6, Math.min(2.1, Math.max(0.01, sliceY)), 0.1, mats.door, 0, Math.min(2.1, Math.max(0.01, sliceY)) / 2, gd / 2 + 0.01));
    g.position.set(w / 2 + gw / 2 + 0.25, 0, d / 2 - gd / 2);
    group.add(g);
  }
  if (add.has("rainwater")) {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 2, 28), mats.water);
    tank.position.set(-w / 2 - 1.4, 1, 0);
    tank.castShadow = true;
    group.add(tank);
  }

  return { group, size: Math.max(w, d) + (add.has("garage") ? 4 : 0), height: H, top: H + rise, w, d, plan, roof };
}

// ---------- infrastructure: curved boundary walls with planters ----------

export function buildWallKit(opts, mats, sliceY) {
  const group = new THREE.Group();
  const segments = 4 + ((opts.addOns || []).includes("segments") ? 3 : 0);
  const segLen = 3;
  const wallH = 1.5;
  const layers = Math.round(wallH / LAYER_H);
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const x = (i / 24) * segLen;
    pts.push([x, Math.sin((i / 24) * Math.PI * 2) * 0.35]);
  }
  const shape = new THREE.Shape();
  pts.forEach(([x, y], i) => (i ? shape.lineTo(x, y + 0.15) : shape.moveTo(x, y + 0.15)));
  [...pts].reverse().forEach(([x, y]) => shape.lineTo(x, y - 0.15));
  const geo = flat([shape], LAYER_H * 0.9);

  const total = segments * (segLen + 0.1);
  for (let sgi = 0; sgi < segments; sgi++) {
    const seg = new THREE.Group();
    layeredWalls(geo, layers, 0, mats, sliceY, seg);
    seg.position.x = -total / 2 + sgi * (segLen + 0.1);
    if (sliceY >= 0.6) {
      seg.add(box(1.2, 0.6, 0.8, mats.wallB, segLen / 2, 0.3, -0.75));
      seg.add(box(1.0, 0.1, 0.6, mats.soil, segLen / 2, 0.62, -0.75));
      const bush = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 10), mats.plant);
      bush.position.set(segLen / 2, 0.95, -0.75);
      seg.add(bush);
    }
    group.add(seg);
  }
  if ((opts.addOns || []).includes("rainwater")) {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 2, 28), mats.water);
    tank.position.set(-total / 2 - 1.5, 1, -1);
    group.add(tank);
  }
  return { group, size: total, height: wallH, top: wallH, w: total, d: 2 };
}

// ---------- the printer's gantry, with its head at the current slice ----------

export function buildGantry(w, d, height, top, sliceY, mats) {
  const g = new THREE.Group();
  const gw = w + 2;
  const gd = d + 2;
  const beam = Math.max(height, top) + 1.5;
  for (const x of [-gw / 2, gw / 2]) for (const z of [-gd / 2, gd / 2]) g.add(box(0.3, beam, 0.3, mats.accent, x, beam / 2, z));
  for (const x of [-gw / 2, gw / 2]) g.add(box(0.3, 0.3, gd, mats.accent, x, beam, 0));
  const headY = Math.min(sliceY, height) + 0.6;
  g.add(box(gw, 0.3, 0.3, mats.accent, 0, headY + 0.6, gd * 0.15));
  g.add(box(0.6, 0.5, 0.6, mats.black, w * 0.15, headY + 0.3, gd * 0.15));
  g.add(box(0.12, 0.5, 0.12, mats.black, w * 0.15, headY - 0.1, gd * 0.15));
  return g;
}
