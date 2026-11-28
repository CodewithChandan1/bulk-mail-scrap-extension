// BulkMail Pro - Content Script
// Handles DOM interaction and message passing for email extraction

if (!window.bulkMailProInjected) {
    window.bulkMailProInjected = true;

class ContentScriptHandler {
    constructor() {
        this.emailRegex = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g;
        this.strictEmailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
        this.init();
    }

    init() {
        this.setupMessageListener();
        this.setupCopyListener();
        this.setupSelectionListener();
        this.injectFloatingStyles();
        console.log('BulkMail Pro content script loaded on:', window.location.href);
    }

    setupSelectionListener() {
        // Use debounce to avoid showing/moving button too often during selection
        let timeout;
        document.addEventListener('mouseup', () => {
            clearTimeout(timeout);
            timeout = setTimeout(() => this.handleSelectionChange(), 100);
        });

        // Hide button when starting a new selection
        document.addEventListener('mousedown', (e) => {
            if (this.floatingBtn && !this.floatingBtn.contains(e.target)) {
                this.hideFloatingButton();
            }
        });
    }

    handleSelectionChange() {
        try {
            const selection = window.getSelection();
            const selectedText = selection.toString().trim();

            if (!selectedText) {
                this.hideFloatingButton();
                return;
            }

            const emails = this.extractFromText(selectedText);
            if (emails && emails.length > 0) {
                console.log(`Selection contains ${emails.length} emails, showing button...`);
                const range = selection.getRangeAt(0);
                const rect = range.getBoundingClientRect();
                this.showFloatingButton(rect, emails);
            } else {
                this.hideFloatingButton();
            }
        } catch (error) {
            console.debug('Selection change error (expected in some contexts):', error);
        }
    }

    showFloatingButton(rect, emails) {
        if (!this.shadowHost) {
            this.shadowHost = document.createElement('div');
            this.shadowHost.id = 'bulkmail-pro-shadow-host';
            this.shadowHost.style.cssText = 'position: fixed; top: 20px; right: 20px; z-index: 2147483647; width: auto; height: auto; pointer-events: none;';
            document.documentElement.appendChild(this.shadowHost);
            this.shadow = this.shadowHost.attachShadow({ mode: 'open' });
        }

        if (!this.floatingBtn) {
            this.floatingBtn = document.createElement('div');
            this.floatingBtn.className = 'bulkmail-floating-btn';
            
            // Add Styles inside Shadow DOM for total isolation
            const style = document.createElement('style');
            style.textContent = `
                .bulkmail-floating-btn {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    padding: 8px 16px;
                    background: rgba(255, 255, 255, 0.95);
                    backdrop-filter: blur(8px);
                    border: 1px solid rgba(102, 126, 234, 0.3);
                    border-radius: 50px;
                    box-shadow: 0 4px 15px rgba(0, 0, 0, 0.15);
                    cursor: pointer;
                    transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
                    pointer-events: auto !important;
                    user-select: none;
                    text-align: center;
                    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                    visibility: hidden;
                    opacity: 0;
                    transform: translateY(-10px);
                }
                .bulkmail-floating-btn.visible {
                    visibility: visible;
                    opacity: 1;
                    transform: translateY(0);
                }
                .bulkmail-floating-btn:hover {
                    transform: scale(1.05);
                    background: #fff;
                    box-shadow: 0 6px 20px rgba(102, 126, 234, 0.25);
                }
                .bulkmail-floating-btn.success {
                    background: #f0fdf4;
                    border-color: #4ade80;
                }
                .bm-icon { font-size: 18px; line-height: 1; }
                .bm-text { font-size: 14px; font-weight: 600; color: #1e293b; line-height: 1; }
            `;
            this.shadow.appendChild(style);
            this.shadow.appendChild(this.floatingBtn);
        }

        this.floatingBtn.innerHTML = `
            <span class="bm-icon">📧</span>
            <span class="bm-text">Scrape ${emails.length} Emails</span>
        `;

        this.floatingBtn.onclick = (e) => {
            console.log('[BulkMail-CS] Shadow-Button clicked!');
            e.preventDefault();
            e.stopPropagation();
            this.sendAutoScrapeMessage(emails);
            this.animateSuccess();
        };

        this.floatingBtn.classList.add('visible');
    }

    animateSuccess() {
        if (!this.floatingBtn) return;
        this.floatingBtn.innerHTML = '<span class="bm-icon">✅</span><span class="bm-text">Emails Added!</span>';
        this.floatingBtn.classList.add('success');
        setTimeout(() => this.hideFloatingButton(), 2000);
    }

    hideFloatingButton() {
        if (this.floatingBtn) {
            this.floatingBtn.classList.remove('visible');
            this.floatingBtn.classList.remove('success');
            // Clean up text for next time
            setTimeout(() => {
                if (this.floatingBtn && !this.floatingBtn.classList.contains('visible')) {
                    this.floatingBtn.innerHTML = '<span class="bm-icon">📧</span><span class="bm-text">Scrape</span>';
                }
            }, 300);
        }
    }

    injectFloatingStyles() {
        const style = document.createElement('style');
        style.id = 'bulkmail-floating-styles';
        style.textContent = `
            .bulkmail-floating-btn {
                position: fixed !important;
                z-index: 2147483647 !important;
                display: flex !important;
                visibility: visible !important;
                align-items: center !important;
                gap: 8px !important;
                padding: 6px 14px !important;
                background: rgba(43, 45, 66, 0.98) !important;
                backdrop-filter: blur(10px) !important;
                -webkit-backdrop-filter: blur(10px) !important;
                border: 2px solid rgba(255, 255, 255, 0.4) !important;
                border-radius: 20px !important;
                color: #ffffff !important;
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
                font-size: 13px !important;
                font-weight: 700 !important;
                cursor: pointer !important;
                box-shadow: 0 8px 24px rgba(0, 0, 0, 0.6) !important;
                opacity: 0 !important;
                transform: translateY(10px) scale(0.9) !important;
                transition: all 0.25s cubic-bezier(0.175, 0.885, 0.32, 1.275) !important;
                pointer-events: none !important;
                user-select: none !important;
                line-height: 1 !important;
            }

            .bulkmail-floating-btn.visible {
                opacity: 1 !important;
                transform: translateY(0) scale(1) !important;
                pointer-events: auto !important;
            }

            .bulkmail-floating-btn:hover {
                transform: translateY(-2px) scale(1.05);
                background: rgba(43, 45, 66, 0.95);
                box-shadow: 0 6px 20px rgba(0, 0, 0, 0.4);
            }

            .bulkmail-floating-btn:active {
                transform: scale(0.95);
            }

            .bulkmail-floating-btn.success {
                background: rgba(16, 185, 129, 0.9);
                border-color: rgba(255, 255, 255, 0.4);
            }

            .bulkmail-floating-btn .bm-icon {
                font-size: 14px;
            }
        `;
        document.head.appendChild(style);
    }

    setupCopyListener() {
        document.addEventListener('copy', (e) => {
            try {
                const selection = window.getSelection().toString();
                if (selection) {
                    this.processAutoScrape(selection, e);
                }
            } catch (error) {
                console.error('Error in copy listener:', error);
            }
        });
    }

    processAutoScrape(text, event = null) {
        const emails = this.extractFromText(text);
        if (emails && emails.length > 0) {
            console.log(`Auto-detected ${emails.length} emails in text`);
            
            // If we have an event (like copy), try to show the button as confirmation
            if (event) {
                this.showFloatingButtonAtEvent(event, emails);
            }

            this.sendAutoScrapeMessage(emails);
        }
    }

    sendAutoScrapeMessage(emails) {
        if (!emails || emails.length === 0) {
            console.warn('[BulkMail-CS] No emails to send.');
            return;
        }

        console.log(`[BulkMail-CS] Sending ${emails.length} emails to background...`);

        chrome.runtime.sendMessage({
            action: 'autoScrapeEmails',
            emails: emails.map(email => ({
                email: typeof email === 'string' ? email : email.email,
                source: window.location.href,
                timestamp: new Date().toISOString()
            }))
        }).then(response => {
            console.log('[BulkMail-CS] Background response:', response);
        }).catch(err => {
            console.error('[BulkMail-CS] Messaging error:', err);
        });
    }

    showFloatingButtonAtEvent(e, emails) {
        // Robust null check for event to prevent runtime crashes
        if (!e) return;
        
        let rect = null;
        const selection = window.getSelection();
        if (selection && selection.rangeCount > 0) {
            rect = selection.getRangeAt(0).getBoundingClientRect();
        } else if (e.target && e.target instanceof Element) {
            rect = e.target.getBoundingClientRect();
        }

        // Even if we can't find a rect, show it in the top-right anyway
        this.showFloatingButton(rect || { top: 20, left: 0, width: 0, height: 0 }, emails);
    }

    setupMessageListener() {
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            this.handleMessage(message, sender, sendResponse);
            return true; // Keep message channel open for async responses
        });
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
                
                case 'performScrapeWithProgress':
                    const progressScrapeResult = await this.performScrapeWithProgress();
                    sendResponse(progressScrapeResult);
                    break;
                
                case 'getPageContent':
                    const pageContent = this.getPageContent();
                    sendResponse({ success: true, content: pageContent });
                    break;
                
                case 'performScrape':
                    const scrapeResult = await this.performFullScrape();
                    sendResponse(scrapeResult);
                    break;
                
                case 'getPageInfo':
                    const pageInfo = this.getPageMetadata();
                    sendResponse({ success: true, pageInfo });
                    break;
                
                case 'highlightEmails':
                    const highlightResult = this.highlightEmailsOnPage(message.emails || []);
                    sendResponse({ success: true, highlighted: highlightResult });
                    break;
                
                case 'clearHighlights':
                    this.clearEmailHighlights();
                    sendResponse({ success: true, message: 'Highlights cleared' });
                    break;
                
                case 'checkScrapingCapability':
                    const capability = this.checkScrapingCapability();
                    sendResponse({ success: true, capability });
                    break;
                
                default:
                    console.warn('Unknown message action:', message.action);
                    sendResponse({ success: false, error: 'Unknown action' });
            }
        } catch (error) {
            console.error('Error handling message in content script:', error);
            sendResponse({ success: false, error: error.message });
        }
    }

    async scrapeEmailsFromPage() {
        try {
            // Extract emails from the current page DOM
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
            console.error('Error scraping emails:', error);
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
            // Wait for any dynamic content to load
            await this.waitForDynamicContent();
            
            // Extract emails from DOM
            const emails = this.extractEmailsFromDOM();
            const validEmails = this.validateAndDeduplicateEmails(emails);
            
            // Also try to extract from any accessible iframes
            const iframeEmails = await this.extractFromIframes();
            
            // Combine and deduplicate all emails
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
            console.error('Error performing full scrape:', error);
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
        
        // Extract from text content
        const textEmails = this.extractFromText(document.body.innerText);
        textEmails.forEach(email => emails.add(email));
        
        // Extract from HTML content (for emails in attributes, etc.)
        const htmlEmails = this.extractFromText(document.body.innerHTML);
        htmlEmails.forEach(email => emails.add(email));
        
        // Extract from specific elements that commonly contain emails
        this.extractFromSpecificElements().forEach(email => emails.add(email));
        
        // Extract from mailto links
        this.extractFromMailtoLinks().forEach(email => emails.add(email));
        
        return Array.from(emails);
    }

    extractFromText(text) {
        if (!text || typeof text !== 'string') {
            return [];
        }

        // Clean HTML content
        const cleanText = this.cleanHtmlContent(text);
        
        // Extract potential email addresses using regex
        const matches = cleanText.match(this.emailRegex) || [];
        
        // Filter and validate emails
        return matches
            .map(email => email.toLowerCase().trim())
            .filter(email => this.isValidEmail(email) && !this.isCommonFalsePositive(email));
    }

    extractFromSpecificElements() {
        const emails = new Set();
        const selectors = [
            'a[href*="@"]',
            '[data-email]',
            '.email',
            '.contact-email',
            '.e-mail',
            '[class*="email"]',
            '[id*="email"]',
            'input[type="email"]',
            'textarea[name*="email"]'
        ];

        selectors.forEach(selector => {
            try {
                const elements = document.querySelectorAll(selector);
                elements.forEach(element => {
                    // Check href attribute
                    const href = element.getAttribute('href');
                    if (href && href.includes('@')) {
                        const email = href.replace('mailto:', '').split('?')[0];
                        if (this.isValidEmail(email)) {
                            emails.add(email.toLowerCase().trim());
                        }
                    }
                    
                    // Check data attributes
                    const dataEmail = element.getAttribute('data-email');
                    if (dataEmail && this.isValidEmail(dataEmail)) {
                        emails.add(dataEmail.toLowerCase().trim());
                    }
                    
                    // Check value for input elements
                    const value = element.value;
                    if (value && this.isValidEmail(value)) {
                        emails.add(value.toLowerCase().trim());
                    }
                    
                    // Check text content
                    const textEmails = this.extractFromText(element.textContent || '');
                    textEmails.forEach(email => emails.add(email));
                });
            } catch (error) {
                console.warn('Error extracting from selector:', selector, error);
            }
        });

        return Array.from(emails);
    }

    extractFromMailtoLinks() {
        const emails = new Set();
        
        try {
            const mailtoLinks = document.querySelectorAll('a[href^="mailto:"]');
            mailtoLinks.forEach(link => {
                const href = link.getAttribute('href');
                if (href) {
                    const email = href.replace('mailto:', '').split('?')[0]; // Remove query parameters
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
                    // Only try to access same-origin iframes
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
                    // Cross-origin iframe, skip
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
            
            // Skip if already seen
            if (seenEmails.has(cleanEmail)) {
                return;
            }
            
            // Validate email format
            if (this.isValidEmail(cleanEmail) && !this.isCommonFalsePositive(cleanEmail)) {
                validEmails.push({
                    id: this.generateId(),
                    email: cleanEmail,
                    name: this.extractNameFromContext(cleanEmail),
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
            if (seen.has(email)) {
                return false;
            }
            seen.add(email);
            return true;
        });
    }

    isValidEmail(email) {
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
        if (!this.validateLocalPart(localPart)) {
            return false;
        }

        // Validate domain part (after @)
        if (!this.validateDomainPart(domainPart)) {
            return false;
        }

        // Final strict regex validation
        return this.strictEmailRegex.test(normalizedEmail);
    }

    validateLocalPart(localPart) {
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

    validateDomainPart(domainPart) {
        if (!domainPart || domainPart.length === 0 || domainPart.length > 253) {
            return false;
        }

        // Must contain at least one dot
        if (!domainPart.includes('.')) {
            return false;
        }

        // Split into labels
        const labels = domainPart.split('.');
        
        // Each label must be valid
        for (const label of labels) {
            if (!this.validateDomainLabel(label)) {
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

    validateDomainLabel(label) {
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

    isCommonFalsePositive(email) {
        const falsePositives = [
            // Common placeholder emails
            'example@example.com',
            'test@test.com',
            'user@domain.com',
            'email@example.com',
            'name@example.com',
            'your@email.com',
            'info@example.com',
            
            // Common file extensions that might be mistaken for emails
            /\.(jpg|jpeg|png|gif|pdf|doc|docx|txt|css|js|html)@/i,
            
            // Very short or suspicious patterns
            /^.{1,2}@/,
            /@.{1,2}\./,
            
            // Common spam patterns
            /noreply@/i,
            /no-reply@/i,
            /donotreply@/i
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

    extractNameFromContext(email) {
        // Try to find a name associated with this email in the page context
        try {
            const emailElements = document.querySelectorAll('*');
            for (const element of emailElements) {
                const text = element.textContent || '';
                if (text.includes(email)) {
                    // Look for name patterns near the email
                    const nameMatch = text.match(new RegExp(`([A-Z][a-z]+ [A-Z][a-z]+).*${email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i'));
                    if (nameMatch) {
                        return nameMatch[1].trim();
                    }
                }
            }
        } catch (error) {
            console.warn('Error extracting name from context:', error);
        }
        
        return '';
    }

    cleanHtmlContent(html) {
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

    async waitForDynamicContent(timeout = 3000) {
        return new Promise((resolve) => {
            let timeoutId;
            let lastLength = document.body.innerHTML.length;
            let stableCount = 0;
            
            const checkStability = () => {
                const currentLength = document.body.innerHTML.length;
                if (currentLength === lastLength) {
                    stableCount++;
                    if (stableCount >= 3) { // Content stable for 3 checks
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
            
            // Start checking
            setTimeout(checkStability, 500);
            
            // Timeout fallback
            timeoutId = setTimeout(() => {
                resolve();
            }, timeout);
        });
    }

    // Utility method to get page metadata
    getPageMetadata() {
        return {
            title: document.title,
            url: window.location.href,
            domain: window.location.hostname,
            timestamp: new Date().toISOString(),
            userAgent: navigator.userAgent,
            hasIframes: document.querySelectorAll('iframe').length > 0,
            hasAjaxContent: this.detectAjaxContent(),
            pageLoadTime: performance.now()
        };
    }

    detectAjaxContent() {
        // Simple heuristics to detect if page might have AJAX content
        const indicators = [
            document.querySelector('[data-react-root]'), // React
            document.querySelector('[ng-app]'), // Angular
            document.querySelector('[data-vue-app]'), // Vue
            document.querySelector('.spa-content'), // Generic SPA
            document.querySelector('[data-testid]'), // Testing frameworks often indicate dynamic content
            document.querySelector('[data-reactroot]'), // React (alternative)
            document.querySelector('#root'), // Common React/Vue root
            document.querySelector('#app'), // Common Vue/other SPA root
        ];
        
        return indicators.some(indicator => indicator !== null);
    }

    generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substring(2);
    }
    
    // Enhanced communication methods
    
    highlightEmailsOnPage(emails) {
        try {
            // Clear existing highlights first
            this.clearEmailHighlights();
            
            if (!emails || emails.length === 0) return 0;
            
            // Create CSS for highlighting
            const style = document.createElement('style');
            style.id = 'bulkmail-pro-highlights';
            style.textContent = `
                .bulkmail-pro-highlight {
                    background-color: #ffeb3b !important;
                    border: 2px solid #ff9800 !important;
                    border-radius: 3px !important;
                    padding: 1px 2px !important;
                    font-weight: bold !important;
                    box-shadow: 0 0 3px rgba(255, 152, 0, 0.5) !important;
                }
            `;
            document.head.appendChild(style);
            
            let highlightedCount = 0;
            
            // Find and highlight emails in the DOM
            const walker = document.createTreeWalker(
                document.body,
                NodeFilter.SHOW_TEXT,
                null,
                false
            );
            
            const textNodes = [];
            let node;
            while (node = walker.nextNode()) {
                textNodes.push(node);
            }
            
            textNodes.forEach(textNode => {
                let text = textNode.textContent;
                let hasEmail = false;
                
                emails.forEach(email => {
                    const emailStr = typeof email === 'string' ? email : email.email;
                    if (text.includes(emailStr)) {
                        hasEmail = true;
                        text = text.replace(
                            new RegExp(emailStr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'),
                            `<span class="bulkmail-pro-highlight">${emailStr}</span>`
                        );
                        highlightedCount++;
                    }
                });
                
                if (hasEmail) {
                    const wrapper = document.createElement('span');
                    wrapper.innerHTML = text;
                    textNode.parentNode.replaceChild(wrapper, textNode);
                }
            });
            
            return highlightedCount;
        } catch (error) {
            console.error('Error highlighting emails:', error);
            return 0;
        }
    }
    
    clearEmailHighlights() {
        try {
            // Remove highlight styles
            const existingStyle = document.getElementById('bulkmail-pro-highlights');
            if (existingStyle) {
                existingStyle.remove();
            }
            
            // Remove highlight spans
            const highlights = document.querySelectorAll('.bulkmail-pro-highlight');
            highlights.forEach(highlight => {
                const parent = highlight.parentNode;
                if (parent) {
                    parent.replaceChild(document.createTextNode(highlight.textContent), highlight);
                    parent.normalize();
                }
            });
        } catch (error) {
            console.error('Error clearing highlights:', error);
        }
    }
    
    checkScrapingCapability() {
        try {
            const capability = {
                canScrape: true,
                pageType: this.detectPageType(),
                hasEmails: this.hasVisibleEmails(),
                isDynamic: this.detectAjaxContent(),
                hasIframes: document.querySelectorAll('iframe').length > 0,
                isSecure: window.location.protocol === 'https:',
                domain: window.location.hostname,
                estimatedEmailCount: this.estimateEmailCount(),
                warnings: []
            };
            
            // Add warnings based on page characteristics
            if (capability.isDynamic) {
                capability.warnings.push('Page has dynamic content - some emails may load after scraping');
            }
            
            if (capability.hasIframes) {
                capability.warnings.push('Page contains iframes - cross-origin content may not be accessible');
            }
            
            if (!capability.isSecure) {
                capability.warnings.push('Page is not served over HTTPS');
            }
            
            if (capability.estimatedEmailCount === 0) {
                capability.warnings.push('No email addresses detected on initial scan');
            }
            
            return capability;
        } catch (error) {
            console.error('Error checking scraping capability:', error);
            return {
                canScrape: false,
                error: error.message,
                warnings: ['Error occurred while checking page capability']
            };
        }
    }
    
    detectPageType() {
        const url = window.location.href.toLowerCase();
        const title = document.title.toLowerCase();
        
        if (url.includes('linkedin.com') || title.includes('linkedin')) {
            return 'linkedin';
        } else if (url.includes('github.com') || title.includes('github')) {
            return 'github';
        } else if (url.includes('twitter.com') || url.includes('x.com') || title.includes('twitter')) {
            return 'twitter';
        } else if (url.includes('facebook.com') || title.includes('facebook')) {
            return 'facebook';
        } else if (url.includes('contact') || title.includes('contact')) {
            return 'contact_page';
        } else if (url.includes('about') || title.includes('about')) {
            return 'about_page';
        } else if (url.includes('team') || title.includes('team')) {
            return 'team_page';
        } else {
            return 'general';
        }
    }
    
    hasVisibleEmails() {
        try {
            const quickScan = document.body.innerText.match(this.emailRegex);
            return quickScan && quickScan.length > 0;
        } catch (error) {
            return false;
        }
    }
    
    estimateEmailCount() {
        try {
            const quickScan = document.body.innerText.match(this.emailRegex);
            return quickScan ? quickScan.length : 0;
        } catch (error) {
            return 0;
        }
    }
    
    // Cross-tab communication support
    notifyBackgroundOfActivity(activity) {
        try {
            chrome.runtime.sendMessage({
                action: 'contentScriptActivity',
                activity: activity,
                url: window.location.href,
                timestamp: new Date().toISOString()
            }).catch(() => {
                // Background script might not be available, ignore error
            });
        } catch (error) {
            // Ignore messaging errors
        }
    }

    /**
     * Perform scraping with progress tracking support
     */
    async performScrapeWithProgress() {
        try {
            // Create EmailScraper instance if available
            let emailScraper = null;
            if (typeof EmailScraper !== 'undefined') {
                emailScraper = new EmailScraper();
                // Use the progress-enabled scraping method
                const result = await emailScraper.scrapeCurrentPageWithProgress();
                return result;
            } else {
                // Fallback to basic scraping without progress
                return await this.performFullScrape();
            }
        } catch (error) {
            console.error('Error in progress-enabled scraping:', error);
            // Fallback to basic scraping
            return await this.performFullScrape();
        }
    }

    /**
     * Get page content for external scraping
     */
    getPageContent() {
        try {
            return this.extractTextFromDOM();
        } catch (error) {
            console.error('Error getting page content:', error);
            return '';
        }
    }
}

// Initialize the content script handler
const contentScriptHandler = new ContentScriptHandler();
}