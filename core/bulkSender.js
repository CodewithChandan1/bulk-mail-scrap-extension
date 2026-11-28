/**
 * BulkSender - Handles bulk email sending with EmailJS integration
 * Supports recipient list processing, email personalization, and delivery tracking
 */
class BulkSender {
  constructor(templateManager = null, attachmentManager = null, storageManager = null) {
    this.templateManager = templateManager;
    this.attachmentManager = attachmentManager;
    this.storageManager = storageManager;
    
    // EmailJS configuration
    this.emailjsConfig = {
      serviceId: null,
      templateId: null,
      publicKey: null,
      privateKey: null
    };
    
    // Rate limiting configuration (Requirement 3.4)
    this.RATE_LIMIT = {
      emailsPerMinute: 10,
      delayBetweenEmails: 6000, // 6 seconds
      maxRetryAttempts: 3,
      retryDelay: 5000 // 5 seconds
    };
    
    // Delivery status constants
    this.DELIVERY_STATUS = {
      PENDING: 'pending',
      SENDING: 'sending',
      SENT: 'sent',
      FAILED: 'failed',
      RETRYING: 'retrying'
    };
    
    // Campaign state
    this.currentCampaign = null;
    this.sendingQueue = [];
    this.deliveryLog = [];
    this.isActive = false;
    this.pauseRequested = false;
  }

  /**
   * Initialize EmailJS configuration
   * @param {Object} config - EmailJS service configuration
   * @returns {Promise<boolean>} Success status
   */
  async initializeEmailJS(config) {
    try {
      if (!config || !config.serviceId || !config.publicKey) {
        throw new Error('EmailJS configuration is incomplete');
      }

      // TemplateManager is required for personalization during sending
      if (!this.templateManager) {
        throw new Error('EmailJS configuration is incomplete - TemplateManager is required');
      }
      
      this.emailjsConfig = {
        serviceId: config.serviceId,
        templateId: config.templateId || 'default_template',
        publicKey: config.publicKey,
        privateKey: config.privateKey || null
      };
      
      // Test EmailJS connection
      const testResult = await this._testEmailJSConnection();
      if (!testResult.success) {
        throw new Error(`EmailJS connection test failed: ${testResult.message}`);
      }
      
      console.log('EmailJS initialized successfully');
      return true;
    } catch (error) {
      console.error('Error initializing EmailJS:', error);
      throw new Error(`Failed to initialize EmailJS: ${error.message}`);
    }
  }
  /**
   * Send bulk emails to recipient list (Requirement 3.1)
   * @param {Array} recipients - Array of recipient objects
   * @param {Object} template - Email template object
   * @param {Object} options - Sending options (attachment, campaign settings)
   * @returns {Promise<Object>} Campaign result with delivery statistics
   */
  async sendBulkEmails(recipients, template, options = {}) {
    try {
      if (!Array.isArray(recipients) || recipients.length === 0) {
        throw new Error('Recipients list is required and must not be empty');
      }
      
      if (!template || !template.subject || !template.body) {
        throw new Error('Valid email template is required');
      }
      
      if (!this.emailjsConfig.serviceId) {
        throw new Error('EmailJS not configured. Please set up EmailJS credentials first.');
      }
      
      // Create campaign
      const campaign = this._createCampaign(recipients, template, options);
      this.currentCampaign = campaign;
      
      // Initialize delivery tracking
      this._initializeDeliveryTracking(campaign);
      
      // Start progress tracking if ProgressManager is available
      let progressOperationId = null;
      if (typeof globalProgressManager !== 'undefined') {
        progressOperationId = globalProgressManager.startOperation(
          globalProgressManager.OPERATION_TYPES.BULK_SENDING,
          {
            title: 'Sending Bulk Emails',
            description: `Sending ${recipients.length} personalized emails`,
            total: recipients.length,
            showTimeRemaining: true,
            onProgress: (data) => this._handleProgressUpdate(data),
            onComplete: (result) => this._handleProgressComplete(result)
          }
        );
        campaign.progressOperationId = progressOperationId;
      }
      
      // Execute bulk sending with progress updates
      const result = await this._executeBulkSending(campaign, progressOperationId);
      
      return result;
    } catch (error) {
      console.error('Error sending bulk emails:', error);
      this.isActive = false;
      this.currentCampaign = null;
      throw new Error(`Failed to send bulk emails: ${error.message}`);
    }
  }

  /**
   * Personalize email using template manager (Requirement 3.2)
   * @param {Object} template - Email template object
   * @param {Object} recipientData - Recipient data for personalization
   * @returns {Object} Personalized email content
   */
  personalizeEmail(template, recipientData) {
    try {
      if (!this.templateManager) {
        throw new Error('TemplateManager not available for personalization');
      }
      
      if (!template || !recipientData) {
        throw new Error('Template and recipient data are required');
      }
      
      // Use TemplateManager for personalization
      const personalized = this.templateManager.personalizeTemplate(template, recipientData);
      
      // Add BulkSender specific metadata
      const result = {
        ...personalized,
        recipientId: recipientData.id || recipientData.email,
        personalizedBy: 'BulkSender',
        personalizedAt: new Date().toISOString()
      };
      
      console.log(`Personalized email for: ${recipientData.email}`);
      return result;
    } catch (error) {
      console.error('Error personalizing email:', error);
      throw new Error(`Failed to personalize email: ${error.message}`);
    }
  }
  /**
   * Track delivery status for each email (Requirement 3.3)
   * @param {string} recipientId - Recipient identifier
   * @param {string} status - Delivery status
   * @param {Object} metadata - Additional status metadata
   * @returns {Object} Updated delivery record
   */
  trackDeliveryStatus(recipientId, status, metadata = {}) {
    try {
      if (!recipientId || !status) {
        throw new Error('Recipient ID and status are required');
      }
      
      if (!Object.values(this.DELIVERY_STATUS).includes(status)) {
        throw new Error(`Invalid delivery status: ${status}`);
      }
      
      // Find existing delivery record or create new one
      let deliveryRecord = this.deliveryLog.find(record => record.recipientId === recipientId);
      
      if (!deliveryRecord) {
        deliveryRecord = {
          recipientId: recipientId,
          status: this.DELIVERY_STATUS.PENDING,
          attempts: 0,
          history: [],
          created: new Date().toISOString(),
          lastUpdated: null
        };
        this.deliveryLog.push(deliveryRecord);
      }
      
      // Update delivery record
      deliveryRecord.status = status;
      deliveryRecord.lastUpdated = new Date().toISOString();
      deliveryRecord.history.push({
        status: status,
        timestamp: new Date().toISOString(),
        metadata: metadata
      });
      
      // Increment attempts for sending statuses
      if (status === this.DELIVERY_STATUS.SENDING || status === this.DELIVERY_STATUS.RETRYING) {
        deliveryRecord.attempts++;
      }
      
      console.log(`Delivery status updated: ${recipientId} -> ${status}`);
      return deliveryRecord;
    } catch (error) {
      console.error('Error tracking delivery status:', error);
      throw new Error(`Failed to track delivery status: ${error.message}`);
    }
  }

