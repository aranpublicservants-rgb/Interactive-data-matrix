import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ChevronDown,
  ChevronUp,
  Layers,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import {
  DashboardFilters,
  DepartmentRecord,
  GcEquitySnapshot,
  Language,
  MetricDefinition,
  SpatialMode,
  SpatialNode4D,
} from '../types/equity';
import {
  POLICY_PRESETS,
  buildSpatial4DNodes,
  simulateEquityScenario,
} from '../utils/predictive';
import { formatInt, formatPct, getDeptAcronym, getGroupLabel, t } from '../utils/i18n';

interface SpatialObservatory3DProps {
  snapshot: GcEquitySnapshot;
  departments: DepartmentRecord[];
  metrics: MetricDefinition[];
  filters: DashboardFilters;
  lang: Language;
  isPlayingTimeline: boolean;
  onTogglePlayTimeline: () => void;
  onOpenDepartment: (deptId: string) => void;
}

const SECTOR_HEX: Record<string, number> = {
  'Economic, Social & Infrastructure': 0x5584b5,
  'Central Agencies & Operations': 0x2d6099,
  'Justice, Security & Border': 0xb23844,
  'Regulators & Specialized Agencies': 0x8db1d6,
  'Indigenous, Culture & Heritage': 0xc96872,
  'Environment & Natural Resources': 0x3d74b0,
  'Health & Public Safety': 0x9eb7cc,
  'Defence & Foreign Affairs': 0x7a91a3,
};

type LayerKey = 'workforce' | 'hiring' | 'workplace' | 'accommodations' | 'branchSpike';

const LAYER_META: Array<{
  key: LayerKey;
  num: number;
  en: string;
  fr: string;
  shortEn: string;
  shortFr: string;
  meaningEn: string;
  meaningFr: string;
  color: number;
  hex: string;
}> = [
  {
    key: 'workforce',
    num: 1,
    en: 'Layer 1 · Workforce Representation',
    fr: 'Couche 1 · Représentation de l’effectif',
    shortEn: 'Workforce',
    shortFr: 'Effectif',
    meaningEn: 'Department share sits below the Canadian workforce benchmark.',
    meaningFr: 'La part du groupe est sous le repère du marché du travail.',
    color: 0x8db1d6,
    hex: '#8db1d6',
  },
  {
    key: 'hiring',
    num: 2,
    en: 'Layer 2 · Hiring Bias',
    fr: 'Couche 2 · Préjugés en dotation',
    shortEn: 'Hiring',
    shortFr: 'Dotation',
    meaningEn: 'Higher share of applicants reporting bias or barriers in hiring.',
    meaningFr: 'Part plus élevée de candidats signalant des préjugés en dotation.',
    color: 0x5584b5,
    hex: '#5584b5',
  },
  {
    key: 'workplace',
    num: 3,
    en: 'Layer 3 · Workplace Discrimination',
    fr: 'Couche 3 · Discrimination au travail',
    shortEn: 'Workplace',
    shortFr: 'Milieu',
    meaningEn: 'Elevated workplace discrimination or harassment in the Employee Survey.',
    meaningFr: 'Taux plus élevé de discrimination ou de harcèlement au travail.',
    color: 0xc96872,
    hex: '#c96872',
  },
  {
    key: 'accommodations',
    num: 4,
    en: 'Layer 4 · Accommodations & Languages',
    fr: 'Couche 4 · Adaptation et langues',
    shortEn: 'Accomm.',
    shortFr: 'Adapt.',
    meaningEn: 'Lower comfort requesting workplace accommodations or using official language.',
    meaningFr: 'Moins d’aisance à demander une adaptation ou à utiliser sa langue.',
    color: 0x7a91a3,
    hex: '#7a91a3',
  },
  {
    key: 'branchSpike',
    num: 5,
    en: 'Layer 5 · Internal Branch Hotspots',
    fr: 'Couche 5 · Foyers par direction',
    shortEn: 'Branches',
    shortFr: 'Directions',
    meaningEn: 'Specific branches inside the department show much steeper gaps than average.',
    meaningFr: 'Certaines directions internes présentent des écarts bien plus marqués.',
    color: 0xb23844,
    hex: '#B23844',
  },
];

function countHotLayers(node: SpatialNode4D): number {
  return LAYER_META.reduce((acc, l) => acc + (node.layers[l.key] >= 0.62 ? 1 : 0), 0);
}

function createLayerPlaqueTexture(
  label: string,
  accentHex: string,
  isFocused: boolean
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = isFocused ? '#083c6b' : '#173044';
  ctx.fillRect(0, 0, 512, 96);

  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 18, 96);

  ctx.strokeStyle = isFocused ? '#ffffff' : accentHex;
  ctx.lineWidth = isFocused ? 5 : 3;
  ctx.strokeRect(2, 2, 508, 92);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 28px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 34, 49, 462);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createStudioGridTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#122638';
  ctx.fillRect(0, 0, size, size);

  // Subtle radial architectural vignette
  const grad = ctx.createRadialGradient(size / 2, size / 2, 60, size / 2, size / 2, size * 0.56);
  grad.addColorStop(0, 'rgba(45, 96, 153, 0.36)');
  grad.addColorStop(1, 'rgba(18, 38, 56, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Minor grid lines
  ctx.strokeStyle = 'rgba(185, 202, 216, 0.14)';
  ctx.lineWidth = 1;
  const step = size / 16;
  for (let i = 0; i <= 16; i++) {
    const p = i * step;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  // Major axis crossbars
  ctx.strokeStyle = 'rgba(141, 177, 214, 0.36)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(size / 2, 0);
  ctx.lineTo(size / 2, size);
  ctx.moveTo(0, size / 2);
  ctx.lineTo(size, size / 2);
  ctx.stroke();

  // Outer perimeter ring
  ctx.strokeStyle = 'rgba(185, 202, 216, 0.35)';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, size - 8, size - 8);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function severityColor(intensity: number): THREE.Color {
  const c = new THREE.Color();
  if (intensity < 0.42) {
    c.setHex(0x5584b5).lerp(new THREE.Color(0x8db1d6), intensity / 0.42);
  } else if (intensity < 0.72) {
    c.setHex(0x8db1d6).lerp(new THREE.Color(0xc96872), (intensity - 0.42) / 0.3);
  } else {
    c.setHex(0xc96872).lerp(new THREE.Color(0xb23844), (intensity - 0.72) / 0.28);
  }
  return c;
}

function disposeObjectTree(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) geometries.add(mesh.geometry);
    if (mesh.material) {
      const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      list.forEach((m) => {
        materials.add(m);
        const std = m as THREE.MeshStandardMaterial;
        if (std.map) textures.add(std.map);
      });
    }
  });
  textures.forEach((tx) => tx.dispose());
  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
}

