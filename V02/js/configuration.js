// BCFSleuth Configuration Management - field templates, preferences, and processing history
class ConfigurationManager {
  constructor(bcfApp) {
    this.app = bcfApp; // Reference to main app
    this.templates = [];
    this.preferences = {};
    this.processingHistory = [];
    this.currentTab = 'simple';

    // Default preferences
    this.defaultPreferences = {
      defaultExportFormat: 'excel',
      defaultPageSize: 25,
      rememberFieldSelections: true,
      showTooltips: true,
      autoSaveSession: true,
      theme: 'auto',
    };

    this.init();
  }

  init() {
    this.loadFromStorage();
    this.setupEventListeners();
    this.applyStoredPreferences();
  }

  setupEventListeners() {
    // Template management buttons
    const saveTemplateBtn = document.getElementById('save-template-btn');
    const saveFromCurrentBtn = document.getElementById('save-from-current-btn');

    if (saveTemplateBtn) {
      saveTemplateBtn.addEventListener('click', () => this.saveNewTemplate());
    }

    if (saveFromCurrentBtn) {
      saveFromCurrentBtn.addEventListener('click', () =>
        this.saveFromCurrentSelection()
      );
    }

    // Preferences buttons
    const savePreferencesBtn = document.getElementById('save-preferences-btn');
    const resetPreferencesBtn = document.getElementById(
      'reset-preferences-btn'
    );

    if (savePreferencesBtn) {
      savePreferencesBtn.addEventListener('click', () =>
        this.savePreferences()
      );
    }

    if (resetPreferencesBtn) {
      resetPreferencesBtn.addEventListener('click', () =>
        this.resetPreferences()
      );
    }

    // History management buttons
    const clearHistoryBtn = document.getElementById('clear-history-btn');
    const exportHistoryBtn = document.getElementById('export-history-btn');

    if (clearHistoryBtn) {
      clearHistoryBtn.addEventListener('click', () => this.clearHistory());
    }

    if (exportHistoryBtn) {
      exportHistoryBtn.addEventListener('click', () => this.exportHistory());
    }

    // Template import/export buttons
    const exportTemplatesBtn = document.getElementById('export-templates-btn');
    const importTemplatesBtn = document.getElementById('import-templates-btn');
    const importFileInput = document.getElementById('import-file-input');

    if (exportTemplatesBtn) {
      exportTemplatesBtn.addEventListener('click', () =>
        this.exportTemplates()
      );
    }

    if (importTemplatesBtn) {
      importTemplatesBtn.addEventListener('click', () =>
        this.importTemplates()
      );
    }

    if (importFileInput) {
      importFileInput.addEventListener('change', (e) => {
        if (e.target.files && e.target.files[0]) {
          this.handleTemplateFileImport(e.target.files[0]);
        }
      });
    }

    // Tab switching support
    document.querySelectorAll('.tab-button').forEach((button) => {
      button.addEventListener('click', (e) => {
        if (e.target.dataset.tab === 'configuration') {
          this.refreshConfigurationDisplay();
        }
      });
    });

    this.setupTemplateListListener();
    this.setupHistoryListListener();
  }

  /**
   * Handles the Reprocess button on history entries. The listener sits on the
   * list because its items are rebuilt whenever the history changes.
   */
  setupHistoryListListener() {
    const list = document.getElementById('processing-history');
    if (!list) return;

    list.addEventListener('click', (e) => {
      const button = e.target.closest('[data-action="reprocess"]');
      if (!button) return;

      this.reprocessFromHistory(
        button.closest('.history-item').dataset.historyId
      );
    });
  }

  /**
   * Handles the Apply, Edit and Delete buttons on saved templates. The listener
   * sits on the list because its items are rebuilt whenever templates change.
   */
  setupTemplateListListener() {
    const list = document.getElementById('templates-list');
    if (!list) return;

    list.addEventListener('click', (e) => {
      const button = e.target.closest('[data-action]');
      if (!button) return;

      const { templateId } = button.closest('.template-item').dataset;
      const { action } = button.dataset;

      if (action === 'apply') this.applyTemplate(templateId);
      else if (action === 'edit') this.editTemplate(templateId);
      else if (action === 'delete') this.deleteTemplate(templateId);
    });
  }

