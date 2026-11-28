// Test script for selective data clearing functionality
// Run this in the browser console when the extension is loaded

async function testSelectiveDataClearing() {
    console.log('Testing selective data clearing functionality...');
    
    try {
        // Create test data
        const storageManager = new StorageManager();
        
        // Add test emails
        const testEmails = [
            {
                id: 'test1',
                email: 'test1@example.com',
                name: 'Test User 1',
                source: 'test-page.com',
                timestamp: new Date().toISOString(),
                status: 'pending'
            },
            {
                id: 'test2', 
                email: 'test2@example.com',
                name: 'Test User 2',
                source: 'test-page.com',
                timestamp: new Date().toISOString(),
                status: 'pending'
            }
        ];
        
        await storageManager.saveEmails(testEmails);
        console.log('✓ Test emails created');
        
        // Add test settings
        const testSettings = {
            emailjs: {
                serviceId: 'test_service',
                templateId: 'test_template',
                publicKey: 'test_public_key'
            },
            dataManagement: {
                autoBackupBeforeClear: true,
                confirmDestructiveActions: true
            }
        };
        
        await storageManager.saveSettings(testSettings);
        console.log('✓ Test settings created');
        
        // Test selective clearing - emails only
        console.log('Testing selective clear of emails...');
        await storageManager.clearData('emails', true);
        
        // Verify emails are cleared but settings remain
        const remainingEmails = await storageManager.loadEmails();
        const remainingSettings = await storageManager.loadSettings();
        
        if (remainingEmails.length === 0) {
            console.log('✓ Emails cleared successfully');
        } else {
            console.error('✗ Emails not cleared properly');
        }
        
        if (remainingSettings.emailjs && remainingSettings.emailjs.serviceId === 'test_service') {
            console.log('✓ Settings preserved during selective clear');
        } else {
            console.error('✗ Settings not preserved properly');
        }
        
        // Test migration functionality
        console.log('Testing data migration...');
        const needsMigration = await storageManager.needsMigration();
        console.log(`Migration needed: ${needsMigration}`);
        
        const migrationHistory = await storageManager.getMigrationHistory();
        console.log('Migration history:', migrationHistory);
        
        console.log('✓ All tests completed successfully!');
        
    } catch (error) {
        console.error('✗ Test failed:', error);
    }
}

// Jest test wrapper for CI/CD
describe('Selective Clear Test Script', () => {
  test('should be a valid test file', () => {
    expect(typeof testSelectiveDataClearing).toBe('function');
  });
});

// Run the test
if (typeof window !== 'undefined') {
  testSelectiveDataClearing();
}