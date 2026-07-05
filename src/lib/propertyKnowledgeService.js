/**
 * Hermes Studio — Property Knowledge Service
 * ------------------------------------------
 * Persistence + verification + property-linking layer for PropertyKnowledge.
 *
 * This service sits between the UI and the Base44 SDK so that the storage logic
 * is isolated and easily replaceable by the future Hermes Brain V2 API.
 *
 * Responsibilities:
 *   - Save an extracted record (with address matching + property linking)
 *   - Retrieve verified knowledge (used by Email Analysis)
 *   - Retrieve knowledge linked to a Property (used by Property detail page)
 *   - Update verification status
 *   - Create a new Property from an unlinked knowledge record
 */

import { base44 } from '@/api/base44Client';
import { matchPropertyByAddress } from '@/lib/propertyMatchingService';

const ENTITY = base44.entities.PropertyKnowledge;

const isValidDate = (val) => val && /^\d{4}-\d{2}-\d{2}$/.test(val);

/**
 * Fetch all Verified PropertyKnowledge records (newest first).
 * Used by Email Analysis to ground suggested replies in verified facts only.
 */
export async function getVerifiedKnowledge(limit = 50) {
  return ENTITY.filter({ verification_status: 'verified' }, '-created_date', limit);
}

/**
 * Fetch all PropertyKnowledge records linked to a given Property.
 */
export async function getKnowledgeForProperty(propertyId, limit = 50) {
  return ENTITY.filter({ linked_property_id: propertyId }, '-created_date', limit);
}

/**
 * Save an extracted record to PropertyKnowledge, attempting to match it to an
 * existing Property by address. Auto-links on high-confidence matches.
 *
 * @param {object} record — the extraction result (from propertyExtractionEngine)
 * @param {Array} properties — existing Property records for matching
 * @returns {Promise<{ saved: object, match: object }>}
 */
export async function saveKnowledge(record, properties = []) {
  const selectedAddress = record.selected_property_address || record.property_address || '';
  const detectedList = record.detected_addresses || [];
  const addressConfidence = detectedList.length > 0
    ? (detectedList[0]?.confidence ?? 0)
    : (record.address_detection_confidence ?? 0);

  const match = selectedAddress ? matchPropertyByAddress(selectedAddress, properties) : null;
  const matchStatus = match ? match.status : 'no_match';
  const matchConfidence = match ? match.confidence : 0;
  const linkedPropertyId = match && match.status === 'matched' ? match.property.id : '';

  const saved = await ENTITY.create({
    property_address: selectedAddress,
    document_type: record.document_type || 'other',
    uploaded_filename: record.uploaded_filename || '',
    uploaded_file_url: record.uploaded_file_url || '',
    owners_corporation_fees: record.owners_corporation_fees ?? null,
    council_rates: record.council_rates ?? null,
    water_rates: record.water_rates ?? null,
    rental_estimate: record.rental_estimate ?? null,
    lease_expiry: isValidDate(record.lease_expiry) ? record.lease_expiry : null,
    settlement_date: isValidDate(record.settlement_date) ? record.settlement_date : null,
    land_size: record.land_size ?? null,
    building_size: record.building_size ?? null,
    special_levies: record.special_levies || '',
    easements: record.easements || '',
    planning_overlay: record.planning_overlay || '',
    building_defects: record.building_defects || '',
    occupancy_status: record.occupancy_status || '',
    extracted_summary: record.extracted_summary || '',
    raw_extraction_json: record.raw_extraction_json || '',
    user_corrections_json: '',
    verification_status: 'pending_review',
    source_document_type: record.source_document_type || record.document_type || '',
    confidence_score: Number(record.confidence_score) || 0,
    reviewed_at: '',
    detected_property_addresses_json: JSON.stringify(detectedList),
    selected_property_address: selectedAddress,
    address_detection_confidence: addressConfidence,
    missing_fields_json: JSON.stringify(record.missing_fields || []),
    extraction_warnings_json: JSON.stringify(record.warnings || []),
    financial_items_json: JSON.stringify(record.financial_items || []),
    linked_property_id: linkedPropertyId,
    property_match_status: matchStatus,
    property_match_confidence: matchConfidence,
  });

  return { saved, match };
}

/**
 * Update verification status + reviewed_at timestamp.
 */
export async function updateVerificationStatus(id, status) {
  return ENTITY.update(id, {
    verification_status: status,
    reviewed_at: new Date().toISOString(),
  });
}

/**
 * Create a new Property record from an unlinked knowledge record's address,
 * then link the knowledge record to the new Property.
 */
export async function createAndLinkProperty(knowledgeId, address) {
  const property = await base44.entities.Property.create({ address });
  await ENTITY.update(knowledgeId, {
    linked_property_id: property.id,
    property_match_status: 'matched',
    property_match_confidence: 1,
  });
  return property;
}

/**
 * Manually link a knowledge record to an existing Property.
 */
export async function linkToProperty(knowledgeId, propertyId) {
  return ENTITY.update(knowledgeId, {
    linked_property_id: propertyId,
    property_match_status: 'matched',
    property_match_confidence: 1,
  });
}