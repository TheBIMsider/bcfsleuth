/**
 * SimplePreview - Full topic table for the Simple Preview tab
 *
 * Shows every topic from every loaded file. Default columns depend on the
 * loaded BCF versions: BCF 2.0 has no due date, so a 2.0-only load shows
 * Created instead, and a mixed 2.0 + 2.1/3.0 load shows both.
 *
 * The search box filters on the text shown in the visible columns.
 * Every column sorts. Missing values stay at the bottom in both directions.
 * Rows are paged like the Advanced Preview, and the table scrolls so that
 * about five rows are in view at a time, or fewer on a short screen.
 *
 * Export CSV and Export Excel write what the table shows: the search matches on
 * all pages, in the shown order and columns. They add Project Name, then BCF
 * Version and File when more than one version or file is loaded. The Export
 * Options field checkboxes do not apply.
 *
 * Export Markdown writes the same columns and rows as a Markdown table (see
 * TopicMarkdown).
 *
 * Cells are built with textContent, so BCF-derived text is never parsed as HTML.
 *
 * Usage:
 *   const preview = new SimplePreview(app);
 *   preview.render(app.parsedData);
 *   preview.getVisibleRows();     // filtered, sorted rows on all pages
 *   preview.getVisibleColumns();  // columns currently shown
 *   preview.exportAs('csv');      // or 'excel'
 */
class SimplePreview {
  /**
   * Column definitions; value() returns the raw value for one row. field is the
   * exporters' field name, where it differs from the key.
   */
  static COLUMNS = {
    title: { label: 'Title', value: (row) => row.topic.title || 'Untitled' },
    status: { label: 'Status', value: (row) => row.topic.topicStatus || '' },
    priority: { label: 'Priority', value: (row) => row.topic.priority || '' },
    assignedTo: { label: 'Assigned To', value: (row) => row.topic.assignedTo || '' },
    dueDate: { label: 'Due Date', value: (row) => row.topic.dueDate || '', isDate: true },
    createdDate: {
      label: 'Created',
      field: 'creationDate',
      value: (row) => row.topic.creationDate || '',
      isDate: true,
    },
  };

  /** Export-only columns, added after the visible ones */
  static EXPORT_COLUMNS = {
    projectName: { label: 'Project Name', value: (row) => row.projectName },
    bcfVersion: { label: 'BCF Version', value: (row) => row.bcfVersion },
    sourceFile: { label: 'File', value: (row) => row.fileName },
  };

  /** Rows in view before the table scrolls */
  static ROWS_IN_VIEW = 5;

  /**
   * @param {Object} app - BCFSleuthApp instance
   */
  constructor(app) {
    this.app = app;
    this.files = [];
    this.allRows = [];
    this.rows = [];
    this.columns = [];
    this.searchTerm = '';
    this.sortKey = null;
    this.sortAscending = true;
    this.currentPage = 1;
    this.pageSize = 25;
    this.setupListeners();
  }

  /**
   * Binds the search box, the page size list, the page and export buttons and
   * table resizing
   * @returns {void}
   */
  setupListeners() {
    document.getElementById('simple-search-input')?.addEventListener('input', (e) => {
      this.search(e.target.value);
    });

    document.getElementById('simple-page-size')?.addEventListener('change', (e) => {
      this.setPageSize(parseInt(e.target.value, 10));
    });

    const buttons = {
      'simple-first-page': () => 1,
      'simple-prev-page': () => this.currentPage - 1,
      'simple-next-page': () => this.currentPage + 1,
      'simple-last-page': () => this.getTotalPages(),
    };
    for (const [id, getPage] of Object.entries(buttons)) {
      document.getElementById(id)?.addEventListener('click', () => this.goToPage(getPage()));
    }

    document
      .getElementById('simple-export-csv')
      ?.addEventListener('click', () => this.exportAs('csv'));
    document
      .getElementById('simple-export-excel')
      ?.addEventListener('click', () => this.exportAs('excel'));
    document
      .getElementById('simple-export-markdown')
      ?.addEventListener('click', () => this.exportMarkdown());

    // Row heights are only known once the table is on screen, and change with width
    const table = document.getElementById('preview-table');
    if (table) new ResizeObserver(() => this.fitTableHeight(table)).observe(table);
  }

