import React, { useMemo, useState } from 'react';
import { ExternalLink, Search, SlidersHorizontal, X } from 'lucide-react';
import {
  PaymentPeriod,
  QUALITY_STATUSES,
  QualityStatus,
  UserAccount,
  VideoSubmission,
  WORK_TYPE_LABELS,
  WorkType,
} from '../../types/domain';
import { updateSubmissionByAdmin } from '../../services/firestoreService';
import {
  formatBengaliCount,
  formatBengaliDate,
  formatBengaliDateTime,
  formatTaka,
} from '../../utils/bengali';
import { QualityStatusLabel } from '../StatusText';

interface SubmissionManagementViewProps {
  submissions: VideoSubmission[];
  users: UserAccount[];
  periods: PaymentPeriod[];
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const SubmissionManagementView: React.FC<SubmissionManagementViewProps> = ({
  submissions,
  users,
  periods,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [editorFilter, setEditorFilter] = useState('ALL');
  const [periodFilter, setPeriodFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | WorkType | 'PENDING_ADS'>('ALL');
  const [qcFilter, setQcFilter] = useState<'ALL' | QualityStatus>('ALL');

  const [selectedSub, setSelectedSub] = useState<VideoSubmission | null>(null);
  const [editAmountStr, setEditAmountStr] = useState('');
  const [editEligible, setEditEligible] = useState(true);
  const [editExclusionReason, setEditExclusionReason] = useState('');
  const [editQcStatus, setEditQcStatus] = useState<QualityStatus>('Submitted');
  const [editAdminNote, setEditAdminNote] = useState('');
  const [editPeriodId, setEditPeriodId] = useState('');
  const [clearCorrection, setClearCorrection] = useState(false);
  const [modalError, setModalError] = useState('');
  const [saving, setSaving] = useState(false);

  const editors = useMemo(() => users.filter((u) => u.role === 'editor'), [users]);
  const periodMap = useMemo(() => {
    const m = new Map<string, PaymentPeriod>();
    periods.forEach((p) => m.set(p.periodId, p));
    return m;
  }, [periods]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return submissions.filter((s) => {
      if (editorFilter !== 'ALL' && s.editorId !== editorFilter) return false;
      if (periodFilter !== 'ALL' && s.paymentPeriodId !== periodFilter) return false;
      if (typeFilter === 'PENDING_ADS') {
        if (!(s.workType === 'Ads' && s.payableAmount === null)) return false;
      } else if (typeFilter !== 'ALL' && s.workType !== typeFilter) {
        return false;
      }
      if (qcFilter !== 'ALL' && s.qualityStatus !== qcFilter) return false;
      if (q) {
        const hay = `${s.title} ${s.submissionId} ${s.editorName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [submissions, editorFilter, periodFilter, typeFilter, qcFilter, search]);

  const openManageModal = (sub: VideoSubmission) => {
    setSelectedSub(sub);
    setEditAmountStr(sub.payableAmount !== null ? String(sub.payableAmount) : '');
    setEditEligible(sub.paymentEligible);
    setEditExclusionReason(sub.exclusionReason ?? '');
    setEditQcStatus(sub.qualityStatus);
    setEditAdminNote(sub.adminNote ?? '');
    setEditPeriodId(sub.paymentPeriodId);
    setClearCorrection(false);
    setModalError('');
  };

  const handleSaveManage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSub) return;
    setModalError('');

    let nextPayable: number | null = selectedSub.payableAmount;
    if (selectedSub.workType === 'Ads') {
      if (editAmountStr.trim() === '') {
        nextPayable = null;
      } else {
        const num = Number(editAmountStr);
        if (!Number.isFinite(num) || num < 0) {
          setModalError('Ads payment amount must be zero or a positive number.');
          return;
        }
        nextPayable = Math.round(num);
      }
    }

    if (!editEligible && editExclusionReason.trim().length < 3) {
      setModalError('Please provide a clear exclusion reason (at least 3 characters).');
      return;
    }

    setSaving(true);
    try {
      await updateSubmissionByAdmin(selectedSub.submissionId, {
        payableAmount: nextPayable,
        paymentEligible: editEligible,
        exclusionReason: editEligible ? null : editExclusionReason.trim(),
        qualityStatus: editQcStatus,
        adminNote: editAdminNote.trim(),
        correctionRequested: clearCorrection ? false : selectedSub.correctionRequested,
        paymentPeriodId: editPeriodId || selectedSub.paymentPeriodId,
      });
      onNotify('success', `Submission (${selectedSub.submissionId}) updated.`);
      setSelectedSub(null);
    } catch {
      setModalError('Unable to save submission changes.');
      onNotify('error', 'Failed to update submission.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Filter Bar */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Title, ID, or editor..."
            aria-label="Search submissions"
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100 placeholder-slate-500"
          />
        </div>

        <select
          value={editorFilter}
          onChange={(e) => setEditorFilter(e.target.value)}
          aria-label="Filter by editor"
          className="px-3 py-2 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100"
        >
          <option value="ALL">All Editors</option>
          {editors.map((ed) => (
            <option key={ed.uid} value={ed.uid}>
              {ed.name}
            </option>
          ))}
        </select>

        <select
          value={periodFilter}
          onChange={(e) => setPeriodFilter(e.target.value)}
          aria-label="Filter by period"
          className="px-3 py-2 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100"
        >
          <option value="ALL">All Periods</option>
          {periods.map((p) => (
            <option key={p.periodId} value={p.periodId}>
              {p.label}
            </option>
          ))}
        </select>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'ALL' | WorkType | 'PENDING_ADS')}
          aria-label="Filter by work type"
          className="px-3 py-2 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100"
        >
          <option value="ALL">All Work Types</option>
          <option value="PENDING_ADS">Pending Ads Rate</option>
          <option value="TGL">TGL / Reel</option>
          <option value="LongForm">Long Form Video</option>
          <option value="Ads">Advertisement (Ads)</option>
        </select>

        <select
          value={qcFilter}
          onChange={(e) => setQcFilter(e.target.value as 'ALL' | QualityStatus)}
          aria-label="Filter by QC status"
          className="px-3 py-2 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100"
        >
          <option value="ALL">All QC Statuses</option>
          {QUALITY_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </div>

      {/* Submissions Table */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-100">
            All Submissions ({formatBengaliCount(filtered.length)})
          </h2>
        </div>

        {filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-400">No submissions found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#0B1120] text-xs text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4 font-medium">Editor &amp; Video</th>
                  <th className="py-3 px-4 font-medium">Work Type</th>
                  <th className="py-3 px-4 font-medium">Dates &amp; Period</th>
                  <th className="py-3 px-4 font-medium text-right">Amount (TK)</th>
                  <th className="py-3 px-4 font-medium">QC Status</th>
                  <th className="py-3 px-4 font-medium text-right">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filtered.map((sub) => {
                  const per = periodMap.get(sub.paymentPeriodId);
                  return (
                    <tr key={sub.submissionId} className="hover:bg-slate-800/30 align-top">
                      <td className="py-3 px-4 max-w-xs">
                        <div className="text-xs font-semibold text-blue-400">{sub.editorName}</div>
                        <div className="font-medium text-slate-100 mt-0.5">{sub.title}</div>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-[11px] font-mono-num text-slate-500">
                            {sub.submissionId}
                          </span>
                          <a
                            href={sub.videoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300"
                          >
                            <span>Video</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                        {sub.correctionRequested && (
                          <div className="text-xs text-amber-400 mt-1">
                            Correction Request: {sub.correctionNote}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-300 whitespace-nowrap">
                        {WORK_TYPE_LABELS[sub.workType]}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="text-xs text-slate-200">{per?.label ?? sub.paymentPeriodId}</div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          Work: {formatBengaliDate(sub.workDate)}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Submitted: {formatBengaliDateTime(sub.submittedAt)}
                        </div>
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
                          <span className="text-xs font-medium text-amber-400">
                            Assign Rate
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
                          onClick={() => openManageModal(sub)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                            sub.workType === 'Ads' && sub.payableAmount === null
                              ? 'bg-amber-600 hover:bg-amber-500 text-white'
                              : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                          }`}
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" />
                          <span>
                            {sub.workType === 'Ads' && sub.payableAmount === null
                              ? 'Set Rate & Review'
                              : 'Manage'}
                          </span>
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

      {/* Manage Submission Modal */}
      {selectedSub && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="manage-sub-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
        >
          <div className="bg-[#111827] border border-slate-800 rounded-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <h3 id="manage-sub-title" className="text-lg font-bold text-slate-100">
                  Review Submission &amp; Payment Control
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {selectedSub.editorName} · {selectedSub.title} ({WORK_TYPE_LABELS[selectedSub.workType]})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSub(null)}
                aria-label="Close modal"
                className="p-1.5 text-slate-400 hover:text-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {modalError && (
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-sm text-red-300">
                {modalError}
              </div>
            )}

            <form onSubmit={handleSaveManage} className="space-y-4">
              {/* Custom Ads Amount */}
              {selectedSub.workType === 'Ads' ? (
                <div className="space-y-1.5 p-4 rounded-xl bg-amber-500/10 border border-amber-500/30">
                  <label htmlFor="ads-amount" className="block text-sm font-semibold text-amber-200">
                    Advertisement (Ads) Custom Payment (TK)
                  </label>
                  <input
                    id="ads-amount"
                    type="number"
                    min={0}
                    step={1}
                    value={editAmountStr}
                    onChange={(e) => setEditAmountStr(e.target.value)}
                    placeholder="e.g., 3000 or 5000"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-sm font-mono-num text-slate-100"
                  />
                  <p className="text-xs text-slate-400">
                    Setting this amount immediately adds it to the editor&apos;s period earnings.
                  </p>
                </div>
              ) : (
                <div className="p-3.5 rounded-xl bg-[#0B1120] border border-slate-800 flex items-center justify-between text-sm">
                  <span className="text-slate-400">Recorded Payment (Preserved Rate)</span>
                  <span className="font-bold font-mono-num text-emerald-400">
                    {formatTaka(selectedSub.payableAmount ?? 0)}
                  </span>
                </div>
              )}

              {/* Quality Control Status */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="qc-status" className="block text-sm font-medium text-slate-200">
                    Quality Control (QC) Status
                  </label>
                  <select
                    id="qc-status"
                    value={editQcStatus}
                    onChange={(e) => setEditQcStatus(e.target.value as QualityStatus)}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100"
                  >
                    {QUALITY_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="sub-period-sel" className="block text-sm font-medium text-slate-200">
                    Payment Period
                  </label>
                  <select
                    id="sub-period-sel"
                    value={editPeriodId}
                    onChange={(e) => setEditPeriodId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100"
                  >
                    {periods.map((p) => (
                      <option key={p.periodId} value={p.periodId}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Admin Note */}
              <div className="space-y-1.5">
                <label htmlFor="adm-note" className="block text-sm font-medium text-slate-200">
                  Admin Note / Feedback
                </label>
                <textarea
                  id="adm-note"
                  rows={2}
                  maxLength={500}
                  value={editAdminNote}
                  onChange={(e) => setEditAdminNote(e.target.value)}
                  placeholder="Add revision notes or feedback..."
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100"
                />
              </div>

              {/* Exceptional Payment Eligibility */}
              <div className="p-4 rounded-xl bg-[#0B1120] border border-slate-800 space-y-3">
                <label className="flex items-center gap-2.5 cursor-pointer text-sm text-slate-200">
                  <input
                    type="checkbox"
                    checked={editEligible}
                    onChange={(e) => setEditEligible(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-600 bg-slate-900 text-blue-600"
                  />
                  <span>Eligible for payment (enabled by default — separate from QC status)</span>
                </label>

                {!editEligible && (
                  <div className="space-y-1.5">
                    <label htmlFor="excl-reason" className="block text-xs text-red-300">
                      Reason for excluding from payment *
                    </label>
                    <input
                      id="excl-reason"
                      type="text"
                      maxLength={300}
                      value={editExclusionReason}
                      onChange={(e) => setEditExclusionReason(e.target.value)}
                      placeholder="e.g., Duplicate submission or invalid link"
                      className="w-full px-3 py-2 rounded-lg bg-[#111827] border border-red-500/40 text-sm text-slate-100"
                    />
                  </div>
                )}
              </div>

              {selectedSub.correctionRequested && (
                <label className="flex items-center gap-2.5 cursor-pointer text-sm text-amber-300">
                  <input
                    type="checkbox"
                    checked={clearCorrection}
                    onChange={(e) => setClearCorrection(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-600 bg-slate-900 text-amber-600"
                  />
                  <span>Mark correction request as resolved</span>
                </label>
              )}

              <div className="flex justify-end gap-3 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setSelectedSub(null)}
                  className="px-4 py-2 rounded-lg border border-slate-700 text-sm text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-sm font-semibold text-white whitespace-nowrap"
                >
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
