import { useCallback, useEffect, useRef, useState } from 'react';
import { BuildBar } from './components/BuildBar';
import { DialogueModal } from './components/DialogueModal';
import { EncyclopediaModal } from './components/EncyclopediaModal';
import { GameHUD } from './components/GameHUD';
import { InventoryModal, SaveModal } from './components/InventoryAndSaveModals';
import { MobileControls } from './components/MobileControls';
import { WardrobeModal } from './components/WardrobeModal';
import { WorkbenchModal } from './components/WorkbenchModal';
import { cozyAudio } from './game/audio';
import {
  ANIMAL_ORDER,
  ANIMALS,
  createInitialSaveState,
  getLevelForXp,
  ITEMS,
  PRESET_FURNITURE,
  QUESTS,
} from './game/catalog';
import { defaultSaveRepository } from './game/saveRepository';
import { EstateEngine, type BuildModeConfig } from './game/three/EstateEngine';
import {
  isIndoorMap,
  type AnimalId,
  type CosmeticSlot,
  type CraftRecipe,
  type EstateSaveState,
  type MapId,
  type NearbyInteractable,
  type ProjectedBubble,
  type TimeOfDay,
  type ToastNotice,
} from './game/types';

type ActiveModal =
  | null
  | { kind: 'dialogue'; animalId: AnimalId; mode: 'welcome' | 'chat' }
  | { kind: 'workbench' }
  | { kind: 'wardrobe'; target: 'player' | AnimalId }
  | { kind: 'encyclopedia' }
  | { kind: 'inventory' }
  | { kind: 'save' };

const TIME_ORDER: TimeOfDay[] = ['morning', 'noon', 'sunset', 'night'];

function formatClock(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString('zh-TW', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
  } catch {
    return '';
  }
}

