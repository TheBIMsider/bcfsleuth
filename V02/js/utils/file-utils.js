/**
 * BCFSleuth File Utilities
 * Shared helpers for handing generated files to the browser as downloads.
 *
 * Usage:
 *   FileUtils.downloadBlob(new Blob([csv], { type: 'text/csv' }), 'topics.csv');
 */

class FileUtils {
  /**
   * Trigger a browser download for a Blob, then release its object URL.
   * The URL is revoked in a finally block so it is freed even if the click throws.
   * @param {Blob} blob - Content to download
   * @param {string} filename - Suggested file name for the download
   * @returns {void}
   */
  static downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    try {
      // The link must be in the DOM for Firefox to honour the click
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}