  // ==========================================
  // TEMPLATE MANAGEMENT
  // ==========================================

  saveNewTemplate() {
    const saveBtn = document.getElementById('save-template-btn');
    const isEditing = saveBtn && saveBtn.dataset.editingId;

    if (isEditing) {
      this.updateExistingTemplate(saveBtn.dataset.editingId);
    } else {
      this.createNewTemplate();
    }
  }

  createNewTemplate() {
    const name = document.getElementById('template-name').value.trim();
    const description = document
      .getElementById('template-description')
      .value.trim();
    const filename = document.getElementById('template-filename').value.trim();

    if (!name) {
      this.app.showUserFeedback('Please enter a template name', 'warning');
      return;
    }

    // Check for duplicate names
    const existingTemplate = this.templates.find(
      (t) => t.name.toLowerCase() === name.toLowerCase()
    );
    if (existingTemplate) {
      this.app.showUserFeedback(
        'A template with this name already exists. Please choose a different name.'
      , 'warning');
      return;
    }

    // Get currently selected fields
    const selectedFields = this.app.getSelectedFieldNames();
    if (!selectedFields || selectedFields.length === 0) {
      this.app.showUserFeedback('Please select some fields before saving a template', 'warning');
      return;
    }

    const template = {
      id: this.generateId(),
      name: name,
      description: description || '',
      selectedFields: selectedFields,
      customFilename: filename || '{project_name}_BCF_Export_{date}',
      createdDate: new Date().toISOString(),
      lastUsed: new Date().toISOString(),
      exportFormat: this.getCurrentExportFormat(),
    };

    this.templates.push(template);
    this.saveToStorage();
    this.displayTemplates();
    this.clearTemplateForm();

    this.app.showUserFeedback(`Template "${name}" saved successfully!`, 'success');
  }

  updateExistingTemplate(templateId) {
    const template = this.templates.find((t) => t.id === templateId);
    if (!template) {
      this.app.showUserFeedback('Template not found', 'error');
      return;
    }

    const name = document.getElementById('template-name').value.trim();
    const description = document
      .getElementById('template-description')
      .value.trim();
    const filename = document.getElementById('template-filename').value.trim();

    if (!name) {
      this.app.showUserFeedback('Please enter a template name', 'warning');
      return;
    }

    // Check for duplicate names (excluding current template)
    const existingTemplate = this.templates.find(
      (t) => t.id !== templateId && t.name.toLowerCase() === name.toLowerCase()
    );
    if (existingTemplate) {
      this.app.showUserFeedback(
        'A template with this name already exists. Please choose a different name.'
      , 'warning');
      return;
    }

    // Get currently selected fields
    const selectedFields = this.app.getSelectedFieldNames();
    if (!selectedFields || selectedFields.length === 0) {
      this.app.showUserFeedback('Please select some fields before updating the template', 'warning');
      return;
    }

    // Update template properties
    template.name = name;
    template.description = description || '';
    template.selectedFields = selectedFields;
    template.customFilename = filename || '{project_name}_BCF_Export_{date}';
    template.lastUsed = new Date().toISOString();
    template.exportFormat = this.getCurrentExportFormat();

    this.saveToStorage();
    this.displayTemplates();
    this.exitEditMode();

    this.app.showUserFeedback(`Template "${name}" updated successfully!`, 'success');
  }

