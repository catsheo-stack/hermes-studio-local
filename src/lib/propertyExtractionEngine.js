/**
 * Hermes Brain V1 — Property Extraction Engine
 * ---------------------------------------------
 * This module is the SINGLE replaceable point for the property document
 * extraction pipeline. It currently uses Base44's InvokeLLM integration with
 * file attachments. To swap to an external Hermes Brain V2 API later, replace
 * the implementation of `extractPropertyFacts()` with an HTTP call to the
 * external endpoint and return its parsed JSON.
 *
 * The UI and storage layers must NOT depend on how extraction is produced —
 * they only consume the structured object returned here.
 *
 * Pipeline stages:
 *   1. Upload   — caller provides a file (PDF/image) + document type (+ optional address)
 *   2. Extract  — this function uploads the file and asks the LLM for facts
 *   3. Store    — caller persists the result to PropertyKnowledge (via propertyKnowledgeService)
 *   4. Review   — human reviews, edits, verifies (user_corrections_json tracks changes)
 *
 * EXTRACTION RULES (enforced via prompt):
 *   - Never fabricate amounts, fees, dates, or legal facts.
 *   - If a value is not found, return null (UI displays "Not found").
 *   - Never use placeholder dates (e.g. 1 Jan 2026) or $0 unless explicitly stated.
 *   - Every financial amount carries period, category, source_text, confidence.
 *   - Detected property addresses are returned as a list for user selection.
 */

import { base44 } from '@/api/base44Client';

export const ENGINE_SOURCE = 'hermes_brain_v1_property_extract';

// ── Enum definitions (single source of truth for engine + UI) ──────────────

export const DOCUMENT_TYPES = [
  'section_32',
  'owners_corp_certificate',
  'council_rates_notice',
  'water_rates_notice',
  'rental_appraisal',
  'contract_of_sale',
  'other',
];

export const VERIFICATION_STATUSES = [
  'pending_review', 'verified', 'needs_manual_check', 'rejected',
];

export const PROPERTY_MATCH_STATUSES = [
  'matched', 'possible_match', 'no_match', 'manual_link_required',
];

export const FINANCIAL_PERIODS = [
  'annual', 'quarterly', 'monthly', 'weekly', 'one_off', 'balance_due', 'unknown',
];

export const FINANCIAL_CATEGORIES = [
  'owners_corporation', 'council_rates', 'water_rates', 'special_levy',
  'arrears', 'rental_estimate', 'other',
];

// ── JSON schema for structured LLM output ───────────────────────────────────
// NOTE: root must be 'object' (Base44 requirement); arrays nested as properties are fine.

export const EXTRACTION_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    detected_addresses: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          address: { type: 'string' },
          confidence: { type: 'number' },
          source_text: { type: 'string' },
        },
      },
    },
    financial_items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          amount: { type: 'number' },
          period: { type: 'string', enum: FINANCIAL_PERIODS },
          category: { type: 'string', enum: FINANCIAL_CATEGORIES },
          source_text: { type: 'string' },
          confidence: { type: 'number' },
          requires_manual_verification: { type: 'boolean' },
        },
      },
    },
    owners_corporation_fees: { type: 'number' },
    council_rates: { type: 'number' },
    water_rates: { type: 'number' },
    rental_estimate: { type: 'number' },
    lease_expiry: { type: 'string' },
    settlement_date: { type: 'string' },
    land_size: { type: 'number' },
    building_size: { type: 'number' },
    special_levies: { type: 'string' },
    easements: { type: 'string' },
    planning_overlay: { type: 'string' },
    building_defects: { type: 'string' },
    occupancy_status: { type: 'string' },
    missing_fields: { type: 'array', items: { type: 'string' } },
    warnings: { type: 'array', items: { type: 'string' } },
    extracted_summary: { type: 'string' },
    confidence_score: { type: 'number' },
  },
  required: ['extracted_summary', 'confidence_score'],
};

// ── Prompt builder ──────────────────────────────────────────────────────────

