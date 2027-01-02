# BCFSleuth Developer Guide

## Architecture Overview

BCFSleuth V2.3 features a production-ready architecture with centralized utilities, optimized methods, and professional code organization. This guide covers the key concepts for developers working with the codebase.

### Code Quality Achievements
- **95% duplicate code reduction** (800+ lines → 40 lines)
- **25+ duplicate methods eliminated**
- **18 focused helper methods** extracted from large methods
- **73% average reduction** in method sizes
- **A+ production code quality**

## Utility Modules

### CoordinateUtils (`js/utils/coordinate-utils.js`)

**Purpose**: Centralized coordinate handling for all BCF operations

```javascript
// Basic coordinate formatting
const formatted = CoordinateUtils.formatCoordinate(123.456789); // "123.457"

// Get primary viewpoint from topic
const viewpoint = CoordinateUtils.getPrimaryViewpoint(topic);

// Extract specific coordinate values
const cameraX = CoordinateUtils.getPrimaryViewpointBCFCoordinate(
    topic, 'CameraViewPoint', 'X'
);

// Check a viewpoint for camera values
if (CoordinateUtils.hasCameraData(viewpoint)) {
    // Process coordinates
}
```

**Key Methods**:
- `formatCoordinate(value)` - 3-decimal precision formatting
- `getPrimaryViewpoint(topic)` - The viewpoint whose values the preview, CSV and Excel show for a topic (rule below)
- `hasCameraData(viewpoint)` - Whether a viewpoint has camera values worth showing (used for selection)
- `getCameraViewpoints(topic)` - A topic's viewpoints that pass `hasCameraData`, in original order
- `selectPrimaryViewpoint(viewpoints)` - `viewpoint.bcfv` (or GUID `viewpoint-generic`) if in the list, otherwise the first
- `getCameraFields(viewpoint)` - The 18 unformatted camera values as flat fields
- `getPrimaryViewpointBCFCoordinate(topic, type, axis)` - BCF coordinate access
- `viewpointHasCoordinateData(viewpoint)` - Whether a single viewpoint has any camera data (decides if it gets its own export row)
- `hasAnyComponent(point, keys)` - Whether a point has any non-null component
- `COORDINATE_FIELDS` - Static list of the 18 camera and legacy coordinate field names, shared by both exporters

**Primary viewpoint rule**: only viewpoints with camera data are considered, and `selectPrimaryViewpoint` picks among them, so an empty `viewpoint.bcfv` does not hide another viewpoint's values. If no viewpoint has camera data, the same pick is made from all of them.

### PDFUtils (`js/utils/pdf-utils.js`)

**Purpose**: Consistent PDF generation across all report types

```javascript
// Add standardized cover page
PDFUtils.addStandardizedCoverPage(pdf, 'Detailed', 25, 'Project ABC', stats);

// Wrap text for PDF constraints
const wrappedLines = PDFUtils.wrapTextForPDF(pdf, longText, maxWidth);

// Generate consistent filenames
const filename = PDFUtils.generatePDFFilename('Project ABC', 'Summary', new Date());
```

**Key Methods**:
- `addStandardizedCoverPage()` - Consistent cover page formatting
- `wrapTextForPDF()` - Smart text wrapping for PDF constraints; pass `{ preserveLineBreaks: true }` to keep the text's own line breaks and blank lines
- `truncateText()` - Cuts text to a length with `...`, preferring a word boundary (also used by the preview table)
- `sanitizeFilename()` - Filename-safe text, at most 50 characters (also used by the analytics exports)
- `generatePDFFilename()` - Standardized filename generation
- `calculateImageDimensions()` - Aspect-ratio-preserving image sizing (used by `ImageViewer` for PDF and Word image sizes)
- `preparePDFImage()` - Decodes a snapshot and redraws it as a full-size JPEG before embedding (jsPDF stores PNGs almost uncompressed); JPEGs are embedded as they are
- `wrapSegmentsForPDF()` / `drawSegmentLine()` - Wrap and draw a line made of colored runs
- `addPageNumbers()` - "Page N" on every page after the cover
- `getImageFormat()` - Maps an image MIME type to the jsPDF format name (`PNG`, `GIF`, `WEBP`, default `JPEG`)

Note: `ImageViewer.drawPDFImage` draws the report images itself and prepares and sizes them with `PDFUtils.preparePDFImage` and `calculateImageDimensions`.

### WordUtils (`js/utils/word-utils.js`)

**Purpose**: Shared building blocks for Word (docx) report content, and the loader for the docx library. The content helpers require `window.docx` at call time.

```javascript
// Single-run paragraph: text, TextRun options, Paragraph options
WordUtils.createTextParagraph('Title', { bold: true, size: 32 }, { spacing: { after: 400 } });

// Centered image paragraph; becomes "[Image not available]" if the base64 data can't be decoded
WordUtils.createImageParagraphWithFallback(image, { width: 400, height: 300 }, { before: 200, after: 300 }, 'Word document');
```

**Key Methods**:
- `loadDocxForExport(app)` - What export buttons await: shows a toast while docx loads or if it fails, returns `false` if the export should stop, and ignores clicks on either exporter during the load
- `verifyDocxComponents(app)` - Checks that the loaded library has the components the reports need; called by `loadDocxForExport`
- `loadDocx()` - Adds the `libs/docx.iife.js` script tag on first use and returns a shared promise; a failed load removes the tag so the next call retries
- `createTextParagraph()` - Paragraph with one `TextRun`; extra options are spread after `text` / `children`
- `base64ToBytes()` - Base64 string to `Uint8Array` for `ImageRun`
- `createNumberedSection()` - Section with a page number on every page but the cover
- `createSegmentParagraph()` - Paragraph of several runs; a run with a color is bold in that color
- `createImageParagraphWithFallback()` - Centered image paragraph with the "[Image not available]" fallback; the last argument names where the image is going in the warning message
- `downloadDocument(doc, filename)` - Saves a docx `Document` as a download, falling back to base64 packing

Load order: `word-utils.js` is loaded with the other utilities in `V02/index.html`, before the feature scripts.

On-demand docx: `libs/docx.iife.js` (about 1.1 MB) has no script tag in `index.html` and is fetched on the first Word export. Do not add `integrity` or `crossOrigin` to the injected tag, as they break loading when `index.html` is opened from disk; `check-libs.mjs` checks the file's hash against `libs/manifest.json`.

### FileUtils (`js/utils/file-utils.js`)

