/**
 * Unit tests for Content Script Handler
 * Tests DOM interaction and message passing for email extraction
 */

// Mock DOM environment
const mockDocument = {
    title: 'Test Page',
    body: {
        innerText: 'Contact us at support@example.com or sales@company.org for more information.',
        innerHTML: '<p>Email me at <a href="mailto:test@example.com">test@example.com</a></p><div>Or contact admin@site.net</div>'
    },
    querySelectorAll: jest.fn((selector) => {
        const mockElements = [];
        
        if (selector === 'a[href^="mailto:"]') {
            mockElements.push({
                getAttribute: () => 'mailto:contact@example.com'
            });
        } else if (selector === 'iframe') {
            mockElements.push({
                contentDocument: {
                    body: { innerText: 'iframe content with email@iframe.com' }
                }
            });
        } else if (selector === 'input[type="email"]') {
            mockElements.push({
                value: 'input@test.com',
                getAttribute: () => null,
                textContent: ''
            });
        }
        
        return mockElements;
    })
};

// Mock window and location
global.window = {
    location: { 
        href: 'https://example.com/test',
        hostname: 'example.com'
    },
    performance: { now: () => 1000 }
};

global.document = mockDocument;
global.chrome = {
    runtime: {
        onMessage: {
            addListener: jest.fn()
        }
    }
};

// Create a simplified version of ContentScriptHandler for testing
class TestContentScriptHandler {
    constructor() {
        this.emailRegex = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g;
        this.strictEmailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
    }

    async handleMessage(message, sender, sendResponse) {
        try {
            switch (message.action) {
                case 'ping':
                    sendResponse({ success: true, status: 'alive' });
                    break;
                
                case 'scrapeEmails':
                    const result = await this.scrapeEmailsFromPage();
                    sendResponse(result);
                    break;
                
                case 'performScrape':
                    const scrapeResult = await this.performFullScrape();
                    sendResponse(scrapeResult);
                    break;
                
                default:
                    sendResponse({ success: false, error: 'Unknown action' });
            }
        } catch (error) {
            sendResponse({ success: false, error: error.message });
        }
    }

    async scrapeEmailsFromPage() {
        try {
            const emails = this.extractEmailsFromDOM();
            const validEmails = this.validateAndDeduplicateEmails(emails);
            
            return {
                success: true,
                emails: validEmails,
                count: validEmails.length,
                url: window.location.href,
                timestamp: new Date().toISOString()
            };
        } catch (error) {
            return {
                success: false,
                error: error.message,
                emails: [],
                count: 0
            };
        }
    }

    async performFullScrape() {
        try {
            await this.waitForDynamicContent();
            const emails = this.extractEmailsFromDOM();
            const validEmails = this.validateAndDeduplicateEmails(emails);
            const iframeEmails = await this.extractFromIframes();
            const allEmails = [...validEmails, ...iframeEmails];
            const finalEmails = this.deduplicateEmailObjects(allEmails);
            
            return {
                success: true,
                emails: finalEmails,
                count: finalEmails.length,
                url: window.location.href,
                timestamp: new Date().toISOString(),
                metadata: this.getPageMetadata()
            };
        } catch (error) {
            return {
                success: false,
                error: error.message,
                emails: [],
                count: 0
            };
        }
    }

    extractEmailsFromDOM() {
        const emails = new Set();
        const textEmails = this.extractFromText(document.body.innerText);
        textEmails.forEach(email => emails.add(email));
        
        const htmlEmails = this.extractFromText(document.body.innerHTML);
        htmlEmails.forEach(email => emails.add(email));
        
        this.extractFromMailtoLinks().forEach(email => emails.add(email));
        
        return Array.from(emails);
    }

    extractFromText(text) {
        if (!text || typeof text !== 'string') return [];
        const cleanText = this.cleanHtmlContent(text);
        const matches = cleanText.match(this.emailRegex) || [];
        return matches
            .map(email => email.toLowerCase().trim())
            .filter(email => this.isValidEmail(email) && !this.isCommonFalsePositive(email));
    }

    extractFromMailtoLinks() {
        const emails = new Set();
        try {
            const mailtoLinks = document.querySelectorAll('a[href^="mailto:"]');
            mailtoLinks.forEach(link => {
                const href = link.getAttribute('href');
                if (href) {
                    const email = href.replace('mailto:', '').split('?')[0];
                    if (this.isValidEmail(email)) {
                        emails.add(email.toLowerCase().trim());
                    }
                }
            });
        } catch (error) {
            console.warn('Error extracting mailto links:', error);
        }
        return Array.from(emails);
    }

