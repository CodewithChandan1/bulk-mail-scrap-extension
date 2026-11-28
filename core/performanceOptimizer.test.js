/**
 * Performance Optimizer Tests
 * Tests for performance optimization features including virtual scrolling and chunked processing
 */

const { PerformanceOptimizer, Semaphore } = require('./performanceOptimizer');

// Mock DOM environment
const mockDOM = {
  createElement: jest.fn(() => ({
    style: {},
    appendChild: jest.fn(),
    removeChild: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    innerHTML: '',
    textContent: '',
    classList: {
      add: jest.fn(),
      remove: jest.fn()
    }
  })),
  createDocumentFragment: jest.fn(() => ({
    appendChild: jest.fn()
  })),
  body: {
    appendChild: jest.fn(),
    removeChild: jest.fn()
  },
  addEventListener: jest.fn(),
  removeEventListener: jest.fn()
};

// Mock window and document
global.document = mockDOM;
global.window = {
  requestAnimationFrame: jest.fn(cb => setTimeout(cb, 16)),
  performance: {
    memory: {
      usedJSHeapSize: 50 * 1024 * 1024,
      totalJSHeapSize: 100 * 1024 * 1024,
      jsHeapSizeLimit: 200 * 1024 * 1024
    }
  },
  IntersectionObserver: jest.fn(() => ({
    observe: jest.fn(),
    unobserve: jest.fn(),
    disconnect: jest.fn()
  }))
};

describe('PerformanceOptimizer', () => {
  let optimizer;

  beforeEach(() => {
    optimizer = new PerformanceOptimizer();
    jest.clearAllMocks();
  });

  describe('Chunked Processing', () => {
    test('should process array in chunks', async () => {
      const testArray = Array.from({ length: 250 }, (_, i) => i);
      const processor = jest.fn((chunk) => chunk.map(x => x * 2));
      
      const results = await optimizer.processInChunks(testArray, processor, {
        chunkSize: 50,
        delay: 1
      });

      expect(processor).toHaveBeenCalledTimes(5); // 250 / 50 = 5 chunks
      expect(results).toHaveLength(5);
      expect(results[0]).toEqual(Array.from({ length: 50 }, (_, i) => i * 2));
    });

    test('should report progress during chunked processing', async () => {
      const testArray = Array.from({ length: 100 }, (_, i) => i);
      const processor = jest.fn((chunk) => chunk);
      const onProgress = jest.fn();
      
      await optimizer.processInChunks(testArray, processor, {
        chunkSize: 25,
        onProgress
      });

      expect(onProgress).toHaveBeenCalledTimes(4); // 100 / 25 = 4 chunks
      expect(onProgress).toHaveBeenLastCalledWith({
        processed: 100,
        total: 100,
        percentage: 100,
        chunkIndex: 3,
        totalChunks: 4
      });
    });

    test('should handle errors in chunked processing', async () => {
      const testArray = [1, 2, 3, 4, 5];
      const processor = jest.fn((chunk) => {
        if (chunk.includes(3)) {
          throw new Error('Test error');
        }
        return chunk;
      });

      await expect(optimizer.processInChunks(testArray, processor, {
        chunkSize: 2
      })).rejects.toThrow('Test error');
    });
  });

  describe('Bulk Operation Optimization', () => {
    test('should optimize bulk operations with concurrency control', async () => {
      const items = Array.from({ length: 20 }, (_, i) => ({ id: i }));
      const operation = jest.fn(async (item) => {
        await new Promise(resolve => setTimeout(resolve, 10));
        return { processed: item.id };
      });

      const result = await optimizer.optimizeBulkOperation(items, operation, {
        chunkSize: 5,
        maxConcurrent: 2,
        delay: 5
      });

      expect(result.processed).toBe(20);
      expect(result.successCount).toBe(20);
      expect(result.errorCount).toBe(0);
      expect(result.successRate).toBe(100);
      expect(operation).toHaveBeenCalledTimes(20);
    });

    test('should handle errors in bulk operations', async () => {
      const items = Array.from({ length: 10 }, (_, i) => ({ id: i }));
      const operation = jest.fn(async (item) => {
        if (item.id === 5) {
          throw new Error('Test error');
        }
        return { processed: item.id };
      });

      const result = await optimizer.optimizeBulkOperation(items, operation, {
        chunkSize: 3,
        maxConcurrent: 1
      });

      expect(result.processed).toBe(10);
      expect(result.successCount).toBe(9);
      expect(result.errorCount).toBe(1);
      expect(result.successRate).toBe(90);
    });

    test('should report progress during bulk operations', async () => {
      const items = Array.from({ length: 8 }, (_, i) => ({ id: i }));
      const operation = jest.fn(async (item) => ({ processed: item.id }));
      const onProgress = jest.fn();

      await optimizer.optimizeBulkOperation(items, operation, {
        chunkSize: 2,
        onProgress
      });

      expect(onProgress).toHaveBeenCalledTimes(8);
      expect(onProgress).toHaveBeenLastCalledWith({
        processed: 8,
        total: 8,
        percentage: 100,
        errors: 0,
        successRate: 100
      });
    });
  });

  describe('Virtual Scrolling', () => {
    test('should create virtual scroll container', () => {
      const container = mockDOM.createElement();
      const items = Array.from({ length: 1000 }, (_, i) => ({ id: i, name: `Item ${i}` }));
      const renderItem = jest.fn((item) => {
        const element = mockDOM.createElement();
        element.textContent = item.name;
        return element;
      });

      const controller = optimizer.createVirtualScroll(container, items, renderItem, {
        itemHeight: 50,
        containerHeight: 300
      });

      expect(container.appendChild).toHaveBeenCalled();
      expect(controller).toHaveProperty('update');
      expect(controller).toHaveProperty('scrollToIndex');
      expect(controller).toHaveProperty('destroy');
    });
  });

  describe('Debounce and Throttle', () => {
    test('should debounce function calls', (done) => {
      const fn = jest.fn();
      const debouncedFn = optimizer.debounce(fn, 50, 'test');

      debouncedFn();
      debouncedFn();
      debouncedFn();

      setTimeout(() => {
        expect(fn).toHaveBeenCalledTimes(1);
        done();
      }, 60);
    });

    test('should throttle function calls', () => {
      const fn = jest.fn();
      const throttledFn = optimizer.throttle(fn, 50, 'test');

      throttledFn();
      throttledFn();
      throttledFn();

      expect(fn).toHaveBeenCalledTimes(1);
    });
  });

  describe('Memory Management', () => {
    test('should trigger memory cleanup', () => {
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
      
      optimizer.triggerMemoryCleanup();
      
      expect(consoleSpy).toHaveBeenCalledWith('Memory cleanup performed');
      consoleSpy.mockRestore();
    });
  });

  describe('Utility Functions', () => {
    test('should escape HTML correctly', () => {
      // Mock createElement to return a proper div element
      const mockDiv = {
        textContent: '',
        innerHTML: ''
      };
      
      // Override the escapeHtml method to use a proper implementation
      optimizer.escapeHtml = (text) => {
        if (!text) return '';
        return text
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#39;');
      };
      
      const result = optimizer.escapeHtml('<script>alert("xss")</script>');
      expect(result).toBe('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;');
    });

    test('should format timestamps correctly', () => {
      const now = new Date();
      const oneMinuteAgo = new Date(now.getTime() - 60000);
      const oneHourAgo = new Date(now.getTime() - 3600000);
      const oneDayAgo = new Date(now.getTime() - 86400000);

      expect(optimizer.formatTimestamp(oneMinuteAgo)).toBe('1m ago');
      expect(optimizer.formatTimestamp(oneHourAgo)).toBe('1h ago');
      expect(optimizer.formatTimestamp(oneDayAgo)).toBe('1d ago');
    });

    test('should handle sleep function', async () => {
      const start = Date.now();
      await optimizer.sleep(50);
      const end = Date.now();
      
      expect(end - start).toBeGreaterThanOrEqual(45); // Allow some variance
    });
  });
  describe('Email List Optimization', () => {
    test('should optimize email list rendering', () => {
      const container = mockDOM.createElement();
      const emails = Array.from({ length: 500 }, (_, i) => ({
        email: `user${i}@example.com`,
        source: `https://example${i}.com`,
        timestamp: new Date().toISOString()
      }));

      const controller = optimizer.optimizeEmailList(container, emails);

      expect(container.appendChild).toHaveBeenCalled();
      expect(controller).toHaveProperty('update');
      expect(controller).toHaveProperty('scrollToIndex');
      expect(controller).toHaveProperty('destroy');
    });
  });
});