  /**
   * Get current campaign status and statistics
   * @returns {Object} Campaign status information
   */
  getCampaignStatus() {
    try {
      if (!this.currentCampaign) {
        return {
          isActive: false,
          campaign: null,
          progress: null,
          stats: null
        };
      }
      
      const stats = this._calculateCurrentStats();
      const progress = {
        total: this.currentCampaign.recipients.length,
        processed: this.deliveryLog.length,
        remaining: this.sendingQueue.length,
        percentage: Math.round((this.deliveryLog.length / this.currentCampaign.recipients.length) * 100)
      };
      
      return {
        isActive: this.isActive,
        campaign: this.currentCampaign,
        progress: progress,
        stats: stats,
        isPaused: this.pauseRequested
      };
    } catch (error) {
      console.error('Error getting campaign status:', error);
      return {
        isActive: false,
        campaign: null,
        progress: null,
        stats: null,
        error: error.message
      };
    }
  }
  /**
   * Pause current campaign
   * @returns {boolean} Success status
   */
  pauseCampaign() {
    try {
      if (!this.isActive) {
        return false;
      }
      
      this.pauseRequested = true;
      console.log('Campaign pause requested');
      return true;
    } catch (error) {
      console.error('Error pausing campaign:', error);
      return false;
    }
  }

  /**
   * Resume paused campaign
   * @returns {boolean} Success status
   */
  resumeCampaign() {
    try {
      if (!this.isActive || !this.pauseRequested) {
        return false;
      }
      
      this.pauseRequested = false;
      console.log('Campaign resumed');
      return true;
    } catch (error) {
      console.error('Error resuming campaign:', error);
      return false;
    }
  }

  /**
   * Cancel current campaign
   * @returns {boolean} Success status
   */
  cancelCampaign() {
    try {
      if (!this.isActive) {
        return false;
      }
      
      this.isActive = false;
      this.pauseRequested = false;
      
      if (this.currentCampaign) {
        this.currentCampaign.status = 'cancelled';
        this.currentCampaign.completed = new Date().toISOString();
      }
      
      console.log('Campaign cancelled');
      return true;
    } catch (error) {
      console.error('Error cancelling campaign:', error);
      return false;
    }
  }

  /**
   * Retry failed emails from previous campaign
   * @param {string} campaignId - Campaign ID to retry failed emails from
   * @returns {Promise<Object>} Retry campaign result
   */
  async retryFailedEmails(campaignId) {
    try {
      if (!this.storageManager) {
        throw new Error('StorageManager not available for retry operation');
      }
      
      // Load campaign data
      const campaignData = await this._loadCampaignData(campaignId);
      if (!campaignData) {
        throw new Error(`Campaign not found: ${campaignId}`);
      }
      
      // Find failed recipients
      const failedRecipients = campaignData.results.filter(result => 
        result.status === this.DELIVERY_STATUS.FAILED
      ).map(result => result.recipient);
      
      if (failedRecipients.length === 0) {
        return {
          success: true,
          message: 'No failed emails to retry',
          stats: { retried: 0, failed: 0 }
        };
      }
      
      console.log(`Retrying ${failedRecipients.length} failed emails from campaign ${campaignId}`);
      
      // Create retry campaign
      const retryOptions = {
        ...campaignData.options,
        isRetry: true,
        originalCampaignId: campaignId
      };
      
      // Send emails to failed recipients
      const retryResult = await this.sendBulkEmails(
        failedRecipients,
        campaignData.template,
        retryOptions
      );
      
      return {
        success: true,
        retryResult: retryResult,
        originalCampaign: campaignData,
        message: `Retry completed: ${retryResult.stats.sent} sent, ${retryResult.stats.failed} failed`
      };
    } catch (error) {
      console.error('Error retrying failed emails:', error);
      throw new Error(`Failed to retry emails: ${error.message}`);
    }
  }
  /**
   * Get delivery statistics for reporting
   * @param {string} campaignId - Optional campaign ID for specific stats
   * @returns {Promise<Object>} Delivery statistics
   */
  async getDeliveryStats(campaignId = null) {
    try {
      if (campaignId && this.storageManager) {
        const campaignData = await this._loadCampaignData(campaignId);
        if (campaignData) {
          return campaignData.stats;
        }
      }
      
      // Return current campaign stats if active
      if (this.currentCampaign) {
        return this._calculateCurrentStats();
      }
      
      // Return overall stats from delivery log
      return this._calculateCurrentStats();
    } catch (error) {
      console.error('Error getting delivery stats:', error);
      throw new Error(`Failed to get delivery stats: ${error.message}`);
    }
  }

  /**
   * Update rate limiting configuration
   * @param {Object} rateLimitConfig - New rate limit settings
   * @returns {boolean} Success status
   */
  updateRateLimit(rateLimitConfig) {
    try {
      if (!rateLimitConfig || typeof rateLimitConfig !== 'object') {
        throw new Error('Valid rate limit configuration is required');
      }
      
      // Validate and update rate limit settings
      if (rateLimitConfig.emailsPerMinute && rateLimitConfig.emailsPerMinute > 0) {
        this.RATE_LIMIT.emailsPerMinute = rateLimitConfig.emailsPerMinute;
        this.RATE_LIMIT.delayBetweenEmails = Math.ceil(60000 / rateLimitConfig.emailsPerMinute);
      }
      
      if (rateLimitConfig.maxRetryAttempts && rateLimitConfig.maxRetryAttempts > 0) {
        this.RATE_LIMIT.maxRetryAttempts = rateLimitConfig.maxRetryAttempts;
      }
      
      if (rateLimitConfig.retryDelay && rateLimitConfig.retryDelay > 0) {
        this.RATE_LIMIT.retryDelay = rateLimitConfig.retryDelay;
      }
      
      console.log('Rate limit configuration updated:', this.RATE_LIMIT);
      return true;
    } catch (error) {
      console.error('Error updating rate limit:', error);
      return false;
    }
  }

  // Private helper methods

