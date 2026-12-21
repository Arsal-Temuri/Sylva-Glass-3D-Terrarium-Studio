import * as THREE from 'three';
import {
  VESSEL_SOIL_RADIUS,
  VesselStyle,
  WATER_BASIN_CENTER,
  WATER_LEVEL_Y,
  seededRandom,
  terrainHeightAt,
} from './simulation';
import { TerrariumTextures } from './textures';

export interface TerrariumVesselRig {
  root: THREE.Group;
  terrainMesh: THREE.Mesh;
  waterMesh: THREE.Mesh;
  condensationMesh: THREE.InstancedMesh;
  glassMaterial: THREE.MeshPhysicalMaterial;
  setVesselStyle: (style: VesselStyle) => void;
  setHumidityVisuals: (mist: number, rain: number) => void;
  dispose: () => void;
}

function createTerrainGeometry(): THREE.BufferGeometry {
  const radius = VESSEL_SOIL_RADIUS;
  const radialSegs = 40;
  const ringSegs = 18;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Center vertex (index 0)
  const centerY = terrainHeightAt(0, 0);
  positions.push(0, centerY, 0);
  uvs.push(0.5, 0.5);

  for (let rIdx = 1; rIdx <= ringSegs; rIdx++) {
    const frac = rIdx / ringSegs;
    const r = radius * frac;
    for (let sIdx = 0; sIdx < radialSegs; sIdx++) {
      const theta = (sIdx / radialSegs) * Math.PI * 2;
      const x = Math.cos(theta) * r;
      const z = Math.sin(theta) * r;
      const y = terrainHeightAt(x, z);
      positions.push(x, y, z);
      uvs.push(0.5 + (x / (radius * 2)), 0.5 + (z / (radius * 2)));
    }
  }

  // First ring triangles around center
  for (let s = 0; s < radialSegs; s++) {
    const nextS = (s + 1) % radialSegs;
    indices.push(0, 1 + nextS, 1 + s);
  }

  // Outer rings
  for (let rIdx = 1; rIdx < ringSegs; rIdx++) {
    const ringStart = 1 + (rIdx - 1) * radialSegs;
    const nextRingStart = 1 + rIdx * radialSegs;
    for (let s = 0; s < radialSegs; s++) {
      const nextS = (s + 1) % radialSegs;
      const a = ringStart + s;
      const b = ringStart + nextS;
      const c = nextRingStart + s;
      const d = nextRingStart + nextS;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createSubstrateWallGeometry(): THREE.BufferGeometry {
  const radius = VESSEL_SOIL_RADIUS;
  const segs = 56;
  const bottomY = 0.06;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const theta = u * Math.PI * 2;
    const x = Math.cos(theta) * radius;
    const z = Math.sin(theta) * radius;
    const topY = terrainHeightAt(x, z);

    // Top rim vertex (v=1 maps to top of CanvasTexture when flipY=true)
    positions.push(x, topY, z);
    uvs.push(u, 1);
    // Bottom rim vertex (v=0 maps to bottom pebble layer of CanvasTexture)
    positions.push(x, bottomY, z);
    uvs.push(u, 0);
  }

  for (let i = 0; i < segs; i++) {
    const t0 = i * 2;
    const b0 = t0 + 1;
    const t1 = t0 + 2;
    const b1 = t0 + 3;
    // Outward-facing counter-clockwise winding around +Y cylinder wall
    indices.push(t0, t1, b1, t0, b1, b0);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createDomeGlassGroup(
  glassMat: THREE.Material,
  rimMat: THREE.Material,
  brassMat: THREE.Material,
): THREE.Group {
  const group = new THREE.Group();

  // Smooth blown-glass bell jar profile via high-resolution LatheGeometry
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(2.33, 0.05),
    new THREE.Vector2(2.32, 0.4),
    new THREE.Vector2(2.31, 1.35),
    new THREE.Vector2(2.3, 1.92),
  ];
  // Smooth quarter-ellipse crown curve from y=1.92 up to y=3.92
  const crownSteps = 22;
  for (let i = 1; i <= crownSteps; i++) {
    const t = i / crownSteps;
    const angle = t * (Math.PI * 0.48);
    const r = Math.max(0.18, Math.cos(angle) * 2.3);
    const y = 1.92 + Math.sin(angle) * 2.02;
    pts.push(new THREE.Vector2(r, y));
  }
  // Blown glass top finial knob
  pts.push(
    new THREE.Vector2(0.15, 3.98),
    new THREE.Vector2(0.15, 4.08),
    new THREE.Vector2(0.22, 4.17),
    new THREE.Vector2(0.21, 4.25),
    new THREE.Vector2(0.14, 4.32),
    new THREE.Vector2(0.0, 4.35),
  );
  const domeGeo = new THREE.LatheGeometry(pts, 64);
  const domeMesh = new THREE.Mesh(domeGeo, glassMat);
  domeMesh.renderOrder = 20;
  group.add(domeMesh);

  // Subtle rolled glass rim specular ring at base lip
  const rimTorus = new THREE.Mesh(new THREE.TorusGeometry(2.32, 0.028, 12, 64), rimMat);
  rimTorus.rotation.x = Math.PI / 2;
  rimTorus.position.y = 0.06;
  rimTorus.renderOrder = 21;
  group.add(rimTorus);

  // Delicate brass finial collar under glass knob
  const finialRing = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.016, 8, 24), brassMat);
  finialRing.rotation.x = Math.PI / 2;
  finialRing.position.y = 4.02;
  group.add(finialRing);

  return group;
}

function createGeodesicGlassGroup(
  glassMat: THREE.Material,
  bronzeMat: THREE.Material,
): THREE.Group {
  const group = new THREE.Group();
  const sides = 8;
  const rBase = 2.34;
  const rMid = 2.26;
  const rCrown = 0.85;
  const y0 = 0.06;
  const y1 = 2.25;
  const y2 = 3.55;
  const yPeak = 4.18;

  // Faceted lower octagonal walls + sloped atrium roof + lantern cap
  const wallGeo = new THREE.CylinderGeometry(rMid, rBase, y1 - y0, sides, 1, true);
  wallGeo.translate(0, (y1 + y0) / 2, 0);
  const wallMesh = new THREE.Mesh(wallGeo, glassMat);
  wallMesh.renderOrder = 20;
  group.add(wallMesh);

  const roofGeo = new THREE.CylinderGeometry(rCrown, rMid, y2 - y1, sides, 1, true);
  roofGeo.translate(0, (y2 + y1) / 2, 0);
  const roofMesh = new THREE.Mesh(roofGeo, glassMat);
  roofMesh.renderOrder = 20;
  group.add(roofMesh);

  const peakGeo = new THREE.ConeGeometry(rCrown, yPeak - y2, sides, 1, true);
  peakGeo.translate(0, (yPeak + y2) / 2, 0);
  const peakMesh = new THREE.Mesh(peakGeo, glassMat);
  peakMesh.renderOrder = 20;
  group.add(peakMesh);

  // Architectural blackened-bronze Wardian soldering ribs
  const addStrut = (a: THREE.Vector3, b: THREE.Vector3, radius = 0.022) => {
    const dir = b.clone().sub(a);
    const len = dir.length();
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 6), bronzeMat);
    cyl.position.copy(a).add(b).multiplyScalar(0.5);
    cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    cyl.castShadow = true;
    group.add(cyl);
  };

  const ringPts = (r: number, y: number): THREE.Vector3[] =>
    Array.from({ length: sides }, (_, i) => {
      // Match CylinderGeometry default start angle (offset by PI/sides)
      const angle = (i / sides) * Math.PI * 2 + Math.PI / sides;
      return new THREE.Vector3(Math.sin(angle) * r, y, Math.cos(angle) * r);
    });

  const baseRing = ringPts(rBase, y0);
  const midRing = ringPts(rMid, y1);
  const crownRing = ringPts(rCrown, y2);
  const peakPt = new THREE.Vector3(0, yPeak, 0);

  for (let i = 0; i < sides; i++) {
    const next = (i + 1) % sides;
    addStrut(baseRing[i], baseRing[next], 0.026);
    addStrut(midRing[i], midRing[next], 0.022);
    addStrut(crownRing[i], crownRing[next], 0.02);
    addStrut(baseRing[i], midRing[i], 0.022);
    addStrut(midRing[i], crownRing[i], 0.02);
    addStrut(crownRing[i], peakPt, 0.018);
  }

  // Top finial spire
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 10), bronzeMat);
  finial.position.copy(peakPt);
  group.add(finial);

  return group;
}

