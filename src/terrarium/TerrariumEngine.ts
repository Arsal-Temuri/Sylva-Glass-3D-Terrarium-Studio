import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createAtmosphereRig } from './atmosphere';
import { SwayPart, buildSpecimenObject, createSpecimenMaterials } from './models';
import {
  AtmosphereState,
  CAMERA_PRESETS,
  CameraPresetId,
  SPECIMEN_CATALOG,
  SpecimenKind,
  TerrariumItem,
  VesselStyle,
  clampToVessel,
  terrainHeightAt,
} from './simulation';
import { createTerrariumTextures } from './textures';
import { createTerrariumVessel } from './vessel';

export interface TerrariumInitialState {
  vessel: VesselStyle;
  atmosphere: AtmosphereState;
  items: TerrariumItem[];
}

export interface TerrariumEngineCallbacks {
  onSelectItem: (id: string | null) => void;
  onPlaceAt: (x: number, z: number) => void;
  onMoveItem: (id: string, x: number, z: number) => void;
  onContextLost?: (lost: boolean) => void;
}

interface MountedSpecimen {
  item: TerrariumItem;
  group: THREE.Group;
  proxy: THREE.Mesh;
  swayParts: SwayPart[];
}

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

const _pointerNdc = new THREE.Vector2();
const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();

