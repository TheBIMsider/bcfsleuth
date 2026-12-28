// BCFSleuth - Main Application Logic
// Camera fields offered once any viewpoint has coordinates (BCF names first,
// then the legacy names kept for backward compatibility)
const VIEWPOINT_COORDINATE_FIELDS = [
  'cameraType',
  'CameraViewPointX',
  'CameraViewPointY',
  'CameraViewPointZ',
  'CameraDirectionX',
  'CameraDirectionY',
  'CameraDirectionZ',
  'CameraUpVectorX',
  'CameraUpVectorY',
  'CameraUpVectorZ',
  'FieldOfView',
  'ViewToWorldScale',
  'cameraPosX',
  'cameraPosY',
  'cameraPosZ',
  'cameraTargetX',
  'cameraTargetY',
  'cameraTargetZ',
];

// Field ID/label pairs for each field selection category
const FIELD_CATEGORY_DEFINITIONS = {
  topic: [
    { id: 'title', label: 'Title' },
    { id: 'description', label: 'Description' },
    { id: 'status', label: 'Status' },
    { id: 'type', label: 'Type' },
    { id: 'priority', label: 'Priority' },
    { id: 'stage', label: 'Stage' },
    { id: 'topicIndex', label: 'Topic Index (BCF 2.x)' },
    { id: 'labels', label: 'Labels' },
    { id: 'assignedTo', label: 'Assigned To' },
  ],
  datesAuthors: [
    { id: 'creationDate', label: 'Creation Date' },
    { id: 'creationAuthor', label: 'Creation Author' },
    { id: 'modifiedDate', label: 'Modified Date' },
    { id: 'modifiedAuthor', label: 'Modified Author' },
    { id: 'dueDate', label: 'Due Date' },
  ],
  fileProject: [
    { id: 'sourceFile', label: 'Source File' },
    { id: 'projectName', label: 'Project Name' },
    { id: 'bcfVersion', label: 'BCF Version' },
    { id: 'topicGuid', label: 'Topic GUID' },
  ],
  commentsCounts: [
    { id: 'commentsCount', label: 'Comments Count' },
    { id: 'viewpointsCount', label: 'Viewpoints Count' },
    { id: 'commentNumber', label: 'Comment Number' },
    { id: 'commentDate', label: 'Comment Date' },
    { id: 'commentAuthor', label: 'Comment Author' },
    { id: 'commentText', label: 'Comment Text' },
    { id: 'commentStatus', label: 'Comment Status' },
  ],
  bcf30: [
    { id: 'serverAssignedId', label: 'Server Assigned ID' },
    { id: 'referenceLinks', label: 'Reference Links' },
    { id: 'documentReferences', label: 'Document References' },
    { id: 'headerFiles', label: 'Header Files' },
    { id: 'viewpointIndex', label: 'Viewpoint Index' },
  ],
  viewpointCoordinates: [
    { id: 'cameraType', label: 'Camera Type' },
    { id: 'CameraViewPointX', label: 'CameraViewPoint X' },
    { id: 'CameraViewPointY', label: 'CameraViewPoint Y' },
    { id: 'CameraViewPointZ', label: 'CameraViewPoint Z' },
    { id: 'CameraDirectionX', label: 'CameraDirection X' },
    { id: 'CameraDirectionY', label: 'CameraDirection Y' },
    { id: 'CameraDirectionZ', label: 'CameraDirection Z' },
    { id: 'CameraUpVectorX', label: 'CameraUpVector X' },
    { id: 'CameraUpVectorY', label: 'CameraUpVector Y' },
    { id: 'CameraUpVectorZ', label: 'CameraUpVector Z' },
    { id: 'FieldOfView', label: 'FieldOfView (Perspective)' },
    { id: 'ViewToWorldScale', label: 'ViewToWorldScale (Orthogonal)' },
    { id: 'cameraPosX', label: 'Camera Position X (Legacy)' },
    { id: 'cameraPosY', label: 'Camera Position Y (Legacy)' },
    { id: 'cameraPosZ', label: 'Camera Position Z (Legacy)' },
    { id: 'cameraTargetX', label: 'Camera Target X (Legacy)' },
    { id: 'cameraTargetY', label: 'Camera Target Y (Legacy)' },
    { id: 'cameraTargetZ', label: 'Camera Target Z (Legacy)' },
  ],
};

class BCFSleuthApp {
  constructor() {
    this.selectedFiles = [];
    this.parsedData = [];
    this.selectedFields = new Set();
    this.advancedPreview = null;
    this.imageViewer = null; // Add Image Viewer reference
    this.analyticsDashboard = null; // Add Analytics Dashboard reference
    this.init();
  }

  init() {
    this.setupEventListeners();
    this.initializeFieldSelection();
    this.showSection('upload-section');
    this.advancedPreview = new AdvancedPreview(this);
    this.configManager = new ConfigurationManager(this);
    this.imageViewer = new ImageViewer(this); // Initialize Image Viewer
    this.analyticsDashboard = new AnalyticsDashboard(this); // Initialize Analytics Dashboard
    window.bcfApp = this; // Make globally accessible for onclick handlers

    // Initialize debug mode control
    try {
      window.BCF_DEBUG_MODE = localStorage.getItem('bcf_debug') === 'true';
    } catch {
      window.BCF_DEBUG_MODE = false; // Storage blocked (private mode, policy)
    }
  }

  /**
   * Wires up all static UI event listeners (file input, buttons, field
   * selection controls, preview tabs). Each area has its own helper.
   */
  setupEventListeners() {
    this.setupFileInputListeners();
    this.setupProcessButtonListener();
    this.setupExportButtonListeners();
    this.setupFieldSelectionControlListeners();
    this.setupTabListeners();
    this.setupExportOptionsLinkListener();
  }

  /**
   * Binds the "Export Options" link in the preview notice to the scroll helper.
   * The link keeps its default '#' navigation; this matches the behavior of the
   * former inline onclick, which did not cancel it.
   */
  setupExportOptionsLinkListener() {
    const link = document.getElementById('export-options-link');
    if (link) {
      link.addEventListener('click', () => scrollToExportOptions());
    }
  }

  /**
   * Attaches drag-and-drop, click-to-browse and file input change handlers.
   * Warns instead of throwing when the elements are missing.
   */
  setupFileInputListeners() {
    const dropZone = document.getElementById('drop-zone');
    const fileInput = document.getElementById('file-input');

    if (dropZone && fileInput) {
      // Drag and drop events
      dropZone.addEventListener('dragover', this.handleDragOver.bind(this));
      dropZone.addEventListener('dragleave', this.handleDragLeave.bind(this));
      dropZone.addEventListener('drop', this.handleDrop.bind(this));
      dropZone.addEventListener('click', () => fileInput.click());

      // File input change
      fileInput.addEventListener('change', this.handleFileSelect.bind(this));
    } else {
      console.warn('⚠️ Drop zone or file input not found');
    }
  }

  /**
   * Attaches the click handler for the Process button.
   */
  setupProcessButtonListener() {
    const processBtn = document.getElementById('process-btn');
    if (processBtn) {
      processBtn.addEventListener('click', this.processFiles.bind(this));
    } else {
      console.warn('⚠️ Process button not found');
    }
  }

  /**
   * Attaches click handlers for the CSV and Excel export buttons.
   */
  setupExportButtonListeners() {
    const exportCsvBtn = document.getElementById('export-csv');
    const exportExcelBtn = document.getElementById('export-excel');

    if (exportCsvBtn) {
      exportCsvBtn.addEventListener('click', this.exportCSV.bind(this));
    } else {
      console.warn('⚠️ Export CSV button not found');
    }

    if (exportExcelBtn) {
      exportExcelBtn.addEventListener('click', this.exportExcel.bind(this));
    } else {
      console.warn('⚠️ Export Excel button not found');
    }
  }