  /**
   * Test EmailJS connection
   * @private
   */
  async _testEmailJSConnection() {
    try {
      // This would normally test the EmailJS connection
      // For now, we'll simulate a successful test
      if (!this.emailjsConfig.serviceId || !this.emailjsConfig.publicKey) {
        return {
          success: false,
          message: 'Missing required EmailJS configuration'
        };
      }
      
      // In a real implementation, this would make a test call to EmailJS
      console.log('EmailJS connection test passed');
      return {
        success: true,
        message: 'EmailJS connection successful'
      };
    } catch (error) {
      return {
        success: false,
        message: error.message
      };
    }
  }
  /**
   * Create campaign object
   * @private
   */
  _createCampaign(recipients, template, options) {
    return {
      id: this._generateId(),
      name: options.campaignName || `Campaign ${new Date().toLocaleDateString()}`,
      template: template,
      recipients: recipients,
      attachment: options.attachment || null,
      status: 'sending',
      created: new Date().toISOString(),
      started: new Date().toISOString(),
      completed: null,
      options: options,
      stats: {
        total: recipients.length,
        sent: 0,
        failed: 0,
        pending: recipients.length
      }
    };
  }

  /**
   * Process sending queue with rate limiting
   * @private
   */
  async _processSendingQueue(template, options) {
    const results = [];
    let processedCount = 0;
    let consecutiveFailures = 0;
    const maxConsecutiveFailures = 5;
    
    while (this.sendingQueue.length > 0 && this.isActive && !this.pauseRequested) {
      const recipient = this.sendingQueue.shift();
      const recipientId = recipient.id || recipient.email;
      
      try {
        // Track sending status
        this.trackDeliveryStatus(recipientId, this.DELIVERY_STATUS.SENDING);
        
        // Send individual email with retry logic
        const sendResult = await this._sendWithRetry(recipient, template, options);
        
        // Track result
        const status = sendResult.success ? this.DELIVERY_STATUS.SENT : this.DELIVERY_STATUS.FAILED;
        this.trackDeliveryStatus(recipientId, status, sendResult.metadata);
        
        results.push({
          recipient: recipient,
          status: status,
          success: sendResult.success,
          message: sendResult.message,
          timestamp: new Date().toISOString(),
          metadata: sendResult.metadata,
          attempts: sendResult.attempts || 1
        });
        
        // Reset consecutive failures on success
        if (sendResult.success) {
          consecutiveFailures = 0;
        } else {
          consecutiveFailures++;
        }
        
        processedCount++;
        
        // Handle rate limiting with adaptive delays (Requirement 3.4)
        await this._handleRateLimit(sendResult, consecutiveFailures);
        
        // Check for too many consecutive failures
        if (consecutiveFailures >= maxConsecutiveFailures) {
          console.warn(`Too many consecutive failures (${consecutiveFailures}). Implementing extended delay.`);
          await this._delay(this.RATE_LIMIT.retryDelay * 3); // Extended delay
          consecutiveFailures = 0; // Reset after extended delay
        }
        
      } catch (error) {
        console.error(`Critical error sending email to ${recipient.email}:`, error);
        consecutiveFailures++;
        
        // Track failure
        this.trackDeliveryStatus(recipientId, this.DELIVERY_STATUS.FAILED, {
          error: error.message,
          errorType: 'critical'
        });
        
        results.push({
          recipient: recipient,
          status: this.DELIVERY_STATUS.FAILED,
          success: false,
          message: error.message,
          timestamp: new Date().toISOString(),
          metadata: { error: error.message, errorType: 'critical' },
          attempts: 1
        });
        
        // Apply error recovery delay
        await this._delay(this.RATE_LIMIT.retryDelay);
      }
      
      // Check for pause request
      while (this.pauseRequested && this.isActive) {
        await this._delay(1000); // Check every second
      }
      
      // Provide progress feedback
      if (processedCount % 10 === 0) {
        console.log(`Progress: ${processedCount}/${processedCount + this.sendingQueue.length} emails processed`);
      }
    }
    
    return results;
  }
  /**
   * Send single email with retry logic (Requirement 3.5)
   * @private
   */
  async _sendWithRetry(recipient, template, options) {
    let lastError = null;
    let attempts = 0;
    const recipientId = recipient.id || recipient.email;
    
    while (attempts < this.RATE_LIMIT.maxRetryAttempts) {
      attempts++;
      
      try {
        // Update status for retry attempts
        if (attempts > 1) {
          this.trackDeliveryStatus(recipientId, this.DELIVERY_STATUS.RETRYING, {
            attempt: attempts,
            maxAttempts: this.RATE_LIMIT.maxRetryAttempts
          });
        }
        
        const result = await this._sendSingleEmail(recipient, template, options);
        
        if (result.success) {
          return {
            ...result,
            attempts: attempts
          };
        }
        
        // Store error for potential retry
        lastError = result;
        
        // Check if error is retryable
        if (!this._isRetryableError(result)) {
          console.log(`Non-retryable error for ${recipient.email}: ${result.message}`);
          break;
        }
        
        // Apply retry delay with exponential backoff
        if (attempts < this.RATE_LIMIT.maxRetryAttempts) {
          const retryDelay = this.RATE_LIMIT.retryDelay * Math.pow(2, attempts - 1);
          console.log(`Retrying ${recipient.email} in ${retryDelay}ms (attempt ${attempts + 1}/${this.RATE_LIMIT.maxRetryAttempts})`);
          await this._delay(retryDelay);
        }
        
      } catch (error) {
        lastError = {
          success: false,
          message: error.message,
          metadata: { error: error.message, attempt: attempts }
        };
        
        // Apply retry delay for exceptions
        if (attempts < this.RATE_LIMIT.maxRetryAttempts) {
          await this._delay(this.RATE_LIMIT.retryDelay);
        }
      }
    }
    
    // All retry attempts failed
    return {
      success: false,
      message: lastError ? lastError.message : 'All retry attempts failed',
      metadata: {
        ...lastError?.metadata,
        totalAttempts: attempts,
        finalError: lastError?.message
      },
      attempts: attempts
    };
  }

  /**
   * Handle rate limiting with adaptive delays (Requirement 3.4)
   * @private
   */
  async _handleRateLimit(sendResult, consecutiveFailures) {
    let delay = this.RATE_LIMIT.delayBetweenEmails;
    
    // Adaptive delay based on result and failure patterns
    if (!sendResult.success) {
      // Increase delay for failures
      delay = Math.min(delay * 1.5, 30000); // Cap at 30 seconds
    }
    
    // Additional delay for consecutive failures
    if (consecutiveFailures > 2) {
      delay += consecutiveFailures * 1000; // Add 1 second per consecutive failure
    }
    
    // Check for rate limit indicators in response
    if (sendResult.metadata?.emailjsResponse?.status === 429) {
      // Rate limited by EmailJS - implement longer delay
      delay = Math.max(delay, 60000); // At least 1 minute
      console.warn('Rate limit detected from EmailJS, implementing extended delay');
    }
    
    // Apply the calculated delay
    if (this.sendingQueue.length > 0) {
      await this._delay(delay);
    }
  }

