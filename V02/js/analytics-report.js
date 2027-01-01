// BCFSleuth Analytics Report - Version 2.3.0

// Screen size every chart is drawn at for the report, whatever its card
const REPORT_CHART_SIZE = { width: 600, height: 350 };

// The Grid layout draws squarer, smaller charts so their text stays readable
const REPORT_GRID_SIZE = { width: 420, height: 420 };
// Size a Grid chart is shown at in Word, to fit two across a page
const REPORT_WORD_GRID_SIZE = { width: 285, height: 285 };

// PDF page measurements in mm
const REPORT_MARGIN = 20;
const REPORT_LINE = 4.5;

// Width of a Word page between its default margins, in twips
const REPORT_WORD_WIDTH = 9026;

const REPORT_TITLE = 'BCF Analytics Report';

// Layouts built, in this order, by the "All 3 Reports" choice
const ANALYTICS_LAYOUTS = ['grid', 'detailed', 'summary'];

const ANALYTICS_LAYOUT_CHOICES = [
  {
    value: 'grid',
    icon: '📋',
    label: 'Chart Grid',
    description: '4 charts per page, without tables.',
    details: 'Best for: Quick visual reference',
  },
  {
    value: 'detailed',
    icon: '📖',
    label: 'Detailed Report',
    description: '1 chart per page, each with a table of every value.',
    details: 'Best for: Professional documentation',
  },
  {
    value: 'summary',
    icon: '📊',
    label: 'Executive Summary',
    description: '2 charts per page, without tables.',
    details: 'Best for: Management reporting',
  },
  {
    value: 'all',
    icon: '📚',
    label: 'All 3 Reports',
    description: 'Grid, Detailed and Summary, as three separate files.',
    details: 'Best for: Getting every format at once',
  },
];

