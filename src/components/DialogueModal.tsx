import { useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Gift,
  Heart,
  MapPin,
  PackageCheck,
  Shirt,
  X,
} from 'lucide-react';
import { ANIMALS, FRIENDSHIP_THRESHOLDS, getNextLevelXp, ITEMS } from '../game/catalog';
import type { AnimalId, AnimalRuntimeState, MapId } from '../game/types';
import { ItemSwatch } from './ItemSwatch';

interface DialogueModalProps {
  animalId: AnimalId;
  animalState: AnimalRuntimeState;
  inventory: Record<string, number>;
  initialMode?: 'welcome' | 'chat';
  onClose: () => void;
  onHarvest: (animalId: AnimalId) => void;
  onGiveGift: (
    animalId: AnimalId,
    itemId: string
  ) => {
    isFavorite: boolean;
    xpGain: number;
    leveledUp: boolean;
    newLevel: number;
    returnGift?: { message: string; rewards: { itemId: string; count: number }[] };
    equippedWearable?: boolean;
  };
  onMarkStoryRead: (animalId: AnimalId, storyId: string) => void;
  onMoveAnimalMap: (animalId: AnimalId, targetMap: MapId) => void;
  onOpenWardrobe: (animalId: AnimalId) => void;
}

export function DialogueModal({
  animalId,
  animalState,
  inventory,
  initialMode = 'chat',
  onClose,
  onHarvest,
  onGiveGift,
  onMarkStoryRead,
  onMoveAnimalMap,
  onOpenWardrobe,
}: DialogueModalProps) {
  const def = ANIMALS[animalId];
  const [imgError, setImgError] = useState(false);

  const [tab, setTab] = useState<'talk' | 'gift' | 'story'>('talk');
  const [lineIndex, setLineIndex] = useState(0);
  const [activeLines, setActiveLines] = useState<string[]>(() =>
    initialMode === 'welcome'
      ? def.welcomeLines
      : [def.dailyLines[animalState.chatCount % def.dailyLines.length]]
  );
  const [activeStoryTitle, setActiveStoryTitle] = useState<string | null>(
    initialMode === 'welcome' ? `初遇劇情 · ${def.name}` : null
  );
  const [returnGiftBanner, setReturnGiftBanner] = useState<{
    message: string;
    rewards: { itemId: string; count: number }[];
  } | null>(null);

  const readyLootEntries = Object.entries(animalState.readyLoot).filter(
    ([, count]) => count > 0
  );
  const nextXp = getNextLevelXp(animalState.friendshipLevel);
  const prevXp =
    animalState.friendshipLevel <= 1
      ? 0
      : FRIENDSHIP_THRESHOLDS[animalState.friendshipLevel - 1] ?? 0;
  const xpProgress =
    nextXp === null
      ? 100
      : Math.min(
          100,
          Math.max(0, ((animalState.friendshipXp - prevXp) / (nextXp - prevXp)) * 100)
        );
  const unlockedStoryCount = def.storyChapters.filter(
    (ch) => animalState.friendshipLevel >= ch.requiredLevel
  ).length;

  const giftableItems = Object.entries(inventory)
    .filter(([itemId, count]) => {
      if (count <= 0) return false;
      const item = ITEMS[itemId];
      return item && (item.category === 'gift' || item.category === 'animal_cosmetic');
    })
    .map(([itemId, count]) => ({ item: ITEMS[itemId], count }));

  const handleNextLine = () => {
    if (lineIndex < activeLines.length - 1) {
      setLineIndex((i) => i + 1);
    } else {
      const nextDaily =
        def.dailyLines[(animalState.chatCount + lineIndex + 1) % def.dailyLines.length];
      setActiveStoryTitle(null);
      setActiveLines([nextDaily]);
      setLineIndex(0);
    }
  };

  const handleStartStory = (chapterId: string, title: string, lines: string[]) => {
    onMarkStoryRead(animalId, chapterId);
    setActiveStoryTitle(title);
    setActiveLines(lines);
    setLineIndex(0);
    setTab('talk');
  };

  const handleSendGift = (itemId: string) => {
    const res = onGiveGift(animalId, itemId);
    const thanks = res.isFavorite ? def.giftThanksFavorite : def.giftThanksNormal;
    const extra = res.equippedWearable
      ? `（${def.name}開心地立刻換上了「${ITEMS[itemId].name}」！）`
      : '';
    setActiveStoryTitle(
      res.isFavorite ? `好感度 +${res.xpGain}（超喜歡！）` : `好感度 +${res.xpGain}`
    );
    setActiveLines([`${thanks}${extra}`]);
    setLineIndex(0);
    setTab('talk');
    if (res.returnGift) {
      setReturnGiftBanner(res.returnGift);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center p-3 sm:p-5 pointer-events-auto bg-[#4A3B36]/30">
      <div className="w-full max-w-4xl bg-[#FFF9F4] border border-[#8A6C60]/22 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Top strip */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#FAF0E6] border-b border-[#8A6C60]/15">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="w-3 h-3 rounded-full shrink-0"
              style={{ backgroundColor: def.themeColor }}
            />
            <h2 className="font-display text-lg font-bold text-[#4A3B36] truncate">
              {def.name}
            </h2>
            <span className="text-xs text-[#7C6861] hidden sm:inline">
              {def.title} · 好感 Lv.{animalState.friendshipLevel}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <div
              className="flex items-center gap-0.5 p-0.5 rounded-xl bg-[#EFE4D9] border border-[#8A6C60]/18"
              title="邀請夥伴前往指定空間"
            >
              <MapPin size={13} className="text-[#8E6F64] ml-1.5 mr-0.5 hidden md:block shrink-0" />
              {(
                [
                  { id: 'outdoor', label: '庭園' },
                  { id: 'indoor', label: '1F' },
                  { id: 'indoor_2f', label: '2F' },
                  { id: 'indoor_b1', label: 'B1' },
                ] as { id: MapId; label: string }[]
              ).map((z) => {
                const isHere = animalState.currentMap === z.id;
                return (
                  <button
                    key={z.id}
                    disabled={isHere}
                    onClick={() => onMoveAnimalMap(animalId, z.id)}
                    className={`px-2 py-1 min-h-[30px] text-[11px] font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                      isHere
                        ? 'bg-[#FFF9F4] text-[#C8697E] shadow-xs cursor-default'
                        : 'text-[#6B5750] hover:text-[#4A3B36] hover:bg-[#FFF9F4]/60 cursor-pointer'
                    }`}
                  >
                    {z.label}
                  </button>
                );
              })}
            </div>
            <button
              onClick={() => onOpenWardrobe(animalId)}
              className="px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-xl bg-[#FFF9F4] border border-[#8A6C60]/20 text-[#5C4942] hover:bg-[#F7DCE2]/50 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Shirt size={14} /> 幫牠換裝
            </button>
            <button
              onClick={onClose}
              aria-label="關閉對話"
              className="w-9 h-9 rounded-xl flex items-center justify-center text-[#7C6861] hover:bg-[#8A6C60]/10 transition-colors cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Main Body */}
        <div className="flex flex-col sm:flex-row overflow-y-auto washi-scroll">
          {/* Left Portrait Frame (Original Pastel Woodblock Artwork) */}
          <div className="sm:w-56 md:w-64 shrink-0 p-4 bg-[#FAF4EC] border-b sm:border-b-0 sm:border-r border-[#8A6C60]/12 flex sm:flex-col items-center gap-4">
            <div className="w-24 h-24 sm:w-44 sm:h-44 rounded-2xl overflow-hidden border border-[#8A6C60]/18 bg-[#FBF6EE] shrink-0 flex items-center justify-center">
              {!imgError ? (
                <img
                  src={def.portraitUrl}
                  alt={def.name}
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div
                  className="w-full h-full flex items-center justify-center font-display text-2xl font-bold text-[#4A3B36]"
                  style={{ backgroundColor: `${def.themeColor}40` }}
                >
                  {def.name}
                </div>
              )}
            </div>

            <div className="flex-1 w-full space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1 font-medium text-[#D66B80]">
                  <Heart size={13} fill="#E08294" /> 好感 Lv.{animalState.friendshipLevel}
                </span>
                <span className="tabular-nums text-[#7C6861]">
                  {nextXp === null
                    ? 'MAX'
                    : `${animalState.friendshipXp} / ${nextXp}`}
                </span>
              </div>
              <div className="h-2 rounded-full bg-[#EBDCD2] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#E08294] transition-all duration-300"
                  style={{ width: `${xpProgress}%` }}
                />
              </div>
              <p className="text-[11px] leading-relaxed text-[#7C6861] hidden sm:block">
                {def.favoriteHint}
              </p>
            </div>
          </div>

          {/* Right Interaction Panel */}
          <div className="flex-1 p-5 flex flex-col gap-4">
            {/* Return Gift Celebration Banner */}
            {returnGiftBanner && (
              <div className="p-3.5 rounded-2xl bg-[#FDF2D8] border border-[#DFAF52]/40 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#8E6421]">
                    好感升級回禮！{def.name} 送給你一份心意
                  </span>
                  <button
                    onClick={() => setReturnGiftBanner(null)}
                    className="text-xs text-[#8E6421] underline cursor-pointer"
                  >
                    收下
                  </button>
                </div>
                <p className="text-sm text-[#4A3B36]">{returnGiftBanner.message}</p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {returnGiftBanner.rewards.map((r) => (
                    <span
                      key={r.itemId}
                      className="text-xs font-medium text-[#5A443C] bg-[#FFF9F4] px-2.5 py-1 rounded-lg border border-[#DFAF52]/30"
                    >
                      {ITEMS[r.itemId]?.name ?? r.itemId} × {r.count}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Harvest Ready Banner */}
            {readyLootEntries.length > 0 && (
              <div className="p-3.5 rounded-2xl bg-[#EEF5E9] border border-[#86A377]/35 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-xs font-bold text-[#4D6B3E]">
                    {def.name} 外出採集回來了！
                  </div>
                  <div className="text-xs text-[#5E6D56]">
                    {readyLootEntries
                      .map(([id, cnt]) => `${ITEMS[id]?.name ?? id} ×${cnt}`)
                      .join(' · ')}
                  </div>
                </div>
                <button
                  onClick={() => onHarvest(animalId)}
                  className="px-4 py-2 min-h-[40px] rounded-xl bg-[#7FA16E] hover:bg-[#6E905D] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <PackageCheck size={15} /> 全數收進包包
                </button>
              </div>
            )}

            {/* Mode Tabs */}
            <div className="flex items-center gap-1.5 p-1 bg-[#F4EAE0] rounded-xl w-fit">
              <button
                onClick={() => setTab('talk')}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === 'talk'
                    ? 'bg-[#FFF9F4] text-[#4A3B36] shadow-xs'
                    : 'text-[#7C6861] hover:text-[#4A3B36]'
                }`}
              >
                對話交流
              </button>
              <button
                onClick={() => setTab('gift')}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === 'gift'
                    ? 'bg-[#FFF9F4] text-[#4A3B36] shadow-xs'
                    : 'text-[#7C6861] hover:text-[#4A3B36]'
                }`}
              >
                <Gift size={13} /> 贈送禮物 ({giftableItems.length})
              </button>
              <button
                onClick={() => setTab('story')}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === 'story'
                    ? 'bg-[#FFF9F4] text-[#4A3B36] shadow-xs'
                    : 'text-[#7C6861] hover:text-[#4A3B36]'
                }`}
              >
                <BookOpen size={13} /> 專屬劇情 ({unlockedStoryCount}/{def.storyChapters.length})
              </button>
            </div>

            {/* Tab 1: Dialogue */}
            {tab === 'talk' && (
              <div className="flex-1 flex flex-col justify-between gap-4">
                <div className="p-4 rounded-2xl bg-[#FAF4EC] border border-[#8A6C60]/12 min-h-[126px] flex flex-col justify-between gap-2">
                  {activeStoryTitle && (
                    <div className="text-xs font-semibold text-[#C8697E]">
                      {activeStoryTitle}
                    </div>
                  )}
                  <p className="text-[15px] leading-relaxed text-[#4A3B36]">
                    「{activeLines[lineIndex] ?? def.dailyLines[0]}」
                  </p>
                  <div className="text-right text-[11px] text-[#8E7A72] tabular-nums">
                    {lineIndex + 1} / {activeLines.length}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-[#7C6861]">
                    提示：送出小動物飾品或服裝，牠們會直接穿在身上喔！
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    {lineIndex > 0 && (
                      <button
                        onClick={() => setLineIndex((i) => Math.max(0, i - 1))}
                        className="px-3 py-2 min-h-[42px] rounded-xl bg-[#F2E6DB] hover:bg-[#E7D7C8] text-[#5A4943] text-xs font-medium flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <ChevronLeft size={15} /> 上一句
                      </button>
                    )}
                    <button
                      onClick={handleNextLine}
                      className="px-4 py-2 min-h-[42px] rounded-xl bg-[#E08294] hover:bg-[#D27184] text-white text-sm font-medium flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {lineIndex < activeLines.length - 1 ? '繼續對話' : '再聊聊'}
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Tab 2: Gift Giving */}
            {tab === 'gift' && (
              <div className="space-y-3">
                {giftableItems.length === 0 ? (
                  <div className="p-6 rounded-2xl bg-[#FAF4EC] text-center space-y-1">
                    <p className="text-sm font-medium text-[#4A3B36]">
                      包包裡還沒有可贈送的禮物或動物飾品
                    </p>
                    <p className="text-xs text-[#7C6861]">
                      先收取素材，再到「手工工作台」製作點心、香皂或可愛小草帽吧！
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-56 overflow-y-auto washi-scroll pr-1">
                    {giftableItems.map(({ item, count }) => {
                      const isFav = def.favoriteGifts.includes(item.id);
                      const isWearable = item.category === 'animal_cosmetic';
                      return (
                        <button
                          key={item.id}
                          onClick={() => handleSendGift(item.id)}
                          className="p-3 rounded-2xl bg-[#FAF4EC] hover:bg-[#F7DCE2]/55 border border-[#8A6C60]/14 text-left flex items-center gap-3 transition-colors cursor-pointer"
                        >
                          <ItemSwatch itemId={item.id} size="md" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-semibold text-[#4A3B36] truncate">
                                {item.name}
                              </span>
                              <span className="text-xs text-[#7C6861] tabular-nums shrink-0">
                                ×{count}
                              </span>
                            </div>
                            <div className="text-[11px] text-[#7C6861] mt-0.5">
                              {isWearable ? '可穿戴飾品服裝' : '治癒點心禮物'}
                              {isFav ? ' · 最愛 +25' : ' · 好感 +12'}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Tab 3: Story Chapters */}
            {tab === 'story' && (
              <div className="space-y-2 max-h-72 overflow-y-auto washi-scroll pr-1">
                {def.storyChapters.map((ch) => {
                  const unlocked = animalState.friendshipLevel >= ch.requiredLevel;
                  const read = animalState.readStoryIds.includes(ch.id);
                  return (
                    <div
                      key={ch.id}
                      className={`p-3 rounded-2xl border flex items-center justify-between gap-3 ${
                        unlocked && !read
                          ? 'bg-[#FDF0F3] border-[#E08294]/35'
                          : 'bg-[#FAF4EC] border-[#8A6C60]/12'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#4A3B36] truncate flex items-center gap-2">
                          <span className="text-[11px] font-bold text-[#C8697E] tabular-nums shrink-0">
                            Lv.{ch.requiredLevel}
                          </span>
                          <span className="truncate">{ch.title}</span>
                        </div>
                        <div className="text-xs text-[#7C6861] mt-0.5">
                          {unlocked
                            ? read
                              ? `已閱讀 · 共 ${ch.lines.length} 段劇情`
                              : `已解鎖 · 新劇情（共 ${ch.lines.length} 段）`
                            : `好感度達 Lv.${ch.requiredLevel} 解鎖`}
                        </div>
                      </div>
                      <button
                        disabled={!unlocked}
                        onClick={() => handleStartStory(ch.id, ch.title, ch.lines)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                          unlocked
                            ? 'bg-[#E08294] hover:bg-[#D17083] text-white cursor-pointer'
                            : 'bg-[#E8DDD4] text-[#9A8982] cursor-not-allowed'
                        }`}
                      >
                        {read ? '重溫' : '閱讀'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
