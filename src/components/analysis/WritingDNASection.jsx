import React, { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { getWritingDNAForAnalysis, updateWritingDNAStatus, updateWritingDNAWithEdit } from '@/lib/writingDNAService';
import WritingDNAEditForm from '@/components/analysis/WritingDNAEditForm';
import { useToast } from '@/components/ui/use-toast';
import { Dna, Check, X, Loader2, Edit3, History } from 'lucide-react';
import moment from 'moment';

const safeParse = (str, fallback) => {
  try { return str ? JSON.parse(str) : fallback; } catch { return fallback; }
};

const STATUS_STYLE = {
  Draft: 'bg-amber-50 text-amber-700 border-amber-200',
  Approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Rejected: 'bg-red-50 text-red-700 border-red-200',
};

/**
 * "Writing DNA Learned" section — shows the style lesson Hermes extracted
 * from the difference between the AI reply and Catherine's edited reply.
 * Lets Catherine save it as a reusable protocol or ignore it.
 */
export default function WritingDNASection({ analysisId, refreshKey }) {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const { toast } = useToast();

  const fetch = async () => {
    if (!analysisId) { setLoading(false); return; }
    try {
      const items = await getWritingDNAForAnalysis(analysisId);
      setRecords(items);
    } catch (e) { /* non-blocking */ } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetch(); }, [analysisId, refreshKey]);

  const handleSave = async (id) => {
    setActing(true);
    try {
      await updateWritingDNAStatus(id, 'Approved');
      await fetch();
      toast({ title: 'Writing DNA saved as protocol', description: 'Future replies will adopt this style.' });
    } catch (e) {
      toast({ title: 'Failed to save', description: e.message, variant: 'destructive' });
    } finally { setActing(false); }
  };

  const handleIgnore = async (id) => {
    setActing(true);
    try {
      await updateWritingDNAStatus(id, 'Rejected');
      await fetch();
      toast({ title: 'Writing DNA ignored' });
    } catch (e) {
      toast({ title: 'Failed to update', description: e.message, variant: 'destructive' });
    } finally { setActing(false); }
  };

  const handleEditSave = async (id, editData) => {
    setActing(true);
    try {
      await updateWritingDNAWithEdit(id, editData);
      setEditingId(null);
      await fetch();
      toast({ title: 'Protocol saved & approved', description: 'Future replies will use the edited protocol.' });
    } catch (e) {
      toast({ title: 'Failed to save edit', description: e.message, variant: 'destructive' });
    } finally { setActing(false); }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-xs text-muted-foreground pt-2">
        <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading writing DNA...
      </div>
    );
  }

  if (records.length === 0) return null;

  return (
    <div className="space-y-3 pt-2 border-t border-border/30">
      <h4 className="text-xs font-semibold uppercase tracking-wider text-primary flex items-center gap-1.5">
        <Dna className="w-3.5 h-3.5" /> Writing DNA Learned
      </h4>
      {records.map((rec) => {
        const patterns = safeParse(rec.style_patterns_json, []);
        const preferred = safeParse(rec.preferred_phrases_json, []);
        const avoided = safeParse(rec.avoided_phrases_json, []);
        const reasoning = safeParse(rec.reasoning_patterns_json, []);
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

              <div className="grid grid-cols-1 gap-2">
                <div className="p-2 bg-red-50/40 rounded-md">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-0.5">What AI wrote</p>
                  <p className="text-xs text-muted-foreground whitespace-pre-wrap line-clamp-4">{rec.ai_suggested_reply}</p>
                </div>
                <div className="p-2 bg-emerald-50/40 rounded-md">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-0.5">What Catherine changed</p>
                  <p className="text-xs whitespace-pre-wrap line-clamp-4">{rec.user_edited_reply}</p>
                </div>
              </div>

              {rec.edit_summary && (
                <div className="p-2 bg-primary/5 rounded-md">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-primary mb-0.5">Style lesson learned</p>
                  <p className="text-xs leading-relaxed">{rec.edit_summary}</p>
                </div>
              )}

              <div className="flex flex-wrap gap-1.5">
                {rec.tone_detected && <Badge variant="secondary" className="text-[10px]">Tone: {rec.tone_detected}</Badge>}
                {rec.market_experience_added && <Badge variant="secondary" className="text-[10px]">+ Market experience</Badge>}
                {rec.client_education_added && <Badge variant="secondary" className="text-[10px]">+ Client education</Badge>}
              </div>

              {patterns.length > 0 && (
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-0.5">Patterns</p>
                  <ul className="text-xs space-y-0.5 list-disc list-inside text-muted-foreground">
                    {patterns.map((p, i) => <li key={i}>{typeof p === 'string' ? p : p.pattern}</li>)}
                  </ul>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                {preferred.length > 0 && (
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700 mb-0.5">Prefers</p>
                    <p className="text-xs text-muted-foreground">{preferred.join('; ')}</p>
                  </div>
                )}
                {avoided.length > 0 && (
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-red-700 mb-0.5">Avoids</p>
                    <p className="text-xs text-muted-foreground">{avoided.join('; ')}</p>
                  </div>
                )}
              </div>

              {reasoning.length > 0 && (
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-0.5">Reasoning</p>
                  <p className="text-xs text-muted-foreground">{reasoning.join('; ')}</p>
                </div>
              )}

              {rec.reusable_rule && (
                <div className="p-2 bg-primary/10 rounded-md">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-primary mb-0.5">Reusable Rule</p>
                  <p className="text-xs leading-relaxed whitespace-pre-wrap">{rec.reusable_rule}</p>
                </div>
              )}

              {(rec.dna_category || rec.dna_subcategory) && (
                <div className="flex flex-wrap gap-1.5">
                  {rec.dna_category && <Badge variant="secondary" className="text-[10px]">Category: {rec.dna_category}</Badge>}
                  {rec.dna_subcategory && <Badge variant="secondary" className="text-[10px]">Sub: {rec.dna_subcategory}</Badge>}
                </div>
              )}

              {editingId === rec.id ? (
                <WritingDNAEditForm
                  record={rec}
                  saving={acting}
                  onSave={(editData) => handleEditSave(rec.id, editData)}
                  onCancel={() => setEditingId(null)}
                />
              ) : (
                <div className="flex gap-2 pt-1">
                  <Button size="sm" variant="outline" onClick={() => setEditingId(rec.id)} disabled={acting} className="min-h-[40px]">
                    <Edit3 className="w-3.5 h-3.5 mr-1" /> Edit
                  </Button>
                  {rec.status === 'Draft' && (
                    <>
                      <Button size="sm" onClick={() => handleSave(rec.id)} disabled={acting} className="min-h-[40px] flex-1">
                        <Check className="w-3.5 h-3.5 mr-1" /> Save as protocol
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => handleIgnore(rec.id)} disabled={acting} className="min-h-[40px] flex-1">
                        <X className="w-3.5 h-3.5 mr-1" /> Ignore
                      </Button>
                    </>
                  )}
                </div>
              )}

              {editingId !== rec.id && safeParse(rec.version_history_json, []).length > 0 && (
                <div className="pt-1 border-t border-border/30">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1 flex items-center gap-1">
                    <History className="w-3 h-3" /> Version History
                  </p>
                  <div className="space-y-1">
                    {safeParse(rec.version_history_json, []).slice().reverse().map((v, i, arr) => (
                      <div key={i} className="text-[10px] text-muted-foreground">
                        <span className="font-medium">v{arr.length - i}</span>
                        {' · '}
                        <span>{moment(v.saved_at).format('D MMM YYYY, h:mm a')}</span>
                        {v.reusable_rule && <span className="block italic truncate pl-3">"{v.reusable_rule}"</span>}
                        {!v.reusable_rule && v.edit_summary && <span className="block italic truncate pl-3">"{v.edit_summary}"</span>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}