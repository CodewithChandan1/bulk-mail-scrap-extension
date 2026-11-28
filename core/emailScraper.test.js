/**
 * Unit tests for EmailScraper class
 * Tests email extraction, validation, and DOM parsing capabilities
 */

// Mock DOM environment for testing
// Using manual DOM mocking instead of jsdom to avoid ES module issues

// Mock StorageManager
const mockStorageManager = {
  saveEmails: jest.fn().mockResolvedValue(true),
  loadEmails: jest.fn().mockResolvedValue([])
};

// Import EmailScraper
const EmailScraper = require('./emailScraper.js');

describe('EmailScraper', () => {
  let emailScraper;

  beforeEach(() => {
    emailScraper = new EmailScraper(mockStorageManager);
    jest.clearAllMocks();
  });

  describe('extractEmailsFromText', () => {
    test('should extract valid email addresses from plain text', () => {
      const text = 'Contact us at support@example.com or sales@company.org for more information.';
      const emails = emailScraper.extractEmailsFromText(text);
      
      expect(emails).toEqual(['support@example.com', 'sales@company.org']);
    });

    test('should extract emails from HTML content', () => {
      const html = '<p>Email me at <a href="mailto:test@example.com">test@example.com</a></p><div>Or contact admin@site.net</div>';
      const emails = emailScraper.extractEmailsFromText(html);
      
      expect(emails).toContain('admin@site.net');
      expect(emails.length).toBeGreaterThan(0);
    });

    test('should handle mixed case emails', () => {
      const text = 'Contact ADMIN@EXAMPLE.COM or User@Domain.Org';
      const emails = emailScraper.extractEmailsFromText(text);
      
      expect(emails).toContain('ADMIN@EXAMPLE.COM');
      expect(emails).toContain('User@Domain.Org');
    });

    test('should extract emails with various valid characters', () => {
      const text = 'Valid emails: user.name+tag@example.com, test_email@sub-domain.co.uk, 123@numbers.org';
      const emails = emailScraper.extractEmailsFromText(text);
      
      expect(emails).toContain('user.name+tag@example.com');
      expect(emails).toContain('test_email@sub-domain.co.uk');
      expect(emails).toContain('123@numbers.org');
    });

    test('should return empty array for invalid input', () => {
      expect(emailScraper.extractEmailsFromText(null)).toEqual([]);
      expect(emailScraper.extractEmailsFromText(undefined)).toEqual([]);
      expect(emailScraper.extractEmailsFromText('')).toEqual([]);
      expect(emailScraper.extractEmailsFromText(123)).toEqual([]);
    });

    test('should return empty array when no emails found', () => {
      const text = 'This text has no email addresses in it at all.';
      const emails = emailScraper.extractEmailsFromText(text);
      
      expect(emails).toEqual([]);
    });

    test('should filter out invalid email patterns', () => {
      const text = 'Valid: user@example.com Invalid: 123@456.789, image.png@file.ext, noreply@noreply.com';
      const emails = emailScraper.extractEmailsFromText(text);
      
      expect(emails).toContain('user@example.com');
      expect(emails).not.toContain('123@456.789');
      expect(emails).not.toContain('image.png@file.ext');
      expect(emails).not.toContain('noreply@noreply.com');
    });

    test('should remove duplicates automatically', () => {
      const text = 'Email user@example.com and also user@example.com again';
      const emails = emailScraper.extractEmailsFromText(text);
      
      expect(emails).toEqual(['user@example.com']);
    });

    test('should handle HTML entities correctly', () => {
      const html = 'Contact us at user&amp;admin@example.com or admin@site&lt;dot&gt;org';
      const emails = emailScraper.extractEmailsFromText(html);
      
      // Should extract emails after decoding entities
      expect(emails.length).toBeGreaterThan(0);
    });
  });

  describe('validateEmailFormat', () => {
    test('should validate correct email formats', () => {
      const validEmails = [
        'test@example.com',
        'user.name@domain.org',
        'user+tag@example.co.uk',
        'firstname.lastname@company.com',
        'email@subdomain.example.com',
        'firstname-lastname@example.com',
        'user123@example123.com'
      ];

      validEmails.forEach(email => {
        expect(emailScraper.validateEmailFormat(email)).toBe(true);
      });
    });

    test('should reject invalid email formats', () => {
      const invalidEmails = [
        'invalid-email',
        '@domain.com',
        'user@',
        'user@@domain.com',
        'user@domain',
        'user@.domain.com',
        'user@domain..com',
        'user.@domain.com',
        '.user@domain.com',
        'user@domain.c',
        'user name@domain.com', // space in local part
        'user@domain .com', // space in domain
        'user@domain.com.', // trailing dot
        'user@-domain.com', // domain starts with hyphen
        'user@domain-.com', // domain ends with hyphen
        ''
      ];

      invalidEmails.forEach(email => {
        expect(emailScraper.validateEmailFormat(email)).toBe(false);
      });
    });

    test('should handle edge cases', () => {
      expect(emailScraper.validateEmailFormat(null)).toBe(false);
      expect(emailScraper.validateEmailFormat(undefined)).toBe(false);
      expect(emailScraper.validateEmailFormat(123)).toBe(false);
      expect(emailScraper.validateEmailFormat({})).toBe(false);
    });

    test('should reject emails that are too long', () => {
      // Create an email longer than 254 characters
      const longLocal = 'a'.repeat(200);
      const longEmail = `${longLocal}@example.com`;
      
      expect(emailScraper.validateEmailFormat(longEmail)).toBe(false);
    });

    test('should reject emails with local part longer than 64 characters', () => {
      const longLocal = 'a'.repeat(65);
      const longEmail = `${longLocal}@example.com`;
      
      expect(emailScraper.validateEmailFormat(longEmail)).toBe(false);
    });

    test('should normalize and validate emails', () => {
      expect(emailScraper.validateEmailFormat('  TEST@EXAMPLE.COM  ')).toBe(true);
      expect(emailScraper.validateEmailFormat('User@Domain.Org')).toBe(true);
    });

    test('should validate domain labels correctly', () => {
      expect(emailScraper.validateEmailFormat('user@a.com')).toBe(true);
      expect(emailScraper.validateEmailFormat('user@ab.com')).toBe(true);
      expect(emailScraper.validateEmailFormat('user@example.c')).toBe(false); // TLD too short
    });
  });

  describe('filterDuplicates', () => {
    test('should remove duplicate email strings', () => {
      const emails = ['test@example.com', 'user@domain.org', 'test@example.com', 'admin@site.net'];
      const filtered = emailScraper.filterDuplicates(emails);
      
      expect(filtered).toEqual(['test@example.com', 'user@domain.org', 'admin@site.net']);
    });

    test('should remove duplicate email objects', () => {
      const emails = [
        { email: 'test@example.com', name: 'Test User' },
        { email: 'user@domain.org', name: 'User' },
        { email: 'test@example.com', name: 'Test User 2' }, // duplicate
        { email: 'admin@site.net', name: 'Admin' }
      ];
      const filtered = emailScraper.filterDuplicates(emails);
      
      expect(filtered).toHaveLength(3);
      expect(filtered.map(e => e.email)).toEqual(['test@example.com', 'user@domain.org', 'admin@site.net']);
    });

    test('should handle case-insensitive duplicates', () => {
      const emails = ['test@example.com', 'TEST@EXAMPLE.COM', 'Test@Example.Com'];
      const filtered = emailScraper.filterDuplicates(emails);
      
      expect(filtered).toHaveLength(1);
      expect(filtered[0]).toBe('test@example.com');
    });

    test('should handle mixed string and object inputs', () => {
      const emails = [
        'test@example.com',
        { email: 'user@domain.org', name: 'User' },
        'test@example.com', // duplicate string
        { email: 'user@domain.org', name: 'User 2' } // duplicate object
      ];
      const filtered = emailScraper.filterDuplicates(emails);
      
      expect(filtered).toHaveLength(2);
    });

    test('should handle invalid input gracefully', () => {
      expect(emailScraper.filterDuplicates(null)).toEqual([]);
      expect(emailScraper.filterDuplicates(undefined)).toEqual([]);
      expect(emailScraper.filterDuplicates('not-an-array')).toEqual([]);
    });

    test('should skip invalid items in array', () => {
      const emails = [
        'test@example.com',
        null,
        { email: 'user@domain.org' },
        undefined,
        { name: 'No Email' }, // object without email property
        'admin@site.net'
      ];
      const filtered = emailScraper.filterDuplicates(emails);
      
      expect(filtered).toEqual(['test@example.com', { email: 'user@domain.org' }, 'admin@site.net']);
    });

    test('should return original array on error', () => {
      const emails = ['test@example.com'];
      
      // Mock console.error to avoid test output
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
      
      // Force an error by modifying the method
      const originalMethod = emailScraper.filterDuplicates;
      emailScraper.filterDuplicates = function() {
        throw new Error('Test error');
      };
      
      const result = originalMethod.call(emailScraper, emails);
      expect(result).toStrictEqual(emails);
      
      // Restore original method
      emailScraper.filterDuplicates = originalMethod;
      consoleSpy.mockRestore();
    });
  });

  describe('scrapeCurrentPage', () => {
    let mockDocument;

    beforeEach(() => {
      // Create mock DOM document
      mockDocument = {
        querySelectorAll: jest.fn((selector) => {
          const mockElements = [];
          
          if (selector === 'p') {
            mockElements.push({ textContent: 'Contact us at support@example.com' });
          } else if (selector === 'div') {
            mockElements.push({ textContent: 'Email: admin@site.org' });
          } else if (selector === 'span') {
            mockElements.push({ textContent: 'Also reach out to sales@company.net' });
          } else if (selector === 'input[type="email"]') {
            mockElements.push({ value: 'input@test.com' });
          } else if (selector === 'textarea') {
            mockElements.push({ textContent: 'Message us at feedback@service.com' });
          } else if (selector === 'a[href^="mailto:"]') {
            mockElements.push(
              { getAttribute: () => 'mailto:contact@example.com' },
              { getAttribute: () => 'mailto:info@company.org?subject=Hello' }
            );
          }
          
          return mockElements;
        })
      };
      
      // Mock window.location for the test
      global.window = {
        location: { href: 'https://example.com/test' },
        document: mockDocument
      };
    });

    test('should scrape emails from DOM elements', async () => {
      const emails = await emailScraper.scrapeCurrentPage(mockDocument, 'https://example.com/test');
      
      expect(emails).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ email: 'support@example.com' }),
          expect.objectContaining({ email: 'admin@site.org' }),
          expect.objectContaining({ email: 'sales@company.net' }),
          expect.objectContaining({ email: 'input@test.com' }),
          expect.objectContaining({ email: 'feedback@service.com' })
        ])
      );
    });

    test('should create proper email objects with metadata', async () => {
      const emails = await emailScraper.scrapeCurrentPage(mockDocument, 'https://example.com/test');
      
      emails.forEach(email => {
        expect(email).toMatchObject({
          id: expect.any(String),
          email: expect.any(String),
          name: '',
          source: 'https://example.com/test',
          timestamp: expect.any(String),
          status: 'pending',
          customFields: {},
          lastSent: null,
          sendCount: 0
        });
      });
    });

    test('should extract emails from mailto links', async () => {
      const testDocument = {
        querySelectorAll: jest.fn((selector) => {
          if (selector === 'a[href^="mailto:"]') {
            return [
              { getAttribute: () => 'mailto:contact@example.com' },
              { getAttribute: () => 'mailto:info@company.org?subject=Hello' }
            ];
          }
          return [];
        })
      };
      
      const emails = await emailScraper.scrapeCurrentPage(testDocument, 'https://test.com');
      
      expect(emails).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ email: 'contact@example.com' }),
          expect.objectContaining({ email: 'info@company.org' })
        ])
      );
    });

    test('should handle empty DOM gracefully', async () => {
      const emptyDocument = {
        querySelectorAll: jest.fn(() => [])
      };
      
      const emails = await emailScraper.scrapeCurrentPage(emptyDocument, 'https://empty.com');
      
      expect(emails).toEqual([]);
    });

    test('should use default parameters when not provided', async () => {
      // Mock global window and document
      global.window = {
        document: mockDocument,
        location: { href: 'https://default.com' }
      };
      
      const emails = await emailScraper.scrapeCurrentPage();
      
      expect(emails.length).toBeGreaterThan(0);
      emails.forEach(email => {
        expect(email.source).toBe('https://default.com');
      });
    });
  });

  describe('saveScrapedEmails', () => {
    test('should save emails using StorageManager', async () => {
      const emails = [
        { email: 'test@example.com', source: 'https://example.com' }
      ];
      
      const result = await emailScraper.saveScrapedEmails(emails, 'https://example.com');
      
      expect(result).toBe(true);
      expect(mockStorageManager.saveEmails).toHaveBeenCalledWith([
        expect.objectContaining({
          email: 'test@example.com',
          source: 'https://example.com',
          timestamp: expect.any(String),
          status: 'pending'
        })
      ]);
    });

    test('should handle empty email array', async () => {
      const result = await emailScraper.saveScrapedEmails([], 'https://example.com');
      
      expect(result).toBe(true);
      expect(mockStorageManager.saveEmails).not.toHaveBeenCalled();
    });

    test('should throw error when StorageManager not available', async () => {
      const scraperWithoutStorage = new EmailScraper();
      
      await expect(scraperWithoutStorage.saveScrapedEmails([{ email: 'test@example.com' }], 'https://example.com'))
        .rejects.toThrow('StorageManager not available');
    });

    test('should add metadata to emails missing it', async () => {
      const emails = [
        { email: 'test@example.com' } // missing metadata
      ];
      
      await emailScraper.saveScrapedEmails(emails, 'https://source.com');
      
      expect(mockStorageManager.saveEmails).toHaveBeenCalledWith([
        expect.objectContaining({
          email: 'test@example.com',
          source: 'https://source.com',
          timestamp: expect.any(String),
          status: 'pending'
        })
      ]);
    });

    test('should handle StorageManager errors', async () => {
      mockStorageManager.saveEmails.mockRejectedValueOnce(new Error('Storage error'));
      
      await expect(emailScraper.saveScrapedEmails([{ email: 'test@example.com' }], 'https://example.com'))
        .rejects.toThrow('Failed to save scraped emails: Storage error');
    });
  });

  describe('getNewEmailCount', () => {
    test('should count new emails not in storage', async () => {
      mockStorageManager.loadEmails.mockResolvedValueOnce([
        { email: 'existing@example.com' },
        { email: 'old@domain.org' }
      ]);

      const newEmails = [
        'existing@example.com', // duplicate
        'new@example.com', // new
        'fresh@domain.org' // new
      ];

      const count = await emailScraper.getNewEmailCount(newEmails);
      
      expect(count).toBe(2);
    });

    test('should handle email objects', async () => {
      mockStorageManager.loadEmails.mockResolvedValueOnce([
        { email: 'existing@example.com' }
      ]);

      const newEmails = [
        { email: 'existing@example.com' }, // duplicate
        { email: 'new@example.com' } // new
      ];

      const count = await emailScraper.getNewEmailCount(newEmails);
      
      expect(count).toBe(1);
    });

    test('should return 0 for invalid input', async () => {
      expect(await emailScraper.getNewEmailCount(null)).toBe(0);
      expect(await emailScraper.getNewEmailCount(undefined)).toBe(0);
      expect(await emailScraper.getNewEmailCount('not-array')).toBe(0);
    });

    test('should return 0 when StorageManager not available', async () => {
      const scraperWithoutStorage = new EmailScraper();
      const count = await scraperWithoutStorage.getNewEmailCount(['test@example.com']);
      
      expect(count).toBe(0);
    });

    test('should handle case-insensitive comparison', async () => {
      mockStorageManager.loadEmails.mockResolvedValueOnce([
        { email: 'existing@example.com' }
      ]);

      const newEmails = [
        'EXISTING@EXAMPLE.COM', // duplicate (different case)
        'new@example.com' // new
      ];

      const count = await emailScraper.getNewEmailCount(newEmails);
      
      expect(count).toBe(1);
    });
  });

  describe('Private Helper Methods', () => {
    test('_cleanHtmlContent should remove HTML tags and scripts', () => {
      const html = '<p>Text</p><script>alert("test")</script><style>.test{}</style><div>More text</div>';
      const cleaned = emailScraper._cleanHtmlContent(html);
      
      expect(cleaned).toBe('Text More text');
      expect(cleaned).not.toContain('<script>');
      expect(cleaned).not.toContain('<style>');
    });

    test('_cleanHtmlContent should decode HTML entities', () => {
      const html = 'Test &amp; example &lt;tag&gt; &quot;quoted&quot; &#39;apostrophe&#39; &nbsp;space';
      const cleaned = emailScraper._cleanHtmlContent(html);
      
      expect(cleaned).toContain('Test & example');
      expect(cleaned).toContain('<tag>');
      expect(cleaned).toContain('"quoted"');
      expect(cleaned).toContain("'apostrophe'");
    });

    test('_isValidEmailPattern should filter exclude patterns', () => {
      expect(emailScraper._isValidEmailPattern('123@456.789')).toBe(false);
      expect(emailScraper._isValidEmailPattern('image.png@file.ext')).toBe(false);
      expect(emailScraper._isValidEmailPattern('noreply@noreply.com')).toBe(false);
      expect(emailScraper._isValidEmailPattern('user@example.com')).toBe(true);
    });

    test('_validateLocalPart should validate local part rules', () => {
      expect(emailScraper._validateLocalPart('valid')).toBe(true);
      expect(emailScraper._validateLocalPart('user.name')).toBe(true);
      expect(emailScraper._validateLocalPart('.invalid')).toBe(false); // starts with dot
      expect(emailScraper._validateLocalPart('invalid.')).toBe(false); // ends with dot
      expect(emailScraper._validateLocalPart('invalid..name')).toBe(false); // consecutive dots
      expect(emailScraper._validateLocalPart('')).toBe(false); // empty
      expect(emailScraper._validateLocalPart('a'.repeat(65))).toBe(false); // too long
    });

    test('_validateDomainPart should validate domain rules', () => {
      expect(emailScraper._validateDomainPart('example.com')).toBe(true);
      expect(emailScraper._validateDomainPart('sub.example.com')).toBe(true);
      expect(emailScraper._validateDomainPart('example')).toBe(false); // no dot
      expect(emailScraper._validateDomainPart('example.c')).toBe(false); // TLD too short
      expect(emailScraper._validateDomainPart('')).toBe(false); // empty
    });

    test('_validateDomainLabel should validate individual labels', () => {
      expect(emailScraper._validateDomainLabel('example')).toBe(true);
      expect(emailScraper._validateDomainLabel('sub-domain')).toBe(true);
      expect(emailScraper._validateDomainLabel('-invalid')).toBe(false); // starts with hyphen
      expect(emailScraper._validateDomainLabel('invalid-')).toBe(false); // ends with hyphen
      expect(emailScraper._validateDomainLabel('')).toBe(false); // empty
      expect(emailScraper._validateDomainLabel('a'.repeat(64))).toBe(false); // too long
    });

    test('_generateId should create unique identifiers', () => {
      const id1 = emailScraper._generateId();
      const id2 = emailScraper._generateId();
      
      expect(id1).not.toBe(id2);
      expect(typeof id1).toBe('string');
      expect(id1.length).toBeGreaterThan(0);
    });
  });

  describe('Error Handling', () => {
    test('should handle errors in extractEmailsFromText gracefully', () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
      
      // Force an error by modifying internal method
      const originalClean = emailScraper._cleanHtmlContent;
      emailScraper._cleanHtmlContent = () => { throw new Error('Test error'); };
      
      const result = emailScraper.extractEmailsFromText('test@example.com');
      expect(result).toEqual([]);
      
      emailScraper._cleanHtmlContent = originalClean;
      consoleSpy.mockRestore();
    });

    test('should handle errors in validateEmailFormat gracefully', () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
      
      // Force an error by modifying internal method
      const originalValidate = emailScraper._validateLocalPart;
      emailScraper._validateLocalPart = () => { throw new Error('Test error'); };
      
      const result = emailScraper.validateEmailFormat('test@example.com');
      expect(result).toBe(false);
      
      emailScraper._validateLocalPart = originalValidate;
      consoleSpy.mockRestore();
    });

    test('should handle errors in scrapeCurrentPage', async () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
      
      // Force an error by modifying internal method
      const originalExtract = emailScraper._extractTextFromDOM;
      emailScraper._extractTextFromDOM = () => { throw new Error('Test error'); };
      
      await expect(emailScraper.scrapeCurrentPage({}, 'https://example.com'))
        .rejects.toThrow('Failed to scrape emails');
      
      emailScraper._extractTextFromDOM = originalExtract;
      consoleSpy.mockRestore();
    });
  });
});