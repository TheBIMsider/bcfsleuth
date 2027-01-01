/**
 * BCFSleuth Filter Utilities
 * The dropdown filters shared by the Image Viewer and Analytics tabs: which
 * values are listed, in what order, and how a topic matches them.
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
