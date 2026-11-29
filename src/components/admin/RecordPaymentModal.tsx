import React, { useEffect, useState } from 'react';
import { Banknote, X } from 'lucide-react';
import {
  PAYMENT_METHODS,
  PaymentMethod,
  PaymentPeriod,
  PaymentRecord,
  UserAccount,
  VideoSubmission,
} from '../../types/domain';
import { createPaymentRecord } from '../../services/firestoreService';
import { formatTaka, getLocalDateStr } from '../../utils/bengali';
import { calculatePeriodSummary, validatePaymentInput } from '../../utils/payments';

interface RecordPaymentModalProps {
  isOpen: boolean;
  editor: UserAccount | null;
  initialPeriodId?: string;
  periods: PaymentPeriod[];
  submissions: VideoSubmission[];
  payments: PaymentRecord[];
  adminUid: string;
  onClose: () => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const RecordPaymentModal: React.FC<RecordPaymentModalProps> = ({
  isOpen,
  editor,
  initialPeriodId,
  periods,
  submissions,
  payments,
  adminUid,
  onClose,
  onNotify,
}) => {
  const [periodId, setPeriodId] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [paymentDate, setPaymentDate] = useState(getLocalDateStr());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('bKash');
  const [transactionId, setTransactionId] = useState('');
  const [adminNote, setAdminNote] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen && editor) {
      const defaultPeriod =
        initialPeriodId ||
        periods.find((p) => p.status === 'active')?.periodId ||
        periods[0]?.periodId ||
        '';
      setPeriodId(defaultPeriod);
      const sum = defaultPeriod
        ? calculatePeriodSummary(submissions, payments, defaultPeriod, editor.uid)
        : null;
      setAmountStr(sum && sum.remainingBalance > 0 ? String(sum.remainingBalance) : '');
      setPaymentDate(getLocalDateStr());
      setPaymentMethod('bKash');
      setTransactionId('');
      setAdminNote('');
      setError('');
    }
  }, [isOpen, editor, initialPeriodId, periods]);

  if (!isOpen || !editor) return null;

  const summary = periodId
    ? calculatePeriodSummary(submissions, payments, periodId, editor.uid)
    : null;

  const handlePeriodChange = (newPeriodId: string) => {
    setPeriodId(newPeriodId);
    const sum = calculatePeriodSummary(submissions, payments, newPeriodId, editor.uid);
    setAmountStr(sum.remainingBalance > 0 ? String(sum.remainingBalance) : '');
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!periodId || !summary) {
      setError('Please select a payment period.');
      return;
    }

    const amountPaid = Number(amountStr);
    const check = validatePaymentInput({
      amountPaid,
      remainingDue: summary.remainingBalance,
      transactionId,
      paymentMethod,
      paymentDate,
      existingPayments: payments,
      editorId: editor.uid,
      periodId,
    });

    if (!check.valid) {
      setError(check.error ?? 'Invalid payment details.');
      return;
    }

    setSaving(true);
    try {
      await createPaymentRecord({
        editorId: editor.uid,
        editorName: editor.name,
        periodId,
        amountPaid,
        paymentMethod,
        transactionId: transactionId.trim(),
        paymentDate,
        adminNote: adminNote.trim(),
        recordedBy: adminUid,
      });
      onNotify(
        'success',
        `Recorded ${formatTaka(amountPaid)} payment for ${editor.name}.`
      );
      onClose();
    } catch {
      setError('Unable to save payment record.');
      onNotify('error', 'Failed to save payment record.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="record-payment-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
    >
      <div className="bg-[#111827] border border-slate-800 rounded-2xl w-full max-w-xl max-h-[92vh] overflow-y-auto p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <Banknote className="w-5 h-5 text-emerald-400" />
            <h2 id="record-payment-title" className="text-lg font-bold text-slate-100">
              Record Payment
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-slate-400 hover:text-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <div className="text-xs text-slate-400">Editor Name</div>
              <div className="px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-800 text-sm font-medium text-slate-100">
                {editor.name}
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="pay-period" className="block text-xs text-slate-400">
                Payment Period
              </label>
              <select
                id="pay-period"
                value={periodId}
                onChange={(e) => handlePeriodChange(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100"
              >
                {periods.map((p) => (
                  <option key={p.periodId} value={p.periodId}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Financial breakdown for chosen period */}
          {summary && (
            <div className="grid grid-cols-3 gap-3 p-4 rounded-xl bg-[#0B1120] border border-slate-800 text-sm">
              <div>
                <div className="text-xs text-slate-400">Total Payable</div>
                <div className="font-bold font-mono-num text-slate-100 mt-0.5">
                  {formatTaka(summary.totalEarnings)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Previously Paid</div>
                <div className="font-bold font-mono-num text-emerald-400 mt-0.5">
                  {formatTaka(summary.amountPaid)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Remaining Due</div>
                <div className="font-bold font-mono-num text-red-400 mt-0.5">
                  {formatTaka(summary.remainingBalance)}
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-sm text-red-300">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="pay-amount" className="text-sm font-medium text-slate-200">
                  Amount Paying Now (TK) <span className="text-red-400">*</span>
                </label>
                {summary && summary.remainingBalance > 0 && (
                  <button
                    type="button"
                    onClick={() => setAmountStr(String(summary.remainingBalance))}
                    className="text-xs text-blue-400 hover:text-blue-300 whitespace-nowrap"
                  >
                    Pay Full Due
                  </button>
                )}
              </div>
              <input
                id="pay-amount"
                type="number"
                min={1}
                step={1}
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                placeholder="e.g., 20000"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-sm font-mono-num text-slate-100"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="pay-date" className="block text-sm font-medium text-slate-200">
                Payment Date <span className="text-red-400">*</span>
              </label>
              <input
                id="pay-date"
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="pay-method" className="block text-sm font-medium text-slate-200">
                Payment Method <span className="text-red-400">*</span>
              </label>
              <select
                id="pay-method"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="pay-trx" className="block text-sm font-medium text-slate-200">
                Transaction ID / Reference <span className="text-red-400">*</span>
              </label>
              <input
                id="pay-trx"
                type="text"
                maxLength={120}
                value={transactionId}
                onChange={(e) => setTransactionId(e.target.value)}
                placeholder="e.g., BKS9283741"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-sm font-mono-num text-slate-100"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pay-note" className="block text-sm font-medium text-slate-200">
              Admin Note (Optional)
            </label>
            <textarea
              id="pay-note"
              rows={2}
              maxLength={500}
              value={adminNote}
              onChange={(e) => setAdminNote(e.target.value)}
              placeholder="Add any payment reference notes..."
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-lg border border-slate-700 text-sm text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !summary || summary.remainingBalance <= 0}
              className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors whitespace-nowrap"
            >
              {saving ? 'Saving...' : 'Confirm Payment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
