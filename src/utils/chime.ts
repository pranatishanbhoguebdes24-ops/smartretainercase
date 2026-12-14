import { ChildProfile } from '../types/kindcase';

export function formatHMS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, '0')).join(':');
}

export function formatMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function playGentleChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.14;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.08, start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.48);
    });
  } catch {
    // Audio playback skipped when blocked by browser autoplay policy
  }
}

export function downloadWearReportCsv(profile: ChildProfile): void {
  const header = [
    'Child Name',
    'Appliance Type',
    'Case ID',
    'Date',
    'Hours Worn',
    'Daily Goal (hrs)',
    'Goal Met',
    'Streak Freeze Used',
  ];

  const rows = profile.weeklyDays.map((day) => {
    const goalMet = day.hoursWorn >= profile.dailyGoalHours - 0.3 || day.frozen ? 'Yes' : 'Partial';
    return [
      profile.name,
      profile.retainerType,
      profile.caseId,
      day.dateLabel,
      day.hoursWorn.toFixed(1),
      String(profile.dailyGoalHours),
      goalMet,
      day.frozen ? 'Yes' : 'No',
    ];
  });

  const summaryRow = [
    profile.name,
    profile.retainerType,
    profile.caseId,
    '30-Day Summary',
    profile.avgWearHours.toFixed(1) + ' avg',
    String(profile.dailyGoalHours),
    `${profile.monthlyDaysMet}/${profile.monthlyTotalDays} days`,
    `${profile.freezesLeft} freezes left`,
  ];

  const csvContent = [header, ...rows, summaryRow]
    .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `KindCase_${profile.name.toLowerCase()}_wear_report.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
