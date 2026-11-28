/**
 * BulkSender Usage Examples
 * Demonstrates how to use the BulkSender class for bulk email campaigns
 */

// Import required dependencies
const BulkSender = require('./bulkSender');
const TemplateManager = require('./templateManager');
const AttachmentManager = require('./attachmentManager');
const StorageManager = require('./storageManager');

/**
 * Example 1: Basic Bulk Email Sending
 */
async function basicBulkEmailExample() {
  console.log('=== Basic Bulk Email Example ===');
  
  try {
    // Initialize dependencies
    const storageManager = new StorageManager();
    const templateManager = new TemplateManager(storageManager);
    const attachmentManager = new AttachmentManager(storageManager);
    
    // Create BulkSender instance
    const bulkSender = new BulkSender(templateManager, attachmentManager, storageManager);
    
    // Configure EmailJS
    await bulkSender.initializeEmailJS({
      serviceId: 'your_service_id',
      templateId: 'your_template_id',
      publicKey: 'your_public_key',
      privateKey: 'your_private_key'
    });
    
    // Define recipients
    const recipients = [
      {
        id: '1',
        email: 'john.doe@example.com',
        name: 'John Doe',
        company: 'Tech Corp',
        position: 'Software Engineer'
      },
      {
        id: '2',
        email: 'jane.smith@example.com',
        name: 'Jane Smith',
        company: 'Design Studio',
        position: 'UI Designer'
      }
    ];
    
    // Create email template
    const template = templateManager.createTemplate(
      'Job Application',
      'Application for {{position}} position at {{company}}',
      `Dear {{name}},

I am writing to express my interest in the {{position}} position at {{company}}.

Best regards,
Your Name`
    );
    
    // Send bulk emails
    const result = await bulkSender.sendBulkEmails(recipients, template, {
      campaignName: 'Job Applications - Tech Companies',
      fromName: 'Your Name',
      replyTo: 'your.email@example.com'
    });
    
    console.log('Campaign Results:', result.stats);
    console.log(`Successfully sent ${result.stats.sent} emails`);
    console.log(`Failed to send ${result.stats.failed} emails`);
    
  } catch (error) {
    console.error('Error in basic bulk email example:', error.message);
  }
}

/**
 * Example 2: Bulk Email with Resume Attachment
 */
async function bulkEmailWithAttachmentExample() {
  console.log('=== Bulk Email with Attachment Example ===');
  
  try {
    const storageManager = new StorageManager();
    const templateManager = new TemplateManager(storageManager);
    const attachmentManager = new AttachmentManager(storageManager);
    const bulkSender = new BulkSender(templateManager, attachmentManager, storageManager);
    
    // Configure EmailJS
    await bulkSender.initializeEmailJS({
      serviceId: 'your_service_id',
      publicKey: 'your_public_key'
    });
    
    // Simulate file upload (in real usage, this would be a File object)
    const mockResumeFile = new File(['resume content'], 'resume.pdf', {
      type: 'application/pdf'
    });
    
    // Process attachment
    const attachmentResult = await attachmentManager.processFile(mockResumeFile);
    if (!attachmentResult.success) {
      throw new Error('Failed to process resume attachment');
    }
    
    const recipients = [
      {
        email: 'hr@company1.com',
        name: 'HR Manager',
        company: 'Company 1',
        position: 'Frontend Developer'
      },
      {
        email: 'recruiter@company2.com',
        name: 'Recruiter',
        company: 'Company 2',
        position: 'Backend Developer'
      }
    ];
    
    const template = templateManager.createTemplate(
      'Job Application with Resume',
      'Application for {{position}} - Resume Attached',
      `Dear {{name}},

Please find my resume attached for the {{position}} position at {{company}}.

I look forward to hearing from you.

Best regards,
Your Name`
    );
    
    // Send emails with attachment
    const result = await bulkSender.sendBulkEmails(recipients, template, {
      campaignName: 'Job Applications with Resume',
      attachment: attachmentResult.attachment,
      fromName: 'Your Name',
      replyTo: 'your.email@example.com'
    });
    
    console.log('Campaign with attachment completed:', result.stats);
    
  } catch (error) {
    console.error('Error in attachment example:', error.message);
  }
}

/**
 * Example 3: Campaign Management and Monitoring
 */
