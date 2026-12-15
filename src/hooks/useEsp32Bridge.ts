import { useCallback, useEffect, useRef, useState } from 'react';
import { playGentleChime } from '../utils/chime';

export type RetainerHardwareState = 'IN_MOUTH' | 'IN_CASE';
export type ConnectionMode = 'none' | 'usb' | 'ble';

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

export interface BleHistoryDay {
  daysAgo: number;
  wornSec: number;
  inCaseSec: number;
}

// Exact BLE UUIDs from Smart Retainer Case v6 firmware
export const BLE_DEVICE_NAME = 'RetainerCase';
export const BLE_SERVICE_UUID = '7a1c0001-5b6d-4a3e-9c1f-2d8e4b6a9f10';
export const BLE_CHAR_TODAY_UUID = '7a1c0002-5b6d-4a3e-9c1f-2d8e4b6a9f10';
export const BLE_CHAR_TIMESYNC_UUID = '7a1c0003-5b6d-4a3e-9c1f-2d8e4b6a9f10';
export const BLE_CHAR_HISTORY_UUID = '7a1c0004-5b6d-4a3e-9c1f-2d8e4b6a9f10';
export const BLE_CHAR_COMMAND_UUID = '7a1c0005-5b6d-4a3e-9c1f-2d8e4b6a9f10';
export const BLE_BATTERY_SERVICE_UUID = 0x180f;
export const BLE_BATTERY_CHAR_UUID = 0x2a19;

