/**
 * PermissionManager - Handles Chrome extension permissions and user guidance
 * Provides user-friendly permission requests and error handling
 */
class PermissionManager {
  constructor() {
    this.permissionStates = new Map();
    this.permissionDescriptions = this.initializePermissionDescriptions();
    this.pendingRequests = new Map();
    this.init();
  }

  async init() {
    try {
      // Check current permissions
      await this.checkAllPermissions();
      
      // Setup permission change listeners
      this.setupPermissionListeners();
      
      console.log('PermissionManager initialized successfully');
    } catch (error) {
      console.error('Error initializing PermissionManager:', error);
    }
  }

  /**
   * Initialize permission descriptions for user guidance
   */
  initializePermissionDescriptions() {
    return {
      storage: {
        title: 'Storage Access',
        description: 'Save your scraped emails, templates, and settings',
        reason: 'Required to store your data between browser sessions',
        critical: true
      },
      activeTab: {
        title: 'Current Tab Access',
        description: 'Read content from the current webpage to scrape emails',
        reason: 'Required to extract email addresses from web pages',
        critical: true
      },
      scripting: {
        title: 'Script Injection',
        description: 'Run scripts on web pages to find email addresses',
        reason: 'Required to analyze webpage content for email extraction',
        critical: true
      },
      tabs: {
        title: 'Tab Information',
        description: 'Access basic information about open tabs',
        reason: 'Required to identify which pages contain scraped emails',
        critical: true
      },
      notifications: {
        title: 'Desktop Notifications',
        description: 'Show notifications about scraping and sending progress',
        reason: 'Provides feedback about operation status and completion',
        critical: false
      },
      unlimitedStorage: {
        title: 'Unlimited Storage',
        description: 'Store large amounts of email data and attachments',
        reason: 'Allows storing extensive email lists and file attachments',
        critical: false
      },
      'https://*/*': {
        title: 'Secure Website Access',
        description: 'Access all secure (HTTPS) websites for email scraping',
        reason: 'Required to scrape emails from secure websites',
        critical: true
      },
      'http://*/*': {
        title: 'All Website Access',
        description: 'Access all websites including non-secure (HTTP) sites',
        reason: 'Enables email scraping on all websites but may reduce security',
        critical: false
      }
    };
  }

  /**
   * Check all permissions and update states
   */
  async checkAllPermissions() {
    try {
      // Check required permissions
      const requiredPermissions = {
        permissions: ['storage', 'activeTab', 'scripting', 'tabs'],
        origins: ['https://*/*']
      };

      const hasRequired = await chrome.permissions.contains(requiredPermissions);
      this.permissionStates.set('required', hasRequired);

      // Check optional permissions
      const optionalPermissions = [
        { permissions: ['notifications'] },
        { permissions: ['unlimitedStorage'] },
        { origins: ['http://*/*'] }
      ];

      for (const perm of optionalPermissions) {
        const key = perm.permissions ? perm.permissions[0] : perm.origins[0];
        const hasPermission = await chrome.permissions.contains(perm);
        this.permissionStates.set(key, hasPermission);
      }

      console.log('Permission states updated:', Object.fromEntries(this.permissionStates));
      return this.permissionStates;
    } catch (error) {
      console.error('Error checking permissions:', error);
      return new Map();
    }
  }

  /**
   * Setup permission change listeners
   */
  setupPermissionListeners() {
    if (chrome.permissions) {
      chrome.permissions.onAdded?.addListener((permissions) => {
        this.handlePermissionChange('added', permissions);
      });

      chrome.permissions.onRemoved?.addListener((permissions) => {
        this.handlePermissionChange('removed', permissions);
      });
    }
  }

  /**
   * Handle permission changes
   */
  async handlePermissionChange(action, permissions) {
    console.log(`Permissions ${action}:`, permissions);
    
    // Update permission states
    await this.checkAllPermissions();
    
    // Notify components about permission changes
    this.notifyPermissionChange(action, permissions);
  }

