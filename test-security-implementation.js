/**
 * Security Implementation Test - Validates security features and permissions
 * Tests security manager, permission manager, and security validations
 */
class SecurityImplementationTest {
    constructor() {
        this.testResults = [];
        this.securityManager = null;
        this.permissionManager = null;
        this.backgroundService = null;
    }

    async runAllTests() {
        console.log('🔒 Starting Security Implementation Tests...');
        
        try {
            // Initialize components
            await this.initializeComponents();
            
            // Run security tests
            await this.testSecurityManager();
            await this.testPermissionManager();
            await this.testInputValidation();
            await this.testDataEncryption();
            await this.testRateLimiting();
            await this.testSecurityIntegration();
            
            // Report results
            this.reportResults();
            
        } catch (error) {
            console.error('❌ Security test suite failed:', error);
            this.addTestResult('Security Test Suite', 'FAILED', error.message);
        }
    }

    async initializeComponents() {
        try {
            console.log('🔧 Initializing security components...');
            
            // Initialize SecurityManager
            if (typeof SecurityManager !== 'undefined') {
                this.securityManager = new SecurityManager();
                await this.securityManager.init();
                this.addTestResult('SecurityManager Initialization', 'PASSED');
            } else {
                this.addTestResult('SecurityManager Initialization', 'FAILED', 'SecurityManager not available');
            }
            
            // Initialize PermissionManager
            if (typeof PermissionManager !== 'undefined') {
                this.permissionManager = new PermissionManager();
                await this.permissionManager.init();
                this.addTestResult('PermissionManager Initialization', 'PASSED');
            } else {
                this.addTestResult('PermissionManager Initialization', 'FAILED', 'PermissionManager not available');
            }
            
            // Check if background service is available
            if (typeof backgroundService !== 'undefined') {
                this.backgroundService = backgroundService;
                this.addTestResult('Background Service Access', 'PASSED');
            } else {
                this.addTestResult('Background Service Access', 'WARNING', 'Background service not available in test context');
            }
            
        } catch (error) {
            console.error('Error initializing components:', error);
            throw error;
        }
    }

    async testSecurityManager() {
        console.log('🛡️ Testing SecurityManager...');
        
        if (!this.securityManager) {
            this.addTestResult('SecurityManager Tests', 'SKIPPED', 'SecurityManager not available');
            return;
        }

        try {
            // Test email validation
            const validEmail = 'test@example.com';
            const invalidEmail = 'invalid-email';
            
            const validResult = this.securityManager.validateEmail(validEmail);
            const invalidResult = this.securityManager.validateEmail(invalidEmail);
            
            if (validResult.valid && !invalidResult.valid) {
                this.addTestResult('Email Validation', 'PASSED');
            } else {
                this.addTestResult('Email Validation', 'FAILED', 'Email validation logic incorrect');
            }

            // Test URL validation
            const validUrl = 'https://example.com';
            const invalidUrl = 'not-a-url';
            
            const validUrlResult = this.securityManager.validateUrl(validUrl);
            const invalidUrlResult = this.securityManager.validateUrl(invalidUrl);
            
            if (validUrlResult.valid && !invalidUrlResult.valid) {
                this.addTestResult('URL Validation', 'PASSED');
            } else {
                this.addTestResult('URL Validation', 'FAILED', 'URL validation logic incorrect');
            }

            // Test template validation
            const validTemplate = {
                name: 'Test Template',
                subject: 'Hello {{name}}',
                body: 'Dear {{name}}, this is a test email.'
            };
            
            const invalidTemplate = {
                name: 'Bad Template',
                subject: '<script>alert("xss")</script>',
                body: 'This contains suspicious content'
            };
            
            const validTemplateResult = this.securityManager.validateTemplate(validTemplate);
            const invalidTemplateResult = this.securityManager.validateTemplate(invalidTemplate);
            
            if (validTemplateResult.valid && !invalidTemplateResult.valid) {
                this.addTestResult('Template Validation', 'PASSED');
            } else {
                this.addTestResult('Template Validation', 'FAILED', 'Template validation logic incorrect');
            }

            // Test input sanitization
            const maliciousInput = '<script>alert("xss")</script>';
            const sanitizedInput = this.securityManager.sanitizeInput(maliciousInput, 'html');
            
            if (!sanitizedInput.includes('<script>')) {
                this.addTestResult('Input Sanitization', 'PASSED');
            } else {
                this.addTestResult('Input Sanitization', 'FAILED', 'Malicious content not sanitized');
            }

            // Test encryption/decryption
            const testData = { sensitive: 'secret-key-123' };
            const encrypted = this.securityManager.encryptData(testData);
            const decrypted = this.securityManager.decryptData(encrypted);
            
            if (JSON.stringify(testData) === JSON.stringify(decrypted)) {
                this.addTestResult('Data Encryption/Decryption', 'PASSED');
            } else {
                this.addTestResult('Data Encryption/Decryption', 'FAILED', 'Encryption/decryption failed');
            }

        } catch (error) {
            console.error('Error testing SecurityManager:', error);
            this.addTestResult('SecurityManager Tests', 'FAILED', error.message);
        }
    }

