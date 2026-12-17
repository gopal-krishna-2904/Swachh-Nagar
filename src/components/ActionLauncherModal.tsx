import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  X,
  ArrowRight,
  Search,
  MapPin,
  CheckCircle2,
  Clock,
  FilePlus2,
} from 'lucide-react';
import { Complaint, ComplaintCategory, ComplaintStatus } from '../types/civic';
import {
  CATEGORY_DEFAULT_PHOTO,
  CIVIC_CATEGORIES,
} from '../data/seedComplaints';
import { KarnatakaNagaraSabeLogo } from './CivicLogos';
import { CitySearchInput } from './CitySearchInput';
import { StatusInlineLabel } from './CategoryVisual';
import { useAppContext } from '../theme/ThemeContext';

interface ActionLauncherModalProps {
  mode: 'report' | 'track' | null;
  initialCategory?: ComplaintCategory;
  complaints: Complaint[];
  onClose: () => void;
  onProceedReport: (category?: ComplaintCategory, city?: string) => void;
  onSelectTrackComplaint: (id: string) => void;
  onOpenProblemPopup: (id: string) => void;
}

export function ActionLauncherModal({
  mode,
  initialCategory,
  complaints,
  onClose,
  onProceedReport,
  onSelectTrackComplaint,
  onOpenProblemPopup,
}: ActionLauncherModalProps) {
  const { language } = useAppContext();
  const [selectedCat, setSelectedCat] = useState<ComplaintCategory>(
    initialCategory || ComplaintCategory.POTHOLE
  );
  const [selectedCity, setSelectedCity] = useState<string>('Shivamogga');
  const [trackQuery, setTrackQuery] = useState('');

  useEffect(() => {
    if (mode === 'report' && initialCategory) {
      setSelectedCat(initialCategory);
    }
  }, [mode, initialCategory]);

  const filteredTickets = useMemo(() => {
    const q = trackQuery.trim().toLowerCase();
    const list = q
      ? complaints.filter(
          (c) =>
            c.id.toLowerCase().includes(q) ||
            c.title.toLowerCase().includes(q) ||
            c.city.toLowerCase().includes(q)
        )
      : complaints;
    return list.slice(0, 6);
  }, [complaints, trackQuery]);

  const activeCategoryMeta =
    CIVIC_CATEGORIES.find((c) => c.id === selectedCat) || CIVIC_CATEGORIES[0];

  return (
    <AnimatePresence>
      {mode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={
            mode === 'report'
              ? 'Report an Issue Pop-Up'
              : 'Track Complaint Pop-Up'
          }
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-red-950/60 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.93, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.93, y: 16 }}
            transition={{ type: 'spring', stiffness: 400, damping: 28 }}
            className="relative z-10 w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden rounded-2xl border-4 border-red-600 bg-white text-slate-900 shadow-2xl shadow-red-950/40"
          >
            {/* Red Pop-Up Header with Original Govt of Karnataka Logo (ಮಹಾನಗರ ಪಾಲಿಕೆ) */}
            <div className="px-5 py-3.5 bg-red-600 text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <KarnatakaNagaraSabeLogo size={42} lightText compact />
                <div className="min-w-0">
                  <h2 className="font-display text-base sm:text-lg font-bold text-white truncate">
                    {mode === 'report'
                      ? 'Report Civic Issue — Quick Pop-Up'
                      : 'Track Complaint & Daily Work Updates'}
                  </h2>
                  <p className="text-xs text-red-100 truncate">
                    {mode === 'report'
                      ? 'Select issue category & city/village to launch geo-tagged reporting'
                      : 'Look up your complaint ID or inspect today’s municipal work progress'}
                  </p>
                </div>
              </div>

              <motion.button
                type="button"
                whileHover={{ scale: 1.08 }}
                whileTap={{ scale: 0.92 }}
                onClick={onClose}
                aria-label="Close pop-up"
                className="p-2 rounded-xl bg-white text-red-600 hover:bg-red-50 shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </motion.button>
            </div>

            {mode === 'report' ? (
              <div className="p-5 overflow-y-auto space-y-5 bg-white">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                  <div className="md:col-span-5 overflow-hidden rounded-xl border-2 border-red-200 bg-slate-100 h-44 relative">
                    <img
                      src={CATEGORY_DEFAULT_PHOTO[selectedCat]}
                      alt={activeCategoryMeta.labelEn}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                    <div className="absolute bottom-2.5 left-3 right-3 text-white">
                      <p className="text-xs font-bold">
                        {activeCategoryMeta.icon} {activeCategoryMeta.labelEn}
                      </p>
                      <p className="text-[11px] text-red-200">
                        {activeCategoryMeta.department} · SLA {activeCategoryMeta.slaHours}h
                      </p>
                    </div>
                  </div>

                  <div className="md:col-span-7 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-bold text-red-700">
                        1. Choose Problem Icon (8 Municipal Categories)
                      </p>
                      <span className="text-[11px] font-semibold italic text-emerald-700">
                        “Clean City, Green City”
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {CIVIC_CATEGORIES.map((cat, idx) => {
                        const active = selectedCat === cat.id;
                        return (
                          <motion.button
                            key={cat.id}
                            type="button"
                            initial={{ opacity: 0, scale: 0.55, y: 16 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            whileHover={{ y: -4, scale: 1.05 }}
                            whileTap={{ y: -7, scale: 1.12 }}
                            transition={{
                              type: 'spring',
                              stiffness: 460,
                              damping: 18,
                              delay: idx * 0.035,
                            }}
                            onClick={() => setSelectedCat(cat.id)}
                            className={`p-2 rounded-xl border text-left transition-colors ${
                              active
                                ? 'border-red-600 bg-red-600 text-white shadow-md shadow-red-600/25'
                                : 'border-red-200 bg-red-50/40 text-slate-800 hover:border-red-500'
                            }`}
                          >
                            <motion.span
                              animate={
                                active
                                  ? { scale: 1.22, y: -3 }
                                  : { scale: 1, y: 0 }
                              }
                              transition={{ type: 'spring', stiffness: 460, damping: 12 }}
                              className="text-xl inline-block mb-0.5"
                              aria-hidden="true"
                            >
                              {cat.icon}
                            </motion.span>
                            <span className="text-[11px] font-semibold leading-tight block line-clamp-2">
                              {language === 'kn' ? cat.labelKn : cat.labelEn}
                            </span>
                          </motion.button>
                        );
                      })}
                    </div>

                    <div className="pt-1">
                      <label className="block text-xs font-bold text-red-700 mb-1">
                        2. Search or Enter City / Village
                      </label>
                      <CitySearchInput
                        value={selectedCity}
                        onChange={setSelectedCity}
                        placeholder="Search or type any city, town, or village..."
                        ariaLabel="Search or enter city or village"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-red-100">
                  <p className="text-xs text-slate-600">
                    <strong className="text-emerald-700">Clean City, Green City:</strong> Attach photo/video, drop GPS hotspot pin &amp; submit to ಮಹಾನಗರ ಪಾಲಿಕೆ · Mahanagara Palike.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onProceedReport(selectedCat, selectedCity.trim() || 'Shivamogga');
                      onClose();
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-sm transition-colors"
                  >
                    <FilePlus2 className="w-4 h-4" aria-hidden="true" />
                    <span>Open Full Report Form</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-5 overflow-y-auto space-y-4 bg-white">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (trackQuery.trim()) {
                      onSelectTrackComplaint(trackQuery.trim());
                      onClose();
                    }
                  }}
                  className="flex flex-wrap items-center gap-2"
                >
                  <div className="relative flex-1 min-w-[200px]">
                    <Search
                      className="w-4 h-4 text-red-600 absolute left-3 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      autoFocus
                      value={trackQuery}
                      onChange={(e) => setTrackQuery(e.target.value)}
                      placeholder="Enter Complaint ID (e.g. SN-2026-1041) or city/village..."
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-red-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-500/40"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold whitespace-nowrap"
                  >
                    Open Full Tracker
                  </button>
                </form>

                <div>
                  <p className="text-xs font-bold text-red-700 mb-2">
                    Recent Municipal Work &amp; Status Updates ({filteredTickets.length})
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {filteredTickets.map((c) => {
                      const thumb = c.imageUrl || CATEGORY_DEFAULT_PHOTO[c.category];
                      return (
                        <div
                          key={c.id}
                          className="flex items-center gap-3 p-2.5 rounded-xl border border-red-200 bg-red-50/40 hover:border-red-600 transition-colors"
                        >
                          <img
                            src={thumb}
                            alt={c.title}
                            referrerPolicy="no-referrer"
                            className="w-14 h-14 rounded-lg object-cover border border-red-200 shrink-0"
                          />
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[11px] font-bold text-red-700">
                                {c.id}
                              </span>
                              <StatusInlineLabel status={c.status} language={language} />
                            </div>
                            <p className="text-xs font-semibold text-slate-900 truncate">
                              {c.title}
                            </p>
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="inline-flex items-center gap-1 text-slate-500 truncate">
                                <MapPin className="w-3 h-3 text-red-600 shrink-0" aria-hidden="true" />
                                {c.city}
                              </span>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onClose();
                                    onOpenProblemPopup(c.id);
                                  }}
                                  className="px-2 py-1 rounded-md bg-red-600 text-white font-semibold"
                                >
                                  Photo &amp; Chat
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    onSelectTrackComplaint(c.id);
                                    onClose();
                                  }}
                                  className="px-2 py-1 rounded-md border border-red-300 bg-white text-red-700 font-semibold"
                                >
                                  Timeline
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-red-100 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-slate-600">
                    {complaints.some((c) => c.status === ComplaintStatus.RESOLVED) ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                    ) : (
                      <Clock className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                    )}
                    <span>Click Photo &amp; Chat for AI summary, or Timeline for Before/After slider.</span>
                  </span>
                </div>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
