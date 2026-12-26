import { create } from 'zustand';
import {
  CrochetChartState,
  CrochetSymbolNode,
  CrochetSymbolType,
  GrannyMotifStyle,
  GrannyProjectState,
  GrannyRenderMode,
  GrannySquareVariant,
  GridSettings,
  Language,
  PixelGridState,
  PixelTool,
  ReferenceOverlay,
  SoftStroke,
  StudioMode,
  UniversalColor,
} from '../types/studio';
import {
  createClassicGrannyPreset,
  createGrannySymbolChartPreset,
  createGrannyTemplate,
  createInitialUserPalette,
  createKuromiGridPreset,
  createPixelTemplate,
  GrannyTemplateId,
  PixelTemplateId,
} from '../data/presets';
import {
  flipGridHorizontal,
  flipGridVertical,
  rotateGrid90CW,
  shiftGrid,
  stampTextToGridCells,
  transformSoftStrokes,
} from '../utils/pixelTransforms';
import { pickSymbolForIndex } from '../data/craftPalettes';
import { generateBlanketLayout, generateGrannyVariants } from '../utils/grannyEngine';
import { normalizeHex } from '../utils/colorEngine';
import { parseAndSanitizeProjectJSON } from '../utils/validators';
import {
  addYarnToStashInDb,
  getAppMeta,
  listProjectsFromDb,
  listTrashedProjectsFromDb,
  listYarnStashFromDb,
  loadProjectFromDb,
  permanentlyDeleteProjectFromDb,
  readSyncCrashRecoverySnapshot,
  removeYarnFromStashInDb,
  requestPersistentPrivateStorage,
  restoreProjectFromTrashInDb,
  saveAppPrefsToDb,
  saveProjectToDb,
  softDeleteProjectInDb,
  StashYarnRecord,
  writeSyncCrashRecoverySnapshot,
} from '../db/projectDb';

interface HistorySnapshot {
  cells: (string | null)[];
  softStrokes: SoftStroke[];
  width: number;
  height: number;
  granny: GrannyProjectState;
  symbolsNodes: CrochetSymbolNode[];
}

export interface ProjectSummaryItem {
  projectKey: string;
  title: string;
  collection?: string;
  updatedAt: number;
  width: number;
  height: number;
  thumbnailDataUrl?: string;
}

export interface CreateBlankProjectOptions {
  title: string;
  width: number;
  height: number;
  cellAspectRatio: number;
  backgroundColor?: string;
  startMode?: StudioMode;
  blanketCols?: number;
  blanketRows?: number;
  grannyRounds?: number;
}

interface StudioStore {
  lang: Language;
  mode: StudioMode;
  projectKey: string;
  projectTitle: string;
  projectCollection: string;
  savedProjects: ProjectSummaryItem[];
  trashedProjects: ProjectSummaryItem[];
  myYarnStash: StashYarnRecord[];
  storageInfo: { persisted: boolean; usageMB: number; quotaMB: number };
  saveStatus: 'saved' | 'saving';
  dbHydrated: boolean;
  lastSavedAt: number | null;
  mobileColorDrawerOpen: boolean;
  mobileToolsDrawerOpen: boolean;
  desktopToolsOpen: boolean;
  desktopColorsOpen: boolean;
  zenMode: boolean; // Full-Canvas mode (hides all toolbars/nav with 1-tap restore!)
  newFileModalOpen: boolean;
  dbModalOpen: boolean;
  complianceModalOpen: boolean;
  helpModalOpen: boolean;
  mockupModalOpen: boolean;
  shareModalOpen: boolean;

  // Color & Tools
  activeColor: string;
  userPalette: UniversalColor[];
  activeTool: PixelTool;
  pixelBrushSize: 1 | 2 | 3;
  softBrushSize: number;
  softBrushOpacity: number;
  softBrushBlur: number;
  softBrushZOrder: 'aboveGrid' | 'belowGrid';

  // Pixel Studio
  pixelGrid: PixelGridState;
  undoStack: HistorySnapshot[];
  redoStack: HistorySnapshot[];

  // Granny Studio
  granny: GrannyProjectState;

  // Crochet Symbol Chart Studio
  symbolsChart: CrochetChartState;

  // Live Tracker
  trackerSource: 'tapestry' | 'c2c' | 'granny';
  trackerCurrentRow: number; // 1-based
  trackerStitchCount: number;
  trackerCompletedRows: number[];

  // General Actions
  setLang: (lang: Language) => void;
  setMode: (mode: StudioMode) => void;
  setProjectTitle: (title: string) => void;
  setProjectCollection: (collection: string) => void;
  setMobileColorDrawerOpen: (open: boolean) => void;
  setMobileToolsDrawerOpen: (open: boolean) => void;
  toggleDesktopTools: () => void;
  toggleDesktopColors: () => void;
  toggleZenMode: () => void;
  setZenMode: (zen: boolean) => void;
  setNewFileModalOpen: (open: boolean) => void;
  setDbModalOpen: (open: boolean) => void;
  setComplianceModalOpen: (open: boolean) => void;
  setHelpModalOpen: (open: boolean) => void;
  setMockupModalOpen: (open: boolean) => void;
  setShareModalOpen: (open: boolean) => void;
  setPixelBrushSize: (size: 1 | 2 | 3) => void;
  importSharedPattern: (title: string, width: number, height: number, cells: (string | null)[], backgroundColor: string) => Promise<void>;
  addToMyYarnStash: (yarn: { hex: string; name: string; nameAr?: string; brand: string; code: string }) => Promise<void>;
  removeFromMyYarnStash: (hex: string) => Promise<void>;
  applyMyYarnStashToGranny: () => void;
  hydrateFromDatabase: () => Promise<void>;
  refreshSavedProjects: () => Promise<void>;
  saveCurrentProject: () => Promise<void>;
  flushSyncRecovery: () => void;
  loadSavedProject: (projectKey: string) => Promise<void>;
  createBlankProject: (opts: CreateBlankProjectOptions) => Promise<void>;
  duplicateSavedProject: (projectKey: string) => Promise<void>;
  createNewProject: () => Promise<void>;
  deleteSavedProject: (projectKey: string) => Promise<void>;
  restoreTrashedProject: (projectKey: string) => Promise<void>;
  permanentlyDeleteTrashedProject: (projectKey: string) => Promise<void>;
  setActiveColor: (hex: string) => void;
  setActiveTool: (tool: PixelTool) => void;
  setSoftBrushConfig: (cfg: Partial<{
    softBrushSize: number;
    softBrushOpacity: number;
    softBrushBlur: number;
    softBrushZOrder: 'aboveGrid' | 'belowGrid';
  }>) => void;

  // Palette Actions
  addToUserPalette: (color: Partial<UniversalColor> & { hex: string }) => void;
  removeFromUserPalette: (id: string) => void;
  applyThemePalette: (hexes: string[]) => void;