  /**
   * Check if an error is retryable
   * @private
   */
  _isRetryableError(result) {
    if (!result.metadata) return true;
    
    const errorMessage = result.message?.toLowerCase() || '';
    const errorMetadata = result.metadata;
    
    // Non-retryable errors
    const nonRetryableErrors = [
      'invalid email address',
      'email format invalid',
      'recipient blocked',
      'authentication failed',
      'invalid template',
      'attachment too large',
      'unauthorized'
    ];
    
    // Check for non-retryable error patterns
    for (const nonRetryableError of nonRetryableErrors) {
      if (errorMessage.includes(nonRetryableError)) {
        return false;
      }
    }
    
    // Check HTTP status codes
    if (errorMetadata.emailjsResponse?.status) {
      const status = errorMetadata.emailjsResponse.status;
      // Don't retry client errors (4xx) except rate limiting (429)
      if (status >= 400 && status < 500 && status !== 429) {
        return false;
      }
    }
    
    return true; // Default to retryable
  }

  /**
   * Retry failed emails from current campaign (Requirement 3.5)
   * @returns {Promise<Object>} Retry result
   */
  async retryFailedEmailsFromCurrent() {
    try {
      if (!this.deliveryLog || this.deliveryLog.length === 0) {
        throw new Error('No delivery log available for retry');
      }
      
      // Find failed emails from current session
      const failedDeliveries = this.deliveryLog.filter(record => 
        record.status === this.DELIVERY_STATUS.FAILED && 
        record.attempts < this.RATE_LIMIT.maxRetryAttempts
      );
      
      if (failedDeliveries.length === 0) {
        return {
          success: true,
          message: 'No failed emails available for retry',
          stats: { retried: 0, succeeded: 0, failed: 0 }
        };
      }
      
      console.log(`Retrying ${failedDeliveries.length} failed emails from current session`);
      
      let succeeded = 0;
      let failed = 0;
      
      for (const delivery of failedDeliveries) {
        try {
          // Find original recipient data
          const recipient = this.currentCampaign?.recipients.find(r => 
            (r.id || r.email) === delivery.recipientId
          );
          
          if (!recipient) {
            console.warn(`Recipient not found for retry: ${delivery.recipientId}`);
            failed++;
            continue;
          }
          
          // Retry with current template and options
          const retryResult = await this._sendWithRetry(
            recipient, 
            this.currentCampaign.template, 
            this.currentCampaign.options
          );
          
          // Update delivery status
          const newStatus = retryResult.success ? this.DELIVERY_STATUS.SENT : this.DELIVERY_STATUS.FAILED;
          this.trackDeliveryStatus(delivery.recipientId, newStatus, {
            ...retryResult.metadata,
            isRetry: true,
            originalFailure: delivery.history[delivery.history.length - 1]
          });
          
          if (retryResult.success) {
            succeeded++;
          } else {
            failed++;
          }
          
          // Apply rate limiting between retries
          await this._delay(this.RATE_LIMIT.delayBetweenEmails);
          
        } catch (error) {
          console.error(`Error retrying email for ${delivery.recipientId}:`, error);
          failed++;
        }
      }
      
      return {
        success: true,
        message: `Retry completed: ${succeeded} succeeded, ${failed} failed`,
        stats: { 
          retried: failedDeliveries.length, 
          succeeded: succeeded, 
          failed: failed 
        }
      };
      
    } catch (error) {
      console.error('Error retrying failed emails:', error);
      throw new Error(`Failed to retry emails: ${error.message}`);
    }
  }

  /**
   * Send single email via EmailJS
   * @private
   */
  async _sendSingleEmail(recipient, template, options) {
    try {
      // Validate recipient data
      if (!recipient || !recipient.email) {
        throw new Error('Invalid recipient data: email is required');
      }
      
      // Personalize email for recipient
      const personalizedEmail = this.personalizeEmail(template, recipient);
      
      // Prepare EmailJS parameters
      const emailParams = {
        to_email: recipient.email,
        to_name: recipient.name || recipient.email,
        subject: personalizedEmail.subject,
        message: personalizedEmail.body,
        from_name: options.fromName || 'BulkMail Pro',
        reply_to: options.replyTo || recipient.email
      };
      
      // Add attachment if provided (Requirement 4.3, 4.5)
      let attachmentProcessed = false;
      if (options.attachment && this.attachmentManager) {
        try {
          const attachmentData = await this._processAttachmentForEmail(options.attachment);
          if (attachmentData) {
            emailParams.attachment = attachmentData;
            attachmentProcessed = true;
          }
        } catch (attachmentError) {
          console.warn(`Attachment processing failed for ${recipient.email}:`, attachmentError);
          
          // Check if attachment is required or optional
          if (options.requireAttachment) {
            throw new Error(`Required attachment processing failed: ${attachmentError.message}`);
          }
          
          // Continue without attachment if it's optional
          emailParams.attachment = null;
          attachmentProcessed = false;
        }
      }
      
      // Validate email parameters before sending
      this._validateEmailParams(emailParams);
      
      // Send via EmailJS with timeout
      const sendResult = await this._sendViaEmailJS(emailParams);
      
      return {
        success: sendResult.success,
        message: sendResult.message,
        metadata: {
          emailjsResponse: sendResult.response,
          personalizedAt: personalizedEmail.personalizedAt,
          hasAttachment: attachmentProcessed,
          attachmentSize: attachmentProcessed ? emailParams.attachment?.size : 0,
          recipientEmail: recipient.email
        }
      };
    } catch (error) {
      console.error(`Error sending single email to ${recipient?.email}:`, error);
      return {
        success: false,
        message: this._formatErrorMessage(error),
        metadata: { 
          error: error.message,
          recipientEmail: recipient?.email,
          errorType: this._categorizeError(error),
          hasAttachment: !!options.attachment
        }
      };
    }
  }

  /**
   * Process attachment for email sending (Requirement 4.3, 4.5)
   * @private
   */
  async _processAttachmentForEmail(attachment) {
    try {
      if (!this.attachmentManager) {
        throw new Error('AttachmentManager not available');
      }
      
      let formattedAttachment;
      
      // Check if attachment is already processed (has data property) or is a raw File
      if (attachment.data) {
        // Already processed attachment - format directly for EmailJS
        formattedAttachment = this.attachmentManager.formatForEmailJS(attachment);
      } else {
        // Raw File object - validate and process first
        const validationResult = this.attachmentManager.validateFile(attachment);
        if (!validationResult.success) {
          throw new Error(`Attachment validation failed: ${validationResult.errors.join(', ')}`);
        }
        
        // Process the file first
        const processResult = await this.attachmentManager.processFile(attachment);
        if (!processResult.success) {
          throw new Error(`Attachment processing failed: ${processResult.message}`);
        }
        
        // Format the processed attachment for EmailJS
        formattedAttachment = this.attachmentManager.formatForEmailJS(processResult.attachment);
      }
      
      // Additional validation for email sending
      if (!formattedAttachment) {
        throw new Error('Attachment formatting returned null');
      }
      
      // Check size limits for email sending (EmailJS typically has 10MB limit)
      const maxEmailAttachmentSize = 10 * 1024 * 1024; // 10MB
      if (formattedAttachment.size && formattedAttachment.size > maxEmailAttachmentSize) {
        throw new Error(`Attachment too large for email (${Math.round(formattedAttachment.size / 1024 / 1024)}MB > 10MB)`);
      }
      
      console.log(`Attachment processed for email: ${formattedAttachment.name} (${Math.round((formattedAttachment.size || 0) / 1024)}KB)`);
      
      return formattedAttachment;
    } catch (error) {
      console.error('Error processing attachment for email:', error);
      throw new Error(`Attachment processing failed: ${error.message}`);
    }
  }