  /**
   * Builds and shows the table for all loaded files, starting on page 1
   * @param {Array<Object>} parsedData - Parsed BCF files (app.parsedData)
   */
  render(parsedData) {
    const table = document.getElementById('preview-table');
    if (!table) return;

    this.files = parsedData;
    this.columns = this.getColumnKeys(parsedData);
    this.allRows = this.buildRows(parsedData);
    this.sortKey = null;
    this.sortAscending = true;
    this.resetSearch();
    this.applyView();

    this.renderHeader(table, this.columns);
    this.renderPage();
  }

  /**
   * Forgets the loaded files and empties the table, search, sort and paging.
   * The page size is a preference and is kept.
   * @returns {void}
   */
  reset() {
    this.files = [];
    this.allRows = [];
    this.columns = [];
    this.sortKey = null;
    this.sortAscending = true;
    this.resetSearch();
    this.applyView();

    const table = document.getElementById('preview-table');
    if (!table) return;
    table.tHead?.replaceChildren();
    table.tBodies[0]?.replaceChildren();
    table.parentElement.style.maxHeight = '';
    this.updatePaginationInfo();
    this.renderPaginationControls();
  }

  /** @returns {Array<{topic: Object, fileName: string}>} Matching rows on all pages, in shown order */
  getVisibleRows() {
    return [...this.rows];
  }

  /** @returns {string[]} Column keys in on-screen order */
  getVisibleColumns() {
    return [...this.columns];
  }

  /**
   * Shows the rows matching the text, from page 1
   * @param {string} text - Search text
   */
  search(text) {
    this.searchTerm = text.trim().toLowerCase();
    this.currentPage = 1;
    this.applyView();
    this.renderPage();
  }

  /**
   * Empties the search box and its term, without redrawing
   * @returns {void}
   */
  resetSearch() {
    const input = document.getElementById('simple-search-input');
    if (input) input.value = '';
    this.searchTerm = '';
    this.currentPage = 1;
  }

  /**
   * Shows all topics again, keeping the sort
   * @returns {void}
   */
  clearSearch() {
    this.resetSearch();
    this.applyView();
    this.renderPage();

    // The button that had focus was in the replaced table row
    document.getElementById('simple-search-input')?.focus();
  }

  /**
   * Sets the shown rows from all rows, the search term and the sort
   * @returns {void}
   */
  applyView() {
    // Filter from load order so that sort ties always come out the same way
    this.rows = this.searchTerm
      ? this.allRows.filter((row) => this.matchesSearch(row))
      : [...this.allRows];
    if (this.sortKey) this.rows.sort((a, b) => this.compareRows(a, b));
    this.updateExportControls();
  }

  /**
   * Enables the export buttons when the table has rows, and says why when not
   * @returns {void}
   */
  updateExportControls() {
    const hasRows = this.rows.length > 0;
    const ids = ['simple-export-csv', 'simple-export-excel', 'simple-export-markdown'];
    for (const id of ids) {
      const button = document.getElementById(id);
      if (button) button.disabled = !hasRows;
    }

    let help = 'Exports every topic listed, on all pages, in the order shown.';
    if (!this.allRows.length) {
      help = 'No topics to export.';
    } else if (!hasRows) {
      help = 'No matching topics to export. Clear the search to enable export.';
    }
    const element = document.getElementById('simple-export-help');
    // Unchanged text is left alone so screen readers do not repeat it
    if (element && element.textContent !== help) element.textContent = help;
  }

