// BCFSleuth Analytics Dashboard - Chart.js charts, custom analytics, and chart/report export

/** Width of each chart image in the charts PDF, about 240 dpi on the page */
const PDF_CHART_PIXEL_WIDTH = 1600;

/** Phone layouts of the chart lightbox, upright or sideways; matches style.css */
const COMPACT_LIGHTBOX_QUERY =
  '(max-width: 768px), (orientation: landscape) and (max-height: 500px)';

const LIGHTBOX_PNG_SUBTITLE_FONT = '15px Arial, sans-serif';

// Filter name -> label in exports and the chart details
const ANALYTICS_FILTER_LABELS = {
  project: 'Project',
  status: 'Status',
  priority: 'Priority',
  assignee: 'Assigned To',
  author: 'Author',
  created: 'Created',
  due: 'Due Date',
  search: 'Search',
};

// Screen size each chart is drawn at for the charts PDF
const PDF_CHART_SIZE = { width: 600, height: 350 };
const PDF_WIDE_CHART_SIZE = { width: 1000, height: 350 };

class AnalyticsDashboard {
  constructor(bcfApp) {
    this.app = bcfApp; // Reference to main BCFSleuthApp
    this.allData = []; // All BCF data for analysis
    this.filteredData = []; // Filtered data based on controls
    this.charts = {}; // Store chart instances
    const saved = ChartSettings.load();
    this.chartTypes = saved.types; // Types chosen in the dropdowns, by chart key
    this.hiddenCharts = saved.hidden;
    saved.added.forEach(({ field, split }) =>
      AnalyticsCharts.addChart(field, split)
    );
    AnalyticsCharts.applyOrder(saved.order);
    AnalyticsCharts.applyWidths(saved.width);
    this.filters = this.getEmptyFilters();
    this.isInitialized = false;

    // Verify ColorManager is available
    if (typeof ColorManager === 'undefined') {
      console.error(
        '❌ ColorManager not available - color consistency may be affected'
      );
    }
  }

  /**
   * Initialize the Analytics Dashboard
   * Sets up event listeners and prepares the interface
   */
  initialize() {
    if (this.isInitialized) return;


    this.setupEventListeners();
    this.isInitialized = true;
  }

  /**
   * Set up all event listeners for the analytics dashboard
   */
  setupEventListeners() {
    this.bindThemeListeners();
    this.createChartCards();
    this.setupChartTypeControls();
    this.setupChartVisibilityControls();
    this.setupArrangeControls();
    this.setupAddChartControls();

    // Filter controls
    Object.keys(this.filters).forEach((name) => {
      document
        .getElementById(`analytics-${name}-filter`)
        ?.addEventListener(name === 'search' ? 'input' : 'change', (e) => {
          this.filters[name] = e.target.value;
          this.clearCustomReport();
          this.applyFilters();
        });
    });

    document
      .getElementById('analytics-clear-filters')
      ?.addEventListener('click', () => this.clearFilters());

    document
      .querySelector('#no-analytics-matches button')
      ?.addEventListener('click', () => this.clearFilters());

    // Action buttons
    const exportChartsBtn = document.getElementById('export-charts-btn');
    const customReportBtn = document.getElementById('custom-report-btn');

    if (exportChartsBtn) {
      exportChartsBtn.addEventListener('click', () =>
        this.exportChartsIndividually()
      );
    }

    // PDF Charts Export button
    const exportChartsPdfBtn = document.getElementById('export-charts-pdf-btn');
    if (exportChartsPdfBtn) {
      exportChartsPdfBtn.addEventListener('click', () =>
        this.exportChartsToPDF()
      );
    }

    if (customReportBtn) {
      customReportBtn.addEventListener('click', () =>
        this.showCustomReportBuilder()
      );
    }

    // Custom report builder controls
    const generateReportBtn = document.getElementById('generate-report-btn');
    const exportCustomReportBtn = document.getElementById(
      'export-custom-report-btn'
    );
    const closeReportBuilderBtn = document.getElementById(
      'close-report-builder-btn'
    );

    if (generateReportBtn) {
      generateReportBtn.addEventListener('click', () =>
        this.generateCustomReport()
      );
    }

    if (exportCustomReportBtn) {
      exportCustomReportBtn.addEventListener('click', () =>
        this.exportCustomReport()
      );
    }

    if (closeReportBuilderBtn) {
      closeReportBuilderBtn.addEventListener('click', () =>
        this.hideCustomReportBuilder()
      );
    }

    // Delegated, because the checkboxes are rebuilt each time the builder opens
    document
      .getElementById('report-field-grid')
      ?.addEventListener('change', () => this.clearCustomReport());

    this.bindChartLightboxActions();
  }

  /**
   * Forget the loaded files: data, charts, filters and the custom report
   */
  reset() {
    clearTimeout(this.chartUpdateTimeout);
    this.allData = [];
    this.allTopics = [];
    this.filteredData = [];
    this.destroyExistingCharts();
    this.hideCustomReportBuilder();
    this.closeAddChartForm();
    this.clearFilters();
  }

  /**
   * @returns {Object} Every filter set to "all"
   */
  getEmptyFilters() {
    return {
      project: '',
      status: '',
      priority: '',
      assignee: '',
      author: '',
      created: '',
      due: '',
      search: '',
    };
  }

  /**
   * Reset every filter and redraw the charts
   */
  clearFilters() {
    this.filters = this.getEmptyFilters();

    Object.keys(this.filters).forEach((name) => {
      const select = document.getElementById(`analytics-${name}-filter`);
      if (select) select.value = '';
    });

    this.clearCustomReport();
    this.applyFilters();

    // The "no matches" button that may have had focus is about to be hidden
    document.getElementById('analytics-project-filter')?.focus();
  }

  /**
   * Handle the chart lightbox buttons and overlay with one listener on the
   * lightbox. The markup is static, so each control only needs a data-action.
   */
  bindChartLightboxActions() {
    const lightbox = document.getElementById('chart-lightbox');
    if (!lightbox) return;

    const actions = {
      close: () => this.closeChartLightbox(),
      prev: () => this.navigateChartLightbox(-1),
      next: () => this.navigateChartLightbox(1),
      'zoom-in': () => this.zoomChart('in'),
      'zoom-out': () => this.zoomChart('out'),
      'zoom-reset': () => this.resetChartZoom(),
      fit: () => this.fitChartToScreen(),
      export: () => this.exportCurrentChart(),
      info: () => this.toggleChartDetails(),
    };

    lightbox.addEventListener('click', (e) => {
      const actionEl = e.target.closest('[data-action]');
      if (actionEl) actions[actionEl.dataset.action]?.();
    });
  }

  /**
   * Update analytics with new BCF data
   * This is called when BCF files are processed
   * @param {Array} parsedData - Array of parsed BCF data
   */
  async updateData(parsedData) {

    if (!parsedData || parsedData.length === 0) {
      this.showNoDataMessage();
      return;
    }

    try {
      // Newly processed files arrive as a new array; revisiting the tab does not
      if (this.allData !== parsedData) this.clearCustomReport();

      // Store the data for analysis
      this.allData = parsedData;

      // Extract and flatten all topics for analysis
      this.extractTopicsData();

      // Populate filter options
      this.populateFilterOptions();

      // Apply initial filters and generate charts
      this.applyFilters();

      // Show the analytics interface
      this.showAnalyticsInterface();

      this.app.debugLog(
        `✅ Analytics updated: ${this.filteredData.length} topics analyzed`
      );
    } catch (error) {
      console.error('❌ Error updating analytics:', error);
      this.showErrorState('Error processing analytics data: ' + error.message);
    }
  }

  /**
   * Extract and flatten topics data for analysis
   * Creates a normalized data structure for chart generation
   */
  extractTopicsData() {
    const topics = [];

    this.allData.forEach((bcfFile) => {
      bcfFile.topics.forEach((topic) => {
        const topicData = {
          // Basic topic info
          guid: topic.guid,
          title: topic.title || 'Untitled',
          description: topic.description || '',

          // Status and classification
          status: topic.topicStatus || 'Unknown',
          priority: topic.priority || '', // Never invent a priority
          type: topic.topicType || 'Issue',
          fileType: topic.topicType || '', // For charts: nothing filled in
          stage: topic.stage || '',
          labels: topic.labels || [],

          // People and dates
          author: topic.creationAuthor || 'Unknown',
          assignedTo: topic.assignedTo || '',
          creationDate: this.parseDate(topic.creationDate),
          modifiedDate: this.parseDate(topic.modifiedDate),
          dueDate: this.parseDate(topic.dueDate),
          // The filters judge the dates as written and as shown
          createdRaw: topic.creationDate || '',
          dueDay: DateUtils.formatDate(topic.dueDate, {
            style: 'local',
            emptyValue: '',
          }),

          // Project context
          projectName: bcfFile.project.name || 'Unknown Project',
          sourceFile: bcfFile.filename || 'Unknown File',
          bcfVersion: bcfFile.version || 'Unknown',

          // Comments and engagement
          commentsCount: topic.comments ? topic.comments.length : 0,
          hasComments: topic.comments && topic.comments.length > 0,
          viewpointsCount: topic.viewpoints ? topic.viewpoints.length : 0,
          hasViewpoints: topic.viewpoints && topic.viewpoints.length > 0,

          // BCF 3.0 fields (if available)
          serverAssignedId: topic.serverAssignedId || '',
          referenceLinks: topic.referenceLinks || [],

          // Calculated fields
          // Judged on the same day the preview shows
          isOverdue: this.isOverdue(
            DateUtils.formatDate(topic.dueDate, {
              style: 'local',
              emptyValue: '',
            })
          ),
          ageInDays: this.getAgeInDays(topic.creationDate),

          // Store original topic for detailed analysis
          _originalTopic: topic,
        };

        topics.push(topicData);
      });
    });

    this.allTopics = topics;
  }

  /**
   * Populate filter dropdown options based on actual data
   */
  populateFilterOptions() {
    const lists = FilterUtils.getOptionLists(this.allTopics);
    lists.created = DateUtils.listMonths(
      this.allTopics.map((topic) => topic.createdRaw)
    );

    Object.entries(lists).forEach(([filter, values]) => {
      FilterUtils.updateSelectOptions(`analytics-${filter}-filter`, values);
    });

    // Newly loaded files may not contain a chosen value, so follow the selects
    Object.keys(this.filters).forEach((name) => {
      const select = document.getElementById(`analytics-${name}-filter`);
      if (select) this.filters[name] = select.value;
    });
  }

  /**
   * Apply current filters and regenerate charts
   * This is called whenever filters change
   */
  applyFilters() {
    if (!this.allTopics || this.allTopics.length === 0) {
      this.filteredData = [];
      return;
    }

    this.filteredData = this.allTopics.filter(
      (topic) =>
        FilterUtils.matchesExact(topic, this.filters) &&
        DateUtils.matchesDueFilter(topic.dueDay, this.filters.due) &&
        DateUtils.matchesCreatedFilter(topic.createdRaw, this.filters.created) &&
        FilterUtils.matchesSearch(topic, this.filters.search)
    );

    // Update statistics
    this.updateStatistics();

    // Regenerate all charts with debouncing for performance
    this.debounceChartUpdate();
  }

  /**
   * Debounced chart update for better performance
   * Prevents excessive chart regeneration during rapid filter changes
   */
  debounceChartUpdate() {
    if (this.chartUpdateTimeout) {
      clearTimeout(this.chartUpdateTimeout);
    }

    this.chartUpdateTimeout = setTimeout(async () => {
      await this.generateAllCharts();
    }, 300); // 300ms delay matches the app's search debounce
  }

  /**
   * Update the statistics display at the top of the dashboard
   */
  updateStatistics() {
    const stats = this.calculateStatistics();

    // Update stat display elements
    document.getElementById('analytics-total-topics').textContent =
      stats.totalTopics;
    document.getElementById('analytics-total-comments').textContent =
      stats.totalComments;
    document.getElementById('analytics-total-projects').textContent =
      stats.totalProjects;
    document.getElementById('analytics-avg-comments').textContent =
      stats.avgComments;
  }

  /**
   * Calculate key statistics from filtered data
   * @returns {Object} Statistics object
   */
  calculateStatistics() {
    const totalTopics = this.filteredData.length;
    const totalComments = this.filteredData.reduce(
      (sum, topic) => sum + topic.commentsCount,
      0
    );
    const uniqueProjects = new Set(
      this.filteredData.map((topic) => topic.projectName)
    ).size;
    const avgComments =
      totalTopics > 0 ? (totalComments / totalTopics).toFixed(1) : '0';

    return {
      totalTopics: totalTopics.toLocaleString(),
      totalComments: totalComments.toLocaleString(),
      totalProjects: uniqueProjects.toLocaleString(),
      avgComments: avgComments,
    };
  }

  /**
   * Generate all charts with current filtered data
   * This is the main chart generation orchestrator
   */
  async generateAllCharts() {
    if (!this.filteredData || this.filteredData.length === 0) {
      this.destroyExistingCharts();
      if (this.allTopics && this.allTopics.length > 0) {
        this.showNoMatchesMessage();
        this.app.showUserFeedback('No topics match the selected filters', 'info');
      } else {
        this.showNoDataMessage();
      }
      return;
    }

    // A filter that matched nothing hides the grid, so show it again
    this.showAnalyticsInterface();

    // Wait for Chart.js to be ready
    const chartReady = await this.waitForChartJS();
    if (!chartReady) {
      this.showErrorState(
        'Chart.js library failed to load. Please refresh the page and try again.'
      );
      return;
    }

    try {
      // Destroy existing charts to prevent memory leaks
      this.destroyExistingCharts();
      this.refreshChartTheme();

      this.getVisibleChartKeys().forEach((key) => this.generateChart(key));
      this.addChartTables();

      // Add click handlers to all charts for lightbox functionality
      this.addChartClickHandlers();
    } catch (error) {
      console.error('❌ Error generating charts:', error);
      this.showErrorState('Error generating charts: ' + error.message);
    }
  }

  /**
   * Check that the Chart.js library is available
   * @returns {Promise<boolean>} - True if Chart.js is ready
   */
  async waitForChartJS() {
    // Loaded by a script tag before the app scripts, so there is nothing to wait for
    if (typeof Chart !== 'undefined') {
      return true;
    }

    console.error('❌ Chart.js failed to load');
    return false;
  }

  /**
   * Destroy existing Chart.js instances to prevent memory leaks
   */
  destroyExistingCharts() {
    Object.keys(this.charts).forEach((chartKey) => {
      if (
        this.charts[chartKey] &&
        typeof this.charts[chartKey].destroy === 'function'
      ) {
        this.charts[chartKey].destroy();
      }
    });
    this.charts = {};
    this.clearEmptyCharts();
    this.removeChartTables();
  }