**Purpose**: The one place that hands a generated file to the browser as a download.

```javascript
FileUtils.downloadBlob(new Blob([csv], { type: 'text/csv' }), 'topics.csv');
```

`downloadBlob(blob, filename)` creates the object URL, clicks a temporary link and revokes the URL, even if the click throws. Build the `Blob` in the caller; do not repeat the link code.

### FocusUtils (`js/utils/focus-utils.js`)

**Purpose**: Keyboard focus handling for the image lightbox, chart lightbox, layout dialogs and help modal.

```javascript
if (e.key === 'Tab') FocusUtils.trapTab(e, dialogElement);
```

`trapTab(event, dialog)` keeps Tab and Shift+Tab inside the open dialog and any toast messages. Each dialog also moves focus to its close button on open, returns it to the opener on close, and closes on Escape.

### DialogUtils (`js/utils/dialog-utils.js`)

**Purpose**: Modal confirm and choice dialogs, used instead of `confirm()` and `prompt()`.

```javascript
const ok = await DialogUtils.confirm({ title: 'Delete', message: 'Sure?', danger: true });
const pick = await DialogUtils.choose({ title, message, choices: [{ value: 'new', label: 'Import new only' }] });
```

`confirm` resolves `true` or `false`; `choose` resolves the chosen value, or `null` when cancelled. Escape, the close button and the backdrop cancel. Focus starts on the first choice, or on Cancel for a `danger` choice. Text is set with `textContent`, so file and template names are not parsed as HTML. Callers must `await` the answer before acting.

### DateUtils (`js/utils/date-utils.js`)

**Purpose**: Shared date formatting, date sorting, the overdue rule and the Created and Due Date filters.

```javascript
DateUtils.formatDate(topic.creationDate, { style: 'iso', emptyValue: '' });
DateUtils.formatDate(topic.creationDate, { style: 'local' }); // on-screen YYYY-MM-DD, local day
DateUtils.isOverdue(topic.dueDate); // true when due before the start of today
DateUtils.matchesDueFilter(due, 'this-week'); // Due Date filter, Advanced Preview, BCF Viewer and Analytics
DateUtils.matchesCreatedFilter(topic.creationDate, 'last-90-days'); // Created filter, BCF Viewer and Analytics
DateUtils.listMonths(dates); // "January 2024" labels, most recent first
DateUtils.matchesCalendarPeriod(day, 'last-year'); // whole month or year; null for other choices
DateUtils.isDueWithinDays(due, 0, 7); // days counted from today, inclusive
DateUtils.compareDates(a, b, true); // sort order; missing dates last in both directions
DateUtils.getDateStamp(); // today as YYYY-MM-DD (UTC), for filenames
DateUtils.sortCommentsByDate(topic.comments); // oldest first, in place
```

`formatDate(dateString, { style, emptyValue, errorValue, warnOnError })` takes `style` `'date'` (default, locale date), `'iso'` (YYYY-MM-DD, UTC day), `'local'` (YYYY-MM-DD, local day) or `'localTime'` (`'local'` plus the locale time). Screens use the local styles; exports keep theirs. The views and exports deliberately differ, so each class keeps its own `formatDate` method that passes its options:

| Caller | Style | Missing date | Formatting throws |
|---|---|---|---|
| `AdvancedPreview` | `local` | `''` | original string |
| `CSVExporter` | `iso` | `''` | original string, with warning |
| `ExcelExporter` | `date` | `''` | original string, with warning |
| `ImageViewer.formatDisplayDate` (cards, lightbox, details, PDF and Word image reports) | `local` | `'Unknown Date'` | `'Invalid Date'` |
| `ConfigurationManager` | `localTime` | not checked | `'Unknown date'` |

An unparseable date throws for every style except `date`, which returns "Invalid Date".

### ZoomUtils (`js/utils/zoom-utils.js`)

**Purpose**: Zoom and drag-to-pan for the picture or chart in both lightboxes.

```javascript
ZoomUtils.enablePan(element); // once per element
ZoomUtils.apply(element, 1.6); // zoom, keeping the current position
ZoomUtils.reset(element); // back to 100%, centered
```

The element is moved with a CSS transform inside its parent and stops at the edges of its content (letterboxed images are measured by their own proportions). It gets the `can-pan` class, which shows the grab cursor, only while the zoomed content is larger than the parent. Both lightboxes leave Ctrl, Meta and Alt key combinations to the browser.

### DetailsPanel (`js/utils/details-panel.js`)

**Purpose**: The label and value list behind **Details** (image lightbox) and **Chart Info** (chart lightbox).

```javascript
DetailsPanel.render(panel, [['Status', 'Open'], ['Author', 'Ana']]);
DetailsPanel.setOpen(panel, button, !DetailsPanel.isOpen(panel));
```

Values are set with `textContent` and empty ones are left out. `setOpen` also keeps the button's `aria-expanded` in step. The panel sits with the picture inside `.lightbox-stage`: below it on larger screens, covering it on phones, so the chart is not resized there. On phones the CSS and `COMPACT_LIGHTBOX_QUERY` in `analytics-dashboard.js` must use the same media query.

### ColorManager (`js/utils/color-manager.js`)

**Purpose**: Professional color management with accessibility

```javascript
// Context-aware color assignment
const statusColors = ColorManager.getDistinctColors(['Open', 'Closed'], 'status');

// Status-specific colors
const colors = ColorManager.getStatusColors(['Open', 'In Progress', 'Closed']);

// Ordered ranges, light to dark
const bandColors = ColorManager.getSequentialColors(5);
```

**Key Methods**:
- `getDistinctColors(values, context)` - Smart color assignment
- `getStatusColors(statuses)` - Map of status to color; no two statuses share a color until the spare colors run out
- `getSequentialColors(count)` - Light-to-dark blues for ordered categories
- `isLightColor(color)` - Whether dark text reads better than white on a color
- `SERIES_COLORS` - Colors for the timeline, author, labels and running total charts
- `getPriorityColors(priorities)` - Priority-optimized colors
- `generateChartPalette(count)` - Chart.js compatible colors

- `OTHER_COLOR` - Gray for the "Other" value in circular and radar charts
- `NOT_SET_COLOR` - Gray for topics without a value
- `DUE_COLORS` - Slices of the Due Date Health chart

### AnalyticsData (`js/analytics-data.js`)

**Purpose**: Counts and groups the dashboard topics for each chart

