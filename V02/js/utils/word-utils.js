/**
 * BCFSleuth Word Utilities
 * Shared helpers for building Word (docx) report content
 *
 * This module provides:
 * - Loading the docx library on the first Word export
 * - Single-run text paragraph construction
 * - Base64 image data to byte array conversion
 * - Saving a docx Document as a file download
 * - Centered image paragraphs with an "[Image not available]" fallback
 * - Document sections with page numbers
 *
 * Usage:
 *   WordUtils.createTextParagraph('Title', { bold: true, size: 32 }, { spacing: { after: 400 } });
 *   WordUtils.createImageParagraphWithFallback(image, { width: 400, height: 300 }, { before: 200, after: 300 }, 'Word document');
 *
 * Requires the docx library (window.docx) to be loaded when a helper is called.
 */

// Image formats docx can embed, keyed by MIME type. It names the file inside the
// document after the type, and has no WebP support.
const WORD_IMAGE_TYPES = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/bmp': 'bmp',
};

// Shared load in progress or completed; a second caller reuses it so that two
// quick clicks add only one script tag. Cleared on failure so the next click retries.
let docxLoadPromise = null;

class WordUtils {
  /**
   * Load the docx library on first use, so the page does not fetch it at startup
   * Resolves at once when window.docx already exists. The script tag has no
   * integrity or crossOrigin attributes: they break loading from file://, and
   * check-libs.mjs pins the file's hash instead.
   * @returns {Promise<void>} - Resolves when window.docx is available; rejects if the file fails to load
   */
  static loadDocx() {
    if (window.docx) {
      return Promise.resolve();
    }
    if (!docxLoadPromise) {
      docxLoadPromise = WordUtils.injectDocxScript().catch((error) => {
        docxLoadPromise = null;
        throw error;
      });
    }
    return docxLoadPromise;
  }

  /**
   * Make docx ready for an export button: load it on first use, check it has the
   * components the reports need, and tell the user while it loads or if it fails
   * Clicks on either exporter during the load are ignored, so the first click
   * opens one dialog or produces one download
   * @param {Object} app - BCFSleuthApp, used for user messages
   * @returns {Promise<boolean>} - True when the export should continue
   */
  static async loadDocxForExport(app) {
    if (!window.docx) {
      if (docxLoadPromise) {
        return false;
      }
      app.showUserFeedback('Loading the Word export library...', 'info');
      try {
        await WordUtils.loadDocx();
      } catch (error) {
        console.error('Error loading docx library:', error);
        app.showUserFeedback(
          'Could not load the Word export library. Check your connection and try again.',
          'error'
        );
        return false;
      }
    }
    return WordUtils.verifyDocxComponents(app);
  }

  /**
   * Check that the loaded docx library exposes the components the reports need
   * Shows an error message listing any that are missing
   * @param {Object} app - BCFSleuthApp, used for user messages
   * @returns {boolean} - True when all required components are present
   */
  static verifyDocxComponents(app) {
    const requiredComponents = ['Document', 'Packer', 'Paragraph', 'TextRun'];
    const missingComponents = requiredComponents.filter(
      (comp) => !window.docx[comp]
    );

    if (missingComponents.length === 0) {
      return true;
    }

    console.error('❌ Missing docx components:', missingComponents);
    app.debugLog('Available components:', Object.keys(window.docx));
    app.showUserFeedback(
      `Word functionality is incomplete. Missing components: ${missingComponents.join(', ')}`,
      'error'
    );
    return false;
  }

