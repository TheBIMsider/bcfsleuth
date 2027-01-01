# JSDoc Documentation for BCFSleuth Utilities

This document provides comprehensive JSDoc comments for all utility modules and optimized methods in BCFSleuth. Add these comments to their respective files to maintain professional documentation standards.

## js/utils/coordinate-utils.js

```javascript
/**
 * @fileoverview Centralized coordinate handling utilities for BCF files
 * Provides unified coordinate extraction, formatting, and processing across all BCF versions
 * @author BCFSleuth Development Team
 * @version 2.3.0
 */

/**
 * Coordinate utilities for BCF file processing
 * Handles all coordinate operations including extraction, formatting, and validation
 * @namespace CoordinateUtils
 */
const CoordinateUtils = {

    /**
     * Formats a coordinate value to 3 decimal places
     * @param {number|string} value - The coordinate value to format
     * @returns {string} Formatted coordinate value with 3 decimal precision
     * @example
     * CoordinateUtils.formatCoordinate(123.456789) // Returns "123.457"
     */
    formatCoordinate(value) {
        // Implementation...
    },

    /**
     * Gets the viewpoint shown for a topic in the preview and exports.
     * Picks among viewpoints with camera data (viewpoint.bcfv first), or among
     * all viewpoints if none has any.
     * @param {Object} topic - BCF topic object containing viewpoints
     * @returns {Object|null} Primary viewpoint object or null if none found
     */
    getPrimaryViewpoint(topic) {
        // Implementation...
    },

    /**
     * Extracts specific BCF coordinate value from primary viewpoint
     * @param {Object} topic - BCF topic object
     * @param {string} type - Coordinate type (CameraViewPoint, CameraDirection, CameraUpVector)
     * @param {string} axis - Coordinate axis (X, Y, Z)
     * @returns {string} Formatted coordinate value or empty string
     * @example
     * CoordinateUtils.getPrimaryViewpointBCFCoordinate(topic, 'CameraViewPoint', 'X')
     */
    getPrimaryViewpointBCFCoordinate(topic, type, axis) {
        // Implementation...
    },

    /**
     * Checks whether a viewpoint has camera values worth showing
     * @param {Object} viewpoint - Parsed viewpoint
     * @returns {boolean} True if the viewpoint has camera data
     */
    hasCameraData(viewpoint) {
        // Implementation...
    },

    /**
     * Gets a topic's viewpoints that have camera data
     * @param {Object} topic - BCF topic object
     * @returns {Object[]} Viewpoints with camera data, in original order
     */
    getCameraViewpoints(topic) {
        // Implementation...
    },

    /**
     * Picks viewpoint.bcfv (or GUID viewpoint-generic) from a list, else the first
     * @param {Object[]} viewpoints - Viewpoints to choose from
     * @returns {Object|undefined} Selected viewpoint
     */
    selectPrimaryViewpoint(viewpoints) {
        // Implementation...
    },

    /**
     * Gets a viewpoint's unformatted camera values as flat fields
     * @param {Object} viewpoint - Parsed viewpoint
     * @returns {Object} Values keyed by COORDINATE_FIELDS names
     */
    getCameraFields(viewpoint) {
        // Implementation...
    },

    /**
     * Checks whether a point has any component that is not null
     * @param {Object} point - Object holding the components (e.g. {X, Y, Z})
     * @param {string[]} keys - Component keys to test
     * @returns {boolean} True if the point exists and any component is not null
     */
    hasAnyComponent(point, keys) {
        // Implementation...
    },

    /**
     * Checks whether a single viewpoint carries any BCF or legacy coordinate data.
     * Decides whether the viewpoint gets its own export row.
     * @param {Object} viewpoint - Parsed viewpoint
     * @returns {boolean} True if the viewpoint has any camera/coordinate data
     */
    viewpointHasCoordinateData(viewpoint) {
        // Implementation...
    }
};

/**
 * Camera and legacy coordinate field names shared by the CSV and Excel exporters
 * @type {string[]}
 */
CoordinateUtils.COORDINATE_FIELDS;
```

## js/utils/pdf-utils.js

