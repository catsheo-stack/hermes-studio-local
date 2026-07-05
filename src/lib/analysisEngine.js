/**
 * Hermes Brain V1 — Analysis Engine
 * ---------------------------------
 * This module is the SINGLE replaceable point for the AI email analysis pipeline.
 * It currently uses Base44's InvokeLLM integration. To swap to an external
 * Hermes Brain V2 API later, replace the implementation of `analyzeEmail()`
 * with an HTTP call to the external endpoint and update ENGINE_SOURCE.
 *
 * The UI and storage layers must NOT depend on how the analysis is produced —
 * they only consume the structured object returned here.
 *
 * Pipeline stages:
 *   1. Ingest  — raw email captured by the caller (original_* fields)
 *   2. Analyse — this function extracts, categorises, and recommends
 *   3. Store   — caller persists the result to AIAnalysisLog (raw_analysis_json + structured fields)
 *   4. Review  — human reviews, edits, approves/rejects (user_corrections_json tracks changes)
 */

import { base44 } from '@/api/base44Client';
import { aggregateFinancialItems } from '@/lib/propertyExtractionEngine';

export const ENGINE_SOURCE = 'hermes_brain_v1_llm';

// ── Enum definitions (single source of truth for engine + UI) ──────────────

export const ROLES = [
  'buyer', 'seller', 'landlord', 'tenant', 'conveyancer',
  'property_manager', 'accounts', 'internal_staff', 'broker',
  'past_client', 'unknown',
];

export const WORKFLOW_JOURNEYS = [
  'buyer_journey', 'seller_journey', 'settlement_journey',
  'property_access', 'internal_operations', 'client_care',
];

export const PERSONAS = [
  'first_home_buyer', 'investor', 'owner_occupier', 'experienced_investor',
  'overseas_owner', 'cautious_vendor', 'analytical_seller',
  'warm_lead', 'hot_buyer', 'past_client', 'unknown',
];

export const PROTOCOLS = [
  'buyer_reply_style', 'seller_update_style', 'valuation_referral_template',
  'settlement_completion_template', 'no_reply_rules', 'reminder_rules',
  'persona_rules', 'workflow_stage_rules', 'sensitive_email_rules',
];

export const URGENCIES = ['high', 'medium', 'low'];
export const RISK_LEVELS = ['low', 'medium', 'high', 'critical'];
export const STATUSES = ['pending_review', 'approved', 'rejected', 'needs_review'];

// ── JSON schema for structured LLM output ───────────────────────────────────

export const ANALYSIS_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    extracted_contact_name: { type: 'string' },
    extracted_contact_email: { type: 'string' },
    extracted_contact_role: { type: 'string', enum: ROLES },
    extracted_property_address: { type: 'string' },
    detected_intent: { type: 'string' },
    detected_workflow_journey: { type: 'string', enum: WORKFLOW_JOURNEYS },
    detected_workflow_stage: { type: 'string' },
    detected_persona: { type: 'string', enum: PERSONAS },
    detected_protocol: { type: 'string', enum: PROTOCOLS },
    urgency: { type: 'string', enum: URGENCIES },
    risk_level: { type: 'string', enum: RISK_LEVELS },
    reply_required: { type: 'boolean' },
    confidence_score: { type: 'number' },
    summary: { type: 'string' },
    recommended_action: { type: 'string' },
    suggested_due_date: { type: 'string' },
    suggested_reply_draft: { type: 'string' },
    decision_explanation: { type: 'string' },
  },
  required: ['summary', 'confidence_score', 'reply_required'],
};

// ── Prompt builder ──────────────────────────────────────────────────────────

