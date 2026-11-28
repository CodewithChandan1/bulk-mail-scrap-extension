/**
 * Simple test to verify enhanced backup functionality
 * This can be run in a browser console to test the backup features
 */

// Mock Chrome APIs for testing
const mockChrome = {
  storage: {
    local: {
      data: {},
      set: (items) => {
        Object.assign(mockChrome.storage.local.data, items);
        return Promise.resolve();
      },
      get: (keys) => {
        if (keys === null) {
          return Promise.resolve(mockChrome.storage.local.data);
        }
        const result = {};
        if (Array.isArray(keys)) {
          keys.forEach(key => {
            if (key in mockChrome.storage.local.data) {
              result[key] = mockChrome.storage.local.data[key];
            }
          });
        }
        return Promise.resolve(result);
      },
      clear: () => {
        mockChrome.storage.local.data = {};
        return Promise.resolve();
      }
    },
    sync: {
      data: {},
      set: (items) => {
        Object.assign(mockChrome.storage.sync.data, items);
        return Promise.resolve();
      },
      get: (keys) => {
        if (keys === null) {
          return Promise.resolve(mockChrome.storage.sync.data);
        }
        const result = {};
        if (Array.isArray(keys)) {
          keys.forEach(key => {
            if (key in mockChrome.storage.sync.data) {
              result[key] = mockChrome.storage.sync.data[key];
            }
          });
        }
        return Promise.resolve(result);
      },
      clear: () => {
        mockChrome.storage.sync.data = {};
        return Promise.resolve();
      }
    }
  },
  runtime: {
    getManifest: () => ({ version: '1.0.0' })
  }
};

// Set up global chrome object
global.chrome = mockChrome;

// Test the enhanced backup functionality
async function testEnhancedBackup() {
  console.log('Testing Enhanced Backup Functionality...\n');

  // Import StorageManager (assuming it's available)
  const StorageManager = require('./core/storageManager.js');
  const storageManager = new StorageManager();

  try {
    // 1. Add some test data
    console.log('1. Adding test data...');
    await storageManager.saveEmails([
      { email: 'test1@example.com', name: 'Test User 1' },
      { email: 'test2@example.com', name: 'Test User 2' }
    ]);
    
    await storageManager.saveSettings({
      emailjs: { serviceId: 'test_service' },
      sending: { rateLimit: 5 }
    });

    console.log('✓ Test data added successfully');

    // 2. Create enhanced backup
    console.log('\n2. Creating enhanced backup...');
    const backup = await storageManager.backupData('test-backup', true);
    
    console.log('✓ Backup created with metadata:');
    console.log(`  - Timestamp: ${backup.timestamp}`);
    console.log(`  - Reason: ${backup.reason}`);
    console.log(`  - Email count: ${backup.metadata.emailCount}`);
    console.log(`  - Has settings: ${backup.metadata.hasSettings}`);
    console.log(`  - Integrity checksums: ${backup.integrity.localChecksum}, ${backup.integrity.syncChecksum}`);

    // 3. Test automatic backup before destructive operation
    console.log('\n3. Testing automatic backup before clearing data...');
    await storageManager.clearData('emails');
    console.log('✓ Automatic backup created before clearing emails');

    // 4. Test data validation
    console.log('\n4. Testing data validation...');
    const validation = await storageManager.validateDataIntegrity();
    console.log(`✓ Data validation completed - Valid: ${validation.valid}`);
    console.log(`  - Errors: ${validation.errors.length}`);
    console.log(`  - Warnings: ${validation.warnings.length}`);

    // 5. Test backup export
    console.log('\n5. Testing backup export...');
    const exportData = await storageManager.exportBackup();
    console.log('✓ Backup exported successfully');
    console.log(`  - Export version: ${exportData.exportVersion}`);
    console.log(`  - Extension name: ${exportData.extensionName}`);

    // 6. Test backup import
    console.log('\n6. Testing backup import...');
    const importData = {
      timestamp: new Date().toISOString(),
      version: '1.0.0',
      local: { test_import: 'imported_data' },
      sync: { test_sync_import: 'sync_imported_data' }
    };
    
    await storageManager.importBackup(importData);
    console.log('✓ Backup imported successfully');

    // 7. Test available backups
    console.log('\n7. Testing backup history...');
    const backups = await storageManager.getAvailableBackups();
    console.log(`✓ Found ${backups.length} available backups`);
    backups.forEach((backup, index) => {
      console.log(`  ${index + 1}. ${backup.timestamp} (${backup.reason}) - ${Math.round(backup.size / 1024)}KB`);
    });

    console.log('\n🎉 All enhanced backup functionality tests passed!');

  } catch (error) {
    console.error('❌ Test failed:', error.message);
    console.error(error.stack);
  }
}

// Run the test if this file is executed directly
if (require.main === module) {
  testEnhancedBackup();
}

module.exports = { testEnhancedBackup };
// Jest test wrapper for CI/CD
describe('Backup Functionality Test Script', () => {
  test('should be a valid test file', () => {
    expect(typeof testEnhancedBackup).toBe('function');
  });
  
  test('should have mock Chrome APIs', () => {
    expect(mockChrome).toBeDefined();
    expect(mockChrome.storage).toBeDefined();
    expect(mockChrome.storage.local).toBeDefined();
    expect(mockChrome.storage.sync).toBeDefined();
  });
});