  /**
   * Attaches the select all / clear all / essential buttons and the change
   * handlers of any field checkboxes already in the DOM.
   */
  setupFieldSelectionControlListeners() {
    const selectAllBtn = document.getElementById('select-all-fields');
    const clearAllBtn = document.getElementById('clear-all-fields');
    const selectEssentialBtn = document.getElementById('select-essential');

    if (selectAllBtn) {
      selectAllBtn.addEventListener('click', this.selectAllFields.bind(this));
    }

    if (clearAllBtn) {
      clearAllBtn.addEventListener('click', this.clearAllFields.bind(this));
    }

    if (selectEssentialBtn) {
      selectEssentialBtn.addEventListener(
        'click',
        this.selectEssentialFields.bind(this)
      );
    }

    const fieldCheckboxes = document.querySelectorAll(
      '.field-item input[type="checkbox"]'
    );

    fieldCheckboxes.forEach((checkbox) => {
      if (checkbox) {
        checkbox.addEventListener(
          'change',
          this.updateFieldSelection.bind(this)
        );
      }
    });
  }

  /**
   * Attaches click handlers that switch preview tabs. Falls back to any
   * `.tab-button` when none are inside `.preview-tabs`.
   */
  setupTabListeners() {
    let tabButtons = document.querySelectorAll('.preview-tabs .tab-button');

    if (tabButtons.length === 0) {
      tabButtons = document.querySelectorAll('.tab-button');
    }

    tabButtons.forEach((button) => {
      if (button) {
        button.addEventListener('click', (e) => {
          e.preventDefault();
          const tabName = e.target.dataset.tab;
          if (tabName && this.switchToTab) {
            this.switchToTab(tabName);
          }
        });
      }
    });
  }

  initializeFieldSelection() {
    // Start with ALL fields selected for better UX
    this.selectAllFields();
    this.updateFieldSelection();
  }

  updateFieldSelection() {
    this.selectedFields.clear();

    document
      .querySelectorAll('.field-item input[type="checkbox"]:checked')
      .forEach((checkbox) => {
        this.selectedFields.add(checkbox.id);
      });

    this.updateFieldCount();

    if (this.advancedPreview && this.parsedData.length > 0) {
      this.advancedPreview.buildAdvancedTableHeaders();
      if (this.advancedPreview.currentTab === 'advanced') {
        this.advancedPreview.renderAdvancedTable();
      }
    }
  }

  updateFieldCount() {
    const total = document.querySelectorAll(
      '.field-item input[type="checkbox"]'
    ).length;
    const selected = this.selectedFields.size;

    const fieldCountElement = document.getElementById('field-count');
    if (fieldCountElement) {
      fieldCountElement.textContent = `${selected} of ${total} fields selected`;
    }

    // Enable/disable export buttons based on selection with safety checks
    const hasFields = selected > 0;
    const csvButton = document.getElementById('export-csv');
    const excelButton = document.getElementById('export-excel');

    if (csvButton) {
      csvButton.disabled = !hasFields || this.parsedData.length === 0;
    }
    if (excelButton) {
      excelButton.disabled = !hasFields || this.parsedData.length === 0;
    }
  }

  selectAllFields() {
    // Select all individual field checkboxes
    document
      .querySelectorAll('.field-item input[type="checkbox"]')
      .forEach((checkbox) => {
        checkbox.checked = true;
      });

    // Update all section checkboxes to checked state
    document
      .querySelectorAll('.section-checkbox')
      .forEach((sectionCheckbox) => {
        sectionCheckbox.checked = true;
        sectionCheckbox.indeterminate = false;
      });

    this.updateFieldSelection();
  }

  clearAllFields() {
    // Clear all individual field checkboxes
    document
      .querySelectorAll('.field-item input[type="checkbox"]')
      .forEach((checkbox) => {
        checkbox.checked = false;
      });

    // Update all section checkboxes to unchecked state
    document
      .querySelectorAll('.section-checkbox')
      .forEach((sectionCheckbox) => {
        sectionCheckbox.checked = false;
        sectionCheckbox.indeterminate = false;
      });

    this.updateFieldSelection();
  }
  selectEssentialFields() {
    // Clear all first
    this.clearAllFields();

    // Select essential fields - these should match the IDs created in buildFieldCategory
    const essentialFields = [
      'field-title',
      'field-description',
      'field-status',
      'field-priority',
      'field-creationDate',
      'field-creationAuthor',
      'field-sourceFile',
      'field-projectName',
      'field-commentsCount',
      'field-commentNumber',
      'field-commentDate',
      'field-commentAuthor',
      'field-commentText',
    ];

    essentialFields.forEach((fieldId) => {
      const checkbox = document.getElementById(fieldId);
      if (checkbox) {
        checkbox.checked = true;
      }
    });

    this.updateFieldSelection();

    // Update section checkbox states after essential field selection
    setTimeout(() => {
      document
        .querySelectorAll('.section-checkbox')
        .forEach((sectionCheckbox) => {
          const categoryDiv = sectionCheckbox.closest('.field-category');
          const individualCheckboxes = categoryDiv.querySelectorAll(
            '.field-item input[type="checkbox"]'
          );
          this.updateSectionCheckboxState(
            sectionCheckbox,
            individualCheckboxes
          );
        });
    }, 100);
  }

  updateFieldSelectionWithCustomData() {
    // Discover what fields are actually available in the loaded BCF data
    const discoveredFields = this.discoverAvailableFields();

    // Analyze all parsed BCF data to find custom values
    const customFieldData = this.analyzeCustomFieldUsage();

    // Rebuild the entire field selection UI based on discovered data
    this.rebuildFieldSelectionUI(discoveredFields, customFieldData);

    // Store custom data for potential future use
    this.customFieldData = customFieldData;
    this.discoveredFields = discoveredFields;

    this.debugLog(
      `Dynamic field detection complete: ${discoveredFields.total} fields available`
    );
  }

  analyzeCustomFieldUsage() {
    const customData = {
      status: new Set(),
      type: new Set(),
      priority: new Set(),
      labels: new Set(),
      stage: new Set(),
      hasExtensions: false,
    };

    this.parsedData.forEach((bcfData) => {
      // Check for extensions data
      if (bcfData.extensions && bcfData.extensions.customFields) {
        customData.hasExtensions = true;

        // Add custom values from extensions.xsd
        if (bcfData.extensions.customFields.topicStatus) {
          bcfData.extensions.customFields.topicStatus.forEach((value) =>
            customData.status.add(value)
          );
        }
        if (bcfData.extensions.customFields.topicType) {
          bcfData.extensions.customFields.topicType.forEach((value) =>
            customData.type.add(value)
          );
        }
        if (bcfData.extensions.customFields.priority) {
          bcfData.extensions.customFields.priority.forEach((value) =>
            customData.priority.add(value)
          );
        }
        if (bcfData.extensions.customFields.topicLabel) {
          bcfData.extensions.customFields.topicLabel.forEach((value) =>
            customData.labels.add(value)
          );
        }
      }

      // Also analyze actual topic data for used values
      bcfData.topics.forEach((topic) => {
        if (topic.topicStatus) customData.status.add(topic.topicStatus);
        if (topic.topicType) customData.type.add(topic.topicType);
        if (topic.priority) customData.priority.add(topic.priority);
        if (topic.stage) customData.stage.add(topic.stage);
        if (topic.labels && topic.labels.length > 0) {
          topic.labels.forEach((label) => customData.labels.add(label));
        }
      });
    });

    // Convert Sets to Arrays and get counts
    return {
      status: {
        values: Array.from(customData.status),
        count: customData.status.size,
      },
      type: {
        values: Array.from(customData.type),
        count: customData.type.size,
      },
      priority: {
        values: Array.from(customData.priority),
        count: customData.priority.size,
      },
      labels: {
        values: Array.from(customData.labels),
        count: customData.labels.size,
      },
      stage: {
        values: Array.from(customData.stage),
        count: customData.stage.size,
      },
      hasExtensions: customData.hasExtensions,
    };
  }

