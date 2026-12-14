import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { SerialLogEntry } from '../hooks/useEsp32Serial';

interface RawSerialDrawerProps {
  logs: SerialLogEntry[];
  isUsbConnected: boolean;
  onClearLogs: () => void;
}

export const RawSerialDrawer: React.FC<RawSerialDrawerProps> = ({
  logs,
  isUsbConnected,
  onClearLogs,
}) => {
  const [open, setOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs, open]);

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div className="rounded-lg bg-dark-slate text-soft-alabaster border border-white/10 shadow-lg overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2.5">
          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            className="flex items-center gap-2.5 text-left font-label text-label-sm text-soft-alabaster hover:text-calming-mint transition-colors"
            aria-expanded={open}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                isUsbConnected ? 'bg-calming-mint animate-pulse' : 'bg-white/30'
              }`}
              aria-hidden="true"
            />
            <span>Raw Serial Log</span>
            <span className="font-mono text-xs text-white/60 tabular-nums">
              ({logs.length})
            </span>
            <span
              className={`material-symbols-outlined text-body-md transition-transform duration-150 ${
                open ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            >
              keyboard_arrow_up
            </span>
          </button>

          {open && (
            <button
              type="button"
              onClick={onClearLogs}
              className="font-label text-label-xs text-white/70 hover:text-white px-2 py-1 rounded hover:bg-white/10 transition-colors"
            >
              Clear
            </button>
          )}
        </div>

        <AnimatePresence initial={false}>
          {open && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 180, opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
              className="overflow-hidden border-t border-white/10"
            >
              <div
                ref={scrollRef}
                className="h-[180px] overflow-y-auto px-4 py-2.5 font-mono text-xs space-y-1 bg-[#0B0F19]"
              >
                {logs.length === 0 ? (
                  <p className="text-white/40">No serial traffic yet.</p>
                ) : (
                  logs.map((entry) => (
                    <div key={entry.id} className="flex items-start gap-2 leading-relaxed">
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
                                ? 'text-white/70'
                                : 'text-sky-300'
                        }`}
                      >
                        [{entry.direction}]
                      </span>
                      <span
                        className={`break-all ${
                          entry.isAppData ? 'text-white font-medium' : 'text-white/75'
                        }`}
                      >
                        {entry.text}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