  // Pixel Grid Actions
  pushUndoSnapshot: () => void;
  undo: () => void;
  redo: () => void;
  paintCells: (updates: { x: number; y: number; color: string | null }[]) => void;
  floodFill: (startX: number, startY: number, fillColor: string | null) => void;
  replaceGridColor: (targetHex: string, replacementHex: string) => void;
  addSoftStroke: (stroke: SoftStroke) => void;
  removeSoftStrokeNear: (gx: number, gy: number, radius: number) => void;
  clearSoftStrokes: () => void;
  clearPixelGrid: () => void;
  resizePixelGrid: (newW: number, newH: number) => void;
  updateGridSettings: (partial: Partial<GridSettings>) => void;
  applyImportedGrid: (width: number, height: number, cells: (string | null)[], usedHexes: string[]) => void;
  loadKuromiPreset: () => void;
  loadPixelTemplate: (id: PixelTemplateId) => void;
  transformPixelGrid: (action: 'flipH' | 'flipV' | 'rotate90' | 'shiftUp' | 'shiftDown' | 'shiftLeft' | 'shiftRight') => void;
  stampTextOnGrid: (text: string, fontSize?: number) => void;
  updateReferenceOverlay: (partial: Partial<ReferenceOverlay>) => void;

  // Granny Actions
  updateGranny: (partial: Partial<GrannyProjectState>) => void;
  toggleGrannyYarnColor: (hex: string) => void;
  setGrannyRoundColor: (variantId: string, roundIndex: number, hex: string) => void;
  toggleLockRound: (roundIndex: number, hex?: string) => void;
  regenerateGrannyVariants: () => void;
  applyBlanketLayoutMode: (mode: 'smartRandom' | 'checkerboard' | 'diagonal' | 'stripes' | 'gradient') => void;
  setBlanketCellVariant: (cellIndex: number, variantId: string) => void;
  swapBlanketCells: (indexA: number, indexB: number) => void;
  deleteGrannyVariant: (variantId: string) => void;
  duplicateGrannyVariant: (variantId: string) => void;
  renameGrannyVariant: (variantId: string, name: string) => void;
  reverseVariantRounds: (variantId: string) => void;
  rotateVariantRounds: (variantId: string) => void;
  addOuterBorderRound: (hex: string) => void;
  removeOuterBorderRound: (index: number) => void;
  resizeBlanket: (cols: number, rows: number) => void;
  convertPixelGridToGrannyBlanket: () => void;
  loadClassicGrannyPreset: () => void;
  loadGrannyTemplate: (id: GrannyTemplateId) => void;

  // Crochet Symbol Chart Actions
  setActiveSymbol: (sym: CrochetSymbolType) => void;
  addSymbolNode: (node: Omit<CrochetSymbolNode, 'id'>) => void;
  updateSymbolNode: (id: string, partial: Partial<CrochetSymbolNode>) => void;
  deleteSymbolNode: (id: string) => void;
  duplicateSymbolNode: (id: string) => void;
  selectSymbolNode: (id: string | null) => void;
  setChartGuideMode: (guide: CrochetChartState['guideMode']) => void;
  toggleChartSnap: () => void;
  generateRadialRing: (round: number, count: number, type: CrochetSymbolType) => void;
  generateLinearRows: (rows: number, cols: number, type: CrochetSymbolType) => void;
  generateSquareGrannyChart: (rounds: number) => void;
  clearSymbolChart: () => void;
  loadGrannySymbolPreset: () => void;

  // Live Tracker Actions
  setTrackerSource: (src: 'tapestry' | 'c2c' | 'granny') => void;
  setTrackerCurrentRow: (row: number) => void;
  toggleRowComplete: (row: number) => void;
  incrementStitch: (delta?: number) => void;
  resetStitchCounter: () => void;

  // Save/Load Project JSON
  exportProjectJSON: () => string;
  importProjectJSON: (jsonStr: string) => boolean;
}

const MAX_UNDO = 40;