export default function App() {
  const [state, setState] = useState<EstateSaveState>(() => createInitialSaveState());
  const [loaded, setLoaded] = useState(false);
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [hudCollapsed, setHudCollapsed] = useState(false);
  const [muted, setMuted] = useState(false);
  const [mapFading, setMapFading] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  const [touchControlsEnabled, setTouchControlsEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 820
    );
  });

  const [buildConfig, setBuildConfig] = useState<BuildModeConfig>({
    active: false,
    mode: 'place',
    selectedItemId: null,
    rotation: 0,
  });

  const [bubbles, setBubbles] = useState<ProjectedBubble[]>([]);
  const [nearby, setNearby] = useState<NearbyInteractable | null>(null);
  const [currentRoomName, setCurrentRoomName] = useState<string>('戶外庭園');

  const canvasMountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<EstateEngine | null>(null);
  const bubbleDomMapRef = useRef<Map<string, HTMLElement>>(new Map());
  const stateRef = useRef<EstateSaveState>(state);
  stateRef.current = state;

  const registerBubbleRef = useCallback((id: string, el: HTMLButtonElement | null) => {
    if (el) {
      bubbleDomMapRef.current.set(id, el);
    } else {
      bubbleDomMapRef.current.delete(id);
    }
  }, []);

  const pushToast = useCallback(
    (title: string, detail?: string, tone: ToastNotice['tone'] = 'sakura') => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), { id, title, detail, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  // 1. Quest evaluator (checks recruitment & estate progression milestones)
  const evaluateQuests = useCallback(
    (draft: EstateSaveState): {
      nextState: EstateSaveState;
      newlyRecruited: AnimalId | null;
      completedTitles: string[];
    } => {
      const completed = new Set(draft.completedQuestIds);
      const nextInventory = { ...draft.inventory };
      const nextPlayerOwned = [...draft.player.ownedCosmetics];
      const nextAnimals = { ...draft.animals };
      let newlyRecruited: AnimalId | null = null;
      const completedTitles: string[] = [];

      const outdoorHas = (itemId: string) =>
        draft.placedItems.some((p) => p.mapId === 'outdoor' && p.itemId === itemId);
      const indoorCount = draft.placedItems.filter((p) => isIndoorMap(p.mapId)).length;
      const b1Count = draft.placedItems.filter((p) => p.mapId === 'indoor_b1').length;

      for (const q of QUESTS) {
        if (completed.has(q.id)) continue;
        let met = false;
        if (q.id === 'quest_first_harvest' && draft.totalHarvests >= 1) met = true;
        if (q.id === 'recruit_zilan' && outdoorHas('sakura_flowerbed')) met = true;
        if (q.id === 'recruit_xixi' && outdoorHas('starlight_pond')) met = true;
        if (q.id === 'recruit_senyu' && indoorCount >= 2) met = true;
        if (
          q.id === 'recruit_taorong' &&
          (outdoorHas('sakura_gazebo') || outdoorHas('tea_parasol_set'))
        ) {
          met = true;
        }
        if (q.id === 'recruit_xingyu' && b1Count >= 1) met = true;
        if (q.id === 'quest_friendship_bloom' && draft.totalGiftsGiven >= 3) met = true;

        if (met) {
          completed.add(q.id);
          completedTitles.push(q.title);
          for (const rw of q.rewardItems) {
            const def = ITEMS[rw.itemId];
            if (def?.category === 'player_cosmetic') {
              if (!nextPlayerOwned.includes(rw.itemId)) nextPlayerOwned.push(rw.itemId);
            } else {
              nextInventory[rw.itemId] = (nextInventory[rw.itemId] ?? 0) + rw.count;
            }
          }
          if (q.unlocksAnimalId && !nextAnimals[q.unlocksAnimalId].unlocked) {
            const unlockedId = q.unlocksAnimalId;
            const homeMap: MapId =
              unlockedId === 'xingyu'
                ? 'indoor_b1'
                : unlockedId === 'senyu'
                  ? 'indoor'
                  : 'outdoor';
            nextAnimals[unlockedId] = {
              ...nextAnimals[unlockedId],
              unlocked: true,
              currentMap: homeMap,
            };
            newlyRecruited = unlockedId;
          }
        }
      }

      if (completedTitles.length === 0) {
        return { nextState: draft, newlyRecruited: null, completedTitles: [] };
      }

      return {
        nextState: {
          ...draft,
          inventory: nextInventory,
          player: { ...draft.player, ownedCosmetics: nextPlayerOwned },
          animals: nextAnimals,
          completedQuestIds: Array.from(completed),
        },
        newlyRecruited,
        completedTitles,
      };
    },
    []
  );

  // 2. Load saved state from SaveRepository on startup
  useEffect(() => {
    let active = true;
    defaultSaveRepository.load().then((saved) => {
      if (!active) return;
      const evaluated = evaluateQuests(saved);
      setState(evaluated.nextState);
      setLastSavedAt(formatClock(evaluated.nextState.updatedAt));
      setLoaded(true);
      if (evaluated.newlyRecruited) {
        const recId = evaluated.newlyRecruited;
        pushToast(
          `新夥伴「${ANIMALS[recId].name}」來訪莊園！`,
          '既有的莊園佈置吸引了新夥伴入住，快去和牠打招呼吧！',
          'sakura'
        );
      }
    });
    return () => {
      active = false;
    };
  }, [evaluateQuests, pushToast]);

  // 3. Smooth Map & Floor Switching (Outdoor <-> 1F / 2F / B1 of Grand Manor)
  const switchMap = useCallback(
    (targetMap: MapId, targetSpawn?: { x: number; z: number }) => {
      if (stateRef.current.activeMap === targetMap) return;
      cozyAudio.playDoor();
      setMapFading(true);
      setBuildConfig((prev) => ({
        ...prev,
        active: false,
        selectedItemId: null,
      }));
      window.setTimeout(() => {
        setState((prev) => ({
          ...prev,
          activeMap: targetMap,
          player: targetSpawn
            ? {
                ...prev.player,
                posByMap: {
                  ...prev.player.posByMap,
                  [targetMap]: targetSpawn,
                },
              }
            : prev.player,
        }));
        window.setTimeout(() => setMapFading(false), 180);
      }, 180);
    },
    []
  );

  // 4. Handlers wired into Three.js engine via stable callbacks
  const handlePlaceItem = useCallback(
    (itemId: string, gridX: number, gridZ: number, rotation: number) => {
      cozyAudio.playPlace();
      let recruited: AnimalId | null = null;
      let completedList: string[] = [];

      setState((prev) => {
        const have = prev.inventory[itemId] ?? 0;
        if (have <= 0) return prev;
        const nextInv = { ...prev.inventory, [itemId]: have - 1 };
        const nextPlaced = [
          ...prev.placedItems,
          {
            instanceId: `p_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            itemId,
            mapId: prev.activeMap,
            gridX,
            gridZ,
            rotation,
          },
        ];
        const evaluated = evaluateQuests({
          ...prev,
          inventory: nextInv,
          placedItems: nextPlaced,
        });
        recruited = evaluated.newlyRecruited;
        completedList = evaluated.completedTitles;
        return evaluated.nextState;
      });

      // Clear selected item if none left
      window.setTimeout(() => {
        const remain = stateRef.current.inventory[itemId] ?? 0;
        if (remain <= 0) {
          setBuildConfig((prev) => ({ ...prev, selectedItemId: null }));
        }
        if (completedList.length > 0) {
          cozyAudio.playCelebrate();
          pushToast(`任務完成：${completedList[0]}`, '獎勵已自動放進包包！', 'sage');
        }
        if (recruited) {
          const animalId = recruited;
          setBuildConfig((prev) => ({ ...prev, active: false, selectedItemId: null }));
          pushToast(
            `新夥伴入住！${ANIMALS[animalId].name} 來到莊園了`,
            '快來看看牠帶來的初遇劇情！',
            'sakura'
          );
          setActiveModal({ kind: 'dialogue', animalId, mode: 'welcome' });
        }
      }, 60);
    },
    [evaluateQuests, pushToast]
  );

  const handleRotatePlacedItem = useCallback((instanceId: string) => {
    cozyAudio.playTap();
    setState((prev) => ({
      ...prev,
      placedItems: prev.placedItems.map((p) =>
        p.instanceId === instanceId ? { ...p, rotation: (p.rotation + 1) % 4 } : p
      ),
    }));
  }, []);

  const handleRotatePreview = useCallback(() => {
    cozyAudio.playTap();
    setBuildConfig((prev) => ({
      ...prev,
      rotation: (prev.rotation + 1) % 4,
    }));
  }, []);

  const handleRemovePlacedItem = useCallback(
    (instanceId: string) => {
      cozyAudio.playTap();
      setState((prev) => {
        const found = prev.placedItems.find((p) => p.instanceId === instanceId);
        if (!found) return prev;
        return {
          ...prev,
          placedItems: prev.placedItems.filter((p) => p.instanceId !== instanceId),
          inventory: {
            ...prev.inventory,
            [found.itemId]: (prev.inventory[found.itemId] ?? 0) + 1,
          },
        };
      });
      pushToast('已收回至莊園包包', '可隨時重新挑選位置擺放');
    },
    [pushToast]
  );

  const handleRemovePresetItem = useCallback(
    (presetId: string) => {
      const def = PRESET_FURNITURE[presetId];
      if (!def) return;
      cozyAudio.playTap();
      setState((prev) => {
        if (prev.hiddenPresetIds.includes(presetId)) return prev;
        return {
          ...prev,
          hiddenPresetIds: [...prev.hiddenPresetIds, presetId],
          inventory: {
            ...prev.inventory,
            [def.itemId]: (prev.inventory[def.itemId] ?? 0) + 1,
          },
        };
      });
      pushToast(
        `已收回「${def.name}」至包包`,
        '可自由重新擺放，或點「恢復預設」放回原位'
      );
    },
    [pushToast]
  );

  const handleRestorePresets = useCallback(
    (presetIds: string[]) => {
      if (presetIds.length === 0) return;
      cozyAudio.playPlace();
      setState((prev) => {
        const nextHidden = new Set(prev.hiddenPresetIds);
        const nextInventory = { ...prev.inventory };
        const nextPlaced = [...prev.placedItems];
        let restoredCount = 0;

        for (const presetId of presetIds) {
          if (!nextHidden.has(presetId)) continue;
          const def = PRESET_FURNITURE[presetId];
          if (!def) continue;
          nextHidden.delete(presetId);
          restoredCount += 1;

          if ((nextInventory[def.itemId] ?? 0) > 0) {
            nextInventory[def.itemId] -= 1;
            if (nextInventory[def.itemId] <= 0) {
              delete nextInventory[def.itemId];
            }
          } else {
            // If player re-placed this preset furniture elsewhere, reclaim one matching placed copy
            let matchIdx = -1;
            for (let i = nextPlaced.length - 1; i >= 0; i--) {
              if (nextPlaced[i].itemId === def.itemId && nextPlaced[i].mapId === def.mapId) {
                matchIdx = i;
                break;
              }
            }
            if (matchIdx === -1) {
              for (let i = nextPlaced.length - 1; i >= 0; i--) {
                if (nextPlaced[i].itemId === def.itemId) {
                  matchIdx = i;
                  break;
                }
              }
            }
            if (matchIdx !== -1) {
              nextPlaced.splice(matchIdx, 1);
            }
          }
        }

        if (restoredCount === 0) return prev;
        return {
          ...prev,
          hiddenPresetIds: Array.from(nextHidden),
          inventory: nextInventory,
          placedItems: nextPlaced,
        };
      });
      if (presetIds.length === 1) {
        const name = PRESET_FURNITURE[presetIds[0]]?.name || '預設家具';
        pushToast(`已恢復預設擺設：${name}`, '家具已回到原本位置', 'sage');
      } else {
        pushToast(`已恢復 ${presetIds.length} 件預設擺設`, '選取的家具已回到原本位置', 'sage');
      }
    },
    [pushToast]
  );

  const engineCallbacksRef = useRef({
    onAnimalClick: (animalId: AnimalId) => {
      cozyAudio.playTap();
      setActiveModal({ kind: 'dialogue', animalId, mode: 'chat' });
    },
    onPortalClick: (targetMap: MapId, targetSpawn?: { x: number; z: number }) => {
      switchMap(targetMap, targetSpawn);
    },
    onWorkbenchClick: () => {
      cozyAudio.playTap();
      setActiveModal({ kind: 'workbench' });
    },
    onPlaceItem: handlePlaceItem,
    onRotatePlacedItem: handleRotatePlacedItem,
    onRotatePreview: handleRotatePreview,
    onRemovePlacedItem: handleRemovePlacedItem,
    onRemovePresetItem: handleRemovePresetItem,
  });

  engineCallbacksRef.current.onPortalClick = switchMap;
  engineCallbacksRef.current.onPlaceItem = handlePlaceItem;
  engineCallbacksRef.current.onRotatePlacedItem = handleRotatePlacedItem;
  engineCallbacksRef.current.onRotatePreview = handleRotatePreview;
  engineCallbacksRef.current.onRemovePlacedItem = handleRemovePlacedItem;
  engineCallbacksRef.current.onRemovePresetItem = handleRemovePresetItem;

  // 5. Mount Three.js WebGL 2 Engine ONCE inside dedicated isolated ref container
  useEffect(() => {
    if (!loaded || !canvasMountRef.current || engineRef.current) return;

    const engine = new EstateEngine(canvasMountRef.current, stateRef.current, {
      onAnimalClick: (id) => engineCallbacksRef.current.onAnimalClick(id),
      onPortalClick: (m, sp) => engineCallbacksRef.current.onPortalClick(m, sp),
      onWorkbenchClick: () => engineCallbacksRef.current.onWorkbenchClick(),
      onPlaceItem: (itemId, gx, gz, rot) =>
        engineCallbacksRef.current.onPlaceItem(itemId, gx, gz, rot),
      onRotatePlacedItem: (instId) =>
        engineCallbacksRef.current.onRotatePlacedItem(instId),
      onRotatePreview: () => engineCallbacksRef.current.onRotatePreview(),
      onRemovePlacedItem: (instId) =>
        engineCallbacksRef.current.onRemovePlacedItem(instId),
      onRemovePresetItem: (presetId) =>
        engineCallbacksRef.current.onRemovePresetItem(presetId),
      onHudUpdate: (nextBubbles, nextNearby, nextRoomName) => {
        setBubbles(nextBubbles);
        setNearby(nextNearby);
        setCurrentRoomName(nextRoomName);
      },
      onPlayerPosChange: (mapId, x, z) => {
        setState((prev) => ({
          ...prev,
          player: {
            ...prev.player,
            posByMap: {
              ...prev.player.posByMap,
              [mapId]: { x: Number(x.toFixed(2)), z: Number(z.toFixed(2)) },
            },
          },
        }));
      },
      onContextLost: (lost) => setContextLost(lost),
    });
    engine.setBubbleDomMap(bubbleDomMapRef.current);
    engineRef.current = engine;

    if (!stateRef.current.introSeen) {
      pushToast(
        '歡迎來到粉櫻莊園！',
        '點擊「雷米」領取第一份採集素材，或在工作台製作花圃吸引新夥伴。',
        'sakura'
      );
      setState((prev) => ({ ...prev, introSeen: true }));
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [loaded, pushToast]);

  // 6. Sync React game state & build config into Three.js engine without remounting
  useEffect(() => {
    engineRef.current?.syncState(state);
  }, [state]);

  useEffect(() => {
    engineRef.current?.setBuildConfig(buildConfig);
  }, [buildConfig]);

  // 7. Automatic Time-Based Foraging Simulation (every 1s)
  useEffect(() => {
    if (!loaded) return;
    const timer = window.setInterval(() => {
      const returnedNames: string[] = [];
      setState((prev) => {
        let changed = false;
        const nextAnimals = { ...prev.animals };

        for (const id of ANIMAL_ORDER) {
          const rt = prev.animals[id];
          if (!rt.unlocked) continue;
          const def = ANIMALS[id];
          const readyCount = Object.values(rt.readyLoot).reduce((s, n) => s + n, 0);

          // If backpack waiting loot is already generous, let animal stay happily wandering
          if (rt.activity === 'wandering' && readyCount >= 8) continue;

          const nextTimer = rt.activityTimerSec - 1;
          changed = true;

          if (nextTimer <= 0) {
            if (rt.activity === 'wandering') {
              // Go out foraging for 10 seconds!
              nextAnimals[id] = {
                ...rt,
                activity: 'foraging',
                activityTimerSec: 10,
              };
            } else {
              // Return from foraging with fresh materials!
              const nextLoot = { ...rt.readyLoot };
              const pickCount = 2;
              for (let i = 0; i < pickCount; i++) {
                const entry =
                  def.foragePool[Math.floor(Math.random() * def.foragePool.length)];
                const amt =
                  entry.min +
                  Math.floor(Math.random() * (entry.max - entry.min + 1));
                nextLoot[entry.itemId] = (nextLoot[entry.itemId] ?? 0) + amt;
              }
              nextAnimals[id] = {
                ...rt,
                activity: 'wandering',
                activityTimerSec: def.forageIntervalSec,
                readyLoot: nextLoot,
              };
              returnedNames.push(def.name);
            }
          } else {
            nextAnimals[id] = {
              ...rt,
              activityTimerSec: nextTimer,
            };
          }
        }

        return changed ? { ...prev, animals: nextAnimals } : prev;
      });

      if (returnedNames.length > 0) {
        pushToast(
          `${returnedNames.join('、')} 外出採集回來了！`,
          '點擊頭頂氣泡對話即可收進莊園包包。',
          'sage'
        );
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [loaded, pushToast]);

  // 8. Debounced Local Auto-Save
  useEffect(() => {
    if (!loaded) return;
    const id = window.setTimeout(() => {
      defaultSaveRepository.save(state).then(() => {
        setLastSavedAt(formatClock(new Date().toISOString()));
      });
    }, 900);
    return () => window.clearTimeout(id);
  }, [state, loaded]);

  // Keyboard shortcut H to collapse/expand HUD
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA'
      ) {
        return;
      }
      if (e.code === 'KeyH') {
        setHudCollapsed((v) => !v);
      } else if (e.code === 'Escape') {
        if (activeModal) {
          setActiveModal(null);
          engineRef.current?.setCameraFocus(null, 14.5);
        } else if (buildConfig.active) {
          setBuildConfig((prev) => ({ ...prev, active: false, selectedItemId: null }));
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeModal, buildConfig.active]);

  // === Gameplay Action Handlers ===

  const handleHarvestAnimal = useCallback(
    (animalId: AnimalId) => {
      cozyAudio.playHarvest();
      engineRef.current?.triggerHeartBurst(animalId);
      let completedList: string[] = [];

      setState((prev) => {
        const rt = prev.animals[animalId];
        const nextInv = { ...prev.inventory };
        for (const [itemId, cnt] of Object.entries(rt.readyLoot)) {
          if (cnt > 0) nextInv[itemId] = (nextInv[itemId] ?? 0) + cnt;
        }
        const evaluated = evaluateQuests({
          ...prev,
          inventory: nextInv,
          totalHarvests: prev.totalHarvests + 1,
          animals: {
            ...prev.animals,
            [animalId]: {
              ...rt,
              readyLoot: {},
              chatCount: rt.chatCount + 1,
            },
          },
        });
        completedList = evaluated.completedTitles;
        return evaluated.nextState;
      });

      pushToast(`已收取 ${ANIMALS[animalId].name} 的採集素材！`, '可以到工作台製作設施或禮物囉', 'sage');
      window.setTimeout(() => {
        if (completedList.length > 0) {
          cozyAudio.playCelebrate();
          pushToast(`任務完成：${completedList[0]}`, '額外建材獎勵已入袋！', 'amber');
        }
      }, 80);
    },
    [evaluateQuests, pushToast]
  );

  const handleGiveGift = useCallback(
    (animalId: AnimalId, itemId: string) => {
      const def = ANIMALS[animalId];
      const item = ITEMS[itemId];
      const isFavorite = def.favoriteGifts.includes(itemId);
      const xpGain = isFavorite ? 25 : 12;

      const cur = stateRef.current.animals[animalId];
      const nextXp = cur.friendshipXp + xpGain;
      const newLevel = getLevelForXp(nextXp);
      const leveledUp = newLevel > cur.friendshipLevel;

      const nextClaimed = [...cur.claimedReturnLevels];
      let returnGift:
        | { message: string; rewards: { itemId: string; count: number }[] }
        | undefined;

      for (const rg of def.returnGifts) {
        if (newLevel >= rg.level && !nextClaimed.includes(rg.level)) {
          nextClaimed.push(rg.level);
          returnGift = { message: rg.message, rewards: rg.rewardItems };
        }
      }

      const isWearable = item?.category === 'animal_cosmetic' && Boolean(item.cosmeticSlot);
      cozyAudio.playGift();
      if (leveledUp) cozyAudio.playCelebrate();
      engineRef.current?.triggerHeartBurst(animalId);

      setState((prev) => {
        const have = prev.inventory[itemId] ?? 0;
        if (have <= 0) return prev;
        const nextInv = { ...prev.inventory, [itemId]: have - 1 };
        const nextPlayerOwned = [...prev.player.ownedCosmetics];

        if (returnGift) {
          for (const rw of returnGift.rewards) {
            const rDef = ITEMS[rw.itemId];
            if (rDef?.category === 'player_cosmetic') {
              if (!nextPlayerOwned.includes(rw.itemId)) nextPlayerOwned.push(rw.itemId);
            } else {
              nextInv[rw.itemId] = (nextInv[rw.itemId] ?? 0) + rw.count;
            }
          }
        }

        const rt = prev.animals[animalId];
        const nextOwnedCosmetics = isWearable
          ? Array.from(new Set([...rt.ownedCosmetics, itemId]))
          : rt.ownedCosmetics;
        const nextEquipped = { ...rt.equipped };
        if (isWearable && item.cosmeticSlot) {
          if (item.cosmeticSlot === 'outfit') nextEquipped.outfitId = itemId;
          if (item.cosmeticSlot === 'hat') nextEquipped.hatId = itemId;
          if (item.cosmeticSlot === 'accessory') nextEquipped.accessoryId = itemId;
        }

        const evaluated = evaluateQuests({
          ...prev,
          inventory: nextInv,
          totalGiftsGiven: prev.totalGiftsGiven + 1,
          player: { ...prev.player, ownedCosmetics: nextPlayerOwned },
          animals: {
            ...prev.animals,
            [animalId]: {
              ...rt,
              friendshipXp: nextXp,
              friendshipLevel: newLevel,
              claimedReturnLevels: nextClaimed,
              ownedCosmetics: nextOwnedCosmetics,
              equipped: nextEquipped,
              chatCount: rt.chatCount + 1,
            },
          },
        });
        return evaluated.nextState;
      });

      return {
        isFavorite,
        xpGain,
        leveledUp,
        newLevel,
        returnGift,
        equippedWearable: isWearable,
      };
    },
    [evaluateQuests]
  );

  const handleCraft = useCallback(
    (recipe: CraftRecipe) => {
      const resultItem = ITEMS[recipe.resultItemId];
      if (!resultItem) return;
      cozyAudio.playCraft();

      setState((prev) => {
        const ok = recipe.ingredients.every(
          (ing) => (prev.inventory[ing.itemId] ?? 0) >= ing.count
        );
        if (!ok) return prev;
        const nextInv = { ...prev.inventory };
        for (const ing of recipe.ingredients) {
          nextInv[ing.itemId] = (nextInv[ing.itemId] ?? 0) - ing.count;
        }

        const nextPlayerOwned = [...prev.player.ownedCosmetics];
        if (resultItem.category === 'player_cosmetic') {
          if (!nextPlayerOwned.includes(resultItem.id)) {
            nextPlayerOwned.push(resultItem.id);
          }
        } else {
          nextInv[resultItem.id] = (nextInv[resultItem.id] ?? 0) + recipe.resultCount;
        }

        return {
          ...prev,
          inventory: nextInv,
          player: { ...prev.player, ownedCosmetics: nextPlayerOwned },
        };
      });

      pushToast(
        `製作完成：${resultItem.name}${recipe.resultCount > 1 ? ` ×${recipe.resultCount}` : ''}`,
        resultItem.category === 'player_cosmetic'
          ? '已收進換裝預覽室，隨時可以試穿！'
          : resultItem.category === 'outdoor_facility' ||
              resultItem.category === 'indoor_furniture'
            ? '開啟「建造擺設」就能擺在莊園裡喔！'
            : '已放入莊園包包！',
        'amber'
      );
    },
    [pushToast]
  );

  const handleOpenWardrobe = useCallback((target: 'player' | AnimalId = 'player') => {
    cozyAudio.playTap();
    setBuildConfig((prev) => ({ ...prev, active: false, selectedItemId: null }));
    if (target !== 'player') {
      const animalMap = stateRef.current.animals[target].currentMap;
      if (animalMap !== stateRef.current.activeMap) {
        setState((prev) => ({ ...prev, activeMap: animalMap }));
      }
    }
    setActiveModal({ kind: 'wardrobe', target });
    engineRef.current?.setCameraFocus(target, 7.6);
  }, []);

  const handleCloseWardrobe = useCallback(() => {
    setActiveModal(null);
    engineRef.current?.setCameraFocus(null, 14.5);
  }, []);

  const handleEquipPlayer = useCallback((slot: CosmeticSlot, itemId: string | null) => {
    cozyAudio.playTap();
    setState((prev) => ({
      ...prev,
      player: {
        ...prev.player,
        equipped: {
          ...prev.player.equipped,
          outfitId:
            slot === 'outfit' ? itemId ?? prev.player.equipped.outfitId : prev.player.equipped.outfitId,
          hatId: slot === 'hat' ? itemId : prev.player.equipped.hatId,
          accessoryId: slot === 'accessory' ? itemId : prev.player.equipped.accessoryId,
        },
      },
    }));
  }, []);

  const handleEquipAnimal = useCallback(
    (animalId: AnimalId, slot: CosmeticSlot, itemId: string | null) => {
      cozyAudio.playTap();
      setState((prev) => ({
        ...prev,
        animals: {
          ...prev.animals,
          [animalId]: {
            ...prev.animals[animalId],
            equipped: {
              ...prev.animals[animalId].equipped,
              outfitId:
                slot === 'outfit' ? itemId : prev.animals[animalId].equipped.outfitId,
              hatId: slot === 'hat' ? itemId : prev.animals[animalId].equipped.hatId,
              accessoryId:
                slot === 'accessory' ? itemId : prev.animals[animalId].equipped.accessoryId,
            },
          },
        },
      }));
    },
    []
  );

  const handleMoveAnimalMap = useCallback(
    (animalId: AnimalId, targetMap: MapId) => {
      cozyAudio.playTap();
      setState((prev) => ({
        ...prev,
        animals: {
          ...prev.animals,
          [animalId]: {
            ...prev.animals[animalId],
            currentMap: targetMap,
            activity: 'wandering',
          },
        },
      }));
      const mapLabel =
        targetMap === 'outdoor'
          ? '戶外庭園'
          : targetMap === 'indoor'
            ? '莊園大宅 1F'
            : targetMap === 'indoor_2f'
              ? '莊園大宅 2F'
              : '地下星圖室 B1';
      pushToast(
        `${ANIMALS[animalId].name} 已移動至${mapLabel}`,
        '切換場景就能看見牠囉！'
      );
    },
    [pushToast]
  );

  const handleEnterBuildMode = useCallback((preselectItemId?: string) => {
    cozyAudio.playTap();
    setActiveModal(null);
    engineRef.current?.setCameraFocus(null, 14.5);
    const neededCat =
      stateRef.current.activeMap === 'outdoor' ? 'outdoor_facility' : 'indoor_furniture';
    const firstOwned =
      preselectItemId ??
      Object.entries(stateRef.current.inventory).find(
        ([id, cnt]) => cnt > 0 && ITEMS[id]?.category === neededCat
      )?.[0] ??
      null;
    setBuildConfig({
      active: true,
      mode: 'place',
      selectedItemId: firstOwned,
      rotation: 0,
    });
  }, []);

  const handleQuickPlaceFromBag = useCallback(
    (itemId: string, requiredMap: MapId) => {
      setActiveModal(null);
      const needsSwitch =
        requiredMap === 'outdoor'
          ? stateRef.current.activeMap !== 'outdoor'
          : !isIndoorMap(stateRef.current.activeMap);
      if (needsSwitch) {
        switchMap(requiredMap);
        window.setTimeout(() => {
          setBuildConfig({
            active: true,
            mode: 'place',
            selectedItemId: itemId,
            rotation: 0,
          });
        }, 260);
      } else {
        handleEnterBuildMode(itemId);
      }
    },
    [handleEnterBuildMode, switchMap]
  );

  const handleClickBubble = useCallback(
    (b: ProjectedBubble) => {
      if (b.kind === 'animal' && b.animalId) {
        cozyAudio.playTap();
        setActiveModal({ kind: 'dialogue', animalId: b.animalId, mode: 'chat' });
      } else if (b.kind === 'portal') {
        const dest = b.targetMap ?? (stateRef.current.activeMap === 'outdoor' ? 'indoor' : 'outdoor');
        switchMap(dest, b.targetSpawn);
      } else if (b.kind === 'workbench') {
        cozyAudio.playTap();
        setActiveModal({ kind: 'workbench' });
      }
    },
    [switchMap]
  );

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#FAF4EC]">
      {/* Isolated WebGL 2 Canvas Container */}
      <div ref={canvasMountRef} className="w-full h-full" />

      {/* Graceful WebGL context recovery overlay */}
      {contextLost && (
        <div className="fixed inset-0 z-50 bg-[#FAF4EC] flex flex-col items-center justify-center gap-3 p-6 text-center">
          <h2 className="font-display text-xl font-bold text-[#4A3B36]">
            3D 畫布暫時中斷，正在重新連線莊園景色…
          </h2>
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 rounded-xl bg-[#E08294] text-white text-sm font-semibold cursor-pointer"
          >
            重新整理莊園
          </button>
        </div>
      )}

      {/* Smooth Dual-Map Fade Transition */}
      <div
        className={`fixed inset-0 z-30 bg-[#FAF4EC] pointer-events-none transition-opacity duration-200 ${
          mapFading ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Core Zero-Occlusion HUD */}
      <GameHUD
        state={state}
        currentRoomName={currentRoomName}
        bubbles={bubbles}
        hudCollapsed={hudCollapsed}
        muted={muted}
        touchControlsEnabled={touchControlsEnabled}
        buildActive={buildConfig.active}
        toasts={toasts}
        onToggleCollapse={() => setHudCollapsed((v) => !v)}
        onToggleMute={() => {
          const next = !muted;
          setMuted(next);
          cozyAudio.setMuted(next);
        }}
        onCycleTimeOfDay={() => {
          cozyAudio.playTap();
          setState((prev) => {
            const idx = TIME_ORDER.indexOf(prev.timeOfDay);
            return { ...prev, timeOfDay: TIME_ORDER[(idx + 1) % TIME_ORDER.length] };
          });
        }}
        onToggleTouchControls={() => setTouchControlsEnabled((v) => !v)}
        onToggleMap={() =>
          switchMap(
            state.activeMap === 'outdoor' ? 'indoor' : 'outdoor',
            state.activeMap === 'outdoor' ? { x: 0, z: 6.2 } : { x: 0, z: -6.2 }
          )
        }
        onSelectFloor={(floorMap) => switchMap(floorMap)}
        onEnterBuildMode={() => handleEnterBuildMode()}
        onOpenWorkbench={() => {
          cozyAudio.playTap();
          setActiveModal({ kind: 'workbench' });
        }}
        onOpenWardrobe={() => handleOpenWardrobe('player')}
        onOpenEncyclopedia={() => {
          cozyAudio.playTap();
          setActiveModal({ kind: 'encyclopedia' });
        }}
        onOpenInventory={() => {
          cozyAudio.playTap();
          setActiveModal({ kind: 'inventory' });
        }}
        onOpenSave={() => {
          cozyAudio.playTap();
          setActiveModal({ kind: 'save' });
        }}
        onClickBubble={handleClickBubble}
        registerBubbleRef={registerBubbleRef}
      />

      {/* Mobile / Touch Virtual Joystick & Contextual Quick Interact */}
      <MobileControls
        visible={touchControlsEnabled && !activeModal && !buildConfig.active && !hudCollapsed}
        nearby={nearby}
        onJoystickMove={(x, y) => engineRef.current?.setJoystickVector(x, y)}
        onQuickInteract={() => engineRef.current?.triggerNearbyInteract()}
        onQuickToggleMap={() =>
          switchMap(
            state.activeMap === 'outdoor' ? 'indoor' : 'outdoor',
            state.activeMap === 'outdoor' ? { x: 0, z: 6.2 } : { x: 0, z: -6.2 }
          )
        }
        onQuickBuild={() => handleEnterBuildMode()}
      />

      {/* Build & Placement Dock */}
      {buildConfig.active && (
        <BuildBar
          activeMap={state.activeMap}
          inventory={state.inventory}
          hiddenPresetIds={state.hiddenPresetIds}
          config={buildConfig}
          onChangeConfig={setBuildConfig}
          onRestorePresets={handleRestorePresets}
          onOpenWorkbench={() => {
            setBuildConfig((prev) => ({ ...prev, active: false, selectedItemId: null }));
            setActiveModal({ kind: 'workbench' });
          }}
        />
      )}

      {/* === Modals === */}
      {activeModal?.kind === 'dialogue' && (
        <DialogueModal
          animalId={activeModal.animalId}
          animalState={state.animals[activeModal.animalId]}
          inventory={state.inventory}
          initialMode={activeModal.mode}
          onClose={() => setActiveModal(null)}
          onHarvest={handleHarvestAnimal}
          onGiveGift={handleGiveGift}
          onMarkStoryRead={(animalId, storyId) => {
            setState((prev) => {
              const rt = prev.animals[animalId];
              if (rt.readStoryIds.includes(storyId)) return prev;
              return {
                ...prev,
                animals: {
                  ...prev.animals,
                  [animalId]: {
                    ...rt,
                    readStoryIds: [...rt.readStoryIds, storyId],
                  },
                },
              };
            });
          }}
          onMoveAnimalMap={handleMoveAnimalMap}
          onOpenWardrobe={(animalId) => handleOpenWardrobe(animalId)}
        />
      )}

      {activeModal?.kind === 'workbench' && (
        <WorkbenchModal
          inventory={state.inventory}
          onClose={() => setActiveModal(null)}
          onCraft={handleCraft}
        />
      )}

      {activeModal?.kind === 'wardrobe' && (
        <WardrobeModal
          state={state}
          initialTarget={activeModal.target}
          onClose={handleCloseWardrobe}
          onSelectFocus={(target) => {
            if (target !== 'player') {
              const targetMap = stateRef.current.animals[target].currentMap;
              if (targetMap !== stateRef.current.activeMap) {
                setState((prev) => ({ ...prev, activeMap: targetMap }));
              }
            }
            engineRef.current?.setCameraFocus(target, 7.6);
          }}
          onEquipPlayer={handleEquipPlayer}
          onEquipAnimal={handleEquipAnimal}
        />
      )}

      {activeModal?.kind === 'encyclopedia' && (
        <EncyclopediaModal
          state={state}
          onClose={() => setActiveModal(null)}
          onTalkToAnimal={(animalId) =>
            setActiveModal({ kind: 'dialogue', animalId, mode: 'chat' })
          }
        />
      )}

      {activeModal?.kind === 'inventory' && (
        <InventoryModal
          inventory={state.inventory}
          activeMap={state.activeMap}
          onClose={() => setActiveModal(null)}
          onQuickPlace={handleQuickPlaceFromBag}
        />
      )}

      {activeModal?.kind === 'save' && (
        <SaveModal
          state={state}
          lastSavedAt={lastSavedAt}
          onClose={() => setActiveModal(null)}
          onManualSave={() => {
            defaultSaveRepository.save(state).then(() => {
              setLastSavedAt(formatClock(new Date().toISOString()));
            });
          }}
          onExportJson={() => defaultSaveRepository.exportJson(state)}
          onImportJson={async (raw) => {
            const restored = await defaultSaveRepository.importJson(raw);
            setState(restored);
            setLastSavedAt(formatClock(restored.updatedAt));
            pushToast('已還原莊園存檔！');
          }}
          onResetSave={async () => {
            const fresh = await defaultSaveRepository.reset();
            setState(fresh);
            setLastSavedAt(formatClock(fresh.updatedAt));
            pushToast('已重置為全新粉櫻莊園！');
          }}
        />
      )}
    </div>
  );
}