  /**
   * Downloads the shown rows and records the export in the processing history
   * @param {'csv'|'excel'} format - File type
   * @returns {void}
   */
  exportAs(format) {
    if (!this.rows.length) return;
    const label = format === 'csv' ? 'CSV' : 'Excel';

    try {
      const filename = this.app.generateExportFilename(
        format === 'csv' ? format : 'xlsx',
        'Simple'
      );
      const columnCount =
        format === 'csv' ? this.downloadCsv(filename) : this.downloadExcel(filename);

      this.app.addToProcessingHistory(format, columnCount);
      const count = this.rows.length;
      this.app.showUserFeedback(
        `${count} ${count === 1 ? 'topic' : 'topics'} exported to ${filename}`,
        'success'
      );
    } catch (error) {
      console.error(`Error exporting ${label}:`, error);
      this.app.showUserFeedback(`Error exporting ${label}: ${error.message}`, 'error');
    }
  }

  /**
   * Downloads what the CSV export holds as a Markdown table
   * @returns {void}
   */
  exportMarkdown() {
    TopicMarkdown.downloadTable(
      this.app,
      this.getVisibleRows(),
      this.buildCsvTable()
    );
  }

  /** @returns {Object} The export table as CSV words its dates */
  buildCsvTable() {
    return this.buildExportTable((date) => CSVExporter.formatDate(date));
  }

  /**
   * @param {string} filename - Download name
   * @returns {number} Number of columns written
   */
  downloadCsv(filename) {
    const { headers, rows } = this.buildCsvTable();
    this.app.downloadFile(CSVExporter.exportTable(headers, rows), filename, 'text/csv');
    return headers.length;
  }

  /**
   * @param {string} filename - Download name
   * @returns {number} Number of columns written
   */
  downloadExcel(filename) {
    const { headers, rows, fields } = this.buildExportTable((date) =>
      ExcelExporter.formatDate(date)
    );
    const exported = new Set(this.rows.map((row) => row.topic));
    const bcfDataArray = this.files.map((data) => ({
      ...data,
      topics: (data.topics || []).filter((topic) => exported.has(topic)),
    }));
    const buffer = ExcelExporter.exportTable(headers, rows, 'BCF Report', {
      fields,
      bcfDataArray,
    });
    this.app.downloadExcelFile(buffer, filename);
    return headers.length;
  }

  /** @returns {string[]} Export-only column keys that apply to the loaded files */
  getExportColumnKeys() {
    const versions = new Set(this.files.map((data) => this.getBcfVersion(data)));
    const keys = ['projectName'];
    if (versions.size > 1) keys.push('bcfVersion');
    if (this.files.length > 1) keys.push('sourceFile');
    return keys;
  }

  /**
   * The shown rows as a flat table of text, with the export-only columns
   * @param {function(string): string} formatDate - The exporter's date format
   * @returns {{headers: string[], fields: string[], rows: string[][]}}
   */
  buildExportTable(formatDate) {
    const columns = [
      ...this.getVisibleColumns().map((key) => {
        const def = SimplePreview.COLUMNS[key];
        return {
          header: def.label,
          field: def.field || key,
          // Dates use the exporter's format; other cells read as on screen
          getValue: def.isDate
            ? (row) => formatDate(def.value(row))
            : (row) => this.getCellText(key, row),
        };
      }),
      ...this.getExportColumnKeys().map((key) => ({
        header: SimplePreview.EXPORT_COLUMNS[key].label,
        field: key,
        getValue: SimplePreview.EXPORT_COLUMNS[key].value,
      })),
    ];

    return {
      headers: columns.map((column) => column.header),
      fields: columns.map((column) => column.field),
      rows: this.getVisibleRows().map((row) => columns.map((column) => column.getValue(row))),
    };
  }

  /**
   * @param {{topic: Object, fileName: string}} row - One topic row
   * @returns {boolean} True if any visible column contains the search term
   */
  matchesSearch(row) {
    return this.columns.some((key) =>
      this.getCellText(key, row).toLowerCase().includes(this.searchTerm)
    );
  }

  /**
   * Shows the current page and updates the paging controls
   * @returns {void}
   */
  renderPage() {
    const table = document.getElementById('preview-table');
    if (!table) return;

    const start = (this.currentPage - 1) * this.pageSize;
    this.renderBody(table, this.rows.slice(start, start + this.pageSize), this.columns);
    this.updatePaginationInfo();
    this.renderPaginationControls();
    table.parentElement.scrollTop = 0;
    this.fitTableHeight(table);
  }

