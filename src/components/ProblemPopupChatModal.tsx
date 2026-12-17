import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  X,
  Send,
  ThumbsUp,
  MapPin,
  ArrowUpRight,
  Building2,
  Bot,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import { Complaint, ComplaintStatus } from '../types/civic';
import { CATEGORY_DEFAULT_PHOTO, CIVIC_CATEGORIES } from '../data/seedComplaints';
import { useAppContext } from '../theme/ThemeContext';
import { askCivicAssistant } from '../services/aiProxy';
import { KarnatakaNagaraSabeLogo } from './CivicLogos';
import { StatusInlineLabel, formatTimeAgo } from './CategoryVisual';

interface ProblemPopupChatModalProps {
  complaint: Complaint | null;
  onClose: () => void;
  onToggleUpvote: (id: string) => void;
  onOpenFullTimeline: (id: string) => void;
}

interface PopupMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
}

export function ProblemPopupChatModal({
  complaint,
  onClose,
  onToggleUpvote,
  onOpenFullTimeline,
}: ProblemPopupChatModalProps) {
  const { language } = useAppContext();
  const [messages, setMessages] = useState<PopupMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!complaint) return;
    const cat =
      CIVIC_CATEGORIES.find((c) => c.id === complaint.category) ||
      CIVIC_CATEGORIES[7];
    const dept = complaint.assignedDepartment || cat.department;
    const statusLabel =
      complaint.status === ComplaintStatus.RESOLVED
        ? 'Resolved with verified after-photo'
        : complaint.status === ComplaintStatus.IN_PROGRESS
        ? 'Field crew actively working'
        : complaint.status === ComplaintStatus.VERIFIED
        ? 'Verified & queued for dispatch'
        : 'Submitted & received by Municipal Intake';

    setMessages([
      {
        id: `intro-${complaint.id}`,
        role: 'model',
        text:
          language === 'kn'
            ? `ಸ್ವಚ್ಛ ನಗರ, ಹಸಿರು ನಗರ! ಇದು ${complaint.city} (${complaint.ward}) ದೂರು ${complaint.id}. ಇಲಾಖೆ: ${dept} (SLA: ${cat.slaHours} ಗಂಟೆ). ಪ್ರಸ್ತುತ ಸ್ಥಿತಿ: ${statusLabel}. ಈ ಸಮಸ್ಯೆಯ ಬಗ್ಗೆ ನನಗೆ ಏನಾದರೂ ಕೇಳಿ!`
            : `Clean City, Green City! I'm your Swachh Nagar Problem Guide for ${complaint.id} in ${complaint.city} (${complaint.ward}). Currently: ${statusLabel} under ${dept} (target SLA: ${cat.slaHours}h). Tap a question below or ask me anything about this problem!`,
      },
    ]);
    setInput('');
  }, [complaint?.id, language]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  useEffect(() => {
    if (!complaint) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [complaint, onClose]);

  if (!complaint) return null;

  const cat =
    CIVIC_CATEGORIES.find((c) => c.id === complaint.category) ||
    CIVIC_CATEGORIES[7];
  const problemPhoto = complaint.imageUrl || CATEGORY_DEFAULT_PHOTO[complaint.category];

  const quickQuestions = [
    'Who is fixing this & ETA?',
    'Why does this happen at this spot?',
    'Draft a polite ward follow-up',
  ];

  const sendChat = async (question: string) => {
    const trimmed = question.trim();
    if (!trimmed || loading) return;

    const userMsg: PopupMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    const contextualPrompt = `About civic complaint ${complaint.id} ("${complaint.title}") at ${complaint.approxAddress}, ${complaint.city} (Category: ${cat.labelEn}, Department: ${complaint.assignedDepartment || cat.department}, Status: ${complaint.status}, SLA: ${cat.slaHours}h): ${trimmed}`;
    const res = await askCivicAssistant(
      contextualPrompt,
      nextHistory.map((m) => ({ role: m.role, text: m.text })),
      language
    );

    setMessages((prev) => [
      ...prev,
      {
        id: `m-${Date.now()}`,
        role: 'model',
        text: res.reply,
      },
    ]);
    setLoading(false);
  };

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-label={`Problem Pop-Up Assistant for ${complaint.id}`}
      >
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-red-950/60 backdrop-blur-sm"
        />

        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 14 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 14 }}
          transition={{ type: 'spring', stiffness: 380, damping: 28 }}
          className="relative z-10 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden rounded-2xl border-4 border-red-600 bg-red-600 shadow-2xl shadow-red-950/40"
        >
          {/* Red Pop-Up Header + Original Govt of Karnataka Logo (ಮಹಾನಗರ ಪಾಲಿಕೆ) */}
          <div className="px-4 sm:px-6 py-3.5 bg-red-600 text-white flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <KarnatakaNagaraSabeLogo size={42} lightText compact />
              <span className="hidden sm:inline-block h-8 w-px bg-red-400/50" aria-hidden="true" />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold bg-red-800/70 px-2 py-0.5 rounded-md">
                    {complaint.id}
                  </span>
                  <span className="text-xs font-medium text-red-100 truncate">
                    {complaint.city} · {complaint.ward}
                  </span>
                </div>
                <p className="font-display text-sm sm:text-base font-bold truncate mt-0.5">
                  {cat.icon} {complaint.title}
                </p>
              </div>
            </div>

            <motion.button
              type="button"
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.92 }}
              onClick={onClose}
              aria-label="Close red problem pop-up"
              className="p-2 rounded-xl bg-white text-red-600 hover:bg-red-50 shadow-sm shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </motion.button>
          </div>

          {/* Two-Column Friendly Pop-Up Body: Actual Photo Left + Interactive Chatbot Right */}
          <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 overflow-y-auto bg-red-50/40">
            {/* Left: Actual Photo & Problem Details */}
            <div className="lg:col-span-6 p-4 sm:p-5 bg-white border-b lg:border-b-0 lg:border-r border-red-200 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="relative overflow-hidden rounded-xl border-2 border-red-600/25 bg-slate-100 h-56 sm:h-64">
                  <img
                    src={problemPhoto}
                    alt={`Actual field photo of ${complaint.title}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                  <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-600 text-white text-[11px] font-bold shadow-sm">
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Actual Field Photo</span>
                  </div>
                  {complaint.afterImageUrl && (
                    <div className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold shadow-sm">
                      After-Proof Available
                    </div>
                  )}
                  <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-xs text-white">
                    <span className="font-semibold truncate">{complaint.approxAddress}</span>
                    <span className="font-mono text-[11px] shrink-0">
                      {formatTimeAgo(complaint.createdAt)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <StatusInlineLabel status={complaint.status} language={language} />
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-red-700">
                    <Building2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{complaint.assignedDepartment || cat.department}</span>
                  </span>
                </div>

                <p className="text-sm text-slate-700 leading-relaxed">
                  {complaint.description}
                </p>

                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900 space-y-1">
                  <p className="flex items-center gap-1.5 font-semibold">
                    <MapPin className="w-3.5 h-3.5 text-red-600 shrink-0" aria-hidden="true" />
                    <span>{complaint.address}</span>
                  </p>
                  <p className="flex items-center gap-1.5 text-red-700">
                    <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      Target Municipal SLA: {cat.slaHours} hours · Reporter: {complaint.reporterName}
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-red-100">
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 1.12, y: -3 }}
                  onClick={() => onToggleUpvote(complaint.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold tabular-nums transition-colors ${
                    complaint.upvotedByMe
                      ? 'border-red-600 bg-red-600 text-white'
                      : 'border-red-600/30 bg-white text-red-600 hover:bg-red-50'
                  }`}
                >
                  <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Support Issue ({complaint.upvotes})</span>
                </motion.button>

                <button
                  type="button"
                  onClick={() => {
                    onOpenFullTimeline(complaint.id);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-colors"
                >
                  <span>Full Timeline &amp; Before/After</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Right: Friendly Problem Chatbot */}
            <div className="lg:col-span-6 flex flex-col bg-white min-h-[340px] max-h-[460px] lg:max-h-none">
              <div className="px-4 py-3 bg-red-50 border-b border-red-200 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-red-600 text-white flex items-center justify-center">
                    <Bot className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-xs font-bold text-red-700">
                      Civic Problem Chatbot
                    </p>
                    <p className="text-[11px] text-red-600/80">
                      Friendly guidance · ಮಹಾನಗರ ಪಾಲಿಕೆ, Govt of Karnataka
                    </p>
                  </div>
                </div>
              </div>

              <div
                ref={scrollRef}
                aria-live="polite"
                className="flex-1 overflow-y-auto p-4 space-y-3 bg-white"
              >
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${
                      m.role === 'user' ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                        m.role === 'user'
                          ? 'bg-red-600 text-white'
                          : 'bg-red-50 text-slate-900 border border-red-200'
                      }`}
                    >
                      {m.text}
                    </div>
                  </div>
                ))}
                {loading && (
                  <div className="w-2/3 h-10 rounded-2xl skeleton-shimmer" aria-label="Chatbot thinking" />
                )}
              </div>

              <div className="px-3 py-2 bg-red-50/70 border-t border-red-100 flex items-center gap-1.5 overflow-x-auto">
                {quickQuestions.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void sendChat(q)}
                    className="px-2.5 py-1.5 rounded-lg border border-red-600/30 bg-white text-xs font-semibold text-red-700 hover:bg-red-600 hover:text-white transition-colors whitespace-nowrap shrink-0"
                  >
                    {q}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendChat(input);
                }}
                className="p-3 border-t border-red-200 bg-white flex items-center gap-2"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask chatbot about this issue, crew, or repair steps..."
                  className="flex-1 px-3 py-2 rounded-xl border border-red-300 bg-white text-sm text-slate-900 placeholder:text-red-400 focus:outline-none focus:ring-2 focus:ring-red-500/40"
                />
                <motion.button
                  type="submit"
                  whileHover={{ scale: 1.06 }}
                  whileTap={{ scale: 0.94 }}
                  disabled={loading || !input.trim()}
                  aria-label="Send message to problem chatbot"
                  className="p-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white disabled:opacity-40 transition-colors shrink-0"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                </motion.button>
              </form>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
