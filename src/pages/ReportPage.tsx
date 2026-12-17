import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  MapPin,
  Navigation,
  Upload,
  AlertTriangle,
  ShieldCheck,
  CheckCircle2,
  Trash2,
  Flame,
  Search,
} from 'lucide-react';
import { Complaint, ComplaintCategory } from '../types/civic';
import { useAppContext } from '../theme/ThemeContext';
import { TRANSLATIONS } from '../data/i18n';
import {
  CITY_CENTERS,
  CIVIC_CATEGORIES,
  KARNATAKA_LOCATIONS,
} from '../data/seedComplaints';
import { LeafletMap } from '../components/LeafletMap';
import { CitySearchInput } from '../components/CitySearchInput';
import { ProcessedMedia, processCivicAttachment } from '../utils/imageCompression';
import { checkDuplicateComplaint, createComplaint } from '../services/civicApi';

interface ReportPageProps {
  initialCategory?: ComplaintCategory;
  initialCity?: string;
  onSubmitted: (complaint: Complaint) => void;
  onOpenPrivacy: () => void;
  onInspectDuplicate: (id: string) => void;
}

export function ReportPage({
  initialCategory,
  initialCity,
  onSubmitted,
  onOpenPrivacy,
  onInspectDuplicate,
}: ReportPageProps) {
  const { language, session } = useAppContext();
  const t = TRANSLATIONS[language];

  const defaultCity = initialCity || 'Shivamogga';
  const defaultPlace =
    KARNATAKA_LOCATIONS.find((l) => l.name === defaultCity) || KARNATAKA_LOCATIONS[1];

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ComplaintCategory>(
    initialCategory || ComplaintCategory.POTHOLE
  );
  const [description, setDescription] = useState('');
  const [city, setCity] = useState<string>(defaultCity);
  const [ward, setWard] = useState(
    defaultPlace.type === 'village'
      ? 'Gram Panchayat Ward 01'
      : `Ward 01 · ${defaultPlace.name}`
  );
  const [pin, setPin] = useState<[number, number]>(
    defaultPlace.center || CITY_CENTERS.Shivamogga
  );
  const [address, setAddress] = useState(
    `${defaultPlace.name}, ${defaultPlace.district} District, Karnataka`
  );
  const [isUrgent, setIsUrgent] = useState(false);
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [reporterName, setReporterName] = useState(session?.fullName || '');

  // Privacy & Media state
  const [applyPrivacyStrip, setApplyPrivacyStrip] = useState(true);
  const [media, setMedia] = useState<ProcessedMedia | null>(null);
  const [mediaError, setMediaError] = useState<string | null>(null);

  // Location consent & reverse geocode state
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [duplicateWarning, setDuplicateWarning] = useState<{
    id: string;
    title: string;
    upvotes: number;
  } | null>(null);

  // Anti-spam verification challenge
  const [captchaA] = useState(() => 4 + Math.floor(Math.random() * 5));
  const [captchaB] = useState(() => 2 + Math.floor(Math.random() * 5));
  const [captchaAnswer, setCaptchaAnswer] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const selectedPlace = KARNATAKA_LOCATIONS.find(
    (l) => l.name.toLowerCase() === city.trim().toLowerCase()
  );

  useEffect(() => {
    let active = true;
    void checkDuplicateComplaint({
      latitude: pin[0],
      longitude: pin[1],
      category,
    })
      .then((dup) => {
        if (active) setDuplicateWarning(dup);
      })
      .catch(() => {
        // Ignore duplicate check error
      });
    return () => {
      active = false;
    };
  }, [pin[0], pin[1], category]);

  const reverseGeocode = async (lat: number, lng: number) => {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`,
        { headers: { Accept: 'application/json' } }
      );
      if (res.ok) {
        const data = (await res.json()) as { display_name?: string };
        if (data.display_name) {
          setAddress(data.display_name.split(',').slice(0, 4).join(', '));
          return;
        }
      }
    } catch {
      // Fall back cleanly when offline
    }
    setAddress(`${city} (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
  };

  const handlePinChange = (lat: number, lng: number) => {
    setPin([lat, lng]);
    void reverseGeocode(lat, lng);
  };

  const handlePlaceSelected = (place: {
    name: string;
    district: string;
    center: [number, number];
    type: 'city' | 'village';
  }) => {
    setCity(place.name);
    setPin(place.center);
    setWard(
      place.type === 'village'
        ? 'Gram Panchayat Ward 01'
        : `Ward 01 · ${place.name} Central`
    );
    setAddress(`${place.name}, ${place.district} District, Karnataka`);
  };

  const handleCityTextChange = (nextCity: string) => {
    setCity(nextCity);
    const trimmed = nextCity.trim();
    if (!trimmed) return;
    const place = KARNATAKA_LOCATIONS.find(
      (l) => l.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (place) {
      handlePlaceSelected(place);
    } else {
      setWard(`Ward 01 · ${trimmed}`);
      setAddress(`${trimmed}, Karnataka`);
    }
  };

  const handleLocateCityOnMap = async () => {
    const query = city.trim();
    if (!query) return;
    const preset = KARNATAKA_LOCATIONS.find(
      (l) => l.name.toLowerCase() === query.toLowerCase()
    );
    if (preset) {
      handlePlaceSelected(preset);
      setGpsStatus(`Map centered on ${preset.name} (${preset.center[0]}, ${preset.center[1]})`);
      return;
    }
    setGpsStatus(`Searching coordinates for "${query}"...`);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
          `${query}, Karnataka, India`
        )}&limit=1`,
        { headers: { Accept: 'application/json' } }
      );
      if (res.ok) {
        const results = (await res.json()) as Array<{
          lat: string;
          lon: string;
          display_name?: string;
        }>;
        if (results[0]) {
          const lat = Number(Number(results[0].lat).toFixed(5));
          const lng = Number(Number(results[0].lon).toFixed(5));
          setPin([lat, lng]);
          setAddress(
            results[0].display_name
              ? results[0].display_name.split(',').slice(0, 4).join(', ')
              : `${query}, Karnataka`
          );
          setGpsStatus(`Pinned "${query}" at (${lat}, ${lng})`);
          return;
        }
      }
      setGpsStatus(`Could not auto-locate "${query}". Tap directly on the map to set the pin.`);
    } catch {
      setGpsStatus(`Tap directly on the map to set the exact pin for "${query}".`);
    }
  };

  const handleHotspotSnap = (spot: { name: string; lat: number; lng: number }) => {
    setPin([spot.lat, spot.lng]);
    setWard(spot.name);
    setAddress(`${spot.name}, ${city}, Karnataka`);
  };

  const handleFetchGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('Browser geolocation is unavailable. Click on the map to place a pin.');
      return;
    }
    setGpsStatus('Requesting location permission...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lng = Number(pos.coords.longitude.toFixed(5));
        setPin([lat, lng]);
        setGpsStatus(`GPS locked (${lat}, ${lng})`);
        void reverseGeocode(lat, lng);
      },
      () => {
        setGpsStatus('Location permission denied. You can click directly on the map instead.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMediaError(null);
    try {
      const processed = await processCivicAttachment(file, applyPrivacyStrip);
      setMedia(processed);
    } catch (err) {
      setMediaError(err instanceof Error ? err.message : 'Upload processing failed.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (description.trim().length < 200) {
      setSubmitError('Please provide at least 200 characters so field engineers have actionable details.');
      return;
    }
    if (Number(captchaAnswer) !== captchaA + captchaB) {
      setSubmitError('Please solve the anti-spam verification sum correctly.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await createComplaint(
        {
          title,
          category,
          description,
          imageDataUrl: media?.dataUrl,
          latitude: pin[0],
          longitude: pin[1],
          address,
          city,
          ward,
          isUrgent,
          isAnonymous,
          reporterName: reporterName.trim() || undefined,
        },
        session?.token
      );
      onSubmitted(created);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to submit report.');
    } finally {
      setSubmitting(false);
    }
  };

  const charsLeft = Math.max(0, 200 - description.trim().length);

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-20 md:pb-12">
      <div className="space-y-2">
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-50">
          {t.reportHeading}
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-2xl">
          {t.reportSubheading}
        </p>
        <p className="inline-block px-3 py-1.5 rounded-lg border-l-4 border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30 text-xs font-semibold italic text-emerald-800 dark:text-emerald-200">
          {t.civicQuote}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Form Column */}
        <div className="lg:col-span-7 space-y-6 rounded-2xl border border-slate-900/10 dark:border-white/10 bg-white dark:bg-[#111520] p-6">
          {submitError && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs font-medium text-rose-700 dark:text-rose-300"
            >
              {submitError}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Issue Title
            </label>
            <input
              type="text"
              required
              minLength={6}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Damaged storm drain grating near Gandhi Park Gate"
              className="w-full px-4 py-2.5 rounded-xl border border-slate-900/10 dark:border-white/10 bg-[#FAFAFC] dark:bg-[#181E2E] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
            />
          </div>

          {/* 8 Compulsory Categories with Pop-Up Icons */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Select Category (8 Municipal Divisions)
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {CIVIC_CATEGORIES.map((cat, idx) => {
                const selected = category === cat.id;
                return (
                  <motion.button
                    key={cat.id}
                    type="button"
                    initial={{ opacity: 0, scale: 0.65, y: 14 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    whileHover={{ y: -4, scale: 1.05 }}
                    whileTap={{ y: -8, scale: 1.12 }}
                    transition={{
                      type: 'spring',
                      stiffness: 460,
                      damping: 18,
                      delay: idx * 0.035,
                    }}
                    onClick={() => setCategory(cat.id)}
                    className={`p-3 rounded-xl border text-left transition-colors ${
                      selected
                        ? 'border-red-600 bg-red-50 text-red-700 shadow-md shadow-red-600/15'
                        : 'border-slate-900/10 dark:border-white/10 bg-white dark:bg-[#181E2E] text-slate-700 dark:text-slate-300 hover:border-[#B9375E]/40'
                    }`}
                  >
                    <motion.span
                      animate={
                        selected
                          ? { scale: 1.22, y: -3 }
                          : { scale: 1, y: 0 }
                      }
                      transition={{ type: 'spring', stiffness: 460, damping: 12 }}
                      className="pop-icon text-xl inline-block mb-1"
                      aria-hidden="true"
                    >
                      {cat.icon}
                    </motion.span>
                    <span className="text-xs font-medium leading-tight block">
                      {language === 'kn' ? cat.labelKn : cat.labelEn}
                    </span>
                  </motion.button>
                );
              })}
            </div>
          </div>

          {/* Description (200 chars min) */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Detailed Description (minimum 200 characters)
              </label>
              <span
                className={`font-mono text-xs tabular-nums ${
                  charsLeft === 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-amber-600 dark:text-amber-400'
                }`}
              >
                {description.trim().length}/200 min
              </span>
            </div>
            <textarea
              rows={5}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe exact landmarks, severity, commuter impact, and duration so municipal officers can dispatch the right equipment..."
              className="w-full px-4 py-3 rounded-xl border border-slate-900/10 dark:border-white/10 bg-[#FAFAFC] dark:bg-[#181E2E] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
            />
          </div>

          {/* Photo / Video Upload with Compression */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Photo / Video Evidence (JPG, PNG, WEBP, MP4 · Max 10MB)
              </label>
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={applyPrivacyStrip}
                  onChange={(e) => setApplyPrivacyStrip(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600"
                />
                <span>Strip EXIF & apply edge plate blur</span>
              </label>
            </div>

            {!media ? (
              <label className="flex flex-col items-center justify-center p-6 rounded-xl border border-dashed border-slate-300 dark:border-white/20 bg-[#FAFAFC] dark:bg-[#181E2E] hover:border-indigo-500/60 cursor-pointer transition-colors">
                <Upload className="w-6 h-6 text-indigo-500 mb-2" aria-hidden="true" />
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Click to upload photo or MP4 clip
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Auto-compressed client-side and renamed to UUID
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,video/mp4"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            ) : (
              <div className="rounded-xl border border-slate-900/10 dark:border-white/10 bg-[#FAFAFC] dark:bg-[#181E2E] p-3 space-y-2.5">
                {media.isVideo ? (
                  <video
                    src={media.dataUrl}
                    controls
                    className="w-full max-h-52 rounded-lg bg-black"
                  />
                ) : (
                  <img
                    src={media.dataUrl}
                    alt="Compressed evidence preview"
                    className="w-full max-h-52 object-cover rounded-lg"
                  />
                )}
                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                  <span className="font-mono truncate">
                    {media.safeFileName} · {media.compressedSizeKb} KB (from {media.originalSizeKb} KB)
                  </span>
                  <button
                    type="button"
                    onClick={() => setMedia(null)}
                    className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 font-medium shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Remove</span>
                  </button>
                </div>
              </div>
            )}

            {mediaError && (
              <p className="text-xs text-rose-600 dark:text-rose-400">{mediaError}</p>
            )}
          </div>

          {/* Toggles & Anti-spam verification */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-900/5 dark:border-white/5">
            <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-900/10 dark:border-white/10 bg-[#FAFAFC] dark:bg-[#181E2E] cursor-pointer">
              <input
                type="checkbox"
                checked={isUrgent}
                onChange={(e) => setIsUrgent(e.target.checked)}
                className="rounded text-rose-600"
              />
              <div>
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Mark as Urgent Hazard
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Safety risk, live leak, or blocked school route
                </p>
              </div>
            </label>

            <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-900/10 dark:border-white/10 bg-[#FAFAFC] dark:bg-[#181E2E] cursor-pointer">
              <input
                type="checkbox"
                checked={isAnonymous}
                onChange={(e) => setIsAnonymous(e.target.checked)}
                className="rounded text-indigo-600"
              />
              <div>
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Report Anonymously
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Displays as &ldquo;Anonymous Citizen&rdquo; publicly
                </p>
              </div>
            </label>
          </div>

          {!isAnonymous && !session && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Your Name (optional)
              </label>
              <input
                type="text"
                value={reporterName}
                onChange={(e) => setReporterName(e.target.value)}
                placeholder="Citizen Reporter"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-900/10 dark:border-white/10 bg-[#FAFAFC] dark:bg-[#181E2E] text-sm"
              />
            </div>
          )}

          {/* Simple Human Anti-Spam Check */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-[#F1F3F9] dark:bg-[#181E2E]">
            <div className="text-xs text-slate-700 dark:text-slate-300">
              <span className="font-semibold">Anti-Spam Check:</span> What is{' '}
              <span className="font-mono font-bold">
                {captchaA} + {captchaB}
              </span>
              ?
            </div>
            <input
              type="number"
              required
              value={captchaAnswer}
              onChange={(e) => setCaptchaAnswer(e.target.value)}
              placeholder="Answer"
              aria-label="Anti-spam verification answer"
              className="w-24 px-3 py-1.5 rounded-lg border border-slate-900/10 dark:border-white/10 bg-white dark:bg-[#111520] text-sm font-mono text-center"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={onOpenPrivacy}
              className="inline-flex items-center gap-1.5 text-xs text-[#B9375E] hover:underline font-medium"
            >
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>{t.privacyPolicy}</span>
            </button>

            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-3 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-sm font-semibold transition-colors"
            >
              {submitting ? 'Submitting Report...' : 'Submit Civic Report'}
            </button>
          </div>
        </div>

        {/* Right Location & Duplicate Column */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-2xl border border-slate-900/10 dark:border-white/10 bg-white dark:bg-[#111520] p-5 space-y-4">
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              {t.locationConsent}
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Search or Enter Any City, Town, or Village
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <CitySearchInput
                  value={city}
                  onChange={handleCityTextChange}
                  onSelectPlace={handlePlaceSelected}
                  placeholder="Type any city or village (e.g. Tumakuru, Mysuru)..."
                  ariaLabel="Search or enter city or village"
                  className="flex-1 min-w-[200px]"
                />

                <button
                  type="button"
                  onClick={() => void handleLocateCityOnMap()}
                  className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-red-300 bg-white dark:bg-[#181E2E] text-red-700 dark:text-red-300 text-xs font-semibold hover:bg-red-50 transition-colors shrink-0"
                >
                  <Search className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Pin City</span>
                </button>

                <button
                  type="button"
                  onClick={handleFetchGps}
                  className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors shrink-0"
                >
                  <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Auto-Fetch GPS</span>
                </button>
              </div>
            </div>

            {/* Key Major Problem Hotspots when a recognized Karnataka location is selected */}
            {selectedPlace ? (
              <div className="space-y-2">
                <p className="flex items-center gap-1.5 text-xs font-bold text-[#B9375E]">
                  <Flame className="w-3.5 h-3.5 text-red-600 shrink-0" aria-hidden="true" />
                  <span>Key Problem Hotspots in {selectedPlace.name} (Tap to Snap Pin)</span>
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {selectedPlace.hotspots.map((spot) => (
                    <button
                      key={spot.name}
                      type="button"
                      onClick={() => handleHotspotSnap(spot)}
                      title={spot.commonIssue}
                      className="px-2.5 py-1.5 rounded-lg border border-red-300 bg-red-50/70 dark:bg-[#181E2E] text-left text-[11px] font-semibold text-red-700 dark:text-red-300 hover:bg-red-600 hover:text-white transition-colors"
                    >
                      {spot.name}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Custom location entered: <strong className="text-[#B9375E]">{city || 'Any location'}</strong>. Click &ldquo;Pin City&rdquo; or tap directly on the map below to mark the exact issue spot.
              </p>
            )}

            {gpsStatus && (
              <p className="text-xs font-mono text-slate-600 dark:text-slate-400">{gpsStatus}</p>
            )}

            <LeafletMap
              center={pin}
              zoom={14}
              selectedPin={pin}
              interactivePicker
              onPickLocation={handlePinChange}
              heightClass="h-64"
            />
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Click anywhere on the map or tap a hotspot above to snap the pin to the exact problem spot.
            </p>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Ward / Locality
                </label>
                <input
                  type="text"
                  value={ward}
                  onChange={(e) => setWard(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-900/10 dark:border-white/10 bg-[#FAFAFC] dark:bg-[#181E2E] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Reverse-Geocoded Street Address
                </label>
                <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-900/10 dark:border-white/10 bg-[#FAFAFC] dark:bg-[#181E2E]">
                  <MapPin className="w-4 h-4 text-indigo-500 shrink-0" aria-hidden="true" />
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full bg-transparent text-sm focus:outline-none"
                  />
                </div>
              </div>
              <div className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                Exact Pin: {pin[0].toFixed(5)}, {pin[1].toFixed(5)}
              </div>
            </div>
          </div>

          {duplicateWarning && (
            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-800 dark:text-amber-300">
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>This issue may already be reported nearby (within 50m)</span>
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-300">
                <span className="font-mono font-semibold">{duplicateWarning.id}</span> ·{' '}
                {duplicateWarning.title} ({duplicateWarning.upvotes} upvotes)
              </p>
              <button
                type="button"
                onClick={() => onInspectDuplicate(duplicateWarning.id)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:underline"
              >
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Inspect existing ticket & upvote instead</span>
              </button>
            </div>
          )}
        </div>
      </form>
    </div>
  );
}
