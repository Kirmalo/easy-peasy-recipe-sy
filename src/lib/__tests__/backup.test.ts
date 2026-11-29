import { describe, it, expect } from 'vitest';
import { buildBackup, parseBackup, describeBackup } from '../backup';
import { sanitizePersisted } from '../../store/persisted';

const state = sanitizePersisted({
  pantry: ['eggs', 'rice'], cookbook: [1, 2], ratings: { 1: 3 }, notes: { 2: 'less salt' },
  syncCode: 'ABCD-EFGH-JKMN', mealPlan: { mon: [1] },
});

describe('backup', () => {
  it('round-trips and never includes the sync code', () => {
    const { filename, json } = buildBackup(state, new Date(2026, 10, 29));
    expect(filename).toBe('recipesy-backup-2026-11-29.json');
    expect(json).not.toContain('ABCD-EFGH-JKMN');
    const parsed = parseBackup(json);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.data.cookbook).toEqual([1, 2]);
      expect(parsed.data.notes).toEqual({ 2: 'less salt' });
      expect(parsed.data.syncCode).toBeNull();
    }
  });
  it('rejects files that are not backups', () => {
    expect(parseBackup('not json').ok).toBe(false);
    expect(parseBackup('{"hello":1}').ok).toBe(false);
    expect(parseBackup(JSON.stringify({ app: 'other', data: {} })).ok).toBe(false);
  });
  it('sanitises tampered data', () => {
    const parsed = parseBackup(JSON.stringify({ app: 'easy-peasy-recipe-sy', data: { cookbook: ['x', 5], ratings: { 1: 99 } } }));
    expect(parsed.ok && parsed.data.cookbook).toEqual([5]);
    expect(parsed.ok && parsed.data.ratings).toEqual({});
  });
  it('describes contents', () => {
    expect(describeBackup(state)).toBe('2 saved recipes, 2 pantry items, 1 rating, 1 note, 1 planned meal');
    expect(describeBackup(sanitizePersisted({}))).toBe('no saved data');
  });
});
