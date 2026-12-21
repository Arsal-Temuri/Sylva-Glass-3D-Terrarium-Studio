import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SPECIMEN_CATALOG, TerrariumItem, seededRandom } from './simulation';
import { TerrariumTextures } from './textures';

export interface SpecimenMaterials {
  fernYoung: THREE.MeshStandardMaterial;
  fernMature: THREE.MeshStandardMaterial;
  fernDeep: THREE.MeshStandardMaterial;
  fernStem: THREE.MeshStandardMaterial;
  fernCrown: THREE.MeshStandardMaterial;
  mossLush: THREE.MeshStandardMaterial;
  mossBright: THREE.MeshStandardMaterial;
  mossSpore: THREE.MeshStandardMaterial;
  stonePrimary: THREE.MeshStandardMaterial;
  stoneSlate: THREE.MeshStandardMaterial;
  stonePebble: THREE.MeshStandardMaterial;
  driftwoodLight: THREE.MeshStandardMaterial;
  driftwoodDark: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  proxyHidden: THREE.MeshBasicMaterial;
  setWetness: (wetness: number) => void;
  dispose: () => void;
}

export function createSpecimenMaterials(textures: TerrariumTextures): SpecimenMaterials {
  const fernYoung = new THREE.MeshStandardMaterial({
    color: 0x568f3a,
    roughness: 0.4,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const fernMature = new THREE.MeshStandardMaterial({
    color: 0x2d662d,
    roughness: 0.58,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const fernDeep = new THREE.MeshStandardMaterial({
    color: 0x1c4521,
    roughness: 0.68,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const fernStem = new THREE.MeshStandardMaterial({
    color: 0x243819,
    roughness: 0.52,
    metalness: 0.05,
  });
  const fernCrown = new THREE.MeshStandardMaterial({
    color: 0x322518,
    roughness: 0.92,
    metalness: 0.0,
  });

  const mossLush = new THREE.MeshStandardMaterial({
    color: 0xc2d6b6,
    map: textures.mossColor,
    bumpMap: textures.mossBump,
    bumpScale: 0.036,
    roughness: 0.94,
    metalness: 0.0,
  });
  const mossBright = new THREE.MeshStandardMaterial({
    color: 0x5c8b34,
    bumpMap: textures.mossBump,
    bumpScale: 0.028,
    roughness: 0.88,
    metalness: 0.0,
  });
  const mossSpore = new THREE.MeshStandardMaterial({
    color: 0xb68136,
    roughness: 0.45,
    metalness: 0.08,
  });

  const stonePrimary = new THREE.MeshStandardMaterial({
    color: 0x9aa09d,
    map: textures.stoneColor,
    bumpMap: textures.stoneBump,
    bumpScale: 0.035,
    roughness: 0.74,
    metalness: 0.06,
  });
  const stoneSlate = new THREE.MeshStandardMaterial({
    color: 0x4e5758,
    bumpMap: textures.stoneBump,
    bumpScale: 0.04,
    roughness: 0.66,
    metalness: 0.1,
  });
  const stonePebble = new THREE.MeshStandardMaterial({
    color: 0x6f6c64,
    bumpMap: textures.stoneBump,
    bumpScale: 0.018,
    roughness: 0.52,
    metalness: 0.05,
  });

  const driftwoodLight = new THREE.MeshStandardMaterial({
    color: 0xd0bca8,
    map: textures.barkColor,
    bumpMap: textures.barkBump,
    bumpScale: 0.042,
    roughness: 0.84,
    metalness: 0.02,
  });
  const driftwoodDark = new THREE.MeshStandardMaterial({
    color: 0x4b3828,
    bumpMap: textures.barkBump,
    bumpScale: 0.045,
    roughness: 0.78,
    metalness: 0.04,
  });

  const contactShadow = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });

  const proxyHidden = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });

  const setWetness = (wetness: number) => {
    const w = Math.min(1, Math.max(0, wetness));
    stonePrimary.roughness = 0.76 - w * 0.44;
    stoneSlate.roughness = 0.68 - w * 0.4;
    stonePebble.roughness = 0.54 - w * 0.32;
    driftwoodLight.roughness = 0.84 - w * 0.34;
    driftwoodDark.roughness = 0.78 - w * 0.34;
    fernYoung.roughness = 0.42 - w * 0.18;
    fernMature.roughness = 0.62 - w * 0.24;
  };

  const all = [
    fernYoung,
    fernMature,
    fernDeep,
    fernStem,
    fernCrown,
    mossLush,
    mossBright,
    mossSpore,
    stonePrimary,
    stoneSlate,
    stonePebble,
    driftwoodLight,
    driftwoodDark,
    contactShadow,
    proxyHidden,
  ];

  return {
    fernYoung,
    fernMature,
    fernDeep,
    fernStem,
    fernCrown,
    mossLush,
    mossBright,
    mossSpore,
    stonePrimary,
    stoneSlate,
    stonePebble,
    driftwoodLight,
    driftwoodDark,
    contactShadow,
    proxyHidden,
    setWetness,
    dispose: () => {
      for (const mat of all) mat.dispose();
    },
  };
}

export interface SwayPart {
  object: THREE.Object3D;
  baseRotX: number;
  baseRotZ: number;
  phase: number;
  amplitude: number;
}

function addContactShadow(group: THREE.Group, radius: number, mat: THREE.Material) {
  const disc = new THREE.Mesh(new THREE.CircleGeometry(radius, 20), mat);
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.015;
  disc.renderOrder = 2;
  group.add(disc);
}

function createTaperedTube(
  curve: THREE.CatmullRomCurve3,
  tubularSegments: number,
  radiusStart: number,
  radiusEnd: number,
  radialSegments = 7,
): THREE.BufferGeometry {
  const geom = new THREE.TubeGeometry(curve, tubularSegments, 1.0, radialSegments, false);
  const pos = geom.attributes.position;
  const center = new THREE.Vector3();
  const v = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    curve.getPointAt(t, center);
    const radius = radiusStart * (1 - t) + radiusEnd * t;
    for (let j = 0; j <= radialSegments; j++) {
      const idx = i * (radialSegments + 1) + j;
      v.fromBufferAttribute(pos, idx);
      v.sub(center).multiplyScalar(radius).add(center);
      pos.setXYZ(idx, v.x, v.y, v.z);
    }
  }
  pos.needsUpdate = true;
  geom.computeVertexNormals();
  return geom;
}

function createSculptedRockGeometry(
  radius: number,
  seed: number,
  squashY: number,
  facetDetail = 1,
): THREE.BufferGeometry {
  const rng = seededRandom(seed);
  const geom = new THREE.IcosahedronGeometry(radius, facetDetail);
  const pos = geom.attributes.position;
  const p1 = rng() * Math.PI * 2;
  const p2 = rng() * Math.PI * 2;
  const p3 = rng() * Math.PI * 2;
  const scaleX = 0.85 + rng() * 0.4;
  const scaleZ = 0.85 + rng() * 0.4;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const n =
      0.16 * Math.sin(x * 4.5 + p1) * Math.cos(z * 4.2 + p2) +
      0.11 * Math.cos(y * 5.2 + p3) +
      0.07 * Math.sin((x + y - z) * 6.0);
    const factor = 1 + n;
    x *= factor * scaleX;
    y *= factor * squashY;
    z *= factor * scaleZ;
    // Flatten underside slightly so rock sits firmly grounded in soil
    if (y < -radius * squashY * 0.35) {
      y = -radius * squashY * 0.35 + (y + radius * squashY * 0.35) * 0.25;
    }
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geom.computeVertexNormals();
  geom.computeBoundingBox();
  if (geom.boundingBox) {
    geom.translate(0, -geom.boundingBox.min.y - 0.025, 0);
  }
  return geom;
}

function buildPinnaLeafletGeometry(length: number, width: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(length * 0.35, width * 0.65, length, 0.002);
  shape.quadraticCurveTo(length * 0.35, -width * 0.55, 0, 0);
  const geom = new THREE.ShapeGeometry(shape, 4);
  // Gently cup the leaflet along its spine
  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = Math.sin((x / Math.max(0.01, length)) * Math.PI) * width * 0.24 - Math.abs(y) * 0.12;
    pos.setZ(i, z);
  }
  pos.needsUpdate = true;
  geom.computeVertexNormals();
  return geom;
}

