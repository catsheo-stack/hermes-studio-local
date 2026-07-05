import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import StatusBadge from '@/components/shared/StatusBadge';
import { Building2, Search, Bed, Bath, Car, ArrowRight } from 'lucide-react';

const CAMPAIGN_FILTERS = ['all', 'listed', 'pre_market', 'under_offer', 'sold', 'not_listed'];

export default function Properties() {
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [campaignFilter, setCampaignFilter] = useState('all');

  useEffect(() => {
    base44.entities.Property.list('-created_date', 50)
      .then(setProperties)
      .finally(() => setLoading(false));
  }, []);

  const filtered = properties.filter(p => {
    const matchesSearch = !search || p.address?.toLowerCase().includes(search.toLowerCase());
    const matchesCampaign = campaignFilter === 'all' || p.campaign_status === campaignFilter;
    return matchesSearch && matchesCampaign;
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
        <h1 className="text-2xl font-heading font-semibold">Properties</h1>
        <p className="text-sm text-muted-foreground mt-1">{properties.length} properties managed</p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search properties..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
        <div className="flex gap-2 flex-wrap">
          {CAMPAIGN_FILTERS.map(f => (
            <Button key={f} variant={campaignFilter === f ? 'default' : 'outline'} size="sm" onClick={() => setCampaignFilter(f)} className="text-xs capitalize">
              {f === 'all' ? 'All' : f.replace(/_/g, ' ')}
            </Button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <Card className="border-0 shadow-sm">
          <CardContent className="py-12 text-center">
            <Building2 className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-muted-foreground">No properties found</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(property => (
            <Link key={property.id} to={`/properties/${property.id}`}>
              <Card className="border-0 shadow-sm hover:shadow-md transition-all duration-200 group cursor-pointer h-full">
                <CardContent className="p-5">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-medium text-sm truncate">{property.address}</h3>
                      {property.property_type && (
                        <p className="text-xs text-muted-foreground mt-0.5 capitalize">{property.property_type}</p>
                      )}
                    </div>
                    <StatusBadge status={property.campaign_status} />
                  </div>

                  <div className="flex items-center gap-4 text-xs text-muted-foreground mb-3">
                    {property.bedrooms != null && (
                      <span className="flex items-center gap-1"><Bed className="w-3 h-3" /> {property.bedrooms}</span>
                    )}
                    {property.bathrooms != null && (
                      <span className="flex items-center gap-1"><Bath className="w-3 h-3" /> {property.bathrooms}</span>
                    )}
                    {property.car_spaces != null && (
                      <span className="flex items-center gap-1"><Car className="w-3 h-3" /> {property.car_spaces}</span>
                    )}
                  </div>

                  {(property.price_range_low || property.price_range_high) && (
                    <p className="text-sm font-medium">
                      ${property.price_range_low?.toLocaleString()} – ${property.price_range_high?.toLocaleString()}
                    </p>
                  )}

                  <div className="flex justify-end mt-2">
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