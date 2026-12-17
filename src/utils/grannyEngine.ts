import { GrannyProjectState, GrannySquareVariant } from '../types/studio';

/**
 * Generates balanced round colorways respecting locked rounds and no-adjacent-same-color constraint.
 */
export function generateGrannyVariants(
  yarnColors: string[],
  roundsCount: number,
  lockedRounds: Record<number, string>,
  avoidAdjacentSameColor: boolean,
  maxVariants = 16
): GrannySquareVariant[] {
  const palette = yarnColors.length > 0 ? yarnColors : ['#FFFFFF', '#3B2820', '#7E6E5D', '#B6B0A6'];
  const results: string[][] = [];

  // Recursive backtracking with a cap so large palettes stay instant (<5ms)
  const current: string[] = new Array(roundsCount);

  function backtrack(round: number) {
    if (results.length >= maxVariants * 4) return;
    if (round === roundsCount) {
      results.push([...current]);
      return;
    }

    const locked = lockedRounds[round];
    const candidates = locked ? [locked] : palette;

    for (const color of candidates) {
      if (avoidAdjacentSameColor && round > 0 && current[round - 1] === color) {
        continue;
      }
      if (
        avoidAdjacentSameColor &&
        round + 1 < roundsCount &&
        lockedRounds[round + 1] &&
        lockedRounds[round + 1] === color
      ) {
        continue;
      }
      current[round] = color;
      backtrack(round + 1);
    }
  }

  backtrack(0);

  // Fallback if constraints were too strict
  if (results.length === 0) {
    const fallback: string[] = [];
    for (let r = 0; r < roundsCount; r++) {
      fallback.push(lockedRounds[r] || palette[r % palette.length]);
    }
    results.push(fallback);
  }

  // Pick diverse subset (maximize distinct color usage & variety across chosen variants)
  const scored = results.map((combo) => {
    const uniqueCount = new Set(combo).size;
    return { combo, uniqueCount };
  });
  scored.sort((a, b) => b.uniqueCount - a.uniqueCount);

  const chosen: string[][] = [];
  const step = Math.max(1, Math.floor(scored.length / maxVariants));
  for (let i = 0; i < scored.length && chosen.length < maxVariants; i += step) {
    chosen.push(scored[i].combo);
  }

  return chosen.map((roundColors, idx) => ({
    id: `var_${idx + 1}`,
    name: `#${idx + 1}`,
    roundColors,
  }));
}

/**
 * Generates smart blanket layouts from available square variants
 */
export function generateBlanketLayout(
  cols: number,
  rows: number,
  variants: GrannySquareVariant[],
  mode: 'smartRandom' | 'checkerboard' | 'diagonal' | 'stripes' | 'gradient'
): string[] {
  const total = cols * rows;
  if (variants.length === 0) return new Array(total).fill('');
  const ids = variants.map((v) => v.id);
  const cells = new Array<string>(total);

  if (mode === 'checkerboard') {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        cells[r * cols + c] = ids[(r + c) % Math.min(2, ids.length)];
      }
    }
    return cells;
  }

  if (mode === 'diagonal') {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        cells[r * cols + c] = ids[(r + c) % ids.length];
      }
    }
    return cells;
  }

  if (mode === 'stripes') {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        cells[r * cols + c] = ids[r % ids.length];
      }
    }
    return cells;
  }

  if (mode === 'gradient') {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const t = total > 1 ? (r * cols + c) / (total - 1) : 0;
        const idx = Math.min(ids.length - 1, Math.floor(t * ids.length));
        cells[r * cols + c] = ids[idx];
      }
    }
    return cells;
  }

  // smartRandom: avoids placing identical variants horizontally or vertically adjacent
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const left = c > 0 ? cells[r * cols + (c - 1)] : null;
      const top = r > 0 ? cells[(r - 1) * cols + c] : null;
      const valid = ids.filter((id) => id !== left && id !== top);
      const pool = valid.length > 0 ? valid : ids;
      cells[r * cols + c] = pool[Math.floor(Math.random() * pool.length)];
    }
  }
  return cells;
}

/**
 * Estimates yarn consumption per color in meters, grams, and 100g skeins.
 * Outer rounds of a granny square have perimeter proportional to (2r + 1),
 * so yarn usage per round scales linearly with round index!
 */
export interface YarnEstimateItem {
  hex: string;
  roundInstances: number;
  meters: number;
  grams: number;
  skeins100g: number;
}