```javascript
/**
 * @fileoverview Centralized PDF generation utilities for BCFSleuth
 * Provides consistent PDF creation, formatting, and content management
 * @author BCFSleuth Development Team
 * @version 2.3.0
 */

/**
 * PDF generation utilities for report creation
 * Handles standardized PDF formatting, cover pages, and content layout
 * @namespace PDFUtils
 */
const PDFUtils = {

    /**
     * Adds a standardized cover page to PDF document
     * @param {Object} pdf - jsPDF document instance
     * @param {string} reportType - Type of report (Grid, Detailed, Summary)
     * @param {number} imageCount - Total number of images in report
     * @param {string} projectName - Name of the project
     * @param {Object} stats - Project statistics object
     * @returns {Object} Modified PDF document with cover page
     */
    addStandardizedCoverPage(pdf, reportType, imageCount, projectName, stats) {
        // Implementation...
    },

    /**
     * Wraps text to fit within specified width in PDF
     * @param {Object} pdf - jsPDF document instance
     * @param {string} text - Text to wrap
     * @param {number} maxWidth - Maximum width for text wrapping
     * @param {Object} [options]
     * @param {boolean} [options.preserveLineBreaks=false] - Keep line breaks and blank lines
     * @returns {Array<string>} Array of text lines that fit within width
     */
    wrapTextForPDF(pdf, text, maxWidth, options) {
        // Implementation...
    },

    /**
     * Generates consistent PDF filename based on project and report type
     * @param {string} projectName - Project name for filename
     * @param {string} reportType - Type of report being generated
     * @param {Date} date - Date for filename timestamp
     * @returns {string} Formatted filename string
     * @example
     * PDFUtils.generatePDFFilename("Project ABC", "Detailed", new Date())
     * // Returns "Project_ABC_Detailed_Report_2025-08-14.pdf"
     */
    generatePDFFilename(projectName, reportType, date) {
        // Implementation...
    },

    /**
     * Truncates text to specified length with ellipsis
     * @param {string} text - Text to truncate
     * @param {number} maxLength - Maximum character length
     * @returns {string} Truncated text with ellipsis if needed
     */
    truncateText(text, maxLength) {
        // Implementation...
    },

    /**
     * Sanitizes filename by removing invalid characters
     * @param {string} filename - Filename to sanitize
     * @returns {string} Sanitized filename safe for file system
     */
    sanitizeFilename(filename) {
        // Implementation...
    }
};
```

## js/utils/priority-utils.js

```javascript
/**
 * Shared priority ordering and missing-priority label
 * @namespace PriorityUtils
 */
class PriorityUtils {
    static ORDER = ['Low', 'Normal', 'Medium', 'High', 'Critical'];
    static NOT_SET = 'Not set';

    /**
     * @param {string} [priority] - Priority name
     * @returns {number} Index in ORDER (ignoring case), or -1
     */
    static rank(priority) {}

    /**
     * Compare by urgency: standard names, then others, then blanks
     * @param {string} [a] - First priority
     * @param {string} [b] - Second priority
     * @param {boolean} [asc=true] - True for least urgent first
     * @returns {number} Sort comparator result
     */
    static compare(a, b, asc = true) {}
}
```

## js/utils/color-manager.js

```javascript
/**
 * @fileoverview Centralized color management system for BCFSleuth
 * Provides consistent, accessible colors across charts, analytics, and UI elements
 * @author BCFSleuth Development Team
 * @version 2.3.0
 */

/**
 * Color management system for consistent application theming
 * Handles status colors, priority colors, and chart palette generation
 * @namespace ColorManager
 */
const ColorManager = {

    /**
     * Gets distinct colors for a set of values with context awareness
     * @param {Array} values - Array of values needing color assignment
     * @param {string} context - Context for color selection (status, priority, generic)
     * @returns {Array<string>} Array of color values in same order as input values
     * @example
     * ColorManager.getDistinctColors(['Open', 'Closed'], 'status')
     * // Returns ['#e74c3c', '#27ae60'] - red for open, green for closed
     */
    getDistinctColors(values, context) {
        // Implementation...
    },

    /**
     * Gets status-specific colors for BCF status values
     * @param {Array<string>} statuses - Array of status strings
     * @returns {Object} Map of status to color, unique until the spare colors run out
     */
    getStatusColors(statuses) {
        // Implementation...
    },

    /**
     * Colors for ordered categories, spread from light to dark
     * @param {number} count - Number of colors needed
     * @returns {Array<string>} Array of hex color strings
     */
    getSequentialColors(count) {
        // Implementation...
    },

    /**
     * Whether dark text reads better than white text on a color
     * @param {string} color - Six-digit hex color
     * @returns {boolean}
     */
    isLightColor(color) {
        // Implementation...
    },

    /**
     * Gets priority-specific colors for BCF priority values
     * @param {Array<string>} priorities - Array of priority strings
     * @returns {Array<string>} Array of colors optimized for priority visualization
     */
    getPriorityColors(priorities) {
        // Implementation...
    },

    /**
     * Generates Chart.js compatible color palette
     * @param {number} count - Number of colors needed
     * @returns {Array<string>} Array of hex color strings for Chart.js
     * @example
     * ColorManager.generateChartPalette(3)
     * // Returns ['#2563eb', '#dc2626', '#16a34a']
     */
    generateChartPalette(count) {
        // Implementation...
    }
};
```

## js/bcf-parser.js - Optimized Methods

