import { useRef, useState } from 'react';
import { DoorOpen, Hammer, MessageCircleHeart, PackageCheck } from 'lucide-react';
import type { NearbyInteractable } from '../game/types';

interface MobileControlsProps {
  visible: boolean;
  nearby: NearbyInteractable | null;
  onJoystickMove: (x: number, y: number) => void;
  onQuickInteract: () => void;
  onQuickToggleMap: () => void;
  onQuickBuild: () => void;
}

const PAD_RADIUS = 52;
const KNOB_MAX = 34;

export function MobileControls({
  visible,
  nearby,
  onJoystickMove,
  onQuickInteract,
  onQuickToggleMap,
  onQuickBuild,
}: MobileControlsProps) {
  const padRef = useRef<HTMLDivElement>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });

  if (!visible) return null;

  const updateFromClient = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, KNOB_MAX);
    const angle = Math.atan2(dy, dx);
    const ox = dist > 2 ? Math.cos(angle) * clamped : 0;
    const oy = dist > 2 ? Math.sin(angle) * clamped : 0;
    setKnobOffset({ x: ox, y: oy });
    onJoystickMove(ox / KNOB_MAX, oy / KNOB_MAX);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    pointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromClient(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateFromClient(e.clientX, e.clientY);
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    pointerIdRef.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onJoystickMove(0, 0);
  };

  return (
    <div className="fixed inset-x-0 bottom-20 z-20 px-4 sm:px-6 flex items-end justify-between pointer-events-none">
      {/* Left Thumbstick (Direction Pad) */}
      <div
        ref={padRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        role="application"
        aria-label="方向控制搖桿"
        className="relative rounded-full bg-[#FFF9F4]/82 border-2 border-[#E08294]/45 shadow-lg pointer-events-auto touch-none flex items-center justify-center"
        style={{ width: PAD_RADIUS * 2, height: PAD_RADIUS * 2 }}
      >
        {/* Subtle cardinal direction markers */}
        <span className="absolute top-2 text-[10px] font-bold text-[#9C7F76]">▲</span>
        <span className="absolute bottom-2 text-[10px] font-bold text-[#9C7F76]">▼</span>
        <span className="absolute left-2.5 text-[10px] font-bold text-[#9C7F76]">◀</span>
        <span className="absolute right-2.5 text-[10px] font-bold text-[#9C7F76]">▶</span>

        <div
          className="w-11 h-11 rounded-full bg-[#E08294] border-2 border-[#FFF9F4] shadow-md transition-transform duration-75"
          style={{
            transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
          }}
        />
      </div>

      {/* Right Quick Action Cluster */}
      <div className="flex flex-col items-end gap-2.5 pointer-events-auto">
        <div className="flex items-center gap-2">
          <button
            onClick={onQuickBuild}
            aria-label="快速開啟建造"
            className="w-11 h-11 rounded-2xl bg-[#FFF9F4]/92 border border-[#8A6C60]/24 text-[#5C4942] shadow-md flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
          >
            <Hammer size={18} />
          </button>
          <button
            onClick={onQuickToggleMap}
            aria-label="切換室內與戶外"
            className="w-11 h-11 rounded-2xl bg-[#FFF9F4]/92 border border-[#8A6C60]/24 text-[#5C4942] shadow-md flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
          >
            <DoorOpen size={18} />
          </button>
        </div>

        {/* Contextual Primary Action Button (>= 56px thumb target) */}
        <button
          disabled={!nearby}
          onClick={onQuickInteract}
          className={`min-w-[112px] h-14 px-4 rounded-2xl shadow-lg font-display text-sm font-bold flex items-center justify-center gap-2 active:scale-95 transition-all ${
            nearby
              ? nearby.hasLoot
                ? 'bg-[#7FA16E] text-white border-2 border-[#FFF9F4] cursor-pointer'
                : 'bg-[#E08294] text-white border-2 border-[#FFF9F4] cursor-pointer'
              : 'bg-[#FFF9F4]/78 text-[#A38F88] border border-[#8A6C60]/18 cursor-default'
          }`}
        >
          {nearby?.hasLoot ? (
            <PackageCheck size={19} />
          ) : (
            <MessageCircleHeart size={19} />
          )}
          <span className="whitespace-nowrap">
            {nearby ? nearby.actionLabel : '靠近互動'}
          </span>
        </button>
      </div>
    </div>
  );
}
