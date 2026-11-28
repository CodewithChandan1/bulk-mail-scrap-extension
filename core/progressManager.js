/**
 * ProgressManager - Handles progress indication and success feedback
 * Provides real-time status updates for long-running operations
 */
class ProgressManager {
  constructor() {
    this.activeOperations = new Map();
    this.progressCallbacks = new Map();
    this.successCallbacks = new Map();
    
    // Progress update intervals
    this.UPDATE_INTERVALS = {
      FAST: 500,    // 500ms for critical operations
      NORMAL: 1000, // 1s for regular operations
      SLOW: 2000    // 2s for background operations
    };
    
    // Operation types
    this.OPERATION_TYPES = {
      EMAIL_SCRAPING: 'email_scraping',
      CSV_IMPORT: 'csv_import',
      CSV_EXPORT: 'csv_export',
      BULK_SENDING: 'bulk_sending',
      TEMPLATE_PROCESSING: 'template_processing',
      ATTACHMENT_UPLOAD: 'attachment_upload',
      FILE_PROCESSING: 'file_processing',
      DATA_BACKUP: 'data_backup',
      DATA_RESTORE: 'data_restore'
    };
    
    // Progress states
    this.PROGRESS_STATES = {
      INITIALIZING: 'initializing',
      IN_PROGRESS: 'in_progress',
      PAUSED: 'paused',
      COMPLETING: 'completing',
      COMPLETED: 'completed',
      FAILED: 'failed',
      CANCELLED: 'cancelled'
    };
    
    this.init();
  }

  /**
   * Initialize progress manager
   */
  init() {
    console.log('ProgressManager initialized');
  }

  /**
   * Start tracking a new operation (Requirement 10.2)
   * @param {string} operationType - Type of operation
   * @param {Object} options - Operation configuration
   * @returns {string} Operation ID
   */
  startOperation(operationType, options = {}) {
    try {
      const operationId = this._generateOperationId();
      
      const operation = {
        id: operationId,
        type: operationType,
        title: options.title || this._getDefaultTitle(operationType),
        description: options.description || '',
        state: this.PROGRESS_STATES.INITIALIZING,
        startTime: Date.now(),
        endTime: null,
        duration: 0,
        
        // Progress tracking
        progress: {
          current: 0,
          total: options.total || 100,
          percentage: 0,
          rate: 0, // items per second
          estimatedTimeRemaining: null,
          estimatedCompletionTime: null
        },
        
        // Status information
        status: {
          message: options.initialMessage || 'Starting...',
          details: options.initialDetails || '',
          currentItem: null,
          itemsProcessed: 0,
          itemsSucceeded: 0,
          itemsFailed: 0,
          warnings: []
        },
        
        // Configuration
        config: {
          showPercentage: options.showPercentage !== false,
          showRate: options.showRate !== false,
          showTimeRemaining: options.showTimeRemaining !== false,
          updateInterval: options.updateInterval || this.UPDATE_INTERVALS.NORMAL,
          autoComplete: options.autoComplete !== false
        },
        
        // Callbacks
        onProgress: options.onProgress || null,
        onComplete: options.onComplete || null,
        onError: options.onError || null,
        
        // Internal tracking
        lastUpdateTime: Date.now(),
        updateTimer: null,
        progressHistory: []
      };
      
      this.activeOperations.set(operationId, operation);
      
      // Start progress updates
      this._startProgressUpdates(operationId);
      
      // Initial progress notification
      this._notifyProgress(operationId, operation);
      
      console.log(`Started operation: ${operationType} (${operationId})`);
      return operationId;
    } catch (error) {
      console.error('Error starting operation:', error);
      throw new Error(`Failed to start operation: ${error.message}`);
    }
  }

