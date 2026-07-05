/**
 * Hermes Local Document Engine - Property Fact Extractor
 * ------------------------------------------------------
 * Temporary browser-side parser for local testing.
 *
 * Refinement focus:
 * - Owners Corporation notices are treated as levy invoices.
 * - "Current Payable" remains the amount due now, not a fake annual fee.
 * - Date ranges are converted into frequency labels: quarterly/monthly/annual.
 * - Annual estimates are separated and clearly marked as calculated/not directly stated.
 * - OC table rows are parsed more carefully for PDFs and JPG OCR text.
 * - Normal Admin/Maintenance rows are not mislabelled as special levies.
 */

const AMOUNT_RE = /\$?\s*([0-9]{1,3}(?:,[0-9]{3})*\.\d{2}|[0-9]{4,}\.\d{2}|[0-9]+\.\d{2})/g;

function toNumber(value) {
  if (value == null) return null;
  const n = Number(String(value).replace(/,/g, '').replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}

function money(value) {
  const n = toNumber(value);
  return n == null ? null : n;
}

function compactText(text) {
  return String(text || '')
    .replace(/\r/g, '\n')
    .replace(/[\t ]+/g, ' ')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\n+/g, '\n')
    .trim();
}

function oneLine(text) {
  return compactText(text).replace(/\n/g, ' ').replace(/\s+/g, ' ').trim();
}

function firstMatch(text, patterns) {
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) return match;
  }
  return null;
}

function normaliseDate(raw) {
  const value = String(raw || '').trim();
  if (!value) return null;

  const dmy = value.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})$/);
  if (dmy) {
    const day = dmy[1].padStart(2, '0');
    const month = dmy[2].padStart(2, '0');
    const year = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];
    return `${year}-${month}-${day}`;
  }

  const parsed = new Date(value);
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
  return value;
}

function parseDateObject(raw) {
  const iso = normaliseDate(raw);
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

function daysBetween(fromRaw, toRaw) {
  const from = parseDateObject(fromRaw);
  const to = parseDateObject(toRaw);
  if (!from || !to) return null;
  return Math.round((to.getTime() - from.getTime()) / 86400000) + 1;
}

function detectPeriodFromDateRange(fromRaw, toRaw) {
  const days = daysBetween(fromRaw, toRaw);
  if (days == null) return 'unknown';
  if (days >= 80 && days <= 100) return 'quarterly';
  if (days >= 27 && days <= 32) return 'monthly';
  if (days >= 360 && days <= 370) return 'annual';
  if (days >= 6 && days <= 8) return 'weekly';
  return 'unknown';
}

function annualise(amount, period) {
  const n = toNumber(amount);
  if (n == null) return null;
  if (period === 'annual') return n;
  if (period === 'quarterly') return Math.round(n * 4 * 100) / 100;
  if (period === 'monthly') return Math.round(n * 12 * 100) / 100;
  if (period === 'weekly') return Math.round(n * 52 * 100) / 100;
  return null;
}

function detectPeriod(sourceText, fallback = 'unknown') {
  const src = String(sourceText || '').toLowerCase();

  const range = src.match(/(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4})\s*(?:to|[-–])\s*(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4})/i);
  if (range) {
    const period = detectPeriodFromDateRange(range[1], range[2]);
    if (period !== 'unknown') return period;
  }

  if (/\b(annual|annually|per annum|yearly|p\.?a\.?)\b/.test(src)) return 'annual';
  if (/\b(quarterly|per quarter|qtr)\b/.test(src)) return 'quarterly';
  if (/\b(monthly|per month|p\.?m\.?)\b/.test(src)) return 'monthly';
  if (/\b(weekly|per week|p\.?w\.?)\b/.test(src)) return 'weekly';
  if (/\b(amount payable|net amount payable|balance due|total payable|due now|gross amount)\b/.test(src)) return 'balance_due';
  if (/\b(special levy|one[ -]?off)\b/.test(src)) return 'one_off';
  return fallback;
}

function extractDate(text, labelPatterns) {
  for (const pattern of labelPatterns) {
    const match = text.match(pattern);
    if (match?.[1]) return normaliseDate(match[1]);
  }
  return null;
}

