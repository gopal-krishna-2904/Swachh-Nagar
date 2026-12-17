import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { AppProvider, useAppContext } from './theme/ThemeContext';
import { AppView, Complaint, ComplaintCategory } from './types/civic';
import {
  deleteComplaint,
  fetchComplaints,
  logoutSession,
  toggleUpvote,
} from './services/civicApi';
import { Navbar } from './components/Navbar';
import { AwarenessHeadlineBar } from './components/AwarenessHeadlineBar';
import { ActionLauncherModal } from './components/ActionLauncherModal';
import { CommandPalette } from './components/CommandPalette';
import { FloatingAiChat } from './components/FloatingAiChat';
import { AuthModal } from './components/AuthModal';
import { PrivacyModal } from './components/PrivacyModal';
import { ProblemPopupChatModal } from './components/ProblemPopupChatModal';
import { ExplorePage } from './pages/ExplorePage';
import { ReportPage } from './pages/ReportPage';
import { TrackPage } from './pages/TrackPage';
import { AdminPage } from './pages/AdminPage';
import { TRANSLATIONS } from './data/i18n';
import {
  KarnatakaNagaraSabeLogo,
  SwachhNagarAppIcon,
} from './components/CivicLogos';

function pathToView(pathname: string): AppView {
  if (pathname.startsWith('/report')) return 'report';
  if (pathname.startsWith('/track')) return 'track';
  if (pathname.startsWith('/admin')) return 'admin';
  return 'explore';
}

function viewToPath(view: AppView): string {
  switch (view) {
    case 'report':
      return '/report';
    case 'track':
      return '/track';
    case 'admin':
      return '/admin';
    default:
      return '/';
  }
}

