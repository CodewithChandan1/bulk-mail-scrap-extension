/**
 * StorageManager - Handles all Chrome storage operations for BulkMail Pro
 * Manages emails, settings, templates, and provides backup/restore functionality
 */
class StorageManager {
  constructor() {
    this.STORAGE_KEYS = {
      EMAILS: 'bulkmail_emails',
      SETTINGS: 'bulkmail_settings',
      TEMPLATES: 'bulkmail_templates',
      ATTACHMENTS: 'bulkmail_attachments',
      CAMPAIGNS: 'bulkmail_campaigns',
      BACKUP: 'bulkmail_backup'
    };

    this.DEFAULT_SETTINGS = {
      emailjs: {
        serviceId: '',
        templateId: '',
        publicKey: '',
        privateKey: ''
      },
      sending: {
        rateLimit: 10, // emails per minute
        retryAttempts: 3,
        retryDelay: 5000 // milliseconds
      },
      scraping: {
        autoValidate: true,
        includeDuplicates: false,
        maxPerPage: 100
      },
      ui: {
        defaultTab: 'scrape',
        showNotifications: true,
        theme: 'light'
      }
    };
  }

  /**
   * Save emails to Chrome storage with validation
   * @param {Array} emails - Array of email objects
   * @returns {Promise<boolean>} Success status
   */
  async saveEmails(emails) {
    try {
      if (!Array.isArray(emails)) {
        throw new Error('Emails must be an array');
      }

      // Validate email objects
      const validatedEmails = emails.map(email => this._validateEmailObject(email));
      
      // Get existing emails to merge
      const existingEmails = await this.loadEmails();
      const mergedEmails = this._mergeEmails(existingEmails, validatedEmails);

      await chrome.storage.local.set({
        [this.STORAGE_KEYS.EMAILS]: mergedEmails
      });

      console.log(`Saved ${validatedEmails.length} emails to storage`);
      return true;
    } catch (error) {
      console.error('Error saving emails:', error);
      throw new Error(`Failed to save emails: ${error.message}`);
    }
  }

  /**
   * Load emails from Chrome storage
   * @returns {Promise<Array>} Array of email objects
   */
  async loadEmails() {
    try {
      const result = await chrome.storage.local.get([this.STORAGE_KEYS.EMAILS]);
      const rawEmails = result[this.STORAGE_KEYS.EMAILS] || [];
      
      // Filter out corrupted entries (null, non-objects, missing email field)
      const emails = rawEmails.filter(email => {
        if (!email || typeof email !== 'object') return false;
        if (!email.email || typeof email.email !== 'string') return false;
        return true;
      }).map(email => ({
        id: email.id || this._generateId(),
        email: email.email,
        name: email.name || '',
        source: email.source || '',
        timestamp: email.timestamp || new Date().toISOString(),
        status: email.status || 'pending',
        customFields: email.customFields || {},
        lastSent: email.lastSent || null,
        sendCount: typeof email.sendCount === 'number' ? email.sendCount : 0
      }));
      
      console.log(`Loaded ${emails.length} emails from storage`);
      return emails;
    } catch (error) {
      console.error('Error loading emails:', error);
      throw new Error(`Failed to load emails: ${error.message}`);
    }
  }

  /**
   * Save settings to Chrome storage with validation
   * @param {Object} settings - Settings object
   * @returns {Promise<boolean>} Success status
   */
  async saveSettings(settings) {
    try {
      if (!settings || typeof settings !== 'object') {
        throw new Error('Settings must be an object');
      }

      // Merge with default settings to ensure all required fields exist
      const validatedSettings = this._mergeWithDefaults(settings, this.DEFAULT_SETTINGS);
      
      // Encrypt sensitive data before storage
      const encryptedSettings = this._encryptSensitiveData(validatedSettings);

      await chrome.storage.sync.set({
        [this.STORAGE_KEYS.SETTINGS]: encryptedSettings
      });

      console.log('Settings saved successfully');
      return true;
    } catch (error) {
      console.error('Error saving settings:', error);
      throw new Error(`Failed to save settings: ${error.message}`);
    }
  }

  /**
   * Load settings from Chrome storage
   * @returns {Promise<Object>} Settings object
   */
  async loadSettings() {
    try {
      const result = await chrome.storage.sync.get([this.STORAGE_KEYS.SETTINGS]);
      let settings = result[this.STORAGE_KEYS.SETTINGS];
      
      if (!settings) {
        // Return default settings if none exist
        settings = this.DEFAULT_SETTINGS;
        await this.saveSettings(settings);
      } else {
        // Decrypt sensitive data
        settings = this._decryptSensitiveData(settings);
        // Merge with defaults to handle new settings added in updates
        settings = this._mergeWithDefaults(settings, this.DEFAULT_SETTINGS);
      }

      console.log('Settings loaded successfully');
      return settings;
    } catch (error) {
      console.error('Error loading settings:', error);
      throw new Error(`Failed to load settings: ${error.message}`);
    }
  }

  /**
   * Save email templates to storage
   * @param {Array} templates - Array of template objects
   * @returns {Promise<boolean>} Success status
   */
  async saveTemplates(templates) {
    try {
      if (!Array.isArray(templates)) {
        throw new Error('Templates must be an array');
      }

      const validatedTemplates = templates.map(template => this._validateTemplateObject(template));

      await chrome.storage.local.set({
        [this.STORAGE_KEYS.TEMPLATES]: validatedTemplates
      });

      console.log(`Saved ${validatedTemplates.length} templates to storage`);
      return true;
    } catch (error) {
      console.error('Error saving templates:', error);
      throw new Error(`Failed to save templates: ${error.message}`);
    }
  }

