import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import PriorityBadge from '@/components/shared/PriorityBadge';
import StatusBadge from '@/components/shared/StatusBadge';
import { formatRole, formatWorkflowType, truncate } from '@/lib/formatters';
import {
  AlertTriangle, FileCheck, Phone, Building2, Scale, Star,
  PauseCircle, Flame, Clock, ArrowRight, Calendar
} from 'lucide-react';
import moment from 'moment';

function DashboardCard({ title, icon: Icon, count, color, children }) {
  return (
    <Card className="border-0 shadow-sm hover:shadow-md transition-shadow duration-200">
      <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-sm font-body font-medium text-muted-foreground">{title}</CardTitle>
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${color}`}>
          <Icon className="w-4 h-4" />
        </div>
      </CardHeader>
      <CardContent>
        {count !== undefined && <p className="text-2xl font-heading font-semibold mb-3">{count}</p>}
        {children}
      </CardContent>
    </Card>
  );
}

function TaskRow({ task, contacts }) {
  const contact = contacts.find(c => c.id === task.linked_contact_id);
  return (
    <Link to={`/contacts/${task.linked_contact_id || ''}`} className="flex items-center gap-3 py-2.5 px-1 hover:bg-muted/50 rounded-md transition-colors group">
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{task.title}</p>
        <p className="text-xs text-muted-foreground">
          {contact?.full_name || 'Unlinked'} {task.due_date && `· Due ${moment(task.due_date).format('D MMM')}`}
        </p>
      </div>
      <PriorityBadge priority={task.priority} />
      <ArrowRight className="w-3.5 h-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
    </Link>
  );
}

function DraftRow({ draft, contacts }) {
  const contact = contacts.find(c => c.id === draft.linked_contact_id);
  return (
    <Link to="/drafts" className="flex items-center gap-3 py-2.5 px-1 hover:bg-muted/50 rounded-md transition-colors group">
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{truncate(draft.original_email_summary, 50)}</p>
        <p className="text-xs text-muted-foreground">
          {contact?.full_name || 'Unknown'} · {formatWorkflowType(draft.workflow_type)}
        </p>
      </div>
      <StatusBadge status={draft.status} />
      <ArrowRight className="w-3.5 h-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
    </Link>
  );
}

export default function Home() {
  const [tasks, setTasks] = useState([]);
  const [drafts, setDrafts] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [workflows, setWorkflows] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      base44.entities.Task.list('-created_date', 50),
      base44.entities.DraftApproval.list('-created_date', 50),
      base44.entities.Reminder.list('-created_date', 50),
      base44.entities.Contact.list('-created_date', 50),
      base44.entities.Workflow.list('-created_date', 50),
    ]).then(([t, d, r, c, w]) => {
      setTasks(t);
      setDrafts(d);
      setReminders(r);
      setContacts(c);
      setWorkflows(w);
    }).finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-6 h-6 border-2 border-muted-foreground/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  const today = moment().format('YYYY-MM-DD');
  const urgentTasks = tasks.filter(t => t.priority === 'high' && t.status !== 'completed');
  const pendingDrafts = drafts.filter(d => d.status === 'pending');
  const todayFollowUps = tasks.filter(t => t.due_date === today && t.status !== 'completed');
  const inspections = tasks.filter(t => t.task_type === 'inspection' && t.status !== 'completed');
  const settlements = tasks.filter(t => t.task_type === 'settlement' && t.status !== 'completed');
  const reviewRequests = tasks.filter(t => t.task_type === 'review_request' && t.status !== 'completed');
  const pausedSellers = workflows.filter(w => w.workflow_type === 'seller_journey' && w.status === 'paused');
  const hotBuyers = workflows.filter(w => w.workflow_type === 'buyer_journey' && w.urgency === 'high' && w.status === 'active');
  const overdueReminders = reminders.filter(r => r.date < today && r.status === 'pending');

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl md:text-3xl font-heading font-semibold tracking-tight">Good {moment().hour() < 12 ? 'morning' : moment().hour() < 17 ? 'afternoon' : 'evening'}</h1>
        <p className="text-muted-foreground mt-1">{moment().format('dddd, D MMMM YYYY')} · {urgentTasks.length} urgent items need attention</p>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <DashboardCard title="Urgent Tasks" icon={AlertTriangle} count={urgentTasks.length} color="bg-red-50 text-red-600" />
        <DashboardCard title="Drafts Awaiting" icon={FileCheck} count={pendingDrafts.length} color="bg-amber-50 text-amber-600" />
        <DashboardCard title="Active Workflows" icon={Building2} count={workflows.filter(w => w.status === 'active').length} color="bg-blue-50 text-blue-600" />
        <DashboardCard title="Overdue Reminders" icon={Clock} count={overdueReminders.length} color="bg-orange-50 text-orange-600" />
      </div>

      {/* Main grid */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Urgent Tasks */}
        <Card className="border-0 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-base font-heading">Today's Urgent Tasks</CardTitle>
            <Link to="/calendar" className="text-xs text-muted-foreground hover:text-foreground transition-colors">View all →</Link>
          </CardHeader>
          <CardContent>
            {urgentTasks.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">No urgent tasks right now</p>
            ) : (
              <div className="divide-y divide-border/50">
                {urgentTasks.slice(0, 5).map(task => (
                  <TaskRow key={task.id} task={task} contacts={contacts} />
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Drafts Awaiting Approval */}
        <Card className="border-0 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-base font-heading">Drafts Awaiting Approval</CardTitle>
            <Link to="/drafts" className="text-xs text-muted-foreground hover:text-foreground transition-colors">View all →</Link>
          </CardHeader>
          <CardContent>
            {pendingDrafts.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">All drafts reviewed</p>
            ) : (
              <div className="divide-y divide-border/50">
                {pendingDrafts.slice(0, 5).map(draft => (
                  <DraftRow key={draft.id} draft={draft} contacts={contacts} />
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Hot Buyers */}
        <Card className="border-0 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-base font-heading flex items-center gap-2">
              <Flame className="w-4 h-4 text-orange-500" /> Hot Buyers
            </CardTitle>
          </CardHeader>
          <CardContent>
            {hotBuyers.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">No hot buyers currently</p>
            ) : (
              <div className="divide-y divide-border/50">
                {hotBuyers.map(w => {
                  const contact = contacts.find(c => c.id === w.linked_contact_id);
                  return (
                    <Link key={w.id} to={`/contacts/${w.linked_contact_id || ''}`} className="flex items-center gap-3 py-2.5 px-1 hover:bg-muted/50 rounded-md transition-colors">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium">{contact?.full_name || 'Unknown'}</p>
                        <p className="text-xs text-muted-foreground">{w.stage} · {w.next_action}</p>
                      </div>
                      <PriorityBadge priority="high" />
                    </Link>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Paused Sellers */}
        <Card className="border-0 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-base font-heading flex items-center gap-2">
              <PauseCircle className="w-4 h-4 text-slate-500" /> Paused Sellers
            </CardTitle>
          </CardHeader>
          <CardContent>
            {pausedSellers.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">No paused sellers</p>
            ) : (
              <div className="divide-y divide-border/50">
                {pausedSellers.map(w => {
                  const contact = contacts.find(c => c.id === w.linked_contact_id);
                  return (
                    <Link key={w.id} to={`/contacts/${w.linked_contact_id || ''}`} className="flex items-center gap-3 py-2.5 px-1 hover:bg-muted/50 rounded-md transition-colors">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium">{contact?.full_name || 'Unknown'}</p>
                        <p className="text-xs text-muted-foreground">{w.stage} · Reconnect {w.reminder_date ? moment(w.reminder_date).format('D MMM') : 'TBD'}</p>
                      </div>
                      <StatusBadge status="paused" />
                    </Link>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}