function buildFernFrondGroup(
  variant: number,
  length: number,
  archHeight: number,
  droop: number,
  leafMat: THREE.Material,
  stemMat: THREE.Material,
  rng: () => number,
): THREE.Group {
  const frondGroup = new THREE.Group();

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, archHeight * 0.55, length * 0.24),
    new THREE.Vector3((rng() - 0.5) * 0.05, archHeight, length * 0.62),
    new THREE.Vector3((rng() - 0.5) * 0.07, archHeight - droop, length),
  ]);

  const stemGeo = createTaperedTube(curve, 12, 0.014, 0.003, 5);
  const stemMesh = new THREE.Mesh(stemGeo, stemMat);
  stemMesh.castShadow = true;
  frondGroup.add(stemMesh);

  const leafGeos: THREE.BufferGeometry[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const mat4 = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const posVec = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const sideVec = new THREE.Vector3();
  const normalVec = new THREE.Vector3();
  const basisMat = new THREE.Matrix4();

  if (variant === 2) {
    // Forest Rosette: wide ruffled undivided strap frond
    const segs = 12;
    const positions: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      curve.getPointAt(t, posVec);
      curve.getTangentAt(t, tangent).normalize();
      sideVec.crossVectors(tangent, up).normalize();
      if (sideVec.lengthSq() < 0.01) sideVec.set(1, 0, 0);
      normalVec.crossVectors(sideVec, tangent).normalize();

      const widthProfile = Math.sin(Math.pow(t, 0.72) * Math.PI) * (0.12 + length * 0.08);
      const ruffle = Math.sin(t * Math.PI * 7) * 0.014;

      const left = posVec.clone().addScaledVector(sideVec, -widthProfile).addScaledVector(normalVec, ruffle);
      const mid = posVec.clone().addScaledVector(normalVec, -0.01);
      const right = posVec.clone().addScaledVector(sideVec, widthProfile).addScaledVector(normalVec, -ruffle);

      positions.push(left.x, left.y, left.z, mid.x, mid.y, mid.z, right.x, right.y, right.z);

      if (i < segs) {
        const b = i * 3;
        const n = (i + 1) * 3;
        indices.push(b, b + 1, n, b + 1, n + 1, n);
        indices.push(b + 1, b + 2, n + 1, b + 2, n + 2, n + 1);
      }
    }
    const strapGeo = new THREE.BufferGeometry();
    strapGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    strapGeo.setIndex(indices);
    strapGeo.computeVertexNormals();
    const mesh = new THREE.Mesh(strapGeo, leafMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    frondGroup.add(mesh);
    return frondGroup;
  }

  // Variants 0 (Sword Arch) & 1 (Maidenhair)
  const pairs = variant === 0 ? 11 : 8;
  for (let i = 1; i <= pairs; i++) {
    const t = 0.14 + (i / (pairs + 0.5)) * 0.84;
    curve.getPointAt(t, posVec);
    curve.getTangentAt(t, tangent).normalize();
    sideVec.crossVectors(tangent, up).normalize();
    if (sideVec.lengthSq() < 0.01) sideVec.set(1, 0, 0);
    normalVec.crossVectors(sideVec, tangent).normalize();

    const envelope = Math.sin(Math.pow(t, 0.85) * Math.PI);
    const leafletLen =
      variant === 0
        ? (0.075 + length * 0.14) * (0.45 + envelope * 0.75)
        : (0.045 + length * 0.07) * (0.5 + envelope * 0.65);
    const leafletWid = variant === 0 ? leafletLen * 0.34 : leafletLen * 0.78;

    for (const dir of [-1, 1]) {
      const leaf = buildPinnaLeafletGeometry(leafletLen, leafletWid);
      // Orient leaflet outward along dir * sideVec, angled gently forward along tangent
      const outDir = sideVec
        .clone()
        .multiplyScalar(dir * 0.86)
        .addScaledVector(tangent, 0.45)
        .addScaledVector(normalVec, 0.14)
        .normalize();
      const perp = new THREE.Vector3().crossVectors(normalVec, outDir).normalize();
      const upLocal = new THREE.Vector3().crossVectors(outDir, perp).normalize();
      basisMat.makeBasis(outDir, perp, upLocal);
      quat.setFromRotationMatrix(basisMat);
      mat4.compose(posVec, quat, new THREE.Vector3(1, 1, 1));
      leaf.applyMatrix4(mat4);
      leafGeos.push(leaf);
    }
  }

  const merged = mergeGeometries(leafGeos, false);
  for (const g of leafGeos) g.dispose();
  if (merged) {
    const leafMesh = new THREE.Mesh(merged, leafMat);
    leafMesh.castShadow = true;
    leafMesh.receiveShadow = true;
    frondGroup.add(leafMesh);
  }

  return frondGroup;
}

