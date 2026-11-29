import { describe, it, expect } from 'vitest';
import { pickTonight } from '../tonight';
import type { Recipe } from '../../types';

const r = (id: number, ingredients: string[], cookTime = 20): Recipe => ({
  id, name: `R${id}`, emoji: '🍽️', theme: 'tomato', description: '', ingredients, amounts: ingredients.map(() => ''),
  cookTime, difficulty: 'easy', mealType: 'dinner', dietary: [], servings: 2, steps: ['x'],
});
const today = new Date(2026, 10, 29);

describe('pickTonight', () => {
  const catalog = [
    r(1, ['spinach', 'egg']),              // uses expiring spinach
    r(2, ['beef', 'potato'], 90),          // loved, but slow and nothing in pantry
    r(3, ['egg', 'bread']),                // cooked last night
    r(4, ['rice', 'egg']),
    r(5, ['lobster', 'caviar'], 60),
  ];
  const base = { catalog, pantry: ['eggs', 'spinach', 'rice', 'bread'], pantryExpiry: { spinach: '2026-11-30' }, today };

  it('puts the recipe that rescues expiring food first, with a reason', () => {
    const picks = pickTonight({ ...base, ratings: {}, cookbook: [1, 2, 3, 4], cooked: [] });
    expect(picks[0].recipe.id).toBe(1);
    expect(picks[0].reasons[0]).toBe('Uses your spinach before it goes off');
  });
  it('avoids what you just cooked', () => {
    const picks = pickTonight({ ...base, ratings: { 3: 3 }, cookbook: [1, 3, 4], cooked: [3] });
    expect(picks.map((p) => p.recipe.id)).not.toContain(3);
  });
  it('tops up from the catalogue when you have few favourites', () => {
    const picks = pickTonight({ ...base, ratings: {}, cookbook: [], cooked: [] });
    expect(picks).toHaveLength(3);
    expect(picks[0].recipe.id).toBe(1);
    expect(picks.map((p) => p.recipe.id)).not.toContain(5);
  });
  it('lets a recipe that rescues expiring food beat a weaker favourite', () => {
    const picks = pickTonight({ ...base, ratings: {}, cookbook: [4], cooked: [] });
    expect(picks[0].recipe.id).toBe(1); // not in the cookbook, but uses the spinach
  });
  it('mixes a rescue with a favourite instead of three similar picks', () => {
    const catalog2 = [r(10, ['spinach', 'rice']), r(11, ['spinach', 'egg']), r(12, ['spinach', 'bread']), r(13, ['pasta', 'egg'])];
    const picks = pickTonight({ catalog: catalog2, pantry: ['spinach', 'rice', 'eggs', 'bread', 'pasta'], pantryExpiry: { spinach: '2026-11-30' },
      ratings: { 13: 3 }, cookbook: [13], cooked: [], today });
    expect(picks.map((p) => p.recipe.id)).toContain(13);
    expect(picks[0].reasons[0]).toMatch(/spinach/);
  });
});
