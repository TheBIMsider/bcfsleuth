/**
 * BCFSleuth Coordinate Utilities
 * Centralized coordinate handling for all BCF camera data across exporters and viewers
 *
 * This module provides:
 * - Unified coordinate formatting with 3 decimal precision
 * - Primary viewpoint selection logic with multiple fallbacks
 * - Consistent coordinate access methods for all BCF versions
 * - Null/undefined handling for missing coordinate data
 *
 * Usage:
 *   import { CoordinateUtils } from './js/utils/coordinate-utils.js';
 *   const formattedX = CoordinateUtils.formatCoordinate(value);
 *   const primaryVP = CoordinateUtils.getPrimaryViewpoint(topic);
 */

class CoordinateUtils {
  /**
   * Camera/coordinate field names (BCF camera data plus legacy position/target).
   * Exporters use this to decide whether coordinate columns are selected.
   */
  static COORDINATE_FIELDS = [
    'cameraType',
    'CameraViewPointX',
    'CameraViewPointY',
    'CameraViewPointZ',
    'CameraDirectionX',
    'CameraDirectionY',
    'CameraDirectionZ',
    'CameraUpVectorX',
    'CameraUpVectorY',
    'CameraUpVectorZ',
    'FieldOfView',
    'ViewToWorldScale',
    'cameraPosX',
    'cameraPosY',
    'cameraPosZ',
    'cameraTargetX',
    'cameraTargetY',
    'cameraTargetZ',
  ];

  /**
   * Format coordinate value with consistent precision
   * Handles null, undefined, empty string, and invalid numbers
   * @param {number|string|null|undefined} value - Raw coordinate value
   * @returns {string} - Formatted coordinate (3 decimal places) or empty string
   */
  static formatCoordinate(value) {
    // Handle null, undefined, or empty values
    if (value === null || value === undefined || value === '') {
      return '';
    }

    // Convert to number and validate
    const num = parseFloat(value);
    if (isNaN(num)) {
      return '';
    }

    // Return formatted number with 3 decimal places
    return num.toFixed(3);
  }

  /**
   * Check whether a viewpoint has camera values worth showing. Every parsed
   * viewpoint has cameraPosition/cameraTarget objects, so test their values.
   * @param {Object} viewpoint - Parsed viewpoint
   * @returns {boolean} - True if the viewpoint has camera data
   */
  static hasCameraData(viewpoint) {
    return !!(
      viewpoint.CameraViewPoint ||
      viewpoint.cameraType ||
      // A value of 0 is still a value, so don't test truthiness
      Number.isFinite(viewpoint.ViewToWorldScale) ||
      Number.isFinite(viewpoint.FieldOfView) ||
      this.hasAnyComponent(viewpoint.cameraPosition, ['x', 'y', 'z']) ||
      this.hasAnyComponent(viewpoint.cameraTarget, ['x', 'y', 'z'])
    );
  }

  /**
   * Get the viewpoints of a topic that have camera data
   * @param {Object} topic - BCF topic object
   * @returns {Object[]} - Viewpoints with camera data, in original order
   */
  static getCameraViewpoints(topic) {
    return (topic?.viewpoints || []).filter((vp) => this.hasCameraData(vp));
  }

  /**
   * Pick the primary viewpoint from a list: the main viewpoint.bcfv file (or
   * "viewpoint-generic" GUID) if it is in the list, otherwise the first one
   * @param {Object[]} viewpoints - Viewpoints to choose from
   * @returns {Object|undefined} - Selected viewpoint (undefined if list is empty)
   */
  static selectPrimaryViewpoint(viewpoints) {
    return (
      viewpoints.find(
        (vp) =>
          vp.guid === 'viewpoint-generic' ||
          vp.viewpointFile?.toLowerCase().includes('viewpoint.bcfv')
      ) || viewpoints[0]
    );
  }

  /**
   * Get the primary viewpoint of a topic, used by the preview and the exports.
   * Viewpoints with camera data are preferred, so an empty viewpoint.bcfv does
   * not hide another viewpoint's values. If none has camera data, any viewpoint
   * is returned.
   * @param {Object} topic - BCF topic object with viewpoints array
   * @returns {Object|null} - Primary viewpoint object or null if none available
   */
  static getPrimaryViewpoint(topic) {
    if (!Array.isArray(topic?.viewpoints) || topic.viewpoints.length === 0) {
      return null;
    }

    const withCamera = this.getCameraViewpoints(topic);
    return this.selectPrimaryViewpoint(
      withCamera.length > 0 ? withCamera : topic.viewpoints
    );
  }

