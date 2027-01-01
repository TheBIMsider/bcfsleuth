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
    getData: (topics) => AnalyticsData.getAssigneeData(topics),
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
    // The file's own value: the topic's type field is filled in with "Issue"
    getData: (topics) =>
      AnalyticsData.getCategoryData(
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
