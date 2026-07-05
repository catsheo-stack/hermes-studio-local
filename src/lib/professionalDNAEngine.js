/**
 * Hermes Professional DNA — Engine V1
 * -----------------------------------
 * Extends the Writing DNA learning engine into a Professional DNA framework.
 * Hermes learns not just HOW Catherine writes, but HOW SHE THINKS as a property
 * professional — across four categories:
 *
 *   1. Writing DNA       — tone, phrasing, sentence structure, conciseness
 *   2. Valuation DNA     — price estimates, comparable sales, market range,
 *                          valuation limitations, personal sales experience
 *   3. Advisory DNA      — guiding clients, explaining risks, next steps,
 *                          educating without overwhelming
 *   4. Objection Handling — responding to disagreement, price questioning,
 *                          softening difficult messages, reassuring without
 *                          overpromising
 *
 * REPLACEABILITY: to use Hermes Brain V2 API, replace the InvokeLLM call in
 * classifyEditIntoCategories() with an HTTP call. No other code needs to change.
 *
 * SAFETY RULES (enforced in guidance):
 *  - Do not invent facts, comparable sales, or personal experience.
 *  - Only use personal experience if Catherine's approved examples support it.
 *  - If market data is missing, say it needs confirmation.
 */
import { base44 } from '@/api/base44Client';
import { findDuplicateProfessionalDNA, boostProfessionalDNA } from '@/lib/professionalDNAService';

export const PROFESSIONAL_DNA_CATEGORIES = [
  'writing_dna',
  'valuation_dna',
  'advisory_dna',
  'objection_handling_dna',
];

export const CATEGORY_LABELS = {
  writing_dna: 'Writing DNA',
  valuation_dna: 'Valuation DNA',
  advisory_dna: 'Advisory DNA',
  objection_handling_dna: 'Objection Handling DNA',
};

/**
 * Maps email intents to the Professional DNA categories most relevant to them.
 * Used for display and prioritisation — all compatible approved records are
 * still blended, but this communicates which categories are expected.
 */
export const INTENT_CATEGORY_MAP = {
  price_query: ['valuation_dna', 'objection_handling_dna', 'writing_dna'],
  valuation_concern: ['valuation_dna', 'objection_handling_dna', 'writing_dna'],
  campaign_concern: ['objection_handling_dna', 'advisory_dna', 'writing_dna'],
  complaint: ['objection_handling_dna', 'advisory_dna', 'writing_dna'],
  information_request: ['advisory_dna', 'writing_dna'],
  general_enquiry: ['advisory_dna', 'writing_dna'],
};

export function getCategoriesForIntent(intent) {
  return INTENT_CATEGORY_MAP[intent] || ['writing_dna', 'advisory_dna'];
}

// ── Classification schema ───────────────────────────────────────────────────

const CLASSIFICATION_SCHEMA = {
  type: 'object',
  properties: {
    lessons: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          dna_category: { type: 'string', enum: PROFESSIONAL_DNA_CATEGORIES },
          dna_subcategory: { type: 'string' },
          lesson_summary: { type: 'string' },
          reusable_rule: { type: 'string' },
          preferred_reasoning_patterns: { type: 'array', items: { type: 'string' } },
          avoided_reasoning_patterns: { type: 'array', items: { type: 'string' } },
          confidence_score: { type: 'number' },
        },
        required: ['dna_category', 'lesson_summary', 'confidence_score'],
      },
    },
  },
  required: ['lessons'],
};

// ── Classify an edit into Professional DNA categories ───────────────────────

/**
 * Analyse the difference between the AI reply and Catherine's edited reply,
 * and identify which Professional DNA categories are demonstrated.
 *
 * @param {string} aiReply  — the original AI-suggested reply
 * @param {string} userReply — Catherine's edited reply
 * @param {{ intent?, journey?, stage?, persona?, subject? }} context
 * @returns {Promise<Array>} lessons — one per detected category
 */
