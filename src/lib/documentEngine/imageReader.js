/**
 * Hermes Document Engine — Image Reader
 * Temporary local OCR reader for JPG / JPEG / PNG / WebP images.
 *
 * This file is intentionally isolated so it can later be replaced by
 * Hermes Pi OCR or Hermes Cloud OCR without changing the rest of Hermes Studio.
 *
 * Required package:
 *   npm install tesseract.js
 */

function isSupportedImage(file) {
  const type = (file?.type || '').toLowerCase();
  const name = (file?.name || '').toLowerCase();

  return (
    type.startsWith('image/') ||
    /\.(jpg|jpeg|png|webp|bmp|tif|tiff)$/i.test(name)
  );
}

async function fileToObjectUrl(file) {
  return URL.createObjectURL(file);
}

/**
 * Read text from an image file using browser-side OCR.
 *
 * @param {File} file
 * @returns {Promise<{ text: string, method: string, confidence: number, warnings: string[] }>}
 */
export async function readImageText(file) {
  if (!file) {
    throw new Error('No image file provided to readImageText().');
  }

  if (!isSupportedImage(file)) {
    return {
      text: '',
      method: 'image_ocr_unsupported',
      confidence: 0,
      warnings: [`Unsupported image format: ${file.type || file.name || 'unknown file'}`],
    };
  }

  let objectUrl = null;

  try {
    const Tesseract = await import('tesseract.js');
    objectUrl = await fileToObjectUrl(file);

    const result = await Tesseract.recognize(objectUrl, 'eng', {
      logger: () => {},
    });

    const text = result?.data?.text || '';
    const confidenceRaw = result?.data?.confidence;
    const confidence =
      typeof confidenceRaw === 'number'
        ? Math.max(0, Math.min(1, confidenceRaw / 100))
        : text.trim() ? 0.55 : 0;

    const warnings = [];

    if (!text.trim()) {
      warnings.push('OCR completed but no readable text was detected. Try a clearer image or PDF version.');
    }

    if (confidence > 0 && confidence < 0.55) {
      warnings.push('OCR confidence is low. Please manually verify all extracted figures and dates.');
    }

    return {
      text,
      method: 'tesseract_js_image_ocr',
      confidence,
      warnings,
    };
  } catch (error) {
    console.error('[Hermes Image Reader] OCR failed:', error);

    return {
      text: '',
      method: 'tesseract_js_image_ocr_failed',
      confidence: 0,
      warnings: [
        `Image OCR failed: ${error?.message || 'Unknown OCR error'}`,
        'Make sure tesseract.js is installed: npm install tesseract.js',
      ],
    };
  } finally {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
    }
  }
}

// Backwards-compatible aliases, in case the document engine imports a different name.
export const extractTextFromImage = readImageText;
export const readImage = readImageText;

export default readImageText;
