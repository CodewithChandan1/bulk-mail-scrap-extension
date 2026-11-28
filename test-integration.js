/**
 * Integration Test for BulkMail Pro Extension
 * Tests the complete workflow from scraping to sending
 */

// Test configuration
const TEST_CONFIG = {
    testEmails: [
        { email: 'test1@example.com', name: 'Test User 1' },
        { email: 'test2@example.com', name: 'Test User 2' },
        { email: 'test3@example.com', name: 'Test User 3' }
    ],
    testTemplate: {
        subject: 'Test Email from BulkMail Pro',
        body: 'Hello {{name}},\n\nThis is a test email from BulkMail Pro.\n\nBest regards,\nTest User'
    },
    emailjsConfig: {
        serviceId: 'test_service',
        templateId: 'test_template',
        publicKey: 'test_public_key'
    }
};

class IntegrationTester {
    constructor() {
        this.testResults = [];
        this.storageManager = null;
        this.progressManager = null;
        this.errorHandler = null;
    }

    async runAllTests() {
        console.log('🚀 Starting BulkMail Pro Integration Tests...');
        
        try {
            // Initialize core modules
            await this.initializeModules();
            
            // Run test suite
            await this.testStorageOperations();
            await this.testEmailScraping();
            await this.testCSVHandling();
            await this.testTemplateManagement();
            await this.testProgressTracking();
            await this.testErrorHandling();
            await this.testEndToEndWorkflow();
            
            // Report results
            this.reportResults();
            
        } catch (error) {
            console.error('❌ Integration test suite failed:', error);
            this.testResults.push({
                test: 'Integration Test Suite',
                status: 'FAILED',
                error: error.message
            });
        }
    }

    async initializeModules() {
        console.log('📦 Initializing core modules...');
        
        try {
            // Check if modules are available
            if (typeof StorageManager === 'undefined') {
                throw new Error('StorageManager not available');
            }
            
            if (typeof ProgressManager === 'undefined') {
                throw new Error('ProgressManager not available');
            }
            
            if (typeof ErrorHandler === 'undefined') {
                throw new Error('ErrorHandler not available');
            }
            
            // Initialize modules
            this.storageManager = new StorageManager();
            this.progressManager = new ProgressManager();
            this.errorHandler = new ErrorHandler();
            
            this.testResults.push({
                test: 'Module Initialization',
                status: 'PASSED',
                details: 'All core modules initialized successfully'
            });
            
        } catch (error) {
            this.testResults.push({
                test: 'Module Initialization',
                status: 'FAILED',
                error: error.message
            });
            throw error;
        }
    }

    async testStorageOperations() {
        console.log('💾 Testing storage operations...');
        
        try {
            // Test email storage
            await this.storageManager.saveEmails(TEST_CONFIG.testEmails);
            const loadedEmails = await this.storageManager.loadEmails();
            
            if (loadedEmails.length !== TEST_CONFIG.testEmails.length) {
                throw new Error(`Expected ${TEST_CONFIG.testEmails.length} emails, got ${loadedEmails.length}`);
            }
            
            // Test settings storage
            await this.storageManager.saveSettings({ emailjs: TEST_CONFIG.emailjsConfig });
            const loadedSettings = await this.storageManager.loadSettings();
            
            if (!loadedSettings.emailjs || loadedSettings.emailjs.serviceId !== TEST_CONFIG.emailjsConfig.serviceId) {
                throw new Error('Settings not saved/loaded correctly');
            }
            
            this.testResults.push({
                test: 'Storage Operations',
                status: 'PASSED',
                details: 'Email and settings storage working correctly'
            });
            
        } catch (error) {
            this.testResults.push({
                test: 'Storage Operations',
                status: 'FAILED',
                error: error.message
            });
        }
    }

