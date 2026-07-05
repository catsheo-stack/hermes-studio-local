import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { base44 } from '@/api/base44Client';
import { useToast } from '@/components/ui/use-toast';
import StatusBadge from '@/components/shared/StatusBadge';
import PriorityBadge from '@/components/shared/PriorityBadge';
import { formatWorkflowType } from '@/lib/formatters';
import { CheckCircle, Clock, Edit3, User, Building2, Save, X, Calendar as CalendarIcon, Workflow as WorkflowIcon, FileText } from 'lucide-react';
import moment from 'moment';

const REMINDER_TYPE_LABELS = {
  buyer_follow_up: 'Buyer Follow-up',
  seller_follow_up: 'Seller Follow-up',
  inspection: 'Inspection',
  settlement: 'Settlement',
  deposit_deadline: 'Deposit Deadline',
  price_review: 'Price Review',
  review_request: 'Review Request',
  lease_decision: 'Lease Decision',
  sale_decision: 'Sale Decision',
  general: 'General',
};

export default function CalendarEventSheet({ item, contacts, properties, workflows, tasks, onClose, onUpdate }) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [editMode, setEditMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({});

  useEffect(() => {
    if (item) {
      setFormData({
        note: item.note || '',
        date: item.date || item.due_date || '',
        time: item.time || '',
        suggested_action: item.suggested_action || '',
        status: item.status || 'pending',
        title: item.title || '',
        description: item.description || '',
        priority: item.priority || 'medium',
      });
      setEditMode(false);
    }
  }, [item]);

  if (!item) return null;

  const isReminder = item.itemType === 'reminder';
  const contact = contacts?.find(c => c.id === item.linked_contact_id);
  const property = properties?.find(p => p.id === item.linked_property_id);
  const workflow = workflows?.find(w => w.id === item.workflow_id);
  const linkedTask = tasks?.find(t =>
    t.id !== item.id &&
    ((item.workflow_id && t.workflow_id === item.workflow_id) ||
      (item.linked_contact_id && t.linked_contact_id === item.linked_contact_id))
  );

  const handleMarkComplete = async () => {
    setSaving(true);
    try {
      const entity = isReminder ? base44.entities.Reminder : base44.entities.Task;
      await entity.update(item.id, { status: 'completed' });
      toast({ title: 'Marked as complete' });
      onUpdate?.();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleSnooze = async () => {
    setSaving(true);
    try {
      const newDate = moment(item.date || item.due_date).add(7, 'days').format('YYYY-MM-DD');
      const entity = isReminder ? base44.entities.Reminder : base44.entities.Task;
      const updateData = isReminder ? { date: newDate, status: 'snoozed' } : { due_date: newDate };
      await entity.update(item.id, updateData);
      toast({ title: 'Snoozed 7 days', description: `New date: ${moment(newDate).format('D MMM YYYY')}` });
      onUpdate?.();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEdit = async () => {
    setSaving(true);
    try {
      const entity = isReminder ? base44.entities.Reminder : base44.entities.Task;
      if (isReminder) {
        await entity.update(item.id, {
          note: formData.note,
          date: formData.date,
          time: formData.time,
          suggested_action: formData.suggested_action,
          status: formData.status,
        });
      } else {
        await entity.update(item.id, {
          title: formData.title,
          description: formData.description,
          due_date: formData.due_date,
          priority: formData.priority,
          status: formData.status,
        });
      }
      toast({ title: 'Updated successfully' });
      setEditMode(false);
      onUpdate?.();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const title = isReminder
    ? (REMINDER_TYPE_LABELS[item.reminder_type] || item.reminder_type)
    : item.title;

  return createPortal(
    <>
      <div
        className="fixed inset-0 z-50 bg-black/50 animate-in fade-in-0 duration-200"
        onClick={onClose}
      />
      <div className="fixed inset-x-0 bottom-0 z-50 bg-background rounded-t-xl shadow-2xl max-h-[85vh] overflow-y-auto animate-in slide-in-from-bottom duration-300"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="flex justify-center pt-3 pb-1">
          <div className="w-10 h-1 bg-muted rounded-full" />
        </div>
        <button
          onClick={onClose}
          onTouchStart={(e) => { e.preventDefault(); onClose(); }}
          aria-label="Close"
          className="absolute right-4 top-4 flex items-center justify-center w-10 h-10 rounded-lg text-muted-foreground hover:bg-accent transition-colors pointer-events-auto"
          style={{ touchAction: 'manipulation' }}
        >
          <X className="w-5 h-5" />
        </button>

        <div className="px-5 pb-6">
          <h2 className="font-heading text-lg font-semibold pr-10">{title}</h2>

          {!editMode ? (
            <div className="space-y-3 mt-4">
              <div className="flex items-center gap-2 text-sm">
                <CalendarIcon className="w-4 h-4 text-muted-foreground" />
                <span>
                  {moment(item.date || item.due_date).format('dddd, D MMMM YYYY')}
                  {item.time ? ` at ${item.time}` : ''}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <StatusBadge status={item.status} />
                {item.priority && <PriorityBadge priority={item.priority} />}
              </div>

              {contact && (
                <div className="flex items-center gap-2 text-sm">
                  <User className="w-4 h-4 text-muted-foreground" />
                  <span>{contact.full_name}</span>
                </div>
              )}

              {property && (
                <div className="flex items-center gap-2 text-sm">
                  <Building2 className="w-4 h-4 text-muted-foreground" />
                  <span>{property.address}</span>
                </div>
              )}

              {workflow && (
                <div className="flex items-center gap-2 text-sm">
                  <WorkflowIcon className="w-4 h-4 text-muted-foreground" />
                  <span className="font-medium">{formatWorkflowType(workflow.workflow_type)}</span>
                  <span className="text-muted-foreground">· {workflow.stage}</span>
                </div>
              )}

              {item.suggested_action && (
                <div className="bg-muted/50 rounded-lg p-3 text-sm">
                  <p className="text-xs text-muted-foreground mb-1">Suggested Action</p>
                  <p>{item.suggested_action}</p>
                </div>
              )}

              {(item.note || item.description) && (
                <div className="text-sm">
                  <p className="text-xs text-muted-foreground mb-1">Notes</p>
                  <p className="leading-relaxed">{item.note || item.description}</p>
                </div>
              )}

              {linkedTask && (
                <div className="text-sm">
                  <p className="text-xs text-muted-foreground mb-1">Linked Task</p>
                  <div className="flex items-center gap-2">
                    <FileText className="w-3.5 h-3.5 text-muted-foreground" />
                    <span className="font-medium">{linkedTask.title}</span>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 pt-2">
                <Button onClick={handleMarkComplete} disabled={saving} className="min-h-[48px]">
                  <CheckCircle className="w-4 h-4 mr-1.5" /> Mark Complete
                </Button>
                <Button variant="outline" onClick={handleSnooze} disabled={saving} className="min-h-[48px]">
                  <Clock className="w-4 h-4 mr-1.5" /> Snooze 7d
                </Button>
                <Button variant="outline" onClick={() => setEditMode(true)} className="min-h-[48px]">
                  <Edit3 className="w-4 h-4 mr-1.5" /> Edit
                </Button>
                {contact && (
                  <Button variant="outline" onClick={() => { navigate(`/contacts/${contact.id}`); onClose(); }} className="min-h-[48px]">
                    <User className="w-4 h-4 mr-1.5" /> Open Contact
                  </Button>
                )}
                {property && (
                  <Button variant="outline" onClick={() => { navigate(`/properties/${property.id}`); onClose(); }} className="min-h-[48px] col-span-2">
                    <Building2 className="w-4 h-4 mr-1.5" /> Open Property
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3 mt-4">
              {isReminder ? (
                <>
                  <div>
                    <label className="text-xs text-muted-foreground">Date</label>
                    <Input type="date" value={formData.date} onChange={e => setFormData({ ...formData, date: e.target.value })} />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Time</label>
                    <Input type="time" value={formData.time} onChange={e => setFormData({ ...formData, time: e.target.value })} />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Suggested Action</label>
                    <Input value={formData.suggested_action} onChange={e => setFormData({ ...formData, suggested_action: e.target.value })} />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Notes</label>
                    <Textarea value={formData.note} onChange={e => setFormData({ ...formData, note: e.target.value })} className="min-h-[80px]" />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Status</label>
                    <select className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm" value={formData.status} onChange={e => setFormData({ ...formData, status: e.target.value })}>
                      <option value="pending">Pending</option>
                      <option value="completed">Completed</option>
                      <option value="snoozed">Snoozed</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="text-xs text-muted-foreground">Title</label>
                    <Input value={formData.title} onChange={e => setFormData({ ...formData, title: e.target.value })} />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Description</label>
                    <Textarea value={formData.description} onChange={e => setFormData({ ...formData, description: e.target.value })} className="min-h-[80px]" />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Due Date</label>
                    <Input type="date" value={formData.due_date} onChange={e => setFormData({ ...formData, due_date: e.target.value })} />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Priority</label>
                    <select className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm" value={formData.priority} onChange={e => setFormData({ ...formData, priority: e.target.value })}>
                      <option value="high">High</option>
                      <option value="medium">Medium</option>
                      <option value="low">Low</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Status</label>
                    <select className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm" value={formData.status} onChange={e => setFormData({ ...formData, status: e.target.value })}>
                      <option value="pending">Pending</option>
                      <option value="in_progress">In Progress</option>
                      <option value="completed">Completed</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </div>
                </>
              )}
              <div className="flex gap-2 pt-2">
                <Button variant="outline" onClick={() => setEditMode(false)} className="flex-1 min-h-[48px]">Cancel</Button>
                <Button onClick={handleSaveEdit} disabled={saving} className="flex-1 min-h-[48px]">
                  <Save className="w-4 h-4 mr-1.5" /> {saving ? 'Saving...' : 'Save'}
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </>,
    document.body
  );
}