/**
 * AttachmentManager Usage Examples
 * Demonstrates enhanced attachment storage and management functionality
 */

// Import the AttachmentManager and StorageManager
const AttachmentManager = require('./attachmentManager');
const StorageManager = require('./storageManager');

/**
 * Example 1: Basic File Upload and Processing
 */
async function basicFileUploadExample() {
  console.log('=== Basic File Upload Example ===');
  
  const storageManager = new StorageManager();
  const attachmentManager = new AttachmentManager(storageManager);
  
  // Simulate file upload (in real usage, this would come from file input)
  const mockFile = new File(['PDF content here'], 'resume.pdf', {
    type: 'application/pdf',
    size: 1024 * 500 // 500KB
  });
  
  try {
    // Validate file
    const validation = attachmentManager.validateFile(mockFile);
    console.log('Validation result:', validation);
    
    if (validation.success) {
      // Process and encode file
      const processResult = await attachmentManager.processFile(mockFile);
      console.log('Process result:', processResult.success ? 'Success' : processResult.message);
      
      if (processResult.success) {
        // Save to storage
        await attachmentManager.saveAttachment(processResult.attachment);
        console.log('File saved successfully');
      }
    }
  } catch (error) {
    console.error('Error in basic upload:', error.message);
  }
}

/**
 * Example 2: Attachment Selection and Preview
 */
async function attachmentSelectionExample() {
  console.log('\n=== Attachment Selection Example ===');
  
  const storageManager = new StorageManager();
  const attachmentManager = new AttachmentManager(storageManager);
  
  try {
    // Get selection list for UI
    const selectionList = await attachmentManager.getAttachmentSelectionList();
    console.log('Available attachments for selection:');
    
    selectionList.forEach((item, index) => {
      console.log(`${index + 1}. ${item.displayName}`);
      console.log(`   Type: ${item.type}, Uploaded: ${item.uploadedFormatted}`);
      console.log(`   Icon: ${item.icon}, Tooltip: ${item.tooltip}`);
    });
    
    // Create preview for first attachment (if any)
    if (selectionList.length > 0) {
      const previewResult = await attachmentManager.createAttachmentPreview(selectionList[0].id);
      
      if (previewResult.success) {
        console.log('\nAttachment Preview:');
        console.log('Name:', previewResult.preview.name);
        console.log('Size:', previewResult.preview.sizeFormatted);
        console.log('Type:', previewResult.preview.extension);
        console.log('Uploaded:', previewResult.preview.uploadedFormatted);
        console.log('Checksum:', previewResult.preview.checksum);
        console.log('Replaceable:', previewResult.preview.isReplaceable);
        console.log('Deletable:', previewResult.preview.isDeletable);
      }
    }
  } catch (error) {
    console.error('Error in selection example:', error.message);
  }
}

/**
 * Example 3: Attachment Replacement
 */
async function attachmentReplacementExample() {
  console.log('\n=== Attachment Replacement Example ===');
  
  const storageManager = new StorageManager();
  const attachmentManager = new AttachmentManager(storageManager);
  
  try {
    // Get existing attachments
    const attachments = await attachmentManager.loadAttachments();
    
    if (attachments.length > 0) {
      const attachmentToReplace = attachments[0];
      console.log(`Replacing attachment: ${attachmentToReplace.name}`);
      
      // Create new file to replace with
      const newFile = new File(['Updated PDF content'], 'updated-resume.pdf', {
        type: 'application/pdf',
        size: 1024 * 750 // 750KB
      });
      
      // Replace the attachment
      const replaceResult = await attachmentManager.replaceAttachment(
        attachmentToReplace.id, 
        newFile
      );
      
      if (replaceResult.success) {
        console.log('Replacement successful!');
        console.log('New name:', replaceResult.attachment.name);
        console.log('Previous version:', replaceResult.attachment.previousVersion);
        console.log('Message:', replaceResult.message);
      } else {
        console.log('Replacement failed:', replaceResult.message);
      }
    } else {
      console.log('No attachments available to replace');
    }
  } catch (error) {
    console.error('Error in replacement example:', error.message);
  }
}

/**
 * Example 4: Bulk Operations
 */
async function bulkOperationsExample() {
  console.log('\n=== Bulk Operations Example ===');
  
  const storageManager = new StorageManager();
  const attachmentManager = new AttachmentManager(storageManager);
  
  try {
    // Upload multiple files first
    const files = [
      new File(['Resume 1'], 'resume1.pdf', { type: 'application/pdf', size: 1024 }),
      new File(['Resume 2'], 'resume2.doc', { type: 'application/msword', size: 2048 }),
      new File(['Resume 3'], 'resume3.docx', { 
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 
        size: 3072 
      })
    ];
    
    console.log('Uploading multiple files...');
    for (const file of files) {
      const processResult = await attachmentManager.processFile(file);
      if (processResult.success) {
        await attachmentManager.saveAttachment(processResult.attachment);
        console.log(`Uploaded: ${file.name}`);
      }
    }
    
    // Get statistics
    const stats = await attachmentManager.getAttachmentStats();
    console.log('\nAttachment Statistics:');
    console.log('Total count:', stats.count);
    console.log('Total size:', stats.totalSizeFormatted);
    console.log('Type breakdown:', stats.typeBreakdown);
    
    // Bulk delete some attachments
    const attachments = await attachmentManager.loadAttachments();
    if (attachments.length >= 2) {
      const idsToDelete = [attachments[0].id, attachments[1].id];
      
      const deleteResult = await attachmentManager.bulkDeleteAttachments(idsToDelete);
      console.log('\nBulk delete result:');
      console.log('Success:', deleteResult.success);
      console.log('Deleted count:', deleteResult.deletedCount);
      console.log('Message:', deleteResult.message);
    }
  } catch (error) {
    console.error('Error in bulk operations:', error.message);
  }
}

