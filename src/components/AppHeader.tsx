import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ConnectionMode } from '../hooks/useEsp32Bridge';
import { ChildProfile, ScreenView } from '../types/kindcase';

interface AppHeaderProps {
  profiles: ChildProfile[];
  activeProfile: ChildProfile;
  connectionMode: ConnectionMode;
  onSelectProfile: (profileId: string) => void;
  onNavigateScreen: (screen: ScreenView) => void;
  onOpenBridgeSheet: () => void;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  profiles,
  activeProfile,
  connectionMode,
  onSelectProfile,
  onNavigateScreen,
  onOpenBridgeSheet,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const isLive = connectionMode !== 'none';
  const syncLabel =
    connectionMode === 'usb'
      ? 'Connected • USB Live'
      : connectionMode === 'ble'
        ? 'Connected • BLE Live'
        : activeProfile.lastSyncedSecondsAgo <= 2
          ? 'Last synced just now • Connect'
          : `Last synced ${activeProfile.lastSyncedSecondsAgo}s ago • Connect`;

  const batteryIcon =
    activeProfile.battery >= 85
      ? 'battery_5_bar'
      : activeProfile.battery >= 50
        ? 'battery_4_bar'
        : activeProfile.battery >= 25
          ? 'battery_2_bar'
          : 'battery_1_bar';

  return (
    <header className="px-page-margin pt-gutter-lg pb-gutter-sm flex flex-col gap-gutter-sm shrink-0">
      <div className="flex items-center justify-between gap-gutter-sm">
        {/* Profile Switcher Pill */}
        <div className="relative" ref={containerRef}>
          <button
            type="button"
            aria-expanded={menuOpen}
            aria-haspopup="listbox"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="min-h-[40px] inline-flex items-center gap-gutter-sm rounded-full bg-surface-card text-on-surface-card border border-outline px-gutter-md py-gutter-xs shadow-sm transition-all duration-150 ease-out hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-primary active:scale-95 whitespace-nowrap shrink-0"
          >
            <span className="w-6 h-6 rounded-full bg-primary-container text-on-primary-container inline-flex items-center justify-center font-label text-label-sm">
              {activeProfile.initial}
            </span>
            <span className="font-label text-label-lg text-on-surface-card">
              {activeProfile.name}
            </span>
            <span
              className={`material-symbols-outlined text-body-md text-on-surface-muted transition-transform duration-150 ${
                menuOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            >
              expand_more
            </span>
          </button>

          <AnimatePresence>
            {menuOpen && (
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.96 }}
                transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                role="listbox"
                aria-label="Switch child profile"
                className="absolute left-0 mt-gutter-xs w-52 rounded-lg bg-surface-card border border-outline shadow-lg p-gutter-xs z-30 flex flex-col gap-1 origin-top-left"
              >
                {profiles.map((profile) => {
                  const selected = profile.id === activeProfile.id;
                  return (
                    <button
                      key={profile.id}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => {
                        onSelectProfile(profile.id);
                        setMenuOpen(false);
                      }}
                      className={`w-full min-h-[40px] flex items-center justify-between rounded-md px-gutter-sm py-gutter-xs font-label text-label-sm transition-colors text-left ${
                        selected
                          ? 'bg-primary-container text-on-primary-container'
                          : 'text-on-surface-card hover:bg-surface-muted'
                      }`}
                    >
                      <span className="truncate">
                        {profile.name} ({profile.retainerType})
                      </span>
                      {selected && (
                        <span className="material-symbols-outlined text-body-sm shrink-0" aria-hidden="true">
                          check
                        </span>
                      )}
                    </button>
                  );
                })}

                <hr className="border-outline-subtle my-0.5" />

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onNavigateScreen('case-pairing');
                  }}
                  className="w-full min-h-[38px] flex items-center gap-gutter-xs rounded-md px-gutter-sm py-gutter-xs text-primary hover:bg-primary-container/60 font-label text-label-sm transition-colors text-left"
                >
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    add_circle
                  </span>
                  <span>Pair New Case</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onNavigateScreen('onboarding');
                  }}
                  className="w-full min-h-[38px] flex items-center gap-gutter-xs rounded-md px-gutter-sm py-gutter-xs text-on-surface-muted hover:bg-surface-muted font-label text-label-sm transition-colors text-left"
                >
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    sensors
                  </span>
                  <span>Test Your Case Guide</span>
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Case Battery Indicator */}
        <div
          role="status"
          aria-label={`Case battery ${activeProfile.battery} percent`}
          className="min-h-[40px] inline-flex items-center gap-gutter-xs rounded-full bg-surface-card text-on-surface-card border border-outline px-gutter-md py-gutter-xs shadow-sm whitespace-nowrap shrink-0"
        >
          <span className="material-symbols-outlined text-body-md text-primary" aria-hidden="true">
            {batteryIcon}
          </span>
          <span className="font-label text-label-sm text-on-surface-card tabular-nums">
            {activeProfile.battery}%
          </span>
        </div>
      </div>

      {/* Interactive Connection Health Pill (Opens In-App Hardware Sheet) */}
      <div className="flex items-center justify-between gap-gutter-sm">
        <button
          type="button"
          onClick={onOpenBridgeSheet}
          className={`inline-flex items-center gap-gutter-xs rounded-full px-gutter-sm py-gutter-xs shadow-sm border transition-all duration-150 active:scale-95 ${
            isLive
              ? 'bg-primary-container border-calming-mint/50 hover:opacity-90'
              : 'bg-surface-card border-outline-subtle hover:bg-surface-muted'
          }`}
        >
          <span
            role="status"
            aria-label={isLive ? 'ESP32 Connected Live' : 'Case offline'}
            className={`inline-block w-2 h-2 rounded-full ${
              isLive
                ? 'bg-calming-mint animate-pulse shadow-[0_0_8px_#2EC4B6]'
                : 'bg-status-green'
            }`}
          />
          <span
            className={`font-label text-label-xs tabular-nums ${
              isLive ? 'text-on-primary-container font-semibold' : 'text-on-surface-muted'
            }`}
          >
            {syncLabel}
          </span>
        </button>

        <span className="font-body text-body-sm text-on-surface-muted tabular-nums">
          Daily goal: {activeProfile.dailyGoalHours} hrs
        </span>
      </div>
    </header>
  );
};
