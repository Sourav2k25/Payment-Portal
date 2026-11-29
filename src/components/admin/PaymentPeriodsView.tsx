import React, { useEffect, useMemo, useState } from 'react';
import { CalendarPlus, CheckCircle2, Edit3, Sparkles, X } from 'lucide-react';
import {
  PaymentPeriod,
  PaymentRecord,
  PeriodStatus,
  VideoSubmission,
} from '../../types/domain';
import {
  createPaymentPeriod,
  generateMonthPeriodsInDb,
  generateSequencePeriodsInDb,
  updatePaymentPeriod,
} from '../../services/firestoreService';
import {
  formatBengaliCount,
  formatBengaliDate,
  formatPeriodRangeLabel,
  formatTaka,
  getLocalDateStr,
} from '../../utils/bengali';
import { calculatePeriodSummary } from '../../utils/payments';
import {
  generateBiWeeklySequencePeriods,
  validateCustomPeriod,
} from '../../utils/periods';

interface PaymentPeriodsViewProps {
  periods: PaymentPeriod[];
  submissions: VideoSubmission[];
  payments: PaymentRecord[];
  adminUid: string;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const PaymentPeriodsView: React.FC<PaymentPeriodsViewProps> = ({
  periods,
  submissions,
  payments,
  adminUid,
  onNotify,
}) => {
  const now = new Date();
  const [genYear, setGenYear] = useState(now.getFullYear());
  const [genMonth, setGenMonth] = useState(now.getMonth() + 1);
  const [generating, setGenerating] = useState(false);

  const suggestedSeqStart = useMemo(() => {
    if (!periods.length) return '2026-11-13';
    const latest = [...periods].sort((a, b) => b.endDate.localeCompare(a.endDate))[0];
    return latest?.endDate || '2026-11-13';
  }, [periods]);

  const [seqStartDate, setSeqStartDate] = useState(suggestedSeqStart);
  const [seqCount, setSeqCount] = useState(3);
  const [seqTouched, setSeqTouched] = useState(false);
  const [generatingSeq, setGeneratingSeq] = useState(false);

  useEffect(() => {
    if (!seqTouched) {
      setSeqStartDate(suggestedSeqStart);
    }
  }, [suggestedSeqStart, seqTouched]);

  const seqPreview = useMemo(
    () => generateBiWeeklySequencePeriods(seqStartDate, Math.max(1, Math.min(12, seqCount)), adminUid),
    [seqStartDate, seqCount, adminUid]
  );

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [startDate, setStartDate] = useState(getLocalDateStr());
  const [endDate, setEndDate] = useState(getLocalDateStr());
  const [customLabel, setCustomLabel] = useState('');
  const [status, setStatus] = useState<PeriodStatus>('active');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [editingPeriod, setEditingPeriod] = useState<PaymentPeriod | null>(null);

  const activePeriod = periods.find((p) => p.status === 'active') ?? null;

  const handleGenerateSequence = async () => {
    const safeCount = Math.max(1, Math.min(12, Number(seqCount) || 1));
    setGeneratingSeq(true);
    try {
      const count = await generateSequencePeriodsInDb(
        seqStartDate,
        safeCount,
        adminUid,
        periods
      );
      if (count === 0) {
        onNotify(
          'success',
          'All periods in that 14-day sequence already exist or overlap existing ranges.'
        );
      } else {
        setSeqTouched(false);
        onNotify('success', `Generated ${formatBengaliCount(count)} consecutive 14-day period(s).`);
      }
    } catch {
      onNotify('error', 'Failed to generate 14-day sequence periods.');
    } finally {
      setGeneratingSeq(false);
    }
  };

  const handleGenerateBiMonthly = async () => {
    setGenerating(true);
    try {
      const count = await generateMonthPeriodsInDb(genYear, genMonth, adminUid, periods);
      if (count === 0) {
        onNotify(
          'success',
          'Both bi-monthly periods (1–15 and 16–end) already exist or overlap existing ranges.'
        );
      } else {
        onNotify('success', `Generated ${formatBengaliCount(count)} new payment period(s).`);
      }
    } catch {
      onNotify('error', 'Failed to generate payment periods.');
    } finally {
      setGenerating(false);
    }
  };

  const openCreateModal = () => {
    setEditingPeriod(null);
    setStartDate(getLocalDateStr());
    setEndDate(getLocalDateStr());
    setCustomLabel('');
    setStatus('active');
    setFormError('');
    setShowCreateModal(true);
  };

  const openEditModal = (p: PaymentPeriod) => {
    setEditingPeriod(p);
    setStartDate(p.startDate);
    setEndDate(p.endDate);
    setCustomLabel(p.label);
    setStatus(p.status);
    setFormError('');
    setShowCreateModal(true);
  };

  const handleSavePeriod = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const check = validateCustomPeriod(
      startDate,
      endDate,
      periods,
      editingPeriod?.periodId
    );
    if (!check.valid) {
      setFormError(check.error ?? 'Invalid date range.');
      return;
    }

    setSaving(true);
    try {
      if (editingPeriod) {
        await updatePaymentPeriod(
          editingPeriod.periodId,
          {
            label: customLabel.trim() || formatPeriodRangeLabel(startDate, endDate),
            startDate,
            endDate,
            status,
          },
          periods
        );
        onNotify('success', 'Payment period updated.');
      } else {
        await createPaymentPeriod({
          startDate,
          endDate,
          label: customLabel,
          status,
          createdBy: adminUid,
          existingPeriods: periods,
        });
        onNotify('success', 'New custom payment period created.');
      }
      setShowCreateModal(false);
    } catch {
      setFormError('Unable to save payment period.');
    } finally {
      setSaving(false);
    }
  };