  saveFromCurrentSelection() {
    const selectedFields = this.app.getSelectedFieldNames();
    if (!selectedFields || selectedFields.length === 0) {
      this.app.showUserFeedback('Please select some fields first', 'warning');
      return;
    }

    // Auto-generate template name based on selection
    const fieldCount = selectedFields.length;
    const hasComments = selectedFields.some((field) =>
      field.includes('comment')
    );
    const hasEssentials = ['title', 'status', 'priority'].every((field) =>
      selectedFields.includes(field)
    );

    let autoName = '';
    if (hasEssentials && hasComments) {
      autoName = `Full BCF Export (${fieldCount} fields)`;
    } else if (hasEssentials) {
      autoName = `Essential BCF Export (${fieldCount} fields)`;
    } else if (hasComments) {
      autoName = `BCF with Comments (${fieldCount} fields)`;
    } else {
      autoName = `Custom BCF Export (${fieldCount} fields)`;
    }

    // Fill the form with auto-generated values
    document.getElementById('template-name').value = autoName;
    document.getElementById(
      'template-description'
    ).value = `Auto-generated template with ${fieldCount} selected fields`;
    document.getElementById('template-filename').value =
      '{project_name}_BCF_Export_{date}';

    // Focus on the name field for easy editing
    document.getElementById('template-name').focus();
    document.getElementById('template-name').select();
  }

  applyTemplate(templateId) {
    const template = this.templates.find((t) => t.id === templateId);
    if (!template) {
      this.app.showUserFeedback('Template not found', 'error');
      return;
    }

    // Clear all current selections
    this.app.clearAllFields();

    // Apply template field selections
    const fieldMapping = this.app.getFieldMapping();
    const reverseMapping = {};
    Object.entries(fieldMapping).forEach(([checkboxId, fieldName]) => {
      reverseMapping[fieldName] = checkboxId;
    });

    template.selectedFields.forEach((fieldName) => {
      const checkboxId = reverseMapping[fieldName];
      if (checkboxId) {
        const checkbox = document.getElementById(checkboxId);
        if (checkbox) {
          checkbox.checked = true;
        }
      }
    });

    // Update field selection
    this.app.updateFieldSelection();

    // Apply template's custom filename to current session
    this.preferences.customFilename = template.customFilename;

    // Update last used timestamp
    template.lastUsed = new Date().toISOString();
    this.saveToStorage();
    this.displayTemplates();

    this.app.showUserFeedback(
      `Template "${template.name}" applied successfully!\nFields: ${template.selectedFields.length} selected\nFilename: ${template.customFilename}`
    , 'success');
  }

