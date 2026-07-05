import React from 'react';
import { Badge } from '@/components/ui/badge';

const STATUS_STYLES = {
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  paused: 'bg-slate-100 text-slate-600 border-slate-200',
  completed: 'bg-blue-50 text-blue-700 border-blue-200',
  waiting: 'bg-amber-50 text-amber-700 border-amber-200',
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  in_progress: 'bg-blue-50 text-blue-700 border-blue-200',
  cancelled: 'bg-slate-100 text-slate-500 border-slate-200',
  new: 'bg-violet-50 text-violet-700 border-violet-200',
  reviewed: 'bg-blue-50 text-blue-700 border-blue-200',
  actioned: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  dismissed: 'bg-slate-100 text-slate-500 border-slate-200',
  approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  rejected: 'bg-red-50 text-red-700 border-red-200',
  no_reply_needed: 'bg-slate-100 text-slate-500 border-slate-200',
};

export default function StatusBadge({ status }) {
  if (!status) return null;
  const label = status.replace(/_/g, ' ');
  return (
    <Badge variant="outline" className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 ${STATUS_STYLES[status] || ''}`}>
      {label}
    </Badge>
  );
}