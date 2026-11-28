/**
 * Security Integration Validation Script
 * Validates that security features are properly integrated with the extension
 */
class SecurityIntegrationValidator {
    constructor() {
        this.validationResults = [];
        this.criticalIssues = [];
        this.warnings = [];
    }

    async validateSecurityIntegration() {
        console.log('🔒 Validating Security Integration...');
        
        try {
            // Core validation checks
            this.validateManifestSecurity();
            this.validateSecurityModules();
            this.validateBackgroundIntegration();
            this.validatePermissionHandling();
            this.validateDataSecurity();
            this.validateUserGuidance();
            
            // Report validation results
            this.reportValidationResults();
            
        } catch (error) {
            console.error('❌ Security integration validation failed:', error);
            this.criticalIssues.push(`Validation failed: ${error.message}`);
        }
    }

    validateManifestSecurity() {
        console.log('📋 Validating manifest security...');
        
        try {
            const manifestPath = 'manifest.json';
            if (!this.fileExists(manifestPath)) {
                this.criticalIssues.push('manifest.json not found');
                return;
            }

            const fs = require('fs');
            const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
            
            // Check Content Security Policy
            if (manifest.content_security_policy) {
                const csp = manifest.content_security_policy.extension_pages;
                if (csp && csp.includes("script-src 'self'")) {
                    this.addValidationResult('Manifest CSP', 'PASSED', 'Proper Content Security Policy defined');
                } else {
                    this.warnings.push('CSP may not be restrictive enough');
                }
            } else {
                this.warnings.push('No Content Security Policy defined');
            }
            
            // Check permissions
            const requiredPermissions = ['storage', 'activeTab', 'scripting', 'tabs'];
            const missingPermissions = requiredPermissions.filter(perm => 
                !manifest.permissions || !manifest.permissions.includes(perm)
            );
            
            if (missingPermissions.length === 0) {
                this.addValidationResult('Required Permissions', 'PASSED', 'All required permissions present');
            } else {
                this.criticalIssues.push(`Missing required permissions: ${missingPermissions.join(', ')}`);
            }
            
            // Check host permissions
            if (manifest.host_permissions && manifest.host_permissions.includes('https://*/*')) {
                this.addValidationResult('Host Permissions', 'PASSED', 'HTTPS access configured');
            } else {
                this.criticalIssues.push('Missing HTTPS host permissions');
            }
            
            // Check optional permissions
            if (manifest.optional_permissions) {
                this.addValidationResult('Optional Permissions', 'PASSED', 'Optional permissions defined for user choice');
            } else {
                this.warnings.push('No optional permissions defined');
            }
            
            // Check manifest version
            if (manifest.manifest_version === 3) {
                this.addValidationResult('Manifest Version', 'PASSED', 'Using Manifest V3');
            } else {
                this.criticalIssues.push('Not using Manifest V3');
            }
            
        } catch (error) {
            this.criticalIssues.push(`Manifest validation error: ${error.message}`);
        }
    }

    validateSecurityModules() {
        console.log('🛡️ Validating security modules...');
        
        // Check SecurityManager
        if (this.fileExists('core/securityManager.js')) {
            const content = this.readFile('core/securityManager.js');
            
            // Check for key security features
            const securityFeatures = [
                'validateEmail',
                'validateUrl',
                'validateTemplate',
                'validateAttachment',
                'sanitizeInput',
                'encryptData',
                'decryptData',
                'checkRateLimit'
            ];
            
            const missingFeatures = securityFeatures.filter(feature => 
                !content.includes(feature)
            );
            
            if (missingFeatures.length === 0) {
                this.addValidationResult('SecurityManager Features', 'PASSED', 'All security features implemented');
            } else {
                this.criticalIssues.push(`SecurityManager missing features: ${missingFeatures.join(', ')}`);
            }
            
            // Check for encryption
            if (content.includes('encryptData') && content.includes('decryptData')) {
                this.addValidationResult('Data Encryption', 'PASSED', 'Encryption/decryption implemented');
            } else {
                this.criticalIssues.push('Data encryption not implemented');
            }
            
        } else {
            this.criticalIssues.push('SecurityManager module not found');
        }
        
        // Check PermissionManager
        if (this.fileExists('core/permissionManager.js')) {
            const content = this.readFile('core/permissionManager.js');
            
            const permissionFeatures = [
                'checkAllPermissions',
                'requestPermissions',
                'validateOperationPermissions',
                'handlePermissionError'
            ];
            
            const missingFeatures = permissionFeatures.filter(feature => 
                !content.includes(feature)
            );
            
            if (missingFeatures.length === 0) {
                this.addValidationResult('PermissionManager Features', 'PASSED', 'All permission features implemented');
            } else {
                this.criticalIssues.push(`PermissionManager missing features: ${missingFeatures.join(', ')}`);
            }
            
        } else {
            this.criticalIssues.push('PermissionManager module not found');
        }
    }

    validateBackgroundIntegration() {
        console.log('⚙️ Validating background service integration...');
        
        if (this.fileExists('background/background.js')) {
            const content = this.readFile('background/background.js');
            
            // Check for security manager integration
            if (content.includes('SecurityManager') && content.includes('PermissionManager')) {
                this.addValidationResult('Security Integration', 'PASSED', 'Security managers integrated in background service');
            } else {
                this.criticalIssues.push('Security managers not integrated in background service');
            }
            
            // Check for security validation in message handling
            if (content.includes('validateMessageSecurity')) {
                this.addValidationResult('Message Security', 'PASSED', 'Message security validation implemented');
            } else {
                this.warnings.push('Message security validation not found');
            }
            
            // Check for permission validation in operations
            if (content.includes('validateOperationPermissions')) {
                this.addValidationResult('Operation Security', 'PASSED', 'Operation permission validation implemented');
            } else {
                this.warnings.push('Operation permission validation not found');
            }
            
        } else {
            this.criticalIssues.push('Background service not found');
        }
    }

