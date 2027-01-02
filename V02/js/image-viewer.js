// BCFSleuth Image Viewer - Version 2.3.0
// Layouts built, in this order, by the "All 3 Reports" choice
const REPORT_LAYOUTS = ['grid', 'detailed', 'summary'];
// Cover page titles ("BCF ..."), shared by PDF and Word
const COVER_TITLES = {
  grid: 'Image Grid',
  detailed: 'Detailed Report',
  summary: 'Executive Summary',
};
// Filter name -> label in the Markdown report header
const FILTER_LABELS = {
  project: 'Project',
  status: 'Status',
  priority: 'Priority',
  assignee: 'Assigned To',
  author: 'Author',
  created: 'Created Date',
  due: 'Due Date',
  images: 'Images',
  search: 'Search',
};
// Report fields printed under each Summary image
const SUMMARY_FIELD_LABELS = [
  'Status:',
  'Priority:',
  'Assigned To:',
  'Due:',
  'Created:',
  'Author:',
];

// "Sort by" value -> image property, for the alphabetical sorts
// Topic property compared for each "Sort by" choice
const SORT_KEYS = {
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

// Detailed report fields beyond the card fields, and the order of them all
const DETAIL_ONLY_LABELS = {
  topicType: 'Type:',
  stage: 'Stage:',
  labels: 'Labels:',
  modifiedDate: 'Modified:',
  modifiedAuthor: 'Modified By:',
  commentsCount: 'Comments Count:',
  serverAssignedId: 'Server Assigned ID:',
  headerFiles: 'Header Files:',
};
const DETAIL_FIELD_ORDER = [
  'status', 'topicType', 'priority', 'stage', 'labels', 'assignedTo',
  'creationDate', 'creationAuthor', 'modifiedDate', 'modifiedAuthor',
  'dueDate', 'projectName', 'commentsCount', 'serverAssignedId',
  'headerFiles', 'description',
];

class ImageViewer {
  constructor(bcfApp) {
    this.app = bcfApp; // Reference to main BCFSleuthApp
    this.allTopics = []; // Every topic, with or without images
    this.allImages = []; // Flattened array of all images with topic data
    this.filteredTopics = []; // Topics that pass the filters, in sort order
    this.filteredImages = []; // Their images, in the same order
    this.currentPage = 1;
    this.pageSize = 12; // Images per page
    this.filters = {
      project: '',
      status: '',
      priority: '',
      assignee: '',
      author: '',
      created: '',
      due: '',
      images: '', // '', 'with' or 'without'
      search: '',
    };
    this.sortBy = 'date'; // a value of the #image-sort dropdown
    this.sortAscending = true;
    this.isInitialized = false;

    // Lightbox state
    this.lightboxTopicIndex = 0; // position in filteredTopics
    this.lightboxImageIndex = 0; // position in that topic's images
  }

  /**
   * Initialize the Image Viewer with event listeners
   */
  initialize() {
    if (this.isInitialized) return;

    this.setupEventListeners();
    this.createLightbox();
    this.isInitialized = true;
  }

  /**
   * Set up event listeners for controls and interactions
   */
  setupEventListeners() {
    // Filter controls - Enhanced with all filter types
    const filterControls = {
      'image-project-filter': 'project',
      'image-status-filter': 'status',
      'image-priority-filter': 'priority',
      'image-assignee-filter': 'assignee',
      'image-author-filter': 'author',
      'image-created-filter': 'created',
      'image-due-filter': 'due',
      'image-images-filter': 'images',
    };

    // Set up all dropdown filters
    Object.entries(filterControls).forEach(([elementId, filterKey]) => {
      const element = document.getElementById(elementId);
      if (element) {
        element.addEventListener('change', (e) => {
          this.filters[filterKey] = e.target.value;
          this.applyFilters();
        });
      }
    });

    // Search input with debounce
    const searchInput = document.getElementById('image-search');
    if (searchInput) {
      let searchTimeout;
      searchInput.addEventListener('input', (e) => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => {
          this.filters.search = e.target.value;
          this.applyFilters();
        }, 300);
      });
    }

    // Sort dropdown
    const sortSelect = document.getElementById('image-sort');
    if (sortSelect) {
      sortSelect.addEventListener('change', (e) => {
        this.sortBy = e.target.value;
        // Priority starts with the most urgent; everything else counts upwards
        this.setSortDirection(this.sortBy !== 'priority');
        this.resort();
      });
    }

    document
      .getElementById('image-sort-direction')
      ?.addEventListener('click', () => {
        this.setSortDirection(!this.sortAscending);
        this.resort();
      });

    this.bindGalleryActions();
    this.bindBulkActions();
    document
      .querySelector('#no-image-matches button')
      ?.addEventListener('click', () => this.clearFilters());

    // Pagination controls
    const firstPage = document.getElementById('images-first-page');
    const prevPage = document.getElementById('images-prev-page');
    const nextPage = document.getElementById('images-next-page');
    const lastPage = document.getElementById('images-last-page');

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
  }

  /**
   * Forget the loaded files: images, sort order, filters and search
   */
  reset() {
    this.parsedData = null;
    this.allTopics = [];
    this.allImages = [];
    this.sortBy = 'date';
    const sortSelect = document.getElementById('image-sort');
    if (sortSelect) sortSelect.value = this.sortBy;
    this.setSortDirection(true);
    this.clearFilters();
  }

  /**
   * Reset every filter and the search box, then show all images again
   */
  clearFilters() {
    Object.keys(this.filters).forEach((key) => {
      this.filters[key] = '';
      const id = key === 'search' ? 'image-search' : `image-${key}-filter`;
      const control = document.getElementById(id);
      if (control) control.value = '';
    });
    this.applyFilters();

    // The button that had focus is now hidden
    document.getElementById('image-project-filter')?.focus();
  }

  /**
   * Bind the bulk download and report buttons. They are static markup, so
   * each gets one listener here instead of an inline onclick.
   */
  bindBulkActions() {
    const actions = {
      'bulk-download-all': () => this.downloadAllImages(),
      'bulk-download-zip': () => this.downloadImagesAsZip(),
      'bulk-pdf-report': () => this.generatePDFReport(),
      'bulk-word-report': () => this.generateWordReport(),
      'bulk-markdown-report': () => this.generateMarkdownReport(),
    };

    Object.entries(actions).forEach(([elementId, action]) => {
      const button = document.getElementById(elementId);
      if (button) button.addEventListener('click', action);
    });
  }

  /**
   * Handle clicks on gallery cards with one listener on the container.
   * Cards are re-rendered with innerHTML on every page or filter change, so
   * per-card listeners would be lost; the index comes from the card's
   * data-topic-index, which is set from a number in createTopicCard.
   */
  bindGalleryActions() {
    const container = document.getElementById('image-cards-container');
    if (!container) return;

    container.addEventListener('click', (e) => {
      const actionEl = e.target.closest('[data-action]');
      if (!actionEl) return;

      const card = actionEl.closest('[data-topic-index]');
      const topic = this.filteredTopics[Number(card?.dataset.topicIndex)];
      if (!topic) return;

      if (actionEl.dataset.action === 'open') {
        this.openLightbox(Number(card.dataset.topicIndex));
      } else if (actionEl.dataset.action === 'download') {
        // The card shows the topic's first image; find it among all shown
        this.downloadImage(this.filteredImages.indexOf(topic.images[0]));
      }
    });
  }

  /**
   * Update Image Viewer with parsed BCF data
   * Now includes lazy image extraction
   */
  async updateData(parsedData) {

    // Show loading state
    this.showLoadingState();

    try {
      // Perform lazy image extraction for all topics
      await this.performLazyImageExtraction(parsedData);

      this.allTopics = this.buildTopicEntries(parsedData);
      this.allImages = this.allTopics.flatMap((topic) => topic.images);
      this.populateFilterOptions();
      this.updateStats();
      this.applyFilters();

      this.app.debugLog(
        `📊 Image Viewer updated: ${this.allImages.length} total images found`
      );
    } catch (error) {
      console.error('Error during image extraction:', error);
      this.showErrorState(error.message);
    } finally {
      this.hideLoadingState();
    }
  }

  /**
   * Perform lazy image extraction for all topics
   */
  async performLazyImageExtraction(parsedData) {
    const allTopics = [];

    // Collect all topics from all BCF files
    parsedData.forEach((bcfData) => {
      if (bcfData.topics) {
        allTopics.push(...bcfData.topics);
      }
    });

    // Filter topics that haven't had images extracted yet
    const topicsNeedingExtraction = allTopics.filter(
      (topic) => !topic._imagesExtracted
    );

    if (topicsNeedingExtraction.length > 0) {
      this.app.debugLog(
        `🖼️ Extracting images for ${topicsNeedingExtraction.length} topics...`
      );

      // Use the BCFParser's image extraction methods that actually exist
      try {

        if (typeof BCFParser !== 'undefined') {
          // Call the individual extraction method for each topic
          for (const topic of topicsNeedingExtraction) {
            if (
              !topic._imagesExtracted &&
              topic._zipReference &&
              topic._topicGuid
            ) {
              try {
                // Use the actual methods that exist in BCFParser
                await this.extractTopicImages(
                  topic._zipReference,
                  topic._topicGuid,
                  topic
                );
                topic._imagesExtracted = true;
              } catch (error) {
                console.warn(
                  `Error extracting images for topic ${topic.title}:`,
                  error
                );
              }
            }
          }
        } else {
          throw new Error('BCFParser not available');
        }
      } catch (error) {
        console.warn('Error in lazy image extraction:', error);
      }

      this.reportUnreadableImages(topicsNeedingExtraction);
    }
  }

  /**
   * Warns when snapshot files are present but could not be read
   * @param {Array} topics - Topics whose images were just extracted
   */
  reportUnreadableImages(topics) {
    const count = topics
      .flatMap((topic) => topic._parseIssues)
      .filter((issue) => issue.type === 'image-read').length;
    if (count === 0) return;

    this.app.showUserFeedback(
      `${count} snapshot image(s) could not be read and are not shown.`,
      'warning',
      0
    );
  }

  /**
   * Extract images for a specific topic using available BCFParser methods
   * @param {JSZip} zip - The BCF ZIP file
   * @param {string} topicGuid - The topic GUID
   * @param {Object} topic - The topic object
   */
  async extractTopicImages(zip, topicGuid, topic) {

    // Discover image files in the topic folder
    const topicImageFiles = BCFParser.discoverTopicImageFiles(zip, topicGuid);

    // Match viewpoints to images
    await BCFParser.matchViewpointsToImages(
      zip,
      topicGuid,
      topic,
      topicImageFiles
    );

    // Update topic with image count
    topic.imageCount = topic.viewpoints.filter((vp) => vp.hasImage).length;
  }

  /**
   * Show loading state while extracting images
   */
  showLoadingState() {
    const container = document.getElementById('image-cards-container');
    const noImagesMessage = document.getElementById('no-images-message');

    if (noImagesMessage) noImagesMessage.style.display = 'none';
    this.toggleNoMatches(false);

    if (container) {
      container.style.display = 'grid';
      container.innerHTML = `
        <div class="gallery-status">
          <div class="spinner"></div>
          <h4>Extracting Images...</h4>
          <p>Please wait while we extract images from your BCF files.</p>
          <p><em>This only happens once per session.</em></p>
        </div>
      `;
    }
  }

  /**
   * Hide loading state
   */
  hideLoadingState() {
    // Loading state will be replaced by actual images or no images message
  }

  /**
   * Show error state if image extraction fails
   */
  showErrorState(errorMessage) {
    const container = document.getElementById('image-cards-container');
    const noImagesMessage = document.getElementById('no-images-message');

    if (noImagesMessage) noImagesMessage.style.display = 'none';
    this.toggleNoMatches(false);

    if (container) {
      container.style.display = 'grid';
      container.innerHTML = `
        <div class="gallery-status gallery-status-error">
          <h4>⚠️ Image Extraction Error</h4>
          <p>There was an error extracting images from your BCF files:</p>
          <p><code>${this.escapeHtml(errorMessage)}</code></p>
          <p><em>You can still use the other features of BCFSleuth.</em></p>
        </div>
      `;
    }
  }

  /**
   * List every topic from all files, including topics with no image
   * @param {Array} parsedData - Parsed BCF files
   * @returns {Array} One entry per topic, its images in the `images` array
   */
  buildTopicEntries(parsedData) {
    return parsedData.flatMap((bcfFile) => {
      const offset = this.getNumberOffset(bcfFile.topics);
      return bcfFile.topics.map((topic) => {
        const fields = this.getTopicFields(bcfFile, topic);
        fields.topicNumber = this.shiftTopicNumber(fields.topicNumber, offset);
        fields.details = this.getDetailFields(topic);
        return { ...fields, images: this.getTopicImages(topic, fields) };
      });
    });
  }

  /**
   * Some tools number a file's topics from 0, but people count from 1
   * @param {Array} topics - All parsed topics of one file
   * @returns {number} 1 when the file has a topic 0, otherwise 0
   */
  getNumberOffset(topics) {
    const startsAtZero = topics.some((topic) =>
      /^0+$/.test(String(topic.topicIndex ?? '').trim())
    );
    return startsAtZero ? 1 : 0;
  }

  /** The number plus the offset; IDs that are not plain numbers are kept */
  shiftTopicNumber(number, offset) {
    const text = String(number).trim();
    return offset && /^\d+$/.test(text) ? String(Number(text) + offset) : number;
  }

  /**
   * The topic values shown on cards, in the lightbox and in reports
   * @param {Object} bcfFile - The parsed file holding the topic
   * @param {Object} topic - The parsed topic
   * @returns {Object} Display values, with defaults for missing ones
   */
  getTopicFields(bcfFile, topic) {
    return {
      // Topic data for display
      topicGuid: topic.guid,
      // BCF 3.0 files may only carry a server-assigned ID
      topicNumber: topic.topicIndex || topic.serverAssignedId || '',
      title: topic.title || 'Untitled Topic',
      description: topic.description || '',
      status: topic.topicStatus || 'Unknown',
      priority: topic.priority || '', // Never invent a priority
      author: topic.creationAuthor || 'Unknown',
      creationDate: topic.creationDate || '',
      assignedTo: topic.assignedTo || '',
      dueDate: DateUtils.formatDate(topic.dueDate, {
        style: 'local',
        emptyValue: '',
      }),

      // Project data
      projectName: bcfFile.project.name || 'Unknown Project',
      sourceFile: bcfFile.filename || 'Unknown File',
      bcfVersion: bcfFile.version || 'Unknown',

      // Computed fields
      isOverdue: this.isOverdue(topic.dueDate),
      hasComments: topic.comments && topic.comments.length > 0,
      commentsCount: topic.comments ? topic.comments.length : 0,
      comments: topic.comments || [],
    };
  }

  /**
   * Values only the Detailed report prints; empty ones are left out of it
   * @param {Object} topic - The parsed topic
   * @returns {Object} Text values keyed by export field name
   */
  getDetailFields(topic) {
    return {
      topicType: topic.topicType || '',
      stage: topic.stage || '',
      labels: (topic.labels || []).join(', '),
      modifiedDate: topic.modifiedDate
        ? ImageViewer.formatDisplayDate(topic.modifiedDate)
        : '',
      modifiedAuthor: topic.modifiedAuthor || '',
      commentsCount: String((topic.comments || []).length),
      serverAssignedId: topic.serverAssignedId || '',
      headerFiles: CSVExporter.formatHeaderFiles(topic.headerFiles),
    };
  }

  /**
   * One entry for each viewpoint of a topic that has a snapshot
   * @param {Object} topic - The parsed topic
   * @param {Object} fields - Result of getTopicFields, copied onto each image
   * @returns {Array} Image entries, empty when the topic has no image
   */
  getTopicImages(topic, fields) {
    return (topic.viewpoints || []).flatMap((viewpoint, index) => {
      if (!viewpoint.hasImage || !viewpoint.imageData) return [];

      return {
        // Image-specific data
        imageData: viewpoint.imageData,
        imageType: viewpoint.imageType,
        viewpointGuid: viewpoint.guid,
        snapshotName: viewpoint.snapshot,
        viewpointIndex: index + 1,
        ...fields,
      };
    });
  }

  /**
   * Populate filter dropdown options based on actual data
   */
  populateFilterOptions() {
    const lists = FilterUtils.getOptionLists(this.allTopics);
    lists.created = DateUtils.listMonths(
      this.allTopics.map((topic) => topic.creationDate)
    );

    Object.entries(lists).forEach(([filter, values]) => {
      FilterUtils.updateSelectOptions(`image-${filter}-filter`, values);
    });
  }

  /**
   * Update statistics display
   */
  updateStats() {
    const uniqueProjects = new Set(
      this.allTopics.map((topic) => topic.projectName)
    ).size;
    // Topic numbers repeat between projects, so cards then name the project
    this.hasMultipleProjects = uniqueProjects > 1;

    // Update stat display elements
    document.getElementById('total-images').textContent = this.allImages.length;
    document.getElementById('total-gallery-topics').textContent =
      this.allTopics.length;
    document.getElementById('unique-projects-images').textContent =
      uniqueProjects;
  }

  /**
   * Apply current filters to the topic list
   */
  applyFilters() {
    this.filteredTopics = this.allTopics.filter((topic) =>
      this.matchesFilters(topic)
    );

    this.currentPage = 1; // Reset to first page when filters change
    this.sortTopics();
    this.renderImages();
    this.updatePaginationInfo();
  }

  /**
   * @param {Object} topic - Entry from buildTopicEntries
   * @returns {boolean} True when the topic passes every filter and the search
   */
  matchesFilters(topic) {
    const { due, created, images, search } = this.filters;
    const hasImages = topic.images.length > 0;

    return (
      FilterUtils.matchesExact(topic, this.filters) &&
      DateUtils.matchesDueFilter(topic.dueDate, due) &&
      DateUtils.matchesCreatedFilter(topic.creationDate, created) &&
      (!images || (images === 'with') === hasImages) &&
      FilterUtils.matchesSearch(topic, search)
    );
  }

  /**
   * Sort the shown topics, and list their images in the same order
   */
  sortTopics() {
    this.filteredTopics.sort((a, b) => this.compareTopics(a, b));
    this.filteredImages = this.filteredTopics.flatMap((topic) => topic.images);
  }

  /** Order of two topics for the current "Sort by" choice and direction */
  compareTopics(a, b) {
    const key = SORT_KEYS[this.sortBy] || SORT_KEYS.date;
    const order = this.compareValues(a[key], b[key]);
    if (order !== 0) return order;

    // Topic numbers repeat between projects, so each breaks the other's ties
    const tieKey = { number: 'projectName', project: 'topicNumber' }[this.sortBy];
    return tieKey
      ? String(a[tieKey]).localeCompare(String(b[tieKey]), undefined, {
          numeric: true,
        })
      : 0;
  }

  /** Order of two sort values; missing ones go last in both directions */
  compareValues(a, b) {
    if (this.sortBy === 'priority') {
      return PriorityUtils.compare(a, b, this.sortAscending);
    }
    if (!a || !b) return !a - !b;

    const order =
      this.sortBy === 'date' || this.sortBy === 'due'
        ? DateUtils.compareDates(a, b, true)
        : String(a).localeCompare(String(b), undefined, { numeric: true });
    return this.sortAscending ? order : -order;
  }

  /**
   * Set the sort direction and show it on the arrow button
   * @param {boolean} ascending - A to Z, lowest or oldest first
   */
  setSortDirection(ascending) {
    this.sortAscending = ascending;

    const button = document.getElementById('image-sort-direction');
    if (!button) return;
    const now = ascending ? 'Ascending' : 'Descending';
    const next = ascending ? 'descending' : 'ascending';
    button.textContent = ascending ? '↑' : '↓';
    button.title = `${now} (click for ${next})`;
    button.setAttribute('aria-label', `Sort order: ${now}. Switch to ${next}`);
  }

  /** Sort again and redraw from the first page */
  resort() {
    this.sortTopics();
    // Cards are looked up by their position in filteredTopics, so redraw
    this.currentPage = 1;
    this.renderImages();
  }

  /**
   * Render one card per topic
   */
  renderImages() {
    const container = document.getElementById('image-cards-container');
    const noImagesMessage = document.getElementById('no-images-message');
    const pagination = document.getElementById('image-pagination');

    if (!container) return;

    // Before the early return, so the count and buttons never go stale
    this.updateBulkActions();

    const hasTopics = this.allTopics.length > 0;
    this.toggleNoMatches(hasTopics && this.filteredTopics.length === 0);

    if (this.filteredTopics.length === 0) {
      // With nothing loaded, explain how to get topics instead
      noImagesMessage.style.display = hasTopics ? 'none' : 'block';
      container.style.display = 'none';
      pagination.style.display = 'none';
      return;
    }

    // Hide no images message and show grid
    noImagesMessage.style.display = 'none';
    container.style.display = 'grid';
    pagination.style.display = 'flex';

    // Get current page topics
    const startIndex = (this.currentPage - 1) * this.pageSize;
    const pageTopics = this.filteredTopics.slice(
      startIndex,
      startIndex + this.pageSize
    );

    container.innerHTML = pageTopics
      .map((topic, index) => this.createTopicCard(topic, startIndex + index))
      .join('');

    this.updatePaginationInfo();
    this.renderPaginationControls();
  }

  /**
   * Show or hide the "No matches" message
   * @param {boolean} show - True when the filters exclude every topic
   */
  toggleNoMatches(show) {
    const message = document.getElementById('no-image-matches');
    if (message) message.hidden = !show;

    // The counts are hidden along with the gallery, so say why it is empty
    const status = document.getElementById('image-matches-status');
    if (status) {
      status.textContent = show ? 'No topics match the current filters.' : '';
    }
  }

  /**
   * Update bulk download actions visibility and count
   */
  updateBulkActions() {
    const bulkActions = document.getElementById('image-bulk-actions');
    const bulkCount = document.getElementById('bulk-download-count');

    if (!bulkActions || !bulkCount) return;

    // Reports cover topics without images too, so they keep the bar open
    if (this.filteredTopics.length > 0) {
      bulkActions.style.display = 'block';
      bulkCount.textContent = `${this.getReportCountText()} shown`;
      const label = document.getElementById('bulk-download-label');
      if (label) label.textContent = this.getBulkDownloadLabel();
    } else {
      bulkActions.style.display = 'none';
    }
  }

  /**
   * @returns {string} - "Download Selected" while the filters or search leave
   *   some images out, otherwise "Download All"
   */
  getBulkDownloadLabel() {
    return this.filteredImages.length < this.allImages.length
      ? 'Download Selected'
      : 'Download All';
  }

  /**
   * Status, priority, assignee and dates shown under a card's title
   * @param {Object} image - Image data object
   * @returns {string} Escaped HTML
   */
  buildCardMeta(image) {
    const toClass = (value) =>
      this.escapeHtml(
        String(value)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
      );
    const field = (label, value) =>
      `<span class="card-field">${label}: ${this.escapeHtml(value)}</span>`;
    const priority = image.priority
      ? `<span class="priority-badge priority-${toClass(
          image.priority
        )}">${this.escapeHtml(image.priority)} priority</span>`
      : field('Priority', PriorityUtils.NOT_SET);
    const due = this.getDueText(image);

    const status = `<span class="card-status status-${toClass(
      image.status
    )}">${this.escapeHtml(image.status)}</span>`;

    return [
      `<div class="card-badges">${status}${priority}</div>`,
      field('Assigned To', image.assignedTo || PriorityUtils.NOT_SET),
      due ? field('Due', due) : '',
      field('Created', this.formatDisplayDate(image.creationDate)),
    ].join('');
  }

  /**
   * Create HTML for one topic's card
   * @param {Object} topic - Entry from buildTopicEntries
   * @param {number} topicIndex - Position in filteredTopics
   * @returns {string} Escaped HTML
   */
  createTopicCard(topic, topicIndex) {
    const empty = topic.images.length === 0 ? ' image-card-empty' : '';
    const heading = this.escapeHtml(this.getCardHeading(topic));
    const project = this.hasMultipleProjects
      ? `<span class="card-field card-project">Project: ${this.escapeHtml(
          topic.projectName
        )}</span>`
      : '';

    return `
      <div class="image-card${empty}" data-topic-index="${topicIndex}">
        <!-- Card Header -->
        <div class="card-header">
          <div class="card-title" title="${heading}">
            ${heading}
          </div>
          <div class="card-meta">
            ${project}${this.buildCardMeta(topic)}
          </div>
        </div>

        ${this.buildCardImage(topic)}

        <!-- Card Footer -->
        <div class="card-footer">
          <div class="card-description" title="${this.escapeHtml(
            topic.description
          )}">
            ${this.escapeHtml(topic.description || 'No description available')}
          </div>
          ${this.buildCardActions(topic)}
        </div>
      </div>
    `;
  }

  /**
   * @param {Object} topic - Entry from buildTopicEntries
   * @returns {string} "#12 Title", or the title alone for an unnumbered topic
   */
  getCardHeading(topic) {
    return topic.topicNumber
      ? `#${topic.topicNumber} ${topic.title}`
      : topic.title;
  }

  /**
   * The topic's first image and image count, or the placeholder
   * @param {Object} topic - Entry from buildTopicEntries
   * @returns {string} Escaped HTML
   */
  buildCardImage(topic) {
    const [image] = topic.images;
    if (!image) {
      const heading = this.escapeHtml(this.getCardHeading(topic));
      return `
        <button type="button" class="card-image-section" data-action="open" aria-label="No image. View details: ${heading}">
          <img src="no-image-placeholder.png" alt="" class="card-image" loading="lazy" />
          <div class="image-count-badge">No image</div>
        </button>
      `;
    }

    const safeType = /^image\/[a-z0-9.+-]+$/i.test(image.imageType)
      ? image.imageType
      : 'image/png';
    const count = topic.images.length;

    return `
      <button type="button" class="card-image-section" data-action="open">
        <img
          src="data:${safeType};base64,${this.escapeHtml(image.imageData)}"
          alt="BCF Viewpoint: ${this.escapeHtml(topic.title)}"
          class="card-image"
          loading="lazy"
        />
        <div class="image-count-badge">
          ${count} ${count === 1 ? 'image' : 'images'}
        </div>
      </button>
    `;
  }

  /**
   * View and Download buttons, both for the image shown on the card; a topic
   * with no image has nothing to download
   * @param {Object} topic - Entry from buildTopicEntries
   * @returns {string} Escaped HTML
   */
  buildCardActions(topic) {
    const hasImages = topic.images.length > 0;
    const view = hasImages ? 'View Full Size' : 'View Details';

    // Tells apart the same button on different cards for screen readers
    const project = this.hasMultipleProjects ? `, ${topic.projectName}` : '';
    const title = this.escapeHtml(this.getCardHeading(topic) + project);

    return `
      <div class="card-actions">
        <button class="card-button primary" data-action="open" aria-label="${view}: ${title}">
          <span><span aria-hidden="true">🔍</span> ${view}</span>
        </button>
        ${
          hasImages
            ? `<button class="card-button" data-action="download" aria-label="Download: ${title}">
          <span><span aria-hidden="true">💾</span> Download</span>
        </button>`
            : ''
        }
      </div>
    `;
  }

  /** Date as shown on the cards, in the lightbox and details, and in reports */
  formatDisplayDate(dateString) {
    return ImageViewer.formatDisplayDate(dateString);
  }

  /** Same as the instance method, for reports built outside the viewer */
  static formatDisplayDate(dateString) {
    return DateUtils.formatDate(dateString, {
      style: 'local',
      emptyValue: 'Unknown Date',
      errorValue: 'Invalid Date',
    });
  }

  isOverdue(dueDateString) {
    return DateUtils.isOverdue(dueDateString);
  }

  escapeHtml(text) {
    return HtmlUtils.escape(text);
  }

  getTotalPages() {
    return Math.ceil(this.filteredTopics.length / this.pageSize);
  }

  goToPage(page) {
    const totalPages = this.getTotalPages();
    this.currentPage = Math.max(1, Math.min(page, totalPages));
    this.renderImages();
  }

  updatePaginationInfo() {
    const startIndex =
      this.filteredTopics.length > 0
        ? (this.currentPage - 1) * this.pageSize + 1
        : 0;
    const endIndex = Math.min(
      this.currentPage * this.pageSize,
      this.filteredTopics.length
    );

    document.getElementById('images-showing-start').textContent = startIndex;
    document.getElementById('images-showing-end').textContent = endIndex;
    document.getElementById('images-total-filtered').textContent =
      this.filteredTopics.length;
  }

  renderPaginationControls() {
    // Simplified pagination for now - full implementation in next step
    const totalPages = this.getTotalPages();
    const labels = document.getElementById('images-page-numbers');

    if (labels) {
      labels.innerHTML = `Page ${this.currentPage} of ${totalPages}`;
    }

    this.updatePaginationButtons(totalPages);
  }

  /**
   * Disable the page buttons that have nowhere to go
   * @param {number} totalPages - Number of gallery pages
   */
  updatePaginationButtons(totalPages) {
    const [first, prev, next, last] = ['first', 'prev', 'next', 'last'].map(
      (name) => document.getElementById(`images-${name}-page`)
    );
    if (!first || !prev || !next || !last) return;

    const focused = document.activeElement;
    first.disabled = prev.disabled = this.currentPage <= 1;
    next.disabled = last.disabled = this.currentPage >= totalPages;

    // A disabled button drops focus, so hand it to the other direction
    if ([first, prev].includes(focused) && focused.disabled) next.focus();
    if ([next, last].includes(focused) && focused.disabled) prev.focus();
  }

  /**
   * Create and setup the lightbox modal for full-size image viewing
   * Includes zoom functionality and keyboard navigation
   */
  createLightbox() {
    // Check if lightbox already exists
    if (document.getElementById('bcf-image-lightbox')) {
      return;
    }


    // Create lightbox HTML structure
    const lightboxHTML = `
      <div id="bcf-image-lightbox" class="image-lightbox" role="dialog" aria-modal="true" aria-labelledby="lightbox-title">
        <div class="lightbox-overlay" data-action="close"></div>
        <div class="lightbox-content">
          <!-- Lightbox Header -->
          <div class="lightbox-header">
            <div class="lightbox-info">
              <h3 class="lightbox-title" id="lightbox-title">Image Title</h3>
              <div class="lightbox-meta" id="lightbox-meta">
                <span class="lightbox-field" id="lightbox-project" hidden></span>
                <span class="lightbox-status" id="lightbox-status">Status</span>
                <span class="lightbox-field" id="lightbox-priority">Priority</span>
                <span class="lightbox-field" id="lightbox-assignee">Assigned To</span>
                <span class="lightbox-field" id="lightbox-due">Due</span>
                <span class="lightbox-field" id="lightbox-date">Created</span>
              </div>
            </div>
            <button class="lightbox-close" data-action="close" aria-label="Close image viewer" title="Close (Esc)">
              ✕
            </button>
          </div>

          <div class="lightbox-stage">
            <!-- Image Container -->
            <div class="lightbox-image-container">
              <img id="lightbox-image" class="lightbox-image" alt="BCF Image" />
            
              <!-- Navigation Arrows -->
              <button class="lightbox-nav lightbox-prev" data-action="prev" aria-label="Previous image" title="Previous (←)">
                ‹
              </button>
              <button class="lightbox-nav lightbox-next" data-action="next" aria-label="Next image" title="Next (→)">
                ›
              </button>

              <!-- Zoom Controls -->
              <div class="lightbox-zoom-controls">
                <button data-action="zoom-in" aria-label="Zoom in" title="Zoom In (+)">🔍+</button>
                <button data-action="zoom-out" aria-label="Zoom out" title="Zoom Out (-)">🔍-</button>
                <button data-action="zoom-reset" aria-label="Reset zoom" title="Reset Zoom (0)">⌂</button>
                <button data-action="fit" aria-label="Fit to screen" title="Fit to Screen (F)">⊞</button>
              </div>
            </div>

            <!-- Image details, opened by the Details button -->
            <div class="lightbox-details" id="lightbox-details" role="region" aria-label="Image details" tabindex="0" hidden></div>
          </div>

          <!-- Image Actions -->
          <div class="lightbox-actions">
            <button class="lightbox-action-btn" data-action="download" aria-label="Download image" title="Download Image">
              💾 Download
            </button>
            <button class="lightbox-action-btn" data-action="info" aria-label="Image details" aria-expanded="false" aria-controls="lightbox-details" title="Show Image Details">
              ℹ️ Details
            </button>
            <div class="lightbox-topic-nav">
              <button type="button" class="lightbox-action-btn lightbox-topic-btn" data-action="prev-topic">
                ‹ Previous topic
              </button>
              <div class="lightbox-counter" id="lightbox-counter" aria-live="polite"></div>
              <button type="button" class="lightbox-action-btn lightbox-topic-btn" data-action="next-topic">
                Next topic ›
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    // Insert lightbox into DOM
    document.body.insertAdjacentHTML('beforeend', lightboxHTML);
    this.bindLightboxActions();
    ZoomUtils.enablePan(document.getElementById('lightbox-image'));

    // Setup keyboard navigation
    this.setupLightboxKeyboard();

    // Initialize zoom properties
    this.currentZoom = 1;
    this.minZoom = 0.1;
    this.maxZoom = 5;
    this.zoomStep = 0.2;
  }

  /**
   * Handle lightbox control clicks with one listener on the lightbox element.
   * Called only when the lightbox is created, so reopening it never stacks
   * listeners.
   */
  bindLightboxActions() {
    const lightbox = document.getElementById('bcf-image-lightbox');
    if (!lightbox) return;

    const actions = {
      close: () => this.closeLightbox(),
      prev: () => this.navigateLightbox(-1),
      next: () => this.navigateLightbox(1),
      'prev-topic': () => this.navigateLightboxTopic(-1),
      'next-topic': () => this.navigateLightboxTopic(1),
      'zoom-in': () => this.zoomImage('in'),
      'zoom-out': () => this.zoomImage('out'),
      'zoom-reset': () => this.resetZoom(),
      fit: () => this.fitToScreen(),
      download: () => this.downloadCurrentImage(),
      info: () => this.toggleImageInfo(),
    };

    lightbox.addEventListener('click', (e) => {
      const actionEl = e.target.closest('[data-action]');
      if (actionEl) actions[actionEl.dataset.action]?.();
    });
  }

  /**
   * Setup keyboard navigation and mouse wheel zoom for the lightbox
   * Supports: Esc (close), Arrow keys (navigate), +/- (zoom), F (fit), 0 (reset), Mouse wheel (zoom)
   */
  setupLightboxKeyboard() {
    document.addEventListener('keydown', (e) => this.handleLightboxKeydown(e));

    // passive: false allows preventDefault()
    document.addEventListener('wheel', (e) => this.handleLightboxWheel(e), {
      passive: false,
    });
  }

  /**
   * @returns {HTMLElement|null} The image lightbox if it is open
   */
  getOpenLightbox() {
    const lightbox = document.getElementById('bcf-image-lightbox');
    return lightbox?.classList.contains('active') ? lightbox : null;
  }

  /**
   * Keyboard shortcuts while the lightbox is open
   * @param {KeyboardEvent} e
   */
  handleLightboxKeydown(e) {
    const lightbox = this.getOpenLightbox();
    if (!lightbox) return;
    // Leave browser shortcuts such as Ctrl+F, Ctrl+plus and Ctrl+0 alone
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    if (e.key === 'Escape') {
      this.closeLightbox();
      return;
    }
    if (e.key === 'Tab') {
      FocusUtils.trapTab(e, lightbox);
      return;
    }

    const shortcuts = {
      ArrowLeft: () => this.navigateLightbox(-1),
      ArrowRight: () => this.navigateLightbox(1),
      '+': () => this.zoomImage('in'),
      '=': () => this.zoomImage('in'),
      '-': () => this.zoomImage('out'),
      0: () => this.resetZoom(),
      f: () => this.fitToScreen(),
      F: () => this.fitToScreen(),
    };
    if (!Object.hasOwn(shortcuts, e.key)) return;

    e.preventDefault();
    shortcuts[e.key]();
  }

  /**
   * Zoom with the mouse wheel while the pointer is over the image
   * @param {WheelEvent} e
   */
  handleLightboxWheel(e) {
    if (e.ctrlKey || e.metaKey) return; // browser zoom
    const imageContainer = this.getOpenLightbox()?.querySelector(
      '.lightbox-image-container'
    );
    if (!imageContainer) return;

    const rect = imageContainer.getBoundingClientRect();
    const isOverImage =
      e.clientX >= rect.left &&
      e.clientX <= rect.right &&
      e.clientY >= rect.top &&
      e.clientY <= rect.bottom;
    if (!isOverImage) return;

    e.preventDefault();

    // deltaY is negative for wheel up
    this.zoomImage(e.deltaY < 0 ? 'in' : 'out');
  }

  /**
   * Open the lightbox on a topic, at its first image
   * @param {number} topicIndex - Position in filteredTopics
   */
  openLightbox(topicIndex) {
    const lightbox = document.getElementById('bcf-image-lightbox');
    if (!lightbox || !this.filteredTopics[topicIndex]) return;

    this.lightboxTopicIndex = topicIndex;
    this.showLightboxTopic();

    // Remember what opened the lightbox, so closing can return focus to it
    if (!lightbox.classList.contains('active')) {
      this.lightboxOpener = document.activeElement;
    }

    // Show lightbox
    lightbox.classList.add('active');
    document.body.style.overflow = 'hidden'; // Prevent background scrolling
    lightbox.querySelector('.lightbox-close')?.focus();
  }

  /** @returns {Object|undefined} The topic the lightbox is showing */
  getLightboxTopic() {
    return this.filteredTopics[this.lightboxTopicIndex];
  }

  /** @returns {Object|undefined} Its shown image; none for a topic without */
  getLightboxImage() {
    return this.getLightboxTopic()?.images[this.lightboxImageIndex];
  }

  /** Fill the header for the current topic and show its first image */
  showLightboxTopic() {
    const topic = this.getLightboxTopic();
    const hasImages = topic.images.length > 0;

    document.getElementById('lightbox-title').textContent =
      this.getCardHeading(topic);

    const status = document.getElementById('lightbox-status');
    status.textContent = topic.status;
    status.className = `lightbox-status status-${topic.status
      .toLowerCase()
      .replace(/\s+/g, '-')}`;
    this.updateLightboxMeta(topic);

    document.querySelector(
      '#bcf-image-lightbox [data-action="download"]'
    ).disabled = !hasImages;
    document
      .querySelectorAll('#bcf-image-lightbox .lightbox-topic-btn')
      .forEach((button) => {
        button.disabled = this.filteredTopics.length < 2;
      });

    this.displayLightboxImage(0);
  }

  /**
   * Show one image of the current topic, or the placeholder if it has none
   * @param {number} imageIndex - Index in the topic's images
   */
  displayLightboxImage(imageIndex) {
    this.lightboxImageIndex = imageIndex;
    const topic = this.getLightboxTopic();
    const image = this.getLightboxImage();

    const element = document.getElementById('lightbox-image');
    element.src = image
      ? `data:${image.imageType};base64,${image.imageData}`
      : 'no-image-placeholder.png';
    element.alt = image ? `BCF Image: ${topic.title}` : 'No image';

    const position = image
      ? `Image ${imageIndex + 1} of ${topic.images.length}`
      : 'No image';
    document.getElementById('lightbox-counter').textContent = `${position} · Topic ${
      this.lightboxTopicIndex + 1
    } of ${this.filteredTopics.length}`;

    if (DetailsPanel.isOpen(document.getElementById('lightbox-details'))) {
      this.renderImageInfo();
    }

    // Reset zoom when changing images
    this.resetZoom();

    // Update navigation button states
    this.updateNavigationButtons();
  }

  /**
   * Step through the current topic's images, wrapping at the ends
   * @param {number} direction - -1 for previous, 1 for next
   */
  navigateLightbox(direction) {
    const count = this.getLightboxTopic()?.images.length;
    if (!count || count < 2) return;

    this.displayLightboxImage(
      (this.lightboxImageIndex + direction + count) % count
    );
  }

  /**
   * Move to another of the shown topics, wrapping at the ends
   * @param {number} direction - -1 for previous, 1 for next
   */
  navigateLightboxTopic(direction) {
    const count = this.filteredTopics.length;
    if (count < 2) return;

    this.lightboxTopicIndex =
      (this.lightboxTopicIndex + direction + count) % count;
    this.showLightboxTopic();
  }

  /**
   * Show the image arrows only when the topic has more than one image
   */
  updateNavigationButtons() {
    const single = (this.getLightboxTopic()?.images.length || 0) < 2;
    document
      .querySelectorAll('#bcf-image-lightbox .lightbox-nav')
      .forEach((button) => {
        button.style.display = single ? 'none' : 'flex';
      });
  }

  /**
   * Close the lightbox
   */
  closeLightbox() {

    const lightbox = document.getElementById('bcf-image-lightbox');
    if (lightbox) {
      lightbox.classList.remove('active');
    }

    // Restore background scrolling
    document.body.style.overflow = '';

    // Reset zoom
    this.resetZoom();
    this.setImageInfoOpen(false);

    this.lightboxOpener?.focus();
    this.lightboxOpener = null;
  }

  /**
   * Zoom image in lightbox
   * @param {string} direction - 'in' or 'out'
   */
  zoomImage(direction) {
    const lightboxImage = document.getElementById('lightbox-image');
    if (!lightboxImage) return;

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

    ZoomUtils.apply(lightboxImage, this.currentZoom);
  }

  /**
   * Reset zoom to 100%
   */
  resetZoom() {
    const lightboxImage = document.getElementById('lightbox-image');
    if (!lightboxImage) return;

    this.currentZoom = 1;
    ZoomUtils.reset(lightboxImage);
  }

  /**
   * Fit image to screen
   */
  fitToScreen() {
    const lightboxImage = document.getElementById('lightbox-image');
    // Scoped by ID: the chart lightbox in index.html uses the same class names
    const container = document.querySelector(
      '#bcf-image-lightbox .lightbox-image-container'
    );
    if (!lightboxImage || !container) return;

    // Calculate zoom to fit
    const containerRect = container.getBoundingClientRect();

    // offsetWidth/Height ignore the current zoom transform
    const scaleX = (containerRect.width * 0.9) / lightboxImage.offsetWidth;
    const scaleY = (containerRect.height * 0.9) / lightboxImage.offsetHeight;
    const scale = Math.min(scaleX, scaleY, 1); // Don't zoom beyond 100%

    this.currentZoom = scale;
    ZoomUtils.apply(lightboxImage, scale);
  }

  /**
   * Download the currently displayed image
   */
  downloadCurrentImage() {
    const image = this.getLightboxImage();
    if (image) this.downloadImage(this.filteredImages.indexOf(image));
  }

  /**
   * Fill the line under the lightbox title, after the status badge
   * @param {Object} image - Topic entry
   */
  updateLightboxMeta(image) {
    const notSet = PriorityUtils.NOT_SET;
    const due = this.getDueText(image);
    const project = document.getElementById('lightbox-project');
    project.hidden = !this.hasMultipleProjects;
    project.textContent = `Project: ${image.projectName}`;

    const dueElement = document.getElementById('lightbox-due');
    dueElement.hidden = !due;
    dueElement.textContent = `Due: ${due}`;

    document.getElementById('lightbox-priority').textContent = `Priority: ${
      image.priority || notSet
    }`;
    document.getElementById('lightbox-assignee').textContent = `Assigned To: ${
      image.assignedTo || notSet
    }`;
    document.getElementById('lightbox-date').textContent = `Created: ${
      this.formatDisplayDate(image.creationDate)
    }`;
  }

  /**
   * Due date as shown in the lightbox
   * @param {Object} image - Image data object
   * @returns {string} '' for a BCF 2.0 topic with no due date, as that
   *   version has no due date field
   */
  getDueText(image) {
    return ImageViewer.getDueText(image);
  }

  /** Same as the instance method, for reports built outside the viewer */
  static getDueText(image) {
    if (image.dueDate) return image.dueDate;
    return image.bcfVersion === '2.0' ? '' : PriorityUtils.NOT_SET;
  }

  /**
   * Show or hide the details of the current image inside the lightbox
   */
  toggleImageInfo() {
    const panel = document.getElementById('lightbox-details');
    const open = !DetailsPanel.isOpen(panel);
    if (open) this.renderImageInfo();
    this.setImageInfoOpen(open);
    this.resetZoom(); // the picture area changed size
  }

  /**
   * @param {boolean} open - True to show the details panel
   */
  setImageInfoOpen(open) {
    const panel = document.getElementById('lightbox-details');
    const button = document.querySelector(
      '#bcf-image-lightbox [data-action="info"]'
    );
    if (panel && button) DetailsPanel.setOpen(panel, button, open);
  }

  /**
   * Fill the details panel for the current topic and image
   */
  renderImageInfo() {
    const image = this.getLightboxTopic();
    const panel = document.getElementById('lightbox-details');
    if (!image || !panel) return;

    DetailsPanel.render(panel, [
      ['Topic', image.title],
      ['Number', image.topicNumber],
      ['Status', image.status],
      ['Priority', image.priority || PriorityUtils.NOT_SET],
      ['Assigned To', image.assignedTo || PriorityUtils.NOT_SET],
      ['Due', this.getDueText(image)],
      ['Author', image.author],
      ['Created', this.formatDisplayDate(image.creationDate)],
      ['Project', image.projectName],
      ['Source', image.sourceFile],
      ['BCF Version', image.bcfVersion],
      ['Topic GUID', image.topicGuid],
      ['Viewpoint', this.getLightboxImage()?.viewpointIndex],
      ['Comments', image.commentsCount],
    ]);
  }

  // This method is now implemented above in the complete lightbox section
  // Remove this placeholder method entirely

  /** A topic's images, or one placeholder entry so a report still shows it */
  getTopicEntries(topic) {
    return topic.images.length
      ? topic.images
      : [{ ...topic, ...PLACEHOLDER_IMAGE }];
  }

  /** Each topic's card image or placeholder, for the Grid and Summary layouts */
  getReportEntries() {
    return this.filteredTopics.map((topic) => this.getTopicEntries(topic)[0]);
  }

  /**
   * @param {string} layout - 'grid', 'detailed' or 'summary'
   * @returns {number} Images the layout prints, placeholders not counted
   */
  getReportImageCount(layout) {
    return layout === 'detailed'
      ? this.filteredImages.length
      : this.filteredTopics.filter((topic) => topic.images.length).length;
  }

  /** "3 topics and 1 image", for the topics now shown */
  getReportCountText(imageCount = this.filteredImages.length) {
    const count = (total, noun) => `${total} ${noun}${total === 1 ? '' : 's'}`;
    return `${count(this.filteredTopics.length, 'topic')} and ${count(
      imageCount,
      'image'
    )}`;
  }

  /**
   * Download individual image with intelligent filename
   * @param {number} imageIndex - Index of image in filteredImages array
   * @param {Object} [options]
   * @param {boolean} [options.announce] - False to skip the success message, so a
   *   bulk download does not stack one message per image
   */
  downloadImage(imageIndex, { announce = true } = {}) {

    // Validate image index
    if (imageIndex < 0 || imageIndex >= this.filteredImages.length) {
      console.error('Invalid image index for download:', imageIndex);
      this.app.showUserFeedback('Error: Invalid image selected for download', 'error');
      return;
    }

    const image = this.filteredImages[imageIndex];

    try {
      // Generate intelligent filename
      const filename = this.generateImageFilename(image);

      // Create download blob from base64 data
      const byteCharacters = atob(image.imageData);
      const byteNumbers = new Array(byteCharacters.length);

      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }

      const byteArray = new Uint8Array(byteNumbers);
      const blob = new Blob([byteArray], { type: image.imageType });

      FileUtils.downloadBlob(blob, filename);

      if (announce) {
        this.app.showUserFeedback(`Downloaded: ${filename}`, 'success');
      }
    } catch (error) {
      console.error('Error downloading image:', error);
      this.app.showUserFeedback('Error downloading image: ' + error.message, 'error');
    }
  }

  /**
   * Generate intelligent filename for image download
   * Format: ProjectName_TopicTitle_ViewpointN_Date.extension
   * @param {Object} image - Image data object
   * @returns {string} - Generated filename
   */
  generateImageFilename(image) {
    // Clean and format components
    const projectName = PDFUtils.sanitizeFilename(image.projectName || 'BCF');
    const topicTitle = PDFUtils.sanitizeFilename(image.title || 'Topic');
    const viewpointIndex = image.viewpointIndex || '1';
    const date = DateUtils.getDateStamp(); // YYYY-MM-DD

    // Determine file extension from MIME type
    const extension = this.getFileExtensionFromMimeType(image.imageType);

    // Construct filename with intelligent truncation
    let filename = `${projectName}_${topicTitle}_View${viewpointIndex}_${date}.${extension}`;

    // Ensure filename isn't too long (Windows has 260 char limit for full path)
    if (filename.length > 100) {
      const truncatedTitle = PDFUtils.sanitizeFilename(
        image.title.substring(0, 30) || 'Topic'
      );
      filename = `${projectName}_${truncatedTitle}_View${viewpointIndex}_${date}.${extension}`;
    }

    return filename;
  }

  /**
   * Number a filename that has already been used, so a ZIP entry never replaces
   * another. Compared ignoring case, because Windows would overwrite on extract.
   * @param {string} filename - Wanted name, with extension
   * @param {Set<string>} usedNames - Lower-cased names taken so far; updated
   * @returns {string} - The name, with _2, _3, ... before the extension if needed
   */
  makeUniqueFilename(filename, usedNames) {
    const dot = filename.lastIndexOf('.');
    let candidate = filename;
    for (let copy = 2; usedNames.has(candidate.toLowerCase()); copy++) {
      candidate = `${filename.slice(0, dot)}_${copy}${filename.slice(dot)}`;
    }

    usedNames.add(candidate.toLowerCase());
    return candidate;
  }

  /**
   * Get file extension from MIME type
   * @param {string} mimeType - MIME type (e.g., 'image/png')
   * @returns {string} - File extension (e.g., 'png')
   */
  getFileExtensionFromMimeType(mimeType) {
    const mimeToExt = {
      'image/png': 'png',
      'image/jpeg': 'jpg',
      'image/gif': 'gif',
      'image/bmp': 'bmp',
      'image/webp': 'webp',
    };

    return mimeToExt[mimeType] || 'png';
  }

  /**
   * Download all filtered images as individual files
   */
  async downloadAllImages() {

    if (this.filteredImages.length === 0) {
      this.app.showUserFeedback('No images to download. None of the topics shown has one.', 'warning');
      return;
    }

    // Confirm bulk download with time warning
    let timeEstimate = '';
    if (this.filteredImages.length > 50) {
      const estimatedMinutes = Math.ceil(this.filteredImages.length / 60); // Roughly 1 image per second
      timeEstimate = `\n⏱️ Estimated time: ${estimatedMinutes}+ minutes`;
    }

    const confirmMessage =
      `Download ${this.filteredImages.length} images as separate files?` +
      `\n\n⚠️ This downloads each image individually and may take a while for large collections.` +
      timeEstimate +
      `\n\n💡 Tip: Use "Download as ZIP" for faster bulk downloads.` +
      `\n\nContinue with individual downloads?`;

    const confirmed = await DialogUtils.confirm({
      title: 'Download images',
      message: confirmMessage,
      confirmLabel: this.getBulkDownloadLabel(),
    });
    if (!confirmed) {
      return;
    }

    // Show progress feedback
    this.showDownloadProgress(0, this.filteredImages.length);

    // Download images with delay to prevent browser blocking
    this.downloadImagesSequentially(0, this.beginDownloadRun());
  }

  /**
   * Download images one by one with progress feedback
   * @param {number} currentIndex - Current image index being downloaded
   * @param {{cancelled: boolean}} run - Cancel token from beginDownloadRun()
   */
  downloadImagesSequentially(currentIndex, run) {
    // Cancel has already hidden the progress overlay; stop without a success message
    if (run.cancelled) {
      return;
    }

    if (currentIndex >= this.filteredImages.length) {
      // All downloads complete
      this.hideDownloadProgress();
      this.app.showUserFeedback(
        `Downloaded ${this.filteredImages.length} images successfully!`,
        'success'
      );
      return;
    }

    // Update progress
    this.updateDownloadProgress(currentIndex + 1, this.filteredImages.length);

    try {
      // Download current image
      this.downloadImage(currentIndex, { announce: false });

      // Continue with next image after short delay
      setTimeout(() => {
        this.downloadImagesSequentially(currentIndex + 1, run);
      }, 500); // 500ms delay between downloads
    } catch (error) {
      console.error(`Error downloading image ${currentIndex + 1}:`, error);
      // Continue with next image even if one fails
      setTimeout(() => {
        this.downloadImagesSequentially(currentIndex + 1, run);
      }, 500);
    }
  }

  /**
   * Validate and confirm ZIP download request
   * @returns {Promise<boolean>} - True if download should proceed, false if cancelled
   */
  async validateZipDownload() {
    if (this.filteredImages.length === 0) {
      this.app.showUserFeedback('No images to download. None of the topics shown has one.', 'warning');
      return false;
    }

    // Check if JSZip is available
    if (typeof JSZip === 'undefined') {
      this.app.showUserFeedback(
        'ZIP functionality requires JSZip library. Please ensure it is loaded.'
      , 'error');
      return false;
    }

    // Confirm ZIP download
    const zipSizeMB = Math.ceil((this.filteredImages.length * 500) / 1024); // Rough estimate: 500KB per image
    const confirmMessage =
      `Create ZIP archive with ${this.filteredImages.length} images?` +
      `\n\n📦 This will create a single ZIP file (estimated size: ~${zipSizeMB}MB)` +
      `\n✅ Much faster than downloading individual files` +
      `\n\nProceed with ZIP creation?`;

    return DialogUtils.confirm({
      title: 'Create ZIP archive',
      message: confirmMessage,
      confirmLabel: 'Create ZIP',
    });
  }

  /**
   * Create ZIP archive and add all images to it
   * @param {{cancelled: boolean}} run - Cancel token from beginDownloadRun()
   * @returns {Object} - JSZip object with images added (partial if cancelled)
   */
  async createZipWithImages(run) {
    // Create new ZIP archive
    const zip = new JSZip();
    const imagesFolder = zip.folder('BCF_Images');
    const filenames = this.getImageFilenames(this.filteredImages);

    // Add each image to ZIP
    for (let i = 0; i < this.filteredImages.length; i++) {
      if (run.cancelled) {
        break;
      }

      const image = this.filteredImages[i];

      // Update progress
      this.updateDownloadProgress(
        i + 1,
        this.filteredImages.length,
        'Adding images to ZIP...'
      );

      // Convert base64 to binary for ZIP
      const binaryData = atob(image.imageData);
      imagesFolder.file(filenames[i], binaryData, { binary: true });

      // Small delay to keep UI responsive
      if (i % 10 === 0) {
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
    }

    return zip;
  }

  /**
   * Generate ZIP file and trigger download
   * @param {Object} zip - JSZip object with images
   * @param {{cancelled: boolean}} run - Cancel token from beginDownloadRun()
   */
  async generateAndDownloadZip(zip, run) {
    // Update progress
    this.updateDownloadProgress(
      this.filteredImages.length,
      this.filteredImages.length,
      'Generating ZIP file...'
    );

    // Generate ZIP file
    const zipBlob = await zip.generateAsync({
      type: 'blob',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
    });

    // Generate ZIP filename
    const projectName = this.getCommonProjectName(this.filteredImages);
    const date = DateUtils.getDateStamp();
    const zipFilename = `${projectName}_BCF_Images_${date}.zip`;

    // Compression cannot be interrupted, so check the token before saving
    if (run.cancelled) {
      return;
    }

    FileUtils.downloadBlob(zipBlob, zipFilename);

    // Hide progress and show success
    this.hideDownloadProgress();
    this.app.showUserFeedback(`ZIP archive downloaded: ${zipFilename}`, 'success');
  }

  /**
   * Download filtered images as ZIP archive
   */
  async downloadImagesAsZip() {

    // Validate download request
    if (!(await this.validateZipDownload())) {
      return;
    }

    const run = this.beginDownloadRun();
    try {
      // Show progress
      this.showDownloadProgress(
        0,
        this.filteredImages.length,
        'Creating ZIP archive...'
      );

      // Create ZIP with all images
      const zip = await this.createZipWithImages(run);
      if (run.cancelled) {
        return;
      }

      // Generate and download ZIP
      await this.generateAndDownloadZip(zip, run);
    } catch (error) {
      console.error('Error creating ZIP archive:', error);
      this.hideDownloadProgress();
      this.app.showUserFeedback('Error creating ZIP archive: ' + error.message, 'error');
    }
  }

  /**
   * File name of each image, as "Download as ZIP" writes them. Repeated names
   * are numbered in image order.
   * @param {Array<Object>} images - Images in download order
   * @returns {string[]} - One name per image
   */
  getImageFilenames(images) {
    const usedNames = new Set();

    return images.map((image) =>
      this.makeUniqueFilename(this.generateImageFilename(image), usedNames)
    );
  }

  /**
   * Download a text-only Markdown report of the topics now shown
   */
  generateMarkdownReport() {
    if (this.filteredTopics.length === 0) {
      this.app.showUserFeedback(
        'No topics to report. Please check your filters.', 'warning'
      );
      return;
    }

    try {
      const topics = this.getMarkdownTopics();
      const content = MarkdownReport.build({
        note: this.getMarkdownNote(),
        header: this.getMarkdownHeader(topics.length),
        filters: this.getActiveFilters(),
        topics,
      });
      const filename = `${this.getCommonProjectName()}_BCF_Report_${DateUtils.getDateStamp()}.md`;

      FileUtils.downloadBlob(
        new Blob([content], { type: 'text/markdown;charset=utf-8' }),
        filename
      );
      this.app.showUserFeedback(`Downloaded: ${filename}`, 'success');
    } catch (error) {
      console.error('Error generating Markdown report:', error);
      this.app.showUserFeedback(
        'Error generating Markdown report: ' + error.message, 'error'
      );
    }
  }

  /** How to get the pictures, or nothing when there are none */
  getMarkdownNote() {
    if (!this.filteredImages.length) return '';

    return (
      'Images are not included in this file. To get them, use ' +
      '"Download as ZIP" with the same filters and sort order. The image ' +
      'names listed below match a ZIP downloaded on the same day.'
    );
  }

  /**
   * The topics now shown, in the current sort order
   * @returns {Array<Object>} - Topics as MarkdownReport.buildTopic takes them
   */
  getMarkdownTopics() {
    // filteredImages lists each topic's images in this same order
    const names = this.getImageFilenames(this.filteredImages);
    let next = 0;

    return this.filteredTopics.map((topic) => {
      const report = TopicMarkdown.fromData(topic);
      if (topic.topicNumber) {
        report.fields.unshift({
          key: 'topicNumber',
          label: 'Number',
          value: String(topic.topicNumber),
        });
      }
      report.imageNames = names.slice(next, (next += topic.images.length));
      return report;
    });
  }

  /**
   * @param {number} topicCount - Topics in the report
   * @returns {Array<{label: string, value: string}>} - Report summary lines
   */
  getMarkdownHeader(topicCount) {
    const versions = new Set(this.filteredTopics.map((t) => t.bcfVersion));

    return [
      { label: 'Project', value: this.getProjectDisplayName() },
      { label: 'Exported', value: DateUtils.toLocalDay(new Date()) },
      { label: 'BCF Version', value: [...versions].sort().join(', ') },
      { label: 'Topics', value: String(topicCount) },
      { label: 'Images', value: String(this.filteredImages.length) },
    ];
  }

  /**
   * The filters and search in use, worded as on screen
   * @returns {Array<{label: string, value: string}>}
   */
  getActiveFilters() {
    return Object.entries(this.filters)
      .filter(([, value]) => value)
      .map(([key, value]) => {
        const control = document.getElementById(`image-${key}-filter`);
        const shown = control?.selectedOptions?.[0]?.textContent.trim();

        return { label: FILTER_LABELS[key], value: shown || value };
      });
  }

  /**
   * Get the project name as written in the BCF file, for report text
   * @returns {string} - Project name or 'Mixed Projects'
   */
  getProjectDisplayName() {
    const projectNames = [
      ...new Set(this.filteredTopics.map((topic) => topic.projectName)),
    ];

    return projectNames.length === 1 ? projectNames[0] : 'Mixed Projects';
  }

  /**
   * Get common project name for a filename
   * @param {Array<Object>} [items] - Topics or images the file holds
   * @returns {string} - Project name or 'Mixed_Projects'
   */
  getCommonProjectName(items = this.filteredTopics) {
    const projectNames = [...new Set(items.map((item) => item.projectName))];

    if (projectNames.length === 1) {
      return PDFUtils.sanitizeFilename(projectNames[0]);
    } else {
      return 'Mixed_Projects';
    }
  }

  /**
   * Show download progress indicator as a modal dialog. Focus moves to Cancel,
   * Escape cancels and Tab stays inside until it is hidden.
   * @param {number} current - Current progress count
   * @param {number} total - Total items
   * @param {string} message - Progress message
   */
  showDownloadProgress(current, total, message = 'Downloading...') {
    // Remove existing progress if any
    this.hideDownloadProgress();

    const progressHTML = `
      <div id="download-progress" class="download-progress-overlay" role="dialog" aria-modal="true" aria-labelledby="download-progress-title">
        <div class="download-progress-modal">
          <h3 id="download-progress-title">Download Progress</h3>
          <div class="progress-bar" role="progressbar" aria-label="Download progress" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${current}">
            <div class="progress-fill" style="width: ${
              (current / total) * 100
            }%"></div>
          </div>
          <div class="progress-text">
            ${this.escapeHtml(message)} (${current}/${total})
          </div>
          <button class="btn btn-secondary" data-download-cancel>
            Cancel
          </button>
        </div>
      </div>
    `;

    this.progressOpener = document.activeElement;
    document.body.insertAdjacentHTML('beforeend', progressHTML);
    const overlay = document.getElementById('download-progress');
    const cancelButton = overlay.querySelector('[data-download-cancel]');
    cancelButton.addEventListener('click', () => this.cancelDownload());

    // On the document, so keys still arrive after a click on dialog text
    // has moved focus to the body
    this.progressKeyHandler = (e) => {
      if (e.key === 'Escape') this.cancelDownload();
      else if (e.key === 'Tab') FocusUtils.trapTab(e, overlay);
    };
    document.addEventListener('keydown', this.progressKeyHandler);
    cancelButton.focus();
  }

  /**
   * Update download progress
   * @param {number} current - Current progress count
   * @param {number} total - Total items
   * @param {string} message - Progress message
   */
  updateDownloadProgress(current, total, message = 'Downloading...') {
    const overlay = document.getElementById('download-progress');
    const progressBar = overlay?.querySelector('.progress-bar');
    const progressFill = overlay?.querySelector('.progress-fill');
    const progressText = overlay?.querySelector('.progress-text');

    progressBar?.setAttribute('aria-valuemax', total);
    progressBar?.setAttribute('aria-valuenow', current);

    if (progressFill) {
      progressFill.style.width = `${(current / total) * 100}%`;
    }

    if (progressText) {
      progressText.textContent = `${message} (${current}/${total})`;
    }
  }

  /**
   * Hide download progress indicator and return focus to the element that had
   * it before the progress dialog opened. Does nothing if none is showing.
   */
  hideDownloadProgress() {
    const progress = document.getElementById('download-progress');
    if (!progress) return;

    progress.remove();
    document.removeEventListener('keydown', this.progressKeyHandler);
    this.progressOpener?.focus();
    this.progressOpener = null;
  }

  /**
   * Start a bulk download run and return its cancel token. Each run has its own
   * token, so a run that was cancelled keeps its state after a new run starts.
   * @returns {{cancelled: boolean, lastYield: number}} - Token the run's loops check
   */
  beginDownloadRun() {
    this.activeDownloadRun = { cancelled: false, lastYield: performance.now() };
    return this.activeDownloadRun;
  }

  /**
   * Give the browser a chance to repaint the progress overlay and handle a
   * Cancel click, then stop the run if it was cancelled. Report building is
   * otherwise one long task. Without a delay it only yields every 100ms, since
   * background tabs slow timers to once a second.
   * @param {{cancelled: boolean, lastYield: number}} run - Token from beginDownloadRun()
   * @param {number} [delay=0] - Milliseconds to wait; any delay forces a yield
   * @returns {Promise<void>}
   * @throws {Error} - If the run was cancelled
   */
  async checkpoint(run, delay = 0) {
    if (delay || performance.now() - run.lastYield >= 100) {
      await new Promise((resolve) => setTimeout(resolve, delay));
      run.lastYield = performance.now();
    }
    if (run.cancelled) {
      throw new Error('Download cancelled');
    }
  }

  /**
   * Cancel the active bulk download run and hide its progress overlay
   */
  cancelDownload() {
    if (this.activeDownloadRun) {
      this.activeDownloadRun.cancelled = true;
    }
    this.hideDownloadProgress();
  }

  /**
   * Generate PDF report with images and metadata - Simplified Version
   */
  async generatePDFReport() {

    if (this.filteredTopics.length === 0) {
      this.app.showUserFeedback('No topics to include in PDF report. Please check your filters.', 'warning');
      return;
    }

    // Check if jsPDF constructor is available (same as analytics)
    if (
      typeof window.jspdf === 'undefined' ||
      typeof window.jspdf.jsPDF !== 'function'
    ) {
      console.error('jsPDF library not found');
      this.app.showUserFeedback(
        'PDF functionality requires jsPDF library. Please refresh the page and try again.'
      , 'error');
      return;
    }

    // Show simplified layout options (without grouping checkboxes)
    const layout = await this.showSimplePDFLayoutDialog();
    if (!layout) {
      return; // User cancelled
    }

    const layouts = layout === 'all' ? REPORT_LAYOUTS : [layout];
    const run = this.beginDownloadRun();
    try {
      // Show progress
      this.showDownloadProgress(
        0,
        this.getReportEntries().length,
        'Generating PDF report...'
      );

      const filenames = [];
      for (const name of layouts) {
        // Lets the overlay paint, and spaces out consecutive downloads
        await this.checkpoint(run, filenames.length ? 500 : 50);
        filenames.push(await this.savePDFReport(name, run));
      }

      // Hide progress and show success
      this.hideDownloadProgress();
      this.showReportsGenerated('PDF report', filenames);
    } catch (error) {
      if (run.cancelled) {
        return;
      }
      console.error('Error generating PDF report:', error);
      this.hideDownloadProgress();
      this.app.showUserFeedback('Error generating PDF report: ' + error.message, 'error');
    }
  }

  /**
   * Build one PDF layout and download it
   * @param {string} layout - 'grid', 'detailed' or 'summary'
   * @param {{cancelled: boolean}} run - Token from beginDownloadRun()
   * @returns {Promise<string>} - Name of the saved file
   * @throws {Error} - If the layout is not recognized or the run was cancelled
   */
  async savePDFReport(layout, run) {
    const builders = {
      grid: () => this.generateGridPDFReport(run),
      detailed: () => this.generateDetailedPDFReport(run),
      summary: () => this.generateSummaryPDFReport(run),
    };
    if (!builders[layout]) {
      throw new Error('Invalid layout choice');
    }
    const pdf = await builders[layout]();
    PDFUtils.addPageNumbers(pdf);

    const filename = PDFUtils.generatePDFFilename(
      this.getCommonProjectName(),
      layout,
      DateUtils.getDateStamp()
    );
    await this.checkpoint(run, 20); // last chance to cancel before saving
    pdf.save(filename);
    return filename;
  }

  /**
   * Success message naming the file, or the number of files for "All 3"
   * @param {string} kind - 'PDF report' or 'Word document'
   * @param {string[]} filenames - Saved files
   */
  showReportsGenerated(kind, filenames) {
    const what =
      filenames.length > 1
        ? `${filenames.length} ${kind}s generated`
        : `${kind} generated: ${filenames[0]}`;
    this.app.showUserFeedback(what, 'success');
  }

  /**
   * Generate Word document report with images and metadata
   * Loads the docx library first if this is the first Word export
   */
  async generateWordReport() {

    if (this.filteredTopics.length === 0) {
      this.app.showUserFeedback('No topics to include in Word report. Please check your filters.', 'warning');
      return;
    }

    if (!(await WordUtils.loadDocxForExport(this.app))) {
      return;
    }

    // Show layout options
    const layout = await this.showWordLayoutDialog();
    if (!layout) {
      return; // User cancelled
    }

    const layouts = layout === 'all' ? REPORT_LAYOUTS : [layout];
    const run = this.beginDownloadRun();
    try {
      // Show progress
      this.showDownloadProgress(
        0,
        this.getReportEntries().length,
        'Generating Word document...'
      );

      const filenames = [];
      for (const name of layouts) {
        // Lets the overlay paint, and spaces out consecutive downloads
        await this.checkpoint(run, filenames.length ? 500 : 50);
        filenames.push(await this.saveWordReport(name, run));
        if (run.cancelled) {
          return;
        }
      }

      // Hide progress and show success
      this.hideDownloadProgress();
      this.showReportsGenerated('Word document', filenames);
    } catch (error) {
      if (run.cancelled) {
        return;
      }
      console.error('Error generating Word document:', error);
      this.hideDownloadProgress();
      this.app.showUserFeedback('Error generating Word document: ' + error.message, 'error');
    }
  }

  /**
   * Build one Word layout and download it
   * @param {string} layout - 'grid', 'detailed' or 'summary'
   * @param {{cancelled: boolean}} run - Token from beginDownloadRun()
   * @returns {Promise<string>} - Name of the file
   * @throws {Error} - If the layout is not recognized or the run was cancelled
   */
  async saveWordReport(layout, run) {
    const wordDoc = await this.generateWordDocumentForLayout(layout, run);
    const filename = this.generateWordFilename(layout);
    await this.checkpoint(run, 20); // last chance to cancel before packing
    await WordUtils.downloadDocument(wordDoc, filename, run);
    return filename;
  }

  /**
   * Build the Word document for the chosen layout
   * @param {string} layout - 'grid', 'detailed' or 'summary'
   * @param {{cancelled: boolean}} run - Token from beginDownloadRun()
   * @returns {Promise<Document>} - docx Document
   * @throws {Error} - If the layout is not recognized
   */
  async generateWordDocumentForLayout(layout, run) {
    switch (layout) {
      case 'grid':
        return await this.generateGridWordReport(run);
      case 'detailed':
        return await this.generateDetailedWordReport(run);
      case 'summary':
        return await this.generateSummaryWordReport(run);
      default:
        throw new Error('Invalid layout choice');
    }
  }

  /**
   * Show Word document layout selection dialog
   * Similar to PDF dialog but tailored for Word document features
   * @returns {Promise<string|null>} - Selected layout or null if cancelled
   */
  showWordLayoutDialog() {
    return new Promise((resolve) => {
      const dialogHTML = `
      <div id="word-layout-dialog" class="pdf-layout-dialog" role="dialog" aria-modal="true" aria-labelledby="word-layout-title">
        <div class="pdf-dialog-overlay" data-dialog-cancel></div>
        <div class="pdf-dialog-content">
          <div class="pdf-dialog-header">
            <h2 id="word-layout-title">Word Document Layout</h2>
            <button class="pdf-dialog-close" aria-label="Close" data-dialog-cancel>✕</button>
          </div>
          
          <div class="pdf-layout-options">
            <div class="pdf-layout-option" data-layout="grid">
              <div class="pdf-option-icon" aria-hidden="true">📋</div>
              <h3>Image Grid Table</h3>
              <p>Editable table, 4 topics per page, captioned with title, status, priority, assignee and due date.</p>
              <div class="pdf-option-details">Best for: Editable project documentation</div>
            </div>
            
            <div class="pdf-layout-option" data-layout="detailed">
              <div class="pdf-option-icon" aria-hidden="true">📖</div>
              <h3>Detailed Report</h3>
              <p>1 topic per page: main image, all details and comments, then any other images.</p>
              <div class="pdf-option-details">Best for: Detailed analysis and editing</div>
            </div>
            
            <div class="pdf-layout-option" data-layout="summary">
              <div class="pdf-option-icon" aria-hidden="true">📊</div>
              <h3>Executive Summary</h3>
              <p>Cover page with statistics, then 2 topics per page with key fields.</p>
              <div class="pdf-option-details">Best for: Management presentations</div>
            </div>
            <div class="pdf-layout-option" data-layout="all">
              <div class="pdf-option-icon" aria-hidden="true">📚</div>
              <h3>All 3 Reports</h3>
              <p>Grid, Detailed and Summary, downloaded as three separate files.</p>
              <div class="pdf-option-details">Best for: Getting every format at once</div>
            </div>
          </div>

          <div class="pdf-dialog-footer">
            <div class="pdf-image-count">${this.getReportCountText()}. Grid and Summary show each topic's first image; Detailed shows them all.</div>
            <button class="btn btn-secondary" data-dialog-cancel>Cancel</button>
          </div>
        </div>
      </div>
    `;

      document.body.insertAdjacentHTML('beforeend', dialogHTML);

      // Store resolve function for layout selection
      window.wordLayoutResolve = resolve;
      this.bindDialogCancel('word-layout-dialog', resolve, 'wordLayoutResolve');
      this.bindLayoutOptions('word-layout-dialog', (layout) =>
        this.selectWordLayout(layout)
      );
      this.focusLayoutDialog('word-layout-dialog');
    });
  }

  /**
   * Move focus into a newly inserted layout dialog, remembering the element
   * to give it back to. While it is open, Escape cancels and Tab stays inside.
   * @param {string} dialogId - Dialog element ID
   */
  focusLayoutDialog(dialogId) {
    this.dialogOpener = document.activeElement;
    const dialog = document.getElementById(dialogId);
    if (!dialog) return;
    const closeButton = dialog.querySelector('.pdf-dialog-close');

    // On the document, so keys still arrive after a click on dialog text
    // has moved focus to the body
    this.dialogKeyHandler = (e) => {
      if (e.key === 'Escape') closeButton.click();
      else if (e.key === 'Tab') FocusUtils.trapTab(e, dialog);
    };
    document.addEventListener('keydown', this.dialogKeyHandler);
    closeButton.focus();
  }

  /**
   * Remove a layout dialog and return focus to the element that opened it
   * @param {string} dialogId - Dialog element ID
   */
  closeLayoutDialog(dialogId) {
    document.getElementById(dialogId)?.remove();
    document.removeEventListener('keydown', this.dialogKeyHandler);
    this.dialogOpener?.focus();
    this.dialogOpener = null;
  }

  /**
   * Wire cancel controls ([data-dialog-cancel]) of a layout dialog so they
   * close it and resolve its pending promise with null
   * @param {string} dialogId - Dialog element ID
   * @param {Function} resolve - Promise resolver to call with null
   * @param {string} resolveKey - window property holding the pending resolver
   */
  bindDialogCancel(dialogId, resolve, resolveKey) {
    const dialog = document.getElementById(dialogId);
    if (!dialog) return;
    dialog.querySelectorAll('[data-dialog-cancel]').forEach((el) => {
      el.addEventListener('click', () => {
        this.closeLayoutDialog(dialogId);
        delete window[resolveKey];
        resolve(null);
      });
    });
  }

  /**
   * Wire the layout tiles ([data-layout]) of a layout dialog. The tiles hold
   * headings and paragraphs, which a <button> may not contain, so they get
   * button semantics and Enter/Space handling here instead.
   * @param {string} dialogId - Dialog element ID
   * @param {Function} onSelect - Called with the chosen layout name
   */
  bindLayoutOptions(dialogId, onSelect) {
    const dialog = document.getElementById(dialogId);
    if (!dialog) return;
    dialog.querySelectorAll('[data-layout]').forEach((el) => {
      el.setAttribute('role', 'button');
      el.setAttribute('tabindex', '0');
      el.addEventListener('click', () => onSelect(el.dataset.layout));
      el.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault(); // Space would otherwise scroll the dialog
        onSelect(el.dataset.layout);
      });
    });
  }

  /**
   * Handle Word layout selection
   * @param {string} layout - Selected layout type
   */
  selectWordLayout(layout) {

    this.closeLayoutDialog('word-layout-dialog');

    if (window.wordLayoutResolve) {
      window.wordLayoutResolve(layout);
      delete window.wordLayoutResolve;
    }
  }

  /**
   * Generate grid layout Word document (images in table format)
   * Updated for docx 9 API
   * @returns {Object} - Word document object
   */
  async generateGridWordReport(run) {

    // UPDATED: docx 9 API structure
    const {
      Document,
      Packer,
      Paragraph,
      TextRun,
      Table,
      TableRow,
      TableCell,
      ImageRun,
      AlignmentType,
      HeadingLevel,
      WidthType,
    } = window.docx;

    // Create document with enhanced metadata for docx 9
    const doc = new Document({
      title: `BCF Image Grid Report - ${this.getCommonProjectName()}`,
      description: `Generated by BCFSleuth - ${this.getReportCountText(this.getReportImageCount('grid'))}`,
      creator: 'BCFSleuth',
      sections: [
        WordUtils.createNumberedSection(await this.createWordGridContent(run)),
      ],
    });

    return doc;
  }

  /**
   * Generate detailed layout Word document (one image per section)
   * Updated for docx 9 API
   * @returns {Object} - Word document object
   */
  async generateDetailedWordReport(run) {

    const {
      Document,
      Packer,
      Paragraph,
      TextRun,
      ImageRun,
      AlignmentType,
      HeadingLevel,
    } = window.docx;

    const doc = new Document({
      title: `BCF Detailed Image Report - ${this.getCommonProjectName()}`,
      description: `Generated by BCFSleuth - ${this.getReportCountText()}`,
      creator: 'BCFSleuth',
      sections: [
        WordUtils.createNumberedSection(await this.createWordDetailedContent(run)),
      ],
    });

    return doc;
  }

  /**
   * Generate summary layout Word document (executive summary format)
   * Updated for docx 9 API
   * @returns {Object} - Word document object
   */
  async generateSummaryWordReport(run) {

    const {
      Document,
      Packer,
      Paragraph,
      TextRun,
      Table,
      TableRow,
      TableCell,
      ImageRun,
      AlignmentType,
      HeadingLevel,
    } = window.docx;

    const doc = new Document({
      title: `BCF Executive Summary - ${this.getCommonProjectName()}`,
      description: `Generated by BCFSleuth - ${this.getReportCountText(this.getReportImageCount('summary'))}`,
      creator: 'BCFSleuth',
      sections: [
        WordUtils.createNumberedSection(await this.createWordSummaryContent(run)),
      ],
    });

    return doc;
  }

  /**
   * Create Word document content for grid layout
   * @returns {Array} - Array of Word document elements
   */
  async createWordGridContent(run) {
    const { HeadingLevel } = window.docx;

    return [
      ...this.buildWordCover('grid'),
      WordUtils.createTextParagraph(
        'Image Grid',
        { bold: true, size: 24 },
        { heading: HeadingLevel.HEADING_1, pageBreakBefore: true }
      ),
      await this.buildWordGridTable(run),
    ];
  }

  /**
   * Build the 2-column table of images for the grid layout
   * @returns {Table} - docx Table holding every filtered image
   */
  async buildWordGridTable(run) {
    const { Table, TableRow, TableCell, WidthType, HeightRule, TableLayoutType } =
      window.docx;

    // Create table with images (2 columns)
    const tableRows = [];
    const entries = this.getReportEntries();

    for (let i = 0; i < entries.length; i += 2) {
      await this.checkpoint(run);

      const [leftCell, rightCell] = await this.createWordImagePairCells(
        entries[i],
        entries[i + 1]
      );

      // Half a page each (in twips), so two rows and no more fit on a page
      const row = new TableRow({
        height: { value: 6300, rule: HeightRule.ATLEAST },
        cantSplit: true,
        children: [
          new TableCell({
            children: leftCell,
            width: { size: 50, type: WidthType.PERCENTAGE },
          }),
          new TableCell({
            children: rightCell,
            width: { size: 50, type: WidthType.PERCENTAGE },
          }),
        ],
      });

      tableRows.push(row);

      // Update progress
      this.updateDownloadProgress(
        i + 1,
        entries.length,
        'Creating Word table...'
      );
    }

    return new Table({
      rows: tableRows,
      width: { size: 100, type: WidthType.PERCENTAGE },
      // Fixed halves of the text width, so a long title wraps instead of
      // squeezing the other column
      columnWidths: [4513, 4513],
      layout: TableLayoutType.FIXED,
    });
  }

  /**
   * Create the cell contents for a left/right pair of images
   * @param {Object} leftImage - Image for the left cell
   * @param {Object} [rightImage] - Image for the right cell; an empty paragraph if missing
   * @returns {Promise<Array[]>} - [left cell paragraphs, right cell paragraphs]
   */
  async createWordImagePairCells(leftImage, rightImage) {
    const { Paragraph } = window.docx;

    const leftCell = await this.createWordImageCell(leftImage);
    const rightCell = rightImage
      ? await this.createWordImageCell(rightImage)
      : [new Paragraph({ text: '' })];

    return [leftCell, rightCell];
  }

  /**
   * Grid caption line: status, priority, assignee, due date and, with more
   * than one project loaded, the project; values only. No due value for a
   * BCF 2.0 topic without one.
   * @param {Object} image - Image data
   * @returns {Array<{text: string, color?: string}>} - Text runs in print order
   */
  getGridCaption(image) {
    const labels = ['Status:', 'Priority:', 'Assigned To:', 'Due:'];
    if (this.hasMultipleProjects) labels.push('Project:');

    return this.getReportFields(image)
      .filter((field) => labels.includes(field.label))
      .flatMap(({ value, color }, index) => [
        ...(index ? [{ text: ' | ' }] : []),
        { text: value, color },
      ]);
  }

  /**
   * Create Word image cell content for grid layout
   * Updated for docx 9 API with improved image handling
   * @param {Object} image - Image data
   * @returns {Array} - Array of paragraph elements
   */
  async createWordImageCell(image) {
    const { AlignmentType } = window.docx;
    const { width, height } = await this.loadPDFImageDimensions(
      image.imageType,
      image.imageData,
      280,
      210
    );

    return [
      WordUtils.createImageParagraphWithFallback(
        image,
        { width: Math.round(width), height: Math.round(height) },
        { before: 120 }, // keeps the picture off the table border
        'Word cell'
      ),
      // Add image metadata with enhanced styling
      WordUtils.createTextParagraph(
        this.getCardHeading(image),
        { bold: true, size: 18, color: '2563eb' }, // Primary blue color
        {
          alignment: AlignmentType.CENTER,
          spacing: { before: 200, after: 100 }, // Add spacing
        }
      ),
      WordUtils.createSegmentParagraph(
        this.getGridCaption(image),
        { size: 16, color: '64748b' }, // Secondary gray color
        { alignment: AlignmentType.CENTER, spacing: { after: 200 } }
      ),
    ];
  }

  /**
   * Create Word document content for detailed layout
   * @returns {Promise<Array>} - Cover, then one section per topic
   */
  async createWordDetailedContent(run) {
    const elements = this.buildWordCover('detailed');
    const total = this.filteredTopics.length;

    for (const [i, topic] of this.filteredTopics.entries()) {
      await this.checkpoint(run);
      this.updateDownloadProgress(i + 1, total, 'Creating detailed sections...');
      elements.push(...(await this.buildDetailedTopicSection(topic)));
    }

    return elements;
  }

  /**
   * One topic's section: page break, title, every image, details and comments
   * @param {Object} topic - Entry from buildTopicEntries
   * @returns {Promise<Array>} - Word document elements
   */
  async buildDetailedTopicSection(topic) {
    const { Paragraph, PageBreak, HeadingLevel } = window.docx;

    return [
      // Each topic starts its own page, after the cover
      new Paragraph({ children: [new PageBreak()] }),
      WordUtils.createTextParagraph(
        this.getCardHeading(topic),
        { bold: true, size: 24, color: '2563eb' },
        { heading: HeadingLevel.HEADING_1, spacing: { before: 200, after: 300 } }
      ),
      await this.buildDetailedWordMainImage(topic),
      WordUtils.createTextParagraph(
        'Topic Details',
        { bold: true, size: 20, color: '374151' },
        { heading: HeadingLevel.HEADING_2, spacing: { before: 300, after: 200 } }
      ),
      ...this.buildDetailedMetadataParagraphs(topic),
      ...this.buildWordCommentParagraphs(topic),
      ...(await this.buildAdditionalWordImages(topic)),
      WordUtils.createTextParagraph('', {}, { spacing: { after: 300 } }),
    ];
  }

  /** A picture paragraph scaled to fit the given bounds */
  async buildWordPicture(entry, maxWidth, maxHeight) {
    const { width, height } = await this.loadPDFImageDimensions(
      entry.imageType,
      entry.imageData,
      maxWidth,
      maxHeight
    );

    return WordUtils.createImageParagraphWithFallback(
      entry,
      { width: Math.round(width), height: Math.round(height) },
      { before: 120, after: 120 },
      'Word document'
    );
  }

  /** The card image, or the placeholder, above a topic's details */
  buildDetailedWordMainImage(topic) {
    return this.buildWordPicture(this.getTopicEntries(topic)[0], 400, 300);
  }

  /**
   * The images after the first, two across
   * @param {Object} topic - Entry from buildTopicEntries
   * @returns {Promise<Array>} - Heading and table; empty with one image or none
   */
  async buildAdditionalWordImages(topic) {
    const images = topic.images.slice(1);
    if (!images.length) return [];

    const { HeadingLevel, Table, TableRow, TableCell, TableBorders } = window.docx;
    const { WidthType, TableLayoutType, Paragraph } = window.docx;
    const rows = [];

    for (let i = 0; i < images.length; i += 2) {
      const cells = [];
      for (const image of [images[i], images[i + 1]]) {
        cells.push(
          new TableCell({
            children: [
              image
                ? await this.buildWordPicture(image, 280, 210)
                : new Paragraph({ text: '' }),
            ],
          })
        );
      }
      rows.push(new TableRow({ cantSplit: true, children: cells }));
    }

    return [
      WordUtils.createTextParagraph(
        'Additional Images',
        { bold: true, size: 20, color: '374151' },
        { heading: HeadingLevel.HEADING_2, keepNext: true, spacing: { before: 300 } }
      ),
      new Table({
        rows,
        width: { size: 100, type: WidthType.PERCENTAGE },
        columnWidths: [4513, 4513],
        layout: TableLayoutType.FIXED,
        borders: TableBorders.NONE,
      }),
    ];
  }

  /**
   * Build one Word paragraph per detail field of a topic
   * @param {Object} topic - Entry from buildTopicEntries
   * @returns {Array} - One paragraph per detail line
   */
  buildDetailedMetadataParagraphs(topic) {
    return this.getDetailedMetadataItems(topic).map(({ label, value, color }) =>
      WordUtils.createSegmentParagraph(
        [{ text: `${label} ` }, { text: value, color }],
        { size: 20, color: '1f2937' },
        { spacing: { after: 100 } }
      )
    );
  }

  /**
   * Create Word document content for summary layout: cover page, then two
   * images per page with their key fields.
   * @returns {Array} - Array of Word document elements
   */
  async createWordSummaryContent(run) {
    const elements = this.buildWordCover('summary');
    const entries = this.getReportEntries();
    const total = entries.length;

    for (let i = 0; i < total; i++) {
      await this.checkpoint(run);
      this.updateDownloadProgress(i + 1, total, 'Creating summary pages...');

      if (i % 2 === 0) {
        elements.push(this.buildSummaryWordPageHeader(i, total));
      }
      elements.push(
        ...(await this.buildSummaryWordImageSection(entries[i]))
      );
    }

    return elements;
  }

  /**
   * "Entries 1-2" heading that starts each summary page
   * @param {number} index - Index of the first image on the page
   * @param {number} total - Number of images in the report
   * @returns {Paragraph} - docx Paragraph
   */
  buildSummaryWordPageHeader(index, total) {
    const { HeadingLevel } = window.docx;

    return WordUtils.createTextParagraph(
      index + 1 < total
        ? `Entries ${index + 1}-${index + 2}`
        : `Entry ${index + 1}`,
      { bold: true, size: 24 },
      { heading: HeadingLevel.HEADING_1, pageBreakBefore: true, keepNext: true }
    );
  }

  /**
   * Title, picture and key fields of one summary image. The title and picture
   * are kept with what follows, so a caption stays with its image.
   * @param {Object} image - Image data
   * @returns {Promise<Array>} - docx Paragraphs
   */
  async buildSummaryWordImageSection(image) {
    const { HeadingLevel } = window.docx;
    const fitted = await this.loadPDFImageDimensions(
      image.imageType,
      image.imageData,
      520,
      260
    );
    const size = {
      width: Math.round(fitted.width),
      height: Math.round(fitted.height),
    };
    return [
      WordUtils.createTextParagraph(
        this.getCardHeading(image),
        { bold: true, size: 22, color: '2563eb' },
        {
          heading: HeadingLevel.HEADING_2,
          keepNext: true,
          spacing: { before: 120, after: 80 },
        }
      ),
      WordUtils.createImageParagraphWithFallback(
        image,
        size,
        { after: 80 },
        'Word document',
        { keepNext: true }
      ),
      WordUtils.createSegmentParagraph(
        this.getSummaryFieldLine(image),
        { size: 18, color: '374151' },
        { keepLines: true, spacing: { after: 80 } }
      ),
    ];
  }

  /**
   * "Comments" label and one paragraph per comment, oldest first
   * @param {Object} image - Image data
   * @returns {Array} - docx Paragraphs; empty if the topic has no comments
   */
  buildWordCommentParagraphs(image) {
    if (!image.comments.length) return [];

    return [
      WordUtils.createTextParagraph(
        'Comments',
        { bold: true, size: 18 },
        { keepNext: true, spacing: { after: 40 } }
      ),
      ...DateUtils.sortCommentsByDate([...image.comments]).map(
        (comment, index) => this.buildWordCommentParagraph(comment, index + 1)
      ),
    ];
  }

  /** "Comment 2 | Author (date) | Status: Open", status only if it has one */
  getCommentHeading(comment, number) {
    const heading = `Comment ${number} | ${comment.author || 'Unknown'} (${this.formatDisplayDate(
      comment.date
    )})`;

    return comment.status ? `${heading} | Status: ${comment.status}` : heading;
  }

  /**
   * One comment: its heading, then the text with its line breaks
   * @param {Object} comment - Parsed comment
   * @param {number} number - 1 for the oldest
   * @returns {Paragraph} - docx Paragraph
   */
  buildWordCommentParagraph(comment, number) {
    const { Paragraph, TextRun } = window.docx;
    const heading = this.getCommentHeading(comment, number);
    const lines = String(comment.comment || '')
      .split(/\r?\n/)
      .map((line) => new TextRun({ text: line, break: 1, size: 18 }));

    return new Paragraph({
      children: [new TextRun({ text: heading, bold: true, size: 18 }), ...lines],
      keepLines: true,
      indent: { left: 240 },
      spacing: { after: 80 },
    });
  }

  /**
   * Word cover page, with the same information and wording as the PDF cover
   * (the statistics lines come from the same PDFUtils formatter)
   * @param {string} layout - 'grid', 'detailed' or 'summary'
   * @returns {Array} - Cover paragraphs
   */
  buildWordCover(layout) {
    const { HeadingLevel, AlignmentType } = window.docx;
    const line = (text, size = 24, spacing = { after: 200 }, run = {}) =>
      WordUtils.createTextParagraph(
        text,
        { size, ...run },
        { alignment: AlignmentType.CENTER, spacing }
      );
    const stats = this.getCoverStatistics(layout);
    const statistics = stats
      ? [
          line('Project Statistics', 28, { after: 300 }, { bold: true }),
          ...PDFUtils.formatCoverStatistics(stats).map((text) => line(text, 22)),
        ]
      : [];

    return [
      WordUtils.createTextParagraph(
        `BCF ${COVER_TITLES[layout]}`,
        { bold: true, size: 48 },
        {
          heading: HeadingLevel.TITLE,
          alignment: AlignmentType.CENTER,
          spacing: { before: 1800, after: 600 },
        }
      ),
      line(`Project: ${this.getProjectDisplayName()}`, 32, { after: 400 }),
      line(`Generated: ${new Date().toLocaleDateString()}`),
      line(`Total Topics: ${this.filteredTopics.length}`),
      line(`Total Images: ${this.getReportImageCount(layout)}`, 24, {
        after: 800,
      }),
      ...statistics,
      line('Generated by BCFSleuth', 20, { before: 1200 }, { italics: true }),
    ];
  }

  /**
   * Statistics printed on a layout's cover; the grid cover has none
   * @param {string} layout - 'grid', 'detailed' or 'summary'
   * @returns {Object|null} - Statistics from calculateReportStatistics()
   */
  getCoverStatistics(layout) {
    return layout === 'grid' ? null : this.calculateReportStatistics();
  }

  /**
   * Generate Word document filename
   * @param {string} layout - Layout type
   * @returns {string} - Word document filename
   */
  generateWordFilename(layout) {
    const projectName = PDFUtils.sanitizeFilename(this.getCommonProjectName());
    const date = DateUtils.getDateStamp();
    const layoutName = layout.charAt(0).toUpperCase() + layout.slice(1);

    return `${projectName}_BCF_${layoutName}_Report_${date}.docx`;
  }

  /**
   * Show simplified PDF layout selection dialog (no grouping options)
   * @returns {Promise<string|null>} - Selected layout or null if cancelled
   */
  showSimplePDFLayoutDialog() {
    return new Promise((resolve) => {
      const dialogHTML = `
      <div id="pdf-layout-dialog" class="pdf-layout-dialog" role="dialog" aria-modal="true" aria-labelledby="pdf-layout-title">
        <div class="pdf-dialog-overlay" data-dialog-cancel></div>
        <div class="pdf-dialog-content">
          <div class="pdf-dialog-header">
            <h2 id="pdf-layout-title">PDF Report Layout</h2>
            <button class="pdf-dialog-close" aria-label="Close" data-dialog-cancel>✕</button>
          </div>
          
          <div class="pdf-layout-options">
            <div class="pdf-layout-option" data-layout="grid">
              <div class="pdf-option-icon" aria-hidden="true">📋</div>
              <h3>Image Grid</h3>
              <p>4 topics per page, captioned with title, status, priority, assignee and due date.</p>
              <div class="pdf-option-details">Best for: Quick visual reference</div>
            </div>
            
            <div class="pdf-layout-option" data-layout="detailed">
              <div class="pdf-option-icon" aria-hidden="true">📖</div>
              <h3>Detailed Report</h3>
              <p>1 topic per page: main image, all details and comments, then any other images.</p>
              <div class="pdf-option-details">Best for: Professional documentation</div>
            </div>
            
            <div class="pdf-layout-option" data-layout="summary">
              <div class="pdf-option-icon" aria-hidden="true">📊</div>
              <h3>Executive Summary</h3>
              <p>Cover page with statistics, then 2 topics per page with key fields.</p>
              <div class="pdf-option-details">Best for: Management reporting</div>
            </div>
            <div class="pdf-layout-option" data-layout="all">
              <div class="pdf-option-icon" aria-hidden="true">📚</div>
              <h3>All 3 Reports</h3>
              <p>Grid, Detailed and Summary, downloaded as three separate files.</p>
              <div class="pdf-option-details">Best for: Getting every format at once</div>
            </div>
          </div>

          <div class="pdf-dialog-footer">
            <div class="pdf-image-count">${this.getReportCountText()}. Grid and Summary show each topic's first image; Detailed shows them all.</div>
            <button class="btn btn-secondary" data-dialog-cancel>Cancel</button>
          </div>
        </div>
      </div>
    `;

      document.body.insertAdjacentHTML('beforeend', dialogHTML);

      // Store resolve function for layout selection
      window.pdfLayoutResolve = resolve;
      this.bindDialogCancel('pdf-layout-dialog', resolve, 'pdfLayoutResolve');
      this.bindLayoutOptions('pdf-layout-dialog', (layout) =>
        this.selectSimplePDFLayout(layout)
      );
      this.focusLayoutDialog('pdf-layout-dialog');
    });
  }

  /**
   * Handle simplified PDF layout selection (no grouping options)
   * @param {string} layout - Selected layout type
   */
  selectSimplePDFLayout(layout) {

    this.closeLayoutDialog('pdf-layout-dialog');

    if (window.pdfLayoutResolve) {
      window.pdfLayoutResolve(layout);
      delete window.pdfLayoutResolve;
    }
  }

  /**
   * Generate grid layout PDF (4 images per page)
   * @returns {jsPDF} - PDF document
   */
  async generateGridPDFReport(run) {
    const jsPDF = window.jspdf.jsPDF;
    const pdf = new jsPDF('portrait', 'mm', 'a4');
    const images = this.getReportEntries();
    const imagesPerPage = 4; // 2 x 2 grid

    this.addPDFCoverPage(pdf, COVER_TITLES.grid);

    for (let i = 0; i < images.length; i += imagesPerPage) {
      await this.checkpoint(run);
      pdf.addPage();
      this.updateDownloadProgress(i + 1, images.length, 'Creating grid pages...');
      if (i === 0) this.addGridPageHeader(pdf);
      await this.addGridPageImages(pdf, images.slice(i, i + imagesPerPage));
    }

    return pdf;
  }

  /**
   * "Image Grid" heading and separator line on the first grid page
   * @param {jsPDF} pdf - PDF document
   */
  addGridPageHeader(pdf) {
    const pageWidth = pdf.internal.pageSize.getWidth();
    const margin = 15;

    pdf.setFontSize(14);
    pdf.setFont('helvetica', 'bold');
    pdf.text('Image Grid', pageWidth / 2, margin + 5, { align: 'center' });

    pdf.setLineWidth(0.5);
    pdf.line(margin, margin + 9, pageWidth - margin, margin + 9);
  }

  /**
   * Place up to four images on the current page, two per row, each captioned
   * with its title, status, priority, assignee and due date
   * @param {jsPDF} pdf - PDF document
   * @param {Array} pageImages - Images for this page
   * @returns {Promise<void>}
   */
  async addGridPageImages(pdf, pageImages) {
    const margin = 15;
    const gap = 8;
    const top = margin + 14;
    const width = (pdf.internal.pageSize.getWidth() - 2 * margin - gap) / 2;
    const height =
      (pdf.internal.pageSize.getHeight() - top - margin - gap) / 2;

    for (const [j, image] of pageImages.entries()) {
      const box = {
        x: margin + (j % 2) * (width + gap),
        y: top + Math.floor(j / 2) * (height + gap),
        width,
        height,
      };
      await this.drawPDFImageCard(pdf, image, box, {
        caption: this.getGridCaption(image),
        titleSize: 9,
        captionSize: 8,
        captionColor: [100, 116, 139],
        align: 'center',
        titleFirst: false,
      });
    }
  }

  /**
   * One captioned image inside a box. The image takes the height the title and
   * caption leave, so no text is cut off.
   * @param {jsPDF} pdf - PDF document
   * @param {Object} image - Image data
   * @param {{x: number, y: number, width: number, height: number}} box - In mm
   * @param {Object} style - caption, titleSize, captionSize, captionColor,
   *   align ('left' or 'center') and titleFirst (title above the image)
   * @returns {Promise<void>}
   */
  async drawPDFImageCard(pdf, image, box, style) {
    const title = this.measurePDFText(
      pdf, this.getCardHeading(image), box.width, style.titleSize, 'bold'
    );
    const caption = this.measurePDFText(
      pdf, style.caption, box.width, style.captionSize, 'normal'
    );
    const gap = 3;
    const maxImageHeight =
      box.height - title.height - caption.height - 2 * gap;
    const imageY = style.titleFirst ? box.y + title.height + gap : box.y;

    // Top-aligned, so the text below follows the picture rather than the box
    const used = await this.drawPDFImage(
      pdf, image, box.x, imageY, box.width, maxImageHeight, { alignTop: true }
    );
    const titleY = style.titleFirst ? box.y : imageY + used + gap;
    const captionY = style.titleFirst
      ? imageY + used + gap
      : titleY + title.height + gap;

    this.drawPDFTextBlock(pdf, title, box, titleY, style.align, [37, 99, 235]);
    this.drawPDFTextBlock(
      pdf, caption, box, captionY, style.align, style.captionColor
    );
  }

  /**
   * Wrap text for a given font and work out the height it needs
   * @param {jsPDF} pdf - PDF document
   * @param {string|Array<{text: string, color?: string}>} text - Text, or
   *   colored runs, to wrap
   * @param {number} width - Available width in mm
   * @param {number} size - Font size in points
   * @param {string} weight - 'bold' or 'normal'
   * @returns {{lines: Array, size: number, weight: string, lineHeight: number, height: number}}
   */
  measurePDFText(pdf, text, width, size, weight) {
    pdf.setFontSize(size);
    pdf.setFont('helvetica', weight);
    const lines = Array.isArray(text)
      ? PDFUtils.wrapSegmentsForPDF(pdf, text, width)
      : PDFUtils.wrapTextForPDF(pdf, text, width);
    const lineHeight = size * 0.3528 * 1.2; // points to mm, with leading

    return { lines, size, weight, lineHeight, height: lines.length * lineHeight };
  }

  /**
   * Draw a block measured by measurePDFText
   * @param {jsPDF} pdf - PDF document
   * @param {Object} block - Result of measurePDFText
   * @param {{x: number, width: number}} box - Horizontal position
   * @param {number} y - Top of the block
   * @param {string} align - 'left' or 'center'
   * @param {number[]} color - RGB
   */
  drawPDFTextBlock(pdf, block, box, y, align, color) {
    const x = align === 'center' ? box.x + box.width / 2 : box.x;

    pdf.setFontSize(block.size);
    pdf.setFont('helvetica', block.weight);
    pdf.setTextColor(...color);
    block.lines.forEach((line, index) => {
      const lineY = y + index * block.lineHeight;

      if (Array.isArray(line)) {
        PDFUtils.drawSegmentLine(pdf, line, x, lineY, {
          align,
          baseline: 'top',
        });
      } else {
        pdf.text(line, x, lineY, { align, baseline: 'top' });
      }
    });
    pdf.setTextColor(0, 0, 0);
  }

  /**
   * Initialize PDF document with cover page
   * @param {string} reportType - Type of report for cover page
   * @param {Object} [stats] - Statistics to print on the cover page
   * @returns {Object} - Initialized jsPDF object
   */
  initializePDFDocument(reportType, stats = null, imageCount) {
    const jsPDF = window.jspdf.jsPDF;
    const pdf = new jsPDF('portrait', 'mm', 'a4');

    this.addPDFCoverPage(pdf, reportType, stats, imageCount);

    return pdf;
  }

  /**
   * Add the cover page for the images currently shown
   * @param {Object} pdf - jsPDF document object
   * @param {string} reportType - Type of report for the title
   * @param {Object} [stats] - Statistics to print below the counts
   */
  addPDFCoverPage(
    pdf,
    reportType,
    stats = null,
    imageCount = this.getReportImageCount('grid')
  ) {
    PDFUtils.addStandardizedCoverPage(
      pdf,
      reportType,
      imageCount,
      this.getProjectDisplayName(),
      stats,
      this.filteredTopics.length
    );
  }

  /**
   * Add each topic's pages to the PDF with progress tracking
   * @param {Object} pdf - jsPDF document object
   * @param {Array} topics - Topics in report order
   */
  async addDetailedPagesWithProgress(pdf, topics, run) {
    for (const [i, topic] of topics.entries()) {
      await this.checkpoint(run);
      pdf.addPage();
      this.updateDownloadProgress(i + 1, topics.length, 'Adding detailed pages...');
      await this.addDetailedTopicPage(pdf, topic);
    }
  }

  /**
   * Add summary pages to PDF with progress tracking (2 images per page)
   * @param {Object} pdf - jsPDF document object
   * @param {Array} imagesToUse - Array of images to process
   */
  async addSummaryPagesWithProgress(pdf, imagesToUse, run) {
    const total = imagesToUse.length;

    for (let i = 0; i < total; i += 2) {
      await this.checkpoint(run);
      pdf.addPage();
      this.updateDownloadProgress(i + 1, total, 'Creating summary pages...');

      pdf.setFontSize(14);
      pdf.setFont('helvetica', 'bold');
      pdf.text(
        i + 1 < total ? `Entries ${i + 1}-${i + 2}` : `Entry ${i + 1}`,
        15,
        15
      );

      await this.addSummaryImagesToPage(pdf, imagesToUse.slice(i, i + 2));
    }
  }

  /**
   * Add up to two images to a summary page, one above the other
   * @param {Object} pdf - jsPDF document object
   * @param {Array} pageImages - Images for this page
   * @returns {Promise<void>}
   */
  async addSummaryImagesToPage(pdf, pageImages) {
    const margin = 15;
    const gap = 8;
    const top = margin + 7;
    const width = pdf.internal.pageSize.getWidth() - 2 * margin;
    const height =
      (pdf.internal.pageSize.getHeight() - top - margin - gap) / 2;

    for (const [j, image] of pageImages.entries()) {
      const box = { x: margin, y: top + j * (height + gap), width, height };
      await this.drawPDFImageCard(pdf, image, box, {
        caption: this.getSummaryFieldLine(image),
        titleSize: 11,
        captionSize: 9,
        captionColor: [55, 65, 81],
        align: 'left',
        titleFirst: true,
      });
    }
  }

  /**
   * The key fields of a summary image on one line. PDF and Word both use it.
   * @param {Object} image - Image data
   * @returns {Array<{text: string, color?: string}>} - Text runs in print order
   */
  getSummaryFieldLine(image) {
    return this.getReportFields(image)
      .filter(
        ({ label }) =>
          SUMMARY_FIELD_LABELS.includes(label) ||
          (label === 'Project:' && this.hasMultipleProjects)
      )
      .flatMap(({ label, value, color }, index) => [
        { text: `${index ? '  |  ' : ''}${label} ` },
        { text: value, color },
      ]);
  }

  /**
   * Add header section to detailed PDF page
   * @param {Object} pdf - jsPDF document object
   * @param {Object} topic - Entry from buildTopicEntries
   * @param {number} margin - Page margin
   * @param {number} maxLineWidth - Maximum line width for text
   * @returns {number} - Current Y position after header
   */
  addDetailedPageHeader(pdf, topic, margin, maxLineWidth) {
    // Page header with text wrapping for long titles
    pdf.setFontSize(16);
    pdf.setFont('helvetica', 'bold');

    const wrappedTitle = PDFUtils.wrapTextForPDF(
      pdf,
      this.getCardHeading(topic),
      maxLineWidth
    );
    let currentY = margin;

    wrappedTitle.forEach((line, index) => {
      pdf.text(line, margin, currentY + index * 7);
    });

    currentY += wrappedTitle.length * 7 + 3;
    return currentY;
  }

  /**
   * Add metadata section to detailed PDF page, continuing on new pages as needed
   * @param {Object} pdf - jsPDF document object
   * @param {Object} image - Image data object
   * @param {number} startY - Starting Y position
   * @param {number} margin - Page margin
   * @param {number} maxLineWidth - Maximum line width for text
   * @param {string} label - Topic named on a continuation page
   * @returns {number} - Y position below the last item
   */
  addDetailedPageMetadata(pdf, image, startY, margin, maxLineWidth, label) {
    let currentY = this.fitPDFLine(pdf, startY, margin, label);

    // Metadata section header
    pdf.setFontSize(12);
    pdf.setFont('helvetica', 'bold');
    pdf.text('Topic Details', margin, currentY);
    currentY += 12;

    pdf.setFontSize(10);
    pdf.setFont('helvetica', 'normal');

    this.getDetailedMetadataItems(image).forEach((item) => {
      currentY = this.addMetadataItem(
        pdf,
        item,
        currentY,
        margin,
        maxLineWidth,
        label
      );
    });

    return currentY;
  }

  /**
   * Comments of one topic, oldest first: heading, then the text
   * @param {Object} pdf - jsPDF document object
   * @param {Object} image - Image data
   * @param {number} startY - Starting Y position
   * @param {number} margin - Page margin
   * @param {number} maxLineWidth - Maximum line width for text
   * @param {string} label - Topic named on a continuation page
   * @returns {number} - Y position below the last comment
   */
  addDetailedPageComments(pdf, image, startY, margin, maxLineWidth, label) {
    if (!image.comments.length) return startY;

    let y = this.fitPDFLine(pdf, startY + 4, margin, label);
    pdf.setFont('helvetica', 'bold');
    pdf.text('Comments', margin, y);
    y += 6;

    DateUtils.sortCommentsByDate([...image.comments]).forEach((comment, i) => {
      const heading = this.getCommentHeading(comment, i + 1);
      y = this.addPDFComment(
        pdf, { ...comment, heading }, y, margin, maxLineWidth, label
      );
    });

    return y;
  }

  /**
   * Add one comment, continuing on a new page if needed
   * @returns {number} - Y position for the next comment
   */
  addPDFComment(pdf, comment, startY, margin, maxLineWidth, label) {
    const indent = 5;
    const lineHeight = 5;
    const write = (text, weight, y) => {
      pdf.setFont('helvetica', weight);
      return PDFUtils.wrapTextForPDF(pdf, text, maxLineWidth - indent, {
        preserveLineBreaks: true,
      }).reduce((lineY, line) => {
        const fittedY = this.fitPDFLine(pdf, lineY, margin, label);
        pdf.setFont('helvetica', weight); // a new page resets the weight
        pdf.text(line, margin + indent, fittedY);
        return fittedY + lineHeight;
      }, y);
    };
    const textY = write(comment.heading, 'bold', startY);

    return write(String(comment.comment || ''), 'normal', textY) + 2;
  }

  /**
   * Fields of the Detailed layout, PDF and Word, in print order; ones the
   * file has no value for are left out
   * @param {Object} topic - Entry from buildTopicEntries
   * @returns {Array<{label: string, value: string, color?: string}>} - Items in
   *   print order
   */
  getDetailedMetadataItems(topic) {
    const items = new Map(
      this.getReportFields(topic).map((item) => [item.key, item])
    );
    Object.entries(DETAIL_ONLY_LABELS).forEach(([key, label]) => {
      items.set(key, { key, label, value: topic.details[key] });
    });

    return DETAIL_FIELD_ORDER.map((key) => items.get(key)).filter(
      (item) => item?.value
    );
  }

  /**
   * Report color of a status. Worked out from every loaded status, so a status
   * keeps its color whatever the filters show.
   * @param {string} status - Status, or 'Unknown'
   * @returns {string} - Hex color
   */
  getStatusColor(status) {
    const statuses = new Set(
      this.allTopics.map((topic) => topic.status || 'Unknown')
    );

    return ColorManager.getStatusColors([...statuses])[status];
  }

  /**
   * Report color of a priority; names ColorManager does not know are gray
   * @param {string} priority - Priority, or "Not set"
   * @returns {string} - Hex color
   */
  getPriorityColor(priority) {
    const colors = ColorManager.PRIORITY_COLORS;

    return colors[priority.toLowerCase().trim()] || colors.none;
  }

  /**
   * The card fields with their report colors, used by every layout
   * @param {Object} image - Image data
   * @returns {Array<{label: string, value: string, color?: string}>} - Labels
   *   end with a colon; status, priority and a past due date carry a color
   */
  getReportFields(image) {
    const colors = {
      'Status:': (value) => this.getStatusColor(value),
      'Priority:': (value) => this.getPriorityColor(value),
      'Due:': () => (image.isOverdue ? ColorManager.OVERDUE_COLOR : undefined),
    };

    return ImageViewer.getReportValues(image).map((item) =>
      colors[item.label]
        ? { ...item, color: colors[item.label](item.value) }
        : item
    );
  }

  /**
   * Report labels and values without colors, also used by the preview tabs'
   * Markdown export. Empty values follow the card rules: "Not set" for priority
   * and assignee, and no Due line for BCF 2.0 without one.
   * @param {Object} image - Image data, or topic values named the same way
   * @returns {Array<{key: string, label: string, value: string}>} - Labels end
   *   with a colon; key is the export field name
   */
  static getReportValues(image) {
    return [
      {
        key: 'status',
        label: 'Status:',
        value: image.status || 'Unknown',
      },
      {
        key: 'priority',
        label: 'Priority:',
        value: image.priority || PriorityUtils.NOT_SET,
      },
      {
        key: 'assignedTo',
        label: 'Assigned To:',
        value: image.assignedTo || PriorityUtils.NOT_SET,
      },
      {
        key: 'dueDate',
        label: 'Due:',
        value: ImageViewer.getDueText(image),
      },
      {
        key: 'creationDate',
        label: 'Created:',
        value: ImageViewer.formatDisplayDate(image.creationDate),
      },
      {
        key: 'creationAuthor',
        label: 'Author:',
        value: image.author || 'Unknown',
      },
      {
        key: 'projectName',
        label: 'Project:',
        value: image.projectName || 'Unknown',
      },
      {
        key: 'sourceFile',
        label: 'Source File:',
        value: image.sourceFile || 'Unknown',
      },
      {
        key: 'bcfVersion',
        label: 'BCF Version:',
        value: image.bcfVersion || 'Unknown',
      },
      {
        key: 'topicGuid',
        label: 'Topic GUID:',
        value: image.topicGuid || 'Unknown',
      },
      {
        key: 'description',
        label: 'Description:',
        value: image.description || 'No description available',
      },
    ].filter((item) => item.value);
  }

  /**
   * Add individual metadata item to PDF, one line at a time
   * @param {Object} pdf - jsPDF document object
   * @param {Object} item - Metadata item with label and value
   * @param {number} currentY - Current Y position
   * @param {number} margin - Page margin
   * @param {number} maxLineWidth - Maximum line width
   * @param {string} label - Topic named on a continuation page
   * @returns {number} - Y position for the next item
   */
  addMetadataItem(pdf, item, currentY, margin, maxLineWidth, label) {
    const lineHeight = 5; // tight, so a topic's fields fit under its image
    // The description starts under its label; other values sit beside theirs
    const isDescription = item.label === 'Description:';
    pdf.setFont('helvetica', 'bold');
    const labelWidth = pdf.getTextWidth(item.label);
    pdf.setFont('helvetica', 'normal');
    const valueX = isDescription ? margin + 10 : margin + labelWidth + 5;
    const availableWidth = isDescription
      ? maxLineWidth - 10
      : maxLineWidth - labelWidth - 5;

    const lines = PDFUtils.wrapTextForPDF(pdf, item.value, availableWidth, {
      preserveLineBreaks: true,
    });

    let y = this.fitPDFLine(pdf, currentY, margin, label);
    pdf.setFont('helvetica', 'bold');
    pdf.text(item.label, margin, y);
    pdf.setFont('helvetica', 'normal');

    lines.forEach((line, index) => {
      if (isDescription || index > 0) {
        y = this.fitPDFLine(pdf, y + lineHeight, margin, label);
      }
      if (item.color) {
        PDFUtils.drawSegmentLine(
          pdf, [{ text: line, color: item.color }], valueX, y
        );
      } else {
        pdf.text(line, valueX, y);
      }
    });

    return y + lineHeight + 0.5;
  }

  /**
   * Keep a detail line on the page, starting a continuation page if it would not fit
   * @param {Object} pdf - jsPDF document object
   * @param {number} y - Wanted Y position
   * @param {number} margin - Page margin
   * @param {string} label - Topic named on a continuation page
   * @returns {number} - Y position to draw at
   */
  fitPDFLine(pdf, y, margin, label) {
    if (y <= pdf.internal.pageSize.getHeight() - margin) {
      return y;
    }

    pdf.addPage();
    pdf.setFontSize(12);
    pdf.setFont('helvetica', 'bold');
    pdf.text(`${label} (continued)`, margin, margin + 10);
    pdf.setFontSize(10);
    pdf.setFont('helvetica', 'normal');

    return margin + 20;
  }

  /**
   * Generate detailed layout PDF (each topic starts its own page)
   * @returns {jsPDF} - PDF document
   */
  async generateDetailedPDFReport(run) {

    // Initialize PDF document with cover page
    const pdf = this.initializePDFDocument(
      COVER_TITLES.detailed,
      this.getCoverStatistics('detailed'),
      this.getReportImageCount('detailed')
    );

    // Add detailed pages with progress tracking
    await this.addDetailedPagesWithProgress(pdf, this.filteredTopics, run);

    return pdf;
  }

  /**
   * Generate summary layout PDF (executive summary + 2 images per page) - Simplified Version
   * @returns {jsPDF} - PDF document
   */
  async generateSummaryPDFReport(run) {

    const entries = this.getReportEntries();

    // Initialize PDF document with cover page
    const pdf = this.initializePDFDocument(
      COVER_TITLES.summary,
      this.getCoverStatistics('summary')
    );

    // Add summary pages with progress tracking
    await this.addSummaryPagesWithProgress(pdf, entries, run);

    return pdf;
  }

  /**
   * One topic: title, card image, details, comments, then any other images
   * @param {jsPDF} pdf - PDF document, on a new page
   * @param {Object} topic - Entry from buildTopicEntries
   */
  async addDetailedTopicPage(pdf, topic) {
    const margin = 20;
    const maxLineWidth = pdf.internal.pageSize.getWidth() - 2 * margin;
    // Heads any continuation page
    const label = topic.topicNumber ? `Topic #${topic.topicNumber}` : 'Topic';

    const headerEnd = this.addDetailedPageHeader(pdf, topic, margin, maxLineWidth);
    // The title and details are printed around the images, so no captions
    const imageHeight = await this.drawPDFImage(
      pdf, this.getTopicEntries(topic)[0], margin, headerEnd, maxLineWidth, 90,
      { alignTop: true }
    );

    const detailsEnd = this.addDetailedPageMetadata(
      pdf, topic, headerEnd + imageHeight + 12, margin, maxLineWidth, label
    );
    const commentsEnd = this.addDetailedPageComments(
      pdf, topic, detailsEnd, margin, maxLineWidth, label
    );
    await this.addAdditionalPDFImages(
      pdf, topic.images.slice(1), commentsEnd, margin, maxLineWidth, label
    );
  }

  /** The images after the first, in rows of two */
  async addAdditionalPDFImages(pdf, images, startY, margin, maxLineWidth, label) {
    if (!images.length) return;

    const gap = 6;
    const width = (maxLineWidth - gap) / 2;
    const height = 65;
    // Keeps the heading with the first row
    let y = this.fitPDFBlock(pdf, startY + 6, height + 8, margin, label);
    pdf.setFontSize(12);
    pdf.setFont('helvetica', 'bold');
    pdf.text('Additional Images', margin, y);
    y += 5;

    for (let i = 0; i < images.length; i += 2) {
      y = this.fitPDFBlock(pdf, y, height, margin, label);
      const used = [];
      for (const [j, image] of images.slice(i, i + 2).entries()) {
        used.push(
          await this.drawPDFImage(
            pdf, image, margin + j * (width + gap), y, width, height,
            { alignTop: true }
          )
        );
      }
      y += Math.max(...used) + gap;
    }
  }

  /** Y position for a block, on a continuation page if it would not fit */
  fitPDFBlock(pdf, y, height, margin, label) {
    const bottom = pdf.internal.pageSize.getHeight() - margin;

    return y + height <= bottom
      ? y
      : this.fitPDFLine(pdf, bottom + 1, margin, label);
  }

  /**
   * Draw an image centered in a box, keeping its aspect ratio
   * @param {jsPDF} pdf - PDF document
   * @param {Object} image - Image data
   * @param {number} x - Box X position
   * @param {number} y - Box Y position
   * @param {number} maxWidth - Box width
   * @param {number} maxHeight - Box height
   * @param {Object} [options] - alignTop draws at the top of the box instead
   * @returns {Promise<number>} - Height used from the top of the box
   */
  async drawPDFImage(
    pdf,
    image,
    x,
    y,
    maxWidth,
    maxHeight,
    { alignTop = false } = {}
  ) {
    try {
      const source = await PDFUtils.preparePDFImage(
        image.imageType,
        image.imageData
      );
      const imageDimensions = PDFUtils.calculateImageDimensions(
        source.width,
        source.height,
        maxWidth,
        maxHeight
      );

      // Center the image if it's smaller than available space
      const imageX = x + (maxWidth - imageDimensions.width) / 2;
      const imageY = alignTop
        ? y
        : y + (maxHeight - imageDimensions.height) / 2;

      // Add image to PDF with calculated dimensions
      pdf.addImage(
        source.dataUrl,
        source.format,
        imageX,
        imageY,
        imageDimensions.width,
        imageDimensions.height
      );
      return alignTop ? imageDimensions.height : maxHeight;
    } catch (error) {
      console.warn('Error adding image to PDF:', error);
      this.addPDFImagePlaceholder(pdf, x, y, maxWidth, maxHeight);
      return maxHeight;
    }
  }

  /**
   * Load an image to find the size that fits the bounds while preserving its aspect ratio
   * @param {string} imageType - Image MIME type
   * @param {string} imageData - Base64 image data
   * @param {number} maxWidth - Maximum width
   * @param {number} maxHeight - Maximum height
   * @returns {Promise<{width: number, height: number}>} - Fitted size; 80% of the
   *   bounds if the image cannot be loaded
   */
  loadPDFImageDimensions(imageType, imageData, maxWidth, maxHeight) {
    // Create temporary image to get dimensions for aspect ratio calculation
    const img = new Image();

    return new Promise((resolve) => {
      img.onload = () => {
        resolve(
          PDFUtils.calculateImageDimensions(
            img.width,
            img.height,
            maxWidth,
            maxHeight
          )
        );
      };

      img.onerror = () => {
        console.warn('Could not load image for dimension calculation');
        resolve({
          width: maxWidth * 0.8,
          height: maxHeight * 0.8,
        });
      };

      img.src = `data:${imageType};base64,${imageData}`;
    });
  }

  /**
   * Draw a gray "Image not available" placeholder in place of an image
   * @param {jsPDF} pdf - PDF document
   * @param {number} x - X position
   * @param {number} y - Y position
   * @param {number} width - Placeholder width
   * @param {number} height - Placeholder height
   */
  addPDFImagePlaceholder(pdf, x, y, width, height) {
    // Add placeholder rectangle if image fails
    pdf.setFillColor(240, 240, 240);
    pdf.rect(x, y, width, height, 'F');

    // Add error text
    pdf.setFontSize(12);
    pdf.setTextColor(100, 100, 100);
    pdf.text('Image not available', x + width / 2, y + height / 2, {
      align: 'center',
      baseline: 'middle',
    });
    pdf.setTextColor(0, 0, 0); // Reset text color
  }

  /**
   * Cover statistics, counted by topic
   * @returns {Object} - Statistics object
   */
  calculateReportStatistics() {
    const topics = this.filteredTopics;
    const stats = {
      projects: [...new Set(topics.map((topic) => topic.projectName))],
      statusCount: {},
      priorityCount: {},
      assigneeCount: {},
      overdueCount: topics.filter((topic) => topic.isOverdue).length,
      authorCount: {},
    };
    const add = (counts, name) => {
      counts[name] = (counts[name] || 0) + 1;
    };

    topics.forEach((topic) => {
      add(stats.statusCount, topic.status || 'Unknown');
      add(stats.priorityCount, topic.priority || PriorityUtils.NOT_SET);
      add(stats.assigneeCount, topic.assignedTo || PriorityUtils.NOT_SET);
      add(stats.authorCount, topic.author || 'Unknown');
    });

    return stats;
  }
}