```javascript
/**
 * Extracts and processes topic labels from BCF data
 * @param {Object} topicData - Raw topic data from BCF parsing
 * @param {Object} topic - Topic object to populate with label data
 * @returns {void} Modifies topic object in place
 * @private
 */
function extractTopicLabels(topicData, topic) {
    // Implementation...
}

/**
 * Processes custom fields for a BCF topic
 * @param {Object} topicData - Raw topic data containing custom fields
 * @param {Object} topic - Topic object to populate
 * @returns {void} Modifies topic object in place
 * @private
 */
function processTopicCustomFields(topicData, topic) {
    // Implementation...
}

/**
 * Processes viewpoint coordinate data for a topic
 * @param {Object} topic - Topic object to process
 * @param {Object} zip - JSZip instance containing BCF data
 * @returns {Promise<void>} Async processing of viewpoint coordinates
 * @private
 */
async function processTopicViewpoints(topic, zip) {
    // Implementation...
}

/**
 * Initializes topic data structure with basic BCF information
 * @param {Object} topicData - Raw topic data from BCF file
 * @returns {Object} Initialized topic object with basic data
 * @private
 */
function initializeTopicData(topicData) {
    // Implementation...
}

/**
 * Discovers image files associated with a BCF topic
 * @param {string} topicId - Unique identifier for the topic
 * @param {Object} zip - JSZip instance containing BCF data
 * @returns {Array<string>} Array of image file paths found for topic
 * @private
 */
function discoverTopicImageFiles(topicId, zip) {
    // Implementation...
}

/**
 * Matches viewpoints to their corresponding image files
 * @param {Array} viewpoints - Array of viewpoint objects
 * @param {Array<string>} imageFiles - Array of discovered image file paths
 * @returns {Array} Enhanced viewpoints with matched image references
 * @private
 */
function matchViewpointsToImages(viewpoints, imageFiles) {
    // Implementation...
}

/**
 * Extracts and stores image data for a topic
 * @param {Object} topic - Topic object to populate with image data
 * @param {Array<string>} imageFiles - Array of image file paths
 * @param {Object} zip - JSZip instance for file access
 * @returns {Promise<void>} Async extraction and storage of image data
 * @private
 */
async function extractAndStoreImageData(topic, imageFiles, zip) {
    // Implementation...
}

/**
 * Discovers viewpoint files (.bcfv) in topic folders
 * @param {Object} zip - JSZip instance containing BCF data
 * @returns {Array<Object>} Array of viewpoint file objects with topic associations
 * @private
 */
function discoverViewpointFiles(zip) {
    // Implementation...
}

/**
 * Processes viewpoint files and extracts coordinate data
 * @param {Array<Object>} viewpointFiles - Array of viewpoint file objects
 * @param {Object} zip - JSZip instance for file access
 * @returns {Promise<Object>} Object mapping topics to their coordinate data
 * @private
 */
async function processViewpointFiles(viewpointFiles, zip) {
    // Implementation...
}

/**
 * Logs comprehensive summary of coordinate extraction process
 * @param {Object} coordinateData - Extracted coordinate data by topic
 * @param {Array<Object>} viewpointFiles - Array of processed viewpoint files
 * @returns {void} Outputs detailed logging information
 * @private
 */
function logCoordinateExtractionSummary(coordinateData, viewpointFiles) {
    // Implementation...
}

/**
 * Finds camera element in viewpoint XML data
 * @param {Document} xmlDoc - Parsed XML document from viewpoint file
 * @returns {Object|null} Camera element and type information
 * @private
 */
function findCameraElement(xmlDoc) {
    // Implementation...
}

/**
 * Extracts X,Y,Z coordinates from camera elements
 * @param {Element} cameraElement - Camera XML element
 * @param {string} cameraType - Type of camera (perspective, orthogonal)
 * @returns {Object} Object containing extracted coordinate values
 * @private
 */
function extractCameraCoordinates(cameraElement, cameraType) {
    // Implementation...
}

/**
 * Extracts camera-specific properties like field of view
 * @param {Element} cameraElement - Camera XML element
 * @param {string} cameraType - Type of camera element
 * @returns {Object} Object containing camera properties
 * @private
 */
function extractCameraProperties(cameraElement, cameraType) {
    // Implementation...
}

/**
 * Creates backward compatibility coordinate structure
 * @param {Object} coordinates - Extracted coordinate data
 * @returns {Object} Coordinate data with legacy field support
 * @private
 */
function createBackwardCompatibilityCoordinates(coordinates) {
    // Implementation...
}
```

## js/image-viewer.js - Optimized Methods