  /**
   * Load email templates from storage
   * @returns {Promise<Array>} Array of template objects
   */
  async loadTemplates() {
    try {
      const result = await chrome.storage.local.get([this.STORAGE_KEYS.TEMPLATES]);
      const templates = result[this.STORAGE_KEYS.TEMPLATES] || [];
      
      console.log(`Loaded ${templates.length} templates from storage`);
      return templates;
    } catch (error) {
      console.error('Error loading templates:', error);
      throw new Error(`Failed to load templates: ${error.message}`);
    }
  }

  /**
   * Clear specific data type from storage
   * @param {string|Array} dataType - Type of data to clear ('emails', 'settings', 'templates', 'all') or array of types
   * @param {boolean} createBackup - Whether to create backup before clearing (default: true)
   * @returns {Promise<boolean>} Success status
   */
  async clearData(dataType, createBackup = true) {
    try {
      // Handle array of data types
      if (Array.isArray(dataType)) {
        const results = [];
        for (const type of dataType) {
          const result = await this.clearData(type, createBackup && dataType.indexOf(type) === 0); // Only backup once
          results.push(result);
        }
        return results.every(result => result === true);
      }

      // Create backup before clearing (unless explicitly disabled)
      if (createBackup) {
        await this.backupData(`pre-clear-${dataType}`, true);
        console.log(`Backup created before clearing ${dataType} data`);
      }

      const keysToRemove = [];
      
      switch (dataType.toLowerCase()) {
        case 'emails':
          keysToRemove.push(this.STORAGE_KEYS.EMAILS);
          break;
        case 'settings':
          keysToRemove.push(this.STORAGE_KEYS.SETTINGS);
          break;
        case 'templates':
          keysToRemove.push(this.STORAGE_KEYS.TEMPLATES);
          break;
        case 'attachments':
          keysToRemove.push(this.STORAGE_KEYS.ATTACHMENTS);
          break;
        case 'campaigns':
          keysToRemove.push(this.STORAGE_KEYS.CAMPAIGNS);
          break;
        case 'all':
          keysToRemove.push(...Object.values(this.STORAGE_KEYS).filter(key => 
            !key.startsWith('bulkmail_backup') // Preserve all backup keys
          ));
          break;
        default:
          throw new Error(`Invalid data type: ${dataType}`);
      }

      // Remove from both local and sync storage
      await chrome.storage.local.remove(keysToRemove);
      await chrome.storage.sync.remove(keysToRemove);

      console.log(`Cleared ${dataType} data from storage`);
      return true;
    } catch (error) {
      console.error('Error clearing data:', error);
      throw new Error(`Failed to clear data: ${error.message}`);
    }
  }

  /**
   * Create backup of all data
   * @param {string} reason - Reason for backup creation (optional)
   * @param {boolean} includeMetadata - Include additional metadata (default: true)
   * @returns {Promise<Object>} Backup data object
   */
  async backupData(reason = 'manual', includeMetadata = true) {
    try {
      const [localData, syncData] = await Promise.all([
        chrome.storage.local.get(null),
        chrome.storage.sync.get(null)
      ]);

      // Filter out existing backup keys to prevent circular references
      const filteredLocalData = {};
      const filteredSyncData = {};
      
      for (const [key, value] of Object.entries(localData)) {
        if (!key.startsWith('bulkmail_backup')) {
          filteredLocalData[key] = value;
        }
      }
      
      for (const [key, value] of Object.entries(syncData)) {
        if (!key.startsWith('bulkmail_backup')) {
          filteredSyncData[key] = value;
        }
      }

      // Calculate data checksums for integrity verification
      const localChecksum = this._calculateChecksum(JSON.stringify(filteredLocalData));
      const syncChecksum = this._calculateChecksum(JSON.stringify(filteredSyncData));

      const backupData = {
        timestamp: new Date().toISOString(),
        version: chrome.runtime.getManifest().version,
        reason: reason,
        local: filteredLocalData,
        sync: filteredSyncData,
        integrity: {
          localChecksum: localChecksum,
          syncChecksum: syncChecksum,
          totalSize: JSON.stringify(filteredLocalData).length + JSON.stringify(filteredSyncData).length
        }
      };

      if (includeMetadata) {
        // Add metadata about the backup
        const usage = await this.getStorageUsage();
        backupData.metadata = {
          emailCount: filteredLocalData[this.STORAGE_KEYS.EMAILS]?.length || 0,
          templateCount: filteredLocalData[this.STORAGE_KEYS.TEMPLATES]?.length || 0,
          hasSettings: !!filteredSyncData[this.STORAGE_KEYS.SETTINGS],
          storageUsage: usage,
          backupSize: JSON.stringify(backupData).length
        };
      }

      // Save backup to storage with rotation (keep last 5 backups)
      await this._rotateBackups(backupData);

      console.log(`Data backup created successfully (reason: ${reason})`);
      return backupData;
    } catch (error) {
      console.error('Error creating backup:', error);
      throw new Error(`Failed to create backup: ${error.message}`);
    }
  }

