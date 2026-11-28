/**
 * Integration Validation Script for BulkMail Pro Extension
 * Validates that all components are properly wired together
 */

class IntegrationValidator {
    constructor() {
        this.validationResults = [];
        this.criticalIssues = [];
        this.warnings = [];
    }

    async validateIntegration() {
        console.log('🔍 Validating BulkMail Pro Integration...');
        
        try {
            // Core validation checks
            this.validateManifest();
            this.validateCoreModules();
            this.validateBackgroundService();
            this.validatePopupIntegration();
            this.validateContentScript();
            this.validateProgressSystem();
            this.validateErrorHandling();
            this.validateDataFlow();
            
            // Report validation results
            this.reportValidationResults();
            
        } catch (error) {
            console.error('❌ Integration validation failed:', error);
            this.criticalIssues.push(`Validation process failed: ${error.message}`);
        }
    }

    validateManifest() {
        console.log('📋 Validating manifest.json...');
        
        try {
            // Check if running in extension context
            if (typeof chrome === 'undefined' || !chrome.runtime) {
                this.warnings.push('Not running in Chrome extension context - some validations skipped');
                return;
            }

            const manifest = chrome.runtime.getManifest();
            
            // Check manifest version
            if (manifest.manifest_version !== 3) {
                this.criticalIssues.push('Manifest version is not 3 (Manifest V3 required)');
            }
            
            // Check required permissions
            const requiredPermissions = ['storage', 'activeTab', 'scripting', 'tabs', 'notifications'];
            const missingPermissions = requiredPermissions.filter(perm => 
                !manifest.permissions || !manifest.permissions.includes(perm)
            );
            
            if (missingPermissions.length > 0) {
                this.criticalIssues.push(`Missing required permissions: ${missingPermissions.join(', ')}`);
            }
            
            // Check background service worker
            if (!manifest.background || !manifest.background.service_worker) {
                this.criticalIssues.push('Background service worker not configured');
            }
            
            // Check content scripts
            if (!manifest.content_scripts || manifest.content_scripts.length === 0) {
                this.criticalIssues.push('Content scripts not configured');
            }
            
            this.validationResults.push({
                component: 'Manifest',
                status: this.criticalIssues.length === 0 ? 'VALID' : 'INVALID',
                details: 'Manifest configuration checked'
            });
            
        } catch (error) {
            this.criticalIssues.push(`Manifest validation error: ${error.message}`);
        }
    }

    validateCoreModules() {
        console.log('🧩 Validating core modules...');
        
        const requiredModules = [
            'StorageManager',
            'ProgressManager', 
            'ErrorHandler',
            'EmailScraper',
            'TemplateManager',
            'AttachmentManager',
            'CSVHandler',
            'BulkSender'
        ];
        
        const missingModules = [];
        const availableModules = [];
        
        requiredModules.forEach(moduleName => {
            if (typeof window !== 'undefined' && window[moduleName]) {
                availableModules.push(moduleName);
            } else if (typeof global !== 'undefined' && global[moduleName]) {
                availableModules.push(moduleName);
            } else {
                missingModules.push(moduleName);
            }
        });
        
        if (missingModules.length > 0) {
            this.criticalIssues.push(`Missing core modules: ${missingModules.join(', ')}`);
        }
        
        this.validationResults.push({
            component: 'Core Modules',
            status: missingModules.length === 0 ? 'VALID' : 'INVALID',
            details: `${availableModules.length}/${requiredModules.length} modules available`
        });
    }

    validateBackgroundService() {
        console.log('⚙️ Validating background service...');
        
        try {
            // Check if background service is accessible
            if (typeof chrome === 'undefined' || !chrome.runtime) {
                this.warnings.push('Cannot validate background service - not in extension context');
                return;
            }
            
            // Test message passing
            const testMessage = { action: 'ping', timestamp: Date.now() };
            
            chrome.runtime.sendMessage(testMessage, (response) => {
                if (chrome.runtime.lastError) {
                    this.criticalIssues.push(`Background service communication failed: ${chrome.runtime.lastError.message}`);
                } else if (!response) {
                    this.warnings.push('Background service did not respond to ping');
                } else {
                    this.validationResults.push({
                        component: 'Background Service',
                        status: 'VALID',
                        details: 'Message passing working correctly'
                    });
                }
            });
            
        } catch (error) {
            this.criticalIssues.push(`Background service validation error: ${error.message}`);
        }
    }

    validatePopupIntegration() {
        console.log('🖼️ Validating popup integration...');
        
        try {
            // Check if popup elements exist
            const requiredElements = [
                'scrapeBtn', 'exportBtn', 'clearBtn',
                'importCsvBtn', 'sendBtn', 'csvFileInput', 'resumeFile',
                'saveConfigBtn', 'backupBtn', 'restoreBtn'
            ];
            
            const missingElements = [];
            const availableElements = [];
            
            requiredElements.forEach(elementId => {
                const element = document.getElementById(elementId);
                if (element) {
                    availableElements.push(elementId);
                } else {
                    missingElements.push(elementId);
                }
            });
            
            if (missingElements.length > 0) {
                this.warnings.push(`Missing popup elements: ${missingElements.join(', ')}`);
            }
            
            // Check if PopupManager is initialized
            if (typeof window !== 'undefined' && window.popupManager) {
                this.validationResults.push({
                    component: 'Popup Integration',
                    status: 'VALID',
                    details: `PopupManager initialized, ${availableElements.length}/${requiredElements.length} elements found`
                });
            } else {
                this.warnings.push('PopupManager not found - may not be in popup context');
            }
            
        } catch (error) {
            this.warnings.push(`Popup validation error: ${error.message}`);
        }
    }