```javascript
/**
 * Validates ZIP download request and confirms with user
 * @param {Array} selectedImages - Array of selected image objects
 * @returns {boolean} True if validation passes and user confirms
 * @private
 */
function validateZipDownload(selectedImages) {
    // Implementation...
}

/**
 * Creates ZIP archive with selected images
 * @param {Array} selectedImages - Array of image objects to include
 * @param {Function} progressCallback - Callback for progress updates
 * @returns {Promise<Blob>} ZIP file blob ready for download
 * @private
 */
async function createZipWithImages(selectedImages, progressCallback) {
    // Implementation...
}

/**
 * Generates and initiates ZIP file download
 * @param {Blob} zipBlob - ZIP file blob to download
 * @param {string} filename - Filename for the ZIP download
 * @returns {void} Initiates browser download
 * @private
 */
function generateAndDownloadZip(zipBlob, filename) {
    // Implementation...
}

/**
 * Initializes PDF document with setup and cover page
 * @param {string} reportType - Type of PDF report being generated
 * @param {Object} projectStats - Project statistics for cover page
 * @returns {Object} Initialized jsPDF document instance
 * @private
 */
function initializePDFDocument(reportType, projectStats) {
    // Implementation...
}

/**
 * Adds detailed pages to PDF with progress tracking
 * @param {Object} pdf - jsPDF document instance
 * @param {Array} imagesToExport - Array of images for detailed pages
 * @param {Function} progressCallback - Progress update callback
 * @returns {Promise<Object>} Updated PDF document
 * @private
 */
async function addDetailedPagesWithProgress(pdf, imagesToExport, progressCallback) {
    // Implementation...
}

/**
 * Adds summary pages to PDF with progress tracking
 * @param {Object} pdf - jsPDF document instance
 * @param {Array} imagesToExport - Array of images for summary layout
 * @param {number} imagesPerPage - Number of images per summary page
 * @param {Function} progressCallback - Progress update callback
 * @returns {Promise<Object>} Updated PDF document
 * @private
 */
async function addSummaryPagesWithProgress(pdf, imagesToExport, imagesPerPage, progressCallback) {
    // Implementation...
}

/**
 * Adds summary images to a single PDF page
 * @param {Object} pdf - jsPDF document instance
 * @param {Array} pageImages - Array of images for this page
 * @param {number} imagesPerPage - Images per page configuration
 * @returns {void} Adds images to current PDF page
 * @private
 */
function addSummaryImagesToPage(pdf, pageImages, imagesPerPage) {
    // Implementation...
}

/**
 * Adds header section to detailed PDF page
 * @param {Object} pdf - jsPDF document instance
 * @param {Object} image - Image object with metadata
 * @returns {number} Y position after header addition
 * @private
 */
function addDetailedPageHeader(pdf, image) {
    // Implementation...
}

/**
 * Adds metadata section to detailed PDF page
 * @param {Object} pdf - jsPDF document instance
 * @param {Object} image - Image object with metadata
 * @param {number} startY - Starting Y position for metadata
 * @returns {number} Y position after metadata addition
 * @private
 */
function addDetailedPageMetadata(pdf, image, startY) {
    // Implementation...
}

/**
 * Adds individual metadata item to PDF page
 * @param {Object} pdf - jsPDF document instance
 * @param {string} label - Metadata field label
 * @param {string} value - Metadata field value
 * @param {number} x - X position for metadata item
 * @param {number} y - Y position for metadata item
 * @returns {number} Updated Y position after item addition
 * @private
 */
function addMetadataItem(pdf, label, value, x, y) {
    // Implementation...
}
```

## js/advanced-preview.js - Optimized Methods

```javascript
/**
 * Flatten BCF data into table rows (topic rows, followed by that topic's
 * comment rows and additional-viewpoint rows)
 * @param {Array} parsedData - Parsed BCF files
 * @returns {Array<Object>} Flat row objects for the preview table
 */
flattenBCFData(parsedData) {
    // Orchestrates createTopicRow, createCommentRows, createViewpointRows
}

/**
 * Build comment rows for a topic, oldest first. Sorts topic.comments in place.
 * @param {Object} bcfFile - Parsed BCF file the topic belongs to
 * @param {Object} topic - Parsed topic
 * @param {number} topicNumber - 1-based topic number across all files
 * @returns {Array<Object>} Comment rows (empty if the topic has no comments)
 */
createCommentRows(bcfFile, topic, topicNumber) {
    // Implementation...
}

/**
 * Build rows for a topic's additional viewpoints (those beyond the primary
 * viewpoint already shown in the topic row)
 * @returns {Array<Object>} Viewpoint rows (empty unless topic has 2+ viewpoints)
 */
createViewpointRows(bcfFile, topic, topicNumber) {
    // Implementation...
}

/**
 * Get the viewpoints of a topic that have camera data
 * (delegates to CoordinateUtils.getCameraViewpoints)
 * @param {Object} topic - Parsed topic
 * @returns {Array<Object>} Viewpoints with coordinate data, in original order
 */
getCoordinateViewpoints(topic) {
    // Implementation...
}

/**
 * Pick the viewpoint shown in the topic row: the main viewpoint.bcfv if
 * present, otherwise the first viewpoint
 * (delegates to CoordinateUtils.selectPrimaryViewpoint)
 * @param {Array<Object>} viewpoints - Viewpoints with coordinate data
 * @returns {Object|undefined} Selected viewpoint
 */
selectCoordinateViewpoint(viewpoints) {
    // Implementation...
}

/**
 * Create the HTML for one table cell, formatted for its field type
 * @param {Object} row - Flattened table row
 * @param {string} columnField - Row property the column reads from
 * @param {string} originalField - Field ID that decides the formatting
 * @returns {string} <td> HTML
 */
createFormattedCell(row, columnField, originalField) {
    // Chooses a formatter via formatCellByField, then buildCellHtml
}

/**
 * Choose the formatter for a field. Returns either { html } (a finished
 * cell) or a partial { value, cssClass, fullText, needsTooltip }.
 * @param {Object} row - Flattened table row
 * @param {string} field - Field ID
 * @param {*} value - Raw cell value (already defaulted to '')
 * @returns {Object} Formatted cell parts
 */
formatCellByField(row, field, value) {
    // Implementation...
}

/**
 * Assemble the final <td>, adding a tooltip attribute when needed
 * @param {{value: *, cssClass: string, fullText: string, needsTooltip: boolean}} cell
 * @returns {string} <td> HTML
 */
buildCellHtml(cell) {
    // Implementation...
}

/**
 * Order rows by the active sort column. Only topic rows are compared; each
 * topic's comment and viewpoint rows stay under it in their own order.
 * @param {Array<Object>} rows - Topic rows and their visible child rows
 * @returns {Array<Object>} The rows in display order
 */
sortRows(rows) {
    // Implementation...
}

/**
 * Make each truncated cell show its full text on hover, keyboard focus or
 * tap. Runs after every table render.
 */
setupTooltips() {
    // createTooltip once, then bindTooltipCell per cell
}
```