```javascript
const data = AnalyticsData.getAssigneeData(topics); // null if nothing to draw
AnalyticsData.isClosed('Resolved'); // true
```

- `isClosed` is the one rule for open and closed: Closed, Resolved or Done, ignoring case and outer spaces
- `getSplitData(topics, field, split)` counts one `CHART_FIELDS` entry split by another, for added charts
- Each `get...Data` returns `{labels, values, colors}`, or `{labels, series: [{name, values, colors}]}` for several series
- Missing values are never invented: they are "Not set" or "Not assigned", or left out

### AnalyticsCharts and ChartSettings (`js/analytics-charts.js`)

**Purpose**: What each dashboard chart shows, how it is drawn, and which choices are remembered

```javascript
const config = AnalyticsCharts.buildConfig('status', topics, 'radar'); // null if nothing to draw
const { types, hidden, added, order, width } = ChartSettings.load();
added.forEach(({ field, split }) => AnalyticsCharts.addChart(field, split));
AnalyticsCharts.applyOrder(order); // after the added charts exist
AnalyticsCharts.applyWidths(width);
ChartSettings.save(types, hidden); // added, order and width come from AnalyticsCharts
```

- Each definition has a title, subtitle, table headings, allowed types, a default type and `getData(topics)`. A definition with one type gets no dropdown; `wide` makes a chart full width by default
- Added charts are definitions built at run time by `AnalyticsCharts.addChart` from two `CHART_FIELDS` entries (`values`, `colors`, and optionally `order`, `hasData`, `multiple`). Their titles use only the fields' fixed names, because card titles go into `innerHTML`
- Circular and radar charts show at most 10 values (9 largest and "Other"); `maxBars` limits a definition's bar charts
- Settings are stored under their own key, `bcfsleuth_analytics`, as `{"version":1,"types":{"status":"bar"},"hidden":["author"],"added":[{"field":"priority","split":"status","type":"stackedBar"}],"order":["author","status"],"width":{"status":"full"}}`. Only chart, field, type and width keys, never BCF content. Unusable values are ignored, and without storage the choices last for the session
- Hidden charts are not drawn, so read `AnalyticsDashboard.getDrawnCharts()` (dashboard order) rather than `this.charts` where order matters
- `AnalyticsCharts.getKeys()` is the dashboard order, so cards, lightbox and exports all follow it. `move` reorders only the shown charts' places, so a hidden chart keeps its own. `widths` holds only charts not at their default; read it with `isWide`
- Each card's "Arrange" controls are a disclosure of plain buttons (not an ARIA menu), so "Full width" can use `aria-pressed`

### PriorityUtils (`js/utils/priority-utils.js`)

**Purpose**: One priority order, and one rule for missing priorities

- `ORDER` - standard priorities, least to most urgent
- `rank(priority)` - position in `ORDER` (ignores case), or -1
- `compare(a, b, asc)` - sort comparator used by the preview and Images tabs; non-standard names follow the standard ones, blanks go last
- `NOT_SET` - label for missing priorities in totals and charts

A missing priority is never replaced with "Normal": per-topic values stay blank, and totals and charts count the topic as "Not set".

### FilterUtils (`js/utils/filter-utils.js`)

**Purpose**: The filters shared by the BCF Viewer, Analytics and Advanced Preview tabs, so they list the same choices and match the same way, and the "Sort by" rules of the BCF Viewer and Advanced Preview.

```javascript
const lists = FilterUtils.getOptionLists(items); // project, status, priority, assignee, author
FilterUtils.updateSelectOptions('image-status-filter', lists.status);
FilterUtils.matchesExact(item, filters); // every chosen dropdown matches
FilterUtils.matchesSearch(item, filters.search); // title, description, author, project
FilterUtils.getItem(bcfFile, topic, numberOffset); // values filtered and sorted
FilterUtils.compareItems(a, b, 'title', true); // "Sort by" choice, ascending
FilterUtils.showSortDirection('image-sort-direction', true); // arrow button
```

Items need `projectName`, `status`, `priority`, `assignedTo`, `author`, `title` and `description`. Statuses follow `STATUS_ORDER`, then alphabetically; priorities use `PriorityUtils`. Created and Due Date matching is in `DateUtils`.

### ThemeManager (`js/utils/theme-manager.js`)

**Purpose**: Light / Dark / System theme selection from the header dropdown

```javascript
ThemeManager.getChoice(); // 'system', 'light' or 'dark'
ThemeManager.setChoice('dark'); // apply and remember
```

- Loaded in `<head>`, unlike the other scripts, so the saved choice applies before the first paint (the CSP rules out an inline script)
- The choice has its own `localStorage` key, `bcfsleuth_theme`, separate from `bcfsleuth_config`
- `<html data-theme>` is always `light` or `dark`, with System already resolved. Style dark mode with `:where([data-theme='dark'])`, not `@media (prefers-color-scheme: dark)`, which would ignore the user's choice. `:where()` adds no specificity
- A `themechange` event fires on `document` each time a theme is applied; redraw anything CSS cannot restyle, such as chart canvases
- `Landing/` and `Docs/` load the same file from `../V02/js/utils/`, so they share the key and the choice. Serve the repo root when testing locally
- Their dark palettes are variables in one `@media screen { :root[data-theme='dark'] }` block per stylesheet, so printing stays light. `:root[...]` is needed there: `:where()` would lose to the light `:root` values

## Optimized Method Structure

### BCF Parser Optimization

The BCF parser has been transformed from monolithic methods to focused, testable units:

#### Before Optimization:
```javascript
// parseTopic() - 250 lines of complex logic
function parseTopic(topicData, zip) {
    // Extract labels (55 lines)
    // Process custom fields (10 lines)
    // Handle viewpoints (30 lines)
    // Initialize data (80 lines)
    // Discover images (20 lines)
    // Match viewpoints (70 lines)
    // Store image data (15 lines)
}
```

#### After Optimization:
```javascript
// parseTopic() - 80 lines, focused orchestration
function parseTopic(topicData, zip) {
    const topic = initializeTopicData(topicData);
    extractTopicLabels(topicData, topic);
    processTopicCustomFields(topicData, topic);
    await processTopicViewpoints(topic, zip);
    return topic;
}

// Individual focused methods (18 total)
function initializeTopicData(topicData) { /* 80 lines → focused initialization */ }
function extractTopicLabels(topicData, topic) { /* 55 lines → label processing */ }
function processTopicCustomFields(topicData, topic) { /* 10 lines → custom fields */ }
// ... 15 more focused helper methods
```

