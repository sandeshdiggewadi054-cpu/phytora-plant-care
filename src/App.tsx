import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  Bell,
  BookOpen,
  Bot,
  Box,
  Calendar as CalendarIcon,
  Droplets,
  LayoutDashboard,
  LineChart,
  LogOut,
  Menu,
  Plus,
  Sprout,
  Wrench,
  X,
} from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { PhytoraLogo } from './components/BrandLogo';
import { CalendarView } from './components/CalendarView';
import { CareGuideView } from './components/CareGuideView';
import { CareTaskModal } from './components/CareTaskModal';
import { CareTasksView } from './components/CareTasksView';
import { DashboardView } from './components/DashboardView';
import { GeminiChatView } from './components/GeminiChatView';
import { GrowthTrackerView } from './components/GrowthTrackerView';
import { NotificationsPanel } from './components/NotificationsPanel';
import { PlantDetailModal } from './components/PlantDetailModal';
import { PlantFormModal } from './components/PlantFormModal';
import { PlantsView } from './components/PlantsView';
import { ThreeGardenView } from './components/ThreeGardenView';
import { WateringView } from './components/WateringView';
import { auth, googleProvider } from './lib/firebase';
import {
  addCareLogEntry,
  addGrowthEntryRecord,
  clearAllGardenRecords,
  completeCareTask,
  deletePlantAndRelated,
  ensureUserGardenInitialized,
  markUserNotificationsRead,
  recordWatering,
  removeCareGuideRecord,
  removeCareLogEntry,
  removeCareTask,
  removeGrowthEntryRecord,
  saveCareGuideRecord,
  saveCareTask,
  savePlantRecord,
  subscribeToUserGarden,
  updateCareLogEntry,
  updateGrowthEntryRecord,
  updateUserProfile,
} from './services/firestoreService';
import type {
  AppNotification,
  CareGuideEntry,
  CareLog,
  CareTask,
  CareTaskType,
  DatabaseState,
  DynamicCareLookupResult,
  Plant,
} from './types';
import { diffDaysFromToday, getRelativeDueLabel, toLocalDateString } from './utils/dates';

