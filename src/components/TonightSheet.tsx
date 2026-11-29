import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { X, Flame, Clock } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../store/appStore';
import { useRecipes } from '../context/recipes';
import { useDialog } from '../hooks/useDialog';
import { pickTonight } from '../lib/tonight';
import { THEMES } from '../data/themes';

interface TonightSheetProps {
  onClose: () => void;
  onCook: (id: number) => void;
  openDetail: (id: number) => void;
}

/** Three no-thinking dinner picks: favourites first, weighted to what's about to go off. */
export function TonightSheet({ onClose, onCook, openDetail }: TonightSheetProps) {
  const dialogProps = useDialog(onClose, "Tonight's picks");
  const { all } = useRecipes();
  const { pantry, pantryExpiry, ratings, cookbook, cooked } = useAppStore(useShallow((s) => ({
    pantry: s.pantry, pantryExpiry: s.pantryExpiry, ratings: s.ratings, cookbook: s.cookbook, cooked: s.cooked,
  })));
  const picks = useMemo(
    () => pickTonight({ catalog: all, pantry, pantryExpiry, ratings, cookbook, cooked }),
    [all, pantry, pantryExpiry, ratings, cookbook, cooked],
  );

  return (
    <div {...dialogProps} className="fixed inset-0 z-50 flex flex-col justify-end outline-none">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <motion.div
        className="relative max-w-[480px] w-full mx-auto bg-[var(--bg-page)] rounded-t-[32px] flex flex-col"
        style={{ maxHeight: '85vh' }}
        initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
        transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
      >
        <div className="flex items-start justify-between px-6 pt-6 pb-4">
          <div>
            <h2 className="font-display font-semibold text-[var(--text-primary)] text-[24px] leading-tight">Tonight's picks</h2>
            <p className="font-body text-[13px] text-[var(--text-tertiary)] mt-0.5">No scrolling — just pick one and cook.</p>
          </div>
          <button onClick={onClose} aria-label="Close tonight's picks" className="w-9 h-9 rounded-full bg-[var(--surface-muted)] flex items-center justify-center active:scale-90 transition-transform">
            <X size={16} strokeWidth={2.5} className="text-[var(--text-primary)]" />
          </button>
        </div>

        <ol className="overflow-y-auto no-scrollbar px-6 pb-8 space-y-3">
          {picks.map(({ recipe, reasons }) => {
            const theme = THEMES[recipe.theme] ?? THEMES.tomato;
            return (
              <li key={recipe.id} className="bg-white rounded-2xl p-4" style={{ boxShadow: '0 4px 16px -4px rgba(var(--ink-warm-rgb),0.12)' }}>
                <button onClick={() => { onClose(); openDetail(recipe.id); }} className="w-full text-left flex items-start gap-3">
                  <span className="w-12 h-12 rounded-xl flex items-center justify-center text-[26px] flex-shrink-0" style={{ background: theme.soft }} aria-hidden="true">
                    {recipe.emoji}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block font-display font-semibold text-[18px] leading-snug text-[var(--text-primary)]">{recipe.name}</span>
                    <span className="flex items-center gap-1 font-body text-[12px] text-[var(--text-tertiary)] mt-0.5">
                      <Clock size={11} strokeWidth={2.5} aria-hidden="true" /> {recipe.cookTime} min
                    </span>
                  </span>
                </button>
                {reasons.length > 0 && (
                  <ul className="flex flex-wrap gap-1.5 mt-3">
                    {reasons.map((reason) => (
                      <li key={reason} className="px-2.5 py-1 rounded-full font-body text-[12px] font-semibold" style={{ background: theme.soft, color: theme.dark }}>
                        {reason}
                      </li>
                    ))}
                  </ul>
                )}
                <button
                  onClick={() => { onClose(); onCook(recipe.id); }}
                  className="mt-3 w-full py-2.5 rounded-xl font-body font-bold text-[14px] text-white flex items-center justify-center gap-2 active:scale-95 transition-transform"
                  style={{ background: 'var(--brand-500)' }}
                >
                  <Flame size={15} strokeWidth={2.6} aria-hidden="true" /> Cook this
                </button>
              </li>
            );
          })}
        </ol>
      </motion.div>
    </div>
  );
}
