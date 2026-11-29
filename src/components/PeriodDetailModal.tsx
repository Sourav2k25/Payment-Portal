import React from 'react';
import { ExternalLink, X } from 'lucide-react';
import {
  PaymentPeriod,
  PaymentRecord,
  VideoSubmission,
  WORK_TYPE_LABELS,
} from '../types/domain';
import {
  formatBengaliCount,
  formatBengaliDate,
  formatBengaliDateTime,
  formatTaka,
} from '../utils/bengali';
import { calculatePeriodSummary } from '../utils/payments';
import { PaymentStatusLabel, QualityStatusLabel } from './StatusText';

interface PeriodDetailModalProps {
  period: PaymentPeriod | null;
  submissions: VideoSubmission[];
  payments: PaymentRecord[];
  editorId?: string;
  editorName?: string;
  onClose: () => void;
}

export const PeriodDetailModal: React.FC<PeriodDetailModalProps> = ({
  period,
  submissions,
  payments,
  editorId,
  editorName,
  onClose,
}) => {
  if (!period) return null;

  const summary = calculatePeriodSummary(submissions, payments, period.periodId, editorId);
  const periodSubs = submissions.filter(
    (s) => s.paymentPeriodId === period.periodId && (!editorId || s.editorId === editorId)
  );
  const periodPayments = payments.filter(
    (p) => p.periodId === period.periodId && (!editorId || p.editorId === editorId)
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="period-detail-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
    >
      <div className="bg-[#111827] border border-slate-800 rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h2 id="period-detail-title" className="text-lg font-bold text-slate-100">
                {period.label}
              </h2>
              <PaymentStatusLabel status={summary.paymentStatus} />
            </div>
            <p className="text-xs text-slate-400 mt-1">
              {editorName ? `${editorName} · ` : ''}
              {formatBengaliDate(period.startDate)} to {formatBengaliDate(period.endDate)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* PAY SUMMARY */}
          <section className="bg-[#0B1120] border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold tracking-wide text-slate-200">PAY SUMMARY</h3>
              <span className="text-xs text-slate-400">
                Total Submissions: {formatBengaliCount(summary.totalSubmissions)}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
              <div className="space-y-1">
                <div className="text-xs text-slate-400">TGL / Reel ({formatBengaliCount(summary.tglCount)})</div>
                <div className="text-base font-semibold font-mono-num text-slate-100">
                  {formatTaka(summary.tglEarnings)}
                </div>
              </div>
              <div className="space-y-1">
                <div className="text-xs text-slate-400">
                  Long Form ({formatBengaliCount(summary.longFormCount)})
                </div>
                <div className="text-base font-semibold font-mono-num text-slate-100">
                  {formatTaka(summary.longFormEarnings)}
                </div>
              </div>
              <div className="space-y-1">
                <div className="text-xs text-slate-400">
                  Ads ({formatBengaliCount(summary.adsCount)})
                  {summary.pendingAdsCount > 0 && (
                    <span className="text-amber-400"> · {formatBengaliCount(summary.pendingAdsCount)} pending</span>
                  )}
                </div>
                <div className="text-base font-semibold font-mono-num text-slate-100">
                  {formatTaka(summary.adsEarnings)}
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <div className="text-xs text-slate-400">Total Earnings</div>
                <div className="text-lg font-bold font-mono-num text-slate-100">
                  {formatTaka(summary.totalEarnings)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Amount Paid</div>
                <div className="text-lg font-bold font-mono-num text-emerald-400">
                  {formatTaka(summary.amountPaid)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Balance Due</div>
                <div
                  className={`text-lg font-bold font-mono-num ${
                    summary.remainingBalance > 0 ? 'text-red-400' : 'text-emerald-400'
                  }`}
                >
                  {formatTaka(summary.remainingBalance)}
                </div>
              </div>
            </div>
          </section>

          {/* Payment Transactions */}
          {periodPayments.length > 0 && (
            <section className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-200">Recorded Payments</h3>
              <div className="overflow-x-auto border border-slate-800 rounded-xl">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#0B1120] text-xs text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="py-2.5 px-4 font-medium">Date</th>
                      <th className="py-2.5 px-4 font-medium">Method</th>
                      <th className="py-2.5 px-4 font-medium">Transaction ID</th>
                      <th className="py-2.5 px-4 font-medium text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {periodPayments.map((pay) => (
                      <tr key={pay.paymentId} className="hover:bg-slate-800/30">
                        <td className="py-2.5 px-4 text-slate-300 whitespace-nowrap">
                          {formatBengaliDate(pay.paymentDate)}
                        </td>
                        <td className="py-2.5 px-4 text-slate-200 whitespace-nowrap">
                          {pay.paymentMethod}
                        </td>
                        <td className="py-2.5 px-4 font-mono-num text-xs text-slate-300">
                          {pay.transactionId}
                          {pay.adminNote && (
                            <span className="block text-slate-500 mt-0.5">{pay.adminNote}</span>
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-num font-semibold text-emerald-400 whitespace-nowrap">
                          {formatTaka(pay.amountPaid)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Complete Submission List */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-200">
              Submission List ({formatBengaliCount(periodSubs.length)})
            </h3>
            {periodSubs.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-400 bg-[#0B1120] border border-slate-800 rounded-xl">
                No videos have been submitted in this payment period yet.
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-800 rounded-xl">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#0B1120] text-xs text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="py-3 px-4 font-medium">Video Title</th>
                      <th className="py-3 px-4 font-medium">Work Type</th>
                      <th className="py-3 px-4 font-medium">Work Date</th>
                      <th className="py-3 px-4 font-medium">Submitted</th>
                      <th className="py-3 px-4 font-medium text-right">Amount (TK)</th>
                      <th className="py-3 px-4 font-medium">QC Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {periodSubs.map((sub) => (
                      <tr key={sub.submissionId} className="hover:bg-slate-800/30">
                        <td className="py-3 px-4 max-w-xs">
                          <div className="font-medium text-slate-100 truncate">{sub.title}</div>
                          <a
                            href={sub.videoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 mt-0.5"
                          >
                            <span>Watch Video</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </td>
                        <td className="py-3 px-4 text-slate-300 whitespace-nowrap">
                          {WORK_TYPE_LABELS[sub.workType]}
                        </td>
                        <td className="py-3 px-4 text-slate-300 whitespace-nowrap">
                          {formatBengaliDate(sub.workDate)}
                        </td>
                        <td className="py-3 px-4 text-slate-400 text-xs whitespace-nowrap">
                          {formatBengaliDateTime(sub.submittedAt)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-num whitespace-nowrap">
                          {!sub.paymentEligible ? (
                            <span className="text-xs text-red-400">Excluded</span>
                          ) : sub.payableAmount === null ? (
                            <span className="text-xs text-amber-400">Pending Admin Rate</span>
                          ) : (
                            <span className="font-semibold text-slate-100">
                              {formatTaka(sub.payableAmount)}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <QualityStatusLabel status={sub.qualityStatus} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
