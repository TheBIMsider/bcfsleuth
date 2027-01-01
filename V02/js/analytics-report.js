// BCFSleuth Analytics Report - Version 2.3.0

// Screen size every chart is drawn at for the report, whatever its card
const REPORT_CHART_SIZE = { width: 600, height: 350 };

// PDF page measurements in mm
const REPORT_MARGIN = 20;
const REPORT_LINE = 4.5;

// Width of a Word page between its default margins, in twips
const REPORT_WORD_WIDTH = 9026;

const REPORT_TITLE = 'BCF Analytics Report';

/**
 * Saves the dashboard as a PDF, Word or Markdown report: the charts on screen,
 * in their order, each with a table of every value. PDF and Word have a cover
 * page and start each chart on a new page.
 *
 * Usage:
 *   const report = new AnalyticsReport(dashboard);
 *   await report.export('pdf');
 */
class AnalyticsReport {
  constructor(dashboard) {
    this.dashboard = dashboard;
    this.app = dashboard.app;
    this.exporting = false;
  }

  /**
   * Build the report in one format and download it. Clicks made while one is
   * being built are ignored.
   * @param {'pdf'|'word'|'markdown'} format
   * @returns {Promise<void>}
   */
  async export(format) {
    if (this.exporting) return;
    if (this.dashboard.getDrawnCharts().length === 0) {
      this.app.showUserFeedback('No charts available to export', 'warning');
      return;
    }

    this.exporting = true;
    try {
      if (format === 'word' && !(await WordUtils.loadDocxForExport(this.app))) {
        return;
      }
      // Building blocks the page for a few seconds, so say so first and let
      // the message paint
      this.app.showUserFeedback('Generating report...', 'info');
      await new Promise((resolve) => setTimeout(resolve, 50));

      const filename = await this.save(format, this.build());
      this.app.showUserFeedback(
        `Report exported successfully!\nFilename: ${filename}`,
        'success'
      );
    } catch (error) {
      console.error('❌ Error exporting analytics report:', error);
      this.app.showUserFeedback(
        'Error exporting report: ' + error.message,
        'error'
      );
    } finally {
      this.exporting = false;
    }
  }

  /**
   * @returns {Promise<string>} Name of the downloaded file
   */
  async save(format, report) {
    const name = `BCF_Analytics_Report_${DateUtils.getDateStamp()}`;

    if (format === 'word') {
      const filename = `${name}.docx`;
      await WordUtils.downloadDocument(this.buildWord(report), filename);
      return filename;
    }
    if (format === 'markdown') {
      const filename = `${name}.md`;
      const blob = new Blob([this.buildMarkdown(report)], {
        type: 'text/markdown;charset=utf-8',
      });
      FileUtils.downloadBlob(blob, filename);
      return filename;
    }

    const filename = `${name}.pdf`;
    this.buildPDF(report).save(filename);
    return filename;
  }

  /**
   * The report's content, which all three formats read
   * @returns {{header: Array<{label: string, value: string}>,
   *   sections: Array<{title: string, note: string, headings: string[],
   *   rows: string[][], chart: Chart}>}}
   */
  build() {
    const { dashboard } = this;
    const topics = dashboard.filteredData;
    const stats = dashboard.calculateStatistics();
    const projects = [...new Set(topics.map((topic) => topic.projectName))];

    return {
      header: [
        { label: 'Project', value: projects.join(', ') },
        { label: 'Date', value: DateUtils.getDateStamp() },
        { label: 'Matching Topics', value: String(stats.totalTopics) },
        { label: 'Total Comments', value: String(stats.totalComments) },
        {
          label: 'Average Comments per Topic',
          value: String(stats.avgComments),
        },
        { label: 'Filters', value: dashboard.getAppliedFiltersDescription() },
      ],
      sections: dashboard
        .getDrawnCharts()
        .map(([key, chart]) => this.buildSection(key, chart, topics)),
    };
  }

  /**
   * One chart's part of the report. The table comes from the untrimmed data,
   * not from the chart, which may stop at 10 values or group some as "Other".
   */
  buildSection(key, chart, topics) {
    const definition = AnalyticsCharts.getDefinition(key);
    const data = definition.getData(topics, { full: true });
    const names = data.fullLabels ?? data.labels;
    const series = data.series ?? [{ name: 'Topics', values: data.values }];
    const [first, count] = definition.tableHeadings;
    const countsLabels = key === 'labels' || definition.field === 'labels';

    return {
      title: definition.title,
      note: countsLabels ? 'A topic with several labels counts under each' : '',
      headings: data.series
        ? [first, ...series.map(({ name }) => name)]
        : [first, count],
      rows: names.map((name, index) => [
        String(name),
        ...series.map(({ values }) => String(values[index])),
      ]),
      chart,
    };
  }

