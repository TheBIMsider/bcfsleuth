// BCFSleuth Analytics Charts - what each dashboard chart shows and how it is drawn

/** Options every dashboard chart starts from */
const CHART_BASE_OPTIONS = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: {
      position: 'bottom',
      labels: {
        padding: 15,
        usePointStyle: true,
        font: {
          size: 12,
        },
      },
    },
    tooltip: {
      backgroundColor: 'rgba(0, 0, 0, 0.8)',
      titleColor: '#ffffff',
      bodyColor: '#ffffff',
      borderColor: '#e5e7eb',
      borderWidth: 1,
      cornerRadius: 6,
      displayColors: true,
      padding: 12,
    },
  },
  animation: {
    duration: 1000,
    easing: 'easeInOutQuart',
  },
};

/** Type key -> wording in the dropdown and in the lightbox and exports */
const CHART_TYPES = {
  doughnut: { option: 'Doughnut', name: 'Doughnut Chart' },
  pie: { option: 'Pie', name: 'Pie Chart' },
  polarArea: { option: 'Polar area', name: 'Polar Area Chart' },
  radar: { option: 'Radar', name: 'Radar Chart' },
  bar: { option: 'Bar', name: 'Bar Chart' },
  horizontalBar: { option: 'Horizontal bar', name: 'Horizontal Bar Chart' },
  area: { option: 'Area', name: 'Area Chart' },
  line: { option: 'Line', name: 'Line Chart' },
  stackedBar: { option: 'Stacked bar', name: 'Stacked Bar Chart' },
  stackedHorizontalBar: {
    option: 'Stacked horizontal bar',
    name: 'Stacked Horizontal Bar Chart',
  },
  barLine: { option: 'Bar and line', name: 'Bar and Line Chart' },
};

const CIRCULAR_TYPES = ['doughnut', 'pie', 'polarArea'];

/** The most slices or radar points a chart shows, "Other" included */
const MAX_POINTS = 10;

/** Statuses that count as closed, in lower case; every other status is open */
const CLOSED_STATUSES = ['closed', 'resolved', 'done'];

/** The most people the workload chart shows, "Not assigned" aside */
const MAX_ASSIGNEES = 10;

/** Label for topics without a value in the field a chart counts */
const NOT_SET = 'Not set';

/**
 * The dashboard charts, in the order they appear. Each card is built from its
 * title, subtitle and wide flag. Each getData returns
 * {labels, values, colors}, with borders, fullLabels or seriesName where the
 * chart needs them, and null when there is nothing to draw. A chart with
 * several series returns series: [{name, values, colors}] in place of values
 * and colors; only the bar types draw those.
 */
