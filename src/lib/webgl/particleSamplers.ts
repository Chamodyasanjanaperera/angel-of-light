// Real-time 3D Particle Geometry Samplers for:
// 01: Engraved Golden Araliya Ring Emblem (Loader)
// 02: Hero GPU Particle Portrait (chukus-dress.jpg)
// 07: Morphing Keepsakes Carousel (Luminous Tree, White Araliya, Her Storybook)

export interface ParticleCloudData {
  positions: Float32Array;
  colors: Float32Array;
  sizes: Float32Array;
  ringGroups: Float32Array;
  seeds: Float32Array;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * 01 — Engraved Circular Golden Araliya Ring Emblem
 * 3 independently rotating concentric rings + central 5-petal Araliya bloom
 */
export function generateLoaderEmblem(count: number): ParticleCloudData {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const ringGroups = new Float32Array(count);
  const seeds = new Float32Array(count);
  const rand = seededRand(104729);

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    const u = rand();
    seeds[i] = rand();

    if (u < 0.24) {
      // Outer delicate engraved gold ring (group 1)
      const angle = rand() * Math.PI * 2;
      const tick = Math.sin(angle * 36) > 0.7 ? 0.06 : 0;
      const r = 1.62 + (rand() - 0.5) * 0.045 + tick;
      positions[i3] = Math.cos(angle) * r;
      positions[i3 + 1] = Math.sin(angle) * r;
      positions[i3 + 2] = (rand() - 0.5) * 0.08;
      colors[i3] = 0.91;
      colors[i3 + 1] = 0.76;
      colors[i3 + 2] = 0.48;
      sizes[i] = 0.8 + rand() * 0.9;
      ringGroups[i] = 1.0;
    } else if (u < 0.44) {
      // Middle counter-rotating dashed arc ring (group 2)
      const seg = Math.floor(rand() * 6);
      const angle = (seg / 6) * Math.PI * 2 + rand() * (Math.PI / 4.1);
      const r = 1.32 + (rand() - 0.5) * 0.038;
      positions[i3] = Math.cos(angle) * r;
      positions[i3 + 1] = Math.sin(angle) * r;
      positions[i3 + 2] = (rand() - 0.5) * 0.1;
      colors[i3] = 0.97;
      colors[i3 + 1] = 0.87;
      colors[i3 + 2] = 0.65;
      sizes[i] = 0.75 + rand() * 0.85;
      ringGroups[i] = 2.0;
    } else if (u < 0.58) {
      // Inner halo ring (group 3)
      const angle = rand() * Math.PI * 2;
      const r = 1.02 + (rand() - 0.5) * 0.03;
      positions[i3] = Math.cos(angle) * r;
      positions[i3 + 1] = Math.sin(angle) * r;
      positions[i3 + 2] = (rand() - 0.5) * 0.06;
      colors[i3] = 0.88;
      colors[i3 + 1] = 0.72;
      colors[i3 + 2] = 0.44;
      sizes[i] = 0.7 + rand() * 0.7;
      ringGroups[i] = 3.0;
    } else if (u < 0.9) {
      // Central 5-petal Araliya flower (group 0)
      const petal = Math.floor(rand() * 5);
      const baseAngle = (petal / 5) * Math.PI * 2 + Math.PI / 2;
      const t = Math.pow(rand(), 0.72); // radial along petal
      const spread = (rand() - 0.5) * 2.0;
      const width = Math.sin(t * Math.PI) * 0.34;
      const localX = t * 0.82;
      const localY = spread * width;
      // Slight graceful swirl of frangipani petals
      const twist = t * 0.24;
      const ca = Math.cos(baseAngle + twist);
      const sa = Math.sin(baseAngle + twist);

      positions[i3] = localX * ca - localY * sa;
      positions[i3 + 1] = localX * sa + localY * ca;
      positions[i3 + 2] = Math.sin(t * Math.PI) * 0.14 + (rand() - 0.5) * 0.04;

      // Golden heart -> creamy ivory petals
      const goldMix = Math.max(0, 1 - t * 2.1);
      colors[i3] = 0.96 * (1 - goldMix) + 0.96 * goldMix;
      colors[i3 + 1] = 0.94 * (1 - goldMix) + 0.76 * goldMix;
      colors[i3 + 2] = 0.89 * (1 - goldMix) + 0.36 * goldMix;
      sizes[i] = 0.95 + rand() * 1.1;
      ringGroups[i] = 0.0;
    } else {
      // Ambient drifting midnight-gold stardust around emblem
      const angle = rand() * Math.PI * 2;
      const r = 1.7 + rand() * 2.4;
      positions[i3] = Math.cos(angle) * r;
      positions[i3 + 1] = Math.sin(angle) * r;
      positions[i3 + 2] = (rand() - 0.5) * 1.4;
      colors[i3] = 0.91;
      colors[i3 + 1] = 0.76;
      colors[i3 + 2] = 0.48;
      sizes[i] = 0.45 + rand() * 0.75;
      ringGroups[i] = 1.0;
    }
  }

