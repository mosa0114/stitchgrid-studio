import {
  CrochetChartState,
  CrochetSymbolNode,
  GrannyProjectState,
  PixelGridState,
  UniversalColor,
} from '../types/studio';
import { ALIZE_COTTON_GOLD } from './craftPalettes';

/**
 * Built-in Preset 1: Kuromi-style Pixel Grid (30x25) with crisp black grid lines
 * AND soft translucent pink cheek blush strokes overlaid on top (inspired by Photo 1!)
 */
export function createKuromiGridPreset(): PixelGridState {
  const W = 30;
  const H = 25;
  const K = '#2C2C2E'; // Dark charcoal
  const P = '#F4A2E6'; // Pastel pink skull & nose
  const WHT = '#FFFFFF';

  const art: string[] = [
    'KK..........................KK',
    'KKK........................KKK',
    'KKKK......................KKKK',
    'KKKKK....................KKKKK',
    'KKKKKK..................KKKKKK',
    'KKKKKKK................KKKKKKK',
    'KKKKKKKK...KKKKKKKK...KKKKKKKK',
    'KKKKKKKKKKKKKKKKKKKKKKKKKKKKKK',
    'KKKKKKKKKKKKKKKKKKKKKKKKKKKKKK',
    'KKKKKKKKKKKKPPPPPPKKKKKKKKKKKK',
    'KKKKKKKKKKKPPPPPPPPKKKKKKKKKKK',
    'KKKKKKKKKKKPKKPPKKPKKKKKKKKKKK',
    'KKKKKKKKKKKPPPPPPPPKKKKKKKKKKK',
    'KKKKKKKKKKKKPPPPPPKKKKKKKKKKKK',
    'KKKKKKK......KKKK......KKKKKKK',
    'KKKKK.........KK.........KKKKK',
    'KKKK......................KKKK',
    'KKKK...KKK..........KKK...KKKK',
    'KKKK...KKKK........KKKK...KKKK',
    'KKKK....KKK........KKK....KKKK',
    'KKKKK........PPPP........KKKKK',
    'KKKKKK.....K......K.....KKKKKK',
    'KKKKKKK.....KKKKKK.....KKKKKKK',
    'KKKKKKKKK............KKKKKKKKK',
    '.............KKKK.............',
  ];

  const cells: (string | null)[] = [];
  for (let y = 0; y < H; y++) {
    const row = art[y] || '.'.repeat(W);
    for (let x = 0; x < W; x++) {
      const ch = row[x] || '.';
      if (ch === 'K') cells.push(K);
      else if (ch === 'P') cells.push(P);
      else cells.push(WHT);
    }
  }

  return {
    width: W,
    height: H,
    cells,
    backgroundColor: WHT,
    softStrokes: [
      {
        id: 'blush_left',
        color: '#FF7EC8',
        size: 2.3,
        opacity: 0.62,
        blur: 4,
        zOrder: 'aboveGrid',
        points: [
          { x: 7.4, y: 20.6, pressure: 0.7 },
          { x: 8.1, y: 20.8, pressure: 0.8 },
        ],
      },
      {
        id: 'blush_right',
        color: '#FF7EC8',
        size: 2.3,
        opacity: 0.62,
        blur: 4,
        zOrder: 'aboveGrid',
        points: [
          { x: 21.9, y: 20.8, pressure: 0.8 },
          { x: 22.6, y: 20.6, pressure: 0.7 },
        ],
      },
    ],
    settings: {
      showGrid: true,
      gridColor: '#111111',
      gridThickness: 1,
      majorEvery: 0,
      showNumbers: true,
      bottomUpNumbers: true,
      leftHanded: false,
      showSymbols: false,
      cellAspectRatio: 1.0,
      showSoftLayer: true,
      mirrorX: false,
      mirrorY: false,
    },
  };
}

/**
 * Built-in Preset 2: Classic 4-Square 5-Round Granny Squares (matching Photo 2!)
 * Neutral Earthy Palette (White, Dark Chocolate, Taupe Brown, Warm Grey/Beige, Black)
 * with Round 5 locked to Pure White for clean joining.
 */