  /**
   * Enhanced field discovery with intelligent BCF 3.0 detection
   * Only shows BCF 3.0 fields when BCF 3.0 content is actually present
   * Maintains full compatibility with BCF 2.x files
   * @returns {Object} Arrays of discovered field IDs per group (topic, comment,
   *   metadata, bcf30) plus bcfVersionsFound, hasBCF30Content and total
   */
  discoverAvailableFields() {
    const discoveredFields = {
      topic: new Set(),
      comment: new Set(),
      metadata: new Set(['sourceFile', 'projectName', 'bcfVersion']), // Always available
      bcf30: new Set(), // BCF 3.0 specific fields (only populated when BCF 3.0 detected)
    };

    // Track BCF versions found in the data for intelligent UI adaptation
    const bcfVersionsFound = new Set();
    let hasBCF30Content = false;

    // Scan all BCF data to discover what fields actually contain data
    this.parsedData.forEach((bcfData) => {
      const bcfFormat =
        bcfData.bcfFormat || bcfData.version?.substring(0, 3) || '2.1';
      bcfVersionsFound.add(bcfFormat);

      this.debugLog(`📋 Analyzing ${bcfFormat} file: ${bcfData.filename}`);

      // Always add topicIndex for BCF 2.x files
      if (bcfFormat === '2.0' || bcfFormat === '2.1') {
        discoveredFields.topic.add('topicIndex');
      }

      if (bcfFormat === '3.0') {
        hasBCF30Content = true;
        this.debugLog(
          '🆔 BCF 3.0 content detected - will enable BCF 3.0 fields'
        );
      }

      bcfData.topics.forEach((topic) => {
        this.discoverTopicFields(topic, discoveredFields);
        this.discoverBCF30TopicFields(topic, bcfFormat, discoveredFields);
        this.discoverViewpointFields(topic, bcfFormat, discoveredFields);
        this.discoverCommentFields(topic, bcfFormat, discoveredFields);
      });
    });

    return this.buildDiscoveryResult(
      discoveredFields,
      bcfVersionsFound,
      hasBCF30Content
    );
  }

  /**
   * Adds the standard topic and topic-level metadata fields that contain data
   * @param {Object} topic - Parsed topic
   * @param {Object} discoveredFields - Sets of field IDs, mutated in place
   */
  discoverTopicFields(topic, discoveredFields) {
    if (topic.title) discoveredFields.topic.add('title');
    if (topic.description) discoveredFields.topic.add('description');
    if (topic.topicStatus) discoveredFields.topic.add('status');
    if (topic.topicType) discoveredFields.topic.add('type');
    if (topic.priority) discoveredFields.topic.add('priority');
    if (topic.stage) discoveredFields.topic.add('stage');

    // Labels are always offered when topics exist, so users can include the
    // column even if the current files have no labels
    discoveredFields.topic.add('labels');

    if (topic.assignedTo) discoveredFields.topic.add('assignedTo');
    if (topic.creationDate) discoveredFields.topic.add('creationDate');
    if (topic.creationAuthor) discoveredFields.topic.add('creationAuthor');
    if (topic.modifiedDate) discoveredFields.topic.add('modifiedDate');
    if (topic.modifiedAuthor) discoveredFields.topic.add('modifiedAuthor');
    if (topic.dueDate) discoveredFields.topic.add('dueDate');
    if (topic.guid) discoveredFields.metadata.add('topicGuid');
  }

  /**
   * Adds BCF 3.0 only topic fields (ServerAssignedId, ReferenceLinks,
   * DocumentReferences, HeaderFiles). No-op for other BCF versions.
   * @param {Object} topic - Parsed topic
   * @param {string} bcfFormat - BCF format of the file ('2.0', '2.1', '3.0')
   * @param {Object} discoveredFields - Sets of field IDs, mutated in place
   */
  discoverBCF30TopicFields(topic, bcfFormat, discoveredFields) {
    if (bcfFormat !== '3.0') return;

    if (topic.serverAssignedId) {
      discoveredFields.bcf30.add('serverAssignedId');
    }
    if (topic.referenceLinks && topic.referenceLinks.length > 0) {
      discoveredFields.bcf30.add('referenceLinks');
    }
    if (topic.documentReferences && topic.documentReferences.length > 0) {
      discoveredFields.bcf30.add('documentReferences');
    }
    if (topic.headerFiles && topic.headerFiles.length > 0) {
      discoveredFields.bcf30.add('headerFiles');
    }
  }

  /**
   * Adds viewpoint count, camera coordinate and (BCF 3.0) viewpoint index fields
   * @param {Object} topic - Parsed topic
   * @param {string} bcfFormat - BCF format of the file
   * @param {Object} discoveredFields - Sets of field IDs, mutated in place
   */
  discoverViewpointFields(topic, bcfFormat, discoveredFields) {
    if (!topic.viewpoints || topic.viewpoints.length === 0) return;

    discoveredFields.metadata.add('viewpointsCount');

    // Viewpoint coordinates are available in all BCF versions
    if (topic.viewpoints.some((vp) => this.viewpointHasCoordinates(vp))) {
      VIEWPOINT_COORDINATE_FIELDS.forEach((field) =>
        discoveredFields.metadata.add(field)
      );
    }

    if (
      bcfFormat === '3.0' &&
      topic.viewpoints.some((vp) => vp.index !== undefined && vp.index !== null)
    ) {
      discoveredFields.bcf30.add('viewpointIndex');
    }
  }

  /**
   * Checks whether a viewpoint has any non-null camera position/target value
   * @param {Object} viewpoint - Parsed viewpoint
   * @returns {boolean}
   */
  viewpointHasCoordinates(viewpoint) {
    const hasValue = (point) =>
      point && (point.x !== null || point.y !== null || point.z !== null);
    return !!(
      hasValue(viewpoint.cameraPosition) || hasValue(viewpoint.cameraTarget)
    );
  }

  /**
   * Adds comment count and comment fields that contain data
   * @param {Object} topic - Parsed topic
   * @param {string} bcfFormat - BCF format of the file
   * @param {Object} discoveredFields - Sets of field IDs, mutated in place
   */
  discoverCommentFields(topic, bcfFormat, discoveredFields) {
    if (!topic.comments || topic.comments.length === 0) return;

    discoveredFields.metadata.add('commentsCount');

    topic.comments.forEach((comment) => {
      if (comment.date) discoveredFields.comment.add('commentDate');
      if (comment.author) discoveredFields.comment.add('commentAuthor');
      if (comment.comment) discoveredFields.comment.add('commentText');

      // BCF 2.x only: comment status (removed in BCF 3.0)
      if (bcfFormat !== '3.0' && comment.status) {
        discoveredFields.comment.add('commentStatus');
      }

      discoveredFields.comment.add('commentNumber'); // Always available when comments exist
    });
  }

  /**
   * Converts the discovery Sets into the result object returned to callers
   * @param {Object} discoveredFields - Sets of field IDs
   * @param {Set<string>} bcfVersionsFound - BCF formats seen in the data
   * @param {boolean} hasBCF30Content - True if any BCF 3.0 file was loaded
   * @returns {Object} Discovery result (see discoverAvailableFields)
   */
  buildDiscoveryResult(discoveredFields, bcfVersionsFound, hasBCF30Content) {
    const result = {
      topic: Array.from(discoveredFields.topic),
      comment: Array.from(discoveredFields.comment),
      metadata: Array.from(discoveredFields.metadata),
      bcf30: Array.from(discoveredFields.bcf30),
      bcfVersionsFound: Array.from(bcfVersionsFound),
      hasBCF30Content: hasBCF30Content, // Flag for UI decisions
      total:
        discoveredFields.topic.size +
        discoveredFields.comment.size +
        discoveredFields.metadata.size +
        discoveredFields.bcf30.size,
    };

    this.debugLog('✅ Enhanced field discovery complete:', {
      bcfVersions: result.bcfVersionsFound,
      bcf30FieldsFound: result.bcf30.length,
      totalFields: result.total,
      hasBCF30Content: result.hasBCF30Content,
    });

    return result;
  }