  /**
   * Put each chart's values in its card as a table that only screen readers
   * see, since a canvas has no readable content
   */
  addChartTables() {
    Object.keys(this.charts).forEach((key) => this.addChartTable(key));
  }

  /**
   * @param {string} chartKey - Chart to add the screen reader table for, if drawn
   */
  addChartTable(chartKey) {
    const chart = this.charts[chartKey];
    if (!chart) return;

    const holder = document.createElement('div');
    holder.className = 'visually-hidden chart-data-table';
    holder.appendChild(this.buildChartTable(chartKey, chart));
    chart.canvas.closest('.chart-container')?.appendChild(holder);
  }

  /**
   * Remove the screen reader tables from the chart cards
   */
  removeChartTables() {
    document
      .querySelectorAll('#analytics-charts-grid .chart-data-table')
      .forEach((holder) => holder.remove());
  }

  /**
   * Build a table of the labels and values a chart draws
   * @param {string} chartKey - Key known to AnalyticsCharts
   * @param {Chart} chart - Chart.js instance to read
   * @returns {HTMLTableElement} - Table built with textContent only
   */
  buildChartTable(chartKey, chart) {
    const { labels, fullLabels = labels, datasets } = chart.config.data;
    const table = document.createElement('table');
    table.createCaption().textContent = `${this.getChartTitle(chartKey)} data`;

    const headingRow = table.createTHead().insertRow();
    const { tableHeadings } = AnalyticsCharts.getDefinition(chartKey);
    // With several series, each gets its own column under its name
    const headings =
      datasets.length > 1
        ? [tableHeadings[0], ...datasets.map((dataset) => dataset.label)]
        : tableHeadings;
    headings.forEach((heading) => {
      headingRow.appendChild(this.createHeaderCell(heading, 'col'));
    });

    const body = table.createTBody();
    fullLabels.forEach((label, index) => {
      const row = body.insertRow();
      row.appendChild(this.createHeaderCell(label, 'row'));
      datasets.forEach((dataset) => {
        row.insertCell().textContent = dataset.data[index];
      });
    });

    return table;
  }

  /**
   * @param {string} text - Cell text
   * @param {'col'|'row'} scope - What the cell is a header for
   * @returns {HTMLTableCellElement}
   */
  createHeaderCell(text, scope) {
    const cell = document.createElement('th');
    cell.scope = scope;
    cell.textContent = text;
    return cell;
  }

  /**
   * Remove per-chart "no data" messages and bring their canvases back
   */
  clearEmptyCharts() {
    document
      .querySelectorAll('#analytics-charts-grid .chart-wrapper')
      .forEach((wrapper) => this.clearEmptyChart(wrapper));
  }

  /**
   * @param {HTMLElement} container - A chart's card or wrapper
   */
  clearEmptyChart(container) {
    container.querySelector('.chart-empty')?.remove();
    const canvas = container.querySelector('canvas');
    if (canvas) canvas.style.display = '';
  }

  /**
   * Redraw charts when the theme or the system contrast setting changes,
   * since canvas text does not pick up CSS changes
   */
  bindThemeListeners() {
    document.addEventListener('themechange', () => this.refreshChartTheme());
    window
      .matchMedia('(prefers-contrast: more)')
      .addEventListener('change', () => this.refreshChartTheme());
  }

  /**
   * Use the current theme's colors for new charts and recolor existing ones
   */
  refreshChartTheme() {
    const colors = ColorManager.getChartTextColors();
    Chart.defaults.color = colors.text;
    Chart.defaults.borderColor = colors.grid;
    [...Object.values(this.charts), this.lightboxChart]
      .filter((chart) => chart?.canvas)
      .forEach((chart) => this.applyChartColors(chart, colors));
  }

  /**
   * Set a chart's text and gridline colors and redraw it without animation
   * @param {Chart} chart - Chart.js instance
   * @param {{text: string, grid: string}} [colors] - Defaults to the current theme
   */
  applyChartColors(chart, { text, grid } = ColorManager.getChartTextColors()) {
    chart.options.color = text;
    Object.keys(chart.options.scales || {}).forEach((axis) => {
      const scale = chart.options.scales[axis];
      scale.ticks.color = text;
      scale.grid.color = grid;
      if (scale.border) scale.border.color = grid;
      if (scale.title) scale.title.color = text;
      if (axis === 'r') {
        scale.angleLines.color = grid;
        scale.pointLabels.color = text;
      }
    });
    chart.stop();
    chart.update('none');
  }

  /**
   * Capture a chart for the charts PDF: in light colors, since the page is not
   * themed, and redrawn large enough to stay sharp when zoomed
   * @param {Chart} chart - Chart.js instance
   * @param {{width: number, height: number}} size - Size to draw at, so the
   *   page does not depend on how wide the card is on screen
   * @returns {string} JPEG data URL, which jsPDF embeds as it is
   */
  getLightChartImage(chart, size) {
    const ratio = PDF_CHART_PIXEL_WIDTH / size.width;
    try {
      return this.withPixelRatio(chart, ratio, () => {
        // Chart.js never draws larger than the box around the canvas
        const box = chart.canvas.parentElement;
        try {
          Object.assign(box.style, {
            boxSizing: 'content-box',
            width: `${size.width}px`,
            height: `${size.height}px`,
          });
          chart.resize(size.width, size.height);
          this.applyChartColors(chart, ColorManager.getChartTextColors(true));
          return PDFUtils.toJpegDataUrl(chart.canvas);
        } finally {
          Object.assign(box.style, { boxSizing: '', width: '', height: '' });
        }
      });
    } finally {
      this.applyChartColors(chart);
    }
  }

  /**
   * Redraw a chart at another resolution for a capture, then put it back
   * @param {Chart} chart - Chart.js instance
   * @param {number} ratio - Canvas pixels per screen pixel
   * @param {Function} capture - Reads the chart while it is at that ratio
   * @returns {*} What capture returns
   */
  withPixelRatio(chart, ratio, capture) {
    const screenRatio = chart.options.devicePixelRatio;
    try {
      chart.options.devicePixelRatio = ratio;
      chart.resize();
      return capture();
    } finally {
      chart.options.devicePixelRatio = screenRatio;
      chart.resize();
    }
  }

  /**
   * Add a card for each chart to the grid, ahead of the Custom Report Builder
   */
  createChartCards() {
    this.insertChartCards(AnalyticsCharts.getKeys());
  }

  /** @param {string[]} keys - Charts to add cards for, after any already there */
  insertChartCards(keys) {
    document
      .getElementById('custom-report-container')
      ?.insertAdjacentHTML(
        'beforebegin',
        keys.map((key) => this.buildChartCardHtml(key)).join('')
      );
  }

  /**
   * @param {string} chartKey - Key known to AnalyticsCharts
   * @returns {string} The card's markup, built only from the chart's definition
   */
  buildChartCardHtml(chartKey) {
    const { title, subtitle, types, added } =
      AnalyticsCharts.getDefinition(chartKey);
    const wide = AnalyticsCharts.isWide(chartKey);
    // An added chart is removed for good; a default one is only hidden
    const [action, actionName] = added
      ? ['data-remove-chart', 'Remove']
      : ['data-hide-chart', 'Hide'];
    // A chart with one type has nothing to choose
    const typeControl =
      types.length > 1
        ? `<div class="chart-type-control">
              <label for="${chartKey}-chart-type">Chart type<span class="visually-hidden"> for ${title}</span></label>
              <select id="${chartKey}-chart-type" class="control-input"></select>
            </div>`
        : '';
    return `
      <div class="chart-container${wide ? ' chart-container-wide' : ''}">
        <div class="chart-header chart-header-controls">
          <div>
            <h4>${title}</h4>
            <p>${subtitle}</p>
          </div>
          <div class="chart-controls">
            ${typeControl}
            ${this.buildArrangeHtml(chartKey, title)}
            <button type="button" class="btn btn-secondary btn-sm" ${action}="${chartKey}">${actionName}<span class="visually-hidden"> ${title} chart</span></button>
          </div>
        </div>
        <div class="chart-wrapper">
          <canvas id="${chartKey}-chart" width="${wide ? 800 : 400}" height="300"></canvas>
        </div>
      </div>
    `;
  }

  /**
   * @param {string} chartKey - Key known to AnalyticsCharts
   * @param {string} title - Chart title, from its definition
   * @returns {string} The "Arrange" button and the controls it reveals
   */
  buildArrangeHtml(chartKey, title) {
    const move = (direction, name) =>
      `<button type="button" class="btn btn-secondary btn-sm" data-move="${direction}">${name}</button>`;
    return `<div class="chart-arrange">
              <button type="button" class="btn btn-secondary btn-sm" data-arrange="${chartKey}" aria-expanded="false" aria-controls="${chartKey}-arrange">Arrange<span class="visually-hidden"> ${title} chart</span></button>
              <div class="chart-arrange-panel" id="${chartKey}-arrange" role="group" aria-label="Arrange ${title} chart" hidden>
                ${move('earlier', 'Move earlier')}
                ${move('later', 'Move later')}
                ${move('top', 'Move to top')}
                <button type="button" class="btn btn-secondary btn-sm" data-width aria-pressed="${AnalyticsCharts.isWide(chartKey)}"><span class="chart-width-mark" aria-hidden="true">✓</span> Full width</button>
              </div>
            </div>`;
  }

  /**
   * Handle every card's "Arrange" controls with listeners on the grid, and close
   * them on Escape or when the pointer or focus goes elsewhere
   */
  setupArrangeControls() {
    const grid = document.getElementById('analytics-charts-grid');
    grid?.addEventListener('click', (event) => this.handleArrangeClick(event));
    grid?.addEventListener('keydown', (event) => {
      const arrange = event.target.closest('.chart-arrange');
      if (event.key !== 'Escape' || !arrange) return;
      this.closeArrangePanels();
      arrange.querySelector('[data-arrange]').focus();
    });
    ['click', 'focusin'].forEach((type) =>
      document.addEventListener(type, (event) => {
        this.closeArrangePanels(event.target.closest('.chart-arrange'));
      })
    );
  }

  /** @param {Event} event - Click somewhere in the charts grid */
  handleArrangeClick(event) {
    const button = event.target.closest('.chart-arrange button');
    if (!button) return;

    const arrange = button.closest('.chart-arrange');
    const toggle = arrange.querySelector('[data-arrange]');
    const key = toggle.dataset.arrange;
    if (button === toggle) this.toggleArrangePanel(key, toggle);
    else if (button.dataset.move) this.moveChart(key, button);
    else this.toggleChartWidth(key, button);
  }

  /**
   * @param {string} chartKey - Chart whose controls to open or close
   * @param {HTMLButtonElement} toggle - Its "Arrange" button
   */
  toggleArrangePanel(chartKey, toggle) {
    const open = toggle.getAttribute('aria-expanded') !== 'true';
    this.closeArrangePanels();
    if (!open) return;

    const panel = document.getElementById(`${chartKey}-arrange`);
    // A full width card looks no different in a grid of one column
    const grid = document.getElementById('analytics-charts-grid');
    const columns = getComputedStyle(grid).gridTemplateColumns.split(' ');
    panel.querySelector('[data-width]').hidden = columns.length < 2;
    this.updateMoveButtons(chartKey);
    panel.hidden = false;
    toggle.setAttribute('aria-expanded', 'true');
  }

  /** @param {Element|null} [keep] - Arrange controls to leave as they are */
  closeArrangePanels(keep = null) {
    document
      .querySelectorAll('[data-arrange][aria-expanded="true"]')
      .forEach((toggle) => {
        if (toggle.closest('.chart-arrange') === keep) return;
        toggle.setAttribute('aria-expanded', 'false');
        document.getElementById(`${toggle.dataset.arrange}-arrange`).hidden = true;
      });
  }

  /** Disable the moves the chart cannot make from where it is */
  updateMoveButtons(chartKey) {
    const shown = this.getVisibleChartKeys();
    const place = shown.indexOf(chartKey);
    const panel = document.getElementById(`${chartKey}-arrange`);
    panel.querySelectorAll('[data-move]').forEach((button) => {
      button.disabled =
        button.dataset.move === 'later'
          ? place === shown.length - 1
          : place === 0;
    });
  }

  /**
   * Move a chart, keep focus on its controls and announce the new place
   * @param {string} chartKey - Key known to AnalyticsCharts
   * @param {HTMLButtonElement} button - The move button used
   */
  moveChart(chartKey, button) {
    const { move } = button.dataset;
    const place = AnalyticsCharts.move(chartKey, move, this.hiddenCharts);
    this.saveChartSettings();
    this.placeChartCards();
    this.addChartClickHandlers();
    this.updateMoveButtons(chartKey);

    // Moving the card took the focus away
    const next = button.disabled
      ? button.parentElement.querySelector('[data-move]:enabled')
      : button;
    next?.focus();
    document.getElementById('chart-arrange-status').textContent =
      `${this.getChartTitle(chartKey)} moved to position ${place + 1} of ${this.getVisibleChartKeys().length}`;
  }

  /**
   * @param {string} chartKey - Key known to AnalyticsCharts
   * @param {HTMLButtonElement} button - Its "Full width" button
   */
  toggleChartWidth(chartKey, button) {
    AnalyticsCharts.setWide(chartKey, !AnalyticsCharts.isWide(chartKey));
    this.saveChartSettings();
    this.showChartWidth(chartKey);
    button.setAttribute('aria-pressed', String(AnalyticsCharts.isWide(chartKey)));
    this.redrawChart(chartKey);
  }

  /** Size a chart's card to match its chosen width */
  showChartWidth(chartKey) {
    const card = this.getChartCard(chartKey);
    const wide = AnalyticsCharts.isWide(chartKey);
    card?.classList.toggle('chart-container-wide', wide);
    card?.querySelector('[data-width]').setAttribute('aria-pressed', String(wide));
  }

  /** Put the cards in the chosen order, ahead of the Custom Report Builder */
  placeChartCards() {
    const end = document.getElementById('custom-report-container');
    AnalyticsCharts.getKeys().forEach((key) => {
      const card = this.getChartCard(key);
      if (card) end?.before(card);
    });
  }

  /**
   * Fill each card's "Chart type" dropdown and redraw on a change
   */
  setupChartTypeControls() {
    AnalyticsCharts.getKeys().forEach((key) => this.setupChartTypeControl(key));
  }

