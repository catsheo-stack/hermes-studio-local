import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import PriorityBadge from '@/components/shared/PriorityBadge';
import StatusBadge from '@/components/shared/StatusBadge';
import ConfidenceScore from '@/components/shared/ConfidenceScore';
import { formatWorkflowType, formatStage } from '@/lib/formatters';
import { Columns3, User, Building2, Calendar, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import moment from 'moment';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';

const WORKFLOW_GROUPS = [
  { key: 'buyer_journey', label: 'Buyer Journey', color: 'border-t-blue-400' },
  { key: 'seller_journey', label: 'Seller Journey', color: 'border-t-purple-400' },
  { key: 'settlement_journey', label: 'Settlement', color: 'border-t-emerald-400' },
  { key: 'property_access', label: 'Property Access', color: 'border-t-amber-400' },
  { key: 'internal_operations', label: 'Internal Ops', color: 'border-t-slate-400' },
  { key: 'client_care', label: 'Client Care', color: 'border-t-pink-400' },
];

function WorkflowCard({ workflow, contacts, properties }) {
  const contact = contacts.find(c => c.id === workflow.linked_contact_id);
  const property = properties.find(p => p.id === workflow.linked_property_id);

  return (
    <Card className="border-0 shadow-sm hover:shadow-md transition-all duration-200 mb-3">
      <CardContent className="p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-primary/70 uppercase tracking-wider">{formatStage(workflow.stage)}</span>
          <PriorityBadge priority={workflow.urgency} />
        </div>

        {contact && (
          <Link to={`/contacts/${contact.id}`} className="flex items-center gap-1.5 text-sm font-medium hover:text-primary transition-colors mb-1">
            <User className="w-3 h-3 text-muted-foreground" />
            {contact.full_name}
          </Link>
        )}

        {property && (
          <Link to={`/properties/${property.id}`} className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary transition-colors mb-2">
            <Building2 className="w-3 h-3" />
            {property.address}
          </Link>
        )}

        {workflow.next_action && (
          <p className="text-xs bg-muted/50 rounded px-2 py-1 mt-2">{workflow.next_action}</p>
        )}

        <div className="flex items-center justify-between mt-3 pt-2 border-t border-border/30">
          <div className="flex items-center gap-2">
            <StatusBadge status={workflow.status} />
            {workflow.confidence_score != null && <ConfidenceScore score={workflow.confidence_score} />}
          </div>
          {workflow.reminder_date && (
            <span className="text-[10px] text-muted-foreground flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              {moment(workflow.reminder_date).format('D MMM')}
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export default function WorkflowBoard() {
  const [workflows, setWorkflows] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeGroup, setActiveGroup] = useState(null);

  useEffect(() => {
    Promise.all([
      base44.entities.Workflow.list('-created_date', 50),
      base44.entities.Contact.list('-created_date', 50),
      base44.entities.Property.list('-created_date', 50),
    ]).then(([w, c, p]) => {
      setWorkflows(w);
      setContacts(c);
      setProperties(p);
    }).finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-6 h-6 border-2 border-muted-foreground/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  const displayedGroups = activeGroup
    ? WORKFLOW_GROUPS.filter(g => g.key === activeGroup)
    : WORKFLOW_GROUPS;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-semibold">Workflow Board</h1>
        <p className="text-sm text-muted-foreground mt-1">{workflows.length} active workflows</p>
      </div>

      <div className="flex gap-2 flex-wrap">
        <Button variant={!activeGroup ? 'default' : 'outline'} size="sm" onClick={() => setActiveGroup(null)} className="text-xs">
          All Journeys
        </Button>
        {WORKFLOW_GROUPS.map(g => (
          <Button
            key={g.key}
            variant={activeGroup === g.key ? 'default' : 'outline'}
            size="sm"
            onClick={() => setActiveGroup(g.key)}
            className="text-xs"
          >
            {g.label}
          </Button>
        ))}
      </div>

      <ScrollArea className="w-full">
        <div className="flex gap-4 pb-4" style={{ minWidth: `${displayedGroups.length * 320}px` }}>
          {displayedGroups.map(group => {
            const groupWorkflows = workflows.filter(w => w.workflow_type === group.key);
            return (
              <div key={group.key} className="min-w-[300px] flex-1">
                <Card className={`border-0 shadow-sm border-t-4 ${group.color}`}>
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-sm font-body font-semibold">{group.label}</CardTitle>
                      <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">{groupWorkflows.length}</span>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-0 max-h-[600px] overflow-y-auto">
                    {groupWorkflows.length === 0 ? (
                      <p className="text-xs text-muted-foreground text-center py-4">No active workflows</p>
                    ) : (
                      groupWorkflows.map(w => (
                        <WorkflowCard key={w.id} workflow={w} contacts={contacts} properties={properties} />
                      ))
                    )}
                  </CardContent>
                </Card>
              </div>
            );
          })}
        </div>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>
    </div>
  );
}