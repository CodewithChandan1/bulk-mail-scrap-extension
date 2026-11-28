// BulkMail Pro - Popup Script
// Handles the main user interface and tab navigation

class PopupManager {
    constructor() {
        this.currentTab = 'scrape';
        this.progressManager = null;
        this.performanceOptimizer = null;
        this.accessibilityManager = null;
        this.uiEnhancementManager = null;
        this.activeOperations = new Map();
        this.virtualScrollControllers = new Map();
        this.init();
    }

    init() {
        this.setupManagers();
        this.setupTabNavigation();
        this.setupEventListeners();
        this.setupEnhancedBackgroundMessageListener();
        this.loadInitialData();
    }

    setupManagers() {
        // Initialize progress manager
        if (typeof globalProgressManager !== 'undefined') {
            this.progressManager = globalProgressManager;
        } else if (typeof ProgressManager !== 'undefined') {
            this.progressManager = new ProgressManager();
        }
        
        // Initialize performance optimizer
        if (typeof globalPerformanceOptimizer !== 'undefined') {
            this.performanceOptimizer = globalPerformanceOptimizer;
        } else if (typeof PerformanceOptimizer !== 'undefined') {
            this.performanceOptimizer = new PerformanceOptimizer();
        }
        
        // Initialize accessibility manager
        if (typeof globalAccessibilityManager !== 'undefined') {
            this.accessibilityManager = globalAccessibilityManager;
        } else if (typeof AccessibilityManager !== 'undefined') {
            this.accessibilityManager = new AccessibilityManager();
        }
        
        // Initialize UI enhancement manager
        if (typeof globalUIEnhancementManager !== 'undefined') {
            this.uiEnhancementManager = globalUIEnhancementManager;
        } else if (typeof UIEnhancementManager !== 'undefined') {
            this.uiEnhancementManager = new UIEnhancementManager();
        }
        
        // Initialize storage manager
        if (typeof StorageManager !== 'undefined') {
            this.storageManager = new StorageManager();
        }
        
        // Setup progress event listeners
        this.setupProgressEventListeners();
    }

