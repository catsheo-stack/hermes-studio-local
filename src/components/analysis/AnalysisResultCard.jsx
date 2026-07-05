import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import {
  ROLES, WORKFLOW_JOURNEYS, PERSONAS, PROTOCOLS, URGENCIES, RISK_LEVELS,
  computeCorrections,
} from '@/lib/analysisEngine';
import {
  Save, Edit3, CheckCircle, XCircle, AlertCircle, Copy, ChevronDown, ChevronRight,
  User, Building2, Target, Workflow as WorkflowIcon, Shield, Brain, FileText, Dna,
  List, Plus,
} from 'lucide-react';
import WritingDNASection from '@/components/analysis/WritingDNASection';
import WritingDNAAppliedSection from '@/components/analysis/WritingDNAAppliedSection';
import ProfessionalDNASection from '@/components/analysis/ProfessionalDNASection';
import ProfessionalDNAAppliedSection from '@/components/analysis/ProfessionalDNAAppliedSection';
import moment from 'moment';

const formatEnum = (val) => val ? val.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) : '—';

const STATUS_STYLES = {
  pending_review: 'bg-amber-50 text-amber-700 border-amber-200',
  approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  rejected: 'bg-red-50 text-red-700 border-red-200',
  needs_review: 'bg-blue-50 text-blue-700 border-blue-200',
};

const RISK_STYLES = {
  low: 'bg-emerald-50 text-emerald-700',
  medium: 'bg-amber-50 text-amber-700',
  high: 'bg-orange-50 text-orange-700',
  critical: 'bg-red-50 text-red-700',
};

function Field({ label, children }) {
  return (
    <div>
      <label className="text-xs text-muted-foreground">{label}</label>
      <div className="text-sm font-medium mt-0.5">{children}</div>
    </div>
  );
}

function EditField({ label, children }) {
  return (
    <div>
      <label className="text-xs text-muted-foreground">{label}</label>
      <div className="mt-0.5">{children}</div>
    </div>
  );
}

