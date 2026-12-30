/**
 * BCFSleuth Zoom Utilities
 * Zooming and drag-to-pan for the picture or chart in a lightbox
 *
 * The element is scaled and moved with a CSS transform inside its parent. It
 * can be dragged (mouse, pen or touch) only while the zoomed content is larger
 * than the parent, and only then does it show the grab cursor.
 *
 * Usage:
 *   ZoomUtils.enablePan(element);   // once per element
 *   ZoomUtils.apply(element, 1.6);  // zoom, keeping the current position
 *   ZoomUtils.reset(element);       // back to 100%, centered
 */

class ZoomUtils {
  /** Current zoom and offset of each element */
  static views = new WeakMap();

  /**
   * Zoom an element and keep its offset within reach
   * @param {HTMLElement} element - Image or canvas
   * @param {number} zoom - Scale factor, 1 is 100%
   */
  static apply(element, zoom) {
    const view = this.getView(element);
    view.zoom = zoom;
    this.moveTo(element, view.x, view.y);
  }

  /**
   * Return an element to 100% in the middle
   * @param {HTMLElement} element - Image or canvas
   */
  static reset(element) {
    const view = this.getView(element);
    view.x = 0;
    view.y = 0;
    this.apply(element, 1);
  }

  /**
   * Let the user drag a zoomed element. Call once per element.
   * @param {HTMLElement} element - Image or canvas
   */
  static enablePan(element) {
    let drag = null;

    element.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !element.classList.contains('can-pan')) return;
      const view = this.getView(element);
      drag = { x: e.clientX - view.x, y: e.clientY - view.y };
      element.setPointerCapture(e.pointerId);
      element.classList.add('panning');
      e.preventDefault(); // stops the browser's own image dragging
    });
    element.addEventListener('pointermove', (e) => {
      if (drag) this.moveTo(element, e.clientX - drag.x, e.clientY - drag.y);
    });

    const endDrag = () => {
      drag = null;
      element.classList.remove('panning');
    };
    element.addEventListener('pointerup', endDrag);
    element.addEventListener('pointercancel', endDrag);
  }

  /**
   * @param {HTMLElement} element - Image or canvas
   * @returns {{zoom: number, x: number, y: number}} - The element's view state
   */
  static getView(element) {
    if (!this.views.has(element)) {
      this.views.set(element, { zoom: 1, x: 0, y: 0 });
    }
    return this.views.get(element);
  }

  /**
   * Move an element, stopping at the edges of its zoomed content
   * @param {HTMLElement} element - Image or canvas
   * @param {number} x - Wanted horizontal offset in px
   * @param {number} y - Wanted vertical offset in px
   */
  static moveTo(element, x, y) {
    const view = this.getView(element);
    const size = this.getContentSize(element);
    const parent = element.parentElement;

    // How far the content sticks out past each side of the parent
    const maxX = Math.max(0, (size.width * view.zoom - parent.clientWidth) / 2);
    const maxY = Math.max(
      0,
      (size.height * view.zoom - parent.clientHeight) / 2
    );
    view.x = Math.min(maxX, Math.max(-maxX, x));
    view.y = Math.min(maxY, Math.max(-maxY, y));

    element.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.zoom})`;
    element.classList.toggle('can-pan', maxX > 0 || maxY > 0);
  }

  /**
   * Unzoomed size of what is visible. An image can be letterboxed inside its
   * element, so its own proportions are used.
   * @param {HTMLElement} element - Image or canvas
   * @returns {{width: number, height: number}} - Size in px
   */
  static getContentSize(element) {
    const { offsetWidth: width, offsetHeight: height } = element;
    const { naturalWidth, naturalHeight } = element;
    if (!naturalWidth || !naturalHeight) return { width, height };

    const fit = Math.min(width / naturalWidth, height / naturalHeight);
    return { width: naturalWidth * fit, height: naturalHeight * fit };
  }
}

// Export for use in other modules
window.ZoomUtils = ZoomUtils;
