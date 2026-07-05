import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import PriorityBadge from '@/components/shared/PriorityBadge';
import StatusBadge from '@/components/shared/StatusBadge';
import { formatRole } from '@/lib/formatters';
import { Calendar, List, ChevronLeft, ChevronRight, Clock, User, Building2 } from 'lucide-react';
import moment from 'moment';
import CalendarEventSheet from '@/components/shared/CalendarEventSheet';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'This Week' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'waiting_client', label: 'Waiting on Client' },
  { key: 'waiting_internal', label: 'Waiting on Team' },
];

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

const REMINDER_TYPE_COLORS = {
  buyer_follow_up: 'border-l-blue-400',
  seller_follow_up: 'border-l-purple-400',
  inspection: 'border-l-amber-400',
  settlement: 'border-l-emerald-400',
  deposit_deadline: 'border-l-red-400',
  price_review: 'border-l-orange-400',
  review_request: 'border-l-pink-400',
  lease_decision: 'border-l-cyan-400',
  sale_decision: 'border-l-indigo-400',
  general: 'border-l-slate-400',
};

export default function CalendarView() {
  const [reminders, setReminders] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [view, setView] = useState('list');
  const [currentMonth, setCurrentMonth] = useState(moment());
  const [workflows, setWorkflows] = useState([]);
  const [selectedItem, setSelectedItem] = useState(null);

  const fetchData = async () => {
    const [r, t, c, p, w] = await Promise.all([
      base44.entities.Reminder.list('-date', 50),
      base44.entities.Task.list('-due_date', 50),
      base44.entities.Contact.list('-created_date', 50),
      base44.entities.Property.list('-created_date', 50),
      base44.entities.Workflow.list('-created_date', 50),
    ]);
    setReminders(r);
    setTasks(t);
    setContacts(c);
    setProperties(p);
    setWorkflows(w);
  };

  useEffect(() => {
    fetchData().finally(() => setLoading(false));
  }, []);

  const today = moment().format('YYYY-MM-DD');
  const weekEnd = moment().endOf('week').format('YYYY-MM-DD');

  const allItems = [
    ...reminders.map(r => ({ ...r, itemType: 'reminder', itemDate: r.date })),
    ...tasks.filter(t => t.due_date).map(t => ({ ...t, itemType: 'task', itemDate: t.due_date })),
  ].sort((a, b) => (a.itemDate || '').localeCompare(b.itemDate || ''));

  const filteredItems = allItems.filter(item => {
    if (filter === 'today') return item.itemDate === today;
    if (filter === 'week') return item.itemDate >= today && item.itemDate <= weekEnd;
    if (filter === 'overdue') return item.itemDate < today && (item.status === 'pending' || item.status === 'in_progress');
    if (filter === 'upcoming') return item.itemDate > today;
    if (filter === 'waiting_client') return item.status === 'pending' && item.itemType === 'reminder';
    if (filter === 'waiting_internal') return item.itemType === 'task' && item.status === 'pending';
    return true;
  });

  const getContact = (id) => contacts.find(c => c.id === id);
  const getProperty = (id) => properties.find(p => p.id === id);

  // Calendar grid
  const startOfMonth = currentMonth.clone().startOf('month');
  const endOfMonth = currentMonth.clone().endOf('month');
  const startDay = startOfMonth.clone().startOf('week');
  const endDay = endOfMonth.clone().endOf('week');
  const calendarDays = [];
  const day = startDay.clone();
  while (day.isSameOrBefore(endDay)) {
    calendarDays.push(day.clone());
    day.add(1, 'day');
  }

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
          <h1 className="text-2xl font-heading font-semibold">Calendar & Reminders</h1>
          <p className="text-sm text-muted-foreground mt-1">{allItems.length} items scheduled</p>
        </div>
        <div className="flex gap-2">
          <Button variant={view === 'list' ? 'default' : 'outline'} size="sm" onClick={() => setView('list')}>
            <List className="w-4 h-4 mr-1.5" /> List
          </Button>
          <Button variant={view === 'calendar' ? 'default' : 'outline'} size="sm" onClick={() => setView('calendar')}>
            <Calendar className="w-4 h-4 mr-1.5" /> Calendar
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-2 flex-wrap">
        {FILTERS.map(f => (
          <Button key={f.key} variant={filter === f.key ? 'default' : 'outline'} size="sm" onClick={() => setFilter(f.key)} className="text-xs">
            {f.label}
          </Button>
        ))}
      </div>

      {view === 'list' ? (
        <div className="space-y-2">
          {filteredItems.length === 0 ? (
            <Card className="border-0 shadow-sm">
              <CardContent className="py-12 text-center">
                <Clock className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
                <p className="text-muted-foreground">No items for this filter</p>
              </CardContent>
            </Card>
          ) : (
            filteredItems.map(item => {
              const contact = getContact(item.linked_contact_id);
              const property = getProperty(item.linked_property_id);
              const isOverdue = item.itemDate < today && (item.status === 'pending' || item.status === 'in_progress');
              return (
                <Card key={`${item.itemType}-${item.id}`} className={`border-0 shadow-sm border-l-4 cursor-pointer hover:shadow-md transition-shadow ${item.itemType === 'reminder' ? (REMINDER_TYPE_COLORS[item.reminder_type] || 'border-l-slate-300') : 'border-l-primary/30'}`} onClick={() => setSelectedItem(item)}>
                  <CardContent className="p-4 flex items-center gap-4">
                    <div className="text-center min-w-[48px]">
                      <p className={`text-lg font-heading font-semibold ${isOverdue ? 'text-destructive' : ''}`}>{moment(item.itemDate).format('D')}</p>
                      <p className="text-[10px] text-muted-foreground uppercase">{moment(item.itemDate).format('MMM')}</p>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium">
                        {item.itemType === 'reminder'
                          ? (REMINDER_TYPE_LABELS[item.reminder_type] || item.reminder_type)
                          : item.title
                        }
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {item.note || item.description || item.suggested_action || ''}
                        {contact && ` · ${contact.full_name}`}
                        {property && ` · ${property.address}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {item.priority && <PriorityBadge priority={item.priority} />}
                      <StatusBadge status={item.status} />
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      ) : (
        /* Calendar View */
        <Card className="border-0 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-4">
            <Button variant="ghost" size="sm" onClick={() => setCurrentMonth(prev => prev.clone().subtract(1, 'month'))}>
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <CardTitle className="text-lg font-heading">{currentMonth.format('MMMM YYYY')}</CardTitle>
            <Button variant="ghost" size="sm" onClick={() => setCurrentMonth(prev => prev.clone().add(1, 'month'))}>
              <ChevronRight className="w-4 h-4" />
            </Button>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-7 gap-px">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
                <div key={d} className="text-[10px] font-semibold text-muted-foreground text-center py-2 uppercase tracking-wider">{d}</div>
              ))}
              {calendarDays.map((d, i) => {
                const dateStr = d.format('YYYY-MM-DD');
                const dayItems = allItems.filter(item => item.itemDate === dateStr);
                const isToday = dateStr === today;
                const isCurrentMonth = d.month() === currentMonth.month();
                return (
                  <div key={i} className={`min-h-[80px] p-1 border border-border/30 rounded-sm ${isCurrentMonth ? '' : 'opacity-30'} ${isToday ? 'bg-primary/5' : ''}`}>
                    <p className={`text-xs font-medium mb-1 ${isToday ? 'text-primary font-bold' : 'text-muted-foreground'}`}>{d.format('D')}</p>
                    {dayItems.slice(0, 3).map((item, idx) => (
                      <div key={idx} className={`text-[9px] px-1 py-0.5 rounded mb-0.5 truncate cursor-pointer hover:opacity-70 transition-opacity min-h-[20px] ${item.itemType === 'reminder' ? 'bg-amber-50 text-amber-700' : 'bg-blue-50 text-blue-700'}`} onClick={() => setSelectedItem(item)}>
                        {item.title || REMINDER_TYPE_LABELS[item.reminder_type] || 'Item'}
                      </div>
                    ))}
                    {dayItems.length > 3 && <p className="text-[9px] text-muted-foreground">+{dayItems.length - 3} more</p>}
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      <CalendarEventSheet
        item={selectedItem}
        contacts={contacts}
        properties={properties}
        workflows={workflows}
        tasks={tasks}
        onClose={() => setSelectedItem(null)}
        onUpdate={fetchData}
      />
    </div>
  );
}