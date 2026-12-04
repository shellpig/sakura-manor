import { ANIMAL_ORDER, createInitialSaveState } from './catalog';
import type { AnimalId, AnimalRuntimeState, EstateSaveState } from './types';

const STORAGE_KEY = 'sakura_manor_save_v1';

/**
 * Abstract repository interface so the app currently persists locally
 * and can later swap in a Google Auth + Firestore CloudSaveRepository
 * with zero changes to game loop or UI state handlers.
 */
export interface SaveRepository {
  readonly mode: 'local' | 'cloud';
  load(): Promise<EstateSaveState>;
  save(state: EstateSaveState): Promise<void>;
  reset(): Promise<EstateSaveState>;
  exportJson(state: EstateSaveState): string;
  importJson(raw: string): Promise<EstateSaveState>;
}

function hydrateState(parsed: Partial<EstateSaveState>): EstateSaveState {
  const base = createInitialSaveState();
  const hydratedAnimals = {} as Record<AnimalId, AnimalRuntimeState>;
  for (const id of ANIMAL_ORDER) {
    const savedAnimal = parsed.animals?.[id];
    hydratedAnimals[id] = {
      ...base.animals[id],
      ...(savedAnimal ?? {}),
      equipped: {
        ...base.animals[id].equipped,
        ...(savedAnimal?.equipped ?? {}),
      },
    };
  }
  return {
    ...base,
    ...parsed,
    schemaVersion: base.schemaVersion,
    account: {
      ...base.account,
      ...(parsed.account ?? {}),
    },
    player: {
      ...base.player,
      ...(parsed.player ?? {}),
      equipped: {
        ...base.player.equipped,
        ...(parsed.player?.equipped ?? {}),
      },
      posByMap: {
        ...base.player.posByMap,
        ...(parsed.player?.posByMap ?? {}),
      },
    },
    animals: hydratedAnimals,
    inventory: {
      ...(parsed.inventory ?? base.inventory),
    },
    placedItems: Array.isArray(parsed.placedItems)
      ? parsed.placedItems
      : base.placedItems,
    hiddenPresetIds: Array.isArray(parsed.hiddenPresetIds)
      ? parsed.hiddenPresetIds
      : base.hiddenPresetIds,
    completedQuestIds: Array.isArray(parsed.completedQuestIds)
      ? parsed.completedQuestIds
      : base.completedQuestIds,
  };
}

export class LocalStorageSaveRepository implements SaveRepository {
  readonly mode = 'local' as const;

  async load(): Promise<EstateSaveState> {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return createInitialSaveState();
      const parsed = JSON.parse(raw) as Partial<EstateSaveState>;
      return hydrateState(parsed);
    } catch {
      return createInitialSaveState();
    }
  }

  async save(state: EstateSaveState): Promise<void> {
    try {
      const payload: EstateSaveState = {
        ...state,
        updatedAt: new Date().toISOString(),
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }

  async reset(): Promise<EstateSaveState> {
    const fresh = createInitialSaveState();
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // Ignore
    }
    return fresh;
  }

  exportJson(state: EstateSaveState): string {
    return JSON.stringify(
      {
        ...state,
        updatedAt: new Date().toISOString(),
      },
      null,
      2
    );
  }

  async importJson(raw: string): Promise<EstateSaveState> {
    const parsed = JSON.parse(raw) as Partial<EstateSaveState>;
    if (!parsed || typeof parsed !== 'object' || !parsed.animals || !parsed.player) {
      throw new Error('存檔格式不正確，請確認為粉櫻莊園匯出的 JSON 檔案。');
    }
    const hydrated = hydrateState(parsed);
    await this.save(hydrated);
    return hydrated;
  }
}

export const defaultSaveRepository: SaveRepository = new LocalStorageSaveRepository();
