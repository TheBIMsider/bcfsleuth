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
   * YYYY-MM-DD (local day) stamp used in export filenames and report titles
   * @param {Date} [date] - Defaults to now
   * @returns {string}
   */
  static getDateStamp(date = new Date()) {
    return DateUtils.toLocalDay(date);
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

  /**
   * Compare two date values; invalid dates sort to the end.
   * Shared with the Simple Preview.
   * @param {*} aVal - First date value
   * @param {*} bVal - Second date value
   * @param {boolean} asc - True for ascending order
   * @returns {number}
   */
  static compareDates(aVal, bVal, asc) {
    const timeA = new Date(aVal).getTime();
    const timeB = new Date(bVal).getTime();

    if (isNaN(timeA) && isNaN(timeB)) return 0;
    if (isNaN(timeA)) return asc ? 1 : -1;
    if (isNaN(timeB)) return asc ? -1 : 1;

    const comparison = timeA - timeB;
    return asc ? comparison : -comparison;
  }

  /**
   * Whether a due date matches a "Due Date" filter choice, shared by the
   * Advanced Preview and BCF Viewer filters.
   * @param {string} due - Due date as YYYY-MM-DD, or '' if the topic has none
   * @param {string} choice - 'overdue', 'this-week', 'next-week',
   *   'no-due-date', a calendar period (see matchesCalendarPeriod), or
   *   anything else to match everything
   * @returns {boolean}
   */
  static matchesDueFilter(due, choice) {
    switch (choice) {
      case 'overdue':
        return DateUtils.isOverdue(due);
      case 'this-week':
        return DateUtils.isDueWithinDays(due, 0, 7);
      case 'next-week':
        return DateUtils.isDueWithinDays(due, 8, 14);
      case 'no-due-date':
        return !due;
      default:
        return DateUtils.matchesCalendarPeriod(due, choice) ?? true;
    }
  }

  /**
   * Whether a creation date matches a "Created" filter choice, shared by the
   * BCF Viewer and Analytics filters.
   * @param {string} [dateString] - Creation date from BCF XML
   * @param {string} choice - '' (all), 'today', 'this-week', 'this-month',
   *   'last-30-days', 'last-90-days', 'this-year', a calendar period (see
   *   matchesCalendarPeriod), or a month label from listMonths
   * @returns {boolean} False for a missing date unless choice is ''
   */
  static matchesCreatedFilter(dateString, choice) {
    if (!choice) return true;
    if (!dateString) return false;

    // A date with no time is that local day, not midnight UTC
    const date = DateUtils.parseLocal(dateString);
    const today = new Date();
    const withinDays = (days) => {
      const start = new Date(today);
      start.setDate(today.getDate() - days);
      return date >= start && date <= today;
    };

    switch (choice) {
      case 'today':
        return date.toDateString() === today.toDateString();
      case 'this-week': {
        const weekStart = new Date(today);
        weekStart.setDate(today.getDate() - today.getDay()); // Sunday
        weekStart.setHours(0, 0, 0, 0);
        return date >= weekStart && date <= today;
      }
      case 'this-month':
        return (
          date.getMonth() === today.getMonth() &&
          date.getFullYear() === today.getFullYear()
        );
      case 'this-year':
        return date.getFullYear() === today.getFullYear();
      case 'last-30-days':
        return withinDays(30);
      case 'last-90-days':
        return withinDays(90);
      default: {
        const inPeriod = DateUtils.matchesCalendarPeriod(
          DateUtils.formatDate(dateString, { style: 'local' }),
          choice
        );
        return inPeriod ?? DateUtils.toMonthLabel(date) === choice;
      }
    }
  }

  /** Built once: the "Created" filter labels every topic's month */
  static MONTH_FORMAT = new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'long',
  });

  /**
   * "January 2024" style label used by the "Created" filter
   * @param {Date} date - A valid date
   * @returns {string}
   */
  static toMonthLabel(date) {
    return DateUtils.MONTH_FORMAT.format(date);
  }

  /**
   * The months that have dates, most recent first
   * @param {Array<string>} dateStrings - Dates from BCF XML; blanks and
   *   unreadable values are skipped
   * @returns {Array<string>} Month labels, without repeats
   */
  static listMonths(dateStrings) {
    const labels = dateStrings
      .filter(Boolean)
      .map((value) => DateUtils.parseLocal(value))
      .filter((date) => !isNaN(date.getTime()))
      .sort((a, b) => b - a)
      .map((date) => DateUtils.toMonthLabel(date));
    return [...new Set(labels)];
  }

  /**
   * Whether a day falls in a whole calendar month or year relative to today.
   * "2 years ago" means that one calendar year, not everything older.
   * @param {string} day - Date as YYYY-MM-DD, or ''
   * @param {string} period - 'last-month', 'next-month', 'last-year',
   *   'two-years-ago' or 'three-years-ago'
   * @returns {boolean|null} False for a missing date; null if period is not one
   *   of these, so callers can handle their other choices
   */
  static matchesCalendarPeriod(day, period) {
    const today = new Date();
    const year = today.getFullYear();
    const month = (offset) =>
      DateUtils.toLocalDay(
        new Date(year, today.getMonth() + offset, 1)
      ).slice(0, 7);
    const prefixes = {
      'last-month': month(-1),
      'next-month': month(1),
      'last-year': `${year - 1}-`,
      'two-years-ago': `${year - 2}-`,
      'three-years-ago': `${year - 3}-`,
    };
    if (!(period in prefixes)) return null;
    return !!day && day.startsWith(prefixes[period]);
  }

  /**
   * Whether a due date falls in a range of days counted from today (inclusive).
   * @param {string} due - Due date as YYYY-MM-DD, or '' if the topic has none
   * @param {number} firstDay - Start of the range, in days from today
   * @param {number} lastDay - End of the range, in days from today
   * @returns {boolean}
   */
  static isDueWithinDays(due, firstDay, lastDay) {
    if (!due) return false;
    // Compare date strings, so the time of day and time zone can't drop today
    const dayFromToday = (offset) => {
      const date = new Date();
      date.setDate(date.getDate() + offset);
      return DateUtils.toLocalDay(date);
    };
    return due >= dayFromToday(firstDay) && due <= dayFromToday(lastDay);
  }
}
