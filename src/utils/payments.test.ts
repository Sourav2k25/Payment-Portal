import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateEditorLifetimeSummary,
  calculatePeriodSummary,
  getInitialPayableAmount,
  getPaymentStatus,
  validatePaymentInput,
} from './payments';
import { formatTaka, formatPeriodRangeLabel, formatEditorPossessive } from './bengali';
import { normalizeVideoUrl, validateSubmissionInput } from './validation';
import { PaymentRecord, VideoSubmission } from '../types/domain';

function makeSubmission(overrides: Partial<VideoSubmission>): VideoSubmission {
  return {
    submissionId: 'SUB-1',
    editorId: 'ed-tanseen',
    editorName: 'Tanseen',
    title: 'Sample Video',
    videoUrl: 'https://youtube.com/watch?v=abc',
    normalizedUrl: 'https://youtube.com/watch?v=abc',
    workType: 'TGL',
    workDate: '2026-11-15',
    submittedDateStr: '2026-11-15',
    submittedAt: new Date('2026-11-15T10:00:00Z'),
    paymentPeriodId: 'PER-1',
    payableAmount: 6000,
    paymentEligible: true,
    qualityStatus: 'Submitted',
    correctionRequested: false,
    revisionCount: 0,
    updatedAt: new Date('2026-11-15T10:00:00Z'),
    ...overrides,
  };
}

test('calculates earnings for 3 TGL + 2 Long Form + 1 Ads = 41,000 TK', () => {
  const subs: VideoSubmission[] = [
    makeSubmission({ submissionId: 'S1', workType: 'TGL', payableAmount: 6000 }),
    makeSubmission({ submissionId: 'S2', workType: 'TGL', payableAmount: 6000 }),
    makeSubmission({ submissionId: 'S3', workType: 'TGL', payableAmount: 6000 }),
    makeSubmission({ submissionId: 'S4', workType: 'LongForm', payableAmount: 10000 }),
    makeSubmission({ submissionId: 'S5', workType: 'LongForm', payableAmount: 10000 }),
    makeSubmission({ submissionId: 'S6', workType: 'Ads', payableAmount: 3000 }),
  ];

  const summary = calculatePeriodSummary(subs, [], 'PER-1', 'ed-tanseen');
  assert.equal(summary.tglCount, 3);
  assert.equal(summary.tglEarnings, 18000);
  assert.equal(summary.longFormCount, 2);
  assert.equal(summary.longFormEarnings, 20000);
  assert.equal(summary.adsCount, 1);
  assert.equal(summary.adsEarnings, 3000);
  assert.equal(summary.totalEarnings, 41000);
  assert.equal(summary.remainingBalance, 41000);
  assert.equal(summary.paymentStatus, 'Payment Due');
});

test('unassigned Ads counts in adsCount and pendingAdsCount without inflating totalEarnings', () => {
  const subs: VideoSubmission[] = [
    makeSubmission({ submissionId: 'S1', workType: 'TGL', payableAmount: 6000 }),
    makeSubmission({ submissionId: 'S2', workType: 'Ads', payableAmount: null }),
  ];

  const summary = calculatePeriodSummary(subs, [], 'PER-1', 'ed-tanseen');
  assert.equal(summary.adsCount, 1);
  assert.equal(summary.pendingAdsCount, 1);
  assert.equal(summary.totalEarnings, 6000);
});

test('QC status is decoupled from payment calculation, while paymentEligible=false excludes submission', () => {
  const subs: VideoSubmission[] = [
    makeSubmission({
      submissionId: 'S1',
      workType: 'TGL',
      payableAmount: 6000,
      qualityStatus: 'Revision Required',
      paymentEligible: true,
    }),
    makeSubmission({
      submissionId: 'S2',
      workType: 'LongForm',
      payableAmount: 10000,
      qualityStatus: 'Rejected',
      paymentEligible: false,
      exclusionReason: 'Duplicate submission',
    }),
  ];

  const summary = calculatePeriodSummary(subs, [], 'PER-1', 'ed-tanseen');
  assert.equal(summary.totalSubmissions, 2);
  assert.equal(summary.eligibleSubmissions, 1);
  assert.equal(summary.totalEarnings, 6000);
});

