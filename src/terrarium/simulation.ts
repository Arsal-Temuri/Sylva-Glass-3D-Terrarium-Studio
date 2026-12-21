export type SpecimenKind = 'fern' | 'moss' | 'stone' | 'driftwood';

export type VesselStyle = 'dome' | 'geodesic' | 'cylinder';

export type CameraPresetId = 'overview' | 'macro' | 'topdown' | 'horizon';

export interface TerrariumItem {
  id: string;
  kind: SpecimenKind;
  variant: number; // 0, 1, 2
  x: number;
  z: number;
  rotation: number; // radians
  scale: number; // 0.6 - 1.65
  seed: number;
}

export interface AtmosphereState {
  timeOfDay: number; // 0..24 hours
  mist: number; // 0..1
  rain: number; // 0..1
}

export interface StudioState {
  vessel: VesselStyle;
  items: TerrariumItem[];
  atmosphere: AtmosphereState;
}

export interface SpecimenSpec {
  kind: SpecimenKind;
  label: string;
  shortLabel: string;
  variants: [string, string, string];
  defaultScale: number;
  footprintRadius: number;
  accentHex: string;
}

export const VESSEL_SOIL_RADIUS = 2.18;
export const WATER_BASIN_CENTER = { x: 0.68, z: 0.56 } as const;
export const WATER_LEVEL_Y = 0.615;

export const SPECIMEN_CATALOG: Record<SpecimenKind, SpecimenSpec> = {
  fern: {
    kind: 'fern',
    label: 'Woodland Fern',
    shortLabel: 'Fern',
    variants: ['Sword Arch', 'Maidenhair', 'Forest Rosette'],
    defaultScale: 1.0,
    footprintRadius: 0.34,
    accentHex: '#68A36D',
  },
  moss: {
    kind: 'moss',
    label: 'Velvet Moss',
    shortLabel: 'Moss',
    variants: ['Pillow Mound', 'Spreading Mat', 'Spore Cushion'],
    defaultScale: 1.0,
    footprintRadius: 0.32,
    accentHex: '#7FB05D',
  },
  stone: {
    kind: 'stone',
    label: 'River Stone',
    shortLabel: 'Stone',
    variants: ['Boulder Trio', 'Layered Slate', 'Mossy Cairn'],
    defaultScale: 1.0,
    footprintRadius: 0.36,
    accentHex: '#8E9694',
  },
  driftwood: {
    kind: 'driftwood',
    label: 'Gnarled Driftwood',
    shortLabel: 'Driftwood',
    variants: ['Arching Root', 'Forked Branch', 'Hollow Log'],
    defaultScale: 1.0,
    footprintRadius: 0.45,
    accentHex: '#A6896B',
  },
};

export const SPECIMEN_KINDS: SpecimenKind[] = ['fern', 'moss', 'stone', 'driftwood'];

export const VESSEL_OPTIONS: Array<{ id: VesselStyle; label: string; subtitle: string }> = [
  { id: 'dome', label: 'Apothecary Dome', subtitle: 'Blown glass cloche' },
  { id: 'geodesic', label: 'Wardian Atrium', subtitle: 'Faceted bronze ribs' },
  { id: 'cylinder', label: 'Open Cylinder', subtitle: 'Low-iron display vessel' },
];

export const TIME_PRESETS: Array<{ id: string; label: string; hour: number }> = [
  { id: 'dawn', label: 'Dawn', hour: 6.75 },
  { id: 'midday', label: 'Midday', hour: 12.5 },
  { id: 'golden', label: 'Golden Hour', hour: 17.35 },
  { id: 'twilight', label: 'Twilight', hour: 20.75 },
];