  async deleteTemplate(templateId) {
    const template = this.templates.find((t) => t.id === templateId);
    if (!template) return;

    const confirmed = await DialogUtils.confirm({
      title: 'Delete template',
      message: `Are you sure you want to delete the template "${template.name}"?`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (confirmed) {
      this.templates = this.templates.filter((t) => t.id !== templateId);
      this.saveToStorage();
      this.displayTemplates();
    }
  }

  displayTemplates() {
    const templatesList = document.getElementById('templates-list');
    if (!templatesList) return;

    if (this.templates.length === 0) {
      templatesList.innerHTML = `
        <div class="empty-state">
          <p>No templates saved yet. Create your first template below.</p>
        </div>
      `;
      return;
    }

    const templatesHtml = this.templates
      .sort((a, b) => new Date(b.lastUsed) - new Date(a.lastUsed))
      .map(
        (template) => `
        <div class="template-item" data-template-id="${this.escapeHtml(template.id)}">
          <div class="template-info">
            <div class="template-name">${this.escapeHtml(template.name)}</div>
            <div class="template-description">${this.escapeHtml(
              template.description || 'No description'
            )}</div>
            <div class="template-meta">
              <span class="field-count">${
                Array.isArray(template.selectedFields)
                  ? template.selectedFields.length
                  : 0
              } fields</span>
              <span class="last-used">Last used: ${this.formatDate(
                template.lastUsed
              )}</span>
              <span class="export-format">${this.escapeHtml(
                template.exportFormat || 'excel'
              )}</span>
            </div>
          </div>
          <div class="template-actions">
            <button class="btn btn-primary btn-sm" data-action="apply">
              Apply
            </button>
            <button class="btn btn-secondary btn-sm" data-action="edit">
              Edit
            </button>
            <button class="btn btn-secondary btn-sm btn-danger" data-action="delete">
              Delete
            </button>
          </div>
        </div>
      `
      )
      .join('');

    templatesList.innerHTML = templatesHtml;
  }

  // ==========================================
  // PREFERENCES MANAGEMENT
  // ==========================================

  savePreferences() {
    const preferences = {
      defaultExportFormat: document.getElementById('default-export-format')
        .value,
      defaultPageSize: parseInt(
        document.getElementById('default-page-size').value
      ),
      rememberFieldSelections: document.getElementById(
        'remember-field-selections'
      ).checked,
      showTooltips: document.getElementById('show-tooltips').checked,
      autoSaveSession: document.getElementById('auto-save-session').checked,
    };

    this.preferences = { ...this.defaultPreferences, ...preferences };
    this.saveToStorage();
    this.applyStoredPreferences();

    this.app.showUserFeedback('Preferences saved successfully!', 'success');
  }

  async resetPreferences() {
    const confirmed = await DialogUtils.confirm({
      title: 'Reset preferences',
      message: 'Are you sure you want to reset all preferences to defaults?',
      confirmLabel: 'Reset',
      danger: true,
    });
    if (confirmed) {
      this.preferences = { ...this.defaultPreferences };
      this.saveToStorage();
      this.loadPreferencesIntoUI();
      this.applyStoredPreferences();
      this.app.showUserFeedback('Preferences reset to defaults', 'success');
    }
  }

  applyStoredPreferences() {
    // Apply default page size
    if (this.app.advancedPreview && this.preferences.defaultPageSize) {
      this.app.advancedPreview.pageSize = this.preferences.defaultPageSize;
      const pageSizeSelect = document.getElementById('page-size');
      if (pageSizeSelect) {
        pageSizeSelect.value = this.preferences.defaultPageSize.toString();
      }
    }

    // Apply other preferences as needed
  }

  loadPreferencesIntoUI() {
    const prefs = { ...this.defaultPreferences, ...this.preferences };

    const defaultExportFormat = document.getElementById(
      'default-export-format'
    );
    const defaultPageSize = document.getElementById('default-page-size');
    const rememberFieldSelections = document.getElementById(
      'remember-field-selections'
    );
    const showTooltips = document.getElementById('show-tooltips');
    const autoSaveSession = document.getElementById('auto-save-session');

    if (defaultExportFormat)
      defaultExportFormat.value = prefs.defaultExportFormat;
    if (defaultPageSize)
      defaultPageSize.value = prefs.defaultPageSize.toString();
    if (rememberFieldSelections)
      rememberFieldSelections.checked = prefs.rememberFieldSelections;
    if (showTooltips) showTooltips.checked = prefs.showTooltips;
    if (autoSaveSession) autoSaveSession.checked = prefs.autoSaveSession;
  }

  // ==========================================
  // PROCESSING HISTORY
  // ==========================================

  addToHistory(sessionData) {
    const historyItem = {
      id: this.generateId(),
      timestamp: new Date().toISOString(),
      filename: sessionData.filename || 'Unknown file',
      projectName: sessionData.projectName || 'Unknown project',
      topicCount: sessionData.topicCount || 0,
      commentCount: sessionData.commentCount || 0,
      fieldsSelected: sessionData.fieldsSelected || 0,
      exportFormat: sessionData.exportFormat || 'unknown',
      templateUsed: sessionData.templateUsed || 'Manual selection',
    };

    this.processingHistory.unshift(historyItem); // Add to beginning

    // Keep only last 50 items
    if (this.processingHistory.length > 50) {
      this.processingHistory = this.processingHistory.slice(0, 50);
    }

    this.saveToStorage();
    this.displayHistory();
  }

  displayHistory() {
    const historyContainer = document.getElementById('processing-history');
    if (!historyContainer) return;

    if (this.processingHistory.length === 0) {
      historyContainer.innerHTML = `
        <div class="empty-state">
          <p>No processing history yet. Export to CSV or Excel to record history.</p>
        </div>
      `;
      return;
    }

    const historyHtml = this.processingHistory
      .slice(0, 10) // Show only last 10 items
      .map(
        (item) => `
        <div class="history-item" data-history-id="${this.escapeHtml(item.id)}">
          <div class="history-info">
            <div class="history-filename">${this.escapeHtml(
              item.filename
            )}</div>
            <div class="history-meta">
              <span>${this.escapeHtml(item.topicCount)} topics, ${this.escapeHtml(
          item.commentCount
        )} comments</span>
              <span>${this.escapeHtml(
                item.fieldsSelected
              )} fields exported as ${this.escapeHtml(item.exportFormat)}</span>
              <span>${this.formatDate(item.timestamp)}</span>
            </div>
            <div class="history-template">Template: ${this.escapeHtml(
              item.templateUsed
            )}</div>
          </div>
          <div class="history-actions">
            <button class="btn btn-secondary btn-sm" data-action="reprocess">
              Reprocess
            </button>
          </div>
        </div>
      `
      )
      .join('');

    historyContainer.innerHTML = historyHtml;
  }

  async clearHistory() {
    const confirmed = await DialogUtils.confirm({
      title: 'Clear history',
      message: 'Are you sure you want to clear all processing history?',
      confirmLabel: 'Clear History',
      danger: true,
    });
    if (confirmed) {
      this.processingHistory = [];
      this.saveToStorage();
      this.displayHistory();
    }
  }

  exportHistory() {
    if (this.processingHistory.length === 0) {
      this.app.showUserFeedback('No history to export', 'warning');
      return;
    }

    const csvData = this.generateHistoryCSV();
    const blob = new Blob([csvData], { type: 'text/csv' });
    const filename = `bcfsleuth_history_${
      new Date().toISOString().split('T')[0]
    }.csv`;
    FileUtils.downloadBlob(blob, filename);
  }

  // ==========================================
  // TEMPLATE IMPORT/EXPORT
  // ==========================================

  exportTemplates() {
    if (this.templates.length === 0) {
      this.app.showUserFeedback('No templates to export. Create some templates first.', 'warning');
      return;
    }

    const exportData = {
      exportedFrom: 'BCFSleuth',
      exportDate: new Date().toISOString(),
      version: '3d.1',
      templateCount: this.templates.length,
      templates: this.templates.map((template) => ({
        // Clean up the template data for export
        id: template.id,
        name: template.name,
        description: template.description || '',
        selectedFields: template.selectedFields,
        customFilename: template.customFilename,
        createdDate: template.createdDate,
        exportFormat: template.exportFormat || 'excel',
        // Note: We don't export lastUsed as that's device-specific
      })),
      preferences: {
        // Export relevant preferences that make sense to share
        defaultExportFormat: this.preferences.defaultExportFormat,
        customFilenameDefaults: this.preferences.customFilenameDefaults,
      },
    };

    try {
      const jsonString = JSON.stringify(exportData, null, 2);
      const blob = new Blob([jsonString], { type: 'application/json' });

      const timestamp = new Date().toISOString().split('T')[0];
      const filename = `bcfsleuth_templates_${timestamp}.json`;

      FileUtils.downloadBlob(blob, filename);

      this.app.showUserFeedback(
        `Successfully exported ${this.templates.length} templates!\nFile: ${filename}`
      , 'success');
    } catch (error) {
      console.error('Export error:', error);
      this.app.showUserFeedback('Error exporting templates: ' + error.message, 'error');
    }
  }

  importTemplates() {
    const fileInput = document.getElementById('import-file-input');
    if (!fileInput) {
      this.app.showUserFeedback('Import functionality not available', 'error');
      return;
    }

    // Trigger file picker
    fileInput.click();
  }

  handleTemplateFileImport(file) {
    if (!file) return;

    // Validate file type
    if (!file.name.toLowerCase().endsWith('.json')) {
      this.app.showUserFeedback('Please select a valid JSON file (.json)', 'warning');
      return;
    }

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const importData = JSON.parse(e.target.result);
        await this.processImportedTemplates(importData);
      } catch (error) {
        console.error('Import parsing error:', error);
        this.app.showUserFeedback(
          "Error reading template file: Invalid JSON format.\n\nPlease ensure you're importing a valid BCFSleuth template file."
        , 'error');
      }
    };

    reader.onerror = () => {
      this.app.showUserFeedback('Error reading file. Please try again.', 'error');
    };

    reader.readAsText(file);
  }

