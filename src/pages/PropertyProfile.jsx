import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useParams, Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import StatusBadge from '@/components/shared/StatusBadge';
import { formatRole, formatWorkflowType, formatStage } from '@/lib/formatters';
import { ArrowLeft, Bed, Bath, Car, DollarSign, Building2, User, Key, FileText } from 'lucide-react';
import moment from 'moment';
import DocumentsSection from '@/components/shared/DocumentsSection';
import PropertyKnowledgeSection from '@/components/property/PropertyKnowledgeSection';

export default function PropertyProfile() {
  const { id } = useParams();
  const [property, setProperty] = useState(null);
  const [contacts, setContacts] = useState([]);
  const [workflows, setWorkflows] = useState([]);
  const [timeline, setTimeline] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      base44.entities.Property.get(id),
      base44.entities.Contact.list('-created_date', 50),
      base44.entities.Workflow.filter({ linked_property_id: id }),
      base44.entities.TimelineNote.filter({ linked_property_id: id }),
      base44.entities.Task.filter({ linked_property_id: id }),
    ]).then(([p, c, w, tl, t]) => {
      setProperty(p);
      const linkedIds = p.linked_contact_ids || [];
      setContacts(c.filter(contact => linkedIds.includes(contact.id)));
      setWorkflows(w);
      setTimeline(tl);
      setTasks(t);
    }).finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-6 h-6 border-2 border-muted-foreground/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  if (!property) {
    return (
      <div className="text-center py-16">
        <p className="text-muted-foreground">Property not found</p>
        <Link to="/properties"><Button variant="outline" size="sm" className="mt-4">Back to Properties</Button></Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link to="/properties" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
        <ArrowLeft className="w-4 h-4" /> Back to Properties
      </Link>

      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold">{property.address}</h1>
          <div className="flex items-center gap-3 mt-2 flex-wrap">
            <StatusBadge status={property.campaign_status} />
            {property.property_type && <span className="text-sm text-muted-foreground capitalize">{property.property_type}</span>}
            {property.property_id && <span className="text-sm text-muted-foreground">ID: {property.property_id}</span>}
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Left - Property Facts */}
        <div className="space-y-4">
          <Card className="border-0 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-body font-semibold text-muted-foreground uppercase tracking-wider">Property Facts</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="grid grid-cols-3 gap-3">
                {property.bedrooms != null && (
                  <div className="text-center p-3 bg-muted/30 rounded-lg">
                    <Bed className="w-4 h-4 mx-auto mb-1 text-muted-foreground" />
                    <p className="font-semibold">{property.bedrooms}</p>
                    <p className="text-[10px] text-muted-foreground">Beds</p>
                  </div>
                )}
                {property.bathrooms != null && (
                  <div className="text-center p-3 bg-muted/30 rounded-lg">
                    <Bath className="w-4 h-4 mx-auto mb-1 text-muted-foreground" />
                    <p className="font-semibold">{property.bathrooms}</p>
                    <p className="text-[10px] text-muted-foreground">Baths</p>
                  </div>
                )}
                {property.car_spaces != null && (
                  <div className="text-center p-3 bg-muted/30 rounded-lg">
                    <Car className="w-4 h-4 mx-auto mb-1 text-muted-foreground" />
                    <p className="font-semibold">{property.car_spaces}</p>
                    <p className="text-[10px] text-muted-foreground">Cars</p>
                  </div>
                )}
              </div>
              {(property.price_range_low || property.price_range_high) && (
                <div className="flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-muted-foreground" />
                  <span>${property.price_range_low?.toLocaleString()} – ${property.price_range_high?.toLocaleString()}</span>
                </div>
              )}
              {property.key_number && (
                <div className="flex items-center gap-2">
                  <Key className="w-4 h-4 text-muted-foreground" />
                  <span>Key: {property.key_number}</span>
                </div>
              )}
              {property.lease_status && (
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-muted-foreground" />
                  <span>Lease: {property.lease_status.replace(/_/g, ' ')}</span>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-0 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-body font-semibold text-muted-foreground uppercase tracking-wider">Outgoings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {property.rent_per_week && <div className="flex justify-between"><span className="text-muted-foreground">Rent</span><span className="font-medium">${property.rent_per_week}/wk</span></div>}
              {property.council_rates && <div className="flex justify-between"><span className="text-muted-foreground">Council Rates</span><span className="font-medium">${property.council_rates?.toLocaleString()}/yr</span></div>}
              {property.water_rates && <div className="flex justify-between"><span className="text-muted-foreground">Water Rates</span><span className="font-medium">${property.water_rates?.toLocaleString()}/yr</span></div>}
              {property.owners_corp_fees && <div className="flex justify-between"><span className="text-muted-foreground">Owners Corp</span><span className="font-medium">${property.owners_corp_fees?.toLocaleString()}/yr</span></div>}
            </CardContent>
          </Card>

          {/* Linked Contacts */}
          <Card className="border-0 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-body font-semibold text-muted-foreground uppercase tracking-wider">Linked Contacts</CardTitle>
            </CardHeader>
            <CardContent>
              {contacts.length === 0 ? (
                <p className="text-xs text-muted-foreground">No linked contacts</p>
              ) : (
                <div className="space-y-2">
                  {contacts.map(c => (
                    <Link key={c.id} to={`/contacts/${c.id}`} className="flex items-center gap-2 text-sm hover:text-primary transition-colors">
                      <User className="w-3.5 h-3.5 text-muted-foreground" />
                      <span>{c.full_name}</span>
                      <span className="text-xs text-muted-foreground">· {formatRole(c.role)}</span>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <DocumentsSection propertyId={id} />
          <PropertyKnowledgeSection propertyId={id} />
        </div>

        {/* Middle - Workflows & Tasks */}
        <div className="space-y-4">
          <Card className="border-0 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-body font-semibold text-muted-foreground uppercase tracking-wider">Active Workflows</CardTitle>
            </CardHeader>
            <CardContent>
              {workflows.length === 0 ? (
                <p className="text-xs text-muted-foreground">No workflows</p>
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
                        <p className="text-sm truncate">{t.title}</p>
                        <p className="text-xs text-muted-foreground">{t.due_date ? moment(t.due_date).format('D MMM') : 'No date'}</p>
                      </div>
                      <StatusBadge status={t.status} />
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right - Timeline */}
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
  );
}