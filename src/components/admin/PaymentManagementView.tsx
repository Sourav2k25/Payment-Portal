import React, { useMemo, useState } from 'react';
import { Banknote, Search } from 'lucide-react';
import {
  PaymentPeriod,
  PaymentRecord,
  UserAccount,
  VideoSubmission,
} from '../../types/domain';
import {
  formatBengaliCount,
  formatBengaliDate,
  formatBengaliDateTime,
  formatTaka,
} from '../../utils/bengali';
import {
  calculateEditorLifetimeSummary,
  calculatePeriodSummary,
} from '../../utils/payments';
import { PaymentStatusLabel } from '../StatusText';

interface PaymentManagementViewProps {
  users: UserAccount[];
  submissions: VideoSubmission[];
  payments: PaymentRecord[];
  periods: PaymentPeriod[];
  activePeriod: PaymentPeriod | null;
  onPayEditor: (editor: UserAccount, periodId?: string) => void;
}

export const PaymentManagementView: React.FC<PaymentManagementViewProps> = ({
  users,
  submissions,
  payments,
  periods,
  activePeriod,
  onPayEditor,
}) => {
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>(
    activePeriod?.periodId ?? periods[0]?.periodId ?? ''
  );
  const [trxSearch, setTrxSearch] = useState('');

  const editors = useMemo(() => users.filter((u) => u.role === 'editor'), [users]);
  const periodMap = useMemo(() => {
    const m = new Map<string, PaymentPeriod>();
    periods.forEach((p) => m.set(p.periodId, p));
    return m;
  }, [periods]);

  const targetPeriod =
    periods.find((p) => p.periodId === selectedPeriodId) ?? activePeriod ?? periods[0] ?? null;

  const filteredPayments = useMemo(() => {
    const q = trxSearch.trim().toLowerCase();
    return payments.filter((p) => {
      if (!q) return true;
      return `${p.editorName} ${p.transactionId} ${p.paymentMethod}`
        .toLowerCase()
        .includes(q);
    });
  }, [payments, trxSearch]);

  return (
    <div className="space-y-8">
      {/* Section 1: Record Payments by Period */}
      <section className="bg-[#111827] border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-100">
              Record Payouts (By Payment Period)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Log full or partial payments made externally via bKash, Nagad, Rocket, or Bank.
            </p>
          </div>
          {periods.length > 0 && (
            <select
              value={targetPeriod?.periodId ?? ''}
              onChange={(e) => setSelectedPeriodId(e.target.value)}
              aria-label="Select payment period"
              className="px-3.5 py-2 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100"
            >
              {periods.map((p) => (
                <option key={p.periodId} value={p.periodId}>
                  {p.label} {p.status === 'active' ? '(Active)' : ''}
                </option>
              ))}
            </select>
          )}
        </div>

        {editors.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-400">No editors found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#0B1120] text-xs text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4 font-medium">Editor</th>
                  <th className="py-3 px-4 font-medium text-right">Period Earnings</th>
                  <th className="py-3 px-4 font-medium text-right">Paid</th>
                  <th className="py-3 px-4 font-medium text-right">Period Due</th>
                  <th className="py-3 px-4 font-medium text-right">Lifetime Due</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {editors.map((ed) => {
                  const pSum = targetPeriod
                    ? calculatePeriodSummary(submissions, payments, targetPeriod.periodId, ed.uid)
                    : null;
                  const lifetime = calculateEditorLifetimeSummary(submissions, payments, ed.uid);
                  return (
                    <tr key={ed.uid} className="hover:bg-slate-800/30">
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-100">{ed.name}</div>
                        <div className="text-xs text-slate-500">{ed.email}</div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num text-slate-200">
                        {formatTaka(pSum?.totalEarnings ?? 0)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num text-emerald-400">
                        {formatTaka(pSum?.amountPaid ?? 0)}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono-num font-semibold ${
                          (pSum?.remainingBalance ?? 0) > 0 ? 'text-red-400' : 'text-emerald-400'
                        }`}
                      >
                        {formatTaka(pSum?.remainingBalance ?? 0)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num text-slate-300">
                        {formatTaka(lifetime.remainingBalance)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <PaymentStatusLabel status={pSum?.paymentStatus ?? 'Paid'} />
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {targetPeriod && (pSum?.remainingBalance ?? 0) > 0 ? (
                          <button
                            type="button"
                            onClick={() => onPayEditor(ed, targetPeriod.periodId)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap"
                          >
                            <Banknote className="w-3.5 h-3.5" />
                            <span>Pay Now</span>
                          </button>
                        ) : (
                          <span className="text-xs text-slate-500">Settled</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Section 2: Payment Transaction Ledger */}
      <section className="bg-[#111827] border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-100">
            Payment Transaction Ledger ({formatBengaliCount(filteredPayments.length)})
          </h2>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={trxSearch}
              onChange={(e) => setTrxSearch(e.target.value)}
              placeholder="Search editor, TrxID, or method..."
              aria-label="Search transactions"
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100 placeholder-slate-500"
            />
          </div>
        </div>

        {filteredPayments.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-400">
            No payment transactions recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#0B1120] text-xs text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4 font-medium">Editor</th>
                  <th className="py-3 px-4 font-medium">Period</th>
                  <th className="py-3 px-4 font-medium">Method &amp; TrxID</th>
                  <th className="py-3 px-4 font-medium">Payment Date</th>
                  <th className="py-3 px-4 font-medium text-right">Amount (TK)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredPayments.map((pay) => {
                  const per = periodMap.get(pay.periodId);
                  return (
                    <tr key={pay.paymentId} className="hover:bg-slate-800/30">
                      <td className="py-3 px-4 font-medium text-slate-100">{pay.editorName}</td>
                      <td className="py-3 px-4 text-xs text-slate-300">
                        {per?.label ?? pay.periodId}
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-slate-200">{pay.paymentMethod}</div>
                        <div className="text-xs font-mono-num text-slate-400">
                          {pay.transactionId}
                        </div>
                        {pay.adminNote && (
                          <div className="text-xs text-slate-500 mt-0.5">{pay.adminNote}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="text-slate-200">{formatBengaliDate(pay.paymentDate)}</div>
                        <div className="text-[11px] text-slate-500">
                          {formatBengaliDateTime(pay.createdAt)}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num font-bold text-emerald-400 whitespace-nowrap">
                        {formatTaka(pay.amountPaid)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