export function buildPropertyKnowledgeSection(propertyKnowledge) {
  if (!propertyKnowledge || propertyKnowledge.length === 0) {
    return `VERIFIED PROPERTY KNOWLEDGE:
No verified property knowledge is currently available. When the email asks about specific property facts (rates, fees, dates, measurements), do NOT fabricate figures. Instead, use this fallback phrase in the suggested_reply_draft: "I'll confirm the latest information and come back to you."`;
  }
  const lines = propertyKnowledge.map((pk, i) => {
    const source = pk.source_document_type ? pk.source_document_type.replace(/_/g, ' ') : (pk.document_type ? pk.document_type.replace(/_/g, ' ') : 'unknown');
    const sourceFile = pk.uploaded_filename || 'unknown file';
    const facts = [];
    // Prefer structured financial items with period context when available
    let financialItems = [];
    try { financialItems = pk.financial_items_json ? JSON.parse(pk.financial_items_json) : []; } catch (e) { financialItems = []; }
    if (Array.isArray(financialItems) && financialItems.length > 0) {
      financialItems.forEach((fi) => {
        if (fi.amount != null) facts.push(`${(fi.category || 'amount').replace(/_/g, ' ')}: $${fi.amount} (${fi.period || 'unknown period'}) [src: "${fi.source_text || ''}"]`);
      });
      // Add aggregated totals (sums recurring items by category+period; keeps balance_due separate)
      const totals = aggregateFinancialItems(financialItems);
      if (totals.length > 0) {
        const totalsStr = totals.map((t) => `TOTAL ${t.category.replace(/_/g, ' ')}: $${t.total_amount} (${t.period})`).join('; ');
        facts.push(`AGGREGATED TOTALS — ${totalsStr}`);
      }
    } else {
      if (pk.owners_corporation_fees != null) facts.push(`Owners Corp Fees: $${pk.owners_corporation_fees}/yr`);
      if (pk.council_rates != null) facts.push(`Council Rates: $${pk.council_rates}/yr`);
      if (pk.water_rates != null) facts.push(`Water Rates: $${pk.water_rates}/yr`);
      if (pk.rental_estimate != null) facts.push(`Rental Estimate: $${pk.rental_estimate}/wk`);
    }
    if (pk.lease_expiry) facts.push(`Lease Expiry: ${pk.lease_expiry}`);
    if (pk.settlement_date) facts.push(`Settlement Date: ${pk.settlement_date}`);
    if (pk.land_size != null) facts.push(`Land Size: ${pk.land_size} sqm`);
    if (pk.building_size != null) facts.push(`Building Size: ${pk.building_size} sqm`);
    if (pk.special_levies) facts.push(`Special Levies: ${pk.special_levies}`);
    if (pk.easements) facts.push(`Easements: ${pk.easements}`);
    if (pk.planning_overlay) facts.push(`Planning Overlay: ${pk.planning_overlay}`);
    if (pk.building_defects) facts.push(`Building Defects: ${pk.building_defects}`);
    if (pk.occupancy_status) facts.push(`Occupancy: ${pk.occupancy_status}`);
    return `  ${i + 1}. Address: ${pk.property_address || '(unknown)'} [Source: ${source} | ${sourceFile} | VERIFIED]\n     ${facts.join(' | ') || 'No structured facts'}`;
  });
  return `VERIFIED PROPERTY KNOWLEDGE (use ONLY these facts when drafting replies about property details; never fabricate figures):
Match the extracted_property_address to an entry below. Only cite facts from the matching VERIFIED entry, and mention they are based on available records. Never insert unverified values. If no matching verified entry exists, or the fact is not listed, use this fallback in the suggested_reply_draft: "I'll confirm the latest information and come back to you."

${lines.join('\n')}`;
}

