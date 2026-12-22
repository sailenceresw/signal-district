import * as THREE from "three";

function canvas(size: number): { c: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D unavailable");
  }
  return { c, ctx };
}

function hash(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function noise(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi);
  const b = hash(xi + 1, yi);
  const c = hash(xi, yi + 1);
  const d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x: number, y: number): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 5; i += 1) {
    value += noise(x * freq, y * freq) * amp;
    amp *= 0.5;
    freq *= 2;
  }
  return value;
}

function toTexture(c: HTMLCanvasElement, repeatX = 1, repeatY = 1, srgb = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function heightToNormal(height: Float32Array, size: number, strength: number): HTMLCanvasElement {
  const { c, ctx } = canvas(size);
  const img = ctx.createImageData(size, size);
  const at = (x: number, y: number): number => {
    const xx = (x + size) % size;
    const yy = (y + size) % size;
    return height[yy * size + xx];
  };
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1;
      const len = Math.hypot(nx, ny, nz) || 1;
      const i = (y * size + x) * 4;
      img.data[i] = ((nx / len) * 0.5 + 0.5) * 255;
      img.data[i + 1] = ((ny / len) * 0.5 + 0.5) * 255;
      img.data[i + 2] = ((nz / len) * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function fillNoiseMap(
  size: number,
  paint: (x: number, y: number, n: number) => [number, number, number, number],
): { albedo: HTMLCanvasElement; height: Float32Array; rough: HTMLCanvasElement } {
  const albedoPack = canvas(size);
  const roughPack = canvas(size);
  const albedo = albedoPack.ctx.createImageData(size, size);
  const rough = roughPack.ctx.createImageData(size, size);
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const n = fbm(x / 28, y / 28);
      const [r, g, b, h] = paint(x, y, n);
      const i = (y * size + x) * 4;
      albedo.data[i] = r;
      albedo.data[i + 1] = g;
      albedo.data[i + 2] = b;
      albedo.data[i + 3] = 255;
      const rv = Math.max(0, Math.min(255, h * 255));
      rough.data[i] = rv;
      rough.data[i + 1] = rv;
      rough.data[i + 2] = rv;
      rough.data[i + 3] = 255;
      height[y * size + x] = n;
    }
  }
  albedoPack.ctx.putImageData(albedo, 0, 0);
  roughPack.ctx.putImageData(rough, 0, 0);
  return { albedo: albedoPack.c, height, rough: roughPack.c };
}

export interface SurfaceMaps {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

function packSurface(
  size: number,
  paint: (x: number, y: number, n: number) => [number, number, number, number],
  repeat: number,
  normalStrength: number,
): SurfaceMaps {
  const filled = fillNoiseMap(size, paint);
  const normal = heightToNormal(filled.height, size, normalStrength);
  return {
    map: toTexture(filled.albedo, repeat, repeat, true),
    normalMap: toTexture(normal, repeat, repeat, false),
    roughnessMap: toTexture(filled.rough, repeat, repeat, false),
  };
}

export function makeAsphalt(): SurfaceMaps {
  return packSurface(
    512,
    (x, y, n) => {
      const crack = fbm(x / 9, y / 70) > 0.72 ? 18 : 0;
      const tone = 78 + n * 32 - crack;
      return [tone, tone + 1, tone - 1, 0.72 + n * 0.14];
    },
    18,
    4.2,
  );
}

export function makeConcrete(): SurfaceMaps {
  return packSurface(
    512,
    (_x, _y, n) => {
      const tone = 168 + n * 28;
      return [tone, tone - 2, tone - 8, 0.8 + n * 0.1];
    },
    8,
    3.4,
  );
}

export function makeBrick(): SurfaceMaps {
  const size = 512;
  const { c, ctx } = canvas(size);
  const height = new Float32Array(size * size);
  const roughPack = canvas(size);
  const bw = 64;
  const bh = 28;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const row = Math.floor(y / bh);
      const ox = row % 2 === 0 ? 0 : bw / 2;
      const lx = (x + ox) % bw;
      const ly = y % bh;
      const mortar = lx < 2 || ly < 2;
      const n = fbm(x / 18, y / 18);
      let r = 132 + n * 28;
      let g = 62 + n * 16;
      let b = 46 + n * 12;
      let h = 0.55 + n * 0.2;
      if (mortar) {
        r = 168;
        g = 160;
        b = 148;
        h = 0.9;
      }
      ctx.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`;
      ctx.fillRect(x, y, 1, 1);
      height[y * size + x] = mortar ? 0.15 : 0.7 + n * 0.2;
      const rv = (h * 255) | 0;
      roughPack.ctx.fillStyle = `rgb(${rv},${rv},${rv})`;
      roughPack.ctx.fillRect(x, y, 1, 1);
    }
  }
  return {
    map: toTexture(c, 4, 4, true),
    normalMap: toTexture(heightToNormal(height, size, 6), 4, 4, false),
    roughnessMap: toTexture(roughPack.c, 4, 4, false),
  };
}

export function makeStucco(): SurfaceMaps {
  return packSurface(
    512,
    (_x, _y, n) => {
      const tone = 186 + n * 28;
      return [tone, tone - 8, tone - 22, 0.86 + n * 0.1];
    },
    3,
    2.6,
  );
}

export function makeBrushedMetal(): SurfaceMaps {
  return packSurface(
    1024,
    (x, _y, n) => {
      const streak = fbm(x / 2.2, 4);
      const tone = 118 + streak * 50 + n * 10;
      return [tone, tone + 2, tone + 4, 0.28 + streak * 0.2];
    },
    2,
    1.8,
  );
}

export function makeCarbon(): SurfaceMaps {
  const size = 512;
  const { c, ctx } = canvas(size);
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const cell = ((x >> 4) + (y >> 4)) % 2;
      const weave = ((x + y) % 16) < 8 ? 1 : 0;
      const v = 18 + cell * 10 + weave * 8;
      ctx.fillStyle = `rgb(${v},${v + 1},${v + 2})`;
      ctx.fillRect(x, y, 1, 1);
      height[y * size + x] = weave * 0.6 + cell * 0.2;
    }
  }
  const rough = canvas(size);
  rough.ctx.fillStyle = "#6a6a6a";
  rough.ctx.fillRect(0, 0, size, size);
  return {
    map: toTexture(c, 3, 3, true),
    normalMap: toTexture(heightToNormal(height, size, 3.5), 3, 3, false),
    roughnessMap: toTexture(rough.c, 3, 3, false),
  };
}

export function makeHazard(): THREE.CanvasTexture {
  const { c, ctx } = canvas(512);
  ctx.fillStyle = "#d6a21a";
  ctx.fillRect(0, 0, 512, 512);
  ctx.fillStyle = "#1b1b1b";
  for (let i = -512; i < 1024; i += 56) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 28, 0);
    ctx.lineTo(i + 28 - 512, 512);
    ctx.lineTo(i - 512, 512);
    ctx.closePath();
    ctx.fill();
  }
  return toTexture(c, 2, 1, true);
}

export function makeGrass(): SurfaceMaps {
  return packSurface(
    512,
    (x, y, n) => {
      const blade = fbm(x / 6, y / 10);
      return [48 + blade * 30, 78 + n * 40, 36 + blade * 16, 0.9];
    },
    10,
    3.8,
  );
}

export function makeWood(): SurfaceMaps {
  return packSurface(
    512,
    (x, _y, n) => {
      const grain = fbm(x / 3, 8);
      return [112 + grain * 30, 78 + n * 16, 46, 0.7 + grain * 0.15];
    },
    2,
    2.2,
  );
}

export function makeWindowAtlas(): THREE.CanvasTexture {
  const { c, ctx } = canvas(256);
  ctx.fillStyle = "#8ea0ad";
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 8; y < 256; y += 32) {
    for (let x = 8; x < 256; x += 28) {
      const lit = hash(x, y) > 0.55;
      ctx.fillStyle = lit ? "#d7e4ee" : "#4d6270";
      ctx.fillRect(x, y, 18, 22);
      ctx.fillStyle = "rgba(255,255,255,0.28)";
      ctx.fillRect(x, y, 18, 4);
      ctx.strokeStyle = "#2c3338";
      ctx.strokeRect(x, y, 18, 22);
    }
  }
  return toTexture(c, 1, 1, true);
}

export function makePolymer(color: string): SurfaceMaps {
  return packSurface(
    512,
    (x, y, n) => {
      const grain = fbm(x / 7, y / 7);
      const hex = color.replace("#", "");
      const r = Number.parseInt(hex.slice(0, 2), 16);
      const g = Number.parseInt(hex.slice(2, 4), 16);
      const b = Number.parseInt(hex.slice(4, 6), 16);
      const speck = grain * 18 + n * 8;
      return [r + speck - 8, g + speck - 8, b + speck - 8, 0.48 + grain * 0.18];
    },
    2,
    2.4,
  );
}

export function makeFoliage(): THREE.CanvasTexture {
  const { c, ctx } = canvas(128);
  ctx.fillStyle = "#3f6a32";
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 180; i += 1) {
    ctx.fillStyle = `rgba(${40 + hash(i, 4) * 40},${80 + hash(i, 5) * 50},${30},0.7)`;
    ctx.beginPath();
    ctx.ellipse(hash(i, 1) * 128, hash(i, 2) * 128, 6, 3, hash(i, 3) * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  return toTexture(c, 1, 1, true);
}