const CHART_DEFINITIONS = {
  status: {
    title: 'Status Distribution',
    subtitle: 'Breakdown of topic statuses',
    tableHeadings: ['Status', 'Topics'],
    defaultType: 'doughnut',
    types: ['doughnut', 'pie', 'polarArea', 'radar', 'bar', 'horizontalBar'],
    getData: (topics) => AnalyticsCharts.getStatusData(topics),
  },
  priority: {
    title: 'Priority Distribution',
    subtitle: 'Priority levels of topics',
    tableHeadings: ['Priority', 'Topics'],
    defaultType: 'bar',
    types: ['bar', 'horizontalBar', 'doughnut', 'pie', 'polarArea', 'radar'],
    getData: (topics) => AnalyticsCharts.getPriorityData(topics),
  },
  timeline: {
    title: 'Topic Creation Timeline',
    subtitle: 'Topics created over time',
    wide: true,
    tableHeadings: ['Month', 'Topics created'],
    defaultType: 'area',
    types: ['area', 'line', 'bar'],
    emptyMessage: 'No date information available for timeline',
    getData: (topics) => AnalyticsCharts.getTimelineData(topics),
  },
  author: {
    title: 'Author Activity',
    subtitle: 'Topics created by author',
    tableHeadings: ['Author', 'Topics created'],
    defaultType: 'horizontalBar',
    types: ['horizontalBar', 'bar', 'doughnut', 'pie', 'radar'],
    maxBars: 10,
    emptyMessage: 'No author information available',
    getData: (topics) => AnalyticsCharts.getAuthorData(topics),
  },
  comments: {
    title: 'Comments Analysis',
    subtitle: 'Comment activity patterns',
    tableHeadings: ['Comments per topic', 'Topics'],
    defaultType: 'pie',
    types: ['pie', 'doughnut', 'polarArea', 'radar', 'bar', 'horizontalBar'],
    tooltipUnit: ' topics',
    getData: (topics) => AnalyticsCharts.getCommentData(topics),
  },
  assignee: {
    title: 'Assigned To Workload',
    subtitle: 'Open and closed topics, 10 busiest assignees',
    tableHeadings: ['Assigned To', 'Topics'],
    defaultType: 'stackedHorizontalBar',
    types: ['stackedHorizontalBar', 'stackedBar'],
    getData: (topics) => AnalyticsCharts.getAssigneeData(topics),
  },
  dueHealth: {
    title: 'Due Date Health',
    subtitle: 'Open topics by due date, and closed topics',
    tableHeadings: ['Due date', 'Topics'],
    defaultType: 'doughnut',
    types: ['doughnut', 'pie', 'bar', 'horizontalBar'],
    emptyMessage: 'No due dates in these files',
    getData: (topics) => AnalyticsCharts.getDueHealthData(topics),
  },
  type: {
    title: 'Topic Types',
    subtitle: 'Breakdown of topic types',
    tableHeadings: ['Type', 'Topics'],
    defaultType: 'doughnut',
    types: ['doughnut', 'pie', 'polarArea', 'radar', 'bar', 'horizontalBar'],
    emptyMessage: 'No topic types in these files',
    // The file's own value: the topic's type field is filled in with "Issue"
    getData: (topics) =>
      AnalyticsCharts.getCategoryData(
        topics.map((topic) => topic._originalTopic?.topicType)
      ),
  },
  stage: {
    title: 'Topic Stages',
    subtitle: 'Breakdown of topic stages',
    tableHeadings: ['Stage', 'Topics'],
    defaultType: 'bar',
    types: ['bar', 'horizontalBar', 'doughnut', 'pie', 'polarArea', 'radar'],
    emptyMessage: 'No stages in these files',
    getData: (topics) =>
      AnalyticsCharts.getCategoryData(topics.map((topic) => topic.stage)),
  },
  labels: {
    title: 'Labels',
    subtitle: 'A topic with several labels counts under each',
    tableHeadings: ['Label', 'Topics'],
    defaultType: 'horizontalBar',
    // No pie or doughnut: the counts add up to more than the topics
    types: ['horizontalBar', 'bar', 'radar'],
    maxBars: 10,
    emptyMessage: 'No labels in these files',
    getData: (topics) => AnalyticsCharts.getLabelData(topics),
  },
  runningTotal: {
    title: 'New and Total Topics',
    subtitle: 'Topics created each month, and the running total',
    tableHeadings: ['Month', 'Topics'],
    defaultType: 'barLine',
    types: ['barLine'],
    emptyMessage: 'No creation dates in these files',
    getData: (topics) => AnalyticsCharts.getRunningTotalData(topics),
  },
};

/**
 * Builds the Chart.js configuration of each dashboard chart.
 *
 * Usage:
 *   const config = AnalyticsCharts.buildConfig('status', topics);
 *   if (config) new Chart(ctx, config);
 */
class AnalyticsCharts {
  /** @returns {string[]} Chart keys in dashboard order */
  static getKeys() {
    return Object.keys(CHART_DEFINITIONS);
  }

  /**
   * @param {string} key - Chart key
   * @returns {Object|undefined} Card text, table headings, types and data source
   */
  static getDefinition(key) {
    return CHART_DEFINITIONS[key];
  }

  /**
   * @param {string} type - Type key
   * @returns {string} Name of the type, for the lightbox and exports
   */
  static getTypeName(type) {
    return CHART_TYPES[type]?.name || 'Chart';
  }

