/**
 * Error Handler - Centralized error handling and user feedback system
 * Provides user-friendly error messages and logging capabilities
 */
class ErrorHandler {
  constructor() {
    this.errorLog = [];
    this.maxLogSize = 100;
    this.errorCategories = {
      NETWORK: 'network',
      VALIDATION: 'validation',
      AUTHENTICATION: 'authentication',
      PERMISSION: 'permission',
      STORAGE: 'storage',
      RATE_LIMIT: 'rate_limit',
      ATTACHMENT: 'attachment',
      TEMPLATE: 'template',
      UNKNOWN: 'unknown'
    };
    
    this.setupGlobalErrorHandlers();
  }

  /**
   * Setup global error handlers
   */
  setupGlobalErrorHandlers() {
    // Handle unhandled promise rejections
    if (typeof window !== 'undefined') {
      window.addEventListener('unhandledrejection', (event) => {
        this.handleError(event.reason, 'Unhandled Promise Rejection');
        event.preventDefault();
      });
      
      // Handle general JavaScript errors
      window.addEventListener('error', (event) => {
        this.handleError(event.error, 'JavaScript Error');
      });
    }
  }

  /**
   * Main error handling method
   * @param {Error|string} error - Error object or message
   * @param {string} context - Context where error occurred
   * @param {Object} metadata - Additional error metadata
   * @returns {Object} Processed error information
   */
  handleError(error, context = 'Unknown', metadata = {}) {
    try {
      const processedError = this.processError(error, context, metadata);
      
      // Log the error
      this.logError(processedError);
      
      // Show user-friendly message if needed
      if (processedError.showToUser) {
        this.showUserError(processedError);
      }
      
      return processedError;
    } catch (handlingError) {
      console.error('Error in error handler:', handlingError);
      return this.createFallbackError(error, context);
    }
  }

  /**
   * Process and categorize error
   * @param {Error|string} error - Raw error
   * @param {string} context - Error context
   * @param {Object} metadata - Additional metadata
   * @returns {Object} Processed error object
   */
  processError(error, context, metadata) {
    const errorObj = {
      id: this.generateErrorId(),
      timestamp: new Date().toISOString(),
      context: context,
      originalError: error,
      metadata: metadata
    };

    // Extract error message
    if (error instanceof Error) {
      errorObj.message = error.message;
      errorObj.stack = error.stack;
      errorObj.name = error.name;
    } else if (typeof error === 'string') {
      errorObj.message = error;
    } else {
      errorObj.message = 'Unknown error occurred';
    }

    // Categorize error
    errorObj.category = this.categorizeError(errorObj.message, context);
    
    // Generate user-friendly message
    errorObj.userMessage = this.generateUserMessage(errorObj);
    
    // Determine if error should be shown to user
    errorObj.showToUser = this.shouldShowToUser(errorObj);
    
    // Add suggested actions
    errorObj.suggestedActions = this.getSuggestedActions(errorObj);
    
    // Determine severity
    errorObj.severity = this.determineSeverity(errorObj);

    return errorObj;
  }

