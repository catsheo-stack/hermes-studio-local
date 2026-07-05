import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { base44 } from '@/api/base44Client';
import { useToast } from '@/components/ui/use-toast';
import moment from 'moment';

const REMINDER_TYPES = [
  { value: 'buyer_follow_up', label: 'Buyer Follow-up' },
  { value: 'seller_follow_up', label: 'Seller Follow-up' },
  { value: 'inspection', label: 'Inspection' },
  { value: 'settlement', label: 'Settlement' },
  { value: 'deposit_deadline', label: 'Deposit Deadline' },
  { value: 'price_review', label: 'Price Review' },
  { value: 'review_request', label: 'Review Request' },
  { value: 'lease_decision', label: 'Lease Decision' },
  { value: 'sale_decision', label: 'Sale Decision' },
  { value: 'general', label: 'General' },
];

export default function ReminderFormModal({ open, onClose, prefill, onCreated }) {
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    reminder_type: 'general',
    date: moment().add(1, 'day').format('YYYY-MM-DD'),
    time: '09:00',
    note: '',
    suggested_action: '',
    linked_contact_id: '',
    linked_property_id: '',
    workflow_id: '',
  });

  useEffect(() => {
    if (prefill) {
      setFormData(prev => ({
        ...prev,
        ...prefill,
        date: prefill.date || prev.date,
      }));
    }
  }, [prefill]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await base44.entities.Reminder.create({
        ...formData,
        status: 'pending',
      });
      toast({ title: 'Reminder created' });
      onCreated?.();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create Reminder</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 mt-2">
          <div>
            <label className="text-xs text-muted-foreground">Type</label>
            <select className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm" value={formData.reminder_type} onChange={e => setFormData({ ...formData, reminder_type: e.target.value })}>
              {REMINDER_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-muted-foreground">Date</label>
              <Input type="date" value={formData.date} onChange={e => setFormData({ ...formData, date: e.target.value })} />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Time</label>
              <Input type="time" value={formData.time} onChange={e => setFormData({ ...formData, time: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="text-xs text-muted-foreground">Suggested Action</label>
            <Input value={formData.suggested_action} onChange={e => setFormData({ ...formData, suggested_action: e.target.value })} />
          </div>
          <div>
            <label className="text-xs text-muted-foreground">Notes</label>
            <Textarea value={formData.note} onChange={e => setFormData({ ...formData, note: e.target.value })} className="min-h-[80px]" />
          </div>
          <div className="flex gap-2 pt-2">
            <Button variant="outline" onClick={onClose} className="flex-1 min-h-[48px]">Cancel</Button>
            <Button onClick={handleSave} disabled={saving || !formData.date} className="flex-1 min-h-[48px]">
              {saving ? 'Saving...' : 'Create Reminder'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}