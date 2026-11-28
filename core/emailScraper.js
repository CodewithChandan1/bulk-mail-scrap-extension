/**
 * EmailScraper - Handles email extraction and validation for BulkMail Pro
 * Extracts email addresses from web page content with DOM parsing capabilities
 */
class EmailScraper {
  constructor(storageManager = null) {
    this.storageManager = storageManager;
    
    // RFC 5322 compliant email regex pattern with strict domain validation
    // Domain uses (?:[label].)+ pattern to prevent consecutive dots
    this.emailRegex = /\b[A-Za-z0-9._%+-]+@(?:[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z]{2,}\b/g;
    
    // More strict validation regex for final validation
    this.strictEmailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
    
    // Common email patterns to exclude (likely false positives)
    this.excludePatterns = [
      /^[0-9]+@[0-9]+\.[0-9]+$/, // numeric only emails
      /\.(png|jpg|jpeg|gif|svg|css|js|pdf|doc|docx)@/i, // file extensions
      /^(no-reply|noreply|donotreply)@/i // common no-reply patterns
    ];
  }

  /**
   * Extract email addresses from text content using regex pattern matching
   * @param {string} text - Text content to extract emails from
   * @returns {Array<string>} Array of extracted email addresses
   */
  extractEmailsFromText(text) {
    try {
      if (!text || typeof text !== 'string') {
        return [];
      }

      // Remove HTML tags and decode HTML entities
      const cleanText = this._cleanHtmlContent(text);
      
      // Extract potential email addresses using matchAll to get position info
      const allMatches = [...cleanText.matchAll(new RegExp(this.emailRegex.source, 'g'))];
      
      // Filter out matches that are embedded inside a larger email-like token
      // e.g., 'test@domain.com' extracted from 'test@domain.com.' should be rejected
      const EMAIL_TOKEN_CHARS = /[A-Za-z0-9._%+\-@]/;
      const candidateEmails = allMatches
        .filter(match => {
          const matchStr = match[0];
          const matchEnd = match.index + matchStr.length;
          
          // Check the character immediately before the match
          const charBefore = match.index > 0 ? cleanText[match.index - 1] : null;
          if (charBefore && (charBefore === '.' || EMAIL_TOKEN_CHARS.test(charBefore))) {
            return false;
          }
          
          // Check the character immediately after the match
          const charAfter = cleanText[matchEnd];
          // If the char after is a dot or email-like char, this is inside a larger token
          if (charAfter && (charAfter === '.' || EMAIL_TOKEN_CHARS.test(charAfter))) {
            return false;
          }
          return true;
        })
        .map(match => match[0]);
      
      // Filter out duplicates and invalid patterns
      const uniqueEmails = [...new Set(candidateEmails)];
      const validEmails = uniqueEmails.filter(email => this._isValidEmailPattern(email));
      
      console.log(`Extracted ${validEmails.length} valid emails from ${allMatches.length} matches`);
      return validEmails;
    } catch (error) {
      console.error('Error extracting emails from text:', error);
      return [];
    }
  }

  /**
   * Validate email format for RFC 5322 compliance
   * @param {string} email - Email address to validate
   * @returns {boolean} True if email format is valid
   */
  validateEmailFormat(email) {
    try {
      if (!email || typeof email !== 'string') {
        return false;
      }

      // Normalize email
      const normalizedEmail = email.toLowerCase().trim();
      
      // Check basic format requirements
      if (normalizedEmail.length === 0 || normalizedEmail.length > 254) {
        return false;
      }

      // Check for required @ symbol
      if (!normalizedEmail.includes('@')) {
        return false;
      }

      // Split into local and domain parts
      const parts = normalizedEmail.split('@');
      if (parts.length !== 2) {
        return false;
      }

      const [localPart, domainPart] = parts;

      // Validate local part (before @)
      if (!this._validateLocalPart(localPart)) {
        return false;
      }

      // Validate domain part (after @)
      if (!this._validateDomainPart(domainPart)) {
        return false;
      }

      // Final strict regex validation
      return this.strictEmailRegex.test(normalizedEmail);
    } catch (error) {
      console.error('Error validating email format:', error);
      return false;
    }
  }

  /**
   * Filter duplicate email addresses from an array
   * @param {Array<string|Object>} emails - Array of emails (strings or objects with email property)
   * @returns {Array<string|Object>} Array with duplicates removed
   */
  filterDuplicates(emails) {
    try {
      if (!Array.isArray(emails)) {
        return [];
      }

      const seen = new Set();
      const filtered = [];

      for (const item of emails) {
        let emailAddress;
        
        // Handle both string emails and email objects
        if (typeof item === 'string') {
          emailAddress = item.toLowerCase().trim();
        } else if (item && typeof item === 'object' && item.email) {
          emailAddress = item.email.toLowerCase().trim();
        } else {
          continue; // Skip invalid items
        }

        // Only add if we haven't seen this email before
        if (!seen.has(emailAddress)) {
          seen.add(emailAddress);
          filtered.push(item);
        }
      }

      console.log(`Filtered ${emails.length - filtered.length} duplicate emails`);
      return filtered;
    } catch (error) {
      console.error('Error filtering duplicates:', error);
      return emails; // Return original array on error
    }
  }

  /**
   * Scrape emails from current web page (to be called from content script)
   * @param {Document} document - DOM document object
   * @param {string} sourceUrl - URL of the source page
   * @returns {Promise<Array<Object>>} Array of email objects with metadata
   */
  async scrapeCurrentPage(document = window.document, sourceUrl = window.location.href) {
    try {
      // Handle null document gracefully
      if (!document) {
        console.log('No document provided, returning empty array');
        return [];
      }

      // Extract text content from various DOM elements
      const textContent = this._extractTextFromDOM(document);
      
      // Extract emails from the text content
      const emailAddresses = this.extractEmailsFromText(textContent);
      
      // Validate each email
      const validEmails = emailAddresses.filter(email => this.validateEmailFormat(email));
      
      // Remove duplicates
      const uniqueEmails = this.filterDuplicates(validEmails);
      
      // Create email objects with metadata
      const emailObjects = uniqueEmails.map(email => ({
        id: this._generateId(),
        email: email.toLowerCase().trim(),
        name: '', // Will be populated later if available
        source: sourceUrl,
        timestamp: new Date().toISOString(),
        status: 'pending',
        customFields: {},
        lastSent: null,
        sendCount: 0
      }));

      console.log(`Scraped ${emailObjects.length} emails from ${sourceUrl}`);
      return emailObjects;
    } catch (error) {
      console.error('Error scraping current page:', error);
      throw new Error(`Failed to scrape emails: ${error.message}`);
    }
  }

  /**
   * Save scraped emails to storage with metadata
   * @param {Array<Object>} emails - Array of email objects
   * @param {string} sourceUrl - URL where emails were scraped from
   * @returns {Promise<boolean>} Success status
   */
  async saveScrapedEmails(emails, sourceUrl) {
    try {
      if (!this.storageManager) {
        throw new Error('StorageManager not available');
      }

      if (!Array.isArray(emails) || emails.length === 0) {
        console.log('No emails to save');
        return true;
      }

      // Ensure all emails have proper metadata
      const emailsWithMetadata = emails.map(email => ({
        ...email,
        source: email.source || sourceUrl,
        timestamp: email.timestamp || new Date().toISOString(),
        status: email.status || 'pending'
      }));

      // Save to storage using StorageManager
      await this.storageManager.saveEmails(emailsWithMetadata);
      
      console.log(`Saved ${emailsWithMetadata.length} scraped emails to storage`);
      return true;
    } catch (error) {
      console.error('Error saving scraped emails:', error);
      throw new Error(`Failed to save scraped emails: ${error.message}`);
    }
  }

  /**
   * Get count of newly scraped emails (not previously stored)
   * @param {Array<Object>} newEmails - Array of newly scraped emails
   * @returns {Promise<number>} Count of new emails
   */
  async getNewEmailCount(newEmails) {
    try {
      if (!this.storageManager || !Array.isArray(newEmails)) {
        return 0;
      }

      // Load existing emails from storage
      const existingEmails = await this.storageManager.loadEmails();
      const existingEmailSet = new Set(existingEmails.map(e => e.email.toLowerCase()));

      // Count how many new emails are not in existing set
      const newCount = newEmails.filter(email => {
        const emailAddress = typeof email === 'string' ? email : email.email;
        return !existingEmailSet.has(emailAddress.toLowerCase());
      }).length;

      return newCount;
    } catch (error) {
      console.error('Error getting new email count:', error);
      return 0;
    }
  }

  // Private helper methods

  /**
   * Clean HTML content and decode entities
   * @private
   */
  _cleanHtmlContent(html) {
    // Remove script and style elements
    let cleaned = html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
    cleaned = cleaned.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '');
    
    // Remove HTML tags
    cleaned = cleaned.replace(/<[^>]*>/g, ' ');
    
    // Decode common HTML entities
    const entityMap = {
      '&amp;': '&',
      '&lt;': '<',
      '&gt;': '>',
      '&quot;': '"',
      '&#39;': "'",
      '&nbsp;': ' '
    };
    
    cleaned = cleaned.replace(/&[a-zA-Z0-9#]+;/g, (entity) => {
      return entityMap[entity] || entity;
    });
    
    // Normalize whitespace
    cleaned = cleaned.replace(/\s+/g, ' ').trim();
    
    return cleaned;
  }