  /**
   * @returns {string} The report as Markdown, with tables only
   */
  buildMarkdown({ header, sections }) {
    return [
      `# ${REPORT_TITLE}`,
      '> Charts are not included in this file.',
      MarkdownReport.buildList(header),
      ...sections.flatMap(({ title, note, headings, rows }) => [
        `## ${MarkdownReport.escapeInline(title)}`,
        ...(note ? [MarkdownReport.escapeInline(note)] : []),
        MarkdownReport.buildTable(headings, rows),
      ]),
    ]
      .join('\n\n')
      .concat('\n');
  }

  /**
   * @returns {jsPDF} The report as an A4 portrait document
   * @throws {Error} If jsPDF did not load
   */
  buildPDF({ header, sections }) {
    if (typeof window.jspdf?.jsPDF !== 'function') {
      throw new Error('The PDF library did not load. Refresh the page.');
    }
    const pdf = new window.jspdf.jsPDF('portrait', 'mm', 'a4');
    const page = {
      width: pdf.internal.pageSize.getWidth(),
      height: pdf.internal.pageSize.getHeight(),
      y: REPORT_MARGIN,
    };

    this.addPDFCover(pdf, page, header);
    sections.forEach((section) => this.addPDFSection(pdf, page, section));
    PDFUtils.addPageNumbers(pdf);
    return pdf;
  }

  /** Centered title and summary lines, laid out as the image report covers */
  addPDFCover(pdf, page, header) {
    const center = { align: 'center' };
    pdf.setFont('helvetica', 'bold').setFontSize(24);
    pdf.text(REPORT_TITLE, page.width / 2, 60, center);

    pdf.setFont('helvetica', 'normal').setFontSize(12);
    page.y = 85;
    header.forEach(({ label, value }) => {
      const width = page.width - 2 * REPORT_MARGIN;
      pdf.splitTextToSize(`${label}: ${value}`, width).forEach((line) => {
        this.startPDFPageIfNeeded(pdf, page, 20);
        pdf.text(line, page.width / 2, page.y, center);
        page.y += 7;
      });
      page.y += 5;
    });

    pdf.setFont('helvetica', 'italic').setFontSize(10);
    pdf.text('Generated by BCFSleuth', page.width / 2, page.height - 30, center);
  }

  /** @returns {boolean} Whether a new page was needed for the height */
  startPDFPageIfNeeded(pdf, page, height) {
    if (page.y + height <= page.height - REPORT_MARGIN) return false;
    pdf.addPage();
    page.y = REPORT_MARGIN;
    return true;
  }

  /** Title, note, chart and table of one section, from the top of a new page */
  addPDFSection(pdf, page, { title, note, headings, rows, chart }) {
    const width = page.width - 2 * REPORT_MARGIN;
    const height =
      (width * REPORT_CHART_SIZE.height) / REPORT_CHART_SIZE.width;
    pdf.addPage();
    page.y = REPORT_MARGIN;

    pdf.setFont('helvetica', 'bold').setFontSize(14);
    pdf.text(title, REPORT_MARGIN, page.y);
    page.y += 6;
    if (note) {
      pdf.setFont('helvetica', 'italic').setFontSize(9);
      pdf.text(note, REPORT_MARGIN, page.y);
      page.y += 5;
    }

    const image = this.getChartImage(chart);
    if (image) {
      pdf.addImage(image, 'JPEG', REPORT_MARGIN, page.y, width, height);
      page.y += height + 12;
    } else {
      pdf.setFont('helvetica', 'italic').setFontSize(10);
      pdf.text('[Chart could not be exported]', REPORT_MARGIN, page.y + 4);
      page.y += 10;
    }

    this.addPDFTable(pdf, page, headings, rows);
  }

  /**
   * @returns {string|null} JPEG data URL of the chart in light colors, or null
   *   if it cannot be captured
   */
  getChartImage(chart) {
    try {
      return this.dashboard.getLightChartImage(chart, REPORT_CHART_SIZE);
    } catch (error) {
      console.warn('Failed to capture a chart for the report:', error);
      return null;
    }
  }