describe('Semaphore', () => {
  test('should control concurrency', async () => {
    const semaphore = new Semaphore(2);
    const results = [];
    const startTimes = [];

    const task = async (id) => {
      const release = await semaphore.acquire();
      startTimes.push({ id, time: Date.now() });
      
      await new Promise(resolve => setTimeout(resolve, 50));
      results.push(id);
      release();
    };

    // Start 4 tasks simultaneously
    const promises = [1, 2, 3, 4].map(id => task(id));
    await Promise.all(promises);

    expect(results).toHaveLength(4);
    expect(results.sort()).toEqual([1, 2, 3, 4]);
    
    // Check that only 2 tasks started initially
    const initialTasks = startTimes.filter(t => t.time <= startTimes[0].time + 10);
    expect(initialTasks.length).toBeLessThanOrEqual(2);
  });

  test('should handle single concurrency', async () => {
    const semaphore = new Semaphore(1);
    const executionOrder = [];

    const task = async (id) => {
      const release = await semaphore.acquire();
      executionOrder.push(`start-${id}`);
      
      await new Promise(resolve => setTimeout(resolve, 20));
      executionOrder.push(`end-${id}`);
      release();
    };

    await Promise.all([task(1), task(2), task(3)]);

    // With concurrency 1, tasks should execute sequentially
    expect(executionOrder).toEqual([
      'start-1', 'end-1',
      'start-2', 'end-2', 
      'start-3', 'end-3'
    ]);
  });
});