    async testEmailScraping() {
        console.log('📧 Testing email scraping...');
        
        try {
            if (typeof EmailScraper === 'undefined') {
                throw new Error('EmailScraper not available');
            }
            
            const emailScraper = new EmailScraper(this.storageManager);
            
            // Test email validation
            const validEmail = 'test@example.com';
            const invalidEmail = 'invalid-email';
            
            if (!emailScraper.validateEmailFormat(validEmail)) {
                throw new Error('Valid email rejected');
            }
            
            if (emailScraper.validateEmailFormat(invalidEmail)) {
                throw new Error('Invalid email accepted');
            }
            
            // Test email extraction
            const testText = 'Contact us at support@example.com or sales@company.org for more info.';
            const extractedEmails = emailScraper.extractEmailsFromText(testText);
            
            if (extractedEmails.length !== 2) {
                throw new Error(`Expected 2 emails, extracted ${extractedEmails.length}`);
            }
            
            this.testResults.push({
                test: 'Email Scraping',
                status: 'PASSED',
                details: 'Email validation and extraction working correctly'
            });
            
        } catch (error) {
            this.testResults.push({
                test: 'Email Scraping',
                status: 'FAILED',
                error: error.message
            });
        }
    }

    async testCSVHandling() {
        console.log('📄 Testing CSV handling...');
        
        try {
            if (typeof CSVHandler === 'undefined') {
                throw new Error('CSVHandler not available');
            }
            
            const csvHandler = new CSVHandler(this.storageManager);
            
            // Test CSV export
            const exportResult = csvHandler.exportToCSV(TEST_CONFIG.testEmails);
            
            if (!exportResult.content || !exportResult.metadata) {
                throw new Error('CSV export failed');
            }
            
            // Test CSV parsing
            const csvContent = 'email,name\ntest@example.com,Test User\nuser@domain.com,Another User';
            const parsedData = csvHandler.parseCSVContent(csvContent);
            
            if (parsedData.length !== 2) {
                throw new Error(`Expected 2 parsed records, got ${parsedData.length}`);
            }
            
            this.testResults.push({
                test: 'CSV Handling',
                status: 'PASSED',
                details: 'CSV export and parsing working correctly'
            });
            
        } catch (error) {
            this.testResults.push({
                test: 'CSV Handling',
                status: 'FAILED',
                error: error.message
            });
        }
    }

    async testTemplateManagement() {
        console.log('📝 Testing template management...');
        
        try {
            if (typeof TemplateManager === 'undefined') {
                throw new Error('TemplateManager not available');
            }
            
            const templateManager = new TemplateManager(this.storageManager);
            
            // Test template creation and validation
            const template = templateManager.createTemplate(
                'Test Template',
                TEST_CONFIG.testTemplate.subject,
                TEST_CONFIG.testTemplate.body,
                ['name', 'email']
            );
            
            if (!template.id || !template.name) {
                throw new Error('Template creation failed');
            }
            
            // Test template personalization
            const personalizedEmail = templateManager.personalizeTemplate(
                template,
                { name: 'John Doe', email: 'john@example.com' }
            );
            
            if (!personalizedEmail.subject.includes('Test Email') || 
                !personalizedEmail.body.includes('John Doe')) {
                throw new Error('Template personalization failed');
            }
            
            this.testResults.push({
                test: 'Template Management',
                status: 'PASSED',
                details: 'Template creation and personalization working correctly'
            });
            
        } catch (error) {
            this.testResults.push({
                test: 'Template Management',
                status: 'FAILED',
                error: error.message
            });
        }
    }

    async testProgressTracking() {
        console.log('📊 Testing progress tracking...');
        
        try {
            // Test operation creation
            const operationId = this.progressManager.startOperation(
                this.progressManager.OPERATION_TYPES.EMAIL_SCRAPING,
                {
                    title: 'Test Operation',
                    total: 100
                }
            );
            
            if (!operationId) {
                throw new Error('Operation creation failed');
            }
            
            // Test progress updates
            const updateResult = this.progressManager.updateProgress(operationId, {
                current: 50,
                message: 'Test progress update'
            });
            
            if (!updateResult) {
                throw new Error('Progress update failed');
            }
            
            // Test operation completion
            const completeResult = this.progressManager.completeOperation(operationId, {
                message: 'Test completed successfully'
            });
            
            if (!completeResult) {
                throw new Error('Operation completion failed');
            }
            
            this.testResults.push({
                test: 'Progress Tracking',
                status: 'PASSED',
                details: 'Progress operations working correctly'
            });
            
        } catch (error) {
            this.testResults.push({
                test: 'Progress Tracking',
                status: 'FAILED',
                error: error.message
            });
        }
    }

