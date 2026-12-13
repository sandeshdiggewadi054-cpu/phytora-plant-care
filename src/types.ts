export type PlantCategory =
  | 'Indoor plants'
  | 'Outdoor plants'
  | 'Flowering plants'
  | 'Succulents'
  | 'Herbs'
  | 'Vegetables'
  | 'Trees';

export const PLANT_CATEGORIES: PlantCategory[] = [
  'Indoor plants',
  'Outdoor plants',
  'Flowering plants',
  'Succulents',
  'Herbs',
  'Vegetables',
  'Trees',
];

export type SunlightLevel =
  | 'Full sun (6+ hrs direct)'
  | 'Bright indirect light'
  | 'Partial shade'
  | 'Low to medium light';

export const SUNLIGHT_OPTIONS: SunlightLevel[] = [
  'Full sun (6+ hrs direct)',
  'Bright indirect light',
  'Partial shade',
  'Low to medium light',
];

export type CareTaskType =
  | 'Watering'
  | 'Fertilizer application'
  | 'Pruning'
  | 'Repotting'
  | 'Soil checking'
  | 'General maintenance';

export const CARE_TASK_TYPES: CareTaskType[] = [
  'Fertilizer application',
  'Pruning',
  'Repotting',
  'Soil checking',
  'General maintenance',
];

export type ReminderStatus = 'Overdue' | 'Due Today' | 'Upcoming' | 'Completed';

export interface CareSource {
  title: string;
  uri: string;
}

export type CareStatus = 'verified' | 'manual' | 'partial';

export interface Plant {
  id: string;
  ownerId?: string;
  name: string;
  scientificName: string;
  category: PlantCategory;
  photoUrl: string;
  dateAdded: string; // YYYY-MM-DD
  wateringFrequencyDays: number;
  lastWateredDate: string; // YYYY-MM-DD
  lastWateredTimestamp: string; // ISO string
  nextWateringDate: string; // YYYY-MM-DD
  sunlight: string;
  soilType: string;
  fertilizerFrequencyDays: number;
  notes: string;
  // Saved dynamic care guide fields
  wateringGuidance?: string;
  fertilizerGuidance?: string;
  temperaturePreference?: string;
  humidityPreference?: string;
  careInstructions?: string;
  commonProblems?: string[];
  careTips?: string[];
  careSources?: CareSource[];
  careStatus?: CareStatus;
}

export interface CareTask {
  id: string;
  ownerId?: string;
  plantId: string;
  type: CareTaskType;
  dueDate: string; // YYYY-MM-DD
  recurrenceDays: number; // 0 for one-time, >0 for recurring
  notes: string;
  completed: boolean;
  completedAt: string | null; // ISO timestamp
  createdAt: string; // ISO timestamp
}

export interface CareLog {
  id: string;
  ownerId?: string;
  plantId: string;
  type: CareTaskType;
  completedAt: string; // ISO timestamp
  completedDate: string; // YYYY-MM-DD
  notes: string;
}

export interface GrowthEntry {
  id: string;
  ownerId?: string;
  plantId: string;
  photoUrl: string;
  date: string; // YYYY-MM-DD
  heightCm?: number;
  notes: string;
  createdAt: string;
}

export interface UserProfile {
  name: string;
  location: string;
  seeded?: boolean;
}

export interface CareGuideEntry {
  id: string;
  ownerId?: string;
  name: string;
  scientificName: string;
  category: PlantCategory;
  photoUrl: string;
  description: string;
  wateringSummary: string;
  recommendedWateringDays: number;
  sunlight: string;
  soil: string;
  fertilizer: string;
  recommendedFertilizerDays: number;
  temperaturePreference?: string;
  humidityPreference?: string;
  careInstructions?: string;
  commonMistakes: string[];
  beginnerTips: string[];
  sources?: CareSource[];
  careStatus?: CareStatus;
}

export interface DatabaseState {
  profile: UserProfile;
  plants: Plant[];
  careTasks: CareTask[];
  careLogs: CareLog[];
  growthEntries: GrowthEntry[];
  careGuides: CareGuideEntry[];
  readNotificationIds: string[];
}

export interface AppNotification {
  id: string;
  kind: 'overdue_watering' | 'due_watering' | 'overdue_care' | 'due_care' | 'upcoming_care';
  title: string;
  message: string;
  plantId: string;
  taskId?: string;
  date: string;
  severity: 'urgent' | 'due' | 'upcoming';
  read: boolean;
}

export type GeminiChatRoleMode = 'general' | 'fast' | 'deep_diagnosis' | 'care_planner';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  mode: GeminiChatRoleMode;
  modelUsed?: string;
  timestamp: string;
  error?: boolean;
}

export interface PlantSuggestion {
  id: string;
  commonName: string;
  scientificName: string;
  photoUrl: string;
  source: 'local-guide' | 'inaturalist';
  rank?: string;
  wikipediaUrl?: string;
}

export interface DynamicCareLookupResult {
  identified: boolean;
  careStatus: CareStatus;
  message?: string;
  commonName: string;
  scientificName: string;
  category: PlantCategory;
  photoUrl: string;
  description: string;
  wateringSummary: string;
  recommendedWateringDays: number;
  sunlight: string;
  soil: string;
  fertilizer: string;
  recommendedFertilizerDays: number;
  temperaturePreference: string;
  humidityPreference: string;
  careInstructions: string;
  commonProblems: string[];
  beginnerTips: string[];
  sources: CareSource[];
}
