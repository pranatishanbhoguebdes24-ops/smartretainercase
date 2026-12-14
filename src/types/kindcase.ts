export type RetainerType = 'Upper + Lower' | 'Upper Only' | 'Night Guard';

export type MainTab = 'home' | 'find' | 'progress' | 'settings';

export type ScreenView =
  | MainTab
  | 'onboarding'
  | 'case-pairing'
  | 'day-detail';

export interface DayRecord {
  id: string;
  weekdayShort: string;
  weekdayFull: string;
  dateLabel: string;
  decDayNumber: number | null;
  hoursWorn: number;
  sessionsCount: number;
  frozen: boolean;
  isToday?: boolean;
}

export interface SmilePhoto {
  id: string;
  month: string;
  monthIndex: string;
  imageUrl: string;
  alt: string;
  capturedAt: string;
}

export interface NotificationPrefs {
  mealTimer: boolean;
  lastCall: boolean;
  hygiene: boolean;
  lowBattery: boolean;
  outOfRange: boolean;
}

export interface ChildProfile {
  id: string;
  name: string;
  initial: string;
  retainerType: RetainerType;
  dailyGoalHours: number;
  battery: number;
  caseId: string;
  caseName: string;
  firmware: string;
  streakDays: number;
  bestStreak: number;
  freezesLeft: number;
  inMouth: boolean;
  todayHours: number;
  wornSecondsSession: number;
  inBoxSecondsSession: number;
  weeklyDays: DayRecord[];
  monthlyDaysMet: number;
  monthlyTotalDays: number;
  avgWearHours: number;
  smilePhotos: SmilePhoto[];
  lastSyncedSecondsAgo: number;
  lastLocationAgo: string;
  mealTimerMinutes: 30 | 45 | 60;
  quietHoursEnabled: boolean;
  quietHoursWindow: string;
  notifications: NotificationPrefs;
}

export interface MealTimerState {
  running: boolean;
  paused: boolean;
  remainingSeconds: number;
  totalSeconds: number;
}