/**
 * Example 5: Backup and Restore
 */
async function backupRestoreExample() {
  console.log('\n=== Backup and Restore Example ===');
  
  const storageManager = new StorageManager();
  const attachmentManager = new AttachmentManager(storageManager);
  
  try {
    // Clear all attachments (creates backup automatically)
    const clearResult = await attachmentManager.clearAllAttachments();
    console.log('Clear result:', clearResult.message);
    console.log('Backup key:', clearResult.backupKey);
    
    // Get available backups
    const backups = await attachmentManager.getAvailableBackups();
    console.log('\nAvailable backups:');
    backups.forEach((backup, index) => {
      console.log(`${index + 1}. ${backup.key}`);
      console.log(`   Date: ${backup.date}, Count: ${backup.count}, Size: ${backup.sizeFormatted}`);
    });
    
    // Restore from most recent backup
    if (backups.length > 0) {
      const restoreResult = await attachmentManager.restoreAttachmentsFromBackup(backups[0].key);
      console.log('\nRestore result:');
      console.log('Success:', restoreResult.success);
      console.log('Restored count:', restoreResult.restoredCount);
      console.log('Message:', restoreResult.message);
    }
  } catch (error) {
    console.error('Error in backup/restore example:', error.message);
  }
}

/**
 * Example 6: EmailJS Integration
 */
async function emailJSIntegrationExample() {
  console.log('\n=== EmailJS Integration Example ===');
  
  const storageManager = new StorageManager();
  const attachmentManager = new AttachmentManager(storageManager);
  
  try {
    // Get attachments for email sending
    const attachments = await attachmentManager.loadAttachments();
    
    if (attachments.length > 0) {
      const attachment = attachments[0];
      
      // Format for EmailJS
      const emailJSAttachment = attachmentManager.formatForEmailJS(attachment);
      
      console.log('Formatted for EmailJS:');
      console.log('Name:', emailJSAttachment.name);
      console.log('Type:', emailJSAttachment.type);
      console.log('Data length:', emailJSAttachment.data.length, 'characters');
      
      // This would be used in actual EmailJS send call:
      // emailjs.send(serviceId, templateId, {
      //   to_email: recipient.email,
      //   message: personalizedMessage,
      //   attachment: emailJSAttachment
      // });
      
      console.log('Ready for EmailJS integration!');
    } else {
      console.log('No attachments available for email sending');
    }
  } catch (error) {
    console.error('Error in EmailJS integration:', error.message);
  }
}

/**
 * Example 7: Error Handling and Validation
 */
async function errorHandlingExample() {
  console.log('\n=== Error Handling Example ===');
  
  const attachmentManager = new AttachmentManager(); // No storage manager
  
  // Test various error conditions
  console.log('Testing error conditions...');
  
  // Invalid file type
  const invalidFile = new File(['content'], 'document.txt', {
    type: 'text/plain',
    size: 1024
  });
  
  const validation = attachmentManager.validateFile(invalidFile);
  console.log('Invalid file validation:', validation.success ? 'Passed' : validation.message);
  
  // File too large
  const largeFile = new File(['content'], 'large.pdf', {
    type: 'application/pdf',
    size: 12 * 1024 * 1024 // 12MB
  });
  
  const largeValidation = attachmentManager.validateFile(largeFile);
  console.log('Large file validation:', largeValidation.success ? 'Passed' : largeValidation.message);
  
  // Missing storage manager
  try {
    await attachmentManager.saveAttachment({ id: 'test', name: 'test.pdf' });
  } catch (error) {
    console.log('Storage manager error:', error.message);
  }
  
  // Invalid attachment object
  try {
    const attachmentManagerWithStorage = new AttachmentManager(new StorageManager());
    await attachmentManagerWithStorage.saveAttachment(null);
  } catch (error) {
    console.log('Invalid attachment error:', error.message);
  }
}

/**
 * Run all examples
 */
async function runAllExamples() {
  console.log('AttachmentManager Enhanced Features Examples');
  console.log('===========================================');
  
  try {
    await basicFileUploadExample();
    await attachmentSelectionExample();
    await attachmentReplacementExample();
    await bulkOperationsExample();
    await backupRestoreExample();
    await emailJSIntegrationExample();
    await errorHandlingExample();
    
    console.log('\n=== All Examples Completed ===');
  } catch (error) {
    console.error('Error running examples:', error);
  }
}

// Export examples for use in other files
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    basicFileUploadExample,
    attachmentSelectionExample,
    attachmentReplacementExample,
    bulkOperationsExample,
    backupRestoreExample,
    emailJSIntegrationExample,
    errorHandlingExample,
    runAllExamples
  };
}

// Run examples if this file is executed directly
if (typeof window === 'undefined' && require.main === module) {
  runAllExamples();
}