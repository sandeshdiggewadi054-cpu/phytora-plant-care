import React, { useMemo, useState } from 'react';
import { Check, Edit3, Plus, RefreshCw, Trash2 } from 'lucide-react';
import {
  CARE_TASK_TYPES,
  type CareLog,
  type CareTask,
  type CareTaskType,
  type Plant,
} from '../types';
import {
  formatDateTime,
  formatReadableDate,
  getRelativeDueLabel,
  getReminderStatus,
  toLocalDateString,
} from '../utils/dates';
import { PlantImage } from './BrandLogo';
import { StatusLabel } from './StatusLabel';

interface CareTasksViewProps {
  plants: Plant[];
  tasks: CareTask[];
  careLogs: CareLog[];
  onOpenAddTask: () => void;
  onEditTask: (task: CareTask) => void;
  onCompleteTask: (taskId: string) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
  onUpdateLog: (logId: string, payload: Partial<CareLog>) => Promise<void>;
  onDeleteLog: (logId: string) => Promise<void>;
  onSelectPlant: (plant: Plant) => void;
}

export function CareTasksView({
  plants,
  tasks,
  careLogs,
  onOpenAddTask,
  onEditTask,
  onCompleteTask,
  onDeleteTask,
  onUpdateLog,
  onDeleteLog,
  onSelectPlant,
}: CareTasksViewProps) {
  const today = toLocalDateString();
  const [tab, setTab] = useState<'scheduled' | 'history'>('scheduled');
  const [typeFilter, setTypeFilter] = useState<'All' | CareTaskType>('All');
  const [busyId, setBusyId] = useState<string | null>(null);

  const [editingLogId, setEditingLogId] = useState<string | null>(null);
  const [editLogType, setEditLogType] = useState<CareTaskType>('Watering');
  const [editLogDate, setEditLogDate] = useState('');
  const [editLogNotes, setEditLogNotes] = useState('');

  const pendingTasks = useMemo(() => {
    return tasks
      .filter((t) => !t.completed && (typeFilter === 'All' || t.type === typeFilter))
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [tasks, typeFilter]);

  const filteredHistory = useMemo(() => {
    return careLogs
      .filter((l) => typeFilter === 'All' || l.type === typeFilter)
      .sort((a, b) => b.completedAt.localeCompare(a.completedAt));
  }, [careLogs, typeFilter]);

  const handleComplete = async (taskId: string) => {
    setBusyId(taskId);
    try {
      await onCompleteTask(taskId);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (taskId: string) => {
    setBusyId(`del-${taskId}`);
    try {
      await onDeleteTask(taskId);
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveLog = async (logId: string) => {
    setBusyId(`log-${logId}`);
    try {
      await onUpdateLog(logId, {
        type: editLogType,
        completedDate: editLogDate,
        notes: editLogNotes.trim(),
      });
      setEditingLogId(null);
    } finally {
      setBusyId(null);
    }
  };

  const getTaskBadgeClasses = (taskType: CareTaskType) => {
    if (taskType === 'Watering') return 'bg-[#60a5fa]/15 text-[#93c5fd] border border-[#60a5fa]/25';
    if (taskType === 'Fertilizer application') return 'bg-[#fbbf24]/15 text-[#fcd34d] border border-[#fbbf24]/25';
    if (taskType === 'Repotting') return 'bg-[#fb923c]/15 text-[#fdba74] border border-[#fb923c]/25';
    if (taskType === 'Soil checking') return 'bg-[#d6b28f]/15 text-[#e7cba9] border border-[#d6b28f]/25';
    return 'bg-[#52b788]/15 text-[#74e0ab] border border-[#52b788]/25';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#e0e7e1]">
            Fertilizer &amp; General Care
          </h1>
          <p className="text-sm text-[#e0e7e1]/60">
            Create, edit, complete, or delete scheduled care tasks and recorded history logs
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenAddTask}
          disabled={plants.length === 0}
          className="inline-flex items-center gap-2 fg-btn-primary px-4 py-2.5 text-sm font-bold disabled:opacity-50 whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add Care Task</span>
        </button>
      </div>

      {/* View Switch + Type Filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-white/[0.03] border border-[var(--glass-border)] p-1 self-start">
          <button
            type="button"
            onClick={() => setTab('scheduled')}
            className={`rounded-xl px-4 py-1.5 text-xs transition-colors whitespace-nowrap ${
              tab === 'scheduled'
                ? 'bg-[#52b788] text-[#0d120f] font-bold'
                : 'text-[#e0e7e1]/70 font-medium hover:text-[#e0e7e1]'
            }`}
          >
            Scheduled Reminders ({tasks.filter((t) => !t.completed).length})
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`rounded-xl px-4 py-1.5 text-xs transition-colors whitespace-nowrap ${
              tab === 'history'
                ? 'bg-[#52b788] text-[#0d120f] font-bold'
                : 'text-[#e0e7e1]/70 font-medium hover:text-[#e0e7e1]'
            }`}
          >
            Care History ({careLogs.length})
          </button>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setTypeFilter('All')}
            className={`rounded-xl px-3 py-1.5 text-xs transition-colors whitespace-nowrap shrink-0 ${
              typeFilter === 'All'
                ? 'bg-[#52b788] text-[#0d120f] font-bold'
                : 'bg-white/[0.03] border border-[var(--glass-border)] text-[#e0e7e1]/70 font-medium hover:bg-white/[0.07] hover:text-[#e0e7e1]'
            }`}
          >
            All Types
          </button>
          {(tab === 'history' ? (['Watering', ...CARE_TASK_TYPES] as CareTaskType[]) : CARE_TASK_TYPES).map(
            (type) => (
              <button
                key={type}
                type="button"
                onClick={() => setTypeFilter(type)}
                className={`rounded-xl px-3 py-1.5 text-xs transition-colors whitespace-nowrap shrink-0 ${
                  typeFilter === type
                    ? 'bg-[#52b788] text-[#0d120f] font-bold'
                    : 'bg-white/[0.03] border border-[var(--glass-border)] text-[#e0e7e1]/70 font-medium hover:bg-white/[0.07] hover:text-[#e0e7e1]'
                }`}
              >
                {type}
              </button>
            )
          )}
        </div>
      </div>

      {tab === 'scheduled' ? (
        <section className="fg-card overflow-hidden">
          {pendingTasks.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm font-semibold text-[#e0e7e1]">
                No scheduled care tasks
              </p>
              {plants.length > 0 && (
                <button
                  type="button"
                  onClick={onOpenAddTask}
                  className="fg-btn-primary px-4 py-2 text-xs font-bold"
                >
                  Create Custom Care Task
                </button>
              )}
            </div>
          ) : (
            <ul className="divide-y divide-[var(--glass-border)]">
              {pendingTasks.map((task) => {
                const plant = plants.find((p) => p.id === task.plantId);
                const status = getReminderStatus(task.dueDate, false, today);

                return (
                  <li
                    key={task.id}
                    className="p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-white/[0.03] transition-colors"
                  >
                    <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                      {plant && (
                        <button
                          type="button"
                          onClick={() => onSelectPlant(plant)}
                          className="w-12 h-10 rounded-xl overflow-hidden border border-[var(--glass-border)] shrink-0"
                        >
                          <PlantImage src={plant.photoUrl} alt={plant.name} />
                        </button>
                      )}
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`rounded-lg px-2.5 py-0.5 text-xs font-semibold ${getTaskBadgeClasses(
                              task.type
                            )}`}
                          >
                            {task.type}
                          </span>
                          <span className="text-sm font-bold text-[#e0e7e1]">
                            {plant?.name || 'Plant'}
                          </span>
                          <StatusLabel status={status} />
                        </div>
                        <p className="text-xs font-mono text-[#e0e7e1]/60">
                          Due {formatReadableDate(task.dueDate)} ({getRelativeDueLabel(task.dueDate, today)})
                          {task.recurrenceDays > 0 && (
                            <span className="inline-flex items-center gap-1 ml-2 text-[#52b788]">
                              · <RefreshCw className="w-3 h-3" /> Repeats every {task.recurrenceDays}d
                            </span>
                          )}
                        </p>
                        {task.notes && (
                          <p className="text-xs text-[#e0e7e1]/75">{task.notes}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busyId === task.id}
                        onClick={() => handleComplete(task.id)}
                        className="inline-flex items-center gap-1.5 fg-btn-primary px-3.5 py-2 text-xs font-bold whitespace-nowrap"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{busyId === task.id ? 'Updating...' : 'Mark Completed'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditTask(task)}
                        className="fg-btn-secondary p-2"
                        aria-label="Edit care task"
                        title="Edit task"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={busyId === `del-${task.id}`}
                        onClick={() => handleDelete(task.id)}
                        className="rounded-xl border border-[#ef4444]/30 bg-[#ef4444]/10 p-2 text-[#fca5a5] hover:bg-[#ef4444]/20 transition-colors"
                        aria-label="Delete care task"
                        title="Delete task"
                      >
                        <Trash2 className="w-4 h-4" />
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
          <div className="px-5 py-3.5 border-b border-[var(--glass-border)] bg-white/[0.02] flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#e0e7e1]">Recorded Care History</span>
            <span className="rounded-lg bg-[#a78bfa]/15 border border-[#a78bfa]/25 px-2.5 py-0.5 text-xs font-mono font-medium text-[#c4b5fd]">
              History Log
            </span>
          </div>
          {filteredHistory.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#e0e7e1]/55">
              No completed care activities have been recorded yet.
            </div>
          ) : (
            <ul className="divide-y divide-[var(--glass-border)]">
              {filteredHistory.map((log) => {
                const plant = plants.find((p) => p.id === log.plantId);
                const isEditing = editingLogId === log.id;

                return (
                  <li
                    key={log.id}
                    className="px-5 py-3.5 flex flex-col gap-3 hover:bg-white/[0.03] transition-colors"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-11 h-9 rounded-xl overflow-hidden border border-[var(--glass-border)] shrink-0">
                          <PlantImage src={plant?.photoUrl} alt={plant?.name || 'Plant'} />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`rounded-lg px-2 py-0.5 text-[11px] font-semibold ${getTaskBadgeClasses(
                                log.type
                              )}`}
                            >
                              {log.type}
                            </span>
                            <p className="text-sm font-semibold text-[#e0e7e1] truncate">
                              {plant?.name || 'Plant'}
                            </p>
                          </div>
                          <p className="text-xs text-[#e0e7e1]/60 truncate mt-0.5">{log.notes}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <StatusLabel status="Completed" />
                        <span className="text-xs font-mono tabular-nums text-[#e0e7e1]/60">
                          {formatDateTime(log.completedAt)}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingLogId(log.id);
                            setEditLogType(log.type);
                            setEditLogDate(log.completedDate);
                            setEditLogNotes(log.notes);
                          }}
                          className="rounded-xl p-1.5 text-[#52b788] hover:bg-white/[0.08] hover:text-[#74e0ab]"
                          aria-label="Edit log entry"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteLog(log.id)}
                          className="rounded-xl p-1.5 text-[#e0e7e1]/55 hover:bg-[#ef4444]/15 hover:text-[#fca5a5]"
                          aria-label="Delete log entry"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {isEditing && (
                      <div className="rounded-xl border border-[var(--glass-border)] bg-white/[0.03] p-3 grid grid-cols-1 sm:grid-cols-4 gap-2 items-center">
                        <select
                          value={editLogType}
                          onChange={(e) => setEditLogType(e.target.value as CareTaskType)}
                          className="fg-input px-2.5 py-1.5 text-xs"
                        >
                          <option value="Watering">Watering</option>
                          {CARE_TASK_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                        <input
                          type="date"
                          value={editLogDate}
                          onChange={(e) => setEditLogDate(e.target.value)}
                          className="fg-input px-2.5 py-1.5 text-xs tabular-nums"
                        />
                        <input
                          type="text"
                          value={editLogNotes}
                          onChange={(e) => setEditLogNotes(e.target.value)}
                          className="fg-input px-2.5 py-1.5 text-xs"
                          placeholder="Notes"
                        />
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingLogId(null)}
                            className="fg-btn-secondary px-2.5 py-1 text-xs font-medium"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={busyId === `log-${log.id}`}
                            onClick={() => handleSaveLog(log.id)}
                            className="fg-btn-primary px-3 py-1.5 text-xs font-bold"
                          >
                            Save
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