### Benefits of Optimized Structure:
- **Testability**: Each method can be unit tested independently
- **Readability**: Clear single responsibility for each method
- **Maintainability**: Easy to update specific functionality
- **Debugging**: Easier to isolate and fix issues
- **Performance**: Optimized execution paths

### BCF Viewer Optimization

Similar transformation applied to image processing:

```javascript
// Before: downloadImagesAsZip() - 80 lines
// After: 25 lines with focused helpers

async function downloadImagesAsZip(selectedImages) {
    if (!validateZipDownload(selectedImages)) return;
    
    const zipBlob = await createZipWithImages(selectedImages, updateProgress);
    const filename = generateZipFilename();
    generateAndDownloadZip(zipBlob, filename);
}

// Supporting focused methods
function validateZipDownload(selectedImages) { /* validation logic */ }
async function createZipWithImages(images, callback) { /* ZIP creation */ }
function generateAndDownloadZip(blob, filename) { /* download handling */ }
```

### Exporter Structure

`app.js` calls `CSVExporter.export` and `ExcelExporter.export` for the hierarchical exports; `SimplePreview` calls `exportTable` on each for its flat table. Everything else is a small static helper, so each step can be read and changed on its own.

**`CSVExporter`** (`js/csv-exporter.js`)
- `export` validates, calls `collectExportRows`, and joins the CSV text.
- `collectExportRows` walks files and topics; per topic it adds `buildTopicRow`, then `buildViewpointRows` and `buildCommentRows`.
- `buildTopicFieldMap` and `buildCameraFieldMap` map field names to values; `extractCameraFields` returns `CoordinateUtils.getCameraFields` for one viewpoint.
- `escapeCsvField` (both CSV exports) prefixes an apostrophe to text starting with `=`, `+`, `-`, `@`, tab or CR unless it is a plain number, because BCF files are untrusted input. `exportTable` also writes a UTF-8 byte-order mark; `export` does not.
- `getRowTypeLabel` and `isFieldHiddenForRow` apply the per-row-type field rules (`COMMENT_FIELDS`, `COMMENT_ROW_HIDDEN_FIELDS`, `VIEWPOINT_ROW_FIELDS`).

**`ExcelExporter`** (`js/excel-exporter.js`)
- `buildWorksheetData` assembles `buildTitleRows`, `buildSummaryRows` (via `summarizeBcfData`), the header row, then per topic the topic row, `buildViewpointSection` and `buildCommentSection`. `padRow` pads rows to the table width.
- Row builders (`buildTopicRow`, `buildViewpointRow`, `buildCommentRow`) build a field map and pass it to `buildRowFromFieldMap`. Camera field maps loop over `CAMERA_VECTORS`, `AXES` and `LEGACY_POINTS`.
- `formatWorksheet` applies widths and styles through `buildColumnWidths` (data table `COLUMN_WIDTH_GROUPS`, default `DEFAULT_COLUMN_WIDTH`), `findLayoutRows` and the `style...` methods.

**Shared logic** lives in `CoordinateUtils`: the coordinate field list, primary-viewpoint selection, reading a viewpoint's camera fields and the "does this viewpoint have camera data" tests. Do not copy these back into an exporter.

**Known difference (not changed):** the Excel topic row formats camera values through `getPrimaryViewpointBCFCoordinate`, which also falls back to legacy field names; the CSV topic row does not. Files that use the older names can show different camera values in the two exports.

**Browser support:** the exporters and `CoordinateUtils` use `static` class fields, which need Safari 14.1+ (current Chrome, Firefox and Edge are fine).

### Advanced Preview Structure

`js/advanced-preview.js` builds the preview table in two steps, each made of small helpers.

**Flattening** (`flattenBCFData`): loops over files and topics and, per topic, adds `createTopicRow`, then `createCommentRows` (oldest first; sorts `topic.comments` in place) and `createViewpointRows` (viewpoints beyond the primary one). Coordinates come from `getTopicCoordinateData`, which uses `getCoordinateViewpoints` + `selectCoordinateViewpoint` to choose the primary viewpoint and `extractViewpointCoordinates` to format it. All three delegate to `CoordinateUtils`, so the preview follows the same rule as the exports. Additional-viewpoint rows use the same selection, so the two stay in sync.

**Cell formatting** (`createFormattedCell`): `formatCellByField` picks a formatter (`formatStatusCell`, `formatPriorityCell`, `formatDueDateCell`, `formatCommentTextCell`, `formatCoordinateCell`, `formatDefaultCell`). Formatters return either a finished `{ html }` or partial cell parts; `buildCellHtml` fills in defaults and adds the tooltip attribute. To format a new field, add a case to `formatCellByField`. Coordinate fields are recognised through `CoordinateUtils.COORDINATE_FIELDS`.

**Headers** (`buildAdvancedTableHeaders`): `createHeaderCell` puts a button in each sortable `th`. The click listener is on the `th`, so Enter and Space on the button bubble up to it. `updateSortIndicators` sets the arrow and `aria-sort`, and runs again after the headers are rebuilt. The sorted header is styled from `aria-sort`, on both preview tables.

**Paging** (`groupByTopic`): pages count topics, not rows. `renderAdvancedTable`, `updatePaginationInfo`, `getTotalPages` and `focusExpandButton` all use the groups, so a topic's comment and viewpoint rows stay on its page.

**Pinned columns** (CSS only): the `#` and Title cells are sticky at the left, except on phones. `--pin-index-width` sets the `#` width and the Title offset, and body cells inherit the row background, so give every new row type an opaque background.

**Filters and "Sort by"**: each topic row carries a `filterItem` (`FilterUtils.getItem`, which the BCF Viewer uses too) with the same values and fallbacks as the BCF Viewer, so `FilterUtils` and `DateUtils` give both tabs the same results. The sort state is `sortField` and `sortDirection`. Columns listed in `HEADER_SORT_KEYS` sort by the matching "Sort by" choice (the `sortBy` getter); other columns compare cell values (`compareRows`). Search keeps its own rule, across all of a topic's rows.

**Truncated cells** (`setupTooltips`): runs after every table render. `createTooltip` builds the one shared tooltip and its page-level listeners (Escape, scroll, resize) once; `bindTooltipCell` makes each `[data-full-text]` cell focusable and shows the tooltip on hover, focus or tap. `positionTooltip` keeps it in the window, flips it above the cell when there is no room, and hides it once the cell is scrolled out of view (`isInView`).

