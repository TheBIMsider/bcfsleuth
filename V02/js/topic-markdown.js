/**
 * TopicMarkdown - the preview tabs' exports as Markdown
 *
 * Each file holds what that tab's CSV and Excel exports hold. Advanced lists
 * each topic under a heading, with only the fields checked in Export Options.
 * Simple is a table of the Simple Preview columns. Images are not included.
 *
 * Usage:
 *   TopicMarkdown.download(app, rows, app.getSelectedFieldNames());
 *   TopicMarkdown.downloadTable(app, rows, { headers, rows: cells });
 *   // rows: [{ topic, fileName, projectName, bcfVersion }], in print order
 */
class TopicMarkdown {
  /** Export field name behind each line of a topic's field list. */
  static FIELD_KEYS = {
    Status: 'status',
    Priority: 'priority',
    'Assigned To': 'assignedTo',
    Due: 'dueDate',
    Created: 'creationDate',
    Author: 'creationAuthor',
    Project: 'projectName',
    'Source File': 'sourceFile',
    'BCF Version': 'bcfVersion',
    'Topic GUID': 'topicGuid',
    Type: 'type',
    Stage: 'stage',
    Labels: 'labels',
    Modified: 'modifiedDate',
    'Modified By': 'modifiedAuthor',
    Index: 'topicIndex',
    'Server Assigned ID': 'serverAssignedId',
    'Reference Links': 'referenceLinks',
    'Document References': 'documentReferences',
    'Header Files': 'headerFiles',
    Comments: 'commentsCount',
    Viewpoints: 'viewpointsCount',
  };

  /**
   * Downloads the Advanced report and says whether it worked
   * @param {Object} app - BCFSleuthApp instance
   * @param {Array<Object>} rows - Topic rows, in print order
   * @param {string[]} fieldNames - Export fields to include
   * @returns {void}
   */
  static download(app, rows, fieldNames) {
    this.save(app, rows, 'Advanced', () => this.buildContent(rows, fieldNames));
  }

  /**
   * Downloads the Simple report and says whether it worked
   * @param {Object} app - BCFSleuthApp instance
   * @param {Array<Object>} rows - Topic rows behind the table
   * @param {{headers: string[], rows: string[][]}} table - As exported to CSV
   * @returns {void}
   */
  static downloadTable(app, rows, table) {
    this.save(app, rows, 'Simple', () => this.buildTableContent(rows, table));
  }

  /**
   * @param {Object} app - BCFSleuthApp instance
   * @param {Array<Object>} rows - Topic rows in the file
   * @param {'Simple'|'Advanced'} view - Preview tab
   * @param {function(): string} build - Makes the Markdown text
   * @returns {void}
   */
  static save(app, rows, view, build) {
    if (!rows.length) return;

    try {
      const content = build();
      const filename = app.generateExportFilename('md', view);

      FileUtils.downloadBlob(
        new Blob([content], { type: 'text/markdown;charset=utf-8' }),
        filename
      );
      const count = rows.length;
      app.showUserFeedback(
        `${count} ${count === 1 ? 'topic' : 'topics'} exported to ${filename}`,
        'success'
      );
    } catch (error) {
      console.error('Error exporting Markdown:', error);
      app.showUserFeedback(`Error exporting Markdown: ${error.message}`, 'error');
    }
  }

  /**
   * @param {Array<Object>} rows - Topic rows, in print order
   * @param {string[]} fieldNames - Export fields to include
   * @returns {string} Markdown text
   */
  static buildContent(rows, fieldNames) {
    const selected = new Set(fieldNames);

    return MarkdownReport.build({
      title: 'BCF Report - Advanced',
      header: this.buildHeader(rows),
      topics: rows.map((row) =>
        this.keepSelected(this.fromRow(row), row.topic, selected)
      ),
    });
  }

  /**
   * @param {Array<Object>} rows - Topic rows behind the table
   * @param {{headers: string[], rows: string[][]}} table - Columns and cells
   * @returns {string} Markdown text
   */
  static buildTableContent(rows, table) {
    return [
      '# BCF Report - Simple',
      MarkdownReport.buildList(this.buildHeader(rows)),
      MarkdownReport.buildTable(table.headers, table.rows),
    ]
      .join('\n\n')
      .concat('\n');
  }

  /**
   * Drops whatever the selected export fields leave out
   * @param {Object} report - Topic from fromRow
   * @param {Object} topic - The parsed topic it came from
   * @param {Set<string>} selected - Export field names
   * @returns {Object} The trimmed report topic
   */
  static keepSelected(report, topic, selected) {
    const coordinateKeys = CoordinateUtils.COORDINATE_FIELDS.filter((key) =>
      selected.has(key)
    );

    return {
      ...report,
      title: selected.has('title') ? report.title : 'Topic',
      fields: report.fields.filter(({ label }) => selected.has(this.FIELD_KEYS[label])),
      description: selected.has('description') ? report.description : '',
      comments: this.keepCommentParts(report.comments, selected),
      viewpoints: this.getViewpoints(topic, coordinateKeys),
    };
  }

  /**
   * @param {Array<Object>} comments - Report comments, oldest first
   * @param {Set<string>} selected - Export field names
   * @returns {Array<Object>} Comments with only the selected parts; none if no
   *   comment field is selected
   */
  static keepCommentParts(comments, selected) {
    if (!CSVExporter.COMMENT_FIELDS.some((key) => selected.has(key))) return [];

    return comments.map((comment, index) => ({
      author: selected.has('commentAuthor') ? comment.author : undefined,
      number: index + 1,
      date: selected.has('commentDate') ? comment.date : undefined,
      status: selected.has('commentStatus') ? comment.status : undefined,
      text: selected.has('commentText') ? comment.text : undefined,
    }));
  }

