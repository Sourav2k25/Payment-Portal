import React, { useState } from 'react';
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
} from 'firebase/auth';
import { KeyRound, Save, UserCheck } from 'lucide-react';
import { auth } from '../../firebase';
import { updateOwnProfile } from '../../services/firestoreService';
import { UserAccount } from '../../types/domain';
import { formatBengaliDateTime } from '../../utils/bengali';

interface ProfileViewProps {
  user: UserAccount;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({ user, onNotify }) => {
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone ?? '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPass, setChangingPass] = useState(false);
  const [passError, setPassError] = useState('');

  const hasPasswordProvider = auth.currentUser?.providerData.some(
    (p) => p.providerId === 'password'
  );

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      onNotify('error', 'Name cannot be empty.');
      return;
    }
    setSavingProfile(true);
    try {
      await updateOwnProfile(user.uid, name, phone);
      onNotify('success', 'Profile information updated successfully.');
    } catch {
      onNotify('error', 'Failed to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassError('');

    if (!auth.currentUser || !auth.currentUser.email) return;
    if (!currentPassword) {
      setPassError('Please enter your current password.');
      return;
    }
    if (newPassword.length < 6) {
      setPassError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPassError('New password and confirmation do not match.');
      return;
    }

    setChangingPass(true);
    try {
      const cred = EmailAuthProvider.credential(auth.currentUser.email, currentPassword);
      await reauthenticateWithCredential(auth.currentUser, cred);
      await updatePassword(auth.currentUser, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      onNotify('success', 'Your password has been changed successfully.');
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: string }).code)
          : '';
      if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
        setPassError('Current password is incorrect.');
      } else {
        setPassError('Unable to change password. Please sign in again and try.');
      }
    } finally {
      setChangingPass(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Account Summary */}
      <section className="bg-[#111827] border border-slate-800 rounded-2xl p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <UserCheck className="w-5 h-5 text-blue-400" />
            <h2 className="text-lg font-bold text-slate-100">Personal Profile</h2>
          </div>
          <span className="text-xs text-emerald-400 font-medium">
            {user.status === 'active' ? 'Active Account' : 'Inactive'}
          </span>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="prof-name" className="block text-sm font-medium text-slate-300">
                Full Name
              </label>
              <input
                id="prof-name"
                type="text"
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="prof-phone" className="block text-sm font-medium text-slate-300">
                Phone Number (bKash / Nagad / Contact)
              </label>
              <input
                id="prof-phone"
                type="text"
                maxLength={40}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="01XXXXXXXXX"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="p-3 rounded-lg bg-[#0B1120] border border-slate-800">
              <div className="text-xs text-slate-400">Email Address</div>
              <div className="text-slate-200 mt-0.5">{user.email}</div>
            </div>
            <div className="p-3 rounded-lg bg-[#0B1120] border border-slate-800">
              <div className="text-xs text-slate-400">Joined On</div>
              <div className="text-slate-200 mt-0.5">{formatBengaliDateTime(user.createdAt)}</div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors"
            >
              <Save className="w-4 h-4" />
              <span>{savingProfile ? 'Saving...' : 'Save Profile'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Password Change */}
      <section className="bg-[#111827] border border-slate-800 rounded-2xl p-6 space-y-5">
        <div className="flex items-center gap-3 border-b border-slate-800 pb-4">
          <KeyRound className="w-5 h-5 text-amber-400" />
          <h2 className="text-lg font-bold text-slate-100">Change Password</h2>
        </div>

        {!hasPasswordProvider ? (
          <p className="text-sm text-slate-400">
            You signed in using your Google account. Google account passwords are managed directly through your Google Account settings.
          </p>
        ) : (
          <form onSubmit={handlePasswordChange} className="space-y-4">
            {passError && (
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-sm text-red-300">
                {passError}
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="curr-pass" className="block text-sm font-medium text-slate-300">
                Current Password
              </label>
              <input
                id="curr-pass"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="new-pass" className="block text-sm font-medium text-slate-300">
                  New Password
                </label>
                <input
                  id="new-pass"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="conf-pass" className="block text-sm font-medium text-slate-300">
                  Confirm New Password
                </label>
                <input
                  id="conf-pass"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={changingPass}
                className="px-5 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-100 text-sm font-semibold transition-colors"
              >
                {changingPass ? 'Updating...' : 'Update Password'}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
};