  /**
   * A ruled table whose header row is repeated on each new page. The first
   * column is wider, as it holds the names.
   */
  addPDFTable(pdf, page, headings, rows) {
    const total = page.width - 2 * REPORT_MARGIN;
    const first = total * (headings.length > 2 ? 0.25 : 0.75);
    const rest = (total - first) / (headings.length - 1);
    const widths = headings.map((_, index) => (index ? rest : first));

    pdf.setFontSize(headings.length > 6 ? 7 : 9);
    const measure = (cells, style) => {
      pdf.setFont('helvetica', style);
      const lines = cells.map((cell, index) =>
        pdf.splitTextToSize(cell, widths[index] - 2)
      );
      const height =
        Math.max(...lines.map((cell) => cell.length)) * REPORT_LINE + 1.5;
      return { lines, height, style };
    };
    const draw = ({ lines, height, style }) => {
      pdf.setFont('helvetica', style);
      let x = REPORT_MARGIN;
      lines.forEach((cell, index) => {
        pdf.text(cell, x + 1, page.y + 3.5);
        x += widths[index];
      });
      page.y += height;
      pdf.setDrawColor(200).line(REPORT_MARGIN, page.y, x, page.y);
    };

    const head = measure(headings, 'bold');
    this.startPDFPageIfNeeded(pdf, page, head.height + 7);
    draw(head);
    rows.forEach((cells) => {
      const row = measure(cells, 'normal');
      if (this.startPDFPageIfNeeded(pdf, page, row.height)) draw(head);
      draw(row);
    });
  }

  /**
   * @returns {Object} The report as a docx Document
   */
  buildWord({ header, sections }) {
    const { Document } = window.docx;
    const children = [
      ...this.buildWordCover(header),
      ...sections.flatMap((section) => this.buildWordSection(section)),
    ];

    return new Document({
      sections: [WordUtils.createNumberedSection(children)],
    });
  }

  /** @returns {Array} Cover paragraphs, laid out as the image report covers */
  buildWordCover(header) {
    const { HeadingLevel, AlignmentType } = window.docx;
    const centered = (text, run, spacing, options = {}) =>
      WordUtils.createTextParagraph(text, run, {
        alignment: AlignmentType.CENTER,
        spacing,
        ...options,
      });

    return [
      centered(
        REPORT_TITLE,
        { bold: true, size: 48 },
        { before: 1800, after: 600 },
        { heading: HeadingLevel.TITLE }
      ),
      ...header.map(({ label, value }) =>
        centered(`${label}: ${value}`, { size: 24 }, { after: 200 })
      ),
      centered(
        'Generated by BCFSleuth',
        { size: 20, italics: true },
        { before: 1200 }
      ),
    ];
  }

  /**
   * @returns {Array} Heading, note, chart and table of one section, the
   *   heading starting a new page
   */
  buildWordSection({ title, note, headings, rows, chart }) {
    const { HeadingLevel } = window.docx;
    const image = this.getChartImage(chart);

    return [
      WordUtils.createTextParagraph(
        title,
        {},
        {
          heading: HeadingLevel.HEADING_1,
          pageBreakBefore: true,
          spacing: { after: 120 },
        }
      ),
      ...(note
        ? [WordUtils.createTextParagraph(note, { italics: true })]
        : []),
      WordUtils.createImageParagraphWithFallback(
        { imageData: image?.split(',')[1], imageType: image && 'image/jpeg' },
        REPORT_CHART_SIZE,
        { after: 480 },
        'analytics report',
        { keepNext: true }
      ),
      this.buildWordTable(headings, rows),
    ];
  }

  /** @returns {Object} A docx table whose header row repeats on each page */
  buildWordTable(headings, rows) {
    const { Table, TableRow, TableCell, WidthType } = window.docx;
    const first = Math.round(
      REPORT_WORD_WIDTH * (headings.length > 2 ? 0.25 : 0.75)
    );
    const rest = Math.floor(
      (REPORT_WORD_WIDTH - first) / (headings.length - 1)
    );
    const widths = headings.map((_, index) => (index ? rest : first));
    const size = headings.length > 6 ? 14 : 18;

    const buildRow = (cells, isHeader) =>
      new TableRow({
        tableHeader: isHeader,
        cantSplit: true,
        children: cells.map(
          (text, index) =>
            new TableCell({
              width: { size: widths[index], type: WidthType.DXA },
              children: [
                WordUtils.createTextParagraph(text, { bold: isHeader, size }),
              ],
            })
        ),
      });

    return new Table({
      columnWidths: widths,
      rows: [
        buildRow(headings, true),
        ...rows.map((cells) => buildRow(cells, false)),
      ],
    });
  }
}

window.AnalyticsReport = AnalyticsReport;