  /** @param {number} pageSize - Rows per page */
  setPageSize(pageSize) {
    this.pageSize = pageSize;
    this.currentPage = 1;
    this.renderPage();
  }

  /** @returns {number} Number of pages, 0 when there are no rows */
  getTotalPages() {
    return Math.ceil(this.rows.length / this.pageSize);
  }

  /** @param {number} page - Page to show, limited to the pages that exist */
  goToPage(page) {
    const numbers = document.getElementById('simple-page-numbers');
    const focused = document.activeElement;
    const hadFocus = numbers?.closest('.pagination-container')?.contains(focused);

    this.currentPage = Math.max(1, Math.min(page, this.getTotalPages()));
    this.renderPage();

    // Page buttons are rebuilt and arrows can become disabled: keep keyboard focus
    if (hadFocus && (!focused.isConnected || focused.disabled)) {
      numbers.querySelector('.active')?.focus();
    }
  }

  /**
   * Limits the table's height to the header and the first rows, and to 70% of
   * the screen so that its sideways scrollbar stays in view
   * @param {HTMLTableElement} table - The preview table
   */
  fitTableHeight(table) {
    const rows = table.tBodies[0]?.rows;
    // Nothing to measure while the tab is hidden
    if (!rows?.length || !table.offsetHeight) return;

    const wrapper = table.parentElement;
    const last = rows[Math.min(SimplePreview.ROWS_IN_VIEW, rows.length) - 1];
    const scrollbarAndBorder = wrapper.offsetHeight - wrapper.clientHeight;
    const rowsHeight = last.offsetTop + last.offsetHeight + scrollbarAndBorder;
    wrapper.style.maxHeight = `min(${rowsHeight}px, 70vh)`;
  }

  /**
   * Updates the "Showing X to Y of N topics" line
   * @returns {void}
   */
  updatePaginationInfo() {
    const total = this.rows.length;
    const start = total ? (this.currentPage - 1) * this.pageSize + 1 : 0;
    const end = Math.min(this.currentPage * this.pageSize, total);

    const setText = (id, value) => {
      const element = document.getElementById(id);
      if (element) element.textContent = value.toLocaleString();
    };
    setText('simple-showing-start', start);
    setText('simple-showing-end', end);
    setText('simple-total', total);
  }

  /**
   * Rebuilds the page number buttons and enables the arrow buttons
   * @returns {void}
   */
  renderPaginationControls() {
    const totalPages = this.getTotalPages();
    const pages = AdvancedPreview.getPageList(this.currentPage, totalPages);
    document
      .getElementById('simple-page-numbers')
      ?.replaceChildren(...pages.map((page) => this.createPageItem(page)));

    const isFirst = this.currentPage === 1 || totalPages === 0;
    const isLast = this.currentPage === totalPages || totalPages === 0;
    const states = { first: isFirst, prev: isFirst, next: isLast, last: isLast };
    for (const [name, disabled] of Object.entries(states)) {
      const button = document.getElementById(`simple-${name}-page`);
      if (button) button.disabled = disabled;
    }
  }

  /**
   * @param {number|null} page - Page number, or null for an ellipsis
   * @returns {HTMLElement} Page button or ellipsis
   */
  createPageItem(page) {
    if (page === null) {
      const span = document.createElement('span');
      span.className = 'pagination-ellipsis';
      span.textContent = '\u2026';
      return span;
    }
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'pagination-button';
    button.textContent = page;
    button.setAttribute('aria-label', `Go to page ${page}`);
    if (page === this.currentPage) {
      button.classList.add('active');
      button.setAttribute('aria-current', 'page');
    }
    button.addEventListener('click', () => this.goToPage(page));
    return button;
  }

