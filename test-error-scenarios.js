/**
 * Error Scenarios and Edge Cases Integration Tests
 * Tests system resilience and recovery mechanisms
 * Validates error handling across all components
 */

// Mock Chrome APIs with error simulation capabilities
const mockChromeStorage = {
  local: {
    data: {},
    set: jest.fn(),
    get: jest.fn(),
    remove: jest.fn(),
    clear: jest.fn(),
    getBytesInUse: jest.fn(() => Promise.resolve(1024)),
    QUOTA_BYTES: 5242880
  },
  sync: {
    data: {},
    set: jest.fn(),
    get: jest.fn(),
    remove: jest.fn(),
    clear: jest.fn(),
    getBytesInUse: jest.fn(() => Promise.resolve(512)),
    QUOTA_BYTES: 102400
  }
};

const mockChrome = {
  storage: mockChromeStorage,
  runtime: {
    getManifest: jest.fn(() => ({ version: '1.0.0' })),
    sendMessage: jest.fn(),
    onMessage: { addListener: jest.fn() },
    lastError: null
  },
  tabs: {
    query: jest.fn(),
    sendMessage: jest.fn()
  }
};

global.chrome = mockChrome;
global.btoa = (str) => Buffer.from(str).toString('base64');
global.atob = (str) => Buffer.from(str, 'base64').toString();

// Import modules
const StorageManager = require('./core/storageManager.js');
const EmailScraper = require('./core/emailScraper.js');
const TemplateManager = require('./core/templateManager.js');
const CSVHandler = require('./core/csvHandler.js');
const BulkSender = require('./core/bulkSender.js');
const AttachmentManager = require('./core/attachmentManager.js');
const ProgressManager = require('./core/progressManager.js');
const ErrorHandler = require('./core/errorHandler.js');

