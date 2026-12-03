import { useState } from 'react';
import { Hammer, X } from 'lucide-react';
import { CRAFT_RECIPES, ITEMS } from '../game/catalog';
import type { CraftRecipe } from '../game/types';
import { ItemSwatch } from './ItemSwatch';

interface WorkbenchModalProps {
  inventory: Record<string, number>;
  onClose: () => void;
  onCraft: (recipe: CraftRecipe) => void;
}

const TABS: { id: CraftRecipe['category']; label: string }[] = [
  { id: 'outdoor_facility', label: '戶外設施' },
  { id: 'indoor_furniture', label: '室內擺設' },
  { id: 'gift', label: '治癒禮物' },
  { id: 'cosmetic', label: '服裝與飾品' },
];

export function WorkbenchModal({ inventory, onClose, onCraft }: WorkbenchModalProps) {
  const [activeTab, setActiveTab] = useState<CraftRecipe['category']>('outdoor_facility');

  const recipes = CRAFT_RECIPES.filter((r) => r.category === activeTab);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 pointer-events-auto bg-[#4A3B36]/30">
      <div className="w-full max-w-4xl bg-[#FFF9F4] border border-[#8A6C60]/22 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[86vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-[#FAF0E6] border-b border-[#8A6C60]/15">
          <div className="flex items-center gap-2.5">
            <Hammer size={18} className="text-[#C8697E]" />
            <h2 className="font-display text-lg font-bold text-[#4A3B36]">手工工作台</h2>
            <span className="text-xs text-[#7C6861] hidden sm:inline">
              · 使用小動物採集的素材製作設施、家具、禮物與服飾
            </span>
          </div>
          <button
            onClick={onClose}
            aria-label="關閉工作台"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[#7C6861] hover:bg-[#8A6C60]/10 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Category Tabs */}
        <div className="px-5 pt-4 pb-2 flex items-center gap-1.5 overflow-x-auto">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`px-4 py-2 min-h-[38px] rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === t.id
                  ? 'bg-[#E08294] text-white'
                  : 'bg-[#F4EAE0] text-[#6B5852] hover:bg-[#ECDDD0]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Recipes Grid */}
        <div className="p-5 pt-2 overflow-y-auto washi-scroll grid grid-cols-1 md:grid-cols-2 gap-3">
          {recipes.map((recipe) => {
            const result = ITEMS[recipe.resultItemId];
            if (!result) return null;
            const canCraft = recipe.ingredients.every(
              (ing) => (inventory[ing.itemId] ?? 0) >= ing.count
            );
            const ownedCount = inventory[recipe.resultItemId] ?? 0;

            return (
              <div
                key={recipe.id}
                className="p-4 rounded-2xl bg-[#FAF4EC] border border-[#8A6C60]/14 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start gap-3.5">
                  <ItemSwatch
                    itemId={result.id}
                    size={
                      recipe.category === 'outdoor_facility' ||
                      recipe.category === 'indoor_furniture'
                        ? 'xl'
                        : 'lg'
                    }
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-sm font-bold text-[#4A3B36] truncate">
                        {result.name}
                        {recipe.resultCount > 1 ? ` ×${recipe.resultCount}` : ''}
                      </h3>
                      <span className="text-[11px] text-[#7C6861] tabular-nums shrink-0">
                        持有 {ownedCount}
                      </span>
                    </div>
                    <p className="text-xs text-[#7C6861] leading-relaxed mt-1">
                      {result.description}
                    </p>
                  </div>
                </div>

                {/* Ingredients + Craft button */}
                <div className="pt-2 border-t border-[#8A6C60]/10 flex items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
                    {recipe.ingredients.map((ing) => {
                      const have = inventory[ing.itemId] ?? 0;
                      const ok = have >= ing.count;
                      return (
                        <span
                          key={ing.itemId}
                          className={`tabular-nums ${
                            ok ? 'text-[#557046] font-medium' : 'text-[#B55464]'
                          }`}
                        >
                          {ITEMS[ing.itemId]?.name ?? ing.itemId} {have}/{ing.count}
                        </span>
                      );
                    })}
                  </div>
                  <button
                    disabled={!canCraft}
                    onClick={() => onCraft(recipe)}
                    className={`px-3.5 py-2 min-h-[38px] rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      canCraft
                        ? 'bg-[#E08294] hover:bg-[#D17083] text-white cursor-pointer'
                        : 'bg-[#E6DCD3] text-[#9A8982] cursor-not-allowed'
                    }`}
                  >
                    製作
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