  /**
   * Rebuilds the field selection checkboxes from the discovered fields
   * @param {Object} discoveredFields - Result of discoverAvailableFields()
   * @param {Object} customData - Custom field data passed through to the category builders
   */
  rebuildFieldSelectionUI(discoveredFields, customData) {
    const fieldSelection = document.querySelector('.field-selection');
    if (!fieldSelection) return;

    // Update the field count header
    const fieldCountHeader = document.getElementById('field-count');
    if (fieldCountHeader) {
      fieldCountHeader.textContent = `0 of ${discoveredFields.total} available fields selected`;
    }

    const fieldCategories = fieldSelection.querySelector('.field-categories');
    if (!fieldCategories) return;

    fieldCategories.innerHTML = '';

    [
      this.buildTopicCategory,
      this.buildDatesAuthorsCategory,
      this.buildFileProjectCategory,
      this.buildCommentsCountsCategory,
      this.buildBCF30Category,
      this.buildViewpointCoordinatesCategory,
    ].forEach((buildCategory) => {
      const category = buildCategory.call(this, discoveredFields, customData);
      if (category) fieldCategories.appendChild(category);
    });

    // Re-attach event listeners to new checkboxes
    this.attachFieldSelectionListeners();

    // Trigger initial update to count pre-selected essential fields
    this.updateFieldSelection();
  }

  /**
   * Builds the "Topic Information" category, or null if no topic fields exist
   * @param {Object} discoveredFields - Result of discoverAvailableFields()
   * @param {Object} customData - Custom field data
   * @returns {HTMLElement|null}
   */
  buildTopicCategory(discoveredFields, customData) {
    if (discoveredFields.topic.length === 0) return null;
    return this.buildFieldCategory(
      'Topic Information',
      discoveredFields.topic,
      customData,
      FIELD_CATEGORY_DEFINITIONS.topic
    );
  }

  /**
   * Builds the "Dates & Authors" category, or null if none of its fields were found
   * @param {Object} discoveredFields - Result of discoverAvailableFields()
   * @param {Object} customData - Custom field data
   * @returns {HTMLElement|null}
   */
  buildDatesAuthorsCategory(discoveredFields, customData) {
    const dateAuthorFields = discoveredFields.topic.filter((field) =>
      FIELD_CATEGORY_DEFINITIONS.datesAuthors.some((def) => def.id === field)
    );
    if (dateAuthorFields.length === 0) return null;
    return this.buildFieldCategory(
      'Dates & Authors',
      dateAuthorFields,
      customData,
      FIELD_CATEGORY_DEFINITIONS.datesAuthors
    );
  }

  /**
   * Builds the "File & Project Info" category, or null if no metadata exists
   * @param {Object} discoveredFields - Result of discoverAvailableFields()
   * @param {Object} customData - Custom field data
   * @returns {HTMLElement|null}
   */
  buildFileProjectCategory(discoveredFields, customData) {
    if (discoveredFields.metadata.length === 0) return null;
    return this.buildFieldCategory(
      'File & Project Info',
      discoveredFields.metadata,
      customData,
      FIELD_CATEGORY_DEFINITIONS.fileProject
    );
  }

  /**
   * Builds the "Comments & Counts" category, or null if none of its fields were found
   * @param {Object} discoveredFields - Result of discoverAvailableFields()
   * @param {Object} customData - Custom field data
   * @returns {HTMLElement|null}
   */
  buildCommentsCountsCategory(discoveredFields, customData) {
    const commentFields = [
      ...discoveredFields.comment,
      ...discoveredFields.metadata.filter((field) =>
        ['commentsCount', 'viewpointsCount'].includes(field)
      ),
    ];
    if (commentFields.length === 0) return null;
    return this.buildFieldCategory(
      'Comments & Counts',
      commentFields,
      customData,
      FIELD_CATEGORY_DEFINITIONS.commentsCounts
    );
  }

  /**
   * Builds the "BCF 3.0 Fields" category. Only present when BCF 3.0 content
   * was actually loaded and produced BCF 3.0 fields.
   * @param {Object} discoveredFields - Result of discoverAvailableFields()
   * @param {Object} customData - Custom field data
   * @returns {HTMLElement|null}
   */
  buildBCF30Category(discoveredFields, customData) {
    if (!discoveredFields.hasBCF30Content || discoveredFields.bcf30.length === 0) {
      return null;
    }
    const bcf30Category = this.buildFieldCategory(
      'BCF 3.0 Fields',
      discoveredFields.bcf30,
      customData,
      FIELD_CATEGORY_DEFINITIONS.bcf30
    );

    // Add visual indicator that BCF 3.0 features are active
    const bcf30Header = bcf30Category.querySelector('h6');
    if (bcf30Header) {
      bcf30Header.innerHTML = `BCF 3.0 Fields <span style="color: var(--primary); font-weight: bold;">(${discoveredFields.bcf30.length} enhanced fields)</span>`;
    }
    return bcf30Category;
  }

  /**
   * Builds the "Viewpoint Coordinates" category (unchecked by default), or
   * null if no camera fields were found
   * @param {Object} discoveredFields - Result of discoverAvailableFields()
   * @param {Object} customData - Custom field data
   * @returns {HTMLElement|null}
   */
  buildViewpointCoordinatesCategory(discoveredFields, customData) {
    const coordinateFields = discoveredFields.metadata.filter((field) =>
      VIEWPOINT_COORDINATE_FIELDS.includes(field)
    );

    this.debugLog('🎯 Coordinate fields found:', coordinateFields);

    if (coordinateFields.length === 0) return null;

    const coordinatesCategory = this.buildFieldCategory(
      'Viewpoint Coordinates',
      coordinateFields,
      customData,
      FIELD_CATEGORY_DEFINITIONS.viewpointCoordinates
    );

    // Uncheck these by default
    coordinatesCategory
      .querySelectorAll('input[type="checkbox"]')
      .forEach((checkbox) => {
        checkbox.checked = false;
      });

    return coordinatesCategory;
  }

  buildFieldCategory(
    categoryName,
    availableFields,
    customData,
    fieldDefinitions
  ) {
    const categoryDiv = document.createElement('div');
    categoryDiv.className = 'field-category';

    // Create header with section-level checkbox
    const headerDiv = document.createElement('div');
    headerDiv.className = 'category-header';
    headerDiv.style.cssText = `
      display: flex;
      align-items: center;
      gap: 0.5rem;
      margin-bottom: 0.75rem;
      padding: 0.5rem;
      background-color: #f8f9fa;
      border-radius: 0.375rem;
      border: 1px solid #e5e7eb;
    `;

    // Section checkbox
    const sectionCheckbox = document.createElement('input');
    sectionCheckbox.type = 'checkbox';
    sectionCheckbox.id = `section-${categoryName
      .toLowerCase()
      .replace(/\s+/g, '-')}`;
    sectionCheckbox.className = 'section-checkbox';
    sectionCheckbox.style.cssText = `
      width: 1.1rem;
      height: 1.1rem;
      cursor: pointer;
    `;

    // Section label
    const sectionLabel = document.createElement('label');
    sectionLabel.setAttribute('for', sectionCheckbox.id);
    sectionLabel.style.cssText = `
      font-weight: 600;
      color: #374151;
      cursor: pointer;
      margin: 0;
      user-select: none;
    `;
    sectionLabel.textContent = categoryName;

    // Field count indicator
    const fieldCount = fieldDefinitions.filter((def) =>
      availableFields.includes(def.id)
    ).length;
    const countSpan = document.createElement('span');
    countSpan.className = 'section-field-count';
    countSpan.style.cssText = `
      font-size: 0.875rem;
      color: #6b7280;
      font-weight: normal;
      margin-left: 0.25rem;
    `;
    countSpan.textContent = `(${fieldCount} fields)`;
    sectionLabel.appendChild(countSpan);

    headerDiv.appendChild(sectionCheckbox);
    headerDiv.appendChild(sectionLabel);
    categoryDiv.appendChild(headerDiv);

    const gridDiv = document.createElement('div');
    gridDiv.className = 'field-grid';

    fieldDefinitions.forEach((fieldDef) => {
      if (availableFields.includes(fieldDef.id)) {
        const fieldItem = document.createElement('div');
        fieldItem.className = 'field-item';

        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.id = `field-${fieldDef.id}`;

        // Check ALL fields by default (changed from essential only)
        checkbox.checked = true;
        // Trigger initial field selection update to count the pre-checked essential fields
        this.updateFieldSelection();
        // Select all fields by default for better UX
        this.selectAllFields();

        const label = document.createElement('label');
        label.setAttribute('for', `field-${fieldDef.id}`);

        // Add custom indicators
        let labelText = fieldDef.label;
        if (customData) {
          const customIndicator = this.getCustomIndicator(
            fieldDef.id,
            customData
          );
          if (customIndicator) {
            labelText += ` ${customIndicator}`;
          }
        }
        label.innerHTML = labelText;

        fieldItem.appendChild(checkbox);
        fieldItem.appendChild(label);
        gridDiv.appendChild(fieldItem);
      }
    });

    categoryDiv.appendChild(gridDiv);

    // Add event listener for section-level checkbox
    sectionCheckbox.addEventListener('change', (e) => {
      const isChecked = e.target.checked;
      const categoryCheckboxes = gridDiv.querySelectorAll(
        'input[type="checkbox"]'
      );

      // Update all checkboxes in this category
      categoryCheckboxes.forEach((checkbox) => {
        checkbox.checked = isChecked;
      });

      // Update the main field selection
      this.updateFieldSelection();

      // Update the section checkbox state based on individual checkboxes
      this.updateSectionCheckboxState(sectionCheckbox, categoryCheckboxes);
    });

    // Add event listeners to individual checkboxes to update section state
    const individualCheckboxes = gridDiv.querySelectorAll(
      'input[type="checkbox"]'
    );
    individualCheckboxes.forEach((checkbox) => {
      checkbox.addEventListener('change', () => {
        this.updateSectionCheckboxState(sectionCheckbox, individualCheckboxes);
      });
    });

    // Set initial section checkbox state
    setTimeout(() => {
      this.updateSectionCheckboxState(sectionCheckbox, individualCheckboxes);
    }, 100);

    return categoryDiv;
  }

