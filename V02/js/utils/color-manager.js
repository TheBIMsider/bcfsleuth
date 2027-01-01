/**
 * BCFSleuth Color Manager
 * Unified color generation and management for charts, status indicators, and visualizations
 *
 * This module provides:
 * - Consistent color palettes across all components
 * - Smart color generation for any number of categories
 * - Status-specific color schemes (Open, Closed, In Progress, etc.)
 * - Priority-based color schemes (Low, Normal, High, Critical)
 * - Accessible color combinations with good contrast
 *
 * Usage:
 *   const statusColors = ColorManager.getStatusColors(['Open', 'Closed', 'In Progress']);
 *   const chartColors = ColorManager.getDistinctColors(dataArray);
 */

class ColorManager {
  /**
   * Base color palette - professional, accessible colors
   * Designed for good contrast and visual distinction
   */
  static BASE_PALETTE = [
    '#2563eb', // Blue
    '#dc2626', // Red
    '#16a34a', // Green
    '#ca8a04', // Amber
    '#9333ea', // Purple
    '#c2410c', // Orange
    '#0891b2', // Cyan
    '#be123c', // Rose
    '#65a30d', // Lime
    '#7c2d12', // Brown
    '#1f2937', // Gray
    '#831843', // Pink
    '#374151', // Slate
    '#0f766e', // Teal
    '#a21caf', // Fuchsia
    '#166534', // Emerald
    '#92400e', // Yellow
    '#1e40af', // Indigo
    '#b91c1c', // Red-600
    '#059669', // Green-600
    '#d97706', // Amber-600
    '#7c3aed', // Violet
    '#dc2626', // Red-600
    '#ea580c', // Orange-600
    '#0284c7', // Sky
  ];

  /**
   * Status-specific color mappings
   * Maps common BCF status values to appropriate colors
   */
  static STATUS_COLORS = {
    open: '#dc2626', // Red - needs attention
    closed: '#16a34a', // Green - completed
    'in progress': '#2563eb', // Blue - active work
    'under review': '#ca8a04', // Amber - pending
    resolved: '#16a34a', // Green - completed
    rejected: '#7f1d1d', // Dark red - declined
    'on hold': '#6b7280', // Gray - paused
    pending: '#ca8a04', // Amber - waiting
    active: '#2563eb', // Blue - current
    inactive: '#6b7280', // Gray - dormant
    new: '#9333ea', // Purple - fresh
    assigned: '#0891b2', // Cyan - allocated
    reopened: '#dc2626', // Red - returned
  };

  /**
   * Priority-specific color mappings
   * Maps priority levels to appropriate urgency colors
   */
  static PRIORITY_COLORS = {
    low: '#16a34a', // Green - low urgency
    normal: '#2563eb', // Blue - standard
    medium: '#ca8a04', // Amber - moderate
    high: '#dc2626', // Red - urgent
    critical: '#7f1d1d', // Dark red - emergency
    none: '#6b7280', // Gray - unspecified
    'not set': '#6b7280', // Gray - no priority in the file
  };

  /** The slice or point that sums up the smaller values in a chart */
  static OTHER_COLOR = '#9ca3af';

  /** Topics without a value in the field a chart counts */
  static NOT_SET_COLOR = '#6b7280';

  /** A due date that has passed, in reports and charts */
  static OVERDUE_COLOR = '#dc2626';

  /** The slices of the Due Date Health chart */
  static DUE_COLORS = {
    overdue: ColorManager.OVERDUE_COLOR,
    soon: '#ca8a04', // Amber
    later: '#2563eb', // Blue
    none: ColorManager.NOT_SET_COLOR,
    closed: ColorManager.STATUS_COLORS.closed,
  };

  /**
   * Light-to-dark blues for ordered ranges, such as comment count bands
   */
  static SEQUENTIAL_PALETTE = [
    '#bfdbfe',
    '#93c5fd',
    '#3b82f6',
    '#1d4ed8',
    '#1e3a8a',
  ];

  /**
   * Colors for the charts that show a single series
   */
  static SERIES_COLORS = {
    timeline: { line: '#2563eb', fill: 'rgba(37, 99, 235, 0.1)' },
    author: { fill: '#0ea5e9', border: '#0284c7' },
    labels: { fill: '#0d9488', border: '#0f766e' },
    total: { line: '#d97706' },
  };

