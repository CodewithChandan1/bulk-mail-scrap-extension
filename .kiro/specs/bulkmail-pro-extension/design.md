# Design Document: BulkMail Pro Chrome Extension

## Overview

BulkMail Pro is a Chrome Extension built with Manifest V3 that enables users to scrape email addresses from web pages and send personalized bulk emails with resume attachments. The extension provides a streamlined three-tab interface for email collection, campaign management, and configuration.

### Key Features
- Email address scraping from web pages using content scripts
- CSV import/export for recipient list management
- Bulk email sending with EmailJS integration
- Resume attachment support (PDF, DOC, DOCX)
- Template-based email personalization
- Chrome storage for data persistence
- Manifest V3 compliant architecture

### Target Users
- Job seekers conducting email-based job applications
- Sales professionals building prospect lists
- Marketing professionals managing email campaigns
- Recruiters reaching out to candidates

## Architecture

### High-Level Architecture

The extension follows a modular architecture with clear separation of concerns:

```mermaid
graph TB
    subgraph "Chrome Extension"
        UI[User Interface - Popup]
        SW[Service Worker]
        CS[Content Scripts]
        
        subgraph "Core Modules"
            ES[Email Scraper]
            BS[Bulk Sender]
            CH[CSV Handler]
            TM[Template Manager]
            SM[Storage Manager]
        end
    end
    
    subgraph "External Services"
        EJS[EmailJS Service]
        CS_API[Chrome Storage API]
        FILE[File System API]
    end
    
    subgraph "Web Pages"
        WP[Target Web Pages]
    end
    
    UI --> SW
    SW --> ES
    SW --> BS
    SW --> CH
    SW --> TM
    SW --> SM
    
    CS --> WP
    ES --> CS
    
    BS --> EJS
    SM --> CS_API
    CH --> FILE
    
    SW -.-> CS
```

### Component Architecture

The extension is structured into distinct layers:

1. **Presentation Layer**: Popup UI with three tabs (Scrape, Send, Setup)
2. **Service Layer**: Background service worker handling business logic
3. **Data Layer**: Chrome storage for persistence and CSV file handling
4. **Integration Layer**: EmailJS service and content script communication

### Technology Stack

- **Frontend**: HTML5, CSS3, Vanilla JavaScript
- **Background Processing**: Service Worker (Manifest V3)
- **Data Storage**: Chrome Storage API (sync and local)
- **Email Service**: EmailJS
- **File Processing**: File API for CSV and attachment handling
- **Web Scraping**: Content Scripts with DOM parsing

## Components and Interfaces

### 1. User Interface Components

#### Popup Window (`popup.html`, `popup.js`, `popup.css`)
- **Purpose**: Main extension interface with three-tab navigation
- **Responsibilities**:
  - Tab management and navigation
  - User input handling
  - Status display and progress indicators
  - Error message presentation

#### Scrape Tab Component
- **Purpose**: Email scraping interface and results display
- **Key Elements**:
  - Scrape button to initiate email extraction
  - Scraped emails list with source URLs
  - Email count display
  - Clear/export options

#### Send Tab Component
- **Purpose**: Bulk email composition and sending interface
- **Key Elements**:
  - Recipient list management
  - Email template editor with preview
  - Resume attachment selector
  - Send controls with progress tracking

#### Setup Tab Component
- **Purpose**: Configuration and settings management
- **Key Elements**:
  - EmailJS service configuration
  - Template management
  - Data management options
  - Extension settings

### 2. Core Business Logic Components

#### Email Scraper (`emailScraper.js`)
```javascript
class EmailScraper {
  async scrapeCurrentPage()
  validateEmailFormat(email)
  extractEmailsFromText(text)
  filterDuplicates(emails)
  saveScrapedEmails(emails, sourceUrl)
}
```

**Responsibilities**:
- Extract email addresses from web page content
- Validate email format using regex patterns
- Remove duplicates and invalid addresses
- Store results with metadata (timestamp, source URL)

**Interface**:
- Input: Web page DOM content
- Output: Array of validated email objects
- Storage: Chrome storage with scraping metadata

#### Bulk Sender (`bulkSender.js`)
```javascript
class BulkSender {
  async sendBulkEmails(recipients, template, attachment)
  personalizeEmail(template, recipientData)
  handleRateLimit()
  trackDeliveryStatus(emailId, status)
  retryFailedEmails()
}
```

