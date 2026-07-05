import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';
import { analyzeEmail, refineReplyDraft, ENGINE_SOURCE } from '@/lib/analysisEngine';
import { getVerifiedKnowledge } from '@/lib/propertyKnowledgeService';
import { findMatchingProperties } from '@/lib/propertyMatchingService';
import { getRecentApprovedDNA, getCompatibleApprovedDNA } from '@/lib/writingDNAService';
import { buildWritingDNAGuidance, refineReplyWithDNA, learnFromEdit } from '@/lib/writingDNAEngine';
import { getCompatibleApprovedProfessionalDNA, getRecentApprovedProfessionalDNA } from '@/lib/professionalDNAService';
import { buildProfessionalDNAGuidance, learnProfessionalDNAFromEdit } from '@/lib/professionalDNAEngine';
import AnalysisResultCard from '@/components/analysis/AnalysisResultCard';
import PropertyMatchDialog from '@/components/analysis/PropertyMatchDialog';
import { Brain, List, Mail, Clock, ChevronRight, X } from 'lucide-react';
import moment from 'moment';

const formatEnum = (val) => val ? val.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) : '';

const STATUS_DOT = {
  pending_review: 'bg-amber-400',
  approved: 'bg-emerald-500',
  rejected: 'bg-red-500',
  needs_review: 'bg-blue-500',
};

const safeParseArr = (str) => { try { const v = str ? JSON.parse(str) : []; return Array.isArray(v) ? v : []; } catch { return []; } };

const buildAnalysisRecord = (analysis, emailInput, match = null, rawAnalysis = null, writingDna = null, professionalDna = null) => {
  const raw = rawAnalysis || analysis;
  const debugRaw = {
    ...raw,
    writing_dna_applied: writingDna?.applied || false,
    matched_protocols: writingDna?.metadata?.matched_protocols || [],
    writing_confidence: writingDna?.metadata?.writing_confidence || 0,
    lessons_used: writingDna?.metadata?.lessons_used || 0,
    lessons_ignored: writingDna?.metadata?.lessons_ignored || 0,
    match_reason: writingDna?.metadata?.match_reason || '',
    professional_dna_applied: professionalDna?.applied || false,
    professional_categories_applied: professionalDna?.metadata?.categories_applied || [],
    professional_lessons: professionalDna?.metadata?.lessons || [],
    professional_lessons_used: professionalDna?.metadata?.lessons_used || 0,
    professional_match_reason: professionalDna?.metadata?.match_reason || '',
  };
  return {
    original_subject: emailInput.subject,
    original_sender_name: emailInput.sender_name,
    original_sender_email: emailInput.sender_email,
    original_received_datetime: emailInput.received_datetime,
    original_email_body: emailInput.body,
    ...analysis,
    matched_property_id: match?.property_id || '',
    matched_property_address: match?.property_address || '',
    property_match_confidence: match?.confidence ?? 0,
    property_match_method: match?.method || 'no_match',
    status: 'pending_review',
    engine_source: ENGINE_SOURCE,
    raw_analysis_json: JSON.stringify(debugRaw, null, 2),
    user_corrections_json: '',
    writing_dna_applied: writingDna?.applied || false,
    writing_dna_lessons_json: writingDna?.lessonsJson || '',
  };
};