  /**
   * Update operation progress (Requirement 10.2)
   * @param {string} operationId - Operation identifier
   * @param {Object} update - Progress update data
   * @returns {boolean} Success status
   */
  updateProgress(operationId, update) {
    try {
      const operation = this.activeOperations.get(operationId);
      if (!operation) {
        console.warn(`Operation not found: ${operationId}`);
        return false;
      }
      
      const now = Date.now();
      const timeDelta = now - operation.lastUpdateTime;
      
      // Update progress values
      if (update.current !== undefined) {
        const previousCurrent = operation.progress.current;
        operation.progress.current = Math.min(update.current, operation.progress.total);
        operation.progress.percentage = Math.round((operation.progress.current / operation.progress.total) * 100);
        
        // Calculate processing rate
        if (timeDelta > 0 && update.current > previousCurrent) {
          const itemsProcessed = update.current - previousCurrent;
          const rate = (itemsProcessed / timeDelta) * 1000; // items per second
          operation.progress.rate = Math.round(rate * 100) / 100;
          
          // Calculate estimated time remaining
          const remaining = operation.progress.total - operation.progress.current;
          if (rate > 0 && remaining > 0) {
            operation.progress.estimatedTimeRemaining = Math.round(remaining / rate * 1000);
            operation.progress.estimatedCompletionTime = new Date(now + operation.progress.estimatedTimeRemaining).toISOString();
          }
        }
      }
      
      if (update.total !== undefined) {
        operation.progress.total = update.total;
        operation.progress.percentage = Math.round((operation.progress.current / operation.progress.total) * 100);
      }
      
      // Update status information
      if (update.message !== undefined) {
        operation.status.message = update.message;
      }
      
      if (update.details !== undefined) {
        operation.status.details = update.details;
      }
      
      if (update.currentItem !== undefined) {
        operation.status.currentItem = update.currentItem;
      }
      
      if (update.itemsProcessed !== undefined) {
        operation.status.itemsProcessed = update.itemsProcessed;
      }
      
      if (update.itemsSucceeded !== undefined) {
        operation.status.itemsSucceeded = update.itemsSucceeded;
      }
      
      if (update.itemsFailed !== undefined) {
        operation.status.itemsFailed = update.itemsFailed;
      }
      
      if (update.warnings && Array.isArray(update.warnings)) {
        operation.status.warnings.push(...update.warnings);
      }
      
      // Update state if provided
      if (update.state && Object.values(this.PROGRESS_STATES).includes(update.state)) {
        operation.state = update.state;
      }
      
      // Update duration
      operation.duration = now - operation.startTime;
      operation.lastUpdateTime = now;
      
      // Store progress history for analysis
      operation.progressHistory.push({
        timestamp: now,
        current: operation.progress.current,
        percentage: operation.progress.percentage,
        rate: operation.progress.rate,
        message: operation.status.message
      });
      
      // Keep history manageable
      if (operation.progressHistory.length > 100) {
        operation.progressHistory = operation.progressHistory.slice(-50);
      }
      
      // Auto-complete if reached 100%
      if (operation.config.autoComplete && operation.progress.percentage >= 100 && operation.state === this.PROGRESS_STATES.IN_PROGRESS) {
        this.completeOperation(operationId, {
          message: 'Operation completed successfully',
          autoCompleted: true
        });
        return true;
      }
      
      // Notify progress update
      this._notifyProgress(operationId, operation);
      
      return true;
    } catch (error) {
      console.error('Error updating progress:', error);
      return false;
    }
  }

  /**
   * Complete an operation with success feedback (Requirement 10.3)
   * @param {string} operationId - Operation identifier
   * @param {Object} result - Completion result data
   * @returns {boolean} Success status
   */
  completeOperation(operationId, result = {}) {
    try {
      const operation = this.activeOperations.get(operationId);
      if (!operation) {
        console.warn(`Operation not found: ${operationId}`);
        return false;
      }
      
      // Stop progress updates
      this._stopProgressUpdates(operationId);
      
      // Update operation state
      operation.state = this.PROGRESS_STATES.COMPLETED;
      operation.endTime = Date.now();
      operation.duration = operation.endTime - operation.startTime;
      
      // Ensure progress is at 100%
      operation.progress.current = operation.progress.total;
      operation.progress.percentage = 100;
      operation.progress.estimatedTimeRemaining = 0;
      
      // Update final status
      operation.status.message = result.message || 'Operation completed successfully';
      operation.status.details = result.details || '';
      
      // Create success feedback
      const successFeedback = this._createSuccessFeedback(operation, result);
      
      // Notify completion
      this._notifyCompletion(operationId, operation, successFeedback);
      
      // Call completion callback if provided
      if (operation.onComplete) {
        try {
          operation.onComplete(successFeedback);
        } catch (callbackError) {
          console.error('Error in completion callback:', callbackError);
        }
      }
      
      // Schedule cleanup
      setTimeout(() => {
        this.activeOperations.delete(operationId);
      }, 30000); // Keep for 30 seconds for final status queries
      
      console.log(`Completed operation: ${operation.type} (${operationId}) in ${this._formatDuration(operation.duration)}`);
      return true;
    } catch (error) {
      console.error('Error completing operation:', error);
      return false;
    }
  }