function addUniqueAddress(candidates, address, confidence, sourceText) {
  const cleaned = String(address || '')
    .replace(/\s+/g, ' ')
    .replace(/,+$/, '')
    .replace(/\bVictoria\s+(\d{4})\b/i, 'Victoria $1')
    .trim();
  if (!cleaned) return;

  const key = cleaned.toLowerCase();
  if (candidates.some((item) => item.address.toLowerCase() === key)) return;
  candidates.push({ address: cleaned, confidence, source_text: sourceText || cleaned });
}

function extractAddressCandidates(text, providedAddress = '') {
  const candidates = [];
  if (providedAddress) addUniqueAddress(candidates, providedAddress, 0.95, 'Provided by user');

  const flat = oneLine(text);

  // Prefer the actual OC/property address over postal/care-of addresses.
  const ocAddressMatch = flat.match(/\bOC Address\s*[:\-]?\s*([^\n]+?\b(?:Victoria|VIC)\s*\d{4})/i);
  if (ocAddressMatch?.[1]) addUniqueAddress(candidates, ocAddressMatch[1], 0.92, `OC Address: ${ocAddressMatch[1]}`);

  const buildingLotMatch = flat.match(/\bBuilding\s*\/\s*Lot No\.?\s*([^\n]+?)\s+((?:\d+[a-zA-Z]?[-–]\d+[a-zA-Z]?|\d+[a-zA-Z]?\s*\/\s*\d+[a-zA-Z]?|\d+[a-zA-Z]?)\s+[A-Z][A-Za-z' -]+\s+(?:Street|St|Road|Rd|Avenue|Ave|Drive|Dr|Court|Ct|Lane|Ln|Place|Pl|Parade|Pde|Terrace|Tce|Crescent|Cres|Boulevard|Blvd)[^\n]+?(?:Victoria|VIC)\s*\d{4})/i);
  if (buildingLotMatch?.[2]) addUniqueAddress(candidates, buildingLotMatch[2], 0.88, buildingLotMatch[0]);

  const addressPattern = /\b(?:unit\s*)?\d+[a-zA-Z]?(?:\s*[-–]\s*\d+[a-zA-Z]?)?(?:\s*\/\s*\d+[a-zA-Z]?)?\s+[A-Z][A-Za-z' -]+\s+(?:Street|St|Road|Rd|Avenue|Ave|Drive|Dr|Court|Ct|Lane|Ln|Place|Pl|Parade|Pde|Terrace|Tce|Crescent|Cres|Boulevard|Blvd)\b(?:,?\s+[A-Z][A-Za-z' -]+)?(?:,?\s+(?:Victoria|VIC)\s*\d{4})?/g;
  let match;
  while ((match = addressPattern.exec(flat)) !== null) {
    const source = match[0];
    // Lower confidence for postal/care-of addresses.
    const before = flat.slice(Math.max(0, match.index - 80), match.index).toLowerCase();
    const isPostal = before.includes('c/-') || before.includes('postal') || before.includes('office address');
    addUniqueAddress(candidates, source, isPostal ? 0.55 : 0.75, source);
  }

  return candidates.sort((a, b) => b.confidence - a.confidence);
}

function makeFinancialItem({ amount, period, category, sourceText, confidence = 0.85, requiresManualVerification = false, label = '' }) {
  return {
    amount: toNumber(amount),
    period,
    category,
    source_text: String(sourceText || '').slice(0, 900),
    confidence,
    requires_manual_verification: Boolean(requiresManualVerification || period === 'unknown'),
    label,
  };
}

function parseMoneyAfterLabel(text, patterns) {
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match?.[1]) return toNumber(match[1]);
  }
  return null;
}

function allAmounts(text) {
  const amounts = [];
  AMOUNT_RE.lastIndex = 0;
  let match;
  while ((match = AMOUNT_RE.exec(String(text || ''))) !== null) {
    const n = toNumber(match[1]);
    if (n != null) amounts.push(n);
  }
  return amounts;
}

function isOwnersCorporationNotice(text) {
  const lower = String(text || '').toLowerCase();
  return (
    lower.includes('owners corporation fee notice') ||
    lower.includes('owners corporation') ||
    lower.includes('body corporate') ||
    lower.includes('strata levy') ||
    lower.includes('oc address')
  );
}

