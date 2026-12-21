import * as THREE from 'three';
import {
  AtmosphereState,
  WATER_BASIN_CENTER,
  WATER_LEVEL_Y,
  computeSunState,
  seededRandom,
  terrainHeightAt,
} from './simulation';
import { TerrariumTextures } from './textures';

export interface AtmosphereRig {
  update: (dt: number, elapsed: number, atmosphere: AtmosphereState) => void;
  dispose: () => void;
}

interface MistParticle {
  sprite: THREE.Sprite;
  angle: number;
  radius: number;
  baseY: number;
  speed: number;
  scale: number;
  phase: number;
}

interface RainDrop {
  x: number;
  y: number;
  z: number;
  speed: number;
  len: number;
  maxY: number;
  minY: number;
}

interface WaterRipple {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  duration: number;
  maxScale: number;
}

const _dummy = new THREE.Object3D();
const _targetBg = new THREE.Color();
const _targetSun = new THREE.Color();
const _targetSky = new THREE.Color();
const _targetGround = new THREE.Color();
const _targetRim = new THREE.Color();
const _sunPos = new THREE.Vector3();

export function createAtmosphereRig(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  textures: TerrariumTextures,
  isSoftwareGl: boolean,
): AtmosphereRig {
  const disposables: Array<{ dispose: () => void }> = [];

  // 1. Balanced 3-Point Studio & Solar Rig
  const keyLight = new THREE.DirectionalLight(0xfff1dc, 3.0);
  keyLight.position.set(5, 8.5, 4.5);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 26;
  const d = 4.2;
  keyLight.shadow.camera.left = -d;
  keyLight.shadow.camera.right = d;
  keyLight.shadow.camera.top = d;
  keyLight.shadow.camera.bottom = -d;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  keyLight.shadow.radius = 3;
  scene.add(keyLight);

  const hemiLight = new THREE.HemisphereLight(0xc8e0f5, 0x453d2e, 0.95);
  hemiLight.position.set(0, 12, 0);
  scene.add(hemiLight);

  const rimLight = new THREE.DirectionalLight(0xd4e8f8, 0.9);
  rimLight.position.set(-5.5, 5.0, -6.2);
  scene.add(rimLight);

  const fog = new THREE.FogExp2(0x282d2b, 0.025);
  scene.fog = fog;
  scene.background = new THREE.Color(0x282d2b);

  // 2. Swirling Interior Volumetric Mist Sprites
  const mistGroup = new THREE.Group();
  const mistParticles: MistParticle[] = [];
  const mistRng = seededRandom(7331);
  const mistCount = 22;

  for (let i = 0; i < mistCount; i++) {
    const mat = new THREE.SpriteMaterial({
      map: textures.mistSprite,
      color: 0xe2f0eb,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.renderOrder = 14;
    const radius = 0.25 + mistRng() * 1.45;
    const angle = mistRng() * Math.PI * 2;
    const baseY = 0.88 + mistRng() * 0.86;
    const scale = 0.85 + mistRng() * 0.95;
    sprite.scale.set(scale * 1.35, scale * 0.62, 1);
    mistGroup.add(sprite);
    disposables.push(mat);

    mistParticles.push({
      sprite,
      angle,
      radius,
      baseY,
      speed: (0.07 + mistRng() * 0.09) * (mistRng() > 0.5 ? 1 : -1),
      scale,
      phase: mistRng() * Math.PI * 2,
    });
  }
  scene.add(mistGroup);

  // 3. Gentle Interior Raindrops (InstancedMesh)
  const rainCount = 170;
  const rainGeo = new THREE.CylinderGeometry(0.0045, 0.0025, 0.19, 4);
  const rainMat = new THREE.MeshBasicMaterial({
    color: 0xd8eef5,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, rainCount);
  rainMesh.renderOrder = 16;
  rainMesh.frustumCulled = false;
  scene.add(rainMesh);
  disposables.push(rainGeo, rainMat);

  const rainRng = seededRandom(9917);
  const drops: RainDrop[] = [];
  for (let i = 0; i < rainCount; i++) {
    const a = rainRng() * Math.PI * 2;
    const r = Math.sqrt(rainRng()) * 1.88;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const minY = terrainHeightAt(x, z) + 0.04;
    const maxY = 2.6 + (1 - r / 2.2) * 1.15;
    drops.push({
      x,
      z,
      y: minY + rainRng() * (maxY - minY),
      speed: 2.3 + rainRng() * 1.6,
      len: 0.7 + rainRng() * 0.65,
      maxY,
      minY,
    });
  }

  // 4. Expanding Water-Surface Ripples in Rain-Catch Basin
  const rippleGeo = new THREE.PlaneGeometry(0.28, 0.28);
  rippleGeo.rotateX(-Math.PI / 2);
  disposables.push(rippleGeo);
  const ripples: WaterRipple[] = [];
  const ripRng = seededRandom(4403);
  for (let i = 0; i < 10; i++) {
    const mat = new THREE.MeshBasicMaterial({
      map: textures.rippleRing,
      color: 0xdaf2f7,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(rippleGeo, mat);
    mesh.renderOrder = 6;
    const a = ripRng() * Math.PI * 2;
    const r = Math.sqrt(ripRng()) * 0.42;
    mesh.position.set(
      WATER_BASIN_CENTER.x + Math.cos(a) * r,
      WATER_LEVEL_Y + 0.008,
      WATER_BASIN_CENTER.z + Math.sin(a) * r,
    );
    scene.add(mesh);
    disposables.push(mat);
    ripples.push({
      mesh,
      mat,
      age: ripRng() * 1.6,
      duration: 1.05 + ripRng() * 0.65,
      maxScale: 0.65 + ripRng() * 0.75,
    });
  }

  // 5. Subtle Floating Sunbeam Dust Motes (visible in bright warm light)
  const moteCount = 48;
  const motePositions = new Float32Array(moteCount * 3);
  const motePhases = new Float32Array(moteCount);
  const moteRng = seededRandom(6123);
  for (let i = 0; i < moteCount; i++) {
    const a = moteRng() * Math.PI * 2;
    const r = Math.sqrt(moteRng()) * 1.75;
    motePositions[i * 3] = Math.cos(a) * r;
    motePositions[i * 3 + 1] = 1.0 + moteRng() * 2.25;
    motePositions[i * 3 + 2] = Math.sin(a) * r;
    motePhases[i] = moteRng() * Math.PI * 2;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    color: 0xfff3d4,
    size: 0.028,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const motePoints = new THREE.Points(moteGeo, moteMat);
  motePoints.renderOrder = 15;
  scene.add(motePoints);
  disposables.push(moteGeo, moteMat);

  let initialized = false;

  const update = (dt: number, elapsed: number, atmosphere: AtmosphereState) => {
    const sun = computeSunState(atmosphere.timeOfDay, atmosphere.mist, atmosphere.rain);
    const blend = initialized ? 1 - Math.exp(-6.5 * dt) : 1;
    initialized = true;

    _sunPos.set(sun.sunPosition[0], sun.sunPosition[1], sun.sunPosition[2]);
    keyLight.position.lerp(_sunPos, blend);

    _targetSun.setRGB(sun.sunColor.r, sun.sunColor.g, sun.sunColor.b);
    keyLight.color.lerp(_targetSun, blend);
    keyLight.intensity += (sun.sunIntensity - keyLight.intensity) * blend;

    _targetSky.setRGB(sun.hemiSkyColor.r, sun.hemiSkyColor.g, sun.hemiSkyColor.b);
    _targetGround.setRGB(sun.hemiGroundColor.r, sun.hemiGroundColor.g, sun.hemiGroundColor.b);
    hemiLight.color.lerp(_targetSky, blend);
    hemiLight.groundColor.lerp(_targetGround, blend);
    hemiLight.intensity += (sun.hemiIntensity - hemiLight.intensity) * blend;

    _targetRim.setRGB(sun.rimColor.r, sun.rimColor.g, sun.rimColor.b);
    rimLight.color.lerp(_targetRim, blend);
    rimLight.intensity += (sun.rimIntensity - rimLight.intensity) * blend;

    _targetBg.setRGB(sun.backgroundColor.r, sun.backgroundColor.g, sun.backgroundColor.b);
    if (scene.background instanceof THREE.Color) {
      scene.background.lerp(_targetBg, blend);
    }
    fog.color.lerp(_targetBg, blend);
    fog.density += (sun.fogDensity - fog.density) * blend;
    renderer.toneMappingExposure += (sun.exposure - renderer.toneMappingExposure) * blend;

    // Update Mist Clouds
    const mistLevel = atmosphere.mist;
    mistGroup.visible = mistLevel > 0.015;
    if (mistGroup.visible) {
      for (let i = 0; i < mistParticles.length; i++) {
        const p = mistParticles[i];
        const a = p.angle + elapsed * p.speed;
        const bob = Math.sin(elapsed * 0.55 + p.phase) * 0.08;
        p.sprite.position.set(Math.cos(a) * p.radius, p.baseY + bob, Math.sin(a) * p.radius);
        const pulse = 0.72 + 0.28 * Math.sin(elapsed * 0.4 + p.phase);
        const mat = p.sprite.material as THREE.SpriteMaterial;
        mat.opacity = mistLevel * 0.34 * pulse;
        // Tint mist gently by ambient sun/twilight color
        mat.color.setRGB(
          0.74 + sun.sunColor.r * 0.22,
          0.81 + sun.sunColor.g * 0.16,
          0.8 + sun.sunColor.b * 0.18,
        );
      }
    }

    // Update Gentle Rain
    const rainLevel = atmosphere.rain;
    const activeDrops = Math.floor(rainLevel * rainCount);
    rainMesh.visible = activeDrops > 0;
    rainMat.opacity = 0.22 + rainLevel * 0.32;
    if (rainMesh.visible) {
      const windX = 0.16 * Math.sin(elapsed * 0.35);
      for (let i = 0; i < rainCount; i++) {
        if (i >= activeDrops) {
          _dummy.position.set(0, -50, 0);
          _dummy.scale.setScalar(0.0001);
          _dummy.updateMatrix();
          rainMesh.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        const drop = drops[i];
        drop.y -= drop.speed * (0.75 + rainLevel * 0.5) * dt;
        if (drop.y < drop.minY) {
          drop.y = drop.maxY;
        }
        _dummy.position.set(drop.x + windX * (drop.maxY - drop.y) * 0.25, drop.y, drop.z);
        _dummy.rotation.set(0, 0, -windX * 0.12);
        _dummy.scale.set(1, drop.len, 1);
        _dummy.updateMatrix();
        rainMesh.setMatrixAt(i, _dummy.matrix);
      }
      rainMesh.instanceMatrix.needsUpdate = true;
    }

    // Update Water Pool Ripples
    for (let i = 0; i < ripples.length; i++) {
      const r = ripples[i];
      if (rainLevel < 0.04) {
        r.mesh.visible = false;
        continue;
      }
      r.mesh.visible = true;
      r.age += dt * (0.7 + rainLevel * 0.85);
      if (r.age >= r.duration) {
        r.age = 0;
        const a = ((i * 2.3999 + elapsed) % (Math.PI * 2));
        const rad = 0.05 + ((i * 0.37 + elapsed * 0.19) % 0.36);
        r.mesh.position.x = WATER_BASIN_CENTER.x + Math.cos(a) * rad;
        r.mesh.position.z = WATER_BASIN_CENTER.z + Math.sin(a) * rad;
      }
      const p = r.age / r.duration;
      const sc = 0.2 + p * r.maxScale;
      r.mesh.scale.setScalar(sc);
      r.mat.opacity = Math.sin(p * Math.PI) * (0.28 + rainLevel * 0.45);
    }

    // Gentle Sunbeam Motes
    const moteAlpha = sun.isNight ? 0.06 : Math.max(0.04, (1 - rainLevel * 0.8) * 0.26);
    moteMat.opacity = moteAlpha;
    motePoints.rotation.y = elapsed * 0.035;
  };

  return {
    update,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
