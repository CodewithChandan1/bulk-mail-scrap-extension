/**
 * EmailJS Service - Handles EmailJS integration for BulkMail Pro
 * Provides email sending capabilities through EmailJS API
 */
class EmailJSService {
  constructor(storageManager = null) {
      this.config = {
        serviceId: null,
        templateId: null,
        publicKey: null,
        privateKey: null,
        isConfigured: false
      };

      this.authStatus = {
        isAuthenticated: false,
        lastValidation: null
      };

      this.limits = {
        monthlyEmailLimit: 200,
        dailyEmailLimit: 50,
        rateLimitPerMinute: 10
      };

      this.usage = {
        emailsSentToday: 0,
        emailsSentThisMonth: 0,
        lastEmailSent: null
      };

      this.storageManager = storageManager;
      this.isInitialized = false;
      this.lastValidation = null;

      this.rateLimiter = {
        requestsPerMinute: 200, // EmailJS free tier limit
        requestQueue: [],
        lastRequestTime: 0
      };

      // Event callbacks
      this.onError = null;
      this.onConfigurationChange = null;
    }

  /**
   * Initialize EmailJS service with configuration
   * @param {Object} config - EmailJS configuration
   * @returns {Promise<boolean>} Success status
   */
  async initialize(config) {
    try {
      if (!config || !config.serviceId || !config.publicKey) {
        throw new Error('EmailJS configuration is incomplete');
      }
      
      this.config = {
        serviceId: config.serviceId,
        templateId: config.templateId || 'default_template',
        publicKey: config.publicKey,
        privateKey: config.privateKey || null
      };
      
      // Test the configuration
      const testResult = await this.testConfiguration();
      if (!testResult.success) {
        throw new Error(`EmailJS configuration test failed: ${testResult.message}`);
      }
      
      this.isInitialized = true;
      console.log('EmailJS service initialized successfully');
      
      // Notify configuration change
      if (this.onConfigurationChange) {
        this.onConfigurationChange(this.config);
      }
      
      return true;
    } catch (error) {
      console.error('Error initializing EmailJS service:', error);
      if (this.onError) {
        this.onError(error, 'EmailJS Initialization');
      }
      throw error;
    }
  }

  /**
   * Send email via EmailJS
   * @param {Object} emailData - Email data
   * @returns {Promise<Object>} Send result
   */
  async sendEmail(emailData) {
    try {
      if (!this.isInitialized) {
        throw new Error('EmailJS service not initialized');
      }
      
      // Validate email data
      this.validateEmailData(emailData);
      
      // Apply rate limiting
      await this.applyRateLimit();
      
      // Prepare EmailJS parameters
      const templateParams = this.prepareTemplateParams(emailData);
      
      // Simulate EmailJS API call (replace with actual EmailJS integration)
      const result = await this.simulateEmailJSSend(templateParams);
      
      console.log('Email sent successfully via EmailJS:', result);
      return result;
    } catch (error) {
      console.error('Error sending email via EmailJS:', error);
      if (this.onError) {
        this.onError(error, 'Email Sending');
      }
      throw error;
    }
  }

  /**
   * Test EmailJS configuration
   * @returns {Promise<Object>} Test result
   */
  async testConfiguration() {
    try {
      if (!this.config.serviceId || !this.config.publicKey) {
        return { success: false, message: 'Missing required configuration' };
      }
      
      // Simulate configuration test
      await new Promise(resolve => setTimeout(resolve, 100));
      
      // For testing purposes, always succeed with valid configuration
      return { success: true, message: 'Configuration valid' };
    } catch (error) {
      return { success: false, message: error.message };
    }
  }

