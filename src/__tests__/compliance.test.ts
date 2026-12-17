import { describe, it, expect } from 'vitest';
import {
  clampInt,
  parseAndSanitizeProjectJSON,
  safeText,
  sanitizeHex,
} from '../utils/validators';
import { findClosestCraftColors } from '../utils/colorEngine';
import {
  generateC2CInstructions,
  generateTapestryInstructions,
} from '../utils/patternExporter';
import { estimateGrannyYarnUsage } from '../utils/grannyEngine';
import {
  createClassicGrannyPreset,
  createInitialUserPalette,
  createKuromiGridPreset,
} from '../data/presets';

describe('Security & Input Validation Rules', () => {
  it('blocks prototype pollution, strips control chars, and clamps extreme dimensions on JSON import', () => {
    const maliciousJson = JSON.stringify({
      projectTitle: 'Test\u0000\u0007Project',
      __proto__: { polluted: true },
      pixelGrid: {
        width: 99999,
        height: -12,
        backgroundColor: 'not-a-color',
        cells: ['invalid', '#ff00aa'],
        softStrokes: [],
        settings: {},
      },
    });

    const sanitized = parseAndSanitizeProjectJSON(maliciousJson);
    expect(sanitized).not.toBeNull();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(sanitized!.projectTitle).toBe('TestProject');
    expect(sanitized!.pixelGrid!.width).toBe(120); // clamped safely
    expect(sanitized!.pixelGrid!.height).toBe(4); // clamped safely
    expect(sanitized!.pixelGrid!.cells).toHaveLength(120 * 4);
    expect(sanitized!.pixelGrid!.cells[1]).toBe('#FF00AA');
  });

  it('rejects invalid JSON and oversized payloads safely without throwing', () => {
    expect(parseAndSanitizeProjectJSON('{broken json')).toBeNull();
    expect(parseAndSanitizeProjectJSON('{}')).toBeNull();
    expect(clampInt(NaN, 4, 120, 30)).toBe(30);
    expect(safeText('  Hello\u0000World  ', 50)).toBe('HelloWorld');
    expect(sanitizeHex('#abc123')).toBe('#ABC123');
  });
});

describe('Mathematical Craft & Color Science Standards', () => {
  it('enforces exact stitch conservation on Tapestry RLE and C2C diagonal patterns', () => {
    const grid = createKuromiGridPreset();
    const palette = createInitialUserPalette();

    const tap = generateTapestryInstructions(grid, palette, 'ar');
    expect(tap).toHaveLength(grid.height);
    for (const row of tap) {
      const rowTotal = row.runs.reduce((acc, r) => acc + r.count, 0);
      expect(rowTotal).toBe(grid.width);
    }

    const c2c = generateC2CInstructions(grid, palette, 'ar');
    expect(c2c).toHaveLength(grid.width + grid.height - 1);
    const totalC2CCells = c2c.reduce(
      (sum, diag) => sum + diag.runs.reduce((a, r) => a + r.count, 0),
      0
    );
    expect(totalC2CCells).toBe(grid.width * grid.height);
  });

  it('guarantees CIEDE2000 ΔE stays strictly on the scientific 0..100 scale', () => {
    const exact = findClosestCraftColors('#FFFFFF', 'Alize Cotton Gold', 1)[0];
    expect(exact.deltaE).toBe(0);

    const pink = findClosestCraftColors('#E2B6DB', 'ALL', 3);
    for (const m of pink) {
      expect(m.deltaE).toBeGreaterThanOrEqual(0);
      expect(m.deltaE).toBeLessThanOrEqual(100);
    }
  });

  it('guarantees Granny Yarn Estimator returns finite positive values with outer rounds > inner rounds', () => {
    const g = createClassicGrannyPreset();
    // Single square with 5 distinct colors so each round is isolated
    const isolated = {
      ...g,
      blanketCols: 1,
      blanketRows: 1,
      showJoinBorder: false,
      variants: [
        { id: 'iso', name: 'Iso', roundColors: ['#111111', '#222222', '#333333', '#444444', '#555555'] },
      ],
      blanketCells: ['iso'],
    };
    const est = estimateGrannyYarnUsage(isolated);
    const byHex = new Map(est.items.map((i) => [i.hex, i.meters]));
    expect(byHex.get('#555555')!).toBeGreaterThan(byHex.get('#444444')!);
    expect(byHex.get('#444444')!).toBeGreaterThan(byHex.get('#333333')!);
    expect(byHex.get('#333333')!).toBeGreaterThan(byHex.get('#222222')!);
    expect(byHex.get('#222222')!).toBeGreaterThan(byHex.get('#111111')!);
    expect(Number.isFinite(est.totalMeters)).toBe(true);
    expect(Number.isFinite(est.totalGrams)).toBe(true);

    // P0 check: Outer blanket border rounds MUST increase yarn consumption accurately
    const withOuterBorder = { ...isolated, outerBorderColors: ['#AA0000', '#BB0000'] };
    const estBorder = estimateGrannyYarnUsage(withOuterBorder);
    expect(estBorder.totalMeters).toBeGreaterThan(est.totalMeters);
    expect(estBorder.items.some((i) => i.hex === '#AA0000')).toBe(true);
  });

  it('supports universal Undo/Redo across Granny Studio and Crochet Symbol Chart Studio', async () => {
    const { useStudioStore } = await import('../store/useStudioStore');
    const st = useStudioStore.getState();
    st.loadClassicGrannyPreset();
    const beforeVars = useStudioStore.getState().granny.variants.map((v) => v.id).join(',');
    useStudioStore.getState().regenerateGrannyVariants();
    const afterVars = useStudioStore.getState().granny.variants.map((v) => v.id).join(',');
    expect(afterVars).not.toBe(beforeVars);

    useStudioStore.getState().undo();
    expect(useStudioStore.getState().granny.variants.map((v) => v.id).join(',')).toBe(beforeVars);

    // Crochet Symbol undo/redo
    const beforeNodes = useStudioStore.getState().symbolsChart.nodes.length;
    useStudioStore.getState().addSymbolNode({
      type: 'puff',
      x: 200,
      y: 200,
      rotation: 0,
      color: '#2563EB',
      round: 2,
    });
    expect(useStudioStore.getState().symbolsChart.nodes.length).toBe(beforeNodes + 1);
    useStudioStore.getState().undo();
    expect(useStudioStore.getState().symbolsChart.nodes.length).toBe(beforeNodes);
  });
});