function buildFernSpecimen(
  item: TerrariumItem,
  mats: SpecimenMaterials,
  swayParts: SwayPart[],
): THREE.Group {
  const rng = seededRandom(item.seed);
  const group = new THREE.Group();

  // 1. Central fibrous rhizome crown (grounded in soil)
  const crownGeo = createSculptedRockGeometry(0.11, item.seed + 7, 0.55, 1);
  const crown = new THREE.Mesh(crownGeo, mats.fernCrown);
  crown.castShadow = true;
  crown.receiveShadow = true;
  group.add(crown);

  // 2. Curled fiddlehead shoots emerging at center
  for (let f = 0; f < 3; f++) {
    const angle = (f / 3) * Math.PI * 2 + rng() * 0.8;
    const h = 0.14 + rng() * 0.1;
    const fiddleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.02, 0),
      new THREE.Vector3(Math.cos(angle) * 0.04, h * 0.65, Math.sin(angle) * 0.04),
      new THREE.Vector3(Math.cos(angle) * 0.09, h, Math.sin(angle) * 0.09),
      new THREE.Vector3(Math.cos(angle) * 0.06, h * 0.86, Math.sin(angle) * 0.06),
    ]);
    const fiddle = new THREE.Mesh(
      createTaperedTube(fiddleCurve, 10, 0.012, 0.005, 5),
      mats.fernYoung,
    );
    group.add(fiddle);
  }

  // 3. Radiating fronds in two natural whorls (inner bright young fronds + outer deep arching fronds)
  const frondCount = item.variant === 1 ? 10 : item.variant === 2 ? 9 : 8;
  for (let i = 0; i < frondCount; i++) {
    const isInner = i < Math.ceil(frondCount * 0.35);
    const angle = (i / frondCount) * Math.PI * 2 + (rng() - 0.5) * 0.32;
    const length = isInner ? 0.42 + rng() * 0.14 : 0.64 + rng() * 0.24;
    const archH = isInner ? 0.36 + rng() * 0.12 : 0.3 + rng() * 0.15;
    const droop = isInner ? 0.05 + rng() * 0.06 : 0.16 + rng() * 0.12;
    const mat = isInner ? mats.fernYoung : i % 2 === 0 ? mats.fernMature : mats.fernDeep;

    const frond = buildFernFrondGroup(item.variant, length, archH, droop, mat, mats.fernStem, rng);
    frond.position.y = 0.04;
    frond.rotation.y = angle;
    frond.rotation.x = isInner ? -0.18 : 0.06;
    group.add(frond);

    swayParts.push({
      object: frond,
      baseRotX: frond.rotation.x,
      baseRotZ: frond.rotation.z,
      phase: rng() * Math.PI * 2,
      amplitude: isInner ? 0.032 : 0.048,
    });
  }

  addContactShadow(group, 0.36, mats.contactShadow);
  return group;
}

