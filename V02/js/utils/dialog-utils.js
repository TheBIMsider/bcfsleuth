/**
 * BCFSleuth Dialog Utilities
 * Modal choice and confirm dialogs that replace the blocking browser
 * prompt() and confirm() calls. Uses the layout-dialog styling and follows
 * the layout-dialog rules: role and aria-modal, focus moved in on open and
 * returned on close, Tab kept inside, Escape cancels.
 *
 * Usage:
 *   const ok = await DialogUtils.confirm({ title: 'Delete', message: 'Sure?' });
 *   const pick = await DialogUtils.choose({
 *     title: 'Conflicts',
 *     message: 'Pick one',
 *     choices: [{ value: 'new', label: 'Import new only' }],
 *   }); // 'new', or null when cancelled
 */

class DialogUtils {
  /**
   * Ask the user a confirm question
   * @param {Object} options
   * @param {string} options.title - Dialog heading
   * @param {string} options.message - Body text; newlines are kept, text is not parsed as HTML
   * @param {string} [options.confirmLabel='OK'] - Label of the accepting button
   * @param {string} [options.cancelLabel='Cancel'] - Label of the cancel button
   * @param {boolean} [options.danger=false] - Style the accepting button as destructive
   * @returns {Promise<boolean>} True if confirmed, false if cancelled or Escape
   */
  static async confirm({
    title,
    message,
    confirmLabel = 'OK',
    cancelLabel = 'Cancel',
    danger = false,
  }) {
    const value = await DialogUtils.choose({
      title,
      message,
      choices: [{ value: true, label: confirmLabel, danger }],
      cancelLabel,
    });
    return value === true;
  }

  /**
   * Show a dialog with one button per choice
   * @param {Object} options
   * @param {string} options.title - Dialog heading
   * @param {string} options.message - Body text; newlines are kept, text is not parsed as HTML
   * @param {Array<{value: *, label: string, danger?: boolean}>} options.choices - Buttons in display order.
   *   The first choice gets initial focus, unless one is marked `danger`.
   * @param {string} [options.cancelLabel='Cancel'] - Label of the cancel button
   * @returns {Promise<*>} The chosen value, or null on cancel, Escape or the close button
   */
  static choose({ title, message, choices, cancelLabel = 'Cancel' }) {
    return new Promise((resolve) => {
      const opener = document.activeElement;
      const dialog = DialogUtils.buildDialog({
        title,
        message,
        choices,
        cancelLabel,
      });
      document.body.appendChild(dialog);

      const finish = (value) => {
        document.removeEventListener('keydown', keyHandler);
        dialog.remove();
        opener?.focus?.();
        resolve(value);
      };

      // On the document, so Escape still works after a click moved focus to the body
      const keyHandler = (e) => {
        if (e.key === 'Escape') finish(null);
        else if (e.key === 'Tab') FocusUtils.trapTab(e, dialog);
      };
      document.addEventListener('keydown', keyHandler);

      DialogUtils.wireButtons(dialog, (key) =>
        finish(key === 'cancel' ? null : choices[key].value)
      );
      DialogUtils.initialFocus(dialog, choices).focus();
    });
  }

  /**
   * Build the dialog DOM. Text is set with textContent, so file names and
   * other BCF-derived text cannot inject markup.
   * @param {Object} options - Same title, message, choices and cancelLabel as choose()
   * @returns {HTMLElement} Detached dialog root element
   */
  static buildDialog({ title, message, choices, cancelLabel }) {
    const root = document.createElement('div');
    root.className = 'pdf-layout-dialog dialog-utils';
    root.setAttribute('role', 'alertdialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-labelledby', 'dialog-utils-title');
    root.setAttribute('aria-describedby', 'dialog-utils-message');

    const overlay = document.createElement('div');
    overlay.className = 'pdf-dialog-overlay';
    overlay.dataset.dialogChoice = 'cancel';

    const content = document.createElement('div');
    content.className = 'pdf-dialog-content';
    content.append(
      DialogUtils.buildHeader(title),
      DialogUtils.buildMessage(message),
      DialogUtils.buildFooter(choices, cancelLabel)
    );

    root.append(overlay, content);
    return root;
  }

  /**
   * @param {string} title - Heading text
   * @returns {HTMLElement} Header row with the close button
   */
  static buildHeader(title) {
    const header = document.createElement('div');
    header.className = 'pdf-dialog-header';

    const heading = document.createElement('h3');
    heading.id = 'dialog-utils-title';
    heading.textContent = title;

    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'pdf-dialog-close';
    close.setAttribute('aria-label', 'Close');
    close.dataset.dialogChoice = 'cancel';
    close.textContent = '✕';

    header.append(heading, close);
    return header;
  }

  /**
   * @param {string} message - Body text, shown with its line breaks
   * @returns {HTMLElement} Message paragraph
   */
  static buildMessage(message) {
    const body = document.createElement('p');
    body.id = 'dialog-utils-message';
    body.className = 'dialog-message';
    body.textContent = message;
    return body;
  }

  /**
   * @param {Array} choices - Choice buttons, in display order
   * @param {string} cancelLabel - Label of the cancel button
   * @returns {HTMLElement} Footer with the choice buttons and cancel
   */
  static buildFooter(choices, cancelLabel) {
    const footer = document.createElement('div');
    footer.className = 'pdf-dialog-footer dialog-actions';

    const buttons = choices.map((choice, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = choice.danger ? 'btn btn-danger' : 'btn btn-primary';
      button.textContent = choice.label;
      button.dataset.dialogChoice = String(index);
      return button;
    });

    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'btn btn-secondary';
    cancel.textContent = cancelLabel;
    cancel.dataset.dialogChoice = 'cancel';

    footer.append(...buttons, cancel);
    return footer;
  }

  /**
   * Route clicks on the overlay, close button, choice and cancel buttons
   * @param {HTMLElement} dialog - Dialog root element
   * @param {Function} onPick - Called with the choice index, or 'cancel'
   */
  static wireButtons(dialog, onPick) {
    dialog.addEventListener('click', (e) => {
      const target = e.target.closest('[data-dialog-choice]');
      if (target) onPick(target.dataset.dialogChoice);
    });
  }

  /**
   * Focus the first choice, except for a destructive one: then focus cancel,
   * so an Enter press does not delete by accident
   * @param {HTMLElement} dialog - Dialog root element
   * @param {Array} choices - Choice list
   * @returns {HTMLElement} Button to focus first
   */
  static initialFocus(dialog, choices) {
    const hasDanger = choices.some((c) => c.danger);
    const key = hasDanger ? 'cancel' : '0';
    return dialog.querySelector(`[data-dialog-choice="${key}"]`);
  }
}
