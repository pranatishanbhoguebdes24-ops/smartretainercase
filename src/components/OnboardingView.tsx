import React, { useState } from 'react';

interface OnboardingViewProps {
  onContinueToDashboard: () => void;
}

export const OnboardingView: React.FC<OnboardingViewProps> = ({
  onContinueToDashboard,
}) => {
  const [stage, setStage] = useState<0 | 1 | 2>(0);

  const handleSimulate = () => {
    setStage((prev) => ((prev + 1) % 3) as 0 | 1 | 2);
  };

  const outDone = stage >= 1;
  const inDone = stage === 2;

  return (
    <div className="flex-1 bg-surface px-page-margin py-gutter-xl flex flex-col justify-between gap-gutter-lg">
      {/* Top Brand & Welcome Header */}
      <header className="flex flex-col items-center text-center gap-gutter-md pt-gutter-md">
        <div className="w-16 h-16 rounded-xl bg-primary-container text-primary inline-flex items-center justify-center shadow-sm">
          <span
            className="material-symbols-outlined material-symbols-filled text-display-lg-mobile"
            aria-hidden="true"
          >
            sentiment_satisfied
          </span>
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-primary">
            Welcome to KindCase
          </span>
          <h1 className="font-headline text-display-lg-mobile text-on-surface text-balance">
            Your retainer routine, without the guesswork
          </h1>
          <p className="font-body text-body-md text-on-surface-muted text-pretty">
            No manual logging or pressure—just gentle, automatic tracking that works in the background.
          </p>
        </div>
      </header>

      {/* How It Works + Interactive Test Your Case Card */}
      <main className="flex flex-col gap-gutter-md">
        <section
          aria-label="How your smart case works"
          className="rounded-xl bg-surface-card text-on-surface-card border border-outline-subtle p-gutter-md shadow-[0_4px_20px_-2px_rgba(18,24,38,0.05)] flex flex-col gap-gutter-sm"
        >
          <div className="flex items-start gap-gutter-sm">
            <span className="w-9 h-9 rounded-full bg-primary-container text-primary inline-flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                sensors
              </span>
            </span>
            <div>
              <h2 className="font-title text-title-md text-on-surface-card">
                Knows when retainers are in or out
              </h2>
              <p className="font-body text-body-sm text-on-surface-muted text-pretty">
                Smart sensors inside the case gently detect when you take your retainers out to eat or place them back in.
              </p>
            </div>
          </div>

          <hr className="border-outline-subtle" />

          <div className="flex items-start gap-gutter-sm">
            <span className="w-9 h-9 rounded-full bg-secondary-container text-warm-coral inline-flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                sync
              </span>
            </span>
            <div>
              <h2 className="font-title text-title-md text-on-surface-card">
                Syncs automatically in the background
              </h2>
              <p className="font-body text-body-sm text-on-surface-muted text-pretty">
                Wear hours update quietly whenever your phone is nearby—even if you forget to open the app.
              </p>
            </div>
          </div>
        </section>

        <section
          aria-label="Test your case"
          className="rounded-xl bg-surface-card text-on-surface-card border border-outline-subtle p-gutter-md shadow-[0_4px_20px_-2px_rgba(18,24,38,0.05)] flex flex-col gap-gutter-sm"
        >
          <div className="flex items-center justify-between gap-gutter-sm">
            <div>
              <h2 className="font-title text-title-md text-on-surface-card">
                Test Your Case
              </h2>
              <p className="font-body text-body-sm text-on-surface-muted text-pretty">
                Take retainer out, then place it back in
              </p>
            </div>
            <span
              role="status"
              className={`shrink-0 inline-flex items-center gap-gutter-xs rounded-full px-gutter-sm py-gutter-xs ${
                inDone
                  ? 'bg-primary-container text-on-primary-container'
                  : 'bg-secondary-container text-on-secondary-container'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  inDone ? 'bg-calming-mint' : 'bg-warm-coral'
                }`}
                aria-hidden="true"
              />
              <span className="font-label text-label-xs">
                {stage === 0 ? 'Waiting' : stage === 1 ? 'Out detected' : 'Case ready!'}
              </span>
            </span>
          </div>

          <div className="grid grid-cols-2 gap-gutter-sm">
            <div
              className={`rounded-lg p-gutter-sm border flex items-center gap-gutter-xs transition-colors ${
                outDone
                  ? 'bg-primary-container border-primary'
                  : 'bg-surface border-outline-subtle'
              }`}
            >
              <span
                className={`material-symbols-outlined text-title-md ${
                  outDone ? 'text-primary' : 'text-on-surface-muted'
                }`}
                aria-hidden="true"
              >
                {outDone ? 'check_circle' : 'radio_button_unchecked'}
              </span>
              <span className="font-label text-label-xs text-on-surface-card">
                1. Taken out
              </span>
            </div>

            <div
              className={`rounded-lg p-gutter-sm border flex items-center gap-gutter-xs transition-colors ${
                inDone
                  ? 'bg-primary-container border-primary'
                  : 'bg-surface border-outline-subtle'
              }`}
            >
              <span
                className={`material-symbols-outlined text-title-md ${
                  inDone ? 'text-primary' : 'text-on-surface-muted'
                }`}
                aria-hidden="true"
              >
                {inDone ? 'check_circle' : 'radio_button_unchecked'}
              </span>
              <span className="font-label text-label-xs text-on-surface-card">
                2. Placed back in
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSimulate}
            className="w-full min-h-[42px] inline-flex items-center justify-center gap-gutter-xs rounded-full bg-primary-container text-on-primary-container px-gutter-md py-gutter-xs font-label text-label-sm transition-colors duration-150 ease-out hover:opacity-90 focus-visible:outline-2 focus-visible:outline-primary active:scale-[0.99]"
          >
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
              play_circle
            </span>
            <span>
              {stage === 0
                ? 'Simulate Case Check'
                : stage === 1
                  ? 'Next: Place Back In'
                  : 'Reset Check'}
            </span>
          </button>
        </section>
      </main>

      <footer className="flex flex-col gap-gutter-sm pb-gutter-sm">
        <button
          type="button"
          onClick={onContinueToDashboard}
          className="w-full min-h-[48px] inline-flex items-center justify-center gap-gutter-sm rounded-full bg-primary text-on-primary px-gutter-lg py-gutter-sm font-label text-label-lg shadow-sm transition-colors duration-150 ease-out hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:scale-[0.99]"
        >
          <span>Continue to Dashboard</span>
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            arrow_forward
          </span>
        </button>
        <p className="font-body text-label-xs text-on-surface-muted text-center">
          You can customize goals and reminders anytime in Settings.
        </p>
      </footer>
    </div>
  );
};
