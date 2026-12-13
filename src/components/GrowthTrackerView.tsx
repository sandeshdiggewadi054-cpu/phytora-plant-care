import React, { useEffect, useMemo, useState } from 'react';
import { Columns, Edit3, LineChart, Plus, Trash2, Upload } from 'lucide-react';
import type { GrowthEntry, Plant } from '../types';
import { formatReadableDate, formatShortDate, toLocalDateString } from '../utils/dates';
import { compressImageFile } from '../utils/imageUpload';
import { PlantImage } from './BrandLogo';

interface GrowthTrackerViewProps {
  plants: Plant[];
  growthEntries: GrowthEntry[];
  initialPlantId?: string | null;
  onAddEntry: (payload: {
    plantId: string;
    photoUrl: string;
    date: string;
    heightCm?: number;
    notes: string;
  }) => Promise<void>;
  onUpdateEntry: (
    entryId: string,
    payload: {
      photoUrl?: string;
      date?: string;
      heightCm?: number | null;
      notes?: string;
    }
  ) => Promise<void>;
  onDeleteEntry: (entryId: string) => Promise<void>;
}

export function GrowthTrackerView({
  plants,
  growthEntries,
  initialPlantId,
  onAddEntry,
  onUpdateEntry,
  onDeleteEntry,
}: GrowthTrackerViewProps) {
  const [selectedPlantId, setSelectedPlantId] = useState<string>(
    initialPlantId || plants[0]?.id || ''
  );
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [date, setDate] = useState(toLocalDateString());
  const [heightCm, setHeightCm] = useState('');
  const [notes, setNotes] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Comparison state
  const [compareOpen, setCompareOpen] = useState(true);
  const [beforeId, setBeforeId] = useState<string>('');
  const [afterId, setAfterId] = useState<string>('');
  const [sliderPct, setSliderPct] = useState(50);

  useEffect(() => {
    if (initialPlantId) {
      setSelectedPlantId(initialPlantId);
    }
  }, [initialPlantId]);

  const activePlant = plants.find((p) => p.id === selectedPlantId) || plants[0];

  useEffect(() => {
    if (activePlant && !photoUrl && !editingEntryId) {
      setPhotoUrl(activePlant.photoUrl);
    }
  }, [activePlant, photoUrl, editingEntryId]);

  const plantTimeline = useMemo(() => {
    if (!activePlant) return [];
    return growthEntries
      .filter((g) => g.plantId === activePlant.id)
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [growthEntries, activePlant]);

  const heightSeries = useMemo(() => {
    return plantTimeline.filter(
      (g): g is GrowthEntry & { heightCm: number } =>
        typeof g.heightCm === 'number' && !Number.isNaN(g.heightCm)
    );
  }, [plantTimeline]);

  useEffect(() => {
    if (plantTimeline.length >= 2) {
      setBeforeId(plantTimeline[0].id);
      setAfterId(plantTimeline[plantTimeline.length - 1].id);
    } else if (plantTimeline.length === 1) {
      setBeforeId(plantTimeline[0].id);
      setAfterId(plantTimeline[0].id);
    } else {
      setBeforeId('');
      setAfterId('');
    }
  }, [plantTimeline]);

  const handleUploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      setPhotoUrl(compressed);
      setError('');
    } catch {
      setError('Could not process that photo. Please try a standard JPEG or PNG.');
    }
  };

  const resetForm = () => {
    setEditingEntryId(null);
    setDate(toLocalDateString());
    setHeightCm('');
    setNotes('');
    setPhotoUrl(activePlant?.photoUrl || '');
    setError('');
  };

  const startEdit = (entry: GrowthEntry) => {
    setEditingEntryId(entry.id);
    setDate(entry.date);
    setHeightCm(entry.heightCm !== undefined ? String(entry.heightCm) : '');
    setNotes(entry.notes);
    setPhotoUrl(entry.photoUrl);
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePlant) return;
    const finalPhoto = photoUrl || activePlant.photoUrl;
    if (!notes.trim()) {
      setError('Please add an observation note about plant development.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const parsedHeight = heightCm.trim() ? Number(heightCm) : undefined;
      if (editingEntryId) {
        await onUpdateEntry(editingEntryId, {
          photoUrl: finalPhoto,
          date,
          heightCm: parsedHeight ?? null,
          notes: notes.trim(),
        });
      } else {
        await onAddEntry({
          plantId: activePlant.id,
          photoUrl: finalPhoto,
          date,
          heightCm: parsedHeight,
          notes: notes.trim(),
        });
      }
      resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save observation.');
    } finally {
      setSaving(false);
    }
  };

  const beforeEntry = plantTimeline.find((g) => g.id === beforeId);
  const afterEntry = plantTimeline.find((g) => g.id === afterId);

  // SVG chart coordinates computed strictly from real saved heightSeries
  const chartPoints = useMemo(() => {
    if (heightSeries.length < 2) return null;
    const width = 560;
    const height = 160;
    const padX = 36;
    const padY = 20;
    const minH = Math.min(...heightSeries.map((p) => p.heightCm));
    const maxH = Math.max(...heightSeries.map((p) => p.heightCm));
    const span = Math.max(1, maxH - minH);

    const pts = heightSeries.map((item, idx) => {
      const x =
        padX +
        (idx / Math.max(1, heightSeries.length - 1)) * (width - padX * 2);
      const y =
        height -
        padY -
        ((item.heightCm - minH) / span) * (height - padY * 2);
      return { x, y, item };
    });

    const polyline = pts.map((p) => `${p.x},${p.y}`).join(' ');
    const areaPath = `M ${pts[0].x},${height - padY} ${pts
      .map((p) => `L ${p.x},${p.y}`)
      .join(' ')} L ${pts[pts.length - 1].x},${height - padY} Z`;

    return { width, height, padY, minH, maxH, pts, polyline, areaPath };
  }, [heightSeries]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#e0e7e1]">
            Plant Growth Tracker
          </h1>
          <p className="text-sm text-[#e0e7e1]/60">
            Log real height measurements and photo observations, edit or delete entries, and plot growth from saved records
          </p>
        </div>
      </div>

      {/* Plant Selector Bar */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {plants.map((plant) => (
          <button
            key={plant.id}
            type="button"
            onClick={() => {
              setSelectedPlantId(plant.id);
              setEditingEntryId(null);
              setPhotoUrl(plant.photoUrl);
            }}
            className={`rounded-xl px-3.5 py-2 text-xs transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 ${
              activePlant?.id === plant.id
                ? 'bg-[#52b788] text-[#0d120f] font-bold'
                : 'bg-white/[0.03] border border-[var(--glass-border)] text-[#e0e7e1]/70 font-medium hover:bg-white/[0.07] hover:text-[#e0e7e1]'
            }`}
          >
            <span>{plant.name}</span>
          </button>
        ))}
      </div>

      {!activePlant ? (
        <div className="fg-card p-10 text-center text-sm text-[#e0e7e1]/60">
          Add a plant first to begin tracking its growth timeline.
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left: Add / Edit Observation Form */}
          <form
            onSubmit={handleSubmit}
            className="xl:col-span-4 fg-card p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-[#e0e7e1]">
                  {editingEntryId ? 'Edit Growth Observation' : 'Add Growth Observation'}
                </h2>
                <p className="text-xs text-[#e0e7e1]/60">
                  Recording for {activePlant.name}
                </p>
              </div>
              {editingEntryId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs font-semibold text-[#52b788] hover:text-[#74e0ab]"
                >
                  Cancel
                </button>
              )}
            </div>

            {error && (
              <div className="rounded-xl border border-[#ef4444]/30 bg-[#ef4444]/15 px-3 py-2 text-xs text-[#fca5a5]">
                {error}
              </div>
            )}

            <div className="aspect-[4/3] rounded-2xl overflow-hidden border border-[var(--glass-border)] relative">
              <PlantImage
                src={photoUrl || activePlant.photoUrl}
                alt={`${activePlant.name} growth preview`}
              />
            </div>

            <label className="fg-btn-secondary w-full inline-flex items-center justify-center gap-2 cursor-pointer px-3 py-2 text-xs font-medium">
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Photo</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleUploadPhoto}
                className="sr-only"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#e0e7e1]/85 mb-1">
                  Observation Date
                </label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="fg-input w-full px-3 py-2 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#e0e7e1]/85 mb-1">
                  Height (cm, optional)
                </label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  step="0.5"
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  placeholder="e.g. 28"
                  className="fg-input w-full px-3 py-2 text-xs tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#e0e7e1]/85 mb-1">
                Development Notes
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="New leaf shoots, flower buds, stem thickness, root progress..."
                className="fg-input w-full px-3 py-2 text-xs"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="fg-btn-primary w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold"
            >
              <Plus className="w-4 h-4" />
              <span>
                {saving
                  ? 'Saving...'
                  : editingEntryId
                    ? 'Update Observation'
                    : 'Save Growth Observation'}
              </span>
            </button>
          </form>

          {/* Right: Real Height Chart + Photo Comparison + Timeline */}
          <div className="xl:col-span-8 space-y-6">
            {/* Real Growth Height Progression Chart */}
            <section className="fg-card p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-[#e0e7e1]">
                    Height Progression Chart
                  </h2>
                  <p className="text-xs text-[#e0e7e1]/55">
                    Plotted strictly from saved height measurements for {activePlant.name}
                  </p>
                </div>
                <span className="rounded-lg bg-[#52b788]/15 border border-[#52b788]/25 px-2.5 py-1 text-xs font-mono font-medium tabular-nums text-[#74e0ab]">
                  {heightSeries.length} measurement{heightSeries.length === 1 ? '' : 's'}
                </span>
              </div>

              {!chartPoints ? (
                <div className="rounded-2xl border border-dashed border-[var(--glass-border-strong)] bg-white/[0.02] py-8 px-4 text-center space-y-1.5">
                  <LineChart className="w-7 h-7 text-[#52b788] mx-auto" />
                  <p className="text-sm font-semibold text-[#e0e7e1]">
                    Not enough measurements to plot a graph
                  </p>
                  <p className="text-xs text-[#e0e7e1]/55">
                    Log at least two observations with height (cm) for {activePlant.name} to view real growth progression.
                  </p>
                </div>
              ) : (
                <div className="w-full overflow-x-auto">
                  <svg
                    viewBox={`0 0 ${chartPoints.width} ${chartPoints.height + 24}`}
                    className="w-full min-w-[360px] h-48"
                    role="img"
                    aria-label={`Height progression for ${activePlant.name}`}
                  >
                    <defs>
                      <linearGradient id="growthGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#52b788" stopOpacity="0.35" />
                        <stop offset="100%" stopColor="#52b788" stopOpacity="0.03" />
                      </linearGradient>
                    </defs>
                    <path d={chartPoints.areaPath} fill="url(#growthGrad)" />
                    <polyline
                      fill="none"
                      stroke="#52b788"
                      strokeWidth="2.5"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      points={chartPoints.polyline}
                    />
                    {chartPoints.pts.map(({ x, y, item }) => (
                      <g key={item.id}>
                        <circle
                          cx={x}
                          cy={y}
                          r="4.5"
                          fill="#0d120f"
                          stroke="#52b788"
                          strokeWidth="2.2"
                        />
                        <text
                          x={x}
                          y={y - 10}
                          textAnchor="middle"
                          fontSize="10"
                          fill="#e0e7e1"
                          fontWeight="600"
                        >
                          {item.heightCm} cm
                        </text>
                        <text
                          x={x}
                          y={chartPoints.height + 12}
                          textAnchor="middle"
                          fontSize="10"
                          fill="rgba(224,231,225,0.60)"
                        >
                          {formatShortDate(item.date)}
                        </text>
                      </g>
                    ))}
                  </svg>
                </div>
              )}
            </section>

            {/* Compare Earlier vs Recent Photos */}
            <section className="fg-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-[#e0e7e1]">
                    Photo Comparison
                  </h2>
                  <p className="text-xs text-[#e0e7e1]/55">
                    Compare previous and recent photographs of {activePlant.name}
                  </p>
                </div>
                {plantTimeline.length >= 2 && (
                  <button
                    type="button"
                    onClick={() => setCompareOpen((v) => !v)}
                    className="fg-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium"
                  >
                    <Columns className="w-3.5 h-3.5" />
                    <span>{compareOpen ? 'Hide Comparison' : 'Show Comparison'}</span>
                  </button>
                )}
              </div>

              {plantTimeline.length < 2 ? (
                <p className="text-xs text-[#e0e7e1]/55 py-4">
                  Log at least two photo observations for {activePlant.name} to compare growth side-by-side.
                </p>
              ) : (
                compareOpen &&
                beforeEntry &&
                afterEntry && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-[#e0e7e1]/65 mb-1">
                          Earlier Snapshot
                        </label>
                        <select
                          value={beforeId}
                          onChange={(e) => setBeforeId(e.target.value)}
                          className="fg-input w-full px-3 py-1.5 text-xs"
                        >
                          {plantTimeline.map((item) => (
                            <option key={item.id} value={item.id}>
                              {formatReadableDate(item.date)}
                              {item.heightCm ? ` (${item.heightCm} cm)` : ''}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[#e0e7e1]/65 mb-1">
                          Recent Snapshot
                        </label>
                        <select
                          value={afterId}
                          onChange={(e) => setAfterId(e.target.value)}
                          className="fg-input w-full px-3 py-1.5 text-xs"
                        >
                          {plantTimeline.map((item) => (
                            <option key={item.id} value={item.id}>
                              {formatReadableDate(item.date)}
                              {item.heightCm ? ` (${item.heightCm} cm)` : ''}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="rounded-2xl border border-[var(--glass-border)] overflow-hidden">
                        <div className="aspect-[4/3]">
                          <PlantImage src={beforeEntry.photoUrl} alt="Earlier growth" />
                        </div>
                        <div className="p-3 bg-white/[0.03] border-t border-[var(--glass-border)]">
                          <p className="text-xs font-mono font-semibold text-[#e0e7e1] tabular-nums">
                            Earlier · {formatReadableDate(beforeEntry.date)}
                            {beforeEntry.heightCm ? ` · ${beforeEntry.heightCm} cm` : ''}
                          </p>
                          <p className="text-xs text-[#e0e7e1]/60 mt-0.5">{beforeEntry.notes}</p>
                        </div>
                      </div>

                      <div className="rounded-2xl border border-[var(--glass-border)] overflow-hidden">
                        <div className="aspect-[4/3]">
                          <PlantImage src={afterEntry.photoUrl} alt="Recent growth" />
                        </div>
                        <div className="p-3 bg-white/[0.03] border-t border-[var(--glass-border)]">
                          <p className="text-xs font-mono font-semibold text-[#e0e7e1] tabular-nums">
                            Recent · {formatReadableDate(afterEntry.date)}
                            {afterEntry.heightCm ? ` · ${afterEntry.heightCm} cm` : ''}
                          </p>
                          <p className="text-xs text-[#e0e7e1]/60 mt-0.5">{afterEntry.notes}</p>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2 pt-2">
                      <div className="flex items-center justify-between text-xs text-[#e0e7e1]/60">
                        <span>Interactive Overlay Slider</span>
                        <span className="font-mono tabular-nums text-[#52b788]">{sliderPct}% Recent</span>
                      </div>
                      <div className="relative aspect-[16/9] rounded-2xl overflow-hidden border border-[var(--glass-border)]">
                        <PlantImage src={beforeEntry.photoUrl} alt="Before slider" />
                        <div
                          className="absolute inset-0 overflow-hidden"
                          style={{ clipPath: `inset(0 0 0 ${100 - sliderPct}%)` }}
                        >
                          <PlantImage src={afterEntry.photoUrl} alt="After slider" />
                        </div>
                        <div
                          className="absolute top-0 bottom-0 w-0.5 bg-[#52b788] shadow"
                          style={{ left: `${100 - sliderPct}%` }}
                        />
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={sliderPct}
                        onChange={(e) => setSliderPct(Number(e.target.value))}
                        aria-label="Compare earlier and recent photo"
                        className="w-full accent-[#52b788]"
                      />
                    </div>
                  </div>
                )
              )}
            </section>

            {/* Chronological Photo Timeline */}
            <section className="fg-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#e0e7e1]">
                  Growth History Timeline ({plantTimeline.length})
                </h2>
              </div>

              {plantTimeline.length === 0 ? (
                <p className="text-sm text-[#e0e7e1]/55 py-6 text-center">
                  No observations logged for {activePlant.name} yet. Log your first photo or measurement on the left.
                </p>
              ) : (
                <ol className="space-y-4">
                  {[...plantTimeline].reverse().map((entry) => (
                    <li
                      key={entry.id}
                      className="flex flex-col sm:flex-row gap-4 p-4 rounded-2xl border border-[var(--glass-border)] bg-white/[0.02]"
                    >
                      <div className="w-full sm:w-40 aspect-[4/3] rounded-xl overflow-hidden border border-[var(--glass-border)] shrink-0">
                        <PlantImage src={entry.photoUrl} alt={`${activePlant.name} on ${entry.date}`} />
                      </div>
                      <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-bold text-[#e0e7e1] tabular-nums">
                              {formatReadableDate(entry.date)}
                              {entry.heightCm !== undefined && (
                                <span className="ml-2 text-xs font-mono font-medium text-[#52b788]">
                                  · {entry.heightCm} cm height
                                </span>
                              )}
                            </p>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => startEdit(entry)}
                                className="rounded-xl p-1.5 text-[#52b788] hover:bg-white/[0.08] hover:text-[#74e0ab]"
                                aria-label="Edit observation"
                                title="Edit observation"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteEntry(entry.id)}
                                className="rounded-xl p-1.5 text-[#e0e7e1]/55 hover:bg-[#ef4444]/15 hover:text-[#fca5a5]"
                                aria-label="Delete observation"
                                title="Delete observation"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          <p className="mt-1.5 text-sm text-[#e0e7e1]/75 leading-relaxed">
                            {entry.notes}
                          </p>
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
