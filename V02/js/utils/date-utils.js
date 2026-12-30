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
   * YYYY-MM-DD (UTC) stamp used in export filenames and report titles
   * @param {Date} [date] - Defaults to now
   * @returns {string}
   */
  static getDateStamp(date = new Date()) {
    return date.toISOString().split('T')[0];
  }

  /**
   * Sort comments oldest first, in place. A comment without a date counts as
   * the oldest.
   * @param {Array<Object>} comments - Parsed comments
   * @returns {Array<Object>} The same array
   */
  static sortCommentsByDate(comments) {
    return comments.sort(
      (a, b) =>
        new Date(a.date || '1970-01-01') - new Date(b.date || '1970-01-01')
    );
  }

  /**
   * Turn a BCF date string into a Date. A value with no time (YYYY-MM-DD) means
   * that day here: JavaScript would read it as UTC midnight, which is still the
   * day before west of UTC. A time without an offset is already read as local.
   * @param {string} dateString - Date from BCF XML
   * @returns {Date} Invalid Date if the string cannot be parsed
   */
  static parseLocal(dateString) {
    const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(dateString);
    return new Date(isDateOnly ? `${dateString}T00:00:00` : dateString);
  }

  /**
   * YYYY-MM-DD for the local day, as shown on screen
   * @param {Date} date - Date to print
   * @returns {string}
   * @throws {RangeError} If the date is invalid
   */
  static toLocalDay(date) {
    if (isNaN(date.getTime())) throw new RangeError('Invalid date');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${month}-${day}`;
  }

  /**
   * Format a date string.
   * @param {string} dateString - Date to format, usually ISO 8601 from BCF XML
   * @param {Object} [options]
   * @param {'date'|'iso'|'local'|'localTime'} [options.style='date'] - For
   *   screens: 'local' is YYYY-MM-DD (local day), 'localTime' adds the locale
   *   time. For exports: 'date' is the locale date, 'iso' is YYYY-MM-DD (UTC)
   * @param {string} [options.emptyValue] - Returned for a missing date; when
   *   omitted, missing dates are formatted like any other value
   * @param {string} [options.errorValue] - Returned if formatting throws; when
   *   omitted, the original string is returned
   * @param {boolean} [options.warnOnError=false] - Log a console warning if
   *   formatting throws
   * @returns {string} Formatted date. An unparseable date throws for every
   *   style except 'date', which produces "Invalid Date" instead
   */
  static formatDate(dateString, options = {}) {
    const { style = 'date', emptyValue, errorValue, warnOnError } = options;
    if (!dateString && emptyValue !== undefined) return emptyValue;

    try {
      // 'iso' prints the UTC day, so it must read a bare date as UTC too
      if (style === 'iso') {
        return new Date(dateString).toISOString().split('T')[0];
      }
      const date = DateUtils.parseLocal(dateString);
      if (style === 'local') return DateUtils.toLocalDay(date);
      if (style === 'localTime') {
        return `${DateUtils.toLocalDay(date)} ${date.toLocaleTimeString()}`;
      }
      return date.toLocaleDateString();
    } catch {
      if (warnOnError) console.warn('Invalid date format:', dateString);
      return errorValue !== undefined ? errorValue : dateString;
    }
  }

  /**
   * Whether a due date is before the start of today (local time). A value with
   * no time (YYYY-MM-DD) means that day here, so it is not overdue until the
   * next day.
   * @param {string} [dueDateString] - Due date from BCF XML
   * @returns {boolean} False when the date is missing or unparseable
   */
  static isOverdue(dueDateString) {
    if (!dueDateString) return false;
    try {
      const dueDate = DateUtils.parseLocal(dueDateString);
      const today = new Date();
      today.setHours(0, 0, 0, 0); // Date-only comparison
      return dueDate < today;
    } catch {
      return false;
    }
  }
}
