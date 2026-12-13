import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, Droplets, Plus, RotateCcw, Sun } from 'lucide-react';
import type { Plant } from '../types';
import { formatShortDate, getRelativeDueLabel, getReminderStatus, toLocalDateString } from '../utils/dates';
import { StatusLabel } from './StatusLabel';

// Pre-allocated scratch math helpers outside animation loop (Zero GC)
const _scratchVec3 = new THREE.Vector3();
const _scratchTarget = new THREE.Vector3();
const _scratchCamGoal = new THREE.Vector3();

type CameraPreset = 'overview' | 'focus' | 'top';
type LightMood = 'morning' | 'daylight' | 'golden';

interface ThreeGardenViewProps {
  plants: Plant[];
  onWaterPlant: (plantId: string) => Promise<void>;
  onAddPlant: () => void;
  onSelectPlantDetail: (plant: Plant) => void;
}

function createProceduralTexture(
  kind: 'terracotta' | 'soil' | 'wood' | 'stone'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  if (kind === 'terracotta') {
    ctx.fillStyle = '#B86B4B';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1600; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      ctx.fillStyle =
        i % 2 === 0 ? 'rgba(255,220,200,0.09)' : 'rgba(70,35,20,0.11)';
      ctx.fillRect(x, y, 2 + Math.random() * 2, 1.5);
    }
  } else if (kind === 'soil') {
    ctx.fillStyle = '#36271D';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2400; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      ctx.fillStyle =
        i % 5 === 0
          ? 'rgba(215,205,190,0.28)' // perlite flecks
          : i % 2 === 0
            ? 'rgba(20,12,8,0.35)'
            : 'rgba(84,62,44,0.25)';
      ctx.beginPath();
      ctx.arc(x, y, 1 + Math.random() * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'wood') {
    ctx.fillStyle = '#D7C5AA';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 3) {
      const wave = Math.sin(y * 0.08) * 10;
      ctx.fillStyle = y % 6 === 0 ? 'rgba(130,98,66,0.14)' : 'rgba(250,240,225,0.1)';
      ctx.fillRect(0, y + (wave % 2), 256, 2);
    }
  } else {
    ctx.fillStyle = '#E8EFE9';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1400; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      ctx.fillStyle =
        i % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(140,165,148,0.12)';
      ctx.fillRect(x, y, 3, 3);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 10, 64, 64, 62);
  grad.addColorStop(0, 'rgba(16, 36, 24, 0.55)');
  grad.addColorStop(0.55, 'rgba(16, 36, 24, 0.22)');
  grad.addColorStop(1, 'rgba(16, 36, 24, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildCompositePlantModel(
  plant: Plant,
  textures: {
    terracotta: THREE.CanvasTexture;
    soil: THREE.CanvasTexture;
    shadow: THREE.CanvasTexture;
  },
  isOverdue: boolean
): THREE.Group {
  const group = new THREE.Group();
  group.name = plant.id;
  group.userData.plantId = plant.id;

  const potColor =
    plant.category === 'Flowering plants'
      ? 0x7a9e87
      : plant.category === 'Succulents'
        ? 0xedeae2
        : 0xc47452;

  // 1. Drainage Saucer (LatheGeometry) - sits flush at y = 0
  const saucerProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.42, 0),
    new THREE.Vector2(0.48, 0.06),
    new THREE.Vector2(0.45, 0.08),
    new THREE.Vector2(0.38, 0.03),
    new THREE.Vector2(0, 0.03),
  ];
  const saucerGeo = new THREE.LatheGeometry(saucerProfile, 32);
  const potMat = new THREE.MeshStandardMaterial({
    color: potColor,
    map: plant.category === 'Herbs' || plant.category === 'Indoor plants' ? textures.terracotta : null,
    roughness: 0.78,
    metalness: 0.04,
  });
  const saucerMesh = new THREE.Mesh(saucerGeo, potMat);
  saucerMesh.castShadow = true;
  saucerMesh.receiveShadow = true;
  saucerMesh.userData.plantId = plant.id;
  group.add(saucerMesh);

  // 2. Tapered Planter Body (LatheGeometry)
  const potProfile = [
    new THREE.Vector2(0.01, 0.03),
    new THREE.Vector2(0.32, 0.03),
    new THREE.Vector2(0.44, 0.62),
    new THREE.Vector2(0.48, 0.66),
    new THREE.Vector2(0.48, 0.74),
    new THREE.Vector2(0.42, 0.74),
    new THREE.Vector2(0.40, 0.62),
    new THREE.Vector2(0.01, 0.60),
  ];
  const potGeo = new THREE.LatheGeometry(potProfile, 36);
  const potMesh = new THREE.Mesh(potGeo, potMat);
  potMesh.castShadow = true;
  potMesh.receiveShadow = true;
  potMesh.userData.plantId = plant.id;
  group.add(potMesh);

  // 3. Soil Disc (procedural grit texture, high roughness)
  const soilGeo = new THREE.CylinderGeometry(0.41, 0.39, 0.08, 28);
  const soilMat = new THREE.MeshStandardMaterial({
    map: textures.soil,
    roughness: 0.94,
    metalness: 0.0,
  });
  const soilMesh = new THREE.Mesh(soilGeo, soilMat);
  soilMesh.position.y = 0.63;
  soilMesh.receiveShadow = true;
  soilMesh.userData.plantId = plant.id;
  group.add(soilMesh);

  // 4. Brushed Brass Plant Nameplate Stake (metallic contrast >= 0.5 roughness diff)
  const stakeMat = new THREE.MeshStandardMaterial({
    color: 0xd4b46a,
    metalness: 0.85,
    roughness: 0.22,
  });
  const stakePin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.008, 0.28, 12),
    stakeMat
  );
  stakePin.position.set(0.24, 0.74, 0.18);
  stakePin.rotation.z = -0.15;
  group.add(stakePin);

  const plaque = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.08, 0.015),
    stakeMat
  );
  plaque.position.set(0.26, 0.87, 0.18);
  plaque.rotation.set(-0.35, -0.3, -0.1);
  group.add(plaque);

  // 5. Soft Radial Contact Shadow Plane directly at y = 0.004
  const shadowGeo = new THREE.PlaneGeometry(1.35, 1.35);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.shadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.45,
  });
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.004;
  group.add(shadowPlane);

  // 6. Botanical Foliage Assembly (3-10 distinct procedural parts per plant type)
  const leafColor = isOverdue ? 0x6c8a47 : 0x2d6a4f;
  const leafAccent = isOverdue ? 0x869e54 : 0x52b788;

  const leafMat = new THREE.MeshStandardMaterial({
    color: leafColor,
    roughness: 0.36,
    metalness: 0.02,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: leafAccent,
    roughness: 0.42,
    metalness: 0.02,
  });

  const nameLower = plant.name.toLowerCase();

  if (plant.category === 'Succulents' || nameLower.includes('aloe')) {
    // Succulent / Aloe rosette with beveled ExtrudeGeometry fleshy blades
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-0.07, 0);
    bladeShape.quadraticCurveTo(-0.055, 0.35, 0, 0.68);
    bladeShape.quadraticCurveTo(0.055, 0.35, 0.07, 0);
    bladeShape.closePath();

    const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.04,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.014,
      bevelSegments: 3,
    });
    bladeGeo.translate(0, 0, -0.02);

    const bladeCount = 10;
    for (let i = 0; i < bladeCount; i++) {
      const angle = i * 2.39996; // Golden angle
      const ring = i / bladeCount;
      const blade = new THREE.Mesh(bladeGeo, i % 2 === 0 ? leafMat : accentMat);
      blade.position.set(Math.cos(angle) * 0.04, 0.65, Math.sin(angle) * 0.04);
      blade.rotation.y = -angle;
      blade.rotation.x = 0.22 + ring * 0.55;
      blade.scale.setScalar(0.68 + ring * 0.42);
      blade.castShadow = true;
      blade.userData.plantId = plant.id;
      group.add(blade);
    }
  } else if (nameLower.includes('snake')) {
    // Architectural upright Snake Plant blades
    const swordShape = new THREE.Shape();
    swordShape.moveTo(-0.065, 0);
    swordShape.quadraticCurveTo(-0.08, 0.55, 0, 1.05);
    swordShape.quadraticCurveTo(0.08, 0.55, 0.065, 0);
    swordShape.closePath();

    const swordGeo = new THREE.ExtrudeGeometry(swordShape, {
      depth: 0.016,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
    });

    const offsets = [
      [0, 0, 0.08, 0, 1.0],
      [-0.12, 0.06, 0.14, 0.4, 0.85],
      [0.13, -0.05, -0.12, -0.35, 0.92],
      [-0.08, -0.13, -0.15, 0.9, 0.78],
      [0.08, 0.14, 0.16, -0.8, 0.82],
      [0.18, 0.04, -0.18, 1.4, 0.7],
      [-0.18, -0.04, 0.18, -1.3, 0.72],
    ];
    offsets.forEach(([ox, oz, tilt, rotY, sc], idx) => {
      const blade = new THREE.Mesh(swordGeo, idx % 2 === 0 ? leafMat : accentMat);
      blade.position.set(ox, 0.64, oz);
      blade.rotation.set(tilt * 0.45, rotY, tilt * 0.35);
      blade.scale.set(1, sc, 1);
      blade.castShadow = true;
      blade.userData.plantId = plant.id;
      group.add(blade);
    });
  } else if (plant.category === 'Flowering plants' || nameLower.includes('rose') || nameLower.includes('lily')) {
    // Branching TubeGeometry stems + foliage + sculpted flower blooms
    const stemMat = new THREE.MeshStandardMaterial({
      color: 0x2a5c3d,
      roughness: 0.6,
      metalness: 0.02,
    });
    const petalColor = nameLower.includes('rose') ? 0xf2a7b8 : 0xfaf9f5;
    const petalMat = new THREE.MeshStandardMaterial({
      color: petalColor,
      roughness: 0.42,
      metalness: 0.0,
    });

    const leafShape = new THREE.Shape();
    leafShape.moveTo(0, 0);
    leafShape.quadraticCurveTo(-0.12, 0.14, 0, 0.32);
    leafShape.quadraticCurveTo(0.12, 0.14, 0, 0);
    const leafGeo = new THREE.ExtrudeGeometry(leafShape, {
      depth: 0.01,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.005,
      bevelSegments: 2,
    });

    const stemAngles = [0, 1.3, 2.5, 3.9, 5.1];
    stemAngles.forEach((ang, idx) => {
      const h = 0.55 + (idx % 3) * 0.16;
      const spread = 0.18 + (idx % 2) * 0.08;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.65, 0),
        new THREE.Vector3(Math.cos(ang) * spread * 0.5, 0.65 + h * 0.55, Math.sin(ang) * spread * 0.5),
        new THREE.Vector3(Math.cos(ang) * spread, 0.65 + h, Math.sin(ang) * spread),
      ]);
      const stem = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.016, 8, false), stemMat);
      stem.castShadow = true;
      stem.userData.plantId = plant.id;
      group.add(stem);

      // Foliage leaf along stem
      const leaf = new THREE.Mesh(leafGeo, leafMat);
      leaf.position.set(Math.cos(ang) * spread * 0.55, 0.65 + h * 0.45, Math.sin(ang) * spread * 0.55);
      leaf.rotation.set(0.65, -ang, 0.2);
      leaf.castShadow = true;
      leaf.userData.plantId = plant.id;
      group.add(leaf);

      // Bloom cluster on top
      const bloomGroup = new THREE.Group();
      bloomGroup.position.set(Math.cos(ang) * spread, 0.65 + h, Math.sin(ang) * spread);
      const center = new THREE.Mesh(
        new THREE.SphereGeometry(0.032, 12, 12),
        new THREE.MeshStandardMaterial({ color: 0xe9c46a, roughness: 0.65 })
      );
      bloomGroup.add(center);

      for (let p = 0; p < 5; p++) {
        const pa = (p / 5) * Math.PI * 2;
        const petal = new THREE.Mesh(
          new THREE.SphereGeometry(0.055, 12, 10),
          petalMat
        );
        petal.scale.set(1.1, 0.45, 0.85);
        petal.position.set(Math.cos(pa) * 0.055, 0.01, Math.sin(pa) * 0.055);
        petal.rotation.y = -pa;
        petal.rotation.z = 0.35;
        petal.userData.plantId = plant.id;
        bloomGroup.add(petal);
      }
      group.add(bloomGroup);
    });
  } else {
    // Trailing vines / bushy Herb / Indoor canopy using TubeGeometry + ExtrudeGeometry leaves
    const stemMat = new THREE.MeshStandardMaterial({
      color: 0x3b6e4c,
      roughness: 0.65,
    });
    const leafShape = new THREE.Shape();
    leafShape.moveTo(0, 0);
    leafShape.quadraticCurveTo(-0.1, 0.13, 0, 0.26);
    leafShape.quadraticCurveTo(0.1, 0.13, 0, 0);
    const leafGeo = new THREE.ExtrudeGeometry(leafShape, {
      depth: 0.01,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.005,
      bevelSegments: 2,
    });

    const branchCount = 7;
    for (let i = 0; i < branchCount; i++) {
      const ang = (i / branchCount) * Math.PI * 2;
      const archOut = i % 2 === 0 ? 0.56 : 0.34;
      const tipY = i % 2 === 0 ? 0.42 : 0.98;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.cos(ang) * 0.05, 0.65, Math.sin(ang) * 0.05),
        new THREE.Vector3(Math.cos(ang) * 0.25, 0.92, Math.sin(ang) * 0.25),
        new THREE.Vector3(Math.cos(ang) * archOut, tipY, Math.sin(ang) * archOut),
      ]);
      const vine = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 16, 0.015, 8, false),
        stemMat
      );
      vine.castShadow = true;
      vine.userData.plantId = plant.id;
      group.add(vine);

      for (let t = 0.35; t <= 1.0; t += 0.3) {
        const pt = curve.getPoint(t);
        const leaf = new THREE.Mesh(leafGeo, t > 0.7 ? accentMat : leafMat);
        leaf.position.copy(pt);
        leaf.rotation.set(0.55, -ang + t * 0.6, 0.25);
        leaf.scale.setScalar(0.85 - t * 0.2);
        leaf.castShadow = true;
        leaf.userData.plantId = plant.id;
        group.add(leaf);
      }
    }
  }

  return group;
}

