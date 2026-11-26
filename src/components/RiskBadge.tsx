import { AlertTriangle, CheckCircle2, Clock, ShieldAlert } from 'lucide-react';
import type { InterventionStatus, RiskLevel } from '../types/index.ts';

export function RiskIndicator({ level }: { level: RiskLevel }) {
  if (level === 'High Risk') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1 text-xs font-semibold text-[#DC2626] whitespace-nowrap">
        <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-[#EF4444]" aria-hidden="true" />
        <span>High Risk</span>
      </span>
    );
  }
  if (level === 'Medium Risk') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-1 text-xs font-semibold text-[#D97706] whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-[#F59E0B]" aria-hidden="true" />
        <span>Medium Risk</span>
      </span>
    );
  }
  if (level === 'Low Risk') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-1 text-xs font-semibold text-[#1D4ED8] whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#1D6FF2]" aria-hidden="true" />
        <span>Low Risk</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 whitespace-nowrap">
      <Clock className="w-3.5 h-3.5 shrink-0 text-slate-500" aria-hidden="true" />
      <span>Unassessed</span>
    </span>
  );
}

export function InterventionStatusText({ status }: { status: InterventionStatus }) {
  const styles: Record<InterventionStatus, string> = {
    Planned: 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]',
    'In Progress': 'border-[#FDE68A] bg-[#FFFBEB] text-[#D97706]',
    Completed: 'border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]',
    Escalated: 'border-[#FECACA] bg-[#FEF2F2] text-[#DC2626] font-semibold',
  };
  return (
    <span
      className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-medium whitespace-nowrap ${styles[status]}`}
    >
      {status}
    </span>
  );
}