export default function EmailAnalysis() {
  const [view, setView] = useState('compose');
  const [emailInput, setEmailInput] = useState({
    subject: '',
    sender_name: '',
    sender_email: '',
    received_datetime: '',
    body: '',
  });
  const [analyzing, setAnalyzing] = useState(false);
  const [currentRecord, setCurrentRecord] = useState(null);
  const [isNew, setIsNew] = useState(false);
  const [log, setLog] = useState([]);
  const [loadingLog, setLoadingLog] = useState(true);
  const [highlightedId, setHighlightedId] = useState(null);
  const [pendingPropertyMatch, setPendingPropertyMatch] = useState(null);
  const [approvalSuccess, setApprovalSuccess] = useState(false);
  const [dnaRefreshTrigger, setDnaRefreshTrigger] = useState(0);
  const { toast } = useToast();

  const fetchLog = async () => {
    const items = await base44.entities.AIAnalysisLog.list('-created_date', 50);
    setLog(items);
  };

  useEffect(() => {
    fetchLog().finally(() => setLoadingLog(false));
  }, []);

  useEffect(() => {
    if (highlightedId) {
      const timer = setTimeout(() => setHighlightedId(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [highlightedId]);

  const finalizeAnalysis = async (analysis, emailInputState, match, propertyKnowledgeForRefine, verifiedKnowledge) => {
    // Preserve the original AI reply for later learning (before any refinement)
    const rawAnalysis = { ...analysis };

    // Apply Catherine's approved Writing DNA — blend multiple compatible protocols
    let writingDna = { applied: false, lessonsJson: '', metadata: null };
    let matchedDNA = [];
    try {
      matchedDNA = await getCompatibleApprovedDNA({
        intent: analysis.detected_intent,
        journey: analysis.detected_workflow_journey,
        stage: analysis.detected_workflow_stage,
        persona: analysis.detected_persona,
        protocol: analysis.detected_protocol,
      });
    } catch (e) { matchedDNA = []; }

    // Apply Catherine's approved Professional DNA — professional reasoning across categories
    let professionalDna = { applied: false, metadata: null };
    let matchedProDNA = [];
    let proDnaGuidance = '';
    try {
      matchedProDNA = await getCompatibleApprovedProfessionalDNA({
        intent: analysis.detected_intent,
        journey: analysis.detected_workflow_journey,
        stage: analysis.detected_workflow_stage,
        persona: analysis.detected_persona,
      });
      if (matchedProDNA.length > 0) {
        const proResult = buildProfessionalDNAGuidance(matchedProDNA);
        proDnaGuidance = proResult.guidance;
        professionalDna.applied = true;
        professionalDna.metadata = proResult.metadata;
      }
    } catch (e) { matchedProDNA = []; }

    try {
      if (matchedDNA.length > 0) {
        const { reply, metadata } = await refineReplyWithDNA(emailInputState, analysis, matchedDNA, propertyKnowledgeForRefine, proDnaGuidance);
        analysis.suggested_reply_draft = reply;
        writingDna.applied = true;
        writingDna.metadata = metadata;
        writingDna.lessonsJson = JSON.stringify({
          lessons: matchedDNA.map((d) => ({
            tone_detected: d.tone_detected,
            email_category: d.email_category,
            preferred_phrases: safeParseArr(d.preferred_phrases_json),
            avoided_phrases: safeParseArr(d.avoided_phrases_json),
            style_patterns: safeParseArr(d.style_patterns_json).map((p) => (typeof p === 'string' ? p : p.pattern)),
          })),
          metadata: metadata,
        });
      } else if (match && propertyKnowledgeForRefine.length > 0) {
        analysis.suggested_reply_draft = await refineReplyDraft(emailInputState, match.property_address, propertyKnowledgeForRefine);
      }
    } catch (e) { /* keep original AI reply if refinement fails */ }

    setCurrentRecord(buildAnalysisRecord(analysis, emailInputState, match, rawAnalysis, writingDna, professionalDna));
    setIsNew(true);
    setView('compose');
  };

  const handleAnalyze = async () => {
    if (!emailInput.body.trim()) {
      toast({ title: 'Please paste an email body first', variant: 'destructive' });
      return;
    }
    setAnalyzing(true);
    try {
      const verifiedKnowledge = await getVerifiedKnowledge();
      // General Writing DNA guidance (recent approved) nudges the initial draft toward Catherine's style
      let recentDNA = [];
      try { recentDNA = await getRecentApprovedDNA(6); } catch (e) { recentDNA = []; }
      const writingDNAGuidance = recentDNA.length > 0 ? buildWritingDNAGuidance(recentDNA).guidance : '';
      let recentProDNA = [];
      try { recentProDNA = await getRecentApprovedProfessionalDNA(6); } catch (e) { recentProDNA = []; }
      const professionalDNAGuidance = recentProDNA.length > 0 ? buildProfessionalDNAGuidance(recentProDNA).guidance : '';
      const analysis = await analyzeEmail(emailInput, { propertyKnowledge: verifiedKnowledge, writingDNAGuidance, professionalDNAGuidance });

      // Property matching on extracted address
      const extractedAddress = analysis.extracted_property_address;
      if (extractedAddress) {
        const properties = await base44.entities.Property.list();
        const candidates = findMatchingProperties(extractedAddress, properties);

        if (candidates.length === 1 && candidates[0].confidence >= 0.85) {
          // Single strong match — auto-link and refine reply
          const m = candidates[0];
          const propertyKnowledge = verifiedKnowledge.filter((pk) => pk.linked_property_id === m.property.id);
          await finalizeAnalysis(analysis, emailInput, {
            property_id: m.property.id,
            property_address: m.property.address,
            confidence: m.confidence,
            method: m.method || 'exact',
          }, propertyKnowledge, verifiedKnowledge);
          toast({ title: 'Analysis complete', description: `Linked to: ${m.property.address}` });
        } else if (candidates.length >= 1) {
          // Multiple possible matches — show confirmation popup
          setPendingPropertyMatch({ candidates, extractedAddress, analysis, emailInput, verifiedKnowledge });
        } else {
          // No match
          await finalizeAnalysis(analysis, emailInput, null, [], verifiedKnowledge);
          toast({ title: 'Analysis complete', description: 'No matching property found.' });
        }
      } else {
        await finalizeAnalysis(analysis, emailInput, null, [], verifiedKnowledge);
        toast({ title: 'Analysis complete', description: 'Review the extracted information below.' });
      }
    } catch (err) {
      toast({ title: 'Analysis failed', description: err.message || 'Please try again.', variant: 'destructive' });
    } finally {
      setAnalyzing(false);
    }
  };

  const handlePropertyMatchSelect = async (property) => {
    const { analysis, emailInput: emailInputState, verifiedKnowledge } = pendingPropertyMatch;
    const propertyKnowledge = verifiedKnowledge.filter((pk) => pk.linked_property_id === property.id);
    await finalizeAnalysis(analysis, emailInputState, {
      property_id: property.id,
      property_address: property.address,
      confidence: 1,
      method: 'user_confirmed',
    }, propertyKnowledge, verifiedKnowledge);
    setPendingPropertyMatch(null);
    setView('compose');
    toast({ title: 'Analysis complete', description: `Linked to: ${property.address}` });
  };

  const handlePropertyMatchSkip = async () => {
    const { analysis, emailInput: emailInputState, verifiedKnowledge } = pendingPropertyMatch;
    await finalizeAnalysis(analysis, emailInputState, null, [], verifiedKnowledge);
    setPendingPropertyMatch(null);
    setView('compose');
    toast({ title: 'Analysis complete', description: 'No property linked.' });
  };

  const handleSaveToLog = async (record) => {
    try {
      const saved = await base44.entities.AIAnalysisLog.create({
        original_subject: record.original_subject || '',
        original_sender_name: record.original_sender_name || '',
        original_sender_email: record.original_sender_email || '',
        original_received_datetime: record.original_received_datetime || '',
        original_email_body: record.original_email_body,
        extracted_contact_name: record.extracted_contact_name || '',
        extracted_contact_email: record.extracted_contact_email || '',
        extracted_contact_role: record.extracted_contact_role || 'unknown',
        extracted_property_address: record.extracted_property_address || '',
        detected_intent: record.detected_intent || '',
        detected_workflow_journey: record.detected_workflow_journey || '',
        detected_workflow_stage: record.detected_workflow_stage || '',
        detected_persona: record.detected_persona || 'unknown',
        detected_protocol: record.detected_protocol || '',
        urgency: record.urgency || 'medium',
        risk_level: record.risk_level || 'low',
        reply_required: record.reply_required ?? false,
        confidence_score: Number(record.confidence_score) || 0,
        summary: record.summary || '',
        recommended_action: record.recommended_action || '',
        suggested_due_date: record.suggested_due_date && /^\d{4}-\d{2}-\d{2}$/.test(record.suggested_due_date) ? record.suggested_due_date : '',
        suggested_reply_draft: record.suggested_reply_draft || '',
        decision_explanation: record.decision_explanation || '',
        status: 'pending_review',
        engine_source: record.engine_source,
        raw_analysis_json: record.raw_analysis_json || '',
        matched_property_id: record.matched_property_id || '',
        matched_property_address: record.matched_property_address || '',
        property_match_confidence: record.property_match_confidence || 0,
        property_match_method: record.property_match_method || 'no_match',
        user_edited_reply: record.user_edited_reply || '',
        edit_summary_json: record.edit_summary_json || '',
        writing_dna_applied: record.writing_dna_applied || false,
        writing_dna_lessons_json: record.writing_dna_lessons_json || '',
        user_corrections_json: '',
      });
      setCurrentRecord(null);
      setIsNew(false);
      setView('log');
      setHighlightedId(saved.id);
      setEmailInput({ subject: '', sender_name: '', sender_email: '', received_datetime: '', body: '' });
      setApprovalSuccess(false);
      await fetchLog();
      toast({ title: 'Analysis saved to log', description: 'View it in the Analysis Log.' });
    } catch (err) {
      toast({ title: 'Failed to save analysis', description: err.message || 'Please try again.', variant: 'destructive' });
      throw err;
    }
  };

  const handleSaveEdits = async (id, editData, corrections) => {
    let originalAiReply = '';
    try { originalAiReply = JSON.parse(editData.raw_analysis_json || '{}').suggested_reply_draft || ''; } catch (e) { originalAiReply = ''; }
    const userReply = editData.suggested_reply_draft || '';
    const replyEdited = userReply.trim() !== originalAiReply.trim() && originalAiReply !== '';
    const updated = await base44.entities.AIAnalysisLog.update(id, {
      extracted_contact_name: editData.extracted_contact_name || '',
      extracted_contact_email: editData.extracted_contact_email || '',
      extracted_contact_role: editData.extracted_contact_role || 'unknown',
      extracted_property_address: editData.extracted_property_address || '',
      detected_intent: editData.detected_intent || '',
      detected_workflow_journey: editData.detected_workflow_journey || '',
      detected_workflow_stage: editData.detected_workflow_stage || '',
      detected_persona: editData.detected_persona || 'unknown',
      detected_protocol: editData.detected_protocol || '',
      urgency: editData.urgency || 'medium',
      risk_level: editData.risk_level || 'low',
      reply_required: editData.reply_required ?? false,
      confidence_score: editData.confidence_score ?? 0,
      summary: editData.summary || '',
      recommended_action: editData.recommended_action || '',
      suggested_due_date: editData.suggested_due_date || '',
      suggested_reply_draft: editData.suggested_reply_draft || '',
      decision_explanation: editData.decision_explanation || '',
      user_edited_reply: replyEdited ? userReply : '',
      user_corrections_json: JSON.stringify(corrections),
    });
    setCurrentRecord(updated);
    fetchLog();
    toast({ title: 'Corrections saved', description: `${Object.keys(corrections).length} field(s) corrected.` });
  };

  const handleReview = async (id, status) => {
    // When approving an edited reply, learn the writing-style difference
    if (status === 'approved' && currentRecord) {
      let originalAiReply = '';
      try { originalAiReply = JSON.parse(currentRecord.raw_analysis_json || '{}').suggested_reply_draft || ''; } catch (e) { originalAiReply = ''; }
      const userReply = currentRecord.user_edited_reply || (currentRecord.suggested_reply_draft !== originalAiReply ? currentRecord.suggested_reply_draft : '');
      if (userReply && originalAiReply && userReply.trim() !== originalAiReply.trim()) {
        try {
          const result = await learnFromEdit(currentRecord, originalAiReply, userReply);
          if (result.action === 'boosted') {
            toast({ title: 'Writing DNA reinforced', description: 'Confidence boosted for repeated style pattern.' });
          } else {
            toast({ title: 'Writing DNA learned', description: 'New style lesson saved for future replies.' });
          }
        } catch (e) { /* non-blocking — approval still proceeds */ }

        // Professional DNA — learn Catherine's professional judgement across categories
        try {
          const proResult = await learnProfessionalDNAFromEdit(currentRecord, originalAiReply, userReply);
          if (proResult.lessonCount > 0) {
            toast({ title: 'Professional DNA learned', description: `${proResult.lessonCount} professional lesson(s) extracted.` });
          }
        } catch (e) { /* non-blocking */ }
      }
    }
    const updated = await base44.entities.AIAnalysisLog.update(id, {
      status,
      reviewed_at: new Date().toISOString(),
    });
    setCurrentRecord(prev => ({ ...prev, status, reviewed_at: new Date().toISOString() }));
    fetchLog();
    if (status === 'approved') {
      setApprovalSuccess(true);
      setDnaRefreshTrigger(t => t + 1);
      setTimeout(() => setDnaRefreshTrigger(t => t + 1), 600);
    }
    toast({ title: `Marked as ${formatEnum(status)}` });
  };

  const handleSelectLogItem = (item) => {
    setCurrentRecord(item);
    setIsNew(false);
    setApprovalSuccess(false);
  };

  const resetComposeState = () => {
    setEmailInput({ subject: '', sender_name: '', sender_email: '', received_datetime: '', body: '' });
    setCurrentRecord(null);
    setIsNew(false);
    setApprovalSuccess(false);
  };

  const handleViewInLog = () => {
    const id = currentRecord?.id;
    resetComposeState();
    setView('log');
    if (id) setHighlightedId(id);
  };

  const handleStartNew = () => {
    resetComposeState();
    setView('compose');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold flex items-center gap-2">
            <Brain className="w-6 h-6 text-primary" />
            AI Email Analysis
          </h1>
          <p className="text-sm text-muted-foreground mt-1">Paste an email, analyse it, and store the result for review</p>
        </div>
        <div className="flex gap-2">
          <Button variant={view === 'compose' ? 'default' : 'outline'} size="sm" onClick={() => { resetComposeState(); setView('compose'); }} className="min-h-[48px]">
            <Mail className="w-4 h-4 mr-1.5" /> New Analysis
          </Button>
          <Button variant={view === 'log' ? 'default' : 'outline'} size="sm" onClick={() => setView('log')} className="min-h-[48px]">
            <List className="w-4 h-4 mr-1.5" /> Analysis Log
          </Button>
        </div>
      </div>

      {view === 'compose' ? (
        <>
          {/* Paste form */}
          <Card className="border-0 shadow-sm">
            <CardContent className="p-5 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-muted-foreground">Subject</label>
                  <Input value={emailInput.subject} onChange={e => setEmailInput({ ...emailInput, subject: e.target.value })} placeholder="Email subject line" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Received</label>
                  <Input type="datetime-local" value={emailInput.received_datetime} onChange={e => setEmailInput({ ...emailInput, received_datetime: e.target.value })} />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Sender Name</label>
                  <Input value={emailInput.sender_name} onChange={e => setEmailInput({ ...emailInput, sender_name: e.target.value })} placeholder="e.g. James Mitchell" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Sender Email</label>
                  <Input value={emailInput.sender_email} onChange={e => setEmailInput({ ...emailInput, sender_email: e.target.value })} placeholder="e.g. j.mitchell@gmail.com" />
                </div>
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Email Body</label>
                <Textarea
                  value={emailInput.body}
                  onChange={e => setEmailInput({ ...emailInput, body: e.target.value })}
                  placeholder="Paste the full email body here..."
                  className="min-h-[200px] text-sm"
                />
              </div>
              <Button onClick={handleAnalyze} disabled={analyzing} className="w-full min-h-[48px]">
                {analyzing ? (
                  <>
                    <div className="w-4 h-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin mr-2" />
                    Analysing email...
                  </>
                ) : (
                  <>
                    <Brain className="w-4 h-4 mr-1.5" /> Analyse Email
                  </>
                )}
              </Button>
            </CardContent>
          </Card>

          {/* Result */}
          {currentRecord && (
            <AnalysisResultCard
              record={currentRecord}
              isNew={isNew}
              onSaveToLog={handleSaveToLog}
              onSaveEdits={handleSaveEdits}
              onReview={handleReview}
              approvalSuccess={approvalSuccess}
              onViewInLog={handleViewInLog}
              onStartNew={handleStartNew}
              dnaRefreshTrigger={dnaRefreshTrigger}
            />
          )}
        </>
      ) : (
        /* Analysis Log */
        <div className="space-y-4">
          {currentRecord && !isNew && (
            <div className="space-y-2">
              <button onClick={() => setCurrentRecord(null)} className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1">
                <X className="w-3.5 h-3.5" /> Close detail
              </button>
              <AnalysisResultCard
                record={currentRecord}
                isNew={false}
                onSaveToLog={handleSaveToLog}
                onSaveEdits={handleSaveEdits}
                onReview={handleReview}
                approvalSuccess={approvalSuccess}
                onViewInLog={handleViewInLog}
                onStartNew={handleStartNew}
                dnaRefreshTrigger={dnaRefreshTrigger}
              />
            </div>
          )}
          {loadingLog ? (
            <div className="flex items-center justify-center h-32">
              <div className="w-6 h-6 border-2 border-muted-foreground/30 border-t-primary rounded-full animate-spin" />
            </div>
          ) : log.length === 0 ? (
            <Card className="border-0 shadow-sm">
              <CardContent className="py-12 text-center">
                <Brain className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
                <p className="text-muted-foreground">No analyses yet</p>
                <Button variant="outline" size="sm" className="mt-3 min-h-[48px]" onClick={() => setView('compose')}>
                  <Mail className="w-4 h-4 mr-1.5" /> Analyse your first email
                </Button>
              </CardContent>
            </Card>
          ) : (
            log.map(item => (
              <Card key={item.id} className={`border-0 shadow-sm hover:shadow-md transition-shadow cursor-pointer ${highlightedId === item.id ? 'ring-2 ring-primary bg-primary/5' : ''}`} onClick={() => handleSelectLogItem(item)}>
                <CardContent className="p-4 flex items-center gap-3">
                  <div className={`w-2 h-2 rounded-full flex-shrink-0 ${STATUS_DOT[item.status] || 'bg-slate-400'}`} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <p className="text-sm font-medium truncate">{item.original_subject || item.summary || 'Untitled analysis'}</p>
                    </div>
                    <p className="text-xs text-muted-foreground truncate">
                      {item.original_sender_name || 'Unknown sender'}
                      {item.detected_workflow_journey && ` · ${formatEnum(item.detected_workflow_journey)}`}
                      {item.urgency && ` · ${formatEnum(item.urgency)} urgency`}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 flex-shrink-0">
                    <span className="text-[10px] text-muted-foreground">{moment(item.created_date).format('D MMM')}</span>
                    <ChevronRight className="w-4 h-4 text-muted-foreground" />
                  </div>
                </CardContent>
              </Card>
            ))
          )}

        </div>
      )}

      {pendingPropertyMatch && (
        <PropertyMatchDialog
          matches={pendingPropertyMatch.candidates}
          extractedAddress={pendingPropertyMatch.extractedAddress}
          onSelect={handlePropertyMatchSelect}
          onSkip={handlePropertyMatchSkip}
        />
      )}
    </div>
  );
}