  /**
   * Fail an operation with error information
   * @param {string} operationId - Operation identifier
   * @param {Object} error - Error information
   * @returns {boolean} Success status
   */
  failOperation(operationId, error = {}) {
    try {
      const operation = this.activeOperations.get(operationId);
      if (!operation) {
        console.warn(`Operation not found: ${operationId}`);
        return false;
      }
      
      // Stop progress updates
      this._stopProgressUpdates(operationId);
      
      // Update operation state
      operation.state = this.PROGRESS_STATES.FAILED;
      operation.endTime = Date.now();
      operation.duration = operation.endTime - operation.startTime;
      
      // Update error status
      operation.status.message = error.message || 'Operation failed';
      operation.status.details = error.details || '';
      operation.error = {
        message: error.message || 'Unknown error',
        code: error.code || 'UNKNOWN_ERROR',
        timestamp: new Date().toISOString(),
        context: error.context || {}
      };
      
      // Notify failure
      this._notifyFailure(operationId, operation);
      
      // Call error callback if provided
      if (operation.onError) {
        try {
          operation.onError(operation.error);
        } catch (callbackError) {
          console.error('Error in error callback:', callbackError);
        }
      }
      
      console.error(`Failed operation: ${operation.type} (${operationId}) - ${error.message}`);
      return true;
    } catch (error) {
      console.error('Error failing operation:', error);
      return false;
    }
  }

  /**
   * Pause an operation
   * @param {string} operationId - Operation identifier
   * @returns {boolean} Success status
   */
  pauseOperation(operationId) {
    try {
      const operation = this.activeOperations.get(operationId);
      if (!operation) {
        return false;
      }
      
      if (operation.state !== this.PROGRESS_STATES.IN_PROGRESS) {
        return false;
      }
      
      operation.state = this.PROGRESS_STATES.PAUSED;
      operation.status.message = 'Operation paused';
      
      // Stop progress updates
      this._stopProgressUpdates(operationId);
      
      this._notifyProgress(operationId, operation);
      return true;
    } catch (error) {
      console.error('Error pausing operation:', error);
      return false;
    }
  }

  /**
   * Resume a paused operation
   * @param {string} operationId - Operation identifier
   * @returns {boolean} Success status
   */
  resumeOperation(operationId) {
    try {
      const operation = this.activeOperations.get(operationId);
      if (!operation) {
        return false;
      }
      
      if (operation.state !== this.PROGRESS_STATES.PAUSED) {
        return false;
      }
      
      operation.state = this.PROGRESS_STATES.IN_PROGRESS;
      operation.status.message = 'Operation resumed';
      
      // Restart progress updates
      this._startProgressUpdates(operationId);
      
      this._notifyProgress(operationId, operation);
      return true;
    } catch (error) {
      console.error('Error resuming operation:', error);
      return false;
    }
  }

  /**
   * Cancel an operation
   * @param {string} operationId - Operation identifier
   * @returns {boolean} Success status
   */
  cancelOperation(operationId) {
    try {
      const operation = this.activeOperations.get(operationId);
      if (!operation) {
        return false;
      }
      
      // Stop progress updates
      this._stopProgressUpdates(operationId);
      
      operation.state = this.PROGRESS_STATES.CANCELLED;
      operation.endTime = Date.now();
      operation.duration = operation.endTime - operation.startTime;
      operation.status.message = 'Operation cancelled';
      
      this._notifyProgress(operationId, operation);
      
      // Schedule cleanup
      setTimeout(() => {
        this.activeOperations.delete(operationId);
      }, 5000);
      
      return true;
    } catch (error) {
      console.error('Error cancelling operation:', error);
      return false;
    }
  }

  /**
   * Get operation status
   * @param {string} operationId - Operation identifier
   * @returns {Object|null} Operation status
   */
  getOperationStatus(operationId) {
    try {
      const operation = this.activeOperations.get(operationId);
      if (!operation) {
        return null;
      }
      
      return {
        id: operation.id,
        type: operation.type,
        title: operation.title,
        description: operation.description,
        state: operation.state,
        startTime: operation.startTime,
        endTime: operation.endTime,
        duration: operation.duration,
        progress: { ...operation.progress },
        status: { ...operation.status },
        error: operation.error || null
      };
    } catch (error) {
      console.error('Error getting operation status:', error);
      return null;
    }
  }

