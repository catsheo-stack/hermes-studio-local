import React, { useState, useEffect, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/use-toast';
import { extractPropertyFacts, DOCUMENT_TYPES } from '@/lib/propertyExtractionEngine';
import {
  saveKnowledge, updateVerificationStatus, createAndLinkProperty,
} from '@/lib/propertyKnowledgeService';
import ExtractionResultCard from '@/components/property/ExtractionResultCard';
import { Building2, List, Upload, FileText, ChevronRight, X, Link2, AlertTriangle } from 'lucide-react';
import moment from 'moment';

const formatEnum = (val) => (val ? val.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : '');

const STATUS_DOT = {
  pending_review: 'bg-amber-400',
  verified: 'bg-emerald-500',
  needs_manual_check: 'bg-blue-500',
  rejected: 'bg-red-500',
};

const isValidDate = (val) => val && /^\d{4}-\d{2}-\d{2}$/.test(val);

export default function PropertyKnowledgeLab() {
  const [view, setView] = useState('upload');
  const [propertyAddress, setPropertyAddress] = useState('');
  const [documentType, setDocumentType] = useState('owners_corp_certificate');
  const [file, setFile] = useState(null);
  const [properties, setProperties] = useState([]);
  const [extracting, setExtracting] = useState(false);
  const [uploadStage, setUploadStage] = useState('idle');
  const [currentRecord, setCurrentRecord] = useState(null);
  const [isNew, setIsNew] = useState(false);
  const [log, setLog] = useState([]);
  const [loadingLog, setLoadingLog] = useState(true);
  const [highlightedId, setHighlightedId] = useState(null);
  const [pendingPropertyCreate, setPendingPropertyCreate] = useState(null);
  const fileInputRef = useRef(null);
  const { toast } = useToast();

  const fetchLog = async () => {
    const items = await base44.entities.PropertyKnowledge.list('-created_date', 50);
    setLog(items);
  };

  useEffect(() => {
    fetchLog().finally(() => setLoadingLog(false));
    base44.entities.Property.list().then(setProperties).catch(() => {});
  }, []);

  useEffect(() => {
    if (highlightedId) {
      const timer = setTimeout(() => setHighlightedId(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [highlightedId]);

  const handleExtract = async () => {
    if (!file) {
      toast({ title: 'Please select a document to upload', variant: 'destructive' });
      return;
    }
    setExtracting(true);
    setUploadStage('uploading');
    try {
      setUploadStage('extracting');
      const extraction = await extractPropertyFacts({
        file,
        document_type: documentType,
        property_address: propertyAddress,
      });
      const record = {
        property_address: propertyAddress,
        selected_property_address: propertyAddress || '',
        document_type: documentType,
        ...extraction,
        verification_status: 'pending_review',
        raw_extraction_json: JSON.stringify(extraction, null, 2),
        user_corrections_json: '',
      };
      setCurrentRecord(record);
      setIsNew(true);
      toast({ title: 'Extraction complete', description: 'Review the detected address and extracted facts below.' });
    } catch (err) {
      toast({ title: 'Extraction failed', description: err.message || 'Please try again. Your file and address are preserved.', variant: 'destructive' });
    } finally {
      setExtracting(false);
      setUploadStage('idle');
    }
  };

  const handleSaveToLog = async (record) => {
    try {
      const { saved, match } = await saveKnowledge(record, properties);
      setCurrentRecord(null);
      setIsNew(false);
      setView('log');
      setHighlightedId(saved.id);
      await fetchLog();

      if (match && match.status === 'matched' && match.property) {
        toast({ title: 'Saved & linked', description: `Matched to property: ${match.property.address}` });
      } else if (match && match.status === 'possible_match' && match.property) {
        setPendingPropertyCreate({ knowledgeId: saved.id, address: record.property_address, suggestion: match.property });
        toast({ title: 'Saved (possible match)', description: 'Possible property match found — confirm below.' });
      } else {
        setPendingPropertyCreate({ knowledgeId: saved.id, address: record.property_address, suggestion: null });
        toast({ title: 'Saved (unlinked)', description: 'No matching property found.' });
      }
    } catch (err) {
      toast({ title: 'Failed to save', description: err.message || 'Please try again.', variant: 'destructive' });
      throw err;
    }
  };

  const handleCreateProperty = async () => {
    if (!pendingPropertyCreate) return;
    try {
      const property = await createAndLinkProperty(pendingPropertyCreate.knowledgeId, pendingPropertyCreate.address);
      setProperties((prev) => [...prev, property]);
      setPendingPropertyCreate(null);
      await fetchLog();
      toast({ title: 'Property created & linked', description: property.address });
    } catch (err) {
      toast({ title: 'Failed to create property', description: err.message || 'Please try again.', variant: 'destructive' });
    }
  };

  const handleSaveEdits = async (id, editData, corrections) => {
    const updated = await base44.entities.PropertyKnowledge.update(id, {
      property_address: editData.property_address || '',
      document_type: editData.document_type || 'other',
      owners_corporation_fees: editData.owners_corporation_fees ?? null,
      council_rates: editData.council_rates ?? null,
      water_rates: editData.water_rates ?? null,
      rental_estimate: editData.rental_estimate ?? null,
      lease_expiry: isValidDate(editData.lease_expiry) ? editData.lease_expiry : null,
      settlement_date: isValidDate(editData.settlement_date) ? editData.settlement_date : null,
      land_size: editData.land_size ?? null,
      building_size: editData.building_size ?? null,
      special_levies: editData.special_levies || '',
      easements: editData.easements || '',
      planning_overlay: editData.planning_overlay || '',
      building_defects: editData.building_defects || '',
      occupancy_status: editData.occupancy_status || '',
      extracted_summary: editData.extracted_summary || '',
      confidence_score: editData.confidence_score ?? 0,
      user_corrections_json: JSON.stringify(corrections),
    });
    setCurrentRecord(updated);
    fetchLog();
    toast({ title: 'Corrections saved', description: `${Object.keys(corrections).length} field(s) corrected.` });
  };

  const handleReview = async (id, status) => {
    const updated = await updateVerificationStatus(id, status);
    setCurrentRecord((prev) => ({ ...prev, verification_status: status, reviewed_at: new Date().toISOString() }));
    fetchLog();
    toast({ title: `Marked as ${formatEnum(status)}` });
  };

  const handleSelectLogItem = (item) => {
    setCurrentRecord(item);
    setIsNew(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold flex items-center gap-2">
            <Building2 className="w-6 h-6 text-primary" />
            Property Knowledge Lab
          </h1>
          <p className="text-sm text-muted-foreground mt-1">Upload property documents and extract structured facts for review</p>
        </div>
        <div className="flex gap-2">
          <Button variant={view === 'upload' ? 'default' : 'outline'} size="sm" onClick={() => setView('upload')} className="min-h-[48px]">
            <Upload className="w-4 h-4 mr-1.5" /> New Extraction
          </Button>
          <Button variant={view === 'log' ? 'default' : 'outline'} size="sm" onClick={() => setView('log')} className="min-h-[48px]">
            <List className="w-4 h-4 mr-1.5" /> Knowledge Log
          </Button>
        </div>
      </div>

      {/* Property creation prompt for unlinked knowledge */}
      {pendingPropertyCreate && (
        <Card className="border-amber-200 bg-amber-50/50">
          <CardContent className="p-4 flex items-start gap-3 flex-wrap">
            <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium">Link this knowledge to a property</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {pendingPropertyCreate.suggestion
                  ? `Possible match: "${pendingPropertyCreate.suggestion.address}". Create a new property from "${pendingPropertyCreate.address}" if the match is wrong.`
                  : `No existing property matches "${pendingPropertyCreate.address}". Create one now, or leave it unlinked.`}
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" className="min-h-[40px]" onClick={() => setPendingPropertyCreate(null)}>
                Leave unlinked
              </Button>
              <Button size="sm" className="min-h-[40px]" onClick={handleCreateProperty}>
                <Link2 className="w-4 h-4 mr-1.5" /> Create Property
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {view === 'upload' ? (
        <>
          <Card className="border-0 shadow-sm">
            <CardContent className="p-5 space-y-4">
              <div>
                <label className="text-xs text-muted-foreground">Property Address (optional — auto-detected from document)</label>
                <Input
                  value={propertyAddress}
                  onChange={(e) => setPropertyAddress(e.target.value)}
                  placeholder="Leave blank to auto-detect from the document"
                  list="property-addresses"
                />
                <datalist id="property-addresses">
                  {properties.map((p) => <option key={p.id} value={p.address} />)}
                </datalist>
              </div>

              <div>
                <label className="text-xs text-muted-foreground">Document Type</label>
                <select
                  className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                  value={documentType}
                  onChange={(e) => setDocumentType(e.target.value)}
                >
                  {DOCUMENT_TYPES.map((d) => <option key={d} value={d}>{formatEnum(d)}</option>)}
                </select>
              </div>

              <div>
                <label className="text-xs text-muted-foreground">Document (PDF or Image)</label>
                <div
                  className="border-2 border-dashed border-border rounded-lg p-6 text-center cursor-pointer hover:bg-muted/30 transition-colors"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp"
                    className="hidden"
                    onChange={(e) => setFile(e.target.files[0])}
                  />
                  {file ? (
                    <div className="flex items-center justify-center gap-2 text-sm">
                      <FileText className="w-4 h-4 text-primary" />
                      <span className="font-medium">{file.name}</span>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setFile(null); if (fileInputRef.current) fileInputRef.current.value = ''; }}
                        className="ml-2 text-muted-foreground hover:text-destructive"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <Upload className="w-8 h-8 text-muted-foreground/40 mx-auto" />
                      <p className="text-sm text-muted-foreground">Click to select a PDF or image</p>
                      <p className="text-xs text-muted-foreground/60">PDF, PNG, JPG, or WEBP</p>
                    </div>
                  )}
                </div>
              </div>

              <Button type="button" onClick={handleExtract} disabled={extracting} className="w-full min-h-[48px]">
                {extracting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin mr-2" />
                    {uploadStage === 'uploading' ? 'Uploading document...' : 'Extracting facts...'}
                  </>
                ) : (
                  <>
                    <Building2 className="w-4 h-4 mr-1.5" /> Extract Property Facts
                  </>
                )}
              </Button>
            </CardContent>
          </Card>

          {currentRecord && (
            <ExtractionResultCard
              record={currentRecord}
              isNew={isNew}
              onSaveToLog={handleSaveToLog}
              onSaveEdits={handleSaveEdits}
              onReview={handleReview}
            />
          )}
        </>
      ) : (
        <div className="space-y-4">
          {currentRecord && !isNew && (
            <div className="space-y-2">
              <button onClick={() => setCurrentRecord(null)} className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1">
                <X className="w-3.5 h-3.5" /> Close detail
              </button>
              <ExtractionResultCard
                record={currentRecord}
                isNew={false}
                onSaveToLog={handleSaveToLog}
                onSaveEdits={handleSaveEdits}
                onReview={handleReview}
              />
            </div>
          )}
          {loadingLog ? (
            <div className="flex items-center justify-center h-32">
              <div className="w-6 h-6 border-2 border-muted-foreground/30 border-t-primary rounded-full animate-spin" />
            </div>
          ) : log.length === 0 ? (
            <Card className="border-0 shadow-sm">
              <CardContent className="py-12 text-center">
                <Building2 className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
                <p className="text-muted-foreground">No property knowledge yet</p>
                <Button variant="outline" size="sm" className="mt-3 min-h-[48px]" onClick={() => setView('upload')}>
                  <Upload className="w-4 h-4 mr-1.5" /> Upload your first document
                </Button>
              </CardContent>
            </Card>
          ) : (
            log.map((item) => (
              <Card key={item.id} className={`border-0 shadow-sm hover:shadow-md transition-shadow cursor-pointer ${highlightedId === item.id ? 'ring-2 ring-primary bg-primary/5' : ''}`} onClick={() => handleSelectLogItem(item)}>
                <CardContent className="p-4 flex items-center gap-3">
                  <div className={`w-2 h-2 rounded-full flex-shrink-0 ${STATUS_DOT[item.verification_status] || 'bg-slate-400'}`} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{item.property_address || 'Unknown address'}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {item.source_document_type ? formatEnum(item.source_document_type) : 'Document'}
                      {item.property_match_status && item.property_match_status !== 'no_match' ? ` · ${formatEnum(item.property_match_status)}` : ''}
                      {item.extracted_summary && ` · ${item.extracted_summary.substring(0, 50)}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 flex-shrink-0">
                    <span className="text-[10px] text-muted-foreground">{moment(item.created_date).format('D MMM')}</span>
                    <ChevronRight className="w-4 h-4 text-muted-foreground" />
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}
    </div>
  );
}