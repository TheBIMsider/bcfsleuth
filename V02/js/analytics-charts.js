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
  groupedBar: { option: 'Grouped bar', name: 'Grouped Bar Chart' },
};

const CIRCULAR_TYPES = ['doughnut', 'pie', 'polarArea'];

/** The most slices or radar points a chart shows, "Other" included */
const MAX_POINTS = 10;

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
    getData: (topics) => AnalyticsData.getStatusData(topics),
  },
  priority: {
    title: 'Priority Distribution',
    subtitle: 'Priority levels of topics',
    tableHeadings: ['Priority', 'Topics'],
    defaultType: 'bar',
    types: ['bar', 'horizontalBar', 'doughnut', 'pie', 'polarArea', 'radar'],
    getData: (topics) => AnalyticsData.getPriorityData(topics),
  },
  timeline: {
    title: 'Topic Creation Timeline',
    subtitle: 'Topics created over time',
    wide: true,
    tableHeadings: ['Month', 'Topics created'],
    defaultType: 'area',
    types: ['area', 'line', 'bar'],
    emptyMessage: 'No date information available for timeline',
    getData: (topics) => AnalyticsData.getTimelineData(topics),
  },
  author: {
    title: 'Author Activity',
    subtitle: 'Topics created by author',
    tableHeadings: ['Author', 'Topics created'],
    defaultType: 'horizontalBar',
    types: ['horizontalBar', 'bar', 'doughnut', 'pie', 'radar'],
    maxBars: 10,
    emptyMessage: 'No author information available',
    getData: (topics) => AnalyticsData.getAuthorData(topics),
  },
  comments: {
    title: 'Comments Analysis',
    subtitle: 'Comment activity patterns',
    tableHeadings: ['Comments per topic', 'Topics'],
    defaultType: 'pie',
    types: ['pie', 'doughnut', 'polarArea', 'radar', 'bar', 'horizontalBar'],
    tooltipUnit: ' topics',
    getData: (topics) => AnalyticsData.getCommentData(topics),
  },
  assignee: {
    title: 'Assigned To Workload',
    subtitle: 'Open and closed topics, 10 busiest assignees',
    tableHeadings: ['Assigned To', 'Topics'],
    defaultType: 'stackedHorizontalBar',
    types: ['stackedHorizontalBar', 'stackedBar'],
    getData: (topics, options) =>
      AnalyticsData.getAssigneeData(topics, options),
  },
  dueHealth: {
    title: 'Due Date Health',
    subtitle: 'Open topics by due date, and closed topics',
    tableHeadings: ['Due date', 'Topics'],
    defaultType: 'doughnut',
    types: ['doughnut', 'pie', 'bar', 'horizontalBar'],
    emptyMessage: 'No due dates in these files',
    getData: (topics) => AnalyticsData.getDueHealthData(topics),
  },
  type: {
    title: 'Topic Types',
    subtitle: 'Breakdown of topic types',
    tableHeadings: ['Type', 'Topics'],
    defaultType: 'doughnut',
    types: ['doughnut', 'pie', 'polarArea', 'radar', 'bar', 'horizontalBar'],
    emptyMessage: 'No topic types in these files',
    // Not the type field, which is filled in with "Issue"
    getData: (topics) =>
      AnalyticsData.getCategoryData(topics.map((topic) => topic.fileType)),
  },
  stage: {
    title: 'Topic Stages',
    subtitle: 'Breakdown of topic stages',
    tableHeadings: ['Stage', 'Topics'],
    defaultType: 'bar',
    types: ['bar', 'horizontalBar', 'doughnut', 'pie', 'polarArea', 'radar'],
    emptyMessage: 'No stages in these files',
    getData: (topics) =>
      AnalyticsData.getCategoryData(topics.map((topic) => topic.stage)),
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
    getData: (topics) => AnalyticsData.getLabelData(topics),
  },
  runningTotal: {
    title: 'New and Total Topics',
    subtitle: 'Topics created each month, and the running total',
    tableHeadings: ['Month', 'Topics'],
    defaultType: 'barLine',
    types: ['barLine'],
    emptyMessage: 'No creation dates in these files',
    getData: (topics) => AnalyticsData.getRunningTotalData(topics),
  },
};