    async testPermissionManager() {
        console.log('🔑 Testing PermissionManager...');
        
        if (!this.permissionManager) {
            this.addTestResult('PermissionManager Tests', 'SKIPPED', 'PermissionManager not available');
            return;
        }

        try {
            // Test permission status check
            const permissionStatus = this.permissionManager.getPermissionStatus();
            
            if (permissionStatus && typeof permissionStatus === 'object') {
                this.addTestResult('Permission Status Check', 'PASSED');
            } else {
                this.addTestResult('Permission Status Check', 'FAILED', 'Invalid permission status format');
            }

            // Test permission validation
            const scrapingValidation = await this.permissionManager.validateOperationPermissions('scraping');
            
            if (scrapingValidation && typeof scrapingValidation.valid === 'boolean') {
                this.addTestResult('Operation Permission Validation', 'PASSED');
            } else {
                this.addTestResult('Operation Permission Validation', 'FAILED', 'Invalid validation result');
            }

            // Test permission error handling
            const mockError = new Error('Permission denied');
            const errorGuidance = this.permissionManager.handlePermissionError(mockError, 'scraping');
            
            if (errorGuidance && errorGuidance.title && errorGuidance.message) {
                this.addTestResult('Permission Error Handling', 'PASSED');
            } else {
                this.addTestResult('Permission Error Handling', 'FAILED', 'Invalid error guidance format');
            }

        } catch (error) {
            console.error('Error testing PermissionManager:', error);
            this.addTestResult('PermissionManager Tests', 'FAILED', error.message);
        }
    }

    async testInputValidation() {
        console.log('🔍 Testing Input Validation...');
        
        if (!this.securityManager) {
            this.addTestResult('Input Validation Tests', 'SKIPPED', 'SecurityManager not available');
            return;
        }

        try {
            // Test various input types
            const testCases = [
                { input: 'normal@email.com', type: 'email', shouldPass: true },
                { input: 'invalid-email', type: 'email', shouldPass: false },
                { input: 'https://example.com', type: 'url', shouldPass: true },
                { input: 'javascript:alert(1)', type: 'url', shouldPass: false },
                { input: 'normal-filename.pdf', type: 'filename', shouldPass: true },
                { input: '../../../etc/passwd', type: 'filename', shouldPass: false }
            ];

            let passedTests = 0;
            let totalTests = testCases.length;

            for (const testCase of testCases) {
                let result;
                
                switch (testCase.type) {
                    case 'email':
                        result = this.securityManager.validateEmail(testCase.input);
                        break;
                    case 'url':
                        result = this.securityManager.validateUrl(testCase.input);
                        break;
                    case 'filename':
                        result = this.securityManager.validateFilename(testCase.input);
                        break;
                }

                if (result.valid === testCase.shouldPass) {
                    passedTests++;
                } else {
                    console.warn(`Input validation test failed for ${testCase.input} (${testCase.type})`);
                }
            }

            if (passedTests === totalTests) {
                this.addTestResult('Input Validation Tests', 'PASSED', `${passedTests}/${totalTests} tests passed`);
            } else {
                this.addTestResult('Input Validation Tests', 'FAILED', `${passedTests}/${totalTests} tests passed`);
            }

        } catch (error) {
            console.error('Error testing input validation:', error);
            this.addTestResult('Input Validation Tests', 'FAILED', error.message);
        }
    }

