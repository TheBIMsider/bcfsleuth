/**
 * ThemeManager - Light / Dark / System theme selection
 *
 * Loaded in <head>, so the saved choice is applied before the page first paints.
 * Sets data-theme="light" or "dark" on <html>, which is what style.css keys off,
 * and fires a "themechange" event on document whenever it applies a theme.
 *
 * Usage:
 *   ThemeManager.getChoice();       // 'system', 'light' or 'dark'
 *   ThemeManager.setChoice('dark'); // apply and remember
 */
class ThemeManager {
  static STORAGE_KEY = 'bcfsleuth_theme';
  static CHOICES = ['system', 'light', 'dark'];
  static systemDark = window.matchMedia('(prefers-color-scheme: dark)');
  static choice = 'system';

  /**
   * Apply the saved choice and follow operating system changes
   */
  static init() {
    this.choice = this.loadChoice();
    this.systemDark.addEventListener('change', () => this.apply());
    this.apply();
    // This file runs in <head>, before the header exists
    document.addEventListener('DOMContentLoaded', () => this.bindControl());
  }

  /**
   * Show the current choice in the header dropdown and switch when it changes
   */
  static bindControl() {
    const select = document.getElementById('theme-select');
    if (!select) return;

    select.value = this.choice;
    select.addEventListener('change', () => this.setChoice(select.value));
  }

  /**
   * @returns {string} - The current choice: 'system', 'light' or 'dark'
   */
  static getChoice() {
    return this.choice;
  }

  /**
   * Switch theme and remember the choice
   * @param {string} choice - 'system', 'light' or 'dark'
   */
  static setChoice(choice) {
    if (!this.CHOICES.includes(choice)) return;

    this.choice = choice;
    const select = document.getElementById('theme-select');
    if (select) select.value = choice;
    try {
      localStorage.setItem(this.STORAGE_KEY, choice);
    } catch (error) {
      console.warn('Could not save the theme choice:', error);
    }
    this.apply();
  }

  /**
   * @returns {string} - The saved choice, or 'system' if none can be read
   */
  static loadChoice() {
    try {
      const stored = localStorage.getItem(this.STORAGE_KEY);
      return this.CHOICES.includes(stored) ? stored : 'system';
    } catch (error) {
      console.warn('Could not read the theme choice:', error);
      return 'system';
    }
  }

  /**
   * Set data-theme on <html> from the choice and the system setting
   */
  static apply() {
    const system = this.systemDark.matches ? 'dark' : 'light';
    const theme = this.choice === 'system' ? system : this.choice;
    document.documentElement.dataset.theme = theme;
    document.dispatchEvent(new Event('themechange'));
  }
}

window.ThemeManager = ThemeManager;
ThemeManager.init();