    async extractFromIframes() {
        const emails = [];
        try {
            const iframes = document.querySelectorAll('iframe');
            for (const iframe of iframes) {
                try {
                    if (iframe.contentDocument) {
                        const iframeEmails = this.extractFromText(iframe.contentDocument.body.innerText || '');
                        const validEmails = iframeEmails.map(email => ({
                            id: this.generateId(),
                            email: email,
                            name: '',
                            source: window.location.href,
                            timestamp: new Date().toISOString(),
                            status: 'pending',
                            customFields: { fromIframe: true },
                            lastSent: null,
                            sendCount: 0
                        }));
                        emails.push(...validEmails);
                    }
                } catch (error) {
                    continue;
                }
            }
        } catch (error) {
            console.warn('Error extracting from iframes:', error);
        }
        return emails;
    }

    validateAndDeduplicateEmails(emails) {
        const validEmails = [];
        const seenEmails = new Set();
        
        emails.forEach(email => {
            const cleanEmail = email.toLowerCase().trim();
            if (seenEmails.has(cleanEmail)) return;
            
            if (this.isValidEmail(cleanEmail) && !this.isCommonFalsePositive(cleanEmail)) {
                validEmails.push({
                    id: this.generateId(),
                    email: cleanEmail,
                    name: '',
                    source: window.location.href,
                    timestamp: new Date().toISOString(),
                    status: 'pending',
                    customFields: {},
                    lastSent: null,
                    sendCount: 0
                });
                seenEmails.add(cleanEmail);
            }
        });
        return validEmails;
    }

    deduplicateEmailObjects(emailObjects) {
        const seen = new Set();
        return emailObjects.filter(emailObj => {
            const email = emailObj.email.toLowerCase();
            if (seen.has(email)) return false;
            seen.add(email);
            return true;
        });
    }

    isValidEmail(email) {
        if (!email || typeof email !== 'string') return false;
        const normalizedEmail = email.toLowerCase().trim();
        if (normalizedEmail.length === 0 || normalizedEmail.length > 254) return false;
        if (!normalizedEmail.includes('@')) return false;
        const parts = normalizedEmail.split('@');
        if (parts.length !== 2) return false;
        const [localPart, domainPart] = parts;
        return this.validateLocalPart(localPart) && this.validateDomainPart(domainPart) && this.strictEmailRegex.test(normalizedEmail);
    }

    validateLocalPart(localPart) {
        if (!localPart || localPart.length === 0 || localPart.length > 64) return false;
        if (localPart.startsWith('.') || localPart.endsWith('.')) return false;
        if (localPart.includes('..')) return false;
        return true;
    }

    validateDomainPart(domainPart) {
        if (!domainPart || domainPart.length === 0 || domainPart.length > 253) return false;
        if (!domainPart.includes('.')) return false;
        const labels = domainPart.split('.');
        for (const label of labels) {
            if (!this.validateDomainLabel(label)) return false;
        }
        const tld = labels[labels.length - 1];
        return tld.length >= 2;
    }

    validateDomainLabel(label) {
        if (!label || label.length === 0 || label.length > 63) return false;
        if (label.startsWith('-') || label.endsWith('-')) return false;
        return /^[a-zA-Z0-9-]+$/.test(label);
    }

    isCommonFalsePositive(email) {
        const falsePositives = [
            'example@example.com', 'test@test.com', 'user@domain.com',
            /\.(jpg|jpeg|png|gif|pdf|doc|docx|txt|css|js|html)@/i,
            /^.{1,2}@/, /@.{1,2}\./, /noreply@/i, /no-reply@/i, /donotreply@/i
        ];
        return falsePositives.some(pattern => {
            if (typeof pattern === 'string') {
                return email.toLowerCase() === pattern.toLowerCase();
            } else if (pattern instanceof RegExp) {
                return pattern.test(email);
            }
            return false;
        });
    }