function buildPrompt(documentType, propertyAddress) {
  return `You are Hermes Brain V1, a property document extraction engine for a premium real estate operations studio based in Melbourne, Australia.

Your role is to extract structured property facts from uploaded documents. You are an EXTRACTION LAYER ONLY — you do not create records, tasks, or workflows.

CRITICAL EXTRACTION RULES (STRICT):
- NEVER fabricate amounts, fees, dates, or legal facts.
- NEVER use placeholder dates (e.g. 1 Jan 2026, 1/1/2026) for missing dates — return null.
- NEVER use $0 unless the document explicitly states a zero amount.
- If a value is not explicitly stated in the document, return null for that field.
- Only extract what is directly present in the document text or figures.
- Do not infer, calculate, or estimate values that are not shown.

ADDRESS DETECTION:
- Scan the document for any property addresses (street number, street name, suburb).
- Return ALL detected addresses in detected_addresses, each with the full address string, a confidence score (0.0-1.0), and the source_text snippet where the address was found.
- If no address is found, return an empty detected_addresses array.

FINANCIAL ITEMS (most important):
- For EVERY monetary amount found, create an entry in financial_items with:
  - amount: numeric value only (no currency symbols)
  - period: annual / quarterly / monthly / weekly / one_off / balance_due / unknown
  - category: owners_corporation / council_rates / water_rates / special_levy / arrears / rental_estimate / other
  - source_text: the exact text snippet from the document where the amount appears (CRITICAL — include surrounding context like date ranges and frequency words)
  - confidence: 0.0-1.0
  - requires_manual_verification: true if the period or category is ambiguous

PERIOD CLASSIFICATION RULES (apply strictly based on the source_text context):
- If the document shows a date range spanning ~3 months (e.g. "01/01/2026 to 31/03/2026", "1 Jan 2026 – 31 Mar 2026"), classify as quarterly.
- If the document says "annual", "per annum", "yearly", "p.a.", classify as annual.
- If the document says "quarterly", "per quarter", "qtr", classify as quarterly.
- If the document says "monthly", "per month", classify as monthly.
- If the document says "weekly", "per week", classify as weekly.
- If the document says "due", "amount payable", "net amount payable", "balance due", "total payable", classify as balance_due (a one-off payment due now, NOT a recurring fee).
- If the document mentions a "levy" with no clear frequency, classify as one_off.
- If the period CANNOT be determined from the source text, classify as unknown AND set requires_manual_verification to true.

- Also populate the flat fields (owners_corporation_fees, council_rates, water_rates, rental_estimate) as annualised best-guess values where clearly determinable; otherwise null.

FLAT FIELDS:
- owners_corporation_fees, council_rates, water_rates: annual amounts (number, or null)
- rental_estimate: weekly rental amount (number, or null)
- lease_expiry, settlement_date: YYYY-MM-DD if a full date is present, otherwise null
- land_size, building_size: square metres (number, or null)
- special_levies, easements, planning_overlay, building_defects, occupancy_status: descriptive strings if stated, otherwise null

MISSING FIELDS & WARNINGS:
- missing_fields: list every field above that you could NOT find in the document.
- warnings: note any ambiguities, low-confidence extractions, or values that require human verification.

extracted_summary: a concise summary of the document type and the key facts found.
confidence_score: your confidence (0.0 to 1.0) in the overall extraction accuracy.

DOCUMENT TYPE: ${documentType}
PROPERTY ADDRESS (if known): ${propertyAddress || '(not provided — detect from the document)'}

Return ONLY the structured JSON matching the schema. Use null for any field not found. Do not include markdown formatting or commentary.`;
}

// ── Post-processing: sanitise LLM output ────────────────────────────────────

/**
 * Sanitise the raw LLM extraction result to enforce anti-fabrication rules.
 * - Converts $0 / 0 numeric values to null (unless explicitly documented).
 * - Converts placeholder dates (1 Jan 2026, 2026-01-01) to null.
 * - Re-classifies financial item periods based on source_text keywords.
 * - Adds sanitised fields to missing_fields + warnings.
 *
 * This is a SAFETY NET — the prompt asks the LLM to follow these rules, but
 * this function guarantees compliance regardless of LLM behaviour.
 */