function buildMossSpecimen(
  item: TerrariumItem,
  mats: SpecimenMaterials,
  swayParts: SwayPart[],
): THREE.Group {
  const rng = seededRandom(item.seed);
  const group = new THREE.Group();

  // 1. Multi-lobed organic velvet cushions (5-7 sculpted domes)
  const lobeCount = item.variant === 1 ? 7 : 5;
  for (let i = 0; i < lobeCount; i++) {
    const isCenter = i === 0;
    const rad = isCenter
      ? item.variant === 1
        ? 0.28
        : 0.24
      : (0.14 + rng() * 0.12) * (item.variant === 1 ? 1.1 : 0.95);
    const squash = item.variant === 1 ? 0.38 : item.variant === 2 ? 0.68 : 0.54;
    const geo = createSculptedRockGeometry(rad, item.seed + i * 31, squash, 2);
    const mesh = new THREE.Mesh(geo, i % 3 === 0 ? mats.mossBright : mats.mossLush);
    if (!isCenter) {
      const a = (i / (lobeCount - 1)) * Math.PI * 2 + rng() * 0.5;
      const dist = 0.14 + rng() * 0.16;
      mesh.position.set(Math.cos(a) * dist, -0.01, Math.sin(a) * dist);
    }
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // 2. Delicate sporophyte stalks + amber spore capsules (signature moss detail!)
  const sporeCount = item.variant === 2 ? 12 : item.variant === 0 ? 7 : 4;
  const capsuleGeo = new THREE.CapsuleGeometry(0.009, 0.014, 3, 6);
  for (let s = 0; s < sporeCount; s++) {
    const a = rng() * Math.PI * 2;
    const r = rng() * 0.24;
    const h = 0.14 + rng() * 0.14;
    const stalkGroup = new THREE.Group();
    const stalkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(Math.cos(a) * 0.018, h * 0.65, Math.sin(a) * 0.018),
      new THREE.Vector3(Math.cos(a) * 0.042, h, Math.sin(a) * 0.042),
    ]);
    const stalk = new THREE.Mesh(
      createTaperedTube(stalkCurve, 6, 0.0038, 0.0022, 4),
      mats.mossSpore,
    );
    const tip = new THREE.Mesh(capsuleGeo, mats.mossSpore);
    const tipPos = stalkCurve.getPointAt(1);
    tip.position.copy(tipPos);
    tip.rotation.z = 0.6;
    stalkGroup.add(stalk, tip);
    stalkGroup.position.set(Math.cos(a) * r, 0.08, Math.sin(a) * r);
    group.add(stalkGroup);

    swayParts.push({
      object: stalkGroup,
      baseRotX: 0,
      baseRotZ: 0,
      phase: rng() * Math.PI * 2,
      amplitude: 0.05,
    });
  }

  // 3. Small accent pebble nestled along edge
  const pebble = new THREE.Mesh(
    createSculptedRockGeometry(0.065, item.seed + 99, 0.55, 1),
    mats.stonePebble,
  );
  pebble.position.set(0.24, 0, 0.11);
  pebble.castShadow = true;
  pebble.receiveShadow = true;
  group.add(pebble);

  addContactShadow(group, 0.42, mats.contactShadow);
  return group;
}

