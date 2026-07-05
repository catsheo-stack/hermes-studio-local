/**
 * Hermes Writing DNA — Engine V1.1
 * --------------------------------
 * Orchestrates learning from edited replies and applying approved WritingDNA
 * to future suggested replies.
 *
 * V1.1 improvements:
 *  - Context-matched DNA injected BEFORE every reply generation.
 *  - Blends multiple compatible protocols (not just one).
 *  - Continuous learning: deduplicates, boosts confidence for repeated behaviour.
 *  - Returns structured metadata (matched_protocols, writing_confidence,
 *    lessons_used, lessons_ignored, match_reason) for debug display.
 *
 * REPLACEABILITY: to use Hermes Brain V2 API, replace the InvokeLLM call in
 * refineReplyWithDNA() and the analyzeStyleDifference import with HTTP calls.
 * No other code needs to change.
 *
 * Rules:
 *  - Learns style/structure/tone/reasoning — never blindly copies old replies.
 *  - Never reveals private client information from old replies.
 *  - Never invents facts — property figures still come from verified Property
 *    Knowledge only.
 *  - User must approve before any reply is sent (handled by the review UI).
 */
import { base44 } from '@/api/base44Client';
import { analyzeStyleDifference } from '@/lib/writingStyleAnalyzer';
import { buildPropertyKnowledgeSection } from '@/lib/analysisEngine';
import { findDuplicateDNA, boostWritingDNA } from '@/lib/writingDNAService';

const safeParse = (str, fallback) => {
  try { return str ? JSON.parse(str) : fallback; } catch { return fallback; }
};

// ── Protocol label derivation ──────────────────────────────────────────────

function deriveProtocolLabel(d) {
  const parts = [];
  if (d.protocol) parts.push(d.protocol.replace(/_/g, ' '));
  if (d.email_category) parts.push(d.email_category.replace(/_/g, ' '));
  if (d.tone_detected && d.tone_detected !== parts.join(' ')) parts.push(d.tone_detected);
  return parts.filter(Boolean).join(' · ') || 'Catherine style';
}

// ── Build blended guidance from multiple approved DNA records ───────────────

/**
 * Build prompt guidance from approved WritingDNA records, blending multiple
 * compatible protocols. Deduplicates patterns and phrases across records,
 * weights by confidence, and returns structured metadata for debug display.
 *
 * @param {Array} dnaRecords — approved WritingDNA records
 * @returns {{ guidance: string, metadata: { matched_protocols, writing_confidence, lessons_used, lessons_ignored, match_reason } }}
 */
