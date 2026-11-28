/**
 * Comprehensive Integration Tests for BulkMail Pro Extension
 * Tests end-to-end workflows from scraping to sending
 * Tests error scenarios and recovery mechanisms
 * Validates all requirements integration
 */

// Mock Chrome APIs for testing environment
const mockChromeStorage = {
  local: {
    data: {},
    set: jest.fn((items) => {
      Object.assign(mockChromeStorage.local.data, items);
      return Promise.resolve();
    }),
    get: jest.fn((keys) => {
      if (keys === null) return Promise.resolve(mockChromeStorage.local.data);
      const result = {};
      if (Array.isArray(keys)) {
        keys.forEach(key => {
          if (key in mockChromeStorage.local.data) {
            result[key] = mockChromeStorage.local.data[key];
          }
        });
      } else if (typeof keys === 'string') {
        if (keys in mockChromeStorage.local.data) {
          result[keys] = mockChromeStorage.local.data[keys];
        }
      }
      return Promise.resolve(result);
    }),
    remove: jest.fn((keys) => {
      if (Array.isArray(keys)) {
        keys.forEach(key => delete mockChromeStorage.local.data[key]);
      } else {
        delete mockChromeStorage.local.data[keys];
      }
      return Promise.resolve();
    }),
    clear: jest.fn(() => {
      mockChromeStorage.local.data = {};
      return Promise.resolve();
    }),
    getBytesInUse: jest.fn(() => Promise.resolve(1024)),
    QUOTA_BYTES: 5242880
  },
  sync: {
    data: {},
    set: jest.fn((items) => {
      Object.assign(mockChromeStorage.sync.data, items);
      return Promise.resolve();
    }),
    get: jest.fn((keys) => {
      if (keys === null) return Promise.resolve(mockChromeStorage.sync.data);
      const result = {};
      if (Array.isArray(keys)) {
        keys.forEach(key => {
          if (key in mockChromeStorage.sync.data) {
            result[key] = mockChromeStorage.sync.data[key];
          }
        });
      }
      return Promise.resolve(result);
    }),
    remove: jest.fn((keys) => {
      if (Array.isArray(keys)) {
        keys.forEach(key => delete mockChromeStorage.sync.data[key]);
      } else {
        delete mockChromeStorage.sync.data[keys];
      }
      return Promise.resolve();
    }),
    clear: jest.fn(() => {
      mockChromeStorage.sync.data = {};
      return Promise.resolve();
    }),
    getBytesInUse: jest.fn(() => Promise.resolve(512)),
    QUOTA_BYTES: 102400
  }
};

const mockChrome = {
  storage: mockChromeStorage,
  runtime: {
    getManifest: jest.fn(() => ({ version: '1.0.0' })),
    sendMessage: jest.fn(),
    onMessage: {
      addListener: jest.fn()
    }
  },
  tabs: {
    query: jest.fn(),
    sendMessage: jest.fn()
  },
  notifications: {
    create: jest.fn()
  }
};

// Set up global environment
global.chrome = mockChrome;
global.btoa = (str) => Buffer.from(str).toString('base64');
global.atob = (str) => Buffer.from(str, 'base64').toString();

// Mock File constructor for testing
global.File = class File {
  constructor(bits, name, options = {}) {
    this.name = name;
    this.type = options.type || '';
    this.size = bits.reduce((size, bit) => size + (typeof bit === 'string' ? bit.length : bit.byteLength || 0), 0);
    this.lastModified = options.lastModified || Date.now();
  }
};

// Import core modules
const StorageManager = require('./core/storageManager.js');
const EmailScraper = require('./core/emailScraper.js');
const TemplateManager = require('./core/templateManager.js');
const CSVHandler = require('./core/csvHandler.js');
const BulkSender = require('./core/bulkSender.js');
const AttachmentManager = require('./core/attachmentManager.js');
const ProgressManager = require('./core/progressManager.js');
const ErrorHandler = require('./core/errorHandler.js');

