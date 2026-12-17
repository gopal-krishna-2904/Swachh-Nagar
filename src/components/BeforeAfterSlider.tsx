import React, { useState } from 'react';
import { MoveHorizontal } from 'lucide-react';

interface BeforeAfterSliderProps {
  beforeUrl: string;
  afterUrl: string;
  title: string;
}

export function BeforeAfterSlider({
  beforeUrl,
  afterUrl,
  title,
}: BeforeAfterSliderProps) {
  const [position, setPosition] = useState(52);

  return (
    <div className="space-y-3">
      <div className="relative w-full aspect-[4/3] overflow-hidden rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#181E2E] select-none">
        {/* After Resolution Photo (Full base layer) */}
        <img
          src={afterUrl}
          alt={`After municipal resolution: ${title}`}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />

        {/* Before Photo (Clipped horizontally) */}
        <div
          className="absolute inset-0 overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
        >
          <img
            src={beforeUrl}
            alt={`Before municipal resolution: ${title}`}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>

        {/* Vertical divider handle */}
        <div
          className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_12px_rgba(0,0,0,0.45)]"
          style={{ left: `${position}%` }}
        >
          <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white text-slate-900 shadow-lg border border-slate-200 flex items-center justify-center">
            <MoveHorizontal className="w-4 h-4" aria-hidden="true" />
          </div>
        </div>

        {/* Corner Labels */}
        <div className="pointer-events-none absolute top-3 left-3 px-2.5 py-1 rounded-md bg-slate-950/75 text-white text-xs font-medium backdrop-blur-sm">
          Before
        </div>
        <div className="pointer-events-none absolute top-3 right-3 px-2.5 py-1 rounded-md bg-emerald-600/90 text-white text-xs font-medium backdrop-blur-sm">
          After Proof
        </div>

        {/* Accessible range control */}
        <input
          type="range"
          min={5}
          max={95}
          value={position}
          onChange={(e) => setPosition(Number(e.target.value))}
          aria-label="Compare before and after resolution photos"
          className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize z-20"
        />
      </div>
      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <span>Drag slider or use arrow keys to inspect repair quality</span>
        <span className="font-mono tabular-nums">{position}% split</span>
      </div>
    </div>
  );
}
