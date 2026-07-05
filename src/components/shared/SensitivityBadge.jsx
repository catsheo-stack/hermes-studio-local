import React from 'react';
import { Badge } from '@/components/ui/badge';
import { ShieldAlert } from 'lucide-react';

const SENSITIVITY_STYLES = {
  normal: '',
  sensitive: 'bg-orange-50 text-orange-700 border-orange-200',
  highly_sensitive: 'bg-red-50 text-red-700 border-red-200',
};

export default function SensitivityBadge({ level }) {
  if (!level || level === 'normal') return null;
  return (
    <Badge variant="outline" className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 gap-1 ${SENSITIVITY_STYLES[level]}`}>
      <ShieldAlert className="w-3 h-3" />
      {level === 'highly_sensitive' ? 'Highly Sensitive' : 'Sensitive'}
    </Badge>
  );
}