  /**
   * @param {string} type - Type key
   * @returns {string} Wording of the type in the dropdown
   */
  static getTypeOption(type) {
    return CHART_TYPES[type]?.option || type;
  }

  /**
   * @param {string} key - Chart key
   * @param {Object[]} topics - Dashboard topics that passed the filters
   * @param {string} [type] - One of the chart's types; its default if omitted
   * @returns {Object|null} Chart.js configuration, or null with nothing to draw
   */
  static buildConfig(key, topics, type = CHART_DEFINITIONS[key].defaultType) {
    const definition = CHART_DEFINITIONS[key];
    const allData = definition.getData(topics);
    if (!allData) return null;
    const data = this.limitValues(allData, type, definition);

    if (CIRCULAR_TYPES.includes(type)) {
      return this.buildCircularConfig(type, definition, data, topics.length);
    }
    if (type === 'radar') return this.buildRadarConfig(data);
    if (type === 'barLine') return this.buildBarLineConfig(data);
    if (type === 'stackedBar' || type === 'stackedHorizontalBar') {
      return this.buildBarConfig(data, type === 'stackedHorizontalBar', true);
    }
    if (type === 'area' || type === 'line') {
      return this.buildLineConfig(data, type === 'area');
    }
    return this.buildBarConfig(data, type === 'horizontalBar');
  }

  /**
   * Trims the data to what the type can show legibly
   * @param {Object} data - From a definition's getData
   * @param {string} type - Type key
   * @param {Object} definition - The chart's definition
   * @returns {Object} Circular and radar charts group the smaller values as
   *   "Other"; bar charts keep the first maxBars values, where set
   */
  static limitValues(data, type, definition) {
    if (CIRCULAR_TYPES.includes(type) || type === 'radar') {
      return data.values.length > MAX_POINTS
        ? this.groupSmallValues(data)
        : data;
    }
    if (!definition.maxBars) return data;
    const first = [...data.labels.keys()].slice(0, definition.maxBars);
    return this.pickValues(data, first);
  }

  /**
   * @param {Object} data - With more than MAX_POINTS values
   * @returns {Object} The largest values in their usual order, then "Other"
   */
  static groupSmallValues(data) {
    const { values } = data;
    const kept = [...values.keys()]
      .sort((a, b) => values[b] - values[a])
      .slice(0, MAX_POINTS - 1)
      .sort((a, b) => a - b);
    const picked = this.pickValues(data, kept);
    const colors = this.getPointColors(data);
    const total = (list) => list.reduce((sum, value) => sum + value, 0);

    picked.labels.push('Other');
    picked.fullLabels?.push('Other');
    picked.values.push(total(values) - total(picked.values));
    picked.colors = [
      ...kept.map((index) => colors[index]),
      ColorManager.OTHER_COLOR,
    ];
    return picked;
  }

  /** @returns {Object} A copy of the data with only the values at the indexes */
  static pickValues(data, indexes) {
    const pick = (list) => indexes.map((index) => list[index]);
    const picked = { ...data, labels: pick(data.labels) };
    if (data.values) picked.values = pick(data.values);
    if (data.series) {
      picked.series = data.series.map((series) => ({
        ...series,
        values: pick(series.values),
        // One color per value, or one for the whole series
        colors: Array.isArray(series.colors)
          ? pick(series.colors)
          : series.colors,
      }));
    }
    if (data.fullLabels) picked.fullLabels = pick(data.fullLabels);
    return picked;
  }