The remaining helpers (`createTopicRow`, `createCommentRow`, `createViewpointRow`, `formatStatusCell`, `formatPriorityCell`, `formatDueDateCell`, `formatCommentTextCell`, `formatCoordinateCell`, `formatDefaultCell`, `createHeaderCell` and the tooltip methods) have JSDoc in the source.

## js/utils/file-utils.js

```javascript
/**
 * Trigger a browser download for a Blob, then release its object URL.
 * The URL is revoked in a finally block so it is freed even if the click throws.
 * @param {Blob} blob - Content to download
 * @param {string} filename - Suggested file name for the download
 * @returns {void}
 */
static downloadBlob(blob, filename) {
    // Implementation...
}
```

## js/utils/focus-utils.js

```javascript
/**
 * Keep Tab and Shift+Tab inside a dialog. Toast messages are part of the
 * cycle: some stay until dismissed and are shown on top of an open dialog.
 * @param {KeyboardEvent} event - Tab keydown event
 * @param {HTMLElement} dialog - Open dialog element
 * @returns {void}
 */
static trapTab(event, dialog) {
    // Implementation...
}
```

## js/utils/zoom-utils.js

```javascript
/**
 * Zoom an element and keep its offset within reach
 * @param {HTMLElement} element - Image or canvas
 * @param {number} zoom - Scale factor, 1 is 100%
 */
static apply(element, zoom) {
    // Implementation...
}

/**
 * Return an element to 100% in the middle
 * @param {HTMLElement} element - Image or canvas
 */
static reset(element) {
    // Implementation...
}

/**
 * Let the user drag a zoomed element. Call once per element.
 * @param {HTMLElement} element - Image or canvas
 */
static enablePan(element) {
    // Implementation...
}
```

## js/utils/details-panel.js

```javascript
/**
 * Fill the panel, replacing what it held
 * @param {HTMLElement} panel - Panel element
 * @param {Array<[string, *]>} rows - Label and value pairs, shown as plain text;
 *   rows with an empty value are left out
 */
static render(panel, rows) {
    // Implementation...
}

/**
 * Show or hide the panel
 * @param {HTMLElement} panel - Panel element
 * @param {HTMLElement} button - Button that toggles it
 * @param {boolean} open - True to show
 */
static setOpen(panel, button, open) {
    // Implementation...
}

/**
 * @param {HTMLElement|null} panel - Panel element
 * @returns {boolean} True when the panel is showing
 */
static isOpen(panel) {
    // Implementation...
}
```

## js/utils/dialog-utils.js

```javascript
/**
 * Ask the user a confirm question
 * @param {Object} options - title, message, confirmLabel, cancelLabel, danger
 * @returns {Promise<boolean>} True if confirmed, false if cancelled or Escape
 */
static confirm(options) {
    // Implementation...
}

/**
 * Show a dialog with one button per choice
 * @param {Object} options - title, message, choices ({value, label, danger}),
 *   cancelLabel
 * @returns {Promise<*>} The chosen value, or null when cancelled
 */
static choose(options) {
    // Implementation...
}
```

## js/utils/date-utils.js

```javascript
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
 * @returns {string} Formatted date
 */
static formatDate(dateString, options = {}) {
    // Implementation...
}

/**
 * Whether a due date is before the start of today (local time).
 * @param {string} [dueDateString] - Due date from BCF XML
 * @returns {boolean} False when the date is missing or unparseable
 */
static isOverdue(dueDateString) {
    // Implementation...
}
```

## js/utils/word-utils.js

```javascript
/**
 * Load the docx library on first use, so the page does not fetch it at startup
 * Resolves at once when window.docx already exists.
 * @returns {Promise<void>} Resolves when window.docx is available; rejects if the file fails to load
 */
static loadDocx() {
    // Implementation...
}

/**
 * Make docx ready for an export button: load it, check its components, and tell
 * the user while it loads or if it fails. Clicks during the load are ignored.
 * @param {Object} app - BCFSleuthApp, used for user messages
 * @returns {Promise<boolean>} True when the export should continue
 */
static async loadDocxForExport(app) {
    // Implementation...
}

/**
 * Create a paragraph holding a single text run
 * @param {string} text - Run text
 * @param {Object} [runOptions] - Extra TextRun options (bold, size, color, ...)
 * @param {Object} [paragraphOptions] - Extra Paragraph options (heading, alignment, spacing, ...)
 * @returns {Paragraph} docx Paragraph
 */
static createTextParagraph(text, runOptions = {}, paragraphOptions = {}) {
    // Implementation...
}

/**
 * Create a centered paragraph for an image, or an "[Image not available]"
 * paragraph if the image cannot be decoded
 * @param {Object} image - Image data ({imageData, imageType})
 * @param {{width: number, height: number}} size - Image size in the document
 * @param {Object|null} [spacing] - Paragraph spacing, omitted when null
 * @param {string} [context] - Where the image is going, used in the warning message
 * @returns {Paragraph} docx Paragraph
 */
static createImageParagraphWithFallback(image, size, spacing = null, context = 'Word document') {
    // Implementation...
}
```