function buildPrompt(emailInput, context = {}) {
  return `You are Hermes Brain V1, an AI email analysis engine for a premium real estate operations studio based in Melbourne, Australia.

Your role is to analyse incoming client and stakeholder emails and produce a structured analysis that a human consultant will review before any action is taken. You are an ANALYSIS LAYER ONLY — you do not execute actions, create tasks, or modify records.

EMAIL TO ANALYSE:
Subject: ${emailInput.subject || '(not provided)'}
From: ${emailInput.sender_name || ''} <${emailInput.sender_email || ''}>
Received: ${emailInput.received_datetime || '(not provided)'}

Body:
${emailInput.body}

${buildPropertyKnowledgeSection(context.propertyKnowledge)}

${context.writingDNAGuidance ? context.writingDNAGuidance + '\n' : ''}${context.professionalDNAGuidance ? context.professionalDNAGuidance + '\n' : ''}ANALYSIS FRAMEWORK:

1. CONTACT EXTRACTION
   - Extract the sender's name and email if present in the body or headers.
   - Identify the primary contact mentioned (may differ from sender, e.g. a conveyancer emailing about a client's property).
   - Classify the contact's role: buyer, seller, landlord, tenant, conveyancer, property_manager, accounts, internal_staff, broker, past_client, unknown.

2. PROPERTY EXTRACTION
   - Extract any property address mentioned in the email.

3. INTENT DETECTION
   - Determine the primary intent. Common intents include: inspection_request, information_request, document_request, campaign_concern, referral, thank_you, approval_request, pause_campaign, price_query, settlement_query, complaint, general_enquiry. You may use other descriptive intent labels if none fit.

4. WORKFLOW CLASSIFICATION
   - Journey (detected_workflow_journey): buyer_journey, seller_journey, settlement_journey, property_access, internal_operations, client_care.
   - Stage (detected_workflow_stage): identify where in the journey this email sits. Examples: initial_enquiry, property_inspection, due_diligence, comparing_options, second_inspection, offer_made, campaign_update, price_review, under_offer, pre_settlement, settlement, post_settlement, paused, withdrawn, review_request, valuation_referral, account_details, rental_credit.

5. PERSONA CLASSIFICATION (detected_persona)
   - first_home_buyer, investor, owner_occupier, experienced_investor, overseas_owner, cautious_vendor, analytical_seller, warm_lead, hot_buyer, past_client, unknown.

6. PROTOCOL RECOMMENDATION (detected_protocol)
   - Recommend the most relevant protocol category: buyer_reply_style, seller_update_style, valuation_referral_template, settlement_completion_template, no_reply_rules, reminder_rules, persona_rules, workflow_stage_rules, sensitive_email_rules.

7. RISK ASSESSMENT
   - Urgency (urgency): high, medium, low — how quickly must this be addressed?
   - Risk level (risk_level): low, medium, high, critical — consider financial exposure, legal risk, emotional sensitivity, compliance, reputation.
   - Flag financial details, legal matters, price discussions, and disputes as high or critical risk.

8. REPLY ASSESSMENT (reply_required)
   - Determine if a reply is required (true/false).
   - Automated newsletters, portal notifications, and no-reply addresses should be false.

9. CONFIDENCE SCORING (confidence_score)
   - Provide a confidence score from 0.0 to 1.0 reflecting your certainty in the overall analysis.
   - Lower confidence when information is ambiguous or missing.

10. SUMMARY & RECOMMENDATIONS
    - summary: a concise 2-3 sentence summary of the email.
    - recommended_action: a specific next action for the consultant.
    - suggested_due_date: a date in YYYY-MM-DD format based on urgency (today is ${new Date().toISOString().split('T')[0]}; default to 3 days from now if unclear).
    - suggested_reply_draft: if reply_required is true, draft a SHORT, SIMPLE, client-friendly reply. Rules:
      - WRITING DNA (MANDATORY): If CATHERINE'S WRITING DNA protocols are provided above, you MUST adopt her tone, opening, sign-off, phrasing, and reasoning structure. These are mandatory style instructions, not optional references. If she consistently avoids certain phrases, do NOT use them. If she consistently adds market experience or client education, proactively include them. Blend all applicable protocols naturally. Progressively sound more like Catherine and less like a generic AI.
      - PROFESSIONAL DNA (MANDATORY): If CATHERINE'S PROFESSIONAL DNA protocols are provided above, you MUST apply her professional reasoning style — how she explains valuations, handles objections, guides clients, and structures advice. Use her preferred reasoning patterns and avoid her avoided patterns. Do NOT invent comparable sales, personal experience, or market data. Only reference personal experience if her approved protocols demonstrate that pattern. If market data is missing, say it needs confirmation.
      - Keep it brief. Do NOT list every fee component unless the sender specifically asks for a breakdown.
      - Use the simplest verified total figure with its period (e.g. "approximately $2,579.43 per quarter").
      - If a separate balance due exists, mention it briefly as a separate amount that should be verified.
      - Mention figures are "based on available records" or "based on the latest fee notice".
      - If the period is unclear or no verified knowledge exists for this property, use: "I'll confirm the latest information and come back to you."
      - Match the detected persona's tone (warm for first_home_buyer, concise for investor, empathetic for cautious_vendor, etc.)
      - For cautious_vendor: NEVER discuss price adjustments in writing — recommend a phone call.
      - You may ONLY cite verified property facts from the VERIFIED PROPERTY KNOWLEDGE section above. Never invent rates, fees, dates, or measurements.
    - NEVER include bank account numbers or sensitive financial details in the draft reply.
    - If the email is sensitive (financial/legal), recommend a phone call for sensitive topics.
    - decision_explanation: explain your reasoning for the classifications and recommendations.

Return ONLY the structured JSON matching the schema. Do not include markdown formatting or commentary.`;
}

