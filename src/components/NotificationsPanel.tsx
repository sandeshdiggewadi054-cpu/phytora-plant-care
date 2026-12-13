import React from 'react';
import {
  AlertCircle,
  Bell,
  Check,
  CheckCheck,
  Clock,
  Droplets,
  Sprout,
  X,
} from 'lucide-react';
import type { AppNotification } from '../types';
import { formatShortDate } from '../utils/dates';

interface NotificationsPanelProps {
  isOpen: boolean;
  notifications: AppNotification[];
  onClose: () => void;
  onMarkRead: (ids: string[]) => Promise<void>;
  onWaterPlant: (plantId: string, notifId: string) => Promise<void>;
  onCompleteTask: (taskId: string, notifId: string) => Promise<void>;
}

export function NotificationsPanel({
  isOpen,
  notifications,
  onClose,
  onMarkRead,
  onWaterPlant,
  onCompleteTask,
}: NotificationsPanelProps) {
  if (!isOpen) return null;

  const unreadIds = notifications.filter((n) => !n.read).map((n) => n.id);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Notification Centre"
    >
      <div className="w-full max-w-md bg-[#0f1612]/94 backdrop-blur-2xl h-full border-l border-[var(--glass-border-strong)] shadow-[var(--fg-shadow-md)] flex flex-col">
        <div className="px-5 py-4 border-b border-[var(--glass-border)] bg-[#111914]/90 backdrop-blur-md flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-[#52b788]/15 border border-[#52b788]/25 text-[#52b788] flex items-center justify-center">
              <Bell className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-base font-bold text-[#e0e7e1]">
                Notifications
              </h2>
              <p className="text-xs font-mono text-[#e0e7e1]/60 tabular-nums">
                {unreadIds.length} unread alert{unreadIds.length === 1 ? '' : 's'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {unreadIds.length > 0 && (
              <button
                type="button"
                onClick={() => onMarkRead(unreadIds)}
                className="inline-flex items-center gap-1 fg-btn-secondary px-2.5 py-1.5 text-xs font-medium"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Mark all read</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-1.5 text-[#e0e7e1]/60 hover:bg-white/[0.08] hover:text-[#e0e7e1] transition-colors"
              aria-label="Close notifications"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[var(--glass-border)]">
          {notifications.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <div className="w-11 h-11 rounded-xl bg-[#52b788]/15 border border-[#52b788]/25 text-[#52b788] flex items-center justify-center mx-auto">
                <Bell className="w-5 h-5" />
              </div>
              <p className="text-sm font-semibold text-[#e0e7e1]">No active alerts</p>
              <p className="text-xs text-[#e0e7e1]/60">
                Overdue tasks, today&apos;s watering, and upcoming care reminders appear here.
              </p>
            </div>
          ) : (
            notifications.map((notif) => {
              const isUrgent = notif.severity === 'urgent';
              const isDue = notif.severity === 'due';
              const isWater = notif.kind.includes('watering');
              const iconTone = isUrgent
                ? 'bg-[#ef4444]/15 text-[#fca5a5] border border-[#ef4444]/25'
                : isDue
                  ? 'bg-[#fbbf24]/15 text-[#fcd34d] border border-[#fbbf24]/25'
                  : isWater
                    ? 'bg-[#60a5fa]/15 text-[#93c5fd] border border-[#60a5fa]/25'
                    : 'bg-[#52b788]/15 text-[#74e0ab] border border-[#52b788]/25';
              return (
                <div
                  key={notif.id}
                  className={`p-4 space-y-2.5 transition-colors ${
                    notif.read ? 'bg-transparent opacity-65' : 'bg-white/[0.03]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        className={`mt-0.5 w-7 h-7 rounded-xl shrink-0 flex items-center justify-center ${iconTone}`}
                      >
                        {isUrgent ? (
                          <AlertCircle className="w-4 h-4" />
                        ) : isWater ? (
                          <Droplets className="w-4 h-4" />
                        ) : isDue ? (
                          <Clock className="w-4 h-4" />
                        ) : (
                          <Sprout className="w-4 h-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#e0e7e1]">
                          {notif.title}
                        </p>
                        <p className="text-xs text-[#e0e7e1]/75 mt-0.5">{notif.message}</p>
                        <p className="text-[11px] font-mono text-[#e0e7e1]/55 mt-1 tabular-nums">
                          {formatShortDate(notif.date)} · {notif.read ? 'Read' : 'Unread'}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pl-9">
                    {(notif.kind === 'overdue_watering' || notif.kind === 'due_watering') && (
                      <button
                        type="button"
                        onClick={() => onWaterPlant(notif.plantId, notif.id)}
                        className="inline-flex items-center gap-1 fg-btn-primary px-3 py-1.5 text-xs font-bold"
                      >
                        <Droplets className="w-3 h-3" />
                        <span>Water Now</span>
                      </button>
                    )}

                    {(notif.kind === 'overdue_care' || notif.kind === 'due_care') &&
                      notif.taskId && (
                        <button
                          type="button"
                          onClick={() => onCompleteTask(notif.taskId!, notif.id)}
                          className="inline-flex items-center gap-1 fg-btn-primary px-3 py-1.5 text-xs font-bold"
                        >
                          <Check className="w-3 h-3" />
                          <span>Complete Task</span>
                        </button>
                      )}

                    {!notif.read && (
                      <button
                        type="button"
                        onClick={() => onMarkRead([notif.id])}
                        className="fg-btn-secondary px-3 py-1.5 text-xs font-medium"
                      >
                        Dismiss
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
