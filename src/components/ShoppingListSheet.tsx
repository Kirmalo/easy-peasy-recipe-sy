import { useState } from 'react';
import { motion } from 'framer-motion';
import { X, ShoppingCart, Plus, Check, Trash2 } from 'lucide-react';
import { useRecipeList } from '../context/recipes';
import { computeMatch, ingMatches, isStaple } from '../lib/matching';
import { amazonItemUrl, AFFILIATE_REL } from '../lib/affiliate';
import { AffiliateDisclosure } from './AffiliateDisclosure';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../store/appStore';
import { useDialog } from '../hooks/useDialog';

interface ShoppingListSheetProps {
  onClose: () => void;
}

interface ListItem {
  name: string;
  /** Recipes that need it; empty for items added by hand. */
  forRecipes: string[];
  manual: boolean;
}

export function ShoppingListSheet({ onClose }: ShoppingListSheetProps) {
  const dialogProps = useDialog(onClose, 'Shopping list');
  const {
    cookbook, making, pantry, mealPlan, shoppingExtras, shoppingChecked, shoppingSources,
    addToShopping, removeFromShopping, toggleChecked, moveCheckedToPantry,
  } = useAppStore(useShallow((s) => ({
    cookbook: s.cookbook, making: s.making, pantry: s.pantry, mealPlan: s.mealPlan,
    shoppingExtras: s.shoppingExtras, shoppingChecked: s.shoppingChecked, shoppingSources: s.shoppingSources,
    addToShopping: s.addToShopping, removeFromShopping: s.removeFromShopping,
    toggleChecked: s.toggleChecked, moveCheckedToPantry: s.moveCheckedToPantry,
  })));
  const [copied, setCopied] = useState(false);
  const [draft, setDraft] = useState('');

  // Saved, queued and planned recipes all feed the list.
  const allIds = [...new Set([...cookbook, ...making, ...Object.values(mealPlan).flat()])];
  const recipes = useRecipeList(allIds);

  // Missing ingredients across recipes, deduped, with the recipes that need each one.
  // Staples are listed separately as a reminder rather than as items to buy.
  const byName = new Map<string, ListItem>();
  const staples = new Set<string>();
  recipes.forEach((recipe) => {
    computeMatch(recipe, pantry).missing.forEach((ing) => {
      if (isStaple(ing)) { staples.add(ing); return; }
      const item = byName.get(ing) ?? { name: ing, forRecipes: [], manual: false };
      item.forRecipes.push(recipe.name);
      byName.set(ing, item);
    });
  });
  // Hand-added items, unless the pantry already has them.
  shoppingExtras.forEach((ing) => {
    if (pantry.some((p) => ingMatches(ing, p))) return;
    const existing = byName.get(ing);
    const source = shoppingSources[ing];
    if (existing) {
      existing.manual = true;
      if (source && !existing.forRecipes.includes(source)) existing.forRecipes.push(source);
    } else byName.set(ing, { name: ing, forRecipes: source ? [source] : [], manual: true });
  });

  const checked = new Set(shoppingChecked);
  const items = [...byName.values()].sort((a, b) =>
    Number(checked.has(a.name)) - Number(checked.has(b.name)) || a.name.localeCompare(b.name),
  );
  const toBuy = items.filter((i) => !checked.has(i.name));
  const gotCount = items.length - toBuy.length;

  const addDraft = () => {
    const parts = draft.split(',').map((x) => x.trim()).filter(Boolean);
    if (parts.length) addToShopping(parts);
    setDraft('');
  };

  const handleShare = async () => {
    const text = `Shopping list:\n${toBuy.map((i) => `• ${i.name}`).join('\n')}`;
    if (navigator.share) {
      await navigator.share({ title: 'Shopping List', text }).catch(() => undefined);
    } else {
      await navigator.clipboard?.writeText(text).catch(() => undefined);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const subtitle = items.length === 0
    ? recipes.length === 0 ? 'Nothing on your list yet' : `${recipes.length} recipe${recipes.length !== 1 ? 's' : ''} — fully stocked!`
    : `${toBuy.length} to buy${gotCount ? ` · ${gotCount} in the basket` : ''}`;

  return (
    <div {...dialogProps} className="fixed inset-0 z-50 flex flex-col justify-end outline-none">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <motion.div
        className="relative max-w-[480px] w-full mx-auto bg-[var(--bg-page)] rounded-t-[32px] flex flex-col"
        style={{ maxHeight: '85vh' }}
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
      >
        {/* Header */}
        <div className="flex items-start justify-between px-6 pt-6 pb-3 flex-shrink-0">
          <div>
            <h2 className="font-display font-semibold text-[var(--text-primary)] text-[24px] leading-tight">
              Shopping List
            </h2>
            <p className="font-body text-[var(--text-tertiary)] text-[13px] mt-0.5" aria-live="polite">{subtitle}</p>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            {toBuy.length > 0 && (
              <button
                onClick={handleShare}
                className="px-4 py-2 rounded-full font-body text-[13px] font-semibold active:scale-95 transition-all"
                style={{
                  background: copied ? 'var(--success-100)' : 'var(--surface-cream)',
                  color: copied ? 'var(--success-700)' : 'var(--text-primary)',
                }}
              >
                {copied ? 'Copied!' : typeof navigator.share === 'function' ? 'Share' : 'Copy'}
              </button>
            )}
            <button
              onClick={onClose}
              aria-label="Close shopping list"
              className="w-9 h-9 rounded-full bg-[var(--surface-muted)] flex items-center justify-center active:scale-90 transition-transform"
            >
              <X size={16} strokeWidth={2.5} className="text-[var(--text-primary)]" />
            </button>
          </div>
        </div>

        {/* Add an item by hand */}
        <form
          className="px-6 pb-3 flex-shrink-0"
          onSubmit={(e) => { e.preventDefault(); addDraft(); }}
        >
          <div className="relative">
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Add an item (e.g. milk, bread)"
              aria-label="Add an item to the shopping list"
              className="w-full px-4 py-3 pr-12 rounded-2xl font-body text-[15px] bg-white border-2 border-[var(--border-default)] focus:border-[var(--brand-500)] focus:outline-none placeholder:text-[var(--text-placeholder)] text-[var(--text-primary)]"
            />
            <button
              type="submit"
              aria-label="Add item"
              disabled={!draft.trim()}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-xl bg-[var(--surface-dark)] flex items-center justify-center active:scale-90 transition-transform disabled:opacity-40"
            >
              <Plus size={18} strokeWidth={2.8} className="text-white" />
            </button>
          </div>
        </form>

        {/* Body */}
        <div className="overflow-y-auto no-scrollbar px-6 pb-4 flex-1">
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              {recipes.length === 0 ? (
                <>
                  <ShoppingCart size={56} strokeWidth={1.2} className="text-[var(--border-default)] mb-4" />
                  <p className="font-body text-[var(--text-secondary)] text-[15px] leading-relaxed">
                    Save or plan recipes and we'll list what you're missing. You can also add items above.
                  </p>
                </>
              ) : (
                <>
                  <div className="text-6xl mb-4">🎉</div>
                  <h3 className="font-display font-semibold text-[var(--text-primary)] text-[22px] mb-2">You're all set!</h3>
                  <p className="font-body text-[var(--text-secondary)] text-[15px]">Your pantry covers everything you've saved and planned.</p>
                </>
              )}
            </div>
          ) : (
            <>
              <ul className="bg-white rounded-2xl overflow-hidden" style={{ boxShadow: '0 4px 16px -4px rgba(var(--ink-warm-rgb),0.10)' }}>
                {items.map((item, i) => {
                  const done = checked.has(item.name);
                  return (
                    <li
                      key={item.name}
                      className="flex items-center gap-3 px-4 py-3"
                      style={{ borderTop: i > 0 ? '1px solid var(--border-subtle)' : 'none' }}
                    >
                      <button
                        role="checkbox"
                        aria-checked={done}
                        aria-label={`${item.name}${done ? ' (in basket)' : ''}`}
                        onClick={() => toggleChecked(item.name)}
                        className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 transition-colors"
                        style={{ background: done ? 'var(--success-500)' : 'white', border: done ? 'none' : '2px solid var(--border-default)' }}
                      >
                        {done && <Check size={15} strokeWidth={3.5} className="text-white" />}
                      </button>
                      <div className="flex-1 min-w-0" onClick={() => toggleChecked(item.name)}>
                        <p
                          className="font-body text-[15px] capitalize font-medium"
                          style={{ color: done ? 'var(--text-tertiary)' : 'var(--text-primary)', textDecoration: done ? 'line-through' : 'none' }}
                        >
                          {item.name}
                        </p>
                        <p className="font-body text-[11px] text-[var(--text-tertiary)] truncate">
                          {item.forRecipes.length ? `For ${item.forRecipes.join(' · ')}` : 'Added by you'}
                        </p>
                      </div>
                      {item.manual ? (
                        <button
                          onClick={() => removeFromShopping(item.name)}
                          aria-label={`Remove ${item.name}`}
                          className="w-8 h-8 rounded-full bg-[var(--surface-muted)] flex items-center justify-center active:scale-90 transition-transform flex-shrink-0"
                        >
                          <Trash2 size={13} strokeWidth={2.5} className="text-[var(--text-secondary)]" />
                        </button>
                      ) : !done && (
                        <a
                          href={amazonItemUrl(item.name)}
                          target="_blank"
                          rel={AFFILIATE_REL}
                          aria-label={`Buy ${item.name} on Amazon (opens in a new tab)`}
                          className="flex-shrink-0 px-3 py-1.5 rounded-full font-body text-[12px] font-bold active:scale-95 transition-transform"
                          style={{ background: '#FF9900', color: 'white' }}
                        >
                          Buy →
                        </a>
                      )}
                    </li>
                  );
                })}
              </ul>
              {staples.size > 0 && (
                <p className="font-body text-[12px] text-[var(--text-tertiary)] mt-3 px-1">
                  <span className="font-semibold text-[var(--text-secondary)]">Check you have: </span>
                  {[...staples].sort().join(', ')}
                </p>
              )}
              <AffiliateDisclosure className="pt-3 px-1" />
            </>
          )}
        </div>

        {/* Footer: bought items go straight into the pantry */}
        {gotCount > 0 && (
          <div className="px-6 pt-2 pb-7 flex-shrink-0 border-t border-[var(--border-default)]">
            <button
              onClick={moveCheckedToPantry}
              className="w-full py-3.5 rounded-2xl bg-[var(--success-500)] text-white font-body font-bold text-[15px] active:scale-95 transition-transform flex items-center justify-center gap-2"
            >
              <Check size={17} strokeWidth={3} aria-hidden="true" />
              Got them — add {gotCount} to pantry
            </button>
          </div>
        )}
      </motion.div>
    </div>
  );
}