  /**
   * Get the unformatted camera values of a viewpoint as flat fields
   * @param {Object} viewpoint - Parsed viewpoint
   * @returns {Object} - Values keyed by COORDINATE_FIELDS names (null if absent)
   */
  static getCameraFields(viewpoint) {
    return {
      cameraType: viewpoint.cameraType || '',
      CameraViewPointX: viewpoint.CameraViewPoint?.X ?? null,
      CameraViewPointY: viewpoint.CameraViewPoint?.Y ?? null,
      CameraViewPointZ: viewpoint.CameraViewPoint?.Z ?? null,
      CameraDirectionX: viewpoint.CameraDirection?.X ?? null,
      CameraDirectionY: viewpoint.CameraDirection?.Y ?? null,
      CameraDirectionZ: viewpoint.CameraDirection?.Z ?? null,
      CameraUpVectorX: viewpoint.CameraUpVector?.X ?? null,
      CameraUpVectorY: viewpoint.CameraUpVector?.Y ?? null,
      CameraUpVectorZ: viewpoint.CameraUpVector?.Z ?? null,
      FieldOfView: viewpoint.FieldOfView ?? null,
      ViewToWorldScale: viewpoint.ViewToWorldScale ?? null,

      // Legacy position/target, kept for backward compatibility
      cameraPosX: viewpoint.cameraPosition?.x ?? null,
      cameraPosY: viewpoint.cameraPosition?.y ?? null,
      cameraPosZ: viewpoint.cameraPosition?.z ?? null,
      cameraTargetX: viewpoint.cameraTarget?.x ?? null,
      cameraTargetY: viewpoint.cameraTarget?.y ?? null,
      cameraTargetZ: viewpoint.cameraTarget?.z ?? null,
    };
  }

  /**
   * Get formatted coordinate from primary viewpoint
   * @param {Object} topic - BCF topic object
   * @param {string} coordinateType - Type of coordinate (e.g., 'CameraViewPoint', 'CameraDirection', 'cameraPosition')
   * @param {string} axis - Coordinate axis ('x', 'y', 'z')
   * @returns {string} - Formatted coordinate value or empty string
   */
  static getPrimaryViewpointCoordinate(topic, coordinateType, axis) {
    const primaryViewpoint = this.getPrimaryViewpoint(topic);

    if (!primaryViewpoint) {
      return '';
    }

    // Check if the coordinate type exists on the viewpoint
    if (!primaryViewpoint[coordinateType]) {
      return '';
    }

    // Get the specific axis value
    const value = primaryViewpoint[coordinateType][axis];
    return this.formatCoordinate(value);
  }

  /**
   * Get formatted BCF coordinate using standard BCF field names
   * Supports both BCF 2.x and BCF 3.0 coordinate naming conventions
   * @param {Object} topic - BCF topic object
   * @param {string} coordinateType - BCF coordinate type ('CameraViewPoint', 'CameraDirection', 'CameraUpVector')
   * @param {string} axis - Coordinate axis ('x', 'y', 'z')
   * @returns {string} - Formatted coordinate value or empty string
   */
  static getPrimaryViewpointBCFCoordinate(topic, coordinateType, axis) {
    const primaryViewpoint = this.getPrimaryViewpoint(topic);

    if (!primaryViewpoint) {
      return '';
    }

    // Try standard BCF coordinate naming first
    if (
      primaryViewpoint[coordinateType] &&
      primaryViewpoint[coordinateType][axis] !== undefined
    ) {
      const value = primaryViewpoint[coordinateType][axis];
      return this.formatCoordinate(value);
    }

    // Fallback to legacy naming conventions for backwards compatibility
    const legacyMappings = {
      CameraViewPoint: ['cameraPosition', 'viewPoint'],
      CameraDirection: ['cameraDirection', 'direction'],
      CameraUpVector: ['cameraUpVector', 'upVector'],
    };

    if (legacyMappings[coordinateType]) {
      for (const legacyName of legacyMappings[coordinateType]) {
        if (
          primaryViewpoint[legacyName] &&
          primaryViewpoint[legacyName][axis] !== undefined
        ) {
          const value = primaryViewpoint[legacyName][axis];
          return this.formatCoordinate(value);
        }
      }
    }

    return '';
  }