  /**
   * @param {Array<Object>} rows - Topic rows
   * @returns {Array<{label: string, value: string}>} Report summary lines
   */
  static buildHeader(rows) {
    const projects = [...new Set(rows.map((row) => row.projectName))];
    const versions = new Set(rows.map((row) => row.bcfVersion));
    const comments = rows.reduce(
      (total, row) => total + (row.topic.comments?.length || 0),
      0
    );

    return [
      { label: 'Project', value: projects.length === 1 ? projects[0] : 'Mixed Projects' },
      { label: 'Exported', value: DateUtils.toLocalDay(new Date()) },
      { label: 'BCF Version', value: [...versions].sort().join(', ') },
      { label: 'Topics', value: String(rows.length) },
      { label: 'Comments', value: String(comments) },
    ];
  }

  /**
   * @param {{topic: Object, fileName: string, projectName: string,
   *   bcfVersion: string}} row - One topic row
   * @returns {Object} The topic as MarkdownReport.buildTopic takes it
   */
  static fromRow({ topic, fileName, projectName, bcfVersion }) {
    const comments = topic.comments || [];
    const report = this.fromData({
      title: topic.title || 'Untitled',
      status: topic.topicStatus,
      priority: topic.priority,
      assignedTo: topic.assignedTo,
      dueDate: DateUtils.formatDate(topic.dueDate, { style: 'local', emptyValue: '' }),
      creationDate: topic.creationDate,
      author: topic.creationAuthor,
      projectName,
      sourceFile: fileName,
      bcfVersion,
      topicGuid: topic.guid,
      description: topic.description,
      comments,
    });

    report.fields.push(
      ...this.getOptionalFields(topic),
      { label: 'Comments', value: String(comments.length) },
      { label: 'Viewpoints', value: String(topic.viewpoints?.length || 0) }
    );
    report.viewpoints = this.getViewpoints(topic);
    // fromData sorts the same way, so the statuses line up
    DateUtils.sortCommentsByDate([...comments]).forEach((comment, index) => {
      report.comments[index].status = comment.status;
    });
    return report;
  }

  /**
   * The part shared with the Image Viewer report, so both word fields alike
   * @param {Object} data - Topic values named as on an Image Viewer image
   * @returns {Object} The topic, with no image names
   */
  static fromData(data) {
    return {
      title: data.title || 'Untitled',
      fields: ImageViewer.getReportValues(data)
        .filter(({ label }) => label !== 'Description:')
        .map(({ label, value }) =>
          label === 'Due:' && data.isOverdue
            ? { label: 'Due', value, bold: true, note: 'overdue' }
            : { label: label.slice(0, -1), value }
        ),
      description: data.description,
      comments: DateUtils.sortCommentsByDate([...data.comments]).map((comment) => ({
        author: comment.author || 'Unknown',
        date: ImageViewer.formatDisplayDate(comment.date),
        text: String(comment.comment || ''),
      })),
      imageNames: [],
    };
  }

  /**
   * @param {Object} topic - Parsed topic
   * @param {string[]} [keys] - Coordinate fields to list
   * @returns {Array<{title: string, fields: Array<Object>}>} Every viewpoint
   *   with camera data, as in the CSV export's viewpoint rows
   */
  static getViewpoints(topic, keys = CoordinateUtils.COORDINATE_FIELDS) {
    // The CSV headings, without its "Row Type" and "Topic #" columns
    const labels = CSVExporter.getCSVHeaders(keys).slice(2);
    const primary = CoordinateUtils.getPrimaryViewpoint(topic);

    return (topic.viewpoints || [])
      .filter((viewpoint) => CoordinateUtils.viewpointHasCoordinateData(viewpoint))
      .map((viewpoint) => {
        const values = CoordinateUtils.getCameraFields(viewpoint);
        const mark = viewpoint === primary ? ' (primary)' : '';

        return {
          title: `Viewpoint ${viewpoint.index + 1}${mark}`,
          fields: keys
            .map((key, i) => ({
              label: labels[i],
              value:
                key === 'cameraType'
                  ? values[key] || ''
                  : CoordinateUtils.formatCoordinate(values[key]),
            }))
            .filter(({ value }) => value !== ''),
        };
      })
      .filter(({ fields }) => fields.length);
  }

  /**
   * @param {Object} topic - Parsed topic
   * @returns {Array<{label: string, value: string}>} Fields the topic has
   */
  static getOptionalFields(topic) {
    const modified = topic.modifiedDate
      ? ImageViewer.formatDisplayDate(topic.modifiedDate)
      : '';

    return [
      ['Type', topic.topicType],
      ['Stage', topic.stage],
      ['Labels', (topic.labels || []).join(', ')],
      ['Modified', modified],
      ['Modified By', topic.modifiedAuthor],
      ['Index', topic.topicIndex],
      ['Server Assigned ID', topic.serverAssignedId],
      ['Reference Links', CSVExporter.formatReferenceLinks(topic.referenceLinks)],
      [
        'Document References',
        CSVExporter.formatDocumentReferences(topic.documentReferences),
      ],
      ['Header Files', CSVExporter.formatHeaderFiles(topic.headerFiles)],
    ]
      .filter(([, value]) => value)
      .map(([label, value]) => ({ label, value: String(value) }));
  }
}

window.TopicMarkdown = TopicMarkdown;
