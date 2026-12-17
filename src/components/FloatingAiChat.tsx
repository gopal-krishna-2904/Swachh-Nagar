import React, { useState, useRef, useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  MessageSquare,
  X,
  Send,
  Copy,
  Check,
  RotateCcw,
  Camera,
} from 'lucide-react';
import { useAppContext } from '../theme/ThemeContext';
import { askCivicAssistant } from '../services/aiProxy';
import { CATEGORY_DEFAULT_PHOTO, CIVIC_CATEGORIES } from '../data/seedComplaints';
import { ComplaintCategory } from '../types/civic';
import { KarnatakaNagaraSabeLogo } from './CivicLogos';

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  source?: 'gemini' | 'fallback';
  notice?: string;
  photoCategory?: ComplaintCategory;
  showGallery?: boolean;
}

const QUICK_CHIPS = [
  'Show actual problem photos',
  'How do I report a water leak?',
  'Which Karnataka villages are covered?',
  'Explain municipal SLA timelines',
];

function detectPhotoCategory(text: string): ComplaintCategory | undefined {
  const lower = text.toLowerCase();
  if (lower.includes('pothole') || lower.includes('road')) return ComplaintCategory.POTHOLE;
  if (lower.includes('garbage') || lower.includes('waste')) return ComplaintCategory.GARBAGE;
  if (lower.includes('light') || lower.includes('lamp')) return ComplaintCategory.STREETLIGHT;
  if (lower.includes('water') || lower.includes('pipe') || lower.includes('valve'))
    return ComplaintCategory.WATER;
  if (lower.includes('drain') || lower.includes('sewage') || lower.includes('stagnant'))
    return ComplaintCategory.DRAINAGE;
  if (lower.includes('park') || lower.includes('garden')) return ComplaintCategory.PARK;
  if (lower.includes('traffic') || lower.includes('footpath') || lower.includes('sign'))
    return ComplaintCategory.TRAFFIC;
  return undefined;
}

function FormattedText({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5 text-sm leading-relaxed">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return null;
        const segments = trimmed.split(/(\*\*[^*]+\*\*)/g);
        return (
          <p key={i} className="break-words">
            {segments.map((seg, idx) =>
              seg.startsWith('**') && seg.endsWith('**') ? (
                <strong key={idx} className="font-semibold text-red-700">
                  {seg.slice(2, -2)}
                </strong>
              ) : (
                <span key={idx}>{seg}</span>
              )
            )}
          </p>
        );
      })}
    </div>
  );
}

