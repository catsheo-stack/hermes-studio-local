import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useParams, Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import PriorityBadge from '@/components/shared/PriorityBadge';
import StatusBadge from '@/components/shared/StatusBadge';
import { formatRole, formatPersona, formatWorkflowType, formatStage } from '@/lib/formatters';
import { ArrowLeft, Mail, Phone, User, Building2, MessageSquare, Calendar, Clock, FileText } from 'lucide-react';
import moment from 'moment';
import DocumentsSection from '@/components/shared/DocumentsSection';

export default function ContactProfile() {
  const { id } = useParams();
  const [contact, setContact] = useState(null);
  const [properties, setProperties] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [workflows, setWorkflows] = useState([]);
  const [timeline, setTimeline] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      base44.entities.Contact.get(id),
      base44.entities.Property.list('-created_date', 50),
      base44.entities.Task.filter({ linked_contact_id: id }),
      base44.entities.Reminder.filter({ linked_contact_id: id }),
      base44.entities.Workflow.filter({ linked_contact_id: id }),
      base44.entities.TimelineNote.filter({ linked_contact_id: id }),
    ]).then(([c, p, t, r, w, tl]) => {
      setContact(c);
      const linkedIds = c.linked_property_ids || [];
      setProperties(p.filter(prop => linkedIds.includes(prop.id)));
      setTasks(t);
      setReminders(r);
      setWorkflows(w);
      setTimeline(tl);
    }).finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-6 h-6 border-2 border-muted-foreground/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  if (!contact) {
    return (
      <div className="text-center py-16">
        <p className="text-muted-foreground">Contact not found</p>
        <Link to="/contacts"><Button variant="outline" size="sm" className="mt-4">Back to Contacts</Button></Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link to="/contacts" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
        <ArrowLeft className="w-4 h-4" /> Back to Contacts
      </Link>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold">{contact.full_name}</h1>
          <div className="flex items-center gap-3 mt-2 flex-wrap">
            <StatusBadge status={contact.relationship_status} />
            <span className="text-sm text-muted-foreground">{formatRole(contact.role)}</span>
            {contact.persona && contact.persona !== 'unknown' && (
              <span className="text-sm text-muted-foreground">· {formatPersona(contact.persona)}</span>
            )}
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Left column - Details */}
        <div className="space-y-4">
          <Card className="border-0 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-body font-semibold text-muted-foreground uppercase tracking-wider">Contact Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {contact.email && (
                <div className="flex items-center gap-3">
                  <Mail className="w-4 h-4 text-muted-foreground" />
                  <span>{contact.email}</span>
                </div>
              )}
              {contact.phone && (
                <div className="flex items-center gap-3">
                  <Phone className="w-4 h-4 text-muted-foreground" />
                  <span>{contact.phone}</span>
                </div>
              )}
              {contact.preferred_contact_method && (
                <div className="flex items-center gap-3">
                  <MessageSquare className="w-4 h-4 text-muted-foreground" />
                  <span>Prefers: {contact.preferred_contact_method}</span>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Linked Properties */}
          <Card className="border-0 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-body font-semibold text-muted-foreground uppercase tracking-wider">Linked Properties</CardTitle>
            </CardHeader>
            <CardContent>
              {properties.length === 0 ? (
                <p className="text-xs text-muted-foreground">No linked properties</p>
              ) : (
                <div className="space-y-2">
                  {properties.map(p => (
                    <Link key={p.id} to={`/properties/${p.id}`} className="flex items-center gap-2 text-sm hover:text-primary transition-colors">
                      <Building2 className="w-3.5 h-3.5 text-muted-foreground" />
                      {p.address}
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {contact.notes && (
            <Card className="border-0 shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-body font-semibold text-muted-foreground uppercase tracking-wider">Notes</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed">{contact.notes}</p>
              </CardContent>
            </Card>
          )}

          <DocumentsSection contactId={id} />
        </div>

        {/* Middle column - Tasks & Workflows */}
        <div className="space-y-4">
          <Card className="border-0 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-body font-semibold text-muted-foreground uppercase tracking-wider">Active Workflows</CardTitle>
            </CardHeader>
            <CardContent>
              {workflows.length === 0 ? (
                <p className="text-xs text-muted-foreground">No active workflows</p>
              ) : (
                <div className="space-y-3">
                  {workflows.map(w => (
                    <div key={w.id} className="p-3 bg-muted/30 rounded-lg">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-medium">{formatWorkflowType(w.workflow_type)}</span>
                        <StatusBadge status={w.status} />
                      </div>
                      <p className="text-xs text-muted-foreground">{formatStage(w.stage)}</p>
                      {w.next_action && <p className="text-xs mt-1">Next: {w.next_action}</p>}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-0 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-body font-semibold text-muted-foreground uppercase tracking-wider">Tasks</CardTitle>
            </CardHeader>
            <CardContent>
              {tasks.length === 0 ? (
                <p className="text-xs text-muted-foreground">No tasks</p>
              ) : (
                <div className="space-y-2">
                  {tasks.map(t => (
                    <div key={t.id} className="flex items-center gap-2 py-2 border-b border-border/30 last:border-0">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{t.title}</p>
                        <p className="text-xs text-muted-foreground">{t.due_date ? moment(t.due_date).format('D MMM') : 'No date'}</p>
                      </div>
                      <PriorityBadge priority={t.priority} />
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-0 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-body font-semibold text-muted-foreground uppercase tracking-wider">Reminders</CardTitle>
            </CardHeader>
            <CardContent>
              {reminders.length === 0 ? (
                <p className="text-xs text-muted-foreground">No reminders</p>
              ) : (
                <div className="space-y-2">
                  {reminders.map(r => (
                    <div key={r.id} className="flex items-center gap-2 py-2 border-b border-border/30 last:border-0">
                      <Calendar className="w-3.5 h-3.5 text-muted-foreground" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm">{r.note || r.suggested_action}</p>
                        <p className="text-xs text-muted-foreground">{moment(r.date).format('D MMM YYYY')}{r.time ? ` at ${r.time}` : ''}</p>
                      </div>
                      <StatusBadge status={r.status} />
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right column - Timeline */}
        <div>
          <Card className="border-0 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-body font-semibold text-muted-foreground uppercase tracking-wider">Timeline</CardTitle>
            </CardHeader>
            <CardContent>
              {timeline.length === 0 ? (
                <p className="text-xs text-muted-foreground">No timeline entries</p>
              ) : (
                <div className="relative pl-4 border-l-2 border-border/50 space-y-4">
                  {timeline.sort((a, b) => b.date?.localeCompare(a.date)).map(note => (
                    <div key={note.id} className="relative">
                      <div className="absolute -left-[21px] w-2.5 h-2.5 bg-primary/30 rounded-full border-2 border-background" />
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wider">{moment(note.date).format('D MMM YYYY')}</p>
                      <p className="text-sm mt-0.5">{note.summary}</p>
                      {note.action_taken && <p className="text-xs text-muted-foreground mt-0.5">Action: {note.action_taken}</p>}
                      {note.next_step && <p className="text-xs text-muted-foreground">Next: {note.next_step}</p>}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}