export async function classifyEditIntoCategories(aiReply, userReply, context = {}) {
  const prompt = `You are the Hermes Professional DNA Classifier. Compare the AI-suggested reply with Catherine's edited version and identify which PROFESSIONAL DNA categories are demonstrated by her changes.

AI SUGGESTED REPLY:
"""
${aiReply}
"""

CATHERINE'S EDITED REPLY:
"""
${userReply}
"""

CONTEXT:
- Intent: ${context.intent || '(unknown)'}
- Journey: ${context.journey || '(unknown)'}
- Stage: ${context.stage || '(unknown)'}
- Persona: ${context.persona || '(unknown)'}

PROFESSIONAL DNA CATEGORIES — detect which are present in Catherine's edits:

1. writing_dna — Tone, phrase preference, sentence structure, concise vs detailed reply style. Example: Catherine removes "I'll get back to you" (avoiding generic deferral).

2. valuation_dna — How Catherine explains price estimates, comparable sales, market range, valuation limitations, personal sales experience, apartment size, car space, buyer pool, lending concerns. Example: Catherine adds "Having personally sold a few properties nearby..."

3. advisory_dna — How Catherine guides clients, explains risks, gives next steps, educates without overwhelming. Example: Catherine adds a brief explanation before recommending a next step.

4. objection_handling_dna — How Catherine responds to disagreement, handles clients questioning price, softens difficult messages, reassures without overpromising. Example: Catherine rewords a blunt rejection into a softer, professional response.

For EACH category that is clearly demonstrated by Catherine's changes, return a lesson object with:
- dna_category: one of the four categories above.
- dna_subcategory: a short label (e.g. "market_experience", "avoid_generic_deferral", "explain_limitations_first", "soften_disagreement").
- lesson_summary: 1-2 sentence summary of the professional lesson.
- reusable_rule: a concise, reusable instruction Catherine would want Hermes to follow (e.g. "Explain valuation limitations before giving a range", "Provide market range where available", "Use personal experience only when genuinely relevant").
- preferred_reasoning_patterns: array of reasoning approaches Catherine prefers (e.g. "context first, then answer, then next step", "give direct answer before explanation").
- avoided_reasoning_patterns: array of reasoning approaches Catherine avoids (e.g. "generic deferral without timeframe", "over-explaining without a clear answer").
- confidence_score: 0.0 to 1.0 — how clearly the pattern emerges.

CRITICAL RULES:
- Only return categories that are CLEARLY demonstrated by the edit. Do not return a category if the edit doesn't show a pattern in that area.
- Extract REASONING and JUDGEMENT patterns — never copy private client information, property addresses, or specific dollar figures. Abstract them.
- If the AI reply and Catherine's reply are nearly identical, return an empty lessons array.
- Return at most one lesson per category.

Return ONLY the structured JSON matching the schema.`;

  const result = await base44.integrations.Core.InvokeLLM({
    prompt,
    response_json_schema: CLASSIFICATION_SCHEMA,
  });
  return result.lessons || [];
}

// ── Build guidance from approved Professional DNA records ──────────────────

/**
 * Build prompt guidance from approved ProfessionalDNA records, grouped by
 * category. Includes mandatory safety rules.
 *
 * @param {Array} dnaRecords — approved ProfessionalDNA records
 * @returns {{ guidance: string, metadata: { categories_applied, lessons_used, lessons, match_reason } }}
 */
export function buildProfessionalDNAGuidance(dnaRecords) {
  if (!dnaRecords || dnaRecords.length === 0) {
    return { guidance: '', metadata: null };
  }

  const safeParseLocal = (str) => { try { return str ? JSON.parse(str) : []; } catch { return []; } };

  // Group by category
  const byCategory = {};
  dnaRecords.forEach((d) => {
    const cat = d.dna_category || 'writing_dna';
    if (!byCategory[cat]) byCategory[cat] = [];
    byCategory[cat].push(d);
  });

  const sections = [];
  const categoriesApplied = [];
  const allLessons = [];
  let totalConf = 0;
  let confCount = 0;

  Object.keys(byCategory).forEach((cat) => {
    const records = byCategory[cat];
    const label = CATEGORY_LABELS[cat] || cat;
    const parts = [];

    records.forEach((r, i) => {
      const preferred = safeParseLocal(r.preferred_reasoning_patterns_json);
      const avoided = safeParseLocal(r.avoided_reasoning_patterns_json);

      const lessonParts = [];
      if (r.lesson_summary) lessonParts.push(r.lesson_summary);
      if (r.reusable_rule) lessonParts.push(`Rule: ${r.reusable_rule}`);
      if (preferred.length) lessonParts.push(`Preferred reasoning: ${preferred.join('; ')}`);
      if (avoided.length) lessonParts.push(`Avoid reasoning: ${avoided.join('; ')}`);
      if (lessonParts.length === 0) return;
      parts.push(`  ${i + 1}. ${lessonParts.join(' | ')}`);

      allLessons.push({
        category: cat,
        summary: r.lesson_summary || r.reusable_rule || '',
        reusable_rule: r.reusable_rule || '',
      });

      const conf = Number(r.confidence_score) || 0;
      if (conf > 0) { totalConf += conf; confCount++; }
    });

    if (parts.length === 0) return;
    const subcat = records[0].dna_subcategory ? ` (${records[0].dna_subcategory})` : '';
    sections.push(`[${label}${subcat}]:\n${parts.join('\n')}`);

    const catConf = records.reduce((s, r) => s + (Number(r.confidence_score) || 0), 0) / records.length;
    categoriesApplied.push({
      category: cat,
      label,
      lesson_count: records.length,
      confidence: Math.round(catConf * 100) / 100,
    });
  });

  const guidance = `CATHERINE'S PROFESSIONAL DNA — APPROVED PROFESSIONAL JUDGEMENT PROTOCOLS (these are INSTRUCTIONS for how Catherine thinks and reasons as a property professional; adopt her reasoning patterns, how she explains valuations, handles objections, and guides clients; do NOT invent facts, comparable sales, or personal experience; only reference personal experience if her approved protocols demonstrate that pattern; if market data is missing, say it needs confirmation):

${sections.join('\n\n')}

SAFETY RULES (MANDATORY):
- Do NOT invent comparable sales, market data, or personal experience.
- Only reference personal experience if Catherine's approved protocols above demonstrate that pattern.
- If market data or figures are missing from VERIFIED PROPERTY KNOWLEDGE, use: "I'll confirm the latest information and come back to you."
- Never overpromise or guarantee outcomes. Reassure professionally without false certainty.`;

  const metadata = {
    categories_applied: categoriesApplied,
    lessons_used: dnaRecords.length,
    lessons: allLessons,
    match_reason: categoriesApplied.length > 1
      ? `Blended ${categoriesApplied.length} professional categories`
      : 'Matched 1 professional category',
  };

  return { guidance, metadata };
}

