import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDaysToDateStr,
  findPeriodForDate,
  generateBiMonthlyPeriods,
  generateBiWeeklySequencePeriods,
  getDefaultTeamPaymentSequence,
  validateCustomPeriod,
} from './periods';
import { PaymentPeriod } from '../types/domain';

function makePeriod(
  periodId: string,
  startDate: string,
  endDate: string,
  status: 'active' | 'closed' | 'upcoming' = 'closed'
): PaymentPeriod {
  return {
    periodId,
    label: `${startDate} - ${endDate}`,
    startDate,
    endDate,
    status,
    createdAt: new Date(),
    createdBy: 'admin-1',
  };
}

test('generates default bi-monthly periods (1-15 and 16-end of month)', () => {
  const feb = generateBiMonthlyPeriods(2026, 2, 'admin-1', '2026-02-10');
  assert.equal(feb.length, 2);
  assert.equal(feb[0].startDate, '2026-02-01');
  assert.equal(feb[0].endDate, '2026-02-15');
  assert.equal(feb[0].status, 'active');
  assert.equal(feb[1].startDate, '2026-02-16');
  assert.equal(feb[1].endDate, '2026-02-28');
  assert.equal(feb[1].status, 'upcoming');
});

test('generates 14-day consecutive sequence starting November 13 - 27, November 27 - December 11', () => {
  assert.equal(addDaysToDateStr('2026-11-13', 14), '2026-11-27');
  assert.equal(addDaysToDateStr('2026-11-27', 14), '2026-12-11');

  const seq = generateBiWeeklySequencePeriods('2026-11-13', 3, 'admin-1', '2026-11-29');
  assert.equal(seq.length, 3);
  assert.equal(seq[0].startDate, '2026-11-13');
  assert.equal(seq[0].endDate, '2026-11-27');
  assert.equal(seq[0].label, 'November 13 – November 27, 2026');
  assert.equal(seq[0].status, 'closed');

  assert.equal(seq[1].startDate, '2026-11-27');
  assert.equal(seq[1].endDate, '2026-12-11');
  assert.equal(seq[1].label, 'November 27 – December 11, 2026');
  assert.equal(seq[1].status, 'active');

  assert.equal(seq[2].startDate, '2026-12-11');
  assert.equal(seq[2].endDate, '2026-12-25');
  assert.equal(seq[2].status, 'upcoming');

  const defaults = getDefaultTeamPaymentSequence('admin-1', '2026-11-29');
  assert.equal(defaults.find((p) => p.status === 'active')?.startDate, '2026-11-27');
  assert.equal(defaults.find((p) => p.status === 'active')?.endDate, '2026-12-11');
});

test('assigns consecutive boundary-touching periods without double-counting or missing dates', () => {
  const periods: PaymentPeriod[] = [
    makePeriod('P1', '2026-10-17', '2026-10-30'),
    makePeriod('P2', '2026-10-30', '2026-11-13'),
    makePeriod('P3', '2026-11-13', '2026-11-27', 'active'),
    makePeriod('P4', '2026-11-27', '2026-12-11', 'upcoming'),
  ];

  assert.equal(findPeriodForDate('2026-10-20', periods)?.periodId, 'P1');
  // Boundary Oct 30 goes deterministically to P2 only
  assert.equal(findPeriodForDate('2026-10-30', periods)?.periodId, 'P2');
  // Boundary Nov 13 goes deterministically to P3 only
  assert.equal(findPeriodForDate('2026-11-13', periods)?.periodId, 'P3');
  assert.equal(findPeriodForDate('2026-11-20', periods)?.periodId, 'P3');
  // Boundary Nov 27 goes deterministically to P4 only
  assert.equal(findPeriodForDate('2026-11-27', periods)?.periodId, 'P4');
  assert.equal(findPeriodForDate('2026-12-11', periods)?.periodId, 'P4');
});

test('allows consecutive touching custom periods while rejecting interior overlaps', () => {
  const existing: PaymentPeriod[] = [
    makePeriod('P1', '2026-10-17', '2026-10-30'),
  ];

  const consecutive = validateCustomPeriod('2026-10-30', '2026-11-13', existing);
  assert.equal(consecutive.valid, true);

  const overlapping = validateCustomPeriod('2026-10-25', '2026-11-05', existing);
  assert.equal(overlapping.valid, false);
});