export default function AnalysisResultCard({ record, isNew, onSaveToLog, onSaveEdits, onReview, approvalSuccess, onViewInLog, onStartNew, dnaRefreshTrigger }) {
  const [editMode, setEditMode] = useState(false);
  const [editData, setEditData] = useState({});
  const [saving, setSaving] = useState(false);
  const [savingToLog, setSavingToLog] = useState(false);
  const [showRaw, setShowRaw] = useState(false);
  const [showOriginal, setShowOriginal] = useState(false);

  const startEdit = () => {
    setEditData({ ...record });
    setEditMode(true);
  };

  const handleSaveEdits = async () => {
    setSaving(true);
    try {
      const corrections = computeCorrections(record, editData);
      await onSaveEdits(record.id, editData, corrections);
      setEditMode(false);
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    setSavingToLog(true);
    try {
      await onSaveToLog(record);
    } finally {
      setSavingToLog(false);
    }
  };

  const handleCopyDraft = () => {
    if (record.suggested_reply_draft) {
      navigator.clipboard.writeText(record.suggested_reply_draft);
    }
  };

  const confidence = record.confidence_score;
  const confidenceColor = confidence >= 0.8 ? 'text-emerald-600' : confidence >= 0.6 ? 'text-amber-600' : 'text-red-600';

  return (
    <Card className="border-0 shadow-sm">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex-1 min-w-0">
            <CardTitle className="text-base font-heading flex items-center gap-2">
              <Brain className="w-4 h-4 text-primary" />
              AI Analysis Result
            </CardTitle>
            {record.summary && (
              <p className="text-sm text-muted-foreground mt-1 leading-relaxed">{record.summary}</p>
            )}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {!isNew && record.status && (
              <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${STATUS_STYLES[record.status] || ''}`}>
                {formatEnum(record.status)}
              </span>
            )}
            {record.engine_source && (
              <Badge variant="secondary" className="text-[10px]">{record.engine_source}</Badge>
            )}
            {record.writing_dna_applied && (
              <Badge className="text-[10px] bg-primary/10 text-primary border border-primary/20"><Dna className="w-2.5 h-2.5 mr-0.5" />DNA applied</Badge>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Original email (collapsible) */}
        <div>
          <button
            onClick={() => setShowOriginal(!showOriginal)}
            className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors"
          >
            {showOriginal ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            Original Email
          </button>
          {showOriginal && (
            <div className="mt-2 p-3 bg-muted/30 rounded-lg space-y-1 text-xs">
              {record.original_subject && <p><span className="text-muted-foreground">Subject:</span> {record.original_subject}</p>}
              {record.original_sender_name && <p><span className="text-muted-foreground">From:</span> {record.original_sender_name} {record.original_sender_email && `<${record.original_sender_email}>`}</p>}
              {record.original_received_datetime && <p><span className="text-muted-foreground">Received:</span> {moment(record.original_received_datetime).format('D MMM YYYY, h:mm a')}</p>}
              <p className="whitespace-pre-wrap mt-2 pt-2 border-t border-border/30">{record.original_email_body}</p>
            </div>
          )}
        </div>

        {!editMode ? (
          <>
            {/* Extracted contact & property */}
            <div className="grid grid-cols-2 gap-4">
              <div className="flex items-center gap-2 text-sm">
                <User className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                <div>
                  <p className="text-xs text-muted-foreground">Contact</p>
                  <p className="font-medium">{record.extracted_contact_name || '—'}</p>
                  {record.extracted_contact_email && <p className="text-xs text-muted-foreground">{record.extracted_contact_email}</p>}
                </div>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <Building2 className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                <div>
                  <p className="text-xs text-muted-foreground">Property</p>
                  <p className="font-medium">{record.extracted_property_address || '—'}</p>
                </div>
              </div>
            </div>

            {/* Classification grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 p-3 bg-muted/20 rounded-lg">
              <Field label="Role">{formatEnum(record.extracted_contact_role)}</Field>
              <Field label="Persona">{formatEnum(record.detected_persona)}</Field>
              <Field label="Intent">{formatEnum(record.detected_intent)}</Field>
              <Field label="Journey">{formatEnum(record.detected_workflow_journey)}</Field>
              <Field label="Stage">{formatEnum(record.detected_workflow_stage)}</Field>
              <Field label="Protocol">{formatEnum(record.detected_protocol)}</Field>
            </div>

            {/* Assessment */}
            <div className="flex items-center gap-4 flex-wrap p-3 bg-muted/20 rounded-lg">
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-muted-foreground">Urgency:</span>
                <Badge variant={record.urgency === 'high' ? 'destructive' : 'secondary'} className="text-[10px]">{formatEnum(record.urgency)}</Badge>
              </div>
              <div className="flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-muted-foreground" />
                <span className="text-xs text-muted-foreground">Risk:</span>
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${RISK_STYLES[record.risk_level] || ''}`}>{formatEnum(record.risk_level)}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-muted-foreground">Reply:</span>
                <span className={`text-xs font-semibold ${record.reply_required ? 'text-red-600' : 'text-slate-500'}`}>{record.reply_required ? 'Required' : 'Not needed'}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-muted-foreground">Confidence:</span>
                <span className={`text-sm font-semibold ${confidenceColor}`}>{confidence != null ? `${Math.round(confidence * 100)}%` : '—'}</span>
              </div>
            </div>

            {/* Recommendations */}
            {record.recommended_action && (
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">Recommended Action</h4>
                <p className="text-sm bg-primary/5 rounded-lg p-3">{record.recommended_action}</p>
              </div>
            )}

            {record.suggested_due_date && (
              <div className="flex items-center gap-2 text-sm">
                <Target className="w-4 h-4 text-muted-foreground" />
                <span className="text-muted-foreground">Suggested due date:</span>
                <span className="font-medium">{moment(record.suggested_due_date).format('D MMM YYYY')}</span>
              </div>
            )}

            {record.suggested_reply_draft && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Suggested Reply Draft</h4>
                  <Button variant="ghost" size="sm" onClick={handleCopyDraft} className="h-7 text-xs min-h-[36px]">
                    <Copy className="w-3 h-3 mr-1" /> Copy
                  </Button>
                </div>
                <div className="text-sm bg-muted/50 rounded-lg p-3 whitespace-pre-wrap">{record.suggested_reply_draft}</div>
              </div>
            )}

            {record.decision_explanation && (
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">Decision Explanation</h4>
                <p className="text-sm text-muted-foreground leading-relaxed">{record.decision_explanation}</p>
              </div>
            )}

            {/* Metadata */}
            {!isNew && (
              <div className="flex items-center gap-4 text-[10px] text-muted-foreground pt-2 border-t border-border/30">
                {record.created_date && <span>Created: {moment(record.created_date).format('D MMM, h:mm a')}</span>}
                {record.reviewed_at && <span>Reviewed: {moment(record.reviewed_at).format('D MMM, h:mm a')}</span>}
              </div>
            )}

            {/* Raw JSON */}
            {record.raw_analysis_json && (
              <div>
                <button
                  onClick={() => setShowRaw(!showRaw)}
                  className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showRaw ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                  Raw Analysis JSON
                </button>
                {showRaw && (
                  <pre className="mt-1 p-3 bg-muted/30 rounded-lg text-[10px] overflow-x-auto max-h-48 overflow-y-auto">{record.raw_analysis_json}</pre>
                )}
              </div>
            )}

            {/* User corrections indicator */}
            {record.user_corrections_json && record.user_corrections_json !== '' && record.user_corrections_json !== '{}' && (
              <div className="flex items-center gap-1.5 text-xs text-blue-600">
                <Edit3 className="w-3.5 h-3.5" />
                <span>User corrections applied</span>
              </div>
            )}

            {/* Writing DNA Applied (protocols blended into this reply) */}
            {record.writing_dna_applied && (
              <WritingDNAAppliedSection record={record} />
            )}

            {/* Writing DNA learned from edits */}
            {!isNew && record.id && (
              <WritingDNASection analysisId={record.id} refreshKey={`${record.status}-${record.reviewed_at || ''}-${dnaRefreshTrigger || 0}`} />
            )}

            {/* Professional DNA Applied (categories + lessons blended into this reply) */}
            <ProfessionalDNAAppliedSection record={record} />

            {/* Professional DNA learned from edits */}
            {!isNew && record.id && (
              <ProfessionalDNASection analysisId={record.id} refreshKey={record.status + (record.reviewed_at || '')} />
            )}

            {/* Action bar / Approval success */}
            {approvalSuccess && record.status === 'approved' ? (
              <div className="flex flex-col gap-3 p-4 bg-emerald-50 rounded-lg border border-emerald-200">
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-emerald-600" />
                  <span className="text-sm font-semibold text-emerald-800">Analysis approved</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={onViewInLog} className="min-h-[40px]">
                    <List className="w-4 h-4 mr-1.5" /> View in Analysis Log
                  </Button>
                  <Button size="sm" onClick={onStartNew} className="min-h-[40px]">
                    <Plus className="w-4 h-4 mr-1.5" /> Start New Analysis
                  </Button>
                </div>
              </div>
            ) : (
            <div className="flex flex-wrap gap-2 pt-2 border-t border-border/30">
              {isNew ? (
                <Button onClick={handleSave} disabled={savingToLog} className="min-h-[48px] flex-1 min-w-[140px]">
                  {savingToLog ? (
                    <>
                      <div className="w-4 h-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin mr-2" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4 mr-1.5" /> Save to Analysis Log
                    </>
                  )}
                </Button>
              ) : (
                <>
                  <Button variant="outline" onClick={startEdit} className="min-h-[48px] flex-1 min-w-[100px]">
                    <Edit3 className="w-4 h-4 mr-1.5" /> Edit
                  </Button>
                  <Button onClick={() => onReview(record.id, 'approved')} className="min-h-[48px] flex-1 min-w-[100px]">
                    <CheckCircle className="w-4 h-4 mr-1.5" /> Approve
                  </Button>
                  <Button variant="outline" onClick={() => onReview(record.id, 'needs_review')} className="min-h-[48px] flex-1 min-w-[100px]">
                    <AlertCircle className="w-4 h-4 mr-1.5" /> Needs Review
                  </Button>
                  <Button variant="ghost" onClick={() => onReview(record.id, 'rejected')} className="min-h-[48px] text-destructive hover:text-destructive min-w-[100px]">
                    <XCircle className="w-4 h-4 mr-1.5" /> Reject
                  </Button>
                </>
              )}
            </div>
            )}
          </>
        ) : (
          /* Edit mode */
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <EditField label="Contact Name">
                <Input value={editData.extracted_contact_name || ''} onChange={e => setEditData({ ...editData, extracted_contact_name: e.target.value })} />
              </EditField>
              <EditField label="Contact Email">
                <Input value={editData.extracted_contact_email || ''} onChange={e => setEditData({ ...editData, extracted_contact_email: e.target.value })} />
              </EditField>
              <EditField label="Contact Role">
                <select className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm" value={editData.extracted_contact_role || 'unknown'} onChange={e => setEditData({ ...editData, extracted_contact_role: e.target.value })}>
                  {ROLES.map(r => <option key={r} value={r}>{formatEnum(r)}</option>)}
                </select>
              </EditField>
              <EditField label="Property Address">
                <Input value={editData.extracted_property_address || ''} onChange={e => setEditData({ ...editData, extracted_property_address: e.target.value })} />
              </EditField>
              <EditField label="Intent">
                <Input value={editData.detected_intent || ''} onChange={e => setEditData({ ...editData, detected_intent: e.target.value })} />
              </EditField>
              <EditField label="Workflow Journey">
                <select className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm" value={editData.detected_workflow_journey || ''} onChange={e => setEditData({ ...editData, detected_workflow_journey: e.target.value })}>
                  <option value="">—</option>
                  {WORKFLOW_JOURNEYS.map(w => <option key={w} value={w}>{formatEnum(w)}</option>)}
                </select>
              </EditField>
              <EditField label="Workflow Stage">
                <Input value={editData.detected_workflow_stage || ''} onChange={e => setEditData({ ...editData, detected_workflow_stage: e.target.value })} />
              </EditField>
              <EditField label="Persona">
                <select className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm" value={editData.detected_persona || 'unknown'} onChange={e => setEditData({ ...editData, detected_persona: e.target.value })}>
                  {PERSONAS.map(p => <option key={p} value={p}>{formatEnum(p)}</option>)}
                </select>
              </EditField>
              <EditField label="Protocol">
                <select className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm" value={editData.detected_protocol || ''} onChange={e => setEditData({ ...editData, detected_protocol: e.target.value })}>
                  <option value="">—</option>
                  {PROTOCOLS.map(p => <option key={p} value={p}>{formatEnum(p)}</option>)}
                </select>
              </EditField>
              <EditField label="Urgency">
                <select className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm" value={editData.urgency || 'medium'} onChange={e => setEditData({ ...editData, urgency: e.target.value })}>
                  {URGENCIES.map(u => <option key={u} value={u}>{formatEnum(u)}</option>)}
                </select>
              </EditField>
              <EditField label="Risk Level">
                <select className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm" value={editData.risk_level || 'low'} onChange={e => setEditData({ ...editData, risk_level: e.target.value })}>
                  {RISK_LEVELS.map(r => <option key={r} value={r}>{formatEnum(r)}</option>)}
                </select>
              </EditField>
              <EditField label="Confidence Score">
                <Input type="number" step="0.01" min="0" max="1" value={editData.confidence_score ?? ''} onChange={e => setEditData({ ...editData, confidence_score: parseFloat(e.target.value) || 0 })} />
              </EditField>
              <EditField label="Suggested Due Date">
                <Input type="date" value={editData.suggested_due_date || ''} onChange={e => setEditData({ ...editData, suggested_due_date: e.target.value })} />
              </EditField>
              <div className="flex items-center gap-2 pt-6">
                <Switch checked={editData.reply_required ?? false} onCheckedChange={v => setEditData({ ...editData, reply_required: v })} />
                <span className="text-sm">Reply required</span>
              </div>
            </div>

            <EditField label="Summary">
              <Textarea value={editData.summary || ''} onChange={e => setEditData({ ...editData, summary: e.target.value })} className="min-h-[60px]" />
            </EditField>
            <EditField label="Recommended Action">
              <Textarea value={editData.recommended_action || ''} onChange={e => setEditData({ ...editData, recommended_action: e.target.value })} className="min-h-[60px]" />
            </EditField>
            <EditField label="Suggested Reply Draft">
              <Textarea value={editData.suggested_reply_draft || ''} onChange={e => setEditData({ ...editData, suggested_reply_draft: e.target.value })} className="min-h-[120px]" />
            </EditField>
            <EditField label="Decision Explanation">
              <Textarea value={editData.decision_explanation || ''} onChange={e => setEditData({ ...editData, decision_explanation: e.target.value })} className="min-h-[60px]" />
            </EditField>

            <div className="flex gap-2 pt-2">
              <Button variant="outline" onClick={() => setEditMode(false)} className="flex-1 min-h-[48px]">Cancel</Button>
              <Button onClick={handleSaveEdits} disabled={saving} className="flex-1 min-h-[48px]">
                <Save className="w-4 h-4 mr-1.5" /> {saving ? 'Saving...' : 'Save Corrections'}
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}