import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X, Copy, Check } from 'lucide-react';
import { SUPABASE_SQL_REFERENCE } from '../data/seedComplaints';
import { KarnatakaNagaraSabeLogo } from './CivicLogos';

interface PrivacyModalProps {
  open: boolean;
  onClose: () => void;
}

export function PrivacyModal({ open, onClose }: PrivacyModalProps) {
  const [tab, setTab] = useState<'policy' | 'sql'>('policy');
  const [copied, setCopied] = useState(false);

  const copySql = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_SQL_REFERENCE);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard error
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Civic Privacy Policy and Database Reference"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-red-950/55 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="relative z-10 w-full max-w-2xl max-h-[82vh] flex flex-col overflow-hidden rounded-2xl border-4 border-red-600 bg-white text-slate-900 shadow-2xl shadow-red-950/35"
          >
            {/* Red Pop-Up Header with Original Govt of Karnataka Logo (ಮಹಾನಗರ ಪಾಲಿಕೆ) */}
            <div className="px-6 py-4 bg-red-600 text-white flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <KarnatakaNagaraSabeLogo size={40} lightText compact />
                <div className="min-w-0">
                  <h2 className="font-display text-lg font-bold text-white truncate">
                    Civic Privacy &amp; Authorization Charter
                  </h2>
                  <p className="text-xs text-red-100 truncate">
                    ಮಹಾನಗರ ಪಾಲಿಕೆ · Govt of Karnataka Data Standard
                  </p>
                </div>
              </div>
              <motion.button
                type="button"
                whileHover={{ scale: 1.08 }}
                whileTap={{ scale: 0.94 }}
                onClick={onClose}
                aria-label="Close modal"
                className="p-2 rounded-lg bg-white text-red-600 hover:bg-red-50 shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </motion.button>
            </div>

            <div className="px-6 pt-3 bg-red-50/70 flex items-center gap-2 border-b border-red-200">
              <button
                type="button"
                onClick={() => setTab('policy')}
                className={`pb-2.5 px-2 text-xs font-bold border-b-2 transition-colors ${
                  tab === 'policy'
                    ? 'border-red-600 text-red-700'
                    : 'border-transparent text-slate-500 hover:text-red-600'
                }`}
              >
                Citizen Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => setTab('sql')}
                className={`pb-2.5 px-2 text-xs font-bold border-b-2 transition-colors ${
                  tab === 'sql'
                    ? 'border-red-600 text-red-700'
                    : 'border-transparent text-slate-500 hover:text-red-600'
                }`}
              >
                PostgreSQL &amp; RLS Schema Reference
              </button>
            </div>

            <div className="p-6 overflow-y-auto bg-white space-y-4 text-sm text-slate-700 leading-relaxed">
              {tab === 'policy' ? (
                <>
                  <p>
                    All civic reports, geo-location coordinates, and uploaded photographs submitted through{' '}
                    <strong className="text-red-700">CleanCity - Swachh Nagar</strong>{' '}
                    are authorized strictly for Karnataka municipal &amp; village maintenance, department dispatch, and resolution auditing.
                  </p>
                  <ul className="space-y-2.5 list-disc pl-5">
                    <li>
                      <strong className="text-red-700">Public Location Masking:</strong>{' '}
                      Public complaint cards round GPS coordinates to an approximate 100m ward zone. Exact street coordinates are visible exclusively to verified Municipal Committee Admins and assigned sub-officers.
                    </li>
                    <li>
                      <strong className="text-red-700">Contact &amp; Anonymity Protection:</strong>{' '}
                      Phone numbers and email addresses are never exposed in public feeds. Enabling the Anonymous toggle displays your report publicly as &ldquo;Anonymous Citizen&rdquo;.
                    </li>
                    <li>
                      <strong className="text-red-700">Media Sanitization:</strong>{' '}
                      Uploaded images (JPG, PNG, WEBP, max 10MB) are re-encoded client-side via Canvas to strip device EXIF metadata and renamed to random UUIDs before storage.
                    </li>
                    <li>
                      <strong className="text-red-700">Audit Trail Integrity:</strong>{' '}
                      Every status change by municipal staff records an immutable entry in the status audit log with timestamp and official remarks.
                    </li>
                  </ul>
                </>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-slate-500">
                      Production Supabase / PostgreSQL DDL + Row-Level Security policies
                    </p>
                    <button
                      type="button"
                      onClick={() => void copySql()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-300 bg-white text-xs font-semibold text-red-700 hover:bg-red-50"
                    >
                      {copied ? (
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>{copied ? 'Copied SQL' : 'Copy SQL'}</span>
                    </button>
                  </div>
                  <pre className="p-4 rounded-xl bg-slate-950 text-slate-100 font-mono text-xs overflow-x-auto leading-relaxed">
                    {SUPABASE_SQL_REFERENCE}
                  </pre>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
