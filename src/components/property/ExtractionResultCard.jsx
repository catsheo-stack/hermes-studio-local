import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { DOCUMENT_TYPES, computeCorrections, aggregateFinancialItems } from '@/lib/propertyExtractionEngine';
import {
  Save, Edit3, CheckCircle, XCircle, AlertCircle, ChevronDown, ChevronRight,
  Building2, FileText, DollarSign, Calendar, Ruler, ShieldAlert, Brain,
  AlertTriangle, MapPin,
} from 'lucide-react';
import moment from 'moment';

const formatEnum = (val) => (val ? val.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : '—');

const STATUS_STYLES = {
  pending_review: 'bg-amber-50 text-amber-700 border-amber-200',
  verified: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  needs_manual_check: 'bg-blue-50 text-blue-700 border-blue-200',
  rejected: 'bg-red-50 text-red-700 border-red-200',
};

function safeParse(val) {
  if (!val) return [];
  if (Array.isArray(val)) return val;
  try {
    const v = JSON.parse(val);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

function displayValue(val, format) {
  if (val === null || val === undefined || val === '') return 'Not found';
  if (format === 'currency') return `$${Number(val).toLocaleString()}`;
  if (format === 'date') return moment(val).format('D MMM YYYY');
  if (format === 'size') return `${val} sqm`;
  return String(val);
}

function FactField({ label, value, format }) {
  const display = displayValue(value, format);
  const notFound = display === 'Not found';
  return (
    <div>
      <label className="text-xs text-muted-foreground">{label}</label>
      <div className={`text-sm font-medium mt-0.5 ${notFound ? 'text-muted-foreground/50 italic' : ''}`}>{display}</div>
    </div>
  );
}

function EditField({ label, children }) {
  return (
    <div>
      <label className="text-xs text-muted-foreground">{label}</label>
      <div className="mt-0.5">{children}</div>
    </div>
  );
}

export default function ExtractionResultCard({ record, isNew, onSaveToLog, onSaveEdits, onReview }) {
  const detectedAddresses = safeParse(record.detected_addresses || record.detected_property_addresses_json);
  const financialItems = safeParse(record.financial_items || record.financial_items_json);
  const missingFields = safeParse(record.missing_fields || record.missing_fields_json);
  const warnings = safeParse(record.warnings || record.extraction_warnings_json);
  const aggregatedTotals = aggregateFinancialItems(financialItems);

  const userTypedAddress = record.selected_property_address || record.property_address || '';
  const [selectedAddress, setSelectedAddress] = useState(userTypedAddress || (detectedAddresses[0]?.address || ''));
  const [addressSource, setAddressSource] = useState(userTypedAddress ? 'manual' : (detectedAddresses.length > 0 ? 'detected' : 'manual'));
  const [editMode, setEditMode] = useState(false);
  const [editData, setEditData] = useState({});
  const [saving, setSaving] = useState(false);
  const [savingToLog, setSavingToLog] = useState(false);
  const [showRaw, setShowRaw] = useState(false);

  const startEdit = () => {
    setEditData({ ...record, property_address: selectedAddress });
    setEditMode(true);
  };

  const handleSaveEdits = async () => {
    setSaving(true);
    try {
      const corrections = computeCorrections({ ...record, property_address: selectedAddress }, editData);
      await onSaveEdits(record.id, editData, corrections);
      setEditMode(false);
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    if (!selectedAddress.trim()) return;
    setSavingToLog(true);
    try {
      await onSaveToLog({
        ...record,
        property_address: selectedAddress,
        selected_property_address: selectedAddress,
      });
    } finally {
      setSavingToLog(false);
    }
  };

  const confidence = record.confidence_score;
  const confidenceColor = confidence >= 0.8 ? 'text-emerald-600' : confidence >= 0.6 ? 'text-amber-600' : 'text-red-600';

  return (
    <Card className="border-0 shadow-sm">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex-1 min-w-0">
            <CardTitle className="text-base font-heading flex items-center gap-2">
              <Building2 className="w-4 h-4 text-primary" />
              Extracted Property Facts
            </CardTitle>
            {record.extracted_summary && (
              <p className="text-sm text-muted-foreground mt-1 leading-relaxed">{record.extracted_summary}</p>
            )}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {!isNew && record.verification_status && (
              <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${STATUS_STYLES[record.verification_status] || ''}`}>
                {formatEnum(record.verification_status)}
              </span>
            )}
            {record.source_document_type && (
              <Badge variant="secondary" className="text-[10px]">{formatEnum(record.source_document_type)}</Badge>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Source document */}
        {record.uploaded_filename && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <FileText className="w-3.5 h-3.5" />
            <span>Source: {record.uploaded_filename}</span>
          </div>
        )}

        {/* Address selection (new records) */}
        {isNew && !editMode && (
          <div className="p-3 bg-primary/5 rounded-lg space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <MapPin className="w-3.5 h-3.5" /> Property Address
            </div>
            {detectedAddresses.length > 0 ? (
              <div className="space-y-1.5">
                {detectedAddresses.map((da, idx) => (
                  <label key={idx} className="flex items-start gap-2 text-sm cursor-pointer">
                    <input
                      type="radio"
                      name="address-select"
                      checked={selectedAddress === da.address && addressSource === 'detected'}
                      onChange={() => { setSelectedAddress(da.address); setAddressSource('detected'); }}
                      className="mt-1"
                    />
                    <div>
                      <span className="font-medium">{da.address}</span>
                      {da.confidence != null && (
                        <span className="text-xs text-muted-foreground ml-2">{Math.round(da.confidence * 100)}% confidence</span>
                      )}
                      {da.source_text && <p className="text-[11px] text-muted-foreground italic">"{da.source_text}"</p>}
                    </div>
                  </label>
                ))}
                <label className="flex items-center gap-2 text-sm cursor-pointer pt-1 border-t border-border/30">
                  <input
                    type="radio"
                    name="address-select"
                    checked={addressSource === 'manual'}
                    onChange={() => setAddressSource('manual')}
                  />
                  <span className="text-muted-foreground">Enter manually:</span>
                </label>
                {addressSource === 'manual' && (
                  <Input value={selectedAddress} onChange={(e) => setSelectedAddress(e.target.value)} placeholder="Enter property address" className="mt-1" />
                )}
              </div>
            ) : (
              <div className="space-y-1.5">
                <p className="text-xs text-amber-700 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" /> No address detected in the document.
                </p>
                <Input value={selectedAddress} onChange={(e) => setSelectedAddress(e.target.value)} placeholder="Enter property address manually" />
              </div>
            )}
          </div>
        )}

        {!editMode ? (
          <>
            {/* Financial items with full context */}
            {financialItems.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2 flex items-center gap-1.5">
                  <DollarSign className="w-3.5 h-3.5" /> Financial Items (source-based)
                </h4>
                <div className="space-y-2">
                  {financialItems.map((fi, idx) => (
                    <div key={idx} className="p-2.5 bg-muted/20 rounded-lg">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary" className="text-[10px] capitalize">{(fi.category || 'other').replace(/_/g, ' ')}</Badge>
                          <span className="text-sm font-semibold">{fi.amount != null ? `$${Number(fi.amount).toLocaleString()}` : '—'}</span>
                          <span className="text-xs text-muted-foreground">/ {fi.period || 'unknown'}</span>
                        </div>
                        {fi.requires_manual_verification && (
                          <span className="text-[10px] text-amber-700 flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" /> Needs verification
                          </span>
                        )}
                      </div>
                      {fi.source_text && <p className="text-[11px] text-muted-foreground italic mt-1">"{fi.source_text}"</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Aggregated totals */}
            {aggregatedTotals.length > 0 && (
              <div className="p-3 bg-primary/5 rounded-lg space-y-1.5">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-primary">Aggregated Totals</h4>
                {aggregatedTotals.map((total, idx) => (
                  <div key={idx} className="flex items-center justify-between text-sm">
                    <span className="capitalize text-muted-foreground">{(total.category || '').replace(/_/g, ' ')}</span>
                    <span className="font-semibold">
                      ${total.total_amount?.toLocaleString()}
                      <span className="text-muted-foreground font-normal ml-1">({total.period})</span>
                      {total.requires_manual_verification && (
                        <span className="text-amber-600 text-[10px] ml-1">⚠ verify</span>
                      )}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Financial summary (flat fields) */}
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2 flex items-center gap-1.5">
                <DollarSign className="w-3.5 h-3.5" /> Financial Summary
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-3 bg-muted/20 rounded-lg">
                <FactField label="Owners Corp Fees" value={record.owners_corporation_fees} format="currency" />
                <FactField label="Council Rates" value={record.council_rates} format="currency" />
                <FactField label="Water Rates" value={record.water_rates} format="currency" />
                <FactField label="Rental Estimate" value={record.rental_estimate} format="currency" />
              </div>
            </div>

            {/* Dates */}
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" /> Key Dates
              </h4>
              <div className="grid grid-cols-2 gap-4 p-3 bg-muted/20 rounded-lg">
                <FactField label="Lease Expiry" value={record.lease_expiry} format="date" />
                <FactField label="Settlement Date" value={record.settlement_date} format="date" />
              </div>
            </div>

            {/* Measurements */}
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2 flex items-center gap-1.5">
                <Ruler className="w-3.5 h-3.5" /> Measurements
              </h4>
              <div className="grid grid-cols-2 gap-4 p-3 bg-muted/20 rounded-lg">
                <FactField label="Land Size" value={record.land_size} format="size" />
                <FactField label="Building Size" value={record.building_size} format="size" />
              </div>
            </div>

            {/* Legal */}
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2 flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5" /> Legal & Planning
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-3 bg-muted/20 rounded-lg">
                <FactField label="Special Levies" value={record.special_levies} />
                <FactField label="Easements" value={record.easements} />
                <FactField label="Planning Overlay" value={record.planning_overlay} />
                <FactField label="Building Defects" value={record.building_defects} />
                <FactField label="Occupancy Status" value={record.occupancy_status} />
              </div>
            </div>

            {/* Missing fields */}
            {missingFields.length > 0 && (
              <div className="p-3 bg-muted/20 rounded-lg">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5" /> Missing Fields ({missingFields.length})
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {missingFields.map((f, idx) => (
                    <span key={idx} className="text-[10px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground">{f}</span>
                  ))}
                </div>
              </div>
            )}

            {/* Warnings */}
            {warnings.length > 0 && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg space-y-1">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-amber-700 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" /> Extraction Warnings
                </h4>
                {warnings.map((w, idx) => (
                  <p key={idx} className="text-xs text-amber-700">• {w}</p>
                ))}
              </div>
            )}

            {/* Confidence */}
            <div className="flex items-center gap-4 flex-wrap p-3 bg-muted/20 rounded-lg">
              <div className="flex items-center gap-1.5">
                <Brain className="w-3.5 h-3.5 text-muted-foreground" />
                <span className="text-xs text-muted-foreground">Confidence:</span>
                <span className={`text-sm font-semibold ${confidenceColor}`}>{confidence != null ? `${Math.round(confidence * 100)}%` : '—'}</span>
              </div>
            </div>

            {/* Metadata */}
            {!isNew && (
              <div className="flex items-center gap-4 text-[10px] text-muted-foreground pt-2 border-t border-border/30">
                {record.created_date && <span>Created: {moment(record.created_date).format('D MMM, h:mm a')}</span>}
                {record.reviewed_at && <span>Reviewed: {moment(record.reviewed_at).format('D MMM, h:mm a')}</span>}
                {record.property_match_status && <span>Property: {formatEnum(record.property_match_status)}</span>}
              </div>
            )}

            {/* Raw JSON */}
            {record.raw_extraction_json && (
              <div>
                <button onClick={() => setShowRaw(!showRaw)} className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors">
                  {showRaw ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                  Raw Extraction JSON
                </button>
                {showRaw && (
                  <pre className="mt-1 p-3 bg-muted/30 rounded-lg text-[10px] overflow-x-auto max-h-48 overflow-y-auto">{record.raw_extraction_json}</pre>
                )}
              </div>
            )}

            {/* Corrections indicator */}
            {record.user_corrections_json && record.user_corrections_json !== '' && record.user_corrections_json !== '{}' && (
              <div className="flex items-center gap-1.5 text-xs text-blue-600">
                <Edit3 className="w-3.5 h-3.5" />
                <span>User corrections applied</span>
              </div>
            )}

            {/* Action bar */}
            <div className="flex flex-wrap gap-2 pt-2 border-t border-border/30">
              {isNew ? (
                <Button onClick={handleSave} disabled={savingToLog || !selectedAddress.trim()} className="min-h-[48px] flex-1 min-w-[140px]">
                  {savingToLog ? (
                    <>
                      <div className="w-4 h-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin mr-2" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4 mr-1.5" /> Save to Knowledge Log
                    </>
                  )}
                </Button>
              ) : (
                <>
                  <Button variant="outline" onClick={startEdit} className="min-h-[48px] flex-1 min-w-[100px]">
                    <Edit3 className="w-4 h-4 mr-1.5" /> Edit
                  </Button>
                  <Button onClick={() => onReview(record.id, 'verified')} className="min-h-[48px] flex-1 min-w-[100px]">
                    <CheckCircle className="w-4 h-4 mr-1.5" /> Verify
                  </Button>
                  <Button variant="outline" onClick={() => onReview(record.id, 'needs_manual_check')} className="min-h-[48px] flex-1 min-w-[100px]">
                    <AlertCircle className="w-4 h-4 mr-1.5" /> Needs Check
                  </Button>
                  <Button variant="ghost" onClick={() => onReview(record.id, 'rejected')} className="min-h-[48px] text-destructive hover:text-destructive min-w-[100px]">
                    <XCircle className="w-4 h-4 mr-1.5" /> Reject
                  </Button>
                </>
              )}
            </div>
          </>
        ) : (
          /* Edit mode */
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <EditField label="Property Address">
                <Input value={editData.property_address || ''} onChange={(e) => setEditData({ ...editData, property_address: e.target.value })} />
              </EditField>
              <EditField label="Document Type">
                <select className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm" value={editData.document_type || 'other'} onChange={(e) => setEditData({ ...editData, document_type: e.target.value })}>
                  {DOCUMENT_TYPES.map((d) => <option key={d} value={d}>{formatEnum(d)}</option>)}
                </select>
              </EditField>
            </div>

            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Financial Details</h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <EditField label="Owners Corp Fees ($)">
                <Input type="number" value={editData.owners_corporation_fees ?? ''} onChange={(e) => setEditData({ ...editData, owners_corporation_fees: e.target.value ? Number(e.target.value) : null })} />
              </EditField>
              <EditField label="Council Rates ($)">
                <Input type="number" value={editData.council_rates ?? ''} onChange={(e) => setEditData({ ...editData, council_rates: e.target.value ? Number(e.target.value) : null })} />
              </EditField>
              <EditField label="Water Rates ($)">
                <Input type="number" value={editData.water_rates ?? ''} onChange={(e) => setEditData({ ...editData, water_rates: e.target.value ? Number(e.target.value) : null })} />
              </EditField>
              <EditField label="Rental Estimate ($/wk)">
                <Input type="number" value={editData.rental_estimate ?? ''} onChange={(e) => setEditData({ ...editData, rental_estimate: e.target.value ? Number(e.target.value) : null })} />
              </EditField>
            </div>

            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Key Dates</h4>
            <div className="grid grid-cols-2 gap-3">
              <EditField label="Lease Expiry">
                <Input type="date" value={editData.lease_expiry || ''} onChange={(e) => setEditData({ ...editData, lease_expiry: e.target.value })} />
              </EditField>
              <EditField label="Settlement Date">
                <Input type="date" value={editData.settlement_date || ''} onChange={(e) => setEditData({ ...editData, settlement_date: e.target.value })} />
              </EditField>
            </div>

            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Measurements</h4>
            <div className="grid grid-cols-2 gap-3">
              <EditField label="Land Size (sqm)">
                <Input type="number" value={editData.land_size ?? ''} onChange={(e) => setEditData({ ...editData, land_size: e.target.value ? Number(e.target.value) : null })} />
              </EditField>
              <EditField label="Building Size (sqm)">
                <Input type="number" value={editData.building_size ?? ''} onChange={(e) => setEditData({ ...editData, building_size: e.target.value ? Number(e.target.value) : null })} />
              </EditField>
            </div>

            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Legal & Planning</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <EditField label="Special Levies">
                <Input value={editData.special_levies || ''} onChange={(e) => setEditData({ ...editData, special_levies: e.target.value })} />
              </EditField>
              <EditField label="Easements">
                <Input value={editData.easements || ''} onChange={(e) => setEditData({ ...editData, easements: e.target.value })} />
              </EditField>
              <EditField label="Planning Overlay">
                <Input value={editData.planning_overlay || ''} onChange={(e) => setEditData({ ...editData, planning_overlay: e.target.value })} />
              </EditField>
              <EditField label="Occupancy Status">
                <Input value={editData.occupancy_status || ''} onChange={(e) => setEditData({ ...editData, occupancy_status: e.target.value })} />
              </EditField>
              <div className="sm:col-span-2">
                <EditField label="Building Defects">
                  <Textarea value={editData.building_defects || ''} onChange={(e) => setEditData({ ...editData, building_defects: e.target.value })} className="min-h-[60px]" />
                </EditField>
              </div>
            </div>

            <EditField label="Extracted Summary">
              <Textarea value={editData.extracted_summary || ''} onChange={(e) => setEditData({ ...editData, extracted_summary: e.target.value })} className="min-h-[60px]" />
            </EditField>
            <EditField label="Confidence Score">
              <Input type="number" step="0.01" min="0" max="1" value={editData.confidence_score ?? ''} onChange={(e) => setEditData({ ...editData, confidence_score: parseFloat(e.target.value) || 0 })} />
            </EditField>

            <div className="flex gap-2 pt-2">
              <Button variant="outline" onClick={() => setEditMode(false)} className="flex-1 min-h-[48px]">Cancel</Button>
              <Button onClick={handleSaveEdits} disabled={saving} className="flex-1 min-h-[48px]">
                <Save className="w-4 h-4 mr-1.5" /> {saving ? 'Saving...' : 'Save Corrections'}
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}