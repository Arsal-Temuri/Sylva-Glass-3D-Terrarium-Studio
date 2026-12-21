import * as THREE from 'three';
import { seededRandom } from './simulation';

export interface TerrariumTextures {
  soilColor: THREE.CanvasTexture;
  soilBump: THREE.CanvasTexture;
  strataColor: THREE.CanvasTexture;
  strataBump: THREE.CanvasTexture;
  mossColor: THREE.CanvasTexture;
  mossBump: THREE.CanvasTexture;
  barkColor: THREE.CanvasTexture;
  barkBump: THREE.CanvasTexture;
  stoneColor: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  walnutColor: THREE.CanvasTexture;
  walnutBump: THREE.CanvasTexture;
  mistSprite: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  rippleRing: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
  wrap = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  if (wrap) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

export function createTerrariumTextures(maxAnisotropy: number): TerrariumTextures {
  const aniso = Math.max(1, Math.min(8, maxAnisotropy));

  // 1. Rich Loam Soil (Color + Bump)
  const [soilC, soilCtx] = makeCanvas(512, 512);
  const [soilB, soilBCtx] = makeCanvas(512, 512);
  {
    const rng = seededRandom(101);
    soilCtx.fillStyle = '#2d231a';
    soilCtx.fillRect(0, 0, 512, 512);
    soilBCtx.fillStyle = '#606060';
    soilBCtx.fillRect(0, 0, 512, 512);

    // Organic soil clods & humus variation
    for (let i = 0; i < 4200; i++) {
      const x = rng() * 512;
      const y = rng() * 512;
      const r = 1.2 + rng() * 5.2;
      const tone = rng();
      if (tone < 0.45) {
        soilCtx.fillStyle = `rgba(34, 25, 18, ${0.35 + rng() * 0.4})`;
      } else if (tone < 0.82) {
        soilCtx.fillStyle = `rgba(62, 47, 34, ${0.3 + rng() * 0.35})`;
      } else if (tone < 0.94) {
        // Fine perlite/sand flecks
        soilCtx.fillStyle = `rgba(128, 114, 96, ${0.24 + rng() * 0.25})`;
      } else {
        // Subtle moss spores on soil
        soilCtx.fillStyle = `rgba(54, 76, 40, ${0.26 + rng() * 0.25})`;
      }
      soilCtx.beginPath();
      soilCtx.arc(x, y, r, 0, Math.PI * 2);
      soilCtx.fill();

      const bVal = Math.floor(70 + rng() * 145);
      soilBCtx.fillStyle = `rgba(${bVal},${bVal},${bVal},0.45)`;
      soilBCtx.beginPath();
      soilBCtx.arc(x, y, r * 0.9, 0, Math.PI * 2);
      soilBCtx.fill();
    }
  }
  const soilColor = configureTexture(soilC, true, aniso, 2.4, 2.4);
  const soilBump = configureTexture(soilB, false, aniso, 2.4, 2.4);

  // 2. Stratified Substrate Cutaway (Drainage pebbles -> Charcoal -> Sphagnum -> Loam Soil)
  const [strataC, strataCtx] = makeCanvas(512, 256);
  const [strataB, strataBCtx] = makeCanvas(512, 256);
  {
    const rng = seededRandom(202);
    // Vertical layout: y=0 (top loam) to y=256 (bottom river gravel)
    const grad = strataCtx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, '#2a2118');
    grad.addColorStop(0.46, '#231b14');
    grad.addColorStop(0.51, '#3b3222'); // thin moss/sphagnum divider
    grad.addColorStop(0.57, '#191a1b'); // activated charcoal layer
    grad.addColorStop(0.69, '#161718');
    grad.addColorStop(0.73, '#4c4942'); // river drainage gravel base
    grad.addColorStop(1.0, '#3d3a34');
    strataCtx.fillStyle = grad;
    strataCtx.fillRect(0, 0, 512, 256);

    strataBCtx.fillStyle = '#777777';
    strataBCtx.fillRect(0, 0, 512, 256);

    // Top soil texture flecks (y: 0..124)
    for (let i = 0; i < 1600; i++) {
      const x = rng() * 512;
      const y = rng() * 124;
      const r = 1 + rng() * 3.2;
      strataCtx.fillStyle = rng() > 0.5 ? 'rgba(65,49,35,0.45)' : 'rgba(20,14,10,0.45)';
      strataCtx.beginPath();
      strataCtx.arc(x, y, r, 0, Math.PI * 2);
      strataCtx.fill();

      const bv = Math.floor(65 + rng() * 110);
      strataBCtx.fillStyle = `rgba(${bv},${bv},${bv},0.5)`;
      strataBCtx.beginPath();
      strataBCtx.arc(x, y, r, 0, Math.PI * 2);
      strataBCtx.fill();
    }

    // Charcoal chips (y: 142..180)
    for (let i = 0; i < 600; i++) {
      const x = rng() * 512;
      const y = 142 + rng() * 38;
      const w = 2 + rng() * 5;
      const h = 1.5 + rng() * 3.5;
      const shade = Math.floor(18 + rng() * 28);
      strataCtx.fillStyle = `rgb(${shade},${shade + 1},${shade + 2})`;
      strataCtx.fillRect(x, y, w, h);
      strataBCtx.fillStyle = `rgb(${120 + shade * 2},${120 + shade * 2},${120 + shade * 2})`;
      strataBCtx.fillRect(x, y, w, h);
    }

    // River drainage pebbles (y: 184..256)
    const pebbleTones = ['#6f6a60', '#878073', '#56534d', '#9b9181', '#484a49', '#7d7365'];
    for (let i = 0; i < 380; i++) {
      const x = rng() * 512;
      const y = 186 + rng() * 68;
      const rx = 4 + rng() * 8.5;
      const ry = 3 + rng() * 5.2;
      const col = pebbleTones[Math.floor(rng() * pebbleTones.length)];
      strataCtx.save();
      strataCtx.translate(x, y);
      strataCtx.rotate((rng() - 0.5) * 0.7);
      strataCtx.fillStyle = col;
      strataCtx.beginPath();
      strataCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      strataCtx.fill();
      strataCtx.strokeStyle = 'rgba(20, 18, 16, 0.55)';
      strataCtx.lineWidth = 1;
      strataCtx.stroke();
      strataCtx.restore();

      strataBCtx.fillStyle = '#dadada';
      strataBCtx.beginPath();
      strataBCtx.ellipse(x, y, rx * 0.85, ry * 0.85, 0, 0, Math.PI * 2);
      strataBCtx.fill();
    }
  }
  const strataColor = configureTexture(strataC, true, aniso, 3, 1);
  const strataBump = configureTexture(strataB, false, aniso, 3, 1);

