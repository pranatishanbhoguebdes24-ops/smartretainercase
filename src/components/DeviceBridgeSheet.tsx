import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ESP32_V6_SKETCH } from '../data/esp32Firmware';
import { ConnectionMode, SerialLogEntry } from '../hooks/useEsp32Bridge';

interface DeviceBridgeSheetProps {
  open: boolean;
  connectionMode: ConnectionMode;
  isConnecting: boolean;
  errorMessage: string | null;
  inMouth: boolean;
  logs: SerialLogEntry[];
  onClose: () => void;
  onConnectUsb: () => void;
  onConnectBle: () => void;
  onDisconnect: () => void;
  onToggleSimulate: () => void;
  onClearLogs: () => void;
}

export const DeviceBridgeSheet: React.FC<DeviceBridgeSheetProps> = ({
  open,
  connectionMode,
  isConnecting,
  errorMessage,
  inMouth,
  logs,
  onClose,
  onConnectUsb,
  onConnectBle,
  onDisconnect,
  onToggleSimulate,
  onClearLogs,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'controls' | 'log' | 'sketch'>('controls');
  const [copied, setCopied] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open && activeSubTab === 'log' && logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [open, activeSubTab, logs]);

  const handleCopySketch = async () => {
    try {
      await navigator.clipboard.writeText(ESP32_V6_SKETCH);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="absolute inset-0 z-50 bg-dark-slate/45 backdrop-blur-xs flex items-end justify-center"
          onClick={onClose}
        >
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 380, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-h-[86%] bg-surface-card rounded-t-[28px] border-t border-outline shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Drag Handle & Sheet Header */}
            <div className="px-page-margin pt-3 pb-gutter-sm border-b border-outline-subtle flex flex-col gap-2 shrink-0">
              <div className="w-10 h-1 rounded-full bg-neutral-muted mx-auto" aria-hidden="true" />

              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-headline text-headline-md text-on-surface-card">
                    Smart Case Hardware
                  </h2>
                  <p className="font-body text-label-xs text-on-surface-muted">
                    {connectionMode === 'usb'
                      ? 'Connected via USB Serial (115200 baud)'
                      : connectionMode === 'ble'
                        ? 'Connected via Bluetooth (RetainerCase)'
                        : 'Offline • Ready for USB, BLE, or Demo'}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close hardware panel"
                  onClick={onClose}
                  className="w-9 h-9 rounded-full bg-surface-muted text-on-surface-card inline-flex items-center justify-center hover:bg-outline transition-colors"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    close
                  </span>
                </button>
              </div>

              {/* Clean Segmented Tabs inside Sheet */}
              <div className="grid grid-cols-3 gap-1 rounded-full bg-surface-muted p-1">
                {(
                  [
                    { id: 'controls', label: 'Connection' },
                    { id: 'log', label: `Serial (${logs.length})` },
                    { id: 'sketch', label: 'ESP32 Code' },
                  ] as const
                ).map((tab) => {
                  const active = activeSubTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveSubTab(tab.id)}
                      className={`rounded-full py-1.5 px-2 font-label text-label-xs transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-surface-card text-primary shadow-sm'
                          : 'text-on-surface-muted hover:text-on-surface'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sheet Body */}
            <div className="flex-1 overflow-y-auto p-page-margin flex flex-col gap-gutter-sm">
              {activeSubTab === 'controls' && (
                <>
                  {errorMessage && (
                    <div className="rounded-lg bg-secondary-container text-on-secondary-container px-3 py-2 font-body text-label-xs border border-warm-coral/30">
                      {errorMessage}
                    </div>
                  )}

                  {/* USB Serial Connect Card */}
                  <div className="rounded-xl bg-surface p-gutter-sm border border-outline-subtle flex flex-col gap-gutter-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="w-9 h-9 rounded-full bg-primary-container text-primary inline-flex items-center justify-center shrink-0">
                          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                            usb
                          </span>
                        </span>
                        <div>
                          <span className="font-label text-label-sm text-on-surface-card block">
                            USB Serial Bridge
                          </span>
                          <span className="font-body text-label-xs text-on-surface-muted">
                            115200 baud • APP_DATA stream
                          </span>
                        </div>
                      </div>
                      {connectionMode === 'usb' ? (
                        <button
                          type="button"
                          onClick={onDisconnect}
                          className="rounded-full bg-secondary-container text-on-secondary-container px-3 py-1.5 font-label text-label-xs hover:opacity-90"
                        >
                          Disconnect
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isConnecting}
                          onClick={onConnectUsb}
                          className="rounded-full bg-primary text-on-primary px-3.5 py-1.5 font-label text-label-xs hover:opacity-95 disabled:opacity-60"
                        >
                          {isConnecting ? 'Opening...' : 'Connect USB'}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Bluetooth BLE Connect Card */}
                  <div className="rounded-xl bg-surface p-gutter-sm border border-outline-subtle flex flex-col gap-gutter-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="w-9 h-9 rounded-full bg-primary-container text-primary inline-flex items-center justify-center shrink-0">
                          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                            bluetooth
                          </span>
                        </span>
                        <div>
                          <span className="font-label text-label-sm text-on-surface-card block">
                            Bluetooth Low Energy
                          </span>
                          <span className="font-body text-label-xs text-on-surface-muted">
                            Device: RetainerCase • TimeSync &amp; History
                          </span>
                        </div>
                      </div>
                      {connectionMode === 'ble' ? (
                        <button
                          type="button"
                          onClick={onDisconnect}
                          className="rounded-full bg-secondary-container text-on-secondary-container px-3 py-1.5 font-label text-label-xs hover:opacity-90"
                        >
                          Disconnect
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isConnecting}
                          onClick={onConnectBle}
                          className="rounded-full bg-primary-container text-on-primary-container px-3.5 py-1.5 font-label text-label-xs hover:opacity-90 disabled:opacity-60"
                        >
                          {isConnecting ? 'Pairing...' : 'Connect BLE'}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Offline Simulation Fallback */}
                  <div className="rounded-xl bg-surface p-gutter-sm border border-outline-subtle flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="w-9 h-9 rounded-full bg-secondary-container text-warm-coral inline-flex items-center justify-center shrink-0">
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          sensors
                        </span>
                      </span>
                      <div>
                        <span className="font-label text-label-sm text-on-surface-card block">
                          Demo State Simulator
                        </span>
                        <span className="font-body text-label-xs text-on-surface-muted">
                          Switch between IN_MOUTH &amp; IN_CASE
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={onToggleSimulate}
                      className={`rounded-full px-3 py-1.5 font-label text-label-xs transition-colors whitespace-nowrap ${
                        inMouth
                          ? 'bg-primary-container text-on-primary-container'
                          : 'bg-secondary-container text-on-secondary-container'
                      }`}
                    >
                      {inMouth ? 'In Mouth' : 'In Case'}
                    </button>
                  </div>
                </>
              )}

              {activeSubTab === 'log' && (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-label-xs text-on-surface-muted">
                      Live RX / TX Stream
                    </span>
                    <button
                      type="button"
                      onClick={onClearLogs}
                      className="font-label text-label-xs text-primary hover:underline"
                    >
                      Clear Log
                    </button>
                  </div>
                  <div
                    ref={logRef}
                    className="h-64 overflow-y-auto rounded-lg bg-dark-slate text-soft-alabaster p-3 font-mono text-[11px] space-y-1"
                  >
                    {logs.length === 0 ? (
                      <p className="text-white/40">No serial traffic yet.</p>
                    ) : (
                      logs.map((entry) => (
                        <div key={entry.id} className="flex items-start gap-1.5 leading-relaxed">
                          <span className="text-white/40 shrink-0 tabular-nums">
                            {entry.timestamp}
                          </span>
                          <span
                            className={`shrink-0 uppercase font-semibold ${
                              entry.direction === 'tx'
                                ? 'text-warm-coral'
                                : entry.isAppData
                                  ? 'text-calming-mint'
                                  : entry.direction === 'rx'
                                    ? 'text-white/75'
                                    : 'text-sky-300'
                            }`}
                          >
                            [{entry.direction}]
                          </span>
                          <span className="break-all text-white/90">{entry.text}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {activeSubTab === 'sketch' && (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-label-xs text-on-surface-muted">
                      Smart Retainer Case v6 (ESP32)
                    </span>
                    <button
                      type="button"
                      onClick={handleCopySketch}
                      className="inline-flex items-center gap-1 rounded-full bg-primary-container text-on-primary-container px-3 py-1 font-label text-label-xs hover:opacity-90"
                    >
                      <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                        {copied ? 'check' : 'content_copy'}
                      </span>
                      <span>{copied ? 'Copied' : 'Copy Code'}</span>
                    </button>
                  </div>
                  <pre className="h-64 overflow-auto rounded-lg bg-dark-slate text-soft-alabaster p-3 font-mono text-[10px] leading-relaxed">
                    {ESP32_V6_SKETCH}
                  </pre>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