**Known issues (not changed in the refactor):**
- The preview lists additional viewpoints by `CoordinateUtils.hasCameraData`, the exports by `viewpointHasCoordinateData`, which also accepts viewpoints with no camera; unifying them would change which viewpoint rows appear.

### Simple Preview Structure

`js/simple-preview.js` (`SimplePreview`, loaded before `app.js`) builds the Simple Preview tab: one row per topic across all loaded files.

**Columns** are defined in `SimplePreview.COLUMNS`; `getColumnKeys` picks them from the loaded BCF versions (2.0 has no due date, so it shows Created; a mix of 2.0 and newer shows both). Each row keeps its file name, project name and BCF version, which are not shown on screen.

**View**: `render` builds the rows, `applyView` filters them by the search term (over the text of the visible columns) and sorts them, and `renderPage` draws the current page. `getVisibleRows` and `getVisibleColumns` return the filtered, sorted rows (all pages) and the shown columns, for export.

**Export**: `exportAs` (`'csv'` or `'excel'`) builds a table of text with `buildExportTable`: the visible columns, then `EXPORT_COLUMNS` (Project Name always; BCF Version and File when more than one is loaded). Dates use the target exporter's `formatDate`. `CSVExporter.exportTable(headers, rows)` quotes like `export`; `ExcelExporter.exportTable(headers, rows, sheetName, { fields, bcfDataArray })` puts the same title and summary block above the header, taking column widths from the field names. SheetJS writes the widths but not the cell styles. The field checkboxes are not used. `updateExportControls` disables the buttons when the table has no rows.

**Sorting** keeps missing and unreadable values last in both directions. It shares `DateUtils.compareDates` and `AdvancedPreview.compareStrings` and uses `PriorityUtils.compare` for priority. Page buttons come from `AdvancedPreview.getPageList`.

Cells are built with `textContent`, never `innerHTML`. The table height is limited to about five rows, and to 70% of the viewport height (`fitTableHeight`). On phones the Advanced table is capped at 70% too, so that both tables' scrollbars stay on screen.

### Report Builder Structure

The Word and PDF report methods in `js/image-viewer.js` and `js/analytics-report.js` are thin orchestrators over small helpers. Public entry points and their names are unchanged (`generateWordReport` is called by the Word Report button, bound in `ImageViewer.bindBulkActions`), so add new steps as helpers rather than growing them.

**`ImageViewer` Word reports**
- `generateWordReport`: `WordUtils.loadDocxForExport` (loads docx if needed and checks its components), the layout dialog, then `generateWordDocumentForLayout(layout)` which dispatches to the grid, detailed or summary builder.
- Every layout starts with `buildWordCover(layout)`; PDF and Word share `COVER_TITLES` and `getCoverStatistics` (none for Grid). Grid (`createWordGridContent`): the cover, then `buildWordGridTable` (captions from `getGridCaption`). Detailed (`createWordDetailedContent`): the cover, then one `buildDetailedTopicSection` per topic (card image, `buildDetailedMetadataParagraphs`, `buildWordCommentParagraphs`, then `buildAdditionalWordImages`). Summary (`createWordSummaryContent`): the cover, then two topics per page: `buildSummaryWordPageHeader` and one `buildSummaryWordImageSection` per topic (which uses `getReportFields`). Grid and Summary take one entry per topic from `getReportEntries` (the card image, or `PLACEHOLDER_IMAGE` from `js/utils/placeholder-image.js`, a base64 copy of `no-image-placeholder.png` because a page opened from disk cannot read the file). The Detailed field list and its order are `DETAIL_ONLY_LABELS` and `DETAIL_FIELD_ORDER`. The "All 3 Reports" choice runs `saveWordReport` (or `savePDFReport` for PDF) once per entry in `REPORT_LAYOUTS`.
- The Grid table has two fixed columns and half-page rows (4 topics per page), filled by `createWordImagePairCells` and `createWordImageCell`.
- Status and priority values are colored in both formats: `getReportFields` adds a `color` (`getStatusColor`, `getPriorityColor`, both from `ColorManager`), and to a past due date (`ColorManager.OVERDUE_COLOR`); colored runs are bold, drawn with `WordUtils.createSegmentParagraph` or `PDFUtils.wrapSegmentsForPDF` / `drawSegmentLine`.

**Markdown report** (`js/markdown-report.js`): `ImageViewer.generateMarkdownReport` takes every topic shown (`getMarkdownTopics`) and passes plain data to `MarkdownReport.build`, which escapes all BCF text for Markdown and HTML. Image names come from `getImageFilenames`, which the ZIP download also uses. The caller passes the note under the heading; topics without `imageNames` get no Images section, optional `viewpoints` add a Viewpoints section, and a comment may carry a `status`. The builder does not depend on the BCF Viewer, and `index.html` loads it before `image-viewer.js`.

**Preview Markdown export** (`js/topic-markdown.js`, `TopicMarkdown`): each file is the Markdown form of that tab's CSV/Excel export. The Export Options button (`setupExportButtonListeners` in `app.js`) calls `download` with every loaded topic and `getSelectedFieldNames()`, so `keepSelected` drops the unchecked fields, comment parts and coordinates. `SimplePreview.exportMarkdown` calls `downloadTable` with `buildExportTable`, the same table as Simple CSV, which `MarkdownReport.buildTable` renders. `generateExportFilename(extension, view)` adds `_Simple` or `_Advanced`, and the Markdown and Excel headings name the view too. `TopicMarkdown.fromData` is shared with the BCF Viewer report, and field wording comes from `ImageViewer.getReportValues`. `index.html` loads it after `markdown-report.js`.

**`ImageViewer` PDF images** (`drawPDFImage`): `PDFUtils.preparePDFImage` supplies the data and natural size, `calculateImageDimensions` fits it, and `addPDFImagePlaceholder` is the failure fallback. The Grid and Summary layouts use `drawPDFImageCard`, which wraps the title and caption first and gives the image the height that is left. `PDFUtils.addPageNumbers` numbers every page after the cover.

