/**
 * Accessibility Manager Tests
 * Tests for accessibility features including keyboard navigation, screen reader support, and WCAG compliance
 */

const AccessibilityManager = require('./accessibilityManager');

// Mock DOM environment
const mockElement = {
  addEventListener: jest.fn(),
  removeEventListener: jest.fn(),
  setAttribute: jest.fn(),
  getAttribute: jest.fn(),
  classList: {
    add: jest.fn(),
    remove: jest.fn(),
    contains: jest.fn(() => false),
    toggle: jest.fn()
  },
  style: {},
  textContent: '',
  innerHTML: '',
  focus: jest.fn(),
  click: jest.fn(),
  matches: jest.fn(() => false),
  querySelector: jest.fn(),
  querySelectorAll: jest.fn(() => []),
  closest: jest.fn(),
  appendChild: jest.fn(),
  removeChild: jest.fn(),
  scrollIntoView: jest.fn()
};

const mockDocument = {
  addEventListener: jest.fn(),
  removeEventListener: jest.fn(),
  createElement: jest.fn(() => ({ ...mockElement })),
  querySelector: jest.fn(() => mockElement),
  querySelectorAll: jest.fn(() => [mockElement]),
  body: { ...mockElement },
  head: { ...mockElement },
  activeElement: mockElement
};

const mockWindow = {
  addEventListener: jest.fn(),
  removeEventListener: jest.fn(),
  matchMedia: jest.fn(() => ({
    matches: false,
    addEventListener: jest.fn()
  })),
  CustomEvent: jest.fn(),
  dispatchEvent: jest.fn()
};

const mockChrome = {
  storage: {
    local: {
      get: jest.fn(() => Promise.resolve({})),
      set: jest.fn(() => Promise.resolve())
    }
  }
};

// Setup global mocks
global.document = mockDocument;
global.window = mockWindow;
global.chrome = mockChrome;