  /** @param {string} key - Chart whose dropdown to fill, if it has one */
  setupChartTypeControl(key) {
    const select = document.getElementById(`${key}-chart-type`);
    if (!select) return;

    this.fillTypeOptions(select, AnalyticsCharts.getDefinition(key).types);
    select.value = this.getChartType(key);
    select.addEventListener('change', () => {
      this.chartTypes[key] = select.value;
      this.saveChartSettings();
      this.redrawChart(key);
    });
  }

  /**
   * @param {HTMLSelectElement} select - Dropdown to fill
   * @param {string[]} types - Type keys, in order
   */
  fillTypeOptions(select, types) {
    select.replaceChildren(
      ...types.map(
        (type) => new Option(AnalyticsCharts.getTypeOption(type), type)
      )
    );
  }

  /**
   * @param {string} chartKey - Key known to AnalyticsCharts
   * @returns {string} The chosen type, or the chart's default
   */
  getChartType(chartKey) {
    return (
      this.chartTypes[chartKey] ||
      AnalyticsCharts.getDefinition(chartKey).defaultType
    );
  }

  /**
   * Draw one chart again, leaving the others and the keyboard focus alone
   * @param {string} chartKey - Key known to AnalyticsCharts
   */
  redrawChart(chartKey) {
    if (!this.filteredData.length || this.hiddenCharts.has(chartKey)) return;

    const card = this.getChartCard(chartKey);
    if (!card) return;

    this.removeChart(chartKey);
    this.generateChart(chartKey);
    this.addChartTable(chartKey);
    this.addChartClickHandlers();
  }

  /**
   * @param {string} chartKey - Key known to AnalyticsCharts
   * @returns {HTMLElement|null} The card the chart is drawn in
   */
  getChartCard(chartKey) {
    const canvas = document.getElementById(`${chartKey}-chart`);
    return canvas?.closest('.chart-container') ?? null;
  }

  /**
   * Take a chart off its card, with its data table and any message
   * @param {string} chartKey - Key known to AnalyticsCharts
   */
  removeChart(chartKey) {
    this.charts[chartKey]?.destroy();
    delete this.charts[chartKey];

    const card = this.getChartCard(chartKey);
    if (!card) return;
    card.querySelector('.chart-data-table')?.remove();
    this.clearEmptyChart(card);
  }

  /** @returns {string[]} Keys of the charts not hidden, in dashboard order */
  getVisibleChartKeys() {
    return AnalyticsCharts.getKeys().filter(
      (key) => !this.hiddenCharts.has(key)
    );
  }

  /**
   * @returns {Array<[string, Chart]>} The charts on screen in dashboard order,
   *   which redrawing one does not change
   */
  getDrawnCharts() {
    return AnalyticsCharts.getKeys()
      .filter((key) => this.charts[key])
      .map((key) => [key, this.charts[key]]);
  }

  /**
   * Handle each card's "Hide" or "Remove" button and the "Show" buttons of the
   * hidden charts with one listener on the grid
   */
  setupChartVisibilityControls() {
    document
      .getElementById('analytics-charts-grid')
      ?.addEventListener('click', (event) => {
        const button = event.target.closest(
          '[data-hide-chart], [data-show-chart], [data-remove-chart]'
        );
        if (!button) return;

        const { hideChart, showChart, removeChart } = button.dataset;
        if (hideChart) this.hideChart(hideChart);
        else if (showChart) this.showChart(showChart);
        else this.removeAddedChart(removeChart);
      });
    document
      .getElementById('reset-charts-btn')
      ?.addEventListener('click', () => this.resetCharts());
    this.updateChartVisibility();
  }

  /**
   * Hide a chart and move focus to the button that brings it back
   * @param {string} chartKey - Key known to AnalyticsCharts
   */
  hideChart(chartKey) {
    this.hiddenCharts.add(chartKey);
    this.saveChartSettings();
    this.removeChart(chartKey);
    this.updateChartVisibility();
    this.addChartClickHandlers();
    document.querySelector(`[data-show-chart="${chartKey}"]`)?.focus();
  }

  /**
   * Bring a hidden chart back and move focus to its type dropdown, or to its
   * Hide button where there is no dropdown
   * @param {string} chartKey - Key known to AnalyticsCharts
   */
  showChart(chartKey) {
    this.hiddenCharts.delete(chartKey);
    this.saveChartSettings();
    this.updateChartVisibility();
    this.redrawChart(chartKey);
    const control =
      document.getElementById(`${chartKey}-chart-type`) ??
      document.querySelector(`[data-hide-chart="${chartKey}"]`);
    control?.focus();
  }

