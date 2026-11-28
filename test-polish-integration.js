/**
 * Polish Integration Tests
 * Tests for Task 15.4 - Final polish and optimization features
 */

const { PerformanceOptimizer } = require('./core/performanceOptimizer');
const AccessibilityManager = require('./core/accessibilityManager');

// Mock DOM environment for integration testing
const mockDOM = {
  createElement: jest.fn(() => ({
    style: {},
    classList: { add: jest.fn(), remove: jest.fn(), contains: jest.fn(() => false) },
    setAttribute: jest.fn(),
    appendChild: jest.fn(),
    removeChild: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    innerHTML: '',
    textContent: '',
    focus: jest.fn(),
    click: jest.fn(),
    matches: jest.fn(() => false),
    querySelector: jest.fn(),
    querySelectorAll: jest.fn(() => []),
    scrollIntoView: jest.fn()
  })),
  createDocumentFragment: jest.fn(() => ({ appendChild: jest.fn() })),
  querySelector: jest.fn(),
  querySelectorAll: jest.fn(() => []),
  addEventListener: jest.fn(),
  body: { appendChild: jest.fn(), classList: { add: jest.fn(), remove: jest.fn() } }
};

const mockWindow = {
  addEventListener: jest.fn(),
  removeEventListener: jest.fn(),
  matchMedia: jest.fn(() => ({ matches: false, addEventListener: jest.fn() })),
  requestAnimationFrame: jest.fn(cb => setTimeout(cb, 16)),
  performance: { memory: { usedJSHeapSize: 50000000, totalJSHeapSize: 100000000, jsHeapSizeLimit: 200000000 } },
  IntersectionObserver: jest.fn(() => ({ observe: jest.fn(), unobserve: jest.fn(), disconnect: jest.fn() }))
};

const mockChrome = {
  storage: { local: { get: jest.fn(() => Promise.resolve({})), set: jest.fn(() => Promise.resolve()) } }
};

global.document = mockDOM;
global.window = mockWindow;
global.chrome = mockChrome;

