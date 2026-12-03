import {
  Backpack,
  BookOpen,
  ChevronDown,
  ChevronUp,
  DoorOpen,
  Gamepad2,
  Hammer,
  Moon,
  Save,
  Shirt,
  Sun,
  Sunrise,
  Sunset,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { ANIMAL_ORDER, QUESTS } from '../game/catalog';
import { getFloorLabel } from '../game/three/manorInterior';
import {
  isIndoorMap,
  type AnimalId,
  type EstateSaveState,
  type MapId,
  type ProjectedBubble,
  type TimeOfDay,
  type ToastNotice,
} from '../game/types';

interface GameHUDProps {
  state: EstateSaveState;
  currentRoomName: string;
  bubbles: ProjectedBubble[];
  hudCollapsed: boolean;
  muted: boolean;
  touchControlsEnabled: boolean;
  buildActive: boolean;
  toasts: ToastNotice[];
  onToggleCollapse: () => void;
  onToggleMute: () => void;
  onCycleTimeOfDay: () => void;
  onToggleTouchControls: () => void;
  onToggleMap: () => void;
  onSelectFloor: (floorMap: MapId) => void;
  onEnterBuildMode: () => void;
  onOpenWorkbench: () => void;
  onOpenWardrobe: () => void;
  onOpenEncyclopedia: () => void;
  onOpenInventory: () => void;
  onOpenSave: () => void;
  onClickBubble: (bubble: ProjectedBubble) => void;
  registerBubbleRef: (id: string, el: HTMLButtonElement | null) => void;
}

const TIME_LABELS: Record<TimeOfDay, string> = {
  morning: '晨櫻',
  noon: '暖晝',
  sunset: '茜暮',
  night: '星夜',
};

function TimeIcon({ time }: { time: TimeOfDay }) {
  switch (time) {
    case 'morning':
      return <Sunrise size={15} className="text-[#E08294]" />;
    case 'noon':
      return <Sun size={15} className="text-[#DFAF52]" />;
    case 'sunset':
      return <Sunset size={15} className="text-[#D98268]" />;
    case 'night':
      return <Moon size={15} className="text-[#8B7AB0]" />;
  }
}

export function GameHUD({
  state,
  currentRoomName,
  bubbles,
  hudCollapsed,
  muted,
  touchControlsEnabled,
  buildActive,
  toasts,
  onToggleCollapse,
  onToggleMute,
  onCycleTimeOfDay,
  onToggleTouchControls,
  onToggleMap,
  onSelectFloor,
  onEnterBuildMode,
  onOpenWorkbench,
  onOpenWardrobe,
  onOpenEncyclopedia,
  onOpenInventory,
  onOpenSave,
  onClickBubble,
  registerBubbleRef,
}: GameHUDProps) {
  const activeQuest = QUESTS.find((q) => !state.completedQuestIds.includes(q.id));
  const unlockedCount = ANIMAL_ORDER.filter((id) => state.animals[id].unlocked).length;
  const insideManor = isIndoorMap(state.activeMap);

  return (
    <>
      {/* 1. World-Projected Floating Bubbles (60fps direct-DOM GPU transform, zero jitter) */}
      {!buildActive && (
        <div className="fixed inset-0 z-10 pointer-events-none overflow-hidden">
          {bubbles.map((b) => {
            const isHarvest = Boolean(b.hasLoot);
            const isForaging = Boolean(b.isForaging);

            return (
              <button
                key={b.id}
                ref={(el) => {
                  if (el && !el.dataset.posInit) {
                    el.dataset.posInit = '1';
                    el.style.transform = `translate3d(${b.screenX.toFixed(1)}px, ${b.screenY.toFixed(1)}px, 0) translate(-50%, -100%)`;
                    el.style.visibility = b.visible ? 'visible' : 'hidden';
                  }
                  registerBubbleRef(b.id, el);
                }}
                onClick={() => onClickBubble(b)}
                style={{ left: 0, top: 0, willChange: 'transform' }}
                className="absolute pointer-events-auto cursor-pointer"
              >
                <div
                  className={`px-2.5 py-1 rounded-xl border shadow-sm text-center whitespace-nowrap ${
                    isHarvest ? 'animate-gentle-bob ' : ''
                  }${
                    isHarvest
                      ? 'bg-[#EEF5E9]/95 border-[#7FA16E] text-[#3F5D32]'
                      : isForaging
                        ? 'bg-[#F3EEF6]/92 border-[#A984B5]/50 text-[#665070]'
                        : b.hasStory
                          ? 'bg-[#FCE8ED]/95 border-[#E08294] text-[#9E4258]'
                          : 'bg-[#FFF9F4]/88 border-[#8A6C60]/22 text-[#4A3B36]'
                  }`}
                >
                  <div className="text-[11px] font-bold leading-tight">{b.label}</div>
                  {b.subLabel && (
                    <div className="text-[10px] leading-tight opacity-85 tabular-nums">
                      {b.subLabel}
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* 2. Minimal Top Bar (Zero Viewport Occlusion) */}
      <header className="fixed top-3 inset-x-3 sm:top-4 sm:inset-x-5 z-20 flex items-start justify-between gap-3 pointer-events-none">
        {/* Top-Left Title, Floor/Room Indicator & Current Quest */}
        <div className="bg-[#FFF9F4]/92 border border-[#8A6C60]/20 rounded-2xl px-3.5 py-2 shadow-sm pointer-events-auto max-w-[68vw] sm:max-w-lg">
          <div className="flex items-center gap-2 text-xs text-[#7C6861] flex-wrap">
            <span className="font-display text-sm font-bold text-[#4A3B36] whitespace-nowrap">
              粉櫻莊園
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-[#5C4942] whitespace-nowrap">
              {insideManor
                ? `${getFloorLabel(state.activeMap)}（${currentRoomName}）`
                : currentRoomName || '戶外庭園'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums whitespace-nowrap">
              夥伴 {unlockedCount}/{ANIMAL_ORDER.length}
            </span>
            {insideManor && (
              <div className="flex items-center gap-1 ml-0.5 pl-2 border-l border-[#8A6C60]/20">
                {(
                  [
                    { id: 'indoor_b1', label: 'B1' },
                    { id: 'indoor', label: '1F' },
                    { id: 'indoor_2f', label: '2F' },
                  ] as { id: MapId; label: string }[]
                ).map((fl) => (
                  <button
                    key={fl.id}
                    onClick={() => onSelectFloor(fl.id)}
                    className={`px-2 py-0.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                      state.activeMap === fl.id
                        ? fl.id === 'indoor_b1'
                          ? 'bg-[#6F62B8] text-white'
                          : 'bg-[#E08294] text-white'
                        : 'bg-[#F2E7DC] text-[#6B5852] hover:bg-[#E8D8C8]'
                    }`}
                  >
                    {fl.label}
                  </button>
                ))}
              </div>
            )}
          </div>
          {activeQuest && !hudCollapsed && (
            <button
              onClick={onOpenEncyclopedia}
              className="mt-1 text-left text-[11px] text-[#B8586E] hover:text-[#963F53] line-clamp-1 cursor-pointer"
            >
              目標：{activeQuest.title} — {activeQuest.description}
            </button>
          )}
        </div>

        {/* Top-Right Utility Controls */}
        <div className="flex items-center gap-1.5 pointer-events-auto shrink-0">
          <button
            onClick={onCycleTimeOfDay}
            title="切換柔和日夜光影"
            className="h-10 px-3 rounded-2xl bg-[#FFF9F4]/92 border border-[#8A6C60]/20 text-xs font-semibold text-[#4A3B36] hover:bg-[#FAF0E6] shadow-sm flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <TimeIcon time={state.timeOfDay} />
            <span className="hidden sm:inline">{TIME_LABELS[state.timeOfDay]}</span>
          </button>

          <button
            onClick={onToggleTouchControls}
            title="切換虛擬搖桿與觸控按鈕"
            aria-label="切換行動虛擬搖桿"
            className={`w-10 h-10 rounded-2xl border shadow-sm flex items-center justify-center transition-colors cursor-pointer ${
              touchControlsEnabled
                ? 'bg-[#E08294] border-[#E08294] text-white'
                : 'bg-[#FFF9F4]/92 border-[#8A6C60]/20 text-[#5C4942] hover:bg-[#FAF0E6]'
            }`}
          >
            <Gamepad2 size={17} />
          </button>

          <button
            onClick={onToggleMute}
            title={muted ? '開啟音效' : '靜音'}
            aria-label={muted ? '開啟音效' : '靜音'}
            className="w-10 h-10 rounded-2xl bg-[#FFF9F4]/92 border border-[#8A6C60]/20 text-[#5C4942] hover:bg-[#FAF0E6] shadow-sm flex items-center justify-center cursor-pointer"
          >
            {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
          </button>

          <button
            onClick={onOpenSave}
            title="存檔與帳號設定"
            aria-label="存檔與帳號設定"
            className="w-10 h-10 rounded-2xl bg-[#FFF9F4]/92 border border-[#8A6C60]/20 text-[#5C4942] hover:bg-[#FAF0E6] shadow-sm flex items-center justify-center cursor-pointer"
          >
            <Save size={17} />
          </button>
        </div>
      </header>

      {/* 3. Toast Notifications (Top-Center below bar) */}
      {toasts.length > 0 && (
        <div className="fixed top-16 sm:top-18 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-2 pointer-events-none w-[min(90vw,420px)]">
          {toasts.map((t) => (
            <div
              key={t.id}
              className="px-4 py-2.5 rounded-2xl bg-[#FFF9F4]/96 border border-[#E08294]/40 shadow-md text-center"
            >
              <div className="text-xs font-bold text-[#4A3B36]">{t.title}</div>
              {t.detail && <div className="text-[11px] text-[#7C6861] mt-0.5">{t.detail}</div>}
            </div>
          ))}
        </div>
      )}

      {/* 4. Collapsible Unified Bottom Control Dock */}
      {!buildActive && (
        <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center pointer-events-none max-w-[96vw]">
          <button
            onClick={onToggleCollapse}
            className="mb-1.5 px-3 py-1 rounded-xl bg-[#FFF9F4]/90 border border-[#8A6C60]/18 text-[11px] font-medium text-[#7C6861] hover:text-[#4A3B36] shadow-xs flex items-center gap-1 pointer-events-auto whitespace-nowrap cursor-pointer"
          >
            {hudCollapsed ? (
              <>
                <ChevronUp size={13} /> 展開工具列
              </>
            ) : (
              <>
                <ChevronDown size={13} /> 收合介面
              </>
            )}
          </button>

          {!hudCollapsed && (
            <nav
              aria-label="莊園主選單"
              className="bg-[#FFF9F4]/94 border border-[#8A6C60]/22 rounded-2xl shadow-lg p-1.5 flex items-center gap-1 overflow-x-auto max-w-[96vw] pointer-events-auto"
            >
              <DockButton
                icon={<DoorOpen size={16} />}
                label={state.activeMap === 'outdoor' ? '進大宅' : '去庭園'}
                onClick={onToggleMap}
                accent="sage"
              />
              <DockButton
                icon={<Hammer size={16} />}
                label="建造擺設"
                onClick={onEnterBuildMode}
              />
              <DockButton
                icon={<Wrench size={16} />}
                label="工作台"
                onClick={onOpenWorkbench}
              />
              <DockButton
                icon={<Shirt size={16} />}
                label="換裝室"
                onClick={onOpenWardrobe}
              />
              <DockButton
                icon={<BookOpen size={16} />}
                label="圖鑑任務"
                onClick={onOpenEncyclopedia}
              />
              <DockButton
                icon={<Backpack size={16} />}
                label="包包"
                onClick={onOpenInventory}
              />
            </nav>
          )}
        </div>
      )}
    </>
  );
}

function DockButton({
  icon,
  label,
  onClick,
  accent,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  accent?: 'sage';
}) {
  return (
    <button
      onClick={onClick}
      className={`px-3 sm:px-3.5 py-2 min-h-[42px] rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
        accent === 'sage'
          ? 'bg-[#EEF5E9] hover:bg-[#E1EED8] text-[#456336]'
          : 'text-[#5A4741] hover:bg-[#FCE8ED]/75 hover:text-[#4A3B36]'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

export type BubbleTargetHandler = (animalId: AnimalId, mapId: MapId) => void;