  // 3. Velvet Moss Micro-Relief
  const [mossC, mossCtx] = makeCanvas(512, 512);
  const [mossB, mossBCtx] = makeCanvas(512, 512);
  {
    const rng = seededRandom(303);
    mossCtx.fillStyle = '#335224';
    mossCtx.fillRect(0, 0, 512, 512);
    mossBCtx.fillStyle = '#555555';
    mossBCtx.fillRect(0, 0, 512, 512);

    const greens = ['#3f6b2a', '#4f8031', '#2c4c1f', '#649438', '#7ba842', '#263f1c'];
    for (let i = 0; i < 6500; i++) {
      const x = rng() * 512;
      const y = rng() * 512;
      const r = 1.0 + rng() * 3.4;
      mossCtx.fillStyle = greens[Math.floor(rng() * greens.length)];
      mossCtx.globalAlpha = 0.5 + rng() * 0.45;
      mossCtx.beginPath();
      mossCtx.arc(x, y, r, 0, Math.PI * 2);
      mossCtx.fill();

      const bv = Math.floor(80 + rng() * 170);
      mossBCtx.fillStyle = `rgba(${bv},${bv},${bv},0.55)`;
      mossBCtx.beginPath();
      mossBCtx.arc(x, y, r * 0.85, 0, Math.PI * 2);
      mossBCtx.fill();
    }
    mossCtx.globalAlpha = 1;
  }
  const mossColor = configureTexture(mossC, true, aniso, 2, 2);
  const mossBump = configureTexture(mossB, false, aniso, 2, 2);

