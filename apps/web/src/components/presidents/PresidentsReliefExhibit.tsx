'use client';

/**
 * Interactive 3D Presidential Archival Ribbon Table for `/presidents`.
 *
 * Uses Blender-authored beveled architectural geometry (`exhibit-kit.glb`) and locally hosted
 * archival portraits inside a live 60fps Three.js WebGL exhibition table:
 * - 45 front-facing museum-matted presidential portraits standing along a brushed-copper rail
 * - 12 continuous sculpted policy ribbons (`Freedom` through `Health`) showing era emergence,
 *   durable Constitutional/Statutory teal terraces with brass medallions, reversible Executive
 *   copper fins, and cleanly recessed oxblood harm inlays
 * - Carved 55-year Jim Crow trough (`1877 to 1933`), riveted iron enslavement foundation channel
 *   breaking at `1865`, and detached Modern HBCU Fiscal Apron (`2001 to present`)
 * - Live `Structural` <-> `Equal weight` 3D physical morphing, 12-domain isolation, hover raycast,
 *   light/dark theme sync, mobile 1-finger horizontal touch scrubbing, and non-WebGL / reduced-motion fallback.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import type * as ThreeTypes from 'three';
import type { GLTFLoader as GLTFLoaderType } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { PRESIDENTS_RELIEF_MEDIA } from '../../lib/exhibit-media';
import type { PresidentialContextEntry } from '../../lib/presidents/presidential-context';
import {
  IMPACT_VECTORS,
  VECTOR_DOMAIN_WEIGHTS,
  formatSignedScore,
  selectScoreView,
  type ImpactVectorKey,
  type PresidentialScoreBreakdown,
  type ScoringLens,
} from '../../lib/presidents/presidential-scoring';
import {
  formatUsdCompact,
  listModernComparableAdministrations,
  type ModernFiscalComparisonRow,
} from '../../lib/presidents/presidential-funding';
import { ExhibitFullscreenButton, useExhibitFullscreen } from '../patterns/ExpandableExhibit';

void React;

export type RibbonPresidentItem = {
  readonly entry: PresidentialContextEntry;
  readonly scorecard?: PresidentialScoreBreakdown | undefined;
};

type CameraMode = 'glide' | 'plan' | 'fiscal';

type HoverPayload = {
  readonly x: number;
  readonly y: number;
  readonly tone: 'adv' | 'harm' | 'neutral';
  readonly kicker: string;
  readonly title: string;
  readonly meta: string;
};

type InteractiveUserData =
  | { readonly kind: 'president'; readonly presIdx: number }
  | { readonly kind: 'enslavement'; readonly presIdx: number }
  | {
      readonly kind: 'cell';
      readonly presIdx: number;
      readonly track: number;
      readonly vector: ImpactVectorKey;
    }
  | {
      readonly kind: 'fiscal';
      readonly presIdx: number;
      readonly series: string;
      readonly amount: number;
      readonly perYr: boolean;
    };

const STEP_X = 2.75;
const TRACK_STEP_Z = 0.64;
const TRACK_Z0 = 1.45;
const RAIL_Z = 2.85;
const IRON_Z = 4.25;
const FISCAL_Z = -7.05;

const MAJOR_SLUGS = new Set([
  'george-washington',
  'abraham-lincoln',
  'rutherford-b-hayes',
  'franklin-d-roosevelt',
  'lyndon-b-johnson',
  'ronald-reagan',
  'donald-trump',
]);

const ERA_STOPS: readonly {
  readonly slug: string;
  readonly year: string;
  readonly label: string;
}[] = [
  { slug: 'george-washington', year: '1789', label: 'Founding' },
  { slug: 'abraham-lincoln', year: '1861', label: 'Recon.' },
  { slug: 'rutherford-b-hayes', year: '1877', label: 'Jim Crow' },
  { slug: 'franklin-d-roosevelt', year: '1933', label: 'Modern' },
  { slug: 'lyndon-b-johnson', year: '1964', label: 'Civil Rts' },
  { slug: 'ronald-reagan', year: '1981', label: 'Pendulum' },
];

const SHORT_CELL_LABELS: Readonly<Record<ImpactVectorKey, string>> = {
  freedom: 'Freedom',
  voting: 'Voting',
  civil_rights: 'Civ. Rts',
  justice: 'Justice',
  courts: 'Courts',
  housing: 'Housing',
  education: 'Educ.',
  labor: 'Labor',
  funding: 'Funding',
  military: 'Military',
  representation: 'Cabinet',
  health: 'Health',
};

const ERA_HEADINGS: Readonly<Record<string, string>> = {
  founding_antebellum: 'Founding & Slavery · 1789 to 1860',
  civil_war_reconstruction: 'Civil War & Reconstruction · 1861 to 1877',
  jim_crow: 'Jim Crow Recess · 1877 to 1933',
  modern: 'Modern Federal Era · 1933 to Present',
};

const TIER_LABELS: Readonly<Record<string, string>> = {
  constitutional: 'Constitutional (2.0x)',
  statutory_judicial: 'Statutory / Judicial (1.5x)',
  executive_admin: 'Executive / Admin (0.75x)',
  symbolic_conduct: 'Symbolic / Conduct (0.4x)',
};

function readTheme(): 'light' | 'dark' {
  if (typeof document === 'undefined') return 'light';
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}

function portraitAssetUrl(slug: string): string {
  return `${PRESIDENTS_RELIEF_MEDIA}/p-${slug}.webp`;
}

function compactOrdinal(entry: PresidentialContextEntry): string {
  const raw = entry.positionLabel?.trim();
  if (!raw) return `#${entry.position}`;
  return raw;
}

export function PresidentsReliefExhibit({
  items,
  lens = 'structural',
  focusedSlug = null,
  compact = false,
  onInspect,
}: {
  readonly items: readonly RibbonPresidentItem[];
  readonly lens?: ScoringLens | undefined;
  readonly focusedSlug?: string | null | undefined;
  readonly compact?: boolean | undefined;
  readonly onInspect: (slug: string, vector?: ImpactVectorKey | null) => void;
}) {
  // Always order chronologically (1789 Washington -> Present) along the physical 237-year table.
  const ordered = useMemo(
    () =>
      [...items].sort(
        (a, b) => a.entry.position - b.entry.position || a.entry.termStart - b.entry.termStart,
      ),
    [items],
  );

  const fiscalRows = useMemo(() => listModernComparableAdministrations(), []);

  // Default arrival on Abraham Lincoln / LBJ or George Washington? Start at 1789 Founding
  // (or jump cleanly whenever focusedSlug changes from the Index ledger!).
  const [activeIdx, setActiveIdx] = useState(0);
  const [camMode, setCamMode] = useState<CameraMode>('glide');
  const [activeDomain, setActiveDomain] = useState<number | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [webglReady, setWebglReady] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const [hoverTip, setHoverTip] = useState<HoverPayload | null>(null);

  const ribbonRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const ticksRef = useRef<HTMLDivElement | null>(null);
  const isScrubbingRef = useRef(false);
  const {
    expanded: isFullscreen,
    exit: exitFullscreen,
    toggle: toggleFullscreen,
    triggerRef: fsTriggerRef,
  } = useExhibitFullscreen(ribbonRef);

  // Mutable animation refs read inside the 60fps Three.js loop without recreating the WebGL context
  const stateRef = useRef({
    targetPos: 0,
    currentPos: 0,
    activeIdx: 0,
    lens: lens as ScoringLens,
    camMode: 'glide' as CameraMode,
    activeDomain: null as number | null,
    theme: 'light' as 'light' | 'dark',
    targetYaw: 0,
    targetPitch: 0,
    orbitYaw: 0,
    orbitPitch: 0,
    reducedMotion: false,
  });

  stateRef.current.lens = lens;
  stateRef.current.camMode = camMode;
  stateRef.current.activeDomain = activeDomain;
  stateRef.current.theme = theme;

  const handleInspect = (slug: string, vector: ImpactVectorKey | null = null) => {
    if (isFullscreen) {
      exitFullscreen();
    }
    onInspect(slug, vector);
  };

  const onInspectRef = useRef(handleInspect);
  onInspectRef.current = handleInspect;

  // Watch document data-theme so light/dark toggle switches 3D studio lighting immediately
  useEffect(() => {
    const syncTheme = () => {
      const next = readTheme();
      setTheme(next);
      stateRef.current.theme = next;
    };
    syncTheme();
    const obs = new MutationObserver(syncTheme);
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
    return () => obs.disconnect();
  }, []);

  // Jump smoothly when a reader selects a president from the Index ledger below
  useEffect(() => {
    if (!focusedSlug) return;
    const idx = ordered.findIndex((it) => it.entry.slug === focusedSlug);
    if (idx >= 0) {
      stateRef.current.targetPos = idx;
      if (stateRef.current.reducedMotion) {
        stateRef.current.currentPos = idx;
      }
      setActiveIdx(idx);
    }
  }, [focusedSlug, ordered]);

  const glideTo = (idx: number) => {
    if (ordered.length === 0) return;
    const clamped = Math.max(0, Math.min(ordered.length - 1, idx));
    stateRef.current.targetPos = clamped;
    if (stateRef.current.reducedMotion || webglFailed) {
      stateRef.current.currentPos = clamped;
      stateRef.current.activeIdx = clamped;
      setActiveIdx(clamped);
    }
  };

  const jumpToSlug = (slug: string) => {
    const idx = ordered.findIndex((it) => it.entry.slug === slug);
    if (idx >= 0) {
      setCamMode('glide');
      stateRef.current.targetYaw = 0;
      stateRef.current.targetPitch = 0;
      glideTo(idx);
    }
  };

  const stepDomainAct = (dir: -1 | 1) => {
    if (activeDomain === null) return;
    const vecKey = IMPACT_VECTORS[activeDomain]?.key;
    if (!vecKey) return;
    for (let i = activeIdx + dir; i >= 0 && i < ordered.length; i += dir) {
      const cell = ordered[i]?.scorecard?.cellsByKey[vecKey];
      if (cell && typeof cell.state === 'number') {
        glideTo(i);
        return;
      }
    }
  };

  // ---- LIVE 60FPS THREE.JS + BLENDER GLB ARCHIVAL RIBBON TABLE ----
  useEffect(() => {
    const container = stageRef.current;
    if (!container || ordered.length === 0 || typeof window === 'undefined') return;

    let cancelled = false;
    let cleanup: (() => void) | undefined;

    stateRef.current.reducedMotion =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    async function mountThree() {
      let THREE: typeof ThreeTypes;
      let GLTFLoaderCtor: typeof GLTFLoaderType;
      try {
        THREE = await import('three');
        const loaderMod = await import('three/examples/jsm/loaders/GLTFLoader.js');
        GLTFLoaderCtor = loaderMod.GLTFLoader;
      } catch {
        if (!cancelled) setWebglFailed(true);
        return;
      }
      if (cancelled || !container) return;

      let renderer: ThreeTypes.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: true,
          powerPreference: 'high-performance',
        });
      } catch {
        if (!cancelled) setWebglFailed(true);
        return;
      }

      const initW = Math.max(320, container.clientWidth);
      const initH = Math.max(260, container.clientHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(initW, initH);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.02;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.domElement.className = 'bs-ribbon__canvas';
      container.replaceChildren(renderer.domElement);

      const scene = new THREE.Scene();
      const isDarkInit = stateRef.current.theme === 'dark';
      scene.background = new THREE.Color(isDarkInit ? '#11100e' : '#f3ede2');
      scene.fog = new THREE.Fog(isDarkInit ? '#11100e' : '#f3ede2', 26, 82);

      const camera = new THREE.PerspectiveCamera(35, initW / initH, 0.2, 220);

      const hemiLight = new THREE.HemisphereLight('#fffaf0', '#d8cebe', isDarkInit ? 0.72 : 1.22);
      scene.add(hemiLight);

      const sunLight = new THREE.DirectionalLight('#fff5e4', isDarkInit ? 2.35 : 1.95);
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(initW < 640 ? 1024 : 2048, initW < 640 ? 1024 : 2048);
      sunLight.shadow.camera.near = 2;
      sunLight.shadow.camera.far = 65;
      const sd = 20;
      sunLight.shadow.camera.left = -sd;
      sunLight.shadow.camera.right = sd;
      sunLight.shadow.camera.top = sd;
      sunLight.shadow.camera.bottom = -sd;
      sunLight.shadow.bias = -0.0005;
      sunLight.shadow.normalBias = 0.02;
      scene.add(sunLight);
      scene.add(sunLight.target);

      const fillLight = new THREE.DirectionalLight('#e2ecf8', 0.65);
      fillLight.position.set(16, 16, -20);
      scene.add(fillLight);

      // Subtle procedural travertine grain texture
      const grainCanvas = document.createElement('canvas');
      grainCanvas.width = 256;
      grainCanvas.height = 256;
      const gg = grainCanvas.getContext('2d');
      if (gg) {
        const img = gg.createImageData(256, 256);
        for (let i = 0; i < img.data.length; i += 4) {
          const v = 122 + Math.floor((Math.random() - 0.5) * 22);
          img.data[i] = v;
          img.data[i + 1] = v;
          img.data[i + 2] = v;
          img.data[i + 3] = 255;
        }
        gg.putImageData(img, 0, 0);
      }
      const grainTex = new THREE.CanvasTexture(grainCanvas);
      grainTex.wrapS = grainTex.wrapT = THREE.RepeatWrapping;
      grainTex.repeat.set(24, 6);

      // Load Blender-authored beveled GLB meshes (`StoneBlock`, `ConstSeal`, `IronPlate`)
      const gltfLoader = new GLTFLoaderCtor();
      const kit: Record<string, ThreeTypes.BufferGeometry> = await new Promise((resolve) => {
        gltfLoader.load(
          `${PRESIDENTS_RELIEF_MEDIA}/exhibit-kit.glb`,
          (gltf) => {
            const map: Record<string, ThreeTypes.BufferGeometry> = {};
            gltf.scene.traverse((obj) => {
              if ((obj as ThreeTypes.Mesh).isMesh) {
                const m = obj as ThreeTypes.Mesh;
                map[m.name] = m.geometry;
              }
            });
            resolve(map);
          },
          undefined,
          () => resolve({}),
        );
      });
      if (cancelled) {
        renderer.domElement.remove();
        renderer.dispose();
        return;
      }

      const geoBlock = kit.StoneBlock ?? new THREE.BoxGeometry(1, 1, 1);
      const geoSeal = kit.ConstSeal ?? new THREE.CylinderGeometry(0.12, 0.13, 0.03, 24);
      const geoIron = kit.IronPlate ?? new THREE.BoxGeometry(1, 0.14, 0.62);

      const MATS = {
        ground: new THREE.MeshStandardMaterial({
          color: isDarkInit ? '#11100e' : '#f3ede2',
          roughness: 0.96,
          metalness: 0.0,
        }),
        table: new THREE.MeshStandardMaterial({
          color: isDarkInit ? '#1f1c18' : '#eae1d3',
          roughness: 0.9,
          metalness: 0.0,
          bumpMap: grainTex,
          bumpScale: 0.012,
        }),
        recess: new THREE.MeshStandardMaterial({
          color: isDarkInit ? '#141210' : '#d0c4b1',
          roughness: 0.94,
          metalness: 0.0,
          bumpMap: grainTex,
          bumpScale: 0.014,
        }),
        groove: new THREE.MeshStandardMaterial({
          color: isDarkInit ? '#2c2722' : '#c4b8a5',
          roughness: 0.92,
          metalness: 0.04,
        }),
        ironChannel: new THREE.MeshStandardMaterial({
          color: '#2b2723',
          roughness: 0.86,
          metalness: 0.12,
        }),
        ironOffice: new THREE.MeshStandardMaterial({
          color: '#1b1816',
          roughness: 0.68,
          metalness: 0.28,
        }),
        ironPrior: new THREE.MeshStandardMaterial({
          color: '#524b43',
          roughness: 0.8,
          metalness: 0.16,
        }),
        copper: new THREE.MeshStandardMaterial({
          color: '#a85226',
          roughness: 0.34,
          metalness: 0.78,
        }),
        brass: new THREE.MeshStandardMaterial({
          color: '#c4753d',
          roughness: 0.28,
          metalness: 0.86,
        }),
        frameWood: new THREE.MeshStandardMaterial({
          color: isDarkInit ? '#3a342e' : '#24201c',
          roughness: 0.76,
          metalness: 0.08,
        }),
        matPaper: new THREE.MeshStandardMaterial({
          color: '#faf6ee',
          roughness: 0.94,
          metalness: 0.0,
        }),
        threadIdle: new THREE.MeshStandardMaterial({
          color: isDarkInit ? '#3d3730' : '#c2b7a6',
          roughness: 0.86,
          metalness: 0.08,
        }),
        fiscalBase: new THREE.MeshStandardMaterial({
          color: '#23594f',
          roughness: 0.8,
          metalness: 0.06,
        }),
        fiscalEd: new THREE.MeshStandardMaterial({
          color: '#42786e',
          roughness: 0.82,
          metalness: 0.05,
        }),
        fiscalEm: new THREE.MeshStandardMaterial({
          color: '#b85c2b',
          roughness: 0.38,
          metalness: 0.65,
        }),
        fiscalDebt: new THREE.MeshStandardMaterial({
          color: '#7d4a32',
          roughness: 0.52,
          metalness: 0.45,
        }),
      };

      const makeCellMat = (state: number, tier: string) => {
        let hex = '#b8ad9b';
        let metal = 0.04;
        let rough = 0.84;
        if (state === 0) {
          hex = '#b56834';
          metal = 0.2;
          rough = 0.66;
        } else if (state > 0) {
          if (tier === 'constitutional') {
            hex = '#1f5349';
            rough = 0.76;
            metal = 0.08;
          } else if (tier === 'statutory_judicial') {
            hex = '#387267';
            rough = 0.8;
          } else if (tier === 'executive_admin') {
            hex = '#c8733d';
            rough = 0.34;
            metal = 0.78;
          } else {
            hex = '#7ea398';
            rough = 0.86;
          }
        } else {
          if (tier === 'constitutional') {
            hex = '#7c241c';
            rough = 0.82;
            metal = 0.06;
          } else if (tier === 'statutory_judicial') {
            hex = '#9d3a2e';
            rough = 0.84;
          } else if (tier === 'executive_admin') {
            hex = '#c96856';
            rough = 0.52;
            metal = 0.38;
          } else {
            hex = '#b56c5e';
            rough = 0.86;
          }
        }
        return new THREE.MeshStandardMaterial({
          color: hex,
          roughness: rough,
          metalness: metal,
          transparent: true,
          opacity: 1.0,
        });
      };

      const N = ordered.length;
      const totalX = N * STEP_X;
      const centerX = (N - 1) * STEP_X * 0.5;
      const tableGroup = new THREE.Group();
      scene.add(tableGroup);

      const groundMesh = new THREE.Mesh(new THREE.PlaneGeometry(560, 560), MATS.ground);
      groundMesh.rotation.x = -Math.PI / 2;
      groundMesh.position.set(centerX, -0.34, 0);
      groundMesh.receiveShadow = true;
      tableGroup.add(groundMesh);

      const addSlab = (
        mat: ThreeTypes.Material,
        x: number,
        y: number,
        z: number,
        sx: number,
        sy: number,
        sz: number,
        cast = true,
      ) => {
        const m = new THREE.Mesh(geoBlock, mat);
        m.position.set(x, y, z);
        m.scale.set(sx, sy, sz);
        m.castShadow = cast;
        m.receiveShadow = true;
        tableGroup.add(m);
        return m;
      };

      addSlab(MATS.recess, centerX, -0.22, -0.8, totalX + 4.8, 0.2, 11.8, false);
      addSlab(MATS.table, centerX, -0.05, 2.86, totalX + 4.4, 0.24, 1.98);
      addSlab(MATS.table, centerX, -0.05, 4.84, totalX + 4.4, 0.24, 0.48);

      // Split 12-track deck around carved Jim Crow recess (indices where era.id === 'jim_crow')
      const jcStart = ordered.findIndex((it) => it.scorecard?.era.id === 'jim_crow');
      const jcEndExclusive =
        jcStart >= 0
          ? ordered.findIndex((it, idx) => idx > jcStart && it.scorecard?.era.id !== 'jim_crow')
          : -1;
      const leftEnd = -0.5 * STEP_X - 2.2;
      const rightEnd = (N - 0.5) * STEP_X + 2.2;

      if (jcStart >= 0 && jcEndExclusive > jcStart) {
        const jcX0 = (jcStart - 0.48) * STEP_X;
        const jcX1 = (jcEndExclusive - 0.48) * STEP_X;
        const lW = jcX0 - leftEnd;
        addSlab(MATS.table, leftEnd + lW * 0.5, -0.05, -2.02, lW, 0.24, 7.8);
        const rW = rightEnd - jcX1;
        addSlab(MATS.table, jcX1 + rW * 0.5, -0.05, -2.02, rW, 0.24, 7.8);
        addSlab(MATS.table, (jcX0 + jcX1) * 0.5, -0.05, -6.02, jcX1 - jcX0 + 0.1, 0.24, 0.36);
        for (let i = jcStart; i < jcEndExclusive; i++) {
          addSlab(MATS.groove, i * STEP_X, -0.105, -2.02, 0.045, 0.025, 7.5, false);
        }
      } else {
        addSlab(MATS.table, centerX, -0.05, -2.02, totalX + 4.4, 0.24, 7.8);
      }

      // Iron enslavement channel through Reconstruction
      const hayesIdx = ordered.findIndex((it) => it.entry.slug === 'rutherford-b-hayes');
      const lincolnIdx = ordered.findIndex((it) => it.entry.slug === 'abraham-lincoln');
      const ensEnd = (hayesIdx >= 0 ? hayesIdx + 0.45 : Math.min(N - 1, 18) + 0.45) * STEP_X;
      const ensStart = -0.55 * STEP_X;
      addSlab(
        MATS.ironChannel,
        ensStart + (ensEnd - ensStart) * 0.5,
        -0.1,
        IRON_Z,
        ensEnd - ensStart,
        0.14,
        0.78,
        false,
      );
      if (rightEnd > ensEnd) {
        addSlab(
          MATS.table,
          ensEnd + (rightEnd - ensEnd) * 0.5,
          -0.05,
          IRON_Z,
          rightEnd - ensEnd,
          0.24,
          0.82,
        );
      }

      // Central copper rail + era expansion joints + 1865 abolition copper break
      addSlab(MATS.copper, centerX, 0.084, RAIL_Z, totalX + 3.4, 0.032, 0.1);
      for (const slug of [
        'abraham-lincoln',
        'james-a-garfield',
        'franklin-d-roosevelt',
        'lyndon-b-johnson',
      ]) {
        const idxDiv = ordered.findIndex((it) => it.entry.slug === slug);
        if (idxDiv > 0) {
          addSlab(MATS.copper, (idxDiv - 0.5) * STEP_X, 0.088, -0.65, 0.07, 0.038, 11.1);
        }
      }
      if (lincolnIdx >= 0) {
        addSlab(MATS.copper, (lincolnIdx + 0.5) * STEP_X, 0.02, IRON_Z, 0.12, 0.18, 0.96);
      }

      // 12 continuous domain threads
      const trackThreads: { mat: ThreeTypes.MeshStandardMaterial; track: number }[] = [];
      IMPACT_VECTORS.forEach((vec, j) => {
        const z = TRACK_Z0 - j * TRACK_STEP_Z;
        const firstApp = ordered.findIndex(
          (it) => it.scorecard?.cellsByKey[vec.key]?.state !== 'not_applicable',
        );
        const startX = Math.max(0, firstApp) * STEP_X - 0.45;
        const endX = (N - 1) * STEP_X + 0.45;
        const len = Math.max(1, endX - startX);
        const mat = MATS.threadIdle.clone();
        const ribbon = new THREE.Mesh(geoBlock, mat);
        ribbon.position.set(startX + len * 0.5, 0.08, z);
        ribbon.scale.set(len, 0.022, 0.14);
        ribbon.receiveShadow = true;
        tableGroup.add(ribbon);
        trackThreads.push({ mat, track: j });
        addSlab(
          MATS.groove,
          centerX,
          0.068,
          z + TRACK_STEP_Z * 0.5,
          totalX + 2.0,
          0.01,
          0.02,
          false,
        );
      });

      const interactables: ThreeTypes.Object3D[] = [];
      type RibbonNode = {
        mesh: ThreeTypes.Mesh;
        mat: ThreeTypes.MeshStandardMaterial;
        seal: ThreeTypes.Mesh | null;
        cap: ThreeTypes.Mesh | null;
        track: number;
        state: number;
        deckY: number;
        structH: number;
        equalH: number;
        structW: number;
        equalW: number;
        depthZ: number;
        curH: number;
        curW: number;
        curHover: number;
        curOpacity: number;
      };
      const ribbonNodes: RibbonNode[] = [];
      const portraitFrames: {
        root: ThreeTypes.Group;
        activeRim: ThreeTypes.Mesh;
        curScale: number;
        idx: number;
      }[] = [];

      const texLoader = new THREE.TextureLoader();

      const makeNameplateTex = (name: string, year: string) => {
        const c = document.createElement('canvas');
        c.width = 320;
        c.height = 84;
        const g = c.getContext('2d');
        if (g) {
          g.fillStyle = '#faf6ee';
          g.fillRect(0, 0, 320, 84);
          g.fillStyle = '#9c4b23';
          g.fillRect(0, 0, 320, 5);
          g.fillStyle = '#221f1b';
          g.font = '700 26px system-ui, -apple-system, sans-serif';
          g.textAlign = 'center';
          const short = name.length > 18 ? name.replace(/^(\w+)\s+\w+\.\s+/, '$1. ') : name;
          g.fillText(short, 160, 40);
          g.fillStyle = '#6b6257';
          g.font = '600 20px ui-monospace, monospace';
          g.fillText(year, 160, 68);
        }
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
      };

      ordered.forEach((item, i) => {
        const { entry, scorecard } = item;
        const x = i * STEP_X;
        const isJC = scorecard?.era.id === 'jim_crow';
        const deckY = isJC ? -0.11 : 0.072;

        // Front-facing matted portrait frame
        const easelRoot = new THREE.Group();
        easelRoot.position.set(x, 0.08, RAIL_Z);
        easelRoot.rotation.y = THREE.MathUtils.degToRad(-24);
        tableGroup.add(easelRoot);

        const basePed = new THREE.Mesh(geoBlock, MATS.frameWood);
        basePed.position.set(0, 0.035, 0);
        basePed.scale.set(0.98, 0.07, 0.24);
        basePed.castShadow = true;
        basePed.receiveShadow = true;
        easelRoot.add(basePed);

        const frameTilt = new THREE.Group();
        frameTilt.position.set(0, 0.07, 0);
        frameTilt.rotation.x = THREE.MathUtils.degToRad(-14);
        easelRoot.add(frameTilt);

        const frameBack = new THREE.Mesh(geoBlock, MATS.frameWood);
        frameBack.position.set(0, 0.62, -0.028);
        frameBack.scale.set(0.96, 1.24, 0.055);
        frameBack.castShadow = true;
        frameBack.receiveShadow = true;
        frameBack.userData = { kind: 'president', presIdx: i } satisfies InteractiveUserData;
        frameTilt.add(frameBack);
        interactables.push(frameBack);

        const matBoard = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 1.14), MATS.matPaper);
        matBoard.position.set(0, 0.62, 0.003);
        frameTilt.add(matBoard);

        const pTex = texLoader.load(portraitAssetUrl(entry.slug));
        pTex.colorSpace = THREE.SRGBColorSpace;
        pTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        const photoPlane = new THREE.Mesh(
          new THREE.PlaneGeometry(0.76, 0.88),
          new THREE.MeshStandardMaterial({ map: pTex, roughness: 0.84, metalness: 0.0 }),
        );
        photoPlane.position.set(0, 0.71, 0.008);
        photoPlane.userData = { kind: 'president', presIdx: i } satisfies InteractiveUserData;
        frameTilt.add(photoPlane);
        interactables.push(photoPlane);

        const yrStr = entry.slug === 'donald-trump' ? '2017/25' : String(entry.termStart);
        const namePlane = new THREE.Mesh(
          new THREE.PlaneGeometry(0.78, 0.2),
          new THREE.MeshBasicMaterial({ map: makeNameplateTex(entry.title, yrStr) }),
        );
        namePlane.position.set(0, 0.16, 0.008);
        frameTilt.add(namePlane);

        const activeRim = new THREE.Mesh(geoBlock, MATS.copper);
        activeRim.position.set(0, 0.04, 0.13);
        activeRim.scale.set(0.96, 0.032, 0.025);
        activeRim.visible = false;
        easelRoot.add(activeRim);
        portraitFrames.push({ root: easelRoot, activeRim, curScale: 1.0, idx: i });

        // Enslavement iron plate
        if (
          scorecard?.enslavementFlag === 'enslaved_in_office' ||
          scorecard?.enslavementFlag === 'enslaved_before_office'
        ) {
          const isOff = scorecard.enslavementFlag === 'enslaved_in_office';
          const plate = new THREE.Mesh(geoIron, isOff ? MATS.ironOffice : MATS.ironPrior);
          plate.position.set(x, isOff ? 0.015 : -0.02, IRON_Z);
          plate.scale.set(STEP_X * 0.84, isOff ? 1.0 : 0.62, 1.0);
          plate.castShadow = true;
          plate.receiveShadow = true;
          plate.userData = { kind: 'enslavement', presIdx: i } satisfies InteractiveUserData;
          tableGroup.add(plate);
          interactables.push(plate);
          if (isOff) {
            for (const rx of [-0.78, 0.78]) {
              const rivet = new THREE.Mesh(geoSeal, MATS.copper);
              rivet.position.set(x + rx, 0.092, IRON_Z);
              rivet.scale.set(0.28, 0.55, 0.28);
              tableGroup.add(rivet);
            }
          }
        }

        // 12 Policy Ribbon nodes
        scorecard?.cells.forEach((cell, j) => {
          const st = cell.state;
          if (typeof st !== 'number') return;
          const z = TRACK_Z0 - j * TRACK_STEP_Z;
          const tier = cell.instrument?.tier ?? 'executive_admin';
          const isExec = tier === 'executive_admin';
          const isConst = tier === 'constitutional';

          let structH: number;
          let equalH: number;
          const wp = Math.abs(cell.weightedPoints ?? 0);
          if (st === 0) {
            structH = 0.09;
            equalH = 0.09;
          } else if (st > 0) {
            structH = Math.min(0.56, Math.max(0.11, wp * 0.088));
            equalH = Math.abs(st) * 0.18;
          } else {
            structH = Math.min(0.11, Math.max(0.045, wp * 0.018));
            equalH = Math.abs(st) * 0.042;
          }

          const structW = isConst
            ? STEP_X * 0.94
            : tier === 'statutory_judicial'
              ? STEP_X * 0.82
              : isExec
                ? STEP_X * 0.46
                : STEP_X * 0.34;
          const equalW = STEP_X * 0.74;
          const depthZ = isExec
            ? TRACK_STEP_Z * 0.36
            : st < 0
              ? TRACK_STEP_Z * 0.72
              : TRACK_STEP_Z * 0.62;

          const mat = makeCellMat(st, tier);
          const mesh = new THREE.Mesh(geoBlock, mat);
          mesh.castShadow = st >= 0;
          mesh.receiveShadow = true;
          mesh.position.set(x, st < 0 ? deckY + structH * 0.32 : deckY + structH * 0.5, z);
          mesh.scale.set(structW, structH, depthZ);
          mesh.userData = {
            kind: 'cell',
            presIdx: i,
            track: j,
            vector: cell.vector,
          } satisfies InteractiveUserData;
          tableGroup.add(mesh);
          interactables.push(mesh);

          let seal: ThreeTypes.Mesh | null = null;
          if (isConst && st > 0) {
            seal = new THREE.Mesh(geoSeal, MATS.brass);
            seal.position.set(x, deckY + structH + 0.016, z);
            seal.scale.set(0.85, 0.85, 0.85);
            seal.castShadow = true;
            tableGroup.add(seal);
          }

          let cap: ThreeTypes.Mesh | null = null;
          if (isExec && st !== 0) {
            cap = new THREE.Mesh(geoBlock, MATS.copper);
            cap.position.set(x, deckY + structH + 0.016, z);
            cap.scale.set(structW + 0.02, 0.026, depthZ + 0.02);
            tableGroup.add(cap);
          }

          ribbonNodes.push({
            mesh,
            mat,
            seal,
            cap,
            track: j,
            state: st,
            deckY,
            structH,
            equalH,
            structW,
            equalW,
            depthZ,
            curH: structH,
            curW: structW,
            curHover: 0,
            curOpacity: 1,
          });
        });
      });

      // Detached Modern Fiscal Apron (2001 to present)
      const fiscalBySlug = new Map<string, ModernFiscalComparisonRow>(
        fiscalRows.map((r) => [r.slug, r]),
      );
      const fiscalIndices = ordered
        .map((it, i) => (fiscalBySlug.has(it.entry.slug) ? i : -1))
        .filter((i) => i >= 0);

      if (fiscalIndices.length > 0) {
        const fMinX = Math.min(...fiscalIndices) * STEP_X - 1.2;
        const fMaxX = Math.max(...fiscalIndices) * STEP_X + 1.2;
        addSlab(MATS.recess, (fMinX + fMaxX) * 0.5, -0.08, FISCAL_Z, fMaxX - fMinX, 0.18, 2.25);
        addSlab(
          MATS.copper,
          (fMinX + fMaxX) * 0.5,
          0.02,
          FISCAL_Z,
          fMaxX - fMinX - 0.2,
          0.025,
          0.06,
          false,
        );

        const usdScale = 1.25 / 1e9;
        for (const idx of fiscalIndices) {
          const it = ordered[idx]!;
          const row = fiscalBySlug.get(it.entry.slug)!;
          const x = idx * STEP_X;
          const addF = (
            mat: ThreeTypes.Material,
            dx: number,
            dz: number,
            amount: number,
            series: string,
            perYr: boolean,
          ) => {
            const h = Math.max(0.12, amount * usdScale);
            const m = new THREE.Mesh(geoBlock, mat);
            m.position.set(x + dx, 0.02 + h * 0.5, FISCAL_Z + dz);
            m.scale.set(0.54, h, 0.6);
            m.castShadow = true;
            m.userData = {
              kind: 'fiscal',
              presIdx: idx,
              series,
              amount,
              perYr,
            } satisfies InteractiveUserData;
            tableGroup.add(m);
            interactables.push(m);
          };
          addF(
            MATS.fiscalBase,
            -0.34,
            0.52,
            row.annualizedNcsesRealUsd,
            'Multi-Agency S&E Recurring',
            true,
          );
          if (row.annualizedEdBaselineRealUsd) {
            addF(
              MATS.fiscalEd,
              0.34,
              0.52,
              row.annualizedEdBaselineRealUsd,
              'ED Title III Recurring',
              true,
            );
          }
          if (row.isolatedEmergencyRealUsd > 0) {
            addF(
              MATS.fiscalEm,
              -0.34,
              -0.54,
              row.isolatedEmergencyRealUsd,
              it.entry.slug === 'donald-trump'
                ? 'One-Time CARES HEERF I'
                : 'One-Time ARP HEERF III',
              false,
            );
          }
          if (row.isolatedDebtDischargeRealUsd > 0) {
            addF(
              MATS.fiscalDebt,
              0.34,
              -0.54,
              row.isolatedDebtDischargeRealUsd,
              'One-Time HBCU Debt Discharge',
              false,
            );
          }
        }
      }

      // ---- INPUTS: WHEEL (DESKTOP), HORIZONTAL 1-FINGER TOUCH SWIPE (MOBILE), DRAG TILT & RAYCAST ----
      const raycaster = new THREE.Raycaster();
      const pointerNDC = new THREE.Vector2(-9, -9);
      let hoveredObj: ThreeTypes.Object3D | null = null;
      let pointerMoved = false;
      let isMouseDragging = false;
      let dragMoved = false;
      let lastPtr = { x: 0, y: 0 };
      let touchStart: {
        x: number;
        y: number;
        startPos: number;
        mode: 'undecided' | 'horiz' | 'vert';
      } | null = null;

      const canvasEl = renderer.domElement;

      const onWheel = (e: WheelEvent) => {
        // Only intercept horizontal wheel or explicit wheel while hovering inside the stage
        if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey) {
          e.preventDefault();
          const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
          stateRef.current.targetPos = Math.max(
            0,
            Math.min(N - 1, stateRef.current.targetPos + delta * 0.0048),
          );
        }
      };

      const onPointerDown = (e: PointerEvent) => {
        if (e.pointerType === 'touch') return;
        isMouseDragging = true;
        dragMoved = false;
        lastPtr = { x: e.clientX, y: e.clientY };
        container.classList.add('is-dragging');
      };

      const onPointerMove = (e: PointerEvent) => {
        if (e.pointerType === 'touch') return;
        const rect = canvasEl.getBoundingClientRect();
        pointerMoved = true;
        pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

        if (isMouseDragging) {
          const dx = e.clientX - lastPtr.x;
          const dy = e.clientY - lastPtr.y;
          if (Math.hypot(dx, dy) > 3) dragMoved = true;
          lastPtr = { x: e.clientX, y: e.clientY };
          if (e.shiftKey) {
            stateRef.current.targetYaw = Math.max(
              -0.55,
              Math.min(0.55, stateRef.current.targetYaw - dx * 0.003),
            );
            stateRef.current.targetPitch = Math.max(
              -0.3,
              Math.min(0.4, stateRef.current.targetPitch + dy * 0.0024),
            );
          } else {
            // Intuitive horizontal drag scrubs smoothly along the 237-year table!
            stateRef.current.targetPos = Math.max(
              0,
              Math.min(N - 1, stateRef.current.targetPos - dx * 0.016),
            );
            stateRef.current.targetPitch = Math.max(
              -0.26,
              Math.min(0.36, stateRef.current.targetPitch + dy * 0.0018),
            );
          }
          setHoverTip(null);
          return;
        }

        if (hoveredObj) {
          const ud = hoveredObj.userData as InteractiveUserData;
          const it = ordered[ud.presIdx];
          if (it) {
            const x = Math.min(rect.width - 260, Math.max(12, e.clientX - rect.left + 14));
            const y = Math.max(48, Math.min(rect.height - 64, e.clientY - rect.top));
            if (ud.kind === 'cell') {
              const c = it.scorecard?.cellsByKey[ud.vector];
              if (c?.assessment) {
                const st = typeof c.state === 'number' ? c.state : 0;
                setHoverTip({
                  x,
                  y,
                  tone: st > 0 ? 'adv' : st < 0 ? 'harm' : 'neutral',
                  kicker: `${it.entry.title} · ${c.label} (${c.domainWeight}x)`,
                  title: `${c.assessment.act} (${c.assessment.year})`,
                  meta: `${st > 0 ? `+${st}` : st} · ${TIER_LABELS[c.instrument?.tier ?? ''] ?? c.instrument?.label ?? ''} · Click to inspect`,
                });
              }
            } else if (ud.kind === 'president') {
              const sc = it.scorecard ? selectScoreView(it.scorecard, stateRef.current.lens) : null;
              setHoverTip({
                x,
                y,
                tone: 'neutral',
                kicker: `${compactOrdinal(it.entry)} · ${it.entry.eraLabel}`,
                title: `${it.entry.title}${sc ? ` (${formatSignedScore(sc.netIndex)})` : ''}`,
                meta: sc
                  ? `+${sc.advances} adv / -${sc.harms} harm · Click to inspect`
                  : 'Click to inspect',
              });
            } else if (ud.kind === 'enslavement') {
              setHoverTip({
                x,
                y,
                tone: 'harm',
                kicker: 'Foundation Stratum · Outside Score',
                title: `${it.entry.title} (${it.entry.eraLabel})`,
                meta:
                  it.scorecard?.enslavementFlag === 'enslaved_in_office'
                    ? 'Enslaved people while in office'
                    : 'Enslaved people prior to office',
              });
            } else if (ud.kind === 'fiscal') {
              setHoverTip({
                x,
                y,
                tone: 'neutral',
                kicker: 'Detached Modern Fiscal Apron (FY 2024 USD)',
                title: `${it.entry.title} · ${ud.series}`,
                meta: `${formatUsdCompact(ud.amount)}${ud.perYr ? ' / yr annualized' : ' one-time isolated relief'}`,
              });
            }
          }
        }
      };

      const onPointerUp = () => {
        if (isMouseDragging && !dragMoved && hoveredObj) {
          const ud = hoveredObj.userData as InteractiveUserData;
          const it = ordered[ud.presIdx];
          if (it) {
            stateRef.current.targetPos = ud.presIdx;
            if (ud.kind === 'cell') onInspectRef.current(it.entry.slug, ud.vector);
            else if (ud.kind === 'president') onInspectRef.current(it.entry.slug, null);
          }
        }
        isMouseDragging = false;
        container.classList.remove('is-dragging');
      };

      const onPointerLeave = () => {
        pointerMoved = false;
        hoveredObj = null;
        setHoverTip(null);
        container.classList.remove('is-hovering');
      };

      // Mobile-native 1-finger horizontal scrub (lets vertical page scroll work naturally!)
      const onTouchStart = (e: TouchEvent) => {
        if (e.touches.length !== 1) return;
        const t = e.touches[0]!;
        touchStart = {
          x: t.clientX,
          y: t.clientY,
          startPos: stateRef.current.targetPos,
          mode: 'undecided',
        };
      };

      const onTouchMove = (e: TouchEvent) => {
        if (!touchStart || e.touches.length !== 1) return;
        const t = e.touches[0]!;
        const dx = t.clientX - touchStart.x;
        const dy = t.clientY - touchStart.y;
        if (touchStart.mode === 'undecided' && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) {
          touchStart.mode = Math.abs(dx) >= Math.abs(dy) ? 'horiz' : 'vert';
        }
        if (touchStart.mode === 'horiz') {
          e.preventDefault();
          stateRef.current.targetPos = Math.max(
            0,
            Math.min(N - 1, touchStart.startPos - dx * 0.022),
          );
        }
      };

      const onTouchEnd = (e: TouchEvent) => {
        if (touchStart && touchStart.mode === 'undecided' && e.changedTouches.length === 1) {
          const t = e.changedTouches[0]!;
          const rect = canvasEl.getBoundingClientRect();
          const ndc = new THREE.Vector2(
            ((t.clientX - rect.left) / rect.width) * 2 - 1,
            -((t.clientY - rect.top) / rect.height) * 2 + 1,
          );
          raycaster.setFromCamera(ndc, camera);
          const hits = raycaster.intersectObjects(interactables, false);
          if (hits.length > 0) {
            const ud = hits[0]!.object.userData as InteractiveUserData;
            const it = ordered[ud.presIdx];
            if (it) {
              stateRef.current.targetPos = ud.presIdx;
              if (ud.kind === 'cell') onInspectRef.current(it.entry.slug, ud.vector);
              else if (ud.kind === 'president') onInspectRef.current(it.entry.slug, null);
            }
          }
        }
        touchStart = null;
      };

      canvasEl.addEventListener('wheel', onWheel, { passive: false });
      canvasEl.addEventListener('pointerdown', onPointerDown);
      canvasEl.addEventListener('pointermove', onPointerMove);
      canvasEl.addEventListener('pointerleave', onPointerLeave);
      window.addEventListener('pointerup', onPointerUp);
      canvasEl.addEventListener('touchstart', onTouchStart, { passive: true });
      canvasEl.addEventListener('touchmove', onTouchMove, { passive: false });
      canvasEl.addEventListener('touchend', onTouchEnd, { passive: true });

      const resizeObserver = new ResizeObserver(() => {
        const w = Math.max(300, container.clientWidth);
        const h = Math.max(240, container.clientHeight);
        camera.aspect = w / h;
        camera.fov = w < 640 ? 40 : 35;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      });
      resizeObserver.observe(container);

      // ---- 60FPS ANIMATION LOOP ----
      let rafId = 0;
      let lastTheme = stateRef.current.theme;
      let lastDomain = stateRef.current.activeDomain;
      const camPosTarget = new THREE.Vector3();
      const camLookTarget = new THREE.Vector3();
      const camLookCurrent = new THREE.Vector3(2.0, 0.4, 0.2);

      const animate = () => {
        if (cancelled) return;
        rafId = requestAnimationFrame(animate);

        const st = stateRef.current;
        const ease = st.reducedMotion ? 1.0 : 0.12;
        st.currentPos += (st.targetPos - st.currentPos) * ease;
        st.orbitYaw += (st.targetYaw - st.orbitYaw) * ease;
        st.orbitPitch += (st.targetPitch - st.orbitPitch) * ease;

        const nearest = Math.max(0, Math.min(N - 1, Math.round(st.currentPos)));
        if (nearest !== st.activeIdx) {
          st.activeIdx = nearest;
          setActiveIdx(nearest);
        }

        // Sync live light/dark studio theme
        if (st.theme !== lastTheme) {
          lastTheme = st.theme;
          const isDark = st.theme === 'dark';
          (scene.background as ThreeTypes.Color).set(isDark ? '#11100e' : '#f3ede2');
          if (scene.fog) scene.fog.color.set(isDark ? '#11100e' : '#f3ede2');
          MATS.ground.color.set(isDark ? '#11100e' : '#f3ede2');
          MATS.table.color.set(isDark ? '#1f1c18' : '#eae1d3');
          MATS.recess.color.set(isDark ? '#141210' : '#d0c4b1');
          MATS.groove.color.set(isDark ? '#2c2722' : '#c4b8a5');
          MATS.frameWood.color.set(isDark ? '#3a342e' : '#24201c');
          hemiLight.intensity = isDark ? 0.72 : 1.22;
          sunLight.intensity = isDark ? 2.35 : 1.95;
          trackThreads.forEach(({ mat, track }) => {
            if (st.activeDomain !== track) mat.color.set(isDark ? '#3d3730' : '#c2b7a6');
          });
        }

        // Sync active domain thread highlight
        if (st.activeDomain !== lastDomain) {
          lastDomain = st.activeDomain;
          const isDark = st.theme === 'dark';
          trackThreads.forEach(({ mat, track }) => {
            const hot = st.activeDomain === track;
            mat.color.set(hot ? '#c96b34' : isDark ? '#3d3730' : '#c2b7a6');
            mat.emissive.set(hot ? '#7a310e' : '#000000');
            mat.emissiveIntensity = hot ? 0.55 : 0.0;
          });
        }

        const focusX = st.currentPos * STEP_X;
        const isNarrow = container.clientWidth < 680;

        if (st.camMode === 'plan') {
          camPosTarget.set(
            focusX + st.orbitYaw * 5,
            isNarrow ? 19.5 : 16.5,
            -0.5 + st.orbitPitch * 3,
          );
          camLookTarget.set(focusX + 0.4, 0.0, -0.7);
        } else if (st.camMode === 'fiscal') {
          camPosTarget.set(
            focusX - (isNarrow ? 5.6 : 6.6) + st.orbitYaw * 4,
            5.6 + st.orbitPitch * 3,
            -1.0,
          );
          camLookTarget.set(focusX + 1.1, 0.7, FISCAL_Z + 0.2);
        } else if (isNarrow) {
          // Mobile portrait framing: center active president's portrait & immediate ribbons heroically!
          const dist = 8.4;
          const ang = -0.34 + st.orbitYaw;
          camPosTarget.set(
            focusX + Math.sin(ang) * dist,
            4.35 + st.orbitPitch * 3.0,
            2.3 + Math.cos(ang) * dist,
          );
          camLookTarget.set(focusX + 0.55, 0.52, 0.55);
        } else {
          const dist = 10.2;
          const ang = -0.52 + st.orbitYaw;
          camPosTarget.set(
            focusX + Math.sin(ang) * dist,
            Math.max(2.3, 5.3 + st.orbitPitch * 4.2),
            2.3 + Math.cos(ang) * dist,
          );
          camLookTarget.set(focusX + 2.4, 0.45, -0.4);
        }

        camera.position.lerp(camPosTarget, ease);
        camLookCurrent.lerp(camLookTarget, ease);
        camera.lookAt(camLookCurrent);

        sunLight.position.set(focusX - 10, 22, 16);
        sunLight.target.position.set(focusX + 2, 0, -1);

        // Desktop hover raycast
        if (pointerMoved && !isMouseDragging) {
          raycaster.setFromCamera(pointerNDC, camera);
          const hits = raycaster.intersectObjects(interactables, false);
          const top = hits.length > 0 ? hits[0]!.object : null;
          if (top !== hoveredObj) {
            hoveredObj = top;
            container.classList.toggle('is-hovering', Boolean(top));
            if (!top) setHoverTip(null);
          }
        }

        // Active portrait spotlight scale
        for (let i = 0; i < portraitFrames.length; i++) {
          const pf = portraitFrames[i]!;
          const isAct = i === st.activeIdx;
          const tSc = isAct ? 1.14 : 0.95;
          pf.curScale += (tSc - pf.curScale) * 0.14;
          pf.root.scale.setScalar(pf.curScale);
          pf.activeRim.visible = isAct;
        }

        // Animate all 12-track ribbon nodes (Structural <-> Equal physical morph + domain isolation + hover lift)
        for (let k = 0; k < ribbonNodes.length; k++) {
          const rn = ribbonNodes[k]!;
          const isHov = hoveredObj === rn.mesh;
          const isDomDim = st.activeDomain !== null && st.activeDomain !== rn.track;

          const baseH = st.lens === 'structural' ? rn.structH : rn.equalH;
          const baseW = st.lens === 'structural' ? rn.structW : rn.equalW;
          const targetH = isDomDim ? Math.max(0.03, baseH * 0.24) : baseH;
          const targetOp = isDomDim ? 0.24 : 1.0;

          rn.curH += (targetH - rn.curH) * 0.14;
          rn.curW += (baseW - rn.curW) * 0.14;
          rn.curOpacity += (targetOp - rn.curOpacity) * 0.16;
          rn.curHover += ((isHov ? 1 : 0) - rn.curHover) * 0.22;

          const lift = rn.curHover * 0.16;
          const yBase = rn.state < 0 ? rn.deckY + rn.curH * 0.32 : rn.deckY + rn.curH * 0.5;
          rn.mesh.scale.set(rn.curW, rn.curH, rn.depthZ);
          rn.mesh.position.y = yBase + lift;
          rn.mat.opacity = rn.curOpacity;
          rn.mat.emissive.set(
            isHov ? '#b85a27' : st.activeDomain === rn.track ? '#1d3630' : '#000000',
          );
          rn.mat.emissiveIntensity = isHov ? 0.48 : st.activeDomain === rn.track ? 0.2 : 0.0;

          if (rn.seal) {
            rn.seal.position.y = rn.deckY + rn.curH + 0.016 + lift;
            rn.seal.visible = !isDomDim;
          }
          if (rn.cap) {
            rn.cap.position.y = rn.deckY + rn.curH + 0.016 + lift;
            rn.cap.scale.x = rn.curW + 0.02;
            rn.cap.visible = !isDomDim;
          }
        }

        renderer.render(scene, camera);
      };

      setWebglReady(true);
      animate();

      cleanup = () => {
        cancelAnimationFrame(rafId);
        resizeObserver.disconnect();
        canvasEl.removeEventListener('wheel', onWheel);
        canvasEl.removeEventListener('pointerdown', onPointerDown);
        canvasEl.removeEventListener('pointermove', onPointerMove);
        canvasEl.removeEventListener('pointerleave', onPointerLeave);
        window.removeEventListener('pointerup', onPointerUp);
        canvasEl.removeEventListener('touchstart', onTouchStart);
        canvasEl.removeEventListener('touchmove', onTouchMove);
        canvasEl.removeEventListener('touchend', onTouchEnd);
        canvasEl.remove();
        renderer.dispose();
      };
    }

    void mountThree();
    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, [ordered, fiscalRows]);

  const activeItem = ordered[activeIdx] ?? ordered[0];
  if (!activeItem) return null;

  const activeScore = activeItem.scorecard ? selectScoreView(activeItem.scorecard, lens) : null;
  const activeEra = activeItem.scorecard?.era.id ?? 'modern';
  const activeEraHeading =
    ERA_HEADINGS[activeEra] ?? activeItem.scorecard?.era.label ?? 'Presidential Record';
  const progressPct = ordered.length > 1 ? (activeIdx / (ordered.length - 1)) * 100 : 0;

  const scrubFromClientX = (clientX: number, snap = false) => {
    const el = ticksRef.current;
    if (!el || ordered.length <= 1) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const frac = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const continuousPos = frac * (ordered.length - 1);
    const nextPos = snap ? Math.round(continuousPos) : continuousPos;
    stateRef.current.targetPos = nextPos;
    if (stateRef.current.reducedMotion || webglFailed) {
      const idx = Math.round(nextPos);
      stateRef.current.currentPos = idx;
      stateRef.current.activeIdx = idx;
      setActiveIdx(idx);
    }
  };

  return (
    <section
      ref={ribbonRef}
      className={`bs-ribbon ${compact ? 'bs-ribbon--compact' : ''} ${isFullscreen ? 'bs-ribbon--fullscreen' : ''}`}
      aria-labelledby="pres-ribbon-heading"
    >
      {/* Top Era & Camera Control Strip (scrollable single row on mobile, compact bar on desktop) */}
      <div className="bs-ribbon__topbar">
        <div className="bs-ribbon__eras" role="group" aria-label="Jump to historical era">
          {ERA_STOPS.map((stop) => {
            const stopIdx = ordered.findIndex((it) => it.entry.slug === stop.slug);
            const isCurr =
              stopIdx >= 0 &&
              activeIdx >= stopIdx &&
              ERA_STOPS.every((other) => {
                const oIdx = ordered.findIndex((it) => it.entry.slug === other.slug);
                return oIdx <= stopIdx || activeIdx < oIdx;
              });
            return (
              <button
                key={stop.slug}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => jumpToSlug(stop.slug)}
                className={`bs-ribbon__chip ${isCurr ? 'is-active' : ''}`}
                aria-pressed={isCurr}
              >
                <span className="bs-ribbon__chip-yr">{stop.year}</span>
                <span>{stop.label}</span>
              </button>
            );
          })}
        </div>

        <div className="bs-ribbon__topbar-right">
          <div className="bs-ribbon__cams" role="group" aria-label="3D camera view">
            {(
              [
                ['glide', '3/4 Glide'],
                ['plan', 'Plan'],
                ['fiscal', 'Fiscal'],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setCamMode(mode);
                  stateRef.current.targetYaw = 0;
                  stateRef.current.targetPitch = 0;
                  if (mode === 'fiscal' && activeIdx < ordered.length - 5) {
                    glideTo(Math.max(0, ordered.length - 3));
                  }
                }}
                aria-pressed={camMode === mode}
                className={`bs-ribbon__cam-btn ${camMode === mode ? 'is-active' : ''}`}
              >
                {label}
              </button>
            ))}
          </div>
          <ExhibitFullscreenButton
            buttonRef={fsTriggerRef}
            expanded={isFullscreen}
            onClick={toggleFullscreen}
            label={
              isFullscreen
                ? 'Exit fullscreen 3D Presidential Ribbon Table'
                : 'Expand 3D Presidential Ribbon Table fullscreen'
            }
            className="bs-ribbon__fs-btn"
          />
        </div>
      </div>

      {/* Main 3D WebGL Stage + Desktop Floating Panels (stacks cleanly below on mobile!) */}
      <div className="bs-ribbon__body">
        <div className="bs-ribbon__viewport">
          <div
            ref={stageRef}
            className="bs-ribbon__stage"
            role="region"
            aria-label="Interactive 3D Presidential Archival Ribbon Table from 1789 to present"
          />

          {webglFailed ? (
            <div className="bs-ribbon__fallback">
              <p>
                Interactive 3D view is unavailable on this browser. Use the 12-area placard,
                timeline scrubber, and full index below to inspect every presidency and primary
                source.
              </p>
            </div>
          ) : !webglReady ? (
            <div className="bs-ribbon__loading" aria-live="polite">
              <span>Loading 3D Archival Table...</span>
            </div>
          ) : null}

          {hoverTip ? (
            <div
              className={`bs-ribbon__tip bs-ribbon__tip--${hoverTip.tone}`}
              style={{ left: `${hoverTip.x}px`, top: `${hoverTip.y}px` }}
              aria-hidden="true"
            >
              <span className="bs-ribbon__tip-kicker">{hoverTip.kicker}</span>
              <strong className="bs-ribbon__tip-title">{hoverTip.title}</strong>
              <span className="bs-ribbon__tip-meta">{hoverTip.meta}</span>
            </div>
          ) : null}

          <span className="bs-ribbon__swipe-hint" aria-hidden="true">
            Swipe horizontally · 1789 to present
          </span>
        </div>

        {/* Active President Placard (Floating left on desktop; crisp full-width card below stage on mobile) */}
        <article className="bs-ribbon__placard" aria-live="polite">
          <p className="bs-ribbon__era-kicker">{activeEraHeading}</p>
          <div className="bs-ribbon__placard-head">
            {/* eslint-disable-next-line @next/next/no-img-element -- local immutable exhibit portrait */}
            <img
              src={portraitAssetUrl(activeItem.entry.slug)}
              alt={activeItem.entry.title}
              className="bs-ribbon__thumb"
            />
            <div className="bs-ribbon__placard-ident">
              <h2
                id="pres-ribbon-heading"
                className="bs-ribbon__name"
                title={activeItem.entry.title}
              >
                <Link href={activeItem.entry.href} prefetch={false}>
                  {activeItem.entry.title}
                </Link>
              </h2>
              <p className="bs-ribbon__term">
                {compactOrdinal(activeItem.entry)} · {activeItem.entry.eraLabel}
              </p>
            </div>
          </div>

          {activeItem.scorecard?.enslavementFlag === 'enslaved_in_office' ||
          activeItem.scorecard?.enslavementFlag === 'enslaved_before_office' ? (
            <div className="bs-ribbon__enslave">
              <span className="bs-ribbon__enslave-dot" aria-hidden="true" />
              <span>
                {activeItem.scorecard.enslavementFlag === 'enslaved_in_office'
                  ? 'Enslaved people in office · iron foundation channel'
                  : 'Enslaved people prior to office · outside score'}
              </span>
            </div>
          ) : null}

          {activeScore && activeItem.scorecard ? (
            <div className="bs-ribbon__metrics">
              <span className={`bs-ribbon__score bs-pres-score-num--${activeScore.bandTone}`}>
                {formatSignedScore(activeScore.netIndex)}
              </span>
              <div className="bs-ribbon__metrics-split">
                <div>
                  <span className="bs-pres-split-adv">+{activeScore.advances} adv</span>
                  {' / '}
                  <span className="bs-pres-split-harm">-{activeScore.harms} harm</span>
                </div>
                <div>
                  {lens === 'structural' ? 'Structural' : 'Equal weight'} ·{' '}
                  {activeItem.scorecard.documentedCount}/{activeItem.scorecard.eraApplicableCount}{' '}
                  areas
                </div>
              </div>
            </div>
          ) : null}

          {activeItem.scorecard ? (
            <div className="bs-ribbon__m12" role="group" aria-label="12 policy areas">
              {activeItem.scorecard.cells.map((cell, j) => {
                let toneCls = 'is-empty';
                let sym = '·';
                if (cell.state === 'not_applicable') {
                  toneCls = 'is-na';
                  sym = 'n/a';
                } else if (cell.state === 2) {
                  toneCls = 'is-pos2';
                  sym = '+2';
                } else if (cell.state === 1) {
                  toneCls = 'is-pos1';
                  sym = '+1';
                } else if (cell.state === 0) {
                  toneCls = 'is-mix';
                  sym = '0';
                } else if (cell.state === -1) {
                  toneCls = 'is-neg1';
                  sym = '-1';
                } else if (cell.state === -2) {
                  toneCls = 'is-neg2';
                  sym = '-2';
                }
                const isFocus = activeDomain === j;
                return (
                  <button
                    key={cell.vector}
                    type="button"
                    onClick={() => setActiveDomain(isFocus ? null : j)}
                    aria-pressed={isFocus}
                    className={`bs-ribbon__m12-cell ${toneCls} ${isFocus ? 'is-focus' : ''}`}
                    title={`${cell.label}: ${cell.assessment?.act ?? cell.state}`}
                  >
                    <span>{sym}</span>
                    <span className="bs-ribbon__m12-lbl">
                      {SHORT_CELL_LABELS[cell.vector] ?? cell.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}

          <div className="bs-ribbon__actions">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => glideTo(activeIdx - 1)}
              disabled={activeIdx <= 0}
            >
              &larr; Prev
            </button>
            <button
              type="button"
              className="is-primary"
              onClick={() =>
                handleInspect(
                  activeItem.entry.slug,
                  activeDomain !== null ? (IMPACT_VECTORS[activeDomain]?.key ?? null) : null,
                )
              }
            >
              Evidence ({activeItem.scorecard?.documentedCount ?? 0})
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => glideTo(activeIdx + 1)}
              disabled={activeIdx >= ordered.length - 1}
            >
              Next &rarr;
            </button>
          </div>
        </article>

        {/* 12 Policy Ribbon Isolator (Floating right on desktop; horizontal touch chip bar on mobile!) */}
        <aside className="bs-ribbon__domains" aria-label="Isolate any of the 12 policy ribbons">
          <div className="bs-ribbon__domains-head">
            <span>12 Policy Ribbons</span>
            {activeDomain !== null ? (
              <button
                type="button"
                className="bs-ribbon__domains-clear"
                onClick={() => setActiveDomain(null)}
              >
                Show all
              </button>
            ) : null}
          </div>

          <div className="bs-ribbon__domains-list">
            <button
              type="button"
              onClick={() => setActiveDomain(null)}
              aria-pressed={activeDomain === null}
              className={`bs-ribbon__domain-btn bs-ribbon__domain-btn--all ${activeDomain === null ? 'is-active' : ''}`}
            >
              <span>All 12</span>
            </button>
            {IMPACT_VECTORS.map((vec, j) => {
              const isAct = activeDomain === j;
              return (
                <button
                  key={vec.key}
                  type="button"
                  onClick={() => setActiveDomain(isAct ? null : j)}
                  aria-pressed={isAct}
                  className={`bs-ribbon__domain-btn ${isAct ? 'is-active' : ''}`}
                >
                  <span>{vec.shortLabel}</span>
                  <span className="bs-ribbon__domain-wt">{VECTOR_DOMAIN_WEIGHTS[vec.key]}x</span>
                </button>
              );
            })}
          </div>

          {activeDomain !== null ? (
            <div className="bs-ribbon__domain-step">
              <button type="button" onClick={() => stepDomainAct(-1)}>
                &larr; Prev act
              </button>
              <button type="button" onClick={() => stepDomainAct(1)}>
                Next act &rarr;
              </button>
            </div>
          ) : null}
        </aside>
      </div>

      {/* Bottom Interactive Chronological Scrubber Rail (44px touch height on mobile!) */}
      <div className="bs-ribbon__dock">
        <div className="bs-ribbon__dock-meta">
          <div className="bs-ribbon__dock-current">
            <span className="bs-ribbon__dock-yr">{activeItem.entry.eraLabel}</span>
            <span>
              {activeItem.entry.title}
              {activeScore ? ` (${formatSignedScore(activeScore.netIndex)})` : ''}
            </span>
          </div>
          <div className="bs-ribbon__dock-legend">
            <span className="bs-ribbon__legend-chip">
              <i className="bs-ribbon__dot bs-ribbon__dot--adv" aria-hidden="true" />
              Statute
            </span>
            <span className="bs-ribbon__legend-chip">
              <i className="bs-ribbon__dot bs-ribbon__dot--exec" aria-hidden="true" />
              Executive
            </span>
            <span className="bs-ribbon__legend-chip">
              <i className="bs-ribbon__dot bs-ribbon__dot--harm" aria-hidden="true" />
              Recessed harm
            </span>
            <span className="bs-ribbon__legend-chip">
              <i className="bs-ribbon__dot bs-ribbon__dot--iron" aria-hidden="true" />
              Enslavement
            </span>
          </div>
        </div>

        <div
          ref={ticksRef}
          className="bs-ribbon__ticks"
          role="slider"
          aria-label="Chronological timeline 1789 to present"
          aria-valuemin={1}
          aria-valuemax={ordered.length}
          aria-valuenow={activeIdx + 1}
          aria-valuetext={`${activeItem.entry.title} (${activeItem.entry.eraLabel})`}
          tabIndex={0}
          onPointerDown={(e) => {
            e.preventDefault();
            isScrubbingRef.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            try {
              e.currentTarget.focus({ preventScroll: true });
            } catch {
              // Ignore focus option error on older engines
            }
            scrubFromClientX(e.clientX, false);
          }}
          onPointerMove={(e) => {
            if (isScrubbingRef.current) {
              scrubFromClientX(e.clientX, false);
            }
          }}
          onPointerUp={(e) => {
            if (!isScrubbingRef.current) return;
            isScrubbingRef.current = false;
            scrubFromClientX(e.clientX, true);
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              e.currentTarget.releasePointerCapture(e.pointerId);
            }
          }}
          onPointerCancel={(e) => {
            if (!isScrubbingRef.current) return;
            isScrubbingRef.current = false;
            glideTo(Math.round(stateRef.current.targetPos));
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              e.currentTarget.releasePointerCapture(e.pointerId);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
              e.preventDefault();
              glideTo(activeIdx + 1);
            } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
              e.preventDefault();
              glideTo(activeIdx - 1);
            } else if (e.key === 'Home') {
              e.preventDefault();
              glideTo(0);
            } else if (e.key === 'End') {
              e.preventDefault();
              glideTo(ordered.length - 1);
            }
          }}
        >
          <div className="bs-ribbon__ticks-track" aria-hidden="true" />
          <div
            className="bs-ribbon__ticks-fill"
            style={{ width: `${progressPct}%` }}
            aria-hidden="true"
          />
          <div className="bs-ribbon__ticks-dots" aria-hidden="true">
            {ordered.map((it, i) => {
              const isMaj = MAJOR_SLUGS.has(it.entry.slug);
              const isEnsl =
                it.scorecard?.enslavementFlag === 'enslaved_in_office' ||
                it.scorecard?.enslavementFlag === 'enslaved_before_office';
              const domKey = activeDomain !== null ? IMPACT_VECTORS[activeDomain]?.key : undefined;
              const domCell = domKey ? it.scorecard?.cellsByKey[domKey] : undefined;
              const domHit = domCell && typeof domCell.state === 'number';
              return (
                <span
                  key={it.entry.slug}
                  className={`bs-ribbon__tick ${isMaj ? 'is-major' : ''} ${isEnsl ? 'is-enslaver' : ''} ${
                    domHit ? (domCell.state >= 0 ? 'is-dom-adv' : 'is-dom-harm') : ''
                  } ${i === activeIdx ? 'is-active' : ''}`}
                />
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
