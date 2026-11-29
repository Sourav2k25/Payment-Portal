import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { UserAccount } from '../../types/domain';
import { ProfileView } from '../editor/ProfileView';

interface AdminSettingsViewProps {
  user: UserAccount;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const AdminSettingsView: React.FC<AdminSettingsViewProps> = ({ user, onNotify }) => {
  return (
    <div className="space-y-6">
      <ProfileView user={user} onNotify={onNotify} />

      <section className="max-w-3xl mx-auto bg-[#111827] border border-slate-800 rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-3 border-b border-slate-800 pb-3">
          <ShieldCheck className="w-5 h-5 text-emerald-400" />
          <h3 className="text-base font-bold text-slate-100">
            System &amp; Authentication Security Info
          </h3>
        </div>
        <div className="space-y-2.5 text-sm text-slate-300 leading-relaxed">
          <p>
            • Currency &amp; Format: All earnings, rates, balances, and payout records are denominated strictly in Bangladeshi Taka (<span className="font-mono-num text-emerald-400">TK</span>).
          </p>
          <p>
            • Role Control: Unauthorized users cannot self-register as Admin or Editor. Only the Admin can provision and manage Editor accounts from the &quot;All Editors&quot; page.
          </p>
          <p>
            • Email/Password Sign-In: To allow editors to sign in with email and password, ensure Email/Password authentication is enabled in Firebase Console under Authentication → Sign-in method.
          </p>
        </div>
      </section>
    </div>
  );
};