export function buildWritingDNAGuidance(dnaRecords) {
  if (!dnaRecords || dnaRecords.length === 0) {
    return { guidance: '', metadata: null };
  }

  // Deduplicate patterns across all records (by pattern text)
  const seenPatterns = new Set();
  const allPatterns = [];
  const allPreferred = new Set();
  const allAvoided = new Set();
  const allReasoning = new Set();
  let totalConf = 0;
  let confCount = 0;

  const matchedProtocols = dnaRecords.map((d) => {
    const patterns = safeParse(d.style_patterns_json, []);
    const preferred = safeParse(d.preferred_phrases_json, []);
    const avoided = safeParse(d.avoided_phrases_json, []);
    const reasoning = safeParse(d.reasoning_patterns_json, []);

    patterns.forEach((p) => {
      const label = typeof p === 'string' ? p : p.pattern;
      if (!seenPatterns.has(label)) {
        seenPatterns.add(label);
        allPatterns.push(typeof p === 'string' ? p : p.pattern);
      }
    });
    preferred.forEach((p) => allPreferred.add(p));
    avoided.forEach((a) => allAvoided.add(a));
    reasoning.forEach((r) => allReasoning.add(r));

    const conf = Number(d.confidence_score) || 0;
    if (conf > 0) { totalConf += conf; confCount++; }

    return {
      id: d.id,
      label: deriveProtocolLabel(d),
      tone: d.tone_detected || '',
      confidence: conf,
      application_count: Number(d.application_count) || 0,
    };
  });

  // Build blended instruction sections
  const sections = [];
  dnaRecords.forEach((d, i) => {
    const parts = [];
    if (d.tone_detected) parts.push(`Tone: ${d.tone_detected}`);
    if (d.preferred_opening_style) parts.push(`Opening: ${d.preferred_opening_style}`);
    if (d.preferred_sign_off) parts.push(`Sign-off: ${d.preferred_sign_off}`);
    const pats = safeParse(d.style_patterns_json, []);
    if (Array.isArray(pats) && pats.length) {
      parts.push(`Patterns: ${pats.map((p) => (typeof p === 'string' ? p : p.pattern)).join('; ')}`);
    }
    const pref = safeParse(d.preferred_phrases_json, []);
    if (Array.isArray(pref) && pref.length) parts.push(`Preferred phrases: ${pref.join('; ')}`);
    const avd = safeParse(d.avoided_phrases_json, []);
    if (Array.isArray(avd) && avd.length) parts.push(`Avoid: ${avd.join('; ')}`);
    const reas = safeParse(d.reasoning_patterns_json, []);
    if (Array.isArray(reas) && reas.length) parts.push(`Reasoning: ${reas.join('; ')}`);
    if (d.market_experience_added) parts.push('Adds personal market experience');
    if (d.client_education_added) parts.push('Educates client before recommending next step');
    if (d.gives_direct_answer_first) parts.push('Gives direct answer first');
    if (d.softens_difficult_information) parts.push('Softens difficult information');
    if (d.reusable_rule) parts.push(`REUSABLE RULE (Catherine's explicit instruction — follow precisely): ${d.reusable_rule}`);
    if (parts.length === 0) return;
    sections.push(`  ${i + 1}. [${deriveProtocolLabel(d)}${d.application_count > 1 ? ` (reinforced ${d.application_count}×)` : ''}] ${parts.join(' | ')}`);
  });

  // Blended cross-record summaries (deduplicated)
  const blended = [];
  if (allPatterns.length > 0) blended.push(`Blended patterns (apply all that are relevant): ${allPatterns.join('; ')}`);
  if (allPreferred.size > 0) blended.push(`Preferred phrases (use naturally, do not overuse): ${Array.from(allPreferred).join('; ')}`);
  if (allAvoided.size > 0) blended.push(`Phrases to AVOID (Catherine removes these from AI drafts): ${Array.from(allAvoided).join('; ')}`);
  if (allReasoning.size > 0) blended.push(`Reasoning structure: ${Array.from(allReasoning).join('; ')}`);

  const guidance = `CATHERINE'S WRITING DNA — APPROVED STYLE PROTOCOLS (these are INSTRUCTIONS for how to write, not reference material; adopt her tone, structure, phrasing and reasoning; do NOT copy client-specific content or specific figures from old replies; do NOT invent facts; still use only verified property knowledge for any figures):

${sections.join('\n')}

${blended.length > 0 ? 'BLENDED GUIDANCE:\n' + blended.join('\n') : ''}

IMPORTANT: Blend ALL applicable protocols above naturally. If multiple protocols seem to conflict, prioritise the one with higher confidence / more reinforcements. Progressively sound more like Catherine and less like a generic AI.`;

  const writingConfidence = confCount > 0 ? Math.round((totalConf / confCount) * 100) / 100 : 0;

  const metadata = {
    matched_protocols: matchedProtocols,
    writing_confidence: writingConfidence,
    lessons_used: dnaRecords.length,
    lessons_ignored: 0,
    match_reason: dnaRecords.length > 1
      ? `Blended ${dnaRecords.length} compatible protocols`
      : 'Matched 1 approved protocol',
  };

  return { guidance, metadata };
}

// ── Learn from an approved edit (continuous learning) ───────────────────────

/**
 * Learn from an approved edit: analyse the diff, then either create a new
 * WritingDNA record OR boost an existing duplicate's confidence and merge
 * new phrases. This is the continuous-learning loop.
 *
 * @param {object} analysisRecord — the saved AIAnalysisLog record (needs .id)
 * @param {string} originalAiReply — the original AI suggested reply
 * @param {string} userReply — Catherine's edited reply
 * @returns {Promise<{ writingDNA: object|null, style: object, action: 'created'|'boosted'|'ignored' }>}
 */
