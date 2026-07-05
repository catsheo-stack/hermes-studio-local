import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Save, X, Plus } from 'lucide-react';

const safeParse = (str, fallback) => {
  try { return str ? JSON.parse(str) : fallback; } catch { return fallback; }
};

const linesToArr = (text) => text.split('\n').map((s) => s.trim()).filter(Boolean);

/**
 * Catherine's suggested style rules — clickable quick-add chips that append
 * to the Reusable Rule field. She can also type her own freely.
 */
const CATHERINE_STYLE_RULES = [
  'Keep replies short',
  'Be straight to the point',
  'Avoid over-explaining',
  'Use simple, client-friendly language',
  'Educate briefly, not heavily',
  'Prefer practical examples',
  'Avoid generic AI phrases',
  'Avoid "I understand your concerns" unless genuinely needed',
  'Avoid long marketing explanations',
  'Avoid unnecessary phone-call suggestions',
  "Answer the client's question first",
  'Then provide one short reason or next step',
];

/**
 * Edit form for a WritingDNA protocol. Lets Catherine refine the AI-extracted
 * lesson before approving it — style lesson, tone, patterns, phrases,
 * reasoning, DNA category/subcategory, confidence, and a reusable rule.
 */
export default function WritingDNAEditForm({ record, onSave, onCancel, saving }) {
  const [editSummary, setEditSummary] = useState(record.edit_summary || '');
  const [tone, setTone] = useState(record.tone_detected || '');
  const [patterns, setPatterns] = useState(
    safeParse(record.style_patterns_json, []).map((p) => (typeof p === 'string' ? p : p.pattern)).join('\n')
  );
  const [preferred, setPreferred] = useState(safeParse(record.preferred_phrases_json, []).join('\n'));
  const [avoided, setAvoided] = useState(safeParse(record.avoided_phrases_json, []).join('\n'));
  const [reasoning, setReasoning] = useState(safeParse(record.reasoning_patterns_json, []).join('\n'));
  const [dnaCategory, setDnaCategory] = useState(record.dna_category || '');
  const [dnaSubcategory, setDnaSubcategory] = useState(record.dna_subcategory || '');
  const [confidence, setConfidence] = useState(Number(record.confidence_score) || 0);
  const [reusableRule, setReusableRule] = useState(record.reusable_rule || '');

  const handleSave = () => {
    onSave({
      edit_summary: editSummary.trim(),
      tone_detected: tone.trim(),
      style_patterns: linesToArr(patterns).map((p) => ({ pattern: p })),
      preferred_phrases: linesToArr(preferred),
      avoided_phrases: linesToArr(avoided),
      reasoning_patterns: linesToArr(reasoning),
      dna_category: dnaCategory.trim(),
      dna_subcategory: dnaSubcategory.trim(),
      confidence_score: confidence,
      reusable_rule: reusableRule.trim(),
    });
  };

  const addRule = (rule) => {
    setReusableRule((prev) => {
      if (prev.includes(rule)) return prev;
      return prev ? `${prev.trim()}\n${rule}` : rule;
    });
  };

  return (
    <div className="space-y-3 p-3 bg-amber-50/30 border border-amber-200/50 rounded-lg">
      <h5 className="text-xs font-semibold uppercase tracking-wider text-primary">Edit Protocol</h5>

      <div>
        <Label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Style Lesson Learned</Label>
        <Textarea value={editSummary} onChange={(e) => setEditSummary(e.target.value)} rows={2} className="mt-1 text-xs" />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Tone</Label>
          <Input value={tone} onChange={(e) => setTone(e.target.value)} className="mt-1 text-xs" placeholder="e.g. warm, concise" />
        </div>
        <div>
          <Label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Confidence (0–1)</Label>
          <Input type="number" min="0" max="1" step="0.1" value={confidence} onChange={(e) => setConfidence(Number(e.target.value))} className="mt-1 text-xs" />
        </div>
      </div>

      <div>
        <Label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Patterns (one per line)</Label>
        <Textarea value={patterns} onChange={(e) => setPatterns(e.target.value)} rows={3} className="mt-1 text-xs" />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700">Preferred Phrases (one per line)</Label>
          <Textarea value={preferred} onChange={(e) => setPreferred(e.target.value)} rows={3} className="mt-1 text-xs" />
        </div>
        <div>
          <Label className="text-[10px] font-semibold uppercase tracking-wider text-red-700">Avoided Phrases (one per line)</Label>
          <Textarea value={avoided} onChange={(e) => setAvoided(e.target.value)} rows={3} className="mt-1 text-xs" />
        </div>
      </div>

      <div>
        <Label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Reasoning Pattern (one per line)</Label>
        <Textarea value={reasoning} onChange={(e) => setReasoning(e.target.value)} rows={2} className="mt-1 text-xs" />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">DNA Category</Label>
          <Input value={dnaCategory} onChange={(e) => setDnaCategory(e.target.value)} className="mt-1 text-xs" placeholder="e.g. concise_style" />
        </div>
        <div>
          <Label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">DNA Subcategory</Label>
          <Input value={dnaSubcategory} onChange={(e) => setDnaSubcategory(e.target.value)} className="mt-1 text-xs" placeholder="e.g. buyer_reply" />
        </div>
      </div>

      <div>
        <Label className="text-[10px] font-semibold uppercase tracking-wider text-primary">Reusable Rule</Label>
        <Textarea value={reusableRule} onChange={(e) => setReusableRule(e.target.value)} rows={3} className="mt-1 text-xs" placeholder="e.g. Short, direct, educative. Maximum 2-3 short paragraphs." />
        <p className="text-[10px] text-muted-foreground mt-1">Quick-add Catherine's style rules:</p>
        <div className="flex flex-wrap gap-1 mt-1">
          {CATHERINE_STYLE_RULES.map((rule, i) => (
            <button
              key={i}
              type="button"
              onClick={() => addRule(rule)}
              className="text-[10px] bg-primary/5 text-primary border border-primary/20 rounded-full px-2 py-0.5 hover:bg-primary/10 transition-colors flex items-center gap-0.5"
            >
              <Plus className="w-2.5 h-2.5" /> {rule}
            </button>
          ))}
        </div>
      </div>

      <div className="flex gap-2 pt-1">
        <Button size="sm" onClick={handleSave} disabled={saving} className="min-h-[40px] flex-1">
          <Save className="w-3.5 h-3.5 mr-1" /> Save Edited Protocol
        </Button>
        <Button size="sm" variant="outline" onClick={onCancel} disabled={saving} className="min-h-[40px]">
          <X className="w-3.5 h-3.5 mr-1" /> Cancel
        </Button>
      </div>
    </div>
  );
}