  async processImportedTemplates(importData) {
    // Validate import data structure
    if (!this.validateImportData(importData)) {
      return;
    }

    const importedTemplates = importData.templates;
    const conflicts = this.checkForTemplateConflicts(importedTemplates);

    if (conflicts.length > 0) {
      await this.handleImportConflicts(conflicts, importedTemplates);
    } else {
      this.performTemplateImport(importedTemplates);
    }
  }

  validateImportData(data) {
    // Check basic structure
    if (!data || typeof data !== 'object') {
      this.app.showUserFeedback('Invalid template file: Not a valid JSON object', 'error');
      return false;
    }

    if (!data.templates || !Array.isArray(data.templates)) {
      this.app.showUserFeedback('Invalid template file: Missing or invalid templates array', 'error');
      return false;
    }

    if (data.templates.length === 0) {
      this.app.showUserFeedback('No templates found in the import file', 'warning');
      return false;
    }

    // Validate template structure
    const invalidTemplates = data.templates.filter(
      (template) =>
        !template.name ||
        !template.selectedFields ||
        !Array.isArray(template.selectedFields)
    );

    if (invalidTemplates.length > 0) {
      this.app.showUserFeedback(
        `Invalid template file: ${invalidTemplates.length} templates are missing required fields (name, selectedFields)`
      , 'error');
      return false;
    }

    return true;
  }

