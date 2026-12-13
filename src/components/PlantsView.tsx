import React, { useMemo, useState } from 'react';
import { Droplets, Edit3, Plus, Search, Sprout, Trash2 } from 'lucide-react';
import { PLANT_CATEGORIES, type Plant, type PlantCategory } from '../types';
import {
  formatShortDate,
  getRelativeDueLabel,
  getReminderStatus,
  toLocalDateString,
} from '../utils/dates';
import { PlantImage } from './BrandLogo';
import { StatusLabel } from './StatusLabel';

interface PlantsViewProps {
  plants: Plant[];
  onAddPlant: () => void;
  onEditPlant: (plant: Plant) => void;
  onDeletePlant: (plantId: string) => Promise<void>;
  onClearAll: () => Promise<void>;
  onSelectPlant: (plant: Plant) => void;
  onWaterPlant: (plantId: string) => Promise<void>;
}

export function PlantsView({
  plants,
  onAddPlant,
  onEditPlant,
  onDeletePlant,
  onClearAll,
  onSelectPlant,
  onWaterPlant,
}: PlantsViewProps) {
  const today = toLocalDateString();
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'All' | PlantCategory>('All');
  const [wateringId, setWateringId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Plant | null>(null);
  const [clearAllConfirm, setClearAllConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const filteredPlants = useMemo(() => {
    const q = search.trim().toLowerCase();
    return plants.filter((plant) => {
      const matchesCategory =
        selectedCategory === 'All' || plant.category === selectedCategory;
      const matchesQuery =
        !q ||
        plant.name.toLowerCase().includes(q) ||
        plant.scientificName.toLowerCase().includes(q) ||
        plant.category.toLowerCase().includes(q);
      return matchesCategory && matchesQuery;
    });
  }, [plants, search, selectedCategory]);

  const handleWater = async (e: React.MouseEvent, plantId: string) => {
    e.stopPropagation();
    setWateringId(plantId);
    try {
      await onWaterPlant(plantId);
    } finally {
      setWateringId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDeletePlant(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const confirmClearAll = async () => {
    setDeleting(true);
    try {
      await onClearAll();
      setClearAllConfirm(false);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#e0e7e1]">My Plants</h1>
          <p className="text-sm text-[#e0e7e1]/60">
            {plants.length} {plants.length === 1 ? 'plant' : 'plants'} tracked with individual watering &amp; care profiles
          </p>
        </div>
        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          {plants.length > 0 && (
            <button
              type="button"
              onClick={() => setClearAllConfirm(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#ef4444]/30 bg-[#ef4444]/10 px-3.5 py-2.5 text-xs font-medium text-[#fca5a5] hover:bg-[#ef4444]/20 transition-colors whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear All</span>
            </button>
          )}
          <button
            type="button"
            onClick={onAddPlant}
            className="inline-flex items-center gap-2 fg-btn-primary px-4 py-2.5 text-sm font-bold whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Plant</span>
          </button>
        </div>
      </div>

      {/* Search & Category Filter */}
      <div className="fg-card p-4 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#e0e7e1]/50 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search plants by common or scientific name..."
            className="w-full fg-input pl-10 pr-4 py-2.5 text-sm"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedCategory('All')}
            className={`rounded-xl px-3 py-1.5 text-xs transition-colors whitespace-nowrap shrink-0 ${
              selectedCategory === 'All'
                ? 'bg-[#52b788] text-[#0d120f] font-bold'
                : 'bg-white/[0.03] border border-[var(--glass-border)] text-[#e0e7e1]/70 font-medium hover:bg-white/[0.07] hover:text-[#e0e7e1]'
            }`}
          >
            All ({plants.length})
          </button>
          {PLANT_CATEGORIES.map((cat) => {
            const count = plants.filter((p) => p.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-xl px-3 py-1.5 text-xs transition-colors whitespace-nowrap shrink-0 ${
                  selectedCategory === cat
                    ? 'bg-[#52b788] text-[#0d120f] font-bold'
                    : 'bg-white/[0.03] border border-[var(--glass-border)] text-[#e0e7e1]/70 font-medium hover:bg-white/[0.07] hover:text-[#e0e7e1]'
                }`}
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Clear All Confirmation Modal */}
      {clearAllConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md fg-glass-modal p-6 space-y-4 fg-panel-enter">
            <h2 className="text-lg font-bold text-[#e0e7e1]">
              Clear all plant records?
            </h2>
            <p className="text-sm text-[#e0e7e1]/75">
              This removes all plants, watering schedules, care tasks, activity logs, and growth entries so you can start completely fresh. Care guide references remain intact.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setClearAllConfirm(false)}
                className="fg-btn-secondary px-4 py-2 text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={confirmClearAll}
                className="rounded-xl bg-[#dc2626] px-4 py-2 text-sm font-semibold text-white hover:bg-[#b91c1c] transition-colors"
              >
                {deleting ? 'Clearing...' : 'Clear All Records'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Single Plant Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md fg-glass-modal p-6 space-y-4 fg-panel-enter">
            <h2 className="text-lg font-bold text-[#e0e7e1]">
              Delete {deleteTarget.name}?
            </h2>
            <p className="text-sm text-[#e0e7e1]/75">
              This will permanently remove {deleteTarget.name} along with its watering reminders, care tasks, and growth logs.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="fg-btn-secondary px-4 py-2 text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={confirmDelete}
                className="rounded-xl bg-[#dc2626] px-4 py-2 text-sm font-semibold text-white hover:bg-[#b91c1c] transition-colors"
              >
                {deleting ? 'Deleting...' : 'Delete Plant'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Grid of Plant Cards */}
      {filteredPlants.length === 0 ? (
        <div className="fg-card p-12 text-center space-y-3">
          <div className="w-12 h-12 rounded-xl bg-[#52b788]/15 border border-[#52b788]/25 text-[#52b788] flex items-center justify-center mx-auto">
            <Sprout className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-[#e0e7e1]">
            {plants.length === 0 ? 'No plants saved yet' : 'No matching plants found'}
          </h3>
          <p className="text-sm text-[#e0e7e1]/60 max-w-md mx-auto">
            {plants.length === 0
              ? 'Start building your botanical collection by adding your first plant.'
              : 'Try adjusting your search query or selecting a different plant category.'}
          </p>
          <button
            type="button"
            onClick={
              plants.length === 0
                ? onAddPlant
                : () => {
                    setSearch('');
                    setSelectedCategory('All');
                  }
            }
            className="fg-btn-primary px-4 py-2 text-sm font-bold"
          >
            {plants.length === 0 ? 'Add First Plant' : 'Reset Filters'}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredPlants.map((plant) => {
            const status = getReminderStatus(plant.nextWateringDate, false, today);
            return (
              <article
                key={plant.id}
                onClick={() => onSelectPlant(plant)}
                className="group cursor-pointer fg-card overflow-hidden hover:border-[#52b788]/50 hover:shadow-[var(--fg-shadow-hover)] hover:-translate-y-0.5 flex flex-col justify-between"
              >
                <div>
                  <div className="aspect-[4/3] overflow-hidden border-b border-[var(--glass-border)]">
                    <PlantImage
                      src={plant.photoUrl}
                      alt={plant.name}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  </div>

                  <div className="p-5 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="text-base font-bold text-[#e0e7e1] truncate">
                          {plant.name}
                        </h2>
                        <p className="text-xs text-[#e0e7e1]/60 truncate">
                          {plant.scientificName ? (
                            <span className="italic">{plant.scientificName}</span>
                          ) : (
                            plant.category
                          )}
                        </p>
                      </div>
                      <StatusLabel status={status} />
                    </div>

                    <div className="text-xs text-[#e0e7e1]/70 flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span>{plant.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">Every {plant.wateringFrequencyDays}d</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{plant.sunlight}</span>
                    </div>

                    <div className="pt-2 border-t border-[var(--glass-border)] flex items-center justify-between text-xs">
                      <span className="text-[#e0e7e1]/55">Next watering</span>
                      <span className="font-mono font-semibold text-[#e0e7e1] tabular-nums">
                        {formatShortDate(plant.nextWateringDate)} ({getRelativeDueLabel(plant.nextWateringDate, today)})
                      </span>
                    </div>
                  </div>
                </div>

                <div className="px-5 py-3 bg-white/[0.02] border-t border-[var(--glass-border)] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={wateringId === plant.id}
                    onClick={(e) => handleWater(e, plant.id)}
                    className="inline-flex items-center gap-1.5 fg-btn-primary px-3 py-1.5 text-xs font-bold whitespace-nowrap"
                  >
                    <Droplets className="w-3.5 h-3.5" />
                    <span>{wateringId === plant.id ? 'Watering...' : 'Water Now'}</span>
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEditPlant(plant);
                      }}
                      className="rounded-xl p-1.5 text-[#52b788] hover:bg-white/[0.08] hover:text-[#74e0ab] transition-colors"
                      aria-label={`Edit ${plant.name}`}
                      title="Edit plant"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteTarget(plant);
                      }}
                      className="rounded-xl p-1.5 text-[#e0e7e1]/55 hover:bg-[#ef4444]/15 hover:text-[#fca5a5] transition-colors"
                      aria-label={`Delete ${plant.name}`}
                      title="Delete plant"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
