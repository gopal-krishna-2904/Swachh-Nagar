import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Search, ArrowRight, X, Sparkles, MapPin } from 'lucide-react';
import { AppView, Complaint } from '../types/civic';
import { CATEGORY_DEFAULT_PHOTO, CIVIC_CATEGORIES } from '../data/seedComplaints';
import { searchWithAi } from '../services/aiProxy';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  complaints: Complaint[];
  onNavigate: (view: AppView) => void;
  onOpenActionPopup?: (mode: 'report' | 'track') => void;
  onSelectComplaint: (complaintId: string) => void;
}

export function CommandPalette({
  open,
  onClose,
  complaints,
  onNavigate,
  onOpenActionPopup,
  onSelectComplaint,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [aiMatches, setAiMatches] = useState<
    Array<{ complaintId: string; relevanceNote: string }>
  >([]);
  const [aiLoading, setAiLoading] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (open) onClose();
      } else if (e.key === 'Escape' && open) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const localResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return complaints.slice(0, 6);
    return complaints
      .filter(
        (c) =>
          c.id.toLowerCase().includes(q) ||
          c.title.toLowerCase().includes(q) ||
          c.city.toLowerCase().includes(q) ||
          c.ward.toLowerCase().includes(q) ||
          c.approxAddress.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [complaints, query]);

  const handleAiIntentSearch = async () => {
    if (!query.trim()) return;
    setAiLoading(true);
    const res = await searchWithAi(query, complaints);
    setAiMatches(res.results);
    setAiLoading(false);
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4"
          role="dialog"
          aria-modal="true"
          aria-label="Civic Command Search"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-red-950/55 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -10 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="relative z-10 w-full max-w-2xl overflow-hidden rounded-2xl border-4 border-red-600 bg-white text-slate-900 shadow-2xl shadow-red-950/35"
          >
            {/* Red Search Header */}
            <div className="flex items-center gap-3 px-4 py-3.5 bg-red-600 text-white">
              <Search className="w-4 h-4 text-white shrink-0" aria-hidden="true" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setAiMatches([]);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && query.trim().length > 3) {
                    void handleAiIntentSearch();
                  }
                }}
                placeholder="Search ID, city/village (Mysuru, Holehonnur), or hotspot..."
                className="flex-1 bg-transparent text-sm text-white placeholder:text-red-100 focus:outline-none"
              />
              {query.trim().length > 2 && (
                <button
                  type="button"
                  onClick={() => void handleAiIntentSearch()}
                  disabled={aiLoading}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white text-red-600 text-xs font-bold hover:bg-red-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{aiLoading ? 'Analyzing...' : 'AI Intent'}</span>
                </button>
              )}
              <motion.button
                type="button"
                whileHover={{ scale: 1.08 }}
                whileTap={{ scale: 0.94 }}
                onClick={onClose}
                aria-label="Close command search"
                className="p-1.5 rounded-lg bg-white text-red-600 hover:bg-red-50"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </motion.button>
            </div>

            <div className="max-h-[62vh] overflow-y-auto p-3 space-y-4 bg-white">
              {/* Quick Navigation Actions */}
              <div>
                <p className="px-2 pb-1.5 text-xs font-bold text-red-700">
                  Quick Actions
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    { label: 'Report New Issue', view: 'report' as AppView },
                    { label: 'Track Complaint ID', view: 'track' as AppView },
                    { label: 'Municipal Admin', view: 'admin' as AppView },
                  ].map((act) => (
                    <button
                      key={act.view}
                      type="button"
                      onClick={() => {
                        if ((act.view === 'report' || act.view === 'track') && onOpenActionPopup) {
                          onClose();
                          onOpenActionPopup(act.view);
                        } else {
                          onNavigate(act.view);
                          onClose();
                        }
                      }}
                      className="flex items-center justify-between px-3 py-2.5 rounded-xl border border-red-200 bg-red-50/50 text-xs font-semibold text-red-700 hover:bg-red-600 hover:text-white transition-colors"
                    >
                      <span>{act.label}</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </div>

              {/* AI Intent Matches */}
              {aiMatches.length > 0 && (
                <div>
                  <p className="px-2 pb-1.5 text-xs font-bold text-red-700">
                    Predictive Intent Matches
                  </p>
                  <div className="space-y-1">
                    {aiMatches.map((m) => {
                      const found = complaints.find((c) => c.id === m.complaintId);
                      if (!found) return null;
                      return (
                        <button
                          key={m.complaintId}
                          type="button"
                          onClick={() => {
                            onSelectComplaint(found.id);
                            onClose();
                          }}
                          className="w-full text-left px-3 py-2.5 rounded-xl bg-red-50/60 hover:bg-red-100 border border-red-200 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-slate-900 truncate">
                              {found.title}
                            </span>
                            <span className="font-mono text-xs text-red-700 font-bold shrink-0">
                              {found.id}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 mt-0.5">
                            {m.relevanceNote}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Matching Reports with Actual Thumbnails */}
              <div>
                <p className="px-2 pb-1.5 text-xs font-bold text-red-700">
                  Civic Reports ({localResults.length})
                </p>
                {localResults.length === 0 ? (
                  <p className="px-3 py-6 text-center text-xs text-slate-500">
                    No matching complaints. Press Enter or click AI Intent for semantic lookup.
                  </p>
                ) : (
                  <div className="space-y-1">
                    {localResults.map((c) => {
                      const cat = CIVIC_CATEGORIES.find((x) => x.id === c.category);
                      const thumb = c.imageUrl || CATEGORY_DEFAULT_PHOTO[c.category];
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            onSelectComplaint(c.id);
                            onClose();
                          }}
                          className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-white hover:bg-red-50 transition-colors text-left"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <img
                              src={thumb}
                              alt={c.title}
                              referrerPolicy="no-referrer"
                              className="w-10 h-10 rounded-lg object-cover border border-red-200 shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900 truncate">
                                {cat?.icon} {c.title}
                              </p>
                              <p className="flex items-center gap-1.5 text-xs text-slate-500 truncate">
                                <MapPin className="w-3 h-3 text-red-600 shrink-0" aria-hidden="true" />
                                <span>{c.city}</span>
                                <span aria-hidden="true">·</span>
                                <span>{c.ward}</span>
                              </p>
                            </div>
                          </div>
                          <span className="font-mono text-xs text-red-700 font-bold shrink-0 tabular-nums">
                            {c.id}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