/** A topic's text as a field value; none when it is blank */
const textValue = (value) => {
  const name = String(value ?? '').trim();
  return name ? [name] : [];
};

/** Colors for values with no colors of their own */
const paletteColors = (names) => {
  const colors = ColorManager.generateChartPalette(names.length);
  return Object.fromEntries(names.map((name, index) => [name, colors[index]]));
};

/** A field read straight from the topics */
const textField = (name, property, emptyMessage) => ({
  name,
  emptyMessage,
  values: (topic) => textValue(topic[property]),
  colors: paletteColors,
});

/**
 * The fields an added chart can count, in the order the form lists them. The
 * names are fixed text, since they make up card titles. values gives a topic's
 * values, none when it has none; order, where set, replaces most used first.
 */
const CHART_FIELDS = {
  status: {
    ...textField('Status', 'status'),
    colors: (names) => ColorManager.getStatusColors(names),
  },
  priority: {
    ...textField('Priority', 'priority', 'No priorities in these files'),
    order: () => PriorityUtils.ORDER,
    colors: (names) => ColorManager.getPriorityColors(names),
  },
  type: textField('Type', 'fileType', 'No topic types in these files'),
  stage: textField('Stage', 'stage', 'No stages in these files'),
  labels: {
    name: 'Labels',
    emptyMessage: 'No labels in these files',
    // A topic counts under each of its labels, and under none without any
    multiple: true,
    values: (topic) => [
      ...new Set(topic.labels.flatMap((label) => textValue(label))),
    ],
    colors: paletteColors,
  },
  assignee: textField(
    'Assigned To',
    'assignedTo',
    'Nobody is assigned in these files'
  ),
  author: textField('Author', 'author'),
  project: textField('Project', 'projectName'),
  dueHealth: {
    name: 'Due date health',
    title: 'Due Date Health',
    emptyMessage: 'No due dates in these files',
    hasData: (topic) => Boolean(topic.dueDay),
    values: (topic) => [AnalyticsData.getDueSlice(topic)],
    order: () => ['Overdue', 'Due soon', 'Due later', 'No due date', 'Closed'],
    colors: () => {
      const { overdue, soon, later, none, closed } = ColorManager.DUE_COLORS;
      return {
        Overdue: overdue,
        'Due soon': soon,
        'Due later': later,
        'No due date': none,
        Closed: closed,
      };
    },
  },
  comments: {
    name: 'Comments per topic',
    title: 'Comments per Topic',
    values: (topic) => [AnalyticsData.getCommentRange(topic.commentsCount)],
    order: () => AnalyticsData.COMMENT_RANGES,
    colors: (names) => {
      const ranges = AnalyticsData.COMMENT_RANGES;
      const shades = ColorManager.getSequentialColors(ranges.length);
      return Object.fromEntries(
        names.map((name) => [name, shades[ranges.indexOf(name)]])
      );
    },
  },
};

/** Types an added chart offers, default first */
const ADDED_CHART_TYPES = ['stackedBar', 'stackedHorizontalBar', 'groupedBar'];

const MAX_ADDED_CHARTS = 10;

/**
 * Builds the Chart.js configuration of each dashboard chart.
 *
 * Usage:
 *   const config = AnalyticsCharts.buildConfig('status', topics);
 *   if (config) new Chart(ctx, config);
 */
class AnalyticsCharts {
  static MAX_ADDED = MAX_ADDED_CHARTS;

  /** Definitions of the added charts by key, in the order added */
  static added = new Map();

  /** Chart keys in dashboard order; starts as the default order */
  static order = Object.keys(CHART_DEFINITIONS);

  /** Chosen width, 'full' or 'half', of the charts not at their default */
  static widths = new Map();

  /** @returns {string[]} Chart keys in dashboard order */
  static getKeys() {
    return [...this.order];
  }

  /**
   * Put the charts in a saved order. Unknown and repeated keys are dropped, and
   * charts missing from the saved list follow in their current order.
   * @param {*} saved - The stored list of chart keys
   */
  static applyOrder(saved) {
    const current = this.getKeys();
    const listed = Array.isArray(saved) ? saved : [];
    const ordered = [...new Set(listed)].filter((key) => current.includes(key));
    const rest = current.filter((key) => !ordered.includes(key));
    this.order = [...ordered, ...rest];
  }

