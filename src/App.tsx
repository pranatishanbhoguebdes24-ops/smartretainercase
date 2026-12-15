import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AppHeader } from './components/AppHeader';
import { BottomNav } from './components/BottomNav';
import { CasePairingView } from './components/CasePairingView';
import { DayDetailView } from './components/DayDetailView';
import { DeviceBridgeSheet } from './components/DeviceBridgeSheet';
import { FindCare } from './components/FindCare';
import { HomeDashboard } from './components/HomeDashboard';
import { OnboardingView } from './components/OnboardingView';
import { ProgressView } from './components/ProgressView';
import { SettingsView } from './components/SettingsView';
import { INITIAL_PROFILES } from './data/initialState';
import {
  BleHistoryDay,
  ParsedAppData,
  useEsp32Bridge,
} from './hooks/useEsp32Bridge';
import {
  ChildProfile,
  DayRecord,
  MainTab,
  MealTimerState,
  NotificationPrefs,
  RetainerType,
  ScreenView,
  SmilePhoto,
} from './types/kindcase';

const STORAGE_KEY_PROFILES = 'kindcase_profiles_v2';
const STORAGE_KEY_ACTIVE = 'kindcase_active_profile_v2';

function loadInitialProfiles(): ChildProfile[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PROFILES);
    if (raw) {
      const parsed = JSON.parse(raw) as ChildProfile[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Fallback to initial seeded profiles
  }
  return INITIAL_PROFILES;
}

function loadInitialActiveId(profiles: ChildProfile[]): string {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_ACTIVE);
    if (saved && profiles.some((p) => p.id === saved)) {
      return saved;
    }
  } catch {
    // Ignore storage read error
  }
  return profiles[0]?.id ?? 'maya';
}

