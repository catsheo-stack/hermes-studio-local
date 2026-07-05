import React, { useState, useEffect, useRef, useCallback } from 'react';
import { base44 } from '@/api/base44Client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import { Settings, Save, Plus, Search, Copy, Power, AlertCircle, CheckCircle } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import moment from 'moment';

const CATEGORIES = [
  { key: 'buyer_reply_style', label: 'Buyer Reply Style' },
  { key: 'seller_update_style', label: 'Seller Update Style' },
  { key: 'valuation_referral_template', label: 'Valuation Referral Template' },
  { key: 'settlement_completion_template', label: 'Settlement Completion Template' },
  { key: 'no_reply_rules', label: 'No-Reply Rules' },
  { key: 'reminder_rules', label: 'Reminder Rules' },
  { key: 'persona_rules', label: 'Persona Rules' },
  { key: 'workflow_stage_rules', label: 'Workflow Stage Rules' },
  { key: 'sensitive_email_rules', label: 'Sensitive Email Rules' },
];

const CATEGORY_ADD_LABELS = {
  buyer_reply_style: 'Add Reply Style',
  seller_update_style: 'Add Reply Style',
  valuation_referral_template: 'Add Template',
  settlement_completion_template: 'Add Template',
  no_reply_rules: 'Add No-Reply Rule',
  reminder_rules: 'Add Reminder Rule',
  persona_rules: 'Add New Persona',
  workflow_stage_rules: 'Add Workflow Rule',
  sensitive_email_rules: 'Add Sensitivity Rule',
};

