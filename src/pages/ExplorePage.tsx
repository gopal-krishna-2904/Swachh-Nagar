import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ThumbsUp,
  Search,
  MapPin,
  LayoutGrid,
  Map as MapIcon,
  ArrowUpRight,
  Sparkles,
  AlertCircle,
  MessageSquare,
  Flame,
} from 'lucide-react';
import {
  AiRecommendation,
  AppView,
  Complaint,
  ComplaintCategory,
  ComplaintStatus,
} from '../types/civic';
import { useAppContext } from '../theme/ThemeContext';
import { TRANSLATIONS } from '../data/i18n';
import {
  CITY_CENTERS,
  CIVIC_CATEGORIES,
  HERO_CITY_IMAGE,
  KARNATAKA_LOCATIONS,
} from '../data/seedComplaints';
import { CivicMediaPreview, StatusInlineLabel, formatTimeAgo } from '../components/CategoryVisual';
import { LeafletMap } from '../components/LeafletMap';
import { fetchAiRecommendations } from '../services/aiProxy';
import {
  KarnatakaNagaraSabeLogo,
  SwachhNagarAppIcon,
} from '../components/CivicLogos';
import { CitySearchInput } from '../components/CitySearchInput';

interface ExplorePageProps {
  complaints: Complaint[];
  loading: boolean;
  onNavigate: (view: AppView) => void;
  onOpenActionPopup: (mode: 'report' | 'track', category?: ComplaintCategory) => void;
  onInspectComplaint: (id: string) => void;
  onOpenPopup: (id: string) => void;
  onToggleUpvote: (id: string) => void;
}

