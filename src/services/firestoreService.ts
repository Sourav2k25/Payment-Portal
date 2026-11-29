import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signOut as firebaseSignOut,
  updateProfile,
} from 'firebase/auth';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  getSecondaryAuth,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import {
  DEFAULT_LONG_FORM_RATE,
  DEFAULT_TGL_RATE,
  GlobalSettings,
  PaymentMethod,
  PaymentPeriod,
  PaymentRecord,
  PeriodMode,
  PeriodStatus,
  QualityStatus,
  UserAccount,
  VideoSubmission,
  WorkType,
} from '../types/domain';
import { formatPeriodRangeLabel, getLocalDateStr } from '../utils/bengali';
import {
  generateBiMonthlyPeriods,
  generateBiWeeklySequencePeriods,
  getDefaultTeamPaymentSequence,
  validateCustomPeriod,
} from '../utils/periods';
import {
  generateUniqueId,
  generateUniqueSubmissionId,
  normalizeVideoUrl,
  SCHEMA_LIMITS,
} from '../utils/validation';

function toDate(val: unknown): Date | null {
  if (!val) return null;
  if (val instanceof Timestamp) return val.toDate();
  if (val instanceof Date) return val;
  return null;
}

function normalizeQualityStatus(raw: unknown): QualityStatus {
  const s = String(raw ?? '');
  switch (s) {
    case 'Submitted':
    case 'জমা হয়েছে':
      return 'Submitted';
    case 'In Review':
    case 'পর্যালোচনায়':
      return 'In Review';
    case 'Revision Required':
    case 'রিভিশন প্রয়োজন':
      return 'Revision Required';
    case 'Approved':
    case 'অনুমোদিত':
      return 'Approved';
    case 'Rejected':
    case 'বাতিল':
      return 'Rejected';
    default:
      return 'Submitted';
  }
}

function normalizePaymentMethod(raw: unknown): PaymentMethod {
  const s = String(raw ?? '');
  switch (s) {
    case 'bKash':
    case 'বিকাশ':
      return 'bKash';
    case 'Nagad':
    case 'নগদ':
      return 'Nagad';
    case 'Rocket':
    case 'রকেট':
      return 'Rocket';
    case 'Bank Transfer':
    case 'ব্যাংক ট্রান্সফার':
      return 'Bank Transfer';
    case 'Cash':
    case 'ক্যাশ':
      return 'Cash';
    case 'Other':
    case 'অন্যান্য':
      return 'Other';
    default:
      return 'bKash';
  }
}