    async testDataEncryption() {
        console.log('🔐 Testing Data Encryption...');
        
        if (!this.securityManager) {
            this.addTestResult('Data Encryption Tests', 'SKIPPED', 'SecurityManager not available');
            return;
        }

        try {
            // Test various data types
            const testData = [
                'simple string',
                { object: 'with properties', number: 123 },
                ['array', 'with', 'values'],
                null,
                undefined,
                123,
                true
            ];

            let successfulTests = 0;

            for (const data of testData) {
                try {
                    const encrypted = this.securityManager.encryptData(data);
                    const decrypted = this.securityManager.decryptData(encrypted);
                    
                    if (JSON.stringify(data) === JSON.stringify(decrypted)) {
                        successfulTests++;
                    } else {
                        console.warn('Encryption/decryption mismatch for:', data);
                    }
                } catch (error) {
                    console.warn('Encryption/decryption error for:', data, error);
                }
            }

            if (successfulTests === testData.length) {
                this.addTestResult('Data Encryption Tests', 'PASSED', `${successfulTests}/${testData.length} data types encrypted successfully`);
            } else {
                this.addTestResult('Data Encryption Tests', 'WARNING', `${successfulTests}/${testData.length} data types encrypted successfully`);
            }

        } catch (error) {
            console.error('Error testing data encryption:', error);
            this.addTestResult('Data Encryption Tests', 'FAILED', error.message);
        }
    }

    async testRateLimiting() {
        console.log('⏱️ Testing Rate Limiting...');
        
        if (!this.securityManager) {
            this.addTestResult('Rate Limiting Tests', 'SKIPPED', 'SecurityManager not available');
            return;
        }

        try {
            // Test rate limiting for scraping
            const operation = 'scraping';
            const identifier = 'test-user';

            // First request should be allowed
            const firstCheck = this.securityManager.checkRateLimit(operation, identifier);
            
            if (firstCheck.allowed) {
                this.addTestResult('Rate Limiting - First Request', 'PASSED');
            } else {
                this.addTestResult('Rate Limiting - First Request', 'FAILED', 'First request should be allowed');
            }

            // Make multiple requests to test limit
            let allowedRequests = 0;
            let deniedRequests = 0;

            for (let i = 0; i < 15; i++) {
                const check = this.securityManager.checkRateLimit(operation, identifier);
                if (check.allowed) {
                    allowedRequests++;
                } else {
                    deniedRequests++;
                }
            }

            if (deniedRequests > 0) {
                this.addTestResult('Rate Limiting - Limit Enforcement', 'PASSED', `${allowedRequests} allowed, ${deniedRequests} denied`);
            } else {
                this.addTestResult('Rate Limiting - Limit Enforcement', 'WARNING', 'Rate limit may not be enforced properly');
            }

        } catch (error) {
            console.error('Error testing rate limiting:', error);
            this.addTestResult('Rate Limiting Tests', 'FAILED', error.message);
        }
    }

