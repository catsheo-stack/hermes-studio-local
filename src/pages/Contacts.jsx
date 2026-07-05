import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import StatusBadge from '@/components/shared/StatusBadge';
import { formatRole, formatPersona } from '@/lib/formatters';
import { Users, Search, Mail, Phone, ArrowRight } from 'lucide-react';

const ROLE_FILTERS = ['all', 'buyer', 'seller', 'landlord', 'tenant', 'conveyancer', 'property_manager', 'past_client'];

export default function Contacts() {
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');

  useEffect(() => {
    base44.entities.Contact.list('-created_date', 50)
      .then(setContacts)
      .finally(() => setLoading(false));
  }, []);

  const filtered = contacts.filter(c => {
    const matchesSearch = !search || c.full_name?.toLowerCase().includes(search.toLowerCase()) || c.email?.toLowerCase().includes(search.toLowerCase());
    const matchesRole = roleFilter === 'all' || c.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-6 h-6 border-2 border-muted-foreground/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-semibold">Contacts</h1>
        <p className="text-sm text-muted-foreground mt-1">{contacts.length} contacts in your network</p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search contacts..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
        <div className="flex gap-2 flex-wrap">
          {ROLE_FILTERS.map(r => (
            <Button key={r} variant={roleFilter === r ? 'default' : 'outline'} size="sm" onClick={() => setRoleFilter(r)} className="text-xs capitalize">
              {r === 'all' ? 'All' : formatRole(r)}
            </Button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <Card className="border-0 shadow-sm">
          <CardContent className="py-12 text-center">
            <Users className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-muted-foreground">No contacts found</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(contact => (
            <Link key={contact.id} to={`/contacts/${contact.id}`}>
              <Card className="border-0 shadow-sm hover:shadow-md transition-all duration-200 group cursor-pointer h-full">
                <CardContent className="p-5">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h3 className="font-medium text-sm">{contact.full_name}</h3>
                      <p className="text-xs text-muted-foreground mt-0.5">{formatRole(contact.role)}</p>
                    </div>
                    <StatusBadge status={contact.relationship_status} />
                  </div>
                  {contact.persona && contact.persona !== 'unknown' && (
                    <p className="text-xs text-muted-foreground mb-3">{formatPersona(contact.persona)}</p>
                  )}
                  <div className="space-y-1.5 text-xs text-muted-foreground">
                    {contact.email && (
                      <div className="flex items-center gap-2">
                        <Mail className="w-3 h-3" />
                        <span className="truncate">{contact.email}</span>
                      </div>
                    )}
                    {contact.phone && (
                      <div className="flex items-center gap-2">
                        <Phone className="w-3 h-3" />
                        <span>{contact.phone}</span>
                      </div>
                    )}
                  </div>
                  <div className="flex justify-end mt-3">
                    <ArrowRight className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}