  checkForTemplateConflicts(importedTemplates) {
    const conflicts = [];

    importedTemplates.forEach((importedTemplate) => {
      const existingTemplate = this.templates.find(
        (existing) =>
          existing.name.toLowerCase() === importedTemplate.name.toLowerCase()
      );

      if (existingTemplate) {
        conflicts.push({
          imported: importedTemplate,
          existing: existingTemplate,
        });
      }
    });

    return conflicts;
  }

  /**
   * Asks how to handle templates whose names already exist, then imports
   * @param {Array} conflicts - Entries of { imported, existing }
   * @param {Array} allImportedTemplates - Every template in the import file
   * @returns {Promise<void>}
   */
  async handleImportConflicts(conflicts, allImportedTemplates) {
    const conflictNames = conflicts.map((c) => c.imported.name).join(', ');
    const newTemplates = allImportedTemplates.filter(
      (imported) =>
        !conflicts.some((conflict) => conflict.imported.name === imported.name)
    );

    const userChoice = await DialogUtils.choose({
      title: 'Template name conflicts',
      message:
        `Conflicting templates: ${conflictNames}\n\n` +
        'Choose how to import the file. Cancel imports nothing.',
      choices: [
        {
          value: 'new',
          label: `Import New Only (${newTemplates.length})`,
        },
        {
          value: 'rename',
          label: 'Rename Conflicts',
        },
      ],
      cancelLabel: 'Cancel Import',
    });

    switch (userChoice) {
      case 'new':
        if (newTemplates.length > 0) {
          this.performTemplateImport(newTemplates);
        } else {
          this.app.showUserFeedback('No new templates to import', 'info');
        }
        break;

      case 'rename':
        const renamedTemplates = allImportedTemplates.map((template) => {
          const hasConflict = conflicts.some(
            (c) => c.imported.name === template.name
          );
          if (hasConflict) {
            return {
              ...template,
              name: `${template.name} (imported)`,
              id: this.generateId(), // Generate new ID for renamed template
            };
          }
          return template;
        });
        this.performTemplateImport(renamedTemplates);
        break;

      default:
        break;
    }
  }

