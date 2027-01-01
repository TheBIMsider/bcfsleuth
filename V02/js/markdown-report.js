// BCFSleuth Markdown Report - Version 2.3.0

/**
 * Builds a text-only Markdown report from plain topic data. All text from BCF
 * files is untrusted, so it is escaped for both Markdown and HTML: a viewer
 * shows it as written instead of running or reformatting it.
 *
 * Usage:
 *   const text = MarkdownReport.build({
 *     note: 'Images are not included in this file.',
 *     header: [{ label: 'Project', value: 'Tower' }],
 *     filters: [{ label: 'Status', value: 'Open' }],
 *     topics: [{ title, fields, description, comments, imageNames }],
 *   });
 */
class MarkdownReport {
  /**
   * The whole report
   * @param {Object} report
   * @param {string} [report.title] - Heading. Trusted text, not escaped
   * @param {string} [report.note] - Quoted under the heading. Trusted text, not
   *   escaped
   * @param {Array<{label: string, value: string}>} report.header - Summary lines
   * @param {Array<{label: string, value: string}>} [report.filters] - Active
   *   filters; the line is left out if omitted
   * @param {Array<Object>} report.topics - In print order; see buildTopic
   * @returns {string} - Markdown text
   */
  static build({ title = 'BCF Report', note, header, filters, topics }) {
    let active = [];
    if (filters) {
      active = filters.length
        ? ['**Active filters**', this.buildList(filters)]
        : ['**Active filters:** none'];
    }

    return [
      `# ${title}`,
      ...(note ? [`> ${note}`] : []),
      this.buildList(header),
      ...active,
      ...topics.map((topic, index) => this.buildTopic(topic, index + 1)),
    ]
      .join('\n\n')
      .concat('\n');
  }

  /**
   * @param {string[]} headers - Column headings
   * @param {Array<Array<string>>} rows - Cell values in heading order
   * @returns {string} Markdown table
   */
  static buildTable(headers, rows) {
    const line = (cells) =>
      `| ${cells.map((cell) => this.escapeInline(cell)).join(' | ')} |`;

    return [line(headers), `|${' --- |'.repeat(headers.length)}`, ...rows.map(line)].join(
      '\n'
    );
  }

  /**
   * One topic: fields, description, comments, then any viewpoints and image
   * file names
   * @param {Object} topic
   * @param {string} topic.title
   * @param {Array<{label: string, value: string}>} topic.fields
   * @param {string} [topic.description]
   * @param {Array<{author?: string, date?: string, text?: string,
   *   status?: string, number?: number}>} topic.comments - Oldest first;
   *   number labels a comment with no author
   * @param {Array<{title: string, fields: Array<Object>}>} [topic.viewpoints]
   * @param {string[]} [topic.imageNames]
   * @param {number} number - Position in the report
   * @returns {string}
   */
  static buildTopic(topic, number) {
    const parts = [
      `## ${number}. ${this.escapeInline(topic.title)}`,
      this.buildList(topic.fields),
    ].filter(Boolean);

    if (topic.description) {
      parts.push('### Description', this.quote(topic.description));
    }
    if (topic.comments.length) {
      parts.push('### Comments');
      topic.comments.forEach((comment) => parts.push(...this.buildComment(comment)));
    }
    if (topic.viewpoints?.length) {
      parts.push('### Viewpoints');
      topic.viewpoints.forEach(({ title, fields }) => {
        parts.push(`**${this.escapeInline(title)}**`, this.buildList(fields));
      });
    }
    if (topic.imageNames?.length) {
      parts.push(
        '### Images',
        topic.imageNames.map((name) => `- ${this.codeSpan(name)}`).join('\n')
      );
    }

    return parts.join('\n\n');
  }

  /**
   * @param {Object} comment - Parts left undefined are not shown
   * @returns {string[]} The comment's heading line and any quoted text
   */
  static buildComment({ author, number, date, status, text }) {
    const name = author === undefined ? `Comment ${number}` : author;
    const when = [date, status && `Status: ${status}`].filter(
      (part) => part !== undefined && part !== ''
    );
    const detail =
      date === undefined && !status ? '' : ` (${this.escapeInline(when.join(', '))})`;
    const heading = `**${this.escapeInline(name)}**${detail}`;

    return text === undefined ? [heading] : [heading, this.quote(text)];
  }

  /**
   * @param {Array<{label: string, value: string, bold?: boolean,
   *   note?: string}>} items - A note follows its value in brackets
   * @returns {string} - Bulleted "Label: value" list
   */
  static buildList(items) {
    return items
      .map(({ label, value, bold, note }) => {
        const mark = bold ? '**' : '';
        const suffix = note ? ` (${this.escapeInline(note)})` : '';

        return `- **${this.escapeInline(label)}:** ${mark}${this.escapeInline(
          value
        )}${mark}${suffix}`;
      })
      .join('\n');
  }

  /**
   * Escape text that sits inside one line
   * @param {*} text
   * @returns {string} - Line breaks become spaces
   */
  static escapeInline(text) {
    return String(text ?? '')
      .replace(/\s*[\r\n]+\s*/g, ' ')
      .replace(/[\\`*_[\]#|~]/g, '\\$&')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  /**
   * Multi-line text as a blockquote that keeps its line breaks
   * @param {string} text
   * @returns {string}
   */
  static quote(text) {
    const lines = String(text ?? '')
      .trim()
      .split(/\r\n|\r|\n/)
      .map((line) => this.escapeLine(line));

    return lines
      .map((line, index) => {
        if (!line) return '>';
        // A trailing backslash is a line break inside a paragraph
        return `> ${line}${lines[index + 1] ? '\\' : ''}`;
      })
      .join('\n');
  }

  /**
   * Escape one line of a block, including markers that only count at its start.
   * Indentation is dropped, as four spaces would make a code block.
   * @param {string} line
   * @returns {string}
   */
  static escapeLine(line) {
    return this.escapeInline(line.trim())
      .replace(/^([-+=])/, '\\$1')
      .replace(/^(\d+)([.)])/, '$1\\$2');
  }

  /**
   * Show a file name exactly, even if it contains backticks
   * @param {string} text
   * @returns {string}
   */
  static codeSpan(text) {
    const runs = String(text).match(/`+/g) || [];
    const fence = '`'.repeat(Math.max(0, ...runs.map((run) => run.length)) + 1);
    const pad = runs.length ? ' ' : '';

    return `${fence}${pad}${text}${pad}${fence}`;
  }
}

window.MarkdownReport = MarkdownReport;
