import React from 'react';
import { motion } from 'motion/react';
import { ChildProfile, NotificationPrefs } from '../types/kindcase';

interface SettingsViewProps {
  profiles: ChildProfile[];
  activeProfile: ChildProfile;
  onUpdateGoalHours: (hours: number) => void;
  onUpdateMealTimerMinutes: (minutes: 30 | 45 | 60) => void;
  onToggleQuietHours: () => void;
  onToggleNotification: (key: keyof NotificationPrefs) => void;
  onOpenAddProfile: () => void;
  onOpenEditProfile: (profileId: string) => void;
  onOpenOnboarding: () => void;
}

const NOTIFICATION_ROWS: { key: keyof NotificationPrefs; label: string }[] = [
  { key: 'mealTimer', label: 'Meal timer' },
  { key: 'lastCall', label: 'Daily last-call nudge' },
  { key: 'hygiene', label: 'Hygiene reminder' },
  { key: 'lowBattery', label: 'Low battery' },
  { key: 'outOfRange', label: 'Out-of-range alert' },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  profiles,
  activeProfile,
  onUpdateGoalHours,
  onUpdateMealTimerMinutes,
  onToggleQuietHours,
  onToggleNotification,
  onOpenAddProfile,
  onOpenEditProfile,
  onOpenOnboarding,
}) => {
  return (
    <main className="flex-1 px-page-margin pb-gutter-lg flex flex-col gap-gutter-md">
      {/* Card 1: Wear Goal, Meal Timer & Quiet Hours */}
      <section
        aria-label="Wear goals and schedule"
        className="rounded-xl bg-surface-card text-on-surface-card border border-outline-subtle p-gutter-md shadow-[0_4px_20px_-2px_rgba(18,24,38,0.05)] flex flex-col gap-gutter-md"
      >
        <h1 className="font-headline text-headline-md text-on-surface-card">
          Goals &amp; Schedule
        </h1>

        {/* Daily Wear Goal Slider */}
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex items-center justify-between">
            <label
              htmlFor="wear-goal-slider"
              className="font-label text-label-sm text-on-surface-card"
            >
              Daily wear goal
            </label>
            <motion.span
              key={activeProfile.dailyGoalHours}
              initial={{ scale: 0.92 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 450, damping: 24 }}
              className="font-label text-label-sm text-primary tabular-nums"
            >
              {activeProfile.dailyGoalHours} hrs/day
            </motion.span>
          </div>
          <input
            id="wear-goal-slider"
            type="range"
            min={8}
            max={24}
            step={0.5}
            value={activeProfile.dailyGoalHours}
            onChange={(e) => onUpdateGoalHours(parseFloat(e.target.value))}
            className="w-full accent-primary cursor-pointer"
          />
          <div className="flex justify-between font-label text-label-xs text-on-surface-muted tabular-nums">
            <span>8 hrs</span>
            <span>24 hrs</span>
          </div>
        </div>

        <hr className="border-outline-subtle" />

        {/* Smart Meal Timer Duration */}
        <div className="flex items-center justify-between gap-gutter-sm">
          <div>
            <span className="font-label text-label-sm text-on-surface-card block">
              Smart meal timer
            </span>
            <span className="font-body text-label-xs text-on-surface-muted">
              Nudge when left in case
            </span>
          </div>
          <div
            className="inline-flex rounded-full bg-surface-muted p-gutter-xs gap-gutter-xs shrink-0"
            role="group"
            aria-label="Meal timer duration"
          >
            {([30, 45, 60] as const).map((mins) => {
              const active = activeProfile.mealTimerMinutes === mins;
              return (
                <button
                  key={mins}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onUpdateMealTimerMinutes(mins)}
                  className={`relative rounded-full px-gutter-sm py-gutter-xs font-label text-label-xs transition-colors whitespace-nowrap ${
                    active ? 'text-primary' : 'text-on-surface-muted hover:text-on-surface'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="meal-duration-pill"
                      transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-surface-card shadow-sm"
                    />
                  )}
                  <span className="relative z-10">
                    {mins === 45 ? '45 min' : `${mins}m`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <hr className="border-outline-subtle" />

        {/* Quiet Hours Schedule */}
        <div className="flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <span className="w-8 h-8 rounded-full bg-primary-container text-primary inline-flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                bedtime
              </span>
            </span>
            <div>
              <span className="font-label text-label-sm text-on-surface-card block">
                Quiet Hours
              </span>
              <span className="font-body text-label-xs text-on-surface-muted tabular-nums">
                {activeProfile.quietHoursWindow}
              </span>
            </div>
          </div>
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={onToggleQuietHours}
            className={`min-h-[32px] rounded-full px-gutter-sm py-gutter-xs font-label text-label-xs transition-colors whitespace-nowrap ${
              activeProfile.quietHoursEnabled
                ? 'bg-primary-container text-on-primary-container'
                : 'bg-surface-muted text-on-surface-muted'
            }`}
          >
            {activeProfile.quietHoursEnabled ? 'Active' : 'Paused'}
          </motion.button>
        </div>
      </section>

      {/* Card 2: Granular Notification Toggles */}
      <section
        aria-label="Notification preferences"
        className="rounded-xl bg-surface-card text-on-surface-card border border-outline-subtle p-gutter-md shadow-[0_4px_20px_-2px_rgba(18,24,38,0.05)] flex flex-col gap-gutter-sm"
      >
        <h2 className="font-title text-title-md text-on-surface-card">
          Gentle Nudges &amp; Alerts
        </h2>

        <div className="flex flex-col divide-y divide-outline-subtle">
          {NOTIFICATION_ROWS.map((row) => {
            const enabled = activeProfile.notifications[row.key];
            return (
              <div
                key={row.key}
                className="py-gutter-xs flex items-center justify-between gap-gutter-sm"
              >
                <span className="font-body text-body-md text-on-surface-card">
                  {row.label}
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  aria-label={`Toggle ${row.label}`}
                  onClick={() => onToggleNotification(row.key)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-primary ${
                    enabled ? 'bg-calming-mint' : 'bg-neutral-muted'
                  }`}
                >
                  <motion.span
                    animate={{ x: enabled ? 20 : 0 }}
                    transition={{ type: 'spring', stiffness: 520, damping: 32 }}
                    className="inline-block h-5 w-5 rounded-full bg-surface-card shadow-sm"
                  />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Card 3: Manage Profiles */}
      <section
        aria-label="Manage Profiles"
        className="rounded-xl bg-surface-card text-on-surface-card border border-outline-subtle p-gutter-md shadow-[0_4px_20px_-2px_rgba(18,24,38,0.05)] flex flex-col gap-gutter-sm"
      >
        <div className="flex items-center justify-between gap-gutter-sm">
          <h2 className="font-title text-title-md text-on-surface-card">
            Manage Profiles
          </h2>
          <button
            type="button"
            onClick={onOpenAddProfile}
            className="min-h-[32px] shrink-0 inline-flex items-center gap-gutter-xs rounded-full bg-primary-container text-on-primary-container px-gutter-sm py-gutter-xs font-label text-label-xs hover:opacity-90 transition-opacity whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
              person_add
            </span>
            <span>Add Profile</span>
          </button>
        </div>

        <div className="flex flex-col gap-gutter-xs">
          {profiles.map((p, index) => {
            const isSecondaryTint = index % 2 === 1;
            return (
              <motion.button
                key={p.id}
                type="button"
                whileTap={{ scale: 0.985 }}
                onClick={() => onOpenEditProfile(p.id)}
                className="w-full min-h-[54px] flex items-center justify-between rounded-lg bg-surface p-gutter-sm border border-outline-subtle hover:bg-surface-muted transition-colors text-left"
              >
                <div className="flex items-center gap-gutter-sm">
                  <span
                    className={`w-8 h-8 rounded-full inline-flex items-center justify-center font-label text-label-sm ${
                      isSecondaryTint
                        ? 'bg-secondary-container text-on-secondary-container'
                        : 'bg-primary-container text-on-primary-container'
                    }`}
                  >
                    {p.initial}
                  </span>
                  <div>
                    <span className="font-label text-label-sm text-on-surface-card block">
                      {p.name}
                    </span>
                    <span className="font-body text-label-xs text-on-surface-muted tabular-nums">
                      {p.retainerType} • {p.dailyGoalHours}h goal
                    </span>
                  </div>
                </div>
                <span
                  className="material-symbols-outlined text-body-md text-on-surface-muted"
                  aria-hidden="true"
                >
                  chevron_right
                </span>
              </motion.button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onOpenOnboarding}
          className="mt-1 w-full min-h-[38px] rounded-lg border border-outline-subtle bg-surface px-gutter-sm py-gutter-xs font-label text-label-xs text-primary hover:bg-primary-container/50 transition-colors inline-flex items-center justify-center gap-1.5"
        >
          <span className="material-symbols-outlined text-body-md" aria-hidden="true">
            sensors
          </span>
          <span>Test Your Case &amp; Welcome Guide</span>
        </button>
      </section>
    </main>
  );
};
