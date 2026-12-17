export type Language = 'ar' | 'en';

export type StudioMode = 'pixel' | 'granny' | 'symbols' | 'tracker';

export type CraftBrand =
  | 'Custom'
  | 'Alize Cotton Gold'
  | 'YarnArt Jeans'
  | 'Himalaya Dolphin Baby'
  | 'Stylecraft Special DK'
  | 'Red Heart Super Saver'
  | 'DMC Floss'
  | 'Perler Beads'
  | 'Hama Beads'
  | 'Artkal Beads'
  | 'Miyuki Delica'
  | 'Pixel Art 256';

export interface UniversalColor {
  id: string;
  name: string;
  nameAr?: string;
  hex: string;
  brand: CraftBrand;
  code: string;
  symbol: string;
  inStash?: boolean;
}

export type PixelTool =
  | 'pencil'
  | 'pan'
  | 'select'
  | 'eraser'
  | 'fill'
  | 'replaceColor'
  | 'eyedropper'
  | 'line'
  | 'rect'
  | 'ellipse'
  | 'softBrush'
  | 'softEraser';

export interface SoftStrokePoint {
  x: number;
  y: number;
  pressure: number;
}

export interface SoftStroke {
  id: string;
  color: string;
  size: number;
  opacity: number;
  blur: number;
  zOrder: 'aboveGrid' | 'belowGrid';
  points: SoftStrokePoint[];
}

export type GridPreviewStyle = 'grid' | 'crossStitch' | 'perlerBeads' | 'clean';

export interface GridSettings {
  showGrid: boolean;
  gridColor: string;
  gridThickness: number;
  majorEvery: number;
  showNumbers: boolean;
  bottomUpNumbers: boolean;
  leftHanded: boolean;
  showSymbols: boolean;
  cellAspectRatio: number;
  showSoftLayer: boolean;
  mirrorX: boolean;
  mirrorY: boolean;
  previewStyle?: GridPreviewStyle;
}

export interface ReferenceOverlay {
  dataUrl: string | null;
  opacity: number;
  visible: boolean;
  scale: number;
}

export interface PixelGridState {
  width: number;
  height: number;
  cells: (string | null)[];
  backgroundColor: string;
  softStrokes: SoftStroke[];
  settings: GridSettings;
  referenceOverlay?: ReferenceOverlay;
}

export type GrannyMotifStyle = 'classic' | 'solid' | 'sunburst' | 'flower' | 'hexagon';
export type GrannyRenderMode = 'realistic' | 'geometric' | 'symbols';

export interface GrannySquareVariant {
  id: string;
  name: string;
  roundColors: string[];
}

export interface GrannyProjectState {
  motifStyle: GrannyMotifStyle;
  renderMode: GrannyRenderMode;
  roundsCount: number;
  yarnColors: string[];
  lockedRounds: Record<number, string>;
  avoidAdjacentSameColor: boolean;
  joinColor: string;
  showJoinBorder: boolean;
  outerBorderColors?: string[];
  variants: GrannySquareVariant[];
  activeVariantId: string;
  blanketCols: number;
  blanketRows: number;
  blanketCells: string[];
  squareSizeCm: number;
  yarnWeight: 'fingering' | 'dk' | 'worsted' | 'bulky';
}

export type CrochetSymbolType =
  | 'mr'
  | 'ch'
  | 'slst'
  | 'sc'
  | 'hdc'
  | 'dc'
  | 'tr'
  | 'dc3cluster'
  | 'inc'
  | 'dec'
  | 'fpdc'
  | 'bpdc'
  | 'puff'
  | 'popcorn'
  | 'picot'
  | 'dc3tog';

export interface CrochetSymbolNode {
  id: string;
  type: CrochetSymbolType;
  x: number;
  y: number;
  rotation: number;
  color: string;
  round: number;
}

export interface CrochetChartState {
  nodes: CrochetSymbolNode[];
  selectedNodeId: string | null;
  activeSymbol: CrochetSymbolType;
  guideMode: 'radial' | 'grid' | 'none';
  snapToGuide: boolean;
}