  /**
   * Update section checkbox state based on individual field checkboxes
   * - Checked: if all individual checkboxes are checked
   * - Unchecked: if no individual checkboxes are checked
   * - Indeterminate: if some but not all individual checkboxes are checked
   */
  updateSectionCheckboxState(sectionCheckbox, individualCheckboxes) {
    const checkedCount = Array.from(individualCheckboxes).filter(
      (cb) => cb.checked
    ).length;
    const totalCount = individualCheckboxes.length;

    if (checkedCount === 0) {
      // No checkboxes checked
      sectionCheckbox.checked = false;
      sectionCheckbox.indeterminate = false;
    } else if (checkedCount === totalCount) {
      // All checkboxes checked
      sectionCheckbox.checked = true;
      sectionCheckbox.indeterminate = false;
    } else {
      // Some checkboxes checked (indeterminate state)
      sectionCheckbox.checked = false;
      sectionCheckbox.indeterminate = true;
    }
  }

  getCustomIndicator(fieldId, customData) {
    const standardValues = {
      status: ['Open', 'In Progress', 'Closed', 'ReOpened'],
      type: ['Issue', 'Request', 'Question', 'Remark'],
      priority: ['Low', 'Normal', 'High', 'Critical'],
    };

    switch (fieldId) {
      case 'status':
        if (customData.status && customData.status.count > 0) {
          const customCount = customData.status.values.filter(
            (value) => !standardValues.status.includes(value)
          ).length;
          return customCount > 0
            ? `<span class="custom-indicator">(${customCount} custom)</span>`
            : '';
        }
        break;
      case 'type':
        if (customData.type && customData.type.count > 0) {
          const customCount = customData.type.values.filter(
            (value) => !standardValues.type.includes(value)
          ).length;
          return customCount > 0
            ? `<span class="custom-indicator">(${customCount} custom)</span>`
            : '';
        }
        break;
      case 'priority':
        if (customData.priority && customData.priority.count > 0) {
          const customCount = customData.priority.values.filter(
            (value) => !standardValues.priority.includes(value)
          ).length;
          return customCount > 0
            ? `<span class="custom-indicator">(${customCount} custom)</span>`
            : '';
        }
        break;
      case 'labels':
        return customData.labels && customData.labels.count > 0
          ? `<span class="custom-indicator">(${customData.labels.count} found)</span>`
          : '';
      case 'stage':
        return customData.stage && customData.stage.count > 0
          ? `<span class="custom-indicator">(${customData.stage.count} found)</span>`
          : '';
    }
    return '';
  }

  attachFieldSelectionListeners() {
    // Re-attach event listeners for dynamically created checkboxes
    document
      .querySelectorAll('.field-item input[type="checkbox"]')
      .forEach((checkbox) => {
        // Create a bound function reference to avoid duplicate listeners
        const boundHandler = this.updateFieldSelection.bind(this);
        checkbox.removeEventListener('change', boundHandler);
        checkbox.addEventListener('change', boundHandler);
      });

    // Trigger initial field selection update to count the pre-checked essential fields
    this.updateFieldSelection();
  }

  getFieldMapping() {
    // Map checkbox IDs to CSV/Excel field names - updated to match dynamic UI
    return {
      'field-title': 'title',
      'field-description': 'description',
      'field-status': 'status',
      'field-type': 'type',
      'field-priority': 'priority',
      'field-stage': 'stage',
      'field-labels': 'labels', // Ensure labels mapping exists for all BCF versions
      'field-assignedTo': 'assignedTo',
      'field-creationDate': 'creationDate',
      'field-creationAuthor': 'creationAuthor',
      'field-modifiedDate': 'modifiedDate',
      'field-modifiedAuthor': 'modifiedAuthor',
      'field-dueDate': 'dueDate',
      'field-sourceFile': 'sourceFile',
      'field-projectName': 'projectName',
      'field-bcfVersion': 'bcfVersion',
      'field-topicGuid': 'topicGuid',
      'field-commentsCount': 'commentsCount',
      'field-topicIndex': 'topicIndex',
      'field-viewpointsCount': 'viewpointsCount',
      'field-commentNumber': 'commentNumber',
      'field-commentDate': 'commentDate',
      'field-commentAuthor': 'commentAuthor',
      'field-commentText': 'commentText',
      'field-commentStatus': 'commentStatus',
      // BCF 3.0 specific field mappings (only active when BCF 3.0 content is present)
      'field-serverAssignedId': 'serverAssignedId',
      'field-referenceLinks': 'referenceLinks',
      'field-documentReferences': 'documentReferences',
      'field-headerFiles': 'headerFiles',
      'field-viewpointIndex': 'viewpointIndex',
      // Complete BCF camera coordinate mappings (available in all BCF versions)
      'field-cameraType': 'cameraType',
      'field-CameraViewPointX': 'CameraViewPointX',
      'field-CameraViewPointY': 'CameraViewPointY',
      'field-CameraViewPointZ': 'CameraViewPointZ',
      'field-CameraDirectionX': 'CameraDirectionX',
      'field-CameraDirectionY': 'CameraDirectionY',
      'field-CameraDirectionZ': 'CameraDirectionZ',
      'field-CameraUpVectorX': 'CameraUpVectorX',
      'field-CameraUpVectorY': 'CameraUpVectorY',
      'field-CameraUpVectorZ': 'CameraUpVectorZ',
      'field-FieldOfView': 'FieldOfView',
      'field-ViewToWorldScale': 'ViewToWorldScale',

      // Legacy coordinate mappings (for backward compatibility)
      'field-cameraPosX': 'cameraPosX',
      'field-cameraPosY': 'cameraPosY',
      'field-cameraPosZ': 'cameraPosZ',
      'field-cameraTargetX': 'cameraTargetX',
      'field-cameraTargetY': 'cameraTargetY',
      'field-cameraTargetZ': 'cameraTargetZ',
    };
  }

  getSelectedFieldNames() {
    const mapping = this.getFieldMapping();
    const selectedFieldNames = [];

    this.selectedFields.forEach((fieldId) => {
      if (mapping[fieldId]) {
        selectedFieldNames.push(mapping[fieldId]);
      }
    });

    return selectedFieldNames;
  }

  handleDragOver(event) {
    event.preventDefault();
    event.currentTarget.classList.add('drag-over');
  }

  handleDragLeave(event) {
    event.currentTarget.classList.remove('drag-over');
  }

  handleDrop(event) {
    event.preventDefault();
    event.currentTarget.classList.remove('drag-over');

    const files = Array.from(event.dataTransfer.files);
    this.handleFiles(files);
  }

  handleFileSelect(event) {
    const files = Array.from(event.target.files);
    this.handleFiles(files);
  }

