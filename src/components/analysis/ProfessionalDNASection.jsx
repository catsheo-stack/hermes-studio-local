import React, { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { getProfessionalDNAForAnalysis, updateProfessionalDNAStatus } from '@/lib/professionalDNAService';
import { CATEGORY_LABELS } from '@/lib/professionalDNAEngine';
import { useToast } from '@/components/ui/use-toast';
import { Brain, Check, X, Loader2 } from 'lucide-react';
import moment from 'moment';

const safeParse = (str, fallback) => {
  try { return str ? JSON.parse(str) : fallback; } catch { return fallback; }
};

const STATUS_STYLE = {
  Draft: 'bg-amber-50 text-amber-700 border-amber-200',
  Approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Rejected: 'bg-red-50 text-red-700 border-red-200',
};

const CATEGORY_COLORS = {
  writing_dna: 'bg-purple-50 text-purple-700 border-purple-200',
  valuation_dna: 'bg-blue-50 text-blue-700 border-blue-200',
  advisory_dna: 'bg-teal-50 text-teal-700 border-teal-200',
  objection_handling_dna: 'bg-orange-50 text-orange-700 border-orange-200',
};

/**
 * "Professional DNA Learned" section — shows the professional judgement
 * lessons Hermes extracted from the difference between the AI reply and
 * Catherine's edited reply, classified across four DNA categories.
 * Lets Catherine save a lesson as an approved protocol or ignore it.
 */
export default function ProfessionalDNASection({ analysisId, refreshKey }) {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);
  const { toast } = useToast();

  const fetch = async () => {
    if (!analysisId) { setLoading(false); return; }
    try {
      const items = await getProfessionalDNAForAnalysis(analysisId);
      setRecords(items);
    } catch (e) { /* non-blocking */ } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetch(); }, [analysisId, refreshKey]);

  const handleSave = async (id) => {
    setActing(true);
    try {
      await updateProfessionalDNAStatus(id, 'Approved');
      await fetch();
      toast({ title: 'Professional DNA saved as protocol', description: 'Future replies will apply this professional judgement.' });
    } catch (e) {
      toast({ title: 'Failed to save', description: e.message, variant: 'destructive' });
    } finally { setActing(false); }
  };

  const handleIgnore = async (id) => {
    setActing(true);
    try {
      await updateProfessionalDNAStatus(id, 'Rejected');
      await fetch();
      toast({ title: 'Professional DNA lesson ignored' });
    } catch (e) {
      toast({ title: 'Failed to update', description: e.message, variant: 'destructive' });
    } finally { setActing(false); }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-xs text-muted-foreground pt-2">
        <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading professional DNA...
      </div>
    );
  }

  if (records.length === 0) return null;

  return (
    <div className="space-y-3 pt-2 border-t border-border/30">
      <h4 className="text-xs font-semibold uppercase tracking-wider text-primary flex items-center gap-1.5">
        <Brain className="w-3.5 h-3.5" /> Professional DNA Learned
      </h4>
      {records.map((rec) => {
        const preferred = safeParse(rec.preferred_reasoning_patterns_json, []);
        const avoided = safeParse(rec.avoided_reasoning_patterns_json, []);
        return (
          <Card key={rec.id} className="border border-border/50 shadow-none bg-muted/20">
            <CardContent className="p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  Learned {moment(rec.created_date).format('D MMM, h:mm a')}
                </span>
                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${STATUS_STYLE[rec.status] || ''}`}>
                  {rec.status}
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <Badge variant="secondary" className={`text-[10px] ${CATEGORY_COLORS[rec.dna_category] || ''}`}>
                  {CATEGORY_LABELS[rec.dna_category] || rec.dna_category}
                </Badge>
                {rec.dna_subcategory && <Badge variant="secondary" className="text-[10px]">{rec.dna_subcategory}</Badge>}
              </div>

              {rec.lesson_summary && (
                <div className="p-2 bg-primary/5 rounded-md">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-primary mb-0.5">Lesson</p>
                  <p className="text-xs leading-relaxed">{rec.lesson_summary}</p>
                </div>
              )}

              {rec.reusable_rule && (
                <div className="p-2 bg-amber-50/40 rounded-md">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-700 mb-0.5">Reusable Rule</p>
                  <p className="text-xs leading-relaxed">{rec.reusable_rule}</p>
                </div>
              )}

              {preferred.length > 0 && (
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700 mb-0.5">Preferred Reasoning</p>
                  <ul className="text-xs space-y-0.5 list-disc list-inside text-muted-foreground">
                    {preferred.map((p, i) => <li key={i}>{p}</li>)}
                  </ul>
                </div>
              )}

              {avoided.length > 0 && (
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-red-700 mb-0.5">Avoided Reasoning</p>
                  <ul className="text-xs space-y-0.5 list-disc list-inside text-muted-foreground">
                    {avoided.map((a, i) => <li key={i}>{a}</li>)}
                  </ul>
                </div>
              )}

              {rec.status === 'Draft' && (
                <div className="flex gap-2 pt-1">
                  <Button size="sm" onClick={() => handleSave(rec.id)} disabled={acting} className="min-h-[40px] flex-1">
                    <Check className="w-3.5 h-3.5 mr-1" /> Save as protocol
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => handleIgnore(rec.id)} disabled={acting} className="min-h-[40px] flex-1">
                    <X className="w-3.5 h-3.5 mr-1" /> Ignore
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}