**Responsibilities**:
- Send personalized emails to recipient lists
- Handle EmailJS API integration
- Implement rate limiting and retry logic
- Track delivery status and errors

**Interface**:
- Input: Recipient list, email template, optional attachment
- Output: Delivery status reports
- External: EmailJS API calls

#### CSV Handler (`csvHandler.js`)
```javascript
class CSVHandler {
  async importCSV(file)
  exportToCSV(data, filename)
  parseCSVContent(content)
  validateCSVStructure(headers)
  mergeWithExistingData(newData)
}
```

**Responsibilities**:
- Parse uploaded CSV files
- Export scraped emails to CSV format
- Validate CSV structure and data
- Merge imported data with existing records

**Interface**:
- Input: CSV files or data arrays
- Output: Parsed data objects or downloadable CSV files
- Storage: Integration with Chrome storage

#### Template Manager (`templateManager.js`)
```javascript
class TemplateManager {
  createTemplate(name, subject, body, variables)
  personalizeTemplate(template, recipientData)
  validateTemplate(template)
  saveTemplate(template)
  loadTemplates()
}
```

**Responsibilities**:
- Manage email templates with personalization variables
- Validate template syntax and variables
- Provide template preview functionality
- Store and retrieve templates

**Interface**:
- Input: Template data and recipient information
- Output: Personalized email content
- Storage: Template persistence in Chrome storage

#### Storage Manager (`storageManager.js`)
```javascript
class StorageManager {
  async saveEmails(emails)
  async loadEmails()
  async saveSettings(settings)
  async loadSettings()
  async clearData(dataType)
  async backupData()
}
```

**Responsibilities**:
- Manage all Chrome storage operations
- Handle data synchronization
- Provide backup and restore functionality
- Manage storage quotas and cleanup

**Interface**:
- Input: Data objects for storage
- Output: Retrieved data objects
- Storage: Chrome storage API (sync and local)

### 3. Service Worker (`background.js`)

**Purpose**: Central coordinator for extension operations

**Responsibilities**:
- Handle extension lifecycle events
- Coordinate between UI and core components
- Manage content script communication
- Handle external API calls
- Process background tasks

**Key Functions**:
```javascript
// Extension lifecycle
chrome.runtime.onInstalled.addListener(handleInstall)
chrome.runtime.onStartup.addListener(handleStartup)

// Message handling
chrome.runtime.onMessage.addListener(handleMessage)

// Tab management
chrome.tabs.onUpdated.addListener(handleTabUpdate)
```

### 4. Content Scripts (`contentScript.js`)

**Purpose**: Web page interaction and email extraction

**Responsibilities**:
- Access and parse web page DOM
- Extract email addresses from page content
- Handle dynamic content loading
- Communicate with service worker

**Key Functions**:
```javascript
function extractEmailsFromDOM()
function findEmailPatterns(text)
function handleDynamicContent()
function sendEmailsToBackground(emails)
```

## Data Models

### Email Record
```javascript
{
  id: string,           // Unique identifier
  email: string,        // Email address
  name: string,         // Optional recipient name
  source: string,       // Source URL where scraped
  timestamp: Date,      // When scraped/added
  status: string,       // 'pending', 'sent', 'failed', 'bounced'
  customFields: object, // Additional data from CSV
  lastSent: Date,       // Last email sent timestamp
  sendCount: number     // Number of emails sent
}
```

### Email Template
```javascript
{
  id: string,           // Unique template identifier
  name: string,         // Template name
  subject: string,      // Email subject with variables
  body: string,         // Email body with variables
  variables: array,     // Available personalization variables
  created: Date,        // Creation timestamp
  lastUsed: Date,       // Last usage timestamp
  isDefault: boolean    // Default template flag
}
```

### Extension Settings
```javascript
{
  emailjs: {
    serviceId: string,
    templateId: string,
    publicKey: string,
    privateKey: string
  },
  sending: {
    rateLimit: number,    // Emails per minute
    retryAttempts: number,
    retryDelay: number
  },
  scraping: {
    autoValidate: boolean,
    includeDuplicates: boolean,
    maxPerPage: number
  },
  ui: {
    defaultTab: string,
    showNotifications: boolean,
    theme: string
  }
}
```