  /**
   * Add the docx script tag and wait for it to run
   * Removes the tag again on failure so a retry can add a fresh one
   * @returns {Promise<void>} - Resolves once the script has executed and defined window.docx
   */
  static injectDocxScript() {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      const fail = (message) => {
        script.remove();
        reject(new Error(message));
      };
      script.src = 'libs/docx.iife.js';
      script.onload = () =>
        window.docx ? resolve() : fail('libs/docx.iife.js loaded but did not define window.docx');
      script.onerror = () => fail('Could not load libs/docx.iife.js');
      document.head.appendChild(script);
    });
  }

  /**
   * A document section with a centered page number in the footer of every page
   * except the first, which is the cover
   * @param {Array} children - Section content
   * @returns {Object} - Section for the docx Document "sections" list
   */
  static createNumberedSection(children) {
    const { Footer, Paragraph, TextRun, PageNumber, AlignmentType } =
      window.docx;

    return {
      properties: { titlePage: true },
      footers: {
        default: new Footer({
          children: [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [
                new TextRun({
                  children: ['Page ', PageNumber.CURRENT],
                  size: 18,
                  color: '64748b',
                }),
              ],
            }),
          ],
        }),
      },
      children,
    };
  }

  /**
   * Create a paragraph holding a single text run
   * @param {string} text - Run text
   * @param {Object} [runOptions] - Extra TextRun options (bold, size, color, ...)
   * @param {Object} [paragraphOptions] - Extra Paragraph options (heading, alignment, spacing, ...)
   * @returns {Paragraph} - docx Paragraph
   */
  static createTextParagraph(text, runOptions = {}, paragraphOptions = {}) {
    const { Paragraph, TextRun } = window.docx;

    return new Paragraph({
      children: [new TextRun({ text, ...runOptions })],
      ...paragraphOptions,
    });
  }

  /**
   * Create a paragraph of several runs, where a run with a color is drawn bold
   * in that color
   * @param {Array<{text: string, color?: string}>} segments - Runs in order;
   *   colors are "#rrggbb"
   * @param {Object} [runOptions] - TextRun options shared by all runs
   * @param {Object} [paragraphOptions] - Extra Paragraph options
   * @returns {Paragraph} - docx Paragraph
   */
  static createSegmentParagraph(segments, runOptions = {}, paragraphOptions = {}) {
    const { Paragraph, TextRun } = window.docx;

    return new Paragraph({
      children: segments.map(
        ({ text, color }) =>
          new TextRun({
            text,
            ...runOptions,
            ...(color && { color: color.slice(1), bold: true }),
          })
      ),
      ...paragraphOptions,
    });
  }

  /**
   * Convert base64 image data to a byte array for ImageRun
   * @param {string} base64Data - Base64 encoded image data
   * @returns {Uint8Array} - Decoded bytes
   * @throws {Error} - If the data is not valid base64
   */
  static base64ToBytes(base64Data) {
    const binaryString = atob(base64Data);
    const bytes = new Uint8Array(binaryString.length);

    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }

    return bytes;
  }

  /**
   * Create a centered paragraph for an image, or an "[Image not available]"
   * paragraph if the image cannot be decoded or Word reports cannot hold its format
   * @param {Object} image - Image data ({imageData, imageType})
   * @param {{width: number, height: number}} size - Image size in the document
   * @param {Object|null} [spacing] - Paragraph spacing, omitted when null
   * @param {string} [context] - Where the image is going, used in the warning message
   * @param {Object} [paragraphOptions] - Extra Paragraph options (keepNext, ...)
   * @returns {Paragraph} - docx Paragraph
   */
  static createImageParagraphWithFallback(
    image,
    size,
    spacing = null,
    context = 'Word document',
    paragraphOptions = {}
  ) {
    const { Paragraph, TextRun, ImageRun, AlignmentType } = window.docx;
    const spacingOptions = spacing ? { spacing } : {};

    try {
      const type = WORD_IMAGE_TYPES[image.imageType];
      if (!type) {
        throw new Error(`Unsupported image type: ${image.imageType}`);
      }
      const imageBuffer = WordUtils.base64ToBytes(image.imageData);

      return new Paragraph({
        children: [
          new ImageRun({
            data: imageBuffer,
            transformation: {
              width: size.width,
              height: size.height,
            },
            type,
          }),
        ],
        alignment: AlignmentType.CENTER,
        ...spacingOptions,
        ...paragraphOptions,
      });
    } catch (error) {
      console.warn(`Error adding image to ${context}:`, error);

      return new Paragraph({
        children: [
          new TextRun({
            text: '[Image not available]',
            italics: true,
            color: '999999',
          }),
        ],
        alignment: AlignmentType.CENTER,
        ...spacingOptions,
        ...paragraphOptions,
      });
    }
  }

  /**
   * Save a docx Document as a file download. Falls back to base64 output when
   * the library cannot produce a Blob directly.
   * @param {Object} doc - docx Document
   * @param {string} filename - Output filename
   * @param {{cancelled: boolean}} [run] - If it is cancelled while the document
   *   is being packed, nothing is saved
   * @returns {Promise<void>}
   * @throws {Error} - If both ways of packing the document fail
   */
  static async downloadDocument(doc, filename, run = null) {
    const { Packer } = window.docx;
    const save = async (blob) => {
      if (run) {
        // Packing can hold the page, so a Cancel click made meanwhile is still
        // queued; wait so it is handled before anything is saved
        await new Promise((resolve) => setTimeout(resolve, 100));
        if (run.cancelled) {
          return;
        }
      }
      FileUtils.downloadBlob(blob, filename);
    };

    try {
      const blob = await Packer.toBlob(doc);
      await save(blob);
    } catch (error) {
      console.error('Error downloading Word document:', error);

      try {
        const base64String = await Packer.toBase64String(doc);
        const blob = new Blob([this.base64ToBytes(base64String)], {
          type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        });
        await save(blob);
      } catch (fallbackError) {
        console.error('❌ Fallback download method also failed:', fallbackError);
        throw new Error(`Word document generation failed: ${error.message}`);
      }
    }
  }
}

// Export for use in other modules
window.WordUtils = WordUtils;

// Also support ES6 module exports if available
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { WordUtils };
}