function classifyOcRow(rowText) {
  if (/\b(cladding|rectification|remediation)\b/i.test(rowText)) {
    return { category: 'special_levy', label: 'Cladding / special levy' };
  }
  if (/\b(special levy|special)\b/i.test(rowText)) {
    return { category: 'special_levy', label: 'Special levy' };
  }
  if (/\b(maint|maintenance|sinking|capital)\b/i.test(rowText)) {
    return { category: 'owners_corporation', label: 'Maintenance fund' };
  }
  if (/\badmin\b/i.test(rowText)) {
    return { category: 'owners_corporation', label: 'Admin fund' };
  }
  return { category: 'owners_corporation', label: 'Owners corporation levy' };
}

function extractInvoicePeriod(flat) {
  const match = flat.match(/(?:For the period|period)\s+(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4})\s*(?:to|[-–])\s*(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4})/i)
    || flat.match(/(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4})\s*(?:to|[-–])\s*(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4})/i);

  if (!match) return { from: null, to: null, period: 'unknown', source: '' };

  return {
    from: normaliseDate(match[1]),
    to: normaliseDate(match[2]),
    period: detectPeriodFromDateRange(match[1], match[2]),
    source: match[0],
  };
}

function extractOcRows(flat, netAmountPayable) {
  const rows = [];
  const rowRegex = /(?:For the period\s*)?(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4})\s*(?:to|[-–])\s*(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4})(.*?)(?=(?:For the period\s*)?\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}\s*(?:to|[-–])|Arrears|Gross Amount|Net Amount Payable|DEFT|How to Pay|$)/gi;

  let row;
  while ((row = rowRegex.exec(flat)) !== null) {
    const from = row[1];
    const to = row[2];
    const body = String(row[3] || '').replace(/\s+/g, ' ').trim();
    const rowText = `${from} to ${to} ${body}`.trim();

    if (!/\b(Admin|Maint|Maintenance|Cladding|Levy|Normal|Interim|Sinking|Capital|Insurance|Fund)\b/i.test(rowText)) continue;

    const amounts = allAmounts(rowText);
    if (!amounts.length) continue;

    // Row total is normally the final Net/GST/Total column amount. This avoids
    // treating "for total Levy of $x pa" as the amount due now.
    const payableTotal = amounts[amounts.length - 1];
    if (netAmountPayable != null && Math.abs(payableTotal - netAmountPayable) < 0.02) continue;

    const period = detectPeriodFromDateRange(from, to);
    const { category, label } = classifyOcRow(rowText);

    rows.push(makeFinancialItem({
      amount: payableTotal,
      period,
      category,
      label,
      sourceText: `${label}: ${rowText}`,
      confidence: period === 'unknown' ? 0.72 : 0.9,
      requiresManualVerification: period === 'unknown',
    }));
  }

  return rows;
}

function extractAnnualPaItems(flat) {
  const items = [];
  const paRegex = /(?:for\s+total\s+Levy\s+of\s*)\$?\s*([0-9][0-9,]*\.\d{2})\s*p\.?a\.?(?:\s*[-–]?\s*(OC\s*\d+)?)?(.*?)(?=\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}\s*(?:to|[-–])|Arrears|Gross Amount|Net Amount Payable|$)/gi;

  let match;
  while ((match = paRegex.exec(flat)) !== null) {
    const amount = toNumber(match[1]);
    if (amount == null) continue;
    const suffix = String(match[2] || match[3] || '').replace(/\s+/g, ' ').trim();
    const label = suffix && /maint/i.test(suffix) ? 'Annual maintenance levy' : suffix && /admin/i.test(suffix) ? 'Annual admin levy' : 'Annual OC levy item';
    items.push(makeFinancialItem({
      amount,
      period: 'annual',
      category: 'owners_corporation',
      label,
      sourceText: `Annual levy item: $${amount} pa${suffix ? ` ${suffix}` : ''}`,
      confidence: 0.86,
    }));
  }

  return items;
}

