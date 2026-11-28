/**
 * Example usage of enhanced CSV export functionality
 * Demonstrates the new features added in Task 5.5
 */

// Import the CSVHandler class
const CSVHandler = require('./csvHandler.js');

// Create a CSV handler instance
const csvHandler = new CSVHandler();

// Sample email data with complete metadata
const sampleEmails = [
  {
    id: '1',
    email: 'john.doe@acme.com',
    name: 'John Doe',
    source: 'Company Website',
    timestamp: '2023-01-15T10:30:00.000Z',
    status: 'sent',
    lastSent: '2023-01-16T14:20:00.000Z',
    sendCount: 2,
    customFields: {
      company: 'Acme Corp',
      position: 'Software Engineer',
      department: 'Engineering'
    }
  },
  {
    id: '2',
    email: 'jane.smith@techcorp.com',
    name: 'Jane Smith',
    source: 'LinkedIn',
    timestamp: '2023-01-20T09:15:00.000Z',
    status: 'pending',
    lastSent: null,
    sendCount: 0,
    customFields: {
      company: 'TechCorp Inc',
      position: 'Product Manager',
      department: 'Product'
    }
  },
  {
    id: '3',
    email: 'bob.wilson@startup.io',
    name: 'Bob Wilson',
    source: 'Company Website',
    timestamp: '2023-02-01T16:45:00.000Z',
    status: 'failed',
    lastSent: '2023-02-02T10:30:00.000Z',
    sendCount: 1,
    customFields: {
      company: 'Startup.io',
      position: 'CTO',
      department: 'Technology'
    }
  },
  {
    id: '4',
    email: 'alice.brown@enterprise.com',
    name: 'Alice Brown',
    source: 'Job Board',
    timestamp: '2023-02-10T11:20:00.000Z',
    status: 'sent',
    lastSent: '2023-02-11T15:45:00.000Z',
    sendCount: 3,
    customFields: {
      company: 'Enterprise Solutions',
      position: 'Director of Sales',
      department: 'Sales'
    }
  }
];

console.log('=== Enhanced CSV Export Examples ===\n');

// Example 1: Basic export with complete metadata
console.log('1. Basic export with complete metadata:');
try {
  const basicExport = csvHandler.exportToCSV(sampleEmails, {
    filename: 'complete-export.csv',
    includeMetadata: true
  });
  
  console.log(`   Filename: ${basicExport.metadata.filename}`);
  console.log(`   Records: ${basicExport.metadata.recordCount}`);
  console.log(`   Size: ${basicExport.metadata.size} bytes`);
  console.log(`   Headers: ${basicExport.metadata.headers.join(', ')}`);
  console.log(`   First few lines of CSV:`);
  console.log(`   ${basicExport.content.split('\n').slice(0, 3).join('\n   ')}\n`);
} catch (error) {
  console.error('   Error:', error.message);
}

// Example 2: Export with status filter
console.log('2. Export with status filter (only "sent" emails):');
try {
  const filteredExport = csvHandler.exportToCSV(sampleEmails, {
    filename: 'sent-emails.csv',
    statusFilter: 'sent',
    includeMetadata: true
  });
  
  console.log(`   Filename: ${filteredExport.metadata.filename}`);
  console.log(`   Records: ${filteredExport.metadata.recordCount}/${filteredExport.metadata.totalRecords}`);
  console.log(`   Filter: ${filteredExport.metadata.filters.statusFilter}`);
  console.log(`   Content preview:`);
  console.log(`   ${filteredExport.content.split('\n').slice(0, 3).join('\n   ')}\n`);
} catch (error) {
  console.error('   Error:', error.message);
}

