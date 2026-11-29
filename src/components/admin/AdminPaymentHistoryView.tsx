import React, { useMemo, useState } from 'react';
import { Banknote, Eye } from 'lucide-react';
import {
  PaymentPeriod,
  PaymentRecord,
  UserAccount,
  VideoSubmission,
} from '../../types/domain';
import { formatBengaliCount, formatBengaliDate, formatTaka } from '../../utils/bengali';
import { calculatePeriodSummary } from '../../utils/payments';
import { PeriodDetailModal } from '../PeriodDetailModal';
import { PaymentStatusLabel } from '../StatusText';

interface AdminPaymentHistoryViewProps {
  periods: PaymentPeriod[];
  users: UserAccount[];
  submissions: VideoSubmission[];
  payments: PaymentRecord[];
  onPayEditor: (editor: UserAccount, periodId?: string) => void;
}

export const AdminPaymentHistoryView: React.FC<AdminPaymentHistoryViewProps> = ({
  periods,
  users,
  submissions,
  payments,
  onPayEditor,
}) => {
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>(
    periods[0]?.periodId ?? ''
  );
  const [detailModalTarget, setDetailModalTarget] = useState<{
    period: PaymentPeriod;
    editorId?: string;
    editorName?: string;
  } | null>(null);

  const editors = useMemo(() => users.filter((u) => u.role === 'editor'), [users]);
  const selectedPeriod =
    periods.find((p) => p.periodId === selectedPeriodId) ?? periods[0] ?? null;

  const teamSummary = selectedPeriod
    ? calculatePeriodSummary(submissions, payments, selectedPeriod.periodId)
    : null;

  return (
    <div className="space-y-6">
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-100">Period-by-Period Payment History</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Select any previous or active period to inspect full earnings and payout breakdowns.
          </p>
        </div>

        {periods.length > 0 && (
          <select
            value={selectedPeriod?.periodId ?? ''}
            onChange={(e) => setSelectedPeriodId(e.target.value)}
            aria-label="Select payment period"
            className="px-4 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100"
          >
            {periods.map((p) => (
              <option key={p.periodId} value={p.periodId}>
                {p.label} {p.status === 'active' ? '(Active)' : ''}
              </option>
            ))}
          </select>
        )}
      </div>

      {!selectedPeriod || !teamSummary ? (
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-8 text-center text-sm text-slate-400">
          No payment periods found.
        </div>
      ) : (
        <>
          {/* Team Summary for Selected Period */}
          <section className="bg-[#111827] border border-slate-800 rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-100">{selectedPeriod.label}</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {formatBengaliDate(selectedPeriod.startDate)} – {formatBengaliDate(selectedPeriod.endDate)}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <PaymentStatusLabel status={teamSummary.paymentStatus} />
                <button
                  type="button"
                  onClick={() => setDetailModalTarget({ period: selectedPeriod })}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 whitespace-nowrap"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Full Submission List</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 text-sm">
              <div className="p-3.5 rounded-xl bg-[#0B1120] border border-slate-800">
                <div className="text-xs text-slate-400">Total Submissions</div>
                <div className="text-lg font-bold font-mono-num text-slate-100 mt-1">
                  {formatBengaliCount(teamSummary.totalSubmissions)}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#0B1120] border border-slate-800">
                <div className="text-xs text-slate-400">
                  TGL ({formatBengaliCount(teamSummary.tglCount)})
                </div>
                <div className="text-lg font-bold font-mono-num text-slate-100 mt-1">
                  {formatTaka(teamSummary.tglEarnings)}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#0B1120] border border-slate-800">
                <div className="text-xs text-slate-400">
                  Long Form ({formatBengaliCount(teamSummary.longFormCount)})
                </div>
                <div className="text-lg font-bold font-mono-num text-slate-100 mt-1">
                  {formatTaka(teamSummary.longFormEarnings)}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#0B1120] border border-slate-800">
                <div className="text-xs text-slate-400">
                  Ads ({formatBengaliCount(teamSummary.adsCount)})
                </div>
                <div className="text-lg font-bold font-mono-num text-slate-100 mt-1">
                  {formatTaka(teamSummary.adsEarnings)}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#0B1120] border border-slate-800">
                <div className="text-xs text-slate-400">Total Paid</div>
                <div className="text-lg font-bold font-mono-num text-emerald-400 mt-1">
                  {formatTaka(teamSummary.amountPaid)}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#0B1120] border border-slate-800">
                <div className="text-xs text-slate-400">Total Due</div>
                <div
                  className={`text-lg font-bold font-mono-num mt-1 ${
                    teamSummary.remainingBalance > 0 ? 'text-red-400' : 'text-emerald-400'
                  }`}
                >
                  {formatTaka(teamSummary.remainingBalance)}
                </div>
              </div>
            </div>
          </section>

          {/* Per-Editor Breakdown Table */}
          <section className="bg-[#111827] border border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-800">
              <h3 className="text-base font-semibold text-slate-100">
                Per-Editor Breakdown for This Period
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#0B1120] text-xs text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-3 px-4 font-medium">Editor</th>
                    <th className="py-3 px-4 font-medium text-right">TGL</th>
                    <th className="py-3 px-4 font-medium text-right">Long Form</th>
                    <th className="py-3 px-4 font-medium text-right">Ads</th>
                    <th className="py-3 px-4 font-medium text-right">Total Earnings</th>
                    <th className="py-3 px-4 font-medium text-right">Paid</th>
                    <th className="py-3 px-4 font-medium text-right">Due</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {editors.map((ed) => {
                    const s = calculatePeriodSummary(
                      submissions,
                      payments,
                      selectedPeriod.periodId,
                      ed.uid
                    );
                    return (
                      <tr key={ed.uid} className="hover:bg-slate-800/30">
                        <td className="py-3 px-4 font-medium text-slate-100">{ed.name}</td>
                        <td className="py-3 px-4 text-right font-mono-num text-slate-300">
                          {formatBengaliCount(s.tglCount)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-num text-slate-300">
                          {formatBengaliCount(s.longFormCount)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-num text-slate-300">
                          {formatBengaliCount(s.adsCount)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-num font-medium text-slate-100">
                          {formatTaka(s.totalEarnings)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-num text-emerald-400">
                          {formatTaka(s.amountPaid)}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono-num font-semibold ${
                            s.remainingBalance > 0 ? 'text-red-400' : 'text-emerald-400'
                          }`}
                        >
                          {formatTaka(s.remainingBalance)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <PaymentStatusLabel status={s.paymentStatus} />
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setDetailModalTarget({
                                  period: selectedPeriod,
                                  editorId: ed.uid,
                                  editorName: ed.name,
                                })
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 whitespace-nowrap"
                            >
                              Details
                            </button>
                            {s.remainingBalance > 0 && (
                              <button
                                type="button"
                                onClick={() => onPayEditor(ed, selectedPeriod.periodId)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white whitespace-nowrap"
                              >
                                <Banknote className="w-3.5 h-3.5" />
                                <span>Pay</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      <PeriodDetailModal
        period={detailModalTarget?.period ?? null}
        submissions={submissions}
        payments={payments}
        editorId={detailModalTarget?.editorId}
        editorName={detailModalTarget?.editorName}
        onClose={() => setDetailModalTarget(null)}
      />
    </div>
  );
};