  handleFiles(files) {
    // Filter for BCF files
    const bcfFiles = files.filter(
      (file) =>
        file.name.toLowerCase().endsWith('.bcf') ||
        file.name.toLowerCase().endsWith('.bcfzip') ||
        file.type === 'application/zip'
    );

    if (bcfFiles.length === 0) {
      this.showUserFeedback(
        'Please select valid BCF files (.bcf or .bcfzip)',
        'error'
      );
      return;
    }

    this.selectedFiles = bcfFiles;
    this.displaySelectedFiles();
  }

  displaySelectedFiles() {
    const fileList = document.getElementById('file-list');
    const selectedFilesList = document.getElementById('selected-files');

    selectedFilesList.innerHTML = '';

    this.selectedFiles.forEach((file) => {
      const listItem = document.createElement('li');
      listItem.innerHTML = `
                <span>${this.escapeHtml(file.name)}</span>
                <span class="file-size">${this.formatFileSize(file.size)}</span>
            `;
      selectedFilesList.appendChild(listItem);
    });

    fileList.classList.remove('hidden');
  }

  formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  async processFiles() {
    if (this.selectedFiles.length === 0) return;

    this.showSection('status-section');
    this.showProcessingStatus('Processing BCF files...', true);

    this.parsedData = [];

    for (const [i, file] of this.selectedFiles.entries()) {
      this.showProcessingStatus(
        `Processing ${file.name} (${i + 1}/${this.selectedFiles.length})...`,
        true
      );
      await this.processFile(file);
    }

    if (this.parsedData.length === 0) {
      this.handleNothingParsed();
      return;
    }

    this.showProcessingStatus('Processing complete!', false);
    this.displayResults();
  }

  /**
   * Parses one file into parsedData. A rejected or broken file is reported
   * and skipped, so the rest of the batch still runs.
   * @param {File} file - The selected BCF file
   * @returns {Promise<void>}
   */
  async processFile(file) {
    try {
      const bcfData = await BCFParser.parse(file, (info) =>
        this.confirmOversizeFile(info)
      );
      this.parsedData.push(bcfData);
      this.reportTopicIssues(bcfData);

      // Small delay to show progress
      await new Promise((resolve) => setTimeout(resolve, 500));
    } catch (error) {
      // The parser has already logged the error to the console
      this.showUserFeedback(`${file.name}: ${error.message}`, 'error');
    }
  }

  /**
   * Warns when topics were skipped, or when the file yielded no topics at all,
   * so a report is never missing topics without the user knowing
   * @param {Object} bcfData - Parsed file with topics and skippedTopics
   */
  reportTopicIssues(bcfData) {
    const skippedCount = (bcfData.skippedTopics || []).length;

    if (skippedCount > 0) {
      this.showUserFeedback(
        `${bcfData.filename}: ${skippedCount} topic(s) skipped because markup.bcf is missing or could not be read.`,
        'warning',
        0 // stays until closed: the report is missing data
      );
    }

    if (bcfData.topics.length === 0) {
      this.showUserFeedback(
        `${bcfData.filename}: no topics found. Topic folders must sit at the top level of the BCF ZIP, each with a markup.bcf.`,
        'warning',
        0
      );
    }
  }

  /**
   * Warns that a file is over a size limit and asks whether to load it anyway
   * @param {Object} info - { name, actualBytes, limitBytes, measure }
   * @returns {boolean} True to load the file, false to skip it
   */
  confirmOversizeFile({ name, actualBytes, limitBytes, measure }) {
    const actual = BCFParser.formatSize(actualBytes);
    const limit = BCFParser.formatSize(limitBytes);

    return confirm(
      `${name}\n\n${measure} is ${actual}, over the ${limit} limit.\n\n` +
        'The whole file and its snapshots are held in browser memory, so processing may be slow, ' +
        'or the tab may freeze or crash and lose any unsaved work in it.\n\n' +
        'Select OK to load it anyway, or Cancel to skip this file.'
    );
  }

  /**
   * Returns to the upload screen when every file in the batch was rejected
   */
  handleNothingParsed() {
    this.showSection('upload-section');

    // Without this, choosing the same file again would not fire 'change'
    document.getElementById('file-input').value = '';

    this.showUserFeedback(
      'No files were processed. Choose another file to continue.',
      'warning'
    );
  }

  showProcessingStatus(message, showSpinner) {
    const statusText = document.getElementById('status-text');
    const spinner = document.querySelector('.spinner');

    statusText.textContent = message;

    if (showSpinner) {
      spinner.classList.remove('hidden');
    } else {
      spinner.classList.add('hidden');
    }
  }

  async displayResults() {
    if (this.parsedData.length === 0) return;

    // Calculate summary stats
    let totalTopics = 0;
    let projectNames = new Set();
    let bcfVersions = new Set();

    this.parsedData.forEach((data) => {
      totalTopics += data.topics.length;
      if (data.project.name) projectNames.add(data.project.name);
      if (data.version) bcfVersions.add(data.version);
    });

    // Update summary info with safety checks
    const projectNameElement = document.getElementById('project-name');
    const bcfVersionElement = document.getElementById('bcf-version');
    const topicCountElement = document.getElementById('topic-count');
    const filesProcessedElement = document.getElementById('files-processed');

    if (projectNameElement) {
      projectNameElement.textContent =
        projectNames.size === 1
          ? Array.from(projectNames)[0]
          : `${projectNames.size} projects`;
    }

    if (bcfVersionElement) {
      bcfVersionElement.textContent =
        bcfVersions.size === 1
          ? Array.from(bcfVersions)[0]
          : Array.from(bcfVersions).join(', ');
    }

    if (topicCountElement) {
      topicCountElement.textContent = totalTopics;
    }

    if (filesProcessedElement) {
      filesProcessedElement.textContent = this.parsedData.length;
    }

    // Update field selection UI with discovered custom data
    this.updateFieldSelectionWithCustomData();

    // Enable export buttons (if fields are selected) with safety checks
    this.updateFieldCount();

    // Update button text with safety check
    const exportExcelButton = document.getElementById('export-excel');
    if (exportExcelButton) {
      exportExcelButton.textContent = 'Download Excel';
    }

    // Display preview data
    this.displayPreviewTable();
    if (this.advancedPreview) {
      this.advancedPreview.initialize();
      this.advancedPreview.updateData(this.parsedData);
    }

    // Store parsed data for lazy image loading
    // Don't extract images yet - this happens when Image Viewer tab is clicked
    if (this.imageViewer) {
      this.imageViewer.initialize();
      // Store data but don't extract images yet
      this.imageViewer.parsedData = this.parsedData;
    }

    // Initialize Analytics Dashboard with parsed data
    if (this.analyticsDashboard) {
      this.analyticsDashboard.initialize();
      await this.analyticsDashboard.updateData(this.parsedData);
    }

    this.showSection('results-section');

    // Attach export button listeners now that the UI is built
    this.attachExportListeners();

    // FINAL VALIDATION: Test coordinate field availability
    this.validateCoordinateFieldImplementation();
  }

