/**
 * SecurityManager - Handles security, permissions, and data validation
 * Provides secure data handling, input validation, and permission management
 */
class SecurityManager {
  constructor() {
    this.permissionStates = new Map();
    this.validationRules = this.initializeValidationRules();
    this.securityConfig = {
      maxFileSize: 10 * 1024 * 1024, // 10MB
      allowedFileTypes: ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
      maxEmailsPerBatch: 1000,
      maxTemplateSize: 50000, // 50KB
      encryptionKey: null,
      rateLimits: {
        scraping: { requests: 10, window: 60000 }, // 10 requests per minute
        sending: { requests: 100, window: 3600000 }, // 100 emails per hour
        apiCalls: { requests: 1000, window: 3600000 } // 1000 API calls per hour
      }
    };
    
    this.rateLimitTrackers = new Map();
    this.init();
  }

  async init() {
    try {
      // Initialize encryption key
      await this.initializeEncryption();
      
      // Check current permissions
      await this.checkPermissions();
      
      // Setup security event listeners
      this.setupSecurityListeners();
      
      console.log('SecurityManager initialized successfully');
    } catch (error) {
      console.error('Error initializing SecurityManager:', error);
      throw error;
    }
  }

  /**
   * Initialize validation rules for different data types
   */
  initializeValidationRules() {
    return {
      email: {
        pattern: /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/,
        maxLength: 254,
        minLength: 5
      },
      url: {
        pattern: /^https?:\/\/(www\.)?[-a-zA-Z0-9@:%._\+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b([-a-zA-Z0-9()@:%_\+.~#?&//=]*)$/,
        maxLength: 2048
      },
      template: {
        maxSubjectLength: 200,
        maxBodyLength: 50000,
        allowedVariables: ['{{name}}', '{{email}}', '{{firstName}}', '{{lastName}}', '{{company}}']
      },
      filename: {
        pattern: /^[a-zA-Z0-9._-]+$/,
        maxLength: 255,
        minLength: 1
      }
    };
  }
  /**
   * Initialize encryption for sensitive data
   */
  async initializeEncryption() {
    try {
      // Generate or retrieve encryption key
      const stored = await chrome.storage.local.get(['bulkmail_security_key']);
      
      if (stored.bulkmail_security_key) {
        this.securityConfig.encryptionKey = stored.bulkmail_security_key;
      } else {
        // Generate new encryption key
        const key = this.generateEncryptionKey();
        this.securityConfig.encryptionKey = key;
        
        await chrome.storage.local.set({
          bulkmail_security_key: key
        });
      }
      
      console.log('Encryption initialized');
    } catch (error) {
      console.error('Error initializing encryption:', error);
      // Use fallback key
      this.securityConfig.encryptionKey = 'fallback_key_' + Date.now();
    }
  }

  /**
   * Generate encryption key
   */
  generateEncryptionKey() {
    const array = new Uint8Array(32);
    crypto.getRandomValues(array);
    return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
  }

  /**
   * Check and request necessary permissions
   */
  async checkPermissions() {
    try {
      const requiredPermissions = {
        permissions: ['storage', 'activeTab', 'scripting', 'tabs', 'notifications'],
        origins: ['https://*/*']
      };

      // Check current permissions
      const hasPermissions = await chrome.permissions.contains(requiredPermissions);
      
      if (!hasPermissions) {
        console.warn('Missing required permissions');
        this.permissionStates.set('required', false);
      } else {
        this.permissionStates.set('required', true);
      }

      // Check optional permissions
      const optionalPermissions = {
        origins: ['http://*/*']
      };

      const hasOptional = await chrome.permissions.contains(optionalPermissions);
      this.permissionStates.set('optional', hasOptional);

      return {
        required: hasPermissions,
        optional: hasOptional
      };
    } catch (error) {
      console.error('Error checking permissions:', error);
      return { required: false, optional: false };
    }
  }

  /**
   * Request missing permissions with user guidance
   */
  async requestPermissions(permissionType = 'required') {
    try {
      let permissions;
      let userMessage;

      if (permissionType === 'required') {
        permissions = {
          permissions: ['storage', 'activeTab', 'scripting', 'tabs', 'notifications'],
          origins: ['https://*/*']
        };
        userMessage = 'BulkMail Pro needs these permissions to scrape emails and send bulk messages on secure websites.';
      } else if (permissionType === 'optional') {
        permissions = {
          origins: ['http://*/*']
        };
        userMessage = 'Allow access to non-secure HTTP websites? This enables email scraping on all websites but may reduce security.';
      }

      // Show user guidance
      const userConsent = await this.showPermissionDialog(userMessage, permissionType);
      
      if (!userConsent) {
        return { granted: false, reason: 'User declined' };
      }

      // Request permissions
      const granted = await chrome.permissions.request(permissions);
      
      if (granted) {
        this.permissionStates.set(permissionType, true);
        console.log(`${permissionType} permissions granted`);
      }

      return { granted, reason: granted ? 'Success' : 'Permission denied' };
    } catch (error) {
      console.error('Error requesting permissions:', error);
      return { granted: false, reason: error.message };
    }
  }
  /**
   * Show permission dialog to user
   */
  async showPermissionDialog(message, permissionType) {
    return new Promise((resolve) => {
      // Create notification for permission request
      chrome.notifications.create({
        type: 'basic',
        iconUrl: '../assets/icons/icon48.png',
        title: 'BulkMail Pro - Permission Request',
        message: message,
        buttons: [
          { title: 'Allow' },
          { title: 'Deny' }
        ]
      }, (notificationId) => {
        // Listen for button clicks
        const listener = (clickedNotificationId, buttonIndex) => {
          if (clickedNotificationId === notificationId) {
            chrome.notifications.onButtonClicked.removeListener(listener);
            chrome.notifications.clear(notificationId);
            resolve(buttonIndex === 0); // 0 = Allow, 1 = Deny
          }
        };
        
        chrome.notifications.onButtonClicked.addListener(listener);
        
        // Auto-resolve after 30 seconds (deny)
        setTimeout(() => {
          chrome.notifications.onButtonClicked.removeListener(listener);
          chrome.notifications.clear(notificationId);
          resolve(false);
        }, 30000);
      });
    });
  }

  /**
   * Setup security event listeners
   */
  setupSecurityListeners() {
    // Listen for permission changes
    if (chrome.permissions && chrome.permissions.onAdded) {
      chrome.permissions.onAdded.addListener((permissions) => {
        console.log('Permissions added:', permissions);
        this.handlePermissionChange('added', permissions);
      });
    }

    if (chrome.permissions && chrome.permissions.onRemoved) {
      chrome.permissions.onRemoved.addListener((permissions) => {
        console.log('Permissions removed:', permissions);
        this.handlePermissionChange('removed', permissions);
      });
    }
  }

  /**
   * Handle permission changes
   */
  handlePermissionChange(action, permissions) {
    // Update permission states
    this.checkPermissions();
    
    // Notify other components
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('permissionChange', {
        detail: { action, permissions }
      }));
    }
  }

  /**
   * Validate email address with comprehensive checks
   */
  validateEmail(email) {
    if (!email || typeof email !== 'string') {
      return { valid: false, reason: 'Email must be a non-empty string' };
    }

    const rules = this.validationRules.email;
    
    // Length check
    if (email.length < rules.minLength || email.length > rules.maxLength) {
      return { valid: false, reason: `Email length must be between ${rules.minLength} and ${rules.maxLength} characters` };
    }

    // Pattern check
    if (!rules.pattern.test(email)) {
      return { valid: false, reason: 'Invalid email format' };
    }

    // Additional security checks
    if (this.containsSuspiciousPatterns(email)) {
      return { valid: false, reason: 'Email contains suspicious patterns' };
    }

    return { valid: true };
  }

  /**
   * Validate URL with security checks
   */
  validateUrl(url) {
    if (!url || typeof url !== 'string') {
      return { valid: false, reason: 'URL must be a non-empty string' };
    }

    const rules = this.validationRules.url;
    
    // Length check
    if (url.length > rules.maxLength) {
      return { valid: false, reason: `URL length must not exceed ${rules.maxLength} characters` };
    }

    // Pattern check
    if (!rules.pattern.test(url)) {
      return { valid: false, reason: 'Invalid URL format' };
    }

    // Security checks
    try {
      const urlObj = new URL(url);
      
      // Check for suspicious domains
      if (this.isSuspiciousDomain(urlObj.hostname)) {
        return { valid: false, reason: 'Suspicious domain detected' };
      }

      // Check protocol
      if (!['http:', 'https:'].includes(urlObj.protocol)) {
        return { valid: false, reason: 'Only HTTP and HTTPS protocols are allowed' };
      }

      return { valid: true, url: urlObj };
    } catch (error) {
      return { valid: false, reason: 'Invalid URL structure' };
    }
  }
  /**
   * Validate file attachment with security checks
   */
  validateAttachment(file) {
    if (!file) {
      return { valid: false, reason: 'No file provided' };
    }

    // Size check
    if (file.size > this.securityConfig.maxFileSize) {
      return { 
        valid: false, 
        reason: `File size exceeds maximum allowed size of ${Math.round(this.securityConfig.maxFileSize / 1024 / 1024)}MB` 
      };
    }

    // Type check
    if (!this.securityConfig.allowedFileTypes.includes(file.type)) {
      return { 
        valid: false, 
        reason: `File type ${file.type} is not allowed. Supported types: PDF, DOC, DOCX` 
      };
    }

    // Filename check
    const filenameValidation = this.validateFilename(file.name);
    if (!filenameValidation.valid) {
      return filenameValidation;
    }

    return { valid: true };
  }

  /**
   * Validate filename for security
   */
  validateFilename(filename) {
    if (!filename || typeof filename !== 'string') {
      return { valid: false, reason: 'Filename must be a non-empty string' };
    }

    const rules = this.validationRules.filename;
    
    // Length check
    if (filename.length < rules.minLength || filename.length > rules.maxLength) {
      return { valid: false, reason: `Filename length must be between ${rules.minLength} and ${rules.maxLength} characters` };
    }

    // Check for dangerous characters
    if (filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
      return { valid: false, reason: 'Filename contains dangerous characters' };
    }

    // Check for executable extensions
    const dangerousExtensions = ['.exe', '.bat', '.cmd', '.scr', '.pif', '.com', '.js', '.vbs'];
    const lowerFilename = filename.toLowerCase();
    
    for (const ext of dangerousExtensions) {
      if (lowerFilename.endsWith(ext)) {
        return { valid: false, reason: 'Executable file types are not allowed' };
      }
    }

    return { valid: true };
  }

  /**
   * Validate email template with security checks
   */
  validateTemplate(template) {
    if (!template || typeof template !== 'object') {
      return { valid: false, reason: 'Template must be an object' };
    }

    const rules = this.validationRules.template;
    
    // Subject validation
    if (!template.subject || typeof template.subject !== 'string') {
      return { valid: false, reason: 'Template subject is required' };
    }

    if (template.subject.length > rules.maxSubjectLength) {
      return { valid: false, reason: `Subject length must not exceed ${rules.maxSubjectLength} characters` };
    }

    // Body validation
    if (!template.body || typeof template.body !== 'string') {
      return { valid: false, reason: 'Template body is required' };
    }

    if (template.body.length > rules.maxBodyLength) {
      return { valid: false, reason: `Body length must not exceed ${rules.maxBodyLength} characters` };
    }

    // Check for suspicious content
    if (this.containsSuspiciousContent(template.subject) || this.containsSuspiciousContent(template.body)) {
      return { valid: false, reason: 'Template contains suspicious content' };
    }

    // Validate template variables
    const variableValidation = this.validateTemplateVariables(template);
    if (!variableValidation.valid) {
      return variableValidation;
    }

    return { valid: true };
  }

  /**
   * Validate template variables
   */
  validateTemplateVariables(template) {
    const allowedVariables = this.validationRules.template.allowedVariables;
    const variablePattern = /\{\{([^}]+)\}\}/g;
    
    // Check subject variables
    let match;
    while ((match = variablePattern.exec(template.subject)) !== null) {
      const variable = `{{${match[1]}}}`;
      if (!allowedVariables.includes(variable)) {
        return { valid: false, reason: `Unknown variable in subject: ${variable}` };
      }
    }

    // Reset regex
    variablePattern.lastIndex = 0;
    
    // Check body variables
    while ((match = variablePattern.exec(template.body)) !== null) {
      const variable = `{{${match[1]}}}`;
      if (!allowedVariables.includes(variable)) {
        return { valid: false, reason: `Unknown variable in body: ${variable}` };
      }
    }

    return { valid: true };
  }
  /**
   * Sanitize user input to prevent XSS and injection attacks
   */
  sanitizeInput(input, type = 'text') {
    if (!input || typeof input !== 'string') {
      return '';
    }

    let sanitized = input;

    switch (type) {
      case 'html':
        // Remove script tags and dangerous attributes
        sanitized = sanitized
          .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
          .replace(/on\w+="[^"]*"/gi, '')
          .replace(/javascript:/gi, '');
        break;
        
      case 'email':
        // Keep only valid email characters
        sanitized = sanitized.replace(/[^a-zA-Z0-9@._-]/g, '');
        break;
        
      case 'filename':
        // Remove dangerous characters
        sanitized = sanitized.replace(/[^a-zA-Z0-9._-]/g, '');
        break;
        
      case 'url':
        // Basic URL sanitization
        sanitized = encodeURI(sanitized);
        break;
        
      default:
        // Basic text sanitization
        sanitized = sanitized
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#x27;')
          .replace(/\//g, '&#x2F;');
    }

    return sanitized.trim();
  }

  /**
   * Check for suspicious patterns in text
   */
  containsSuspiciousPatterns(text) {
    const suspiciousPatterns = [
      /javascript:/i,
      /<script/i,
      /eval\(/i,
      /document\.cookie/i,
      /window\.location/i,
      /\bexec\b/i,
      /\bsystem\b/i,
      /\bcmd\b/i
    ];

    return suspiciousPatterns.some(pattern => pattern.test(text));
  }

  /**
   * Check for suspicious content in templates
   */
  containsSuspiciousContent(content) {
    const suspiciousContent = [
      /\bphishing\b/i,
      /\bscam\b/i,
      /urgent.{0,20}action.{0,20}required/i,
      /click.{0,20}here.{0,20}immediately/i,
      /verify.{0,20}account.{0,20}suspended/i,
      /\$\d+.*million/i,
      /nigerian.{0,20}prince/i
    ];

    return suspiciousContent.some(pattern => pattern.test(content));
  }

  /**
   * Check if domain is suspicious
   */
  isSuspiciousDomain(domain) {
    const suspiciousDomains = [
      'localhost',
      '127.0.0.1',
      '0.0.0.0',
      'example.com',
      'test.com'
    ];

    const suspiciousPatterns = [
      /\d+\.\d+\.\d+\.\d+/, // IP addresses
      /[0-9]{10,}/, // Long numbers
      /(.)\1{5,}/, // Repeated characters
    ];

    if (suspiciousDomains.includes(domain.toLowerCase())) {
      return true;
    }

    return suspiciousPatterns.some(pattern => pattern.test(domain));
  }

  /**
   * Encrypt sensitive data
   */
  encryptData(data) {
    try {
      if (!this.securityConfig.encryptionKey) {
        throw new Error('Encryption key not initialized');
      }

      // Simple XOR encryption (for demo - use proper encryption in production)
      const key = this.securityConfig.encryptionKey;
      const dataStr = JSON.stringify(data);
      let encrypted = '';

      for (let i = 0; i < dataStr.length; i++) {
        const keyChar = key[i % key.length];
        const dataChar = dataStr[i];
        encrypted += String.fromCharCode(dataChar.charCodeAt(0) ^ keyChar.charCodeAt(0));
      }

      return btoa(encrypted);
    } catch (error) {
      console.error('Error encrypting data:', error);
      return btoa(JSON.stringify(data)); // Fallback to base64
    }
  }

  /**
   * Decrypt sensitive data
   */
  decryptData(encryptedData) {
    try {
      if (!this.securityConfig.encryptionKey) {
        throw new Error('Encryption key not initialized');
      }

      const key = this.securityConfig.encryptionKey;
      const encrypted = atob(encryptedData);
      let decrypted = '';

      for (let i = 0; i < encrypted.length; i++) {
        const keyChar = key[i % key.length];
        const encryptedChar = encrypted[i];
        decrypted += String.fromCharCode(encryptedChar.charCodeAt(0) ^ keyChar.charCodeAt(0));
      }

      return JSON.parse(decrypted);
    } catch (error) {
      // Attempt fallback to base64 if XOR decryption fails (expected for legacy data)
      try {
        return JSON.parse(atob(encryptedData)); 
      } catch (fallbackError) {
        console.warn('Failed to decrypt data and fallback failed. Data might be corrupted or in an unknown format.');
        return null;
      }
    }
  }
  /**
   * Rate limiting functionality
   */
  checkRateLimit(operation, identifier = 'default') {
    const key = `${operation}_${identifier}`;
    const config = this.securityConfig.rateLimits[operation];
    
    if (!config) {
      return { allowed: true, reason: 'No rate limit configured' };
    }

    const now = Date.now();
    const tracker = this.rateLimitTrackers.get(key) || { requests: [], window: config.window };

    // Remove old requests outside the window
    tracker.requests = tracker.requests.filter(timestamp => now - timestamp < config.window);

    // Check if limit exceeded
    if (tracker.requests.length >= config.requests) {
      const oldestRequest = Math.min(...tracker.requests);
      const resetTime = oldestRequest + config.window;
      
      return {
        allowed: false,
        reason: 'Rate limit exceeded',
        resetTime: resetTime,
        retryAfter: resetTime - now
      };
    }

    // Add current request
    tracker.requests.push(now);
    this.rateLimitTrackers.set(key, tracker);

    return {
      allowed: true,
      remaining: config.requests - tracker.requests.length,
      resetTime: now + config.window
    };
  }

  /**
   * Get security status and recommendations
   */
  getSecurityStatus() {
    return {
      permissions: {
        required: this.permissionStates.get('required') || false,
        optional: this.permissionStates.get('optional') || false
      },
      encryption: {
        initialized: !!this.securityConfig.encryptionKey,
        keyLength: this.securityConfig.encryptionKey ? this.securityConfig.encryptionKey.length : 0
      },
      rateLimits: {
        active: this.rateLimitTrackers.size,
        configured: Object.keys(this.securityConfig.rateLimits).length
      },
      recommendations: this.getSecurityRecommendations()
    };
  }

  /**
   * Get security recommendations
   */
  getSecurityRecommendations() {
    const recommendations = [];

    if (!this.permissionStates.get('required')) {
      recommendations.push({
        type: 'critical',
        message: 'Required permissions are missing. Click to grant permissions.',
        action: 'requestPermissions'
      });
    }

    if (!this.permissionStates.get('optional')) {
      recommendations.push({
        type: 'info',
        message: 'Optional HTTP permissions not granted. Some websites may not be accessible.',
        action: 'requestOptionalPermissions'
      });
    }

    if (!this.securityConfig.encryptionKey) {
      recommendations.push({
        type: 'warning',
        message: 'Encryption not properly initialized. Sensitive data may not be secure.',
        action: 'reinitializeEncryption'
      });
    }

    return recommendations;
  }

  /**
   * Handle permission errors with user guidance
   */
  handlePermissionError(error, context) {
    const guidance = {
      title: 'Permission Required',
      message: '',
      actions: []
    };

    if (error.message.includes('activeTab')) {
      guidance.message = 'BulkMail Pro needs access to the current tab to scrape email addresses.';
      guidance.actions = [
        { text: 'Grant Permission', action: 'requestPermissions' },
        { text: 'Learn More', action: 'showHelp', data: 'activeTab' }
      ];
    } else if (error.message.includes('scripting')) {
      guidance.message = 'BulkMail Pro needs scripting permission to extract emails from web pages.';
      guidance.actions = [
        { text: 'Grant Permission', action: 'requestPermissions' },
        { text: 'Learn More', action: 'showHelp', data: 'scripting' }
      ];
    } else if (error.message.includes('storage')) {
      guidance.message = 'BulkMail Pro needs storage permission to save your scraped emails and settings.';
      guidance.actions = [
        { text: 'Grant Permission', action: 'requestPermissions' },
        { text: 'Learn More', action: 'showHelp', data: 'storage' }
      ];
    } else {
      guidance.message = 'BulkMail Pro needs additional permissions to function properly.';
      guidance.actions = [
        { text: 'Grant Permissions', action: 'requestPermissions' },
        { text: 'View Details', action: 'showPermissionDetails' }
      ];
    }

    return guidance;
  }

  /**
   * Validate bulk operation security
   */
  validateBulkOperation(recipients, template, options = {}) {
    const validation = { valid: true, errors: [], warnings: [] };

    // Check recipient count
    if (recipients.length > this.securityConfig.maxEmailsPerBatch) {
      validation.errors.push(`Too many recipients. Maximum allowed: ${this.securityConfig.maxEmailsPerBatch}`);
      validation.valid = false;
    }

    // Validate each recipient
    const invalidRecipients = [];
    recipients.forEach((recipient, index) => {
      const emailValidation = this.validateEmail(recipient.email);
      if (!emailValidation.valid) {
        invalidRecipients.push({ index, email: recipient.email, reason: emailValidation.reason });
      }
    });

    if (invalidRecipients.length > 0) {
      validation.errors.push(`${invalidRecipients.length} invalid email addresses found`);
      validation.valid = false;
      validation.invalidRecipients = invalidRecipients;
    }

    // Validate template
    const templateValidation = this.validateTemplate(template);
    if (!templateValidation.valid) {
      validation.errors.push(`Template validation failed: ${templateValidation.reason}`);
      validation.valid = false;
    }

    // Check rate limits
    const rateLimitCheck = this.checkRateLimit('sending');
    if (!rateLimitCheck.allowed) {
      validation.errors.push(`Rate limit exceeded: ${rateLimitCheck.reason}`);
      validation.valid = false;
      validation.retryAfter = rateLimitCheck.retryAfter;
    }

    // Security warnings
    if (recipients.length > 100) {
      validation.warnings.push('Large recipient list detected. Consider splitting into smaller batches.');
    }

    return validation;
  }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = SecurityManager;
} else if (typeof window !== 'undefined') {
  window.SecurityManager = SecurityManager;
}