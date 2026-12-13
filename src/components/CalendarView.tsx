import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Edit3,
  Plus,
  Scissors,
  Sprout,
  Trash2,
} from 'lucide-react';
import type { CareLog, CareTask, CareTaskType, Plant } from '../types';
import {
  addDaysToDateString,
  formatReadableDate,
  parseLocalDate,
  toLocalDateString,
} from '../utils/dates';

interface CalendarEvent {
  id: string;
  date: string;
  title: string;
  plant: Plant;
  kind: 'watering' | 'task' | 'completed_log';
  taskType: CareTaskType;
  completed: boolean;
  overdue: boolean;
  notes?: string;
  actionId: string;
}

interface CalendarViewProps {
  plants: Plant[];
  tasks: CareTask[];
  careLogs: CareLog[];
  onWaterPlant: (plantId: string) => Promise<void>;
  onCompleteTask: (taskId: string) => Promise<void>;
  onEditTask: (task: CareTask) => void;
  onDeleteTask: (taskId: string) => Promise<void>;
  onDeleteLog: (logId: string) => Promise<void>;
  onAddTaskForDate: (date: string) => void;
  onSelectPlant: (plant: Plant) => void;
}

export function CalendarView({
  plants,
  tasks,
  careLogs,
  onWaterPlant,
  onCompleteTask,
  onEditTask,
  onDeleteTask,
  onDeleteLog,
  onAddTaskForDate,
  onSelectPlant,
}: CalendarViewProps) {
  const today = toLocalDateString();
  const [viewMode, setViewMode] = useState<'monthly' | 'weekly' | 'daily'>('monthly');
  const [cursorDate, setCursorDate] = useState(today);
  const [selectedDate, setSelectedDate] = useState(today);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Build unified calendar events directly from live reminder DB
  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    const addEvent = (ev: CalendarEvent) => {
      const list = map.get(ev.date) || [];
      list.push(ev);
      map.set(ev.date, list);
    };

    // 1. Watering schedules from plants
    for (const p of plants) {
      addEvent({
        id: `water-${p.id}-${p.nextWateringDate}`,
        date: p.nextWateringDate,
        title: `Water ${p.name}`,
        plant: p,
        kind: 'watering',
        taskType: 'Watering',
        completed: false,
        overdue: p.nextWateringDate < today,
        notes: `Every ${p.wateringFrequencyDays} days`,
        actionId: p.id,
      });
    }

    // 2. Scheduled & completed care tasks
    for (const t of tasks) {
      const plant = plants.find((p) => p.id === t.plantId);
      if (!plant) continue;
      const dateStr = t.completed && t.completedAt
        ? toLocalDateString(new Date(t.completedAt))
        : t.dueDate;
      addEvent({
        id: `task-${t.id}`,
        date: dateStr,
        title: `${t.type} · ${plant.name}`,
        plant,
        kind: 'task',
        taskType: t.type,
        completed: t.completed,
        overdue: !t.completed && t.dueDate < today,
        notes: t.notes,
        actionId: t.id,
      });
    }

    // 3. Historical completed watering/care logs (excluding duplicates of completed tasks on same day)
    for (const log of careLogs) {
      const plant = plants.find((p) => p.id === log.plantId);
      if (!plant) continue;
      const existing = map.get(log.completedDate) || [];
      const alreadyListed = existing.some(
        (ev) => ev.completed && ev.plant.id === plant.id && ev.taskType === log.type
      );
      if (!alreadyListed) {
        addEvent({
          id: `log-${log.id}`,
          date: log.completedDate,
          title: `${log.type} · ${plant.name}`,
          plant,
          kind: 'completed_log',
          taskType: log.type,
          completed: true,
          overdue: false,
          notes: log.notes,
          actionId: log.id,
        });
      }
    }

    return map;
  }, [plants, tasks, careLogs, today]);

  const cursorObj = parseLocalDate(cursorDate);

  // Month Grid cells (42 cells)
  const monthDays = useMemo(() => {
    const year = cursorObj.getFullYear();
    const month = cursorObj.getMonth();
    const firstDay = new Date(year, month, 1);
    const startWeekday = firstDay.getDay();
    const startGrid = new Date(year, month, 1 - startWeekday);

    const cells: Array<{ dateStr: string; inMonth: boolean; dayNum: number }> = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(startGrid);
      d.setDate(startGrid.getDate() + i);
      cells.push({
        dateStr: toLocalDateString(d),
        inMonth: d.getMonth() === month,
        dayNum: d.getDate(),
      });
    }
    return cells;
  }, [cursorObj]);

  // Week days (7 days starting Sunday)
  const weekDays = useMemo(() => {
    const d = parseLocalDate(cursorDate);
    const dayOfWeek = d.getDay();
    const sunday = new Date(d);
    sunday.setDate(d.getDate() - dayOfWeek);
    return Array.from({ length: 7 }, (_, i) => {
      const cell = new Date(sunday);
      cell.setDate(sunday.getDate() + i);
      return {
        dateStr: toLocalDateString(cell),
        weekday: cell.toLocaleDateString('en-US', { weekday: 'short' }),
        dayNum: cell.getDate(),
        monthLabel: cell.toLocaleDateString('en-US', { month: 'short' }),
      };
    });
  }, [cursorDate]);

  const handleStep = (direction: -1 | 1) => {
    if (viewMode === 'monthly') {
      const d = parseLocalDate(cursorDate);
      d.setMonth(d.getMonth() + direction);
      setCursorDate(toLocalDateString(d));
    } else if (viewMode === 'weekly') {
      setCursorDate(addDaysToDateString(cursorDate, direction * 7));
    } else {
      const next = addDaysToDateString(cursorDate, direction);
      setCursorDate(next);
      setSelectedDate(next);
    }
  };

  const handleToday = () => {
    setCursorDate(today);
    setSelectedDate(today);
  };

  const headerTitle = useMemo(() => {
    if (viewMode === 'monthly') {
      return cursorObj.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    }
    if (viewMode === 'weekly') {
      return `${weekDays[0].monthLabel} ${weekDays[0].dayNum} – ${weekDays[6].monthLabel} ${weekDays[6].dayNum}`;
    }
    return formatReadableDate(cursorDate);
  }, [viewMode, cursorObj, weekDays, cursorDate]);

  const selectedEvents = eventsByDate.get(selectedDate) || [];

  const getEventColorClasses = (ev: CalendarEvent) => {
    if (ev.completed) {
      return 'bg-[#52b788]/15 text-[#74e0ab] border-[#52b788]/25';
    }
    if (ev.overdue) {
      return 'bg-[#ef4444]/15 text-[#fca5a5] border-[#ef4444]/30';
    }
    if (ev.taskType === 'Watering') {
      return 'bg-[#60a5fa]/15 text-[#93c5fd] border-[#60a5fa]/25';
    }
    if (ev.taskType === 'Fertilizer application') {
      return 'bg-[#fbbf24]/15 text-[#fcd34d] border-[#fbbf24]/25';
    }
    if (ev.taskType === 'Repotting') {
      return 'bg-[#fb923c]/15 text-[#fdba74] border-[#fb923c]/25';
    }
    if (ev.taskType === 'Soil checking') {
      return 'bg-[#d6b28f]/15 text-[#e7cba9] border-[#d6b28f]/25';
    }
    return 'bg-[#52b788]/15 text-[#74e0ab] border-[#52b788]/25';
  };

  const getEventIcon = (ev: CalendarEvent) => {
    if (ev.completed) return <CheckCircle2 className="w-3 h-3 shrink-0" />;
    if (ev.overdue) return <AlertCircle className="w-3 h-3 shrink-0" />;
    if (ev.taskType === 'Watering') return <Droplets className="w-3 h-3 shrink-0" />;
    if (ev.taskType === 'Pruning') return <Scissors className="w-3 h-3 shrink-0" />;
    return <Sprout className="w-3 h-3 shrink-0" />;
  };

  const handleCompleteEvent = async (ev: CalendarEvent) => {
    if (ev.completed) return;
    setBusyId(ev.id);
    try {
      if (ev.kind === 'watering') {
        await onWaterPlant(ev.actionId);
      } else if (ev.kind === 'task') {
        await onCompleteTask(ev.actionId);
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#e0e7e1]">
            Plant Care Calendar
          </h1>
          <p className="text-sm text-[#e0e7e1]/60">
            Live watering, fertilizer, pruning, and maintenance schedule connected to your plants
          </p>
        </div>

        <button
          type="button"
          onClick={() => onAddTaskForDate(selectedDate)}
          className="fg-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add Task for {formatReadableDate(selectedDate)}</span>
        </button>
      </div>

      {/* Calendar Controls */}
      <div className="fg-card p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleStep(-1)}
            className="fg-btn-secondary p-2"
            aria-label="Previous period"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <h2 className="text-base font-bold text-[#e0e7e1] min-w-[180px] text-center tabular-nums">
            {headerTitle}
          </h2>
          <button
            type="button"
            onClick={() => handleStep(1)}
            className="fg-btn-secondary p-2"
            aria-label="Next period"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleToday}
            className="ml-2 fg-btn-secondary px-3 py-1.5 text-xs font-medium"
          >
            Today
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Legend */}
          <div className="hidden xl:flex items-center gap-4 text-xs text-[#e0e7e1]/65 mr-2">
            <span className="inline-flex items-center gap-1.5">
              <Droplets className="w-3.5 h-3.5 text-[#60a5fa]" /> Watering
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Sprout className="w-3.5 h-3.5 text-[#fbbf24]" /> Fertilizer/Care
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#52b788]" /> Completed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 text-[#fca5a5]" /> Overdue
            </span>
          </div>

          <div className="inline-flex rounded-xl bg-white/[0.03] border border-[var(--glass-border)] p-1">
            {(['monthly', 'weekly', 'daily'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  setViewMode(mode);
                  if (mode === 'daily') setCursorDate(selectedDate);
                }}
                className={`rounded-xl px-3 py-1.5 text-xs capitalize transition-colors ${
                  viewMode === mode
                    ? 'bg-[#52b788] text-[#0d120f] font-bold'
                    : 'text-[#e0e7e1]/70 font-medium hover:text-[#e0e7e1]'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Main Calendar Surface */}
        <div className="xl:col-span-8 fg-card overflow-hidden">
          {viewMode === 'monthly' && (
            <>
              <div className="grid grid-cols-7 border-b border-[var(--glass-border)] bg-white/[0.03]">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
                  <div
                    key={day}
                    className="py-2.5 text-center font-mono text-[11px] uppercase tracking-wider font-medium text-[#e0e7e1]/65"
                  >
                    {day}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 divide-x divide-y divide-[var(--glass-border)]">
                {monthDays.map((cell) => {
                  const dayEvents = eventsByDate.get(cell.dateStr) || [];
                  const isToday = cell.dateStr === today;
                  const isSelected = cell.dateStr === selectedDate;
                  return (
                    <button
                      key={cell.dateStr}
                      type="button"
                      onClick={() => setSelectedDate(cell.dateStr)}
                      className={`min-h-[96px] p-1.5 text-left align-top flex flex-col justify-between transition-colors ${
                        isSelected
                          ? 'bg-[#52b788]/15 ring-1 ring-inset ring-[#52b788]/50'
                          : cell.inMonth
                            ? 'bg-white/[0.02] hover:bg-white/[0.05]'
                            : 'bg-black/25 text-[#e0e7e1]/30'
                      }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span
                          className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-mono tabular-nums ${
                            isToday
                              ? 'bg-[#52b788] text-[#0d120f] font-bold'
                              : cell.inMonth
                                ? 'text-[#e0e7e1] font-medium'
                                : 'text-[#e0e7e1]/35'
                          }`}
                        >
                          {cell.dayNum}
                        </span>
                        {dayEvents.length > 0 && (
                          <span className="text-[10px] font-mono tabular-nums text-[#e0e7e1]/55">
                            {dayEvents.length}
                          </span>
                        )}
                      </div>

                      <div className="mt-1 space-y-1 w-full">
                        {dayEvents.slice(0, 2).map((ev) => (
                          <div
                            key={ev.id}
                            className={`rounded-lg px-1.5 py-0.5 text-[10px] font-medium border truncate flex items-center gap-1 ${getEventColorClasses(
                              ev
                            )}`}
                          >
                            {getEventIcon(ev)}
                            <span className="truncate">{ev.plant.name}</span>
                          </div>
                        ))}
                        {dayEvents.length > 2 && (
                          <p className="text-[10px] font-mono text-[#e0e7e1]/55 pl-1 tabular-nums">
                            +{dayEvents.length - 2} more
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {viewMode === 'weekly' && (
            <div className="grid grid-cols-1 sm:grid-cols-7 divide-y sm:divide-y-0 sm:divide-x divide-[var(--glass-border)]">
              {weekDays.map((day) => {
                const dayEvents = eventsByDate.get(day.dateStr) || [];
                const isToday = day.dateStr === today;
                const isSelected = day.dateStr === selectedDate;
                return (
                  <div
                    key={day.dateStr}
                    onClick={() => setSelectedDate(day.dateStr)}
                    className={`min-h-[260px] p-3 cursor-pointer transition-colors ${
                      isSelected ? 'bg-[#52b788]/15' : 'bg-white/[0.02] hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-[var(--glass-border)]">
                      <span className="text-xs font-mono text-[#e0e7e1]/60">{day.weekday}</span>
                      <span
                        className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-mono font-bold tabular-nums ${
                          isToday ? 'bg-[#52b788] text-[#0d120f]' : 'text-[#e0e7e1]'
                        }`}
                      >
                        {day.dayNum}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {dayEvents.length === 0 ? (
                        <p className="text-[11px] text-[#e0e7e1]/45">No tasks</p>
                      ) : (
                        dayEvents.map((ev) => (
                          <div
                            key={ev.id}
                            className={`rounded-lg px-2 py-1.5 text-[11px] font-medium border flex items-start gap-1.5 ${getEventColorClasses(
                              ev
                            )}`}
                          >
                            {getEventIcon(ev)}
                            <span className="leading-tight break-words">{ev.title}</span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {viewMode === 'daily' && (
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[var(--glass-border)] pb-3">
                <div>
                  <h3 className="text-base font-bold text-[#e0e7e1]">
                    {formatReadableDate(cursorDate)}
                    {cursorDate === today && (
                      <span className="ml-2 text-xs font-semibold text-[#52b788]">· Today</span>
                    )}
                  </h3>
                  <p className="text-xs text-[#e0e7e1]/55">
                    {(eventsByDate.get(cursorDate) || []).length} scheduled or completed activities
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onAddTaskForDate(cursorDate)}
                  className="fg-btn-secondary px-3 py-1.5 text-xs font-medium"
                >
                  + Add Task
                </button>
              </div>
              {(eventsByDate.get(cursorDate) || []).length === 0 ? (
                <p className="text-sm text-[#e0e7e1]/55 py-8 text-center">
                  No plant care activities scheduled on this date.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {(eventsByDate.get(cursorDate) || []).map((ev) => (
                    <li
                      key={ev.id}
                      className={`rounded-xl border p-3.5 flex items-center justify-between gap-3 ${getEventColorClasses(
                        ev
                      )}`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {getEventIcon(ev)}
                        <div className="min-w-0">
                          <p className="text-sm font-semibold truncate">{ev.title}</p>
                          {ev.notes && <p className="text-xs opacity-85 truncate">{ev.notes}</p>}
                        </div>
                      </div>
                      {!ev.completed && (
                        <button
                          type="button"
                          disabled={busyId === ev.id}
                          onClick={() => handleCompleteEvent(ev)}
                          className="fg-btn-secondary px-3 py-1.5 text-xs font-medium shrink-0"
                        >
                          {busyId === ev.id ? '...' : 'Complete'}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Selected Date Activity Inspector */}
        <aside className="xl:col-span-4 fg-card p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--glass-border)] pb-3">
            <div>
              <h3 className="text-base font-bold text-[#e0e7e1] tabular-nums">
                {formatReadableDate(selectedDate)}
              </h3>
              <p className="text-xs text-[#e0e7e1]/55">
                {selectedDate === today ? 'Today · ' : ''}
                {selectedEvents.length} {selectedEvents.length === 1 ? 'activity' : 'activities'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onAddTaskForDate(selectedDate)}
              className="fg-btn-secondary px-2.5 py-1.5 text-xs font-medium"
            >
              + Add
            </button>
          </div>

          {selectedEvents.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <p className="text-sm text-[#e0e7e1]/55">No activities on this day.</p>
              <button
                type="button"
                onClick={() => onAddTaskForDate(selectedDate)}
                className="text-xs font-semibold text-[#52b788] hover:text-[#74e0ab] hover:underline"
              >
                Schedule care task for {formatReadableDate(selectedDate)}
              </button>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {selectedEvents.map((ev) => (
                <li
                  key={ev.id}
                  className={`rounded-xl border p-3.5 space-y-2 ${getEventColorClasses(ev)}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectPlant(ev.plant)}
                      className="flex items-center gap-2 text-left min-w-0"
                    >
                      {getEventIcon(ev)}
                      <span className="text-xs font-semibold truncate">{ev.title}</span>
                    </button>
                    <span className="text-[11px] font-mono font-medium shrink-0">
                      {ev.completed ? 'Done' : ev.overdue ? 'Overdue' : 'Pending'}
                    </span>
                  </div>
                  {ev.notes && <p className="text-xs opacity-85">{ev.notes}</p>}
                  <div className="flex flex-wrap items-center gap-2">
                    {!ev.completed && (
                      <button
                        type="button"
                        disabled={busyId === ev.id}
                        onClick={() => handleCompleteEvent(ev)}
                        className="fg-btn-secondary inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium"
                      >
                        <Check className="w-3 h-3 text-[#52b788]" />
                        <span>
                          {busyId === ev.id
                            ? 'Saving...'
                            : ev.kind === 'watering'
                              ? 'Mark Watered'
                              : 'Mark Completed'}
                        </span>
                      </button>
                    )}

                    {ev.kind === 'task' && !ev.completed && (
                      <button
                        type="button"
                        onClick={() => {
                          const t = tasks.find((item) => item.id === ev.actionId);
                          if (t) onEditTask(t);
                        }}
                        className="inline-flex items-center gap-1 rounded-xl bg-white/[0.06] px-2 py-1 text-xs font-medium text-[#e0e7e1] border border-[var(--glass-border)] hover:bg-white/[0.12]"
                        title="Edit task"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>Edit</span>
                      </button>
                    )}

                    {(ev.kind === 'task' || ev.kind === 'completed_log') && (
                      <button
                        type="button"
                        onClick={() =>
                          ev.kind === 'task'
                            ? onDeleteTask(ev.actionId)
                            : onDeleteLog(ev.actionId)
                        }
                        className="inline-flex items-center gap-1 rounded-xl bg-[#ef4444]/15 px-2 py-1 text-xs font-medium text-[#fca5a5] border border-[#ef4444]/30 hover:bg-[#ef4444]/25"
                        title="Delete"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}
