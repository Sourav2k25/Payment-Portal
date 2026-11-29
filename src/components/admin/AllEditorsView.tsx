import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Banknote,
  Edit3,
  ExternalLink,
  Search,
  UserPlus,
  X,
} from 'lucide-react';
import {
  AccountStatus,
  PaymentPeriod,
  PaymentRecord,
  PaymentStatus,
  UserAccount,
  VideoSubmission,
  WORK_TYPE_LABELS,
} from '../../types/domain';
import {
  createEditorAccount,
  updateUserAccountByAdmin,
} from '../../services/firestoreService';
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
import { validateEmail } from '../../utils/validation';
import { PaymentStatusLabel, QualityStatusLabel } from '../StatusText';

interface AllEditorsViewProps {
  users: UserAccount[];
  submissions: VideoSubmission[];
  payments: PaymentRecord[];
  periods: PaymentPeriod[];
  onPayEditor: (editor: UserAccount, periodId?: string) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const AllEditorsView: React.FC<AllEditorsViewProps> = ({
  users,
  submissions,
  payments,
  periods,
  onPayEditor,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [payStatusFilter, setPayStatusFilter] = useState<'ALL' | PaymentStatus>('ALL');
  const [selectedEditorId, setSelectedEditorId] = useState<string | null>(null);

  // Create Editor Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [createError, setCreateError] = useState('');
  const [creating, setCreating] = useState(false);

  // Edit Editor Modal
  const [editingEditor, setEditingEditor] = useState<UserAccount | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editStatus, setEditStatus] = useState<AccountStatus>('active');
  const [editError, setEditError] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const editors = useMemo(() => users.filter((u) => u.role === 'editor'), [users]);

  const editorRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return editors
      .map((ed) => ({
        editor: ed,
        lifetime: calculateEditorLifetimeSummary(submissions, payments, ed.uid),
      }))
      .filter(({ editor, lifetime }) => {
        if (payStatusFilter !== 'ALL' && lifetime.paymentStatus !== payStatusFilter) {
          return false;
        }
        if (q) {
          const hay = `${editor.name} ${editor.email} ${editor.phone ?? ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
  }, [editors, submissions, payments, search, payStatusFilter]);

  const selectedEditor = editors.find((e) => e.uid === selectedEditorId) ?? null;

  const handleCreateEditor = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError('');

    if (!newName.trim()) {
      setCreateError('Please enter the editor name.');
      return;
    }
    if (!validateEmail(newEmail)) {
      setCreateError('Please enter a valid email address.');
      return;
    }
    if (newPassword.length < 6) {
      setCreateError('Password must be at least 6 characters.');
      return;
    }

    setCreating(true);
    try {
      const res = await createEditorAccount({
        name: newName,
        email: newEmail,
        password: newPassword,
        phone: newPhone,
        notes: newNotes,
      });
      setShowCreateModal(false);
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      setNewPhone('');
      setNewNotes('');
      onNotify(
        'success',
        res.verificationSent
          ? 'Editor account created and verification email sent.'
          : 'Editor account created successfully.'
      );
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: string }).code)
          : '';
      if (code === 'auth/email-already-in-use') {
        setCreateError('An account with this email already exists.');
      } else if (code === 'auth/operation-not-allowed') {
        setCreateError(
          'Email/Password sign-in is not enabled in Firebase Console. Please enable Email/Password under Authentication -> Sign-in method.'
        );
      } else {
        setCreateError(err instanceof Error ? err.message : 'Unable to create editor account.');
      }
    } finally {
      setCreating(false);
    }
  };

  const openEditModal = (ed: UserAccount) => {
    setEditingEditor(ed);
    setEditName(ed.name);
    setEditEmail(ed.email);
    setEditPhone(ed.phone ?? '');
    setEditNotes(ed.notes ?? '');
    setEditStatus(ed.status);
    setEditError('');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEditor) return;
    setEditError('');
    if (!editName.trim() || !validateEmail(editEmail)) {
      setEditError('Please provide a valid name and email address.');
      return;
    }
    setSavingEdit(true);
    try {
      await updateUserAccountByAdmin(editingEditor.uid, {
        name: editName,
        email: editEmail,
        status: editStatus,
        phone: editPhone,
        notes: editNotes,
      });
      setEditingEditor(null);
      onNotify('success', 'Editor profile updated.');
    } catch {
      setEditError('Unable to update editor details.');
    } finally {
      setSavingEdit(false);
    }
  };

  // --- Individual Editor Details View ---
  if (selectedEditor) {
    const lifetime = calculateEditorLifetimeSummary(submissions, payments, selectedEditor.uid);
    const editorSubs = submissions.filter((s) => s.editorId === selectedEditor.uid);
    const editorPayments = payments.filter((p) => p.editorId === selectedEditor.uid);

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setSelectedEditorId(null)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#111827] border border-slate-800 hover:bg-slate-800 text-sm text-slate-200 whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to All Editors</span>
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => openEditModal(selectedEditor)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-700 hover:bg-slate-800 text-sm text-slate-200 whitespace-nowrap"
            >
              <Edit3 className="w-4 h-4" />
              <span>Edit Profile</span>
            </button>
            <button
              type="button"
              onClick={() => onPayEditor(selectedEditor)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-sm font-semibold text-white whitespace-nowrap"
            >
              <Banknote className="w-4 h-4" />
              <span>Pay Now</span>
            </button>
          </div>
        </div>

        {/* Profile Header */}
        <section className="bg-[#111827] border border-slate-800 rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <h2 className="text-xl font-bold text-slate-100">
                {selectedEditor.name} — Editor Profile
              </h2>
              <p className="text-sm text-slate-400 mt-1">
                {selectedEditor.email}
                {selectedEditor.phone ? ` · ${selectedEditor.phone}` : ''}
                {' · '}
                Account:{' '}
                <span
                  className={
                    selectedEditor.status === 'active' ? 'text-emerald-400' : 'text-red-400'
                  }
                >
                  {selectedEditor.status === 'active' ? 'Active' : 'Deactivated'}
                </span>
              </p>
            </div>
            <PaymentStatusLabel status={lifetime.paymentStatus} />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            <div className="p-3.5 rounded-xl bg-[#0B1120] border border-slate-800">
              <div className="text-xs text-slate-400">Total Submissions</div>
              <div className="text-lg font-bold font-mono-num text-slate-100 mt-1">
                {formatBengaliCount(lifetime.totalSubmissions)}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#0B1120] border border-slate-800">
              <div className="text-xs text-slate-400">TGL ({formatBengaliCount(lifetime.tglCount)})</div>
              <div className="text-lg font-bold font-mono-num text-slate-100 mt-1">
                {formatTaka(lifetime.tglEarnings)}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#0B1120] border border-slate-800">
              <div className="text-xs text-slate-400">
                Long Form ({formatBengaliCount(lifetime.longFormCount)})
              </div>
              <div className="text-lg font-bold font-mono-num text-slate-100 mt-1">
                {formatTaka(lifetime.longFormEarnings)}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#0B1120] border border-slate-800">
              <div className="text-xs text-slate-400">Ads ({formatBengaliCount(lifetime.adsCount)})</div>
              <div className="text-lg font-bold font-mono-num text-slate-100 mt-1">
                {formatTaka(lifetime.adsEarnings)}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#0B1120] border border-slate-800">
              <div className="text-xs text-slate-400">Total Paid</div>
              <div className="text-lg font-bold font-mono-num text-emerald-400 mt-1">
                {formatTaka(lifetime.totalPaid)}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#0B1120] border border-slate-800">
              <div className="text-xs text-slate-400">Balance Due</div>
              <div
                className={`text-lg font-bold font-mono-num mt-1 ${
                  lifetime.remainingBalance > 0 ? 'text-red-400' : 'text-emerald-400'
                }`}
              >
                {formatTaka(lifetime.remainingBalance)}
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-blue-600/10 border border-blue-500/30 flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-medium text-slate-200">Total Lifetime Earnings</span>
            <span className="text-xl font-bold font-mono-num text-slate-100">
              {formatTaka(lifetime.totalEarnings)}
            </span>
          </div>
        </section>

        {/* Payment Periods Breakdown for this Editor */}
        <section className="bg-[#111827] border border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-800">
            <h3 className="text-base font-semibold text-slate-100">Payment Summary by Period</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#0B1120] text-xs text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4 font-medium">Payment Period</th>
                  <th className="py-3 px-4 font-medium text-right">Submissions</th>
                  <th className="py-3 px-4 font-medium text-right">Total Earnings</th>
                  <th className="py-3 px-4 font-medium text-right">Paid</th>
                  <th className="py-3 px-4 font-medium text-right">Due</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {periods.map((per) => {
                  const s = calculatePeriodSummary(
                    submissions,
                    payments,
                    per.periodId,
                    selectedEditor.uid
                  );
                  return (
                    <tr key={per.periodId} className="hover:bg-slate-800/30">
                      <td className="py-3 px-4 font-medium text-slate-100">{per.label}</td>
                      <td className="py-3 px-4 text-right font-mono-num text-slate-300">
                        {formatBengaliCount(s.totalSubmissions)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num text-slate-100">
                        {formatTaka(s.totalEarnings)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num text-emerald-400">
                        {formatTaka(s.amountPaid)}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono-num font-semibold ${
                          s.remainingBalance > 0 ? 'text-red-400' : 'text-emerald-400'
                        }`}
                      >
                        {formatTaka(s.remainingBalance)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <PaymentStatusLabel status={s.paymentStatus} />
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {s.remainingBalance > 0 ? (
                          <button
                            type="button"
                            onClick={() => onPayEditor(selectedEditor, per.periodId)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white whitespace-nowrap"
                          >
                            Pay Now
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
        </section>

        {/* All Submissions & Payment History */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="bg-[#111827] border border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-800">
              <h3 className="text-base font-semibold text-slate-100">
                All Submissions ({formatBengaliCount(editorSubs.length)})
              </h3>
            </div>
            {editorSubs.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-400">No submissions yet.</div>
            ) : (
              <div className="divide-y divide-slate-800/70 max-h-96 overflow-y-auto">
                {editorSubs.map((sub) => (
                  <div key={sub.submissionId} className="p-4 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-medium text-slate-100 text-sm truncate">{sub.title}</div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        {WORK_TYPE_LABELS[sub.workType]} · {formatBengaliDate(sub.workDate)}
                      </div>
                      <a
                        href={sub.videoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 mt-1"
                      >
                        <span>Watch Video</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                    <div className="text-right shrink-0 space-y-1">
                      <div className="text-sm font-mono-num font-semibold text-slate-100">
                        {sub.payableAmount === null ? 'Pending' : formatTaka(sub.payableAmount)}
                      </div>
                      <QualityStatusLabel status={sub.qualityStatus} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="bg-[#111827] border border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-800">
              <h3 className="text-base font-semibold text-slate-100">
                Payment Transactions ({formatBengaliCount(editorPayments.length)})
              </h3>
            </div>
            {editorPayments.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-400">No payment records yet.</div>
            ) : (
              <div className="divide-y divide-slate-800/70 max-h-96 overflow-y-auto">
                {editorPayments.map((pay) => (
                  <div key={pay.paymentId} className="p-4 flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium text-slate-100">{pay.paymentMethod}</div>
                      <div className="text-xs font-mono-num text-slate-400 mt-0.5">
                        Trx: {pay.transactionId}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {formatBengaliDate(pay.paymentDate)} · {formatBengaliDateTime(pay.createdAt)}
                      </div>
                    </div>
                    <div className="text-base font-bold font-mono-num text-emerald-400">
                      {formatTaka(pay.amountPaid)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    );
  }

  // --- All Editors Table View ---
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row gap-3 flex-1">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search editor name or email..."
              aria-label="Search editors"
              className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-[#111827] border border-slate-800 text-sm text-slate-100 placeholder-slate-500"
            />
          </div>

          <select
            value={payStatusFilter}
            onChange={(e) => setPayStatusFilter(e.target.value as 'ALL' | PaymentStatus)}
            aria-label="Filter by payment status"
            className="px-3.5 py-2.5 rounded-lg bg-[#111827] border border-slate-800 text-sm text-slate-100"
          >
            <option value="ALL">All Payment Statuses</option>
            <option value="Paid">Paid</option>
            <option value="Partially Paid">Partially Paid</option>
            <option value="Payment Due">Payment Due</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => {
            setCreateError('');
            setShowCreateModal(true);
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold whitespace-nowrap shrink-0"
        >
          <UserPlus className="w-4 h-4" />
          <span>Add New Editor</span>
        </button>
      </div>

      <div className="bg-[#111827] border border-slate-800 rounded-xl overflow-hidden">
        {editorRows.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-400">
            No editors found.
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
                  <th className="py-3 px-4 font-medium">Account</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {editorRows.map(({ editor, lifetime }) => (
                  <tr key={editor.uid} className="hover:bg-slate-800/30">
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => setSelectedEditorId(editor.uid)}
                        className="text-left group"
                      >
                        <div className="font-semibold text-blue-400 group-hover:text-blue-300">
                          {editor.name}
                        </div>
                        <div className="text-xs text-slate-400">{editor.email}</div>
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num text-slate-300">
                      {formatBengaliCount(lifetime.totalSubmissions)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num font-medium text-slate-100">
                      {formatTaka(lifetime.totalEarnings)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num text-emerald-400">
                      {formatTaka(lifetime.totalPaid)}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono-num font-semibold ${
                        lifetime.remainingBalance > 0 ? 'text-red-400' : 'text-emerald-400'
                      }`}
                    >
                      {formatTaka(lifetime.remainingBalance)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`text-xs font-medium ${
                          editor.status === 'active' ? 'text-emerald-400' : 'text-red-400'
                        }`}
                      >
                        {editor.status === 'active' ? 'Active' : 'Deactivated'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedEditorId(editor.uid)}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 whitespace-nowrap"
                        >
                          Profile
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(editor)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-xs text-slate-300 whitespace-nowrap"
                        >
                          Edit
                        </button>
                        {lifetime.remainingBalance > 0 && (
                          <button
                            type="button"
                            onClick={() => onPayEditor(editor)}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white whitespace-nowrap"
                          >
                            Pay Now
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Editor Modal */}
      {showCreateModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-editor-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
        >
          <div className="bg-[#111827] border border-slate-800 rounded-2xl w-full max-w-md p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 id="create-editor-title" className="text-lg font-bold text-slate-100">
                Create New Editor Account
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                aria-label="Close modal"
                className="p-1.5 text-slate-400 hover:text-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {createError && (
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-sm text-red-300">
                {createError}
              </div>
            )}

            <form onSubmit={handleCreateEditor} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="new-ed-name" className="block text-sm font-medium text-slate-200">
                  Editor Name <span className="text-red-400">*</span>
                </label>
                <input
                  id="new-ed-name"
                  type="text"
                  maxLength={120}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g., Tanseen"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="new-ed-email" className="block text-sm font-medium text-slate-200">
                  Email Address <span className="text-red-400">*</span>
                </label>
                <input
                  id="new-ed-email"
                  type="email"
                  maxLength={200}
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="tanseen@example.com"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="new-ed-pass" className="block text-sm font-medium text-slate-200">
                  Initial Password <span className="text-red-400">*</span>
                </label>
                <input
                  id="new-ed-pass"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="new-ed-phone" className="block text-sm font-medium text-slate-200">
                  Phone Number (Optional)
                </label>
                <input
                  id="new-ed-phone"
                  type="text"
                  maxLength={40}
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="new-ed-notes" className="block text-sm font-medium text-slate-200">
                  Notes (Optional)
                </label>
                <input
                  id="new-ed-notes"
                  type="text"
                  maxLength={500}
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-700 text-sm text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-sm font-semibold text-white whitespace-nowrap"
                >
                  {creating ? 'Creating...' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Editor Modal */}
      {editingEditor && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-editor-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
        >
          <div className="bg-[#111827] border border-slate-800 rounded-2xl w-full max-w-md p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 id="edit-editor-title" className="text-lg font-bold text-slate-100">
                Edit Editor Details
              </h3>
              <button
                type="button"
                onClick={() => setEditingEditor(null)}
                aria-label="Close modal"
                className="p-1.5 text-slate-400 hover:text-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {editError && (
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-sm text-red-300">
                {editError}
              </div>
            )}

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="ed-name" className="block text-sm font-medium text-slate-200">
                  Name
                </label>
                <input
                  id="ed-name"
                  type="text"
                  maxLength={120}
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="ed-email" className="block text-sm font-medium text-slate-200">
                  Email
                </label>
                <input
                  id="ed-email"
                  type="email"
                  maxLength={200}
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="ed-phone" className="block text-sm font-medium text-slate-200">
                  Phone Number
                </label>
                <input
                  id="ed-phone"
                  type="text"
                  maxLength={40}
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="ed-status" className="block text-sm font-medium text-slate-200">
                  Account Status
                </label>
                <select
                  id="ed-status"
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as AccountStatus)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100"
                >
                  <option value="active">Active</option>
                  <option value="inactive">Deactivated</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="ed-notes" className="block text-sm font-medium text-slate-200">
                  Notes
                </label>
                <textarea
                  id="ed-notes"
                  rows={2}
                  maxLength={500}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingEditor(null)}
                  className="px-4 py-2 rounded-lg border border-slate-700 text-sm text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-sm font-semibold text-white whitespace-nowrap"
                >
                  {savingEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
