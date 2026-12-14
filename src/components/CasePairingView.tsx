import React, { useState } from 'react';
import { ChildProfile, RetainerType } from '../types/kindcase';

interface CasePairingViewProps {
  profiles: ChildProfile[];
  initialProfileId?: string | null;
  onBack: () => void;
  onSaveProfile: (payload: {
    existingProfileId: string | null;
    name: string;
    retainerType: RetainerType;
    dailyGoalHours: number;
    caseConnected: boolean;
  }) => void;
}

const RETAINER_TYPES: RetainerType[] = [
  'Upper + Lower',
  'Upper Only',
  'Night Guard',
];

const GOAL_OPTIONS = [10, 20, 22];

export const CasePairingView: React.FC<CasePairingViewProps> = ({
  profiles,
  initialProfileId = null,
  onBack,
  onSaveProfile,
}) => {
  const initialExisting = initialProfileId
    ? profiles.find((p) => p.id === initialProfileId) ?? null
    : null;

  const [selectedId, setSelectedId] = useState<string | 'new'>(
    initialExisting ? initialExisting.id : 'new'
  );
  const [name, setName] = useState<string>(
    initialExisting ? initialExisting.name : 'Sam'
  );
  const [retainerType, setRetainerType] = useState<RetainerType>(
    initialExisting ? initialExisting.retainerType : 'Upper + Lower'
  );
  const [dailyGoalHours, setDailyGoalHours] = useState<number>(
    initialExisting ? initialExisting.dailyGoalHours : 22
  );
  const [connected, setConnected] = useState<boolean>(Boolean(initialExisting));
  const [savedFeedback, setSavedFeedback] = useState<boolean>(false);

  const handleSelectTarget = (target: string | 'new') => {
    setSelectedId(target);
    setSavedFeedback(false);
    if (target === 'new') {
      setName('Sam');
      setRetainerType('Upper + Lower');
      setDailyGoalHours(22);
    } else {
      const found = profiles.find((p) => p.id === target);
      if (found) {
        setName(found.name);
        setRetainerType(found.retainerType);
        setDailyGoalHours(found.dailyGoalHours);
      }
    }
  };

  const handleSave = () => {
    const trimmed = name.trim() || 'Sam';
    setSavedFeedback(true);
    onSaveProfile({
      existingProfileId: selectedId === 'new' ? null : selectedId,
      name: trimmed,
      retainerType,
      dailyGoalHours,
      caseConnected: connected,
    });
  };

  return (
    <div className="flex-1 bg-surface px-page-margin py-gutter-lg flex flex-col justify-between gap-gutter-md">
      <header className="flex items-center justify-between gap-gutter-sm">
        <button
          type="button"
          aria-label="Go back"
          onClick={onBack}
          className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface-card text-on-surface-card border border-outline transition-colors duration-150 ease-out hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-primary active:scale-95"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            arrow_back
          </span>
        </button>

        <h1 className="font-headline text-headline-md text-on-surface">
          Pair Smart Case
        </h1>

        <span className="rounded-full bg-primary-container text-on-primary-container px-gutter-sm py-gutter-xs font-label text-label-xs tabular-nums">
          Setup
        </span>
      </header>

      <main className="flex-1 flex flex-col gap-gutter-md">
        <section
          aria-label="Nearby smart case"
          className="rounded-xl bg-surface-card text-on-surface-card border border-outline-subtle p-gutter-md shadow-[0_4px_20px_-2px_rgba(18,24,38,0.05)] flex flex-col gap-gutter-sm"
        >
          <div className="flex items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <span className="w-11 h-11 rounded-full bg-primary-container text-primary inline-flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                  bluetooth_searching
                </span>
              </span>
              <div>
                <h2 className="font-title text-title-md text-on-surface-card">
                  KindCase Mini
                </h2>
                <p className="font-body text-label-xs text-on-surface-muted tabular-nums">
                  Case #KC-4082 • 94% battery
                </p>
              </div>
            </div>

            <span
              role="status"
              className="shrink-0 inline-flex items-center gap-gutter-xs rounded-full bg-primary-container text-on-primary-container px-gutter-sm py-gutter-xs"
            >
              <span className="w-2 h-2 rounded-full bg-calming-mint" aria-hidden="true" />
              <span className="font-label text-label-xs">
                {connected ? 'Paired' : 'Found'}
              </span>
            </span>
          </div>

          <p className="font-body text-body-sm text-on-surface-muted text-pretty">
            Keep your case lid open nearby so your phone can link to it over Bluetooth.
          </p>

          <button
            type="button"
            onClick={() => setConnected((prev) => !prev)}
            className="w-full min-h-[42px] inline-flex items-center justify-center gap-gutter-xs rounded-full bg-primary-container text-on-primary-container px-gutter-md py-gutter-xs font-label text-label-sm transition-colors duration-150 ease-out hover:opacity-90 focus-visible:outline-2 focus-visible:outline-primary active:scale-[0.99]"
          >
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
              bluetooth_connected
            </span>
            <span>{connected ? 'Connected' : 'Connect Case'}</span>
          </button>
        </section>

        <section
          aria-label="Assign to child profile"
          className="rounded-xl bg-surface-card text-on-surface-card border border-outline-subtle p-gutter-md shadow-[0_4px_20px_-2px_rgba(18,24,38,0.05)] flex flex-col gap-gutter-md"
        >
          <div>
            <h2 className="font-title text-title-md text-on-surface-card">
              Who is this case for?
            </h2>
            <p className="font-body text-body-sm text-on-surface-muted">
              Link it to a child profile for tailored reminders
            </p>
          </div>

          <div className="grid grid-cols-3 gap-gutter-xs" role="group" aria-label="Select profile">
            {profiles.slice(0, 2).map((p) => {
              const active = selectedId === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleSelectTarget(p.id)}
                  className={`min-h-[40px] rounded-lg border px-gutter-sm py-gutter-sm font-label text-label-sm transition-colors ${
                    active
                      ? 'border-primary bg-primary-container text-on-primary-container'
                      : 'border-outline bg-surface text-on-surface-card hover:bg-surface-muted'
                  }`}
                >
                  {p.name}
                </button>
              );
            })}
            <button
              type="button"
              aria-pressed={selectedId === 'new'}
              onClick={() => handleSelectTarget('new')}
              className={`min-h-[40px] rounded-lg border px-gutter-sm py-gutter-sm font-label text-label-sm transition-colors ${
                selectedId === 'new'
                  ? 'border-primary bg-primary-container text-on-primary-container'
                  : 'border-outline bg-surface text-on-surface-card hover:bg-surface-muted'
              }`}
            >
              + New
            </button>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="child-name-input"
              className="font-label text-label-sm text-on-surface-card"
            >
              Child&apos;s first name
            </label>
            <input
              id="child-name-input"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setSavedFeedback(false);
              }}
              className="w-full min-h-[42px] rounded-lg border border-outline bg-surface px-gutter-md py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-primary focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-on-surface-card">
              Retainer type
            </span>
            <div className="grid grid-cols-3 gap-gutter-xs" role="group" aria-label="Retainer type">
              {RETAINER_TYPES.map((type) => {
                const active = retainerType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setRetainerType(type)}
                    className={`min-h-[36px] rounded-full px-gutter-sm py-gutter-xs font-label text-label-xs transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-primary-container text-on-primary-container'
                        : 'bg-surface-muted text-on-surface-muted hover:text-on-surface'
                    }`}
                  >
                    {type}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-sm text-on-surface-card">
              Daily wear goal
            </span>
            <div
              className="inline-flex rounded-full bg-surface-muted p-gutter-xs gap-gutter-xs"
              role="group"
              aria-label="Daily wear goal"
            >
              {GOAL_OPTIONS.map((goal) => {
                const active = dailyGoalHours === goal;
                return (
                  <button
                    key={goal}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setDailyGoalHours(goal)}
                    className={`min-h-[30px] rounded-full px-gutter-sm py-gutter-xs font-label text-label-xs transition-colors tabular-nums ${
                      active
                        ? 'bg-surface-card text-primary shadow-sm'
                        : 'text-on-surface-muted hover:text-on-surface'
                    }`}
                  >
                    {goal}h
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <footer className="flex flex-col gap-gutter-xs pt-gutter-xs">
        <button
          type="button"
          onClick={handleSave}
          className="w-full min-h-[46px] inline-flex items-center justify-center gap-gutter-sm rounded-full bg-primary text-on-primary px-gutter-lg py-gutter-sm font-label text-label-lg shadow-sm transition-colors duration-150 ease-out hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:scale-[0.99]"
        >
          <span>Pair &amp; Save Profile</span>
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            check
          </span>
        </button>
        {savedFeedback && (
          <p className="font-body text-label-xs text-primary text-center">
            {name.trim() || 'Sam'}&apos;s KindCase Mini is paired and ready!
          </p>
        )}
      </footer>
    </div>
  );
};
