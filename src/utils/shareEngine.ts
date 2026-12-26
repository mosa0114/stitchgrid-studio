import { PixelGridState } from '../types/studio';
import { safeText, sanitizeHex } from './validators';

export interface DecodedSharedPattern {
  title: string;
  width: number;
  height: number;
  backgroundColor: string;
  cells: (string | null)[];
}

interface CompactSharePayloadV1 {
  v: 1;
  t: string;
  w: number;
  h: number;
  bg: string;
  p: string[]; // Palette hexes without '#'
  r: string;   // Compact RLE: "<idx>:<count>,..." (count omitted when 1)
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64u: string): string {
  const b64 = b64u.replace(/-/g, '+').replace(/_/g, '/');
  const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
  const bin = atob(b64 + pad);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

/**
 * Encodes a PixelGrid pattern into a compact, zero-server Base64URL string using palette indexing + RLE.
 */
export function encodeSharePayload(title: string, grid: PixelGridState): string {
  const palette: string[] = [];
  const colorToIdx = new Map<string, number>();
  const bg = sanitizeHex(grid.backgroundColor, '#FFFFFF');

  const getIdx = (hex: string): number => {
    const clean = sanitizeHex(hex, bg).slice(1);
    let idx = colorToIdx.get(clean);
    if (idx === undefined) {
      idx = palette.length;
      palette.push(clean);
      colorToIdx.set(clean, idx);
    }
    return idx;
  };

  const runs: string[] = [];
  let prevIdx = -1;
  let runLen = 0;
  const total = grid.width * grid.height;

  for (let i = 0; i < total; i++) {
    const idx = getIdx(grid.cells[i] || bg);
    if (idx === prevIdx) {
      runLen++;
    } else {
      if (prevIdx !== -1) {
        runs.push(runLen === 1 ? `${prevIdx}` : `${prevIdx}:${runLen}`);
      }
      prevIdx = idx;
      runLen = 1;
    }
  }
  if (prevIdx !== -1) {
    runs.push(runLen === 1 ? `${prevIdx}` : `${prevIdx}:${runLen}`);
  }

  const payload: CompactSharePayloadV1 = {
    v: 1,
    t: safeText(title, 60, 'E∞M'),
    w: grid.width,
    h: grid.height,
    bg: bg.slice(1),
    p: palette,
    r: runs.join(','),
  };

  return toBase64Url(JSON.stringify(payload));
}

/**
 * Safely decodes and strictly validates a Base64URL #share= payload.
 * Returns null for any malformed, oversized, or malicious input.
 */
export function decodeSharePayload(encoded: string): DecodedSharedPattern | null {
  try {
    if (!encoded || encoded.length > 16000) return null;
    const rawStr = fromBase64Url(encoded.trim());
    const obj = JSON.parse(rawStr) as Record<string, unknown>;
    if (!obj || typeof obj !== 'object' || obj.v !== 1) return null;

    const w = Math.floor(Number(obj.w));
    const h = Math.floor(Number(obj.h));
    if (!Number.isFinite(w) || !Number.isFinite(h) || w < 4 || w > 120 || h < 4 || h > 120) {
      return null;
    }

    const bg = sanitizeHex(`#${String(obj.bg || 'FFFFFF')}`, '#FFFFFF');
    if (!Array.isArray(obj.p) || obj.p.length === 0 || obj.p.length > 256) return null;
    const palette = obj.p.map((hex) => sanitizeHex(`#${String(hex)}`, bg));

    if (typeof obj.r !== 'string' || obj.r.length === 0) return null;
    const total = w * h;
    const cells: (string | null)[] = [];
    const tokens = obj.r.split(',');

    for (const tok of tokens) {
      const [idxStr, countStr] = tok.split(':');
      const idx = Number(idxStr);
      const count = countStr === undefined ? 1 : Number(countStr);
      if (
        !Number.isInteger(idx) ||
        idx < 0 ||
        idx >= palette.length ||
        !Number.isInteger(count) ||
        count < 1 ||
        cells.length + count > total
      ) {
        return null;
      }
      const hex = palette[idx];
      for (let k = 0; k < count; k++) cells.push(hex);
    }

    if (cells.length !== total) return null;

    return {
      title: safeText(obj.t, 60, 'E∞M'),
      width: w,
      height: h,
      backgroundColor: bg,
      cells,
    };
  } catch {
    return null;
  }
}

export function buildShareableUrl(title: string, grid: PixelGridState): string {
  const code = encodeSharePayload(title, grid);
  const origin =
    typeof window !== 'undefined' && window.location.origin !== 'null'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://mosa0114.github.io/stitchgrid-studio/';
  return `${origin}#share=${code}`;
}