  /**
   * Move a shown chart among the shown ones. Hidden charts keep their places,
   * so one shown again is back where it was.
   * @param {string} key - Chart to move, which is not hidden
   * @param {'earlier'|'later'|'top'} direction - Where to move it
   * @param {Set<string>} hidden - Keys of the hidden charts
   * @returns {number} Its new place among the shown charts, from 0; -1 and no
   *   change for a chart that is not shown
   */
  static move(key, direction, hidden) {
    const shown = this.order.filter((item) => !hidden.has(item));
    const from = shown.indexOf(key);
    if (from < 0) return from;
    const targets = { earlier: from - 1, later: from + 1, top: 0 };
    const to = Math.max(0, Math.min(shown.length - 1, targets[direction]));
    shown.splice(to, 0, ...shown.splice(from, 1));

    let next = 0;
    this.order = this.order.map((item) =>
      hidden.has(item) ? item : shown[next++]
    );
    return to;
  }

  /** @returns {boolean} Whether the chart's card spans the whole row */
  static isWide(key) {
    const chosen = this.widths.get(key);
    return chosen ? chosen === 'full' : Boolean(this.getDefinition(key).wide);
  }

  /**
   * @param {string} key - Chart key
   * @param {boolean} wide - Whether its card spans the whole row
   */
  static setWide(key, wide) {
    if (wide === Boolean(this.getDefinition(key).wide)) this.widths.delete(key);
    else this.widths.set(key, wide ? 'full' : 'half');
  }

  /**
   * Take the saved widths, dropping unknown charts and values
   * @param {*} saved - The stored widths by chart key
   */
  static applyWidths(saved) {
    this.widths.clear();
    this.getKeys().forEach((key) => {
      const width = saved?.[key];
      if (width === 'full' || width === 'half') {
        this.setWide(key, width === 'full');
      }
    });
  }

  /** Put the default charts back in their default order and every width */
  static resetLayout() {
    this.order = [...Object.keys(CHART_DEFINITIONS), ...this.added.keys()];
    this.widths.clear();
  }

  /** @returns {Array<[string, string]>} Key and name of each field to chart */
  static getFields() {
    return Object.entries(CHART_FIELDS).map(([key, { name }]) => [key, name]);
  }

  /**
   * @param {string} field - Field charted
   * @returns {Array<[string, string]>} Key and name of each field it can be
   *   split by: not itself, nor one a topic can have several values of
   */
  static getSplitFields(field) {
    return this.getFields().filter(
      ([key]) => key !== field && !CHART_FIELDS[key].multiple
    );
  }

  /**
   * @param {string} field - Field charted
   * @param {string} split - Field it is split by
   * @returns {string[]} Types an added chart of the two offers, default first;
   *   none for a pair it cannot chart
   */
  static getAddedTypes(field, split) {
    const known =
      Object.hasOwn(CHART_FIELDS, field) &&
      this.getSplitFields(field).some(([key]) => key === split);
    return known ? ADDED_CHART_TYPES : [];
  }

  /** @returns {string} The chart key of an added chart of the two fields */
  static getAddedKey(field, split) {
    return `added-${field}-by-${split}`;
  }

  /**
   * @param {string} field - Field charted
   * @param {string} split - Field it is split by
   * @returns {string|null} The new chart's key; null for a pair it cannot
   *   chart or has added, or a chart past the limit
   */
  static addChart(field, split) {
    const key = this.getAddedKey(field, split);
    const types = this.getAddedTypes(field, split);
    if (!types.length || this.added.has(key)) return null;
    if (this.added.size >= MAX_ADDED_CHARTS) return null;

    const main = CHART_FIELDS[field];
    const by = CHART_FIELDS[split];
    this.added.set(key, {
      added: true,
      field,
      split,
      title: `${main.title ?? main.name} by ${by.title ?? by.name}`,
      subtitle: main.multiple
        ? 'A topic with several labels counts under each'
        : 'Added chart',
      tableHeadings: [main.name, 'Topics'],
      defaultType: types[0],
      types,
      // Names whichever of the two fields has nothing in it
      emptyMessage: (topics) =>
        [main, by].find((part) => !AnalyticsData.hasFieldData(topics, part))
          ?.emptyMessage,
      getData: (topics, options) =>
        AnalyticsData.getSplitData(topics, main, by, options),
    });
    this.order.push(key);
    return key;
  }