function PortalShell() {
  const { language, session, setSession } = useAppContext();
  const t = TRANSLATIONS[language];

  const [activeView, setActiveView] = useState<AppView>(() =>
    pathToView(window.location.pathname)
  );
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTrackId, setSelectedTrackId] = useState('SN-2026-1041');
  const [popupComplaintId, setPopupComplaintId] = useState<string | null>(null);
  const [actionPopupMode, setActionPopupMode] = useState<'report' | 'track' | null>(null);
  const [actionPopupCategory, setActionPopupCategory] = useState<ComplaintCategory | undefined>(
    undefined
  );
  const [reportDraftSeed, setReportDraftSeed] = useState<{
    category?: ComplaintCategory;
    city?: string;
    nonce: number;
  }>({ nonce: 0 });

  const [commandOpen, setCommandOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'citizen' | 'admin'>('citizen');
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const loadComplaints = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchComplaints(undefined, session?.token);
      setComplaints(list);
    } catch {
      // Keep existing state on transient error
    } finally {
      setLoading(false);
    }
  }, [session?.token]);

  useEffect(() => {
    void loadComplaints();
  }, [loadComplaints]);

  useEffect(() => {
    const onPopState = () => {
      setActiveView(pathToView(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3600);
  };

  const navigate = (view: AppView) => {
    setActiveView(view);
    const nextPath = viewToPath(view);
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleInspectComplaint = (id: string) => {
    setSelectedTrackId(id);
    navigate('track');
  };

  const handleOpenProblemPopup = (id: string) => {
    setPopupComplaintId(id);
  };

  const handleOpenActionPopup = (
    mode: 'report' | 'track',
    category?: ComplaintCategory
  ) => {
    setActionPopupCategory(category);
    setActionPopupMode(mode);
  };

  const handleProceedReportFromPopup = (category?: ComplaintCategory, city?: string) => {
    setReportDraftSeed((prev) => ({
      category,
      city,
      nonce: prev.nonce + 1,
    }));
    navigate('report');
  };

  const popupComplaint = useMemo(
    () => complaints.find((c) => c.id === popupComplaintId) || null,
    [complaints, popupComplaintId]
  );

  const handleToggleUpvote = async (id: string) => {
    try {
      const res = await toggleUpvote(id, session?.token);
      setComplaints((prev) =>
        prev.map((c) =>
          c.id === id ? { ...c, upvotes: res.upvotes, upvotedByMe: res.upvotedByMe } : c
        )
      );
    } catch {
      // Ignore upvote error
    }
  };

  const handleReportSubmitted = (created: Complaint) => {
    setComplaints((prev) => [created, ...prev]);
    setSelectedTrackId(created.id);
    setPopupComplaintId(created.id);
    navigate('track');
    showToast(`Report ${created.id} submitted to ${created.assignedDepartment || 'ಮಹಾನಗರ ಪಾಲಿಕೆ (Mahanagara Palike)'}.`);
  };

  const handleDeleteOwn = async (id: string) => {
    if (!session?.token) return;
    await deleteComplaint(id, session.token);
    setComplaints((prev) => prev.filter((c) => c.id !== id));
    navigate('explore');
    showToast(`Report ${id} withdrawn.`);
  };

  const handleLogout = async () => {
    if (session?.token) {
      await logoutSession(session.token).catch(() => undefined);
    }
    setSession(null);
    showToast('Signed out.');
  };

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-[#090B10] text-[#0F172A] dark:text-[#F8FAFC] transition-colors">
      <Navbar
        activeView={activeView}
        onNavigate={navigate}
        onOpenActionPopup={(mode) => handleOpenActionPopup(mode)}
        onOpenCommandPalette={() => setCommandOpen(true)}
        onOpenAuth={() => {
          setAuthMode('citizen');
          setAuthOpen(true);
        }}
        onLogout={() => void handleLogout()}
      />

      {/* Highlighted Cleanliness Awareness Headlines & Day-to-Day Work Updates Above Interface */}
      <AwarenessHeadlineBar
        complaints={complaints}
        onOpenPopup={handleOpenProblemPopup}
      />

      {/* Bold Red Pop-Up Toast Notification */}
      <div aria-live="polite" className="fixed top-20 right-4 z-50 pointer-events-none">
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.95 }}
              className="pointer-events-auto px-4 py-3 rounded-xl border-2 border-white bg-red-600 shadow-xl shadow-red-950/30 text-xs font-bold text-white"
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeView}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
          >
            {activeView === 'explore' && (
              <ExplorePage
                complaints={complaints}
                loading={loading}
                onNavigate={navigate}
                onOpenActionPopup={handleOpenActionPopup}
                onInspectComplaint={handleInspectComplaint}
                onOpenPopup={handleOpenProblemPopup}
                onToggleUpvote={(id) => void handleToggleUpvote(id)}
              />
            )}

            {activeView === 'report' && (
              <ReportPage
                key={reportDraftSeed.nonce}
                initialCategory={reportDraftSeed.category}
                initialCity={reportDraftSeed.city}
                onSubmitted={handleReportSubmitted}
                onOpenPrivacy={() => setPrivacyOpen(true)}
                onInspectDuplicate={handleOpenProblemPopup}
              />
            )}

            {activeView === 'track' && (
              <TrackPage
                complaints={complaints}
                selectedId={selectedTrackId}
                onSelectId={setSelectedTrackId}
                onToggleUpvote={(id) => void handleToggleUpvote(id)}
                onDeleteOwn={handleDeleteOwn}
              />
            )}

            {activeView === 'admin' && (
              <AdminPage
                complaints={complaints}
                onRefresh={loadComplaints}
                onOpenAdminLogin={() => {
                  setAuthMode('admin');
                  setAuthOpen(true);
                }}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <footer className="border-t border-[#B9375E]/15 dark:border-white/10 py-6 px-4 sm:px-6 mb-14 md:mb-0 bg-white dark:bg-[#090B10]">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-600 dark:text-slate-400">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4">
            <KarnatakaNagaraSabeLogo size={42} />
            <SwachhNagarAppIcon size={34} />
            <p>
              “Clean City, Green City” · CleanCity - Swachh Nagar · ಮಹಾನಗರ ಪಾಲಿಕೆ (Mahanagara Palike), Government of Karnataka
            </p>
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setPrivacyOpen(true)}
              className="text-[#B9375E] hover:underline underline-offset-4 font-medium"
            >
              {t.privacyPolicy}
            </button>
            <button
              type="button"
              onClick={() => handleOpenActionPopup('report')}
              className="text-[#B9375E] hover:underline underline-offset-4 font-medium"
            >
              {t.navReport}
            </button>
          </div>
        </div>
      </footer>

      <ActionLauncherModal
        mode={actionPopupMode}
        initialCategory={actionPopupCategory}
        complaints={complaints}
        onClose={() => setActionPopupMode(null)}
        onProceedReport={handleProceedReportFromPopup}
        onSelectTrackComplaint={handleInspectComplaint}
        onOpenProblemPopup={handleOpenProblemPopup}
      />

      <ProblemPopupChatModal
        complaint={popupComplaint}
        onClose={() => setPopupComplaintId(null)}
        onToggleUpvote={(id) => void handleToggleUpvote(id)}
        onOpenFullTimeline={handleInspectComplaint}
      />

      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        complaints={complaints}
        onNavigate={navigate}
        onOpenActionPopup={(mode) => handleOpenActionPopup(mode)}
        onSelectComplaint={handleOpenProblemPopup}
      />

      <AuthModal
        open={authOpen}
        initialMode={authMode}
        onClose={() => setAuthOpen(false)}
        onSuccess={(s) => {
          setSession(s);
          showToast(`Signed in as ${s.fullName}`);
        }}
      />

      <PrivacyModal open={privacyOpen} onClose={() => setPrivacyOpen(false)} />

      <FloatingAiChat />
    </div>
  );
}

class PortalErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-white text-slate-900">
          <div className="max-w-md w-full rounded-2xl border-2 border-red-600 p-6 text-center space-y-4 shadow-lg">
            <h1 className="font-display text-lg font-bold text-red-700">
              CleanCity - Swachh Nagar
            </h1>
            <p className="text-sm text-slate-600">
              A view encountered an unexpected error. Tap below to reload the portal safely.
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false });
                window.location.href = '/';
              }}
              className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700"
            >
              Reload Portal
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <PortalErrorBoundary>
        <AppProvider>
          <PortalShell />
        </AppProvider>
      </PortalErrorBoundary>
    </MotionConfig>
  );
}
