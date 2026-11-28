/**
 * Example usage of EmailScraper with StorageManager
 * Demonstrates the core email scraping functionality
 */

// Import the classes (in a real Chrome extension, these would be loaded via script tags)
const StorageManager = require('./storageManager.js');
const EmailScraper = require('./emailScraper.js');

/**
 * Example: Basic email extraction from text
 */
function basicEmailExtraction() {
  console.log('=== Basic Email Extraction Example ===');
  
  const scraper = new EmailScraper();
  
  const sampleText = `
    Welcome to our company! 
    Contact our support team at support@example.com for help.
    For sales inquiries, reach out to sales@company.org.
    Our CEO can be reached at ceo@business.net.
    
    Invalid emails like invalid@domain or @missing.com will be filtered out.
    Also, noreply@noreply.com and test@test.com are excluded.
  `;
  
  const extractedEmails = scraper.extractEmailsFromText(sampleText);
  console.log('Extracted emails:', extractedEmails);
  
  // Validate each email
  extractedEmails.forEach(email => {
    const isValid = scraper.validateEmailFormat(email);
    console.log(`${email}: ${isValid ? 'VALID' : 'INVALID'}`);
  });
}

/**
 * Example: Email extraction from HTML content
 */
function htmlEmailExtraction() {
  console.log('\n=== HTML Email Extraction Example ===');
  
  const scraper = new EmailScraper();
  
  const htmlContent = `
    <html>
      <body>
        <div class="contact">
          <p>Contact us at <a href="mailto:info@company.com">info@company.com</a></p>
          <p>Support: support@helpdesk.org</p>
        </div>
        <footer>
          <span>Email us: admin@website.net</span>
          <input type="email" value="newsletter@updates.com" placeholder="Enter email">
        </footer>
        <script>
          // This email should be ignored: script@hidden.com
        </script>
      </body>
    </html>
  `;
  
  const extractedEmails = scraper.extractEmailsFromText(htmlContent);
  console.log('Extracted emails from HTML:', extractedEmails);
}

/**
 * Example: Duplicate filtering
 */
function duplicateFilteringExample() {
  console.log('\n=== Duplicate Filtering Example ===');
  
  const scraper = new EmailScraper();
  
  const emailsWithDuplicates = [
    'user@example.com',
    'admin@site.org',
    'USER@EXAMPLE.COM', // duplicate (case insensitive)
    'contact@business.net',
    'admin@site.org', // exact duplicate
    { email: 'user@example.com', name: 'User' }, // object duplicate
    { email: 'new@domain.com', name: 'New User' }
  ];
  
  console.log('Original emails:', emailsWithDuplicates);
  
  const filteredEmails = scraper.filterDuplicates(emailsWithDuplicates);
  console.log('After filtering duplicates:', filteredEmails);
}

/**
 * Example: Integration with StorageManager
 */
async function storageIntegrationExample() {
  console.log('\n=== Storage Integration Example ===');
  
  // Note: This example won't work in Node.js because it requires Chrome APIs
  // It's provided to show how the integration would work in a Chrome extension
  
  console.log('This example demonstrates how EmailScraper integrates with StorageManager:');
  console.log('1. Create StorageManager and EmailScraper instances');
  console.log('2. Extract emails from web page content');
  console.log('3. Save scraped emails to Chrome storage');
  console.log('4. Load and display stored emails');
  
  // Example code structure (would work in Chrome extension):
  /*
  const storageManager = new StorageManager();
  const emailScraper = new EmailScraper(storageManager);
  
  // Scrape emails from current page
  const scrapedEmails = await emailScraper.scrapeCurrentPage();
  console.log(`Scraped ${scrapedEmails.length} emails`);
  
  // Save to storage
  await emailScraper.saveScrapedEmails(scrapedEmails, window.location.href);
  
  // Load all stored emails
  const allEmails = await storageManager.loadEmails();
  console.log(`Total stored emails: ${allEmails.length}`);
  */
}

/**
 * Example: Email validation edge cases
 */
function validationEdgeCases() {
  console.log('\n=== Email Validation Edge Cases ===');
  
  const scraper = new EmailScraper();
  
  const testEmails = [
    'valid@example.com',
    'user.name+tag@domain.co.uk',
    'test_email@sub-domain.org',
    'invalid-email',
    '@missing-local.com',
    'missing-domain@',
    'user@domain',
    'user@.invalid.com',
    'user@domain..com',
    '.user@domain.com',
    'user.@domain.com',
    'user@domain.c', // TLD too short
    'a'.repeat(65) + '@domain.com', // local part too long
    'user@' + 'a'.repeat(250) + '.com' // domain too long
  ];
  
  console.log('Testing email validation:');
  testEmails.forEach(email => {
    const isValid = scraper.validateEmailFormat(email);
    console.log(`${email.padEnd(30)} : ${isValid ? '✓ VALID' : '✗ INVALID'}`);
  });
}

/**
 * Run all examples
 */
function runExamples() {
  console.log('EmailScraper Examples\n');
  
  basicEmailExtraction();
  htmlEmailExtraction();
  duplicateFilteringExample();
  validationEdgeCases();
  storageIntegrationExample();
  
  console.log('\n=== Examples Complete ===');
  console.log('The EmailScraper class is ready for use in the BulkMail Pro extension!');
}

// Run examples if this file is executed directly
if (require.main === module) {
  runExamples();
}

module.exports = {
  basicEmailExtraction,
  htmlEmailExtraction,
  duplicateFilteringExample,
  validationEdgeCases,
  storageIntegrationExample,
  runExamples
};