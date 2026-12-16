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

import { buildBuilding, buildWallKit, buildGantry, STORY_H } from "./buildingModel";
import { resolveForm, planLabel, roofLabel } from "../lib/buildingForms";

// The 3D viewer: scene, camera and controls, plus the model from buildingModel.js.
// It shows size, shape and layout, not the architect's exact geometry.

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
  const form = isWall ? null : resolveForm(design);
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
      roof: new THREE.MeshStandardMaterial({ color: COLORS.roof, roughness: 0.8, side: THREE.DoubleSide }),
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
    if (showPrinter) model.add(buildGantry(built.w, built.d, built.height, built.top, sliceY, c.mats));
    c.scene.add(model);
    c.model = model;

    // Frame the camera once per design and size
    const key = `${design._id}:${Math.round(built.size)}:${viewKey}`;
    if (c.fitted !== key) {
      const dist = Math.max(10, built.size * 1.7);
      c.camera.position.set(dist * 0.75, dist * 0.6, dist);
      c.controls.target.set(0, built.top / 3, 0);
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
        {form ? `${planLabel(form.plan)} plan, ${roofLabel(form.roof).toLowerCase()} roof. ` : ""}Drag to rotate, scroll or pinch to zoom, right-drag to pan. A massing model generated from the listed specs, not the architect's exact drawings.
      </Text>
    </Box>
  );
}
