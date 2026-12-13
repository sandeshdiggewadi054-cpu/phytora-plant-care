import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { CARE_TASK_TYPES, type CareTask, type CareTaskType, type Plant } from '../types';
import { toLocalDateString } from '../utils/dates';

interface CareTaskModalProps {
  isOpen: boolean;
  plants: Plant[];
  initialTask?: CareTask | null;
  defaultPlantId?: string;
  defaultDate?: string;
  onClose: () => void;
  onSave: (
    payload: {
      plantId: string;
      type: CareTaskType;
      dueDate: string;
      recurrenceDays: number;
      notes: string;
    },
    existingId?: string
  ) => Promise<void>;
}

export function CareTaskModal({
  isOpen,
  plants,
  initialTask,
  defaultPlantId,
  defaultDate,
  onClose,
  onSave,
}: CareTaskModalProps) {
  const [plantId, setPlantId] = useState('');
  const [type, setType] = useState<CareTaskType>('Fertilizer application');
  const [dueDate, setDueDate] = useState(toLocalDateString());
  const [isRecurring, setIsRecurring] = useState(true);
  const [recurrenceDays, setRecurrenceDays] = useState(30);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (initialTask) {
      setPlantId(initialTask.plantId);
      setType(initialTask.type);
      setDueDate(initialTask.dueDate);
      setIsRecurring(initialTask.recurrenceDays > 0);
      setRecurrenceDays(initialTask.recurrenceDays > 0 ? initialTask.recurrenceDays : 30);
      setNotes(initialTask.notes);
    } else {
      setPlantId(defaultPlantId || plants[0]?.id || '');
      setType('Fertilizer application');
      setDueDate(defaultDate || toLocalDateString());
      setIsRecurring(true);
      setRecurrenceDays(30);
      setNotes('');
    }
    setError('');
  }, [isOpen, initialTask, defaultPlantId, defaultDate, plants]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!plantId) {
      setError('Please select a plant first.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave(
        {
          plantId,
          type,
          dueDate,
          recurrenceDays: isRecurring ? Math.max(1, recurrenceDays) : 0,
          notes: notes.trim(),
        },
        initialTask?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save care task.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="care-task-modal-title"
    >
      <div className="w-full max-w-lg fg-glass-modal overflow-hidden fg-panel-enter">
        <div className="flex items-center justify-between border-b border-[var(--glass-border)] bg-[#111914]/90 px-6 py-4">
          <h2 id="care-task-modal-title" className="text-lg font-bold text-[#e0e7e1]">
            {initialTask ? 'Edit Care Task' : 'Schedule Care Task'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-[#e0e7e1]/60 hover:bg-white/[0.08] hover:text-[#e0e7e1] transition-colors"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="rounded-xl border border-[#ef4444]/30 bg-[#ef4444]/15 px-4 py-2 text-xs text-[#fca5a5]">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#e0e7e1]/85 mb-1">
              Select Plant
            </label>
            <select
              value={plantId}
              onChange={(e) => setPlantId(e.target.value)}
              className="w-full fg-input px-3.5 py-2.5 text-sm"
            >
              {plants.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.category})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#e0e7e1]/85 mb-1">
                Care Task Type
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as CareTaskType)}
                className="w-full fg-input px-3.5 py-2.5 text-sm"
              >
                {CARE_TASK_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#e0e7e1]/85 mb-1">
                Scheduled Date
              </label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full fg-input px-3.5 py-2.5 text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="rounded-xl border border-[var(--glass-border)] bg-white/[0.03] p-3.5 space-y-2.5">
            <label className="flex items-center gap-2 text-sm font-medium text-[#e0e7e1] cursor-pointer">
              <input
                type="checkbox"
                checked={isRecurring}
                onChange={(e) => setIsRecurring(e.target.checked)}
                className="h-4 w-4 rounded border-[var(--glass-border-strong)] accent-[#52b788]"
              />
              <span>Automatically reschedule after completion</span>
            </label>
            {isRecurring && (
              <div className="flex items-center gap-2 pl-6">
                <span className="text-xs text-[#e0e7e1]/65">Repeat every</span>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={recurrenceDays}
                  onChange={(e) => setRecurrenceDays(Math.max(1, Number(e.target.value) || 14))}
                  className="w-20 fg-input px-2.5 py-1 text-sm tabular-nums"
                />
                <span className="text-xs text-[#e0e7e1]/65">days</span>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-[#e0e7e1]/85 mb-1">
              Care Notes
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Dosage instructions, pruning target, soil mix details..."
              className="w-full fg-input px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[var(--glass-border)]">
            <button
              type="button"
              onClick={onClose}
              className="fg-btn-secondary px-4 py-2 text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || plants.length === 0}
              className="fg-btn-primary px-5 py-2 text-sm font-bold disabled:opacity-60"
            >
              {saving ? 'Saving...' : initialTask ? 'Save Changes' : 'Schedule Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
