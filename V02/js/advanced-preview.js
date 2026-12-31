// BCFSleuth Advanced Preview - sortable, filterable topic table with comment and viewpoint expansion
// Columns sorted as numbers (non-numeric values fall back to string order)
const NUMERIC_SORT_FIELDS = [
  'type',
  'topicIndex',
  'serverAssignedId',
  'index',
  'dueDate',
  'createdDate',
  'modifiedDate',
];

// Columns sorted as dates (invalid dates sort to the end)
const DATE_SORT_FIELDS = ['dueDate', 'createdDate', 'modifiedDate'];

// Form control behind each entry of AdvancedPreview.filters
const FILTER_ELEMENT_IDS = {
  search: 'search-input',
  status: 'status-filter',
  priority: 'priority-filter',
  assignee: 'assignee-filter',
  dueDate: 'due-date-filter',
};

class AdvancedPreview {
  constructor(bcfApp) {
    this.app = bcfApp; // Reference to main BCFSleuthApp
    this.currentTab = 'simple';
    this.currentPage = 1;
    this.pageSize = 25;
    this.sortField = null; // No sort until a column header is used
    this.sortDirection = 'asc';
    this.filters = {
      search: '',
      status: '',
      priority: '',
      assignee: '',
      dueDate: '',
    };

    this.allTableData = []; // Flattened topics + comments for table display
    this.filteredData = [];
    this.isInitialized = false;

    // Track which topics are expanded
    this.expandedTopics = new Set(); // Stores topic GUIDs that are expanded
  }

  initialize() {
    if (this.isInitialized) return;

    this.setupEventListeners();
    this.isInitialized = true;
  }