async function campaignManagementExample() {
  console.log('=== Campaign Management Example ===');
  
  try {
    const bulkSender = new BulkSender();
    
    await bulkSender.initializeEmailJS({
      serviceId: 'your_service_id',
      publicKey: 'your_public_key'
    });
    
    // Configure custom rate limiting
    bulkSender.updateRateLimit({
      emailsPerMinute: 5,  // Slower rate for testing
      maxRetryAttempts: 2,
      retryDelay: 3000
    });
    
    const recipients = [
      { email: 'test1@example.com', name: 'Test User 1' },
      { email: 'test2@example.com', name: 'Test User 2' },
      { email: 'test3@example.com', name: 'Test User 3' }
    ];
    
    const template = {
      subject: 'Hello {{name}}',
      body: 'This is a test email for {{name}}'
    };
    
    // Start campaign (this would run in background)
    const campaignPromise = bulkSender.sendBulkEmails(recipients, template, {
      campaignName: 'Test Campaign'
    });
    
    // Monitor campaign progress
    const monitorInterval = setInterval(() => {
      const status = bulkSender.getCampaignStatus();
      
      if (status.isActive) {
        console.log(`Campaign Progress: ${status.progress.percentage}% complete`);
        console.log(`Sent: ${status.stats.sent}, Failed: ${status.stats.failed}, Pending: ${status.stats.pending}`);
      } else {
        clearInterval(monitorInterval);
      }
    }, 2000);
    
    // Wait for campaign to complete
    const result = await campaignPromise;
    clearInterval(monitorInterval);
    
    console.log('Final Campaign Results:', result.stats);
    
  } catch (error) {
    console.error('Error in campaign management example:', error.message);
  }
}

/**
 * Example 4: Retry Failed Emails
 */
async function retryFailedEmailsExample() {
  console.log('=== Retry Failed Emails Example ===');
  
  try {
    const storageManager = new StorageManager();
    const bulkSender = new BulkSender(null, null, storageManager);
    
    await bulkSender.initializeEmailJS({
      serviceId: 'your_service_id',
      publicKey: 'your_public_key'
    });
    
    // Simulate a previous campaign with some failures
    const campaignId = 'previous-campaign-123';
    
    // Retry failed emails from previous campaign
    const retryResult = await bulkSender.retryFailedEmails(campaignId);
    
    if (retryResult.success) {
      console.log('Retry completed:', retryResult.message);
      console.log('Retry stats:', retryResult.retryResult.stats);
    } else {
      console.log('No emails to retry or retry failed');
    }
    
  } catch (error) {
    console.error('Error in retry example:', error.message);
  }
}

/**
 * Example 5: Delivery Status Tracking
 */
async function deliveryTrackingExample() {
  console.log('=== Delivery Status Tracking Example ===');
  
  try {
    const bulkSender = new BulkSender();
    
    // Simulate delivery status tracking
    const recipientId = 'user@example.com';
    
    // Track different delivery statuses
    bulkSender.trackDeliveryStatus(recipientId, 'pending');
    console.log('Status tracked: pending');
    
    bulkSender.trackDeliveryStatus(recipientId, 'sending', {
      attempt: 1,
      timestamp: new Date().toISOString()
    });
    console.log('Status tracked: sending');
    
    bulkSender.trackDeliveryStatus(recipientId, 'sent', {
      messageId: 'msg_123456',
      deliveredAt: new Date().toISOString()
    });
    console.log('Status tracked: sent');
    
    // Get delivery statistics
    const stats = await bulkSender.getDeliveryStats();
    console.log('Delivery Statistics:', stats);
    
  } catch (error) {
    console.error('Error in delivery tracking example:', error.message);
  }
}

/**
 * Example 6: Error Handling and Recovery
 */
async function errorHandlingExample() {
  console.log('=== Error Handling Example ===');
  
  try {
    const bulkSender = new BulkSender();
    
    // Example 1: Handle EmailJS configuration errors
    try {
      await bulkSender.initializeEmailJS({
        serviceId: 'invalid_service'
        // Missing required publicKey
      });
    } catch (error) {
      console.log('Caught configuration error:', error.message);
    }
    
    // Example 2: Handle invalid recipients
    try {
      await bulkSender.sendBulkEmails([], { subject: 'Test', body: 'Test' });
    } catch (error) {
      console.log('Caught recipients error:', error.message);
    }
    
    // Example 3: Handle invalid template
    try {
      await bulkSender.sendBulkEmails(
        [{ email: 'test@example.com' }],
        { subject: 'Test' } // Missing body
      );
    } catch (error) {
      console.log('Caught template error:', error.message);
    }
    
    console.log('Error handling examples completed');
    
  } catch (error) {
    console.error('Unexpected error in error handling example:', error.message);
  }
}

// Export examples for use in other files
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    basicBulkEmailExample,
    bulkEmailWithAttachmentExample,
    campaignManagementExample,
    retryFailedEmailsExample,
    deliveryTrackingExample,
    errorHandlingExample
  };
}

// Run examples if this file is executed directly
if (require.main === module) {
  async function runAllExamples() {
    console.log('Running BulkSender Examples...\n');
    
    await basicBulkEmailExample();
    console.log('\n');
    
    await bulkEmailWithAttachmentExample();
    console.log('\n');
    
    await campaignManagementExample();
    console.log('\n');
    
    await retryFailedEmailsExample();
    console.log('\n');
    
    await deliveryTrackingExample();
    console.log('\n');
    
    await errorHandlingExample();
    console.log('\n');
    
    console.log('All examples completed!');
  }
  
  runAllExamples().catch(console.error);
}