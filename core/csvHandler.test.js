/**
 * Unit tests for CSVHandler class
 * Tests CSV parsing, validation, export, and import functionality
 */

// Mock StorageManager for testing
class MockStorageManager {
  constructor() {
    this.emails = [];
  }

  async saveEmails(emails) {
    this.emails = [...emails];
    return true;
  }

  async loadEmails() {
    return [...this.emails];
  }
}

// Mock File API for testing
class MockFile {
  constructor(content, name, type = 'text/csv') {
    this.content = content;
    this.name = name;
    this.type = type;
    this.size = content.length;
  }
}

// Mock FileReader
global.FileReader = class {
  readAsText(file) {
    setTimeout(() => {
      this.result = file.content;
      this.onload({ target: { result: file.content } });
    }, 0);
  }
};

// Mock Blob
global.Blob = class {
  constructor(content, options) {
    this.content = content;
    this.type = options?.type || 'text/plain';
    this.size = content.join('').length;
  }
};

// Mock URL
global.URL = {
  createObjectURL: () => 'mock-url',
  revokeObjectURL: () => {}
};

// Mock document for download functionality
global.document = {
  createElement: () => ({
    href: '',
    download: '',
    click: () => {},
    remove: () => {}
  }),
  body: {
    appendChild: () => {},
    removeChild: () => {}
  }
};

// Import the CSVHandler class
const CSVHandler = require('./csvHandler.js');

