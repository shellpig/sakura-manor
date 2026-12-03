import {
  Armchair,
  BedDouble,
  BookOpen,
  CakeSlice,
  Candy,
  Coffee,
  Crown,
  Disc3,
  Droplets,
  Fan,
  Flame,
  Flower2,
  Gift,
  Hammer,
  Lamp,
  Leaf,
  Music,
  Shell,
  Shirt,
  Sparkles,
  Trees,
  Umbrella,
  Utensils,
  Waves,
} from 'lucide-react';
import { ITEMS } from '../game/catalog';
import {
  isPlaceableFurniture,
  useFurnitureThumbnail,
} from '../game/three/furnitureThumbnails';

interface ItemSwatchProps {
  itemId: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export function ItemSwatch({ itemId, size = 'md' }: ItemSwatchProps) {
  const item = ITEMS[itemId];
  const color = item?.colorHex ?? '#E897A6';
  const accent = item?.accentHex ?? '#4A3B36';
  const isFurniture = isPlaceableFurniture(itemId);
  const thumbUrl = useFurnitureThumbnail(itemId);

  const dim =
    size === 'sm'
      ? 'w-9 h-9 rounded-xl'
      : size === 'lg'
        ? 'w-14 h-14 rounded-2xl'
        : size === 'xl'
          ? 'w-24 h-24 sm:w-28 sm:h-28 rounded-2xl'
          : 'w-11 h-11 rounded-xl';
  const iconSize = size === 'sm' ? 16 : size === 'lg' ? 22 : size === 'xl' ? 32 : 18;

  if (isFurniture && thumbUrl) {
    return (
      <div
        className={`${dim} shrink-0 overflow-hidden flex items-center justify-center border border-[#8A6C60]/18 shadow-inner`}
        style={{
          background: `radial-gradient(circle at 50% 35%, #FFFDF9 0%, ${color}28 68%, ${color}42 100%)`,
        }}
      >
        <img
          src={thumbUrl}
          alt={item?.name ?? itemId}
          draggable={false}
          className="w-full h-full object-contain p-1 select-none pointer-events-none"
        />
      </div>
    );
  }

  const renderIcon = () => {
    switch (item?.iconType) {
      case 'wood':
      case 'moss':
        return <Trees size={iconSize} style={{ color: accent }} />;
      case 'berry':
      case 'seed':
        return <Sparkles size={iconSize} style={{ color: accent }} />;
      case 'cotton':
      case 'candy':
        return <Candy size={iconSize} style={{ color: accent }} />;
      case 'petal':
      case 'flowerbed':
      case 'wreath':
      case 'plant':
        return <Flower2 size={iconSize} style={{ color: accent }} />;
      case 'shell':
      case 'soap':
        return <Shell size={iconSize} style={{ color: accent }} />;
      case 'dew':
        return <Droplets size={iconSize} style={{ color: accent }} />;
      case 'cake':
        return <Utensils size={iconSize} style={{ color: accent }} />;
      case 'tea':
        return <Coffee size={iconSize} style={{ color: accent }} />;
      case 'pond':
      case 'fountain':
        return <Waves size={iconSize} style={{ color: accent }} />;
      case 'windmill':
        return <Fan size={iconSize} style={{ color: accent }} />;
      case 'parasol':
        return <Umbrella size={iconSize} style={{ color: accent }} />;
      case 'swing':
      case 'gazebo':
      case 'trellis':
      case 'table':
        return <Hammer size={iconSize} style={{ color: accent }} />;
      case 'lantern':
        return <Lamp size={iconSize} style={{ color: accent }} />;
      case 'bench':
      case 'sofa':
      case 'rug':
        return <Armchair size={iconSize} style={{ color: accent }} />;
      case 'bed':
        return <BedDouble size={iconSize} style={{ color: accent }} />;
      case 'piano':
        return <Music size={iconSize} style={{ color: accent }} />;
      case 'gramophone':
        return <Disc3 size={iconSize} style={{ color: accent }} />;
      case 'cabinet':
        return <CakeSlice size={iconSize} style={{ color: accent }} />;
      case 'bookshelf':
        return <BookOpen size={iconSize} style={{ color: accent }} />;
      case 'fireplace':
        return <Flame size={iconSize} style={{ color: accent }} />;
      case 'outfit':
        return <Shirt size={iconSize} style={{ color: accent }} />;
      case 'hat':
        return <Crown size={iconSize} style={{ color: accent }} />;
      case 'accessory':
        return <Leaf size={iconSize} style={{ color: accent }} />;
      default:
        return <Gift size={iconSize} style={{ color: accent }} />;
    }
  };

  return (
    <div
      className={`${dim} shrink-0 flex items-center justify-center border border-[#8A6C60]/15`}
      style={{ backgroundColor: `${color}40` }}
      aria-hidden="true"
    >
      {renderIcon()}
    </div>
  );
}

