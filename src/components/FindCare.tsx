import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ConnectionMode } from '../hooks/useEsp32Bridge';
import { ChildProfile } from '../types/kindcase';
import { playGentleChime } from '../utils/chime';

interface FindCareProps {
  profile: ChildProfile;
  connectionMode: ConnectionMode;
  ringing: boolean;
  lostAlertActive: boolean;
  onToggleRing: () => void;
  onTriggerLostAlarm: () => void;
  onMuteAllAlarms: () => void;
  onResetToday: () => void;
  onResetHistory: () => void;
  onToggleHygieneReminder: (enabled: boolean) => void;
  onSyncNow: () => void;
  onOpenBridgeSheet: () => void;
}

export const FindCare: React.FC<FindCareProps> = ({
  profile,
  connectionMode,
  ringing,
  lostAlertActive,
  onToggleRing,
  onTriggerLostAlarm,
  onMuteAllAlarms,
  onResetToday,
  onResetHistory,
  onToggleHygieneReminder,
  onSyncNow,
  onOpenBridgeSheet,
}) => {
  const [syncedBanner, setSyncedBanner] = useState(false);

  const handleRingClick = () => {
    if (!ringing) {
      playGentleChime();
    }
    onToggleRing();
  };

  const handleSync = () => {
    onSyncNow();
    setSyncedBanner(true);
    window.setTimeout(() => {
      setSyncedBanner(false);
    }, 1800);
  };

  return (
    <main className="flex-1 px-page-margin pb-gutter-lg flex flex-col gap-gutter-md">
      {/* Card 1: Find My Case */}
      <section
        aria-label="Find My Case"
        className="rounded-xl bg-surface-card text-on-surface-card border border-outline-subtle p-gutter-md shadow-[0_4px_20px_-2px_rgba(18,24,38,0.05)] flex flex-col gap-gutter-sm"
      >
        <div className="flex items-center justify-between gap-gutter-sm">
          <div>
            <h1 className="font-headline text-headline-md text-on-surface-card">
              Find My Case
            </h1>
            <p className="font-body text-body-sm text-on-surface-muted">
              Play a gentle chime to spot it nearby
            </p>
          </div>
          <span
            role="status"
            className={`inline-flex items-center gap-gutter-xs rounded-full px-gutter-sm py-gutter-xs whitespace-nowrap shrink-0 transition-colors ${
              ringing || lostAlertActive
                ? 'bg-primary-container text-on-primary-container'
                : 'bg-surface-muted text-on-surface-muted'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                ringing || lostAlertActive
                  ? 'bg-calming-mint animate-pulse'
                  : 'bg-on-surface-muted'
              }`}
              aria-hidden="true"
            />
            <span className="font-label text-label-xs">
              {ringing ? 'Ringing' : lostAlertActive ? 'Lost Alert' : 'Ready'}
            </span>
          </span>
        </div>

        {/* Prominent Ring Case / Stop Ringing Buzzer Button */}
        <button
          type="button"
          aria-pressed={ringing}
          onClick={handleRingClick}
          className={`w-full min-h-[46px] inline-flex items-center justify-center gap-gutter-sm rounded-full px-gutter-lg py-gutter-sm shadow-sm font-label text-label-lg transition-all duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:scale-[0.98] ${
            ringing
              ? 'bg-warm-coral text-dark-slate ring-4 ring-secondary-container'
              : 'bg-primary text-on-primary hover:opacity-95'
          }`}
        >
          <span
            className="material-symbols-outlined material-symbols-filled text-title-md"
            aria-hidden="true"
          >
            {ringing ? 'notifications_off' : 'notifications_active'}
          </span>
          <span>{ringing ? 'Stop Ringing' : 'Ring Case'}</span>
        </button>

        {/* Clean Map Preview Card with Expanding Mint Radar Rings */}
        <div className="rounded-lg bg-surface-muted border border-outline-subtle overflow-hidden">
          <div
            className="relative h-36 w-full bg-primary-container overflow-hidden"
            role="img"
            aria-label="Map preview showing last Bluetooth connection spot"
          >
            <svg
              className="w-full h-full"
              viewBox="0 0 350 128"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              preserveAspectRatio="xMidYMid slice"
            >
              <rect width="350" height="128" fill="#E5F4F0" />
              <path d="M0 44H350M0 88H350" stroke="#FFFFFF" strokeWidth="10" />
              <path d="M92 0V128M226 0V128" stroke="#FFFFFF" strokeWidth="10" />
              <path d="M158 0L184 128" stroke="#FFFFFF" strokeWidth="6" />
              <rect x="16" y="54" width="66" height="24" rx="6" fill="#D7E6E2" />
              <rect x="242" y="10" width="88" height="24" rx="6" fill="#D7E6E2" />
              <circle cx="171" cy="64" r="28" fill="#2EC4B6" fillOpacity="0.22" />
              <circle cx="171" cy="64" r="14" fill="#2EC4B6" fillOpacity="0.35" />
              <circle
                cx="171"
                cy="64"
                r="7"
                fill="#006A62"
                stroke="#FFFFFF"
                strokeWidth="2.5"
              />
            </svg>

            <AnimatePresence>
              {(ringing || lostAlertActive) && (
                <div
                  className="absolute inset-0 pointer-events-none flex items-center justify-center"
                  aria-hidden="true"
                >
                  {[0, 0.55, 1.1].map((delay) => (
                    <motion.span
                      key={delay}
                      initial={{ scale: 0.25, opacity: 0.85 }}
                      animate={{ scale: 2.3, opacity: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{
                        duration: 1.8,
                        repeat: Infinity,
                        delay,
                        ease: 'easeOut',
                      }}
                      className="absolute w-24 h-24 rounded-full border-2 border-calming-mint bg-calming-mint/15"
                    />
                  ))}
                </div>
              )}
            </AnimatePresence>
          </div>

          <div className="p-gutter-sm bg-surface-card flex flex-col gap-gutter-xs">
            <div className="flex items-center gap-gutter-xs">
              <span
                className="material-symbols-outlined text-body-md text-primary"
                aria-hidden="true"
              >
                location_on
              </span>
              <span className="font-label text-label-sm text-on-surface-card tabular-nums">
                Phone&apos;s last connection location • {profile.lastLocationAgo}
              </span>
            </div>
            <p className="font-body text-label-xs text-on-surface-muted text-pretty">
              Reflects your phone&apos;s last connected spot via Bluetooth, rather than live GPS tracking.
            </p>
          </div>
        </div>
      </section>

      {/* Card 2: Hygiene & Cleaning */}
      <section
        aria-label="Hygiene and cleaning"
        className="rounded-xl bg-surface-card text-on-surface-card border border-outline-subtle p-gutter-md shadow-[0_4px_20px_-2px_rgba(18,24,38,0.05)] flex flex-col gap-gutter-sm"
      >
        <div className="flex items-center justify-between gap-gutter-sm">
          <div>
            <h2 className="font-headline text-headline-md text-on-surface-card">
              Hygiene &amp; Cleaning
            </h2>
            <p className="font-body text-body-sm text-on-surface-muted">
              Keep the case fresh without harsh routines
            </p>
          </div>
          <span className="w-9 h-9 rounded-full bg-primary-container text-primary inline-flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              cleaning_services
            </span>
          </span>
        </div>

        <div className="flex items-center justify-between gap-gutter-md rounded-lg bg-surface p-gutter-sm border border-outline-subtle">
          <div className="flex flex-col">
            <span className="font-label text-label-sm text-on-surface-card">
              Weekly deep-clean reminder
            </span>
            <span className="font-body text-label-xs text-on-surface-muted">
              Gentle Sunday evening nudge
            </span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={profile.notifications.hygiene}
            aria-label="Toggle weekly deep-clean reminder"
            onClick={() => onToggleHygieneReminder(!profile.notifications.hygiene)}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-primary ${
              profile.notifications.hygiene ? 'bg-calming-mint' : 'bg-neutral-muted'
            }`}
          >
            <motion.span
              animate={{ x: profile.notifications.hygiene ? 20 : 0 }}
              transition={{ type: 'spring', stiffness: 520, damping: 32 }}
              className="inline-block h-5 w-5 rounded-full bg-surface-card shadow-sm"
            />
          </button>
        </div>

        <div className="inline-flex items-center gap-gutter-xs rounded-lg bg-surface-muted text-on-surface-muted px-gutter-sm py-gutter-xs">
          <span
            className="material-symbols-outlined text-body-md text-on-surface-muted"
            aria-hidden="true"
          >
            wb_twilight
          </span>
          <span className="font-label text-label-xs text-on-surface-muted">
            UV Sanitizer: Not available on this hardware model
          </span>
        </div>
      </section>

      {/* Card 3: Device & Sync Diagnostics + ESP32 Hardware Controls */}
      <section
        aria-label="Device and sync diagnostics"
        className="rounded-xl bg-surface-card text-on-surface-card border border-outline-subtle p-gutter-md shadow-[0_4px_20px_-2px_rgba(18,24,38,0.05)] flex flex-col gap-gutter-sm"
      >
        <div className="flex items-center justify-between gap-gutter-sm">
          <h2 className="font-title text-title-md text-on-surface-card">
            Device &amp; Sync Diagnostics
          </h2>
          <button
            type="button"
            onClick={handleSync}
            className="min-h-[36px] shrink-0 inline-flex items-center gap-gutter-xs rounded-full bg-primary-container text-on-primary-container px-gutter-md py-gutter-xs font-label text-label-sm transition-all duration-150 ease-out hover:opacity-90 focus-visible:outline-2 focus-visible:outline-primary active:scale-95 whitespace-nowrap"
          >
            <span
              className={`material-symbols-outlined text-body-md ${
                syncedBanner ? 'animate-spin' : ''
              }`}
              aria-hidden="true"
            >
              sync
            </span>
            <span>{syncedBanner ? 'Synced' : 'Sync Now'}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-gutter-sm">
          <div className="rounded-lg bg-surface p-gutter-sm border border-outline-subtle flex flex-col gap-gutter-xs">
            <span className="font-label text-label-xs text-on-surface-muted">
              Firmware version
            </span>
            <span className="font-label text-label-sm text-on-surface-card tabular-nums">
              {profile.firmware} • Up to date
            </span>
          </div>
          <div className="rounded-lg bg-surface p-gutter-sm border border-outline-subtle flex flex-col gap-gutter-xs">
            <span className="font-label text-label-xs text-on-surface-muted">
              Hardware link
            </span>
            <span className="font-label text-label-sm text-primary">
              {connectionMode === 'usb'
                ? 'USB • 115200'
                : connectionMode === 'ble'
                  ? 'BLE • Linked'
                  : 'Offline Demo'}
            </span>
          </div>
        </div>

        {/* Neat In-App ESP32 Case Controls */}
        <div className="grid grid-cols-2 gap-gutter-xs pt-1">
          <button
            type="button"
            onClick={onTriggerLostAlarm}
            className="min-h-[38px] rounded-lg bg-surface border border-outline-subtle px-2.5 py-1.5 font-label text-label-xs text-on-surface-card hover:bg-surface-muted transition-colors inline-flex items-center justify-center gap-1.5"
          >
            <span className="material-symbols-outlined text-body-sm text-warm-coral" aria-hidden="true">
              campaign
            </span>
            <span>Lost Alarm</span>
          </button>

          <button
            type="button"
            onClick={onMuteAllAlarms}
            className="min-h-[38px] rounded-lg bg-surface border border-outline-subtle px-2.5 py-1.5 font-label text-label-xs text-on-surface-card hover:bg-surface-muted transition-colors inline-flex items-center justify-center gap-1.5"
          >
            <span className="material-symbols-outlined text-body-sm text-primary" aria-hidden="true">
              volume_off
            </span>
            <span>Mute Alarms</span>
          </button>

          <button
            type="button"
            onClick={onResetToday}
            className="min-h-[38px] rounded-lg bg-surface border border-outline-subtle px-2.5 py-1.5 font-label text-label-xs text-on-surface-card hover:bg-surface-muted transition-colors inline-flex items-center justify-center gap-1.5"
          >
            <span className="material-symbols-outlined text-body-sm text-on-surface-muted" aria-hidden="true">
              restart_alt
            </span>
            <span>Reset Today</span>
          </button>

          <button
            type="button"
            onClick={onResetHistory}
            className="min-h-[38px] rounded-lg bg-surface border border-outline-subtle px-2.5 py-1.5 font-label text-label-xs text-on-surface-card hover:bg-surface-muted transition-colors inline-flex items-center justify-center gap-1.5"
          >
            <span className="material-symbols-outlined text-body-sm text-on-surface-muted" aria-hidden="true">
              delete_sweep
            </span>
            <span>Reset History</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenBridgeSheet}
          className="w-full min-h-[42px] rounded-full bg-primary-container text-on-primary-container px-gutter-md py-gutter-xs font-label text-label-sm hover:opacity-90 transition-opacity inline-flex items-center justify-center gap-1.5"
        >
          <span className="material-symbols-outlined text-body-md" aria-hidden="true">
            cable
          </span>
          <span>USB / BLE Connection, Serial Log &amp; Sketch</span>
        </button>
      </section>
    </main>
  );
};