  /**
   * Restore data from backup
   * @param {Object} backupData - Backup data object
   * @param {boolean} validateIntegrity - Validate data integrity (default: true)
   * @returns {Promise<boolean>} Success status
   */
  async restoreData(backupData, validateIntegrity = true) {
    try {
      if (!backupData || !backupData.local || !backupData.sync) {
        throw new Error('Invalid backup data format');
      }

      // Validate backup data structure and integrity
      this._validateBackupData(backupData);

      if (validateIntegrity && backupData.integrity) {
        // Verify data integrity using checksums
        const localChecksum = this._calculateChecksum(JSON.stringify(backupData.local));
        const syncChecksum = this._calculateChecksum(JSON.stringify(backupData.sync));

        if (localChecksum !== backupData.integrity.localChecksum) {
          throw new Error('Local data integrity check failed - backup may be corrupted');
        }

        if (syncChecksum !== backupData.integrity.syncChecksum) {
          throw new Error('Sync data integrity check failed - backup may be corrupted');
        }

        console.log('Backup integrity verification passed');
      }

      // Create a backup of current data before restore
      await this.backupData('pre-restore', false);

      // Clear existing data first
      await chrome.storage.local.clear();
      await chrome.storage.sync.clear();

      // Restore local storage data
      if (backupData.local && Object.keys(backupData.local).length > 0) {
        await chrome.storage.local.set(backupData.local);
      }

      // Restore sync storage data
      if (backupData.sync && Object.keys(backupData.sync).length > 0) {
        await chrome.storage.sync.set(backupData.sync);
      }

      console.log('Data restored successfully from backup');
      return true;
    } catch (error) {
      console.error('Error restoring data:', error);
      throw new Error(`Failed to restore data: ${error.message}`);
    }
  }

  /**
   * Get storage usage statistics
   * @returns {Promise<Object>} Storage usage information
   */
  async getStorageUsage() {
    try {
      const [localUsage, syncUsage] = await Promise.all([
        chrome.storage.local.getBytesInUse(),
        chrome.storage.sync.getBytesInUse()
      ]);

      const usage = {
        local: {
          used: localUsage,
          quota: chrome.storage.local.QUOTA_BYTES || 5242880, // 5MB default
          percentage: Math.round((localUsage / (chrome.storage.local.QUOTA_BYTES || 5242880)) * 100)
        },
        sync: {
          used: syncUsage,
          quota: chrome.storage.sync.QUOTA_BYTES || 102400, // 100KB default
          percentage: Math.round((syncUsage / (chrome.storage.sync.QUOTA_BYTES || 102400)) * 100)
        }
      };

      return usage;
    } catch (error) {
      console.error('Error getting storage usage:', error);
      throw new Error(`Failed to get storage usage: ${error.message}`);
    }
  }

  /**
   * Manage storage quota and perform cleanup when needed
   * @param {number} warningThreshold - Percentage threshold to trigger warning (default: 80)
   * @param {number} cleanupThreshold - Percentage threshold to trigger cleanup (default: 90)
   * @returns {Promise<Object>} Quota management result
   */
  async manageStorageQuota(warningThreshold = 80, cleanupThreshold = 90) {
    try {
      const usage = await this.getStorageUsage();
      const result = {
        local: { action: 'none', message: 'Storage usage normal' },
        sync: { action: 'none', message: 'Storage usage normal' }
      };

      // Check local storage
      if (usage.local.percentage >= cleanupThreshold) {
        await this._performStorageCleanup('local');
        result.local = { action: 'cleanup', message: `Performed cleanup - was at ${usage.local.percentage}%` };
      } else if (usage.local.percentage >= warningThreshold) {
        result.local = { action: 'warning', message: `Storage usage high: ${usage.local.percentage}%` };
      }

      // Check sync storage
      if (usage.sync.percentage >= cleanupThreshold) {
        await this._performStorageCleanup('sync');
        result.sync = { action: 'cleanup', message: `Performed cleanup - was at ${usage.sync.percentage}%` };
      } else if (usage.sync.percentage >= warningThreshold) {
        result.sync = { action: 'warning', message: `Storage usage high: ${usage.sync.percentage}%` };
      }

      return result;
    } catch (error) {
      console.error('Error managing storage quota:', error);
      throw new Error(`Failed to manage storage quota: ${error.message}`);
    }
  }

  /**
   * Migrate data between extension versions
   * @param {string} fromVersion - Previous version
   * @param {string} toVersion - Current version
   * @returns {Promise<boolean>} Migration success status
   */
  async migrateData(fromVersion, toVersion) {
    try {
      // Auto-detect versions if needed
      if (fromVersion === 'auto-detect') {
        const settings = await this.loadSettings();
        fromVersion = settings._version || '1.0.0';
      }
      
      if (toVersion === 'auto-detect') {
        toVersion = chrome.runtime.getManifest().version;
      }
      
      console.log(`Migrating data from version ${fromVersion} to ${toVersion}`);
      
      // Skip if no migration needed
      if (this._compareVersions(fromVersion, toVersion) >= 0) {
        console.log('No migration needed - versions are equal or target is older');
        return false;
      }
      
      // Create backup before migration
      await this.backupData(`pre-migration-${fromVersion}-to-${toVersion}`, true);

      // Apply version-specific migrations
      const migrations = this._getMigrations();
      let migrationApplied = false;

      for (const migration of migrations) {
        if (this._shouldApplyMigration(migration, fromVersion, toVersion)) {
          console.log(`Applying migration: ${migration.name}`);
          try {
            await migration.migrate();
            migrationApplied = true;
          } catch (migrationError) {
            console.error(`Migration ${migration.name} failed:`, migrationError);
            throw new Error(`Migration ${migration.name} failed: ${migrationError.message}`);
          }
        }
      }

      if (migrationApplied) {
        // Update version in settings
        const settings = await this.loadSettings();
        settings._version = toVersion;
        settings._lastMigration = {
          from: fromVersion,
          to: toVersion,
          timestamp: new Date().toISOString(),
          success: true
        };
        await this.saveSettings(settings);
        console.log(`Data migration completed successfully to version ${toVersion}`);
      } else {
        console.log('No migrations needed for this version range');
      }

      return migrationApplied;
    } catch (error) {
      console.error('Error during data migration:', error);
      
      // Record failed migration
      try {
        const settings = await this.loadSettings();
        settings._lastMigration = {
          from: fromVersion,
          to: toVersion,
          timestamp: new Date().toISOString(),
          success: false,
          error: error.message
        };
        await this.saveSettings(settings);
      } catch (settingsError) {
        console.error('Failed to record migration failure:', settingsError);
      }
      
      throw new Error(`Failed to migrate data: ${error.message}`);
    }
  }