  setupEventListeners() {
    // Tab switching
    document.querySelectorAll('.tab-button').forEach((button) => {
      button.addEventListener('click', (e) => {
        this.switchTab(e.target.dataset.tab);
      });
    });

    // Search input with debounce
    const searchInput = document.getElementById('search-input');
    if (searchInput) {
      let searchTimeout;
      searchInput.addEventListener('input', (e) => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => {
          this.filters.search = e.target.value;
          this.applyFilters();
        }, 300); // 300ms debounce
      });
    }

    // Filter dropdowns: [key in this.filters, element id]
    [
      ['status', 'status-filter'],
      ['priority', 'priority-filter'],
      ['assignee', 'assignee-filter'],
      ['dueDate', 'due-date-filter'],
    ].forEach(([filterKey, elementId]) => {
      const element = document.getElementById(elementId);
      if (element) {
        element.addEventListener('change', (e) => {
          this.filters[filterKey] = e.target.value;
          this.applyFilters();
        });
      }
    });

    // Page size change
    const pageSizeSelect = document.getElementById('page-size');
    if (pageSizeSelect) {
      pageSizeSelect.addEventListener('change', (e) => {
        this.pageSize = parseInt(e.target.value);
        this.currentPage = 1;
        this.renderAdvancedTable();
      });
    }

    // Pagination controls
    const firstPage = document.getElementById('first-page');
    const prevPage = document.getElementById('prev-page');
    const nextPage = document.getElementById('next-page');
    const lastPage = document.getElementById('last-page');

    if (firstPage) firstPage.addEventListener('click', () => this.goToPage(1));
    if (prevPage)
      prevPage.addEventListener('click', () =>
        this.goToPage(Math.max(1, this.currentPage - 1))
      );
    if (nextPage)
      nextPage.addEventListener('click', () =>
        this.goToPage(Math.min(this.getTotalPages(), this.currentPage + 1))
      );
    if (lastPage)
      lastPage.addEventListener('click', () =>
        this.goToPage(this.getTotalPages())
      );

    this.setupExpandCollapseListeners();
    this.setupFilterRemoveListener();
    this.setupTopicExpandListener();
  }

  /**
   * Handles the expand/collapse arrow on topic rows. The listener sits on the
   * table body because the rows are rebuilt on every sort, filter and page change.
   */
  setupTopicExpandListener() {
    const tableBody = document.getElementById('advanced-table-body');
    if (!tableBody) return;

    tableBody.addEventListener('click', (e) => {
      if (e.target.closest('.clear-filters-button')) this.clearFilters();

      const button = e.target.closest('.expand-button');
      if (button) this.toggleTopicComments(button.dataset.topicGuid);
    });
  }

  /**
   * Handles the remove button on every filter tag and the Clear all button.
   * The listener sits on the
   * container because the tags are rebuilt each time the filters change.
   */
  setupFilterRemoveListener() {
    const container = document.getElementById('active-filters');
    if (!container) return;

    container.addEventListener('click', (e) => {
      const button = e.target.closest('.filter-remove');
      if (button) this.removeFilter(button.dataset.filterType);
      if (e.target.closest('.clear-filters-button')) this.clearFilters();
    });
  }

  /**
   * Binds the Expand All and Collapse All buttons above the preview table.
   */
  setupExpandCollapseListeners() {
    const expandAll = document.getElementById('expand-all-btn');
    const collapseAll = document.getElementById('collapse-all-btn');

    if (expandAll)
      expandAll.addEventListener('click', () => this.expandAllTopics());
    if (collapseAll)
      collapseAll.addEventListener('click', () => this.collapseAllTopics());
  }

  /**
   * Forget the loaded files: rows, expanded topics, sort, filters and search.
   * The page size is a preference, so it is kept.
   */
  reset() {
    this.allTableData = [];
    this.expandedTopics.clear();
    this.sortField = null;
    this.sortDirection = 'asc';
    this.currentTab = 'simple';
    this.hideTooltip();
    this.clearFilters();
  }

  // Update data from BCF parser
  updateData(parsedData) {
    this.allTableData = this.flattenBCFData(parsedData);
    this.populateFilterOptions();
    this.applyFilters();
    this.updateSummaryStats();
    this.app.debugLog(
      `Advanced Preview updated with ${this.allTableData.length} rows`
    );
  }

  /**
   * Flatten BCF data into table rows (topic rows, followed by that topic's
   * comment rows and additional-viewpoint rows)
   * @param {Array} parsedData - Parsed BCF files
   * @returns {Array<Object>} Flat row objects for the preview table
   */
  flattenBCFData(parsedData) {
    const tableData = [];
    let topicNumber = 1;

    parsedData.forEach((bcfFile) => {
      bcfFile.topics.forEach((topic) => {
        const coordinateData = this.getTopicCoordinateData(topic, bcfFile);

        tableData.push(
          this.createTopicRow(bcfFile, topic, topicNumber, coordinateData)
        );
        tableData.push(...this.createCommentRows(bcfFile, topic, topicNumber));
        tableData.push(
          ...this.createViewpointRows(bcfFile, topic, topicNumber)
        );

        topicNumber++;
      });
    });

    return tableData;
  }

  /**
   * Build the table row for a topic, including primary viewpoint coordinates
   * @param {Object} bcfFile - Parsed BCF file the topic belongs to
   * @param {Object} topic - Parsed topic
   * @param {number} topicNumber - 1-based topic number across all files
   * @param {Object} coordinateData - Result of getTopicCoordinateData
   * @returns {Object} Topic row
   */
  createTopicRow(bcfFile, topic, topicNumber, coordinateData) {
    return {
      type: topicNumber,
      topicNumber, // Shared by a topic and its child rows, for filtering
      rowType: 'topic',
      sourceFile: bcfFile.filename,
      projectName: bcfFile.project.name || 'Unknown',
      bcfVersion: bcfFile.version || 'Unknown',
      topicGuid: topic.guid,
      title: topic.title || 'Untitled',
      description: topic.description || '',
      topicIndex: topic.topicIndex || '',
      serverAssignedId: topic.serverAssignedId || '',
      // BCF 3.0 lists, shown with the same text as the CSV export
      referenceLinks: CSVExporter.formatReferenceLinks(topic.referenceLinks),
      documentReferences: CSVExporter.formatDocumentReferences(
        topic.documentReferences
      ),
      headerFiles: CSVExporter.formatHeaderFiles(topic.headerFiles),
      status: topic.topicStatus || '',
      topicType: topic.topicType || '',
      priority: topic.priority || '',
      stage: topic.stage || '',
      labels: topic.labels || [],
      assignee: topic.assignedTo || '',
      author: topic.creationAuthor || '',
      created: this.formatDate(topic.creationDate),
      modified: this.formatDate(topic.modifiedDate),
      modifiedAuthor: topic.modifiedAuthor || '',
      due: this.formatDate(topic.dueDate),
      comments: topic.comments ? topic.comments.length : 0,
      // Judged on the date shown, to agree with the cell and the filter
      isOverdue: this.isOverdue(this.formatDate(topic.dueDate)),
      hasComments: topic.comments && topic.comments.length > 0,
      hasViewpoints:
        topic.viewpoints &&
        topic.viewpoints.filter((vp) => vp.CameraViewPoint || vp.cameraType)
          .length > 1, // More than 1 means additional viewpoints beyond primary

      // Coordinate data from primary viewpoint
      ...coordinateData,
    };
  }

  /**
   * Build comment rows for a topic, oldest first. Sorts topic.comments in
   * place, as the original inline code did.
   * @param {Object} bcfFile - Parsed BCF file the topic belongs to
   * @param {Object} topic - Parsed topic
   * @param {number} topicNumber - 1-based topic number across all files
   * @returns {Array<Object>} Comment rows (empty if the topic has no comments)
   */
  createCommentRows(bcfFile, topic, topicNumber) {
    if (!topic.comments || topic.comments.length === 0) {
      return [];
    }

    const sortedComments = DateUtils.sortCommentsByDate(topic.comments);

    return sortedComments.map((comment, index) =>
      this.createCommentRow(bcfFile, topic, topicNumber, comment, index)
    );
  }

  /**
   * Build a single comment row
   * @param {Object} bcfFile - Parsed BCF file the topic belongs to
   * @param {Object} topic - Parent topic
   * @param {number} topicNumber - 1-based topic number across all files
   * @param {Object} comment - Parsed comment
   * @param {number} index - 0-based position in the sorted comment list
   * @returns {Object} Comment row
   */
  createCommentRow(bcfFile, topic, topicNumber, comment, index) {
    return {
      type: `${topicNumber}.${index + 1}`,
      topicNumber,
      rowType: 'comment',
      sourceFile: bcfFile.filename,
      topicGuid: topic.guid,
      parentTopicGuid: topic.guid,
      parentTitle: topic.title,
      title: `Comment ${index + 1}`,
      status: comment.status || '',
      priority: '',
      assignee: '',
      author: comment.author || '',
      created: this.formatDate(comment.date),
      modified: '',
      modifiedAuthor: '',
      due: '',
      comments: '',
      content: comment.comment || '',
      commentNumber: index + 1,
      commentDate: this.formatDate(comment.date),
      commentAuthor: comment.author || 'No Author',
      commentText: comment.comment || 'No Comment Text',
      commentStatus: comment.status || '',
    };
  }

  /**
   * Build rows for a topic's additional viewpoints (those beyond the primary
   * viewpoint already shown in the topic row)
   * @param {Object} bcfFile - Parsed BCF file the topic belongs to
   * @param {Object} topic - Parsed topic
   * @param {number} topicNumber - 1-based topic number across all files
   * @returns {Array<Object>} Viewpoint rows (empty unless topic has 2+ viewpoints)
   */
  createViewpointRows(bcfFile, topic, topicNumber) {
    if (!topic.viewpoints || topic.viewpoints.length <= 1) {
      return [];
    }

    const viewpointsWithCoordinates = this.getCoordinateViewpoints(topic);
    const primaryViewpoint = this.selectCoordinateViewpoint(
      viewpointsWithCoordinates
    );

    return viewpointsWithCoordinates
      .filter((vp) => vp !== primaryViewpoint)
      .map((viewpoint, index) =>
        this.createViewpointRow(bcfFile, topic, topicNumber, viewpoint, index)
      );
  }

  /**
   * Build a single additional-viewpoint row
   * @param {Object} bcfFile - Parsed BCF file the topic belongs to
   * @param {Object} topic - Parent topic
   * @param {number} topicNumber - 1-based topic number across all files
   * @param {Object} viewpoint - Parsed viewpoint
   * @param {number} index - 0-based position among the additional viewpoints
   * @returns {Object} Viewpoint row
   */
  createViewpointRow(bcfFile, topic, topicNumber, viewpoint, index) {
    return {
      type: `${topicNumber}.V${index + 1}`,
      topicNumber,
      rowType: 'viewpoint',
      sourceFile: bcfFile.filename,
      topicGuid: topic.guid,
      parentTopicGuid: topic.guid,
      parentTitle: topic.title,
      title: `Viewpoint ${index + 1}: ${viewpoint.guid}`,
      status: '',
      priority: '',
      assignee: '',
      author: '',
      created: '',
      modified: '',
      modifiedAuthor: '',
      due: '',
      comments: '',

      // All coordinate data for this viewpoint
      ...this.extractViewpointCoordinates(viewpoint),

      // Viewpoint-specific metadata
      viewpointNumber: index + 1,
      viewpointGuid: viewpoint.guid,
      viewpointFile: viewpoint.viewpointFile,
      viewpointType: viewpoint.cameraType || '',
    };
  }

  // Populate filter dropdowns with actual data
  populateFilterOptions() {
    const statusValues = new Set();
    const priorityValues = new Set();
    const assigneeValues = new Set();

    this.allTableData.forEach((row) => {
      if (row.rowType === 'topic') {
        if (row.status) statusValues.add(row.status);
        if (row.priority) priorityValues.add(row.priority);
        if (row.assignee) assigneeValues.add(row.assignee);
      }
    });

    // Update status filter
    this.updateSelectOptions('status-filter', Array.from(statusValues).sort());

    // Update priority filter (with logical order)
    const sortedPriorities = Array.from(priorityValues).sort((a, b) =>
      PriorityUtils.compare(a, b)
    );
    this.updateSelectOptions('priority-filter', sortedPriorities);

    // Update assignee filter
    this.updateSelectOptions(
      'assignee-filter',
      Array.from(assigneeValues).sort()
    );
  }

  updateSelectOptions(selectId, options) {
    const select = document.getElementById(selectId);
    if (!select) return;

    // Keep the "All" option and current selection
    const currentValue = select.value;
    const firstOption = select.querySelector('option');

    select.innerHTML = '';
    select.appendChild(firstOption); // Re-add "All" option

    options.forEach((option) => {
      const optionElement = document.createElement('option');
      optionElement.value = option;
      optionElement.textContent = option;
      select.appendChild(optionElement);
    });

    // Restore selection if it still exists
    if (options.includes(currentValue)) {
      select.value = currentValue;
    }
  }

  switchTab(tabName) {
    // Update tab buttons
    document.querySelectorAll('.tab-button').forEach((button) => {
      button.classList.remove('active');
    });
    document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');

    // Update tab content
    document.querySelectorAll('.tab-content').forEach((content) => {
      content.classList.remove('active');
    });
    document.getElementById(`${tabName}-tab`).classList.add('active');

    this.currentTab = tabName;

    // If switching to advanced tab, ensure table headers are built
    if (tabName === 'advanced' && this.app) {
      this.buildAdvancedTableHeaders();
      this.renderAdvancedTable();
    }
  }

  // Build table headers based on selected export fields
  buildAdvancedTableHeaders() {
    const selectedFields = this.app.getSelectedFieldNames
      ? this.app.getSelectedFieldNames()
      : [];
    const headersRow = document.getElementById('advanced-table-headers');

    if (!headersRow) return;

    // Always include the row number and Title columns, then add selected fields
    const baseColumns = [
      { field: 'type', label: '#', sortable: true },
      { field: 'title', label: 'Title', sortable: true },
    ];

    const fieldMapping = this.getFieldHeaderMapping();
    const additionalColumns = selectedFields
      .filter((field) => field !== 'title') // Don't duplicate title
      .map((field) => ({
        field: this.mapFieldToTableColumn(field),
        label: fieldMapping[field] || field,
        sortable: true,
      }));

    const allColumns = [...baseColumns, ...additionalColumns];

    headersRow.innerHTML = allColumns
      .map((col) => this.createHeaderCell(col))
      .join('');

    // Re-attach sort event listeners. Listening on the cell keeps the whole
    // header clickable; Enter and Space on its button bubble up as clicks.
    headersRow.querySelectorAll('th[data-sort]').forEach((header) => {
      header.addEventListener('click', (e) => {
        const field = e.currentTarget.dataset.sort;
        this.sortData(field);
      });
    });

    // The new cells have no arrow yet, but the rows may already be sorted
    this.updateSortIndicators();
  }

  /**
   * Markup for one header cell. Sortable columns hold a button so they can be
   * sorted from the keyboard.
   * @param {{field: string, label: string, sortable: boolean}} col - Column
   * @returns {string} The th element
   */
  createHeaderCell({ field, label, sortable }) {
    if (!sortable) return `<th>${this.escapeHtml(label)}</th>`;

    return `
      <th data-sort="${this.escapeHtml(field)}">
        <button type="button" class="sort-button">
          ${this.escapeHtml(label)}
          <span class="sort-indicator" aria-hidden="true">↕</span>
        </button>
      </th>
    `;
  }

  getFieldHeaderMapping() {
    return {
      title: 'Title',
      description: 'Description',
      status: 'Status',
      type: 'Type',
      priority: 'Priority',
      stage: 'Stage',
      labels: 'Labels',
      assignedTo: 'Assigned To',
      creationDate: 'Created',
      creationAuthor: 'Author',
      modifiedDate: 'Modified',
      modifiedAuthor: 'Modified By',
      dueDate: 'Due Date',
      sourceFile: 'Source File',
      projectName: 'Project',
      bcfVersion: 'BCF Version',
      topicGuid: 'GUID',
      commentsCount: 'Comments',
      viewpointsCount: 'Viewpoints',
      commentNumber: 'Comment #',
      commentDate: 'Comment Date',
      commentAuthor: 'Comment Author',
      commentText: 'Comment Text',
      commentStatus: 'Comment Status',
      topicIndex: 'Topic Index',
      serverAssignedId: 'Server Assigned ID',
      referenceLinks: 'Reference Links',
      documentReferences: 'Document References',
      headerFiles: 'Header Files',

      // ✅ BCF Camera Coordinate Fields - Added for v2 coordinate support
      cameraType: 'Camera Type',
      CameraViewPointX: 'Camera X',
      CameraViewPointY: 'Camera Y',
      CameraViewPointZ: 'Camera Z',
      CameraDirectionX: 'Direction X',
      CameraDirectionY: 'Direction Y',
      CameraDirectionZ: 'Direction Z',
      CameraUpVectorX: 'Up Vector X',
      CameraUpVectorY: 'Up Vector Y',
      CameraUpVectorZ: 'Up Vector Z',
      FieldOfView: 'Field of View',
      ViewToWorldScale: 'View Scale',

      // Legacy coordinate support (maintain backward compatibility)
      cameraPosX: 'Camera Pos X',
      cameraPosY: 'Camera Pos Y',
      cameraPosZ: 'Camera Pos Z',
      cameraTargetX: 'Target X',
      cameraTargetY: 'Target Y',
      cameraTargetZ: 'Target Z',
    };
  }

  mapFieldToTableColumn(field) {
    // Map export field names to table data properties
    const mapping = {
      title: 'title',
      description: 'description',
      status: 'status',
      type: 'topicType', // FIXED: Map to correct field
      priority: 'priority',
      stage: 'stage',
      labels: 'labels', // Ensure labels mapping exists
      assignedTo: 'assignee',
      creationDate: 'created',
      creationAuthor: 'author',
      modifiedDate: 'modified',
      modifiedAuthor: 'modifiedAuthor',
      dueDate: 'due',
      sourceFile: 'sourceFile',
      projectName: 'projectName',
      bcfVersion: 'bcfVersion',
      topicGuid: 'topicGuid',
      commentsCount: 'comments',
      viewpointsCount: 'viewpoints',
      commentNumber: 'commentNumber',
      commentDate: 'commentDate',
      commentAuthor: 'commentAuthor',
      commentText: 'commentText', // FIXED: Was 'content', now 'commentText'
      commentStatus: 'commentStatus',
      topicIndex: 'topicIndex',
      serverAssignedId: 'serverAssignedId',

      // ✅ BCF Camera Coordinate Field Mappings - Direct mapping for coordinate fields
      cameraType: 'cameraType',
      CameraViewPointX: 'CameraViewPointX',
      CameraViewPointY: 'CameraViewPointY',
      CameraViewPointZ: 'CameraViewPointZ',
      CameraDirectionX: 'CameraDirectionX',
      CameraDirectionY: 'CameraDirectionY',
      CameraDirectionZ: 'CameraDirectionZ',
      CameraUpVectorX: 'CameraUpVectorX',
      CameraUpVectorY: 'CameraUpVectorY',
      CameraUpVectorZ: 'CameraUpVectorZ',
      FieldOfView: 'FieldOfView',
      ViewToWorldScale: 'ViewToWorldScale',

      // Legacy coordinate mappings (backward compatibility)
      cameraPosX: 'cameraPosX',
      cameraPosY: 'cameraPosY',
      cameraPosZ: 'cameraPosZ',
      cameraTargetX: 'cameraTargetX',
      cameraTargetY: 'cameraTargetY',
      cameraTargetZ: 'cameraTargetZ',
    };
    return mapping[field] || field;
  }

  /**
   * Re-filter the table rows from the current filter state, hide rows of
   * collapsed topics, reset to page 1 and re-render.
   */
  applyFilters() {
    const matchingTopics = this.findMatchingTopics();
    const visibleRows = this.allTableData
      .filter((row) => matchingTopics.has(row.topicNumber))
      .filter((row) => this.isRowVisibleByExpansion(row));
    this.filteredData = this.sortRows(visibleRows);

    // Reset to first page when filters change
    this.currentPage = 1;
    this.renderAdvancedTable();
    this.updateActiveFilters();
    this.updateSummaryStats();
  }

  /**
   * Filtering works on whole topics: a topic and its comment and viewpoint
   * rows are kept or dropped together. The dropdown filters are judged on the
   * topic row; the search box matches the topic or any of its child rows,
   * whether or not the topic is expanded.
   * @returns {Set<number>} Topic numbers that pass every active filter
   */
  findMatchingTopics() {
    const { search, dueDate } = this.filters;
    const searchHits = new Set(
      search
        ? this.allTableData
            .filter((row) => this.matchesSearch(row))
            .map((row) => row.topicNumber)
        : []
    );

    return new Set(
      this.allTableData
        .filter(
          (row) =>
            row.rowType === 'topic' &&
            (!search || searchHits.has(row.topicNumber)) &&
            this.matchesTopicDropdowns(row) &&
            (!dueDate || this.matchesDueDateFilter(row))
        )
        .map((row) => row.topicNumber)
    );
  }

  /**
   * Case-insensitive search across the text of a single row.
   * @param {Object} row - Flattened table row
   * @returns {boolean}
   */
  matchesSearch(row) {
    const searchTerm = this.filters.search.toLowerCase();
    return this.getSearchableValues(row)
      .join(' ')
      .toLowerCase()
      .includes(searchTerm);
  }

  /**
   * The values the search box looks at. Comment and viewpoint rows leave out
   * their generated titles, so searching "comment" does not match every topic
   * that has one.
   * @param {Object} row - Flattened table row
   * @returns {Array<string>}
   */
  getSearchableValues(row) {
    if (row.rowType === 'comment') {
      return [row.content, row.author, row.status];
    }
    if (row.rowType === 'viewpoint') {
      return [row.viewpointGuid];
    }
    return [
      row.title,
      row.description,
      ...row.labels,
      row.status,
      row.priority,
      row.assignee,
      row.author,
      row.projectName,
      row.sourceFile,
    ];
  }

  /**
   * Apply the status, priority and assignee filters (topic rows only).
   * @param {Object} row - Topic row
   * @returns {boolean}
   */
  matchesTopicDropdowns(row) {
    const { status, priority, assignee } = this.filters;
    if (status && row.status !== status) return false;
    if (priority && row.priority !== priority) return false;
    if (assignee && row.assignee !== assignee) return false;
    return true;
  }

  /**
   * Apply the due date filter (topic rows only).
   * @param {Object} row - Topic row
   * @returns {boolean}
   */
  matchesDueDateFilter(row) {
    switch (this.filters.dueDate) {
      case 'overdue':
        return !!row.due && this.isOverdue(row.due);
      case 'this-week':
        return this.isDueWithinDays(row.due, 0, 7);
      case 'next-week':
        return this.isDueWithinDays(row.due, 8, 14);
      case 'no-due-date':
        return !row.due;
      default:
        return true;
    }
  }

  /**
   * Whether a due date falls in a range of days counted from today (inclusive).
   * @param {string} due - Due date as YYYY-MM-DD, or '' if the topic has none
   * @param {number} firstDay - Start of the range, in days from today
   * @param {number} lastDay - End of the range, in days from today
   * @returns {boolean}
   */
  isDueWithinDays(due, firstDay, lastDay) {
    if (!due) return false;
    // Compare date strings, so the time of day and time zone can't drop today
    const dayFromToday = (offset) => {
      const date = new Date();
      date.setDate(date.getDate() + offset);
      return DateUtils.toLocalDay(date);
    };
    return due >= dayFromToday(firstDay) && due <= dayFromToday(lastDay);
  }

  /**
   * Comments and viewpoints only show while their parent topic is expanded.
   * @param {Object} row - Flattened table row
   * @returns {boolean}
   */
  isRowVisibleByExpansion(row) {
    if (row.rowType === 'comment' || row.rowType === 'viewpoint') {
      return this.expandedTopics.has(row.parentTopicGuid);
    }
    return true;
  }

  /**
   * Show one tag per active filter, plus a button that clears them all
   */
  updateActiveFilters() {
    const container = document.getElementById('active-filters');
    if (!container) return;

    const activeFilters = this.getActiveFilters();
    const tags = activeFilters.map((filter) => this.createFilterTag(filter));

    container.innerHTML = tags.length
      ? `${tags.join('')}<button type="button" class="btn btn-secondary btn-sm clear-filters-button">Clear all</button>`
      : '';
    container.style.display = tags.length ? 'flex' : 'none';
  }

  /**
   * @returns {Array<{type: string, label: string}>} The filters now in use
   */
  getActiveFilters() {
    const dueDateLabels = {
      overdue: 'Overdue',
      'this-week': 'Due This Week',
      'next-week': 'Due Next Week',
      'no-due-date': 'No Due Date',
    };
    const { search, status, priority, assignee, dueDate } = this.filters;

    return [
      { type: 'search', value: search, label: `Search: "${search}"` },
      { type: 'status', value: status, label: `Status: ${status}` },
      { type: 'priority', value: priority, label: `Priority: ${priority}` },
      { type: 'assignee', value: assignee, label: `Assigned to: ${assignee}` },
      { type: 'dueDate', value: dueDate, label: `Due: ${dueDateLabels[dueDate]}` },
    ].filter((filter) => filter.value);
  }

  /**
   * @param {{type: string, label: string}} filter - An active filter
   * @returns {string} Markup for its removable tag
   */
  createFilterTag({ type, label }) {
    const text = this.escapeHtml(label);
    return `
      <div class="filter-tag">
        ${text}
        <button type="button" class="filter-remove" data-filter-type="${type}" aria-label="Remove filter: ${text}">&times;</button>
      </div>
    `;
  }

  /**
   * Reset every filter and the search box, then show all topics again
   */
  clearFilters() {
    Object.entries(FILTER_ELEMENT_IDS).forEach(([filterKey, elementId]) => {
      this.filters[filterKey] = '';
      const element = document.getElementById(elementId);
      if (element) element.value = '';
    });
    this.applyFilters();

    // The button that had focus was in the replaced table row
    document.getElementById('search-input')?.focus();
  }

  removeFilter(filterType) {
    this.filters[filterType] = '';

    // Update the corresponding form element
    const element = document.getElementById(FILTER_ELEMENT_IDS[filterType]);
    if (element) {
      element.value = '';
    }

    this.applyFilters();
  }

  /**
   * Sort the filtered rows by a column (toggling direction on repeat clicks)
   * and re-render.
   * @param {string} field - Row property to sort by
   */
  sortData(field) {
    if (this.sortField === field) {
      this.sortDirection = this.sortDirection === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortField = field;
      this.sortDirection = 'asc';
    }

    this.filteredData = this.sortRows(this.filteredData);

    this.updateSortIndicators();
    this.renderAdvancedTable();
  }

  /**
   * Order rows by the active sort column. Only topic rows are compared; each
   * topic's comment and viewpoint rows stay under it in their own order.
   * @param {Array<Object>} rows - Topic rows and their visible child rows
   * @returns {Array<Object>} The rows in display order
   */
  sortRows(rows) {
    if (!this.sortField) return rows;

    const childRows = new Map();
    rows
      .filter((row) => row.rowType !== 'topic')
      .forEach((row) => {
        if (!childRows.has(row.topicNumber)) childRows.set(row.topicNumber, []);
        childRows.get(row.topicNumber).push(row);
      });

    return rows
      .filter((row) => row.rowType === 'topic')
      .sort((a, b) => this.compareRows(a[this.sortField], b[this.sortField]))
      .flatMap((topic) => [topic, ...(childRows.get(topic.topicNumber) || [])]);
  }

  /**
   * Compare two cell values for the active sort field and direction.
   * Null/undefined values always sort to the end.
   * @param {*} aVal - First value
   * @param {*} bVal - Second value
   * @returns {number} Comparator result
   */
  compareRows(aVal, bVal) {
    const asc = this.sortDirection === 'asc';

    if (aVal == null && bVal == null) return 0;
    if (aVal == null) return asc ? 1 : -1;
    if (bVal == null) return asc ? -1 : 1;

    if (this.sortField === 'priority') {
      return PriorityUtils.compare(aVal, bVal, asc);
    }

    if (DATE_SORT_FIELDS.includes(this.sortField)) {
      return AdvancedPreview.compareDates(aVal, bVal, asc);
    }

    if (NUMERIC_SORT_FIELDS.includes(this.sortField)) {
      const result = this.compareNumbers(aVal, bVal, asc);
      if (result !== null) return result;
    }

    return AdvancedPreview.compareStrings(aVal, bVal, asc);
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
   * Compare two values numerically; numbers sort before non-numbers.
   * @param {*} aVal - First value
   * @param {*} bVal - Second value
   * @param {boolean} asc - True for ascending order
   * @returns {number|null} Comparator result, or null if neither is numeric
   */
  compareNumbers(aVal, bVal, asc) {
    const numA = parseFloat(aVal);
    const numB = parseFloat(bVal);

    if (!isNaN(numA) && !isNaN(numB)) {
      const comparison = numA - numB;
      return asc ? comparison : -comparison;
    }
    if (!isNaN(numA)) return asc ? -1 : 1;
    if (!isNaN(numB)) return asc ? 1 : -1;
    return null;
  }

  /**
   * Case-insensitive, trimmed string comparison. Shared with the Simple Preview.
   * @param {*} aVal - First value
   * @param {*} bVal - Second value
   * @param {boolean} asc - True for ascending order
   * @returns {number}
   */
  static compareStrings(aVal, bVal, asc) {
    const strA = String(aVal).toLowerCase().trim();
    const strB = String(bVal).toLowerCase().trim();

    if (strA < strB) return asc ? -1 : 1;
    if (strA > strB) return asc ? 1 : -1;
    return 0;
  }

  updateSortIndicators() {
    // Scoped to this table: the Simple Preview has sortable headers too
    const table = document.getElementById('advanced-table');
    if (!table) return;

    table.querySelectorAll('th[data-sort]').forEach((header) => {
      header.removeAttribute('aria-sort');
    });
    table.querySelectorAll('.sort-indicator').forEach((indicator) => {
      indicator.classList.remove('active');
      indicator.textContent = '↕';
    });

    const activeHeader = table.querySelector(
      `th[data-sort="${this.sortField}"]`
    );
    if (!activeHeader) return;

    const ascending = this.sortDirection === 'asc';
    activeHeader.setAttribute(
      'aria-sort',
      ascending ? 'ascending' : 'descending'
    );
    const indicator = activeHeader.querySelector('.sort-indicator');
    indicator.classList.add('active');
    indicator.textContent = ascending ? '↑' : '↓';
  }

  renderAdvancedTable() {
    const tbody = document.getElementById('advanced-table-body');
    if (!tbody) return;

    const startIndex = (this.currentPage - 1) * this.pageSize;
    // A page holds whole topics, with their expanded child rows
    const pageData = this.groupByTopic()
      .slice(startIndex, startIndex + this.pageSize)
      .flat();

    if (pageData.length === 0) {
      // Only offer to clear filters when there is data behind them
      const message = this.allTableData.length
        ? 'No matches. <button type="button" class="btn btn-secondary btn-sm clear-filters-button">Clear filters</button>'
        : 'No data to show';
      tbody.innerHTML = `<tr><td colspan="100%" class="table-empty-cell">${message}</td></tr>`;
      this.updatePaginationInfo();
      this.renderPaginationControls();
      return;
    }

    // Get selected fields for column mapping
    const selectedFields =
      this.app && this.app.getSelectedFieldNames
        ? this.app.getSelectedFieldNames()
        : [];

    tbody.innerHTML = pageData
      .map((row) => {
        let rowClass = 'row-type-topic'; // default
        if (row.rowType === 'comment') {
          rowClass = 'row-type-comment';
        } else if (row.rowType === 'viewpoint') {
          rowClass = 'row-type-viewpoint';
        }

        // Build cells based on table headers
        const cells = this.buildTableCells(row, selectedFields);

        return `<tr class="${rowClass}">${cells}</tr>`;
      })
      .join('');

    this.updatePaginationInfo();
    this.renderPaginationControls();
    // Setup tooltips for expandable cells
    this.setupTooltips();
  }

  buildTableCells(row, selectedFields) {
    // Always start with Type and Title
    let cells = [
      `<td class="cell-type">${row.type}</td>`,
      this.createTitleCell(row),
    ];

    // Add cells for selected fields (excluding title which we already have)
    selectedFields
      .filter((field) => field !== 'title')
      .forEach((field) => {
        const columnField = this.mapFieldToTableColumn(field);
        const cell = this.createFormattedCell(row, columnField, field);
        cells.push(cell);
      });

    return cells.join('');
  }

  /**
   * The filtered rows grouped by topic: each group is a topic row followed by
   * its visible comment and viewpoint rows. Paging counts these groups.
   * @returns {Array<Array<Object>>}
   */
  groupByTopic() {
    const groups = [];
    this.filteredData.forEach((row) => {
      if (row.rowType === 'topic') groups.push([row]);
      else groups[groups.length - 1].push(row);
    });
    return groups;
  }

  updatePaginationInfo() {
    const total = this.groupByTopic().length;
    const startIndex = total > 0 ? (this.currentPage - 1) * this.pageSize + 1 : 0;
    const endIndex = Math.min(this.currentPage * this.pageSize, total);

    const showingStart = document.getElementById('showing-start');
    const showingEnd = document.getElementById('showing-end');
    const totalFiltered = document.getElementById('total-filtered');

    if (showingStart) showingStart.textContent = startIndex.toLocaleString();
    if (showingEnd) showingEnd.textContent = endIndex.toLocaleString();
    if (totalFiltered) totalFiltered.textContent = total.toLocaleString();
  }

  // Enhanced Pagination - Replace the renderPaginationControls method in advanced-preview.js

  renderPaginationControls() {
    const totalPages = this.getTotalPages();
    const pageNumbersContainer = document.getElementById('page-numbers');

    if (!pageNumbersContainer) return;

    // Clear existing page numbers
    pageNumbersContainer.innerHTML = '';

    for (const page of AdvancedPreview.getPageList(this.currentPage, totalPages)) {
      pageNumbersContainer.appendChild(
        page === null ? this.createEllipsis() : this.createPageButton(page)
      );
    }

    // Update navigation buttons
    this.updateNavigationButtons(totalPages);
  }

  /**
   * Page buttons to show, shared with the Simple Preview. All pages up to 7,
   * otherwise the first, the last and those around the current one.
   * @param {number} current - Current page, from 1
   * @param {number} totalPages - Number of pages
   * @returns {Array<number|null>} Page numbers, with null marking an ellipsis;
   *   empty when there is only one page
   */
  static getPageList(current, totalPages) {
    if (totalPages <= 1) return [];
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }

    const startPage = Math.max(2, current - 1);
    const endPage = Math.min(totalPages - 1, current + 1);
    const pages = [1];
    if (startPage > 2) pages.push(null);
    for (let i = startPage; i <= endPage; i++) pages.push(i);
    if (endPage < totalPages - 1) pages.push(null);
    pages.push(totalPages);
    return pages;
  }

  createPageButton(pageNumber) {
    const button = document.createElement('button');
    button.className = `pagination-button ${
      pageNumber === this.currentPage ? 'active' : ''
    }`;
    button.textContent = pageNumber;
    button.setAttribute('aria-label', `Go to page ${pageNumber}`);
    button.onclick = () => this.goToPage(pageNumber);
    return button;
  }

  createEllipsis() {
    const span = document.createElement('span');
    span.className = 'pagination-ellipsis';
    span.textContent = '…';
    span.style.cssText = `
    display: inline-flex;
    align-items: center;
    padding: 0 var(--space-xs);
    color: var(--text-muted);
    font-size: 0.875rem;
  `;
    return span;
  }

  updateNavigationButtons(totalPages) {
    const firstPage = document.getElementById('first-page');
    const prevPage = document.getElementById('prev-page');
    const nextPage = document.getElementById('next-page');
    const lastPage = document.getElementById('last-page');

    const isFirstPage = this.currentPage === 1;
    const isLastPage = this.currentPage === totalPages;
    const hasNoPages = totalPages === 0;

    if (firstPage) {
      firstPage.disabled = isFirstPage || hasNoPages;
      firstPage.setAttribute('aria-label', 'Go to first page');
    }

    if (prevPage) {
      prevPage.disabled = isFirstPage || hasNoPages;
      prevPage.setAttribute('aria-label', 'Go to previous page');
    }

    if (nextPage) {
      nextPage.disabled = isLastPage || hasNoPages;
      nextPage.setAttribute('aria-label', 'Go to next page');
    }

    if (lastPage) {
      lastPage.disabled = isLastPage || hasNoPages;
      lastPage.setAttribute('aria-label', 'Go to last page');
    }
  }

  getTotalPages() {
    return Math.ceil(this.groupByTopic().length / this.pageSize);
  }

  goToPage(page) {
    const totalPages = this.getTotalPages();
    this.currentPage = Math.max(1, Math.min(page, totalPages));
    this.renderAdvancedTable();
  }

  updateSummaryStats() {
    // Calculate stats from filtered data (topics only)
    const topics = this.filteredData.filter((row) => row.rowType === 'topic');

    const stats = {
      totalTopics: topics.length,
      totalComments: topics.reduce(
        (sum, topic) => sum + (parseInt(topic.comments) || 0),
        0
      ),
      openIssues: topics.filter((topic) =>
        ['Open', 'In Progress', 'Under Review'].includes(topic.status)
      ).length,
      highPriority: topics.filter((topic) =>
        ['High', 'Critical'].includes(topic.priority)
      ).length,
      overdue: topics.filter((topic) => topic.isOverdue).length,
    };

    // Update summary elements
    const elements = {
      'summary-total-topics': stats.totalTopics,
      'summary-total-comments': stats.totalComments,
      'summary-open-issues': stats.openIssues,
      'summary-high-priority': stats.highPriority,
      'summary-overdue': stats.overdue,
    };

    Object.entries(elements).forEach(([id, value]) => {
      const element = document.getElementById(id);
      if (element) element.textContent = value;
    });
  }

  // Utility methods
  formatDate(dateString) {
    return DateUtils.formatDate(dateString, {
      style: 'local',
      emptyValue: '',
    });
  }

  isOverdue(dueDateString) {
    return DateUtils.isOverdue(dueDateString);
  }

  truncateText(text, maxLength) {
    return PDFUtils.truncateText(text, maxLength);
  }

  escapeHtml(text) {
    return HtmlUtils.escape(text);
  }

  createTitleCell(row) {
    const title = row.title || '';
    const rawTruncated = this.truncateText(title, 40);
    const truncated = this.escapeHtml(rawTruncated);
    const needsTooltip = title.length > 40 || rawTruncated.includes('...');

    // ADD EXPAND/COLLAPSE FUNCTIONALITY FOR TOPICS
    if (row.rowType === 'topic' && (row.hasComments || row.hasViewpoints)) {
      const isExpanded = this.expandedTopics.has(row.topicGuid);
      const expandIcon = isExpanded ? '▼' : '▶';

      // Build description of what can be expanded
      const expandableItems = [];
      if (row.hasComments) expandableItems.push('comments');
      if (row.hasViewpoints) expandableItems.push('viewpoints');
      const expandableText = expandableItems.join(' & ');

      const expandButton = `<button class="expand-button" data-topic-guid="${this.escapeHtml(
        row.topicGuid
      )}" title="${
        isExpanded ? 'Collapse' : 'Expand'
      } ${expandableText}" aria-label="Toggle ${expandableText} for ${this.escapeHtml(
        title
      )}" aria-expanded="${isExpanded}">${expandIcon}</button>`;

      if (needsTooltip) {
        return `<td class="cell-title expandable" data-full-text="${this.escapeHtml(
          title
        )}">${expandButton} ${truncated}</td>`;
      } else {
        return `<td class="cell-title">${expandButton} ${truncated}</td>`;
      }
    } else if (row.rowType === 'topic') {
      // Topic with no comments or viewpoints - no expand button
      if (needsTooltip) {
        return `<td class="cell-title expandable" data-full-text="${this.escapeHtml(
          title
        )}">${truncated}</td>`;
      } else {
        return `<td class="cell-title">${truncated}</td>`;
      }
    } else if (row.rowType === 'comment') {
      // Comment row - add indentation
      if (needsTooltip) {
        return `<td class="cell-title cell-comment-title expandable" data-full-text="${this.escapeHtml(
          title
        )}">${truncated}</td>`;
      } else {
        return `<td class="cell-title cell-comment-title">${truncated}</td>`;
      }
    } else if (row.rowType === 'viewpoint') {
      // ✅ Viewpoint row - add indentation like comments
      if (needsTooltip) {
        return `<td class="cell-title cell-viewpoint-title expandable" data-full-text="${this.escapeHtml(
          title
        )}">${truncated}</td>`;
      } else {
        return `<td class="cell-title cell-viewpoint-title">${truncated}</td>`;
      }
    }
  }

  /**
   * Create the HTML for one table cell, formatted for its field type
   * @param {Object} row - Flattened table row
   * @param {string} columnField - Row property the column reads from
   * @param {string} originalField - Field ID that decides the formatting
   * @returns {string} `<td>` HTML
   */
  createFormattedCell(row, columnField, originalField) {
    const value = row[columnField] || '';
    const cell = this.formatCellByField(row, originalField, value);

    if (cell.html !== undefined) {
      return cell.html;
    }

    return this.buildCellHtml({
      value,
      cssClass: '',
      fullText: '',
      needsTooltip: false,
      ...cell,
    });
  }

  /**
   * Choose the formatter for a field. Returns either `{ html }` (a finished
   * cell) or a partial `{ value, cssClass, fullText, needsTooltip }` that
   * createFormattedCell completes with defaults.
   * @param {Object} row - Flattened table row
   * @param {string} field - Field ID
   * @param {*} value - Raw cell value (already defaulted to '')
   * @returns {Object} Formatted cell parts
   */
  formatCellByField(row, field, value) {
    switch (field) {
      case 'status':
        return this.formatStatusCell(value);

      case 'priority':
        return this.formatPriorityCell(value);

      case 'dueDate':
        return this.formatDueDateCell(value);

      case 'creationDate':
      case 'modifiedDate':
      case 'commentDate':
        return { cssClass: 'cell-date' };

      case 'creationAuthor':
      case 'modifiedAuthor':
      case 'commentAuthor':
      case 'assignedTo':
        return { cssClass: 'cell-author' };

      case 'commentText':
        return this.formatCommentTextCell(value);

      case 'commentNumber':
        // Only show for comment rows, empty for topics
        return { value: row.rowType === 'comment' ? row.commentNumber || '' : '' };

      case 'commentsCount':
      case 'viewpointsCount':
        return { value: row.rowType === 'topic' ? value || 0 : '' };

      case 'cameraType':
        return { cssClass: 'cell-camera-type', value: value || '' };

      default:
        if (CoordinateUtils.COORDINATE_FIELDS.includes(field)) {
          return this.formatCoordinateCell(row, value);
        }
        return this.formatDefaultCell(value);
    }
  }

  /**
   * Status badge cell
   * @param {string} value - Status text
   * @returns {{html: string}} Finished cell
   */
  formatStatusCell(value) {
    if (!value) return { html: '<td></td>' };
    return {
      html: `<td><span class="status-badge status-${this.escapeHtml(
        String(value)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
      )}">${this.escapeHtml(value)}</span></td>`,
    };
  }

  /**
   * Priority badge cell
   * @param {string} value - Priority text
   * @returns {{html: string}} Finished cell
   */
  formatPriorityCell(value) {
    if (!value) return { html: '<td></td>' };
    return {
      html: `<td><span class="priority-badge priority-${this.escapeHtml(
        String(value)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
      )}">${this.escapeHtml(value)}</span></td>`,
    };
  }

  /**
   * Due date cell, flagged when overdue
   * @param {string} value - Formatted due date
   * @returns {Object} Finished cell (empty) or cell parts
   */
  formatDueDateCell(value) {
    if (!value) return { html: '<td></td>' };
    return {
      cssClass: 'cell-date',
      rawHtml: true,
      value: this.isOverdue(value)
        ? `<span class="overdue-date">${this.escapeHtml(value)} (Overdue)</span>`
        : this.escapeHtml(value),
    };
  }

  /**
   * Comment text cell, truncated with a tooltip when longer than 50 chars
   * @param {string} value - Comment text
   * @returns {Object} Cell parts
   */
  formatCommentTextCell(value) {
    if (value && value.length > 50) {
      return {
        cssClass: 'cell-comment expandable',
        fullText: value,
        value: this.truncateText(value, 50),
        needsTooltip: true,
      };
    }
    return { cssClass: 'cell-comment' };
  }

  /**
   * Camera coordinate cell, shown for topic and viewpoint rows only
   * @param {Object} row - Flattened table row
   * @param {string} value - Formatted coordinate
   * @returns {Object} Cell parts
   */
  formatCoordinateCell(row, value) {
    if (row.rowType !== 'topic' && row.rowType !== 'viewpoint') {
      return { value: '' }; // Empty for comment rows
    }
    return {
      cssClass: 'cell-coordinate',
      rawHtml: true,
      value: value
        ? `<span class="coordinate-value">${this.escapeHtml(value)}</span>`
        : '',
    };
  }

  /**
   * Cell for fields without special formatting: truncates long text and
   * flags it for a tooltip
   * @param {*} value - Raw cell value
   * @returns {Object} Cell parts
   */
  formatDefaultCell(value) {
    const stringValue = String(value || '');
    if (stringValue && stringValue.length > 30) {
      return {
        cssClass: 'expandable',
        fullText: stringValue,
        value: this.truncateText(stringValue, 30),
        needsTooltip: true,
      };
    }
    // Also check if truncateText added ellipsis (indicates truncation)
    if (stringValue && typeof value === 'string' && value.includes('...')) {
      return {
        cssClass: 'expandable',
        fullText: stringValue,
        needsTooltip: true,
      };
    }
    return {};
  }

  /**
   * Assemble the final `<td>`, adding a tooltip attribute when needed
   * @param {{value: *, cssClass: string, fullText: string, needsTooltip: boolean, rawHtml: boolean}} cell
   * @returns {string} `<td>` HTML
   */
  buildCellHtml({ value, cssClass, fullText, needsTooltip, rawHtml }) {
    // Cell values come from BCF files, so escape unless the formatter
    // already built (and escaped) its own markup
    if (!rawHtml) value = this.escapeHtml(value);
    if (needsTooltip && fullText) {
      return `<td class="${cssClass}" data-full-text="${this.escapeHtml(
        fullText
      )}">${value}</td>`;
    }
    return `<td class="${cssClass}">${value}</td>`;
  }

  /**
   * Make each truncated cell show its full text on hover, keyboard focus or
   * tap. Runs after every table render, because the cells are rebuilt.
   */
  setupTooltips() {
    if (!this.tooltip) this.createTooltip();
    this.hideTooltip(); // The cell it belonged to may be gone

    document
      .querySelectorAll('.advanced-table .expandable[data-full-text]')
      .forEach((cell) => this.bindTooltipCell(cell));
  }

  /**
   * Build the one tooltip shared by all cells and bind the listeners that live
   * as long as the page.
   */
  createTooltip() {
    const tooltip = document.createElement('div');
    tooltip.id = 'preview-cell-tooltip';
    tooltip.className = 'custom-tooltip';
    tooltip.setAttribute('role', 'tooltip');
    // Arrows sit outside the box, so the scrolling part is a child
    const text = document.createElement('div');
    text.className = 'custom-tooltip-text';
    tooltip.appendChild(text);
    document.body.appendChild(tooltip);
    this.tooltip = tooltip;

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.hideTooltip();
    });
    // Fixed position: follow the cell when the page or table moves
    window.addEventListener('scroll', () => this.positionTooltip(), true);
    window.addEventListener('resize', () => this.positionTooltip());
  }

  /**
   * @param {HTMLTableCellElement} cell - Cell with a data-full-text attribute
   */
  bindTooltipCell(cell) {
    cell.tabIndex = 0;
    const show = () => this.showTooltip(cell);
    const hide = () => this.hideTooltip();

    cell.addEventListener('mouseenter', show);
    cell.addEventListener('mouseleave', hide);
    cell.addEventListener('focus', show);
    cell.addEventListener('blur', hide);
    cell.addEventListener('click', show); // Reopens after Escape
    cell.addEventListener('keydown', (e) => this.handleTooltipKey(e, cell));
  }

  /**
   * Enter or Space reopens the tooltip; the arrow keys scroll long text.
   * @param {KeyboardEvent} e - Key event from a truncated cell
   * @param {HTMLTableCellElement} cell - The cell listening
   */
  handleTooltipKey(e, cell) {
    if (e.target !== cell) return; // Leave the expand button alone

    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      this.showTooltip(cell);
      return;
    }

    const step = { ArrowDown: 40, ArrowUp: -40 }[e.key];
    const text = this.tooltip.firstElementChild;
    if (step && this.tooltipCell && text.scrollHeight > text.clientHeight) {
      e.preventDefault();
      text.scrollTop += step;
    }
  }

  /**
   * @param {HTMLTableCellElement} cell - Cell whose full text to show
   */
  showTooltip(cell) {
    const fullText = cell.getAttribute('data-full-text');
    if (!fullText || !fullText.trim()) return;

    if (this.tooltipCell !== cell) {
      this.hideTooltip();
      this.tooltip.firstElementChild.textContent = fullText;
      this.tooltip.firstElementChild.scrollTop = 0;
      this.tooltipCell = cell;
      cell.setAttribute('aria-describedby', this.tooltip.id);
    }
    this.tooltip.classList.add('show');
    this.positionTooltip();
  }

  /**
   * Place the tooltip below its cell, or above when there is no room, and keep
   * it inside the viewport.
   */
  positionTooltip() {
    if (!this.tooltipCell) return;

    const gap = 8;
    const { clientWidth, clientHeight } = document.documentElement;
    const rect = this.tooltipCell.getBoundingClientRect();
    if (!this.isInView(this.tooltipCell, rect)) {
      this.hideTooltip();
      return;
    }
    const { offsetWidth: width, offsetHeight: height } = this.tooltip;
    const clamp = (value, max) => Math.max(gap, Math.min(value, max));

    const left = clamp(rect.left, clientWidth - width - gap);
    const above =
      rect.bottom + gap + height > clientHeight - gap &&
      rect.top - gap - height >= gap;
    const top = above ? rect.top - gap - height : rect.bottom + gap;

    this.tooltip.classList.toggle('above', above);
    this.tooltip.style.left = `${left}px`;
    this.tooltip.style.top = `${clamp(top, clientHeight - height - gap)}px`;
  }

  /**
   * @param {HTMLTableCellElement} cell - A preview table cell
   * @param {DOMRect} rect - The cell's bounding box
   * @returns {boolean} False once scrolled out of the table box or window
   */
  isInView(cell, rect) {
    const box = cell.closest('.table-wrapper').getBoundingClientRect();
    const { clientWidth, clientHeight } = document.documentElement;
    return (
      rect.bottom > Math.max(box.top, 0) &&
      rect.top < Math.min(box.bottom, clientHeight) &&
      rect.right > Math.max(box.left, 0) &&
      rect.left < Math.min(box.right, clientWidth)
    );
  }

  hideTooltip() {
    this.tooltip?.classList.remove('show');
    this.tooltipCell?.removeAttribute('aria-describedby');
    this.tooltipCell = null;
  }

  // ADD THESE NEW METHODS at the end of the AdvancedPreview class

  toggleTopicComments(topicGuid) {
    if (this.expandedTopics.has(topicGuid)) {
      this.expandedTopics.delete(topicGuid);
    } else {
      this.expandedTopics.add(topicGuid);
    }

    // Re-apply filters to show/hide comments
    this.applyFilters();
    this.focusExpandButton(topicGuid);
  }

  /**
   * Show the page holding a topic's row and focus its expand button. The table
   * is rebuilt from page 1 after a toggle, which would otherwise drop keyboard
   * focus to the top of the document.
   * @param {string} topicGuid - Topic whose button should get focus
   */
  focusExpandButton(topicGuid) {
    const topicIndex = this.groupByTopic().findIndex(
      ([topic]) => topic.topicGuid === topicGuid
    );
    if (topicIndex < 0) return;
    this.goToPage(Math.floor(topicIndex / this.pageSize) + 1);

    // Compare dataset values: topic IDs come from the file, so they are not
    // safe to put in a selector string
    const buttons = document.querySelectorAll(
      '#advanced-table-body .expand-button'
    );
    Array.from(buttons)
      .find((button) => button.dataset.topicGuid === topicGuid)
      ?.focus();
  }

  expandAllTopics() {
    // The same topics that have an expand button
    this.allTableData
      .filter(
        (row) =>
          row.rowType === 'topic' && (row.hasComments || row.hasViewpoints)
      )
      .forEach((row) => this.expandedTopics.add(row.topicGuid));
    this.applyFilters();
  }

  collapseAllTopics() {
    this.expandedTopics.clear();
    this.applyFilters();
  }

  // ✅ BCF Coordinate Helper Methods - Added for v2 coordinate support

  /**
   * Get the viewpoints of a topic that carry camera data
   * @param {Object} topic - Parsed topic
   * @returns {Array<Object>} Viewpoints with camera data, in original order
   */
  getCoordinateViewpoints(topic) {
    return CoordinateUtils.getCameraViewpoints(topic);
  }

  /**
   * Pick the viewpoint shown in the topic row
   * @param {Array<Object>} viewpoints - Viewpoints with camera data
   * @returns {Object|undefined} Selected viewpoint (undefined if list is empty)
   */
  selectCoordinateViewpoint(viewpoints) {
    return CoordinateUtils.selectPrimaryViewpoint(viewpoints);
  }

  /**
   * Get coordinate data using the correct viewpoint with extracted coordinates.
   * Returns all coordinate fields as empty strings when no viewpoint qualifies.
   * @param {Object} topic - Parsed topic
   * @param {Object} bcfFile - Parsed BCF file the topic belongs to
   * @returns {Object} Coordinate fields keyed as in CoordinateUtils.COORDINATE_FIELDS
   */
  getTopicCoordinateData(topic, bcfFile) {
    const primaryViewpoint = this.selectCoordinateViewpoint(
      this.getCoordinateViewpoints(topic)
    );

    if (!primaryViewpoint) {
      return Object.fromEntries(
        CoordinateUtils.COORDINATE_FIELDS.map((field) => [field, ''])
      );
    }

    return this.extractViewpointCoordinates(primaryViewpoint);
  }

  /**
   * Format coordinate values to 3 decimal places, handle null/undefined
   */
  formatCoordinate(value) {
    return CoordinateUtils.formatCoordinate(value);
  }

  /**
   * Extract formatted coordinate data from a single viewpoint object
   * @param {Object} viewpoint - Parsed viewpoint
   * @returns {Object} Coordinate fields keyed as in CoordinateUtils.COORDINATE_FIELDS
   */
  extractViewpointCoordinates(viewpoint) {
    const { cameraType, ...values } =
      CoordinateUtils.getCameraFields(viewpoint);
    const coordinateData = { cameraType };
    for (const [field, value] of Object.entries(values)) {
      coordinateData[field] = this.formatCoordinate(value);
    }

    return coordinateData;
  }
}
