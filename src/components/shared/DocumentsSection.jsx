import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { FileText, Upload, AlertCircle } from 'lucide-react';
import moment from 'moment';

const DOC_TYPES = [
  { value: 'section_32', label: 'Section 32' },
  { value: 'contract_of_sale', label: 'Contract of Sale' },
  { value: 'valuation_report', label: 'Valuation Report' },
  { value: 'marketing_invoice', label: 'Marketing Invoice' },
  { value: 'rental_appraisal', label: 'Rental Appraisal' },
  { value: 'settlement_statement', label: 'Settlement Statement' },
  { value: 'account_sale', label: 'Account Sale' },
  { value: 'trust_account_details', label: 'Trust Account Details' },
  { value: 'photos', label: 'Photos' },
  { value: 'other', label: 'Other' },
];

export default function DocumentsSection({ contactId, propertyId }) {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  const [formData, setFormData] = useState({
    title: '',
    document_type: 'section_32',
    notes: '',
  });

  const fetchDocs = async () => {
    try {
      const filter = contactId
        ? { linked_contact_id: contactId }
        : { linked_property_id: propertyId };
      const docs = await base44.entities.Document.filter(filter);
      setDocuments(docs);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDocs();
  }, [contactId, propertyId]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await base44.entities.Document.create({
        ...formData,
        linked_contact_id: contactId || undefined,
        linked_property_id: propertyId || undefined,
        uploaded_date: moment().format('YYYY-MM-DD'),
        status: 'placeholder',
      });
      toast({ title: 'Document placeholder created', description: 'File storage integration coming soon.' });
      setFormData({ title: '', document_type: 'section_32', notes: '' });
      setShowForm(false);
      fetchDocs();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="border-0 shadow-sm">
      <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-sm font-body font-semibold text-muted-foreground uppercase tracking-wider">Documents</CardTitle>
        <Button variant="outline" size="sm" onClick={() => setShowForm(true)} className="min-h-[40px]">
          <Upload className="w-3.5 h-3.5 mr-1.5" /> Upload Document
        </Button>
      </CardHeader>
      <CardContent>
        {loading ? (
          <p className="text-xs text-muted-foreground">Loading...</p>
        ) : documents.length === 0 ? (
          <div className="text-center py-6">
            <FileText className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
            <p className="text-xs text-muted-foreground">No documents yet</p>
          </div>
        ) : (
          <div className="space-y-2">
            {documents.map(doc => (
              <div key={doc.id} className="flex items-start gap-3 p-3 bg-muted/30 rounded-lg">
                <FileText className="w-4 h-4 text-muted-foreground mt-0.5 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">{doc.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {DOC_TYPES.find(t => t.value === doc.document_type)?.label || doc.document_type}
                    {doc.uploaded_date && ` · ${moment(doc.uploaded_date).format('D MMM YYYY')}`}
                  </p>
                  {doc.notes && <p className="text-xs text-muted-foreground mt-1">{doc.notes}</p>}
                  <span className="inline-flex items-center gap-1 text-[10px] text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full mt-1">
                    <AlertCircle className="w-3 h-3" /> Pending Integration
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add Document Placeholder</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 mt-2">
            <div className="flex items-start gap-2 text-xs text-amber-600 bg-amber-50 p-3 rounded-lg">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <p>This is a Phase 1 placeholder. Secure file storage via HermesPy will be connected in a future phase.</p>
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Document Title</label>
              <Input value={formData.title} onChange={e => setFormData({ ...formData, title: e.target.value })} placeholder="e.g. Section 32 - 27 Canterbury Rd" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Document Type</label>
              <select className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm" value={formData.document_type} onChange={e => setFormData({ ...formData, document_type: e.target.value })}>
                {DOC_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Notes</label>
              <Textarea value={formData.notes} onChange={e => setFormData({ ...formData, notes: e.target.value })} className="min-h-[80px]" placeholder="Optional notes..." />
            </div>
            <div className="flex gap-2 pt-2">
              <Button variant="outline" onClick={() => setShowForm(false)} className="flex-1 min-h-[48px]">Cancel</Button>
              <Button onClick={handleSave} disabled={saving || !formData.title} className="flex-1 min-h-[48px]">
                {saving ? 'Saving...' : 'Save Placeholder'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  );
}