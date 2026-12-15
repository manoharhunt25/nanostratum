import { useEffect, useMemo, useRef, useState } from "react";
import {
  Box,
  Button,
  HStack,
  Slider,
  SliderFilledTrack,
  SliderThumb,
  SliderTrack,
  Switch,
  Text,
  FormControl,
  FormLabel,
} from "@chakra-ui/react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

// A massing model generated from a design's listed specs: printed walls in
// layers, openings, floors, roof, optional add-ons and the printer gantry.
// It shows size and layout, not the architect's exact geometry.

const SQFT_TO_M2 = 0.092903;
const STORY_H = 3;
const LAYERS_PER_STORY = 12;
const LAYER_H = STORY_H / LAYERS_PER_STORY;
const WALL_T = 0.35;

const COLORS = {
  wallA: 0xb9b2a6,
  wallB: 0xa79f92,
  inner: 0xd8d2c8,
  roof: 0x4a4a4a,
  glass: 0x2e3a44,
  door: 0x5a4332,
  ground: 0xe3dccf,
  accent: 0xffc500,
  black: 0x111111,
  solar: 0x2f6db5,
  soil: 0x5b4636,
  plant: 0x4f7d3a,
  water: 0x8fb3c9,
};

const roundedRect = (w, d, r, target = new THREE.Shape()) => {
  const x = -w / 2;
  const y = -d / 2;
  r = Math.max(0.05, Math.min(r, w / 2 - 0.01, d / 2 - 0.01));
  target.moveTo(x + r, y);
  target.lineTo(x + w - r, y);
  target.quadraticCurveTo(x + w, y, x + w, y + r);
  target.lineTo(x + w, y + d - r);
  target.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
  target.lineTo(x + r, y + d);
  target.quadraticCurveTo(x, y + d, x, y + d - r);
  target.lineTo(x, y + r);
  target.quadraticCurveTo(x, y, x + r, y);
  return target;
};

// A ring of wall (outer outline minus the inside), one print layer thick.
// Shapes are drawn in x/y and stood up so +y in the drawing faces -z.
const ringGeometry = (w, d, r, t, h) => {
  const shape = roundedRect(w, d, r);
  shape.holes.push(roundedRect(w - 2 * t, d - 2 * t, Math.max(0.05, r - t), new THREE.Path()));
  const g = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 10 });
  g.rotateX(-Math.PI / 2);
  return g;
};

const slabGeometry = (w, d, r, h) => {
  const g = new THREE.ExtrudeGeometry(roundedRect(w, d, r), { depth: h, bevelEnabled: false, curveSegments: 10 });
  g.rotateX(-Math.PI / 2);
  return g;
};

// Stacked print layers with alternating tone, so the layering reads at a glance
const layeredWalls = (geo, layers, y0, mats, sliceY, group) => {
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

const box = (w, h, d, mat, x, y, z) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
};

// Evenly spaced positions across a span, keeping clear of rounded corners
const spread = (n, span) => (n <= 0 ? [] : Array.from({ length: n }, (_, i) => -span / 2 + ((i + 0.5) * span) / n));