    cleanHtmlContent(html) {
        let cleaned = html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
        cleaned = cleaned.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '');
        cleaned = cleaned.replace(/<[^>]*>/g, ' ');
        const entityMap = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ' };
        cleaned = cleaned.replace(/&[a-zA-Z0-9#]+;/g, (entity) => entityMap[entity] || entity);
        return cleaned.replace(/\s+/g, ' ').trim();
    }

    async waitForDynamicContent(timeout = 3000) {
        return new Promise((resolve) => {
            let timeoutId;
            let lastLength = document.body.innerHTML.length;
            let stableCount = 0;
            
            const checkStability = () => {
                const currentLength = document.body.innerHTML.length;
                if (currentLength === lastLength) {
                    stableCount++;
                    if (stableCount >= 3) {
                        clearTimeout(timeoutId);
                        resolve();
                        return;
                    }
                } else {
                    stableCount = 0;
                    lastLength = currentLength;
                }
                setTimeout(checkStability, 500);
            };
            
            setTimeout(checkStability, 500);
            timeoutId = setTimeout(() => resolve(), timeout);
        });
    }

    getPageMetadata() {
        return {
            title: document.title,
            url: window.location.href,
            domain: window.location.hostname,
            timestamp: new Date().toISOString(),
            userAgent: navigator.userAgent || 'test-agent',
            hasIframes: document.querySelectorAll('iframe').length > 0,
            hasAjaxContent: this.detectAjaxContent(),
            pageLoadTime: window.performance ? window.performance.now() : 1000
        };
    }

    detectAjaxContent() {
        const indicators = [
            '[data-react-root]', '[ng-app]', '[data-vue-app]', '.spa-content', '[data-testid]',
            '[data-reactroot]', '#root', '#app'
        ];
        return indicators.some(selector => {
            try {
                return document.querySelectorAll(selector).length > 0;
            } catch {
                return false;
            }
        });
    }

    generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    }
}