  /**
   * Request permissions with user-friendly guidance
   */
  async requestPermissions(permissionType = 'required', showGuidance = true) {
    try {
      // Check if already requesting this permission
      if (this.pendingRequests.has(permissionType)) {
        return this.pendingRequests.get(permissionType);
      }

      const requestPromise = this.performPermissionRequest(permissionType, showGuidance);
      this.pendingRequests.set(permissionType, requestPromise);

      const result = await requestPromise;
      this.pendingRequests.delete(permissionType);

      return result;
    } catch (error) {
      this.pendingRequests.delete(permissionType);
      throw error;
    }
  }
  /**
   * Perform the actual permission request
   */
  async performPermissionRequest(permissionType, showGuidance) {
    let permissions;
    let guidanceData;

    switch (permissionType) {
      case 'required':
        permissions = {
          permissions: ['storage', 'activeTab', 'scripting', 'tabs'],
          origins: ['https://*/*']
        };
        guidanceData = {
          title: 'Required Permissions',
          message: 'BulkMail Pro needs these permissions to scrape emails and function properly.',
          permissions: ['storage', 'activeTab', 'scripting', 'tabs', 'https://*/*']
        };
        break;

      case 'notifications':
        permissions = { permissions: ['notifications'] };
        guidanceData = {
          title: 'Notification Permission',
          message: 'Allow BulkMail Pro to show desktop notifications about scraping and sending progress?',
          permissions: ['notifications']
        };
        break;

      case 'unlimitedStorage':
        permissions = { permissions: ['unlimitedStorage'] };
        guidanceData = {
          title: 'Unlimited Storage Permission',
          message: 'Allow BulkMail Pro to store large amounts of email data and attachments?',
          permissions: ['unlimitedStorage']
        };
        break;

      case 'http':
        permissions = { origins: ['http://*/*'] };
        guidanceData = {
          title: 'HTTP Website Access',
          message: 'Allow BulkMail Pro to access non-secure HTTP websites? This may reduce security but enables scraping on all sites.',
          permissions: ['http://*/*']
        };
        break;

      default:
        throw new Error(`Unknown permission type: ${permissionType}`);
    }

    // Show guidance if requested
    if (showGuidance) {
      const userConsent = await this.showPermissionGuidance(guidanceData);
      if (!userConsent) {
        return { granted: false, reason: 'User declined after guidance' };
      }
    }

    // Request the permissions
    const granted = await chrome.permissions.request(permissions);

    if (granted) {
      // Update permission state
      this.permissionStates.set(permissionType, true);
      
      // Show success message
      await this.showPermissionSuccess(permissionType);
    }

    return {
      granted,
      reason: granted ? 'Permission granted' : 'Permission denied by user',
      permissions: permissions
    };
  }

  /**
   * Show permission guidance dialog
   */
  async showPermissionGuidance(guidanceData) {
    return new Promise((resolve) => {
      // Create detailed guidance message
      let message = guidanceData.message + '\n\nPermissions needed:\n';
      
      guidanceData.permissions.forEach(perm => {
        const desc = this.permissionDescriptions[perm];
        if (desc) {
          message += `• ${desc.title}: ${desc.description}\n`;
        }
      });

      // Show notification with guidance
      chrome.notifications.create({
        type: 'basic',
        iconUrl: '../assets/icons/icon48.png',
        title: guidanceData.title,
        message: message,
        buttons: [
          { title: 'Allow' },
          { title: 'Cancel' }
        ]
      }, (notificationId) => {
        // Handle button clicks
        const buttonListener = (clickedId, buttonIndex) => {
          if (clickedId === notificationId) {
            chrome.notifications.onButtonClicked.removeListener(buttonListener);
            chrome.notifications.clear(notificationId);
            resolve(buttonIndex === 0); // 0 = Allow, 1 = Cancel
          }
        };

        chrome.notifications.onButtonClicked.addListener(buttonListener);

        // Auto-resolve after 60 seconds (cancel)
        setTimeout(() => {
          chrome.notifications.onButtonClicked.removeListener(buttonListener);
          chrome.notifications.clear(notificationId);
          resolve(false);
        }, 60000);
      });
    });
  }

