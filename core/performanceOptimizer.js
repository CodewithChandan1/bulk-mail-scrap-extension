/**
 * Performance Optimizer - Handles performance optimization for large data sets
 * Provides virtual scrolling, chunking, and memory management
 */
class PerformanceOptimizer {
  constructor() {
    this.CHUNK_SIZE = 100;
    this.VIRTUAL_SCROLL_BUFFER = 10;
    this.DEBOUNCE_DELAY = 300;
    this.THROTTLE_DELAY = 16; // ~60fps
    
    this.observers = new Map();
    this.debounceTimers = new Map();
    this.throttleTimers = new Map();
    
    this.init();
  }

  /**
   * Initialize performance optimizer
   */
  init() {
    console.log('PerformanceOptimizer initialized');
    this.setupMemoryMonitoring();
  }

  /**
   * Setup memory monitoring for performance tracking
   */
  setupMemoryMonitoring() {
    if (typeof performance !== 'undefined' && performance.memory) {
      setInterval(() => {
        const memory = performance.memory;
        const memoryUsage = {
          used: Math.round(memory.usedJSHeapSize / 1024 / 1024),
          total: Math.round(memory.totalJSHeapSize / 1024 / 1024),
          limit: Math.round(memory.jsHeapSizeLimit / 1024 / 1024)
        };
        
        // Warn if memory usage is high
        if (memoryUsage.used > memoryUsage.limit * 0.8) {
          console.warn('High memory usage detected:', memoryUsage);
          this.triggerMemoryCleanup();
        }
      }, 30000); // Check every 30 seconds
    }
  }

  /**
   * Create virtual scrolling for large lists
   * @param {HTMLElement} container - Container element
   * @param {Array} items - Array of items to display
   * @param {Function} renderItem - Function to render each item
   * @param {Object} options - Configuration options
   * @returns {Object} Virtual scroll controller
   */
  createVirtualScroll(container, items, renderItem, options = {}) {
    const config = {
      itemHeight: options.itemHeight || 50,
      containerHeight: options.containerHeight || 300,
      buffer: options.buffer || this.VIRTUAL_SCROLL_BUFFER,
      ...options
    };

    const visibleCount = Math.ceil(config.containerHeight / config.itemHeight);
    const totalHeight = items.length * config.itemHeight;
    
    // Create virtual scroll structure
    const scrollContainer = document.createElement('div');
    scrollContainer.style.cssText = `
      height: ${config.containerHeight}px;
      overflow-y: auto;
      position: relative;
    `;
    
    const contentContainer = document.createElement('div');
    contentContainer.style.cssText = `
      height: ${totalHeight}px;
      position: relative;
    `;
    
    const visibleContainer = document.createElement('div');
    visibleContainer.style.cssText = `
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
    `;
    
    contentContainer.appendChild(visibleContainer);
    scrollContainer.appendChild(contentContainer);
    container.appendChild(scrollContainer);

    let startIndex = 0;
    let endIndex = Math.min(visibleCount + config.buffer, items.length);

    const renderVisibleItems = () => {
      const fragment = document.createDocumentFragment();
      
      for (let i = startIndex; i < endIndex; i++) {
        const item = items[i];
        const itemElement = renderItem(item, i);
        itemElement.style.cssText = `
          position: absolute;
          top: ${i * config.itemHeight}px;
          left: 0;
          right: 0;
          height: ${config.itemHeight}px;
        `;
        fragment.appendChild(itemElement);
      }
      
      visibleContainer.innerHTML = '';
      visibleContainer.appendChild(fragment);
    };

    const updateVisibleRange = this.throttle(() => {
      const scrollTop = scrollContainer.scrollTop;
      const newStartIndex = Math.max(0, Math.floor(scrollTop / config.itemHeight) - config.buffer);
      const newEndIndex = Math.min(items.length, newStartIndex + visibleCount + (config.buffer * 2));
      
      if (newStartIndex !== startIndex || newEndIndex !== endIndex) {
        startIndex = newStartIndex;
        endIndex = newEndIndex;
        renderVisibleItems();
      }
    }, this.THROTTLE_DELAY);

    scrollContainer.addEventListener('scroll', updateVisibleRange);
    
    // Initial render
    renderVisibleItems();

    return {
      container: scrollContainer,
      update: (newItems) => {
        items = newItems;
        const newTotalHeight = items.length * config.itemHeight;
        contentContainer.style.height = `${newTotalHeight}px`;
        endIndex = Math.min(visibleCount + config.buffer, items.length);
        renderVisibleItems();
      },
      scrollToIndex: (index) => {
        const scrollTop = index * config.itemHeight;
        scrollContainer.scrollTop = scrollTop;
      },
      destroy: () => {
        scrollContainer.removeEventListener('scroll', updateVisibleRange);
        container.removeChild(scrollContainer);
      }
    };
  }

