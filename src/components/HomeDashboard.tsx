import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChildProfile, DayRecord, MealTimerState } from '../types/kindcase';
import { formatHMS, formatMMSS } from '../utils/chime';

interface HomeDashboardProps {
  profile: ChildProfile;
  isLiveConnected: boolean;
  reminderBuzzing: boolean;
  mealTimer: MealTimerState;
  onToggleSimulateState: () => void;
  onToggleMealTimerPause: () => void;
  onResetTimers: () => void;
  onMuteReminder: () => void;
  onOpenDayDetail: (day: DayRecord) => void;
}

const CIRCUMFERENCE = 527.79; // 2 * pi * 84

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  profile,
  isLiveConnected,
  reminderBuzzing,
  mealTimer,
  onToggleSimulateState,
  onToggleMealTimerPause,
  onResetTimers,
  onMuteReminder,
  onOpenDayDetail,
}) => {
  const [selectedCalendarDay, setSelectedCalendarDay] = useState<{
    dayNumber: number;
    record: DayRecord | null;
  } | null>(null);

  const wornSec = profile.wornSecondsSession;
  const inCaseSec = profile.inBoxSecondsSession;
  const goalSeconds = Math.max(1, profile.dailyGoalHours * 3600);
  const pct = Math.min(wornSec / goalSeconds, 1);
  const dashOffset = (CIRCUMFERENCE * (1 - pct)).toFixed(2);

  const wornHours = wornSec / 3600;
  const ringHoursDisplay =
    wornSec > 0 && wornSec < 360
      ? wornHours.toFixed(2)
      : wornHours.toFixed(1);

  const decMap = new Map<number, DayRecord>();
  profile.weeklyDays.forEach((d) => {
    if (d.decDayNumber !== null) {
      decMap.set(d.decDayNumber, d);
    }
  });

  const decDays = Array.from({ length: 31 }, (_, i) => i + 1);

  return (
    <main className="flex-1 px-page-margin pb-gutter-lg flex flex-col gap-gutter-md relative">
      {/* Centerpiece Card: Wear Progress Ring + Live Status + Meal Timer */}
      <section
        aria-label="Daily retainer wear progress"
        className="rounded-xl bg-surface-card text-on-surface-card border border-outline-subtle p-gutter-md shadow-[0_4px_20px_-2px_rgba(18,24,38,0.05)] flex flex-col items-center gap-gutter-sm"
      >
        {/* Card Header & Live Status Badge */}
        <div className="w-full flex items-center justify-between gap-2">
          <div>
            <h1 className="font-headline text-headline-md text-on-surface-card">
              Today&apos;s Wear
            </h1>
            <p className="font-body text-body-sm text-on-surface-muted">
              {profile.inMouth
                ? 'Right on track for bedtime'
                : 'Resting safely in case'}
            </p>
          </div>

          <AnimatePresence mode="wait">
            <motion.button
              key={profile.inMouth ? 'in-mouth' : 'in-case'}
              type="button"
              onClick={() => {
                if (!isLiveConnected) {
                  onToggleSimulateState();
                }
              }}
              title={
                isLiveConnected
                  ? 'Live hardware state'
                  : 'Tap to simulate In Mouth / In Case'
              }
              initial={{ scale: 0.85, opacity: 0.6 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.85, opacity: 0.6 }}
              transition={{ type: 'spring', stiffness: 450, damping: 24 }}
              role="status"
              className={`inline-flex items-center gap-gutter-xs rounded-full px-gutter-md py-gutter-xs whitespace-nowrap shrink-0 transition-opacity ${
                !isLiveConnected ? 'cursor-pointer hover:opacity-85 active:scale-95' : 'cursor-default'
              } ${
                profile.inMouth
                  ? 'bg-primary-container text-on-primary-container'
                  : 'bg-secondary-container text-on-secondary-container'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  profile.inMouth ? 'bg-calming-mint' : 'bg-warm-coral'
                }`}
                aria-hidden="true"
              />
              <span className="font-label text-label-sm">
                {profile.inMouth ? 'In Mouth' : 'In Case'}
              </span>
            </motion.button>
          </AnimatePresence>
        </div>

        {/* Smooth Circular Progress Ring */}
        <div className="relative w-40 h-40 flex items-center justify-center">
          <svg
            className="w-full h-full -rotate-90"
            viewBox="0 0 200 200"
            role="img"
            aria-label={`${ringHoursDisplay} out of ${profile.dailyGoalHours} hours worn today`}
          >
            <circle
              cx="100"
              cy="100"
              r="84"
              fill="none"
              className="stroke-surface-muted"
              strokeWidth="14"
            />
            <circle
              cx="100"
              cy="100"
              r="84"
              fill="none"
              className={`transition-all duration-300 ease-out ${
                profile.inMouth ? 'stroke-calming-mint' : 'stroke-warm-coral'
              }`}
              strokeWidth="14"
              strokeLinecap="round"
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={dashOffset}
              style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
            />
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="font-headline text-display-lg-mobile text-on-surface-card tabular-nums">
              {ringHoursDisplay}
            </span>
            <span className="font-body text-body-sm text-on-surface-muted tabular-nums">
              / {profile.dailyGoalHours} hrs
            </span>
            <span className="font-label text-label-xs text-primary">
              worn today
            </span>
          </div>
        </div>

        {/* Side-by-side Live Second Counters: Worn Today & In Box Today */}
        <div className="w-full grid grid-cols-2 gap-gutter-sm">
          <div className="rounded-full bg-primary-container text-on-primary-container px-gutter-md py-gutter-xs flex flex-col items-center text-center">
            <span className="font-label text-label-xs text-mint-ink">
              Worn Today
            </span>
            <span className="font-title text-title-md text-on-primary-container tabular-nums">
              {formatHMS(wornSec)}
            </span>
          </div>
          <div className="rounded-full bg-surface text-on-surface border border-outline-subtle px-gutter-md py-gutter-xs flex flex-col items-center text-center">
            <span className="font-label text-label-xs text-on-surface-muted">
              In Box Today
            </span>
            <span className="font-title text-title-md text-on-surface tabular-nums">
              {formatHMS(inCaseSec)}
            </span>
          </div>
        </div>

        {/* Auto Smart Meal Timer Banner (Slides open when IN_CASE, hides when IN_MOUTH) */}
        <AnimatePresence initial={false}>
          {!profile.inMouth && (
            <motion.div
              key="smart-meal-timer"
              initial={{ height: 0, opacity: 0, y: -6 }}
              animate={{ height: 'auto', opacity: 1, y: 0 }}
              exit={{ height: 0, opacity: 0, y: -6 }}
              transition={{ type: 'spring', stiffness: 360, damping: 30 }}
              className="w-full overflow-hidden flex flex-col gap-1.5"
            >
              <button
                type="button"
                onClick={onToggleMealTimerPause}
                className="w-full rounded-lg bg-secondary-container text-on-secondary-container px-gutter-sm py-gutter-sm flex items-center justify-between gap-gutter-xs transition-colors duration-150 ease-out hover:opacity-95 focus-visible:outline-2 focus-visible:outline-warm-coral active:scale-[0.99]"
              >
                <div className="flex items-center gap-gutter-sm text-left min-w-0">
                  <span className="w-7 h-7 rounded-full bg-surface-card text-warm-coral inline-flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                      timer
                    </span>
                  </span>
                  <span className="font-label text-label-xs text-on-secondary-container tabular-nums truncate">
                    {mealTimer.paused
                      ? `Smart meal timer paused — ${formatMMSS(mealTimer.remainingSeconds)} left`
                      : `Smart meal timer — ${formatMMSS(mealTimer.remainingSeconds)} left`}
                  </span>
                </div>
                <span className="rounded-full bg-surface-card text-coral-ink px-gutter-sm py-gutter-xs font-label text-label-xs shrink-0 shadow-sm whitespace-nowrap">
                  {mealTimer.paused ? 'Resume' : 'Pause'}
                </span>
              </button>

              {reminderBuzzing && (
                <div className="w-full rounded-lg bg-coral-tint border border-warm-coral/40 px-gutter-sm py-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="material-symbols-outlined text-body-md text-warm-coral animate-bounce" aria-hidden="true">
                      notifications_active
                    </span>
                    <span className="font-label text-label-xs text-coral-ink truncate">
                      Case buzzer active — time to wear retainers
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onMuteReminder}
                    className="rounded-full bg-surface-card text-coral-ink px-2.5 py-1 font-label text-label-xs shadow-sm shrink-0 hover:opacity-90"
                  >
                    Mute
                  </button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Bottom Card Controls: Offline Demo Toggle + Reset Timers */}
        <div className="w-full flex items-center justify-between gap-2 pt-0.5">
          {!isLiveConnected ? (
            <button
              type="button"
              onClick={onToggleSimulateState}
              className="inline-flex items-center gap-1.5 rounded-full border border-outline bg-surface px-gutter-sm py-1.5 font-label text-label-xs text-on-surface-muted hover:text-on-surface hover:bg-surface-muted transition-colors active:scale-95"
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  profile.inMouth ? 'bg-calming-mint' : 'bg-warm-coral'
                }`}
                aria-hidden="true"
              />
              <span>Switch to {profile.inMouth ? 'In Case' : 'In Mouth'}</span>
            </button>
          ) : (
            <span className="font-label text-label-xs text-primary">
              Hardware syncing live
            </span>
          )}

          <button
            type="button"
            onClick={onResetTimers}
            className="inline-flex items-center gap-1 rounded-full border border-outline bg-surface px-gutter-sm py-1.5 font-label text-label-xs text-on-surface-muted hover:text-on-surface hover:bg-surface-muted transition-colors active:scale-95"
          >
            <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
              restart_alt
            </span>
            <span>Reset Timers</span>
          </button>
        </div>
      </section>

      {/* Compliance & Trends Section */}
      <section
        aria-label="Compliance and weekly trends"
        className="rounded-xl bg-surface-card text-on-surface-card border border-outline-subtle p-gutter-md shadow-[0_4px_20px_-2px_rgba(18,24,38,0.05)] flex flex-col gap-gutter-sm"
      >
        {/* Section Header + Streak Badge */}
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div>
            <h2 className="font-headline text-headline-md text-on-surface-card">
              Compliance &amp; Trends
            </h2>
            <p className="font-body text-body-sm text-on-surface-muted tabular-nums">
              {profile.freezesLeft} streak {profile.freezesLeft === 1 ? 'freeze' : 'freezes'} left
            </p>
          </div>
          <span
            role="status"
            className="inline-flex items-center gap-gutter-xs rounded-full bg-secondary-container text-on-secondary-container px-gutter-md py-gutter-xs whitespace-nowrap shrink-0"
          >
            <span
              className="material-symbols-outlined material-symbols-filled text-label-sm text-warm-coral"
              aria-hidden="true"
            >
              local_fire_department
            </span>
            <span className="font-label text-label-sm tabular-nums">
              {profile.streakDays}-day streak
            </span>
          </span>
        </div>

        {/* 7-Day Bar Chart */}
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm text-on-surface-card">
              Last 7 Days
            </span>
            <span className="font-label text-label-xs text-primary tabular-nums">
              {profile.dailyGoalHours}h goal
            </span>
          </div>

          <div className="relative pt-gutter-xs">
            <div
              className="absolute left-0 right-0 top-7 border-t border-dashed border-primary opacity-40 pointer-events-none"
              aria-hidden="true"
            />

            <div className="grid grid-cols-7 gap-gutter-sm items-end h-24">
              {profile.weeklyDays.map((day) => {
                const effectiveHours = day.isToday
                  ? Math.max(day.hoursWorn, wornHours)
                  : day.hoursWorn;
                const goalMet =
                  effectiveHours >= profile.dailyGoalHours - 0.3 || day.frozen;
                const maxScale = Math.max(profile.dailyGoalHours + 2, 12);
                const barPct = Math.max(
                  16,
                  Math.min(76, Math.round((effectiveHours / maxScale) * 80))
                );
                const displayVal = day.isToday
                  ? effectiveHours.toFixed(1)
                  : Math.round(effectiveHours).toString();

                return (
                  <button
                    key={day.id}
                    type="button"
                    onClick={() => onOpenDayDetail(day)}
                    title={`${day.dateLabel}: ${effectiveHours.toFixed(1)} hrs`}
                    className="flex flex-col items-center gap-gutter-xs h-full justify-end group focus-visible:outline-2 focus-visible:outline-primary rounded-sm active:scale-95 transition-transform"
                  >
                    <span
                      className={`font-label text-label-xs tabular-nums ${
                        day.isToday
                          ? 'text-primary'
                          : !goalMet
                            ? 'text-coral-ink'
                            : 'text-on-surface-muted'
                      }`}
                    >
                      {displayVal}
                    </span>
                    <div
                      style={{ height: `${barPct}%` }}
                      className={`w-full max-w-[24px] rounded-sm transition-all duration-200 group-hover:opacity-85 ${
                        day.isToday
                          ? 'bg-calming-mint opacity-75 border border-primary'
                          : goalMet
                            ? 'bg-calming-mint'
                            : 'bg-warm-coral'
                      }`}
                    />
                    <span
                      className={`font-label text-label-xs ${
                        day.isToday ? 'text-primary' : 'text-on-surface-muted'
                      }`}
                    >
                      {day.weekdayShort}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <hr className="border-outline-subtle" />

        {/* Compact Monthly Compliance Calendar Grid */}
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-sm text-on-surface-card">
              December
            </span>
            <div className="flex items-center gap-gutter-sm">
              <span className="inline-flex items-center gap-gutter-xs font-label text-label-xs text-on-surface-muted">
                <span className="w-2.5 h-2.5 rounded-sm bg-calming-mint" aria-hidden="true" />
                Goal
              </span>
              <span className="inline-flex items-center gap-gutter-xs font-label text-label-xs text-on-surface-muted">
                <span className="w-2.5 h-2.5 rounded-sm bg-warm-coral" aria-hidden="true" />
                Partial
              </span>
              <span className="inline-flex items-center gap-gutter-xs font-label text-label-xs text-on-surface-muted">
                <span className="w-2.5 h-2.5 rounded-sm bg-neutral-muted" aria-hidden="true" />
                No data
              </span>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-gutter-xs text-center">
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
              <span key={i} className="font-label text-label-xs text-on-surface-muted">
                {d}
              </span>
            ))}
          </div>

          <div
            className="grid grid-cols-7 gap-gutter-xs"
            role="grid"
            aria-label="December wear compliance calendar"
          >
            <div className="h-4 rounded-sm bg-surface-muted opacity-40" aria-hidden="true" />
            <div className="h-4 rounded-sm bg-surface-muted opacity-40" aria-hidden="true" />

            {decDays.map((dayNum) => {
              const record = decMap.get(dayNum) ?? null;
              if (!record) {
                return (
                  <button
                    key={dayNum}
                    type="button"
                    onClick={() =>
                      setSelectedCalendarDay({ dayNumber: dayNum, record: null })
                    }
                    className="h-4 rounded-sm bg-neutral-muted hover:opacity-80 transition-opacity focus-visible:outline-2 focus-visible:outline-primary"
                    title={`Dec ${dayNum}: No data`}
                  />
                );
              }

              const effectiveHours = record.isToday
                ? Math.max(record.hoursWorn, wornHours)
                : record.hoursWorn;
              const met =
                effectiveHours >= profile.dailyGoalHours - 0.3 ||
                record.frozen ||
                Boolean(record.isToday);
              const isToday = Boolean(record.isToday);

              return (
                <button
                  key={dayNum}
                  type="button"
                  onClick={() =>
                    setSelectedCalendarDay({ dayNumber: dayNum, record })
                  }
                  title={`Dec ${dayNum}${isToday ? ' (Today)' : ''}: ${effectiveHours.toFixed(1)} hrs`}
                  className={`h-4 rounded-sm transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-primary ${
                    met ? 'bg-calming-mint' : 'bg-warm-coral'
                  } ${isToday ? 'ring-2 ring-primary ring-offset-1' : ''}`}
                />
              );
            })}
          </div>
        </div>
      </section>

      {/* Daily Breakdown Popup on Calendar Day Tap */}
      <AnimatePresence>
        {selectedCalendarDay && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-40 bg-dark-slate/45 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setSelectedCalendarDay(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 12 }}
              transition={{ type: 'spring', stiffness: 420, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[360px] rounded-xl bg-surface-card border border-outline p-gutter-md shadow-xl flex flex-col gap-gutter-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-label text-label-xs text-primary">
                    Daily Breakdown
                  </span>
                  <h3 className="font-headline text-headline-md text-on-surface-card">
                    December {selectedCalendarDay.dayNumber}
                    {selectedCalendarDay.record?.isToday ? ' (Today)' : ''}
                  </h3>
                </div>
                <button
                  type="button"
                  aria-label="Close daily breakdown"
                  onClick={() => setSelectedCalendarDay(null)}
                  className="w-9 h-9 rounded-full bg-surface-muted text-on-surface-card inline-flex items-center justify-center hover:bg-outline"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    close
                  </span>
                </button>
              </div>

              {selectedCalendarDay.record ? (
                <>
                  {(() => {
                    const rec = selectedCalendarDay.record!;
                    const hrs = rec.isToday
                      ? Math.max(rec.hoursWorn, wornHours)
                      : rec.hoursWorn;
                    const outHrs = Math.max(
                      0,
                      Number((profile.dailyGoalHours - hrs).toFixed(1))
                    );
                    const met =
                      hrs >= profile.dailyGoalHours - 0.3 || rec.frozen;

                    return (
                      <>
                        <div className="grid grid-cols-2 gap-gutter-sm">
                          <div className="rounded-lg bg-primary-container p-gutter-sm">
                            <span className="font-label text-label-xs text-mint-ink block">
                              Worn
                            </span>
                            <span className="font-title text-title-md text-on-primary-container tabular-nums">
                              {hrs.toFixed(1)} hrs
                            </span>
                          </div>
                          <div className="rounded-lg bg-secondary-container p-gutter-sm">
                            <span className="font-label text-label-xs text-on-secondary-container block">
                              Out / Remaining
                            </span>
                            <span className="font-title text-title-md text-on-secondary-container tabular-nums">
                              {outHrs.toFixed(1)} hrs
                            </span>
                          </div>
                        </div>

                        <div className="rounded-lg bg-surface p-gutter-sm border border-outline-subtle flex items-center justify-between text-body-sm">
                          <span className="text-on-surface-muted">
                            {rec.sessionsCount} tracked sessions
                          </span>
                          <span
                            className={`font-label text-label-xs ${
                              met ? 'text-primary' : 'text-coral-ink'
                            }`}
                          >
                            {rec.frozen
                              ? 'Streak Freeze Applied'
                              : met
                                ? 'Goal Met'
                                : 'Partial Wear'}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCalendarDay(null);
                            onOpenDayDetail(rec);
                          }}
                          className="w-full min-h-[42px] rounded-full bg-primary text-on-primary font-label text-label-sm hover:opacity-95 transition-opacity"
                        >
                          Adjust Hours or Streak Freeze
                        </button>
                      </>
                    );
                  })()}
                </>
              ) : (
                <div className="rounded-lg bg-surface p-gutter-md border border-outline-subtle text-center flex flex-col gap-1">
                  <span className="font-label text-label-sm text-on-surface-card">
                    No wear data recorded yet
                  </span>
                  <span className="font-body text-label-xs text-on-surface-muted">
                    Wear hours will sync automatically when {profile.name}&apos;s case is nearby.
                  </span>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
};
