import React, { useRef, useState } from 'react';
import { ChildProfile, SmilePhoto } from '../types/kindcase';
import { downloadWearReportCsv } from '../utils/chime';

interface ProgressViewProps {
  profile: ChildProfile;
  onAddSmilePhoto: (photo: SmilePhoto) => void;
}

export const ProgressView: React.FC<ProgressViewProps> = ({
  profile,
  onAddSmilePhoto,
}) => {
  const [selfieFeedback, setSelfieFeedback] = useState(false);
  const [exportFeedback, setExportFeedback] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [previewPhoto, setPreviewPhoto] = useState<SmilePhoto | null>(null);
  const [brokenIds, setBrokenIds] = useState<Record<string, boolean>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);

  const compliancePct = Math.round(
    (profile.monthlyDaysMet / profile.monthlyTotalDays) * 100
  );

  const handleOpenUpload = () => {
    setSelfieFeedback(true);
    fileInputRef.current?.click();
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const nextNum = profile.smilePhotos.length + 1;
        const monthNames = ['Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr'];
        const monthLabel = monthNames[nextNum - 1] || `Mo ${nextNum}`;
        onAddSmilePhoto({
          id: `${monthLabel.toLowerCase()}-${Date.now()}`,
          month: monthLabel,
          monthIndex: `Mo ${nextNum}`,
          imageUrl: reader.result,
          alt: `${profile.name} ${monthLabel} smile check-in`,
          capturedAt: `${monthLabel} 4`,
        });
        setSelfieFeedback(false);
      }
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  const handleExport = () => {
    downloadWearReportCsv(profile);
    setExportFeedback(true);
    setShowReportModal(true);
  };

  const hasDecPhoto = profile.smilePhotos.some((p) => p.month === 'Dec');

  return (
    <main className="flex-1 px-page-margin pb-gutter-lg flex flex-col gap-gutter-md">
      {/* Card 1: Monthly Compliance Summary */}
      <section
        aria-label="Monthly compliance summary"
        className="rounded-xl bg-surface-card text-on-surface-card border border-outline-subtle p-gutter-md shadow-[0_4px_20px_-2px_rgba(18,24,38,0.05)] flex flex-col gap-gutter-sm"
      >
        <div className="flex items-start justify-between gap-gutter-sm">
          <div>
            <h1 className="font-headline text-headline-md text-on-surface-card">
              Monthly Compliance
            </h1>
            <p className="font-body text-body-md text-on-surface-card tabular-nums">
              {profile.monthlyDaysMet} of {profile.monthlyTotalDays} days met your goal
            </p>
          </div>
          <span
            role="status"
            className="shrink-0 inline-flex items-center gap-gutter-xs rounded-full bg-primary-container text-on-primary-container px-gutter-md py-gutter-xs"
          >
            <span className="font-label text-label-sm tabular-nums">
              {compliancePct}%
            </span>
          </span>
        </div>

        <div
          className="w-full h-3 rounded-full bg-surface-muted overflow-hidden"
          role="progressbar"
          aria-valuenow={profile.monthlyDaysMet}
          aria-valuemin={0}
          aria-valuemax={profile.monthlyTotalDays}
        >
          <div
            className="h-full rounded-full bg-calming-mint transition-all duration-300"
            style={{ width: `${Math.min(100, compliancePct)}%` }}
          />
        </div>

        <div className="grid grid-cols-3 gap-gutter-sm pt-gutter-xs">
          <div className="rounded-lg bg-surface p-gutter-sm border border-outline-subtle flex flex-col gap-gutter-xs">
            <span className="font-label text-label-xs text-on-surface-muted">
              Avg wear
            </span>
            <span className="font-title text-title-md text-on-surface-card tabular-nums">
              {profile.avgWearHours.toFixed(1)} hrs
            </span>
          </div>
          <div className="rounded-lg bg-surface p-gutter-sm border border-outline-subtle flex flex-col gap-gutter-xs">
            <span className="font-label text-label-xs text-on-surface-muted">
              Best streak
            </span>
            <span className="font-title text-title-md text-on-surface-card tabular-nums">
              {profile.bestStreak} days
            </span>
          </div>
          <div className="rounded-lg bg-secondary-container p-gutter-sm flex flex-col gap-gutter-xs">
            <span className="font-label text-label-xs text-on-secondary-container">
              Freezes
            </span>
            <span className="font-title text-title-md text-on-secondary-container tabular-nums">
              {profile.freezesLeft} left
            </span>
          </div>
        </div>
      </section>

      {/* Card 2: Orthodontist Smile Log */}
      <section
        aria-label="Orthodontist Smile Log"
        className="rounded-xl bg-surface-card text-on-surface-card border border-outline-subtle p-gutter-md shadow-[0_4px_20px_-2px_rgba(18,24,38,0.05)] flex flex-col gap-gutter-sm"
      >
        <div className="flex items-center justify-between gap-gutter-sm">
          <div>
            <h2 className="font-title text-title-md text-on-surface-card">
              Orthodontist Smile Log
            </h2>
            <p className="font-body text-body-sm text-on-surface-muted">
              Monthly smile check-ins
            </p>
          </div>
          <button
            type="button"
            onClick={handleOpenUpload}
            className="min-h-[36px] shrink-0 inline-flex items-center gap-gutter-xs rounded-full bg-primary-container text-on-primary-container px-gutter-md py-gutter-xs font-label text-label-sm transition-all duration-150 ease-out hover:opacity-90 focus-visible:outline-2 focus-visible:outline-primary active:scale-95 whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
              add_a_photo
            </span>
            <span>Add Selfie</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
            aria-label="Upload smile check-in photo"
          />
        </div>

        {/* Horizontal Photo Timeline */}
        <div
          className="flex gap-gutter-sm overflow-x-auto pb-gutter-xs"
          role="list"
          aria-label="Monthly smile selfies"
        >
          {profile.smilePhotos.map((photo) => {
            const isBroken = Boolean(brokenIds[photo.id]);
            return (
              <article key={photo.id} role="listitem" className="shrink-0 w-24 flex flex-col gap-gutter-xs">
                <button
                  type="button"
                  onClick={() => setPreviewPhoto(photo)}
                  className="w-24 h-28 rounded-lg border border-outline-subtle overflow-hidden bg-primary-container/50 focus-visible:outline-2 focus-visible:outline-primary transition-transform hover:scale-[1.02]"
                >
                  {!isBroken ? (
                    <img
                      src={photo.imageUrl}
                      alt={photo.alt}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setBrokenIds((prev) => ({ ...prev, [photo.id]: true }))
                      }
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-1 bg-primary-container text-primary p-2">
                      <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                        sentiment_satisfied
                      </span>
                      <span className="font-label text-label-xs">{photo.month}</span>
                    </div>
                  )}
                </button>
                <div className="flex items-center justify-between">
                  <span className="font-label text-label-xs text-on-surface-card">
                    {photo.month}
                  </span>
                  <span className="font-label text-label-xs text-primary tabular-nums">
                    {photo.monthIndex}
                  </span>
                </div>
              </article>
            );
          })}

          {!hasDecPhoto && (
            <button
              type="button"
              onClick={handleOpenUpload}
              className="shrink-0 w-24 h-28 rounded-lg border border-dashed border-primary bg-surface flex flex-col items-center justify-center gap-gutter-xs text-primary hover:bg-primary-container transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-primary"
            >
              <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                photo_camera
              </span>
              <span className="font-label text-label-xs">Dec • Due</span>
            </button>
          )}
        </div>

        {selfieFeedback && (
          <p className="font-body text-label-xs text-primary">
            Camera ready — snap a quick front-facing smile photo in good light.
          </p>
        )}
      </section>

      {/* Card 3: Share with Dentist / Export Report */}
      <section
        aria-label="Share wear history with dentist"
        className="rounded-xl bg-surface-card text-on-surface-card border border-outline-subtle p-gutter-md shadow-[0_4px_20px_-2px_rgba(18,24,38,0.05)] flex flex-col gap-gutter-sm"
      >
        <div className="flex items-center justify-between gap-gutter-sm">
          <div>
            <h2 className="font-title text-title-md text-on-surface-card">
              Orthodontist Visit Ready
            </h2>
            <p className="font-body text-body-sm text-on-surface-muted">
              Share {profile.name}&apos;s 30-day wear log with your dentist
            </p>
          </div>
          <span className="w-9 h-9 rounded-full bg-primary-container text-primary inline-flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              ios_share
            </span>
          </span>
        </div>

        <button
          type="button"
          onClick={handleExport}
          className="w-full min-h-[46px] inline-flex items-center justify-center gap-gutter-sm rounded-full bg-primary text-on-primary px-gutter-lg py-gutter-sm font-label text-label-lg transition-colors duration-150 ease-out hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:scale-[0.99]"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            description
          </span>
          <span>Export Report (PDF / CSV)</span>
        </button>

        {exportFeedback && (
          <p className="font-body text-label-xs text-primary text-center">
            30-day wear summary prepared in PDF &amp; CSV formats.
          </p>
        )}
      </section>

      {/* Smile Photo Lightbox Modal */}
      {previewPhoto && (
        <div
          className="fixed inset-0 z-50 bg-dark-slate/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewPhoto(null)}
        >
          <div
            className="w-full max-w-[340px] rounded-xl bg-surface-card p-gutter-md shadow-xl border border-outline flex flex-col gap-gutter-sm"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-title text-title-md text-on-surface-card">
                  {previewPhoto.month} Smile Check-In
                </h3>
                <p className="font-body text-label-xs text-on-surface-muted">
                  {profile.name} • {previewPhoto.monthIndex} ({previewPhoto.capturedAt})
                </p>
              </div>
              <button
                type="button"
                aria-label="Close photo preview"
                onClick={() => setPreviewPhoto(null)}
                className="w-9 h-9 rounded-full bg-surface-muted text-on-surface-card inline-flex items-center justify-center hover:bg-outline"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  close
                </span>
              </button>
            </div>
            <div className="rounded-lg overflow-hidden border border-outline-subtle bg-surface-muted aspect-[3/4]">
              <img
                src={previewPhoto.imageUrl}
                alt={previewPhoto.alt}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      )}

      {/* Printable Orthodontist Summary Modal */}
      {showReportModal && (
        <div
          className="fixed inset-0 z-50 bg-dark-slate/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowReportModal(false)}
        >
          <div
            className="w-full max-w-[360px] rounded-xl bg-surface-card p-gutter-md shadow-xl border border-outline flex flex-col gap-gutter-md"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="font-label text-label-xs text-primary">
                  CSV Downloaded • Print-Ready PDF
                </span>
                <h3 className="font-headline text-headline-md text-on-surface-card">
                  {profile.name}&apos;s Wear Summary
                </h3>
                <p className="font-body text-body-sm text-on-surface-muted">
                  {profile.retainerType} • Case #{profile.caseId}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close report summary"
                onClick={() => setShowReportModal(false)}
                className="w-9 h-9 rounded-full bg-surface-muted text-on-surface-card inline-flex items-center justify-center hover:bg-outline no-print"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-primary-container p-2.5">
                <div className="font-label text-label-xs text-mint-ink">Goal Met</div>
                <div className="font-title text-title-md text-on-primary-container tabular-nums">
                  {profile.monthlyDaysMet}/{profile.monthlyTotalDays}d
                </div>
              </div>
              <div className="rounded-lg bg-surface p-2.5 border border-outline-subtle">
                <div className="font-label text-label-xs text-on-surface-muted">Avg Wear</div>
                <div className="font-title text-title-md text-on-surface-card tabular-nums">
                  {profile.avgWearHours.toFixed(1)}h
                </div>
              </div>
              <div className="rounded-lg bg-surface p-2.5 border border-outline-subtle">
                <div className="font-label text-label-xs text-on-surface-muted">Streak</div>
                <div className="font-title text-title-md text-on-surface-card tabular-nums">
                  {profile.streakDays}d
                </div>
              </div>
            </div>

            <div className="flex flex-col divide-y divide-outline-subtle max-h-44 overflow-y-auto rounded-lg border border-outline-subtle px-3">
              {profile.weeklyDays.map((day) => (
                <div key={day.id} className="py-2 flex items-center justify-between text-body-sm">
                  <span className="text-on-surface-card">{day.dateLabel}</span>
                  <span className="font-label text-on-surface-card tabular-nums">
                    {day.hoursWorn.toFixed(1)} / {profile.dailyGoalHours}h
                    {day.frozen ? ' (Freeze)' : ''}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-2 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 min-h-[42px] rounded-full bg-primary text-on-primary font-label text-label-sm inline-flex items-center justify-center gap-1.5 hover:opacity-95"
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  print
                </span>
                <span>Print / Save PDF</span>
              </button>
              <button
                type="button"
                onClick={() => downloadWearReportCsv(profile)}
                className="flex-1 min-h-[42px] rounded-full bg-primary-container text-on-primary-container font-label text-label-sm inline-flex items-center justify-center gap-1.5 hover:opacity-90"
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  download
                </span>
                <span>CSV Again</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
