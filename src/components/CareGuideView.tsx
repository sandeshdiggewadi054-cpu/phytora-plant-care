import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Droplets,
  Edit3,
  ExternalLink,
  Info,
  Layers,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Sprout,
  Sun,
  Thermometer,
  Trash2,
  Wind,
  X,
} from 'lucide-react';
import {
  PLANT_CATEGORIES,
  type CareGuideEntry,
  type DynamicCareLookupResult,
  type Plant,
  type PlantCategory,
  type PlantSuggestion,
} from '../types';
import { BOTANICAL_PHOTO_PRESETS } from '../utils/imageUpload';
import { PlantImage } from './BrandLogo';

interface CareGuideViewProps {
  guides: CareGuideEntry[];
  onAddPlantFromGuide: (prefill: Partial<Plant>) => void;
  onCreateGuide: (payload: Partial<CareGuideEntry>) => Promise<void>;
  onUpdateGuide: (id: string, payload: Partial<CareGuideEntry>) => Promise<void>;
  onDeleteGuide: (id: string) => Promise<void>;
}

export function CareGuideView({
  guides,
  onAddPlantFromGuide,
  onCreateGuide,
  onUpdateGuide,
  onDeleteGuide,
}: CareGuideViewProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All' | PlantCategory>('All');
  const [selectedId, setSelectedId] = useState<string>(guides[0]?.id || '');

  // Global Dynamic Plant Lookup
  const [liveSuggestions, setLiveSuggestions] = useState<PlantSuggestion[]>([]);
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupResult, setLookupResult] = useState<DynamicCareLookupResult | null>(null);
  const [lookupError, setLookupError] = useState('');
  const [savingLookupToLib, setSavingLookupToLib] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);

  // Guide Add/Edit Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingGuide, setEditingGuide] = useState<CareGuideEntry | null>(null);
  const [gName, setGName] = useState('');
  const [gSci, setGSci] = useState('');
  const [gCat, setGCat] = useState<PlantCategory>('Indoor plants');
  const [gPhoto, setGPhoto] = useState(BOTANICAL_PHOTO_PRESETS[0].url);
  const [gDesc, setGDesc] = useState('');
  const [gWaterSummary, setGWaterSummary] = useState('');
  const [gWaterDays, setGWaterDays] = useState(7);
  const [gSun, setGSun] = useState('');
  const [gSoil, setGSoil] = useState('');
  const [gFert, setGFert] = useState('');
  const [gFertDays, setGFertDays] = useState(30);
  const [gTemp, setGTemp] = useState('');
  const [gHumidity, setGHumidity] = useState('');
  const [gMistakes, setGMistakes] = useState('');
  const [gTips, setGTips] = useState('');
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return guides.filter((g) => {
      const catMatch = category === 'All' || g.category === category;
      const textMatch =
        !q ||
        g.name.toLowerCase().includes(q) ||
        g.scientificName.toLowerCase().includes(q) ||
        g.description.toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [guides, search, category]);

  useEffect(() => {
    if (filtered.length > 0 && !filtered.some((g) => g.id === selectedId)) {
      setSelectedId(filtered[0].id);
    }
  }, [filtered, selectedId]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSuggestionsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Debounced global species autocomplete
  useEffect(() => {
    const q = search.trim();
    if (q.length < 2) {
      setLiveSuggestions([]);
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
          setLiveSuggestions(Array.isArray(data.suggestions) ? data.suggestions : []);
        }
      } catch {
        // ignore abort
      } finally {
        setSuggestLoading(false);
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [search]);

  const selectedGuide = filtered.find((g) => g.id === selectedId) || filtered[0] || null;

  const runDynamicLookup = async (queryOverride?: string, sciOverride?: string) => {
    const q = (queryOverride ?? search).trim();
    if (!q && !sciOverride) return;

    setSuggestionsOpen(false);
    setLookupLoading(true);
    setLookupError('');
    try {
      const res = await fetch('/api/plants/care-lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q, scientificName: sciOverride || '' }),
      });
      const data = (await res.json()) as DynamicCareLookupResult & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Could not look up plant information.');
      }
      setLookupResult(data);
    } catch (err) {
      setLookupError(
        err instanceof Error ? err.message : 'Unable to reach plant information service.'
      );
    } finally {
      setLookupLoading(false);
    }
  };

  const handleSaveLookupToLibrary = async () => {
    if (!lookupResult || !lookupResult.identified) return;
    setSavingLookupToLib(true);
    try {
      const existing = guides.find(
        (g) => g.name.trim().toLowerCase() === lookupResult.commonName.trim().toLowerCase()
      );
      const payload: Partial<CareGuideEntry> = {
        name: lookupResult.commonName,
        scientificName: lookupResult.scientificName,
        category: lookupResult.category,
        photoUrl: lookupResult.photoUrl || BOTANICAL_PHOTO_PRESETS[1].url,
        description: lookupResult.description || lookupResult.careInstructions,
        wateringSummary:
          lookupResult.wateringSummary ||
          `Water roughly every ${lookupResult.recommendedWateringDays} days when topsoil begins to dry.`,
        recommendedWateringDays: lookupResult.recommendedWateringDays,
        sunlight: lookupResult.sunlight,
        soil: lookupResult.soil,
        fertilizer: lookupResult.fertilizer,
        recommendedFertilizerDays: lookupResult.recommendedFertilizerDays,
        temperaturePreference: lookupResult.temperaturePreference,
        humidityPreference: lookupResult.humidityPreference,
        careInstructions: lookupResult.careInstructions,
        commonMistakes: lookupResult.commonProblems,
        beginnerTips: lookupResult.beginnerTips,
        sources: lookupResult.sources,
        careStatus: lookupResult.careStatus,
      };
      if (existing) {
        await onUpdateGuide(existing.id, payload);
        setSelectedId(existing.id);
      } else {
        await onCreateGuide(payload);
      }
      setLookupResult(null);
      setSearch('');
    } finally {
      setSavingLookupToLib(false);
    }
  };

  const openModal = (guide?: CareGuideEntry) => {
    if (guide) {
      setEditingGuide(guide);
      setGName(guide.name);
      setGSci(guide.scientificName);
      setGCat(guide.category);
      setGPhoto(guide.photoUrl);
      setGDesc(guide.description);
      setGWaterSummary(guide.wateringSummary);
      setGWaterDays(guide.recommendedWateringDays);
      setGSun(guide.sunlight);
      setGSoil(guide.soil);
      setGFert(guide.fertilizer);
      setGFertDays(guide.recommendedFertilizerDays);
      setGTemp(guide.temperaturePreference || '');
      setGHumidity(guide.humidityPreference || '');
      setGMistakes(guide.commonMistakes.join('\n'));
      setGTips(guide.beginnerTips.join('\n'));
    } else {
      setEditingGuide(null);
      setGName('');
      setGSci('');
      setGCat('Indoor plants');
      setGPhoto(BOTANICAL_PHOTO_PRESETS[1].url);
      setGDesc('');
      setGWaterSummary('');
      setGWaterDays(7);
      setGSun('Bright indirect light');
      setGSoil('Well-draining indoor potting mix');
      setGFert('Balanced liquid fertilizer monthly');
      setGFertDays(30);
      setGTemp('');
      setGHumidity('');
      setGMistakes('');
      setGTips('');
    }
    setModalOpen(true);
  };

  const handleSaveGuide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gName.trim()) return;
    setSaving(true);
    try {
      const payload: Partial<CareGuideEntry> = {
        name: gName.trim(),
        scientificName: gSci.trim(),
        category: gCat,
        photoUrl: gPhoto,
        description: gDesc.trim(),
        wateringSummary: gWaterSummary.trim(),
        recommendedWateringDays: Math.max(1, gWaterDays),
        sunlight: gSun.trim(),
        soil: gSoil.trim(),
        fertilizer: gFert.trim(),
        recommendedFertilizerDays: Math.max(1, gFertDays),
        temperaturePreference: gTemp.trim(),
        humidityPreference: gHumidity.trim(),
        commonMistakes: gMistakes
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        beginnerTips: gTips
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
      };
      if (editingGuide) {
        await onUpdateGuide(editingGuide.id, payload);
      } else {
        await onCreateGuide(payload);
      }
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#e0e7e1]">
            Plant Information &amp; Care Guide
          </h1>
          <p className="text-sm text-[#e0e7e1]/60">
            Search any plant worldwide for live botanical care guidance or manage your saved reference library
          </p>
        </div>
        <button
          type="button"
          onClick={() => openModal()}
          className="fg-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add Guide Entry</span>
        </button>
      </div>

      {/* Prominent General Recommendations Notice */}
      <div className="fg-banner px-6 py-4 flex items-start gap-3">
        <Info className="w-5 h-5 text-[#52b788] shrink-0 mt-0.5" />
        <p className="text-xs sm:text-sm text-[#e0e7e1]/90 leading-relaxed">
          <span className="font-bold text-[#e0e7e1]">Botanical Note:</span> Watering intervals and care guidelines listed below are general recommendations and may vary depending on soil mix, pot drainage, indoor humidity, climate, and seasonal growing conditions. Always check topsoil moisture before watering.
        </p>
      </div>

      {/* Dynamic Plant Search + Category Filter */}
      <div ref={searchBoxRef} className="fg-card p-4 space-y-3 relative">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#e0e7e1]/50 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onFocus={() => {
                if (search.trim().length >= 2) setSuggestionsOpen(true);
              }}
              onChange={(e) => {
                setSearch(e.target.value);
                setSuggestionsOpen(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && search.trim().length >= 2) {
                  e.preventDefault();
                  runDynamicLookup();
                }
              }}
              placeholder="Search any plant (e.g., Monstera Deliciosa, Lavender, Basil, Calathea)..."
              className="fg-input w-full pl-10 pr-4 py-2.5 text-sm"
            />
          </div>
          <button
            type="button"
            disabled={lookupLoading || search.trim().length < 2}
            onClick={() => runDynamicLookup()}
            className="fg-btn-primary inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold disabled:opacity-50 shrink-0 whitespace-nowrap"
          >
            {lookupLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>{lookupLoading ? 'Searching...' : 'Look Up Any Plant'}</span>
          </button>
        </div>

        {/* Live botanical suggestions dropdown */}
        {suggestionsOpen &&
          search.trim().length >= 2 &&
          (suggestLoading || liveSuggestions.length > 0) && (
            <div className="rounded-xl border border-[var(--glass-border-strong)] bg-[#111914]/95 backdrop-blur-xl shadow-[var(--fg-shadow-md)] overflow-hidden max-h-60 overflow-y-auto">
              <div className="px-3.5 py-2 bg-white/[0.04] border-b border-[var(--glass-border)] text-[11px] font-mono uppercase tracking-wider font-medium text-[#e0e7e1]/75 flex items-center justify-between">
                <span>Live Botanical Species Matches</span>
                {suggestLoading && <Loader2 className="w-3 h-3 animate-spin text-[#52b788]" />}
              </div>
              <ul className="divide-y divide-[var(--glass-border)]">
                {liveSuggestions.map((s) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      onClick={() => runDynamicLookup(s.commonName, s.scientificName)}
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
                      <span className="text-[11px] font-semibold text-[#52b788] shrink-0">
                        View Care Guide →
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setCategory('All')}
            className={`rounded-xl px-3 py-1.5 text-xs whitespace-nowrap shrink-0 transition-colors ${
              category === 'All'
                ? 'bg-[#52b788] text-[#0d120f] font-bold'
                : 'bg-white/[0.03] border border-[var(--glass-border)] text-[#e0e7e1]/70 font-medium hover:bg-white/[0.07] hover:text-[#e0e7e1]'
            }`}
          >
            All Saved Guides ({guides.length})
          </button>
          {PLANT_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-xl px-3 py-1.5 text-xs whitespace-nowrap shrink-0 transition-colors ${
                category === cat
                  ? 'bg-[#52b788] text-[#0d120f] font-bold'
                  : 'bg-white/[0.03] border border-[var(--glass-border)] text-[#e0e7e1]/70 font-medium hover:bg-white/[0.07] hover:text-[#e0e7e1]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Dynamic Lookup Result Card */}
      {lookupError && (
        <div className="rounded-xl border border-[#ef4444]/30 bg-[#ef4444]/15 p-4 text-sm text-[#fca5a5]">
          {lookupError}
        </div>
      )}

      {lookupResult && (
        <section className="fg-card border-2 border-[#52b788]/40 overflow-hidden">
          <div className="px-5 py-3 bg-[#52b788]/10 border-b border-[var(--glass-border)] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[#e0e7e1]">
              <Sparkles className="w-4 h-4 text-[#52b788]" />
              <span>
                {lookupResult.identified
                  ? 'Live Botanical Lookup Result'
                  : 'Plant Not Automatically Identified'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setLookupResult(null)}
              className="rounded-xl p-1 text-[#e0e7e1]/60 hover:bg-white/[0.08] hover:text-[#e0e7e1]"
              aria-label="Dismiss lookup result"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {!lookupResult.identified ? (
            <div className="p-6 space-y-3">
              <p className="text-sm text-[#e0e7e1] font-medium">
                {lookupResult.message ||
                  `No botanical record found for "${lookupResult.commonName}".`}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onAddPlantFromGuide({
                      name: lookupResult.commonName,
                      scientificName: lookupResult.scientificName,
                      careStatus: 'manual',
                    })
                  }
                  className="fg-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add &amp; Enter Care Details Manually</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="p-6 space-y-5">
              {lookupResult.message && (
                <div className="rounded-xl border border-[var(--glass-border)] bg-white/[0.03] px-4 py-2.5 text-xs text-[#e0e7e1]/80">
                  {lookupResult.message}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
                <div className="md:col-span-4 aspect-[4/3] rounded-2xl overflow-hidden border border-[var(--glass-border)]">
                  <PlantImage
                    src={lookupResult.photoUrl}
                    alt={lookupResult.commonName}
                  />
                </div>
                <div className="md:col-span-8 space-y-3">
                  <div>
                    <p className="text-xs font-mono uppercase tracking-wider font-semibold text-[#52b788]">
                      {lookupResult.category}
                    </p>
                    <h2 className="text-xl font-bold text-[#e0e7e1]">
                      {lookupResult.commonName}
                    </h2>
                    {lookupResult.scientificName && (
                      <p className="text-xs italic text-[#e0e7e1]/60">
                        {lookupResult.scientificName}
                      </p>
                    )}
                  </div>
                  {(lookupResult.description || lookupResult.careInstructions) && (
                    <p className="text-sm text-[#e0e7e1]/80 leading-relaxed">
                      {lookupResult.description || lookupResult.careInstructions}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        onAddPlantFromGuide({
                          name: lookupResult.commonName,
                          scientificName: lookupResult.scientificName,
                          category: lookupResult.category,
                          photoUrl:
                            lookupResult.photoUrl || BOTANICAL_PHOTO_PRESETS[1].url,
                          wateringFrequencyDays: lookupResult.recommendedWateringDays,
                          fertilizerFrequencyDays: lookupResult.recommendedFertilizerDays,
                          sunlight: lookupResult.sunlight,
                          soilType: lookupResult.soil,
                          wateringGuidance: lookupResult.wateringSummary,
                          fertilizerGuidance: lookupResult.fertilizer,
                          temperaturePreference: lookupResult.temperaturePreference,
                          humidityPreference: lookupResult.humidityPreference,
                          careInstructions:
                            lookupResult.careInstructions || lookupResult.description,
                          commonProblems: lookupResult.commonProblems,
                          careTips: lookupResult.beginnerTips,
                          careSources: lookupResult.sources,
                          careStatus: lookupResult.careStatus,
                          notes: lookupResult.beginnerTips[0] || '',
                        })
                      }
                      className="fg-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add to My Plants (Editable)</span>
                    </button>
                    <button
                      type="button"
                      disabled={savingLookupToLib}
                      onClick={handleSaveLookupToLibrary}
                      className="fg-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium"
                    >
                      <span>
                        {savingLookupToLib ? 'Saving...' : 'Save to Care Guide Library'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                {lookupResult.wateringSummary && (
                  <div className="rounded-xl border border-[var(--glass-border)] bg-[#60a5fa]/10 p-3.5 space-y-1">
                    <div className="flex items-center gap-1.5 font-semibold text-[#93c5fd]">
                      <Droplets className="w-3.5 h-3.5" />
                      <span>Watering (~every {lookupResult.recommendedWateringDays}d)</span>
                    </div>
                    <p className="text-[#e0e7e1]/80 leading-relaxed">
                      {lookupResult.wateringSummary}
                    </p>
                  </div>
                )}
                <div className="rounded-xl border border-[var(--glass-border)] bg-[#fbbf24]/10 p-3.5 space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold text-[#fcd34d]">
                    <Sun className="w-3.5 h-3.5" />
                    <span>Sunlight</span>
                  </div>
                  <p className="text-[#e0e7e1]/80 leading-relaxed">{lookupResult.sunlight}</p>
                </div>
                <div className="rounded-xl border border-[var(--glass-border)] bg-[#d6b28f]/10 p-3.5 space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold text-[#e7cba9]">
                    <Layers className="w-3.5 h-3.5" />
                    <span>Soil</span>
                  </div>
                  <p className="text-[#e0e7e1]/80 leading-relaxed">{lookupResult.soil}</p>
                </div>
                {lookupResult.fertilizer && (
                  <div className="rounded-xl border border-[var(--glass-border)] bg-[#52b788]/10 p-3.5 space-y-1">
                    <div className="flex items-center gap-1.5 font-semibold text-[#74e0ab]">
                      <Sprout className="w-3.5 h-3.5" />
                      <span>Fertilizer</span>
                    </div>
                    <p className="text-[#e0e7e1]/80 leading-relaxed">{lookupResult.fertilizer}</p>
                  </div>
                )}
                {lookupResult.temperaturePreference && (
                  <div className="rounded-xl border border-[var(--glass-border)] bg-[#fb923c]/10 p-3.5 space-y-1">
                    <div className="flex items-center gap-1.5 font-semibold text-[#fdba74]">
                      <Thermometer className="w-3.5 h-3.5" />
                      <span>Temperature</span>
                    </div>
                    <p className="text-[#e0e7e1]/80 leading-relaxed">
                      {lookupResult.temperaturePreference}
                    </p>
                  </div>
                )}
                {lookupResult.humidityPreference && (
                  <div className="rounded-xl border border-[var(--glass-border)] bg-white/[0.04] p-3.5 space-y-1">
                    <div className="flex items-center gap-1.5 font-semibold text-[#52b788]">
                      <Wind className="w-3.5 h-3.5" />
                      <span>Humidity</span>
                    </div>
                    <p className="text-[#e0e7e1]/80 leading-relaxed">
                      {lookupResult.humidityPreference}
                    </p>
                  </div>
                )}
              </div>

              {(lookupResult.commonProblems.length > 0 ||
                lookupResult.beginnerTips.length > 0) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-3 border-t border-[var(--glass-border)]">
                  {lookupResult.commonProblems.length > 0 && (
                    <div>
                      <h3 className="flex items-center gap-1.5 text-xs font-semibold text-[#fca5a5] mb-2">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>Common Care Problems</span>
                      </h3>
                      <ul className="space-y-1.5 text-xs text-[#e0e7e1]/75 list-disc pl-4 leading-relaxed">
                        {lookupResult.commonProblems.map((p, idx) => (
                          <li key={idx}>{p}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {lookupResult.beginnerTips.length > 0 && (
                    <div>
                      <h3 className="flex items-center gap-1.5 text-xs font-semibold text-[#52b788] mb-2">
                        <Sprout className="w-3.5 h-3.5" />
                        <span>Helpful Tips</span>
                      </h3>
                      <ul className="space-y-1.5 text-xs text-[#e0e7e1]/75 list-disc pl-4 leading-relaxed">
                        {lookupResult.beginnerTips.map((t, idx) => (
                          <li key={idx}>{t}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {lookupResult.sources.length > 0 && (
                <div className="pt-2 border-t border-[var(--glass-border)] flex flex-wrap items-center gap-2">
                  <span className="text-[11px] text-[#e0e7e1]/55">Sources:</span>
                  {lookupResult.sources.map((src) => (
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
              )}
            </div>
          )}
        </section>
      )}

      {/* Library Grid + Detailed Guide Reader */}
      {guides.length === 0 ? (
        <div className="fg-card p-12 text-center space-y-3">
          <Sprout className="w-9 h-9 text-[#52b788] mx-auto" />
          <p className="text-base font-bold text-[#e0e7e1]">No care guides saved</p>
          <p className="text-sm text-[#e0e7e1]/60">
            Search any plant above or add a plant care guide to build your personal library.
          </p>
          <button
            type="button"
            onClick={() => openModal()}
            className="fg-btn-primary px-4 py-2 text-xs font-bold"
          >
            + Add Care Guide
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-5 space-y-3">
            {filtered.length === 0 ? (
              <div className="fg-card p-8 text-center space-y-3">
                <p className="text-sm text-[#e0e7e1]/60">
                  No saved library guides match &ldquo;{search}&rdquo;.
                </p>
                {search.trim().length >= 2 && (
                  <button
                    type="button"
                    disabled={lookupLoading}
                    onClick={() => runDynamicLookup()}
                    className="fg-btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-bold"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Look Up &ldquo;{search.trim()}&rdquo; Live</span>
                  </button>
                )}
              </div>
            ) : (
              filtered.map((guide) => {
                const active = selectedGuide?.id === guide.id;
                return (
                  <button
                    key={guide.id}
                    type="button"
                    onClick={() => setSelectedId(guide.id)}
                    className={`w-full text-left rounded-2xl border p-3.5 flex items-center gap-4 transition-all duration-200 backdrop-blur-md shadow-[var(--fg-shadow)] ${
                      active
                        ? 'bg-[#52b788]/15 border-[#52b788]/60'
                        : 'bg-white/[0.03] border-[var(--glass-border)] hover:border-[#52b788]/40 hover:bg-white/[0.06]'
                    }`}
                  >
                    <div className="w-20 h-16 rounded-xl overflow-hidden border border-[var(--glass-border)] shrink-0">
                      <PlantImage src={guide.photoUrl} alt={guide.name} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h2 className="text-sm font-bold text-[#e0e7e1] truncate">
                        {guide.name}
                      </h2>
                      <p className="text-xs italic text-[#e0e7e1]/60 truncate">
                        {guide.scientificName}
                      </p>
                      <p className="text-xs font-mono text-[#e0e7e1]/75 mt-1 tabular-nums">
                        {guide.category} · Water ~every {guide.recommendedWateringDays}d
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {selectedGuide && (
            <article className="xl:col-span-7 fg-card overflow-hidden">
              <div className="grid grid-cols-1 md:grid-cols-12 border-b border-[var(--glass-border)]">
                <div className="md:col-span-5 aspect-[4/3] md:aspect-auto">
                  <PlantImage src={selectedGuide.photoUrl} alt={selectedGuide.name} />
                </div>
                <div className="md:col-span-7 p-6 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-mono uppercase tracking-wider font-semibold text-[#52b788]">
                        {selectedGuide.category}
                      </p>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openModal(selectedGuide)}
                          className="rounded-xl p-1.5 text-[#52b788] hover:bg-white/[0.08] hover:text-[#74e0ab]"
                          aria-label="Edit guide"
                          title="Edit guide"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteGuide(selectedGuide.id)}
                          className="rounded-xl p-1.5 text-[#e0e7e1]/55 hover:bg-[#ef4444]/15 hover:text-[#fca5a5]"
                          aria-label="Delete guide"
                          title="Delete guide"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <h2 className="text-xl font-bold text-[#e0e7e1] mt-0.5">
                      {selectedGuide.name}
                    </h2>
                    <p className="text-xs italic text-[#e0e7e1]/60">{selectedGuide.scientificName}</p>
                    <p className="mt-3 text-sm text-[#e0e7e1]/80 leading-relaxed">
                      {selectedGuide.description}
                    </p>
                  </div>
                  <div>
                    <button
                      type="button"
                      onClick={() =>
                        onAddPlantFromGuide({
                          name: selectedGuide.name,
                          scientificName: selectedGuide.scientificName,
                          category: selectedGuide.category,
                          photoUrl: selectedGuide.photoUrl,
                          wateringFrequencyDays: selectedGuide.recommendedWateringDays,
                          fertilizerFrequencyDays: selectedGuide.recommendedFertilizerDays,
                          sunlight: selectedGuide.sunlight,
                          soilType: selectedGuide.soil,
                          wateringGuidance: selectedGuide.wateringSummary,
                          fertilizerGuidance: selectedGuide.fertilizer,
                          temperaturePreference: selectedGuide.temperaturePreference,
                          humidityPreference: selectedGuide.humidityPreference,
                          careInstructions:
                            selectedGuide.careInstructions || selectedGuide.description,
                          commonProblems: selectedGuide.commonMistakes,
                          careTips: selectedGuide.beginnerTips,
                          careSources: selectedGuide.sources,
                          careStatus: selectedGuide.careStatus || 'verified',
                          notes: selectedGuide.beginnerTips[0] || '',
                        })
                      }
                      className="fg-btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-bold"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add {selectedGuide.name} to My Plants</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="p-6 space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="rounded-xl border border-[var(--glass-border)] bg-[#60a5fa]/10 p-4 space-y-1.5">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#93c5fd]">
                      <Droplets className="w-4 h-4" />
                      <span>Watering Recommendation</span>
                    </div>
                    <p className="text-xs text-[#e0e7e1]/80 leading-relaxed">
                      {selectedGuide.wateringSummary}
                    </p>
                  </div>

                  <div className="rounded-xl border border-[var(--glass-border)] bg-[#fbbf24]/10 p-4 space-y-1.5">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#fcd34d]">
                      <Sun className="w-4 h-4" />
                      <span>Sunlight Requirements</span>
                    </div>
                    <p className="text-xs text-[#e0e7e1]/80 leading-relaxed">
                      {selectedGuide.sunlight}
                    </p>
                  </div>

                  <div className="rounded-xl border border-[var(--glass-border)] bg-[#d6b28f]/10 p-4 space-y-1.5">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#e7cba9]">
                      <Layers className="w-4 h-4" />
                      <span>Soil Requirements</span>
                    </div>
                    <p className="text-xs text-[#e0e7e1]/80 leading-relaxed">
                      {selectedGuide.soil}
                    </p>
                  </div>

                  <div className="rounded-xl border border-[var(--glass-border)] bg-[#52b788]/10 p-4 space-y-1.5">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#74e0ab]">
                      <Sprout className="w-4 h-4" />
                      <span>Fertilizer Guidance</span>
                    </div>
                    <p className="text-xs text-[#e0e7e1]/80 leading-relaxed">
                      {selectedGuide.fertilizer}
                    </p>
                  </div>

                  {selectedGuide.temperaturePreference && (
                    <div className="rounded-xl border border-[var(--glass-border)] bg-[#fb923c]/10 p-4 space-y-1.5">
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#fdba74]">
                        <Thermometer className="w-4 h-4" />
                        <span>Temperature Preference</span>
                      </div>
                      <p className="text-xs text-[#e0e7e1]/80 leading-relaxed">
                        {selectedGuide.temperaturePreference}
                      </p>
                    </div>
                  )}

                  {selectedGuide.humidityPreference && (
                    <div className="rounded-xl border border-[var(--glass-border)] bg-white/[0.04] p-4 space-y-1.5">
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#52b788]">
                        <Wind className="w-4 h-4" />
                        <span>Humidity Preference</span>
                      </div>
                      <p className="text-xs text-[#e0e7e1]/80 leading-relaxed">
                        {selectedGuide.humidityPreference}
                      </p>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-[var(--glass-border)]">
                  <div>
                    <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#fca5a5] mb-2.5">
                      <AlertTriangle className="w-4 h-4" />
                      <span>Common Care Mistakes</span>
                    </h3>
                    {selectedGuide.commonMistakes.length === 0 ? (
                      <p className="text-xs text-[#e0e7e1]/55">No common mistakes listed.</p>
                    ) : (
                      <ul className="space-y-2 text-xs text-[#e0e7e1]/75 list-disc pl-4 leading-relaxed">
                        {selectedGuide.commonMistakes.map((mistake, i) => (
                          <li key={i}>{mistake}</li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div>
                    <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#52b788] mb-2.5">
                      <Sprout className="w-4 h-4" />
                      <span>Beginner-Friendly Tips</span>
                    </h3>
                    {selectedGuide.beginnerTips.length === 0 ? (
                      <p className="text-xs text-[#e0e7e1]/55">No tips listed.</p>
                    ) : (
                      <ul className="space-y-2 text-xs text-[#e0e7e1]/75 list-disc pl-4 leading-relaxed">
                        {selectedGuide.beginnerTips.map((tip, i) => (
                          <li key={i}>{tip}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            </article>
          )}
        </div>
      )}

      {/* Add / Edit Care Guide Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto fg-glass-modal fg-panel-enter">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--glass-border)] bg-[#111914]/92 backdrop-blur-md px-6 py-4">
              <h2 className="text-lg font-bold text-[#e0e7e1]">
                {editingGuide ? `Edit ${editingGuide.name} Guide` : 'Add Care Guide Entry'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl p-1.5 text-[#e0e7e1]/60 hover:bg-white/[0.08] hover:text-[#e0e7e1]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveGuide} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#e0e7e1]/85 mb-1">
                    Plant Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={gName}
                    onChange={(e) => setGName(e.target.value)}
                    className="fg-input w-full px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#e0e7e1]/85 mb-1">
                    Scientific Name
                  </label>
                  <input
                    type="text"
                    value={gSci}
                    onChange={(e) => setGSci(e.target.value)}
                    className="fg-input w-full px-3 py-2 text-sm italic"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#e0e7e1]/85 mb-1">
                    Category
                  </label>
                  <select
                    value={gCat}
                    onChange={(e) => setGCat(e.target.value as PlantCategory)}
                    className="fg-input w-full px-3 py-2 text-sm"
                  >
                    {PLANT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#e0e7e1]/85 mb-1">
                    Photo Preset
                  </label>
                  <select
                    value={gPhoto}
                    onChange={(e) => setGPhoto(e.target.value)}
                    className="fg-input w-full px-3 py-2 text-sm"
                  >
                    {BOTANICAL_PHOTO_PRESETS.map((p) => (
                      <option key={p.url} value={p.url}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#e0e7e1]/85 mb-1">
                    Recommended Watering (Days)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={gWaterDays}
                    onChange={(e) => setGWaterDays(Math.max(1, Number(e.target.value) || 7))}
                    className="fg-input w-full px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#e0e7e1]/85 mb-1">
                    Recommended Fertilizer (Days)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={gFertDays}
                    onChange={(e) => setGFertDays(Math.max(1, Number(e.target.value) || 30))}
                    className="fg-input w-full px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#e0e7e1]/85 mb-1">
                    Temperature Preference
                  </label>
                  <input
                    type="text"
                    value={gTemp}
                    onChange={(e) => setGTemp(e.target.value)}
                    placeholder="e.g., 18–27°C"
                    className="fg-input w-full px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#e0e7e1]/85 mb-1">
                    Humidity Preference
                  </label>
                  <input
                    type="text"
                    value={gHumidity}
                    onChange={(e) => setGHumidity(e.target.value)}
                    placeholder="e.g., 45–65%"
                    className="fg-input w-full px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#e0e7e1]/85 mb-1">
                  Description / Care Instructions
                </label>
                <textarea
                  rows={2}
                  value={gDesc}
                  onChange={(e) => setGDesc(e.target.value)}
                  className="fg-input w-full px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#e0e7e1]/85 mb-1">
                    Watering Recommendation
                  </label>
                  <textarea
                    rows={2}
                    value={gWaterSummary}
                    onChange={(e) => setGWaterSummary(e.target.value)}
                    className="fg-input w-full px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#e0e7e1]/85 mb-1">
                    Sunlight Requirements
                  </label>
                  <textarea
                    rows={2}
                    value={gSun}
                    onChange={(e) => setGSun(e.target.value)}
                    className="fg-input w-full px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#e0e7e1]/85 mb-1">
                    Soil Requirements
                  </label>
                  <textarea
                    rows={2}
                    value={gSoil}
                    onChange={(e) => setGSoil(e.target.value)}
                    className="fg-input w-full px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#e0e7e1]/85 mb-1">
                    Fertilizer Guidance
                  </label>
                  <textarea
                    rows={2}
                    value={gFert}
                    onChange={(e) => setGFert(e.target.value)}
                    className="fg-input w-full px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#e0e7e1]/85 mb-1">
                    Common Mistakes (1 per line)
                  </label>
                  <textarea
                    rows={3}
                    value={gMistakes}
                    onChange={(e) => setGMistakes(e.target.value)}
                    className="fg-input w-full px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#e0e7e1]/85 mb-1">
                    Beginner Tips (1 per line)
                  </label>
                  <textarea
                    rows={3}
                    value={gTips}
                    onChange={(e) => setGTips(e.target.value)}
                    className="fg-input w-full px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2 border-t border-[var(--glass-border)]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="fg-btn-secondary px-4 py-2 text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="fg-btn-primary px-5 py-2 text-sm font-bold"
                >
                  {saving ? 'Saving...' : editingGuide ? 'Save Changes' : 'Add Guide'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
