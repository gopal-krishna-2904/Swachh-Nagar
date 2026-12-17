import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Sparkles,
  CheckSquare,
  Square,
  ChevronDown,
  ChevronUp,
  Info,
} from 'lucide-react';
import { AiRoadmap } from '../types/civic';
import { generateCivicRoadmap } from '../services/aiProxy';

interface RoadmapGeneratorProps {
  initialTopic?: string;
  city?: string;
  category?: string;
  complaintId?: string;
}

export function RoadmapGenerator({
  initialTopic = 'Resurface Gopala Gowda Bus Stop pothole & restore storm drain edge',
  city = 'Shivamogga',
  category = 'pothole',
  complaintId,
}: RoadmapGeneratorProps) {
  const [topic, setTopic] = useState(initialTopic);
  const [roadmap, setRoadmap] = useState<AiRoadmap | null>(null);
  const [loading, setLoading] = useState(false);
  const [expandedStep, setExpandedStep] = useState<number>(0);

  const handleGenerate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!topic.trim() || loading) return;
    setLoading(true);
    const res = await generateCivicRoadmap({
      topic,
      city,
      category,
      complaintId,
    });
    setRoadmap(res.roadmap);
    setExpandedStep(0);
    setLoading(false);
  };

  const toggleSubtask = (stepIdx: number, subtaskId: string) => {
    if (!roadmap) return;
    setRoadmap({
      ...roadmap,
      steps: roadmap.steps.map((step, idx) =>
        idx !== stepIdx
          ? step
          : {
              ...step,
              subtasks: step.subtasks.map((st) =>
                st.id === subtaskId ? { ...st, completed: !st.completed } : st
              ),
            }
      ),
    });
  };

  const totalSubtasks =
    roadmap?.steps.reduce((acc, s) => acc + s.subtasks.length, 0) || 0;
  const completedSubtasks =
    roadmap?.steps.reduce(
      (acc, s) => acc + s.subtasks.filter((t) => t.completed).length,
      0
    ) || 0;
  const progressPct =
    totalSubtasks > 0 ? Math.round((completedSubtasks / totalSubtasks) * 100) : 0;

  return (
    <div className="rounded-2xl border border-slate-900/10 dark:border-white/10 bg-white dark:bg-[#111520] p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1 max-w-xl">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-cyan-600 dark:text-cyan-400">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Interactive Resolution Roadmap</span>
          </div>
          <h3 className="font-display text-lg font-bold text-slate-900 dark:text-slate-50">
            Departmental Execution & Milestone Planner
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Generate a step-by-step municipal remediation plan with department milestones and checklist tracking.
          </p>
        </div>

        {roadmap && (
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                SLA Match Confidence
              </p>
              <p className="font-mono text-lg font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {roadmap.matchConfidence}%
              </p>
            </div>
          </div>
        )}
      </div>

      <form onSubmit={handleGenerate} className="flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder="Describe a civic issue or paste a complaint title..."
          aria-label="Civic issue for roadmap generation"
          className="flex-1 px-4 py-2.5 rounded-xl border border-slate-900/10 dark:border-white/10 bg-[#FAFAFC] dark:bg-[#181E2E] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
        />
        <button
          type="submit"
          disabled={loading || !topic.trim()}
          className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400 disabled:opacity-50 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          {loading ? 'Planning...' : roadmap ? 'Regenerate Plan' : 'Generate Roadmap'}
        </button>
      </form>

      {loading && (
        <div className="space-y-3">
          <div className="h-16 rounded-xl skeleton-shimmer" />
          <div className="h-16 rounded-xl skeleton-shimmer" />
        </div>
      )}

      {roadmap && !loading && (
        <div className="space-y-4 pt-2 border-t border-slate-900/10 dark:border-white/10">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-400">
            <div className="flex items-center gap-2">
              <Info className="w-3.5 h-3.5 text-indigo-500 shrink-0" aria-hidden="true" />
              <span>{roadmap.rationale}</span>
            </div>
            <div className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
              {completedSubtasks}/{totalSubtasks} tasks · Est. {roadmap.estimatedTotalDays} days
            </div>
          </div>

          {/* Animated completion progress bar */}
          <div className="h-2 w-full rounded-full bg-[#F1F3F9] dark:bg-[#181E2E] overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${progressPct}%` }}
              transition={{ duration: 0.35 }}
              className="h-full bg-gradient-to-r from-indigo-500 to-emerald-500"
            />
          </div>

          <div className="space-y-2.5">
            {roadmap.steps.map((step, idx) => {
              const isExpanded = expandedStep === idx;
              const doneCount = step.subtasks.filter((s) => s.completed).length;
              return (
                <div
                  key={`${step.phase}-${idx}`}
                  className="rounded-xl border border-slate-900/10 dark:border-white/10 bg-[#FAFAFC] dark:bg-[#181E2E]/60 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedStep(isExpanded ? -1 : idx)}
                    className="w-full px-4 py-3 flex items-center justify-between gap-4 text-left"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-mono text-indigo-600 dark:text-indigo-400">
                        {step.phase} · {step.department} · {step.estimatedDays}d
                      </p>
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {step.title}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {doneCount}/{step.subtasks.length}
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4 text-slate-400" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400" aria-hidden="true" />
                      )}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="px-4 pb-4 pt-1 space-y-2.5 border-t border-slate-900/5 dark:border-white/5">
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        {step.summary}
                      </p>
                      <div className="space-y-1.5">
                        {step.subtasks.map((st) => (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => toggleSubtask(idx, st.id)}
                            className="w-full flex items-start gap-2.5 p-2 rounded-lg hover:bg-white dark:hover:bg-[#111520] transition-colors text-left"
                          >
                            {st.completed ? (
                              <CheckSquare
                                className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5"
                                aria-hidden="true"
                              />
                            ) : (
                              <Square
                                className="w-4 h-4 text-slate-400 shrink-0 mt-0.5"
                                aria-hidden="true"
                              />
                            )}
                            <div className="min-w-0 flex-1">
                              <p
                                className={`text-xs font-medium ${
                                  st.completed
                                    ? 'line-through text-slate-400 dark:text-slate-500'
                                    : 'text-slate-800 dark:text-slate-200'
                                }`}
                              >
                                {st.title}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                Owner: {st.owner}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
