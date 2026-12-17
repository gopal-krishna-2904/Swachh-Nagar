import React, { useMemo, useState } from 'react';
import {
  Search,
  MapPin,
  ThumbsUp,
  Trash2,
  Clock,
  CheckCircle2,
  Building2,
} from 'lucide-react';
import { Complaint, ComplaintStatus } from '../types/civic';
import { useAppContext } from '../theme/ThemeContext';
import { TRANSLATIONS } from '../data/i18n';
import { CIVIC_CATEGORIES } from '../data/seedComplaints';
import { BeforeAfterSlider } from '../components/BeforeAfterSlider';
import { CivicMediaPreview, StatusInlineLabel } from '../components/CategoryVisual';
import { RoadmapGenerator } from '../components/RoadmapGenerator';

interface TrackPageProps {
  complaints: Complaint[];
  selectedId: string;
  onSelectId: (id: string) => void;
  onToggleUpvote: (id: string) => void;
  onDeleteOwn: (id: string) => Promise<void>;
}

export function TrackPage({
  complaints,
  selectedId,
  onSelectId,
  onToggleUpvote,
  onDeleteOwn,
}: TrackPageProps) {
  const { language, session } = useAppContext();
  const t = TRANSLATIONS[language];
  const [lookupInput, setLookupInput] = useState(selectedId);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const activeComplaint = useMemo(() => {
    return (
      complaints.find(
        (c) => c.id.toLowerCase() === selectedId.trim().toLowerCase()
      ) || complaints[0]
    );
  }, [complaints, selectedId]);

  const myReports = useMemo(() => {
    if (!session) return [];
    return complaints.filter((c) => c.userId === session.id);
  }, [complaints, session]);

  const resolvedSamples = useMemo(
    () => complaints.filter((c) => c.status === ComplaintStatus.RESOLVED && c.afterImageUrl),
    [complaints]
  );

  const handleLookup = (e: React.FormEvent) => {
    e.preventDefault();
    if (lookupInput.trim()) {
      onSelectId(lookupInput.trim());
    }
  };

  const canDeleteOwn =
    Boolean(session) &&
    Boolean(activeComplaint) &&
    activeComplaint.userId === session?.id &&
    activeComplaint.status === ComplaintStatus.RECEIVED;

  const handleDelete = async () => {
    if (!activeComplaint) return;
    setDeleteError(null);
    setDeleting(true);
    try {
      await onDeleteOwn(activeComplaint.id);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Unable to delete report.');
    } finally {
      setDeleting(false);
    }
  };

  if (!activeComplaint) {
    return null;
  }

  const cat =
    CIVIC_CATEGORIES.find((c) => c.id === activeComplaint.category) ||
    CIVIC_CATEGORIES[7];

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-20 md:pb-12">
      {/* Header & ID Lookup */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-50">
            {t.trackHeading}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 max-w-xl">
            {t.trackSubheading}
          </p>
        </div>

        <form onSubmit={handleLookup} className="flex items-center gap-2 w-full md:w-auto">
          <div className="relative flex-1 md:w-64">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              value={lookupInput}
              onChange={(e) => setLookupInput(e.target.value)}
              placeholder="Enter ID (e.g. SN-2026-1041)"
              aria-label="Complaint ID lookup"
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-900/10 dark:border-white/10 bg-white dark:bg-[#111520] text-sm font-mono"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold whitespace-nowrap"
          >
            Track ID
          </button>
        </form>
      </section>

      {/* Quick Switcher: My Reports & Resolved Before/After Showcases */}
      <section className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400 mr-1">
          Quick Select:
        </span>
        {resolvedSamples.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => {
              setLookupInput(c.id);
              onSelectId(c.id);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono transition-colors ${
              activeComplaint.id === c.id
                ? 'bg-slate-900 dark:bg-indigo-500 text-white'
                : 'bg-[#F1F3F9] dark:bg-[#181E2E] text-slate-700 dark:text-slate-300 hover:text-indigo-600'
            }`}
          >
            {c.id} · Resolved Proof
          </button>
        ))}
        {myReports.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => {
              setLookupInput(c.id);
              onSelectId(c.id);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono transition-colors ${
              activeComplaint.id === c.id
                ? 'bg-indigo-600 text-white'
                : 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300'
            }`}
          >
            My Report: {c.id}
          </button>
        ))}
      </section>

      {/* Main Detail Bento Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Proof & Summary */}
        <div className="lg:col-span-6 space-y-5 rounded-2xl border border-slate-900/10 dark:border-white/10 bg-white dark:bg-[#111520] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400 tabular-nums">
              {activeComplaint.id} · {activeComplaint.city}
            </span>
            <StatusInlineLabel status={activeComplaint.status} language={language} />
          </div>

          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-50 leading-snug">
            {activeComplaint.title}
          </h2>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
            <span>
              {cat.icon} {language === 'kn' ? cat.labelKn : cat.labelEn}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
              {activeComplaint.assignedDepartment || cat.department}
            </span>
            <span aria-hidden="true">·</span>
            <span>Reporter: {activeComplaint.reporterName}</span>
          </div>

          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {activeComplaint.description}
          </p>

          <div className="flex items-center justify-between pt-2 border-t border-slate-900/5 dark:border-white/5">
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <MapPin className="w-3.5 h-3.5 text-indigo-500" aria-hidden="true" />
              <span>{activeComplaint.address}</span>
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onToggleUpvote(activeComplaint.id)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-900/10 dark:border-white/10 text-xs font-semibold tabular-nums hover:bg-[#F1F3F9] dark:hover:bg-[#181E2E]"
              >
                <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{activeComplaint.upvotes}</span>
              </button>

              {canDeleteOwn && (
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => void handleDelete()}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-semibold hover:bg-rose-500/10"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{deleting ? 'Withdrawing...' : 'Withdraw'}</span>
                </button>
              )}
            </div>
          </div>

          {deleteError && (
            <p className="text-xs text-rose-600 dark:text-rose-400">{deleteError}</p>
          )}

          {/* Before / After Comparison Slider or Evidence Photo */}
          {activeComplaint.imageUrl && activeComplaint.afterImageUrl ? (
            <div className="pt-3 space-y-2">
              <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.beforeAfterTitle}
              </h3>
              <BeforeAfterSlider
                beforeUrl={activeComplaint.imageUrl}
                afterUrl={activeComplaint.afterImageUrl}
                title={activeComplaint.title}
              />
            </div>
          ) : (
            <div className="pt-2 overflow-hidden rounded-xl border border-slate-900/10 dark:border-white/10">
              <CivicMediaPreview
                imageUrl={activeComplaint.imageUrl}
                category={activeComplaint.category}
                city={activeComplaint.city}
                ward={activeComplaint.ward}
                title={activeComplaint.title}
                className="h-56"
              />
            </div>
          )}
        </div>

        {/* Right: Vertical Status Audit Timeline */}
        <div className="lg:col-span-6 rounded-2xl border border-slate-900/10 dark:border-white/10 bg-white dark:bg-[#111520] p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-slate-50">
              Official Audit Timeline
            </h3>
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {activeComplaint.statusLogs.length} updates
            </span>
          </div>

          <ol className="relative space-y-6 before:absolute before:left-3 before:top-2 before:bottom-2 before:w-px before:bg-slate-200 dark:before:bg-white/10">
            {activeComplaint.statusLogs.map((log, index) => {
              const isLatest = index === activeComplaint.statusLogs.length - 1;
              return (
                <li key={log.id} className="relative pl-9">
                  <span
                    className={`absolute left-0.5 top-1 w-5 h-5 rounded-full flex items-center justify-center border ${
                      isLatest
                        ? 'bg-indigo-600 border-indigo-600 text-white'
                        : 'bg-white dark:bg-[#181E2E] border-slate-300 dark:border-white/20 text-slate-500'
                    }`}
                  >
                    {log.newStatus === ComplaintStatus.RESOLVED ? (
                      <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                    ) : (
                      <Clock className="w-3 h-3" aria-hidden="true" />
                    )}
                  </span>

                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <StatusInlineLabel status={log.newStatus} language={language} />
                      <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {new Date(log.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                      {log.remark}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Updated by {log.changedBy}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {/* Interactive AI Resolution Roadmap */}
      <RoadmapGenerator
        key={activeComplaint.id}
        initialTopic={activeComplaint.title}
        city={activeComplaint.city}
        category={activeComplaint.category}
        complaintId={activeComplaint.id}
      />
    </div>
  );
}