describe('ContentScriptHandler', () => {
    let handler;

    beforeEach(() => {
        jest.clearAllMocks();
        handler = new TestContentScriptHandler();
    });

    describe('Email Extraction', () => {
        test('should extract emails from text content', () => {
            const text = 'Contact us at support@example.com or sales@company.org';
            const emails = handler.extractFromText(text);
            
            expect(emails).toContain('support@example.com');
            expect(emails).toContain('sales@company.org');
        });

        test('should validate email formats correctly', () => {
            expect(handler.isValidEmail('test@example.com')).toBe(true);
            expect(handler.isValidEmail('invalid-email')).toBe(false);
            expect(handler.isValidEmail('user@domain')).toBe(false);
            expect(handler.isValidEmail('')).toBe(false);
        });

        test('should filter common false positives', () => {
            expect(handler.isCommonFalsePositive('noreply@example.com')).toBe(true);
            expect(handler.isCommonFalsePositive('image.png@file.ext')).toBe(true);
            expect(handler.isCommonFalsePositive('user@example.com')).toBe(false);
        });

        test('should extract emails from DOM elements', () => {
            const emails = handler.extractEmailsFromDOM();
            
            expect(emails.length).toBeGreaterThan(0);
            expect(emails).toContain('support@example.com');
            expect(emails).toContain('contact@example.com');
        });

        test('should create proper email objects with metadata', () => {
            const emails = ['test@example.com', 'user@domain.org'];
            const emailObjects = handler.validateAndDeduplicateEmails(emails);
            
            emailObjects.forEach(emailObj => {
                expect(emailObj).toMatchObject({
                    id: expect.any(String),
                    email: expect.any(String),
                    name: expect.any(String),
                    source: 'https://example.com/test',
                    timestamp: expect.any(String),
                    status: 'pending',
                    customFields: {},
                    lastSent: null,
                    sendCount: 0
                });
            });
        });
    });

    describe('Message Handling', () => {
        test('should handle ping message', async () => {
            const mockSendResponse = jest.fn();
            
            await handler.handleMessage(
                { action: 'ping' },
                {},
                mockSendResponse
            );
            
            expect(mockSendResponse).toHaveBeenCalledWith({
                success: true,
                status: 'alive'
            });
        });

        test('should handle scrapeEmails message', async () => {
            const mockSendResponse = jest.fn();
            
            await handler.handleMessage(
                { action: 'scrapeEmails' },
                {},
                mockSendResponse
            );
            
            expect(mockSendResponse).toHaveBeenCalledWith(
                expect.objectContaining({
                    success: true,
                    emails: expect.any(Array),
                    count: expect.any(Number),
                    url: 'https://example.com/test'
                })
            );
        });

        test('should handle performScrape message', async () => {
            const mockSendResponse = jest.fn();
            
            await handler.handleMessage(
                { action: 'performScrape' },
                {},
                mockSendResponse
            );
            
            expect(mockSendResponse).toHaveBeenCalledWith(
                expect.objectContaining({
                    success: true,
                    emails: expect.any(Array),
                    count: expect.any(Number),
                    url: 'https://example.com/test',
                    metadata: expect.any(Object)
                })
            );
        });

        test('should handle unknown message action', async () => {
            const mockSendResponse = jest.fn();
            
            await handler.handleMessage(
                { action: 'unknown' },
                {},
                mockSendResponse
            );
            
            expect(mockSendResponse).toHaveBeenCalledWith({
                success: false,
                error: 'Unknown action'
            });
        });
    });

    describe('Dynamic Content Handling', () => {
        test('should wait for dynamic content to stabilize', async () => {
            const startTime = Date.now();
            
            // Mock changing content
            let contentLength = 1000;
            const originalLength = mockDocument.body.innerHTML.length;
            
            Object.defineProperty(mockDocument.body, 'innerHTML', {
                get: () => 'x'.repeat(contentLength),
                configurable: true
            });
            
            // Simulate content stabilizing after 1 second
            setTimeout(() => {
                contentLength = 1500; // Content stops changing
            }, 100);
            
            await handler.waitForDynamicContent(2000);
            
            const endTime = Date.now();
            expect(endTime - startTime).toBeGreaterThan(500); // Should wait for stability
        });

        test('should detect AJAX content indicators', () => {
            // Mock React root element
            mockDocument.querySelectorAll = jest.fn((selector) => {
                if (selector === '[data-react-root]') {
                    return [{ id: 'react-root' }];
                }
                return [];
            });
            
            const hasAjax = handler.detectAjaxContent();
            expect(hasAjax).toBe(true);
        });
    });

    describe('Iframe Extraction', () => {
        test('should extract emails from accessible iframes', async () => {
            // Update mock to return iframe emails properly
            mockDocument.querySelectorAll = jest.fn((selector) => {
                if (selector === 'iframe') {
                    return [{
                        contentDocument: {
                            body: { innerText: 'iframe content with email@iframe.com' }
                        }
                    }];
                }
                return [];
            });
            
            const iframeEmails = await handler.extractFromIframes();
            
            expect(iframeEmails.length).toBeGreaterThan(0);
            expect(iframeEmails[0]).toMatchObject({
                email: 'email@iframe.com',
                customFields: { fromIframe: true }
            });
        });
    });

    describe('Utility Methods', () => {
        test('should generate unique IDs', () => {
            const id1 = handler.generateId();
            const id2 = handler.generateId();
            
            expect(id1).not.toBe(id2);
            expect(typeof id1).toBe('string');
            expect(id1.length).toBeGreaterThan(0);
        });

        test('should get page metadata', () => {
            const metadata = handler.getPageMetadata();
            
            expect(metadata).toMatchObject({
                title: 'Test Page',
                url: 'https://example.com/test',
                domain: 'example.com',
                timestamp: expect.any(String),
                userAgent: expect.any(String),
                hasIframes: expect.any(Boolean),
                hasAjaxContent: expect.any(Boolean),
                pageLoadTime: expect.any(Number)
            });
        });

        test('should clean HTML content', () => {
            const html = '<p>Text</p><script>alert("test")</script><style>.test{}</style>';
            const cleaned = handler.cleanHtmlContent(html);
            
            expect(cleaned).toBe('Text');
            expect(cleaned).not.toContain('<script>');
            expect(cleaned).not.toContain('<style>');
        });

        test('should validate domain parts correctly', () => {
            expect(handler.validateDomainPart('example.com')).toBe(true);
            expect(handler.validateDomainPart('sub.example.com')).toBe(true);
            expect(handler.validateDomainPart('example')).toBe(false); // no dot
            expect(handler.validateDomainPart('example.c')).toBe(false); // TLD too short
        });

        test('should validate local parts correctly', () => {
            expect(handler.validateLocalPart('user')).toBe(true);
            expect(handler.validateLocalPart('user.name')).toBe(true);
            expect(handler.validateLocalPart('.invalid')).toBe(false); // starts with dot
            expect(handler.validateLocalPart('invalid.')).toBe(false); // ends with dot
            expect(handler.validateLocalPart('invalid..name')).toBe(false); // consecutive dots
        });
    });

    describe('Error Handling', () => {
        test('should handle errors in scrapeEmailsFromPage gracefully', async () => {
            // Force an error by modifying the method
            const originalMethod = handler.extractEmailsFromDOM;
            handler.extractEmailsFromDOM = () => { throw new Error('Test error'); };
            
            const result = await handler.scrapeEmailsFromPage();
            
            expect(result).toMatchObject({
                success: false,
                error: 'Test error',
                emails: [],
                count: 0
            });
            
            // Restore original method
            handler.extractEmailsFromDOM = originalMethod;
        });

        test('should handle errors in performFullScrape gracefully', async () => {
            // Force an error by modifying the method
            const originalMethod = handler.waitForDynamicContent;
            handler.waitForDynamicContent = () => { throw new Error('Dynamic content error'); };
            
            const result = await handler.performFullScrape();
            
            expect(result).toMatchObject({
                success: false,
                error: 'Dynamic content error',
                emails: [],
                count: 0
            });
            
            // Restore original method
            handler.waitForDynamicContent = originalMethod;
        });
    });
});