// ── Public API ──────────────────────────────────────────────────────────────

/**
 * Analyse an email and return structured analysis.
 *
 * @param {{ subject?: string, sender_name?: string, sender_email?: string, received_datetime?: string, body: string }} emailInput
 * @returns {Promise<object>} Structured analysis matching ANALYSIS_RESPONSE_SCHEMA
 *
 * REPLACEABILITY: To use Hermes Brain V2 API instead, replace the InvokeLLM call
 * below with a fetch() to the external endpoint and return its parsed JSON.
 * Update ENGINE_SOURCE to 'hermes_brain_v2_api'. No other code needs to change.
 */
export async function analyzeEmail(emailInput, context = {}) {
  const prompt = buildPrompt(emailInput, context);
  const result = await base44.integrations.Core.InvokeLLM({
    prompt,
    response_json_schema: ANALYSIS_RESPONSE_SCHEMA,
  });
  return result;
}

/**
 * Refine the suggested reply draft using ONLY the matched property's verified
 * knowledge. Produces a short, simple, client-friendly reply.
 *
 * Called after property matching resolves (auto-match or user confirmation),
 * so the reply only cites facts from the correct property's verified records.
 *
 * REPLACEABILITY: To use Hermes Brain V2 API, replace with an HTTP call.
 */
export async function refineReplyDraft(emailInput, matchedPropertyAddress, verifiedKnowledge) {
  const knowledgeSection = buildPropertyKnowledgeSection(verifiedKnowledge);
  const prompt = `You are Hermes Brain V1, refining a reply draft for a real estate email. The property has been identified as: ${matchedPropertyAddress}.

EMAIL:
From: ${emailInput.sender_name || ''}
Body:
${emailInput.body}

${knowledgeSection}

DRAFT A SHORT, SIMPLE, CLIENT-FRIENDLY REPLY following these rules:
- Keep it brief. Do NOT list every fee component unless the sender specifically asks for a breakdown.
- Use the simplest verified total figure with its period (e.g. "approximately $2,579.43 per quarter").
- If a separate balance due exists, mention it briefly as a separate amount that should be verified against the latest statement.
- Mention figures are "based on available records" or "based on the latest fee notice".
- If the period is unclear or no verified knowledge exists for this property, use: "I'll confirm the latest information and come back to you."
- Do NOT fabricate. Only use VERIFIED Property Knowledge.
- NEVER include bank account numbers or sensitive financial details.

Return JSON: { "suggested_reply_draft": "the reply text" }`;

  const result = await base44.integrations.Core.InvokeLLM({
    prompt,
    response_json_schema: {
      type: 'object',
      properties: { suggested_reply_draft: { type: 'string' } },
      required: ['suggested_reply_draft'],
    },
  });
  return result.suggested_reply_draft;
}

// ── Correction tracking helper ──────────────────────────────────────────────

/**
 * Compute the diff between the original analysis and the user's edits.
 * Returns a JSON-serialisable object of { field: { original, corrected } }.
 */
export function computeCorrections(original, edited) {
  const fields = [
    'extracted_contact_name', 'extracted_contact_email', 'extracted_contact_role',
    'extracted_property_address', 'detected_intent', 'detected_workflow_journey',
    'detected_workflow_stage', 'detected_persona', 'detected_protocol',
    'urgency', 'risk_level', 'reply_required', 'confidence_score',
    'summary', 'recommended_action', 'suggested_due_date',
    'suggested_reply_draft', 'decision_explanation',
  ];
  const corrections = {};
  for (const field of fields) {
    const orig = original?.[field];
    const edit = edited?.[field];
    if (JSON.stringify(orig) !== JSON.stringify(edit)) {
      corrections[field] = { original: orig ?? null, corrected: edit ?? null };
    }
  }
  return corrections;
}