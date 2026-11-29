import React, { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import {
  PaymentPeriod,
  PaymentRecord,
  UserAccount,
  VideoSubmission,
} from '../../types/domain';
import { formatBengaliCount, formatTaka } from '../../utils/bengali';
import { calculatePeriodSummary } from '../../utils/payments';
import { PeriodDetailModal } from '../PeriodDetailModal';
import { PaymentStatusLabel } from '../StatusText';

interface PaymentHistoryViewProps {
  user: UserAccount;
  periods: PaymentPeriod[];
  submissions: VideoSubmission[];
  payments: PaymentRecord[];
}

export const PaymentHistoryView: React.FC<PaymentHistoryViewProps> = ({
  user,
  periods,
  submissions,
  payments,
}) => {
  const [selectedPeriod, setSelectedPeriod] = useState<PaymentPeriod | null>(null);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-slate-100">Payment History</h2>
          <p className="text-sm text-slate-400">
            Click any period card to view the PAY SUMMARY and full submission list.
          </p>
        </div>
      </div>

      {periods.length === 0 ? (
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-8 text-center text-sm text-slate-400">
          No payment periods have been created yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {periods.map((period) => {
            const summary = calculatePeriodSummary(
              submissions,
              payments,
              period.periodId,
              user.uid
            );
            return (
              <button
                key={period.periodId}
                type="button"
                onClick={() => setSelectedPeriod(period)}
                className="text-left bg-[#111827] hover:bg-[#151F32] border border-slate-800 hover:border-slate-700 rounded-2xl p-5 sm:p-6 transition-colors space-y-4 group"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-base font-bold text-slate-100 group-hover:text-blue-300 transition-colors">
                      {period.label}
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      {period.status === 'active'
                        ? 'Current Period'
                        : period.status === 'closed'
                          ? 'Previous Period'
                          : 'Upcoming Period'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <PaymentStatusLabel status={summary.paymentStatus} />
                    <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-slate-300" />
                  </div>
                </div>

                {/* Counts */}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
                  <span>Total Submissions: {formatBengaliCount(summary.totalSubmissions)}</span>
                  <span aria-hidden="true">·</span>
                  <span>TGL: {formatBengaliCount(summary.tglCount)}</span>
                  <span aria-hidden="true">·</span>
                  <span>Long Form: {formatBengaliCount(summary.longFormCount)}</span>
                  <span aria-hidden="true">·</span>
                  <span>Ads: {formatBengaliCount(summary.adsCount)}</span>
                </div>

                {/* Earnings Row */}
                <div className="pt-3 border-t border-slate-800/80 grid grid-cols-3 gap-3 text-sm">
                  <div>
                    <div className="text-xs text-slate-400">Total Earnings</div>
                    <div className="font-bold font-mono-num text-slate-100 mt-0.5">
                      {formatTaka(summary.totalEarnings)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400">Amount Paid</div>
                    <div className="font-bold font-mono-num text-emerald-400 mt-0.5">
                      {formatTaka(summary.amountPaid)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400">Balance Due</div>
                    <div
                      className={`font-bold font-mono-num mt-0.5 ${
                        summary.remainingBalance > 0 ? 'text-red-400' : 'text-emerald-400'
                      }`}
                    >
                      {formatTaka(summary.remainingBalance)}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      <PeriodDetailModal
        period={selectedPeriod}
        submissions={submissions}
        payments={payments}
        editorId={user.uid}
        editorName={user.name}
        onClose={() => setSelectedPeriod(null)}
      />
    </div>
  );
};