  /**
   * Categorize error based on message and context
   * @param {string} message - Error message
   * @param {string} context - Error context
   * @returns {string} Error category
   */
  categorizeError(message, context) {
    const lowerMessage = message.toLowerCase();
    const lowerContext = context.toLowerCase();

    // Network errors
    if (lowerMessage.includes('network') || 
        lowerMessage.includes('fetch') || 
        lowerMessage.includes('timeout') ||
        lowerMessage.includes('connection')) {
      return this.errorCategories.NETWORK;
    }

    // Authentication errors
    if (lowerMessage.includes('auth') || 
        lowerMessage.includes('unauthorized') || 
        lowerMessage.includes('credentials') ||
        lowerMessage.includes('login')) {
      return this.errorCategories.AUTHENTICATION;
    }

    // Validation errors
    if (lowerMessage.includes('invalid') || 
        lowerMessage.includes('validation') || 
        lowerMessage.includes('format') ||
        lowerMessage.includes('required')) {
      return this.errorCategories.VALIDATION;
    }

    // Permission errors
    if (lowerMessage.includes('permission') || 
        lowerMessage.includes('denied') || 
        lowerMessage.includes('forbidden')) {
      return this.errorCategories.PERMISSION;
    }

    // Storage errors
    if (lowerMessage.includes('storage') || 
        lowerMessage.includes('quota') || 
        lowerContext.includes('storage')) {
      return this.errorCategories.STORAGE;
    }

    // Rate limiting errors
    if (lowerMessage.includes('rate limit') || 
        lowerMessage.includes('too many') || 
        lowerMessage.includes('429')) {
      return this.errorCategories.RATE_LIMIT;
    }

    // Attachment errors
    if (lowerMessage.includes('attachment') || 
        lowerMessage.includes('file') || 
        lowerMessage.includes('upload')) {
      return this.errorCategories.ATTACHMENT;
    }

    // Template errors
    if (lowerMessage.includes('template') || 
        lowerContext.includes('template')) {
      return this.errorCategories.TEMPLATE;
    }

    return this.errorCategories.UNKNOWN;
  }

  /**
   * Generate user-friendly error message
   * @param {Object} errorObj - Processed error object
   * @returns {string} User-friendly message
   */
  generateUserMessage(errorObj) {
    const category = errorObj.category;
    const originalMessage = errorObj.message;

    const userMessages = {
      [this.errorCategories.NETWORK]: 'Network connection issue. Please check your internet connection and try again.',
      [this.errorCategories.AUTHENTICATION]: 'Authentication failed. Please check your EmailJS credentials in the Setup tab.',
      [this.errorCategories.VALIDATION]: 'Invalid input detected. Please check your data and try again.',
      [this.errorCategories.PERMISSION]: 'Permission denied. The extension may need additional permissions.',
      [this.errorCategories.STORAGE]: 'Storage issue encountered. Your browser storage may be full.',
      [this.errorCategories.RATE_LIMIT]: 'Rate limit exceeded. Please wait a moment before trying again.',
      [this.errorCategories.ATTACHMENT]: 'File attachment issue. Please check the file size and format.',
      [this.errorCategories.TEMPLATE]: 'Email template error. Please check your template format.',
      [this.errorCategories.UNKNOWN]: 'An unexpected error occurred. Please try again.'
    };

    // Try to provide more specific messages for common errors
    if (originalMessage.includes('EmailJS not configured')) {
      return 'EmailJS is not configured. Please set up your EmailJS credentials in the Setup tab.';
    }
    
    if (originalMessage.includes('No recipients')) {
      return 'No recipients selected. Please scrape emails or import a CSV file first.';
    }
    
    if (originalMessage.includes('Template')) {
      return 'Email template is incomplete. Please fill in the subject and message fields.';
    }

    return userMessages[category] || userMessages[this.errorCategories.UNKNOWN];
  }

  /**
   * Determine if error should be shown to user
   * @param {Object} errorObj - Processed error object
   * @returns {boolean} Whether to show to user
   */
  shouldShowToUser(errorObj) {
    // Always show validation and authentication errors
    if (errorObj.category === this.errorCategories.VALIDATION ||
        errorObj.category === this.errorCategories.AUTHENTICATION) {
      return true;
    }

    // Show network errors for user actions
    if (errorObj.category === this.errorCategories.NETWORK &&
        errorObj.context.includes('user')) {
      return true;
    }

    // Show rate limit errors
    if (errorObj.category === this.errorCategories.RATE_LIMIT) {
      return true;
    }

    // Don't show internal/system errors
    if (errorObj.context.includes('internal') ||
        errorObj.context.includes('system')) {
      return false;
    }

    return true;
  }

