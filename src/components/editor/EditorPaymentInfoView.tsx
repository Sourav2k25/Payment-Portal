import React, { useState } from 'react';
import {
  GlobalSettings,
  PaymentPeriod,
  PaymentRecord,
  UserAccount,
  VideoSubmission,
} from '../../types/domain';
import {
  formatBengaliCount,
  formatBengaliDate,
  formatEditorPossessive,
  formatTaka,
} from '../../utils/bengali';
import {
  calculateEditorLifetimeSummary,
  calculatePeriodSummary,
} from '../../utils/payments';
import { PaymentStatusLabel } from '../StatusText';

interface EditorPaymentInfoViewProps {
  user: UserAccount;
  periods: PaymentPeriod[];
  activePeriod: PaymentPeriod | null;
  submissions: VideoSubmission[];
  payments: PaymentRecord[];
  settings: GlobalSettings;
}

export const EditorPaymentInfoView: React.FC<EditorPaymentInfoViewProps> = ({
  user,
  periods,
  activePeriod,
  submissions,
  payments,
  settings,
}) => {
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>(
    activePeriod?.periodId ?? periods[0]?.periodId ?? ''
  );

  const targetPeriod =
    periods.find((p) => p.periodId === selectedPeriodId) ?? activePeriod ?? periods[0] ?? null;

  const periodSummary = targetPeriod
    ? calculatePeriodSummary(submissions, payments, targetPeriod.periodId, user.uid)
    : null;

  const lifetime = calculateEditorLifetimeSummary(submissions, payments, user.uid);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Main Period Payment Card */}
      <section className="bg-[#111827] border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-5">
          <div className="space-y-1">
            <h2 className="text-xl sm:text-2xl font-bold text-slate-100">
              {formatEditorPossessive(user.name)} Payment Information
            </h2>
            {targetPeriod && (
              <p className="text-sm text-slate-400">
                Selected Period:{' '}
                <span className="text-slate-200 font-medium">{targetPeriod.label}</span>
                {' · '}
                {formatBengaliDate(targetPeriod.startDate)} – {formatBengaliDate(targetPeriod.endDate)}
              </p>
            )}
          </div>

          {periods.length > 0 && (
            <div className="shrink-0">
              <label htmlFor="payinfo-period" className="sr-only">
                Select payment period
              </label>
              <select
                id="payinfo-period"
                value={targetPeriod?.periodId ?? ''}
                onChange={(e) => setSelectedPeriodId(e.target.value)}
                className="px-3.5 py-2 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100"
              >
                {periods.map((p) => (
                  <option key={p.periodId} value={p.periodId}>
                    {p.label} {p.status === 'active' ? '(Active)' : ''}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {!periodSummary || !targetPeriod ? (
          <p className="text-sm text-slate-400 py-4">
            No payment period found.
          </p>
        ) : (
          <>
            {/* Work Type Breakdown Table */}
            <div className="divide-y divide-slate-800/80 border border-slate-800 rounded-xl bg-[#0B1120]">
              <div className="p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold text-slate-100">TGL / Reel</div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    Submissions: {formatBengaliCount(periodSummary.tglCount)} (Current Rate{' '}
                    {formatTaka(settings.tglRate)})
                  </div>
                </div>
                <div className="text-base font-bold font-mono-num text-slate-100">
                  {formatTaka(periodSummary.tglEarnings)}
                </div>
              </div>

              <div className="p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold text-slate-100">Long Form Video</div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    Submissions: {formatBengaliCount(periodSummary.longFormCount)} (Current Rate{' '}
                    {formatTaka(settings.longFormRate)})
                  </div>
                </div>
                <div className="text-base font-bold font-mono-num text-slate-100">
                  {formatTaka(periodSummary.longFormEarnings)}
                </div>
              </div>

              <div className="p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold text-slate-100">Advertisement (Ads)</div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    Submissions: {formatBengaliCount(periodSummary.adsCount)}
                    {periodSummary.pendingAdsCount > 0 && (
                      <span className="text-amber-400">
                        {' '}· {formatBengaliCount(periodSummary.pendingAdsCount)} Pending Admin Rate
                      </span>
                    )}
                  </div>
                </div>
                <div className="text-base font-bold font-mono-num text-slate-100">
                  {formatTaka(periodSummary.adsEarnings)}
                </div>
              </div>
            </div>

            {/* Financial Summary Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-[#0B1120] border border-slate-800 space-y-1">
                <div className="text-xs text-slate-400">Total Earnings This Period</div>
                <div className="text-xl font-bold font-mono-num text-slate-100">
                  {formatTaka(periodSummary.totalEarnings)}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-[#0B1120] border border-slate-800 space-y-1">
                <div className="text-xs text-slate-400">Amount Already Paid</div>
                <div className="text-xl font-bold font-mono-num text-emerald-400">
                  {formatTaka(periodSummary.amountPaid)}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-[#0B1120] border border-slate-800 space-y-1">
                <div className="text-xs text-slate-400">Remaining Balance Due</div>
                <div
                  className={`text-xl font-bold font-mono-num ${
                    periodSummary.remainingBalance > 0 ? 'text-red-400' : 'text-emerald-400'
                  }`}
                >
                  {formatTaka(periodSummary.remainingBalance)}
                </div>
              </div>
            </div>

            {/* Large Prominent Total */}
            <div className="p-5 sm:p-6 rounded-xl bg-blue-600/10 border border-blue-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <PaymentStatusLabel status={periodSummary.paymentStatus} />
                <div className="text-xl sm:text-2xl font-bold text-slate-100">
                  Total Payable This Period:{' '}
                  <span className="font-mono-num text-amber-300">
                    {formatTaka(periodSummary.remainingBalance)}
                  </span>
                </div>
              </div>
              <div className="text-xs text-slate-400">
                Total Submissions: {formatBengaliCount(periodSummary.totalSubmissions)}
              </div>
            </div>
          </>
        )}
      </section>

      {/* Lifetime Earnings Summary */}
      <section className="bg-[#111827] border border-slate-800 rounded-2xl p-6 space-y-4">
        <h3 className="text-base font-bold text-slate-100">Lifetime Earnings Summary</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
          <div className="p-3.5 rounded-xl bg-[#0B1120] border border-slate-800">
            <div className="text-xs text-slate-400">
              Total TGL ({formatBengaliCount(lifetime.tglCount)})
            </div>
            <div className="font-bold font-mono-num text-slate-100 mt-1">
              {formatTaka(lifetime.tglEarnings)}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#0B1120] border border-slate-800">
            <div className="text-xs text-slate-400">
              Total Long Form ({formatBengaliCount(lifetime.longFormCount)})
            </div>
            <div className="font-bold font-mono-num text-slate-100 mt-1">
              {formatTaka(lifetime.longFormEarnings)}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#0B1120] border border-slate-800">
            <div className="text-xs text-slate-400">
              Total Ads ({formatBengaliCount(lifetime.adsCount)})
            </div>
            <div className="font-bold font-mono-num text-slate-100 mt-1">
              {formatTaka(lifetime.adsEarnings)}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#0B1120] border border-slate-800">
            <div className="text-xs text-slate-400">Lifetime Earnings</div>
            <div className="font-bold font-mono-num text-slate-100 mt-1">
              {formatTaka(lifetime.totalEarnings)}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#0B1120] border border-slate-800">
            <div className="text-xs text-slate-400">Total Paid</div>
            <div className="font-bold font-mono-num text-emerald-400 mt-1">
              {formatTaka(lifetime.totalPaid)}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#0B1120] border border-slate-800">
            <div className="text-xs text-slate-400">Total Balance Due</div>
            <div className="font-bold font-mono-num text-red-400 mt-1">
              {formatTaka(lifetime.remainingBalance)}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