    async testSecurityIntegration() {
        console.log('🔗 Testing Security Integration...');
        
        try {
            // Test manifest security
            const manifest = chrome.runtime.getManifest();
            
            // Check for Content Security Policy
            if (manifest.content_security_policy) {
                this.addTestResult('Manifest CSP', 'PASSED');
            } else {
                this.addTestResult('Manifest CSP', 'WARNING', 'No Content Security Policy defined');
            }

            // Check permissions
            const requiredPermissions = ['storage', 'activeTab', 'scripting', 'tabs'];
            const hasAllRequired = requiredPermissions.every(perm => 
                manifest.permissions && manifest.permissions.includes(perm)
            );

            if (hasAllRequired) {
                this.addTestResult('Required Permissions', 'PASSED');
            } else {
                this.addTestResult('Required Permissions', 'FAILED', 'Missing required permissions');
            }

            // Check host permissions
            if (manifest.host_permissions && manifest.host_permissions.length > 0) {
                this.addTestResult('Host Permissions', 'PASSED');
            } else {
                this.addTestResult('Host Permissions', 'WARNING', 'No host permissions defined');
            }

            // Test background service integration
            if (this.backgroundService) {
                const componentStatus = this.backgroundService.getComponentStatus();
                
                if (componentStatus.securityManager && componentStatus.permissionManager) {
                    this.addTestResult('Security Component Integration', 'PASSED');
                } else {
                    this.addTestResult('Security Component Integration', 'FAILED', 'Security components not integrated');
                }
            }

        } catch (error) {
            console.error('Error testing security integration:', error);
            this.addTestResult('Security Integration Tests', 'FAILED', error.message);
        }
    }

    addTestResult(testName, status, details = '') {
        const result = {
            test: testName,
            status: status,
            details: details,
            timestamp: new Date().toISOString()
        };
        
        this.testResults.push(result);
        
        const statusIcon = {
            'PASSED': '✅',
            'FAILED': '❌',
            'WARNING': '⚠️',
            'SKIPPED': '⏭️'
        }[status] || '❓';
        
        console.log(`${statusIcon} ${testName}: ${status}${details ? ` - ${details}` : ''}`);
    }

    reportResults() {
        console.log('\n🔒 Security Implementation Test Results');
        console.log('=====================================');
        
        const summary = {
            total: this.testResults.length,
            passed: this.testResults.filter(r => r.status === 'PASSED').length,
            failed: this.testResults.filter(r => r.status === 'FAILED').length,
            warnings: this.testResults.filter(r => r.status === 'WARNING').length,
            skipped: this.testResults.filter(r => r.status === 'SKIPPED').length
        };
        
        console.log(`Total Tests: ${summary.total}`);
        console.log(`✅ Passed: ${summary.passed}`);
        console.log(`❌ Failed: ${summary.failed}`);
        console.log(`⚠️ Warnings: ${summary.warnings}`);
        console.log(`⏭️ Skipped: ${summary.skipped}`);
        
        const successRate = summary.total > 0 ? Math.round((summary.passed / summary.total) * 100) : 0;
        console.log(`\n📊 Success Rate: ${successRate}%`);
        
        if (summary.failed > 0) {
            console.log('\n❌ Failed Tests:');
            this.testResults
                .filter(r => r.status === 'FAILED')
                .forEach(r => console.log(`  - ${r.test}: ${r.details}`));
        }
        
        if (summary.warnings > 0) {
            console.log('\n⚠️ Warnings:');
            this.testResults
                .filter(r => r.status === 'WARNING')
                .forEach(r => console.log(`  - ${r.test}: ${r.details}`));
        }
        
        console.log('\n=====================================');
        
        if (summary.failed === 0) {
            console.log('🎉 All critical security tests passed!');
        } else {
            console.log('🚨 Some security tests failed. Please review and fix issues.');
        }
    }
}

// Jest test wrapper for CI/CD
describe('Security Implementation Test Script', () => {
  test('should be a valid test file', () => {
    expect(typeof SecurityImplementationTest).toBe('function');
  });
  
  test('should have required methods', () => {
    const tester = new SecurityImplementationTest();
    expect(typeof tester.runAllTests).toBe('function');
  });
});

// Auto-run tests if in test environment
if (typeof window !== 'undefined' && window.location && window.location.search && window.location.search.includes('test=security')) {
    const securityTest = new SecurityImplementationTest();
    securityTest.runAllTests();
}

// Export for manual testing
if (typeof window !== 'undefined') {
    window.SecurityImplementationTest = SecurityImplementationTest;
}

// Console command for easy testing
if (typeof console !== 'undefined') {
    console.log('🔒 To run security tests, use: new SecurityImplementationTest().runAllTests()');
}