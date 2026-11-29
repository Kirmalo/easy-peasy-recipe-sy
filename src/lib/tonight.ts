// "Tonight, no thinking": three picks from what you like and what's about to go off.
import type { Recipe } from '../types';
import { computeMatch, ingMatches } from './matching';
import { soonToExpire } from './expiry';

export interface TonightInput {
  catalog: Recipe[];
  pantry: string[];
  pantryExpiry: Record<string, string>;
  ratings: Record<number, 1 | 2 | 3>;
  cookbook: number[];
  /** Most recent first. */
  cooked: number[];
  today?: Date;
}

export interface TonightPick {
  recipe: Recipe;
  reasons: string[];
  score: number;
}

const RATING_BONUS = { 1: -1, 2: 1.5, 3: 3 } as const;

export function pickTonight(input: TonightInput, count = 3): TonightPick[] {
  const { catalog, pantry, pantryExpiry, ratings, cookbook, cooked, today = new Date() } = input;
  const expiring = soonToExpire(pantry, pantryExpiry, 3, today);
  const favourites = new Set([...cookbook, ...Object.keys(ratings).map(Number), ...cooked]);
  const recent = new Set(cooked.slice(0, 3));

  const score = (r: Recipe): TonightPick => {
    const reasons: string[] = [];
    let s = 0;
    const m = computeMatch(r, pantry);
    s += m.score * 4;
    if (pantry.length && m.missing.length === 0) reasons.push('You have everything');
    else if (pantry.length && m.missing.length <= 2) reasons.push(`Missing ${m.missing.length}: ${m.missing.join(', ')}`);

    const uses = expiring.filter((p) => r.ingredients.some((i) => ingMatches(i, p)));
    if (uses.length) {
      s += 5 * uses.length; // rescuing food is the point of this mode
      reasons.unshift(`Uses your ${uses.slice(0, 2).join(' & ')} before it goes off`);
    }
    const rating = ratings[r.id];
    if (rating) {
      s += RATING_BONUS[rating];
      if (rating === 3) reasons.push('You loved it');
    } else if (cookbook.includes(r.id)) {
      s += 1;
      reasons.push('From your cookbook');
    }
    if (r.cookTime <= 30) { s += 1; reasons.push(`Ready in ${r.cookTime} min`); }
    return { recipe: r, reasons: reasons.slice(0, 3), score: s };
  };

  // Prefer your own recipes; top up from the whole catalogue if you don't have enough yet.
  // Candidates: your favourites, plus anything that rescues soon-to-expire food.
  // Skip the last few things you cooked; they come back only if nothing else fits.
  const rescues = (r: Recipe) => expiring.some((p) => r.ingredients.some((i) => ingMatches(i, p)));
  const own = catalog.filter((r) => (favourites.has(r.id) || rescues(r)) && !recent.has(r.id)).map(score);
  const ranked = own.filter((p) => p.score > 0).sort((a, b) => b.score - a.score);
  // A real choice, not three variations: the best rescue, your best favourite, then the best of the rest.
  const bestRescue = ranked.find((p) => rescues(p.recipe));
  const bestFavourite = ranked.find((p) => favourites.has(p.recipe.id) && p !== bestRescue);
  const picks = [...new Set([bestRescue, bestFavourite, ...ranked].filter((p): p is TonightPick => !!p))].slice(0, count);
  if (picks.length < count) {
    const taken = new Set(picks.map((p) => p.recipe.id));
    const extra = catalog
      .filter((r) => !taken.has(r.id) && !recent.has(r.id))
      .map(score)
      .sort((a, b) => b.score - a.score || a.recipe.cookTime - b.recipe.cookTime)
      .slice(0, count - picks.length);
    picks.push(...extra);
  }
  if (picks.length < count) {
    const taken = new Set(picks.map((p) => p.recipe.id));
    picks.push(...catalog.filter((r) => recent.has(r.id) && !taken.has(r.id)).map(score).slice(0, count - picks.length));
  }
  return picks;
}
