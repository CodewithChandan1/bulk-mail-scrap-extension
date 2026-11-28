/**
 * Accessibility Manager - Handles accessibility features and WCAG compliance
 * Provides keyboard navigation, screen reader support, and high contrast mode
 */
class AccessibilityManager {
  constructor() {
    this.focusableElements = [
      'button',
      'input',
      'select',
      'textarea',
      'a[href]',
      '[tabindex]:not([tabindex="-1"])',
      '[contenteditable="true"]'
    ];
    
    this.keyboardShortcuts = new Map();
    this.focusTrap = null;
    this.announcements = [];
    
    this.init();
  }

  /**
   * Initialize accessibility manager
   */
  init() {
    console.log('AccessibilityManager initialized');
    
    // Check if we're in a browser environment
    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      this.setupKeyboardNavigation();
      this.setupScreenReaderSupport();
      this.setupHighContrastMode();
      this.setupFocusManagement();
      this.registerDefaultShortcuts();
    } else {
      console.log('AccessibilityManager: Running in test environment, skipping DOM-dependent initialization');
    }
  }

  /**
   * Setup keyboard navigation support
   */
  setupKeyboardNavigation() {
    if (typeof document === 'undefined') return;
    
    document.addEventListener('keydown', (e) => {
      this.handleKeyboardNavigation(e);
    });

    // Add visible focus indicators
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') {
        document.body.classList.add('keyboard-navigation');
      }
    });

    document.addEventListener('mousedown', () => {
      document.body.classList.remove('keyboard-navigation');
    });
  }

  /**
   * Handle keyboard navigation events
   * @param {KeyboardEvent} e - Keyboard event
   */
  handleKeyboardNavigation(e) {
    // Handle registered shortcuts
    const shortcutKey = this.getShortcutKey(e);
    if (this.keyboardShortcuts.has(shortcutKey)) {
      const shortcut = this.keyboardShortcuts.get(shortcutKey);
      if (shortcut.enabled) {
        e.preventDefault();
        shortcut.handler(e);
        this.announceToScreenReader(`Executed: ${shortcut.description}`);
        return;
      }
    }

    // Handle tab navigation in modals
    if (e.key === 'Tab' && this.focusTrap) {
      this.handleTabInModal(e);
    }

    // Handle escape key
    if (e.key === 'Escape') {
      this.handleEscapeKey(e);
    }

    // Handle arrow key navigation in lists
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
      this.handleArrowNavigation(e);
    }

    // Handle Enter and Space for button activation
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('button, [role="button"]')) {
      e.preventDefault();
      e.target.click();
    }
  }

  /**
   * Register keyboard shortcut
   * @param {string} key - Key combination (e.g., 'ctrl+s', 'alt+n')
   * @param {Function} handler - Handler function
   * @param {string} description - Description for screen readers
   * @param {Object} options - Additional options
   */
  registerShortcut(key, handler, description, options = {}) {
    const shortcutKey = key.toLowerCase();
    this.keyboardShortcuts.set(shortcutKey, {
      handler,
      description,
      enabled: options.enabled !== false,
      global: options.global !== false,
      context: options.context || null
    });
    
    console.log(`Registered keyboard shortcut: ${key} - ${description}`);
  }

  /**
   * Register default keyboard shortcuts
   */
  registerDefaultShortcuts() {
    // Global shortcuts
    this.registerShortcut('ctrl+s', () => {
      const saveBtn = document.getElementById('saveConfigBtn');
      if (saveBtn && !saveBtn.disabled) {
        saveBtn.click();
      }
    }, 'Save configuration');

    this.registerShortcut('ctrl+enter', () => {
      const sendBtn = document.getElementById('sendBtn');
      if (sendBtn && !sendBtn.disabled) {
        sendBtn.click();
      }
    }, 'Send bulk emails');

    this.registerShortcut('ctrl+e', () => {
      const exportBtn = document.getElementById('exportBtn');
      if (exportBtn && !exportBtn.disabled) {
        exportBtn.click();
      }
    }, 'Export emails to CSV');

    this.registerShortcut('ctrl+i', () => {
      const importBtn = document.getElementById('importCsvBtn');
      if (importBtn) {
        importBtn.click();
      }
    }, 'Import CSV file');

    this.registerShortcut('f5', () => {
      const scrapeBtn = document.getElementById('scrapeBtn');
      if (scrapeBtn && !scrapeBtn.disabled) {
        scrapeBtn.click();
      }
    }, 'Scrape current page');

    // Tab navigation shortcuts
    this.registerShortcut('ctrl+1', () => {
      this.switchToTab('scrape');
    }, 'Switch to Scrape tab');

    this.registerShortcut('ctrl+2', () => {
      this.switchToTab('send');
    }, 'Switch to Send tab');

    this.registerShortcut('ctrl+3', () => {
      this.switchToTab('setup');
    }, 'Switch to Setup tab');

    // Accessibility shortcuts
    this.registerShortcut('ctrl+shift+h', () => {
      this.toggleHighContrastMode();
    }, 'Toggle high contrast mode');

    this.registerShortcut('ctrl+shift+k', () => {
      this.showKeyboardShortcuts();
    }, 'Show keyboard shortcuts help');

    // Focus management
    this.registerShortcut('ctrl+shift+f', () => {
      this.focusFirstElement();
    }, 'Focus first interactive element');
  }

  /**
   * Get shortcut key string from keyboard event
   * @param {KeyboardEvent} e - Keyboard event
   * @returns {string} Shortcut key string
   */
  getShortcutKey(e) {
    const parts = [];
    
    if (e.ctrlKey) parts.push('ctrl');
    if (e.altKey) parts.push('alt');
    if (e.shiftKey) parts.push('shift');
    if (e.metaKey) parts.push('meta');
    
    const key = e.key.toLowerCase();
    if (key !== 'control' && key !== 'alt' && key !== 'shift' && key !== 'meta') {
      parts.push(key);
    }
    
    return parts.join('+');
  }

  /**
   * Switch to specified tab
   * @param {string} tabName - Tab name to switch to
   */
  switchToTab(tabName) {
    if (typeof document === 'undefined') return;
    
    const tabButton = document.querySelector(`[data-tab="${tabName}"]`);
    if (tabButton) {
      tabButton.click();
      tabButton.focus();
      this.announceToScreenReader(`Switched to ${tabName} tab`);
    }
  }

  /**
   * Setup screen reader support
   */
  setupScreenReaderSupport() {
    if (typeof document === 'undefined' || typeof window === 'undefined') {
      console.log('AccessibilityManager: Skipping screen reader setup in test environment');
      return;
    }
    
    // Create live region for announcements
    this.createLiveRegion();
    
    // Add ARIA labels to elements missing them
    this.addMissingAriaLabels();
    
    // Setup progress announcements
    this.setupProgressAnnouncements();
  }

  /**
   * Create live region for screen reader announcements
   */
  createLiveRegion() {
    if (typeof document === 'undefined') return;
    
    const liveRegion = document.createElement('div');
    liveRegion.id = 'accessibility-live-region';
    liveRegion.setAttribute('aria-live', 'polite');
    liveRegion.setAttribute('aria-atomic', 'true');
    liveRegion.style.cssText = `
      position: absolute;
      left: -10000px;
      width: 1px;
      height: 1px;
      overflow: hidden;
    `;
    
    document.body.appendChild(liveRegion);
    this.liveRegion = liveRegion;
  }

  /**
   * Announce message to screen readers
   * @param {string} message - Message to announce
   * @param {string} priority - Priority level ('polite' or 'assertive')
   */
  announceToScreenReader(message, priority = 'polite') {
    if (!this.liveRegion) return;
    
    this.liveRegion.setAttribute('aria-live', priority);
    this.liveRegion.textContent = message;
    
    // Clear after announcement
    setTimeout(() => {
      this.liveRegion.textContent = '';
    }, 1000);
    
    // Keep announcement history
    this.announcements.push({
      message,
      priority,
      timestamp: new Date().toISOString()
    });
    
    // Limit history size
    if (this.announcements.length > 50) {
      this.announcements = this.announcements.slice(-25);
    }
  }

  /**
   * Add missing ARIA labels to elements
   */
  addMissingAriaLabels() {
    if (typeof document === 'undefined') return;
    
    // Add labels to buttons without accessible names
    const buttons = document.querySelectorAll('button:not([aria-label]):not([aria-labelledby])');
    buttons.forEach(button => {
      const text = button.textContent.trim();
      const icon = button.querySelector('.btn-icon');
      
      if (!text && icon) {
        // Button with only icon - add aria-label based on context
        const ariaLabel = this.generateAriaLabelForIconButton(button);
        if (ariaLabel) {
          button.setAttribute('aria-label', ariaLabel);
        }
      } else if (text) {
        // Ensure button has proper accessible name
        button.setAttribute('aria-label', text);
      }
    });

    // Add labels to form inputs without labels
    const inputs = document.querySelectorAll('input:not([aria-label]):not([aria-labelledby])');
    inputs.forEach(input => {
      const label = document.querySelector(`label[for="${input.id}"]`);
      if (!label && input.placeholder) {
        input.setAttribute('aria-label', input.placeholder);
      }
    });

    // Add roles to elements that need them
    const tabButtons = document.querySelectorAll('.tab-btn');
    tabButtons.forEach(button => {
      button.setAttribute('role', 'tab');
      button.setAttribute('aria-selected', button.classList.contains('active'));
    });

    const tabPanels = document.querySelectorAll('.tab-panel');
    tabPanels.forEach(panel => {
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-hidden', !panel.classList.contains('active'));
    });
  }

  /**
   * Generate ARIA label for icon-only buttons
   * @param {HTMLElement} button - Button element
   * @returns {string|null} Generated ARIA label
   */
  generateAriaLabelForIconButton(button) {
    const icon = button.querySelector('.btn-icon');
    if (!icon) return null;
    
    const iconText = icon.textContent.trim();
    const buttonId = button.id;
    const buttonClass = button.className;
    
    // Map common icons to labels
    const iconLabels = {
      '🔍': 'Search',
      '📧': 'Email',
      '⚙️': 'Settings',
      '📥': 'Export',
      '📁': 'Import',
      '🗑️': 'Delete',
      '💾': 'Save',
      '🔄': 'Reset',
      '×': 'Close',
      '⏸️': 'Pause',
      '▶️': 'Resume',
      '❌': 'Cancel'
    };
    
    if (iconLabels[iconText]) {
      return iconLabels[iconText];
    }
    
    // Generate label based on context
    if (buttonId.includes('scrape')) return 'Scrape emails';
    if (buttonId.includes('send')) return 'Send emails';
    if (buttonId.includes('export')) return 'Export data';
    if (buttonId.includes('import')) return 'Import data';
    if (buttonId.includes('clear')) return 'Clear data';
    if (buttonId.includes('save')) return 'Save';
    if (buttonId.includes('close')) return 'Close';
    
    return null;
  }

  /**
   * Setup progress announcements for screen readers
   */
  setupProgressAnnouncements() {
    if (typeof window === 'undefined') return;
    
    // Listen for progress events
    window.addEventListener('bulkmailProgress', (event) => {
      const progress = event.detail;
      
      // Announce significant progress milestones
      if (progress.progress && progress.progress.percentage) {
        const percentage = progress.progress.percentage;
        
        if (percentage === 25 || percentage === 50 || percentage === 75 || percentage === 100) {
          const message = percentage === 100 
            ? `${progress.title} completed`
            : `${progress.title} ${percentage}% complete`;
          
          this.announceToScreenReader(message);
        }
      }
    });

    // Listen for success events
    window.addEventListener('bulkmailSuccess', (event) => {
      const success = event.detail;
      this.announceToScreenReader(success.message, 'assertive');
    });

    // Listen for error events
    window.addEventListener('bulkmailError', (event) => {
      const error = event.detail;
      this.announceToScreenReader(`Error: ${error.message}`, 'assertive');
    });
  }

  /**
   * Setup high contrast mode support
   */
  setupHighContrastMode() {
    if (typeof window === 'undefined') return;
    
    // Check for system preference
    if (window.matchMedia && window.matchMedia('(prefers-contrast: high)').matches) {
      this.enableHighContrastMode();
    }

    // Listen for system preference changes
    if (window.matchMedia) {
      window.matchMedia('(prefers-contrast: high)').addEventListener('change', (e) => {
        if (e.matches) {
          this.enableHighContrastMode();
        } else {
          this.disableHighContrastMode();
        }
      });
    }

    // Check for saved preference
    chrome.storage.local.get(['accessibility_high_contrast']).then(result => {
      if (result.accessibility_high_contrast) {
        this.enableHighContrastMode();
      }
    });
  }

  /**
   * Enable high contrast mode
   */
  enableHighContrastMode() {
    if (typeof document === 'undefined') return;
    
    document.body.classList.add('high-contrast');
    chrome.storage.local.set({ accessibility_high_contrast: true });
    this.announceToScreenReader('High contrast mode enabled');
  }

  /**
   * Disable high contrast mode
   */
  disableHighContrastMode() {
    if (typeof document === 'undefined') return;
    
    document.body.classList.remove('high-contrast');
    chrome.storage.local.set({ accessibility_high_contrast: false });
    this.announceToScreenReader('High contrast mode disabled');
  }

  /**
   * Toggle high contrast mode
   */
  toggleHighContrastMode() {
    if (typeof document === 'undefined') return;
    
    if (document.body.classList.contains('high-contrast')) {
      this.disableHighContrastMode();
    } else {
      this.enableHighContrastMode();
    }
  }

  /**
   * Setup focus management
   */
  setupFocusManagement() {
    if (typeof document === 'undefined') return;
    
    // Track focus for better management
    document.addEventListener('focusin', (e) => {
      this.lastFocusedElement = e.target;
    });

    // Handle modal focus trapping
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Tab' && this.focusTrap) {
        this.handleTabInModal(e);
      }
    });
  }

  /**
   * Create focus trap for modal dialogs
   * @param {HTMLElement} modal - Modal element
   */
  createFocusTrap(modal) {
    const focusableElements = modal.querySelectorAll(this.focusableElements.join(', '));
    const firstElement = focusableElements[0];
    const lastElement = focusableElements[focusableElements.length - 1];

    this.focusTrap = {
      modal,
      firstElement,
      lastElement,
      previousFocus: this.lastFocusedElement
    };

    // Focus first element
    if (firstElement) {
      firstElement.focus();
    }

    // Add ARIA attributes
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('role', 'dialog');
  }

  /**
   * Remove focus trap
   */
  removeFocusTrap() {
    if (this.focusTrap) {
      // Restore previous focus
      if (this.focusTrap.previousFocus) {
        this.focusTrap.previousFocus.focus();
      }

      this.focusTrap = null;
    }
  }

  /**
   * Handle tab navigation in modal
   * @param {KeyboardEvent} e - Keyboard event
   */
  handleTabInModal(e) {
    if (!this.focusTrap) return;

    const { firstElement, lastElement } = this.focusTrap;

    if (e.shiftKey) {
      // Shift + Tab
      if (document.activeElement === firstElement) {
        e.preventDefault();
        lastElement.focus();
      }
    } else {
      // Tab
      if (document.activeElement === lastElement) {
        e.preventDefault();
        firstElement.focus();
      }
    }
  }

  /**
   * Handle escape key press
   * @param {KeyboardEvent} e - Keyboard event
   */
  handleEscapeKey(e) {
    // Close modals
    const openModal = document.querySelector('.modal[style*="display: flex"], .modal[style*="display: block"]');
    if (openModal) {
      const closeButton = openModal.querySelector('.modal-close');
      if (closeButton) {
        closeButton.click();
      }
      return;
    }

    // Close dropdowns or other overlays
    const openDropdown = document.querySelector('.dropdown.open');
    if (openDropdown) {
      openDropdown.classList.remove('open');
      return;
    }
  }

  /**
   * Handle arrow key navigation in lists
   * @param {KeyboardEvent} e - Keyboard event
   */
  handleArrowNavigation(e) {
    const target = e.target;
    
    // Handle list navigation
    if (target.matches('.email-item, .backup-item, .clear-option')) {
      const container = target.closest('.email-list, .backup-list, .clear-options');
      if (!container) return;

      const items = Array.from(container.children);
      const currentIndex = items.indexOf(target);
      let nextIndex;

      switch (e.key) {
        case 'ArrowUp':
          nextIndex = currentIndex > 0 ? currentIndex - 1 : items.length - 1;
          break;
        case 'ArrowDown':
          nextIndex = currentIndex < items.length - 1 ? currentIndex + 1 : 0;
          break;
        default:
          return;
      }

      e.preventDefault();
      const nextItem = items[nextIndex];
      if (nextItem) {
        nextItem.focus();
        nextItem.scrollIntoView({ block: 'nearest' });
      }
    }
  }

  /**
   * Focus first interactive element
   */
  focusFirstElement() {
    const firstFocusable = document.querySelector(this.focusableElements.join(', '));
    if (firstFocusable) {
      firstFocusable.focus();
      this.announceToScreenReader('Focused first interactive element');
    }
  }

  /**
   * Show keyboard shortcuts help
   */
  showKeyboardShortcuts() {
    const shortcuts = Array.from(this.keyboardShortcuts.entries())
      .map(([key, shortcut]) => `${key.toUpperCase()}: ${shortcut.description}`)
      .join('\n');

    const helpText = `Keyboard Shortcuts:\n\n${shortcuts}`;
    
    // Create accessible help dialog
    const helpDialog = document.createElement('div');
    helpDialog.className = 'keyboard-shortcuts-help';
    helpDialog.setAttribute('role', 'dialog');
    helpDialog.setAttribute('aria-labelledby', 'shortcuts-title');
    helpDialog.innerHTML = `
      <div class="help-content">
        <h2 id="shortcuts-title">Keyboard Shortcuts</h2>
        <pre>${helpText}</pre>
        <button class="btn btn-primary" onclick="this.closest('.keyboard-shortcuts-help').remove()">
          Close (Escape)
        </button>
      </div>
    `;

    document.body.appendChild(helpDialog);
    this.createFocusTrap(helpDialog);

    // Auto-remove on escape
    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        helpDialog.remove();
        this.removeFocusTrap();
        document.removeEventListener('keydown', handleEscape);
      }
    };
    document.addEventListener('keydown', handleEscape);
  }

  /**
   * Validate accessibility compliance
   * @returns {Object} Accessibility audit results
   */
  auditAccessibility() {
    const issues = [];
    const warnings = [];
    const passed = [];

    // Check for missing alt text on images
    const images = document.querySelectorAll('img:not([alt])');
    if (images.length > 0) {
      issues.push(`${images.length} images missing alt text`);
    } else {
      passed.push('All images have alt text');
    }

    // Check for buttons without accessible names
    const unnamedButtons = document.querySelectorAll('button:not([aria-label]):not([aria-labelledby])');
    const unnamedButtonsWithoutText = Array.from(unnamedButtons).filter(btn => !btn.textContent.trim());
    if (unnamedButtonsWithoutText.length > 0) {
      issues.push(`${unnamedButtonsWithoutText.length} buttons without accessible names`);
    } else {
      passed.push('All buttons have accessible names');
    }

    // Check for form inputs without labels
    const unlabeledInputs = document.querySelectorAll('input:not([aria-label]):not([aria-labelledby])');
    const unlabeledInputsWithoutLabels = Array.from(unlabeledInputs).filter(input => {
      return !document.querySelector(`label[for="${input.id}"]`);
    });
    if (unlabeledInputsWithoutLabels.length > 0) {
      issues.push(`${unlabeledInputsWithoutLabels.length} form inputs without labels`);
    } else {
      passed.push('All form inputs have labels');
    }

    // Check color contrast (basic check)
    const lowContrastElements = this.checkColorContrast();
    if (lowContrastElements.length > 0) {
      warnings.push(`${lowContrastElements.length} elements may have low color contrast`);
    } else {
      passed.push('Color contrast appears adequate');
    }

    // Check for keyboard accessibility
    const nonKeyboardAccessible = document.querySelectorAll('[onclick]:not(button):not(a):not([tabindex])');
    if (nonKeyboardAccessible.length > 0) {
      issues.push(`${nonKeyboardAccessible.length} clickable elements not keyboard accessible`);
    } else {
      passed.push('All interactive elements are keyboard accessible');
    }

    return {
      issues,
      warnings,
      passed,
      score: Math.round((passed.length / (passed.length + issues.length + warnings.length)) * 100)
    };
  }

  /**
   * Basic color contrast check
   * @returns {Array} Elements with potential contrast issues
   */
  checkColorContrast() {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return [];
    }
    
    const lowContrastElements = [];
    
    // This is a simplified check - in production, you'd use a proper contrast calculation
    const textElements = document.querySelectorAll('p, span, div, button, a, label');
    
    textElements.forEach(element => {
      const styles = window.getComputedStyle(element);
      const color = styles.color;
      const backgroundColor = styles.backgroundColor;
      
      // Simple heuristic - check for light text on light background or dark on dark
      if (this.isLowContrast(color, backgroundColor)) {
        lowContrastElements.push(element);
      }
    });
    
    return lowContrastElements;
  }

  /**
   * Simple contrast check (heuristic)
   * @param {string} color - Text color
   * @param {string} backgroundColor - Background color
   * @returns {boolean} Whether contrast might be low
   */
  isLowContrast(color, backgroundColor) {
    // This is a very basic check - real implementation would calculate actual contrast ratios
    const colorLightness = this.getColorLightness(color);
    const bgLightness = this.getColorLightness(backgroundColor);
    
    return Math.abs(colorLightness - bgLightness) < 0.3;
  }

  /**
   * Get approximate lightness of a color
   * @param {string} color - CSS color value
   * @returns {number} Lightness value (0-1)
   */
  getColorLightness(color) {
    // Very simplified - real implementation would parse RGB values properly
    if (color.includes('rgb')) {
      const matches = color.match(/\d+/g);
      if (matches && matches.length >= 3) {
        const r = parseInt(matches[0]) / 255;
        const g = parseInt(matches[1]) / 255;
        const b = parseInt(matches[2]) / 255;
        return (r + g + b) / 3;
      }
    }
    
    // Default assumption for named colors
    const lightColors = ['white', 'lightgray', 'silver', 'yellow', 'cyan', 'magenta'];
    const darkColors = ['black', 'darkgray', 'gray', 'navy', 'maroon', 'green'];
    
    if (lightColors.some(c => color.includes(c))) return 0.8;
    if (darkColors.some(c => color.includes(c))) return 0.2;
    
    return 0.5; // Default middle value
  }
}

// Create global accessibility manager instance
const globalAccessibilityManager = new AccessibilityManager();

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = AccessibilityManager;
} else if (typeof window !== 'undefined') {
  window.AccessibilityManager = AccessibilityManager;
  window.globalAccessibilityManager = globalAccessibilityManager;
}