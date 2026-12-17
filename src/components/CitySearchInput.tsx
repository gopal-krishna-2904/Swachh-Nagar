import React, { useMemo, useRef, useState } from 'react';
import { MapPin, Search, X } from 'lucide-react';
import { KARNATAKA_LOCATIONS } from '../data/seedComplaints';

interface CitySearchInputProps {
  value: string;
  onChange: (nextCity: string) => void;
  onSelectPlace?: (place: {
    name: string;
    district: string;
    center: [number, number];
    type: 'city' | 'village';
  }) => void;
  allowAll?: boolean;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
}

export function CitySearchInput({
  value,
  onChange,
  onSelectPlace,
  allowAll = false,
  placeholder = 'Search or type any city, town, or village...',
  ariaLabel = 'Search or enter city or village',
  className = '',
}: CitySearchInputProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const displayValue = allowAll && value === 'all' ? '' : value;

  const suggestions = useMemo(() => {
    const q = displayValue.trim().toLowerCase();
    if (!q) return KARNATAKA_LOCATIONS;
    return KARNATAKA_LOCATIONS.filter(
      (loc) =>
        loc.name.toLowerCase().includes(q) ||
        loc.district.toLowerCase().includes(q) ||
        loc.hotspots.some((h) => h.name.toLowerCase().includes(q))
    );
  }, [displayValue]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    if (allowAll && !raw.trim()) {
      onChange('all');
    } else {
      onChange(raw);
    }
    setOpen(true);
  };

  const handlePickSuggestion = (loc: (typeof KARNATAKA_LOCATIONS)[number]) => {
    onChange(loc.name);
    onSelectPlace?.({
      name: loc.name,
      district: loc.district,
      center: loc.center,
      type: loc.type,
    });
    setOpen(false);
  };

  return (
    <div
      ref={containerRef}
      onBlur={(e) => {
        if (!containerRef.current?.contains(e.relatedTarget as Node | null)) {
          setOpen(false);
        }
      }}
      className={`relative ${className}`}
    >
      <div className="relative flex items-center">
        <MapPin
          className="w-3.5 h-3.5 text-[#B9375E] absolute left-3 pointer-events-none shrink-0"
          aria-hidden="true"
        />
        <input
          type="text"
          value={displayValue}
          onFocus={() => setOpen(true)}
          onChange={handleInputChange}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setOpen(false);
            } else if (e.key === 'Enter') {
              e.preventDefault();
              setOpen(false);
            }
          }}
          placeholder={placeholder}
          aria-label={ariaLabel}
          className="w-full pl-8 pr-8 py-2.5 rounded-xl border border-[#B9375E]/25 dark:border-white/15 bg-white dark:bg-[#111520] text-xs font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-red-500/40"
        />
        {displayValue ? (
          <button
            type="button"
            onClick={() => {
              onChange(allowAll ? 'all' : '');
              setOpen(true);
            }}
            aria-label="Clear city search"
            className="absolute right-2.5 p-0.5 rounded text-slate-400 hover:text-red-600"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        ) : (
          <Search
            className="w-3.5 h-3.5 text-slate-400 absolute right-3 pointer-events-none"
            aria-hidden="true"
          />
        )}
      </div>

      {open && (
        <div
          role="listbox"
          className="absolute left-0 right-0 mt-1.5 z-50 max-h-60 overflow-y-auto rounded-xl border-2 border-red-600/30 bg-white dark:bg-[#111520] shadow-xl p-1.5 space-y-0.5"
        >
          {allowAll && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onChange('all');
                setOpen(false);
              }}
              className="w-full text-left px-3 py-2 rounded-lg text-xs font-bold text-[#B9375E] hover:bg-red-50 dark:hover:bg-[#181E2E]"
            >
              All Cities, Towns &amp; Villages (Karnataka)
            </button>
          )}

          {suggestions.map((loc) => (
            <button
              key={loc.name}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => handlePickSuggestion(loc)}
              className="w-full flex items-center justify-between gap-2 text-left px-3 py-2 rounded-lg text-xs hover:bg-red-50 dark:hover:bg-[#181E2E] transition-colors"
            >
              <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                {loc.name}
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                {loc.district} · {loc.type === 'village' ? 'Village' : 'City'}
              </span>
            </button>
          ))}

          {displayValue.trim() &&
            !suggestions.some(
              (s) => s.name.toLowerCase() === displayValue.trim().toLowerCase()
            ) && (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onChange(displayValue.trim());
                  setOpen(false);
                }}
                className="w-full text-left px-3 py-2 rounded-lg bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-100"
              >
                Use custom location: &ldquo;{displayValue.trim()}&rdquo;
              </button>
            )}
        </div>
      )}
    </div>
  );
}
