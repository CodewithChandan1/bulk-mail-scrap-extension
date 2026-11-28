/**
 * Property-based tests for StorageManager class
 * Tests universal properties that should hold across all valid inputs
 */

const fc = require('fast-check');

// Mock Chrome APIs for testing
const mockChromeStorage = {
  local: {
    data: {},
    set: jest.fn((items) => {
      Object.assign(mockChromeStorage.local.data, items);
      return Promise.resolve();
    }),
    get: jest.fn((keys) => {
      if (keys === null) {
        return Promise.resolve(mockChromeStorage.local.data);
      }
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
      if (keys === null) {
        return Promise.resolve(mockChromeStorage.sync.data);
      }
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
    getManifest: jest.fn(() => ({ version: '1.0.0' }))
  }
};

// Set up global chrome object
global.chrome = mockChrome;
global.btoa = (str) => Buffer.from(str).toString('base64');
global.atob = (str) => Buffer.from(str, 'base64').toString();

// Import StorageManager
const StorageManager = require('./storageManager.js');

describe('StorageManager Property-Based Tests', () => {
  let storageManager;

  beforeEach(() => {
    storageManager = new StorageManager();
    // Clear mock data
    mockChromeStorage.local.data = {};
    mockChromeStorage.sync.data = {};
    // Clear mock call history
    jest.clearAllMocks();
  });

  describe('Property 21: Data Persistence Reliability', () => {
    /**
     * **Validates: Requirements 7.1, 7.2, 7.3**
     * For any stored data (emails, settings, templates), the information should persist 
     * across browser sessions and extension reloads.
     */
    
    test('Property 21: Email data survives storage round trip', async () => {
      await fc.assert(fc.asyncProperty(
        fc.array(fc.record({
          email: fc.emailAddress(),
          name: fc.option(fc.string({ minLength: 1, maxLength: 50 }), { nil: undefined }),
          source: fc.option(fc.webUrl(), { nil: undefined }),
          customFields: fc.option(fc.record({
            company: fc.option(fc.string({ minLength: 1, maxLength: 100 }), { nil: undefined }),
            position: fc.option(fc.string({ minLength: 1, maxLength: 100 }), { nil: undefined }),
            notes: fc.option(fc.string({ maxLength: 500 }), { nil: undefined })
          }), { nil: undefined })
        }), { minLength: 0, maxLength: 50 }),
        async (emails) => {
          // Save emails to storage
          await storageManager.saveEmails(emails);
          
          // Load emails from storage
          const retrievedEmails = await storageManager.loadEmails();
          
          // Verify all original emails are present
          expect(retrievedEmails.length).toBeGreaterThanOrEqual(emails.length);
          
          // Check that each original email exists in retrieved data
          for (const originalEmail of emails) {
            const found = retrievedEmails.find(e => e.email === originalEmail.email);
            expect(found).toBeDefined();
            expect(found.email).toBe(originalEmail.email);
            
            // Check optional fields if they were provided
            if (originalEmail.name) {
              expect(found.name).toBe(originalEmail.name);
            }
            if (originalEmail.source) {
              expect(found.source).toBe(originalEmail.source);
            }
            
            // Verify system-added fields exist
            expect(found.id).toBeDefined();
            expect(found.timestamp).toBeDefined();
            expect(found.status).toBeDefined();
            expect(typeof found.sendCount).toBe('number');
          }
          
          return true;
        }
      ), { numRuns: 25 });
    });

    test('Property 21: Settings data survives storage round trip', async () => {
      await fc.assert(fc.asyncProperty(
        fc.record({
          emailjs: fc.option(fc.record({
            serviceId: fc.option(fc.string({ minLength: 1, maxLength: 50 }), { nil: undefined }),
            templateId: fc.option(fc.string({ minLength: 1, maxLength: 50 }), { nil: undefined }),
            publicKey: fc.option(fc.string({ minLength: 1, maxLength: 100 }), { nil: undefined }),
            privateKey: fc.option(fc.string({ minLength: 1, maxLength: 100 }), { nil: undefined })
          }), { nil: undefined }),
          sending: fc.option(fc.record({
            rateLimit: fc.option(fc.integer({ min: 1, max: 60 }), { nil: undefined }),
            retryAttempts: fc.option(fc.integer({ min: 0, max: 10 }), { nil: undefined }),
            retryDelay: fc.option(fc.integer({ min: 1000, max: 30000 }), { nil: undefined })
          }), { nil: undefined }),
          scraping: fc.option(fc.record({
            autoValidate: fc.option(fc.boolean(), { nil: undefined }),
            includeDuplicates: fc.option(fc.boolean(), { nil: undefined }),
            maxPerPage: fc.option(fc.integer({ min: 10, max: 1000 }), { nil: undefined })
          }), { nil: undefined }),
          ui: fc.option(fc.record({
            defaultTab: fc.option(fc.constantFrom('scrape', 'send', 'setup'), { nil: undefined }),
            showNotifications: fc.option(fc.boolean(), { nil: undefined }),
            theme: fc.option(fc.constantFrom('light', 'dark', 'auto'), { nil: undefined })
          }), { nil: undefined })
        }),
        async (settings) => {
          // Save settings to storage
          await storageManager.saveSettings(settings);
          
          // Load settings from storage
          const retrievedSettings = await storageManager.loadSettings();
          
          // Verify settings structure exists
          expect(retrievedSettings).toBeDefined();
          expect(typeof retrievedSettings).toBe('object');
          
          // Check that provided settings are preserved (accounting for defaults and encryption)
          if (settings.emailjs?.serviceId) {
            expect(retrievedSettings.emailjs.serviceId).toBe(settings.emailjs.serviceId);
          }
          if (settings.emailjs?.templateId) {
            expect(retrievedSettings.emailjs.templateId).toBe(settings.emailjs.templateId);
          }
          if (settings.sending?.rateLimit) {
            expect(retrievedSettings.sending.rateLimit).toBe(settings.sending.rateLimit);
          }
          if (settings.scraping?.autoValidate !== undefined) {
            expect(retrievedSettings.scraping.autoValidate).toBe(settings.scraping.autoValidate);
          }
          if (settings.ui?.defaultTab) {
            expect(retrievedSettings.ui.defaultTab).toBe(settings.ui.defaultTab);
          }
          
          // The key property: settings should always be a valid object with expected structure
          // This validates that the storage system properly handles all input cases
          expect(retrievedSettings).toMatchObject({
            emailjs: expect.any(Object),
            sending: expect.any(Object),
            scraping: expect.any(Object),
            ui: expect.any(Object)
          });
          
          return true;
        }
      ), { numRuns: 25 });
    });

    test('Property 21: Template data survives storage round trip', async () => {
      await fc.assert(fc.asyncProperty(
        fc.array(fc.record({
          name: fc.string({ minLength: 2, maxLength: 100 }).filter(s => s.trim().length > 1),
          subject: fc.string({ minLength: 2, maxLength: 200 }).filter(s => s.trim().length > 1),
          body: fc.string({ minLength: 2, maxLength: 5000 }).filter(s => s.trim().length > 1),
          variables: fc.option(fc.array(fc.string({ minLength: 1, maxLength: 50 }), { maxLength: 20 }), { nil: undefined }),
          isDefault: fc.option(fc.boolean(), { nil: undefined })
        }), { minLength: 0, maxLength: 10 }),
        async (templates) => {
          // Skip empty arrays or arrays with invalid templates
          if (templates.length === 0) return true;
          
          // Save templates to storage
          await storageManager.saveTemplates(templates);
          
          // Load templates from storage
          const retrievedTemplates = await storageManager.loadTemplates();
          
          // Verify all original templates are present
          expect(retrievedTemplates.length).toBe(templates.length);
          
          // Check that each original template exists in retrieved data
          // Note: Template validation trims strings, so we need to account for that
          for (const originalTemplate of templates) {
            const found = retrievedTemplates.find(t => t.name === originalTemplate.name.trim());
            expect(found).toBeDefined();
            expect(found.name).toBe(originalTemplate.name.trim());
            expect(found.subject).toBe(originalTemplate.subject.trim());
            expect(found.body).toBe(originalTemplate.body.trim());
            
            // Check optional fields
            if (originalTemplate.variables) {
              expect(found.variables).toEqual(originalTemplate.variables);
            }
            if (originalTemplate.isDefault !== undefined) {
              expect(found.isDefault).toBe(originalTemplate.isDefault);
            }
            
            // Verify system-added fields exist
            expect(found.id).toBeDefined();
            expect(found.created).toBeDefined();
          }
          
          return true;
        }
      ), { numRuns: 25 });
    });

    test('Property 21: Data persistence across multiple operations', async () => {
      await fc.assert(fc.asyncProperty(
        fc.record({
          emails: fc.array(fc.record({
            email: fc.emailAddress(),
            name: fc.option(fc.string({ minLength: 1, maxLength: 50 }), { nil: undefined })
          }), { minLength: 1, maxLength: 10 }),
          settings: fc.record({
            sending: fc.record({
              rateLimit: fc.integer({ min: 1, max: 60 })
            })
          }),
          templates: fc.array(fc.record({
            name: fc.string({ minLength: 1, maxLength: 50 }),
            subject: fc.string({ minLength: 1, maxLength: 100 }),
            body: fc.string({ minLength: 1, maxLength: 500 })
          }), { minLength: 1, maxLength: 5 })
        }),
        async (data) => {
          // Save all data types
          await storageManager.saveEmails(data.emails);
          await storageManager.saveSettings(data.settings);
          await storageManager.saveTemplates(data.templates);
          
          // Simulate multiple read operations
          const emails1 = await storageManager.loadEmails();
          const settings1 = await storageManager.loadSettings();
          const templates1 = await storageManager.loadTemplates();
          
          // Perform additional operations
          await storageManager.saveEmails([{ email: 'additional@test.com' }]);
          
          // Read again to ensure original data persists
          const emails2 = await storageManager.loadEmails();
          const settings2 = await storageManager.loadSettings();
          const templates2 = await storageManager.loadTemplates();
          
          // Verify original data is still present
          expect(emails2.length).toBeGreaterThanOrEqual(data.emails.length);
          expect(settings2.sending.rateLimit).toBe(data.settings.sending.rateLimit);
          expect(templates2.length).toBe(data.templates.length);
          
          // Verify consistency across reads
          expect(settings1.sending.rateLimit).toBe(settings2.sending.rateLimit);
          expect(templates1.length).toBe(templates2.length);
          
          return true;
        }
      ), { numRuns: 15 });
    });

    test('Property 21: Data integrity after backup and restore operations', async () => {
      await fc.assert(fc.asyncProperty(
        fc.record({
          emails: fc.array(fc.record({
            email: fc.emailAddress(),
            name: fc.string({ minLength: 1, maxLength: 50 })
          }), { minLength: 1, maxLength: 5 }),
          settings: fc.record({
            emailjs: fc.record({
              serviceId: fc.string({ minLength: 1, maxLength: 50 })
            })
          })
        }),
        async (data) => {
          // Save initial data
          await storageManager.saveEmails(data.emails);
          await storageManager.saveSettings(data.settings);
          
          // Create backup
          const backup = await storageManager.backupData('test-backup');
          expect(backup).toBeDefined();
          
          // Clear data
          await storageManager.clearData('all', false); // Don't create backup during clear
          
          // Verify data is cleared
          const clearedEmails = await storageManager.loadEmails();
          expect(clearedEmails.length).toBe(0);
          
          // Restore from backup
          await storageManager.restoreData(backup, false); // Skip integrity check for speed
          
          // Verify data is restored
          const restoredEmails = await storageManager.loadEmails();
          const restoredSettings = await storageManager.loadSettings();
          
          expect(restoredEmails.length).toBeGreaterThanOrEqual(data.emails.length);
          expect(restoredSettings.emailjs.serviceId).toBe(data.settings.emailjs.serviceId);
          
          // Verify original emails are present
          for (const originalEmail of data.emails) {
            const found = restoredEmails.find(e => e.email === originalEmail.email);
            expect(found).toBeDefined();
            expect(found.name).toBe(originalEmail.name);
          }
          
          return true;
        }
      ), { numRuns: 10 });
    });
  });
});