  /**
   * Get suggested actions for error
   * @param {Object} errorObj - Processed error object
   * @returns {Array} Array of suggested actions
   */
  getSuggestedActions(errorObj) {
    const actions = [];
    const category = errorObj.category;

    switch (category) {
      case this.errorCategories.NETWORK:
        actions.push('Check your internet connection');
        actions.push('Try again in a few moments');
        actions.push('Refresh the page if the issue persists');
        break;

      case this.errorCategories.AUTHENTICATION:
        actions.push('Verify your EmailJS credentials in the Setup tab');
        actions.push('Check if your EmailJS service is active');
        actions.push('Test your configuration');
        break;

      case this.errorCategories.VALIDATION:
        actions.push('Check all required fields are filled');
        actions.push('Verify email addresses are in correct format');
        actions.push('Review your input data');
        break;

      case this.errorCategories.RATE_LIMIT:
        actions.push('Wait a few minutes before trying again');
        actions.push('Reduce the number of emails per batch');
        actions.push('Increase the delay between emails');
        break;

      case this.errorCategories.STORAGE:
        actions.push('Clear old data to free up space');
        actions.push('Export important data as backup');
        actions.push('Check browser storage settings');
        break;

      case this.errorCategories.ATTACHMENT:
        actions.push('Check file size is under 10MB');
        actions.push('Ensure file format is PDF, DOC, or DOCX');
        actions.push('Try a different file');
        break;

      default:
        actions.push('Try the operation again');
        actions.push('Refresh the extension if the problem continues');
        actions.push('Check the browser console for more details');
    }

    return actions;
  }

  /**
   * Determine error severity
   * @param {Object} errorObj - Processed error object
   * @returns {string} Severity level
   */
  determineSeverity(errorObj) {
    const category = errorObj.category;
    const message = errorObj.message.toLowerCase();

    // Critical errors that prevent core functionality
    if (category === this.errorCategories.AUTHENTICATION ||
        message.includes('critical') ||
        message.includes('fatal')) {
      return 'critical';
    }

    // High severity errors that significantly impact functionality
    if (category === this.errorCategories.NETWORK ||
        category === this.errorCategories.STORAGE ||
        message.includes('failed to')) {
      return 'high';
    }

    // Medium severity errors that partially impact functionality
    if (category === this.errorCategories.VALIDATION ||
        category === this.errorCategories.RATE_LIMIT) {
      return 'medium';
    }

    // Low severity errors that have minimal impact
    return 'low';
  }

  /**
   * Log error to internal log
   * @param {Object} errorObj - Processed error object
   */
  logError(errorObj) {
    // Add to error log
    this.errorLog.unshift(errorObj);
    
    // Maintain log size
    if (this.errorLog.length > this.maxLogSize) {
      this.errorLog = this.errorLog.slice(0, this.maxLogSize);
    }

    // Console logging based on severity
    const logMethod = this.getLogMethod(errorObj.severity);
    logMethod(`[${errorObj.category.toUpperCase()}] ${errorObj.context}: ${errorObj.message}`, errorObj);

    // Store in browser storage for persistence
    this.persistErrorLog();
  }

  /**
   * Get appropriate console log method based on severity
   * @param {string} severity - Error severity
   * @returns {Function} Console log method
   */
  getLogMethod(severity) {
    switch (severity) {
      case 'critical':
      case 'high':
        return console.error;
      case 'medium':
        return console.warn;
      case 'low':
      default:
        return console.log;
    }
  }

  /**
   * Show error to user via notification or UI
   * @param {Object} errorObj - Processed error object
   */
  showUserError(errorObj) {
    try {
      // Try to show browser notification for critical errors
      if (errorObj.severity === 'critical' && typeof chrome !== 'undefined' && chrome.notifications) {
        chrome.notifications.create({
          type: 'basic',
          iconUrl: '../assets/icons/icon48.png',
          title: 'BulkMail Pro Error',
          message: errorObj.userMessage
        });
      }

      // Dispatch custom event for UI components to handle
      if (typeof window !== 'undefined') {
        const errorEvent = new CustomEvent('bulkmailError', {
          detail: {
            message: errorObj.userMessage,
            category: errorObj.category,
            severity: errorObj.severity,
            suggestedActions: errorObj.suggestedActions,
            errorId: errorObj.id
          }
        });
        window.dispatchEvent(errorEvent);
      }
    } catch (displayError) {
      console.error('Error displaying user error:', displayError);
    }
  }