  performTemplateImport(templatesToImport) {
    let successCount = 0;

    templatesToImport.forEach((importedTemplate) => {
      try {
        // Create new template with fresh ID and current timestamp
        const newTemplate = {
          id: this.generateId(),
          name: importedTemplate.name,
          description: importedTemplate.description || '',
          selectedFields: importedTemplate.selectedFields,
          customFilename:
            importedTemplate.customFilename ||
            '{project_name}_BCF_Export_{date}',
          createdDate: importedTemplate.createdDate || new Date().toISOString(),
          lastUsed: new Date().toISOString(), // Set to now for imported templates
          exportFormat: importedTemplate.exportFormat || 'excel',
        };

        this.templates.push(newTemplate);
        successCount++;
      } catch (error) {
        console.error(
          'Error importing template:',
          importedTemplate.name,
          error
        );
      }
    });

    if (successCount > 0) {
      this.saveToStorage();
      this.displayTemplates();
      this.app.showUserFeedback(`Successfully imported ${successCount} template(s)!`, 'success');
    } else {
      this.app.showUserFeedback(
        'No templates were imported. Please check the file format and try again.'
      , 'warning');
    }

    // Clear the file input
    const fileInput = document.getElementById('import-file-input');
    if (fileInput) {
      fileInput.value = '';
    }
  }

  // ==========================================
  // STORAGE MANAGEMENT
  // ==========================================

  saveToStorage() {
    const configData = {
      templates: this.templates,
      preferences: this.preferences,
      processingHistory: this.processingHistory,
      version: '3d.1',
    };

    try {
      localStorage.setItem('bcfsleuth_config', JSON.stringify(configData));
    } catch (error) {
      console.warn('Could not save to localStorage:', error);
    }
  }

  loadFromStorage() {
    try {
      const stored = localStorage.getItem('bcfsleuth_config');
      if (stored) {
        const configData = JSON.parse(stored);
        this.templates = configData.templates || [];
        this.preferences = {
          ...this.defaultPreferences,
          ...(configData.preferences || {}),
        };
        this.processingHistory = configData.processingHistory || [];
      }
    } catch (error) {
      console.warn('Could not load from localStorage:', error);
      this.templates = [];
      this.preferences = { ...this.defaultPreferences };
      this.processingHistory = [];
    }
  }

  // ==========================================
  // UTILITY METHODS
  // ==========================================

  refreshConfigurationDisplay() {
    this.displayTemplates();
    this.displayHistory();
    this.loadPreferencesIntoUI();
  }

  getCurrentExportFormat() {
    // Try to determine current export format preference
    const defaultFormat = document.getElementById('default-export-format');
    if (defaultFormat) {
      return defaultFormat.value;
    }
    return this.preferences.defaultExportFormat || 'excel';
  }

  clearTemplateForm() {
    document.getElementById('template-name').value = '';
    document.getElementById('template-description').value = '';
    document.getElementById('template-filename').value = '';
  }

