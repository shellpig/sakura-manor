import { useState } from 'react';
import { BookOpen, CheckCircle2, Heart, Lock, Sparkles, X } from 'lucide-react';
import { ANIMAL_ORDER, ANIMALS, ITEMS, QUESTS } from '../game/catalog';
import type { AnimalId, EstateSaveState } from '../game/types';

interface EncyclopediaModalProps {
  state: EstateSaveState;
  onClose: () => void;
  onTalkToAnimal: (animalId: AnimalId) => void;
}

export function EncyclopediaModal({
  state,
  onClose,
  onTalkToAnimal,
}: EncyclopediaModalProps) {
  const [selectedId, setSelectedId] = useState<AnimalId>('remi');
  const [imgFailed, setImgFailed] = useState<Record<string, boolean>>({});
  const [view, setView] = useState<'animals' | 'quests'>('animals');

  const def = ANIMALS[selectedId];
  const rt = state.animals[selectedId];

  const unlockedCount = ANIMAL_ORDER.filter((id) => state.animals[id].unlocked).length;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 pointer-events-auto bg-[#4A3B36]/30">
      <div className="w-full max-w-4xl bg-[#FFF9F4] border border-[#8A6C60]/22 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-[#FAF0E6] border-b border-[#8A6C60]/15">
          <div className="flex items-center gap-3">
            <BookOpen size={18} className="text-[#C8697E]" />
            <h2 className="font-display text-lg font-bold text-[#4A3B36]">
              莊園圖鑑與任務
            </h2>
            <span className="text-xs text-[#7C6861] tabular-nums">
              已入住 {unlockedCount} / {ANIMAL_ORDER.length}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-[#EFE3D7] rounded-xl">
              <button
                onClick={() => setView('animals')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  view === 'animals'
                    ? 'bg-[#FFF9F4] text-[#4A3B36]'
                    : 'text-[#7C6861] hover:text-[#4A3B36]'
                }`}
              >
                小動物圖鑑
              </button>
              <button
                onClick={() => setView('quests')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  view === 'quests'
                    ? 'bg-[#FFF9F4] text-[#4A3B36]'
                    : 'text-[#7C6861] hover:text-[#4A3B36]'
                }`}
              >
                莊園任務 ({state.completedQuestIds.length}/{QUESTS.length})
              </button>
            </div>
            <button
              onClick={onClose}
              aria-label="關閉圖鑑"
              className="w-9 h-9 rounded-xl flex items-center justify-center text-[#7C6861] hover:bg-[#8A6C60]/10 cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {view === 'animals' ? (
          <div className="flex flex-col md:flex-row overflow-y-auto washi-scroll flex-1">
            {/* Sidebar list */}
            <div className="md:w-60 shrink-0 p-4 bg-[#FAF4EC] border-b md:border-b-0 md:border-r border-[#8A6C60]/12 flex md:flex-col gap-2 overflow-x-auto">
              {ANIMAL_ORDER.map((id) => {
                const aDef = ANIMALS[id];
                const aRt = state.animals[id];
                const active = selectedId === id;
                return (
                  <button
                    key={id}
                    onClick={() => setSelectedId(id)}
                    className={`p-2.5 rounded-2xl border text-left flex items-center gap-3 transition-colors shrink-0 md:w-full cursor-pointer ${
                      active
                        ? 'bg-[#FFF9F4] border-[#E08294]'
                        : 'bg-transparent border-transparent hover:bg-[#FFF9F4]/60'
                    }`}
                  >
                    <div className="w-11 h-11 rounded-xl overflow-hidden bg-[#F3E9DE] border border-[#8A6C60]/15 shrink-0 flex items-center justify-center">
                      {!imgFailed[id] ? (
                        <img
                          src={aDef.portraitUrl}
                          alt={aDef.name}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setImgFailed((prev) => ({ ...prev, [id]: true }))
                          }
                          className={`w-full h-full object-cover ${
                            aRt.unlocked ? '' : 'grayscale opacity-35'
                          }`}
                        />
                      ) : (
                        <span className="text-xs font-bold">{aDef.name[0]}</span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#4A3B36] flex items-center gap-1.5">
                        <span>{aRt.unlocked ? aDef.name : '神秘夥伴'}</span>
                        {!aRt.unlocked && <Lock size={12} className="text-[#9A8780]" />}
                      </div>
                      <div className="text-[11px] text-[#7C6861] tabular-nums">
                        {aRt.unlocked
                          ? `好感 Lv.${aRt.friendshipLevel} · ${
                              aRt.currentMap === 'outdoor'
                                ? '庭園'
                                : aRt.currentMap === 'indoor'
                                  ? '大宅 1F'
                                  : aRt.currentMap === 'indoor_2f'
                                    ? '大宅 2F'
                                    : '星圖室 B1'
                            }`
                          : '尚未入住'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Detail Sheet */}
            <div className="flex-1 p-5 space-y-5 overflow-y-auto washi-scroll">
              <div className="flex flex-col sm:flex-row gap-5 items-start">
                <div className="w-40 h-40 sm:w-48 sm:h-48 rounded-2xl overflow-hidden border border-[#8A6C60]/18 bg-[#FAF4EC] shrink-0 mx-auto sm:mx-0">
                  {!imgFailed[def.id] ? (
                    <img
                      src={def.portraitUrl}
                      alt={def.name}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setImgFailed((prev) => ({ ...prev, [def.id]: true }))
                      }
                      className={`w-full h-full object-cover ${
                        rt.unlocked ? '' : 'grayscale contrast-75 opacity-35'
                      }`}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xl font-bold">
                      {def.name}
                    </div>
                  )}
                </div>

                <div className="flex-1 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div>
                      <h3 className="font-display text-xl font-bold text-[#4A3B36]">
                        {rt.unlocked ? def.name : '尚未相遇的小夥伴'}
                      </h3>
                      <p className="text-xs text-[#7C6861] mt-0.5">
                        {def.speciesLabel} · {def.title}
                      </p>
                    </div>
                    {rt.unlocked && (
                      <button
                        onClick={() => {
                          onClose();
                          onTalkToAnimal(def.id);
                        }}
                        className="px-3.5 py-2 rounded-xl bg-[#E08294] hover:bg-[#D17083] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        開啟對話
                      </button>
                    )}
                  </div>

                  {!rt.unlocked ? (
                    <div className="p-4 rounded-2xl bg-[#FAF0E6] border border-[#E08294]/30 space-y-1">
                      <div className="text-xs font-bold text-[#C8697E]">入住招募線索</div>
                      <p className="text-sm text-[#4A3B36] leading-relaxed">
                        {def.recruitHint}
                      </p>
                    </div>
                  ) : (
                    <>
                      <p className="text-sm text-[#5A4943] leading-relaxed">{def.bio}</p>
                      <div className="text-xs text-[#7C6861] space-y-1 pt-1">
                        <div>
                          <span className="font-semibold text-[#4A3B36]">個性：</span>
                          {def.personality}
                        </div>
                        <div>
                          <span className="font-semibold text-[#4A3B36]">喜好線索：</span>
                          {def.favoriteHint}
                        </div>
                        <div>
                          <span className="font-semibold text-[#4A3B36]">外出採集專長：</span>
                          {def.foragePool
                            .map((f) => ITEMS[f.itemId]?.name ?? f.itemId)
                            .join('、')}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Return Gift Milestones */}
              {rt.unlocked && (
                <div className="space-y-2.5 pt-2 border-t border-[#8A6C60]/12">
                  <h4 className="text-xs font-bold text-[#6E5952] flex items-center gap-1.5">
                    <Sparkles size={14} className="text-[#DFAF52]" /> 好感度回禮里程碑
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {def.returnGifts.map((rg) => {
                      const claimed = rt.claimedReturnLevels.includes(rg.level);
                      return (
                        <div
                          key={rg.level}
                          className={`p-3 rounded-2xl border text-xs flex items-center justify-between gap-2 ${
                            claimed
                              ? 'bg-[#EEF5E9] border-[#86A377]/35'
                              : 'bg-[#FAF4EC] border-[#8A6C60]/12'
                          }`}
                        >
                          <div className="space-y-0.5">
                            <div className="font-semibold text-[#4A3B36] flex items-center gap-1">
                              <Heart size={12} className="text-[#E08294]" /> Lv.{rg.level} 回禮
                            </div>
                            <div className="text-[#7C6861]">
                              {rg.rewardItems
                                .map((r) => `${ITEMS[r.itemId]?.name ?? r.itemId} ×${r.count}`)
                                .join(' · ')}
                            </div>
                          </div>
                          <span className="text-[11px] font-medium text-[#5A754A] shrink-0">
                            {claimed ? '已領取' : '未達成'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Quests View */
          <div className="p-5 overflow-y-auto washi-scroll space-y-3">
            {QUESTS.map((q) => {
              const done = state.completedQuestIds.includes(q.id);
              return (
                <div
                  key={q.id}
                  className={`p-4 rounded-2xl border flex items-start justify-between gap-4 ${
                    done
                      ? 'bg-[#EEF5E9] border-[#86A377]/35'
                      : 'bg-[#FAF4EC] border-[#8A6C60]/16'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      {done && <CheckCircle2 size={16} className="text-[#6E905D]" />}
                      <h3 className="font-display text-sm font-bold text-[#4A3B36]">
                        {q.title}
                      </h3>
                      {q.unlocksAnimalId && (
                        <span className="text-xs text-[#C8697E]">
                          · 招募 {ANIMALS[q.unlocksAnimalId].name}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#6B5852] leading-relaxed">{q.description}</p>
                    <div className="text-[11px] text-[#7C6861] pt-0.5">
                      完成獎勵：
                      {q.rewardItems
                        .map((r) => `${ITEMS[r.itemId]?.name ?? r.itemId} ×${r.count}`)
                        .join('、')}
                    </div>
                  </div>
                  <span
                    className={`text-xs font-semibold whitespace-nowrap shrink-0 ${
                      done ? 'text-[#547244]' : 'text-[#C8697E]'
                    }`}
                  >
                    {done ? '已完成' : '進行中'}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
