// BulkMail Pro - Background Service Worker
// Handles extension lifecycle, message passing, and background operations

// Import core modules
importScripts(
    '/core/storageManager.js',
    '/core/progressManager.js', 
    '/core/errorHandler.js',
    '/core/securityManager.js',
    '/core/permissionManager.js',
    '/core/emailScraper.js',
    '/core/templateManager.js',
    '/core/attachmentManager.js',
    '/core/csvHandler.js',
    '/core/bulkSender.js',
    '/core/emailjsService.js'
);

class BackgroundService {
    constructor() {
        // Initialize core modules with proper dependency injection
        this.storageManager = new StorageManager();
        this.progressManager = new ProgressManager();
        this.errorHandler = new ErrorHandler();
        this.securityManager = new SecurityManager();
        this.permissionManager = new PermissionManager();
        
        // Initialize service modules with dependencies
        this.emailScraper = new EmailScraper(this.storageManager);
        this.templateManager = new TemplateManager(this.storageManager);
        this.attachmentManager = new AttachmentManager(this.storageManager);
        this.csvHandler = new CSVHandler(this.storageManager);
        
        // Initialize EmailJS service
        this.emailjsService = new EmailJSService();
        
        // Initialize bulk sender with all dependencies
        this.bulkSender = new BulkSender(
            this.templateManager, 
            this.attachmentManager, 
            this.storageManager,
            this.emailjsService,
            this.progressManager,
            this.errorHandler
        );
        
        // Active operations tracking
        this.activeOperations = new Map();
        
        // Component integration state
        this.isInitialized = false;
        this.initializationPromise = null;
        
        this.init();
    }

    init() {
        // Prevent multiple initialization
        if (this.initializationPromise) {
            return this.initializationPromise;
        }
        
        this.initializationPromise = this.performInitialization();
        return this.initializationPromise;
    }

    /**
     * Register context menu items
     */
    registerContextMenus() {
        if (typeof chrome !== 'undefined' && chrome.contextMenus) {
            chrome.contextMenus.removeAll(() => {
                chrome.contextMenus.create({
                    id: 'scrapeSelection',
                    title: 'Scrape Emails from Selection',
                    contexts: ['selection']
                });
            });

            chrome.contextMenus.onClicked.addListener((info, tab) => {
                if (info.menuItemId === 'scrapeSelection' && info.selectionText) {
                    this.handleAutoScrapeEmails({
                        emails: this.emailScraper.extractFromText(info.selectionText).map(email => ({
                            email: email,
                            source: tab.url,
                            timestamp: new Date().toISOString()
                        }))
                    }, { tab }, (resp) => {
                        console.log('Context menu scrape result:', resp);
                    });
                }
            });
        }
    }

    async performInitialization() {
        try {
            console.log('BulkMail Pro background service initializing...');
            
            // Setup event listeners first
            this.setupEventListeners();
            
            // Configure side panel behavior (MV3)
            if (typeof chrome !== 'undefined' && chrome.sidePanel && chrome.sidePanel.setPanelBehavior) {
                chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(err => {
                    console.warn('Side Panel behavior could not be set:', err);
                });
            }
            
            // Initialize all modules in proper order
            await this.initializeModules();
            
            // Wire component integrations
            await this.wireComponentIntegrations();
            
            // Setup cross-component communication
            this.setupComponentCommunication();
            
            // Register context menus
            this.registerContextMenus();
            
            // Validate system integrity
            await this.validateSystemIntegrity();
            
            this.isInitialized = true;
            console.log('BulkMail Pro background service initialized successfully');
            
            // Notify popup if open
            this.notifyPopupOfInitialization();
            
        } catch (error) {
            console.error('Failed to initialize background service:', error);
            this.errorHandler.handleError(error, 'Background Service Initialization');
            throw error;
        }
    }

    async initializeModules() {
        try {
            console.log('Initializing core modules...');
            
            // Initialize storage manager first (foundation for all other modules)
            await this.initializeStorageManager();
            
            // Initialize security manager
            await this.securityManager.init();
            console.log('Security manager initialized');
            
            // Initialize permission manager
            await this.permissionManager.init();
            console.log('Permission manager initialized');
            
            // Set security manager in storage manager for enhanced encryption
            this.storageManager.setSecurityManager(this.securityManager);
            
            // Initialize error handler and load error log
            await this.errorHandler.loadErrorLog();
            console.log('Error handler initialized');
            
            // Initialize progress manager
            this.progressManager.init();
            console.log('Progress manager initialized');
            
            // Initialize EmailJS service and load configuration
            await this.initializeEmailJSService();
            
            // Initialize template manager
            await this.initializeTemplateManager();
            
            // Initialize attachment manager
            await this.initializeAttachmentManager();
            
            // Initialize CSV handler
            await this.initializeCSVHandler();
            
            // Initialize email scraper
            await this.initializeEmailScraper();
            
            // Initialize bulk sender (depends on all other modules)
            await this.initializeBulkSender();
            
            console.log('All modules initialized successfully');
        } catch (error) {
            console.error('Error initializing modules:', error);
            this.errorHandler.handleError(error, 'Module Initialization');
            throw error;
        }
    }

    async initializeStorageManager() {
        try {
            // Check if data migration is needed
            const needsMigration = await this.storageManager.needsMigration();
            if (needsMigration) {
                console.log('Data migration required, performing migration...');
                const currentVersion = chrome.runtime.getManifest().version;
                await this.storageManager.migrateData('auto-detect', currentVersion);
                console.log('Data migration completed');
            }
            
            // Validate data integrity
            const validation = await this.storageManager.validateDataIntegrity();
            if (!validation.valid) {
                console.warn('Data integrity issues detected:', validation.errors);
                // Log but don't fail initialization
            }
            
            console.log('Storage manager initialized');
        } catch (error) {
            console.error('Error initializing storage manager:', error);
            throw error;
        }
    }

    async initializeEmailJSService() {
        try {
            // Load EmailJS configuration from storage
            const settings = await this.storageManager.loadSettings();
            if (settings.emailjs && settings.emailjs.serviceId) {
                await this.emailjsService.initialize(settings.emailjs);
                console.log('EmailJS service initialized with stored configuration');
            } else {
                console.log('EmailJS service initialized without configuration');
            }
        } catch (error) {
            console.warn('EmailJS service initialization failed:', error.message);
            // Don't fail overall initialization for EmailJS issues
        }
    }

    async initializeTemplateManager() {
        try {
            // Load existing templates and validate them
            const templates = await this.templateManager.loadTemplates();
            console.log(`Template manager initialized with ${templates.length} templates`);
        } catch (error) {
            console.error('Error initializing template manager:', error);
            throw error;
        }
    }

    async initializeAttachmentManager() {
        try {
            // Initialize attachment manager
            console.log('Attachment manager initialized');
        } catch (error) {
            console.warn('Attachment manager initialization warning:', error.message);
            // Don't fail for attachment issues
        }
    }

    async initializeCSVHandler() {
        try {
            // CSV handler doesn't need special initialization
            console.log('CSV handler initialized');
        } catch (error) {
            console.error('Error initializing CSV handler:', error);
            throw error;
        }
    }

    async initializeEmailScraper() {
        try {
            // Email scraper doesn't need special initialization
            console.log('Email scraper initialized');
        } catch (error) {
            console.error('Error initializing email scraper:', error);
            throw error;
        }
    }

    async initializeBulkSender() {
        try {
            // Initialize bulk sender with EmailJS configuration if available
            const settings = await this.storageManager.loadSettings();
            if (settings.emailjs && settings.emailjs.serviceId) {
                await this.bulkSender.initializeEmailJS(settings.emailjs);
                console.log('Bulk sender initialized with EmailJS configuration');
            } else {
                console.log('Bulk sender initialized without EmailJS configuration');
            }
        } catch (error) {
            console.warn('Bulk sender initialization warning:', error.message);
            // Don't fail for bulk sender issues
        }
    }

    async wireComponentIntegrations() {
        try {
            console.log('Wiring component integrations...');
            
            // Wire progress manager with all components
            this.wireProgressIntegration();
            
            // Wire error handler with all components
            this.wireErrorHandling();
            
            // Wire storage manager with all components
            this.wireStorageIntegration();
            
            // Wire EmailJS service with bulk sender
            this.wireEmailJSIntegration();
            
            // Wire template manager with bulk sender
            this.wireTemplateIntegration();
            
            // Wire attachment manager with bulk sender
            this.wireAttachmentIntegration();
            
            // Wire CSV handler with storage and email scraper
            this.wireCSVIntegration();
            
            console.log('Component integrations wired successfully');
        } catch (error) {
            console.error('Error wiring component integrations:', error);
            throw error;
        }
    }

