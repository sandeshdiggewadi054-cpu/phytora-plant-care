import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  Droplets,
  Edit2,
  Plus,
  Sprout,
  Trash2,
} from 'lucide-react';
import {
  CARE_TASK_TYPES,
  type CareLog,
  type CareTaskType,
  type DatabaseState,
  type Plant,
} from '../types';
import {
  addDaysToDateString,
  diffDaysFromToday,
  formatShortDate,
  getRelativeDueLabel,
  getReminderStatus,
  toLocalDateString,
} from '../utils/dates';
import { PlantImage } from './BrandLogo';
import { StatusLabel } from './StatusLabel';

interface DashboardViewProps {
  state: DatabaseState;
  onQuickAddPlant: () => void;
  onWaterPlant: (plantId: string) => Promise<void>;
  onCompleteTask: (taskId: string) => Promise<void>;
  onCreateLog: (payload: {
    plantId: string;
    type: CareTaskType;
    completedDate: string;
    notes: string;
  }) => Promise<void>;
  onUpdateLog: (
    logId: string,
    payload: Partial<CareLog>
  ) => Promise<void>;
  onDeleteLog: (logId: string) => Promise<void>;
  onSelectPlant: (plant: Plant) => void;
  onNavigate: (
    tab: 'plants' | 'watering' | 'care' | 'calendar' | 'growth' | 'guide' | '3d' | 'chat'
  ) => void;
  onUpdateProfile: (updates: { name?: string; location?: string }) => Promise<void>;
}