  /** Handle the "Add chart" button and its form */
  setupAddChartControls() {
    const form = document.getElementById('add-chart-form');
    const field = document.getElementById('add-chart-field');
    if (!form || !field) return;

    field.replaceChildren(
      ...AnalyticsCharts.getFields().map(
        ([key, name]) => new Option(name, key)
      )
    );
    field.addEventListener('change', () => this.fillAddChartSplits());
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      this.submitAddChart();
    });
    form.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') this.cancelAddChart();
    });
    document
      .getElementById('add-chart-btn')
      ?.addEventListener('click', () => this.openAddChartForm());
    document
      .getElementById('add-chart-cancel')
      ?.addEventListener('click', () => this.cancelAddChart());
    this.updateAddChartButton();
  }

  /** Show the form with its first choices and move focus into it */
  openAddChartForm() {
    const form = document.getElementById('add-chart-form');
    form.reset();
    this.fillAddChartSplits();
    form.hidden = false;
    this.updateAddChartButton();
    document.getElementById('add-chart-field').focus();
  }

  /**
   * Offer the fields the chosen one can be split by, keeping the choice where it
   * still applies, and the types
   */
  fillAddChartSplits() {
    const field = document.getElementById('add-chart-field').value;
    const select = document.getElementById('add-chart-split');
    const previous = select.value;
    const fields = AnalyticsCharts.getSplitFields(field);

    select.replaceChildren(
      ...fields.map(([key, name]) => new Option(name, key))
    );
    if (fields.some(([key]) => key === previous)) select.value = previous;
    this.fillTypeOptions(
      document.getElementById('add-chart-type'),
      AnalyticsCharts.getAddedTypes(field, select.value)
    );
  }

  /** Hide the form, leaving focus where it is */
  closeAddChartForm() {
    const form = document.getElementById('add-chart-form');
    if (form) form.hidden = true;
    this.updateAddChartButton();
  }

  /** Close the form and return focus to the button that opened it */
  cancelAddChart() {
    this.closeAddChartForm();
    document.getElementById('add-chart-btn')?.focus();
  }

  /** Add the chart chosen in the form, unless it is there already */
  submitAddChart() {
    const field = document.getElementById('add-chart-field').value;
    const split = document.getElementById('add-chart-split').value;
    const key = AnalyticsCharts.addChart(field, split);
    if (!key) {
      this.app.showUserFeedback('That chart has already been added', 'warning');
      return;
    }

    this.chartTypes[key] = document.getElementById('add-chart-type').value;
    this.saveChartSettings();
    this.insertChartCards([key]);
    this.setupChartTypeControl(key);
    this.closeAddChartForm();
    this.redrawChart(key);

    const select = document.getElementById(`${key}-chart-type`);
    select?.focus();
    // The cards are off screen while the filters match nothing
    if (document.activeElement !== select) {
      document.getElementById('add-chart-btn')?.focus();
    }
  }

  /**
   * Remove an added chart and move focus to "Add chart"
   * @param {string} chartKey - Key of an added chart
   */
  removeAddedChart(chartKey) {
    this.dropAddedChart(chartKey);
    this.saveChartSettings();
    this.addChartClickHandlers();
    this.updateAddChartButton();
    document.getElementById('add-chart-btn')?.focus();
  }

  /** Take an added chart and its card away, without saving */
  dropAddedChart(chartKey) {
    this.removeChart(chartKey);
    this.getChartCard(chartKey)?.remove();
    AnalyticsCharts.removeChart(chartKey);
    delete this.chartTypes[chartKey];
  }

  /** Disable "Add chart" at the limit, saying why, and report the form's state */
  updateAddChartButton() {
    const button = document.getElementById('add-chart-btn');
    if (!button) return;

    const full = AnalyticsCharts.added.size >= AnalyticsCharts.MAX_ADDED;
    const form = document.getElementById('add-chart-form');
    button.disabled = full;
    // Removed when not needed: a description is read even if its text is hidden
    if (full) button.setAttribute('aria-describedby', 'add-chart-limit');
    else button.removeAttribute('aria-describedby');
    button.setAttribute('aria-expanded', String(!form.hidden));
    document.getElementById('add-chart-limit').hidden = !full;
  }

  /** Remember the types, layout and hidden and added charts for the next visit */
  saveChartSettings() {
    ChartSettings.save(this.chartTypes, this.hiddenCharts);
  }

  /**
   * Remove the added charts, put the others back to their default types, order
   * and widths, and show them all
   */
  resetCharts() {
    [...AnalyticsCharts.added.keys()].forEach((key) =>
      this.dropAddedChart(key)
    );
    this.closeAddChartForm();
    this.chartTypes = {};
    this.hiddenCharts.clear();
    AnalyticsCharts.resetLayout();
    this.saveChartSettings();
    this.placeChartCards();
    AnalyticsCharts.getKeys().forEach((key) => this.showChartWidth(key));

    AnalyticsCharts.getKeys().forEach((key) => {
      const select = document.getElementById(`${key}-chart-type`);
      if (select) select.value = this.getChartType(key);
    });
    this.updateChartVisibility();
    if (this.filteredData.length) this.generateAllCharts();
  }

  /**
   * Show or hide the cards to match, and list the hidden charts
   */
  updateChartVisibility() {
    const keys = AnalyticsCharts.getKeys();
    keys.forEach((key) => {
      const card = this.getChartCard(key);
      if (card) card.hidden = this.hiddenCharts.has(key);
    });

    const row = document.getElementById('hidden-charts');
    if (!row) return;
    const hidden = keys.filter((key) => this.hiddenCharts.has(key));
    row.hidden = hidden.length === 0;
    document.getElementById('all-charts-hidden').hidden =
      hidden.length < keys.length;
    document
      .getElementById('hidden-charts-list')
      .replaceChildren(...hidden.map((key) => this.createShowButton(key)));
  }

  /**
   * @param {string} chartKey - Key known to AnalyticsCharts
   * @returns {HTMLButtonElement} Button that brings the chart back
   */
  createShowButton(chartKey) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn btn-secondary btn-sm';
    button.dataset.showChart = chartKey;

    const { title } = AnalyticsCharts.getDefinition(chartKey);
    const suffix = document.createElement('span');
    suffix.className = 'visually-hidden';
    suffix.textContent = ' chart';
    button.append(`Show ${title}`, suffix);
    return button;
  }

  /**
   * Draw one chart, or say in its card why there is nothing to draw
   * @param {string} chartKey - Key known to AnalyticsCharts
   */
  generateChart(chartKey) {
    const canvas = document.getElementById(`${chartKey}-chart`);
    if (!canvas) return;

    const config = AnalyticsCharts.buildConfig(
      chartKey,
      this.filteredData,
      this.getChartType(chartKey)
    );
    if (!config) {
      const { emptyMessage } = AnalyticsCharts.getDefinition(chartKey);
      // An added chart's message depends on which of its fields is empty
      this.showEmptyChart(
        canvas,
        typeof emptyMessage === 'function'
          ? emptyMessage(this.filteredData)
          : emptyMessage
      );
      return;
    }

    this.charts[chartKey] = new Chart(canvas.getContext('2d'), config);
  }

  /**
   * Say why one chart has nothing to draw. The canvas is only hidden, so the
   * chart can be drawn again when the data changes.
   * @param {HTMLCanvasElement} canvas - Canvas element
   * @param {string} message - Why there is no chart
   */
  showEmptyChart(canvas, message) {
    const wrapper = canvas.closest('.chart-wrapper');
    if (!wrapper) return;

    const note = document.createElement('p');
    note.className = 'chart-empty';
    note.textContent = message;
    canvas.style.display = 'none';
    wrapper.appendChild(note);
  }

  /**
   * Show/hide analytics interface
   */
  showAnalyticsInterface() {
    const noMessage = document.getElementById('no-analytics-message');
    const chartsGrid = document.getElementById('analytics-charts-grid');

    this.removeErrorState();
    this.toggleNoMatches(false);
    if (noMessage) noMessage.style.display = 'none';
    if (chartsGrid) chartsGrid.style.display = 'grid';
  }

  showNoDataMessage() {
    const noMessage = document.getElementById('no-analytics-message');
    const chartsGrid = document.getElementById('analytics-charts-grid');

    this.removeErrorState();
    this.toggleNoMatches(false);
    if (noMessage) noMessage.style.display = 'block';
    if (chartsGrid) chartsGrid.style.display = 'none';
  }

  /**
   * Replace the charts with "No matches" when the filters exclude every topic
   */
  showNoMatchesMessage() {
    const noMessage = document.getElementById('no-analytics-message');
    const chartsGrid = document.getElementById('analytics-charts-grid');

    this.removeErrorState();
    this.toggleNoMatches(true);
    if (noMessage) noMessage.style.display = 'none';
    if (chartsGrid) chartsGrid.style.display = 'none';
  }

  /**
   * Show or hide the "No matches" message
   * @param {boolean} show - True to show it
   */
  toggleNoMatches(show) {
    const message = document.getElementById('no-analytics-matches');
    if (message) message.hidden = !show;
  }

  /**
   * Show an error in place of the charts. The grid is only hidden, so the
   * next successful update can use it again.
   * @param {string} message - Error message
   */
  showErrorState(message) {
    this.toggleNoMatches(false);
    const chartsGrid = document.getElementById('analytics-charts-grid');
    if (!chartsGrid) return;

    this.destroyExistingCharts();
    this.removeErrorState();
    chartsGrid.style.display = 'none';
    chartsGrid.insertAdjacentHTML(
      'beforebegin',
      `
        <div class="chart-error" id="analytics-error" role="alert">
          <div class="chart-error-icon" aria-hidden="true">❌</div>
          <div class="chart-error-text">Analytics Error</div>
          <div class="chart-error-details">${HtmlUtils.escape(message)}</div>
        </div>
      `
    );
  }

  /**
   * Remove the message added by showErrorState
   */
  removeErrorState() {
    document.getElementById('analytics-error')?.remove();
  }

  /**
   * Export each chart on screen as its own PNG file
   */
  exportChartsIndividually() {
    const charts = this.getDrawnCharts();
    if (charts.length === 0) {
      this.app.showUserFeedback('No charts available to export', 'warning');
      return;
    }

    const timestamp = DateUtils.getDateStamp();

    charts.forEach(([chartKey, chart], index) => {
      if (chart && chart.canvas) {
        setTimeout(() => {
          try {
            const link = document.createElement('a');
            link.download = `${chartKey}-chart-${timestamp}.png`;
            link.href = this.renderChartCardPNG(chart);
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
          } catch (error) {
            console.warn(`Failed to export ${chartKey} chart:`, error);
          }
        }, index * 500); // Stagger downloads
      }
    });

    this.app.showUserFeedback(`Downloading ${charts.length} chart images individually...`, 'info');
  }

  /**
   * Render a chart's on-screen card (title, subtitle and chart) as a PNG.
   * Positions, colors and fonts are read from the page so the image matches it.
   * @param {Chart} chart - Chart shown inside a .chart-container card
   * @returns {string} PNG data URL
   */
  renderChartCardPNG(chart) {
    const card = chart.canvas.closest('.chart-container');
    // The controls are not part of the picture, nor is the room they take
    card.classList.add('exporting');
    try {
      return this.drawChartCard(chart, card);
    } finally {
      card.classList.remove('exporting');
    }
  }

  /**
   * @param {Chart} chart - Chart to copy
   * @param {HTMLElement} card - Its card
   * @returns {string} PNG data URL
   */
  drawChartCard(chart, card) {
    const scale = 2; // keeps text sharp when the image is enlarged
    const origin = card.getBoundingClientRect();

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(origin.width * scale);
    canvas.height = Math.round(origin.height * scale);
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);

    this.drawCardFrame(ctx, card, origin);
    card
      .querySelectorAll('.chart-header h4, .chart-header p')
      .forEach((element) => this.drawCardText(ctx, element, origin));
    this.drawCardChart(ctx, chart, origin, scale);

    return canvas.toDataURL('image/png');
  }

  /**
   * Draw the card background, header band and borders
   * @param {CanvasRenderingContext2D} ctx - Export canvas context
   * @param {HTMLElement} card - Chart card element
   * @param {DOMRect} origin - Card bounds on screen
   */
  drawCardFrame(ctx, card, origin) {
    const cardStyle = getComputedStyle(card);
    const header = card.querySelector('.chart-header');
    const headerStyle = getComputedStyle(header);
    const headerHeight = header.getBoundingClientRect().height;

    ctx.fillStyle = cardStyle.backgroundColor;
    ctx.fillRect(0, 0, origin.width, origin.height);
    ctx.fillStyle = headerStyle.backgroundColor;
    ctx.fillRect(0, 0, origin.width, headerHeight);

    ctx.fillStyle = headerStyle.borderBottomColor;
    ctx.fillRect(0, headerHeight, origin.width, 1);
    ctx.strokeStyle = cardStyle.borderTopColor;
    ctx.strokeRect(0.5, 0.5, origin.width - 1, origin.height - 1);
  }

  /**
   * Draw one line of card text where it appears on screen
   * @param {CanvasRenderingContext2D} ctx - Export canvas context
   * @param {HTMLElement} element - Title or subtitle element
   * @param {DOMRect} origin - Card bounds on screen
   */
  drawCardText(ctx, element, origin) {
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();

    ctx.fillStyle = style.color;
    ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    ctx.textBaseline = 'middle';
    ctx.fillText(
      element.textContent.trim(),
      rect.left - origin.left,
      rect.top - origin.top + rect.height / 2,
      rect.width
    );
  }

  /**
   * Redraw the chart at export resolution, copy it, then restore it
   * @param {CanvasRenderingContext2D} ctx - Export canvas context
   * @param {Chart} chart - Chart to copy
   * @param {DOMRect} origin - Card bounds on screen
   * @param {number} scale - Export pixels per screen pixel
   */
  drawCardChart(ctx, chart, origin, scale) {
    const rect = chart.canvas.getBoundingClientRect();

    this.withPixelRatio(chart, scale, () => {
      ctx.drawImage(
        chart.canvas,
        rect.left - origin.left,
        rect.top - origin.top,
        rect.width,
        rect.height
      );
    });
  }

  /**
   * Export all charts as a single PDF document
   */
  async exportChartsToPDF() {
    if (this.exportingChartsPDF) {
      return;
    }

    try {
      const charts = this.getDrawnCharts();
      if (charts.length === 0) {
        this.app.showUserFeedback('No charts available to export', 'warning');
        return;
      }

      // Check if jsPDF is available
      if (
        typeof window.jspdf === 'undefined' ||
        typeof window.jspdf.jsPDF !== 'function'
      ) {
        this.app.showUserFeedback(
          'PDF functionality requires jsPDF library. Please refresh the page and try again.'
        , 'error');
        return;
      }

      // Building the PDF blocks the page for a few seconds, so say so first and
      // let the message paint
      this.exportingChartsPDF = true;
      this.app.showUserFeedback('Generating charts PDF...', 'info');
      await new Promise((resolve) => setTimeout(resolve, 50));

      const pdf = new window.jspdf.jsPDF('portrait', 'mm', 'a4');
      const layout = {
        pageWidth: pdf.internal.pageSize.getWidth(),
        pageHeight: pdf.internal.pageSize.getHeight(),
        margin: 20,
      };

      let currentY = this.addChartsPDFTitle(pdf, layout, layout.margin);
      currentY = this.addChartsPDFSummary(pdf, layout, currentY);

      // Process each chart
      for (const [chartKey, chart] of charts) {
        if (chart && chart.canvas) {
          currentY = this.addChartToPDF(pdf, chartKey, chart, layout, currentY);
        }
      }

      this.addChartsPDFFooters(pdf, layout);

      // Generate filename and download
      const chartsFileTimestamp = DateUtils.getDateStamp();
      const filename = `BCF_Analytics_Charts_${chartsFileTimestamp}.pdf`;
      pdf.save(filename);

      this.app.showUserFeedback(`Charts PDF exported successfully!\nFilename: ${filename}`, 'success');
    } catch (error) {
      console.error('❌ Error exporting charts PDF:', error);
      this.app.showUserFeedback('Error exporting charts PDF: ' + error.message, 'error');
    } finally {
      this.exportingChartsPDF = false;
    }
  }

  /**
   * Add the title and generation date at the top of the charts PDF
   * @param {jsPDF} pdf - PDF document
   * @param {{pageWidth: number, pageHeight: number, margin: number}} layout - Page layout in mm
   * @param {number} startY - Y position to start at
   * @returns {number} - Y position below the title block
   */
  addChartsPDFTitle(pdf, layout, startY) {
    let currentY = startY;

    pdf.setFontSize(20);
    pdf.setFont('helvetica', 'bold');
    pdf.text('BCF Analytics Charts Report', layout.pageWidth / 2, currentY, {
      align: 'center',
    });
    currentY += 15;

    pdf.setFontSize(12);
    pdf.setFont('helvetica', 'normal');
    const chartsTimestamp = new Date().toLocaleDateString();
    pdf.text(`Generated: ${chartsTimestamp}`, layout.pageWidth / 2, currentY, {
      align: 'center',
    });

    return currentY + 20;
  }

  /**
   * Add the summary statistics block to the charts PDF
   * @param {jsPDF} pdf - PDF document
   * @param {{pageWidth: number, pageHeight: number, margin: number}} layout - Page layout in mm
   * @param {number} startY - Y position to start at
   * @returns {number} - Y position below the summary block
   */
  addChartsPDFSummary(pdf, layout, startY) {
    let currentY = startY;
    const stats = this.calculateStatistics();

    pdf.setFontSize(14);
    pdf.setFont('helvetica', 'bold');
    pdf.text('Summary Statistics', layout.margin, currentY);
    currentY += 10;

    pdf.setFontSize(11);
    pdf.setFont('helvetica', 'normal');
    const summaryLines = [
      `Matching Topics: ${stats.totalTopics}`,
      `Total Comments: ${stats.totalComments}`,
      `Total Projects: ${stats.totalProjects}`,
      `Average Comments per Topic: ${stats.avgComments}`,
      `Filters: ${this.getAppliedFiltersDescription()}`,
    ];

    const maxWidth = layout.pageWidth - 2 * layout.margin;
    summaryLines.forEach((summary) => {
      this.wrapTextForPDF(pdf, summary, maxWidth).forEach((line) => {
        pdf.text(line, layout.margin, currentY);
        currentY += 7;
      });
    });

    return currentY + 10;
  }

  /**
   * Add one chart (title and image) to the charts PDF, starting a new page when
   * there is not enough room. On failure a short note is written in its place.
   * @param {jsPDF} pdf - PDF document
   * @param {string} chartKey - Chart key (status, priority, etc.)
   * @param {Chart} chart - Chart.js instance with a canvas
   * @param {{pageWidth: number, pageHeight: number, margin: number}} layout - Page layout in mm
   * @param {number} startY - Y position to start at
   * @returns {number} - Y position below the chart
   */
  addChartToPDF(pdf, chartKey, chart, layout, startY) {
    const { pageWidth, pageHeight, margin } = layout;
    let currentY = startY;

    try {
      // Check if we need a new page
      if (currentY > pageHeight - 120) {
        pdf.addPage();
        currentY = margin;
      }

      // Chart title
      pdf.setFontSize(14);
      pdf.setFont('helvetica', 'bold');
      const chartTitle = this.getChartTitle(chartKey);
      pdf.text(chartTitle, margin, currentY);
      currentY += 10;

      // Get chart image
      const size = AnalyticsCharts.getDefinition(chartKey).wide
        ? PDF_WIDE_CHART_SIZE
        : PDF_CHART_SIZE;
      const imageData = this.getLightChartImage(chart, size);

      const { width: imgWidth, height: imgHeight } =
        this.calculateChartPDFSize(size, pageWidth - 2 * margin, 100);

      // Center the image
      const imgX = (pageWidth - imgWidth) / 2;

      // Add image to PDF
      pdf.addImage(imageData, 'JPEG', imgX, currentY, imgWidth, imgHeight);
      currentY += imgHeight + 15;
    } catch (error) {
      console.warn(`Failed to add ${chartKey} chart to PDF:`, error);
      // Add error note
      pdf.setFontSize(10);
      pdf.setFont('helvetica', 'italic');
      pdf.text(`[${chartKey} chart could not be exported]`, margin, currentY);
      currentY += 10;
    }

    return currentY;
  }

  /**
   * Calculate a chart image size that fits the bounds while keeping its aspect ratio
   * @param {{width: number, height: number}} canvas - Size the image was drawn at
   * @param {number} maxWidth - Maximum width in mm
   * @param {number} maxHeight - Maximum height in mm
   * @returns {{width: number, height: number}} - Size in mm
   */
  calculateChartPDFSize(canvas, maxWidth, maxHeight) {
    const aspectRatio = canvas.width / canvas.height;

    let width = maxWidth;
    let height = width / aspectRatio;

    if (height > maxHeight) {
      height = maxHeight;
      width = height * aspectRatio;
    }

    return { width, height };
  }

  /**
   * Add the "Generated by" footer to every page of the charts PDF
   * @param {jsPDF} pdf - PDF document
   * @param {{pageWidth: number, pageHeight: number, margin: number}} layout - Page layout in mm
   */
  addChartsPDFFooters(pdf, layout) {
    const pageCount = pdf.internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      pdf.setPage(i);
      pdf.setFontSize(8);
      pdf.setFont('helvetica', 'italic');
      pdf.text(
        'Generated by BCFSleuth Analytics Dashboard',
        layout.pageWidth / 2,
        layout.pageHeight - 10,
        { align: 'center' }
      );
    }
  }

  /**
   * Get user-friendly chart title
   * @param {string} chartKey - Chart key (status, priority, etc.)
   * @returns {string} - Formatted title
   */
  getChartTitle(chartKey) {
    return (
      AnalyticsCharts.getDefinition(chartKey)?.title ||
      chartKey.charAt(0).toUpperCase() + chartKey.slice(1)
    );
  }

  /**
   * Show custom report builder
   */
  showCustomReportBuilder() {

    const container = document.getElementById('custom-report-container');
    if (container) {
      container.style.display = 'block';
      this.populateReportFields();
      this.clearCustomReport(); // The checkboxes start unticked again

      // Scroll to the builder
      container.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  /**
   * Hide custom report builder
   */
  hideCustomReportBuilder() {
    const container = document.getElementById('custom-report-container');
    if (container) {
      container.style.display = 'none';
    }
  }

  /**
   * Populate report builder with available fields
   */
  populateReportFields() {
    const grid = document.getElementById('report-field-grid');
    if (!grid) return;

    const availableFields = [
      { id: 'status', label: 'Status' },
      { id: 'priority', label: 'Priority' },
      { id: 'type', label: 'Type' },
      { id: 'stage', label: 'Stage' },
      { id: 'author', label: 'Author' },
      { id: 'assignedTo', label: 'Assigned To' },
      { id: 'projectName', label: 'Project' },
      { id: 'commentsCount', label: 'Comments Count' },
      { id: 'viewpointsCount', label: 'Viewpoints Count' },
      { id: 'isOverdue', label: 'Overdue Status' },
      { id: 'ageInDays', label: 'Age (Days)' },
    ];

    // Create field selection controls
    const controlsHTML = `
      <div class="report-field-controls">
        <button type="button" id="report-select-all" class="btn btn-secondary btn-sm">Select All</button>
        <button type="button" id="report-clear-all" class="btn btn-secondary btn-sm">Clear All</button>
      </div>
    `;

    const fieldsHTML = availableFields
      .map(
        (field) => `
      <div class="report-field-item">
        <input type="checkbox" id="report-field-${field.id}" value="${field.id}">
        <label for="report-field-${field.id}">${field.label}</label>
      </div>
    `
      )
      .join('');

    grid.innerHTML = controlsHTML + fieldsHTML;

    // Add event listeners for the control buttons
    this.setupReportFieldControls();
  }

  /**
   * Setup event listeners for report field selection controls
   */
  setupReportFieldControls() {
    const selectAllBtn = document.getElementById('report-select-all');
    const clearAllBtn = document.getElementById('report-clear-all');

    if (selectAllBtn) {
      selectAllBtn.addEventListener('click', () =>
        this.setAllReportFields(true)
      );
    }

    if (clearAllBtn) {
      clearAllBtn.addEventListener('click', () =>
        this.setAllReportFields(false)
      );
    }
  }

  /**
   * Tick or untick every report field. Setting `checked` from code fires no
   * change event, so stale results are cleared here.
   * @param {boolean} checked - True to tick every field
   */
  setAllReportFields(checked) {
    document
      .querySelectorAll('#report-field-grid input[type="checkbox"]')
      .forEach((checkbox) => {
        if (checkbox.checked !== checked) this.clearCustomReport();
        checkbox.checked = checked;
      });
  }

  /**
   * Remove the custom report results once they no longer match the filters or
   * ticked fields, so export asks for a new report
   */
  clearCustomReport() {
    const results = document.getElementById('custom-report-results');
    if (results) results.innerHTML = '';
  }

  /**
   * Generate custom report based on selected fields
   */
  generateCustomReport() {

    // Get selected fields
    const selectedFields = [];
    document
      .querySelectorAll('#report-field-grid input:checked')
      .forEach((checkbox) => {
        selectedFields.push(checkbox.value);
      });

    if (selectedFields.length === 0) {
      this.app.showUserFeedback('Please select at least one field for analysis', 'warning');
      return;
    }

    // Generate custom analysis
    const analysisResults = this.performCustomAnalysis(selectedFields);
    this.displayCustomReportResults(analysisResults);
  }

  /**
   * Perform custom analysis on selected fields
   * @param {Array} fields - Selected field names
   * @returns {Object} - Analysis results
   */
  performCustomAnalysis(fields) {
    const results = {
      totalItems: this.filteredData.length,
      fieldAnalysis: {},
      crossFieldAnalysis: [],
    };

    // Analyze each selected field
    fields.forEach((field) => {
      const fieldData = this.analyzeField(field);
      results.fieldAnalysis[field] = fieldData;
    });

    // Perform cross-field analysis if multiple fields selected
    if (fields.length > 1) {
      results.crossFieldAnalysis = this.performCrossFieldAnalysis(
        fields.slice(0, 2)
      ); // Limit to 2 fields for now
    }

    return results;
  }

  /**
   * The name a categorical value is counted under
   * @param {string} fieldName - Topic field
   * @param {*} value - The topic's value, possibly blank
   * @returns {string}
   */
  getCategoryLabel(fieldName, value) {
    if (value) return String(value);
    return fieldName === 'priority' ? PriorityUtils.NOT_SET : 'Unknown';
  }

  /**
   * Analyze a single field
   * @param {string} fieldName - Field to analyze
   * @returns {Object} - Field analysis results
   */
  analyzeField(fieldName) {
    const values = {};
    const numericValues = [];

    this.filteredData.forEach((topic) => {
      const value = topic[fieldName];

      if (
        fieldName === 'commentsCount' ||
        fieldName === 'viewpointsCount' ||
        fieldName === 'ageInDays'
      ) {
        // Numeric field
        if (typeof value === 'number') {
          numericValues.push(value);
        }
      } else if (fieldName === 'isOverdue') {
        // Boolean field
        const boolValue = value ? 'Yes' : 'No';
        values[boolValue] = (values[boolValue] || 0) + 1;
      } else {
        // Categorical field
        const strValue = this.getCategoryLabel(fieldName, value);
        values[strValue] = (values[strValue] || 0) + 1;
      }
    });

    if (numericValues.length > 0) {
      // Numeric analysis
      numericValues.sort((a, b) => a - b);
      return {
        type: 'numeric',
        min: Math.min(...numericValues),
        max: Math.max(...numericValues),
        average: (
          numericValues.reduce((a, b) => a + b, 0) / numericValues.length
        ).toFixed(2),
        median: numericValues[Math.floor(numericValues.length / 2)],
        distribution: this.createNumericDistribution(numericValues),
      };
    } else {
      // Categorical analysis
      const sortedValues = Object.entries(values).sort(([, a], [, b]) => b - a);
      return {
        type: 'categorical',
        uniqueValues: Object.keys(values).length,
        distribution: sortedValues,
        topValue: sortedValues[0] || ['None', 0],
      };
    }
  }

  /**
   * Create numeric distribution for visualization
   * @param {Array} values - Numeric values
   * @returns {Object} - Distribution data
   */
  createNumericDistribution(values) {
    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = max - min;
    const bucketCount = Math.min(10, Math.max(3, Math.ceil(range / 5)));
    const bucketSize = range / bucketCount;

    const buckets = {};
    for (let i = 0; i < bucketCount; i++) {
      const bucketMin = min + i * bucketSize;
      const bucketMax = min + (i + 1) * bucketSize;
      const bucketLabel = `${bucketMin.toFixed(0)}-${bucketMax.toFixed(0)}`;
      buckets[bucketLabel] = 0;
    }

    values.forEach((value) => {
      const bucketIndex = Math.min(
        bucketCount - 1,
        Math.floor((value - min) / bucketSize)
      );
      const bucketMin = min + bucketIndex * bucketSize;
      const bucketMax = min + (bucketIndex + 1) * bucketSize;
      const bucketLabel = `${bucketMin.toFixed(0)}-${bucketMax.toFixed(0)}`;
      buckets[bucketLabel]++;
    });

    return Object.entries(buckets);
  }

  /**
   * Perform cross-field analysis
   * @param {Array} fields - Two fields to analyze together
   * @returns {Array} - Cross-analysis results
   */
  performCrossFieldAnalysis(fields) {
    if (fields.length !== 2) return [];

    const [field1, field2] = fields;
    const crossData = {};

    this.filteredData.forEach((topic) => {
      const value1 = this.getCategoryLabel(field1, topic[field1]);
      const value2 = this.getCategoryLabel(field2, topic[field2]);
      const key = `${value1} × ${value2}`;

      crossData[key] = (crossData[key] || 0) + 1;
    });

    return Object.entries(crossData)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10); // Top 10 combinations
  }

  /**
   * Display custom report results
   * @param {Object} results - Analysis results
   */
  displayCustomReportResults(results) {
    const container = document.getElementById('custom-report-results');
    if (!container) return;

    let html = `
      <h5>Custom Analysis Results</h5>
      <p><strong>Total Topics Analyzed:</strong> ${results.totalItems}</p>
    `;

    Object.entries(results.fieldAnalysis).forEach(([fieldName, analysis]) => {
      html += this.buildFieldAnalysisHtml(fieldName, analysis);
    });

    if (results.crossFieldAnalysis.length > 0) {
      html += this.buildCrossAnalysisHtml(results.crossFieldAnalysis);
    }

    container.innerHTML = html;
    this.enableReportExportControls();
  }

  /**
   * Markup for one analyzed field
   * @param {string} fieldName - Internal field name
   * @param {Object} analysis - Result of analyzeField
   * @returns {string} HTML with BCF-derived text escaped
   */
  buildFieldAnalysisHtml(fieldName, analysis) {
    const body =
      analysis.type === 'numeric'
        ? this.buildNumericAnalysisHtml(analysis)
        : this.buildCategoricalAnalysisHtml(analysis);

    return `<div class="field-analysis-section"><h5>${HtmlUtils.escape(
      this.getFieldLabel(fieldName)
    )} Analysis</h5>${body}</div>`;
  }

  /**
   * Range, average, median and distribution of a numeric field
   * @param {Object} analysis - Numeric analysis
   * @returns {string} HTML
   */
  buildNumericAnalysisHtml(analysis) {
    return `
          <div class="numeric-analysis">
            <p><strong>Range:</strong> ${analysis.min} - ${analysis.max}</p>
            <p><strong>Average:</strong> ${analysis.average}</p>
            <p><strong>Median:</strong> ${analysis.median}</p>
            <div class="distribution">
              <strong>Distribution:</strong>
              <ul>
                ${analysis.distribution
                  .map(([range, count]) => `<li>${HtmlUtils.escape(range)}: ${count} topics</li>`)
                  .join('')}
              </ul>
            </div>
          </div>
        `;
  }

  /**
   * Unique count, most common value and top five values of a text field
   * @param {Object} analysis - Categorical analysis
   * @returns {string} HTML
   */
  buildCategoricalAnalysisHtml(analysis) {
    return `
          <div class="categorical-analysis">
            <p><strong>Unique Values:</strong> ${analysis.uniqueValues}</p>
            <p><strong>Most Common:</strong> ${HtmlUtils.escape(analysis.topValue[0])} (${
          analysis.topValue[1]
        } topics)</p>
            <div class="distribution">
              <strong>Distribution:</strong>
              <ul>
                ${analysis.distribution
                  .slice(0, 5)
                  .map(([value, count]) => `<li>${HtmlUtils.escape(value)}: ${count} topics</li>`)
                  .join('')}
              </ul>
            </div>
          </div>
        `;
  }

  /**
   * Top value combinations of the first two selected fields
   * @param {Array} combinations - [label, count] pairs
   * @returns {string} HTML
   */
  buildCrossAnalysisHtml(combinations) {
    return `
        <div class="cross-analysis-section">
          <h5>Cross-Field Analysis</h5>
          <p><strong>Top Combinations:</strong></p>
          <ul>
            ${combinations
              .map(
                ([combination, count]) =>
                  `<li>${HtmlUtils.escape(combination)}: ${count} topics</li>`
              )
              .join('')}
          </ul>
        </div>
      `;
  }

  /**
   * Enable the export button and format list once there are results
   */
  enableReportExportControls() {
    ['export-custom-report-btn', 'report-export-format'].forEach((id) => {
      const control = document.getElementById(id);
      if (control) control.disabled = false;
    });
  }

  /**
   * Get user-friendly field label
   * @param {string} fieldName - Internal field name
   * @returns {string} - User-friendly label
   */
  getFieldLabel(fieldName) {
    const labels = {
      status: 'Status',
      priority: 'Priority',
      type: 'Type',
      stage: 'Stage',
      author: 'Author',
      assignedTo: 'Assigned To',
      projectName: 'Project',
      commentsCount: 'Comments Count',
      viewpointsCount: 'Viewpoints Count',
      isOverdue: 'Overdue Status',
      ageInDays: 'Age (Days)',
    };

    return labels[fieldName] || fieldName;
  }

  // Utility date methods
  parseDate(dateString) {
    if (!dateString) return null;
    try {
      return new Date(dateString);
    } catch {
      return null;
    }
  }

  isOverdue(dueDateString) {
    return DateUtils.isOverdue(dueDateString);
  }

  getAgeInDays(creationDateString) {
    if (!creationDateString) return 0;
    try {
      const creationDate = new Date(creationDateString);
      const today = new Date();
      const diffTime = Math.abs(today - creationDate);
      return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    } catch {
      return 0;
    }
  }

  /**
   * Export custom analytics report in selected format
   * Supports text, PDF, and Word document formats
   */
  exportCustomReport() {

    // Check if we have report content to export
    const reportContent = document.getElementById('custom-report-results');
    if (!reportContent || !reportContent.innerHTML.trim()) {
      this.app.showUserFeedback('No report to export. Please generate a report first.', 'warning');
      return;
    }

    // Get selected export format
    const formatSelect = document.getElementById('report-export-format');
    const exportFormat = formatSelect ? formatSelect.value : 'text';


    try {
      // Route to appropriate export method based on format
      switch (exportFormat) {
        case 'pdf':
          this.exportCustomReportAsPDF();
          break;
        case 'word':
          this.exportCustomReportAsWord();
          break;
        case 'text':
        default:
          this.exportCustomReportAsText();
          break;
      }
    } catch (error) {
      console.error('❌ Error exporting custom report:', error);
      this.app.showUserFeedback('Error exporting report: ' + error.message, 'error');
    }
  }

  /**
   * Export custom report as text file (original functionality)
   */
  exportCustomReportAsText() {

    const reportContent = document.getElementById('custom-report-results');

    // Get the selected fields to include in metadata
    const selectedFields = [];
    document
      .querySelectorAll('#report-field-grid input:checked')
      .forEach((checkbox) => {
        const label =
          checkbox.nextElementSibling?.textContent || checkbox.value;
        selectedFields.push(label);
      });

    // Generate report metadata
    const timestamp = DateUtils.getDateStamp();
    const timeGenerated = new Date().toLocaleString();
    const reportTitle = `BCF Custom Analytics Report - ${timestamp}`;

    // Get project information for context
    const projectNames = [
      ...new Set(this.filteredData.map((topic) => topic.projectName)),
    ];
    const projectInfo =
      projectNames.length === 1
        ? projectNames[0]
        : `${projectNames.length} Projects`;

    // Extract the text content from the results
    const resultsText = this.extractReportTextContent(reportContent);

    // Build the complete formatted report
    const exportContent = [
      reportTitle,
      '='.repeat(reportTitle.length),
      '',
      `Generated: ${timeGenerated}`,
      `Project(s): ${projectInfo}`,
      `Total Topics Analyzed: ${this.filteredData.length}`,
      `Analysis Fields: ${selectedFields.join(', ')}`,
      '',
      '--- ANALYSIS RESULTS ---',
      '',
      resultsText,
      '',
      '--- END REPORT ---',
      '',
      'Generated by BCFSleuth Analytics Dashboard',
    ];

    // Create the file content and download
    const fileContent = exportContent.join('\n');
    const projectPrefix =
      projectNames.length === 1
        ? this.sanitizeFilename(projectNames[0])
        : 'Multi_Project';
    const filename = `${projectPrefix}_Custom_Analytics_${timestamp}.txt`;

    this.downloadTextFile(fileContent, filename);

    this.app.showUserFeedback(`Text report exported successfully!\nFilename: ${filename}`, 'success');
  }

  /**
   * Export custom report as PDF document
   * Creates a professional PDF with formatted sections and styling
   */
  async exportCustomReportAsPDF() {

    // Check if jsPDF constructor is available
    if (
      typeof window.jspdf === 'undefined' ||
      typeof window.jspdf.jsPDF !== 'function'
    ) {
      console.error('jsPDF library not found');
      this.app.debugLog(
        'Available PDF-related properties:',
        Object.keys(window).filter((key) => key.toLowerCase().includes('pdf'))
      );

      // Wait a moment and try again (in case of loading timing)
      setTimeout(() => {
        if (typeof window.jsPDF !== 'undefined') {
          this.exportCustomReportAsPDF(); // Retry
        } else {
          this.app.showUserFeedback(
            'PDF functionality requires jsPDF library. Please refresh the page and try again.'
          , 'error');
        }
      }, 1000);
      return;
    }



    try {
      // Get report data
      const reportData = this.gatherReportData();

      // Create PDF document (using jspdf.jsPDF constructor)
      const pdf = new window.jspdf.jsPDF('portrait', 'mm', 'a4');

      // Generate PDF content
      this.createPDFContent(pdf, reportData);

      // Generate filename and download
      const filename = this.generateReportFilename(
        'pdf',
        reportData.projectInfo
      );
      pdf.save(filename);

      this.app.showUserFeedback(`PDF report exported successfully!\nFilename: ${filename}`, 'success');
    } catch (error) {
      console.error('❌ Error creating PDF report:', error);
      this.app.showUserFeedback('Error creating PDF report: ' + error.message, 'error');
    }
  }

  /**
   * Export custom analytics report as Word document
   * Creates a professional Word document with comprehensive formatting
   * Follows the same pattern as Image Viewer Word export for consistency
   * Loads the docx library first if this is the first Word export
   */
  async exportCustomReportAsWord() {

    // Check if we have report content to export
    const reportContent = document.getElementById('custom-report-results');
    if (!reportContent || !reportContent.innerHTML.trim()) {
      this.app.showUserFeedback('No report to export. Please generate a report first.', 'warning');
      return;
    }

    if (!(await WordUtils.loadDocxForExport(this.app))) {
      return;
    }

    try {
      // Get report data for document generation
      const reportData = this.gatherReportData();

      // Create Word document using docx 9 API
      const doc = await this.createAnalyticsWordDocument(reportData);

      // Generate filename and download
      const filename = this.generateReportFilename(
        'docx',
        reportData.projectInfo
      );
      await WordUtils.downloadDocument(doc, filename);

      this.app.showUserFeedback(`Word document exported successfully!\nFilename: ${filename}`, 'success');
    } catch (error) {
      console.error('❌ Error creating analytics Word document:', error);
      this.app.showUserFeedback('Error creating Word document: ' + error.message, 'error');
    }
  }

  /**
   * Create comprehensive analytics Word document
   * Uses the same docx 9 API pattern as Image Viewer for consistency
   * @param {Object} reportData - Analytics report data
   * @returns {Object} - Word document instance
   */
  async createAnalyticsWordDocument(reportData) {

    const {
      Document,
      Packer,
      Paragraph,
      TextRun,
      Table,
      TableRow,
      TableCell,
      AlignmentType,
      HeadingLevel,
      WidthType,
    } = window.docx;

    // Create document with professional metadata
    const doc = new Document({
      title: reportData.reportTitle,
      description: `Generated by BCFSleuth Analytics - ${reportData.totalTopics} topics analyzed`,
      creator: 'BCFSleuth Analytics Dashboard',
      sections: [
        {
          properties: {},
          children: await this.createAnalyticsWordContent(reportData),
        },
      ],
    });

    return doc;
  }

  /**
   * Create Word document content for analytics report
   * Follows professional document structure with enhanced formatting
   * @param {Object} reportData - Report data object
   * @returns {Array} - Array of Word document elements
   */
  async createAnalyticsWordContent(reportData) {
    return [
      ...this.buildAnalyticsWordTitle(reportData),
      ...this.buildAnalyticsWordSummary(reportData),
      ...this.buildAnalyticsWordResults(reportData.resultsText),
      this.buildAnalyticsWordFooter(),
    ];
  }

  /**
   * Build the title and generation-date paragraphs for the analytics Word report
   * @param {Object} reportData - Report data object
   * @returns {Array} - [title paragraph, subtitle paragraph]
   */
  buildAnalyticsWordTitle(reportData) {
    const { AlignmentType, HeadingLevel } = window.docx;

    return [
      WordUtils.createTextParagraph(
        reportData.reportTitle,
        { bold: true, size: 32, color: '2563eb' }, // Primary blue
        {
          heading: HeadingLevel.TITLE,
          alignment: AlignmentType.CENTER,
          spacing: { after: 400 },
        }
      ),
      WordUtils.createTextParagraph(
        `Generated: ${reportData.timeGenerated}`,
        { size: 24, color: '475569' },
        { alignment: AlignmentType.CENTER, spacing: { after: 600 } }
      ),
    ];
  }

  /**
   * Build the Executive Summary heading and statistics table
   * @param {Object} reportData - Report data object
   * @returns {Array} - [heading paragraph, summary table]
   */
  buildAnalyticsWordSummary(reportData) {
    const { Table, WidthType, HeadingLevel } = window.docx;

    const heading = WordUtils.createTextParagraph(
      'Executive Summary',
      { bold: true, size: 24, color: '2563eb' },
      { heading: HeadingLevel.HEADING_1, spacing: { before: 400, after: 200 } }
    );

    const summaryRows = [
      this.createSummaryTableRow('Metric', 'Value', true),
      this.createSummaryTableRow('Project(s)', reportData.projectInfo),
      this.createSummaryTableRow(
        'Total Topics Analyzed',
        reportData.totalTopics.toString()
      ),
      this.createSummaryTableRow(
        'Analysis Fields',
        reportData.selectedFields.join(', ')
      ),
      this.createSummaryTableRow('Export Date', reportData.timeGenerated),
    ];

    const summaryTable = new Table({
      rows: summaryRows,
      width: { size: 100, type: WidthType.PERCENTAGE },
    });

    return [heading, summaryTable];
  }

  /**
   * Create one two-column row of the summary statistics table
   * @param {string} label - Left cell text
   * @param {string} value - Right cell text
   * @param {boolean} [isHeader] - Bold cells with 50% widths when true
   * @returns {TableRow} - docx TableRow
   */
  createSummaryTableRow(label, value, isHeader = false) {
    const { TableRow } = window.docx;

    return new TableRow({
      children: [label, value].map((text) =>
        this.createSummaryTableCell(text, isHeader)
      ),
    });
  }

  /**
   * Create a single cell of the summary statistics table
   * @param {string} text - Cell text
   * @param {boolean} isHeader - Bold with a 50% width when true
   * @returns {TableCell} - docx TableCell
   */
  createSummaryTableCell(text, isHeader) {
    const { TableCell, WidthType } = window.docx;

    if (isHeader) {
      return new TableCell({
        children: [WordUtils.createTextParagraph(text, { bold: true })],
        width: { size: 50, type: WidthType.PERCENTAGE },
      });
    }

    return new TableCell({
      children: [WordUtils.createTextParagraph(text)],
    });
  }

  /**
   * Build the Detailed Analysis Results heading and one paragraph per wrapped line
   * @param {string} resultsText - Plain-text analysis results
   * @returns {Array} - Heading followed by result line paragraphs
   */
  buildAnalyticsWordResults(resultsText) {
    const { HeadingLevel } = window.docx;

    const elements = [
      WordUtils.createTextParagraph(
        'Detailed Analysis Results',
        { bold: true, size: 20, color: '2563eb' },
        {
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 600, after: 300 },
        }
      ),
    ];

    // Add analysis results content with proper text formatting for Word
    const resultsLines = this.wrapTextForWord(resultsText, 100);
    resultsLines.forEach((line, index) => {
      elements.push(this.createResultLineParagraph(line, index, resultsLines));
    });

    return elements;
  }

  /**
   * Create the paragraph for one wrapped line of analysis results
   * @param {string} line - The line text
   * @param {number} index - Index of the line in resultsLines
   * @param {string[]} resultsLines - All wrapped lines (to look ahead for a dash separator)
   * @returns {Paragraph} - docx Paragraph; blank lines become spacer paragraphs
   */
  createResultLineParagraph(line, index, resultsLines) {
    if (!line.trim()) {
      // Empty line for spacing
      return WordUtils.createTextParagraph('', {}, { spacing: { after: 100 } });
    }

    // Determine if this line is a header (contains dashes or is short and descriptive)
    const isHeader =
      line.includes('---') ||
      (line.length < 50 &&
        index < resultsLines.length - 1 &&
        resultsLines[index + 1].includes('---'));

    return WordUtils.createTextParagraph(
      line.replace(/---+/g, ''), // Remove dash separators
      {
        bold: isHeader,
        size: isHeader ? 16 : 20,
        color: isHeader ? '2563eb' : '1f2937',
      },
      { spacing: { after: isHeader ? 200 : 100 } }
    );
  }

  /**
   * Build the centered "Generated by" footer paragraph
   * @returns {Paragraph} - docx Paragraph
   */
  buildAnalyticsWordFooter() {
    const { AlignmentType } = window.docx;

    return WordUtils.createTextParagraph(
      'Generated by BCFSleuth Analytics Dashboard',
      { italics: true, size: 18, color: '64748b' },
      { alignment: AlignmentType.CENTER, spacing: { before: 800, after: 200 } }
    );
  }

  /**
   * Word-specific text wrapping (simpler than PDF version)
   * @param {string} text - Text to wrap
   * @param {number} maxLength - Maximum characters per line
   * @returns {Array} - Array of wrapped lines
   */
  wrapTextForWord(text, maxLength = 100) {
    if (!text || typeof text !== 'string') {
      return [''];
    }

    const lines = [];
    const paragraphs = text.split('\n');

    paragraphs.forEach((paragraph) => {
      if (paragraph.trim() === '') {
        lines.push(''); // Preserve empty lines
        return;
      }

      // Simple word wrapping for Word documents
      const words = paragraph.split(' ');
      let currentLine = '';

      words.forEach((word) => {
        // Check if adding this word would exceed the limit
        if (currentLine.length + word.length + 1 <= maxLength) {
          currentLine += (currentLine ? ' ' : '') + word;
        } else {
          // Start a new line
          if (currentLine) {
            lines.push(currentLine);
          }
          currentLine = word;
        }
      });

      // Add the remaining line
      if (currentLine) {
        lines.push(currentLine);
      }
    });

    return lines.length > 0 ? lines : [''];
  }

  /**
   * Gather all report data for export
   * Centralizes data collection for consistent formatting across formats
   */
  gatherReportData() {
    // Get selected fields
    const selectedFields = [];
    document
      .querySelectorAll('#report-field-grid input:checked')
      .forEach((checkbox) => {
        const label =
          checkbox.nextElementSibling?.textContent || checkbox.value;
        selectedFields.push(label);
      });

    // Get project information
    const projectNames = [
      ...new Set(this.filteredData.map((topic) => topic.projectName)),
    ];
    const projectInfo =
      projectNames.length === 1
        ? projectNames[0]
        : `${projectNames.length} Projects`;

    // Get timestamps
    const timestamp = DateUtils.getDateStamp();
    const timeGenerated = new Date().toLocaleString();

    // Extract report content
    const reportContent = document.getElementById('custom-report-results');
    const resultsText = this.extractReportTextContent(reportContent);

    return {
      selectedFields,
      projectNames,
      projectInfo,
      timestamp,
      timeGenerated,
      resultsText,
      totalTopics: this.filteredData.length,
      reportTitle: `BCF Custom Analytics Report - ${timestamp}`,
    };
  }

  /**
   * Create PDF content with professional formatting
   * @param {jsPDF} pdf - PDF document instance
   * @param {Object} reportData - Report data object
   */
  createPDFContent(pdf, reportData) {
    let currentY = this.addReportPDFTitle(pdf, reportData);
    currentY = this.addReportPDFSummary(pdf, reportData, currentY);
    this.addReportPDFResults(pdf, reportData.resultsText, currentY);
    this.addReportPDFFooters(pdf);
  }

  /**
   * Centered report title and generation time
   * @param {jsPDF} pdf - PDF document instance
   * @param {Object} reportData - Report data object
   * @returns {number} Y position below the block in mm
   */
  addReportPDFTitle(pdf, reportData) {
    const pageWidth = pdf.internal.pageSize.getWidth();
    let currentY = 20;

    pdf.setFontSize(18);
    pdf.setFont('helvetica', 'bold');
    pdf.text(reportData.reportTitle, pageWidth / 2, currentY, {
      align: 'center',
    });
    currentY += 15;

    pdf.setFontSize(12);
    pdf.setFont('helvetica', 'normal');
    pdf.text(
      `Generated: ${reportData.timeGenerated}`,
      pageWidth / 2,
      currentY,
      { align: 'center' }
    );

    return currentY + 20;
  }

  /**
   * "Report Summary" section
   * @param {jsPDF} pdf - PDF document instance
   * @param {Object} reportData - Report data object
   * @param {number} startY - Position of the heading in mm
   * @returns {number} Y position below the section in mm
   */
  addReportPDFSummary(pdf, reportData, startY) {
    const margin = 20;
    const maxLineWidth = pdf.internal.pageSize.getWidth() - 2 * margin;
    let currentY = startY;

    pdf.setFontSize(14);
    pdf.setFont('helvetica', 'bold');
    pdf.text('Report Summary', margin, currentY);
    currentY += 10;

    pdf.setFontSize(11);
    pdf.setFont('helvetica', 'normal');

    [
      `Project(s): ${reportData.projectInfo}`,
      `Total Topics Analyzed: ${reportData.totalTopics}`,
      `Analysis Fields: ${reportData.selectedFields.join(', ')}`,
      `Export Date: ${reportData.timeGenerated}`,
    ].forEach((summary) => {
      // Long field or project lists continue on the next line
      this.wrapTextForPDF(pdf, summary, maxLineWidth).forEach((line) => {
        pdf.text(line, margin, currentY);
        currentY += 7;
      });
    });

    return currentY + 10;
  }

  /**
   * "Analysis Results" section, continuing on new pages as needed
   * @param {jsPDF} pdf - PDF document instance
   * @param {string} resultsText - Plain-text analysis results
   * @param {number} startY - Position of the heading in mm
   */
  addReportPDFResults(pdf, resultsText, startY) {
    const margin = 20;
    const maxLineWidth = pdf.internal.pageSize.getWidth() - 2 * margin;
    let currentY = startY;

    pdf.setFontSize(14);
    pdf.setFont('helvetica', 'bold');
    pdf.text('Analysis Results', margin, currentY);
    currentY += 10;

    pdf.setFontSize(10);
    pdf.setFont('helvetica', 'normal');

    this.wrapTextForPDF(pdf, resultsText, maxLineWidth).forEach((line) => {
      if (currentY > pdf.internal.pageSize.getHeight() - 30) {
        pdf.addPage();
        currentY = margin;
      }

      pdf.text(line, margin, currentY);
      currentY += 5;
    });
  }

  /**
   * Footer line on every page
   * @param {jsPDF} pdf - PDF document instance
   */
  addReportPDFFooters(pdf) {
    const pageCount = pdf.internal.getNumberOfPages();

    for (let i = 1; i <= pageCount; i++) {
      pdf.setPage(i);
      pdf.setFontSize(8);
      pdf.setFont('helvetica', 'italic');
      pdf.text(
        'Generated by BCFSleuth Analytics Dashboard',
        pdf.internal.pageSize.getWidth() / 2,
        pdf.internal.pageSize.getHeight() - 10,
        { align: 'center' }
      );
    }
  }

  /**
   * Wrap text to fit within PDF page width
   * @param {jsPDF} pdf - PDF document instance
   * @param {string} text - Text to wrap
   * @param {number} maxWidth - Maximum line width
   * @returns {Array} - Array of wrapped lines
   */
  wrapTextForPDF(pdf, text, maxWidth) {
    return PDFUtils.wrapTextForPDF(pdf, text, maxWidth, {
      preserveLineBreaks: true,
    });
  }

  /**
   * Generate filename for report export
   * @param {string} format - Export format (text, pdf, docx)
   * @param {string} projectInfo - Project information
   * @returns {string} - Generated filename
   */
  generateReportFilename(format, projectInfo) {
    const timestamp = DateUtils.getDateStamp();
    const projectPrefix = projectInfo.includes('Projects')
      ? 'Multi_Project'
      : this.sanitizeFilename(projectInfo);

    const extensions = {
      text: 'txt',
      pdf: 'pdf',
      docx: 'docx',
    };

    return `${projectPrefix}_Custom_Analytics_${timestamp}.${extensions[format]}`;
  }

  /**
   * Extract clean text content from HTML report results
   * Removes HTML tags and formats the content for text export
   * @param {HTMLElement} reportElement - The report results container
   * @returns {string} - Clean text content
   */
  extractReportTextContent(reportElement) {
    if (!reportElement) return '';

    // Clone the element to avoid modifying the original
    const clone = reportElement.cloneNode(true);

    // Replace common HTML elements with text formatting
    const headers = clone.querySelectorAll('h5');
    headers.forEach((header) => {
      const text = header.textContent;
      header.outerHTML = `\n${HtmlUtils.escape(text)}\n${'-'.repeat(text.length)}\n`;
    });

    // Format paragraphs with line breaks
    const paragraphs = clone.querySelectorAll('p');
    paragraphs.forEach((p) => {
      p.outerHTML = HtmlUtils.escape(p.textContent) + '\n';
    });

    // Format lists with bullet points
    const lists = clone.querySelectorAll('ul');
    lists.forEach((list) => {
      const items = list.querySelectorAll('li');
      let listText = '';
      items.forEach((item) => {
        listText += `  • ${item.textContent}\n`;
      });
      list.outerHTML = HtmlUtils.escape(listText) + '\n';
    });

    // Format divs with section breaks
    const sections = clone.querySelectorAll('div');
    sections.forEach((div) => {
      if (div.className.includes('analysis-section')) {
        div.outerHTML = `\n${HtmlUtils.escape(div.textContent)}\n`;
      }
    });

    // Get the final text content and clean it up
    const textContent = clone.textContent || clone.innerText || '';

    // Clean up extra whitespace but preserve intentional line breaks
    return textContent
      .replace(/\n\s*\n\s*\n/g, '\n\n') // Remove excessive line breaks
      .replace(/[ \t]+/g, ' ') // Replace multiple spaces/tabs with single space
      .trim(); // Remove leading/trailing whitespace
  }

  /**
   * Download text content as a file
   * @param {string} content - Text content to download
   * @param {string} filename - Name for the downloaded file
   */
  downloadTextFile(content, filename) {
    try {
      // Create blob with UTF-8 encoding for proper text handling
      const blob = new Blob([content], {
        type: 'text/plain;charset=utf-8',
      });

      FileUtils.downloadBlob(blob, filename);
    } catch (error) {
      console.error('Error downloading text file:', error);
      throw new Error('Failed to download file: ' + error.message);
    }
  }

  /**
   * Sanitize text for use in filename
   * @param {string} text - Input text to sanitize
   * @returns {string} - Filename-safe text
   */
  sanitizeFilename(text) {
    return PDFUtils.sanitizeFilename(text);
  }

  /**
   * ====================================================================
   * CHART LIGHTBOX FUNCTIONALITY
   * Provides expandable chart viewing with zoom and navigation
   * Similar to Image Viewer lightbox but optimized for Chart.js charts
   * ====================================================================
   */

  /**
   * Add click handlers to all generated charts for lightbox functionality
   * This enables users to click any chart to view it in full-screen mode
   */
  addChartClickHandlers() {

    // The lightbox steps through the charts on screen
    this.chartOrder = this.getDrawnCharts().map(([key]) => key);
    this.currentChartIndex = 0;
    this.currentZoom = 1;
    this.minZoom = 0.5;
    this.maxZoom = 3;
    this.zoomStep = 0.2;

    // Add click event listeners to each chart canvas
    AnalyticsCharts.getKeys().forEach((chartKey) => {
      const chart = this.charts[chartKey];
      if (chart && chart.canvas) {
        this.bindChartOpener(chart.canvas, chartKey);
      }
      // Only a card with a chart to show looks and acts clickable
      document
        .getElementById(`${chartKey}-chart`)
        ?.closest('.chart-container')
        ?.classList.toggle('chart-clickable', Boolean(chart?.canvas));
    });

    // Set up keyboard navigation (similar to Image Viewer)
    this.setupChartKeyboardNavigation();
  }

  /**
   * Open the lightbox by a click anywhere on the chart's card, or by Enter or
   * Space on its canvas. The cards outlive their charts, so each is bound once.
   * @param {HTMLCanvasElement} canvas - Chart canvas
   * @param {string} chartKey - Key known to AnalyticsCharts
   */
  bindChartOpener(canvas, chartKey) {
    canvas.style.cursor = 'pointer';
    canvas.title = 'Click to expand chart';
    canvas.setAttribute('role', 'button');
    canvas.setAttribute('tabindex', '0');
    canvas.setAttribute('aria-label', `Expand ${this.getChartTitle(chartKey)} chart`);

    if (canvas.dataset.lightboxBound) return;
    canvas.dataset.lightboxBound = 'true';

    // Looked up on each use, because hiding a chart moves the others
    const open = () =>
      this.openChartLightbox(this.chartOrder.indexOf(chartKey));
    const card = canvas.closest('.chart-container');
    card.addEventListener('click', (event) => {
      // Controls on the card do their own job
      const controls = '.chart-controls, button, select, input, label, a';
      if (event.target.closest(controls)) return;
      if (card.classList.contains('chart-clickable')) open();
    });
    canvas.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      // Stops page scroll, and a click on the button that receives focus
      event.preventDefault();
      open();
    });
  }

  /**
   * Set up keyboard navigation for chart lightbox
   * Supports: Esc (close), Arrow keys (navigate), +/- (zoom), F (fit), 0 (reset)
   */
  setupChartKeyboardNavigation() {
    // Only set up once to avoid duplicate listeners
    if (this.chartKeyboardSetup) return;

    document.addEventListener('keydown', (e) => {
      // Only handle keys when chart lightbox is open
      const lightbox = document.getElementById('chart-lightbox');
      if (!lightbox || !lightbox.classList.contains('active')) {
        return;
      }
      // Leave browser shortcuts such as Ctrl+F, Ctrl+plus and Ctrl+0 alone
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      switch (e.key) {
        case 'Escape':
          this.closeChartLightbox();
          break;
        case 'Tab':
          FocusUtils.trapTab(e, lightbox);
          break;
        case 'ArrowLeft':
          e.preventDefault();
          this.navigateChartLightbox(-1);
          break;
        case 'ArrowRight':
          e.preventDefault();
          this.navigateChartLightbox(1);
          break;
        case '+':
        case '=':
          e.preventDefault();
          this.zoomChart('in');
          break;
        case '-':
          e.preventDefault();
          this.zoomChart('out');
          break;
        case '0':
          e.preventDefault();
          this.resetChartZoom();
          break;
        case 'f':
        case 'F':
          e.preventDefault();
          this.fitChartToScreen();
          break;
      }
    });

    const lightboxCanvas = document.getElementById('lightbox-chart-canvas');
    if (lightboxCanvas) ZoomUtils.enablePan(lightboxCanvas);

    this.chartKeyboardSetup = true;
  }

  /**
   * Open chart lightbox with specific chart
   * @param {number} chartIndex - Index of chart in chartOrder array
   */
  openChartLightbox(chartIndex) {

    // Validate chart index
    if (chartIndex < 0 || chartIndex >= this.chartOrder.length) {
      console.warn('Invalid chart index:', chartIndex);
      return;
    }

    const chartKey = this.chartOrder[chartIndex];
    const sourceChart = this.charts[chartKey];

    if (!sourceChart || !sourceChart.canvas) {
      console.error('Chart not found or has no canvas:', chartKey);
      return;
    }

    // Store current chart info
    this.currentChartIndex = chartIndex;

    // Show lightbox first
    const lightbox = document.getElementById('chart-lightbox');
    if (!lightbox) {
      console.error('Chart lightbox element not found');
      return;
    }

    this.chartLightboxOpener = sourceChart.canvas;
    lightbox.classList.add('active');
    document.body.style.overflow = 'hidden';
    lightbox.querySelector('.lightbox-close')?.focus();
    this.watchLightboxResize();

    // Wait for lightbox to be fully rendered before measuring and creating chart
    setTimeout(() => {
      this.displayChartInLightbox(chartIndex);
    }, 50); // Small delay to ensure DOM is ready
  }
  /**
   * Display chart in lightbox with enhanced size and quality
   * @param {number} chartIndex - Index of chart to display
   */
  displayChartInLightbox(chartIndex) {
    const chartKey = this.chartOrder[chartIndex];
    const sourceChart = this.charts[chartKey];

    if (!sourceChart) {
      console.error('Chart not found for lightbox:', chartKey);
      return;
    }

    // Update lightbox header information
    const chartTitle = this.getChartTitle(chartKey);
    document.getElementById('chart-lightbox-title').textContent = chartTitle;

    // Update metadata
    const dataCount = this.getChartDataCount(chartKey);
    const chartType = this.getChartTypeDescription(chartKey);
    const filtersInfo = this.getAppliedFiltersDescription();

    document.getElementById('chart-lightbox-type').textContent = chartType;
    document.getElementById(
      'chart-lightbox-data-count'
    ).textContent = `${dataCount} data points`;
    document.getElementById('chart-lightbox-filters').textContent = filtersInfo;

    // Update counter
    document.getElementById('chart-lightbox-counter').textContent = `${
      chartIndex + 1
    } of ${this.chartOrder.length} charts`;

    document
      .getElementById('chart-lightbox-data')
      .replaceChildren(this.buildChartTable(chartKey, sourceChart));

    // Filled before the chart is drawn, because the panel takes up height
    if (DetailsPanel.isOpen(document.getElementById('chart-lightbox-details'))) {
      this.renderChartDetails();
    }

    // Create enlarged chart in lightbox canvas
    this.renderChartInLightbox(chartKey, sourceChart);

    // Update navigation button states
    this.updateChartNavigationButtons();

    // Reset zoom
    this.resetChartZoom();
  }

  /**
   * Render chart in lightbox canvas - landscape optimized sizing
   * @param {string} chartKey - Chart type key
   * @param {Chart} sourceChart - Original Chart.js instance
   */
  renderChartInLightbox(chartKey, sourceChart) {
    const lightboxCanvas = document.getElementById('lightbox-chart-canvas');
    if (!lightboxCanvas) {
      console.error('Lightbox canvas not found');
      return;
    }

    // Destroy existing lightbox chart if it exists
    if (this.lightboxChart) {
      this.lightboxChart.destroy();
    }

    // Get the actual container size
    const container = lightboxCanvas.parentElement;
    const containerRect = container.getBoundingClientRect();


    if (containerRect.width === 0 || containerRect.height === 0) {
      console.warn('Container not ready, retrying...');
      setTimeout(() => this.renderChartInLightbox(chartKey, sourceChart), 100);
      return;
    }

    const compact = window.matchMedia(COMPACT_LIGHTBOX_QUERY).matches;
    const { width, height } = this.calculateLightboxSize(
      compact ? this.getInnerSize(container) : containerRect,
      compact
    );
    this.applyLightboxCanvasSize(lightboxCanvas, width, height);

    const lightboxConfig = this.buildLightboxChartConfig(
      sourceChart.config,
      compact
    );

    // Create chart
    const ctx = lightboxCanvas.getContext('2d');
    this.lightboxChart = new Chart(ctx, lightboxConfig);
  }

  /**
   * Calculate the lightbox canvas size with a landscape preference
   * @param {{width: number, height: number}} containerRect - Lightbox container size in px
   *   (without its padding in the phone layouts)
   * @param {boolean} compact - True for the phone layout
   * @returns {{width: number, height: number}} - Canvas size in px, fitted to the container
   */
  calculateLightboxSize(containerRect, compact) {
    if (compact) {
      // Fill the space the CSS padding leaves between the controls
      const width = Math.floor(containerRect.width);
      const height = Math.floor(Math.min(containerRect.height, width * 1.1));
      return { width: Math.max(1, width), height: Math.max(120, height) };
    }

    const availableWidth = containerRect.width * 0.85;
    const availableHeight = containerRect.height * 0.75;

    // Prefer landscape orientation for charts (wider than tall)
    let targetWidth, targetHeight;

    if (availableWidth / availableHeight > 1.3) {
      // Container is wide - use landscape
      targetWidth = Math.floor(availableWidth);
      targetHeight = Math.floor(availableWidth / 1.4); // 1.4:1 aspect ratio

      // Ensure height fits
      if (targetHeight > availableHeight) {
        targetHeight = Math.floor(availableHeight);
        targetWidth = Math.floor(targetHeight * 1.4);
      }
    } else {
      // Container is more square - adjust accordingly
      targetHeight = Math.floor(availableHeight);
      targetWidth = Math.floor(targetHeight * 1.2); // Slightly wider than tall

      // Ensure width fits
      if (targetWidth > availableWidth) {
        targetWidth = Math.floor(availableWidth);
        targetHeight = Math.floor(targetWidth / 1.2);
      }
    }

    // Only guard against a zero-size canvas; a fixed minimum would overflow small screens
    return {
      width: Math.max(1, targetWidth),
      height: Math.max(1, targetHeight),
    };
  }

  /**
   * Size of an element's content area, without its padding
   * @param {HTMLElement} element - Element to measure
   * @returns {{width: number, height: number}} - Size in px
   */
  getInnerSize(element) {
    const style = getComputedStyle(element);
    return {
      width:
        element.clientWidth -
        parseFloat(style.paddingLeft) -
        parseFloat(style.paddingRight),
      height:
        element.clientHeight -
        parseFloat(style.paddingTop) -
        parseFloat(style.paddingBottom),
    };
  }

  /**
   * Redraw the open lightbox chart after the window is resized or the phone rotated
   */
  watchLightboxResize() {
    this.unwatchLightboxResize();
    this.lightboxResizeHandler = () => {
      clearTimeout(this.lightboxResizeTimer);
      this.lightboxResizeTimer = setTimeout(
        () => this.redrawLightboxChart(),
        150 // Wait until the rotation or resize has settled
      );
    };
    window.addEventListener('resize', this.lightboxResizeHandler);
  }

  /**
   * Draw the current lightbox chart again to fit the space it now has
   */
  redrawLightboxChart() {
    const chartKey = this.chartOrder[this.currentChartIndex];
    this.renderChartInLightbox(chartKey, this.charts[chartKey]);
    this.resetChartZoom();
  }

  /**
   * Stop redrawing on resize, for when the lightbox closes
   */
  unwatchLightboxResize() {
    clearTimeout(this.lightboxResizeTimer);
    window.removeEventListener('resize', this.lightboxResizeHandler);
  }

  /**
   * Set the lightbox canvas dimensions and centering styles
   * @param {HTMLCanvasElement} canvas - Lightbox canvas
   * @param {number} width - Width in px
   * @param {number} height - Height in px
   */
  applyLightboxCanvasSize(canvas, width, height) {
    canvas.width = width;
    canvas.height = height;
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    canvas.style.display = 'block';
    canvas.style.margin = '0 auto';
  }

  /**
   * Build the Chart.js configuration for the lightbox from a source chart's config
   * @param {Object} sourceConfig - Source Chart.js config (type and data are reused)
   * @param {boolean} compact - True for the phone layout (smaller text and padding)
   * @returns {Object} - Chart.js config with fonts sized for the screen and no animation
   */
  buildLightboxChartConfig(sourceConfig, compact) {
    const fontSize = compact ? 11 : 14;
    // Start from the source options so indexAxis, scales and tooltip callbacks match the card
    const sourceOptions = sourceConfig.options || {};
    const sourcePlugins = sourceOptions.plugins || {};
    const sourceLegend = sourcePlugins.legend || {};

    return {
      type: sourceConfig.type,
      data: JSON.parse(JSON.stringify(sourceConfig.data)),
      plugins: sourceConfig.plugins,
      options: {
        ...sourceOptions,
        responsive: false,
        maintainAspectRatio: false,
        animation: false, // Disable animation for faster rendering
        layout: {
          padding: compact ? 4 : 30,
        },
        scales: this.buildLightboxScales(sourceOptions.scales, fontSize),
        plugins: {
          ...sourcePlugins,
          legend: {
            ...sourceLegend,
            labels: {
              ...sourceLegend.labels,
              font: { size: compact ? 12 : 16 },
              padding: compact ? 10 : 25,
              usePointStyle: true,
            },
          },
          tooltip: {
            ...sourcePlugins.tooltip,
            titleFont: { size: 16 },
            bodyFont: { size: 14 },
            padding: 12,
          },
        },
      },
    };
  }

  /**
   * Copy the source chart's scales and enlarge their tick fonts for the lightbox.
   * Axis direction and bounds come from the source, so horizontal bars stay horizontal.
   * @param {Object|undefined} sourceScales - Scales from the source chart options
   * @param {number} fontSize - Tick font size in px
   * @returns {Object|undefined} - Scales for the lightbox config, or undefined if the source has none
   */
  buildLightboxScales(sourceScales, fontSize) {
    if (!sourceScales) return undefined;

    const scales = {};
    Object.entries(sourceScales).forEach(([axisId, scale]) => {
      scales[axisId] = {
        ...scale,
        ticks: { ...scale.ticks, font: { size: fontSize } },
      };
      if (scale.title) {
        scales[axisId].title = { ...scale.title, font: { size: fontSize } };
      }
      if (axisId === 'r') {
        scales[axisId].pointLabels = { font: { size: fontSize } };
      }
    });
    return scales;
  }

  /**
   * Navigate between charts in lightbox
   * @param {number} direction - -1 for previous, 1 for next
   */
  navigateChartLightbox(direction) {
    if (!this.chartOrder || this.chartOrder.length === 0) {
      return;
    }

    const newIndex = this.currentChartIndex + direction;

    // Handle wrapping (cycle through charts)
    let targetIndex;
    if (newIndex < 0) {
      targetIndex = this.chartOrder.length - 1; // Go to last chart
    } else if (newIndex >= this.chartOrder.length) {
      targetIndex = 0; // Go to first chart
    } else {
      targetIndex = newIndex;
    }

    this.currentChartIndex = targetIndex;
    this.displayChartInLightbox(targetIndex);
  }

  /**
   * Update navigation button states based on current chart
   */
  updateChartNavigationButtons() {
    const prevBtn = document.querySelector('#chart-lightbox .lightbox-prev');
    const nextBtn = document.querySelector('#chart-lightbox .lightbox-next');

    if (!prevBtn || !nextBtn) return;

    // Always enable navigation buttons for cycling
    prevBtn.style.opacity = '1';
    nextBtn.style.opacity = '1';
    prevBtn.disabled = false;
    nextBtn.disabled = false;

    // Hide navigation if only one chart
    if (this.chartOrder.length <= 1) {
      prevBtn.style.display = 'none';
      nextBtn.style.display = 'none';
    } else {
      prevBtn.style.display = 'flex';
      nextBtn.style.display = 'flex';
    }
  }

  /**
   * Close the chart lightbox
   */
  closeChartLightbox() {

    const lightbox = document.getElementById('chart-lightbox');
    if (lightbox) {
      lightbox.classList.remove('active');
    }

    // Restore background scrolling
    document.body.style.overflow = '';

    this.unwatchLightboxResize();
    this.setChartDetailsOpen(false);

    // Destroy lightbox chart to free memory
    if (this.lightboxChart) {
      this.lightboxChart.destroy();
      this.lightboxChart = null;
    }

    this.chartLightboxOpener?.focus();
    this.chartLightboxOpener = null;

    // Reset zoom
    this.resetChartZoom();
  }

  /**
   * Zoom chart in lightbox
   * @param {string} direction - 'in' or 'out'
   */
  zoomChart(direction) {
    const lightboxCanvas = document.getElementById('lightbox-chart-canvas');
    if (!lightboxCanvas) return;

    if (direction === 'in') {
      this.currentZoom = Math.min(
        this.maxZoom,
        this.currentZoom + this.zoomStep
      );
    } else if (direction === 'out') {
      this.currentZoom = Math.max(
        this.minZoom,
        this.currentZoom - this.zoomStep
      );
    }

    ZoomUtils.apply(lightboxCanvas, this.currentZoom);
  }

  /**
   * Reset chart zoom to 100%
   */
  resetChartZoom() {
    const lightboxCanvas = document.getElementById('lightbox-chart-canvas');
    if (!lightboxCanvas) return;

    this.currentZoom = 1;
    ZoomUtils.reset(lightboxCanvas);
  }

  /**
   * Fit chart to screen
   */
  fitChartToScreen() {
    const lightboxCanvas = document.getElementById('lightbox-chart-canvas');
    const container = document.querySelector(
      '#chart-lightbox .lightbox-image-container'
    );
    if (!lightboxCanvas || !container) return;

    // Calculate zoom to fit
    const containerRect = container.getBoundingClientRect();

    // offsetWidth/Height ignore the current zoom transform
    const scaleX = (containerRect.width * 0.9) / lightboxCanvas.offsetWidth;
    const scaleY = (containerRect.height * 0.9) / lightboxCanvas.offsetHeight;
    const scale = Math.min(scaleX, scaleY, 1); // Don't zoom beyond 100%

    this.currentZoom = scale;
    ZoomUtils.apply(lightboxCanvas, scale);
  }

  /**
   * Render the lightbox chart as a PNG card: title, subtitle and chart on a white background.
   * Light colors are used so the image reads the same in dark and light mode.
   * @param {Chart} chart - Lightbox Chart.js instance
   * @param {string} chartKey - Chart type key, used for the title
   * @returns {string} PNG data URL
   */
  renderLightboxPNG(chart, chartKey) {
    const scale = 2; // keeps text sharp when the image is enlarged
    const padding = 40;
    const source = chart.canvas;
    const width = source.width + padding * 2;

    const canvas = document.createElement('canvas');
    // Measured before sizing: setting the size resets the context
    const subtitleLines = this.getLightboxPNGSubtitle(
      canvas.getContext('2d'),
      chartKey,
      source.width
    );
    const headerHeight = 96 + (subtitleLines.length - 1) * 20;
    const height = source.height + headerHeight + padding;

    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    this.drawLightboxPNGHeader(
      ctx,
      chartKey,
      subtitleLines,
      padding,
      source.width
    );

    // Chart colors are switched only for the draw and restored straight after
    this.applyChartColors(chart, ColorManager.getChartTextColors(true));
    try {
      ctx.drawImage(source, padding, headerHeight);
    } finally {
      this.applyChartColors(chart);
    }

    return canvas.toDataURL('image/png');
  }

  /**
   * The chart type, data points and filters, wrapped to the image width
   * @param {CanvasRenderingContext2D} ctx - Context used to measure the text
   * @param {string} chartKey - Chart type key
   * @param {number} maxWidth - Longest a line may be, in px
   * @returns {string[]} Lines of the subtitle
   */
  getLightboxPNGSubtitle(ctx, chartKey, maxWidth) {
    const words = [
      this.getChartTypeDescription(chartKey),
      `${this.getChartDataCount(chartKey)} data points`,
      this.getAppliedFiltersDescription(),
    ]
      .join('  |  ')
      .split(' ');

    ctx.font = LIGHTBOX_PNG_SUBTITLE_FONT;
    const lines = [words.shift()];
    words.forEach((word) => {
      const longer = `${lines[lines.length - 1]} ${word}`;
      if (ctx.measureText(longer).width <= maxWidth) {
        lines[lines.length - 1] = longer;
      } else {
        lines.push(word);
      }
    });
    return lines;
  }

  /**
   * Draw the title and subtitle lines at the top of the lightbox PNG
   * @param {CanvasRenderingContext2D} ctx - Export canvas context (already scaled)
   * @param {string} chartKey - Chart type key
   * @param {string[]} subtitleLines - From getLightboxPNGSubtitle
   * @param {number} padding - Left margin in px
   * @param {number} maxWidth - Longest a line may be; a longer word is condensed
   */
  drawLightboxPNGHeader(ctx, chartKey, subtitleLines, padding, maxWidth) {
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#111827';
    ctx.font = 'bold 22px Arial, sans-serif';
    ctx.fillText(this.getChartTitle(chartKey), padding, 24, maxWidth);

    ctx.fillStyle = '#4b5563';
    ctx.font = LIGHTBOX_PNG_SUBTITLE_FONT;
    subtitleLines.forEach((line, index) => {
      ctx.fillText(line, padding, 58 + index * 20, maxWidth);
    });
  }

  /**
   * Export the currently displayed chart as PNG
   */
  exportCurrentChart() {
    if (!this.lightboxChart) {
      console.warn('No chart to export');
      return;
    }

    try {
      const chartKey = this.chartOrder[this.currentChartIndex];
      const chartTitle = this.getChartTitle(chartKey);

      // Generate filename
      const timestamp = DateUtils.getDateStamp();
      const projectName = this.getCommonProjectName();
      const filename = `${projectName}_${chartTitle.replace(
        /\s+/g,
        '_'
      )}_${timestamp}.png`;

      // Get chart image data
      const imageData = this.renderLightboxPNG(this.lightboxChart, chartKey);

      // Create download link
      const link = document.createElement('a');
      link.download = filename;
      link.href = imageData;

      // Trigger download
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);


      // Show feedback through the shared toast (textContent, so the name is never parsed as HTML)
      this.app.showUserFeedback(`Chart exported: ${filename}`, 'success');
    } catch (error) {
      console.error('Error exporting chart:', error);
      this.app.showUserFeedback('Error exporting chart: ' + error.message, 'error');
    }
  }

  /**
   * Show or hide the details of the current chart inside the lightbox
   */
  toggleChartDetails() {
    const panel = document.getElementById('chart-lightbox-details');
    const open = !DetailsPanel.isOpen(panel);
    if (open) this.renderChartDetails();
    this.setChartDetailsOpen(open);
    this.redrawLightboxChart(); // the chart area changed size
  }

  /**
   * @param {boolean} open - True to show the details panel
   */
  setChartDetailsOpen(open) {
    const panel = document.getElementById('chart-lightbox-details');
    const button = document.querySelector(
      '#chart-lightbox [data-action="info"]'
    );
    if (panel && button) DetailsPanel.setOpen(panel, button, open);
  }

  /**
   * Fill the details panel for the current chart
   */
  renderChartDetails() {
    const panel = document.getElementById('chart-lightbox-details');
    const chartKey = this.chartOrder?.[this.currentChartIndex];
    if (!panel || !chartKey) return;

    DetailsPanel.render(panel, [
      ['Chart', this.getChartTitle(chartKey)],
      ['Type', this.getChartTypeDescription(chartKey)],
      ['Data Points', this.getChartDataCount(chartKey)],
      ['Filters', this.getAppliedFiltersDescription()],
      ['Total Topics Analyzed', this.filteredData.length],
      ['Generated', new Date().toLocaleString()],
    ]);
  }

  /**
   * Helper method to get chart data count
   * @param {string} chartKey - Chart type key
   * @returns {number} - Number of data points in chart, counting the values of
   *   several series under one label once
   */
  getChartDataCount(chartKey) {
    return this.charts[chartKey]?.data?.labels?.length ?? 0;
  }

  /**
   * Helper method to get chart type description
   * @param {string} chartKey - Chart type key
   * @returns {string} - User-friendly chart type description
   */
  getChartTypeDescription(chartKey) {
    return AnalyticsCharts.getTypeName(this.getChartType(chartKey));
  }

  /**
   * The filters in use, worded as on screen
   * @returns {string} - For example "Status: Open, Due Date: Overdue"
   */
  getAppliedFiltersDescription() {
    const filterParts = Object.entries(this.filters)
      .filter(([, value]) => value)
      .map(([name, value]) => {
        const control = document.getElementById(`analytics-${name}-filter`);
        const shown = control?.selectedOptions?.[0]?.textContent.trim();

        return `${ANALYTICS_FILTER_LABELS[name]}: ${shown || value}`;
      });

    return filterParts.length > 0 ? filterParts.join(', ') : 'No filters';
  }

  /**
   * Helper method to get common project name for exports
   * @returns {string} - Project name or 'Mixed_Projects'
   */
  getCommonProjectName() {
    if (!this.filteredData || this.filteredData.length === 0) {
      return 'BCF_Analytics';
    }

    const projectNames = [
      ...new Set(this.filteredData.map((topic) => topic.projectName)),
    ];

    if (projectNames.length === 1) {
      return this.sanitizeFilename(projectNames[0]);
    } else {
      return 'Mixed_Projects';
    }
  }
}