  /**
   * Show permission success message
   */
  async showPermissionSuccess(permissionType) {
    const messages = {
      required: 'Required permissions granted! BulkMail Pro is now ready to use.',
      notifications: 'Notification permission granted! You\'ll receive updates about operations.',
      unlimitedStorage: 'Unlimited storage granted! You can now store large email lists.',
      http: 'HTTP access granted! You can now scrape emails from all websites.'
    };

    const message = messages[permissionType] || 'Permission granted successfully!';

    chrome.notifications.create({
      type: 'basic',
      iconUrl: '../assets/icons/icon48.png',
      title: 'BulkMail Pro - Permission Granted',
      message: message
    });
  }

  /**
   * Check if specific permission is granted
   */
  async hasPermission(permission) {
    try {
      let permissionObj;

      if (permission.includes('://')) {
        // It's an origin permission
        permissionObj = { origins: [permission] };
      } else {
        // It's a regular permission
        permissionObj = { permissions: [permission] };
      }

      return await chrome.permissions.contains(permissionObj);
    } catch (error) {
      console.error('Error checking permission:', error);
      return false;
    }
  }

  /**
   * Get permission status with details
   */
  getPermissionStatus() {
    const status = {
      required: {
        granted: this.permissionStates.get('required') || false,
        permissions: ['storage', 'activeTab', 'scripting', 'tabs', 'https://*/*']
      },
      optional: {
        notifications: this.permissionStates.get('notifications') || false,
        unlimitedStorage: this.permissionStates.get('unlimitedStorage') || false,
        http: this.permissionStates.get('http://*/*') || false
      },
      recommendations: this.getPermissionRecommendations()
    };

    return status;
  }

  /**
   * Get permission recommendations
   */
  getPermissionRecommendations() {
    const recommendations = [];

    if (!this.permissionStates.get('required')) {
      recommendations.push({
        type: 'critical',
        permission: 'required',
        title: 'Required Permissions Missing',
        message: 'BulkMail Pro cannot function without these permissions.',
        action: 'Grant Required Permissions'
      });
    }

    if (!this.permissionStates.get('notifications')) {
      recommendations.push({
        type: 'info',
        permission: 'notifications',
        title: 'Enable Notifications',
        message: 'Get notified when scraping and sending operations complete.',
        action: 'Enable Notifications'
      });
    }

    if (!this.permissionStates.get('http://*/*')) {
      recommendations.push({
        type: 'warning',
        permission: 'http',
        title: 'Limited Website Access',
        message: 'Some non-secure websites may not be accessible for scraping.',
        action: 'Allow HTTP Access'
      });
    }

    return recommendations;
  }
  /**
   * Handle permission errors with user guidance
   */
  handlePermissionError(error, operation) {
    const errorGuidance = {
      title: 'Permission Error',
      message: '',
      actions: []
    };

    if (error.message.includes('activeTab') || error.message.includes('Cannot access')) {
      errorGuidance.title = 'Tab Access Required';
      errorGuidance.message = 'BulkMail Pro needs permission to access the current tab to scrape email addresses.';
      errorGuidance.actions = [
        { text: 'Grant Permission', action: () => this.requestPermissions('required') },
        { text: 'Learn More', action: () => this.showPermissionHelp('activeTab') }
      ];
    } else if (error.message.includes('scripting')) {
      errorGuidance.title = 'Script Permission Required';
      errorGuidance.message = 'BulkMail Pro needs permission to run scripts on web pages to extract emails.';
      errorGuidance.actions = [
        { text: 'Grant Permission', action: () => this.requestPermissions('required') },
        { text: 'Learn More', action: () => this.showPermissionHelp('scripting') }
      ];
    } else if (error.message.includes('storage')) {
      errorGuidance.title = 'Storage Permission Required';
      errorGuidance.message = 'BulkMail Pro needs permission to save your scraped emails and settings.';
      errorGuidance.actions = [
        { text: 'Grant Permission', action: () => this.requestPermissions('required') },
        { text: 'Learn More', action: () => this.showPermissionHelp('storage') }
      ];
    } else if (error.message.includes('notifications')) {
      errorGuidance.title = 'Notification Permission';
      errorGuidance.message = 'Enable notifications to receive updates about scraping and sending progress.';
      errorGuidance.actions = [
        { text: 'Enable Notifications', action: () => this.requestPermissions('notifications') },
        { text: 'Skip', action: () => Promise.resolve() }
      ];
    } else {
      errorGuidance.message = 'BulkMail Pro needs additional permissions to perform this operation.';
      errorGuidance.actions = [
        { text: 'Check Permissions', action: () => this.showPermissionStatus() },
        { text: 'Grant Permissions', action: () => this.requestPermissions('required') }
      ];
    }

    return errorGuidance;
  }