### Attachment Data
```javascript
{
  id: string,           // Unique attachment identifier
  name: string,         // Original filename
  type: string,         // MIME type
  size: number,         // File size in bytes
  data: string,         // Base64 encoded file data
  uploaded: Date        // Upload timestamp
}
```

### Campaign Data
```javascript
{
  id: string,           // Campaign identifier
  name: string,         // Campaign name
  template: object,     // Email template used
  recipients: array,    // List of recipient IDs
  attachment: object,   // Optional attachment
  status: string,       // 'draft', 'sending', 'completed', 'paused'
  created: Date,        // Creation timestamp
  started: Date,        // Send start time
  completed: Date,      // Send completion time
  stats: {
    total: number,      // Total recipients
    sent: number,       // Successfully sent
    failed: number,     // Failed to send
    pending: number     // Not yet sent
  }
}
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Email Extraction Completeness
*For any* web page containing valid email addresses, the Email_Scraper should extract all email addresses that match standard email format patterns.
**Validates: Requirements 1.1**

### Property 2: Email Validation Accuracy
*For any* string input, the Email_Scraper should accept only strings that conform to valid email address format (RFC 5322 compliant).
**Validates: Requirements 1.2**

### Property 3: Scraped Email Persistence
*For any* successfully scraped email, the system should store it in Chrome_Storage with complete metadata (timestamp, source URL, validation status).
**Validates: Requirements 1.3**

### Property 4: Scraping Count Accuracy
*For any* scraping operation, the displayed count of newly found emails should exactly match the number of valid emails extracted and stored.
**Validates: Requirements 1.4**

### Property 5: CSV Parsing Completeness
*For any* valid CSV file with email data, the CSV_Handler should extract all email addresses and associated data fields without loss.
**Validates: Requirements 2.1**

### Property 6: CSV Format Validation
*For any* uploaded file, the CSV_Handler should reject files that don't conform to expected CSV structure (missing headers, invalid format).
**Validates: Requirements 2.2**

### Property 7: CSV Export Completeness
*For any* set of stored emails, the exported CSV file should contain all email records with complete metadata columns.
**Validates: Requirements 2.3, 2.4**

### Property 8: Duplicate Prevention
*For any* CSV import operation, merging new data with existing emails should not create duplicate email entries in storage.
**Validates: Requirements 2.5**

### Property 9: Bulk Sending Completeness
*For any* recipient list and valid email template, the Bulk_Sender should attempt to send emails to all recipients in the list.
**Validates: Requirements 3.1**

### Property 10: Email Personalization Accuracy
*For any* email template with variables and recipient data, the personalized email should contain the correct recipient-specific values for all template variables.
**Validates: Requirements 3.2**

### Property 11: Delivery Status Tracking
*For any* email sending attempt, the system should record the delivery status (sent, failed, pending) for each recipient.
**Validates: Requirements 3.3**

### Property 12: Rate Limiting Compliance
*For any* bulk sending operation, the system should not exceed the configured rate limit (emails per minute) during the sending process.
**Validates: Requirements 3.4**

### Property 13: Error Resilience
*For any* failed email in a bulk sending operation, the system should continue processing remaining recipients without stopping the entire operation.
**Validates: Requirements 3.5**

### Property 14: File Validation Accuracy
*For any* uploaded resume file, the system should accept only files with supported formats (PDF, DOC, DOCX) and size under 10MB.
**Validates: Requirements 4.1, 4.2, 4.4**

### Property 15: Attachment Inclusion
*For any* email sent with a resume attachment, the delivered email should contain the attachment data in the correct format.
**Validates: Requirements 4.3**

### Property 16: EmailJS Authentication
*For any* valid EmailJS credentials, the authentication process should succeed and enable email sending functionality.
**Validates: Requirements 5.1**

### Property 17: EmailJS Integration
*For any* email sent through the system, the message should be properly formatted and delivered via the EmailJS API.
**Validates: Requirements 5.2**

### Property 18: Service Limit Handling
*For any* EmailJS rate limit or quota response, the system should handle the limitation gracefully without crashing or losing data.
**Validates: Requirements 5.3**

### Property 19: Configuration Security
*For any* EmailJS configuration data, the system should store it securely in Chrome_Storage with appropriate encryption.
**Validates: Requirements 5.5**

### Property 20: Tab State Management
*For any* tab switching operation, the system should preserve all entered data and UI state when returning to previously visited tabs.
**Validates: Requirements 6.2, 6.3, 6.4, 6.5**

### Property 21: Data Persistence Reliability
*For any* stored data (emails, settings, templates), the information should persist across browser sessions and extension reloads.
**Validates: Requirements 7.1, 7.2, 7.3**

### Property 22: Data Management Operations
*For any* data clearing or reset operation, the system should properly remove the specified data while preserving other unrelated data.
**Validates: Requirements 7.4**

### Property 23: Backup Creation
*For any* destructive operation (clear data, reset settings), the system should create a backup of existing data before proceeding.
**Validates: Requirements 7.5**

### Property 24: Template Variable Support
*For any* email template, the system should correctly substitute all supported variables (name, email, custom fields) with corresponding recipient data.
**Validates: Requirements 8.1, 8.2**

### Property 25: Template Preview Accuracy
*For any* template and selected recipient, the preview should show exactly how the personalized email will appear when sent.
**Validates: Requirements 8.3**

### Property 26: Template Validation
*For any* email template, the system should detect and warn about invalid syntax or missing variable references.
**Validates: Requirements 8.4**

### Property 27: Template Storage
*For any* created email template, the system should save it persistently and make it available for future use.
**Validates: Requirements 8.5**

### Property 28: Service Worker Lifecycle
*For any* service worker lifecycle event (install, activate, message), the extension should handle the event properly without losing functionality.
**Validates: Requirements 9.5**

### Property 29: Error Message Quality
*For any* error condition, the system should display a user-friendly message that explains the problem and suggests corrective actions.
**Validates: Requirements 10.1**

### Property 30: Progress Indication
*For any* long-running operation (bulk sending, file processing), the system should provide real-time progress feedback to the user.
**Validates: Requirements 10.2**

### Property 31: Success Confirmation
*For any* successfully completed operation, the system should display a confirmation message with relevant details about what was accomplished.
**Validates: Requirements 10.3**

### Property 32: Error Logging
*For any* error that occurs, the system should log detailed information sufficient for debugging and troubleshooting.
**Validates: Requirements 10.4**

### Property 33: Graceful Degradation
*For any* critical error condition, the system should continue operating with reduced functionality rather than completely failing.
**Validates: Requirements 10.5**

## Error Handling

### Error Categories and Strategies

#### 1. User Input Errors
- **Invalid Email Formats**: Display validation messages with format examples
- **Unsupported File Types**: Show supported formats and size limits
- **Missing Required Fields**: Highlight required fields with clear labels

#### 2. Network and Service Errors
- **EmailJS API Failures**: Retry with exponential backoff, fallback to error logging
- **Rate Limit Exceeded**: Queue emails and resume sending after delay
- **Authentication Failures**: Clear invalid credentials and prompt for re-authentication

#### 3. Storage and Data Errors
- **Chrome Storage Quota Exceeded**: Implement data cleanup and user notification
- **Data Corruption**: Validate data integrity and restore from backups when possible
- **Permission Denied**: Request necessary permissions with clear explanations

#### 4. Extension Lifecycle Errors
- **Service Worker Termination**: Implement proper state restoration and message queuing
- **Content Script Injection Failures**: Graceful fallback for unsupported pages
- **Manifest Permission Issues**: Clear error messages with resolution steps

### Error Recovery Mechanisms

#### Automatic Recovery
- **Retry Logic**: Exponential backoff for transient failures
- **Data Backup**: Automatic backups before destructive operations
- **State Restoration**: Restore UI state after service worker restarts

#### User-Initiated Recovery
- **Manual Retry**: Allow users to retry failed operations
- **Data Export**: Enable data export before troubleshooting
- **Settings Reset**: Provide option to reset to default configuration

#### Graceful Degradation
- **Offline Mode**: Cache operations when network is unavailable
- **Reduced Functionality**: Continue core operations when non-critical features fail
- **Progressive Enhancement**: Basic functionality works even with limited permissions

## Testing Strategy

### Dual Testing Approach

The extension will employ both unit testing and property-based testing to ensure comprehensive coverage and correctness validation.

#### Unit Testing
Unit tests will focus on:
- **Specific Examples**: Test concrete scenarios with known inputs and expected outputs
- **Edge Cases**: Handle boundary conditions like empty lists, maximum file sizes, and invalid inputs
- **Integration Points**: Verify communication between components (UI ↔ Service Worker ↔ Content Scripts)
- **Error Conditions**: Test error handling paths and recovery mechanisms

**Framework**: Jest with Chrome Extension testing utilities
**Coverage Target**: 90% code coverage for core business logic

#### Property-Based Testing
Property tests will verify universal properties across all inputs using randomized test data:
- **Email Validation**: Generate random strings and verify only valid emails pass validation
- **CSV Processing**: Test with various CSV formats and structures
- **Template Personalization**: Verify variable substitution works with any template and recipient data
- **Storage Operations**: Test data persistence and retrieval with various data sets

**Framework**: fast-check (JavaScript property-based testing library)
**Configuration**: Minimum 100 iterations per property test
**Tagging**: Each property test references its corresponding design document property

### Test Categories

#### 1. Email Scraping Tests
```javascript
// Unit Test Example
test('should extract emails from HTML content', () => {
  const html = '<p>Contact us at test@example.com or info@company.org</p>';
  const emails = emailScraper.extractEmailsFromText(html);
  expect(emails).toEqual(['test@example.com', 'info@company.org']);
});

