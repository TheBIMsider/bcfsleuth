// BCFSleuth Analytics Data - counts and groups topics for the dashboard charts

/** Statuses that count as closed, in lower case; every other status is open */
const CLOSED_STATUSES = ['closed', 'resolved', 'done'];

/** The most people the workload chart shows, "Not assigned" aside */
const MAX_ASSIGNEES = 10;

/**
 * Turns dashboard topics into the values a chart draws. Each get...Data returns
 * the shape described at CHART_DEFINITIONS in analytics-charts.js.
 *
 * Usage:
 *   const data = AnalyticsData.getStatusData(topics);
 */
class AnalyticsData {
  /**
   * @param {Object[]} topics - Dashboard topics
   * @returns {Object} Topics per status, in the order first seen
   */
  static getStatusData(topics) {
    const counts = {};
    topics.forEach((topic) => {
      const status = topic.status || 'Unknown';
      counts[status] = (counts[status] || 0) + 1;
    });

    const labels = Object.keys(counts);
    const colorMap = ColorManager.getStatusColors(labels);
    return {
      labels,
      values: Object.values(counts),
      colors: labels.map((label) => colorMap[label]),
    };
  }

  /**
   * The standard priorities always appear, in urgency order, followed by any
   * custom ones alphabetically and then the topics with no priority, if any.
   */
  static getPriorityData(topics) {
    const order = PriorityUtils.ORDER;
    const counts = Object.fromEntries(order.map((priority) => [priority, 0]));

    topics.forEach((topic) => {
      const priority = topic.priority || PriorityUtils.NOT_SET;
      counts[priority] = (counts[priority] || 0) + 1;
    });

    const custom = Object.keys(counts)
      .filter(
        (priority) =>
          !order.includes(priority) && priority !== PriorityUtils.NOT_SET
      )
      .sort();
    const labels = [...order, ...custom];
    if (counts[PriorityUtils.NOT_SET]) labels.push(PriorityUtils.NOT_SET);

    const colorMap = ColorManager.getPriorityColors(labels);
    const colors = labels.map((label) => colorMap[label]);
    return {
      labels,
      values: labels.map((priority) => counts[priority] || 0),
      colors,
      seriesName: 'Topics',
    };
  }

  /**
   * @param {Object[]} topics - Dashboard topics
   * @returns {Object|null} Topics created per month, oldest first; null when no
   *   topic has a creation date
   */
  static getTimelineData(topics) {
    const months = this.groupByMonth(topics);
    if (months.length === 0) return null;

    months.sort((a, b) => new Date(a.date) - new Date(b.date));
    return {
      labels: months.map((month) => month.label),
      values: months.map((month) => month.count),
      colors: ColorManager.SERIES_COLORS.timeline.fill,
      // Bars need the solid color; the fill is too faint for them
      barColors: ColorManager.SERIES_COLORS.timeline.line,
      borders: ColorManager.SERIES_COLORS.timeline.line,
      seriesName: 'Topics Created',
    };
  }

  /**
   * The timeline's months, with the topics created in each and the total up to
   * and including it. The total covers only the topics passed in.
   * @returns {Object|null} Null when no topic has a creation date
   */
  static getRunningTotalData(topics) {
    const months = this.getTimelineData(topics);
    if (!months) return null;

    let total = 0;
    return {
      labels: months.labels,
      series: [
        {
          name: 'New topics',
          values: months.values,
          colors: ColorManager.SERIES_COLORS.timeline.line,
        },
        {
          name: 'Total topics',
          values: months.values.map((count) => (total += count)),
          colors: ColorManager.SERIES_COLORS.total.line,
        },
      ],
    };
  }

  /** Authors from busiest to least, with long names shortened on the axis */
  static getAuthorData(topics) {
    const counts = {};
    topics.forEach((topic) => {
      const author = topic.author || 'Unknown';
      counts[author] = (counts[author] || 0) + 1;
    });

    const ranked = Object.entries(counts).sort(([, a], [, b]) => b - a);
    if (ranked.length === 0) return null;

    return {
      labels: ranked.map(([author]) => this.shortenName(author)),
      fullLabels: ranked.map(([author]) => author),
      values: ranked.map(([, count]) => count),
      colors: ColorManager.SERIES_COLORS.author.fill,
      borders: ColorManager.SERIES_COLORS.author.border,
      seriesName: 'Topics Created',
    };
  }

  /**
   * @param {string} name - A person's name or a label
   * @returns {string} The name, cut to fit on a chart axis
   */
  static shortenName(name) {
    return name.length > 15 ? name.substring(0, 15) + '...' : name;
  }

  /**
   * @param {string} [status] - A topic's status
   * @returns {boolean} True for Closed, Resolved or Done, ignoring case and
   *   outer spaces
   */
  static isClosed(status) {
    return CLOSED_STATUSES.includes(
      String(status ?? '')
        .trim()
        .toLowerCase()
    );
  }