export function createClassicGrannyPreset(): GrannyProjectState {
  const WHITE = '#FFFFFF';
  const DARK_BROWN = '#2E1F18';
  const TAUPE = '#7B6955';
  const BEIGE_GREY = '#B5ADA0';
  const BLACK = '#17171A';

  return {
    motifStyle: 'classic',
    renderMode: 'realistic',
    roundsCount: 5,
    yarnColors: [WHITE, DARK_BROWN, TAUPE, BEIGE_GREY, BLACK],
    lockedRounds: { 4: WHITE },
    avoidAdjacentSameColor: true,
    joinColor: WHITE,
    showJoinBorder: true,
    variants: [
      { id: 'sq_1', name: 'مربع A', roundColors: [WHITE, BEIGE_GREY, TAUPE, DARK_BROWN, WHITE] },
      { id: 'sq_2', name: 'مربع B', roundColors: [DARK_BROWN, WHITE, TAUPE, BEIGE_GREY, WHITE] },
      { id: 'sq_3', name: 'مربع C', roundColors: [BEIGE_GREY, WHITE, TAUPE, DARK_BROWN, WHITE] },
      { id: 'sq_4', name: 'مربع D', roundColors: [TAUPE, WHITE, BLACK, BEIGE_GREY, WHITE] },
    ],
    activeVariantId: 'sq_1',
    blanketCols: 2,
    blanketRows: 2,
    blanketCells: ['sq_1', 'sq_2', 'sq_3', 'sq_4'],
    squareSizeCm: 14,
    yarnWeight: 'dk',
  };
}

/**
 * Built-in Preset 3: Classic 3-Round Granny Square Crochet Symbol Chart (CYC Standard SVG Symbols)
 */
export function createGrannySymbolChartPreset(): CrochetChartState {
  const cx = 400;
  const cy = 320;
  const nodes: CrochetSymbolNode[] = [
    { id: 'n_mr', type: 'mr', x: cx, y: cy, rotation: 0, color: '#2E1F18', round: 1 },
  ];

  // Round 1: 4 corner clusters + 4 chain spaces
  for (let side = 0; side < 4; side++) {
    const angleDeg = side * 90;
    const rad = (angleDeg * Math.PI) / 180;
    nodes.push({
      id: `r1_cl_${side}`,
      type: 'dc3cluster',
      x: cx + Math.cos(rad) * 58,
      y: cy + Math.sin(rad) * 58,
      rotation: angleDeg + 90,
      color: '#7B6955',
      round: 1,
    });

    const cornerRad = ((angleDeg + 45) * Math.PI) / 180;
    nodes.push({
      id: `r1_ch_${side}`,
      type: 'ch',
      x: cx + Math.cos(cornerRad) * 72,
      y: cy + Math.sin(cornerRad) * 72,
      rotation: angleDeg + 135,
      color: '#7B6955',
      round: 1,
    });
  }

  // Round 2: 8 clusters (2 per corner)
  for (let i = 0; i < 8; i++) {
    const angleDeg = i * 45 + 22.5;
    const rad = (angleDeg * Math.PI) / 180;
    nodes.push({
      id: `r2_cl_${i}`,
      type: 'dc3cluster',
      x: cx + Math.cos(rad) * 122,
      y: cy + Math.sin(rad) * 122,
      rotation: angleDeg + 90,
      color: '#2563EB',
      round: 2,
    });
  }

  // Round 3: 12 clusters around outer square
  for (let i = 0; i < 12; i++) {
    const angleDeg = i * 30;
    const rad = (angleDeg * Math.PI) / 180;
    nodes.push({
      id: `r3_cl_${i}`,
      type: 'dc3cluster',
      x: cx + Math.cos(rad) * 185,
      y: cy + Math.sin(rad) * 185,
      rotation: angleDeg + 90,
      color: '#0F766E',
      round: 3,
    });
  }

  return {
    nodes,
    selectedNodeId: null,
    activeSymbol: 'dc3cluster',
    guideMode: 'radial',
    snapToGuide: true,
  };
}

export type PixelTemplateId = 'kuromi' | 'heart' | 'cat' | 'tatreez';
export type GrannyTemplateId = 'classic4' | 'autumn6x6' | 'sunburst4x4' | 'retro5x5';

function buildGridFromAscii(
  art: string[],
  colorMap: Record<string, string>,
  bg = '#FFFFFF'
): PixelGridState {
  const H = art.length;
  const W = art[0]?.length || 16;
  const cells: (string | null)[] = [];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const ch = art[y][x] || '.';
      cells.push(colorMap[ch] || bg);
    }
  }
  return {
    width: W,
    height: H,
    cells,
    backgroundColor: bg,
    softStrokes: [],
    settings: {
      showGrid: true,
      gridColor: '#111111',
      gridThickness: 1,
      majorEvery: 0,
      showNumbers: true,
      bottomUpNumbers: true,
      leftHanded: false,
      showSymbols: false,
      cellAspectRatio: 1.0,
      showSoftLayer: true,
      mirrorX: false,
      mirrorY: false,
    },
  };
}

