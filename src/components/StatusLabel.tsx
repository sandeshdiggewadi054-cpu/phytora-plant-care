import React from 'react';
import { AlertCircle, CalendarClock, CheckCircle2, Clock } from 'lucide-react';
import type { ReminderStatus } from '../types';

export function StatusLabel({ status }: { status: ReminderStatus }) {
  if (status === 'Overdue') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ef4444]/15 border border-[#ef4444]/30 px-2.5 py-0.5 text-xs font-semibold text-[#fca5a5] whitespace-nowrap">
        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
        <span>Overdue</span>
      </span>
    );
  }
  if (status === 'Due Today') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#fbbf24]/15 border border-[#fbbf24]/30 px-2.5 py-0.5 text-xs font-semibold text-[#fcd34d] whitespace-nowrap">
        <Clock className="w-3.5 h-3.5 shrink-0" />
        <span>Due Today</span>
      </span>
    );
  }
  if (status === 'Completed') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#52b788]/15 border border-[#52b788]/30 px-2.5 py-0.5 text-xs font-semibold text-[#74e0ab] whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>Completed</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#52b788]/15 border border-[#52b788]/30 px-2.5 py-0.5 text-xs font-semibold text-[#74e0ab] whitespace-nowrap">
      <CalendarClock className="w-3.5 h-3.5 shrink-0" />
      <span>Upcoming</span>
    </span>
  );
}