`base64ToBytes`, `injectDocxScript` and `verifyDocxComponents` have JSDoc in the source.

## Report builders (js/image-viewer.js, js/analytics-dashboard.js)

```javascript
/**
 * Create Word document content for analytics report
 * @param {Object} reportData - Report data object
 * @returns {Array} Array of Word document elements
 */
async createAnalyticsWordContent(reportData) {
    // Orchestrates buildAnalyticsWordTitle, buildAnalyticsWordSummary,
    // buildAnalyticsWordResults, buildAnalyticsWordFooter
}

/**
 * Add one chart (title and image) to the charts PDF, starting a new page when
 * there is not enough room. On failure a short note is written in its place.
 * @param {jsPDF} pdf - PDF document
 * @param {string} chartKey - Chart key (status, priority, etc.)
 * @param {Chart} chart - Chart.js instance with a canvas
 * @param {{pageWidth: number, pageHeight: number, margin: number}} layout - Page layout in mm
 * @param {number} startY - Y position to start at
 * @returns {number} Y position below the chart
 */
addChartToPDF(pdf, chartKey, chart, layout, startY) {
    // Implementation...
}

/**
 * Load an image to find the size that fits the bounds while preserving its aspect ratio
 * @param {string} imageType - Image MIME type
 * @param {string} imageData - Base64 image data
 * @param {number} maxWidth - Maximum width
 * @param {number} maxHeight - Maximum height
 * @returns {Promise<{width: number, height: number}>} Fitted size; 80% of the bounds if the image cannot be loaded
 */
loadPDFImageDimensions(imageType, imageData, maxWidth, maxHeight) {
    // Implementation...
}
```

The other new helpers (`buildWordCover`, `buildWordGridTable`, `createWordImagePairCells`, `buildDetailedImageSection`, `buildDetailedMetadataParagraphs`, `buildSummaryWordPageHeader`, `getReportFields`, `getImageFilenames`, `generateWordDocumentForLayout`, `addPDFImagePlaceholder`, `drawPDFImageCard`, `createSummaryTableRow`, `createSummaryTableCell`, `createResultLineParagraph`, `addChartsPDFTitle`, `addChartsPDFSummary`, `calculateChartPDFSize`, `addChartsPDFFooters`, `calculateLightboxSize`, `applyLightboxCanvasSize`, `buildLightboxChartConfig`) have JSDoc in the source.

## js/analytics-data.js

```javascript
/**
 * @param {string} [status] - A topic's status
 * @returns {boolean} True for Closed, Resolved or Done, ignoring case and
 *   outer spaces
 */
static AnalyticsData.isClosed(status) {
    // Implementation...
}

/**
 * Counts of one field's values, most used first, then "Not set"
 * @param {Array<string|undefined>} values - The field's value for each topic
 * @returns {Object|null} Null when no topic has a value
 */
static AnalyticsData.getCategoryData(values) {
    // Implementation...
}
```

The other `get...Data(topics)` functions (status, priority, timeline, running total, author, assignee, due health, label and comment) have JSDoc in the source where their rules need it.

## js/analytics-charts.js

```javascript
/**
 * @param {string} key - Chart key, from AnalyticsCharts.getKeys()
 * @param {Object[]} topics - Dashboard topics that passed the filters
 * @param {string} [type] - One of the chart's types; its default if omitted
 * @returns {Object|null} Chart.js configuration, or null with nothing to draw
 */
static AnalyticsCharts.buildConfig(key, topics, type) {
    // Implementation...
}

/**
 * @returns {{types: Object<string, string>, hidden: Set<string>,
 *   added: Object[], order: string[], width: Object}} The saved chart choices;
 *   added holds each added chart's field and split, and order and width are
 *   checked when AnalyticsCharts applies them
 */
static ChartSettings.load() {
    // Implementation...
}

/**
 * @param {Object<string, string>} types - Chosen type by chart key
 * @param {Set<string>} hidden - Keys of the hidden charts
 */
static ChartSettings.save(types, hidden) {
    // Implementation...
}

/**
 * Puts the charts in a saved order, dropping unknown and repeated keys
 * @param {*} saved - The stored list of chart keys
 */
static AnalyticsCharts.applyOrder(saved) {
    // Implementation...
}

/**
 * Moves a shown chart among the shown ones; hidden charts keep their places
 * @param {string} key - Chart to move
 * @param {'earlier'|'later'|'top'} direction - Where to move it
 * @param {Set<string>} hidden - Keys of the hidden charts
 * @returns {number} Its new place among the shown charts, from 0
 */
static AnalyticsCharts.move(key, direction, hidden) {
    // Implementation...
}

/** @returns {boolean} Whether the chart's card spans the whole row */
static AnalyticsCharts.isWide(key) {
    // Implementation...
}

/**
 * @param {string} key - Chart key
 * @param {boolean} wide - Whether its card spans the whole row
 */
static AnalyticsCharts.setWide(key, wide) {
    // Implementation...
}

/** Takes the saved widths by chart key, dropping unknown charts and values */
static AnalyticsCharts.applyWidths(saved) {
    // Implementation...
}

/** Restores the default chart order and widths */
static AnalyticsCharts.resetLayout() {
    // Implementation...
}

/**
 * @param {string} field - Field charted
 * @param {string} split - Field it is split by
 * @returns {string|null} The new chart's key; null for a pair it cannot chart
 *   or has added, or a chart past the limit
 */
static AnalyticsCharts.addChart(field, split) {
    // Implementation...
}

/**
 * @param {Object[]} topics - Dashboard topics
 * @param {Object} main - The field charted, from CHART_FIELDS
 * @param {Object} split - The field splitting it
 * @returns {Object|null} One series per split value; null when no topic has a
 *   value for either field
 */
static AnalyticsData.getSplitData(topics, main, split) {
    // Implementation...
}
```

