import { useCallback, useEffect, useRef, useState } from 'react';
import { playGentleChime } from '../utils/chime';

export type RetainerHardwareState = 'IN_MOUTH' | 'IN_CASE';

export interface SerialLogEntry {
  id: string;
  timestamp: string;
  direction: 'rx' | 'tx' | 'sys';
  text: string;
  isAppData?: boolean;
}

export interface ParsedAppData {
  state: RetainerHardwareState;
  wornSec: number;
  inCaseSec: number;
}

interface SerialPortLike {
  open(options: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
  readable: ReadableStream<Uint8Array> | null;
  writable: WritableStream<Uint8Array> | null;
}

interface NavigatorSerialLike {
  requestPort(): Promise<SerialPortLike>;
}

function getSerialApi(): NavigatorSerialLike | null {
  const nav = navigator as unknown as { serial?: NavigatorSerialLike };
  return nav?.serial ?? null;
}

function nowTimeLabel(): string {
  const d = new Date();
  return d.toLocaleTimeString([], {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function parseAppDataLine(rawLine: string): ParsedAppData | null {
  const line = rawLine.trim();
  if (!line.startsWith('APP_DATA|')) return null;

  const parts = line.split('|');
  if (parts.length !== 4) return null;

  const rawState = parts[1].trim().toUpperCase();
  if (rawState !== 'IN_MOUTH' && rawState !== 'IN_CASE') return null;

  const wornSec = Number.parseInt(parts[2].trim(), 10);
  const inCaseSec = Number.parseInt(parts[3].trim(), 10);
  if (!Number.isFinite(wornSec) || !Number.isFinite(inCaseSec)) return null;

  return {
    state: rawState,
    wornSec: Math.max(0, wornSec),
    inCaseSec: Math.max(0, inCaseSec),
  };
}

interface UseEsp32SerialOptions {
  onAppData: (data: ParsedAppData) => void;
}

export function useEsp32Serial({ onAppData }: UseEsp32SerialOptions) {
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [logs, setLogs] = useState<SerialLogEntry[]>([
    {
      id: 'init-1',
      timestamp: nowTimeLabel(),
      direction: 'sys',
      text: 'Ready for ESP32 USB connection at 115200 baud.',
    },
  ]);

  const portRef = useRef<SerialPortLike | null>(null);
  const readerRef = useRef<ReadableStreamDefaultReader<string> | null>(null);
  const pipeDoneRef = useRef<Promise<void> | null>(null);
  const onAppDataRef = useRef(onAppData);

  useEffect(() => {
    onAppDataRef.current = onAppData;
  }, [onAppData]);

  const appendLog = useCallback(
    (direction: 'rx' | 'tx' | 'sys', text: string, isAppData = false) => {
      const entry: SerialLogEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: nowTimeLabel(),
        direction,
        text,
        isAppData,
      };
      setLogs((prev) => [...prev.slice(-149), entry]);
    },
    []
  );

  const disconnect = useCallback(async () => {
    try {
      if (readerRef.current) {
        await readerRef.current.cancel();
        readerRef.current.releaseLock();
        readerRef.current = null;
      }
      if (pipeDoneRef.current) {
        await pipeDoneRef.current.catch(() => undefined);
        pipeDoneRef.current = null;
      }
      if (portRef.current) {
        await portRef.current.close();
        portRef.current = null;
      }
    } catch {
      // Ignore port close race conditions
    } finally {
      setIsConnected(false);
      setIsConnecting(false);
      appendLog('sys', 'USB serial disconnected.');
    }
  }, [appendLog]);

  const connect = useCallback(async () => {
    const serial = getSerialApi();
    if (!serial) {
      const msg =
        'Web Serial API is not supported in this browser. Use Chrome or Edge over HTTPS/localhost.';
      setErrorMessage(msg);
      appendLog('sys', msg);
      return;
    }

    setErrorMessage(null);
    setIsConnecting(true);

    try {
      const port = await serial.requestPort();
      await port.open({ baudRate: 115200 });
      portRef.current = port;
      setIsConnected(true);
      setIsConnecting(false);
      playGentleChime();
      appendLog('sys', 'Connected to ESP32 over USB (115200 baud).');

      if (port.readable) {
        const textDecoder = new TextDecoderStream();
        const writableStream =
          textDecoder.writable as unknown as WritableStream<Uint8Array>;
        pipeDoneRef.current = port.readable.pipeTo(writableStream).catch(() => undefined);
        const reader = textDecoder.readable.getReader();
        readerRef.current = reader;

        let lineBuffer = '';

        (async () => {
          try {
            while (true) {
              const { value, done } = await reader.read();
              if (done) break;
              if (!value) continue;

              lineBuffer += value;
              const lines = lineBuffer.split(/\r?\n/);
              lineBuffer = lines.pop() ?? '';

              for (const line of lines) {
                const trimmed = line.trim();
                if (!trimmed) continue;
                const parsed = parseAppDataLine(trimmed);
                appendLog('rx', trimmed, Boolean(parsed));
                if (parsed) {
                  onAppDataRef.current(parsed);
                }
              }
            }
          } catch {
            // Stream closed or device unplugged
          } finally {
            setIsConnected(false);
            readerRef.current = null;
          }
        })();
      }
    } catch (err) {
      setIsConnecting(false);
      const message =
        err instanceof Error ? err.message : 'Could not open USB serial port.';
      if (!message.toLowerCase().includes('no port selected')) {
        setErrorMessage(message);
      }
      appendLog('sys', `Connection cancelled or failed: ${message}`);
    }
  }, [appendLog]);

  const sendCommand = useCallback(
    async (command: string) => {
      const clean = command.endsWith('\n') ? command : `${command}\n`;
      const display = clean.trim();

      if (!portRef.current || !portRef.current.writable) {
        appendLog('tx', `${display} (local fallback — USB not connected)`);
        return false;
      }

      try {
        const writer = portRef.current.writable.getWriter();
        const encoded = new TextEncoder().encode(clean);
        await writer.write(encoded);
        writer.releaseLock();
        appendLog('tx', display);
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Write failed';
        appendLog('sys', `Serial write error (${display}): ${msg}`);
        return false;
      }
    },
    [appendLog]
  );

  const clearLogs = useCallback(() => {
    setLogs([]);
  }, []);

  useEffect(() => {
    return () => {
      if (portRef.current) {
        disconnect();
      }
    };
  }, [disconnect]);

  return {
    isSupported: getSerialApi() !== null,
    isConnected,
    isConnecting,
    errorMessage,
    logs,
    connect,
    disconnect,
    sendCommand,
    appendLog,
    clearLogs,
  };
}
