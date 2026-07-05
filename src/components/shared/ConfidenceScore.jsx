import React from 'react';

export default function ConfidenceScore({ score }) {
  if (score == null) return null;
  const pct = Math.round(score * 100);
  const color = pct >= 80 ? 'text-emerald-600' : pct >= 60 ? 'text-amber-600' : 'text-red-500';
  return (
    <span className={`text-xs font-semibold ${color}`}>
      {pct}%
    </span>
  );
}