export async function learnFromEdit(analysisRecord, originalAiReply, userReply) {
  const context = {
    intent: analysisRecord.detected_intent,
    journey: analysisRecord.detected_workflow_journey,
    stage: analysisRecord.detected_workflow_stage,
    persona: analysisRecord.detected_persona,
    protocol: analysisRecord.detected_protocol,
    subject: analysisRecord.original_subject,
  };

  const style = await analyzeStyleDifference(originalAiReply, userReply, context);

  const emailCategory = style.email_category || '';
  const patterns = (style.style_patterns || []).map((p) => ({ pattern: p.pattern, description: p.description }));

  // Continuous learning: check for duplicate approved DNA
  let action = 'created';
  let writingDNA = null;

  if (style.is_duplicate_of_existing) {
    const existing = await findDuplicateDNA({
      intent: context.intent,
      journey: context.journey,
      stage: context.stage,
      persona: context.persona,
      protocol: context.protocol,
      email_category: emailCategory,
      tone_detected: style.tone_detected,
    });
    if (existing) {
      // Boost existing record instead of creating a duplicate
      writingDNA = await boostWritingDNA(existing.id, style);
      action = 'boosted';
    }
  }

  if (action === 'created') {
    writingDNA = await base44.entities.WritingDNA.create({
      original_analysis_id: analysisRecord.id,
      email_subject: analysisRecord.original_subject || '',
      email_intent: analysisRecord.detected_intent || '',
      workflow_journey: analysisRecord.detected_workflow_journey || '',
      workflow_stage: analysisRecord.detected_workflow_stage || '',
      persona: analysisRecord.detected_persona || 'unknown',
      protocol: analysisRecord.detected_protocol || '',
      email_category: emailCategory,
      ai_suggested_reply: originalAiReply,
      user_edited_reply: userReply,
      edit_summary: style.edit_summary || '',
      tone_detected: style.tone_detected || '',
      style_patterns_json: JSON.stringify(patterns),
      preferred_phrases_json: JSON.stringify(style.preferred_phrases || []),
      avoided_phrases_json: JSON.stringify(style.avoided_phrases || []),
      reasoning_patterns_json: JSON.stringify(style.reasoning_patterns || []),
      market_experience_added: !!style.market_experience_added,
      client_education_added: !!style.client_education_added,
      gives_direct_answer_first: !!style.gives_direct_answer_first,
      softens_difficult_information: !!style.softens_difficult_information,
      preferred_opening_style: style.preferred_opening_style || '',
      preferred_sign_off: style.preferred_sign_off || '',
      confidence_score: Number(style.confidence_score) || 0,
      application_count: 1,
      status: 'Draft',
    });
  }

  const editSummaryJson = JSON.stringify({
    edit_summary: style.edit_summary || '',
    tone_detected: style.tone_detected || '',
    preferred_opening_style: style.preferred_opening_style || '',
    preferred_sign_off: style.preferred_sign_off || '',
    avg_sentence_length: style.avg_sentence_length || '',
    gives_direct_answer_first: !!style.gives_direct_answer_first,
    softens_difficult_information: !!style.softens_difficult_information,
    email_category: emailCategory,
    learning_action: action,
  });

  const lessonsJson = JSON.stringify({
    tone_detected: style.tone_detected || '',
    email_category: emailCategory,
    style_patterns: patterns,
    preferred_phrases: style.preferred_phrases || [],
    avoided_phrases: style.avoided_phrases || [],
    reasoning_patterns: style.reasoning_patterns || [],
    market_experience_added: !!style.market_experience_added,
    client_education_added: !!style.client_education_added,
    learning_action: action,
  });

  await base44.entities.AIAnalysisLog.update(analysisRecord.id, {
    user_edited_reply: userReply,
    edit_summary_json: editSummaryJson,
    writing_dna_lessons_json: lessonsJson,
  });

  return { writingDNA, style, action };
}

// ── Refine reply with blended Writing DNA ──────────────────────────────────

/**
 * Refine a reply using Catherine's approved WritingDNA style + verified
 * property knowledge. Blends multiple compatible protocols.
 *
 * @param {object} emailInput — { subject, sender_name, body, ... }
 * @param {object} analysis — the analysis result (intent, persona, etc.)
 * @param {Array} dnaRecords — approved WritingDNA records matching the context
 * @param {Array} verifiedKnowledge — verified PropertyKnowledge records
 * @returns {Promise<{ reply: string, metadata: object }>}
 */
export async function refineReplyWithDNA(emailInput, analysis, dnaRecords, verifiedKnowledge, professionalDNAGuidance = '') {
  const { guidance: dnaGuidance, metadata } = buildWritingDNAGuidance(dnaRecords);
  const knowledgeSection = buildPropertyKnowledgeSection(verifiedKnowledge || []);

  const prompt = `You are Hermes Brain V1, writing a reply in Catherine's personal writing style. The property has been identified and the analysis is complete.

EMAIL:
From: ${emailInput.sender_name || ''}
Body:
${emailInput.body}

ANALYSIS CONTEXT:
- Intent: ${analysis.detected_intent || '(unknown)'}
- Journey: ${analysis.detected_workflow_journey || '(unknown)'}
- Stage: ${analysis.detected_workflow_stage || '(unknown)'}
- Persona: ${analysis.detected_persona || 'unknown'}
- Protocol: ${analysis.detected_protocol || '(unknown)'}
- Email Category: ${analysis.email_category || '(unknown)'}

${knowledgeSection}

${dnaGuidance || '(No approved Writing DNA protocols yet — write a professional, courteous reply using verified property knowledge only.)'}

${professionalDNAGuidance}

DRAFT A SHORT, SIMPLE, CLIENT-FRIENDLY REPLY in Catherine's style:
- You MUST adopt the tone, opening style, sign-off, sentence rhythm and reasoning structure from the WRITING DNA above. These are instructions, not suggestions.
- Blend ALL applicable protocols naturally. If Catherine consistently avoids certain phrases, do NOT use them. If she consistently adds market experience, proactively include it.
- Learn the STYLE — do NOT copy client-specific content, property addresses, or specific figures from old replies.
- Do NOT invent facts. For any property figures, use ONLY the verified property knowledge above. If a figure is missing or unverified, use: "I'll confirm the latest information and come back to you."
- Keep it brief. Use the simplest verified total figure with its period.
- Match the persona's needs (warm for first_home_buyer, concise for investor, etc.).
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
  return { reply: result.suggested_reply_draft, metadata };
}