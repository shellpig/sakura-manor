import { useState } from 'react';
import {
  Backpack,
  Cloud,
  Download,
  Hammer,
  RotateCcw,
  Save,
  Upload,
  X,
} from 'lucide-react';
import { ITEMS } from '../game/catalog';
import type { EstateSaveState, ItemCategory, MapId } from '../game/types';
import { ItemSwatch } from './ItemSwatch';

interface InventoryModalProps {
  inventory: Record<string, number>;
  activeMap: MapId;
  onClose: () => void;
  onQuickPlace: (itemId: string, requiredMap: MapId) => void;
}

const INV_TABS: { id: 'all' | ItemCategory; label: string }[] = [
  { id: 'all', label: '全部物品' },
  { id: 'material', label: '採集素材' },
  { id: 'outdoor_facility', label: '戶外設施' },
  { id: 'indoor_furniture', label: '室內家具' },
  { id: 'gift', label: '治癒禮物' },
  { id: 'animal_cosmetic', label: '動物飾品' },
];

export function InventoryModal({
  inventory,
  activeMap,
  onClose,
  onQuickPlace,
}: InventoryModalProps) {
  const [filter, setFilter] = useState<'all' | ItemCategory>('all');

  const entries = Object.entries(inventory)
    .filter(([id, count]) => count > 0 && ITEMS[id])
    .filter(([id]) => filter === 'all' || ITEMS[id].category === filter)
    .map(([id, count]) => ({ item: ITEMS[id], count }));

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 pointer-events-auto bg-[#4A3B36]/30">
      <div className="w-full max-w-3xl bg-[#FFF9F4] border border-[#8A6C60]/22 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        <div className="flex items-center justify-between px-5 py-4 bg-[#FAF0E6] border-b border-[#8A6C60]/15">
          <div className="flex items-center gap-2.5">
            <Backpack size={18} className="text-[#C8697E]" />
            <h2 className="font-display text-lg font-bold text-[#4A3B36]">莊園包包</h2>
            <span className="text-xs text-[#7C6861] tabular-nums">
              · {entries.length} 種物品
            </span>
          </div>
          <button
            onClick={onClose}
            aria-label="關閉包包"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[#7C6861] hover:bg-[#8A6C60]/10 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="px-5 pt-4 pb-2 flex items-center gap-1.5 overflow-x-auto">
          {INV_TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setFilter(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === t.id
                  ? 'bg-[#E08294] text-white'
                  : 'bg-[#F4EAE0] text-[#6B5852] hover:bg-[#ECDDD0]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="p-5 pt-2 overflow-y-auto washi-scroll">
          {entries.length === 0 ? (
            <div className="p-8 rounded-2xl bg-[#FAF4EC] text-center text-sm text-[#7C6861]">
              這個分類目前空空的，去跟小動物收取採集素材或在工作台製作吧！
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {entries.map(({ item, count }) => {
                const isOutdoor = item.category === 'outdoor_facility';
                const isIndoor = item.category === 'indoor_furniture';
                const placeMap: MapId | null = isOutdoor
                  ? 'outdoor'
                  : isIndoor
                    ? 'indoor'
                    : null;
                return (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-2xl bg-[#FAF4EC] border border-[#8A6C60]/14 flex items-center gap-3"
                  >
                    <ItemSwatch itemId={item.id} size={placeMap ? 'lg' : 'md'} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-[#4A3B36] truncate">
                          {item.name}
                        </span>
                        <span className="text-xs font-semibold text-[#C8697E] tabular-nums shrink-0">
                          × {count}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#7C6861] line-clamp-2 mt-0.5">
                        {item.description}
                      </p>
                    </div>
                    {placeMap && (
                      <button
                        onClick={() => onQuickPlace(item.id, placeMap)}
                        className="px-3 py-2 rounded-xl bg-[#E08294] hover:bg-[#D17083] text-white text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Hammer size={13} />
                        {(placeMap === 'outdoor'
                          ? activeMap === 'outdoor'
                          : activeMap !== 'outdoor')
                          ? '擺放'
                          : placeMap === 'outdoor'
                            ? '去庭園擺'
                            : '去大宅擺'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface SaveModalProps {
  state: EstateSaveState;
  lastSavedAt: string | null;
  onClose: () => void;
  onManualSave: () => void;
  onExportJson: () => string;
  onImportJson: (raw: string) => Promise<void>;
  onResetSave: () => Promise<void>;
}

export function SaveModal({
  state,
  lastSavedAt,
  onClose,
  onManualSave,
  onExportJson,
  onImportJson,
  onResetSave,
}: SaveModalProps) {
  const [importText, setImportText] = useState('');
  const [showImport, setShowImport] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleDownloadBackup = () => {
    const json = onExportJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sakura-manor-save-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback('已下載莊園存檔備份檔案！');
  };

  const handleImportSubmit = async () => {
    try {
      await onImportJson(importText);
      setFeedback('存檔已成功還原！');
      setShowImport(false);
      setImportText('');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : '匯入失敗，請確認 JSON 格式。');
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 pointer-events-auto bg-[#4A3B36]/30">
      <div className="w-full max-w-lg bg-[#FFF9F4] border border-[#8A6C60]/22 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[86vh]">
        <div className="flex items-center justify-between px-5 py-4 bg-[#FAF0E6] border-b border-[#8A6C60]/15">
          <div className="flex items-center gap-2.5">
            <Save size={18} className="text-[#C8697E]" />
            <h2 className="font-display text-lg font-bold text-[#4A3B36]">
              存檔與帳號設定
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="關閉存檔設定"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[#7C6861] hover:bg-[#8A6C60]/10 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto washi-scroll">
          {/* Local Auto-Save Status */}
          <div className="p-4 rounded-2xl bg-[#FAF4EC] border border-[#8A6C60]/14 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-[#4A3B36]">
                瀏覽器本地自動存檔（啟用中）
              </span>
              <span className="text-xs text-[#6E8B5C] tabular-nums">
                {lastSavedAt ? `上次儲存 ${lastSavedAt}` : '自動同步中'}
              </span>
            </div>
            <p className="text-xs text-[#7C6861] leading-relaxed">
              所有小動物好感度、擺設座標、服裝與任務皆會自動保存在本機瀏覽器中，免登入即可繼續遊玩。
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                onClick={() => {
                  onManualSave();
                  setFeedback('已立即儲存莊園進度！');
                }}
                className="px-3.5 py-2 rounded-xl bg-[#E08294] hover:bg-[#D17083] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Save size={14} /> 立即存檔
              </button>
              <button
                onClick={handleDownloadBackup}
                className="px-3.5 py-2 rounded-xl bg-[#FFF9F4] border border-[#8A6C60]/22 text-[#4A3B36] hover:bg-[#F7DCE2]/50 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Download size={14} /> 匯出備份
              </button>
              <button
                onClick={() => setShowImport((v) => !v)}
                className="px-3.5 py-2 rounded-xl bg-[#FFF9F4] border border-[#8A6C60]/22 text-[#4A3B36] hover:bg-[#F7DCE2]/50 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Upload size={14} /> 匯入備份
              </button>
            </div>
          </div>

          {showImport && (
            <div className="p-4 rounded-2xl bg-[#FAF4EC] border border-[#E08294]/30 space-y-2">
              <label className="text-xs font-semibold text-[#4A3B36] block">
                貼上先前匯出的 JSON 存檔內容：
              </label>
              <textarea
                rows={4}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder='{"schemaVersion": 1, ...}'
                className="w-full p-2.5 rounded-xl bg-[#FFF9F4] border border-[#8A6C60]/20 text-xs text-[#4A3B36] focus:outline-none focus:border-[#E08294]"
              />
              <button
                onClick={handleImportSubmit}
                className="px-4 py-2 rounded-xl bg-[#7FA16E] hover:bg-[#6E905D] text-white text-xs font-semibold cursor-pointer"
              >
                確認還原存檔
              </button>
            </div>
          )}

          {/* Future Google Account Binding Architecture Seam */}
          <div className="p-4 rounded-2xl bg-[#F3EEF6] border border-[#A984B5]/28 space-y-2">
            <div className="flex items-center gap-2">
              <Cloud size={16} className="text-[#8B6699]" />
              <span className="text-sm font-bold text-[#4A3B36]">
                Google 帳號雲端綁定（資料層已預留）
              </span>
            </div>
            <p className="text-xs text-[#6B5A70] leading-relaxed">
              目前存檔已採用版本化結構（v{state.schemaVersion}）與獨立帳號識別欄位（目前為本機帳號「
              {state.account.displayName}」）。未來接入 Google 登入與雲端資料庫時，可直接將本機進度一鍵綁定同步至雲端帳號。
            </p>
          </div>

          {feedback && (
            <div className="px-3.5 py-2.5 rounded-xl bg-[#EEF5E9] text-xs font-medium text-[#4D6B3E]">
              {feedback}
            </div>
          )}

          {/* Reset Section */}
          <div className="pt-2 border-t border-[#8A6C60]/12 flex items-center justify-between gap-3">
            <span className="text-xs text-[#7C6861]">想重新體驗開局劇情與建造？</span>
            {!confirmReset ? (
              <button
                onClick={() => setConfirmReset(true)}
                className="px-3 py-1.5 rounded-xl text-xs font-medium text-[#B55464] hover:bg-[#F7DCE2]/50 flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw size={13} /> 重置莊園進度
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setConfirmReset(false)}
                  className="px-3 py-1.5 rounded-xl text-xs text-[#7C6861] cursor-pointer"
                >
                  取消
                </button>
                <button
                  onClick={async () => {
                    await onResetSave();
                    setConfirmReset(false);
                    onClose();
                  }}
                  className="px-3 py-1.5 rounded-xl bg-[#C95C6D] text-white text-xs font-semibold cursor-pointer"
                >
                  確定重置
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
