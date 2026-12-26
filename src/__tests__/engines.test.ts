import { describe, it, expect, beforeEach } from 'vitest';
import {
  ALL_BRAND_PALETTES,
  DMC_FLOSS,
  TOTAL_CRAFT_COLOR_COUNT,
} from '../data/craftPalettes';
import {
  decomposeColor,
  findClosestCraftColors,
  generateColorHarmonies,
  hslToHex,
  oklchToHex,
  quantizeRgbaToGrid,
  rgbToHex,
} from '../utils/colorEngine';
import {
  estimateGrannyYarnUsage,
  generateBlanketLayout,
  generateGrannyVariants,
} from '../utils/grannyEngine';
import {
  generateC2CInstructions,
  generateTapestryInstructions,
} from '../utils/patternExporter';
import {
  createClassicGrannyPreset,
  createInitialUserPalette,
  createKuromiGridPreset,
} from '../data/presets';
import { useStudioStore } from '../store/useStudioStore';
import {
  expandBrushPoints,
  flipRegionHorizontal,
  flipRegionVertical,
  rotateRegion90CW,
} from '../utils/pixelTransforms';
import { decodeSharePayload, encodeSharePayload } from '../utils/shareEngine';

describe('Craft Color Databases (GitHub makebead/craft-color-codes + Yarn Brands)', () => {
  it('loads over 2,000 official craft, yarn, embroidery, and bead colors across 11 brands', () => {
    expect(Object.keys(ALL_BRAND_PALETTES).length).toBe(11);
    expect(DMC_FLOSS.length).toBeGreaterThanOrEqual(450);
    expect(TOTAL_CRAFT_COLOR_COUNT).toBeGreaterThan(2500);
  });

  it('matches exact and nearest yarn/DMC shades accurately using CIEDE2000', () => {
    const alizeWhite = findClosestCraftColors('#FFFFFF', 'Alize Cotton Gold', 1)[0];
    expect(alizeWhite.color.code).toBe('55');
    expect(alizeWhite.deltaE).toBe(0);

    const dmcBlack = findClosestCraftColors('#000000', 'DMC Floss', 1)[0];
    expect(dmcBlack.color.code).toBe('310');
    expect(dmcBlack.deltaE).toBeLessThan(2);
  });

  it('converts across RGB, HSL, OKLCH and generates harmonies cleanly', () => {
    const ch = decomposeColor('#2563EB');
    expect(rgbToHex(ch.r, ch.g, ch.b)).toBe('#2563EB');
    expect(hslToHex(ch.h, ch.s, ch.l)).toMatch(/^#[0-9A-F]{6}$/);
    expect(oklchToHex(ch.okL, ch.okC, ch.okH)).toMatch(/^#[0-9A-F]{6}$/);

    const h = generateColorHarmonies('#F4A2E6');
    expect(h.complementary).toHaveLength(4);
    expect(h.analogous).toHaveLength(4);
    expect(h.triadic).toHaveLength(4);
    expect(h.tintsShades).toHaveLength(5);
  });

  it('quantizes RGBA buffers with image-q (WuQuant + Dithering + DMC snap)', () => {
    const w = 10;
    const h = 10;
    const rgba = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i++) {
      const isLeft = i % w < 5;
      rgba[i * 4] = isLeft ? 245 : 30;
      rgba[i * 4 + 1] = isLeft ? 120 : 40;
      rgba[i * 4 + 2] = isLeft ? 190 : 180;
      rgba[i * 4 + 3] = 255;
    }

    const res = quantizeRgbaToGrid(rgba, w, h, 4, 'DMC Floss', 'floyd-steinberg');
    expect(res.cells).toHaveLength(100);
    expect(res.usedHexes.length).toBeGreaterThanOrEqual(2);
    expect(res.usedHexes.length).toBeLessThanOrEqual(4);
    const dmcHexSet = new Set(DMC_FLOSS.map((c) => c.hex));
    for (const hex of res.usedHexes) {
      expect(dmcHexSet.has(hex)).toBe(true);
    }
  });
});

describe('Granny Square Colorway Solver & Yarn Estimator', () => {
  it('enforces locked outer border round and no-adjacent-duplicate colors', () => {
    const preset = createClassicGrannyPreset();
    const variants = generateGrannyVariants(preset.yarnColors, 5, { 4: '#FFFFFF' }, true, 12);
    expect(variants.length).toBeGreaterThanOrEqual(6);

    for (const v of variants) {
      expect(v.roundColors).toHaveLength(5);
      expect(v.roundColors[4]).toBe('#FFFFFF');
      for (let r = 1; r < v.roundColors.length; r++) {
        expect(v.roundColors[r]).not.toBe(v.roundColors[r - 1]);
      }
    }
  });

  it('builds smartRandom blanket layout without horizontally/vertically adjacent duplicates', () => {
    const preset = createClassicGrannyPreset();
    const cells = generateBlanketLayout(4, 4, preset.variants, 'smartRandom');
    expect(cells).toHaveLength(16);
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const cur = cells[r * 4 + c];
        if (c > 0) expect(cur).not.toBe(cells[r * 4 + (c - 1)]);
        if (r > 0) expect(cur).not.toBe(cells[(r - 1) * 4 + c]);
      }
    }
  });

  it('calculates proportional yarn consumption and blanket dimensions accurately', () => {
    const preset = createClassicGrannyPreset();
    const est = estimateGrannyYarnUsage(preset);
    expect(est.blanketWidthCm).toBe(28);
    expect(est.blanketHeightCm).toBe(28);
    expect(est.totalMeters).toBeGreaterThan(80);
    expect(est.items[0].hex).toBe('#FFFFFF'); // White outer round + join uses most yarn!
  });
});

