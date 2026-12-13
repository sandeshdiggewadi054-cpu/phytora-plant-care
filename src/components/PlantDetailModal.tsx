import React, { useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Droplets,
  Edit3,
  ExternalLink,
  Layers,
  Loader2,
  Sparkles,
  Sprout,
  Sun,
  Thermometer,
  Trash2,
  Wind,
  X,
} from 'lucide-react';
import type { CareTask, GrowthEntry, Plant } from '../types';
import {
  formatDateTime,
  formatReadableDate,
  getRelativeDueLabel,
  getReminderStatus,
} from '../utils/dates';
import { PlantImage } from './BrandLogo';
import { StatusLabel } from './StatusLabel';

interface PlantDetailModalProps {
  plant: Plant | null;
  tasks: CareTask[];
  growthEntries: GrowthEntry[];
  onClose: () => void;
  onWater: (plantId: string) => Promise<void>;
  onEdit: (plant: Plant) => void;
  onDelete: (plantId: string) => Promise<void>;
  onOpenGrowth: (plantId: string) => void;
  onAddCareTask: (plantId: string) => void;
  onRefreshPlantCare?: (plant: Plant) => Promise<void>;
}

export function PlantDetailModal({
  plant,
  tasks,
  growthEntries,
  onClose,
  onWater,
  onEdit,
  onDelete,
  onOpenGrowth,
  onAddCareTask,
  onRefreshPlantCare,
}: PlantDetailModalProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [careBusy, setCareBusy] = useState(false);
  const [careError, setCareError] = useState('');

  if (!plant) return null;

  const status = getReminderStatus(plant.nextWateringDate);
  const plantTasks = tasks.filter((t) => t.plantId === plant.id && !t.completed);
  const plantGrowth = growthEntries.filter((g) => g.plantId === plant.id);

  const hasSavedCareGuide = Boolean(
    plant.wateringGuidance ||
      plant.fertilizerGuidance ||
      plant.temperaturePreference ||
      plant.humidityPreference ||
      plant.careInstructions ||
      (plant.commonProblems && plant.commonProblems.length > 0) ||
      (plant.careTips && plant.careTips.length > 0)
  );

  const handleWater = async () => {
    setBusy(true);
    try {
      await onWater(plant.id);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    setBusy(true);
    try {
      await onDelete(plant.id);
      setConfirmDelete(false);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const handleFetchCare = async () => {
    if (!onRefreshPlantCare) return;
    setCareBusy(true);
    setCareError('');
    try {
      await onRefreshPlantCare(plant);
    } catch (err) {
      setCareError(err instanceof Error ? err.message : 'Unable to fetch botanical care info.');
    } finally {
      setCareBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="plant-detail-title"
    >
      <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto fg-glass-modal fg-panel-enter">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--glass-border)] bg-[#111914]/92 backdrop-blur-md px-6 py-4">
          <div className="min-w-0">
            <h2 id="plant-detail-title" className="text-xl font-bold text-[#e0e7e1] truncate">
              {plant.name}
            </h2>
            <p className="text-xs text-[#e0e7e1]/60 truncate">
              {plant.scientificName ? (
                <>
                  <span className="italic">{plant.scientificName}</span>
                  {' · '}
                </>
              ) : null}
              {plant.category}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(plant);
              }}
              className="inline-flex items-center gap-1.5 fg-btn-secondary px-3 py-1.5 text-xs font-medium"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#ef4444]/30 bg-[#ef4444]/10 px-3 py-1.5 text-xs font-medium text-[#fca5a5] hover:bg-[#ef4444]/20 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-1.5 text-[#e0e7e1]/60 hover:bg-white/[0.08] hover:text-[#e0e7e1] transition-colors"
              aria-label="Close details"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {confirmDelete && (
            <div className="rounded-xl border border-[#ef4444]/30 bg-[#ef4444]/15 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-[#fca5a5]">
                  Delete {plant.name}?
                </p>
                <p className="text-xs text-[#fca5a5]/85">
                  This removes the plant along with its reminders, care logs, and growth entries.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="fg-btn-secondary px-3 py-1.5 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleDelete}
                  className="rounded-xl bg-[#dc2626] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#b91c1c] transition-colors"
                >
                  {busy ? 'Deleting...' : 'Confirm Delete'}
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch">
            <div className="md:col-span-5 aspect-[4/3] md:aspect-auto md:min-h-[240px] rounded-2xl overflow-hidden border border-[var(--glass-border)]">
              <PlantImage src={plant.photoUrl} alt={plant.name} />
            </div>

            <div className="md:col-span-7 flex flex-col justify-between space-y-4">
              <div className="rounded-2xl bg-[#60a5fa]/10 border border-[var(--glass-border)] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono uppercase tracking-wider font-semibold text-[#93c5fd]">
                    Watering Schedule
                  </span>
                  <StatusLabel status={status} />
                </div>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <p className="text-lg font-bold text-[#e0e7e1] tabular-nums">
                      {formatReadableDate(plant.nextWateringDate)}
                    </p>
                    <p className="text-xs text-[#e0e7e1]/65 tabular-nums">
                      {getRelativeDueLabel(plant.nextWateringDate)} · Every {plant.wateringFrequencyDays} days
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleWater}
                    className="inline-flex items-center gap-1.5 fg-btn-primary px-4 py-2 text-xs font-bold whitespace-nowrap"
                  >
                    <Droplets className="w-3.5 h-3.5" />
                    <span>{busy ? 'Recording...' : 'Mark Watered'}</span>
                  </button>
                </div>
                <div className="pt-2 border-t border-[var(--glass-border)] text-xs text-[#e0e7e1]/60 tabular-nums">
                  Last watered: {formatDateTime(plant.lastWateredTimestamp || plant.lastWateredDate)}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-[var(--glass-border)] bg-[#fbbf24]/10 p-3">
                  <div className="flex items-center gap-1.5 text-[#fcd34d] font-medium mb-1">
                    <Sun className="w-3.5 h-3.5" />
                    <span>Sunlight</span>
                  </div>
                  <p className="font-semibold text-[#e0e7e1]">{plant.sunlight}</p>
                </div>
                <div className="rounded-xl border border-[var(--glass-border)] bg-[#d6b28f]/10 p-3">
                  <div className="flex items-center gap-1.5 text-[#e7cba9] font-medium mb-1">
                    <Layers className="w-3.5 h-3.5" />
                    <span>Soil Mix</span>
                  </div>
                  <p className="font-semibold text-[#e0e7e1]">{plant.soilType}</p>
                </div>
                <div className="rounded-xl border border-[var(--glass-border)] bg-[#52b788]/10 p-3">
                  <div className="flex items-center gap-1.5 text-[#74e0ab] font-medium mb-1">
                    <Sprout className="w-3.5 h-3.5" />
                    <span>Fertilizer Cadence</span>
                  </div>
                  <p className="font-semibold text-[#e0e7e1] tabular-nums">
                    Every {plant.fertilizerFrequencyDays} days
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--glass-border)] bg-[#a78bfa]/10 p-3">
                  <div className="flex items-center gap-1.5 text-[#c4b5fd] font-medium mb-1">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Date Added</span>
                  </div>
                  <p className="font-semibold text-[#e0e7e1] tabular-nums">
                    {formatReadableDate(plant.dateAdded)}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Saved Botanical Care Guide Section */}
          <section className="rounded-2xl border border-[var(--glass-border)] bg-white/[0.03] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#e0e7e1]">
                  Saved Plant Care Guide
                </h3>
                <p className="text-xs text-[#e0e7e1]/60">
                  {hasSavedCareGuide
                    ? 'Stored permanently with this plant. Click Edit to customize anytime.'
                    : 'No detailed care guide saved for this specimen yet.'}
                </p>
              </div>
              {onRefreshPlantCare && (
                <button
                  type="button"
                  disabled={careBusy}
                  onClick={handleFetchCare}
                  className="inline-flex items-center gap-1.5 fg-btn-secondary px-3 py-1.5 text-xs font-medium disabled:opacity-60"
                >
                  {careBusy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 text-[#52b788]" />
                  )}
                  <span>
                    {careBusy
                      ? 'Fetching...'
                      : hasSavedCareGuide
                        ? 'Refresh Care Info'
                        : 'Fetch Care Info'}
                  </span>
                </button>
              )}
            </div>

            {careError && (
              <div className="rounded-xl border border-[#fbbf24]/30 bg-[#fbbf24]/15 px-3.5 py-2 text-xs text-[#fcd34d]">
                {careError}
              </div>
            )}

            {hasSavedCareGuide && (
              <div className="space-y-4">
                {plant.careInstructions && (
                  <p className="text-xs sm:text-sm text-[#e0e7e1]/80 leading-relaxed">
                    {plant.careInstructions}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {plant.wateringGuidance && (
                    <div className="rounded-xl bg-white/[0.03] border border-[var(--glass-border)] p-3 space-y-1">
                      <div className="flex items-center gap-1.5 font-semibold text-[#93c5fd]">
                        <Droplets className="w-3.5 h-3.5" />
                        <span>Watering Guidance</span>
                      </div>
                      <p className="text-[#e0e7e1]/80 leading-relaxed">{plant.wateringGuidance}</p>
                    </div>
                  )}
                  {plant.fertilizerGuidance && (
                    <div className="rounded-xl bg-white/[0.03] border border-[var(--glass-border)] p-3 space-y-1">
                      <div className="flex items-center gap-1.5 font-semibold text-[#fcd34d]">
                        <Sprout className="w-3.5 h-3.5" />
                        <span>Fertilizer Guidance</span>
                      </div>
                      <p className="text-[#e0e7e1]/80 leading-relaxed">{plant.fertilizerGuidance}</p>
                    </div>
                  )}
                  {plant.temperaturePreference && (
                    <div className="rounded-xl bg-white/[0.03] border border-[var(--glass-border)] p-3 space-y-1">
                      <div className="flex items-center gap-1.5 font-semibold text-[#fdba74]">
                        <Thermometer className="w-3.5 h-3.5" />
                        <span>Temperature Preference</span>
                      </div>
                      <p className="text-[#e0e7e1]/80 leading-relaxed">
                        {plant.temperaturePreference}
                      </p>
                    </div>
                  )}
                  {plant.humidityPreference && (
                    <div className="rounded-xl bg-white/[0.03] border border-[var(--glass-border)] p-3 space-y-1">
                      <div className="flex items-center gap-1.5 font-semibold text-[#74e0ab]">
                        <Wind className="w-3.5 h-3.5" />
                        <span>Humidity Preference</span>
                      </div>
                      <p className="text-[#e0e7e1]/80 leading-relaxed">{plant.humidityPreference}</p>
                    </div>
                  )}
                </div>

                {((plant.commonProblems && plant.commonProblems.length > 0) ||
                  (plant.careTips && plant.careTips.length > 0)) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[var(--glass-border)]">
                    {plant.commonProblems && plant.commonProblems.length > 0 && (
                      <div>
                        <h4 className="flex items-center gap-1.5 text-xs font-semibold text-[#fca5a5] mb-1.5">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>Common Care Problems</span>
                        </h4>
                        <ul className="space-y-1 text-xs text-[#e0e7e1]/75 list-disc pl-4 leading-relaxed">
                          {plant.commonProblems.map((prob, idx) => (
                            <li key={idx}>{prob}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {plant.careTips && plant.careTips.length > 0 && (
                      <div>
                        <h4 className="flex items-center gap-1.5 text-xs font-semibold text-[#52b788] mb-1.5">
                          <Sprout className="w-3.5 h-3.5" />
                          <span>Helpful Care Tips</span>
                        </h4>
                        <ul className="space-y-1 text-xs text-[#e0e7e1]/75 list-disc pl-4 leading-relaxed">
                          {plant.careTips.map((tip, idx) => (
                            <li key={idx}>{tip}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

                {plant.careSources && plant.careSources.length > 0 && (
                  <div className="pt-2 border-t border-[var(--glass-border)] flex flex-wrap items-center gap-2">
                    <span className="text-[11px] text-[#e0e7e1]/55">Sources:</span>
                    {plant.careSources.map((src) => (
                      <a
                        key={src.uri}
                        href={src.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-xl border border-[var(--glass-border)] bg-white/[0.04] px-2.5 py-1 text-[11px] text-[#52b788] hover:bg-white/[0.08] hover:text-[#74e0ab] transition-colors"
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

          {plant.notes && (
            <div className="rounded-xl border border-[var(--glass-border)] bg-white/[0.03] p-4">
              <p className="text-xs font-semibold text-[#e0e7e1] mb-1">Personal Care Notes</p>
              <p className="text-sm text-[#e0e7e1]/75 leading-relaxed">{plant.notes}</p>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-[var(--glass-border)]">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#e0e7e1]">
                  Scheduled Care Tasks ({plantTasks.length})
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onAddCareTask(plant.id);
                  }}
                  className="text-xs font-semibold text-[#52b788] hover:text-[#74e0ab] hover:underline"
                >
                  + Add Task
                </button>
              </div>
              {plantTasks.length === 0 ? (
                <p className="text-xs text-[#e0e7e1]/55">No pending maintenance tasks for this plant.</p>
              ) : (
                <ul className="divide-y divide-[var(--glass-border)] border border-[var(--glass-border)] rounded-xl overflow-hidden bg-white/[0.02]">
                  {plantTasks.map((t) => (
                    <li key={t.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#e0e7e1] truncate">{t.type}</p>
                        <p className="text-xs text-[#e0e7e1]/60 truncate">{t.notes || 'Scheduled task'}</p>
                      </div>
                      <span className="text-xs font-mono tabular-nums text-[#e0e7e1]/75 shrink-0">
                        {formatReadableDate(t.dueDate)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#e0e7e1]">
                  Growth Timeline ({plantGrowth.length})
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenGrowth(plant.id);
                  }}
                  className="text-xs font-semibold text-[#52b788] hover:text-[#74e0ab] hover:underline"
                >
                  Open Tracker
                </button>
              </div>
              {plantGrowth.length === 0 ? (
                <p className="text-xs text-[#e0e7e1]/55">
                  No growth observations logged yet.
                </p>
              ) : (
                <ul className="divide-y divide-[var(--glass-border)] border border-[var(--glass-border)] rounded-xl overflow-hidden bg-white/[0.02]">
                  {plantGrowth.slice(0, 3).map((g) => (
                    <li key={g.id} className="px-3.5 py-2.5 flex items-center gap-3">
                      <div className="w-11 h-9 rounded-xl overflow-hidden border border-[var(--glass-border)] shrink-0">
                        <PlantImage src={g.photoUrl} alt={plant.name} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-[#e0e7e1] tabular-nums">
                          {formatReadableDate(g.date)}
                          {g.heightCm ? ` · ${g.heightCm} cm` : ''}
                        </p>
                        <p className="text-xs text-[#e0e7e1]/60 truncate">{g.notes}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