function buildStoneSpecimen(item: TerrariumItem, mats: SpecimenMaterials): THREE.Group {
  const rng = seededRandom(item.seed);
  const group = new THREE.Group();

  if (item.variant === 1) {
    // Layered Slate: 4 angled stepped sedimentary slabs + moss seam
    for (let i = 0; i < 4; i++) {
      const r = 0.28 - i * 0.042;
      const slabGeo = createSculptedRockGeometry(r, item.seed + i * 19, 0.34, 1);
      const slab = new THREE.Mesh(slabGeo, i % 2 === 0 ? mats.stoneSlate : mats.stonePrimary);
      slab.position.set((rng() - 0.5) * 0.14, i * 0.095, (rng() - 0.5) * 0.12);
      slab.rotation.set((rng() - 0.5) * 0.22, rng() * Math.PI, (rng() - 0.5) * 0.24);
      slab.castShadow = true;
      slab.receiveShadow = true;
      group.add(slab);
    }
  } else if (item.variant === 2) {
    // Mossy Cairn: tall hero upright stone flanked by two shoulder stones
    const hero = new THREE.Mesh(
      createSculptedRockGeometry(0.24, item.seed + 3, 1.38, 1),
      mats.stonePrimary,
    );
    hero.rotation.z = 0.12;
    hero.castShadow = true;
    hero.receiveShadow = true;
    group.add(hero);

    const shoulderA = new THREE.Mesh(
      createSculptedRockGeometry(0.17, item.seed + 17, 0.72, 1),
      mats.stoneSlate,
    );
    shoulderA.position.set(0.22, 0, 0.08);
    shoulderA.castShadow = true;
    shoulderA.receiveShadow = true;
    group.add(shoulderA);

    const shoulderB = new THREE.Mesh(
      createSculptedRockGeometry(0.14, item.seed + 29, 0.65, 1),
      mats.stonePebble,
    );
    shoulderB.position.set(-0.2, 0, 0.12);
    shoulderB.castShadow = true;
    shoulderB.receiveShadow = true;
    group.add(shoulderB);
  } else {
    // River Boulder Trio: smooth rounded hero boulder + 2 companion stones
    const hero = new THREE.Mesh(
      createSculptedRockGeometry(0.29, item.seed + 11, 0.74, 2),
      mats.stonePrimary,
    );
    hero.castShadow = true;
    hero.receiveShadow = true;
    group.add(hero);

    const comp1 = new THREE.Mesh(
      createSculptedRockGeometry(0.18, item.seed + 23, 0.65, 2),
      mats.stoneSlate,
    );
    comp1.position.set(0.24, 0, -0.1);
    comp1.castShadow = true;
    comp1.receiveShadow = true;
    group.add(comp1);

    const comp2 = new THREE.Mesh(
      createSculptedRockGeometry(0.13, item.seed + 37, 0.58, 1),
      mats.stonePebble,
    );
    comp2.position.set(-0.18, 0, 0.18);
    comp2.castShadow = true;
    comp2.receiveShadow = true;
    group.add(comp2);
  }

  // Moss cap accent tucked on stone crevice
  const mossCap = new THREE.Mesh(
    createSculptedRockGeometry(0.11, item.seed + 71, 0.36, 1),
    mats.mossLush,
  );
  mossCap.position.set(0.05, item.variant === 2 ? 0.38 : 0.24, 0.02);
  mossCap.receiveShadow = true;
  group.add(mossCap);

  // Base scree pebbles (3 small grounded accents)
  for (let p = 0; p < 3; p++) {
    const a = (p / 3) * Math.PI * 2 + rng();
    const peb = new THREE.Mesh(
      createSculptedRockGeometry(0.048 + rng() * 0.025, item.seed + 100 + p, 0.55, 1),
      mats.stonePebble,
    );
    peb.position.set(Math.cos(a) * 0.3, 0, Math.sin(a) * 0.28);
    peb.receiveShadow = true;
    group.add(peb);
  }

  addContactShadow(group, 0.44, mats.contactShadow);
  return group;
}

