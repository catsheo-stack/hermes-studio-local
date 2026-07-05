import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import PriorityBadge from '@/components/shared/PriorityBadge';
import StatusBadge from '@/components/shared/StatusBadge';
import SensitivityBadge from '@/components/shared/SensitivityBadge';
import ConfidenceScore from '@/components/shared/ConfidenceScore';
import ReminderFormModal from '@/components/shared/ReminderFormModal';
import { formatRole, formatPersona, formatWorkflowType, formatStage } from '@/lib/formatters';
import { useToast } from '@/components/ui/use-toast';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  Inbox, Eye, Edit3, Copy, CheckCircle, XCircle, Bell, Brain, Save,
  User, Building2, Target, Workflow as WorkflowIcon
} from 'lucide-react';
import moment from 'moment';

const ROLES = ['buyer', 'seller', 'landlord', 'tenant', 'conveyancer', 'property_manager', 'accounts', 'internal_staff', 'broker', 'past_client', 'unknown'];
const PERSONAS = ['first_home_buyer', 'investor', 'owner_occupier', 'experienced_investor', 'overseas_owner', 'cautious_vendor', 'analytical_seller', 'warm_lead', 'hot_buyer', 'past_client', 'unknown'];
const WORKFLOW_TYPES = ['buyer_journey', 'seller_journey', 'settlement_journey', 'property_access', 'internal_operations', 'client_care'];
const URGENCIES = ['high', 'medium', 'low'];

const WORKFLOW_TO_REMINDER = {
  buyer_journey: 'buyer_follow_up',
  seller_journey: 'seller_follow_up',
  settlement_journey: 'settlement',
  property_access: 'inspection',
  internal_operations: 'general',
  client_care: 'review_request',
};