  /**
   * Get data statistics for selective clearing
   * @returns {Promise<Object>} Data statistics
   */
  async getDataStatistics() {
    try {
      const [emails, templates, settings] = await Promise.all([
        this.loadEmails(),
        this.loadTemplates(),
        this.loadSettings()
      ]);

      const usage = await this.getStorageUsage();
      
      return {
        emails: {
          count: emails.length,
          size: JSON.stringify(emails).length,
          lastUpdated: emails.length > 0 ? Math.max(...emails.map(e => new Date(e.timestamp || 0).getTime())) : null
        },
        templates: {
          count: templates.length,
          size: JSON.stringify(templates).length,
          lastUpdated: templates.length > 0 ? Math.max(...templates.map(t => new Date(t.created || 0).getTime())) : null
        },
        settings: {
          exists: !!settings,
          size: JSON.stringify(settings).length,
          hasEmailJS: !!(settings.emailjs && settings.emailjs.serviceId)
        },
        storage: usage,
        backups: (await this.getAvailableBackups()).length
      };
    } catch (error) {
      console.error('Error getting data statistics:', error);
      throw new Error(`Failed to get data statistics: ${error.message}`);
    }
  }

  /**
   * Reset extension to factory defaults
   * @param {Object} options - Reset options
   * @returns {Promise<boolean>} Success status
   */
  async resetToDefaults(options = {}) {
    try {
      const {
        createBackup = true,
        preserveBackups = true,
        resetSettings = true,
        clearEmails = true,
        clearTemplates = true
      } = options;

      // Create backup before reset
      if (createBackup) {
        await this.backupData('pre-factory-reset', true);
        console.log('Backup created before factory reset');
      }

      // Determine what to clear
      const itemsToClear = [];
      if (clearEmails) itemsToClear.push('emails');
      if (clearTemplates) itemsToClear.push('templates');
      if (resetSettings) itemsToClear.push('settings');

      // Clear selected data
      if (itemsToClear.length > 0) {
        await this.clearData(itemsToClear, false); // Don't create another backup
      }

      // Optionally clear backups (except the one we just created)
      if (!preserveBackups) {
        const allData = await chrome.storage.local.get(null);
        const backupKeys = Object.keys(allData).filter(key => 
          key.startsWith('bulkmail_backup_') && 
          !key.includes('pre-factory-reset')
        );
        
        if (backupKeys.length > 0) {
          await chrome.storage.local.remove(backupKeys);
          console.log(`Cleared ${backupKeys.length} old backups`);
        }
      }

      // Initialize default settings
      if (resetSettings) {
        await this.saveSettings(this.DEFAULT_SETTINGS);
        console.log('Default settings restored');
      }

      console.log('Factory reset completed successfully');
      return true;
    } catch (error) {
      console.error('Error during factory reset:', error);
      throw new Error(`Failed to reset to defaults: ${error.message}`);
    }
  }
  async needsMigration() {
    try {
      const currentVersion = chrome.runtime.getManifest().version;
      const settings = await this.loadSettings();
      const storedVersion = settings._version || '1.0.0';

      return this._compareVersions(storedVersion, currentVersion) < 0;
    } catch (error) {
      console.error('Error checking migration status:', error);
      return false;
    }
  }

  /**
   * Get migration history and status
   * @returns {Promise<Object>} Migration history information
   */
  async getMigrationHistory() {
    try {
      const settings = await this.loadSettings();
      const currentVersion = chrome.runtime.getManifest().version;
      const storedVersion = settings._version || '1.0.0';
      
      return {
        currentVersion,
        storedVersion,
        needsMigration: this._compareVersions(storedVersion, currentVersion) < 0,
        lastMigration: settings._lastMigration || null,
        availableMigrations: this._getMigrations().map(m => ({
          name: m.name,
          fromVersion: m.fromVersion,
          toVersion: m.toVersion
        }))
      };
    } catch (error) {
      console.error('Error getting migration history:', error);
      return {
        currentVersion: 'unknown',
        storedVersion: 'unknown',
        needsMigration: false,
        lastMigration: null,
        availableMigrations: [],
        error: error.message
      };
    }
  }

  // Private helper methods

  /**
   * Validate email object structure
   * @private
   */
  _validateEmailObject(email) {
    if (!email || typeof email !== 'object') {
      throw new Error('Email must be an object');
    }

    const requiredFields = ['email'];
    for (const field of requiredFields) {
      if (!email[field]) {
        throw new Error(`Email object missing required field: ${field}`);
      }
    }

    // Normalize email first
    const normalizedEmail = email.email.toLowerCase().trim();

    // Validate email format after normalization
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(normalizedEmail)) {
      throw new Error(`Invalid email format: ${normalizedEmail}`);
    }