  /**
   * Stand-ins for statuses with no color of their own, or whose color is taken
   */
  static SPARE_STATUS_COLORS = [
    '#ca8a04', // Amber
    '#ea580c', // Orange
    '#0891b2', // Cyan
    '#db2777', // Pink
    '#65a30d', // Lime
    '#7c2d12', // Brown
    '#1f2937', // Near black
    '#0f766e', // Teal
    '#a21caf', // Fuchsia
    '#94a3b8', // Light slate
  ];

  /**
   * Get distinct colors for any array of values
   * Uses the status or priority colors when the context says so
   * @param {Array} values - Array of values to assign colors to
   * @param {string} context - Optional context hint ('status', 'priority', 'generic')
   * @returns {Object} - Map of value -> color
   */
  static getDistinctColors(values, context = 'generic') {
    if (!Array.isArray(values) || values.length === 0) {
      return {};
    }

    const uniqueValues = [...new Set(values)];
    const colorMap = {};

    uniqueValues.forEach((value, index) => {
      const normalizedValue = value
        ? value.toString().toLowerCase().trim()
        : 'unknown';

      let color;

      // Use specific color mappings when available
      if (context === 'status' && this.STATUS_COLORS[normalizedValue]) {
        color = this.STATUS_COLORS[normalizedValue];
      } else if (
        context === 'priority' &&
        this.PRIORITY_COLORS[normalizedValue]
      ) {
        color = this.PRIORITY_COLORS[normalizedValue];
      } else {
        // Fall back to base palette with cycling
        color = this.BASE_PALETTE[index % this.BASE_PALETTE.length];
      }

      colorMap[value] = color;
    });

    return colorMap;
  }

  /**
   * Get colors specifically for status values. No two statuses share a color
   * until the spare colors run out.
   * @param {Array} statuses - Array of status values
   * @returns {Object} - Map of status -> color
   */
  static getStatusColors(statuses) {
    const colorMap = {};
    const used = new Set();
    const assign = (status, color) => {
      colorMap[status] = color;
      used.add(color);
    };

    // Known statuses claim their usual color first
    statuses.forEach((status) => {
      const preferred =
        this.STATUS_COLORS[String(status).toLowerCase().trim()];
      if (preferred && !used.has(preferred)) assign(status, preferred);
    });

    statuses
      .filter((status) => !colorMap[status])
      .forEach((status, index) => {
        const spare = this.SPARE_STATUS_COLORS;
        assign(
          status,
          spare.find((color) => !used.has(color)) || spare[index % spare.length]
        );
      });

    return colorMap;
  }

  /**
   * Get colors specifically for priority values
   * @param {Array} priorities - Array of priority values
   * @returns {Object} - Map of priority -> color
   */
  static getPriorityColors(priorities) {
    return this.getDistinctColors(priorities, 'priority');
  }

  /**
   * Generate a color palette for charts
   * Returns an array of colors suitable for Chart.js or similar libraries
   * @param {number} count - Number of colors needed
   * @returns {Array} - Array of color strings
   */
  static generateChartPalette(count) {
    const colors = [];

    for (let i = 0; i < count; i++) {
      colors.push(this.BASE_PALETTE[i % this.BASE_PALETTE.length]);
    }

    return colors;
  }

  /**
   * Colors for ordered categories, spread from light to dark
   * @param {number} count - Number of colors needed
   * @returns {Array} - Array of color strings
   */
  static getSequentialColors(count) {
    const palette = this.SEQUENTIAL_PALETTE;
    const step = count > 1 ? (palette.length - 1) / (count - 1) : 0;
    return Array.from(
      { length: count },
      (_, index) => palette[Math.round(index * step)]
    );
  }

  /**
   * Whether dark text reads better than white text on a color
   * @param {string} color - Six-digit hex color
   * @returns {boolean}
   */
  static isLightColor(color) {
    const value = parseInt(color.slice(1), 16);
    const red = value >> 16;
    const green = (value >> 8) & 0xff;
    const blue = value & 0xff;
    return 0.299 * red + 0.587 * green + 0.114 * blue > 150;
  }

  /**
   * Text and gridline colors for charts
   * @param {boolean} [forExport=false] - True for files with a white page
   *   (PDF, standalone PNG), which keep the light colors in any theme
   * @returns {{text: string, grid: string}}
   */
  static getChartTextColors(forExport = false) {
    if (forExport) return { text: '#666666', grid: 'rgba(0, 0, 0, 0.1)' };

    const style = getComputedStyle(document.documentElement);
    return {
      text: style.getPropertyValue('--chart-text').trim(),
      grid: style.getPropertyValue('--chart-grid').trim(),
    };
  }
}

// Export for use in other modules
window.ColorManager = ColorManager;

// Also support ES6 module exports if available
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { ColorManager };
}