export function estimateGrannyYarnUsage(project: GrannyProjectState): {
  items: YarnEstimateItem[];
  totalMeters: number;
  totalGrams: number;
  blanketWidthCm: number;
  blanketHeightCm: number;
} {
  const variantMap = new Map(project.variants.map((v) => [v.id, v]));
  const weightFactor: Record<GrannyProjectState['yarnWeight'], { metersPer100g: number; baseCmFactor: number }> = {
    fingering: { metersPer100g: 400, baseCmFactor: 0.9 },
    dk: { metersPer100g: 295, baseCmFactor: 1.0 },
    worsted: { metersPer100g: 200, baseCmFactor: 1.15 },
    bulky: { metersPer100g: 120, baseCmFactor: 1.35 },
  };

  const wf = weightFactor[project.yarnWeight];
  const motifFactorMap: Record<GrannyProjectState['motifStyle'], number> = {
    classic: 1.0,
    solid: 1.18,
    sunburst: 1.12,
    flower: 1.15,
    hexagon: 1.24,
  };
  const motifFactor = motifFactorMap[project.motifStyle] ?? 1.0;
  // Typical 5-round DK 12cm classic granny square uses ~24m total across all 5 rounds
  const scaleFromSize = (project.squareSizeCm / 12) ** 1.75;
  const totalRoundWeights = Array.from({ length: project.roundsCount }, (_, r) => r + 1).reduce(
    (a, b) => a + b,
    0
  );
  const metersPerFullSquare = 24 * scaleFromSize * wf.baseCmFactor * motifFactor;

  const usageMap = new Map<string, { meters: number; count: number }>();

  for (const cellVariantId of project.blanketCells) {
    const variant = variantMap.get(cellVariantId) || project.variants[0];
    if (!variant) continue;

    variant.roundColors.forEach((hex, roundIdx) => {
      const roundShare = (roundIdx + 1) / Math.max(1, totalRoundWeights);
      const meters = metersPerFullSquare * roundShare;
      const prev = usageMap.get(hex) || { meters: 0, count: 0 };
      usageMap.set(hex, { meters: prev.meters + meters, count: prev.count + 1 });
    });
  }

  // Add join border yarn estimate if enabled
  if (project.showJoinBorder && project.blanketCells.length > 0) {
    const joinMeters =
      project.blanketCells.length * (project.squareSizeCm * 0.28) * wf.baseCmFactor;
    const prev = usageMap.get(project.joinColor) || { meters: 0, count: 0 };
    usageMap.set(project.joinColor, { meters: prev.meters + joinMeters, count: prev.count });
  }

  // Add outer blanket border rounds yarn estimate (perimeter scales with each round!)
  const outerBorders = project.outerBorderColors || [];
  if (outerBorders.length > 0 && project.blanketCells.length > 0) {
    const baseW = project.blanketCols * project.squareSizeCm;
    const baseH = project.blanketRows * project.squareSizeCm;
    outerBorders.forEach((bHex, idx) => {
      const roundPerimeterCm = 2 * (baseW + baseH + (idx + 1) * 6);
      const borderMeters = (roundPerimeterCm / 100) * 14 * wf.baseCmFactor;
      const prev = usageMap.get(bHex) || { meters: 0, count: 0 };
      usageMap.set(bHex, { meters: prev.meters + borderMeters, count: prev.count + 1 });
    });
  }

  let totalMeters = 0;
  let totalGrams = 0;
  const items: YarnEstimateItem[] = [];

  usageMap.forEach((val, hex) => {
    const meters = Math.round(val.meters * 10) / 10;
    const grams = Math.round(((meters / wf.metersPer100g) * 100) * 10) / 10;
    const skeins100g = Math.max(1, Math.ceil((grams / 100) * 1.1)); // +10% safety buffer
    totalMeters += meters;
    totalGrams += grams;
    items.push({
      hex,
      roundInstances: val.count,
      meters,
      grams,
      skeins100g,
    });
  });

  items.sort((a, b) => b.meters - a.meters);

  return {
    items,
    totalMeters: Math.round(totalMeters),
    totalGrams: Math.round(totalGrams),
    blanketWidthCm: Math.round(project.blanketCols * project.squareSizeCm),
    blanketHeightCm: Math.round(project.blanketRows * project.squareSizeCm),
  };
}
