import React, { useMemo, useState } from 'react';
import { Check, Droplets, SlidersHorizontal, Trash2 } from 'lucide-react';
import type { CareLog, Plant, ReminderStatus } from '../types';
import {
  diffDaysFromToday,
  formatDateTime,
  formatReadableDate,
  getRelativeDueLabel,
  getReminderStatus,
  toLocalDateString,
} from '../utils/dates';
import { PlantImage } from './BrandLogo';
import { StatusLabel } from './StatusLabel';

interface WateringViewProps {
  plants: Plant[];
  careLogs: CareLog[];
  onWaterPlant: (plantId: string) => Promise<void>;
  onUpdateFrequency: (plantId: string, days: number) => Promise<void>;
  onDeleteLog: (logId: string) => Promise<void>;
  onSelectPlant: (plant: Plant) => void;
}

export function WateringView({
  plants,
  careLogs,
  onWaterPlant,
  onUpdateFrequency,
  onDeleteLog,
  onSelectPlant,
}: WateringViewProps) {
  const today = toLocalDateString();
  const [filter, setFilter] = useState<'All' | 'Overdue' | 'Due Today' | 'Upcoming' | 'Completed'>('All');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingFreqId, setEditingFreqId] = useState<string | null>(null);
  const [freqValue, setFreqValue] = useState<number>(7);

  const grouped = useMemo(() => {
    const overdue: Plant[] = [];
    const dueToday: Plant[] = [];
    const upcoming: Plant[] = [];

    const sorted = [...plants].sort((a, b) =>
      a.nextWateringDate.localeCompare(b.nextWateringDate)
    );

    for (const p of sorted) {
      const diff = diffDaysFromToday(p.nextWateringDate, today);
      if (diff < 0) overdue.push(p);
      else if (diff === 0) dueToday.push(p);
      else upcoming.push(p);
    }

    const completedLogs = careLogs
      .filter((l) => l.type === 'Watering')
      .sort((a, b) => b.completedAt.localeCompare(a.completedAt));

    return { overdue, dueToday, upcoming, completedLogs };
  }, [plants, careLogs, today]);

  const handleWater = async (plantId: string) => {
    setBusyId(plantId);
    try {
      await onWaterPlant(plantId);
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveFreq = async (plantId: string) => {
    setBusyId(`freq-${plantId}`);
    try {
      await onUpdateFrequency(plantId, Math.max(1, freqValue));
      setEditingFreqId(null);
    } finally {
      setBusyId(null);
    }
  };

  const visiblePlants = useMemo(() => {
    if (filter === 'Overdue') return grouped.overdue;
    if (filter === 'Due Today') return grouped.dueToday;
    if (filter === 'Upcoming') return grouped.upcoming;
    return [...grouped.overdue, ...grouped.dueToday, ...grouped.upcoming];
  }, [filter, grouped]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-[#60a5fa]/15 border border-[#60a5fa]/25 text-[#93c5fd] flex items-center justify-center shrink-0">
            <Droplets className="w-5 h-5" />
          </span>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#e0e7e1]">
              Smart Watering Reminders
            </h1>
            <p className="text-sm text-[#e0e7e1]/60">
              Marking a plant watered logs the timestamp and automatically calculates the next watering date
            </p>
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(
          [
            { key: 'All', label: `All Active (${plants.length})` },
            { key: 'Overdue', label: `Overdue (${grouped.overdue.length})` },
            { key: 'Due Today', label: `Due Today (${grouped.dueToday.length})` },
            { key: 'Upcoming', label: `Upcoming (${grouped.upcoming.length})` },
            { key: 'Completed', label: `Completed History (${grouped.completedLogs.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`rounded-xl px-3.5 py-2 text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              filter === tab.key
                ? 'bg-[#52b788] text-[#0d120f] font-bold'
                : 'bg-white/[0.03] border border-[var(--glass-border)] text-[#e0e7e1]/70 font-medium hover:bg-white/[0.07] hover:text-[#e0e7e1]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filter === 'Completed' ? (
        <section className="fg-card overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--glass-border)] bg-white/[0.02] flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#e0e7e1]">
                Completed Watering Log
              </h2>
              <p className="text-xs text-[#e0e7e1]/55">
                Timestamped hydration records
              </p>
            </div>
            <span className="rounded-lg bg-[#a78bfa]/15 border border-[#a78bfa]/25 px-2.5 py-1 text-xs font-mono font-medium text-[#c4b5fd]">
              History
            </span>
          </div>
          {grouped.completedLogs.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#e0e7e1]/55">
              No watering actions recorded yet.
            </div>
          ) : (
            <ul className="divide-y divide-[var(--glass-border)]">
              {grouped.completedLogs.map((log) => {
                const plant = plants.find((p) => p.id === log.plantId);
                return (
                  <li
                    key={log.id}
                    className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/[0.03] transition-colors"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-11 h-9 rounded-xl overflow-hidden border border-[var(--glass-border)] shrink-0">
                        <PlantImage
                          src={plant?.photoUrl}
                          alt={plant?.name || 'Plant'}
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#e0e7e1] truncate">
                          {plant?.name || 'Removed Plant'}
                        </p>
                        <p className="text-xs text-[#e0e7e1]/55 truncate">{log.notes}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <StatusLabel status="Completed" />
                      <span className="text-xs font-mono tabular-nums text-[#e0e7e1]/60">
                        {formatDateTime(log.completedAt)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteLog(log.id)}
                        className="rounded-xl p-1.5 text-[#e0e7e1]/55 hover:bg-[#ef4444]/15 hover:text-[#fca5a5] transition-colors"
                        aria-label="Delete watering record"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ) : (
        <section className="fg-card overflow-hidden">
          {visiblePlants.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <div className="w-11 h-11 rounded-xl bg-[#52b788]/15 border border-[#52b788]/25 text-[#52b788] flex items-center justify-center mx-auto">
                <Check className="w-5 h-5" />
              </div>
              <p className="text-sm font-semibold text-[#e0e7e1]">
                No plants in &ldquo;{filter}&rdquo;
              </p>
              <p className="text-xs text-[#e0e7e1]/55">
                Select &ldquo;All Active&rdquo; to manage every watering schedule.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--glass-border)]">
              {visiblePlants.map((plant) => {
                const status: ReminderStatus = getReminderStatus(
                  plant.nextWateringDate,
                  false,
                  today
                );
                const isEditing = editingFreqId === plant.id;

                return (
                  <div
                    key={plant.id}
                    className="p-4 sm:px-5 sm:py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-white/[0.03] transition-colors"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <button
                        type="button"
                        onClick={() => onSelectPlant(plant)}
                        className="w-14 h-12 rounded-xl overflow-hidden border border-[var(--glass-border)] shrink-0"
                      >
                        <PlantImage src={plant.photoUrl} alt={plant.name} />
                      </button>
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => onSelectPlant(plant)}
                            className="text-sm font-bold text-[#e0e7e1] hover:text-[#52b788] transition-colors"
                          >
                            {plant.name}
                          </button>
                          <StatusLabel status={status} />
                        </div>
                        <p className="text-xs font-mono text-[#e0e7e1]/60 tabular-nums">
                          Next: {formatReadableDate(plant.nextWateringDate)} ({getRelativeDueLabel(plant.nextWateringDate, today)}) · Last watered {formatDateTime(plant.lastWateredTimestamp || plant.lastWateredDate)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 shrink-0">
                      {isEditing ? (
                        <div className="flex items-center gap-1.5 rounded-xl border border-[var(--glass-border-strong)] bg-white/[0.04] px-2.5 py-1">
                          <span className="text-xs text-[#e0e7e1]/80">Every</span>
                          <input
                            type="number"
                            min={1}
                            max={90}
                            value={freqValue}
                            onChange={(e) => setFreqValue(Math.max(1, Number(e.target.value) || 1))}
                            className="w-14 fg-input px-2 py-0.5 text-xs tabular-nums"
                          />
                          <span className="text-xs text-[#e0e7e1]/80">days</span>
                          <button
                            type="button"
                            disabled={busyId === `freq-${plant.id}`}
                            onClick={() => handleSaveFreq(plant.id)}
                            className="ml-1 fg-btn-primary px-2.5 py-1 text-xs font-bold"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingFreqId(null)}
                            className="rounded-xl px-2 py-1 text-xs text-[#e0e7e1]/60 hover:text-[#e0e7e1]"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingFreqId(plant.id);
                            setFreqValue(plant.wateringFrequencyDays);
                          }}
                          className="inline-flex items-center gap-1.5 fg-btn-secondary px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5 text-[#52b788]" />
                          <span className="tabular-nums">Every {plant.wateringFrequencyDays} days</span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={busyId === plant.id}
                        onClick={() => handleWater(plant.id)}
                        className="inline-flex items-center gap-1.5 fg-btn-primary px-4 py-2 text-xs font-bold whitespace-nowrap cursor-pointer"
                      >
                        <Droplets className="w-3.5 h-3.5" />
                        <span>{busyId === plant.id ? 'Recording...' : 'Mark Watered'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