  /**
   * Show permission help information
   */
  async showPermissionHelp(permission) {
    const helpInfo = this.permissionDescriptions[permission];
    if (!helpInfo) {
      return;
    }

    const message = `${helpInfo.title}\n\n${helpInfo.description}\n\nWhy it's needed:\n${helpInfo.reason}`;

    chrome.notifications.create({
      type: 'basic',
      iconUrl: '../assets/icons/icon48.png',
      title: 'BulkMail Pro - Permission Help',
      message: message
    });
  }

  /**
   * Show current permission status
   */
  async showPermissionStatus() {
    const status = this.getPermissionStatus();
    let message = 'Current Permission Status:\n\n';

    message += `Required Permissions: ${status.required.granted ? '✓ Granted' : '✗ Missing'}\n`;
    message += `Notifications: ${status.optional.notifications ? '✓ Enabled' : '✗ Disabled'}\n`;
    message += `Unlimited Storage: ${status.optional.unlimitedStorage ? '✓ Enabled' : '✗ Disabled'}\n`;
    message += `HTTP Access: ${status.optional.http ? '✓ Enabled' : '✗ Disabled'}`;

    chrome.notifications.create({
      type: 'basic',
      iconUrl: '../assets/icons/icon48.png',
      title: 'BulkMail Pro - Permission Status',
      message: message
    });
  }

  /**
   * Notify other components about permission changes
   */
  notifyPermissionChange(action, permissions) {
    // Dispatch custom event for other components
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('bulkmailPermissionChange', {
        detail: { action, permissions, states: Object.fromEntries(this.permissionStates) }
      }));
    }

    // Send message to popup if open
    try {
      chrome.runtime.sendMessage({
        action: 'permissionChange',
        type: action,
        permissions: permissions,
        states: Object.fromEntries(this.permissionStates)
      }).catch(() => {
        // Popup not open, ignore error
      });
    } catch (error) {
      // Ignore messaging errors
    }
  }

  /**
   * Validate operation permissions
   */
  async validateOperationPermissions(operation) {
    const validationResult = {
      valid: true,
      missing: [],
      recommendations: []
    };

    switch (operation) {
      case 'scraping':
        const scrapingPerms = ['activeTab', 'scripting', 'tabs'];
        for (const perm of scrapingPerms) {
          if (!await this.hasPermission(perm)) {
            validationResult.valid = false;
            validationResult.missing.push(perm);
          }
        }
        break;

      case 'storage':
        if (!await this.hasPermission('storage')) {
          validationResult.valid = false;
          validationResult.missing.push('storage');
        }
        break;

      case 'notifications':
        if (!await this.hasPermission('notifications')) {
          validationResult.recommendations.push('notifications');
        }
        break;

      case 'bulk_sending':
        const sendingPerms = ['storage', 'notifications'];
        for (const perm of sendingPerms) {
          if (!await this.hasPermission(perm)) {
            if (perm === 'storage') {
              validationResult.valid = false;
              validationResult.missing.push(perm);
            } else {
              validationResult.recommendations.push(perm);
            }
          }
        }
        break;
    }

    return validationResult;
  }

  /**
   * Auto-request missing permissions for operation
   */
  async ensureOperationPermissions(operation) {
    const validation = await this.validateOperationPermissions(operation);
    
    if (!validation.valid) {
      // Request missing required permissions
      const result = await this.requestPermissions('required', true);
      if (!result.granted) {
        throw new Error(`Required permissions denied for ${operation}`);
      }
    }

    // Optionally request recommended permissions
    for (const perm of validation.recommendations) {
      try {
        await this.requestPermissions(perm, false);
      } catch (error) {
        console.warn(`Optional permission ${perm} not granted:`, error);
      }
    }

    return true;
  }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = PermissionManager;
} else if (typeof window !== 'undefined') {
  window.PermissionManager = PermissionManager;
}