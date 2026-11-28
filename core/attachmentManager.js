/**
 * AttachmentManager - Handles file attachment validation, processing, and encoding for BulkMail Pro
 * Supports PDF, DOC, DOCX file formats with size validation and base64 encoding for EmailJS
 */
class AttachmentManager {
  constructor(storageManager = null) {
    this.storageManager = storageManager;
    
    // Supported file types and their MIME types
    this.SUPPORTED_TYPES = {
      'pdf': 'application/pdf',
      'doc': 'application/msword',
      'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    };
    
    // File size limit (10MB as per requirements)
    this.MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB in bytes
    
    // File validation patterns
    this.FILE_EXTENSION_PATTERN = /\.(pdf|doc|docx)$/i;
    
    // Storage key for attachments
    this.STORAGE_KEY = 'bulkmail_attachments';
  }

  /**
   * Validate file type and size according to requirements
   * @param {File} file - File object to validate
   * @returns {Object} Validation result with success status and message
   */
  validateFile(file) {
    try {
      if (!file || !(file instanceof File)) {
        return {
          success: false,
          message: 'Invalid file object provided'
        };
      }

      // Check file size (Requirement 4.2: 10MB limit)
      if (file.size > this.MAX_FILE_SIZE) {
        const sizeMB = (file.size / (1024 * 1024)).toFixed(2);
        const limitMB = (this.MAX_FILE_SIZE / (1024 * 1024)).toFixed(0);
        return {
          success: false,
          message: `File size ${sizeMB}MB exceeds the ${limitMB}MB limit`
        };
      }

      // Check file extension (Requirement 4.1: PDF, DOC, DOCX)
      const extension = this._getFileExtension(file.name);
      if (!extension || !this.SUPPORTED_TYPES[extension]) {
        return {
          success: false,
          message: `Unsupported file type. Supported formats: ${Object.keys(this.SUPPORTED_TYPES).join(', ').toUpperCase()}`
        };
      }

      // Validate MIME type matches extension
      const expectedMimeType = this.SUPPORTED_TYPES[extension];
      if (file.type && file.type !== expectedMimeType) {
        console.warn(`MIME type mismatch: expected ${expectedMimeType}, got ${file.type}`);
        // Allow the file but log the warning - some browsers may not set MIME type correctly
      }

      return {
        success: true,
        message: 'File validation passed',
        fileInfo: {
          name: file.name,
          size: file.size,
          type: expectedMimeType,
          extension: extension
        }
      };
    } catch (error) {
      console.error('Error validating file:', error);
      return {
        success: false,
        message: `File validation error: ${error.message}`
      };
    }
  }

  /**
   * Process and encode file for email transmission (Requirement 4.4)
   * @param {File} file - File to process and encode
   * @returns {Promise<Object>} Processed attachment object with base64 encoding
   */
  async processFile(file) {
    try {
      // First validate the file
      const validation = this.validateFile(file);
      if (!validation.success) {
        throw new Error(validation.message);
      }

      // Read file as ArrayBuffer for reliable encoding
      const arrayBuffer = await this._readFileAsArrayBuffer(file);
      
      // Convert to base64 for EmailJS compatibility
      const base64Data = this._arrayBufferToBase64(arrayBuffer);
      
      // Create attachment object
      const attachment = {
        id: this._generateId(),
        name: file.name,
        originalName: file.name,
        type: validation.fileInfo.type,
        extension: validation.fileInfo.extension,
        size: file.size,
        data: base64Data,
        uploaded: new Date().toISOString(),
        checksum: await this._calculateChecksum(arrayBuffer)
      };

      console.log(`Processed attachment: ${file.name} (${(file.size / 1024).toFixed(2)}KB)`);
      return {
        success: true,
        attachment: attachment,
        id: attachment.id  // Add id to the return object for test compatibility
      };
    } catch (error) {
      console.error('Error processing file:', error);
      return {
        success: false,
        message: `File processing error: ${error.message}`
      };
    }
  }

  /**
   * Save attachment to storage for reuse
   * @param {Object} attachment - Processed attachment object
   * @returns {Promise<boolean>} Success status
   */
  async saveAttachment(attachment) {
    try {
      if (!this.storageManager) {
        throw new Error('StorageManager not available');
      }

      if (!attachment || !attachment.id) {
        throw new Error('Invalid attachment object');
      }

      // Get existing attachments
      const existingAttachments = await this.loadAttachments();
      
      // Check for duplicates by name and checksum
      const isDuplicate = existingAttachments.some(existing => 
        existing.name === attachment.name && existing.checksum === attachment.checksum
      );

      if (isDuplicate) {
        console.log(`Attachment ${attachment.name} already exists`);
        return true;
      }

      // Add new attachment
      const updatedAttachments = [...existingAttachments, attachment];
      
      // Save to storage
      await chrome.storage.local.set({
        [this.STORAGE_KEY]: updatedAttachments
      });

      console.log(`Saved attachment: ${attachment.name}`);
      return true;
    } catch (error) {
      console.error('Error saving attachment:', error);
      throw new Error(`Failed to save attachment: ${error.message}`);
    }
  }

  /**
   * Load all saved attachments from storage
   * @returns {Promise<Array>} Array of attachment objects
   */
  async loadAttachments() {
    try {
      const result = await chrome.storage.local.get([this.STORAGE_KEY]);
      const attachments = result[this.STORAGE_KEY] || [];
      
      console.log(`Loaded ${attachments.length} attachments from storage`);
      return attachments;
    } catch (error) {
      console.error('Error loading attachments:', error);
      throw new Error(`Failed to load attachments: ${error.message}`);
    }
  }

  /**
   * Get attachment by ID
   * @param {string} attachmentId - Attachment ID to retrieve
   * @returns {Promise<Object|null>} Attachment object or null if not found
   */
  async getAttachment(attachmentId) {
    try {
      const attachments = await this.loadAttachments();
      const attachment = attachments.find(att => att.id === attachmentId);
      
      if (!attachment) {
        console.warn(`Attachment not found: ${attachmentId}`);
        return null;
      }

      return attachment;
    } catch (error) {
      console.error('Error getting attachment:', error);
      throw new Error(`Failed to get attachment: ${error.message}`);
    }
  }

  /**
   * Delete attachment from storage
   * @param {string} attachmentId - Attachment ID to delete
   * @returns {Promise<boolean>} Success status
   */
  async deleteAttachment(attachmentId) {
    try {
      const attachments = await this.loadAttachments();
      const filteredAttachments = attachments.filter(att => att.id !== attachmentId);
      
      if (filteredAttachments.length === attachments.length) {
        console.warn(`Attachment not found for deletion: ${attachmentId}`);
        return false;
      }

      await chrome.storage.local.set({
        [this.STORAGE_KEY]: filteredAttachments
      });

      console.log(`Deleted attachment: ${attachmentId}`);
      return true;
    } catch (error) {
      console.error('Error deleting attachment:', error);
      throw new Error(`Failed to delete attachment: ${error.message}`);
    }
  }

  /**
   * Format attachment for EmailJS transmission
   * @param {Object} attachment - Attachment object to format
   * @returns {Object} EmailJS-compatible attachment object
   */
  formatForEmailJS(attachment) {
    try {
      if (!attachment || !attachment.data) {
        throw new Error('Invalid attachment object for EmailJS formatting');
      }

      // EmailJS expects attachment in specific format
      return {
        name: attachment.name,
        data: attachment.data,
        type: attachment.type
      };
    } catch (error) {
      console.error('Error formatting attachment for EmailJS:', error);
      throw new Error(`Failed to format attachment: ${error.message}`);
    }
  }

  /**
   * Get file size information in human-readable format
   * @param {number} bytes - File size in bytes
   * @returns {string} Formatted file size string
   */
  formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  /**
   * Get attachment statistics
   * @returns {Promise<Object>} Statistics about stored attachments
   */
  async getAttachmentStats() {
    try {
      const attachments = await this.loadAttachments();
      
      const stats = {
        count: attachments.length,
        totalSize: attachments.reduce((sum, att) => sum + att.size, 0),
        typeBreakdown: {},
        oldestUpload: null,
        newestUpload: null
      };

      // Calculate type breakdown
      attachments.forEach(att => {
        const ext = att.extension.toUpperCase();
        stats.typeBreakdown[ext] = (stats.typeBreakdown[ext] || 0) + 1;
      });

      // Find oldest and newest uploads
      if (attachments.length > 0) {
        const sortedByDate = attachments.sort((a, b) => new Date(a.uploaded) - new Date(b.uploaded));
        stats.oldestUpload = sortedByDate[0].uploaded;
        stats.newestUpload = sortedByDate[sortedByDate.length - 1].uploaded;
      }

      stats.totalSizeFormatted = this.formatFileSize(stats.totalSize);
      
      return stats;
    } catch (error) {
      console.error('Error getting attachment stats:', error);
      throw new Error(`Failed to get attachment statistics: ${error.message}`);
    }
  }

  /**
   * Replace existing attachment with new file
   * @param {string} attachmentId - ID of attachment to replace
   * @param {File} newFile - New file to replace with
   * @returns {Promise<Object>} Result with new attachment data
   */
  async replaceAttachment(attachmentId, newFile) {
    try {
      // Validate new file first
      const validation = this.validateFile(newFile);
      if (!validation.success) {
        return {
          success: false,
          message: validation.message
        };
      }

      // Get existing attachment to preserve metadata
      const existingAttachment = await this.getAttachment(attachmentId);
      if (!existingAttachment) {
        return {
          success: false,
          message: 'Attachment not found for replacement'
        };
      }

      // Process new file
      const processResult = await this.processFile(newFile);
      if (!processResult.success) {
        return processResult;
      }

      // Create replacement attachment preserving ID and creation date
      const replacementAttachment = {
        ...processResult.attachment,
        id: attachmentId, // Keep original ID
        originalName: existingAttachment.originalName, // Preserve original name
        replaced: new Date().toISOString(),
        previousVersion: {
          name: existingAttachment.name,
          size: existingAttachment.size,
          checksum: existingAttachment.checksum,
          uploaded: existingAttachment.uploaded
        }
      };

      // Update in storage
      const attachments = await this.loadAttachments();
      const updatedAttachments = attachments.map(att => 
        att.id === attachmentId ? replacementAttachment : att
      );

      await chrome.storage.local.set({
        [this.STORAGE_KEY]: updatedAttachments
      });

      console.log(`Replaced attachment: ${attachmentId} with ${newFile.name}`);
      return {
        success: true,
        attachment: replacementAttachment,
        message: `Successfully replaced ${existingAttachment.name} with ${newFile.name}`
      };
    } catch (error) {
      console.error('Error replacing attachment:', error);
      return {
        success: false,
        message: `Failed to replace attachment: ${error.message}`
      };
    }
  }

  /**
   * Create attachment preview data for UI display
   * @param {string} attachmentId - Attachment ID to preview
   * @returns {Promise<Object>} Preview data object
   */
  async createAttachmentPreview(attachmentId) {
    try {
      const attachment = await this.getAttachment(attachmentId);
      if (!attachment) {
        throw new Error('Attachment not found');
      }

      const preview = {
        id: attachment.id,
        name: attachment.name,
        originalName: attachment.originalName,
        type: attachment.type,
        extension: attachment.extension.toUpperCase(),
        size: attachment.size,
        sizeFormatted: this.formatFileSize(attachment.size),
        uploaded: attachment.uploaded,
        uploadedFormatted: new Date(attachment.uploaded).toLocaleDateString(),
        checksum: attachment.checksum.substring(0, 8) + '...', // Truncated for display
        isReplaceable: true,
        isDeletable: true,
        metadata: {
          hasData: !!attachment.data,
          dataSize: attachment.data ? attachment.data.length : 0,
          isValidBase64: this._isValidBase64(attachment.data)
        }
      };

      // Add replacement history if available
      if (attachment.previousVersion) {
        preview.replacementHistory = {
          previousName: attachment.previousVersion.name,
          previousSize: this.formatFileSize(attachment.previousVersion.size),
          replacedDate: attachment.replaced ? new Date(attachment.replaced).toLocaleDateString() : null
        };
      }

      return {
        success: true,
        preview: preview
      };
    } catch (error) {
      console.error('Error creating attachment preview:', error);
      return {
        success: false,
        message: `Failed to create preview: ${error.message}`
      };
    }
  }

  /**
   * Get attachment selection list for UI
   * @returns {Promise<Array>} Array of attachment selection objects
   */
  async getAttachmentSelectionList() {
    try {
      const attachments = await this.loadAttachments();
      
      const selectionList = attachments.map(attachment => ({
        id: attachment.id,
        name: attachment.name,
        displayName: `${attachment.name} (${this.formatFileSize(attachment.size)})`,
        type: attachment.extension.toUpperCase(),
        size: attachment.size,
        sizeFormatted: this.formatFileSize(attachment.size),
        uploaded: attachment.uploaded,
        uploadedFormatted: new Date(attachment.uploaded).toLocaleDateString(),
        isSelected: false, // UI will manage selection state
        icon: this._getFileTypeIcon(attachment.extension),
        tooltip: `${attachment.name}\nSize: ${this.formatFileSize(attachment.size)}\nUploaded: ${new Date(attachment.uploaded).toLocaleDateString()}`
      }));

      // Sort by upload date (newest first)
      selectionList.sort((a, b) => new Date(b.uploaded) - new Date(a.uploaded));

      return selectionList;
    } catch (error) {
      console.error('Error getting attachment selection list:', error);
      throw new Error(`Failed to get selection list: ${error.message}`);
    }
  }

  /**
   * Bulk delete multiple attachments
   * @param {Array<string>} attachmentIds - Array of attachment IDs to delete
   * @returns {Promise<Object>} Deletion result with success/failure counts
   */
  async bulkDeleteAttachments(attachmentIds) {
    try {
      if (!Array.isArray(attachmentIds) || attachmentIds.length === 0) {
        return {
          success: false,
          message: 'No attachment IDs provided for deletion'
        };
      }

      const attachments = await this.loadAttachments();
      const initialCount = attachments.length;
      
      // Filter out attachments to delete
      const remainingAttachments = attachments.filter(att => !attachmentIds.includes(att.id));
      const deletedCount = initialCount - remainingAttachments.length;

      // Update storage
      await chrome.storage.local.set({
        [this.STORAGE_KEY]: remainingAttachments
      });

      console.log(`Bulk deleted ${deletedCount} attachments`);
      return {
        success: true,
        deletedCount: deletedCount,
        failedCount: attachmentIds.length - deletedCount,
        message: `Successfully deleted ${deletedCount} of ${attachmentIds.length} attachments`
      };
    } catch (error) {
      console.error('Error bulk deleting attachments:', error);
      return {
        success: false,
        message: `Failed to delete attachments: ${error.message}`
      };
    }
  }

  /**
   * Clear all attachments from storage
   * @returns {Promise<Object>} Clear operation result
   */
  async clearAllAttachments() {
    try {
      const attachments = await this.loadAttachments();
      const count = attachments.length;

      if (count === 0) {
        return {
          success: true,
          message: 'No attachments to clear'
        };
      }

      // Create backup before clearing
      const backupKey = `${this.STORAGE_KEY}_backup_${Date.now()}`;
      await chrome.storage.local.set({
        [backupKey]: {
          timestamp: new Date().toISOString(),
          attachments: attachments
        }
      });

      // Clear attachments
      await chrome.storage.local.set({
        [this.STORAGE_KEY]: []
      });

      console.log(`Cleared ${count} attachments (backup created: ${backupKey})`);
      return {
        success: true,
        clearedCount: count,
        backupKey: backupKey,
        message: `Cleared ${count} attachments. Backup created for recovery.`
      };
    } catch (error) {
      console.error('Error clearing attachments:', error);
      return {
        success: false,
        message: `Failed to clear attachments: ${error.message}`
      };
    }
  }

  /**
   * Restore attachments from backup
   * @param {string} backupKey - Backup key to restore from
   * @returns {Promise<Object>} Restore operation result
   */
  async restoreAttachmentsFromBackup(backupKey) {
    try {
      const result = await chrome.storage.local.get([backupKey]);
      const backup = result[backupKey];

      if (!backup || !backup.attachments) {
        return {
          success: false,
          message: 'Backup not found or invalid'
        };
      }

      // Validate backup data
      if (!Array.isArray(backup.attachments)) {
        return {
          success: false,
          message: 'Invalid backup data format'
        };
      }

      // Restore attachments
      await chrome.storage.local.set({
        [this.STORAGE_KEY]: backup.attachments
      });

      // Remove backup after successful restore
      await chrome.storage.local.remove([backupKey]);

      console.log(`Restored ${backup.attachments.length} attachments from backup`);
      return {
        success: true,
        restoredCount: backup.attachments.length,
        backupDate: backup.timestamp,
        message: `Successfully restored ${backup.attachments.length} attachments`
      };
    } catch (error) {
      console.error('Error restoring attachments from backup:', error);
      return {
        success: false,
        message: `Failed to restore from backup: ${error.message}`
      };
    }
  }

  /**
   * Get available backup keys for attachment restoration
   * @returns {Promise<Array>} Array of backup information objects
   */
  async getAvailableBackups() {
    try {
      const allData = await chrome.storage.local.get(null);
      const backupKeys = Object.keys(allData).filter(key => 
        key.startsWith(`${this.STORAGE_KEY}_backup_`)
      );

      const backups = backupKeys.map(key => {
        const backup = allData[key];
        return {
          key: key,
          timestamp: backup.timestamp,
          date: new Date(backup.timestamp).toLocaleDateString(),
          count: backup.attachments ? backup.attachments.length : 0,
          size: backup.attachments ? backup.attachments.reduce((sum, att) => sum + att.size, 0) : 0,
          sizeFormatted: backup.attachments ? this.formatFileSize(backup.attachments.reduce((sum, att) => sum + att.size, 0)) : '0 Bytes'
        };
      });

      // Sort by timestamp (newest first)
      backups.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

      return backups;
    } catch (error) {
      console.error('Error getting available backups:', error);
      throw new Error(`Failed to get backups: ${error.message}`);
    }
  }

  // Private helper methods

  /**
   * Extract file extension from filename
   * @private
   */
  _getFileExtension(filename) {
    if (!filename || typeof filename !== 'string') {
      return null;
    }
    
    const match = filename.toLowerCase().match(this.FILE_EXTENSION_PATTERN);
    return match ? match[1] : null;
  }

  /**
   * Read file as ArrayBuffer
   * @private
   */
  _readFileAsArrayBuffer(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      
      reader.onload = (event) => {
        resolve(event.target.result);
      };
      
      reader.onerror = (error) => {
        reject(new Error(`Failed to read file: ${error.message}`));
      };
      
      reader.readAsArrayBuffer(file);
    });
  }

  /**
   * Convert ArrayBuffer to base64 string
   * @private
   */
  _arrayBufferToBase64(buffer) {
    let binary = '';
    const bytes = new Uint8Array(buffer);
    const len = bytes.byteLength;
    
    for (let i = 0; i < len; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    
    return btoa(binary);
  }

  /**
   * Calculate checksum for file integrity verification
   * @private
   */
  async _calculateChecksum(arrayBuffer) {
    try {
      // Use SubtleCrypto API for SHA-256 hash
      const hashBuffer = await crypto.subtle.digest('SHA-256', arrayBuffer);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
      return hashHex;
    } catch (error) {
      // Fallback to simple checksum if SubtleCrypto is not available
      console.warn('SubtleCrypto not available, using simple checksum');
      const bytes = new Uint8Array(arrayBuffer);
      let checksum = 0;
      for (let i = 0; i < bytes.length; i++) {
        checksum = (checksum + bytes[i]) % 65536;
      }
      return checksum.toString(16);
    }
  }

  /**
   * Generate unique ID for attachments
   * @private
   */
  _generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  /**
   * Validate base64 data format
   * @private
   */
  _isValidBase64(data) {
    if (!data || typeof data !== 'string') {
      return false;
    }
    
    try {
      // Check if it's valid base64
      return btoa(atob(data)) === data;
    } catch (error) {
      return false;
    }
  }

  /**
   * Get file type icon for UI display
   * @private
   */
  _getFileTypeIcon(extension) {
    const icons = {
      'pdf': '📄',
      'doc': '📝',
      'docx': '📝'
    };
    
    return icons[extension.toLowerCase()] || '📎';
  }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = AttachmentManager;
} else if (typeof window !== 'undefined') {
  window.AttachmentManager = AttachmentManager;
}