  /**
   * Get all active operations
   * @returns {Array} Array of active operations
   */
  getActiveOperations() {
    try {
      const activeOps = [];
      for (const [id, operation] of this.activeOperations) {
        if ([this.PROGRESS_STATES.INITIALIZING, this.PROGRESS_STATES.IN_PROGRESS, this.PROGRESS_STATES.PAUSED].includes(operation.state)) {
          activeOps.push(this.getOperationStatus(id));
        }
      }
      return activeOps;
    } catch (error) {
      console.error('Error getting active operations:', error);
      return [];
    }
  }

  /**
   * Register progress callback
   * @param {string} operationId - Operation identifier
   * @param {Function} callback - Progress callback function
   */
  onProgress(operationId, callback) {
    if (typeof callback === 'function') {
      this.progressCallbacks.set(operationId, callback);
    }
  }

  /**
   * Register success callback
   * @param {string} operationId - Operation identifier
   * @param {Function} callback - Success callback function
   */
  onSuccess(operationId, callback) {
    if (typeof callback === 'function') {
      this.successCallbacks.set(operationId, callback);
    }
  }

  // Private helper methods

  /**
   * Generate unique operation ID
   * @private
   */
  _generateOperationId() {
    return 'op_' + Date.now().toString(36) + Math.random().toString(36).substring(2);
  }

  /**
   * Get default title for operation type
   * @private
   */
  _getDefaultTitle(operationType) {
    const titles = {
      [this.OPERATION_TYPES.EMAIL_SCRAPING]: 'Scraping Emails',
      [this.OPERATION_TYPES.CSV_IMPORT]: 'Importing CSV',
      [this.OPERATION_TYPES.CSV_EXPORT]: 'Exporting CSV',
      [this.OPERATION_TYPES.BULK_SENDING]: 'Sending Bulk Emails',
      [this.OPERATION_TYPES.TEMPLATE_PROCESSING]: 'Processing Template',
      [this.OPERATION_TYPES.ATTACHMENT_UPLOAD]: 'Uploading Attachment',
      [this.OPERATION_TYPES.FILE_PROCESSING]: 'Processing File',
      [this.OPERATION_TYPES.DATA_BACKUP]: 'Backing Up Data',
      [this.OPERATION_TYPES.DATA_RESTORE]: 'Restoring Data'
    };
    
    return titles[operationType] || 'Processing';
  }

  /**
   * Start progress updates for an operation
   * @private
   */
  _startProgressUpdates(operationId) {
    const operation = this.activeOperations.get(operationId);
    if (!operation) return;
    
    // Clear existing timer
    this._stopProgressUpdates(operationId);
    
    // Set operation to in progress
    operation.state = this.PROGRESS_STATES.IN_PROGRESS;
    
    // Start update timer
    operation.updateTimer = setInterval(() => {
      if (operation.state === this.PROGRESS_STATES.IN_PROGRESS) {
        this._notifyProgress(operationId, operation);
      }
    }, operation.config.updateInterval);
  }

  /**
   * Stop progress updates for an operation
   * @private
   */
  _stopProgressUpdates(operationId) {
    const operation = this.activeOperations.get(operationId);
    if (operation && operation.updateTimer) {
      clearInterval(operation.updateTimer);
      operation.updateTimer = null;
    }
  }