  /**
   * Create fallback error when error handling fails
   * @param {*} originalError - Original error
   * @param {string} context - Error context
   * @returns {Object} Fallback error object
   */
  createFallbackError(originalError, context) {
    return {
      id: this.generateErrorId(),
      timestamp: new Date().toISOString(),
      context: context,
      message: 'Error handling failed',
      userMessage: 'An unexpected error occurred. Please try again.',
      category: this.errorCategories.UNKNOWN,
      severity: 'high',
      showToUser: true,
      suggestedActions: ['Refresh the extension', 'Try the operation again'],
      originalError: originalError
    };
  }

  /**
   * Get recent errors
   * @param {number} limit - Number of errors to return
   * @returns {Array} Recent errors
   */
  getRecentErrors(limit = 10) {
    return this.errorLog.slice(0, limit);
  }

  /**
   * Get error statistics
   * @returns {Object} Error statistics
   */
  getErrorStats() {
    const stats = {
      total: this.errorLog.length,
      byComponent: {},
      bySeverity: {},
      recent24h: 0
    };

    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

    this.errorLog.forEach(error => {
      // Count by component (use context as component name)
      const component = error.context || 'Unknown';
      stats.byComponent[component] = (stats.byComponent[component] || 0) + 1;
      
      // Count by severity
      stats.bySeverity[error.severity] = (stats.bySeverity[error.severity] || 0) + 1;
      
      // Count recent errors
      if (new Date(error.timestamp) > oneDayAgo) {
        stats.recent24h++;
      }
    });

    return stats;
  }

  /**
   * Clear error log
   */
  clearErrorLog() {
    this.errorLog = [];
    this.persistErrorLog();
  }

  /**
   * Persist error log to storage
   */
  async persistErrorLog() {
    try {
      if (typeof chrome !== 'undefined' && chrome.storage) {
        // Only store essential error info to save space
        const essentialLog = this.errorLog.map(error => ({
          id: error.id,
          timestamp: error.timestamp,
          context: error.context,
          message: error.message,
          category: error.category,
          severity: error.severity
        }));

        await chrome.storage.local.set({
          bulkmail_error_log: essentialLog
        });
      }
    } catch (error) {
      console.error('Failed to persist error log:', error);
    }
  }

  /**
   * Load error log from storage
   */
  async loadErrorLog() {
    try {
      if (typeof chrome !== 'undefined' && chrome.storage) {
        const result = await chrome.storage.local.get(['bulkmail_error_log']);
        if (result.bulkmail_error_log) {
          this.errorLog = result.bulkmail_error_log;
        }
      }
    } catch (error) {
      console.error('Failed to load error log:', error);
    }
  }

  /**
   * Generate unique error ID
   * @returns {string} Unique error ID
   */
  generateErrorId() {
    return 'err_' + Date.now().toString(36) + Math.random().toString(36).substring(2);
  }

  /**
   * Test error handling system
   */
  testErrorHandling() {
    console.log('Testing error handling system...');
    
    // Test different error types
    this.handleError(new Error('Test network error'), 'Network Test');
    this.handleError('Invalid email format', 'Validation Test');
    this.handleError(new Error('Authentication failed'), 'Auth Test');
    
    console.log('Error handling test completed. Check error log:', this.getRecentErrors());
  }
}

// Create global error handler instance
const globalErrorHandler = new ErrorHandler();

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = ErrorHandler;
} else if (typeof window !== 'undefined') {
  window.ErrorHandler = ErrorHandler;
  window.globalErrorHandler = globalErrorHandler;
}