**Analytics report** (`js/analytics-report.js`, `AnalyticsReport`): the Report buttons call `export(format)`. PDF and Word first ask for a layout (`DialogUtils.choose` with `tiles`); Markdown has none. `build` turns the dashboard into plain data that all three formats read: the cover lines and one section per drawn chart (title, note, headings, rows), in dashboard order. Tables come from `definition.getData(topics, { full: true })`, not from the chart, so nothing is trimmed or grouped as "Other"; a new chart's `getData` should honor `full` if it trims. `buildPDF` and `buildWord` draw the cover, then per layout: Grid (four square charts a page), Detailed (one chart and its table a page, the header row repeating) or Summary (two charts a page). Charts are captured by `AnalyticsDashboard.getLightChartImage` at `REPORT_CHART_SIZE` or `REPORT_GRID_SIZE`, so card width and theme do not matter. "All 3 Reports" saves one file per entry in `ANALYTICS_LAYOUTS`. `index.html` loads the file after `analytics-dashboard.js`.

**Chart images**: **Charts (PNG)** and **Charts (ZIP)** (`exportChartsAsZip`, `createChartsZip`) both draw each card with `renderChartCardPNG`, in the colors on screen. ZIP entries are numbered in dashboard order.

**`AnalyticsDashboard` lightbox** (`renderChartInLightbox`): `calculateLightboxSize` (landscape preference, minimum 600x400), `applyLightboxCanvasSize` and `buildLightboxChartConfig`. If the container has no size yet it retries after 100 ms.

**Shared logic** lives in `WordUtils` (paragraphs, image decoding and the image fallback) and `PDFUtils` (image sizing and format). Do not copy these back into a report builder.

### App Structure (`js/app.js`)

The three largest `app.js` methods are short orchestrators over focused helpers. Public names are unchanged, so add new steps as helpers rather than growing them.

**Field discovery** (`discoverAvailableFields`): loops over files, detects the BCF format per file, then per topic calls `discoverTopicFields` (standard fields), `discoverBCF30TopicFields` (3.0 only), `discoverViewpointFields` (uses `viewpointHasCoordinates`; adds the camera fields once any viewpoint has coordinates) and `discoverCommentFields`. `buildDiscoveryResult` turns the collected sets into the returned object.

**Field selection UI** (`rebuildFieldSelectionUI`): after the guards and the field-count header, it calls one builder per category in display order: `buildTopicCategory`, `buildDatesAuthorsCategory`, `buildFileProjectCategory`, `buildCommentsCountsCategory`, `buildBCF30Category` and `buildViewpointCoordinatesCategory`. Each returns an element, or `null` when the category has nothing to show. Field IDs and labels live in the `FIELD_CATEGORY_DEFINITIONS` constant at the top of the file, and the camera field list is `CoordinateUtils.COORDINATE_FIELDS`. `buildFieldCategory` is assembled from `createCategoryHeader`, `createCategoryLabel`, `createFieldItem` and `bindSectionCheckbox`. The export buttons in `index.html` sit outside `.field-categories`, so rebuilding leaves them alone; `setupExportButtonListeners` binds them once at startup, and `updateFieldCount` keeps their disabled state and help text current. To add a field, add it to the matching definition and to discovery.

**Event wiring** (`setupEventListeners`): calls `setupFileInputListeners`, `setupProcessButtonListener`, `setupExportButtonListeners`, `setupFieldSelectionControlListeners` and `setupTabListeners`. Missing elements log a warning and are skipped, as before.

**Note:** the old BCF 3.0 discovery added `serverAssignedId` twice; it is now added once, with the same output.

### Parser, Preview and BCF Viewer Structure (Phase 5)

No method in `V02/js` is over 100 lines. Each original method stays as a short orchestrator, so add new steps as helpers.

**`BCFParser.parseComments`**: `collectComments(doc, topic, existingGuids, trackNewGuids)` walks the comment elements of a document and `buildComment(commentEl, commentGuid)` builds one comment object (field aliases, custom fields). It runs once for `markup.bcf` and once for `comments.bcf`. Duplicate comments are skipped by GUID, and GUIDs from `comments.bcf` are deliberately not added to the seen set, as before.

**Parse issues**: parts of a loaded topic that cannot be read are recorded with `BCFParser.addParseIssue(topic, type, path)` (path inside the ZIP only, never content) on the topic (`topic._parseIssues`). Types: `viewpoint` (missing or unreadable `.bcfv`), `snapshot` (named image not found, checked at load by `checkReferencedFiles`), `comments` (unreadable `comments.bcf`) and `image-read` (found later by the BCF Viewer, which extracts images lazily). `BCFSleuthApp.reportPartialData` shows counts only.

**`BCFParser.parseExtensions`**: `extractEnumerationValues(doc, keyword)` replaces four copies of the same loop, one each for status, type, priority and label.

**`AdvancedPreview.applyFilters`**: filters by whole topic: `findMatchingTopics` (`matchesSearch` over `getSearchableValues`, `matchesTopicDropdowns`, `matchesDueDateFilter`) picks the topics to keep with their comment and viewpoint rows, then `isRowVisibleByExpansion`, then `sortRows`, then resets the page and re-renders. `sortRows` orders topic rows only and keeps each topic's child rows under it; it does nothing until a header has been used. It compares through `compareRows` (`DateUtils.compareDates`, `compareNumbers`, `compareStrings`; the date and string comparisons are static and shared with `SimplePreview`), with the field lists in the top-level constants `NUMERIC_SORT_FIELDS` and `DATE_SORT_FIELDS`.

**`populateFilterOptions`** (`ImageViewer` and `AnalyticsDashboard`): the lists come from `FilterUtils.getOptionLists` and `DateUtils.listMonths`, and each select is rebuilt with `FilterUtils.updateSelectOptions`. Select IDs are `image-<filter>-filter` and `analytics-<filter>-filter`.

Old and new versions were compared in node harnesses (parser in jsdom) with identical results. Methods of 80-90 lines remain in `analytics-dashboard.js`, `image-viewer.js` and `app.js` for a later pass.

### Loading Other Files

`BCFSleuthApp.loadOtherFiles` returns to the upload screen without a page reload. It clears the app's own file state, then calls `reset()` on `SimplePreview`, `AdvancedPreview`, `ImageViewer` and `AnalyticsDashboard`. A module that starts keeping per-file state must clear it in its `reset()`.

## File Size Limits

`BCF_SIZE_LIMITS` in `js/bcf-parser.js` sets two per-file limits: 500 MB file size and 1 GB unpacked size.

`BCFParser.parse(file, onOversize)` checks `file.size` before `JSZip.loadAsync`, then the sum of the unpacked sizes the ZIP header declares (`getUnpackedSize`) before any entry is read. Over a limit it calls `await onOversize({ name, actualBytes, limitBytes, measure })`. `true` loads the file; `false`, or no callback, throws. The parser builds no UI: `BCFSleuthApp.confirmOversizeFile` supplies the dialog (`DialogUtils.confirm`).

