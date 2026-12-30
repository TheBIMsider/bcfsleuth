/**
 * help-system.js
 * Help modal controller: opens and closes the help modal, switches sections,
 * closes on Escape and keeps Tab inside the dialog. Kept out of index.html so
 * the Content Security Policy can later block inline scripts. Loaded after
 * app.js, so its DOMContentLoaded listener runs after the app's.
 *
 * Usage: window.helpSystem.open(), .close(), .showSection('quick-start')
 */
/**
 * Help System Controller
 * Manages the help modal, navigation, and user interactions
 * Simple, self-contained system that works independently
 */
document.addEventListener('DOMContentLoaded', function () {
  // Get all the DOM elements we need
  const helpButton = document.getElementById('help-button');
  const helpModal = document.getElementById('help-modal');
  const helpModalClose = document.getElementById('help-modal-close');
  const helpModalOverlay = helpModal?.querySelector(
    '.help-modal-overlay'
  );
  const helpDialog = helpModal?.querySelector('[role="dialog"]');
  const helpNavButtons = document.querySelectorAll('.help-nav-btn');
  const helpSections = document.querySelectorAll('.help-section');

  // Only proceed if help elements exist
  if (!helpButton || !helpModal) {
    return;
  }

  /**
   * Opens the help modal
   * Prevents body scrolling while modal is open
   */
  function openHelpModal() {
    helpModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';

    // Focus management for accessibility
    helpModalClose.focus();
  }

  /**
   * Closes the help modal
   * Restores body scrolling
   */
  function closeHelpModal() {
    helpModal.classList.add('hidden');
    document.body.style.overflow = '';

    // Return focus to help button
    helpButton.focus();
  }

  /**
   * Shows a specific help section
   * Updates navigation to reflect current section
   * @param {string} sectionName - The data-section value to show
   */
  function showHelpSection(sectionName) {
    // Hide all sections
    helpSections.forEach((section) => {
      section.classList.remove('active');
    });

    // Show the requested section
    const targetSection = document.querySelector(
      `[data-section="${sectionName}"]`
    );
    if (targetSection) {
      targetSection.classList.add('active');
    }

    // Update navigation buttons
    helpNavButtons.forEach((btn) => {
      btn.classList.remove('active');
      if (btn.dataset.section === sectionName) {
        btn.classList.add('active');
      }
    });

    // Scroll to top of help content
    const helpSectionsContainer =
      document.querySelector('.help-sections');
    if (helpSectionsContainer) {
      helpSectionsContainer.scrollTop = 0;
    }
  }

  // Event Listeners

  // Open help modal when help button is clicked
  helpButton.addEventListener('click', openHelpModal);

  // Close help modal when close button is clicked
  helpModalClose.addEventListener('click', closeHelpModal);

  // Close help modal when overlay is clicked
  helpModalOverlay.addEventListener('click', closeHelpModal);

  // Escape closes the help modal; Tab stays inside it
  document.addEventListener('keydown', function (event) {
    if (helpModal.classList.contains('hidden')) return;

    if (event.key === 'Escape') {
      closeHelpModal();
    } else if (event.key === 'Tab') {
      FocusUtils.trapTab(event, helpDialog);
    }
  });

  // Handle navigation button clicks
  helpNavButtons.forEach((button) => {
    button.addEventListener('click', function () {
      const sectionName = this.dataset.section;
      showHelpSection(sectionName);
    });
  });

  // Initialize: Show the first section by default
  showHelpSection('quick-start');

  // Make functions available globally for debugging/extension
  window.helpSystem = {
    open: openHelpModal,
    close: closeHelpModal,
    showSection: showHelpSection,
  };

});
