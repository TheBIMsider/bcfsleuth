/**
 * BCFSleuth Focus Utilities
 * Keyboard focus handling shared by the lightboxes and layout dialogs.
 *
 * Usage (from a keydown handler, while the dialog is open):
 *   if (e.key === 'Tab') FocusUtils.trapTab(e, dialogElement);
 */

class FocusUtils {
  /**
   * Keep Tab and Shift+Tab inside a dialog. Toast messages are part of the
   * cycle: some stay until dismissed and are shown on top of an open dialog.
   * @param {KeyboardEvent} event - Tab keydown event
   * @param {HTMLElement} dialog - Open dialog element
   * @returns {void}
   */
  static trapTab(event, dialog) {
    const roots = [dialog, document.getElementById('feedback-container')];
    const stops = roots.flatMap((root) =>
      root
        ? Array.from(
            root.querySelectorAll(
              'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
            )
          ).filter((el) => el.getClientRects().length > 0)
        : []
    );
    if (stops.length === 0) return;

    // Move focus ourselves: the toasts are elsewhere in the document
    event.preventDefault();
    const current = stops.indexOf(document.activeElement);
    const step = event.shiftKey ? -1 : 1;
    let next = current + step;
    if (current === -1) next = event.shiftKey ? stops.length - 1 : 0;
    stops[(next + stops.length) % stops.length].focus();
  }
}
