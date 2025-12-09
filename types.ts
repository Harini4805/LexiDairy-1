
export enum ViewState {
  LANDING = 'LANDING',
  LIST = 'LIST',
  CREATE = 'CREATE',
  VIEW = 'VIEW',
  STATS = 'STATS',
  CALENDAR = 'CALENDAR',
  SETTINGS = 'SETTINGS',
  GOALS = 'GOALS',
  ARCHIVE = 'ARCHIVE',
  PRO_HOME = 'PRO_HOME',
  PRO_MEETINGS = 'PRO_MEETINGS',
  ADMIN_LOGIN = 'ADMIN_LOGIN',
  ADMIN_DASHBOARD = 'ADMIN_DASHBOARD'
}

export interface JournalAnalysis {
  title: string;
  refinedContent: string;
  tags: string[];
  mood: string;
  sentimentScore: number; // 0 to 100
  actionItems: string[];
}

export interface MediaItem {
  id: string;
  type: 'image' | 'video';
  url: string; // Base64 string for local storage
  name: string;
}

export interface JournalEntry {
  id: string;
  createdAt: number;
  rawContent: string; // The original spoken text
  analysis?: JournalAnalysis; // The AI enhanced data
  isFavorite?: boolean;
  isHidden?: boolean;
  isArchived?: boolean;
  reaction?: string;
  people?: string[];
  location?: string;
  media?: MediaItem[];
  folder?: string; // For Professional Mode organization
}

export type MoodType = 'Happy' | 'Sad' | 'Neutral' | 'Stressed' | 'Excited' | 'Productive' | 'Anxious';

export interface ChartDataPoint {
  date: string;
  score: number;
  mood: string;
}

export type Theme = 'light' | 'dark' | 'system';

export interface JournalTemplate {
  id: string;
  label: string;
  prompt: string;
  icon: string;
}

export interface MoodOption {
  label: string;
  emoji: string;
  color: string;        // Button styling
  calendarColor: string; // Calendar cell background
  textColor: string;    // Text color for badges
}

export interface Goal {
  id: string;
  text: string;
  completed: boolean;
  createdAt: number;
  target: number;
  progress: number;
  reminderTime?: number; // Timestamp for reminder
}

export interface Meeting {
  id: string;
  title: string;
  startTime: number;
  durationMinutes: number;
  location?: string;
  notes?: string;
  reminderEnabled?: boolean; // New: Trigger notification
}

export interface UserProfile {
  name: string;
  email: string;
  avatar?: string;
}