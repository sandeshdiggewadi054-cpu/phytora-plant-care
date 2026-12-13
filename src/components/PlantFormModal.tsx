import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Info,
  Loader2,
  Search,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  PLANT_CATEGORIES,
  SUNLIGHT_OPTIONS,
  type CareGuideEntry,
  type CareSource,
  type CareStatus,
  type DynamicCareLookupResult,
  type Plant,
  type PlantCategory,
  type PlantSuggestion,
} from '../types';
import { addDaysToDateString, toLocalDateString } from '../utils/dates';
import { BOTANICAL_PHOTO_PRESETS, compressImageFile } from '../utils/imageUpload';
import { PlantImage } from './BrandLogo';

interface PlantFormModalProps {
  isOpen: boolean;
  initialPlant?: Plant | null;
  prefill?: Partial<Plant> | null;
  careGuides?: CareGuideEntry[];
  onClose: () => void;
  onSave: (payload: Partial<Plant>, existingId?: string) => Promise<void>;
}

export function PlantFormModal({
  isOpen,
  initialPlant,
  prefill,
  careGuides = [],
  onClose,
  onSave,
}: PlantFormModalProps) {
  const today = toLocalDateString();
  const [name, setName] = useState('');
  const [scientificName, setScientificName] = useState('');
  const [category, setCategory] = useState<PlantCategory>('Indoor plants');
  const [photoUrl, setPhotoUrl] = useState(BOTANICAL_PHOTO_PRESETS[1].url);
  const [dateAdded, setDateAdded] = useState(today);
  const [wateringFrequencyDays, setWateringFrequencyDays] = useState(7);
  const [lastWateredDate, setLastWateredDate] = useState(today);
  const [nextWateringDate, setNextWateringDate] = useState(addDaysToDateString(today, 7));
  const [sunlight, setSunlight] = useState<string>(SUNLIGHT_OPTIONS[1]);
  const [soilType, setSoilType] = useState('Well-draining indoor potting mix');
  const [fertilizerFrequencyDays, setFertilizerFrequencyDays] = useState(30);
  const [notes, setNotes] = useState('');

  // Dynamic Care Guidance fields saved permanently on the plant
  const [wateringGuidance, setWateringGuidance] = useState('');
  const [fertilizerGuidance, setFertilizerGuidance] = useState('');
  const [temperaturePreference, setTemperaturePreference] = useState('');
  const [humidityPreference, setHumidityPreference] = useState('');
  const [careInstructions, setCareInstructions] = useState('');
  const [commonProblemsText, setCommonProblemsText] = useState('');
  const [careTipsText, setCareTipsText] = useState('');
  const [careSources, setCareSources] = useState<CareSource[]>([]);
  const [careStatus, setCareStatus] = useState<CareStatus>('manual');
  const [showCareDetails, setShowCareDetails] = useState(false);

  // Autocomplete & Lookup states
  const [remoteSuggestions, setRemoteSuggestions] = useState<PlantSuggestion[]>([]);
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupNotice, setLookupNotice] = useState<{
    type: 'success' | 'info' | 'warning';
    text: string;
  } | null>(null);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const suppressSuggestRef = useRef(false);
  const nameWrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    suppressSuggestRef.current = true;
    setRemoteSuggestions([]);
    setSuggestionsOpen(false);
    setLookupNotice(null);

    if (initialPlant) {
      setName(initialPlant.name);
      setScientificName(initialPlant.scientificName);
      setCategory(initialPlant.category);
      setPhotoUrl(initialPlant.photoUrl);
      setDateAdded(initialPlant.dateAdded);
      setWateringFrequencyDays(initialPlant.wateringFrequencyDays);
      setLastWateredDate(initialPlant.lastWateredDate);
      setNextWateringDate(initialPlant.nextWateringDate);
      setSunlight(initialPlant.sunlight);
      setSoilType(initialPlant.soilType);
      setFertilizerFrequencyDays(initialPlant.fertilizerFrequencyDays);
      setNotes(initialPlant.notes);
      setWateringGuidance(initialPlant.wateringGuidance || '');
      setFertilizerGuidance(initialPlant.fertilizerGuidance || '');
      setTemperaturePreference(initialPlant.temperaturePreference || '');
      setHumidityPreference(initialPlant.humidityPreference || '');
      setCareInstructions(initialPlant.careInstructions || '');
      setCommonProblemsText((initialPlant.commonProblems || []).join('\n'));
      setCareTipsText((initialPlant.careTips || []).join('\n'));
      setCareSources(initialPlant.careSources || []);
      setCareStatus(initialPlant.careStatus || 'manual');
      setShowCareDetails(
        Boolean(
          initialPlant.careInstructions ||
            initialPlant.wateringGuidance ||
            initialPlant.temperaturePreference ||
            (initialPlant.commonProblems && initialPlant.commonProblems.length > 0)
        )
      );
    } else if (prefill) {
      const freq = prefill.wateringFrequencyDays || 7;
      setName(prefill.name || '');
      setScientificName(prefill.scientificName || '');
      setCategory(prefill.category || 'Indoor plants');
      setPhotoUrl(prefill.photoUrl || BOTANICAL_PHOTO_PRESETS[1].url);
      setDateAdded(today);
      setWateringFrequencyDays(freq);
      setLastWateredDate(today);
      setNextWateringDate(addDaysToDateString(today, freq));
      setSunlight(prefill.sunlight || SUNLIGHT_OPTIONS[1]);
      setSoilType(prefill.soilType || 'Well-draining indoor potting mix');
      setFertilizerFrequencyDays(prefill.fertilizerFrequencyDays || 30);
      setNotes(prefill.notes || '');
      setWateringGuidance(prefill.wateringGuidance || '');
      setFertilizerGuidance(prefill.fertilizerGuidance || '');
      setTemperaturePreference(prefill.temperaturePreference || '');
      setHumidityPreference(prefill.humidityPreference || '');
      setCareInstructions(prefill.careInstructions || '');
      setCommonProblemsText((prefill.commonProblems || []).join('\n'));
      setCareTipsText((prefill.careTips || []).join('\n'));
      setCareSources(prefill.careSources || []);
      setCareStatus(prefill.careStatus || 'verified');
      setShowCareDetails(
        Boolean(
          prefill.careInstructions ||
            prefill.wateringGuidance ||
            prefill.temperaturePreference ||
            (prefill.commonProblems && prefill.commonProblems.length > 0)
        )
      );
    } else {
      setName('');
      setScientificName('');
      setCategory('Indoor plants');
      setPhotoUrl(BOTANICAL_PHOTO_PRESETS[1].url);
      setDateAdded(today);
      setWateringFrequencyDays(7);
      setLastWateredDate(today);
      setNextWateringDate(addDaysToDateString(today, 7));
      setSunlight(SUNLIGHT_OPTIONS[1]);
      setSoilType('Well-draining indoor potting mix');
      setFertilizerFrequencyDays(30);
      setNotes('');
      setWateringGuidance('');
      setFertilizerGuidance('');
      setTemperaturePreference('');
      setHumidityPreference('');
      setCareInstructions('');
      setCommonProblemsText('');
      setCareTipsText('');
      setCareSources([]);
      setCareStatus('manual');
      setShowCareDetails(false);
    }
    setError('');
  }, [isOpen, initialPlant, prefill, today]);

  // Close autocomplete popover on outside click
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (nameWrapperRef.current && !nameWrapperRef.current.contains(e.target as Node)) {
        setSuggestionsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Local careGuides matching the current typed query
  const localSuggestions = useMemo<PlantSuggestion[]>(() => {
    const q = name.trim().toLowerCase();
    if (q.length < 2) return [];
    return careGuides
      .filter(
        (g) =>
          g.name.toLowerCase().includes(q) ||
          g.scientificName.toLowerCase().includes(q)
      )
      .slice(0, 4)
      .map((g) => ({
        id: g.id,
        commonName: g.name,
        scientificName: g.scientificName,
        photoUrl: g.photoUrl,
        source: 'local-guide' as const,
      }));
  }, [careGuides, name]);

  // Debounced live botanical species suggestions
  useEffect(() => {
    if (!isOpen) return;
    if (suppressSuggestRef.current) {
      suppressSuggestRef.current = false;
      return;
    }
    const q = name.trim();
    if (q.length < 2) {
      setRemoteSuggestions([]);
      setSuggestLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSuggestLoading(true);
      try {
        const res = await fetch(`/api/plants/suggest?q=${encodeURIComponent(q)}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = (await res.json()) as { suggestions?: PlantSuggestion[] };
          setRemoteSuggestions(Array.isArray(data.suggestions) ? data.suggestions : []);
        }
      } catch {
        // Abort or offline
      } finally {
        setSuggestLoading(false);
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [isOpen, name]);

  const combinedSuggestions = useMemo(() => {
    const seen = new Set<string>();
    const list: PlantSuggestion[] = [];
    for (const s of [...localSuggestions, ...remoteSuggestions]) {
      const key = `${s.commonName.toLowerCase()}::${s.scientificName.toLowerCase()}`;
      if (!seen.has(key)) {
        seen.add(key);
        list.push(s);
      }
    }
    return list.slice(0, 8);
  }, [localSuggestions, remoteSuggestions]);

  if (!isOpen) return null;

  const applyGuideToForm = (guide: CareGuideEntry) => {
    const freq = Math.max(1, guide.recommendedWateringDays || 7);
    setName(guide.name);
    setScientificName(guide.scientificName);
    setCategory(guide.category);
    if (guide.photoUrl) setPhotoUrl(guide.photoUrl);
    setWateringFrequencyDays(freq);
    if (lastWateredDate) {
      setNextWateringDate(addDaysToDateString(lastWateredDate, freq));
    }
    setFertilizerFrequencyDays(Math.max(1, guide.recommendedFertilizerDays || 30));
    if (guide.sunlight) setSunlight(guide.sunlight);
    if (guide.soil) setSoilType(guide.soil);
    setWateringGuidance(guide.wateringSummary || '');
    setFertilizerGuidance(guide.fertilizer || '');
    setTemperaturePreference(guide.temperaturePreference || '');
    setHumidityPreference(guide.humidityPreference || '');
    setCareInstructions(guide.careInstructions || guide.description || '');
    setCommonProblemsText((guide.commonMistakes || []).join('\n'));
    setCareTipsText((guide.beginnerTips || []).join('\n'));
    setCareSources(guide.sources || []);
    setCareStatus(guide.careStatus || 'verified');
    setShowCareDetails(true);
    setLookupNotice({
      type: 'success',
      text: `Loaded care guide for ${guide.name}. All fields remain editable below.`,
    });
  };

  const runDynamicLookup = async (queryOverride?: string, sciOverride?: string) => {
    const query = (queryOverride ?? name).trim();
    const sci = (sciOverride ?? scientificName).trim();
    if (!query && !sci) {
      setError('Enter a plant name first to look up botanical care details.');
      return;
    }

    // Check exact match in saved careGuides first for instant offline/fast prefill if rich
    const exactLocal = careGuides.find(
      (g) =>
        g.name.trim().toLowerCase() === query.toLowerCase() ||
        (sci && g.scientificName.trim().toLowerCase() === sci.toLowerCase())
    );
    if (exactLocal && (exactLocal.wateringSummary || exactLocal.careInstructions)) {
      applyGuideToForm(exactLocal);
      return;
    }

    setLookupLoading(true);
    setLookupNotice(null);
    setError('');

    try {
      const res = await fetch('/api/plants/care-lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, scientificName: sci }),
      });
      const data = (await res.json()) as DynamicCareLookupResult & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Plant lookup request failed.');
      }

      if (!data.identified) {
        setCareStatus('manual');
        setShowCareDetails(true);
        setLookupNotice({
          type: 'warning',
          text:
            data.message ||
            `Could not automatically identify "${query}". You can enter and save care details manually below.`,
        });
        return;
      }

      if (data.commonName) {
        suppressSuggestRef.current = true;
        setName(data.commonName);
      }
      if (data.scientificName) setScientificName(data.scientificName);
      if (data.category) setCategory(data.category);
      if (data.photoUrl) setPhotoUrl(data.photoUrl);

      if (data.careStatus === 'verified') {
        const freq = Math.max(1, data.recommendedWateringDays || 7);
        setWateringFrequencyDays(freq);
        if (lastWateredDate) {
          setNextWateringDate(addDaysToDateString(lastWateredDate, freq));
        }
        setFertilizerFrequencyDays(Math.max(1, data.recommendedFertilizerDays || 30));
        if (data.sunlight) setSunlight(data.sunlight);
        if (data.soil) setSoilType(data.soil);
        setWateringGuidance(data.wateringSummary || '');
        setFertilizerGuidance(data.fertilizer || '');
        setTemperaturePreference(data.temperaturePreference || '');
        setHumidityPreference(data.humidityPreference || '');
        setCareInstructions(data.careInstructions || data.description || '');
        setCommonProblemsText((data.commonProblems || []).join('\n'));
        setCareTipsText((data.beginnerTips || []).join('\n'));
        setCareSources(data.sources || []);
        setCareStatus('verified');
        setShowCareDetails(true);
        setLookupNotice({
          type: 'success',
          text: `Populated botanical care guide for ${data.commonName}${
            data.scientificName ? ` (${data.scientificName})` : ''
          }. Review or customize any field before saving.`,
        });
      } else {
        // Partial taxonomic match + photo
        if (data.description) setCareInstructions(data.description);
        setCareSources(data.sources || []);
        setCareStatus(data.careStatus || 'partial');
        setShowCareDetails(true);
        setLookupNotice({
          type: 'info',
          text:
            data.message ||
            'Botanical species & photo loaded. Customize watering, sunlight, and care guidance below.',
        });
      }
    } catch (err) {
      setLookupNotice({
        type: 'warning',
        text:
          err instanceof Error
            ? err.message
            : 'Unable to reach plant lookup service. You can still enter details manually.',
      });
    } finally {
      setLookupLoading(false);
    }
  };

  const handleSelectSuggestion = async (item: PlantSuggestion) => {
    suppressSuggestRef.current = true;
    setSuggestionsOpen(false);
    setName(item.commonName);
    setScientificName(item.scientificName);
    if (item.photoUrl) {
      setPhotoUrl(item.photoUrl);
    }

    if (item.source === 'local-guide') {
      const localMatch = careGuides.find((g) => g.id === item.id);
      if (localMatch) {
        applyGuideToForm(localMatch);
        return;
      }
    }

    await runDynamicLookup(item.commonName, item.scientificName);
  };

  const handleLastWateredChange = (val: string) => {
    setLastWateredDate(val);
    if (val && wateringFrequencyDays > 0) {
      setNextWateringDate(addDaysToDateString(val, wateringFrequencyDays));
    }
  };

  const handleFrequencyChange = (val: number) => {
    const clean = Math.max(1, val || 1);
    setWateringFrequencyDays(clean);
    if (lastWateredDate) {
      setNextWateringDate(addDaysToDateString(lastWateredDate, clean));
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      setPhotoUrl(compressed);
    } catch {
      setError('Could not process that image. Try a JPEG or PNG file.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter a plant name.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const commonProblems = commonProblemsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      const careTips = careTipsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);

      await onSave(
        {
          name: name.trim(),
          scientificName: scientificName.trim(),
          category,
          photoUrl,
          dateAdded,
          wateringFrequencyDays,
          lastWateredDate,
          nextWateringDate,
          sunlight: sunlight.trim() || 'Bright indirect light',
          soilType: soilType.trim() || 'Well-draining potting mix',
          fertilizerFrequencyDays,
          notes: notes.trim(),
          wateringGuidance: wateringGuidance.trim(),
          fertilizerGuidance: fertilizerGuidance.trim(),
          temperaturePreference: temperaturePreference.trim(),
          humidityPreference: humidityPreference.trim(),
          careInstructions: careInstructions.trim(),
          commonProblems,
          careTips,
          careSources,
          careStatus,
        },
        initialPlant?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save plant.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="plant-form-title"
    >
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto fg-glass-modal fg-panel-enter">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--glass-border)] bg-[#111914]/92 backdrop-blur-md px-6 py-4">
          <div>
            <h2 id="plant-form-title" className="text-lg font-bold text-[#e0e7e1]">
              {initialPlant ? `Edit ${initialPlant.name}` : 'Add New Plant'}
            </h2>
            <p className="text-xs text-[#e0e7e1]/60">
              Search any plant species to auto-populate botanical care guidance or customize manually
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-[#e0e7e1]/60 hover:bg-white/[0.08] hover:text-[#e0e7e1] transition-colors"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div className="rounded-xl border border-[#ef4444]/30 bg-[#ef4444]/15 px-4 py-2.5 text-sm text-[#fca5a5]">
              {error}
            </div>
          )}

          {lookupNotice && (
            <div
              className={`rounded-xl border px-4 py-2.5 text-xs leading-relaxed flex items-start gap-2.5 ${
                lookupNotice.type === 'success'
                  ? 'border-[#52b788]/30 bg-[#52b788]/15 text-[#74e0ab]'
                  : lookupNotice.type === 'warning'
                    ? 'border-[#fbbf24]/30 bg-[#fbbf24]/15 text-[#fcd34d]'
                    : 'border-[#60a5fa]/30 bg-[#60a5fa]/15 text-[#93c5fd]'
              }`}
            >
              <Info className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{lookupNotice.text}</span>
            </div>
          )}

          {/* Photo selector */}
          <div className="flex flex-col sm:flex-row gap-4 items-start">
            <div className="w-full sm:w-44 aspect-[4/3] rounded-2xl overflow-hidden border border-[var(--glass-border)] shrink-0">
              <PlantImage src={photoUrl} alt={name || 'Plant preview'} />
            </div>
            <div className="flex-1 space-y-2.5 w-full">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[#e0e7e1]">Plant Photograph</span>
                <label className="inline-flex items-center gap-1.5 cursor-pointer fg-btn-secondary px-3 py-1.5 text-xs font-medium">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileUpload}
                    className="sr-only"
                  />
                </label>
              </div>
              <p className="text-xs text-[#e0e7e1]/60">Or choose a botanical preset:</p>
              <div className="flex flex-wrap gap-1.5">
                {BOTANICAL_PHOTO_PRESETS.map((preset) => (
                  <button
                    key={preset.url}
                    type="button"
                    onClick={() => setPhotoUrl(preset.url)}
                    className={`rounded-xl px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                      photoUrl === preset.url
                        ? 'bg-[#52b788] text-[#0d120f] font-bold'
                        : 'bg-white/[0.04] border border-[var(--glass-border)] text-[#e0e7e1]/75 hover:bg-white/[0.08] hover:text-[#e0e7e1]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Plant Name with Live Autocomplete + Care Info Lookup */}
            <div ref={nameWrapperRef} className="sm:col-span-2 relative">
              <label className="block text-xs font-medium text-[#e0e7e1]/85 mb-1">
                Plant Name *
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#e0e7e1]/50 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    value={name}
                    onFocus={() => {
                      if (name.trim().length >= 2) setSuggestionsOpen(true);
                    }}
                    onChange={(e) => {
                      setName(e.target.value);
                      setSuggestionsOpen(true);
                    }}
                    placeholder="Type any plant (e.g., Monstera Deliciosa, Lavender, Fiddle Leaf Fig)..."
                    className="w-full fg-input pl-9 pr-3.5 py-2.5 text-sm"
                    autoComplete="off"
                  />
                </div>
                <button
                  type="button"
                  disabled={lookupLoading || (!name.trim() && !scientificName.trim())}
                  onClick={() => runDynamicLookup()}
                  className="inline-flex items-center justify-center gap-1.5 fg-btn-secondary px-4 py-2.5 text-xs font-medium disabled:opacity-60 shrink-0 whitespace-nowrap"
                >
                  {lookupLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 text-[#52b788]" />
                  )}
                  <span>{lookupLoading ? 'Looking up...' : 'Auto-Fill Care Guide'}</span>
                </button>
              </div>

              {suggestionsOpen &&
                name.trim().length >= 2 &&
                (suggestLoading || combinedSuggestions.length > 0) && (
                  <div className="absolute left-0 right-0 top-[72px] z-30 rounded-xl border border-[var(--glass-border-strong)] bg-[#111914]/95 backdrop-blur-xl shadow-[var(--fg-shadow-md)] overflow-hidden max-h-60 overflow-y-auto">
                    {suggestLoading && combinedSuggestions.length === 0 ? (
                      <div className="px-4 py-3 text-xs text-[#e0e7e1]/65 flex items-center gap-2">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#52b788]" />
                        <span>Searching botanical species...</span>
                      </div>
                    ) : (
                      <ul className="divide-y divide-[var(--glass-border)]">
                        {combinedSuggestions.map((s) => (
                          <li key={s.id}>
                            <button
                              type="button"
                              onClick={() => handleSelectSuggestion(s)}
                              className="w-full px-3.5 py-2 flex items-center gap-3 hover:bg-white/[0.06] text-left transition-colors"
                            >
                              <div className="w-9 h-9 rounded-xl overflow-hidden border border-[var(--glass-border)] shrink-0">
                                <PlantImage src={s.photoUrl} alt={s.commonName} />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-semibold text-[#e0e7e1] truncate">
                                  {s.commonName}
                                </p>
                                <p className="text-[11px] italic text-[#e0e7e1]/60 truncate">
                                  {s.scientificName}
                                </p>
                              </div>
                              <span className="text-[10px] font-mono font-medium text-[#52b788] shrink-0">
                                {s.source === 'local-guide' ? 'Saved Guide' : 'Botanical Match'}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
            </div>

            <div>
              <label className="block text-xs font-medium text-[#e0e7e1]/85 mb-1">
                Scientific Name (Optional)
              </label>
              <input
                type="text"
                value={scientificName}
                onChange={(e) => setScientificName(e.target.value)}
                placeholder="e.g., Monstera deliciosa"
                className="w-full fg-input px-3.5 py-2.5 text-sm italic"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#e0e7e1]/85 mb-1">
                Plant Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as PlantCategory)}
                className="w-full fg-input px-3.5 py-2.5 text-sm"
              >
                {PLANT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#e0e7e1]/85 mb-1">
                Date Added
              </label>
              <input
                type="date"
                value={dateAdded}
                onChange={(e) => setDateAdded(e.target.value)}
                className="w-full fg-input px-3.5 py-2.5 text-sm tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#e0e7e1]/85 mb-1">
                Watering Frequency (Days)
              </label>
              <input
                type="number"
                min={1}
                max={365}
                value={wateringFrequencyDays}
                onChange={(e) => handleFrequencyChange(Number(e.target.value))}
                className="w-full fg-input px-3.5 py-2.5 text-sm tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#e0e7e1]/85 mb-1">
                Fertilizer Frequency (Days)
              </label>
              <input
                type="number"
                min={1}
                max={365}
                value={fertilizerFrequencyDays}
                onChange={(e) =>
                  setFertilizerFrequencyDays(Math.max(1, Number(e.target.value) || 30))
                }
                className="w-full fg-input px-3.5 py-2.5 text-sm tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#e0e7e1]/85 mb-1">
                Last Watered Date
              </label>
              <input
                type="date"
                value={lastWateredDate}
                onChange={(e) => handleLastWateredChange(e.target.value)}
                className="w-full fg-input px-3.5 py-2.5 text-sm tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#e0e7e1]/85 mb-1">
                Next Watering Date
              </label>
              <input
                type="date"
                value={nextWateringDate}
                onChange={(e) => setNextWateringDate(e.target.value)}
                className="w-full fg-input px-3.5 py-2.5 text-sm tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#e0e7e1]/85 mb-1">
                Sunlight Requirements
              </label>
              <input
                type="text"
                list="sunlight-presets"
                value={sunlight}
                onChange={(e) => setSunlight(e.target.value)}
                className="w-full fg-input px-3.5 py-2.5 text-sm"
              />
              <datalist id="sunlight-presets">
                {SUNLIGHT_OPTIONS.map((opt) => (
                  <option key={opt} value={opt} />
                ))}
              </datalist>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#e0e7e1]/85 mb-1">
                Soil Type
              </label>
              <input
                type="text"
                value={soilType}
                onChange={(e) => setSoilType(e.target.value)}
                placeholder="e.g., Loamy compost mix with perlite"
                className="w-full fg-input px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          {/* Saved Dynamic Care Guide Fields (Auto-populated & Editable) */}
          <div className="rounded-xl border border-[var(--glass-border)] bg-white/[0.03] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowCareDetails((v) => !v)}
              className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-white/[0.05] transition-colors"
            >
              <div>
                <span className="text-xs font-semibold text-[#e0e7e1] block">
                  Botanical Care Guide (Saved With Plant)
                </span>
                <span className="text-[11px] text-[#e0e7e1]/60">
                  Watering, fertilizer, temperature, humidity, care instructions, problems &amp; tips
                </span>
              </div>
              {showCareDetails ? (
                <ChevronUp className="w-4 h-4 text-[#52b788]" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#52b788]" />
              )}
            </button>

            {showCareDetails && (
              <div className="p-4 pt-3 border-t border-[var(--glass-border)] space-y-3 bg-white/[0.02]">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#e0e7e1]/85 mb-1">
                      Watering Requirements
                    </label>
                    <textarea
                      rows={2}
                      value={wateringGuidance}
                      onChange={(e) => setWateringGuidance(e.target.value)}
                      placeholder="When topsoil dries 1–2 inches deep..."
                      className="w-full fg-input px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#e0e7e1]/85 mb-1">
                      Fertilizer Recommendations
                    </label>
                    <textarea
                      rows={2}
                      value={fertilizerGuidance}
                      onChange={(e) => setFertilizerGuidance(e.target.value)}
                      placeholder="Diluted balanced liquid feed during spring/summer..."
                      className="w-full fg-input px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#e0e7e1]/85 mb-1">
                      Temperature Preference
                    </label>
                    <input
                      type="text"
                      value={temperaturePreference}
                      onChange={(e) => setTemperaturePreference(e.target.value)}
                      placeholder="e.g., 18–27°C (65–80°F)"
                      className="w-full fg-input px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#e0e7e1]/85 mb-1">
                      Humidity Preference
                    </label>
                    <input
                      type="text"
                      value={humidityPreference}
                      onChange={(e) => setHumidityPreference(e.target.value)}
                      placeholder="e.g., 50–70% moderate to high humidity"
                      className="w-full fg-input px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#e0e7e1]/85 mb-1">
                    General Care Instructions
                  </label>
                  <textarea
                    rows={3}
                    value={careInstructions}
                    onChange={(e) => setCareInstructions(e.target.value)}
                    placeholder="Placement, pruning, repotting, and seasonal care..."
                    className="w-full fg-input px-3 py-2 text-xs"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#e0e7e1]/85 mb-1">
                      Common Plant-Care Problems (1 per line)
                    </label>
                    <textarea
                      rows={3}
                      value={commonProblemsText}
                      onChange={(e) => setCommonProblemsText(e.target.value)}
                      placeholder="Yellow leaves from overwatering&#10;Spider mites in dry air"
                      className="w-full fg-input px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#e0e7e1]/85 mb-1">
                      Helpful Care Tips (1 per line)
                    </label>
                    <textarea
                      rows={3}
                      value={careTipsText}
                      onChange={(e) => setCareTipsText(e.target.value)}
                      placeholder="Rotate pot monthly&#10;Wipe dust off leaves"
                      className="w-full fg-input px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                {careSources.length > 0 && (
                  <div className="pt-2 border-t border-[var(--glass-border)]">
                    <p className="text-[11px] font-medium text-[#e0e7e1]/60 mb-1.5">
                      Verified Botanical Sources
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {careSources.map((src) => (
                        <a
                          key={src.uri}
                          href={src.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-xl border border-[var(--glass-border)] bg-white/[0.04] px-2.5 py-1 text-[11px] text-[#52b788] hover:bg-white/[0.08] hover:text-[#74e0ab]"
                        >
                          <span className="max-w-[180px] truncate">{src.title}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-[#e0e7e1]/85 mb-1">
              Additional Personal Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Window placement, pot drainage notes, personal observations..."
              className="w-full fg-input px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[var(--glass-border)]">
            <button
              type="button"
              onClick={onClose}
              className="fg-btn-secondary px-4 py-2 text-sm font-medium whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="fg-btn-primary px-5 py-2 text-sm font-bold disabled:opacity-60 whitespace-nowrap"
            >
              {saving ? 'Saving...' : initialPlant ? 'Save Changes' : 'Add Plant'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
