/**
 * logo-visibility.js
 * Shows the BCFSleuth logo only on the empty landing state. It hides as soon
 * as files are listed, processing starts or results appear.
 *
 * Usage: initLogoController() runs on DOMContentLoaded. It needs #landing-logo
 * and #file-list, and watches #status-section and #results-section if present.
 */
/**
 * Logo Visibility Controller
 * Shows the BCFSleuth logo ONLY on the initial landing page
 * Hides it as soon as any files are selected or processing begins
 */
function initLogoController() {
  const landingLogo = document.getElementById('landing-logo');
  const fileList = document.getElementById('file-list');
  const statusSection = document.getElementById('status-section');
  const resultsSection = document.getElementById('results-section');

  if (!landingLogo || !fileList) return;

  /**
   * Hides the logo permanently once files are selected
   */
  function hideLogo() {
    landingLogo.style.display = 'none';
  }

  /**
   * Shows the logo only in pure landing state
   */
  function showLogo() {
    landingLogo.style.display = 'block';
  }

  /**
   * Checks if we're in pure landing state (no files selected)
   */
  function updateLogoVisibility() {
    const fileListVisible = !fileList.classList.contains('hidden');
    const statusVisible =
      statusSection && !statusSection.classList.contains('hidden');
    const resultsVisible =
      resultsSection && !resultsSection.classList.contains('hidden');

    // Show logo ONLY if no files are selected AND no processing AND no results
    if (!fileListVisible && !statusVisible && !resultsVisible) {
      showLogo();
    } else {
      hideLogo();
    }
  }

  // Watch for file selection changes (when file list appears/disappears)
  const fileListObserver = new MutationObserver(function (mutations) {
    mutations.forEach(function (mutation) {
      if (
        mutation.type === 'attributes' &&
        mutation.attributeName === 'class'
      ) {
        updateLogoVisibility();
      }
    });
  });

  // Start observing the file list for visibility changes
  fileListObserver.observe(fileList, {
    attributes: true,
    attributeFilter: ['class'],
  });

  // Also watch status and results if they exist
  if (statusSection) {
    const statusObserver = new MutationObserver(updateLogoVisibility);
    statusObserver.observe(statusSection, {
      attributes: true,
      attributeFilter: ['class'],
    });
  }

  if (resultsSection) {
    const resultsObserver = new MutationObserver(updateLogoVisibility);
    resultsObserver.observe(resultsSection, {
      attributes: true,
      attributeFilter: ['class'],
    });
  }

  // Initial check - set correct visibility based on current state
  updateLogoVisibility();

}
// Initialize logo controller when DOM is ready
document.addEventListener('DOMContentLoaded', initLogoController);
