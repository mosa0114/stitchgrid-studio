import Dexie, { Table } from 'dexie';
import {
  CrochetChartState,
  GrannyProjectState,
  Language,
  PixelGridState,
  StudioMode,
  UniversalColor,
} from '../types/studio';
import {
  safeText,
  sanitizeGrannyProject,
  sanitizeHex,
  sanitizePixelGrid,
} from '../utils/validators';

export interface SavedStudioProject {
  id?: number;
  projectKey: string;
  title: string;
  collection?: string; // User collection/tag (bags, blankets, characters, wearables, embroidery, etc.)
  createdAt: number;
  updatedAt: number;
  deletedAt?: number | null; // Soft-delete timestamp (Recycle Bin safety!)
  thumbnailDataUrl?: string;
  userPalette: UniversalColor[];
  pixelGrid: PixelGridState;
  granny: GrannyProjectState;
  symbolsChart: CrochetChartState;
  tracker?: {
    source: 'tapestry' | 'c2c' | 'granny';
    currentRow: number;
    stitchCount: number;
    completedRows: number[];
  };
}

export interface StashYarnRecord {
  id?: number;
  hex: string;
  name: string;
  nameAr?: string;
  brand: string;
  code: string;
  addedAt: number;
}

export interface AppMetaRecord {
  key: string;
  value: string;
}

const CRASH_RECOVERY_LS_KEY = 'stitchgrid_private_crash_recovery_v2';

class StitchGridDatabase extends Dexie {
  projects!: Table<SavedStudioProject, number>;
  yarnStash!: Table<StashYarnRecord, number>;
  meta!: Table<AppMetaRecord, string>;

  constructor() {
    super('StitchGridStudioDB');
    this.version(1).stores({
      projects: '++id, &projectKey, title, updatedAt',
    });
    this.version(2).stores({
      projects: '++id, &projectKey, title, createdAt, updatedAt',
      yarnStash: '++id, &hex, brand, code, addedAt',
      meta: '&key',
    });
    this.version(3).stores({
      projects: '++id, &projectKey, title, createdAt, updatedAt, deletedAt',
      yarnStash: '++id, &hex, brand, code, addedAt',
      meta: '&key',
    });
    this.version(4).stores({
      projects: '++id, &projectKey, title, collection, createdAt, updatedAt, deletedAt',
      yarnStash: '++id, &hex, brand, code, addedAt',
      meta: '&key',
    });
  }
}

export const studioDb = new StitchGridDatabase();

/**
 * Request persistent storage from the browser OS so the user's private IndexedDB
 * is protected from automatic cache eviction on phones & desktops.
 */
export async function requestPersistentPrivateStorage(): Promise<{
  persisted: boolean;
  usageMB: number;
  quotaMB: number;
}> {
  let persisted = false;
  let usageMB = 0;
  let quotaMB = 0;
  try {
    if (typeof navigator !== 'undefined' && navigator.storage) {
      if (navigator.storage.persisted) {
        persisted = await navigator.storage.persisted();
      }
      if (!persisted && navigator.storage.persist) {
        persisted = await navigator.storage.persist();
      }
      if (navigator.storage.estimate) {
        const est = await navigator.storage.estimate();
        usageMB = Number(((est.usage || 0) / (1024 * 1024)).toFixed(2));
        quotaMB = Math.round((est.quota || 0) / (1024 * 1024));
      }
    }
  } catch {
    // ignore in non-browser environments
  }
  return { persisted, usageMB, quotaMB };
}

/**
 * Synchronous crash-recovery mirror in localStorage: runs on pagehide/visibilitychange/beforeunload
 * so ZERO strokes are ever lost even if the user swipes the mobile app closed immediately!
 */
export function writeSyncCrashRecoverySnapshot(
  project: Omit<SavedStudioProject, 'id' | 'createdAt'>
): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const payload = JSON.stringify({
      ...project,
      updatedAt: project.updatedAt || Date.now(),
    });
    // Guard against huge base64 reference tracing images exceeding 4MB localStorage quota
    if (payload.length < 3.5 * 1024 * 1024) {
      localStorage.setItem(CRASH_RECOVERY_LS_KEY, payload);
    }
  } catch {
    // quota full or private browsing — IndexedDB still handles full storage
  }
}