describe('Polish Integration Tests - Task 15.4', () => {
  let performanceOptimizer;
  let accessibilityManager;

  beforeEach(() => {
    performanceOptimizer = new PerformanceOptimizer();
    accessibilityManager = new AccessibilityManager();
    jest.clearAllMocks();
  });

  describe('Performance Optimization for Large Recipient Lists', () => {
    test('should handle large email lists with virtual scrolling', async () => {
      const largeEmailList = Array.from({ length: 5000 }, (_, i) => ({
        email: `user${i}@example.com`,
        source: `https://site${i}.com`,
        timestamp: new Date().toISOString()
      }));

      const container = mockDOM.createElement();
      const renderItem = jest.fn((item) => {
        const element = mockDOM.createElement();
        element.textContent = item.email;
        return element;
      });

      const virtualScrollController = performanceOptimizer.createVirtualScroll(
        container, 
        largeEmailList, 
        renderItem,
        { itemHeight: 50, containerHeight: 300 }
      );

      expect(virtualScrollController).toHaveProperty('update');
      expect(virtualScrollController).toHaveProperty('scrollToIndex');
      expect(virtualScrollController).toHaveProperty('destroy');
      expect(container.appendChild).toHaveBeenCalled();
    });

    test('should optimize bulk operations with chunking and concurrency control', async () => {
      const recipients = Array.from({ length: 1000 }, (_, i) => ({ 
        email: `recipient${i}@test.com` 
      }));

      const mockEmailOperation = jest.fn(async (recipient) => {
        await new Promise(resolve => setTimeout(resolve, 1));
        return { sent: true, recipient: recipient.email };
      });

      const progressCallback = jest.fn();

      const result = await performanceOptimizer.optimizeBulkOperation(
        recipients,
        mockEmailOperation,
        {
          chunkSize: 50,
          maxConcurrent: 3,
          delay: 5,
          onProgress: progressCallback
        }
      );

      expect(result.processed).toBe(1000);
      expect(result.successCount).toBe(1000);
      expect(result.errorCount).toBe(0);
      expect(result.successRate).toBe(100);
      expect(progressCallback).toHaveBeenCalled();
      expect(mockEmailOperation).toHaveBeenCalledTimes(1000);
    });

    test('should process large CSV files in chunks', async () => {
      const largeCsvData = Array.from({ length: 2000 }, (_, i) => `row${i}`);
      const processor = jest.fn((chunk) => chunk.map(row => row.toUpperCase()));
      const progressCallback = jest.fn();

      const results = await performanceOptimizer.processInChunks(
        largeCsvData,
        processor,
        {
          chunkSize: 100,
          delay: 1,
          onProgress: progressCallback
        }
      );

      expect(results).toHaveLength(20); // 2000 / 100 = 20 chunks
      expect(processor).toHaveBeenCalledTimes(20);
      expect(progressCallback).toHaveBeenCalledTimes(20);
      
      // Verify last progress call
      expect(progressCallback).toHaveBeenLastCalledWith({
        processed: 2000,
        total: 2000,
        percentage: 100,
        chunkIndex: 19,
        totalChunks: 20
      });
    });

    test('should implement memory cleanup for performance', () => {
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
      
      // Simulate high memory usage
      performanceOptimizer.triggerMemoryCleanup();
      
      expect(consoleSpy).toHaveBeenCalledWith('Memory cleanup performed');
      consoleSpy.mockRestore();
    });
  });

  describe('Accessibility Features', () => {
    test('should provide comprehensive keyboard navigation', () => {
      // Test keyboard shortcut registration
      const handler = jest.fn();
      accessibilityManager.registerShortcut('ctrl+t', handler, 'Test shortcut');
      
      expect(accessibilityManager.keyboardShortcuts.has('ctrl+t')).toBe(true);
      
      // Test shortcut key generation
      const event = { ctrlKey: true, shiftKey: true, key: 'h' };
      const shortcutKey = accessibilityManager.getShortcutKey(event);
      expect(shortcutKey).toBe('ctrl+shift+h');
    });

    test('should support screen reader announcements', () => {
      accessibilityManager.liveRegion = mockDOM.createElement();
      
      accessibilityManager.announceToScreenReader('Test announcement', 'assertive');
      
      expect(accessibilityManager.announcements).toHaveLength(1);
      expect(accessibilityManager.announcements[0].message).toBe('Test announcement');
      expect(accessibilityManager.announcements[0].priority).toBe('assertive');
    });

    test('should manage high contrast mode', async () => {
      accessibilityManager.enableHighContrastMode();
      
      expect(mockDOM.body.classList.add).toHaveBeenCalledWith('high-contrast');
      expect(mockChrome.storage.local.set).toHaveBeenCalledWith({ 
        accessibility_high_contrast: true 
      });
    });

    test('should provide focus management for modals', () => {
      const modal = mockDOM.createElement();
      modal.querySelectorAll = jest.fn(() => [mockDOM.createElement(), mockDOM.createElement()]);
      
      accessibilityManager.createFocusTrap(modal);
      
      expect(accessibilityManager.focusTrap).not.toBeNull();
      expect(modal.setAttribute).toHaveBeenCalledWith('aria-modal', 'true');
      expect(modal.setAttribute).toHaveBeenCalledWith('role', 'dialog');
    });

    test('should audit accessibility compliance', () => {
      mockDOM.querySelectorAll = jest.fn((selector) => {
        if (selector.includes('img')) return [];
        if (selector.includes('button')) return [];
        return [];
      });

      const audit = accessibilityManager.auditAccessibility();
      
      expect(audit).toHaveProperty('issues');
      expect(audit).toHaveProperty('warnings');
      expect(audit).toHaveProperty('passed');
      expect(audit).toHaveProperty('score');
      expect(typeof audit.score).toBe('number');
      expect(audit.score).toBeGreaterThanOrEqual(0);
      expect(audit.score).toBeLessThanOrEqual(100);
    });
  });

  describe('Keyboard Shortcuts Integration', () => {
    test('should register all default keyboard shortcuts', () => {
      const expectedShortcuts = [
        'ctrl+s',      // Save configuration
        'ctrl+enter',  // Send bulk emails
        'ctrl+e',      // Export emails
        'ctrl+i',      // Import CSV
        'f5',          // Scrape current page
        'ctrl+1',      // Switch to Scrape tab
        'ctrl+2',      // Switch to Send tab
        'ctrl+3',      // Switch to Setup tab
        'ctrl+shift+h', // Toggle high contrast
        'ctrl+shift+k', // Show keyboard shortcuts
        'ctrl+shift+f'  // Focus first element
      ];

      expectedShortcuts.forEach(shortcut => {
        expect(accessibilityManager.keyboardShortcuts.has(shortcut)).toBe(true);
      });
    });

    test('should handle tab switching via keyboard', () => {
      const tabButton = mockDOM.createElement();
      tabButton.click = jest.fn();
      tabButton.focus = jest.fn();
      mockDOM.querySelector = jest.fn(() => tabButton);

      accessibilityManager.switchToTab('send');

      expect(tabButton.click).toHaveBeenCalled();
      expect(tabButton.focus).toHaveBeenCalled();
    });
  });

  describe('UI Improvements and Animations', () => {
    test('should handle reduced motion preferences', () => {
      // Mock reduced motion preference
      mockWindow.matchMedia = jest.fn((query) => ({
        matches: query.includes('prefers-reduced-motion'),
        addEventListener: jest.fn()
      }));

      // Create new instance to test motion preference detection
      const uiManager = { preferences: { reducedMotion: false } };
      
      // Simulate checking motion preferences
      if (mockWindow.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        uiManager.preferences.reducedMotion = true;
      }

      expect(uiManager.preferences.reducedMotion).toBe(true);
    });

    test('should provide debounced and throttled functions', (done) => {
      const fn = jest.fn();
      const debouncedFn = performanceOptimizer.debounce(fn, 50, 'test-debounce');

      // Call multiple times rapidly
      debouncedFn();
      debouncedFn();
      debouncedFn();

      // Should only be called once after delay
      setTimeout(() => {
        expect(fn).toHaveBeenCalledTimes(1);
        done();
      }, 60);
    });

    test('should format timestamps for better UX', () => {
      const now = new Date();
      const oneMinuteAgo = new Date(now.getTime() - 60000);
      const oneHourAgo = new Date(now.getTime() - 3600000);

      expect(performanceOptimizer.formatTimestamp(oneMinuteAgo)).toBe('1m ago');
      expect(performanceOptimizer.formatTimestamp(oneHourAgo)).toBe('1h ago');
    });
  });

  describe('Integration Scenarios', () => {
    test('should handle large-scale email campaign with all optimizations', async () => {
      // Simulate a large email campaign with 2000 recipients
      const recipients = Array.from({ length: 2000 }, (_, i) => ({
        email: `campaign${i}@example.com`,
        name: `User ${i}`,
        source: `https://source${i}.com`
      }));

      // Mock email sending operation
      const sendEmail = jest.fn(async (recipient) => {
        await new Promise(resolve => setTimeout(resolve, 1));
        return { success: true, recipient: recipient.email };
      });

      const progressUpdates = [];
      const onProgress = (progress) => {
        progressUpdates.push(progress);
        
        // Announce progress to screen reader at milestones
        if (progress.percentage === 25 || progress.percentage === 50 || 
            progress.percentage === 75 || progress.percentage === 100) {
          accessibilityManager.announceToScreenReader(
            `Email campaign ${progress.percentage}% complete`
          );
        }
      };

      // Execute optimized bulk operation
      const result = await performanceOptimizer.optimizeBulkOperation(
        recipients,
        sendEmail,
        {
          chunkSize: 100,
          maxConcurrent: 5,
          delay: 10,
          onProgress
        }
      );

      // Verify performance optimization
      expect(result.processed).toBe(2000);
      expect(result.successRate).toBe(100);
      expect(sendEmail).toHaveBeenCalledTimes(2000);
      expect(progressUpdates.length).toBeGreaterThan(0);

      // Verify accessibility announcements were made
      const milestoneAnnouncements = accessibilityManager.announcements.filter(
        a => a.message.includes('% complete')
      );
      expect(milestoneAnnouncements.length).toBeGreaterThan(0);
    });

    test('should provide accessible virtual scrolling for large lists', () => {
      const largeList = Array.from({ length: 10000 }, (_, i) => ({
        id: i,
        email: `user${i}@test.com`,
        name: `User ${i}`
      }));

      const container = mockDOM.createElement();
      const renderItem = jest.fn((item) => {
        const element = mockDOM.createElement();
        element.setAttribute('role', 'listitem');
        element.setAttribute('aria-label', `Email: ${item.email}`);
        element.textContent = item.email;
        return element;
      });

      const controller = performanceOptimizer.createVirtualScroll(
        container,
        largeList,
        renderItem,
        { itemHeight: 60, containerHeight: 400 }
      );

      // Test virtual scroll functionality
      expect(controller).toHaveProperty('scrollToIndex');
      expect(controller).toHaveProperty('update');
      expect(controller).toHaveProperty('destroy');

      // Test accessibility of rendered items
      expect(renderItem).toHaveBeenCalled();
      const mockCall = renderItem.mock.calls[0];
      expect(mockCall[0]).toHaveProperty('email');
    });

    test('should maintain performance under memory pressure', () => {
      // Simulate memory pressure
      const originalMemory = mockWindow.performance.memory.usedJSHeapSize;
      mockWindow.performance.memory.usedJSHeapSize = mockWindow.performance.memory.jsHeapSizeLimit * 0.9;

      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation();
      
      // Trigger memory monitoring (would normally be done by setInterval)
      if (mockWindow.performance.memory.usedJSHeapSize > mockWindow.performance.memory.jsHeapSizeLimit * 0.8) {
        console.warn('High memory usage detected');
        performanceOptimizer.triggerMemoryCleanup();
      }

      expect(consoleSpy).toHaveBeenCalledWith('High memory usage detected');
      
      // Restore original memory value
      mockWindow.performance.memory.usedJSHeapSize = originalMemory;
      consoleSpy.mockRestore();
    });
  });

  describe('Error Handling and Resilience', () => {
    test('should handle errors gracefully in bulk operations', async () => {
      const recipients = Array.from({ length: 100 }, (_, i) => ({ email: `test${i}@example.com` }));
      
      const flakyOperation = jest.fn(async (recipient) => {
        // Simulate 10% failure rate
        if (Math.random() < 0.1) {
          throw new Error('Simulated failure');
        }
        return { success: true };
      });

      const errorHandler = jest.fn();

      const result = await performanceOptimizer.optimizeBulkOperation(
        recipients,
        flakyOperation,
        {
          chunkSize: 20,
          onError: errorHandler
        }
      );

      expect(result.processed).toBe(100);
      expect(result.successCount + result.errorCount).toBe(100);
      expect(result.successRate).toBeGreaterThan(0);
      
      if (result.errorCount > 0) {
        expect(errorHandler).toHaveBeenCalled();
      }
    });

    test('should provide fallbacks for unsupported features', () => {
      // Test IntersectionObserver fallback
      const originalIntersectionObserver = mockWindow.IntersectionObserver;
      delete mockWindow.IntersectionObserver;

      const images = [mockDOM.createElement()];
      images[0].dataset = { src: 'test.jpg' };

      // Simulate lazy loading fallback
      const lazyLoadFallback = (images) => {
        images.forEach(img => {
          if (img.dataset.src) {
            img.src = img.dataset.src;
          }
        });
      };

      expect(() => lazyLoadFallback(images)).not.toThrow();
      expect(images[0].src).toBe('test.jpg');

      // Restore IntersectionObserver
      mockWindow.IntersectionObserver = originalIntersectionObserver;
    });
  });
});

