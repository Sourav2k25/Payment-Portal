import React, { useMemo, useState } from 'react';
import { ExternalLink, MessageSquareWarning, Search, X } from 'lucide-react';
import {
  PaymentPeriod,
  QUALITY_STATUSES,
  QualityStatus,
  VideoSubmission,
  WORK_TYPE_LABELS,
  WorkType,
} from '../../types/domain';
import { requestSubmissionCorrection } from '../../services/firestoreService';
import {
  formatBengaliCount,
  formatBengaliDate,
  formatBengaliDateTime,
  formatTaka,
} from '../../utils/bengali';
import { normalizeVideoUrl, validateSubmissionInput } from '../../utils/validation';
import { QualityStatusLabel } from '../StatusText';

interface MySubmissionsViewProps {
  submissions: VideoSubmission[];
  periods: PaymentPeriod[];
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const MySubmissionsView: React.FC<MySubmissionsViewProps> = ({
  submissions,
  periods,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [workTypeFilter, setWorkTypeFilter] = useState<'ALL' | WorkType>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | QualityStatus>('ALL');
  const [periodFilter, setPeriodFilter] = useState<string>('ALL');

  const [editingSub, setEditingSub] = useState<VideoSubmission | null>(null);
  const [corrTitle, setCorrTitle] = useState('');
  const [corrUrl, setCorrUrl] = useState('');
  const [corrNote, setCorrNote] = useState('');
  const [corrError, setCorrError] = useState('');
  const [savingCorr, setSavingCorr] = useState(false);

  const periodMap = useMemo(() => {
    const m = new Map<string, PaymentPeriod>();
    periods.forEach((p) => m.set(p.periodId, p));
    return m;
  }, [periods]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return submissions.filter((s) => {
      if (workTypeFilter !== 'ALL' && s.workType !== workTypeFilter) return false;
      if (statusFilter !== 'ALL' && s.qualityStatus !== statusFilter) return false;
      if (periodFilter !== 'ALL' && s.paymentPeriodId !== periodFilter) return false;
      if (q) {
        const hay = `${s.title} ${s.submissionId}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [submissions, search, workTypeFilter, statusFilter, periodFilter]);

  const openCorrectionModal = (sub: VideoSubmission) => {
    setEditingSub(sub);
    setCorrTitle(sub.title);
    setCorrUrl(sub.videoUrl);
    setCorrNote(sub.correctionNote ?? '');
    setCorrError('');
  };

  const handleSaveCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSub) return;
    setCorrError('');

    const check = validateSubmissionInput({
      title: corrTitle,
      videoUrl: corrUrl,
      workDate: editingSub.workDate,
    });
    if (!check.valid) {
      setCorrError(Object.values(check.errors)[0] ?? 'Please check the entered fields.');
      return;
    }

    const norm = normalizeVideoUrl(corrUrl);
    const conflict = submissions.find(
      (s) => s.submissionId !== editingSub.submissionId && s.normalizedUrl === norm
    );
    if (conflict) {
      setCorrError(
        `This video link is already used in another submission (${conflict.submissionId}).`
      );
      return;
    }

    if (!corrNote.trim()) {
      setCorrError('Please provide a correction note explaining what changed.');
      return;
    }

    setSavingCorr(true);
    try {
      await requestSubmissionCorrection(editingSub.submissionId, {
        title: corrTitle.trim(),
        videoUrl: corrUrl.trim(),
        correctionNote: corrNote.trim(),
        currentRevisionCount: editingSub.revisionCount,
      });
      onNotify('success', 'Correction request and update saved.');
      setEditingSub(null);
    } catch {
      setCorrError('Unable to save correction request.');
      onNotify('error', 'Failed to save correction request.');
    } finally {
      setSavingCorr(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title or ID..."
            aria-label="Search by title or ID"
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          />
        </div>

        <select
          value={workTypeFilter}
          onChange={(e) => setWorkTypeFilter(e.target.value as 'ALL' | WorkType)}
          aria-label="Filter by work type"
          className="px-3 py-2 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
        >
          <option value="ALL">All Work Types</option>
          <option value="TGL">TGL / Reel</option>
          <option value="LongForm">Long Form Video</option>
          <option value="Ads">Advertisement (Ads)</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | QualityStatus)}
          aria-label="Filter by QC status"
          className="px-3 py-2 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
        >
          <option value="ALL">All QC Statuses</option>
          {QUALITY_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>

        <select
          value={periodFilter}
          onChange={(e) => setPeriodFilter(e.target.value)}
          aria-label="Filter by payment period"
          className="px-3 py-2 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
        >
          <option value="ALL">All Payment Periods</option>
          {periods.map((p) => (
            <option key={p.periodId} value={p.periodId}>
              {p.label}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-100">
            My Submission History ({formatBengaliCount(filtered.length)})
          </h2>
        </div>

        {filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-400">
            No matching submissions found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#0B1120] text-xs text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4 font-medium">ID &amp; Title</th>
                  <th className="py-3 px-4 font-medium">Work Type</th>
                  <th className="py-3 px-4 font-medium">Work &amp; Submission Date</th>
                  <th className="py-3 px-4 font-medium">Period</th>
                  <th className="py-3 px-4 font-medium text-right">Amount (TK)</th>
                  <th className="py-3 px-4 font-medium">QC Status</th>
                  <th className="py-3 px-4 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filtered.map((sub) => {
                  const per = periodMap.get(sub.paymentPeriodId);
                  return (
                    <tr key={sub.submissionId} className="hover:bg-slate-800/30 align-top">
                      <td className="py-3 px-4 max-w-xs">
                        <div className="text-xs font-mono-num text-slate-500">
                          {sub.submissionId}
                        </div>
                        <div className="font-medium text-slate-100 mt-0.5">{sub.title}</div>
                        <a
                          href={sub.videoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 mt-1"
                        >
                          <span>Open Video</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                        {sub.adminNote && (
                          <div className="text-xs text-slate-400 mt-1.5 bg-[#0B1120] border border-slate-800 rounded px-2 py-1">
                            Admin Note: {sub.adminNote}
                          </div>
                        )}
                        {sub.correctionRequested && (
                          <div className="text-xs text-amber-400 mt-1">
                            Correction requested
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-300 whitespace-nowrap">
                        {WORK_TYPE_LABELS[sub.workType]}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="text-slate-200">{formatBengaliDate(sub.workDate)}</div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {formatBengaliDateTime(sub.submittedAt)}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-300 whitespace-nowrap">
                        {per?.label ?? sub.paymentPeriodId}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num whitespace-nowrap">
                        {!sub.paymentEligible ? (
                          <div>
                            <span className="text-xs text-red-400 block">Excluded</span>
                            {sub.exclusionReason && (
                              <span className="text-[11px] text-slate-500">
                                {sub.exclusionReason}
                              </span>
                            )}
                          </div>
                        ) : sub.payableAmount === null ? (
                          <span className="text-xs text-amber-400">
                            Pending Admin Rate
                          </span>
                        ) : (
                          <span className="font-semibold text-slate-100">
                            {formatTaka(sub.payableAmount)}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <QualityStatusLabel status={sub.qualityStatus} />
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openCorrectionModal(sub)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
                        >
                          <MessageSquareWarning className="w-3.5 h-3.5" />
                          <span>Request Correction</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Correction / Revision Modal */}
      {editingSub && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="corr-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
        >
          <div className="bg-[#111827] border border-slate-800 rounded-2xl w-full max-w-lg p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 id="corr-modal-title" className="text-lg font-bold text-slate-100">
                  Request Correction / Update Revision
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  ID: {editingSub.submissionId} (Does not create an extra payable unit)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingSub(null)}
                aria-label="Close modal"
                className="p-1.5 text-slate-400 hover:text-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {corrError && (
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-sm text-red-300">
                {corrError}
              </div>
            )}

            <form onSubmit={handleSaveCorrection} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="corr-title" className="block text-sm font-medium text-slate-200">
                  Video Title
                </label>
                <input
                  id="corr-title"
                  type="text"
                  maxLength={200}
                  value={corrTitle}
                  onChange={(e) => setCorrTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="corr-url" className="block text-sm font-medium text-slate-200">
                  Updated Video Link
                </label>
                <input
                  id="corr-url"
                  type="url"
                  maxLength={500}
                  value={corrUrl}
                  onChange={(e) => setCorrUrl(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="corr-note" className="block text-sm font-medium text-slate-200">
                  Correction Note <span className="text-red-400">*</span>
                </label>
                <textarea
                  id="corr-note"
                  rows={3}
                  maxLength={500}
                  value={corrNote}
                  onChange={(e) => setCorrNote(e.target.value)}
                  placeholder="Describe what was revised or leave a note for the Admin..."
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingSub(null)}
                  className="px-4 py-2 rounded-lg border border-slate-700 text-sm text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingCorr}
                  className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-sm font-semibold text-white"
                >
                  {savingCorr ? 'Saving...' : 'Submit Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
