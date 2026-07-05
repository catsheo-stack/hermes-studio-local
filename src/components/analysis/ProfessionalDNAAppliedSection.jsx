import React from 'react';
import { Check, Brain, TrendingUp } from 'lucide-react';
import { CATEGORY_LABELS } from '@/lib/professionalDNAEngine';

/**
 * "Professional DNA Applied" section — shows which professional categories
 * were blended into the suggested reply and the lessons used.
 *
 * Reads debug metadata (professional_categories_applied, professional_lessons,
 * professional_lessons_used, professional_match_reason) from raw_analysis_json.
 */
export default function ProfessionalDNAAppliedSection({ record }) {
  let debug = {};
  try { debug = JSON.parse(record.raw_analysis_json || '{}'); } catch (e) { debug = {}; }

  const professionalDnaApplied = debug.professional_dna_applied || false;
  if (!professionalDnaApplied) return null;

  const categories = Array.isArray(debug.professional_categories_applied) ? debug.professional_categories_applied : [];
  const lessons = Array.isArray(debug.professional_lessons) ? debug.professional_lessons : [];
  const lessonsUsed = Number(debug.professional_lessons_used) || lessons.length || 0;
  const matchReason = debug.professional_match_reason || '';

  if (categories.length === 0 && lessonsUsed === 0) return null;

  return (
    <div className="p-3 bg-primary/5 rounded-lg space-y-2">
      <div className="flex items-center justify-between">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-primary flex items-center gap-1.5">
          <Brain className="w-3.5 h-3.5" /> Professional DNA Applied
        </h4>
        {matchReason && (
          <span className="text-[10px] text-muted-foreground italic">{matchReason}</span>
        )}
      </div>

      {categories.length > 0 && (
        <div className="space-y-1">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Categories</p>
          <div className="flex flex-wrap gap-1.5">
            {categories.map((c, i) => (
              <span key={i} className="inline-flex items-center gap-1 text-xs bg-blue-50 text-blue-700 border border-blue-200 rounded-full px-2 py-0.5">
                <TrendingUp className="w-3 h-3" />
                {c.label || CATEGORY_LABELS[c.category] || c.category}
                {c.lesson_count > 1 && <span className="text-[10px] text-blue-500">({c.lesson_count}×)</span>}
              </span>
            ))}
          </div>
        </div>
      )}

      {lessons.length > 0 && (
        <div className="space-y-1">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Lessons Used</p>
          <ul className="text-xs space-y-0.5 list-disc list-inside text-muted-foreground">
            {lessons.map((l, i) => (
              <li key={i}>{l.summary || l.reusable_rule || '—'}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
        <span className="flex items-center gap-1"><Check className="w-3 h-3" /> {lessonsUsed} lesson(s) applied</span>
      </div>
    </div>
  );
}