  /**
   * Validate that coordinate fields are properly implemented
   * This helps debug any remaining issues
   */
  validateCoordinateFieldImplementation() {
    if (!window.BCF_DEBUG_MODE) return;

    this.debugLog('🔍 FINAL VALIDATION: Coordinate Field Implementation');

    // Check UI field discovery
    const coordinateCheckboxes = document.querySelectorAll(
      'input[id*="Camera"], input[id*="FieldOfView"], input[id*="ViewToWorldScale"], input[id*="cameraPos"], input[id*="cameraTarget"]'
    );
    this.debugLog(
      `✅ Found ${coordinateCheckboxes.length} coordinate checkboxes in UI`
    );

    // Check parsed data
    let totalTopicsWithCoordinates = 0;
    let totalViewpointsWithCoordinates = 0;

    this.parsedData.forEach((bcfData) => {
      bcfData.topics.forEach((topic) => {
        if (topic.viewpoints && topic.viewpoints.length > 0) {
          const coordinateViewpoints = topic.viewpoints.filter(
            (vp) => vp.cameraType || vp.CameraViewPoint || vp.cameraPosition
          );

          if (coordinateViewpoints.length > 0) {
            totalTopicsWithCoordinates++;
            totalViewpointsWithCoordinates += coordinateViewpoints.length;
          }
        }
      });
    });

    this.debugLog('✅ Coordinate data summary:', {
      topicsWithCoordinates: totalTopicsWithCoordinates,
      viewpointsWithCoordinates: totalViewpointsWithCoordinates,
      coordinateFieldsInUI: coordinateCheckboxes.length,
      implementationComplete:
        coordinateCheckboxes.length >= 18 && totalViewpointsWithCoordinates > 0,
    });

    // Test field mapping
    const mapping = this.getFieldMapping();
    const coordinateFieldMappings = Object.keys(mapping).filter(
      (key) =>
        key.includes('Camera') ||
        key.includes('FieldOfView') ||
        key.includes('ViewToWorldScale') ||
        key.includes('cameraPos') ||
        key.includes('cameraTarget')
    );

    this.debugLog('✅ Field mapping validation:', {
      coordinateFieldMappings: coordinateFieldMappings.length,
      mappingComplete: coordinateFieldMappings.length >= 18,
    });

    if (
      coordinateCheckboxes.length >= 18 &&
      coordinateFieldMappings.length >= 18
    ) {
      this.debugLog('✅ Coordinate field implementation validated');
    } else {
      console.warn('⚠️ Coordinate field implementation may be incomplete');
    }
  }

  /**
   * Attach export button event listeners
   * Called after results are displayed to ensure buttons exist
   */
  attachExportListeners() {
    // Find the export controls container
    const exportControls = document.getElementById('main-export-controls');
    if (!exportControls) {
      console.error('❌ Export controls container not found');
      return;
    }

    // Check if buttons already exist
    let exportCsvBtn = document.getElementById('export-csv');
    let exportExcelBtn = document.getElementById('export-excel');

    if (!exportCsvBtn || !exportExcelBtn) {
      // Create export buttons container if it doesn't exist
      let exportButtonsContainer =
        exportControls.querySelector('.export-buttons');
      if (!exportButtonsContainer) {
        exportButtonsContainer = document.createElement('div');
        exportButtonsContainer.className = 'export-buttons';
        exportButtonsContainer.style.cssText = `
          margin-top: 1rem;
          padding: 1rem;
          border-top: 1px solid #e5e7eb;
          display: flex;
          gap: 1rem;
          justify-content: flex-start;
        `;
        exportControls.appendChild(exportButtonsContainer);
      }

      // Create CSV button if it doesn't exist
      if (!exportCsvBtn) {
        exportCsvBtn = document.createElement('button');
        exportCsvBtn.id = 'export-csv';
        exportCsvBtn.className = 'btn btn-secondary';
        exportCsvBtn.textContent = 'Download CSV';
        exportCsvBtn.style.cssText = `
          padding: 0.5rem 1rem;
          background-color: white;
          color: #374151;
          border: 1px solid #d1d5db;
          border-radius: 0.375rem;
          cursor: pointer;
        `;
        exportButtonsContainer.appendChild(exportCsvBtn);
      }

      // Create Excel button if it doesn't exist
      if (!exportExcelBtn) {
        exportExcelBtn = document.createElement('button');
        exportExcelBtn.id = 'export-excel';
        exportExcelBtn.className = 'btn btn-primary';
        exportExcelBtn.textContent = 'Download Excel';
        exportExcelBtn.disabled = false; // Enable by default after processing
        exportExcelBtn.style.cssText = `
          padding: 0.5rem 1rem;
          background-color: #2563eb;
          color: white;
          border: none;
          border-radius: 0.375rem;
          cursor: pointer;
        `;
        exportButtonsContainer.appendChild(exportExcelBtn);
      }
    }

    // Now attach event listeners
    if (exportCsvBtn) {
      exportCsvBtn.addEventListener('click', this.exportCSV.bind(this));
    } else {
      console.error('❌ Export CSV button still not found');
    }

    if (exportExcelBtn) {
      exportExcelBtn.addEventListener('click', this.exportExcel.bind(this));
    } else {
      console.error('❌ Export Excel button still not found');
    }
  }

  displayPreviewTable() {
    const tbody = document.getElementById('preview-tbody');
    tbody.innerHTML = '';

    // Get first 5 topics across all files
    let topicCount = 0;
    const maxPreview = 5;
    let totalTopics = 0;
    let totalComments = 0;

    // Count totals
    for (const data of this.parsedData) {
      totalTopics += data.topics.length;
      for (const topic of data.topics) {
        totalComments += topic.comments ? topic.comments.length : 0;
      }
    }

    // Display first 5 topics
    for (const data of this.parsedData) {
      for (const topic of data.topics) {
        if (topicCount >= maxPreview) break;

        const row = document.createElement('tr');
        row.className = 'row-type-topic';
        row.innerHTML = `
        <td>${this.escapeHtml(topic.title || 'Untitled')}</td>
        <td><span class="status-badge status-${(topic.topicStatus || 'unknown')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')}">${this.escapeHtml(
          topic.topicStatus || 'Unknown'
        )}</span></td>
        <td><span class="priority-badge priority-${(topic.priority || 'normal')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')}">${this.escapeHtml(
          topic.priority || 'Normal'
        )}</span></td>
        <td>${this.escapeHtml(topic.creationAuthor || 'Unknown')}</td>
        <td>${this.formatDate(topic.creationDate)}</td>
      `;
        tbody.appendChild(row);
        topicCount++;
      }
      if (topicCount >= maxPreview) break;
    }

    // Update simple preview summary
    const summaryElement = document.getElementById('simple-summary');
    if (summaryElement) {
      summaryElement.innerHTML = `
  Showing ${Math.min(
    5,
    totalTopics
  )} of ${totalTopics} topics, ${totalComments} total comments. 
  <strong>Switch to Advanced Preview for full functionality.</strong>
`;
    }
  }

