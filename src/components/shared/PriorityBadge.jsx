import React from 'react';
import { Badge } from '@/components/ui/badge';

const PRIORITY_STYLES = {
  high: 'bg-red-50 text-red-700 border-red-200',
  medium: 'bg-amber-50 text-amber-700 border-amber-200',
  low: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

export default function PriorityBadge({ priority }) {
  if (!priority) return null;
  return (
    <Badge variant="outline" className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 ${PRIORITY_STYLES[priority] || ''}`}>
      {priority}
    </Badge>
  );
}