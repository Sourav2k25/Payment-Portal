import React from 'react';
import { AlertCircle, ArrowRight, Banknote, MessageSquareWarning } from 'lucide-react';
import {
  PaymentPeriod,
  PaymentRecord,
  UserAccount,
  VideoSubmission,
} from '../../types/domain';
import { formatBengaliCount, formatTaka } from '../../utils/bengali';
import {
  calculateAdminOverview,
  calculatePeriodSummary,
} from '../../utils/payments';
import { PaymentStatusLabel } from '../StatusText';

interface AdminOverviewProps {
  users: UserAccount[];
  submissions: VideoSubmission[];
  payments: PaymentRecord[];
  activePeriod: PaymentPeriod | null;
  onNavigate: (tab: string) => void;
  onPayEditor: (editor: UserAccount, periodId?: string) => void;
}

export const AdminOverview: React.FC<AdminOverviewProps> = ({
  users,
  submissions,
  payments,
  activePeriod,
  onNavigate,
  onPayEditor,
}) => {
  const stats = calculateAdminOverview(
    users,
    submissions,
    payments,
    activePeriod?.periodId ?? null
  );

  const editors = users.filter((u) => u.role === 'editor');

  return (
    <div className="space-y-8">
      {/* Top 5 Admin Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-1.5">
          <div className="text-xs text-slate-400">Total Editors</div>
          <div className="text-2xl font-bold font-mono-num text-slate-100">
            {formatBengaliCount(stats.totalEditors)}
          </div>
          <div className="text-xs text-slate-500">
            Active: {formatBengaliCount(stats.activeEditors)}
          </div>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-1.5">
          <div className="text-xs text-slate-400">Submissions This Period</div>
          <div className="text-2xl font-bold font-mono-num text-slate-100">
            {formatBengaliCount(stats.activePeriodSubmissions)}
          </div>
          <div className="text-xs text-slate-500 truncate">
            {activePeriod ? activePeriod.label : 'No active period'}
          </div>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-1.5">
          <div className="text-xs text-slate-400">Payable This Period</div>
          <div className="text-2xl font-bold font-mono-num text-slate-100">
            {formatTaka(stats.activePeriodPayable)}
          </div>
          <div className="text-xs text-slate-500">Current period total</div>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-1.5">
          <div className="text-xs text-slate-400">Amount Already Paid</div>
          <div className="text-2xl font-bold font-mono-num text-emerald-400">
            {formatTaka(stats.activePeriodPaid)}
          </div>
          <div className="text-xs text-slate-500">Confirmed payouts</div>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-1.5">
          <div className="text-xs text-slate-400">Total Outstanding Due</div>
          <div
            className={`text-2xl font-bold font-mono-num ${
              stats.activePeriodDue > 0 ? 'text-red-400' : 'text-emerald-400'
            }`}
          >
            {formatTaka(stats.activePeriodDue)}
          </div>
          <div className="text-xs text-slate-500">Remaining to pay</div>
        </div>
      </div>

      {/* Actionable Alerts */}
      {(stats.pendingAdsCount > 0 || stats.correctionRequestCount > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {stats.pendingAdsCount > 0 && (
            <div className="bg-[#111827] border border-amber-500/30 rounded-xl p-5 flex items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm font-semibold text-slate-100">
                    {formatBengaliCount(stats.pendingAdsCount)} Ads submissions awaiting custom rate
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Assign a custom TK rate so it counts toward the editor&apos;s period earnings.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('submissions')}
                className="px-3.5 py-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-xs font-semibold whitespace-nowrap shrink-0"
              >
                Assign Rate
              </button>
            </div>
          )}

          {stats.correctionRequestCount > 0 && (
            <div className="bg-[#111827] border border-blue-500/30 rounded-xl p-5 flex items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <MessageSquareWarning className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm font-semibold text-slate-100">
                    {formatBengaliCount(stats.correctionRequestCount)} correction requests received
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Review revision notes and updated links submitted by editors.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('submissions')}
                className="px-3.5 py-2 rounded-lg bg-blue-500/15 hover:bg-blue-500/25 text-blue-300 text-xs font-semibold whitespace-nowrap shrink-0"
              >
                Review
              </button>
            </div>
          )}
        </div>
      )}

      {/* Active Period Editors Summary Table */}
      <section className="bg-[#111827] border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              Editor Payment Summary — Current Period
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {activePeriod ? activePeriod.label : 'No active period'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('editors')}
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-400 hover:text-blue-300 whitespace-nowrap"
          >
            <span>All Editors</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {editors.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm text-slate-400">No editor accounts have been created yet.</p>
            <button
              type="button"
              onClick={() => onNavigate('editors')}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium"
            >
              Add First Editor
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#0B1120] text-xs text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4 font-medium">Editor Name</th>
                  <th className="py-3 px-4 font-medium text-right">Submissions</th>
                  <th className="py-3 px-4 font-medium text-right">Total Earnings</th>
                  <th className="py-3 px-4 font-medium text-right">Paid</th>
                  <th className="py-3 px-4 font-medium text-right">Balance Due</th>
                  <th className="py-3 px-4 font-medium">Payment Status</th>
                  <th className="py-3 px-4 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {editors.map((ed) => {
                  const sum = activePeriod
                    ? calculatePeriodSummary(submissions, payments, activePeriod.periodId, ed.uid)
                    : null;
                  return (
                    <tr key={ed.uid} className="hover:bg-slate-800/30">
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-100">{ed.name}</div>
                        <div className="text-xs text-slate-500">{ed.email}</div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num text-slate-300">
                        {formatBengaliCount(sum?.totalSubmissions ?? 0)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num font-medium text-slate-100">
                        {formatTaka(sum?.totalEarnings ?? 0)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num text-emerald-400">
                        {formatTaka(sum?.amountPaid ?? 0)}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono-num font-semibold ${
                          (sum?.remainingBalance ?? 0) > 0 ? 'text-red-400' : 'text-emerald-400'
                        }`}
                      >
                        {formatTaka(sum?.remainingBalance ?? 0)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <PaymentStatusLabel status={sum?.paymentStatus ?? 'Paid'} />
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {activePeriod && (sum?.remainingBalance ?? 0) > 0 ? (
                          <button
                            type="button"
                            onClick={() => onPayEditor(ed, activePeriod.periodId)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap"
                          >
                            <Banknote className="w-3.5 h-3.5" />
                            <span>Pay Now</span>
                          </button>
                        ) : (
                          <span className="text-xs text-slate-500">—</span>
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
    </div>
  );
};
