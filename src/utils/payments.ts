import {
  EditorLifetimeSummary,
  GlobalSettings,
  PaymentMethod,
  PaymentRecord,
  PaymentStatus,
  PeriodEarningsSummary,
  UserAccount,
  VideoSubmission,
  WorkType,
} from '../types/domain';

export function getInitialPayableAmount(
  workType: WorkType,
  settings: Pick<GlobalSettings, 'tglRate' | 'longFormRate'>
): number | null {
  if (workType === 'TGL') return settings.tglRate;
  if (workType === 'LongForm') return settings.longFormRate;
  return null; // Ads: custom amount set later by Admin
}

export function calculateSubmissionEarnings(submission: VideoSubmission): number {
  if (!submission.paymentEligible) return 0;
  if (submission.payableAmount === null || submission.payableAmount === undefined) return 0;
  return Number.isFinite(submission.payableAmount) ? Math.max(0, submission.payableAmount) : 0;
}

export function getPaymentStatus(totalEarnings: number, amountPaid: number): PaymentStatus {
  if (totalEarnings <= 0) {
    return 'Paid';
  }
  if (amountPaid <= 0) return 'Payment Due';
  if (amountPaid >= totalEarnings) return 'Paid';
  return 'Partially Paid';
}

export function calculatePeriodSummary(
  submissions: VideoSubmission[],
  payments: PaymentRecord[],
  periodId: string,
  editorId?: string
): PeriodEarningsSummary {
  const periodSubs = submissions.filter(
    (s) => s.paymentPeriodId === periodId && (!editorId || s.editorId === editorId)
  );
  const periodPayments = payments.filter(
    (p) => p.periodId === periodId && (!editorId || p.editorId === editorId)
  );

  let eligibleSubmissions = 0;
  let tglCount = 0;
  let longFormCount = 0;
  let adsCount = 0;
  let pendingAdsCount = 0;
  let tglEarnings = 0;
  let longFormEarnings = 0;
  let adsEarnings = 0;

  for (const sub of periodSubs) {
    const amount = calculateSubmissionEarnings(sub);
    if (sub.paymentEligible) {
      eligibleSubmissions += 1;
    }

    if (sub.workType === 'TGL') {
      tglCount += 1;
      tglEarnings += amount;
    } else if (sub.workType === 'LongForm') {
      longFormCount += 1;
      longFormEarnings += amount;
    } else if (sub.workType === 'Ads') {
      adsCount += 1;
      if (sub.paymentEligible && sub.payableAmount === null) {
        pendingAdsCount += 1;
      }
      adsEarnings += amount;
    }
  }

  const totalEarnings = tglEarnings + longFormEarnings + adsEarnings;
  const amountPaid = periodPayments.reduce((sum, p) => sum + Math.max(0, p.amountPaid || 0), 0);
  const remainingBalance = Math.max(0, totalEarnings - amountPaid);

  const paymentStatus: PaymentStatus =
    totalEarnings === 0 && pendingAdsCount > 0
      ? 'Payment Due'
      : getPaymentStatus(totalEarnings, amountPaid);

  return {
    periodId,
    totalSubmissions: periodSubs.length,
    eligibleSubmissions,
    tglCount,
    longFormCount,
    adsCount,
    pendingAdsCount,
    tglEarnings,
    longFormEarnings,
    adsEarnings,
    totalEarnings,
    amountPaid,
    remainingBalance,
    paymentStatus,
  };
}

