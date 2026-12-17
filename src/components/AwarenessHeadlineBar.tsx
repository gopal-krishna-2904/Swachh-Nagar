import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Megaphone, CheckCircle2, ChevronRight, Sparkles } from 'lucide-react';
import { Complaint, ComplaintStatus } from '../types/civic';
import { useAppContext } from '../theme/ThemeContext';

interface AwarenessHeadlineBarProps {
  complaints: Complaint[];
  onOpenPopup: (id: string) => void;
}

const AWARENESS_HEADLINES = {
  en: [
    '“Clean City, Green City” — Segregate Wet (Green) & Dry (Blue) Waste daily before morning collection.',
    '“Don’t Litter, Make It Better” — Keep Karnataka’s streets, parks & villages clean and green.',
    '“Clean Surroundings, Healthy Lives” — Keep storm drains and village culverts free of single-use plastics.',
    '“Save Every Drop, Light Every Street” — Report leaking water valves or dark streetlights within 12 hours.',
  ],
  kn: [
    '“ಸ್ವಚ್ಛ ನಗರ, ಹಸಿರು ನಗರ” — ಪ್ರತಿದಿನ ಬೆಳಗ್ಗೆ ಹಸಿ ಕಸ (ಹಸಿರು) ಮತ್ತು ಒಣ ಕಸ (ನೀಲಿ) ಬೇರ್ಪಡಿಸಿ ನೀಡಿ.',
    '“ಕಸ ಎಸೆಯಬೇಡಿ, ನಗರವನ್ನು ಹಸಿರು ಮಾಡಿ” — ಕರ್ನಾಟಕದ ಬೀದಿ, ಉದ್ಯಾನವನ ಮತ್ತು ಗ್ರಾಮಗಳನ್ನು ಸ್ವಚ್ಛವಾಗಿಡಿ.',
    '“ಸ್ವಚ್ಛ ಪರಿಸರ, ಆರೋಗ್ಯಕರ ಜೀವನ” — ಚರಂಡಿ ಮತ್ತು ಗ್ರಾಮದ ಮೋರಿಗಳಲ್ಲಿ ಪ್ಲಾಸ್ಟಿಕ್ ಎಸೆಯಬೇಡಿ.',
    '“ಪ್ರತಿ ಹನಿ ಉಳಿಸಿ, ಪ್ರತಿ ಬೀದಿ ಬೆಳಗಿಸಿ” — ನೀರಿನ ಸೋರಿಕೆ ಅಥವಾ ಬೀದಿ ದೀಪದ ಸಮಸ್ಯೆಯನ್ನು ತಕ್ಷಣ ವರದಿ ಮಾಡಿ.',
  ],
};

export function AwarenessHeadlineBar({
  complaints,
  onOpenPopup,
}: AwarenessHeadlineBarProps) {
  const { language } = useAppContext();
  const [awarenessIdx, setAwarenessIdx] = useState(0);
  const [workIdx, setWorkIdx] = useState(0);

  const headlines = AWARENESS_HEADLINES[language];

  const workUpdates = useMemo(() => {
    const activeOrDone = complaints.filter(
      (c) =>
        c.status === ComplaintStatus.RESOLVED ||
        c.status === ComplaintStatus.IN_PROGRESS ||
        c.status === ComplaintStatus.VERIFIED
    );
    return (activeOrDone.length > 0 ? activeOrDone : complaints).slice(0, 8);
  }, [complaints]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setAwarenessIdx((i) => (i + 1) % headlines.length);
      if (workUpdates.length > 0) {
        setWorkIdx((i) => (i + 1) % workUpdates.length);
      }
    }, 5500);
    return () => window.clearInterval(timer);
  }, [headlines.length, workUpdates.length]);

  const currentWork = workUpdates[workIdx % Math.max(1, workUpdates.length)];

  return (
    <section
      aria-label="Cleanliness Awareness Headlines and Daily Municipal Work Updates"
      className="border-b border-red-200 dark:border-white/10 bg-gradient-to-r from-red-600 via-[#B9375E] to-red-700 text-white"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-center">
        {/* Cleanliness Awareness Headline Highlight */}
        <div className="lg:col-span-6 flex items-center gap-2.5 min-w-0 bg-white/10 rounded-xl px-3 py-2 border border-white/20">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white text-red-700 text-[11px] font-extrabold uppercase tracking-wide shrink-0">
            <Megaphone className="w-3 h-3" aria-hidden="true" />
            <span>{language === 'kn' ? 'ಜಾಗೃತಿ' : 'Awareness'}</span>
          </span>
          <p className="text-xs font-medium text-white truncate flex-1">
            {headlines[awarenessIdx]}
          </p>
          <button
            type="button"
            onClick={() => setAwarenessIdx((i) => (i + 1) % headlines.length)}
            aria-label="Next cleanliness awareness headline"
            className="p-1 rounded-lg bg-white/15 hover:bg-white/25 text-white shrink-0"
          >
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Day-to-Day Municipal Work Done Updates Highlight */}
        {currentWork && (
          <motion.button
            type="button"
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.99 }}
            onClick={() => onOpenPopup(currentWork.id)}
            className="lg:col-span-6 flex items-center justify-between gap-2.5 min-w-0 bg-white text-slate-900 rounded-xl px-3 py-2 shadow-sm hover:bg-red-50 transition-colors text-left"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-red-600 text-white text-[11px] font-bold shrink-0">
                {currentWork.status === ComplaintStatus.RESOLVED ? (
                  <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                ) : (
                  <Sparkles className="w-3 h-3" aria-hidden="true" />
                )}
                <span>
                  {currentWork.status === ComplaintStatus.RESOLVED
                    ? language === 'kn'
                      ? 'ಇಂದಿನ ಕೆಲಸ ಪೂರ್ಣ'
                      : 'Work Done Today'
                    : language === 'kn'
                    ? 'ದೈನಂದಿನ ಪ್ರಗತಿ'
                    : 'Daily Work Update'}
                </span>
              </span>
              <span className="text-xs font-semibold text-slate-900 truncate">
                <strong className="font-mono text-red-700">{currentWork.city}:</strong>{' '}
                {currentWork.statusLogs[currentWork.statusLogs.length - 1]?.remark ||
                  currentWork.title}
              </span>
            </div>
            <span className="text-[11px] font-bold text-red-600 whitespace-nowrap shrink-0">
              View Photo →
            </span>
          </motion.button>
        )}
      </div>
    </section>
  );
}