export function FloatingAiChat() {
  const { language } = useAppContext();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'model',
      text:
        language === 'kn'
          ? 'ಸ್ವಚ್ಛ ನಗರ, ಹಸಿರು ನಗರ! ನಾನು ಸ್ವಚ್ಛ ನಗರ ನಾಗರಿಕ ಚಾಟ್‌ಬಾಟ್. ಕರ್ನಾಟಕದ ನಗರಗಳು ಮತ್ತು ಗ್ರಾಮ ಪಂಚಾಯತಿಗಳ ದೂರುಗಳು, ನೈಜ ಚಿತ್ರಗಳು ಹಾಗೂ ಟ್ರ್ಯಾಕಿಂಗ್ ಬಗ್ಗೆ ಕೇಳಿ!'
          : 'Clean City, Green City! I am your Swachh Nagar Civic Chatbot. Ask about any city or village hotspot, view actual field photos of problems, or get step-by-step reporting help.',
      source: 'fallback',
      showGallery: false,
    },
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open]);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');

    if (trimmed.toLowerCase().includes('actual problem photo') || trimmed.toLowerCase().includes('show photo')) {
      setMessages((prev) => [
        ...prev,
        {
          id: `m-${Date.now()}`,
          role: 'model',
          text: 'Here are actual field photographs of common civic problems across Karnataka cities & villages. Tap any issue category below to learn how fast the Municipal Committee resolves it:',
          source: 'fallback',
          showGallery: true,
        },
      ]);
      return;
    }

    setLoading(true);
    const history = nextMessages.map((m) => ({ role: m.role, text: m.text }));
    const res = await askCivicAssistant(trimmed, history, language);
    const matchedCategory = detectPhotoCategory(trimmed);

    setMessages((prev) => [
      ...prev,
      {
        id: `m-${Date.now()}`,
        role: 'model',
        text: res.reply,
        source: res.source,
        notice: res.notice,
        photoCategory: matchedCategory,
      },
    ]);
    setLoading(false);
  };

  const regenerateLast = async () => {
    const lastUser = [...messages].reverse().find((m) => m.role === 'user');
    if (!lastUser || loading) return;
    await sendMessage(lastUser.text);
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore clipboard denial
    }
  };

  return (
    <>
      {/* Bold Red Pop-Up Chatbot Trigger */}
      <motion.button
        type="button"
        whileHover={{ scale: 1.06, y: -2 }}
        whileTap={{ scale: 1.16, y: -5 }}
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'Close civic chatbot' : 'Open civic chatbot'}
        className="fixed bottom-18 md:bottom-6 right-4 sm:right-6 z-40 inline-flex items-center gap-2 px-4 py-3 rounded-2xl bg-red-600 hover:bg-red-700 border-2 border-white text-white text-sm font-bold shadow-xl shadow-red-900/30 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
      >
        {open ? (
          <X className="w-4 h-4 text-white" aria-hidden="true" />
        ) : (
          <MessageSquare className="w-4 h-4 text-white" aria-hidden="true" />
        )}
        <span className="whitespace-nowrap">Civic Chatbot</span>
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.aside
            initial={{ opacity: 0, y: 18, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            aria-label="Swachh Nagar Red Civic Chatbot Pop-Up"
            className="fixed bottom-34 md:bottom-22 right-4 sm:right-6 z-40 w-[calc(100vw-2rem)] sm:w-[410px] max-h-[72vh] flex flex-col overflow-hidden rounded-2xl border-4 border-red-600 bg-white text-slate-900 shadow-2xl shadow-red-950/35"
          >
            {/* Red Pop-Up Header with Original Govt of Karnataka Logo (ಮಹಾನಗರ ಪಾಲಿಕೆ) */}
            <div className="px-4 py-3 bg-red-600 text-white flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <KarnatakaNagaraSabeLogo size={36} lightText compact />
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-white truncate">
                    Swachh Nagar Chatbot
                  </p>
                  <p className="text-[11px] text-red-100 truncate">
                    ಮಹಾನಗರ ಪಾಲಿಕೆ · Mahanagara Palike Helpdesk
                  </p>
                </div>
              </div>
              <motion.button
                type="button"
                whileHover={{ scale: 1.08 }}
                whileTap={{ scale: 0.94 }}
                onClick={() => setOpen(false)}
                aria-label="Close chatbot pop-up"
                className="p-1.5 rounded-lg bg-white text-red-600 hover:bg-red-50 shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </motion.button>
            </div>

            <div
              ref={scrollRef}
              aria-live="polite"
              className="flex-1 overflow-y-auto p-4 space-y-3 bg-white"
            >
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.role === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 ${
                      msg.role === 'user'
                        ? 'bg-red-600 text-white'
                        : 'bg-red-50/70 text-slate-900 border border-red-200 shadow-xs'
                    }`}
                  >
                    <FormattedText text={msg.text} />

                    {/* Actual Field Photo Preview inside Chatbot */}
                    {msg.photoCategory && (
                      <div className="mt-2.5 overflow-hidden rounded-xl border border-red-300 bg-white">
                        <img
                          src={CATEGORY_DEFAULT_PHOTO[msg.photoCategory]}
                          alt={`Actual field photo for ${msg.photoCategory}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-32 object-cover"
                        />
                        <div className="px-2.5 py-1.5 bg-red-600 text-white text-[11px] font-semibold flex items-center justify-between">
                          <span>Actual Field Reference Photo</span>
                          <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                        </div>
                      </div>
                    )}

                    {/* Multi-photo visual selector inside Chatbot */}
                    {msg.showGallery && (
                      <div className="mt-2.5 grid grid-cols-2 gap-2">
                        {CIVIC_CATEGORIES.slice(0, 6).map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => void sendMessage(`Tell me SLA & repair process for ${c.labelEn}`)}
                            className="group overflow-hidden rounded-xl border border-red-300 bg-white text-left hover:border-red-600 transition-colors"
                          >
                            <img
                              src={CATEGORY_DEFAULT_PHOTO[c.id]}
                              alt={c.labelEn}
                              referrerPolicy="no-referrer"
                              className="w-full h-16 object-cover group-hover:scale-105 transition-transform"
                            />
                            <p className="px-2 py-1 text-[11px] font-semibold text-red-700 truncate">
                              {c.icon} {c.labelEn.split('/')[0]}
                            </p>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {msg.role === 'model' && msg.id !== 'welcome' && (
                    <div className="flex items-center gap-3 mt-1 px-1 text-xs text-red-600">
                      <button
                        type="button"
                        onClick={() => void handleCopy(msg.id, msg.text)}
                        className="inline-flex items-center gap-1 hover:opacity-80"
                      >
                        {copiedId === msg.id ? (
                          <Check className="w-3 h-3" aria-hidden="true" />
                        ) : (
                          <Copy className="w-3 h-3" aria-hidden="true" />
                        )}
                        <span>{copiedId === msg.id ? 'Copied' : 'Copy'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void regenerateLast()}
                        className="inline-flex items-center gap-1 hover:opacity-80"
                      >
                        <RotateCcw className="w-3 h-3" aria-hidden="true" />
                        <span>Regenerate</span>
                      </button>
                      {msg.notice && (
                        <span className="text-[11px] text-red-500">
                          Local guide mode
                        </span>
                      )}
                    </div>
                  )}
                </div>
              ))}
              {loading && (
                <div className="w-3/4 h-12 rounded-2xl skeleton-shimmer" aria-label="Chatbot typing" />
              )}
            </div>

            {/* Quick Prompt Chips */}
            <div className="px-3 py-2 bg-red-50/70 border-t border-red-100 flex items-center gap-1.5 overflow-x-auto">
              {QUICK_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => void sendMessage(chip)}
                  className="px-2.5 py-1.5 rounded-lg border border-red-600/30 bg-white text-xs font-semibold text-red-700 hover:bg-red-600 hover:text-white whitespace-nowrap shrink-0 transition-colors"
                >
                  {chip}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage(input);
              }}
              className="p-3 border-t border-red-200 bg-white flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about cities, villages, hotspots, or photos..."
                className="flex-1 px-3 py-2 rounded-xl border border-red-300 bg-white text-sm text-slate-900 placeholder:text-red-400 focus:outline-none focus:ring-2 focus:ring-red-500/40"
              />
              <motion.button
                type="submit"
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.94 }}
                disabled={loading || !input.trim()}
                aria-label="Send message"
                className="p-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white disabled:opacity-40 transition-colors shrink-0"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
              </motion.button>
            </form>
          </motion.aside>
        )}
      </AnimatePresence>
    </>
  );
}
