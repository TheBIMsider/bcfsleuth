## BCFSleuth Docs

*Complete BCF Analytics Platform for AECO Professionals*

**Current version:** v2.3.0 | **Last updated:** December 30, 2026

## Overview

BCFSleuth is a comprehensive web-based platform for analyzing Building Collaboration Format (BCF) files. Built specifically for AECO professionals, it provides universal BCF format support, advanced analytics, professional reporting, complete image management, and comprehensive viewpoint coordinate extraction - all running securely in your browser.

**🌐 Live Application**: [https://thebimsider.github.io/bcfsleuth/V02/](https://thebimsider.github.io/bcfsleuth/V02/)  
**📦 Source Code**: [https://github.com/TheBIMsider/bcfsleuth](https://github.com/TheBIMsider/bcfsleuth)

---

## Quick Start

1. **Upload BCF Files**: Drag and drop your BCF files (supports v2.0, 2.1, and 3.0)
2. **Explore Data**: Use the tabbed interface to navigate different views
3. **Configure Fields**: Select desired data fields including viewpoint coordinates
4. **Analyze**: Generate interactive charts and chart reports
5. **Export**: Create professional reports in multiple formats with complete coordinate data
6. **Manage Images**: View, download, and include images in reports

No installation required - runs entirely in your browser with complete data privacy.

---

## Key Features

### 📊 Analytics Dashboard
- **Interactive Charts**: 11 charts covering status, priority, timeline, authors, comments, workload, due dates, types, stages, labels, and new and total topics
- **Full-Screen Viewing**: Click any chart for lightbox mode with zoom and navigation
- **Dashboard Reports**: PDF, Word or Markdown reports of the charts you see
- **Chart Images**: Save the charts as PNG files, or all together in a ZIP

### 🔍 Advanced Data Explorer
- **Sortable Tables**: Click column headers (or use the keyboard) to sort by any field
- **Multi-Criteria Filtering**: Search, project, status, priority, assignee, author, and date filters
- **Comment Expansion**: View full comment threads with expandable interface
- **Viewpoint Data**: Display complete camera coordinates and viewpoint information
- **Multiple Viewpoints**: Expandable rows showing all viewpoints per topic
- **Real-Time Search**: Instant filtering across all BCF data

### 📐 Viewpoint Coordinate Support
- **Complete Camera Data**: Extract all 18 BCF coordinate fields including camera positions, directions, and properties
- **Multi-Version Support**: Full compatibility with BCF 2.0, 2.1, and 3.0 coordinate standards
- **Primary Viewpoint Logic**: Intelligent selection of main viewpoint with fallback handling
- **Multiple Viewpoint Display**: Show additional viewpoints as expandable rows in Advanced Preview
- **Export Integration**: Include coordinate data in CSV and Excel exports
- **Visual Distinction**: Clearly marked viewpoint rows with distinctive styling

### 🖼️ Image Management
- **Professional Viewer**: Full-screen lightbox with zoom controls
- **Bulk Operations**: Download individual images or create ZIP archives
- **Smart Naming**: Automatic filename generation with project/topic context
- **Report Integration**: Embed images in PDF and Word documents, or list them in a Markdown report

### 📄 Professional Reporting
- **Multiple Formats**: CSV, Excel, PDF, Word and Markdown document generation
- **Three Layout Options**: Grid, detailed, and executive summary formats
- **Embedded Content**: Include images and charts in reports
- **Template System**: Save and reuse export configurations
- **Coordinate Data**: Include viewpoint coordinates in all export formats

### 🌐 Universal BCF Support
- **All Versions**: Complete support for BCF 2.0, 2.1, and 3.0
- **Smart Detection**: Automatic version identification and field adaptation
- **Mixed Processing**: Handle multiple BCF versions in single session
- **Extension Support**: Custom fields and project-specific taxonomies
- **Camera Standards**: Full BCF camera specification compliance

---

## How to Use BCFSleuth

### Getting Started

#### Step 1: Access the Application
Navigate to [https://thebimsider.github.io/bcfsleuth/V02/](https://thebimsider.github.io/bcfsleuth/V02/) in your web browser. No installation or registration required.

#### Step 2: Upload Your BCF Files
1. **Drag and Drop**: Simply drag your BCF file(s) from your file explorer onto the upload area
2. **Click to Browse**: Click the upload area to open a file browser and select your BCF files
3. **Multiple Files**: You can upload multiple BCF files simultaneously for batch processing

*Supported formats: BCF 2.0, BCF 2.1, BCF 3.0*

#### Step 3: File Processing
Once uploaded, BCFSleuth automatically:
- Detects the BCF version
- Extracts all topics, comments, and images
- Processes viewpoint coordinate data
- Analyzes the data structure
- Prepares interactive visualizations

Processing typically takes less than 2 seconds per file.

To work with different files, click **Load Other Files** beside the results heading. It returns you to the upload screen without reloading the page and resets every view and filter. Templates, preferences and processing history are kept.

### Working with Your Data

#### Basic Data Review (Simple Preview Tab)
1. **Project Overview**: View basic project information and statistics
2. **Topics (Issues)**: Every topic from all loaded files, with search, column sorting and 25/50/100 rows per page
3. **Quick Export**: **Export CSV** and **Export Excel** above the table save what the table shows (see [Simple Preview Export](#simple-preview-export)). **Export Markdown** saves the same table as Markdown (see [Markdown Export](#markdown-export))
4. **Small Screens**: On a phone, swipe inside the table to see more columns and rows

#### Detailed Analysis (Advanced Preview Tab)
1. **Browse All Data**: View complete topic information in a sortable table
2. **Sort Columns**: Click any column header to sort (click again to reverse), or Tab to it and press Enter or Space. The order is kept while you search, filter and expand topics, and comments and viewpoints stay under their topic
3. **Search Everything**: Use the search box to find topics across all fields
4. **Apply Filters**: Use the dropdown filters for Project, Status, Priority, Assigned To, Author, Created and Due Date. They work like those on the BCF Viewer tab. **Sort by** offers the same choices as the BCF Viewer, with an arrow button for ascending or descending; the table opens sorted by Creation Date. Filters and sorting change the table on screen; exports under Export Options still include every topic
5. **Expand Comments**: Click blue ▶ arrows to read full comment threads. **Download Markdown**, under Export Options, saves every topic with the checked fields (see [Markdown Export](#markdown-export))
6. **View Viewpoints**: Click blue ▶ arrows next to topics with multiple viewpoints to see:
   - **Primary Viewpoint**: Coordinate data displayed in main topic row
   - **Additional Viewpoints**: Expandable rows showing all camera coordinates with distinctive orange background and green left border
   - **Visual Distinction**: Viewpoint rows clearly differentiated from white topic rows and light blue comment rows
7. **Coordinate Display**: When coordinate fields are selected, view:
   - Camera positions (X, Y, Z coordinates)
   - Camera directions and up vectors
   - Field of view and scale information
   - Camera type (Perspective/Orthogonal)
8. **Adjust View**: Show 25, 50 or 100 topics per page (a topic stays on one page with its expanded comments and viewpoints). On wider screens the row number and Title columns stay in place as you scroll sideways. **Clear all** removes every filter and the search, and the sorted column is highlighted
9. **Read Shortened Text**: A cell marked with a small blue dot holds more text than it shows. Hover over it, Tab to it or tap it to see the full text. Press Escape to close it; the up and down arrow keys scroll very long text
10. **Dates**: Shown as YYYY-MM-DD for your local day, here and elsewhere on screen. Exported files keep their own date formats

#### Visual Analytics (Analytics Dashboard Tab)
1. **View Charts**: Eleven interactive charts automatically generate from your data:
   - **Status Distribution**: See how issues are distributed across statuses
   - **Priority Analysis**: Understand priority breakdown with percentages
   - **Timeline Creation**: View when issues were created over time
   - **Author Activity**: See who's contributing and how much
   - **Comments Volume**: Track comment engagement patterns
   - **Assigned To Workload**: Open and closed topics for the 10 assignees with the most topics, then **Not assigned**
   - **Due Date Health**: Overdue, Due soon (today to 7 days from now), Due later, No due date and Closed
   - **Topic Types** and **Topic Stages**: Topics per type and per stage; topics without one are **Not set**
   - **Labels**: Topics carrying each label. A topic with several labels counts under each, and topics without labels are left out
   - **New and Total Topics**: Topics created each month as bars, and the running total as a line. The total covers the topics shown, so it follows the filters

   **Open and closed**: A topic is closed when its status is Closed, Resolved or Done (capitals and outer spaces do not matter). Every other status, including Rejected and no status, is open.

   A chart with nothing to show says why in its card. BCF 2.0 files have no stages or due dates.

   **Chart types**: Most charts have a **Chart type** menu with the types that suit them. Status, priority and comments offer doughnut, pie, polar area, radar, bar and horizontal bar; authors offer horizontal bar, bar, doughnut, pie and radar; the timeline offers area, line and bar; workload offers stacked horizontal bar and stacked bar; due dates offer doughnut, pie, bar and horizontal bar; types and stages offer the same six as status; labels offer horizontal bar, bar and radar. New and Total Topics is always a bar and line chart. Doughnut, pie, polar area and radar charts show at most 10 values: the 9 largest and **Other**. Bar charts show every status, priority, type and stage, the 10 busiest authors and the 10 most used labels.

   **Hiding charts**: **Hide** removes a chart from the tab, the full-screen view and both chart exports; **Show** brings it back. **Reset charts** removes your added charts, restores the default types, order and widths, and shows every chart. Your browser remembers these choices (only chart, field, type and width names, nothing from your files).

   **Arranging charts**: **Arrange** on a chart offers **Move earlier**, **Move later**, **Move to top** and **Full width**. Moves pass over hidden charts, and a chart shown again returns to its old place. The two timeline charts start full width. **Full width** is offered when the charts sit in two or more columns, and changes only the tab: the full-screen view and the PDF size charts the same way at either width. The full-screen view and both chart exports follow your order.

   **Adding charts**: **Add chart** builds a chart that compares two fields, such as Priority by Status. Pick the **Chart** field, the **Split by** field and a **Type** (stacked bar, stacked horizontal bar or grouped bar). The fields are Status, Priority, Type, Stage, Labels, Assigned To, Author, Project, Due date health and Comments per topic. A chart cannot be split by itself or by Labels.

   - The Chart field shows up to 10 values; with more, the 10 largest and **Other**. The split shows up to 10; with more, the 9 largest and **Other**
   - Topics without a value are **Not set**. When the Chart field is Labels, topics without labels are left out, and a topic with several labels counts under each
   - Added charts appear after the others and work with the filters, full-screen view and exports
   - You can add up to 10. **Remove** deletes one straight away

2. **Full-Screen Charts**: Click any chart to open in lightbox mode
   - Use mouse wheel to zoom in/out
   - Press arrow keys to navigate between charts
   - Drag a zoomed chart to move around it
   - Press ESC to close lightbox
   - Choose **Export PNG** to save the chart, with its title, on a white background
   - Choose **Chart Info** to show details about the chart, and again to hide them

   Filter above the charts by project, status, priority, assignee, author, created date or due date, or search topic titles, descriptions, authors and project names. The filters work like those on the BCF Viewer tab, and apply to the counts, every chart, the chart images and the reports. The chart details, the PDF and Word report covers and the full-screen chart's PNG list the filters in use. Choose **Clear all** to reset them, or **Clear filters** if no topics match.

   A topic with no priority is left blank in tables, cards and exports. Charts and summaries count it as **Not set**.

3. **Chart Images and Reports**: Use the buttons under **Export & Reports**:
   - **Charts (PNG)** saves each chart as its own image; **Charts (ZIP)** puts the same images in one file, numbered in dashboard order
   - **PDF Report** and **Word Report** ask for a layout (see Report Formats)
   - **Markdown Report** saves a table for each chart, without the charts

#### BCF Viewer Tab
1. **Browse Topics**: One card per topic, with its first image and image count, or a "No image" placeholder. Each card shows the topic number and title, the project when more than one is loaded, status, priority, assignee, due date and created date (BCF 2.0 has no due date). When a file numbers its topics from 0, they are shown counting from 1
   - Filter by project, status, priority, assignee, author, created date, due date or images (with or without), or search
   - Sort by number, title, project, status, priority, assignee, author, creation date or due date, and use the arrow button to switch between ascending and descending
2. **Full-Screen Viewing**: Open any card
   - Use the arrow keys or arrows to step through the topic's images, and **Previous topic** / **Next topic** to change topic
   - Mouse wheel or +/- keys to zoom, then drag to move around
   - Choose **Details** to show the topic information and comments, and again to hide it. On phones it covers the image until closed
   - ESC to close
3. **Download Images**:
   - **Single**: Use the download button on a card or in the full-screen view
   - **All**: Use "Download All" for every image, or "Download as ZIP" for one ZIP file
   - **Some**: Filter or search first. The button then reads "Download Selected", and it, the ZIP and the reports use only the topics shown
4. **Generate Reports**: Create PDF or Word documents, or a text-only Markdown report

### Configuring Viewpoint Coordinate Data

#### Field Selection (Export Options)
The field checkboxes are under **Export Options**, shown below the Advanced Preview and Configuration tabs. The Simple Preview has its own export buttons and does not use them.

1. **Viewpoint Coordinates Section**: Find the dedicated "Viewpoint Coordinates (18 fields)" section
2. **Section Control**: Use the section checkbox to select/deselect all coordinate fields at once
3. **Individual Fields**: Expand the section to select specific coordinate fields:

   **BCF Standard Coordinate Fields:**
   - Camera Type (Perspective/Orthogonal)
   - Camera Position (X, Y, Z coordinates)
   - Camera Direction (X, Y, Z vectors)
   - Camera Up Vector (X, Y, Z vectors)
   - Field of View (for perspective cameras)
   - View to World Scale (for orthogonal cameras)

   **Legacy Compatibility Fields:**
   - Legacy Camera Position (X, Y, Z)
   - Legacy Camera Target (X, Y, Z)

4. **Default Behavior**: Coordinate fields are unchecked by default to avoid overwhelming new users with additional data columns
5. **Template Integration**: Save coordinate field selections in templates for consistent use

#### Understanding Viewpoint Data
- **Primary Viewpoint**: Each topic shows coordinates from its main viewpoint
- **Multiple Viewpoints**: Topics with additional viewpoints show them as expandable rows
- **Coordinate Precision**: All coordinates displayed with 3-decimal precision
- **Camera Types**: Clear indication of Perspective vs Orthogonal camera properties
- **BCF Compliance**: Full support for all BCF coordinate specifications

### Creating Reports and Exports

#### Data Export Options with Coordinates
1. **Choose Export Format**:
   - **CSV**: Universal format with complete coordinate data
   - **Excel**: Professional formatted spreadsheets with coordinate columns

2. **Select Fields**: Under Export Options:
   - Choose standard BCF fields plus viewpoint coordinates
   - Select all 18 coordinate fields or specific subsets
   - Save coordinate selections as templates
   - Apply saved templates for consistent coordinate exports

3. **Coordinate Export Structure**:
   - **Topic Rows**: Include primary viewpoint coordinate data
   - **Viewpoint Rows**: Additional rows for each extra viewpoint with complete coordinates
   - **Field Consistency**: Same coordinate data across Advanced Preview and exports

4. **Export Process**:
   - Click "Export" button in any tab
   - Choose your saved template or use default
   - Select file format
   - Download automatically starts with coordinate data included

#### Professional Reports
The BCF Viewer reports include every topic currently shown, in the current sort order. A topic with no image gets a placeholder picture in PDF and Word.

1. **PDF Reports**: Every layout has a cover page and page numbers
   - **Grid Layout**: 4 topics per page, each with its first image, title, status, priority, assignee and due date
   - **Detailed Report**: Each topic starts a page: first image, topic fields, description and comments (oldest first), then any other images
   - **Executive Summary**: 2 topics per page with the first image and key fields, no comments
   - **All 3 Reports**: Downloads the three layouts as three files
   - Covers count topics and images. The Detailed and Executive Summary covers also count statuses, priorities, assignees, overdue topics and top authors
   - A past due date is shown in bold red

2. **Word Documents**: The same layouts and fields as PDF, fully editable

3. **Markdown Report**: One `.md` file, text only, grouped by topic
   - Fields, description, comments and image file names; the names match those from "Download as ZIP" for the same selection
   - A short header lists the project, export date, BCF version(s), counts and active filters
   - Past due dates are bold and marked "(overdue)". Images are not included; get them with "Download as ZIP" (the file names include the date, so download the same day for them to match)

4. **Analytics Dashboard Reports**: The charts you see, from the Analytics tab. Hidden charts are left out, and the others follow the order you arranged
   - **Grid**: 4 charts per page
   - **Detailed**: 1 chart per page, each with a table of every value
   - **Summary**: 2 charts per page
   - **All 3 Reports** saves the three layouts as separate files
   - PDF and Word reports start with a cover page listing the project, date, counts and filters; their charts are always on a white background
   - **Markdown**: the tables only, with the same summary at the top

### Advanced Features

#### Template Management (Configuration Tab)
1. **Create Templates**:
   - Select desired export fields including coordinates
   - Click "Save as Template"
   - Name your template for easy identification

2. **Coordinate Templates**:
   - Save different coordinate field combinations
   - Create templates for different use cases (basic position, complete camera data, etc.)
   - Share coordinate templates across team projects

3. **Manage Templates**:
   - Apply existing templates to any project
   - Edit template field selections
   - Delete unused templates
   - Export templates as JSON files for team sharing

4. **Import Team Templates**:
   - Receive JSON template files from colleagues
   - Import via Configuration tab
   - Apply standardized field selections across projects

#### Processing History
1. **Track Activity**: View your recent CSV and Excel exports
2. **Review Details**: See topic, comment and field counts, export format, template and date
3. **Export History**: Download your processing history as CSV
4. **Manage Sessions**: Clear history or manage storage as needed
5. **Privacy**: History is stored only in this browser and holds file names, project names and counts

### Tips for Best Results

#### Working with Coordinate Data
- **Camera Analysis**: Use coordinate exports for camera position analysis and clash detection workflows
- **Survey Integration**: Export precise coordinates for integration with survey data and site positioning
- **Model Validation**: Compare viewpoint positions against design intent and construction progress
- **Spatial Quality Control**: Verify issue locations using precise camera coordinates for field verification
- **Cross-Platform Coordination**: Share exact viewpoint positions between different BIM software platforms
- **Progress Documentation**: Track spatial context of issues over time using coordinate-based analysis
- **Viewpoint Management**: Review multiple viewpoints to understand different perspectives on the same issue

#### Performance with Coordinates
- **Large Datasets**: Coordinate processing adds minimal overhead to file processing
- **Export Size**: Coordinate fields increase export file sizes - consider field selection
- **Mobile Use**: All coordinate features work on mobile devices with responsive design

#### Data Quality
- **Field Selection**: Review available coordinate fields in Configuration tab before exporting
- **Custom Fields**: BCFSleuth automatically detects project-specific coordinate extensions
- **Version Differences**: BCF 3.0 coordinate fields only appear when relevant content is detected
- **Coordinate Validation**: Check coordinate values in Advanced Preview before exporting

#### Report Preparation
- **Template Strategy**: Create templates for different report types (internal review, client presentation, compliance, coordinate analysis)
- **Image Planning**: Review images before generating reports to ensure relevant content
- **Format Selection**: Use PDF for final distribution, Word for collaborative editing
- **Coordinate Integration**: Include relevant coordinate data based on report purpose

#### Team Workflows
- **Standardization**: Share export templates including coordinate selections for consistent reporting
- **Processing History**: Use history tracking for project documentation
- **Multi-Format Output**: Provide different report formats for different stakeholders
- **Coordinate Standards**: Establish team standards for coordinate field selection and usage

---

## User Interface Guide

### Light and Dark Themes

The dropdown at the top right of the app sets the theme. The home page and this documentation have the same dropdown in their navigation bar (on a phone, the home page keeps it in the menu), and one choice covers all three. **System** (the default) follows your operating system, including changes made while the page is open. **Light** and **Dark** keep that theme whatever the system setting is. The choice is remembered in this browser, and clearing the processing history does not reset it.

PDF, Word, Excel and CSV files look the same in either theme. **Charts (PNG)** and **Charts (ZIP)** save the chart cards in the colors you see on screen, so in Dark the images have dark backgrounds, not white. Switch to **Light** first if you want white ones. The PNG saved from a chart's full-screen view always has a white background.

### Main Interface Tabs

With the keyboard, Tab moves to the selected tab; the Left, Right, Home and End keys switch tabs. Screen readers can read each analytics chart as a data table.

**Simple Preview**
- Basic BCF information and topic overview
- Export CSV, Export Excel and Export Markdown buttons for the topics in the table
- Project statistics and summary

**Advanced Preview**
- Sortable data table with all BCF fields including coordinates
- Multi-criteria filtering and search
- Comment expansion and detailed view
- Viewpoint expansion showing multiple camera positions
- Visual distinction between topic, comment, and viewpoint rows
- Export preview integration with coordinate data

**BCF Viewer**
- One card for every topic, with or without images
- Professional lightbox with navigation
- Bulk download and ZIP creation
- Report generation with embedded images

**Analytics Dashboard**
- 11 interactive charts with a choice of chart types, plus up to 10 of your own
- Chart lightbox for full-screen analysis
- Chart images as PNG or ZIP
- PDF, Word and Markdown reports of the dashboard

**Configuration**
- Export template management including coordinate field selection
- Viewpoint coordinate section with 18 field options
- Default table page size
- Export Options below the tab, so you can see which fields a template saves or applies
- Processing history and tracking
- Team collaboration features

---

## Export Options

### Simple Preview Export

**Export CSV** and **Export Excel**, above the Simple Preview table, save what the table shows:

- Every topic that matches the search, on all pages, in the current sort order
- The visible columns, followed by **Project Name**
- **BCF Version** when more than one version is loaded, and **File** when more than one file is loaded

The field checkboxes and preview filters on other tabs do not apply. Files are named with your filename template followed by `_Simple` (`_Advanced` for the Export Options downloads), and listed in the processing history. The Excel title row says Simple or Advanced too. Dates are written the same way as in the other CSV and Excel exports. The Excel file has the same title and project summary at the top; its topic and comment totals count the exported topics. The buttons are disabled when the table has no rows. The CSV file is UTF-8 with a byte-order mark, so Excel shows accented characters correctly.

### Markdown Export

**Export Markdown** on the Simple Preview tab, and **Download Markdown** under Export Options on the Advanced Preview tab, save the Markdown version of that tab's CSV and Excel exports, to read, paste into notes or give to another tool:

- **Export Markdown:** a table with the same topics, order and columns as **Export CSV**
- **Download Markdown:** every topic in the loaded files, one section each, with the fields checked in Export Options. Comments (oldest first) and viewpoint coordinates are included when their fields are checked; with **Title** unchecked, headings read "Topic". Preview filters, search and sorting do not apply


- A heading that says Simple or Advanced, then the project, export date, BCF version(s) and topic and comment counts
- No images

The file is named with your filename template followed by `_Simple` or `_Advanced`. It is not listed in the processing history.

### Data Export Formats

The formats below are exported from the Advanced Preview and Configuration tabs.

**CSV Export**
- Hierarchical structure with all BCF fields plus coordinates
- Complete viewpoint coordinate data in dedicated columns
- Customizable field selection including all 18 coordinate fields
- Template-based configuration with coordinate options
- Universal compatibility for CAD and analysis software
- Text that starts with `=`, `+`, `-` or `@` gets a leading apostrophe, so a spreadsheet does not run it as a formula

**Excel Reports**
- Professional formatting with headers and coordinate styling
- Multi-sheet organization for complex projects with viewpoint data
- RFI-style layouts for stakeholder review including camera information
- Embedded formulas and calculations
- Coordinate precision formatting (3 decimal places)

**PDF Documents**
- Three professional layouts: Grid, Detailed, Executive
- Embedded images with proper scaling
- Comprehensive project statistics including viewpoint counts
- Standardized cover pages

**Word Documents**
- Fully editable reports for collaboration
- Professional formatting with styles and headers
- Embedded images and charts
- Template compatibility for organization standards
- The first Word export loads the Word library, which takes a moment on a slow connection. A message shows while it loads, and you can export again if it fails

### Version-Specific Fields

Some fields exist only in one BCF version. They are offered for export only when your files call for them. A file that says it is BCF 3.x is read as 3.0 unless its project file has the BCF 2.x layout.

**BCF 2.0**
- Comment Status, shown as the file has it. Some tools write "Unknown" on every comment

**BCF 3.0**
- Reference Links
- Document References, with the document ID or URL and the description
- Server Assigned ID, Header Files and Viewpoint Index (numbered from 1)

**All versions**
- All labels on a topic are shown and exported
- An Excel cell over 32,767 characters is cut and marked as truncated
- Images with the same file name are all kept in the ZIP, numbered _2, _3

### Chart and Image Export

**Individual Charts**
- High-resolution PNG format
- Suitable for presentations and reports
- Direct download from analytics dashboard
- Lightbox export capability
- **Charts (PNG)** button on the Analytics tab downloads each chart with its title and subtitle as a PNG, at twice the on-screen resolution, with the same light or dark background you see on screen. If no charts are shown, the app warns you instead
- **Charts (ZIP)** downloads the same images in one ZIP file, numbered in dashboard order

**Bulk Image Operations**
- Sequential downloads with progress tracking
- ZIP archives with organized structure
- Smart filename generation
- Cancellation support for large collections

### Coordinate Data Export

**Comprehensive Coordinate Fields**
- All 18 BCF coordinate fields available for export
- Primary viewpoint data in main topic rows
- Additional viewpoint rows for complete camera information
- 3-decimal precision for professional accuracy
- Both current BCF standards and legacy compatibility fields

**Export Integration**
- Coordinate data included in both CSV and Excel formats
- Consistent field naming across all export types
- Template-based coordinate field selection
- Professional formatting suitable for CAD import

---

## Data Privacy & Security

BCFSleuth operates with complete client-side processing:

- **Local Processing**: All data including coordinate information remains in your browser
- **Zero Transmission**: No coordinate or project data sent to external servers
- **No Registration**: No accounts or logins required
- **Complete Privacy**: Charts, analytics, and coordinate analysis generated locally
- **Secure Storage**: Templates, coordinate preferences, the theme choice and chart settings stored locally only

---

## Technical Specifications

### Browser Compatibility
- **Chrome 90+** (Recommended)
- **Firefox 85+**
- **Safari 14.1+** (not tested)
- **Edge 90+**

### Performance Metrics
- **BCF Processing**: < 2 seconds for all formats including coordinate extraction
- **Chart Generation**: < 1 second for normal datasets
- **Image Operations**: Handles 300+ images efficiently
- **Export Generation**: < 10 seconds for comprehensive reports with coordinates
- **Coordinate Processing**: Minimal performance impact for coordinate extraction

### Dependencies
- Chart.js 4.6.4 (Analytics)
- JSZip 3.10.2 (File processing)
- SheetJS 0.20.3 (Excel generation)
- jsPDF 4.2.1 (PDF creation)
- docx 9.21.0 (Word documents)

### BCF Coordinate Support
- **BCF 2.0**: Full coordinate extraction and display
- **BCF 2.1**: Enhanced viewpoint support with complete camera data
- **BCF 3.0**: Latest coordinate specifications and extensions
- **Legacy Support**: Backward compatibility with older coordinate formats

---

## Advanced Features

### Template Management
- **Create Templates**: Save field selection configurations including coordinates
- **Team Sharing**: Export/import templates via JSON with coordinate selections
- **Version Control**: Track template changes and coordinate field usage
- **Smart Defaults**: Automatic template application with coordinate preferences

### Dashboard Reports
- **Formats**: PDF, Word and Markdown
- **Layouts**: Grid, Detailed, Summary or all three (PDF and Word)
- **Full Tables**: Detailed and Markdown list every value, including those a chart groups as "Other" or leaves off
- **Follows the Dashboard**: Filters, chart types, hidden charts and their order carry into the report

### Processing History
- **Export Tracking**: Each CSV and Excel export is recorded
- **Recorded Details**: File name, project name, topic, comment and field counts, export format, template and date
- **Export Capability**: History available as CSV
- **Session Persistence**: Maintains coordinate preferences between browser sessions

### Viewpoint Coordinate Features
- **Primary Viewpoint Logic**: Intelligent selection of main camera view with fallback
- **Multiple Viewpoint Support**: Handle topics with 3+ viewpoints efficiently
- **Visual Organization**: Clear distinction between topic, comment, and viewpoint data
- **Coordinate Validation**: Automatic validation of coordinate data completeness
- **Export Consistency**: Same coordinate logic across all export formats

---

## Common Use Cases

### Project Managers
- Generate executive summaries with status distribution charts
- Create comprehensive reports including camera position analysis for stakeholder meetings
- Track issue resolution progress over time with spatial context
- Export coordinate data for project management and CAD integration tools

### BIM Coordinators
- Analyze issue patterns with spatial coordinate context
- Create detailed reports with embedded images and camera positions
- Manage large BCF collections with complete viewpoint information
- Coordinate team responses with exported coordinate data for clash detection workflows

### Quality Assurance
- Review comment trends with spatial context from coordinate data
- Generate compliance reports with embedded evidence and camera positions
- Track author activity with location-based analysis
- Create audit trails with comprehensive documentation including viewpoint verification

### Consultants
- Process client BCF files including sensitive coordinate data without privacy concerns
- Generate professional reports with complete camera information in client-preferred formats
- Analyze project data patterns including spatial relationships for recommendations
- Create standardized reporting templates with coordinate field specifications

### Surveyors and CAD Professionals
- Extract precise camera coordinates for survey integration
- Analyze viewpoint positions for model validation
- Export coordinate data for CAD software import
- Validate spatial accuracy with 3-decimal precision coordinate data

---

## Troubleshooting

### Common Issues

**Messages**
- Messages appear in the top-right corner. Errors, and warnings about missing topics, stay on screen until you close them with the × button; other messages close on their own

**File Upload Problems**
- Ensure BCF files are valid ZIP archives with viewpoint data
- Verify BCF version compatibility (2.0, 2.1, 3.0) for coordinate support

**Missing Topics**
- Each topic needs its own folder at the top level of the ZIP, containing a `markup.bcf` file. BCF expects the folder name to be a GUID, but BCFSleuth also loads folders with other names
- A warning that topics were skipped gives the file name and the number of topics left out, because `markup.bcf` is missing, is not valid XML or could not be read. Check the source file before relying on the report
- A "no topics found" warning means the file held no readable topics. A common cause is a ZIP with all the topic folders inside one parent folder: zip the folders themselves instead
- A warning about viewpoint files, snapshot images or comments files gives the file name and a count. The topics still load, but those coordinates, images or comments are missing from reports. Snapshot files that are present but damaged are reported when you open the BCF Viewer

**Large Files**
- BCFSleuth asks before loading a file that is over 500 MB, or whose contents unpack to more than 1 GB. The whole file and its snapshots are held in browser memory, so it may be slow, or the tab may freeze or crash
- Select Load Anyway to load it, or Skip File to leave it out. Other selected files are still processed
- For very large exports, split the BCF into smaller files
- The limits apply to each file, so many large files selected together can still use a lot of memory

**Coordinate Display Issues**
- Verify coordinate fields are selected in Configuration tab
- Check that BCF files contain viewpoint data (.bcfv files)
- Ensure proper BCF format with camera information

**Performance Issues**
- Large datasets with coordinates may require pagination adjustment
- Close unused browser tabs for better performance with coordinate processing
- Consider processing files individually for very large coordinate collections

**Export Problems**
- Ensure popup blockers allow coordinate data downloads
- Check available disk space for large coordinate exports
- Verify browser supports coordinate data in required file formats

### Browser-Specific Notes

**Chrome**: Best performance and coordinate feature support  
**Firefox**: Excellent compatibility, may be slower for large coordinate datasets  
**Safari**: Not tested  
**Edge**: Complete coordinate compatibility with Chrome-like performance

### Coordinate-Specific Troubleshooting

**Missing Coordinate Data**
- Verify BCF file contains .bcfv viewpoint files
- Check BCF version compatibility for coordinate standards
- Ensure viewpoint files are properly formatted XML

**Coordinate Precision Issues**
- All coordinates displayed with 3-decimal precision as standard
- Original precision maintained in exports
- Coordinate validation checks for reasonable value ranges

---

## Development & Contribution

BCFSleuth is developed using AI-assisted methodologies, combining AECO domain expertise with advanced implementation capabilities.

### Architecture
- Pure HTML/CSS/JavaScript (no framework dependencies)
- Modular design with clear separation of concerns including coordinate processing
- Comprehensive error handling and user feedback for coordinate operations
- Mobile-first responsive design supporting coordinate display

### Contributing
- Report issues via GitHub including coordinate-related bugs
- Suggest coordinate features through discussions
- Submit pull requests for coordinate processing improvements
- Improve documentation and coordinate usage examples

---

## About BCF and Coordinates

The Building Collaboration Format (BCF) is an open file format that supports workflow communication in BIM processes. It enables issue tracking, coordination, and quality management across different software platforms. BCF viewpoint coordinates provide precise camera positioning information enabling spatial context for issues and comments.

**BCF Coordinate Standards:**
- **Camera Position**: 3D coordinates (X, Y, Z) of camera location
- **Camera Direction**: Vector indicating camera viewing direction
- **Camera Up Vector**: Vector defining camera orientation
- **Field of View**: Perspective camera viewing angle
- **View to World Scale**: Orthogonal camera scaling factor

**Learn More**: [buildingSMART International](https://www.buildingsmart.org/standards/bsi-standards/bim-collaboration-format/)

---

## Support

- **GitHub Issues**: Bug reports and feature requests including coordinate functionality
- **Documentation**: This guide and inline help with coordinate examples
- **Community**: AECO professional forums and coordinate workflow discussions

---

## Acknowledgments

BCFSleuth is inspired by the original Sloth application by Simon Moreau (BIM42). We're grateful for his pioneering work in BCF processing and contributions to the AECO open-source community. The coordinate feature implementation builds upon BCF standards developed by buildingSMART International.

---

*Version 2.3.0 | Complete BCF Analytics Platform with Coordinate Support*  
*Built for AECO professionals by The BIMsider*  
*AI-Assisted Development with Claude (Anthropic)*