export default function App() {
  const [profiles, setProfiles] = useState<ChildProfile[]>(loadInitialProfiles);
  const [activeProfileId, setActiveProfileId] = useState<string>(() =>
    loadInitialActiveId(loadInitialProfiles())
  );
  const [currentView, setCurrentView] = useState<ScreenView>('home');
  const [lastMainTab, setLastMainTab] = useState<MainTab>('home');
  const [selectedDayId, setSelectedDayId] = useState<string | null>(null);
  const [editingProfileId, setEditingProfileId] = useState<string | null>(null);
  const [ringing, setRinging] = useState<boolean>(false);
  const [lostAlertActive, setLostAlertActive] = useState<boolean>(false);
  const [reminderBuzzing, setReminderBuzzing] = useState<boolean>(false);
  const [bridgeSheetOpen, setBridgeSheetOpen] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const activeProfile = useMemo(
    () => profiles.find((p) => p.id === activeProfileId) ?? profiles[0],
    [profiles, activeProfileId]
  );

  const activeProfileRef = useRef(activeProfile);
  useEffect(() => {
    activeProfileRef.current = activeProfile;
  }, [activeProfile]);

  const [mealTimer, setMealTimer] = useState<MealTimerState>(() => ({
    running: false,
    paused: false,
    remainingSeconds: activeProfile.mealTimerMinutes * 60,
    totalSeconds: activeProfile.mealTimerMinutes * 60,
  }));

  const handleIncomingAppData = useCallback((data: ParsedAppData) => {
    const nextInMouth = data.state === 'IN_MOUTH';
    const current = activeProfileRef.current;
    const prevInMouth = current.inMouth;

    setProfiles((prev) =>
      prev.map((p) => {
        if (p.id !== current.id) return p;
        return {
          ...p,
          inMouth: nextInMouth,
          wornSecondsSession: data.wornSec,
          inBoxSecondsSession: data.inCaseSec,
          todayHours: Number((data.wornSec / 3600).toFixed(2)),
          lastSyncedSecondsAgo: 0,
        };
      })
    );

    if (prevInMouth && !nextInMouth) {
      const total = current.mealTimerMinutes * 60;
      setMealTimer({
        running: true,
        paused: false,
        remainingSeconds: total,
        totalSeconds: total,
      });
    } else if (!prevInMouth && nextInMouth) {
      const total = current.mealTimerMinutes * 60;
      setMealTimer({
        running: false,
        paused: false,
        remainingSeconds: total,
        totalSeconds: total,
      });
      setReminderBuzzing(false);
    }
  }, []);

  const handleBatteryUpdate = useCallback((pct: number) => {
    const currentId = activeProfileRef.current.id;
    setProfiles((prev) =>
      prev.map((p) => (p.id === currentId ? { ...p, battery: pct } : p))
    );
  }, []);

  const handleHistorySync = useCallback((days: BleHistoryDay[]) => {
    const currentId = activeProfileRef.current.id;
    setProfiles((prev) =>
      prev.map((p) => {
        if (p.id !== currentId) return p;
        // Map yesterday (daysAgo=1) -> index 5 (Sat), daysAgo=2 -> index 4, etc. if populated
        const nextWeekly = p.weeklyDays.map((day, idx) => {
          if (day.isToday) return day;
          const daysAgo = 6 - idx; // Mon=6..Sat=1
          const match = days.find((d) => d.daysAgo === daysAgo);
          if (match && (match.wornSec > 0 || match.inCaseSec > 0)) {
            return {
              ...day,
              hoursWorn: Number((match.wornSec / 3600).toFixed(1)),
            };
          }
          return day;
        });
        return { ...p, weeklyDays: nextWeekly };
      })
    );
  }, []);

  const bridge = useEsp32Bridge({
    onAppData: handleIncomingAppData,
    onBatteryUpdate: handleBatteryUpdate,
    onReminderBuzzing: setReminderBuzzing,
    onRingStateSync: setRinging,
    onLostAlertSync: setLostAlertActive,
    onHistorySync: handleHistorySync,
  });

  // Persist profiles & active profile
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_PROFILES, JSON.stringify(profiles));
      localStorage.setItem(STORAGE_KEY_ACTIVE, activeProfileId);
    } catch {
      // Ignore storage quota errors
    }
  }, [profiles, activeProfileId]);

  // 1-second live tick: drives fallback counters when disconnected,
  // and always ticks the Smart Meal Timer countdown when IN_CASE & unpaused.
  useEffect(() => {
    const interval = window.setInterval(() => {
      if (!bridge.isConnected) {
        setProfiles((prev) =>
          prev.map((p) => {
            if (p.id !== activeProfileId) return p;
            const nextWorn = p.inMouth
              ? p.wornSecondsSession + 1
              : p.wornSecondsSession;
            const nextBox = !p.inMouth
              ? p.inBoxSecondsSession + 1
              : p.inBoxSecondsSession;
            return {
              ...p,
              wornSecondsSession: nextWorn,
              inBoxSecondsSession: nextBox,
              todayHours: Number((nextWorn / 3600).toFixed(2)),
            };
          })
        );
      }

      setMealTimer((prev) => {
        if (!prev.running || prev.paused) return prev;
        if (prev.remainingSeconds <= 1) {
          return { ...prev, running: false, paused: false, remainingSeconds: 0 };
        }
        return { ...prev, remainingSeconds: prev.remainingSeconds - 1 };
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [activeProfileId, bridge.isConnected]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((current) => (current === msg ? null : current));
    }, 2600);
  };

  const updateActiveProfile = (updater: (p: ChildProfile) => ChildProfile) => {
    setProfiles((prev) =>
      prev.map((p) => (p.id === activeProfile.id ? updater(p) : p))
    );
  };

  const handleSelectProfile = (id: string) => {
    setActiveProfileId(id);
    const next = profiles.find((p) => p.id === id);
    if (next) {
      const total = next.mealTimerMinutes * 60;
      setMealTimer({
        running: !next.inMouth,
        paused: false,
        remainingSeconds: total,
        totalSeconds: total,
      });
    }
  };

  const handleNavigateTab = (tab: MainTab) => {
    setLastMainTab(tab);
    setCurrentView(tab);
  };

  const handleToggleSimulateState = () => {
    const nextInMouth = !activeProfile.inMouth;
    const total = activeProfile.mealTimerMinutes * 60;

    updateActiveProfile((p) => ({
      ...p,
      inMouth: nextInMouth,
      lastSyncedSecondsAgo: 0,
    }));

    if (!nextInMouth) {
      setMealTimer({
        running: true,
        paused: false,
        remainingSeconds: total,
        totalSeconds: total,
      });
    } else {
      setMealTimer({
        running: false,
        paused: false,
        remainingSeconds: total,
        totalSeconds: total,
      });
      setReminderBuzzing(false);
    }

    bridge.appendLog(
      'sys',
      `Simulated state -> ${nextInMouth ? 'IN_MOUTH' : 'IN_CASE'}`
    );
  };

  const handleToggleMealTimerPause = () => {
    setMealTimer((prev) => ({
      ...prev,
      running: prev.paused ? true : false,
      paused: !prev.paused,
    }));
  };

  const handleResetToday = async () => {
    await bridge.sendResetToday();
    updateActiveProfile((p) => ({
      ...p,
      wornSecondsSession: 0,
      inBoxSecondsSession: 0,
      todayHours: 0,
    }));
    showToast('Today timers reset to 00:00:00');
  };

  const handleResetHistory = async () => {
    await bridge.sendResetAll();
    updateActiveProfile((p) => ({
      ...p,
      wornSecondsSession: 0,
      inBoxSecondsSession: 0,
      todayHours: 0,
      monthlyDaysMet: 0,
      weeklyDays: p.weeklyDays.map((d) => ({ ...d, hoursWorn: 0, frozen: false })),
    }));
    showToast('Today & history cleared.');
  };

  const handleToggleRing = async () => {
    const next = !ringing;
    setRinging(next);
    if (next) {
      await bridge.sendRing();
    } else {
      setLostAlertActive(false);
      await bridge.sendStop();
    }
  };

  const handleTriggerLostAlarm = async () => {
    setLostAlertActive(true);
    await bridge.sendLostAlarm();
    showToast('Lost case alarm triggered.');
  };

  const handleMuteAllAlarms = async () => {
    setRinging(false);
    setLostAlertActive(false);
    setReminderBuzzing(false);
    await bridge.sendMuteAll();
    showToast('All case alarms muted.');
  };

  const handleOpenDayDetail = (day: DayRecord) => {
    setSelectedDayId(day.id);
    setCurrentView('day-detail');
  };

  const handleSaveDayDetail = (
    dayId: string,
    updatedHours: number,
    frozen: boolean
  ) => {
    updateActiveProfile((p) => {
      const targetDay = p.weeklyDays.find((d) => d.id === dayId);
      const wasFrozen = targetDay?.frozen ?? false;
      const freezeDelta = (frozen ? 1 : 0) - (wasFrozen ? 1 : 0);
      const nextFreezes = Math.max(0, p.freezesLeft - freezeDelta);

      const wasGoalMet =
        targetDay !== undefined &&
        (targetDay.hoursWorn >= p.dailyGoalHours - 0.3 || targetDay.frozen);
      const isNowGoalMet = updatedHours >= p.dailyGoalHours - 0.3 || frozen;
      const metDelta = (isNowGoalMet ? 1 : 0) - (wasGoalMet ? 1 : 0);

      const nextWeekly = p.weeklyDays.map((d) =>
        d.id === dayId ? { ...d, hoursWorn: updatedHours, frozen } : d
      );

      const isTodayEdited = targetDay?.isToday;
      const nextAvg =
        nextWeekly.reduce((sum, d) => sum + d.hoursWorn, 0) / nextWeekly.length;

      return {
        ...p,
        freezesLeft: nextFreezes,
        weeklyDays: nextWeekly,
        todayHours: isTodayEdited ? updatedHours : p.todayHours,
        wornSecondsSession: isTodayEdited
          ? Math.round(updatedHours * 3600)
          : p.wornSecondsSession,
        monthlyDaysMet: Math.min(
          p.monthlyTotalDays,
          Math.max(0, p.monthlyDaysMet + metDelta)
        ),
        avgWearHours: Number(nextAvg.toFixed(1)),
      };
    });

    setCurrentView(lastMainTab);
    showToast('Saved changes to wear timeline.');
  };

  const handleSavePairedProfile = (payload: {
    existingProfileId: string | null;
    name: string;
    retainerType: RetainerType;
    dailyGoalHours: number;
    caseConnected: boolean;
  }) => {
    if (payload.existingProfileId) {
      setProfiles((prev) =>
        prev.map((p) =>
          p.id === payload.existingProfileId
            ? {
                ...p,
                name: payload.name,
                initial: payload.name.charAt(0).toUpperCase(),
                retainerType: payload.retainerType,
                dailyGoalHours: payload.dailyGoalHours,
                lastSyncedSecondsAgo: payload.caseConnected
                  ? 0
                  : p.lastSyncedSecondsAgo,
              }
            : p
        )
      );
      setActiveProfileId(payload.existingProfileId);
      showToast(`${payload.name}'s profile updated.`);
    } else {
      const newId = `${payload.name.toLowerCase().replace(/[^a-z0-9]/g, '')}-${Date.now()}`;
      const g = payload.dailyGoalHours;
      const newProfile: ChildProfile = {
        id: newId,
        name: payload.name,
        initial: payload.name.charAt(0).toUpperCase(),
        retainerType: payload.retainerType,
        dailyGoalHours: g,
        battery: 94,
        caseId: 'KC-4082',
        caseName: 'KindCase Mini',
        firmware: 'v2.4.1',
        streakDays: 1,
        bestStreak: 1,
        freezesLeft: 2,
        inMouth: true,
        todayHours: 0,
        wornSecondsSession: 0,
        inBoxSecondsSession: 0,
        monthlyDaysMet: 1,
        monthlyTotalDays: 30,
        avgWearHours: Number((g * 0.92).toFixed(1)),
        lastSyncedSecondsAgo: 0,
        lastLocationAgo: 'Just now',
        mealTimerMinutes: 45,
        quietHoursEnabled: true,
        quietHoursWindow: '10:00 PM – 7:00 AM',
        notifications: {
          mealTimer: true,
          lastCall: true,
          hygiene: true,
          lowBattery: true,
          outOfRange: false,
        },
        weeklyDays: [
          {
            id: `${newId}-m`,
            weekdayShort: 'M',
            weekdayFull: 'Monday',
            dateLabel: 'Mon, Nov 30',
            decDayNumber: null,
            hoursWorn: g,
            sessionsCount: 2,
            frozen: false,
          },
          {
            id: `${newId}-t`,
            weekdayShort: 'T',
            weekdayFull: 'Tuesday',
            dateLabel: 'Tue, Dec 1',
            decDayNumber: 1,
            hoursWorn: g,
            sessionsCount: 2,
            frozen: false,
          },
          {
            id: `${newId}-w`,
            weekdayShort: 'W',
            weekdayFull: 'Wednesday',
            dateLabel: 'Wed, Dec 2',
            decDayNumber: 2,
            hoursWorn: g,
            sessionsCount: 2,
            frozen: false,
          },
          {
            id: `${newId}-th`,
            weekdayShort: 'T',
            weekdayFull: 'Thursday',
            dateLabel: 'Thu, Dec 3',
            decDayNumber: 3,
            hoursWorn: Number((g * 0.82).toFixed(1)),
            sessionsCount: 2,
            frozen: false,
          },
          {
            id: `${newId}-f`,
            weekdayShort: 'F',
            weekdayFull: 'Friday',
            dateLabel: 'Fri, Nov 27',
            decDayNumber: null,
            hoursWorn: g,
            sessionsCount: 2,
            frozen: false,
          },
          {
            id: `${newId}-s`,
            weekdayShort: 'S',
            weekdayFull: 'Saturday',
            dateLabel: 'Sat, Nov 28',
            decDayNumber: null,
            hoursWorn: g,
            sessionsCount: 2,
            frozen: false,
          },
          {
            id: `${newId}-su`,
            weekdayShort: 'S',
            weekdayFull: 'Sunday',
            dateLabel: 'Fri, Dec 4',
            decDayNumber: 4,
            hoursWorn: 0,
            sessionsCount: 1,
            frozen: false,
            isToday: true,
          },
        ],
        smilePhotos: [],
      };
      setProfiles((prev) => [...prev, newProfile]);
      setActiveProfileId(newId);
      setMealTimer({
        running: false,
        paused: false,
        remainingSeconds: 45 * 60,
        totalSeconds: 45 * 60,
      });
      showToast(`${payload.name}'s KindCase Mini is paired and ready!`);
    }

    setLastMainTab('home');
    setCurrentView('home');
  };

  const activeMainTab: MainTab =
    currentView === 'home' ||
    currentView === 'find' ||
    currentView === 'progress' ||
    currentView === 'settings'
      ? currentView
      : lastMainTab;

  const isContextualFlow =
    currentView === 'onboarding' ||
    currentView === 'case-pairing' ||
    currentView === 'day-detail';

  return (
    <div className="min-h-screen w-full bg-[#ECEFF3] text-on-surface flex items-center justify-center sm:p-6">
      {/* Centered Mobile Phone Frame — All Controls Neatly Inside the App */}
      <div className="w-full max-w-[430px] mx-auto bg-surface sm:rounded-[38px] sm:border-[6px] sm:border-dark-slate/90 sm:shadow-[0_24px_60px_-12px_rgba(18,24,38,0.22)] flex flex-col justify-between relative overflow-hidden min-h-screen sm:min-h-[820px] sm:h-[min(860px,calc(100vh-3rem))]">
        {!isContextualFlow && (
          <AppHeader
            profiles={profiles}
            activeProfile={activeProfile}
            connectionMode={bridge.connectionMode}
            onSelectProfile={handleSelectProfile}
            onNavigateScreen={(screen) => {
              if (screen === 'case-pairing') setEditingProfileId(null);
              setCurrentView(screen);
            }}
            onOpenBridgeSheet={() => setBridgeSheetOpen(true)}
          />
        )}

        <div className="flex-1 overflow-y-auto flex flex-col">
          <AnimatePresence mode="wait">
            {currentView === 'onboarding' && (
              <motion.div
                key="onboarding"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
                className="flex-1 flex flex-col"
              >
                <OnboardingView
                  onContinueToDashboard={() => {
                    setLastMainTab('home');
                    setCurrentView('home');
                  }}
                />
              </motion.div>
            )}

            {currentView === 'case-pairing' && (
              <motion.div
                key="case-pairing"
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
                className="flex-1 flex flex-col"
              >
                <CasePairingView
                  profiles={profiles}
                  initialProfileId={editingProfileId}
                  onBack={() => setCurrentView(lastMainTab)}
                  onSaveProfile={handleSavePairedProfile}
                />
              </motion.div>
            )}

            {currentView === 'day-detail' && (
              <motion.div
                key="day-detail"
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
                className="flex-1 flex flex-col"
              >
                <DayDetailView
                  profile={activeProfile}
                  day={
                    activeProfile.weeklyDays.find((d) => d.id === selectedDayId) ??
                    activeProfile.weeklyDays[3]
                  }
                  onBack={() => setCurrentView(lastMainTab)}
                  onSaveDay={handleSaveDayDetail}
                />
              </motion.div>
            )}

            {!isContextualFlow && activeMainTab === 'home' && (
              <motion.div
                key="tab-home"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.16, ease: [0.2, 0, 0, 1] }}
                className="flex-1 flex flex-col"
              >
                <HomeDashboard
                  profile={activeProfile}
                  isLiveConnected={bridge.isConnected}
                  reminderBuzzing={reminderBuzzing}
                  mealTimer={mealTimer}
                  onToggleSimulateState={handleToggleSimulateState}
                  onToggleMealTimerPause={handleToggleMealTimerPause}
                  onResetTimers={handleResetToday}
                  onMuteReminder={handleMuteAllAlarms}
                  onOpenDayDetail={handleOpenDayDetail}
                />
              </motion.div>
            )}

            {!isContextualFlow && activeMainTab === 'find' && (
              <motion.div
                key="tab-find"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.16, ease: [0.2, 0, 0, 1] }}
                className="flex-1 flex flex-col"
              >
                <FindCare
                  profile={activeProfile}
                  connectionMode={bridge.connectionMode}
                  ringing={ringing}
                  lostAlertActive={lostAlertActive}
                  onToggleRing={handleToggleRing}
                  onTriggerLostAlarm={handleTriggerLostAlarm}
                  onMuteAllAlarms={handleMuteAllAlarms}
                  onResetToday={handleResetToday}
                  onResetHistory={handleResetHistory}
                  onToggleHygieneReminder={(enabled) =>
                    updateActiveProfile((p) => ({
                      ...p,
                      notifications: { ...p.notifications, hygiene: enabled },
                    }))
                  }
                  onSyncNow={async () => {
                    await bridge.syncTimeAndHistory();
                    updateActiveProfile((p) => ({
                      ...p,
                      lastSyncedSecondsAgo: 0,
                      lastLocationAgo: 'Just now',
                    }));
                    showToast(`${activeProfile.caseName} synced.`);
                  }}
                  onOpenBridgeSheet={() => setBridgeSheetOpen(true)}
                />
              </motion.div>
            )}

            {!isContextualFlow && activeMainTab === 'progress' && (
              <motion.div
                key="tab-progress"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.16, ease: [0.2, 0, 0, 1] }}
                className="flex-1 flex flex-col"
              >
                <ProgressView
                  profile={activeProfile}
                  onAddSmilePhoto={(photo: SmilePhoto) => {
                    updateActiveProfile((p) => ({
                      ...p,
                      smilePhotos: [...p.smilePhotos, photo],
                    }));
                    showToast(`Added ${photo.month} smile check-in.`);
                  }}
                />
              </motion.div>
            )}

            {!isContextualFlow && activeMainTab === 'settings' && (
              <motion.div
                key="tab-settings"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.16, ease: [0.2, 0, 0, 1] }}
                className="flex-1 flex flex-col"
              >
                <SettingsView
                  profiles={profiles}
                  activeProfile={activeProfile}
                  onUpdateGoalHours={(hours) =>
                    updateActiveProfile((p) => ({ ...p, dailyGoalHours: hours }))
                  }
                  onUpdateMealTimerMinutes={(minutes) => {
                    updateActiveProfile((p) => ({ ...p, mealTimerMinutes: minutes }));
                    setMealTimer((prev) =>
                      prev.running || prev.paused
                        ? prev
                        : {
                            running: false,
                            paused: false,
                            remainingSeconds: minutes * 60,
                            totalSeconds: minutes * 60,
                          }
                    );
                  }}
                  onToggleQuietHours={() =>
                    updateActiveProfile((p) => ({
                      ...p,
                      quietHoursEnabled: !p.quietHoursEnabled,
                    }))
                  }
                  onToggleNotification={(key: keyof NotificationPrefs) =>
                    updateActiveProfile((p) => ({
                      ...p,
                      notifications: {
                        ...p.notifications,
                        [key]: !p.notifications[key],
                      },
                    }))
                  }
                  onOpenAddProfile={() => {
                    setEditingProfileId(null);
                    setCurrentView('case-pairing');
                  }}
                  onOpenEditProfile={(id) => {
                    setEditingProfileId(id);
                    setCurrentView('case-pairing');
                  }}
                  onOpenOnboarding={() => setCurrentView('onboarding')}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {!isContextualFlow && (
          <BottomNav activeTab={activeMainTab} onSelectTab={handleNavigateTab} />
        )}

        {/* In-App Smart Case Hardware Sheet (USB, BLE, Simulator, Logs, Sketch) */}
        <DeviceBridgeSheet
          open={bridgeSheetOpen}
          connectionMode={bridge.connectionMode}
          isConnecting={bridge.isConnecting}
          errorMessage={bridge.errorMessage}
          inMouth={activeProfile.inMouth}
          logs={bridge.logs}
          onClose={() => setBridgeSheetOpen(false)}
          onConnectUsb={bridge.connectUsb}
          onConnectBle={bridge.connectBle}
          onDisconnect={bridge.disconnect}
          onToggleSimulate={handleToggleSimulateState}
          onClearLogs={bridge.clearLogs}
        />

        <AnimatePresence>
          {toastMessage && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              role="status"
              aria-live="polite"
              className="absolute bottom-20 left-1/2 -translate-x-1/2 z-40 rounded-full bg-dark-slate text-on-primary px-4 py-2 font-label text-label-xs shadow-lg whitespace-nowrap"
            >
              {toastMessage}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
