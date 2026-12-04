import { Check, Hammer, RotateCcw, RotateCw, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { ITEMS, PRESET_FURNITURE_LIST } from '../game/catalog';
import type { BuildModeConfig } from '../game/three/EstateEngine';
import { getFloorLabel } from '../game/three/manorInterior';
import type { MapId } from '../game/types';
import { ItemSwatch } from './ItemSwatch';

interface BuildBarProps {
  activeMap: MapId;
  inventory: Record<string, number>;
  hiddenPresetIds: string[];
  config: BuildModeConfig;
  onChangeConfig: (next: BuildModeConfig) => void;
  onRestorePresets: (presetIds: string[]) => void;
  onOpenWorkbench: () => void;
}

export function BuildBar({
  activeMap,
  inventory,
  hiddenPresetIds,
  config,
  onChangeConfig,
  onRestorePresets,
  onOpenWorkbench,
}: BuildBarProps) {
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [showAllFloors, setShowAllFloors] = useState(false);
  const [selectedRestoreIds, setSelectedRestoreIds] = useState<string[]>([]);

  const neededCategory =
    activeMap === 'outdoor' ? 'outdoor_facility' : 'indoor_furniture';

  const placeables = Object.entries(inventory)
    .filter(([id, count]) => count > 0 && ITEMS[id]?.category === neededCategory)
    .map(([id, count]) => ({ item: ITEMS[id], count }));

  const hiddenSet = useMemo(() => new Set(hiddenPresetIds), [hiddenPresetIds]);

  const allHiddenPresets = useMemo(
    () => PRESET_FURNITURE_LIST.filter((p) => hiddenSet.has(p.id)),
    [hiddenSet]
  );

  const floorHiddenPresets = useMemo(
    () => allHiddenPresets.filter((p) => p.mapId === activeMap),
    [allHiddenPresets, activeMap]
  );

  const visibleRestorePresets = showAllFloors ? allHiddenPresets : floorHiddenPresets;

  useEffect(() => {
    setSelectedRestoreIds((prev) => prev.filter((id) => hiddenSet.has(id)));
    if (allHiddenPresets.length === 0 && restoreOpen) {
      setRestoreOpen(false);
    }
  }, [hiddenSet, allHiddenPresets.length, restoreOpen]);

  const toggleSelectPreset = (id: string) => {
    setSelectedRestoreIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleRestoreSelected = () => {
    const ids = selectedRestoreIds.filter((id) =>
      visibleRestorePresets.some((p) => p.id === id)
    );
    if (ids.length === 0) return;
    onRestorePresets(ids);
    setSelectedRestoreIds([]);
  };

  const allVisibleSelected =
    visibleRestorePresets.length > 0 &&
    visibleRestorePresets.every((p) => selectedRestoreIds.includes(p.id));

  const selectedVisibleCount = visibleRestorePresets.filter((p) =>
    selectedRestoreIds.includes(p.id)
  ).length;

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 w-[min(94vw,760px)] bg-[#FFF9F4]/95 border border-[#8A6C60]/24 rounded-3xl shadow-xl p-3.5 pointer-events-auto">
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#8A6C60]/12 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          <Hammer size={16} className="text-[#C8697E] shrink-0" />
          <span className="font-display text-sm font-bold text-[#4A3B36] truncate">
            {activeMap === 'outdoor' ? '戶外建造擺設模式' : '莊園大宅裝潢模式'}
          </span>
          <span className="text-xs text-[#7C6861] hidden sm:inline truncate">
            ·{' '}
            {restoreOpen
              ? '勾選或點擊單件即可恢復原有位置'
              : config.mode === 'remove'
                ? '點擊場上擺設或原有家具收回包包'
                : config.mode === 'rotate'
                  ? '點擊已擺放的物件順時針旋轉 90°'
                  : config.selectedItemId
                    ? '左鍵放置 · 右鍵或按 R 原地旋轉 90°'
                    : '點擊場上擺設直接旋轉，或選下方物件放置'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
          <button
            onClick={() => {
              setRestoreOpen(false);
              onChangeConfig({
                ...config,
                mode: config.mode === 'rotate' ? 'place' : 'rotate',
              });
            }}
            className={`px-3 py-1.5 min-h-[36px] rounded-xl text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              !restoreOpen && config.mode === 'rotate'
                ? 'bg-[#E08294] text-white'
                : 'bg-[#F4EAE0] text-[#5C4942] hover:bg-[#EADBD0]'
            }`}
          >
            <RotateCw size={13} />
            {!restoreOpen && config.mode === 'rotate' ? '旋轉模式中' : '旋轉物件'}
          </button>

          <button
            onClick={() => {
              setRestoreOpen(false);
              onChangeConfig({
                ...config,
                mode: config.mode === 'remove' ? 'place' : 'remove',
              });
            }}
            className={`px-3 py-1.5 min-h-[36px] rounded-xl text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              !restoreOpen && config.mode === 'remove'
                ? 'bg-[#C95C6D] text-white'
                : 'bg-[#F4EAE0] text-[#5C4942] hover:bg-[#EADBD0]'
            }`}
          >
            <Trash2 size={13} />
            {!restoreOpen && config.mode === 'remove' ? '收回模式中' : '收回物件'}
          </button>

          {activeMap !== 'outdoor' && allHiddenPresets.length > 0 && (
            <button
              onClick={() => {
                const nextOpen = !restoreOpen;
                setRestoreOpen(nextOpen);
                if (nextOpen && floorHiddenPresets.length === 0) {
                  setShowAllFloors(true);
                }
              }}
              className={`px-3 py-1.5 min-h-[36px] rounded-xl text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                restoreOpen
                  ? 'bg-[#6F8F72] text-white'
                  : 'bg-[#E9F0E6] text-[#48634B] hover:bg-[#DCE7D8]'
              }`}
            >
              <RotateCcw size={13} />
              恢復預設 ({floorHiddenPresets.length > 0 ? floorHiddenPresets.length : allHiddenPresets.length})
            </button>
          )}

          {!restoreOpen && config.mode === 'place' && config.selectedItemId && (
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

      {restoreOpen && (
        <div className="pt-2.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setShowAllFloors(false)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                  !showAllFloors
                    ? 'bg-[#4A3B36] text-white'
                    : 'bg-[#F4EAE0] text-[#6B5750] hover:bg-[#EADBD0]'
                }`}
              >
                本層 ({floorHiddenPresets.length})
              </button>
              <button
                onClick={() => setShowAllFloors(true)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                  showAllFloors
                    ? 'bg-[#4A3B36] text-white'
                    : 'bg-[#F4EAE0] text-[#6B5750] hover:bg-[#EADBD0]'
                }`}
              >
                全部樓層 ({allHiddenPresets.length})
              </button>
            </div>

            {visibleRestorePresets.length > 0 && (
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => {
                    if (allVisibleSelected) {
                      setSelectedRestoreIds((prev) =>
                        prev.filter((id) => !visibleRestorePresets.some((p) => p.id === id))
                      );
                    } else {
                      setSelectedRestoreIds((prev) =>
                        Array.from(new Set([...prev, ...visibleRestorePresets.map((p) => p.id)]))
                      );
                    }
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[#F4EAE0] hover:bg-[#EADBD0] text-[#5C4942] text-[11px] font-semibold cursor-pointer"
                >
                  {allVisibleSelected ? '取消全選' : '全選本列'}
                </button>
                <button
                  onClick={handleRestoreSelected}
                  disabled={selectedVisibleCount === 0}
                  className="px-3 py-1 rounded-lg bg-[#6F8F72] hover:bg-[#5F7E62] disabled:opacity-45 disabled:cursor-not-allowed text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw size={12} />
                  恢復所選 ({selectedVisibleCount})
                </button>
              </div>
            )}
          </div>

          {visibleRestorePresets.length === 0 ? (
            <div className="px-2 py-2 text-xs text-[#7C6861]">
              本層目前沒有已收起的預設家具。可切換至「全部樓層」檢視其他樓層。
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-44 overflow-y-auto pr-0.5">
              {visibleRestorePresets.map((preset) => {
                const checked = selectedRestoreIds.includes(preset.id);
                return (
                  <div
                    key={preset.id}
                    className={`p-2 rounded-2xl border flex items-center justify-between gap-2 transition-colors ${
                      checked
                        ? 'bg-[#EEF5EC] border-[#6F8F72]'
                        : 'bg-[#FAF4EC] border-[#8A6C60]/16'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSelectPreset(preset.id)}
                      className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <span
                        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                          checked
                            ? 'bg-[#6F8F72] border-[#6F8F72] text-white'
                            : 'bg-white border-[#8A6C60]/30'
                        }`}
                      >
                        {checked && <Check size={12} />}
                      </span>
                      <ItemSwatch itemId={preset.itemId} size="sm" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#4A3B36] truncate">
                          {preset.name}
                        </div>
                        <div className="text-[11px] text-[#7C6861] truncate">
                          {showAllFloors
                            ? `${getFloorLabel(preset.mapId)} · ${preset.roomName}`
                            : preset.roomName}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onRestorePresets([preset.id])}
                      className="px-2.5 py-1.5 rounded-xl bg-[#6F8F72] hover:bg-[#5F7E62] text-white text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      恢復
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {!restoreOpen && config.mode === 'place' && (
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
