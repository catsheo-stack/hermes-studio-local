/**
 * Hermes Professional DNA — Service
 * --------------------------------
 * CRUD + retrieval for ProfessionalDNA records. Framework-agnostic data layer.
 *
 * REPLACEABILITY: swap base44.entities.ProfessionalDNA calls for an HTTP client
 * to migrate to Hermes Brain V2 API later.
 */
import { base44 } from '@/api/base44Client';

/**
 * Fetch approved ProfessionalDNA records matching the given context fields.
 * Matches on any non-empty field present on both query and record.
 * Dimensions: intent, journey, stage, persona.
 */
export async function getCompatibleApprovedProfessionalDNA({ intent, journey, stage, persona }) {
  const all = await base44.entities.ProfessionalDNA.filter({ status: 'Approved' }, '-created_date', 80);
  return all.filter((d) => {
    let matchCount = 0;
    if (intent && d.related_intent && d.related_intent === intent) matchCount++;
    if (journey && d.related_journey && d.related_journey === journey) matchCount++;
    if (stage && d.related_stage && d.related_stage === stage) matchCount++;
    if (persona && d.related_persona && d.related_persona === persona) matchCount++;
    return matchCount >= 1;
  });
}

/** Recent approved records (general Catherine professional style). */
export async function getRecentApprovedProfessionalDNA(limit = 8) {
  return base44.entities.ProfessionalDNA.filter({ status: 'Approved' }, '-created_date', limit);
}

/** All ProfessionalDNA lessons linked to a given analysis log record. */
export async function getProfessionalDNAForAnalysis(analysisId) {
  if (!analysisId) return [];
  return base44.entities.ProfessionalDNA.filter({ original_analysis_id: analysisId }, '-created_date', 20);
}

export async function updateProfessionalDNAStatus(id, status) {
  const updates = { status };
  if (status === 'Approved') updates.approved_at = new Date().toISOString();
  return base44.entities.ProfessionalDNA.update(id, updates);
}

/**
 * Save Catherine's edited ProfessionalDNA lesson. Preserves current state to
 * version_history_json, applies edits, marks as Catherine-edited + Approved.
 */
export async function updateProfessionalDNAWithEdit(id, editData) {
  const existing = await base44.entities.ProfessionalDNA.get(id);
  const safeParseLocal = (str, fallback) => { try { return str ? JSON.parse(str) : fallback; } catch { return fallback; } };

  const history = safeParseLocal(existing.version_history_json, []);
  history.push({
    lesson_summary: existing.lesson_summary || '',
    reusable_rule: existing.reusable_rule || '',
    preferred_reasoning_patterns_json: existing.preferred_reasoning_patterns_json || '',
    avoided_reasoning_patterns_json: existing.avoided_reasoning_patterns_json || '',
    confidence_score: existing.confidence_score || 0,
    saved_at: new Date().toISOString(),
  });

  return base44.entities.ProfessionalDNA.update(id, {
    lesson_summary: editData.lesson_summary || '',
    reusable_rule: editData.reusable_rule || '',
    preferred_reasoning_patterns_json: JSON.stringify(editData.preferred_reasoning_patterns || []),
    avoided_reasoning_patterns_json: JSON.stringify(editData.avoided_reasoning_patterns || []),
    confidence_score: Number(editData.confidence_score) || 0,
    version_history_json: JSON.stringify(history),
    is_catherine_edited: true,
    status: 'Approved',
    approved_at: new Date().toISOString(),
  });
}

/**
 * Find an existing approved ProfessionalDNA record covering the same category +
 * context fingerprint. Used by the continuous-learning loop to avoid duplicates.
 */
export async function findDuplicateProfessionalDNA(context) {
  const all = await base44.entities.ProfessionalDNA.filter({ status: 'Approved' }, '-created_date', 80);
  return all.find((d) => {
    if (context.category && d.dna_category && d.dna_category !== context.category) return false;
    if (context.intent && d.related_intent && d.related_intent !== context.intent) return false;
    if (context.journey && d.related_journey && d.related_journey !== context.journey) return false;
    if (context.stage && d.related_stage && d.related_stage !== context.stage) return false;
    if (context.persona && d.related_persona && d.related_persona !== context.persona) return false;
    return true;
  });
}

/** Boost an existing record's confidence and merge new reasoning patterns. */
export async function boostProfessionalDNA(id, newLesson) {
  const existing = await base44.entities.ProfessionalDNA.get(id);
  const safeParseLocal = (str, fallback) => { try { return str ? JSON.parse(str) : fallback; } catch { return fallback; } };
  const mergeUnique = (a, b) => Array.from(new Set([...(a || []), ...(b || [])]));

  const mergedPreferred = mergeUnique(safeParseLocal(existing.preferred_reasoning_patterns_json, []), newLesson.preferred_reasoning_patterns || []);
  const mergedAvoided = mergeUnique(safeParseLocal(existing.avoided_reasoning_patterns_json, []), newLesson.avoided_reasoning_patterns || []);

  const oldConf = Number(existing.confidence_score) || 0;
  const newConf = Number(newLesson.confidence_score) || 0;
  const boostedConf = Math.min(1, Math.round(((oldConf * 0.6) + (Math.max(oldConf, newConf) * 0.4)) * 100) / 100);

  return base44.entities.ProfessionalDNA.update(id, {
    preferred_reasoning_patterns_json: JSON.stringify(mergedPreferred),
    avoided_reasoning_patterns_json: JSON.stringify(mergedAvoided),
    confidence_score: boostedConf,
    application_count: (Number(existing.application_count) || 0) + 1,
  });
}