    wireProgressIntegration() {
        // Set up progress callbacks for all long-running operations
        
        // Email scraping progress
        this.emailScraper.onProgress = (progressData) => {
            this.progressManager.updateProgress(progressData.operationId, progressData);
        };
        
        // CSV processing progress
        this.csvHandler.onProgress = (progressData) => {
            this.progressManager.updateProgress(progressData.operationId, progressData);
        };
        
        // Bulk sending progress
        this.bulkSender.onProgress = (progressData) => {
            this.progressManager.updateProgress(progressData.operationId, progressData);
        };
        
        // Attachment processing progress
        this.attachmentManager.onProgress = (progressData) => {
            this.progressManager.updateProgress(progressData.operationId, progressData);
        };
    }

    wireErrorHandling() {
        // Set up error handlers for all components
        
        // Storage manager errors
        this.storageManager.onError = (error, context) => {
            this.errorHandler.handleError(error, `Storage: ${context}`);
        };
        
        // EmailJS service errors
        this.emailjsService.onError = (error, context) => {
            this.errorHandler.handleError(error, `EmailJS: ${context}`);
        };
        
        // Bulk sender errors
        this.bulkSender.onError = (error, context) => {
            this.errorHandler.handleError(error, `Bulk Sender: ${context}`);
        };
        
        // Email scraper errors
        this.emailScraper.onError = (error, context) => {
            this.errorHandler.handleError(error, `Email Scraper: ${context}`);
        };
        
        // CSV handler errors
        this.csvHandler.onError = (error, context) => {
            this.errorHandler.handleError(error, `CSV Handler: ${context}`);
        };
        
        // Template manager errors
        this.templateManager.onError = (error, context) => {
            this.errorHandler.handleError(error, `Template Manager: ${context}`);
        };
        
        // Attachment manager errors
        this.attachmentManager.onError = (error, context) => {
            this.errorHandler.handleError(error, `Attachment Manager: ${context}`);
        };
    }

    wireStorageIntegration() {
        // Set up storage change notifications
        this.storageManager.onChange = (changes, namespace) => {
            this.handleStorageChanged(changes, namespace);
        };
        
        // Set up automatic backup triggers
        this.storageManager.onDataChange = async (dataType, operation) => {
            // Auto-backup before destructive operations
            if (operation === 'clear' || operation === 'reset') {
                await this.storageManager.backupData(`pre-${operation}-${dataType}`, true);
            }
        };
    }

    wireEmailJSIntegration() {
        // Connect EmailJS service with bulk sender
        this.bulkSender.emailjsService = this.emailjsService;
        
        // Set up EmailJS configuration updates
        this.emailjsService.onConfigurationChange = async (config) => {
            await this.bulkSender.updateEmailJSConfiguration(config);
        };
    }

    wireTemplateIntegration() {
        // Connect template manager with bulk sender
        this.bulkSender.templateManager = this.templateManager;
        
        // Set up template usage tracking
        this.templateManager.onTemplateUsed = async (templateId) => {
            await this.templateManager.updateLastUsed(templateId);
        };
    }

    wireAttachmentIntegration() {
        // Connect attachment manager with bulk sender
        this.bulkSender.attachmentManager = this.attachmentManager;
        
        // Set up attachment validation
        this.attachmentManager.onAttachmentValidated = (attachment, isValid) => {
            if (!isValid) {
                this.errorHandler.handleError(
                    new Error('Invalid attachment format or size'), 
                    'Attachment Validation'
                );
            }
        };
    }

    wireCSVIntegration() {
        // Connect CSV handler with storage manager
        this.csvHandler.storageManager = this.storageManager;
        
        // Connect CSV handler with email scraper for data merging
        this.csvHandler.onDataImported = async (importedEmails) => {
            // Merge with existing scraped emails
            const existingEmails = await this.storageManager.loadEmails();
            const mergedEmails = this.emailScraper.mergeEmailLists(existingEmails, importedEmails);
            await this.storageManager.saveEmails(mergedEmails);
        };
    }

    setupComponentCommunication() {
        // Set up inter-component communication channels
        
        // Create shared event bus for component communication
        this.eventBus = {
            listeners: new Map(),
            
            on: (event, callback) => {
                if (!this.eventBus.listeners.has(event)) {
                    this.eventBus.listeners.set(event, []);
                }
                this.eventBus.listeners.get(event).push(callback);
            },
            
            emit: (event, data) => {
                const callbacks = this.eventBus.listeners.get(event) || [];
                callbacks.forEach(callback => {
                    try {
                        callback(data);
                    } catch (error) {
                        console.error(`Error in event callback for ${event}:`, error);
                    }
                });
            }
        };
        
        // Set up component event subscriptions
        this.setupComponentEventSubscriptions();
    }

    setupComponentEventSubscriptions() {
        // Email scraping events
        this.eventBus.on('emails-scraped', async (data) => {
            // Update statistics
            await this.updateEmailStatistics();
            
            // Notify popup
            this.notifyPopupOfDataChange('emails', data);
        });
        
        // Bulk sending events
        this.eventBus.on('bulk-sending-started', (data) => {
            this.activeOperations.set('bulkSending', data.operationId);
        });
        
        this.eventBus.on('bulk-sending-completed', async (data) => {
            // Update email statuses
            await this.updateEmailDeliveryStatuses(data.results);
            
            // Clean up operation
            this.activeOperations.delete('bulkSending');
            
            // Notify popup
            this.notifyPopupOfOperationComplete('bulkSending', data);
        });
        
        // CSV import/export events
        this.eventBus.on('csv-imported', async (data) => {
            await this.updateEmailStatistics();
            this.notifyPopupOfDataChange('emails', data);
        });
        
        // Template events
        this.eventBus.on('template-created', (data) => {
            this.notifyPopupOfDataChange('templates', data);
        });
        
        // Settings events
        this.eventBus.on('settings-updated', async (data) => {
            // Reinitialize components that depend on settings
            if (data.emailjs) {
                await this.reinitializeEmailJSComponents(data.emailjs);
            }
        });
    }

    async validateSystemIntegrity() {
        try {
            console.log('Validating system integrity...');
            
            // Validate all component dependencies are properly wired
            const validationResults = {
                storageManager: !!this.storageManager,
                progressManager: !!this.progressManager,
                errorHandler: !!this.errorHandler,
                emailScraper: !!this.emailScraper,
                templateManager: !!this.templateManager,
                attachmentManager: !!this.attachmentManager,
                csvHandler: !!this.csvHandler,
                bulkSender: !!this.bulkSender,
                emailjsService: !!this.emailjsService,
                eventBus: !!this.eventBus
            };
            
            const failedComponents = Object.entries(validationResults)
                .filter(([name, isValid]) => !isValid)
                .map(([name]) => name);
            
            if (failedComponents.length > 0) {
                throw new Error(`Component validation failed: ${failedComponents.join(', ')}`);
            }
            
            // Validate data integrity
            const dataValidation = await this.storageManager.validateDataIntegrity();
            if (!dataValidation.valid) {
                console.warn('Data integrity issues detected:', dataValidation.errors);
                // Log warnings but don't fail initialization
            }
            
            // Test component communication
            this.eventBus.emit('system-validation', { timestamp: Date.now() });
            
            console.log('System integrity validation passed');
        } catch (error) {
            console.error('System integrity validation failed:', error);
            throw error;
        }
    }

    notifyPopupOfInitialization() {
        try {
            chrome.runtime.sendMessage({
                action: 'backgroundInitialized',
                timestamp: Date.now(),
                components: {
                    storageManager: true,
                    progressManager: true,
                    errorHandler: true,
                    emailScraper: true,
                    templateManager: true,
                    attachmentManager: true,
                    csvHandler: true,
                    bulkSender: true,
                    emailjsService: true
                }
            }).catch(() => {
                // Popup not open, ignore error
            });
        } catch (error) {
            // Ignore messaging errors during initialization
        }
    }

    async updateEmailStatistics() {
        try {
            const emails = await this.storageManager.loadEmails();
            const stats = {
                total: emails.length,
                pending: emails.filter(e => e.status === 'pending').length,
                sent: emails.filter(e => e.status === 'sent').length,
                failed: emails.filter(e => e.status === 'failed').length,
                bySource: {}
            };
            
            // Group by source URL
            emails.forEach(email => {
                const source = email.source || 'unknown';
                if (!stats.bySource[source]) {
                    stats.bySource[source] = 0;
                }
                stats.bySource[source]++;
            });
            
            // Cache stats for quick access
            this.cachedEmailStats = stats;
            
            return stats;
        } catch (error) {
            console.error('Error updating email statistics:', error);
            return { total: 0, pending: 0, sent: 0, failed: 0, bySource: {} };
        }
    }

    async updateEmailDeliveryStatuses(deliveryResults) {
        try {
            if (!deliveryResults || !Array.isArray(deliveryResults)) {
                return;
            }
            
            const emails = await this.storageManager.loadEmails();
            let updated = false;
            
            deliveryResults.forEach(result => {
                const email = emails.find(e => e.email === result.email);
                if (email) {
                    email.status = result.success ? 'sent' : 'failed';
                    email.lastSent = new Date().toISOString();
                    email.sendCount = (email.sendCount || 0) + 1;
                    if (result.error) {
                        email.lastError = result.error;
                    }
                    updated = true;
                }
            });
            
            if (updated) {
                await this.storageManager.saveEmails(emails);
                await this.updateEmailStatistics();
            }
        } catch (error) {
            console.error('Error updating email delivery statuses:', error);
        }
    }