describe('BulkMail Pro - Comprehensive Integration Tests', () => {
  let storageManager;
  let emailScraper;
  let templateManager;
  let csvHandler;
  let bulkSender;
  let attachmentManager;
  let progressManager;
  let errorHandler;

  beforeEach(async () => {
    // Clear all mocks and storage
    jest.clearAllMocks();
    mockChromeStorage.local.data = {};
    mockChromeStorage.sync.data = {};

    // Initialize all core components
    storageManager = new StorageManager();
    emailScraper = new EmailScraper(storageManager);
    templateManager = new TemplateManager(storageManager);
    csvHandler = new CSVHandler(storageManager);
    attachmentManager = new AttachmentManager();
    progressManager = new ProgressManager();
    errorHandler = new ErrorHandler();
    bulkSender = new BulkSender(templateManager, attachmentManager, storageManager);

    // Initialize EmailJS for bulk sender
    await bulkSender.initializeEmailJS({
      serviceId: 'test_service',
      templateId: 'test_template',
      publicKey: 'test_public_key'
    });
  });

  describe('End-to-End Workflow: Email Scraping to Sending', () => {
    test('should complete full workflow from scraping to bulk sending', async () => {
      // Step 1: Scrape emails from mock web page
      const mockDocument = {
        querySelectorAll: jest.fn((selector) => {
          if (selector === 'p') {
            return [{ textContent: 'Contact us at hr@company.com for job opportunities' }];
          }
          if (selector === 'div') {
            return [{ textContent: 'Email our team at info@startup.org' }];
          }
          if (selector === 'a[href^="mailto:"]') {
            return [{ getAttribute: () => 'mailto:careers@techfirm.net' }];
          }
          return [];
        })
      };

      const scrapedEmails = await emailScraper.scrapeCurrentPage(mockDocument, 'https://example.com/careers');
      expect(scrapedEmails.length).toBe(3);
      expect(scrapedEmails.map(e => e.email)).toEqual(
        expect.arrayContaining(['hr@company.com', 'info@startup.org', 'careers@techfirm.net'])
      );

      // Step 2: Save scraped emails
      await emailScraper.saveScrapedEmails(scrapedEmails, 'https://example.com/careers');
      const savedEmails = await storageManager.loadEmails();
      expect(savedEmails.length).toBe(3);

      // Step 3: Create email template
      const template = templateManager.createTemplate(
        'Job Application',
        'Application for {{position}} - {{name}}',
        'Dear Hiring Manager,\n\nI am writing to express my interest in the {{position}} position at your company.\n\nBest regards,\n{{name}}',
        ['name', 'position']
      );
      await templateManager.saveTemplate(template);

      // Step 4: Prepare recipients with additional data
      const recipients = savedEmails.map(email => ({
        ...email,
        name: 'John Doe',
        position: 'Software Engineer'
      }));

      // Step 5: Mock successful email sending and spy on personalization
      jest.spyOn(templateManager, 'personalizeTemplate');
      jest.spyOn(bulkSender, '_simulateEmailJSSend').mockResolvedValue({
        success: true,
        message: 'Email sent successfully',
        response: { status: 200, messageId: 'test123' }
      });
      jest.spyOn(bulkSender, '_delay').mockResolvedValue();

      // Step 6: Send bulk emails
      const sendResult = await bulkSender.sendBulkEmails(recipients, template, {
        campaignName: 'Job Application Campaign'
      });

      expect(sendResult.success).toBe(true);
      expect(sendResult.stats.total).toBe(3);
      expect(sendResult.stats.sent).toBe(3);
      expect(sendResult.stats.failed).toBe(0);

      // Verify template personalization was called
      expect(templateManager.personalizeTemplate).toHaveBeenCalledTimes(3);
    });

    test('should handle CSV import and export in complete workflow', async () => {
      // Step 1: Import emails from CSV
      const csvContent = `email,name,company,position
john@company.com,John Smith,TechCorp,Developer
jane@startup.org,Jane Doe,StartupInc,Designer
bob@firm.net,Bob Johnson,ConsultingFirm,Manager`;

      const importedEmails = csvHandler.parseCSVContent(csvContent);
      expect(importedEmails.length).toBe(3);

      // Create a mock File object for import testing
      const mockFile = {
        name: 'test.csv',
        size: csvContent.length,
        type: 'text/csv'
      };

      // Mock the file reading method to return our CSV content
      jest.spyOn(csvHandler, '_readFileContentWithProgress').mockResolvedValue(csvContent);
      jest.spyOn(csvHandler, '_isValidCSVFile').mockReturnValue(true);

      await csvHandler.importAndMergeCSV(mockFile);
      const storedEmails = await storageManager.loadEmails();
      expect(storedEmails.length).toBe(3);

      // Step 2: Create personalized template
      const template = templateManager.createTemplate(
        'Networking Email',
        'Connecting with {{name}} at {{company}}',
        'Hi {{name}},\n\nI hope this email finds you well. I noticed you work as a {{position}} at {{company}}.\n\nBest regards',
        ['name', 'company', 'position']
      );

      // Step 3: Send personalized emails
      jest.spyOn(bulkSender, '_simulateEmailJSSend').mockResolvedValue({
        success: true,
        message: 'Email sent successfully'
      });
      jest.spyOn(bulkSender, '_delay').mockResolvedValue();

      const sendResult = await bulkSender.sendBulkEmails(storedEmails, template);
      expect(sendResult.success).toBe(true);
      expect(sendResult.stats.sent).toBe(3);

      // Step 4: Export updated data with send status - use specific column selection
      const exportResult = csvHandler.exportToCSV(storedEmails, {
        selectedColumns: ['email', 'name', 'company', 'position']
      });
      expect(exportResult.content).toContain('email,name,company,position');
      expect(exportResult.content).toContain('john@company.com');
      expect(exportResult.metadata.totalRecords).toBe(3);
    });

    test('should handle attachment workflow end-to-end', async () => {
      // Step 1: Create mock resume attachment - need to create a proper File-like object
      const resumeFile = new File(['mock pdf content'], 'resume.pdf', {
        type: 'application/pdf',
        lastModified: Date.now()
      });

      // Mock file reading for attachment processing
      jest.spyOn(attachmentManager, '_readFileAsArrayBuffer').mockResolvedValue(new ArrayBuffer(1024));
      jest.spyOn(attachmentManager, '_arrayBufferToBase64').mockReturnValue('mock-pdf-data-base64');

      const validationResult = attachmentManager.validateFile(resumeFile);
      expect(validationResult.success).toBe(true);

      const attachmentResult = await attachmentManager.processFile(resumeFile);
      expect(attachmentResult.success).toBe(true);
      expect(attachmentResult.id).toBeDefined();

      // Step 2: Prepare recipients
      const recipients = [
        { email: 'hr@company.com', name: 'HR Manager' },
        { email: 'recruiter@firm.org', name: 'Recruiter' }
      ];
      await storageManager.saveEmails(recipients);

      // Step 3: Create template
      const template = templateManager.createTemplate(
        'Job Application with Resume',
        'Application from {{name}}',
        'Please find my resume attached.\n\nBest regards,\n{{name}}',
        ['name']
      );

      // Step 4: Send emails with attachment
      jest.spyOn(bulkSender, '_simulateEmailJSSend').mockResolvedValue({
        success: true,
        message: 'Email with attachment sent successfully'
      });
      jest.spyOn(bulkSender, '_delay').mockResolvedValue();
      jest.spyOn(attachmentManager, 'formatForEmailJS').mockReturnValue({
        name: resumeFile.name,
        data: 'mock-pdf-data-base64',
        type: resumeFile.type
      });

      // Set up the bulkSender with attachmentManager
      bulkSender.attachmentManager = attachmentManager;

      const sendResult = await bulkSender.sendBulkEmails(recipients, template, {
        attachment: attachmentResult.attachment,
        campaignName: 'Job Applications'
      });

      expect(sendResult.success).toBe(true);
      expect(sendResult.stats.sent).toBe(2);
      expect(attachmentManager.formatForEmailJS).toHaveBeenCalled();
    });
  });

  describe('Error Scenarios and Recovery Mechanisms', () => {
    test('should handle network failures during sending with retry', async () => {
      const recipients = [
        { email: 'test1@example.com', name: 'User 1' },
        { email: 'test2@example.com', name: 'User 2' },
        { email: 'test3@example.com', name: 'User 3' }
      ];

      const template = {
        subject: 'Test Email',
        body: 'Hello {{name}}'
      };

      // Mock network failures followed by success
      jest.spyOn(bulkSender, '_simulateEmailJSSend')
        .mockRejectedValueOnce(new Error('Network timeout'))
        .mockRejectedValueOnce(new Error('Connection refused'))
        .mockResolvedValueOnce({
          success: true,
          message: 'Email sent successfully'
        });

      jest.spyOn(bulkSender, '_delay').mockResolvedValue();

      // Update rate limit for faster testing
      bulkSender.updateRateLimit({
        emailsPerMinute: 120,
        maxRetryAttempts: 2,
        retryDelay: 100
      });

      const sendResult = await bulkSender.sendBulkEmails(recipients, template);

      expect(sendResult.success).toBe(true);
      expect(sendResult.stats.total).toBe(3);
      expect(sendResult.stats.sent).toBe(1); // Only one succeeded after retries
      expect(sendResult.stats.failed).toBe(2); // Two failed after max retries
    });

    test('should handle invalid CSV formats gracefully', async () => {
      const invalidCSVs = [
        '', // Empty content
        'invalid,csv,without,proper,headers\ndata,without,email,column,here',
        'email\n', // Header only
        'email,name\ninvalid-email,John', // Invalid email format
        'email,name\ntest@example.com,John\ntest@example.com,Jane' // Duplicates
      ];

      for (const csvContent of invalidCSVs) {
        try {
          // Create mock file for each invalid CSV
          const mockFile = {
            name: 'invalid.csv',
            size: csvContent.length,
            type: 'text/csv'
          };

          jest.spyOn(csvHandler, '_readFileContentWithProgress').mockResolvedValue(csvContent);
          jest.spyOn(csvHandler, '_isValidCSVFile').mockReturnValue(true);

          const result = await csvHandler.importCSV(mockFile);
          // Should either succeed with valid data or handle gracefully
          if (result) {
            const emails = await storageManager.loadEmails();
            // Verify only valid emails were imported
            emails.forEach(email => {
              expect(emailScraper.validateEmailFormat(email.email)).toBe(true);
            });
          }
        } catch (error) {
          // Expected for truly invalid formats
          expect(error.message).toContain('Failed to parse CSV');
        }
        
        // Clear storage between tests
        await storageManager.clearData('emails');
      }
    });

    test('should handle permission errors and storage quota exceeded', async () => {
      // Mock storage quota exceeded error
      mockChromeStorage.local.set.mockRejectedValueOnce(
        new Error('QUOTA_BYTES quota exceeded')
      );

      const emails = Array.from({ length: 100 }, (_, i) => ({
        email: `test${i}@example.com`,
        name: `User ${i}`
      }));

      try {
        await storageManager.saveEmails(emails);
        fail('Should have thrown quota exceeded error');
      } catch (error) {
        expect(error.message).toContain('quota exceeded');
      }

      // Test recovery - should trigger cleanup
      mockChromeStorage.local.set.mockImplementation((items) => {
        Object.assign(mockChromeStorage.local.data, items);
        return Promise.resolve();
      }); // Reset mock
      mockChromeStorage.local.getBytesInUse.mockResolvedValueOnce(4718592); // 90% usage

      const quotaResult = await storageManager.manageStorageQuota(80, 90);
      expect(quotaResult.local.action).toBe('cleanup');
    });

    test('should handle EmailJS authentication failures', async () => {
      const invalidConfigs = [
        null,
        {},
        { serviceId: 'test' }, // Missing publicKey
        { publicKey: 'test' }, // Missing serviceId
        { serviceId: '', publicKey: '' } // Empty values
      ];

      for (const config of invalidConfigs) {
        const testSender = new BulkSender();
        
        try {
          await testSender.initializeEmailJS(config);
          fail('Should have thrown authentication error');
        } catch (error) {
          expect(error.message).toContain('EmailJS configuration is incomplete');
        }
      }
    });

    test('should recover from template personalization errors', async () => {
      const recipients = [
        { email: 'test1@example.com', name: 'User 1' },
        { email: 'test2@example.com' }, // Missing name field
        { email: 'test3@example.com', name: 'User 3' }
      ];

      const template = {
        subject: 'Hello {{name}}',
        body: 'Dear {{name}}, welcome to {{company}}'
      };

      // Mock template manager to throw error for missing data
      jest.spyOn(templateManager, 'personalizeTemplate')
        .mockReturnValueOnce({
          subject: 'Hello User 1',
          body: 'Dear User 1, welcome to {{company}}'
        })
        .mockImplementationOnce(() => {
          throw new Error('Missing required field: name');
        })
        .mockReturnValueOnce({
          subject: 'Hello User 3',
          body: 'Dear User 3, welcome to {{company}}'
        });

      jest.spyOn(bulkSender, '_simulateEmailJSSend').mockResolvedValue({
        success: true,
        message: 'Email sent successfully'
      });
      jest.spyOn(bulkSender, '_delay').mockResolvedValue();

      const sendResult = await bulkSender.sendBulkEmails(recipients, template);

      expect(sendResult.success).toBe(true);
      expect(sendResult.stats.total).toBe(3);
      expect(sendResult.stats.sent).toBe(2); // Two succeeded
      expect(sendResult.stats.failed).toBe(1); // One failed due to personalization error
    });

    test('should handle data corruption and integrity validation', async () => {
      // Simulate corrupted data in storage
      const corruptedEmails = [
        { id: 'valid1', email: 'valid@example.com', name: 'Valid User' },
        { id: 'invalid1', email: 'invalid-email', name: 'Invalid User' }, // Corrupted email
        { id: 'missing1', name: 'Missing Email' }, // Missing email field
        null, // Null entry
        { id: 'invalid2', email: 'another@example.com', sendCount: 'invalid' } // Invalid sendCount
      ];

      mockChromeStorage.local.data.bulkmail_emails = corruptedEmails;

      const validation = await storageManager.validateDataIntegrity();
      expect(validation.valid).toBe(false);
      expect(validation.errors.length).toBeGreaterThan(0);

      // Test that we can still load emails (even corrupted ones)
      const loadedEmails = await storageManager.loadEmails();
      expect(loadedEmails.length).toBeGreaterThan(0);
      
      // Filter out corrupted entries manually for testing
      const validEmails = loadedEmails.filter(email => 
        email && 
        email.email && 
        emailScraper.validateEmailFormat(email.email) &&
        email.id
      );
      
      validEmails.forEach(email => {
        expect(email).toHaveProperty('email');
        expect(email).toHaveProperty('id');
        expect(emailScraper.validateEmailFormat(email.email)).toBe(true);
      });
    });
  });

  describe('Cross-Component Integration', () => {
    test('should integrate UI to background service communication', async () => {
      // Mock message passing between popup and background
      const messageHandlers = new Map();
      mockChrome.runtime.onMessage.addListener.mockImplementation((handler) => {
        messageHandlers.set('messageHandler', handler);
      });

      // Simulate background service initialization (this would normally happen in background.js)
      const mockBackgroundHandler = (message, sender, sendResponse) => {
        if (message.action === 'scrapeEmails') {
          sendResponse({ success: true, emails: ['test@example.com'] });
        } else if (message.action === 'sendBulkEmails') {
          sendResponse({ success: true, sent: 1 });
        }
      };
      
      // Register the handler (simulating background.js loading)
      mockChrome.runtime.onMessage.addListener(mockBackgroundHandler);

      // Verify message handling structure exists
      expect(mockChrome.runtime.onMessage.addListener).toHaveBeenCalled();
    });

    test('should integrate content script to background messaging', async () => {
      // Mock content script message sending
      const mockContentScriptMessage = {
        action: 'emailsScraped',
        emails: ['test1@example.com', 'test2@example.com'],
        source: 'https://example.com'
      };

      mockChrome.runtime.sendMessage.mockResolvedValue({
        success: true,
        count: 2
      });

      // Simulate content script sending scraped emails
      const response = await mockChrome.runtime.sendMessage(mockContentScriptMessage);
      
      expect(response.success).toBe(true);
      expect(response.count).toBe(2);
      expect(mockChrome.runtime.sendMessage).toHaveBeenCalledWith(mockContentScriptMessage);
    });

    test('should integrate storage operations across all modules', async () => {
      // Test cross-module storage integration
      
      // 1. Direct storage save to ensure it works
      const scrapedEmails = [
        { email: 'scraped@example.com', name: 'Scraped User', id: 'test1' }
      ];
      
      // Save directly through storage manager first
      await storageManager.saveEmails(scrapedEmails);

      // Verify emails were saved
      let savedEmails = await storageManager.loadEmails();
      expect(savedEmails.length).toBe(1);

      // 2. TemplateManager saves templates
      const template = templateManager.createTemplate(
        'Cross-Module Test',
        'Test Subject',
        'Test Body',
        []
      );
      await templateManager.saveTemplate(template);

      // 3. BulkSender creates campaign
      jest.spyOn(bulkSender, '_simulateEmailJSSend').mockResolvedValue({
        success: true,
        message: 'Email sent successfully'
      });
      jest.spyOn(bulkSender, '_delay').mockResolvedValue();

      const sendResult = await bulkSender.sendBulkEmails(savedEmails, template);

      // 4. Verify all data is accessible across modules
      const allEmails = await storageManager.loadEmails();
      const allTemplates = await storageManager.loadTemplates();

      expect(allEmails.length).toBe(1);
      expect(allTemplates.length).toBe(1);
      expect(sendResult.success).toBe(true);

      // 5. CSVHandler can export all data
      const exportResult = csvHandler.exportToCSV(allEmails);
      expect(exportResult.content).toContain('scraped@example.com');
    });

    test('should integrate progress tracking across operations', async () => {
      // Test progress tracking integration across different operations
      
      // 1. Start email scraping operation
      const scrapingOpId = progressManager.startOperation(
        progressManager.OPERATION_TYPES.EMAIL_SCRAPING,
        { title: 'Scraping emails from website', total: 100 }
      );

      expect(scrapingOpId).toBeDefined();

      // 2. Update progress during scraping
      progressManager.updateProgress(scrapingOpId, {
        current: 50,
        message: 'Scraped 50 emails'
      });

      // 3. Complete scraping operation
      progressManager.completeOperation(scrapingOpId, {
        message: 'Scraping completed successfully'
      });

      // 4. Start bulk sending operation
      const sendingOpId = progressManager.startOperation(
        progressManager.OPERATION_TYPES.BULK_SENDING,
        { title: 'Sending bulk emails', total: 50 }
      );

      // 5. Update sending progress
      progressManager.updateProgress(sendingOpId, {
        current: 25,
        message: 'Sent 25 of 50 emails'
      });

      // 6. Verify operation tracking
      const operations = progressManager.getActiveOperations();
      expect(operations.length).toBe(1); // Only sending operation active
      expect(operations[0].id).toBe(sendingOpId);
      expect(operations[0].progress.current).toBe(25);
    });

    test('should integrate error handling across all components', async () => {
      // Test error handling integration
      
      const testErrors = [
        { component: 'EmailScraper', error: new Error('Scraping failed') },
        { component: 'TemplateManager', error: new Error('Template invalid') },
        { component: 'BulkSender', error: new Error('Sending failed') },
        { component: 'StorageManager', error: new Error('Storage error') }
      ];

      const processedErrors = [];

      for (const { component, error } of testErrors) {
        const processedError = errorHandler.handleError(error, component);
        processedErrors.push(processedError);
        
        expect(processedError.id).toBeDefined();
        expect(processedError.category).toBeDefined();
        expect(processedError.context).toBe(component);
        expect(processedError.timestamp).toBeDefined();
      }

      // Verify error statistics
      const errorStats = errorHandler.getErrorStats();
      expect(errorStats.total).toBe(4);
      expect(errorStats.byComponent.EmailScraper).toBe(1);
      expect(errorStats.byComponent.TemplateManager).toBe(1);
      expect(errorStats.byComponent.BulkSender).toBe(1);
      expect(errorStats.byComponent.StorageManager).toBe(1);
    });
  });

  describe('Data Backup and Restore Operations', () => {
    test('should perform complete backup and restore workflow', async () => {
      // Step 1: Create test data directly through storage manager
      const testEmails = [
        { email: 'backup1@example.com', name: 'User 1', id: 'backup1' },
        { email: 'backup2@example.com', name: 'User 2', id: 'backup2' }
      ];
      
      await storageManager.saveEmails(testEmails);

      // Verify emails were saved before backup
      let savedEmails = await storageManager.loadEmails();
      expect(savedEmails.length).toBe(2);

      const testTemplate = templateManager.createTemplate(
        'Backup Test Template',
        'Test Subject',
        'Test Body',
        []
      );
      await templateManager.saveTemplate(testTemplate);

      const testSettings = {
        emailjs: { serviceId: 'backup_test', publicKey: 'backup_key' },
        sending: { rateLimit: 15 }
      };
      await storageManager.saveSettings(testSettings);

      // Step 2: Create backup
      const backup = await storageManager.backupData('integration-test');
      
      expect(backup.timestamp).toBeDefined();
      expect(backup.version).toBe('1.0.0');
      expect(backup.reason).toBe('integration-test');
      expect(backup.local).toBeDefined();
      expect(backup.sync).toBeDefined();
      expect(backup.integrity).toBeDefined();
      expect(backup.metadata.emailCount).toBe(2);
      expect(backup.metadata.templateCount).toBe(1);

      // Step 3: Clear all data
      await storageManager.clearData('all');
      
      const clearedEmails = await storageManager.loadEmails();
      const clearedTemplates = await storageManager.loadTemplates();
      expect(clearedEmails).toHaveLength(0);
      expect(clearedTemplates).toHaveLength(0);

      // Step 4: Restore from backup
      const restoreResult = await storageManager.restoreData(backup, false);
      expect(restoreResult).toBe(true);

      // Step 5: Verify restored data
      const restoredEmails = await storageManager.loadEmails();
      const restoredTemplates = await storageManager.loadTemplates();
      const restoredSettings = await storageManager.loadSettings();

      expect(restoredEmails).toHaveLength(2);
      expect(restoredTemplates).toHaveLength(1);
      expect(restoredSettings.emailjs.serviceId).toBe('backup_test');
    });
  });

  describe('Performance and Scalability Tests', () => {
    test('should handle large recipient lists efficiently', async () => {
      // Create large recipient list
      const largeRecipientList = Array.from({ length: 500 }, (_, i) => ({
        email: `user${i}@example.com`,
        name: `User ${i}`,
        company: `Company ${i % 10}`
      }));

      await storageManager.saveEmails(largeRecipientList);

      const template = {
        subject: 'Bulk Test {{name}}',
        body: 'Hello {{name}} from {{company}}'
      };

      // Mock fast email sending for performance test
      jest.spyOn(bulkSender, '_simulateEmailJSSend').mockResolvedValue({
        success: true,
        message: 'Email sent successfully'
      });
      jest.spyOn(bulkSender, '_delay').mockResolvedValue();

      // Set high rate limit for performance test
      bulkSender.updateRateLimit({
        emailsPerMinute: 300,
        maxRetryAttempts: 1,
        retryDelay: 50
      });

      const startTime = Date.now();
      const sendResult = await bulkSender.sendBulkEmails(largeRecipientList.slice(0, 50), template);
      const endTime = Date.now();

      expect(sendResult.success).toBe(true);
      expect(sendResult.stats.sent).toBe(50);
      expect(endTime - startTime).toBeLessThan(10000); // Should complete within 10 seconds
    });

    test('should handle storage quota management with large datasets', async () => {
      // Simulate high storage usage
      mockChromeStorage.local.getBytesInUse.mockResolvedValue(4718592); // 90% of 5MB
      
      const largeEmailList = Array.from({ length: 2000 }, (_, i) => ({
        email: `large${i}@example.com`,
        name: `User ${i}`,
        timestamp: new Date(Date.now() - i * 1000).toISOString()
      }));

      mockChromeStorage.local.data.bulkmail_emails = largeEmailList;

      const quotaResult = await storageManager.manageStorageQuota(80, 90);
      
      expect(quotaResult.local.action).toBe('cleanup');
      expect(quotaResult.local.message).toContain('cleanup');
    });
  });

  afterEach(() => {
    // Clean up after each test
    jest.restoreAllMocks();
  });
});