export function DashboardView({
  state,
  onQuickAddPlant,
  onWaterPlant,
  onCompleteTask,
  onCreateLog,
  onUpdateLog,
  onDeleteLog,
  onSelectPlant,
  onNavigate,
  onUpdateProfile,
}: DashboardViewProps) {
  const today = toLocalDateString();
  const [editingProfile, setEditingProfile] = useState(false);
  const [nameInput, setNameInput] = useState(state.profile.name);
  const [locationInput, setLocationInput] = useState(state.profile.location);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [quickWaterOpen, setQuickWaterOpen] = useState(false);
  const [manageChartData, setManageChartData] = useState(false);

  // Add / edit log inline form for chart transparency
  const [editingLogId, setEditingLogId] = useState<string | null>(null);
  const [logPlantId, setLogPlantId] = useState<string>(state.plants[0]?.id || '');
  const [logType, setLogType] = useState<CareTaskType>('Watering');
  const [logDate, setLogDate] = useState<string>(today);
  const [logNotes, setLogNotes] = useState<string>('');

  const metrics = useMemo(() => {
    const dueWateringToday = state.plants.filter(
      (p) => diffDaysFromToday(p.nextWateringDate, today) === 0
    ).length;
    const overdueWatering = state.plants.filter(
      (p) => diffDaysFromToday(p.nextWateringDate, today) < 0
    ).length;
    const overdueTasks = state.careTasks.filter(
      (t) => !t.completed && diffDaysFromToday(t.dueDate, today) < 0
    ).length;
    const upcomingWatering = state.plants.filter((p) => {
      const d = diffDaysFromToday(p.nextWateringDate, today);
      return d > 0 && d <= 7;
    }).length;
    const upcomingTasks = state.careTasks.filter((t) => {
      if (t.completed) return false;
      const d = diffDaysFromToday(t.dueDate, today);
      return d > 0 && d <= 7;
    }).length;

    return {
      totalPlants: state.plants.length,
      dueTodayWatering: dueWateringToday,
      upcomingReminders: upcomingWatering + upcomingTasks,
      completedActivities: state.careLogs.length,
      overdueActivities: overdueWatering + overdueTasks,
    };
  }, [state.plants, state.careTasks, state.careLogs, today]);

  const todayQueue = useMemo(() => {
    const items: Array<{
      key: string;
      kind: 'watering' | 'task';
      id: string;
      plant: Plant;
      title: string;
      dueDate: string;
      overdue: boolean;
      subtitle: string;
    }> = [];

    for (const p of state.plants) {
      const diff = diffDaysFromToday(p.nextWateringDate, today);
      if (diff <= 0) {
        items.push({
          key: `water-${p.id}`,
          kind: 'watering',
          id: p.id,
          plant: p,
          title: `Water ${p.name}`,
          dueDate: p.nextWateringDate,
          overdue: diff < 0,
          subtitle: `Every ${p.wateringFrequencyDays} days · ${getRelativeDueLabel(p.nextWateringDate, today)}`,
        });
      }
    }

    for (const t of state.careTasks) {
      if (t.completed) continue;
      const diff = diffDaysFromToday(t.dueDate, today);
      if (diff <= 0) {
        const plant = state.plants.find((p) => p.id === t.plantId);
        if (!plant) continue;
        items.push({
          key: `task-${t.id}`,
          kind: 'task',
          id: t.id,
          plant,
          title: `${t.type} · ${plant.name}`,
          dueDate: t.dueDate,
          overdue: diff < 0,
          subtitle: t.notes || getRelativeDueLabel(t.dueDate, today),
        });
      }
    }

    return items.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [state.plants, state.careTasks, today]);

  const upcomingList = useMemo(() => {
    const items: Array<{
      key: string;
      plant: Plant;
      label: string;
      dueDate: string;
    }> = [];

    for (const p of state.plants) {
      const diff = diffDaysFromToday(p.nextWateringDate, today);
      if (diff > 0 && diff <= 7) {
        items.push({
          key: `up-water-${p.id}`,
          plant: p,
          label: 'Watering',
          dueDate: p.nextWateringDate,
        });
      }
    }
    for (const t of state.careTasks) {
      if (t.completed) continue;
      const diff = diffDaysFromToday(t.dueDate, today);
      if (diff > 0 && diff <= 7) {
        const plant = state.plants.find((p) => p.id === t.plantId);
        if (plant) {
          items.push({
            key: `up-task-${t.id}`,
            plant,
            label: t.type,
            dueDate: t.dueDate,
          });
        }
      }
    }
    return items.sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 6);
  }, [state.plants, state.careTasks, today]);

  // Real 7-day chart strictly from saved careLogs
  const weeklyData = useMemo(() => {
    const days: Array<{ date: string; dayLabel: string; count: number; isToday: boolean }> = [];
    for (let offset = -6; offset <= 0; offset++) {
      const dateStr = addDaysToDateString(today, offset);
      const dt = new Date(dateStr + 'T12:00:00');
      const dayLabel = dt.toLocaleDateString('en-US', { weekday: 'short' });
      const count = state.careLogs.filter((l) => l.completedDate === dateStr).length;
      days.push({ date: dateStr, dayLabel, count, isToday: offset === 0 });
    }
    const totalCount = days.reduce((acc, d) => acc + d.count, 0);
    const maxCount = Math.max(1, ...days.map((d) => d.count));
    return { days, maxCount, totalCount };
  }, [state.careLogs, today]);

  const recentLogsForWindow = useMemo(() => {
    const windowStart = addDaysToDateString(today, -6);
    return state.careLogs
      .filter((l) => l.completedDate >= windowStart && l.completedDate <= today)
      .sort((a, b) => b.completedDate.localeCompare(a.completedDate));
  }, [state.careLogs, today]);

  const recentlyAdded = useMemo(() => {
    return [...state.plants]
      .sort((a, b) => b.dateAdded.localeCompare(a.dateAdded))
      .slice(0, 4);
  }, [state.plants]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdateProfile({
      name: nameInput.trim(),
      location: locationInput.trim() || 'Home Garden',
    });
    setEditingProfile(false);
  };

  const handleAction = async (key: string, fn: () => Promise<void>) => {
    setBusyId(key);
    try {
      await fn();
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveLogForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetPlantId = logPlantId || state.plants[0]?.id;
    if (!targetPlantId) return;
    setBusyId('save-log');
    try {
      if (editingLogId) {
        await onUpdateLog(editingLogId, {
          plantId: targetPlantId,
          type: logType,
          completedDate: logDate,
          notes: logNotes.trim(),
        });
      } else {
        await onCreateLog({
          plantId: targetPlantId,
          type: logType,
          completedDate: logDate,
          notes: logNotes.trim() || `${logType} logged`,
        });
      }
      setEditingLogId(null);
      setLogNotes('');
      setLogDate(today);
    } finally {
      setBusyId(null);
    }
  };

  const plantsNeedingWater = state.plants
    .filter((p) => diffDaysFromToday(p.nextWateringDate, today) <= 1)
    .sort((a, b) => a.nextWateringDate.localeCompare(b.nextWateringDate));

  return (
    <div className="space-y-6">
      {/* Welcome Banner + Primary Actions */}
      <section className="fg-banner p-7 sm:p-9 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-3 flex-wrap">
            {editingProfile ? (
              <form onSubmit={handleSaveProfile} className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Your name (optional)"
                  className="fg-input px-3 py-1.5 text-sm font-medium"
                  autoFocus
                />
                <input
                  type="text"
                  value={locationInput}
                  onChange={(e) => setLocationInput(e.target.value)}
                  placeholder="Garden location"
                  className="fg-input px-3 py-1.5 text-sm"
                />
                <button
                  type="submit"
                  className="fg-btn-primary px-3.5 py-1.5 text-xs font-bold"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setEditingProfile(false)}
                  className="fg-btn-secondary border-white/25 px-3 py-1.5 text-xs font-medium"
                >
                  Cancel
                </button>
              </form>
            ) : (
              <>
                <h1 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.04em] text-[#e0e7e1] text-balance">
                  {state.profile.name
                    ? `Welcome to PHYTORA, ${state.profile.name}`
                    : 'Welcome to PHYTORA'}
                </h1>
                <button
                  type="button"
                  onClick={() => {
                    setNameInput(state.profile.name);
                    setLocationInput(state.profile.location);
                    setEditingProfile(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.06] px-2.5 py-1 text-xs font-medium text-[#e0e7e1]/85 hover:bg-white/[0.12] hover:text-white transition-colors"
                  title="Edit your name and garden details"
                  aria-label="Edit your name and garden details"
                >
                  <Edit2 className="w-3.5 h-3.5 text-[#52b788]" />
                  <span>{state.profile.name ? state.profile.location : 'Set Your Name'}</span>
                </button>
              </>
            )}
          </div>
          <p className="text-sm sm:text-base text-[#52b788] font-medium max-w-2xl">
            {state.plants.length === 0
              ? 'Your plant collection is currently empty. Add your first plant to start real watering and care tracking.'
              : todayQueue.length > 0
                ? `You have ${todayQueue.length} plant care ${todayQueue.length === 1 ? 'task' : 'tasks'} ready for attention today.`
                : 'All scheduled watering and maintenance tasks for today are complete.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0 relative">
          <button
            type="button"
            onClick={() => setQuickWaterOpen((v) => !v)}
            className="inline-flex items-center gap-2 fg-btn-secondary border-white/20 px-4 py-2.5 text-sm font-semibold whitespace-nowrap cursor-pointer"
          >
            <Droplets className="w-4 h-4 text-[#60a5fa]" />
            <span>Quick Water Plant</span>
          </button>
          <button
            type="button"
            onClick={onQuickAddPlant}
            className="inline-flex items-center gap-2 fg-btn-primary px-4 py-2.5 text-sm font-bold whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Quick Add Plant</span>
          </button>

          {quickWaterOpen && (
            <div className="absolute right-0 top-13 z-30 w-80 rounded-2xl border border-[var(--glass-border-strong)] bg-[#111914]/95 backdrop-blur-xl shadow-[var(--fg-shadow-md)] p-3 space-y-2 text-[#e0e7e1] fg-panel-enter">
              <div className="flex items-center justify-between px-1 pb-1.5 border-b border-[var(--glass-border)]">
                <span className="text-xs font-semibold text-[#e0e7e1]">
                  Select plant to water now
                </span>
                <button
                  type="button"
                  onClick={() => setQuickWaterOpen(false)}
                  className="text-xs text-[#e0e7e1]/60 hover:text-[#e0e7e1]"
                >
                  Close
                </button>
              </div>
              {state.plants.length === 0 ? (
                <p className="text-xs text-[#e0e7e1]/60 p-2">Add a plant first to record watering.</p>
              ) : (
                <ul className="max-h-60 overflow-y-auto divide-y divide-[var(--glass-border)]">
                  {(plantsNeedingWater.length > 0 ? plantsNeedingWater : state.plants).map((p) => (
                    <li key={p.id} className="py-2 px-1 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#e0e7e1] truncate">{p.name}</p>
                        <p className="text-[11px] font-mono text-[#e0e7e1]/55 tabular-nums">
                          {getRelativeDueLabel(p.nextWateringDate, today)}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={busyId === `qw-${p.id}`}
                        onClick={() =>
                          handleAction(`qw-${p.id}`, async () => {
                            await onWaterPlant(p.id);
                            setQuickWaterOpen(false);
                          })
                        }
                        className="fg-btn-primary px-2.5 py-1 text-xs font-bold shrink-0"
                      >
                        {busyId === `qw-${p.id}` ? '...' : 'Water'}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </section>

      {/* 5-Metric Summary Strip */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        <div className="fg-card p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#e0e7e1]/55">
              Total Plants
            </p>
            <span className="w-2.5 h-2.5 rounded-full bg-[#52b788]/40 border border-[#52b788]" />
          </div>
          <p className="mt-2.5 text-3xl font-extrabold text-[#e0e7e1] tabular-nums">
            {metrics.totalPlants}
          </p>
          <p className="mt-1 text-xs text-[#e0e7e1]/55">Saved records</p>
        </div>

        <div className="fg-card p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#e0e7e1]/55">
              Water Today
            </p>
            <span className="rounded-lg bg-[#60a5fa]/15 border border-[#60a5fa]/25 px-2 py-0.5 text-[10px] font-mono font-medium text-[#93c5fd]">
              Today
            </span>
          </div>
          <p className="mt-2.5 text-3xl font-extrabold text-[#60a5fa] tabular-nums">
            {metrics.dueTodayWatering}
          </p>
          <p className="mt-1 text-xs text-[#e0e7e1]/55">Scheduled for today</p>
        </div>

        <div className="fg-card p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#e0e7e1]/55">
              Upcoming
            </p>
            <span className="rounded-lg bg-[#fbbf24]/15 border border-[#fbbf24]/25 px-2 py-0.5 text-[10px] font-mono font-medium text-[#fcd34d]">
              7d
            </span>
          </div>
          <p className="mt-2.5 text-3xl font-extrabold text-[#fbbf24] tabular-nums">
            {metrics.upcomingReminders}
          </p>
          <p className="mt-1 text-xs text-[#e0e7e1]/55">Next 7 days</p>
        </div>

        <div className="fg-card p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#e0e7e1]/55">
              Completed
            </p>
            <span className="rounded-lg bg-[#a78bfa]/15 border border-[#a78bfa]/25 px-2 py-0.5 text-[10px] font-mono font-medium text-[#c4b5fd]">
              History
            </span>
          </div>
          <p className="mt-2.5 text-3xl font-extrabold text-[#52b788] tabular-nums">
            {metrics.completedActivities}
          </p>
          <p className="mt-1 text-xs text-[#e0e7e1]/55">Saved activity logs</p>
        </div>

        <div className="fg-card p-5 col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between gap-2">
            <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#e0e7e1]/55">
              Overdue
            </p>
            {metrics.overdueActivities > 0 && (
              <span className="rounded-lg bg-[#ef4444]/15 border border-[#ef4444]/30 px-2 py-0.5 text-[10px] font-mono font-medium text-[#fca5a5]">
                Action
              </span>
            )}
          </div>
          <p
            className={`mt-2.5 text-3xl font-extrabold tabular-nums ${
              metrics.overdueActivities > 0 ? 'text-[#fca5a5]' : 'text-[#e0e7e1]'
            }`}
          >
            {metrics.overdueActivities}
          </p>
          <p className="mt-1 text-xs text-[#e0e7e1]/55">
            {metrics.overdueActivities > 0 ? 'Needs immediate care' : 'Nothing overdue'}
          </p>
        </div>
      </section>

      {/* Main Two-Column Workspace: Today's Tasks + Weekly Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Today's Plant-Care Task List */}
        <section className="lg:col-span-7 fg-card flex flex-col overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--glass-border)]">
            <div>
              <h2 className="text-base font-bold text-[#e0e7e1]">
                Today&apos;s Care Task List
              </h2>
              <p className="text-xs text-[#e0e7e1]/55">
                Due today and overdue reminders across all saved plants
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('watering')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#52b788] hover:text-[#74e0ab] hover:underline whitespace-nowrap"
            >
              <span>Full Schedule</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex-1 divide-y divide-[var(--glass-border)]">
            {todayQueue.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <div className="w-11 h-11 rounded-xl bg-[#52b788]/15 border border-[#52b788]/25 text-[#52b788] flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <p className="text-sm font-semibold text-[#e0e7e1]">
                  {state.plants.length === 0
                    ? 'No plants tracked yet'
                    : 'All caught up for today'}
                </p>
                <p className="text-xs text-[#e0e7e1]/55">
                  {state.plants.length === 0
                    ? 'Add a plant to see daily watering and care tasks.'
                    : 'Your plants are hydrated and scheduled maintenance is up to date.'}
                </p>
              </div>
            ) : (
              todayQueue.map((item) => {
                const isBusy = busyId === item.key;
                return (
                  <div
                    key={item.key}
                    className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-white/[0.03] transition-colors"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => onSelectPlant(item.plant)}
                        className="w-11 h-9 rounded-xl overflow-hidden border border-[var(--glass-border)] shrink-0"
                      >
                        <PlantImage src={item.plant.photoUrl} alt={item.plant.name} />
                      </button>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => onSelectPlant(item.plant)}
                            className="text-sm font-semibold text-[#e0e7e1] hover:text-[#52b788] truncate transition-colors"
                          >
                            {item.title}
                          </button>
                          <StatusLabel status={item.overdue ? 'Overdue' : 'Due Today'} />
                        </div>
                        <p className="text-xs text-[#e0e7e1]/60 truncate mt-0.5">{item.subtitle}</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        handleAction(item.key, () =>
                          item.kind === 'watering'
                            ? onWaterPlant(item.id)
                            : onCompleteTask(item.id)
                        )
                      }
                      className="inline-flex items-center gap-1.5 fg-btn-secondary px-3 py-1.5 text-xs font-medium shrink-0 whitespace-nowrap cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5 text-[#52b788]" />
                      <span>
                        {isBusy ? 'Saving...' : item.kind === 'watering' ? 'Water' : 'Complete'}
                      </span>
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Weekly Plant-Care Activity Chart (strictly from real saved careLogs) */}
        <section className="lg:col-span-5 fg-card p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-bold text-[#e0e7e1]">
                  Weekly Care Activity
                </h2>
                <p className="text-xs text-[#e0e7e1]/55">
                  Generated strictly from your saved activity records
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setManageChartData((v) => !v);
                  if (!logPlantId && state.plants[0]) setLogPlantId(state.plants[0].id);
                }}
                className="fg-btn-secondary px-3 py-1 text-xs font-medium whitespace-nowrap cursor-pointer"
              >
                {manageChartData ? 'Done Editing' : 'Edit Chart Data'}
              </button>
            </div>

            {weeklyData.totalCount === 0 && !manageChartData ? (
              <div className="py-10 px-4 text-center rounded-2xl border border-dashed border-[var(--glass-border-strong)] bg-white/[0.02] space-y-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#52b788]/15 border border-[#52b788]/25 text-[#52b788] flex items-center justify-center mx-auto">
                  <BarChart3 className="w-5 h-5" />
                </div>
                <p className="text-sm font-semibold text-[#e0e7e1]">
                  No activity data recorded yet
                </p>
                <p className="text-xs text-[#e0e7e1]/55 max-w-xs mx-auto">
                  This chart populates only from real saved watering and care logs—never sample placeholders.
                </p>
                {state.plants.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setManageChartData(true);
                      if (!logPlantId && state.plants[0]) setLogPlantId(state.plants[0].id);
                    }}
                    className="fg-btn-primary px-3.5 py-1.5 text-xs font-bold"
                  >
                    + Log Care Activity
                  </button>
                )}
              </div>
            ) : (
              <>
                {weeklyData.totalCount > 0 && (
                  <div className="pt-2 pb-2">
                    <div className="grid grid-cols-7 gap-2 items-end h-40 border-b border-[var(--glass-border)] pb-2">
                      {weeklyData.days.map((day) => {
                        const pct =
                          day.count > 0
                            ? Math.round((day.count / weeklyData.maxCount) * 100)
                            : 0;
                        return (
                          <div
                            key={day.date}
                            className="flex flex-col items-center justify-end h-full gap-1.5"
                          >
                            <span className="text-[11px] font-mono tabular-nums text-[#e0e7e1]/60">
                              {day.count}
                            </span>
                            <div className="w-full max-w-[34px] flex-1 flex items-end">
                              <div
                                className={`w-full rounded-t-xl transition-all duration-300 ${
                                  day.count === 0
                                    ? 'bg-white/[0.06]'
                                    : day.isToday
                                      ? 'bg-[#74e0ab]'
                                      : 'bg-[#52b788]'
                                }`}
                                style={{ height: `${day.count === 0 ? 4 : Math.max(12, pct)}%` }}
                                title={`${day.dayLabel} (${formatShortDate(day.date)}): ${day.count} logged`}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <div className="grid grid-cols-7 gap-2 pt-2">
                      {weeklyData.days.map((day) => (
                        <div key={day.date} className="text-center">
                          <span
                            className={`text-xs font-mono ${
                              day.isToday ? 'font-bold text-[#52b788]' : 'text-[#e0e7e1]/55'
                            }`}
                          >
                            {day.dayLabel}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {manageChartData && (
                  <div className="mt-4 pt-4 border-t border-[var(--glass-border)] space-y-3">
                    {state.plants.length > 0 && (
                      <form onSubmit={handleSaveLogForm} className="space-y-2.5 bg-white/[0.03] p-3 rounded-xl border border-[var(--glass-border)]">
                        <p className="text-xs font-semibold text-[#e0e7e1]">
                          {editingLogId ? 'Edit Activity Record' : 'Add Activity Record'}
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          <select
                            value={logPlantId || state.plants[0]?.id || ''}
                            onChange={(e) => setLogPlantId(e.target.value)}
                            className="fg-input px-2.5 py-1.5 text-xs"
                          >
                            {state.plants.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                          </select>
                          <select
                            value={logType}
                            onChange={(e) => setLogType(e.target.value as CareTaskType)}
                            className="fg-input px-2.5 py-1.5 text-xs"
                          >
                            <option value="Watering">Watering</option>
                            {CARE_TASK_TYPES.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="date"
                            value={logDate}
                            onChange={(e) => setLogDate(e.target.value)}
                            className="fg-input px-2.5 py-1.5 text-xs tabular-nums"
                          />
                          <input
                            type="text"
                            value={logNotes}
                            onChange={(e) => setLogNotes(e.target.value)}
                            placeholder="Optional note..."
                            className="fg-input px-2.5 py-1.5 text-xs"
                          />
                        </div>
                        <div className="flex items-center gap-2 justify-end">
                          {editingLogId && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingLogId(null);
                                setLogNotes('');
                              }}
                              className="fg-btn-secondary px-2.5 py-1 text-xs font-medium"
                            >
                              Cancel
                            </button>
                          )}
                          <button
                            type="submit"
                            disabled={busyId === 'save-log'}
                            className="fg-btn-primary px-3 py-1.5 text-xs font-bold"
                          >
                            {editingLogId ? 'Update Record' : 'Add Record'}
                          </button>
                        </div>
                      </form>
                    )}

                    {recentLogsForWindow.length > 0 && (
                      <ul className="max-h-40 overflow-y-auto divide-y divide-[var(--glass-border)] border border-[var(--glass-border)] rounded-xl bg-white/[0.02]">
                        {recentLogsForWindow.map((log) => {
                          const pName =
                            state.plants.find((p) => p.id === log.plantId)?.name || 'Plant';
                          return (
                            <li
                              key={log.id}
                              className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                            >
                              <div className="min-w-0">
                                <p className="font-semibold text-[#e0e7e1] truncate">
                                  {log.type} · {pName}
                                </p>
                                <p className="text-[11px] font-mono text-[#e0e7e1]/55 tabular-nums">
                                  {formatShortDate(log.completedDate)}
                                  {log.notes ? ` · ${log.notes}` : ''}
                                </p>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingLogId(log.id);
                                    setLogPlantId(log.plantId);
                                    setLogType(log.type);
                                    setLogDate(log.completedDate);
                                    setLogNotes(log.notes);
                                  }}
                                  className="rounded-xl p-1 text-[#52b788] hover:bg-white/[0.08] hover:text-[#74e0ab]"
                                  aria-label="Edit log"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteLog(log.id)}
                                  className="rounded-xl p-1 text-[#e0e7e1]/55 hover:bg-[#ef4444]/15 hover:text-[#fca5a5]"
                                  aria-label="Delete log"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                )}
              </>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-[var(--glass-border)] flex items-center justify-between text-xs text-[#e0e7e1]/55">
            <span className="font-mono tabular-nums">{weeklyData.totalCount} saved actions in past 7 days</span>
            <button
              type="button"
              onClick={() => onNavigate('care')}
              className="font-semibold text-[#52b788] hover:text-[#74e0ab] hover:underline whitespace-nowrap"
            >
              Manage History
            </button>
          </div>
        </section>
      </div>

      {/* Bottom Two-Column: Upcoming Reminders + Plant Collection Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 fg-card overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--glass-border)]">
            <div>
              <h2 className="text-base font-bold text-[#e0e7e1]">Upcoming Reminders</h2>
              <p className="text-xs text-[#e0e7e1]/55">Scheduled in the next 7 days</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('calendar')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#52b788] hover:text-[#74e0ab] hover:underline"
            >
              <span>Calendar</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {upcomingList.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#e0e7e1]/55">
              No upcoming reminders in the next 7 days.
            </div>
          ) : (
            <ul className="divide-y divide-[var(--glass-border)]">
              {upcomingList.map((item) => (
                <li
                  key={item.key}
                  className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.03] transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onSelectPlant(item.plant)}
                    className="flex items-center gap-3 min-w-0 text-left"
                  >
                    <div className="w-9 h-9 rounded-xl overflow-hidden border border-[var(--glass-border)] shrink-0">
                      <PlantImage src={item.plant.photoUrl} alt={item.plant.name} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#e0e7e1] truncate">
                        {item.plant.name}
                      </p>
                      <p className="text-xs text-[#e0e7e1]/55 truncate">{item.label}</p>
                    </div>
                  </button>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-mono font-semibold text-[#52b788] tabular-nums">
                      {formatShortDate(item.dueDate)}
                    </p>
                    <p className="text-[11px] text-[#e0e7e1]/55 tabular-nums">
                      {getRelativeDueLabel(item.dueDate, today)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="lg:col-span-7 fg-card overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--glass-border)]">
            <div>
              <h2 className="text-base font-bold text-[#e0e7e1]">
                Plant Collection Preview
              </h2>
              <p className="text-xs text-[#e0e7e1]/55">
                Saved plants and live hydration status
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('3d')}
                className="text-xs font-semibold text-[#52b788] hover:text-[#74e0ab] hover:underline"
              >
                3D Garden
              </button>
              <button
                type="button"
                onClick={() => onNavigate('plants')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#52b788] hover:text-[#74e0ab] hover:underline"
              >
                <span>All Plants ({state.plants.length})</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {recentlyAdded.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <div className="w-10 h-10 rounded-xl bg-[#52b788]/15 border border-[#52b788]/25 text-[#52b788] flex items-center justify-center mx-auto">
                <Sprout className="w-5 h-5" />
              </div>
              <p className="text-sm font-semibold text-[#e0e7e1]">No plants saved yet</p>
              <button
                type="button"
                onClick={onQuickAddPlant}
                className="fg-btn-primary px-4 py-2 text-xs font-bold"
              >
                Add First Plant
              </button>
            </div>
          ) : (
            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {recentlyAdded.map((plant) => {
                const status = getReminderStatus(plant.nextWateringDate, false, today);
                return (
                  <button
                    key={plant.id}
                    type="button"
                    onClick={() => onSelectPlant(plant)}
                    className="group text-left rounded-[18px] border border-[var(--glass-border)] overflow-hidden hover:border-[#52b788]/50 hover:shadow-[var(--fg-shadow-hover)] hover:-translate-y-0.5 transition-all duration-200 bg-white/[0.02]"
                  >
                    <div className="aspect-[4/3] overflow-hidden border-b border-[var(--glass-border)]">
                      <PlantImage
                        src={plant.photoUrl}
                        alt={plant.name}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    </div>
                    <div className="p-3.5 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-[#e0e7e1] truncate">
                          {plant.name}
                        </h3>
                        <StatusLabel status={status} />
                      </div>
                      <p className="text-xs text-[#e0e7e1]/60 truncate">
                        {plant.category} · Next: {formatShortDate(plant.nextWateringDate)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
