import { useState } from 'react';
import { Check, Shirt, X } from 'lucide-react';
import { ANIMAL_ORDER, ANIMALS, ITEMS } from '../game/catalog';
import type { AnimalId, CosmeticSlot, EstateSaveState } from '../game/types';
import { ItemSwatch } from './ItemSwatch';

interface WardrobeModalProps {
  state: EstateSaveState;
  initialTarget?: 'player' | AnimalId;
  onClose: () => void;
  onSelectFocus: (target: 'player' | AnimalId) => void;
  onEquipPlayer: (slot: CosmeticSlot, itemId: string | null) => void;
  onEquipAnimal: (animalId: AnimalId, slot: CosmeticSlot, itemId: string | null) => void;
}

const SLOTS: { id: CosmeticSlot; label: string }[] = [
  { id: 'outfit', label: '服裝' },
  { id: 'hat', label: '頭飾' },
  { id: 'accessory', label: '頸飾與配件' },
];

export function WardrobeModal({
  state,
  initialTarget = 'player',
  onClose,
  onSelectFocus,
  onEquipPlayer,
  onEquipAnimal,
}: WardrobeModalProps) {
  const [target, setTarget] = useState<'player' | AnimalId>(initialTarget);
  const [slot, setSlot] = useState<CosmeticSlot>('outfit');

  const unlockedAnimals = ANIMAL_ORDER.filter((id) => state.animals[id].unlocked);

  const handleSwitchTarget = (next: 'player' | AnimalId) => {
    setTarget(next);
    onSelectFocus(next);
  };

  const isPlayer = target === 'player';
  const currentAnimal = isPlayer ? null : state.animals[target];

  // Collect all owned cosmetics matching target & slot
  const ownedIds = isPlayer
    ? state.player.ownedCosmetics
    : Array.from(
        new Set([
          ...(currentAnimal?.ownedCosmetics ?? []),
          // Also allow equipping any animal cosmetic currently in player inventory? No, gifted or crafted owned list!
          // Actually let's also show crafted animal cosmetics currently in bag with a quick wear note if already owned by animal,
          // and show any animal_cosmetic in inventory as "未贈送（請先於對話送出）" so it's crystal clear!
        ])
      );

  const slotItems = ownedIds
    .map((id) => ITEMS[id])
    .filter((item) => item && item.cosmeticSlot === slot);

  const currentEquippedId = isPlayer
    ? slot === 'outfit'
      ? state.player.equipped.outfitId
      : slot === 'hat'
        ? state.player.equipped.hatId
        : state.player.equipped.accessoryId
    : currentAnimal
      ? slot === 'outfit'
        ? currentAnimal.equipped.outfitId
        : slot === 'hat'
          ? currentAnimal.equipped.hatId
          : currentAnimal.equipped.accessoryId
      : null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 p-3 sm:p-5 flex justify-center pointer-events-none">
      {/* Compact bottom drawer so the player can watch the live 3D model change outfits in the center viewport! */}
      <div className="w-full max-w-3xl bg-[#FFF9F4]/95 border border-[#8A6C60]/24 rounded-3xl shadow-2xl overflow-hidden pointer-events-auto">
        <div className="flex items-center justify-between px-5 py-3 bg-[#FAF0E6] border-b border-[#8A6C60]/15">
          <div className="flex items-center gap-2.5">
            <Shirt size={17} className="text-[#C8697E]" />
            <h2 className="font-display text-base font-bold text-[#4A3B36]">
              換裝預覽室
            </h2>
            <span className="text-xs text-[#7C6861] hidden sm:inline">
              · 即時預覽 3D 穿戴造型
            </span>
          </div>
          <button
            onClick={onClose}
            aria-label="關閉換裝預覽室"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[#7C6861] hover:bg-[#8A6C60]/10 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-4 space-y-3">
          {/* Target Selector: Player + Unlocked Animals */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              onClick={() => handleSwitchTarget('player')}
              className={`px-3.5 py-2 min-h-[38px] rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                target === 'player'
                  ? 'bg-[#E08294] text-white'
                  : 'bg-[#F4EAE0] text-[#5C4942] hover:bg-[#ECDDD0]'
              }`}
            >
              莊園主（主角）
            </button>
            {unlockedAnimals.map((id) => (
              <button
                key={id}
                onClick={() => handleSwitchTarget(id)}
                className={`px-3.5 py-2 min-h-[38px] rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  target === id
                    ? 'bg-[#E08294] text-white'
                    : 'bg-[#F4EAE0] text-[#5C4942] hover:bg-[#ECDDD0]'
                }`}
              >
                {ANIMALS[id].name}
              </button>
            ))}
          </div>

          {/* Slot Tabs */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1 p-1 bg-[#F4EAE0] rounded-xl">
              {SLOTS.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setSlot(s.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    slot === s.id
                      ? 'bg-[#FFF9F4] text-[#4A3B36] shadow-xs'
                      : 'text-[#7C6861] hover:text-[#4A3B36]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
            {!(isPlayer && slot === 'outfit') && currentEquippedId && (
              <button
                onClick={() => {
                  if (isPlayer) onEquipPlayer(slot, null);
                  else onEquipAnimal(target, slot, null);
                }}
                className="text-xs text-[#8E6A60] hover:text-[#4A3B36] underline cursor-pointer"
              >
                卸下目前{SLOTS.find((s) => s.id === slot)?.label}
              </button>
            )}
          </div>

          {/* Cosmetics List */}
          {slotItems.length === 0 ? (
            <div className="p-4 rounded-2xl bg-[#FAF4EC] text-xs text-[#7C6861] text-center">
              {isPlayer
                ? '尚未解鎖此部位的主角服飾，可在工作台製作或提升小動物好感度獲得回禮！'
                : `${ANIMALS[target].name} 還沒收到這個部位的飾品服裝；請在工作台製作並透過對話送給牠！`}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-40 overflow-y-auto washi-scroll pr-1">
              {slotItems.map((item) => {
                const equipped = currentEquippedId === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      if (isPlayer) onEquipPlayer(slot, item.id);
                      else onEquipAnimal(target, slot, item.id);
                    }}
                    className={`p-2.5 rounded-2xl border text-left flex items-center gap-2.5 transition-colors cursor-pointer ${
                      equipped
                        ? 'bg-[#FCE8ED] border-[#E08294]'
                        : 'bg-[#FAF4EC] border-[#8A6C60]/14 hover:bg-[#F7DCE2]/45'
                    }`}
                  >
                    <ItemSwatch itemId={item.id} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-[#4A3B36] truncate">
                        {item.name}
                      </div>
                      <div className="text-[11px] text-[#7C6861]">
                        {equipped ? '穿戴中' : '點擊試穿'}
                      </div>
                    </div>
                    {equipped && <Check size={15} className="text-[#D4677E] shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