  /**
   * Column keys to show for a set of loaded files
   * @param {Array<Object>} parsedData - Parsed BCF files
   * @returns {string[]} Column keys in display order
   */
  getColumnKeys(parsedData) {
    const versions = new Set(parsedData.map((data) => this.getBcfVersion(data)));
    const hasBcf20 = versions.has('2.0');
    const hasNewer = [...versions].some((version) => version !== '2.0');

    const keys = ['title', 'status', 'priority', 'assignedTo'];
    if (hasNewer) keys.push('dueDate');
    if (hasBcf20) keys.push('createdDate');
    return keys;
  }

  /**
   * Major.minor BCF version of a parsed file, so 3.0 and 2.1 variants group together
   * @param {Object} data - One parsed BCF file
   * @returns {string} '2.0', '2.1', '3.0' or 'Unknown'
   */
  getBcfVersion(data) {
    const version = data.bcfFormat || data.version || '';
    return version.substring(0, 3) || 'Unknown';
  }

  /**
   * One row per topic across all files
   * @param {Array<Object>} parsedData - Parsed BCF files
   * @returns {Array<{topic: Object, fileName: string, projectName: string,
   *   bcfVersion: string}>} Rows in file and topic order
   */
  buildRows(parsedData) {
    return parsedData.flatMap((data) =>
      (data.topics || []).map((topic) => ({
        topic,
        fileName: data.filename || '',
        projectName: data.project?.name || 'Unknown',
        bcfVersion: data.version || 'Unknown',
      }))
    );
  }

  /**
   * Replaces the table header with one cell per column
   * @param {HTMLTableElement} table - The preview table
   * @param {string[]} columnKeys - Column keys to show
   */
  renderHeader(table, columnKeys) {
    let thead = table.querySelector('thead');
    if (!thead) {
      thead = document.createElement('thead');
      table.prepend(thead);
    }
    const tr = document.createElement('tr');
    for (const key of columnKeys) {
      const th = document.createElement('th');
      th.scope = 'col';
      th.dataset.sort = key;
      th.appendChild(this.createSortButton(SimplePreview.COLUMNS[key].label));
      // The whole cell is clickable; Enter and Space on the button bubble up
      th.addEventListener('click', () => this.sortBy(key));
      tr.appendChild(th);
    }
    thead.replaceChildren(tr);
  }