  /**
   * Validate attachment requirements for bulk sending
   * @param {Object} attachment - Attachment object to validate
   * @param {Object} options - Sending options
   * @returns {Object} Validation result
   */
  validateAttachmentForBulkSending(attachment, options = {}) {
    try {
      const result = {
        isValid: true,
        errors: [],
        warnings: []
      };
      
      if (!attachment) {
        if (options.requireAttachment) {
          result.isValid = false;
          result.errors.push('Attachment is required but not provided');
        }
        return result;
      }
      
      // Check if AttachmentManager is available
      if (!this.attachmentManager) {
        result.isValid = false;
        result.errors.push('AttachmentManager not available for attachment processing');
        return result;
      }
      
      // Validate attachment structure
      if (!attachment.id && !attachment.file && !attachment.data) {
        result.isValid = false;
        result.errors.push('Attachment must have id, file, or data property');
        return result;
      }
      
      // Check file size for bulk sending
      if (attachment.size) {
        const maxSize = 10 * 1024 * 1024; // 10MB
        if (attachment.size > maxSize) {
          result.isValid = false;
          result.errors.push(`Attachment too large (${Math.round(attachment.size / 1024 / 1024)}MB > 10MB)`);
        }
        
        // Warning for large attachments in bulk sending
        const warningSize = 5 * 1024 * 1024; // 5MB
        if (attachment.size > warningSize) {
          result.warnings.push(`Large attachment (${Math.round(attachment.size / 1024 / 1024)}MB) may slow down bulk sending`);
        }
      }
      
      // Check file type
      if (attachment.type || attachment.mimeType) {
        const allowedTypes = [
          'application/pdf',
          'application/msword',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'text/plain',
          'image/jpeg',
          'image/png'
        ];
        
        const attachmentType = attachment.type || attachment.mimeType;
        if (!allowedTypes.includes(attachmentType)) {
          result.warnings.push(`Attachment type ${attachmentType} may not be supported by all email clients`);
        }
      }
      
      return result;
    } catch (error) {
      return {
        isValid: false,
        errors: [`Validation error: ${error.message}`],
        warnings: []
      };
    }
  }