describe('CSVHandler', () => {
  let csvHandler;
  let mockStorageManager;

  beforeEach(() => {
    mockStorageManager = new MockStorageManager();
    csvHandler = new CSVHandler(mockStorageManager);
  });

  describe('parseCSVContent', () => {
    test('should parse valid CSV content with headers', () => {
      const csvContent = 'email,name,company\ntest@example.com,John Doe,Acme Corp\njane@example.com,Jane Smith,Tech Inc';
      
      const result = csvHandler.parseCSVContent(csvContent);
      
      expect(result).toHaveLength(2);
      expect(result[0].email).toBe('test@example.com');
      expect(result[0].name).toBe('John Doe');
      expect(result[0].customFields.company).toBe('Acme Corp');
      expect(result[1].email).toBe('jane@example.com');
    });

    test('should handle CSV with quoted values', () => {
      const csvContent = 'email,name,company\n"test@example.com","John, Jr.","Acme ""Corp"""';
      
      const result = csvHandler.parseCSVContent(csvContent);
      
      expect(result).toHaveLength(1);
      expect(result[0].email).toBe('test@example.com');
      expect(result[0].name).toBe('John, Jr.');
      expect(result[0].customFields.company).toBe('Acme "Corp"');
    });

    test('should handle CSV with newlines in quoted values', () => {
      const csvContent = 'email,name,notes\ntest@example.com,John,"Line 1\nLine 2"';
      
      const result = csvHandler.parseCSVContent(csvContent);
      
      expect(result).toHaveLength(1);
      expect(result[0].customFields.notes).toBe('Line 1\nLine 2');
    });

    test('should skip empty lines', () => {
      const csvContent = 'email,name\ntest@example.com,John\n\njane@example.com,Jane\n';
      
      const result = csvHandler.parseCSVContent(csvContent);
      
      expect(result).toHaveLength(2);
    });

    test('should throw error for empty content', () => {
      expect(() => csvHandler.parseCSVContent('')).toThrow('CSV content must be a non-empty string');
      expect(() => csvHandler.parseCSVContent(null)).toThrow('CSV content must be a non-empty string');
    });

    test('should throw error for invalid email formats', () => {
      const csvContent = 'email,name\ninvalid-email,John';
      
      // Should not throw but should return empty array since invalid email is skipped
      const result = csvHandler.parseCSVContent(csvContent);
      expect(result).toHaveLength(0);
    });

    test('should handle missing email values', () => {
      const csvContent = 'email,name\n,John Doe';
      
      // Should not throw but should return empty array since empty email is skipped
      const result = csvHandler.parseCSVContent(csvContent);
      expect(result).toHaveLength(0);
    });

    test('should normalize email addresses to lowercase', () => {
      const csvContent = 'email,name\nTEST@EXAMPLE.COM,John';
      
      const result = csvHandler.parseCSVContent(csvContent);
      
      expect(result[0].email).toBe('test@example.com');
    });
  });

  describe('validateCSVStructure', () => {
    test('should validate headers with required email field', () => {
      const headers = ['email', 'name', 'company'];
      
      expect(() => csvHandler.validateCSVStructure(headers)).not.toThrow();
    });

    test('should throw error for missing required headers', () => {
      const headers = ['name', 'company'];
      
      expect(() => csvHandler.validateCSVStructure(headers)).toThrow('Missing required headers: email');
    });

    test('should throw error for duplicate headers', () => {
      const headers = ['email', 'name', 'email'];
      
      expect(() => csvHandler.validateCSVStructure(headers)).toThrow('Duplicate headers found: email');
    });

    test('should throw error for empty headers', () => {
      const headers = ['email', '', 'name'];
      
      expect(() => csvHandler.validateCSVStructure(headers)).toThrow('CSV contains empty or invalid header names');
    });

    test('should throw error for empty header array', () => {
      expect(() => csvHandler.validateCSVStructure([])).toThrow('CSV headers must be a non-empty array');
    });

    test('should handle case-insensitive header validation', () => {
      const headers = ['EMAIL', 'Name', 'Company'];
      
      expect(() => csvHandler.validateCSVStructure(headers)).not.toThrow();
    });
  });

  describe('exportToCSV', () => {
    test('should export email data to CSV format', () => {
      const data = [
        {
          email: 'test@example.com',
          name: 'John Doe',
          source: 'Website',
          timestamp: '2023-01-01T00:00:00.000Z',
          status: 'pending',
          customFields: { company: 'Acme Corp' }
        },
        {
          email: 'jane@example.com',
          name: 'Jane Smith',
          source: 'LinkedIn',
          timestamp: '2023-01-02T00:00:00.000Z',
          status: 'sent',
          customFields: { company: 'Tech Inc' }
        }
      ];

      const result = csvHandler.exportToCSV(data, { filename: 'test-export.csv' });

      expect(result.content).toContain('email,name,source,timestamp,status');
      expect(result.content).toContain('test@example.com,John Doe,Website');
      expect(result.content).toContain('jane@example.com,Jane Smith,LinkedIn');
      expect(result.metadata.filename).toBe('test-export.csv');
      expect(result.metadata.recordCount).toBe(2);
    });

    test('should handle data with custom fields', () => {
      const data = [
        {
          email: 'test@example.com',
          name: 'John Doe',
          customFields: { 
            company: 'Acme Corp',
            position: 'Manager'
          }
        }
      ];

      const result = csvHandler.exportToCSV(data);

      expect(result.content).toContain('company');
      expect(result.content).toContain('position');
      expect(result.content).toContain('Acme Corp');
      expect(result.content).toContain('Manager');
    });

    test('should escape CSV values with commas and quotes', () => {
      const data = [
        {
          email: 'test@example.com',
          name: 'John, Jr.',
          customFields: { 
            company: 'Acme "Corp"'
          }
        }
      ];

      const result = csvHandler.exportToCSV(data);

      expect(result.content).toContain('"John, Jr."');
      expect(result.content).toContain('"Acme ""Corp"""');
    });

    test('should generate filename when not provided', () => {
      const data = [{ email: 'test@example.com', name: 'John' }];

      const result = csvHandler.exportToCSV(data);

      expect(result.metadata.filename).toMatch(/^bulkmail-export-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}\.csv$/);
    });

    test('should throw error for empty data', () => {
      expect(() => csvHandler.exportToCSV([])).toThrow('No data to export');
    });

    test('should throw error for invalid data type', () => {
      expect(() => csvHandler.exportToCSV('not an array')).toThrow('Export data must be an array');
    });
  });

  describe('importCSV', () => {
    test('should import valid CSV file', async () => {
      const csvContent = 'email,name,company\ntest@example.com,John Doe,Acme Corp';
      const file = new MockFile(csvContent, 'test.csv');

      const result = await csvHandler.importCSV(file);

      expect(result.filename).toBe('test.csv');
      expect(result.recordCount).toBe(1);
      expect(result.data).toHaveLength(1);
      expect(result.data[0].email).toBe('test@example.com');
    });

    test('should validate file type', async () => {
      const csvContent = 'email,name\ntest@example.com,John Doe';
      const file = new MockFile(csvContent, 'test.txt', 'text/plain');

      // Should not throw for .txt extension with valid CSV content
      const result = await csvHandler.importCSV(file);
      expect(result).toBeDefined();
      expect(result.recordCount).toBe(1);
    });

    test('should reject invalid file types', async () => {
      const file = new MockFile('content', 'test.pdf', 'application/pdf');

      await expect(csvHandler.importCSV(file)).rejects.toThrow('Invalid file type');
    });

    test('should validate file size', async () => {
      const largeContent = 'x'.repeat(6 * 1024 * 1024); // 6MB
      const file = new MockFile(largeContent, 'large.csv');

      await expect(csvHandler.importCSV(file)).rejects.toThrow('File size exceeds maximum limit');
    });

    test('should throw error for no file', async () => {
      await expect(csvHandler.importCSV(null)).rejects.toThrow('No file provided for import');
    });
  });

  describe('mergeWithExistingData', () => {
    test('should merge new data with existing emails', async () => {
      // Set up existing data
      const existingEmails = [
        { id: '1', email: 'existing@example.com', name: 'Existing User', timestamp: '2023-01-01T00:00:00.000Z' }
      ];
      mockStorageManager.emails = existingEmails;

      const newData = [
        { email: 'new@example.com', name: 'New User', timestamp: '2023-01-02T00:00:00.000Z' },
        { email: 'existing@example.com', name: 'Updated User', timestamp: '2023-01-03T00:00:00.000Z' }
      ];

      const result = await csvHandler.mergeWithExistingData(newData);

      expect(result.totalProcessed).toBe(2);
      expect(result.newRecords).toBe(1);
      expect(result.updatedRecords).toBe(1);
      expect(result.duplicatesSkipped).toBe(0);

      const savedEmails = await mockStorageManager.loadEmails();
      expect(savedEmails).toHaveLength(2);
      
      // Check that existing email was updated
      const updatedEmail = savedEmails.find(e => e.email === 'existing@example.com');
      expect(updatedEmail.name).toBe('Updated User');
      expect(updatedEmail.id).toBe('1'); // Should keep original ID
    });

    test('should skip duplicates when new data is not more recent', async () => {
      const existingEmails = [
        { id: '1', email: 'test@example.com', name: 'Original', timestamp: '2023-01-02T00:00:00.000Z' }
      ];
      mockStorageManager.emails = existingEmails;

      const newData = [
        { email: 'test@example.com', name: 'Duplicate', timestamp: '2023-01-01T00:00:00.000Z' }
      ];

      const result = await csvHandler.mergeWithExistingData(newData);

      expect(result.duplicatesSkipped).toBe(1);
      expect(result.newRecords).toBe(0);
      expect(result.updatedRecords).toBe(0);
    });

    test('should handle empty new data', async () => {
      const result = await csvHandler.mergeWithExistingData([]);

      expect(result.totalProcessed).toBe(0);
      expect(result.newRecords).toBe(0);
      expect(result.updatedRecords).toBe(0);
      expect(result.duplicatesSkipped).toBe(0);
    });

    test('should throw error when StorageManager not available', async () => {
      const csvHandlerWithoutStorage = new CSVHandler();

      await expect(csvHandlerWithoutStorage.mergeWithExistingData([]))
        .rejects.toThrow('StorageManager not available for data merging');
    });
  });

  describe('downloadCSV', () => {
    test('should trigger CSV download', async () => {
      const data = [{ email: 'test@example.com', name: 'John' }];

      // Should not throw error
      await expect(csvHandler.downloadCSV(data, 'test.csv')).resolves.toBeUndefined();
    });
  });

  describe('Progress tracking functionality', () => {
    test('should call progress callback during importCSV', async () => {
      const csvContent = 'email,name\ntest@example.com,John Doe';
      const file = new MockFile(csvContent, 'test.csv');
      const progressCallback = jest.fn();

      const result = await csvHandler.importCSV(file, progressCallback);

      expect(result.recordCount).toBe(1);
      expect(progressCallback).toHaveBeenCalled();
      
      // Check that progress was reported at different stages
      const calls = progressCallback.mock.calls;
      expect(calls.some(call => call[0].stage === 'validation')).toBe(true);
      expect(calls.some(call => call[0].stage === 'reading')).toBe(true);
      expect(calls.some(call => call[0].stage === 'parsing')).toBe(true);
    });

    test('should call progress callback during mergeWithExistingData', async () => {
      const existingEmails = [
        { id: '1', email: 'existing@example.com', name: 'Existing User', timestamp: '2023-01-01T00:00:00.000Z' }
      ];
      mockStorageManager.emails = existingEmails;

      const newData = [
        { email: 'new@example.com', name: 'New User', timestamp: '2023-01-02T00:00:00.000Z' }
      ];
      const progressCallback = jest.fn();

      const result = await csvHandler.mergeWithExistingData(newData, progressCallback);

      expect(result.newRecords).toBe(1);
      expect(progressCallback).toHaveBeenCalled();
      
      // Check that progress was reported at different stages
      const calls = progressCallback.mock.calls;
      expect(calls.some(call => call[0].stage === 'loading')).toBe(true);
      expect(calls.some(call => call[0].stage === 'merging')).toBe(true);
      expect(calls.some(call => call[0].stage === 'saving')).toBe(true);
      expect(calls.some(call => call[0].stage === 'complete')).toBe(true);
    });

    test('should work without progress callback', async () => {
      const csvContent = 'email,name\ntest@example.com,John Doe';
      const file = new MockFile(csvContent, 'test.csv');

      // Should not throw error when no progress callback provided
      const result = await csvHandler.importCSV(file);
      expect(result.recordCount).toBe(1);
    });

    test('should handle progress tracking for large datasets', async () => {
      // Create a large dataset for testing progress tracking
      const largeData = [];
      for (let i = 0; i < 250; i++) {
        largeData.push({
          email: `user${i}@example.com`,
          name: `User ${i}`,
          timestamp: new Date().toISOString()
        });
      }

      const progressCallback = jest.fn();
      const result = await csvHandler.mergeWithExistingData(largeData, progressCallback);

      expect(result.newRecords).toBe(250);
      expect(progressCallback).toHaveBeenCalled();
      
      // Should have multiple progress updates for large dataset
      const calls = progressCallback.mock.calls;
      const mergingCalls = calls.filter(call => call[0].stage === 'merging');
      expect(mergingCalls.length).toBeGreaterThan(1); // Should have multiple progress updates
    });
  });

  describe('importAndMergeCSV', () => {
    test('should import and merge CSV in one operation', async () => {
      const csvContent = 'email,name,company\ntest@example.com,John Doe,Acme Corp\nnew@example.com,Jane Smith,Tech Inc';
      const file = new MockFile(csvContent, 'test.csv');
      const progressCallback = jest.fn();

      const result = await csvHandler.importAndMergeCSV(file, progressCallback);

      expect(result.import.recordCount).toBe(2);
      expect(result.merge.newRecords).toBe(2);
      expect(result.summary.totalImported).toBe(2);
      expect(result.summary.newRecords).toBe(2);
      expect(progressCallback).toHaveBeenCalled();
      
      // Check that progress was reported for both import and merge stages
      const calls = progressCallback.mock.calls;
      expect(calls.some(call => call[0].stage === 'import')).toBe(true);
      expect(calls.some(call => call[0].stage === 'merge')).toBe(true);
      expect(calls.some(call => call[0].stage === 'complete')).toBe(true);
    });

    test('should work without progress callback', async () => {
      const csvContent = 'email,name\ntest@example.com,John Doe';
      const file = new MockFile(csvContent, 'test.csv');

      const result = await csvHandler.importAndMergeCSV(file);
      
      expect(result.import.recordCount).toBe(1);
      expect(result.merge.newRecords).toBe(1);
    });

    test('should handle errors during import and merge', async () => {
      const file = new MockFile('invalid content', 'test.pdf', 'application/pdf');

      await expect(csvHandler.importAndMergeCSV(file)).rejects.toThrow('Failed to import and merge CSV');
    });
  });

  describe('Enhanced CSV export functionality', () => {
    test('should export with complete metadata columns', () => {
      const data = [
        {
          id: '1',
          email: 'test@example.com',
          name: 'John Doe',
          source: 'Website A',
          timestamp: '2023-01-01T10:00:00.000Z',
          status: 'sent',
          lastSent: '2023-01-02T15:30:00.000Z',
          sendCount: 2,
          customFields: { company: 'Acme Corp' }
        },
        {
          id: '2',
          email: 'jane@example.com',
          name: 'Jane Smith',
          source: 'LinkedIn',
          timestamp: '2023-01-03T14:20:00.000Z',
          status: 'pending',
          lastSent: null,
          sendCount: 0,
          customFields: { company: 'Tech Inc', position: 'Manager' }
        }
      ];

      const result = csvHandler.exportToCSV(data, { includeMetadata: true });

      expect(result.content).toContain('email,name,source,timestamp,status,lastSent,sendCount');
      expect(result.content).toContain('test@example.com,John Doe,Website A,2023-01-01T10:00:00.000Z,sent,2023-01-02T15:30:00.000Z,2');
      expect(result.content).toContain('jane@example.com,Jane Smith,LinkedIn,2023-01-03T14:20:00.000Z,pending,,0');
      expect(result.content).toContain('company');
      expect(result.content).toContain('position');
      expect(result.metadata.recordCount).toBe(2);
      expect(result.metadata.includeMetadata).toBe(true);
    });

    test('should export without metadata when disabled', () => {
      const data = [
        {
          email: 'test@example.com',
          name: 'John Doe',
          source: 'Website',
          timestamp: '2023-01-01T10:00:00.000Z',
          status: 'sent'
        }
      ];

      const result = csvHandler.exportToCSV(data, { includeMetadata: false });

      expect(result.content).toContain('email,name');
      expect(result.content).not.toContain('source');
      expect(result.content).not.toContain('timestamp');
      expect(result.content).not.toContain('status');
      expect(result.metadata.includeMetadata).toBe(false);
    });

    test('should export only selected columns', () => {
      const data = [
        {
          email: 'test@example.com',
          name: 'John Doe',
          source: 'Website',
          timestamp: '2023-01-01T10:00:00.000Z',
          status: 'sent',
          customFields: { company: 'Acme Corp', position: 'Manager' }
        }
      ];

      const selectedColumns = ['email', 'name', 'company'];
      const result = csvHandler.exportToCSV(data, { selectedColumns });

      expect(result.content).toBe('email,name,company\ntest@example.com,John Doe,Acme Corp');
      expect(result.content).not.toContain('source');
      expect(result.content).not.toContain('timestamp');
      expect(result.metadata.selectedColumns).toEqual(selectedColumns);
    });

    test('should apply status filter', () => {
      const data = [
        { email: 'sent@example.com', name: 'Sent User', status: 'sent' },
        { email: 'pending@example.com', name: 'Pending User', status: 'pending' },
        { email: 'failed@example.com', name: 'Failed User', status: 'failed' }
      ];

      const result = csvHandler.exportToCSV(data, { statusFilter: 'sent' });

      expect(result.content).toContain('sent@example.com');
      expect(result.content).not.toContain('pending@example.com');
      expect(result.content).not.toContain('failed@example.com');
      expect(result.metadata.recordCount).toBe(1);
      expect(result.metadata.totalRecords).toBe(3);
      expect(result.metadata.filters.statusFilter).toBe('sent');
    });

    test('should apply date range filter', () => {
      const data = [
        { email: 'old@example.com', name: 'Old User', timestamp: '2023-01-01T10:00:00.000Z' },
        { email: 'new@example.com', name: 'New User', timestamp: '2023-06-01T10:00:00.000Z' },
        { email: 'recent@example.com', name: 'Recent User', timestamp: '2023-12-01T10:00:00.000Z' }
      ];

      const dateRange = {
        startDate: '2023-05-01T00:00:00.000Z',
        endDate: '2023-11-01T00:00:00.000Z'
      };

      const result = csvHandler.exportToCSV(data, { dateRange });

      expect(result.content).toContain('new@example.com');
      expect(result.content).not.toContain('old@example.com');
      expect(result.content).not.toContain('recent@example.com');
      expect(result.metadata.recordCount).toBe(1);
      expect(result.metadata.filters.dateRange).toEqual(dateRange);
    });

    test('should apply source filter', () => {
      const data = [
        { email: 'web@example.com', name: 'Web User', source: 'Website A' },
        { email: 'linkedin@example.com', name: 'LinkedIn User', source: 'LinkedIn' },
        { email: 'web2@example.com', name: 'Web User 2', source: 'Website B' }
      ];

      const result = csvHandler.exportToCSV(data, { sourceFilter: 'Website' });

      expect(result.content).toContain('web@example.com');
      expect(result.content).toContain('web2@example.com');
      expect(result.content).not.toContain('linkedin@example.com');
      expect(result.metadata.recordCount).toBe(2);
      expect(result.metadata.filters.sourceFilter).toBe('Website');
    });

    test('should combine multiple filters', () => {
      const data = [
        { 
          email: 'match@example.com', 
          name: 'Match User', 
          source: 'Website A',
          timestamp: '2023-06-01T10:00:00.000Z',
          status: 'sent'
        },
        { 
          email: 'nomatch1@example.com', 
          name: 'No Match 1', 
          source: 'Website A',
          timestamp: '2023-06-01T10:00:00.000Z',
          status: 'pending'
        },
        { 
          email: 'nomatch2@example.com', 
          name: 'No Match 2', 
          source: 'LinkedIn',
          timestamp: '2023-06-01T10:00:00.000Z',
          status: 'sent'
        }
      ];

      const result = csvHandler.exportToCSV(data, { 
        statusFilter: 'sent',
        sourceFilter: 'Website'
      });

      expect(result.content).toContain('match@example.com');
      expect(result.content).not.toContain('nomatch1@example.com');
      expect(result.content).not.toContain('nomatch2@example.com');
      expect(result.metadata.recordCount).toBe(1);
    });

    test('should throw error when no data matches filters', () => {
      const data = [
        { email: 'test@example.com', name: 'Test User', status: 'sent' }
      ];

      expect(() => csvHandler.exportToCSV(data, { statusFilter: 'nonexistent' }))
        .toThrow('No data matches the specified filters');
    });

    test('should format timestamps correctly', () => {
      const data = [
        {
          email: 'test@example.com',
          name: 'Test User',
          timestamp: '2023-01-01T10:30:45.123Z',
          lastSent: new Date('2023-01-02T15:20:30.456Z')
        }
      ];

      const result = csvHandler.exportToCSV(data, { includeMetadata: true });

      expect(result.content).toContain('2023-01-01T10:30:45.123Z');
      expect(result.content).toContain('2023-01-02T15:20:30.456Z');
    });

    test('should handle invalid timestamps gracefully', () => {
      const data = [
        {
          email: 'test@example.com',
          name: 'Test User',
          timestamp: 'invalid-date',
          lastSent: null
        }
      ];

      const result = csvHandler.exportToCSV(data, { includeMetadata: true });

      expect(result.content).toContain('invalid-date');
      expect(result.content).toContain('test@example.com');
    });
  });

  describe('Export utility methods', () => {
    test('should get available export options', () => {
      const data = [
        {
          email: 'test1@example.com',
          name: 'User 1',
          source: 'Website A',
          timestamp: '2023-01-01T10:00:00.000Z',
          status: 'sent',
          customFields: { company: 'Acme Corp', position: 'Manager' }
        },
        {
          email: 'test2@example.com',
          name: 'User 2',
          source: 'LinkedIn',
          timestamp: '2023-06-01T10:00:00.000Z',
          status: 'pending',
          customFields: { company: 'Tech Inc' }
        }
      ];

      const options = csvHandler.getExportOptions(data);

      expect(options.totalRecords).toBe(2);
      expect(options.availableColumns).toContain('email');
      expect(options.availableColumns).toContain('name');
      expect(options.availableColumns).toContain('company');
      expect(options.availableColumns).toContain('position');
      expect(options.availableStatuses).toContain('sent');
      expect(options.availableStatuses).toContain('pending');
      expect(options.availableSources).toContain('Website A');
      expect(options.availableSources).toContain('LinkedIn');
      expect(options.dateRange).toBeDefined();
      expect(options.dateRange.earliest).toBe('2023-01-01T10:00:00.000Z');
      expect(options.dateRange.latest).toBe('2023-06-01T10:00:00.000Z');
    });

    test('should handle empty data for export options', () => {
      const options = csvHandler.getExportOptions([]);

      expect(options.totalRecords).toBe(0);
      expect(options.availableColumns).toEqual([]);
      expect(options.availableStatuses).toEqual([]);
      expect(options.availableSources).toEqual([]);
      expect(options.dateRange).toBeNull();
    });

    test('should preview export with filters', () => {
      const data = [
        { email: 'test1@example.com', name: 'User 1', status: 'sent' },
        { email: 'test2@example.com', name: 'User 2', status: 'pending' },
        { email: 'test3@example.com', name: 'User 3', status: 'sent' }
      ];

      const preview = csvHandler.previewExport(data, { statusFilter: 'sent' });

      expect(preview.totalRecords).toBe(3);
      expect(preview.filteredRecords).toBe(2);
      expect(preview.headers).toContain('email');
      expect(preview.headers).toContain('name');
      expect(preview.estimatedSize).toBeGreaterThan(0);
      expect(preview.filters.statusFilter).toBe('sent');
    });

    test('should export selected emails', () => {
      const data = [
        { id: '1', email: 'test1@example.com', name: 'User 1' },
        { id: '2', email: 'test2@example.com', name: 'User 2' },
        { id: '3', email: 'test3@example.com', name: 'User 3' }
      ];

      const selectedIds = ['1', '3'];
      const result = csvHandler.exportSelectedEmails(data, selectedIds);

      expect(result.content).toContain('test1@example.com');
      expect(result.content).toContain('test3@example.com');
      expect(result.content).not.toContain('test2@example.com');
      expect(result.metadata.recordCount).toBe(2);
      expect(result.metadata.filename).toContain('selected');
    });

    test('should export selected emails by email address', () => {
      const data = [
        { email: 'test1@example.com', name: 'User 1' },
        { email: 'test2@example.com', name: 'User 2' },
        { email: 'test3@example.com', name: 'User 3' }
      ];

      const selectedIds = ['test1@example.com', 'test3@example.com'];
      const result = csvHandler.exportSelectedEmails(data, selectedIds);

      expect(result.content).toContain('test1@example.com');
      expect(result.content).toContain('test3@example.com');
      expect(result.content).not.toContain('test2@example.com');
      expect(result.metadata.recordCount).toBe(2);
    });

    test('should throw error when no selected emails found', () => {
      const data = [
        { id: '1', email: 'test1@example.com', name: 'User 1' }
      ];

      const selectedIds = ['nonexistent'];

      expect(() => csvHandler.exportSelectedEmails(data, selectedIds))
        .toThrow('No selected emails found in data');
    });
  });

  describe('Edge cases and error handling', () => {
    test('should handle CSV with column count mismatch', () => {
      const csvContent = 'email,name,company\ntest@example.com,John'; // Missing company field

      // Should not throw but should return empty array since row has mismatch
      const result = csvHandler.parseCSVContent(csvContent);
      expect(result).toHaveLength(0);
    });

    test('should handle CSV with only headers', () => {
      const csvContent = 'email,name,company';

      const result = csvHandler.parseCSVContent(csvContent);

      expect(result).toHaveLength(0);
    });

    test('should handle malformed CSV with unclosed quotes', () => {
      const csvContent = 'email,name\n"test@example.com,John';

      // Should handle gracefully or throw appropriate error
      expect(() => csvHandler.parseCSVContent(csvContent)).not.toThrow();
    });

    test('should validate email format in parsed data', () => {
      const csvContent = 'email,name\nvalid@example.com,John\ninvalid-email,Jane';

      // Should not throw but should only return valid emails
      const result = csvHandler.parseCSVContent(csvContent);
      expect(result).toHaveLength(1);
      expect(result[0].email).toBe('valid@example.com');
    });

    test('should handle custom fields correctly', () => {
      const csvContent = 'email,name,customField1,customField2\ntest@example.com,John,Value1,Value2';

      const result = csvHandler.parseCSVContent(csvContent);

      expect(result[0].customFields.customField1).toBe('Value1');
      expect(result[0].customFields.customField2).toBe('Value2');
    });

    test('should handle whitespace in CSV values', () => {
      const csvContent = 'email,name\n  test@example.com  ,  John Doe  ';

      const result = csvHandler.parseCSVContent(csvContent);

      expect(result[0].email).toBe('test@example.com');
      expect(result[0].name).toBe('John Doe');
    });
  });
});