  return { positions, colors, sizes, ringGroups, seeds };
}

/**
 * Sample an image into a GPU particle cloud with porous edges & 3D sculptural depth.
 */
export async function sampleImageToParticles(
  url: string,
  count: number,
  mode: 'portrait' | 'tree' | 'book',
  scaleX = 2.6,
  scaleY = 3.4
): Promise<ParticleCloudData> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = reject;
    el.src = url;
  });

  const sampleW = mode === 'tree' ? 240 : 200;
  const sampleH = Math.round(sampleW * (img.height / Math.max(1, img.width)));
  const canvas = document.createElement('canvas');
  canvas.width = sampleW;
  canvas.height = sampleH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  ctx.drawImage(img, 0, 0, sampleW, sampleH);
  const { data } = ctx.getImageData(0, 0, sampleW, sampleH);

  // Build importance-weighted candidate list
  const candidates: number[] = [];
  const weights: number[] = [];
  let totalWeight = 0;

  for (let y = 0; y < sampleH; y++) {
    const ny = (y / (sampleH - 1)) * 2 - 1; // -1..1
    for (let x = 0; x < sampleW; x++) {
      const nx = (x / (sampleW - 1)) * 2 - 1;
      const idx = (y * sampleW + x) * 4;
      const r = data[idx] / 255;
      const g = data[idx + 1] / 255;
      const b = data[idx + 2] / 255;
      const lum = r * 0.299 + g * 0.587 + b * 0.114;

      let w = 0;
      if (mode === 'portrait') {
        // Tight porous silhouette mask centered strictly on Chukus (excludes background passerby)
        const ex = (nx + 0.09) / 0.44;
        const ey = (ny + 0.02) / 0.88;
        const radial = Math.hypot(ex, ey);
        const edgeFade = Math.max(0, 1 - Math.pow(Math.max(0, (radial - 0.56) / 0.44), 1.6));
        if (edgeFade <= 0.02) continue;
        // Keep her face & Araliya crystal-clear; concentrate fine dust on shoulders, silhouette & dress hem
        const faceDist = Math.hypot((nx + 0.09) / 0.2, (ny + 0.54) / 0.24);
        const faceClear = Math.min(1, Math.pow(Math.max(0, (faceDist - 0.55) / 0.75), 1.6));
        const rimBoost = 0.55 + 0.75 * Math.min(1, radial);
        w = (0.14 + Math.pow(lum, 0.9) * 1.25) * edgeFade * (0.06 + 0.94 * faceClear) * rimBoost;
      } else if (mode === 'tree') {
        // Luminous particle tree: keep bright glowing star-canopy & golden roots
        if (lum < 0.07) continue;
        const edgeX = Math.max(0, 1 - Math.pow(Math.abs(nx), 4));
        w = Math.pow(lum, 1.05) * edgeX;
      } else {
        // Storybook cover: crisp gold filigree & lettering + deep velvet frame
        const edgeFade =
          Math.max(0, 1 - Math.pow(Math.abs(nx), 10)) *
          Math.max(0, 1 - Math.pow(Math.abs(ny), 10));
        w = (0.24 + Math.pow(lum, 0.9) * 1.75) * edgeFade;
      }

      if (w > 0.015) {
        candidates.push(y * sampleW + x);
        totalWeight += w;
        weights.push(totalWeight);
      }
    }
  }

  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const ringGroups = new Float32Array(count);
  const seeds = new Float32Array(count);
  const rand = seededRand(mode === 'portrait' ? 20261 : mode === 'tree' ? 30391 : 40471);

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    seeds[i] = rand();
    ringGroups[i] = 0;

    // 7% floating atmospheric aura dust around the edges
    if (i > count * 0.93) {
      const ang = rand() * Math.PI * 2;
      const rad = 0.85 + rand() * 1.35;
      positions[i3] = Math.cos(ang) * rad * (scaleX * 0.58);
      positions[i3 + 1] = Math.sin(ang) * rad * (scaleY * 0.55);
      positions[i3 + 2] = (rand() - 0.5) * 0.9;
      colors[i3] = 0.91;
      colors[i3 + 1] = 0.76;
      colors[i3 + 2] = 0.48;
      sizes[i] = 0.5 + rand() * 0.8;
      continue;
    }

    // Binary search in cumulative weight table
    const target = rand() * totalWeight;
    let lo = 0;
    let hi = weights.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (weights[mid] < target) lo = mid + 1;
      else hi = mid;
    }

    const pix = candidates[lo];
    const px = pix % sampleW;
    const py = Math.floor(pix / sampleW);
    const nx = (px / (sampleW - 1)) * 2 - 1;
    const ny = -((py / (sampleH - 1)) * 2 - 1);

    const idx = pix * 4;
    const r = data[idx] / 255;
    const g = data[idx + 1] / 255;
    const b = data[idx + 2] / 255;
    const lum = r * 0.299 + g * 0.587 + b * 0.114;

    // Tiny sub-pixel jitter so it looks like organic dust, never a rigid grid
    const jx = (rand() - 0.5) * (scaleX / sampleW) * 1.85;
    const jy = (rand() - 0.5) * (scaleY / sampleH) * 1.85;

    let x = nx * (scaleX * 0.5) + jx;
    let y = ny * (scaleY * 0.5) + jy;
    let z = 0;

    if (mode === 'portrait') {
      // Align upward with the cinema-poster feathered portrait centerpiece
      x = (nx + 0.08) * (scaleX * 0.52) + jx;
      y = ny * (scaleY * 0.48) + 0.26 + jy;
      const dome = Math.max(0, 1 - (nx * nx * 0.7 + ny * ny * 0.55));
      z = lum * 0.26 + dome * 0.2 + (rand() - 0.5) * 0.1;
      // True-color RGB blended delicately with warm candlelight gold (#e8c37a) highlights
      const goldHint = 0.22 + lum * 0.2;
      colors[i3] = Math.min(1, r * (1 - goldHint) + 0.91 * goldHint);
      colors[i3 + 1] = Math.min(1, g * (1 - goldHint) + 0.76 * goldHint);
      colors[i3 + 2] = Math.min(1, b * (1 - goldHint) + 0.48 * goldHint);
      sizes[i] = 0.55 + lum * 0.85 + rand() * 0.4;
    } else if (mode === 'tree') {
      // 3D volumetric tree canopy & roots!
      const theta = (rand() - 0.5) * Math.PI * 1.15;
      const depthRadius = Math.max(0.08, Math.abs(nx) * 0.92 + 0.12);
      z = Math.sin(theta) * depthRadius * 0.9 + (lum - 0.4) * 0.35;
      x *= 0.94;
      colors[i3] = Math.min(1, r * 1.08 + 0.06);
      colors[i3 + 1] = Math.min(1, g * 1.04 + 0.04);
      colors[i3 + 2] = Math.min(1, b * 1.05 + 0.03);
      sizes[i] = 0.75 + lum * 1.65 + rand() * 0.4;
    } else {
      // 3D floating hardcover book with subtle spine curve
      const curve = Math.cos(nx * 1.35) * 0.22;
      z = curve + lum * 0.16 + (rand() - 0.5) * 0.06;
      // Tilt slightly like a treasured keepsake
      const ry = -0.22;
      const rx = x * Math.cos(ry) - z * Math.sin(ry);
      const rz = x * Math.sin(ry) + z * Math.cos(ry);
      x = rx;
      z = rz;
      colors[i3] = Math.min(1, r * 1.05 + 0.06);
      colors[i3 + 1] = Math.min(1, g * 0.98 + 0.04);
      colors[i3 + 2] = Math.min(1, b * 0.88 + 0.02);
      sizes[i] = 0.85 + lum * 1.35 + rand() * 0.35;
    }

    positions[i3] = x;
    positions[i3 + 1] = y;
    positions[i3 + 2] = z;
  }

  return { positions, colors, sizes, ringGroups, seeds };
}