  // 4. Weathered Driftwood Bark
  const [barkC, barkCtx] = makeCanvas(512, 512);
  const [barkB, barkBCtx] = makeCanvas(512, 512);
  {
    const rng = seededRandom(404);
    barkCtx.fillStyle = '#6f5c49';
    barkCtx.fillRect(0, 0, 512, 512);
    barkBCtx.fillStyle = '#787878';
    barkBCtx.fillRect(0, 0, 512, 512);

    // Fibrous longitudinal wood grain
    for (let i = 0; i < 420; i++) {
      const yBase = rng() * 512;
      const thickness = 1 + rng() * 3.5;
      const light = rng() > 0.48;
      barkCtx.strokeStyle = light
        ? `rgba(148, 128, 106, ${0.18 + rng() * 0.25})`
        : `rgba(54, 42, 32, ${0.22 + rng() * 0.35})`;
      barkCtx.lineWidth = thickness;
      barkCtx.beginPath();
      barkCtx.moveTo(0, yBase);
      const wave = (rng() - 0.5) * 26;
      barkCtx.bezierCurveTo(170, yBase + wave, 340, yBase - wave, 512, yBase);
      barkCtx.stroke();

      const bv = light ? 185 : 55;
      barkBCtx.strokeStyle = `rgba(${bv},${bv},${bv},0.5)`;
      barkBCtx.lineWidth = thickness;
      barkBCtx.beginPath();
      barkBCtx.moveTo(0, yBase);
      barkBCtx.bezierCurveTo(170, yBase + wave, 340, yBase - wave, 512, yBase);
      barkBCtx.stroke();
    }
  }
  const barkColor = configureTexture(barkC, true, aniso, 2, 1);
  const barkBump = configureTexture(barkB, false, aniso, 2, 1);

  // 5. River Stone Granite / Slate
  const [stoneC, stoneCtx] = makeCanvas(512, 512);
  const [stoneB, stoneBCtx] = makeCanvas(512, 512);
  {
    const rng = seededRandom(505);
    stoneCtx.fillStyle = '#666b68';
    stoneCtx.fillRect(0, 0, 512, 512);
    stoneBCtx.fillStyle = '#808080';
    stoneBCtx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 3600; i++) {
      const x = rng() * 512;
      const y = rng() * 512;
      const r = 1 + rng() * 6;
      const shade = Math.floor(68 + rng() * 72);
      const tint = rng() > 0.7 ? 6 : 0;
      stoneCtx.fillStyle = `rgba(${shade},${shade + tint},${shade + 2},${0.25 + rng() * 0.3})`;
      stoneCtx.beginPath();
      stoneCtx.arc(x, y, r, 0, Math.PI * 2);
      stoneCtx.fill();

      const bv = Math.floor(75 + rng() * 115);
      stoneBCtx.fillStyle = `rgba(${bv},${bv},${bv},0.35)`;
      stoneBCtx.beginPath();
      stoneBCtx.arc(x, y, r, 0, Math.PI * 2);
      stoneBCtx.fill();
    }