  /**
   * @param {Object} data - From a definition's getData
   * @returns {string[]} One color per value; a distinct palette for a single series
   */
  static getPointColors(data) {
    return Array.isArray(data.colors)
      ? data.colors
      : ColorManager.generateChartPalette(data.values.length);
  }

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
      borders: colors.map((color) => this.darkenColor(color)),
      seriesName: 'Topics',
    };
  }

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
   * Counts of one field's values, most used first, then the topics without a
   * value as "Not set" in gray
   * @param {Array<string|undefined>} values - The field's value for each topic
   * @returns {Object|null} Null when no topic has a value
   */
  static getCategoryData(values) {
    const counts = new Map();
    let missing = 0;
    values.forEach((value) => {
      const name = String(value ?? '').trim();
      if (name) counts.set(name, (counts.get(name) || 0) + 1);
      else missing++;
    });
    if (counts.size === 0) return null;

    const ranked = [...counts].sort(([, a], [, b]) => b - a);
    const colors = ColorManager.generateChartPalette(ranked.length);
    if (missing) {
      ranked.push([NOT_SET, missing]);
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
    const counts = new Map();
    topics.forEach(({ labels }) => {
      const names = new Set(labels.map((label) => label.trim()).filter(Boolean));
      names.forEach((name) => counts.set(name, (counts.get(name) || 0) + 1));
    });
    if (counts.size === 0) return null;

    const ranked = [...counts].sort(([, a], [, b]) => b - a);
    return {
      labels: ranked.map(([name]) => this.shortenName(name)),
      fullLabels: ranked.map(([name]) => name),
      values: ranked.map(([, count]) => count),
      colors: ColorManager.SERIES_COLORS.labels.fill,
      borders: ColorManager.SERIES_COLORS.labels.border,
      seriesName: 'Topics',
    };
  }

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

  static buildCircularConfig(type, definition, data, total) {
    const unit = definition.tooltipUnit || '';
    const chartData = {
      labels: data.labels,
      datasets: [
        {
          data: data.values,
          backgroundColor: this.getPointColors(data),
          borderWidth: 2,
          borderColor: '#ffffff',
        },
      ],
    };
    if (data.fullLabels) chartData.fullLabels = data.fullLabels;

    const config = {
      type,
      // Polar slices differ in length, so their counts stay in the legend
      plugins: type === 'polarArea' ? [] : [this.sliceCountPlugin()],
      data: chartData,
      options: {
        ...CHART_BASE_OPTIONS,
        plugins: {
          ...CHART_BASE_OPTIONS.plugins,
          legend: this.buildCountLegend(),
          tooltip: {
            ...CHART_BASE_OPTIONS.plugins.tooltip,
            callbacks: {
              label: (context) => {
                const percentage = ((context.raw / total) * 100).toFixed(1);
                const label =
                  data.fullLabels?.[context.dataIndex] ?? context.label;
                return `${label}: ${context.raw}${unit} (${percentage}%)`;
              },
            },
          },
        },
      },
    };
    if (type === 'polarArea') {
      const scales = this.buildRadialScales();
      // The slices would cover the ring numbers; the legend has the counts
      scales.r.ticks.display = false;
      config.options.scales = scales;
    }
    return config;
  }

  static buildRadialScales() {
    return {
      r: {
        beginAtZero: true,
        // No box behind the numbers, so they read in either theme
        ticks: { precision: 0, showLabelBackdrop: false },
      },
    };
  }

  static buildRadarConfig(data) {
    const points = this.getPointColors(data);
    const chartData = {
      labels: data.labels,
      datasets: [
        {
          label: data.seriesName || 'Topics',
          data: data.values,
          backgroundColor: ColorManager.SERIES_COLORS.timeline.fill,
          borderColor: ColorManager.SERIES_COLORS.timeline.line,
          borderWidth: 2,
          pointBackgroundColor: points,
          pointBorderColor: points,
          pointRadius: 4,
        },
      ],
    };
    const plugins = {
      ...CHART_BASE_OPTIONS.plugins,
      legend: { display: false },
    };

    if (data.fullLabels) {
      chartData.fullLabels = data.fullLabels;
      plugins.tooltip = this.buildFullNameTooltip(data);
    }

    return {
      type: 'radar',
      data: chartData,
      options: {
        ...CHART_BASE_OPTIONS,
        scales: this.buildRadialScales(),
        plugins,
      },
    };
  }

  /** A tooltip titled with the whole name, where the axis shortens it */
  static buildFullNameTooltip(data) {
    return {
      ...CHART_BASE_OPTIONS.plugins.tooltip,
      callbacks: {
        title: (context) => data.fullLabels[context[0].dataIndex],
      },
    };
  }

  static buildBarConfig(data, horizontal, stacked = false) {
    const chartData = {
      labels: data.labels,
      datasets: this.buildBarDatasets(data),
    };
    const plugins = { ...CHART_BASE_OPTIONS.plugins };
    // Several series need the legend to tell them apart
    if (!data.series) plugins.legend = { display: false };

    if (data.fullLabels) {
      chartData.fullLabels = data.fullLabels;
      plugins.tooltip = this.buildFullNameTooltip(data);
    }

    const countAxis = { beginAtZero: true, ticks: { stepSize: 1 } };
    const scales = horizontal ? { x: countAxis } : { y: countAxis };
    if (stacked) {
      countAxis.stacked = true;
      scales[horizontal ? 'y' : 'x'] = { stacked: true };
    }
    const options = { ...CHART_BASE_OPTIONS, scales, plugins };
    if (horizontal) options.indexAxis = 'y';

    return { type: 'bar', data: chartData, options };
  }

  /**
   * @param {Object} data - From a definition's getData
   * @returns {Object[]} One Chart.js dataset per series
   */
  static buildBarDatasets(data) {
    const series = data.series ?? [
      {
        name: data.seriesName,
        values: data.values,
        colors: data.barColors ?? data.colors,
        borders: data.borders,
      },
    ];
    const darken = (colors) =>
      Array.isArray(colors)
        ? colors.map((color) => this.darkenColor(color))
        : this.darkenColor(colors);

    return series.map(({ name, values, colors, borders }) => ({
      label: name,
      data: values,
      backgroundColor: colors,
      borderWidth: 1,
      borderColor: borders ?? darken(colors),
    }));
  }

  /**
   * The first series as bars on the left axis, the second as a line on the
   * right, since a total would flatten the monthly bars on one scale
   * @param {Object} data - With two series
   * @returns {Object} Chart.js configuration
   */
  static buildBarLineConfig(data) {
    const [bars, line] = data.series;
    const axis = (title) => ({
      beginAtZero: true,
      ticks: { precision: 0 },
      title: { display: true, text: title },
    });

    return {
      type: 'bar',
      data: {
        labels: data.labels,
        datasets: [
          {
            label: bars.name,
            data: bars.values,
            backgroundColor: bars.colors,
            borderColor: this.darkenColor(bars.colors),
            borderWidth: 1,
            pointStyle: 'rect',
            yAxisID: 'y',
            // The higher order is drawn first, so the line stays on top
            order: 2,
          },
          {
            type: 'line',
            label: line.name,
            data: line.values,
            borderColor: line.colors,
            backgroundColor: line.colors,
            pointRadius: 4,
            yAxisID: 'y1',
            order: 1,
          },
        ],
      },
      options: {
        ...CHART_BASE_OPTIONS,
        scales: {
          x: { grid: { display: false } },
          y: axis(bars.name),
          y1: {
            ...axis(line.name),
            position: 'right',
            // One set of gridlines, from the left axis
            grid: { drawOnChartArea: false },
          },
        },
      },
    };
  }

  static buildLineConfig(data, filled) {
    return {
      type: 'line',
      data: {
        labels: data.labels,
        datasets: [
          {
            label: data.seriesName,
            data: data.values,
            borderColor: data.borders,
            backgroundColor: data.colors,
            fill: filled,
            tension: 0.3,
            pointBackgroundColor: data.borders,
            pointBorderColor: '#ffffff',
            pointBorderWidth: 2,
            pointRadius: 4,
          },
        ],
      },
      options: {
        ...CHART_BASE_OPTIONS,
        scales: {
          y: { beginAtZero: true, ticks: { stepSize: 1 } },
          x: { grid: { display: false } },
        },
      },
    };
  }

  /**
   * Legend for the pie charts, with each entry's count so it can be matched to
   * its slice without relying on color
   * @returns {Object} Chart.js legend options
   */
  static buildCountLegend() {
    const { legend } = CHART_BASE_OPTIONS.plugins;
    return {
      ...legend,
      labels: {
        ...legend.labels,
        generateLabels: (chart) =>
          Chart.overrides[chart.config.type].plugins.legend.labels
            .generateLabels(chart)
            .map((item) => ({
              ...item,
              text: `${item.text} (${chart.data.datasets[0].data[item.index]})`,
            })),
      },
    };
  }

  /**
   * Chart.js plugin that writes each slice's count on the slice. Slices too
   * thin to hold a number are left to the legend and tooltip.
   * @returns {Object} Chart.js plugin
   */
  static sliceCountPlugin() {
    return {
      id: 'sliceCount',
      afterDatasetsDraw: (chart) => {
        const { ctx } = chart;
        const { data, backgroundColor } = chart.data.datasets[0];

        ctx.save();
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        chart.getDatasetMeta(0).data.forEach((arc, index) => {
          if (!chart.getDataVisibility(index) || arc.circumference < 0.25) {
            return;
          }
          const { x, y } = arc.tooltipPosition();
          ctx.fillStyle = ColorManager.isLightColor(backgroundColor[index])
            ? '#111827'
            : '#ffffff';
          ctx.fillText(data[index], x, y);
        });
        ctx.restore();
      },
    };
  }

  /**
   * @param {string} color - Three- or six-digit hex color
   * @returns {string} The color 25% darker, for borders
   */
  static darkenColor(color) {
    const hex = color.replace('#', '');
    const pairs =
      hex.length === 3
        ? [...hex].map((digit) => digit + digit)
        : [hex.slice(0, 2), hex.slice(2, 4), hex.slice(4, 6)];
    const darkened = pairs.map((pair) =>
      Math.max(0, Math.floor(parseInt(pair, 16) * 0.75))
        .toString(16)
        .padStart(2, '0')
    );
    return `#${darkened.join('')}`;
  }
}