// Property Test Example
property('email validation accepts only valid formats', 
  fc.string(), (input) => {
    const isValid = emailScraper.validateEmailFormat(input);
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return isValid === emailRegex.test(input);
  }
); // Feature: bulkmail-pro-extension, Property 2: Email Validation Accuracy
```

#### 2. CSV Processing Tests
```javascript
// Property Test Example
property('CSV import preserves all data', 
  fc.array(fc.record({
    email: fc.emailAddress(),
    name: fc.string(),
    company: fc.string()
  })), (data) => {
    const csv = csvHandler.generateCSV(data);
    const parsed = csvHandler.parseCSV(csv);
    return parsed.length === data.length;
  }
); // Feature: bulkmail-pro-extension, Property 5: CSV Parsing Completeness
```

#### 3. Bulk Sending Tests
```javascript
// Property Test Example
property('personalization replaces all variables', 
  fc.record({
    template: fc.string(),
    recipient: fc.record({
      name: fc.string(),
      email: fc.emailAddress(),
      company: fc.string()
    })
  }), ({template, recipient}) => {
    const personalized = templateManager.personalizeTemplate(template, recipient);
    // Verify no unreplaced variables remain
    return !personalized.includes('{{') && !personalized.includes('}}');
  }
); // Feature: bulkmail-pro-extension, Property 10: Email Personalization Accuracy
```

#### 4. Storage and Persistence Tests
```javascript
// Property Test Example
property('data survives storage round trip', 
  fc.array(fc.record({
    id: fc.uuid(),
    email: fc.emailAddress(),
    timestamp: fc.date(),
    source: fc.webUrl()
  })), async (emails) => {
    await storageManager.saveEmails(emails);
    const retrieved = await storageManager.loadEmails();
    return JSON.stringify(emails) === JSON.stringify(retrieved);
  }
); // Feature: bulkmail-pro-extension, Property 21: Data Persistence Reliability
```

### Testing Environment Setup

#### Chrome Extension Testing
- **Manifest V3 Test Environment**: Use Chrome Extension testing framework
- **Service Worker Testing**: Mock Chrome APIs and test lifecycle events
- **Content Script Testing**: Test DOM manipulation and message passing
- **Storage Testing**: Mock Chrome storage APIs with in-memory implementation

#### Continuous Integration
- **Automated Testing**: Run all tests on code changes
- **Cross-Browser Testing**: Test on Chrome, Edge, and other Chromium-based browsers
- **Performance Testing**: Monitor extension performance and memory usage
- **Security Testing**: Validate permission usage and data handling

### Test Data Management
- **Mock Data Generation**: Use factories for consistent test data
- **Property Test Seeds**: Use deterministic seeds for reproducible property tests
- **Test Isolation**: Ensure tests don't interfere with each other
- **Cleanup**: Proper teardown of test data and mocked services

This comprehensive testing strategy ensures both specific functionality works correctly (unit tests) and general system properties hold across all possible inputs (property tests), providing confidence in the extension's reliability and correctness.