/**
 * Saves the dashboard as a PDF, Word or Markdown report: the charts on screen,
 * in their order. PDF and Word have a cover page and three layouts: Grid (four
 * charts a page), Detailed (one a page, with a table of every value) and
 * Summary (two a page). Markdown holds the tables.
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
   * Build the report in one format and download it. PDF and Word ask for the
   * layout first. Clicks made while one is being built are ignored.
   * @param {'pdf'|'word'|'markdown'} format
   * @returns {Promise<void>}
   */
  async export(format) {
    if (this.exporting) return;
    const chartCount = this.dashboard.getDrawnCharts().length;
    if (chartCount === 0) {
      this.app.showUserFeedback('No charts available to export', 'warning');
      return;
    }

    this.exporting = true;
    try {
      const layouts = await this.chooseLayouts(format, chartCount);
      if (!layouts) return;
      if (format === 'word' && !(await WordUtils.loadDocxForExport(this.app))) {
        return;
      }
      await this.exportLayouts(format, layouts);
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
   * @returns {Promise<string[]|null>} Layouts to build, or null if cancelled.
   *   Markdown has only one.
   */
  async chooseLayouts(format, chartCount) {
    if (format === 'markdown') return ['detailed'];

    const layout = await DialogUtils.choose({
      title: format === 'pdf' ? 'PDF Report Layout' : 'Word Document Layout',
      message: `${chartCount} ${chartCount === 1 ? 'chart' : 'charts'} will be included`,
      choices: ANALYTICS_LAYOUT_CHOICES,
      tiles: true,
    });
    if (!layout) return null;
    return layout === 'all' ? ANALYTICS_LAYOUTS : [layout];
  }

  /** Download one file per layout, then say what was saved */
  async exportLayouts(format, layouts) {
    // Building blocks the page for a few seconds, so say so first
    this.app.showUserFeedback('Generating report...', 'info');
    const report = this.build();
    const filenames = [];
    for (const layout of layouts) {
      // Lets the message and the previous download through
      await new Promise((resolve) => setTimeout(resolve, 50));
      // A filter change during the wait replaces the charts
      if (report.sections.some(({ key, chart }) => this.isReplaced(key, chart))) {
        throw new Error('The charts changed. Please export again.');
      }
      filenames.push(await this.save(format, layout, report));
    }

    this.app.showUserFeedback(
      filenames.length > 1
        ? `${filenames.length} reports exported successfully!`
        : `Report exported successfully!\nFilename: ${filenames[0]}`,
      'success'
    );
  }

  /** @returns {boolean} Whether the dashboard has redrawn this chart */
  isReplaced(key, chart) {
    return this.dashboard.charts[key] !== chart;
  }

  /**
   * @returns {Promise<string>} Name of the downloaded file
   */
  async save(format, layout, report) {
    const date = DateUtils.getDateStamp();

    if (format === 'markdown') {
      const filename = `BCF_Analytics_Report_${date}.md`;
      const blob = new Blob([this.buildMarkdown(report)], {
        type: 'text/markdown;charset=utf-8',
      });
      FileUtils.downloadBlob(blob, filename);
      return filename;
    }

    const layoutName = layout.charAt(0).toUpperCase() + layout.slice(1);
    const name = `BCF_Analytics_${layoutName}_Report_${date}`;
    if (format === 'word') {
      await WordUtils.downloadDocument(
        this.buildWord(report, layout),
        `${name}.docx`
      );
      return `${name}.docx`;
    }
    this.buildPDF(report, layout).save(`${name}.pdf`);
    return `${name}.pdf`;
  }

  /**
   * The report's content, which all three formats read
   * @returns {{header: Array<{label: string, value: string}>,
   *   sections: Array<{key: string, title: string, note: string, headings: string[],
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
      key,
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
   * @param {Object} report - Content from build()
   * @param {'grid'|'detailed'|'summary'} layout
   * @returns {jsPDF} The report as an A4 portrait document
   * @throws {Error} If jsPDF did not load
   */
  buildPDF({ header, sections }, layout) {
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
    sections.forEach((section, index) => {
      if (layout === 'grid') this.addPDFGridChart(pdf, page, section, index);
      else if (layout === 'summary') {
        this.addPDFSummaryChart(pdf, page, section, index);
      } else this.addPDFSection(pdf, page, section);
    });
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

  /** Detailed layout: title, note, chart and table, from the top of a page */
  addPDFSection(pdf, page, section) {
    pdf.addPage();
    page.y = REPORT_MARGIN;
    this.addPDFChartBlock(pdf, page, section);
    this.addPDFTable(pdf, page, section.headings, section.rows);
  }

  /** Summary layout: two charts to a page, one above the other */
  addPDFSummaryChart(pdf, page, section, index) {
    if (index % 2 === 0) {
      pdf.addPage();
      page.y = REPORT_MARGIN;
    }
    this.addPDFChartBlock(pdf, page, section);
  }

  /** A full-width chart under its title, moving page.y past it */
  addPDFChartBlock(pdf, page, { title, note, chart }) {
    const width = page.width - 2 * REPORT_MARGIN;
    const height =
      (width * REPORT_CHART_SIZE.height) / REPORT_CHART_SIZE.width;

    pdf.setFont('helvetica', 'bold').setFontSize(14);
    pdf.text(title, REPORT_MARGIN, page.y);
    page.y += 6;
    if (note) {
      pdf.setFont('helvetica', 'italic').setFontSize(9);
      pdf.text(note, REPORT_MARGIN, page.y);
      page.y += 5;
    }
    this.addPDFImage(pdf, this.getChartImage(chart, REPORT_CHART_SIZE), {
      x: REPORT_MARGIN,
      y: page.y,
      width,
      height,
    });
    page.y += height + 12;
  }

  /** Grid layout: four charts to a page, two across */
  addPDFGridChart(pdf, page, { title, note, chart }, index) {
    const gap = 8;
    const size = (page.width - 2 * REPORT_MARGIN - gap) / 2;
    if (index % 4 === 0) pdf.addPage();
    const x = REPORT_MARGIN + (index % 2) * (size + gap);
    const y = REPORT_MARGIN + Math.floor((index % 4) / 2) * (size + 26);

    pdf.setFont('helvetica', 'bold').setFontSize(10);
    pdf.text(pdf.splitTextToSize(title, size).slice(0, 2), x, y);
    if (note) {
      pdf.setFont('helvetica', 'italic').setFontSize(7);
      pdf.text(note, x, y + 9);
    }
    this.addPDFImage(pdf, this.getChartImage(chart, REPORT_GRID_SIZE), {
      x,
      y: y + 12,
      width: size,
      height: size,
    });
  }

  /** The chart image in its box, or a line saying it is missing */
  addPDFImage(pdf, image, { x, y, width, height }) {
    if (image) {
      pdf.addImage(image, 'JPEG', x, y, width, height);
      return;
    }
    pdf.setFont('helvetica', 'italic').setFontSize(10);
    pdf.text('[Chart could not be exported]', x, y + 4);
  }

  /**
   * @returns {string|null} JPEG data URL of the chart in light colors, or null
   *   if it cannot be captured
   */
  getChartImage(chart, size) {
    try {
      return this.dashboard.getLightChartImage(chart, size);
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
   * @param {Object} report - Content from build()
   * @param {'grid'|'detailed'|'summary'} layout
   * @returns {Object} The report as a docx Document
   */
  buildWord({ header, sections }, layout) {
    const { Document } = window.docx;
    const children = [
      ...this.buildWordCover(header),
      ...this.buildWordCharts(sections, layout),
    ];

    return new Document({
      sections: [WordUtils.createNumberedSection(children)],
    });
  }

  /** @returns {Array} Everything after the cover, for one layout */
  buildWordCharts(sections, layout) {
    if (layout === 'grid') return this.buildWordGrid(sections);

    return sections.flatMap((section, index) =>
      layout === 'summary'
        ? this.buildWordChart(section, index % 2 === 0)
        : [
            ...this.buildWordChart(section, true),
            this.buildWordTable(section.headings, section.rows),
          ]
    );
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
   * @returns {Array} Heading, note and full-width chart of one section
   */
  buildWordChart({ title, note, chart }, startsPage) {
    const { HeadingLevel } = window.docx;

    return [
      WordUtils.createTextParagraph(
        title,
        {},
        {
          heading: HeadingLevel.HEADING_1,
          pageBreakBefore: startsPage,
          keepNext: true,
          spacing: { after: 120 },
        }
      ),
      ...(note
        ? [WordUtils.createTextParagraph(note, { italics: true })]
        : []),
      this.buildWordImage(chart, REPORT_CHART_SIZE, REPORT_CHART_SIZE),
    ];
  }

  /**
   * @param {Chart} chart
   * @param {{width: number, height: number}} drawn - Size the chart is drawn at
   * @param {{width: number, height: number}} shown - Size on the Word page
   * @returns {Object} A paragraph holding the chart image
   */
  buildWordImage(chart, drawn, shown) {
    const image = this.getChartImage(chart, drawn);
    return WordUtils.createImageParagraphWithFallback(
      { imageData: image?.split(',')[1], imageType: image && 'image/jpeg' },
      shown,
      { after: 480 },
      'analytics report',
      { keepNext: true }
    );
  }

  /**
   * @returns {Array} A heading and a two-column table of charts. Rows do not
   *   split, and two of them fill a page.
   */
  buildWordGrid(sections) {
    const { Table, TableRow, WidthType, HeadingLevel } = window.docx;
    const width = Math.floor(REPORT_WORD_WIDTH / 2);
    const size = { size: width, type: WidthType.DXA };
    const rows = [];
    for (let i = 0; i < sections.length; i += 2) {
      rows.push(
        new TableRow({
          cantSplit: true,
          children: [sections[i], sections[i + 1]].map((section) =>
            this.buildWordGridCell(section, size)
          ),
        })
      );
    }

    return [
      WordUtils.createTextParagraph(
        'Charts',
        {},
        { heading: HeadingLevel.HEADING_1, pageBreakBefore: true }
      ),
      new Table({ columnWidths: [width, width], rows }),
    ];
  }

  /**
   * @param {Object} [section] - Missing for the empty cell after an odd chart
   * @param {{size: number, type: string}} width - The cell's width
   * @returns {Object} A docx table cell with title, note and chart
   */
  buildWordGridCell(section, width) {
    const { TableCell } = window.docx;
    if (!section) {
      return new TableCell({
        width,
        children: [WordUtils.createTextParagraph('')],
      });
    }
    const { title, note, chart } = section;

    return new TableCell({
      width,
      children: [
        WordUtils.createTextParagraph(title, { bold: true }),
        ...(note
          ? [WordUtils.createTextParagraph(note, { italics: true, size: 14 })]
          : []),
        this.buildWordImage(chart, REPORT_GRID_SIZE, REPORT_WORD_GRID_SIZE),
      ],
    });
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