function ProtocolEditor({ protocol, onSave, onDuplicate, onToggleActive, onDirtyChange }) {
  const [title, setTitle] = useState(protocol.title);
  const [content, setContent] = useState(protocol.content);
  const [isActive, setIsActive] = useState(protocol.is_active !== false);
  const [saving, setSaving] = useState(false);

  const isDirty =
    title !== protocol.title ||
    content !== protocol.content ||
    isActive !== (protocol.is_active !== false);

  useEffect(() => {
    onDirtyChange(protocol.id, isDirty);
  }, [isDirty, protocol.id, onDirtyChange]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(protocol.id, { title, content, is_active: isActive });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className={`border-0 shadow-sm transition-opacity ${!isActive ? 'opacity-60' : ''}`}>
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant={isActive ? 'default' : 'secondary'} className="text-[10px]">
              {isActive ? 'Active' : 'Inactive'}
            </Badge>
            {isDirty ? (
              <span className="flex items-center gap-1 text-[10px] text-amber-600">
                <AlertCircle className="w-3 h-3" /> Unsaved changes
              </span>
            ) : (
              <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                <CheckCircle className="w-3 h-3" /> Saved
              </span>
            )}
          </div>
          {protocol.updated_date && (
            <span className="text-[10px] text-muted-foreground">
              Updated {moment(protocol.updated_date).format('D MMM, h:mm a')}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          <Input value={title} onChange={e => setTitle(e.target.value)} className="flex-1 text-sm font-medium" />
          <div className="flex items-center gap-2 flex-shrink-0">
            <Switch checked={isActive} onCheckedChange={setIsActive} />
          </div>
        </div>

        <Textarea value={content} onChange={e => setContent(e.target.value)} className="min-h-[120px] text-sm" />

        <div className="flex justify-between items-center flex-wrap gap-2">
          <div className="flex gap-1">
            <Button variant="ghost" size="sm" onClick={() => onDuplicate(protocol)} className="text-xs min-h-[40px]">
              <Copy className="w-3.5 h-3.5 mr-1" /> Duplicate
            </Button>
            <Button variant="ghost" size="sm" onClick={() => onToggleActive(protocol.id, isActive)} className="text-xs min-h-[40px]">
              <Power className="w-3.5 h-3.5 mr-1" /> {isActive ? 'Deactivate' : 'Activate'}
            </Button>
          </div>
          <Button size="sm" onClick={handleSave} disabled={saving || !isDirty} className="min-h-[48px]">
            <Save className="w-3.5 h-3.5 mr-1.5" /> {saving ? 'Saving...' : 'Save'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export default function SettingsPage() {
  const [protocols, setProtocols] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const { toast } = useToast();
  const dirtyRef = useRef(new Set());

  const handleDirtyChange = useCallback((id, isDirty) => {
    if (isDirty) dirtyRef.current.add(id);
    else dirtyRef.current.delete(id);
  }, []);

  useEffect(() => {
    const handler = (e) => {
      if (dirtyRef.current.size > 0) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, []);

  useEffect(() => {
    base44.entities.Protocol.list('-created_date', 100)
      .then(setProtocols)
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (id, data) => {
    await base44.entities.Protocol.update(id, data);
    setProtocols(prev => prev.map(p => p.id === id ? { ...p, ...data, updated_date: new Date().toISOString() } : p));
    toast({ title: 'Protocol saved successfully' });
  };

  const handleDuplicate = async (protocol) => {
    const newProtocol = await base44.entities.Protocol.create({
      category: protocol.category,
      title: protocol.title + ' (Copy)',
      content: protocol.content,
      is_active: true,
    });
    setProtocols(prev => [...prev, newProtocol]);
    toast({ title: 'Protocol duplicated' });
  };

  const handleToggleActive = async (id, currentActive) => {
    await base44.entities.Protocol.update(id, { is_active: !currentActive });
    setProtocols(prev => prev.map(p => p.id === id ? { ...p, is_active: !currentActive } : p));
    toast({ title: !currentActive ? 'Protocol activated' : 'Protocol deactivated' });
  };

  const handleAdd = async (category) => {
    const newProtocol = await base44.entities.Protocol.create({
      category,
      title: 'New Protocol',
      content: 'Enter protocol details here...',
      is_active: true,
    });
    setProtocols(prev => [...prev, newProtocol]);
    toast({ title: 'New protocol created' });
  };

  const filterBySearch = (category) => {
    const categoryProtocols = protocols.filter(p => p.category === category);
    if (!search.trim()) return categoryProtocols;
    const q = search.toLowerCase();
    return categoryProtocols.filter(p =>
      p.title?.toLowerCase().includes(q) ||
      p.content?.toLowerCase().includes(q)
    );
  };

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
        <h1 className="text-2xl font-heading font-semibold">Settings & Protocols</h1>
        <p className="text-sm text-muted-foreground mt-1">Configure Hermes Brain reply styles, rules, and templates</p>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
        <Input
          placeholder="Search protocols by title or content..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      <Tabs defaultValue="buyer_reply_style">
        <TabsList className="flex-wrap h-auto gap-1 bg-transparent p-0">
          {CATEGORIES.map(cat => (
            <TabsTrigger key={cat.key} value={cat.key} className="text-xs data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
              {cat.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {CATEGORIES.map(cat => {
          const categoryProtocols = filterBySearch(cat.key);
          return (
            <TabsContent key={cat.key} value={cat.key} className="space-y-4 mt-6">
              <div className="flex items-center justify-between">
                <h3 className="font-heading text-lg">{cat.label}</h3>
                <Button variant="outline" size="sm" onClick={() => handleAdd(cat.key)} className="min-h-[48px]">
                  <Plus className="w-3.5 h-3.5 mr-1.5" /> {CATEGORY_ADD_LABELS[cat.key] || 'Add Protocol'}
                </Button>
              </div>
              {categoryProtocols.length === 0 ? (
                <Card className="border-0 shadow-sm">
                  <CardContent className="py-8 text-center">
                    <Settings className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">
                      {search ? 'No protocols match your search' : 'No protocols configured yet'}
                    </p>
                    {!search && (
                      <Button variant="outline" size="sm" className="mt-3 min-h-[48px]" onClick={() => handleAdd(cat.key)}>
                        <Plus className="w-3.5 h-3.5 mr-1.5" /> {CATEGORY_ADD_LABELS[cat.key] || 'Add First Protocol'}
                      </Button>
                    )}
                  </CardContent>
                </Card>
              ) : (
                categoryProtocols.map(p => (
                  <ProtocolEditor
                    key={p.id}
                    protocol={p}
                    onSave={handleSave}
                    onDuplicate={handleDuplicate}
                    onToggleActive={handleToggleActive}
                    onDirtyChange={handleDirtyChange}
                  />
                ))
              )}
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
  );
}