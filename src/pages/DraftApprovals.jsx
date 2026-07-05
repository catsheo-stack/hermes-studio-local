import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import StatusBadge from '@/components/shared/StatusBadge';
import SensitivityBadge from '@/components/shared/SensitivityBadge';
import { formatWorkflowType, formatStage } from '@/lib/formatters';
import { CheckCircle, Edit3, RefreshCw, XCircle, Ban, FileCheck, ChevronLeft, ChevronRight } from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';

export default function DraftApprovals() {
  const [drafts, setDrafts] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [editingDraft, setEditingDraft] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    Promise.all([
      base44.entities.DraftApproval.list('-created_date', 50),
      base44.entities.Contact.list('-created_date', 50),
    ]).then(([d, c]) => {
      setDrafts(d);
      setContacts(c);
      if (d.length > 0) setEditingDraft(d[0].draft_reply || '');
    }).finally(() => setLoading(false));
  }, []);

  const pendingDrafts = drafts.filter(d => d.status === 'pending');
  const selected = pendingDrafts[selectedIndex];

  const handleAction = async (status) => {
    if (!selected) return;
    const updateData = { status };
    if (isEditing && status === 'approved') {
      updateData.draft_reply = editingDraft;
      updateData.status = 'edited';
    }
    await base44.entities.DraftApproval.update(selected.id, updateData);
    setDrafts(prev => prev.map(d => d.id === selected.id ? { ...d, ...updateData } : d));
    setIsEditing(false);
    const actionLabels = { approved: 'Approved', edited: 'Approved (edited)', rejected: 'Rejected', no_reply_needed: 'Marked no reply needed', regenerating: 'Sent for regeneration' };
    toast({ title: actionLabels[updateData.status] || 'Updated', description: 'Draft status updated successfully.' });
    if (selectedIndex >= pendingDrafts.length - 1) setSelectedIndex(Math.max(0, selectedIndex - 1));
  };

  const navigate = (dir) => {
    const newIndex = selectedIndex + dir;
    if (newIndex >= 0 && newIndex < pendingDrafts.length) {
      setSelectedIndex(newIndex);
      setEditingDraft(pendingDrafts[newIndex]?.draft_reply || '');
      setIsEditing(false);
    }
  };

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
          <h1 className="text-2xl font-heading font-semibold">Draft Approval Queue</h1>
          <p className="text-sm text-muted-foreground mt-1">{pendingDrafts.length} drafts awaiting review</p>
        </div>
        {pendingDrafts.length > 1 && (
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => navigate(-1)} disabled={selectedIndex === 0}>
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <span className="text-sm text-muted-foreground">{selectedIndex + 1} of {pendingDrafts.length}</span>
            <Button variant="outline" size="sm" onClick={() => navigate(1)} disabled={selectedIndex >= pendingDrafts.length - 1}>
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        )}
      </div>

      {!selected ? (
        <Card className="border-0 shadow-sm">
          <CardContent className="py-16 text-center">
            <FileCheck className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
            <h3 className="font-heading text-lg mb-1">All Clear</h3>
            <p className="text-sm text-muted-foreground">No drafts waiting for approval</p>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Three-column layout */}
          <div className="grid lg:grid-cols-3 gap-4">
            {/* Left: Original Email */}
            <Card className="border-0 shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-body font-semibold text-muted-foreground uppercase tracking-wider">Original Email</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed">{selected.original_email_summary}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {selected.sensitivity_level && selected.sensitivity_level !== 'normal' && (
                    <SensitivityBadge level={selected.sensitivity_level} />
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Middle: Analysis */}
            <Card className="border-0 shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-body font-semibold text-muted-foreground uppercase tracking-wider">Hermes Analysis</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm leading-relaxed">{selected.hermes_extraction_summary}</p>
                <div className="space-y-2 text-xs pt-2 border-t border-border/50">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Workflow</span>
                    <span className="font-medium">{formatWorkflowType(selected.workflow_type)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Stage</span>
                    <span className="font-medium">{formatStage(selected.stage)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Action</span>
                    <span className="font-medium">{selected.suggested_action}</span>
                  </div>
                  {selected.linked_contact_id && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Contact</span>
                      <span className="font-medium">{contacts.find(c => c.id === selected.linked_contact_id)?.full_name || '—'}</span>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Right: Draft Reply */}
            <Card className="border-0 shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-body font-semibold text-muted-foreground uppercase tracking-wider">Draft Reply</CardTitle>
              </CardHeader>
              <CardContent>
                {isEditing ? (
                  <Textarea
                    value={editingDraft}
                    onChange={(e) => setEditingDraft(e.target.value)}
                    className="min-h-[200px] text-sm"
                  />
                ) : (
                  <div className="text-sm leading-relaxed whitespace-pre-wrap bg-muted/30 rounded-lg p-4 min-h-[200px]">
                    {selected.draft_reply}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap gap-3 justify-center pt-2">
            <Button onClick={() => handleAction('approved')} className="bg-emerald-600 hover:bg-emerald-700">
              <CheckCircle className="w-4 h-4 mr-2" /> {isEditing ? 'Approve Edited Draft' : 'Approve Draft'}
            </Button>
            <Button variant="outline" onClick={() => { setIsEditing(!isEditing); setEditingDraft(selected.draft_reply); }}>
              <Edit3 className="w-4 h-4 mr-2" /> {isEditing ? 'Cancel Edit' : 'Edit Draft'}
            </Button>
            <Button variant="outline" onClick={() => handleAction('regenerating')}>
              <RefreshCw className="w-4 h-4 mr-2" /> Regenerate
            </Button>
            <Button variant="outline" className="text-destructive hover:text-destructive" onClick={() => handleAction('rejected')}>
              <XCircle className="w-4 h-4 mr-2" /> Reject
            </Button>
            <Button variant="ghost" onClick={() => handleAction('no_reply_needed')}>
              <Ban className="w-4 h-4 mr-2" /> No Reply Needed
            </Button>
          </div>
        </>
      )}
    </div>
  );
}