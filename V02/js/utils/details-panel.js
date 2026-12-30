/**
 * BCFSleuth Details Panel
 * The label and value list that a lightbox shows below its picture or chart
 *
 * The panel is a hidden element with the class "lightbox-details"; its button
 * carries aria-expanded so screen readers hear whether it is open.
 *
 * Usage:
 *   DetailsPanel.render(panel, [['Status', 'Open'], ['Author', 'Ana']]);
 *   DetailsPanel.setOpen(panel, button, !DetailsPanel.isOpen(panel));
 */

class DetailsPanel {
  /**
   * Fill the panel, replacing what it held
   * @param {HTMLElement} panel - Panel element
   * @param {Array<[string, *]>} rows - Label and value pairs; values are shown
   *   as plain text, and rows with an empty value are left out
   */
  static render(panel, rows) {
    const list = document.createElement('dl');
    rows
      .filter(([, value]) => value !== undefined && value !== null && value !== '')
      .forEach(([label, value]) => {
        const item = document.createElement('div');
        const term = document.createElement('dt');
        const description = document.createElement('dd');
        term.textContent = label;
        description.textContent = value;
        item.append(term, description);
        list.append(item);
      });
    panel.replaceChildren(list);
  }

  /**
   * Show or hide the panel
   * @param {HTMLElement} panel - Panel element
   * @param {HTMLElement} button - Button that toggles it
   * @param {boolean} open - True to show
   */
  static setOpen(panel, button, open) {
    panel.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
  }

  /**
   * @param {HTMLElement|null} panel - Panel element
   * @returns {boolean} - True when the panel is showing
   */
  static isOpen(panel) {
    return Boolean(panel) && !panel.hidden;
  }
}

// Export for use in other modules
window.DetailsPanel = DetailsPanel;
