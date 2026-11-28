/**
 * Unit Tests for AttachmentManager
 * Tests file validation, processing, encoding, and storage functionality
 */

// Mock Chrome APIs for testing
global.chrome = {
  storage: {
    local: {
      get: jest.fn(),
      set: jest.fn(),
      remove: jest.fn()
    }
  }
};

// Mock crypto.subtle for testing
global.crypto = {
  subtle: {
    digest: jest.fn()
  }
};

// Mock FileReader for testing
global.FileReader = class {
  constructor() {
    this.onload = null;
    this.onerror = null;
  }
  
  readAsArrayBuffer(file) {
    setTimeout(() => {
      if (this.onload) {
        // Create mock ArrayBuffer
        const buffer = new ArrayBuffer(file.size || 1024);
        this.onload({ target: { result: buffer } });
      }
    }, 0);
  }
};

const AttachmentManager = require('./attachmentManager');

describe('AttachmentManager', () => {
  let attachmentManager;
  let mockStorageManager;

  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks();
    
    // Mock storage manager
    mockStorageManager = {
      saveAttachments: jest.fn(),
      loadAttachments: jest.fn()
    };
    
    attachmentManager = new AttachmentManager(mockStorageManager);
    
    // Mock chrome storage responses
    chrome.storage.local.get.mockResolvedValue({});
    chrome.storage.local.set.mockResolvedValue();
    
    // Mock crypto.subtle.digest
    crypto.subtle.digest.mockResolvedValue(new ArrayBuffer(32));
  });

  describe('File Validation', () => {
    test('should accept valid PDF file under size limit', () => {
      const mockFile = new File(['test content'], 'resume.pdf', {
        type: 'application/pdf',
        size: 1024 * 1024 // 1MB
      });

      const result = attachmentManager.validateFile(mockFile);

      expect(result.success).toBe(true);
      expect(result.message).toBe('File validation passed');
      expect(result.fileInfo.extension).toBe('pdf');
      expect(result.fileInfo.type).toBe('application/pdf');
    });

    test('should accept valid DOC file', () => {
      const mockFile = new File(['test content'], 'resume.doc', {
        type: 'application/msword',
        size: 2 * 1024 * 1024 // 2MB
      });

      const result = attachmentManager.validateFile(mockFile);

      expect(result.success).toBe(true);
      expect(result.fileInfo.extension).toBe('doc');
      expect(result.fileInfo.type).toBe('application/msword');
    });

    test('should accept valid DOCX file', () => {
      const mockFile = new File(['test content'], 'resume.docx', {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        size: 3 * 1024 * 1024 // 3MB
      });

      const result = attachmentManager.validateFile(mockFile);

      expect(result.success).toBe(true);
      expect(result.fileInfo.extension).toBe('docx');
      expect(result.fileInfo.type).toBe('application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    });

    test('should reject file exceeding 10MB size limit', () => {
      // Create a proper mock file with the size property
      const mockFile = {
        name: 'large-resume.pdf',
        type: 'application/pdf',
        size: 11 * 1024 * 1024, // 11MB - exceeds limit
        constructor: File
      };
      
      // Make it look like a File instance
      Object.setPrototypeOf(mockFile, File.prototype);

      const result = attachmentManager.validateFile(mockFile);

      expect(result.success).toBe(false);
      expect(result.message).toContain('exceeds the 10MB limit');
    });

    test('should reject unsupported file types', () => {
      const mockFile = new File(['test content'], 'resume.txt', {
        type: 'text/plain',
        size: 1024
      });

      const result = attachmentManager.validateFile(mockFile);

      expect(result.success).toBe(false);
      expect(result.message).toContain('Unsupported file type');
      expect(result.message).toContain('PDF, DOC, DOCX');
    });

    test('should reject invalid file object', () => {
      const result = attachmentManager.validateFile(null);

      expect(result.success).toBe(false);
      expect(result.message).toBe('Invalid file object provided');
    });

    test('should handle file with no extension', () => {
      const mockFile = new File(['test content'], 'resume', {
        type: 'application/pdf',
        size: 1024
      });

      const result = attachmentManager.validateFile(mockFile);

      expect(result.success).toBe(false);
      expect(result.message).toContain('Unsupported file type');
    });

    test('should handle MIME type mismatch gracefully', () => {
      const mockFile = new File(['test content'], 'resume.pdf', {
        type: 'text/plain', // Wrong MIME type
        size: 1024
      });

      const result = attachmentManager.validateFile(mockFile);

      // Should still pass validation but log warning
      expect(result.success).toBe(true);
      expect(result.fileInfo.type).toBe('application/pdf'); // Should use expected type
    });
  });

  describe('File Processing', () => {
    test('should process valid file and return base64 encoded data', async () => {
      const mockFile = new File(['test content'], 'resume.pdf', {
        type: 'application/pdf',
        size: 1024
      });

      const result = await attachmentManager.processFile(mockFile);

      expect(result.success).toBe(true);
      expect(result.attachment).toBeDefined();
      expect(result.attachment.id).toBeDefined();
      expect(result.attachment.name).toBe('resume.pdf');
      expect(result.attachment.type).toBe('application/pdf');
      expect(result.attachment.data).toBeDefined();
      expect(result.attachment.checksum).toBeDefined();
      expect(result.attachment.uploaded).toBeDefined();
    });

    test('should reject invalid file during processing', async () => {
      const mockFile = new File(['test content'], 'resume.txt', {
        type: 'text/plain',
        size: 1024
      });

      const result = await attachmentManager.processFile(mockFile);

      expect(result.success).toBe(false);
      expect(result.message).toContain('Unsupported file type');
    });

    test('should handle file reading errors', async () => {
      const mockFile = new File(['test content'], 'resume.pdf', {
        type: 'application/pdf',
        size: 1024
      });

      // Mock FileReader to simulate error
      const originalFileReader = global.FileReader;
      global.FileReader = class {
        constructor() {
          this.onerror = null;
        }
        readAsArrayBuffer() {
          setTimeout(() => {
            if (this.onerror) {
              this.onerror(new Error('File read error'));
            }
          }, 0);
        }
      };

      const result = await attachmentManager.processFile(mockFile);

      expect(result.success).toBe(false);
      expect(result.message).toContain('File processing error');

      // Restore original FileReader
      global.FileReader = originalFileReader;
    });
  });

  describe('Storage Operations', () => {
    test('should save attachment to storage', async () => {
      const mockAttachment = {
        id: 'test-id',
        name: 'resume.pdf',
        type: 'application/pdf',
        size: 1024,
        data: 'base64data',
        checksum: 'checksum123'
      };

      chrome.storage.local.get.mockResolvedValue({
        bulkmail_attachments: []
      });

      const result = await attachmentManager.saveAttachment(mockAttachment);

      expect(result).toBe(true);
      expect(chrome.storage.local.set).toHaveBeenCalledWith({
        bulkmail_attachments: [mockAttachment]
      });
    });

    test('should not save duplicate attachments', async () => {
      const mockAttachment = {
        id: 'test-id',
        name: 'resume.pdf',
        type: 'application/pdf',
        size: 1024,
        data: 'base64data',
        checksum: 'checksum123'
      };

      chrome.storage.local.get.mockResolvedValue({
        bulkmail_attachments: [mockAttachment] // Already exists
      });

      const result = await attachmentManager.saveAttachment(mockAttachment);

      expect(result).toBe(true);
      // Should not call set again since it's a duplicate
      expect(chrome.storage.local.set).not.toHaveBeenCalled();
    });

    test('should load attachments from storage', async () => {
      const mockAttachments = [
        { id: '1', name: 'resume1.pdf' },
        { id: '2', name: 'resume2.doc' }
      ];

      chrome.storage.local.get.mockResolvedValue({
        bulkmail_attachments: mockAttachments
      });

      const result = await attachmentManager.loadAttachments();

      expect(result).toEqual(mockAttachments);
      expect(chrome.storage.local.get).toHaveBeenCalledWith(['bulkmail_attachments']);
    });

    test('should return empty array when no attachments stored', async () => {
      chrome.storage.local.get.mockResolvedValue({});

      const result = await attachmentManager.loadAttachments();

      expect(result).toEqual([]);
    });

    test('should get specific attachment by ID', async () => {
      const mockAttachments = [
        { id: '1', name: 'resume1.pdf' },
        { id: '2', name: 'resume2.doc' }
      ];

      chrome.storage.local.get.mockResolvedValue({
        bulkmail_attachments: mockAttachments
      });

      const result = await attachmentManager.getAttachment('2');

      expect(result).toEqual({ id: '2', name: 'resume2.doc' });
    });

    test('should return null for non-existent attachment ID', async () => {
      chrome.storage.local.get.mockResolvedValue({
        bulkmail_attachments: []
      });

      const result = await attachmentManager.getAttachment('non-existent');

      expect(result).toBeNull();
    });

    test('should delete attachment by ID', async () => {
      const mockAttachments = [
        { id: '1', name: 'resume1.pdf' },
        { id: '2', name: 'resume2.doc' }
      ];

      chrome.storage.local.get.mockResolvedValue({
        bulkmail_attachments: mockAttachments
      });

      const result = await attachmentManager.deleteAttachment('1');

      expect(result).toBe(true);
      expect(chrome.storage.local.set).toHaveBeenCalledWith({
        bulkmail_attachments: [{ id: '2', name: 'resume2.doc' }]
      });
    });

    test('should return false when deleting non-existent attachment', async () => {
      chrome.storage.local.get.mockResolvedValue({
        bulkmail_attachments: []
      });

      const result = await attachmentManager.deleteAttachment('non-existent');

      expect(result).toBe(false);
      expect(chrome.storage.local.set).not.toHaveBeenCalled();
    });
  });

  describe('EmailJS Integration', () => {
    test('should format attachment for EmailJS', () => {
      const mockAttachment = {
        id: 'test-id',
        name: 'resume.pdf',
        type: 'application/pdf',
        size: 1024,
        data: 'base64encodeddata',
        checksum: 'checksum123'
      };

      const result = attachmentManager.formatForEmailJS(mockAttachment);

      expect(result).toEqual({
        name: 'resume.pdf',
        data: 'base64encodeddata',
        type: 'application/pdf'
      });
    });

    test('should throw error for invalid attachment in EmailJS formatting', () => {
      expect(() => {
        attachmentManager.formatForEmailJS(null);
      }).toThrow('Invalid attachment object for EmailJS formatting');

      expect(() => {
        attachmentManager.formatForEmailJS({ name: 'test' }); // Missing data
      }).toThrow('Invalid attachment object for EmailJS formatting');
    });
  });

  describe('Utility Functions', () => {
    test('should format file sizes correctly', () => {
      expect(attachmentManager.formatFileSize(0)).toBe('0 Bytes');
      expect(attachmentManager.formatFileSize(1024)).toBe('1 KB');
      expect(attachmentManager.formatFileSize(1024 * 1024)).toBe('1 MB');
      expect(attachmentManager.formatFileSize(1536)).toBe('1.5 KB');
      expect(attachmentManager.formatFileSize(2.5 * 1024 * 1024)).toBe('2.5 MB');
    });

    test('should generate attachment statistics', async () => {
      const mockAttachments = [
        {
          id: '1',
          name: 'resume1.pdf',
          extension: 'pdf',
          size: 1024 * 1024,
          uploaded: '2023-01-01T00:00:00.000Z'
        },
        {
          id: '2',
          name: 'resume2.doc',
          extension: 'doc',
          size: 2 * 1024 * 1024,
          uploaded: '2023-01-02T00:00:00.000Z'
        },
        {
          id: '3',
          name: 'resume3.pdf',
          extension: 'pdf',
          size: 512 * 1024,
          uploaded: '2023-01-03T00:00:00.000Z'
        }
      ];

      chrome.storage.local.get.mockResolvedValue({
        bulkmail_attachments: mockAttachments
      });

      const stats = await attachmentManager.getAttachmentStats();

      expect(stats.count).toBe(3);
      expect(stats.totalSize).toBe(3.5 * 1024 * 1024); // 3.5MB
      expect(stats.typeBreakdown).toEqual({ PDF: 2, DOC: 1 });
      expect(stats.oldestUpload).toBe('2023-01-01T00:00:00.000Z');
      expect(stats.newestUpload).toBe('2023-01-03T00:00:00.000Z');
      expect(stats.totalSizeFormatted).toBe('3.5 MB');
    });

    test('should handle empty attachment list in statistics', async () => {
      chrome.storage.local.get.mockResolvedValue({
        bulkmail_attachments: []
      });

      const stats = await attachmentManager.getAttachmentStats();

      expect(stats.count).toBe(0);
      expect(stats.totalSize).toBe(0);
      expect(stats.typeBreakdown).toEqual({});
      expect(stats.oldestUpload).toBeNull();
      expect(stats.newestUpload).toBeNull();
      expect(stats.totalSizeFormatted).toBe('0 Bytes');
    });
  });

  describe('Error Handling', () => {
    test('should handle storage errors gracefully', async () => {
      chrome.storage.local.get.mockRejectedValue(new Error('Storage error'));

      await expect(attachmentManager.loadAttachments()).rejects.toThrow('Failed to load attachments');
    });

    test('should handle save errors gracefully', async () => {
      chrome.storage.local.set.mockRejectedValue(new Error('Storage error'));
      chrome.storage.local.get.mockResolvedValue({ bulkmail_attachments: [] });

      const mockAttachment = {
        id: 'test-id',
        name: 'resume.pdf',
        checksum: 'checksum123'
      };

      await expect(attachmentManager.saveAttachment(mockAttachment)).rejects.toThrow('Failed to save attachment');
    });

    test('should require StorageManager for save operations', async () => {
      const attachmentManagerWithoutStorage = new AttachmentManager(null);
      
      const mockAttachment = {
        id: 'test-id',
        name: 'resume.pdf'
      };

      await expect(attachmentManagerWithoutStorage.saveAttachment(mockAttachment)).rejects.toThrow('StorageManager not available');
    });

    test('should validate attachment object before saving', async () => {
      await expect(attachmentManager.saveAttachment(null)).rejects.toThrow('Invalid attachment object');
      await expect(attachmentManager.saveAttachment({})).rejects.toThrow('Invalid attachment object');
    });
  });

  describe('Enhanced Storage Management', () => {
    test('should replace existing attachment', async () => {
      const existingAttachment = {
        id: 'test-id',
        name: 'old.pdf',
        originalName: 'old.pdf',
        size: 1000,
        checksum: 'oldchecksum',
        uploaded: '2023-01-01T00:00:00.000Z'
      };

      const newFile = new File(['new content'], 'new.pdf', { 
        type: 'application/pdf', 
        size: 2000 
      });

      chrome.storage.local.get.mockResolvedValueOnce({ 
        bulkmail_attachments: [existingAttachment] 
      }).mockResolvedValueOnce({ 
        bulkmail_attachments: [existingAttachment] 
      });

      const result = await attachmentManager.replaceAttachment('test-id', newFile);
      
      expect(result.success).toBe(true);
      expect(result.attachment.id).toBe('test-id');
      expect(result.attachment.name).toBe('new.pdf');
      expect(result.attachment.previousVersion).toEqual({
        name: 'old.pdf',
        size: 1000,
        checksum: 'oldchecksum',
        uploaded: '2023-01-01T00:00:00.000Z'
      });
    });

    test('should fail to replace non-existent attachment', async () => {
      chrome.storage.local.get.mockResolvedValue({ 
        bulkmail_attachments: [] 
      });

      const newFile = new File(['content'], 'new.pdf', { 
        type: 'application/pdf', 
        size: 1000 
      });

      const result = await attachmentManager.replaceAttachment('non-existent', newFile);
      
      expect(result.success).toBe(false);
      expect(result.message).toBe('Attachment not found for replacement');
    });

    test('should create attachment preview', async () => {
      const attachment = {
        id: 'test-id',
        name: 'test.pdf',
        originalName: 'test.pdf',
        type: 'application/pdf',
        extension: 'pdf',
        size: 1000,
        data: 'base64data',
        uploaded: '2023-01-01T00:00:00.000Z',
        checksum: 'abcdef123456789'
      };

      chrome.storage.local.get.mockResolvedValue({ 
        bulkmail_attachments: [attachment] 
      });

      const result = await attachmentManager.createAttachmentPreview('test-id');
      
      expect(result.success).toBe(true);
      expect(result.preview).toHaveProperty('name', 'test.pdf');
      expect(result.preview).toHaveProperty('sizeFormatted', '1000 Bytes');
      expect(result.preview).toHaveProperty('uploadedFormatted');
      expect(result.preview.checksum).toBe('abcdef12...');
      expect(result.preview.extension).toBe('PDF');
      expect(result.preview.isReplaceable).toBe(true);
      expect(result.preview.isDeletable).toBe(true);
    });

    test('should get attachment selection list', async () => {
      const attachments = [
        {
          id: '1',
          name: 'file1.pdf',
          extension: 'pdf',
          size: 1000,
          uploaded: '2023-01-01T00:00:00.000Z'
        },
        {
          id: '2',
          name: 'file2.doc',
          extension: 'doc',
          size: 2000,
          uploaded: '2023-01-02T00:00:00.000Z'
        }
      ];

      chrome.storage.local.get.mockResolvedValue({ 
        bulkmail_attachments: attachments 
      });

      const result = await attachmentManager.getAttachmentSelectionList();
      
      expect(result).toHaveLength(2);
      expect(result[0]).toHaveProperty('displayName', 'file2.doc (1.95 KB)');
      expect(result[0]).toHaveProperty('icon', '📝');
      expect(result[0]).toHaveProperty('tooltip');
      expect(result[0].isSelected).toBe(false);
      // Should be sorted by upload date (newest first)
      expect(result[0].id).toBe('2');
      expect(result[1].id).toBe('1');
    });

    test('should bulk delete attachments', async () => {
      const attachments = [
        { id: '1', name: 'file1.pdf' },
        { id: '2', name: 'file2.doc' },
        { id: '3', name: 'file3.docx' }
      ];

      chrome.storage.local.get.mockResolvedValue({ 
        bulkmail_attachments: attachments 
      });

      const result = await attachmentManager.bulkDeleteAttachments(['1', '3']);
      
      expect(result.success).toBe(true);
      expect(result.deletedCount).toBe(2);
      expect(result.failedCount).toBe(0);
      expect(chrome.storage.local.set).toHaveBeenCalledWith({
        bulkmail_attachments: [{ id: '2', name: 'file2.doc' }]
      });
    });

    test('should handle empty bulk delete gracefully', async () => {
      const result = await attachmentManager.bulkDeleteAttachments([]);
      
      expect(result.success).toBe(false);
      expect(result.message).toBe('No attachment IDs provided for deletion');
    });

    test('should clear all attachments with backup', async () => {
      const attachments = [
        { id: '1', name: 'file1.pdf' },
        { id: '2', name: 'file2.doc' }
      ];

      chrome.storage.local.get.mockResolvedValue({ 
        bulkmail_attachments: attachments 
      });

      const result = await attachmentManager.clearAllAttachments();
      
      expect(result.success).toBe(true);
      expect(result.clearedCount).toBe(2);
      expect(result.backupKey).toMatch(/bulkmail_attachments_backup_/);
      expect(result.message).toContain('Backup created for recovery');
      
      // Should create backup and clear attachments
      expect(chrome.storage.local.set).toHaveBeenCalledTimes(2);
    });

    test('should handle clearing empty attachment list', async () => {
      chrome.storage.local.get.mockResolvedValue({ 
        bulkmail_attachments: [] 
      });

      const result = await attachmentManager.clearAllAttachments();
      
      expect(result.success).toBe(true);
      expect(result.message).toBe('No attachments to clear');
    });
  });

  describe('Backup and Restore', () => {
    test('should restore attachments from backup', async () => {
      const backupData = {
        timestamp: '2023-01-01T00:00:00.000Z',
        attachments: [
          { id: '1', name: 'file1.pdf' },
          { id: '2', name: 'file2.doc' }
        ]
      };

      chrome.storage.local.get.mockResolvedValue({ 
        'backup_key': backupData 
      });

      const result = await attachmentManager.restoreAttachmentsFromBackup('backup_key');
      
      expect(result.success).toBe(true);
      expect(result.restoredCount).toBe(2);
      expect(chrome.storage.local.set).toHaveBeenCalledWith({
        bulkmail_attachments: backupData.attachments
      });
      expect(chrome.storage.local.remove).toHaveBeenCalledWith(['backup_key']);
    });

    test('should fail to restore from invalid backup', async () => {
      chrome.storage.local.get.mockResolvedValue({});

      const result = await attachmentManager.restoreAttachmentsFromBackup('invalid_key');
      
      expect(result.success).toBe(false);
      expect(result.message).toBe('Backup not found or invalid');
    });

    test('should get available backups', async () => {
      const allData = {
        'bulkmail_attachments_backup_1': {
          timestamp: '2023-01-01T00:00:00.000Z',
          attachments: [{ id: '1', name: 'file1.pdf', size: 1000 }]
        },
        'bulkmail_attachments_backup_2': {
          timestamp: '2023-01-02T00:00:00.000Z',
          attachments: [{ id: '2', name: 'file2.doc', size: 2000 }]
        },
        'other_data': 'should be ignored'
      };

      chrome.storage.local.get.mockResolvedValue(allData);

      const backups = await attachmentManager.getAvailableBackups();
      
      expect(backups).toHaveLength(2);
      expect(backups[0].key).toBe('bulkmail_attachments_backup_2'); // Newest first
      expect(backups[0].count).toBe(1);
      expect(backups[0].sizeFormatted).toBe('1.95 KB');
      expect(backups[1].key).toBe('bulkmail_attachments_backup_1');
    });
  });

  describe('Private Helper Methods', () => {
    test('should extract file extensions correctly', () => {
      expect(attachmentManager._getFileExtension('resume.pdf')).toBe('pdf');
      expect(attachmentManager._getFileExtension('document.DOC')).toBe('doc');
      expect(attachmentManager._getFileExtension('file.DOCX')).toBe('docx');
      expect(attachmentManager._getFileExtension('noextension')).toBeNull();
      expect(attachmentManager._getFileExtension('')).toBeNull();
      expect(attachmentManager._getFileExtension(null)).toBeNull();
    });

    test('should generate unique IDs', () => {
      const id1 = attachmentManager._generateId();
      const id2 = attachmentManager._generateId();
      
      expect(id1).toBeDefined();
      expect(id2).toBeDefined();
      expect(id1).not.toBe(id2);
      expect(typeof id1).toBe('string');
      expect(typeof id2).toBe('string');
    });

    test('should convert ArrayBuffer to base64', () => {
      const buffer = new ArrayBuffer(4);
      const view = new Uint8Array(buffer);
      view[0] = 72; // 'H'
      view[1] = 101; // 'e'
      view[2] = 108; // 'l'
      view[3] = 108; // 'l'

      const base64 = attachmentManager._arrayBufferToBase64(buffer);
      
      expect(base64).toBe(btoa('Hell'));
    });
  });
});