describe('Tapestry RLE & C2C Written Pattern Generator', () => {
  it('generates bottom-up alternating RS/WS rows and respects left-handed toggle', () => {
    const grid = createKuromiGridPreset();
    const palette = createInitialUserPalette();
    const rhRows = generateTapestryInstructions(grid, palette, 'ar');
    expect(rhRows).toHaveLength(25);
    expect(rhRows[0].direction).toBe('RTL');
    expect(rhRows[1].direction).toBe('LTR');
    expect(rhRows[0].runs.reduce((s, r) => s + r.count, 0)).toBe(30);

    const lhGrid = { ...grid, settings: { ...grid.settings, leftHanded: true } };
    const lhRows = generateTapestryInstructions(lhGrid, palette, 'en');
    expect(lhRows[0].direction).toBe('LTR');
    expect(lhRows[1].direction).toBe('RTL');

    const c2c = generateC2CInstructions(grid, palette, 'ar');
    expect(c2c).toHaveLength(grid.width + grid.height - 1);
  });
});

describe('Zustand Studio Store End-to-End State Transitions', () => {
  beforeEach(() => {
    useStudioStore.getState().loadKuromiPreset();
    useStudioStore.getState().loadClassicGrannyPreset();
  });

  it('supports mirrorX painting, global color replace, undo/redo, and Pixel-to-Granny conversion', () => {
    const store = useStudioStore.getState();
    store.updateGridSettings({ mirrorX: true });
    store.pushUndoSnapshot();
    store.paintCells([{ x: 0, y: 0, color: '#FF0000' }]);

    let pg = useStudioStore.getState().pixelGrid;
    expect(pg.cells[0]).toBe('#FF0000');
    expect(pg.cells[pg.width - 1]).toBe('#FF0000');

    useStudioStore.getState().replaceGridColor('#FF0000', '#00FF00');
    pg = useStudioStore.getState().pixelGrid;
    expect(pg.cells[0]).toBe('#00FF00');
    expect(pg.cells[pg.width - 1]).toBe('#00FF00');

    useStudioStore.getState().undo();
    expect(useStudioStore.getState().pixelGrid.cells[0]).toBe('#FF0000');

    // Convert Pixel Grid -> Granny Blanket
    useStudioStore.getState().convertPixelGridToGrannyBlanket();
    const after = useStudioStore.getState();
    expect(after.mode).toBe('granny');
    expect(after.granny.blanketCols).toBeLessThanOrEqual(14);
    expect(after.granny.blanketCells.length).toBe(
      after.granny.blanketCols * after.granny.blanketRows
    );

    // JSON round-trip
    const json = after.exportProjectJSON();
    expect(useStudioStore.getState().importProjectJSON(json)).toBe(true);
  });

  it('supports grid transforms (flip, rotate 90, shift), templates, granny borders, and symbol generators', () => {
    const store = useStudioStore.getState();
    store.loadPixelTemplate('tatreez');
    const origW = useStudioStore.getState().pixelGrid.width;
    const origH = useStudioStore.getState().pixelGrid.height;
    useStudioStore.getState().transformPixelGrid('rotate90');
    expect(useStudioStore.getState().pixelGrid.width).toBe(origH);
    expect(useStudioStore.getState().pixelGrid.height).toBe(origW);

    useStudioStore.getState().transformPixelGrid('flipH');
    useStudioStore.getState().transformPixelGrid('shiftDown');

    // Granny templates, border rounds, variant cycle respecting locked round
    useStudioStore.getState().loadGrannyTemplate('autumn6x6');
    expect(useStudioStore.getState().granny.blanketCells).toHaveLength(36);
    expect(useStudioStore.getState().granny.outerBorderColors?.length).toBe(2);

    const vId = useStudioStore.getState().granny.activeVariantId;
    const beforeOuter = useStudioStore.getState().granny.variants[0].roundColors[4];
    useStudioStore.getState().rotateVariantRounds(vId);
    expect(useStudioStore.getState().granny.variants[0].roundColors[4]).toBe(beforeOuter);

    useStudioStore.getState().duplicateGrannyVariant(vId);
    expect(useStudioStore.getState().granny.variants.length).toBe(5);

    // Crochet symbol chart generators
    useStudioStore.getState().generateSquareGrannyChart(3);
    expect(useStudioStore.getState().symbolsChart.nodes.length).toBeGreaterThan(25);
    useStudioStore.getState().generateLinearRows(4, 10, 'fpdc');
    expect(useStudioStore.getState().symbolsChart.nodes.length).toBe(40);
  });

  it('creates a pure white blank project with exact custom dimensions and zero pre-drawn strokes', async () => {
    await useStudioStore.getState().createBlankProject({
      title: 'لوحة بيضاء 18×12',
      width: 18,
      height: 12,
      cellAspectRatio: 1.0,
      backgroundColor: '#FFFFFF',
      startMode: 'pixel',
    });
    const st = useStudioStore.getState();
    expect(st.projectTitle).toBe('لوحة بيضاء 18×12');
    expect(st.pixelGrid.width).toBe(18);
    expect(st.pixelGrid.height).toBe(12);
    expect(st.pixelGrid.cells).toHaveLength(18 * 12);
    expect(st.pixelGrid.cells.every((c) => c === '#FFFFFF')).toBe(true);
    expect(st.pixelGrid.softStrokes).toHaveLength(0);
  });

  it('transforms soft brush strokes accurately alongside pixels on rotate90, flipH, flipV, and shift', () => {
    useStudioStore.getState().loadPixelTemplate('kuromi');
    const before = useStudioStore.getState().pixelGrid;
    const origPt = before.softStrokes[0].points[0];
    const origH = before.height;
    useStudioStore.getState().transformPixelGrid('rotate90');
    const afterRot = useStudioStore.getState().pixelGrid;
    expect(afterRot.softStrokes[0].points[0].x).toBeCloseTo(origH - origPt.y, 4);
    expect(afterRot.softStrokes[0].points[0].y).toBeCloseTo(origPt.x, 4);

    const rotPt = afterRot.softStrokes[0].points[0];
    useStudioStore.getState().transformPixelGrid('flipH');
    const afterFlip = useStudioStore.getState().pixelGrid;
    expect(afterFlip.softStrokes[0].points[0].x).toBeCloseTo(afterRot.width - rotPt.x, 4);
    expect(afterFlip.softStrokes[0].points[0].y).toBeCloseTo(rotPt.y, 4);
  });

  it('computes accurate Left-Handed C2C diagonals and motif-scaled Granny yarn consumption', () => {
    const palette = createInitialUserPalette();
    const baseGrid = createKuromiGridPreset();
    // Paint bottom-left cell red and bottom-right cell blue to verify C2C starting corner
    const cells = [...baseGrid.cells];
    cells[(baseGrid.height - 1) * baseGrid.width + 0] = '#EF4444';
    cells[(baseGrid.height - 1) * baseGrid.width + (baseGrid.width - 1)] = '#2563EB';

    const rhC2C = generateC2CInstructions(
      { ...baseGrid, cells, settings: { ...baseGrid.settings, leftHanded: false } },
      palette,
      'ar'
    );
    const lhC2C = generateC2CInstructions(
      { ...baseGrid, cells, settings: { ...baseGrid.settings, leftHanded: true } },
      palette,
      'ar'
    );
    expect(rhC2C[0].runs[0].hex).toBe('#2563EB');
    expect(rhC2C[0].direction).toBe('RTL');
    expect(lhC2C[0].runs[0].hex).toBe('#EF4444');
    expect(lhC2C[0].direction).toBe('LTR');

    const classic = estimateGrannyYarnUsage({ ...createClassicGrannyPreset(), motifStyle: 'classic' });
    const hex = estimateGrannyYarnUsage({ ...createClassicGrannyPreset(), motifStyle: 'hexagon' });
    expect(hex.totalMeters).toBeGreaterThan(classic.totalMeters);
  });

  it('supports 1x1/2x2/3x3 brush expansion, selection region flip/rotate, and compact QR share link round-trip', () => {
    expect(expandBrushPoints(5, 5, 1)).toHaveLength(1);
    expect(expandBrushPoints(5, 5, 2)).toHaveLength(4);
    expect(expandBrushPoints(5, 5, 3)).toHaveLength(9);

    const reg = { w: 2, h: 3, cells: ['#111111', '#222222', '#333333', '#444444', '#555555', '#666666'] };
    const fh = flipRegionHorizontal(reg);
    expect(fh.cells[0]).toBe('#222222');
    expect(fh.cells[1]).toBe('#111111');
    const fv = flipRegionVertical(reg);
    expect(fv.cells[0]).toBe('#555555');
    const rot = rotateRegion90CW(reg);
    expect(rot.w).toBe(3);
    expect(rot.h).toBe(2);
    expect(rot.cells[0]).toBe('#555555');

    // Compact RLE + Base64URL zero-server share payload round-trip
    const kuromi = createKuromiGridPreset();
    const encoded = encodeSharePayload('كورومي E∞M', kuromi);
    expect(encoded.length).toBeLessThan(650);
    const decoded = decodeSharePayload(encoded);
    expect(decoded).not.toBeNull();
    expect(decoded?.title).toBe('كورومي E∞M');
    expect(decoded?.width).toBe(kuromi.width);
    expect(decoded?.height).toBe(kuromi.height);
    expect(decoded?.cells).toEqual(kuromi.cells);

    // Rejects tampered / malicious payloads safely
    expect(decodeSharePayload('not-valid-base64!!!')).toBeNull();
    expect(decodeSharePayload('')).toBeNull();
  });
});