  /**
   * Open and closed topics of the busiest assignees, then of the topics with
   * nobody assigned, if any
   */
  static getAssigneeData(topics) {
    const counts = new Map();
    const unassigned = { name: 'Not assigned', open: 0, closed: 0 };

    topics.forEach(({ assignedTo, status }) => {
      let entry = assignedTo.trim() ? counts.get(assignedTo) : unassigned;
      if (!entry) {
        entry = { name: assignedTo, open: 0, closed: 0 };
        counts.set(assignedTo, entry);
      }
      entry[this.isClosed(status) ? 'closed' : 'open']++;
    });

    const total = (entry) => entry.open + entry.closed;
    const rows = [...counts.values()]
      .sort((a, b) => total(b) - total(a))
      .slice(0, MAX_ASSIGNEES);
    if (total(unassigned)) rows.push(unassigned);
    if (rows.length === 0) return null;

    return {
      labels: rows.map((row) => this.shortenName(row.name)),
      fullLabels: rows.map((row) => row.name),
      series: [
        {
          name: 'Open',
          values: rows.map((row) => row.open),
          colors: ColorManager.STATUS_COLORS.open,
        },
        {
          name: 'Closed',
          values: rows.map((row) => row.closed),
          colors: ColorManager.STATUS_COLORS.closed,
        },
      ],
    };
  }

  /**
   * One slice per topic: a closed topic is only "Closed", and an open one is
   * placed by its due day. Every slice is listed, so the legend explains the
   * chart. Null when no topic has a due date.
   */
  static getDueHealthData(topics) {
    if (!topics.some((topic) => topic.dueDay)) return null;

    const counts = {
      Overdue: 0,
      'Due soon': 0,
      'Due later': 0,
      'No due date': 0,
      Closed: 0,
    };
    topics.forEach((topic) => counts[this.getDueSlice(topic)]++);

    const { overdue, soon, later, none, closed } = ColorManager.DUE_COLORS;
    return {
      labels: Object.keys(counts),
      values: Object.values(counts),
      colors: [overdue, soon, later, none, closed],
      seriesName: 'Topics',
    };
  }

  /**
   * @param {{status: string, dueDay: string}} topic - Due day as YYYY-MM-DD
   * @returns {string} The Due Date Health slice the topic counts in
   */
  static getDueSlice({ status, dueDay }) {
    if (this.isClosed(status)) return 'Closed';
    if (!dueDay) return 'No due date';
    if (DateUtils.isOverdue(dueDay)) return 'Overdue';
    return DateUtils.isDueWithinDays(dueDay, 0, 7) ? 'Due soon' : 'Due later';
  }

  /**
   * @param {string[]} names - One entry per occurrence
   * @returns {Array<[string, number]>} Each name with its count, most used
   *   first; ties keep the order first seen
   */
  static rankCounts(names) {
    const counts = new Map();
    names.forEach((name) => counts.set(name, (counts.get(name) || 0) + 1));
    return [...counts].sort(([, a], [, b]) => b - a);
  }

  /**
   * Counts of one field's values, most used first, then the topics without a
   * value as "Not set" in gray
   * @param {Array<string|undefined>} values - The field's value for each topic
   * @returns {Object|null} Null when no topic has a value
   */
  static getCategoryData(values) {
    const names = values
      .map((value) => String(value ?? '').trim())
      .filter(Boolean);
    if (names.length === 0) return null;

    const ranked = this.rankCounts(names);
    const missing = values.length - names.length;
    const colors = ColorManager.generateChartPalette(ranked.length);
    if (missing) {
      ranked.push([PriorityUtils.NOT_SET, missing]);
      colors.push(ColorManager.NOT_SET_COLOR);
    }

    return {
      labels: ranked.map(([name]) => name),
      values: ranked.map(([, count]) => count),
      colors,
      seriesName: 'Topics',
    };
  }

  /**
   * Topics carrying each label, most used first, with long names shortened on
   * the axis. A topic counts once per label; one without labels is left out.
   * @returns {Object|null} Null when no topic has a label
   */
  static getLabelData(topics) {
    const names = topics.flatMap(({ labels }) => [
      ...new Set(labels.map((label) => label.trim()).filter(Boolean)),
    ]);
    if (names.length === 0) return null;

    const ranked = this.rankCounts(names);
    return {
      labels: ranked.map(([name]) => this.shortenName(name)),
      fullLabels: ranked.map(([name]) => name),
      values: ranked.map(([, count]) => count),
      colors: ColorManager.SERIES_COLORS.labels.fill,
      borders: ColorManager.SERIES_COLORS.labels.border,
      seriesName: 'Topics',
    };
  }

  /**
   * @param {Object[]} topics - Dashboard topics
   * @returns {Object} Topics in each range of comment counts
   */
  static getCommentData(topics) {
    const ranges = {
      'No Comments': 0,
      '1-2 Comments': 0,
      '3-5 Comments': 0,
      '6-10 Comments': 0,
      '10+ Comments': 0,
    };

    topics.forEach(({ commentsCount: count }) => {
      if (count === 0) ranges['No Comments']++;
      else if (count <= 2) ranges['1-2 Comments']++;
      else if (count <= 5) ranges['3-5 Comments']++;
      else if (count <= 10) ranges['6-10 Comments']++;
      else ranges['10+ Comments']++;
    });

    const labels = Object.keys(ranges);
    return {
      labels,
      values: Object.values(ranges),
      // The ranges are ordered, so shade light to dark
      colors: ColorManager.getSequentialColors(labels.length),
    };
  }

  /**
   * @param {Object[]} topics - Topics with a creationDate
   * @returns {Array<{date: string, label: string, count: number}>} One per month
   */
  static groupByMonth(topics) {
    const months = {};

    topics.forEach((topic) => {
      if (!topic.creationDate) return;

      const date = new Date(topic.creationDate);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
        2,
        '0'
      )}`;

      if (!months[key]) {
        const label = date.toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'short',
        });
        months[key] = { date: key, label, count: 0 };
      }
      months[key].count++;
    });

    return Object.values(months);
  }
}

window.AnalyticsData = AnalyticsData;