type NavTab =
  | 'dashboard'
  | 'plants'
  | 'watering'
  | 'care'
  | 'calendar'
  | 'growth'
  | 'guide'
  | '3d'
  | 'chat';

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'plants', label: 'My Plants', icon: Sprout },
  { id: 'watering', label: 'Watering', icon: Droplets },
  { id: 'care', label: 'Care Tasks', icon: Wrench },
  { id: 'calendar', label: 'Calendar', icon: CalendarIcon },
  { id: 'growth', label: 'Growth Tracker', icon: LineChart },
  { id: 'guide', label: 'Care Guide', icon: BookOpen },
  { id: '3d', label: '3D Garden', icon: Box },
  { id: 'chat', label: 'AI Botanist', icon: Bot },
];

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState('');

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [state, setState] = useState<DatabaseState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Modals & Drawers
  const [plantFormOpen, setPlantFormOpen] = useState(false);
  const [editingPlant, setEditingPlant] = useState<Plant | null>(null);
  const [plantPrefill, setPlantPrefill] = useState<Partial<Plant> | null>(null);
  const [selectedPlantId, setSelectedPlantId] = useState<string | null>(null);
  const [careTaskModalOpen, setCareTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<CareTask | null>(null);
  const [careTaskDefaultPlantId, setCareTaskDefaultPlantId] = useState<string | undefined>(undefined);
  const [careTaskDefaultDate, setCareTaskDefaultDate] = useState<string | undefined>(undefined);
  const [growthInitialPlantId, setGrowthInitialPlantId] = useState<string | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(
      auth,
      (firebaseUser) => {
        setUser(firebaseUser);
        setAuthReady(true);
        if (!firebaseUser) {
          setState(null);
          setSelectedPlantId(null);
          setLoading(false);
        }
      },
      (err) => {
        setAuthError(err.message || 'Authentication check failed.');
        setAuthReady(true);
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);

  const connectUserGarden = useCallback(async (firebaseUser: User) => {
    setLoading(true);
    setError('');
    try {
      await ensureUserGardenInitialized(firebaseUser);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to initialize your PHYTORA cloud garden.'
      );
      setLoading(false);
    }
  }, []);

  // Subscribe to per-user Firestore collections whenever signed in
  useEffect(() => {
    if (!authReady || !user) return;

    let cancelled = false;
    let unsubGarden: (() => void) | undefined;

    (async () => {
      await connectUserGarden(user);
      if (cancelled) return;
      unsubGarden = subscribeToUserGarden(
        user.uid,
        (nextState) => {
          setState(nextState);
          setLoading(false);
          setError('');
        },
        (err) => {
          setError(err.message || 'Failed to sync your garden from Firestore.');
          setLoading(false);
        }
      );
    })();

    return () => {
      cancelled = true;
      if (unsubGarden) unsubGarden();
    };
  }, [authReady, user, connectUserGarden]);

  const handleSignInGoogle = async () => {
    setAuthError('');
    await signInWithPopup(auth, googleProvider);
  };

  const handleSignOut = async () => {
    setMobileMenuOpen(false);
    await signOut(auth);
  };

  const today = toLocalDateString();

  // Derive live notifications from reminder DB
  const notifications = useMemo<AppNotification[]>(() => {
    if (!state) return [];
    const readSet = new Set(state.readNotificationIds || []);
    const list: AppNotification[] = [];

    for (const p of state.plants) {
      const diff = diffDaysFromToday(p.nextWateringDate, today);
      if (diff < 0) {
        const id = `notif-water-${p.id}-${p.nextWateringDate}`;
        list.push({
          id,
          kind: 'overdue_watering',
          title: `Overdue Watering · ${p.name}`,
          message: `Watering was due ${getRelativeDueLabel(p.nextWateringDate, today)}.`,
          plantId: p.id,
          date: p.nextWateringDate,
          severity: 'urgent',
          read: readSet.has(id),
        });
      } else if (diff === 0) {
        const id = `notif-water-${p.id}-${p.nextWateringDate}`;
        list.push({
          id,
          kind: 'due_watering',
          title: `Water Today · ${p.name}`,
          message: `Scheduled every ${p.wateringFrequencyDays} days.`,
          plantId: p.id,
          date: p.nextWateringDate,
          severity: 'due',
          read: readSet.has(id),
        });
      }
    }

    for (const t of state.careTasks) {
      if (t.completed) continue;
      const plant = state.plants.find((p) => p.id === t.plantId);
      if (!plant) continue;
      const diff = diffDaysFromToday(t.dueDate, today);
      if (diff < 0) {
        const id = `notif-task-${t.id}-${t.dueDate}`;
        list.push({
          id,
          kind: 'overdue_care',
          title: `Overdue ${t.type} · ${plant.name}`,
          message: t.notes || `Scheduled ${getRelativeDueLabel(t.dueDate, today)}.`,
          plantId: plant.id,
          taskId: t.id,
          date: t.dueDate,
          severity: 'urgent',
          read: readSet.has(id),
        });
      } else if (diff === 0) {
        const id = `notif-task-${t.id}-${t.dueDate}`;
        list.push({
          id,
          kind: 'due_care',
          title: `${t.type} Due Today · ${plant.name}`,
          message: t.notes || 'Scheduled for today.',
          plantId: plant.id,
          taskId: t.id,
          date: t.dueDate,
          severity: 'due',
          read: readSet.has(id),
        });
      } else if (diff <= 3) {
        const id = `notif-task-${t.id}-${t.dueDate}`;
        list.push({
          id,
          kind: 'upcoming_care',
          title: `Upcoming ${t.type} · ${plant.name}`,
          message: `Scheduled ${getRelativeDueLabel(t.dueDate, today)}.`,
          plantId: plant.id,
          taskId: t.id,
          date: t.dueDate,
          severity: 'upcoming',
          read: readSet.has(id),
        });
      }
    }

    const order = { urgent: 0, due: 1, upcoming: 2 };
    return list.sort((a, b) => order[a.severity] - order[b.severity] || a.date.localeCompare(b.date));
  }, [state, today]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  // Firestore Mutations (strictly scoped to signed-in user.uid)
  const handleUpdateProfile = async (updates: { name?: string; location?: string }) => {
    if (!user) return;
    await updateUserProfile(user.uid, {
      displayName: updates.name,
      location: updates.location,
    });
  };

  const handleSavePlant = async (payload: Partial<Plant>, existingId?: string) => {
    if (!user || !state) return;
    await savePlantRecord(user.uid, payload, state.plants, state.careGuides, existingId);
  };

  const handleDeletePlant = async (plantId: string) => {
    if (!user || !state) return;
    await deletePlantAndRelated(
      user.uid,
      plantId,
      state.careTasks,
      state.careLogs,
      state.growthEntries
    );
    if (selectedPlantId === plantId) setSelectedPlantId(null);
  };

  const handleClearAll = async () => {
    if (!user || !state) return;
    await clearAllGardenRecords(
      user.uid,
      state.plants,
      state.careTasks,
      state.careLogs,
      state.growthEntries
    );
    setSelectedPlantId(null);
  };

  const handleWaterPlant = async (plantId: string) => {
    if (!user || !state) return;
    const target = state.plants.find((p) => p.id === plantId);
    if (!target) return;
    await recordWatering(user.uid, target);
  };

  const handleUpdateFrequency = async (plantId: string, days: number) => {
    if (!user || !state) return;
    await savePlantRecord(
      user.uid,
      { wateringFrequencyDays: days },
      state.plants,
      state.careGuides,
      plantId
    );
  };

  const handleRefreshPlantCare = async (plant: Plant) => {
    if (!user || !state) return;
    const res = await fetch('/api/plants/care-lookup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: plant.name,
        scientificName: plant.scientificName,
      }),
    });
    const data = (await res.json()) as DynamicCareLookupResult & { error?: string };
    if (!res.ok) {
      throw new Error(data.error || 'Could not look up care information.');
    }
    if (!data.identified) {
      throw new Error(
        data.message || `No matching botanical record found for "${plant.name}".`
      );
    }

    await savePlantRecord(
      user.uid,
      {
        name: plant.name,
        scientificName: data.scientificName || plant.scientificName,
        photoUrl: plant.photoUrl || data.photoUrl,
        wateringGuidance: data.wateringSummary || plant.wateringGuidance,
        fertilizerGuidance: data.fertilizer || plant.fertilizerGuidance,
        temperaturePreference: data.temperaturePreference || plant.temperaturePreference,
        humidityPreference: data.humidityPreference || plant.humidityPreference,
        careInstructions: data.careInstructions || data.description || plant.careInstructions,
        commonProblems:
          data.commonProblems.length > 0 ? data.commonProblems : plant.commonProblems,
        careTips: data.beginnerTips.length > 0 ? data.beginnerTips : plant.careTips,
        careSources: data.sources.length > 0 ? data.sources : plant.careSources,
        careStatus: data.careStatus,
      },
      state.plants,
      state.careGuides,
      plant.id
    );
  };

  const handleSaveTask = async (
    payload: {
      plantId: string;
      type: CareTaskType;
      dueDate: string;
      recurrenceDays: number;
      notes: string;
    },
    existingId?: string
  ) => {
    if (!user) return;
    await saveCareTask(user.uid, payload, existingId);
  };

  const handleCompleteTask = async (taskId: string) => {
    if (!user || !state) return;
    const task = state.careTasks.find((t) => t.id === taskId);
    if (!task) return;
    await completeCareTask(user.uid, task, state.careTasks);
  };

  const handleDeleteTask = async (taskId: string) => {
    if (!user) return;
    await removeCareTask(user.uid, taskId);
  };

  const handleCreateLog = async (payload: {
    plantId: string;
    type: CareTaskType;
    completedDate: string;
    notes: string;
  }) => {
    if (!user) return;
    await addCareLogEntry(user.uid, payload);
  };

  const handleUpdateLog = async (logId: string, payload: Partial<CareLog>) => {
    if (!user || !state) return;
    const existing = state.careLogs.find((l) => l.id === logId);
    await updateCareLogEntry(user.uid, logId, payload, existing);
  };

  const handleDeleteLog = async (logId: string) => {
    if (!user) return;
    await removeCareLogEntry(user.uid, logId);
  };

  const handleAddGrowth = async (payload: {
    plantId: string;
    photoUrl: string;
    date: string;
    heightCm?: number;
    notes: string;
  }) => {
    if (!user) return;
    await addGrowthEntryRecord(user.uid, payload);
  };

  const handleUpdateGrowth = async (
    entryId: string,
    payload: {
      photoUrl?: string;
      date?: string;
      heightCm?: number | null;
      notes?: string;
    }
  ) => {
    if (!user) return;
    await updateGrowthEntryRecord(user.uid, entryId, payload);
  };

  const handleDeleteGrowth = async (entryId: string) => {
    if (!user) return;
    await removeGrowthEntryRecord(user.uid, entryId);
  };

  const handleCreateGuide = async (payload: Partial<CareGuideEntry>) => {
    if (!user) return;
    await saveCareGuideRecord(user.uid, payload);
  };

  const handleUpdateGuide = async (id: string, payload: Partial<CareGuideEntry>) => {
    if (!user) return;
    await saveCareGuideRecord(user.uid, payload, id);
  };

  const handleDeleteGuide = async (id: string) => {
    if (!user) return;
    await removeCareGuideRecord(user.uid, id);
  };

  const handleMarkNotificationsRead = async (ids: string[]) => {
    if (!user || !state) return;
    await markUserNotificationsRead(user.uid, state.readNotificationIds, ids);
  };

  const selectedPlant = useMemo(() => {
    if (!state || !selectedPlantId) return null;
    return state.plants.find((p) => p.id === selectedPlantId) || null;
  }, [state, selectedPlantId]);

  const currentNavLabel =
    NAV_ITEMS.find((item) => item.id === activeTab)?.label || 'Dashboard';

  const openAddPlant = (prefill?: Partial<Plant>) => {
    setEditingPlant(null);
    setPlantPrefill(prefill || null);
    setPlantFormOpen(true);
  };

  const openAddTask = (plantId?: string, date?: string) => {
    setEditingTask(null);
    setCareTaskDefaultPlantId(plantId);
    setCareTaskDefaultDate(date);
    setCareTaskModalOpen(true);
  };

  const openEditTask = (task: CareTask) => {
    setEditingTask(task);
    setCareTaskDefaultPlantId(task.plantId);
    setCareTaskDefaultDate(task.dueDate);
    setCareTaskModalOpen(true);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="fg-card px-6 py-4 flex items-center gap-3 text-sm font-medium text-[#e0e7e1]">
          <PhytoraLogo className="w-8 h-8" />
          <span>Loading PHYTORA...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthGate onSignInGoogle={handleSignInGoogle} errorMessage={authError} />;
  }

  const accountLabel = state?.profile.name || user.email || 'Personal Garden';

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden text-[#e0e7e1] flex flex-col lg:grid lg:grid-cols-[280px_1fr] p-3 gap-3">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col fg-glass-sidebar p-6 overflow-hidden">
        <div className="flex items-center gap-3 mb-10">
          <PhytoraLogo className="w-10 h-10 shrink-0" />
          <div className="min-w-0">
            <span className="block text-lg font-extrabold tracking-[-0.04em] text-[#e0e7e1] whitespace-nowrap">
              PHYTORA
            </span>
            <span className="block text-[11px] font-mono text-[#e0e7e1]/55 whitespace-nowrap">
              Smart Plant Assistant
            </span>
          </div>
        </div>

        <nav className="flex-1 space-y-2 overflow-y-auto pr-1" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 rounded-xl px-4 py-3 text-[0.9rem] font-medium transition-all duration-200 whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#52b788] text-[#0d120f] font-bold shadow-[0_6px_18px_-6px_rgba(82,183,136,0.5)]'
                    : 'text-[#e0e7e1]/60 hover:bg-white/5 hover:text-[#e0e7e1]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="pt-6 mt-4 border-t border-[var(--glass-border)] space-y-3 text-xs text-[#e0e7e1]/60">
          <div>
            <p className="font-semibold text-[#e0e7e1] truncate">
              {state ? `${state.plants.length} plants tracked` : 'Syncing garden...'}
            </p>
            <p className="mt-0.5 tabular-nums truncate">
              {unreadCount} active alert{unreadCount === 1 ? '' : 's'}
            </p>
          </div>
          <div className="pt-2 border-t border-[var(--glass-border)] space-y-2.5">
            <span className="block truncate text-[11px] font-medium text-[#e0e7e1]/65" title={user.email || ''}>
              {accountLabel}
            </span>
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full inline-flex items-center justify-center gap-1.5 fg-btn-secondary px-3 py-1.5 text-xs cursor-pointer"
              title="Sign out or switch account"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer Navigation */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[84vw] bg-[#101713]/95 backdrop-blur-xl h-full border-r border-[var(--glass-border-strong)] flex flex-col z-10 shadow-[var(--fg-shadow-md)]">
            <div className="px-5 py-4 border-b border-[var(--glass-border)] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <PhytoraLogo className="w-8 h-8" />
                <span className="text-base font-extrabold tracking-tight text-[#e0e7e1]">PHYTORA</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl p-1.5 text-[#e0e7e1]/65 hover:bg-white/10 hover:text-[#e0e7e1] transition-colors"
                aria-label="Close navigation menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1.5 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-200 ${
                      active
                        ? 'bg-[#52b788] text-[#0d120f] font-bold'
                        : 'text-[#e0e7e1]/65 hover:bg-white/5 hover:text-[#e0e7e1]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-[var(--glass-border)] flex items-center justify-between gap-2 text-xs">
              <span className="truncate text-[#e0e7e1] font-medium">{accountLabel}</span>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1 fg-btn-secondary px-2.5 py-1 text-xs shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="min-w-0 flex-1 flex flex-col lg:grid lg:grid-rows-[auto_1fr] gap-3 lg:overflow-hidden">
        {/* Top Bar */}
        <header className="sticky top-3 z-20 lg:static fg-glass-topbar px-4 sm:px-8 h-16 sm:h-[72px] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden rounded-xl p-2 text-[#52b788] hover:bg-white/5 transition-colors"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 lg:hidden shrink-0">
              <PhytoraLogo className="w-7 h-7" />
            </div>
            <span className="text-xl sm:text-2xl font-extrabold tracking-[-0.03em] text-[#e0e7e1] truncate">
              {currentNavLabel}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setNotificationsOpen(true)}
              className="relative fg-btn-secondary inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm cursor-pointer"
              aria-label={`Notifications (${unreadCount} unread)`}
            >
              <Bell className="w-4 h-4 text-[#52b788]" />
              <span className="hidden sm:inline">Notifications</span>
              {unreadCount > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#ef4444] text-[10px] font-bold text-white flex items-center justify-center tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => openAddPlant()}
              className="inline-flex items-center gap-1.5 fg-btn-primary px-4 py-2 text-xs sm:text-sm whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Plant</span>
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 lg:overflow-y-auto px-0.5 pb-6 fg-panel-enter">
          <div className="max-w-[1400px] w-full mx-auto">
          {loading ? (
            <div className="space-y-4">
              <div className="h-44 fg-card" />
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="h-28 fg-card" />
                ))}
              </div>
              <div className="h-80 fg-card" />
            </div>
          ) : error || !state ? (
            <div className="fg-card border-[#ef4444]/30 p-8 text-center space-y-3">
              <p className="text-base font-semibold text-[#fca5a5]">
                Unable to load your PHYTORA garden
              </p>
              <p className="text-sm text-[#e0e7e1]/65">{error}</p>
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => user && connectUserGarden(user)}
                  className="fg-btn-primary px-4 py-2 text-sm"
                >
                  Retry
                </button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="fg-btn-secondary px-4 py-2 text-sm"
                >
                  Sign Out
                </button>
              </div>
            </div>
          ) : (
            <>
              {activeTab === 'dashboard' && (
                <DashboardView
                  state={state}
                  onQuickAddPlant={() => openAddPlant()}
                  onWaterPlant={handleWaterPlant}
                  onCompleteTask={handleCompleteTask}
                  onCreateLog={handleCreateLog}
                  onUpdateLog={handleUpdateLog}
                  onDeleteLog={handleDeleteLog}
                  onSelectPlant={(plant) => setSelectedPlantId(plant.id)}
                  onNavigate={(tab) => setActiveTab(tab)}
                  onUpdateProfile={handleUpdateProfile}
                />
              )}

              {activeTab === 'plants' && (
                <PlantsView
                  plants={state.plants}
                  onAddPlant={() => openAddPlant()}
                  onEditPlant={(plant) => {
                    setEditingPlant(plant);
                    setPlantPrefill(null);
                    setPlantFormOpen(true);
                  }}
                  onDeletePlant={handleDeletePlant}
                  onClearAll={handleClearAll}
                  onSelectPlant={(plant) => setSelectedPlantId(plant.id)}
                  onWaterPlant={handleWaterPlant}
                />
              )}

              {activeTab === 'watering' && (
                <WateringView
                  plants={state.plants}
                  careLogs={state.careLogs}
                  onWaterPlant={handleWaterPlant}
                  onUpdateFrequency={handleUpdateFrequency}
                  onDeleteLog={handleDeleteLog}
                  onSelectPlant={(plant) => setSelectedPlantId(plant.id)}
                />
              )}

              {activeTab === 'care' && (
                <CareTasksView
                  plants={state.plants}
                  tasks={state.careTasks}
                  careLogs={state.careLogs}
                  onOpenAddTask={() => openAddTask()}
                  onEditTask={openEditTask}
                  onCompleteTask={handleCompleteTask}
                  onDeleteTask={handleDeleteTask}
                  onUpdateLog={handleUpdateLog}
                  onDeleteLog={handleDeleteLog}
                  onSelectPlant={(plant) => setSelectedPlantId(plant.id)}
                />
              )}

              {activeTab === 'calendar' && (
                <CalendarView
                  plants={state.plants}
                  tasks={state.careTasks}
                  careLogs={state.careLogs}
                  onWaterPlant={handleWaterPlant}
                  onCompleteTask={handleCompleteTask}
                  onEditTask={openEditTask}
                  onDeleteTask={handleDeleteTask}
                  onDeleteLog={handleDeleteLog}
                  onAddTaskForDate={(date) => openAddTask(undefined, date)}
                  onSelectPlant={(plant) => setSelectedPlantId(plant.id)}
                />
              )}

              {activeTab === 'growth' && (
                <GrowthTrackerView
                  plants={state.plants}
                  growthEntries={state.growthEntries}
                  initialPlantId={growthInitialPlantId}
                  onAddEntry={handleAddGrowth}
                  onUpdateEntry={handleUpdateGrowth}
                  onDeleteEntry={handleDeleteGrowth}
                />
              )}

              {activeTab === 'guide' && (
                <CareGuideView
                  guides={state.careGuides}
                  onAddPlantFromGuide={(prefill) => openAddPlant(prefill)}
                  onCreateGuide={handleCreateGuide}
                  onUpdateGuide={handleUpdateGuide}
                  onDeleteGuide={handleDeleteGuide}
                />
              )}

              {activeTab === '3d' && (
                <ThreeGardenView
                  plants={state.plants}
                  onWaterPlant={handleWaterPlant}
                  onAddPlant={() => openAddPlant()}
                  onSelectPlantDetail={(plant) => setSelectedPlantId(plant.id)}
                />
              )}

              {activeTab === 'chat' && (
                <GeminiChatView
                  gardenerName={state.profile.name}
                  plants={state.plants}
                  careTasks={state.careTasks}
                  careLogsCount={state.careLogs.length}
                  growthEntriesCount={state.growthEntries.length}
                />
              )}
            </>
          )}
          </div>
        </main>
      </div>

      {/* Modals & Drawers */}
      <PlantFormModal
        isOpen={plantFormOpen}
        initialPlant={editingPlant}
        prefill={plantPrefill}
        careGuides={state?.careGuides || []}
        onClose={() => {
          setPlantFormOpen(false);
          setEditingPlant(null);
          setPlantPrefill(null);
        }}
        onSave={handleSavePlant}
      />

      {state && (
        <>
          <PlantDetailModal
            plant={selectedPlant}
            tasks={state.careTasks}
            growthEntries={state.growthEntries}
            onClose={() => setSelectedPlantId(null)}
            onWater={handleWaterPlant}
            onEdit={(plant) => {
              setEditingPlant(plant);
              setPlantPrefill(null);
              setPlantFormOpen(true);
            }}
            onDelete={handleDeletePlant}
            onOpenGrowth={(plantId) => {
              setGrowthInitialPlantId(plantId);
              setActiveTab('growth');
            }}
            onAddCareTask={(plantId) => openAddTask(plantId)}
            onRefreshPlantCare={handleRefreshPlantCare}
          />

          <CareTaskModal
            isOpen={careTaskModalOpen}
            plants={state.plants}
            initialTask={editingTask}
            defaultPlantId={careTaskDefaultPlantId}
            defaultDate={careTaskDefaultDate}
            onClose={() => {
              setCareTaskModalOpen(false);
              setEditingTask(null);
            }}
            onSave={handleSaveTask}
          />

          <NotificationsPanel
            isOpen={notificationsOpen}
            notifications={notifications}
            onClose={() => setNotificationsOpen(false)}
            onMarkRead={handleMarkNotificationsRead}
            onWaterPlant={async (plantId, notifId) => {
              await handleWaterPlant(plantId);
              await handleMarkNotificationsRead([notifId]);
            }}
            onCompleteTask={async (taskId, notifId) => {
              await handleCompleteTask(taskId);
              await handleMarkNotificationsRead([notifId]);
            }}
          />
        </>
      )}
    </div>
  );
}