## js/markdown-report.js

```javascript
/**
 * Build the text-only Markdown report. All BCF text is escaped.
 * @param {Object} report
 * @param {string} report.note - Trusted text quoted under the heading
 * @param {Array<{label: string, value: string}>} report.header - Summary lines
 * @param {Array<{label: string, value: string}>} report.filters - Active filters
 * @param {Array<Object>} report.topics - title, fields, description, comments (optional status), optional viewpoints and imageNames
 * @returns {string} Markdown text
 */
static build({ note, header, filters, topics }) {
    // Implementation...
}
```

## App helpers (js/app.js)

```javascript
/**
 * Wires up all static UI event listeners (file input, buttons, field
 * selection controls, preview tabs). Each area has its own helper.
 */
setupEventListeners() {
    // Orchestrates setupFileInputListeners, setupProcessButtonListener,
    // setupExportButtonListeners, setupFieldSelectionControlListeners,
    // setupTabListeners
}

/**
 * Attaches click handlers that switch preview tabs. Falls back to any
 * `.tab-button` when none are inside `.preview-tabs`.
 */
setupTabListeners() {
    // Implementation...
}
```

`discoverAvailableFields` orchestrates `discoverTopicFields`, `discoverBCF30TopicFields`, `discoverViewpointFields` (with `viewpointHasCoordinates`), `discoverCommentFields` and `buildDiscoveryResult`. `rebuildFieldSelectionUI` orchestrates `buildTopicCategory`, `buildDatesAuthorsCategory`, `buildFileProjectCategory`, `buildCommentsCountsCategory`, `buildBCF30Category` and `buildViewpointCoordinatesCategory`, which take `(discoveredFields, customData)` and return an element or `null`. All of them have JSDoc in the source. The top-level constant `FIELD_CATEGORY_DEFINITIONS` holds the category field ID/label pairs; the camera field list is `CoordinateUtils.COORDINATE_FIELDS`.

## Phase 5 helpers (bcf-parser.js, advanced-preview.js, image-viewer.js)

```javascript
/**
 * Collects the comments of a document into topic.comments, skipping
 * GUIDs already seen.
 * @param {Document} doc - Parsed markup.bcf or comments.bcf
 * @param {Object} topic - Topic receiving the comments
 * @param {Set<string>} existingGuids - GUIDs already collected
 * @param {boolean} trackNewGuids - Add new GUIDs to the set (markup pass only)
 */
static collectComments(doc, topic, existingGuids, trackNewGuids) {
    // Implementation...
}

/**
 * Collects the unique enumeration values for one keyword (status, type,
 * priority, label) from an extensions.xsd document.
 * @param {Document} doc - Parsed extensions.xsd
 * @param {string} keyword - Lowercase keyword matched against the enumeration's parent name
 * @returns {Array<string>} Unique values in document order
 */
static extractEnumerationValues(doc, keyword) {
    // Implementation...
}
```

The other new helpers (`buildComment`, `findMatchingTopics`, `matchesSearch`, `getSearchableValues`, `matchesTopicDropdowns`, `matchesDueDateFilter`, `isRowVisibleByExpansion`, `compareRows`, `compareNumbers`, `compareStrings`) have JSDoc in the source.

## File size limits (bcf-parser.js, app.js)

```javascript
/**
 * Parses a BCF file into the shared bcfData structure
 * @param {File} file - The selected .bcf or .bcfzip file
 * @param {Function|null} onOversize - Async callback `(info) => boolean`, called
 *   when a size limit is exceeded. Resolve true to load anyway, false to skip.
 *   Without a callback an oversize file is rejected.
 * @returns {Promise<Object>} Parsed BCF data
 * @throws {Error} When the file is rejected, unreadable or not a valid BCF
 */
static async parse(file, onOversize = null) {
    // Implementation...
}

/**
 * Sums the unpacked size every entry declares in the ZIP header, without
 * inflating anything
 * @param {Object} zip - Loaded JSZip archive
 * @returns {Promise<number>} Total unpacked size in bytes
 * @throws {Error} When an entry's size cannot be read
 */
static async getUnpackedSize(zip) {
    // Implementation...
}
```

The related helpers (`formatSize`, `getEntrySize`, `checkSizeLimit`, `loadArchive`, and in `app.js` `processFile`, `confirmOversizeFile`, `handleNothingParsed`) have JSDoc in the source.

## Simple Preview export (simple-preview.js, csv-exporter.js, excel-exporter.js, app.js)