`processFiles` handles one file at a time through `processFile`, so a rejected or broken file is reported in a toast and the rest of the batch continues. If nothing parses, `handleNothingParsed` returns to the upload screen.

Things to know:

- **Private JSZip field.** JSZip 3.10.2 has no public API for unpacked size, so `getEntrySize` reads `entry._data.uncompressedSize` and rejects the file if it cannot. JSZip replaces a zero-byte entry with an empty Promise placeholder that has no size field; that counts as 0 once confirmed empty. Retest both cases when upgrading JSZip.
- **Declared sizes can be forged.** The check trusts the ZIP header, so it does not stop a deliberately crafted file. Doing so would mean streaming every entry through a byte counter.
- **Limits are per file.** There is no limit on a batch's combined size.

## Content Security Policy

`V02/index.html` sets a Content Security Policy in a `<meta>` tag so the browser refuses inline scripts, outside scripts and outside connections. It is a second line of defense. Escaping BCF-derived text is still the first.

| Directive | Value | Why |
|---|---|---|
| `default-src` | `'self'` | Covers anything not listed below, including frames and workers |
| `script-src` | `'self'` | Local script files and libraries only; inline scripts, `on...` handlers and `javascript:` URLs are blocked |
| `style-src` | `'self' 'unsafe-inline'` | `style.css` and `style="..."` attributes |
| `img-src` | `'self' data: blob:` | BCF snapshots and the SVG background are `data:` URLs |
| `font-src` | `'self'` | No outside fonts |
| `connect-src` | `'self'` | No `fetch`, XHR, WebSocket or beacon to other origins |
| `object-src` | `'none'` | No plugins |
| `base-uri` | `'none'` | No `<base>` tag can redirect relative paths |
| `form-action` | `'none'` | Forms cannot submit anywhere |

What it does not do:

- **Inline styles are still allowed.** `style-src` keeps `'unsafe-inline'` because the app uses `style="..."` attributes.
- **Links and navigation are not restricted.** Plain `<a href>` links to other sites still work.
- **`frame-ancestors` is left out.** Browsers ignore it in a `<meta>` tag.
- **Only the app has a policy.** The landing page and docs site handle no BCF data.

When changing the app:

- The `<meta>` tag must stay above every stylesheet and script, since it only applies to what comes after it.
- Keep libraries in `V02/libs/`. An outside script, font or request will be blocked, and the console will name the directive.
- Do not add inline `<script>` blocks, `on...` attributes or `javascript:` URLs, in HTML or in markup built by JavaScript. They will not run. Bind events with `addEventListener` (`element.onclick = fn` in a script file also works). For repeated or grouped controls, use `data-action` with one listener on the container, as the lightboxes do.
- Do not add `'unsafe-inline'` or `'unsafe-eval'` to `script-src`. If something seems to need it, find out why first.
- `.github/scripts/check-inline.mjs` fails a pull request that breaks either rule above in `V02/` (`V02/libs/` excluded), or if the policy is missing. Run it with `node .github/scripts/check-inline.mjs`. It reads text, so it can miss markup built from pieces.
- After a change that loads a new kind of resource, check the console for violations, both from a local server and with `index.html` opened from disk. VS Code Live Server injects an inline reload script, so under it one violation is expected and pages do not reload automatically.

## Error Handling Standards

### Unified Feedback System

All user-facing errors use the standardized feedback system:

```javascript
// Standardized feedback: a non-blocking toast with a dismiss button.
// Modules reach it through the app instance (this.app); never use alert().
// Types: 'error', 'warning', 'success', 'info'.
// Default durations: error stays until dismissed, warning 8s, success 4s, info 5s.
this.app.showUserFeedback('Operation completed successfully', 'success', 3000);
this.app.showUserFeedback('Warning: Large file detected', 'warning', 5000);
this.app.showUserFeedback('Error: Invalid BCF format', 'error', 0); // Until dismissed

// Debug logging (conditional)
this.app.debugLog('Processing viewpoint', { topicId, viewpointId, coordinates });

// Toggle debug mode
window.bcfApp.toggleDebugMode(); // Enable/disable via console
```

### Debug Mode Features

- **Conditional Logging**: Debug messages only appear when debug mode is enabled
- **Persistent Settings**: Debug mode state saved in localStorage
- **Console Access**: Toggle debug mode via browser console
- **Performance Tracking**: Monitor method execution times
- **Data Inspection**: Detailed logging of processing steps

## Integration Patterns

### Adding New Export Formats

When adding new export capabilities, follow these patterns:

```javascript
// 1. Use shared coordinate utilities
import { CoordinateUtils } from './utils/coordinate-utils.js';

function exportToNewFormat(topics) {
    return topics.map(topic => {
        // Always use shared coordinate methods
        const coordinates = {
            x: CoordinateUtils.getPrimaryViewpointBCFCoordinate(topic, 'CameraViewPoint', 'X'),
            y: CoordinateUtils.getPrimaryViewpointBCFCoordinate(topic, 'CameraViewPoint', 'Y'),
            z: CoordinateUtils.getPrimaryViewpointBCFCoordinate(topic, 'CameraViewPoint', 'Z')
        };
        
        return {
            title: topic.title,
            coordinates: coordinates,
            // ... other fields
        };
    });
}

// 2. Use standardized error handling
function processExport() {
    try {
        const result = exportToNewFormat(topics);
        this.app.showUserFeedback('Export completed successfully', 'success');
        return result;
    } catch (error) {
        this.app.debugLog('Export failed', { error: error.message });
        this.app.showUserFeedback('Export failed: ' + error.message, 'error');
        return null;
    }
}
```

### Adding New Chart Types

A dashboard chart is an entry in `CHART_DEFINITIONS` in `js/analytics-charts.js`, with its counting function in `js/analytics-data.js`. The cards, lightbox, exports and saved settings work from the definitions. A new type also needs an entry in `CHART_TYPES` and a branch in `AnalyticsCharts.buildConfig`. Take colors from `ColorManager`. To offer another field under **Add chart**, add an entry to `CHART_FIELDS`.

## Performance Guidelines

### Method Size Recommendations

- **Keep methods under 50 lines** when possible
- **Extract helper methods** for complex logic
- **Use single responsibility principle** - one clear purpose per method
- **Prefer composition** over large monolithic functions

