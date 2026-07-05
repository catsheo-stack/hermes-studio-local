/**
 * Hermes Document Engine
 * ----------------------
 * Local document text extraction layer for Hermes Studio Local.
 *
 * This module is intentionally separate from propertyExtractionEngine.js.
 * It can be tested locally now, then later replaced by Hermes Pi / Hermes Cloud
 * without changing the UI.
 *
 * Current support:
 * - Text-based PDF via pdfjs-dist
 * - TXT / CSV / JSON / XML / HTML plain text reading
 * - Basic image placeholder for JPG/PNG/WEBP/HEIC until OCR is added
 *
 * Future support:
 * - OCR for scanned PDFs and images
 * - DOCX
 * - EML / MSG
 */

import { readPdfText } from './pdfReader';
import { readTextFile } from './textReader';
import { readImageText } from './imageReader';
import { extractPropertyFactsFromText } from './propertyFactExtractor';

export const SUPPORTED_DOCUMENT_EXTENSIONS = [
  'pdf', 'txt', 'csv', 'json', 'xml', 'html', 'htm',
  'jpg', 'jpeg', 'png', 'webp', 'heic', 'heif',
];

export function getFileExtension(fileName = '') {
  const clean = String(fileName).toLowerCase().split('?')[0];
  const parts = clean.split('.');
  return parts.length > 1 ? parts.pop() : '';
}

export function detectDocumentKind(file) {
  const extension = getFileExtension(file?.name || '');
  const mime = String(file?.type || '').toLowerCase();

  if (extension === 'pdf' || mime.includes('pdf')) return 'pdf';
  if (['txt', 'csv', 'json', 'xml', 'html', 'htm'].includes(extension) || mime.startsWith('text/')) return 'text';
  if (['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif'].includes(extension) || mime.startsWith('image/')) return 'image';
  return 'unknown';
}

export async function extractTextFromDocument(file) {
  if (!file) throw new Error('No file provided to Hermes Document Engine.');

  const kind = detectDocumentKind(file);

  if (kind === 'pdf') {
    return await readPdfText(file);
  }

  if (kind === 'text') {
    return await readTextFile(file);
  }

  if (kind === 'image') {
    return await readImageText(file);
  }

  throw new Error(`Unsupported document type: ${file.name || 'unknown file'}`);
}

export async function analyseDocumentLocally({ file, document_type = 'other', property_address = '' }) {
  const extractedTextResult = await extractTextFromDocument(file);
  const facts = extractPropertyFactsFromText({
    text: extractedTextResult.text,
    document_type,
    property_address,
  });

  return {
    ...facts,
    uploaded_file_url: '',
    uploaded_filename: file?.name || '',
    source_document_type: document_type,
    engine_source: 'hermes_document_engine_local',
    document_engine_debug: {
      kind: detectDocumentKind(file),
      text_length: extractedTextResult.text?.length || 0,
      pages: extractedTextResult.pages || null,
      warnings: extractedTextResult.warnings || [],
    },
  };
}