  /**
   * Get camera type from primary viewpoint
   * @param {Object} topic - BCF topic object
   * @returns {string} - Camera type or empty string
   */
  static getPrimaryCameraType(topic) {
    const primaryViewpoint = this.getPrimaryViewpoint(topic);

    if (!primaryViewpoint) {
      return '';
    }

    return primaryViewpoint.cameraType || '';
  }

  /**
   * Get FieldOfView from primary viewpoint (perspective cameras)
   * @param {Object} topic - BCF topic object
   * @returns {string} - Formatted FieldOfView value or empty string
   */
  static getPrimaryFieldOfView(topic) {
    const primaryViewpoint = this.getPrimaryViewpoint(topic);

    if (!primaryViewpoint) {
      return '';
    }

    const fieldOfView =
      primaryViewpoint.FieldOfView || primaryViewpoint.fieldOfView;
    return this.formatCoordinate(fieldOfView);
  }

  /**
   * Get ViewToWorldScale from primary viewpoint (orthogonal cameras)
   * @param {Object} topic - BCF topic object
   * @returns {string} - Formatted ViewToWorldScale value or empty string
   */
  static getPrimaryViewToWorldScale(topic) {
    const primaryViewpoint = this.getPrimaryViewpoint(topic);

    if (!primaryViewpoint) {
      return '';
    }

    const scale =
      primaryViewpoint.ViewToWorldScale || primaryViewpoint.viewToWorldScale;
    return this.formatCoordinate(scale);
  }

  /**
   * Check whether a point has any component with a value
   * @param {Object} point - Object holding the components (e.g. {X, Y, Z})
   * @param {string[]} keys - Component keys to test
   * @returns {boolean} - True if any component is neither null nor undefined
   */
  static hasAnyComponent(point, keys) {
    return !!point && keys.some((key) => point[key] != null);
  }

  /**
   * Check whether a single viewpoint carries any BCF or legacy coordinate data.
   * Unlike hasCoordinateData (which inspects a topic's primary viewpoint), this
   * tests one viewpoint and decides whether it gets its own export row.
   * @param {Object} viewpoint - Parsed viewpoint
   * @returns {boolean} - True if the viewpoint has any camera/coordinate data
   */
  static viewpointHasCoordinateData(viewpoint) {
    const upper = ['X', 'Y', 'Z'];
    const lower = ['x', 'y', 'z'];
    return !!(
      viewpoint.cameraType ||
      this.hasAnyComponent(viewpoint.CameraViewPoint, upper) ||
      this.hasAnyComponent(viewpoint.CameraDirection, upper) ||
      this.hasAnyComponent(viewpoint.CameraUpVector, upper) ||
      viewpoint.FieldOfView !== null ||
      viewpoint.ViewToWorldScale !== null ||
      this.hasAnyComponent(viewpoint.cameraPosition, lower) ||
      this.hasAnyComponent(viewpoint.cameraTarget, lower)
    );
  }

  /**
   * Check if topic has any coordinate data in its viewpoints
   * @param {Object} topic - BCF topic object
   * @returns {boolean} - True if coordinate data is available
   */
  static hasCoordinateData(topic) {
    const primaryViewpoint = this.getPrimaryViewpoint(topic);

    if (!primaryViewpoint) {
      return false;
    }

    // Check for any coordinate-related fields
    const coordinateFields = [
      'cameraType',
      'CameraViewPoint',
      'CameraDirection',
      'CameraUpVector',
      'cameraPosition',
      'cameraTarget',
      'cameraDirection',
      'cameraUpVector',
      'FieldOfView',
      'ViewToWorldScale',
    ];

    return coordinateFields.some((field) => {
      const fieldValue = primaryViewpoint[field];
      if (!fieldValue) return false;

      // For objects with x,y,z properties
      if (typeof fieldValue === 'object' && fieldValue !== null) {
        return (
          fieldValue.x !== undefined ||
          fieldValue.y !== undefined ||
          fieldValue.z !== undefined
        );
      }

      // For scalar values
      return (
        fieldValue !== null && fieldValue !== undefined && fieldValue !== ''
      );
    });
  }
}

// Export for use in other modules
window.CoordinateUtils = CoordinateUtils;

// Also support ES6 module exports if available
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { CoordinateUtils };
}
