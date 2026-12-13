import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Brain,
  CalendarClock,
  MessageSquare,
  Send,
  Trash2,
  User,
  Zap,
} from 'lucide-react';
import type {
  CareTask,
  ChatMessage,
  GeminiChatRoleMode,
  Plant,
} from '../types';

interface GeminiChatViewProps {
  gardenerName: string;
  plants: Plant[];
  careTasks: CareTask[];
  careLogsCount: number;
  growthEntriesCount: number;
}

const ROLE_MODES: Array<{
  id: GeminiChatRoleMode;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'general',
    label: 'General Botanist',
    subtitle: 'gemini-4-hydrogen · Balanced plant care',
    icon: MessageSquare,
  },
  {
    id: 'fast',
    label: 'Fast Tip',
    subtitle: 'gemini-3.1-flash-lite · Instant concise answers',
    icon: Zap,
  },
  {
    id: 'deep_diagnosis',
    label: 'Deep Diagnosis',
    subtitle: 'gemini-4-hydrogen (XHIGH) · Root-cause symptom analysis',
    icon: Brain,
  },
  {
    id: 'care_planner',
    label: 'Care Planner',
    subtitle: 'gemini-4-hydrogen (HIGH) · Custom routines & schedules',
    icon: CalendarClock,
  },
];