function buildBuilding(design, opts, mats, sliceY) {
  const s = design.specs || {};
  const stories = Math.max(1, s.stories || 1);
  const area = Math.max(15, ((s.areaSqFt || 200) / stories) * SQFT_TO_M2);
  const w = Math.sqrt(area * 1.6);
  const d = area / w;
  const r = Math.min(w, d) * 0.28;
  const group = new THREE.Group();
  const height = stories * STORY_H;

  // Walls
  const ring = ringGeometry(w, d, r, WALL_T, LAYER_H * 0.9);
  layeredWalls(ring, stories * LAYERS_PER_STORY, 0, mats, sliceY, group);

  // Floor slab and upper floors
  const base = new THREE.Mesh(slabGeometry(w + 0.6, d + 0.6, r + 0.3, 0.15), mats.inner);
  base.position.y = -0.15;
  base.receiveShadow = true;
  group.add(base);
  for (let st = 1; st < stories; st++) {
    if (st * STORY_H < sliceY) {
      const f = new THREE.Mesh(slabGeometry(w - 2 * WALL_T, d - 2 * WALL_T, r - WALL_T, 0.2), mats.inner);
      f.position.y = st * STORY_H - 0.2;
      group.add(f);
    }
  }

  // Interior walls, visible when the model is sliced
  const rooms = Math.max(1, design.category === "residential" || design.category === "adu" ? (s.bedrooms || 0) + 1 : 2);
  const inW = w - 2 * WALL_T;
  for (let st = 0; st < stories; st++) {
    const top = Math.min((st + 1) * STORY_H, sliceY) - st * STORY_H;
    if (top <= 0) continue;
    spread(rooms, inW).slice(0, -1).forEach((x, i) => {
      const px = x + inW / rooms / 2;
      const len = (d - 2 * WALL_T) * (i % 2 ? 0.65 : 1);
      group.add(box(0.15, top, len, mats.inner, px, st * STORY_H + top / 2, -(d - 2 * WALL_T - len) / 2));
    });
  }

  // Openings: door in the middle of the front, windows spread front and back
  const front = d / 2;
  const span = w - 2 * r;
  const doors = Math.max(1, opts.doors || 1);
  const perStory = Math.ceil((opts.windows || 0) / stories);
  for (let st = 0; st < stories; st++) {
    const winY = st * STORY_H + 1.6;
    const frontCount = Math.ceil(perStory / 2);
    const backCount = perStory - frontCount;
    const slots = st === 0 ? spread(frontCount + 1, span) : spread(frontCount, span);
    const doorIndex = st === 0 ? Math.floor(slots.length / 2) : -1;
    slots.forEach((x, i) => {
      if (i === doorIndex) {
        if (sliceY > 0) group.add(box(1.0, Math.min(2.1, sliceY), WALL_T + 0.08, mats.door, x, Math.min(2.1, sliceY) / 2, front - WALL_T / 2));
      } else if (winY + 0.5 <= sliceY) {
        group.add(box(1.3, 1.0, WALL_T + 0.06, mats.glass, x, winY, front - WALL_T / 2));
      }
    });
    spread(backCount, span).forEach((x) => {
      if (winY + 0.5 <= sliceY) group.add(box(1.3, 1.0, WALL_T + 0.06, mats.glass, x, winY, -front + WALL_T / 2));
    });
  }
  // A second door on the back for larger plans
  if (doors > 1 && sliceY > 0) group.add(box(1.0, Math.min(2.1, sliceY), WALL_T + 0.08, mats.door, 0, Math.min(2.1, sliceY) / 2, -front + WALL_T / 2));

  // Roof, only when the model is shown whole
  const whole = sliceY >= height;
  if (whole) {
    const roof = new THREE.Mesh(slabGeometry(w + 0.3, d + 0.3, r + 0.15, 0.25), mats.roof);
    roof.position.y = height;
    roof.castShadow = true;
    group.add(roof);
  }

  // Add-ons
  const add = new Set(opts.addOns || []);
  if (add.has("solar") && whole) {
    const cols = Math.max(2, Math.floor((w - 1.5) / 1.1));
    for (let row = 0; row < 2; row++) {
      for (let c = 0; c < cols; c++) {
        const p = box(1.0, 0.05, 1.6, mats.solar, -((cols - 1) * 1.1) / 2 + c * 1.1, height + 0.55, -d / 4 + row * 1.9 - 0.4);
        p.rotation.x = -0.35;
        group.add(p);
      }
    }
  }
  if (add.has("porch")) {
    const pw = Math.min(w * 0.55, 6);
    group.add(box(pw, 0.2, 2.4, mats.inner, 0, 0.1, front + 1.2));
    for (const x of [-pw / 2 + 0.2, pw / 2 - 0.2]) group.add(box(0.25, 2.6, 0.25, mats.wallB, x, 1.4, front + 2.2));
    group.add(box(pw + 0.3, 0.15, 2.7, mats.roof, 0, 2.75, front + 1.25));
  }
  if (add.has("garage")) {
    const gw = 3.6;
    const gd = 6.2;
    const g = new THREE.Group();
    layeredWalls(ringGeometry(gw, gd, 0.6, WALL_T, LAYER_H * 0.9), 10, 0, mats, sliceY, g);
    if (sliceY >= 2.5) {
      const roof = new THREE.Mesh(slabGeometry(gw + 0.2, gd + 0.2, 0.7, 0.2), mats.roof);
      roof.position.y = 2.5;
      g.add(roof);
    }
    g.add(box(2.6, Math.min(2.1, sliceY), 0.1, mats.door, 0, Math.min(2.1, sliceY) / 2, gd / 2 + 0.01));
    g.position.set(w / 2 + gw / 2 - 0.2, 0, d / 2 - gd / 2);
    group.add(g);
  }
  if (add.has("rainwater")) {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 2, 28), mats.water);
    tank.position.set(-w / 2 - 1.4, 1, 0);
    tank.castShadow = true;
    group.add(tank);
  }

  return { group, size: Math.max(w, d) + (add.has("garage") ? 4 : 0), height, w, d };
}