    // Subtle mineral quartz veins
    for (let i = 0; i < 16; i++) {
      stoneCtx.strokeStyle = `rgba(175, 178, 172, ${0.12 + rng() * 0.14})`;
      stoneCtx.lineWidth = 0.8 + rng() * 1.4;
      stoneCtx.beginPath();
      let x = rng() * 512;
      let y = rng() * 512;
      stoneCtx.moveTo(x, y);
      for (let s = 0; s < 6; s++) {
        x += (rng() - 0.5) * 90;
        y += (rng() - 0.5) * 90;
        stoneCtx.lineTo(x, y);
      }
      stoneCtx.stroke();
    }
  }
  const stoneColor = configureTexture(stoneC, true, aniso, 1.5, 1.5);
  const stoneBump = configureTexture(stoneB, false, aniso, 1.5, 1.5);

  // 6. Architectural Walnut Wood (Plinth & Studio Table)
  const [walC, walCtx] = makeCanvas(512, 512);
  const [walB, walBCtx] = makeCanvas(512, 512);
  {
    const rng = seededRandom(606);
    walCtx.fillStyle = '#3f2e22';
    walCtx.fillRect(0, 0, 512, 512);
    walBCtx.fillStyle = '#808080';
    walBCtx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 280; i++) {
      const y = rng() * 512;
      const w = 1 + rng() * 4.5;
      const dark = rng() > 0.45;
      walCtx.strokeStyle = dark
        ? `rgba(34, 22, 15, ${0.22 + rng() * 0.25})`
        : `rgba(92, 68, 48, ${0.18 + rng() * 0.2})`;
      walCtx.lineWidth = w;
      walCtx.beginPath();
      walCtx.moveTo(0, y);
      walCtx.bezierCurveTo(170, y + (rng() - 0.5) * 14, 340, y + (rng() - 0.5) * 14, 512, y);
      walCtx.stroke();

      const bv = dark ? 100 : 145;
      walBCtx.strokeStyle = `rgba(${bv},${bv},${bv},0.35)`;
      walBCtx.lineWidth = w;
      walBCtx.beginPath();
      walBCtx.moveTo(0, y);
      walBCtx.lineTo(512, y);
      walBCtx.stroke();
    }
  }
  const walnutColor = configureTexture(walC, true, aniso, 2, 2);
  const walnutBump = configureTexture(walB, false, aniso, 2, 2);

  // 7. Soft Billowing Mist Puff Sprite
  const [mistC, mistCtx] = makeCanvas(256, 256);
  {
    const rng = seededRandom(707);
    mistCtx.clearRect(0, 0, 256, 256);
    for (let i = 0; i < 14; i++) {
      const cx = 128 + (rng() - 0.5) * 76;
      const cy = 128 + (rng() - 0.5) * 58;
      const rad = 42 + rng() * 54;
      const g = mistCtx.createRadialGradient(cx, cy, 4, cx, cy, rad);
      g.addColorStop(0, 'rgba(235, 245, 242, 0.22)');
      g.addColorStop(0.55, 'rgba(220, 236, 232, 0.08)');
      g.addColorStop(1, 'rgba(210, 230, 226, 0.0)');
      mistCtx.fillStyle = g;
      mistCtx.beginPath();
      mistCtx.arc(cx, cy, rad, 0, Math.PI * 2);
      mistCtx.fill();
    }
  }
  const mistSprite = configureTexture(mistC, true, 1, 1, 1, false);

  // 8. Soft Radial Contact Shadow Disc
  const [shadC, shadCtx] = makeCanvas(128, 128);
  {
    const g = shadCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
    g.addColorStop(0, 'rgba(6, 8, 6, 0.72)');
    g.addColorStop(0.45, 'rgba(6, 8, 6, 0.34)');
    g.addColorStop(1, 'rgba(6, 8, 6, 0.0)');
    shadCtx.fillStyle = g;
    shadCtx.fillRect(0, 0, 128, 128);
  }
  const contactShadow = configureTexture(shadC, true, 1, 1, 1, false);

  // 9. Expanding Rain Ripple Ring
  const [ripC, ripCtx] = makeCanvas(128, 128);
  {
    ripCtx.clearRect(0, 0, 128, 128);
    ripCtx.strokeStyle = 'rgba(220, 242, 248, 0.75)';
    ripCtx.lineWidth = 3;
    ripCtx.beginPath();
    ripCtx.arc(64, 64, 48, 0, Math.PI * 2);
    ripCtx.stroke();

    ripCtx.strokeStyle = 'rgba(220, 242, 248, 0.35)';
    ripCtx.lineWidth = 2;
    ripCtx.beginPath();
    ripCtx.arc(64, 64, 34, 0, Math.PI * 2);
    ripCtx.stroke();
  }
  const rippleRing = configureTexture(ripC, true, 1, 1, 1, false);

  const all = [
    soilColor,
    soilBump,
    strataColor,
    strataBump,
    mossColor,
    mossBump,
    barkColor,
    barkBump,
    stoneColor,
    stoneBump,
    walnutColor,
    walnutBump,
    mistSprite,
    contactShadow,
    rippleRing,
  ];

  return {
    soilColor,
    soilBump,
    strataColor,
    strataBump,
    mossColor,
    mossBump,
    barkColor,
    barkBump,
    stoneColor,
    stoneBump,
    walnutColor,
    walnutBump,
    mistSprite,
    contactShadow,
    rippleRing,
    dispose: () => {
      for (const tex of all) tex.dispose();
    },
  };
}
