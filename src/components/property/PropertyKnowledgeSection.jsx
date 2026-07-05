import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { getKnowledgeForProperty } from '@/lib/propertyKnowledgeService';
import { aggregateFinancialItems } from '@/lib/propertyExtractionEngine';
import { Link } from 'react-router-dom';
import { BookOpen, FileText, AlertTriangle, CheckCircle } from 'lucide-react';
import moment from 'moment';

const formatEnum = (val) => (val ? val.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : '—');

const STATUS_STYLES = {
  pending_review: 'bg-amber-50 text-amber-700 border-amber-200',
  verified: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  needs_manual_check: 'bg-blue-50 text-blue-700 border-blue-200',
  rejected: 'bg-red-50 text-red-700 border-red-200',
};

function displayMoney(val) {
  return val != null ? `$${Number(val).toLocaleString()}` : 'Not found';
}
function displayDate(val) {
  return val ? moment(val).format('D MMM YYYY') : 'Not found';
}

function safeParse(str) {
  if (!str) return [];
  try {
    const v = JSON.parse(str);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export default function PropertyKnowledgeSection({ propertyId }) {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getKnowledgeForProperty(propertyId)
      .then(setRecords)
      .finally(() => setLoading(false));
  }, [propertyId]);

  return (
    <Card className="border-0 shadow-sm">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-body font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
          <BookOpen className="w-3.5 h-3.5" /> Property Knowledge
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {loading ? (
          <div className="flex justify-center py-4">
            <div className="w-5 h-5 border-2 border-muted-foreground/30 border-t-primary rounded-full animate-spin" />
          </div>
        ) : records.length === 0 ? (
          <p className="text-xs text-muted-foreground">No property knowledge uploaded yet.</p>
        ) : (
          records.map((rec) => {
            const financialItems = safeParse(rec.financial_items_json);
            const aggregatedTotals = aggregateFinancialItems(financialItems);
            const warnings = safeParse(rec.extraction_warnings_json);
            const isVerified = rec.verification_status === 'verified';
            return (
              <div key={rec.id} className="p-3 bg-muted/30 rounded-lg space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                    <span className="text-xs font-medium truncate">{rec.uploaded_filename || formatEnum(rec.source_document_type)}</span>
                  </div>
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${STATUS_STYLES[rec.verification_status] || ''}`}>
                    {formatEnum(rec.verification_status)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="flex justify-between"><span className="text-muted-foreground">Owners Corp</span><span className="font-medium">{displayMoney(rec.owners_corporation_fees)}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Council Rates</span><span className="font-medium">{displayMoney(rec.council_rates)}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Water Rates</span><span className="font-medium">{displayMoney(rec.water_rates)}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Rental Est.</span><span className="font-medium">{displayMoney(rec.rental_estimate)}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Lease Expiry</span><span className="font-medium">{displayDate(rec.lease_expiry)}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Settlement</span><span className="font-medium">{displayDate(rec.settlement_date)}</span></div>
                </div>

                {aggregatedTotals.length > 0 && (
                  <div className="space-y-1 pt-1 border-t border-border/30">
                    {aggregatedTotals.map((total, idx) => (
                      <div key={idx} className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground capitalize">Total {(total.category || '').replace(/_/g, ' ')}</span>
                        <span className="font-semibold">{total.total_amount != null ? `$${total.total_amount.toLocaleString()}` : '—'} <span className="text-muted-foreground font-normal">({total.period})</span></span>
                      </div>
                    ))}
                  </div>
                )}

                {financialItems.length > 0 && (
                  <div className="space-y-1.5 pt-1 border-t border-border/30">
                    {financialItems.map((fi, idx) => (
                      <div key={idx} className="text-[11px]">
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground capitalize">{(fi.category || 'amount').replace(/_/g, ' ')}</span>
                          <span className="font-medium">{fi.amount != null ? `$${fi.amount}` : '—'} <span className="text-muted-foreground">({fi.period})</span></span>
                        </div>
                        {fi.source_text && <p className="text-muted-foreground/60 italic mt-0.5">"{fi.source_text}"</p>}
                      </div>
                    ))}
                  </div>
                )}

                {warnings.length > 0 && (
                  <div className="flex items-start gap-1.5 text-[11px] text-amber-700">
                    <AlertTriangle className="w-3 h-3 flex-shrink-0 mt-0.5" />
                    <span>{warnings.join('; ')}</span>
                  </div>
                )}

                {isVerified && (
                  <div className="flex items-center gap-1.5 text-[11px] text-emerald-700">
                    <CheckCircle className="w-3 h-3" />
                    <span>Verified — safe to use in replies</span>
                  </div>
                )}

                {rec.extracted_summary && (
                  <p className="text-[11px] text-muted-foreground pt-1 border-t border-border/30">{rec.extracted_summary}</p>
                )}
              </div>
            );
          })
        )}
        <Link to="/knowledge" className="text-xs text-primary hover:underline">Upload more documents →</Link>
      </CardContent>
    </Card>
  );
}