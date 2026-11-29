import React, { useMemo, useState } from 'react';
import { AlertCircle, Calendar, CheckCircle2, Film, Link2, Send } from 'lucide-react';
import {
  GlobalSettings,
  PaymentPeriod,
  UserAccount,
  VideoSubmission,
  WorkType,
} from '../../types/domain';
import { createVideoSubmission } from '../../services/firestoreService';
import { formatBengaliDate, formatTaka, getLocalDateStr } from '../../utils/bengali';
import { getInitialPayableAmount } from '../../utils/payments';
import { findPeriodForDate } from '../../utils/periods';
import { normalizeVideoUrl, validateSubmissionInput } from '../../utils/validation';

interface SubmitVideoViewProps {
  user: UserAccount;
  settings: GlobalSettings;
  periods: PaymentPeriod[];
  existingSubmissions: VideoSubmission[];
  onNotify: (type: 'success' | 'error', text: string) => void;
  onSuccessNavigate: () => void;
}

export const SubmitVideoView: React.FC<SubmitVideoViewProps> = ({
  user,
  settings,
  periods,
  existingSubmissions,
  onNotify,
  onSuccessNavigate,
}) => {
  const todayStr = getLocalDateStr();
  const [title, setTitle] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [workType, setWorkType] = useState<WorkType>('TGL');
  const [workDate, setWorkDate] = useState(todayStr);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');

  const matchedPeriod = useMemo(
    () => findPeriodForDate(todayStr, periods),
    [todayStr, periods]
  );

  const previewAmount = getInitialPayableAmount(workType, settings);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFieldErrors({});

    const check = validateSubmissionInput({ title, videoUrl, workDate });
    if (!check.valid) {
      setFieldErrors(check.errors);
      return;
    }

    if (!matchedPeriod) {
      setFormError(
        'No active payment period was found for today. Please ask your Admin to create a payment period.'
      );
      return;
    }

    // Prevent duplicate submission by normalized URL
    const norm = normalizeVideoUrl(videoUrl);
    const duplicate = existingSubmissions.find((s) => s.normalizedUrl === norm);
    if (duplicate) {
      setFieldErrors({
        videoUrl: `This video link has already been submitted as "${duplicate.title}" (${duplicate.submissionId}). Use "My Work" to request corrections.`,
      });
      return;
    }

    setSubmitting(true);
    try {
      const subId = await createVideoSubmission({
        editorId: user.uid,
        editorName: user.name,
        title: title.trim(),
        videoUrl: videoUrl.trim(),
        workType,
        workDate,
        paymentPeriodId: matchedPeriod.periodId,
        payableAmount: previewAmount,
      });

      setTitle('');
      setVideoUrl('');
      setWorkDate(todayStr);
      onNotify('success', `Work submitted successfully! ID: ${subId}`);
      onSuccessNavigate();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to submit video work.';
      setFormError(msg);
      onNotify('error', 'Failed to save submission.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="bg-[#111827] border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="space-y-1 border-b border-slate-800 pb-4">
          <h2 className="text-xl font-bold text-slate-100">Submit New Video Work</h2>
          <p className="text-sm text-slate-400">
            Complete the form below to log your work. Your payment period and earnings are calculated automatically.
          </p>
        </div>

        {formError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3.5 rounded-lg bg-red-500/10 border border-red-500/30 text-sm text-red-300"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{formError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          {/* Video Title */}
          <div className="space-y-1.5">
            <label htmlFor="sub-title" className="block text-sm font-medium text-slate-200">
              Video Title <span className="text-red-400">*</span>
            </label>
            <div className="relative">
              <Film className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="sub-title"
                type="text"
                maxLength={200}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Product Launch Reel – Episode 1"
                className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500"
              />
            </div>
            {fieldErrors.title && (
              <p className="text-xs text-red-400">{fieldErrors.title}</p>
            )}
          </div>

          {/* Video Link */}
          <div className="space-y-1.5">
            <label htmlFor="sub-url" className="block text-sm font-medium text-slate-200">
              Video Link <span className="text-red-400">*</span>
            </label>
            <div className="relative">
              <Link2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="sub-url"
                type="url"
                maxLength={500}
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                placeholder="https://drive.google.com/... or https://youtu.be/..."
                className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500"
              />
            </div>
            {fieldErrors.videoUrl && (
              <p className="text-xs text-red-400">{fieldErrors.videoUrl}</p>
            )}
          </div>

          {/* Work Type */}
          <div className="space-y-2">
            <span className="block text-sm font-medium text-slate-200">
              Work Type <span className="text-red-400">*</span>
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                {
                  value: 'TGL' as WorkType,
                  title: 'TGL / Reel',
                  rateLabel: formatTaka(settings.tglRate),
                  sub: 'Fixed rate per submission',
                },
                {
                  value: 'LongForm' as WorkType,
                  title: 'Long Form Video',
                  rateLabel: formatTaka(settings.longFormRate),
                  sub: 'Fixed rate per submission',
                },
                {
                  value: 'Ads' as WorkType,
                  title: 'Advertisement (Ads)',
                  rateLabel: 'Custom Rate',
                  sub: 'Pending Admin Rate',
                },
              ].map((opt) => {
                const selected = workType === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setWorkType(opt.value)}
                    className={`text-left p-4 rounded-xl border transition-colors ${
                      selected
                        ? 'bg-blue-600/15 border-blue-500 text-slate-100'
                        : 'bg-[#0B1120] border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="text-sm font-semibold">{opt.title}</div>
                    <div
                      className={`text-base font-bold font-mono-num mt-1 ${
                        opt.value === 'Ads' ? 'text-amber-400' : 'text-emerald-400'
                      }`}
                    >
                      {opt.rateLabel}
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">{opt.sub}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dates */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="sub-work-date" className="block text-sm font-medium text-slate-200">
                Work Date (Video Creation) <span className="text-red-400">*</span>
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="sub-work-date"
                  type="date"
                  value={workDate}
                  onChange={(e) => setWorkDate(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500"
                />
              </div>
              {fieldErrors.workDate && (
                <p className="text-xs text-red-400">{fieldErrors.workDate}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-200">
                Submission Date (Automatic)
              </label>
              <div className="px-4 py-2.5 rounded-lg bg-[#0B1120]/70 border border-slate-800 text-slate-300 text-sm flex items-center justify-between">
                <span>{formatBengaliDate(todayStr)}</span>
                <span className="text-xs text-slate-500">Server Time</span>
              </div>
            </div>
          </div>

          {/* Live Payment & Period Preview */}
          <div className="bg-[#0B1120] border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-xs text-slate-400">Assigned Payment Period</div>
              <div className="text-sm font-medium text-slate-100">
                {matchedPeriod ? matchedPeriod.label : 'No period found for today'}
              </div>
            </div>
            <div className="sm:text-right space-y-0.5">
              <div className="text-xs text-slate-400">Payable Amount</div>
              <div className="text-base font-bold font-mono-num">
                {previewAmount === null ? (
                  <span className="text-amber-400 text-sm">Pending Admin Rate</span>
                ) : (
                  <span className="text-emerald-400">{formatTaka(previewAmount)}</span>
                )}
              </div>
            </div>
          </div>

          <div className="pt-2 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Admin can review status or assign Ads rates after submission.</span>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Send className="w-4 h-4" />
              <span>{submitting ? 'Submitting...' : 'Submit Video'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