  const handleSetActive = async (p: PaymentPeriod) => {
    try {
      await updatePaymentPeriod(
        p.periodId,
        {
          label: p.label,
          startDate: p.startDate,
          endDate: p.endDate,
          status: 'active',
        },
        periods
      );
      onNotify('success', `"${p.label}" is now set as the active payment period.`);
    } catch {
      onNotify('error', 'Failed to update active period.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Current Active Period Banner */}
      {activePeriod && (
        <div className="bg-[#111827] border border-blue-500/30 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
              <span>Current Active Payment Period</span>
            </div>
            <h2 className="text-xl font-bold text-slate-100">{activePeriod.label}</h2>
            <p className="text-sm text-slate-400">
              {formatBengaliDate(activePeriod.startDate)} to {formatBengaliDate(activePeriod.endDate)}
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold whitespace-nowrap shrink-0"
          >
            <CalendarPlus className="w-4 h-4" />
            <span>Create Custom Period</span>
          </button>
        </div>
      )}

      {/* 14-Day Sequence Generator */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-slate-100">
              14-Day Sequence Generator (Nov 13 – Nov 27, Nov 27 – Dec 11...)
            </h3>
            <p className="text-xs text-slate-400">
              Generate consecutive 14-day periods starting from any anchor date without overlapping existing periods.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <input
              type="date"
              value={seqStartDate}
              onChange={(e) => {
                setSeqTouched(true);
                setSeqStartDate(e.target.value);
              }}
              aria-label="Sequence start date"
              className="px-3 py-2 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100"
            />
            <input
              type="number"
              min={1}
              max={12}
              value={seqCount}
              onChange={(e) => setSeqCount(Number(e.target.value))}
              aria-label="Number of 14-day periods"
              className="w-20 px-3 py-2 rounded-lg bg-[#0B1120] border border-slate-700 text-sm font-mono-num text-slate-100"
            />
            <button
              type="button"
              disabled={generatingSeq}
              onClick={handleGenerateSequence}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-sm font-semibold text-white whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4" />
              <span>{generatingSeq ? 'Generating...' : 'Generate 14-Day Sequence'}</span>
            </button>
          </div>
        </div>
        {seqPreview.length > 0 && (
          <div className="text-xs text-slate-400 pt-1 border-t border-slate-800/80">
            Preview: {seqPreview.map((p) => p.label).join('  •  ')}
          </div>
        )}
      </div>

      {/* Default Bi-Monthly Generator */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-slate-100">
            Bi-Monthly Period Generator (1st–15th &amp; 16th–End of Month)
          </h3>
          <p className="text-xs text-slate-400">
            Automatically generate the two standard periods for any month without affecting older records.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <select
            value={genMonth}
            onChange={(e) => setGenMonth(Number(e.target.value))}
            aria-label="Select month"
            className="px-3 py-2 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100"
          >
            {[
              'January',
              'February',
              'March',
              'April',
              'May',
              'June',
              'July',
              'August',
              'September',
              'October',
              'November',
              'December',
            ].map((mName, idx) => (
              <option key={mName} value={idx + 1}>
                {mName}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={2024}
            max={2035}
            value={genYear}
            onChange={(e) => setGenYear(Number(e.target.value))}
            aria-label="Year"
            className="w-24 px-3 py-2 rounded-lg bg-[#0B1120] border border-slate-700 text-sm font-mono-num text-slate-100"
          />
          <button
            type="button"
            disabled={generating}
            onClick={handleGenerateBiMonthly}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-sm font-medium text-slate-100 whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4 text-blue-400" />
            <span>{generating ? 'Generating...' : 'Generate Periods'}</span>
          </button>
          {!activePeriod && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-semibold text-white whitespace-nowrap"
            >
              <CalendarPlus className="w-4 h-4" />
              <span>Custom Period</span>
            </button>
          )}
        </div>
      </div>

      {/* Periods Table */}
      <div className="bg-[#111827] border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800">
          <h3 className="text-base font-semibold text-slate-100">
            All Payment Periods ({formatBengaliCount(periods.length)})
          </h3>
        </div>

        {periods.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-400">No payment periods yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#0B1120] text-xs text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4 font-medium">Period Label</th>
                  <th className="py-3 px-4 font-medium">Start – End</th>
                  <th className="py-3 px-4 font-medium text-right">Submissions</th>
                  <th className="py-3 px-4 font-medium text-right">Total Payable</th>
                  <th className="py-3 px-4 font-medium text-right">Paid</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {periods.map((p) => {
                  const sum = calculatePeriodSummary(submissions, payments, p.periodId);
                  return (
                    <tr key={p.periodId} className="hover:bg-slate-800/30">
                      <td className="py-3 px-4 font-medium text-slate-100">{p.label}</td>
                      <td className="py-3 px-4 text-xs text-slate-400 whitespace-nowrap">
                        {formatBengaliDate(p.startDate)} – {formatBengaliDate(p.endDate)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num text-slate-300">
                        {formatBengaliCount(sum.totalSubmissions)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num text-slate-100">
                        {formatTaka(sum.totalEarnings)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num text-emerald-400">
                        {formatTaka(sum.amountPaid)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`text-xs font-medium ${
                            p.status === 'active'
                              ? 'text-emerald-400'
                              : p.status === 'closed'
                                ? 'text-slate-400'
                                : 'text-amber-400'
                          }`}
                        >
                          {p.status === 'active'
                            ? 'Active'
                            : p.status === 'closed'
                              ? 'Closed'
                              : 'Upcoming'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {p.status !== 'active' && (
                            <button
                              type="button"
                              onClick={() => handleSetActive(p)}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 text-xs font-medium whitespace-nowrap"
                            >
                              Set Active
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditModal(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-xs text-slate-300 whitespace-nowrap"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Period Modal */}
      {showCreateModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="period-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
        >
          <div className="bg-[#111827] border border-slate-800 rounded-2xl w-full max-w-md p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 id="period-modal-title" className="text-lg font-bold text-slate-100">
                {editingPeriod ? 'Edit Payment Period' : 'New Custom Payment Period'}
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                aria-label="Close modal"
                className="p-1.5 text-slate-400 hover:text-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-sm text-red-300">
                {formError}
              </div>
            )}

            <form onSubmit={handleSavePeriod} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="p-start" className="block text-sm font-medium text-slate-200">
                    Start Date
                  </label>
                  <input
                    id="p-start"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="p-end" className="block text-sm font-medium text-slate-200">
                    End Date
                  </label>
                  <input
                    id="p-end"
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="p-label" className="block text-sm font-medium text-slate-200">
                  Period Label (leave blank to auto-format from dates)
                </label>
                <input
                  id="p-label"
                  type="text"
                  maxLength={120}
                  value={customLabel}
                  onChange={(e) => setCustomLabel(e.target.value)}
                  placeholder={formatPeriodRangeLabel(startDate, endDate)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="p-status" className="block text-sm font-medium text-slate-200">
                  Status
                </label>
                <select
                  id="p-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as PeriodStatus)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100"
                >
                  <option value="active">Active</option>
                  <option value="upcoming">Upcoming</option>
                  <option value="closed">Closed</option>
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-700 text-sm text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-sm font-semibold text-white whitespace-nowrap"
                >
                  {saving ? 'Saving...' : 'Save Period'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
