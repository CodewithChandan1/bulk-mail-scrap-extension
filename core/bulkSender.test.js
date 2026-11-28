/**
 * Unit tests for BulkSender class
 * Tests bulk email sending functionality with EmailJS integration
 */

// Mock dependencies
const mockTemplateManager = {
  personalizeTemplate: jest.fn()
};

const mockAttachmentManager = {
  formatForEmailJS: jest.fn()
};

const mockStorageManager = {
  saveCampaign: jest.fn(),
  loadCampaign: jest.fn()
};

// Import the class to test
const BulkSender = require('./bulkSender');

describe('BulkSender', () => {
  let bulkSender;
  
  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks();
    
    // Create fresh instance
    bulkSender = new BulkSender(mockTemplateManager, mockAttachmentManager, mockStorageManager);
    
    // Setup default mock responses
    mockTemplateManager.personalizeTemplate.mockReturnValue({
      subject: 'Personalized Subject',
      body: 'Personalized Body',
      personalizedAt: new Date().toISOString()
    });
    
    mockAttachmentManager.formatForEmailJS.mockReturnValue({
      name: 'resume.pdf',
      data: 'base64data',
      type: 'application/pdf'
    });
    
    mockStorageManager.saveCampaign.mockResolvedValue(true);
    mockStorageManager.loadCampaign.mockResolvedValue(null);
  });

  describe('Constructor', () => {
    test('should initialize with default configuration', () => {
      const sender = new BulkSender();
      
      expect(sender.templateManager).toBeNull();
      expect(sender.attachmentManager).toBeNull();
      expect(sender.storageManager).toBeNull();
      expect(sender.emailjsConfig.serviceId).toBeNull();
      expect(sender.RATE_LIMIT.emailsPerMinute).toBe(10);
      expect(sender.isActive).toBe(false);
    });

    test('should initialize with provided dependencies', () => {
      expect(bulkSender.templateManager).toBe(mockTemplateManager);
      expect(bulkSender.attachmentManager).toBe(mockAttachmentManager);
      expect(bulkSender.storageManager).toBe(mockStorageManager);
    });
  });

  describe('initializeEmailJS', () => {
    test('should initialize EmailJS with valid configuration', async () => {
      const config = {
        serviceId: 'test_service',
        templateId: 'test_template',
        publicKey: 'test_public_key',
        privateKey: 'test_private_key'
      };
      
      const result = await bulkSender.initializeEmailJS(config);
      
      expect(result).toBe(true);
      expect(bulkSender.emailjsConfig.serviceId).toBe('test_service');
      expect(bulkSender.emailjsConfig.templateId).toBe('test_template');
      expect(bulkSender.emailjsConfig.publicKey).toBe('test_public_key');
    });

    test('should throw error for incomplete configuration', async () => {
      const incompleteConfig = {
        serviceId: 'test_service'
        // Missing publicKey
      };
      
      await expect(bulkSender.initializeEmailJS(incompleteConfig))
        .rejects.toThrow('EmailJS configuration is incomplete');
    });

    test('should throw error for null configuration', async () => {
      await expect(bulkSender.initializeEmailJS(null))
        .rejects.toThrow('EmailJS configuration is incomplete');
    });
  });
  describe('sendBulkEmails', () => {
    beforeEach(async () => {
      // Initialize EmailJS for tests
      await bulkSender.initializeEmailJS({
        serviceId: 'test_service',
        publicKey: 'test_key'
      });
      
      // Set faster rate limiting for tests
      bulkSender.updateRateLimit({
        emailsPerMinute: 120, // Very fast for testing
        maxRetryAttempts: 1,
        retryDelay: 100
      });
    });

    test('should send emails to all recipients', async () => {
      const recipients = [
        { id: '1', email: 'test1@example.com', name: 'Test User 1' },
        { id: '2', email: 'test2@example.com', name: 'Test User 2' }
      ];
      
      const template = {
        subject: 'Test Subject',
        body: 'Test Body'
      };
      
      // Mock successful email sending with fast response
      jest.spyOn(bulkSender, '_simulateEmailJSSend').mockResolvedValue({
        success: true,
        message: 'Email sent successfully',
        response: { status: 200, messageId: 'test123' }
      });
      
      // Mock delay to be instant for testing
      jest.spyOn(bulkSender, '_delay').mockResolvedValue();
      
      const result = await bulkSender.sendBulkEmails(recipients, template);
      
      expect(result.success).toBe(true);
      expect(result.stats.total).toBe(2);
      expect(result.stats.sent).toBe(2);
      expect(result.stats.failed).toBe(0);
      expect(mockTemplateManager.personalizeTemplate).toHaveBeenCalledTimes(2);
    }, 10000);

    test('should handle failed email sends gracefully', async () => {
      const recipients = [
        { id: '1', email: 'test1@example.com', name: 'Test User 1' },
        { id: '2', email: 'test2@example.com', name: 'Test User 2' }
      ];
      
      const template = {
        subject: 'Test Subject',
        body: 'Test Body'
      };
      
      // Mock one success, one failure
      const mockSendSingleEmail = jest.spyOn(bulkSender, '_sendSingleEmail')
        .mockResolvedValueOnce({
          success: true,
          message: 'Email sent successfully',
          metadata: { emailjsResponse: { messageId: 'test123' } }
        })
        .mockResolvedValueOnce({
          success: false,
          message: 'Email send failed',
          metadata: { error: 'Network error' }
        });
      
      // Mock delay to be instant for testing
      jest.spyOn(bulkSender, '_delay').mockResolvedValue();
      
      const result = await bulkSender.sendBulkEmails(recipients, template);
      
      // Debug: Check how many times the mock was called
      console.log('Mock call count:', mockSendSingleEmail.mock.calls.length);
      
      expect(result.success).toBe(true);
      expect(result.stats.total).toBe(2);
      expect(result.stats.sent).toBe(1);
      expect(result.stats.failed).toBe(1);
    }, 10000);

    test('should throw error for empty recipients list', async () => {
      const template = { subject: 'Test', body: 'Test' };
      
      await expect(bulkSender.sendBulkEmails([], template))
        .rejects.toThrow('Recipients list is required and must not be empty');
    });

    test('should throw error for invalid template', async () => {
      const recipients = [{ email: 'test@example.com' }];
      const invalidTemplate = { subject: 'Test' }; // Missing body
      
      await expect(bulkSender.sendBulkEmails(recipients, invalidTemplate))
        .rejects.toThrow('Valid email template is required');
    });

    test('should throw error when EmailJS not configured', async () => {
      const unconfiguredSender = new BulkSender();
      const recipients = [{ email: 'test@example.com' }];
      const template = { subject: 'Test', body: 'Test' };
      
      await expect(unconfiguredSender.sendBulkEmails(recipients, template))
        .rejects.toThrow('EmailJS not configured');
    });
  });

  describe('personalizeEmail', () => {
    test('should personalize email using template manager', () => {
      const template = { subject: 'Hello {{name}}', body: 'Dear {{name}}' };
      const recipient = { email: 'test@example.com', name: 'John Doe' };
      
      const result = bulkSender.personalizeEmail(template, recipient);
      
      expect(mockTemplateManager.personalizeTemplate).toHaveBeenCalledWith(template, recipient);
      expect(result.recipientId).toBe('test@example.com');
      expect(result.personalizedBy).toBe('BulkSender');
      expect(result.personalizedAt).toBeDefined();
    });

    test('should throw error when template manager not available', () => {
      const senderWithoutTM = new BulkSender();
      const template = { subject: 'Test', body: 'Test' };
      const recipient = { email: 'test@example.com' };
      
      expect(() => senderWithoutTM.personalizeEmail(template, recipient))
        .toThrow('TemplateManager not available for personalization');
    });

    test('should throw error for missing template', () => {
      const recipient = { email: 'test@example.com' };
      
      expect(() => bulkSender.personalizeEmail(null, recipient))
        .toThrow('Template and recipient data are required');
    });

    test('should throw error for missing recipient data', () => {
      const template = { subject: 'Test', body: 'Test' };
      
      expect(() => bulkSender.personalizeEmail(template, null))
        .toThrow('Template and recipient data are required');
    });
  });
  describe('trackDeliveryStatus', () => {
    test('should create new delivery record for new recipient', () => {
      const recipientId = 'test@example.com';
      const status = 'sent';
      
      const record = bulkSender.trackDeliveryStatus(recipientId, status);
      
      expect(record.recipientId).toBe(recipientId);
      expect(record.status).toBe(status);
      expect(record.attempts).toBe(0);
      expect(record.history).toHaveLength(1);
      expect(record.history[0].status).toBe(status);
      expect(bulkSender.deliveryLog).toHaveLength(1);
    });

    test('should update existing delivery record', () => {
      const recipientId = 'test@example.com';
      
      // Create initial record
      bulkSender.trackDeliveryStatus(recipientId, 'pending');
      expect(bulkSender.deliveryLog).toHaveLength(1);
      
      // Update record
      const updatedRecord = bulkSender.trackDeliveryStatus(recipientId, 'sent');
      
      expect(bulkSender.deliveryLog).toHaveLength(1); // Still only one record
      expect(updatedRecord.status).toBe('sent');
      expect(updatedRecord.history).toHaveLength(2);
    });

    test('should increment attempts for sending statuses', () => {
      const recipientId = 'test@example.com';
      
      const record1 = bulkSender.trackDeliveryStatus(recipientId, 'sending');
      expect(record1.attempts).toBe(1);
      
      const record2 = bulkSender.trackDeliveryStatus(recipientId, 'retrying');
      expect(record2.attempts).toBe(2);
      
      const record3 = bulkSender.trackDeliveryStatus(recipientId, 'sent');
      expect(record3.attempts).toBe(2); // No increment for 'sent'
    });

    test('should throw error for invalid status', () => {
      expect(() => bulkSender.trackDeliveryStatus('test@example.com', 'invalid_status'))
        .toThrow('Invalid delivery status: invalid_status');
    });

    test('should throw error for missing recipient ID', () => {
      expect(() => bulkSender.trackDeliveryStatus(null, 'sent'))
        .toThrow('Recipient ID and status are required');
    });

    test('should throw error for missing status', () => {
      expect(() => bulkSender.trackDeliveryStatus('test@example.com', null))
        .toThrow('Recipient ID and status are required');
    });
  });

  describe('getCampaignStatus', () => {
    test('should return inactive status when no campaign running', () => {
      const status = bulkSender.getCampaignStatus();
      
      expect(status.isActive).toBe(false);
      expect(status.campaign).toBeNull();
      expect(status.progress).toBeNull();
      expect(status.stats).toBeNull();
    });

    test('should return campaign status when active', async () => {
      // Setup active campaign
      await bulkSender.initializeEmailJS({ serviceId: 'test', publicKey: 'key' });
      
      const recipients = [
        { email: 'test1@example.com' },
        { email: 'test2@example.com' }
      ];
      const template = { subject: 'Test', body: 'Test' };
      
      // Start campaign (mock the sending process)
      bulkSender.currentCampaign = bulkSender._createCampaign(recipients, template, {});
      bulkSender.isActive = true;
      bulkSender.deliveryLog = [
        { recipientId: 'test1@example.com', status: 'sent' }
      ];
      bulkSender.sendingQueue = [recipients[1]]; // One remaining
      
      const status = bulkSender.getCampaignStatus();
      
      expect(status.isActive).toBe(true);
      expect(status.campaign).toBeDefined();
      expect(status.progress.total).toBe(2);
      expect(status.progress.processed).toBe(1);
      expect(status.progress.remaining).toBe(1);
      expect(status.progress.percentage).toBe(50);
    });
  });

  describe('Campaign Control', () => {
    beforeEach(() => {
      bulkSender.isActive = true;
      bulkSender.currentCampaign = { id: 'test-campaign' };
    });

    test('pauseCampaign should set pause flag', () => {
      const result = bulkSender.pauseCampaign();
      
      expect(result).toBe(true);
      expect(bulkSender.pauseRequested).toBe(true);
    });

    test('pauseCampaign should return false when not active', () => {
      bulkSender.isActive = false;
      
      const result = bulkSender.pauseCampaign();
      
      expect(result).toBe(false);
    });

    test('resumeCampaign should clear pause flag', () => {
      bulkSender.pauseRequested = true;
      
      const result = bulkSender.resumeCampaign();
      
      expect(result).toBe(true);
      expect(bulkSender.pauseRequested).toBe(false);
    });

    test('resumeCampaign should return false when not paused', () => {
      bulkSender.pauseRequested = false;
      
      const result = bulkSender.resumeCampaign();
      
      expect(result).toBe(false);
    });

    test('cancelCampaign should stop campaign', () => {
      const result = bulkSender.cancelCampaign();
      
      expect(result).toBe(true);
      expect(bulkSender.isActive).toBe(false);
      expect(bulkSender.pauseRequested).toBe(false);
      expect(bulkSender.currentCampaign.status).toBe('cancelled');
    });
  });
  describe('updateRateLimit', () => {
    test('should update rate limit configuration', () => {
      const newConfig = {
        emailsPerMinute: 20,
        maxRetryAttempts: 5,
        retryDelay: 10000
      };
      
      const result = bulkSender.updateRateLimit(newConfig);
      
      expect(result).toBe(true);
      expect(bulkSender.RATE_LIMIT.emailsPerMinute).toBe(20);
      expect(bulkSender.RATE_LIMIT.delayBetweenEmails).toBe(3000); // 60000/20
      expect(bulkSender.RATE_LIMIT.maxRetryAttempts).toBe(5);
      expect(bulkSender.RATE_LIMIT.retryDelay).toBe(10000);
    });

    test('should ignore invalid rate limit values', () => {
      const originalConfig = { ...bulkSender.RATE_LIMIT };
      const invalidConfig = {
        emailsPerMinute: -5, // Invalid
        maxRetryAttempts: 0,  // Invalid
        retryDelay: -1000     // Invalid
      };
      
      const result = bulkSender.updateRateLimit(invalidConfig);
      
      expect(result).toBe(true);
      expect(bulkSender.RATE_LIMIT).toEqual(originalConfig); // Unchanged
    });

    test('should return false for null configuration', () => {
      const result = bulkSender.updateRateLimit(null);
      
      expect(result).toBe(false);
    });
  });

  describe('retryFailedEmails', () => {
    test('should retry failed emails from previous campaign', async () => {
      const campaignId = 'test-campaign-123';
      const mockCampaignData = {
        id: campaignId,
        template: { subject: 'Test', body: 'Test' },
        options: { campaignName: 'Test Campaign' },
        results: [
          { recipient: { email: 'success@example.com' }, status: 'sent' },
          { recipient: { email: 'failed1@example.com' }, status: 'failed' },
          { recipient: { email: 'failed2@example.com' }, status: 'failed' }
        ]
      };
      
      mockStorageManager.loadCampaign.mockResolvedValue(mockCampaignData);
      
      // Mock successful retry
      jest.spyOn(bulkSender, 'sendBulkEmails').mockResolvedValue({
        success: true,
        stats: { sent: 2, failed: 0 }
      });
      
      const result = await bulkSender.retryFailedEmails(campaignId);
      
      expect(result.success).toBe(true);
      expect(mockStorageManager.loadCampaign).toHaveBeenCalledWith(campaignId);
      expect(bulkSender.sendBulkEmails).toHaveBeenCalledWith(
        [
          { email: 'failed1@example.com' },
          { email: 'failed2@example.com' }
        ],
        mockCampaignData.template,
        expect.objectContaining({
          isRetry: true,
          originalCampaignId: campaignId
        })
      );
    });

    test('should handle campaign with no failed emails', async () => {
      const campaignId = 'test-campaign-123';
      const mockCampaignData = {
        id: campaignId,
        results: [
          { recipient: { email: 'success@example.com' }, status: 'sent' }
        ]
      };
      
      mockStorageManager.loadCampaign.mockResolvedValue(mockCampaignData);
      
      const result = await bulkSender.retryFailedEmails(campaignId);
      
      expect(result.success).toBe(true);
      expect(result.message).toBe('No failed emails to retry');
      expect(result.stats.retried).toBe(0);
    });

    test('should throw error for non-existent campaign', async () => {
      const campaignId = 'non-existent-campaign';
      mockStorageManager.loadCampaign.mockResolvedValue(null);
      
      await expect(bulkSender.retryFailedEmails(campaignId))
        .rejects.toThrow('Campaign not found: non-existent-campaign');
    });

    test('should throw error when storage manager not available', async () => {
      const senderWithoutStorage = new BulkSender();
      
      await expect(senderWithoutStorage.retryFailedEmails('test-campaign'))
        .rejects.toThrow('StorageManager not available for retry operation');
    });
  });

  describe('Private Helper Methods', () => {
    test('_createCampaign should create campaign object with correct structure', () => {
      const recipients = [{ email: 'test@example.com' }];
      const template = { subject: 'Test', body: 'Test' };
      const options = { campaignName: 'Test Campaign' };
      
      const campaign = bulkSender._createCampaign(recipients, template, options);
      
      expect(campaign.id).toBeDefined();
      expect(campaign.name).toBe('Test Campaign');
      expect(campaign.template).toBe(template);
      expect(campaign.recipients).toBe(recipients);
      expect(campaign.status).toBe('sending');
      expect(campaign.stats.total).toBe(1);
      expect(campaign.stats.pending).toBe(1);
    });

    test('_calculateCampaignStats should calculate correct statistics', () => {
      const results = [
        { status: 'sent' },
        { status: 'sent' },
        { status: 'failed' },
        { status: 'pending' }
      ];
      
      const stats = bulkSender._calculateCampaignStats(results);
      
      expect(stats.total).toBe(4);
      expect(stats.sent).toBe(2);
      expect(stats.failed).toBe(1);
      expect(stats.pending).toBe(1);
      expect(stats.successRate).toBe(50); // 2/4 * 100
    });

    test('_generateId should generate unique identifiers', () => {
      const id1 = bulkSender._generateId();
      const id2 = bulkSender._generateId();
      
      expect(id1).toBeDefined();
      expect(id2).toBeDefined();
      expect(id1).not.toBe(id2);
      expect(typeof id1).toBe('string');
      expect(typeof id2).toBe('string');
    });

    test('_delay should create promise that resolves after specified time', async () => {
      const startTime = Date.now();
      await bulkSender._delay(100);
      const endTime = Date.now();
      
      expect(endTime - startTime).toBeGreaterThanOrEqual(90); // Allow some variance
    });
  });

  describe('Error Handling', () => {
    test('should handle template manager errors gracefully', () => {
      mockTemplateManager.personalizeTemplate.mockImplementation(() => {
        throw new Error('Template personalization failed');
      });
      
      const template = { subject: 'Test', body: 'Test' };
      const recipient = { email: 'test@example.com' };
      
      expect(() => bulkSender.personalizeEmail(template, recipient))
        .toThrow('Failed to personalize email: Template personalization failed');
    });

    test('should handle storage errors gracefully', async () => {
      mockStorageManager.saveCampaign.mockRejectedValue(new Error('Storage error'));
      
      const result = await bulkSender._saveCampaignResults({ id: 'test' });
      
      expect(result).toBe(false);
    });
  });
});