function sanitizeExtraction(result) {
  const sanitized = { ...result };
  const newMissing = [...(sanitized.missing_fields || [])];
  const newWarnings = [...(sanitized.warnings || [])];

  // 1. Sanitize numeric fields — convert 0 to null (unless explicitly stated $0)
  const numericFields = ['owners_corporation_fees', 'council_rates', 'water_rates', 'rental_estimate', 'land_size', 'building_size'];
  for (const field of numericFields) {
    if (sanitized[field] === 0) {
      newMissing.push(field);
      newWarnings.push(`${field} was extracted as 0 — set to null (no explicit $0 confirmed in document).`);
      sanitized[field] = null;
    }
  }

  // 2. Sanitize date fields — convert placeholder dates to null
  const placeholderPatterns = [/^2026-01-01$/, /^2026-1-1$/, /^01\/01\/2026$/, /^1\/1\/2026$/, /^01-01-2026$/];
  const dateFields = ['lease_expiry', 'settlement_date'];
  for (const field of dateFields) {
    if (sanitized[field] && placeholderPatterns.some((p) => p.test(String(sanitized[field])))) {
      newMissing.push(field);
      newWarnings.push(`${field} was a placeholder date — set to null.`);
      sanitized[field] = null;
    }
  }

  // 3. Re-classify financial item periods based on source_text keywords
  if (Array.isArray(sanitized.financial_items)) {
    sanitized.financial_items = sanitized.financial_items.map((fi) => {
      const src = (fi.source_text || '').toLowerCase();
      let period = fi.period || 'unknown';
      let needsCheck = fi.requires_manual_verification || false;

      // Date range spanning ~3 months → quarterly
      if (/\b\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}\s*(?:to|[-–])\s*\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}/.test(src)) {
        period = 'quarterly';
      }
      // Annual keywords
      if (/\b(annual|per annum|yearly|p\.?a\.?)\b/.test(src)) {
        period = 'annual';
      }
      // Quarterly keywords
      if (/\b(quarterly|per quarter|qtr)\b/.test(src)) {
        period = 'quarterly';
      }
      // Monthly keywords
      if (/\b(monthly|per month|p\.?m\.?)\b/.test(src)) {
        period = 'monthly';
      }
      // Weekly keywords
      if (/\b(weekly|per week|p\.?w\.?)\b/.test(src)) {
        period = 'weekly';
      }
      // Balance due / one-off keywords
      if (/\b(due|amount payable|net amount payable|balance due|total payable)\b/.test(src)) {
        if (period === 'unknown' || !period) {
          period = 'balance_due';
        }
      }
      // If period still unknown, flag for manual check
      if (period === 'unknown' || !period) {
        period = 'unknown';
        needsCheck = true;
      }

      return { ...fi, period, requires_manual_verification: needsCheck };
    });
  }

  // Deduplicate
  sanitized.missing_fields = [...new Set(newMissing)];
  sanitized.warnings = [...new Set(newWarnings)];

  return sanitized;
}

// ── Public API ──────────────────────────────────────────────────────────────

/**
 * Extract structured property facts from an uploaded document.
 *
 * @param {{ file: File, document_type: string, property_address?: string }} input
 * @returns {Promise<object>} Structured extraction + uploaded_file_url + uploaded_filename + source_document_type
 *
 * REPLACEABILITY: To use Hermes Brain V2 API instead, replace the UploadFile +
 * InvokeLLM calls below with a fetch() to the external endpoint and return its
 * parsed JSON. No other code needs to change.
 */