  generateId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2);
  }

  formatDate(dateString) {
    return DateUtils.formatDate(dateString, {
      style: 'dateTime',
      errorValue: 'Unknown date',
    });
  }

  escapeHtml(text) {
    return HtmlUtils.escape(text);
  }

  generateHistoryCSV() {
    const headers = [
      'Timestamp',
      'Filename',
      'Project',
      'Topics',
      'Comments',
      'Fields',
      'Format',
      'Template',
    ];
    const rows = this.processingHistory.map((item) => [
      item.timestamp,
      item.filename,
      item.projectName,
      item.topicCount,
      item.commentCount,
      item.fieldsSelected,
      item.exportFormat,
      item.templateUsed,
    ]);

    return [headers, ...rows]
      .map((row) => row.map((field) => `"${field}"`).join(','))
      .join('\n');
  }

  editTemplate(templateId) {
    const template = this.templates.find((t) => t.id === templateId);
    if (!template) {
      this.app.showUserFeedback('Template not found', 'error');
      return;
    }

    // Populate the form with template data
    document.getElementById('template-name').value = template.name;
    document.getElementById('template-description').value =
      template.description || '';
    document.getElementById('template-filename').value =
      template.customFilename || '{project_name}_BCF_Export_{date}';

    // Apply the template's field selections to show what's included
    this.applyTemplateFieldsToUI(template);

    // Change the save button to "Update Template" mode
    this.enterEditMode(templateId);

    // Scroll to the form
    const templateForm = document.querySelector('.template-creation');
    if (templateForm) {
      templateForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  applyTemplateFieldsToUI(template) {
    // Clear all current selections
    this.app.clearAllFields();

    // Apply template field selections to UI
    const fieldMapping = this.app.getFieldMapping();
    const reverseMapping = {};
    Object.entries(fieldMapping).forEach(([checkboxId, fieldName]) => {
      reverseMapping[fieldName] = checkboxId;
    });

    template.selectedFields.forEach((fieldName) => {
      const checkboxId = reverseMapping[fieldName];
      if (checkboxId) {
        const checkbox = document.getElementById(checkboxId);
        if (checkbox) {
          checkbox.checked = true;
        }
      }
    });

    // Update field selection display
    this.app.updateFieldSelection();
  }

  enterEditMode(templateId) {
    const saveBtn = document.getElementById('save-template-btn');
    const saveFromCurrentBtn = document.getElementById('save-from-current-btn');

    if (saveBtn) {
      saveBtn.textContent = 'Update Template';
      saveBtn.dataset.editingId = templateId;
      saveBtn.classList.add('btn-warning');
      saveBtn.classList.remove('btn-primary');
    }

    if (saveFromCurrentBtn) {
      saveFromCurrentBtn.style.display = 'none';
    }

    // Highlight the form
    const templateForm = document.querySelector('.template-form');
    if (templateForm) {
      templateForm.classList.add('editing');
    }

    // Highlight the template being edited
    const templateItem = document.querySelector(
      `[data-template-id="${templateId}"]`
    );
    if (templateItem) {
      templateItem.classList.add('editing');
    }

    // Add cancel button
    this.addCancelEditButton();
  }

  exitEditMode() {
    const saveBtn = document.getElementById('save-template-btn');
    const saveFromCurrentBtn = document.getElementById('save-from-current-btn');

    if (saveBtn) {
      saveBtn.textContent = 'Save Template';
      delete saveBtn.dataset.editingId;
      saveBtn.classList.remove('btn-warning');
      saveBtn.classList.add('btn-primary');
    }

    if (saveFromCurrentBtn) {
      saveFromCurrentBtn.style.display = 'inline-flex';
    }

    // Remove form highlighting
    const templateForm = document.querySelector('.template-form');
    if (templateForm) {
      templateForm.classList.remove('editing');
    }

    // Remove template highlighting
    document.querySelectorAll('.template-item.editing').forEach((item) => {
      item.classList.remove('editing');
    });

    // Remove cancel button
    this.removeCancelEditButton();

    // Clear form
    this.clearTemplateForm();
  }

  addCancelEditButton() {
    // Remove existing cancel button if present
    this.removeCancelEditButton();

    const formActions = document.querySelector('.template-form .form-actions');
    if (formActions) {
      const cancelBtn = document.createElement('button');
      cancelBtn.id = 'cancel-edit-btn';
      cancelBtn.type = 'button';
      cancelBtn.className = 'btn btn-secondary';
      cancelBtn.textContent = 'Cancel Edit';
      cancelBtn.onclick = () => this.cancelEdit();

      formActions.appendChild(cancelBtn);
    }
  }

  removeCancelEditButton() {
    const cancelBtn = document.getElementById('cancel-edit-btn');
    if (cancelBtn) {
      cancelBtn.remove();
    }
  }

  async cancelEdit() {
    const confirmed = await DialogUtils.confirm({
      title: 'Cancel editing',
      message: 'Are you sure you want to cancel editing? Any changes will be lost.',
      confirmLabel: 'Discard Changes',
      cancelLabel: 'Keep Editing',
      danger: true,
    });
    if (confirmed) {
      this.exitEditMode();
    }
  }

  reprocessFromHistory(historyId) {
    this.app.showUserFeedback('Reprocessing from history will be implemented in a future update', 'info');
  }
}