/**
 * Remembers each chart's type and which charts are hidden. Only chart keys and
 * type names are stored, never anything from a BCF file. Without storage, the
 * choices last until the page is closed.
 *
 * Usage:
 *   const { types, hidden } = ChartSettings.load();
 *   ChartSettings.save(types, hidden);
 */
class ChartSettings {
  static STORAGE_KEY = 'bcfsleuth_analytics';
  static VERSION = 1;

  /**
   * @returns {{types: Object<string, string>, hidden: Set<string>}} The saved
   *   choices, without anything the dashboard does not offer
   */
  static load() {
    const stored = this.read();
    const keys = AnalyticsCharts.getKeys();
    const hidden = Array.isArray(stored.hidden) ? stored.hidden : [];
    const types = keys
      .map((key) => [key, stored.types?.[key]])
      .filter(([key, type]) =>
        AnalyticsCharts.getDefinition(key).types.includes(type)
      );

    return {
      types: Object.fromEntries(types),
      hidden: new Set(keys.filter((key) => hidden.includes(key))),
    };
  }

  /** @returns {Object} The stored value, or an empty object if unusable */
  static read() {
    try {
      const stored = JSON.parse(localStorage.getItem(this.STORAGE_KEY));
      return stored?.version === this.VERSION ? stored : {};
    } catch (error) {
      window.bcfApp?.debugLog('Chart settings not read:', error.message);
      return {};
    }
  }

  /**
   * @param {Object<string, string>} types - Chosen type by chart key
   * @param {Set<string>} hidden - Keys of the hidden charts
   */
  static save(types, hidden) {
    const value = { version: this.VERSION, types, hidden: [...hidden] };
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(value));
    } catch (error) {
      window.bcfApp?.debugLog('Chart settings not saved:', error.message);
    }
  }
}

window.AnalyticsCharts = AnalyticsCharts;
window.ChartSettings = ChartSettings;