export const useStudioStore = create<StudioStore>((set, get) => ({
  lang: 'ar',
  mode: 'pixel',
  projectKey: 'default_project',
  projectTitle: 'E∞M — مشروعي',
  projectCollection: '',
  savedProjects: [],
  trashedProjects: [],
  myYarnStash: [],
  storageInfo: { persisted: false, usageMB: 0, quotaMB: 0 },
  saveStatus: 'saved',
  dbHydrated: false,
  lastSavedAt: null,
  mobileColorDrawerOpen: false,
  mobileToolsDrawerOpen: false,
  desktopToolsOpen: true,
  desktopColorsOpen: true,
  zenMode: false,
  newFileModalOpen: false,
  dbModalOpen: false,
  complianceModalOpen: false,
  helpModalOpen: false,
  mockupModalOpen: false,
  shareModalOpen: false,

  activeColor: '#2C2C2E',
  userPalette: createInitialUserPalette(),
  activeTool: 'pencil',
  pixelBrushSize: 1,
  softBrushSize: 2.2,
  softBrushOpacity: 0.62,
  softBrushBlur: 4,
  softBrushZOrder: 'aboveGrid',

  pixelGrid: createKuromiGridPreset(),
  undoStack: [],
  redoStack: [],

  granny: createClassicGrannyPreset(),

  symbolsChart: createGrannySymbolChartPreset(),

  trackerSource: 'tapestry',
  trackerCurrentRow: 1,
  trackerStitchCount: 0,
  trackerCompletedRows: [],

  setLang: (lang) => {
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
    saveAppPrefsToDb({ lang });
    set({ lang });
  },
  setMode: (mode) => {
    saveAppPrefsToDb({ mode });
    set({ mode });
  },
  setProjectTitle: (projectTitle) => set({ projectTitle }),
  setProjectCollection: (projectCollection) => set({ projectCollection }),
  setMobileColorDrawerOpen: (mobileColorDrawerOpen) =>
    set({ mobileColorDrawerOpen, ...(mobileColorDrawerOpen ? { mobileToolsDrawerOpen: false } : {}) }),
  setMobileToolsDrawerOpen: (mobileToolsDrawerOpen) =>
    set({ mobileToolsDrawerOpen, ...(mobileToolsDrawerOpen ? { mobileColorDrawerOpen: false } : {}) }),
  toggleDesktopTools: () => set((s) => ({ desktopToolsOpen: !s.desktopToolsOpen })),
  toggleDesktopColors: () => set((s) => ({ desktopColorsOpen: !s.desktopColorsOpen })),
  toggleZenMode: () =>
    set((s) => ({
      zenMode: !s.zenMode,
      mobileColorDrawerOpen: false,
      mobileToolsDrawerOpen: false,
    })),
  setZenMode: (zenMode) =>
    set({ zenMode, mobileColorDrawerOpen: false, mobileToolsDrawerOpen: false }),
  setNewFileModalOpen: (newFileModalOpen) => set({ newFileModalOpen }),
  setDbModalOpen: (dbModalOpen) => set({ dbModalOpen }),
  setComplianceModalOpen: (complianceModalOpen) => set({ complianceModalOpen }),
  setHelpModalOpen: (helpModalOpen) => set({ helpModalOpen }),
  setMockupModalOpen: (mockupModalOpen) => set({ mockupModalOpen }),
  setShareModalOpen: (shareModalOpen) => set({ shareModalOpen }),
  setPixelBrushSize: (pixelBrushSize) => set({ pixelBrushSize }),
  importSharedPattern: async (title, width, height, cells, backgroundColor) => {
    const key = `shared_${Date.now().toString(36)}`;
    const usedHexes = Array.from(new Set(cells.filter((c): c is string => Boolean(c))));
    const base = get();
    const existing = new Set(base.userPalette.map((c) => c.hex.toUpperCase()));
    const additions: UniversalColor[] = [];
    usedHexes.forEach((h) => {
      const safe = normalizeHex(h);
      if (!existing.has(safe)) {
        existing.add(safe);
        additions.push({
          id: `shr_${safe.slice(1)}_${Math.random().toString(36).slice(2, 5)}`,
          hex: safe,
          name: safe,
          nameAr: safe,
          brand: 'Custom',
          code: safe.slice(1),
          symbol: pickSymbolForIndex(base.userPalette.length + additions.length),
        });
      }
    });
    const nextGrid: PixelGridState = {
      width,
      height,
      cells,
      backgroundColor: normalizeHex(backgroundColor || '#FFFFFF'),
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
    set({
      projectKey: key,
      projectTitle: title || (base.lang === 'ar' ? 'باترون مشترك — E∞M' : 'Shared Pattern — E∞M'),
      projectCollection: 'shared',
      mode: 'pixel',
      pixelGrid: nextGrid,
      userPalette: [...base.userPalette, ...additions],
      undoStack: [],
      redoStack: [],
      trackerCurrentRow: 1,
      trackerStitchCount: 0,
      trackerCompletedRows: [],
    });
    await get().saveCurrentProject();
  },

  addToMyYarnStash: async (yarn) => {
    await addYarnToStashInDb(yarn);
    const myYarnStash = await listYarnStashFromDb();
    set({ myYarnStash });
  },

  removeFromMyYarnStash: async (hex) => {
    await removeYarnFromStashInDb(hex);
    const myYarnStash = await listYarnStashFromDb();
    set({ myYarnStash });
  },

  applyMyYarnStashToGranny: () => {
    const stash = get().myYarnStash;
    if (stash.length === 0) return;
    get().pushUndoSnapshot();
    const hexes = stash.map((y) => y.hex);
    set((s) => ({
      granny: { ...s.granny, yarnColors: hexes },
    }));
    get().regenerateGrannyVariants();
  },

  hydrateFromDatabase: async () => {
    try {
      const storageInfo = await requestPersistentPrivateStorage();

      const savedLang = (await getAppMeta('lang')) as Language | undefined;
      if (savedLang === 'ar' || savedLang === 'en') {
        document.documentElement.dir = savedLang === 'ar' ? 'rtl' : 'ltr';
        document.documentElement.lang = savedLang;
        set({ lang: savedLang });
      }

      // Check synchronous crash-recovery mirror in case the user closed the phone/tab mid-edit!
      const recovery = readSyncCrashRecoverySnapshot();
      let list = await listProjectsFromDb(false);

      if (recovery) {
        const dbMatch = list.find((p) => p.projectKey === recovery.projectKey);
        if (!dbMatch || (recovery.updatedAt || 0) > (dbMatch.updatedAt || 0)) {
          await saveProjectToDb(recovery);
          list = await listProjectsFromDb(false);
        }
      }

      const [trashed, myYarnStash] = await Promise.all([
        listTrashedProjectsFromDb(),
        listYarnStashFromDb(),
      ]);
      const mapSummary = (p: (typeof list)[number]): ProjectSummaryItem => ({
        projectKey: p.projectKey,
        title: p.title,
        updatedAt: p.updatedAt,
        width: p.pixelGrid?.width ?? 30,
        height: p.pixelGrid?.height ?? 25,
        thumbnailDataUrl: p.thumbnailDataUrl,
      });

      const summaries = list.map(mapSummary);
      const trashedSummaries = trashed.map(mapSummary);

      const lastKey = await getAppMeta('lastProjectKey');
      const target =
        (lastKey ? list.find((p) => p.projectKey === lastKey) : undefined) || list[0];

      if (target) {
        set({
          projectKey: target.projectKey,
          projectTitle: target.title,
          projectCollection: target.collection || '',
          userPalette: target.userPalette || createInitialUserPalette(),
          pixelGrid: target.pixelGrid || createKuromiGridPreset(),
          granny: target.granny || createClassicGrannyPreset(),
          symbolsChart: target.symbolsChart || createGrannySymbolChartPreset(),
          trackerSource: target.tracker?.source || 'tapestry',
          trackerCurrentRow: target.tracker?.currentRow || 1,
          trackerStitchCount: target.tracker?.stitchCount || 0,
          trackerCompletedRows: target.tracker?.completedRows || [],
          savedProjects: summaries,
          trashedProjects: trashedSummaries,
          myYarnStash,
          storageInfo,
          lastSavedAt: target.updatedAt,
          saveStatus: 'saved',
          dbHydrated: true,
        });
      } else {
        set({
          savedProjects: summaries,
          trashedProjects: trashedSummaries,
          myYarnStash,
          storageInfo,
          saveStatus: 'saved',
          dbHydrated: true,
        });
      }
    } catch {
      set({ dbHydrated: true });
    }
  },

  refreshSavedProjects: async () => {
    const [list, trashed, storageInfo] = await Promise.all([
      listProjectsFromDb(false),
      listTrashedProjectsFromDb(),
      requestPersistentPrivateStorage(),
    ]);
    const mapSummary = (p: (typeof list)[number]): ProjectSummaryItem => ({
      projectKey: p.projectKey,
      title: p.title,
      collection: p.collection || '',
      updatedAt: p.updatedAt,
      width: p.pixelGrid?.width ?? 30,
      height: p.pixelGrid?.height ?? 25,
      thumbnailDataUrl: p.thumbnailDataUrl,
    });
    set({
      savedProjects: list.map(mapSummary),
      trashedProjects: trashed.map(mapSummary),
      storageInfo,
    });
  },

  flushSyncRecovery: () => {
    const s = get();
    if (!s.dbHydrated) return;
    writeSyncCrashRecoverySnapshot({
      projectKey: s.projectKey,
      title: s.projectTitle,
      collection: s.projectCollection || '',
      updatedAt: Date.now(),
      userPalette: s.userPalette,
      pixelGrid: s.pixelGrid,
      granny: s.granny,
      symbolsChart: s.symbolsChart,
      tracker: {
        source: s.trackerSource,
        currentRow: s.trackerCurrentRow,
        stitchCount: s.trackerStitchCount,
        completedRows: s.trackerCompletedRows,
      },
    });
  },

  saveCurrentProject: async () => {
    set({ saveStatus: 'saving' });
    const s = get();
    await saveProjectToDb({
      projectKey: s.projectKey,
      title: s.projectTitle,
      collection: s.projectCollection || '',
      updatedAt: Date.now(),
      userPalette: s.userPalette,
      pixelGrid: s.pixelGrid,
      granny: s.granny,
      symbolsChart: s.symbolsChart,
      tracker: {
        source: s.trackerSource,
        currentRow: s.trackerCurrentRow,
        stitchCount: s.trackerStitchCount,
        completedRows: s.trackerCompletedRows,
      },
    });
    const [list, trashed] = await Promise.all([
      listProjectsFromDb(false),
      listTrashedProjectsFromDb(),
    ]);
    const mapSummary = (p: (typeof list)[number]): ProjectSummaryItem => ({
      projectKey: p.projectKey,
      title: p.title,
      collection: p.collection || '',
      updatedAt: p.updatedAt,
      width: p.pixelGrid?.width ?? 30,
      height: p.pixelGrid?.height ?? 25,
      thumbnailDataUrl: p.thumbnailDataUrl,
    });
    set({
      lastSavedAt: Date.now(),
      saveStatus: 'saved',
      savedProjects: list.map(mapSummary),
      trashedProjects: trashed.map(mapSummary),
    });
  },

  loadSavedProject: async (projectKey) => {
    const found = await loadProjectFromDb(projectKey);
    if (!found) return;
    set({
      projectKey: found.projectKey,
      projectTitle: found.title,
      projectCollection: found.collection || '',
      userPalette: found.userPalette,
      pixelGrid: found.pixelGrid,
      granny: found.granny,
      symbolsChart: found.symbolsChart,
      trackerSource: found.tracker?.source || 'tapestry',
      trackerCurrentRow: found.tracker?.currentRow || 1,
      trackerStitchCount: found.tracker?.stitchCount || 0,
      trackerCompletedRows: found.tracker?.completedRows || [],
      undoStack: [],
      redoStack: [],
      lastSavedAt: found.updatedAt,
    });
  },

  createBlankProject: async (opts) => {
    const key = `proj_${Date.now().toString(36)}`;
    const safeW = Math.max(4, Math.min(120, Math.round(opts.width)));
    const safeH = Math.max(4, Math.min(120, Math.round(opts.height)));
    const bg = normalizeHex(opts.backgroundColor || '#FFFFFF');

    const blankPixelGrid: PixelGridState = {
      width: safeW,
      height: safeH,
      cells: new Array<string | null>(safeW * safeH).fill(bg),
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
        cellAspectRatio: opts.cellAspectRatio || 1.0,
        showSoftLayer: true,
        mirrorX: false,
        mirrorY: false,
      },
    };

    const gCols = Math.max(1, Math.min(16, opts.blanketCols || 2));
    const gRows = Math.max(1, Math.min(16, opts.blanketRows || 2));
    const gRounds = Math.max(2, Math.min(10, opts.grannyRounds || 4));
    const blankGranny: GrannyProjectState = {
      motifStyle: 'classic',
      renderMode: 'realistic',
      roundsCount: gRounds,
      yarnColors: ['#FFFFFF', '#2C2C2E', '#7B6955', '#B5ADA0'],
      lockedRounds: { [gRounds - 1]: '#FFFFFF' },
      avoidAdjacentSameColor: true,
      joinColor: '#FFFFFF',
      showJoinBorder: true,
      outerBorderColors: [],
      variants: [
        {
          id: 'sq_blank_1',
          name: get().lang === 'ar' ? 'مربع 1' : 'Square 1',
          roundColors: Array.from({ length: gRounds }, () => '#FFFFFF'),
        },
      ],
      activeVariantId: 'sq_blank_1',
      blanketCols: gCols,
      blanketRows: gRows,
      blanketCells: new Array(gCols * gRows).fill('sq_blank_1'),
      squareSizeCm: 13,
      yarnWeight: 'dk',
    };

    const blankSymbols: CrochetChartState = {
      nodes: [],
      selectedNodeId: null,
      activeSymbol: 'dc',
      guideMode: 'radial',
      snapToGuide: true,
    };

    set({
      projectKey: key,
      projectTitle: opts.title.trim() || (get().lang === 'ar' ? 'لوحة جديدة' : 'Untitled Pattern'),
      mode: opts.startMode || 'pixel',
      pixelGrid: blankPixelGrid,
      granny: blankGranny,
      symbolsChart: blankSymbols,
      trackerCurrentRow: 1,
      trackerStitchCount: 0,
      trackerCompletedRows: [],
      undoStack: [],
      redoStack: [],
      newFileModalOpen: false,
      dbModalOpen: false,
    });
    await get().saveCurrentProject();
  },

  duplicateSavedProject: async (projectKey) => {
    const src = await loadProjectFromDb(projectKey);
    if (!src) return;
    const newKey = `proj_${Date.now().toString(36)}`;
    await saveProjectToDb({
      ...src,
      projectKey: newKey,
      title: `${src.title} (${get().lang === 'ar' ? 'نسخة' : 'Copy'})`,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    await get().refreshSavedProjects();
  },

  createNewProject: async () => {
    set({ newFileModalOpen: true });
  },

  deleteSavedProject: async (projectKey) => {
    await softDeleteProjectInDb(projectKey);
    await get().refreshSavedProjects();
  },

  restoreTrashedProject: async (projectKey) => {
    await restoreProjectFromTrashInDb(projectKey);
    await get().refreshSavedProjects();
  },

  permanentlyDeleteTrashedProject: async (projectKey) => {
    await permanentlyDeleteProjectFromDb(projectKey);
    await get().refreshSavedProjects();
  },
  setActiveColor: (hex) => set({ activeColor: normalizeHex(hex) }),
  setActiveTool: (activeTool) => set({ activeTool }),
  setSoftBrushConfig: (cfg) => set((s) => ({ ...s, ...cfg })),

  addToUserPalette: (color) =>
    set((state) => {
      const safeHex = normalizeHex(color.hex);
      if (state.userPalette.some((c) => c.hex === safeHex)) {
        return { activeColor: safeHex };
      }
      const next: UniversalColor = {
        id: color.id || `usr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        hex: safeHex,
        name: color.name || safeHex,
        nameAr: color.nameAr || color.name || safeHex,
        brand: color.brand || 'Custom',
        code: color.code || safeHex.slice(1),
        symbol: color.symbol || pickSymbolForIndex(state.userPalette.length),
        inStash: color.inStash ?? true,
      };
      return {
        userPalette: [...state.userPalette, next],
        activeColor: safeHex,
      };
    }),

  removeFromUserPalette: (id) =>
    set((state) => ({
      userPalette: state.userPalette.filter((c) => c.id !== id),
    })),

  applyThemePalette: (hexes) =>
    set((state) => {
      const normalized = hexes.map(normalizeHex);
      const updatedPalette: UniversalColor[] = normalized.map((hex, i) => ({
        id: `theme_${i}_${hex.slice(1)}`,
        hex,
        name: hex,
        nameAr: hex,
        brand: 'Custom',
        code: hex.slice(1),
        symbol: pickSymbolForIndex(i),
        inStash: true,
      }));
      // Also update Granny yarnColors cleanly if in granny mode
      const nextGranny = {
        ...state.granny,
        yarnColors: normalized,
      };
      return {
        userPalette: updatedPalette,
        activeColor: normalized[1] || normalized[0] || '#2C2C2E',
        granny: state.mode === 'granny' ? nextGranny : state.granny,
      };
    }),

  pushUndoSnapshot: () =>
    set((state) => {
      const snap: HistorySnapshot = {
        cells: [...state.pixelGrid.cells],
        softStrokes: state.pixelGrid.softStrokes.map((st) => ({
          ...st,
          points: [...st.points],
        })),
        width: state.pixelGrid.width,
        height: state.pixelGrid.height,
        granny: {
          ...state.granny,
          yarnColors: [...state.granny.yarnColors],
          lockedRounds: { ...state.granny.lockedRounds },
          outerBorderColors: [...(state.granny.outerBorderColors || [])],
          variants: state.granny.variants.map((v) => ({ ...v, roundColors: [...v.roundColors] })),
          blanketCells: [...state.granny.blanketCells],
        },
        symbolsNodes: state.symbolsChart.nodes.map((n) => ({ ...n })),
      };
      return {
        undoStack: [...state.undoStack.slice(-(MAX_UNDO - 1)), snap],
        redoStack: [],
      };
    }),

  undo: () =>
    set((state) => {
      if (state.undoStack.length === 0) return state;
      const prev = state.undoStack[state.undoStack.length - 1];
      const currentSnap: HistorySnapshot = {
        cells: [...state.pixelGrid.cells],
        softStrokes: state.pixelGrid.softStrokes.map((st) => ({ ...st, points: [...st.points] })),
        width: state.pixelGrid.width,
        height: state.pixelGrid.height,
        granny: {
          ...state.granny,
          yarnColors: [...state.granny.yarnColors],
          lockedRounds: { ...state.granny.lockedRounds },
          outerBorderColors: [...(state.granny.outerBorderColors || [])],
          variants: state.granny.variants.map((v) => ({ ...v, roundColors: [...v.roundColors] })),
          blanketCells: [...state.granny.blanketCells],
        },
        symbolsNodes: state.symbolsChart.nodes.map((n) => ({ ...n })),
      };
      return {
        pixelGrid: {
          ...state.pixelGrid,
          width: prev.width,
          height: prev.height,
          cells: prev.cells,
          softStrokes: prev.softStrokes,
        },
        granny: prev.granny,
        symbolsChart: { ...state.symbolsChart, nodes: prev.symbolsNodes, selectedNodeId: null },
        undoStack: state.undoStack.slice(0, -1),
        redoStack: [...state.redoStack, currentSnap],
      };
    }),

  redo: () =>
    set((state) => {
      if (state.redoStack.length === 0) return state;
      const next = state.redoStack[state.redoStack.length - 1];
      const currentSnap: HistorySnapshot = {
        cells: [...state.pixelGrid.cells],
        softStrokes: state.pixelGrid.softStrokes.map((st) => ({ ...st, points: [...st.points] })),
        width: state.pixelGrid.width,
        height: state.pixelGrid.height,
        granny: {
          ...state.granny,
          yarnColors: [...state.granny.yarnColors],
          lockedRounds: { ...state.granny.lockedRounds },
          outerBorderColors: [...(state.granny.outerBorderColors || [])],
          variants: state.granny.variants.map((v) => ({ ...v, roundColors: [...v.roundColors] })),
          blanketCells: [...state.granny.blanketCells],
        },
        symbolsNodes: state.symbolsChart.nodes.map((n) => ({ ...n })),
      };
      return {
        pixelGrid: {
          ...state.pixelGrid,
          width: next.width,
          height: next.height,
          cells: next.cells,
          softStrokes: next.softStrokes,
        },
        granny: next.granny,
        symbolsChart: { ...state.symbolsChart, nodes: next.symbolsNodes, selectedNodeId: null },
        undoStack: [...state.undoStack, currentSnap],
        redoStack: state.redoStack.slice(0, -1),
      };
    }),

  paintCells: (updates) =>
    set((state) => {
      const { width, height, cells, settings } = state.pixelGrid;
      const nextCells = [...cells];
      let changed = false;

      const applyOne = (x: number, y: number, color: string | null) => {
        if (x < 0 || x >= width || y < 0 || y >= height) return;
        const idx = y * width + x;
        if (nextCells[idx] !== color) {
          nextCells[idx] = color;
          changed = true;
        }
      };

      for (const u of updates) {
        applyOne(u.x, u.y, u.color);
        if (settings.mirrorX) applyOne(width - 1 - u.x, u.y, u.color);
        if (settings.mirrorY) applyOne(u.x, height - 1 - u.y, u.color);
        if (settings.mirrorX && settings.mirrorY) {
          applyOne(width - 1 - u.x, height - 1 - u.y, u.color);
        }
      }

      if (!changed) return state;
      return { pixelGrid: { ...state.pixelGrid, cells: nextCells } };
    }),

  floodFill: (startX, startY, fillColor) => {
    const state = get();
    const { width, height, cells, backgroundColor } = state.pixelGrid;
    if (startX < 0 || startX >= width || startY < 0 || startY >= height) return;
    const targetColor = cells[startY * width + startX] || backgroundColor;
    const replacement = fillColor || backgroundColor;
    if (targetColor === replacement) return;

    state.pushUndoSnapshot();
    const nextCells = [...cells];
    const stack: [number, number][] = [[startX, startY]];
    const visited = new Uint8Array(width * height);

    while (stack.length > 0) {
      const [x, y] = stack.pop()!;
      const idx = y * width + x;
      if (visited[idx]) continue;
      const cur = nextCells[idx] || backgroundColor;
      if (cur !== targetColor) continue;

      visited[idx] = 1;
      nextCells[idx] = replacement;
      if (x > 0) stack.push([x - 1, y]);
      if (x < width - 1) stack.push([x + 1, y]);
      if (y > 0) stack.push([x, y - 1]);
      if (y < height - 1) stack.push([x, y + 1]);
    }

    set({ pixelGrid: { ...state.pixelGrid, cells: nextCells } });
  },

  replaceGridColor: (targetHex, replacementHex) => {
    const state = get();
    const t = normalizeHex(targetHex);
    const r = normalizeHex(replacementHex);
    if (t === r) return;
    state.pushUndoSnapshot();
    const bg = normalizeHex(state.pixelGrid.backgroundColor);
    const nextCells = state.pixelGrid.cells.map((c) => {
      const cur = normalizeHex(c || bg);
      return cur === t ? r : c;
    });
    set({ pixelGrid: { ...state.pixelGrid, cells: nextCells } });
  },

  addSoftStroke: (stroke) =>
    set((state) => ({
      pixelGrid: {
        ...state.pixelGrid,
        softStrokes: [...state.pixelGrid.softStrokes, stroke],
      },
    })),

  removeSoftStrokeNear: (gx, gy, radius) =>
    set((state) => {
      const r2 = radius * radius;
      const filtered = state.pixelGrid.softStrokes.filter(
        (st) => !st.points.some((p) => (p.x - gx) ** 2 + (p.y - gy) ** 2 <= r2)
      );
      if (filtered.length === state.pixelGrid.softStrokes.length) return state;
      return {
        pixelGrid: { ...state.pixelGrid, softStrokes: filtered },
      };
    }),

  clearSoftStrokes: () => {
    get().pushUndoSnapshot();
    set((state) => ({
      pixelGrid: { ...state.pixelGrid, softStrokes: [] },
    }));
  },

  clearPixelGrid: () => {
    get().pushUndoSnapshot();
    set((state) => ({
      pixelGrid: {
        ...state.pixelGrid,
        cells: new Array(state.pixelGrid.width * state.pixelGrid.height).fill(
          state.pixelGrid.backgroundColor
        ),
        softStrokes: [],
      },
    }));
  },

  resizePixelGrid: (newW, newH) => {
    const safeW = Math.max(4, Math.min(120, Math.round(newW)));
    const safeH = Math.max(4, Math.min(120, Math.round(newH)));
    get().pushUndoSnapshot();
    set((state) => {
      const oldW = state.pixelGrid.width;
      const oldH = state.pixelGrid.height;
      const bg = state.pixelGrid.backgroundColor;
      const nextCells: (string | null)[] = new Array(safeW * safeH).fill(bg);
      for (let y = 0; y < Math.min(oldH, safeH); y++) {
        for (let x = 0; x < Math.min(oldW, safeW); x++) {
          nextCells[y * safeW + x] = state.pixelGrid.cells[y * oldW + x];
        }
      }
      return {
        pixelGrid: {
          ...state.pixelGrid,
          width: safeW,
          height: safeH,
          cells: nextCells,
        },
      };
    });
  },

  updateGridSettings: (partial) =>
    set((state) => ({
      pixelGrid: {
        ...state.pixelGrid,
        settings: { ...state.pixelGrid.settings, ...partial },
      },
    })),

  applyImportedGrid: (width, height, cells, usedHexes) => {
    get().pushUndoSnapshot();
    set((state) => {
      const existing = new Set(state.userPalette.map((c) => c.hex));
      const additions: UniversalColor[] = [];
      usedHexes.forEach((h) => {
        const safe = normalizeHex(h);
        if (!existing.has(safe)) {
          existing.add(safe);
          additions.push({
            id: `imp_${safe.slice(1)}_${Math.random().toString(36).slice(2, 5)}`,
            hex: safe,
            name: safe,
            nameAr: safe,
            brand: 'Custom',
            code: safe.slice(1),
            symbol: pickSymbolForIndex(state.userPalette.length + additions.length),
          });
        }
      });

      return {
        pixelGrid: {
          ...state.pixelGrid,
          width,
          height,
          cells,
          softStrokes: [],
        },
        userPalette: [...state.userPalette, ...additions],
      };
    });
  },

  loadKuromiPreset: () => {
    get().pushUndoSnapshot();
    set({ pixelGrid: createKuromiGridPreset() });
  },

  loadPixelTemplate: (id) => {
    get().pushUndoSnapshot();
    set({ pixelGrid: createPixelTemplate(id) });
  },

  transformPixelGrid: (action) => {
    const pg = get().pixelGrid;
    get().pushUndoSnapshot();
    const softStrokes = transformSoftStrokes(pg.softStrokes, pg.width, pg.height, action);
    if (action === 'flipH') {
      set({ pixelGrid: { ...pg, cells: flipGridHorizontal(pg), softStrokes } });
    } else if (action === 'flipV') {
      set({ pixelGrid: { ...pg, cells: flipGridVertical(pg), softStrokes } });
    } else if (action === 'rotate90') {
      const rot = rotateGrid90CW(pg);
      set({
        pixelGrid: { ...pg, width: rot.width, height: rot.height, cells: rot.cells, softStrokes },
      });
    } else if (action === 'shiftUp') {
      set({ pixelGrid: { ...pg, cells: shiftGrid(pg, 0, -1), softStrokes } });
    } else if (action === 'shiftDown') {
      set({ pixelGrid: { ...pg, cells: shiftGrid(pg, 0, 1), softStrokes } });
    } else if (action === 'shiftLeft') {
      set({ pixelGrid: { ...pg, cells: shiftGrid(pg, -1, 0), softStrokes } });
    } else if (action === 'shiftRight') {
      set({ pixelGrid: { ...pg, cells: shiftGrid(pg, 1, 0), softStrokes } });
    }
  },

  stampTextOnGrid: (text, fontSize) => {
    const s = get();
    if (!text.trim()) return;
    s.pushUndoSnapshot();
    const cells = stampTextToGridCells(s.pixelGrid, text, s.activeColor, fontSize);
    set({ pixelGrid: { ...s.pixelGrid, cells } });
  },

  updateReferenceOverlay: (partial) =>
    set((s) => ({
      pixelGrid: {
        ...s.pixelGrid,
        referenceOverlay: {
          dataUrl: s.pixelGrid.referenceOverlay?.dataUrl ?? null,
          opacity: s.pixelGrid.referenceOverlay?.opacity ?? 0.35,
          visible: s.pixelGrid.referenceOverlay?.visible ?? true,
          scale: s.pixelGrid.referenceOverlay?.scale ?? 1,
          ...partial,
        },
      },
    })),

  // --- GRANNY ACTIONS ---
  updateGranny: (partial) =>
    set((state) => {
      const next = { ...state.granny, ...partial };
      // Adjust roundColors array length if roundsCount changed
      if (partial.roundsCount && partial.roundsCount !== state.granny.roundsCount) {
        const rc = Math.max(2, Math.min(10, partial.roundsCount));
        next.roundsCount = rc;
        next.variants = next.variants.map((v) => {
          const arr = [...v.roundColors];
          while (arr.length < rc) {
            arr.push(next.lockedRounds[arr.length] || next.yarnColors[arr.length % next.yarnColors.length] || '#FFFFFF');
          }
          return { ...v, roundColors: arr.slice(0, rc) };
        });
      }
      return { granny: next };
    }),

  toggleGrannyYarnColor: (hex) =>
    set((state) => {
      const safe = normalizeHex(hex);
      const exists = state.granny.yarnColors.includes(safe);
      let nextColors = exists
        ? state.granny.yarnColors.filter((c) => c !== safe)
        : [...state.granny.yarnColors, safe];
      if (nextColors.length === 0) nextColors = [safe];
      return { granny: { ...state.granny, yarnColors: nextColors } };
    }),

  setGrannyRoundColor: (variantId, roundIndex, hex) => {
    get().pushUndoSnapshot();
    set((state) => {
      const safe = normalizeHex(hex);
      const variants = state.granny.variants.map((v) => {
        if (v.id !== variantId) return v;
        const copy = [...v.roundColors];
        copy[roundIndex] = safe;
        return { ...v, roundColors: copy };
      });
      return { granny: { ...state.granny, variants } };
    });
  },

  toggleLockRound: (roundIndex, hex) =>
    set((state) => {
      const locks = { ...state.granny.lockedRounds };
      if (locks[roundIndex] && (!hex || locks[roundIndex] === normalizeHex(hex))) {
        delete locks[roundIndex];
      } else {
        locks[roundIndex] = normalizeHex(hex || state.activeColor);
      }
      // Apply lock immediately to all variants
      const variants = state.granny.variants.map((v) => {
        const rc = [...v.roundColors];
        if (locks[roundIndex]) rc[roundIndex] = locks[roundIndex];
        return { ...v, roundColors: rc };
      });
      return { granny: { ...state.granny, lockedRounds: locks, variants } };
    }),

  regenerateGrannyVariants: () => {
    get().pushUndoSnapshot();
    set((state) => {
      const g = state.granny;
      const variants = generateGrannyVariants(
        g.yarnColors,
        g.roundsCount,
        g.lockedRounds,
        g.avoidAdjacentSameColor,
        12
      );
      const blanketCells = generateBlanketLayout(
        g.blanketCols,
        g.blanketRows,
        variants,
        'smartRandom'
      );
      return {
        granny: {
          ...g,
          variants,
          activeVariantId: variants[0]?.id || '',
          blanketCells,
        },
      };
    });
  },

  applyBlanketLayoutMode: (layoutMode) => {
    get().pushUndoSnapshot();
    set((state) => {
      const g = state.granny;
      const blanketCells = generateBlanketLayout(
        g.blanketCols,
        g.blanketRows,
        g.variants,
        layoutMode
      );
      return { granny: { ...g, blanketCells } };
    });
  },

  setBlanketCellVariant: (cellIndex, variantId) => {
    get().pushUndoSnapshot();
    set((state) => {
      const cells = [...state.granny.blanketCells];
      if (cellIndex >= 0 && cellIndex < cells.length) {
        cells[cellIndex] = variantId;
      }
      return { granny: { ...state.granny, blanketCells: cells } };
    });
  },

  swapBlanketCells: (indexA, indexB) => {
    get().pushUndoSnapshot();
    set((state) => {
      const cells = [...state.granny.blanketCells];
      if (
        indexA >= 0 &&
        indexA < cells.length &&
        indexB >= 0 &&
        indexB < cells.length &&
        indexA !== indexB
      ) {
        const tmp = cells[indexA];
        cells[indexA] = cells[indexB];
        cells[indexB] = tmp;
      }
      return { granny: { ...state.granny, blanketCells: cells } };
    });
  },

  deleteGrannyVariant: (variantId) =>
    set((state) => {
      if (state.granny.variants.length <= 1) return state;
      const variants = state.granny.variants.filter((v) => v.id !== variantId);
      const fallbackId = variants[0].id;
      const blanketCells = state.granny.blanketCells.map((id) =>
        id === variantId ? fallbackId : id
      );
      return {
        granny: {
          ...state.granny,
          variants,
          activeVariantId:
            state.granny.activeVariantId === variantId
              ? fallbackId
              : state.granny.activeVariantId,
          blanketCells,
        },
      };
    }),

  duplicateGrannyVariant: (variantId) =>
    set((state) => {
      const src = state.granny.variants.find((v) => v.id === variantId);
      if (!src) return state;
      const newId = `sq_${Date.now().toString(36)}`;
      const copy: GrannySquareVariant = {
        id: newId,
        name: `${src.name} (2)`,
        roundColors: [...src.roundColors],
      };
      return {
        granny: {
          ...state.granny,
          variants: [...state.granny.variants, copy],
          activeVariantId: newId,
        },
      };
    }),

  renameGrannyVariant: (variantId, name) =>
    set((state) => ({
      granny: {
        ...state.granny,
        variants: state.granny.variants.map((v) =>
          v.id === variantId ? { ...v, name } : v
        ),
      },
    })),

  reverseVariantRounds: (variantId) =>
    set((state) => ({
      granny: {
        ...state.granny,
        variants: state.granny.variants.map((v) =>
          v.id === variantId ? { ...v, roundColors: [...v.roundColors].reverse() } : v
        ),
      },
    })),

  rotateVariantRounds: (variantId) =>
    set((state) => ({
      granny: {
        ...state.granny,
        variants: state.granny.variants.map((v) => {
          if (v.id !== variantId || v.roundColors.length < 2) return v;
          const locked = state.granny.lockedRounds;
          const unlockedIdxs = v.roundColors
            .map((_, idx) => idx)
            .filter((idx) => !locked[idx]);
          if (unlockedIdxs.length < 2) return v;
          const next = [...v.roundColors];
          const lastColor = next[unlockedIdxs[unlockedIdxs.length - 1]];
          for (let i = unlockedIdxs.length - 1; i > 0; i--) {
            next[unlockedIdxs[i]] = next[unlockedIdxs[i - 1]];
          }
          next[unlockedIdxs[0]] = lastColor;
          return { ...v, roundColors: next };
        }),
      },
    })),

  addOuterBorderRound: (hex) =>
    set((state) => ({
      granny: {
        ...state.granny,
        outerBorderColors: [...(state.granny.outerBorderColors || []), normalizeHex(hex)].slice(0, 4),
      },
    })),

  removeOuterBorderRound: (index) =>
    set((state) => ({
      granny: {
        ...state.granny,
        outerBorderColors: (state.granny.outerBorderColors || []).filter((_, i) => i !== index),
      },
    })),

  resizeBlanket: (cols, rows) =>
    set((state) => {
      const safeCols = Math.max(1, Math.min(20, Math.round(cols)));
      const safeRows = Math.max(1, Math.min(20, Math.round(rows)));
      const blanketCells = generateBlanketLayout(
        safeCols,
        safeRows,
        state.granny.variants,
        'smartRandom'
      );
      return {
        granny: {
          ...state.granny,
          blanketCols: safeCols,
          blanketRows: safeRows,
          blanketCells,
        },
      };
    }),

  convertPixelGridToGrannyBlanket: () =>
    set((state) => {
      // Sample Pixel Grid (downsample max 14x14 so it renders crisp as a real blanket)
      const pg = state.pixelGrid;
      const targetCols = Math.min(pg.width, 14);
      const targetRows = Math.min(pg.height, 14);

      const hexToVariant = new Map<string, GrannySquareVariant>();
      const blanketCells: string[] = [];
      const rounds = Math.min(state.granny.roundsCount, 4);

      for (let r = 0; r < targetRows; r++) {
        for (let c = 0; c < targetCols; c++) {
          const srcX = Math.floor((c / targetCols) * pg.width);
          const srcY = Math.floor((r / targetRows) * pg.height);
          const hex = normalizeHex(pg.cells[srcY * pg.width + srcX] || pg.backgroundColor);

          let v = hexToVariant.get(hex);
          if (!v) {
            const id = `px_${hex.slice(1)}`;
            // Solid granny square in that pixel's color (keeps the pixel art readable as a blanket!)
            v = {
              id,
              name: hex,
              roundColors: Array.from({ length: rounds }, () => hex),
            };
            hexToVariant.set(hex, v);
          }
          blanketCells.push(v.id);
        }
      }

      const variants = Array.from(hexToVariant.values());
      return {
        mode: 'granny',
        granny: {
          ...state.granny,
          motifStyle: 'solid' as GrannyMotifStyle,
          renderMode: 'realistic' as GrannyRenderMode,
          roundsCount: rounds,
          yarnColors: Array.from(hexToVariant.keys()),
          lockedRounds: {},
          variants,
          activeVariantId: variants[0]?.id || '',
          blanketCols: targetCols,
          blanketRows: targetRows,
          blanketCells,
          showJoinBorder: false,
        },
      };
    }),

  loadClassicGrannyPreset: () => set({ granny: createClassicGrannyPreset() }),
  loadGrannyTemplate: (id) => set({ granny: createGrannyTemplate(id) }),

  // --- CROCHET SYMBOL CHART ACTIONS ---
  setActiveSymbol: (activeSymbol) =>
    set((s) => ({ symbolsChart: { ...s.symbolsChart, activeSymbol } })),

  addSymbolNode: (node) => {
    get().pushUndoSnapshot();
    set((s) => {
      const id = `sym_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
      const full: CrochetSymbolNode = { ...node, id };
      return {
        symbolsChart: {
          ...s.symbolsChart,
          nodes: [...s.symbolsChart.nodes, full],
          selectedNodeId: id,
        },
      };
    });
  },

  updateSymbolNode: (id, partial) =>
    set((s) => ({
      symbolsChart: {
        ...s.symbolsChart,
        nodes: s.symbolsChart.nodes.map((n) => (n.id === id ? { ...n, ...partial } : n)),
      },
    })),

  deleteSymbolNode: (id) => {
    get().pushUndoSnapshot();
    set((s) => ({
      symbolsChart: {
        ...s.symbolsChart,
        nodes: s.symbolsChart.nodes.filter((n) => n.id !== id),
        selectedNodeId: s.symbolsChart.selectedNodeId === id ? null : s.symbolsChart.selectedNodeId,
      },
    }));
  },

  duplicateSymbolNode: (id) => {
    get().pushUndoSnapshot();
    set((s) => {
      const src = s.symbolsChart.nodes.find((n) => n.id === id);
      if (!src) return s;
      const newId = `sym_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
      const copy: CrochetSymbolNode = { ...src, id: newId, x: src.x + 28, y: src.y + 12 };
      return {
        symbolsChart: {
          ...s.symbolsChart,
          nodes: [...s.symbolsChart.nodes, copy],
          selectedNodeId: newId,
        },
      };
    });
  },

  selectSymbolNode: (selectedNodeId) =>
    set((s) => ({ symbolsChart: { ...s.symbolsChart, selectedNodeId } })),

  setChartGuideMode: (guideMode) =>
    set((s) => ({ symbolsChart: { ...s.symbolsChart, guideMode } })),

  toggleChartSnap: () =>
    set((s) => ({
      symbolsChart: { ...s.symbolsChart, snapToGuide: !s.symbolsChart.snapToGuide },
    })),

  generateRadialRing: (round, count, type) =>
    set((s) => {
      const cx = 400;
      const cy = 320;
      const radius = round * 60;
      const newNodes: CrochetSymbolNode[] = [];
      for (let i = 0; i < count; i++) {
        const angleDeg = (360 / count) * i;
        const rad = (angleDeg * Math.PI) / 180;
        newNodes.push({
          id: `ring_${round}_${i}_${Date.now()}`,
          type,
          x: cx + Math.cos(rad) * radius,
          y: cy + Math.sin(rad) * radius,
          rotation: angleDeg + 90,
          color: s.activeColor,
          round,
        });
      }
      return {
        symbolsChart: {
          ...s.symbolsChart,
          nodes: [...s.symbolsChart.nodes, ...newNodes],
        },
      };
    }),

  generateLinearRows: (rows, cols, type) =>
    set((s) => {
      const newNodes: CrochetSymbolNode[] = [];
      const spacingX = Math.min(40, Math.floor(620 / Math.max(1, cols)));
      const spacingY = 44;
      const startX = 400 - ((cols - 1) * spacingX) / 2;
      const startY = 320 + ((rows - 1) * spacingY) / 2;
      for (let r = 0; r < rows; r++) {
        const rowType: CrochetSymbolType = r === 0 ? 'ch' : type;
        for (let c = 0; c < cols; c++) {
          newNodes.push({
            id: `lin_${r}_${c}_${Date.now()}`,
            type: rowType,
            x: startX + c * spacingX,
            y: startY - r * spacingY,
            rotation: 0,
            color: r % 2 === 0 ? '#1E293B' : s.activeColor,
            round: r + 1,
          });
        }
      }
      return {
        symbolsChart: {
          ...s.symbolsChart,
          guideMode: 'grid',
          nodes: newNodes,
          selectedNodeId: null,
        },
      };
    }),

  generateSquareGrannyChart: (rounds) =>
    set((s) => {
      const cx = 400;
      const cy = 320;
      const roundColors = ['#2E1F18', '#7B6955', '#2563EB', '#0F766E', '#B45309'];
      const nodes: CrochetSymbolNode[] = [
        { id: `gs_mr_${Date.now()}`, type: 'mr', x: cx, y: cy, rotation: 0, color: roundColors[0], round: 1 },
      ];
      const maxR = Math.max(1, Math.min(4, rounds));
      for (let r = 1; r <= maxR; r++) {
        const half = r * 62;
        const clustersPerSide = r;
        const col = roundColors[r % roundColors.length];
        for (let i = 0; i < clustersPerSide; i++) {
          const t = clustersPerSide === 1 ? 0 : -half * 0.72 + (i / (clustersPerSide - 1)) * (half * 1.44);
          const pts: [number, number, number][] = [
            [cx + t, cy - half, 0],
            [cx + half, cy + t, 90],
            [cx - t, cy + half, 180],
            [cx - half, cy - t, -90],
          ];
          pts.forEach(([px, py, rot], sideIdx) => {
            nodes.push({
              id: `gs_${r}_${i}_${sideIdx}_${Date.now()}`,
              type: 'dc3cluster',
              x: px,
              y: py,
              rotation: rot,
              color: col,
              round: r,
            });
          });
        }
        // Corner chain-2 spaces
        [
          [cx - half, cy - half, -45],
          [cx + half, cy - half, 45],
          [cx + half, cy + half, 135],
          [cx - half, cy + half, -135],
        ].forEach(([px, py, rot], ci) => {
          nodes.push({
            id: `gs_ch_${r}_${ci}_${Date.now()}`,
            type: 'ch',
            x: px,
            y: py,
            rotation: rot,
            color: col,
            round: r,
          });
        });
      }
      return {
        symbolsChart: {
          ...s.symbolsChart,
          guideMode: 'radial',
          nodes,
          selectedNodeId: null,
        },
      };
    }),

  clearSymbolChart: () =>
    set((s) => ({
      symbolsChart: { ...s.symbolsChart, nodes: [], selectedNodeId: null },
    })),

  loadGrannySymbolPreset: () => set({ symbolsChart: createGrannySymbolChartPreset() }),

  // --- TRACKER ---
  setTrackerSource: (trackerSource) => set({ trackerSource, trackerCurrentRow: 1 }),
  setTrackerCurrentRow: (trackerCurrentRow) => set({ trackerCurrentRow: Math.max(1, trackerCurrentRow) }),
  toggleRowComplete: (row) =>
    set((s) => {
      const has = s.trackerCompletedRows.includes(row);
      return {
        trackerCompletedRows: has
          ? s.trackerCompletedRows.filter((r) => r !== row)
          : [...s.trackerCompletedRows, row],
      };
    }),
  incrementStitch: (delta = 1) =>
    set((s) => ({ trackerStitchCount: Math.max(0, s.trackerStitchCount + delta) })),
  resetStitchCounter: () => set({ trackerStitchCount: 0 }),

  // --- JSON EXPORT / IMPORT ---
  exportProjectJSON: () => {
    const s = get();
    return JSON.stringify(
      {
        version: '1.0',
        projectTitle: s.projectTitle,
        userPalette: s.userPalette,
        pixelGrid: s.pixelGrid,
        granny: s.granny,
        symbolsChart: s.symbolsChart,
      },
      null,
      2
    );
  },

  importProjectJSON: (jsonStr) => {
    const clean = parseAndSanitizeProjectJSON(jsonStr);
    if (!clean) return false;
    set((s) => ({
      projectTitle: clean.projectTitle || s.projectTitle,
      userPalette: clean.userPalette || s.userPalette,
      pixelGrid: clean.pixelGrid || s.pixelGrid,
      granny: clean.granny || s.granny,
      symbolsChart: clean.symbolsChart || s.symbolsChart,
      undoStack: [],
      redoStack: [],
    }));
    return true;
  },
}));