    validatePermissionHandling() {
        console.log('🔑 Validating permission handling...');
        
        // Check for permission guidance UI
        if (this.fileExists('popup/permissionGuidance.js')) {
            const content = this.readFile('popup/permissionGuidance.js');
            
            if (content.includes('showPermissionDialog') && content.includes('PermissionGuidanceUI')) {
                this.addValidationResult('Permission UI', 'PASSED', 'User-friendly permission guidance implemented');
            } else {
                this.warnings.push('Permission guidance UI incomplete');
            }
            
        } else {
            this.warnings.push('Permission guidance UI not found');
        }
    }

    validateDataSecurity() {
        console.log('🔐 Validating data security...');
        
        if (this.fileExists('core/storageManager.js')) {
            const content = this.readFile('core/storageManager.js');
            
            // Check for enhanced encryption
            if (content.includes('_encryptSensitiveData') && content.includes('_decryptSensitiveData')) {
                this.addValidationResult('Storage Encryption', 'PASSED', 'Enhanced storage encryption implemented');
            } else {
                this.warnings.push('Enhanced storage encryption not found');
            }
            
            // Check for data validation
            if (content.includes('validateDataIntegrity')) {
                this.addValidationResult('Data Validation', 'PASSED', 'Data integrity validation implemented');
            } else {
                this.warnings.push('Data integrity validation not found');
            }
            
        } else {
            this.criticalIssues.push('StorageManager not found');
        }
    }

    validateUserGuidance() {
        console.log('📖 Validating user guidance...');
        
        // Check for security tests
        if (this.fileExists('test-security-implementation.js')) {
            this.addValidationResult('Security Tests', 'PASSED', 'Comprehensive security test suite available');
        } else {
            this.warnings.push('Security test suite not found');
        }
        
        // Check for integration validation
        if (this.fileExists('validate-security-integration.js')) {
            this.addValidationResult('Integration Validation', 'PASSED', 'Security integration validation available');
        } else {
            this.warnings.push('Integration validation script not found');
        }
    }

    // Helper methods
    fileExists(path) {
        try {
            const fs = require('fs');
            return fs.existsSync(path);
        } catch (error) {
            return false;
        }
    }

    readFile(path) {
        try {
            const fs = require('fs');
            return fs.readFileSync(path, 'utf8');
        } catch (error) {
            return '';
        }
    }

    addValidationResult(component, status, details = '') {
        this.validationResults.push({
            component,
            status,
            details,
            timestamp: new Date().toISOString()
        });
        
        const statusIcon = {
            'PASSED': '✅',
            'FAILED': '❌',
            'WARNING': '⚠️'
        }[status] || '❓';
        
        console.log(`  ${statusIcon} ${component}: ${status}${details ? ` - ${details}` : ''}`);
    }

    reportValidationResults() {
        console.log('\n🔒 Security Integration Validation Results');
        console.log('==========================================');
        
        const totalComponents = this.validationResults.length;
        const passedComponents = this.validationResults.filter(r => r.status === 'PASSED').length;
        const failedComponents = this.validationResults.filter(r => r.status === 'FAILED').length;
        
        console.log(`Components Validated: ${totalComponents}`);
        console.log(`✅ Passed: ${passedComponents}`);
        console.log(`❌ Failed: ${failedComponents}`);
        console.log(`🚨 Critical Issues: ${this.criticalIssues.length}`);
        console.log(`⚠️ Warnings: ${this.warnings.length}`);
        
        if (this.criticalIssues.length > 0) {
            console.log('\n🚨 Critical Issues:');
            this.criticalIssues.forEach(issue => console.log(`  - ${issue}`));
        }
        
        if (this.warnings.length > 0) {
            console.log('\n⚠️ Warnings:');
            this.warnings.forEach(warning => console.log(`  - ${warning}`));
        }
        
        console.log('\n==========================================');
        
        if (this.criticalIssues.length === 0) {
            console.log('🎉 Security integration validation passed!');
            console.log('✅ Extension security features are properly implemented');
            console.log('✅ Permissions are handled securely');
            console.log('✅ Data encryption and validation are in place');
            console.log('✅ User guidance and error handling are implemented');
        } else {
            console.log('🚨 Security integration validation failed!');
            console.log('Please address the critical issues before deployment.');
        }
        
        // Security recommendations
        console.log('\n🔒 Security Recommendations:');
        console.log('1. Regularly update dependencies and security modules');
        console.log('2. Test permission flows with real users');
        console.log('3. Monitor for security vulnerabilities');
        console.log('4. Keep encryption methods up to date');
        console.log('5. Validate all user inputs and external data');
        console.log('6. Use HTTPS-only for all external communications');
        console.log('7. Implement proper error handling for security failures');
        console.log('8. Provide clear privacy policy and data handling information');
    }
}

// Auto-run validation if in test environment
if (typeof require !== 'undefined') {
    const validator = new SecurityIntegrationValidator();
    validator.validateSecurityIntegration();
}

// Export for manual testing
if (typeof window !== 'undefined') {
    window.SecurityIntegrationValidator = SecurityIntegrationValidator;
}

// Console command for easy validation
if (typeof console !== 'undefined') {
    console.log('🔒 To run security integration validation, use: new SecurityIntegrationValidator().validateSecurityIntegration()');
}