  /**
   * @param {string} label - Column heading
   * @returns {HTMLButtonElement} Header button with a sort arrow
   */
  createSortButton(label) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'sort-button';
    const arrow = document.createElement('span');
    arrow.className = 'sort-indicator';
    arrow.setAttribute('aria-hidden', 'true');
    arrow.textContent = '\u2195';
    button.append(label, arrow);
    return button;
  }

  /**
   * Sorts by a column, reversing the direction if it is already sorted
   * @param {string} key - Column key
   */
  sortBy(key) {
    this.sortAscending = this.sortKey === key ? !this.sortAscending : true;
    this.sortKey = key;
    this.applyView();
    this.updateSortIndicators();
    this.renderPage();
  }

  /**
   * @param {Object} a - First row
   * @param {Object} b - Second row
   * @returns {number} Comparator result for the active column and direction
   */
  compareRows(a, b) {
    const def = SimplePreview.COLUMNS[this.sortKey];
    const asc = this.sortAscending;
    let first = def.value(a);
    let second = def.value(b);

    if (this.sortKey === 'priority') return PriorityUtils.compare(first, second, asc);

    if (def.isDate) {
      // An unreadable date counts as missing
      if (isNaN(new Date(first).getTime())) first = '';
      if (isNaN(new Date(second).getTime())) second = '';
    }
    if (!first || !second) return !first - !second;

    return def.isDate
      ? DateUtils.compareDates(first, second, asc)
      : AdvancedPreview.compareStrings(first, second, asc);
  }

  /**
   * Marks the sorted column with aria-sort and an up or down arrow
   * @returns {void}
   */
  updateSortIndicators() {
    document.querySelectorAll('#preview-table th[data-sort]').forEach((th) => {
      const active = th.dataset.sort === this.sortKey;
      const arrow = th.querySelector('.sort-indicator');
      arrow.classList.toggle('active', active);
      if (!active) {
        th.removeAttribute('aria-sort');
        arrow.textContent = '\u2195';
        return;
      }
      th.setAttribute('aria-sort', this.sortAscending ? 'ascending' : 'descending');
      arrow.textContent = this.sortAscending ? '\u2191' : '\u2193';
    });
  }

  /**
   * Replaces the table body with one row per topic
   * @param {HTMLTableElement} table - The preview table
   * @param {Array<Object>} rows - Rows from buildRows
   * @param {string[]} columnKeys - Column keys to show
   */
  renderBody(table, rows, columnKeys) {
    let tbody = table.querySelector('tbody');
    if (!tbody) {
      tbody = document.createElement('tbody');
      table.appendChild(tbody);
    }
    tbody.replaceChildren();

    if (rows.length === 0) {
      tbody.appendChild(this.createEmptyRow(columnKeys.length));
      return;
    }
    for (const row of rows) {
      tbody.appendChild(this.createTableRow(row, columnKeys));
    }
  }

  /**
   * @param {number} colspan - Number of visible columns
   * @returns {HTMLTableRowElement} Single row for no topics or no matches
   */
  createEmptyRow(colspan) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = colspan;
    td.className = 'table-empty-cell';
    // Only offer to clear the search when there is data behind it
    if (this.allRows.length === 0) {
      td.textContent = 'No topics found';
    } else {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn btn-secondary btn-sm';
      button.textContent = 'Clear filters';
      button.addEventListener('click', () => this.clearSearch());
      td.append('No matches. ', button);
    }
    tr.appendChild(td);
    return tr;
  }

  /**
   * @param {{topic: Object, fileName: string}} row - One topic row
   * @param {string[]} columnKeys - Column keys to show
   * @returns {HTMLTableRowElement} Table row with one cell per column
   */
  createTableRow(row, columnKeys) {
    const tr = document.createElement('tr');
    tr.className = 'row-type-topic';
    for (const key of columnKeys) {
      const td = document.createElement('td');
      if (SimplePreview.COLUMNS[key].isDate) td.className = 'simple-date-cell';
      td.appendChild(this.createCellContent(key, row));
      tr.appendChild(td);
    }
    return tr;
  }

  /**
   * Text shown in a cell, also what search looks at
   * @param {string} key - Column key
   * @param {{topic: Object, fileName: string}} row - One topic row
   * @returns {string} Shown text, or '' for a missing value
   */
  getCellText(key, row) {
    const def = SimplePreview.COLUMNS[key];
    const raw = def.value(row);

    if (key === 'priority') return raw ? String(raw) : PriorityUtils.NOT_SET;
    if (def.isDate) {
      return DateUtils.formatDate(raw, {
        style: 'local',
        emptyValue: '',
        errorValue: 'Invalid Date',
      });
    }
    return String(raw);
  }

  /**
   * Cell content for one column. Missing values show an em dash.
   * @param {string} key - Column key
   * @param {{topic: Object, fileName: string}} row - One topic row
   * @returns {Node} Text node or badge element
   */
  createCellContent(key, row) {
    const text = this.getCellText(key, row);
    const hasValue = SimplePreview.COLUMNS[key].value(row) !== '';

    if (key === 'status' && hasValue) return this.createBadge('status-badge', 'status', text);
    if (key === 'priority' && hasValue) {
      return this.createBadge('priority-badge', 'priority', text);
    }
    return document.createTextNode(text || '\u2014');
  }

  /**
   * Badge with a status- or priority- class derived from the value
   * @param {string} baseClass - 'status-badge' or 'priority-badge'
   * @param {string} prefix - 'status' or 'priority'
   * @param {string} value - Badge text
   * @returns {HTMLSpanElement} Badge element
   */
  createBadge(baseClass, prefix, value) {
    const span = document.createElement('span');
    const slug = value.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    span.className = `${baseClass} ${prefix}-${slug}`;
    span.textContent = value;
    return span;
  }
}