export function calculateEditorLifetimeSummary(
  submissions: VideoSubmission[],
  payments: PaymentRecord[],
  editorId: string
): EditorLifetimeSummary {
  const editorSubs = submissions.filter((s) => s.editorId === editorId);
  const editorPayments = payments.filter((p) => p.editorId === editorId);

  let tglCount = 0;
  let longFormCount = 0;
  let adsCount = 0;
  let pendingAdsCount = 0;
  let tglEarnings = 0;
  let longFormEarnings = 0;
  let adsEarnings = 0;

  for (const sub of editorSubs) {
    const amount = calculateSubmissionEarnings(sub);
    if (sub.workType === 'TGL') {
      tglCount += 1;
      tglEarnings += amount;
    } else if (sub.workType === 'LongForm') {
      longFormCount += 1;
      longFormEarnings += amount;
    } else if (sub.workType === 'Ads') {
      adsCount += 1;
      if (sub.paymentEligible && sub.payableAmount === null) {
        pendingAdsCount += 1;
      }
      adsEarnings += amount;
    }
  }

  const totalEarnings = tglEarnings + longFormEarnings + adsEarnings;
  const totalPaid = editorPayments.reduce((sum, p) => sum + Math.max(0, p.amountPaid || 0), 0);
  const remainingBalance = Math.max(0, totalEarnings - totalPaid);

  return {
    editorId,
    totalSubmissions: editorSubs.length,
    tglCount,
    longFormCount,
    adsCount,
    pendingAdsCount,
    tglEarnings,
    longFormEarnings,
    adsEarnings,
    totalEarnings,
    totalPaid,
    remainingBalance,
    paymentStatus:
      totalEarnings === 0 && pendingAdsCount > 0
        ? 'Payment Due'
        : getPaymentStatus(totalEarnings, totalPaid),
  };
}

export interface AdminOverviewStats {
  totalEditors: number;
  activeEditors: number;
  activePeriodSubmissions: number;
  activePeriodPayable: number;
  activePeriodPaid: number;
  activePeriodDue: number;
  pendingAdsCount: number;
  correctionRequestCount: number;
}

export function calculateAdminOverview(
  users: UserAccount[],
  submissions: VideoSubmission[],
  payments: PaymentRecord[],
  activePeriodId: string | null
): AdminOverviewStats {
  const editors = users.filter((u) => u.role === 'editor');
  const activeEditors = editors.filter((e) => e.status === 'active').length;

  const periodSummary = activePeriodId
    ? calculatePeriodSummary(submissions, payments, activePeriodId)
    : {
        totalSubmissions: 0,
        totalEarnings: 0,
        amountPaid: 0,
        remainingBalance: 0,
      };

  const pendingAdsCount = submissions.filter(
    (s) => s.workType === 'Ads' && s.paymentEligible && s.payableAmount === null
  ).length;

  const correctionRequestCount = submissions.filter((s) => s.correctionRequested).length;

  return {
    totalEditors: editors.length,
    activeEditors,
    activePeriodSubmissions: periodSummary.totalSubmissions,
    activePeriodPayable: periodSummary.totalEarnings,
    activePeriodPaid: periodSummary.amountPaid,
    activePeriodDue: periodSummary.remainingBalance,
    pendingAdsCount,
    correctionRequestCount,
  };
}

export function validatePaymentInput(input: {
  amountPaid: number;
  remainingDue: number;
  transactionId: string;
  paymentMethod: PaymentMethod;
  paymentDate: string;
  existingPayments: PaymentRecord[];
  editorId: string;
  periodId: string;
}): { valid: boolean; error?: string } {
  if (!Number.isFinite(input.amountPaid) || input.amountPaid <= 0) {
    return { valid: false, error: 'Payment amount must be greater than zero.' };
  }
  if (input.remainingDue <= 0) {
    return { valid: false, error: 'This editor has no remaining balance due for this period.' };
  }
  if (input.amountPaid > input.remainingDue) {
    return {
      valid: false,
      error: 'Payment amount cannot exceed the remaining due balance.',
    };
  }
  const trx = input.transactionId.trim();
  if (!trx || trx.length > 120) {
    return { valid: false, error: 'Please enter a valid Transaction ID or reference.' };
  }
  const duplicateTrx = input.existingPayments.some(
    (p) =>
      p.editorId === input.editorId &&
      p.periodId === input.periodId &&
      p.transactionId.trim().toLowerCase() === trx.toLowerCase()
  );
  if (duplicateTrx) {
    return {
      valid: false,
      error: 'A payment with this Transaction ID has already been recorded for this period.',
    };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.paymentDate)) {
    return { valid: false, error: 'Please select a valid payment date.' };
  }
  return { valid: true };
}