    validateContentScript() {
        console.log('📄 Validating content script...');
        
        try {
            // Check if content script handler exists
            if (typeof window !== 'undefined' && window.contentScriptHandler) {
                this.validationResults.push({
                    component: 'Content Script',
                    status: 'VALID',
                    details: 'ContentScriptHandler initialized'
                });
            } else {
                this.warnings.push('ContentScriptHandler not found - may not be in content script context');
            }
            
        } catch (error) {
            this.warnings.push(`Content script validation error: ${error.message}`);
        }
    }

    validateProgressSystem() {
        console.log('📊 Validating progress system...');
        
        try {
            // Check if global progress manager exists
            if (typeof window !== 'undefined' && window.globalProgressManager) {
                const progressManager = window.globalProgressManager;
                
                // Test operation creation
                const testOpId = progressManager.startOperation(
                    progressManager.OPERATION_TYPES.EMAIL_SCRAPING,
                    { title: 'Validation Test', total: 100 }
                );
                
                if (testOpId) {
                    // Test progress update
                    const updateResult = progressManager.updateProgress(testOpId, {
                        current: 50,
                        message: 'Validation test progress'
                    });
                    
                    // Complete the test operation
                    progressManager.completeOperation(testOpId, {
                        message: 'Validation test completed'
                    });
                    
                    this.validationResults.push({
                        component: 'Progress System',
                        status: 'VALID',
                        details: 'Progress tracking operations working correctly'
                    });
                } else {
                    this.warnings.push('Progress system operation creation failed');
                }
            } else {
                this.warnings.push('Global progress manager not found');
            }
            
        } catch (error) {
            this.warnings.push(`Progress system validation error: ${error.message}`);
        }
    }

    validateErrorHandling() {
        console.log('⚠️ Validating error handling...');
        
        try {
            // Check if global error handler exists
            if (typeof window !== 'undefined' && window.globalErrorHandler) {
                const errorHandler = window.globalErrorHandler;
                
                // Test error processing
                const testError = new Error('Validation test error');
                const processedError = errorHandler.handleError(testError, 'Integration Validation');
                
                if (processedError && processedError.id) {
                    this.validationResults.push({
                        component: 'Error Handling',
                        status: 'VALID',
                        details: 'Error processing working correctly'
                    });
                } else {
                    this.warnings.push('Error processing did not return expected result');
                }
            } else {
                this.warnings.push('Global error handler not found');
            }
            
        } catch (error) {
            this.warnings.push(`Error handling validation error: ${error.message}`);
        }
    }

    validateDataFlow() {
        console.log('🔄 Validating data flow...');
        
        try {
            // Check if storage is accessible
            if (typeof chrome !== 'undefined' && chrome.storage) {
                // Test storage access
                chrome.storage.local.get(['bulkmail_test'], (result) => {
                    if (chrome.runtime.lastError) {
                        this.warnings.push(`Storage access error: ${chrome.runtime.lastError.message}`);
                    } else {
                        this.validationResults.push({
                            component: 'Data Flow',
                            status: 'VALID',
                            details: 'Chrome storage accessible'
                        });
                    }
                });
            } else {
                this.warnings.push('Chrome storage API not available');
            }
            
        } catch (error) {
            this.warnings.push(`Data flow validation error: ${error.message}`);
        }
    }

    reportValidationResults() {
        console.log('\n📋 Integration Validation Results:');
        console.log('=====================================');
        
        // Report critical issues
        if (this.criticalIssues.length > 0) {
            console.log('\n❌ CRITICAL ISSUES:');
            this.criticalIssues.forEach(issue => {
                console.log(`   • ${issue}`);
            });
        }
        
        // Report warnings
        if (this.warnings.length > 0) {
            console.log('\n⚠️ WARNINGS:');
            this.warnings.forEach(warning => {
                console.log(`   • ${warning}`);
            });
        }
        
        // Report component validation results
        console.log('\n📊 COMPONENT STATUS:');
        this.validationResults.forEach(result => {
            const status = result.status === 'VALID' ? '✅' : '❌';
            console.log(`${status} ${result.component}: ${result.status}`);
            if (result.details) {
                console.log(`   Details: ${result.details}`);
            }
        });
        
        // Summary
        const validComponents = this.validationResults.filter(r => r.status === 'VALID').length;
        const totalComponents = this.validationResults.length;
        
        console.log('\n=====================================');
        console.log(`Components Validated: ${totalComponents}`);
        console.log(`Valid Components: ${validComponents}`);
        console.log(`Critical Issues: ${this.criticalIssues.length}`);
        console.log(`Warnings: ${this.warnings.length}`);
        
        if (this.criticalIssues.length === 0) {
            console.log('🎉 Integration validation completed successfully!');
            console.log('✅ All critical components are properly integrated.');
        } else {
            console.log('⚠️ Integration validation found critical issues.');
            console.log('❌ Please address the critical issues before deployment.');
        }
        
        return {
            success: this.criticalIssues.length === 0,
            criticalIssues: this.criticalIssues.length,
            warnings: this.warnings.length,
            validComponents: validComponents,
            totalComponents: totalComponents
        };
    }
}

// Auto-run validation if in test environment
if (typeof window !== 'undefined' && window.location.search.includes('validate=integration')) {
    const validator = new IntegrationValidator();
    validator.validateIntegration();
}

// Export for manual validation
if (typeof window !== 'undefined') {
    window.IntegrationValidator = IntegrationValidator;
}

// Console command for easy validation
if (typeof console !== 'undefined') {
    console.log('💡 To run integration validation, use: new IntegrationValidator().validateIntegration()');
}