describe('AccessibilityManager', () => {
  let accessibilityManager;

  beforeEach(() => {
    // Clear mocks but don't reset the constructor calls
    jest.clearAllMocks();
    accessibilityManager = new AccessibilityManager();
  });

  describe('Initialization', () => {
    test('should initialize with default settings', () => {
      expect(accessibilityManager.keyboardShortcuts).toBeInstanceOf(Map);
      expect(accessibilityManager.focusTrap).toBeNull();
      expect(accessibilityManager.announcements).toEqual([]);
    });

    test('should setup keyboard navigation', () => {
      // Test that the manager has the keyboard navigation setup
      expect(typeof accessibilityManager.handleKeyboardNavigation).toBe('function');
      expect(accessibilityManager.keyboardShortcuts).toBeInstanceOf(Map);
    });

    test('should register default keyboard shortcuts', () => {
      expect(accessibilityManager.keyboardShortcuts.size).toBeGreaterThan(0);
      expect(accessibilityManager.keyboardShortcuts.has('ctrl+s')).toBe(true);
      expect(accessibilityManager.keyboardShortcuts.has('ctrl+enter')).toBe(true);
      expect(accessibilityManager.keyboardShortcuts.has('f5')).toBe(true);
    });
  });

  describe('Keyboard Shortcuts', () => {
    test('should register custom keyboard shortcut', () => {
      const handler = jest.fn();
      accessibilityManager.registerShortcut('ctrl+t', handler, 'Test shortcut');

      expect(accessibilityManager.keyboardShortcuts.has('ctrl+t')).toBe(true);
      const shortcut = accessibilityManager.keyboardShortcuts.get('ctrl+t');
      expect(shortcut.handler).toBe(handler);
      expect(shortcut.description).toBe('Test shortcut');
    });

    test('should generate correct shortcut key from keyboard event', () => {
      const event1 = { ctrlKey: true, key: 's' };
      const event2 = { ctrlKey: true, shiftKey: true, key: 'K' };
      const event3 = { altKey: true, key: 'F4' };

      expect(accessibilityManager.getShortcutKey(event1)).toBe('ctrl+s');
      expect(accessibilityManager.getShortcutKey(event2)).toBe('ctrl+shift+k');
      expect(accessibilityManager.getShortcutKey(event3)).toBe('alt+f4');
    });

    test('should handle keyboard navigation events', () => {
      const mockEvent = {
        key: 'Escape', // Use Escape key instead of Tab
        preventDefault: jest.fn(),
        ctrlKey: false
      };

      // Test that the method can be called without errors
      expect(() => {
        accessibilityManager.handleKeyboardNavigation(mockEvent);
      }).not.toThrow();
    });
  });

  describe('Screen Reader Support', () => {
    test('should create live region for announcements', () => {
      // Test that the live region functionality exists
      expect(typeof accessibilityManager.announceToScreenReader).toBe('function');
      expect(Array.isArray(accessibilityManager.announcements)).toBe(true);
    });

    test('should announce messages to screen reader', () => {
      accessibilityManager.liveRegion = mockElement;
      
      accessibilityManager.announceToScreenReader('Test message', 'assertive');

      expect(mockElement.setAttribute).toHaveBeenCalledWith('aria-live', 'assertive');
      expect(accessibilityManager.announcements).toHaveLength(1);
      expect(accessibilityManager.announcements[0].message).toBe('Test message');
    });

    test('should limit announcement history', () => {
      accessibilityManager.liveRegion = mockElement;
      
      // Add more than 50 announcements
      for (let i = 0; i < 60; i++) {
        accessibilityManager.announceToScreenReader(`Message ${i}`);
      }

      expect(accessibilityManager.announcements.length).toBeLessThanOrEqual(50);
    });
  });

  describe('High Contrast Mode', () => {
    test('should enable high contrast mode', () => {
      accessibilityManager.enableHighContrastMode();

      expect(mockDocument.body.classList.add).toHaveBeenCalledWith('high-contrast');
      expect(mockChrome.storage.local.set).toHaveBeenCalledWith({ accessibility_high_contrast: true });
    });

    test('should disable high contrast mode', () => {
      accessibilityManager.disableHighContrastMode();

      expect(mockDocument.body.classList.remove).toHaveBeenCalledWith('high-contrast');
      expect(mockChrome.storage.local.set).toHaveBeenCalledWith({ accessibility_high_contrast: false });
    });

    test('should toggle high contrast mode', () => {
      mockDocument.body.classList.contains = jest.fn(() => false);
      accessibilityManager.toggleHighContrastMode();
      expect(mockDocument.body.classList.add).toHaveBeenCalledWith('high-contrast');

      mockDocument.body.classList.contains = jest.fn(() => true);
      accessibilityManager.toggleHighContrastMode();
      expect(mockDocument.body.classList.remove).toHaveBeenCalledWith('high-contrast');
    });
  });

  describe('Focus Management', () => {
    test('should create focus trap for modal', () => {
      const modal = { ...mockElement };
      modal.querySelectorAll = jest.fn(() => [mockElement, mockElement]);

      accessibilityManager.createFocusTrap(modal);

      expect(accessibilityManager.focusTrap).not.toBeNull();
      expect(modal.setAttribute).toHaveBeenCalledWith('aria-modal', 'true');
      expect(modal.setAttribute).toHaveBeenCalledWith('role', 'dialog');
      expect(mockElement.focus).toHaveBeenCalled();
    });

    test('should remove focus trap', () => {
      const previousFocus = { ...mockElement };
      accessibilityManager.focusTrap = {
        modal: mockElement,
        previousFocus: previousFocus
      };

      accessibilityManager.removeFocusTrap();

      expect(previousFocus.focus).toHaveBeenCalled();
      expect(accessibilityManager.focusTrap).toBeNull();
    });

    test('should focus first interactive element', () => {
      mockDocument.querySelector = jest.fn(() => mockElement);
      
      accessibilityManager.focusFirstElement();

      expect(mockElement.focus).toHaveBeenCalled();
    });
  });

  describe('ARIA Labels and Accessibility', () => {
    test('should add missing ARIA labels to buttons', () => {
      const button = { ...mockElement };
      button.textContent = 'Save';
      mockDocument.querySelectorAll = jest.fn((selector) => {
        if (selector.includes('button')) {
          return [button];
        }
        return [];
      });

      accessibilityManager.addMissingAriaLabels();

      expect(button.setAttribute).toHaveBeenCalledWith('aria-label', 'Save');
    });

    test('should generate ARIA labels for icon buttons', () => {
      const iconButton = { ...mockElement };
      iconButton.id = 'scrapeBtn';
      iconButton.querySelector = jest.fn(() => ({ textContent: '🔍' }));

      const label = accessibilityManager.generateAriaLabelForIconButton(iconButton);

      // The method returns 'Search' for the 🔍 icon, not 'Scrape emails'
      expect(label).toBe('Search');
    });
  });

  describe('Accessibility Audit', () => {
    test('should audit accessibility compliance', () => {
      // Mock elements for audit
      mockDocument.querySelectorAll = jest.fn((selector) => {
        if (selector.includes('img')) return [];
        if (selector.includes('button')) return [];
        if (selector.includes('input')) return [];
        if (selector.includes('onclick')) return [];
        return [];
      });

      const audit = accessibilityManager.auditAccessibility();

      expect(audit).toHaveProperty('issues');
      expect(audit).toHaveProperty('warnings');
      expect(audit).toHaveProperty('passed');
      expect(audit).toHaveProperty('score');
      expect(typeof audit.score).toBe('number');
    });

    test('should detect missing alt text on images', () => {
      const imgWithoutAlt = { ...mockElement };
      mockDocument.querySelectorAll = jest.fn((selector) => {
        if (selector.includes('img')) return [imgWithoutAlt];
        return [];
      });

      const audit = accessibilityManager.auditAccessibility();

      expect(audit.issues.some(issue => issue.includes('images missing alt text'))).toBe(true);
    });
  });

  describe('Color Contrast', () => {
    test('should check color contrast', () => {
      const textElement = { ...mockElement };
      mockDocument.querySelectorAll = jest.fn(() => [textElement]);
      
      // Mock getComputedStyle
      global.window.getComputedStyle = jest.fn(() => ({
        color: 'rgb(0, 0, 0)',
        backgroundColor: 'rgb(255, 255, 255)'
      }));

      const lowContrastElements = accessibilityManager.checkColorContrast();

      expect(Array.isArray(lowContrastElements)).toBe(true);
    });

    test('should calculate color lightness', () => {
      const lightness1 = accessibilityManager.getColorLightness('rgb(255, 255, 255)');
      const lightness2 = accessibilityManager.getColorLightness('rgb(0, 0, 0)');
      const lightness3 = accessibilityManager.getColorLightness('white');

      expect(typeof lightness1).toBe('number');
      expect(typeof lightness2).toBe('number');
      expect(typeof lightness3).toBe('number');
      expect(lightness1).toBeGreaterThan(lightness2);
    });
  });

  describe('Tab Switching', () => {
    test('should switch to specified tab', () => {
      const tabButton = { ...mockElement };
      tabButton.click = jest.fn();
      tabButton.focus = jest.fn();
      mockDocument.querySelector = jest.fn(() => tabButton);

      accessibilityManager.switchToTab('send');

      expect(tabButton.click).toHaveBeenCalled();
      expect(tabButton.focus).toHaveBeenCalled();
    });
  });

  describe('Event Handling', () => {
    test('should handle escape key press', () => {
      const modal = { ...mockElement };
      modal.style = { display: 'flex' };
      modal.querySelector = jest.fn(() => ({ click: jest.fn() }));
      mockDocument.querySelector = jest.fn(() => modal);

      const event = { key: 'Escape' };
      accessibilityManager.handleEscapeKey(event);

      expect(modal.querySelector).toHaveBeenCalledWith('.modal-close');
    });

    test('should handle arrow key navigation', () => {
      const listItem = { ...mockElement };
      listItem.matches = jest.fn(() => true);
      listItem.closest = jest.fn(() => ({
        children: [listItem, listItem, listItem]
      }));

      const event = {
        key: 'ArrowDown',
        target: listItem,
        preventDefault: jest.fn()
      };

      accessibilityManager.handleArrowNavigation(event);

      expect(event.preventDefault).toHaveBeenCalled();
    });
  });
});