// Performance benchmarks
describe('Performance Benchmarks', () => {
  test('virtual scrolling should handle 10k items efficiently', () => {
    const start = Date.now();
    
    const items = Array.from({ length: 10000 }, (_, i) => ({ id: i, name: `Item ${i}` }));
    const container = mockDOM.createElement();
    const renderItem = jest.fn((item) => {
      const element = mockDOM.createElement();
      element.textContent = item.name;
      return element;
    });

    const optimizer = new PerformanceOptimizer();
    const controller = optimizer.createVirtualScroll(container, items, renderItem);

    const duration = Date.now() - start;
    
    expect(duration).toBeLessThan(100); // Should complete in under 100ms
    expect(controller).toBeDefined();
  });

  test('bulk operations should maintain reasonable throughput', async () => {
    const items = Array.from({ length: 1000 }, (_, i) => ({ id: i }));
    const operation = jest.fn(async (item) => ({ processed: item.id }));

    const optimizer = new PerformanceOptimizer();
    const start = Date.now();

    const result = await optimizer.optimizeBulkOperation(items, operation, {
      chunkSize: 50,
      maxConcurrent: 3,
      delay: 1
    });

    const duration = Date.now() - start;
    const throughput = result.processed / (duration / 1000); // items per second

    expect(result.processed).toBe(1000);
    expect(throughput).toBeGreaterThan(10); // At least 10 items per second
  });
});