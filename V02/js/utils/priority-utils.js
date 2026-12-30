/**
 * PriorityUtils - Shared priority ordering and missing-priority label
 *
 * A topic without a priority is never given one: single values stay blank, and
 * totals and charts count it as PriorityUtils.NOT_SET.
 *
 * Usage:
 *   PriorityUtils.rank('high');              // 3
 *   PriorityUtils.ORDER;                     // least to most urgent
 *   list.sort((a, b) => PriorityUtils.compare(a, b, false)); // most urgent first
 *   const label = priority || PriorityUtils.NOT_SET;
 */
class PriorityUtils {
  /** Standard priorities from least to most urgent */
  static ORDER = ['Low', 'Normal', 'Medium', 'High', 'Critical'];

  /** Label for missing priorities in totals and charts */
  static NOT_SET = 'Not set';

  /**
   * Position of a priority in ORDER, ignoring case and outer spaces
   * @param {string} [priority] - Priority name
   * @returns {number} Index in ORDER, or -1 when missing or not a standard name
   */
  static rank(priority) {
    const name = String(priority || '').trim().toLowerCase();
    return this.ORDER.findIndex((entry) => entry.toLowerCase() === name);
  }

  /**
   * Compare two priorities by urgency. Non-standard names follow the
   * standard ones in natural order, and blanks go last, in both directions.
   * @param {string} [a] - First priority
   * @param {string} [b] - Second priority
   * @param {boolean} [asc=true] - True for least urgent first
   * @returns {number} Sort comparator result
   */
  static compare(a, b, asc = true) {
    const rankA = this.rank(a);
    const rankB = this.rank(b);

    if (rankA !== -1 && rankB !== -1) {
      return asc ? rankA - rankB : rankB - rankA;
    }
    if (rankA !== -1) return -1;
    if (rankB !== -1) return 1;
    if (!a || !b) return !a - !b;

    const result = String(a).localeCompare(String(b), undefined, {
      numeric: true,
    });
    return asc ? result : -result;
  }
}

window.PriorityUtils = PriorityUtils;
