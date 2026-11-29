export type UserRole = 'admin' | 'editor';
export type AccountStatus = 'active' | 'inactive';
export type WorkType = 'TGL' | 'LongForm' | 'Ads';

export type QualityStatus =
  | 'Submitted'
  | 'In Review'
  | 'Revision Required'
  | 'Approved'
  | 'Rejected';

export type PaymentMethod =
  | 'bKash'
  | 'Nagad'
  | 'Rocket'
  | 'Bank Transfer'
  | 'Cash'
  | 'Other';

export type PaymentStatus =
  | 'Paid'
  | 'Partially Paid'
  | 'Payment Due';

export type PeriodStatus = 'active' | 'closed' | 'upcoming';
export type PeriodMode = 'bi-monthly' | 'custom';

export interface UserAccount {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  status: AccountStatus;
  phone?: string;
  notes?: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface GlobalSettings {
  tglRate: number;
  longFormRate: number;
  defaultPeriodMode: PeriodMode;
  currency: 'BDT';
  updatedAt: Date | null;
  updatedBy: string;
}

export interface PaymentPeriod {
  periodId: string;
  label: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  status: PeriodStatus;
  createdAt: Date | null;
  createdBy: string;
}

export interface VideoSubmission {
  submissionId: string;
  editorId: string;
  editorName: string;
  title: string;
  videoUrl: string;
  normalizedUrl: string;
  workType: WorkType;
  workDate: string;          // YYYY-MM-DD
  submittedDateStr: string;  // YYYY-MM-DD
  submittedAt: Date | null;
  paymentPeriodId: string;
  payableAmount: number | null;
  paymentEligible: boolean;
  exclusionReason?: string | null;
  qualityStatus: QualityStatus;
  adminNote?: string;
  correctionRequested: boolean;
  correctionNote?: string;
  revisionCount: number;
  updatedAt: Date | null;
}

export interface PaymentRecord {
  paymentId: string;
  editorId: string;
  editorName: string;
  periodId: string;
  amountPaid: number;
  paymentMethod: PaymentMethod;
  transactionId: string;
  paymentDate: string; // YYYY-MM-DD
  adminNote?: string;
  recordedBy: string;
  createdAt: Date | null;
}

export interface PeriodEarningsSummary {
  periodId: string;
  totalSubmissions: number;
  eligibleSubmissions: number;
  tglCount: number;
  longFormCount: number;
  adsCount: number;
  pendingAdsCount: number;
  tglEarnings: number;
  longFormEarnings: number;
  adsEarnings: number;
  totalEarnings: number;
  amountPaid: number;
  remainingBalance: number;
  paymentStatus: PaymentStatus;
}

export interface EditorLifetimeSummary {
  editorId: string;
  totalSubmissions: number;
  tglCount: number;
  longFormCount: number;
  adsCount: number;
  pendingAdsCount: number;
  tglEarnings: number;
  longFormEarnings: number;
  adsEarnings: number;
  totalEarnings: number;
  totalPaid: number;
  remainingBalance: number;
  paymentStatus: PaymentStatus;
}

export const WORK_TYPE_LABELS: Record<WorkType, string> = {
  TGL: 'TGL / Reel',
  LongForm: 'Long Form Video',
  Ads: 'Advertisement (Ads)',
};

export const QUALITY_STATUSES: QualityStatus[] = [
  'Submitted',
  'In Review',
  'Revision Required',
  'Approved',
  'Rejected',
];

export const PAYMENT_METHODS: PaymentMethod[] = [
  'bKash',
  'Nagad',
  'Rocket',
  'Bank Transfer',
  'Cash',
  'Other',
];

export const DEFAULT_TGL_RATE = 6000;
export const DEFAULT_LONG_FORM_RATE = 10000;
