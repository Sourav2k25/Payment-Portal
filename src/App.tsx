import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, User as FirebaseUser } from 'firebase/auth';
import {
  CalendarRange,
  FileCheck2,
  History,
  LayoutDashboard,
  PlusCircle,
  Settings,
  Sliders,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { auth, BOOTSTRAPPED_ADMIN_EMAIL } from './firebase';
import {
  ensureBootstrappedAdminSetup,
  fetchUserProfile,
  subscribeAllUsers,
  subscribePaymentPeriods,
  subscribePayments,
  subscribeSettings,
  subscribeSubmissions,
} from './services/firestoreService';
import {
  DEFAULT_LONG_FORM_RATE,
  DEFAULT_TGL_RATE,
  GlobalSettings,
  PaymentPeriod,
  PaymentRecord,
  UserAccount,
  VideoSubmission,
} from './types/domain';
import { getLocalDateStr } from './utils/bengali';
import { getCurrentActivePeriod } from './utils/periods';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginView } from './components/LoginView';
import { NavItem, SidebarLayout } from './components/SidebarLayout';
import { ToastContainer, ToastMessage } from './components/Toast';
import { EditorOverview } from './components/editor/EditorOverview';
import { SubmitVideoView } from './components/editor/SubmitVideoView';
import { MySubmissionsView } from './components/editor/MySubmissionsView';
import { EditorPaymentInfoView } from './components/editor/EditorPaymentInfoView';
import { PaymentHistoryView } from './components/editor/PaymentHistoryView';
import { ProfileView } from './components/editor/ProfileView';
import { AdminOverview } from './components/admin/AdminOverview';
import { AllEditorsView } from './components/admin/AllEditorsView';
import { SubmissionManagementView } from './components/admin/SubmissionManagementView';
import { PaymentManagementView } from './components/admin/PaymentManagementView';
import { PaymentPeriodsView } from './components/admin/PaymentPeriodsView';
import { AdminPaymentHistoryView } from './components/admin/AdminPaymentHistoryView';
import { RateSettingsView } from './components/admin/RateSettingsView';
import { AdminSettingsView } from './components/admin/AdminSettingsView';
import { RecordPaymentModal } from './components/admin/RecordPaymentModal';

type AuthGateState =
  | 'loading'
  | 'unauthenticated'
  | 'needs_verification'
  | 'unauthorized'
  | 'inactive'
  | 'ready';

