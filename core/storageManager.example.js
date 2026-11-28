/**
 * StorageManager Usage Examples
 * This file demonstrates how to use the StorageManager class in the BulkMail Pro extension
 */

// Import the StorageManager (in a Chrome extension context)
// const StorageManager = require('./storageManager.js'); // For Node.js testing
// In browser context, it's available as window.StorageManager

async function demonstrateStorageManager(StorageManager) {
  const storageManager = new StorageManager();

  try {
    console.log('=== StorageManager Demo ===\n');

    // 1. Save and load emails
    console.log('1. Working with emails:');
    const emails = [
      {
        email: 'john.doe@example.com',
        name: 'John Doe',
        source: 'https://example.com/about'
      },
      {
        email: 'jane.smith@company.org',
        name: 'Jane Smith',
        source: 'https://company.org/team'
      }
    ];

    await storageManager.saveEmails(emails);
    const loadedEmails = await storageManager.loadEmails();
    console.log('Saved and loaded emails:', loadedEmails.length);

    // 2. Save and load settings
    console.log('\n2. Working with settings:');
    const settings = {
      emailjs: {
        serviceId: 'service_123',
        publicKey: 'pk_test_123'
      },
      sending: {
        rateLimit: 15
      }
    };

    await storageManager.saveSettings(settings);
    const loadedSettings = await storageManager.loadSettings();
    console.log('Settings saved and loaded successfully');
    console.log('Rate limit:', loadedSettings.sending.rateLimit);

    // 3. Save and load templates
    console.log('\n3. Working with templates:');
    const templates = [
      {
        name: 'Job Application',
        subject: 'Application for {{position}} at {{company}}',
        body: 'Dear {{name}},\n\nI am writing to apply for the {{position}} position at {{company}}.\n\nBest regards,\n{{sender_name}}',
        variables: ['position', 'company', 'name', 'sender_name']
      }
    ];

    await storageManager.saveTemplates(templates);
    const loadedTemplates = await storageManager.loadTemplates();
    console.log('Templates saved and loaded:', loadedTemplates.length);

    // 4. Create backup
    console.log('\n4. Creating backup:');
    const backup = await storageManager.backupData();
    console.log('Backup created with timestamp:', backup.timestamp);

    // 5. Check storage usage
    console.log('\n5. Storage usage:');
    const usage = await storageManager.getStorageUsage();
    console.log('Local storage usage:', usage.local.percentage + '%');
    console.log('Sync storage usage:', usage.sync.percentage + '%');

    // 6. Clear specific data (with automatic backup)
    console.log('\n6. Clearing data:');
    await storageManager.clearData('emails');
    console.log('Emails cleared (backup created automatically)');

    // Verify emails are cleared
    const emailsAfterClear = await storageManager.loadEmails();
    console.log('Emails after clear:', emailsAfterClear.length);

    // 7. Restore from backup
    console.log('\n7. Restoring from backup:');
    await storageManager.restoreData(backup);
    console.log('Data restored from backup');

    // Verify emails are restored
    const emailsAfterRestore = await storageManager.loadEmails();
    console.log('Emails after restore:', emailsAfterRestore.length);

    console.log('\n=== Demo completed successfully! ===');

  } catch (error) {
    console.error('Demo failed:', error.message);
  }
}

// Example of error handling
async function demonstrateErrorHandling(StorageManager) {
  const storageManager = new StorageManager();

  console.log('\n=== Error Handling Demo ===\n');

  try {
    // Try to save invalid email
    await storageManager.saveEmails([{ email: 'invalid-email' }]);
  } catch (error) {
    console.log('✓ Caught invalid email error:', error.message);
  }

  try {
    // Try to save non-array
    await storageManager.saveEmails('not-an-array');
  } catch (error) {
    console.log('✓ Caught non-array error:', error.message);
  }

  try {
    // Try to clear invalid data type
    await storageManager.clearData('invalid-type');
  } catch (error) {
    console.log('✓ Caught invalid data type error:', error.message);
  }

  console.log('\n=== Error handling demo completed ===');
}

// Example of advanced usage
async function demonstrateAdvancedUsage(StorageManager) {
  const storageManager = new StorageManager();

  console.log('\n=== Advanced Usage Demo ===\n');

  // 1. Merge emails with existing data
  console.log('1. Merging emails:');
  
  // First batch
  await storageManager.saveEmails([
    { email: 'user1@example.com', name: 'User One' }
  ]);

  // Second batch with duplicate and new email
  await storageManager.saveEmails([
    { email: 'user1@example.com', name: 'Updated User One' }, // duplicate - will update
    { email: 'user2@example.com', name: 'User Two' } // new email
  ]);

  const mergedEmails = await storageManager.loadEmails();
  console.log('Total emails after merge:', mergedEmails.length);
  console.log('Updated name:', mergedEmails.find(e => e.email === 'user1@example.com').name);

  // 2. Settings with encryption
  console.log('\n2. Settings with sensitive data:');
  await storageManager.saveSettings({
    emailjs: {
      privateKey: 'secret_key_123'
    }
  });

  const settingsWithSecret = await storageManager.loadSettings();
  console.log('Private key loaded (decrypted):', settingsWithSecret.emailjs.privateKey);

  // 3. Template validation
  console.log('\n3. Template validation:');
  try {
    await storageManager.saveTemplates([
      { name: 'Incomplete Template' } // missing subject and body
    ]);
  } catch (error) {
    console.log('✓ Template validation error:', error.message);
  }

  console.log('\n=== Advanced usage demo completed ===');
}

// Run demos if this file is executed directly
if (typeof require !== 'undefined' && require.main === module) {
  // Node.js environment (for testing)
  const StorageManager = require('./storageManager.js');
  
  // Mock Chrome APIs for demo
  global.chrome = {
    storage: {
      local: {
        data: {},
        set: async (items) => Object.assign(global.chrome.storage.local.data, items),
        get: async (keys) => {
          if (keys === null) return global.chrome.storage.local.data;
          const result = {};
          if (Array.isArray(keys)) {
            keys.forEach(key => {
              if (key in global.chrome.storage.local.data) {
                result[key] = global.chrome.storage.local.data[key];
              }
            });
          }
          return result;
        },
        remove: async (keys) => {
          if (Array.isArray(keys)) {
            keys.forEach(key => delete global.chrome.storage.local.data[key]);
          }
        },
        getBytesInUse: async () => 1024
      },
      sync: {
        data: {},
        set: async (items) => Object.assign(global.chrome.storage.sync.data, items),
        get: async (keys) => {
          if (keys === null) return global.chrome.storage.sync.data;
          const result = {};
          if (Array.isArray(keys)) {
            keys.forEach(key => {
              if (key in global.chrome.storage.sync.data) {
                result[key] = global.chrome.storage.sync.data[key];
              }
            });
          }
          return result;
        },
        remove: async (keys) => {
          if (Array.isArray(keys)) {
            keys.forEach(key => delete global.chrome.storage.sync.data[key]);
          }
        },
        getBytesInUse: async () => 512
      }
    },
    runtime: {
      getManifest: () => ({ version: '1.0.0' })
    }
  };

  global.btoa = (str) => Buffer.from(str).toString('base64');
  global.atob = (str) => Buffer.from(str, 'base64').toString();

  // Run all demos
  (async () => {
    await demonstrateStorageManager(StorageManager);
    await demonstrateErrorHandling(StorageManager);
    await demonstrateAdvancedUsage(StorageManager);
  })();
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    demonstrateStorageManager,
    demonstrateErrorHandling,
    demonstrateAdvancedUsage
  };
}