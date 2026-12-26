import { PixelGridState, SoftStroke } from '../types/studio';

export type GridTransformOp =
  | 'flipH'
  | 'flipV'
  | 'rotate90'
  | 'shiftUp'
  | 'shiftDown'
  | 'shiftLeft'
  | 'shiftRight';

export function transformSoftStrokes(
  strokes: SoftStroke[],
  width: number,
  height: number,
  op: GridTransformOp
): SoftStroke[] {
  if (!strokes.length) return strokes;
  return strokes.map((s) => ({
    ...s,
    points: s.points.map((p) => {
      if (op === 'flipH') return { ...p, x: width - p.x };
      if (op === 'flipV') return { ...p, y: height - p.y };
      if (op === 'rotate90') return { ...p, x: height - p.y, y: p.x };
      if (op === 'shiftUp') return { ...p, y: p.y - 1 };
      if (op === 'shiftDown') return { ...p, y: p.y + 1 };
      if (op === 'shiftLeft') return { ...p, x: p.x - 1 };
      return { ...p, x: p.x + 1 };
    }),
  }));
}

export function flipGridHorizontal(grid: PixelGridState): (string | null)[] {
  const { width, height, cells } = grid;
  const out = new Array<string | null>(cells.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      out[y * width + (width - 1 - x)] = cells[y * width + x];
    }
  }
  return out;
}

export function flipGridVertical(grid: PixelGridState): (string | null)[] {
  const { width, height, cells } = grid;
  const out = new Array<string | null>(cells.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      out[(height - 1 - y) * width + x] = cells[y * width + x];
    }
  }
  return out;
}

export function shiftGrid(grid: PixelGridState, dx: number, dy: number): (string | null)[] {
  const { width, height, cells, backgroundColor } = grid;
  const out = new Array<string | null>(cells.length).fill(backgroundColor);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
        out[ny * width + nx] = cells[y * width + x];
      }
    }
  }
  return out;
}

export function rotateGrid90CW(grid: PixelGridState): {
  width: number;
  height: number;
  cells: (string | null)[];
} {
  const { width, height, cells } = grid;
  const newW = height;
  const newH = width;
  const out = new Array<string | null>(newW * newH);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const nx = height - 1 - y;
      const ny = x;
      out[ny * newW + nx] = cells[y * width + x];
    }
  }
  return { width: newW, height: newH, cells: out };
}

/**
 * Renders any Arabic, English, or Numeric text into crisp pixel cells centered on the grid
 * using an offscreen bitmap canvas — ideal for BraceletBook Alpha Patterns & Cross-Stitch names!
 */
export function stampTextToGridCells(
  grid: PixelGridState,
  text: string,
  colorHex: string,
  fontSizePx?: number
): (string | null)[] {
  const trimmed = text.trim();
  if (!trimmed) return grid.cells;

  const { width, height, cells } = grid;
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return cells;

  ctx.clearRect(0, 0, width, height);
  const autoSize = fontSizePx || Math.max(7, Math.min(Math.floor(height * 0.55), Math.floor((width * 1.45) / Math.max(2, trimmed.length))));
  ctx.fillStyle = '#000000';
  ctx.font = `700 ${autoSize}px "IBM Plex Sans Arabic", "IBM Plex Mono", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(trimmed, width / 2, height / 2 + 0.5);

  const data = ctx.getImageData(0, 0, width, height).data;
  const next = [...cells];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const alpha = data[(y * width + x) * 4 + 3];
      if (alpha >= 110) {
        next[y * width + x] = colorHex;
      }
    }
  }
  return next;
}

export interface PixelRegion {
  w: number;
  h: number;
  cells: (string | null)[];
}

export function flipRegionHorizontal(region: PixelRegion): PixelRegion {
  const out = new Array<string | null>(region.cells.length);
  for (let y = 0; y < region.h; y++) {
    for (let x = 0; x < region.w; x++) {
      out[y * region.w + (region.w - 1 - x)] = region.cells[y * region.w + x];
    }
  }
  return { w: region.w, h: region.h, cells: out };
}

export function flipRegionVertical(region: PixelRegion): PixelRegion {
  const out = new Array<string | null>(region.cells.length);
  for (let y = 0; y < region.h; y++) {
    for (let x = 0; x < region.w; x++) {
      out[(region.h - 1 - y) * region.w + x] = region.cells[y * region.w + x];
    }
  }
  return { w: region.w, h: region.h, cells: out };
}

export function rotateRegion90CW(region: PixelRegion): PixelRegion {
  const newW = region.h;
  const newH = region.w;
  const out = new Array<string | null>(newW * newH);
  for (let y = 0; y < region.h; y++) {
    for (let x = 0; x < region.w; x++) {
      const nx = region.h - 1 - y;
      const ny = x;
      out[ny * newW + nx] = region.cells[y * region.w + x];
    }
  }
  return { w: newW, h: newH, cells: out };
}

/**
 * Expands a single (cx, cy) coordinate into a 1x1, 2x2, or 3x3 pixel brush footprint.
 */
export function expandBrushPoints(cx: number, cy: number, brushSize: 1 | 2 | 3): [number, number][] {
  if (brushSize === 1) return [[cx, cy]];
  const pts: [number, number][] = [];
  const start = brushSize === 3 ? -1 : 0;
  const end = brushSize === 3 ? 1 : 1;
  for (let dy = start; dy <= end; dy++) {
    for (let dx = start; dx <= end; dx++) {
      pts.push([cx + dx, cy + dy]);
    }
  }
  return pts;
}