function extractOcInvoiceFacts(text) {
  const flat = oneLine(text);
  const financial_items = [];
  const warnings = [];

  const dueDate = extractDate(flat, [/Due Date\s*[:\-]?\s*(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4})/i]);
  const issueDate = extractDate(flat, [/Issue Date\s*[:\-]?\s*(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4})/i]);
  const periodFacts = extractInvoicePeriod(flat);

  const netAmountPayable = parseMoneyAfterLabel(flat, [
    /Net Amount Payable\s*[:\-]?\s*\$?\s*([0-9][0-9,]*\.\d{2})/i,
    /Amount Payable\s*[:\-]?\s*\$?\s*([0-9][0-9,]*\.\d{2})/i,
    /Gross Amount\s*[:\-]?\s*\$?\s*([0-9][0-9,]*\.\d{2})/i,
  ]);

  if (netAmountPayable != null) {
    financial_items.push(makeFinancialItem({
      amount: netAmountPayable,
      period: 'balance_due',
      category: 'owners_corporation',
      label: 'Current payable',
      sourceText: [
        `Net Amount Payable: $${netAmountPayable}`,
        dueDate ? `Due Date: ${dueDate}` : '',
        periodFacts.from && periodFacts.to ? `Period: ${periodFacts.from} to ${periodFacts.to}` : '',
        periodFacts.period !== 'unknown' ? `Frequency: ${periodFacts.period}` : '',
      ].filter(Boolean).join(' | '),
      confidence: 0.97,
    }));
  }

  const rowItems = extractOcRows(flat, netAmountPayable);
  financial_items.push(...rowItems);

  const annualPaItems = extractAnnualPaItems(flat);
  const statedAnnualTotal = annualPaItems.length
    ? Math.round(annualPaItems.reduce((sum, item) => sum + Number(item.amount || 0), 0) * 100) / 100
    : null;

  if (statedAnnualTotal != null && statedAnnualTotal > 0) {
    financial_items.push(makeFinancialItem({
      amount: statedAnnualTotal,
      period: 'annual',
      category: 'owners_corporation',
      label: 'Annual levy estimate',
      sourceText: `Annual levy estimate from stated pa items: $${statedAnnualTotal} pa`,
      confidence: 0.82,
      requiresManualVerification: true,
    }));
  } else if (netAmountPayable != null && periodFacts.period !== 'unknown') {
    const calculatedAnnual = annualise(netAmountPayable, periodFacts.period);
    if (calculatedAnnual != null && calculatedAnnual !== netAmountPayable) {
      financial_items.push(makeFinancialItem({
        amount: calculatedAnnual,
        period: 'annual',
        category: 'owners_corporation',
        label: 'Estimated annual OC fees',
        sourceText: `Estimated annual OC fees calculated from ${periodFacts.period} current payable of $${netAmountPayable}; not directly stated in document.`,
        confidence: 0.64,
        requiresManualVerification: true,
      }));
    }
  }

  if (netAmountPayable == null) warnings.push('Net Amount Payable was not confidently detected.');
  if (!dueDate) warnings.push('Due date was not detected.');
  if (periodFacts.period === 'unknown') warnings.push('Invoice period/frequency was not confidently detected.');
  if (!rowItems.length) warnings.push('Individual OC table rows were not confidently detected; current payable is still extracted.');

  return {
    financial_items,
    due_date: dueDate,
    issue_date: issueDate,
    invoice_period: periodFacts.period,
    invoice_period_from: periodFacts.from,
    invoice_period_to: periodFacts.to,
    net_amount_payable: netAmountPayable,
    annual_levy_estimate: statedAnnualTotal || annualise(netAmountPayable, periodFacts.period),
    annual_levy_estimate_source: statedAnnualTotal ? 'stated_pa_items' : 'calculated_from_current_payable',
    warnings,
  };
}

function extractMoneyNear(text, keywords, category, defaultPeriod = 'unknown') {
  const items = [];
  const lines = compactText(text).split(/\n|(?<=\.)\s+/).map((line) => line.trim()).filter(Boolean);

  for (const line of lines) {
    const lower = line.toLowerCase();
    const matchedKeyword = keywords.some((keyword) => lower.includes(keyword));
    if (!matchedKeyword) continue;

    AMOUNT_RE.lastIndex = 0;
    let match;
    while ((match = AMOUNT_RE.exec(line)) !== null) {
      const amount = toNumber(match[1]);
      if (amount == null) continue;
      const period = detectPeriod(line, defaultPeriod);
      items.push(makeFinancialItem({
        amount,
        period,
        category,
        sourceText: line,
        confidence: 0.72,
        requiresManualVerification: period === 'unknown',
      }));
    }
  }

  return items;
}