  /**
   * Check if email matches valid patterns and doesn't match exclude patterns
   * @private
   */
  _isValidEmailPattern(email) {
    // Check exclude patterns first
    for (const pattern of this.excludePatterns) {
      if (pattern.test(email)) {
        return false;
      }
    }

    // Validate with strict format check
    return this.validateEmailFormat(email);
  }

  /**
   * Validate local part of email (before @)
   * @private
   */
  _validateLocalPart(localPart) {
    if (!localPart || localPart.length === 0 || localPart.length > 64) {
      return false;
    }

    // Check for invalid characters
    if (localPart.startsWith('.') || localPart.endsWith('.')) {
      return false;
    }

    // Check for consecutive dots
    if (localPart.includes('..')) {
      return false;
    }

    return true;
  }

  /**
   * Validate domain part of email (after @)
   * @private
   */
  _validateDomainPart(domainPart) {
    if (!domainPart || domainPart.length === 0 || domainPart.length > 253) {
      return false;
    }

    // Must contain at least one dot
    if (!domainPart.includes('.')) {
      return false;
    }

    // Domain cannot start or end with a dot
    if (domainPart.startsWith('.') || domainPart.endsWith('.')) {
      return false;
    }

    // Split into labels
    const labels = domainPart.split('.');
    
    // Each label must be valid
    for (const label of labels) {
      if (!this._validateDomainLabel(label)) {
        return false;
      }
    }

    // Last label (TLD) must be at least 2 characters
    const tld = labels[labels.length - 1];
    if (tld.length < 2) {
      return false;
    }

    return true;
  }