  /**
   * Create success feedback message (Requirement 10.3)
   * @private
   */
  _createSuccessFeedback(operation, result) {
    const duration = this._formatDuration(operation.duration);
    const itemsProcessed = operation.status.itemsProcessed || operation.progress.current;
    const itemsSucceeded = operation.status.itemsSucceeded || itemsProcessed;
    const itemsFailed = operation.status.itemsFailed || 0;
    
    let message = '';
    let details = '';
    let nextActions = [];
    
    switch (operation.type) {
      case this.OPERATION_TYPES.EMAIL_SCRAPING:
        message = `Successfully scraped ${itemsSucceeded} email${itemsSucceeded !== 1 ? 's' : ''}`;
        details = `Completed in ${duration}`;
        if (itemsFailed > 0) {
          details += ` • ${itemsFailed} invalid email${itemsFailed !== 1 ? 's' : ''} skipped`;
        }
        nextActions = [
          'Export emails to CSV',
          'Start bulk email campaign',
          'Review scraped emails'
        ];
        break;
        
      case this.OPERATION_TYPES.CSV_IMPORT:
        message = `Successfully imported ${itemsSucceeded} email${itemsSucceeded !== 1 ? 's' : ''}`;
        details = `Completed in ${duration}`;
        if (itemsFailed > 0) {
          details += ` • ${itemsFailed} invalid record${itemsFailed !== 1 ? 's' : ''} skipped`;
        }
        nextActions = [
          'Review imported emails',
          'Start bulk email campaign',
          'Export updated list'
        ];
        break;
        
      case this.OPERATION_TYPES.CSV_EXPORT:
        message = `Successfully exported ${itemsProcessed} email${itemsProcessed !== 1 ? 's' : ''} to CSV`;
        details = `File saved • Completed in ${duration}`;
        nextActions = [
          'Open exported file',
          'Import to email client',
          'Share with team'
        ];
        break;
        
      case this.OPERATION_TYPES.BULK_SENDING:
        message = `Bulk email campaign completed`;
        details = `${itemsSucceeded} email${itemsSucceeded !== 1 ? 's' : ''} sent successfully`;
        if (itemsFailed > 0) {
          details += ` • ${itemsFailed} failed`;
        }
        details += ` • Completed in ${duration}`;
        nextActions = [
          'View delivery report',
          'Retry failed emails',
          'Start new campaign'
        ];
        break;
        
      case this.OPERATION_TYPES.ATTACHMENT_UPLOAD:
        message = `Attachment uploaded successfully`;
        details = `File processed • Completed in ${duration}`;
        nextActions = [
          'Preview attachment',
          'Start sending emails',
          'Upload another file'
        ];
        break;
        
      case this.OPERATION_TYPES.DATA_BACKUP:
        message = `Data backup completed`;
        details = `${itemsProcessed} item${itemsProcessed !== 1 ? 's' : ''} backed up • Completed in ${duration}`;
        nextActions = [
          'Download backup file',
          'Verify backup integrity',
          'Schedule automatic backups'
        ];
        break;
        
      case this.OPERATION_TYPES.DATA_RESTORE:
        message = `Data restore completed`;
        details = `${itemsSucceeded} item${itemsSucceeded !== 1 ? 's' : ''} restored • Completed in ${duration}`;
        nextActions = [
          'Review restored data',
          'Update settings',
          'Continue working'
        ];
        break;
        
      default:
        message = `Operation completed successfully`;
        details = `${itemsProcessed} item${itemsProcessed !== 1 ? 's' : ''} processed • Completed in ${duration}`;
        nextActions = ['Continue'];
    }
    
    // Add custom result data
    if (result.customMessage) {
      message = result.customMessage;
    }
    
    if (result.customDetails) {
      details = result.customDetails;
    }
    
    if (result.nextActions && Array.isArray(result.nextActions)) {
      nextActions = result.nextActions;
    }
    
    return {
      operationId: operation.id,
      operationType: operation.type,
      title: operation.title,
      message: message,
      details: details,
      duration: duration,
      durationMs: operation.duration,
      statistics: {
        itemsProcessed: itemsProcessed,
        itemsSucceeded: itemsSucceeded,
        itemsFailed: itemsFailed,
        successRate: itemsProcessed > 0 ? Math.round((itemsSucceeded / itemsProcessed) * 100) : 100,
        averageRate: operation.progress.rate || 0
      },
      nextActions: nextActions,
      warnings: operation.status.warnings || [],
      timestamp: new Date().toISOString()
    };
  }

  /**
   * Notify progress update
   * @private
   */
  _notifyProgress(operationId, operation) {
    try {
      const progressData = {
        operationId: operationId,
        type: operation.type,
        title: operation.title,
        state: operation.state,
        progress: { ...operation.progress },
        status: { ...operation.status },
        duration: operation.duration,
        timestamp: Date.now()
      };
      
      // Call registered callback
      const callback = this.progressCallbacks.get(operationId);
      if (callback) {
        try {
          callback(progressData);
        } catch (callbackError) {
          console.error('Error in progress callback:', callbackError);
        }
      }
      
      // Call operation's progress callback
      if (operation.onProgress) {
        try {
          operation.onProgress(progressData);
        } catch (callbackError) {
          console.error('Error in operation progress callback:', callbackError);
        }
      }
      
      // Dispatch custom event for UI components
      if (typeof window !== 'undefined') {
        const progressEvent = new CustomEvent('bulkmailProgress', {
          detail: progressData
        });
        window.dispatchEvent(progressEvent);
      }
      
      // Send message to extension popup if available
      if (typeof chrome !== 'undefined' && chrome.runtime) {
        chrome.runtime.sendMessage({
          action: 'progressUpdate',
          data: progressData
        }).catch(() => {
          // Popup not available, ignore
        });
      }
    } catch (error) {
      console.error('Error notifying progress:', error);
    }
  }