  formatDate(dateString) {
    if (!dateString) return 'Unknown';
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString();
    } catch {
      return 'Invalid Date';
    }
  }

  exportCSV() {
    try {
      const selectedFields = this.getSelectedFieldNames();
      if (selectedFields.length === 0) {
        this.showUserFeedback(
          'Please select at least one field to export',
          'warning'
        );
        return;
      }

      const csvData = CSVExporter.export(this.parsedData, selectedFields);

      // Generate filename using template system
      const filename = this.generateExportFilename('csv');

      this.downloadFile(csvData, filename, 'text/csv');

      // Add to processing history
      this.addToProcessingHistory('csv', selectedFields.length);
    } catch (error) {
      console.error('Error exporting CSV:', error);
      this.showUserFeedback(`Error exporting CSV: ${error.message}`, 'error');
    }
  }

  exportExcel() {
    try {
      const selectedFields = this.getSelectedFieldNames();
      if (selectedFields.length === 0) {
        this.showUserFeedback(
          'Please select at least one field to export',
          'warning'
        );
        return;
      }

      const excelBuffer = ExcelExporter.export(this.parsedData, selectedFields);

      // Generate filename using template system
      const filename = this.generateExportFilename('xlsx');

      this.downloadExcelFile(excelBuffer, filename);

      // Add to processing history
      this.addToProcessingHistory('excel', selectedFields.length);
    } catch (error) {
      console.error('Error exporting Excel:', error);
      this.showUserFeedback(`Error exporting Excel: ${error.message}`, 'error');
    }
  }

  downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    URL.revokeObjectURL(url);
  }

  downloadExcelFile(buffer, filename) {
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    URL.revokeObjectURL(url);
  }

  showSection(sectionId) {
    // Hide all sections
    document.querySelectorAll('main .card').forEach((card) => {
      card.classList.add('hidden');
    });

    // Show target section
    document.getElementById(sectionId).classList.remove('hidden');
  }

  /**
   * Standardized error and feedback messaging
   * Shows a non-blocking toast with a dismiss button. Errors stay until
   * dismissed; other types disappear on their own.
   * @param {string} message - The message to display
   * @param {string} type - Type of message: 'error', 'warning', 'success', 'info'
   * @param {number|null} duration - Milliseconds to show the message, 0 = until dismissed.
   *   Defaults by type: error 0, warning 8000, success 4000, info 5000
   */
  showUserFeedback(message, type = 'error', duration = null) {
    const defaultDurations = { error: 0, warning: 8000, success: 4000, info: 5000 };
    const kind = type in defaultDurations ? type : 'info';
    const timeout = duration === null ? defaultDurations[kind] : duration;

    this.debugLog(`User feedback (${kind}):`, message);

    const toast = document.createElement('div');
    toast.className = `feedback-toast feedback-${kind}`;
    // Errors and warnings interrupt screen readers; other types wait politely
    toast.setAttribute('role', kind === 'error' || kind === 'warning' ? 'alert' : 'status');

    const text = document.createElement('span');
    text.className = 'feedback-message';
    text.textContent = message;

    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'feedback-close';
    close.setAttribute('aria-label', 'Dismiss message');
    close.textContent = '×';
    close.addEventListener('click', () => toast.remove());

    toast.append(text, close);
    this.getFeedbackContainer().appendChild(toast);

    if (timeout > 0) {
      setTimeout(() => toast.remove(), timeout);
    }
  }

  /**
   * Get (or lazily create) the fixed container that holds feedback toasts
   * @returns {HTMLElement} The toast container
   */
  getFeedbackContainer() {
    let container = document.getElementById('feedback-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'feedback-container';
      container.className = 'feedback-container';
      document.body.appendChild(container);
    }
    return container;
  }

  /**
   * Debug logging that respects debug mode setting
   * @param {string} message - Debug message
   * @param {any} data - Optional data to log
   */
  debugLog(message, data = null) {
    if (window.BCF_DEBUG_MODE) {
      if (data !== null) {
        console.log(message, data);
      } else {
        console.log(message);
      }
    }
  }

  /**
   * Toggle debug mode on/off
   * Can be called from browser console: window.bcfApp.toggleDebugMode()
   */
  toggleDebugMode() {
    window.BCF_DEBUG_MODE = !window.BCF_DEBUG_MODE;
    try {
      localStorage.setItem('bcf_debug', window.BCF_DEBUG_MODE.toString());
    } catch {
      // Storage unavailable; debug mode applies for this session only
    }
    console.log(
      '🔧 Debug mode',
      window.BCF_DEBUG_MODE ? 'ENABLED' : 'DISABLED'
    );

    if (window.BCF_DEBUG_MODE) {
      console.log(
        '💡 Debug features active. Use window.bcfApp.debugLog() for conditional logging.'
      );
    }

    return window.BCF_DEBUG_MODE;
  }

  escapeHtml(text) {
    return HtmlUtils.escape(text);
  }

  generateExportFilename(extension) {
    // Get current template filename or use default
    let template = '{project_name}_BCF_Export_{date}';

    // Try to get template from configuration if available
    if (this.configManager && this.configManager.preferences.customFilename) {
      template = this.configManager.preferences.customFilename;
    }

    // Get project name from parsed data
    let projectName = 'BCF_Export';
    if (this.parsedData && this.parsedData.length > 0) {
      const firstProject = this.parsedData[0].project;
      if (firstProject && firstProject.name) {
        projectName = firstProject.name.replace(/[^a-zA-Z0-9]/g, '_');
      }
    }

    // Get current date and time
    const now = new Date();
    const date = now.toISOString().split('T')[0]; // YYYY-MM-DD
    const time = now.toTimeString().slice(0, 8).replace(/:/g, '-'); // HH-MM-SS

    // Replace template variables
    let filename = template
      .replace(/{project_name}/g, projectName)
      .replace(/{date}/g, date)
      .replace(/{time}/g, time)
      .replace(/{template_name}/g, 'Export');

    // Add extension
    filename += `.${extension}`;

    return filename;
  }

  addToProcessingHistory(exportFormat, fieldCount) {
    if (!this.configManager) return;

    // Calculate summary data
    let totalTopics = 0;
    let totalComments = 0;
    let projectName = 'Unknown';
    let filename = 'Unknown';

    if (this.parsedData && this.parsedData.length > 0) {
      this.parsedData.forEach((data) => {
        totalTopics += data.topics.length;
        data.topics.forEach((topic) => {
          totalComments += topic.comments ? topic.comments.length : 0;
        });
      });

      projectName = this.parsedData[0].project.name || 'Unknown';
      filename = this.parsedData[0].filename || 'Unknown';
    }

    const historyData = {
      filename: filename,
      projectName: projectName,
      topicCount: totalTopics,
      commentCount: totalComments,
      fieldsSelected: fieldCount,
      exportFormat: exportFormat,
      templateUsed: 'Manual selection', // Will be enhanced later for actual templates
    };

    this.configManager.addToHistory(historyData);
  }

  /**
   * Enhanced tab switching with Image Viewer support
   * This method handles the logic for switching between tabs
   */
  switchToTab(tabName) {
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

    // Show/hide export controls based on tab
    const exportControls = document.getElementById('main-export-controls');
    if (exportControls) {
      if (tabName === 'simple' || tabName === 'advanced') {
        exportControls.style.display = 'block';
      } else {
        exportControls.style.display = 'none';
      }
    }

    // Handle tab-specific initialization
    if (tabName === 'advanced' && this.advancedPreview) {
      this.advancedPreview.buildAdvancedTableHeaders();
      this.advancedPreview.renderAdvancedTable();
    } else if (tabName === 'image-viewer') {
      // Initialize image viewer when tab is first opened (async for lazy loading)
      this.initializeImageViewer().catch((error) => {
        console.error('Error initializing Image Viewer:', error);
      });
    } else if (tabName === 'analytics') {
      // Initialize analytics dashboard when tab is opened
      this.initializeAnalyticsDashboard().catch((error) => {
        console.error('Error initializing Analytics Dashboard:', error);
      });
    } else if (tabName === 'configuration' && this.configManager) {
      this.configManager.refreshConfigurationDisplay();
    }
  }

  /**
   * Initialize the Image Viewer tab
   * This will be enhanced in the next step to show actual BCF images
   */
  async initializeImageViewer() {
    if (this.parsedData && this.parsedData.length > 0 && this.imageViewer) {
      // BCF files are loaded - trigger lazy image extraction
      this.imageViewer.initialize();
      await this.imageViewer.updateData(this.parsedData);
    } else if (this.imageViewer && this.imageViewer.parsedData) {
      // Use stored data if available
      this.imageViewer.initialize();
      await this.imageViewer.updateData(this.imageViewer.parsedData);
    } else {
      // No BCF files loaded yet - show the no images message
      const noImagesMessage = document.getElementById('no-images-message');
      const imageCardsContainer = document.getElementById(
        'image-cards-container'
      );
      const imagePagination = document.getElementById('image-pagination');

      if (noImagesMessage) noImagesMessage.style.display = 'block';
      if (imageCardsContainer) imageCardsContainer.style.display = 'none';
      if (imagePagination) imagePagination.style.display = 'none';
    }
  }

  /**
   * Initialize the Analytics Dashboard tab
   * This handles real-time chart generation when the tab is accessed
   */
  async initializeAnalyticsDashboard() {
    if (
      this.parsedData &&
      this.parsedData.length > 0 &&
      this.analyticsDashboard
    ) {
      // BCF files are loaded - update analytics with current data
      this.analyticsDashboard.initialize();
      await this.analyticsDashboard.updateData(this.parsedData);
    } else if (this.analyticsDashboard) {
      // No BCF files loaded yet - show the no data message
      this.analyticsDashboard.initialize();
      this.analyticsDashboard.showNoDataMessage();
    } else {
      console.warn('Analytics Dashboard not available');
    }
  }
}

// Utility function for scrolling to export options
function scrollToExportOptions() {
  const exportSection = document.querySelector('.export-controls');
  if (exportSection) {
    exportSection.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });

    // Briefly highlight the export section
    exportSection.style.transition = 'background-color 0.3s ease';
    exportSection.style.backgroundColor = 'var(--primary)';
    exportSection.style.backgroundColor = 'rgba(37, 99, 235, 0.1)';

    setTimeout(() => {
      exportSection.style.backgroundColor = '';
    }, 2000);
  }
}

// Initialize app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  new BCFSleuthApp();
});
