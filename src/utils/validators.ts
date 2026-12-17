import {
  CrochetChartState,
  GrannyProjectState,
  PixelGridState,
  UniversalColor,
} from '../types/studio';
import { normalizeHex } from './colorEngine';

const MAX_GRID_DIM = 120;
const MIN_GRID_DIM = 4;
const MAX_BLANKET_DIM = 20;
const MAX_ROUNDS = 10;
const MAX_IMPORT_BYTES = 10 * 1024 * 1024; // 10 MB safety cap

export function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

export function safeText(val: unknown, maxLen = 120, fallback = ''): string {
  if (typeof val !== 'string') return fallback;
  // Strip control characters safely
  return val.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen) || fallback;
}

export function isValidHex(val: unknown): val is string {
  return typeof val === 'string' && /^#[0-9A-Fa-f]{6}$/.test(val.trim());
}

export function sanitizeHex(val: unknown, fallback = '#FFFFFF'): string {
  if (typeof val !== 'string') return fallback;
  if (isValidHex(val)) return val.trim().toUpperCase();
  try {
    return normalizeHex(val);
  } catch {
    return fallback;
  }
}

export function sanitizePixelGrid(raw: unknown): PixelGridState | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const width = clampInt(obj.width, MIN_GRID_DIM, MAX_GRID_DIM, 30);
  const height = clampInt(obj.height, MIN_GRID_DIM, MAX_GRID_DIM, 25);
  const bg = sanitizeHex(obj.backgroundColor, '#FFFFFF');
  const rawCells = Array.isArray(obj.cells) ? obj.cells : [];
  const total = width * height;
  const cells: (string | null)[] = new Array(total);
  for (let i = 0; i < total; i++) {
    const c = rawCells[i];
    cells[i] = c === null || c === undefined ? bg : sanitizeHex(c, bg);
  }

  const rawStrokes = Array.isArray(obj.softStrokes) ? obj.softStrokes.slice(0, 500) : [];
  const softStrokes = rawStrokes
    .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
    .map((s, idx) => ({
      id: safeText(s.id, 64, `st_${idx}`),
      color: sanitizeHex(s.color, '#FF7EC8'),
      size: Math.max(0.4, Math.min(10, Number(s.size) || 2)),
      opacity: Math.max(0.05, Math.min(1, Number(s.opacity) || 0.6)),
      blur: Math.max(0, Math.min(20, Number(s.blur) || 0)),
      zOrder: (s.zOrder === 'belowGrid' ? 'belowGrid' : 'aboveGrid') as 'aboveGrid' | 'belowGrid',
      points: Array.isArray(s.points)
        ? s.points.slice(0, 2000).map((pt: Record<string, unknown>) => ({
            x: Number.isFinite(Number(pt?.x)) ? Number(pt.x) : 0,
            y: Number.isFinite(Number(pt?.y)) ? Number(pt.y) : 0,
            pressure: Math.max(0.1, Math.min(1, Number(pt?.pressure) || 0.7)),
          }))
        : [],
    }));

  const rs = (obj.settings && typeof obj.settings === 'object'
    ? obj.settings
    : {}) as Record<string, unknown>;

  return {
    width,
    height,
    cells,
    backgroundColor: bg,
    softStrokes,
    settings: {
      showGrid: rs.showGrid !== false,
      gridColor: sanitizeHex(rs.gridColor, '#111111'),
      gridThickness: Math.max(1, Math.min(3, Math.round(Number(rs.gridThickness) || 1))),
      majorEvery: clampInt(rs.majorEvery, 0, 20, 0),
      showNumbers: rs.showNumbers !== false,
      bottomUpNumbers: rs.bottomUpNumbers !== false,
      leftHanded: Boolean(rs.leftHanded),
      showSymbols: Boolean(rs.showSymbols),
      cellAspectRatio: Math.max(0.5, Math.min(2, Number(rs.cellAspectRatio) || 1.0)),
      showSoftLayer: rs.showSoftLayer !== false,
      mirrorX: Boolean(rs.mirrorX),
      mirrorY: Boolean(rs.mirrorY),
    },
  };
}