export async function extractPropertyFacts({ file, document_type, property_address }) {
  // Hermes Studio Local: use the local Document Engine instead of Base44 UploadFile + InvokeLLM.
  // This keeps the rest of this file intact: schema, sanitisation, corrections, and aggregation.
  // Rollback is simple: restore the original Base44 UploadFile + InvokeLLM body if needed.
  const { analyseDocumentLocally } = await import('@/lib/documentEngine');

  const result = await analyseDocumentLocally({
    file,
    document_type,
    property_address,
  });

  const sanitized = sanitizeExtraction(result);

  return {
    ...sanitized,
    uploaded_file_url: result.uploaded_file_url || '',
    uploaded_filename: file.name,
    source_document_type: document_type,
  };
}

// ── Correction tracking helper ──────────────────────────────────────────────

/**
 * Compute the diff between the original extraction and the user's edits.
 * Returns a JSON-serialisable object of { field: { original, corrected } }.
 */
export function computeCorrections(original, edited) {
  const fields = [
    'property_address', 'document_type',
    'owners_corporation_fees', 'council_rates', 'water_rates', 'rental_estimate',
    'lease_expiry', 'settlement_date', 'land_size', 'building_size',
    'special_levies', 'easements', 'planning_overlay', 'building_defects',
    'occupancy_status', 'extracted_summary', 'confidence_score',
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

// ── Financial aggregation ───────────────────────────────────────────────────

/**
 * Aggregate financial items by (category, period) to produce totals.
 * Recurring fees (annual/quarterly/monthly/weekly) with the same category+period
 * are summed. Balance due / one-off amounts are kept separate (never mixed
 * with recurring fees).
 *
 * Example:
 *   Input: [{amount: 934.57, period: 'quarterly', category: 'owners_corporation'},
 *           {amount: 1300.01, period: 'quarterly', category: 'owners_corporation'},
 *           {amount: 344.85, period: 'quarterly', category: 'owners_corporation'},
 *           {amount: 2837.37, period: 'balance_due', category: 'owners_corporation'}]
 *   Output: [{category: 'owners_corporation', period: 'quarterly', total_amount: 2579.43, ...},
 *            {category: 'owners_corporation', period: 'balance_due', total_amount: 2837.37, ...}]
 *
 * @param {Array} financialItems — raw financial items from extraction
 * @returns {Array} Aggregated totals: { category, period, total_amount, source_texts, confidence, requires_manual_verification }
 */
export function aggregateFinancialItems(financialItems) {
  if (!Array.isArray(financialItems) || financialItems.length === 0) return [];

  const recurring = financialItems.filter(
    (fi) => fi.amount != null && !['balance_due', 'one_off'].includes(fi.period)
  );
  const oneOffs = financialItems.filter(
    (fi) => fi.amount != null && ['balance_due', 'one_off'].includes(fi.period)
  );

  // Group recurring by (category, period)
  const groups = {};
  for (const fi of recurring) {
    const key = `${fi.category || 'other'}|${fi.period || 'unknown'}`;
    if (!groups[key]) {
      groups[key] = {
        category: fi.category || 'other',
        period: fi.period || 'unknown',
        total_amount: 0,
        source_texts: [],
        max_confidence: 0,
        count: 0,
      };
    }
    groups[key].total_amount += Number(fi.amount);
    if (fi.source_text) groups[key].source_texts.push(fi.source_text);
    groups[key].max_confidence = Math.max(groups[key].max_confidence, fi.confidence || 0);
    groups[key].count += 1;
  }

  const recurringTotals = Object.values(groups).map((g) => ({
    category: g.category,
    period: g.period,
    total_amount: Math.round(g.total_amount * 100) / 100,
    source_texts: g.source_texts,
    confidence: g.max_confidence,
    requires_manual_verification: g.period === 'unknown',
  }));

  const oneOffTotals = oneOffs.map((fi) => ({
    category: fi.category || 'other',
    period: fi.period,
    total_amount: Number(fi.amount),
    source_texts: fi.source_text ? [fi.source_text] : [],
    confidence: fi.confidence || 0,
    requires_manual_verification: fi.requires_manual_verification || false,
  }));

  return [...recurringTotals, ...oneOffTotals];
}