function chooseOwnersCorpFlatValue(financialItems) {
  // Important: keep the UI's flat Owners Corp Fees field as the current amount
  // payable if available. Do not put annual estimates here.
  const payable = financialItems.find(
    (item) => item.category === 'owners_corporation' && item.period === 'balance_due'
  );
  if (payable) return payable.amount;

  const recurring = financialItems.find(
    (item) => item.category === 'owners_corporation' && ['quarterly', 'monthly', 'annual', 'weekly'].includes(item.period)
  );
  return recurring ? recurring.amount : null;
}

function chooseRecurringValue(items, category) {
  const categoryItems = items.filter((item) => item.category === category);
  const annualItem = categoryItems.find((item) => item.period === 'annual');
  if (annualItem) return annualItem.amount;
  const firstKnown = categoryItems.find((item) => item.period !== 'unknown' && item.period !== 'balance_due');
  return firstKnown ? firstKnown.amount : null;
}

function chooseWeeklyRent(items) {
  const rent = items.find((item) => item.category === 'rental_estimate');
  return rent ? rent.amount : null;
}

function dedupeFinancialItems(items) {
  const seen = new Set();
  return items.filter((item) => {
    if (item.amount == null) return false;
    const key = `${item.category}|${item.period}|${item.amount}|${item.label || ''}|${String(item.source_text || '').slice(0, 120)}`.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function extractPropertyFactsFromText({ text = '', document_type = 'other', property_address = '' }) {
  const cleanText = compactText(text);
  const lower = cleanText.toLowerCase();
  const warnings = [];
  const missing = [];

  if (!cleanText.trim()) {
    return {
      detected_addresses: property_address ? [{ address: property_address, confidence: 0.95, source_text: 'Provided by user' }] : [],
      financial_items: [],
      owners_corporation_fees: null,
      council_rates: null,
      water_rates: null,
      rental_estimate: null,
      lease_expiry: null,
      settlement_date: null,
      land_size: null,
      building_size: null,
      special_levies: null,
      easements: null,
      planning_overlay: null,
      building_defects: null,
      occupancy_status: null,
      missing_fields: ['document_text'],
      warnings: ['No text was available for local extraction. OCR or cloud extraction is required.'],
      extracted_summary: 'No extractable text found. This document requires OCR or Hermes Cloud extraction.',
      confidence_score: 0.1,
    };
  }

  const detected_addresses = extractAddressCandidates(cleanText, property_address);

  let financial_items = [];
  let ocFacts = null;

  if (isOwnersCorporationNotice(cleanText)) {
    ocFacts = extractOcInvoiceFacts(cleanText);
    financial_items.push(...ocFacts.financial_items);
    warnings.push(...ocFacts.warnings);
  } else {
    financial_items.push(
      ...extractMoneyNear(cleanText, ['owners corporation', 'owner corporation', 'body corporate', 'oc fee', 'oc levy', 'strata'], 'owners_corporation', 'unknown')
    );
  }

  financial_items.push(
    ...extractMoneyNear(cleanText, ['council rate', 'municipal rate', 'rates notice'], 'council_rates', 'unknown'),
    ...extractMoneyNear(cleanText, ['water rate', 'water charge', 'water notice'], 'water_rates', 'unknown'),
    ...extractMoneyNear(cleanText, ['rental estimate', 'rent estimate', 'estimated rent', 'per week', 'pw', 'p.w.'], 'rental_estimate', 'weekly')
  );

  financial_items = dedupeFinancialItems(financial_items);

  const owners_corporation_fees = chooseOwnersCorpFlatValue(financial_items);
  const council_rates = chooseRecurringValue(financial_items, 'council_rates');
  const water_rates = chooseRecurringValue(financial_items, 'water_rates');
  const rental_estimate = chooseWeeklyRent(financial_items);

  const lease_expiry = extractDate(cleanText, [
    /lease\s+expiry\s*[:\-]?\s*(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4})/i,
    /lease\s+ends?\s*[:\-]?\s*(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4})/i,
  ]);

  const settlement_date = extractDate(cleanText, [
    /settlement\s+date\s*[:\-]?\s*(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4})/i,
    /settlement\s*[:\-]?\s*(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4})/i,
  ]);

  const landMatch = firstMatch(cleanText, [
    /land\s+(?:size|area)?\s*[:\-]?\s*([0-9,.]+)\s*(?:sqm|m2|m²|square metres)/i,
    /([0-9,.]+)\s*(?:sqm|m2|m²|square metres)\s+land/i,
  ]);
  const buildingMatch = firstMatch(cleanText, [
    /building\s+(?:size|area)?\s*[:\-]?\s*([0-9,.]+)\s*(?:sqm|m2|m²|square metres)/i,
    /internal\s+(?:size|area)?\s*[:\-]?\s*([0-9,.]+)\s*(?:sqm|m2|m²|square metres)/i,
  ]);

  const land_size = landMatch ? toNumber(landMatch[1]) : null;
  const building_size = buildingMatch ? toNumber(buildingMatch[1]) : null;

  const hasSpecialLevyItem = financial_items.some((item) => item.category === 'special_levy');
  const special_levies = hasSpecialLevyItem
    ? 'Special/cladding levy component detected. Review the source-based financial items.'
    : lower.includes('special levy')
      ? 'Special levy mentioned. Manual review recommended.'
      : null;

  const easements = lower.includes('easement') ? 'Easement mentioned. Manual review recommended.' : null;
  const planning_overlay = lower.includes('overlay') ? 'Planning overlay mentioned. Manual review recommended.' : null;
  const building_defects = /defect|water damage|structural/i.test(cleanText) ? 'Possible building defect wording detected. Manual review recommended.' : null;
  const occupancy_status = /vacant possession/i.test(cleanText) ? 'Vacant possession mentioned.' : null;

  const flatFields = {
    owners_corporation_fees,
    council_rates,
    water_rates,
    rental_estimate,
    lease_expiry,
    settlement_date,
    land_size,
    building_size,
    special_levies,
    easements,
    planning_overlay,
    building_defects,
    occupancy_status,
  };

  for (const [field, value] of Object.entries(flatFields)) {
    if (value == null || value === '') missing.push(field);
  }

  if (!detected_addresses.length) warnings.push('No property address detected from text.');
  if (!financial_items.length) warnings.push('No financial amounts detected by local rule extractor.');
  if (financial_items.some((item) => item.requires_manual_verification)) warnings.push('Some financial items need manual verification.');

  const summaryParts = [];
  if (isOwnersCorporationNotice(cleanText) && ocFacts?.net_amount_payable != null) {
    const addressText = detected_addresses[0]?.address ? ` for ${detected_addresses[0].address}` : '';
    const periodText = ocFacts.invoice_period && ocFacts.invoice_period !== 'unknown' ? ` The invoice frequency appears to be ${ocFacts.invoice_period}.` : '';
    const dueText = ocFacts.due_date ? ` Due date: ${ocFacts.due_date}.` : '';
    summaryParts.push(`Owners Corporation Fee Notice${addressText}. Current payable is $${ocFacts.net_amount_payable}.${dueText}${periodText}`);
  } else {
    summaryParts.push(`Local extraction completed for ${document_type || 'document'}.`);
    if (detected_addresses[0]?.address) summaryParts.push(`Detected address: ${detected_addresses[0].address}.`);
    if (financial_items.length) summaryParts.push(`Detected ${financial_items.length} financial item(s).`);
  }

  return {
    detected_addresses,
    financial_items,
    owners_corporation_fees,
    council_rates,
    water_rates,
    rental_estimate,
    lease_expiry,
    settlement_date,
    land_size,
    building_size,
    special_levies,
    easements,
    planning_overlay,
    building_defects,
    occupancy_status,
    // Extra local metadata. Existing UI can ignore these; future draft logic can use them.
    current_payable_amount: ocFacts?.net_amount_payable ?? null,
    current_payable_due_date: ocFacts?.due_date ?? null,
    current_payable_period: ocFacts?.invoice_period ?? null,
    current_payable_period_from: ocFacts?.invoice_period_from ?? null,
    current_payable_period_to: ocFacts?.invoice_period_to ?? null,
    annual_levy_estimate: ocFacts?.annual_levy_estimate ?? null,
    annual_levy_estimate_source: ocFacts?.annual_levy_estimate_source ?? null,
    missing_fields: [...new Set(missing)],
    warnings: [...new Set(warnings)],
    extracted_summary: summaryParts.join(' '),
    confidence_score: financial_items.length || detected_addresses.length ? 0.76 : 0.25,
  };
}