  /**
   * Validate individual domain label
   * @private
   */
  _validateDomainLabel(label) {
    if (!label || label.length === 0 || label.length > 63) {
      return false;
    }

    // Cannot start or end with hyphen
    if (label.startsWith('-') || label.endsWith('-')) {
      return false;
    }

    // Must contain only valid characters
    return /^[a-zA-Z0-9-]+$/.test(label);
  }

  /**
   * Extract text content from DOM elements
   * @private
   */
  _extractTextFromDOM(document) {
    try {
      // Handle null document
      if (!document || !document.querySelectorAll) {
        return '';
      }

      // Get text from common content elements
      const selectors = [
        'p', 'div', 'span', 'td', 'th', 'li', 'a', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
        '[href*="mailto:"]', // mailto links
        'input[type="email"]', // email inputs
        'textarea' // text areas
      ];

      let textContent = '';

      for (const selector of selectors) {
        const elements = document.querySelectorAll(selector);
        elements.forEach(element => {
          // Get text content or value for inputs
          const text = element.value || element.textContent || element.innerText || '';
          textContent += ' ' + text;
        });
      }

      // Also check for emails in href attributes
      const mailtoLinks = document.querySelectorAll('a[href^="mailto:"]');
      mailtoLinks.forEach(link => {
        const href = link.getAttribute('href');
        if (href) {
          // Extract email from mailto: link
          const email = href.replace('mailto:', '').split('?')[0];
          textContent += ' ' + email;
        }
      });

      return textContent;
    } catch (error) {
      console.error('Error extracting text from DOM:', error);
      return '';
    }
  }