  /**
   * Process large arrays in chunks to prevent UI blocking
   * @param {Array} array - Array to process
   * @param {Function} processor - Function to process each chunk
   * @param {Object} options - Configuration options
   * @returns {Promise} Promise that resolves when processing is complete
   */
  async processInChunks(array, processor, options = {}) {
    const chunkSize = options.chunkSize || this.CHUNK_SIZE;
    const delay = options.delay || 1;
    const onProgress = options.onProgress || null;
    
    const results = [];
    const totalChunks = Math.ceil(array.length / chunkSize);
    
    for (let i = 0; i < array.length; i += chunkSize) {
      const chunk = array.slice(i, i + chunkSize);
      const chunkIndex = Math.floor(i / chunkSize);
      
      try {
        const chunkResult = await processor(chunk, chunkIndex);
        results.push(chunkResult);
        
        // Report progress
        if (onProgress) {
          onProgress({
            processed: i + chunk.length,
            total: array.length,
            percentage: Math.round(((i + chunk.length) / array.length) * 100),
            chunkIndex: chunkIndex,
            totalChunks: totalChunks
          });
        }
        
        // Allow UI to update
        if (delay > 0) {
          await this.sleep(delay);
        }
      } catch (error) {
        console.error(`Error processing chunk ${chunkIndex}:`, error);
        throw error;
      }
    }
    
    return results;
  }

  /**
   * Optimize DOM operations by batching them
   * @param {Function} operations - Function containing DOM operations
   * @returns {*} Result of operations
   */
  batchDOMOperations(operations) {
    return new Promise((resolve) => {
      requestAnimationFrame(() => {
        const result = operations();
        resolve(result);
      });
    });
  }

