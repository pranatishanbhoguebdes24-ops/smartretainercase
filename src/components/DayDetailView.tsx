import React, { useState } from 'react';
import { ChildProfile, DayRecord } from '../types/kindcase';

interface DayDetailViewProps {
  profile: ChildProfile;
  day: DayRecord;
  onBack: () => void;
  onSaveDay: (dayId: string, updatedHours: number, frozen: boolean) => void;
}

export const DayDetailView: React.FC<DayDetailViewProps> = ({
  profile,
  day,
  onBack,
  onSaveDay,
}) => {
  const [hours, setHours] = useState<number>(day.hoursWorn);
  const [frozen, setFrozen] = useState<boolean>(day.frozen);
  const [manualFeedback, setManualFeedback] = useState<boolean>(false);

  const initialFreezesAvailable = profile.freezesLeft + (day.frozen ? 1 : 0);
  const remainingFreezes = frozen
    ? Math.max(0, initialFreezesAvailable - 1)
    : initialFreezesAvailable;

  const canToggleFreeze = frozen || initialFreezesAvailable > 0;

  const handleAddHours = (delta: number) => {
    setHours((prev) => Math.min(24, Number((prev + delta).toFixed(1))));
    setManualFeedback(true);
  };

  const handleReset = () => {
    setHours(day.hoursWorn);
    setFrozen(day.frozen);
    setManualFeedback(false);
  };

  const outHours = Math.max(0, Number((24 - hours).toFixed(1)));
  const wornPct = Math.min(100, Math.round((hours / 24) * 100));
  const goalMet = hours >= profile.dailyGoalHours - 0.3;

  const s1 = Math.max(10, Math.round(wornPct * 0.36));
  const s3 = Math.max(10, Math.round(wornPct * 0.3));
  const s5 = Math.max(10, wornPct - s1 - s3);
  const gapTotal = Math.max(4, 100 - (s1 + s3 + s5));
  const g1 = Math.round(gapTotal * 0.52);
  const g2 = Math.max(2, gapTotal - g1);

  return (
    <div className="flex-1 bg-surface px-page-margin py-gutter-lg flex flex-col justify-between gap-gutter-md">
      <header className="flex items-center justify-between gap-gutter-sm">
        <button
          type="button"
          aria-label="Back to dashboard"
          onClick={onBack}
          className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface-card text-on-surface-card border border-outline transition-colors duration-150 ease-out hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-primary active:scale-95"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            arrow_back
          </span>
        </button>

        <div className="text-center">
          <h1 className="font-headline text-headline-md text-on-surface">
            {day.dateLabel}
          </h1>
          <p className="font-body text-label-xs text-on-surface-muted tabular-nums">
            {profile.name} • {profile.dailyGoalHours}h daily goal
          </p>
        </div>

        <span
          role="status"
          className={`shrink-0 inline-flex items-center gap-gutter-xs rounded-full px-gutter-sm py-gutter-xs ${
            frozen || goalMet
              ? 'bg-primary-container text-on-primary-container'
              : 'bg-secondary-container text-on-secondary-container'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              frozen || goalMet ? 'bg-calming-mint' : 'bg-warm-coral'
            }`}
            aria-hidden="true"
          />
          <span className="font-label text-label-xs tabular-nums">
            {frozen ? 'Protected' : `${hours.toFixed(1)} hrs`}
          </span>
        </span>
      </header>

      <main className="flex-1 flex flex-col gap-gutter-md">
        <section
          aria-label="Daily wear sessions"
          className="rounded-xl bg-surface-card text-on-surface-card border border-outline-subtle p-gutter-md shadow-[0_4px_20px_-2px_rgba(18,24,38,0.05)] flex flex-col gap-gutter-sm"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-title text-title-md text-on-surface-card">
              Wear Timeline
            </h2>
            <span className="font-label text-label-sm text-primary tabular-nums">
              {hours.toFixed(1)} / {profile.dailyGoalHours} hrs
            </span>
          </div>

          <div
            className="w-full h-3 rounded-full bg-surface-muted overflow-hidden flex gap-0.5"
            aria-hidden="true"
          >
            <div style={{ width: `${s1}%` }} className="h-full bg-calming-mint rounded-l-full" />
            <div style={{ width: `${g1}%` }} className="h-full bg-warm-coral" />
            <div style={{ width: `${s3}%` }} className="h-full bg-calming-mint" />
            <div style={{ width: `${g2}%` }} className="h-full bg-warm-coral" />
            <div style={{ width: `${s5}%` }} className="h-full bg-calming-mint rounded-r-full" />
          </div>

          <div className="flex flex-col gap-gutter-xs pt-gutter-xs">
            <div className="flex items-center justify-between rounded-lg bg-surface p-gutter-sm border border-outline-subtle">
              <div className="flex items-center gap-gutter-sm">
                <span className="w-2.5 h-2.5 rounded-full bg-calming-mint" aria-hidden="true" />
                <span className="font-body text-body-sm text-on-surface-card">
                  In mouth ({day.sessionsCount} sessions)
                </span>
              </div>
              <span className="font-label text-label-sm text-on-surface-card tabular-nums">
                {hours.toFixed(1)} hrs
              </span>
            </div>

            <div className="flex items-center justify-between rounded-lg bg-secondary-container p-gutter-sm">
              <div className="flex items-center gap-gutter-sm">
                <span className="w-2.5 h-2.5 rounded-full bg-warm-coral" aria-hidden="true" />
                <span className="font-body text-body-sm text-on-secondary-container">
                  Out of case / meals
                </span>
              </div>
              <span className="font-label text-label-sm text-on-secondary-container tabular-nums">
                {Math.max(0, Number((profile.dailyGoalHours - hours > 0 ? profile.dailyGoalHours - hours : outHours).toFixed(1)))} hrs
              </span>
            </div>
          </div>
        </section>

        <section
          aria-label="Add missed wear time"
          className="rounded-xl bg-surface-card text-on-surface-card border border-outline-subtle p-gutter-md shadow-[0_4px_20px_-2px_rgba(18,24,38,0.05)] flex flex-col gap-gutter-sm"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-title text-title-md text-on-surface-card">
                Forgot to use your case?
              </h2>
              <p className="font-body text-body-sm text-on-surface-muted text-pretty">
                If your retainers were worn without the case nearby, add that time here.
              </p>
            </div>
            {manualFeedback && (
              <button
                type="button"
                onClick={handleReset}
                className="font-label text-label-xs text-primary hover:underline shrink-0"
              >
                Reset
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 gap-gutter-xs">
            {[
              { label: '+ 30m', delta: 0.5 },
              { label: '+ 1 hr', delta: 1.0 },
              { label: '+ 2 hrs', delta: 2.0 },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => handleAddHours(item.delta)}
                className="min-h-[40px] rounded-full border border-outline bg-surface px-gutter-sm py-gutter-xs font-label text-label-sm text-on-surface-card hover:bg-primary-container hover:border-primary transition-colors duration-150 ease-out active:scale-95"
              >
                {item.label}
              </button>
            ))}
          </div>

          {manualFeedback && (
            <p className="font-body text-label-xs text-primary">
              Added! Updated {day.weekdayFull}&apos;s total wear time.
            </p>
          )}
        </section>

        <section
          aria-label="Apply streak freeze"
          className="rounded-xl bg-secondary-container text-on-secondary-container p-gutter-md flex flex-col gap-gutter-sm"
        >
          <div className="flex items-start justify-between gap-gutter-sm">
            <div>
              <h2 className="font-title text-title-md text-on-secondary-container">
                Protect your {profile.streakDays}-day streak
              </h2>
              <p className="font-body text-body-sm text-coral-ink text-pretty">
                Busy days happen. Use 1 of your {initialFreezesAvailable} streak freezes to keep your streak going.
              </p>
            </div>
            <span className="w-9 h-9 rounded-full bg-surface-card text-warm-coral inline-flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                ac_unit
              </span>
            </span>
          </div>

          <button
            type="button"
            disabled={!canToggleFreeze}
            onClick={() => setFrozen((prev) => !prev)}
            className="w-full min-h-[42px] inline-flex items-center justify-center gap-gutter-xs rounded-full bg-surface-card text-coral-ink px-gutter-md py-gutter-xs font-label text-label-sm shadow-sm hover:opacity-95 transition-colors duration-150 ease-out disabled:opacity-50"
          >
            <span
              className="material-symbols-outlined text-body-md text-warm-coral"
              aria-hidden="true"
            >
              ac_unit
            </span>
            <span>
              {frozen
                ? `Streak Protected (${remainingFreezes} left)`
                : `Apply Streak Freeze (${remainingFreezes} left)`}
            </span>
          </button>
        </section>
      </main>

      <footer>
        <button
          type="button"
          onClick={() => onSaveDay(day.id, hours, frozen)}
          className="w-full min-h-[46px] inline-flex items-center justify-center gap-gutter-sm rounded-full bg-primary text-on-primary px-gutter-lg py-gutter-sm font-label text-label-lg shadow-sm transition-colors duration-150 ease-out hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:scale-[0.99]"
        >
          <span>Save Changes</span>
        </button>
      </footer>
    </div>
  );
};