export function SpatialObservatory3D({
  snapshot,
  departments,
  metrics,
  filters,
  lang,
  isPlayingTimeline,
  onTogglePlayTimeline,
  onOpenDepartment,
}: SpatialObservatory3DProps) {
  const [mode, setMode] = useState<SpatialMode>('topography');
  const [xMetricId, setXMetricId] = useState<string>('snps_sta14a');
  const [yMetricId, setYMetricId] = useState<string>('pses_q65');
  const [zMetricId, setZMetricId] = useState<string>('pses_q42');
  const [layerExplosion, setLayerExplosion] = useState<number>(72);
  const [focusedLayer, setFocusedLayer] = useState<LayerKey | null>(null);
  const [spotlightDeptId, setSpotlightDeptId] = useState<string>('');
  const [dockOpen, setDockOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 640 : true
  );
  const [hoveredNode, setHoveredNode] = useState<SpatialNode4D | null>(null);
  const [contextLost, setContextLost] = useState<boolean>(false);

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const onOpenDeptRef = useRef(onOpenDepartment);
  onOpenDeptRef.current = onOpenDepartment;

  // Deterministic 4D node geometry
  const nodes = useMemo(
    () =>
      buildSpatial4DNodes(
        departments,
        filters.identityGroup,
        filters.year,
        xMetricId,
        yMetricId,
        zMetricId
      ),
    [departments, filters.identityGroup, filters.year, xMetricId, yMetricId, zMetricId]
  );

  // Futures scenario comparison for 4D Predictive Futures mode
  const baselineFutures = useMemo(
    () =>
      simulateEquityScenario(
        snapshot,
        filters.identityGroup,
        POLICY_PRESETS[0].levers,
        null
      ),
    [snapshot, filters.identityGroup]
  );
  const reformFutures = useMemo(() => {
    const reformPreset =
      POLICY_PRESETS.find((p) => p.id === 'evidence_reform') || POLICY_PRESETS[4] || POLICY_PRESETS[0];
    return simulateEquityScenario(
      snapshot,
      filters.identityGroup,
      reformPreset.levers,
      null
    );
  }, [snapshot, filters.identityGroup]);

  // Imperative scene refs (renderer mounts once)
  const sceneHandleRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    dataGroup: THREE.Group;
    pickables: THREE.Object3D[];
    nodeLookup: Map<string, SpatialNode4D>;
    requestRender: () => void;
    setCameraPreset: (preset: 'iso' | 'side' | 'top' | 'reset') => void;
  } | null>(null);

  // Mount Three.js WebGLRenderer once
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x122638);
    scene.fog = new THREE.FogExp2(0x122638, 0.0155);

    const width = Math.max(320, container.clientWidth);
    const height = Math.max(460, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.2, 180);
    camera.position.set(17.5, 13.5, 19.5);

    // Probe WebGL renderer info cleanly for software GL cost scaling
    let isSoftwareGl = false;
    try {
      const probeCanvas = document.createElement('canvas');
      const probeGl =
        probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
      if (probeGl) {
        const dbg = probeGl.getExtension('WEBGL_debug_renderer_info');
        const rendererStr = dbg
          ? String(probeGl.getParameter(dbg.UNMASKED_RENDERER_WEBGL))
          : '';
        isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(
          rendererStr
        );
      }
    } catch {
      isSoftwareGl = false;
    }

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    container.appendChild(renderer.domElement);

    // Studio IBL environment (identical lighting on GPU & SwiftShader)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    // Warm key + cool ARAN blue fill + crisp rim
    const hemiLight = new THREE.HemisphereLight(0xeaf3fb, 0x173044, 0.94);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.0);
    keyLight.position.set(16, 26, 14);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 70;
    keyLight.shadow.camera.left = -18;
    keyLight.shadow.camera.right = 18;
    keyLight.shadow.camera.top = 18;
    keyLight.shadow.camera.bottom = -18;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x8db1d6, 0.85);
    rimLight.position.set(-18, 12, -16);
    scene.add(rimLight);

    // Studio architectural base platform with crisp grid CanvasTexture
    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const gridTex = createStudioGridTexture(maxAniso);
    const floorGeo = new THREE.BoxGeometry(22, 0.45, 22);
    const floorTopMat = new THREE.MeshStandardMaterial({
      map: gridTex,
      roughness: 0.62,
      metalness: 0.12,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    const floorSideMat = new THREE.MeshStandardMaterial({
      color: 0x173044,
      roughness: 0.52,
      metalness: 0.25,
    });
    const floorMesh = new THREE.Mesh(floorGeo, [
      floorSideMat,
      floorSideMat,
      floorTopMat,
      floorSideMat,
      floorSideMat,
      floorSideMat,
    ]);
    floorMesh.position.y = -0.225;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    // Subtle steel architectural frame rails around floor perimeter
    const borderGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(22.04, 0.48, 22.04));
    const borderMat = new THREE.LineBasicMaterial({
      color: 0x5584b5,
      transparent: true,
      opacity: 0.42,
    });
    const borderLines = new THREE.LineSegments(borderGeo, borderMat);
    borderLines.position.y = -0.225;
    scene.add(borderLines);

    const dataGroup = new THREE.Group();
    scene.add(dataGroup);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 2.0, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 8;
    controls.maxDistance = 48;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.update();

    // Software-safe coalesced on-demand render loop
    let dirty = true;
    let scheduled = false;
    let rafId = 0;
    let timerId = 0;
    let disposed = false;

    const afterDraw = (next: () => void) => {
      if (disposed) return;
      if (!isSoftwareGl) {
        rafId = requestAnimationFrame(next);
        return;
      }
      const gl = renderer.getContext();
      if (typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext) {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (sync) {
          gl.flush();
          const poll = () => {
            if (disposed) {
              gl.deleteSync(sync);
              return;
            }
            const status = gl.clientWaitSync(sync, 0, 0);
            if (status === gl.ALREADY_SIGNALED || status === gl.CONDITION_SATISFIED) {
              gl.deleteSync(sync);
              timerId = window.setTimeout(next, 16);
            } else {
              timerId = window.setTimeout(poll, 16);
            }
          };
          timerId = window.setTimeout(poll, 16);
          return;
        }
      }
      timerId = window.setTimeout(next, 24);
    };

    const drawFrame = () => {
      scheduled = false;
      if (disposed) return;
      if (controls.enableDamping) {
        controls.update();
      }
      renderer.render(scene, camera);
      if (dirty) {
        dirty = false;
        scheduled = true;
        afterDraw(drawFrame);
      }
    };

    const requestRender = () => {
      if (disposed) return;
      if (scheduled) {
        dirty = true;
        return;
      }
      scheduled = true;
      dirty = false;
      rafId = requestAnimationFrame(drawFrame);
    };

    controls.addEventListener('change', requestRender);

    const setCameraPreset = (preset: 'iso' | 'side' | 'top' | 'reset') => {
      if (preset === 'iso' || preset === 'reset') {
        camera.position.set(17.5, 13.5, 19.5);
        controls.target.set(0, 2.0, 0);
      } else if (preset === 'side') {
        camera.position.set(24, 6.2, 0.1);
        controls.target.set(0, 3.2, 0);
      } else if (preset === 'top') {
        camera.position.set(0.1, 29, 0.1);
        controls.target.set(0, 0, 0);
      }
      controls.update();
      requestRender();
    };

    // Raycasting for hover & click
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let lastPickMs = 0;
    let pointerDownPos = { x: 0, y: 0 };

    const handle = {
      scene,
      camera,
      controls,
      dataGroup,
      pickables: [] as THREE.Object3D[],
      nodeLookup: new Map<string, SpatialNode4D>(),
      requestRender,
      setCameraPreset,
    };
    sceneHandleRef.current = handle;

    const pickAtClientXY = (clientX: number, clientY: number): SpatialNode4D | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(handle.pickables, false);
      if (!hits.length) return null;
      const deptId = hits[0].object.userData?.deptId as string | undefined;
      return deptId ? handle.nodeLookup.get(deptId) ?? null : null;
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastPickMs < 48) return;
      lastPickMs = now;
      const hit = pickAtClientXY(e.clientX, e.clientY);
      renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';
      setHoveredNode((prev) => (prev?.deptId === hit?.deptId ? prev : hit));
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 5) return; // Ignore drag-orbit release
      const hit = pickAtClientXY(e.clientX, e.clientY);
      if (hit) {
        onOpenDeptRef.current(hit.deptId);
      }
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
      requestRender();
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(280, Math.floor(entry.contentRect.width));
        const h = Math.max(320, Math.floor(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        requestRender();
      }
    });
    resizeObserver.observe(container);

    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      resizeObserver.disconnect();
      controls.removeEventListener('change', requestRender);
      controls.dispose();
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      disposeObjectTree(dataGroup);
      floorGeo.dispose();
      floorTopMat.dispose();
      floorSideMat.dispose();
      borderGeo.dispose();
      borderMat.dispose();
      gridTex.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneHandleRef.current = null;
    };
  }, []);

  // Rebuild 3D geometry cleanly whenever mode, nodes, year, group, or exploded-layer separation changes
  useEffect(() => {
    const handle = sceneHandleRef.current;
    if (!handle) return;

    const { dataGroup, requestRender } = handle;
    disposeObjectTree(dataGroup);
    dataGroup.clear();
    handle.pickables = [];
    handle.nodeLookup = new Map(nodes.map((n) => [n.deptId, n]));

    // Shared pedestal & beacon geometries per rebuild
    const plinthGeo = new THREE.BoxGeometry(0.76, 0.18, 0.76);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.42,
      metalness: 0.55,
    });
    const capGeo = new THREE.CylinderGeometry(0.28, 0.34, 0.14, 14);
    const sphereGeo = new THREE.SphereGeometry(0.32, 16, 12);
    const smallSphereGeo = new THREE.SphereGeometry(0.2, 12, 10);

    if (mode === 'topography') {
      // Arrange departments in an architectural sector grid sorted by employees
      const sorted = [...nodes].sort((a, b) => {
        if (a.sectorIdx !== b.sectorIdx) return a.sectorIdx - b.sectorIdx;
        return b.employees - a.employees;
      });
      const cols = Math.ceil(Math.sqrt(sorted.length * 1.15));
      const rows = Math.ceil(sorted.length / Math.max(1, cols));
      const spacingX = Math.min(2.15, 18 / Math.max(1, cols));
      const spacingZ = Math.min(2.15, 18 / Math.max(1, rows));

      sorted.forEach((node, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const px = (col - (cols - 1) / 2) * spacingX;
        const pz = (row - (rows - 1) / 2) * spacingZ;

        // Height driven by barrier intensity + active year rep progression
        const activeTrailPt = node.trail.find((tr) => tr.year === filters.year);
        const repFactor = activeTrailPt?.rep != null ? Math.min(1, activeTrailPt.rep / 45) : 0.3;
        const h = 0.75 + node.barrierIntensity * 6.2 + repFactor * 1.45;
        const radius = Math.max(0.22, Math.min(0.42, 0.19 + Math.log10(Math.max(100, node.employees)) * 0.048));

        const isSpotlight = spotlightDeptId === node.deptId;
        const colColor = isSpotlight ? new THREE.Color(0xffffff) : severityColor(node.barrierIntensity);
        const towerGroup = new THREE.Group();
        towerGroup.position.set(px, 0, pz);

        // 1. Chamfered dark slate plinth flush at y = 0
        const plinth = new THREE.Mesh(plinthGeo, plinthMat);
        plinth.position.y = 0.09;
        plinth.castShadow = true;
        plinth.receiveShadow = true;
        towerGroup.add(plinth);

        // 2. Sculpted fluted shaft
        const shaftGeo = new THREE.CylinderGeometry(radius * 0.88, radius, h, 10);
        const shaftMat = new THREE.MeshStandardMaterial({
          color: colColor,
          emissive: isSpotlight ? 0x8db1d6 : 0x000000,
          emissiveIntensity: isSpotlight ? 0.45 : 0,
          roughness: 0.34,
          metalness: 0.28,
        });
        const shaft = new THREE.Mesh(shaftGeo, shaftMat);
        shaft.position.y = 0.18 + h / 2;
        shaft.castShadow = true;
        shaft.receiveShadow = true;
        shaft.userData = { deptId: node.deptId };
        towerGroup.add(shaft);
        handle.pickables.push(shaft);

        // 3. Crown beacon (ARAN crimson ring for multi-layer compound hotspots)
        const hotCount = countHotLayers(node);
        const crownMat = new THREE.MeshStandardMaterial({
          color: isSpotlight ? 0xffffff : hotCount >= 3 ? 0xe3bdc2 : 0xeaf3fb,
          emissive: isSpotlight ? 0xffffff : hotCount >= 3 ? 0xb23844 : colColor,
          emissiveIntensity: isSpotlight ? 0.72 : hotCount >= 3 ? 0.52 : 0.18,
          roughness: 0.25,
          metalness: 0.65,
        });
        const crown = new THREE.Mesh(capGeo, crownMat);
        crown.position.y = 0.18 + h + 0.07;
        crown.scale.setScalar((radius / 0.3) * (isSpotlight ? 1.3 : 1));
        crown.userData = { deptId: node.deptId };
        towerGroup.add(crown);
        handle.pickables.push(crown);

        dataGroup.add(towerGroup);
      });

      // Floor reference ring showing average barrier plane
      const avgBarrier =
        nodes.reduce((s, n) => s + n.barrierIntensity, 0) / Math.max(1, nodes.length);
      const avgY = 0.75 + avgBarrier * 6.2 + 0.5;
      const planeGeo = new THREE.PlaneGeometry(20.6, 20.6);
      const planeMat = new THREE.MeshStandardMaterial({
        color: 0x5584b5,
        transparent: true,
        opacity: 0.09,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const avgPlane = new THREE.Mesh(planeGeo, planeMat);
      avgPlane.rotation.x = -Math.PI / 2;
      avgPlane.position.y = avgY;
      dataGroup.add(avgPlane);
    } else if (mode === 'cube') {
      // 3D Correlation Cube: axes cage + nodes + vertical drop stems + regression surface
      const cageGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(17.5, 9.2, 17.5));
      const cageMat = new THREE.LineBasicMaterial({
        color: 0x7a91a3,
        transparent: true,
        opacity: 0.38,
      });
      const cage = new THREE.LineSegments(cageGeo, cageMat);
      cage.position.set(0, 4.6, 0);
      dataGroup.add(cage);

      // Colored 3D axis bars (X=light ARAN blue, Y=ARAN crimson, Z=ARAN steel blue)
      const makeAxis = (from: THREE.Vector3, to: THREE.Vector3, hex: number) => {
        const g = new THREE.BufferGeometry().setFromPoints([from, to]);
        const m = new THREE.LineBasicMaterial({ color: hex });
        dataGroup.add(new THREE.Line(g, m));
      };
      makeAxis(new THREE.Vector3(-8.75, 0.03, -8.75), new THREE.Vector3(8.75, 0.03, -8.75), 0x8db1d6);
      makeAxis(new THREE.Vector3(-8.75, 0.03, -8.75), new THREE.Vector3(-8.75, 9.2, -8.75), 0xc96872);
      makeAxis(new THREE.Vector3(-8.75, 0.03, -8.75), new THREE.Vector3(-8.75, 0.03, 8.75), 0x5584b5);

      // Vertical drop-lines & 3D spheres
      const stemPts: THREE.Vector3[] = [];
      nodes.forEach((node) => {
        const sectorHex = SECTOR_HEX[node.sector] ?? 0x5584b5;
        const sizeScale = Math.max(0.75, Math.min(1.65, 0.65 + Math.log10(Math.max(120, node.employees)) * 0.22));

        const mat = new THREE.MeshStandardMaterial({
          color: sectorHex,
          emissive: node.activeBarrierLayers >= 3 ? 0xb23844 : sectorHex,
          emissiveIntensity: node.activeBarrierLayers >= 3 ? 0.35 : 0.12,
          roughness: 0.26,
          metalness: 0.35,
        });
        const orb = new THREE.Mesh(sphereGeo, mat);
        orb.position.set(node.wx, node.wy, node.wz);
        orb.scale.setScalar(sizeScale);
        orb.castShadow = true;
        orb.userData = { deptId: node.deptId };
        dataGroup.add(orb);
        handle.pickables.push(orb);

        // Base anchor dot on floor
        const foot = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16, 0.2, 0.06, 10),
          plinthMat
        );
        foot.position.set(node.wx, 0.03, node.wz);
        dataGroup.add(foot);

        stemPts.push(new THREE.Vector3(node.wx, 0.06, node.wz));
        stemPts.push(new THREE.Vector3(node.wx, node.wy, node.wz));
      });

      if (stemPts.length > 0) {
        const stemGeo = new THREE.BufferGeometry().setFromPoints(stemPts);
        const stemMat = new THREE.LineBasicMaterial({
          color: 0x7a91a3,
          transparent: true,
          opacity: 0.3,
        });
        dataGroup.add(new THREE.LineSegments(stemGeo, stemMat));
      }

      // Translucent 3D trend plane fitted to (wx, wz) -> wy
      if (nodes.length >= 4) {
        const meanWx = nodes.reduce((s, n) => s + n.wx, 0) / nodes.length;
        const meanWy = nodes.reduce((s, n) => s + n.wy, 0) / nodes.length;
        const meanWz = nodes.reduce((s, n) => s + n.wz, 0) / nodes.length;
        let sxx = 0;
        let sxy = 0;
        let szz = 0;
        let szy = 0;
        nodes.forEach((n) => {
          sxx += (n.wx - meanWx) ** 2;
          sxy += (n.wx - meanWx) * (n.wy - meanWy);
          szz += (n.wz - meanWz) ** 2;
          szy += (n.wz - meanWz) * (n.wy - meanWy);
        });
        const bx = sxx > 0.1 ? (sxy / sxx) * 0.65 : 0;
        const bz = szz > 0.1 ? (szy / szz) * 0.65 : 0;

        const surfGeo = new THREE.PlaneGeometry(16, 16, 8, 8);
        surfGeo.rotateX(-Math.PI / 2);
        const pos = surfGeo.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          const z = pos.getZ(i);
          const y = Math.max(0.4, Math.min(8.8, meanWy + bx * (x - meanWx) + bz * (z - meanWz)));
          pos.setY(i, y);
        }
        surfGeo.computeVertexNormals();
        const surfMat = new THREE.MeshStandardMaterial({
          color: 0x5584b5,
          transparent: true,
          opacity: 0.16,
          roughness: 0.4,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        dataGroup.add(new THREE.Mesh(surfGeo, surfMat));
      }
    } else if (mode === 'layers') {
      // Exploded 5-Layer Equity Stack with Procedural 3D Layer Plaques + Focus Support
      const sep = 0.65 + (layerExplosion / 100) * 1.9; // vertical gap between strata
      const baseTop = [...nodes]
        .sort((a, b) => countHotLayers(b) - countHotLayers(a) || b.employees - a.employees)
        .slice(0, 24);
      const spotlightObj = spotlightDeptId
        ? nodes.find((n) => n.deptId === spotlightDeptId)
        : undefined;
      const topDepts =
        spotlightObj && !baseTop.some((n) => n.deptId === spotlightObj.deptId)
          ? [...baseTop.slice(0, 23), spotlightObj]
          : baseTop;

      // 5 Translucent glass strata planes + procedural 3D label plaques right beside each plane
      LAYER_META.forEach((layer, lIdx) => {
        const y = 0.6 + lIdx * sep;
        const isFocused = focusedLayer === layer.key;
        const isDimmed = focusedLayer !== null && !isFocused;

        const plateGeo = new THREE.BoxGeometry(16.4, 0.08, 16.4);
        const plateMat = new THREE.MeshStandardMaterial({
          color: layer.color,
          transparent: true,
          opacity: isFocused ? 0.28 : isDimmed ? 0.04 : 0.14,
          roughness: 0.25,
          metalness: 0.1,
          depthWrite: false,
        });
        const plate = new THREE.Mesh(plateGeo, plateMat);
        plate.position.y = y;
        dataGroup.add(plate);

        const edgeGeo = new THREE.EdgesGeometry(plateGeo);
        const edgeMat = new THREE.LineBasicMaterial({
          color: isFocused ? 0xffffff : layer.color,
          transparent: true,
          opacity: isFocused ? 0.95 : isDimmed ? 0.16 : 0.62,
        });
        const edge = new THREE.LineSegments(edgeGeo, edgeMat);
        edge.position.y = y;
        dataGroup.add(edge);

        // Procedural 3D upright label plaque floating on the front-left corner of each layer
        const plaqueText = lang === 'fr' ? `C${layer.num} · ${layer.shortFr}` : `L${layer.num} · ${layer.shortEn}`;
        const plaqueTex = createLayerPlaqueTexture(plaqueText, layer.hex, isFocused);
        const plaqueMat = new THREE.MeshBasicMaterial({
          map: plaqueTex,
          transparent: true,
          opacity: isDimmed ? 0.35 : 0.96,
          side: THREE.DoubleSide,
        });
        const plaqueGeo = new THREE.PlaneGeometry(4.2, 0.78);
        const plaque = new THREE.Mesh(plaqueGeo, plaqueMat);
        plaque.position.set(-10.5, y + 0.06, 6.4);
        plaque.rotation.y = Math.PI * 0.22;
        dataGroup.add(plaque);
      });

      // Vertical department conduits connecting each org across all 5 barrier strata
      const conduitPts: THREE.Vector3[] = [];
      topDepts.forEach((node, idx) => {
        const angle = (idx / topDepts.length) * Math.PI * 2;
        const ringR = idx < 10 ? 4.3 : 6.9;
        const px = Math.cos(angle) * ringR;
        const pz = Math.sin(angle) * ringR;
        const isSpotlight = spotlightDeptId === node.deptId;

        const baseY = 0.6;
        const topY = 0.6 + (LAYER_META.length - 1) * sep;
        if (isSpotlight) {
          const spotGeo = new THREE.CylinderGeometry(0.08, 0.08, topY - baseY + 0.4, 8);
          const spotMat = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            emissive: 0x8db1d6,
            emissiveIntensity: 0.75,
          });
          const spotLine = new THREE.Mesh(spotGeo, spotMat);
          spotLine.position.set(px, (baseY + topY) / 2, pz);
          dataGroup.add(spotLine);
        } else {
          conduitPts.push(new THREE.Vector3(px, baseY, pz));
          conduitPts.push(new THREE.Vector3(px, topY, pz));
        }

        LAYER_META.forEach((layer, lIdx) => {
          const val = node.layers[layer.key];
          const y = 0.6 + lIdx * sep;
          const isHot = val >= 0.62;
          const isDimmed = focusedLayer !== null && focusedLayer !== layer.key;
          const nodeScale = (0.68 + val * 1.45) * (isSpotlight ? 1.35 : isDimmed ? 0.65 : 1);
          const mat = new THREE.MeshStandardMaterial({
            color: isSpotlight ? 0xffffff : isHot ? 0xc96872 : layer.color,
            emissive: isSpotlight ? 0x8db1d6 : isHot ? 0xb23844 : layer.color,
            emissiveIntensity: isDimmed ? 0.05 : isSpotlight ? 0.7 : isHot ? 0.56 : 0.18,
            transparent: isDimmed,
            opacity: isDimmed ? 0.28 : 1,
            roughness: 0.28,
            metalness: 0.35,
          });
          const bead = new THREE.Mesh(smallSphereGeo, mat);
          bead.position.set(px, y, pz);
          bead.scale.setScalar(nodeScale);
          bead.userData = { deptId: node.deptId };
          dataGroup.add(bead);
          handle.pickables.push(bead);
        });
      });

      if (conduitPts.length > 0) {
        const cGeo = new THREE.BufferGeometry().setFromPoints(conduitPts);
        const cMat = new THREE.LineBasicMaterial({
          color: 0xb9cad8,
          transparent: true,
          opacity: 0.28,
        });
        dataGroup.add(new THREE.LineSegments(cGeo, cMat));
      }
    } else if (mode === 'futures') {
      // 4D Predictive Futures Tunnel (2017 -> 2035 along Z axis)
      const ptsBase = baselineFutures.points;
      const ptsReform = reformFutures.points;
      const yearToZ = (yr: number) => ((yr - 2017) / (2035 - 2017)) * 18 - 9;

      // Vertical milestone frame at 2025 (Present Divider)
      const dividerZ = yearToZ(2025);
      const gateGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(17.4, 8.6, 0.08));
      const gateMat = new THREE.LineBasicMaterial({
        color: 0x8db1d6,
        transparent: true,
        opacity: 0.58,
      });
      const gate = new THREE.LineSegments(gateGeo, gateMat);
      gate.position.set(0, 4.3, dividerZ);
      dataGroup.add(gate);

      // Active filter year marker bar along Z
      const activeZ = yearToZ(filters.year);
      const markerGeo = new THREE.BoxGeometry(17.6, 0.1, 0.22);
      const markerMat = new THREE.MeshStandardMaterial({
        color: 0xeaf3fb,
        emissive: 0x8db1d6,
        emissiveIntensity: 0.42,
      });
      const markerBar = new THREE.Mesh(markerGeo, markerMat);
      markerBar.position.set(0, 0.06, activeZ);
      dataGroup.add(markerBar);

      // Build 3D tubular ribbons for Status Quo vs Evidence-Backed Reform (Discrimination & Representation)
      const buildTube = (
        coords: THREE.Vector3[],
        hex: number,
        radius: number,
        emissiveIntensity = 0.28
      ) => {
        if (coords.length < 2) return;
        const curve = new THREE.CatmullRomCurve3(coords);
        const tubeGeo = new THREE.TubeGeometry(curve, 48, radius, 12, false);
        const tubeMat = new THREE.MeshStandardMaterial({
          color: hex,
          emissive: hex,
          emissiveIntensity,
          roughness: 0.25,
          metalness: 0.35,
        });
        const mesh = new THREE.Mesh(tubeGeo, tubeMat);
        mesh.castShadow = true;
        dataGroup.add(mesh);
      };

      const maxRep = Math.max(
        35,
        ...ptsBase.map((p) => p.upper95),
        ...ptsReform.map((p) => p.scenarioRep)
      );
      const repToY = (v: number) => 1.0 + (v / maxRep) * 6.8;
      const discToY = (v: number) => 0.8 + (Math.min(35, v) / 35) * 6.5;

      // Left lane (x = -4.2): Workforce Representation (Status Quo slate vs Reform light ARAN blue)
      buildTube(
        ptsBase.map((p) => new THREE.Vector3(-4.2, repToY(p.baselineRep), yearToZ(p.year))),
        0x7a91a3,
        0.2,
        0.24
      );
      buildTube(
        ptsReform.map((p) => new THREE.Vector3(-3.0, repToY(p.scenarioRep), yearToZ(p.year))),
        0x8db1d6,
        0.22,
        0.34
      );

      // Right lane (x = +3.6): Workplace Discrimination Q65 (Status Quo ARAN crimson vs Reform ARAN blue)
      buildTube(
        ptsBase.map((p) => new THREE.Vector3(4.2, discToY(p.baselineDisc), yearToZ(p.year))),
        0xb23844,
        0.22,
        0.35
      );
      buildTube(
        ptsReform.map((p) => new THREE.Vector3(3.0, discToY(p.scenarioDisc), yearToZ(p.year))),
        0x2d6099,
        0.2,
        0.3
      );

      // Floating 2030 department destination beacons at z = yearToZ(2030)
      const z2030 = yearToZ(2030);
      nodes.slice(0, 24).forEach((node, idx) => {
        const px = ((idx % 12) - 5.5) * 1.38;
        const py = discToY(node.projected2030Disc ?? 10);
        const col = severityColor(node.barrierIntensity);
        const orb = new THREE.Mesh(
          smallSphereGeo,
          new THREE.MeshStandardMaterial({
            color: col,
            emissive: col,
            emissiveIntensity: 0.3,
            roughness: 0.25,
            metalness: 0.4,
          })
        );
        orb.position.set(px, py, z2030 + (idx >= 12 ? 1.8 : -0.6));
        orb.scale.setScalar(1.25);
        orb.userData = { deptId: node.deptId };
        dataGroup.add(orb);
        handle.pickables.push(orb);
      });
    }

    plinthGeo.dispose();
    plinthMat.dispose();
    capGeo.dispose();
    sphereGeo.dispose();
    smallSphereGeo.dispose();

    requestRender();
  }, [
    mode,
    nodes,
    filters.year,
    layerExplosion,
    focusedLayer,
    spotlightDeptId,
    lang,
    baselineFutures,
    reformFutures,
  ]);

  // Count how many departments trigger each of the 5 layers (for interactive legend cards)
  const layerCounts = useMemo(() => {
    const out: Record<LayerKey, number> = {
      workforce: 0,
      hiring: 0,
      workplace: 0,
      accommodations: 0,
      branchSpike: 0,
    };
    for (const n of nodes) {
      for (const l of LAYER_META) {
        if (n.layers[l.key] >= 0.62) out[l.key] += 1;
      }
    }
    return out;
  }, [nodes]);

  const sortedSpotlightOptions = useMemo(
    () =>
      [...nodes].sort((a, b) =>
        (lang === 'fr' ? a.nameFr : a.name).localeCompare(lang === 'fr' ? b.nameFr : b.name)
      ),
    [nodes, lang]
  );

  const activeReadoutNode =
    hoveredNode ||
    (spotlightDeptId ? nodes.find((n) => n.deptId === spotlightDeptId) || null : null);

  // Top 5 multi-layer barrier departments for plain-language insights strip below canvas
  const topSpatialHotspots = useMemo(
    () =>
      [...nodes]
        .sort(
          (a, b) =>
            countHotLayers(b) - countHotLayers(a) ||
            b.barrierIntensity - a.barrierIntensity
        )
        .slice(0, 5),
    [nodes]
  );

  const xMetricObj = metrics.find((m) => m.id === xMetricId) || metrics[0];
  const yMetricObj = metrics.find((m) => m.id === yMetricId) || metrics[2];
  const zMetricObj = metrics.find((m) => m.id === zMetricId) || metrics[4];

  const modeDescription =
    mode === 'topography'
      ? t(
          lang,
          `Each architectural tower is a federal organization (${nodes.length} shown). Height and crimson crown combine discrimination, hiring bias, and ${filters.year} representation for ${getGroupLabel(filters.identityGroup, 'en')}. Toggle the year or press Play to watch the 4D landscape shift.`,
          `Chaque tour représente une organisation fédérale (${nodes.length} affichées). La hauteur et l’éclat cramoisi combinent la discrimination, les préjugés et la représentation ${filters.year}.`
        )
      : mode === 'cube'
      ? t(
          lang,
          `4D Multi-Axis Correlation Cube mapping ${xMetricObj.shortLabel} (X, light blue) × ${yMetricObj.shortLabel} (Y, crimson) × ${zMetricObj.shortLabel} (Z, steel blue) across ${filters.year} with a translucent trend plane.`,
          `Cube 4D reliant ${xMetricObj.shortLabelFr} (X, bleu clair) × ${yMetricObj.shortLabelFr} (Y, cramoisi) × ${zMetricObj.shortLabelFr} (Z, bleu acier) en ${filters.year} avec surface de tendance.`
        )
      : mode === 'layers'
      ? t(
          lang,
          'Exploded 5-Layer Equity Stack revealing how organizations experience simultaneous barriers across Workforce, Hiring, Workplace Discrimination, Accommodations, and Branch Hotspots. Drag the separation slider to inspect inside.',
          'Pile éclatée à 5 couches montrant comment les obstacles s’accumulent entre effectif, embauche, discrimination, adaptation et directions.'
        )
      : t(
          lang,
          `4D Predictive Futures Tunnel spanning 2017–2035. Left ribbons compare Workforce Share (slate = Status Quo vs. light blue = Evidence-Backed Reform); right ribbons compare Workplace Discrimination (crimson = Status Quo vs. blue = Reform).`,
          `Tunnel prédictif 4D (2017–2035) : à gauche, la part de l’effectif (gris ardoise = statu quo c. bleu clair = réformes); à droite, la discrimination au travail (cramoisi = statu quo c. bleu = réformes).`
        );

  return (
    <div className="space-y-5">
      <section className="bg-[#122638] border border-[#2d4d65] rounded-lg overflow-hidden shadow-sm">
        {/* Top dark studio header strip */}
        <div className="px-3.5 sm:px-5 py-3.5 border-b border-[#2d4d65] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 bg-[#173044]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-mono uppercase tracking-wider text-[#b9cad8]">
              <span className="inline-flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 shrink-0 text-[#8db1d6]" aria-hidden="true" />
                <span>
                  {t(lang, '4D Spatial Observatory · Advanced Analysis', 'Observatoire spatial 4D · Analyse avancée')}
                </span>
              </span>
              <span className="text-[#7a91a3]">·</span>
              <span className="text-white font-semibold">{filters.year}</span>
              <span className="text-[#7a91a3]">·</span>
              <span className="text-[#eaf3fb]">{getGroupLabel(filters.identityGroup, lang)}</span>
            </div>
            <h2 className="mt-1 font-display text-base sm:text-lg font-bold text-white">
              {mode === 'topography'
                ? t(lang, '4D Barrier Topography Across Federal Organizations', 'Topographie 4D des obstacles fédéraux')
                : mode === 'cube'
                ? t(lang, '4D Multi-Axis Correlation Cube', 'Cube 4D de corrélation multiaxe')
                : mode === 'layers'
                ? t(lang, 'Exploded 5-Layer Systemic Barrier Stack', 'Pile éclatée des 5 couches d’obstacles')
                : t(lang, '4D Predictive Futures Tunnel (2017 → 2035)', 'Tunnel prédictif 4D (2017 → 2035)')}
            </h2>
          </div>

          {/* 4 Spatial Mode Switchers */}
          <div
            role="tablist"
            aria-label={t(lang, '4D visualization mode', 'Mode 4D')}
            className="flex flex-wrap items-center gap-1 p-1 bg-[#122638] border border-[#2d4d65] rounded-md w-full lg:w-auto lg:shrink-0"
          >
            {(
              [
                { id: 'topography', en: '4D Topography', fr: 'Topographie 4D' },
                { id: 'cube', en: '4D Cube', fr: 'Cube 4D' },
                { id: 'layers', en: '5 Layers', fr: '5 Couches' },
              ] as Array<{ id: SpatialMode; en: string; fr: string }>
            ).map((tab) => {
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setMode(tab.id)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#2D6099] text-white font-semibold'
                      : 'text-[#d3e1ed] hover:text-white hover:bg-[#1e3d57]'
                  }`}
                >
                  {lang === 'fr' ? tab.fr : tab.en}
                </button>
              );
            })}
          </div>
        </div>

        {/* Full-Width WebGL Viewport Stage */}
        <div className="relative w-full h-[380px] sm:h-[500px] lg:h-[530px] select-none bg-[#122638]">
          {/* Dedicated empty Three.js mount container */}
          <div ref={canvasMountRef} className="w-full h-full" />

          {contextLost && (
            <div className="absolute inset-0 flex items-center justify-center bg-[#122638]/95 text-[#eaf3fb] text-sm">
              {t(lang, 'Restoring 4D spatial graphics context…', 'Restauration du contexte graphique spatial 4D…')}
            </div>
          )}

          {/* Minimal top-left live department readout (hover OR spotlighted org, solid dark surface, NO backdrop-blur) */}
          <div className="absolute top-3 left-3 max-w-xs sm:max-w-sm pointer-events-none">
            {activeReadoutNode ? (
              <div className="px-3.5 py-2.5 rounded-md bg-[#173044] border border-[#5584b5] text-white shadow-md space-y-1.5">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-display text-xs font-bold text-white truncate">
                    {lang === 'fr' ? activeReadoutNode.nameFr : activeReadoutNode.name}
                  </span>
                  <span className="font-mono text-[10px] font-semibold text-[#e3bdc2] shrink-0">
                    {countHotLayers(activeReadoutNode)}/5 {t(lang, 'layers elevated', 'couches élevées')}
                  </span>
                </div>
                <div className="text-[11px] text-[#b9cad8] font-mono tabular-nums">
                  {activeReadoutNode.employees.toLocaleString()} {t(lang, 'staff', 'empl.')} · {activeReadoutNode.sector}
                </div>
                {/* Mini 5-layer indicator inside HUD so users immediately see WHICH layers are hot */}
                <div className="grid grid-cols-5 gap-1 pt-0.5">
                  {LAYER_META.map((l) => {
                    const hot = activeReadoutNode.layers[l.key] >= 0.62;
                    return (
                      <div key={l.key} className="text-center">
                        <div
                          className="h-1.5 rounded-xs"
                          style={{ backgroundColor: hot ? '#B23844' : '#3d74b0' }}
                        />
                        <div className="text-[9px] text-[#d3e1ed] truncate mt-0.5">
                          {lang === 'fr' ? l.shortFr : l.shortEn}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="text-[10px] text-[#8db1d6]">
                  {t(lang, 'Click structure or card below to open full profile', 'Cliquez pour ouvrir le profil complet')}
                </div>
              </div>
            ) : (
              <div className="hidden sm:block px-3 py-2 rounded-md bg-[#173044]/95 border border-[#2d4d65] text-[11px] text-[#d3e1ed]">
                {t(
                  lang,
                  'Pick a department below to spotlight it, or drag to orbit and click any plotted organization',
                  'Choisissez un ministère ci-dessous pour le cibler, ou faites pivoter et cliquez une organisation'
                )}
              </div>
            )}
          </div>

          {/* Mode-specific Legend Strip (top-right, compact solid surface) */}
          <div className="hidden sm:block absolute top-3 right-3 px-3 py-2 rounded-md bg-[#173044]/95 border border-[#2d4d65] text-[11px] text-[#eaf3fb] space-y-1 pointer-events-none">
            {mode === 'layers' ? (
              LAYER_META.slice()
                .reverse()
                .map((l) => (
                  <div key={l.key} className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: l.hex }}
                    />
                    <span>{lang === 'fr' ? l.fr : l.en}</span>
                  </div>
                ))
            ) : mode === 'futures' ? (
              <>
                <div className="flex items-center gap-2">
                  <span className="w-3 h-1.5 rounded-xs bg-[#7a91a3]" />
                  <span>{t(lang, 'Workforce % · Status Quo', 'Effectif % · Statu quo')}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-3 h-1.5 rounded-xs bg-[#8db1d6]" />
                  <span>{t(lang, 'Workforce % · Evidence Reform', 'Effectif % · Réformes')}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-3 h-1.5 rounded-xs bg-[#B23844]" />
                  <span>{t(lang, 'Discrimination · Status Quo', 'Discrimination · Statu quo')}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-3 h-1.5 rounded-xs bg-[#2D6099]" />
                  <span>{t(lang, 'Discrimination · Evidence Reform', 'Discrimination · Réformes')}</span>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#5584b5]" />
                  <span>{t(lang, 'Lower barrier intensity', 'Obstacles plus faibles')}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#c96872]" />
                  <span>{t(lang, 'Elevated multi-metric gap', 'Écart élevé')}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#B23844]" />
                  <span>{t(lang, 'Severe compound hotspot', 'Foyer critique multi-couches')}</span>
                </div>
              </>
            )}
          </div>

          {/* Single Collapsible Bottom Control Dock (solid dark surface, NO backdrop-blur) */}
          <div className="absolute bottom-3 left-3 right-3 flex flex-col items-center pointer-events-none">
            <div className="w-full max-w-4xl rounded-md bg-[#173044] border border-[#2d4d65] text-[#eaf3fb] shadow-lg pointer-events-auto">
              <div className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={onTogglePlayTimeline}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded cursor-pointer transition-colors ${
                      isPlayingTimeline
                        ? 'bg-[#B23844] text-white hover:bg-[#9c3442]'
                        : 'bg-[#2D6099] text-white hover:bg-[#3d74b0]'
                    }`}
                  >
                    {isPlayingTimeline ? (
                      <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {isPlayingTimeline
                        ? t(lang, `Playing (${filters.year})`, `Lecture (${filters.year})`)
                        : t(lang, 'Play 4D Timeline (2017–2025)', 'Animer 4D (2017–2025)')}
                    </span>
                  </button>

                  <label className="flex items-center gap-1.5 text-xs">
                    <span className="text-[#b9cad8] whitespace-nowrap">
                      {t(lang, 'Spotlight org:', 'Cibler :')}
                    </span>
                    <select
                      value={spotlightDeptId}
                      onChange={(e) => setSpotlightDeptId(e.target.value)}
                      className="bg-[#122638] border border-[#2d4d65] rounded px-2 py-1 text-xs text-white max-w-[180px]"
                    >
                      <option value="">{t(lang, 'All organizations', 'Toutes les org.')}</option>
                      {sortedSpotlightOptions.map((o) => (
                        <option key={o.deptId} value={o.deptId}>
                          {lang === 'fr' ? o.nameFr : o.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="flex items-center gap-1 text-[11px]">
                    {(
                      [
                        { id: 'iso', en: 'Isometric', fr: 'Isométrique' },
                        { id: 'side', en: 'Side', fr: 'Profil' },
                        { id: 'top', en: 'Top', fr: 'Plan' },
                      ] as const
                    ).map((cam) => (
                      <button
                        key={cam.id}
                        type="button"
                        onClick={() => sceneHandleRef.current?.setCameraPreset(cam.id)}
                        className="px-2 py-1 rounded bg-[#1e3d57] hover:bg-[#2d4d65] text-[#eaf3fb] cursor-pointer"
                      >
                        {lang === 'fr' ? cam.fr : cam.en}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => sceneHandleRef.current?.setCameraPreset('reset')}
                      title={t(lang, 'Reset camera', 'Réinitialiser caméra')}
                      aria-label={t(lang, 'Reset camera', 'Réinitialiser caméra')}
                      className="p-1 rounded bg-[#1e3d57] hover:bg-[#2d4d65] text-[#d3e1ed] cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setDockOpen((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#b9cad8] hover:text-white cursor-pointer"
                >
                  <span>
                    {dockOpen
                      ? t(lang, 'Hide Controls', 'Masquer')
                      : t(lang, 'Show Controls', 'Afficher')}
                  </span>
                  {dockOpen ? (
                    <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </button>
              </div>

              {dockOpen && (
                <div className="px-3.5 py-2.5 border-t border-[#2d4d65] flex flex-wrap items-center justify-between gap-3 text-xs">
                  {mode === 'cube' ? (
                    <div className="flex flex-wrap items-center gap-3 w-full">
                      <label className="flex items-center gap-1.5 text-[#8db1d6]">
                        <span className="font-mono font-semibold">X:</span>
                        <select
                          value={xMetricId}
                          onChange={(e) => setXMetricId(e.target.value)}
                          className="bg-[#122638] border border-[#2d4d65] rounded px-2 py-1 text-xs text-white"
                        >
                          {metrics.map((m) => (
                            <option key={m.id} value={m.id}>
                              {lang === 'fr' ? m.shortLabelFr : m.shortLabel}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="flex items-center gap-1.5 text-[#e3bdc2]">
                        <span className="font-mono font-semibold">Y:</span>
                        <select
                          value={yMetricId}
                          onChange={(e) => setYMetricId(e.target.value)}
                          className="bg-[#122638] border border-[#2d4d65] rounded px-2 py-1 text-xs text-white"
                        >
                          {metrics.map((m) => (
                            <option key={m.id} value={m.id}>
                              {lang === 'fr' ? m.shortLabelFr : m.shortLabel}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="flex items-center gap-1.5 text-[#b9cad8]">
                        <span className="font-mono font-semibold">Z:</span>
                        <select
                          value={zMetricId}
                          onChange={(e) => setZMetricId(e.target.value)}
                          className="bg-[#122638] border border-[#2d4d65] rounded px-2 py-1 text-xs text-white"
                        >
                          {metrics.map((m) => (
                            <option key={m.id} value={m.id}>
                              {lang === 'fr' ? m.shortLabelFr : m.shortLabel}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  ) : mode === 'layers' ? (
                    <div className="flex flex-wrap items-center gap-3 w-full">
                      <label
                        htmlFor="layer-explosion-slider"
                        className="text-[#d3e1ed] whitespace-nowrap font-medium"
                      >
                        {t(lang, 'Spread the 5 layers apart:', 'Écarter les 5 couches :')}
                      </label>
                      <input
                        id="layer-explosion-slider"
                        type="range"
                        min={10}
                        max={100}
                        step={2}
                        value={layerExplosion}
                        onChange={(e) => setLayerExplosion(Number(e.target.value))}
                        className="flex-1 min-w-[140px] accent-[#8db1d6] cursor-pointer"
                      />
                      <span className="font-mono text-[#eaf3fb] tabular-nums w-10 text-right">
                        {layerExplosion}%
                      </span>
                      {focusedLayer && (
                        <button
                          type="button"
                          onClick={() => setFocusedLayer(null)}
                          className="px-2.5 py-1 text-[11px] font-semibold bg-[#2D6099] text-white rounded cursor-pointer"
                        >
                          {t(lang, 'Show all 5 layers', 'Voir les 5 couches')}
                        </button>
                      )}
                    </div>
                  ) : (
                    <p className="text-[#d3e1ed] leading-relaxed">{modeDescription}</p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ALWAYS-VISIBLE INTERACTIVE "WHAT EACH OF THE 5 LAYERS MEANS" GUIDE */}
      <section className="gc-card p-4 sm:p-5 space-y-4" data-testid="spatial-layers-guide">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <h3 className="font-display text-sm sm:text-base font-bold text-[#173044]">
              {t(
                lang,
                'What the 5 Barrier Layers Mean (Click any layer to highlight it in the 4D view)',
                'Ce que signifient les 5 couches d’obstacles (cliquez une couche pour l’isoler dans la vue 4D)'
              )}
            </h3>
            <p className="text-xs text-[#486174] max-w-4xl">
              {t(
                lang,
                'Each horizontal floor represents one independent area of federal data. Vertical lines connect the same organization through all 5 floors — large crimson beads show where a barrier is steeper than the federal norm.',
                'Chaque étage représente un domaine indépendant de données fédérales. Les lignes verticales relient une même organisation à travers les 5 étages — les points rouges signalent un obstacle plus élevé que la norme.'
              )}
            </p>
          </div>
          {focusedLayer && (
            <button
              type="button"
              onClick={() => setFocusedLayer(null)}
              className="px-3 py-1.5 text-xs font-semibold text-[#0a5795] bg-[#eaf3fb] border border-[#2D6099] rounded-md cursor-pointer"
            >
              {t(lang, 'Reset layer focus', 'Afficher toutes les couches')}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {LAYER_META.map((layer) => {
            const isFocused = focusedLayer === layer.key;
            const elevatedOrgs = layerCounts[layer.key];
            return (
              <button
                key={layer.key}
                type="button"
                aria-pressed={isFocused}
                onClick={() => {
                  setMode('layers');
                  setFocusedLayer((prev) => (prev === layer.key ? null : layer.key));
                }}
                className={`text-left p-3 rounded-lg border transition-colors cursor-pointer space-y-1.5 ${
                  isFocused
                    ? 'bg-[#eaf3fb] border-[#083c6b] ring-1 ring-[#083c6b]'
                    : 'bg-[#f7fafd] border-[#d3e1ed] hover:border-[#2D6099] hover:bg-[#eaf3fb]/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#173044]">
                    <span
                      className="w-3 h-3 rounded-xs shrink-0"
                      style={{ backgroundColor: layer.hex }}
                      aria-hidden="true"
                    />
                    <span>
                      {lang === 'fr' ? `Couche ${layer.num}` : `Layer ${layer.num}`}
                    </span>
                  </span>
                  <span className="text-[11px] font-bold text-[#9c3442] tabular-nums">
                    {elevatedOrgs} {t(lang, 'orgs', 'org.')}
                  </span>
                </div>
                <div className="text-xs font-bold text-[#173044]">
                  {lang === 'fr' ? layer.fr.replace(/^Couche \d+ · /, '') : layer.en.replace(/^Layer \d+ · /, '')}
                </div>
                <p className="text-[11px] text-[#486174] leading-snug">
                  {lang === 'fr' ? layer.meaningFr : layer.meaningEn}
                </p>
              </button>
            );
          })}
        </div>

        {/* Visual Top-5 Organizations Breakdown (shows WHICH of the 5 layers are elevated) */}
        <div className="pt-3 border-t border-[#d3e1ed] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold text-[#173044]">
              {t(
                lang,
                `Organizations with the Most Overlapping Layers (${getGroupLabel(filters.identityGroup, 'en')} · ${filters.year})`,
                `Organisations cumulant le plus de couches d’obstacles (${getGroupLabel(filters.identityGroup, 'fr')} · ${filters.year})`
              )}
            </div>
            <div className="flex items-center gap-3 text-[11px] text-[#486174]">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#B23844] inline-block" aria-hidden="true" />
                <span>{t(lang, 'Elevated layer', 'Couche élevée')}</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#8db1d6] inline-block" aria-hidden="true" />
                <span>{t(lang, 'Lower / baseline', 'Plus bas / repère')}</span>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            {topSpatialHotspots.map((node) => {
              const hot = countHotLayers(node);
              return (
                <button
                  key={node.deptId}
                  type="button"
                  onClick={() => onOpenDepartment(node.deptId)}
                  className="text-left p-3 rounded-lg border border-[#d3e1ed] bg-white hover:border-[#2D6099] hover:bg-[#f7fafd] transition-colors cursor-pointer space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-xs font-bold text-[#0a5795] underline truncate">
                      {lang === 'fr' ? node.nameFr : node.name}
                    </span>
                    <span className="text-[11px] font-bold text-[#9c3442] tabular-nums shrink-0">
                      {hot}/5
                    </span>
                  </div>

                  {/* Visual 5-layer bar fingerprint */}
                  <div className="space-y-1">
                    {LAYER_META.map((l) => {
                      const val = node.layers[l.key];
                      const isHot = val >= 0.62;
                      return (
                        <div key={l.key} className="grid grid-cols-[64px_1fr] items-center gap-1.5 text-[10px]">
                          <span className="text-[#486174] truncate">
                            {lang === 'fr' ? l.shortFr : l.shortEn}
                          </span>
                          <div className="h-2 bg-[#f1f6f9] rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.max(10, Math.round(val * 100))}%`,
                                backgroundColor: isHot ? '#B23844' : '#8db1d6',
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="text-[10px] text-[#486174] tabular-nums pt-0.5 border-t border-[#eaf3fb]">
                    {t(lang, 'Illustrative 2030 disc.:', 'Scénario 2030 discr. :')}{' '}
                    <strong className="text-[#173044]">
                      {node.projected2030Disc !== null ? `~${formatPct(node.projected2030Disc, lang, 1)} (±1.5)` : '—'}
                    </strong>
                  </div>
                </button>
              );
            })}
          </div>

          {/* WCAG Accessible Table Alternative for the 4D Spatial View */}
          <details className="pt-3 border-t border-[#d3e1ed]">
            <summary className="cursor-pointer text-xs font-bold text-[#083c6b] hover:underline select-none">
              {t(
                lang,
                `Accessible 4D Data Table — All ${formatInt(nodes.length, 'en')} Plotted Organizations (Keyboard & Screen-Reader Alternative)`,
                `Tableau accessible des données 4D — ${formatInt(nodes.length, 'fr')} organisations affichées (alternative clavier et lecteur d’écran)`
              )}
            </summary>
            <div className="mt-3 overflow-x-auto border border-[#d3e1ed] rounded-lg">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-[#eaf3fb] border-b border-[#b9cad8] text-[#173044]">
                    <th scope="col" className="text-left py-2 px-3 font-bold">
                      {t(lang, 'Organization', 'Organisation')}
                    </th>
                    <th scope="col" className="text-right py-2 px-3 font-bold whitespace-nowrap">
                      {t(lang, 'CPA Staff (2025)', 'Effectif APC (2025)')}
                    </th>
                    <th scope="col" className="text-center py-2 px-3 font-bold whitespace-nowrap">
                      {t(lang, 'Elevated Layers', 'Couches élevées')}
                    </th>
                    <th scope="col" className="text-left py-2 px-3 font-bold">
                      {t(lang, 'Non-Colour Layer Summary', 'Résumé textuel des couches')}
                    </th>
                    <th scope="col" className="text-right py-2 px-3 font-bold whitespace-nowrap">
                      {t(lang, 'Illustrative 2030 Disc.', 'Scénario 2030 discr.')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#d3e1ed]">
                  {[...nodes]
                    .sort(
                      (a, b) =>
                        countHotLayers(b) - countHotLayers(a) ||
                        (b.employees ?? 0) - (a.employees ?? 0)
                    )
                    .map((node) => {
                      const hot = countHotLayers(node);
                      const elevatedNames = LAYER_META.filter((l) => node.layers[l.key] >= 0.62).map((l) =>
                        lang === 'fr' ? l.shortFr : l.shortEn
                      );
                      const deptRec = departments.find((d) => d.id === node.deptId);
                      const acro = getDeptAcronym(deptRec?.acronym, lang);
                      return (
                        <tr key={`tbl-${node.deptId}`} className="hover:bg-[#f7fafd]">
                          <td className="py-2 px-3">
                            <button
                              type="button"
                              onClick={() => onOpenDepartment(node.deptId)}
                              className="text-left font-semibold text-[#083c6b] hover:underline cursor-pointer"
                            >
                              {lang === 'fr' ? node.nameFr : node.name}
                              {acro ? ` (${acro})` : ''}
                            </button>
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums text-[#2d4d65]">
                            {node.employees !== null ? formatInt(node.employees, lang) : t(lang, 'Not in CPA', 'Hors APC')}
                          </td>
                          <td className="py-2 px-3 text-center font-mono font-bold tabular-nums">
                            <span className={hot >= 3 ? 'text-[#9c3442]' : 'text-[#083c6b]'}>
                              {hot >= 3 ? '▲ ' : hot >= 1 ? '◆ ' : '○ '}
                              {hot}/5
                            </span>
                          </td>
                          <td className="py-2 px-3 text-[#2d4d65]">
                            {elevatedNames.length > 0
                              ? elevatedNames.join(' · ')
                              : t(lang, 'None elevated above threshold', 'Aucune couche au-dessus du seuil')}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums text-[#173044]">
                            {node.projected2030Disc !== null
                              ? `~${formatPct(node.projected2030Disc, lang, 1)} (±1.5)`
                              : '—'}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </details>
        </div>
      </section>
    </div>
  );
}
