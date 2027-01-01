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
   * @param {boolean} [options.tiles=false] - Show the choices as layout tiles;
   *   each may then have an `icon`, `description` and `details`
   * @returns {Promise<*>} The chosen value, or null on cancel, Escape or the close button
   */
  static choose({
    title,
    message,
    choices,
    cancelLabel = 'Cancel',
    tiles = false,
  }) {
    return new Promise((resolve) => {
      const opener = document.activeElement;
      const dialog = DialogUtils.buildDialog({
        title,
        message,
        choices,
        cancelLabel,
        tiles,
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
   * @param {Object} options - Same title, message, choices, cancelLabel and tiles as choose()
   * @returns {HTMLElement} Detached dialog root element
   */
  static buildDialog({ title, message, choices, cancelLabel, tiles }) {
    const root = document.createElement('div');
    // Tiles need the wide layout-dialog, not the narrow question box
    root.className = tiles ? 'pdf-layout-dialog' : 'pdf-layout-dialog dialog-utils';
    root.setAttribute('role', tiles ? 'dialog' : 'alertdialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-labelledby', 'dialog-utils-title');
    root.setAttribute('aria-describedby', 'dialog-utils-message');

    const overlay = document.createElement('div');
    overlay.className = 'pdf-dialog-overlay';
    overlay.dataset.dialogChoice = 'cancel';

    const content = document.createElement('div');
    content.className = 'pdf-dialog-content';
    const body = tiles
      ? DialogUtils.buildTileBody(message, choices, cancelLabel)
      : [
          DialogUtils.buildMessage(message),
          DialogUtils.buildFooter(choices, cancelLabel),
        ];
    content.append(DialogUtils.buildHeader(title), ...body);

    root.append(overlay, content);
    return root;
  }

  /**
   * @returns {HTMLElement[]} The tiles, then a footer with the message and cancel
   */
  static buildTileBody(message, choices, cancelLabel) {
    const options = document.createElement('div');
    options.className = 'pdf-layout-options';
    options.append(...choices.map(DialogUtils.buildTile));

    const footer = document.createElement('div');
    footer.className = 'pdf-dialog-footer';
    const note = DialogUtils.buildMessage(message);
    note.className = 'pdf-image-count';
    footer.append(note, DialogUtils.buildCancelButton(cancelLabel));
    return [options, footer];
  }

  /**
   * @param {{icon: string, label: string, description: string, details: string}} choice
   * @param {number} index - Position in the choices
   * @returns {HTMLButtonElement} One layout tile
   */
  static buildTile({ icon, label, description, details }, index) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'pdf-layout-option';
    button.dataset.dialogChoice = String(index);

    [
      ['pdf-option-icon', icon],
      ['pdf-option-title', label],
      ['pdf-option-text', description],
      ['pdf-option-details', details],
    ].forEach(([className, text]) => {
      const span = document.createElement('span');
      span.className = className;
      span.textContent = text;
      if (className === 'pdf-option-icon') {
        span.setAttribute('aria-hidden', 'true');
      }
      button.append(span);
    });
    return button;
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

    footer.append(...buttons, DialogUtils.buildCancelButton(cancelLabel));
    return footer;
  }

  /**
   * @param {string} label - Button text
   * @returns {HTMLButtonElement} The footer's cancel button
   */
  static buildCancelButton(label) {
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'btn btn-secondary';
    cancel.textContent = label;
    cancel.dataset.dialogChoice = 'cancel';
    return cancel;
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