export interface CameraPreset {
  id: CameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export const CAMERA_PRESETS: CameraPreset[] = [
  { id: 'overview', label: 'Overview', position: [0.45, 3.85, 9.4], target: [0, 1.55, 0] },
  { id: 'macro', label: 'Macro', position: [2.45, 2.15, 3.55], target: [-0.2, 1.15, -0.1] },
  { id: 'topdown', label: 'Top', position: [0.0, 7.6, 2.65], target: [0, 0.85, 0] },
  { id: 'horizon', label: 'Horizon', position: [-4.9, 1.85, 6.2], target: [0.1, 1.45, 0] },
];

export function seededRandom(seed: number): () => number {
  let a = (seed >>> 0) || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Smooth organic soil heightfield inside the terrarium vessel.
 * Base soil starts around y = 0.68 above drainage gravel (0.08..0.34) and charcoal (0.34..0.48).
 * Features a lush back-left mossy bank and a gentle shallow front-right basin for rainwater ripples.
 */
export function terrainHeightAt(x: number, z: number): number {
  const r2 = x * x + z * z;
  const r = Math.sqrt(r2);

  // Back-left organic rise
  const dMound = Math.hypot(x + 0.68, z + 0.52);
  const mound = 0.27 * Math.exp(-(dMound * dMound) / 1.35);

  // Secondary subtle right-rear shoulder
  const dShoulder = Math.hypot(x - 0.85, z + 0.65);
  const shoulder = 0.13 * Math.exp(-(dShoulder * dShoulder) / 1.1);

  // Gentle shallow depression for damp pebble basin / rain-catch pool
  const dBasin = Math.hypot(x - WATER_BASIN_CENTER.x, z - WATER_BASIN_CENTER.z);
  const basin = -0.22 * Math.exp(-(dBasin * dBasin) / 0.44);

  // Fine organic micro-undulation
  const ripple =
    0.028 * Math.sin(x * 2.1 + 0.4) * Math.cos(z * 1.9 - 0.3) +
    0.014 * Math.cos((x - z) * 3.1);

  // Soft taper toward the glass wall so substrate meets the cutaway cleanly
  const edgeFalloff = r > 1.75 ? -0.055 * Math.min(1, (r - 1.75) / 0.5) : 0;

  return 0.71 + mound + shoulder + basin + ripple + edgeFalloff;
}

export function clampToVessel(
  x: number,
  z: number,
  vessel: VesselStyle,
  itemRadius = 0.28,
): { x: number; z: number } {
  const vesselMax =
    vessel === 'geodesic'
      ? VESSEL_SOIL_RADIUS * 0.88
      : vessel === 'cylinder'
        ? VESSEL_SOIL_RADIUS * 0.93
        : VESSEL_SOIL_RADIUS * 0.9;

  const limit = Math.max(0.4, vesselMax - itemRadius * 0.55);
  const dist = Math.hypot(x, z);
  if (dist <= limit || dist === 0) {
    return { x, z };
  }
  const factor = limit / dist;
  return { x: x * factor, z: z * factor };
}

export interface RGBTuple {
  r: number;
  g: number;
  b: number;
}

export interface SunLightingState {
  hour: number;
  formattedTime: string;
  phaseLabel: string;
  sunPosition: [number, number, number];
  sunColor: RGBTuple;
  sunIntensity: number;
  hemiSkyColor: RGBTuple;
  hemiGroundColor: RGBTuple;
  hemiIntensity: number;
  rimColor: RGBTuple;
  rimIntensity: number;
  backgroundColor: RGBTuple;
  fogColor: RGBTuple;
  fogDensity: number;
  exposure: number;
  isNight: boolean;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRGB(a: RGBTuple, b: RGBTuple, t: number): RGBTuple {
  return {
    r: lerp(a.r, b.r, t),
    g: lerp(a.g, b.g, t),
    b: lerp(a.b, b.b, t),
  };
}

interface LightingKeyframe {
  hour: number;
  sunColor: RGBTuple;
  sunIntensity: number;
  hemiSky: RGBTuple;
  hemiGround: RGBTuple;
  hemiIntensity: number;
  rimColor: RGBTuple;
  rimIntensity: number;
  bg: RGBTuple;
  exposure: number;
}

const LIGHTING_KEYFRAMES: LightingKeyframe[] = [
  {
    // Midnight
    hour: 0,
    sunColor: { r: 0.45, g: 0.62, b: 0.95 },
    sunIntensity: 0.85,
    hemiSky: { r: 0.16, g: 0.24, b: 0.38 },
    hemiGround: { r: 0.05, g: 0.06, b: 0.07 },
    hemiIntensity: 0.42,
    rimColor: { r: 0.38, g: 0.58, b: 0.92 },
    rimIntensity: 0.75,
    bg: { r: 0.035, g: 0.05, b: 0.075 },
    exposure: 0.98,
  },
  {
    // Pre-dawn blue hour
    hour: 5.5,
    sunColor: { r: 0.92, g: 0.58, b: 0.42 },
    sunIntensity: 1.3,
    hemiSky: { r: 0.32, g: 0.38, b: 0.52 },
    hemiGround: { r: 0.1, g: 0.09, b: 0.08 },
    hemiIntensity: 0.48,
    rimColor: { r: 0.65, g: 0.62, b: 0.8 },
    rimIntensity: 0.8,
    bg: { r: 0.065, g: 0.075, b: 0.1 },
    exposure: 1.0,
  },
  {
    // Warm apricot dawn
    hour: 7.0,
    sunColor: { r: 1.0, g: 0.72, b: 0.44 },
    sunIntensity: 2.35,
    hemiSky: { r: 0.52, g: 0.64, b: 0.76 },
    hemiGround: { r: 0.15, g: 0.13, b: 0.1 },
    hemiIntensity: 0.58,
    rimColor: { r: 0.9, g: 0.76, b: 0.62 },
    rimIntensity: 0.85,
    bg: { r: 0.1, g: 0.11, b: 0.11 },
    exposure: 1.04,
  },
  {
    // Crisp morning conservatory sun
    hour: 10.5,
    sunColor: { r: 1.0, g: 0.94, b: 0.84 },
    sunIntensity: 2.85,
    hemiSky: { r: 0.62, g: 0.76, b: 0.88 },
    hemiGround: { r: 0.18, g: 0.16, b: 0.12 },
    hemiIntensity: 0.62,
    rimColor: { r: 0.76, g: 0.88, b: 0.96 },
    rimIntensity: 0.85,
    bg: { r: 0.095, g: 0.115, b: 0.11 },
    exposure: 1.06,
  },
  {
    // Bright zenith midday
    hour: 13.0,
    sunColor: { r: 1.0, g: 0.97, b: 0.9 },
    sunIntensity: 3.1,
    hemiSky: { r: 0.68, g: 0.82, b: 0.94 },
    hemiGround: { r: 0.2, g: 0.18, b: 0.13 },
    hemiIntensity: 0.68,
    rimColor: { r: 0.82, g: 0.92, b: 1.0 },
    rimIntensity: 0.85,
    bg: { r: 0.115, g: 0.135, b: 0.132 },
    exposure: 1.08,
  },
  {
    // Rich amber golden hour
    hour: 17.5,
    sunColor: { r: 1.0, g: 0.58, b: 0.24 },
    sunIntensity: 2.95,
    hemiSky: { r: 0.52, g: 0.46, b: 0.58 },
    hemiGround: { r: 0.18, g: 0.11, b: 0.06 },
    hemiIntensity: 0.52,
    rimColor: { r: 1.0, g: 0.66, b: 0.34 },
    rimIntensity: 1.15,
    bg: { r: 0.11, g: 0.085, b: 0.072 },
    exposure: 1.05,
  },
  {
    // Cool indigo dusk / twilight
    hour: 20.5,
    sunColor: { r: 0.48, g: 0.64, b: 0.95 },
    sunIntensity: 1.05,
    hemiSky: { r: 0.2, g: 0.28, b: 0.46 },
    hemiGround: { r: 0.07, g: 0.08, b: 0.09 },
    hemiIntensity: 0.46,
    rimColor: { r: 0.42, g: 0.62, b: 0.95 },
    rimIntensity: 0.82,
    bg: { r: 0.042, g: 0.058, b: 0.09 },
    exposure: 1.0,
  },
  {
    // Wrap back to midnight
    hour: 24,
    sunColor: { r: 0.45, g: 0.62, b: 0.95 },
    sunIntensity: 0.85,
    hemiSky: { r: 0.16, g: 0.24, b: 0.38 },
    hemiGround: { r: 0.05, g: 0.06, b: 0.07 },
    hemiIntensity: 0.42,
    rimColor: { r: 0.38, g: 0.58, b: 0.92 },
    rimIntensity: 0.75,
    bg: { r: 0.035, g: 0.05, b: 0.075 },
    exposure: 0.98,
  },
];

export function formatClockHour(hour: number): string {
  const normalized = ((hour % 24) + 24) % 24;
  const wholeHours = Math.floor(normalized);
  const mins = Math.round((normalized - wholeHours) * 60) % 60;
  const period = wholeHours >= 12 ? 'PM' : 'AM';
  const h12 = wholeHours % 12 === 0 ? 12 : wholeHours % 12;
  return `${h12}:${String(mins).padStart(2, '0')} ${period}`;
}

export function getDayPhaseLabel(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 5.5 && h < 8.5) return 'Dawn';
  if (h >= 8.5 && h < 11.5) return 'Morning';
  if (h >= 11.5 && h < 15.5) return 'Midday';
  if (h >= 15.5 && h < 19.0) return 'Golden Hour';
  if (h >= 19.0 && h < 21.5) return 'Twilight';
  return 'Moonlit Night';
}

export function computeSunState(timeOfDay: number, mist = 0, rain = 0): SunLightingState {
  const h = ((timeOfDay % 24) + 24) % 24;

  let k0 = LIGHTING_KEYFRAMES[0];
  let k1 = LIGHTING_KEYFRAMES[LIGHTING_KEYFRAMES.length - 1];
  for (let i = 0; i < LIGHTING_KEYFRAMES.length - 1; i++) {
    if (h >= LIGHTING_KEYFRAMES[i].hour && h <= LIGHTING_KEYFRAMES[i + 1].hour) {
      k0 = LIGHTING_KEYFRAMES[i];
      k1 = LIGHTING_KEYFRAMES[i + 1];
      break;
    }
  }
  const span = Math.max(0.0001, k1.hour - k0.hour);
  const rawT = (h - k0.hour) / span;
  const t = rawT * rawT * (3 - 2 * rawT); // smoothstep

  const isNight = h < 5.75 || h > 19.5;
  // Sun travels east -> overhead -> west during daytime; moon takes a serene high back-arc at night
  let elevation: number;
  let azimuth: number;
  if (!isNight) {
    const dayProgress = (h - 5.75) / (19.5 - 5.75); // 0..1
    elevation = 0.22 + Math.sin(dayProgress * Math.PI) * 1.08;
    azimuth = lerp(-2.1, 2.1, dayProgress);
  } else {
    elevation = 0.72;
    azimuth = -0.85;
  }

  const radius = 11.5;
  const sunX = Math.sin(azimuth) * Math.cos(elevation) * radius;
  const sunY = Math.max(2.0, Math.sin(elevation) * radius);
  const sunZ = Math.cos(azimuth) * Math.cos(elevation) * radius * 0.65 + 2.4;

  const overcastDamp = 1 - rain * 0.24 - mist * 0.1;
  const bgBase = lerpRGB(k0.bg, k1.bg, t);
  const mistyBg: RGBTuple = {
    r: lerp(bgBase.r, bgBase.r * 0.85 + 0.08, mist * 0.35 + rain * 0.2),
    g: lerp(bgBase.g, bgBase.g * 0.88 + 0.09, mist * 0.35 + rain * 0.2),
    b: lerp(bgBase.b, bgBase.b * 0.92 + 0.1, mist * 0.35 + rain * 0.2),
  };

  return {
    hour: h,
    formattedTime: formatClockHour(h),
    phaseLabel: getDayPhaseLabel(h),
    sunPosition: [sunX, sunY, sunZ],
    sunColor: lerpRGB(k0.sunColor, k1.sunColor, t),
    sunIntensity: lerp(k0.sunIntensity, k1.sunIntensity, t) * overcastDamp,
    hemiSkyColor: lerpRGB(k0.hemiSky, k1.hemiSky, t),
    hemiGroundColor: lerpRGB(k0.hemiGround, k1.hemiGround, t),
    hemiIntensity: lerp(k0.hemiIntensity, k1.hemiIntensity, t) * (1 - rain * 0.08),
    rimColor: lerpRGB(k0.rimColor, k1.rimColor, t),
    rimIntensity: lerp(k0.rimIntensity, k1.rimIntensity, t),
    backgroundColor: mistyBg,
    fogColor: mistyBg,
    fogDensity: 0.022 + mist * 0.018 + rain * 0.01,
    exposure: lerp(k0.exposure, k1.exposure, t),
    isNight,
  };
}

export function createStarterItems(): TerrariumItem[] {
  return [
    // Arching hero driftwood across center-left slope
    { id: 'item-dw-1', kind: 'driftwood', variant: 0, x: -0.35, z: -0.18, rotation: 0.62, scale: 1.12, seed: 4101 },
    { id: 'item-dw-2', kind: 'driftwood', variant: 1, x: 0.55, z: -0.78, rotation: -1.15, scale: 0.85, seed: 4102 },

    // Tall woodland ferns framing rear bank
    { id: 'item-fn-1', kind: 'fern', variant: 0, x: -0.82, z: -0.78, rotation: 0.45, scale: 1.18, seed: 1201 },
    { id: 'item-fn-2', kind: 'fern', variant: 1, x: 0.15, z: -1.08, rotation: 2.1, scale: 1.05, seed: 1202 },
    { id: 'item-fn-3', kind: 'fern', variant: 2, x: -1.28, z: -0.05, rotation: 1.3, scale: 0.92, seed: 1203 },
    { id: 'item-fn-4', kind: 'fern', variant: 1, x: 1.05, z: -0.45, rotation: -0.8, scale: 0.86, seed: 1204 },

    // Anchoring river & slate stones near slope and damp rain basin
    { id: 'item-st-1', kind: 'stone', variant: 1, x: -0.92, z: 0.52, rotation: 0.7, scale: 1.08, seed: 3101 },
    { id: 'item-st-2', kind: 'stone', variant: 0, x: 0.14, z: 0.34, rotation: -0.45, scale: 0.95, seed: 3102 },
    { id: 'item-st-3', kind: 'stone', variant: 2, x: 1.24, z: 0.25, rotation: 1.85, scale: 0.82, seed: 3103 },

    // Velvet moss cushions tucked organically around roots & stone bases
    { id: 'item-ms-1', kind: 'moss', variant: 0, x: -0.42, z: 0.88, rotation: 0.3, scale: 1.15, seed: 2101 },
    { id: 'item-ms-2', kind: 'moss', variant: 2, x: -0.78, z: -0.18, rotation: 1.4, scale: 1.05, seed: 2102 },
    { id: 'item-ms-3', kind: 'moss', variant: 1, x: 0.58, z: -0.12, rotation: -0.6, scale: 0.96, seed: 2103 },
    { id: 'item-ms-4', kind: 'moss', variant: 0, x: -0.05, z: 1.16, rotation: 2.3, scale: 0.9, seed: 2104 },
  ];
}

export function createDefaultStudioState(): StudioState {
  return {
    vessel: 'dome',
    items: createStarterItems(),
    atmosphere: {
      timeOfDay: 10.5,
      mist: 0.28,
      rain: 0.18,
    },
  };
}

let idCounter = 100;

export function addItemToLayout(
  items: TerrariumItem[],
  vessel: VesselStyle,
  kind: SpecimenKind,
  x: number,
  z: number,
  variant = 0,
  seed?: number,
): { items: TerrariumItem[]; added: TerrariumItem } {
  const spec = SPECIMEN_CATALOG[kind];
  const clamped = clampToVessel(x, z, vessel, spec.footprintRadius);
  const actualSeed = seed ?? Math.floor(Date.now() % 100000) + idCounter * 137;
  const rng = seededRandom(actualSeed);
  idCounter += 1;
  const added: TerrariumItem = {
    id: `item-${kind.slice(0, 2)}-${Date.now().toString(36)}-${idCounter}`,
    kind,
    variant: ((variant % 3) + 3) % 3,
    x: clamped.x,
    z: clamped.z,
    rotation: rng() * Math.PI * 2,
    scale: spec.defaultScale,
    seed: actualSeed,
  };
  return { items: [...items, added], added };
}

export function updateItemInLayout(
  items: TerrariumItem[],
  vessel: VesselStyle,
  id: string,
  patch: Partial<Pick<TerrariumItem, 'x' | 'z' | 'rotation' | 'scale' | 'variant'>>,
): TerrariumItem[] {
  return items.map((item) => {
    if (item.id !== id) return item;
    const spec = SPECIMEN_CATALOG[item.kind];
    const nextX = patch.x ?? item.x;
    const nextZ = patch.z ?? item.z;
    const clamped = clampToVessel(nextX, nextZ, vessel, spec.footprintRadius);
    const nextScale =
      patch.scale !== undefined ? Math.min(1.65, Math.max(0.55, patch.scale)) : item.scale;
    const nextVariant =
      patch.variant !== undefined ? ((patch.variant % 3) + 3) % 3 : item.variant;
    return {
      ...item,
      x: clamped.x,
      z: clamped.z,
      rotation: patch.rotation ?? item.rotation,
      scale: nextScale,
      variant: nextVariant,
    };
  });
}

export function removeItemFromLayout(items: TerrariumItem[], id: string): TerrariumItem[] {
  return items.filter((item) => item.id !== id);
}

const VALID_VESSELS = new Set<VesselStyle>(['dome', 'geodesic', 'cylinder']);
const VALID_KINDS = new Set<SpecimenKind>(['fern', 'moss', 'stone', 'driftwood']);

export function serializeStudioState(state: StudioState): string {
  return JSON.stringify(state);
}

export function deserializeStudioState(raw: string | null): StudioState {
  if (!raw) return createDefaultStudioState();
  try {
    const parsed = JSON.parse(raw) as Partial<StudioState>;
    const vessel: VesselStyle =
      parsed.vessel && VALID_VESSELS.has(parsed.vessel) ? parsed.vessel : 'dome';

    const items: TerrariumItem[] = Array.isArray(parsed.items)
      ? parsed.items
          .filter(
            (it): it is TerrariumItem =>
              Boolean(it) &&
              typeof it.id === 'string' &&
              VALID_KINDS.has(it.kind) &&
              typeof it.x === 'number' &&
              typeof it.z === 'number' &&
              Number.isFinite(it.x) &&
              Number.isFinite(it.z),
          )
          .slice(0, 60)
          .map((it) => {
            const spec = SPECIMEN_CATALOG[it.kind];
            const clamped = clampToVessel(it.x, it.z, vessel, spec.footprintRadius);
            return {
              id: it.id,
              kind: it.kind,
              variant: Number.isInteger(it.variant) ? ((it.variant % 3) + 3) % 3 : 0,
              x: clamped.x,
              z: clamped.z,
              rotation: typeof it.rotation === 'number' && Number.isFinite(it.rotation) ? it.rotation : 0,
              scale:
                typeof it.scale === 'number' && Number.isFinite(it.scale)
                  ? Math.min(1.65, Math.max(0.55, it.scale))
                  : 1.0,
              seed: typeof it.seed === 'number' && Number.isFinite(it.seed) ? it.seed : 1001,
            };
          })
      : createStarterItems();

    const atm = parsed.atmosphere;
    const atmosphere: AtmosphereState = {
      timeOfDay:
        atm && typeof atm.timeOfDay === 'number' && Number.isFinite(atm.timeOfDay)
          ? ((atm.timeOfDay % 24) + 24) % 24
          : 10.5,
      mist:
        atm && typeof atm.mist === 'number' && Number.isFinite(atm.mist)
          ? Math.min(1, Math.max(0, atm.mist))
          : 0.28,
      rain:
        atm && typeof atm.rain === 'number' && Number.isFinite(atm.rain)
          ? Math.min(1, Math.max(0, atm.rain))
          : 0.18,
    };

    return { vessel, items, atmosphere };
  } catch {
    return createDefaultStudioState();
  }
}