function createCylinderGlassGroup(
  glassMat: THREE.Material,
  rimMat: THREE.Material,
): THREE.Group {
  const group = new THREE.Group();
  const h = 3.15;
  const r = 2.33;

  const cylGeo = new THREE.CylinderGeometry(r, r, h, 56, 1, true);
  cylGeo.translate(0, 0.06 + h / 2, 0);
  const cylMesh = new THREE.Mesh(cylGeo, glassMat);
  cylMesh.renderOrder = 20;
  group.add(cylMesh);

  // Polished thick low-iron open glass top rim
  const topLip = new THREE.Mesh(new THREE.TorusGeometry(r, 0.036, 12, 56), rimMat);
  topLip.rotation.x = Math.PI / 2;
  topLip.position.y = 0.06 + h;
  topLip.renderOrder = 21;
  group.add(topLip);

  const botLip = new THREE.Mesh(new THREE.TorusGeometry(r, 0.028, 10, 56), rimMat);
  botLip.rotation.x = Math.PI / 2;
  botLip.position.y = 0.07;
  botLip.renderOrder = 21;
  group.add(botLip);

  return group;
}

export function createTerrariumVessel(
  textures: TerrariumTextures,
  isSoftwareGl: boolean,
): TerrariumVesselRig {
  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // 1. Studio Plinth & Botanical Table Surface
  const tableGeo = new THREE.CylinderGeometry(20, 20, 0.4, 48);
  const tableMat = new THREE.MeshStandardMaterial({
    color: 0x171a18,
    roughness: 0.9,
    metalness: 0.04,
  });
  const tableMesh = new THREE.Mesh(tableGeo, tableMat);
  tableMesh.position.y = -0.58;
  tableMesh.receiveShadow = true;
  root.add(tableMesh);
  disposables.push(tableGeo, tableMat);

  // Soft grounding shadow beneath plinth
  const plinthShadowGeo = new THREE.CircleGeometry(3.25, 36);
  const plinthShadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
  });
  const plinthShadow = new THREE.Mesh(plinthShadowGeo, plinthShadowMat);
  plinthShadow.rotation.x = -Math.PI / 2;
  plinthShadow.position.y = -0.365;
  root.add(plinthShadow);
  disposables.push(plinthShadowGeo, plinthShadowMat);

  // Turned architectural walnut base plinth (multi-step LatheGeometry)
  const plinthProfile = [
    new THREE.Vector2(0, -0.36),
    new THREE.Vector2(2.68, -0.36),
    new THREE.Vector2(2.74, -0.28),
    new THREE.Vector2(2.66, -0.14),
    new THREE.Vector2(2.54, -0.02),
    new THREE.Vector2(2.44, 0.05),
    new THREE.Vector2(2.36, 0.06),
    new THREE.Vector2(0, 0.06),
  ];
  const plinthGeo = new THREE.LatheGeometry(plinthProfile, 56);
  const walnutMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.walnutColor,
    bumpMap: textures.walnutBump,
    bumpScale: 0.018,
    roughness: 0.46,
    metalness: 0.05,
  });
  const plinthMesh = new THREE.Mesh(plinthGeo, walnutMat);
  plinthMesh.castShadow = true;
  plinthMesh.receiveShadow = true;
  root.add(plinthMesh);
  disposables.push(plinthGeo, walnutMat);

  // Brushed warm brass accent inlay ring on plinth shoulder
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc2a266,
    roughness: 0.28,
    metalness: 0.88,
  });
  const brassRingGeo = new THREE.TorusGeometry(2.48, 0.024, 10, 56);
  const brassRing = new THREE.Mesh(brassRingGeo, brassMat);
  brassRing.rotation.x = Math.PI / 2;
  brassRing.position.y = 0.02;
  root.add(brassRing);
  disposables.push(brassRingGeo, brassMat);

  // 2. Multi-Layer Substrate Cutaway + Sculpted Organic Top Soil
  const strataGeo = createSubstrateWallGeometry();
  const strataMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.strataColor,
    bumpMap: textures.strataBump,
    bumpScale: 0.028,
    roughness: 0.88,
    metalness: 0.02,
  });
  const strataMesh = new THREE.Mesh(strataGeo, strataMat);
  strataMesh.receiveShadow = true;
  root.add(strataMesh);
  disposables.push(strataGeo, strataMat);

  const terrainGeo = createTerrainGeometry();
  const terrainMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.soilColor,
    bumpMap: textures.soilBump,
    bumpScale: 0.035,
    roughness: 0.92,
    metalness: 0.01,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.name = 'terrarium-soil';
  terrainMesh.receiveShadow = true;
  root.add(terrainMesh);
  disposables.push(terrainGeo, terrainMat);

  // 3. Instanced Surface Micro-Pebbles (drainage accent & damp basin rim)
  const pebbleGeo = new THREE.DodecahedronGeometry(0.042, 0);
  const pebbleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.58,
    metalness: 0.04,
  });
  const pebbleCount = 72;
  const pebbleInst = new THREE.InstancedMesh(pebbleGeo, pebbleMat, pebbleCount);
  pebbleInst.receiveShadow = true;
  const rng = seededRandom(8841);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const pebblePalette = [0x827d74, 0x676560, 0x9b9282, 0x575b59, 0x7a7064];

  for (let i = 0; i < pebbleCount; i++) {
    let x: number;
    let z: number;
    if (i < 34) {
      // Ring around damp water basin
      const a = (i / 34) * Math.PI * 2 + (rng() - 0.5) * 0.25;
      const dist = 0.34 + rng() * 0.32;
      x = WATER_BASIN_CENTER.x + Math.cos(a) * dist;
      z = WATER_BASIN_CENTER.z + Math.sin(a) * dist;
    } else {
      // Scattered across soil floor
      const a = rng() * Math.PI * 2;
      const dist = Math.sqrt(rng()) * (VESSEL_SOIL_RADIUS - 0.22);
      x = Math.cos(a) * dist;
      z = Math.sin(a) * dist;
    }
    const y = terrainHeightAt(x, z) + 0.008;
    dummy.position.set(x, y, z);
    dummy.rotation.set(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI);
    const sx = 0.65 + rng() * 0.85;
    const sy = 0.38 + rng() * 0.32;
    const sz = 0.65 + rng() * 0.85;
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    pebbleInst.setMatrixAt(i, dummy.matrix);
    color.setHex(pebblePalette[Math.floor(rng() * pebblePalette.length)]);
    pebbleInst.setColorAt(i, color);
  }
  pebbleInst.instanceMatrix.needsUpdate = true;
  if (pebbleInst.instanceColor) pebbleInst.instanceColor.needsUpdate = true;
  pebbleInst.computeBoundingSphere();
  root.add(pebbleInst);
  disposables.push(pebbleGeo, pebbleMat);

  // 4. Shallow Rain-Catch Water Pool in Front-Right Basin
  const waterGeo = new THREE.CircleGeometry(0.62, 32);
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x3a6164,
    roughness: 0.08,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.78,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(WATER_BASIN_CENTER.x, WATER_LEVEL_Y, WATER_BASIN_CENTER.z);
  waterMesh.renderOrder = 4;
  root.add(waterMesh);
  disposables.push(waterGeo, waterMat);

  // 5. Glass Materials & Switchable Vessel Shells
  const glassMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xdff3ee,
    metalness: 0.02,
    roughness: 0.04,
    transmission: isSoftwareGl ? 0 : 0.92,
    transparent: true,
    opacity: isSoftwareGl ? 0.11 : 1.0,
    ior: 1.5,
    thickness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.4,
    depthWrite: false,
    side: THREE.FrontSide,
  });

  const rimMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbf0eb,
    roughness: 0.08,
    metalness: 0.12,
    transparent: true,
    opacity: 0.36,
    clearcoat: 1.0,
    depthWrite: false,
  });

  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0x352e26,
    roughness: 0.32,
    metalness: 0.85,
  });

  const domeGroup = createDomeGlassGroup(glassMaterial, rimMat, brassMat);
  const geodesicGroup = createGeodesicGlassGroup(glassMaterial, bronzeMat);
  const cylinderGroup = createCylinderGlassGroup(glassMaterial, rimMat);

  geodesicGroup.visible = false;
  cylinderGroup.visible = false;
  root.add(domeGroup, geodesicGroup, cylinderGroup);
  disposables.push(glassMaterial, rimMat, bronzeMat);

  // 6. Delicate Interior Glass Dew Condensation Droplets (InstancedMesh)
  const dropCount = 110;
  const dropGeo = new THREE.SphereGeometry(0.0085, 6, 5);
  const dropMat = new THREE.MeshPhysicalMaterial({
    color: 0xe4f5f8,
    roughness: 0.03,
    metalness: 0.1,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const condensationMesh = new THREE.InstancedMesh(dropGeo, dropMat, dropCount);
  condensationMesh.renderOrder = 19;
  condensationMesh.frustumCulled = false;

  const dropMeta: Array<{ angle: number; yFrac: number; size: number }> = [];
  const dRng = seededRandom(5519);
  for (let i = 0; i < dropCount; i++) {
    dropMeta.push({
      angle: dRng() * Math.PI * 2,
      yFrac: 0.06 + dRng() * 0.68,
      size: 0.55 + dRng() * 0.85,
    });
  }

  let currentVessel: VesselStyle = 'dome';
  let currentHumidity = 0.25;

  const updateDropletTransforms = () => {
    const scaleMult = Math.max(0.001, currentHumidity * 1.05);
    dropMat.opacity = Math.min(0.42, currentHumidity * 0.46);
    condensationMesh.visible = currentHumidity > 0.05;

    for (let i = 0; i < dropCount; i++) {
      const m = dropMeta[i];
      let y = 0.85 + m.yFrac * 1.9;
      let rad = 2.25;
      if (currentVessel === 'dome') {
        y = 0.88 + m.yFrac * 2.15;
        if (y > 1.92) {
          const frac = Math.min(0.95, (y - 1.92) / 2.02);
          rad = Math.sqrt(Math.max(0.05, 1 - frac * frac)) * 2.26;
        } else {
          rad = 2.27;
        }
      } else if (currentVessel === 'geodesic') {
        // Keep droplets tucked inside the octagonal glass walls (inset by cos(PI/8) = 0.9238)
        y = 0.88 + m.yFrac * 1.32;
        const wallR = 2.34 - ((y - 0.06) / 2.19) * 0.08;
        rad = wallR * 0.91;
      } else {
        y = 0.86 + m.yFrac * 2.0;
        rad = 2.28;
      }
      const x = Math.cos(m.angle) * rad;
      const z = Math.sin(m.angle) * rad;
      dummy.position.set(x, y, z);
      dummy.lookAt(0, y, 0);
      const s = m.size * scaleMult;
      dummy.scale.set(s, s * 1.3, s * 0.42);
      dummy.updateMatrix();
      condensationMesh.setMatrixAt(i, dummy.matrix);
    }
    condensationMesh.instanceMatrix.needsUpdate = true;
  };

  root.add(condensationMesh);
  disposables.push(dropGeo, dropMat);

  const setVesselStyle = (style: VesselStyle) => {
    currentVessel = style;
    domeGroup.visible = style === 'dome';
    geodesicGroup.visible = style === 'geodesic';
    cylinderGroup.visible = style === 'cylinder';
    updateDropletTransforms();
  };

  const setHumidityVisuals = (mist: number, rain: number) => {
    currentHumidity = Math.min(1, mist * 0.65 + rain * 0.7);
    glassMaterial.roughness = 0.04 + mist * 0.1 + rain * 0.05;
    if (isSoftwareGl) {
      glassMaterial.opacity = 0.1 + mist * 0.06;
    }
    terrainMat.roughness = 0.92 - rain * 0.35 - mist * 0.12;
    waterMat.opacity = 0.66 + Math.min(0.28, rain * 0.25 + mist * 0.08);
    updateDropletTransforms();
  };

  setVesselStyle('dome');
  setHumidityVisuals(0.28, 0.18);

  return {
    root,
    terrainMesh,
    waterMesh,
    condensationMesh,
    glassMaterial,
    setVesselStyle,
    setHumidityVisuals,
    dispose: () => {
      for (const d of disposables) d.dispose();
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
        }
      });
    },
  };
}
