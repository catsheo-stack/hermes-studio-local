/*
 * Hermes Studio Local — Base44 compatibility adapter
 * --------------------------------------------------
 * This file intentionally mimics the small part of the Base44 SDK used by the
 * exported prototype. It lets the app run in VS Code without Base44 hosting,
 * Base44 auth, Base44 entities, InvokeLLM, or UploadFile.
 *
 * Data is stored in browser localStorage under HERMES_STUDIO_LOCAL_DB.
 * Later replacement points:
 *   - entities -> Supabase/Postgres/Hermes Cloud DB
 *   - integrations.Core.InvokeLLM -> Hermes Cloud Brain API
 *   - integrations.Core.UploadFile -> Hermes Pi/Cloud storage
 */

const DB_KEY = 'HERMES_STUDIO_LOCAL_DB';
const USER_KEY = 'HERMES_STUDIO_LOCAL_USER';

const ENTITY_NAMES = [
  'AIAnalysisLog', 'PropertyKnowledge', 'WritingDNA', 'ProfessionalDNA',
  'Property', 'Contact', 'Task', 'Workflow', 'Reminder', 'TimelineNote',
  'InboxItem', 'DraftApproval', 'Document', 'Protocol', 'User',
];

function nowIso() { return new Date().toISOString(); }
function today(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}
function idFor(entity) {
  return `${entity}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}

function seedDb() {
  const user = { id: 'local_user_catherine', full_name: 'Catherine Sheo', email: 'catsheo@gmail.com', role: 'admin', created_date: nowIso(), updated_date: nowIso() };
  const contacts = [
    { id: 'contact_david', full_name: 'David Chen', email: 'david.chen@example.com', phone: '', role: 'buyer', persona: 'hot_buyer', preferred_contact_method: 'email', relationship_status: 'active', linked_property_ids: ['property_yates'], notes: 'Buyer asking for detailed outgoing comparison.', created_date: nowIso(), updated_date: nowIso() },
    { id: 'contact_margaret', full_name: 'Margaret Thompson', email: 'margaret@example.com', role: 'seller', persona: 'cautious_vendor', relationship_status: 'active', linked_property_ids: [], notes: 'Concerned about campaign enquiry level.', created_date: nowIso(), updated_date: nowIso() },
    { id: 'contact_sandra', full_name: 'Sandra Walsh', email: 'sandra@example.com', role: 'seller', persona: 'analytical_seller', relationship_status: 'active', linked_property_ids: [], notes: 'Settlement journey.', created_date: nowIso(), updated_date: nowIso() },
    { id: 'contact_tom', full_name: 'Tom Bradley', email: 'tom@example.com', role: 'buyer', persona: 'investor', relationship_status: 'active', linked_property_ids: [], notes: 'Requested Section 32.', created_date: nowIso(), updated_date: nowIso() },
  ];
  const properties = [
    { id: 'property_yates', address: 'Unit 4 / 14 Yates Lane, Parkville', property_id: 'HSL-001', property_type: 'apartment', bedrooms: 2, bathrooms: 1, car_spaces: 1, rent_per_week: 620, lease_status: 'leased', council_rates: 1650, water_rates: 780, owners_corp_fees: 6200, campaign_status: 'not_listed', price_range_low: 650000, price_range_high: 720000, linked_contact_ids: ['contact_david'], documents: [], created_date: nowIso(), updated_date: nowIso() },
    { id: 'property_white', address: '42 White Street, Balwyn', property_id: 'HSL-002', property_type: 'house', bedrooms: 4, bathrooms: 2, car_spaces: 2, campaign_status: 'pre_market', price_range_low: 1800000, price_range_high: 2000000, linked_contact_ids: ['contact_tom'], documents: [], created_date: nowIso(), updated_date: nowIso() },
  ];
  const tasks = [
    { id: 'task_1', title: 'Schedule Saturday inspection for Mitchells', description: '', task_type: 'inspection', priority: 'high', due_date: today(0), linked_contact_id: 'contact_david', linked_property_id: 'property_yates', status: 'pending', created_date: nowIso(), updated_date: nowIso() },
    { id: 'task_2', title: 'Send outgoings comparison to David Chen', description: 'Send detailed outgoings comparison spreadsheet.', task_type: 'buyer_follow_up', priority: 'high', due_date: today(-2), linked_contact_id: 'contact_david', linked_property_id: 'property_yates', status: 'pending', created_date: nowIso(), updated_date: nowIso() },
    { id: 'task_3', title: 'Call Margaret Thompson with campaign update', description: '', task_type: 'seller_follow_up', priority: 'high', due_date: today(-3), linked_contact_id: 'contact_margaret', status: 'pending', created_date: nowIso(), updated_date: nowIso() },
    { id: 'task_4', title: 'Send settlement statement to Sandra Walsh', description: '', task_type: 'settlement', priority: 'high', due_date: today(-2), linked_contact_id: 'contact_sandra', status: 'pending', created_date: nowIso(), updated_date: nowIso() },
    { id: 'task_5', title: 'Send Section 32 to Tom Bradley', description: '', task_type: 'document', priority: 'high', due_date: today(0), linked_contact_id: 'contact_tom', linked_property_id: 'property_white', status: 'pending', created_date: nowIso(), updated_date: nowIso() },
  ];
  const workflows = [
    { id: 'workflow_1', workflow_type: 'buyer_journey', stage: 'comparing_options', status: 'active', urgency: 'high', confidence_score: 0.88, linked_contact_id: 'contact_david', linked_property_id: 'property_yates', related_email_summary: 'David requested detailed outgoings breakdown.', next_action: 'Send comparison.', reminder_date: today(0), created_date: nowIso(), updated_date: nowIso() },
    { id: 'workflow_2', workflow_type: 'seller_journey', stage: 'campaign_update', status: 'active', urgency: 'high', confidence_score: 0.81, linked_contact_id: 'contact_margaret', related_email_summary: 'Concerned about low number of buyers.', next_action: 'Call with update.', reminder_date: today(0), created_date: nowIso(), updated_date: nowIso() },
    { id: 'workflow_3', workflow_type: 'settlement_journey', stage: 'account_details', status: 'active', urgency: 'high', confidence_score: 0.86, linked_contact_id: 'contact_sandra', related_email_summary: 'Account sale details requested.', next_action: 'Send settlement statement.', reminder_date: today(0), created_date: nowIso(), updated_date: nowIso() },
    { id: 'workflow_4', workflow_type: 'buyer_journey', stage: 'due_diligence', status: 'active', urgency: 'high', confidence_score: 0.84, linked_contact_id: 'contact_tom', linked_property_id: 'property_white', related_email_summary: 'Section 32 requested.', next_action: 'Send Section 32 and follow up in 3 days.', reminder_date: today(0), created_date: nowIso(), updated_date: nowIso() },
  ];
  const draftApprovals = [
    { id: 'draft_1', original_email_summary: 'David Chen requested a detailed outgoings breakdown.', hermes_extraction_summary: 'Buyer journey / comparison options', workflow_type: 'buyer_journey', stage: 'comparison_options', suggested_action: 'Send detailed outgoings comparison.', draft_reply: 'Hi David,\n\nThanks for your email. I will prepare the outgoings comparison and come back to you shortly.\n\nBest,\nCatherine', status: 'pending', sensitivity_level: 'normal', linked_contact_id: 'contact_david', linked_property_id: 'property_yates', created_date: nowIso(), updated_date: nowIso() },
    { id: 'draft_2', original_email_summary: 'Margaret Thompson is concerned about enquiry numbers.', hermes_extraction_summary: 'Seller journey / campaign concern', workflow_type: 'seller_journey', stage: 'campaign_update', suggested_action: 'Suggest a call.', draft_reply: 'Hi Margaret,\n\nThanks for your message. It may be easier if I give you a quick call and walk you through the current buyer feedback and next steps.\n\nBest,\nCatherine', status: 'pending', sensitivity_level: 'sensitive', linked_contact_id: 'contact_margaret', created_date: nowIso(), updated_date: nowIso() },
  ];
  const propertyKnowledge = [
    { id: 'pk_1', property_address: 'Unit 4 / 14 Yates Lane, Parkville', document_type: 'owners_corp_certificate', uploaded_filename: 'sample-owners-corp.pdf', owners_corporation_fees: 6200, council_rates: 1650, water_rates: 780, extracted_summary: 'Sample verified outgoings for local testing.', verification_status: 'verified', source_document_type: 'owners_corp_certificate', confidence_score: 0.92, linked_property_id: 'property_yates', property_match_status: 'matched', property_match_confidence: 0.95, created_date: nowIso(), updated_date: nowIso() },
  ];
  const writingDNA = [
    { id: 'wdna_1', email_intent: 'buyer_enquiry', workflow_journey: 'buyer_journey', workflow_stage: 'comparing_options', persona: 'hot_buyer', protocol: 'buyer_reply_style', email_category: 'buyer enquiry', ai_suggested_reply: 'Noted with thanks. I will review and revert.', user_edited_reply: 'Hi David,\n\nThanks for your email. I will check the details and come back to you shortly.\n\nBest,\nCatherine', edit_summary: 'Warmer opening, direct action, simple sign-off.', tone_detected: 'warm', style_patterns_json: JSON.stringify([{ pattern: 'thanks first, action second', description: 'Opens warmly, then gives the next step.' }]), preferred_phrases_json: JSON.stringify(['Thanks for your email', 'I will check the details']), avoided_phrases_json: JSON.stringify(['Noted with thanks', 'revert']), reasoning_patterns_json: JSON.stringify(['direct and specific next action']), confidence_score: 0.82, application_count: 1, status: 'Approved', approved_at: nowIso(), reusable_rule: 'Use a warm thanks, then one clear next action.', created_date: nowIso(), updated_date: nowIso() },
  ];
  const db = Object.fromEntries(ENTITY_NAMES.map(n => [n, []]));
  Object.assign(db, {
    User: [user], Contact: contacts, Property: properties, Task: tasks,
    Workflow: workflows, DraftApproval: draftApprovals, PropertyKnowledge: propertyKnowledge,
    WritingDNA: writingDNA, ProfessionalDNA: [], AIAnalysisLog: [], Reminder: [],
    TimelineNote: [], InboxItem: [], Document: [], Protocol: [],
  });
  return db;
}

function readDb() {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) return JSON.parse(raw);
  } catch (_) {}
  const db = seedDb();
  writeDb(db);
  return db;
}
function writeDb(db) { localStorage.setItem(DB_KEY, JSON.stringify(db)); }

function matchesFilter(record, filter = {}) {
  return Object.entries(filter || {}).every(([key, value]) => {
    if (value === undefined || value === null || value === '') return true;
    const current = record[key];
    if (Array.isArray(value)) return value.includes(current);
    return current === value;
  });
}

function sortRows(rows, order) {
  if (!order) return rows;
  const desc = String(order).startsWith('-');
  const key = desc ? String(order).slice(1) : String(order);
  return [...rows].sort((a, b) => {
    const av = a?.[key] ?? '';
    const bv = b?.[key] ?? '';
    if (av < bv) return desc ? 1 : -1;
    if (av > bv) return desc ? -1 : 1;
    return 0;
  });
}

function entityApi(name) {
  return {
    async list(order, limit) {
      const db = readDb();
      let rows = sortRows(db[name] || [], order);
      if (limit) rows = rows.slice(0, limit);
      return structuredClone(rows);
    },
    async filter(filter = {}, order, limit) {
      const db = readDb();
      let rows = (db[name] || []).filter(r => matchesFilter(r, filter));
      rows = sortRows(rows, order);
      if (limit) rows = rows.slice(0, limit);
      return structuredClone(rows);
    },
    async get(id) {
      const db = readDb();
      const row = (db[name] || []).find(r => r.id === id);
      if (!row) throw new Error(`${name} not found: ${id}`);
      return structuredClone(row);
    },
    async create(data) {
      const db = readDb();
      const row = { id: data?.id || idFor(name), ...data, created_date: data?.created_date || nowIso(), updated_date: nowIso() };
      db[name] = db[name] || [];
      db[name].push(row);
      writeDb(db);
      return structuredClone(row);
    },
    async update(id, updates) {
      const db = readDb();
      db[name] = db[name] || [];
      const idx = db[name].findIndex(r => r.id === id);
      if (idx === -1) throw new Error(`${name} not found: ${id}`);
      db[name][idx] = { ...db[name][idx], ...updates, updated_date: nowIso() };
      writeDb(db);
      return structuredClone(db[name][idx]);
    },
    async delete(id) {
      const db = readDb();
      db[name] = (db[name] || []).filter(r => r.id !== id);
      writeDb(db);
      return { success: true };
    },
  };
}

function extractEmail(prompt, label) {
  const re = new RegExp(`${label}:\\s*([^\\n]+)`, 'i');
  const m = prompt.match(re);
  return m ? m[1].trim() : '';
}
function guessName(prompt) {
  const from = extractEmail(prompt, 'From');
  if (from && !from.includes('@')) return from.replace(/<.*>/, '').trim();
  const emailMatch = prompt.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  if (emailMatch) return emailMatch[0].split('@')[0].replace(/[._-]/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  return 'Client';
}
function guessAddress(text) {
  const unit = text.match(/(?:unit\s*)?\d+\s*\/\s*\d+\s+[A-Za-z0-9' -]+(?:Street|St|Road|Rd|Lane|Ln|Avenue|Ave|Drive|Dr|Court|Ct|Place|Pl|Parade|Pde)[^\n,.]*/i);
  if (unit) return unit[0].trim();
  const street = text.match(/\b\d+\s+[A-Za-z0-9' -]+(?:Street|St|Road|Rd|Lane|Ln|Avenue|Ave|Drive|Dr|Court|Ct|Place|Pl|Parade|Pde)[^\n,.]*/i);
  return street ? street[0].trim() : '';
}
function plusDays(n) { return today(n); }

async function localInvokeLLM({ prompt = '', response_json_schema }) {
  const schemaProps = response_json_schema?.properties || {};
  if (schemaProps.suggested_reply_draft && Object.keys(schemaProps).length === 1) {
    return { suggested_reply_draft: 'Hi,\n\nThanks for your email. I will confirm the latest information and come back to you shortly.\n\nBest,\nCatherine' };
  }
  if (schemaProps.extracted_contact_name || schemaProps.summary) {
    const body = prompt;
    const name = guessName(prompt);
    const emailMatch = prompt.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
    const address = guessAddress(body);
    const lower = body.toLowerCase();
    let role = 'unknown', journey = 'client_care', stage = 'general_enquiry', protocol = 'buyer_reply_style', persona = 'unknown', intent = 'general_enquiry', risk = 'medium', urgency = 'medium';
    if (lower.includes('settlement') || lower.includes('trust account') || lower.includes('deposit') || lower.includes('account sale')) { role = 'conveyancer'; journey = 'settlement_journey'; stage = 'account_details'; protocol = 'settlement_completion_template'; intent = 'document_request'; risk = 'critical'; urgency = 'high'; }
    else if (lower.includes('section 32') || lower.includes('contract')) { role = 'buyer'; journey = 'buyer_journey'; stage = 'due_diligence'; persona = 'investor'; intent = 'document_request'; risk = 'high'; urgency = 'high'; }
    else if (lower.includes('inspection')) { role = 'buyer'; journey = 'buyer_journey'; stage = 'property_inspection'; persona = 'hot_buyer'; intent = 'inspection_request'; risk = 'medium'; urgency = 'high'; }
    else if (lower.includes('price') || lower.includes('campaign') || lower.includes('buyers')) { role = 'seller'; journey = 'seller_journey'; stage = 'campaign_update'; persona = 'cautious_vendor'; protocol = 'seller_update_style'; intent = 'campaign_concern'; risk = 'high'; urgency = 'high'; }
    const summary = `${name} has emailed regarding ${address || 'a property matter'}. Hermes Local has classified this as ${intent.replace(/_/g, ' ')} for review.`;
    return {
      extracted_contact_name: name,
      extracted_contact_email: emailMatch ? emailMatch[0] : '',
      extracted_contact_role: role,
      extracted_property_address: address,
      detected_intent: intent,
      detected_workflow_journey: journey,
      detected_workflow_stage: stage,
      detected_persona: persona,
      detected_protocol: protocol,
      urgency,
      risk_level: risk,
      reply_required: true,
      confidence_score: 0.85,
      summary,
      recommended_action: 'Review the email, confirm any property facts, then send a short response.',
      suggested_due_date: plusDays(1),
      suggested_reply_draft: `Hi ${name.split(' ')[0] || 'there'},\n\nThanks for your email. I will check the details and come back to you shortly.\n\nBest,\nCatherine`,
      decision_explanation: 'Local mock analysis based on keyword rules. Replace this adapter with Hermes Cloud Brain for production intelligence.',
    };
  }
  if (schemaProps.lesson_summary || schemaProps.categories) {
    return { categories: [], confidence_score: 0.65 };
  }
  if (schemaProps.edit_summary || schemaProps.tone_detected) {
    return {
      edit_summary: 'Catherine made the reply warmer, more direct, and clearer about next steps.',
      tone_detected: 'warm',
      style_patterns: [{ pattern: 'thanks first, action second', description: 'Open with thanks, then give one clear action.' }],
      preferred_phrases: ['Thanks for your email', 'I will check the details'],
      avoided_phrases: ['Noted with thanks', 'revert'],
      reasoning_patterns: ['direct next action'],
      confidence_score: 0.75,
      is_duplicate_of_existing: false,
    };
  }
  return {};
}

async function localUploadFile({ file }) {
  return { file_url: URL.createObjectURL(file), filename: file?.name || 'local-upload' };
}

const entities = Object.fromEntries(ENTITY_NAMES.map(name => [name, entityApi(name)]));

export const base44 = {
  entities,
  integrations: {
    Core: {
      InvokeLLM: localInvokeLLM,
      UploadFile: localUploadFile,
      SendEmail: async (payload) => ({ success: true, local: true, payload }),
    },
  },
  auth: {
    async me() {
      const saved = localStorage.getItem(USER_KEY);
      if (saved) return JSON.parse(saved);
      const user = { id: 'local_user_catherine', full_name: 'Catherine Sheo', email: 'catsheo@gmail.com', role: 'admin' };
      localStorage.setItem(USER_KEY, JSON.stringify(user));
      return user;
    },
    async loginViaEmailPassword(email) {
      const user = { id: 'local_user_catherine', full_name: 'Catherine Sheo', email: email || 'catsheo@gmail.com', role: 'admin' };
      localStorage.setItem(USER_KEY, JSON.stringify(user));
      return { access_token: 'local-token', user };
    },
    loginWithProvider() { window.location.href = '/'; },
    async register({ email }) { return { success: true, email }; },
    async verifyOtp({ email }) { return { access_token: 'local-token', user: { email } }; },
    setToken() {},
    async resendOtp() { return { success: true }; },
    async resetPasswordRequest() { return { success: true }; },
    async resetPassword() { return { success: true }; },
    logout(redirect) {
      localStorage.removeItem(USER_KEY);
      if (redirect) window.location.href = typeof redirect === 'string' ? redirect : '/login';
    },
    redirectToLogin() { window.location.href = '/login'; },
    async isAuthenticated() { return true; },
  },
  analytics: { track: () => {} },
  local: {
    resetDatabase() { writeDb(seedDb()); },
    exportDatabase() { return readDb(); },
  },
};
