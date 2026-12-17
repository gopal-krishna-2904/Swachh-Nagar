import React from 'react';
import { motion, useScroll } from 'motion/react';
import {
  Sun,
  Moon,
  Search,
  Languages,
  LogOut,
  UserCheck,
} from 'lucide-react';
import { AppView } from '../types/civic';
import { useAppContext } from '../theme/ThemeContext';
import { TRANSLATIONS } from '../data/i18n';
import {
  KarnatakaNagaraSabeLogo,
  SwachhNagarAppIcon,
} from './CivicLogos';

interface NavbarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onOpenActionPopup: (mode: 'report' | 'track') => void;
  onOpenCommandPalette: () => void;
  onOpenAuth: () => void;
  onLogout: () => void;
}

export function Navbar({
  activeView,
  onNavigate,
  onOpenActionPopup,
  onOpenCommandPalette,
  onOpenAuth,
  onLogout,
}: NavbarProps) {
  const { theme, toggleTheme, language, toggleLanguage, session } = useAppContext();
  const t = TRANSLATIONS[language];
  const { scrollYProgress } = useScroll();

  const navItems: Array<{ id: AppView; label: string }> = [
    { id: 'explore', label: t.navExplore },
    { id: 'report', label: t.navReport },
    { id: 'track', label: t.navTrack },
    { id: 'admin', label: t.navAdmin },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[#B9375E]/15 dark:border-white/10 bg-white/90 dark:bg-[#111520]/85 backdrop-blur-xl">
        {/* Scroll progress bar */}
        <motion.div
          className="h-0.5 bg-[#B9375E] origin-left"
          style={{ scaleX: scrollYProgress }}
        />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Govt of Karnataka Icon at Top-Left + Space + Swachh Nagar App Icon */}
          <button
            type="button"
            onClick={() => onNavigate('explore')}
            className="inline-flex items-center gap-3.5 sm:gap-4 text-left font-display text-lg sm:text-xl font-bold tracking-tight text-[#B9375E] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B9375E] rounded-lg"
          >
            <KarnatakaNagaraSabeLogo size={42} className="shrink-0" />
            <span className="inline-flex items-center gap-2.5 shrink-0">
              <SwachhNagarAppIcon size={34} className="shrink-0" />
              <span>{t.brand}</span>
            </span>
          </button>

          {/* Zone 2: 4 Single-line Navigation Links */}
          <nav
            aria-label="Primary Navigation"
            className="hidden md:flex items-center gap-1"
          >
            {navItems.map((item) => {
              const isActive = activeView === item.id;
              return (
                <motion.button
                  key={item.id}
                  type="button"
                  whileHover={{ y: -1, scale: 1.03 }}
                  whileTap={{ y: -5, scale: 1.1 }}
                  transition={{ type: 'spring', stiffness: 460, damping: 20 }}
                  onClick={() => {
                    if (item.id === 'report' || item.id === 'track') {
                      onOpenActionPopup(item.id);
                    } else {
                      onNavigate(item.id);
                    }
                  }}
                  className={`relative px-3.5 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#B9375E] ${
                    isActive
                      ? 'text-[#B9375E]'
                      : 'text-slate-600 dark:text-slate-300 hover:text-[#B9375E]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="nav-active-pill"
                      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                      className="absolute inset-0 rounded-lg bg-[#B9375E]/10"
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </motion.button>
              );
            })}
          </nav>

          {/* Zone 3: White Pop-Up Utility Icons (#B9375E front color) + Primary Action */}
          <div className="flex items-center gap-2 shrink-0">
            <motion.button
              type="button"
              whileHover={{ scale: 1.05, y: -1 }}
              whileTap={{ scale: 1.15, y: -5 }}
              onClick={onOpenCommandPalette}
              aria-label="Open command search"
              title="Command Search (Ctrl+K / Cmd+K)"
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border border-[#B9375E]/20 bg-white text-xs font-semibold text-[#B9375E] shadow-xs hover:shadow-md transition-shadow whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#B9375E]"
            >
              <Search className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline font-mono text-[11px]">⌘K</span>
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ scale: 1.05, y: -1 }}
              whileTap={{ scale: 1.15, y: -5 }}
              onClick={toggleLanguage}
              aria-label={language === 'en' ? 'Switch to Kannada' : 'Switch to English'}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-[#B9375E]/20 bg-white text-xs font-semibold text-[#B9375E] shadow-xs hover:shadow-md transition-shadow whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#B9375E]"
            >
              <Languages className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{language === 'en' ? 'ಕನ್ನಡ' : 'EN'}</span>
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ scale: 1.05, y: -1 }}
              whileTap={{ scale: 1.15, y: -5 }}
              onClick={toggleTheme}
              aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
              className="p-2 rounded-lg border border-[#B9375E]/20 bg-white text-[#B9375E] shadow-xs hover:shadow-md transition-shadow shrink-0 focus-visible:outline-2 focus-visible:outline-[#B9375E]"
            >
              {theme === 'light' ? (
                <Moon className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Sun className="w-4 h-4" aria-hidden="true" />
              )}
            </motion.button>

            {session ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onNavigate(session.role === 'citizen' ? 'track' : 'admin')
                  }
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#B9375E] text-white text-xs font-semibold whitespace-nowrap shrink-0 hover:bg-[#9F294D] transition-colors"
                >
                  <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="max-w-[110px] truncate">{session.fullName}</span>
                </button>
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.05, y: -1 }}
                  whileTap={{ scale: 1.15, y: -5 }}
                  onClick={onLogout}
                  aria-label={t.signOut}
                  title={t.signOut}
                  className="p-2 rounded-lg border border-[#B9375E]/20 bg-white text-[#B9375E] hover:shadow-md transition-shadow shrink-0"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                </motion.button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="px-4 py-2 rounded-lg bg-[#B9375E] hover:bg-[#9F294D] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B9375E]"
              >
                {t.signIn}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile bottom navigation bar (< 15% mobile viewport height) */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 border-t border-[#B9375E]/15 dark:border-white/10 bg-white/95 dark:bg-[#111520]/95 backdrop-blur-xl grid grid-cols-4"
      >
        {navItems.map((item) => {
          const isActive = activeView === item.id;
          return (
            <motion.button
              key={item.id}
              type="button"
              whileTap={{ y: -6, scale: 1.12 }}
              transition={{ type: 'spring', stiffness: 480, damping: 20 }}
              onClick={() => {
                if (item.id === 'report' || item.id === 'track') {
                  onOpenActionPopup(item.id);
                } else {
                  onNavigate(item.id);
                }
              }}
              className={`flex items-center justify-center text-xs font-medium whitespace-nowrap transition-colors ${
                isActive
                  ? 'text-[#B9375E] font-semibold'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {item.label}
            </motion.button>
          );
        })}
      </nav>
    </>
  );
}
