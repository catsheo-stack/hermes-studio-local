/**
 * PDF reader for text-based PDFs.
 * Requires: npm install pdfjs-dist
 *
 * Note: this does NOT OCR scanned PDFs. If a PDF is just images, text output
 * may be empty. Later this should route to Hermes Pi OCR or Hermes Cloud OCR.
 */

import * as pdfjsLib from 'pdfjs-dist';

// Vite-friendly worker setup. If this causes a bundler issue in your project,
// use the fallback import recommended by your installed pdfjs-dist version.
try {
  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.mjs',
    import.meta.url
  ).toString();
} catch (error) {
  // Some bundlers do not need explicit worker config.
}

export async function readPdfText(file) {
  const buffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;

  const pageTexts = [];

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    const pageText = content.items
      .map((item) => item.str || '')
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (pageText) {
      pageTexts.push(`--- Page ${pageNumber} ---\n${pageText}`);
    }
  }

  const text = pageTexts.join('\n\n').trim();
  const warnings = [];

  if (!text) {
    warnings.push('No selectable text found. This may be a scanned PDF and will need OCR via Hermes Pi or Hermes Cloud.');
  }

  return {
    text,
    pages: pdf.numPages,
    warnings,
  };
}