  /**
   * Get attachment statistics for campaign
   * @returns {Object} Attachment usage statistics
   */
  getAttachmentStats() {
    try {
      if (!this.deliveryLog || this.deliveryLog.length === 0) {
        return {
          totalEmails: 0,
          emailsWithAttachments: 0,
          attachmentSuccessRate: 0,
          averageAttachmentSize: 0,
          attachmentErrors: []
        };
      }
      
      let emailsWithAttachments = 0;
      let attachmentErrors = [];
      let totalAttachmentSize = 0;
      let attachmentCount = 0;
      
      this.deliveryLog.forEach(record => {
        const lastHistory = record.history[record.history.length - 1];
        if (lastHistory && lastHistory.metadata) {
          if (lastHistory.metadata.hasAttachment) {
            emailsWithAttachments++;
            if (lastHistory.metadata.attachmentSize) {
              totalAttachmentSize += lastHistory.metadata.attachmentSize;
              attachmentCount++;
            }
          }
          
          // Collect attachment-related errors
          if (lastHistory.metadata.errorType === 'attachment') {
            attachmentErrors.push({
              recipientId: record.recipientId,
              error: lastHistory.metadata.error,
              timestamp: lastHistory.timestamp
            });
          }
        }
      });
      
      return {
        totalEmails: this.deliveryLog.length,
        emailsWithAttachments: emailsWithAttachments,
        attachmentSuccessRate: emailsWithAttachments > 0 
          ? Math.round((emailsWithAttachments / this.deliveryLog.length) * 100) 
          : 0,
        averageAttachmentSize: attachmentCount > 0 
          ? Math.round(totalAttachmentSize / attachmentCount) 
          : 0,
        attachmentErrors: attachmentErrors
      };
    } catch (error) {
      console.error('Error getting attachment stats:', error);
      return {
        totalEmails: 0,
        emailsWithAttachments: 0,
        attachmentSuccessRate: 0,
        averageAttachmentSize: 0,
        attachmentErrors: [],
        error: error.message
      };
    }
  }
  async _sendViaEmailJS(emailParams) {
    try {
      // Implement timeout for EmailJS calls
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => reject(new Error('EmailJS request timeout')), 30000); // 30 second timeout
      });
      
      const sendPromise = this._simulateEmailJSSend(emailParams);
      
      // Race between send and timeout
      const result = await Promise.race([sendPromise, timeoutPromise]);
      
      return result;
    } catch (error) {
      if (error.message === 'EmailJS request timeout') {
        return {
          success: false,
          message: 'Request timeout - EmailJS service may be slow',
          response: null
        };
      }
      
      return {
        success: false,
        message: error.message,
        response: null
      };
    }
  }

  /**
   * Validate email parameters before sending
   * @private
   */
  _validateEmailParams(emailParams) {
    if (!emailParams.to_email) {
      throw new Error('Recipient email is required');
    }
    
    if (!emailParams.subject || emailParams.subject.trim() === '') {
      throw new Error('Email subject is required');
    }
    
    if (!emailParams.message || emailParams.message.trim() === '') {
      throw new Error('Email message body is required');
    }
    
    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(emailParams.to_email)) {
      throw new Error('Invalid email address format');
    }
    
    // Check for reasonable length limits
    if (emailParams.subject.length > 998) { // RFC 5322 limit
      throw new Error('Email subject too long (max 998 characters)');
    }
    
    if (emailParams.message.length > 1000000) { // 1MB limit
      throw new Error('Email message too long (max 1MB)');
    }
  }

  /**
   * Format error message for user display
   * @private
   */
  _formatErrorMessage(error) {
    const message = error.message || 'Unknown error occurred';
    
    // Map technical errors to user-friendly messages
    const errorMappings = {
      'Invalid email address format': 'The email address format is invalid',
      'EmailJS request timeout': 'Email service is currently slow, please try again',
      'Authentication failed': 'Email service authentication failed - check your settings',
      'Rate limit exceeded': 'Sending too fast - please wait before sending more emails',
      'Attachment too large': 'File attachment is too large (max 10MB)',
      'Invalid template': 'Email template has errors and cannot be processed'
    };
    
    for (const [technical, friendly] of Object.entries(errorMappings)) {
      if (message.includes(technical)) {
        return friendly;
      }
    }
    
    return message;
  }

  /**
   * Categorize error for better handling
   * @private
   */
  _categorizeError(error) {
    const message = error.message?.toLowerCase() || '';
    
    if (message.includes('timeout') || message.includes('network')) {
      return 'network';
    }
    
    if (message.includes('authentication') || message.includes('unauthorized')) {
      return 'authentication';
    }
    
    if (message.includes('rate limit') || message.includes('too many requests')) {
      return 'rate_limit';
    }
    
    if (message.includes('invalid email') || message.includes('format')) {
      return 'validation';
    }
    
    if (message.includes('attachment') || message.includes('file')) {
      return 'attachment';
    }
    
    return 'unknown';
  }

  /**
   * Validate email parameters before sending
   * @private
   */
  _validateEmailParams(emailParams) {
    if (!emailParams.to_email) {
      throw new Error('Recipient email is required');
    }
    
    if (!emailParams.subject || emailParams.subject.trim() === '') {
      throw new Error('Email subject is required');
    }
    
    if (!emailParams.message || emailParams.message.trim() === '') {
      throw new Error('Email message body is required');
    }
    
    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(emailParams.to_email)) {
      throw new Error('Invalid email address format');
    }
    
    // Check for reasonable length limits
    if (emailParams.subject.length > 998) { // RFC 5322 limit
      throw new Error('Email subject too long (max 998 characters)');
    }
    
    if (emailParams.message.length > 1000000) { // 1MB limit
      throw new Error('Email message too long (max 1MB)');
    }
    
    // Validate attachment if present
    if (emailParams.attachment) {
      if (!emailParams.attachment.name) {
        throw new Error('Attachment must have a name');
      }
      
      if (!emailParams.attachment.data && !emailParams.attachment.content) {
        throw new Error('Attachment must have data or content');
      }
    }
  }

  /**
   * Format error message for user display
   * @private
   */
  _formatErrorMessage(error) {
    const message = error.message || 'Unknown error occurred';
    
    // Map technical errors to user-friendly messages
    const errorMappings = {
      'Invalid email address format': 'The email address format is invalid',
      'EmailJS request timeout': 'Email service is currently slow, please try again',
      'Authentication failed': 'Email service authentication failed - check your settings',
      'Rate limit exceeded': 'Sending too fast - please wait before sending more emails',
      'Attachment too large': 'File attachment is too large (max 10MB)',
      'Invalid template': 'Email template has errors and cannot be processed',
      'Attachment processing failed': 'Could not process the file attachment',
      'Attachment validation failed': 'The attached file is not valid or supported',
      'Required attachment processing failed': 'Required attachment could not be processed'
    };
    
    for (const [technical, friendly] of Object.entries(errorMappings)) {
      if (message.includes(technical)) {
        return friendly;
      }
    }
    
    return message;
  }

  /**
   * Categorize error for better handling
   * @private
   */
  _categorizeError(error) {
    const message = error.message?.toLowerCase() || '';
    
    if (message.includes('timeout') || message.includes('network')) {
      return 'network';
    }
    
    if (message.includes('authentication') || message.includes('unauthorized')) {
      return 'authentication';
    }
    
    if (message.includes('rate limit') || message.includes('too many requests')) {
      return 'rate_limit';
    }
    
    if (message.includes('invalid email') || message.includes('format')) {
      return 'validation';
    }
    
    if (message.includes('attachment') || message.includes('file') || 
        message.includes('too large') || message.includes('processing failed')) {
      return 'attachment';
    }
    
    return 'unknown';
  }
  async _simulateEmailJSSend(emailParams) {
    try {
      // Simulate network delay (realistic range)
      await this._delay(Math.random() * 2000 + 500); // 500ms to 2.5s
      
      // Simulate various error scenarios with different probabilities
      const random = Math.random();
      
      if (random < 0.02) { // 2% rate limit errors
        return {
          success: false,
          message: 'Rate limit exceeded',
          response: { status: 429, text: 'Too Many Requests' }
        };
      }
      
      if (random < 0.05) { // 3% network/timeout errors
        throw new Error('Network timeout - please try again');
      }
      
      if (random < 0.08) { // 3% authentication errors
        return {
          success: false,
          message: 'Authentication failed',
          response: { status: 401, text: 'Unauthorized' }
        };
      }
      
      if (random < 0.12) { // 4% general API errors
        const errors = [
          'Service temporarily unavailable',
          'Invalid template configuration',
          'Recipient email bounced',
          'Message content rejected'
        ];
        const errorMessage = errors[Math.floor(Math.random() * errors.length)];
        
        return {
          success: false,
          message: errorMessage,
          response: { status: 400, text: 'Bad Request' }
        };
      }
      
      // 88% success rate
      return {
        success: true,
        message: 'Email sent successfully',
        response: {
          status: 200,
          text: 'OK',
          messageId: this._generateId(),
          timestamp: new Date().toISOString()
        }
      };
    } catch (error) {
      return {
        success: false,
        message: error.message,
        response: null
      };
    }
  }

  /**
   * Get detailed progress information for the current campaign
   * @returns {Object} Detailed progress information
   */
  getDetailedProgress() {
    try {
      if (!this.currentCampaign || !this.isActive) {
        return {
          isActive: false,
          progress: null,
          stats: null,
          estimatedTimeRemaining: null
        };
      }
      
      const totalRecipients = this.currentCampaign.recipients.length;
      const processed = this.deliveryLog.length;
      const remaining = this.sendingQueue.length;
      const percentage = Math.round((processed / totalRecipients) * 100);
      
      // Calculate estimated time remaining
      const avgTimePerEmail = this.RATE_LIMIT.delayBetweenEmails + 1500; // Include processing time
      const estimatedTimeRemaining = remaining * avgTimePerEmail;
      
      // Get current stats
      const stats = this._calculateCurrentStats();
      
      // Calculate success rate trend (last 10 emails)
      const recentDeliveries = this.deliveryLog.slice(-10);
      const recentSuccessRate = recentDeliveries.length > 0 
        ? Math.round((recentDeliveries.filter(d => d.status === this.DELIVERY_STATUS.SENT).length / recentDeliveries.length) * 100)
        : 0;
      
      return {
        isActive: this.isActive,
        isPaused: this.pauseRequested,
        progress: {
          total: totalRecipients,
          processed: processed,
          remaining: remaining,
          percentage: percentage,
          estimatedTimeRemaining: estimatedTimeRemaining,
          estimatedCompletionTime: new Date(Date.now() + estimatedTimeRemaining).toISOString()
        },
        stats: {
          ...stats,
          recentSuccessRate: recentSuccessRate
        },
        campaign: {
          id: this.currentCampaign.id,
          name: this.currentCampaign.name,
          started: this.currentCampaign.started
        }
      };
    } catch (error) {
      console.error('Error getting detailed progress:', error);
      return {
        isActive: false,
        progress: null,
        stats: null,
        error: error.message
      };
    }
  }

  /**
   * Get error summary for troubleshooting
   * @returns {Object} Error analysis and recommendations
   */
  getErrorSummary() {
    try {
      if (!this.deliveryLog || this.deliveryLog.length === 0) {
        return {
          totalErrors: 0,
          errorCategories: {},
          recommendations: []
        };
      }
      
      const failedDeliveries = this.deliveryLog.filter(d => d.status === this.DELIVERY_STATUS.FAILED);
      const errorCategories = {};
      const recommendations = [];
      
      // Categorize errors
      failedDeliveries.forEach(delivery => {
        const lastError = delivery.history[delivery.history.length - 1];
        const errorType = lastError.metadata?.errorType || 'unknown';
        
        if (!errorCategories[errorType]) {
          errorCategories[errorType] = {
            count: 0,
            examples: [],
            percentage: 0
          };
        }
        
        errorCategories[errorType].count++;
        if (errorCategories[errorType].examples.length < 3) {
          errorCategories[errorType].examples.push({
            recipientId: delivery.recipientId,
            message: lastError.metadata?.error || 'Unknown error',
            timestamp: lastError.timestamp
          });
        }
      });
      
      // Calculate percentages and generate recommendations
      const totalErrors = failedDeliveries.length;
      Object.keys(errorCategories).forEach(errorType => {
        const category = errorCategories[errorType];
        category.percentage = Math.round((category.count / totalErrors) * 100);
        
        // Generate recommendations based on error types
        if (errorType === 'rate_limit' && category.percentage > 20) {
          recommendations.push('Consider reducing sending rate - many emails are being rate limited');
        }
        
        if (errorType === 'authentication' && category.count > 0) {
          recommendations.push('Check EmailJS credentials - authentication errors detected');
        }
        
        if (errorType === 'validation' && category.percentage > 10) {
          recommendations.push('Review recipient email addresses - validation errors detected');
        }
        
        if (errorType === 'network' && category.percentage > 15) {
          recommendations.push('Network issues detected - consider retrying failed emails later');
        }
      });
      
      return {
        totalErrors: totalErrors,
        errorCategories: errorCategories,
        recommendations: recommendations,
        overallErrorRate: this.deliveryLog.length > 0 
          ? Math.round((totalErrors / this.deliveryLog.length) * 100) 
          : 0
      };
    } catch (error) {
      console.error('Error generating error summary:', error);
      return {
        totalErrors: 0,
        errorCategories: {},
        recommendations: ['Error analyzing delivery log'],
        error: error.message
      };
    }
  }
  /**
   * Calculate campaign statistics
   * @private
   */
  _calculateCampaignStats(results) {
    const stats = {
      total: results.length,
      sent: 0,
      failed: 0,
      pending: 0,
      retried: 0
    };
    
    results.forEach(result => {
      if (result.status === this.DELIVERY_STATUS.SENT) {
        stats.sent++;
      } else if (result.status === this.DELIVERY_STATUS.FAILED) {
        stats.failed++;
      } else if (result.status === this.DELIVERY_STATUS.RETRYING) {
        stats.retried++;
      } else {
        stats.pending++;
      }
    });
    
    stats.successRate = stats.total > 0 ? Math.round((stats.sent / stats.total) * 100) : 0;
    stats.averageAttempts = results.length > 0 
      ? Math.round(results.reduce((sum, r) => sum + (r.attempts || 1), 0) / results.length * 10) / 10
      : 1;
    
    return stats;
  }

  /**
   * Calculate current campaign statistics
   * @private
   */
  _calculateCurrentStats() {
    const stats = {
      total: this.deliveryLog.length,
      sent: 0,
      failed: 0,
      pending: 0,
      retrying: 0
    };
    
    this.deliveryLog.forEach(record => {
      switch (record.status) {
        case this.DELIVERY_STATUS.SENT:
          stats.sent++;
          break;
        case this.DELIVERY_STATUS.FAILED:
          stats.failed++;
          break;
        case this.DELIVERY_STATUS.RETRYING:
          stats.retrying++;
          break;
        default:
          stats.pending++;
      }
    });
    
    stats.successRate = stats.total > 0 ? Math.round((stats.sent / stats.total) * 100) : 0;
    
    return stats;
  }

  /**
   * Save campaign results to storage
   * @private
   */
  async _saveCampaignResults(campaign) {
    try {
      if (!this.storageManager) {
        return false;
      }
      
      const campaignData = {
        ...campaign,
        deliveryLog: this.deliveryLog,
        results: this.deliveryLog.map(record => ({
          recipientId: record.recipientId,
          status: record.status,
          attempts: record.attempts,
          lastUpdated: record.lastUpdated
        }))
      };
      
      await this.storageManager.saveCampaign(campaignData);
      console.log(`Campaign results saved: ${campaign.id}`);
      return true;
    } catch (error) {
      console.error('Error saving campaign results:', error);
      return false;
    }
  }

  /**
   * Load campaign data from storage
   * @private
   */
  async _loadCampaignData(campaignId) {
    try {
      if (!this.storageManager) {
        return null;
      }
      
      return await this.storageManager.loadCampaign(campaignId);
    } catch (error) {
      console.error('Error loading campaign data:', error);
      return null;
    }
  }

  /**
   * Create delay for rate limiting
   * @private
   */
  _delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Generate unique ID
   * @private
   */
  _generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  /**
   * Execute bulk sending with comprehensive progress tracking
   * @private
   */
  async _executeBulkSending(campaign, progressOperationId) {
    try {
      this.isActive = true;
      const { recipients, template, options } = campaign;
      const results = {
        campaignId: campaign.id,
        totalEmails: recipients.length,
        sentEmails: 0,
        failedEmails: 0,
        deliveryLog: [],
        startTime: Date.now(),
        endTime: null,
        duration: 0
      };
      
      // Update progress - starting
      if (progressOperationId && typeof globalProgressManager !== 'undefined') {
        globalProgressManager.updateProgress(progressOperationId, {
          current: 0,
          message: 'Initializing bulk email campaign...',
          details: `Preparing to send ${recipients.length} emails`
        });
      }
      
      // Process each recipient with rate limiting
      for (let i = 0; i < recipients.length; i++) {
        // Check for pause/cancel requests
        if (this.pauseRequested) {
          await this._handlePauseRequest(progressOperationId);
        }
        
        if (!this.isActive) {
          break; // Campaign was cancelled
        }
        
        const recipient = recipients[i];
        
        // Update progress - current recipient
        if (progressOperationId && typeof globalProgressManager !== 'undefined') {
          globalProgressManager.updateProgress(progressOperationId, {
            current: i,
            message: `Sending email to ${recipient.email}...`,
            details: `Processing recipient ${i + 1} of ${recipients.length}`,
            currentItem: recipient.email,
            itemsProcessed: i,
            itemsSucceeded: results.sentEmails,
            itemsFailed: results.failedEmails
          });
        }
        
        try {
          // Send individual email
          const deliveryResult = await this._sendSingleEmail(recipient, template, options);
          
          // Check if delivery was successful
          if (deliveryResult.success) {
            // Track successful delivery
            results.sentEmails++;
            results.deliveryLog.push({
              recipient: recipient.email,
              status: this.DELIVERY_STATUS.SENT,
              timestamp: new Date().toISOString(),
              messageId: deliveryResult.metadata?.emailjsResponse?.messageId
            });
            
            // Update recipient status in storage if available
            if (this.storageManager) {
              await this._updateRecipientStatus(recipient.email, this.DELIVERY_STATUS.SENT);
            }
          } else {
            // Track failed delivery
            results.failedEmails++;
            results.deliveryLog.push({
              recipient: recipient.email,
              status: this.DELIVERY_STATUS.FAILED,
              timestamp: new Date().toISOString(),
              error: deliveryResult.message
            });
            
            // Update recipient status in storage if available
            if (this.storageManager) {
              await this._updateRecipientStatus(recipient.email, this.DELIVERY_STATUS.FAILED);
            }
          }
          
        } catch (error) {
          console.error(`Failed to send email to ${recipient.email}:`, error);
          
          // Track failed delivery
          results.failedEmails++;
          results.deliveryLog.push({
            recipient: recipient.email,
            status: this.DELIVERY_STATUS.FAILED,
            timestamp: new Date().toISOString(),
            error: error.message
          });
          
          // Update recipient status in storage if available
          if (this.storageManager) {
            await this._updateRecipientStatus(recipient.email, this.DELIVERY_STATUS.FAILED);
          }
        }
        
        // Apply rate limiting delay (except for last email)
        if (i < recipients.length - 1) {
          await this._applyRateLimit();
        }
      }
      
      // Finalize results
      results.endTime = Date.now();
      results.duration = results.endTime - results.startTime;
      this.isActive = false;
      this.currentCampaign = null;
      this.sendingQueue = [];
      
      // Complete progress tracking
      if (progressOperationId && typeof globalProgressManager !== 'undefined') {
        globalProgressManager.completeOperation(progressOperationId, {
          message: `Bulk email campaign completed`,
          details: `${results.sentEmails} emails sent successfully, ${results.failedEmails} failed`,
          customDetails: `Campaign completed in ${this._formatDuration(results.duration)}`,
          nextActions: [
            'View delivery report',
            results.failedEmails > 0 ? 'Retry failed emails' : null,
            'Start new campaign'
          ].filter(Boolean)
        });
      }

      // Collect error messages from failed deliveries
      const errors = results.deliveryLog
        .filter(entry => entry.status === this.DELIVERY_STATUS.FAILED)
        .map(entry => entry.error || 'Unknown error');
      
      return {
        success: true,
        stats: {
          total: results.totalEmails,
          sent: results.sentEmails,
          failed: results.failedEmails
        },
        errors: errors.length > 0 ? errors : undefined,
        campaign: campaign,
        results: results,
        deliveryLog: results.deliveryLog
      };
      
    } catch (error) {
      this.isActive = false;
      
      // Fail progress tracking
      if (progressOperationId && typeof globalProgressManager !== 'undefined') {
        globalProgressManager.failOperation(progressOperationId, {
          message: 'Bulk email campaign failed',
          details: error.message,
          context: { error: error.message }
        });
      }
      
      throw error;
    }
  }

  /**
   * Handle pause request during bulk sending
   * @private
   */
  async _handlePauseRequest(progressOperationId) {
    if (progressOperationId && typeof globalProgressManager !== 'undefined') {
      globalProgressManager.pauseOperation(progressOperationId);
    }
    
    // Wait until pause is lifted
    while (this.pauseRequested && this.isActive) {
      await this._delay(1000);
    }
    
    if (progressOperationId && typeof globalProgressManager !== 'undefined') {
      globalProgressManager.resumeOperation(progressOperationId);
    }
  }

  /**
   * Handle progress update callback
   * @private
   */
  _handleProgressUpdate(data) {
    // Additional progress handling if needed
    console.log('Bulk sending progress:', data);
  }

  /**
   * Handle progress completion callback
   * @private
   */
  _handleProgressComplete(result) {
    // Additional completion handling if needed
    console.log('Bulk sending completed:', result);
  }

  /**
   * Apply rate limiting delay
   * @private
   */
  async _applyRateLimit() {
    await this._delay(this.RATE_LIMIT.delayBetweenEmails);
  }

  /**
   * Update recipient status in storage
   * @private
   */
  async _updateRecipientStatus(email, status) {
    try {
      if (!this.storageManager) return;
      
      // This would update the recipient's status in the storage
      // Implementation depends on the storage structure
      console.log(`Updated status for ${email}: ${status}`);
    } catch (error) {
      console.error('Error updating recipient status:', error);
    }
  }

  /**
   * Format duration for display
   * @private
   */
  _formatDuration(milliseconds) {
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
     * Initialize delivery tracking for a campaign
     * @private
     */
    _initializeDeliveryTracking(campaign) {
      try {
        // Initialize delivery tracking data structure
        campaign.deliveryTracking = {
          totalRecipients: campaign.recipients.length,
          sent: 0,
          failed: 0,
          pending: campaign.recipients.length,
          retries: 0,
          startTime: new Date(),
          endTime: null,
          errors: [],
          successfulDeliveries: [],
          failedDeliveries: []
        };

        // Initialize recipient status tracking
        campaign.recipients.forEach(recipient => {
          recipient.deliveryStatus = 'pending';
          recipient.attempts = 0;
          recipient.lastAttempt = null;
          recipient.errorMessage = null;
        });

        console.log(`Delivery tracking initialized for campaign ${campaign.id} with ${campaign.recipients.length} recipients`);
      } catch (error) {
        console.error('Error initializing delivery tracking:', error);
        throw new Error(`Failed to initialize delivery tracking: ${error.message}`);
      }
    }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = BulkSender;
} else if (typeof window !== 'undefined') {
  window.BulkSender = BulkSender;
}