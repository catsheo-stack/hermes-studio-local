/**
 * Hermes Writing DNA — Service
 * ----------------------------
 * CRUD + retrieval for WritingDNA records. Framework-agnostic data layer.
 *
 * REPLACEABILITY: swap base44.entities.WritingDNA calls for an HTTP client
 * to migrate to Hermes Brain V2 API later.
 */
import { base44 } from '@/api/base44Client';

export async function createWritingDNA(data) {
  return base44.entities.WritingDNA.create(data);
}

/**
 * Fetch approved WritingDNA records matching the given context fields.
 * Matches on any non-empty field that is present on both the query and the record.
 * Dimensions: intent, journey, stage, persona, protocol, email_category.
 */
export async function getApprovedDNAForContext({ intent, journey, stage, persona, protocol, email_category }) {
  const all = await base44.entities.WritingDNA.filter({ status: 'Approved' }, '-created_date', 80);
  return all.filter((d) => {
    if (intent && d.email_intent && d.email_intent !== intent) return false;
    if (journey && d.workflow_journey && d.workflow_journey !== journey) return false;
    if (stage && d.workflow_stage && d.workflow_stage !== stage) return false;
    if (persona && d.persona && d.persona !== persona) return false;
    if (protocol && d.protocol && d.protocol !== protocol) return false;
    if (email_category && d.email_category && d.email_category !== email_category) return false;
    return true;
  });
}

/**
 * Broad match: approved records that share AT LEAST ONE context dimension.
 * Used to blend multiple compatible protocols (e.g. seller style + concise style
 * + market experience) instead of selecting only one.
 */
export async function getCompatibleApprovedDNA({ intent, journey, stage, persona, protocol, email_category }) {
  const all = await base44.entities.WritingDNA.filter({ status: 'Approved' }, '-created_date', 80);
  return all.filter((d) => {
    let matchCount = 0;
    if (intent && d.email_intent && d.email_intent === intent) matchCount++;
    if (journey && d.workflow_journey && d.workflow_journey === journey) matchCount++;
    if (stage && d.workflow_stage && d.workflow_stage === stage) matchCount++;
    if (persona && d.persona && d.persona === persona) matchCount++;
    if (protocol && d.protocol && d.protocol === protocol) matchCount++;
    if (email_category && d.email_category && d.email_category === email_category) matchCount++;
    return matchCount >= 1;
  });
}

/** Fallback: most recent approved records (general Catherine style). */
export async function getRecentApprovedDNA(limit = 8) {
  return base44.entities.WritingDNA.filter({ status: 'Approved' }, '-created_date', limit);
}

/** All WritingDNA lessons linked to a given analysis log record. */
export async function getWritingDNAForAnalysis(analysisId) {
  if (!analysisId) return [];
  return base44.entities.WritingDNA.filter({ original_analysis_id: analysisId }, '-created_date', 10);
}

export async function updateWritingDNAStatus(id, status) {
  const updates = { status };
  if (status === 'Approved') updates.approved_at = new Date().toISOString();
  return base44.entities.WritingDNA.update(id, updates);
}

/**
 * Save Catherine's edited WritingDNA protocol. Preserves the current state
 * to version_history_json, applies her edits, marks the record as Catherine-edited,
 * and approves it for immediate use in future reply generation.
 *
 * @param {string} id — WritingDNA record id
 * @param {object} editData — { edit_summary, tone_detected, style_patterns[], preferred_phrases[], avoided_phrases[], reasoning_patterns[], dna_category, dna_subcategory, confidence_score, reusable_rule }
 * @returns {Promise<object>} updated record
 */
