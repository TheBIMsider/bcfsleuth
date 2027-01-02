/**
 * BCFSleuth Filter Utilities
 * The dropdown filters shared by the BCF Viewer, Analytics and Advanced
 * Preview: which values are listed, in what order, and how a topic matches
 * them. Also the "Sort by" rules of the BCF Viewer and Advanced Preview.
 *
 * Usage:
 *   const lists = FilterUtils.getOptionLists(items);
 *   FilterUtils.updateSelectOptions('image-status-filter', lists.status);
 *   const shown = items.filter((item) => FilterUtils.matchesExact(item, filters));
 */

class FilterUtils {
  /** Preferred status order; other statuses follow alphabetically */
  static STATUS_ORDER = [
    'Open',
    'In Progress',
    'Under Review',
    'Closed',
    'Rejected',
  ];

  /** Filter name -> item property, for dropdowns that need an exact match */
  static EXACT_KEYS = {
    project: 'projectName',
    status: 'status',
    priority: 'priority',
    assignee: 'assignedTo',
    author: 'author',
  };

  /** "Sort by" value -> item property compared */
  static SORT_KEYS = {
    number: 'topicNumber',
    title: 'title',
    project: 'projectName',
    status: 'status',
    priority: 'priority',
    assignee: 'assignedTo',
    author: 'author',
    date: 'creationDate',
    due: 'dueDate',
  };

  /** Compares text with numbers in order; built once because sorts reuse it */
  static COLLATOR = new Intl.Collator(undefined, { numeric: true });

  /**
   * The topic values that filters and "Sort by" compare, so the BCF Viewer
   * and Advanced Preview share the same fallbacks
   * @param {Object} bcfFile - Parsed BCF file the topic belongs to
   * @param {Object} topic - Parsed topic
   * @param {number} numberOffset - Result of getNumberOffset
   * @returns {Object} Item with the properties named in SORT_KEYS
   */
  static getItem(bcfFile, topic, numberOffset) {
    return {
      // BCF 3.0 files may only carry a server-assigned ID
      topicNumber: FilterUtils.shiftTopicNumber(
        topic.topicIndex || topic.serverAssignedId || '',
        numberOffset
      ),
      title: topic.title || 'Untitled Topic',
      projectName: bcfFile.project.name || 'Unknown Project',
      status: topic.topicStatus || 'Unknown',
      priority: topic.priority || '', // Never invent a priority
      assignedTo: topic.assignedTo || '',
      author: topic.creationAuthor || 'Unknown',
      creationDate: topic.creationDate || '',
      dueDate: DateUtils.formatDate(topic.dueDate, {
        style: 'local',
        emptyValue: '',
      }),
    };
  }

  /**
   * @param {string} sortBy - A SORT_KEYS name
   * @returns {boolean} The direction a new "Sort by" choice starts in:
   *   priority starts with the most urgent, everything else counts upwards
   */
  static startsAscending(sortBy) {
    return sortBy !== 'priority';
  }

  /**
   * Order of two items for a "Sort by" choice. Missing values go last in both
   * directions.
   * @param {Object} a - Has the properties named in SORT_KEYS
   * @param {Object} b - Has the properties named in SORT_KEYS
   * @param {string} sortBy - A SORT_KEYS name; anything else sorts by date
   * @param {boolean} ascending - A to Z, lowest or oldest first
   * @returns {number} Sort comparator result
   */
  static compareItems(a, b, sortBy, ascending) {
    const key = FilterUtils.SORT_KEYS[sortBy] || FilterUtils.SORT_KEYS.date;
    const order = FilterUtils.compareValues(a[key], b[key], sortBy, ascending);
    if (order !== 0) return order;

    // Topic numbers repeat between projects, so each breaks the other's ties
    const tieKey = { number: 'projectName', project: 'topicNumber' }[sortBy];
    return tieKey
      ? FilterUtils.COLLATOR.compare(String(a[tieKey]), String(b[tieKey]))
      : 0;
  }

  /** Order of two sort values; see compareItems */
  static compareValues(a, b, sortBy, ascending) {
    if (sortBy === 'priority') {
      return PriorityUtils.compare(a, b, ascending);
    }
    if (!a || !b) return !a - !b;

    const order =
      sortBy === 'date' || sortBy === 'due'
        ? DateUtils.compareDates(a, b, true)
        : FilterUtils.COLLATOR.compare(String(a), String(b));
    return ascending ? order : -order;
  }

