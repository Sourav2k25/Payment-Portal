import React from 'react';
import {
  CheckCircle2,
  Clock,
  AlertCircle,
  XCircle,
  Eye,
  RotateCcw,
} from 'lucide-react';
import { PaymentStatus, QualityStatus } from '../types/domain';

export const PaymentStatusLabel: React.FC<{ status: PaymentStatus }> = ({ status }) => {
  if (status === 'Paid') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>Paid</span>
      </span>
    );
  }
  if (status === 'Partially Paid') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400 whitespace-nowrap">
        <Clock className="w-3.5 h-3.5 shrink-0" />
        <span>Partially Paid</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-400 whitespace-nowrap">
      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
      <span>Payment Due</span>
    </span>
  );
};

export const QualityStatusLabel: React.FC<{ status: QualityStatus }> = ({ status }) => {
  switch (status) {
    case 'Approved':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>Approved</span>
        </span>
      );
    case 'In Review':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-400 whitespace-nowrap">
          <Eye className="w-3.5 h-3.5 shrink-0" />
          <span>In Review</span>
        </span>
      );
    case 'Revision Required':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400 whitespace-nowrap">
          <RotateCcw className="w-3.5 h-3.5 shrink-0" />
          <span>Revision Required</span>
        </span>
      );
    case 'Rejected':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-400 whitespace-nowrap">
          <XCircle className="w-3.5 h-3.5 shrink-0" />
          <span>Rejected</span>
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 shrink-0" />
          <span>Submitted</span>
        </span>
      );
  }
};
