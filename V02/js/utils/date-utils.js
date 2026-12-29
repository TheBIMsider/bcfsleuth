/**
 * BCFSleuth Date Utilities
 * Shared formatting for BCF date strings. Each caller picks the format and the
 * fallback text it needs, because exports and views deliberately differ.
 *
 * Usage:
 *   DateUtils.formatDate(topic.creationDate, { style: 'iso', emptyValue: '' });
 */

class DateUtils {
  /**
   * Format a date string.
   * @param {string} dateString - Date to format, usually ISO 8601 from BCF XML
   * @param {Object} [options]
   * @param {'date'|'iso'|'dateTime'} [options.style='date'] - 'date' is the
   *   locale date, 'iso' is YYYY-MM-DD (UTC), 'dateTime' is locale date and time
   * @param {string} [options.emptyValue] - Returned for a missing date; when
   *   omitted, missing dates are formatted like any other value
   * @param {string} [options.errorValue] - Returned if formatting throws; when
   *   omitted, the original string is returned
   * @param {boolean} [options.warnOnError=false] - Log a console warning if
   *   formatting throws
   * @returns {string} Formatted date. Only the 'iso' style throws on an
   *   unparseable date; the locale styles produce "Invalid Date" instead
   */
  static formatDate(dateString, options = {}) {
    const { style = 'date', emptyValue, errorValue, warnOnError } = options;
    if (!dateString && emptyValue !== undefined) return emptyValue;

    try {
      const date = new Date(dateString);
      if (style === 'iso') return date.toISOString().split('T')[0];
      if (style === 'dateTime') {
        return `${date.toLocaleDateString()} ${date.toLocaleTimeString()}`;
      }
      return date.toLocaleDateString();
    } catch {
      if (warnOnError) console.warn('Invalid date format:', dateString);
      return errorValue !== undefined ? errorValue : dateString;
    }
  }

  /**
   * Whether a due date is before the start of today (local time).
   * @param {string} [dueDateString] - Due date from BCF XML
   * @returns {boolean} False when the date is missing or unparseable
   */
  static isOverdue(dueDateString) {
    if (!dueDateString) return false;
    try {
      const dueDate = new Date(dueDateString);
      const today = new Date();
      today.setHours(0, 0, 0, 0); // Date-only comparison
      return dueDate < today;
    } catch {
      return false;
    }
  }
}