  /**
   * Show the sort direction on an arrow button
   * @param {string} buttonId - ID of the direction button
   * @param {boolean} ascending - Current direction
   */
  static showSortDirection(buttonId, ascending) {
    const button = document.getElementById(buttonId);
    if (!button) return;
    const now = ascending ? 'Ascending' : 'Descending';
    const next = ascending ? 'descending' : 'ascending';
    button.textContent = ascending ? '↑' : '↓';
    button.title = `${now} (click for ${next})`;
    button.setAttribute('aria-label', `Sort order: ${now}. Switch to ${next}`);
  }

  /**
   * Some tools number a file's topics from 0, but people count from 1
   * @param {Array} topics - All parsed topics of one file
   * @returns {number} 1 when the file has a topic 0, otherwise 0
   */
  static getNumberOffset(topics) {
    const startsAtZero = topics.some((topic) =>
      /^0+$/.test(String(topic.topicIndex ?? '').trim())
    );
    return startsAtZero ? 1 : 0;
  }

  /**
   * @param {string} number - A topic's own number
   * @param {number} offset - Result of getNumberOffset
   * @returns {string} The number plus the offset; IDs that are not plain
   *   numbers are kept
   */
  static shiftTopicNumber(number, offset) {
    const text = String(number).trim();
    return offset && /^\d+$/.test(text) ? String(Number(text) + offset) : number;
  }

  /**
   * Whether an item matches every chosen exact-match filter
   * @param {Object} item - Has the properties named in EXACT_KEYS
   * @param {Object} filters - Chosen value per filter name; '' means all
   * @returns {boolean}
   */
  static matchesExact(item, filters) {
    return Object.entries(FilterUtils.EXACT_KEYS).every(
      ([filter, key]) => !filters[filter] || item[key] === filters[filter]
    );
  }

  /**
   * Whether an item's title, description, author or project holds the search
   * text, ignoring case
   * @param {Object} item - Has title, description, author and projectName
   * @param {string} [search] - Text typed in the search box; '' matches all
   * @returns {boolean}
   */
  static matchesSearch(item, search) {
    if (!search) return true;
    return [item.title, item.description, item.author, item.projectName]
      .join(' ')
      .toLowerCase()
      .includes(search.toLowerCase());
  }

  /**
   * The values to list in each exact-match dropdown, in display order
   * @param {Array<Object>} items - Each has the properties named in EXACT_KEYS
   * @returns {{project: string[], status: string[], priority: string[],
   *   assignee: string[], author: string[]}} Blank values are left out of
   *   priority, assignee and author
   */
  static getOptionLists(items) {
    const unique = (key) => [...new Set(items.map((item) => item[key]))];
    const nonBlank = (key) =>
      unique(key).filter((value) => value && value.trim());

    return {
      project: unique('projectName').sort(),
      status: FilterUtils.sortStatuses(unique('status')),
      priority: nonBlank('priority').sort((a, b) => PriorityUtils.compare(a, b)),
      assignee: nonBlank('assignedTo').sort(),
      author: nonBlank('author').sort(),
    };
  }

  /**
   * @param {Array<string>} statuses - Sorted in place
   * @returns {Array<string>} STATUS_ORDER first, then the rest alphabetically
   */
  static sortStatuses(statuses) {
    const order = FilterUtils.STATUS_ORDER;
    return statuses.sort((a, b) => {
      const aIndex = order.indexOf(a);
      const bIndex = order.indexOf(b);
      if (aIndex === -1 && bIndex === -1) return a.localeCompare(b);
      if (aIndex === -1) return 1;
      if (bIndex === -1) return -1;
      return aIndex - bIndex;
    });
  }

  /**
   * Rebuild a select's data-driven options, keeping the options written in the
   * markup and the current selection. Repeated calls never duplicate.
   * @param {string} selectId - ID of the select element
   * @param {Array<string>} options - Values to list after the fixed options
   */
  static updateSelectOptions(selectId, options) {
    const select = document.getElementById(selectId);
    if (!select) return;

    const currentValue = select.value;

    select
      .querySelectorAll('option[data-generated]')
      .forEach((option) => option.remove());

    options.forEach((option) => {
      const optionElement = document.createElement('option');
      optionElement.value = option;
      optionElement.textContent = option;
      optionElement.dataset.generated = '';
      select.appendChild(optionElement);
    });

    if (currentValue) {
      select.value = currentValue;
      // The chosen value is gone: show "All" rather than a blank box
      if (select.selectedIndex === -1) select.selectedIndex = 0;
    }
  }
}

window.FilterUtils = FilterUtils;