interface SerialPortLike {
  open(options: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
  readable: ReadableStream<Uint8Array> | null;
  writable: WritableStream<Uint8Array> | null;
}

interface NavigatorSerialLike {
  requestPort(): Promise<SerialPortLike>;
}

interface BleCharacteristicLike {
  readValue(): Promise<DataView>;
  writeValue(value: BufferSource): Promise<void>;
  startNotifications(): Promise<BleCharacteristicLike>;
  addEventListener(type: string, listener: (ev: Event) => void): void;
  value?: DataView;
}

interface BleServiceLike {
  getCharacteristic(uuid: string | number): Promise<BleCharacteristicLike>;
}

interface BleServerLike {
  connected: boolean;
  connect(): Promise<BleServerLike>;
  disconnect(): void;
  getPrimaryService(uuid: string | number): Promise<BleServiceLike>;
}

interface BleDeviceLike {
  name?: string;
  gatt?: BleServerLike;
  addEventListener(type: string, listener: () => void): void;
}

interface NavigatorBleLike {
  requestDevice(options: {
    filters?: Array<{ name?: string; services?: Array<string | number> }>;
    optionalServices?: Array<string | number>;
  }): Promise<BleDeviceLike>;
}

function getSerialApi(): NavigatorSerialLike | null {
  const nav = navigator as unknown as { serial?: NavigatorSerialLike };
  return nav?.serial ?? null;
}

function getBleApi(): NavigatorBleLike | null {
  const nav = navigator as unknown as { bluetooth?: NavigatorBleLike };
  return nav?.bluetooth ?? null;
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

function decodeBleTodayDataView(view: DataView): ParsedAppData | null {
  if (view.byteLength < 9) return null;
  const wornSec = view.getUint32(0, true);
  const inCaseSec = view.getUint32(4, true);
  const stateByte = view.getUint8(8);
  // Firmware: STATE_IN = 0 (IN_CASE), STATE_OUT = 1 (IN_MOUTH)
  const state: RetainerHardwareState = stateByte === 1 ? 'IN_MOUTH' : 'IN_CASE';
  return { state, wornSec, inCaseSec };
}

interface UseEsp32BridgeOptions {
  onAppData: (data: ParsedAppData) => void;
  onBatteryUpdate?: (pct: number) => void;
  onReminderBuzzing?: (buzzing: boolean) => void;
  onRingStateSync?: (ringing: boolean) => void;
  onLostAlertSync?: (active: boolean) => void;
  onHistorySync?: (days: BleHistoryDay[]) => void;
}

export function useEsp32Bridge({
  onAppData,
  onBatteryUpdate,
  onReminderBuzzing,
  onRingStateSync,
  onLostAlertSync,
  onHistorySync,
}: UseEsp32BridgeOptions) {
  const [connectionMode, setConnectionMode] = useState<ConnectionMode>('none');
  const [isConnecting, setIsConnecting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [logs, setLogs] = useState<SerialLogEntry[]>([
    {
      id: 'init-1',
      timestamp: nowTimeLabel(),
      direction: 'sys',
      text: 'RetainerCase v6 bridge ready (USB 115200 baud or BLE GATT).',
    },
  ]);

  // USB Serial refs
  const portRef = useRef<SerialPortLike | null>(null);
  const readerRef = useRef<ReadableStreamDefaultReader<string> | null>(null);
  const pipeDoneRef = useRef<Promise<void> | null>(null);

  // BLE refs
  const bleDeviceRef = useRef<BleDeviceLike | null>(null);
  const bleCmdCharRef = useRef<BleCharacteristicLike | null>(null);
  const bleTimeCharRef = useRef<BleCharacteristicLike | null>(null);
  const bleHistCharRef = useRef<BleCharacteristicLike | null>(null);
  const bleTodayCharRef = useRef<BleCharacteristicLike | null>(null);

  const callbacksRef = useRef({
    onAppData,
    onBatteryUpdate,
    onReminderBuzzing,
    onRingStateSync,
    onLostAlertSync,
    onHistorySync,
  });

  useEffect(() => {
    callbacksRef.current = {
      onAppData,
      onBatteryUpdate,
      onReminderBuzzing,
      onRingStateSync,
      onLostAlertSync,
      onHistorySync,
    };
  }, [
    onAppData,
    onBatteryUpdate,
    onReminderBuzzing,
    onRingStateSync,
    onLostAlertSync,
    onHistorySync,
  ]);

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

  const handleFirmwareLogLine = useCallback((trimmed: string) => {
    const battMatch = trimmed.match(/\[BATT\]\s+\d+\s+mV\s+->\s+(\d+)\s+%/);
    if (battMatch) {
      const pct = Number.parseInt(battMatch[1], 10);
      if (Number.isFinite(pct)) {
        callbacksRef.current.onBatteryUpdate?.(Math.min(100, Math.max(0, pct)));
      }
    }

    if (trimmed.includes('[REMINDER] retainer inside too long')) {
      callbacksRef.current.onReminderBuzzing?.(true);
    } else if (
      trimmed.includes('[REMINDER] gave up') ||
      trimmed.includes('[STATE] retainer OUT') ||
      trimmed.includes('[CMD] mute all alarms') ||
      trimmed.includes('[CMD] stop ringing')
    ) {
      callbacksRef.current.onReminderBuzzing?.(false);
    }

    if (trimmed.includes('[CMD] ring (find my case)')) {
      callbacksRef.current.onRingStateSync?.(true);
    } else if (
      trimmed.includes('[CMD] stop ringing') ||
      trimmed.includes('[CMD] mute all alarms')
    ) {
      callbacksRef.current.onRingStateSync?.(false);
      callbacksRef.current.onLostAlertSync?.(false);
    } else if (trimmed.includes('[CMD] app-triggered lost alarm')) {
      callbacksRef.current.onLostAlertSync?.(true);
    }
  }, []);

  const disconnectUsb = useCallback(async () => {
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
      // Ignore close race
    } finally {
      setConnectionMode((prev) => (prev === 'usb' ? 'none' : prev));
      setIsConnecting(false);
      appendLog('sys', 'USB serial disconnected.');
    }
  }, [appendLog]);

  const disconnectBle = useCallback(() => {
    try {
      if (bleDeviceRef.current?.gatt?.connected) {
        bleDeviceRef.current.gatt.disconnect();
      }
    } catch {
      // Ignore BLE disconnect errors
    } finally {
      bleDeviceRef.current = null;
      bleCmdCharRef.current = null;
      bleTimeCharRef.current = null;
      bleHistCharRef.current = null;
      bleTodayCharRef.current = null;
      setConnectionMode((prev) => (prev === 'ble' ? 'none' : prev));
      setIsConnecting(false);
      appendLog('sys', 'Bluetooth BLE disconnected.');
    }
  }, [appendLog]);

  const disconnect = useCallback(async () => {
    if (connectionMode === 'usb') {
      await disconnectUsb();
    } else if (connectionMode === 'ble') {
      disconnectBle();
    }
  }, [connectionMode, disconnectBle, disconnectUsb]);

  const connectUsb = useCallback(async () => {
    const serial = getSerialApi();
    if (!serial) {
      const msg =
        'Web Serial API is not supported in this browser. Use Chrome or Edge over HTTPS/localhost.';
      setErrorMessage(msg);
      appendLog('sys', msg);
      return;
    }

    if (connectionMode === 'ble') {
      disconnectBle();
    }

    setErrorMessage(null);
    setIsConnecting(true);

    try {
      const port = await serial.requestPort();
      await port.open({ baudRate: 115200 });
      portRef.current = port;
      setConnectionMode('usb');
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
                  callbacksRef.current.onAppData(parsed);
                } else {
                  handleFirmwareLogLine(trimmed);
                }
              }
            }
          } catch {
            // Stream closed or unplugged
          } finally {
            setConnectionMode((prev) => (prev === 'usb' ? 'none' : prev));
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
      appendLog('sys', `USB connect cancelled or failed: ${message}`);
    }
  }, [appendLog, connectionMode, disconnectBle, handleFirmwareLogLine]);

  const syncTimeAndHistory = useCallback(async () => {
    if (bleTimeCharRef.current) {
      try {
        const epoch = Math.floor(Date.now() / 1000);
        const buf = new ArrayBuffer(4);
        new DataView(buf).setUint32(0, epoch, true);
        await bleTimeCharRef.current.writeValue(buf);
        appendLog('tx', `BLE TimeSync -> ${epoch}`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'TimeSync failed';
        appendLog('sys', `BLE TimeSync error: ${msg}`);
      }
    }

    if (bleHistCharRef.current) {
      try {
        const view = await bleHistCharRef.current.readValue();
        const days: BleHistoryDay[] = [];
        for (let i = 0; i < 14; i++) {
          const offset = i * 8;
          if (offset + 8 <= view.byteLength) {
            days.push({
              daysAgo: i + 1,
              wornSec: view.getUint32(offset, true),
              inCaseSec: view.getUint32(offset + 4, true),
            });
          }
        }
        callbacksRef.current.onHistorySync?.(days);
        appendLog('rx', `BLE History synced (${days.length} days)`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'History read failed';
        appendLog('sys', `BLE History error: ${msg}`);
      }
    }
  }, [appendLog]);

  const connectBle = useCallback(async () => {
    const ble = getBleApi();
    if (!ble) {
      const msg =
        'Web Bluetooth API is not available in this browser. Use Chrome or Edge.';
      setErrorMessage(msg);
      appendLog('sys', msg);
      return;
    }

    if (connectionMode === 'usb') {
      await disconnectUsb();
    }

    setErrorMessage(null);
    setIsConnecting(true);

    try {
      const device = await ble.requestDevice({
        filters: [{ name: BLE_DEVICE_NAME }, { services: [BLE_SERVICE_UUID] }],
        optionalServices: [BLE_SERVICE_UUID, BLE_BATTERY_SERVICE_UUID],
      });

      device.addEventListener('gattserverdisconnected', () => {
        setConnectionMode((prev) => (prev === 'ble' ? 'none' : prev));
        appendLog('sys', 'RetainerCase BLE disconnected.');
      });

      const server = await device.gatt?.connect();
      if (!server) throw new Error('GATT server unavailable');

      const svc = await server.getPrimaryService(BLE_SERVICE_UUID);
      const todayChar = await svc.getCharacteristic(BLE_CHAR_TODAY_UUID);
      const timeChar = await svc.getCharacteristic(BLE_CHAR_TIMESYNC_UUID);
      const histChar = await svc.getCharacteristic(BLE_CHAR_HISTORY_UUID);
      const cmdChar = await svc.getCharacteristic(BLE_CHAR_COMMAND_UUID);

      bleDeviceRef.current = device;
      bleTodayCharRef.current = todayChar;
      bleTimeCharRef.current = timeChar;
      bleHistCharRef.current = histChar;
      bleCmdCharRef.current = cmdChar;

      // Subscribe to today notifications
      await todayChar.startNotifications();
      todayChar.addEventListener('characteristicvaluechanged', (ev: Event) => {
        const target = ev.target as unknown as BleCharacteristicLike;
        if (!target?.value) return;
        const parsed = decodeBleTodayDataView(target.value);
        if (parsed) {
          appendLog(
            'rx',
            `BLE APP_DATA|${parsed.state}|${parsed.wornSec}|${parsed.inCaseSec}`,
            true
          );
          callbacksRef.current.onAppData(parsed);
        }
      });

      // Initial read of today
      const todayVal = await todayChar.readValue();
      const parsedToday = decodeBleTodayDataView(todayVal);
      if (parsedToday) {
        callbacksRef.current.onAppData(parsedToday);
      }

      // Battery service
      try {
        const batSvc = await server.getPrimaryService(BLE_BATTERY_SERVICE_UUID);
        const batChar = await batSvc.getCharacteristic(BLE_BATTERY_CHAR_UUID);
        const batVal = await batChar.readValue();
        if (batVal.byteLength >= 1) {
          const pct = batVal.getUint8(0);
          callbacksRef.current.onBatteryUpdate?.(pct);
          appendLog('rx', `BLE [BATT] ${pct}%`);
        }
        await batChar.startNotifications();
        batChar.addEventListener('characteristicvaluechanged', (ev: Event) => {
          const target = ev.target as unknown as BleCharacteristicLike;
          if (target?.value && target.value.byteLength >= 1) {
            const pct = target.value.getUint8(0);
            callbacksRef.current.onBatteryUpdate?.(pct);
          }
        });
      } catch {
        // Battery service optional if busy
      }

      setConnectionMode('ble');
      setIsConnecting(false);
      playGentleChime();
      appendLog('sys', `Connected to ${device.name || BLE_DEVICE_NAME} via BLE.`);
      await syncTimeAndHistory();
    } catch (err) {
      setIsConnecting(false);
      const message =
        err instanceof Error ? err.message : 'Could not connect via BLE.';
      if (!message.toLowerCase().includes('cancelled')) {
        setErrorMessage(message);
      }
      appendLog('sys', `BLE connect cancelled or failed: ${message}`);
    }
  }, [appendLog, connectionMode, disconnectUsb, syncTimeAndHistory]);

  const writeUsbLine = useCallback(
    async (line: string) => {
      const clean = line.endsWith('\n') ? line : `${line}\n`;
      if (!portRef.current || !portRef.current.writable) return false;
      try {
        const writer = portRef.current.writable.getWriter();
        await writer.write(new TextEncoder().encode(clean));
        writer.releaseLock();
        appendLog('tx', `USB: ${clean.trim()}`);
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Write failed';
        appendLog('sys', `USB write error (${clean.trim()}): ${msg}`);
        return false;
      }
    },
    [appendLog]
  );

  const writeBleCmd = useCallback(
    async (opcode: number, label: string) => {
      if (!bleCmdCharRef.current) return false;
      try {
        await bleCmdCharRef.current.writeValue(new Uint8Array([opcode]));
        appendLog('tx', `BLE CMD 0x${opcode.toString(16).padStart(2, '0')} (${label})`);
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'BLE write failed';
        appendLog('sys', `BLE command error (${label}): ${msg}`);
        return false;
      }
    },
    [appendLog]
  );

  const sendFirmwareAction = useCallback(
    async (action: { usb?: string; bleOpcode: number; label: string }) => {
      if (connectionMode === 'usb' && action.usb) {
        return writeUsbLine(action.usb);
      }
      if (connectionMode === 'ble') {
        return writeBleCmd(action.bleOpcode, action.label);
      }
      appendLog('tx', `${action.label} (offline mode)`);
      return false;
    },
    [appendLog, connectionMode, writeBleCmd, writeUsbLine]
  );

  const sendRing = useCallback(
    () => sendFirmwareAction({ usb: 'RING\n', bleOpcode: 0x10, label: 'RING' }),
    [sendFirmwareAction]
  );

  const sendStop = useCallback(
    () => sendFirmwareAction({ usb: 'STOP\n', bleOpcode: 0x11, label: 'STOP' }),
    [sendFirmwareAction]
  );

  const sendResetToday = useCallback(
    () => sendFirmwareAction({ usb: 'RESET\n', bleOpcode: 0x01, label: 'RESET TODAY' }),
    [sendFirmwareAction]
  );

  const sendResetAll = useCallback(
    () => sendFirmwareAction({ usb: 'RESET\n', bleOpcode: 0x02, label: 'RESET ALL + HISTORY' }),
    [sendFirmwareAction]
  );

  const sendMuteAll = useCallback(
    () => sendFirmwareAction({ usb: 'STOP\n', bleOpcode: 0x12, label: 'MUTE ALL ALARMS' }),
    [sendFirmwareAction]
  );

  const sendLostAlarm = useCallback(
    () => sendFirmwareAction({ usb: 'RING\n', bleOpcode: 0x13, label: 'LOST ALARM' }),
    [sendFirmwareAction]
  );

  const clearLogs = useCallback(() => setLogs([]), []);

  useEffect(() => {
    return () => {
      if (portRef.current) disconnectUsb();
      if (bleDeviceRef.current?.gatt?.connected) disconnectBle();
    };
  }, [disconnectBle, disconnectUsb]);

  return {
    isUsbSupported: getSerialApi() !== null,
    isBleSupported: getBleApi() !== null,
    connectionMode,
    isConnected: connectionMode !== 'none',
    isConnecting,
    errorMessage,
    logs,
    connectUsb,
    connectBle,
    disconnect,
    syncTimeAndHistory,
    sendRing,
    sendStop,
    sendResetToday,
    sendResetAll,
    sendMuteAll,
    sendLostAlarm,
    appendLog,
    clearLogs,
  };
}