  /**
   * Validate email data structure
   * @private
   */
  validateEmailData(emailData) {
    const required = ['to_email', 'subject', 'message'];
    for (const field of required) {
      if (!emailData[field]) {
        throw new Error(`Missing required field: ${field}`);
      }
    }
    
    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(emailData.to_email)) {
      throw new Error(`Invalid email format: ${emailData.to_email}`);
    }
  }

  /**
   * Prepare template parameters for EmailJS
   * @private
   */
  prepareTemplateParams(emailData) {
    return {
      service_id: this.config.serviceId,
      template_id: this.config.templateId,
      user_id: this.config.publicKey,
      template_params: {
        to_email: emailData.to_email,
        to_name: emailData.to_name || emailData.to_email,
        from_name: emailData.from_name || 'BulkMail Pro',
        subject: emailData.subject,
        message: emailData.message,
        reply_to: emailData.reply_to || emailData.to_email
      }
    };
  }

  /**
   * Apply rate limiting to prevent API abuse
   * @private
   */
  async applyRateLimit() {
    const now = Date.now();
    const timeSinceLastRequest = now - this.rateLimiter.lastRequestTime;
    const minInterval = 60000 / this.rateLimiter.requestsPerMinute; // ms between requests
    
    if (timeSinceLastRequest < minInterval) {
      const delay = minInterval - timeSinceLastRequest;
      console.log(`Rate limiting: waiting ${delay}ms`);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
    
    this.rateLimiter.lastRequestTime = Date.now();
  }

  /**
   * Simulate EmailJS API call (replace with actual EmailJS integration)
   * @private
   */
  async simulateEmailJSSend(templateParams) {
    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, Math.random() * 2000 + 500));
    
    // Simulate occasional failures (10% failure rate)
    if (Math.random() < 0.1) {
      throw new Error('Simulated EmailJS API failure');
    }
    
    return {
      success: true,
      messageId: `msg_${Date.now()}_${Math.random().toString(36).substr(2)}`,
      status: 'sent',
      timestamp: new Date().toISOString()
    };
  }

  /**
   * Get service status
   * @returns {Object} Service status
   */
  getStatus() {
    return {
      initialized: this.isInitialized,
      config: {
        serviceId: !!this.config.serviceId,
        templateId: !!this.config.templateId,
        publicKey: !!this.config.publicKey,
        privateKey: !!this.config.privateKey
      },
      rateLimiter: {
        requestsPerMinute: this.rateLimiter.requestsPerMinute,
        lastRequestTime: this.rateLimiter.lastRequestTime
      }
    };
  }

  /**
   * Update configuration
   * @param {Object} newConfig - New configuration
   * @returns {Promise<boolean>} Success status
   */
  async updateConfiguration(newConfig) {
    try {
      await this.initialize(newConfig);
      return true;
    } catch (error) {
      console.error('Error updating EmailJS configuration:', error);
      return false;
    }
  }

  /**
   * Reset service
   */
  reset() {
    this.config = {
      serviceId: null,
      templateId: null,
      publicKey: null,
      privateKey: null
    };
    this.isInitialized = false;
    this.rateLimiter.lastRequestTime = 0;
    console.log('EmailJS service reset');
  }

    /**
     * Configure EmailJS credentials
     * @param {Object} credentials - EmailJS credentials
     * @returns {Promise<Object>} Configuration result
     */
    async configureCredentials(credentials) {
      try {
        if (!credentials) {
          throw new Error('Valid credentials object is required');
        }

        if (!credentials.serviceId || !credentials.publicKey) {
          throw new Error('Missing required credentials');
        }

        // Validate credential format
        this._validateCredentialFormat(credentials);

        // Store configuration
        this.config = {
          serviceId: credentials.serviceId,
          templateId: credentials.templateId || 'default_template',
          publicKey: credentials.publicKey,
          privateKey: credentials.privateKey || null,
          isConfigured: true
        };

        // Save to storage if storage manager is available
        if (this.storageManager) {
          try {
            const encryptedConfig = this._encryptConfiguration(this.config);
            await this.storageManager.saveSettings('emailjs_config', encryptedConfig);
          } catch (storageError) {
            console.warn('Failed to save EmailJS configuration to storage:', storageError);
            // Continue without storage - configuration is still valid in memory
          }
        }

        // Test the configuration
        const testResult = await this.testConfiguration();
        if (!testResult.success) {
          throw new Error(`Configuration test failed: ${testResult.message}`);
        }

        this.isInitialized = true;
        this.authStatus.isAuthenticated = true;

        return {
          success: true,
          serviceId: credentials.serviceId,
          message: 'Credentials configured successfully'
        };
      } catch (error) {
        console.error('Error configuring credentials:', error);
        throw error;
      }
    }

    /**
     * Load configuration from storage
     * @returns {Promise<boolean>} Success status
     */
    async loadConfiguration() {
      try {
        if (!this.storageManager) {
          return false;
        }

        const encryptedConfig = await this.storageManager.loadSettings('emailjs_config');
        if (!encryptedConfig) {
          return false;
        }

        const config = this._decryptConfiguration(encryptedConfig);
        this.config = config;
        this.isInitialized = true;

        return true;
      } catch (error) {
        console.error('Error loading configuration:', error);
        return false;
      }
    }

    /**
     * Validate authentication status
     * @returns {Promise<Object>} Validation result
     */
    async validateAuthentication() {
      try {
        if (!this.isInitialized || !this.config.serviceId || !this.config.publicKey) {
          return {
            isValid: false,
            requiresSetup: true,
            message: 'EmailJS not configured'
          };
        }

        // Check cache first
        const now = Date.now();
        if (this.lastValidation && (now - this.lastValidation.timestamp) < 300000) { // 5 minutes
          return this.lastValidation.result;
        }

        const testResult = await this.testConfiguration();
        const result = {
          isValid: testResult.success,
          requiresSetup: !testResult.success,
          message: testResult.message
        };

        // Cache result
        this.lastValidation = {
          timestamp: now,
          result: result
        };

        return result;
      } catch (error) {
        return {
          isValid: false,
          requiresSetup: true,
          message: error.message
        };
      }
    }

    /**
     * Get configuration status
     * @returns {Object} Configuration status
     */
    getConfigurationStatus() {
    return {
      isConfigured: this.isInitialized && !!this.config.serviceId,
      isAuthenticated: this.isInitialized,
      hasServiceId: !!this.config.serviceId,
      hasPublicKey: !!this.config.publicKey,
      hasPrivateKey: !!this.config.privateKey,
      serviceId: this.config.serviceId,
      limits: this.limits,
      usage: this.usage
    };
  }

    /**
     * Update service limits
     * @param {Object} limits - New service limits
     * @returns {boolean} Success status
     */
    updateServiceLimits(limits) {
    try {
      if (!limits || typeof limits !== 'object') {
        return false;
      }

      if (limits.monthlyEmailLimit && limits.monthlyEmailLimit > 0) {
        this.limits.monthlyEmailLimit = limits.monthlyEmailLimit;
      }

      if (limits.dailyEmailLimit && limits.dailyEmailLimit > 0) {
        this.limits.dailyEmailLimit = limits.dailyEmailLimit;
      }
      
      if (limits.rateLimitPerMinute && limits.rateLimitPerMinute > 0) {
        this.limits.rateLimitPerMinute = limits.rateLimitPerMinute;
      }

      return true;
    } catch (error) {
      console.error('Error updating service limits:', error);
      return false;
    }
  }

    /**
     * Check service limits before sending
     * @param {number} emailCount - Number of emails to send
     * @returns {Object} Limit check result
     */
    checkServiceLimits(emailCount) {
      const result = {
        canSend: true,
        errors: [],
        warnings: []
      };

      // Check daily limit
      if (this.usage.emailsSentToday + emailCount > this.limits.dailyEmailLimit) {
        result.canSend = false;
        result.errors.push('Daily limit exceeded');
      }

      // Check monthly limit
      if (this.usage.emailsSentThisMonth + emailCount > this.limits.monthlyEmailLimit) {
        result.canSend = false;
        result.errors.push('Monthly limit exceeded');
      }

      // Check for warnings (90% of limits)
      if (this.usage.emailsSentToday + emailCount > this.limits.dailyEmailLimit * 0.9) {
        result.warnings.push('Approaching daily email limit');
      }

      if (this.usage.emailsSentThisMonth + emailCount > this.limits.monthlyEmailLimit * 0.9) {
        result.warnings.push('Approaching monthly email limit');
      }

      return result;
    }

    /**
     * Record email usage
     * @param {number} count - Number of emails sent
     * @returns {boolean} Success status
     */
    recordEmailUsage(count = 1) {
      try {
        this.usage.emailsSentToday += count;
        this.usage.emailsSentThisMonth += count;
        this.usage.lastEmailSent = new Date();
        return true;
      } catch (error) {
        console.error('Error recording email usage:', error);
        return false;
      }
    }

    /**
     * Clear configuration and authentication
     * @returns {Promise<boolean>} Success status
     */
    async clearConfiguration() {
      try {
        // Clear in-memory configuration
        this.config = {
          serviceId: null,
          templateId: null,
          publicKey: null,
          privateKey: null,
          isConfigured: false
        };
        this.isInitialized = false;
        this.authStatus.isAuthenticated = false;
        this.lastValidation = null;

        // Clear stored configuration
        if (this.storageManager) {
          await this.storageManager.saveSettings('emailjs_config', null);
        }

        return true;
      } catch (error) {
        console.error('Error clearing configuration:', error);
        return false;
      }
    }

    /**
     * Validate credential format
     * @private
     */
    _validateCredentialFormat(credentials) {
      // Validate service ID format
      if (credentials.serviceId && credentials.serviceId.includes('@')) {
        throw new Error('Invalid service ID format');
      }

      // Validate public key format
      if (credentials.publicKey && credentials.publicKey.includes('@')) {
        throw new Error('Invalid public key format');
      }
    }

    /**
     * Encrypt configuration for storage
     * @private
     */
    _encryptConfiguration(config) {
      try {
        // Simple encryption for demo purposes
        // In production, use proper encryption
        const data = JSON.stringify(config);
        const encrypted = Buffer.from(data).toString('base64');

        return {
          encrypted: true,
          data: encrypted,
          timestamp: Date.now()
        };
      } catch (error) {
        throw new Error('Failed to encrypt configuration');
      }
    }

    /**
     * Decrypt configuration from storage
     * @private
     */
    _decryptConfiguration(encryptedConfig) {
      try {
        if (!encryptedConfig || !encryptedConfig.encrypted) {
          throw new Error('Invalid encrypted configuration');
        }

        const data = Buffer.from(encryptedConfig.data, 'base64').toString();
        return JSON.parse(data);
      } catch (error) {
        throw new Error('Failed to decrypt configuration');
      }
    }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = EmailJSService;
} else if (typeof window !== 'undefined') {
  window.EmailJSService = EmailJSService;
}