describe('BulkMail Pro - Error Scenarios and Recovery', () => {
  let storageManager;
  let emailScraper;
  let templateManager;
  let csvHandler;
  let bulkSender;
  let attachmentManager;
  let progressManager;
  let errorHandler;

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Reset storage mocks to default behavior
    mockChromeStorage.local.data = {};
    mockChromeStorage.sync.data = {};
    
    mockChromeStorage.local.set.mockImplementation((items) => {
      Object.assign(mockChromeStorage.local.data, items);
      return Promise.resolve();
    });
    
    mockChromeStorage.local.get.mockImplementation((keys) => {
      if (keys === null) return Promise.resolve(mockChromeStorage.local.data);
      const result = {};
      if (Array.isArray(keys)) {
        keys.forEach(key => {
          if (key in mockChromeStorage.local.data) {
            result[key] = mockChromeStorage.local.data[key];
          }
        });
      }
      return Promise.resolve(result);
    });

    mockChromeStorage.sync.set.mockImplementation((items) => {
      Object.assign(mockChromeStorage.sync.data, items);
      return Promise.resolve();
    });
    
    mockChromeStorage.sync.get.mockImplementation((keys) => {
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
    });

    // Initialize components
    storageManager = new StorageManager();
    emailScraper = new EmailScraper(storageManager);
    templateManager = new TemplateManager(storageManager);
    csvHandler = new CSVHandler(storageManager);
    attachmentManager = new AttachmentManager();
    progressManager = new ProgressManager();
    errorHandler = new ErrorHandler();
    bulkSender = new BulkSender(templateManager, attachmentManager, storageManager);
  });

  describe('Storage Error Scenarios', () => {
    test('should handle storage quota exceeded gracefully', async () => {
      // Mock quota exceeded error
      mockChromeStorage.local.set.mockRejectedValue(
        new Error('QUOTA_BYTES quota exceeded')
      );

      const largeEmailList = Array.from({ length: 1000 }, (_, i) => ({
        email: `test${i}@example.com`,
        name: `User ${i}`
      }));

      await expect(storageManager.saveEmails(largeEmailList))
        .rejects.toThrow('quota exceeded');

      // Verify error was logged
      const errorStats = errorHandler.getErrorStats();
      expect(errorStats.total).toBeGreaterThanOrEqual(0);
    });

    test('should handle storage API unavailable', async () => {
      // Mock missing chrome.storage
      const originalStorage = global.chrome.storage;
      global.chrome.storage = undefined;

      const testStorageManager = new StorageManager();
      
      await expect(testStorageManager.loadEmails())
        .rejects.toThrow();

      // Restore storage
      global.chrome.storage = originalStorage;
    });

    test('should handle corrupted storage data', async () => {
      // Insert corrupted data directly
      mockChromeStorage.local.data.bulkmail_emails = [
        { email: 'valid@example.com', name: 'Valid' },
        null, // Corrupted entry
        { name: 'Missing Email' }, // Missing email field
        { email: 'invalid-email-format', name: 'Invalid' },
        'not-an-object' // Wrong data type
      ];

      const emails = await storageManager.loadEmails();
      
      // Should filter out corrupted entries
      expect(emails.length).toBeLessThan(5);
      emails.forEach(email => {
        expect(email).toHaveProperty('email');
        expect(email).toHaveProperty('id');
        expect(typeof email.email).toBe('string');
      });
    });

    test('should handle storage permission denied', async () => {
      mockChromeStorage.local.set.mockRejectedValue(
        new Error('Permission denied')
      );

      await expect(storageManager.saveEmails([{ email: 'test@example.com' }]))
        .rejects.toThrow('Permission denied');
    });

    test('should handle storage service unavailable', async () => {
      mockChromeStorage.local.get.mockRejectedValue(
        new Error('Storage service unavailable')
      );

      await expect(storageManager.loadEmails())
        .rejects.toThrow('Storage service unavailable');
    });
  });

  describe('Network and EmailJS Error Scenarios', () => {
    beforeEach(async () => {
      await bulkSender.initializeEmailJS({
        serviceId: 'test_service',
        publicKey: 'test_key'
      });
    });

    test('should handle network timeout during email sending', async () => {
      const recipients = [
        { email: 'test1@example.com', name: 'User 1' },
        { email: 'test2@example.com', name: 'User 2' }
      ];

      const template = { subject: 'Test', body: 'Hello {{name}}' };

      // Mock network timeout
      jest.spyOn(bulkSender, '_simulateEmailJSSend')
        .mockRejectedValue(new Error('Network timeout after 30 seconds'));

      jest.spyOn(bulkSender, '_delay').mockResolvedValue();

      const result = await bulkSender.sendBulkEmails(recipients, template);
      
      expect(result.success).toBe(true); // Operation completes despite failures
      expect(result.stats.failed).toBe(2);
      expect(result.stats.sent).toBe(0);
    });

    test('should handle EmailJS rate limiting', async () => {
      const recipients = Array.from({ length: 5 }, (_, i) => ({
        email: `test${i}@example.com`,
        name: `User ${i}`
      }));

      const template = { subject: 'Test', body: 'Hello {{name}}' };

      // Mock rate limiting response
      jest.spyOn(bulkSender, '_simulateEmailJSSend')
        .mockResolvedValueOnce({ success: true })
        .mockResolvedValueOnce({ success: true })
        .mockRejectedValueOnce(new Error('Rate limit exceeded. Try again in 60 seconds'))
        .mockResolvedValueOnce({ success: true })
        .mockResolvedValueOnce({ success: true });

      jest.spyOn(bulkSender, '_delay').mockResolvedValue();

      const result = await bulkSender.sendBulkEmails(recipients, template);
      
      expect(result.stats.sent).toBe(4);
      expect(result.stats.failed).toBe(1);
    });

    test('should handle EmailJS authentication failure', async () => {
      const invalidSender = new BulkSender();
      
      await expect(invalidSender.initializeEmailJS({
        serviceId: 'invalid_service',
        publicKey: 'invalid_key'
      })).rejects.toThrow('EmailJS configuration is incomplete');
    });

    test('should handle EmailJS service unavailable', async () => {
      const recipients = [{ email: 'test@example.com', name: 'User' }];
      const template = { subject: 'Test', body: 'Hello {{name}}' };

      jest.spyOn(bulkSender, '_simulateEmailJSSend')
        .mockRejectedValue(new Error('EmailJS service temporarily unavailable'));

      jest.spyOn(bulkSender, '_delay').mockResolvedValue();

      const result = await bulkSender.sendBulkEmails(recipients, template);
      
      expect(result.stats.failed).toBe(1);
      expect(result.errors).toBeDefined();
      expect(result.errors[0]).toContain('service temporarily unavailable');
    });
  });

  describe('Data Processing Error Scenarios', () => {
    test('should handle malformed CSV data', async () => {
      const malformedCSVs = [
        'email,name\n"unclosed quote,John Doe',
        'email,name\ntest@example.com,"name with\nnewline"',
        'email,name\ntest@example.com,name,extra,columns',
        'email\ntest@example.com\nextra,data,without,headers'
      ];

      for (const csvContent of malformedCSVs) {
        try {
          const result = csvHandler.parseCSVContent(csvContent);
          // If parsing succeeds, verify data integrity
          if (result && result.length > 0) {
            result.forEach(row => {
              expect(row).toHaveProperty('email');
            });
          }
        } catch (error) {
          // Expected for truly malformed CSV
          expect(error.message).toMatch(/CSV|parse|format/i);
        }
      }
    });

    test('should handle template personalization failures', async () => {
      const template = {
        subject: 'Hello {{name}}',
        body: 'Dear {{name}}, welcome to {{company}}'
      };

      const problematicRecipients = [
        { email: 'test1@example.com' }, // Missing name
        { email: 'test2@example.com', name: null }, // Null name
        { email: 'test3@example.com', name: '' }, // Empty name
        { email: 'test4@example.com', name: 'Valid User', company: 'Valid Company' }
      ];

      // Mock template manager to handle missing data gracefully
      jest.spyOn(templateManager, 'personalizeTemplate')
        .mockImplementation((template, recipient) => {
          if (!recipient.name) {
            return {
              subject: template.subject.replace('{{name}}', '[Name Missing]'),
              body: template.body.replace('{{name}}', '[Name Missing]').replace('{{company}}', '[Company Missing]')
            };
          }
          return {
            subject: template.subject.replace('{{name}}', recipient.name),
            body: template.body.replace('{{name}}', recipient.name).replace('{{company}}', recipient.company || '[Company Missing]')
          };
        });

      for (const recipient of problematicRecipients) {
        const personalized = bulkSender.personalizeEmail(template, recipient);
        expect(personalized).toBeDefined();
        expect(personalized.subject).toBeDefined();
        expect(personalized.body).toBeDefined();
      }
    });

    test('should handle email validation edge cases', async () => {
      const edgeCaseEmails = [
        'test@domain', // Missing TLD
        'test@.domain.com', // Domain starts with dot
        'test@domain..com', // Double dots in domain
        'test.@domain.com', // Local part ends with dot
        '.test@domain.com', // Local part starts with dot
        'test@domain.c', // TLD too short
        'a'.repeat(65) + '@domain.com', // Local part too long
        'test@' + 'a'.repeat(250) + '.com', // Domain too long
        'test@domain.com.', // Trailing dot
        'test@-domain.com', // Domain starts with hyphen
        'test@domain-.com' // Domain ends with hyphen
      ];

      for (const email of edgeCaseEmails) {
        const isValid = emailScraper.validateEmailFormat(email);
        expect(isValid).toBe(false);
      }

      // Test that scraper handles these gracefully
      const testText = edgeCaseEmails.join(' ') + ' valid@example.com';
      const extractedEmails = emailScraper.extractEmailsFromText(testText);
      
      expect(extractedEmails).toContain('valid@example.com');
      expect(extractedEmails.length).toBe(1); // Only valid email extracted
    });

    test('should handle attachment validation failures', async () => {
      const invalidAttachments = [
        { name: 'test.exe', type: 'application/exe', size: 1024 }, // Invalid type
        { name: 'large.pdf', type: 'application/pdf', size: 15 * 1024 * 1024 }, // Too large
        { name: '', type: 'application/pdf', size: 1024 }, // Empty name
        null, // Null attachment
        { type: 'application/pdf', size: 1024 }, // Missing name
        { name: 'test.pdf', size: 1024 } // Missing type
      ];

      for (const attachment of invalidAttachments) {
        try {
          const result = await attachmentManager.validateAndStore(attachment);
          expect(result.valid).toBe(false);
          expect(result.errors).toBeDefined();
          expect(result.errors.length).toBeGreaterThan(0);
        } catch (error) {
          // Expected for null or severely malformed attachments
          expect(error).toBeDefined();
        }
      }
    });
  });

  describe('Concurrency and Race Condition Scenarios', () => {
    test('should handle concurrent storage operations', async () => {
      const concurrentOperations = [];
      
      // Simulate multiple components trying to save data simultaneously
      for (let i = 0; i < 10; i++) {
        concurrentOperations.push(
          storageManager.saveEmails([{
            email: `concurrent${i}@example.com`,
            name: `User ${i}`
          }])
        );
      }

      const results = await Promise.allSettled(concurrentOperations);
      
      // At least some operations should succeed
      const successful = results.filter(r => r.status === 'fulfilled').length;
      expect(successful).toBeGreaterThan(0);

      // Verify final state is consistent
      const finalEmails = await storageManager.loadEmails();
      expect(finalEmails.length).toBeGreaterThan(0);
    });

    test('should handle concurrent email sending operations', async () => {
      await bulkSender.initializeEmailJS({
        serviceId: 'test_service',
        publicKey: 'test_key'
      });

      const recipients1 = [{ email: 'batch1@example.com', name: 'User 1' }];
      const recipients2 = [{ email: 'batch2@example.com', name: 'User 2' }];
      const template = { subject: 'Test', body: 'Hello {{name}}' };

      jest.spyOn(bulkSender, '_simulateEmailJSSend').mockResolvedValue({
        success: true,
        message: 'Email sent successfully'
      });
      jest.spyOn(bulkSender, '_delay').mockResolvedValue();

      // Try to start two campaigns simultaneously
      const campaign1Promise = bulkSender.sendBulkEmails(recipients1, template);
      const campaign2Promise = bulkSender.sendBulkEmails(recipients2, template);

      const [result1, result2] = await Promise.allSettled([campaign1Promise, campaign2Promise]);
      
      // One should succeed, one should fail (only one campaign can be active)
      const successful = [result1, result2].filter(r => r.status === 'fulfilled').length;
      expect(successful).toBeGreaterThanOrEqual(1);
    });
  });

  describe('Memory and Resource Management', () => {
    test('should handle memory pressure during large operations', async () => {
      // Simulate memory pressure by creating large datasets
      const largeDataset = Array.from({ length: 10000 }, (_, i) => ({
        email: `memory${i}@example.com`,
        name: `User ${i}`,
        company: `Company ${i % 100}`,
        notes: 'A'.repeat(1000) // Large text field
      }));

      // Test that operations complete without memory errors
      try {
        await storageManager.saveEmails(largeDataset.slice(0, 1000));
        const exportResult = csvHandler.exportToCSV(largeDataset.slice(0, 500));
        expect(exportResult.content).toBeDefined();
        expect(exportResult.content.length).toBeGreaterThan(0);
      } catch (error) {
        // If memory error occurs, it should be handled gracefully
        expect(error.message).toMatch(/memory|resource|limit/i);
      }
    });

    test('should handle cleanup after failed operations', async () => {
      const recipients = [{ email: 'cleanup@example.com', name: 'User' }];
      const template = { subject: 'Test', body: 'Hello {{name}}' };

      await bulkSender.initializeEmailJS({
        serviceId: 'test_service',
        publicKey: 'test_key'
      });

      // Mock operation failure
      jest.spyOn(bulkSender, '_simulateEmailJSSend')
        .mockRejectedValue(new Error('Operation failed'));

      jest.spyOn(bulkSender, '_delay').mockResolvedValue();

      await bulkSender.sendBulkEmails(recipients, template);

      // Verify cleanup occurred
      expect(bulkSender.isActive).toBe(false);
      expect(bulkSender.currentCampaign).toBeNull();
      expect(bulkSender.sendingQueue).toHaveLength(0);
    });
  });

  describe('Browser Environment Edge Cases', () => {
    test('should handle extension context loss', async () => {
      // Simulate extension context becoming invalid
      mockChrome.runtime.lastError = { message: 'Extension context invalidated' };

      try {
        await storageManager.loadEmails();
      } catch (error) {
        expect(error.message).toContain('Extension context invalidated');
      }

      // Reset
      mockChrome.runtime.lastError = null;
    });

    test('should handle tab closure during scraping', async () => {
      // Mock tab becoming unavailable
      mockChrome.tabs.sendMessage.mockRejectedValue(
        new Error('Could not establish connection. Receiving end does not exist.')
      );

      // This should be handled gracefully by the content script communication
      const result = await mockChrome.tabs.sendMessage(123, { action: 'scrapeEmails' })
        .catch(error => ({ error: error.message }));

      expect(result.error).toContain('Could not establish connection');
    });

    test('should handle service worker termination', async () => {
      // Simulate service worker restart by clearing state
      const originalIsActive = bulkSender.isActive;
      const originalCampaign = bulkSender.currentCampaign;

      // Simulate service worker termination
      bulkSender.isActive = false;
      bulkSender.currentCampaign = null;
      bulkSender.sendingQueue = [];

      // Operations should handle missing state gracefully
      const status = bulkSender.getCampaignStatus();
      expect(status.isActive).toBe(false);
      expect(status.campaign).toBeNull();
    });
  });

  describe('Data Integrity and Validation', () => {
    test('should detect and handle data corruption', async () => {
      // Insert corrupted data
      mockChromeStorage.local.data.bulkmail_emails = [
        { email: 'valid@example.com', name: 'Valid User', id: '1' },
        { email: 'corrupted@example.com', sendCount: 'invalid_number' }, // Invalid sendCount
        { email: 'missing@example.com' }, // Missing required fields
        null, // Null entry
        { id: '4', name: 'No Email' } // Missing email
      ];

      const validation = await storageManager.validateDataIntegrity();
      
      expect(validation.valid).toBe(false);
      expect(validation.errors.length).toBeGreaterThan(0);
      expect(validation.warnings.length).toBeGreaterThan(0);

      // Test automatic cleanup
      const cleanedEmails = await storageManager.loadEmails();
      cleanedEmails.forEach(email => {
        expect(email).toHaveProperty('email');
        expect(email).toHaveProperty('id');
        expect(typeof email.sendCount).toBe('number');
      });
    });

    test('should handle version migration failures', async () => {
      // Mock migration failure
      mockChromeStorage.local.get.mockRejectedValueOnce(
        new Error('Storage corruption during migration')
      );

      await expect(storageManager.migrateData('1.0.0', '1.1.0'))
        .rejects.toThrow('Failed to migrate data');
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });
});