function InboxCard({ item, handlers }) {
  return (
    <Card className="border-0 shadow-sm hover:shadow-md transition-all duration-200">
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span className="text-sm font-semibold">{item.sender_name}</span>
              <StatusBadge status={item.status} />
              {item.is_sensitive && <SensitivityBadge level="sensitive" />}
            </div>
            <p className="text-xs text-muted-foreground">{item.sender_email}</p>
          </div>
          <PriorityBadge priority={item.urgency} />
        </div>

        <p className="text-sm mb-4 leading-relaxed">{item.email_summary}</p>

        <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs mb-4">
          <div className="flex items-center gap-1.5">
            <User className="w-3 h-3 text-muted-foreground" />
            <span className="text-muted-foreground">Role:</span>
            <span className="font-medium">{formatRole(item.role)}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Target className="w-3 h-3 text-muted-foreground" />
            <span className="text-muted-foreground">Persona:</span>
            <span className="font-medium">{formatPersona(item.persona)}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <WorkflowIcon className="w-3 h-3 text-muted-foreground" />
            <span className="text-muted-foreground">Workflow:</span>
            <span className="font-medium">{formatWorkflowType(item.workflow_type)}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Building2 className="w-3 h-3 text-muted-foreground" />
            <span className="text-muted-foreground">Stage:</span>
            <span className="font-medium">{formatStage(item.stage)}</span>
          </div>
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-border/50 mb-3">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1 text-xs">
              <span className="text-muted-foreground">Intent:</span>
              <span className="font-medium">{item.intent}</span>
            </div>
            <div className="flex items-center gap-1 text-xs">
              <span className="text-muted-foreground">Confidence:</span>
              <ConfidenceScore score={item.confidence_score} />
            </div>
          </div>
          {item.reply_required ? (
            <span className="text-[10px] font-semibold text-red-600 bg-red-50 px-2 py-0.5 rounded-full">Reply Required</span>
          ) : (
            <span className="text-[10px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">No Reply</span>
          )}
        </div>

        <div className="flex flex-wrap gap-2 pt-3 border-t border-border/50">
          <Button size="sm" variant="outline" onClick={() => handlers.onReview(item)} className="min-h-[48px] flex-1 min-w-[110px]">
            <Eye className="w-3.5 h-3.5 mr-1.5" /> Review
          </Button>
          <Button size="sm" variant="outline" onClick={() => handlers.onEdit(item)} className="min-h-[48px] flex-1 min-w-[110px]">
            <Edit3 className="w-3.5 h-3.5 mr-1.5" /> Edit
          </Button>
          <Button size="sm" variant="outline" onClick={() => handlers.onCopyDraft(item)} className="min-h-[48px] flex-1 min-w-[110px]">
            <Copy className="w-3.5 h-3.5 mr-1.5" /> Copy Draft
          </Button>
          <Button size="sm" onClick={() => handlers.onApprove(item)} className="min-h-[48px] flex-1 min-w-[110px]">
            <CheckCircle className="w-3.5 h-3.5 mr-1.5" /> Approve
          </Button>
          <Button size="sm" variant="outline" onClick={() => handlers.onNoReply(item)} className="min-h-[48px] flex-1 min-w-[110px]">
            <XCircle className="w-3.5 h-3.5 mr-1.5" /> No Reply
          </Button>
          <Button size="sm" variant="outline" onClick={() => handlers.onCreateReminder(item)} className="min-h-[48px] flex-1 min-w-[110px]">
            <Bell className="w-3.5 h-3.5 mr-1.5" /> Reminder
          </Button>
          <Button size="sm" variant="outline" onClick={() => handlers.onSaveToMemory(item)} className="min-h-[48px] flex-1 min-w-[110px]">
            <Brain className="w-3.5 h-3.5 mr-1.5" /> Save to Memory
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export default function InboxReview() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedItem, setSelectedItem] = useState(null);
  const [editMode, setEditMode] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState('all');
  const [reminderModalOpen, setReminderModalOpen] = useState(false);
  const [reminderPrefill, setReminderPrefill] = useState(null);
  const { toast } = useToast();

  useEffect(() => {
    base44.entities.InboxItem.list('-created_date', 50)
      .then(setItems)
      .finally(() => setLoading(false));
  }, []);

  const handleReview = (item) => {
    setEditMode(false);
    setSelectedItem(item);
  };

  const handleEdit = (item) => {
    setEditForm({ ...item });
    setEditMode(true);
    setSelectedItem(item);
  };

  const handleCopyDraft = (item) => {
    if (item.draft_preview) {
      navigator.clipboard.writeText(item.draft_preview);
      toast({ title: 'Draft copied to clipboard', description: 'Paste into Outlook manually.' });
    } else {
      toast({ title: 'No draft available' });
    }
  };

  const handleApprove = async (item) => {
    await base44.entities.InboxItem.update(item.id, { status: 'actioned' });
    await base44.entities.DraftApproval.create({
      original_email_summary: item.email_summary,
      draft_reply: item.draft_preview || '',
      workflow_type: item.workflow_type || '',
      stage: item.stage || '',
      suggested_action: item.suggested_next_action || '',
      status: 'approved',
      sensitivity_level: item.is_sensitive ? 'sensitive' : 'normal',
      linked_contact_id: item.detected_contact_id || '',
      linked_property_id: item.detected_property_id || '',
    });
    setItems(prev => prev.map(i => i.id === item.id ? { ...i, status: 'actioned' } : i));
    setSelectedItem(null);
    toast({ title: 'Approved and saved to database', description: 'Saved as reference material for Hermes learning.' });
  };

  const handleNoReply = async (item) => {
    await base44.entities.InboxItem.update(item.id, { status: 'dismissed' });
    await base44.entities.TimelineNote.create({
      date: moment().format('YYYY-MM-DD'),
      linked_contact_id: item.detected_contact_id || '',
      linked_property_id: item.detected_property_id || '',
      summary: item.email_summary,
      source_email: item.sender_email || '',
      action_taken: 'No reply needed',
      next_step: 'N/A',
    });
    setItems(prev => prev.map(i => i.id === item.id ? { ...i, status: 'dismissed' } : i));
    setSelectedItem(null);
    toast({ title: 'Marked as no reply needed', description: 'Timeline updated.' });
  };

  const handleCreateReminder = (item) => {
    setReminderPrefill({
      reminder_type: WORKFLOW_TO_REMINDER[item.workflow_type] || 'general',
      linked_contact_id: item.detected_contact_id || '',
      linked_property_id: item.detected_property_id || '',
      note: item.email_summary || '',
      suggested_action: item.suggested_next_action || '',
    });
    setReminderModalOpen(true);
  };

  const handleSaveToMemory = async (item) => {
    if (item.detected_contact_id) {
      await base44.entities.Contact.update(item.detected_contact_id, {
        persona: item.persona || 'unknown',
        role: item.role || 'unknown',
      });
    }
    await base44.entities.TimelineNote.create({
      date: moment().format('YYYY-MM-DD'),
      linked_contact_id: item.detected_contact_id || '',
      linked_property_id: item.detected_property_id || '',
      summary: item.email_summary,
      source_email: item.sender_email || '',
      action_taken: 'Saved to memory',
      next_step: item.suggested_next_action || '',
    });
    await base44.entities.InboxItem.update(item.id, { status: 'reviewed' });
    setItems(prev => prev.map(i => i.id === item.id ? { ...i, status: 'reviewed' } : i));
    setSelectedItem(null);
    toast({ title: 'Saved to memory', description: 'Contact, persona, and timeline updated.' });
  };

  const handleSaveEdit = async () => {
    setSaving(true);
    try {
      await base44.entities.InboxItem.update(selectedItem.id, {
        draft_preview: editForm.draft_preview,
        role: editForm.role,
        persona: editForm.persona,
        workflow_type: editForm.workflow_type,
        stage: editForm.stage,
        intent: editForm.intent,
        urgency: editForm.urgency,
        suggested_next_action: editForm.suggested_next_action,
      });
      setItems(prev => prev.map(i => i.id === selectedItem.id ? { ...i, ...editForm } : i));
      toast({ title: 'Changes saved' });
      setEditMode(false);
      setSelectedItem(null);
    } finally {
      setSaving(false);
    }
  };

  const handlers = {
    onReview: handleReview,
    onEdit: handleEdit,
    onCopyDraft: handleCopyDraft,
    onApprove: handleApprove,
    onNoReply: handleNoReply,
    onCreateReminder: handleCreateReminder,
    onSaveToMemory: handleSaveToMemory,
  };

  const filteredItems = filter === 'all' ? items : items.filter(i => i.status === filter);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-6 h-6 border-2 border-muted-foreground/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold">AI Inbox Review</h1>
          <p className="text-sm text-muted-foreground mt-1">{items.length} analysed emails</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {['all', 'new', 'reviewed', 'actioned'].map(f => (
            <Button key={f} variant={filter === f ? 'default' : 'outline'} size="sm" onClick={() => setFilter(f)} className="text-xs capitalize min-h-[48px]">
              {f}
            </Button>
          ))}
        </div>
      </div>

      <div className="grid gap-4">
        {filteredItems.length === 0 ? (
          <Card className="border-0 shadow-sm">
            <CardContent className="py-12 text-center">
              <Inbox className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" />
              <p className="text-muted-foreground">No emails to review</p>
            </CardContent>
          </Card>
        ) : (
          filteredItems.map(item => (
            <InboxCard key={item.id} item={item} handlers={handlers} />
          ))
        )}
      </div>

      <Dialog open={!!selectedItem} onOpenChange={() => setSelectedItem(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          {selectedItem && !editMode && (
            <>
              <DialogHeader>
                <DialogTitle className="font-heading">Email Analysis</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 mt-2">
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Email Summary</h4>
                  <p className="text-sm leading-relaxed">{selectedItem.email_summary}</p>
                </div>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div><span className="text-muted-foreground">From:</span> <span className="font-medium ml-1">{selectedItem.sender_name}</span></div>
                  <div><span className="text-muted-foreground">Role:</span> <span className="font-medium ml-1">{formatRole(selectedItem.role)}</span></div>
                  <div><span className="text-muted-foreground">Persona:</span> <span className="font-medium ml-1">{formatPersona(selectedItem.persona)}</span></div>
                  <div><span className="text-muted-foreground">Workflow:</span> <span className="font-medium ml-1">{formatWorkflowType(selectedItem.workflow_type)}</span></div>
                  <div><span className="text-muted-foreground">Stage:</span> <span className="font-medium ml-1">{formatStage(selectedItem.stage)}</span></div>
                  <div><span className="text-muted-foreground">Intent:</span> <span className="font-medium ml-1">{selectedItem.intent}</span></div>
                  <div><span className="text-muted-foreground">Urgency:</span> <PriorityBadge priority={selectedItem.urgency} /></div>
                  <div><span className="text-muted-foreground">Confidence:</span> <ConfidenceScore score={selectedItem.confidence_score} /></div>
                </div>
                {selectedItem.suggested_next_action && (
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Suggested Next Action</h4>
                    <p className="text-sm bg-muted/50 rounded-lg p-3">{selectedItem.suggested_next_action}</p>
                  </div>
                )}
                {selectedItem.draft_preview && (
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Draft Preview</h4>
                    <div className="text-sm bg-muted/50 rounded-lg p-3 whitespace-pre-wrap">{selectedItem.draft_preview}</div>
                  </div>
                )}
                <div className="flex flex-wrap gap-2 pt-2">
                  <Button size="sm" variant="outline" onClick={() => handleEdit(selectedItem)} className="min-h-[48px]">
                    <Edit3 className="w-3.5 h-3.5 mr-1.5" /> Edit
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => handleCopyDraft(selectedItem)} className="min-h-[48px]">
                    <Copy className="w-3.5 h-3.5 mr-1.5" /> Copy Draft
                  </Button>
                  <Button size="sm" onClick={() => handleApprove(selectedItem)} className="min-h-[48px]">
                    <CheckCircle className="w-3.5 h-3.5 mr-1.5" /> Approve
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => handleNoReply(selectedItem)} className="min-h-[48px]">
                    <XCircle className="w-3.5 h-3.5 mr-1.5" /> No Reply Needed
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => handleCreateReminder(selectedItem)} className="min-h-[48px]">
                    <Bell className="w-3.5 h-3.5 mr-1.5" /> Create Reminder
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => handleSaveToMemory(selectedItem)} className="min-h-[48px]">
                    <Brain className="w-3.5 h-3.5 mr-1.5" /> Save to Memory
                  </Button>
                </div>
              </div>
            </>
          )}
          {selectedItem && editMode && (
            <>
              <DialogHeader>
                <DialogTitle className="font-heading">Edit Email Analysis</DialogTitle>
              </DialogHeader>
              <div className="space-y-3 mt-2">
                <div>
                  <label className="text-xs text-muted-foreground">Draft Reply</label>
                  <Textarea value={editForm.draft_preview || ''} onChange={e => setEditForm({ ...editForm, draft_preview: e.target.value })} className="min-h-[150px] text-sm" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Suggested Next Action</label>
                  <Input value={editForm.suggested_next_action || ''} onChange={e => setEditForm({ ...editForm, suggested_next_action: e.target.value })} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-muted-foreground">Role</label>
                    <select className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm" value={editForm.role || ''} onChange={e => setEditForm({ ...editForm, role: e.target.value })}>
                      {ROLES.map(r => <option key={r} value={r}>{formatRole(r)}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Persona</label>
                    <select className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm" value={editForm.persona || ''} onChange={e => setEditForm({ ...editForm, persona: e.target.value })}>
                      {PERSONAS.map(p => <option key={p} value={p}>{formatPersona(p)}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Workflow Type</label>
                    <select className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm" value={editForm.workflow_type || ''} onChange={e => setEditForm({ ...editForm, workflow_type: e.target.value })}>
                      {WORKFLOW_TYPES.map(w => <option key={w} value={w}>{formatWorkflowType(w)}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Stage</label>
                    <Input value={editForm.stage || ''} onChange={e => setEditForm({ ...editForm, stage: e.target.value })} />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Intent</label>
                    <Input value={editForm.intent || ''} onChange={e => setEditForm({ ...editForm, intent: e.target.value })} />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Urgency</label>
                    <select className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm" value={editForm.urgency || 'medium'} onChange={e => setEditForm({ ...editForm, urgency: e.target.value })}>
                      {URGENCIES.map(u => <option key={u} value={u}>{u}</option>)}
                    </select>
                  </div>
                </div>
                <div className="flex gap-2 pt-2">
                  <Button variant="outline" onClick={() => setEditMode(false)} className="flex-1 min-h-[48px]">Cancel</Button>
                  <Button onClick={handleSaveEdit} disabled={saving} className="flex-1 min-h-[48px]">
                    <Save className="w-3.5 h-3.5 mr-1.5" /> {saving ? 'Saving...' : 'Save Changes'}
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <ReminderFormModal
        open={reminderModalOpen}
        onClose={() => setReminderModalOpen(false)}
        prefill={reminderPrefill}
        onCreated={() => toast({ title: 'Reminder created from email' })}
      />
    </div>
  );
}