  /** @param {string} key - Key of an added chart */
  static removeChart(key) {
    this.added.delete(key);
    this.order = this.order.filter((item) => item !== key);
    this.widths.delete(key);
  }

  /**
   * @param {string} key - Chart key
   * @returns {Object|undefined} Card text, table headings, types and data source
   */
  static getDefinition(key) {
    return CHART_DEFINITIONS[key] ?? this.added.get(key);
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
  static buildConfig(key, topics, type = this.getDefinition(key).defaultType) {
    const definition = this.getDefinition(key);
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
    const first = [...data.values.keys()].slice(0, definition.maxBars);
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
    const picked = {
      ...data,
      labels: pick(data.labels),
      values: pick(data.values),
    };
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

  /**
   * @param {Object} data - From a definition's getData
   * @param {boolean} horizontal - True for bars running across
   * @param {boolean} [stacked=false] - True to stack several series
   * @returns {Object} Chart.js configuration
   */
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
    const [barSet] = this.buildBarDatasets({ series: [bars] });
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
            ...barSet,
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
 * Remembers each chart's type, place and width, and which charts are hidden or
 * were added.
 * Only chart, field and type keys are stored, never anything from a BCF file.
 * Without storage, the choices last until the page is closed.
 *
 * Usage:
 *   const { types, hidden, added } = ChartSettings.load();
 *   ChartSettings.save(types, hidden);  // added charts come from AnalyticsCharts
 */
class ChartSettings {
  static STORAGE_KEY = 'bcfsleuth_analytics';
  static VERSION = 1;

  /**
   * @returns {{types: Object<string, string>, hidden: Set<string>,
   *   added: Array<{field: string, split: string}>, order: string[],
   *   width: Object}} The saved choices; order and width are checked when
   *   AnalyticsCharts applies them
   */
  static load() {
    const stored = this.read();
    const added = this.readAdded(stored.added);
    const keys = Object.keys(CHART_DEFINITIONS);
    const hidden = Array.isArray(stored.hidden) ? stored.hidden : [];
    const types = keys
      .map((key) => [key, stored.types?.[key]])
      .filter(([key, type]) =>
        AnalyticsCharts.getDefinition(key).types.includes(type)
      );

    added.forEach(({ field, split, type }) => {
      types.push([AnalyticsCharts.getAddedKey(field, split), type]);
    });

    return {
      types: Object.fromEntries(types),
      hidden: new Set(keys.filter((key) => hidden.includes(key))),
      added: added.map(({ field, split }) => ({ field, split })),
      order: Array.isArray(stored.order) ? stored.order : [],
      width: stored.width ?? {},
    };
  }

  /**
   * @param {*} stored - The stored list of added charts
   * @returns {Array<{field: string, split: string, type: string}>} Its usable
   *   entries: known fields and type, each pair once, and no more than the limit
   */
  static readAdded(stored) {
    const entries = new Map();
    (Array.isArray(stored) ? stored : []).forEach((entry) => {
      const { field, split, type } = entry ?? {};
      const types = AnalyticsCharts.getAddedTypes(field, split);
      if (!types.includes(type)) return;

      const key = AnalyticsCharts.getAddedKey(field, split);
      if (!entries.has(key)) entries.set(key, { field, split, type });
    });
    return [...entries.values()].slice(0, AnalyticsCharts.MAX_ADDED);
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
    const added = [...AnalyticsCharts.added].map(([key, definition]) => ({
      field: definition.field,
      split: definition.split,
      type: types[key] ?? definition.defaultType,
    }));
    const builtIn = Object.entries(types).filter(([key]) =>
      Object.hasOwn(CHART_DEFINITIONS, key)
    );
    const value = {
      version: this.VERSION,
      types: Object.fromEntries(builtIn),
      hidden: [...hidden],
      added,
      order: AnalyticsCharts.getKeys(),
      width: Object.fromEntries(AnalyticsCharts.widths),
    };
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(value));
    } catch (error) {
      window.bcfApp?.debugLog('Chart settings not saved:', error.message);
    }
  }
}

window.AnalyticsCharts = AnalyticsCharts;
window.ChartSettings = ChartSettings;