export function createPixelTemplate(id: PixelTemplateId): PixelGridState {
  if (id === 'kuromi') return createKuromiGridPreset();
  if (id === 'heart') {
    return buildGridFromAscii(
      [
        '....................',
        '....KKKK....KKKK....',
        '...KRRRRK..KRRRRK...',
        '..KRPPPRRK.KRRRRRK..',
        '..KRPRRRRRKRRRRRRK..',
        '..KRRRRRRRRRRRRRRK..',
        '..KRRRRRRRRRRRRRRK..',
        '...KRRRRRRRRRRRRK...',
        '....KRRRRRRRRRRK....',
        '.....KRRRRRRRRK.....',
        '......KRRRRRRK......',
        '.......KRRRRK.......',
        '........KRRK........',
        '.........KK.........',
        '....................',
      ],
      { K: '#1E1E22', R: '#E11D48', P: '#FDA4AF' }
    );
  }
  if (id === 'cat') {
    const grid = buildGridFromAscii(
      [
        '........................',
        '...KK..............KK...',
        '..KGGK............KGGK..',
        '..KGPKK..........KKPGK..',
        '..KGGGGKKKKKKKKKKGGGGK..',
        '..KGGGGGGGGGGGGGGGGGGK..',
        '.KGGGGGGGGGGGGGGGGGGGGK.',
        '.KGGGGGGGGGGGGGGGGGGGGK.',
        '.KGGGGKKGGGGGGGGKKGGGGK.',
        '.KGGGGKKGGGGGGGGKKGGGGK.',
        '.KGGGGGGGGPPPPGGGGGGGGK.',
        '..KGGGGGGGGPPGGGGGGGGK..',
        '..KGGGGGGKGGGGKGGGGGGK..',
        '...KGGGGGGKKKKGGGGGGK...',
        '....KGGGGGGGGGGGGGGK....',
        '.....KKKKKKKKKKKKKK.....',
        '........................',
      ],
      { K: '#262626', G: '#E5D5BC', P: '#F4A2E6' }
    );
    grid.softStrokes = [
      {
        id: 'cat_blush_l',
        color: '#FF85B3',
        size: 1.9,
        opacity: 0.58,
        blur: 3,
        zOrder: 'aboveGrid',
        points: [{ x: 4.5, y: 11.2, pressure: 0.8 }],
      },
      {
        id: 'cat_blush_r',
        color: '#FF85B3',
        size: 1.9,
        opacity: 0.58,
        blur: 3,
        zOrder: 'aboveGrid',
        points: [{ x: 19.5, y: 11.2, pressure: 0.8 }],
      },
    ];
    return grid;
  }
  // Traditional Arabic Geometric Tatreez Star / Cypress Border
  return buildGridFromAscii(
    [
      'RRRRRRRRRRRRRRRRRRRRRRRRR',
      '.........................',
      '....R.......K.......R....',
      '...RRR.....KRK.....RRR...',
      '..RRRRR...KRRRK...RRRRR..',
      '.RRRKRRR.KRRGRRK.RRRKRRR.',
      '..RRRRR...KRRRK...RRRRR..',
      '...RRR.....KRK.....RRR...',
      '....R.......K.......R....',
      '.........K..R..K.........',
      '........KRK.R.KRK........',
      '.......KRRRK.KRRRK.......',
      '......KRRGRR.RRGRRK......',
      '.......KRRRK.KRRRK.......',
      '........KRK.R.KRK........',
      '.........K..R..K.........',
      '.........................',
      'RRRRRRRRRRRRRRRRRRRRRRRRR',
    ],
    { R: '#B91C1C', K: '#1E1E22', G: '#D4A024' },
    '#FAF6EE'
  );
}