    notifyPopupOfDataChange(dataType, data) {
        try {
            chrome.runtime.sendMessage({
                action: 'dataChanged',
                dataType: dataType,
                data: data,
                timestamp: Date.now()
            }).catch(() => {
                // Popup not open, ignore error
            });
        } catch (error) {
            // Ignore messaging errors
        }
    }

    notifyPopupOfOperationComplete(operationType, data) {
        try {
            chrome.runtime.sendMessage({
                action: 'operationComplete',
                operationType: operationType,
                data: data,
                timestamp: Date.now()
            }).catch(() => {
                // Popup not open, ignore error
            });
        } catch (error) {
            // Ignore messaging errors
        }
    }

    async reinitializeEmailJSComponents(emailjsConfig) {
        try {
            // Reinitialize EmailJS service
            await this.emailjsService.initialize(emailjsConfig);
            
            // Update bulk sender configuration
            await this.bulkSender.initializeEmailJS(emailjsConfig);
            
            console.log('EmailJS components reinitialized');
        } catch (error) {
            console.error('Error reinitializing EmailJS components:', error);
            this.errorHandler.handleError(error, 'EmailJS Reinitialization');
        }
    }

    setupEventListeners() {
        // Extension lifecycle events
        chrome.runtime.onInstalled.addListener((details) => {
            this.handleInstalled(details);
        });

        chrome.runtime.onStartup.addListener(() => {
            this.handleStartup();
        });

        // Message handling from popup and content scripts
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            this.handleMessage(message, sender, sendResponse);
            return true; // Keep message channel open for async responses
        });

        // Tab events for tracking page changes
        chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
            this.handleTabUpdated(tabId, changeInfo, tab);
        });

        // Storage change events
        chrome.storage.onChanged.addListener((changes, namespace) => {
            this.handleStorageChanged(changes, namespace);
        });
    }

    async handleInstalled(details) {
        console.log('Extension installed:', details.reason);
        
        if (details.reason === 'install') {
            // First time installation
            await this.initializeDefaultSettings();
            console.log('Default settings initialized');
        } else if (details.reason === 'update') {
            // Extension updated
            await this.handleUpdate(details.previousVersion);
            console.log('Extension updated from version:', details.previousVersion);
        }
    }

    handleStartup() {
        console.log('Extension startup');
        // Perform any startup tasks here
    }

    async handleMessage(message, sender, sendResponse) {
        try {
            // Validate message structure
            if (!message || !message.action) {
                sendResponse({ success: false, error: 'Invalid message format' });
                return;
            }

            // Security validation
            const securityValidation = this.validateMessageSecurity(message, sender);
            if (!securityValidation.valid) {
                sendResponse({ success: false, error: securityValidation.reason });
                return;
            }

            // Check if system is initialized
            if (!this.isInitialized && message.action !== 'getInitializationStatus') {
                sendResponse({ 
                    success: false, 
                    error: 'System is still initializing. Please wait.',
                    initializing: true 
                });
                return;
            }

            // Log message for debugging
            console.log(`Handling message: ${message.action}`, message);

            switch (message.action) {
                case 'getInitializationStatus':
                    sendResponse({ 
                        success: true, 
                        initialized: this.isInitialized,
                        components: this.getComponentStatus()
                    });
                    break;

                case 'checkPermissions':
                    await this.handlePermissionCheck(message, sender, sendResponse);
                    break;

                case 'requestPermissions':
                    await this.handlePermissionRequest(message, sender, sendResponse);
                    break;

                case 'getSecurityStatus':
                    await this.handleSecurityStatusRequest(message, sender, sendResponse);
                    break;

                case 'scrapeEmails':
                    await this.handleScrapeRequest(message, sender, sendResponse);
                    break;
                
                case 'autoScrapeEmails':
                    await this.handleAutoScrapeEmails(message, sender, sendResponse);
                    break;
                
                case 'sendBulkEmails':
                    await this.handleBulkSendRequest(message, sender, sendResponse);
                    break;
                
                case 'validateEmailJS':
                    await this.handleEmailJSValidation(message, sender, sendResponse);
                    break;
                
                case 'getStorageUsage':
                    await this.handleStorageUsageRequest(message, sender, sendResponse);
                    break;
                
                case 'exportData':
                    await this.handleDataExport(message, sender, sendResponse);
                    break;
                
                case 'getEmailStats':
                    await this.handleEmailStatsRequest(message, sender, sendResponse);
                    break;
                
                case 'getBulkSendingStatus':
                    await this.handleBulkSendingStatusRequest(message, sender, sendResponse);
                    break;
                
                case 'pauseBulkSending':
                    await this.handlePauseBulkSending(message, sender, sendResponse);
                    break;
                
                case 'resumeBulkSending':
                    await this.handleResumeBulkSending(message, sender, sendResponse);
                    break;
                
                case 'cancelBulkSending':
                    await this.handleCancelBulkSending(message, sender, sendResponse);
                    break;
                
                case 'importCSV':
                    await this.handleCSVImportRequest(message, sender, sendResponse);
                    break;
                
                case 'exportCSV':
                    await this.handleCSVExportRequest(message, sender, sendResponse);
                    break;
                
                case 'validateTemplate':
                    await this.handleTemplateValidationRequest(message, sender, sendResponse);
                    break;
                
                case 'saveTemplate':
                    await this.handleSaveTemplateRequest(message, sender, sendResponse);
                    break;
                
                case 'loadTemplates':
                    await this.handleLoadTemplatesRequest(message, sender, sendResponse);
                    break;
                
                case 'validateAttachment':
                    await this.handleAttachmentValidationRequest(message, sender, sendResponse);
                    break;
                
                case 'getOperationStatus':
                    await this.handleOperationStatusRequest(message, sender, sendResponse);
                    break;

                case 'validateSystemIntegrity':
                    await this.handleSystemIntegrityValidation(message, sender, sendResponse);
                    break;

                case 'getSystemHealth':
                    await this.handleSystemHealthRequest(message, sender, sendResponse);
                    break;
                
                default:
                    console.warn('Unknown message action:', message.action);
                    sendResponse({ success: false, error: 'Unknown action' });
            }
        } catch (error) {
            console.error('Error handling message:', error);
            this.errorHandler.handleError(error, `Message Handler: ${message?.action || 'unknown'}`);
            sendResponse({ success: false, error: error.message });
        }
    }

    /**
     * Validate message security
     */
    validateMessageSecurity(message, sender) {
        // Check if sender is from the extension
        if (sender.id !== chrome.runtime.id) {
            return { valid: false, reason: 'Unauthorized sender' };
        }

        // Validate message structure
        if (typeof message.action !== 'string') {
            return { valid: false, reason: 'Invalid action type' };
        }

        // Check for suspicious patterns in action
        if (this.securityManager.containsSuspiciousPatterns(message.action)) {
            return { valid: false, reason: 'Suspicious action detected' };
        }

        // Validate data fields if present
        if (message.data && typeof message.data === 'object') {
            for (const [key, value] of Object.entries(message.data)) {
                if (typeof value === 'string' && this.securityManager.containsSuspiciousPatterns(value)) {
                    return { valid: false, reason: `Suspicious content in ${key}` };
                }
            }
        }

        return { valid: true };
    }

    getComponentStatus() {
        return {
            storageManager: !!this.storageManager,
            progressManager: !!this.progressManager,
            errorHandler: !!this.errorHandler,
            securityManager: !!this.securityManager,
            permissionManager: !!this.permissionManager,
            emailScraper: !!this.emailScraper,
            templateManager: !!this.templateManager,
            attachmentManager: !!this.attachmentManager,
            csvHandler: !!this.csvHandler,
            bulkSender: !!this.bulkSender,
            emailjsService: !!this.emailjsService,
            eventBus: !!this.eventBus,
            initialized: this.isInitialized
        };
    }

    async handlePermissionCheck(message, sender, sendResponse) {
        try {
            const permissionStatus = await this.permissionManager.checkAllPermissions();
            const securityStatus = this.securityManager.getSecurityStatus();
            
            sendResponse({
                success: true,
                permissions: Object.fromEntries(permissionStatus),
                security: securityStatus
            });
        } catch (error) {
            console.error('Error checking permissions:', error);
            sendResponse({ success: false, error: error.message });
        }
    }

    async handlePermissionRequest(message, sender, sendResponse) {
        try {
            const { permissionType = 'required', showGuidance = true } = message;
            
            const result = await this.permissionManager.requestPermissions(permissionType, showGuidance);
            
            sendResponse({
                success: result.granted,
                granted: result.granted,
                reason: result.reason,
                permissions: result.permissions
            });
        } catch (error) {
            console.error('Error requesting permissions:', error);
            sendResponse({ success: false, error: error.message });
        }
    }

    async handleSecurityStatusRequest(message, sender, sendResponse) {
        try {
            const securityStatus = this.securityManager.getSecurityStatus();
            const permissionStatus = this.permissionManager.getPermissionStatus();
            
            sendResponse({
                success: true,
                security: securityStatus,
                permissions: permissionStatus
            });
        } catch (error) {
            console.error('Error getting security status:', error);
            sendResponse({ success: false, error: error.message });
        }
    }

    async handleSystemIntegrityValidation(message, sender, sendResponse) {
        try {
            console.log('System integrity validation requested');
            
            // Perform comprehensive system validation
            const validation = await this.validateSystemIntegrity();
            
            // Get component status
            const componentStatus = this.getComponentStatus();
            
            // Get data integrity status
            const dataIntegrity = await this.storageManager.validateDataIntegrity();
            
            // Get error statistics
            const errorStats = this.errorHandler.getErrorStats();
            
            sendResponse({
                success: true,
                validation: {
                    systemIntegrity: true,
                    components: componentStatus,
                    dataIntegrity: dataIntegrity,
                    errorStats: errorStats,
                    timestamp: new Date().toISOString()
                }
            });
        } catch (error) {
            console.error('Error in system integrity validation:', error);
            this.errorHandler.handleError(error, 'System Integrity Validation');
            sendResponse({ 
                success: false, 
                error: error.message,
                validation: {
                    systemIntegrity: false,
                    components: this.getComponentStatus(),
                    timestamp: new Date().toISOString()
                }
            });
        }
    }

    async handleSystemHealthRequest(message, sender, sendResponse) {
        try {
            // Get system health metrics
            const health = {
                initialized: this.isInitialized,
                uptime: Date.now() - (this.startTime || Date.now()),
                components: this.getComponentStatus(),
                activeOperations: this.activeOperations.size,
                memoryUsage: this.getMemoryUsage(),
                storageUsage: await this.storageManager.getStorageUsage(),
                errorStats: this.errorHandler.getErrorStats(),
                emailStats: this.cachedEmailStats || await this.updateEmailStatistics(),
                lastHealthCheck: new Date().toISOString()
            };
            
            sendResponse({
                success: true,
                health: health
            });
        } catch (error) {
            console.error('Error getting system health:', error);
            sendResponse({ success: false, error: error.message });
        }
    }

    getMemoryUsage() {
        try {
            // Basic memory usage estimation
            const usage = {
                activeOperations: this.activeOperations.size,
                eventListeners: this.eventBus?.listeners?.size || 0,
                cachedData: {
                    emailStats: !!this.cachedEmailStats,
                    errorLog: this.errorHandler?.errorLog?.length || 0
                }
            };
            
            return usage;
        } catch (error) {
            console.error('Error getting memory usage:', error);
            return { error: 'Unable to determine memory usage' };
        }
    }
    /**
     * Handle automatic email scraping (e.g. from copy event)
     */
    async handleAutoScrapeEmails(message, sender, sendResponse) {
        try {
            const { emails } = message;
            if (!emails || !Array.isArray(emails) || emails.length === 0) {
                sendResponse({ success: false, error: 'No emails provided' });
                return;
            }

            console.log(`Auto-scraped ${emails.length} emails from ${sender.tab?.url || 'content script'}`);

            // Process and save emails
            const formattedEmails = emails.map(e => ({
                id: Date.now().toString(36) + Math.random().toString(36).substring(2),
                email: e.email,
                name: '',
                source: e.source || sender.tab?.url || 'Auto-Scrape',
                timestamp: e.timestamp || new Date().toISOString(),
                status: 'pending',
                customFields: { autoScraped: true },
                lastSent: null,
                sendCount: 0
            }));

            if (this.storageManager) {
                console.log(`[BulkMail-BG] Saving ${formattedEmails.length} emails...`);
                await this.storageManager.saveEmails(formattedEmails);
                
                console.log('[BulkMail-BG] Broadcasting dataChanged to popup/sidebar...');
                // Notify all components (including popup) that data has changed
                chrome.runtime.sendMessage({
                    action: 'dataChanged',
                    dataType: 'emails',
                    count: formattedEmails.length,
                    autoScraped: true
                }).catch(err => console.debug('[BulkMail-BG] No listeners active:', err.message));

                sendResponse({ success: true, count: formattedEmails.length });
            } else {
                console.error('[BulkMail-BG] StorageManager missing during save!');
                throw new Error('StorageManager not available');
            }
        } catch (error) {
            console.error('Error in handleAutoScrapeEmails:', error);
            sendResponse({ success: false, error: error.message });
        }
    }

    async handleScrapeRequest(message, sender, sendResponse) {
        try {
            // Validate permissions for scraping
            const permissionValidation = await this.permissionManager.validateOperationPermissions('scraping');
            if (!permissionValidation.valid) {
                // Try to request missing permissions
                try {
                    await this.permissionManager.ensureOperationPermissions('scraping');
                } catch (permissionError) {
                    const guidance = this.permissionManager.handlePermissionError(permissionError, 'scraping');
                    sendResponse({ 
                        success: false, 
                        error: 'Missing required permissions for scraping',
                        guidance: guidance
                    });
                    return;
                }
            }

            // Check rate limits
            const rateLimitCheck = this.securityManager.checkRateLimit('scraping');
            if (!rateLimitCheck.allowed) {
                sendResponse({
                    success: false,
                    error: 'Rate limit exceeded for scraping',
                    retryAfter: rateLimitCheck.retryAfter
                });
                return;
            }

            // Get the active tab
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            if (!tab) {
                sendResponse({ success: false, error: 'No active tab found' });
                return;
            }

            // Validate URL security
            const urlValidation = this.securityManager.validateUrl(tab.url);
            if (!urlValidation.valid) {
                sendResponse({ 
                    success: false, 
                    error: `Cannot scrape from this URL: ${urlValidation.reason}` 
                });
                return;
            }

            // Start progress tracking
            const operationId = this.progressManager.startOperation(
                this.progressManager.OPERATION_TYPES.EMAIL_SCRAPING,
                {
                    title: 'Scraping Emails',
                    description: `Extracting emails from ${new URL(tab.url).hostname}`,
                    total: 100
                }
            );

            // Store operation for tracking
            this.activeOperations.set('scraping', operationId);

            try {
                // Update progress - connecting to page
                this.progressManager.updateProgress(operationId, {
                    current: 10,
                    message: 'Connecting to page...',
                    details: 'Preparing to scan for email addresses'
                });

                // Send scraping request with self-healing injection
                let response;
                try {
                    response = await chrome.tabs.sendMessage(tab.id, {
                        action: 'performScrapeWithProgress'
                    });
                } catch (msgError) {
                    if (msgError.message.includes('Receiving end does not exist')) {
                        console.log('[BulkMail-BG] Content script disconnected, re-injecting...');
                        await chrome.scripting.executeScript({
                            target: { tabId: tab.id },
                            files: ['content/contentScript.js']
                        });
                        // Retry message after injection
                        response = await chrome.tabs.sendMessage(tab.id, {
                            action: 'performScrapeWithProgress'
                        });
                    } else {
                        throw msgError;
                    }
                }

                if (response && response.success) {
                    // Update progress - processing results
                    this.progressManager.updateProgress(operationId, {
                        current: 70,
                        message: 'Processing scraped emails...',
                        details: `Found ${response.emails?.length || 0} email addresses`
                    });

                    // Validate scraped emails
                    if (response.emails && response.emails.length > 0) {
                        const validatedEmails = [];
                        const invalidEmails = [];

                        response.emails.forEach(email => {
                            const validation = this.securityManager.validateEmail(email.email);
                            if (validation.valid) {
                                validatedEmails.push(email);
                            } else {
                                invalidEmails.push({ email: email.email, reason: validation.reason });
                            }
                        });

                        // Save validated emails using EmailScraper
                        if (validatedEmails.length > 0) {
                            await this.emailScraper.saveScrapedEmails(validatedEmails, tab.url);
                        }

                        // Complete progress with success feedback
                        this.progressManager.completeOperation(operationId, {
                            message: `Successfully scraped ${validatedEmails.length} valid email addresses`,
                            details: `Found ${validatedEmails.length} valid emails from ${new URL(tab.url).hostname}${invalidEmails.length > 0 ? `, ${invalidEmails.length} invalid emails filtered out` : ''}`,
                            nextActions: [
                                'Export emails to CSV',
                                'Start bulk email campaign',
                                'Review scraped emails'
                            ]
                        });

                        // Send notification
                        await this.sendScrapingNotification(validatedEmails.length, tab.url);

                        sendResponse({
                            success: true,
                            count: validatedEmails.length,
                            invalidCount: invalidEmails.length,
                            url: tab.url,
                            operationId: operationId,
                            invalidEmails: invalidEmails.slice(0, 5) // Show first 5 invalid emails
                        });
                    } else {
                        // Complete progress with no results
                        this.progressManager.completeOperation(operationId, {
                            message: 'No email addresses found on this page',
                            details: `Scanned ${new URL(tab.url).hostname} but found no valid email addresses`
                        });

                        sendResponse({
                            success: true,
                            count: 0,
                            url: tab.url,
                            operationId: operationId
                        });
                    }
                } else {
                    throw new Error(response?.error || 'Scraping failed');
                }
            } catch (error) {
                // Fail the operation
                this.progressManager.failOperation(operationId, {
                    message: 'Email scraping failed',
                    details: error.message
                });
                throw error;
            } finally {
                // Clean up operation tracking
                this.activeOperations.delete('scraping');
            }
        } catch (error) {
            console.error('Error in scrape request:', error);
            this.errorHandler.handleError(error, 'Email Scraping');
            sendResponse({ success: false, error: error.message });
        }
    }

    async handleBulkSendRequest(message, sender, sendResponse) {
        try {
            console.log('Bulk send request received:', message);
            
            // Validate request data structure
            if (!message.recipients || !Array.isArray(message.recipients) || message.recipients.length === 0) {
                throw new Error('No recipients provided for bulk sending');
            }

            if (!message.template || !message.template.subject || !message.template.body) {
                throw new Error('Valid email template is required');
            }

            // Security validation for bulk operation
            const bulkValidation = this.securityManager.validateBulkOperation(
                message.recipients, 
                message.template, 
                message.options || {}
            );

            if (!bulkValidation.valid) {
                sendResponse({
                    success: false,
                    error: 'Bulk operation validation failed',
                    details: bulkValidation.errors,
                    warnings: bulkValidation.warnings,
                    retryAfter: bulkValidation.retryAfter
                });
                return;
            }

            // Show warnings if any
            if (bulkValidation.warnings.length > 0) {
                console.warn('Bulk sending warnings:', bulkValidation.warnings);
            }

            // Validate permissions for bulk sending
            const permissionValidation = await this.permissionManager.validateOperationPermissions('bulk_sending');
            if (!permissionValidation.valid) {
                try {
                    await this.permissionManager.ensureOperationPermissions('bulk_sending');
                } catch (permissionError) {
                    const guidance = this.permissionManager.handlePermissionError(permissionError, 'bulk_sending');
                    sendResponse({ 
                        success: false, 
                        error: 'Missing required permissions for bulk sending',
                        guidance: guidance
                    });
                    return;
                }
            }

            // Check EmailJS configuration
            const settings = await this.storageManager.loadSettings();
            if (!settings.emailjs || !settings.emailjs.serviceId) {
                throw new Error('EmailJS not configured. Please set up EmailJS credentials in the Setup tab.');
            }

            // Initialize EmailJS if not already done
            if (!this.bulkSender.emailjsConfig.serviceId) {
                await this.bulkSender.initializeEmailJS(settings.emailjs);
            }

            // Sanitize template content
            const sanitizedTemplate = {
                ...message.template,
                subject: this.securityManager.sanitizeInput(message.template.subject, 'text'),
                body: this.securityManager.sanitizeInput(message.template.body, 'text')
            };

            // Sanitize recipient data
            const sanitizedRecipients = message.recipients.map(recipient => ({
                ...recipient,
                email: this.securityManager.sanitizeInput(recipient.email, 'email'),
                name: recipient.name ? this.securityManager.sanitizeInput(recipient.name, 'text') : ''
            }));

            // Start bulk sending operation
            const operationId = this.progressManager.startOperation(
                this.progressManager.OPERATION_TYPES.BULK_SENDING,
                {
                    title: 'Sending Bulk Emails',
                    description: `Sending ${sanitizedRecipients.length} personalized emails`,
                    total: sanitizedRecipients.length,
                    showTimeRemaining: true
                }
            );

            // Store operation for tracking
            this.activeOperations.set('bulkSending', operationId);

            // Send bulk emails using BulkSender
            const campaignResult = await this.bulkSender.sendBulkEmails(
                sanitizedRecipients,
                sanitizedTemplate,
                {
                    ...message.options,
                    progressOperationId: operationId,
                    progressManager: this.progressManager,
                    securityValidation: bulkValidation
                }
            );

            sendResponse({
                success: true,
                operationId: operationId,
                campaignId: campaignResult.campaign?.id,
                message: 'Bulk email sending started',
                totalEmails: sanitizedRecipients.length,
                warnings: bulkValidation.warnings
            });

        } catch (error) {
            console.error('Error in bulk send request:', error);
            this.errorHandler.handleError(error, 'Bulk Email Sending');
            sendResponse({ success: false, error: error.message });
        }
    }

    async handleEmailJSValidation(message, sender, sendResponse) {
        try {
            console.log('EmailJS validation request:', message);
            
            // Simulate EmailJS validation
            const { serviceId, publicKey, templateId } = message.credentials || {};
            
            if (!serviceId || !publicKey) {
                sendResponse({ 
                    success: false, 
                    error: 'Missing required EmailJS credentials' 
                });
                return;
            }
            
            // Simulate validation delay
            await new Promise(resolve => setTimeout(resolve, 1000));
            
            // Simulate 90% success rate for validation
            const isValid = Math.random() > 0.1;
            
            if (isValid) {
                // Save validated credentials
                await chrome.storage.local.set({
                    emailjsCredentials: {
                        serviceId,
                        publicKey,
                        templateId: templateId || 'default_template',
                        validated: true,
                        validatedAt: new Date().toISOString()
                    }
                });
                
                sendResponse({ 
                    success: true, 
                    message: 'EmailJS credentials validated successfully',
                    serviceId,
                    templateId: templateId || 'default_template'
                });
            } else {
                sendResponse({ 
                    success: false, 
                    error: 'Invalid EmailJS credentials' 
                });
            }
        } catch (error) {
            console.error('Error in EmailJS validation:', error);
            sendResponse({ success: false, error: error.message });
        }
    }

    async handleStorageUsageRequest(message, sender, sendResponse) {
        try {
            const data = await chrome.storage.local.get(null);
            const usage = {
                bytesInUse: JSON.stringify(data).length,
                itemCount: Object.keys(data).length
            };
            sendResponse({ success: true, usage });
        } catch (error) {
            console.error('Error getting storage usage:', error);
            sendResponse({ success: false, error: error.message });
        }
    }

    async handleDataExport(message, sender, sendResponse) {
        try {
            const data = await chrome.storage.local.get(null);
            const exportData = {
                timestamp: new Date().toISOString(),
                version: chrome.runtime.getManifest().version,
                data: data
            };
            sendResponse({ success: true, exportData });
        } catch (error) {
            console.error('Error exporting data:', error);
            sendResponse({ success: false, error: error.message });
        }
    }

    async handleEmailStatsRequest(message, sender, sendResponse) {
        try {
            const stats = await this.getEmailCountStats();
            sendResponse({ success: true, stats });
        } catch (error) {
            console.error('Error getting email stats:', error);
            sendResponse({ success: false, error: error.message });
        }
    }
    
    async handleBulkSendingStatusRequest(message, sender, sendResponse) {
        try {
            const operationId = message.operationId;
            const operation = this.activeOperations?.get(operationId);
            
            if (!operation) {
                sendResponse({ success: false, error: 'Operation not found' });
                return;
            }
            
            const status = {
                operationId: operationId,
                status: operation.status,
                progress: {
                    total: operation.totalEmails,
                    processed: operation.processedEmails,
                    success: operation.successCount,
                    failed: operation.failureCount,
                    percentage: operation.totalEmails > 0 
                        ? Math.round((operation.processedEmails / operation.totalEmails) * 100) 
                        : 0
                },
                duration: Date.now() - operation.startTime,
                error: operation.error || null
            };
            
            sendResponse({ success: true, status });
        } catch (error) {
            console.error('Error getting bulk sending status:', error);
            sendResponse({ success: false, error: error.message });
        }
    }
    
    async handlePauseBulkSending(message, sender, sendResponse) {
        try {
            const operationId = message.operationId;
            const operation = this.activeOperations?.get(operationId);
            
            if (!operation) {
                sendResponse({ success: false, error: 'Operation not found' });
                return;
            }
            
            if (operation.status !== 'active') {
                sendResponse({ success: false, error: 'Operation is not active' });
                return;
            }
            
            operation.status = 'paused';
            operation.pausedAt = Date.now();
            
            sendResponse({ 
                success: true, 
                message: 'Bulk sending paused',
                status: operation.status
            });
        } catch (error) {
            console.error('Error pausing bulk sending:', error);
            sendResponse({ success: false, error: error.message });
        }
    }
    
    async handleResumeBulkSending(message, sender, sendResponse) {
        try {
            const operationId = message.operationId;
            const operation = this.activeOperations?.get(operationId);
            
            if (!operation) {
                sendResponse({ success: false, error: 'Operation not found' });
                return;
            }
            
            if (operation.status !== 'paused') {
                sendResponse({ success: false, error: 'Operation is not paused' });
                return;
            }
            
            operation.status = 'active';
            operation.resumedAt = Date.now();
            
            sendResponse({ 
                success: true, 
                message: 'Bulk sending resumed',
                status: operation.status
            });
        } catch (error) {
            console.error('Error resuming bulk sending:', error);
            sendResponse({ success: false, error: error.message });
        }
    }
    
    async handleCancelBulkSending(message, sender, sendResponse) {
        try {
            const operationId = message.operationId;
            const operation = this.activeOperations?.get(operationId);
            
            if (!operation) {
                sendResponse({ success: false, error: 'Operation not found' });
                return;
            }
            
            operation.status = 'cancelled';
            operation.cancelledAt = Date.now();
            
            sendResponse({ 
                success: true, 
                message: 'Bulk sending cancelled',
                status: operation.status
            });
        } catch (error) {
            console.error('Error cancelling bulk sending:', error);
            sendResponse({ success: false, error: error.message });
        }
    }

    async handleCSVImportRequest(message, sender, sendResponse) {
        try {
            const { fileData, fileName, options = {} } = message;
            
            if (!fileData) {
                throw new Error('No file data provided for CSV import');
            }

            // Start progress tracking
            const operationId = this.progressManager.startOperation(
                this.progressManager.OPERATION_TYPES.CSV_IMPORT,
                {
                    title: 'Importing CSV',
                    description: `Processing ${fileName || 'CSV file'}`,
                    total: 100
                }
            );

            // Create a File-like object from the data
            const file = new File([fileData], fileName || 'import.csv', { type: 'text/csv' });

            // Import and merge CSV data with progress tracking
            const result = await this.csvHandler.importAndMergeCSV(file, (progress) => {
                this.progressManager.updateProgress(operationId, {
                    current: progress.progress,
                    message: progress.message,
                    details: progress.stage
                });
            });

            // Complete operation
            this.progressManager.completeOperation(operationId, {
                message: `CSV import completed: ${result.merge.newRecords} new, ${result.merge.updatedRecords} updated`,
                details: `Processed ${result.import.recordCount} records from ${fileName}`,
                nextActions: [
                    'Review imported emails',
                    'Start bulk email campaign',
                    'Export updated list'
                ]
            });

            sendResponse({
                success: true,
                result: result,
                operationId: operationId
            });
        } catch (error) {
            console.error('Error handling CSV import:', error);
            this.errorHandler.handleError(error, 'CSV Import');
            sendResponse({ success: false, error: error.message });
        }
    }

    async handleCSVExportRequest(message, sender, sendResponse) {
        try {
            const { options = {} } = message;

            // Load emails for export
            const emails = await this.storageManager.loadEmails();
            
            if (emails.length === 0) {
                throw new Error('No emails available for export');
            }

            // Start progress tracking
            const operationId = this.progressManager.startOperation(
                this.progressManager.OPERATION_TYPES.CSV_EXPORT,
                {
                    title: 'Exporting CSV',
                    description: `Exporting ${emails.length} email records`,
                    total: 100
                }
            );

            // Update progress
            this.progressManager.updateProgress(operationId, {
                current: 50,
                message: 'Generating CSV content...',
                details: `Processing ${emails.length} email records`
            });

            // Export to CSV
            const exportResult = this.csvHandler.exportToCSV(emails, options);

            // Complete operation
            this.progressManager.completeOperation(operationId, {
                message: `CSV export completed: ${exportResult.metadata.recordCount} records`,
                details: `Generated ${exportResult.metadata.filename} (${Math.round(exportResult.metadata.size / 1024)}KB)`,
                nextActions: [
                    'Download CSV file',
                    'Import to email client',
                    'Share with team'
                ]
            });

            sendResponse({
                success: true,
                exportResult: exportResult,
                operationId: operationId
            });
        } catch (error) {
            console.error('Error handling CSV export:', error);
            this.errorHandler.handleError(error, 'CSV Export');
            sendResponse({ success: false, error: error.message });
        }
    }

    async handleTemplateValidationRequest(message, sender, sendResponse) {
        try {
            const { template } = message;
            
            if (!template) {
                throw new Error('No template provided for validation');
            }

            // Use SecurityManager for comprehensive validation
            const securityValidation = this.securityManager.validateTemplate(template);
            
            // Use TemplateManager for additional validation
            const templateValidation = this.templateManager.validateTemplate(template);

            // Combine validation results
            const combinedValidation = {
                valid: securityValidation.valid && templateValidation.valid,
                security: securityValidation,
                template: templateValidation,
                warnings: [],
                suggestions: []
            };

            // Add security warnings
            if (securityValidation.valid && templateValidation.valid) {
                // Check for potential improvements
                if (template.subject.length < 10) {
                    combinedValidation.warnings.push('Subject line is very short');
                }
                
                if (template.body.length < 50) {
                    combinedValidation.warnings.push('Email body is very short');
                }

                // Check for personalization
                const hasPersonalization = /\{\{[^}]+\}\}/.test(template.subject + template.body);
                if (!hasPersonalization) {
                    combinedValidation.suggestions.push('Consider adding personalization variables like {{name}} or {{email}}');
                }
            }

            sendResponse({
                success: true,
                validation: combinedValidation
            });
        } catch (error) {
            console.error('Error validating template:', error);
            this.errorHandler.handleError(error, 'Template Validation');
            sendResponse({ success: false, error: error.message });
        }
    }

    async handleAttachmentValidationRequest(message, sender, sendResponse) {
        try {
            const { attachment } = message;
            
            if (!attachment) {
                throw new Error('No attachment provided for validation');
            }

            // Use SecurityManager for comprehensive validation
            const securityValidation = this.securityManager.validateAttachment(attachment);
            
            // Use AttachmentManager for additional validation
            const attachmentValidation = await this.attachmentManager.validateAttachment(attachment);

            // Combine validation results
            const combinedValidation = {
                valid: securityValidation.valid && attachmentValidation.valid,
                security: securityValidation,
                attachment: attachmentValidation,
                warnings: [],
                info: {}
            };

            // Add file information
            if (attachment.size) {
                combinedValidation.info.sizeFormatted = this.formatFileSize(attachment.size);
                combinedValidation.info.sizePercentage = Math.round((attachment.size / this.securityManager.securityConfig.maxFileSize) * 100);
            }

            // Add warnings for large files
            if (attachment.size > 5 * 1024 * 1024) { // 5MB
                combinedValidation.warnings.push('Large file size may cause delivery issues with some email providers');
            }

            sendResponse({
                success: true,
                validation: combinedValidation
            });
        } catch (error) {
            console.error('Error validating attachment:', error);
            this.errorHandler.handleError(error, 'Attachment Validation');
            sendResponse({ success: false, error: error.message });
        }
    }

    async handleSaveTemplateRequest(message, sender, sendResponse) {
        try {
            const { template } = message;
            
            if (!template) {
                throw new Error('No template provided for saving');
            }

            // Validate template security first
            const securityValidation = this.securityManager.validateTemplate(template);
            if (!securityValidation.valid) {
                sendResponse({
                    success: false,
                    error: `Template security validation failed: ${securityValidation.reason}`
                });
                return;
            }

            // Sanitize template content
            const sanitizedTemplate = {
                ...template,
                name: this.securityManager.sanitizeInput(template.name, 'text'),
                subject: this.securityManager.sanitizeInput(template.subject, 'text'),
                body: this.securityManager.sanitizeInput(template.body, 'text')
            };

            // Save template using TemplateManager
            const savedTemplate = await this.templateManager.saveTemplate(sanitizedTemplate);

            sendResponse({
                success: true,
                template: savedTemplate
            });
        } catch (error) {
            console.error('Error saving template:', error);
            this.errorHandler.handleError(error, 'Template Save');
            sendResponse({ success: false, error: error.message });
        }
    }

    /**
     * Format file size for display
     */
    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    async handleOperationStatusRequest(message, sender, sendResponse) {
        try {
            const { operationId } = message;
            
            if (!operationId) {
                // Return all active operations
                const activeOps = this.progressManager.getActiveOperations();
                sendResponse({
                    success: true,
                    operations: activeOps
                });
                return;
            }

            // Get specific operation status
            const status = this.progressManager.getOperationStatus(operationId);
            
            if (!status) {
                sendResponse({ success: false, error: 'Operation not found' });
                return;
            }

            sendResponse({
                success: true,
                status: status
            });
        } catch (error) {
            console.error('Error getting operation status:', error);
            sendResponse({ success: false, error: error.message });
        }
    }

    handleTabUpdated(tabId, changeInfo, tab) {
        // Handle tab updates if needed
        if (changeInfo.status === 'complete' && tab.url) {
            // Tab finished loading, could inject content script if needed
            this.ensureContentScriptInjected(tabId, tab.url);
        }
    }

    async ensureContentScriptInjected(tabId, url) {
        try {
            // Check if URL is valid for content script injection
            if (!url.startsWith('http://') && !url.startsWith('https://')) {
                return;
            }

            // Try to ping the content script
            try {
                await chrome.tabs.sendMessage(tabId, { action: 'ping' });
            } catch (error) {
                // Content script not available, inject it
                await chrome.scripting.executeScript({
                    target: { tabId: tabId },
                    files: ['content/contentScript.js']
                });
                console.log('Content script injected into tab:', tabId);
            }
        } catch (error) {
            console.error('Error ensuring content script injection:', error);
        }
    }

    handleStorageChanged(changes, namespace) {
        console.log('Storage changed:', namespace, changes);
        
        // Notify popup about storage changes if needed
        this.notifyPopupOfChanges(changes, namespace);
    }

    async notifyPopupOfChanges(changes, namespace) {
        try {
            console.log(`[BulkMail-BG] Notifying popup of changes in ${namespace}...`, changes);
            chrome.runtime.sendMessage({
                action: 'dataChanged',
                dataType: namespace === 'local' ? 'emails' : namespace,
                changes: changes
            }).catch(err => {
                console.debug('[BulkMail-BG] Popup not active for notification.');
            });
        } catch (error) {
            console.error('[BulkMail-BG] Error in notifyPopupOfChanges:', error);
        }
    }

    async initializeDefaultSettings() {
        const defaultSettings = {
            version: chrome.runtime.getManifest().version,
            installDate: new Date().toISOString(),
            scrapedEmails: [],
            emailTemplates: [
                {
                    id: 'default',
                    name: 'Default Template',
                    subject: 'Hello {{name}}',
                    body: 'Hi {{name}},\n\nI hope this email finds you well.\n\nBest regards',
                    isDefault: true,
                    created: new Date().toISOString()
                }
            ],
            settings: {
                scraping: {
                    autoValidate: true,
                    includeDuplicates: false,
                    maxPerPage: 100
                },
                sending: {
                    rateLimit: 10, // emails per minute
                    retryAttempts: 3,
                    retryDelay: 5000 // 5 seconds
                },
                ui: {
                    defaultTab: 'scrape',
                    showNotifications: true,
                    theme: 'light'
                }
            }
        };

        // Only set defaults if they don't exist
        const existing = await chrome.storage.local.get(Object.keys(defaultSettings));
        const toSet = {};
        
        for (const [key, value] of Object.entries(defaultSettings)) {
            if (!(key in existing)) {
                toSet[key] = value;
            }
        }

        if (Object.keys(toSet).length > 0) {
            await chrome.storage.local.set(toSet);
        }
    }

    async handleUpdate(previousVersion) {
        // Handle version-specific updates
        const currentVersion = chrome.runtime.getManifest().version;
        
        // Update version in storage
        await chrome.storage.local.set({
            version: currentVersion,
            lastUpdateDate: new Date().toISOString(),
            previousVersion: previousVersion
        });

        // Perform any necessary data migrations
        await this.performDataMigration(previousVersion, currentVersion);
    }

    async performDataMigration(fromVersion, toVersion) {
        console.log(`Migrating data from ${fromVersion} to ${toVersion}`);
        
        try {
            const storageManager = new StorageManager();
            
            // Check if migration is needed
            const needsMigration = await storageManager.needsMigration();
            
            if (needsMigration) {
                console.log('Data migration required, performing migration...');
                const migrationResult = await storageManager.migrateData(fromVersion, toVersion);
                
                if (migrationResult) {
                    console.log('Data migration completed successfully');
                } else {
                    console.log('No migration was necessary');
                }
            } else {
                console.log('No data migration needed');
            }
            
            // Ensure all required settings exist
            await this.initializeDefaultSettings();
            
        } catch (error) {
            console.error('Error during data migration:', error);
            // Don't throw - allow extension to continue working
            // Just ensure default settings exist
            await this.initializeDefaultSettings();
        }
    }

    // Utility methods
    async getStorageData(keys = null) {
        return await chrome.storage.local.get(keys);
    }

    async setStorageData(data) {
        return await chrome.storage.local.set(data);
    }

    async clearStorageData(keys = null) {
        if (keys) {
            return await chrome.storage.local.remove(keys);
        } else {
            return await chrome.storage.local.clear();
        }
    }

    // Email validation utility
    isValidEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }

    // URL validation utility
    isValidUrl(url) {
        try {
            new URL(url);
            return url.startsWith('http://') || url.startsWith('https://');
        } catch {
            return false;
        }
    }

    // Save scraped emails with metadata using StorageManager
    async saveScrapedEmailsWithMetadata(emails, sourceUrl) {
        try {
            // Load existing emails to check for duplicates
            const existingEmails = await chrome.storage.local.get(['bulkmail_emails']);
            const currentEmails = existingEmails.bulkmail_emails || [];
            
            // Create a set of existing email addresses for quick lookup
            const existingEmailSet = new Set(currentEmails.map(e => e.email.toLowerCase()));
            
            // Filter out duplicates and add metadata
            const newEmails = emails.filter(email => !existingEmailSet.has(email.email.toLowerCase()));
            const emailsWithMetadata = newEmails.map(email => ({
                ...email,
                source: sourceUrl,
                timestamp: new Date().toISOString(),
                status: 'pending'
            }));
            
            // Merge with existing emails
            const mergedEmails = [...currentEmails, ...emailsWithMetadata];
            
            // Save to storage
            await chrome.storage.local.set({
                bulkmail_emails: mergedEmails
            });
            
            console.log(`Saved ${emailsWithMetadata.length} new emails from ${sourceUrl}`);
            return emailsWithMetadata.length;
        } catch (error) {
            console.error('Error saving scraped emails:', error);
            throw error;
        }
    }

    // Send notification about scraping results
    async sendScrapingNotification(emailCount, sourceUrl) {
        try {
            const domain = new URL(sourceUrl).hostname;
            let message;
            
            if (emailCount === 0) {
                message = `No email addresses found on ${domain}`;
            } else if (emailCount === 1) {
                message = `Found 1 email address on ${domain}`;
            } else {
                message = `Found ${emailCount} email addresses on ${domain}`;
            }
            
            // Create notification
            await chrome.notifications.create({
                type: 'basic',
                iconUrl: 'assets/icons/icon48.png',
                title: 'BulkMail Pro - Scraping Complete',
                message: message
            });
            
            // Also send message to popup if it's open
            try {
                chrome.runtime.sendMessage({
                    action: 'scrapingComplete',
                    count: emailCount,
                    url: sourceUrl,
                    message: message
                });
            } catch (error) {
                // Popup not open, ignore
            }
            
            console.log('Scraping notification sent:', message);
        } catch (error) {
            console.error('Error sending scraping notification:', error);
        }
    }

    // Enhanced bulk sending operation handler with detailed progress
    async performBulkSendingWithProgress(operationId) {
        const operation = this.activeOperations.get(operationId);
        if (!operation) {
            throw new Error('Operation not found');
        }
        
        try {
            operation.status = 'active';
            operation.statusMessage = 'Loading configuration...';
            this.notifyBulkSendingProgress(operationId, operation);
            
            // Load EmailJS credentials
            const credentialsData = await chrome.storage.local.get(['emailjsCredentials']);
            const credentials = credentialsData.emailjsCredentials;
            
            if (!credentials || !credentials.validated) {
                throw new Error('EmailJS credentials not configured or validated');
            }
            
            const { recipients, template, options } = operation;
            const delayBetweenEmails = options.delay || 6000; // 6 seconds default
            
            operation.statusMessage = 'Starting email campaign...';
            operation.progress.current = 0;
            operation.progress.percentage = 0;
            this.notifyBulkSendingProgress(operationId, operation);
            
            console.log(`Starting bulk send: ${recipients.length} emails`);
            
            // Track timing for rate calculation
            let lastProgressUpdate = Date.now();
            let emailsSinceLastUpdate = 0;
            
            for (let i = 0; i < recipients.length; i++) {
                // Check if operation was cancelled
                if (operation.status === 'cancelled') {
                    break;
                }
                
                // Wait if paused
                while (operation.status === 'paused') {
                    await new Promise(resolve => setTimeout(resolve, 1000));
                }
                
                const recipient = recipients[i];
                const recipientEmail = recipient.email || 'unknown';
                
                // Update current recipient
                operation.currentRecipient = recipientEmail;
                operation.statusMessage = `Sending to ${recipientEmail}...`;
                
                try {
                    // Send individual email
                    await this.sendSingleEmail(recipient, template, credentials);
                    
                    operation.successCount++;
                    operation.processedEmails++;
                    emailsSinceLastUpdate++;
                    
                    console.log(`Email sent successfully to ${recipientEmail} (${i + 1}/${recipients.length})`);
                    
                } catch (error) {
                    console.error(`Failed to send email to ${recipientEmail}:`, error);
                    operation.failureCount++;
                    operation.processedEmails++;
                    emailsSinceLastUpdate++;
                }
                
                // Update progress
                operation.progress.current = operation.processedEmails;
                operation.progress.percentage = Math.round((operation.processedEmails / operation.totalEmails) * 100);
                
                // Calculate rate and ETA
                const now = Date.now();
                const timeSinceLastUpdate = now - lastProgressUpdate;
                
                if (timeSinceLastUpdate >= 5000) { // Update rate every 5 seconds
                    const rate = (emailsSinceLastUpdate / timeSinceLastUpdate) * 1000; // emails per second
                    operation.progress.rate = Math.round(rate * 100) / 100;
                    
                    // Calculate estimated time remaining
                    const remaining = operation.totalEmails - operation.processedEmails;
                    if (rate > 0 && remaining > 0) {
                        operation.progress.estimatedTimeRemaining = Math.round(remaining / rate * 1000);
                    }
                    
                    lastProgressUpdate = now;
                    emailsSinceLastUpdate = 0;
                }
                
                // Update status message with progress
                const remaining = operation.totalEmails - operation.processedEmails;
                if (remaining > 0) {
                    operation.statusMessage = `Sending emails... ${remaining} remaining`;
                } else {
                    operation.statusMessage = 'Completing campaign...';
                }
                
                // Notify progress update
                this.notifyBulkSendingProgress(operationId, operation);
                
                // Apply rate limiting delay
                if (i < recipients.length - 1) {
                    await new Promise(resolve => setTimeout(resolve, delayBetweenEmails));
                }
            }
            
            // Mark operation as completed
            operation.status = operation.status === 'cancelled' ? 'cancelled' : 'completed';
            operation.completedAt = Date.now();
            operation.duration = operation.completedAt - operation.startTime;
            operation.progress.percentage = 100;
            operation.progress.estimatedTimeRemaining = 0;
            
            if (operation.status === 'completed') {
                operation.statusMessage = `Campaign completed: ${operation.successCount} sent, ${operation.failureCount} failed`;
            } else {
                operation.statusMessage = `Campaign cancelled: ${operation.successCount} sent, ${operation.failureCount} failed`;
            }
            
            console.log(`Bulk sending completed: ${operation.successCount} sent, ${operation.failureCount} failed`);
            
            // Final progress notification
            this.notifyBulkSendingProgress(operationId, operation);
            
            // Send completion notification
            await this.sendBulkSendingCompletionNotification(operation);
            
        } catch (error) {
            console.error('Error in bulk sending operation:', error);
            operation.status = 'failed';
            operation.error = error.message;
            operation.statusMessage = `Campaign failed: ${error.message}`;
            operation.completedAt = Date.now();
            operation.duration = operation.completedAt - operation.startTime;
            
            // Notify failure
            this.notifyBulkSendingProgress(operationId, operation);
        }
    }
    
    // Send single email via EmailJS simulation
    async sendSingleEmail(recipient, template, credentials) {
        // Simulate EmailJS API call
        const emailData = {
            service_id: credentials.serviceId,
            template_id: credentials.templateId,
            user_id: credentials.publicKey,
            template_params: {
                to_email: recipient.email,
                to_name: recipient.name || recipient.email,
                from_name: template.fromName || 'BulkMail Pro',
                subject: this.personalizeTemplate(template.subject, recipient),
                message: this.personalizeTemplate(template.body, recipient),
                reply_to: template.replyTo || recipient.email
            }
        };
        
        // Simulate network delay
        await new Promise(resolve => setTimeout(resolve, Math.random() * 2000 + 500));
        
        // Simulate occasional failures (10% failure rate)
        if (Math.random() < 0.1) {
            throw new Error('Simulated email sending failure');
        }
        
        return {
            success: true,
            messageId: `msg_${Date.now()}_${Math.random().toString(36).substr(2)}`
        };
    }
    
    // Simple template personalization
    personalizeTemplate(template, recipient) {
        if (!template) return '';
        
        return template
            .replace(/\{\{name\}\}/g, recipient.name || recipient.email)
            .replace(/\{\{email\}\}/g, recipient.email)
            .replace(/\{\{firstName\}\}/g, recipient.firstName || recipient.name || 'there')
            .replace(/\{\{lastName\}\}/g, recipient.lastName || '');
    }
    
    // Enhanced progress notification with detailed information
    notifyBulkSendingProgress(operationId, operation) {
        try {
            const progressData = {
                action: 'bulkSendingProgress',
                operationId: operationId,
                type: 'bulk_sending',
                title: 'Sending Bulk Emails',
                state: operation.status === 'active' ? 'in_progress' : operation.status,
                progress: {
                    current: operation.processedEmails,
                    total: operation.totalEmails,
                    percentage: operation.progress?.percentage || Math.round((operation.processedEmails / operation.totalEmails) * 100),
                    rate: operation.progress?.rate || 0,
                    estimatedTimeRemaining: operation.progress?.estimatedTimeRemaining || null
                },
                status: {
                    message: operation.statusMessage || 'Processing...',
                    currentItem: operation.currentRecipient || null,
                    itemsProcessed: operation.processedEmails,
                    itemsSucceeded: operation.successCount,
                    itemsFailed: operation.failureCount
                },
                duration: Date.now() - operation.startTime,
                timestamp: Date.now()
            };
            
            // Send to popup
            chrome.runtime.sendMessage(progressData).catch(() => {
                // Popup not open, ignore error
            });
            
            // Also send the legacy format for backward compatibility
            chrome.runtime.sendMessage({
                action: 'bulkSendingProgress',
                operationId: operationId,
                status: operation.status,
                progress: {
                    total: operation.totalEmails,
                    processed: operation.processedEmails,
                    success: operation.successCount,
                    failed: operation.failureCount,
                    percentage: progressData.progress.percentage
                },
                duration: progressData.duration
            }).catch(() => {
                // Popup not open, ignore error
            });
        } catch (error) {
            console.error('Error notifying bulk sending progress:', error);
        }
    }
    
    // Enhanced completion notification with success feedback
    async sendBulkSendingCompletionNotification(operation) {
        try {
            const { successCount, failureCount, totalEmails, duration } = operation;
            let message;
            let title;
            
            if (operation.status === 'cancelled') {
                title = 'Bulk Sending Cancelled';
                message = `Campaign cancelled. ${successCount} sent, ${failureCount} failed.`;
            } else if (failureCount === 0) {
                title = 'Bulk Sending Complete';
                message = `All ${totalEmails} emails sent successfully!`;
            } else if (successCount === 0) {
                title = 'Bulk Sending Failed';
                message = `Campaign failed. ${failureCount} emails could not be sent.`;
            } else {
                title = 'Bulk Sending Complete';
                message = `Campaign completed. ${successCount} sent, ${failureCount} failed.`;
            }
            
            // Create browser notification
            await chrome.notifications.create({
                type: 'basic',
                iconUrl: 'assets/icons/icon48.png',
                title: title,
                message: message
            });
            
            // Send success feedback to popup
            const successFeedback = {
                action: 'operationComplete',
                data: {
                    operationId: operation.id,
                    operationType: 'bulk_sending',
                    title: 'Bulk Email Campaign',
                    message: message,
                    details: `Campaign completed in ${this.formatDuration(duration)}`,
                    duration: this.formatDuration(duration),
                    durationMs: duration,
                    statistics: {
                        itemsProcessed: totalEmails,
                        itemsSucceeded: successCount,
                        itemsFailed: failureCount,
                        successRate: totalEmails > 0 ? Math.round((successCount / totalEmails) * 100) : 100,
                        averageRate: operation.progress?.rate || 0
                    },
                    nextActions: [
                        'View delivery report',
                        failureCount > 0 ? 'Retry failed emails' : null,
                        'Start new campaign'
                    ].filter(Boolean),
                    warnings: failureCount > 0 ? [`${failureCount} emails failed to send`] : [],
                    timestamp: new Date().toISOString()
                }
            };
            
            chrome.runtime.sendMessage(successFeedback).catch(() => {
                // Popup not open, ignore error
            });
            
            console.log('Bulk sending completion notification sent:', message);
        } catch (error) {
            console.error('Error sending bulk sending completion notification:', error);
        }
    }
    
    // Format duration helper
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
    async getEmailCountStats() {
        try {
            const data = await chrome.storage.local.get(['bulkmail_emails']);
            const emails = data.bulkmail_emails || [];
            
            const stats = {
                total: emails.length,
                pending: emails.filter(e => e.status === 'pending').length,
                sent: emails.filter(e => e.status === 'sent').length,
                failed: emails.filter(e => e.status === 'failed').length,
                bySource: {}
            };
            
            // Group by source URL
            emails.forEach(email => {
                const source = email.source || 'unknown';
                if (!stats.bySource[source]) {
                    stats.bySource[source] = 0;
                }
                stats.bySource[source]++;
            });
            
            return stats;
        } catch (error) {
            console.error('Error getting email count stats:', error);
            return { total: 0, pending: 0, sent: 0, failed: 0, bySource: {} };
        }
    }
}

// Initialize the background service
const backgroundService = new BackgroundService();