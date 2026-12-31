// BCFSleuth Markdown Report - Version 2.3.0

/**
 * Builds a text-only Markdown report from plain topic data. All text from BCF
 * files is untrusted, so it is escaped for both Markdown and HTML: a viewer
 * shows it as written instead of running or reformatting it.
 *
 * Usage:
 *   const text = MarkdownReport.build({
 *     header: [{ label: 'Project', value: 'Tower' }],
 *     filters: [{ label: 'Status', value: 'Open' }],
 *     topics: [{ title, fields, description, comments, imageNames }],
 *   });
 */
class MarkdownReport {
  /**
   * The whole report
   * @param {Object} report
   * @param {Array<{label: string, value: string}>} report.header - Summary lines
   * @param {Array<{label: string, value: string}>} report.filters - Active filters
   * @param {Array<Object>} report.topics - In print order; see buildTopic
   * @returns {string} - Markdown text
   */
  static build({ header, filters, topics }) {
    const active = filters.length
      ? ['**Active filters**', this.buildList(filters)]
      : ['**Active filters:** none'];

    return [
      '# BCF Report',
      '> Images are not included in this file. To get them, use ' +
        '"Download as ZIP" with the same filters and sort order. The image ' +
        'names listed below match a ZIP downloaded on the same day.',
      this.buildList(header),
      ...active,
      ...topics.map((topic, index) => this.buildTopic(topic, index + 1)),
    ]
      .join('\n\n')
      .concat('\n');
  }

  /**
   * One topic: fields, description, comments, then its image file names
   * @param {Object} topic
   * @param {string} topic.title
   * @param {Array<{label: string, value: string}>} topic.fields
   * @param {string} [topic.description]
   * @param {Array<{author: string, date: string, text: string}>} topic.comments -
   *   Oldest first
   * @param {string[]} topic.imageNames
   * @param {number} number - Position in the report
   * @returns {string}
   */
  static buildTopic(topic, number) {
    const parts = [
      `## ${number}. ${this.escapeInline(topic.title)}`,
      this.buildList(topic.fields),
    ];

    if (topic.description) {
      parts.push('### Description', this.quote(topic.description));
    }
    if (topic.comments.length) {
      parts.push('### Comments');
      topic.comments.forEach(({ author, date, text }) => {
        parts.push(
          `**${this.escapeInline(author)}** (${this.escapeInline(date)})`,
          this.quote(text)
        );
      });
    }
    parts.push(
      '### Images',
      topic.imageNames.map((name) => `- ${this.codeSpan(name)}`).join('\n')
    );

    return parts.join('\n\n');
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
