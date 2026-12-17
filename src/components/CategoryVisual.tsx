import React from 'react';
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { ComplaintCategory, ComplaintStatus, Language } from '../types/civic';
import { STATUS_META } from '../data/i18n';
import { CATEGORY_DEFAULT_PHOTO, CIVIC_CATEGORIES } from '../data/seedComplaints';

export function formatTimeAgo(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60000));
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function StatusInlineLabel({
  status,
  language,
}: {
  status: ComplaintStatus;
  language: Language;
}) {
  const meta = STATUS_META[status] || STATUS_META.received;
  const label = language === 'kn' ? meta.labelKn : meta.labelEn;

  const colorClass =
    meta.tone === 'emerald'
      ? 'text-emerald-600 dark:text-emerald-400'
      : meta.tone === 'amber'
      ? 'text-amber-600 dark:text-amber-400'
      : meta.tone === 'indigo'
      ? 'text-indigo-600 dark:text-indigo-400'
      : meta.tone === 'rose'
      ? 'text-rose-600 dark:text-rose-400'
      : 'text-slate-600 dark:text-slate-400';

  const Icon =
    status === ComplaintStatus.RESOLVED
      ? CheckCircle2
      : status === ComplaintStatus.IN_PROGRESS
      ? Clock
      : status === ComplaintStatus.VERIFIED
      ? ShieldCheck
      : status === ComplaintStatus.REJECTED
      ? XCircle
      : AlertTriangle;

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${colorClass}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function CivicMediaPreview({
  imageUrl,
  category,
  city,
  ward,
  title,
  className = 'h-48',
}: {
  imageUrl?: string;
  category: ComplaintCategory;
  city: string;
  ward: string;
  title: string;
  className?: string;
}) {
  const [imgError, setImgError] = React.useState(false);
  const catMeta = CIVIC_CATEGORIES.find((c) => c.id === category) || CIVIC_CATEGORIES[7];
  const resolvedSrc = !imgError && imageUrl ? imageUrl : CATEGORY_DEFAULT_PHOTO[category];

  if (resolvedSrc) {
    return (
      <div className={`relative w-full overflow-hidden bg-slate-100 dark:bg-[#181E2E] ${className}`}>
        <img
          src={resolvedSrc}
          alt={title}
          referrerPolicy="no-referrer"
          onError={() => {
            if (imageUrl && !imgError) {
              setImgError(true);
            }
          }}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          loading="lazy"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/65 via-transparent to-transparent" />
        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-xs text-white/95">
          <span className="font-medium truncate">{ward}</span>
          <span className="font-mono text-[11px] text-white/85 shrink-0">{city}</span>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative w-full overflow-hidden bg-gradient-to-br from-[#F1F3F9] via-indigo-50/60 to-cyan-50/70 dark:from-[#151A28] dark:via-[#181E2E] dark:to-indigo-950/40 flex flex-col justify-between p-4 ${className}`}
    >
      {/* Subtle architectural coordinate grid */}
      <svg
        className="pointer-events-none absolute inset-0 w-full h-full opacity-40 dark:opacity-25 text-indigo-500/20"
        aria-hidden="true"
      >
        <defs>
          <pattern id={`grid-${category}`} width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M 24 0 L 0 0 0 24" fill="none" stroke="currentColor" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#grid-${category})`} />
      </svg>

      <div className="relative z-10 flex items-center justify-between">
        <span className="text-2xl leading-none" role="img" aria-label={catMeta.labelEn}>
          {catMeta.icon}
        </span>
        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
          {catMeta.department.split(' ')[0]} · SLA {catMeta.slaHours}h
        </span>
      </div>

      <div className="relative z-10 flex items-end justify-between gap-2 pt-4">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
            {ward}
          </p>
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 truncate">
            {catMeta.labelEn}
          </p>
        </div>
        <span className="font-mono text-[11px] text-indigo-600 dark:text-indigo-400 shrink-0">
          {city}
        </span>
      </div>
    </div>
  );
}