export async function updateWritingDNAWithEdit(id, editData) {
  const existing = await base44.entities.WritingDNA.get(id);
  const safeParseLocal = (str, fallback) => { try { return str ? JSON.parse(str) : fallback; } catch { return fallback; } };

  // Push the current (pre-edit) state into version history
  const history = safeParseLocal(existing.version_history_json, []);
  history.push({
    edit_summary: existing.edit_summary || '',
    tone_detected: existing.tone_detected || '',
    style_patterns_json: existing.style_patterns_json || '',
    preferred_phrases_json: existing.preferred_phrases_json || '',
    avoided_phrases_json: existing.avoided_phrases_json || '',
    reasoning_patterns_json: existing.reasoning_patterns_json || '',
    dna_category: existing.dna_category || '',
    dna_subcategory: existing.dna_subcategory || '',
    reusable_rule: existing.reusable_rule || '',
    confidence_score: existing.confidence_score || 0,
    is_catherine_edited: !!existing.is_catherine_edited,
    saved_at: new Date().toISOString(),
  });

  return base44.entities.WritingDNA.update(id, {
    edit_summary: editData.edit_summary || '',
    tone_detected: editData.tone_detected || '',
    style_patterns_json: JSON.stringify(editData.style_patterns || []),
    preferred_phrases_json: JSON.stringify(editData.preferred_phrases || []),
    avoided_phrases_json: JSON.stringify(editData.avoided_phrases || []),
    reasoning_patterns_json: JSON.stringify(editData.reasoning_patterns || []),
    dna_category: editData.dna_category || '',
    dna_subcategory: editData.dna_subcategory || '',
    reusable_rule: editData.reusable_rule || '',
    confidence_score: Number(editData.confidence_score) || 0,
    version_history_json: JSON.stringify(history),
    is_catherine_edited: true,
    status: 'Approved',
    approved_at: new Date().toISOString(),
  });
}

/**
 * Find an existing approved WritingDNA record that covers the same context +
 * tone fingerprint. Used by the continuous-learning loop to avoid duplicates
 * and instead boost confidence for repeated behaviour.
 */
export async function findDuplicateDNA(context) {
  const all = await base44.entities.WritingDNA.filter({ status: 'Approved' }, '-created_date', 80);
  return all.find((d) => {
    if (context.intent && d.email_intent && d.email_intent !== context.intent) return false;
    if (context.journey && d.workflow_journey && d.workflow_journey !== context.journey) return false;
    if (context.stage && d.workflow_stage && d.workflow_stage !== context.stage) return false;
    if (context.persona && d.persona && d.persona !== context.persona) return false;
    if (context.protocol && d.protocol && d.protocol !== context.protocol) return false;
    if (context.email_category && d.email_category && d.email_category !== context.email_category) return false;
    if (context.tone_detected && d.tone_detected && d.tone_detected !== context.tone_detected) return false;
    return true;
  });
}

/** Boost an existing record's confidence and merge new phrases/patterns. */
export async function boostWritingDNA(id, newStyle) {
  const existing = await base44.entities.WritingDNA.get(id);
  const safeParse = (str, fallback) => { try { return str ? JSON.parse(str) : fallback; } catch { return fallback; } };
  const mergeUnique = (a, b) => Array.from(new Set([...(a || []), ...(b || [])]));

  const existingPatterns = safeParse(existing.style_patterns_json, []);
  const newPatterns = (newStyle.style_patterns || []).map((p) => ({ pattern: p.pattern, description: p.description }));
  const mergedPatterns = [...existingPatterns];
  for (const np of newPatterns) {
    if (!mergedPatterns.some((ep) => ep.pattern === np.pattern)) mergedPatterns.push(np);
  }

  const mergedPreferred = mergeUnique(safeParse(existing.preferred_phrases_json, []), newStyle.preferred_phrases || []);
  const mergedAvoided = mergeUnique(safeParse(existing.avoided_phrases_json, []), newStyle.avoided_phrases || []);
  const mergedReasoning = mergeUnique(safeParse(existing.reasoning_patterns_json, []), newStyle.reasoning_patterns || []);

  // Boost confidence: weighted average leaning toward the higher of the two
  const oldConf = Number(existing.confidence_score) || 0;
  const newConf = Number(newStyle.confidence_score) || 0;
  const boostedConf = Math.min(1, Math.round(((oldConf * 0.6) + (Math.max(oldConf, newConf) * 0.4)) * 100) / 100);

  return base44.entities.WritingDNA.update(id, {
    style_patterns_json: JSON.stringify(mergedPatterns),
    preferred_phrases_json: JSON.stringify(mergedPreferred),
    avoided_phrases_json: JSON.stringify(mergedAvoided),
    reasoning_patterns_json: JSON.stringify(mergedReasoning),
    confidence_score: boostedConf,
    application_count: (Number(existing.application_count) || 0) + 1,
    market_experience_added: existing.market_experience_added || !!newStyle.market_experience_added,
    client_education_added: existing.client_education_added || !!newStyle.client_education_added,
    gives_direct_answer_first: existing.gives_direct_answer_first || !!newStyle.gives_direct_answer_first,
    softens_difficult_information: existing.softens_difficult_information || !!newStyle.softens_difficult_information,
  });
}