function buildDriftwoodSpecimen(item: TerrariumItem, mats: SpecimenMaterials): THREE.Group {
  const rng = seededRandom(item.seed);
  const group = new THREE.Group();

  if (item.variant === 0) {
    // Arching Root: dramatic curved main root + 3 tapered offshoots + crevice moss
    const mainCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.56, 0.0, 0.14),
      new THREE.Vector3(-0.22, 0.36, 0.04),
      new THREE.Vector3(0.16, 0.44, -0.06),
      new THREE.Vector3(0.48, 0.18, -0.14),
      new THREE.Vector3(0.64, 0.01, -0.08),
    ]);
    const mainMesh = new THREE.Mesh(
      createTaperedTube(mainCurve, 22, 0.095, 0.038, 8),
      mats.driftwoodLight,
    );
    mainMesh.castShadow = true;
    mainMesh.receiveShadow = true;
    group.add(mainMesh);

    const spur1Curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.18, 0.34, 0.04),
      new THREE.Vector3(-0.26, 0.58, -0.1),
      new THREE.Vector3(-0.16, 0.78, -0.22),
    ]);
    const spur1 = new THREE.Mesh(
      createTaperedTube(spur1Curve, 12, 0.048, 0.012, 6),
      mats.driftwoodDark,
    );
    spur1.castShadow = true;
    group.add(spur1);

    const spur2Curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.18, 0.41, -0.06),
      new THREE.Vector3(0.32, 0.62, 0.1),
      new THREE.Vector3(0.46, 0.72, 0.2),
    ]);
    const spur2 = new THREE.Mesh(
      createTaperedTube(spur2Curve, 12, 0.04, 0.009, 6),
      mats.driftwoodLight,
    );
    spur2.castShadow = true;
    group.add(spur2);

    const rootLegCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.34, 0.24, 0.08),
      new THREE.Vector3(-0.4, 0.1, -0.14),
      new THREE.Vector3(-0.46, 0.0, -0.28),
    ]);
    const rootLeg = new THREE.Mesh(
      createTaperedTube(rootLegCurve, 8, 0.044, 0.018, 6),
      mats.driftwoodDark,
    );
    rootLeg.castShadow = true;
    group.add(rootLeg);

    // Moss tufts clinging to the upper driftwood ridge
    const mossA = new THREE.Mesh(
      createSculptedRockGeometry(0.1, item.seed + 51, 0.42, 1),
      mats.mossLush,
    );
    mossA.position.set(-0.04, 0.42, 0.0);
    group.add(mossA);

    const mossB = new THREE.Mesh(
      createSculptedRockGeometry(0.075, item.seed + 52, 0.44, 1),
      mats.mossBright,
    );
    mossB.position.set(0.24, 0.36, -0.08);
    group.add(mossB);
  } else if (item.variant === 1) {
    // Forked Branch: sculptural upward snag
    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.24, 0.0, 0.12),
      new THREE.Vector3(-0.08, 0.28, 0.04),
      new THREE.Vector3(0.12, 0.62, -0.08),
      new THREE.Vector3(0.34, 0.92, -0.18),
    ]);
    const trunk = new THREE.Mesh(
      createTaperedTube(trunkCurve, 18, 0.085, 0.016, 7),
      mats.driftwoodLight,
    );
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    group.add(trunk);

    const forkA = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.02, 0.44, -0.02),
      new THREE.Vector3(-0.18, 0.68, -0.14),
      new THREE.Vector3(-0.34, 0.84, -0.1),
    ]);
    const meshA = new THREE.Mesh(createTaperedTube(forkA, 12, 0.044, 0.01, 6), mats.driftwoodDark);
    meshA.castShadow = true;
    group.add(meshA);

    const forkB = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.14, 0.64, -0.08),
      new THREE.Vector3(0.24, 0.74, 0.12),
      new THREE.Vector3(0.34, 0.82, 0.22),
    ]);
    const meshB = new THREE.Mesh(createTaperedTube(forkB, 10, 0.032, 0.008, 6), mats.driftwoodLight);
    meshB.castShadow = true;
    group.add(meshB);

    const baseRoot = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.14, 0.14, 0.08),
      new THREE.Vector3(0.08, 0.05, 0.22),
      new THREE.Vector3(0.24, 0.0, 0.3),
    ]);
    const rootMesh = new THREE.Mesh(
      createTaperedTube(baseRoot, 8, 0.045, 0.018, 6),
      mats.driftwoodDark,
    );
    rootMesh.castShadow = true;
    group.add(rootMesh);

    const moss = new THREE.Mesh(
      createSculptedRockGeometry(0.085, item.seed + 61, 0.45, 1),
      mats.mossLush,
    );
    moss.position.set(-0.08, 0.24, 0.05);
    group.add(moss);
  } else {
    // Hollow Fallen Log with moss ridge & protruding knots
    const logCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.52, 0.07, 0.06),
      new THREE.Vector3(-0.14, 0.14, -0.02),
      new THREE.Vector3(0.24, 0.13, -0.05),
      new THREE.Vector3(0.54, 0.06, 0.04),
    ]);
    const logMesh = new THREE.Mesh(
      createTaperedTube(logCurve, 18, 0.115, 0.088, 9),
      mats.driftwoodDark,
    );
    logMesh.castShadow = true;
    logMesh.receiveShadow = true;
    group.add(logMesh);

    // Side splintered branch stub
    const stubCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.06, 0.15, -0.03),
      new THREE.Vector3(0.14, 0.34, -0.14),
      new THREE.Vector3(0.22, 0.44, -0.18),
    ]);
    const stub = new THREE.Mesh(
      createTaperedTube(stubCurve, 10, 0.042, 0.016, 6),
      mats.driftwoodLight,
    );
    stub.castShadow = true;
    group.add(stub);

    // Lush moss blanket perched along the fallen log's spine
    for (let m = 0; m < 3; m++) {
      const mPatch = new THREE.Mesh(
        createSculptedRockGeometry(0.095 + rng() * 0.025, item.seed + 80 + m, 0.42, 1),
        m === 1 ? mats.mossBright : mats.mossLush,
      );
      mPatch.position.set(-0.2 + m * 0.2, 0.2, -0.02);
      group.add(mPatch);
    }
  }

  addContactShadow(group, 0.56, mats.contactShadow);
  return group;
}