test('preserves historical payableAmount even when global default rate changes later', () => {
  const oldSub = makeSubmission({
    submissionId: 'S1',
    workType: 'TGL',
    payableAmount: getInitialPayableAmount('TGL', { tglRate: 6000, longFormRate: 10000 }),
  });
  const newSub = makeSubmission({
    submissionId: 'S2',
    workType: 'TGL',
    payableAmount: getInitialPayableAmount('TGL', { tglRate: 7500, longFormRate: 12000 }),
  });

  const lifetime = calculateEditorLifetimeSummary([oldSub, newSub], [], 'ed-tanseen');
  assert.equal(lifetime.tglEarnings, 13500);
});

test('handles partial and full payments and blocks overpayment or duplicate TrxID', () => {
  const subs = [
    makeSubmission({ submissionId: 'S1', workType: 'TGL', payableAmount: 6000 }),
    makeSubmission({ submissionId: 'S2', workType: 'TGL', payableAmount: 6000 }),
    makeSubmission({ submissionId: 'S3', workType: 'LongForm', payableAmount: 10000 }),
    makeSubmission({ submissionId: 'S4', workType: 'LongForm', payableAmount: 10000 }),
    makeSubmission({ submissionId: 'S5', workType: 'Ads', payableAmount: 3000 }),
  ];

  const partialPayment: PaymentRecord = {
    paymentId: 'PAY-1',
    editorId: 'ed-tanseen',
    editorName: 'Tanseen',
    periodId: 'PER-1',
    amountPaid: 20000,
    paymentMethod: 'bKash',
    transactionId: 'TRX1001',
    paymentDate: '2026-11-28',
    recordedBy: 'admin-1',
    createdAt: new Date(),
  };

  const summary = calculatePeriodSummary(subs, [partialPayment], 'PER-1', 'ed-tanseen');
  assert.equal(summary.totalEarnings, 35000);
  assert.equal(summary.amountPaid, 20000);
  assert.equal(summary.remainingBalance, 15000);
  assert.equal(summary.paymentStatus, 'Partially Paid');

  const dupCheck = validatePaymentInput({
    amountPaid: 15000,
    remainingDue: 15000,
    transactionId: 'trx1001',
    paymentMethod: 'bKash',
    paymentDate: '2026-11-29',
    existingPayments: [partialPayment],
    editorId: 'ed-tanseen',
    periodId: 'PER-1',
  });
  assert.equal(dupCheck.valid, false);

  const overpayCheck = validatePaymentInput({
    amountPaid: 16000,
    remainingDue: 15000,
    transactionId: 'TRX1002',
    paymentMethod: 'Nagad',
    paymentDate: '2026-11-29',
    existingPayments: [partialPayment],
    editorId: 'ed-tanseen',
    periodId: 'PER-1',
  });
  assert.equal(overpayCheck.valid, false);

  assert.equal(getPaymentStatus(35000, 35000), 'Paid');
});

test('formats TK currency, dates, and normalizes URLs cleanly', () => {
  assert.equal(formatTaka(35000), 'TK 35,000');
  assert.equal(formatTaka(210000), 'TK 2,10,000');
  assert.equal(formatPeriodRangeLabel('2026-11-13', '2026-11-27'), 'November 13 – November 27, 2026');
  assert.equal(formatEditorPossessive('Tanseen'), "Tanseen's");

  assert.equal(
    normalizeVideoUrl('https://youtu.be/dQw4w9WgXcQ?si=tracking123'),
    'https://youtube.com/watch?v=dQw4w9WgXcQ'
  );

  const invalid = validateSubmissionInput({
    title: 'A',
    videoUrl: 'javascript:alert(1)',
    workDate: '2026-11-20',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.title);
  assert.ok(invalid.errors.videoUrl);
});