export function mapUserDoc(data: Record<string, unknown>): UserAccount {
  return {
    uid: String(data.uid ?? ''),
    name: String(data.name ?? ''),
    email: String(data.email ?? ''),
    role: data.role === 'admin' ? 'admin' : 'editor',
    status: data.status === 'inactive' ? 'inactive' : 'active',
    phone: typeof data.phone === 'string' ? data.phone : '',
    notes: typeof data.notes === 'string' ? data.notes : '',
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

export function mapSettingsDoc(data: Record<string, unknown>): GlobalSettings {
  return {
    tglRate: typeof data.tglRate === 'number' ? data.tglRate : DEFAULT_TGL_RATE,
    longFormRate: typeof data.longFormRate === 'number' ? data.longFormRate : DEFAULT_LONG_FORM_RATE,
    defaultPeriodMode: data.defaultPeriodMode === 'custom' ? 'custom' : 'bi-monthly',
    currency: 'BDT',
    updatedAt: toDate(data.updatedAt),
    updatedBy: String(data.updatedBy ?? ''),
  };
}

export function mapPeriodDoc(data: Record<string, unknown>): PaymentPeriod {
  const startDate = String(data.startDate ?? '');
  const endDate = String(data.endDate ?? '');
  const rawLabel = String(data.label ?? '');
  // If an existing doc label contains non-ASCII Bengali chars, format cleanly in English
  const label = /[^\x20-\x7E\u2013]/.test(rawLabel) && startDate && endDate
    ? formatPeriodRangeLabel(startDate, endDate)
    : rawLabel;

  return {
    periodId: String(data.periodId ?? ''),
    label,
    startDate,
    endDate,
    status: (data.status as PeriodStatus) ?? 'upcoming',
    createdAt: toDate(data.createdAt),
    createdBy: String(data.createdBy ?? ''),
  };
}

export function mapSubmissionDoc(data: Record<string, unknown>): VideoSubmission {
  return {
    submissionId: String(data.submissionId ?? ''),
    editorId: String(data.editorId ?? ''),
    editorName: String(data.editorName ?? ''),
    title: String(data.title ?? ''),
    videoUrl: String(data.videoUrl ?? ''),
    normalizedUrl: String(data.normalizedUrl ?? ''),
    workType: (data.workType as WorkType) ?? 'TGL',
    workDate: String(data.workDate ?? ''),
    submittedDateStr: String(data.submittedDateStr ?? ''),
    submittedAt: toDate(data.submittedAt),
    paymentPeriodId: String(data.paymentPeriodId ?? ''),
    payableAmount: typeof data.payableAmount === 'number' ? data.payableAmount : null,
    paymentEligible: typeof data.paymentEligible === 'boolean' ? data.paymentEligible : true,
    exclusionReason: typeof data.exclusionReason === 'string' ? data.exclusionReason : null,
    qualityStatus: normalizeQualityStatus(data.qualityStatus),
    adminNote: typeof data.adminNote === 'string' ? data.adminNote : '',
    correctionRequested: Boolean(data.correctionRequested),
    correctionNote: typeof data.correctionNote === 'string' ? data.correctionNote : '',
    revisionCount: typeof data.revisionCount === 'number' ? data.revisionCount : 0,
    updatedAt: toDate(data.updatedAt),
  };
}

export function mapPaymentDoc(data: Record<string, unknown>): PaymentRecord {
  return {
    paymentId: String(data.paymentId ?? ''),
    editorId: String(data.editorId ?? ''),
    editorName: String(data.editorName ?? ''),
    periodId: String(data.periodId ?? ''),
    amountPaid: typeof data.amountPaid === 'number' ? data.amountPaid : 0,
    paymentMethod: normalizePaymentMethod(data.paymentMethod),
    transactionId: String(data.transactionId ?? ''),
    paymentDate: String(data.paymentDate ?? ''),
    adminNote: typeof data.adminNote === 'string' ? data.adminNote : '',
    recordedBy: String(data.recordedBy ?? ''),
    createdAt: toDate(data.createdAt),
  };
}

export async function ensureBootstrappedAdminSetup(
  uid: string,
  email: string,
  displayName: string | null
): Promise<UserAccount> {
  const userRef = doc(db, 'users', uid);
  const adminRef = doc(db, 'admins', uid);
  const settingsRef = doc(db, 'settings', 'global');

  try {
    const [userSnap, adminSnap, settingsSnap] = await Promise.all([
      getDoc(userRef),
      getDoc(adminRef),
      getDoc(settingsRef),
    ]);

    if (!adminSnap.exists() && email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL) {
      await setDoc(adminRef, {
        uid,
        email,
        createdAt: serverTimestamp(),
      });
    }

    if (!userSnap.exists() && email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL) {
      await setDoc(userRef, {
        uid,
        name: (displayName?.trim() || 'Admin').slice(0, SCHEMA_LIMITS.NAME_MAX),
        email,
        role: 'admin',
        status: 'active',
        phone: '',
        notes: 'System Admin',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    if (!settingsSnap.exists()) {
      await setDoc(settingsRef, {
        tglRate: DEFAULT_TGL_RATE,
        longFormRate: DEFAULT_LONG_FORM_RATE,
        defaultPeriodMode: 'custom',
        currency: 'BDT',
        updatedAt: serverTimestamp(),
        updatedBy: uid,
      });
    }

    const now = new Date();
    const todayStr = getLocalDateStr(now);
    const existingSnap = await getDocs(collection(db, 'paymentPeriods'));
    let currentPeriods = existingSnap.docs.map((d) =>
      mapPeriodDoc(d.data() as Record<string, unknown>)
    );

    // Migrate legacy auto-generated Nov 1-15 / Nov 16-30 bi-monthly periods in place
    // to the requested Nov 13 - Nov 27 and Nov 27 - Dec 11 consecutive sequence.
    const legacyP1 = currentPeriods.find(
      (p) => p.periodId === 'PER-2026-11-P1' && p.startDate === '2026-11-01' && p.endDate === '2026-11-15'
    );
    const legacyP2 = currentPeriods.find(
      (p) => p.periodId === 'PER-2026-11-P2' && p.startDate === '2026-11-16' && p.endDate === '2026-11-30'
    );
    if (legacyP1 || legacyP2) {
      const migrateBatch = writeBatch(db);
      if (legacyP1) {
        const s1: PeriodStatus =
          todayStr >= '2026-11-27'
            ? 'closed'
            : todayStr >= '2026-11-13'
              ? 'active'
              : 'upcoming';
        migrateBatch.update(doc(db, 'paymentPeriods', legacyP1.periodId), {
          label: formatPeriodRangeLabel('2026-11-13', '2026-11-27'),
          startDate: '2026-11-13',
          endDate: '2026-11-27',
          status: s1,
        });
      }
      if (legacyP2) {
        const s2: PeriodStatus =
          todayStr >= '2026-12-11'
            ? 'closed'
            : todayStr >= '2026-11-27'
              ? 'active'
              : 'upcoming';
        migrateBatch.update(doc(db, 'paymentPeriods', legacyP2.periodId), {
          label: formatPeriodRangeLabel('2026-11-27', '2026-12-11'),
          startDate: '2026-11-27',
          endDate: '2026-12-11',
          status: s2,
        });
      }
      await migrateBatch.commit();
      const refreshedSnap = await getDocs(collection(db, 'paymentPeriods'));
      currentPeriods = refreshedSnap.docs.map((d) =>
        mapPeriodDoc(d.data() as Record<string, unknown>)
      );
    }

    const defaultSequence = getDefaultTeamPaymentSequence(uid, todayStr);
    const hasActiveAlready = currentPeriods.some((p) => p.status === 'active');

    for (const period of defaultSequence) {
      const check = validateCustomPeriod(period.startDate, period.endDate, currentPeriods);
      if (!check.valid) continue;
      const statusToWrite: PeriodStatus =
        hasActiveAlready && period.status === 'active' ? 'upcoming' : period.status;
      await setDoc(doc(db, 'paymentPeriods', period.periodId), {
        ...period,
        status: statusToWrite,
        createdAt: serverTimestamp(),
      });
      currentPeriods.push({
        ...period,
        status: statusToWrite,
        createdAt: null,
      });
    }

    const finalSnap = await getDoc(userRef);
    if (finalSnap.exists()) {
      return mapUserDoc(finalSnap.data() as Record<string, unknown>);
    }
    throw new Error('Could not load Admin profile.');
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
  }
}

export async function fetchUserProfile(uid: string): Promise<UserAccount | null> {
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return mapUserDoc(snap.data() as Record<string, unknown>);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${uid}`);
  }
}

export function subscribeSettings(onData: (s: GlobalSettings) => void): Unsubscribe {
  return onSnapshot(
    doc(db, 'settings', 'global'),
    (snap) => {
      if (snap.exists()) {
        onData(mapSettingsDoc(snap.data() as Record<string, unknown>));
      } else {
        onData({
          tglRate: DEFAULT_TGL_RATE,
          longFormRate: DEFAULT_LONG_FORM_RATE,
          defaultPeriodMode: 'custom',
          currency: 'BDT',
          updatedAt: null,
          updatedBy: '',
        });
      }
    },
    (err) => handleFirestoreError(err, OperationType.GET, 'settings/global')
  );
}

export function subscribePaymentPeriods(onData: (periods: PaymentPeriod[]) => void): Unsubscribe {
  return onSnapshot(
    collection(db, 'paymentPeriods'),
    (snap) => {
      const items = snap.docs
        .map((d) => mapPeriodDoc(d.data() as Record<string, unknown>))
        .sort((a, b) => b.startDate.localeCompare(a.startDate));
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'paymentPeriods')
  );
}

export function subscribeAllUsers(onData: (users: UserAccount[]) => void): Unsubscribe {
  return onSnapshot(
    collection(db, 'users'),
    (snap) => {
      const list = snap.docs
        .map((d) => mapUserDoc(d.data() as Record<string, unknown>))
        .sort((a, b) => a.name.localeCompare(b.name, 'en'));
      onData(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'users')
  );
}

export function subscribeSubmissions(
  role: 'admin' | 'editor',
  uid: string,
  onData: (subs: VideoSubmission[]) => void
): Unsubscribe {
  const ref =
    role === 'admin'
      ? collection(db, 'submissions')
      : query(collection(db, 'submissions'), where('editorId', '==', uid));

  return onSnapshot(
    ref,
    (snap) => {
      const list = snap.docs
        .map((d) => mapSubmissionDoc(d.data() as Record<string, unknown>))
        .sort((a, b) => {
          const ta = a.submittedAt?.getTime() ?? 0;
          const tb = b.submittedAt?.getTime() ?? 0;
          return tb - ta;
        });
      onData(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'submissions')
  );
}

export function subscribePayments(
  role: 'admin' | 'editor',
  uid: string,
  onData: (payments: PaymentRecord[]) => void
): Unsubscribe {
  const ref =
    role === 'admin'
      ? collection(db, 'payments')
      : query(collection(db, 'payments'), where('editorId', '==', uid));

  return onSnapshot(
    ref,
    (snap) => {
      const list = snap.docs
        .map((d) => mapPaymentDoc(d.data() as Record<string, unknown>))
        .sort((a, b) => {
          const ta = a.createdAt?.getTime() ?? 0;
          const tb = b.createdAt?.getTime() ?? 0;
          return tb - ta;
        });
      onData(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'payments')
  );
}

export async function createEditorAccount(input: {
  name: string;
  email: string;
  password: string;
  phone?: string;
  notes?: string;
}): Promise<{ uid: string; verificationSent: boolean }> {
  const secondaryAuth = getSecondaryAuth();
  const cleanEmail = input.email.trim().toLowerCase();
  const cleanName = input.name.trim().slice(0, SCHEMA_LIMITS.NAME_MAX);

  const cred = await createUserWithEmailAndPassword(secondaryAuth, cleanEmail, input.password);
  await updateProfile(cred.user, { displayName: cleanName });

  let verificationSent = false;
  try {
    await sendEmailVerification(cred.user);
    verificationSent = true;
  } catch {
    verificationSent = false;
  }

  const newUid = cred.user.uid;
  await firebaseSignOut(secondaryAuth);

  try {
    await setDoc(doc(db, 'users', newUid), {
      uid: newUid,
      name: cleanName,
      email: cleanEmail,
      role: 'editor',
      status: 'active',
      phone: (input.phone ?? '').trim().slice(0, SCHEMA_LIMITS.PHONE_MAX),
      notes: (input.notes ?? '').trim().slice(0, SCHEMA_LIMITS.NOTE_MAX),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `users/${newUid}`);
  }

  return { uid: newUid, verificationSent };
}

export async function updateUserAccountByAdmin(
  uid: string,
  updates: {
    name: string;
    email: string;
    status: 'active' | 'inactive';
    phone?: string;
    notes?: string;
  }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      name: updates.name.trim().slice(0, SCHEMA_LIMITS.NAME_MAX),
      email: updates.email.trim().toLowerCase().slice(0, SCHEMA_LIMITS.EMAIL_MAX),
      status: updates.status,
      phone: (updates.phone ?? '').trim().slice(0, SCHEMA_LIMITS.PHONE_MAX),
      notes: (updates.notes ?? '').trim().slice(0, SCHEMA_LIMITS.NOTE_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function updateOwnProfile(uid: string, name: string, phone: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      name: name.trim().slice(0, SCHEMA_LIMITS.NAME_MAX),
      phone: phone.trim().slice(0, SCHEMA_LIMITS.PHONE_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function createVideoSubmission(input: {
  editorId: string;
  editorName: string;
  title: string;
  videoUrl: string;
  workType: WorkType;
  workDate: string;
  paymentPeriodId: string;
  payableAmount: number | null;
}): Promise<string> {
  const submissionId = generateUniqueSubmissionId();
  const submittedDateStr = getLocalDateStr();
  const normalizedUrl = normalizeVideoUrl(input.videoUrl);

  try {
    await setDoc(doc(db, 'submissions', submissionId), {
      submissionId,
      editorId: input.editorId,
      editorName: input.editorName.trim().slice(0, SCHEMA_LIMITS.NAME_MAX),
      title: input.title.trim().slice(0, SCHEMA_LIMITS.TITLE_MAX),
      videoUrl: input.videoUrl.trim().slice(0, SCHEMA_LIMITS.URL_MAX),
      normalizedUrl: normalizedUrl.slice(0, SCHEMA_LIMITS.URL_MAX),
      workType: input.workType,
      workDate: input.workDate,
      submittedDateStr,
      submittedAt: serverTimestamp(),
      paymentPeriodId: input.paymentPeriodId,
      payableAmount: input.payableAmount,
      paymentEligible: true,
      exclusionReason: null,
      qualityStatus: 'Submitted',
      adminNote: '',
      correctionRequested: false,
      correctionNote: '',
      revisionCount: 0,
      updatedAt: serverTimestamp(),
    });
    return submissionId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `submissions/${submissionId}`);
  }
}

export async function requestSubmissionCorrection(
  submissionId: string,
  updates: {
    title: string;
    videoUrl: string;
    correctionNote: string;
    currentRevisionCount: number;
  }
): Promise<void> {
  const normalizedUrl = normalizeVideoUrl(updates.videoUrl);
  try {
    await updateDoc(doc(db, 'submissions', submissionId), {
      title: updates.title.trim().slice(0, SCHEMA_LIMITS.TITLE_MAX),
      videoUrl: updates.videoUrl.trim().slice(0, SCHEMA_LIMITS.URL_MAX),
      normalizedUrl: normalizedUrl.slice(0, SCHEMA_LIMITS.URL_MAX),
      correctionRequested: true,
      correctionNote: updates.correctionNote.trim().slice(0, SCHEMA_LIMITS.NOTE_MAX),
      revisionCount: updates.currentRevisionCount + 1,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `submissions/${submissionId}`);
  }
}

export async function updateSubmissionByAdmin(
  submissionId: string,
  updates: {
    payableAmount: number | null;
    paymentEligible: boolean;
    exclusionReason: string | null;
    qualityStatus: QualityStatus;
    adminNote: string;
    correctionRequested: boolean;
    paymentPeriodId: string;
  }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'submissions', submissionId), {
      payableAmount: updates.payableAmount,
      paymentEligible: updates.paymentEligible,
      exclusionReason: updates.paymentEligible
        ? null
        : (updates.exclusionReason ?? '').trim().slice(0, SCHEMA_LIMITS.EXCLUSION_MAX),
      qualityStatus: updates.qualityStatus,
      adminNote: updates.adminNote.trim().slice(0, SCHEMA_LIMITS.NOTE_MAX),
      correctionRequested: updates.correctionRequested,
      paymentPeriodId: updates.paymentPeriodId,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `submissions/${submissionId}`);
  }
}

export async function createPaymentRecord(input: {
  editorId: string;
  editorName: string;
  periodId: string;
  amountPaid: number;
  paymentMethod: PaymentMethod;
  transactionId: string;
  paymentDate: string;
  adminNote: string;
  recordedBy: string;
}): Promise<string> {
  const paymentId = generateUniqueId('PAY');
  try {
    await setDoc(doc(db, 'payments', paymentId), {
      paymentId,
      editorId: input.editorId,
      editorName: input.editorName.trim().slice(0, SCHEMA_LIMITS.NAME_MAX),
      periodId: input.periodId,
      amountPaid: Math.round(input.amountPaid),
      paymentMethod: input.paymentMethod,
      transactionId: input.transactionId.trim().slice(0, SCHEMA_LIMITS.TRX_MAX),
      paymentDate: input.paymentDate,
      adminNote: input.adminNote.trim().slice(0, SCHEMA_LIMITS.NOTE_MAX),
      recordedBy: input.recordedBy,
      createdAt: serverTimestamp(),
    });
    return paymentId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `payments/${paymentId}`);
  }
}

export async function createPaymentPeriod(input: {
  startDate: string;
  endDate: string;
  label?: string;
  status: PeriodStatus;
  createdBy: string;
  existingPeriods: PaymentPeriod[];
}): Promise<string> {
  const periodId = generateUniqueId('PER');
  const finalLabel =
    input.label?.trim() || formatPeriodRangeLabel(input.startDate, input.endDate);

  try {
    const batch = writeBatch(db);
    if (input.status === 'active') {
      for (const p of input.existingPeriods) {
        if (p.status === 'active') {
          batch.update(doc(db, 'paymentPeriods', p.periodId), { status: 'closed' });
        }
      }
    }
    batch.set(doc(db, 'paymentPeriods', periodId), {
      periodId,
      label: finalLabel.slice(0, SCHEMA_LIMITS.NAME_MAX),
      startDate: input.startDate,
      endDate: input.endDate,
      status: input.status,
      createdAt: serverTimestamp(),
      createdBy: input.createdBy,
    });
    await batch.commit();
    return periodId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `paymentPeriods/${periodId}`);
  }
}

export async function updatePaymentPeriod(
  periodId: string,
  updates: {
    label: string;
    startDate: string;
    endDate: string;
    status: PeriodStatus;
  },
  existingPeriods: PaymentPeriod[]
): Promise<void> {
  try {
    const batch = writeBatch(db);
    if (updates.status === 'active') {
      for (const p of existingPeriods) {
        if (p.periodId !== periodId && p.status === 'active') {
          batch.update(doc(db, 'paymentPeriods', p.periodId), { status: 'closed' });
        }
      }
    }
    batch.update(doc(db, 'paymentPeriods', periodId), {
      label: updates.label.trim().slice(0, SCHEMA_LIMITS.NAME_MAX),
      startDate: updates.startDate,
      endDate: updates.endDate,
      status: updates.status,
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `paymentPeriods/${periodId}`);
  }
}

export async function generateMonthPeriodsInDb(
  year: number,
  month: number,
  createdBy: string,
  existingPeriods: PaymentPeriod[]
): Promise<number> {
  const todayStr = getLocalDateStr();
  const candidates = generateBiMonthlyPeriods(year, month, createdBy, todayStr);
  let createdCount = 0;

  try {
    for (const cand of candidates) {
      const check = validateCustomPeriod(cand.startDate, cand.endDate, existingPeriods);
      const idExists = existingPeriods.some((p) => p.periodId === cand.periodId);
      if (!idExists && check.valid) {
        const hasActive = existingPeriods.some((p) => p.status === 'active');
        const statusToWrite: PeriodStatus =
          hasActive && cand.status === 'active' ? 'upcoming' : cand.status;
        await setDoc(doc(db, 'paymentPeriods', cand.periodId), {
          ...cand,
          status: statusToWrite,
          createdAt: serverTimestamp(),
        });
        createdCount += 1;
      }
    }
    return createdCount;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'paymentPeriods');
  }
}

export async function generateSequencePeriodsInDb(
  anchorStartDate: string,
  count: number,
  createdBy: string,
  existingPeriods: PaymentPeriod[]
): Promise<number> {
  const todayStr = getLocalDateStr();
  const candidates = generateBiWeeklySequencePeriods(
    anchorStartDate,
    count,
    createdBy,
    todayStr
  );
  let createdCount = 0;
  const working = [...existingPeriods];

  try {
    for (const cand of candidates) {
      const idExists = working.some((p) => p.periodId === cand.periodId);
      const check = validateCustomPeriod(cand.startDate, cand.endDate, working);
      if (!idExists && check.valid) {
        const hasActive = working.some((p) => p.status === 'active');
        const statusToWrite: PeriodStatus =
          hasActive && cand.status === 'active' ? 'upcoming' : cand.status;
        await setDoc(doc(db, 'paymentPeriods', cand.periodId), {
          ...cand,
          status: statusToWrite,
          createdAt: serverTimestamp(),
        });
        working.push({ ...cand, status: statusToWrite, createdAt: null });
        createdCount += 1;
      }
    }
    return createdCount;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'paymentPeriods');
  }
}

export async function updateGlobalSettings(input: {
  tglRate: number;
  longFormRate: number;
  defaultPeriodMode: PeriodMode;
  updatedBy: string;
}): Promise<void> {
  try {
    await setDoc(doc(db, 'settings', 'global'), {
      tglRate: Math.max(0, Math.round(input.tglRate)),
      longFormRate: Math.max(0, Math.round(input.longFormRate)),
      defaultPeriodMode: input.defaultPeriodMode,
      currency: 'BDT',
      updatedAt: serverTimestamp(),
      updatedBy: input.updatedBy,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'settings/global');
  }
}