export function ThreeGardenView({
  plants,
  onWaterPlant,
  onAddPlant,
  onSelectPlantDetail,
}: ThreeGardenViewProps) {
  const today = toLocalDateString();
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const [selectedPlantId, setSelectedPlantId] = useState<string>(plants[0]?.id || '');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('overview');
  const [lightMood, setLightMood] = useState<LightMood>('morning');
  const [controlsCollapsed, setControlsCollapsed] = useState(false);
  const [webglError, setWebglError] = useState('');
  const [watering, setWatering] = useState(false);

  // Refs so Three.js loop stays isolated from React re-renders
  const selectedIdRef = useRef(selectedPlantId);
  const presetRef = useRef(cameraPreset);
  const lightMoodRef = useRef(lightMood);
  const plantPositionsRef = useRef<Map<string, THREE.Vector3>>(new Map());
  const triggerRenderRef = useRef<() => void>(() => {});
  const startTransitionRef = useRef<() => void>(() => {});
  const onSelectCallbackRef = useRef<(id: string) => void>((id) => setSelectedPlantId(id));

  selectedIdRef.current = selectedPlantId;
  presetRef.current = cameraPreset;
  lightMoodRef.current = lightMood;

  useEffect(() => {
    if (plants.length > 0 && !plants.some((p) => p.id === selectedPlantId)) {
      setSelectedPlantId(plants[0].id);
    }
  }, [plants, selectedPlantId]);

  // Keyboard shortcut H to toggle controls dock
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key.toLowerCase() === 'h' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        setControlsCollapsed((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const selectedPlant = useMemo(
    () => plants.find((p) => p.id === selectedPlantId) || plants[0] || null,
    [plants, selectedPlantId]
  );

  // Build & manage Three.js scene
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container || plants.length === 0) return;

    // Software WebGL guard via GPU renderer string
    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('WebGL is unavailable in this browser context.');
      return;
    }

    setWebglError('');
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = container.clientWidth || 900;
    const height = container.clientHeight || 600;
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const bgHex = 0xeaf4ec;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, 0.032);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 80);
    camera.position.set(0, 3.4, 6.8);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.minDistance = 1.6;
    controls.maxDistance = 16;
    controls.target.set(0, 0.65, 0);

    // Three-point studio lighting + HemisphereLight fill
    const hemiLight = new THREE.HemisphereLight(0xdceef8, 0x6b7d6e, 0.75);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 1.85);
    keyLight.position.set(5, 8, 5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 25;
    const d = 7;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xd2e8dc, 0.65);
    rimLight.position.set(-5, 4, -5);
    scene.add(rimLight);

    // Procedural Textures
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const terracottaTex = createProceduralTexture('terracotta');
    const soilTex = createProceduralTexture('soil');
    const woodTex = createProceduralTexture('wood');
    const stoneTex = createProceduralTexture('stone');
    const shadowTex = createContactShadowTexture();
    [terracottaTex, soilTex, woodTex, stoneTex].forEach((t) => {
      t.anisotropy = maxAniso;
    });

    // Ground & Botanical Display Plinth Table (sits flush, >= 0.02 Y offset between surfaces)
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(32, 64),
      new THREE.MeshStandardMaterial({
        map: stoneTex,
        roughness: 0.9,
        metalness: 0.02,
      })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.52;
    ground.receiveShadow = true;
    scene.add(ground);

    const tableRadius = Math.max(2.6, 1.4 + plants.length * 0.28);
    const tableGroup = new THREE.Group();
    const tableTop = new THREE.Mesh(
      new THREE.CylinderGeometry(tableRadius, tableRadius * 0.98, 0.14, 64),
      new THREE.MeshStandardMaterial({
        map: woodTex,
        roughness: 0.68,
        metalness: 0.04,
      })
    );
    tableTop.position.y = -0.07; // Top surface sits cleanly at y = 0
    tableTop.receiveShadow = true;
    tableTop.castShadow = true;
    tableGroup.add(tableTop);

    const tablePedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.85, 0.4, 32),
      new THREE.MeshStandardMaterial({
        color: 0x354f3e,
        roughness: 0.72,
        metalness: 0.12,
      })
    );
    tablePedestal.position.y = -0.34;
    tableGroup.add(tablePedestal);
    scene.add(tableGroup);

    // Build Composite 3D Plant Models from REAL saved plants
    const plantGroups: THREE.Group[] = [];
    const posMap = new Map<string, THREE.Vector3>();
    const count = plants.length;
    const ringRadius = count === 1 ? 0 : Math.min(tableRadius - 0.85, 0.95 + count * 0.24);

    plants.forEach((plant, idx) => {
      const status = getReminderStatus(plant.nextWateringDate, false, today);
      const isOverdue = status === 'Overdue';
      const model = buildCompositePlantModel(
        plant,
        { terracotta: terracottaTex, soil: soilTex, shadow: shadowTex },
        isOverdue
      );

      let px = 0;
      let pz = 0;
      if (count > 1) {
        const angle = (idx / count) * Math.PI * 2 - Math.PI / 2;
        px = Math.cos(angle) * ringRadius;
        pz = Math.sin(angle) * ringRadius;
      }
      model.position.set(px, 0, pz);
      scene.add(model);
      plantGroups.push(model);
      posMap.set(plant.id, new THREE.Vector3(px, 0.65, pz));
    });
    plantPositionsRef.current = posMap;

    // Selection Ring indicator on table surface (polygonOffset prevents Z-fighting)
    const selectRingGeo = new THREE.RingGeometry(0.5, 0.58, 36);
    const selectRingMat = new THREE.MeshBasicMaterial({
      color: 0x1b4332,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const selectRing = new THREE.Mesh(selectRingGeo, selectRingMat);
    selectRing.rotation.x = -Math.PI / 2;
    selectRing.position.y = 0.025;
    scene.add(selectRing);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Lighting mood updater
    const applyMood = (mood: LightMood) => {
      if (mood === 'morning') {
        scene.background = new THREE.Color(0xeaf4ec);
        (scene.fog as THREE.FogExp2).color.setHex(0xeaf4ec);
        keyLight.color.setHex(0xfff4e0);
        keyLight.intensity = 1.85;
        keyLight.position.set(5, 8, 5);
        hemiLight.intensity = 0.75;
      } else if (mood === 'daylight') {
        scene.background = new THREE.Color(0xf2f6f3);
        (scene.fog as THREE.FogExp2).color.setHex(0xf2f6f3);
        keyLight.color.setHex(0xffffff);
        keyLight.intensity = 2.1;
        keyLight.position.set(2, 10, 4);
        hemiLight.intensity = 0.9;
      } else {
        scene.background = new THREE.Color(0xefe8de);
        (scene.fog as THREE.FogExp2).color.setHex(0xefe8de);
        keyLight.color.setHex(0xffcb8c);
        keyLight.intensity = 1.75;
        keyLight.position.set(-6, 4.5, 5);
        hemiLight.intensity = 0.6;
      }
    };

    // Camera transition state & On-demand render loop
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let transitioning = false;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function computeCameraGoals() {
      const selPos =
        plantPositionsRef.current.get(selectedIdRef.current) ||
        _scratchVec3.set(0, 0.65, 0);

      if (presetRef.current === 'focus') {
        _scratchTarget.copy(selPos);
        const dirLen = Math.hypot(selPos.x, selPos.z);
        const nx = dirLen > 0.05 ? selPos.x / dirLen : 0;
        const nz = dirLen > 0.05 ? selPos.z / dirLen : 1;
        _scratchCamGoal.set(
          selPos.x + nx * 2.1,
          1.75,
          selPos.z + nz * 2.1
        );
      } else if (presetRef.current === 'top') {
        _scratchTarget.set(0, 0.3, 0);
        _scratchCamGoal.set(0, Math.max(6.2, tableRadius * 2.1), 0.8);
      } else {
        _scratchTarget.set(0, 0.65, 0);
        _scratchCamGoal.set(0, 3.4, Math.max(5.8, tableRadius * 1.8));
      }
    }

    function requestRender() {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame((now) => {
        renderDirty = false;
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        applyMood(lightMoodRef.current);

        const selPos = plantPositionsRef.current.get(selectedIdRef.current);
        if (selPos) {
          selectRing.visible = true;
          selectRing.position.set(selPos.x, 0.025, selPos.z);
        } else {
          selectRing.visible = false;
        }

        if (transitioning) {
          computeCameraGoals();
          const factor = isSoftwareGl ? 1 : 1 - Math.exp(-6.5 * dt);
          controls.target.lerp(_scratchTarget, factor);
          camera.position.lerp(_scratchCamGoal, factor);
          if (
            camera.position.distanceTo(_scratchCamGoal) < 0.03 &&
            controls.target.distanceTo(_scratchTarget) < 0.03
          ) {
            camera.position.copy(_scratchCamGoal);
            controls.target.copy(_scratchTarget);
            transitioning = false;
          } else {
            renderDirty = true;
          }
        }

        const changed = controls.update();
        if (changed && !isSoftwareGl) {
          renderDirty = true;
        }

        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    triggerRenderRef.current = requestRender;
    startTransitionRef.current = () => {
      transitioning = true;
      requestRender();
    };

    const onControlStart = () => {
      transitioning = false;
    };
    const onControlChange = () => {
      requestRender();
    };
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('change', onControlChange);

    // Raycasting to click plants directly in 3D
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(plantGroups, true);
      if (hits.length > 0) {
        const pid = hits[0].object.userData.plantId as string | undefined;
        if (pid) {
          onSelectCallbackRef.current(pid);
          presetRef.current = 'focus';
          setCameraPreset('focus');
          transitioning = true;
          requestRender();
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('3D viewport paused (WebGL context lost).');
    };
    const onContextRestored = () => {
      setWebglError('');
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 900;
      const h = container.clientHeight || 600;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    // Initial render
    requestRender();

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('change', onControlChange);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
      [terracottaTex, soilTex, woodTex, stoneTex, shadowTex].forEach((t) => t.dispose());
      envRT.dispose();
      renderer.dispose();
    };
  }, [plants, today]);

  useEffect(() => {
    startTransitionRef.current();
  }, [selectedPlantId, cameraPreset]);

  useEffect(() => {
    triggerRenderRef.current();
  }, [lightMood]);

  if (plants.length === 0) {
    return (
      <div className="fg-card p-12 text-center space-y-3">
        <h1 className="text-xl font-bold text-[#e0e7e1]">
          3D Botanical Garden
        </h1>
        <p className="text-sm text-[#e0e7e1]/60 max-w-md mx-auto">
          Your 3D greenhouse displays procedural models of your real saved plants. Add at least one plant to populate the 3D scene.
        </p>
        <button
          type="button"
          onClick={onAddPlant}
          className="fg-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold"
        >
          <Plus className="w-4 h-4" />
          <span>Add First Plant</span>
        </button>
      </div>
    );
  }

  return (
    <div className="relative w-full h-[calc(100vh-8rem)] min-h-[520px] rounded-3xl overflow-hidden border border-[var(--glass-border)] bg-[#0f1612] shadow-[var(--fg-shadow)]">
      {/* Isolated WebGL Canvas Container */}
      <div ref={canvasMountRef} className="w-full h-full" />

      {webglError && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#0f1612] p-6 text-center">
          <p className="text-sm font-medium text-[#e0e7e1]">{webglError}</p>
        </div>
      )}

      {/* Minimal Top-Left Real Plant Inspection HUD (solid rgba surface, no backdrop-filter) */}
      {selectedPlant && (
        <div
          className="absolute top-4 left-4 z-10 max-w-xs rounded-2xl border border-[var(--glass-border-strong)] p-3.5 shadow-[var(--fg-shadow-md)] space-y-2"
          style={{ backgroundColor: 'rgba(15, 22, 18, 0.92)' }}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <button
                type="button"
                onClick={() => onSelectPlantDetail(selectedPlant)}
                className="text-sm font-bold text-[#e0e7e1] hover:text-[#52b788] truncate block text-left transition-colors"
              >
                {selectedPlant.name}
              </button>
              <p className="text-[11px] font-mono text-[#e0e7e1]/60 truncate">
                {selectedPlant.category} · Next {formatShortDate(selectedPlant.nextWateringDate)}
              </p>
            </div>
            <StatusLabel
              status={getReminderStatus(selectedPlant.nextWateringDate, false, today)}
            />
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-[11px] font-mono text-[#e0e7e1]/75 tabular-nums">
              {getRelativeDueLabel(selectedPlant.nextWateringDate, today)}
            </span>
            <button
              type="button"
              disabled={watering}
              onClick={async () => {
                setWatering(true);
                try {
                  await onWaterPlant(selectedPlant.id);
                } finally {
                  setWatering(false);
                }
              }}
              className="fg-btn-primary inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold"
            >
              <Droplets className="w-3 h-3" />
              <span>{watering ? 'Saving...' : 'Water Now'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Collapsible Bottom Control Dock (<= 15% height, solid rgba surface, no backdrop-filter) */}
      <div
        className="absolute left-1/2 -translate-x-1/2 z-10 transition-transform duration-200"
        style={{
          bottom: '16px',
          width: 'min(920px, 94%)',
          transform: controlsCollapsed
            ? 'translate(-50%, calc(100% - 34px))'
            : 'translate(-50%, 0)',
        }}
      >
        <div className="flex justify-center mb-1.5">
          <button
            type="button"
            onClick={() => setControlsCollapsed((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--glass-border-strong)] px-3 py-1 text-[11px] font-medium text-[#e0e7e1] shadow-[var(--fg-shadow)]"
            style={{ backgroundColor: 'rgba(15, 22, 18, 0.92)' }}
          >
            {controlsCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5 text-[#52b788]" />
                <span>Show Controls (H)</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5 text-[#52b788]" />
                <span>Hide Controls (H)</span>
              </>
            )}
          </button>
        </div>

        <div
          className="rounded-2xl border border-[var(--glass-border-strong)] px-4 py-2.5 shadow-[var(--fg-shadow-md)] flex flex-wrap items-center justify-between gap-3"
          style={{ backgroundColor: 'rgba(15, 22, 18, 0.92)' }}
        >
          {/* Real Saved Plants Selector */}
          <div className="flex items-center gap-1.5 overflow-x-auto max-w-full sm:max-w-[52%] pb-0.5">
            {plants.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setSelectedPlantId(p.id);
                  setCameraPreset('focus');
                }}
                className={`rounded-xl px-2.5 py-1 text-xs whitespace-nowrap shrink-0 transition-colors ${
                  selectedPlant?.id === p.id
                    ? 'bg-[#52b788] text-[#0d120f] font-bold'
                    : 'bg-white/[0.05] border border-[var(--glass-border)] text-[#e0e7e1]/80 font-medium hover:bg-white/[0.1] hover:text-white'
                }`}
              >
                {p.name}
              </button>
            ))}
          </div>

          {/* Camera & Lighting Presets */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="inline-flex rounded-xl bg-white/[0.04] border border-[var(--glass-border)] p-0.5">
              {(
                [
                  { id: 'overview', label: 'Overview' },
                  { id: 'focus', label: 'Focus' },
                  { id: 'top', label: 'Top' },
                ] as const
              ).map((cam) => (
                <button
                  key={cam.id}
                  type="button"
                  onClick={() => setCameraPreset(cam.id)}
                  className={`rounded-xl px-2.5 py-1 text-xs transition-colors ${
                    cameraPreset === cam.id
                      ? 'bg-[#52b788] text-[#0d120f] font-bold'
                      : 'text-[#e0e7e1]/75 font-medium hover:text-[#e0e7e1]'
                  }`}
                >
                  {cam.label}
                </button>
              ))}
            </div>

            <div className="inline-flex items-center gap-1 rounded-xl bg-white/[0.04] border border-[var(--glass-border)] p-0.5">
              <Sun className="w-3.5 h-3.5 text-[#52b788] ml-1.5" />
              {(['morning', 'daylight', 'golden'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setLightMood(m)}
                  className={`rounded-xl px-2 py-1 text-xs capitalize transition-colors ${
                    lightMood === m
                      ? 'bg-[#52b788] text-[#0d120f] font-bold'
                      : 'text-[#e0e7e1]/75 font-medium hover:text-[#e0e7e1]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setCameraPreset('overview');
                startTransitionRef.current();
              }}
              className="fg-btn-secondary p-1.5"
              title="Reset Camera"
              aria-label="Reset Camera"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
