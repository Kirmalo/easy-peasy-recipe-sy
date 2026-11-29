// Backup files: everything the app stores, as plain JSON the user owns.
import { sanitizePersisted, type PersistedState } from '../store/persisted';
import { isoDate } from './expiry';

export const BACKUP_APP_ID = 'easy-peasy-recipe-sy';

export interface BackupFile {
  app: typeof BACKUP_APP_ID;
  version: number;
  exportedAt: string;
  data: PersistedState;
}

export function buildBackup(state: PersistedState, now = new Date()): { filename: string; json: string } {
  const file: BackupFile = {
    app: BACKUP_APP_ID,
    version: 1,
    exportedAt: now.toISOString(),
    data: { ...sanitizePersisted(state), syncCode: null }, // the sync code is a secret; never write it to a file
  };
  return { filename: `recipesy-backup-${isoDate(now)}.json`, json: JSON.stringify(file, null, 2) };
}

export type ParsedBackup = { ok: true; data: PersistedState; exportedAt: string | null } | { ok: false; error: string };

export function parseBackup(text: string): ParsedBackup {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return { ok: false, error: "That file isn't a backup (it's not valid JSON)." }; }
  if (!raw || typeof raw !== 'object') return { ok: false, error: "That file isn't a backup." };
  const o = raw as Partial<BackupFile>;
  if (o.app !== BACKUP_APP_ID || !o.data) return { ok: false, error: "That file isn't an Easy Peasy Recipe-sy backup." };
  const data = { ...sanitizePersisted(o.data), syncCode: null };
  return { ok: true, data, exportedAt: typeof o.exportedAt === 'string' ? o.exportedAt : null };
}

/** One-line description of what a backup holds, for the confirm prompt. */
export function describeBackup(d: PersistedState): string {
  const parts = [
    [d.cookbook.length, 'saved recipe'],
    [d.pantry.length, 'pantry item'],
    [Object.keys(d.ratings).length, 'rating'],
    [Object.keys(d.notes).length, 'note'],
    [Object.values(d.mealPlan).flat().length, 'planned meal'],
  ] as const;
  const text = parts.filter(([n]) => n > 0).map(([n, label]) => `${n} ${label}${n === 1 ? '' : 's'}`);
  return text.length ? text.join(', ') : 'no saved data';
}