// Curved boundary-wall segments with planters, for infrastructure kits
function buildWallKit(opts, mats, sliceY) {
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
  const geo = new THREE.ExtrudeGeometry(shape, { depth: LAYER_H * 0.9, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);

  const total = segments * (segLen + 0.1);
  for (let sgi = 0; sgi < segments; sgi++) {
    const seg = new THREE.Group();
    layeredWalls(geo, layers, 0, mats, sliceY, seg);
    seg.position.x = -total / 2 + sgi * (segLen + 0.1);
    // Planter behind each segment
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
  return { group, size: total, height: wallH, w: total, d: 2 };
}

// The printer's gantry, with its print head at the current slice height
function buildGantry(w, d, height, sliceY, mats) {
  const g = new THREE.Group();
  const gw = w + 2;
  const gd = d + 2;
  const top = height + 1.5;
  for (const x of [-gw / 2, gw / 2]) for (const z of [-gd / 2, gd / 2]) g.add(box(0.3, top, 0.3, mats.accent, x, top / 2, z));
  for (const x of [-gw / 2, gw / 2]) g.add(box(0.3, 0.3, gd, mats.accent, x, top, 0));
  const headY = Math.min(sliceY, height) + 0.6;
  g.add(box(gw, 0.3, 0.3, mats.accent, 0, headY + 0.6, gd * 0.15));
  g.add(box(0.6, 0.5, 0.6, mats.black, w * 0.15, headY + 0.3, gd * 0.15));
  g.add(box(0.12, 0.5, 0.12, mats.black, w * 0.15, headY - 0.1, gd * 0.15));
  return g;
}

const disposeTree = (obj) => {
  const geos = new Set();
  obj.traverse((o) => o.geometry && geos.add(o.geometry));
  geos.forEach((g) => g.dispose());
};

export default function ModelViewer({ design, addOns = [], windows, doors, height = "420px" }) {
  const mountRef = useRef(null);
  const ctx = useRef(null);
  const [failed, setFailed] = useState(false);
  const [slice, setSlice] = useState(100);
  const [showPrinter, setShowPrinter] = useState(true);
  const [spin, setSpin] = useState(false);
  const [viewKey, setViewKey] = useState(0);

  const isWall = design.category === "infrastructure";
  const s = design.specs || {};
  const winCount = windows ?? (isWall ? 0 : Math.max(1, (s.bedrooms || 0) * 2 + 2));
  const doorCount = doors ?? (isWall ? 0 : 1 + ((s.stories || 1) > 1 ? 1 : 0));
  const addKey = useMemo(() => [...addOns].sort().join(","), [addOns]);

  // Renderer, camera, lights and controls: created once
  useEffect(() => {
    const mount = mountRef.current;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    } catch {
      setFailed(true);
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.appendChild(renderer.domElement);
    renderer.domElement.style.display = "block";
    renderer.domElement.style.touchAction = "none";

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf4f1ea);
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 500);
    scene.add(new THREE.HemisphereLight(0xffffff, 0xcfc6b5, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 1.8);
    sun.position.set(18, 30, 14);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    scene.add(sun);

    const ground = new THREE.Mesh(new THREE.CircleGeometry(80, 64), new THREE.MeshStandardMaterial({ color: COLORS.ground }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.16;
    ground.receiveShadow = true;
    scene.add(ground);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;

    const mats = {
      wallA: new THREE.MeshStandardMaterial({ color: COLORS.wallA, roughness: 0.95 }),
      wallB: new THREE.MeshStandardMaterial({ color: COLORS.wallB, roughness: 0.95 }),
      inner: new THREE.MeshStandardMaterial({ color: COLORS.inner, roughness: 0.9 }),
      roof: new THREE.MeshStandardMaterial({ color: COLORS.roof, roughness: 0.8 }),
      glass: new THREE.MeshStandardMaterial({ color: COLORS.glass, roughness: 0.2, metalness: 0.3 }),
      door: new THREE.MeshStandardMaterial({ color: COLORS.door, roughness: 0.7 }),
      accent: new THREE.MeshStandardMaterial({ color: COLORS.accent, roughness: 0.5, metalness: 0.2 }),
      black: new THREE.MeshStandardMaterial({ color: COLORS.black, roughness: 0.6 }),
      solar: new THREE.MeshStandardMaterial({ color: COLORS.solar, roughness: 0.3, metalness: 0.5 }),
      soil: new THREE.MeshStandardMaterial({ color: COLORS.soil }),
      plant: new THREE.MeshStandardMaterial({ color: COLORS.plant }),
      water: new THREE.MeshStandardMaterial({ color: COLORS.water, roughness: 0.4 }),
    };

    const resize = () => {
      const { clientWidth: cw, clientHeight: ch } = mount;
      if (!cw || !ch) return;
      renderer.setSize(cw, ch, false);
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      camera.aspect = cw / ch;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(mount);
    resize();

    let frame;
    const loop = () => {
      controls.update();
      renderer.render(scene, camera);
      frame = requestAnimationFrame(loop);
    };
    loop();

    ctx.current = { scene, camera, controls, mats, model: null, fitted: null };
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      controls.dispose();
      if (ctx.current.model) disposeTree(ctx.current.model);
      ground.geometry.dispose();
      Object.values(mats).forEach((m) => m.dispose());
      renderer.dispose();
      renderer.domElement.remove();
      ctx.current = null;
    };
  }, []);

  // The model itself: rebuilt when the design, options or slice change
  useEffect(() => {
    const c = ctx.current;
    if (!c) return;
    if (c.model) {
      c.scene.remove(c.model);
      disposeTree(c.model);
    }
    const opts = { addOns: addKey ? addKey.split(",") : [], windows: winCount, doors: doorCount };
    const fullHeight = isWall ? 1.5 : Math.max(1, s.stories || 1) * STORY_H;
    // At 100% add a margin so the roof and top layer are included
    const sliceY = slice >= 100 ? Infinity : (slice / 100) * fullHeight;
    const built = isWall ? buildWallKit(opts, c.mats, sliceY) : buildBuilding(design, opts, c.mats, sliceY);
    const model = new THREE.Group();
    model.add(built.group);
    if (showPrinter) model.add(buildGantry(built.w, built.d, built.height, sliceY, c.mats));
    c.scene.add(model);
    c.model = model;

    // Frame the camera once per design and size
    const key = `${design._id}:${Math.round(built.size)}:${viewKey}`;
    if (c.fitted !== key) {
      const dist = Math.max(10, built.size * 1.7);
      c.camera.position.set(dist * 0.75, dist * 0.6, dist);
      c.controls.target.set(0, built.height / 3, 0);
      c.controls.minDistance = Math.max(3, built.size * 0.4);
      c.controls.maxDistance = built.size * 5 + 20;
      c.controls.update();
      c.fitted = key;
    }
  }, [design, addKey, winCount, doorCount, slice, showPrinter, isWall, viewKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (ctx.current) {
      ctx.current.controls.autoRotate = spin;
      ctx.current.controls.autoRotateSpeed = 1.2;
    }
  }, [spin]);

  const resetView = () => {
    setSlice(100);
    setViewKey((k) => k + 1);
  };

  if (failed)
    return (
      <Box h={height} bg="ink.50" borderRadius="lg" display="flex" alignItems="center" justifyContent="center" p={6} textAlign="center">
        <Text color="ink.600">This browser can't show 3D graphics (WebGL is off or unsupported).</Text>
      </Box>
    );

  return (
    <Box>
      <Box
        ref={mountRef}
        h={height}
        borderRadius="lg"
        overflow="hidden"
        borderWidth="1px"
        borderColor="ink.100"
        bg="#f4f1ea"
        cursor="grab"
        role="img"
        aria-label={`3D model of ${design.title}. Drag to rotate, scroll or pinch to zoom.`}
      />
      <HStack spacing={4} mt={3} flexWrap="wrap" align="center">
        <FormControl display="flex" alignItems="center" flex="1" minW="220px">
          <FormLabel htmlFor="slice" mb={0} fontSize="sm" fontWeight="700" whiteSpace="nowrap">
            Print progress
          </FormLabel>
          <Slider id="slice" aria-label="Print progress" value={slice} min={0} max={100} step={1} onChange={setSlice} focusThumbOnChange={false}>
            <SliderTrack bg="ink.100">
              <SliderFilledTrack bg="brand.500" />
            </SliderTrack>
            <SliderThumb boxSize={5} borderWidth="2px" borderColor="black" />
          </Slider>
          <Text fontSize="sm" minW="48px" textAlign="right" ml={2} flexShrink={0}>{Math.round(slice)}%</Text>
        </FormControl>
        <FormControl display="flex" alignItems="center" w="auto">
          <FormLabel htmlFor="printer" mb={0} fontSize="sm">Printer</FormLabel>
          <Switch id="printer" isChecked={showPrinter} onChange={(e) => setShowPrinter(e.target.checked)} colorScheme="brand" />
        </FormControl>
        <FormControl display="flex" alignItems="center" w="auto">
          <FormLabel htmlFor="spin" mb={0} fontSize="sm">Rotate</FormLabel>
          <Switch id="spin" isChecked={spin} onChange={(e) => setSpin(e.target.checked)} colorScheme="brand" />
        </FormControl>
        <Button size="sm" variant="outline" onClick={resetView}>Reset view</Button>
      </HStack>
      <Text fontSize="xs" color="ink.500" mt={2}>
        Drag to rotate, scroll or pinch to zoom, right-drag to pan. A massing model generated from the listed specs, not the architect's exact drawings.
      </Text>
    </Box>
  );
}