- `SimplePreview.exportAs(format)` downloads the shown rows as `'csv'` or `'excel'` and records the export in the processing history.
- `SimplePreview.buildExportTable(formatDate)` returns `{ headers, fields, rows }` for the visible columns plus the export-only ones.
- `SimplePreview.updateExportControls()` enables the export buttons when the table has rows.
- `CSVExporter.exportTable(headers, rows)` returns CSV text with a UTF-8 byte-order mark.
- `CSVExporter.escapeCsvField(field)` quotes a cell and prefixes an apostrophe to text a spreadsheet would run as a formula; plain numbers are unchanged. Both CSV exports use it.
- `ExcelExporter.exportTable(headers, rows, sheetName, { fields, bcfDataArray })` returns XLSX content with the title and summary block.
- `ExcelExporter.requireLibrary()` and `ExcelExporter.writeWorkbook(worksheet, sheetName)` are shared with `export`.
- `BCFSleuthApp.updateExportControlsVisibility(tabName)` shows Export Options on the Advanced and Configuration tabs only.

## Usage Instructions

### Adding JSDoc Comments to Files

1. **Copy the appropriate JSDoc comments** for each file from this guide
2. **Add comments above each function/method** in the respective JavaScript files
3. **Maintain consistent formatting** with proper indentation and spacing
4. **Update @version tags** when making changes to methods

### JSDoc Generation (Optional)

To generate HTML documentation from these comments:

```bash
# Install JSDoc globally
npm install -g jsdoc

# Generate documentation
jsdoc js/utils/*.js js/*.js -d docs/jsdoc

# Or with configuration file
jsdoc -c jsdoc.conf.json
```

### Documentation Standards

- **Use `@param`** for all method parameters with type and description
- **Use `@returns`** for return values with type and description
- **Use `@example`** for complex methods to show usage
- **Use `@private`** for internal helper methods
- **Use `@namespace`** for utility object collections
- **Keep descriptions concise** but comprehensive
- **Update comments** when modifying method signatures

### Benefits

- **IDE Support**: Enhanced autocomplete and parameter hints
- **Code Documentation**: Automatic documentation generation
- **Team Collaboration**: Clear method contracts and usage examples
- **Maintenance**: Easier understanding of method purpose and usage
- **Professional Standards**: Industry-standard documentation practices

This JSDoc documentation provides comprehensive coverage of all optimized methods and utility modules, enabling professional development practices and easier maintenance of the BCFSleuth codebase.

## Shared helpers added by the refactor pass

- `DateUtils.getDateStamp(date?)` returns a YYYY-MM-DD stamp for the local day; `DateUtils.sortCommentsByDate(comments)` sorts in place, oldest first.
- `DateUtils.matchesCreatedFilter(dateString, choice)` applies a "Created" filter choice (`''` for all, `today`, `this-week`, `this-month`, `last-30-days`, `last-90-days`, `this-year`, a calendar period, or a month label); a missing date matches only `''`.
- `DateUtils.toMonthLabel(date)` returns a "January 2024" label; `DateUtils.listMonths(dateStrings)` returns the labels present, most recent first.
- `DateUtils.matchesDueFilter(due, choice)` applies a "Due Date" filter choice to a YYYY-MM-DD date (`''` if none); unknown choices match everything.
- `DateUtils.matchesCalendarPeriod(day, period)` tests a whole calendar month or year relative to today (`last-month`, `next-month`, `last-year`, `two-years-ago`, `three-years-ago`); returns `null` for any other period.
- `DateUtils.isDueWithinDays(due, firstDay, lastDay)` tests a range of days counted from today, inclusive.
- `DateUtils.compareDates(a, b, asc)` is a sort comparator that keeps missing and unreadable dates last in both directions.
- `WordUtils.downloadDocument(doc, filename)` saves a docx document, falling back to base64 packing.
- `BCFParser.parseXml(xml)` parses XML text; bad XML yields a document holding a `parsererror` element.
- `CSVExporter.formatReferenceLinks(links, separator)` is also used by the Excel export, with a line break as separator.

## js/topic-markdown.js

```javascript
/**
 * Download the Advanced Preview export as Markdown
 * @param {Object} app - BCFSleuthApp instance
 * @param {Array<Object>} rows - {topic, fileName, projectName, bcfVersion}, in print order
 * @param {string[]} fieldNames - Export fields to include
 * @returns {void}
 */
static download(app, rows, fieldNames) {
    // Implementation...
}

/**
 * Download the Simple Preview export as a Markdown table
 * @param {Object} app - BCFSleuthApp instance
 * @param {Array<Object>} rows - Topic rows behind the table
 * @param {{headers: string[], rows: string[][]}} table - As exported to CSV
 * @returns {void}
 */
static downloadTable(app, rows, table) {
    // Implementation...
}
```

## js/utils/filter-utils.js

- `FilterUtils.getOptionLists(items)` returns the `project`, `status`, `priority`, `assignee` and `author` dropdown values in display order.
- `FilterUtils.updateSelectOptions(selectId, options)` rebuilds a select's data-driven options, keeping the fixed ones and the selection.
- `FilterUtils.matchesExact(item, filters)` tests the dropdown filters; `FilterUtils.matchesSearch(item, search)` tests title, description, author and project name, ignoring case.
- `FilterUtils.sortStatuses(statuses)` sorts in place: `STATUS_ORDER` first, then alphabetically.