    setupProgressEventListeners() {
        // Listen for progress updates
        window.addEventListener('bulkmailProgress', (event) => {
            this.handleProgressUpdate(event.detail);
        });
        
        // Listen for success events
        window.addEventListener('bulkmailSuccess', (event) => {
            this.handleSuccessEvent(event.detail);
        });
        
        // Listen for failure events
        window.addEventListener('bulkmailFailure', (event) => {
            this.handleFailureEvent(event.detail);
        });
        
        // Listen for background messages
        if (typeof chrome !== 'undefined' && chrome.runtime) {
            chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
                this.handleBackgroundMessage(message, sender, sendResponse);
            });
        }
    }

    setupTabNavigation() {
        const tabButtons = document.querySelectorAll('.tab-btn');
        const tabPanels = document.querySelectorAll('.tab-panel');

        tabButtons.forEach(button => {
            button.addEventListener('click', () => {
                const tabName = button.dataset.tab;
                this.switchTab(tabName);
            });
        });
    }

    switchTab(tabName) {
        // Update button states and ARIA attributes
        document.querySelectorAll('.tab-btn').forEach(btn => {
            const isActive = btn.dataset.tab === tabName;
            btn.classList.toggle('active', isActive);
            btn.setAttribute('aria-selected', isActive);
        });

        // Update panel visibility and ARIA attributes
        document.querySelectorAll('.tab-panel').forEach(panel => {
            const isActive = panel.id === `${tabName}Tab`;
            panel.classList.toggle('active', isActive);
            panel.setAttribute('aria-hidden', !isActive);
        });

        this.currentTab = tabName;
        
        // Announce tab change to screen readers
        if (this.accessibilityManager) {
            this.accessibilityManager.announceToScreenReader(`Switched to ${tabName} tab`);
        }
        
        // Trigger UI animations
        if (this.uiEnhancementManager) {
            const tabPanels = document.querySelectorAll('.tab-panel');
            this.uiEnhancementManager.animateTabSwitch(tabName, tabPanels);
        }
        
        this.onTabSwitch(tabName);
    }

    onTabSwitch(tabName) {
        switch (tabName) {
            case 'scrape':
                this.refreshScrapeTab();
                break;
            case 'send':
                this.refreshSendTab();
                break;
            case 'setup':
                this.refreshSetupTab();
                break;
        }
    }

    setupEventListeners() {
        // Scrape tab events
        document.getElementById('scrapeBtn').addEventListener('click', () => this.handleScrape());
        document.getElementById('scrapeClipboardBtn').addEventListener('click', () => this.handleScrapeClipboard());
        document.getElementById('manualInputBtn').addEventListener('click', () => {
            const container = document.getElementById('manualInputContainer');
            container.style.display = container.style.display === 'none' ? 'block' : 'none';
        });
        document.getElementById('parseManualBtn').addEventListener('click', () => this.handleParseManualData());
        
        // Manual Refresh Button
        document.getElementById('manualRefreshBtn').addEventListener('click', () => {
            const btn = document.getElementById('manualRefreshBtn');
            btn.classList.add('spinning');
            this.refreshScrapeTab();
            this.refreshEmailData();
            setTimeout(() => btn.classList.remove('spinning'), 1000);
        });
        
        document.getElementById('exportBtn').addEventListener('click', () => this.handleExport());
        document.getElementById('clearBtn').addEventListener('click', () => this.handleClearEmails());

        // Send tab events
        document.getElementById('importCsvBtn').addEventListener('click', () => this.handleImportCsv());
        document.getElementById('sendBtn').addEventListener('click', () => this.handleSendEmails());
        document.getElementById('csvFileInput').addEventListener('change', (e) => this.handleCsvFileSelected(e));
        document.getElementById('resumeFile').addEventListener('change', (e) => this.handleResumeFileSelected(e));

        // Setup tab events
        document.getElementById('saveConfigBtn').addEventListener('click', () => this.handleSaveConfig());
        document.getElementById('backupBtn').addEventListener('click', () => this.handleBackup());
        document.getElementById('restoreBtn').addEventListener('click', () => this.handleRestore());
        document.getElementById('selectiveClearBtn').addEventListener('click', () => this.handleSelectiveClear());
        document.getElementById('validateBtn').addEventListener('click', () => this.handleValidateData());
        document.getElementById('showBackupsBtn').addEventListener('click', () => this.handleShowBackups());
        document.getElementById('resetBtn').addEventListener('click', () => this.handleReset());
        document.getElementById('restoreFileInput').addEventListener('change', (e) => this.handleRestoreFileSelected(e));
        
        // Keyboard shortcuts help
        document.addEventListener('keydown', (e) => {
            if (e.ctrlKey && e.shiftKey && e.key === 'K') {
                e.preventDefault();
                this.showKeyboardShortcutsHelp();
            }
        });
        
        // Modal event listeners
        document.getElementById('clearModalClose').addEventListener('click', () => this.hideSelectiveClearModal());
        document.getElementById('clearCancelBtn').addEventListener('click', () => this.hideSelectiveClearModal());
        document.getElementById('clearConfirmBtn').addEventListener('click', () => this.handleSelectiveClearConfirm());
        document.getElementById('resetModalClose').addEventListener('click', () => this.hideResetModal());
        document.getElementById('resetCancelBtn').addEventListener('click', () => this.hideResetModal());
        document.getElementById('resetConfirmBtn').addEventListener('click', () => this.handleResetConfirm());
        document.getElementById('resetConfirmText').addEventListener('input', (e) => this.handleResetTextChange(e));
        
        // Progress control events
        document.getElementById('pauseBtn').addEventListener('click', () => this.handlePauseOperation());
        document.getElementById('cancelBtn').addEventListener('click', () => this.handleCancelOperation());
        
        // Global progress and success feedback events
        document.getElementById('globalProgressClose').addEventListener('click', () => this.hideGlobalProgress());
        document.getElementById('successClose').addEventListener('click', () => this.hideSuccessFeedback());

        // Error handling events
        window.addEventListener('bulkmailError', (event) => {
            this.handleErrorEvent(event.detail);
        });
    }

    async loadInitialData() {
        try {
            // Check background service initialization status first
            await this.checkBackgroundServiceStatus();
            
            // Check for data migration first
            await this.checkForDataMigration();
            
            // Load email statistics from background service
            const statsResponse = await chrome.runtime.sendMessage({ action: 'getEmailStats' });
            if (statsResponse && statsResponse.success) {
                this.updateEmailCount(statsResponse.stats.total);
                this.updateRecipientCount(statsResponse.stats.total);
                this.displayEmailStats(statsResponse.stats);
            }

            // Load scraped emails for display
            const result = await chrome.storage.local.get(['bulkmail_emails']);
            const emails = result.bulkmail_emails || [];
            this.updateEmailList(emails);

            // Load configuration
            const configResult = await chrome.storage.local.get(['bulkmail_settings']);
            if (configResult.bulkmail_settings && configResult.bulkmail_settings.emailjs) {
                this.loadConfiguration(configResult.bulkmail_settings.emailjs);
            }

            // Update storage usage
            this.updateStorageUsage();

            // Setup enhanced background message listener
            this.setupEnhancedBackgroundMessageListener();
            
            // Validate system integrity
            await this.validateSystemIntegrity();

        } catch (error) {
            console.error('Error loading initial data:', error);
            this.showNotification('Error loading data: ' + error.message, 'error');
        }
    }

    async checkBackgroundServiceStatus() {
        try {
            const response = await chrome.runtime.sendMessage({ action: 'getInitializationStatus' });
            
            if (!response.success) {
                if (response.initializing) {
                    this.showNotification('Extension is initializing, please wait...', 'info');
                    // Wait and retry
                    await new Promise(resolve => setTimeout(resolve, 2000));
                    return this.checkBackgroundServiceStatus();
                } else {
                    throw new Error('Background service not available');
                }
            }
            
            if (!response.initialized) {
                this.showNotification('Extension is still initializing...', 'info');
                // Wait and retry
                await new Promise(resolve => setTimeout(resolve, 1000));
                return this.checkBackgroundServiceStatus();
            }
            
            console.log('Background service is ready:', response.components);
        } catch (error) {
            console.error('Error checking background service status:', error);
            this.showNotification('Extension initialization failed. Please reload.', 'error');
        }
    }

    async validateSystemIntegrity() {
        try {
            const response = await chrome.runtime.sendMessage({ action: 'validateSystemIntegrity' });
            
            if (response.success) {
                const validation = response.validation;
                console.log('System integrity validation passed:', validation);
                
                // Show warnings if there are data integrity issues
                if (!validation.dataIntegrity.valid) {
                    const errorCount = validation.dataIntegrity.errors.length;
                    this.showNotification(`Data integrity issues detected (${errorCount} errors)`, 'warning');
                }
                
                // Update status indicator
                this.updateStatusIndicator('success', 'Ready');
            } else {
                console.error('System integrity validation failed:', response.error);
                this.updateStatusIndicator('error', 'System Error');
                this.showNotification('System integrity validation failed', 'error');
            }
        } catch (error) {
            console.error('Error validating system integrity:', error);
            this.updateStatusIndicator('warning', 'Validation Error');
        }
    }

    setupEnhancedBackgroundMessageListener() {
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            try {
                switch (message.action) {
                    case 'backgroundInitialized':
                        this.handleBackgroundInitialized(message);
                        break;
                    case 'dataChanged':
                        this.handleDataChanged(message);
                        break;
                    case 'operationComplete':
                        this.handleOperationComplete(message);
                        break;
                    case 'scrapingComplete':
                        this.handleScrapingComplete(message);
                        break;
                    case 'storageChanged':
                        this.handleStorageChanged(message);
                        break;
                    case 'progressUpdate':
                        this.handleProgressUpdate(message.data);
                        break;
                    case 'operationFailed':
                        this.handleFailureEvent(message.data);
                        break;
                    case 'bulkSendingProgress':
                        this.updateBulkSendingProgress(message);
                        break;
                    default:
                        console.log('Unhandled background message:', message.action);
                }
            } catch (error) {
                console.error('Error handling background message:', error);
            }
        });
    }

    handleBackgroundInitialized(message) {
        console.log('Background service initialized:', message.components);
        this.updateStatusIndicator('success', 'Ready');
        this.showNotification('Extension ready', 'success');
    }

    handleDataChanged(message) {
        console.log('[BulkMail-Popup] Received dataChanged message:', message.dataType || message.action, message);
        
        switch (message.dataType) {
            case 'emails':
                console.log('[BulkMail-Popup] Refreshing email data and list UI...');
                this.refreshEmailData();
                this.refreshScrapeTab();
                if (message.autoScraped && message.count > 0) {
                    this.showNotification(`Auto-scraped ${message.count} emails.`, 'success');
                }
                break;
            
            case 'triggerClipboardScrape':
                console.log('Received background trigger to scrape clipboard');
                this.handleScrapeClipboard();
                break;
            case 'templates':
                this.refreshTemplateData();
                break;
            case 'settings':
                this.refreshSettingsData();
                break;
        }
    }

    handleOperationComplete(message) {
        console.log('Operation completed:', message.operationType, message.data);
        
        // Show success feedback
        if (message.data && message.data.message) {
            this.showNotification(message.data.message, 'success');
        }
        
        // Refresh relevant data
        this.refreshDataForOperation(message.operationType);
    }

    async refreshEmailData() {
        try {
            const statsResponse = await chrome.runtime.sendMessage({ action: 'getEmailStats' });
            if (statsResponse && statsResponse.success) {
                this.updateEmailCount(statsResponse.stats.total);
                this.updateRecipientCount(statsResponse.stats.total);
                this.displayEmailStats(statsResponse.stats);
            }

            const result = await chrome.storage.local.get(['bulkmail_emails']);
            const emails = result.bulkmail_emails || [];
            this.updateEmailList(emails);
        } catch (error) {
            console.error('Error refreshing email data:', error);
        }
    }

    async refreshTemplateData() {
        try {
            // Refresh template-related UI if needed
            console.log('Template data refreshed');
        } catch (error) {
            console.error('Error refreshing template data:', error);
        }
    }

    async refreshSettingsData() {
        try {
            const configResult = await chrome.storage.local.get(['bulkmail_settings']);
            if (configResult.bulkmail_settings && configResult.bulkmail_settings.emailjs) {
                this.loadConfiguration(configResult.bulkmail_settings.emailjs);
            }
        } catch (error) {
            console.error('Error refreshing settings data:', error);
        }
    }

    refreshDataForOperation(operationType) {
        switch (operationType) {
            case 'email_scraping':
            case 'csv_import':
                this.refreshEmailData();
                break;
            case 'bulk_sending':
                this.refreshEmailData(); // Update email statuses
                break;
            case 'template_save':
                this.refreshTemplateData();
                break;
        }
    }

    // Scrape Tab Methods
    async handleScrape() {
        const scrapeBtn = document.getElementById('scrapeBtn');
        const originalText = scrapeBtn.innerHTML;
        
        try {
            // Validate system readiness
            const systemHealth = await this.checkSystemHealth();
            if (!systemHealth.ready) {
                this.showNotification(systemHealth.message, 'warning');
                return;
            }
            
            // Update button state
            scrapeBtn.innerHTML = '<span class="btn-icon">⏳</span>Scraping...';
            scrapeBtn.disabled = true;
            scrapeBtn.classList.add('loading');
            
            // Update status indicator
            this.updateStatusIndicator('processing', 'Scraping...');
            
            // Send scrape request to background service (which will handle progress)
            const response = await chrome.runtime.sendMessage({ 
                action: 'scrapeEmails',
                options: {
                    validateEmails: true,
                    includeMetadata: true,
                    maxEmails: 1000
                }
            });
            
            if (response && response.success) {
                // Refresh email statistics
                await this.refreshEmailData();
                
                // Update status indicator
                this.updateStatusIndicator('success', 'Ready');
                
                // Show success message
                const message = `Successfully scraped ${response.count || 0} email addresses`;
                this.showNotification(message, 'success');
                
            } else {
                // Handle failure
                const errorMessage = response?.error || 'Error during scraping';
                this.updateStatusIndicator('error', 'Error');
                this.showNotification(errorMessage, 'error');
                
                // Log error for debugging
                console.error('Scraping failed:', response);
            }
        } catch (error) {
            console.error('Error scraping emails:', error);
            this.updateStatusIndicator('error', 'Error');
            
            // Provide user-friendly error message
            let userMessage = 'Error scraping emails. ';
            if (error.message.includes('network')) {
                userMessage += 'Please check your internet connection.';
            } else if (error.message.includes('permission')) {
                userMessage += 'Please refresh the page and try again.';
            } else {
                userMessage += 'Make sure the page is loaded and try again.';
            }
            
            this.showNotification(userMessage, 'error');
        } finally {
            // Reset button state
            scrapeBtn.innerHTML = originalText;
            scrapeBtn.disabled = false;
            scrapeBtn.classList.remove('loading');
        }
    }

    async handleScrapeClipboard() {
        const btn = document.getElementById('scrapeClipboardBtn');
        const originalText = btn.innerHTML;
        
        try {
            btn.innerHTML = '<span class="btn-icon">⏳</span>Reading...';
            btn.disabled = true;

            const text = await navigator.clipboard.readText();
            if (!text || text.trim() === '') {
                throw new Error('Clipboard is empty');
            }

            await this.processRawTextScrape(text, 'Clipboard');
            
        } catch (error) {
            console.error('Clipboard read error:', error);
            if (error.name === 'NotAllowedError' || error.message.includes('permission')) {
                this.showNotification('Could not read clipboard. Please ensure you have granted clipboard permission in extension settings.', 'error');
            } else {
                this.showNotification(`Error: ${error.message}`, 'error');
            }
        } finally {
            btn.innerHTML = originalText;
            btn.disabled = false;
        }
    }

    async handleParseManualData() {
        const input = document.getElementById('manualDataInput');
        const btn = document.getElementById('parseManualBtn');
        const originalText = btn.innerHTML;
        const text = input.value;

        if (!text || text.trim() === '') {
            this.showNotification('Please paste some text to extract emails.', 'error');
            return;
        }

        try {
            btn.innerHTML = '<span class="btn-icon">⏳</span>Processing...';
            btn.disabled = true;

            await this.processRawTextScrape(text, 'Manual Input');
            
            // Clear input and hide container on success
            input.value = '';
            document.getElementById('manualInputContainer').style.display = 'none';
        } catch (error) {
            console.error('Manual parse error:', error);
            this.showNotification('Failed to parse text: ' + error.message, 'error');
        } finally {
            btn.innerHTML = originalText;
            btn.disabled = false;
        }
    }

    async processRawTextScrape(text, sourceName) {
        try {
            let emailScraper;
            if (typeof EmailScraper !== 'undefined') {
                emailScraper = new EmailScraper();
            } else {
                throw new Error('EmailScraper script not loaded cleanly.');
            }

            const extractedData = emailScraper.extractEmailsFromText(text);
            
            if (extractedData.length === 0) {
                this.updateEmailCount(0);
                this.showNotification('No emails found in the provided text.', 'success');
                return;
            }

            const rawEmailsLength = extractedData.length;

            const formattedEmails = extractedData.map(emailStr => {
                const isObj = typeof emailStr === 'object';
                const cleanEmail = isObj ? emailStr.email : emailStr;
                return {
                    id: Date.now().toString(36) + Math.random().toString(36).substring(2),
                    email: cleanEmail,
                    name: isObj ? emailStr.name || '' : '',
                    source: sourceName,
                    timestamp: new Date().toISOString(),
                    status: 'pending',
                    customFields: {},
                    lastSent: null,
                    sendCount: 0
                };
            });

            if (this.storageManager) {
                await this.storageManager.saveEmails(formattedEmails);
                this.updateEmailCount(formattedEmails.length);
                this.refreshScrapeTab();
                this.showNotification(`Successfully extracted ${formattedEmails.length} emails from ${sourceName}.`, 'success');
            } else {
                throw new Error('StorageManager not available to save emails.');
            }
        } catch (error) {
            console.error('Error processing raw text scrape:', error);
            throw error;
        }
    }

    async checkSystemHealth() {
        try {
            const response = await chrome.runtime.sendMessage({ action: 'getSystemHealth' });
            
            if (!response.success) {
                return { ready: false, message: 'System health check failed' };
            }
            
            const health = response.health;
            
            // Check if system is initialized
            if (!health.initialized) {
                return { ready: false, message: 'Extension is still initializing' };
            }
            
            // Check for critical component failures
            const criticalComponents = ['storageManager', 'emailScraper', 'errorHandler'];
            const failedComponents = criticalComponents.filter(comp => !health.components[comp]);
            
            if (failedComponents.length > 0) {
                return { 
                    ready: false, 
                    message: `Critical components not available: ${failedComponents.join(', ')}` 
                };
            }
            
            // Check storage usage
            if (health.storageUsage.local.percentage > 95) {
                return { 
                    ready: false, 
                    message: 'Storage is nearly full. Please clear some data.' 
                };
            }
            
            // Check error rate
            if (health.errorStats.recent24h > 10) {
                return { 
                    ready: false, 
                    message: 'High error rate detected. Please check system status.' 
                };
            }
            
            return { ready: true, message: 'System ready' };
        } catch (error) {
            console.error('Error checking system health:', error);
            return { ready: false, message: 'Unable to check system health' };
        }
    }

    async handleExport() {
        try {
            const result = await chrome.storage.local.get(['bulkmail_emails']);
            const emails = result.bulkmail_emails || [];
            
            if (emails.length === 0) {
                this.showNotification('No emails to export', 'info');
                return;
            }

            // Show progress for large exports
            if (emails.length > 1000 && this.performanceOptimizer) {
                await this.handleLargeExport(emails);
            } else {
                await this.handleRegularExport(emails);
            }
            
        } catch (error) {
            console.error('Error exporting emails:', error);
            this.showNotification('Error exporting emails', 'error');
        }
    }

    async handleLargeExport(emails) {
        // Create progress operation
        const operationId = this.progressManager.startOperation('csv_export', {
            title: 'Exporting CSV',
            total: 100, // Percentage-based progress
            initialMessage: 'Preparing export...'
        });

        try {
            // Generate CSV with progress tracking
            const csvContent = await this.performanceOptimizer.processInChunks(
                emails,
                (chunk, chunkIndex) => {
                    // Process chunk of emails
                    return chunk.map(email => [
                        email.email,
                        email.name || '',
                        email.source || '',
                        email.timestamp || ''
                    ]);
                },
                {
                    chunkSize: 500,
                    delay: 10,
                    onProgress: (progress) => {
                        this.progressManager.updateProgress(operationId, {
                            current: Math.round(progress.percentage * 0.8), // 80% for processing
                            message: `Processing emails: ${progress.processed} of ${progress.total}`
                        });
                    }
                }
            );

            // Flatten results and add headers
            const headers = ['Email', 'Name', 'Source', 'Timestamp'];
            const flattenedRows = csvContent.flat();
            const csvText = [headers, ...flattenedRows].map(row => 
                row.map(field => `"${field}"`).join(',')
            ).join('\n');

            // Update progress for file creation
            this.progressManager.updateProgress(operationId, {
                current: 90,
                message: 'Creating download file...'
            });

            // Create and download file
            const blob = new Blob([csvText], { type: 'text/csv' });
            const url = URL.createObjectURL(blob);
            
            const a = document.createElement('a');
            a.href = url;
            a.download = `scraped-emails-${new Date().toISOString().split('T')[0]}.csv`;
            a.click();
            
            URL.revokeObjectURL(url);

            // Complete operation
            this.progressManager.completeOperation(operationId, {
                message: `Exported ${emails.length} emails successfully`,
                details: 'CSV file downloaded'
            });

        } catch (error) {
            this.progressManager.failOperation(operationId, {
                message: error.message,
                details: 'Export operation failed'
            });
            throw error;
        }
    }

    async handleRegularExport(emails) {
        // Show progress notification
        this.showNotification('Exporting emails to CSV...', 'info');

        // Send export request to background service
        const response = await chrome.runtime.sendMessage({
            action: 'exportCSV',
            options: {
                includeMetadata: true,
                filename: `scraped-emails-${new Date().toISOString().split('T')[0]}.csv`
            }
        });

        if (response.success) {
            const exportResult = response.exportResult;
            
            // Create and download the CSV file
            const blob = exportResult.blob;
            const url = URL.createObjectURL(blob);
            
            const a = document.createElement('a');
            a.href = url;
            a.download = exportResult.metadata.filename;
            a.click();
            
            URL.revokeObjectURL(url);
            
            this.showNotification(`Exported ${exportResult.metadata.recordCount} emails successfully`, 'success');
        } else {
            this.showNotification(`Export failed: ${response.error}`, 'error');
        }
    }

    async handleClearEmails() {
        if (confirm('Are you sure you want to clear all scraped emails? This action cannot be undone.')) {
            try {
                await chrome.storage.local.set({ bulkmail_emails: [] });
                this.updateEmailCount(0);
                this.updateRecipientCount(0);
                this.updateEmailList([]);
                this.showNotification('All emails cleared', 'success');
            } catch (error) {
                console.error('Error clearing emails:', error);
                this.showNotification('Error clearing emails', 'error');
            }
        }
    }

    // Send Tab Methods
    handleImportCsv() {
        document.getElementById('csvFileInput').click();
    }

    async handleCsvFileSelected(event) {
        const file = event.target.files[0];
        if (!file) return;

        try {
            // Show progress notification
            this.showNotification('Importing CSV file...', 'info');

            // Read file content
            const fileContent = await this.readFileAsText(file);

            // Send import request to background service
            const response = await chrome.runtime.sendMessage({
                action: 'importCSV',
                fileData: fileContent,
                fileName: file.name,
                options: {
                    mergeWithExisting: true
                }
            });

            if (response.success) {
                const result = response.result;
                const summary = result.summary;
                
                // Update UI with import results
                this.updateRecipientCount(summary.newRecords + summary.updatedRecords);
                this.updateEmailCount(summary.newRecords + summary.updatedRecords);
                
                // Refresh email list
                const updatedResult = await chrome.storage.local.get(['bulkmail_emails']);
                const updatedEmails = updatedResult.bulkmail_emails || [];
                this.updateEmailList(updatedEmails);
                
                // Show success message with details
                const message = `CSV import completed: ${summary.newRecords} new emails, ${summary.updatedRecords} updated, ${summary.duplicatesSkipped} duplicates skipped`;
                this.showNotification(message, 'success');
            } else {
                this.showNotification(`CSV import failed: ${response.error}`, 'error');
            }
            
        } catch (error) {
            console.error('Error importing CSV:', error);
            this.showNotification('Error importing CSV file', 'error');
        }
        
        // Clear file input
        event.target.value = '';
    }

    async readFileAsText(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target.result);
            reader.onerror = (e) => reject(e);
            reader.readAsText(file);
        });
    }

    handleResumeFileSelected(event) {
        const file = event.target.files[0];
        if (!file) return;

        // Validate file type and size
        const allowedTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
        const maxSize = 10 * 1024 * 1024; // 10MB

        if (!allowedTypes.includes(file.type)) {
            this.showNotification('Please select a PDF, DOC, or DOCX file', 'error');
            event.target.value = '';
            return;
        }

        if (file.size > maxSize) {
            this.showNotification('File size must be less than 10MB', 'error');
            event.target.value = '';
            return;
        }

        this.showNotification('Resume file selected successfully', 'success');
    }

    async handleSendEmails() {
        try {
            // Check system health first
            const systemHealth = await this.checkSystemHealth();
            if (!systemHealth.ready) {
                this.showNotification(systemHealth.message, 'warning');
                return;
            }
            
            // Validate EmailJS configuration
            const emailjsValidation = await this.validateEmailJSConfiguration();
            if (!emailjsValidation.valid) {
                this.showNotification(emailjsValidation.message, 'error');
                return;
            }
            
            // Get recipients from storage
            const emails = await chrome.storage.local.get(['bulkmail_emails']);
            const recipients = emails.bulkmail_emails || [];
            
            if (recipients.length === 0) {
                this.showNotification('No recipients found. Please scrape emails or import a CSV file first.', 'error');
                return;
            }

            // Validate email template
            const templateValidation = this.validateEmailTemplate();
            if (!templateValidation.valid) {
                this.showNotification(templateValidation.message, 'error');
                return;
            }

            const template = templateValidation.template;

            // Validate and process attachment if selected
            let attachment = null;
            const attachmentValidation = await this.validateAttachment();
            if (attachmentValidation.hasAttachment) {
                if (!attachmentValidation.valid) {
                    this.showNotification(attachmentValidation.message, 'error');
                    return;
                }
                attachment = attachmentValidation.attachment;
            }

            // Show confirmation dialog for large recipient lists
            if (recipients.length > 50) {
                const confirmed = confirm(
                    `You are about to send ${recipients.length} emails. This may take several minutes and consume EmailJS quota. Continue?`
                );
                if (!confirmed) {
                    return;
                }
            }

            // Use performance optimizer for large lists
            if (recipients.length > 100 && this.performanceOptimizer) {
                await this.handleBulkSendingWithOptimization(recipients, template, attachment);
            } else {
                // Use regular bulk sending for smaller lists
                await this.handleRegularBulkSending(recipients, template, attachment);
            }
            
        } catch (error) {
            console.error('Error sending bulk emails:', error);
            
            // Provide user-friendly error message
            let userMessage = 'Error sending bulk emails. ';
            if (error.message.includes('EmailJS')) {
                userMessage += 'Please check your EmailJS configuration.';
            } else if (error.message.includes('network')) {
                userMessage += 'Please check your internet connection.';
            } else {
                userMessage += 'Please try again.';
            }
            
            this.showNotification(userMessage, 'error');
        }
    }

    async handleBulkSendingWithOptimization(recipients, template, attachment) {
        // Create progress operation
        const operationId = this.progressManager.startOperation('bulk_sending', {
            title: 'Sending Bulk Emails',
            total: recipients.length,
            initialMessage: 'Preparing to send emails...'
        });

        try {
            // Use performance optimizer for chunked processing
            const result = await this.performanceOptimizer.optimizeBulkOperation(
                recipients,
                async (recipient) => {
                    // Send individual email
                    return await this.sendSingleEmail(recipient, template, attachment);
                },
                {
                    chunkSize: 10, // Process 10 emails at a time
                    delay: 1000,   // 1 second delay between chunks
                    maxConcurrent: 2, // Max 2 concurrent operations
                    onProgress: (progress) => {
                        this.progressManager.updateProgress(operationId, {
                            current: progress.processed,
                            message: `Sending email ${progress.processed} of ${progress.total}`,
                            itemsProcessed: progress.processed,
                            itemsSucceeded: progress.processed - progress.errors,
                            itemsFailed: progress.errors
                        });
                    },
                    onError: (error, recipient) => {
                        console.error(`Failed to send email to ${recipient.email}:`, error);
                    }
                }
            );

            // Complete operation
            this.progressManager.completeOperation(operationId, {
                message: `Bulk email campaign completed`,
                details: `${result.successCount} emails sent successfully, ${result.errorCount} failed`,
                statistics: {
                    itemsProcessed: result.processed,
                    itemsSucceeded: result.successCount,
                    itemsFailed: result.errorCount,
                    successRate: result.successRate
                }
            });

            // Show success particles
            if (this.uiEnhancementManager && result.successCount > 0) {
                const sendBtn = document.getElementById('sendBtn');
                this.uiEnhancementManager.createSuccessParticles(sendBtn);
            }

        } catch (error) {
            this.progressManager.failOperation(operationId, {
                message: error.message,
                details: 'Bulk sending operation failed'
            });
            throw error;
        }
    }

    async handleRegularBulkSending(recipients, template, attachment) {
        // Send bulk email request to background service
        const response = await chrome.runtime.sendMessage({
            action: 'sendBulkEmails',
            recipients: recipients,
            template: template,
            options: {
                attachment: attachment,
                campaignName: `Campaign ${new Date().toLocaleDateString()}`,
                fromName: 'BulkMail Pro User',
                validateRecipients: true,
                enableProgressTracking: true
            }
        });

        if (response.success) {
            const message = `Bulk email sending started for ${recipients.length} recipients`;
            this.showNotification(message, 'success');
            
            // Switch to progress view
            this.showBulkSendingProgress(response.operationId);
            
            // Update status indicator
            this.updateStatusIndicator('processing', 'Sending Emails');
        } else {
            this.showNotification(`Error starting bulk send: ${response.error}`, 'error');
        }
    }

    async sendSingleEmail(recipient, template, attachment) {
        // This would integrate with EmailJS service
        // For now, simulate the operation
        await new Promise(resolve => setTimeout(resolve, 100 + Math.random() * 200));
        
        // Simulate occasional failures
        if (Math.random() < 0.05) { // 5% failure rate
            throw new Error('Simulated email sending failure');
        }
        
        return { success: true, recipient: recipient.email };
    }

    async validateEmailJSConfiguration() {
        try {
            const response = await chrome.runtime.sendMessage({ 
                action: 'validateEmailJS',
                credentials: {
                    serviceId: document.getElementById('serviceId').value,
                    publicKey: document.getElementById('publicKey').value,
                    templateId: document.getElementById('templateId').value
                }
            });
            
            if (response.success) {
                return { valid: true, message: 'EmailJS configuration valid' };
            } else {
                return { 
                    valid: false, 
                    message: response.error || 'EmailJS configuration is invalid. Please check your credentials in the Setup tab.' 
                };
            }
        } catch (error) {
            return { 
                valid: false, 
                message: 'Unable to validate EmailJS configuration. Please check the Setup tab.' 
            };
        }
    }

    validateEmailTemplate() {
        const subject = document.getElementById('emailSubject').value.trim();
        const body = document.getElementById('emailBody').value.trim();
        
        if (!subject) {
            return { valid: false, message: 'Email subject is required.' };
        }
        
        if (!body) {
            return { valid: false, message: 'Email message is required.' };
        }
        
        if (subject.length > 200) {
            return { valid: false, message: 'Email subject is too long (max 200 characters).' };
        }
        
        if (body.length > 10000) {
            return { valid: false, message: 'Email message is too long (max 10,000 characters).' };
        }
        
        // Check for common template variable issues
        const templateVariables = [...subject.matchAll(/\{\{([^}]+)\}\}/g), ...body.matchAll(/\{\{([^}]+)\}\}/g)];
        const invalidVariables = templateVariables.filter(match => {
            const variable = match[1].trim();
            return !variable || variable.includes(' ') || variable.includes('\n');
        });
        
        if (invalidVariables.length > 0) {
            return { 
                valid: false, 
                message: 'Invalid template variables detected. Variables should be like {{name}} or {{email}}.' 
            };
        }
        
        return {
            valid: true,
            template: {
                subject: subject,
                body: body,
                fromName: 'BulkMail Pro User'
            }
        };
    }

    async validateAttachment() {
        const resumeFile = document.getElementById('resumeFile').files[0];
        
        if (!resumeFile) {
            return { hasAttachment: false, valid: true };
        }
        
        // Validate file type
        const allowedTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
        if (!allowedTypes.includes(resumeFile.type)) {
            return { 
                hasAttachment: true, 
                valid: false, 
                message: 'Please select a PDF, DOC, or DOCX file for the resume attachment.' 
            };
        }
        
        // Validate file size (10MB limit)
        const maxSize = 10 * 1024 * 1024;
        if (resumeFile.size > maxSize) {
            return { 
                hasAttachment: true, 
                valid: false, 
                message: 'Resume file size must be less than 10MB.' 
            };
        }
        
        try {
            // Validate attachment via background service
            const attachmentValidation = await chrome.runtime.sendMessage({
                action: 'validateAttachment',
                attachment: {
                    name: resumeFile.name,
                    type: resumeFile.type,
                    size: resumeFile.size
                }
            });
            
            if (!attachmentValidation.success || !attachmentValidation.validation.isValid) {
                return { 
                    hasAttachment: true, 
                    valid: false, 
                    message: 'Invalid attachment. Please check file type and size.' 
                };
            }
            
            // Convert file to base64 for transmission
            const attachment = {
                name: resumeFile.name,
                type: resumeFile.type,
                size: resumeFile.size,
                data: await this.fileToBase64(resumeFile)
            };
            
            return { hasAttachment: true, valid: true, attachment: attachment };
        } catch (error) {
            console.error('Error validating attachment:', error);
            return { 
                hasAttachment: true, 
                valid: false, 
                message: 'Error processing attachment. Please try again.' 
            };
        }
    }

    async fileToBase64(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = () => resolve(reader.result);
            reader.onerror = error => reject(error);
        });
    }

    showBulkSendingProgress(operationId) {
        // Show progress container
        const progressContainer = document.getElementById('progressContainer');
        if (progressContainer) {
            progressContainer.style.display = 'block';
            
            // Store operation ID for progress tracking
            this.activeOperations.set('bulkSending', operationId);
            
            // Start polling for progress updates
            this.pollOperationStatus(operationId);
        }
    }

    async pollOperationStatus(operationId) {
        try {
            const response = await chrome.runtime.sendMessage({
                action: 'getOperationStatus',
                operationId: operationId
            });

            if (response.success && response.status) {
                this.updateBulkSendingProgress({
                    operationId: operationId,
                    ...response.status
                });

                // Continue polling if operation is still active
                if (['initializing', 'in_progress', 'paused'].includes(response.status.state)) {
                    setTimeout(() => this.pollOperationStatus(operationId), 2000);
                }
            }
        } catch (error) {
            console.error('Error polling operation status:', error);
        }
    }

    // Setup Tab Methods
    async handleSaveConfig() {
        const config = {
            serviceId: document.getElementById('serviceId').value,
            templateId: document.getElementById('templateId').value,
            publicKey: document.getElementById('publicKey').value,
            privateKey: document.getElementById('privateKey').value
        };

        if (!config.serviceId || !config.templateId || !config.publicKey) {
            this.showNotification('Please fill in all required fields', 'error');
            return;
        }

        try {
            // Load existing settings and update EmailJS config
            const result = await chrome.storage.local.get(['bulkmail_settings']);
            const settings = result.bulkmail_settings || {};
            settings.emailjs = config;
            
            await chrome.storage.local.set({ bulkmail_settings: settings });
            this.showNotification('Configuration saved successfully', 'success');
        } catch (error) {
            console.error('Error saving configuration:', error);
            this.showNotification('Error saving configuration', 'error');
        }
    }

    async handleBackup() {
        try {
            // Use the enhanced StorageManager backup functionality
            const storageManager = new StorageManager();
            const backupData = await storageManager.exportBackup();
            
            // Create downloadable file with enhanced metadata
            const blob = new Blob([JSON.stringify(backupData, null, 2)], { 
                type: 'application/json' 
            });
            const url = URL.createObjectURL(blob);
            
            const a = document.createElement('a');
            a.href = url;
            const timestamp = new Date().toISOString().split('T')[0];
            a.download = `bulkmail-pro-backup-${timestamp}.json`;
            a.click();
            
            URL.revokeObjectURL(url);
            
            // Show success message with backup details
            const metadata = backupData.metadata || {};
            const details = [
                `${metadata.emailCount || 0} emails`,
                `${metadata.templateCount || 0} templates`,
                metadata.hasSettings ? 'settings included' : 'no settings'
            ].join(', ');
            
            this.showNotification(`Backup created successfully (${details})`, 'success');
        } catch (error) {
            console.error('Error creating backup:', error);
            this.showNotification(`Error creating backup: ${error.message}`, 'error');
        }
    }

    handleRestore() {
        document.getElementById('restoreFileInput').click();
    }

    async handleRestoreFileSelected(event) {
        const file = event.target.files[0];
        if (!file) return;

        try {
            const text = await file.text();
            const importData = JSON.parse(text);
            
            // Validate the backup file format
            if (!importData.local && !importData.data) {
                this.showNotification('Invalid backup file format', 'error');
                return;
            }

            // Convert old format to new format if needed
            let backupData = importData;
            if (importData.data && !importData.local) {
                // Old format - convert to new format
                backupData = {
                    timestamp: importData.timestamp || new Date().toISOString(),
                    version: '1.0.0',
                    local: importData.data,
                    sync: {},
                    reason: 'imported'
                };
            }

            // Confirm restore operation
            const confirmMessage = `This will replace all current data with the backup from ${
                new Date(backupData.timestamp).toLocaleDateString()
            }. Are you sure?`;
            
            if (confirm(confirmMessage)) {
                const storageManager = new StorageManager();
                await storageManager.importBackup(backupData);
                
                // Reload the UI with restored data
                this.loadInitialData();
                
                // Show success message with restore details
                const metadata = backupData.metadata || {};
                const details = [
                    `${metadata.emailCount || 'unknown'} emails`,
                    `${metadata.templateCount || 'unknown'} templates`,
                    metadata.hasSettings ? 'settings' : 'no settings'
                ].join(', ');
                
                this.showNotification(`Data restored successfully (${details})`, 'success');
            }
        } catch (error) {
            console.error('Error restoring data:', error);
            this.showNotification(`Error restoring data: ${error.message}`, 'error');
        }
        
        // Clear the file input
        event.target.value = '';
    }

    async handleValidateData() {
        try {
            const storageManager = new StorageManager();
            const validation = await storageManager.validateDataIntegrity();
            
            if (validation.valid) {
                const summary = validation.summary;
                const message = `Data validation passed! Found ${summary.emailCount || 0} emails, ${summary.templateCount || 0} templates.`;
                this.showNotification(message, 'success');
            } else {
                const errorCount = validation.errors.length;
                const warningCount = validation.warnings.length;
                const message = `Data validation found ${errorCount} error(s) and ${warningCount} warning(s). Check console for details.`;
                
                console.log('Validation errors:', validation.errors);
                console.log('Validation warnings:', validation.warnings);
                
                this.showNotification(message, 'error');
            }
        } catch (error) {
            console.error('Error validating data:', error);
            this.showNotification(`Error validating data: ${error.message}`, 'error');
        }
    }

    async handleSelectiveClear() {
        try {
            const storageManager = new StorageManager();
            const stats = await storageManager.getDataStatistics();
            
            // Populate the selective clear modal with current data statistics
            this.populateSelectiveClearModal(stats);
            
            // Show the modal
            document.getElementById('selectiveClearModal').style.display = 'flex';
            
        } catch (error) {
            console.error('Error loading data statistics:', error);
            this.showNotification('Error loading data statistics', 'error');
        }
    }

    populateSelectiveClearModal(stats) {
        const modalBody = document.querySelector('#selectiveClearModal .modal-body');
        
        modalBody.innerHTML = `
            <div class="clear-options">
                <div class="clear-option">
                    <label class="clear-option-label">
                        <input type="checkbox" id="clearEmails" class="clear-checkbox">
                        <span class="clear-option-title">Scraped Emails</span>
                        <span class="clear-option-stats">${stats.emails.count} emails (${this.formatFileSize(stats.emails.size)})</span>
                    </label>
                    <div class="clear-option-description">
                        Remove all scraped email addresses and associated metadata
                    </div>
                </div>
                
                <div class="clear-option">
                    <label class="clear-option-label">
                        <input type="checkbox" id="clearTemplates" class="clear-checkbox">
                        <span class="clear-option-title">Email Templates</span>
                        <span class="clear-option-stats">${stats.templates.count} templates (${this.formatFileSize(stats.templates.size)})</span>
                    </label>
                    <div class="clear-option-description">
                        Remove all saved email templates and personalization settings
                    </div>
                </div>
                
                <div class="clear-option">
                    <label class="clear-option-label">
                        <input type="checkbox" id="clearSettings" class="clear-checkbox">
                        <span class="clear-option-title">Extension Settings</span>
                        <span class="clear-option-stats">${stats.settings.hasEmailJS ? 'Configured' : 'Not configured'} (${this.formatFileSize(stats.settings.size)})</span>
                    </label>
                    <div class="clear-option-description">
                        Reset EmailJS configuration and extension preferences to defaults
                    </div>
                </div>
                
                <div class="clear-option backup-option">
                    <label class="clear-option-label">
                        <input type="checkbox" id="createBackupBeforeClear" class="clear-checkbox" checked>
                        <span class="clear-option-title">Create Backup Before Clearing</span>
                        <span class="clear-option-stats">${stats.backups} existing backups</span>
                    </label>
                    <div class="clear-option-description">
                        Automatically create a backup before clearing selected data (recommended)
                    </div>
                </div>
            </div>
            
            <div class="modal-actions">
                <button class="btn btn-secondary" id="clearCancelBtn">Cancel</button>
                <button class="btn btn-danger" id="clearConfirmBtn" disabled>Clear Selected Data</button>
            </div>
        `;
        
        // Add event listeners for checkboxes
        const checkboxes = modalBody.querySelectorAll('.clear-checkbox:not(#createBackupBeforeClear)');
        const confirmBtn = modalBody.querySelector('#clearConfirmBtn');
        
        checkboxes.forEach(checkbox => {
            checkbox.addEventListener('change', () => {
                const anyChecked = Array.from(checkboxes).some(cb => cb.checked);
                confirmBtn.disabled = !anyChecked;
            });
        });
    }

    async handleSelectiveClearConfirm() {
        try {
            const modal = document.getElementById('selectiveClearModal');
            const createBackup = document.getElementById('createBackupBeforeClear').checked;
            
            // Get selected data types
            const selectedTypes = [];
            if (document.getElementById('clearEmails').checked) selectedTypes.push('emails');
            if (document.getElementById('clearTemplates').checked) selectedTypes.push('templates');
            if (document.getElementById('clearSettings').checked) selectedTypes.push('settings');
            
            if (selectedTypes.length === 0) {
                this.showNotification('No data types selected', 'info');
                return;
            }
            
            // Hide modal
            this.hideSelectiveClearModal();
            
            // Show progress
            this.showNotification('Clearing selected data...', 'info');
            
            const storageManager = new StorageManager();
            
            // Clear selected data
            await storageManager.clearData(selectedTypes, createBackup);
            
            // Reload UI to reflect changes
            await this.loadInitialData();
            
            const backupMsg = createBackup ? ' (backup created)' : '';
            const typesMsg = selectedTypes.join(', ');
            this.showNotification(`Cleared ${typesMsg} successfully${backupMsg}`, 'success');
            
        } catch (error) {
            console.error('Error clearing selected data:', error);
            this.showNotification(`Error clearing data: ${error.message}`, 'error');
        }
    }



    async handleShowBackups() {
        try {
            const storageManager = new StorageManager();
            const backups = await storageManager.getAvailableBackups();
            
            const backupHistory = document.getElementById('backupHistory');
            const backupList = document.getElementById('backupList');
            const showBackupsBtn = document.getElementById('showBackupsBtn');
            
            if (backups.length === 0) {
                this.showNotification('No backups found', 'info');
                return;
            }

            // Toggle visibility
            if (backupHistory.style.display === 'none') {
                // Show backups
                backupList.innerHTML = backups.map(backup => {
                    const date = new Date(backup.timestamp).toLocaleString();
                    const size = Math.round(backup.size / 1024);
                    return `
                        <div class="backup-item">
                            <div class="backup-info">
                                <strong>${date}</strong>
                                <span class="backup-details">${backup.reason} - ${size}KB</span>
                            </div>
                            <button class="btn btn-link btn-sm" onclick="popupManager.restoreSpecificBackup('${backup.key}')">
                                Restore
                            </button>
                        </div>
                    `;
                }).join('');
                
                backupHistory.style.display = 'block';
                showBackupsBtn.textContent = 'Hide Backups';
            } else {
                // Hide backups
                backupHistory.style.display = 'none';
                showBackupsBtn.textContent = 'Show Recent Backups';
            }
        } catch (error) {
            console.error('Error showing backups:', error);
            this.showNotification(`Error loading backups: ${error.message}`, 'error');
        }
    }

    async restoreSpecificBackup(backupKey) {
        try {
            const storageManager = new StorageManager();
            const backupData = await storageManager.loadBackup(backupKey);
            
            const date = new Date(backupData.timestamp).toLocaleString();
            const confirmMessage = `Restore backup from ${date}? This will replace all current data.`;
            
            if (confirm(confirmMessage)) {
                await storageManager.restoreData(backupData);
                this.loadInitialData();
                this.showNotification('Backup restored successfully', 'success');
                
                // Hide backup list
                document.getElementById('backupHistory').style.display = 'none';
                document.getElementById('showBackupsBtn').textContent = 'Show Recent Backups';
            }
        } catch (error) {
            console.error('Error restoring specific backup:', error);
            this.showNotification(`Error restoring backup: ${error.message}`, 'error');
        }
    }

    async handleSelectiveClear() {
        try {
            // Load current data counts for display
            await this.updateDataCounts();
            
            // Show the selective clear modal
            document.getElementById('selectiveClearModal').style.display = 'flex';
        } catch (error) {
            console.error('Error opening selective clear modal:', error);
            this.showNotification('Error loading data information', 'error');
        }
    }

    async updateDataCounts() {
        try {
            const storageManager = new StorageManager();
            
            // Get current data counts
            const emails = await storageManager.loadEmails();
            const templates = await storageManager.loadTemplates();
            const settings = await storageManager.loadSettings();
            
            // Get storage usage for additional data types
            const usage = await storageManager.getStorageUsage();
            
            // Update count displays
            document.getElementById('emailsCount').textContent = `${emails.length} emails`;
            document.getElementById('templatesCount').textContent = `${templates.length} templates`;
            
            // Estimate other data types (these would be implemented in future tasks)
            document.getElementById('attachmentsCount').textContent = '0 files';
            document.getElementById('campaignsCount').textContent = '0 campaigns';
            
        } catch (error) {
            console.error('Error updating data counts:', error);
            // Set default values on error
            document.getElementById('emailsCount').textContent = 'Unknown';
            document.getElementById('templatesCount').textContent = 'Unknown';
            document.getElementById('attachmentsCount').textContent = 'Unknown';
            document.getElementById('campaignsCount').textContent = 'Unknown';
        }
    }

    hideSelectiveClearModal() {
        document.getElementById('selectiveClearModal').style.display = 'none';
        
        // Reset form
        document.getElementById('clearEmails').checked = true;
        document.getElementById('clearTemplates').checked = false;
        document.getElementById('clearSettings').checked = false;
        document.getElementById('clearAttachments').checked = false;
        document.getElementById('clearCampaigns').checked = false;
        document.getElementById('createBackupBeforeClear').checked = true;
    }

    async handleSelectiveClearConfirm() {
        try {
            const selectedTypes = [];
            
            // Check which data types are selected
            if (document.getElementById('clearEmails').checked) selectedTypes.push('emails');
            if (document.getElementById('clearTemplates').checked) selectedTypes.push('templates');
            if (document.getElementById('clearSettings').checked) selectedTypes.push('settings');
            if (document.getElementById('clearAttachments').checked) selectedTypes.push('attachments');
            if (document.getElementById('clearCampaigns').checked) selectedTypes.push('campaigns');
            
            if (selectedTypes.length === 0) {
                this.showNotification('Please select at least one data type to clear', 'error');
                return;
            }
            
            const createBackup = document.getElementById('createBackupBeforeClear').checked;
            
            // Hide modal first
            this.hideSelectiveClearModal();
            
            // Show progress
            this.showNotification('Clearing selected data...', 'info');
            
            const storageManager = new StorageManager();
            
            // Clear each selected data type
            for (const dataType of selectedTypes) {
                await storageManager.clearData(dataType, createBackup && selectedTypes.indexOf(dataType) === 0);
            }
            
            // Reload UI to reflect changes
            await this.loadInitialData();
            
            // Show success message
            const clearedItems = selectedTypes.join(', ');
            const backupMsg = createBackup ? ' (backup created)' : '';
            this.showNotification(`Successfully cleared: ${clearedItems}${backupMsg}`, 'success');
            
        } catch (error) {
            console.error('Error clearing selected data:', error);
            this.showNotification(`Error clearing data: ${error.message}`, 'error');
        }
    }

    handleReset() {
        // Show the enhanced reset modal instead of simple confirm
        document.getElementById('resetModal').style.display = 'flex';
    }

    hideResetModal() {
        document.getElementById('resetModal').style.display = 'none';
        
        // Reset form
        document.getElementById('createBackupBeforeReset').checked = true;
        document.getElementById('resetConfirmText').value = '';
        document.getElementById('resetConfirmBtn').disabled = true;
    }

    handleResetTextChange(event) {
        const confirmBtn = document.getElementById('resetConfirmBtn');
        const isValid = event.target.value.toUpperCase() === 'RESET';
        confirmBtn.disabled = !isValid;
    }

    async handleResetConfirm() {
        try {
            const createBackup = document.getElementById('createBackupBeforeReset').checked;
            const preserveBackups = document.getElementById('preserveBackups').checked;
            
            // Hide modal first
            this.hideResetModal();
            
            // Show progress
            this.showNotification('Resetting extension...', 'info');
            
            const storageManager = new StorageManager();
            
            // Use the enhanced reset method
            await storageManager.resetToDefaults({
                createBackup: createBackup,
                preserveBackups: preserveBackups,
                resetSettings: true,
                clearEmails: true,
                clearTemplates: true
            });
            
            // Reload UI
            await this.loadInitialData();
            this.clearForm();
            
            const backupMsg = createBackup ? ' (backup created)' : '';
            this.showNotification(`Extension reset successfully${backupMsg}`, 'success');
            
        } catch (error) {
            console.error('Error resetting extension:', error);
            this.showNotification(`Error resetting extension: ${error.message}`, 'error');
        }
    }

    // Data migration functionality
    async checkForDataMigration() {
        try {
            const storageManager = new StorageManager();
            const needsMigration = await storageManager.needsMigration();
            
            if (needsMigration) {
                await this.performDataMigration();
            }
        } catch (error) {
            console.error('Error checking for data migration:', error);
            // Don't show error to user for migration check failures
        }
    }

    async performDataMigration() {
        try {
            const storageManager = new StorageManager();
            
            // Show migration status
            this.showMigrationStatus('Updating extension data...', 'info');
            
            // Create backup before migration
            await storageManager.backupData('pre-migration', true);
            
            // Get current version from manifest
            const manifest = chrome.runtime.getManifest();
            const currentVersion = manifest.version;
            
            // Perform migration
            await storageManager.migrateData('auto-detect', currentVersion);
            
            // Show success
            this.showMigrationStatus('Data migration completed successfully', 'success');
            
            // Hide migration status after delay
            setTimeout(() => {
                this.hideMigrationStatus();
            }, 3000);
            
        } catch (error) {
            console.error('Error performing data migration:', error);
            this.showMigrationStatus(`Migration failed: ${error.message}`, 'warning');
        }
    }

    showMigrationStatus(message, type) {
        const statusEl = document.querySelector('.migration-status') || this.createMigrationStatusElement();
        statusEl.className = `migration-status ${type}`;
        statusEl.textContent = message;
        statusEl.style.display = 'block';
    }

    hideMigrationStatus() {
        const statusEl = document.querySelector('.migration-status');
        if (statusEl) {
            statusEl.style.display = 'none';
        }
    }

    createMigrationStatusElement() {
        const statusEl = document.createElement('div');
        statusEl.className = 'migration-status';
        
        // Insert after header
        const header = document.querySelector('.header');
        header.insertAdjacentElement('afterend', statusEl);
        
        return statusEl;
    }



    // Helper Methods
    updateEmailCount(count) {
        const el = document.getElementById('emailCount');
        if (el) el.textContent = count;
        
        const exportBtn = document.getElementById('exportBtn');
        if (exportBtn) exportBtn.disabled = count === 0;
        
        const clearBtn = document.getElementById('clearBtn');
        if (clearBtn) clearBtn.disabled = count === 0;
    }

    updateRecipientCount(count) {
        const el = document.getElementById('recipientCount');
        if (el) el.textContent = count;
        
        const sendBtn = document.getElementById('sendBtn');
        if (sendBtn) sendBtn.disabled = count === 0;
    }

    updateEmailList(emails) {
        const emailListContainer = document.getElementById('emailList');
        
        if (emails.length === 0) {
            emailListContainer.innerHTML = '<div class="empty-state"><p>No emails scraped yet. Click "Scrape Current Page" to get started.</p></div>';
            
            // Clean up any existing virtual scroll
            const existingController = this.virtualScrollControllers.get('emailList');
            if (existingController) {
                existingController.destroy();
                this.virtualScrollControllers.delete('emailList');
            }
            return;
        }

        // Use virtual scrolling for large lists (>50 items)
        if (emails.length > 50 && this.performanceOptimizer) {
            this.setupVirtualScrollEmailList(emailListContainer, emails);
        } else {
            // Use regular rendering for smaller lists
            this.renderEmailListRegular(emailListContainer, emails);
        }
    }

    setupVirtualScrollEmailList(container, emails) {
        // Clean up existing controller
        const existingController = this.virtualScrollControllers.get('emailList');
        if (existingController) {
            existingController.destroy();
        }

        // Clear container
        container.innerHTML = '';

        // Create virtual scroll controller
        const virtualScrollController = this.performanceOptimizer.optimizeEmailList(container, emails);
        this.virtualScrollControllers.set('emailList', virtualScrollController);

        // Add event listener for email removal
        container.addEventListener('emailRemoved', (e) => {
            const { index } = e.detail;
            emails.splice(index, 1);
            this.updateEmailCount(emails.length);
            this.updateRecipientCount(emails.length);
            
            // Update storage
            chrome.storage.local.set({ bulkmail_emails: emails });
        });
    }

    renderEmailListRegular(container, emails) {
        // Clean up any existing virtual scroll
        const existingController = this.virtualScrollControllers.get('emailList');
        if (existingController) {
            existingController.destroy();
            this.virtualScrollControllers.delete('emailList');
        }

        // Show only last 10 emails for performance
        const displayEmails = emails.slice(-10);
        
        container.innerHTML = displayEmails.map((email, index) => `
            <div class="email-item" tabindex="0" role="listitem">
                <div class="email-content">
                    <div class="email-address">${this.escapeHtml(email.email)}</div>
                    <div class="email-source">${this.escapeHtml(email.source || 'Unknown')}</div>
                    <div class="email-timestamp">${this.formatTimestamp(email.timestamp)}</div>
                </div>
                <div class="email-actions">
                    <button class="btn-icon" data-action="remove" data-index="${emails.length - displayEmails.length + index}" 
                            title="Remove email" aria-label="Remove ${email.email}">×</button>
                </div>
            </div>
        `).join('');

        // Add event delegation for remove buttons
        container.addEventListener('click', (e) => {
            if (e.target.dataset.action === 'remove') {
                const index = parseInt(e.target.dataset.index);
                emails.splice(index, 1);
                this.updateEmailCount(emails.length);
                this.updateRecipientCount(emails.length);
                this.updateEmailList(emails);
                
                // Update storage
                chrome.storage.local.set({ bulkmail_emails: emails });
                
                // Announce to screen reader
                if (this.accessibilityManager) {
                    this.accessibilityManager.announceToScreenReader('Email removed');
                }
            }
        });
    }

    loadConfiguration(config) {
        document.getElementById('serviceId').value = config.serviceId || '';
        document.getElementById('templateId').value = config.templateId || '';
        document.getElementById('publicKey').value = config.publicKey || '';
        document.getElementById('privateKey').value = config.privateKey || '';
    }

    clearForm() {
        document.getElementById('serviceId').value = '';
        document.getElementById('templateId').value = '';
        document.getElementById('publicKey').value = '';
        document.getElementById('privateKey').value = '';
        document.getElementById('emailSubject').value = '';
        document.getElementById('emailBody').value = '';
        document.getElementById('resumeFile').value = '';
    }

    generateCsv(emails) {
        const headers = ['Email', 'Name', 'Source', 'Timestamp'];
        const rows = emails.map(email => [
            email.email,
            email.name || '',
            email.source || '',
            email.timestamp || ''
        ]);

        return [headers, ...rows].map(row => 
            row.map(field => `"${field}"`).join(',')
        ).join('\n');
    }

    parseCsv(text) {
        const lines = text.split('\n').filter(line => line.trim());
        if (lines.length < 2) return [];

        const headers = lines[0].split(',').map(h => h.replace(/"/g, '').trim().toLowerCase());
        const emailIndex = headers.findIndex(h => h.includes('email'));
        
        if (emailIndex === -1) return [];

        const emails = [];
        for (let i = 1; i < lines.length; i++) {
            const values = lines[i].split(',').map(v => v.replace(/"/g, '').trim());
            const email = values[emailIndex];
            
            if (email && this.isValidEmail(email)) {
                emails.push({
                    email: email,
                    name: values[headers.findIndex(h => h.includes('name'))] || '',
                });
            }
        }

        return emails;
    }

    isValidEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }

    generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    }

    async updateStorageUsage() {
        try {
            const data = await chrome.storage.local.get(null);
            const size = JSON.stringify(data).length;
            const sizeKB = Math.round(size / 1024);
            const el = document.getElementById('storageUsed');
            if (el) el.textContent = `${sizeKB} KB`;
        } catch (error) {
            console.error('Error calculating storage usage:', error);
        }
    }

    refreshScrapeTab() {
        this.loadInitialData();
    }

    refreshSendTab() {
        this.loadInitialData();
    }

    refreshSetupTab() {
        this.updateStorageUsage();
    }

    showNotification(message, type = 'info') {
        // Remove existing notifications
        const existing = document.querySelector('.notification');
        if (existing) {
            existing.remove();
        }

        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.textContent = message;
        
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.remove();
        }, 3000);
    }

    // Setup listener for background service messages
    setupBackgroundMessageListener() {
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            if (message.action === 'scrapingComplete') {
                this.handleScrapingComplete(message);
            } else if (message.action === 'storageChanged') {
                this.handleStorageChanged(message);
            }
        });
    }

    // Handle scraping completion notification from background
    handleScrapingComplete(message) {
        this.showNotification(message.message, message.count > 0 ? 'success' : 'info');
        // Refresh data
        this.loadInitialData();
    }

    // Handle storage changes
    handleStorageChanged(message) {
        // Refresh relevant data when storage changes
        if (message.changes.bulkmail_emails) {
            this.loadInitialData();
        }
    }

    // Display detailed email statistics
    displayEmailStats(stats) {
        // Update the scrape stats display with more detailed information
        const scrapeStats = document.querySelector('.scrape-stats');
        if (scrapeStats) {
            scrapeStats.innerHTML = `
                <div class="stats-grid">
                    <span class="stat">
                        <strong>${stats.total}</strong> total emails
                    </span>
                    <span class="stat">
                        <strong>${stats.pending}</strong> pending
                    </span>
                    ${stats.sent > 0 ? `<span class="stat"><strong>${stats.sent}</strong> sent</span>` : ''}
                    ${stats.failed > 0 ? `<span class="stat"><strong>${stats.failed}</strong> failed</span>` : ''}
                </div>
            `;
        }
    }

    // Progress handling methods
    
    updateScrapeProgress(progressData) {
        try {
            // Update scrape-specific progress display
            this.updateScrapeProgressDisplay(progressData);
            
            // Also update global progress for consistency
            this.updateGlobalProgress(progressData);
            
        } catch (error) {
            console.error('Error updating scrape progress:', error);
        }
    }
    
    handleProgressUpdate(progressData) {
        try {
            const { operationId, type, title, state, progress, status } = progressData;
            
            // Update global progress indicator
            this.updateGlobalProgress(progressData);
            
            // Update specific operation progress based on type
            switch (type) {
                case 'email_scraping':
                    this.updateScrapeProgressDisplay(progressData);
                    break;
                case 'bulk_sending':
                    this.updateBulkSendingProgress(progressData);
                    break;
                case 'csv_import':
                case 'csv_export':
                    this.updateFileOperationProgress(progressData);
                    break;
            }
            
            // Update status indicator
            if (state === 'in_progress') {
                this.updateStatusIndicator('processing', status.message || 'Processing...');
            }
        } catch (error) {
            console.error('Error handling progress update:', error);
        }
    }
    
    handleSuccessEvent(successData) {
        try {
            console.log('Success event:', successData);
            
            // Show success feedback
            this.showSuccessFeedback(successData);
            
            // Update status indicator
            this.updateStatusIndicator('success', 'Ready');
            
            // Hide any active progress indicators
            this.hideGlobalProgress();
            this.hideAllProgressIndicators();
            
        } catch (error) {
            console.error('Error handling success event:', error);
        }
    }
    
    handleFailureEvent(failureData) {
        try {
            console.log('Failure event:', failureData);
            
            // Update status indicator
            this.updateStatusIndicator('error', 'Error');
            
            // Hide progress indicators
            this.hideGlobalProgress();
            this.hideAllProgressIndicators();
            
            // Show error notification
            this.showNotification(failureData.error?.message || 'Operation failed', 'error');
            
        } catch (error) {
            console.error('Error handling failure event:', error);
        }
    }
    
    handleBackgroundMessage(message, sender, sendResponse) {
        try {
            switch (message.action) {
                case 'progressUpdate':
                    this.handleProgressUpdate(message.data);
                    break;
                case 'operationComplete':
                    this.handleSuccessEvent(message.data);
                    break;
                case 'operationFailed':
                    this.handleFailureEvent(message.data);
                    break;
                case 'bulkSendingProgress':
                    this.updateBulkSendingProgress(message);
                    break;
            }
        } catch (error) {
            console.error('Error handling background message:', error);
        }
    }
    
    // Progress display methods
    
    updateGlobalProgress(progressData) {
        try {
            const globalProgress = document.getElementById('globalProgress');
            const title = document.getElementById('globalProgressTitle');
            const fill = document.getElementById('globalProgressFill');
            const text = document.getElementById('globalProgressText');
            const rate = document.getElementById('globalProgressRate');
            
            if (!globalProgress) return;
            
            // Show global progress
            globalProgress.style.display = 'block';
            
            // Update content
            if (title) title.textContent = progressData.title || 'Processing...';
            if (fill) fill.style.width = `${progressData.progress.percentage || 0}%`;
            if (text) text.textContent = progressData.status.message || '';
            
            // Update rate if available
            if (rate && progressData.progress.rate) {
                rate.textContent = `${progressData.progress.rate.toFixed(1)}/s`;
            } else if (rate) {
                rate.textContent = '';
            }
            
        } catch (error) {
            console.error('Error updating global progress:', error);
        }
    }
    
    updateScrapeProgressDisplay(progressData) {
        try {
            const scrapeProgress = document.getElementById('scrapeProgress');
            const scrapeProgressTitle = document.getElementById('scrapeProgressTitle');
            const scrapeProgressFill = document.getElementById('scrapeProgressFill');
            const scrapeProgressText = document.getElementById('scrapeProgressText');
            
            if (!scrapeProgress) return;
            
            // Show scrape progress
            scrapeProgress.style.display = 'block';
            
            // Update content
            if (scrapeProgressTitle) {
                scrapeProgressTitle.textContent = progressData.title || 'Scraping emails...';
            }
            
            if (scrapeProgressFill) {
                scrapeProgressFill.style.width = `${progressData.progress.percentage || 0}%`;
            }
            
            if (scrapeProgressText) {
                scrapeProgressText.textContent = progressData.status.message || 'Processing...';
            }
            
        } catch (error) {
            console.error('Error updating scrape progress display:', error);
        }
    }
    
    updateBulkSendingProgress(progressData) {
        try {
            const progressContainer = document.getElementById('progressContainer');
            const progressTitle = document.getElementById('progressTitle');
            const progressPercentage = document.getElementById('progressPercentage');
            const progressFill = document.getElementById('progressFill');
            const progressText = document.getElementById('progressText');
            const progressRate = document.getElementById('progressRate');
            const progressEta = document.getElementById('progressEta');
            const progressStatus = document.getElementById('progressStatus');
            const progressActions = document.getElementById('progressActions');
            
            if (!progressContainer) return;
            
            // Show progress container
            progressContainer.style.display = 'block';
            
            // Update progress data
            const progress = progressData.progress || {};
            const status = progressData.status || {};
            
            if (progressTitle) progressTitle.textContent = progressData.title || 'Sending Emails';
            if (progressPercentage) progressPercentage.textContent = `${progress.percentage || 0}%`;
            if (progressFill) {
                progressFill.style.width = `${progress.percentage || 0}%`;
                
                // Update progress bar color based on state
                progressFill.className = 'progress-fill';
                if (progressData.state === 'paused') {
                    progressFill.classList.add('paused');
                } else if (progressData.state === 'failed') {
                    progressFill.classList.add('error');
                } else if (progressData.state === 'completed') {
                    progressFill.classList.add('success');
                }
            }
            
            // Update progress text
            if (progressText) {
                const current = progress.current || 0;
                const total = progress.total || 0;
                progressText.textContent = `${current} / ${total} sent`;
            }
            
            // Update rate
            if (progressRate && progress.rate) {
                progressRate.textContent = `${progress.rate.toFixed(1)}/s`;
            }
            
            // Update ETA
            if (progressEta && progress.estimatedTimeRemaining) {
                const eta = this.formatDuration(progress.estimatedTimeRemaining);
                progressEta.textContent = `ETA: ${eta}`;
            }
            
            // Update status message
            if (progressStatus) {
                progressStatus.textContent = status.message || '';
            }
            
            // Show/hide progress actions
            if (progressActions) {
                const isActive = progressData.state === 'in_progress' || progressData.state === 'paused';
                progressActions.style.display = isActive ? 'flex' : 'none';
                
                // Update pause/resume button
                const pauseBtn = document.getElementById('pauseBtn');
                if (pauseBtn) {
                    if (progressData.state === 'paused') {
                        pauseBtn.innerHTML = '<span class="btn-icon">▶️</span>Resume';
                    } else {
                        pauseBtn.innerHTML = '<span class="btn-icon">⏸️</span>Pause';
                    }
                }
            }
            
        } catch (error) {
            console.error('Error updating bulk sending progress:', error);
        }
    }
    
    updateFileOperationProgress(progressData) {
        try {
            // File operations use global progress indicator
            this.updateGlobalProgress(progressData);
        } catch (error) {
            console.error('Error updating file operation progress:', error);
        }
    }
    
    showSuccessFeedback(successData) {
        try {
            const successFeedback = document.getElementById('successFeedback');
            const successTitle = document.getElementById('successTitle');
            const successMessage = document.getElementById('successMessage');
            const successDetails = document.getElementById('successDetails');
            const successStats = document.getElementById('successStats');
            const successActions = document.getElementById('successActions');
            
            if (!successFeedback) return;
            
            // Show success feedback
            successFeedback.style.display = 'block';
            
            // Update content
            if (successTitle) successTitle.textContent = 'Success!';
            if (successMessage) successMessage.textContent = successData.message || 'Operation completed successfully';
            if (successDetails) successDetails.textContent = successData.details || '';
            
            // Update statistics
            if (successStats && successData.statistics) {
                const stats = successData.statistics;
                successStats.innerHTML = `
                    <div class="success-stat">
                        <span class="success-stat-value">${stats.itemsProcessed || 0}</span>
                        <span class="success-stat-label">Processed</span>
                    </div>
                    <div class="success-stat">
                        <span class="success-stat-value">${stats.itemsSucceeded || 0}</span>
                        <span class="success-stat-label">Succeeded</span>
                    </div>
                    ${stats.itemsFailed > 0 ? `
                    <div class="success-stat">
                        <span class="success-stat-value">${stats.itemsFailed}</span>
                        <span class="success-stat-label">Failed</span>
                    </div>
                    ` : ''}
                    <div class="success-stat">
                        <span class="success-stat-value">${stats.successRate || 100}%</span>
                        <span class="success-stat-label">Success Rate</span>
                    </div>
                `;
            }
            
            // Update next actions
            if (successActions && successData.nextActions) {
                successActions.innerHTML = successData.nextActions.map(action => 
                    `<button class="success-action secondary">${action}</button>`
                ).join('');
            }
            
            // Auto-hide after 10 seconds
            setTimeout(() => {
                this.hideSuccessFeedback();
            }, 10000);
            
        } catch (error) {
            console.error('Error showing success feedback:', error);
        }
    }
    
    // Progress control methods
    
    handlePauseOperation() {
        try {
            const currentOperation = this.getCurrentBulkSendingOperation();
            if (currentOperation && this.progressManager) {
                const isPaused = this.progressManager.getOperationStatus(currentOperation)?.state === 'paused';
                
                if (isPaused) {
                    this.progressManager.resumeOperation(currentOperation);
                } else {
                    this.progressManager.pauseOperation(currentOperation);
                }
            }
        } catch (error) {
            console.error('Error handling pause operation:', error);
        }
    }
    
    handleCancelOperation() {
        try {
            const currentOperation = this.getCurrentBulkSendingOperation();
            if (currentOperation && this.progressManager) {
                if (confirm('Are you sure you want to cancel the bulk sending operation?')) {
                    this.progressManager.cancelOperation(currentOperation);
                    this.hideAllProgressIndicators();
                }
            }
        } catch (error) {
            console.error('Error handling cancel operation:', error);
        }
    }
    
    getCurrentBulkSendingOperation() {
        for (const [key, operationId] of this.activeOperations) {
            if (key === 'bulkSending') {
                return operationId;
            }
        }
        return null;
    }
    
    // UI control methods
    
    hideGlobalProgress() {
        const globalProgress = document.getElementById('globalProgress');
        if (globalProgress) {
            globalProgress.style.display = 'none';
        }
    }
    
    hideSuccessFeedback() {
        const successFeedback = document.getElementById('successFeedback');
        if (successFeedback) {
            successFeedback.style.display = 'none';
        }
    }
    
    handleErrorEvent(errorDetail) {
        try {
            // Show error notification with appropriate styling
            const errorType = errorDetail.severity === 'critical' ? 'error' : 'warning';
            this.showNotification(errorDetail.message, errorType);
            
            // Update status indicator if error is critical
            if (errorDetail.severity === 'critical') {
                this.updateStatusIndicator('error', 'Error');
            }
            
            // Hide any active progress indicators on critical errors
            if (errorDetail.severity === 'critical') {
                this.hideAllProgressIndicators();
            }
            
            // Log error details for debugging
            console.error('Extension error:', errorDetail);
            
        } catch (error) {
            console.error('Error handling error event:', error);
        }
    }
    

    
    hideAllProgressIndicators() {
        this.hideGlobalProgress();
        this.hideScrapeProgress();
        this.hideBulkSendingProgress();
    }
    
    showScrapeProgress() {
        const scrapeProgress = document.getElementById('scrapeProgress');
        if (scrapeProgress) {
            scrapeProgress.style.display = 'block';
        }
    }
    
    hideScrapeProgress() {
        const scrapeProgress = document.getElementById('scrapeProgress');
        if (scrapeProgress) {
            scrapeProgress.style.display = 'none';
        }
    }
    
    hideBulkSendingProgress() {
        const progressContainer = document.getElementById('progressContainer');
        if (progressContainer) {
            progressContainer.style.display = 'none';
        }
    }
    
    updateStatusIndicator(state, message) {
        try {
            const statusIndicator = document.getElementById('statusIndicator');
            const statusText = statusIndicator?.querySelector('.status-text');
            
            if (!statusIndicator || !statusText) return;
            
            // Remove existing state classes
            statusIndicator.classList.remove('processing', 'success', 'error');
            
            // Add new state class
            statusIndicator.classList.add(state);
            
            // Update text
            statusText.textContent = message;
            
        } catch (error) {
            console.error('Error updating status indicator:', error);
        }
    }
    
    // Utility methods for progress
    
    async generateCsvWithProgress(emails, operationId) {
        const headers = ['Email', 'Name', 'Source', 'Timestamp'];
        const rows = [];
        
        for (let i = 0; i < emails.length; i++) {
            const email = emails[i];
            rows.push([
                email.email,
                email.name || '',
                email.source || '',
                email.timestamp || ''
            ]);
            
            // Update progress every 100 items or at the end
            if (operationId && (i % 100 === 0 || i === emails.length - 1)) {
                const progress = Math.round(((i + 1) / emails.length) * 70) + 10; // 10-80% range
                this.progressManager.updateProgress(operationId, {
                    current: progress,
                    message: 'Generating CSV content...',
                    details: `Processing email ${i + 1} of ${emails.length}`
                });
                
                // Allow UI to update
                await new Promise(resolve => setTimeout(resolve, 1));
            }
        }
        
        return [headers, ...rows].map(row => 
            row.map(field => `"${field}"`).join(',')
        ).join('\n');
    }
    
    async parseCsvWithProgress(text, operationId) {
        const lines = text.split('\n').filter(line => line.trim());
        if (lines.length < 2) return [];

        const headers = lines[0].split(',').map(h => h.replace(/"/g, '').trim().toLowerCase());
        const emailIndex = headers.findIndex(h => h.includes('email'));
        
        if (emailIndex === -1) return [];

        const emails = [];
        
        for (let i = 1; i < lines.length; i++) {
            const values = lines[i].split(',').map(v => v.replace(/"/g, '').trim());
            const email = values[emailIndex];
            
            if (email && this.isValidEmail(email)) {
                emails.push({
                    email: email,
                    name: values[headers.findIndex(h => h.includes('name'))] || '',
                });
            }
            
            // Update progress every 100 items or at the end
            if (operationId && (i % 100 === 0 || i === lines.length - 1)) {
                const progress = Math.round(((i) / (lines.length - 1)) * 40) + 30; // 30-70% range
                this.progressManager.updateProgress(operationId, {
                    current: progress,
                    message: 'Parsing CSV data...',
                    details: `Processing line ${i} of ${lines.length - 1}`
                });
                
                // Allow UI to update
                await new Promise(resolve => setTimeout(resolve, 1));
            }
        }

        return emails;
    }
    
    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }
    
    formatDuration(milliseconds) {
        if (milliseconds < 1000) {
            return `${milliseconds}ms`;
        }
        
        const seconds = Math.floor(milliseconds / 1000);
        if (seconds < 60) {
            return `${seconds}s`;
        }
        
        const minutes = Math.floor(seconds / 60);
        const remainingSeconds = seconds % 60;
        
        if (minutes < 60) {
            return remainingSeconds > 0 ? `${minutes}m ${remainingSeconds}s` : `${minutes}m`;
        }
        
        const hours = Math.floor(minutes / 60);
        const remainingMinutes = minutes % 60;
        
        return remainingMinutes > 0 ? `${hours}h ${remainingMinutes}m` : `${hours}h`;
    }

    /**
     * Show keyboard shortcuts help dialog
     */
    showKeyboardShortcutsHelp() {
        const shortcuts = [
            { key: 'Ctrl+S', description: 'Save configuration' },
            { key: 'Ctrl+Enter', description: 'Send bulk emails' },
            { key: 'Ctrl+E', description: 'Export emails to CSV' },
            { key: 'Ctrl+I', description: 'Import CSV file' },
            { key: 'F5', description: 'Scrape current page' },
            { key: 'Ctrl+1', description: 'Switch to Scrape tab' },
            { key: 'Ctrl+2', description: 'Switch to Send tab' },
            { key: 'Ctrl+3', description: 'Switch to Setup tab' },
            { key: 'Ctrl+Shift+H', description: 'Toggle high contrast mode' },
            { key: 'Ctrl+Shift+K', description: 'Show keyboard shortcuts' },
            { key: 'Ctrl+Shift+F', description: 'Focus first element' },
            { key: 'Tab', description: 'Navigate between elements' },
            { key: 'Enter/Space', description: 'Activate buttons' },
            { key: 'Escape', description: 'Close modals/dialogs' },
            { key: 'Arrow Keys', description: 'Navigate lists' }
        ];

        const helpDialog = document.createElement('div');
        helpDialog.className = 'keyboard-shortcuts-help';
        helpDialog.setAttribute('role', 'dialog');
        helpDialog.setAttribute('aria-labelledby', 'shortcuts-title');
        helpDialog.setAttribute('aria-modal', 'true');
        
        helpDialog.innerHTML = `
            <div class="help-content">
                <h2 id="shortcuts-title">Keyboard Shortcuts</h2>
                <div class="shortcuts-list">
                    ${shortcuts.map(shortcut => `
                        <div class="shortcut-item">
                            <kbd class="shortcut-key">${shortcut.key}</kbd>
                            <span class="shortcut-description">${shortcut.description}</span>
                        </div>
                    `).join('')}
                </div>
                <div class="help-actions">
                    <button class="btn btn-primary" id="closeShortcutsHelp">
                        Close (Escape)
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(helpDialog);

        // Setup focus trap
        if (this.accessibilityManager) {
            this.accessibilityManager.createFocusTrap(helpDialog);
        }

        // Event listeners
        const closeBtn = helpDialog.querySelector('#closeShortcutsHelp');
        const closeDialog = () => {
            if (this.accessibilityManager) {
                this.accessibilityManager.removeFocusTrap();
            }
            helpDialog.remove();
        };

        closeBtn.addEventListener('click', closeDialog);

        // Handle escape key
        const handleEscape = (e) => {
            if (e.key === 'Escape') {
                closeDialog();
                document.removeEventListener('keydown', handleEscape);
            }
        };
        document.addEventListener('keydown', handleEscape);

        // Announce to screen reader
        if (this.accessibilityManager) {
            this.accessibilityManager.announceToScreenReader('Keyboard shortcuts dialog opened');
        }
    }

    /**
     * Utility: Escape HTML to prevent XSS
     * @param {string} text - Text to escape
     * @returns {string} Escaped text
     */
    escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    /**
     * Utility: Format timestamp for display
     * @param {string|Date} timestamp - Timestamp to format
     * @returns {string} Formatted timestamp
     */
    formatTimestamp(timestamp) {
        if (!timestamp) return '';
        
        const date = new Date(timestamp);
        const now = new Date();
        const diffMs = now - date;
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMs / 3600000);
        const diffDays = Math.floor(diffMs / 86400000);

        if (diffMins < 1) return 'Just now';
        if (diffMins < 60) return `${diffMins}m ago`;
        if (diffHours < 24) return `${diffHours}h ago`;
        if (diffDays < 7) return `${diffDays}d ago`;
        
        return date.toLocaleDateString();
    }
}

// Initialize popup when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.popupManager = new PopupManager();
});