    return {
      id: email.id || this._generateId(),
      email: normalizedEmail,
      name: email.name || '',
      source: email.source || '',
      timestamp: email.timestamp || new Date().toISOString(),
      status: email.status || 'pending',
      customFields: email.customFields || {},
      lastSent: email.lastSent || null,
      sendCount: email.sendCount || 0
    };
  }

  /**
   * Validate template object structure
   * @private
   */
  _validateTemplateObject(template) {
    if (!template || typeof template !== 'object') {
      throw new Error('Template must be an object');
    }

    const requiredFields = ['name', 'subject', 'body'];
    for (const field of requiredFields) {
      if (!template[field]) {
        throw new Error(`Template object missing required field: ${field}`);
      }
    }

    return {
      id: template.id || this._generateId(),
      name: template.name.trim(),
      subject: template.subject.trim(),
      body: template.body.trim(),
      variables: template.variables || [],
      created: template.created || new Date().toISOString(),
      lastUsed: template.lastUsed || null,
      isDefault: template.isDefault || false
    };
  }

  /**
   * Merge new emails with existing ones, avoiding duplicates
   * @private
   */
  _mergeEmails(existingEmails, newEmails) {
    const emailMap = new Map();
    
    // Add existing emails to map
    existingEmails.forEach(email => {
      emailMap.set(email.email.toLowerCase(), email);
    });

    // Add new emails, updating existing ones
    newEmails.forEach(email => {
      const key = email.email.toLowerCase();
      if (emailMap.has(key)) {
        // Update existing email with new data
        const existing = emailMap.get(key);
        emailMap.set(key, { ...existing, ...email, id: existing.id });
      } else {
        emailMap.set(key, email);
      }
    });

    return Array.from(emailMap.values());
  }

  /**
   * Merge settings with defaults
   * @private
   */
  _mergeWithDefaults(settings, defaults) {
    const merged = { ...defaults };
    
    for (const key in settings) {
      if (settings[key] === undefined) {
        // Skip undefined values to preserve defaults
        continue;
      } else if (typeof settings[key] === 'object' && !Array.isArray(settings[key]) && settings[key] !== null) {
        merged[key] = this._mergeWithDefaults(settings[key], defaults[key] || {});
      } else {
        merged[key] = settings[key];
      }
    }
    
    return merged;
  }

  /**
   * Encrypt sensitive data with enhanced security
   * @private
   */
  _encryptSensitiveData(settings) {
    try {
      const encrypted = { ...settings };
      
      // Initialize security manager if not available
      if (typeof SecurityManager !== 'undefined' && this.securityManager) {
        // Use SecurityManager for encryption
        if (encrypted.emailjs && encrypted.emailjs.privateKey) {
          encrypted.emailjs.privateKey = this.securityManager.encryptData(encrypted.emailjs.privateKey);
        }
        
        // Encrypt other sensitive fields
        if (encrypted.emailjs && encrypted.emailjs.publicKey) {
          encrypted.emailjs.publicKey = this.securityManager.encryptData(encrypted.emailjs.publicKey);
        }
      } else {
        // Fallback to base64 encoding
        if (encrypted.emailjs && encrypted.emailjs.privateKey) {
          encrypted.emailjs.privateKey = btoa(encrypted.emailjs.privateKey);
        }
        
        if (encrypted.emailjs && encrypted.emailjs.publicKey) {
          encrypted.emailjs.publicKey = btoa(encrypted.emailjs.publicKey);
        }
      }
      
      // Add encryption metadata
      encrypted._encrypted = true;
      encrypted._encryptionVersion = '1.0';
      encrypted._encryptedAt = new Date().toISOString();
      
      return encrypted;
    } catch (error) {
      console.error('Error encrypting sensitive data:', error);
      // Return original data if encryption fails
      return settings;
    }
  }

  /**
   * Decrypt sensitive data with enhanced security
   * @private
   */
  _decryptSensitiveData(settings) {
    try {
      const decrypted = { ...settings };
      
      // Check if data is encrypted
      if (!decrypted._encrypted) {
        return decrypted;
      }
      
      // Initialize security manager if not available
      if (typeof SecurityManager !== 'undefined' && this.securityManager) {
        // Use SecurityManager for decryption
        if (decrypted.emailjs && decrypted.emailjs.privateKey) {
          const decryptedKey = this.securityManager.decryptData(decrypted.emailjs.privateKey);
          decrypted.emailjs.privateKey = decryptedKey || decrypted.emailjs.privateKey;
        }
        
        if (decrypted.emailjs && decrypted.emailjs.publicKey) {
          const decryptedKey = this.securityManager.decryptData(decrypted.emailjs.publicKey);
          decrypted.emailjs.publicKey = decryptedKey || decrypted.emailjs.publicKey;
        }
      } else {
        // Fallback to base64 decoding
        if (decrypted.emailjs && decrypted.emailjs.privateKey) {
          try {
            decrypted.emailjs.privateKey = atob(decrypted.emailjs.privateKey);
          } catch (error) {
            console.warn('Failed to decode private key, using as-is');
          }
        }
        
        if (decrypted.emailjs && decrypted.emailjs.publicKey) {
          try {
            decrypted.emailjs.publicKey = atob(decrypted.emailjs.publicKey);
          } catch (error) {
            console.warn('Failed to decode public key, using as-is');
          }
        }
      }
      
      // Remove encryption metadata
      delete decrypted._encrypted;
      delete decrypted._encryptionVersion;
      delete decrypted._encryptedAt;
      
      return decrypted;
    } catch (error) {
      console.error('Error decrypting sensitive data:', error);
      return settings;
    }
  }

  /**
   * Set security manager for enhanced encryption
   * @param {SecurityManager} securityManager - Security manager instance
   */
  setSecurityManager(securityManager) {
    this.securityManager = securityManager;
    console.log('Security manager set for enhanced encryption');
  }

  /**
   * Validate data integrity
   * @returns {Promise<Object>} Validation result
   */
  async validateDataIntegrity() {
    try {
      const validation = {
        valid: true,
        errors: [],
        warnings: [],
        statistics: {}
      };

      // Load RAW emails directly from storage (bypassing filter in loadEmails)
      // so we can detect corrupted entries
      const rawResult = await chrome.storage.local.get([this.STORAGE_KEYS.EMAILS]);
      const rawEmails = rawResult[this.STORAGE_KEYS.EMAILS] || [];
      const emailValidation = this._validateEmailData(rawEmails);
      validation.errors.push(...emailValidation.errors);
      validation.warnings.push(...emailValidation.warnings);
      validation.statistics.emails = emailValidation.statistics;

      // Load and validate settings
      const settings = await this.loadSettings();
      const settingsValidation = this._validateSettingsData(settings);
      validation.errors.push(...settingsValidation.errors);
      validation.warnings.push(...settingsValidation.warnings);
      validation.statistics.settings = settingsValidation.statistics;

      // Load and validate templates
      const templates = await this.loadTemplates();
      const templatesValidation = this._validateTemplatesData(templates);
      validation.errors.push(...templatesValidation.errors);
      validation.warnings.push(...templatesValidation.warnings);
      validation.statistics.templates = templatesValidation.statistics;

      validation.valid = validation.errors.length === 0;
      
      return validation;
    } catch (error) {
      console.error('Error validating data integrity:', error);
      return {
        valid: false,
        errors: [`Data integrity validation failed: ${error.message}`],
        warnings: [],
        statistics: {}
      };
    }
  }

  /**
   * Validate email data
   * @private
   */
  _validateEmailData(emails) {
    const validation = { errors: [], warnings: [], statistics: {} };
    
    if (!Array.isArray(emails)) {
      validation.errors.push('Email data is not an array');
      return validation;
    }

    let validEmails = 0;
    let invalidEmails = 0;
    const duplicates = new Set();
    const emailSet = new Set();

    emails.forEach((email, index) => {
      if (!email || typeof email !== 'object') {
        validation.errors.push(`Email at index ${index} is not an object`);
        invalidEmails++;
        return;
      }

      if (!email.email || typeof email.email !== 'string') {
        validation.errors.push(`Email at index ${index} missing email field`);
        invalidEmails++;
        return;
      }

      // Check for duplicates
      const emailKey = email.email.toLowerCase();
      if (emailSet.has(emailKey)) {
        duplicates.add(emailKey);
        validation.warnings.push(`Duplicate email found: ${email.email}`);
      } else {
        emailSet.add(emailKey);
      }

      // Validate email format
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email.email)) {
        validation.warnings.push(`Invalid email format: ${email.email}`);
      }

      // Validate sendCount field
      if (email.sendCount !== undefined && typeof email.sendCount !== 'number') {
        validation.warnings.push(`Email at index ${index} has invalid sendCount: ${email.sendCount}`);
      }

      validEmails++;
    });

    validation.statistics = {
      total: emails.length,
      valid: validEmails,
      invalid: invalidEmails,
      duplicates: duplicates.size
    };

    return validation;
  }

  /**
   * Validate settings data
   * @private
   */
  _validateSettingsData(settings) {
    const validation = { errors: [], warnings: [], statistics: {} };
    
    if (!settings || typeof settings !== 'object') {
      validation.errors.push('Settings data is not an object');
      return validation;
    }

    // Check required settings structure
    const requiredSections = ['emailjs', 'sending', 'scraping', 'ui'];
    const missingSections = requiredSections.filter(section => !settings[section]);
    
    if (missingSections.length > 0) {
      validation.warnings.push(`Missing settings sections: ${missingSections.join(', ')}`);
    }

    // Validate EmailJS settings
    if (settings.emailjs) {
      if (settings.emailjs.serviceId && settings.emailjs.publicKey) {
        validation.statistics.emailjsConfigured = true;
      } else {
        validation.warnings.push('EmailJS not fully configured');
        validation.statistics.emailjsConfigured = false;
      }
    }

    validation.statistics.sectionsPresent = requiredSections.filter(section => settings[section]).length;
    validation.statistics.totalSections = requiredSections.length;

    return validation;
  }

  /**
   * Validate templates data
   * @private
   */
  _validateTemplatesData(templates) {
    const validation = { errors: [], warnings: [], statistics: {} };
    
    if (!Array.isArray(templates)) {
      validation.errors.push('Templates data is not an array');
      return validation;
    }

    let validTemplates = 0;
    let invalidTemplates = 0;

    templates.forEach((template, index) => {
      if (!template || typeof template !== 'object') {
        validation.errors.push(`Template at index ${index} is not an object`);
        invalidTemplates++;
        return;
      }

      const requiredFields = ['name', 'subject', 'body'];
      const missingFields = requiredFields.filter(field => !template[field]);
      
      if (missingFields.length > 0) {
        validation.errors.push(`Template at index ${index} missing fields: ${missingFields.join(', ')}`);
        invalidTemplates++;
        return;
      }

      validTemplates++;
    });

    validation.statistics = {
      total: templates.length,
      valid: validTemplates,
      invalid: invalidTemplates
    };

    return validation;
  }

  /**
   * Validate backup data structure
   * @private
   */
  _validateBackupData(backupData) {
    if (!backupData.timestamp || !backupData.version) {
      throw new Error('Backup data missing required metadata');
    }

    // Check if backup is too old (optional validation)
    const backupDate = new Date(backupData.timestamp);
    const daysDiff = (Date.now() - backupDate.getTime()) / (1000 * 60 * 60 * 24);
    
    if (daysDiff > 30) {
      console.warn('Backup data is older than 30 days');
    }
  }

  /**
   * Generate unique ID
   * @private
   */
  _generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  /**
   * Perform storage cleanup to free up space
   * @private
   */
  async _performStorageCleanup(storageType) {
    try {
      console.log(`Performing ${storageType} storage cleanup`);

      if (storageType === 'local') {
        // Clean up old emails (keep only last 1000)
        const emails = await this.loadEmails();
        if (emails.length > 1000) {
          const sortedEmails = emails.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
          const keepEmails = sortedEmails.slice(0, 1000);
          await chrome.storage.local.set({ [this.STORAGE_KEYS.EMAILS]: keepEmails });
          console.log(`Cleaned up ${emails.length - 1000} old emails`);
        }

        // Clean up old backups (keep only last 5)
        const allData = await chrome.storage.local.get(null);
        const backupKeys = Object.keys(allData).filter(key => key.startsWith('bulkmail_backup_'));
        if (backupKeys.length > 5) {
          const oldBackups = backupKeys.sort().slice(0, backupKeys.length - 5);
          await chrome.storage.local.remove(oldBackups);
          console.log(`Cleaned up ${oldBackups.length} old backups`);
        }
      } else if (storageType === 'sync') {
        // Clean up unused templates (remove templates not used in 30 days)
        const templates = await this.loadTemplates();
        const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
        const activeTemplates = templates.filter(template => {
          if (!template.lastUsed) return true; // Keep templates never used
          return new Date(template.lastUsed) > thirtyDaysAgo;
        });

        if (activeTemplates.length < templates.length) {
          await this.saveTemplates(activeTemplates);
          console.log(`Cleaned up ${templates.length - activeTemplates.length} unused templates`);
        }
      }
    } catch (error) {
      console.error(`Error performing ${storageType} cleanup:`, error);
      throw error;
    }
  }

  /**
   * Get available data migrations
   * @private
   */
  _getMigrations() {
    return [
      {
        name: 'v1.0.0-to-v1.1.0',
        fromVersion: '1.0.0',
        toVersion: '1.1.0',
        migrate: async () => {
          // Example migration: Add sendCount field to existing emails
          const emails = await this.loadEmails();
          const updatedEmails = emails.map(email => ({
            ...email,
            sendCount: email.sendCount || 0
          }));
          await chrome.storage.local.set({ [this.STORAGE_KEYS.EMAILS]: updatedEmails });
        }
      },
      {
        name: 'v1.1.0-to-v1.2.0',
        fromVersion: '1.1.0',
        toVersion: '1.2.0',
        migrate: async () => {
          // Example migration: Restructure settings format
          const settings = await this.loadSettings();
          if (settings.emailConfig) {
            // Migrate old emailConfig to emailjs
            settings.emailjs = {
              ...settings.emailjs,
              ...settings.emailConfig
            };
            delete settings.emailConfig;
            await this.saveSettings(settings);
          }
        }
      },
      {
        name: 'v1.2.0-to-v1.3.0',
        fromVersion: '1.2.0',
        toVersion: '1.3.0',
        migrate: async () => {
          // Migration for enhanced data management features
          const settings = await this.loadSettings();
          
          // Add new data management preferences
          if (!settings.dataManagement) {
            settings.dataManagement = {
              autoBackupBeforeClear: true,
              confirmDestructiveActions: true,
              maxBackupRetention: 10,
              enableDataValidation: true
            };
            await this.saveSettings(settings);
          }
          
          // Ensure all emails have proper metadata for selective clearing
          const emails = await this.loadEmails();
          const updatedEmails = emails.map(email => ({
            ...email,
            metadata: {
              ...email.metadata,
              version: '1.3.0',
              migrated: new Date().toISOString()
            }
          }));
          
          if (updatedEmails.length > 0) {
            await chrome.storage.local.set({ [this.STORAGE_KEYS.EMAILS]: updatedEmails });
          }
        }
      }
      // Add more migrations as needed
    ];
  }

  /**
   * Check if a migration should be applied
   * @private
   */
  _shouldApplyMigration(migration, fromVersion, toVersion) {
    const fromVersionNum = this._compareVersions(fromVersion, migration.fromVersion);
    const toVersionNum = this._compareVersions(toVersion, migration.toVersion);
    
    // Apply migration if current version is >= migration's fromVersion and <= toVersion
    return fromVersionNum >= 0 && toVersionNum >= 0;
  }

  /**
   * Compare version strings
   * @private
   * @returns {number} -1 if v1 < v2, 0 if equal, 1 if v1 > v2
   */
  _compareVersions(v1, v2) {
    const parts1 = v1.split('.').map(Number);
    const parts2 = v2.split('.').map(Number);
    
    for (let i = 0; i < Math.max(parts1.length, parts2.length); i++) {
      const part1 = parts1[i] || 0;
      const part2 = parts2[i] || 0;
      
      if (part1 < part2) return -1;
      if (part1 > part2) return 1;
    }
    
    return 0;
  }

  /**
   * Calculate checksum for data integrity verification
   * @private
   * @param {string} data - Data to calculate checksum for
   * @returns {string} Checksum hash
   */
  _calculateChecksum(data) {
    // Simple hash function for data integrity checking
    let hash = 0;
    if (data.length === 0) return hash.toString();
    
    for (let i = 0; i < data.length; i++) {
      const char = data.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    
    return Math.abs(hash).toString(16);
  }

  /**
   * Rotate backups to keep only the most recent ones
   * @private
   * @param {Object} newBackup - New backup to store
   */
  async _rotateBackups(newBackup) {
    const maxBackups = 5;
    const backupPrefix = 'bulkmail_backup_';
    
    try {
      // Get all existing backups
      const allData = await chrome.storage.local.get(null);
      const backupKeys = Object.keys(allData).filter(key => key.startsWith(backupPrefix));
      
      // Sort backups by timestamp (newest first)
      const backups = backupKeys.map(key => ({
        key,
        timestamp: allData[key].timestamp,
        data: allData[key]
      })).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

      // Remove old backups if we exceed the limit
      if (backups.length >= maxBackups) {
        const keysToRemove = backups.slice(maxBackups - 1).map(backup => backup.key);
        await chrome.storage.local.remove(keysToRemove);
      }

      // Store the new backup with timestamp-based key
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const backupKey = `${backupPrefix}${timestamp}`;
      
      await chrome.storage.local.set({
        [backupKey]: newBackup,
        [this.STORAGE_KEYS.BACKUP]: newBackup // Keep the latest backup in the standard key
      });

    } catch (error) {
      console.error('Error rotating backups:', error);
      // Fallback to simple backup storage
      await chrome.storage.local.set({
        [this.STORAGE_KEYS.BACKUP]: newBackup
      });
    }
  }

  /**
   * Get list of available backups
   * @returns {Promise<Array>} List of backup metadata
   */
  async getAvailableBackups() {
    try {
      const allData = await chrome.storage.local.get(null);
      const backupPrefix = 'bulkmail_backup_';
      
      const backups = Object.keys(allData)
        .filter(key => key.startsWith(backupPrefix))
        .map(key => {
          const backup = allData[key];
          return {
            key,
            timestamp: backup.timestamp,
            version: backup.version,
            reason: backup.reason || 'unknown',
            metadata: backup.metadata || {},
            size: JSON.stringify(backup).length
          };
        })
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

      return backups;
    } catch (error) {
      console.error('Error getting available backups:', error);
      return [];
    }
  }

  /**
   * Load a specific backup by key
   * @param {string} backupKey - Key of the backup to load
   * @returns {Promise<Object>} Backup data
   */
  async loadBackup(backupKey) {
    try {
      const result = await chrome.storage.local.get([backupKey]);
      if (!result[backupKey]) {
        throw new Error(`Backup not found: ${backupKey}`);
      }
      return result[backupKey];
    } catch (error) {
      console.error('Error loading backup:', error);
      throw new Error(`Failed to load backup: ${error.message}`);
    }
  }

  /**
   * Export backup data for manual download
   * @param {string} backupKey - Key of backup to export (optional, uses latest if not provided)
   * @returns {Promise<Object>} Exportable backup data
   */
  async exportBackup(backupKey = null) {
    try {
      let backupData;
      
      if (backupKey) {
        backupData = await this.loadBackup(backupKey);
      } else {
        // Use the latest backup or create a new one
        const result = await chrome.storage.local.get([this.STORAGE_KEYS.BACKUP]);
        if (result[this.STORAGE_KEYS.BACKUP]) {
          backupData = result[this.STORAGE_KEYS.BACKUP];
        } else {
          backupData = await this.backupData('export', true);
        }
      }

      // Add export metadata
      const exportData = {
        ...backupData,
        exportedAt: new Date().toISOString(),
        exportVersion: '1.0',
        extensionName: 'BulkMail Pro'
      };

      return exportData;
    } catch (error) {
      console.error('Error exporting backup:', error);
      throw new Error(`Failed to export backup: ${error.message}`);
    }
  }

  /**
   * Import backup data from external source
   * @param {Object} importData - Imported backup data
   * @param {boolean} validateStructure - Validate data structure (default: true)
   * @returns {Promise<boolean>} Success status
   */
  async importBackup(importData, validateStructure = true) {
    try {
      if (!importData) {
        throw new Error('No import data provided');
      }

      // Validate import data structure
      if (validateStructure) {
        if (!importData.local || !importData.sync) {
          throw new Error('Invalid import data structure - missing local or sync data');
        }

        if (!importData.timestamp || !importData.version) {
          throw new Error('Invalid import data structure - missing timestamp or version');
        }
      }

      // Create a backup before importing
      await this.backupData('pre-import', true);

      // Restore the imported data
      await this.restoreData(importData, false); // Skip integrity check for imported data

      console.log('Backup imported successfully');
      return true;
    } catch (error) {
      console.error('Error importing backup:', error);
      throw new Error(`Failed to import backup: ${error.message}`);
    }
  }


}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = StorageManager;
} else if (typeof window !== 'undefined') {
  window.StorageManager = StorageManager;
}