export function buildSpecimenObject(
  item: TerrariumItem,
  mats: SpecimenMaterials,
): { group: THREE.Group; proxy: THREE.Mesh; swayParts: SwayPart[] } {
  const swayParts: SwayPart[] = [];
  let group: THREE.Group;

  switch (item.kind) {
    case 'fern':
      group = buildFernSpecimen(item, mats, swayParts);
      break;
    case 'moss':
      group = buildMossSpecimen(item, mats, swayParts);
      break;
    case 'stone':
      group = buildStoneSpecimen(item, mats);
      break;
    case 'driftwood':
      group = buildDriftwoodSpecimen(item, mats);
      break;
  }

  group.name = item.id;
  group.userData.itemId = item.id;
  group.userData.kind = item.kind;

  // Lightweight invisible picking cylinder for responsive raycasting
  const spec = SPECIMEN_CATALOG[item.kind];
  const proxyHeight = item.kind === 'fern' || item.kind === 'driftwood' ? 0.72 : 0.38;
  const proxyGeo = new THREE.CylinderGeometry(
    spec.footprintRadius * 1.15,
    spec.footprintRadius * 1.15,
    proxyHeight,
    10,
  );
  proxyGeo.translate(0, proxyHeight / 2, 0);
  const proxy = new THREE.Mesh(proxyGeo, mats.proxyHidden);
  proxy.userData.itemId = item.id;
  proxy.name = `proxy-${item.id}`;
  group.add(proxy);

  return { group, proxy, swayParts };
}
