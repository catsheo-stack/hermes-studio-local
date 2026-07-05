/**
 * Hermes Studio — Property Matching Service
 * ------------------------------------------
 * Pure, framework-agnostic logic for matching a detected/entered property
 * address against existing Property records.
 *
 * Kept separate from the UI and the extraction engine so it can be reused by
 * the future Hermes Brain V2 rebuild without touching React components.
 *
 * Exported for VS Code rebuild: address normalisation + similarity scoring +
 * match classification (matched / possible_match / no_match).
 */

/**
 * Normalise an address string for comparison:
 * lowercases, standardises common abbreviations, strips punctuation, collapses whitespace.
 */
export function normalizeAddress(addr) {
  if (!addr) return '';
  let s = String(addr).toLowerCase().trim();
  // Standardise common Australian street-type abbreviations (both directions → short form)
  const abbr = [
    [/\bstreet\b/g, 'st'], [/\broad\b/g, 'rd'], [/\bavenue\b/g, 'ave'],
    [/\bdrive\b/g, 'dr'], [/\bcourt\b/g, 'ct'], [/\bplace\b/g, 'pl'],
    [/\blane\b/g, 'ln'], [/\bterrace\b/g, 'tce'], [/\bcrescent\b/g, 'cres'],
    [/\bboulevard\b/g, 'blvd'], [/\bhighway\b/g, 'hwy'], [/\bparade\b/g, 'pde'],
    [/\bunit\b/g, 'unit'], [/\bapartment\b/g, 'apt'],
  ];
  for (const [re, rep] of abbr) s = s.replace(re, rep);
  // Remove punctuation
  s = s.replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, ' ');
  // Collapse whitespace
  s = s.replace(/\s+/g, ' ').trim();
  return s;
}

/**
 * Token-based Jaccard similarity between two address strings (0.0 – 1.0).
 */
export function addressSimilarity(a, b) {
  const na = normalizeAddress(a);
  const nb = normalizeAddress(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  const ta = new Set(na.split(' '));
  const tb = new Set(nb.split(' '));
  let intersection = 0;
  ta.forEach((t) => { if (tb.has(t)) intersection += 1; });
  const union = ta.size + tb.size - intersection;
  return union > 0 ? intersection / union : 0;
}

/**
 * Partial match score — checks what proportion of the query address tokens
 * appear in the candidate address. Handles cases where the email mentions a
 * partial address like "43 Dryburgh" that should match "35–43 Dryburgh Street,
 * West Melbourne, Victoria 3003".
 *
 * Returns 1.0 if ALL query tokens are found in the candidate.
 */
export function partialMatchScore(query, candidate) {
  const nq = normalizeAddress(query);
  const nc = normalizeAddress(candidate);
  if (!nq || !nc) return 0;
  const queryTokens = nq.split(' ').filter(Boolean);
  if (queryTokens.length === 0) return 0;
  const candidateTokens = new Set(nc.split(' '));
  let matches = 0;
  for (const t of queryTokens) {
    if (candidateTokens.has(t)) matches++;
  }
  return matches / queryTokens.length;
}

/**
 * Match a candidate address against a list of Property records.
 * Uses both Jaccard similarity AND partial token matching (subset check).
 *
 * @param {string} address — the detected/selected address to match
 * @param {Array} properties — Property records (each with .address)
 * @returns {{ status: 'matched'|'possible_match'|'no_match', confidence: number, property: object|null }}
 *
 * Thresholds:
 *   >= 0.85  → matched (auto-link)
 *   >= 0.50  → possible_match (manual confirmation)
 *   < 0.50   → no_match
 */
export function matchPropertyByAddress(address, properties = []) {
  if (!address || !properties || properties.length === 0) {
    return { status: 'no_match', confidence: 0, property: null };
  }
  let best = null;
  let bestScore = 0;
  for (const p of properties) {
    if (!p.address) continue;
    const sim = addressSimilarity(address, p.address);
    const partial = partialMatchScore(address, p.address);
    const score = Math.max(sim, partial);
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  if (!best || bestScore < 0.5) {
    return { status: 'no_match', confidence: bestScore, property: best };
  }
  if (bestScore >= 0.85) {
    return { status: 'matched', confidence: bestScore, property: best };
  }
  return { status: 'possible_match', confidence: bestScore, property: best };
}

/**
 * Find ALL matching properties for a given address (not just the best).
 * Used by Email Analysis to show a confirmation popup when multiple matches exist.
 *
 * @param {string} address — the extracted email address to match
 * @param {Array} properties — Property records (each with .address)
 * @returns {Array<{ property: object, confidence: number, method: string }>}
 *   method: 'exact' (Jaccard >= 0.85), 'partial' (subset or similarity >= 0.50)
 */
export function findMatchingProperties(address, properties = []) {
  if (!address || !properties || properties.length === 0) return [];
  const scored = properties
    .filter((p) => p.address)
    .map((p) => {
      const sim = addressSimilarity(address, p.address);
      const partial = partialMatchScore(address, p.address);
      const confidence = Math.max(sim, partial);
      let method = 'no_match';
      if (sim >= 0.85) method = 'exact';
      else if (confidence >= 0.5) method = 'partial';
      return { property: p, confidence, method };
    })
    .filter((m) => m.confidence >= 0.5)
    .sort((a, b) => b.confidence - a.confidence);
  return scored;
}