export function readSyncCrashRecoverySnapshot(): SavedStudioProject | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(CRASH_RECOVERY_LS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedStudioProject;
    if (!parsed?.projectKey || !parsed?.pixelGrid) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function buildGridThumbnail(grid: PixelGridState): string | undefined {
  if (typeof document === 'undefined') return undefined;
  try {
    const c = document.createElement('canvas');
    const maxDim = 96;
    const scale = Math.max(2, Math.floor(maxDim / Math.max(grid.width, grid.height)));
    c.width = grid.width * scale;
    c.height = grid.height * scale;
    const ctx = c.getContext('2d');
    if (!ctx) return undefined;

    for (let y = 0; y < grid.height; y++) {
      for (let x = 0; x < grid.width; x++) {
        ctx.fillStyle = grid.cells[y * grid.width + x] || grid.backgroundColor;
        ctx.fillRect(x * scale, y * scale, scale, scale);
      }
    }
    if (grid.settings.showSoftLayer) {
      for (const st of grid.softStrokes) {
        ctx.save();
        ctx.globalAlpha = st.opacity;
        ctx.fillStyle = st.color;
        for (const pt of st.points) {
          ctx.beginPath();
          ctx.arc(pt.x * scale, pt.y * scale, (st.size * scale) / 2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }
    return c.toDataURL('image/png');
  } catch {
    return undefined;
  }
}

export async function saveProjectToDb(
  project: Omit<SavedStudioProject, 'id' | 'createdAt'> & { createdAt?: number }
): Promise<void> {
  const now = project.updatedAt || Date.now();
  // Always keep synchronous crash-recovery mirror fresh first
  writeSyncCrashRecoverySnapshot({ ...project, updatedAt: now });

  try {
    const existing = await studioDb.projects
      .where('projectKey')
      .equals(project.projectKey)
      .first();
    const thumbnailDataUrl = project.thumbnailDataUrl || buildGridThumbnail(project.pixelGrid);

    if (existing?.id !== undefined) {
      await studioDb.projects.update(existing.id, {
        ...project,
        deletedAt: null,
        thumbnailDataUrl,
        createdAt: existing.createdAt || now,
        updatedAt: now,
      });
    } else {
      await studioDb.projects.add({
        ...project,
        deletedAt: null,
        thumbnailDataUrl,
        createdAt: project.createdAt || now,
        updatedAt: now,
      });
    }
    await setAppMeta('lastProjectKey', project.projectKey);
  } catch (err) {
    console.warn('IndexedDB save skipped:', err);
  }
}

export async function listProjectsFromDb(includeTrashed = false): Promise<SavedStudioProject[]> {
  try {
    const all = await studioDb.projects.orderBy('updatedAt').reverse().toArray();
    if (includeTrashed) return all;
    return all.filter((p) => !p.deletedAt);
  } catch {
    return [];
  }
}

export async function listTrashedProjectsFromDb(): Promise<SavedStudioProject[]> {
  try {
    const all = await studioDb.projects.orderBy('updatedAt').reverse().toArray();
    return all.filter((p) => Boolean(p.deletedAt));
  } catch {
    return [];
  }
}

export async function loadProjectFromDb(
  projectKey: string
): Promise<SavedStudioProject | undefined> {
  try {
    const p = await studioDb.projects.where('projectKey').equals(projectKey).first();
    if (p) await setAppMeta('lastProjectKey', projectKey);
    return p;
  } catch {
    return undefined;
  }
}

/**
 * Safe Soft-Delete: moves project into Recycle Bin so accidental taps NEVER destroy user work!
 */
export async function softDeleteProjectInDb(projectKey: string): Promise<void> {
  try {
    const existing = await studioDb.projects.where('projectKey').equals(projectKey).first();
    if (existing?.id !== undefined) {
      await studioDb.projects.update(existing.id, { deletedAt: Date.now() });
    }
  } catch {
    // ignore
  }
}

export async function restoreProjectFromTrashInDb(projectKey: string): Promise<void> {
  try {
    const existing = await studioDb.projects.where('projectKey').equals(projectKey).first();
    if (existing?.id !== undefined) {
      await studioDb.projects.update(existing.id, { deletedAt: null, updatedAt: Date.now() });
    }
  } catch {
    // ignore
  }
}

export async function permanentlyDeleteProjectFromDb(projectKey: string): Promise<void> {
  try {
    await studioDb.projects.where('projectKey').equals(projectKey).delete();
  } catch {
    // ignore
  }
}

export async function listYarnStashFromDb(): Promise<StashYarnRecord[]> {
  try {
    return await studioDb.yarnStash.orderBy('addedAt').reverse().toArray();
  } catch {
    return [];
  }
}

export async function addYarnToStashInDb(yarn: Omit<StashYarnRecord, 'id' | 'addedAt'>): Promise<void> {
  try {
    const cleanHex = sanitizeHex(yarn.hex);
    const existing = await studioDb.yarnStash.where('hex').equals(cleanHex).first();
    if (!existing) {
      await studioDb.yarnStash.add({
        ...yarn,
        hex: cleanHex,
        addedAt: Date.now(),
      });
    }
  } catch {
    // ignore
  }
}

export async function removeYarnFromStashInDb(hex: string): Promise<void> {
  try {
    await studioDb.yarnStash.where('hex').equals(sanitizeHex(hex)).delete();
  } catch {
    // ignore
  }
}

export async function setAppMeta(key: string, value: string): Promise<void> {
  try {
    await studioDb.meta.put({ key, value });
  } catch {
    // ignore
  }
}

export async function getAppMeta(key: string): Promise<string | undefined> {
  try {
    const row = await studioDb.meta.get(key);
    return row?.value;
  } catch {
    return undefined;
  }
}

export async function saveAppPrefsToDb(prefs: { lang?: Language; mode?: StudioMode }): Promise<void> {
  if (prefs.lang) await setAppMeta('lang', prefs.lang);
  if (prefs.mode) await setAppMeta('mode', prefs.mode);
}

export async function exportFullDatabaseJSON(): Promise<string> {
  const projects = await listProjectsFromDb(false);
  const yarnStash = await studioDb.yarnStash.toArray().catch(() => []);
  const meta = await studioDb.meta.toArray().catch(() => []);
  return JSON.stringify(
    {
      schema: 'StitchGridStudioDB',
      version: 3,
      exportedAt: new Date().toISOString(),
      projects,
      yarnStash,
      meta,
    },
    null,
    2
  );
}

export async function importFullDatabaseJSON(jsonStr: string): Promise<number> {
  if (typeof jsonStr !== 'string' || jsonStr.length > 25 * 1024 * 1024) return 0;
  try {
    const parsed = JSON.parse(jsonStr, (k, v) =>
      k === '__proto__' || k === 'constructor' || k === 'prototype' ? undefined : v
    );
    const list: SavedStudioProject[] = Array.isArray(parsed?.projects) ? parsed.projects.slice(0, 200) : [];
    let importedCount = 0;
    for (const p of list) {
      const cleanGrid = sanitizePixelGrid(p?.pixelGrid);
      const cleanGranny = sanitizeGrannyProject(p?.granny);
      if (!p?.projectKey || !cleanGrid) continue;
      await saveProjectToDb({
        projectKey: safeText(p.projectKey, 80, `imp_${Date.now()}_${importedCount}`),
        title: safeText(p.title, 100, 'مشروع مستورد'),
        createdAt: Number.isFinite(p.createdAt) ? p.createdAt : Date.now(),
        updatedAt: Number.isFinite(p.updatedAt) ? p.updatedAt : Date.now(),
        deletedAt: null,
        thumbnailDataUrl:
          typeof p.thumbnailDataUrl === 'string' && p.thumbnailDataUrl.startsWith('data:image/png;base64,')
            ? p.thumbnailDataUrl
            : undefined,
        userPalette: Array.isArray(p.userPalette) ? p.userPalette.slice(0, 128) : [],
        pixelGrid: cleanGrid,
        granny: cleanGranny || p.granny,
        symbolsChart: p.symbolsChart,
        tracker: p.tracker,
      });
      importedCount++;
    }
    if (Array.isArray(parsed?.yarnStash)) {
      for (const y of parsed.yarnStash.slice(0, 500)) {
        if (y?.hex) {
          const cleanHex = sanitizeHex(y.hex);
          await studioDb.yarnStash
            .where('hex')
            .equals(cleanHex)
            .first()
            .then((ex) => {
              if (!ex) {
                return studioDb.yarnStash.add({
                  hex: cleanHex,
                  name: safeText(y.name, 80, cleanHex),
                  nameAr: safeText(y.nameAr, 80) || undefined,
                  brand: safeText(y.brand, 60, 'Custom'),
                  code: safeText(y.code, 30, cleanHex.slice(1)),
                  addedAt: Number.isFinite(y.addedAt) ? y.addedAt : Date.now(),
                });
              }
            })
            .catch(() => {});
        }
      }
    }
    return importedCount;
  } catch {
    return 0;
  }
}