// ── Learn Professional DNA from an approved edit ────────────────────────────

/**
 * Learn from an approved edit: classify the diff into Professional DNA
 * categories, then create or boost ProfessionalDNA records (one per category).
 *
 * @param {object} analysisRecord — the saved AIAnalysisLog record (needs .id)
 * @param {string} originalAiReply — the original AI suggested reply
 * @param {string} userReply — Catherine's edited reply
 * @returns {Promise<{ records: Array, lessonCount: number, categories: Array, action: string }>}
 */
export async function learnProfessionalDNAFromEdit(analysisRecord, originalAiReply, userReply) {
  const context = {
    intent: analysisRecord.detected_intent,
    journey: analysisRecord.detected_workflow_journey,
    stage: analysisRecord.detected_workflow_stage,
    persona: analysisRecord.detected_persona,
    subject: analysisRecord.original_subject,
  };

  const lessons = await classifyEditIntoCategories(originalAiReply, userReply, context);

  if (!lessons || lessons.length === 0) {
    return { records: [], lessonCount: 0, categories: [], action: 'ignored' };
  }

  const records = [];
  const categories = [];
  let overallAction = 'created';

  for (const lesson of lessons) {
    let action = 'created';
    let record = null;

    // Continuous learning: check for duplicate approved DNA in this category
    try {
      const existing = await findDuplicateProfessionalDNA({
        category: lesson.dna_category,
        intent: context.intent,
        journey: context.journey,
        stage: context.stage,
        persona: context.persona,
      });
      if (existing) {
        record = await boostProfessionalDNA(existing.id, lesson);
        action = 'boosted';
        overallAction = 'boosted';
      }
    } catch (e) { /* create new */ }

    if (action === 'created') {
      record = await base44.entities.ProfessionalDNA.create({
        dna_category: lesson.dna_category,
        dna_subcategory: lesson.dna_subcategory || '',
        related_intent: context.intent || '',
        related_journey: context.journey || '',
        related_stage: context.stage || '',
        related_persona: context.persona || '',
        original_analysis_id: analysisRecord.id,
        source_email_subject: analysisRecord.original_subject || '',
        original_ai_reply: originalAiReply,
        catherine_edited_reply: userReply,
        lesson_summary: lesson.lesson_summary || '',
        reusable_rule: lesson.reusable_rule || '',
        preferred_reasoning_patterns_json: JSON.stringify(lesson.preferred_reasoning_patterns || []),
        avoided_reasoning_patterns_json: JSON.stringify(lesson.avoided_reasoning_patterns || []),
        confidence_score: Number(lesson.confidence_score) || 0,
        application_count: 1,
        status: 'Draft',
      });
    }

    records.push(record);
    if (!categories.includes(lesson.dna_category)) categories.push(lesson.dna_category);
  }

  return { records, lessonCount: records.length, categories, action: overallAction };
}