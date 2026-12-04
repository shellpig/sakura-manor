export type MapId = 'outdoor' | 'indoor' | 'indoor_2f' | 'indoor_b1';

export function isIndoorMap(mapId: MapId): boolean {
  return mapId === 'indoor' || mapId === 'indoor_2f' || mapId === 'indoor_b1';
}

export type TimeOfDay = 'morning' | 'noon' | 'sunset' | 'night';

export type AnimalId = 'remi' | 'zilan' | 'xixi' | 'senyu' | 'xingyu' | 'taorong';

export type CosmeticSlot = 'outfit' | 'hat' | 'accessory';

export type ItemCategory =
  | 'material'
  | 'gift'
  | 'outdoor_facility'
  | 'indoor_furniture'
  | 'player_cosmetic'
  | 'animal_cosmetic';

export interface ItemDef {
  id: string;
  name: string;
  category: ItemCategory;
  description: string;
  colorHex: string;
  accentHex?: string;
  /** Only for cosmetic items */
  cosmeticSlot?: CosmeticSlot;
  /** Footprint in grid units (1 or 2) for placeable facilities/furniture */
  gridSize?: [number, number];
  /** Icon key rendered cleanly in UI */
  iconType:
    | 'wood'
    | 'berry'
    | 'cotton'
    | 'petal'
    | 'shell'
    | 'dew'
    | 'moss'
    | 'seed'
    | 'cake'
    | 'tea'
    | 'candy'
    | 'soap'
    | 'wreath'
    | 'flowerbed'
    | 'pond'
    | 'gazebo'
    | 'trellis'
    | 'lantern'
    | 'bench'
    | 'fountain'
    | 'swing'
    | 'windmill'
    | 'parasol'
    | 'sofa'
    | 'table'
    | 'bookshelf'
    | 'fireplace'
    | 'rug'
    | 'plant'
    | 'bed'
    | 'piano'
    | 'gramophone'
    | 'cabinet'
    | 'outfit'
    | 'hat'
    | 'accessory';
}

export interface CraftRecipe {
  id: string;
  resultItemId: string;
  resultCount: number;
  ingredients: { itemId: string; count: number }[];
  category: 'outdoor_facility' | 'indoor_furniture' | 'gift' | 'cosmetic';
}

export interface ReturnGiftDef {
  level: number;
  message: string;
  rewardItems: { itemId: string; count: number }[];
}

export interface StoryChapter {
  id: string;
  title: string;
  requiredLevel: number;
  lines: string[];
}

export interface AnimalDef {
  id: AnimalId;
  name: string;
  title: string;
  speciesLabel: string;
  portraitUrl: string;
  themeColor: string;
  accentColor: string;
  personality: string;
  bio: string;
  recruitHint: string;
  favoriteHint: string;
  favoriteGifts: string[];
  foragePool: { itemId: string; min: number; max: number }[];
  forageIntervalSec: number;
  returnGifts: ReturnGiftDef[];
  welcomeLines: string[];
  dailyLines: string[];
  giftThanksFavorite: string;
  giftThanksNormal: string;
  storyChapters: StoryChapter[];
}

export type AnimalActivity = 'wandering' | 'foraging' | 'returning';

export interface AnimalRuntimeState {
  id: AnimalId;
  unlocked: boolean;
  currentMap: MapId;
  friendshipXp: number;
  friendshipLevel: number;
  claimedReturnLevels: number[];
  readStoryIds: string[];
  ownedCosmetics: string[];
  equipped: {
    outfitId: string | null;
    hatId: string | null;
    accessoryId: string | null;
  };
  activity: AnimalActivity;
  /** Seconds remaining in current activity phase */
  activityTimerSec: number;
  /** Loot collected and waiting for player conversation */
  readyLoot: Record<string, number>;
  chatCount: number;
}

export interface PlacedItem {
  instanceId: string;
  itemId: string;
  mapId: MapId;
  gridX: number;
  gridZ: number;
  rotation: number; // 0, 1, 2, 3 (x 90 deg)
}

export interface QuestDef {
  id: string;
  title: string;
  description: string;
  unlocksAnimalId?: AnimalId;
  rewardItems: { itemId: string; count: number }[];
}

export interface PlayerState {
  name: string;
  ownedCosmetics: string[];
  equipped: {
    outfitId: string;
    hatId: string | null;
    accessoryId: string | null;
  };
  posByMap: Record<MapId, { x: number; z: number }>;
}

/**
 * Future-ready account descriptor designed so LocalStorage can later upgrade
 * seamlessly to Google Sign-In + Firestore cloud sync without changing core game logic.
 */
export interface AccountDescriptor {
  provider: 'local' | 'google';
  uid: string | null;
  displayName: string;
  email: string | null;
}

export interface PresetFurnitureDef {
  id: string;
  mapId: MapId;
  roomName: string;
  name: string;
  itemId: string;
}

export interface EstateSaveState {
  schemaVersion: number;
  updatedAt: string;
  account: AccountDescriptor;
  activeMap: MapId;
  timeOfDay: TimeOfDay;
  autoCycleTime: boolean;
  introSeen: boolean;
  player: PlayerState;
  animals: Record<AnimalId, AnimalRuntimeState>;
  inventory: Record<string, number>;
  placedItems: PlacedItem[];
  hiddenPresetIds: string[];
  completedQuestIds: string[];
  totalGiftsGiven: number;
  totalHarvests: number;
}

export interface ProjectedBubble {
  id: string;
  kind: 'animal' | 'portal' | 'workbench';
  animalId?: AnimalId;
  targetMap?: MapId;
  targetSpawn?: { x: number; z: number };
  label: string;
  subLabel?: string;
  hasLoot?: boolean;
  hasStory?: boolean;
  isForaging?: boolean;
  screenX: number;
  screenY: number;
  visible: boolean;
}

export interface NearbyInteractable {
  kind: 'animal' | 'portal' | 'workbench';
  id: string;
  label: string;
  actionLabel: string;
  animalId?: AnimalId;
  targetMap?: MapId;
  targetSpawn?: { x: number; z: number };
  hasLoot?: boolean;
}

export interface ToastNotice {
  id: string;
  title: string;
  detail?: string;
  tone?: 'sakura' | 'sage' | 'amber' | 'sea';
}