  /**
   * Generate unique ID for email objects
   * @private
   */
  _generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  /**
   * Scrape current page with progress tracking
   * @param {Object} options - Scraping options
   * @returns {Promise<Object>} Scraping result with statistics
   */
  async scrapeCurrentPageWithProgress(options = {}) {
    let progressOperationId = null;
    
    try {
      // Start progress tracking
      if (typeof globalProgressManager !== 'undefined') {
        progressOperationId = globalProgressManager.startOperation(
          globalProgressManager.OPERATION_TYPES.EMAIL_SCRAPING,
          {
            title: 'Scraping Emails',
            description: 'Extracting email addresses from current page',
            total: 100, // We'll update this as we discover emails
            showTimeRemaining: false
          }
        );
      }
      
      // Update progress - initializing
      if (progressOperationId) {
        globalProgressManager.updateProgress(progressOperationId, {
          current: 10,
          message: 'Connecting to page...',
          details: 'Preparing to scan for email addresses'
        });
      }
      
      // Get page content
      const pageContent = await this._getPageContent();
      
      // Update progress - processing
      if (progressOperationId) {
        globalProgressManager.updateProgress(progressOperationId, {
          current: 50,
          message: 'Scanning page content...',
          details: 'Looking for email addresses'
        });
      }
      
      // Extract emails from content
      const emails = this.extractEmailsFromText(pageContent);
      
      // Update progress - validating
      if (progressOperationId) {
        globalProgressManager.updateProgress(progressOperationId, {
          current: 70,
          message: 'Validating email addresses...',
          details: `Found ${emails.length} potential email addresses`
        });
      }
      
      // Filter and validate emails
      const validEmails = emails.filter(email => this.validateEmailFormat(email));
      const duplicatesRemoved = this.filterDuplicates(validEmails);
      
      // Update progress - saving
      if (progressOperationId) {
        globalProgressManager.updateProgress(progressOperationId, {
          current: 90,
          message: 'Saving scraped emails...',
          details: `Processing ${duplicatesRemoved.length} valid email addresses`
        });
      }
      
      // Save emails if storage manager is available
      let savedCount = duplicatesRemoved.length;
      if (this.storageManager) {
        const currentUrl = window.location.href;
        savedCount = await this.saveScrapedEmails(duplicatesRemoved, currentUrl);
      }
      
      // Complete progress
      if (progressOperationId) {
        globalProgressManager.completeOperation(progressOperationId, {
          message: `Successfully scraped ${savedCount} email addresses`,
          details: `Found ${savedCount} valid email addresses on the current page`,
          nextActions: [
            'Export emails to CSV',
            'Start bulk email campaign',
            'Review scraped emails'
          ]
        });
      }
      
      return {
        success: true,
        totalFound: emails.length,
        validEmails: validEmails.length,
        uniqueEmails: duplicatesRemoved.length,
        savedEmails: savedCount,
        url: window.location.href,
        timestamp: new Date().toISOString()
      };
      
    } catch (error) {
      if (progressOperationId) {
        globalProgressManager.failOperation(progressOperationId, {
          message: 'Email scraping failed',
          details: error.message,
          context: { error: error.message }
        });
      }
      throw error;
    }
  }

  /**
   * Get page content for scraping
   * @private
   */
  async _getPageContent() {
    try {
      // If running in content script context
      if (typeof document !== 'undefined') {
        return this.extractTextFromDOM();
      }
      
      // If running in background context, we need to communicate with content script
      if (typeof chrome !== 'undefined' && chrome.tabs) {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        const response = await chrome.tabs.sendMessage(tab.id, { action: 'getPageContent' });
        return response.content || '';
      }
      
      throw new Error('Unable to access page content');
    } catch (error) {
      console.error('Error getting page content:', error);
      throw new Error(`Failed to get page content: ${error.message}`);
    }
  }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = EmailScraper;
} else if (typeof window !== 'undefined') {
  window.EmailScraper = EmailScraper;
}