export function sanitizeGrannyProject(raw: unknown): GrannyProjectState | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const roundsCount = clampInt(obj.roundsCount, 2, MAX_ROUNDS, 5);
  const blanketCols = clampInt(obj.blanketCols, 1, MAX_BLANKET_DIM, 2);
  const blanketRows = clampInt(obj.blanketRows, 1, MAX_BLANKET_DIM, 2);
  const yarnColors = Array.isArray(obj.yarnColors) && obj.yarnColors.length > 0
    ? obj.yarnColors.slice(0, 32).map((c) => sanitizeHex(c, '#FFFFFF'))
    : ['#FFFFFF', '#2E1F18', '#7B6955', '#B5ADA0'];

  const rawVariants = Array.isArray(obj.variants) ? obj.variants.slice(0, 40) : [];
  const variants =
    rawVariants.length > 0
      ? rawVariants.map((v: Record<string, unknown>, idx) => ({
          id: safeText(v.id, 40, `sq_${idx + 1}`),
          name: safeText(v.name, 40, `#${idx + 1}`),
          roundColors: Array.from({ length: roundsCount }, (_, r) =>
            sanitizeHex(Array.isArray(v.roundColors) ? v.roundColors[r] : yarnColors[r % yarnColors.length], '#FFFFFF')
          ),
        }))
      : [{ id: 'sq_1', name: '#1', roundColors: Array.from({ length: roundsCount }, () => '#FFFFFF') }];

  const validIds = new Set(variants.map((v) => v.id));
  const fallbackId = variants[0].id;
  const rawCells = Array.isArray(obj.blanketCells) ? obj.blanketCells : [];
  const blanketCells = Array.from({ length: blanketCols * blanketRows }, (_, i) =>
    typeof rawCells[i] === 'string' && validIds.has(rawCells[i]) ? rawCells[i] : fallbackId
  );

  const lockedRounds: Record<number, string> = {};
  if (obj.lockedRounds && typeof obj.lockedRounds === 'object') {
    for (const [k, v] of Object.entries(obj.lockedRounds as Record<string, unknown>)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      const idx = Number(k);
      if (Number.isInteger(idx) && idx >= 0 && idx < roundsCount) {
        lockedRounds[idx] = sanitizeHex(v, '#FFFFFF');
      }
    }
  }

  return {
    motifStyle: (['classic', 'solid', 'sunburst', 'flower', 'hexagon'].includes(String(obj.motifStyle))
      ? obj.motifStyle
      : 'classic') as GrannyProjectState['motifStyle'],
    renderMode: (['realistic', 'geometric', 'symbols'].includes(String(obj.renderMode))
      ? obj.renderMode
      : 'realistic') as GrannyProjectState['renderMode'],
    roundsCount,
    yarnColors,
    lockedRounds,
    avoidAdjacentSameColor: obj.avoidAdjacentSameColor !== false,
    joinColor: sanitizeHex(obj.joinColor, '#FFFFFF'),
    showJoinBorder: obj.showJoinBorder !== false,
    outerBorderColors: Array.isArray(obj.outerBorderColors)
      ? obj.outerBorderColors.slice(0, 4).map((c) => sanitizeHex(c, '#FFFFFF'))
      : [],
    variants,
    activeVariantId: validIds.has(String(obj.activeVariantId)) ? String(obj.activeVariantId) : fallbackId,
    blanketCols,
    blanketRows,
    blanketCells,
    squareSizeCm: clampInt(obj.squareSizeCm, 5, 40, 14),
    yarnWeight: (['fingering', 'dk', 'worsted', 'bulky'].includes(String(obj.yarnWeight))
      ? obj.yarnWeight
      : 'dk') as GrannyProjectState['yarnWeight'],
  };
}

export interface SanitizedImportPayload {
  projectTitle?: string;
  userPalette?: UniversalColor[];
  pixelGrid?: PixelGridState;
  granny?: GrannyProjectState;
  symbolsChart?: CrochetChartState;
}

/**
 * Safely parses and validates external .stitchgrid.json files (blocks oversized files,
 * invalid dimensions, bad hexes, and prototype-pollution payloads).
 */
export function parseAndSanitizeProjectJSON(jsonStr: string): SanitizedImportPayload | null {
  if (typeof jsonStr !== 'string' || jsonStr.length > MAX_IMPORT_BYTES) return null;
  try {
    const data = JSON.parse(jsonStr, (key, value) => {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') return undefined;
      return value;
    });
    if (!data || typeof data !== 'object') return null;

    const pixelGrid = sanitizePixelGrid(data.pixelGrid);
    const granny = sanitizeGrannyProject(data.granny);
    if (!pixelGrid && !granny) return null;

    return {
      projectTitle: safeText(data.projectTitle, 100) || undefined,
      pixelGrid: pixelGrid || undefined,
      granny: granny || undefined,
      userPalette: Array.isArray(data.userPalette) ? data.userPalette.slice(0, 128) : undefined,
      symbolsChart: data.symbolsChart && Array.isArray(data.symbolsChart.nodes)
        ? {
            ...data.symbolsChart,
            nodes: data.symbolsChart.nodes.slice(0, 1500),
          }
        : undefined,
    };
  } catch {
    return null;
  }
}