  /**
   * Notify operation completion
   * @private
   */
  _notifyCompletion(operationId, operation, successFeedback) {
    try {
      // Call registered success callback
      const callback = this.successCallbacks.get(operationId);
      if (callback) {
        try {
          callback(successFeedback);
        } catch (callbackError) {
          console.error('Error in success callback:', callbackError);
        }
      }
      
      // Dispatch custom event for UI components
      if (typeof window !== 'undefined') {
        const successEvent = new CustomEvent('bulkmailSuccess', {
          detail: successFeedback
        });
        window.dispatchEvent(successEvent);
      }
      
      // Send message to extension popup if available
      if (typeof chrome !== 'undefined' && chrome.runtime) {
        chrome.runtime.sendMessage({
          action: 'operationComplete',
          data: successFeedback
        }).catch(() => {
          // Popup not available, ignore
        });
      }
      
      // Show browser notification for important operations
      this._showSuccessNotification(successFeedback);
      
      // Clean up callbacks
      this.progressCallbacks.delete(operationId);
      this.successCallbacks.delete(operationId);
    } catch (error) {
      console.error('Error notifying completion:', error);
    }
  }

  /**
   * Notify operation failure
   * @private
   */
  _notifyFailure(operationId, operation) {
    try {
      const failureData = {
        operationId: operationId,
        type: operation.type,
        title: operation.title,
        error: operation.error,
        duration: operation.duration,
        timestamp: new Date().toISOString()
      };
      
      // Dispatch custom event for UI components
      if (typeof window !== 'undefined') {
        const failureEvent = new CustomEvent('bulkmailFailure', {
          detail: failureData
        });
        window.dispatchEvent(failureEvent);
      }
      
      // Send message to extension popup if available
      if (typeof chrome !== 'undefined' && chrome.runtime) {
        chrome.runtime.sendMessage({
          action: 'operationFailed',
          data: failureData
        }).catch(() => {
          // Popup not available, ignore
        });
      }
      
      // Clean up callbacks
      this.progressCallbacks.delete(operationId);
      this.successCallbacks.delete(operationId);
    } catch (error) {
      console.error('Error notifying failure:', error);
    }
  }

  /**
   * Show success notification
   * @private
   */
  _showSuccessNotification(successFeedback) {
    try {
      // Only show notifications for significant operations
      const notificationTypes = [
        this.OPERATION_TYPES.EMAIL_SCRAPING,
        this.OPERATION_TYPES.BULK_SENDING,
        this.OPERATION_TYPES.CSV_IMPORT,
        this.OPERATION_TYPES.DATA_BACKUP,
        this.OPERATION_TYPES.DATA_RESTORE
      ];
      
      if (!notificationTypes.includes(successFeedback.operationType)) {
        return;
      }
      
      if (typeof chrome !== 'undefined' && chrome.notifications) {
        chrome.notifications.create({
          type: 'basic',
          iconUrl: '../assets/icons/icon48.png',
          title: 'BulkMail Pro - Success',
          message: successFeedback.message
        }).catch(() => {
          // Notifications not available, ignore
        });
      }
    } catch (error) {
      console.error('Error showing success notification:', error);
    }
  }

  /**
   * Format duration for display
   * @private
   */
  _formatDuration(milliseconds) {
    if (milliseconds < 1000) {
      return `${milliseconds}ms`;
    }
    
    const seconds = Math.floor(milliseconds / 1000);
    if (seconds < 60) {
      return `${seconds}s`;
    }
    
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    
    if (minutes < 60) {
      return remainingSeconds > 0 ? `${minutes}m ${remainingSeconds}s` : `${minutes}m`;
    }
    
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    
    return remainingMinutes > 0 ? `${hours}h ${remainingMinutes}m` : `${hours}h`;
  }
}

// Create global progress manager instance
const globalProgressManager = new ProgressManager();

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = ProgressManager;
} else if (typeof window !== 'undefined') {
  window.ProgressManager = ProgressManager;
  window.globalProgressManager = globalProgressManager;
}