export function GeminiChatView({
  gardenerName,
  plants,
  careTasks,
  careLogsCount,
  growthEntriesCount,
}: GeminiChatViewProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [mode, setMode] = useState<GeminiChatRoleMode>('general');
  const [sending, setSending] = useState(false);
  const threadEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;

    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}-u`,
      role: 'user',
      text,
      mode,
      timestamp: new Date().toISOString(),
    };

    const historyForApi = messages
      .filter((m) => !m.error)
      .map((m) => ({
        role: m.role === 'user' ? ('user' as const) : ('model' as const),
        text: m.text,
      }));

    setMessages((prev) => [...prev, userMsg]);
    if (!textOverride) setInput('');
    setSending(true);

    try {
      const gardenContext = {
        gardenerName: gardenerName || 'PHYTORA Gardener',
        plants: plants.map((p) => ({
          name: p.name,
          scientificName: p.scientificName,
          category: p.category,
          wateringFrequencyDays: p.wateringFrequencyDays,
          lastWateredDate: p.lastWateredDate,
          nextWateringDate: p.nextWateringDate,
          sunlight: p.sunlight,
          soilType: p.soilType,
          notes: p.notes,
        })),
        pendingTasks: careTasks
          .filter((t) => !t.completed)
          .map((t) => ({
            plantName: plants.find((p) => p.id === t.plantId)?.name || 'Plant',
            type: t.type,
            dueDate: t.dueDate,
            notes: t.notes,
          })),
        careLogsCount,
        growthEntriesCount,
      };

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          history: historyForApi,
          mode,
          gardenContext,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gemini request failed.');
      }

      const assistantMsg: ChatMessage = {
        id: `msg-${Date.now()}-a`,
        role: 'assistant',
        text: data.reply,
        mode,
        modelUsed: data.modelUsed,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      const errMsg: ChatMessage = {
        id: `msg-${Date.now()}-e`,
        role: 'assistant',
        text:
          err instanceof Error
            ? err.message
            : 'Unable to reach Gemini right now.',
        mode,
        timestamp: new Date().toISOString(),
        error: true,
      };
      setMessages((prev) => [...prev, errMsg]);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage();
  };

  const activeRole = ROLE_MODES.find((r) => r.id === mode) || ROLE_MODES[0];

  const suggestedPrompts =
    plants.length > 0
      ? [
          `Which of my ${plants.length} saved plants need watering or care soonest?`,
          `Diagnose why ${plants[0].name} might get yellow leaf tips and how to prevent it.`,
          `Build a weekly care checklist tailored to my saved plants.`,
        ]
      : [
          'What are the easiest low-light indoor plants for beginners?',
          'How do I tell the difference between overwatering and underwatering?',
          'What soil mix drains best for indoor potted herbs and succulents?',
        ];

  return (
    <div className="space-y-4 h-[calc(100vh-8rem)] flex flex-col">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#e0e7e1]">
            Gemini Botanist Assistant
          </h1>
          <p className="text-sm text-[#e0e7e1]/60">
            Multi-turn plant care advisor grounded in your actual saved plants and schedules
          </p>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={() => setMessages([])}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--glass-border)] bg-white/[0.03] px-3.5 py-2 text-xs font-medium text-[#e0e7e1]/75 hover:text-[#fca5a5] hover:border-[#ef4444]/30 hover:bg-[#ef4444]/15 transition-colors self-start sm:self-auto"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear Conversation</span>
          </button>
        )}
      </div>

      {/* Assistant Role Selector */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 shrink-0">
        {ROLE_MODES.map((item) => {
          const Icon = item.icon;
          const active = mode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setMode(item.id)}
              className={`rounded-2xl border p-3.5 text-left transition-all duration-200 backdrop-blur-md shadow-[var(--fg-shadow)] ${
                active
                  ? 'bg-[#52b788] border-[#52b788] text-[#0d120f]'
                  : 'bg-white/[0.03] border-[var(--glass-border)] text-[#e0e7e1] hover:border-[#52b788]/45 hover:bg-white/[0.06]'
              }`}
            >
              <div className="flex items-center gap-2">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="text-xs font-bold truncate">{item.label}</span>
              </div>
              <p
                className={`mt-1 text-[11px] font-mono truncate ${
                  active ? 'text-[#0d120f]/75' : 'text-[#e0e7e1]/55'
                }`}
              >
                {item.subtitle}
              </p>
            </button>
          );
        })}
      </div>

      {/* Scrollable Chat Thread */}
      <section className="flex-1 min-h-0 fg-card flex flex-col overflow-hidden">
        <div className="px-5 py-3 border-b border-[var(--glass-border)] bg-white/[0.02] flex items-center justify-between text-xs text-[#e0e7e1]/60 shrink-0">
          <span>
            Active Role: <strong className="text-[#e0e7e1]">{activeRole.label}</strong>{' '}
            <span className="font-mono text-[#52b788]">({activeRole.subtitle.split(' · ')[0]})</span>
          </span>
          <span className="font-mono tabular-nums">
            {plants.length} saved plant{plants.length === 1 ? '' : 's'} in context
          </span>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-lg mx-auto space-y-5 py-6">
              <div className="w-12 h-12 rounded-2xl bg-[#52b788]/15 border border-[#52b788]/25 flex items-center justify-center text-[#52b788]">
                <Bot className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-base font-bold text-[#e0e7e1]">
                  Ask anything about your garden
                </h2>
                <p className="text-xs text-[#e0e7e1]/60 leading-relaxed">
                  Your conversation maintains full multi-turn context and reads your live plant collection, watering dates, and care tasks directly from PHYTORA.
                </p>
              </div>
              <div className="w-full space-y-2">
                {suggestedPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => sendMessage(prompt)}
                    className="w-full text-left rounded-xl border border-[var(--glass-border)] bg-white/[0.03] px-4 py-2.5 text-xs font-medium text-[#e0e7e1]/85 hover:border-[#52b788]/50 hover:bg-white/[0.07] hover:text-white transition-colors"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && (
                    <div
                      className={`w-8 h-8 rounded-xl shrink-0 flex items-center justify-center border ${
                        msg.error
                          ? 'bg-[#ef4444]/15 border-[#ef4444]/30 text-[#fca5a5]'
                          : 'bg-[#52b788]/15 border-[#52b788]/25 text-[#52b788]'
                      }`}
                    >
                      <Bot className="w-4 h-4" />
                    </div>
                  )}

                  <div
                    className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      isUser
                        ? 'bg-[#52b788] text-[#0d120f] font-medium shadow-xs'
                        : msg.error
                          ? 'bg-[#ef4444]/15 border border-[#ef4444]/30 text-[#fca5a5]'
                          : 'bg-white/[0.04] border border-[var(--glass-border)] text-[#e0e7e1]/90'
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{msg.text}</p>
                    <p
                      className={`mt-1.5 text-[10px] font-mono tabular-nums ${
                        isUser
                          ? 'text-[#0d120f]/70'
                          : msg.error
                            ? 'text-[#fca5a5]/80'
                            : 'text-[#e0e7e1]/50'
                      }`}
                    >
                      {new Date(msg.timestamp).toLocaleTimeString('en-US', {
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                      {msg.modelUsed ? ` · ${msg.modelUsed}` : ''}
                    </p>
                  </div>

                  {isUser && (
                    <div className="w-8 h-8 rounded-xl bg-white/[0.06] border border-[var(--glass-border)] shrink-0 flex items-center justify-center text-[#52b788]">
                      <User className="w-4 h-4" />
                    </div>
                  )}
                </div>
              );
            })
          )}

          {sending && (
            <div className="flex gap-3 justify-start">
              <div className="w-8 h-8 rounded-xl bg-[#52b788]/15 border border-[#52b788]/25 flex items-center justify-center text-[#52b788]">
                <Bot className="w-4 h-4" />
              </div>
              <div className="rounded-2xl bg-white/[0.04] border border-[var(--glass-border)] px-4 py-3 text-xs font-mono text-[#e0e7e1]/65">
                Thinking with {activeRole.subtitle.split(' · ')[0]}...
              </div>
            </div>
          )}
          <div ref={threadEndRef} />
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-3 sm:p-4 border-t border-[var(--glass-border)] bg-white/[0.02] flex items-center gap-2.5 shrink-0"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about watering schedules, yellowing leaves, repotting, or soil..."
            className="fg-input flex-1 px-4 py-2.5 text-sm"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="fg-btn-primary inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-bold disabled:opacity-50 shrink-0"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </section>
    </div>
  );
}