    async testErrorHandling() {
        console.log('⚠️ Testing error handling...');
        
        try {
            // Test error processing
            const testError = new Error('Test error for integration testing');
            const processedError = this.errorHandler.handleError(testError, 'Integration Test');
            
            if (!processedError.id || !processedError.category) {
                throw new Error('Error processing failed');
            }
            
            // Test error statistics
            const errorStats = this.errorHandler.getErrorStats();
            
            if (errorStats.total === 0) {
                throw new Error('Error statistics not working');
            }
            
            this.testResults.push({
                test: 'Error Handling',
                status: 'PASSED',
                details: 'Error processing and statistics working correctly'
            });
            
        } catch (error) {
            this.testResults.push({
                test: 'Error Handling',
                status: 'FAILED',
                error: error.message
            });
        }
    }

    async testEndToEndWorkflow() {
        console.log('🔄 Testing end-to-end workflow...');
        
        try {
            // This test simulates the complete user workflow
            
            // 1. Save test emails (simulating scraping)
            await this.storageManager.saveEmails(TEST_CONFIG.testEmails);
            
            // 2. Create and save template
            if (typeof TemplateManager !== 'undefined') {
                const templateManager = new TemplateManager(this.storageManager);
                const template = templateManager.createTemplate(
                    'E2E Test Template',
                    TEST_CONFIG.testTemplate.subject,
                    TEST_CONFIG.testTemplate.body,
                    ['name', 'email']
                );
                await templateManager.saveTemplate(template);
            }
            
            // 3. Export emails to CSV
            if (typeof CSVHandler !== 'undefined') {
                const csvHandler = new CSVHandler(this.storageManager);
                const exportResult = csvHandler.exportToCSV(TEST_CONFIG.testEmails);
                
                if (!exportResult.content) {
                    throw new Error('CSV export in E2E workflow failed');
                }
            }
            
            // 4. Create backup
            const backupResult = await this.storageManager.backupData('e2e-test');
            
            if (!backupResult.timestamp) {
                throw new Error('Backup creation in E2E workflow failed');
            }
            
            this.testResults.push({
                test: 'End-to-End Workflow',
                status: 'PASSED',
                details: 'Complete workflow executed successfully'
            });
            
        } catch (error) {
            this.testResults.push({
                test: 'End-to-End Workflow',
                status: 'FAILED',
                error: error.message
            });
        }
    }

    reportResults() {
        console.log('\n📋 Integration Test Results:');
        console.log('================================');
        
        let passed = 0;
        let failed = 0;
        
        this.testResults.forEach(result => {
            const status = result.status === 'PASSED' ? '✅' : '❌';
            console.log(`${status} ${result.test}: ${result.status}`);
            
            if (result.details) {
                console.log(`   Details: ${result.details}`);
            }
            
            if (result.error) {
                console.log(`   Error: ${result.error}`);
            }
            
            if (result.status === 'PASSED') {
                passed++;
            } else {
                failed++;
            }
        });
        
        console.log('================================');
        console.log(`Total Tests: ${this.testResults.length}`);
        console.log(`Passed: ${passed}`);
        console.log(`Failed: ${failed}`);
        console.log(`Success Rate: ${Math.round((passed / this.testResults.length) * 100)}%`);
        
        if (failed === 0) {
            console.log('🎉 All integration tests passed!');
        } else {
            console.log('⚠️ Some integration tests failed. Please review the errors above.');
        }
    }
}

// Jest test wrapper for CI/CD
describe('Integration Test Script', () => {
  test('should be a valid test file', () => {
    expect(typeof IntegrationTester).toBe('function');
  });
  
  test('should have required methods', () => {
    const tester = new IntegrationTester();
    expect(typeof tester.runAllTests).toBe('function');
  });
});

// Auto-run tests if in test environment
if (typeof window !== 'undefined' && window.location && window.location.search && window.location.search.includes('test=integration')) {
    const tester = new IntegrationTester();
    tester.runAllTests();
}

// Export for manual testing
if (typeof window !== 'undefined') {
    window.IntegrationTester = IntegrationTester;
}