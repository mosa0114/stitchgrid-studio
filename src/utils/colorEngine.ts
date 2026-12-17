import { converter, differenceCiede2000, formatHex, parse } from 'culori';
import * as iq from 'image-q';
import { CraftBrand, UniversalColor } from '../types/studio';
import { ALL_BRAND_PALETTES, ALL_CRAFT_COLORS } from '../data/craftPalettes';

const toRgb = converter('rgb');
const toHsl = converter('hsl');
const toOklch = converter('oklch');
const ciede2000 = differenceCiede2000();

export interface ColorChannels {
  hex: string;
  r: number;
  g: number;
  b: number;
  h: number;
  s: number;
  l: number;
  okL: number;
  okC: number;
  okH: number;
}

export function normalizeHex(input: string): string {
  const parsed = parse(input);
  if (!parsed) return '#000000';
  return (formatHex(parsed) || '#000000').toUpperCase();
}

export function decomposeColor(hex: string): ColorChannels {
  const safeHex = normalizeHex(hex);
  const rgb = toRgb(safeHex);
  const hsl = toHsl(safeHex);
  const oklch = toOklch(safeHex);

  return {
    hex: safeHex,
    r: Math.round((rgb?.r ?? 0) * 255),
    g: Math.round((rgb?.g ?? 0) * 255),
    b: Math.round((rgb?.b ?? 0) * 255),
    h: Math.round(hsl?.h ?? 0),
    s: Math.round((hsl?.s ?? 0) * 100),
    l: Math.round((hsl?.l ?? 0) * 100),
    okL: Number((oklch?.l ?? 0).toFixed(3)),
    okC: Number((oklch?.c ?? 0).toFixed(3)),
    okH: Math.round(oklch?.h ?? 0),
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  return normalizeHex(
    formatHex({
      mode: 'rgb',
      r: Math.max(0, Math.min(255, r)) / 255,
      g: Math.max(0, Math.min(255, g)) / 255,
      b: Math.max(0, Math.min(255, b)) / 255,
    }) || '#000000'
  );
}

export function hslToHex(h: number, s: number, l: number): string {
  return normalizeHex(
    formatHex({
      mode: 'hsl',
      h: ((h % 360) + 360) % 360,
      s: Math.max(0, Math.min(100, s)) / 100,
      l: Math.max(0, Math.min(100, l)) / 100,
    }) || '#000000'
  );
}

export function oklchToHex(l: number, c: number, h: number): string {
  return normalizeHex(
    formatHex({
      mode: 'oklch',
      l: Math.max(0, Math.min(1, l)),
      c: Math.max(0, Math.min(0.4, c)),
      h: ((h % 360) + 360) % 360,
    }) || '#000000'
  );
}

export interface CraftMatchResult {
  color: UniversalColor;
  deltaE: number;
}

export function findClosestCraftColors(
  targetHex: string,
  brand: CraftBrand | 'ALL' = 'ALL',
  limit = 4
): CraftMatchResult[] {
  const safeHex = normalizeHex(targetHex);
  const pool =
    brand === 'ALL' || brand === 'Custom'
      ? ALL_CRAFT_COLORS
      : ALL_BRAND_PALETTES[brand] ?? ALL_CRAFT_COLORS;

  // Fast pre-filter by Euclidean RGB when searching the full 2,500+ database,
  // then rank top 48 candidates using exact CIEDE2000 for <2ms responsiveness!
  let candidates = pool;
  if (pool.length > 250) {
    const t = decomposeColor(safeHex);
    candidates = pool
      .map((c) => {
        const r = parseInt(c.hex.slice(1, 3), 16);
        const g = parseInt(c.hex.slice(3, 5), 16);
        const b = parseInt(c.hex.slice(5, 7), 16);
        const d2 = (r - t.r) ** 2 + (g - t.g) ** 2 + (b - t.b) ** 2;
        return { c, d2 };
      })
      .sort((a, b) => a.d2 - b.d2)
      .slice(0, 64)
      .map((x) => x.c);
  }

  const scored = candidates.map((c) => ({
    color: c,
    deltaE: Number(ciede2000(safeHex, c.hex).toFixed(1)),
  }));

  scored.sort((a, b) => a.deltaE - b.deltaE);
  return scored.slice(0, limit);
}

export function generateColorHarmonies(hex: string): {
  complementary: string[];
  analogous: string[];
  triadic: string[];
  tintsShades: string[];
} {
  const ch = decomposeColor(hex);
  const hue = ch.okH || ch.h || 0;
  const chroma = Math.max(0.05, ch.okC);

  return {
    complementary: [
      ch.hex,
      oklchToHex(ch.okL, chroma, (hue + 180) % 360),
      oklchToHex(Math.min(0.92, ch.okL + 0.2), chroma * 0.65, (hue + 180) % 360),
      oklchToHex(Math.max(0.22, ch.okL - 0.18), chroma * 0.8, hue),
    ],
    analogous: [
      oklchToHex(ch.okL, chroma, (hue - 35 + 360) % 360),
      ch.hex,
      oklchToHex(ch.okL, chroma, (hue + 35) % 360),
      oklchToHex(Math.min(0.92, ch.okL + 0.18), chroma * 0.6, (hue + 55) % 360),
    ],
    triadic: [
      ch.hex,
      oklchToHex(ch.okL, chroma, (hue + 120) % 360),
      oklchToHex(ch.okL, chroma, (hue + 240) % 360),
      oklchToHex(0.94, 0.02, hue),
    ],
    tintsShades: [
      oklchToHex(0.94, chroma * 0.35, hue),
      oklchToHex(0.78, chroma * 0.75, hue),
      ch.hex,
      oklchToHex(Math.max(0.32, ch.okL - 0.2), chroma * 0.9, hue),
      oklchToHex(0.2, chroma * 0.65, hue),
    ],
  };
}

export function getContrastingInk(hex: string): '#111827' | '#FFFFFF' {
  const { r, g, b } = decomposeColor(hex);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.56 ? '#111827' : '#FFFFFF';
}

export type DitherAlgorithm = 'nearest' | 'floyd-steinberg' | 'atkinson' | 'stucki';

/**
 * Pure RGBA buffer quantizer powered by GitHub's `image-q` (WuQuant + FloydSteinberg/Atkinson/Stucki)
 * with optional CIEDE2000 snapping to any real craft/yarn brand!
 */
export function quantizeRgbaToGrid(
  rgba: Uint8ClampedArray,
  targetWidth: number,
  targetHeight: number,
  maxColors: number,
  matchBrand: CraftBrand | 'AUTO',
  ditherMode: DitherAlgorithm = 'nearest'
): { cells: (string | null)[]; usedHexes: string[] } {
  const inPointContainer = iq.utils.PointContainer.fromUint8Array(
    rgba,
    targetWidth,
    targetHeight
  );

  // Build optimal palette using WuQuant (image-q)
  const autoPalette = iq.buildPaletteSync([inPointContainer], {
    colorDistanceFormula: 'euclidean-bt709',
    paletteQuantization: 'wuquant',
    colors: Math.max(2, Math.min(32, maxColors)),
  });

  // Optionally snap palette colors to real craft/yarn brand via CIEDE2000
  let finalPalette = autoPalette;
  if (matchBrand !== 'AUTO' && matchBrand !== 'Custom') {
    const brandPal = new iq.utils.Palette();
    const seen = new Set<string>();
    const pts = autoPalette.getPointContainer().getPointArray();
    for (const pt of pts) {
      const hex = rgbToHex(pt.r, pt.g, pt.b);
      const closest = findClosestCraftColors(hex, matchBrand, 1)[0];
      const snappedHex = closest ? closest.color.hex : hex;
      if (!seen.has(snappedHex)) {
        seen.add(snappedHex);
        const ch = decomposeColor(snappedHex);
        brandPal.add(iq.utils.Point.createByRGBA(ch.r, ch.g, ch.b, 255));
      }
    }
    if (brandPal.getPointContainer().getPointArray().length > 0) {
      finalPalette = brandPal;
    }
  }

  const outPointContainer = iq.applyPaletteSync(inPointContainer, finalPalette, {
    colorDistanceFormula: 'euclidean-bt709',
    imageQuantization: ditherMode,
  });

  const outBytes = outPointContainer.toUint8Array();
  const cells: (string | null)[] = new Array(targetWidth * targetHeight);
  const usedSet = new Set<string>();

  for (let i = 0; i < targetWidth * targetHeight; i++) {
    const off = i * 4;
    const hex = rgbToHex(outBytes[off], outBytes[off + 1], outBytes[off + 2]);
    cells[i] = hex;
    usedSet.add(hex);
  }

  return { cells, usedHexes: Array.from(usedSet) };
}

/**
 * Image File -> Pixel Pattern Grid converter using HTML5 Canvas + `image-q`
 */
export async function imageFileToPixelGrid(
  file: File,
  targetWidth: number,
  targetHeight: number,
  maxColors: number,
  matchBrand: CraftBrand | 'AUTO',
  ditherMode: DitherAlgorithm = 'nearest'
): Promise<{ cells: (string | null)[]; usedHexes: string[] }> {
  const imgUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = imgUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Canvas unavailable');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const scale = Math.min(targetWidth / img.width, targetHeight / img.height);
    const drawW = img.width * scale;
    const drawH = img.height * scale;
    const offsetX = (targetWidth - drawW) / 2;
    const offsetY = (targetHeight - drawH) / 2;
    ctx.drawImage(img, offsetX, offsetY, drawW, drawH);

    const imgData = ctx.getImageData(0, 0, targetWidth, targetHeight);
    return quantizeRgbaToGrid(
      imgData.data,
      targetWidth,
      targetHeight,
      maxColors,
      matchBrand,
      ditherMode
    );
  } finally {
    URL.revokeObjectURL(imgUrl);
  }
}
