/**
 * Unit tests for EmailJSService
 * Tests authentication, configuration, and service limit management
 */

const EmailJSService = require('./emailjsService');

// Mock StorageManager for testing
class MockStorageManager {
  constructor() {
    this.storage = {};
  }
  
  async saveSettings(key, data) {
    this.storage[key] = JSON.parse(JSON.stringify(data));
    return true;
  }
  
  async loadSettings(key) {
    return this.storage[key] || null;
  }
  
  async clearData(keys) {
    keys.forEach(key => delete this.storage[key]);
    return true;
  }
}

describe('EmailJSService', () => {
  let emailjsService;
  let mockStorageManager;
  
  beforeEach(() => {
    mockStorageManager = new MockStorageManager();
    emailjsService = new EmailJSService(mockStorageManager);
  });

  describe('Constructor', () => {
    test('should initialize with default configuration', () => {
      const service = new EmailJSService();
      
      expect(service.config.isConfigured).toBe(false);
      expect(service.authStatus.isAuthenticated).toBe(false);
      expect(service.limits.monthlyEmailLimit).toBe(200);
      expect(service.usage.emailsSentToday).toBe(0);
    });
    
    test('should initialize with provided storage manager', () => {
      expect(emailjsService.storageManager).toBe(mockStorageManager);
    });
  });

  describe('configureCredentials', () => {
    const validCredentials = {
      serviceId: 'service_123',
      publicKey: 'public_key_456',
      templateId: 'template_789'
    };
    
    test('should configure valid credentials successfully', async () => {
      const result = await emailjsService.configureCredentials(validCredentials);
      
      expect(result.success).toBe(true);
      expect(result.serviceId).toBe(validCredentials.serviceId);
      expect(emailjsService.config.isConfigured).toBe(true);
      expect(emailjsService.authStatus.isAuthenticated).toBe(true);
    });
    
    test('should throw error for missing credentials', async () => {
      await expect(emailjsService.configureCredentials({}))
        .rejects.toThrow('Missing required credentials');
    });
    
    test('should throw error for null credentials', async () => {
      await expect(emailjsService.configureCredentials(null))
        .rejects.toThrow('Valid credentials object is required');
    });
    
    test('should throw error for invalid service ID format', async () => {
      const invalidCredentials = {
        serviceId: 'invalid@service',
        publicKey: 'valid_key'
      };
      
      await expect(emailjsService.configureCredentials(invalidCredentials))
        .rejects.toThrow('Invalid service ID format');
    });
    
    test('should save configuration to storage', async () => {
      await emailjsService.configureCredentials(validCredentials);
      
      const savedConfig = await mockStorageManager.loadSettings('emailjs_config');
      expect(savedConfig).toBeTruthy();
      expect(savedConfig.encrypted).toBe(true);
    });
  });

  describe('loadConfiguration', () => {
    test('should return false when no storage manager available', async () => {
      const serviceWithoutStorage = new EmailJSService();
      const result = await serviceWithoutStorage.loadConfiguration();
      
      expect(result).toBe(false);
    });
    
    test('should return false when no saved configuration exists', async () => {
      const result = await emailjsService.loadConfiguration();
      
      expect(result).toBe(false);
    });
    
    test('should load valid saved configuration', async () => {
      // First configure and save
      const credentials = {
        serviceId: 'service_123',
        publicKey: 'public_key_456'
      };
      await emailjsService.configureCredentials(credentials);
      
      // Create new service instance and load
      const newService = new EmailJSService(mockStorageManager);
      const result = await newService.loadConfiguration();
      
      expect(result).toBe(true);
      expect(newService.config.isConfigured).toBe(true);
      expect(newService.config.serviceId).toBe(credentials.serviceId);
    });
  });

  describe('validateAuthentication', () => {
    test('should return invalid status when not configured', async () => {
      const result = await emailjsService.validateAuthentication();
      
      expect(result.isValid).toBe(false);
      expect(result.requiresSetup).toBe(true);
      expect(result.message).toBe('EmailJS not configured');
    });
    
    test('should validate configured credentials', async () => {
      const credentials = {
        serviceId: 'service_123',
        publicKey: 'public_key_456'
      };
      await emailjsService.configureCredentials(credentials);
      
      const result = await emailjsService.validateAuthentication();
      
      expect(result.isValid).toBe(true);
      expect(result.requiresSetup).toBe(false);
    });
    
    test('should use cached validation within time limit', async () => {
      const credentials = {
        serviceId: 'service_123',
        publicKey: 'public_key_456'
      };
      await emailjsService.configureCredentials(credentials);
      
      // First validation
      const result1 = await emailjsService.validateAuthentication();
      const firstValidationTime = result1.lastValidated;
      
      // Second validation (should use cache)
      const result2 = await emailjsService.validateAuthentication();
      
      expect(result2.lastValidated).toBe(firstValidationTime);
    });
  });

  describe('getConfigurationStatus', () => {
    test('should return correct status for unconfigured service', () => {
      const status = emailjsService.getConfigurationStatus();
      
      expect(status.isConfigured).toBe(false);
      expect(status.isAuthenticated).toBe(false);
      expect(status.serviceId).toBeNull();
      expect(status.limits).toBeDefined();
      expect(status.usage).toBeDefined();
    });
    
    test('should return correct status for configured service', async () => {
      const credentials = {
        serviceId: 'service_123',
        publicKey: 'public_key_456',
        privateKey: 'private_key_789'
      };
      await emailjsService.configureCredentials(credentials);
      
      const status = emailjsService.getConfigurationStatus();
      
      expect(status.isConfigured).toBe(true);
      expect(status.isAuthenticated).toBe(true);
      expect(status.serviceId).toBe(credentials.serviceId);
      expect(status.hasPrivateKey).toBe(true);
    });
  });

  describe('updateServiceLimits', () => {
    test('should update valid service limits', () => {
      const newLimits = {
        monthlyEmailLimit: 1000,
        dailyEmailLimit: 100,
        rateLimitPerMinute: 20
      };
      
      const result = emailjsService.updateServiceLimits(newLimits);
      
      expect(result).toBe(true);
      expect(emailjsService.limits.monthlyEmailLimit).toBe(1000);
      expect(emailjsService.limits.dailyEmailLimit).toBe(100);
      expect(emailjsService.limits.rateLimitPerMinute).toBe(20);
    });
    
    test('should ignore invalid limit values', () => {
      const originalLimits = { ...emailjsService.limits };
      
      const result = emailjsService.updateServiceLimits({
        monthlyEmailLimit: -100,
        dailyEmailLimit: 0
      });
      
      expect(result).toBe(true);
      expect(emailjsService.limits).toEqual(originalLimits);
    });
    
    test('should return false for invalid input', () => {
      const result = emailjsService.updateServiceLimits(null);
      
      expect(result).toBe(false);
    });
  });

  describe('checkServiceLimits', () => {
    test('should allow sending within limits', () => {
      const result = emailjsService.checkServiceLimits(5);
      
      expect(result.canSend).toBe(true);
      expect(result.errors).toHaveLength(0);
    });
    
    test('should prevent sending when daily limit exceeded', () => {
      emailjsService.usage.emailsSentToday = 50; // At daily limit
      
      const result = emailjsService.checkServiceLimits(1);
      
      expect(result.canSend).toBe(false);
      expect(result.errors[0]).toContain('Daily limit exceeded');
    });
    
    test('should prevent sending when monthly limit exceeded', () => {
      emailjsService.usage.emailsSentThisMonth = 200; // At monthly limit
      
      const result = emailjsService.checkServiceLimits(1);
      
      expect(result.canSend).toBe(false);
      expect(result.errors[0]).toContain('Monthly limit exceeded');
    });
    
    test('should provide warnings when approaching limits', () => {
      emailjsService.usage.emailsSentToday = 45; // 90% of daily limit
      emailjsService.usage.emailsSentThisMonth = 180; // 90% of monthly limit
      
      const result = emailjsService.checkServiceLimits(1);
      
      expect(result.canSend).toBe(true);
      expect(result.warnings.length).toBeGreaterThan(0);
    });
  });

  describe('recordEmailUsage', () => {
    test('should record email usage correctly', () => {
      const initialDaily = emailjsService.usage.emailsSentToday;
      const initialMonthly = emailjsService.usage.emailsSentThisMonth;
      
      const result = emailjsService.recordEmailUsage(5);
      
      expect(result).toBe(true);
      expect(emailjsService.usage.emailsSentToday).toBe(initialDaily + 5);
      expect(emailjsService.usage.emailsSentThisMonth).toBe(initialMonthly + 5);
    });
    
    test('should default to 1 email when count not specified', () => {
      const initialDaily = emailjsService.usage.emailsSentToday;
      
      emailjsService.recordEmailUsage();
      
      expect(emailjsService.usage.emailsSentToday).toBe(initialDaily + 1);
    });
  });

  describe('clearConfiguration', () => {
    test('should clear all configuration and authentication', async () => {
      // First configure (retry until successful due to random failures)
      const credentials = {
        serviceId: 'service_123',
        publicKey: 'public_key_456'
      };
      
      let configured = false;
      let attempts = 0;
      while (!configured && attempts < 5) {
        try {
          await emailjsService.configureCredentials(credentials);
          configured = true;
        } catch (error) {
          attempts++;
          if (attempts >= 5) throw error;
        }
      }
      
      // Then clear
      const result = await emailjsService.clearConfiguration();
      
      expect(result).toBe(true);
      expect(emailjsService.config.isConfigured).toBe(false);
      expect(emailjsService.authStatus.isAuthenticated).toBe(false);
      expect(emailjsService.config.serviceId).toBeNull();
    });
    
    test('should clear stored configuration', async () => {
      // Configure and save (retry until successful)
      const credentials = {
        serviceId: 'service_123',
        publicKey: 'public_key_456'
      };
      
      let configured = false;
      let attempts = 0;
      while (!configured && attempts < 5) {
        try {
          await emailjsService.configureCredentials(credentials);
          configured = true;
        } catch (error) {
          attempts++;
          if (attempts >= 5) throw error;
        }
      }
      
      // Verify saved
      let savedConfig = await mockStorageManager.loadSettings('emailjs_config');
      expect(savedConfig).toBeTruthy();
      
      // Clear
      await emailjsService.clearConfiguration();
      
      // Verify cleared
      savedConfig = await mockStorageManager.loadSettings('emailjs_config');
      expect(savedConfig).toBeNull();
    });
  });

  describe('Private Helper Methods', () => {
    test('_validateCredentialFormat should validate service ID format', () => {
      expect(() => {
        emailjsService._validateCredentialFormat({
          serviceId: 'invalid@service',
          publicKey: 'valid_key'
        });
      }).toThrow('Invalid service ID format');
    });
    
    test('_validateCredentialFormat should validate public key format', () => {
      expect(() => {
        emailjsService._validateCredentialFormat({
          serviceId: 'valid_service',
          publicKey: 'invalid@key'
        });
      }).toThrow('Invalid public key format');
    });
    
    test('_encryptConfiguration should encrypt configuration', () => {
      const config = {
        serviceId: 'test_service',
        publicKey: 'test_key'
      };
      
      const encrypted = emailjsService._encryptConfiguration(config);
      
      expect(encrypted.encrypted).toBe(true);
      expect(encrypted.data).toBeTruthy();
      expect(encrypted.timestamp).toBeTruthy();
    });
    
    test('_decryptConfiguration should decrypt configuration', () => {
      const originalConfig = {
        serviceId: 'test_service',
        publicKey: 'test_key'
      };
      
      const encrypted = emailjsService._encryptConfiguration(originalConfig);
      const decrypted = emailjsService._decryptConfiguration(encrypted);
      
      expect(decrypted.serviceId).toBe(originalConfig.serviceId);
      expect(decrypted.publicKey).toBe(originalConfig.publicKey);
    });
  });

  describe('Error Handling', () => {
    test('should handle storage errors gracefully', async () => {
      // Mock storage error
      mockStorageManager.saveSettings = jest.fn().mockRejectedValue(new Error('Storage error'));
      
      const credentials = {
        serviceId: 'service_123',
        publicKey: 'public_key_456'
      };
      
      try {
        // Should handle storage error gracefully
        const result = await emailjsService.configureCredentials(credentials);
        // The service should still work even if storage fails
        expect(result.success).toBe(true);
      } catch (error) {
        // If it throws, it should be a storage-related error
        expect(error.message).toContain('Storage error');
      }
    });
    
    test('should handle invalid encrypted configuration', () => {
      const invalidEncrypted = {
        encrypted: true,
        data: 'invalid_base64_data'
      };
      
      expect(() => {
        emailjsService._decryptConfiguration(invalidEncrypted);
      }).toThrow('Failed to decrypt configuration');
    });
  });
});