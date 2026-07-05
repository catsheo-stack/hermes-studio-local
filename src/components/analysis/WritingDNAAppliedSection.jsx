import React from 'react';
import { Check, Dna, TrendingUp } from 'lucide-react';

const safeParse = (str, fallback) => {
  try { return str ? JSON.parse(str) : fallback; } catch { return fallback; }
};

/**
 * "Writing DNA Applied" section — shows which approved protocols were blended
 * into the suggested reply and the overall writing confidence.
 *
 * Reads debug metadata (matched_protocols, writing_confidence, lessons_used,
 * lessons_ignored, match_reason) from raw_analysis_json.
 */
export default function WritingDNAAppliedSection({ record }) {
  if (!record?.writing_dna_applied) return null;

  let debug = {};
  try { debug = JSON.parse(record.raw_analysis_json || '{}'); } catch (e) { debug = {}; }

  const protocols = Array.isArray(debug.matched_protocols) ? debug.matched_protocols : [];
  const writingConf = Number(debug.writing_confidence) || 0;
  const lessonsUsed = Number(debug.lessons_used) || 0;
  const lessonsIgnored = Number(debug.lessons_ignored) || 0;
  const matchReason = debug.match_reason || '';

  if (protocols.length === 0 && !writingConf) return null;

  const confColor = writingConf >= 0.8 ? 'text-emerald-600' : writingConf >= 0.6 ? 'text-amber-600' : 'text-slate-500';

  return (
    <div className="p-3 bg-primary/5 rounded-lg space-y-2">
      <div className="flex items-center justify-between">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-primary flex items-center gap-1.5">
          <Dna className="w-3.5 h-3.5" /> Writing DNA Applied
        </h4>
        <div className="flex items-center gap-1.5">
          <TrendingUp className={`w-3.5 h-3.5 ${confColor}`} />
          <span className="text-xs text-muted-foreground">Writing Confidence</span>
          <span className={`text-sm font-bold ${confColor}`}>{Math.round(writingConf * 100)}%</span>
        </div>
      </div>

      {protocols.length > 0 && (
        <div className="space-y-1">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Protocols Used</p>
          <div className="flex flex-wrap gap-1.5">
            {protocols.map((p, i) => (
              <span key={i} className="inline-flex items-center gap-1 text-xs bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full px-2 py-0.5">
                <Check className="w-3 h-3" />
                {p.label || p.tone || 'Protocol'}
                {p.application_count > 1 && <span className="text-[10px] text-emerald-500">({p.application_count}×)</span>}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="flex items-center gap-4 text-[10px] text-muted-foreground">
        <span>{lessonsUsed} lesson(s) used</span>
        {lessonsIgnored > 0 && <span>{lessonsIgnored} ignored</span>}
        {matchReason && <span className="italic">· {matchReason}</span>}
      </div>
    </div>
  );
}