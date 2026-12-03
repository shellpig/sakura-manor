import { Hammer, RotateCw, Trash2, X } from 'lucide-react';
import { ITEMS } from '../game/catalog';
import type { BuildModeConfig } from '../game/three/EstateEngine';
import type { MapId } from '../game/types';
import { ItemSwatch } from './ItemSwatch';

interface BuildBarProps {
  activeMap: MapId;
  inventory: Record<string, number>;
  config: BuildModeConfig;
  onChangeConfig: (next: BuildModeConfig) => void;
  onOpenWorkbench: () => void;
}

export function BuildBar({
  activeMap,
  inventory,
  config,
  onChangeConfig,
  onOpenWorkbench,
}: BuildBarProps) {
  const neededCategory =
    activeMap === 'outdoor' ? 'outdoor_facility' : 'indoor_furniture';

  const placeables = Object.entries(inventory)
    .filter(([id, count]) => count > 0 && ITEMS[id]?.category === neededCategory)
    .map(([id, count]) => ({ item: ITEMS[id], count }));

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 w-[min(94vw,760px)] bg-[#FFF9F4]/95 border border-[#8A6C60]/24 rounded-3xl shadow-xl p-3.5 pointer-events-auto">
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#8A6C60]/12">
        <div className="flex items-center gap-2 min-w-0">
          <Hammer size={16} className="text-[#C8697E] shrink-0" />
          <span className="font-display text-sm font-bold text-[#4A3B36] truncate">
            {activeMap === 'outdoor' ? '戶外建造擺設模式' : '莊園大宅裝潢模式'}
          </span>
          <span className="text-xs text-[#7C6861] hidden sm:inline truncate">
            ·{' '}
            {config.mode === 'remove'
              ? '點擊場上物件收回包包'
              : config.mode === 'rotate'
                ? '點擊已擺放的物件順時針旋轉 90°'
                : config.selectedItemId
                  ? '左鍵放置 · 右鍵或按 R 原地旋轉 90°'
                  : '點擊場上擺設直接旋轉，或選下方物件放置'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() =>
              onChangeConfig({
                ...config,
                mode: config.mode === 'rotate' ? 'place' : 'rotate',
              })
            }
            className={`px-3 py-1.5 min-h-[36px] rounded-xl text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              config.mode === 'rotate'
                ? 'bg-[#E08294] text-white'
                : 'bg-[#F4EAE0] text-[#5C4942] hover:bg-[#EADBD0]'
            }`}
          >
            <RotateCw size={13} />
            {config.mode === 'rotate' ? '旋轉模式中' : '旋轉物件'}
          </button>

          <button
            onClick={() =>
              onChangeConfig({
                ...config,
                mode: config.mode === 'remove' ? 'place' : 'remove',
              })
            }
            className={`px-3 py-1.5 min-h-[36px] rounded-xl text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              config.mode === 'remove'
                ? 'bg-[#C95C6D] text-white'
                : 'bg-[#F4EAE0] text-[#5C4942] hover:bg-[#EADBD0]'
            }`}
          >
            <Trash2 size={13} />
            {config.mode === 'remove' ? '收回模式中' : '收回物件'}
          </button>

          {config.mode === 'place' && config.selectedItemId && (
            <button
              onClick={() =>
                onChangeConfig({
                  ...config,
                  rotation: (config.rotation + 1) % 4,
                })
              }
              title="放置中可直接按右鍵或鍵盤 R 旋轉"
              className="px-3 py-1.5 min-h-[36px] rounded-xl bg-[#F4EAE0] hover:bg-[#EADBD0] text-[#5C4942] text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCw size={13} /> 旋轉 (R/右鍵)
            </button>
          )}

          <button
            onClick={() =>
              onChangeConfig({
                ...config,
                active: false,
                selectedItemId: null,
              })
            }
            className="px-3 py-1.5 min-h-[36px] rounded-xl bg-[#4A3B36] hover:bg-[#3A2E2A] text-white text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <X size={13} /> 完成
          </button>
        </div>
      </div>

      {config.mode === 'place' && (
        <div className="pt-2.5">
          {placeables.length === 0 ? (
            <div className="flex items-center justify-between gap-3 px-2 py-1.5">
              <span className="text-xs text-[#7C6861]">
                包包裡還沒有可擺放的{activeMap === 'outdoor' ? '戶外設施' : '室內家具'}。
              </span>
              <button
                onClick={onOpenWorkbench}
                className="px-3.5 py-1.5 rounded-xl bg-[#E08294] hover:bg-[#D17083] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                前往工作台製作
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {placeables.map(({ item, count }) => {
                const selected = config.selectedItemId === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() =>
                      onChangeConfig({
                        ...config,
                        mode: 'place',
                        selectedItemId: item.id,
                      })
                    }
                    className={`p-2 pr-3 rounded-2xl border flex items-center gap-2 shrink-0 transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#FCE8ED] border-[#E08294]'
                        : 'bg-[#FAF4EC] border-[#8A6C60]/16 hover:bg-[#F7DCE2]/45'
                    }`}
                  >
                    <ItemSwatch itemId={item.id} size="md" />
                    <div className="text-left">
                      <div className="text-xs font-bold text-[#4A3B36] whitespace-nowrap">
                        {item.name}
                      </div>
                      <div className="text-[11px] text-[#7C6861] tabular-nums">
                        剩餘 {count}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