export function ExplorePage({
  complaints,
  loading,
  onNavigate,
  onOpenActionPopup,
  onInspectComplaint,
  onOpenPopup,
  onToggleUpvote,
}: ExplorePageProps) {
  const { language } = useAppContext();
  const t = TRANSLATIONS[language];

  const [cityFilter, setCityFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ComplaintCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ComplaintStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'map'>('grid');
  const [focusedCoords, setFocusedCoords] = useState<[number, number] | null>(null);
  const [recommendations, setRecommendations] = useState<AiRecommendation[]>([]);
  const [recsLoading, setRecsLoading] = useState(false);

  const citiesList = useMemo(
    () => KARNATAKA_LOCATIONS.filter((l) => l.type === 'city'),
    []
  );
  const villagesList = useMemo(
    () => KARNATAKA_LOCATIONS.filter((l) => l.type === 'village'),
    []
  );

  const visibleHotspots = useMemo(() => {
    const q = cityFilter.trim().toLowerCase();
    if (cityFilter !== 'all' && q) {
      const place =
        KARNATAKA_LOCATIONS.find((l) => l.name.toLowerCase() === q) ||
        KARNATAKA_LOCATIONS.find((l) => l.name.toLowerCase().includes(q));
      return place
        ? place.hotspots.map((h) => ({ ...h, placeName: place.name, placeType: place.type }))
        : [];
    }
    return [
      ...citiesList.slice(0, 4).map((p) => ({ ...p.hotspots[0], placeName: p.name, placeType: p.type })),
      ...villagesList.slice(0, 4).map((p) => ({ ...p.hotspots[0], placeName: p.name, placeType: p.type })),
    ];
  }, [cityFilter, citiesList, villagesList]);

  useEffect(() => {
    if (complaints.length === 0) return;
    let cancelled = false;
    setRecsLoading(true);
    void fetchAiRecommendations(cityFilter, categoryFilter, complaints).then((res) => {
      if (!cancelled) {
        setRecommendations(res.items);
        setRecsLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [cityFilter, categoryFilter, complaints.length]);

  const filtered = useMemo(() => {
    const cityQ = cityFilter.trim().toLowerCase();
    return complaints.filter((c) => {
      if (cityFilter !== 'all' && cityQ) {
        const matchesCity =
          c.city.toLowerCase().includes(cityQ) ||
          c.ward.toLowerCase().includes(cityQ) ||
          c.approxAddress.toLowerCase().includes(cityQ);
        if (!matchesCity) return false;
      }
      if (categoryFilter !== 'all' && c.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        return (
          c.id.toLowerCase().includes(q) ||
          c.title.toLowerCase().includes(q) ||
          c.description.toLowerCase().includes(q) ||
          c.city.toLowerCase().includes(q) ||
          c.ward.toLowerCase().includes(q) ||
          c.approxAddress.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [complaints, cityFilter, categoryFilter, statusFilter, searchQuery]);

  const stats = useMemo(() => {
    const total = complaints.length;
    const resolved = complaints.filter((c) => c.status === ComplaintStatus.RESOLVED).length;
    const inProgress = complaints.filter(
      (c) =>
        c.status === ComplaintStatus.IN_PROGRESS ||
        c.status === ComplaintStatus.VERIFIED
    ).length;
    return { total, resolved, inProgress, avgHours: '34h' };
  }, [complaints]);

  const matchedLocationCenter = useMemo(() => {
    if (cityFilter === 'all' || !cityFilter.trim()) return null;
    const q = cityFilter.trim().toLowerCase();
    const loc = KARNATAKA_LOCATIONS.find((l) => l.name.toLowerCase() === q);
    if (loc) return loc.center;
    const exactCenter = Object.entries(CITY_CENTERS).find(
      ([name]) => name.toLowerCase() === q
    );
    return exactCenter ? exactCenter[1] : null;
  }, [cityFilter]);

  const mapCenter: [number, number] =
    focusedCoords || matchedLocationCenter || [13.85, 76.25];
  const mapZoom = focusedCoords ? 14 : matchedLocationCenter ? 12 : 7;

  const handleHotspotClick = (spot: {
    name: string;
    lat: number;
    lng: number;
    placeName: string;
  }) => {
    setCityFilter(spot.placeName);
    setFocusedCoords([spot.lat, spot.lng]);
    const nearby = complaints.find(
      (c) =>
        c.city === spot.placeName &&
        (c.title.toLowerCase().includes(spot.name.split(' ')[0].toLowerCase()) ||
          c.address.toLowerCase().includes(spot.name.split(' ')[0].toLowerCase()))
    );
    if (nearby) {
      onOpenPopup(nearby.id);
    } else {
      setViewMode('map');
    }
  };

  return (
    <div className="space-y-10 pb-20 md:pb-12">
      {/* Hero Split */}
      <section className="relative overflow-hidden rounded-3xl border border-[#B9375E]/15 dark:border-white/10 bg-white dark:bg-[#111520]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full bg-[#B9375E]/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 right-1/3 w-80 h-80 rounded-full bg-[#B9375E]/5 blur-3xl"
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-6 sm:p-10 lg:p-12 flex flex-col justify-center space-y-6 relative z-10">
            <div className="flex flex-wrap items-center gap-4">
              <KarnatakaNagaraSabeLogo size={74} />
              <span className="h-12 w-px bg-[#B9375E]/20" aria-hidden="true" />
              <div className="inline-flex items-center gap-2.5">
                <SwachhNagarAppIcon size={48} />
                <span className="text-xs font-semibold text-[#B9375E]">
                  {t.heroKicker}
                </span>
              </div>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 dark:text-slate-50 leading-[1.12] [text-wrap:balance]">
              {t.heroTitle}
            </h1>
            <p className="text-base text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
              {t.heroSubtitle}
            </p>
            <blockquote className="px-3.5 py-2.5 rounded-xl border-l-4 border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30 text-xs sm:text-sm font-semibold italic text-emerald-900 dark:text-emerald-200 max-w-2xl">
              {t.civicQuote}
            </blockquote>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <motion.button
                type="button"
                whileHover={{ y: -2, scale: 1.03 }}
                whileTap={{ y: -5, scale: 1.08 }}
                transition={{ type: 'spring', stiffness: 460, damping: 20 }}
                onClick={() => onOpenActionPopup('report')}
                className="px-5 py-3 rounded-xl bg-[#B9375E] hover:bg-[#9F294D] text-white text-sm font-semibold transition-colors whitespace-nowrap shadow-sm"
              >
                {t.heroPrimaryCta}
              </motion.button>
              <motion.button
                type="button"
                whileHover={{ y: -2, scale: 1.03 }}
                whileTap={{ y: -5, scale: 1.08 }}
                transition={{ type: 'spring', stiffness: 460, damping: 20 }}
                onClick={() => onOpenActionPopup('track')}
                className="px-5 py-3 rounded-xl border border-[#B9375E]/25 bg-white text-[#B9375E] text-sm font-semibold hover:bg-[#B9375E]/5 transition-colors whitespace-nowrap shadow-xs"
              >
                {t.heroSecondaryCta}
              </motion.button>
            </div>
          </div>

          <div className="lg:col-span-5 relative min-h-[260px] lg:min-h-[380px]">
            <img
              src={HERO_CITY_IMAGE}
              alt="Clean modern avenue in Bengaluru representing Swachh Nagar civic infrastructure"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover lg:absolute lg:inset-0"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/15 to-transparent" />
            <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-center justify-between gap-2 text-xs text-white/95">
              <span className="font-semibold">
                Clean City, Green City · Karnataka Cities &amp; Villages
              </span>
              <span className="font-mono text-[11px] text-cyan-200">Public Feed Masked ~100m</span>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Column KPI Strip */}
      <section
        aria-label="Civic Portal Summary Metrics"
        className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6"
      >
        {[
          { label: t.kpiTotal, value: stats.total, hint: 'Across 14 Karnataka cities & villages' },
          { label: t.kpiResolved, value: stats.resolved, hint: 'Verified with after-photo' },
          { label: t.kpiInProgress, value: stats.inProgress, hint: 'Field crews dispatched' },
          { label: t.kpiAvgTime, value: stats.avgHours, hint: 'Median municipal turnaround' },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-2xl border border-slate-900/10 dark:border-white/10 bg-white dark:bg-[#111520] p-5"
          >
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {kpi.label}
            </p>
            <p className="mt-2 font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-50 tabular-nums">
              {kpi.value}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{kpi.hint}</p>
          </div>
        ))}
      </section>

      {/* Quick Pop-Up of 8 Civic Problem Icons */}
      <section
        aria-label="Quick Report by Problem Icon"
        className="rounded-2xl border border-red-200 dark:border-white/10 bg-white dark:bg-[#111520] p-5 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
              Tap Any Problem Icon to Pop Up Report Application
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Clean City, Green City — Press an icon below to launch the Red Report Pop-Up with field photos &amp; GPS pin.
            </p>
          </div>
          <span className="text-xs font-bold italic text-emerald-700 dark:text-emerald-400">
            “Keep Karnataka Clean &amp; Green”
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
          {CIVIC_CATEGORIES.map((cat, idx) => (
            <motion.button
              key={cat.id}
              type="button"
              initial={{ opacity: 0, scale: 0.75, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              whileHover={{ y: -6, scale: 1.06 }}
              whileTap={{ y: -10, scale: 1.14 }}
              transition={{
                type: 'spring',
                stiffness: 460,
                damping: 18,
                delay: idx * 0.03,
              }}
              onClick={() => onOpenActionPopup('report', cat.id)}
              className="group p-3 rounded-xl border border-red-200 dark:border-white/10 bg-white dark:bg-[#181E2E] hover:border-red-600 hover:bg-red-50/70 dark:hover:bg-[#1F273B] text-center shadow-xs hover:shadow-md transition-colors"
            >
              <motion.span
                className="text-2xl inline-block mb-1.5 group-hover:scale-125 transition-transform"
                aria-hidden="true"
              >
                {cat.icon}
              </motion.span>
              <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-200 leading-tight block line-clamp-2">
                {language === 'kn' ? cat.labelKn : cat.labelEn}
              </span>
            </motion.button>
          ))}
        </div>
      </section>

      {/* AI Personalized Priority Match Strip */}
      <section className="rounded-2xl border border-slate-900/10 dark:border-white/10 bg-white dark:bg-[#111520] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#B9375E]" aria-hidden="true" />
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
              High-Priority Ward &amp; Village Matches
            </h2>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Click any card to open the Red Problem Pop-Up &amp; Chatbot
          </span>
        </div>

        {recsLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="h-24 rounded-xl skeleton-shimmer" />
            <div className="h-24 rounded-xl skeleton-shimmer" />
            <div className="h-24 rounded-xl skeleton-shimmer" />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {recommendations.map((rec) => {
              const target = complaints.find((c) => c.id === rec.complaintId);
              if (!target) return null;
              return (
                <button
                  key={rec.complaintId}
                  type="button"
                  onClick={() => onOpenPopup(target.id)}
                  className="text-left p-4 rounded-xl border border-slate-900/10 dark:border-white/10 bg-[#FAFAFC] dark:bg-[#181E2E] hover:border-red-500/60 transition-colors space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-[#B9375E] font-semibold tabular-nums">
                      {target.id} · {target.city}
                    </span>
                    <span className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {rec.matchScore}% match
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 line-clamp-1">
                    {target.title}
                  </p>
                  <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#B9375E] to-red-600"
                      style={{ width: `${rec.matchScore}%` }}
                    />
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                    {rec.reason}
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Filter & Search Toolbar + Karnataka Cities/Villages + Key Hotspots */}
      <section className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              aria-label="Filter complaints"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-900/10 dark:border-white/10 bg-white dark:bg-[#111520] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#B9375E]/40"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <CitySearchInput
              value={cityFilter}
              onChange={(nextCity) => {
                setCityFilter(nextCity);
                setFocusedCoords(null);
              }}
              onSelectPlace={(place) => setFocusedCoords(place.center)}
              allowAll
              placeholder="Search any city or village..."
              ariaLabel="Search or enter Karnataka city or village"
              className="w-60 sm:w-64"
            />

            <select
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as 'all' | ComplaintCategory)
              }
              aria-label="Filter by category"
              className="px-3.5 py-2.5 rounded-xl border border-slate-900/10 dark:border-white/10 bg-white dark:bg-[#111520] text-xs font-medium text-slate-800 dark:text-slate-200"
            >
              <option value="all">{t.allCategories}</option>
              {CIVIC_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.icon} {language === 'kn' ? cat.labelKn : cat.labelEn}
                </option>
              ))}
            </select>

            <div className="flex items-center p-1 rounded-xl bg-[#F1F3F9] dark:bg-[#181E2E] border border-slate-900/5 dark:border-white/5">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-white dark:bg-[#111520] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Feed</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('map')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  viewMode === 'map'
                    ? 'bg-white dark:bg-[#111520] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <MapIcon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Map</span>
              </button>
            </div>
          </div>
        </div>

        {/* Key Problem Hotspots Across Karnataka Cities & Villages */}
        <div className="rounded-2xl border border-[#B9375E]/20 bg-white dark:bg-[#111520] p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[#B9375E]">
              <Flame className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
              <span>
                {cityFilter === 'all'
                  ? 'Key Major Problem Hotspots Across Karnataka (Cities & Villages)'
                  : `Major Problem Hotspots in ${cityFilter}`}
              </span>
            </div>
            {cityFilter !== 'all' && (
              <button
                type="button"
                onClick={() => {
                  setCityFilter('all');
                  setFocusedCoords(null);
                }}
                className="text-xs font-semibold text-red-600 hover:underline"
              >
                Show All Locations
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {visibleHotspots.map((spot) => (
              <motion.button
                key={`${spot.placeName}-${spot.name}`}
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => handleHotspotClick(spot)}
                className="text-left p-2.5 rounded-xl border border-red-200 dark:border-white/10 bg-red-50/40 dark:bg-[#181E2E] hover:border-red-600 transition-colors"
              >
                <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                  {spot.name}
                </p>
                <p className="text-[11px] font-medium text-[#B9375E] truncate">
                  {spot.placeName} · {spot.placeType === 'village' ? 'Village' : 'City'}
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate mt-0.5">
                  {spot.commonIssue}
                </p>
              </motion.button>
            ))}
          </div>
        </div>

        {/* Status Segmented Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {[
            { id: 'all', label: t.allStatuses },
            { id: ComplaintStatus.RECEIVED, label: 'Submitted' },
            { id: ComplaintStatus.VERIFIED, label: 'Verified' },
            { id: ComplaintStatus.IN_PROGRESS, label: 'In Progress' },
            { id: ComplaintStatus.RESOLVED, label: 'Resolved' },
          ].map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id as 'all' | ComplaintStatus)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#B9375E] text-white'
                    : 'bg-[#F1F3F9] dark:bg-[#181E2E] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Content: Bento Grid or Map */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-80 rounded-2xl skeleton-shimmer" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-900/10 dark:border-white/10 bg-white dark:bg-[#111520] p-12 text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-red-500 mx-auto" aria-hidden="true" />
          <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            No matching civic reports in {cityFilter === 'all' ? 'Karnataka' : cityFilter}
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Clear your filters or be the first citizen to submit a geo-tagged issue for this locality.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setCityFilter('all');
                setCategoryFilter('all');
                setStatusFilter('all');
                setSearchQuery('');
                setFocusedCoords(null);
              }}
              className="px-4 py-2 rounded-xl border border-[#B9375E]/25 text-[#B9375E] text-xs font-semibold"
            >
              Reset Filters
            </button>
            <button
              type="button"
              onClick={() => onOpenActionPopup('report')}
              className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold"
            >
              Report Issue Here
            </button>
          </div>
        </div>
      ) : viewMode === 'map' ? (
        <div className="space-y-3">
          <LeafletMap
            center={mapCenter}
            zoom={mapZoom}
            complaints={filtered}
            heightClass="h-[520px]"
            onSelectComplaint={(c) => onOpenPopup(c.id)}
          />
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Public map pins display approximate 100m zones to safeguard citizen privacy. Click any pin to open its Red Problem Pop-Up &amp; Chatbot.
          </p>
        </div>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((item, idx) => {
            const cat =
              CIVIC_CATEGORIES.find((c) => c.id === item.category) ||
              CIVIC_CATEGORIES[7];
            return (
              <motion.article
                key={item.id}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.28, delay: Math.min(idx * 0.04, 0.24) }}
                className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-900/10 dark:border-white/10 bg-white dark:bg-[#111520] hover:border-red-500/60 transition-colors"
              >
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => onOpenPopup(item.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onOpenPopup(item.id);
                    }
                  }}
                  className="cursor-pointer focus:outline-none"
                >
                  <CivicMediaPreview
                    imageUrl={item.imageUrl}
                    category={item.category}
                    city={item.city}
                    ward={item.ward}
                    title={item.title}
                  />

                  <div className="p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="truncate">
                        {cat.icon} {language === 'kn' ? cat.labelKn : cat.labelEn}
                      </span>
                      <span className="font-mono tabular-nums shrink-0">
                        {formatTimeAgo(item.createdAt)}
                      </span>
                    </div>

                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-50 leading-snug line-clamp-2 group-hover:text-red-600 transition-colors">
                      {item.title}
                    </h3>

                    <p className="text-sm text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </div>

                <div className="px-5 pb-5 pt-3 border-t border-slate-900/5 dark:border-white/5 flex items-center justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <StatusInlineLabel status={item.status} language={language} />
                      {item.isUrgent && (
                        <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                          · Urgent
                        </span>
                      )}
                    </div>
                    <p className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 truncate">
                      <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.approxAddress}</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <motion.button
                      type="button"
                      whileHover={{ y: -2, scale: 1.05 }}
                      whileTap={{ y: -5, scale: 1.14 }}
                      transition={{ type: 'spring', stiffness: 480, damping: 20 }}
                      onClick={() => onToggleUpvote(item.id)}
                      aria-label={`Upvote ${item.title}`}
                      className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border text-xs font-semibold tabular-nums transition-colors ${
                        item.upvotedByMe
                          ? 'border-red-600 bg-red-600 text-white shadow-sm'
                          : 'border-slate-900/10 dark:border-white/10 bg-white dark:bg-[#181E2E] text-[#B9375E] hover:border-red-500/50'
                      }`}
                    >
                      <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{item.upvotes}</span>
                    </motion.button>

                    <motion.button
                      type="button"
                      whileHover={{ y: -2, scale: 1.06 }}
                      whileTap={{ y: -5, scale: 1.15 }}
                      transition={{ type: 'spring', stiffness: 480, damping: 20 }}
                      onClick={() => onOpenPopup(item.id)}
                      aria-label={`Open problem photo and chatbot pop-up for ${item.id}`}
                      title="Open Problem Pop-Up & Chatbot"
                      className="p-2 rounded-xl bg-red-600 hover:bg-red-700 text-white transition-colors shadow-xs"
                    >
                      <MessageSquare className="w-4 h-4" aria-hidden="true" />
                    </motion.button>

                    <motion.button
                      type="button"
                      whileHover={{ y: -2, scale: 1.06 }}
                      whileTap={{ y: -5, scale: 1.15 }}
                      transition={{ type: 'spring', stiffness: 480, damping: 20 }}
                      onClick={() => onInspectComplaint(item.id)}
                      aria-label={`Track ${item.id}`}
                      title="Open Full Audit Timeline"
                      className="p-2 rounded-xl border border-[#B9375E]/20 bg-white text-[#B9375E] hover:border-[#B9375E] transition-colors shadow-xs"
                    >
                      <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                    </motion.button>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </section>
      )}
    </div>
  );
}