/**
 * 07 Slide 02/03 — Procedural 3D White Araliya (Plumeria) Blossom Sculpture
 */
export function generateAraliyaSculpture(count: number): ParticleCloudData {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const ringGroups = new Float32Array(count);
  const seeds = new Float32Array(count);
  const rand = seededRand(50581);

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    const u = rand();
    seeds[i] = rand();
    ringGroups[i] = 0;

    if (u < 0.84) {
      // 5 sculpted curved Frangipani petals arranged in a lush 3D cup
      const petal = Math.floor(rand() * 5);
      const baseAngle = (petal / 5) * Math.PI * 2 + Math.PI / 10;
      const t = Math.pow(rand(), 0.7); // 0 center -> 1 petal tip
      const s = (rand() - 0.5) * 2.0; // -1..1 across petal width

      const petalLen = 1.68;
      const petalWidth = Math.sin(Math.pow(t, 0.85) * Math.PI) * 0.68;

      const lx = t * petalLen;
      const ly = s * petalWidth;
      // Graceful 3D upward cup + gentle frangipani petal curl
      const cupZ = Math.pow(t, 1.35) * 0.52 - Math.abs(s) * 0.14 + s * 0.12;
      const swirl = t * 0.34;
      const ca = Math.cos(baseAngle + swirl);
      const sa = Math.sin(baseAngle + swirl);

      const x = lx * ca - ly * sa;
      const y = lx * sa + ly * ca;
      // Slight tilt toward viewer so the bloom faces the camera gracefully
      const tilt = 0.28;
      positions[i3] = x + (rand() - 0.5) * 0.035;
      positions[i3 + 1] = y * Math.cos(tilt) - cupZ * Math.sin(tilt) + (rand() - 0.5) * 0.035;
      positions[i3 + 2] = y * Math.sin(tilt) + cupZ * Math.cos(tilt) + (rand() - 0.5) * 0.035;

      // Iconic Araliya gradient: glowing warm golden-yellow heart -> soft ivory-white petals
      const goldCore = Math.max(0, 1 - t * 2.15);
      const rimGlow = Math.pow(Math.abs(s), 2.2) * 0.18;
      colors[i3] = 0.96 * (1 - goldCore) + 0.98 * goldCore;
      colors[i3 + 1] = (0.94 + rimGlow * 0.04) * (1 - goldCore) + 0.77 * goldCore;
      colors[i3 + 2] = (0.89 - rimGlow * 0.06) * (1 - goldCore) + 0.25 * goldCore;

      sizes[i] = 0.95 + (1 - t * 0.3) * 0.95 + rand() * 0.45;
    } else if (u < 0.92) {
      // Delicate glowing stamen / golden pollen mist rising from the flower heart
      const ang = rand() * Math.PI * 2;
      const rad = Math.pow(rand(), 1.4) * 0.42;
      positions[i3] = Math.cos(ang) * rad;
      positions[i3 + 1] = Math.sin(ang) * rad;
      positions[i3 + 2] = 0.12 + rand() * 0.55;
      colors[i3] = 0.98;
      colors[i3 + 1] = 0.84;
      colors[i3 + 2] = 0.42;
      sizes[i] = 1.0 + rand() * 1.1;
    } else {
      // Orbiting golden stardust halo
      const ang = rand() * Math.PI * 2;
      const rad = 1.55 + rand() * 0.85;
      positions[i3] = Math.cos(ang) * rad;
      positions[i3 + 1] = Math.sin(ang) * rad;
      positions[i3 + 2] = (rand() - 0.5) * 0.95;
      colors[i3] = 0.91;
      colors[i3 + 1] = 0.76;
      colors[i3 + 2] = 0.48;
      sizes[i] = 0.55 + rand() * 0.8;
    }
  }

  return { positions, colors, sizes, ringGroups, seeds };
}