function AppContent() {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authGate, setAuthGate] = useState<AuthGateState>('loading');
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);

  const [settings, setSettings] = useState<GlobalSettings>({
    tglRate: DEFAULT_TGL_RATE,
    longFormRate: DEFAULT_LONG_FORM_RATE,
    defaultPeriodMode: 'custom',
    currency: 'BDT',
    updatedAt: null,
    updatedBy: '',
  });
  const [periods, setPeriods] = useState<PaymentPeriod[]>([]);
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [submissions, setSubmissions] = useState<VideoSubmission[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);

  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Payment modal state for Admin
  const [payModalEditor, setPayModalEditor] = useState<UserAccount | null>(null);
  const [payModalPeriodId, setPayModalPeriodId] = useState<string | undefined>(undefined);

  const notify = (type: 'success' | 'error', text: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  };

  const resolveSignedInUser = async (fbUser: FirebaseUser) => {
    if (!fbUser.emailVerified) {
      setAuthGate('needs_verification');
      setCurrentUser(null);
      return;
    }

    const emailLower = (fbUser.email ?? '').toLowerCase();
    if (emailLower === BOOTSTRAPPED_ADMIN_EMAIL) {
      const adminProfile = await ensureBootstrappedAdminSetup(
        fbUser.uid,
        fbUser.email ?? BOOTSTRAPPED_ADMIN_EMAIL,
        fbUser.displayName
      );
      setCurrentUser(adminProfile);
      setAuthGate('ready');
      return;
    }

    const profile = await fetchUserProfile(fbUser.uid);
    if (!profile) {
      setCurrentUser(null);
      setAuthGate('unauthorized');
      return;
    }
    if (profile.status === 'inactive') {
      setCurrentUser(null);
      setAuthGate('inactive');
      return;
    }
    setCurrentUser(profile);
    setAuthGate('ready');
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (!fbUser) {
        setCurrentUser(null);
        setAuthGate('unauthenticated');
        setUsers([]);
        setSubmissions([]);
        setPayments([]);
        setPeriods([]);
        return;
      }
      setAuthGate('loading');
      try {
        await resolveSignedInUser(fbUser);
      } catch {
        setAuthGate('unauthorized');
      }
    });
    return () => unsub();
  }, []);

  // Attach Firestore listeners ONLY after auth is ready
  useEffect(() => {
    if (authGate !== 'ready' || !currentUser) return;

    const unsubs = [
      subscribeSettings(setSettings),
      subscribePaymentPeriods(setPeriods),
      subscribeSubmissions(currentUser.role, currentUser.uid, setSubmissions),
      subscribePayments(currentUser.role, currentUser.uid, setPayments),
    ];

    if (currentUser.role === 'admin') {
      unsubs.push(subscribeAllUsers(setUsers));
    }

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [authGate, currentUser?.uid, currentUser?.role]);

  const handleRefreshVerification = async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    await resolveSignedInUser(auth.currentUser);
  };

  const handleLogout = async () => {
    await signOut(auth);
    setActiveTab('dashboard');
  };

  const activePeriod = useMemo(
    () => getCurrentActivePeriod(periods, getLocalDateStr()),
    [periods]
  );

  const pendingAdsCount = useMemo(
    () =>
      submissions.filter(
        (s) => s.workType === 'Ads' && s.paymentEligible && s.payableAmount === null
      ).length,
    [submissions]
  );

  if (authGate === 'loading') {
    return (
      <div className="min-h-screen bg-[#0B1120] flex flex-col items-center justify-center gap-3 text-slate-300">
        <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-sm">Loading...</p>
      </div>
    );
  }

  if (
    authGate === 'unauthenticated' ||
    authGate === 'needs_verification' ||
    authGate === 'unauthorized' ||
    authGate === 'inactive' ||
    !currentUser
  ) {
    return (
      <LoginView
        authState={authGate === 'ready' ? 'unauthenticated' : authGate}
        firebaseUser={firebaseUser}
        onRefreshVerification={handleRefreshVerification}
      />
    );
  }

  const editorNavItems: NavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'submit', label: 'Submit Work', icon: PlusCircle },
    { id: 'my-work', label: 'My Work', icon: FileCheck2 },
    { id: 'payment-info', label: 'Payment Info', icon: Wallet },
    { id: 'history', label: 'Payment History', icon: History },
    { id: 'profile', label: 'Profile', icon: UserCheck },
  ];

  const adminNavItems: NavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'editors', label: 'All Editors', icon: Users },
    {
      id: 'submissions',
      label: 'Submission Management',
      icon: FileCheck2,
      badgeCount: pendingAdsCount,
    },
    { id: 'payments', label: 'Payment Management', icon: Wallet },
    { id: 'periods', label: 'Payment Periods', icon: CalendarRange },
    { id: 'history', label: 'Payment History', icon: History },
    { id: 'rates', label: 'Rate Settings', icon: Sliders },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const openPayModal = (editor: UserAccount, periodId?: string) => {
    setPayModalEditor(editor);
    setPayModalPeriodId(periodId);
  };

  return (
    <>
      <SidebarLayout
        user={currentUser}
        navItems={currentUser.role === 'admin' ? adminNavItems : editorNavItems}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onLogout={handleLogout}
        activePeriod={activePeriod}
      >
        {currentUser.role === 'editor' ? (
          <>
            {activeTab === 'dashboard' && (
              <EditorOverview
                user={currentUser}
                submissions={submissions}
                payments={payments}
                activePeriod={activePeriod}
                onNavigate={setActiveTab}
              />
            )}
            {activeTab === 'submit' && (
              <SubmitVideoView
                user={currentUser}
                settings={settings}
                periods={periods}
                existingSubmissions={submissions}
                onNotify={notify}
                onSuccessNavigate={() => setActiveTab('my-work')}
              />
            )}
            {activeTab === 'my-work' && (
              <MySubmissionsView
                submissions={submissions}
                periods={periods}
                onNotify={notify}
              />
            )}
            {activeTab === 'payment-info' && (
              <EditorPaymentInfoView
                user={currentUser}
                periods={periods}
                activePeriod={activePeriod}
                submissions={submissions}
                payments={payments}
                settings={settings}
              />
            )}
            {activeTab === 'history' && (
              <PaymentHistoryView
                user={currentUser}
                periods={periods}
                submissions={submissions}
                payments={payments}
              />
            )}
            {activeTab === 'profile' && (
              <ProfileView user={currentUser} onNotify={notify} />
            )}
          </>
        ) : (
          <>
            {activeTab === 'dashboard' && (
              <AdminOverview
                users={users}
                submissions={submissions}
                payments={payments}
                activePeriod={activePeriod}
                onNavigate={setActiveTab}
                onPayEditor={openPayModal}
              />
            )}
            {activeTab === 'editors' && (
              <AllEditorsView
                users={users}
                submissions={submissions}
                payments={payments}
                periods={periods}
                onPayEditor={openPayModal}
                onNotify={notify}
              />
            )}
            {activeTab === 'submissions' && (
              <SubmissionManagementView
                submissions={submissions}
                users={users}
                periods={periods}
                onNotify={notify}
              />
            )}
            {activeTab === 'payments' && (
              <PaymentManagementView
                users={users}
                submissions={submissions}
                payments={payments}
                periods={periods}
                activePeriod={activePeriod}
                onPayEditor={openPayModal}
              />
            )}
            {activeTab === 'periods' && (
              <PaymentPeriodsView
                periods={periods}
                submissions={submissions}
                payments={payments}
                adminUid={currentUser.uid}
                onNotify={notify}
              />
            )}
            {activeTab === 'history' && (
              <AdminPaymentHistoryView
                periods={periods}
                users={users}
                submissions={submissions}
                payments={payments}
                onPayEditor={openPayModal}
              />
            )}
            {activeTab === 'rates' && (
              <RateSettingsView
                settings={settings}
                adminUid={currentUser.uid}
                onNotify={notify}
              />
            )}
            {activeTab === 'settings' && (
              <AdminSettingsView user={currentUser} onNotify={notify} />
            )}
          </>
        )}
      </SidebarLayout>

      {currentUser.role === 'admin' && (
        <RecordPaymentModal
          isOpen={Boolean(payModalEditor)}
          editor={payModalEditor}
          initialPeriodId={payModalPeriodId}
          periods={periods}
          submissions={submissions}
          payments={payments}
          adminUid={currentUser.uid}
          onClose={() => setPayModalEditor(null)}
          onNotify={notify}
        />
      )}

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
