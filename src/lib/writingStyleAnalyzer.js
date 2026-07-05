/**
 * Hermes Writing DNA — Style Analyzer
 * -----------------------------------
 * Compares an AI-suggested reply against Catherine's edited version and
 * extracts reusable writing-style patterns (tone, structure, phrasing).
 *
 * SINGLE replaceable point: to swap to Hermes Brain V2 API later, replace the
 * InvokeLLM call below with an HTTP call and return its parsed JSON.
 *
 * IMPORTANT: extracts STYLE only — never copies private client content or
 * specific dollar figures into the patterns. Abstracts them (e.g.
 * "uses comparable-sales price range" not the actual numbers).
 */
import { base44 } from '@/api/base44Client';

const STYLE_ANALYSIS_SCHEMA = {
  type: 'object',
  properties: {
    tone_detected: { type: 'string' },
    preferred_opening_style: { type: 'string' },
    preferred_sign_off: { type: 'string' },
    avg_sentence_length: { type: 'string', enum: ['short', 'medium', 'long', 'mixed'] },
    gives_direct_answer_first: { type: 'boolean' },
    softens_difficult_information: { type: 'boolean' },
    market_experience_added: { type: 'boolean' },
    client_education_added: { type: 'boolean' },
    email_category: { type: 'string' },
    style_patterns: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          pattern: { type: 'string' },
          description: { type: 'string' },
        },
        required: ['pattern', 'description'],
      },
    },
    preferred_phrases: { type: 'array', items: { type: 'string' } },
    avoided_phrases: { type: 'array', items: { type: 'string' } },
    reasoning_patterns: { type: 'array', items: { type: 'string' } },
    edit_summary: { type: 'string' },
    is_duplicate_of_existing: { type: 'boolean' },
    confidence_score: { type: 'number' },
  },
  required: ['tone_detected', 'edit_summary', 'confidence_score'],
};

/**
 * @param {string} aiReply  — the original AI-suggested reply
 * @param {string} userReply — Catherine's edited reply
 * @param {{ intent?, journey?, stage?, persona?, protocol?, subject? }} context
 * @returns {Promise<object>} Structured style analysis matching STYLE_ANALYSIS_SCHEMA
 */
export async function analyzeStyleDifference(aiReply, userReply, context = {}) {
  const prompt = `You are the Hermes Writing DNA Analyzer. Compare the AI-suggested reply with Catherine's edited version and extract REUSABLE WRITING-STYLE patterns (not content or facts).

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
- Protocol: ${context.protocol || '(unknown)'}

Analyse the differences and extract STYLE patterns. Detect:
- tone_detected: Catherine's overall tone (e.g. warm, direct, data-driven, reassuring).
- preferred_opening_style: how she typically opens replies.
- preferred_sign_off: how she signs off.
- avg_sentence_length: short / medium / long / mixed.
- gives_direct_answer_first: does she lead with the answer before any explanation?
- softens_difficult_information: does she soften bad news or difficult info?
- market_experience_added: did she add market context or personal sales experience?
- client_education_added: did she educate the client before recommending a next step?
- email_category: a short label for the category of email this is (e.g. "seller_price_review", "buyer_enquiry", "settlement_update", "general_follow_up"). Derived from the intent + protocol + journey.
- style_patterns: array of { pattern, description } — reusable style observations (e.g. "explains valuation limitations before giving a range", "gives practical price range from experience").
- preferred_phrases: phrases she commonly uses (abstract, reusable).
- avoided_phrases: phrases she removed from the AI draft (e.g. generic "I'll get back to you").
- reasoning_patterns: how she structures her reasoning (e.g. "context first, then answer, then next step").
- edit_summary: 1-2 sentence summary of what changed.
- is_duplicate_of_existing: true if this edit seems like the SAME style lesson Catherine has already applied before (same tone, same patterns). Set false if this is a genuinely new writing habit.
- confidence_score: 0.0 to 1.0 — how clearly the style pattern emerges. Higher if Catherine made substantial, consistent changes.

CRITICAL RULES:
- Extract STYLE and STRUCTURE only — never copy private client information, property addresses, or specific dollar figures into the patterns. Abstract them (e.g. "uses a comparable-sales price range" not the actual numbers).
- If the AI reply and Catherine's reply are nearly identical, set confidence_score low and note minimal changes in edit_summary.

Return ONLY the structured JSON matching the schema.`;

  const result = await base44.integrations.Core.InvokeLLM({
    prompt,
    response_json_schema: STYLE_ANALYSIS_SCHEMA,
  });
  return result;
}