export class TerrariumEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private isSoftwareGl: boolean;
  private callbacks: TerrariumEngineCallbacks;

  private textures: ReturnType<typeof createTerrariumTextures>;
  private materials: ReturnType<typeof createSpecimenMaterials>;
  private vesselRig: ReturnType<typeof createTerrariumVessel>;
  private atmosphereRig: ReturnType<typeof createAtmosphereRig>;

  private specimensGroup = new THREE.Group();
  private mounted = new Map<string, MountedSpecimen>();
  private proxies: THREE.Mesh[] = [];

  private selectionRing: THREE.Mesh;
  private placementRing: THREE.Mesh;
  private raycaster = new THREE.Raycaster();

  private vesselStyle: VesselStyle = 'dome';
  private atmosphere: AtmosphereState = { timeOfDay: 10.5, mist: 0.28, rain: 0.18 };
  private selectedId: string | null = null;
  private placingKind: SpecimenKind | null = null;
  private autoRotate = false;

  // Camera smooth transition state
  private transitioningCamera = false;
  private desiredCamPos = new THREE.Vector3(0.35, 3.35, 6.9);
  private desiredCamTarget = new THREE.Vector3(0, 1.55, 0);

  // Pointer & drag interaction state
  private pointerDownPos = { x: 0, y: 0 };
  private pointerMoved = false;
  private draggingId: string | null = null;
  private lastHoverRaycast = 0;

  // Frame scheduling
  private frameId = 0;
  private disposed = false;
  private lastTime = performance.now();
  private elapsed = 0;
  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    callbacks: TerrariumEngineCallbacks,
    initialState?: TerrariumInitialState,
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('data-testid', 'terrarium-canvas');
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    // Studio Environment Reflections (PMREM RoomEnvironment) — calibrated for rich botanical chiaroscuro
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.42;
    pmrem.dispose();

    const aspect = width / height;
    this.camera = new THREE.PerspectiveCamera(aspect < 0.75 ? 54 : 39, aspect, 0.1, 60);
    this.camera.position.set(0.45, 3.85, 9.4);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 1.55, 0);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.enablePan = false;
    this.controls.minDistance = 3.1;
    this.controls.maxDistance = 12.0;
    this.controls.minPolarAngle = 0.14;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.autoRotateSpeed = 0.65;
    this.controls.update();

    // Cancel scripted camera presets immediately when user interacts
    this.controls.addEventListener('start', () => {
      this.transitioningCamera = false;
    });

    // Procedural Textures, Materials, Vessel & Atmosphere
    this.textures = createTerrariumTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.materials = createSpecimenMaterials(this.textures);
    this.vesselRig = createTerrariumVessel(this.textures, this.isSoftwareGl);
    this.scene.add(this.vesselRig.root);
    this.scene.add(this.specimensGroup);
    this.atmosphereRig = createAtmosphereRig(
      this.scene,
      this.renderer,
      this.textures,
      this.isSoftwareGl,
    );

    // Subtle botanical selection halo ring on soil
    const selRingGeo = new THREE.RingGeometry(0.34, 0.41, 36);
    selRingGeo.rotateX(-Math.PI / 2);
    const selRingMat = new THREE.MeshBasicMaterial({
      color: 0xd4c18a,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.selectionRing = new THREE.Mesh(selRingGeo, selRingMat);
    this.selectionRing.visible = false;
    this.selectionRing.renderOrder = 10;
    this.scene.add(this.selectionRing);

    // Placement hover indicator ring
    const placeRingGeo = new THREE.RingGeometry(0.24, 0.31, 32);
    placeRingGeo.rotateX(-Math.PI / 2);
    const placeRingMat = new THREE.MeshBasicMaterial({
      color: 0x8ad095,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.placementRing = new THREE.Mesh(placeRingGeo, placeRingMat);
    this.placementRing.visible = false;
    this.placementRing.renderOrder = 11;
    this.scene.add(this.placementRing);

    // Bind pointer & context listeners
    this.bindEvents();

    // Sync initial vessel, atmosphere, and starter specimens BEFORE rendering frame 1
    if (initialState) {
      this.setVesselStyle(initialState.vessel);
      this.setAtmosphere(initialState.atmosphere);
      this.syncItems(initialState.items);
    }

    // Pre-warm shaders on GPU
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.startLoop();
  }

  private bindEvents() {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLost?.(true);
  };

  private onContextRestored = () => {
    this.callbacks.onContextLost?.(false);
  };

  private updatePointerNdc(e: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private raycastTerrain(e: PointerEvent): THREE.Vector3 | null {
    this.updatePointerNdc(e);
    this.raycaster.setFromCamera(_pointerNdc, this.camera);
    const hits = this.raycaster.intersectObject(this.vesselRig.terrainMesh, false);
    return hits.length > 0 ? hits[0].point : null;
  }

  private raycastSpecimen(e: PointerEvent): string | null {
    if (this.proxies.length === 0) return null;
    this.updatePointerNdc(e);
    this.raycaster.setFromCamera(_pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.proxies, false);
    if (hits.length === 0) return null;
    const id = hits[0].object.userData.itemId;
    return typeof id === 'string' ? id : null;
  }

  private onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    this.pointerMoved = false;

    // If not in placement mode and clicking an already-selected specimen, begin smooth drag
    if (!this.placingKind && this.selectedId) {
      const hitId = this.raycastSpecimen(e);
      if (hitId && hitId === this.selectedId) {
        this.draggingId = hitId;
        this.controls.enabled = false;
        this.renderer.domElement.style.cursor = 'grabbing';
      }
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (Math.hypot(dx, dy) > 5) {
      this.pointerMoved = true;
    }

    // Active specimen drag across soil surface
    if (this.draggingId) {
      const pt = this.raycastTerrain(e);
      if (pt) {
        const mounted = this.mounted.get(this.draggingId);
        if (mounted) {
          const spec = SPECIMEN_CATALOG[mounted.item.kind];
          const clamped = clampToVessel(pt.x, pt.z, this.vesselStyle, spec.footprintRadius);
          const y = terrainHeightAt(clamped.x, clamped.z);
          mounted.group.position.set(clamped.x, y, clamped.z);
          this.positionSelectionRing(mounted);
        }
      }
      return;
    }

    // Throttled hover raycasting for placement ring / hover cursor
    const now = performance.now();
    if (now - this.lastHoverRaycast < 45) return;
    this.lastHoverRaycast = now;

    if (this.placingKind) {
      const pt = this.raycastTerrain(e);
      if (pt) {
        const spec = SPECIMEN_CATALOG[this.placingKind];
        const clamped = clampToVessel(pt.x, pt.z, this.vesselStyle, spec.footprintRadius);
        const y = terrainHeightAt(clamped.x, clamped.z);
        this.placementRing.visible = true;
        this.placementRing.position.set(clamped.x, y + 0.035, clamped.z);
        this.placementRing.scale.setScalar(spec.footprintRadius / 0.3);
        this.renderer.domElement.style.cursor = 'crosshair';
      } else {
        this.placementRing.visible = false;
        this.renderer.domElement.style.cursor = 'grab';
      }
      return;
    }

    this.placementRing.visible = false;
    const hoveredId = this.raycastSpecimen(e);
    this.renderer.domElement.style.cursor = hoveredId
      ? hoveredId === this.selectedId
        ? 'grab'
        : 'pointer'
      : 'grab';
  };

  private onPointerUp = (e: PointerEvent) => {
    if (this.draggingId) {
      const movedId = this.draggingId;
      this.draggingId = null;
      this.controls.enabled = true;
      this.renderer.domElement.style.cursor = 'grab';
      const mounted = this.mounted.get(movedId);
      if (mounted) {
        this.callbacks.onMoveItem(movedId, mounted.group.position.x, mounted.group.position.z);
      }
      return;
    }

    if (e.button !== 0 || this.pointerMoved) return;
    // Ignore pointerup that started outside the canvas
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    ) {
      return;
    }

    if (this.placingKind) {
      const pt = this.raycastTerrain(e);
      if (pt) {
        this.callbacks.onPlaceAt(pt.x, pt.z);
      }
      return;
    }

    const hitId = this.raycastSpecimen(e);
    if (hitId) {
      this.callbacks.onSelectItem(hitId);
    } else if (this.selectedId) {
      this.callbacks.onSelectItem(null);
    }
  };

  private positionSelectionRing(mounted: MountedSpecimen) {
    const spec = SPECIMEN_CATALOG[mounted.item.kind];
    const radiusScale = (spec.footprintRadius * mounted.item.scale) / 0.34;
    this.selectionRing.position.set(
      mounted.group.position.x,
      mounted.group.position.y + 0.03,
      mounted.group.position.z,
    );
    this.selectionRing.scale.setScalar(Math.max(0.7, radiusScale));
    this.selectionRing.visible = true;
  }

  public syncItems(items: TerrariumItem[]) {
    const nextIds = new Set(items.map((i) => i.id));

    // Remove deleted specimens
    for (const [id, entry] of this.mounted.entries()) {
      if (!nextIds.has(id)) {
        this.specimensGroup.remove(entry.group);
        entry.group.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry?.dispose();
          }
        });
        this.mounted.delete(id);
      }
    }

    // Add new or update existing specimens
    for (const item of items) {
      const existing = this.mounted.get(item.id);
      const needsRebuild =
        !existing ||
        existing.item.kind !== item.kind ||
        existing.item.variant !== item.variant ||
        existing.item.seed !== item.seed;

      if (needsRebuild) {
        if (existing) {
          this.specimensGroup.remove(existing.group);
          existing.group.traverse((obj) => {
            if (obj instanceof THREE.Mesh) obj.geometry?.dispose();
          });
        }
        const built = buildSpecimenObject(item, this.materials);
        const y = terrainHeightAt(item.x, item.z);
        built.group.position.set(item.x, y, item.z);
        built.group.rotation.y = item.rotation;
        built.group.scale.setScalar(item.scale);
        this.specimensGroup.add(built.group);
        this.mounted.set(item.id, {
          item,
          group: built.group,
          proxy: built.proxy,
          swayParts: built.swayParts,
        });
      } else if (existing) {
        existing.item = item;
        const y = terrainHeightAt(item.x, item.z);
        existing.group.position.set(item.x, y, item.z);
        existing.group.rotation.y = item.rotation;
        existing.group.scale.setScalar(item.scale);
      }
    }

    this.proxies = Array.from(this.mounted.values()).map((m) => m.proxy);
    this.refreshSelectionRing();
  }

  public setSelectedId(id: string | null) {
    this.selectedId = id;
    this.refreshSelectionRing();
  }

  private refreshSelectionRing() {
    if (!this.selectedId) {
      this.selectionRing.visible = false;
      return;
    }
    const mounted = this.mounted.get(this.selectedId);
    if (mounted) {
      this.positionSelectionRing(mounted);
    } else {
      this.selectionRing.visible = false;
    }
  }

  public setPlacingKind(kind: SpecimenKind | null) {
    this.placingKind = kind;
    if (!kind) {
      this.placementRing.visible = false;
      this.renderer.domElement.style.cursor = 'grab';
    }
  }

  public setVesselStyle(style: VesselStyle) {
    this.vesselStyle = style;
    this.vesselRig.setVesselStyle(style);
  }

  public setAtmosphere(atmosphere: AtmosphereState) {
    this.atmosphere = atmosphere;
    const wetness = Math.min(1, atmosphere.rain * 0.85 + atmosphere.mist * 0.35);
    this.materials.setWetness(wetness);
    this.vesselRig.setHumidityVisuals(atmosphere.mist, atmosphere.rain);
  }

  public setAutoRotate(enabled: boolean) {
    this.autoRotate = enabled;
    this.controls.autoRotate = enabled && !this.isSoftwareGl;
  }

  public goToCameraPreset(presetId: CameraPresetId) {
    const preset = CAMERA_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    this.desiredCamPos.set(...preset.position);
    this.desiredCamTarget.set(...preset.target);
    this.transitioningCamera = true;
  }

  private handleResize() {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    const aspect = width / height;
    this.camera.aspect = aspect;
    this.camera.fov = aspect < 0.75 ? 54 : 39;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 90);
    }
  }

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;

      const now = performance.now();
      const dt = Math.min(0.08, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;
      this.elapsed += dt;

      // Smooth damped camera preset glide
      if (this.transitioningCamera) {
        const lambda = 5.5;
        this.camera.position.x = THREE.MathUtils.damp(
          this.camera.position.x,
          this.desiredCamPos.x,
          lambda,
          dt,
        );
        this.camera.position.y = THREE.MathUtils.damp(
          this.camera.position.y,
          this.desiredCamPos.y,
          lambda,
          dt,
        );
        this.camera.position.z = THREE.MathUtils.damp(
          this.camera.position.z,
          this.desiredCamPos.z,
          lambda,
          dt,
        );
        this.controls.target.x = THREE.MathUtils.damp(
          this.controls.target.x,
          this.desiredCamTarget.x,
          lambda,
          dt,
        );
        this.controls.target.y = THREE.MathUtils.damp(
          this.controls.target.y,
          this.desiredCamTarget.y,
          lambda,
          dt,
        );
        this.controls.target.z = THREE.MathUtils.damp(
          this.controls.target.z,
          this.desiredCamTarget.z,
          lambda,
          dt,
        );
        _camTargetPos.copy(this.desiredCamPos);
        _camTargetLook.copy(this.desiredCamTarget);
        if (
          this.camera.position.distanceToSquared(_camTargetPos) < 0.0004 &&
          this.controls.target.distanceToSquared(_camTargetLook) < 0.0004
        ) {
          this.transitioningCamera = false;
        }
      }

      // Software-GL fallback gentle auto-orbit when explicitly requested
      if (this.autoRotate && this.isSoftwareGl && !this.transitioningCamera) {
        const angle = dt * 0.28;
        const x = this.camera.position.x;
        const z = this.camera.position.z;
        this.camera.position.x = x * Math.cos(angle) - z * Math.sin(angle);
        this.camera.position.z = x * Math.sin(angle) + z * Math.cos(angle);
      }

      this.controls.update();

      // Gentle botanical fern/moss breathing & raindrop micro-sway
      const swayIntensity = 0.55 + this.atmosphere.mist * 0.45 + this.atmosphere.rain * 1.15;
      for (const entry of this.mounted.values()) {
        const parts = entry.swayParts;
        for (let i = 0; i < parts.length; i++) {
          const p = parts[i];
          const wave = Math.sin(this.elapsed * 1.35 + p.phase);
          const flutter = Math.sin(this.elapsed * 3.1 + p.phase * 1.7) * this.atmosphere.rain * 0.35;
          p.object.rotation.x = p.baseRotX + (wave + flutter) * p.amplitude * swayIntensity;
          p.object.rotation.z = p.baseRotZ + Math.cos(this.elapsed * 1.1 + p.phase) * p.amplitude * 0.55 * swayIntensity;
        }
      }

      this.atmosphereRig.update(dt, this.elapsed, this.atmosphere);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    tick();
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);

    this.controls.dispose();
    this.atmosphereRig.dispose();
    this.vesselRig.dispose();
    this.materials.dispose();
    this.textures.dispose();
    this.selectionRing.geometry.dispose();
    (this.selectionRing.material as THREE.Material).dispose();
    this.placementRing.geometry.dispose();
    (this.placementRing.material as THREE.Material).dispose();
    if (this.scene.environment) {
      this.scene.environment.dispose();
    }
    this.renderer.dispose();
    dom.remove();
  }
}