// Example 3: Export with date range filter
console.log('3. Export with date range filter (January 2023):');
try {
  const dateFilteredExport = csvHandler.exportToCSV(sampleEmails, {
    filename: 'january-emails.csv',
    dateRange: {
      startDate: '2023-01-01T00:00:00.000Z',
      endDate: '2023-01-31T23:59:59.999Z'
    },
    includeMetadata: true
  });
  
  console.log(`   Filename: ${dateFilteredExport.metadata.filename}`);
  console.log(`   Records: ${dateFilteredExport.metadata.recordCount}/${dateFilteredExport.metadata.totalRecords}`);
  console.log(`   Date range: ${dateFilteredExport.metadata.filters.dateRange.startDate} to ${dateFilteredExport.metadata.filters.dateRange.endDate}`);
  console.log(`   Content preview:`);
  console.log(`   ${dateFilteredExport.content.split('\n').slice(0, 3).join('\n   ')}\n`);
} catch (error) {
  console.error('   Error:', error.message);
}

// Example 4: Export with selected columns only
console.log('4. Export with selected columns only:');
try {
  const columnExport = csvHandler.exportToCSV(sampleEmails, {
    filename: 'basic-info.csv',
    selectedColumns: ['email', 'name', 'company', 'position'],
    includeMetadata: false
  });
  
  console.log(`   Filename: ${columnExport.metadata.filename}`);
  console.log(`   Records: ${columnExport.metadata.recordCount}`);
  console.log(`   Selected columns: ${columnExport.metadata.selectedColumns.join(', ')}`);
  console.log(`   Content preview:`);
  console.log(`   ${columnExport.content.split('\n').slice(0, 4).join('\n   ')}\n`);
} catch (error) {
  console.error('   Error:', error.message);
}

// Example 5: Export selected emails by ID
console.log('5. Export selected emails by ID:');
try {
  const selectedExport = csvHandler.exportSelectedEmails(sampleEmails, ['1', '3'], {
    filename: 'selected-contacts.csv',
    includeMetadata: true
  });
  
  console.log(`   Filename: ${selectedExport.metadata.filename}`);
  console.log(`   Records: ${selectedExport.metadata.recordCount}`);
  console.log(`   Content preview:`);
  console.log(`   ${selectedExport.content.split('\n').slice(0, 3).join('\n   ')}\n`);
} catch (error) {
  console.error('   Error:', error.message);
}

// Example 6: Get available export options
console.log('6. Available export options analysis:');
try {
  const options = csvHandler.getExportOptions(sampleEmails);
  
  console.log(`   Total records: ${options.totalRecords}`);
  console.log(`   Available columns: ${options.availableColumns.join(', ')}`);
  console.log(`   Available statuses: ${options.availableStatuses.join(', ')}`);
  console.log(`   Available sources: ${options.availableSources.join(', ')}`);
  console.log(`   Date range: ${options.dateRange.earliest} to ${options.dateRange.latest}\n`);
} catch (error) {
  console.error('   Error:', error.message);
}

// Example 7: Preview export with filters
console.log('7. Preview export with multiple filters:');
try {
  const preview = csvHandler.previewExport(sampleEmails, {
    statusFilter: 'sent',
    sourceFilter: 'Website',
    includeMetadata: true
  });
  
  console.log(`   Total records: ${preview.totalRecords}`);
  console.log(`   Filtered records: ${preview.filteredRecords}`);
  console.log(`   Estimated size: ${preview.estimatedSize} bytes`);
  console.log(`   Headers: ${preview.headers.join(', ')}`);
  console.log(`   Applied filters:`);
  console.log(`     Status: ${preview.filters.statusFilter || 'none'}`);
  console.log(`     Source: ${preview.filters.sourceFilter || 'none'}`);
  console.log(`     Date range: ${preview.filters.dateRange || 'none'}\n`);
} catch (error) {
  console.error('   Error:', error.message);
}

console.log('=== Enhanced CSV Export Features Summary ===');
console.log('✓ Complete metadata export (timestamp, source URL, status)');
console.log('✓ Flexible filtering (status, date range, source)');
console.log('✓ Column selection for custom exports');
console.log('✓ Selected email export by ID or email address');
console.log('✓ Export options analysis and preview functionality');
console.log('✓ Proper CSV formatting with escaping and timestamps');
console.log('✓ Comprehensive error handling and validation');
console.log('✓ Backward compatibility with existing functionality');