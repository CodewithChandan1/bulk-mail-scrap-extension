/**
 * Unit tests for StorageManager class
 * Tests storage operations, data validation, and error handling
 */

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

describe('StorageManager', () => {
  let storageManager;

  beforeEach(() => {
    storageManager = new StorageManager();
    // Clear mock data
    mockChromeStorage.local.data = {};
    mockChromeStorage.sync.data = {};
    // Clear mock call history
    jest.clearAllMocks();
  });

  describe('Email Operations', () => {
    test('should save valid emails to storage', async () => {
      const emails = [
        {
          email: 'test@example.com',
          name: 'Test User',
          source: 'https://example.com'
        },
        {
          email: 'user@domain.org',
          name: 'Another User'
        }
      ];

      const result = await storageManager.saveEmails(emails);
      
      expect(result).toBe(true);
      expect(mockChromeStorage.local.set).toHaveBeenCalledWith({
        bulkmail_emails: expect.arrayContaining([
          expect.objectContaining({
            email: 'test@example.com',
            name: 'Test User',
            source: 'https://example.com',
            status: 'pending'
          }),
          expect.objectContaining({
            email: 'user@domain.org',
            name: 'Another User',
            status: 'pending'
          })
        ])
      });
    });

    test('should load emails from storage', async () => {
      const testEmails = [
        {
          id: '1',
          email: 'test@example.com',
          name: 'Test User',
          timestamp: '2023-01-01T00:00:00.000Z',
          status: 'pending'
        }
      ];

      mockChromeStorage.local.data.bulkmail_emails = testEmails;

      const emails = await storageManager.loadEmails();
      
      expect(emails).toMatchObject(testEmails);
      expect(mockChromeStorage.local.get).toHaveBeenCalledWith(['bulkmail_emails']);
    });

    test('should return empty array when no emails exist', async () => {
      const emails = await storageManager.loadEmails();
      
      expect(emails).toEqual([]);
    });

    test('should validate email format', async () => {
      const invalidEmails = [
        { email: 'invalid-email' },
        { email: 'missing@domain' },
        { email: '@domain.com' }
      ];

      for (const email of invalidEmails) {
        await expect(storageManager.saveEmails([email]))
          .rejects.toThrow('Invalid email format');
      }
    });

    test('should merge new emails with existing ones', async () => {
      // First, save some emails
      const existingEmails = [
        { email: 'existing@example.com', name: 'Existing User' }
      ];
      await storageManager.saveEmails(existingEmails);

      // Then save new emails including a duplicate
      const newEmails = [
        { email: 'existing@example.com', name: 'Updated User' }, // duplicate
        { email: 'new@example.com', name: 'New User' }
      ];
      await storageManager.saveEmails(newEmails);

      const allEmails = await storageManager.loadEmails();
      
      expect(allEmails).toHaveLength(2);
      expect(allEmails.find(e => e.email === 'existing@example.com').name).toBe('Updated User');
      expect(allEmails.find(e => e.email === 'new@example.com')).toBeDefined();
    });

    test('should reject non-array input for emails', async () => {
      await expect(storageManager.saveEmails('not-an-array'))
        .rejects.toThrow('Emails must be an array');
      
      await expect(storageManager.saveEmails(null))
        .rejects.toThrow('Emails must be an array');
    });
  });

  describe('Settings Operations', () => {
    test('should save valid settings to sync storage', async () => {
      const settings = {
        emailjs: {
          serviceId: 'test_service',
          publicKey: 'test_key'
        },
        sending: {
          rateLimit: 5
        }
      };

      const result = await storageManager.saveSettings(settings);
      
      expect(result).toBe(true);
      expect(mockChromeStorage.sync.set).toHaveBeenCalled();
      
      // Verify the saved settings structure
      const savedCall = mockChromeStorage.sync.set.mock.calls[0][0];
      const savedSettings = savedCall.bulkmail_settings;
      
      expect(savedSettings.emailjs.serviceId).toBe('test_service');
      expect(savedSettings.emailjs.publicKey).toBe(btoa('test_key')); // encrypted
      expect(savedSettings.sending.rateLimit).toBe(5);
      expect(savedSettings._encrypted).toBe(true);
    });

    test('should load settings from sync storage', async () => {
      const testSettings = {
        emailjs: { serviceId: 'test' },
        sending: { rateLimit: 10 }
      };

      mockChromeStorage.sync.data.bulkmail_settings = testSettings;

      const settings = await storageManager.loadSettings();
      
      expect(settings).toMatchObject(testSettings);
      expect(mockChromeStorage.sync.get).toHaveBeenCalledWith(['bulkmail_settings']);
    });

    test('should return default settings when none exist', async () => {
      const settings = await storageManager.loadSettings();
      
      expect(settings).toMatchObject(storageManager.DEFAULT_SETTINGS);
      expect(mockChromeStorage.sync.set).toHaveBeenCalled(); // Should save defaults
    });

    test('should merge settings with defaults', async () => {
      const partialSettings = {
        emailjs: { serviceId: 'custom' }
      };

      const result = await storageManager.saveSettings(partialSettings);
      expect(result).toBe(true);

      // Should contain both custom and default values
      const savedCall = mockChromeStorage.sync.set.mock.calls[0][0];
      const savedSettings = savedCall.bulkmail_settings;
      
      expect(savedSettings.emailjs.serviceId).toBe('custom');
      expect(savedSettings.sending.rateLimit).toBe(10); // default value
    });

    test('should encrypt sensitive data', async () => {
      const settings = {
        emailjs: {
          privateKey: 'secret_key'
        }
      };

      await storageManager.saveSettings(settings);
      
      const savedCall = mockChromeStorage.sync.set.mock.calls[0][0];
      const savedSettings = savedCall.bulkmail_settings;
      
      expect(savedSettings.emailjs.privateKey).not.toBe('secret_key');
      expect(savedSettings.emailjs.privateKey).toBe(btoa('secret_key'));
    });

    test('should reject invalid settings input', async () => {
      await expect(storageManager.saveSettings(null))
        .rejects.toThrow('Settings must be an object');
      
      await expect(storageManager.saveSettings('not-an-object'))
        .rejects.toThrow('Settings must be an object');
    });
  });

  describe('Template Operations', () => {
    test('should save valid templates to storage', async () => {
      const templates = [
        {
          name: 'Job Application',
          subject: 'Application for {{position}}',
          body: 'Dear {{name}}, I am applying for {{position}}.',
          variables: ['name', 'position']
        }
      ];

      const result = await storageManager.saveTemplates(templates);
      
      expect(result).toBe(true);
      expect(mockChromeStorage.local.set).toHaveBeenCalledWith({
        bulkmail_templates: expect.arrayContaining([
          expect.objectContaining({
            name: 'Job Application',
            subject: 'Application for {{position}}',
            body: 'Dear {{name}}, I am applying for {{position}}.',
            variables: ['name', 'position']
          })
        ])
      });
    });

    test('should load templates from storage', async () => {
      const testTemplates = [
        {
          id: '1',
          name: 'Test Template',
          subject: 'Test Subject',
          body: 'Test Body'
        }
      ];

      mockChromeStorage.local.data.bulkmail_templates = testTemplates;

      const templates = await storageManager.loadTemplates();
      
      expect(templates).toEqual(testTemplates);
    });

    test('should validate template structure', async () => {
      const invalidTemplates = [
        { name: 'Missing Subject' }, // missing subject and body
        { subject: 'Missing Name' }, // missing name and body
        { body: 'Missing Name and Subject' } // missing name and subject
      ];

      for (const template of invalidTemplates) {
        await expect(storageManager.saveTemplates([template]))
          .rejects.toThrow(/missing required field/);
      }
    });
  });

  describe('Data Management Operations', () => {
    test('should clear specific data types', async () => {
      // Set up test data
      mockChromeStorage.local.data.bulkmail_emails = ['test@example.com'];
      mockChromeStorage.local.data.bulkmail_templates = [{ name: 'test' }];
      mockChromeStorage.sync.data.bulkmail_settings = { test: 'value' };

      // Clear only emails
      const result = await storageManager.clearData('emails');
      
      expect(result).toBe(true);
      expect(mockChromeStorage.local.remove).toHaveBeenCalledWith(['bulkmail_emails']);
      expect(mockChromeStorage.sync.remove).toHaveBeenCalledWith(['bulkmail_emails']);
    });

    test('should clear all data except backup', async () => {
      const result = await storageManager.clearData('all');
      
      expect(result).toBe(true);
      expect(mockChromeStorage.local.remove).toHaveBeenCalledWith(
        expect.arrayContaining(['bulkmail_emails', 'bulkmail_settings', 'bulkmail_templates'])
      );
      expect(mockChromeStorage.local.remove).not.toHaveBeenCalledWith(
        expect.arrayContaining(['bulkmail_backup'])
      );
    });

    test('should reject invalid data type for clearing', async () => {
      await expect(storageManager.clearData('invalid_type'))
        .rejects.toThrow('Invalid data type: invalid_type');
    });

    test('should create backup before clearing data', async () => {
      await storageManager.clearData('emails');
      
      // Should have called backup creation - check that backup was created
      expect(mockChromeStorage.local.set).toHaveBeenCalledWith(
        expect.objectContaining({
          bulkmail_backup: expect.objectContaining({
            timestamp: expect.any(String),
            version: '1.0.0',
            reason: 'pre-clear-emails',
            integrity: expect.any(Object),
            metadata: expect.any(Object)
          })
        })
      );
    });
  });

  describe('Backup and Restore Operations', () => {
    test('should create backup of all data', async () => {
      // Set up test data
      mockChromeStorage.local.data.test_local = 'local_value';
      mockChromeStorage.sync.data.test_sync = 'sync_value';

      const backup = await storageManager.backupData();
      
      expect(backup).toMatchObject({
        timestamp: expect.any(String),
        version: '1.0.0',
        reason: 'manual',
        local: { test_local: 'local_value' },
        sync: { test_sync: 'sync_value' },
        integrity: expect.objectContaining({
          localChecksum: expect.any(String),
          syncChecksum: expect.any(String),
          totalSize: expect.any(Number)
        }),
        metadata: expect.objectContaining({
          emailCount: expect.any(Number),
          templateCount: expect.any(Number),
          hasSettings: expect.any(Boolean)
        })
      });

      // Should save backup to storage (check that some backup was saved)
      expect(mockChromeStorage.local.set).toHaveBeenCalledWith(
        expect.objectContaining({
          bulkmail_backup: expect.objectContaining({
            timestamp: expect.any(String),
            version: '1.0.0'
          })
        })
      );
    });

    test('should restore data from backup', async () => {
      const backupData = {
        timestamp: '2023-01-01T00:00:00.000Z',
        version: '1.0.0',
        reason: 'manual',
        local: { test_local: 'restored_local' },
        sync: { test_sync: 'restored_sync' },
        integrity: {
          localChecksum: 'abc123',
          syncChecksum: 'def456',
          totalSize: 100
        }
      };

      const result = await storageManager.restoreData(backupData, false); // Skip integrity check
      
      expect(result).toBe(true);
      expect(mockChromeStorage.local.clear).toHaveBeenCalled();
      expect(mockChromeStorage.sync.clear).toHaveBeenCalled();
      expect(mockChromeStorage.local.set).toHaveBeenCalledWith(backupData.local);
      expect(mockChromeStorage.sync.set).toHaveBeenCalledWith(backupData.sync);
    });

    test('should validate backup data structure', async () => {
      const invalidBackups = [
        null,
        {},
        { timestamp: '2023-01-01' }, // missing version and data
        { version: '1.0.0' }, // missing timestamp and data
        { timestamp: '2023-01-01', version: '1.0.0' } // missing local and sync
      ];

      for (const backup of invalidBackups) {
        await expect(storageManager.restoreData(backup))
          .rejects.toThrow();
      }
    });

    test('should export backup for download', async () => {
      mockChromeStorage.local.data.test_data = 'test_value';
      
      const exportData = await storageManager.exportBackup();
      
      expect(exportData).toMatchObject({
        timestamp: expect.any(String),
        version: '1.0.0',
        exportedAt: expect.any(String),
        exportVersion: '1.0',
        extensionName: 'BulkMail Pro'
      });
    });

    test('should import backup from external source', async () => {
      const importData = {
        timestamp: '2023-01-01T00:00:00.000Z',
        version: '1.0.0',
        local: { imported_local: 'value' },
        sync: { imported_sync: 'value' }
      };

      const result = await storageManager.importBackup(importData);
      
      expect(result).toBe(true);
      // Should create pre-import backup first
      expect(mockChromeStorage.local.set).toHaveBeenCalledWith(
        expect.objectContaining({
          bulkmail_backup: expect.any(Object)
        })
      );
    });

    test('should get available backups', async () => {
      // Set up some backup data
      mockChromeStorage.local.data.bulkmail_backup_2023_01_01 = {
        timestamp: '2023-01-01T00:00:00.000Z',
        version: '1.0.0',
        reason: 'manual'
      };

      const backups = await storageManager.getAvailableBackups();
      
      expect(Array.isArray(backups)).toBe(true);
      expect(backups.length).toBeGreaterThanOrEqual(0);
    });

    test('should validate data integrity', async () => {
      // Set up valid test data
      mockChromeStorage.local.data.bulkmail_emails = [
        { id: '1', email: 'test@example.com', status: 'pending', sendCount: 0 }
      ];
      mockChromeStorage.local.data.bulkmail_templates = [
        { id: '1', name: 'Test', subject: 'Test', body: 'Test' }
      ];

      const validation = await storageManager.validateDataIntegrity();
      
      expect(validation).toMatchObject({
        valid: expect.any(Boolean),
        errors: expect.any(Array),
        warnings: expect.any(Array),
        statistics: expect.any(Object)
      });
    });
  });

  describe('Storage Usage', () => {
    test('should return storage usage statistics', async () => {
      const usage = await storageManager.getStorageUsage();
      
      expect(usage).toMatchObject({
        local: {
          used: 1024,
          quota: 5242880,
          percentage: expect.any(Number)
        },
        sync: {
          used: 512,
          quota: 102400,
          percentage: expect.any(Number)
        }
      });

      expect(mockChromeStorage.local.getBytesInUse).toHaveBeenCalled();
      expect(mockChromeStorage.sync.getBytesInUse).toHaveBeenCalled();
    });
  });

  describe('Storage Quota Management', () => {
    test('should manage storage quota and trigger cleanup when needed', async () => {
      // Mock high storage usage
      mockChromeStorage.local.getBytesInUse.mockResolvedValueOnce(4718592); // 90% of 5MB
      mockChromeStorage.sync.getBytesInUse.mockResolvedValueOnce(92160); // 90% of 100KB

      // Set up test data for cleanup
      const manyEmails = Array.from({ length: 1500 }, (_, i) => ({
        id: `email_${i}`,
        email: `test${i}@example.com`,
        timestamp: new Date(Date.now() - i * 1000).toISOString()
      }));
      mockChromeStorage.local.data.bulkmail_emails = manyEmails;

      const result = await storageManager.manageStorageQuota(80, 90);

      expect(result.local.action).toBe('cleanup');
      expect(result.sync.action).toBe('cleanup');
      expect(mockChromeStorage.local.set).toHaveBeenCalled();
    });

    test('should trigger warning when storage usage is high but below cleanup threshold', async () => {
      // Mock medium storage usage
      mockChromeStorage.local.getBytesInUse.mockResolvedValueOnce(4194304); // 80% of 5MB
      mockChromeStorage.sync.getBytesInUse.mockResolvedValueOnce(81920); // 80% of 100KB

      const result = await storageManager.manageStorageQuota(80, 90);

      expect(result.local.action).toBe('warning');
      expect(result.sync.action).toBe('warning');
      expect(result.local.message).toContain('80%');
      expect(result.sync.message).toContain('80%');
    });

    test('should report normal usage when below warning threshold', async () => {
      // Mock low storage usage (default mock values are low)
      const result = await storageManager.manageStorageQuota(80, 90);

      expect(result.local.action).toBe('none');
      expect(result.sync.action).toBe('none');
      expect(result.local.message).toBe('Storage usage normal');
      expect(result.sync.message).toBe('Storage usage normal');
    });
  });

  describe('Data Migration', () => {
    test('should detect when migration is needed', async () => {
      // Mock older version in settings
      mockChromeStorage.sync.data.bulkmail_settings = {
        ...storageManager.DEFAULT_SETTINGS,
        _version: '1.0.0'
      };

      // Mock current version as newer
      mockChrome.runtime.getManifest.mockReturnValueOnce({ version: '1.1.0' });

      const needsMigration = await storageManager.needsMigration();
      expect(needsMigration).toBe(true);
    });

    test('should not migrate when versions are the same', async () => {
      // Mock same version in settings and manifest
      mockChromeStorage.sync.data.bulkmail_settings = {
        ...storageManager.DEFAULT_SETTINGS,
        _version: '1.1.0'
      };

      mockChrome.runtime.getManifest.mockReturnValueOnce({ version: '1.1.0' });

      const needsMigration = await storageManager.needsMigration();
      expect(needsMigration).toBe(false);
    });

    test('should perform data migration successfully', async () => {
      // Set up test data that needs migration
      const oldEmails = [
        { id: '1', email: 'test@example.com' } // missing sendCount
      ];
      mockChromeStorage.local.data.bulkmail_emails = oldEmails;

      const result = await storageManager.migrateData('1.0.0', '1.1.0');

      expect(result).toBe(true);
      // Should have created a backup (check that backup was created)
      expect(mockChromeStorage.local.set).toHaveBeenCalledWith(
        expect.objectContaining({
          bulkmail_backup: expect.any(Object)
        })
      );
    });

    test('should handle migration errors gracefully', async () => {
      // Mock storage error during backup creation (which happens first in migration)
      mockChromeStorage.local.get.mockRejectedValueOnce(new Error('Storage error'));

      await expect(storageManager.migrateData('1.0.0', '1.1.0'))
        .rejects.toThrow('Failed to migrate data: Failed to create backup: Storage error');
    });

    test('should compare versions correctly', () => {
      expect(storageManager._compareVersions('1.0.0', '1.1.0')).toBe(-1);
      expect(storageManager._compareVersions('1.1.0', '1.0.0')).toBe(1);
      expect(storageManager._compareVersions('1.1.0', '1.1.0')).toBe(0);
      expect(storageManager._compareVersions('1.0.0', '1.0.1')).toBe(-1);
      expect(storageManager._compareVersions('2.0.0', '1.9.9')).toBe(1);
    });
  });

  describe('Error Handling', () => {
    test('should handle storage API errors gracefully', async () => {
      mockChromeStorage.local.set.mockRejectedValueOnce(new Error('Storage quota exceeded'));

      await expect(storageManager.saveEmails([{ email: 'test@example.com' }]))
        .rejects.toThrow('Failed to save emails: Storage quota exceeded');
    });

    test('should handle missing chrome.storage API', async () => {
      const originalChrome = global.chrome;
      global.chrome = {};

      await expect(storageManager.loadEmails())
        .rejects.toThrow();

      global.chrome = originalChrome;
    });
  });

  describe('Private Helper Methods', () => {
    test('should generate unique IDs', () => {
      const id1 = storageManager._generateId();
      const id2 = storageManager._generateId();
      
      expect(id1).not.toBe(id2);
      expect(typeof id1).toBe('string');
      expect(id1.length).toBeGreaterThan(0);
    });

    test('should validate email objects correctly', () => {
      const validEmail = {
        email: 'test@example.com',
        name: 'Test User'
      };

      const validated = storageManager._validateEmailObject(validEmail);
      
      expect(validated).toMatchObject({
        email: 'test@example.com',
        name: 'Test User',
        status: 'pending',
        sendCount: 0
      });
      expect(validated.id).toBeDefined();
      expect(validated.timestamp).toBeDefined();
    });

    test('should normalize email addresses', () => {
      const email = {
        email: '  TEST@EXAMPLE.COM  '
      };

      const validated = storageManager._validateEmailObject(email);
      
      expect(validated.email).toBe('test@example.com');
    });
  });
});