  /**
   * Lazy load images with intersection observer
   * @param {NodeList|Array} images - Images to lazy load
   * @param {Object} options - Configuration options
   */
  lazyLoadImages(images, options = {}) {
    if (!('IntersectionObserver' in window)) {
      // Fallback for browsers without IntersectionObserver
      images.forEach(img => {
        if (img.dataset.src) {
          img.src = img.dataset.src;
        }
      });
      return;
    }

    const config = {
      rootMargin: options.rootMargin || '50px',
      threshold: options.threshold || 0.1,
      ...options
    };

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const img = entry.target;
          if (img.dataset.src) {
            img.src = img.dataset.src;
            img.classList.remove('lazy');
            observer.unobserve(img);
          }
        }
      });
    }, config);

    images.forEach(img => {
      observer.observe(img);
    });

    return observer;
  }

  /**
   * Debounce function calls
   * @param {Function} func - Function to debounce
   * @param {number} delay - Delay in milliseconds
   * @param {string} key - Unique key for this debounce
   * @returns {Function} Debounced function
   */
  debounce(func, delay = this.DEBOUNCE_DELAY, key = 'default') {
    return (...args) => {
      const existingTimer = this.debounceTimers.get(key);
      if (existingTimer) {
        clearTimeout(existingTimer);
      }
      
      const timer = setTimeout(() => {
        func.apply(this, args);
        this.debounceTimers.delete(key);
      }, delay);
      
      this.debounceTimers.set(key, timer);
    };
  }

  /**
   * Throttle function calls
   * @param {Function} func - Function to throttle
   * @param {number} delay - Delay in milliseconds
   * @param {string} key - Unique key for this throttle
   * @returns {Function} Throttled function
   */
  throttle(func, delay = this.THROTTLE_DELAY, key = 'default') {
    return (...args) => {
      const existingTimer = this.throttleTimers.get(key);
      if (existingTimer) {
        return;
      }
      
      func.apply(this, args);
      
      const timer = setTimeout(() => {
        this.throttleTimers.delete(key);
      }, delay);
      
      this.throttleTimers.set(key, timer);
    };
  }

  /**
   * Optimize email list rendering for large datasets
   * @param {HTMLElement} container - Container element
   * @param {Array} emails - Array of email objects
   * @returns {Object} Optimized list controller
   */
  optimizeEmailList(container, emails) {
    const renderEmailItem = (email, index) => {
      const item = document.createElement('div');
      item.className = 'email-item';
      item.innerHTML = `
        <div class="email-content">
          <div class="email-address">${this.escapeHtml(email.email)}</div>
          <div class="email-source">${this.escapeHtml(email.source || 'Unknown')}</div>
          <div class="email-timestamp">${this.formatTimestamp(email.timestamp)}</div>
        </div>
        <div class="email-actions">
          <button class="btn-icon" data-action="remove" data-index="${index}" title="Remove">×</button>
        </div>
      `;
      return item;
    };

    const virtualScroll = this.createVirtualScroll(container, emails, renderEmailItem, {
      itemHeight: 60,
      containerHeight: 300,
      buffer: 5
    });

    // Add event delegation for actions
    virtualScroll.container.addEventListener('click', (e) => {
      if (e.target.dataset.action === 'remove') {
        const index = parseInt(e.target.dataset.index);
        emails.splice(index, 1);
        virtualScroll.update(emails);
        
        // Dispatch custom event
        container.dispatchEvent(new CustomEvent('emailRemoved', {
          detail: { index, email: emails[index] }
        }));
      }
    });

    return virtualScroll;
  }

  /**
   * Optimize bulk operations with progress tracking
   * @param {Array} items - Items to process
   * @param {Function} operation - Operation to perform on each item
   * @param {Object} options - Configuration options
   * @returns {Promise} Promise with results
   */
  async optimizeBulkOperation(items, operation, options = {}) {
    const config = {
      chunkSize: options.chunkSize || 50,
      delay: options.delay || 10,
      maxConcurrent: options.maxConcurrent || 3,
      onProgress: options.onProgress || null,
      onError: options.onError || null,
      ...options
    };

    const results = [];
    const errors = [];
    let processed = 0;

    const processChunk = async (chunk) => {
      const chunkResults = [];
      
      for (const item of chunk) {
        try {
          const result = await operation(item);
          chunkResults.push({ success: true, result, item });
        } catch (error) {
          chunkResults.push({ success: false, error, item });
          errors.push({ error, item });
          
          if (config.onError) {
            config.onError(error, item);
          }
        }
        
        processed++;
        
        if (config.onProgress) {
          config.onProgress({
            processed,
            total: items.length,
            percentage: Math.round((processed / items.length) * 100),
            errors: errors.length,
            successRate: processed > 0 ? Math.round(((processed - errors.length) / processed) * 100) : 100
          });
        }
      }
      
      return chunkResults;
    };

    // Process in chunks with concurrency control
    const chunks = [];
    for (let i = 0; i < items.length; i += config.chunkSize) {
      chunks.push(items.slice(i, i + config.chunkSize));
    }

    const semaphore = new Semaphore(config.maxConcurrent);
    const chunkPromises = chunks.map(chunk => 
      semaphore.acquire().then(async (release) => {
        try {
          const result = await processChunk(chunk);
          await this.sleep(config.delay);
          return result;
        } finally {
          release();
        }
      })
    );

    const chunkResults = await Promise.all(chunkPromises);
    
    // Flatten results
    chunkResults.forEach(chunkResult => {
      results.push(...chunkResult);
    });

    return {
      results,
      errors,
      processed,
      successCount: processed - errors.length,
      errorCount: errors.length,
      successRate: processed > 0 ? Math.round(((processed - errors.length) / processed) * 100) : 100
    };
  }

  /**
   * Memory cleanup and garbage collection hints
   */
  triggerMemoryCleanup() {
    // Clear debounce and throttle timers
    this.debounceTimers.forEach(timer => clearTimeout(timer));
    this.throttleTimers.forEach(timer => clearTimeout(timer));
    this.debounceTimers.clear();
    this.throttleTimers.clear();

    // Clear observers
    this.observers.forEach(observer => {
      if (observer.disconnect) {
        observer.disconnect();
      }
    });
    this.observers.clear();

    // Force garbage collection if available
    if (typeof window !== 'undefined' && window.gc) {
      window.gc();
    }

    console.log('Memory cleanup performed');
  }

  /**
   * Utility: Sleep function
   * @param {number} ms - Milliseconds to sleep
   * @returns {Promise} Promise that resolves after delay
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Utility: Escape HTML to prevent XSS
   * @param {string} text - Text to escape
   * @returns {string} Escaped text
   */
  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  /**
   * Utility: Format timestamp for display
   * @param {string|Date} timestamp - Timestamp to format
   * @returns {string} Formatted timestamp
   */
  formatTimestamp(timestamp) {
    if (!timestamp) return '';
    
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    
    return date.toLocaleDateString();
  }
}

/**
 * Semaphore for controlling concurrency
 */
class Semaphore {
  constructor(maxConcurrent) {
    this.maxConcurrent = maxConcurrent;
    this.current = 0;
    this.queue = [];
  }

  async acquire() {
    return new Promise((resolve) => {
      if (this.current < this.maxConcurrent) {
        this.current++;
        resolve(() => this.release());
      } else {
        this.queue.push(() => {
          this.current++;
          resolve(() => this.release());
        });
      }
    });
  }

  release() {
    this.current--;
    if (this.queue.length > 0) {
      const next = this.queue.shift();
      next();
    }
  }
}

// Create global performance optimizer instance
const globalPerformanceOptimizer = new PerformanceOptimizer();

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { PerformanceOptimizer, Semaphore };
} else if (typeof window !== 'undefined') {
  window.PerformanceOptimizer = PerformanceOptimizer;
  window.Semaphore = Semaphore;
  window.globalPerformanceOptimizer = globalPerformanceOptimizer;
}