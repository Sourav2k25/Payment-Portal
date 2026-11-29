import React from 'react';
import { ArrowRight, ExternalLink, PlusCircle } from 'lucide-react';
import {
  PaymentPeriod,
  PaymentRecord,
  UserAccount,
  VideoSubmission,
  WORK_TYPE_LABELS,
} from '../../types/domain';
import {
  formatBengaliCount,
  formatBengaliDate,
  formatTaka,
} from '../../utils/bengali';
import {
  calculateEditorLifetimeSummary,
  calculatePeriodSummary,
} from '../../utils/payments';
import { PaymentStatusLabel, QualityStatusLabel } from '../StatusText';

interface EditorOverviewProps {
  user: UserAccount;
  submissions: VideoSubmission[];
  payments: PaymentRecord[];
  activePeriod: PaymentPeriod | null;
  onNavigate: (tab: string) => void;
}

export const EditorOverview: React.FC<EditorOverviewProps> = ({
  user,
  submissions,
  payments,
  activePeriod,
  onNavigate,
}) => {
  const lifetime = calculateEditorLifetimeSummary(submissions, payments, user.uid);
  const currentPeriodSummary = activePeriod
    ? calculatePeriodSummary(submissions, payments, activePeriod.periodId, user.uid)
    : null;

  const recentSubmissions = submissions.slice(0, 6);

  return (
    <div className="space-y-8">
      {/* Welcome Banner + Primary CTA */}
      <div className="bg-[#111827] border border-slate-800 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs text-slate-400">Welcome back</p>
          <h2 className="text-2xl font-bold text-slate-100">{user.name}</h2>
          <p className="text-sm text-slate-400">
            {activePeriod
              ? `Active Payment Period: ${activePeriod.label}`
              : 'No active payment period is currently configured'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('submit')}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Submit Work</span>
        </button>
      </div>

      {/* Top 5 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-1.5">
          <div className="text-xs text-slate-400">Total Submitted Videos</div>
          <div className="text-2xl font-bold font-mono-num text-slate-100">
            {formatBengaliCount(lifetime.totalSubmissions)}
          </div>
          <div className="text-xs text-slate-500">All-time submissions</div>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-1.5">
          <div className="text-xs text-slate-400">Total Earnings</div>
          <div className="text-2xl font-bold font-mono-num text-slate-100">
            {formatTaka(lifetime.totalEarnings)}
          </div>
          <div className="text-xs text-slate-500">Lifetime payable</div>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-1.5">
          <div className="text-xs text-slate-400">Amount Already Paid</div>
          <div className="text-2xl font-bold font-mono-num text-emerald-400">
            {formatTaka(lifetime.totalPaid)}
          </div>
          <div className="text-xs text-slate-500">Completed payouts</div>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-1.5">
          <div className="text-xs text-slate-400">Outstanding Balance</div>
          <div
            className={`text-2xl font-bold font-mono-num ${
              lifetime.remainingBalance > 0 ? 'text-red-400' : 'text-emerald-400'
            }`}
          >
            {formatTaka(lifetime.remainingBalance)}
          </div>
          <div className="text-xs text-slate-500">Unpaid balance</div>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-1.5">
          <div className="text-xs text-slate-400">Current Period Earnings</div>
          <div className="text-2xl font-bold font-mono-num text-amber-400">
            {formatTaka(currentPeriodSummary?.totalEarnings ?? 0)}
          </div>
          <div className="text-xs text-slate-500">
            {currentPeriodSummary
              ? `${formatBengaliCount(currentPeriodSummary.totalSubmissions)} submissions`
              : 'No active period'}
          </div>
        </div>
      </div>

      {/* Current Period Quick Breakdown */}
      {activePeriod && currentPeriodSummary && (
        <section className="bg-[#111827] border border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-slate-100">
                Current Period Summary ({activePeriod.label})
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {formatBengaliDate(activePeriod.startDate)} – {formatBengaliDate(activePeriod.endDate)}
              </p>
            </div>
            <div className="flex items-center gap-4">
              <PaymentStatusLabel status={currentPeriodSummary.paymentStatus} />
              <button
                type="button"
                onClick={() => onNavigate('payment-info')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-400 hover:text-blue-300 whitespace-nowrap"
              >
                <span>View Details</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2 border-t border-slate-800/80 text-sm">
            <div>
              <span className="text-xs text-slate-400">TGL / Reel</span>
              <div className="font-semibold font-mono-num text-slate-100 mt-0.5">
                {formatBengaliCount(currentPeriodSummary.tglCount)} · {formatTaka(currentPeriodSummary.tglEarnings)}
              </div>
            </div>
            <div>
              <span className="text-xs text-slate-400">Long Form</span>
              <div className="font-semibold font-mono-num text-slate-100 mt-0.5">
                {formatBengaliCount(currentPeriodSummary.longFormCount)} · {formatTaka(currentPeriodSummary.longFormEarnings)}
              </div>
            </div>
            <div>
              <span className="text-xs text-slate-400">Ads</span>
              <div className="font-semibold font-mono-num text-slate-100 mt-0.5">
                {formatBengaliCount(currentPeriodSummary.adsCount)} · {formatTaka(currentPeriodSummary.adsEarnings)}
              </div>
            </div>
            <div>
              <span className="text-xs text-slate-400">Due This Period</span>
              <div className="font-bold font-mono-num text-amber-400 mt-0.5">
                {formatTaka(currentPeriodSummary.remainingBalance)}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Recent Submissions */}
      <section className="bg-[#111827] border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-100">Recent Submissions</h3>
          <button
            type="button"
            onClick={() => onNavigate('my-work')}
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-400 hover:text-blue-300 whitespace-nowrap"
          >
            <span>View All</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {recentSubmissions.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm text-slate-400">You have not submitted any videos yet.</p>
            <button
              type="button"
              onClick={() => onNavigate('submit')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Submit First Video</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#0B1120] text-xs text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4 font-medium">Video Title</th>
                  <th className="py-3 px-4 font-medium">Work Type</th>
                  <th className="py-3 px-4 font-medium">Work Date</th>
                  <th className="py-3 px-4 font-medium text-right">Amount (TK)</th>
                  <th className="py-3 px-4 font-medium">QC Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {recentSubmissions.map((sub) => (
                  <tr key={sub.submissionId} className="hover:bg-slate-800/30">
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-100 truncate max-w-xs">{sub.title}</div>
                      <a
                        href={sub.videoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 mt-0.5"
                      >
                        <span>Open Video Link</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </td>
                    <td className="py-3 px-4 text-slate-300 whitespace-nowrap">
                      {WORK_TYPE_LABELS[sub.workType]}
                    </td>
                    <td className="py-3 px-4 text-slate-400 whitespace-nowrap">
                      {formatBengaliDate(sub.workDate)}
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
  );
};