export function createGrannyTemplate(id: GrannyTemplateId): GrannyProjectState {
  if (id === 'classic4') return createClassicGrannyPreset();
  if (id === 'autumn6x6') {
    const CREAM = '#F5EFE0';
    const MUSTARD = '#D4A024';
    const TERRA = '#C85D42';
    const SAGE = '#5D6E3E';
    const ESPRESSO = '#3B2820';
    const variants = [
      { id: 'au_1', name: 'خريف A', roundColors: [MUSTARD, TERRA, SAGE, ESPRESSO, CREAM] },
      { id: 'au_2', name: 'خريف B', roundColors: [TERRA, SAGE, MUSTARD, ESPRESSO, CREAM] },
      { id: 'au_3', name: 'خريف C', roundColors: [SAGE, MUSTARD, ESPRESSO, TERRA, CREAM] },
      { id: 'au_4', name: 'خريف D', roundColors: [ESPRESSO, TERRA, MUSTARD, SAGE, CREAM] },
    ];
    const blanketCells = Array.from({ length: 36 }, (_, i) => variants[(i + Math.floor(i / 6)) % 4].id);
    return {
      motifStyle: 'classic',
      renderMode: 'realistic',
      roundsCount: 5,
      yarnColors: [CREAM, MUSTARD, TERRA, SAGE, ESPRESSO],
      lockedRounds: { 4: CREAM },
      avoidAdjacentSameColor: true,
      joinColor: CREAM,
      showJoinBorder: true,
      outerBorderColors: [ESPRESSO, CREAM],
      variants,
      activeVariantId: 'au_1',
      blanketCols: 6,
      blanketRows: 6,
      blanketCells,
      squareSizeCm: 13,
      yarnWeight: 'dk',
    };
  }
  if (id === 'sunburst4x4') {
    const WHITE = '#FFFFFF';
    const GOLD = '#F7DC79';
    const CORAL = '#E87B35';
    const ROSE = '#E86CA9';
    const SAGE = '#8EA88E';
    const variants = [
      { id: 'sb_1', name: 'شمس A', roundColors: [GOLD, CORAL, ROSE, WHITE] },
      { id: 'sb_2', name: 'شمس B', roundColors: [CORAL, GOLD, SAGE, WHITE] },
      { id: 'sb_3', name: 'شمس C', roundColors: [ROSE, GOLD, CORAL, WHITE] },
    ];
    const blanketCells = Array.from({ length: 16 }, (_, i) => variants[(i + Math.floor(i / 4)) % 3].id);
    return {
      motifStyle: 'sunburst',
      renderMode: 'realistic',
      roundsCount: 4,
      yarnColors: [WHITE, GOLD, CORAL, ROSE, SAGE],
      lockedRounds: { 3: WHITE },
      avoidAdjacentSameColor: true,
      joinColor: WHITE,
      showJoinBorder: true,
      outerBorderColors: [SAGE],
      variants,
      activeVariantId: 'sb_1',
      blanketCols: 4,
      blanketRows: 4,
      blanketCells,
      squareSizeCm: 12,
      yarnWeight: 'dk',
    };
  }
  // Retro 70s 5x5
  const BLACK = '#1B1B1F';
  const MUSTARD = '#D69E2E';
  const ORANGE = '#D76233';
  const WINE = '#7D2036';
  const CREAM = '#F4EDD8';
  const variants = [
    { id: 'rt_1', name: 'ريترو A', roundColors: [MUSTARD, ORANGE, WINE, CREAM, BLACK] },
    { id: 'rt_2', name: 'ريترو B', roundColors: [WINE, CREAM, MUSTARD, ORANGE, BLACK] },
    { id: 'rt_3', name: 'ريترو C', roundColors: [ORANGE, MUSTARD, CREAM, WINE, BLACK] },
  ];
  const blanketCells = Array.from({ length: 25 }, (_, i) => variants[(i * 2 + Math.floor(i / 5)) % 3].id);
  return {
    motifStyle: 'classic',
    renderMode: 'realistic',
    roundsCount: 5,
    yarnColors: [BLACK, MUSTARD, ORANGE, WINE, CREAM],
    lockedRounds: { 4: BLACK },
    avoidAdjacentSameColor: true,
    joinColor: BLACK,
    showJoinBorder: true,
    outerBorderColors: [MUSTARD, BLACK],
    variants,
    activeVariantId: 'rt_1',
    blanketCols: 5,
    blanketRows: 5,
    blanketCells,
    squareSizeCm: 14,
    yarnWeight: 'worsted',
  };
}

export function createInitialUserPalette(): UniversalColor[] {
  return [
    ALIZE_COTTON_GOLD[0], // Pure White
    { ...ALIZE_COTTON_GOLD[7], hex: '#2C2C2E' }, // Jet Charcoal
    { ...ALIZE_COTTON_GOLD[11], hex: '#F4A2E6' }, // Pastel Pink
    { ...ALIZE_COTTON_GOLD[12], hex: '#FF7EC8' }, // Blush Pink
    { ...ALIZE_COTTON_GOLD[5], hex: '#2E1F18' }, // Dark Chocolate
    { ...ALIZE_COTTON_GOLD[4], hex: '#7B6955' }, // Taupe Brown
    { ...ALIZE_COTTON_GOLD[3], hex: '#B5ADA0' }, // Warm Beige Grey
    ALIZE_COTTON_GOLD[19], // Mustard Gold
    ALIZE_COTTON_GOLD[20], // Sage Green
    ALIZE_COTTON_GOLD[25], // Baby Blue
  ];
}