### Memory Management

```javascript
// Good: Use shared utilities to reduce memory footprint
const coordinates = CoordinateUtils.formatCoordinate(value);

// Avoid: Duplicate coordinate formatting logic
function formatCoordinate(value) { /* duplicate implementation */ }
```

### Debugging Best Practices

```javascript
// Use debug logging for development
debugLog('Starting coordinate extraction', { topicCount, hasViewpoints });

// Provide meaningful error context
try {
    processCoordinates(topic);
} catch (error) {
    debugLog('Coordinate processing failed', { 
        topicId: topic.id, 
        error: error.message,
        hasViewpoints: topic.viewpoints?.length > 0 
    });
    throw new Error(`Failed to process coordinates for topic ${topic.id}: ${error.message}`);
}
```

## Testing Strategy

### Unit Testing Approach

The optimized method structure enables comprehensive unit testing:

```javascript
// Test individual helper methods
describe('CoordinateUtils', () => {
    test('formatCoordinate handles decimal precision', () => {
        expect(CoordinateUtils.formatCoordinate(123.456789)).toBe('123.457');
        expect(CoordinateUtils.formatCoordinate('123.456789')).toBe('123.457');
    });
    
    test('hasCameraData detects camera values', () => {
        expect(CoordinateUtils.hasCameraData({ cameraPosition: { x: 1, y: 2, z: 3 } })).toBe(true);
        expect(CoordinateUtils.hasCameraData({})).toBe(false);
    });
});

// Test integration between modules
describe('BCF Export Integration', () => {
    test('CSV export uses shared coordinate utilities', () => {
        const topics = [createMockTopic()];
        const csvData = generateCSVExport(topics);
        
        // Verify coordinate formatting matches CoordinateUtils.formatCoordinate
        expect(csvData).toContain('123.457'); // Not '123.4567' or other format
    });
});
```

### Integration Testing

```javascript
// Test complete workflows
describe('PDF Generation Workflow', () => {
    test('detailed PDF report generation', async () => {
        const topics = [createMockTopicWithImages()];
        const pdf = await generateDetailedPDFReport(topics);
        
        expect(pdf).toBeDefined();
        expect(pdf.internal.pages.length).toBeGreaterThan(1); // Cover + content pages
    });
});
```

## Extension Guidelines

### Adding New BCF Version Support

When adding support for new BCF versions:

1. **Extend CoordinateUtils** for new coordinate fields
2. **Update bcf-parser.js** helper methods for new XML structures
3. **Maintain backward compatibility** with existing coordinate fields
4. **Add version detection** in the parsing logic
5. **Update export utilities** to handle new fields

### Custom Fields in the Field Selection UI

The parser still captures unrecognized attributes and elements in `topic._customFields` / `comment._customFields`, and `extensions.xml` values drive the "(N custom)" indicators in the field selection UI. There is **no** separate "Custom Fields" category in the UI: an earlier half-wired attempt was removed because the exporters and advanced preview map only the fixed `field-*` IDs from `getFieldMapping()`, so custom checkboxes could not produce output. To add one, wire it end to end: category UI, `getFieldMapping()`, CSV, Excel, advanced preview, PDF and Word. Also filter the parser output first, since `_customFields` currently includes standard BCF attributes such as `Guid`.

### Adding New Utility Modules

Follow the established pattern:

```javascript
// js/utils/new-utility.js
/**
 * @fileoverview New utility module description
 * @version 2.3.0
 */

const NewUtility = {
    /**
     * Method description with JSDoc
     * @param {type} param - Parameter description
     * @returns {type} Return description
     */
    methodName(param) {
        // Implementation
    }
};

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = NewUtility;
}
```

### Code Quality Checklist

Before adding new code, verify:

- ✅ **No duplicate methods** - Check if functionality exists in utilities
- ✅ **Proper error handling** - Use this.app.showUserFeedback() for user messages, never alert()
- ✅ **Debug logging** - Add debugLog() calls for troubleshooting
- ✅ **Method size** - Keep methods focused and under 50 lines
- ✅ **JSDoc comments** - Document all public methods
- ✅ **Utility usage** - Use shared utilities instead of duplicating logic
- ✅ **Testing** - Ensure new methods can be unit tested

## Migration from Legacy Code

### Updating Existing Methods

When working with legacy code:

```javascript
// Before: Direct coordinate formatting
const formattedX = parseFloat(coordinates.x).toFixed(3);

// After: Use shared utility
const formattedX = CoordinateUtils.formatCoordinate(coordinates.x);

// Before: Custom PDF filename generation
const filename = projectName.replace(/[^a-zA-Z0-9]/g, '_') + '_report.pdf';

// After: Use shared utility
const filename = PDFUtils.generatePDFFilename(projectName, 'Detailed', new Date());
```

### Refactoring Large Methods

Step-by-step approach:

1. **Identify logical sections** in the large method
2. **Extract helper methods** for each section
3. **Test each helper method** independently
4. **Update main method** to orchestrate helpers
5. **Verify functionality** remains identical

## Troubleshooting

### Common Issues

**Method not found errors**:
```javascript
// Ensure utility modules are properly loaded
if (typeof CoordinateUtils === 'undefined') {
    console.error('CoordinateUtils not loaded - check script order in index.html');
}
```

**Debug mode not working**:
```javascript
// Check if debug mode is properly initialized
console.log('Debug mode:', window.BCF_DEBUG_MODE);
window.bcfApp.toggleDebugMode(); // Toggle via console
```

**Color inconsistencies**:
```javascript
// Always use ColorManager for consistency
const colors = ColorManager.getDistinctColors(values, 'status'); // Good
const colors = ['red', 'blue', 'green']; // Avoid hardcoded colors
```

### Performance Issues

**Large file processing**:
```javascript
// Use progress callbacks for long operations
async function processLargeDataset(data, progressCallback) {
    for (let i = 0; i < data.length; i++) {
        await processItem(data[i]);
        
        // Update progress every 10 items
        if (i % 10 === 0) {
            progressCallback(i / data.length * 100);
        }
    }
}
```

## Conclusion

The BCFSleuth V2.3 architecture provides a solid foundation for professional development with:

- **Clean separation of concerns** through utility modules
- **Optimized method structure** for better maintainability
- **Standardized patterns** for consistent development
- **Comprehensive error handling** and debugging capabilities
- **Performance optimizations** throughout the codebase

Follow these guidelines to maintain code quality and extend BCFSleuth capabilities effectively.